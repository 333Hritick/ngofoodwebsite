from rest_framework import viewsets, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action
from django.db import transaction
from django.utils import timezone

from api.models import Pickup, FoodDonation, TrackingUpdate, VolunteerProfile
from api.serializers import PickupSerializer
from api.permissions import IsNGO, IsApprovedVolunteer

import secrets
from api.services.pickup_otp import generate_pickup_otp

# =========================
# VIEW PICKUPS
# =========================
class PickupViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = PickupSerializer

    def get_queryset(self):
        user = self.request.user

        if user.role == 'ngo':
            return Pickup.objects.filter(
                ngo=user
            ).select_related(
                'donation__donor__profile',
                'ngo__profile'
            )

        elif user.role == 'donor':
            return Pickup.objects.filter(
                donation__donor=user
            ).select_related(
                'donation__donor__profile',
                'ngo__profile'
            )

        elif user.role == 'admin':
            return Pickup.objects.all().select_related(
                'donation__donor__profile',
                'ngo__profile'
            )

        return Pickup.objects.none()

    def get_serializer_context(self):
        return {"request": self.request}

    @action(detail=True, methods=['post'], permission_classes=[IsNGO], url_path='assign-volunteer')
    @transaction.atomic
    def assign_volunteer(self, request, pk=None):
        try:
            # Lock this pickup so two concurrent NGO requests cannot replace
            # each other's assignment without seeing the latest state.
            pickup = Pickup.objects.select_for_update().select_related('donation').get(
                pk=pk, ngo=request.user
            )
        except Pickup.DoesNotExist:
            return Response({'detail': 'Pickup not found.'}, status=status.HTTP_404_NOT_FOUND)
        if pickup.donation.status not in {'claimed', 'picked_up'}:
            return Response({'error': 'Volunteers can only be assigned to pickups in progress.'}, status=status.HTTP_400_BAD_REQUEST)
        inactive_assignment_states = {'declined', 'released', 'missed', 'cancelled', 'expired'}
        volunteer_id = request.data.get('volunteer_id')
        if not volunteer_id:
            if pickup.assigned_volunteer_id is None:
                return Response(PickupSerializer(pickup, context={'request': request}).data)
            if pickup.volunteer_assignment_status not in {'pending', *inactive_assignment_states}:
                return Response({'error': 'This volunteer has already accepted or started the pickup. Ask them to decline before assigning someone else.'}, status=status.HTTP_409_CONFLICT)
            pickup.assigned_volunteer = None
            pickup.volunteer_assignment_status = 'pending'
            pickup.save(update_fields=['assigned_volunteer', 'volunteer_assignment_status'])
            TrackingUpdate.objects.create(
                pickup=pickup, status='volunteer_unassigned', message='Volunteer assignment removed.', created_by=request.user
            )
        else:
            try:
                volunteer = VolunteerProfile.objects.select_for_update().get(
                    pk=volunteer_id, is_volunteer=True, volunteer_status='approved', user__is_active=True
                )
            except VolunteerProfile.DoesNotExist:
                return Response({'error': 'Choose an approved volunteer.'}, status=status.HTTP_400_BAD_REQUEST)
            if pickup.assigned_volunteer_id == volunteer.id:
                return Response(PickupSerializer(pickup, context={'request': request}).data)
            if pickup.assigned_volunteer_id and pickup.volunteer_assignment_status not in {'pending', *inactive_assignment_states}:
                return Response({'error': 'This volunteer has already accepted or started the pickup. Ask them to decline before assigning someone else.'}, status=status.HTTP_409_CONFLICT)
            if Pickup.objects.select_for_update().filter(
                assigned_volunteer=volunteer,
                donation__status__in=['claimed', 'picked_up'],
                volunteer_assignment_status__in=['pending', 'accepted', 'en_route', 'arrived', 'collected'],
            ).exclude(pk=pickup.pk).exists():
                return Response({'error': 'This volunteer is busy with another active pickup for an NGO. Choose an available volunteer or wait until that delivery is complete.'}, status=status.HTTP_409_CONFLICT)
            pickup.assigned_volunteer = volunteer
            pickup.volunteer_assignment_status = 'pending'
            pickup.save(update_fields=['assigned_volunteer', 'volunteer_assignment_status'])
            TrackingUpdate.objects.create(
                pickup=pickup,
                status='volunteer_assigned',
                message=f'Pickup assigned to volunteer {volunteer.name or volunteer.email}.',
                created_by=request.user,
            )
        return Response(PickupSerializer(pickup, context={'request': request}).data)


