from rest_framework import viewsets, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action
from django.db import transaction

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
        pickup = self.get_object()
        if pickup.donation.status not in {'claimed', 'picked_up'}:
            return Response({'error': 'Volunteers can only be assigned to pickups in progress.'}, status=status.HTTP_400_BAD_REQUEST)
        volunteer_id = request.data.get('volunteer_id')
        if not volunteer_id:
            if pickup.assigned_volunteer_id is None:
                return Response(PickupSerializer(pickup, context={'request': request}).data)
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
            if Pickup.objects.filter(
                assigned_volunteer=volunteer,
                donation__status__in=['claimed', 'picked_up'],
            ).exclude(pk=pickup.pk).exists():
                return Response({'error': 'This volunteer already has an active pickup assignment.'}, status=status.HTTP_409_CONFLICT)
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
        return Response([{
            'id': volunteer.id,
            'name': volunteer.name or volunteer.email,
            'phone': volunteer.phone,
            'city': volunteer.city,
            'availability': volunteer.availability,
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

        # Keep the code server-side and expose it only to the donor in their dashboard.
        otp = generate_pickup_otp()
        donation.otp_code = otp
        donation.otp_verified = False
        donation.status = "claimed"
        donation.save()

        # ✅ Create Pickup
        pickup = Pickup.objects.create(
            donation=donation,
            ngo=request.user
        )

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


# =========================
# VERIFY OTP
# =========================
class VerifyDonationOTPView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):

        donation_id = request.data.get("donation_id")
        otp = request.data.get("otp")

        if not donation_id or not otp:
            return Response(
                {"error": "donation_id and otp required"},
                status=400
            )

        try:
            donation = FoodDonation.objects.select_for_update().get(id=donation_id)

        except FoodDonation.DoesNotExist:
            return Response(
                {"error": "Donation not found or not yours"},
                status=404
            )

        pickup = donation.pickup
        is_ngo = request.user.role == 'ngo' and pickup.ngo_id == request.user.id
        volunteer_profile = getattr(request.user, 'volunteer_profile', None)
        is_assigned_volunteer = bool(
            request.user.role == 'volunteer' and volunteer_profile and volunteer_profile.is_volunteer
            and volunteer_profile.volunteer_status == 'approved' and pickup.assigned_volunteer_id == volunteer_profile.id
            and pickup.volunteer_assignment_status == 'arrived'
        )
        if not (is_ngo or is_assigned_volunteer):
            return Response({'error': 'Only the claiming NGO or its assigned volunteer who has arrived can verify pickup.'}, status=403)

        if donation.status != "claimed":
            return Response(
                {"error": "Invalid donation status"},
                status=400
            )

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
        if is_assigned_volunteer:
            pickup.volunteer_assignment_status = 'collected'
            pickup.save(update_fields=['volunteer_assignment_status'])

        return Response(
            {"message": "Pickup successful"},
            status=200
        )
