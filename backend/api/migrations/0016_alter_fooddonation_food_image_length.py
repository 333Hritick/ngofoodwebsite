from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0015_alter_pickup_delivery_photo_length'),
    ]

    operations = [
        migrations.AlterField(
            model_name='fooddonation',
            name='food_image',
            field=models.FileField(blank=True, max_length=1000, null=True, upload_to='food_images/'),
        ),
    ]
