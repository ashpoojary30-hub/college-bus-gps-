"use strict";

const $ = (id) => document.getElementById(id);
let map;
let busMarker;
let stopMarkers = [];
let routeLine;
let simulationProgress = 0;
let busy = false;

const routeStart = [12.3050, 76.6550];
const routeEnd = [12.3400, 76.6800];

function setMessage(message, kind = "info") {
  const el = $("message");
  if (!el) return;
  el.textContent = message;
  el.dataset.kind = kind;
}

function setBusy(value) {
  busy = value;
  ["set", "locate", "simulate", "reset"].forEach((id) => {
    const button = $(id);
    if (button) button.disabled = value;
  });
}

function initMap() {
  if (!window.L || !$("map")) {
    setMessage("The map library did not load. Check your internet connection and reload.", "error");
    return;
  }
  map = L.map("map").setView([12.322, 76.667], 13);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap contributors",
    maxZoom: 19
  }).addTo(map);
  busMarker = L.marker(routeStart).addTo(map).bindPopup("College Bus");
}

async function api(path, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Server request failed (" + response.status + ").");
    return data;
  } catch (error) {
    if (error.name === "AbortError") throw new Error("The server took too long to respond. Please try again.");
    if (error instanceof TypeError) throw new Error("Network connection failed. Check your internet and try again.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function render(data) {
  if (!map || !busMarker || !data || !data.bus || !Array.isArray(data.stops)) {
    throw new Error("The map data is incomplete. Reload the page and try again.");
  }
  const bus = data.bus;
  const lat = Number(bus.latitude);
  const lon = Number(bus.longitude);
  $("bus-meta").textContent = bus.bus_id + " · " + lat.toFixed(5) + ", " + lon.toFixed(5);
  busMarker.setLatLng([lat, lon]);

  const stopCoordinates = [];
  $("stops").innerHTML = "";
  data.stops.forEach((stop, index) => {
    const point = [Number(stop.latitude), Number(stop.longitude)];
    stopCoordinates.push(point);
    const arrived = Boolean(stop.is_arrived);
    if (stopMarkers[index]) {
      stopMarkers[index].setLatLng(point);
      stopMarkers[index].setStyle({ fillColor: arrived ? "#18a66a" : "#e5a12b" });
    } else {
      stopMarkers[index] = L.circleMarker(point, {
        radius: 8, color: "#64748b",
        fillColor: arrived ? "#18a66a" : "#e5a12b",
        fillOpacity: 1
      }).addTo(map).bindPopup(stop.stop_name);
    }
    const row = document.createElement("tr");
    [stop.sequence, stop.stop_name, stop.distance_to_stop_km + " km",
      stop.estimated_time_minutes + " min"].forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.appendChild(cell);
    });
    const statusCell = document.createElement("td");
    statusCell.textContent = arrived ? "Arrived" : "Pending";
    statusCell.className = arrived ? "arrived" : "pending";
    row.appendChild(statusCell);
    $("stops").appendChild(row);
  });

  if (routeLine) routeLine.setLatLngs(stopCoordinates);
  else routeLine = L.polyline(stopCoordinates, { color: "#1769d2", dashArray: "7 7" }).addTo(map);
}

async function perform(path, body, successMessage) {
  if (busy) return;
  setBusy(true);
  setMessage("Working…");
  try {
    const data = await api(path, body);
    render(data);
    setMessage(successMessage, "success");
  } catch (error) {
    setMessage(error.message, "error");
  } finally {
    setBusy(false);
  }
}

function validCoordinates() {
  const latitude = Number($("lat").value);
  const longitude = Number($("lon").value);
  if ($("lat").value.trim() === "" || $("lon").value.trim() === "" ||
      !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    setMessage("Enter a valid latitude (-90 to 90) and longitude (-180 to 180).", "error");
    return null;
  }
  return { latitude, longitude };
}

function locateWithOptions(options, retry) {
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;
      const accuracy = Math.round(position.coords.accuracy || 0);
      $("lat").value = latitude.toFixed(6);
      $("lon").value = longitude.toFixed(6);
      setMessage("GPS found (about " + accuracy + " m accuracy). Updating map…");
      await perform("/api/update_location", { latitude, longitude },
        "Your location is on the map. GPS accuracy: about " + accuracy + " metres.");
      map.setView([latitude, longitude], 16);
    },
    (error) => {
      if (error.code === error.TIMEOUT && retry) {
        setMessage("GPS is taking longer than expected. Trying the phone's faster location method…");
        locateWithOptions({ enableHighAccuracy: false, timeout: 25000, maximumAge: 120000 }, false);
        return;
      }
      const messages = {
        1: "Location permission is blocked. Allow location access for this site in your browser settings, then try again.",
        2: "Your device could not determine a location. Turn on phone Location/GPS, move near a window, and retry.",
        3: "GPS timed out again. Check that phone Location is on and browser permission is allowed, or enter latitude and longitude manually."
      };
      setMessage(messages[error.code] || "Could not get your location. Please try again or enter coordinates manually.", "error");
    },
    options
  );
}

$("set").addEventListener("click", () => {
  const coordinates = validCoordinates();
  if (coordinates) {
    perform("/api/update_location", coordinates, "Bus location updated successfully.");
    map.setView([coordinates.latitude, coordinates.longitude], 15);
  }
});

$("locate").addEventListener("click", () => {
  if (!navigator.geolocation) {
    setMessage("This browser does not support GPS location. Enter latitude and longitude manually.", "error");
    return;
  }
  if (!window.isSecureContext) {
    setMessage("GPS requires a secure HTTPS page. Open this app using its https:// Vercel address.", "error");
    return;
  }
  setMessage("Requesting phone location. Please allow the location permission…");
  locateWithOptions({ enableHighAccuracy: true, timeout: 25000, maximumAge: 15000 }, true);
});

$("simulate").addEventListener("click", () => {
  simulationProgress = Math.min(1, simulationProgress + 0.04);
  perform("/api/simulate_step", { progress: simulationProgress },
    simulationProgress >= 1 ? "Bus reached the final stop. Press Reset Route to start again." : "Bus moved along the route.");
});

$("reset").addEventListener("click", async () => {
  simulationProgress = 0;
  await perform("/api/reset", {}, "Route reset to the Main Gate.");
  map.setView(routeStart, 13);
});

initMap();
perform("/api/status", undefined, "Map loaded. Choose a control to update the bus.");
