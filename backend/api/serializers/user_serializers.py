from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from api.models import User, Profile, NGOProfile
from api.services.ai_ngo_verifier import verify_ngo_ai
from api.services.phone import normalize_phone
from api.services.media_storage import MediaStorageError, upload_document
import logging
import os

logger = logging.getLogger(__name__)



# ==============================
# Profile Serializer
# ==============================
class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = [
            'id',
            'full_name',
            'phone',
            'address',
            'organization_name',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def validate_phone(self, value):
        if not value:
            return value
        try:
            return normalize_phone(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc


# ==============================
# User Serializer
# ==============================
class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    profile = ProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "role", "full_name", "profile"]

    def get_full_name(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.full_name if profile else obj.email


class AdminUserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    phone = serializers.SerializerMethodField()
    organization_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "role",
            "full_name",
            "phone",
            "organization_name",
            "is_active",
            "date_joined",
            "last_login",
        ]

    def get_full_name(self, obj):
        profile = getattr(obj, "profile", None)
        return (profile.full_name if profile and profile.full_name else "")

    def get_phone(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.phone if profile else ""

    def get_organization_name(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.organization_name if profile else ""

# ==============================
# Register Serializer
# ==============================
class RegisterSerializer(serializers.Serializer):

    email = serializers.EmailField(required=True)
    password = serializers.CharField(
        write_only=True,
        required=True,
        validators=[validate_password]
    )

    full_name = serializers.CharField(required=True, max_length=255)
    role = serializers.ChoiceField(choices=['donor', 'ngo'], required=True)

    phone = serializers.CharField(required=False, allow_blank=True, max_length=20)
    address = serializers.CharField(required=False, allow_blank=True)
    organization_name = serializers.CharField(required=False, allow_blank=True, max_length=255)

    ngo_registration_number = serializers.CharField(required=False, allow_blank=True)
    registration_certificate = serializers.FileField(required=False)

    # ==============================
    # Email Validation
    # ==============================
    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError(
                "A user with this email already exists."
            )
        return value.lower()

    # ==============================
    # Role Validation
    # ==============================
    def validate(self, attrs):
        if attrs.get('role') == 'ngo' and not attrs.get('organization_name'):
            raise serializers.ValidationError({
                'organization_name': 'Organization name is required for NGO accounts.'
            })
        if attrs.get('role') == 'ngo':
            certificate = attrs.get('registration_certificate')
            if not certificate:
                raise serializers.ValidationError({'registration_certificate': 'Upload an NGO registration document.'})
            if certificate.size > 5 * 1024 * 1024 or certificate.content_type not in {'application/pdf', 'image/jpeg', 'image/png'}:
                raise serializers.ValidationError({'registration_certificate': 'Upload a PDF, JPG, or PNG document up to 5 MB.'})
        if attrs.get('role') == 'donor' and not attrs.get('phone', '').strip():
            raise serializers.ValidationError({
                'phone': 'A mobile contact number is required so the NGO can coordinate the pickup.'
            })
        return attrs

    # ==============================
    # CREATE USER + PROFILE UPDATE + NGO PROFILE
    # ==============================
    def create(self, validated_data):

        role = validated_data.get("role")

        # Extract profile data
        full_name = validated_data.pop('full_name')
        phone = validated_data.pop('phone', None)
        address = validated_data.pop('address', None)
        organization_name = validated_data.pop('organization_name', None)

        # NGO fields
        ngo_registration_number = validated_data.pop('ngo_registration_number', None)
        registration_certificate = validated_data.pop('registration_certificate', None)

        certificate_url = None
        if role == 'ngo' and registration_certificate:
            try:
                certificate_url = upload_document(registration_certificate, 'ngofoodwebsite/ngo_docs')
            except MediaStorageError as exc:
                raise serializers.ValidationError({'registration_certificate': str(exc)}) from exc
            if not certificate_url and (os.getenv('RENDER_SERVICE_ID') or os.getenv('RENDER')):
                raise serializers.ValidationError({'registration_certificate': 'Document storage is unavailable on the server. Configure CLOUDINARY_URL and resubmit.'})

        #  Create user
        user = User.objects.create_user(
            username=validated_data['email'].split('@')[0],
            email=validated_data['email'],
            password=validated_data['password'],
            role=role
        )

        #  Update profile (created by signal)
        profile = getattr(user, "profile", None)
        if profile:
            profile.full_name = full_name
            profile.phone = phone
            profile.address = address
            profile.organization_name = organization_name
            profile.save()

        #  NGO PROFILE + AI VERIFY
        if role == "ngo":
            ngo_profile = NGOProfile.objects.create(
                user=user,
                organization_name=organization_name,
                ngo_registration_number=ngo_registration_number,
                registration_certificate=certificate_url or registration_certificate,
            )

            try:
                result = verify_ngo_ai(
                    ngo_profile.organization_name,
                    ngo_profile.ngo_registration_number
                )

                ngo_profile.ai_trust_score = result.get("confidence", 0)
                ngo_profile.ai_analysis = result.get("reason", "")
                ngo_profile.ai_verified = result.get("is_realistic", False)

                ngo_profile.save()

            except Exception as e:
                ngo_profile.ai_analysis = 'AI screening could not run during registration. An admin can retry it from the NGO review panel.'
                ngo_profile.save(update_fields=['ai_analysis'])
                logger.warning('Initial NGO AI screening failed for profile %s: %s', ngo_profile.pk, e)

        return user
