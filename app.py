import math
from datetime import datetime
from flask import Flask, jsonify, render_template, request, send_from_directory

app = Flask(__name__)

STOPS = [
    {"stop_name": "Main Gate", "latitude": 12.3050, "longitude": 76.6550, "sequence": 1},
    {"stop_name": "City Circle", "latitude": 12.3150, "longitude": 76.6600, "sequence": 2},
    {"stop_name": "Railway Station", "latitude": 12.3250, "longitude": 76.6700, "sequence": 3},
    {"stop_name": "College Campus", "latitude": 12.3400, "longitude": 76.6800, "sequence": 4},
]

START = (STOPS[0]["latitude"], STOPS[0]["longitude"])
END = (STOPS[-1]["latitude"], STOPS[-1]["longitude"])

def distance_km(lat1, lon1, lat2, lon2):
    radius = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    value = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * radius * math.atan2(math.sqrt(value), math.sqrt(1 - value))

def build_report(latitude, longitude):
    bus = {
        "bus_id": "BUS-07",
        "latitude": latitude,
        "longitude": longitude,
        "average_speed_kmph": 25.0,
        "timestamp": datetime.now().isoformat(timespec="seconds"),
    }
    stops = []
    for stop in STOPS:
        distance = distance_km(latitude, longitude, stop["latitude"], stop["longitude"])
        stops.append({
            **stop,
            "is_arrived": distance <= 0.1,
            "distance_to_stop_km": round(distance, 3),
            "estimated_time_minutes": round(distance / bus["average_speed_kmph"] * 60, 1),
        })
    return {"bus": bus, "stops": stops}

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/style.css")
def style():
    return send_from_directory("public", "style.css")

@app.route("/script.js")
def script():
    return send_from_directory("public", "script.js")

@app.route("/api/status")
def status():
    return jsonify(build_report(*START))

@app.route("/api/update_location", methods=["POST"])
def update_location():
    data = request.get_json(silent=True) or {}
    try:
        latitude = float(data["latitude"])
        longitude = float(data["longitude"])
        if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
            raise ValueError
    except (KeyError, TypeError, ValueError):
        return jsonify({"error": "Enter valid latitude and longitude values."}), 400
    return jsonify(build_report(latitude, longitude))

@app.route("/api/simulate_step", methods=["POST"])
def simulate_step():
    data = request.get_json(silent=True) or {}
    try:
        progress = float(data.get("progress", 0.04))
        if not 0 <= progress <= 1:
            raise ValueError
    except (TypeError, ValueError):
        return jsonify({"error": "Simulation progress must be between 0 and 1."}), 400
    latitude = START[0] + (END[0] - START[0]) * progress
    longitude = START[1] + (END[1] - START[1]) * progress
    return jsonify(build_report(latitude, longitude))

@app.route("/api/reset", methods=["POST"])
def reset():
    return jsonify(build_report(*START))

if __name__ == "__main__":
    app.run(debug=True)
