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

    driver_response_two_way: tripData.driver_response_two_way,
    driver_reason_two_way: tripData.driver_reason_two_way,

    // reverse trip direction
    starting_lat: tripData.end_lat,
    starting_lng: tripData.end_lng,

    end_lat: tripData.starting_lat,
    end_lng: tripData.starting_lng,

    // reverse names
    starting_point: tripData.end_point,
    end_point: tripData.starting_point,

    one_way_start_time: tripData.two_way_start_time,

    isReturnTrip: true,

    // reverse stop order
    route_point: [...(points || [])]
      .reverse()
      .map((p) => ({
        ...p,

        // flip meaning
        pickup: p.dropoff,
        dropoff: p.pickup,

        // keep SAME coordinates
        pickup_lat: p.pickup_lat,
        pickup_lng: p.pickup_lng,

        ispresent: p.ispresent ?? true,
      })),
  };
};