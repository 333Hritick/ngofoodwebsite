from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from api.models import FoodDonation, Pickup, TrackingUpdate


def _send(subject, body, recipients):
    recipients = sorted({email for email in recipients if email})
    if not recipients or not settings.EMAIL_HOST:
        return False
    sender = settings.DEFAULT_FROM_EMAIL or settings.EMAIL_HOST_USER
    if not sender:
        return False
    try:
        return send_mail(subject, body, sender, recipients, fail_silently=True) > 0
    except Exception:
        return False


def _pickup_recipients(pickup):
    recipients = [pickup.donation.donor.email, pickup.ngo.email]
    if pickup.assigned_volunteer_id:
        recipients.append(pickup.assigned_volunteer.user.email)
    return recipients


class Command(BaseCommand):
    help = 'Expire past-best-before offers and send pickup window reminders.'

    def handle(self, *args, **options):
        now = timezone.now()
        expired_count = 0
        expired_ids = list(FoodDonation.objects.filter(
            status__in=['available', 'claimed'], expiry_time__lte=now
        ).values_list('id', flat=True))
        for donation_id in expired_ids:
            with transaction.atomic():
                donation = FoodDonation.objects.select_for_update().select_related('donor').get(pk=donation_id)
                if donation.status not in {'available', 'claimed'} or donation.expiry_time > now:
                    continue
                donation.status = 'expired'
                donation.otp_code = None
                donation.otp_verified = False
                donation.save(update_fields=['status', 'otp_code', 'otp_verified', 'updated_at'])
                recipients = [donation.donor.email]
                try:
                    pickup = donation.pickup
                except Pickup.DoesNotExist:
                    pickup = None
                if pickup:
                    pickup.resolution_status = 'expired'
                    pickup.resolution_reason = 'The food passed its best-before time before collection.'
                    if pickup.assigned_volunteer_id:
                        pickup.volunteer_assignment_status = 'expired'
                    pickup.save(update_fields=['resolution_status', 'resolution_reason', 'volunteer_assignment_status'])
                    recipients = _pickup_recipients(pickup)
                    TrackingUpdate.objects.create(
                        pickup=pickup, status='pickup_expired',
                        message='Pickup closed because the food passed its best-before time.', created_by=None,
                    )
                _send(
                    f'Food offer expired: {donation.title}',
                    f'The offer “{donation.title}” has expired because its best-before time passed before pickup.',
                    recipients,
                )
                expired_count += 1

        reminders_sent = 0
        due_pickups = Pickup.objects.filter(
            resolution_status='scheduled', donation__status='claimed',
            donation__pickup_window_start__gt=now,
            donation__pickup_window_start__lte=now + timedelta(hours=24),
        ).select_related('donation__donor', 'ngo', 'assigned_volunteer__user')
        for pickup in due_pickups:
            starts_in = pickup.donation.pickup_window_start - now
            if starts_in <= timedelta(hours=1):
                flag = 'reminder_1h_sent'
                label = 'Pickup in about one hour'
            else:
                flag = 'reminder_24h_sent'
                label = 'Pickup scheduled within the next 24 hours'
            if getattr(pickup, flag):
                continue
            local_start = timezone.localtime(pickup.donation.pickup_window_start).strftime('%b %d, %Y at %I:%M %p %Z')
            body = (
                f'{label}: {pickup.donation.title}\n'
                f'Pickup window: {local_start} to {timezone.localtime(pickup.donation.pickup_window_end).strftime("%I:%M %p %Z")}\n'
                f'Pickup address: {pickup.donation.pickup_address}\n\n'
                'Please coordinate in the Food Share dashboard. Never share the donor pickup code before the in-person handoff.'
            )
            if _send(f'{label}: {pickup.donation.title}', body, _pickup_recipients(pickup)):
                Pickup.objects.filter(pk=pickup.pk, **{flag: False}).update(**{flag: True})
                reminders_sent += 1

        if not settings.EMAIL_HOST:
            self.stderr.write(self.style.WARNING('Email reminders are disabled: configure EMAIL_HOST and related SMTP environment settings.'))
        self.stdout.write(self.style.SUCCESS(f'Expired {expired_count} offers; sent {reminders_sent} pickup reminders.'))
