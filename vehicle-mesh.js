(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.VehicleMesh = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const Geometry = root.Geometry || (typeof require === 'function' ? require('./geometry.js') : null);
  const Materials = root.GameMaterials || (typeof require === 'function' ? require('./materials.js') : null);
  if (!Geometry || !Materials) throw new Error('Vehicle mesh dependencies failed to load');
  const M = Materials.MATERIALS;
  const emptyData = Geometry.emptyData;
  const addBox = Geometry.addBox;
  const addTaperedBox = Geometry.addTaperedBox;
  const addCylinder = Geometry.addCylinder;
  const addCylinderZ = Geometry.addCylinderZ;

  function buildJet(data, car, body, settings, state) {
    const length = car.length;
    const width = car.width;
    const paintMaterial = settings.finish === 'matte' ? M.PAINT_MATTE : M.PAINT_METALLIC;
    const gearRetracted = Boolean(state && state.landingGear === false);
    const gearLift = gearRetracted ? 0.38 : 0;
    const dark = [0.025, 0.03, 0.04];
    const glass = [0.035, 0.12, 0.2];
    const metal = [0.42, 0.45, 0.5];
    addTaperedBox(data, [0, 0.8, 0], [0.8, 0.6, length], 0.72, 0.82, body, paintMaterial);
    addTaperedBox(data, [0, 0.8, length * 0.45], [0.5, 0.4, length * 0.25], 0.35, 0.45, body, paintMaterial);
    addBox(data, [0, 0.75, 0], [width * 3, 0.12, length * 0.22], body, paintMaterial);
    addBox(data, [0, 0.9, -length * 0.35], [width * 1.4, 0.12, length * 0.12], body, paintMaterial);
    addTaperedBox(data, [0, 1.2, length * 0.12], [0.6, 0.35, length * 0.18], 0.65, 0.7, glass, M.GLASS);
    addBox(data, [0, 1.35, -length * 0.35], [0.12, 0.8, 0.12], body, paintMaterial);
    addBox(data, [-0.45, 0.65, -length * 0.4], [0.35, 0.35, length * 0.18], dark, M.METAL);
    addBox(data, [0.45, 0.65, -length * 0.4], [0.35, 0.35, length * 0.18], dark, M.METAL);
    addCylinderZ(data, [-0.45, 0.65, -length * 0.49], 0.13, 0.16, 12, metal, M.ALUMINIUM);
    addCylinderZ(data, [0.45, 0.65, -length * 0.49], 0.13, 0.16, 12, metal, M.ALUMINIUM);
    addBox(data, [-width * 1.42, 0.77, 0], [0.12, 0.1, 0.18], [1, 0.08, 0.06], M.EMISSIVE);
    addBox(data, [width * 1.42, 0.77, 0], [0.12, 0.1, 0.18], [0.08, 1, 0.35], M.EMISSIVE);
    addBox(data, [-0.45, 0.45 + gearLift, length * 0.25], [0.12, 0.6, 0.12], dark, M.METAL);
    addBox(data, [0.45, 0.45 + gearLift, length * 0.25], [0.12, 0.6, 0.12], dark, M.METAL);
    addCylinder(data, [-0.45, 0.18 + gearLift, length * 0.25], 0.18, 0.16, 12, dark, M.RUBBER);
    addCylinder(data, [0.45, 0.18 + gearLift, length * 0.25], 0.18, 0.16, 12, dark, M.RUBBER);
    addBox(data, [0, 0.45 + gearLift, -length * 0.35], [0.12, 0.6, 0.12], dark, M.METAL);
    addCylinder(data, [0, 0.18 + gearLift, -length * 0.35], 0.16, 0.14, 12, dark, M.RUBBER);
  }

  function buildCar(data, car, customization, state, logic) {
    const model = car.model || {};
    const settings = customization || logic.createCustomization();
    const bodyWidth = model.width || car.width;
    const bodyLength = model.length || car.length;
    const bodyHeight = model.bodyHeight || 0.65;
    const rideHeight = model.rideHeight || 0;
    const bodyY = 0.65 + rideHeight;
    const body = logic.hexToRgb(settings.paint, car.color).map((channel) => Math.min(1, channel * (settings.finish === 'matte' ? 0.72 : 1.08)));
    const paintMaterial = settings.finish === 'matte' ? M.PAINT_MATTE : M.PAINT_METALLIC;
    const dark = [0.025, 0.03, 0.04];
    const glass = [0.035, 0.12, 0.2];
    const carbon = [0.025, 0.028, 0.032];
    const cabinWidth = model.cabinWidth || bodyWidth * 0.78;
    const cabinLength = model.cabinLength || bodyLength * 0.42;
    const cabinHeight = model.cabinHeight || 0.5;
    const cabinOffset = model.cabinOffset ?? -bodyLength * 0.08;
    const cabinY = bodyY + bodyHeight / 2 + cabinHeight / 2;
    const actualWheelSize = (model.wheelSize || 0.65) + (settings.rims === 'large' ? 0.1 : 0);
    const rimColor = settings.rims === 'chrome' ? [0.8, 0.8, 0.85] : settings.rims === 'black' ? [0.05, 0.05, 0.06] : [0.35, 0.35, 0.4];
    const rimMaterial = settings.rims === 'chrome' ? M.CHROME : M.ALUMINIUM;

    addBox(data, [0, 0.04, 0], [bodyWidth * 1.15, 0.05, bodyLength * 1.08], dark, M.CARBON);
    addTaperedBox(data, [0, bodyY, 0], [bodyWidth, bodyHeight, bodyLength], 0.9, 0.94, body, paintMaterial);
    addBox(data, [0, bodyY + bodyHeight * 0.42, bodyLength * 0.28], [bodyWidth * 0.88, 0.1, bodyLength * 0.34], body, paintMaterial);
    addBox(data, [0, bodyY + bodyHeight * 0.38, -bodyLength * 0.34], [bodyWidth * 0.9, 0.09, bodyLength * 0.26], body, paintMaterial);
    addTaperedBox(data, [0, cabinY, cabinOffset], [cabinWidth, cabinHeight, cabinLength], 0.76, 0.68, glass, M.GLASS);
    addBox(data, [0, cabinY + cabinHeight / 2 + 0.06, cabinOffset], [cabinWidth * 0.82, 0.12, cabinLength * 0.72], body, paintMaterial);
    [-1, 1].forEach((side) => {
      addBox(data, [side * cabinWidth * 0.43, cabinY, cabinOffset + cabinLength * 0.28], [0.08, cabinHeight, 0.1], dark, M.CARBON);
      addBox(data, [side * cabinWidth * 0.43, cabinY, cabinOffset - cabinLength * 0.28], [0.08, cabinHeight, 0.1], dark, M.CARBON);
    });

    const wheelX = bodyWidth / 2 + 0.08 + (model.widebody ? 0.15 : 0);
    const wheelZ = bodyLength * 0.32;
    [[-wheelX, wheelZ], [wheelX, wheelZ], [-wheelX, -wheelZ], [wheelX, -wheelZ]].forEach(([x, z]) => {
      const side = x > 0 ? 1 : -1;
      const outerX = x + side * 0.18;
      addCylinder(data, [x, 0.35 + rideHeight, z], actualWheelSize, 0.32, 18, [0.018, 0.02, 0.025], M.RUBBER);
      addCylinder(data, [x, 0.35 + rideHeight, z], actualWheelSize * 0.58, 0.34, 18, rimColor, rimMaterial);
      addCylinder(data, [outerX, 0.35 + rideHeight, z], actualWheelSize * 0.38, 0.36, 14, [0.42, 0.44, 0.48], M.ALUMINIUM);
      addBox(data, [outerX + side * 0.03, 0.35 + rideHeight + actualWheelSize * 0.25, z], [0.08, 0.18, 0.28], [0.75, 0.12, 0.08], M.METAL);
      for (let spoke = 0; spoke < 6; spoke += 1) {
        const angle = spoke * Math.PI / 3;
        addBox(data, [outerX + side * 0.04, 0.35 + rideHeight + Math.sin(angle) * actualWheelSize * 0.25, z + Math.cos(angle) * actualWheelSize * 0.25], [0.05, 0.08, actualWheelSize * 0.5], rimColor, rimMaterial);
      }
    });

    const lightY = bodyY + 0.07;
    const lightZ = bodyLength / 2 + 0.04;
    [-1, 1].forEach((side) => {
      addBox(data, [side * bodyWidth * 0.32, lightY, lightZ], [0.46, 0.2, 0.08], [0.35, 0.38, 0.42], M.CHROME);
      addBox(data, [side * bodyWidth * 0.32, lightY, lightZ + 0.05], [0.32, 0.13, 0.04], [1, 0.95, 0.75], M.EMISSIVE);
      addBox(data, [side * bodyWidth * 0.32, lightY, -lightZ], [0.42, 0.18, 0.08], [0.9, 0.05, 0.05], M.EMISSIVE);
      addBox(data, [side * bodyWidth * 0.58, cabinY - 0.05, cabinOffset + bodyLength * 0.18], [0.22, 0.16, 0.28], body, paintMaterial);
      addBox(data, [side * bodyWidth * 0.59, cabinY - 0.05, cabinOffset + bodyLength * 0.18 + 0.15], [0.16, 0.1, 0.03], glass, M.GLASS);
      addBox(data, [side * bodyWidth * 0.51, bodyY + 0.02, -bodyLength * 0.05], [0.06, 0.06, 0.22], rimColor, M.CHROME);
      addCylinderZ(data, [side * bodyWidth * 0.25, 0.22, -bodyLength * 0.52], 0.08, 0.22, 10, rimColor, M.CHROME);
    });

    addBox(data, [0, bodyY - 0.18, bodyLength * 0.48], [bodyWidth * 0.96, 0.22, 0.18], dark, M.CARBON);
    addBox(data, [0, bodyY - 0.18, -bodyLength * 0.48], [bodyWidth * 0.96, 0.22, 0.18], dark, M.CARBON);
    addBox(data, [0, bodyY + 0.02, bodyLength * 0.51], [bodyWidth * 0.42, 0.22, 0.08], dark, M.CARBON);
    for (let slat = -2; slat <= 2; slat += 1) {
      addBox(data, [slat * bodyWidth * 0.07, bodyY + 0.02, bodyLength * 0.56], [0.035, 0.16, 0.04], rimColor, M.CHROME);
    }
    addBox(data, [0, bodyY + 0.02, bodyLength * 0.58], [bodyWidth * 0.34, 0.12, 0.04], rimColor, M.CHROME);
    addBox(data, [0, 0.015, 0], [bodyWidth * 1.35, 0.025, bodyLength * 1.2], [0.005, 0.006, 0.008], M.CARBON);

    if (model.roofScoop) {
      addBox(data, [0, cabinY + cabinHeight / 2 + 0.18, cabinOffset - bodyLength * 0.1], [bodyWidth * 0.35, 0.18, bodyLength * 0.18], carbon, M.CARBON);
    }
    if (model.widebody) {
      addBox(data, [-bodyWidth * 0.52, bodyY - 0.1, 0], [0.18, 0.25, bodyLength * 0.75], carbon, M.CARBON);
      addBox(data, [bodyWidth * 0.52, bodyY - 0.1, 0], [0.18, 0.25, bodyLength * 0.75], carbon, M.CARBON);
    }
    if (model.fins) {
      addBox(data, [-bodyWidth * 0.35, bodyY + bodyHeight / 2 + 0.25, -bodyLength * 0.42], [0.08, 0.5, 0.3], body, paintMaterial);
      addBox(data, [bodyWidth * 0.35, bodyY + bodyHeight / 2 + 0.25, -bodyLength * 0.42], [0.08, 0.5, 0.3], body, paintMaterial);
    }
    if (car.spoiler || settings.spoiler || (model.wing || 0) > 0.2) {
      const wingY = bodyY + bodyHeight / 2 + 0.5 + (model.wing || 0);
      addBox(data, [0, wingY, -bodyLength * 0.42], [bodyWidth * 0.9, 0.12, 0.35], carbon, M.CARBON);
      addBox(data, [-bodyWidth * 0.35, wingY - 0.2, -bodyLength * 0.42], [0.12, 0.45, 0.12], dark, M.CARBON);
      addBox(data, [bodyWidth * 0.35, wingY - 0.2, -bodyLength * 0.42], [0.12, 0.45, 0.12], dark, M.CARBON);
    }
    if (settings.bodyKit === 'race' || settings.bodyKit === 'wide' || model.style === 'hypercar') {
      addBox(data, [0, 0.28 + rideHeight, bodyLength * 0.5], [bodyWidth * 0.98, 0.08, 0.35], carbon, M.CARBON);
      addBox(data, [0, 0.28 + rideHeight, -bodyLength * 0.5], [bodyWidth * 0.98, 0.08, 0.35], carbon, M.CARBON);
      addBox(data, [-bodyWidth * 0.51, 0.42 + rideHeight, 0], [0.12, 0.16, bodyLength * 0.72], carbon, M.CARBON);
      addBox(data, [bodyWidth * 0.51, 0.42 + rideHeight, 0], [0.12, 0.16, bodyLength * 0.72], carbon, M.CARBON);
    }
  }

  function build(car, customization, state, logic) {
    const data = emptyData();
    if (car.type === 'jet') {
      const settings = customization || logic.createCustomization();
      const body = logic.hexToRgb(settings.paint, car.color).map((channel) => Math.min(1, channel * 1.08));
      buildJet(data, car, body, settings, state);
    } else {
      buildCar(data, car, customization, state, logic);
    }
    return data;
  }

  return { build };
});
