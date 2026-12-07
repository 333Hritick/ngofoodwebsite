from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0012_pickup_delivery_photo'),
    ]

    operations = [
        migrations.AddField(
            model_name='fooddonation',
            name='pickup_latitude',
            field=models.DecimalField(blank=True, decimal_places=6, max_digits=9, null=True),
        ),
        migrations.AddField(
            model_name='fooddonation',
            name='pickup_longitude',
            field=models.DecimalField(blank=True, decimal_places=6, max_digits=9, null=True),
        ),
    ]
