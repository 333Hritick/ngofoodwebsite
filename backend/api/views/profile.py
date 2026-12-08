from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import transaction
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from api.serializers import ProfileSerializer, UserSerializer
from api.models import Profile, ProfileChangeRequest


def profile_payload(user):
    data = UserSerializer(user).data
    if user.role == 'ngo':
        ngo_profile = getattr(user, 'ngoprofile', None)
        if ngo_profile:
            data['ngo_details'] = {
                'organization_name': ngo_profile.organization_name,
                'registration_number': ngo_profile.ngo_registration_number,
                'verification_status': ngo_profile.status,
                'is_verified': ngo_profile.is_verified,
            }
            if not data['profile'].get('organization_name'):
                data['profile']['organization_name'] = ngo_profile.organization_name
        pending = ProfileChangeRequest.objects.filter(user=user, status='pending').first()
        data['pending_profile_change'] = ({
            'id': pending.id,
            'proposed_data': pending.proposed_data,
            'requested_at': pending.requested_at,
        } if pending else None)
    return data

class ProfileView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        return Response(profile_payload(request.user))
    
    def patch(self, request):
        profile = getattr(request.user, "profile", None)
        if not profile:
            profile = Profile.objects.create(user=request.user)

        submitted = request.data.copy()
        email_was_sent = 'email' in submitted
        email = str(submitted.pop('email', request.user.email)).strip().lower()
        if email_was_sent:
            try:
                validate_email(email)
            except DjangoValidationError:
                return Response({'email': ['Enter a valid email address.']}, status=status.HTTP_400_BAD_REQUEST)
            if request.user.__class__.objects.filter(email__iexact=email).exclude(pk=request.user.pk).exists():
                return Response({'email': ['This email address is already in use.']}, status=status.HTTP_400_BAD_REQUEST)

        profile_fields = {'full_name', 'phone', 'address', 'organization_name'}
        profile_data = {key: submitted[key] for key in profile_fields if key in submitted}
        serializer = ProfileSerializer(profile, data=profile_data, partial=True)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        proposed = dict(serializer.validated_data)
        if email_was_sent:
            proposed['email'] = email
        if not proposed:
            return Response({'error': 'Make at least one profile change before saving.'}, status=status.HTTP_400_BAD_REQUEST)

        if request.user.role == 'ngo':
            pending = ProfileChangeRequest.objects.filter(user=request.user, status='pending').first()
            if pending:
                pending.proposed_data = proposed
                pending.save(update_fields=['proposed_data', 'updated_at'])
            else:
                pending = ProfileChangeRequest.objects.create(user=request.user, proposed_data=proposed)
            return Response(profile_payload(request.user), status=status.HTTP_202_ACCEPTED)

        with transaction.atomic():
            serializer.save()
            if email_was_sent:
                request.user.email = email
                request.user.save(update_fields=['email'])
        return Response(profile_payload(request.user))
