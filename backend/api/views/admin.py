from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from django.contrib.auth import authenticate
from rest_framework_simplejwt.tokens import RefreshToken

from api.models import User, FoodDonation, Pickup, VolunteerProfile, AdminAuditLog, ProfileChangeRequest, Profile
from api.serializers import FoodDonationSerializer
from api.serializers.user_serializers import AdminUserSerializer
from api.permissions import IsAdmin
from api.serializers.pickup_serializers import PickupSerializer
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from api.models import NGOProfile
from rest_framework.permissions import IsAdminUser
from rest_framework import status
from django.db import transaction
from django.utils import timezone
from api.services.media_storage import media_url


# ADMIN DASHBOARD STATS
class AdminStatsView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):

        total_donations = FoodDonation.objects.count()

        active_ngos = User.objects.filter(
            role="ngo",
            is_active=True
        ).count()

        pending_pickups = Pickup.objects.filter(
            donation__status="claimed"
        ).count()

        available_donations = FoodDonation.objects.filter(
            status="available"
        ).count()

        delivered_donations = FoodDonation.objects.filter(
            status="delivered"
        ).count()

        total_donors = User.objects.filter(
            role="donor",
            is_active=True
        ).count()

        return Response({
            "total_donations": total_donations,
            "active_ngos": active_ngos,
            "pending_pickups": pending_pickups,
            "available_donations": available_donations,
            "delivered_donations": delivered_donations,
            "total_donors": total_donors
        })


# ADMIN USERS
class AdminUsersView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):

        role = request.query_params.get("role")

        users = User.objects.all().select_related("profile").order_by("-date_joined")

        if role:
            users = users.filter(role=role)

        serializer = AdminUserSerializer(users, many=True)

        return Response(serializer.data)


# ADMIN DONATIONS
class AdminDonationsView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):

        status_filter = request.query_params.get("status")
        donor_id = request.query_params.get("donor_id")

        donations = FoodDonation.objects.all().select_related(
            "donor",
            "donor__profile"
        )

        if status_filter:
            donations = donations.filter(status=status_filter)

        if donor_id:
            donations = donations.filter(donor_id=donor_id)

        serializer = FoodDonationSerializer(donations, many=True, context={'request': request})

        return Response(serializer.data)


# ADMIN LOGIN
class AdminLoginView(APIView):

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):

        print("REQUEST DATA:", request.data)

        username = request.data.get("username")
        password = request.data.get("password")

        print("USERNAME RECEIVED:", username)

        try:
            user = User.objects.get(username=username)

            print("USER FOUND:", user.username)
            print("PASSWORD OK:", user.check_password(password))
            print("IS SUPERUSER:", user.is_superuser)

            if user.check_password(password) and user.is_superuser:

                refresh = RefreshToken.for_user(user)

                return Response({
                    "access": str(refresh.access_token),
                    "refresh": str(refresh),
                    "username": user.username
                })

        except User.DoesNotExist:
            print("USER NOT FOUND")

        return Response(
            {"error": "Invalid admin credentials"},
            status=401
        )

class AdminPickupsView(APIView):

    permission_classes = [IsAdmin]

    def get(self, request):

        pickups = Pickup.objects.select_related(
            "donation",
            "donation__donor",
            "ngo"
        )

        serializer = PickupSerializer(pickups, many=True)

        return Response(serializer.data)        


