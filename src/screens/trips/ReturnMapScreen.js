import React, { useEffect, useRef, useState } from "react";
import {
  View, StyleSheet, Text, TouchableOpacity, FlatList,
  Animated, PanResponder, Dimensions, StatusBar,
} from "react-native";
import { WebView } from "react-native-webview";
import * as Location from "expo-location";
import { Alert } from "react-native";
import { Linking } from "react-native"
import axiosInstance from "../../api/axiosInstance"; // COMMON INSTANCE
const { height: SCREEN_HEIGHT } = Dimensions.get("window");
const PANEL_CLOSED_HEIGHT = 100;
const PANEL_OPEN_HEIGHT = SCREEN_HEIGHT * 0.7;
const SNAP_TOP = -(PANEL_OPEN_HEIGHT - PANEL_CLOSED_HEIGHT);
const SNAP_BOTTOM = 0;

export default function MapScreen({ route, navigation }) {
   const { tripData, token, leg } = route.params;
const isReturnTrip = leg === "B_TO_A";
  // const { tripData, token } = route.params;
  const webViewRef = useRef(null);
  const [pickedStatus, setPickedStatus] = useState({});
  const [selectedPassenger, setSelectedPassenger] = useState(null);
  const [activePassengerId, setActivePassengerId] = useState(null);

  const startLat = tripData.starting_lat;
  const startLng = tripData.starting_lng;
  const endLat = tripData.end_lat;
  const endLng = tripData.end_lng;
  const tripType = tripData.trip_type;
  const isShuttle = tripType === "shuttle";


console.log("🟡 MAP SCREEN RECEIVED tripData:", tripData?.id);
console.log("🟡 FULL tripData:", tripData);
  let parsedRoutePoints = tripData.route_point;

if (typeof parsedRoutePoints === "string") {
  try {
    parsedRoutePoints = JSON.parse(parsedRoutePoints);
  } catch (e) {
    parsedRoutePoints = [];
  }
}

const [routePoints, setRoutePoints] = useState(
  // (tripData.route_point || []).map(p => {
    (parsedRoutePoints || []).map(p => {
    let isDropoff;

    if (leg === "B_TO_A") {
      // 🔁 reverse logic
      isDropoff = !p.pickup;
    } else {
      // normal
      isDropoff = p.pickup;
    }

    return {
      ...p,
      dropoff: isDropoff,
      ispresent: p.ispresent ?? true
    };
  })
);
  // const passengers = routePoints;
  const passengers = isShuttle ? [] : routePoints.filter(p => p.ispresent !== false);

  const [tripStarted, setTripStarted] = useState(false);


  useEffect(() => {
    currentStepRef.current = currentStep;
  }, [currentStep]);


  useEffect(() => {
    console.log("STEP CHANGED:", currentStep);
  }, [currentStep]);


  const [currentStep, setCurrentStep] = useState("idle");
  const currentStepRef = useRef(currentStep);

  // const allPassengersPicked = routePoints.every(p => p.pickup === true);
  const allPassengersPicked = routePoints.length > 0 &&
  routePoints.every(p => p.dropoff === true);
  const [currentPassengerIndex, setCurrentPassengerIndex] = useState(0);
  const [locationId, setLocationId] = useState(null);
  const [driverLocation, setDriverLocation] = useState({
    lat: startLat,
    lng: startLng
  });

  const getDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371e3;
    const toRad = x => (x * Math.PI) / 180;

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const panY = useRef(new Animated.Value(0)).current;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet/dist/leaflet.css"/>
      <script src="https://unpkg.com/leaflet/dist/leaflet.js"></script>
      <style>
        body { margin: 0; padding: 0; }
        #map { height: 100vh; width: 100vw; }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        var tripType = "${tripType}";
        var passengers = ${JSON.stringify(passengers)};
 
        var map = L.map('map', { zoomControl: false }).setView([${startLat}, ${startLng}], 13);
 
        L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
          maxZoom: 19
        }).addTo(map);
 
        L.circleMarker([${startLat}, ${startLng}], { color: '#10b981', fillOpacity: 1, radius: 7, fillColor: '#10b981' }).addTo(map).bindPopup("Trip Start");
        L.circleMarker([${endLat}, ${endLng}], { color: '#ef4444', fillOpacity: 1, radius: 7, fillColor: '#ef4444' }).addTo(map).bindPopup("Trip End");
 
        if (tripType === "route") {
          passengers.forEach(function(p) {
          if (p.pickup_lat && p.pickup_lng){
              L.marker([p.pickup_lat, p.pickup_lng]).addTo(map).bindPopup("Passenger: " + p.passenger_name);
            }
          });
        }
 
 
 
       var carIcon = L.divIcon({
  html: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#2563eb" width="40" height="40"><path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z"/></svg>',
  className: '',
  iconSize: [40, 40],
  iconAnchor: [20, 20]
});
 
 
 
        var carMarker = L.marker([${startLat}, ${startLng}], { icon: carIcon }).addTo(map);
 
        fetch("https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson")
          .then(function(res) { return res.json(); })
          .then(function(data) {
            var coords = data.routes[0].geometry.coordinates.map(function(c) { return [c[1], c[0]]; });
            L.polyline(coords, { color: '#2563eb', weight: 5, opacity: 0.8, lineJoin: 'round' }).addTo(map);
            map.fitBounds(L.polyline(coords).getBounds(), { padding: [50, 50] });
          });
 
        window.updateCarLocation = function(lat, lng) {
          carMarker.setLatLng([lat, lng]);
          map.panTo([lat, lng], { animate: true, duration: 1.0 });
        };
 
 
 
