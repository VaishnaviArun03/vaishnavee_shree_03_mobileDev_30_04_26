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

export default function ReturnMapScreen({ route, navigation }) {

  const { tripData, token , leg} = route.params;
  // const isReturnTrip = tripData?.leg === "B_TO_A";
  const isReturnTrip =
  leg === "B_TO_A" ||
  tripData?.leg === "B_TO_A" ||
  tripData?.isReturnTrip === true;

  console.log("🔥 FINAL CHECK:", {
    paramLeg: leg,
    tripDataLeg: tripData?.leg,
    isReturnTrip
  });
  console.log("🟡 LEG VALUE:", leg);
  console.log("🟡 isReturnTrip:", isReturnTrip);
  // const { tripData, token } = route.params;
  const webViewRef = useRef(null);
  const [pickedStatus, setPickedStatus] = useState({});
  const [selectedPassenger, setSelectedPassenger] = useState(null);
  const [activePassengerId, setActivePassengerId] = useState(null);
  const [webKey, setWebKey] = useState(0);



  const startLat = isReturnTrip
    ? tripData.end_lat
    : tripData.starting_lat;

  const startLng = isReturnTrip
    ? tripData.end_lng
    : tripData.starting_lng;

  const endLat = isReturnTrip
    ? tripData.starting_lat
    : tripData.end_lat;

  const endLng = isReturnTrip
    ? tripData.starting_lng
    : tripData.end_lng;

  const tripType = tripData.trip_type;
  console.log("🟡 tripType:", tripType);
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









 const [routePoints, setRoutePoints] = useState([]);

// const [routePoints, setRoutePoints] = useState(
//     (tripData.route_point || []).map(p => ({
//       ...p,
//       pickup: p.pickup ?? false,
//       ispresent: p.ispresent ?? true
//     }))
//   );

const getInitialRoutePoints = () => {
  let parsed = tripData.route_point;

  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      parsed = [];
    }
  }

  return (parsed || []).map(p => ({
    ...p,

    // forward leg
    pickup: isReturnTrip ? p.pickup : false,

    // return leg
    dropoff: false,

    ispresent: p.ispresent ?? true
  }));
};

useEffect(() => {
  const initialPoints = getInitialRoutePoints();

  console.log("✅ INITIAL routePoints:", initialPoints);

  setRoutePoints(initialPoints);
}, [tripData]);

  
  console.log("🟡 routePoints:", routePoints);
  // const passengers = routePoints;
  const passengers = isShuttle ? [] : routePoints.filter(p => p.ispresent !== false);
  console.log("🚨 FILTERED passengers:", passengers);
  console.log("🚨 ORIGINAL routePoints:", routePoints);
  console.log("🟡 passengers (used in map):", passengers);

  const [tripStarted, setTripStarted] = useState(false);


  useEffect(() => {
    currentStepRef.current = currentStep;
  }, [currentStep]);


  useEffect(() => {
    console.log("STEP CHANGED:", currentStep);
  }, [currentStep]);


  const [currentStep, setCurrentStep] = useState("idle");
  const currentStepRef = useRef(currentStep);

  // const allPassengersPicked = routePoints.every(p => p.pickup === true);old
  // const activePassengers = routePoints.filter(
  // p => p.ispresent !== false
// );
  const allPassengersPicked =
    routePoints.length > 0 &&
    routePoints.every(p =>
      isReturnTrip
        ? p.dropoff === true
        : p.pickup === true
    );

  // const allPassengersPicked =
  // activePassengers.length > 0 &&
  // activePassengers.every(p =>
  //   isReturnTrip
  //     ? p.dropoff === true
  //     : p.pickup === true
  // );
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
        console.log("🗺️ WebView passengers:", passengers);
