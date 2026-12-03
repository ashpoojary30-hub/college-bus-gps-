import math
from datetime import datetime
from flask import Flask, jsonify, render_template, request, send_from_directory
app=Flask(__name__)
STOPS=[{"stop_name":"Main Gate","latitude":12.3050,"longitude":76.6550,"sequence":1,"is_arrived":False},{"stop_name":"City Circle","latitude":12.3150,"longitude":76.6600,"sequence":2,"is_arrived":False},{"stop_name":"Railway Station","latitude":12.3250,"longitude":76.6700,"sequence":3,"is_arrived":False},{"stop_name":"College Campus","latitude":12.3400,"longitude":76.6800,"sequence":4,"is_arrived":False}]
BUS={"bus_id":"BUS-07","latitude":12.3050,"longitude":76.6550,"average_speed_kmph":25.0,"timestamp":datetime.now().isoformat(timespec="seconds")}
progress=0.0
def distance_km(a,b,c,d):
 r=6371.0;p1,p2=math.radians(a),math.radians(c);dp,dl=math.radians(c-a),math.radians(d-b);x=math.sin(dp/2)**2+math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2;return 2*r*math.atan2(math.sqrt(x),math.sqrt(1-x))
def report():
 out=[]
 for s in STOPS:
  d=distance_km(BUS["latitude"],BUS["longitude"],s["latitude"],s["longitude"])
  if d<=.1:s["is_arrived"]=True
  out.append({**s,"distance_to_stop_km":round(d,3),"estimated_time_minutes":round(d/BUS["average_speed_kmph"]*60,1)})
 return {"bus":dict(BUS),"stops":out}
@app.route("/")
def index():return render_template("index.html")
@app.route("/style.css")
def style():return send_from_directory("public","style.css")
@app.route("/script.js")
def script():return send_from_directory("public","script.js")
@app.route("/api/status")
def status():return jsonify(report())
@app.route("/api/update_location",methods=["POST"])
def update_location():
 data=request.get_json(silent=True) or {}
 try:
  lat,lon=float(data["latitude"]),float(data["longitude"])
  if not -90<=lat<=90 or not -180<=lon<=180:raise ValueError()
 except (KeyError,TypeError,ValueError):return jsonify({"error":"Valid latitude and longitude are required"}),400
 BUS.update(latitude=lat,longitude=lon,timestamp=datetime.now().isoformat(timespec="seconds"));return jsonify(report())
@app.route("/api/simulate_step",methods=["POST"])
def simulate_step():
 global progress
 progress=min(1.0,progress+.04);a,b=STOPS[0],STOPS[-1]
 BUS.update(latitude=a["latitude"]+(b["latitude"]-a["latitude"])*progress,longitude=a["longitude"]+(b["longitude"]-a["longitude"])*progress,timestamp=datetime.now().isoformat(timespec="seconds"));return jsonify(report())
@app.route("/api/reset",methods=["POST"])
def reset():
 global progress
 progress=0.0
 for s in STOPS:s["is_arrived"]=False
 BUS.update(latitude=STOPS[0]["latitude"],longitude=STOPS[0]["longitude"],timestamp=datetime.now().isoformat(timespec="seconds"));return jsonify(report())
if __name__=="__main__":app.run(debug=True)
