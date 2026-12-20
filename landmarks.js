(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Landmarks = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const LANDMARKS = [
    { id: 'petrol-old-town', name: 'Old Town Petrol', type: 'petrol', x: 500, z: 500, radius: 38 },
    { id: 'petrol-downtown', name: 'Downtown Fuel', type: 'petrol', x: 5500, z: 1500, radius: 38 },
    { id: 'petrol-waterfront', name: 'Waterfront Fuel', type: 'petrol', x: 8500, z: 8500, radius: 38 },
    { id: 'dealership-old-town', name: 'Old Town Motors', type: 'dealership', x: 1500, z: 500, radius: 45, discount: 0.1 },
    { id: 'dealership-financial', name: 'Financial Auto Gallery', type: 'dealership', x: 6500, z: 4500, radius: 45, discount: 0.1 },
    { id: 'parking-central', name: 'Central Parking Garage', type: 'parking', x: 2500, z: 2500, radius: 42 },
    { id: 'parking-entertainment', name: 'Entertainment Parking', type: 'parking', x: 7500, z: 5500, radius: 42 },
    { id: 'tunnel-central', name: 'Central Underground Tunnel', type: 'tunnel', x: 5000, z: 2500, radius: 300, axis: 'z', length: 600 },
    { id: 'bridge-waterfront', name: 'Waterfront Bridge', type: 'bridge', x: 1000, z: 8500, radius: 300, axis: 'x', length: 600 },
    { id: 'roundabout-central', name: 'Central Roundabout', type: 'roundabout', x: 5000, z: 5000, radius: 120 },
    { id: 'building-old-town', name: 'Old Town Arcade', type: 'building', x: 1500, z: 1500, radius: 42, enterable: true, interior: { x: 1500, z: 1500 } },
    { id: 'building-financial', name: 'Financial Lobby', type: 'building', x: 8500, z: 1500, radius: 42, enterable: true, interior: { x: 8500, z: 1500 } },
    { id: 'highway-exchange', name: 'Highway Exchange', type: 'highway', x: 9000, z: 9000, radius: 150 }
  ];

  function getLandmark(id) {
    return LANDMARKS.find((landmark) => landmark.id === id) || null;
  }

  function getNearbyLandmark(x, z) {
    return LANDMARKS.find((landmark) => Math.hypot(landmark.x - x, landmark.z - z) <= landmark.radius) || null;
  }

  function isTunnelAt(x, z) {
    return LANDMARKS.some((landmark) => landmark.type === 'tunnel' && Math.abs(x - landmark.x) < 35 && Math.abs(z - landmark.z) < landmark.length / 2);
  }

  function isBridgeAt(x, z) {
    return LANDMARKS.some((landmark) => landmark.type === 'bridge' && ((landmark.axis === 'x' && Math.abs(z - landmark.z) < 35 && Math.abs(x - landmark.x) < landmark.length / 2) || (landmark.axis === 'z' && Math.abs(x - landmark.x) < 35 && Math.abs(z - landmark.z) < landmark.length / 2)));
  }

  function getRoundaboutAt(x, z) {
    return LANDMARKS.find((landmark) => landmark.type === 'roundabout' && Math.hypot(x - landmark.x, z - landmark.z) < landmark.radius + 15) || null;
  }

  return { LANDMARKS, getLandmark, getNearbyLandmark, isTunnelAt, isBridgeAt, getRoundaboutAt };
});
