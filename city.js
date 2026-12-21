(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.CityEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const CareerData = root.CareerData || (typeof require === 'function' ? require('./career.js') : null);
  const Rain = root.RainEngine || (typeof require === 'function' ? require('./rain.js') : null);
  const Geometry = root.Geometry || (typeof require === 'function' ? require('./geometry.js') : null);
  const Materials = root.GameMaterials || (typeof require === 'function' ? require('./materials.js') : null);
  const Config = root.GameConfig || (typeof require === 'function' ? require('./config.js') : null);
  const Activities = root.Activities || (typeof require === 'function' ? require('./activities.js') : null);
  const Landmarks = root.Landmarks || (typeof require === 'function' ? require('./landmarks.js') : null);
  const VehicleMesh = root.VehicleMesh || (typeof require === 'function' ? require('./vehicle-mesh.js') : null);
  const Weapons = root.JetWeapons || (typeof require === 'function' ? require('./weapons.js') : null);
  const OnFoot = root.OnFoot || (typeof require === 'function' ? require('./onfoot.js') : null);
  const RoadRules = root.RoadRules || (typeof require === 'function' ? require('./road-rules.js') : null);
  const StoreInteriors = root.StoreInteriors || (typeof require === 'function' ? require('./store-interiors.js') : null);
  const Logic = root.EngineLogic || (typeof require === 'function' ? require('./logic.js') : null);
  if (!CareerData) throw new Error('Career data failed to load');
  if (!Rain) throw new Error('Rain data failed to load');
  if (!RoadRules) throw new Error('Road rules failed to load');
  if (!StoreInteriors) throw new Error('Store interiors failed to load');
  if (!Geometry || !Materials || !Config || !Activities || !Landmarks || !VehicleMesh || !Weapons || !OnFoot || !Logic) throw new Error('Graphics data failed to load');
  const M = Materials.MATERIALS;
  const AI_VEHICLES = Logic.CARS.filter((car) => car.type !== 'jet');
  const emptyData = Geometry.emptyData;
  const addQuad = Geometry.addQuad;
  const addBox = Geometry.addBox;
  const addTaperedBox = Geometry.addTaperedBox;

  const CITY_SIZE = 10000000;
  const BLOCK_SIZE = 100;
  const ROAD_HALF_WIDTH = 6;
  const MAJOR_ROAD_HALF_WIDTH = 9;
  const MAJOR_ROAD_INTERVAL = BLOCK_SIZE * 5;
  const VIEW_DISTANCE = 180;
  const PEDESTRIAN_COUNT = 140;
  const TRAFFIC_COUNT = 70;
  const DISTRICT_WIDTH = CITY_SIZE / 4;
  const DISTRICT_HEIGHT = CITY_SIZE / 3;
  const DISTRICT_DEFINITIONS = [
    { id: 'old-town', name: 'Old Town', col: 0, row: 0, ground: [0.16, 0.14, 0.12], palette: [[0.42, 0.3, 0.22], [0.5, 0.38, 0.28], [0.35, 0.27, 0.22]] },
    { id: 'downtown', name: 'Downtown', col: 1, row: 0, ground: [0.1, 0.11, 0.14], palette: [[0.16, 0.22, 0.32], [0.2, 0.28, 0.38], [0.12, 0.18, 0.28]] },
    { id: 'financial', name: 'Financial District', col: 2, row: 0, ground: [0.11, 0.12, 0.15], palette: [[0.22, 0.25, 0.34], [0.28, 0.3, 0.38], [0.18, 0.22, 0.3]] },
    { id: 'university', name: 'University District', col: 3, row: 0, ground: [0.12, 0.15, 0.12], palette: [[0.34, 0.3, 0.26], [0.4, 0.36, 0.3], [0.28, 0.32, 0.36]] },
    { id: 'residential', name: 'Residential District', col: 0, row: 1, ground: [0.1, 0.16, 0.1], palette: [[0.48, 0.36, 0.28], [0.42, 0.42, 0.38], [0.52, 0.44, 0.34]] },
    { id: 'shopping', name: 'Shopping District', col: 1, row: 1, ground: [0.13, 0.13, 0.15], palette: [[0.36, 0.28, 0.4], [0.42, 0.34, 0.3], [0.28, 0.36, 0.42]] },
    { id: 'park', name: 'Park and Recreation', col: 2, row: 1, ground: [0.06, 0.18, 0.08], palette: [[0.08, 0.26, 0.1], [0.1, 0.3, 0.12], [0.06, 0.22, 0.08]] },
    { id: 'industrial', name: 'Industrial District', col: 3, row: 1, ground: [0.14, 0.14, 0.15], palette: [[0.3, 0.3, 0.32], [0.36, 0.34, 0.32], [0.26, 0.28, 0.3]] },
    { id: 'waterfront', name: 'Waterfront', col: 0, row: 2, ground: [0.1, 0.16, 0.18], palette: [[0.28, 0.38, 0.44], [0.36, 0.42, 0.46], [0.24, 0.34, 0.4]] },
    { id: 'suburbs', name: 'Suburbs', col: 1, row: 2, ground: [0.1, 0.17, 0.1], palette: [[0.46, 0.38, 0.3], [0.5, 0.46, 0.38], [0.4, 0.42, 0.36]] },
    { id: 'entertainment', name: 'Entertainment District', col: 2, row: 2, ground: [0.12, 0.1, 0.16], palette: [[0.32, 0.2, 0.42], [0.42, 0.24, 0.36], [0.24, 0.26, 0.44]] },
    { id: 'highway', name: 'Highway District', col: 3, row: 2, ground: [0.12, 0.13, 0.14], palette: [[0.26, 0.28, 0.32], [0.32, 0.32, 0.34], [0.22, 0.24, 0.28]] }
  ];
  const DISTRICTS = DISTRICT_DEFINITIONS.map((district) => ({
    ...district,
    minX: district.col * DISTRICT_WIDTH,
    maxX: (district.col + 1) * DISTRICT_WIDTH,
    minZ: district.row * DISTRICT_HEIGHT,
    maxZ: (district.row + 1) * DISTRICT_HEIGHT
  }));
  const CITY_LOCATIONS = CareerData.CAREER_LOCATIONS.map((location, index) => ({
    ...location,
    x: CITY_SIZE * (0.1 + (index % 5) * 0.2),
    z: CITY_SIZE * (0.1 + Math.floor(index / 5) * 0.2),
    radius: 150
  }));
  const PEDESTRIAN_COLORS = [[0.8, 0.25, 0.2], [0.2, 0.35, 0.75], [0.85, 0.65, 0.2], [0.25, 0.6, 0.35], [0.65, 0.3, 0.7], [0.85, 0.85, 0.85]];
  const SKIN_COLORS = [[0.95, 0.75, 0.58], [0.8, 0.58, 0.4], [0.55, 0.36, 0.24], [0.35, 0.22, 0.16]];
  const TRAFFIC_COLORS = [[0.7, 0.1, 0.1], [0.1, 0.25, 0.65], [0.8, 0.8, 0.82], [0.15, 0.15, 0.18], [0.75, 0.55, 0.1], [0.2, 0.5, 0.35]];
  const blockCache = new Map();
  const trafficMeshCache = new Map();

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function hash(x, z, salt = 0) {
    const value = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453123;
    return value - Math.floor(value);
  }

  function getDistrictAt(x, z) {
    const col = clamp(Math.floor(x / DISTRICT_WIDTH), 0, 3);
    const row = clamp(Math.floor(z / DISTRICT_HEIGHT), 0, 2);
    return DISTRICTS.find((district) => district.col === col && district.row === row) || DISTRICTS[0];
  }

  function getRoadInfo(x, z) {
    const nearestX = clamp(Math.round(x / BLOCK_SIZE) * BLOCK_SIZE, 0, CITY_SIZE);
    const nearestZ = clamp(Math.round(z / BLOCK_SIZE) * BLOCK_SIZE, 0, CITY_SIZE);
    const verticalDistance = Math.abs(x - nearestX);
    const horizontalDistance = Math.abs(z - nearestZ);
    const verticalHalf = nearestX % MAJOR_ROAD_INTERVAL === 0 ? MAJOR_ROAD_HALF_WIDTH : ROAD_HALF_WIDTH;
    const horizontalHalf = nearestZ % MAJOR_ROAD_INTERVAL === 0 ? MAJOR_ROAD_HALF_WIDTH : ROAD_HALF_WIDTH;
    const bridge = Landmarks.isBridgeAt(x, z);
    const roundabout = Landmarks.getRoundaboutAt(x, z);
    return {
      onRoad: verticalDistance <= verticalHalf || horizontalDistance <= horizontalHalf || bridge || Boolean(roundabout),
      nearestX,
      nearestZ,
      verticalDistance,
      horizontalDistance,
      verticalHalf,
      horizontalHalf,
      major: nearestX % MAJOR_ROAD_INTERVAL === 0 || nearestZ % MAJOR_ROAD_INTERVAL === 0,
      bridge,
      roundabout: Boolean(roundabout),
      tunnel: Landmarks.isTunnelAt(x, z)
    };
  }

  function isRoadAt(x, z) {
    return getRoadInfo(x, z).onRoad;
  }

  function isSidewalkAt(x, z) {
    const road = getRoadInfo(x, z);
    if (road.onRoad) return false;
    return road.verticalDistance <= road.verticalHalf + 3 || road.horizontalDistance <= road.horizontalHalf + 3;
  }

  function buildingIntersectsRoad(building) {
    for (let xStep = 0; xStep <= 4; xStep += 1) {
      for (let zStep = 0; zStep <= 4; zStep += 1) {
        const x = building.x + (xStep / 4 - 0.5) * building.width;
        const z = building.z + (zStep / 4 - 0.5) * building.depth;
        if (isRoadAt(x, z)) return true;
      }
    }
    return false;
  }

  function getBlockFeatures(blockX, blockZ) {
    const key = `${blockX}:${blockZ}`;
    if (blockCache.has(key)) return blockCache.get(key);
    if (blockX < 0 || blockZ < 0 || blockX * BLOCK_SIZE >= CITY_SIZE || blockZ * BLOCK_SIZE >= CITY_SIZE) return { buildings: [], trees: [] };
    const minX = blockX * BLOCK_SIZE;
    const minZ = blockZ * BLOCK_SIZE;
    const centerX = minX + BLOCK_SIZE / 2;
    const centerZ = minZ + BLOCK_SIZE / 2;
    const district = getDistrictAt(centerX, centerZ);
    const featureScale = BLOCK_SIZE / 500;
    const buildings = [];
    const trees = [];
    const margin = 20 * featureScale;
    const availableWidth = BLOCK_SIZE - margin * 2;
    const availableDepth = BLOCK_SIZE - margin * 2;
    if (district.id === 'park') {
      for (let index = 0; index < 9; index += 1) {
        trees.push({
          x: minX + margin + hash(minX, minZ, index + 1) * availableWidth,
          z: minZ + margin + hash(minX, minZ, index + 11) * availableDepth,
          size: 2.5 + hash(minX, minZ, index + 21) * 2.5
        });
      }
    } else {
      let count = 3;
      let minWidth = 55 * featureScale;
      let minDepth = 55 * featureScale;
      let minHeight = 8;
      let maxHeight = 24;
      if (district.id === 'downtown') {
        count = 3;
        minWidth = 75 * featureScale;
        minDepth = 75 * featureScale;
        minHeight = 45;
        maxHeight = 170;
      } else if (district.id === 'financial') {
        count = 3;
        minWidth = 85 * featureScale;
        minDepth = 85 * featureScale;
        minHeight = 60;
        maxHeight = 220;
      } else if (district.id === 'industrial') {
        count = 1;
        minWidth = 220 * featureScale;
        minDepth = 180 * featureScale;
        minHeight = 12;
        maxHeight = 22;
      } else if (district.id === 'residential' || district.id === 'suburbs') {
        count = 4;
        minWidth = 55 * featureScale;
        minDepth = 55 * featureScale;
        minHeight = 5;
        maxHeight = 10;
      } else if (district.id === 'highway') {
        count = 1;
        minWidth = 120 * featureScale;
        minDepth = 100 * featureScale;
        minHeight = 8;
        maxHeight = 18;
      }
      for (let index = 0; index < count; index += 1) {
        const width = minWidth + hash(minX, minZ, index + 31) * Math.min(90 * featureScale, Math.max(0, availableWidth - minWidth));
        const depth = minDepth + hash(minX, minZ, index + 41) * Math.min(90 * featureScale, Math.max(0, availableDepth - minDepth));
        const columns = count === 4 ? 2 : count === 1 ? 1 : 2;
        const rows = count === 4 ? 2 : count === 1 ? 1 : 2;
        const column = index % columns;
        const row = Math.floor(index / columns) % rows;
        const cellWidth = availableWidth / columns;
        const cellDepth = availableDepth / rows;
        const x = minX + margin + cellWidth * (column + 0.5) + (hash(minX, minZ, index + 51) - 0.5) * Math.max(0, cellWidth - width) * 0.35;
        const z = minZ + margin + cellDepth * (row + 0.5) + (hash(minX, minZ, index + 61) - 0.5) * Math.max(0, cellDepth - depth) * 0.35;
        const height = minHeight + hash(minX, minZ, index + 71) * (maxHeight - minHeight);
        const color = district.palette[index % district.palette.length];
        buildings.push({ x, z, width: Math.min(width, cellWidth * 0.9), depth: Math.min(depth, cellDepth * 0.9), height, color, district: district.id });
      }
      if (district.id === 'residential' || district.id === 'suburbs' || district.id === 'university') {
        for (let index = 0; index < 3; index += 1) {
          trees.push({
            x: minX + margin + hash(minX, minZ, index + 81) * availableWidth,
            z: minZ + margin + hash(minX, minZ, index + 91) * availableDepth,
            size: 1.8 + hash(minX, minZ, index + 101) * 1.5
          });
        }
      }
    }
    const features = {
      buildings: buildings.filter((building) => !buildingIntersectsRoad(building)),
      trees: trees.filter((tree) => !isRoadAt(tree.x, tree.z))
    };
    if (blockCache.size > 512) blockCache.clear();
    blockCache.set(key, features);
    return features;
  }

  function getNearbyFeatures(x, z, radius = VIEW_DISTANCE) {
    const buildings = [];
    const trees = [];
    const minBlockX = Math.floor((x - radius) / BLOCK_SIZE);
    const maxBlockX = Math.floor((x + radius) / BLOCK_SIZE);
    const minBlockZ = Math.floor((z - radius) / BLOCK_SIZE);
    const maxBlockZ = Math.floor((z + radius) / BLOCK_SIZE);
    for (let blockX = minBlockX; blockX <= maxBlockX; blockX += 1) {
      for (let blockZ = minBlockZ; blockZ <= maxBlockZ; blockZ += 1) {
        const features = getBlockFeatures(blockX, blockZ);
        features.buildings.forEach((building) => {
          if (Math.hypot(building.x - x, building.z - z) <= radius + Math.max(building.width, building.depth)) buildings.push(building);
        });
        features.trees.forEach((tree) => {
          if (Math.hypot(tree.x - x, tree.z - z) <= radius) trees.push(tree);
        });
      }
    }
    return { buildings, trees };
  }

  function collidesWithBuilding(x, z) {
    const blockX = Math.floor(x / BLOCK_SIZE);
    const blockZ = Math.floor(z / BLOCK_SIZE);
    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      for (let offsetZ = -1; offsetZ <= 1; offsetZ += 1) {
        const features = getBlockFeatures(blockX + offsetX, blockZ + offsetZ);
        const hit = features.buildings.some((building) => (
          Math.abs(x - building.x) <= building.width / 2 + 1.4 &&
          Math.abs(z - building.z) <= building.depth / 2 + 1.4
        ));
        if (hit) return true;
      }
    }
    return false;
  }

  function placePedestrian(agent, road, along) {
    const half = road % MAJOR_ROAD_INTERVAL === 0 ? MAJOR_ROAD_HALF_WIDTH : ROAD_HALF_WIDTH;
    const side = road < 20 ? 1 : road > CITY_SIZE - 20 ? -1 : agent.direction || 1;
    const offset = side * (half + 1 + hash(agent.id, Math.floor(along), 111) * 1.5);
    const safeAlong = along < 20 || along > CITY_SIZE - 20 ? BLOCK_SIZE / 2 : clamp(along, 5, CITY_SIZE - 5);
    if (agent.axis === 'z') {
      agent.x = clamp(road + offset, 5, CITY_SIZE - 5);
      agent.z = safeAlong;
    } else {
      agent.z = clamp(road + offset, 5, CITY_SIZE - 5);
      agent.x = safeAlong;
    }
    agent.road = road;
  }

  function normalizePedestrian(agent) {
    const road = clamp(Math.round((agent.axis === 'z' ? agent.x : agent.z) / BLOCK_SIZE) * BLOCK_SIZE, 0, CITY_SIZE);
    const along = agent.axis === 'z' ? agent.z : agent.x;
    placePedestrian(agent, road, (Math.floor(along / BLOCK_SIZE) + 0.5) * BLOCK_SIZE);
  }

  function createPedestrians() {
    const pedestrians = [];
    for (let index = 0; index < PEDESTRIAN_COUNT; index += 1) {
      const district = DISTRICTS[Math.floor(hash(index, 17, 1) * DISTRICTS.length)];
      const vertical = hash(index, 23, 2) > 0.5;
      const road = Math.round((vertical ? district.minX + hash(index, 29, 3) * (district.maxX - district.minX) : district.minZ + hash(index, 29, 3) * (district.maxZ - district.minZ)) / BLOCK_SIZE) * BLOCK_SIZE;
      const along = vertical ? district.minZ + hash(index, 31, 4) * (district.maxZ - district.minZ) : district.minX + hash(index, 31, 4) * (district.maxX - district.minX);
      const side = hash(index, 37, 5) > 0.5 ? 1 : -1;
      const offset = ROAD_HALF_WIDTH + 1 + hash(index, 41, 6) * 1.5;
      pedestrians.push({
        id: index,
        x: vertical ? clamp(road + side * offset, 5, CITY_SIZE - 5) : along,
        z: vertical ? along : clamp(road + side * offset, 5, CITY_SIZE - 5),
        axis: vertical ? 'z' : 'x',
        direction: hash(index, 43, 7) > 0.5 ? 1 : -1,
        speed: 1 + hash(index, 47, 8) * 1.4,
        color: PEDESTRIAN_COLORS[index % PEDESTRIAN_COLORS.length],
        skin: SKIN_COLORS[index % SKIN_COLORS.length],
        phase: hash(index, 53, 9) * Math.PI * 2,
        wait: 0
      });
    }
    return pedestrians;
  }

  function createTraffic(baseState) {
    const traffic = [];
    const preferred = baseState && baseState.carId ? Logic.getCar(baseState.carId) : null;
    const preferredCars = baseState && Array.isArray(baseState.aiVehicleIds)
      ? baseState.aiVehicleIds.map((id) => Logic.getCar(id)).filter((car) => car.type !== 'jet')
      : [];
    if (!preferredCars.length && preferred && preferred.type !== 'jet') preferredCars.push(preferred);
    for (let index = 0; index < TRAFFIC_COUNT; index += 1) {
      const district = DISTRICTS[Math.floor(hash(index, 59, 10) * DISTRICTS.length)];
      const vertical = hash(index, 61, 11) > 0.5;
      const road = Math.round((vertical ? district.minX + hash(index, 67, 12) * (district.maxX - district.minX) : district.minZ + hash(index, 67, 12) * (district.maxZ - district.minZ)) / BLOCK_SIZE) * BLOCK_SIZE;
      const along = vertical ? district.minZ + hash(index, 71, 13) * (district.maxZ - district.minZ) : district.minX + hash(index, 71, 13) * (district.maxX - district.minX);
      const direction = hash(index, 73, 14) > 0.5 ? 1 : -1;
      const lane = vertical ? direction * (ROAD_HALF_WIDTH * 0.45) : -direction * (ROAD_HALF_WIDTH * 0.45);
      const car = index % 4 === 0 && preferredCars.length ? preferredCars[Math.floor(index / 4) % preferredCars.length] : AI_VEHICLES[(index * 11) % AI_VEHICLES.length];
      const customization = {
        ...Logic.createCustomization(),
        paint: Logic.rgbToHex(Array.isArray(car.color) ? car.color : [0.5, 0.5, 0.5]),
        finish: index % 3 === 0 ? 'gloss' : 'metallic',
        rims: index % 4 === 0 ? 'chrome' : 'sport'
      };
      traffic.push({
        id: index,
        x: vertical ? clamp(road + lane, 5, CITY_SIZE - 5) : along,
        z: vertical ? along : clamp(road + lane, 5, CITY_SIZE - 5),
        axis: vertical ? 'z' : 'x',
        road,
        direction,
        speed: 8 + hash(index, 79, 15) * 12,
        color: car.color || TRAFFIC_COLORS[index % TRAFFIC_COLORS.length],
        carId: car.id,
        customization,
        scale: 1,
        personality: hash(index, 83, 16)
      });
    }
    return traffic;
  }

  function createPolice() {
    const positions = [[0.75, 0.26], [0.75, 0.24], [0.7, 0.25], [0.8, 0.25], [0.06, 0.06], [0.9, 0.9]].map(([x, z]) => [x * CITY_SIZE, z * CITY_SIZE]);
    return positions.map(([x, z], index) => ({
      id: `police-${index + 1}`,
      x,
      z,
      axis: index % 2 === 0 ? 'z' : 'x',
      direction: index % 2 === 0 ? 1 : -1,
      speed: 12 + index,
      patrolX: x,
      patrolZ: z,
      color: [0.08, 0.08, 0.1],
      phase: index * 0.7
    }));
  }

  function createParkedVehicles() {
    const vehicles = [];
    for (let index = 0; index < 24; index += 1) {
      const road = (index % 10) * (CITY_SIZE / 10);
      const along = CITY_SIZE * (0.05 + Math.floor(index / 10) * 0.3 + (index % 3) * 0.01);
      const side = index % 2 === 0 ? 1 : -1;
      vehicles.push({
        id: `parked-${index + 1}`,
        x: road + side * (ROAD_HALF_WIDTH + 4),
        z: along,
        axis: 'z',
        color: TRAFFIC_COLORS[index % TRAFFIC_COLORS.length]
      });
    }
    return vehicles;
  }

  function createIncidents() {
    return [
      { id: 'incident-1', x: CITY_SIZE * 0.2, z: CITY_SIZE * 0.1, type: 'debris', timeLeft: 18, active: true },
      { id: 'incident-2', x: CITY_SIZE * 0.5, z: CITY_SIZE * 0.3, type: 'breakdown', timeLeft: 24, active: true },
      { id: 'incident-3', x: CITY_SIZE * 0.8, z: CITY_SIZE * 0.7, type: 'debris', timeLeft: 15, active: true }
    ];
  }

  function createCityState(baseState, position) {
    const start = position || { x: BLOCK_SIZE, z: BLOCK_SIZE, heading: 0 };
    const rawStartX = Number.isFinite(Number(start.x)) ? Number(start.x) : BLOCK_SIZE;
    const rawStartZ = Number.isFinite(Number(start.z)) ? Number(start.z) : BLOCK_SIZE;
    const sourceSize = Number.isFinite(Number(start.worldSize)) && Number(start.worldSize) > 0 ? Number(start.worldSize) : null;
    const saveScale = sourceSize && sourceSize !== CITY_SIZE ? CITY_SIZE / sourceSize : 1;
    const startX = rawStartX * saveScale;
    const startZ = rawStartZ * saveScale;
    const city = {
      x: clamp(startX, 10, CITY_SIZE - 10),
      z: clamp(startZ, 10, CITY_SIZE - 10),
      heading: Number.isFinite(start.heading) ? start.heading : 0,
      elapsed: 0,
      distance: 0,
      district: getDistrictAt(clamp(startX, 10, CITY_SIZE - 10), clamp(startZ, 10, CITY_SIZE - 10)).name,
      discovered: [],
      pedestrians: createPedestrians(),
      traffic: createTraffic(baseState),
      police: createPolice(),
      parkedVehicles: createParkedVehicles(),
      incidents: createIncidents(),
      fuel: 100,
      nearbyLandmark: null,
      insideLandmark: null,
      parked: false,
      inTunnel: false,
      collisionCooldown: 0,
      buildingCollisionCooldown: 0,
      roadRules: RoadRules.createState(),
      roadFine: 0,
      insideStore: null,
      storeReturnPosition: null
    };
    city.pedestrians.forEach((pedestrian) => normalizePedestrian(pedestrian));
    city.pedestrians.forEach((pedestrian) => wrapAgent(pedestrian, city));
    city.traffic.forEach((vehicle) => wrapAgent(vehicle, city));
    if (baseState) {
      baseState.city = city;
      OnFoot.ensureState(baseState);
    }
    return city;
  }

  function trafficLightRed(x, z, axis, elapsed) {
    const phase = Math.floor(elapsed / 7 + hash(x, z, 17) * 3) % 2;
    return axis === 'z' ? phase === 0 : phase === 1;
  }

  function wrapAgent(agent, city) {
    if (agent.axis === 'z') {
      if (agent.z < 0) agent.z = CITY_SIZE;
      if (agent.z > CITY_SIZE) agent.z = 0;
    } else {
      if (agent.x < 0) agent.x = CITY_SIZE;
      if (agent.x > CITY_SIZE) agent.x = 0;
    }
    if (!city || Math.hypot(agent.x - city.x, agent.z - city.z) <= VIEW_DISTANCE * 2) return;
    const trafficAgent = agent.carId !== undefined;
    const agents = trafficAgent ? city.traffic : city.pedestrians;
    const nearbyLimit = trafficAgent ? 20 : 50;
    const nearbyCount = agents.reduce((count, other) => count + (Math.hypot(other.x - city.x, other.z - city.z) <= VIEW_DISTANCE * 2 ? 1 : 0), 0);
    if (nearbyCount >= nearbyLimit) return;
    const road = clamp(Math.round((agent.axis === 'z' ? city.x : city.z) / BLOCK_SIZE) * BLOCK_SIZE, 0, CITY_SIZE);
    const along = (agent.axis === 'z' ? city.z : city.x) + (hash(agent.id, Math.floor(city.elapsed), 102) - 0.5) * VIEW_DISTANCE * 2;
    if (!trafficAgent) {
      placePedestrian(agent, road, (Math.floor(along / BLOCK_SIZE) + 0.5) * BLOCK_SIZE);
      return;
    }
    const lane = agent.axis === 'z' ? agent.direction * (ROAD_HALF_WIDTH * 0.45) : -agent.direction * (ROAD_HALF_WIDTH * 0.45);
    if (agent.axis === 'z') {
      agent.x = clamp(road + lane, 5, CITY_SIZE - 5);
      agent.z = clamp(along, 5, CITY_SIZE - 5);
    } else {
      agent.z = clamp(road + lane, 5, CITY_SIZE - 5);
      agent.x = clamp(along, 5, CITY_SIZE - 5);
    }
    agent.road = road;
  }

  function updatePedestrians(city, state, dt) {
    city.pedestrians.forEach((pedestrian) => {
      if (pedestrian.down || pedestrian.active === false) return;
      if (pedestrian.wait > 0) {
        pedestrian.wait = Math.max(0, pedestrian.wait - dt);
        return;
      }
      const nearestX = Math.round(pedestrian.x / BLOCK_SIZE) * BLOCK_SIZE;
      const nearestZ = Math.round(pedestrian.z / BLOCK_SIZE) * BLOCK_SIZE;
      const nearIntersection = Math.abs(pedestrian.x - nearestX) < 5 && Math.abs(pedestrian.z - nearestZ) < 5;
      if (nearIntersection && trafficLightRed(nearestX, nearestZ, pedestrian.axis, city.elapsed)) {
        pedestrian.wait = 0.8 + hash(pedestrian.id, city.elapsed, 19) * 1.5;
        return;
      }
      const nextX = pedestrian.axis === 'x' ? pedestrian.x + pedestrian.direction * pedestrian.speed * dt : pedestrian.x;
      const nextZ = pedestrian.axis === 'z' ? pedestrian.z + pedestrian.direction * pedestrian.speed * dt : pedestrian.z;
      if (!isSidewalkAt(nextX, nextZ)) {
        pedestrian.direction *= -1;
        pedestrian.wait = 0.5 + hash(pedestrian.id, city.elapsed, 121) * 0.8;
        return;
      }
      pedestrian.x = nextX;
      pedestrian.z = nextZ;
      const distanceToPlayer = Math.hypot(pedestrian.x - city.x, pedestrian.z - city.z);
      if (distanceToPlayer < 3 && state.speed > 4 && (state.altitude || 0) < 2) {
        pedestrian.x += (pedestrian.x - city.x) * dt * 4;
        pedestrian.z += (pedestrian.z - city.z) * dt * 4;
        if (distanceToPlayer < 1.4) {
          state.speed *= 0.75;
          state.message = 'Pedestrian nearby — slow down';
          state.messageTime = 1.5;
        }
      }
      wrapAgent(pedestrian, city);
    });
  }

  function updateTraffic(city, state, dt) {
    city.traffic.forEach((vehicle) => {
      if (vehicle.stunned > 0) {
        vehicle.stunned = Math.max(0, vehicle.stunned - dt);
        wrapAgent(vehicle, city);
        return;
      }
      const district = getDistrictAt(vehicle.x, vehicle.z);
      const density = district.id === 'highway' ? 1 : district.id === 'downtown' || district.id === 'financial' ? 0.8 : 0.6;
      vehicle.active = hash(vehicle.id, Math.floor(city.elapsed / 30), 91) < density;
      if (!vehicle.active) return;
      const nearestX = Math.round(vehicle.x / BLOCK_SIZE) * BLOCK_SIZE;
      const nearestZ = Math.round(vehicle.z / BLOCK_SIZE) * BLOCK_SIZE;
      const nearIntersection = Math.abs(vehicle.x - nearestX) < 14 && Math.abs(vehicle.z - nearestZ) < 14;
      let stopped = nearIntersection && trafficLightRed(nearestX, nearestZ, vehicle.axis, city.elapsed);
      const forwardX = vehicle.axis === 'x' ? vehicle.direction : 0;
      const forwardZ = vehicle.axis === 'z' ? vehicle.direction : 0;
      const leader = city.traffic.find((other) => {
        if (other === vehicle || other.axis !== vehicle.axis || other.road !== vehicle.road || other.direction !== vehicle.direction) return false;
        const gap = (other.x - vehicle.x) * forwardX + (other.z - vehicle.z) * forwardZ;
        return gap > 0 && gap < 12 + vehicle.speed * 0.6;
      });
      if (leader) stopped = true;
      if (city.incidents.some((incident) => incident.active && Math.hypot(incident.x - vehicle.x, incident.z - vehicle.z) < 24)) stopped = true;
      const playerDX = city.x - vehicle.x;
      const playerDZ = city.z - vehicle.z;
      const ahead = playerDX * forwardX + playerDZ * forwardZ;
      const distanceToPlayer = Math.hypot(playerDX, playerDZ);
      if (ahead > 0 && ahead < 16 && distanceToPlayer < 12) stopped = true;
      if (!stopped) {
        if (vehicle.axis === 'z') vehicle.z += vehicle.direction * vehicle.speed * dt;
        else vehicle.x += vehicle.direction * vehicle.speed * dt;
      }
      wrapAgent(vehicle, city);
      if (!state.onFoot && distanceToPlayer < 3.2 && (state.altitude || 0) < 2) {
        state.speed = 0;
        state.lateralVelocity = 0;
        if (distanceToPlayer > 0.001) {
          const separation = Math.min(0.35, (3.2 - distanceToPlayer) * 0.15);
          city.x += playerDX / distanceToPlayer * separation;
          city.z += playerDZ / distanceToPlayer * separation;
        }
        if (city.collisionCooldown <= 0) {
          city.collisionCooldown = 1;
          state.damage = clamp(state.damage + 5, 0, 100);
          state.message = 'Traffic collision — stopped!';
          state.messageTime = 1.5;
        }
      }
    });
  }

  function updatePolice(city, state, dt) {
    const pursuing = state.activity && state.activity.id === 'police-pursuit' && state.activity.status === 'active';
    city.police.forEach((officer) => {
      const targetX = pursuing ? city.x : officer.patrolX + Math.sin(city.elapsed * 0.25 + officer.phase) * Math.min(500, CITY_SIZE * 0.08);
      const targetZ = pursuing ? city.z : officer.patrolZ + Math.cos(city.elapsed * 0.2 + officer.phase) * Math.min(500, CITY_SIZE * 0.08);
      const dx = targetX - officer.x;
      const dz = targetZ - officer.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 2) {
        const speed = pursuing ? 18 : 6;
        officer.x = clamp(officer.x + dx / distance * speed * dt, 5, CITY_SIZE - 5);
        officer.z = clamp(officer.z + dz / distance * speed * dt, 5, CITY_SIZE - 5);
      }
      if (!state.onFoot && pursuing && distance < 3.2 && city.collisionCooldown <= 0 && (state.altitude || 0) < 2) {
        city.collisionCooldown = 1;
        state.speed *= 0.7;
        state.damage = clamp(state.damage + 3, 0, 100);
        state.message = 'Police contact — break away!';
        state.messageTime = 1.5;
      }
    });
  }

  function updateIncidents(city, state, dt) {
    city.incidents.forEach((incident) => {
      if (!incident.active) return;
      incident.timeLeft -= dt;
      if (incident.timeLeft <= 0) {
        incident.active = false;
        if (Math.hypot(incident.x - city.x, incident.z - city.z) < 80) {
          state.message = 'Road incident cleared';
          state.messageTime = 2;
        }
        return;
      }
      if (Math.hypot(incident.x - city.x, incident.z - city.z) < 18 && Math.abs(state.speed) > 8 && city.collisionCooldown <= 0) {
        city.collisionCooldown = 1;
        state.speed *= 0.7;
        state.damage = clamp(state.damage + 3, 0, 100);
        state.message = 'Road incident collision!';
        state.messageTime = 1.5;
      }
    });
  }

  function enterStore(state, store) {
    const city = state.city;
    if (!city || !store || !store.interior || city.insideStore) return false;
    if (!state.onFoot) {
      state.message = 'Exit your vehicle before entering the store';
      state.messageTime = 2;
      return false;
    }
    const door = store.door || store;
    if (Math.hypot(city.x - door.x, city.z - door.z) > 8) {
      state.message = 'Go to the store door first';
      state.messageTime = 2;
      return false;
    }
    city.storeReturnPosition = { x: city.x, z: city.z, heading: city.heading };
    city.insideStore = { ...store.interior, store };
    city.x = store.interior.entry.x;
    city.z = store.interior.entry.z;
    city.heading = Math.PI;
    state.player.x = city.x;
    state.player.z = city.z;
    state.player.heading = city.heading;
    state.player.y = 0;
    state.player.verticalVelocity = 0;
    state.speed = 0;
    state.message = `Entered ${store.name} — walk to the seller`;
    state.messageTime = 3;
    return true;
  }

  function exitStore(state) {
    const city = state.city;
    if (!city || !city.insideStore) return false;
    const store = city.insideStore.store;
    const returnPosition = city.storeReturnPosition || { x: (store.door || store).x, z: (store.door || store).z, heading: city.heading };
    city.insideStore = null;
    city.storeReturnPosition = null;
    city.x = returnPosition.x;
    city.z = returnPosition.z;
    city.heading = returnPosition.heading;
    state.player.x = city.x;
    state.player.z = city.z;
    state.player.heading = city.heading;
    state.speed = 0;
    state.message = `Exited ${store.name}`;
    state.messageTime = 2;
    return true;
  }

  function interactWithLandmark(state) {
    const city = state.city;
    if (!city) return null;
    if (city.insideStore) {
      const store = city.insideStore.store;
      exitStore(state);
      return store;
    }
    if (city.insideLandmark) {
      const landmark = Landmarks.getLandmark(city.insideLandmark);
      city.insideLandmark = null;
      if (city.returnPosition) {
        city.x = city.returnPosition.x;
        city.z = city.returnPosition.z;
        city.heading = city.returnPosition.heading;
      }
      state.speed = 0;
      state.message = `Exited ${landmark ? landmark.name : 'building'}`;
      state.messageTime = 2;
      return landmark;
    }
    const landmark = Landmarks.getNearbyLandmark(city.x, city.z);
    city.nearbyLandmark = landmark;
    if (!landmark) return null;
    if (landmark.type === 'parking') {
      city.parked = !city.parked;
      state.speed = 0;
      state.message = city.parked ? `Parked at ${landmark.name}` : `Left ${landmark.name}`;
    } else if (landmark.enterable) {
      city.returnPosition = { x: city.x, z: city.z, heading: city.heading };
      city.insideLandmark = landmark.id;
      city.x = landmark.interior.x;
      city.z = landmark.interior.z;
      state.speed = 0;
      state.message = `Entered ${landmark.name}`;
    } else if (landmark.type === 'petrol') {
      city.fuel = 100;
      state.message = `${landmark.name} — tank full`;
    } else if (landmark.type === 'dealership') {
      state.message = `${landmark.name} — 10% garage discount active`;
    } else {
      state.message = landmark.name;
    }
    state.messageTime = 3;
    return landmark;
  }

  function updateStateStep(state, input, dt, logic) {
    if (state.gameOver) return state;
    if (!state.city) createCityState(state);
    const city = state.city;
    if (state.onFoot) {
      const cityEngine = city.insideStore ? StoreInteriors.getEngine(city.insideStore) : { CITY_SIZE, VIEW_DISTANCE, collidesWithBuilding, isRoadAt, isSidewalkAt, updateAmbient };
      OnFoot.updateState(state, input, dt, logic, cityEngine);
      return state;
    }
    if (city.parked || city.insideLandmark) {
      state.speed = 0;
      return state;
    }
    const maxDelta = Number.isFinite(state.physicsMaxDelta) ? state.physicsMaxDelta : 0.05;
    const step = clamp(dt, 0, maxDelta);
    const car = logic.customizationStats(logic.getCar(state.carId), state.customization);
    const previousGear = state.gear;
    const throttle = input.throttle ? 1 : 0;
    const brake = input.brake ? 1 : 0;
    const handbrake = input.handbrake ? 1 : 0;
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    logic.updateThrottleBoost(state, throttle, step);
    state.collisionCooldown = Math.max(0, (state.collisionCooldown || 0) - step);
    city.buildingCollisionCooldown = Math.max(0, (city.buildingCollisionCooldown || 0) - step);
    state.absActive = false;
    state.tractionActive = false;
    const speedRatio = clamp(Math.abs(state.speed) / Math.max(car.maxSpeed, 1), 0, 1);
    const drivetrain = car.drivetrain || 'awd';
    const rainAmount = Number.isFinite(state.rainIntensity) ? state.rainIntensity : state.weather === 'rain' ? 1 : 0;
    const fogAmount = Number.isFinite(state.fogIntensity) ? state.fogIntensity : state.weather === 'fog' ? 1 : 0;
    const surfaceTarget = state.offRoad ? 0.55 : clamp(1 - rainAmount * 0.22 - fogAmount * 0.1, 0.55, 1);
    state.gripLevel += (surfaceTarget - state.gripLevel) * Math.min(1, step * 3);
    logic.updateSpeed(state, input, step, car, city.fuel > 0 ? 1 : 0.25);
    logic.updateFlight(state, input, step, car);
    const airborne = car.type === 'jet' && state.altitude > 2;
    if (airborne && Number.isFinite(state.flightHeading)) city.heading = state.flightHeading;
    const previousX = city.x;
    const previousZ = city.z;
    const targetTransfer = (brake ? 1 : throttle ? -0.6 : 0) * speedRatio;
    state.weightTransfer += (targetTransfer - state.weightTransfer) * Math.min(1, step * 4);
    const drivetrainGrip = drivetrain === 'fwd' ? 0.96 : drivetrain === 'rwd' ? 1 : 1.04;
    const grip = car.grip * state.gripLevel * drivetrainGrip * (handbrake ? 0.55 : 1) * (1 - Math.abs(state.weightTransfer) * 0.05);
    let steeringGrip = grip;
    if (drivetrain === 'fwd') steeringGrip *= 1 - throttle * speedRatio * 0.18;
    if (drivetrain === 'rwd') steeringGrip *= 1 + throttle * speedRatio * 0.1;
    if (drivetrain === 'awd') steeringGrip *= 1.03;
    const yawRate = logic.steeringYawRate(state.speed, steer, car, steeringGrip, Boolean(handbrake));
    if (!airborne) city.heading -= yawRate * car.handling * step;
    if (!airborne && handbrake && steer && Math.abs(state.speed) > 10) city.heading -= steer * speedRatio * (car.drift || 0.5) * 0.22 * step;
    state.slip = clamp(Math.abs(state.lateralVelocity) / (2 + Math.abs(state.speed) * 0.15), 0, 1);
    city.x += Math.sin(city.heading) * state.speed * step;
    city.z += Math.cos(city.heading) * state.speed * step;
    if (airborne) {
      city.x -= Math.cos(city.heading) * (state.flightStrafe || 0) * step;
      city.z += Math.sin(city.heading) * (state.flightStrafe || 0) * step;
    }
    if (city.x < 10 || city.x > CITY_SIZE - 10 || city.z < 10 || city.z > CITY_SIZE - 10) {
      city.x = clamp(city.x, 10, CITY_SIZE - 10);
      city.z = clamp(city.z, 10, CITY_SIZE - 10);
      state.speed *= 0.4;
      if (city.buildingCollisionCooldown <= 0) {
        state.damage = clamp(state.damage + 4, 0, 100);
        state.message = 'City boundary';
        state.messageTime = 1.5;
        city.buildingCollisionCooldown = 0.5;
      }
    } else if (!airborne && collidesWithBuilding(city.x, city.z)) {
      city.x = previousX;
      city.z = previousZ;
      state.speed *= 0.2;
      if (city.buildingCollisionCooldown <= 0) {
        state.damage = clamp(state.damage + 6, 0, 100);
        state.message = 'Building collision!';
        state.messageTime = 1.5;
        city.buildingCollisionCooldown = 0.5;
      }
    }
    const road = getRoadInfo(city.x, city.z);
    state.offRoad = !airborne && !road.onRoad;
    if (state.offRoad) {
      state.speed *= Math.pow(0.85, step);
      state.damage = clamp(state.damage + step * 1.5, 0, 100);
    }
    city.nearbyLandmark = Landmarks.getNearbyLandmark(city.x, city.z);
    city.inTunnel = road.tunnel;
    if (city.nearbyLandmark && city.nearbyLandmark.type === 'petrol' && Math.abs(state.speed) < 2) {
      city.fuel = Math.min(100, city.fuel + step * 25);
      state.message = 'Refuelling — stand still to fill the tank';
      state.messageTime = 1;
    } else if (throttle && city.fuel > 0) {
      city.fuel = Math.max(0, city.fuel - step * (0.05 + speedRatio * 0.15));
    }
    state.drifting = Boolean(!airborne && handbrake && Math.abs(steer) > 0 && Math.abs(state.speed) > 10);
    if (state.drifting) {
      state.driftScore += Math.abs(state.speed) * step * Math.abs(steer) * 0.18;
      state.suspension = clamp(state.suspension + steer * step * 2, -1, 1);
    } else {
      state.suspension *= Math.pow(0.05, step);
    }
    city.elapsed += step;
    city.distance += Math.abs(state.speed) * step;
    state.progress += Math.abs(state.speed) * step;
    updatePedestrians(city, state, step);
    updateTraffic(city, state, step);
    updatePolice(city, state, step);
    updateIncidents(city, state, step);
    while (state.progress >= state.nextCheckpoint) {
      state.checkpoints += 1;
      state.nextCheckpoint += logic.CHECKPOINT_INTERVAL;
      state.message = `Checkpoint ${state.checkpoints}! +100 pts`;
      state.messageTime = 2.5;
    }
    if (state.automatic) {
      state.gear = state.speed < -0.2 ? -1 : state.speed < 0.2 && !throttle ? 0 : logic.automaticGear(state.speed, car.maxSpeed);
    }
    state.rpm = logic.rpmFor(state.speed, state.gear, car.maxSpeed);
    logic.updatePresentation(state, input, step, car, previousGear);
    const district = getDistrictAt(city.x, city.z);
    if (district.name !== city.district) {
      city.district = district.name;
      state.message = `Entering ${district.name}`;
      state.messageTime = 2.5;
    }
    if (!airborne && state.mode === 'free-roam') {
      const evaluation = RoadRules.evaluate({
        x: city.x,
        z: city.z,
        speed: state.speed,
        heading: city.heading,
        road,
        districtId: district.id,
        major: road.major
      });
      const ruleUpdate = RoadRules.update(city.roadRules, evaluation, step);
      city.roadRules = ruleUpdate.state;
      if (ruleUpdate.fine) city.roadFine = (city.roadFine || 0) + ruleUpdate.fine;
      if (ruleUpdate.message) {
        state.message = ruleUpdate.message;
        state.messageTime = 2.5;
      }
    }
    state.messageTime = Math.max(0, state.messageTime - step);
    return state;
  }

  function updateAmbient(state, dt) {
    const city = state.city;
    if (!city) return;
    city.elapsed += dt;
    updatePedestrians(city, state, dt);
    updateTraffic(city, state, dt);
    updatePolice(city, state, dt);
    updateIncidents(city, state, dt);
  }

  function updateState(state, input, dt, logic) {
    const maxDelta = Number.isFinite(state.physicsMaxDelta) ? state.physicsMaxDelta : 0.05;
    let remaining = clamp(dt, 0, maxDelta);
    const fixedStep = 1 / 60;
    while (remaining > 0 && !state.gameOver) {
      const step = Math.min(fixedStep, remaining);
      updateStateStep(state, input, step, logic);
      remaining -= step;
    }
    return state;
  }

  function getNearbyLocations(x, z, radius = 60) {
    return CITY_LOCATIONS.filter((location) => Math.hypot(location.x - x, location.z - z) <= (location.radius || radius));
  }

  function getCamera(state, cameraMode, now) {
    const city = state.city;
    const forwardX = Math.sin(city.heading);
    const forwardZ = Math.cos(city.heading);
    const rightX = Math.cos(city.heading);
    const rightZ = -Math.sin(city.heading);
    let eye;
    let target;
    let fov = Math.PI / 3;
    if (cameraMode === 1) {
      eye = [city.x + forwardX * 1.2, 1.25, city.z + forwardZ * 1.2];
      target = [city.x + forwardX * 18, 1, city.z + forwardZ * 18];
    } else if (cameraMode === 2) {
      const orbit = Math.sin(now * 0.0003) * 4;
      eye = [city.x + rightX * (7 + orbit) - forwardX * 5, 4.2, city.z + rightZ * (7 + orbit) - forwardZ * 5];
      target = [city.x, 0.8, city.z + forwardZ * 2];
    } else if (cameraMode === 4) {
      eye = [city.x + forwardX * 0.35, 1.25, city.z + forwardZ * 0.35];
      target = [city.x + forwardX * 18, 1.1, city.z + forwardZ * 18];
      fov = Math.PI / 2.5;
    } else if (cameraMode === 3) {
      const photo = state.photo || {};
      const zoom = photo.zoom || 1;
      const orbit = (photo.orbit || 0) + now * 0.0002;
      eye = [city.x + Math.sin(orbit) * 8 * zoom, 3.2, city.z + Math.cos(orbit) * 8 * zoom];
      target = [city.x, 0.8, city.z];
      fov = ((photo.fov || 60) * Math.PI) / 180;
    } else {
      eye = [city.x - forwardX * 8, 3.4, city.z - forwardZ * 8];
      target = [city.x + forwardX * 10, 1, city.z + forwardZ * 10];
    }
    if (state.onFoot && state.player) {
      const jumpY = Number.isFinite(state.player.y) ? state.player.y : 0;
      eye[1] += jumpY;
      target[1] += jumpY;
    }
    const parked = state.onFoot && city.parkedPosition ? city.parkedPosition : null;
    return { carX: parked ? parked.x : city.x, carZ: parked ? parked.z : city.z, angle: parked ? parked.heading : city.heading, eye, target, fov };
  }

  function addRoadMesh(data, city) {
    const minX = Math.max(0, Math.floor((city.x - VIEW_DISTANCE) / BLOCK_SIZE) * BLOCK_SIZE);
    const maxX = Math.min(CITY_SIZE, Math.ceil((city.x + VIEW_DISTANCE) / BLOCK_SIZE) * BLOCK_SIZE);
    const minZ = Math.max(0, Math.floor((city.z - VIEW_DISTANCE) / BLOCK_SIZE) * BLOCK_SIZE);
    const maxZ = Math.min(CITY_SIZE, Math.ceil((city.z + VIEW_DISTANCE) / BLOCK_SIZE) * BLOCK_SIZE);
    const z0 = Math.max(0, city.z - VIEW_DISTANCE);
    const z1 = Math.min(CITY_SIZE, city.z + VIEW_DISTANCE);
    const x0 = Math.max(0, city.x - VIEW_DISTANCE);
    const x1 = Math.min(CITY_SIZE, city.x + VIEW_DISTANCE);
    const segment = 20;
    for (let roadX = minX; roadX <= maxX; roadX += BLOCK_SIZE) {
      const half = roadX % MAJOR_ROAD_INTERVAL === 0 ? MAJOR_ROAD_HALF_WIDTH : ROAD_HALF_WIDTH;
      const roadColor = half > ROAD_HALF_WIDTH ? [0.18, 0.19, 0.22] : [0.15, 0.16, 0.19];
      for (let segmentZ = Math.floor(z0 / segment) * segment; segmentZ < z1; segmentZ += segment) {
        const nextZ = Math.min(segmentZ + segment, z1);
        addQuad(data, [roadX - half, 0, segmentZ], [roadX + half, 0, segmentZ], [roadX + half, 0, nextZ], [roadX - half, 0, nextZ], roadColor, M.ASPHALT);
        addQuad(data, [roadX - half - 3, 0.01, segmentZ], [roadX - half, 0.01, segmentZ], [roadX - half, 0.01, nextZ], [roadX - half - 3, 0.01, nextZ], [0.32, 0.33, 0.35], M.SIDEWALK);
        addQuad(data, [roadX + half, 0.01, segmentZ], [roadX + half + 3, 0.01, segmentZ], [roadX + half + 3, 0.01, nextZ], [roadX + half, 0.01, nextZ], [0.32, 0.33, 0.35], M.SIDEWALK);
        if (hash(roadX, segmentZ, 23) > 0.78) {
          addQuad(data, [roadX - half * 0.65, 0.035, segmentZ + 3], [roadX + half * 0.65, 0.035, segmentZ + 3], [roadX + half * 0.65, 0.035, segmentZ + 9], [roadX - half * 0.65, 0.035, segmentZ + 9], [0.07, 0.08, 0.09], M.ASPHALT);
        }
        if (hash(roadX, segmentZ, 29) > 0.9) {
          addBox(data, [roadX + half * 0.45, 0.045, segmentZ + 10], [0.65, 0.04, 0.65], [0.25, 0.26, 0.28], M.METAL);
        }
        if (hash(roadX, segmentZ, 31) > 0.82) {
          addQuad(data, [roadX - 0.06, 0.04, segmentZ + 12], [roadX + 0.06, 0.04, segmentZ + 12], [roadX + 1.8, 0.04, segmentZ + 15], [roadX + 1.2, 0.04, segmentZ + 18], [0.055, 0.06, 0.07], M.ASPHALT);
        }
      }
      for (let markZ = Math.floor(z0 / 20) * 20; markZ < z1; markZ += 20) {
        addQuad(data, [roadX - 0.12, 0.03, markZ], [roadX + 0.12, 0.03, markZ], [roadX + 0.12, 0.03, markZ + 9], [roadX - 0.12, 0.03, markZ + 9], [0.85, 0.7, 0.2], M.ROAD_PAINT);
      }
    }
    for (let roadZ = minZ; roadZ <= maxZ; roadZ += BLOCK_SIZE) {
      const half = roadZ % MAJOR_ROAD_INTERVAL === 0 ? MAJOR_ROAD_HALF_WIDTH : ROAD_HALF_WIDTH;
      const roadColor = half > ROAD_HALF_WIDTH ? [0.18, 0.19, 0.22] : [0.15, 0.16, 0.19];
      for (let segmentX = Math.floor(x0 / segment) * segment; segmentX < x1; segmentX += segment) {
        const nextX = Math.min(segmentX + segment, x1);
        addQuad(data, [segmentX, 0, roadZ - half], [nextX, 0, roadZ - half], [nextX, 0, roadZ + half], [segmentX, 0, roadZ + half], roadColor, M.ASPHALT);
        addQuad(data, [segmentX, 0.01, roadZ - half - 3], [nextX, 0.01, roadZ - half - 3], [nextX, 0.01, roadZ - half], [segmentX, 0.01, roadZ - half], [0.32, 0.33, 0.35], M.SIDEWALK);
        addQuad(data, [segmentX, 0.01, roadZ + half], [nextX, 0.01, roadZ + half], [nextX, 0.01, roadZ + half + 3], [segmentX, 0.01, roadZ + half + 3], [0.32, 0.33, 0.35], M.SIDEWALK);
        if (hash(segmentX, roadZ, 31) > 0.78) {
          addQuad(data, [segmentX + 3, 0.035, roadZ - half * 0.65], [segmentX + 9, 0.035, roadZ - half * 0.65], [segmentX + 9, 0.035, roadZ + half * 0.65], [segmentX + 3, 0.035, roadZ + half * 0.65], [0.07, 0.08, 0.09], M.ASPHALT);
        }
        if (hash(segmentX, roadZ, 37) > 0.9) {
          addBox(data, [segmentX + 10, 0.045, roadZ + half * 0.45], [0.65, 0.04, 0.65], [0.25, 0.26, 0.28], M.METAL);
        }
      }
      for (let markX = Math.floor(x0 / 20) * 20; markX < x1; markX += 20) {
        addQuad(data, [markX, 0.03, roadZ - 0.12], [markX + 9, 0.03, roadZ - 0.12], [markX + 9, 0.03, roadZ + 0.12], [markX, 0.03, roadZ + 0.12], [0.85, 0.7, 0.2], M.ROAD_PAINT);
      }
    }
    for (let roadX = minX; roadX <= maxX; roadX += BLOCK_SIZE) {
      for (let roadZ = minZ; roadZ <= maxZ; roadZ += BLOCK_SIZE) {
        if (Math.hypot(roadX - city.x, roadZ - city.z) > VIEW_DISTANCE) continue;
        const poleX = roadX + MAJOR_ROAD_HALF_WIDTH + 2;
        const poleZ = roadZ + MAJOR_ROAD_HALF_WIDTH + 2;
        addBox(data, [poleX, 2.5, poleZ], [0.18, 5, 0.18], [0.35, 0.36, 0.4], M.METAL);
        const red = trafficLightRed(roadX, roadZ, 'z', city.elapsed);
        addBox(data, [poleX, 5.1, poleZ], [0.45, 0.45, 0.45], [0.12, 0.13, 0.15], M.METAL);
        addBox(data, [poleX, 5.1, poleZ + 0.24], [0.28, 0.28, 0.08], red ? [0.95, 0.08, 0.08] : [0.08, 0.85, 0.25], M.EMISSIVE);
        const lampOn = stateNight(city);
        addBox(data, [roadX - MAJOR_ROAD_HALF_WIDTH - 2, 5, roadZ - MAJOR_ROAD_HALF_WIDTH - 2], [0.35, 0.35, 0.35], [0.3, 0.3, 0.32], M.METAL);
        addBox(data, [roadX - MAJOR_ROAD_HALF_WIDTH - 2, 5.25, roadZ - MAJOR_ROAD_HALF_WIDTH - 2], [0.5, 0.12, 0.5], lampOn ? [1, 0.85, 0.45] : [0.3, 0.3, 0.32], lampOn ? M.EMISSIVE : M.METAL);
        if (hash(roadX, roadZ, 43) > 0.58) {
          const benchX = roadX + MAJOR_ROAD_HALF_WIDTH + 5;
          const benchZ = roadZ - MAJOR_ROAD_HALF_WIDTH - 5;
          addBox(data, [benchX, 0.55, benchZ], [2.2, 0.16, 0.65], [0.32, 0.2, 0.1], M.WOOD);
          addBox(data, [benchX - 0.75, 0.28, benchZ], [0.12, 0.55, 0.5], [0.25, 0.26, 0.28], M.METAL);
          addBox(data, [benchX + 0.75, 0.28, benchZ], [0.12, 0.55, 0.5], [0.25, 0.26, 0.28], M.METAL);
          addBox(data, [benchX + 2.2, 0.45, benchZ], [0.35, 0.9, 0.35], [0.16, 0.19, 0.2], M.METAL);
        }
      }
    }
  }

  function stateNight(city) {
    return city.timeOfDay === 'night' || city.timeOfDay === 'sunset';
  }

  function addWindows(data, building, windowColor) {
    const rows = Math.min(6, Math.max(2, Math.floor(building.height / 8)));
    const columns = Math.min(5, Math.max(2, Math.floor(building.width / 13)));
    const windowWidth = building.width / (columns * 1.8);
    const windowHeight = Math.min(2.2, building.height / (rows * 2.3));
    const frontZ = building.z + building.depth / 2 + 0.09;
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const x = building.x - building.width * 0.38 + column * (building.width * 0.76 / Math.max(1, columns - 1));
        const y = building.height * 0.18 + row * (building.height * 0.68 / Math.max(1, rows - 1));
        addQuad(data, [x - windowWidth / 2, y - windowHeight / 2, frontZ], [x + windowWidth / 2, y - windowHeight / 2, frontZ], [x + windowWidth / 2, y + windowHeight / 2, frontZ], [x - windowWidth / 2, y + windowHeight / 2, frontZ], windowColor, M.WINDOW);
      }
    }
    const sideX = building.x + building.width / 2 + 0.09;
    for (let row = 0; row < rows; row += 1) {
      const y = building.height * 0.22 + row * (building.height * 0.6 / Math.max(1, rows - 1));
      addQuad(data, [sideX, y - windowHeight / 2, building.z - building.depth * 0.3], [sideX, y - windowHeight / 2, building.z + building.depth * 0.3], [sideX, y + windowHeight / 2, building.z + building.depth * 0.3], [sideX, y + windowHeight / 2, building.z - building.depth * 0.3], windowColor, M.WINDOW);
    }
  }

  function addBuilding(data, building, state) {
    const night = state.timeOfDay === 'night' || state.timeOfDay === 'sunset';
    const windowColor = night ? [0.95, 0.72, 0.35] : [0.08, 0.16, 0.24];
    addBox(data, [building.x, 0.02, building.z], [building.width + 2, 0.04, building.depth + 2], [0.02, 0.025, 0.03], M.GROUND);
    addBox(data, [building.x, 0.35, building.z], [building.width + 0.5, 0.7, building.depth + 0.5], [0.25, 0.26, 0.28], M.CONCRETE);
    addBox(data, [building.x, building.height / 2, building.z], [building.width, building.height, building.depth], building.color, M.BUILDING);
    addWindows(data, building, windowColor);
    addBox(data, [building.x - building.width * 0.42, building.height * 0.5, building.z + building.depth / 2 + 0.12], [0.18, building.height * 0.85, 0.22], [0.12, 0.14, 0.17], M.CONCRETE);
    addBox(data, [building.x + building.width * 0.42, building.height * 0.5, building.z + building.depth / 2 + 0.12], [0.18, building.height * 0.85, 0.22], [0.12, 0.14, 0.17], M.CONCRETE);
    addBox(data, [building.x, 1.4, building.z + building.depth / 2 + 0.18], [building.width * 0.22, 2.8, 0.35], [0.06, 0.07, 0.09], M.GLASS);
    addBox(data, [building.x, 3.05, building.z + building.depth / 2 + 0.42], [building.width * 0.34, 0.16, 1.1], [0.25, 0.26, 0.28], M.CONCRETE);
    addBox(data, [building.x, building.height + 1.2, building.z], [building.width * 0.35, 2.4, building.depth * 0.35], [0.15, 0.16, 0.18], M.METAL);
    addBox(data, [building.x + building.width * 0.22, building.height + 2.8, building.z - building.depth * 0.18], [building.width * 0.18, 1.2, building.depth * 0.2], [0.22, 0.23, 0.25], M.CONCRETE);
    addBox(data, [building.x - building.width * 0.25, building.height + 3.2, building.z], [0.12, 4, 0.12], [0.35, 0.36, 0.4], M.METAL);
    if (building.height < 35) {
      const balconyLevels = Math.min(3, Math.max(1, Math.floor(building.height / 6)));
      for (let level = 1; level <= balconyLevels; level += 1) {
        addBox(data, [building.x, level * 5, building.z + building.depth / 2 + 0.35], [building.width * 0.82, 0.16, 0.7], [0.25, 0.26, 0.28], M.CONCRETE);
        addBox(data, [building.x, level * 5 + 0.45, building.z + building.depth / 2 + 0.68], [building.width * 0.82, 0.08, 0.08], [0.35, 0.36, 0.4], M.METAL);
      }
    }
  }

  function addTree(data, tree) {
    addBox(data, [tree.x, 0.025, tree.z], [tree.size * 2.2, 0.04, tree.size * 2.2], [0.02, 0.04, 0.02], M.GROUND);
    addBox(data, [tree.x, 1.5, tree.z], [0.45, 3, 0.45], [0.25, 0.16, 0.08], M.WOOD);
    addTaperedBox(data, [tree.x, 3.8, tree.z], [tree.size * 2, tree.size * 2, tree.size * 2], 0.72, 0.72, [0.08, 0.32, 0.12], M.VEGETATION);
    addBox(data, [tree.x + tree.size * 0.55, 4.2, tree.z], [tree.size * 1.1, tree.size * 1.1, tree.size * 1.1], [0.1, 0.38, 0.14], M.VEGETATION);
  }

  function addInteriorMesh(data, landmark) {
    const x = landmark.interior.x;
    const z = landmark.interior.z;
    addBox(data, [x, -0.05, z], [80, 0.1, 80], [0.18, 0.18, 0.2], M.CONCRETE);
    addBox(data, [x - 40, 2.5, z], [1, 5, 80], [0.25, 0.26, 0.3], M.BUILDING);
    addBox(data, [x + 40, 2.5, z], [1, 5, 80], [0.25, 0.26, 0.3], M.BUILDING);
    addBox(data, [x, 2.5, z - 40], [80, 5, 1], [0.25, 0.26, 0.3], M.BUILDING);
    addBox(data, [x, 2.5, z + 40], [80, 5, 1], [0.25, 0.26, 0.3], M.BUILDING);
    addBox(data, [x, 5, z], [80, 0.2, 80], [0.15, 0.16, 0.2], M.CONCRETE);
    for (let index = -2; index <= 2; index += 1) addBox(data, [x + index * 12, 4.7, z], [3, 0.15, 3], [1, 0.85, 0.5], M.EMISSIVE);
    addBox(data, [x, 0.65, z - 20], [12, 0.7, 4], [0.4, 0.08, 0.08], M.PAINT_METALLIC);
    addBox(data, [x, 1.25, z - 20], [9, 0.55, 2], [0.06, 0.14, 0.22], M.GLASS);
  }

  function addLandmarkMeshes(data, city) {
    Landmarks.LANDMARKS.forEach((landmark) => {
      if (Math.hypot(landmark.x - city.x, landmark.z - city.z) > VIEW_DISTANCE + landmark.radius) return;
      const x = landmark.x;
      const z = landmark.z;
      if (landmark.type === 'petrol') {
        addBox(data, [x, 4.5, z], [24, 0.5, 16], [0.75, 0.75, 0.72], M.CONCRETE);
        addBox(data, [x - 6, 1.2, z], [1.2, 2.4, 1.2], [0.8, 0.1, 0.05], M.EMISSIVE);
        addBox(data, [x + 6, 1.2, z], [1.2, 2.4, 1.2], [0.8, 0.1, 0.05], M.EMISSIVE);
        addBox(data, [x, 5.2, z], [8, 1.2, 0.4], [0.05, 0.65, 0.95], M.EMISSIVE);
      } else if (landmark.type === 'dealership') {
        addBox(data, [x, 2.5, z], [34, 5, 24], [0.18, 0.22, 0.28], M.BUILDING);
        addBox(data, [x, 2, z + 12.2], [28, 3.5, 0.2], [0.06, 0.18, 0.28], M.GLASS);
        addBox(data, [x - 8, 0.65, z + 18], [4, 0.7, 7], [0.8, 0.1, 0.1], M.PAINT_METALLIC);
        addBox(data, [x + 8, 0.65, z + 18], [4, 0.7, 7], [0.1, 0.3, 0.8], M.PAINT_METALLIC);
      } else if (landmark.type === 'parking') {
        for (let level = 0; level < 3; level += 1) {
          addBox(data, [x, level * 3, z], [42, 0.25, 34], [0.28, 0.29, 0.32], M.CONCRETE);
          [-18, 18].forEach((offset) => addBox(data, [x + offset, level * 3 + 1.5, z], [1, 3, 1], [0.35, 0.36, 0.4], M.METAL));
        }
        addBox(data, [x, 10, z + 17], [8, 2, 0.4], [0.05, 0.65, 0.95], M.EMISSIVE);
      } else if (landmark.type === 'tunnel') {
        const width = landmark.width || 12;
        const segments = Math.max(1, Math.ceil(landmark.length / 60));
        const segmentLength = landmark.length / segments;
        for (let index = 0; index < segments; index += 1) {
          const centerZ = z - landmark.length / 2 + (index + 0.5) * segmentLength;
          addBox(data, [x, 5, centerZ], [width * 2, 1, segmentLength], [0.18, 0.19, 0.22], M.CONCRETE);
          addBox(data, [x - width, 2.5, centerZ], [2, 5, segmentLength], [0.25, 0.26, 0.3], M.CONCRETE);
          addBox(data, [x + width, 2.5, centerZ], [2, 5, segmentLength], [0.25, 0.26, 0.3], M.CONCRETE);
          addBox(data, [x, 4.4, centerZ], [4, 0.15, 2], [1, 0.85, 0.5], M.EMISSIVE);
        }
      } else if (landmark.type === 'bridge') {
        const width = landmark.width || 12;
        if (landmark.axis === 'x') {
          addBox(data, [x, -0.05, z], [landmark.length, 0.4, width * 2], [0.16, 0.17, 0.2], M.ASPHALT);
          addBox(data, [x, 0.8, z - width], [landmark.length, 1.2, 1], [0.35, 0.36, 0.4], M.METAL);
          addBox(data, [x, 0.8, z + width], [landmark.length, 1.2, 1], [0.35, 0.36, 0.4], M.METAL);
        } else {
          addBox(data, [x, -0.05, z], [width * 2, 0.4, landmark.length], [0.16, 0.17, 0.2], M.ASPHALT);
        }
      } else if (landmark.type === 'roundabout') {
        const segments = 32;
        const outerRadius = landmark.radius;
        const innerRadius = outerRadius * 0.45;
        for (let index = 0; index < segments; index += 1) {
          const angle0 = index / segments * Math.PI * 2;
          const angle1 = (index + 1) / segments * Math.PI * 2;
          const point = (radius, angle) => [x + Math.cos(angle) * radius, 0.02, z + Math.sin(angle) * radius];
          addQuad(data, point(innerRadius, angle0), point(outerRadius, angle0), point(outerRadius, angle1), point(innerRadius, angle1), [0.16, 0.17, 0.2], M.ASPHALT);
        }
        addBox(data, [x, 0.15, z], [outerRadius * 0.7, 0.3, outerRadius * 0.7], [0.08, 0.25, 0.1], M.VEGETATION);
        addBox(data, [x, 2.5, z], [3, 5, 3], [0.35, 0.36, 0.4], M.METAL);
      } else if (landmark.type === 'highway') {
        addBox(data, [x - 18, 3, z], [1, 6, 1], [0.35, 0.36, 0.4], M.METAL);
        addBox(data, [x + 18, 3, z], [1, 6, 1], [0.35, 0.36, 0.4], M.METAL);
        addBox(data, [x, 6, z], [38, 1, 1], [0.35, 0.36, 0.4], M.METAL);
        addBox(data, [x, 6.5, z], [16, 2.5, 0.3], [0.05, 0.35, 0.65], M.EMISSIVE);
      } else if (landmark.enterable) {
        addBox(data, [x, 2.5, z + 20], [16, 5, 0.5], [0.06, 0.18, 0.28], M.GLASS);
        addBox(data, [x, 5.2, z + 21], [12, 1, 0.5], [0.95, 0.65, 0.1], M.EMISSIVE);
      }
    });
  }

  function getTrafficCar(vehicle) {
    const fallback = AI_VEHICLES[vehicle.id % AI_VEHICLES.length];
    return Logic.getCar(vehicle.carId || fallback.id);
  }

  function getTrafficMesh(vehicle) {
    const car = getTrafficCar(vehicle);
    const customization = vehicle.customization || {
      ...Logic.createCustomization(),
      paint: Logic.rgbToHex(Array.isArray(car.color) ? car.color : [0.5, 0.5, 0.5])
    };
    const key = `${car.id}:${JSON.stringify(customization)}`;
    if (!trafficMeshCache.has(key)) {
      if (trafficMeshCache.size >= 160) trafficMeshCache.clear();
      const meshState = {
        wheelRotation: 0,
        steeringAngle: 0,
        bodyRoll: 0,
        bodyPitch: 0,
        headlights: true,
        brakeLights: false,
        reverseLights: false,
        indicator: 0,
        blinkOn: true,
        damage: 0,
        exhaustPulse: 0
      };
      trafficMeshCache.set(key, VehicleMesh.build(car, customization, meshState, Logic));
    }
    return trafficMeshCache.get(key);
  }

  function addTrafficVehicle(data, vehicle, city) {
    const car = getTrafficCar(vehicle);
    if (Math.hypot(vehicle.x - city.x, vehicle.z - city.z) > 25) {
      const width = car.model && car.model.width ? car.model.width : car.width || 1.8;
      const length = car.model && car.model.length ? car.model.length : car.length || 4;
      const shadowWidth = vehicle.axis === 'x' ? length : width;
      const shadowDepth = vehicle.axis === 'x' ? width : length;
      const color = Array.isArray(vehicle.color) ? vehicle.color : Logic.hexToRgb(vehicle.customization && vehicle.customization.paint ? vehicle.customization.paint : '#888888');
      addBox(data, [vehicle.x, 0.025, vehicle.z], [shadowWidth * 1.15, 0.04, shadowDepth * 1.15], [0.02, 0.025, 0.03], M.GROUND);
      addBox(data, [vehicle.x, 0.65, vehicle.z], [shadowWidth, 0.7, shadowDepth], color, M.PAINT_METALLIC);
      addBox(data, [vehicle.x, 1.25, vehicle.z], [shadowWidth * 0.75, 0.55, shadowDepth * 0.5], [0.06, 0.14, 0.22], M.GLASS);
      return;
    }
    const mesh = getTrafficMesh(vehicle);
    const angle = vehicle.axis === 'z' ? (vehicle.direction > 0 ? 0 : Math.PI) : (vehicle.direction > 0 ? Math.PI / 2 : -Math.PI / 2);
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const scale = 1;
    for (let index = 0; index < mesh.positions.length / 3; index += 1) {
      const offset = index * 3;
      const localX = mesh.positions[offset] * scale;
      const localY = mesh.positions[offset + 1] * scale;
      const localZ = mesh.positions[offset + 2] * scale;
      const normalX = mesh.normals[offset];
      const normalY = mesh.normals[offset + 1];
      const normalZ = mesh.normals[offset + 2];
      Geometry.pushVertex(
        data,
        [vehicle.x + localX * cosine + localZ * sine, localY, vehicle.z - localX * sine + localZ * cosine],
        [normalX * cosine + normalZ * sine, normalY, -normalX * sine + normalZ * cosine],
        [mesh.colors[offset], mesh.colors[offset + 1], mesh.colors[offset + 2]],
        mesh.materials[index] || 0
      );
    }
    const width = car.model && car.model.width ? car.model.width : car.width || 1.8;
    const length = car.model && car.model.length ? car.model.length : car.length || 4;
    const shadowWidth = vehicle.axis === 'x' ? length : width;
    const shadowDepth = vehicle.axis === 'x' ? width : length;
    addBox(data, [vehicle.x, 0.025, vehicle.z], [shadowWidth * 1.15, 0.04, shadowDepth * 1.15], [0.02, 0.025, 0.03], M.GROUND);
  }

  function addRoadRuleSigns(data, city) {
    const spacing = 500;
    const minX = Math.floor((city.x - VIEW_DISTANCE) / spacing) * spacing;
    const maxX = city.x + VIEW_DISTANCE;
    const minZ = Math.floor((city.z - VIEW_DISTANCE) / spacing) * spacing;
    const maxZ = city.z + VIEW_DISTANCE;
    for (let x = minX; x <= maxX; x += spacing) {
      for (let z = minZ; z <= maxZ; z += spacing) {
        const signX = x + 10;
        const signZ = z + 10;
        if (signX < 10 || signZ < 10 || signX > CITY_SIZE - 10 || signZ > CITY_SIZE - 10) continue;
        if (!isSidewalkAt(signX, signZ) || collidesWithBuilding(signX, signZ)) continue;
        const district = getDistrictAt(signX, signZ);
        const limit = RoadRules.speedLimit(district.id, true);
        addBox(data, [signX, 2, signZ], [0.25, 4, 0.25], [0.3, 0.32, 0.36], M.METAL);
        addBox(data, [signX, 4.3, signZ], [3.4, 2.4, 0.18], [0.75, 0.08, 0.08], M.PAINT_METALLIC);
        addBox(data, [signX, 4.3, signZ - 0.12], [2.8, 1.8, 0.12], [0.95, 0.95, 0.9], M.EMISSIVE);
        addBox(data, [signX, 4.3, signZ - 0.2], [1.4, 0.25, 0.08], [0.05, 0.2, 0.7], M.GLASS);
        const pips = clamp(Math.round(limit / 20), 1, 6);
        for (let pip = 0; pip < pips; pip += 1) {
          addBox(data, [signX - 1 + pip * 0.4, 3.65, signZ - 0.2], [0.22, 0.22, 0.08], [0.95, 0.45, 0.08], M.EMISSIVE);
        }
      }
    }
  }

  function buildWorldMesh(state, time = 0) {
    const data = emptyData();
    const city = state.city;
    if (!city) return data;
    city.timeOfDay = state.timeOfDay;
    if (city.insideStore) {
      StoreInteriors.addInteriorMesh(data, city.insideStore);
      OnFoot.addMesh(data, state);
      return data;
    }
    if (city.insideLandmark) {
      const landmark = Landmarks.getLandmark(city.insideLandmark);
      if (landmark) addInteriorMesh(data, landmark);
      return data;
    }
    const groundSegment = 40;
    const groundMinX = Math.max(0, Math.floor((city.x - VIEW_DISTANCE) / groundSegment) * groundSegment);
    const groundMinZ = Math.max(0, Math.floor((city.z - VIEW_DISTANCE) / groundSegment) * groundSegment);
    const groundMaxX = Math.min(CITY_SIZE, city.x + VIEW_DISTANCE);
    const groundMaxZ = Math.min(CITY_SIZE, city.z + VIEW_DISTANCE);
    for (let groundX = groundMinX; groundX < groundMaxX; groundX += groundSegment) {
      for (let groundZ = groundMinZ; groundZ < groundMaxZ; groundZ += groundSegment) {
        const nextX = Math.min(groundX + groundSegment, groundMaxX);
        const nextZ = Math.min(groundZ + groundSegment, groundMaxZ);
        const district = getDistrictAt(groundX + groundSegment / 2, groundZ + groundSegment / 2);
        addQuad(
          data,
          [groundX, -0.12, groundZ],
          [nextX, -0.12, groundZ],
          [nextX, -0.12, nextZ],
          [groundX, -0.12, nextZ],
          district.ground,
          district.id === 'park' ? M.VEGETATION : M.GROUND
        );
      }
    }
    addRoadMesh(data, city);
    addLandmarkMeshes(data, city);
    const features = getNearbyFeatures(city.x, city.z);
    features.buildings.forEach((building) => addBuilding(data, building, state));
    features.trees.forEach((tree) => addTree(data, tree));
    CITY_LOCATIONS.forEach((location) => {
      if (Math.hypot(location.x - city.x, location.z - city.z) > VIEW_DISTANCE) return;
      const discovered = city.discovered.includes(location.id);
      const color = discovered ? [0.35, 0.38, 0.42] : [0.95, 0.65, 0.1];
      addBox(data, [location.x - 5, 1.5, location.z], [0.45, 3, 0.45], color, M.EMISSIVE);
      addBox(data, [location.x + 5, 1.5, location.z], [0.45, 3, 0.45], color, M.EMISSIVE);
      addBox(data, [location.x, 3.1, location.z], [10.5, 0.35, 0.45], color, M.EMISSIVE);
    });
    Activities.ACTIVITIES.forEach((activity) => {
      if (Math.hypot(activity.x - city.x, activity.z - city.z) > VIEW_DISTANCE) return;
      const active = state.activity && state.activity.id === activity.id;
      const color = active ? [0.95, 0.35, 0.05] : [0.05, 0.65, 0.95];
      addBox(data, [activity.x, 2, activity.z], [0.35, 4, 0.35], color, M.EMISSIVE);
      addBox(data, [activity.x, 4.2, activity.z], [2.5, 0.25, 0.25], color, M.EMISSIVE);
    });
    city.pedestrians.forEach((pedestrian) => {
      if (pedestrian.down || pedestrian.active === false || Math.hypot(pedestrian.x - city.x, pedestrian.z - city.z) > VIEW_DISTANCE) return;
      const stride = Math.sin(city.elapsed * pedestrian.speed * 5 + pedestrian.phase) * 0.18;
      addBox(data, [pedestrian.x, 0.025, pedestrian.z], [0.65, 0.04, 0.45], [0.02, 0.025, 0.03], M.GROUND);
      addBox(data, [pedestrian.x - 0.14, 0.45 + stride, pedestrian.z], [0.18, 0.9, 0.22], [0.12, 0.14, 0.2], M.CLOTH);
      addBox(data, [pedestrian.x + 0.14, 0.45 - stride, pedestrian.z], [0.18, 0.9, 0.22], [0.12, 0.14, 0.2], M.CLOTH);
      addBox(data, [pedestrian.x, 1.25, pedestrian.z], [0.55, 0.75, 0.32], pedestrian.color, M.CLOTH);
      addBox(data, [pedestrian.x, 1.85, pedestrian.z], [0.36, 0.36, 0.36], pedestrian.skin, M.SKIN);
    });
    city.traffic.forEach((vehicle) => {
      if (vehicle.active === false || Math.hypot(vehicle.x - city.x, vehicle.z - city.z) > VIEW_DISTANCE) return;
      addTrafficVehicle(data, vehicle, city);
    });
    city.parkedVehicles.forEach((vehicle) => {
      if (Math.hypot(vehicle.x - city.x, vehicle.z - city.z) > VIEW_DISTANCE) return;
      addBox(data, [vehicle.x, 0.65, vehicle.z], [1.8, 0.7, 4], vehicle.color, M.PAINT_METALLIC);
      addBox(data, [vehicle.x, 1.25, vehicle.z], [1.35, 0.55, 2], [0.06, 0.14, 0.22], M.GLASS);
    });
    city.police.forEach((officer) => {
      if (Math.hypot(officer.x - city.x, officer.z - city.z) > VIEW_DISTANCE) return;
      addBox(data, [officer.x, 0.65, officer.z], [1.9, 0.7, 4.2], officer.color, M.PAINT_METALLIC);
      addBox(data, [officer.x, 1.25, officer.z], [1.4, 0.55, 2.1], [0.06, 0.14, 0.22], M.GLASS);
      const red = Math.floor(city.elapsed * 4 + officer.phase) % 2 === 0;
      addBox(data, [officer.x - 0.35, 1.65, officer.z], [0.25, 0.16, 0.35], red ? [1, 0.05, 0.05] : [0.1, 0.1, 0.12], M.EMISSIVE);
      addBox(data, [officer.x + 0.35, 1.65, officer.z], [0.25, 0.16, 0.35], red ? [0.1, 0.1, 0.12] : [0.05, 0.2, 1], M.EMISSIVE);
    });
    city.incidents.forEach((incident) => {
      if (!incident.active || Math.hypot(incident.x - city.x, incident.z - city.z) > VIEW_DISTANCE) return;
      if (incident.type === 'debris') {
        addBox(data, [incident.x, 0.25, incident.z], [1.2, 0.5, 0.8], [0.3, 0.25, 0.2], M.CONCRETE);
        addBox(data, [incident.x + 2, 0.45, incident.z], [0.35, 0.9, 0.35], [0.95, 0.35, 0.05], M.EMISSIVE);
      } else {
        addBox(data, [incident.x, 0.65, incident.z], [1.8, 0.7, 4], [0.25, 0.25, 0.28], M.PAINT_MATTE);
        addBox(data, [incident.x, 1.5, incident.z], [0.3, 0.2, 0.3], [1, 0.4, 0.05], M.EMISSIVE);
      }
    });
    const rainAmount = clamp(Number.isFinite(state.rainIntensity) ? state.rainIntensity : state.weather === 'rain' ? 1 : 0, 0, 1);
    if (rainAmount > 0.05) {
      for (let index = 0; index < Math.ceil(18 * rainAmount); index += 1) {
        const puddleX = city.x + (hash(index, 41, 51) - 0.5) * VIEW_DISTANCE * 1.5;
        const puddleZ = city.z + (hash(index, 43, 52) - 0.5) * VIEW_DISTANCE * 1.5;
        if (!isRoadAt(puddleX, puddleZ)) continue;
        addQuad(data, [puddleX - 3, 0.05, puddleZ - 1.5], [puddleX + 3, 0.05, puddleZ - 1.5], [puddleX + 3, 0.05, puddleZ + 1.5], [puddleX - 3, 0.05, puddleZ + 1.5], [0.08, 0.12, 0.16], M.WATER);
      }
      const quality = Config.getQualityPreset(state.quality);
      Rain.addRain(data, { x: city.x, y: state.altitude || 0, z: city.z }, time, addBox, addQuad, {
        dropCount: Math.floor(quality.rainDrops * rainAmount),
        splashCount: Math.floor(quality.rainSplashes * rainAmount)
      });
    }
    addRoadRuleSigns(data, city);
    Weapons.addMesh(data, state);
    OnFoot.addMesh(data, state);
    return data;
  }

  if (OnFoot.configureCity) {
    OnFoot.configureCity({
      CITY_SIZE,
      BLOCK_SIZE,
      ROAD_HALF_WIDTH,
      MAJOR_ROAD_HALF_WIDTH,
      MAJOR_ROAD_INTERVAL,
      VIEW_DISTANCE,
      DISTRICTS,
      getDistrictAt,
      getNearbyFeatures,
      isRoadAt,
      isSidewalkAt,
      collidesWithBuilding
    });
  }

  return {
    CITY_SIZE,
    BLOCK_SIZE,
    ROAD_HALF_WIDTH,
    MAJOR_ROAD_HALF_WIDTH,
    VIEW_DISTANCE,
    DISTRICTS,
    CITY_LOCATIONS,
    LANDMARKS: Landmarks.LANDMARKS,
    getDistrictAt,
    getRoadInfo,
    isRoadAt,
    isSidewalkAt,
    getBlockFeatures,
    getNearbyFeatures,
    collidesWithBuilding,
    createCityState,
    createPolice,
    createParkedVehicles,
    createIncidents,
    interactWithLandmark,
    enterStore,
    exitStore,
    updateState,
    updateAmbient,
    updateTraffic,
    updatePolice,
    updateIncidents,
    getNearbyLocations,
    getCamera,
    buildWorldMesh,
    trafficLightRed
  };
});
