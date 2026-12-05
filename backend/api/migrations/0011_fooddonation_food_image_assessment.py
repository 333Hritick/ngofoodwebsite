from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0010_adminauditlog"),
    ]

    operations = [
        migrations.AddField(
            model_name="fooddonation",
            name="food_image",
            field=models.FileField(blank=True, null=True, upload_to="food_images/"),
        ),
        migrations.AddField(
            model_name="fooddonation",
            name="image_assessment",
            field=models.JSONField(blank=True, null=True),
        ),
    ]
