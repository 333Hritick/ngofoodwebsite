from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.generics import ListAPIView
from rest_framework.exceptions import APIException
from django.db.models import Q
from django.utils import timezone

from api.models import FoodDonation
from api.serializers import FoodDonationSerializer
from api.permissions import IsDonor, IsNGO, IsOwnerOrReadOnly
from api.services.food_image_assessment import assess_food_image
from api.services.media_storage import upload_image, MediaStorageError
import os


class DonationImageStorageError(APIException):
    status_code = status.HTTP_502_BAD_GATEWAY
    default_detail = 'The food photo could not be saved to cloud storage.'
    default_code = 'food_image_storage_failed'


class DonationImageStorageUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = 'Food photo storage is not configured on the server.'
    default_code = 'food_image_storage_not_configured'


class FoodDonationViewSet(viewsets.ModelViewSet):
    serializer_class = FoodDonationSerializer
    permission_classes = [IsAuthenticated]

    # ✅ Proper role-based queryset (FIXED)
    def get_queryset(self):
        user = self.request.user
        print("CURRENT USER:", user.email, user.role)

        base_queryset = FoodDonation.objects.select_related(
            "donor",
            "donor__profile",
            "pickup",
        ).order_by('-id')  # 🔥 latest first

        # ✅ Donor view (ONLY their donations)
        if user.role and user.role.lower() == 'donor':
            print("DONOR MATCH")
            return base_queryset.filter(donor__id=user.id)

        # ✅ NGO view (available + claimed by them)
        elif user.role and user.role.lower() == 'ngo':
            print("NGO MATCH")
            return base_queryset.filter(
                Q(status='available', expiry_time__gt=timezone.now()) | Q(pickup__ngo=user)
            ).distinct()

        # ✅ Admin view (all data)
        elif user.role and user.role.lower() == 'admin':
            print("ADMIN MATCH")
            return base_queryset.all()

        print("NO MATCH ❌")
        return FoodDonation.objects.none()

    @action(detail=False, methods=['post'], permission_classes=[IsNGO], url_path='nearby')
    def nearby(self, request):
        try:
            latitude = float(request.data.get('latitude'))
            longitude = float(request.data.get('longitude'))
        except (TypeError, ValueError):
            return Response({'error': 'Valid latitude and longitude are required.'}, status=status.HTTP_400_BAD_REQUEST)

        if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
            return Response({'error': 'Location coordinates are outside the valid range.'}, status=status.HTTP_400_BAD_REQUEST)

        donations = FoodDonation.objects.select_related('donor', 'donor__profile', 'pickup').filter(
            status='available', expiry_time__gt=timezone.now()
        ).order_by('-id')
        serializer = self.get_serializer(
            donations,
            many=True,
            context={**self.get_serializer_context(), 'match_origin': (latitude, longitude)},
        )
        results = list(serializer.data)
        ngo_profile = getattr(request.user, 'ngoprofile', None)
        preferred_types = set(ngo_profile.preferred_food_types or []) if ngo_profile else set()
        max_meals = ngo_profile.max_meals_per_pickup if ngo_profile else None
        for donation in results:
            food_match = not preferred_types or donation['food_type'] in preferred_types
            servings = donation.get('estimated_servings')
            capacity_match = max_meals is None or servings is None or servings <= max_meals
            donation['matches_food_needs'] = food_match
            donation['within_capacity'] = capacity_match if servings is not None else None
            donation['match_reasons'] = [
                reason for condition, reason in (
                    (food_match and bool(preferred_types), 'Matches your preferred food types'),
                    (max_meals is not None and servings is not None and capacity_match, 'Fits your serving capacity'),
                    (servings is None and max_meals is not None, 'Serving estimate not provided; check capacity'),
                    (not food_match, 'Outside your preferred food types'),
                    (not capacity_match, 'Above your stated serving capacity'),
                ) if condition
            ]
        results.sort(key=lambda donation: (
            not donation['matches_food_needs'],
            donation['within_capacity'] is False,
            donation['distance_km'] is None,
            donation['distance_km'] if donation['distance_km'] is not None else float('inf'),
            donation['expiry_time'],
        ))
        return Response(results)

    # ✅ Role-based permissions
    def get_permissions(self):
        if self.action == 'nearby':
            return [IsNGO()]
        if self.action in ['create', 'review_image']:
            return [IsDonor()]
        elif self.action in ['update', 'partial_update', 'destroy']:
            return [IsAuthenticated(), IsOwnerOrReadOnly()]
        return [IsAuthenticated()]

    # ✅ Auto assign donor
    def perform_create(self, serializer):
        uploaded_image = serializer.validated_data.get('food_image')
        save_kwargs = {}
        if uploaded_image:
            try:
                cloud_url = upload_image(uploaded_image, 'ngofoodwebsite/food_images')
            except MediaStorageError as exc:
                raise DonationImageStorageError(str(exc)) from exc

            if not cloud_url and (os.getenv('RENDER_SERVICE_ID') or os.getenv('RENDER')):
                raise DonationImageStorageUnavailable(
                    detail='Food photo storage is not configured. Add CLOUDINARY_URL to the backend service and redeploy before posting a photo.',
                    code='food_image_storage_not_configured',
                )
            if cloud_url:
                save_kwargs['food_image'] = cloud_url

            uploaded_image.seek(0)
            save_kwargs['image_assessment'] = assess_food_image(uploaded_image)

        serializer.save(donor=self.request.user, **save_kwargs)

    @action(detail=True, methods=['post'], permission_classes=[IsDonor], url_path='review-image')
    def review_image(self, request, pk=None):
        donation = self.get_object()
        if not donation.food_image:
            return Response({'error': 'Add a food photo before requesting an AI review.'}, status=status.HTTP_400_BAD_REQUEST)

        donation.image_assessment = assess_food_image(donation.food_image)
        donation.save(update_fields=['image_assessment', 'updated_at'])
        return Response(self.get_serializer(donation).data)

    @action(detail=True, methods=['post'], permission_classes=[IsDonor], url_path='reschedule-window')
    def reschedule_window(self, request, pk=None):
        donation = self.get_object()
        if donation.status != 'available' or not hasattr(donation, 'pickup') or donation.pickup.resolution_status not in {'released', 'no_show'}:
            return Response({'error': 'Only a released or missed pickup can be rescheduled.'}, status=status.HTTP_409_CONFLICT)
        start = request.data.get('pickup_window_start')
        end = request.data.get('pickup_window_end')
        from rest_framework.fields import DateTimeField
        try:
            start = DateTimeField().to_internal_value(start)
            end = DateTimeField().to_internal_value(end)
        except Exception:
            return Response({'error': 'Provide a valid pickup window start and end.'}, status=status.HTTP_400_BAD_REQUEST)
        now = timezone.now()
        if start <= now or end <= start:
            return Response({'error': 'Choose a future pickup window with an end after its start.'}, status=status.HTTP_400_BAD_REQUEST)
        if end > donation.expiry_time:
            return Response({'error': 'The new pickup window must end before the best-before time.'}, status=status.HTTP_400_BAD_REQUEST)
        if donation.prepared_at and start < donation.prepared_at:
            return Response({'error': 'Pickup cannot begin before the food is prepared or packaged.'}, status=status.HTTP_400_BAD_REQUEST)
        donation.pickup_window_start = start
        donation.pickup_window_end = end
        donation.save(update_fields=['pickup_window_start', 'pickup_window_end', 'updated_at'])
        from api.models import TrackingUpdate
        TrackingUpdate.objects.create(
            pickup=donation.pickup, status='offer_rescheduled',
            message=f'Donor confirmed the offer is still available and rescheduled pickup to {timezone.localtime(start).strftime("%b %d %I:%M %p")}–{timezone.localtime(end).strftime("%I:%M %p %Z")}.',
            created_by=request.user,
        )
        return Response(self.get_serializer(donation).data)

    # ✅ Prevent delete after claim
    def destroy(self, request, *args, **kwargs):
     instance = self.get_object()

    # ✅ safety check
     if not instance.donor:
        return Response(
            {'error': 'Donation has no donor assigned'},
            status=status.HTTP_400_BAD_REQUEST
        )

     if instance.status != 'available':
        return Response(
            {'error': 'Cannot delete donation that has been claimed'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # ✅ SAFE comparison
     if instance.donor_id != request.user.id:
        return Response(
            {'error': 'You can only delete your own donations'},
            status=status.HTTP_403_FORBIDDEN
        )

     self.perform_destroy(instance)
     return Response(status=status.HTTP_204_NO_CONTENT)
    # ✅ Available donations endpoint
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def available(self, request):
        donations = FoodDonation.objects.select_related(
            "donor",
            "donor__profile",
            "pickup",
        ).filter(status='available', expiry_time__gt=timezone.now()).order_by('-id')

        serializer = self.get_serializer(donations, many=True)
        return Response(serializer.data)


# ✅ NGO Donation List View (optional)
class NGODonationListView(ListAPIView):
    serializer_class = FoodDonationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return FoodDonation.objects.select_related('pickup').all().order_by('-id')

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context.update({"request": self.request})
        return context
