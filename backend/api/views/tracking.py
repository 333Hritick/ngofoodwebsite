from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db import transaction
from api.models import TrackingUpdate, Pickup, FoodDonation
from api.serializers import TrackingUpdateSerializer
from api.permissions import IsNGO
from rest_framework.parsers import MultiPartParser, FormParser
from api.services.media_storage import upload_image, MediaStorageError
import os
import logging

logger = logging.getLogger(__name__)


class TrackingUpdateView(APIView):
    """Get tracking updates for a donation"""
    permission_classes = [IsAuthenticated]
    
    def get(self, request, donation_id):
        try:
            donation = FoodDonation.objects.get(id=donation_id)
        except FoodDonation.DoesNotExist:
            return Response(
                {'error': 'Donation not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Check if user has access to this donation
        user = request.user
        if user.role == 'donor' and donation.donor != user:
            return Response(
                {'error': 'You do not have permission to view this tracking'},
                status=status.HTTP_403_FORBIDDEN
            )
        elif user.role == 'ngo':
            try:
                pickup = donation.pickup
                if pickup.ngo != user:
                    return Response(
                        {'error': 'You do not have permission to view this tracking'},
                        status=status.HTTP_403_FORBIDDEN
                    )
            except Pickup.DoesNotExist:
                return Response(
                    {'error': 'This donation has not been claimed yet'},
                    status=status.HTTP_404_NOT_FOUND
                )
        elif user.role == 'volunteer':
            try:
                pickup = donation.pickup
                profile = getattr(user, 'volunteer_profile', None)
                if not profile or pickup.assigned_volunteer_id != profile.id:
                    return Response({'error': 'You do not have permission to view this tracking'}, status=status.HTTP_403_FORBIDDEN)
            except Pickup.DoesNotExist:
                return Response({'error': 'This donation has not been claimed yet'}, status=status.HTTP_404_NOT_FOUND)
        
        # Get tracking updates
        try:
            pickup = donation.pickup
            updates = TrackingUpdate.objects.filter(pickup=pickup).order_by('created_at')
            serializer = TrackingUpdateSerializer(updates, many=True)
            return Response(serializer.data)
        except Pickup.DoesNotExist:
            return Response({'updates': []})


class UpdateStatusView(APIView):
    """Update pickup status"""
    permission_classes = [IsNGO]
    parser_classes = [MultiPartParser, FormParser]
    
    @transaction.atomic
    def post(self, request):
        pickup_id = request.data.get('pickup_id')
        new_status = request.data.get('status')
        message = request.data.get('message', '')
        
        if not pickup_id or not new_status:
            return Response(
                {'error': 'pickup_id and status are required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Validate status
        valid_statuses = ['picked_up', 'delivered']
        if new_status not in valid_statuses:
            return Response(
                {'error': f'Status must be one of: {", ".join(valid_statuses)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            pickup = Pickup.objects.select_for_update().get(id=pickup_id)
        except Pickup.DoesNotExist:
            return Response(
                {'error': 'Pickup not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Check if user is the NGO that claimed this donation
        if pickup.ngo != request.user:
            return Response(
                {'error': 'You can only update pickups you have claimed'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Check if already delivered
        if pickup.donation.status == 'delivered':
            return Response(
                {'error': 'This pickup has already been delivered'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # The pickup OTP is the sole way to enter the picked-up state.
        if not pickup.donation.otp_verified:
            return Response(
                {'error': 'Verify the donor pickup code before changing pickup status.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Validate status progression
        current_status = pickup.donation.status
        if current_status == 'delivered':
            return Response(
                {'error': 'Cannot update status of delivered donation'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if current_status != 'picked_up' or new_status != 'delivered':
            return Response(
                {'error': 'After OTP verification, the only allowed status change is picked up to delivered.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        delivery_photo = request.FILES.get('delivery_photo')
        if not delivery_photo:
            return Response(
                {'error': 'Upload a delivery photo before marking this donation delivered.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        allowed_types = {'image/jpeg', 'image/png', 'image/webp', 'image/gif'}
        if delivery_photo.size > 5 * 1024 * 1024 or getattr(delivery_photo, 'content_type', '') not in allowed_types:
            return Response(
                {'error': 'Choose a JPEG, PNG, WebP, or GIF delivery photo up to 5 MB.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        image_signature = delivery_photo.read(12)
        delivery_photo.seek(0)
        content_type = delivery_photo.content_type
        valid_signature = (
            (content_type == 'image/jpeg' and image_signature.startswith(b'\xff\xd8\xff'))
            or (content_type == 'image/png' and image_signature.startswith(b'\x89PNG\r\n\x1a\n'))
            or (content_type == 'image/gif' and image_signature[:6] in (b'GIF87a', b'GIF89a'))
            or (content_type == 'image/webp' and image_signature[:4] == b'RIFF' and image_signature[8:12] == b'WEBP')
        )
        if not valid_signature:
            return Response({'error': 'The delivery photo is not a valid supported image.'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Persist delivery photos off Render's ephemeral filesystem when configured.
        try:
            cloud_url = upload_image(delivery_photo, 'ngofoodwebsite/delivery_photos')
        except MediaStorageError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        if not cloud_url and (os.getenv('RENDER_SERVICE_ID') or os.getenv('RENDER')):
            return Response(
                {'error': 'Delivery photo storage is not configured. Set CLOUDINARY_URL on the backend, then retry.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        # Persist the Cloudinary URL and status together after storage has succeeded.
        try:
            pickup.delivery_photo = cloud_url or delivery_photo
            pickup.save(update_fields=['delivery_photo'])
            pickup.donation.status = new_status
            pickup.donation.save(update_fields=['status', 'updated_at'])
            if new_status == 'delivered' and pickup.assigned_volunteer_id:
                pickup.volunteer_assignment_status = 'completed'
            if new_status == 'delivered':
                pickup.resolution_status = 'completed'
                pickup.save(update_fields=['volunteer_assignment_status', 'resolution_status'])
        except Exception:
            logger.exception('Failed saving delivery proof/status for pickup %s', pickup.pk)
            raise

        profile = getattr(request.user, 'profile', None)
        ngo_name = (profile.organization_name or profile.full_name) if profile else request.user.email
        ngo_name = ngo_name or request.user.email
        if not message:
            if new_status == 'picked_up':
                message = f'Food picked up by {ngo_name}'
            elif new_status == 'delivered':
                message = f'Food delivered by {ngo_name}'
        
        tracking_update = TrackingUpdate.objects.create(
            pickup=pickup,
            status=new_status,
            message=message,
            created_by=request.user
        )
        
        serializer = TrackingUpdateSerializer(tracking_update)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
