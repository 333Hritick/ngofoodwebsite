import math

from django.utils import timezone
from rest_framework import serializers
from api.models import FoodDonation
from api.services.media_storage import media_url


MAX_FOOD_IMAGE_SIZE = 5 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}


class DurableImageField(serializers.FileField):
    """Accept uploaded files and serialize remote storage URLs without local media prefixes."""

    def to_representation(self, value):
        request = self.context.get('request')
        return media_url(value, request)


class FoodDonationSerializer(serializers.ModelSerializer):
    pickup_id = serializers.SerializerMethodField()
    pickup_resolution_status = serializers.SerializerMethodField()
    donor_name = serializers.SerializerMethodField()
    donor_email = serializers.SerializerMethodField()
    donor_phone = serializers.SerializerMethodField()
    donor_address = serializers.SerializerMethodField()
    delivery_photo = serializers.SerializerMethodField()
    food_image = DurableImageField(required=False, allow_null=True)
    otp_code = serializers.SerializerMethodField()
    distance_km = serializers.SerializerMethodField()
    pickup_latitude = serializers.DecimalField(max_digits=9, decimal_places=6, required=False, allow_null=True, write_only=True)
    pickup_longitude = serializers.DecimalField(max_digits=9, decimal_places=6, required=False, allow_null=True, write_only=True)

    class Meta:
        model = FoodDonation
        fields = "__all__"
        read_only_fields = ["donor", "image_assessment", "otp_verified", "status"]

    def validate(self, attrs):
        prepared_at = attrs.get('prepared_at', getattr(self.instance, 'prepared_at', None))
        expiry_time = attrs.get('expiry_time', getattr(self.instance, 'expiry_time', None))
        storage_condition = attrs.get('storage_condition', getattr(self.instance, 'storage_condition', 'unknown'))
        allergen_info = attrs.get('allergen_info', getattr(self.instance, 'allergen_info', ''))
        handling_confirmed = attrs.get('handling_confirmed', getattr(self.instance, 'handling_confirmed', False))
        pickup_window_start = attrs.get('pickup_window_start', getattr(self.instance, 'pickup_window_start', None))
        pickup_window_end = attrs.get('pickup_window_end', getattr(self.instance, 'pickup_window_end', None))
        errors = {}

        if self.instance is None:
            if pickup_window_start is None or pickup_window_end is None:
                errors['pickup_window_start'] = 'Choose a pickup window start and end time.'
            if prepared_at is None:
                errors['prepared_at'] = 'Enter when the food was prepared or packaged.'
            if storage_condition == 'unknown':
                errors['storage_condition'] = 'Select how the food has been stored.'
            if not str(allergen_info or '').strip():
                errors['allergen_info'] = "List known allergens, or enter 'None known' or 'Unknown'."
            if not handling_confirmed:
                errors['handling_confirmed'] = 'Confirm the food handling details before posting.'

        if prepared_at and prepared_at > timezone.now():
            errors['prepared_at'] = 'Preparation time cannot be in the future.'
        if prepared_at and expiry_time and prepared_at >= expiry_time:
            errors['prepared_at'] = 'Preparation time must be earlier than the best-before time.'
        if (pickup_window_start is None) != (pickup_window_end is None):
            errors['pickup_window_start'] = 'Pickup window start and end must both be provided.'
        if pickup_window_start and pickup_window_end:
            if pickup_window_end <= pickup_window_start:
                errors['pickup_window_end'] = 'Pickup window end must be after its start.'
            if pickup_window_start <= timezone.now():
                errors['pickup_window_start'] = 'Pickup window must start in the future.'
            if expiry_time and pickup_window_end > expiry_time:
                errors['pickup_window_end'] = 'Pickup window must end before the food best-before time.'
            if prepared_at and pickup_window_start < prepared_at:
                errors['pickup_window_start'] = 'Pickup cannot begin before the food is prepared or packaged.'

        latitude = attrs.get('pickup_latitude', getattr(self.instance, 'pickup_latitude', None))
        longitude = attrs.get('pickup_longitude', getattr(self.instance, 'pickup_longitude', None))
        if (latitude is None) != (longitude is None):
            errors['pickup_latitude'] = 'Pickup latitude and longitude must be provided together.'
        if latitude is not None and not -90 <= float(latitude) <= 90:
            errors['pickup_latitude'] = 'Latitude must be between -90 and 90.'
        if longitude is not None and not -180 <= float(longitude) <= 180:
            errors['pickup_longitude'] = 'Longitude must be between -180 and 180.'
        if errors:
            raise serializers.ValidationError(errors)
        return attrs

    def validate_food_image(self, uploaded_file):
        if uploaded_file.size > MAX_FOOD_IMAGE_SIZE:
            raise serializers.ValidationError("Food photos must be 5 MB or smaller.")

        content_type = getattr(uploaded_file, "content_type", "")
        if content_type not in ALLOWED_IMAGE_TYPES:
            raise serializers.ValidationError("Upload a JPEG, PNG, WebP, or GIF image.")

        signature = uploaded_file.read(12)
        uploaded_file.seek(0)
        valid_signature = (
            (content_type == "image/jpeg" and signature.startswith(b"\xff\xd8\xff"))
            or (content_type == "image/png" and signature.startswith(b"\x89PNG\r\n\x1a\n"))
            or (content_type == "image/gif" and signature[:6] in (b"GIF87a", b"GIF89a"))
            or (content_type == "image/webp" and signature[:4] == b"RIFF" and signature[8:12] == b"WEBP")
        )
        if not valid_signature:
            raise serializers.ValidationError("The uploaded file does not appear to be a valid supported image.")
        return uploaded_file

    # ✅ Donor Name
    def get_donor_name(self, obj):
        profile = getattr(obj.donor, "profile", None)
        return profile.full_name if profile and profile.full_name else obj.donor.email

    # ✅ Donor Email
    def get_donor_email(self, obj):
        return obj.donor.email

    # ✅ Donor Phone
    def get_donor_phone(self, obj):
        profile = getattr(obj.donor, "profile", None)
        return profile.phone if profile else None

    # ✅ Donor Address
    def get_donor_address(self, obj):
        return obj.pickup_address

    def get_delivery_photo(self, obj):
        request = self.context.get('request')
        try:
            return media_url(obj.pickup.delivery_photo, request)
        except Exception:
            return None

    def get_pickup_id(self, obj):
        try:
            return obj.pickup.id
        except Exception:
            return None

    def get_pickup_resolution_status(self, obj):
        try:
            return obj.pickup.resolution_status
        except Exception:
            return None

    def get_otp_code(self, obj):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if (
            obj.status == 'claimed'
            and user
            and user.is_authenticated
            and user.role == 'donor'
            and obj.donor_id == user.id
        ):
            return obj.otp_code
        return None

    def get_distance_km(self, obj):
        origin = self.context.get('match_origin')
        if not origin or obj.pickup_latitude is None or obj.pickup_longitude is None:
            return None

        origin_lat, origin_lon = origin
        lat1, lon1 = math.radians(origin_lat), math.radians(origin_lon)
        lat2, lon2 = math.radians(float(obj.pickup_latitude)), math.radians(float(obj.pickup_longitude))
        delta_lat, delta_lon = lat2 - lat1, lon2 - lon1
        haversine = math.sin(delta_lat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(delta_lon / 2) ** 2
        return round(6371.0088 * 2 * math.atan2(math.sqrt(haversine), math.sqrt(1 - haversine)), 1)
