from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from api.models import FoodDonation
from api.permissions import IsNGO


class NGOPreferencesView(APIView):
    permission_classes = [IsNGO]

    def get_object(self, request):
        return getattr(request.user, 'ngoprofile', None)

    def get(self, request):
        profile = self.get_object(request)
        if not profile:
            return Response({'error': 'NGO profile was not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response({
            'preferred_food_types': profile.preferred_food_types or [],
            'max_meals_per_pickup': profile.max_meals_per_pickup,
        })

    def patch(self, request):
        profile = self.get_object(request)
        if not profile:
            return Response({'error': 'NGO profile was not found.'}, status=status.HTTP_404_NOT_FOUND)

        errors = {}
        if 'preferred_food_types' in request.data:
            food_types = request.data.get('preferred_food_types')
            allowed = {choice[0] for choice in FoodDonation.FOOD_TYPE_CHOICES}
            if not isinstance(food_types, list) or any(item not in allowed for item in food_types):
                errors['preferred_food_types'] = 'Choose valid food types.'
            else:
                profile.preferred_food_types = list(dict.fromkeys(food_types))

        if 'max_meals_per_pickup' in request.data:
            value = request.data.get('max_meals_per_pickup')
            if value in ('', None):
                profile.max_meals_per_pickup = None
            else:
                try:
                    capacity = int(value)
                    if capacity < 1 or capacity > 100000:
                        raise ValueError
                    profile.max_meals_per_pickup = capacity
                except (TypeError, ValueError):
                    errors['max_meals_per_pickup'] = 'Enter a whole number from 1 to 100000, or leave it blank.'

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)
        profile.save(update_fields=['preferred_food_types', 'max_meals_per_pickup'])
        return self.get(request)
