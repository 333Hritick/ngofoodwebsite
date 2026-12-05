from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from django.contrib.auth import authenticate
from rest_framework_simplejwt.tokens import RefreshToken

from api.models import User, FoodDonation, Pickup, VolunteerProfile, AdminAuditLog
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
                "id_proof": volunteer.id_proof.url if volunteer.id_proof else None,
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
