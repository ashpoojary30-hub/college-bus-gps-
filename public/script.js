"use strict";
const $=id=>document.getElementById(id);
let map,busMarker,stopMarkers=[],routeLine,simulationProgress=0,busy=false;
const START=[12.305,76.655],END=[12.340,76.680];
const STOPS=[
 {name:"Main Gate",lat:12.305,lon:76.655},
 {name:"City Circle",lat:12.315,lon:76.660},
 {name:"Railway Station",lat:12.325,lon:76.670},
 {name:"College Campus",lat:12.340,lon:76.680}
];
function message(text,kind="info"){const el=$("message");el.textContent=text;el.dataset.kind=kind;}
function setBusy(value){busy=value;["set","locate","simulate","reset"].forEach(id=>$(id).disabled=value);}
function initMap(){
 if(!window.L){message("Map tiles could not load. Check your internet connection.","error");return;}
 map=L.map("map").setView([12.322,76.667],13);
 L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap contributors",maxZoom:19}).addTo(map);
 busMarker=L.marker(START).addTo(map).bindPopup("College Bus");
}
function distanceKm(a,b,c,d){
 const rad=x=>x*Math.PI/180,R=6371,dp=rad(c-a),dl=rad(d-b);
 const h=Math.sin(dp/2)**2+Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(dl/2)**2;
 return 2*R*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
}
function drawLocation(latitude,longitude){
 if(!map||!busMarker)throw Error("Map is not ready. Reload the page.");
 busMarker.setLatLng([latitude,longitude]);
 $("bus-meta").textContent="BUS-07 · "+latitude.toFixed(5)+", "+longitude.toFixed(5);
 const points=[];$("stops").innerHTML="";
 STOPS.forEach((stop,i)=>{
  const d=distanceKm(latitude,longitude,stop.lat,stop.lon),arrived=d<=.1,p=[stop.lat,stop.lon];points.push(p);
  if(stopMarkers[i]){stopMarkers[i].setLatLng(p);stopMarkers[i].setStyle({fillColor:arrived?"#18a66a":"#e5a12b"});}
  else stopMarkers[i]=L.circleMarker(p,{radius:8,color:"#64748b",fillColor:arrived?"#18a66a":"#e5a12b",fillOpacity:1}).addTo(map).bindPopup(stop.name);
  const row=document.createElement("tr");
  [i+1,stop.name,d.toFixed(3)+" km",(d/25*60).toFixed(1)+" min"].forEach(v=>{const td=document.createElement("td");td.textContent=v;row.appendChild(td);});
  const status=document.createElement("td");status.textContent=arrived?"Arrived":"Pending";status.className=arrived?"arrived":"pending";row.appendChild(status);$("stops").appendChild(row);
 });
 if(routeLine)routeLine.setLatLngs(points);else routeLine=L.polyline(points,{color:"#1769d2",dashArray:"7 7"}).addTo(map);
}
async function syncServer(latitude,longitude){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),60000);
 try{
  const response=await fetch("/api/update_location",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({latitude,longitude}),signal:controller.signal,cache:"no-store"});
  if(!response.ok)throw Error("Server returned "+response.status);
  return true;
 }finally{clearTimeout(timer);}
}
function updateLocally(latitude,longitude,zoom=16){
 drawLocation(latitude,longitude);map.setView([latitude,longitude],zoom);
}
function getCoordinates(){
 const a=$("lat").value.trim(),b=$("lon").value.trim(),latitude=Number(a),longitude=Number(b);
 if(!a||!b||!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude< -90||latitude>90||longitude< -180||longitude>180){message("Enter valid latitude (-90 to 90) and longitude (-180 to 180).","error");return null;}
 return {latitude,longitude};
}
$("set").addEventListener("click",async()=>{
 if(busy)return;const c=getCoordinates();if(!c)return;
 setBusy(true);try{updateLocally(c.latitude,c.longitude,15);message("Location updated on the map.","success");try{await syncServer(c.latitude,c.longitude);}catch(e){message("Location is displayed on this phone. Server sync is temporarily unavailable.","error");}}catch(e){message(e.message,"error");}finally{setBusy(false);}
});
function requestGps(options,retry){
 navigator.geolocation.getCurrentPosition(async position=>{
  const latitude=position.coords.latitude,longitude=position.coords.longitude,accuracy=Math.round(position.coords.accuracy||0);
  $("lat").value=latitude.toFixed(6);$("lon").value=longitude.toFixed(6);
  if(busy)return;setBusy(true);
  try{updateLocally(latitude,longitude,16);message("Live phone location shown. GPS accuracy: about "+accuracy+" m.","success");try{await syncServer(latitude,longitude);}catch(e){message("GPS location is shown on the map. Cloud sync failed; your phone's map is still updated.","error");}}
  catch(e){message(e.message,"error");}finally{setBusy(false);}
 },error=>{
  if(error.code===error.TIMEOUT&&retry){message("GPS is slow. Trying a faster location method…");requestGps({enableHighAccuracy:false,timeout:30000,maximumAge:120000},false);return;}
  const messages={1:"Location permission is blocked. Allow location for this website in Chrome settings.",2:"Phone location unavailable. Turn on Location/GPS and try near a window.",3:"GPS timed out. Check phone Location settings or enter coordinates manually."};
  message(messages[error.code]||"Could not get GPS location. Try again.","error");
 },options);
}
$("locate").addEventListener("click",()=>{
 if(busy)return;
 if(!navigator.geolocation){message("This browser does not support GPS. Enter coordinates manually.","error");return;}
 if(!window.isSecureContext){message("GPS requires HTTPS. Open the Vercel https:// address.","error");return;}
 message("Getting your phone's GPS location. Allow the permission prompt…");
 requestGps({enableHighAccuracy:true,timeout:30000,maximumAge:10000},true);
});
$("simulate").addEventListener("click",()=>{
 if(busy)return;simulationProgress=Math.min(1,simulationProgress+.04);
 const lat=START[0]+(END[0]-START[0])*simulationProgress,lon=START[1]+(END[1]-START[1])*simulationProgress;
 updateLocally(lat,lon,14);message(simulationProgress>=1?"Bus reached the final stop. Press Reset Route to restart.":"Bus simulation moved successfully.","success");
});
$("reset").addEventListener("click",()=>{
 if(busy)return;simulationProgress=0;$("lat").value="";$("lon").value="";
 updateLocally(START[0],START[1],13);message("Route reset to Main Gate.","success");
});
initMap();
drawLocation(START[0],START[1]);
