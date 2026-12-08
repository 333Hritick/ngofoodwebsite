from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0014_profilechangerequest'),
    ]

    operations = [
        migrations.AlterField(
            model_name='pickup',
            name='delivery_photo',
            field=models.FileField(blank=True, max_length=1000, null=True, upload_to='delivery_photos/'),
        ),
    ]
