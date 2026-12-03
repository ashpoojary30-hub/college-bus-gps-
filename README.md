# College Bus GPS Tracker

A Flask-based college bus GPS stop-arrival estimator with a Leaflet/OpenStreetMap dashboard.

## Features
- Browser GPS with a high-accuracy request and a fallback location request
- Manual latitude/longitude entry
- Stop-by-stop distance and estimated arrival time
- Simulated bus movement and route reset
- Stateless Flask JSON API suitable for serverless deployment

## Run locally
```bash
pip install -r requirements.txt
python app.py
```
Open http://127.0.0.1:5000.

## API
- `GET /api/status`
- `POST /api/update_location` with latitude and longitude
- `POST /api/simulate_step` with progress from 0 to 1
- `POST /api/reset`

Exact device GPS requires HTTPS, browser location permission, and phone Location services. The app displays the reported GPS accuracy and provides manual coordinate entry if the device times out.
