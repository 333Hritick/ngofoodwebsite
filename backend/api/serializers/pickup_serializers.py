from rest_framework import serializers
from api.models import Pickup
from .donation_serializers import FoodDonationSerializer
from api.services.media_storage import media_url


class PickupSerializer(serializers.ModelSerializer):
    donation = serializers.SerializerMethodField()
    donor_name = serializers.SerializerMethodField()
    status = serializers.CharField(source='donation.status', read_only=True)
    ngo_name = serializers.SerializerMethodField()
    delivery_photo = serializers.SerializerMethodField()
    assigned_volunteer = serializers.SerializerMethodField()

    class Meta:
        model = Pickup
        fields = ['id', 'donation', 'donor_name','ngo_name', 'status', 'claimed_at', 'delivery_photo', 'assigned_volunteer', 'volunteer_assignment_status', 'resolution_status', 'resolution_reason']

    def get_assigned_volunteer(self, obj):
        volunteer = obj.assigned_volunteer
        if not volunteer:
            return None
        return {
            'id': volunteer.id,
            'name': volunteer.name or volunteer.user.email,
            'phone': volunteer.phone,
            'city': volunteer.city,
            'availability': volunteer.availability,
        }

    def get_delivery_photo(self, obj):
        request = self.context.get('request')
        try:
            return media_url(obj.delivery_photo, request)
        except Exception:
            return None

    def get_donation(self, obj):
        return FoodDonationSerializer(
            obj.donation,
            context=self.context
        ).data

    def get_donor_name(self, obj):
        profile = getattr(obj.donation.donor, "profile", None)
        return profile.full_name if profile and profile.full_name else obj.donation.donor.email
    


    def get_ngo_name(self, obj):
        profile = getattr(obj.ngo, "profile", None)
        return profile.organization_name if profile else obj.ngo.email