class AvailableVolunteersView(APIView):
    permission_classes = [IsNGO]

    def get(self, request):
        volunteers = VolunteerProfile.objects.filter(
            is_volunteer=True, volunteer_status='approved'
        ).select_related('user').order_by('name', 'email')
        busy_volunteer_ids = set(Pickup.objects.filter(
            donation__status__in=['claimed', 'picked_up'],
            volunteer_assignment_status__in=['pending', 'accepted', 'en_route', 'arrived', 'collected'],
            assigned_volunteer__isnull=False,
        ).values_list('assigned_volunteer_id', flat=True))
        return Response([{
            'id': volunteer.id,
            'name': volunteer.name or volunteer.email,
            'phone': volunteer.phone,
            'city': volunteer.city,
            'availability': volunteer.availability,
            'is_available': volunteer.id not in busy_volunteer_ids,
        } for volunteer in volunteers])


# =========================
# CLAIM DONATION
# =========================
class ClaimDonationView(APIView):
    permission_classes = [IsNGO]

    @transaction.atomic
    def post(self, request):

        donation_id = request.data.get('donation_id')

        if not donation_id:
            return Response(
                {'error': 'donation_id required'},
                status=400
            )

        try:
            donation = FoodDonation.objects.select_for_update().get(
                id=donation_id
            )

        except FoodDonation.DoesNotExist:
            return Response(
                {'error': 'Donation not found'},
                status=404
            )

        if donation.status != 'available':
            return Response(
                {'error': 'Donation not available'},
                status=400
            )

        if donation.expiry_time <= timezone.now():
            donation.status = 'expired'
            donation.save(update_fields=['status', 'updated_at'])
            return Response({'error': 'This offer has passed its best-before time.'}, status=400)
        try:
            existing_pickup = donation.pickup
        except Pickup.DoesNotExist:
            existing_pickup = None
        if existing_pickup and existing_pickup.resolution_status == 'scheduled':
            return Response({'error': 'This offer already has an active pickup.'}, status=409)
        if not donation.pickup_window_start or not donation.pickup_window_end:
            # Legacy offers created before scheduling was added remain claimable.
            donation.pickup_window_start = timezone.now()
            donation.pickup_window_end = donation.expiry_time
            donation.save(update_fields=['pickup_window_start', 'pickup_window_end', 'updated_at'])

        # Keep the code server-side and expose it only to the donor in their dashboard.
        otp = generate_pickup_otp()
        donation.otp_code = otp
        donation.otp_verified = False
        donation.status = "claimed"
        donation.save()

        # ✅ Create Pickup
        pickup = existing_pickup
        if pickup:
            pickup.ngo = request.user
            pickup.assigned_volunteer = None
            pickup.volunteer_assignment_status = 'pending'
            pickup.resolution_status = 'scheduled'
            pickup.resolution_reason = ''
            pickup.claimed_at = timezone.now()
            pickup.reminder_24h_sent = False
            pickup.reminder_1h_sent = False
            pickup.save()
        else:
            pickup = Pickup.objects.create(donation=donation, ngo=request.user)

        # ✅ Tracking
        ngo_profile = getattr(request.user, "profile", None)

        ngo_name = (
            ngo_profile.organization_name
            if ngo_profile and ngo_profile.organization_name
            else request.user.email
        )

        TrackingUpdate.objects.create(
            pickup=pickup,
            status='claimed',
            message=f'Claimed by {ngo_name}',
            created_by=request.user
        )

        # ✅ Serializer
        serializer = PickupSerializer(
            pickup,
            context={"request": request}
        )

        return Response(serializer.data, status=201)


