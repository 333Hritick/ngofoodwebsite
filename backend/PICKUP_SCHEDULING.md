# Pickup scheduling operations

## Enable expiry processing and reminders on Render

The backend command is:

```text
python manage.py process_food_pickups
```

Create a Render Cron Job from the same repository and backend branch. Use the backend directory as the root directory, the same build command and environment variables as the web service, and run the command above every 15 minutes. The command expires offers that passed their best-before time, closes claimed pickups that expired before collection, and sends a 24-hour or one-hour reminder for active pickup windows.

Email reminders require these backend environment variables:

- `EMAIL_HOST`
- `EMAIL_PORT`
- `EMAIL_HOST_USER`
- `EMAIL_HOST_PASSWORD`
- `EMAIL_USE_TLS` (`True` or `False`)
- `DEFAULT_FROM_EMAIL` (recommended)

If SMTP is not configured, offer expiry still runs and the command reports that email reminders are disabled. After setting up the Cron Job, run the command once manually in its Shell to verify the configuration.

## Pickup outcomes

- Donors choose a future pickup window that ends before the best-before time.
- A donor can cancel a claimed donation, which closes that offer.
- An NGO can release an uncollected offer back to the available list.
- The NGO or assigned volunteer can report a missed pickup after the pickup window ends. The donor must confirm the food is still available and choose a new window before another NGO claims it.
- Offers that pass their best-before time expire and cannot be claimed or collected.
