(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Landmarks = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const WORLD_SCALE = 10000;
  const BASE_LANDMARKS = [
    { id: 'petrol-old-town', name: 'Old Town Petrol', type: 'petrol', x: 100, z: 100, radius: 15 },
    { id: 'petrol-downtown', name: 'Downtown Fuel', type: 'petrol', x: 600, z: 200, radius: 15 },
    { id: 'petrol-waterfront', name: 'Waterfront Fuel', type: 'petrol', x: 900, z: 900, radius: 15 },
    { id: 'dealership-old-town', name: 'Old Town Motors', type: 'dealership', x: 200, z: 100, radius: 18, discount: 0.1 },
    { id: 'dealership-financial', name: 'Financial Auto Gallery', type: 'dealership', x: 700, z: 300, radius: 18, discount: 0.1 },
    { id: 'parking-central', name: 'Central Parking Garage', type: 'parking', x: 300, z: 300, radius: 16 },
    { id: 'parking-entertainment', name: 'Entertainment Parking', type: 'parking', x: 800, z: 600, radius: 16 },
    { id: 'tunnel-central', name: 'Central Underground Tunnel', type: 'tunnel', x: 500, z: 300, radius: 30, axis: 'z', length: 200, width: 12 },
    { id: 'bridge-waterfront', name: 'Waterfront Bridge', type: 'bridge', x: 100, z: 900, radius: 30, axis: 'x', length: 200, width: 12 },
    { id: 'roundabout-central', name: 'Central Roundabout', type: 'roundabout', x: 500, z: 500, radius: 30 },
    { id: 'building-old-town', name: 'Old Town Arcade', type: 'building', x: 200, z: 200, radius: 16, enterable: true, interior: { x: 200, z: 200 } },
    { id: 'building-financial', name: 'Financial Lobby', type: 'building', x: 900, z: 200, radius: 16, enterable: true, interior: { x: 900, z: 200 } },
    { id: 'highway-exchange', name: 'Highway Exchange', type: 'highway', x: 900, z: 900, radius: 20 }
  ];
  const LANDMARKS = BASE_LANDMARKS.map((landmark) => ({
    ...landmark,
    x: landmark.x * WORLD_SCALE,
    z: landmark.z * WORLD_SCALE,
    ...(landmark.interior ? { interior: { x: landmark.interior.x * WORLD_SCALE, z: landmark.interior.z * WORLD_SCALE } } : {})
  }));

  function getLandmark(id) {
    return LANDMARKS.find((landmark) => landmark.id === id) || null;
  }

  function getNearbyLandmark(x, z) {
    return LANDMARKS.find((landmark) => Math.hypot(landmark.x - x, landmark.z - z) <= landmark.radius) || null;
  }

  function isTunnelAt(x, z) {
    return LANDMARKS.some((landmark) => landmark.type === 'tunnel' && Math.abs(x - landmark.x) < (landmark.width || 12) && Math.abs(z - landmark.z) < landmark.length / 2);
  }

  function isBridgeAt(x, z) {
    return LANDMARKS.some((landmark) => {
      const width = landmarkWidth(landmark);
      return landmark.type === 'bridge' && ((landmark.axis === 'x' && Math.abs(z - landmark.z) < width && Math.abs(x - landmark.x) < landmark.length / 2) || (landmark.axis === 'z' && Math.abs(x - landmark.x) < width && Math.abs(z - landmark.z) < landmark.length / 2));
    });
  }

  function landmarkWidth(landmark) {
    return landmark.width || 12;
  }

  function getRoundaboutAt(x, z) {
    return LANDMARKS.find((landmark) => landmark.type === 'roundabout' && Math.hypot(x - landmark.x, z - landmark.z) < landmark.radius + Math.min(15, landmark.radius * 0.25)) || null;
  }

  return { LANDMARKS, getLandmark, getNearbyLandmark, isTunnelAt, isBridgeAt, getRoundaboutAt };
});
