from django.contrib.auth.models import AbstractUser
from django.db import models
import random
from django.db.models.signals import post_save
from django.dispatch import receiver


# ==============================
# USER MODEL
# ==============================
class User(AbstractUser):

    ROLE_CHOICES = [
        ('donor', 'Donor'),
        ('ngo', 'NGO'),
        ('volunteer', 'Volunteer'),
        ('admin', 'Admin'),
    ]

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default='donor')

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    def __str__(self):
        return self.email


# ==============================
# PROFILE
# ==============================
class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    full_name = models.CharField(max_length=255, blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    organization_name = models.CharField(max_length=255, blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class ProfileChangeRequest(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='profile_change_requests')
    proposed_data = models.JSONField(default=dict)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='pending')
    review_note = models.TextField(blank=True)
    requested_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    reviewed_at = models.DateTimeField(blank=True, null=True)
    reviewed_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, blank=True, null=True, related_name='reviewed_profile_changes'
    )

    class Meta:
        ordering = ['-requested_at']


# ==============================
# FOOD DONATION
# ==============================
class FoodDonation(models.Model):

    FOOD_TYPE_CHOICES = [
        ('cooked', 'Cooked Food'),
        ('packaged', 'Packaged Food'),
        ('fresh_produce', 'Fresh Produce'),
        ('baked', 'Baked Goods'),
        ('other', 'Other'),
    ]

    STORAGE_CONDITION_CHOICES = [
        ('ambient', 'Room temperature'),
        ('refrigerated', 'Refrigerated'),
        ('frozen', 'Frozen'),
        ('hot_held', 'Kept hot'),
        ('unknown', 'Not specified'),
    ]

    STATUS_CHOICES = [
        ('available', 'Available'),
        ('claimed', 'Claimed'),
        ('picked_up', 'Picked Up'),
        ('delivered', 'Delivered'),
        ('cancelled', 'Cancelled'),
        ('expired', 'Expired'),
    ]

    donor = models.ForeignKey(User, on_delete=models.CASCADE, related_name='donations')

    title = models.CharField(max_length=255)
    description = models.TextField()
    quantity = models.CharField(max_length=100)
    food_type = models.CharField(max_length=20, choices=FOOD_TYPE_CHOICES, default='cooked')
    expiry_time = models.DateTimeField()
    pickup_window_start = models.DateTimeField(blank=True, null=True)
    pickup_window_end = models.DateTimeField(blank=True, null=True)
    prepared_at = models.DateTimeField(blank=True, null=True)
    storage_condition = models.CharField(max_length=20, choices=STORAGE_CONDITION_CHOICES, default='unknown')
    allergen_info = models.TextField(blank=True)
    handling_confirmed = models.BooleanField(default=False)
    estimated_servings = models.PositiveIntegerField(blank=True, null=True)
    pickup_address = models.TextField()
    pickup_latitude = models.DecimalField(max_digits=9, decimal_places=6, blank=True, null=True)
    pickup_longitude = models.DecimalField(max_digits=9, decimal_places=6, blank=True, null=True)
    food_image = models.FileField(upload_to="food_images/", blank=True, null=True, max_length=1000)
    image_assessment = models.JSONField(blank=True, null=True)

    otp_code = models.CharField(max_length=6, blank=True, null=True)
    otp_verified = models.BooleanField(default=False)

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='available')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def generate_otp(self):
        self.otp_code = str(random.randint(100000, 999999))

    def __str__(self):
        return f"{self.title} by {self.donor.email}"


