# College Bus GPS Tracker

A Flask-based college bus GPS stop-arrival estimator with a Leaflet/OpenStreetMap dashboard.

## Features
- Live bus location dashboard and GPS location sharing
- Stop-by-stop distance and estimated arrival time
- Simulated bus movement and route reset
- Flask JSON API for status, location updates, simulation and reset

## Run locally
```bash
pip install -r requirements.txt
python app.py
```
Open http://127.0.0.1:5000.

## Deploy to Vercel
Import this GitHub repository into Vercel. Vercel detects Flask from `app.py` and installs dependencies from `requirements.txt`.

## API
- `GET /api/status`
- `POST /api/update_location` with JSON `{"latitude": 12.3, "longitude": 76.6}`
- `POST /api/simulate_step`
- `POST /api/reset`

**Demo note:** Bus and stop state is held in memory. Vercel Functions are ephemeral, so use a persistent database for production multi-request state.
