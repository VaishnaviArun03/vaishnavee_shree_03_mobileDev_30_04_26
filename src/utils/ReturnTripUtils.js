export const buildReturnTripData = (tripData) => {
  if (!tripData) return null;

  let points = tripData.route_point;

  if (typeof points === "string") {
    try {
      points = JSON.parse(points);
    } catch {
      points = [];
    }
  }

  return {
    ...tripData,

    leg: "B_TO_A",
 driver_response: tripData.driver_response,
driver_reason: tripData.driver_reason,

driver_response_two_way: tripData.driver_response_two_way,
driver_reason_two_way: tripData.driver_reason_two_way,
    // swap trip direction (ONLY for map navigation)
    starting_lat: tripData.end_lat,
    starting_lng: tripData.end_lng,
    end_lat: tripData.starting_lat,
    end_lng: tripData.starting_lng,

    // use return time
    one_way_start_time: tripData.two_way_start_time,

    isReturnTrip: true,

    // 🔥 IMPORTANT: DO NOT TOUCH LAT/LNG
    route_point: (points || []).map(p => ({
      ...p,

      // 🔥 THIS is the only real change
      pickup: !p.pickup,

      // optional UI reset
      ispresent: false
    }))
  };
};