# ==============================
# PICKUP
# ==============================
class Pickup(models.Model):
    VOLUNTEER_ASSIGNMENT_CHOICES = [
        ('pending', 'Awaiting response'), ('accepted', 'Accepted'), ('declined', 'Declined'),
        ('en_route', 'En route'), ('arrived', 'Arrived'), ('collected', 'Collected'), ('completed', 'Completed'),
        ('released', 'Released'), ('missed', 'Missed pickup'), ('cancelled', 'Cancelled'), ('expired', 'Expired'),
    ]
    RESOLUTION_CHOICES = [
        ('scheduled', 'Scheduled'), ('released', 'Released for reassignment'),
        ('cancelled', 'Cancelled by donor'), ('no_show', 'Missed pickup'),
        ('expired', 'Expired'), ('completed', 'Completed'),
    ]
    donation = models.OneToOneField(FoodDonation, on_delete=models.CASCADE, related_name='pickup')
    ngo = models.ForeignKey(User, on_delete=models.CASCADE, related_name='pickups')
    delivery_photo = models.FileField(upload_to='delivery_photos/', blank=True, null=True, max_length=1000)
    assigned_volunteer = models.ForeignKey(
        'api.VolunteerProfile', on_delete=models.SET_NULL, blank=True, null=True, related_name='pickups'
    )
    volunteer_assignment_status = models.CharField(max_length=12, choices=VOLUNTEER_ASSIGNMENT_CHOICES, default='pending')
    resolution_status = models.CharField(max_length=12, choices=RESOLUTION_CHOICES, default='scheduled')
    resolution_reason = models.CharField(max_length=500, blank=True)
    reminder_24h_sent = models.BooleanField(default=False)
    reminder_1h_sent = models.BooleanField(default=False)
    claimed_at = models.DateTimeField(auto_now_add=True)


# ==============================
# TRACKING UPDATE
# ==============================
class TrackingUpdate(models.Model):
    pickup = models.ForeignKey(Pickup, on_delete=models.CASCADE, related_name='tracking_updates')
    status = models.CharField(max_length=20)
    message = models.TextField()
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']


class PickupFeedback(models.Model):
    RECIPIENT_TYPES = [
        ('donor', 'Donor'), ('ngo', 'NGO'), ('volunteer', 'Volunteer'),
    ]
    pickup = models.ForeignKey(Pickup, on_delete=models.CASCADE, related_name='feedback')
    author = models.ForeignKey(User, on_delete=models.CASCADE, related_name='authored_pickup_feedback')
    recipient = models.ForeignKey(User, on_delete=models.CASCADE, related_name='received_pickup_feedback')
    recipient_type = models.CharField(max_length=12, choices=RECIPIENT_TYPES)
    rating = models.PositiveSmallIntegerField()
    comment = models.CharField(max_length=1000, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']
        constraints = [
            models.UniqueConstraint(fields=['pickup', 'author', 'recipient'], name='unique_pickup_feedback_by_author'),
            models.CheckConstraint(condition=models.Q(rating__gte=1, rating__lte=5), name='pickup_feedback_rating_1_to_5'),
        ]


# ==============================
# NGO PROFILE
# ==============================
class NGOProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    organization_name = models.CharField(max_length=200)
    ngo_registration_number = models.CharField(max_length=100)
    registration_certificate = models.FileField(upload_to="ngo_docs/", max_length=1000)
    is_verified = models.BooleanField(default=False)
    status = models.CharField(
        max_length=20,
        choices=[("pending","Pending"),("approved","Approved"),("rejected","Rejected")],
        default="pending"
    )

    ai_trust_score = models.IntegerField(default=0)
    ai_verified = models.BooleanField(default=False)
    ai_analysis = models.TextField(blank=True, null=True)
    preferred_food_types = models.JSONField(default=list, blank=True)
    max_meals_per_pickup = models.PositiveIntegerField(blank=True, null=True)


# ==============================
# SIGNAL (FIXED + SAFE)
# ==============================
@receiver(post_save, sender=User)
def create_profile(sender, instance, created, **kwargs):
    if created:
        Profile.objects.get_or_create(user=instance)   


class VolunteerProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="volunteer_profile")

    is_volunteer = models.BooleanField(default=False)

    volunteer_status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending'),
            ('approved', 'Approved'),
            ('rejected', 'Rejected')
        ],
        default='pending'
    )
    name = models.CharField(max_length=255, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20, blank=True)

    city = models.CharField(max_length=100, blank=True)
    id_proof = models.FileField(upload_to='volunteer_ids/', blank=True, null=True, max_length=1000)
    availability = models.CharField(max_length=100, blank=True)


class AdminAuditLog(models.Model):
    actor = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="admin_audit_events",
    )
    actor_email = models.EmailField(blank=True)
    action = models.CharField(max_length=80)
    target_type = models.CharField(max_length=80)
    target_id = models.CharField(max_length=80, blank=True)
    target_label = models.CharField(max_length=255, blank=True)
    details = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.actor_email or 'Admin'} {self.action} {self.target_type}"
