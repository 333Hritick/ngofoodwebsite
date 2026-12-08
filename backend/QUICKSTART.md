# Quick Start Guide

## Running the Backend

### Food photo AI review

Set `OPENAI_API_KEY` in the backend's environment (Render: **Environment** → add variable) to enable image review. After saving it, redeploy the backend. A completed review shows a visual-condition label, observations, and an AI confidence percentage. That percentage describes confidence in the visual review; it is not a food safety score. Without the key, donation photos still save and the dashboard shows that AI review is unavailable.

### Free pickup-code verification

Pickup claims use an in-app six-digit code and do not require an SMS provider or paid account. When an NGO claims a donation, the code appears only in that donor's dashboard. The donor shares it with the NGO at the handoff; the NGO must enter it before the donation can move to `picked_up`. The code is not returned to NGO or admin accounts.

### Durable food and delivery photo storage

Render does not retain files written to its local filesystem across restarts, and this app does not serve local media files in production. Durable delivery photos require Cloudinary storage:

1. In Cloudinary Console, copy the account's API environment variable (it begins with `cloudinary://`). Keep it private.
2. In Render, open the **backend web service → Environment → Add Environment Variable**.
3. Set the key to `CLOUDINARY_URL` and paste the full Cloudinary URL as its value. Do not add this variable to Vercel and do not commit it to Git.
4. Save the environment change and redeploy/restart the backend. Retry the delivery photo upload after the service is live.

Until this is configured, the API refuses new donor food-photo uploads and won't mark a delivery complete without saving its proof photo. After configuration, post new donations and retry delivery photos. Older images stored on Render's temporary disk may be lost and need to be uploaded again.

For local development, copy `foodfrontend/.env.example` to `foodfrontend/.env.local` to point the frontend at the local Django server. Vite reads the API URL when it starts, so restart the frontend after changing it. Production frontend builds must use their intended `VITE_API_BASE_URL`.

1. **Activate virtual environment**
```bash
cd backend
venv\Scripts\activate
```

2. **Start the server**
```bash
python manage.py runserver
```

Server will be running at: `https://ngofoodwebsite.onrender.com/api/`

## Testing the API

### 1. Register a Donor
```bash
POST https://ngofoodwebsite.onrender.com/api/auth/register
Content-Type: application/json

{
  "email": "donor@example.com",
  "password": "testpass123",
  "full_name": "John Donor",
  "role": "donor",
  "phone": "+1234567890",
  "address": "123 Main Street"
}
```

### 2. Register an NGO
```bash
POST https://ngofoodwebsite.onrender.com/api/auth/register
Content-Type: application/json

{
  "email": "ngo@example.com",
  "password": "testpass123",
  "full_name": "Jane NGO Worker",
  "role": "ngo",
  "phone": "+0987654321",
  "address": "456 NGO Street",
  "organization_name": "Food Helpers NGO"
}
```

### 3. Login
```bash
POST https://ngofoodwebsite.onrender.com/api/auth/login
Content-Type: application/json

{
  "email": "donor@example.com",
  "password": "testpass123"
}
```

Save the `access` token from the response!

### 4. Create a Donation (as Donor)
```bash
POST https://ngofoodwebsite.onrender.com/api/donations
Authorization: Bearer YOUR_ACCESS_TOKEN
Content-Type: application/json

{
  "title": "Fresh Vegetables",
  "description": "10kg of fresh organic vegetables",
  "quantity": "Serves 20 people",
  "food_type": "fresh_produce",
  "expiry_time": "2026-01-30T18:00:00Z",
  "pickup_address": "123 Main Street"
}
```

### 5. View Available Donations (as NGO)
```bash
GET https://ngofoodwebsite.onrender.com/api/donations/available
Authorization: Bearer YOUR_NGO_ACCESS_TOKEN
```

### 6. Claim Donation (as NGO)
```bash
POST https://ngofoodwebsite.onrender.com/api/pickups/claim
Authorization: Bearer YOUR_NGO_ACCESS_TOKEN
Content-Type: application/json

{
  "donation_id": 1
}
```

### 7. Verify Pickup Code (as NGO)
```bash
POST https://ngofoodwebsite.onrender.com/api/pickups/verify-otp/
Authorization: Bearer YOUR_NGO_ACCESS_TOKEN
Content-Type: application/json

{
  "donation_id": 1,
  "otp": "123456"
}
```

### 8. Mark Delivered with a Photo (as NGO)

Submit `multipart/form-data` to `/api/tracking/update` with `pickup_id`, `status=delivered`, and a `delivery_photo` image. OTP verification must happen first. The donor can view the photo on their donation card.

### 9. Track Donation
```bash
GET https://ngofoodwebsite.onrender.com/api/tracking/1
Authorization: Bearer YOUR_ACCESS_TOKEN
```

## Using Postman or Thunder Client

1. Import the API endpoints above
2. Set `Authorization` header with Bearer token
3. Set `Content-Type: application/json` for POST/PATCH requests

## Admin Panel

1. Create superuser:
```bash
python manage.py createsuperuser
```

2. Access at: `https://ngofoodwebsite.onrender.com/admin/`

## Troubleshooting

### Port Already in Use
```bash
python manage.py runserver 8001
```

### Database Issues
```bash
python manage.py migrate
```

### Reset Database
```bash
# Delete db.sqlite3 file
python manage.py migrate
python manage.py createsuperuser
```

## Next Steps

1. Connect your React frontend to these endpoints
2. Update axios base URL to `https://ngofoodwebsite.onrender.com/api/`
3. Store JWT tokens in localStorage or cookies
4. Add token to all API requests in Authorization header
