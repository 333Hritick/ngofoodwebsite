from rest_framework import serializers
from api.models import FoodDonation


MAX_FOOD_IMAGE_SIZE = 5 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}


class FoodDonationSerializer(serializers.ModelSerializer):
    donor_name = serializers.SerializerMethodField()
    donor_email = serializers.SerializerMethodField()
    donor_phone = serializers.SerializerMethodField()
    donor_address = serializers.SerializerMethodField()
    delivery_photo = serializers.SerializerMethodField()
    otp_code = serializers.SerializerMethodField()

    class Meta:
        model = FoodDonation
        fields = "__all__"
        read_only_fields = ["donor", "image_assessment", "otp_verified", "status"]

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
        try:
            photo = obj.pickup.delivery_photo
        except Exception:
            return None
        if not photo:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(photo.url) if request else photo.url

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