var currentRoute = null;
var destinationMarker = null;
 
window.navigateToPassenger = function(lat, lng) {
 
  // remove old route
  if (currentRoute) {
    map.removeLayer(currentRoute);
  }
 
  if (destinationMarker) {
    map.removeLayer(destinationMarker);
  }
 
  // add destination marker
  destinationMarker = L.marker([lat, lng]).addTo(map)
    .bindPopup("Drop Point").openPopup();
 
  // create route
  fetch("https://router.project-osrm.org/route/v1/driving/" +
    carMarker.getLatLng().lng + "," + carMarker.getLatLng().lat + ";" +
    lng + "," + lat +
    "?overview=full&geometries=geojson"
  )
  .then(res => res.json())
  .then(data => {
    var coords = data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
 
    currentRoute = L.polyline(coords, {
     
       color: '#ef4444', // RED
      weight: 5
    }).addTo(map);
 
    map.fitBounds(currentRoute.getBounds(), { padding: [50, 50] });
  });
};
 
 
 
 
 
window.clearRoute = function() {
  if (currentRoute) {
    map.removeLayer(currentRoute);
    currentRoute = null;
  }
 
  if (destinationMarker) {
    map.removeLayer(destinationMarker);
    destinationMarker = null;
  }
};

window.navigateToDestination = function(lat, lng) {

  if (currentRoute) {
    map.removeLayer(currentRoute);
  }

  if (destinationMarker) {
    map.removeLayer(destinationMarker);
  }

  //  Proper label for endpoint
  destinationMarker = L.marker([lat, lng]).addTo(map)
    .bindPopup("Trip End").openPopup();

  fetch("https://router.project-osrm.org/route/v1/driving/" +
    carMarker.getLatLng().lng + "," + carMarker.getLatLng().lat + ";" +
    lng + "," + lat +
    "?overview=full&geometries=geojson"
  )
  .then(res => res.json())
  .then(data => {
    var coords = data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);

    currentRoute = L.polyline(coords, {
      color: '#2563eb', // 🔵 blue for final route
      weight: 5
    }).addTo(map);

    map.fitBounds(currentRoute.getBounds(), { padding: [50, 50] });
  });
};





 </script>
    </body>
    </html>
  `;

  const handleShuttlePress = () => {
    console.log("🚐 Shuttle Button Clicked:", currentStep);

    if (currentStep === "idle") {
      console.log("🚀 Shuttle → Navigating");

      setCurrentStep("final");

      webViewRef.current.injectJavaScript(`
      window.navigateToDestination(${endLat}, ${endLng});
      true;
    `);
    }

    else if (currentStep === "near_end") {
      console.log("✅ Shuttle Trip Complete");

      endWholeTrip();
    }
  };


const endWholeTrip = async () => {
  try {
    if (!locationId) {
      console.log("❌ locationId missing");
      return;
    }

    // 🔴 Step 1: Deactivate driver location AND update trip schedule flags
    const formData = new FormData();
    formData.append("location_id", locationId);

    const response = await axiosInstance.put(
      `/api/mobile/location/deactivate/${tripData.driver_id}`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );

    if (response.status === 200) {
      console.log("✅ Trip ended & flags updated via deactivate API");

      // Stop tracking immediately
      setTripStarted(false);

      // 🔴 Step 2: Navigate to dashboard
      Alert.alert(
        "Trip Completed",
        "Redirecting to Dashboard",
        [
          {
            text: "OK",
            onPress: () => navigation.navigate("Dashboard"),
          },
        ],
        { cancelable: false }
      );
    }
  } catch (err) {
    console.log("❌ End trip error:", err?.response?.data || err);
  }
};



console.log("🔵 BEFORE useEffect tripData:", tripData?.id);

useEffect(() => {
    console.log("🚀 useEffect TRIGGERED");
  console.log("🚀 tripData inside useEffect:", tripData?.id);
  const startTrip = async () => {
    try {
      console.log("🚀 ===== START TRIP FLOW =====");

      console.log("📌 Trip Data:", {
        trip_id: tripData.id,
        driver_id: tripData.driver_id,
        agency_id: tripData.agency_id,
        company_id: tripData.company_id,
        startLat,
        startLng
      });

      // 1️⃣ CREATE LOCATION
      const formData = new FormData();
      formData.append("driver_id", tripData.driver_id);
      formData.append("trip_id", tripData.id);
      formData.append("agency_id", tripData.agency_id);
      formData.append("latitude", startLat);
      formData.append("longitude", startLng);
      formData.append("speed", 0);
      formData.append("accuracy", 0);
      formData.append("company_id", tripData.company_id || null);
      
      formData.append("is_active", "true");
      formData.append("start_date", new Date().toISOString());
      formData.append("end_date", new Date().toISOString());

      console.log("📤 Sending LOCATION request...");

      const locRes = await axiosInstance.post(
        "/api/mobile/location",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );

      console.log("📥 LOCATION RESPONSE FULL:", locRes);
      console.log("📥 LOCATION RESPONSE DATA:", locRes.data);

      // ✅ IMPORTANT FIX
      const newLocationId = locRes.data.location_id;
      console.log("📌 Extracted location_id:", newLocationId);

      setLocationId(newLocationId);

      if (locRes.status !== 200) {
        console.log("❌ Location create failed:", locRes.data);
        return;
      }

      console.log("✅ Location created successfully");

      // 2️⃣ STORE ROUTE POINTS
      if (!isShuttle) {
        console.log("📌 Preparing route points...");
        console.log("📦 RAW routePoints:", routePoints);
console.log("📦 tripData.route_point:", tripData?.route_point);

        const minimalPoints = routePoints.map(p => ({
          
          passenger_id: p.passenger_id,
          passenger_name: p.passenger_name,
          passenger_phone: p.passenger_phone,
          dropoff: p.pickup ?? false,
          ispresent: p.ispresent ?? true,
          timestamp: p.timestamp || new Date().toISOString()
        }));

console.log("📦 FINAL minimalPoints:", minimalPoints);

        console.log("📦 Route Points Payload:", minimalPoints);

        console.log("📤 Sending ROUTE POINTS request with:");
        console.log({
          trip_id: tripData.id,
          driver_id: tripData.driver_id,
          agency_id: tripData.agency_id,
          location_id: newLocationId, // ✅ FIXED
        });

        const routeRes = await axiosInstance.post(
          "/api/mobile/route-points",
          new URLSearchParams({
            trip_id: tripData.id,
            driver_id: tripData.driver_id,
            agency_id: tripData.agency_id,
            location_id: newLocationId, // ✅ FIXED
            route_point: JSON.stringify(minimalPoints),
          }).toString(),
          {
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
            },
          }
        );

        console.log("📥 ROUTE POINT RESPONSE FULL:", routeRes);
        console.log("📥 ROUTE POINT RESPONSE DATA:", routeRes.data);

        if (routeRes.status !== 200) {
          console.log("❌ Route points store failed");
          return;
        }

        console.log("✅ Route points stored successfully");
      }

      console.log("🎯 Trip started successfully");
      setTripStarted(true);

      console.log("🚀 ===== END TRIP FLOW =====");

    } catch (err) {
      console.log("❌ Start trip error:", err);
      console.log("❌ Error response:", err.response?.data);
    }
  };

  startTrip();
}, []);


  useEffect(() => {
    if (!tripStarted) return;

    let subscription;

    const startTracking = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        console.log(" Location permission denied");
        return;
      }

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 1000,
          distanceInterval: 0
        },
        async (location) => {
          const { latitude, longitude, speed, heading, accuracy } = location.coords;

          console.log("📍 Live:", latitude, longitude);

          //  UPDATE MAP
          webViewRef.current.injectJavaScript(
            `window.updateCarLocation(${latitude}, ${longitude}); true;`
          );

          //  UPDATE STATE
          setDriverLocation({
            lat: latitude,
            lng: longitude
          });



          //  PASSENGER LOGIC
          const currentPassenger = passengers[currentPassengerIndex];

          if (currentPassenger && currentStepRef.current === "navigating") {
          
const targetLat = currentPassenger.pickup_lat;
const targetLng = currentPassenger.pickup_lng;

const distance = getDistance(
  latitude,
  longitude,
  targetLat,
  targetLng
);
console.log("📏 Checking passenger:", currentPassenger?.passenger_name);
console.log("📏 Distance:", distance);
console.log("📏 Active ID:", activePassengerId);
            if (isShuttle) {
              if (distanceToEnd < 100) {
                console.log("🏁 Shuttle Near End");

                setCurrentStep("near_end");
              }
            }

            if (distance < 50) {
              console.log(" REACHED PASSENGER");

              setCurrentStep("reached");

              webViewRef.current.injectJavaScript(`
              window.clearRoute();
              true;
            `);
            }
          }

          const distanceToEnd = getDistance(latitude, longitude, endLat, endLng);

          console.log(" Distance to END:", distanceToEnd);

          // keep ref in sync


          // tracking effect
          setCurrentStep(prev => {
            if (distanceToEnd < 100 && prev === "final") {
            // if (distanceToEnd < 100) {
              console.log(" Checking near_end: distance=", distanceToEnd, "prev=", prev);
              console.log(" Near Final Destination");
              return "near_end";
            }
            return prev;
          });



          //  SEND LIVE LOCATION TO BACKEND
          try {
            const formData = new FormData();
            formData.append("driver_id", tripData.driver_id);
            formData.append("trip_id", tripData.id);
            formData.append("agency_id", tripData.agency_id);
            formData.append("latitude", latitude);
            formData.append("longitude", longitude);
            formData.append("speed", speed || 0);
            formData.append("heading", heading || 0);
            formData.append("accuracy", accuracy || 0);
            formData.append("vehicle_id", tripData.vehicle_id || "");
            formData.append("trip_type", tripData.trip_type);
            formData.append("location_id", locationId);

            await axiosInstance.post("/api/mobile/location", formData, {
              headers: { "Content-Type": "multipart/form-data" }
            });//dev if not working un comment 571 to 580

          } catch (err) {
            console.log(" Location API error:", err);
          }
        }
      );
    };

    startTracking();

    return () => {
      if (subscription) subscription.remove();
    };

  }, [tripStarted]);

  // PanResponder — ONLY on drag handle, NOT on map or list
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gesture) => {
        const newY = gesture.dy;
        if (newY <= 0 && newY >= SNAP_TOP) {
          panY.setValue(newY);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy < -80 || gesture.vy < -0.5) {
          Animated.spring(panY, { toValue: SNAP_TOP, useNativeDriver: true, tension: 40, friction: 8 }).start();
        } else {
          Animated.spring(panY, { toValue: SNAP_BOTTOM, useNativeDriver: true, tension: 40, friction: 8 }).start();
        }
      },
    })
  ).current;

  const toggleDropOff = (id) => {
    setPickedStatus((prev) => ({ ...prev, [id]: !prev[id] }));
  };



  const getPassengerStatus = (item) => {
    const isPicked = item.dropoff || pickedStatus[item.passenger_id];
    if (isPicked) return "dropped";

    if (activePassengerId !== item.passenger_id) {
      return "idle";
    }

    // ACTIVE passenger → check distance
    // const distance = getDistance(
    //   driverLocation.lat,
    //   driverLocation.lng,
    //   item.pickup_lat,
    //   item.pickup_lng
    // );

const lat = item.pickup_lat;
const lng = item.pickup_lng;
const distance = getDistance(
  driverLocation.lat,
  driverLocation.lng,
  lat,
  lng
);

    console.log("Distance for", item.passenger_id, ":", distance);

    if (distance < 50) {
      return "reached";
    }

    return "navigating";
  };




  const removePassenger = (passengerId) => {

    if (isShuttle) {
      console.log(" Remove disabled for shuttle trip");
      return;
    }
    Alert.alert(
      "Remove Passenger",
      "Are you sure you want to remove this passenger?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "OK",
          style: "destructive",
          onPress: async () => {

            //  1. Update ispresent = false
            const updatedPoints = routePoints.map(p =>
              p.passenger_id === passengerId
                ? { ...p, ispresent: false }
                : p
            );
console.log("📦 Sending routePoints:", updatedPoints);
            //  2. Update UI (remove visually)
            setRoutePoints(updatedPoints.filter(p => p.ispresent !== false));

            //  3. Send FULL array to backend
            try {

              const res = await axiosInstance.post("/api/mobile/route-points",
                new URLSearchParams({
                  trip_id: tripData.id,
                  driver_id: tripData.driver_id,
                  agency_id: tripData.agency_id,
                  location_id: locationId,
                  // route_points: JSON.stringify(updatedPoints),
                  route_point: JSON.stringify(updatedPoints),
                }).toString(),
                {
                  headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                  },
                }
              );///dev if not working un comment 685 to 700

              // if (!res.ok) {
              if (res.status !== 200){
                console.log(" Failed to update ispresent");
                return;
              }

              console.log(" Passenger marked absent");

            } catch (err) {
              console.log("Remove passenger error", err);
            }
          },
        },
      ],
      { cancelable: true }
    );
  };

  const renderPassenger = ({ item }) => {
    const isCurrent =
      passengers[currentPassengerIndex]?.passenger_id === item.passenger_id;

    return (
      <View style={styles.passengerCard}>
        <View style={styles.passengerInfo}>
          <Text style={styles.passengerName}>{item.passenger_name}</Text>
          <Text style={styles.passengerPhone}>{item.passenger_phone}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity
            onPress={async () => {

              const status = getPassengerStatus(item);

              // STEP 1: START PICKUP
              if (status === "idle") {
                setActivePassengerId(item.passenger_id);
                setCurrentStep("navigating");
const lat = item.pickup_lat;
const lng = item.pickup_lng;

webViewRef.current.injectJavaScript(`
  window.navigateToPassenger(${lat}, ${lng});
  true;
