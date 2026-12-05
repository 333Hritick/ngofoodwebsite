from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('api', '0011_fooddonation_food_image_assessment')]

    operations = [
        migrations.AddField(
            model_name='pickup',
            name='delivery_photo',
            field=models.FileField(blank=True, null=True, upload_to='delivery_photos/'),
        ),
    ]