var isReturnTrip = ${isReturnTrip};
 
        var map = L.map('map', { zoomControl: false }).setView([${startLat}, ${startLng}], 13);
 
        L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
          maxZoom: 19
        }).addTo(map);
 
        L.circleMarker([${startLat}, ${startLng}], { color: '#10b981', fillOpacity: 1, radius: 7, fillColor: '#10b981' }).addTo(map).bindPopup("Trip Start");
        L.circleMarker([${endLat}, ${endLng}], { color: '#ef4444', fillOpacity: 1, radius: 7, fillColor: '#ef4444' }).addTo(map).bindPopup("Trip End");
 
        if (tripType === "route") {
          passengers.forEach(function(p) {
              console.log("🗺️ Marker check:", p);
          if (p.pickup_lat && p.pickup_lng){
           var label = isReturnTrip ? "Drop Point" : "Pickup Point";
             console.log("🟡 Passenger coords:", p.passenger_name, p.pickup_lat, p.pickup_lng);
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
 
        // fetch("https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson")
        //   .then(function(res) { return res.json(); })
        //   .then(function(data) {
        //     var coords = data.routes[0].geometry.coordinates.map(function(c) { return [c[1], c[0]]; });
        //     L.polyline(coords, { color: '#2563eb', weight: 5, opacity: 0.8, lineJoin: 'round' }).addTo(map);
        //     map.fitBounds(L.polyline(coords).getBounds(), { padding: [50, 50] });
        //   });

        var baseRoute = null;

fetch("https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson")
  .then(function(res) { return res.json(); })
  .then(function(data) {

    var coords = data.routes[0].geometry.coordinates.map(function(c) {
      return [c[1], c[0]];
    });

    baseRoute = L.polyline(coords, {
      color: '#2563eb',
      weight: 5,
      opacity: 0.8,
      lineJoin: 'round'
    }).addTo(map);

    map.fitBounds(baseRoute.getBounds(), {
      padding: [50, 50]
    });
  });
 
        window.updateCarLocation = function(lat, lng) {
          carMarker.setLatLng([lat, lng]);
          map.panTo([lat, lng], { animate: true, duration: 1.0 });
        };
 
 
 
var currentRoute = null;
var destinationMarker = null;
 
window.navigateToPassenger = function(lat, lng) {

  if (baseRoute) {
    map.removeLayer(baseRoute);
    baseRoute = null;
  }
 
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
if (baseRoute) {
   map.removeLayer(baseRoute);
   baseRoute = null;
}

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

//     setCurrentStep("final");

// const distanceToEnd = getDistance(
//   driverLocation.lat,
//   driverLocation.lng,
//   endLat,
//   endLng
// );

// console.log("🚀 Initial Distance:", distanceToEnd);

// // if (distanceToEnd < 50) {
//   if(distanceToEnd < 100){
//   console.log("✅ Already near destination");
//   setCurrentStep("near_end");
// }

// webViewRef.current.injectJavaScript(`
//   window.navigateToDestination(${endLat}, ${endLng});
//   true;
// `);

setCurrentStep("final");
currentStepRef.current = "final"; // IMPORTANT FIX

setTimeout(() => {

  const distanceToEnd = getDistance(
    driverLocation.lat,
    driverLocation.lng,
    endLat,
    endLng
  );

  console.log("🚀 Initial Distance:", distanceToEnd);

  if (distanceToEnd < 120) {
    console.log("✅ Already near destination");

    setCurrentStep("near_end");
    currentStepRef.current = "near_end";
  }

}, 500);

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
   
      // formData.append("trip_leg", tripData.leg);
       formData.append("trip_leg", leg);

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
            // If return trip, we are starting fresh to track dropoffs
            pickup: false,
            dropoff: false,
            // ispresent: p.ispresent ?? true,
            ispresent: p.ispresent,
            timestamp: new Date().toISOString()
          }));


          console.log("📦 FINAL minimalPoints:", minimalPoints);
          console.log("📤 route_point JSON:", JSON.stringify(minimalPoints));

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
    if (!tripStarted || !locationId) return;

    let subscription;

    const startTracking = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 3000,
          distanceInterval: 5
        },
        async (location) => {
          const { latitude, longitude, speed, accuracy } = location.coords;

          // ✅ Update map UI
          webViewRef.current.injectJavaScript(
            `window.updateCarLocation(${latitude}, ${longitude}); true;`
          );

          setDriverLocation({ lat: latitude, lng: longitude });

          // FINAL DESTINATION CHECK
// if (currentStepRef.current === "final") {
if (
  currentStepRef.current === "final" ||
  currentStep === "final"
) {
  const distanceToEnd = getDistance(
    latitude,
    longitude,
    endLat,
    endLng
  );

  console.log("📍 Distance To End:", distanceToEnd);
  

  // // if (distanceToEnd < 50) {
    if(distanceToEnd < 180){
    console.log("✅ Reached Final Destination");

    setCurrentStep("near_end");
  }
console.log("FINAL CHECK:", {
  currentStep: currentStep,
  currentStepRef: currentStepRef.current,
  latitude,
  longitude,
  endLat,
  endLng,
  distanceToEnd
});
    // tracking effect
          // setCurrentStep(prev => {
          //   if (distanceToEnd < 100 && prev === "final") {
          //     // if (distanceToEnd < 100) {
          //     console.log(" Checking near_end: distance=", distanceToEnd, "prev=", prev);
          //     console.log(" Near Final Destination");
          //     return "near_end";
          //   }
          //   return prev;
          // });
}

          // ✅ THIS IS THE CORRECT PLACE FOR PUT
          try {
            const formData = new FormData();
            formData.append("driver_id", tripData.driver_id);
            formData.append("latitude", latitude);
            formData.append("longitude", longitude);
            formData.append("speed", speed || 0);
            formData.append("accuracy", accuracy || 0);

            await axiosInstance.put(
              `/api/mobile/location/${locationId}`, // 👈 UPDATE EXISTING
              formData,
              {
                headers: { "Content-Type": "multipart/form-data" }
              }
            );

          } catch (err) {
            console.log("❌ Update location error:", err);
          }
        }
      );
    };

    startTracking();

    return () => {
      if (subscription) subscription.remove();
    };
  }, [tripStarted, locationId]);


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

  const togglePickup = (id) => {
    setPickedStatus((prev) => ({ ...prev, [id]: !prev[id] }));
  };



  const getPassengerStatus = (item) => {
    if (isReturnTrip) {
      if (item.dropoff === true) return "dropped";
    } else {
      if (item.pickup === true) return "picked";
    }

    if (activePassengerId !== item.passenger_id) {
      return "idle";
    }

    const distance = getDistance(
      driverLocation.lat,
      driverLocation.lng,
      item.pickup_lat,
      item.pickup_lng
    );

    return distance < 50 ? "reached" : "navigating";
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
        { text: "Cancel", style: "cancel" },
        {
          text: "OK",
          style: "destructive",
          onPress: async () => {

            // 1️⃣ Update locally
            const updatedPoints = routePoints.map(p =>
              p.passenger_id === passengerId
                ? { ...p, ispresent: false }
                : p
            );

            // 2️⃣ Update UI
             setRoutePoints(updatedPoints.filter(p => p.ispresent !== false));
            //setRoutePoints(updatedPoints);

            // 3️⃣ ✅ USE PUT (NOT POST)
            try {
              // const res = await axiosInstance.put(
              //   `/api/mobile/route-points/${locationId}`, 
              // // 👈 CHANGE HERE
              const res = await axiosInstance.post("/api/mobile/route-points",
                new URLSearchParams({
                  trip_id: tripData.id,
                  driver_id: tripData.driver_id,
                  agency_id: tripData.agency_id,
                  location_id: locationId, // ✅ ADD THIS
                  route_point: JSON.stringify(updatedPoints),
                }).toString(),
                {
                  headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                  },
                }
              );

              if (res.status !== 200) {
                console.log("❌ Failed to update ispresent");
                return;
              }

              console.log("✅ Passenger marked absent");

            } catch (err) {
              console.log("❌ Remove passenger error", err);
            }
          },
        },
      ],
      { cancelable: true }
    );
  };

  const renderPassenger = ({ item }) => {
    console.log("CHECK STATUS:", {
      name: item.passenger_name,
      pickup: item.pickup,
      dropoff: item.dropoff,
      isReturnTrip
    });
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


              }

              // BLOCK CLICK during navigation
              else if (status === "navigating") {
                console.log(" Cannot click while on the way");
                return;
              }

              //  UPDATED LOGIC (YOUR CHANGE)
              else if (status === "reached") {


               
                const updatedPoints = routePoints.map(p =>
                  p.passenger_id === item.passenger_id
                    ? {
                      ...p,
                      pickup: isReturnTrip ? false : true,   // ✅ pickup for forward trip
                      dropoff: isReturnTrip ? true : p.dropoff, // ✅ dropoff for return
                    }
                    : p
                );


                console.log("📦 Sending routePoints (REMOVE):", updatedPoints);


                setRoutePoints(updatedPoints);

                // 2. SEND FULL ARRAY TO BACKEND
                try {

                  const res = await axiosInstance.post(
                    "/api/mobile/route-points",
                  // const res = await axiosInstance.put(
                  //   `/api/mobile/route-points/${locationId}`,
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
                  if (res.status !== 200) {
                    console.log("❌ Failed to update dropoff");
                    return;
                  }

                  console.log(" dropoff updated");

                  // UI cleanup
                  togglePickup(item.passenger_id);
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

                // if (status === "dropped") return "Dropped ✓";
                // if (status === "idle") return "Start DropOff";
                // if (status === "navigating") return "On the Way";
                // if (status === "reached") return "End Trip";
                if (status === "dropped") return "Dropped ✓";
                if (status === "idle") return isReturnTrip ? "Start DropOff" : "Start Pickup";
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
          {!(isReturnTrip ? item.dropoff : item.pickup) && (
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
        key={webKey} 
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

   

if (!isShuttle) {

  console.log("✅ Route Trip Completed");

  endWholeTrip();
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
                  // if (currentStep === "idle") return "Go To Final Destination";
                  // if (currentStep === "final") return "On the Way";
                  // if (currentStep === "near_end") return "Complete Trip";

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





