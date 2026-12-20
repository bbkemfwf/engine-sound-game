(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.RoadMesh = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const Geometry = root.Geometry || (typeof require === 'function' ? require('./geometry.js') : null);
  const Materials = root.GameMaterials || (typeof require === 'function' ? require('./materials.js') : null);
  const Rain = root.RainEngine || (typeof require === 'function' ? require('./rain.js') : null);
  const Config = root.GameConfig || (typeof require === 'function' ? require('./config.js') : null);
  const Weapons = root.JetWeapons || (typeof require === 'function' ? require('./weapons.js') : null);
  if (!Geometry || !Materials || !Rain || !Config || !Weapons) throw new Error('Road mesh dependencies failed to load');
  const M = Materials.MATERIALS;
  function clamp01(value) {
    return Math.min(1, Math.max(0, value));
  }
  const emptyData = Geometry.emptyData;
  const addQuad = Geometry.addQuad;
  const addBox = Geometry.addBox;

  function build(state, logic, time = 0) {
    const data = emptyData();
    const progress = state.progress;
    const city = state.mode === 'free-roam';
    const groundX = city ? 0 : -logic.curveAt(progress + 80);
    addQuad(
      data,
      [groundX - 250, -0.08, progress - 80],
      [groundX + 250, -0.08, progress - 80],
      [groundX + 250, -0.08, progress + 260],
      [groundX - 250, -0.08, progress + 260],
      city ? [0.12, 0.12, 0.14] : [0.025, 0.1, 0.06],
      city ? M.GROUND : M.VEGETATION
    );
    const halfRoad = logic.ROAD_HALF_WIDTH;
    const railHeight = city ? 0.08 : 0.55;
    const railColor = city ? [0.35, 0.35, 0.38] : [0.32, 0.36, 0.42];
    for (let distance = progress - 80; distance < progress + 200; distance += 4) {
      const nextDistance = distance + 4;
      const x0 = city ? 0 : -logic.curveAt(distance);
      const x1 = city ? 0 : -logic.curveAt(nextDistance);
      const shade = Math.floor(distance / 4) % 2 === 0 ? [0.16, 0.18, 0.22] : [0.14, 0.16, 0.2];
      addQuad(data, [x0 - halfRoad, 0, distance], [x0 + halfRoad, 0, distance], [x1 + halfRoad, 0, nextDistance], [x1 - halfRoad, 0, nextDistance], shade, M.ASPHALT);
      addQuad(data, [x0 - halfRoad, 0.02, distance], [x0 - halfRoad + 0.18, 0.02, distance], [x1 - halfRoad + 0.18, 0.02, nextDistance], [x1 - halfRoad, 0.02, nextDistance], [0.85, 0.88, 0.92], M.ROAD_PAINT);
      addQuad(data, [x0 + halfRoad - 0.18, 0.02, distance], [x0 + halfRoad, 0.02, distance], [x1 + halfRoad, 0.02, nextDistance], [x1 + halfRoad - 0.18, 0.02, nextDistance], [0.85, 0.88, 0.92], M.ROAD_PAINT);
      if (!city && Math.floor(distance / 4) % 2 === 0) {
        addQuad(data, [x0 - 0.08, 0.03, distance], [x0 + 0.08, 0.03, distance], [x1 + 0.08, 0.03, nextDistance], [x1 - 0.08, 0.03, nextDistance], [0.95, 0.75, 0.1], M.ROAD_PAINT);
      }
      if (Math.floor(distance / 20) % 7 === 0) {
        addQuad(data, [x0 - halfRoad * 0.7, 0.025, distance + 2], [x0 + halfRoad * 0.45, 0.025, distance + 2], [x1 + halfRoad * 0.45, 0.025, nextDistance - 1], [x1 - halfRoad * 0.7, 0.025, nextDistance - 1], [0.055, 0.06, 0.07], M.ASPHALT);
      }
      addQuad(data, [x0 - halfRoad, 0, distance], [x0 - halfRoad, railHeight, distance], [x1 - halfRoad, railHeight, nextDistance], [x1 - halfRoad, 0, nextDistance], railColor, M.METAL);
      addQuad(data, [x0 + halfRoad, 0, distance], [x0 + halfRoad, railHeight, distance], [x1 + halfRoad, railHeight, nextDistance], [x1 + halfRoad, 0, nextDistance], railColor, M.METAL);
      const marker = Math.floor(distance / 40);
      if (marker % 2 === 0) {
        if (city) {
          const side = marker % 2 === 0 ? -1 : 1;
          const buildingX = x0 + side * (halfRoad + 4 + (marker % 3) * 2);
          const height = 8 + (marker % 5) * 4;
          addBox(data, [buildingX, 0.15, distance], [6.4, 0.3, 6.4], [0.25, 0.26, 0.28], M.CONCRETE);
          addBox(data, [buildingX, height / 2, distance], [6, height, 6], [0.18, 0.2, 0.26], M.BUILDING);
          addBox(data, [buildingX, height * 0.55, distance + 3.08], [4.8, height * 0.55, 0.12], [0.06, 0.14, 0.22], M.WINDOW);
          if (marker % 3 === 0) {
            const lightX = x0 + side * (halfRoad + 1);
            addBox(data, [lightX, 2, distance], [0.15, 4, 0.15], [0.5, 0.5, 0.55], M.METAL);
            addBox(data, [lightX, 4.2, distance], [0.3, 0.3, 0.3], marker % 2 === 0 ? [0.9, 0.1, 0.1] : [0.1, 0.9, 0.3], M.EMISSIVE);
          }
        } else {
          const zone = ((Math.floor(distance / 1000) % 4) + 4) % 4;
          const side = marker % 4 === 0 ? -1 : 1;
          const sceneryX = x0 + side * (halfRoad + 8 + (marker % 5) * 3);
          const height = zone === 0 ? 10 + (marker % 4) * 4 : zone === 1 ? 4 + (marker % 3) * 2 : zone === 2 ? 8 + (marker % 5) * 3 : 6 + (marker % 4) * 2;
          const sceneryWidth = zone === 0 ? 6 : zone === 1 ? 2.5 : 4;
          const sceneryColor = zone === 0 ? [0.18, 0.2, 0.26] : zone === 1 ? [0.08, 0.3, 0.16] : zone === 2 ? [0.32, 0.32, 0.36] : [0.22, 0.22, 0.25];
          const sceneryMaterial = zone === 1 ? M.VEGETATION : M.BUILDING;
          addBox(data, [sceneryX, height / 2, distance], [sceneryWidth, height, sceneryWidth], sceneryColor, sceneryMaterial);
          if (zone !== 1) addBox(data, [sceneryX, height * 0.55, distance + sceneryWidth / 2 + 0.06], [sceneryWidth * 0.72, height * 0.45, 0.1], [0.06, 0.14, 0.22], M.WINDOW);
          if (marker % 4 === 0) {
            addBox(data, [x0 + side * (halfRoad + 2), 2.5, distance], [0.16, 5, 0.16], [0.35, 0.36, 0.4], M.METAL);
            addBox(data, [x0 + side * (halfRoad + 2), 5.1, distance], [0.35, 0.25, 0.35], state.timeOfDay === 'day' ? [0.3, 0.3, 0.32] : [1, 0.85, 0.45], M.EMISSIVE);
          }
        }
      }
    }
    const checkpoint = state.nextCheckpoint;
    if (checkpoint > progress - 40 && checkpoint < progress + 200) {
      const x = city ? 0 : -logic.curveAt(checkpoint);
      const cyan = city ? [0.95, 0.65, 0.1] : [0.05, 0.85, 0.95];
      addBox(data, [x - halfRoad - 0.35, 1.5, checkpoint], [0.5, 3, 0.5], cyan, M.EMISSIVE);
      addBox(data, [x + halfRoad + 0.35, 1.5, checkpoint], [0.5, 3, 0.5], cyan, M.EMISSIVE);
      addBox(data, [x, 3.1, checkpoint], [halfRoad * 2 + 1.2, 0.35, 0.5], cyan, M.EMISSIVE);
    }
    const rainAmount = clamp01(Number.isFinite(state.rainIntensity) ? state.rainIntensity : state.weather === 'rain' ? 1 : 0);
    if (rainAmount > 0.05) {
      const rainX = (city ? 0 : -logic.curveAt(progress)) - state.lateral;
      const quality = Config.getQualityPreset(state.quality);
      Rain.addRain(data, { x: rainX, y: state.altitude || 0, z: progress }, time, addBox, addQuad, {
        dropCount: Math.floor(quality.rainDrops * rainAmount),
        splashCount: Math.floor(quality.rainSplashes * rainAmount)
      });
    }
    Weapons.addMesh(data, state);
    return data;
  }

  return { build };
});
