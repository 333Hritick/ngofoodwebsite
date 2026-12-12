from django.db import transaction
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from api.models import Pickup, TrackingUpdate
from api.permissions import IsApprovedVolunteer
from api.serializers import PickupSerializer


class VolunteerAssignmentsView(APIView):
    permission_classes = [IsApprovedVolunteer]

    def get(self, request):
        pickups = Pickup.objects.filter(assigned_volunteer=request.user.volunteer_profile).select_related(
            'donation__donor__profile', 'ngo__profile', 'assigned_volunteer__user'
        ).order_by('-claimed_at')
        return Response(PickupSerializer(pickups, many=True, context={'request': request}).data)


class VolunteerAssignmentStatusView(APIView):
    permission_classes = [IsApprovedVolunteer]
    transitions = {
        'pending': {'accepted', 'declined'},
        'accepted': {'en_route'},
        'en_route': {'arrived'},
    }
    messages = {
        'accepted': 'Volunteer accepted the pickup assignment.',
        'declined': 'Volunteer declined the pickup assignment. The NGO can assign another volunteer.',
        'en_route': 'Volunteer is on the way to collect the food.',
        'arrived': 'Volunteer arrived at the donor pickup location and can verify the pickup code.',
    }

    @transaction.atomic
    def post(self, request, pickup_id):
        try:
            pickup = Pickup.objects.select_for_update().select_related('donation').get(
                pk=pickup_id, assigned_volunteer=request.user.volunteer_profile
            )
        except Pickup.DoesNotExist:
            return Response({'error': 'Assignment not found.'}, status=status.HTTP_404_NOT_FOUND)
        new_status = request.data.get('status')
        if new_status not in self.transitions.get(pickup.volunteer_assignment_status, set()):
            return Response({'error': 'That assignment status change is not allowed.'}, status=status.HTTP_400_BAD_REQUEST)
        if new_status in {'accepted', 'en_route', 'arrived'} and pickup.donation.status != 'claimed':
            return Response({'error': 'This pickup is no longer awaiting collection.'}, status=status.HTTP_409_CONFLICT)
        pickup.volunteer_assignment_status = new_status
        pickup.save(update_fields=['volunteer_assignment_status'])
        TrackingUpdate.objects.create(pickup=pickup, status=f'volunteer_{new_status}', message=self.messages[new_status], created_by=request.user)
        return Response(PickupSerializer(pickup, context={'request': request}).data)
