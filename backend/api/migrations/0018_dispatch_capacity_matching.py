from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('api', '0017_food_handling_traceability'),
    ]

    operations = [
        migrations.AddField(
            model_name='fooddonation',
            name='estimated_servings',
            field=models.PositiveIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='ngoprofile',
            name='max_meals_per_pickup',
            field=models.PositiveIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='ngoprofile',
            name='preferred_food_types',
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name='pickup',
            name='assigned_volunteer',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='pickups', to='api.volunteerprofile'),
        ),
    ]