class AdminAuditLogView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        events = AdminAuditLog.objects.select_related("actor").all()[:100]
        data = [
            {
                "id": event.id,
                "actor_email": event.actor_email or (event.actor.email if event.actor else "Unknown admin"),
                "action": event.action,
                "target_type": event.target_type,
                "target_id": event.target_id,
                "target_label": event.target_label,
                "details": event.details,
                "created_at": event.created_at,
            }
            for event in events
        ]
        return Response(data)

    def post(self, request):
        action = str(request.data.get("action", "")).strip()[:80]
        target_type = str(request.data.get("target_type", "")).strip()[:80]
        target_id = str(request.data.get("target_id", "")).strip()[:80]
        target_label = str(request.data.get("target_label", "")).strip()[:255]
        details = str(request.data.get("details", "")).strip()[:2000]

        if not action or not target_type:
            return Response(
                {"error": "Action and target type are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        event = AdminAuditLog.objects.create(
            actor=request.user,
            actor_email=request.user.email,
            action=action,
            target_type=target_type,
            target_id=target_id,
            target_label=target_label,
            details=details,
        )
        return Response({"id": event.id, "created_at": event.created_at}, status=status.HTTP_201_CREATED)


class AdminProfileChangeRequestsView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        changes = ProfileChangeRequest.objects.select_related('user', 'user__profile').filter(status='pending')[:100]
        return Response([{
            'id': item.id,
            'email': item.user.email,
            'organization_name': item.user.profile.organization_name,
            'current_data': {
                'email': item.user.email,
                'full_name': item.user.profile.full_name,
                'phone': item.user.profile.phone,
                'address': item.user.profile.address,
                'organization_name': item.user.profile.organization_name,
            },
            'proposed_data': item.proposed_data,
            'requested_at': item.requested_at,
        } for item in changes])

    @transaction.atomic
    def post(self, request, request_id):
        decision = request.data.get('decision')
        if decision not in {'approved', 'rejected'}:
            return Response({'error': "decision must be 'approved' or 'rejected'."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            change = ProfileChangeRequest.objects.select_for_update().select_related('user').get(pk=request_id)
        except ProfileChangeRequest.DoesNotExist:
            return Response({'error': 'Profile change request not found.'}, status=status.HTTP_404_NOT_FOUND)
        if change.status != 'pending':
            return Response({'error': 'This profile change has already been reviewed.'}, status=status.HTTP_409_CONFLICT)

        user = change.user
        proposed = change.proposed_data
        if decision == 'approved':
            new_email = proposed.get('email')
            if new_email and User.objects.filter(email__iexact=new_email).exclude(pk=user.pk).exists():
                return Response({'error': 'The requested email is already in use. Ask the NGO to submit a different email.'}, status=status.HTTP_400_BAD_REQUEST)

            profile, _ = Profile.objects.get_or_create(user=user)
            for field in ('full_name', 'phone', 'address', 'organization_name'):
                if field in proposed:
                    setattr(profile, field, proposed[field])
            profile.save()
            if new_email:
                user.email = new_email
                user.save(update_fields=['email'])
            if 'organization_name' in proposed:
                ngo_profile = getattr(user, 'ngoprofile', None)
                if ngo_profile:
                    ngo_profile.organization_name = proposed['organization_name']
                    ngo_profile.save(update_fields=['organization_name'])

        change.status = decision
        change.review_note = str(request.data.get('review_note', '')).strip()[:1000]
        change.reviewed_by = request.user
        change.reviewed_at = timezone.now()
        change.save(update_fields=['status', 'review_note', 'reviewed_by', 'reviewed_at', 'updated_at'])
        AdminAuditLog.objects.create(
            actor=request.user,
            actor_email=request.user.email,
            action=f'profile_change_{decision}',
            target_type='ngo_profile',
            target_id=str(user.id),
            target_label=user.profile.organization_name or user.email,
            details=f'NGO profile change request #{change.id} {decision}.',
        )
        return Response({'id': change.id, 'status': change.status})
    

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_pending_ngos(request):

    print("USER:", request.user)

    if not request.user.is_superuser:
        return Response({"error": "Unauthorized"}, status=403)

    ngos = NGOProfile.objects.all().order_by("-id")

    data = []

    for ngo in ngos:
        certificate_url = None

        if ngo.registration_certificate:
            print("FILE URL:", ngo.registration_certificate.url)

            certificate_url = request.build_absolute_uri(
                ngo.registration_certificate.url
            )

        data.append({
            "id": ngo.id,
            "email": ngo.user.email,
            "organization_name": ngo.organization_name,
            "registration_number": ngo.ngo_registration_number,
            "status": ngo.status,
            "is_verified": ngo.is_verified,
            "ai_trust_score": ngo.ai_trust_score,
            "ai_verified": ngo.ai_verified,
            "ai_analysis": ngo.ai_analysis,
            "registration_certificate": certificate_url,
        })

    return Response(data)



@api_view(['POST'])
@permission_classes([IsAuthenticated])
def approve_ngo(request, ngo_id):

    print("USER:", request.user)
    print("IS SUPERUSER:", request.user.is_superuser)

    if not request.user.is_superuser:
        return Response({"error": "Unauthorized"}, status=403)

    ngo = NGOProfile.objects.get(id=ngo_id)

    ngo.status = "approved"
    ngo.is_verified = True
    ngo.save()

    AdminAuditLog.objects.create(
        actor=request.user,
        actor_email=request.user.email,
        action="approved",
        target_type="NGO",
        target_id=str(ngo.id),
        target_label=ngo.organization_name,
        details="NGO registration approved",
    )

    return Response({"message": "Approved"})



@api_view(['POST'])
@permission_classes([IsAuthenticated])
def reject_ngo(request, ngo_id):

    if not request.user.is_superuser:
        return Response({"error": "Unauthorized"}, status=403)

    ngo = NGOProfile.objects.get(id=ngo_id)

    ngo.status = "rejected"
    ngo.is_verified = False
    ngo.save()

    AdminAuditLog.objects.create(
        actor=request.user,
        actor_email=request.user.email,
        action="rejected",
        target_type="NGO",
        target_id=str(ngo.id),
        target_label=ngo.organization_name,
        details="NGO registration rejected",
    )

    return Response({"message": "NGO Rejected"})



class AdminVolunteerRequests(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        volunteers = VolunteerProfile.objects.filter(is_volunteer=True)

        data = [
            {
                "id": volunteer.id,
                "name": volunteer.name,
                "email": volunteer.email,
                "phone": volunteer.phone,
                "city": volunteer.city,
                "availability": volunteer.availability,
                "volunteer_status": volunteer.volunteer_status,
                "id_proof": media_url(volunteer.id_proof, request),
            }
            for volunteer in volunteers
        ]

        return Response(data)



class ApproveVolunteerView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, user_id):
        action = request.data.get('action')

        user = User.objects.get(id=user_id)

        if action == 'approve':
            user.volunteer_status = 'approved'
        else:
            user.volunteer_status = 'rejected'

        user.save()

        return Response({'message': 'Volunteer status updated'})
    


class UpdateVolunteerStatus(APIView):
    permission_classes = [IsAdmin]

    def patch(self, request, id):
        try:
            volunteer = VolunteerProfile.objects.get(id=id)

            new_status = request.data.get("volunteer_status")

            if new_status not in ["approved", "rejected", "pending"]:
                return Response(
                    {"error": "Invalid status"},
                    status=status.HTTP_400_BAD_REQUEST
                )

            volunteer.volunteer_status = new_status
            volunteer.save()

            AdminAuditLog.objects.create(
                actor=request.user,
                actor_email=request.user.email,
                action=new_status,
                target_type="Volunteer",
                target_id=str(volunteer.id),
                target_label=volunteer.name or volunteer.email,
                details=f"Volunteer request marked {new_status}",
            )

            return Response(
                {
                    "message": f"Volunteer status updated to {new_status}"
                },
                status=status.HTTP_200_OK
            )

        except VolunteerProfile.DoesNotExist:
            return Response(
                {"error": "Volunteer not found"},
                status=status.HTTP_404_NOT_FOUND
            )


class RemoveVolunteer(APIView):
    permission_classes = [IsAdmin]

    @transaction.atomic
    def delete(self, request, id):
        try:
            volunteer = VolunteerProfile.objects.select_for_update().select_related('user').get(pk=id, is_volunteer=True)
        except VolunteerProfile.DoesNotExist:
            return Response({'error': 'Volunteer not found in the active roster.'}, status=status.HTTP_404_NOT_FOUND)

        active_pickups = Pickup.objects.select_for_update().filter(
            assigned_volunteer=volunteer, donation__status__in=['claimed', 'picked_up']
        )
        from api.models import TrackingUpdate
        for pickup in active_pickups:
            pickup.assigned_volunteer = None
            pickup.volunteer_assignment_status = 'pending'
            pickup.save(update_fields=['assigned_volunteer', 'volunteer_assignment_status'])
            TrackingUpdate.objects.create(
                pickup=pickup, status='volunteer_removed',
                message='Admin removed the assigned volunteer. The NGO can assign another volunteer.',
                created_by=request.user,
            )

        volunteer.is_volunteer = False
        volunteer.volunteer_status = 'rejected'
        volunteer.save(update_fields=['is_volunteer', 'volunteer_status'])
        volunteer.user.is_active = False
        volunteer.user.save(update_fields=['is_active'])
        AdminAuditLog.objects.create(
            actor=request.user, actor_email=request.user.email, action='removed', target_type='Volunteer',
            target_id=str(volunteer.id), target_label=volunteer.name or volunteer.email,
            details='Volunteer removed from the active roster; account access disabled.',
        )
        return Response({'message': 'Volunteer removed from the active roster.'}, status=status.HTTP_200_OK)
