from django.db import transaction
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from api.models import Pickup, PickupFeedback


def _display_name(user, role):
    if role == 'volunteer':
        profile = getattr(user, 'volunteer_profile', None)
        return (profile.name if profile else '') or user.email
    profile = getattr(user, 'profile', None)
    if role == 'ngo' and profile and profile.organization_name:
        return profile.organization_name
    return (profile.full_name if profile else '') or user.email


def _review_targets(pickup, user):
    if user.role == 'donor' and pickup.donation.donor_id == user.id:
        return [('ngo', pickup.ngo)]
    if user.role == 'ngo' and pickup.ngo_id == user.id:
        targets = [('donor', pickup.donation.donor)]
        if pickup.assigned_volunteer_id:
            targets.append(('volunteer', pickup.assigned_volunteer.user))
        return targets
    volunteer = getattr(user, 'volunteer_profile', None)
    if user.role == 'volunteer' and volunteer and pickup.assigned_volunteer_id == volunteer.id:
        return [('ngo', pickup.ngo)]
    return None


def _feedback_payload(feedback):
    return {
        'id': feedback.id,
        'recipient_type': feedback.recipient_type,
        'recipient_name': _display_name(feedback.recipient, feedback.recipient_type),
        'author_name': _display_name(feedback.author, feedback.author.role),
        'author_role': feedback.author.role,
        'rating': feedback.rating,
        'comment': feedback.comment,
        'created_at': feedback.created_at,
    }


class PickupFeedbackView(APIView):
    permission_classes = [IsAuthenticated]

    def _get_pickup_and_targets(self, request, pickup_id):
        try:
            pickup = Pickup.objects.select_related(
                'donation__donor__profile', 'ngo__profile', 'assigned_volunteer__user__profile'
            ).get(pk=pickup_id)
        except Pickup.DoesNotExist:
            return None, None
        return pickup, _review_targets(pickup, request.user)

    def get(self, request, pickup_id):
        pickup, targets = self._get_pickup_and_targets(request, pickup_id)
        if pickup is None:
            return Response({'error': 'Pickup not found.'}, status=status.HTTP_404_NOT_FOUND)
        if targets is None:
            return Response({'error': 'You are not a participant in this pickup.'}, status=status.HTTP_403_FORBIDDEN)
        reviews = PickupFeedback.objects.filter(pickup=pickup).select_related(
            'author__profile', 'author__volunteer_profile', 'recipient__profile', 'recipient__volunteer_profile'
        )
        already_reviewed = set(reviews.filter(author=request.user).values_list('recipient_id', flat=True))
        pending = [
            {'type': role, 'name': _display_name(target, role)}
            for role, target in targets if target.id not in already_reviewed
        ] if pickup.donation.status == 'delivered' else []
        return Response({
            'ready': pickup.donation.status == 'delivered',
            'reviews': [_feedback_payload(item) for item in reviews],
            'pending_targets': pending,
        })

    @transaction.atomic
    def post(self, request, pickup_id):
        pickup, targets = self._get_pickup_and_targets(request, pickup_id)
        if pickup is None:
            return Response({'error': 'Pickup not found.'}, status=status.HTTP_404_NOT_FOUND)
        if targets is None:
            return Response({'error': 'You are not a participant in this pickup.'}, status=status.HTTP_403_FORBIDDEN)
        if pickup.donation.status != 'delivered':
            return Response({'error': 'Feedback is available after delivery is confirmed.'}, status=status.HTTP_409_CONFLICT)

        recipient_type = request.data.get('recipient_type')
        target = next((user for role, user in targets if role == recipient_type), None)
        if target is None:
            return Response({'error': 'You cannot review that participant for this pickup.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            rating = int(request.data.get('rating'))
        except (TypeError, ValueError):
            return Response({'error': 'Choose a rating from 1 to 5 stars.'}, status=status.HTTP_400_BAD_REQUEST)
        if not 1 <= rating <= 5:
            return Response({'error': 'Choose a rating from 1 to 5 stars.'}, status=status.HTTP_400_BAD_REQUEST)
        comment = str(request.data.get('comment', '')).strip()
        if len(comment) > 1000:
            return Response({'error': 'Feedback must be 1,000 characters or fewer.'}, status=status.HTTP_400_BAD_REQUEST)
        feedback, created = PickupFeedback.objects.get_or_create(
            pickup=pickup, author=request.user, recipient=target,
            defaults={'recipient_type': recipient_type, 'rating': rating, 'comment': comment},
        )
        if not created:
            return Response({'error': 'You have already reviewed this participant for this delivery.'}, status=status.HTTP_409_CONFLICT)
        return Response(_feedback_payload(feedback), status=status.HTTP_201_CREATED)