class ResolvePickupView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pickup_id):
        try:
            pickup = Pickup.objects.select_for_update().select_related('donation').get(pk=pickup_id)
        except Pickup.DoesNotExist:
            return Response({'error': 'Pickup not found.'}, status=404)
        donation = pickup.donation
        if donation.status != 'claimed' or pickup.resolution_status != 'scheduled':
            return Response({'error': 'Only an active, uncollected pickup can be cancelled or reported.'}, status=409)

        outcome = request.data.get('outcome')
        reason = str(request.data.get('reason', '')).strip()
        if outcome not in {'cancelled', 'no_show'}:
            return Response({'error': 'Choose cancelled or no_show.'}, status=400)
        if len(reason) < 10 or len(reason) > 500:
            return Response({'error': 'Add a reason between 10 and 500 characters.'}, status=400)

        is_donor = request.user.role == 'donor' and donation.donor_id == request.user.id
        is_ngo = request.user.role == 'ngo' and pickup.ngo_id == request.user.id
        profile = getattr(request.user, 'volunteer_profile', None)
        is_volunteer = bool(request.user.role == 'volunteer' and profile and profile.volunteer_status == 'approved' and pickup.assigned_volunteer_id == profile.id)
        if outcome == 'cancelled' and not (is_donor or is_ngo):
            return Response({'error': 'Only the donor or claiming NGO can cancel this pickup.'}, status=403)
        if outcome == 'no_show' and not (is_ngo or is_volunteer):
            return Response({'error': 'Only the claiming NGO or assigned volunteer can report a missed pickup.'}, status=403)
        if outcome == 'no_show' and is_volunteer and pickup.volunteer_assignment_status not in {'en_route', 'arrived'}:
            return Response({'error': 'Accept the assignment and update your route before reporting a missed pickup.'}, status=403)
        if outcome == 'no_show' and donation.pickup_window_end and timezone.now() < donation.pickup_window_end:
            return Response({'error': 'A missed pickup can be reported after the pickup window ends.'}, status=400)
        assigned_volunteer_email = pickup.assigned_volunteer.user.email if pickup.assigned_volunteer_id else None

        if is_donor and outcome == 'cancelled':
            donation.status = 'cancelled'
            pickup.resolution_status = 'cancelled'
            pickup.volunteer_assignment_status = 'cancelled'
            event_status = 'donation_cancelled'
            event_message = 'Donor cancelled the donation and pickup.'
        else:
            donation.status = 'available' if donation.expiry_time > timezone.now() else 'expired'
            pickup.resolution_status = 'released' if outcome == 'cancelled' and donation.status == 'available' else outcome if donation.status == 'available' else 'expired'
            pickup.volunteer_assignment_status = 'released' if outcome == 'cancelled' and donation.status == 'available' else 'missed' if outcome == 'no_show' and donation.status == 'available' else 'expired'
            event_status = 'pickup_released' if outcome == 'cancelled' else 'pickup_no_show'
            event_message = 'Pickup released by the NGO.' if outcome == 'cancelled' else 'Missed pickup reported.'
        donation.otp_code = None
        donation.otp_verified = False
        donation.save(update_fields=['status', 'otp_code', 'otp_verified', 'updated_at'])
        pickup.resolution_reason = reason
        pickup.save(update_fields=['resolution_status', 'resolution_reason', 'volunteer_assignment_status'])
        TrackingUpdate.objects.create(
            pickup=pickup, status=event_status,
            message=f'{event_message} Reason: {reason}', created_by=request.user,
        )
        from django.conf import settings
        from django.core.mail import send_mail
        recipients = {donation.donor.email, pickup.ngo.email}
        if assigned_volunteer_email:
            recipients.add(assigned_volunteer_email)
        if settings.EMAIL_HOST and settings.DEFAULT_FROM_EMAIL:
            send_mail(
                f'Pickup update: {donation.title}',
                f'{event_message}\nReason: {reason}\nCurrent offer status: {donation.status}.',
                settings.DEFAULT_FROM_EMAIL, sorted(recipients), fail_silently=True,
            )
        return Response(PickupSerializer(pickup, context={'request': request}).data)


# =========================
# VERIFY OTP
# =========================
class VerifyDonationOTPView(APIView):
    permission_classes = [IsApprovedVolunteer]

    @transaction.atomic
    def post(self, request):

        donation_id = request.data.get("donation_id")
        otp = request.data.get("otp")

        if not donation_id or not otp:
            return Response(
                {"error": "donation_id and otp required"},
                status=400
            )

        volunteer_profile = request.user.volunteer_profile

        try:
            donation = FoodDonation.objects.select_for_update().get(
                id=donation_id, pickup__assigned_volunteer=volunteer_profile
            )

        except FoodDonation.DoesNotExist:
            return Response(
                {"error": "This donation is not assigned to your volunteer account."},
                status=404
            )

        pickup = donation.pickup
        if pickup.volunteer_assignment_status != 'arrived':
            return Response({'error': 'Update your assignment to “Arrived” before entering the pickup code.'}, status=409)
        if donation.status != 'claimed' or pickup.resolution_status != 'scheduled':
            return Response({'error': 'This pickup is no longer awaiting collection.'}, status=409)
        if donation.expiry_time <= timezone.now():
            donation.status = 'expired'
            donation.otp_code = None
            donation.save(update_fields=['status', 'otp_code', 'updated_at'])
            pickup.resolution_status = 'expired'
            pickup.resolution_reason = 'The food passed its best-before time before collection.'
            if pickup.assigned_volunteer_id:
                pickup.volunteer_assignment_status = 'expired'
            pickup.save(update_fields=['resolution_status', 'resolution_reason', 'volunteer_assignment_status'])
            TrackingUpdate.objects.create(pickup=pickup, status='pickup_expired', message='Pickup closed because the food passed its best-before time.', created_by=None)
            return Response({'error': 'The offer has passed its best-before time and is closed.'}, status=410)
        supplied_otp = str(otp).strip()
        stored_otp = donation.otp_code or ''
        if not secrets.compare_digest(stored_otp, supplied_otp):
            return Response({'error': 'Invalid or expired OTP'}, status=400)

        # ✅ OTP Verified
        donation.status = "picked_up"
        donation.otp_verified = True
        donation.otp_code = None
        donation.save()

        TrackingUpdate.objects.create(
            pickup=pickup,
            status='picked_up',
            message='Food picked up successfully',
            created_by=request.user
        )
        pickup.volunteer_assignment_status = 'collected'
        pickup.save(update_fields=['volunteer_assignment_status'])

        return Response(
            {"message": "Pickup successful"},
            status=200
        )