`);

            //     webViewRef.current.injectJavaScript(`
            //   window.navigateToPassenger(${item.pickup_lat}, ${item.pickup_lng});
            //   true;
            // `);
              }

              // BLOCK CLICK during navigation
              else if (status === "navigating") {
                console.log(" Cannot click while on the way");
                return;
              }

              //  UPDATED LOGIC (YOUR CHANGE)
              else if (status === "reached") {

                // // 1. Update locally
                const updatedPoints = routePoints.map(p =>
                  p.passenger_id === item.passenger_id
                    ? { ...p, dropoff:true}
                    : p
                );

console.log("📦 Sending routePoints (REMOVE):", updatedPoints);


                setRoutePoints(updatedPoints);

                // 2. SEND FULL ARRAY TO BACKEND
                try {

                  const res = await axiosInstance.post(
                    "/api/mobile/route-points",
                    new URLSearchParams({
                      trip_id: tripData.id,
                      driver_id: tripData.driver_id,
                      agency_id: tripData.agency_id,
                      location_id: locationId,
                      // route_points: JSON.stringify(updatedPoints),
                      route_point: JSON.stringify(updatedPoints),
                    }).toString(),
                    {
                      headers: {
                        "Content-Type": "application/x-www-form-urlencoded",
                      },
                    }
                  );//dev if not uncomment 781 to 796

                  // if (!res.ok) {
                  if (res.status !== 200){
                    console.log("❌ Failed to update dropoff");
                    return;
                  }

                  console.log(" dropoff updated");

                  // UI cleanup
                  toggleDropOff(item.passenger_id);
                  // setActivePassengerId(null);
                  // setCurrentStep("idle"); // reset after pickup

                  webViewRef.current.injectJavaScript(`
                window.clearRoute();
                true;
              `);
                  setActivePassengerId(null);
                  setCurrentStep("idle");

                } catch (err) {
                  console.log("DropOff update error", err);
                }
              }

            }}   //  FIX: Properly closed onPress here

            style={[
              styles.dropoffButton,
              pickedStatus[item.passenger_id] && styles.dropoffButtonActive,
            ]}
          >

            <Text style={styles.dropoffButtonText}>
              {(() => {
                const status = getPassengerStatus(item);

                if (status === "dropped") return "Dropped ✓";
                if (status === "idle") return "Start DropOff";
                if (status === "navigating") return "On the Way";
                if (status === "reached") return "End Trip";

                return "Start Dropoff";
              })()}
            </Text>

          </TouchableOpacity>

          {/*  CALL PASSENGER BUTTON */}
          {item.passenger_phone && (
            <TouchableOpacity
              onPress={() => Linking.openURL(`tel:${item.passenger_phone}`)}
              style={{
                backgroundColor: "#EFF6FF",
                width: 32,
                height: 32,
                borderRadius: 16,
                justifyContent: "center",
                alignItems: "center",
                marginLeft: 8,
              }}
            >
              <Text style={{ fontSize: 16 }}>📞</Text>
            </TouchableOpacity>
          )}

          {/*  REMOVE PASSENGER BUTTON */}
          {/* {!item.pickup && !pickedStatus[item.passenger_id] && ( */}
          {!item.dropoff && !pickedStatus[item.passenger_id] && (
            <TouchableOpacity
              onPress={() => removePassenger(item.passenger_id)}
              style={{
                backgroundColor: "#fee2e2",
                width: 32,
                height: 32,
                borderRadius: 16,
                justifyContent: "center",
                alignItems: "center",
                marginLeft: 8
              }}
            >
              <Text style={{ color: "#ef4444", fontSize: 16, fontWeight: "bold" }}>
                ✕
              </Text>
            </TouchableOpacity>
          )}

        </View>

      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />




      {/* Map — takes full screen, no gesture interference */}
      <View style={styles.mapContainer}>
        <WebView
          ref={webViewRef}
          originWhitelist={["*"]}
          source={{ html }}
          scrollEnabled={false}
        />
      </View>

      {/* Bottom Sheet */}
      <Animated.View style={[styles.panel, { transform: [{ translateY: panY }] }]}>
        {/* ONLY this drag handle area has panHandlers */}
        <View {...panResponder.panHandlers} style={styles.dragHandleContainer}>
          <View style={styles.dragBar} />
          {!isShuttle && (
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>Trip Passengers</Text>
              <Text style={styles.panelSubtitle}>{passengers.length} Total</Text>
            </View>
          )}
          {isShuttle && (
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>Shuttle Trip</Text>
            </View>
          )}
        </View>


        {/* {allPassengersPicked && currentStep !== "completed" && ( */}
        {(
          (isShuttle && currentStep !== "completed") ||
          (!isShuttle && allPassengersPicked && currentStep !== "completed")
        ) && (
            <TouchableOpacity
              style={{
                backgroundColor: "#16a34a",
                margin: 20,
                padding: 15,
                borderRadius: 12,
                alignItems: "center"
              }}

              onPress={() => {
                console.log("BUTTON CLICKED, STEP:", currentStep);
                if (isShuttle) {
                  handleShuttlePress();   //  separate function
                  return;                 //  VERY IMPORTANT (stops route logic)
                }

                //  FIX: allow reached also
                if (currentStep === "idle" || currentStep === "reached") {
                  console.log(" Moving to FINAL");

                  setCurrentStep("final");

                  webViewRef.current.injectJavaScript(`
      window.clearRoute();
      window.navigateToDestination(${endLat}, ${endLng});
      true;
    `);
                }

                else if (currentStep === "near_end") {
                  console.log(" Completing Trip");

                  // setCurrentStep("completed");
                  endWholeTrip();
                }

                else if (currentStep === "final") {
                  console.log(" Still on the way");
                }
              }}
            >


              <Text style={styles.dropoffButtonText}>
                {(() => {
                  if (isShuttle) {
                    if (currentStep === "idle") return "Start Trip";
                    if (currentStep === "final") return "On the Way";
                    if (currentStep === "near_end") return "Complete Trip";
                  }

                  //  your existing route logic (unchanged)
                  if (currentStep === "idle") return "Complete Trip";
                  if (currentStep === "final") return "On the Way";
                  if (currentStep === "near_end") return "Complete Trip";

                  return "Complete Trip";
                })()}
              </Text>

            </TouchableOpacity>
          )}

        <FlatList
          data={passengers}
          keyExtractor={(_, index) => index.toString()}
          renderItem={renderPassenger}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f1f5f9",
  },
  mapContainer: {
    flex: 1,
    marginBottom: PANEL_CLOSED_HEIGHT,
  },
  panel: {
    position: "absolute",
    bottom: -(PANEL_OPEN_HEIGHT - PANEL_CLOSED_HEIGHT),
    width: "100%",
    height: PANEL_OPEN_HEIGHT,
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 20,
  },
  dragHandleContainer: {
    paddingTop: 12,
    paddingBottom: 16,
    alignItems: "center",
  },
  dragBar: {
    width: 40,
    height: 4,
    backgroundColor: "#cbd5e1",
    borderRadius: 2,
    marginBottom: 14,
  },
  panelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    paddingHorizontal: 24,
  },
  panelTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0f172a",
    letterSpacing: -0.5,
  },
  panelSubtitle: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: "500",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  passengerCard: {
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    padding: 18,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#f1f5f9",
  },
  passengerInfo: {
    flex: 1,
  },
  passengerName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 3,
  },
  passengerPhone: {
    fontSize: 14,
    color: "#94a3b8",
  },
  dropoffButton: {
    backgroundColor: "#2563eb",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginLeft: 12,
  },
  dropoffButtonActive: {
    backgroundColor: "#e2e8f0",
  },
  dropoffButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },
  dropoffButtonTextActive: {
    color: "#64748b",
  },
});





