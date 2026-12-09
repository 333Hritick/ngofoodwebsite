from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0016_alter_fooddonation_food_image_length'),
    ]

    operations = [
        migrations.AddField(
            model_name='fooddonation',
            name='prepared_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='fooddonation',
            name='storage_condition',
            field=models.CharField(choices=[('ambient', 'Room temperature'), ('refrigerated', 'Refrigerated'), ('frozen', 'Frozen'), ('hot_held', 'Kept hot'), ('unknown', 'Not specified')], default='unknown', max_length=20),
        ),
        migrations.AddField(
            model_name='fooddonation',
            name='allergen_info',
            field=models.TextField(blank=True),
        ),
        migrations.AddField(
            model_name='fooddonation',
            name='handling_confirmed',
            field=models.BooleanField(default=False),
        ),
    ]
