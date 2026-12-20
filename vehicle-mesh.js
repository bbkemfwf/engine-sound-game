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

  function rotateX(vector, angle) {
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    return [vector[0], vector[1] * cosine - vector[2] * sine, vector[1] * sine + vector[2] * cosine];
  }

  function rotateY(vector, angle) {
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    return [vector[0] * cosine + vector[2] * sine, vector[1], -vector[0] * sine + vector[2] * cosine];
  }

  function rotateZ(vector, angle) {
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    return [vector[0] * cosine - vector[1] * sine, vector[0] * sine + vector[1] * cosine, vector[2]];
  }

  function around(point, center) {
    return point.map((channel, index) => channel + center[index]);
  }

  function relative(point, center) {
    return point.map((channel, index) => channel - center[index]);
  }

  function paintMaterial(settings) {
    if (settings.finish === 'matte') return M.PAINT_MATTE;
    if (settings.finish === 'gloss' && M.PAINT_GLOSS !== undefined) return M.PAINT_GLOSS;
    if (settings.finish === 'pearlescent' && M.PAINT_PEARL !== undefined) return M.PAINT_PEARL;
    return M.PAINT_METALLIC;
  }

  function addNumberPlate(data, car, bodyWidth, bodyY, bodyLength) {
    const plateWidth = bodyWidth * 0.34;
    const plateY = bodyY - 0.08;
    const plateZ = -bodyLength * 0.535;
    addBox(data, [0, plateY, plateZ], [plateWidth, 0.18, 0.035], [0.82, 0.84, 0.8], M.DEFAULT);
    let seed = 0;
    for (let index = 0; index < car.id.length; index += 1) seed = (seed * 31 + car.id.charCodeAt(index)) % 997;
    for (let index = 0; index < 6; index += 1) {
      if ((seed + index * 17) % 4 === 0) continue;
      addBox(data, [(index - 2.5) * plateWidth / 7, plateY, plateZ - 0.025], [0.025, 0.09, 0.012], [0.04, 0.05, 0.06], M.DEFAULT);
    }
  }

  function animateCar(data, state, ranges) {
    const rotation = Number.isFinite(state.wheelRotation) ? state.wheelRotation : 0;
    const steering = Number.isFinite(state.steeringAngle) ? state.steeringAngle : 0;
    const driftSlip = Number.isFinite(state.driftSlip) ? state.driftSlip : 0;
    const roll = Number.isFinite(state.bodyRoll) ? state.bodyRoll : 0;
    const pitch = Number.isFinite(state.bodyPitch) ? state.bodyPitch : 0;
    const wheelVertices = new Set();
    ranges.wheelRanges.forEach((range) => {
      const rollStart = Number.isInteger(range.rollStart) ? range.rollStart : range.start;
      const rollEnd = Number.isInteger(range.rollEnd) ? range.rollEnd : range.end;
      const center = range.center;
      for (let index = range.start; index < range.end; index += 1) {
        wheelVertices.add(index);
        const offset = index * 3;
        let point = [data.positions[offset], data.positions[offset + 1], data.positions[offset + 2]];
        let normal = [data.normals[offset], data.normals[offset + 1], data.normals[offset + 2]];
        if (index >= rollStart && index < rollEnd) {
          point = around(rotateX(relative(point, center), rotation), center);
          normal = rotateX(normal, rotation);
        }
        if (range.front && steering) {
          point = around(rotateY(relative(point, center), steering), center);
          normal = rotateY(normal, steering);
        }
        if (!range.front && driftSlip) {
          point = around(rotateY(relative(point, center), driftSlip * 0.3), center);
          normal = rotateY(normal, driftSlip * 0.3);
          point[0] -= driftSlip * 0.12;
        }
        data.positions[offset] = point[0];
        data.positions[offset + 1] = point[1];
        data.positions[offset + 2] = point[2];
        data.normals[offset] = normal[0];
        data.normals[offset + 1] = normal[1];
        data.normals[offset + 2] = normal[2];
      }
    });
    const bodyCenter = [0, 0.65, 0];
    for (let index = 0; index < data.positions.length / 3; index += 1) {
      if (wheelVertices.has(index)) continue;
      const offset = index * 3;
      let point = [data.positions[offset], data.positions[offset + 1], data.positions[offset + 2]];
      let normal = [data.normals[offset], data.normals[offset + 1], data.normals[offset + 2]];
      if (roll) {
        point = around(rotateZ(relative(point, bodyCenter), roll), bodyCenter);
        normal = rotateZ(normal, roll);
      }
      if (pitch) {
        point = around(rotateX(relative(point, bodyCenter), pitch), bodyCenter);
        normal = rotateX(normal, pitch);
      }
      data.positions[offset] = point[0];
      data.positions[offset + 1] = point[1];
      data.positions[offset + 2] = point[2];
      data.normals[offset] = normal[0];
      data.normals[offset + 1] = normal[1];
      data.normals[offset + 2] = normal[2];
    }
    ranges.steeringRanges.forEach((range) => {
      for (let index = range.start; index < range.end; index += 1) {
        const offset = index * 3;
        const point = around(rotateZ(relative([data.positions[offset], data.positions[offset + 1], data.positions[offset + 2]], range.center), steering), range.center);
        const normal = rotateZ([data.normals[offset], data.normals[offset + 1], data.normals[offset + 2]], steering);
        data.positions[offset] = point[0];
        data.positions[offset + 1] = point[1];
        data.positions[offset + 2] = point[2];
        data.normals[offset] = normal[0];
        data.normals[offset + 1] = normal[1];
        data.normals[offset + 2] = normal[2];
      }
    });
    ranges.lightRanges.forEach((range) => {
      let on = false;
      if (range.type === 'headlight') on = state.headlights !== false;
      if (range.type === 'brake') on = Boolean(state.brakeLights);
      if (range.type === 'reverse') on = Boolean(state.reverseLights);
      if (range.type === 'indicator') on = state.indicator === range.side && state.blinkOn !== false;
      for (let index = range.start; index < range.end; index += 1) {
        const offset = index * 3;
        data.materials[index] = on ? M.EMISSIVE : M.DEFAULT;
        const color = on ? range.color : range.offColor;
        data.colors[offset] = color[0];
        data.colors[offset + 1] = color[1];
        data.colors[offset + 2] = color[2];
      }
    });
    const damage = Math.max(0, Math.min(100, Number.isFinite(state.damage) ? state.damage : 0));
    if (damage > 0) {
      for (let index = 0; index < data.materials.length; index += 1) {
        if (data.materials[index] !== M.PAINT_METALLIC && data.materials[index] !== M.PAINT_MATTE && data.materials[index] !== M.PAINT_GLOSS && data.materials[index] !== M.PAINT_PEARL) continue;
        if ((index * 17) % 100 >= damage * 0.35) continue;
        const offset = index * 3;
        data.colors[offset] *= 0.42;
        data.colors[offset + 1] *= 0.42;
        data.colors[offset + 2] *= 0.42;
      }
    }
  }

  function buildJet(data, car, body, settings, state) {
    const length = car.length;
    const width = car.width;
    const material = paintMaterial(settings);
    const gearRetracted = Boolean(state && state.landingGear === false);
    const gearLift = gearRetracted ? 0.38 : 0;
    const dark = [0.025, 0.03, 0.04];
    const glass = [0.035, 0.12, 0.2];
    const metal = [0.42, 0.45, 0.5];
    addTaperedBox(data, [0, 0.8, 0], [0.8, 0.6, length], 0.72, 0.82, body, material);
    addTaperedBox(data, [0, 0.8, length * 0.45], [0.5, 0.4, length * 0.25], 0.35, 0.45, body, material);
    addBox(data, [0, 0.75, 0], [width * 3, 0.12, length * 0.22], body, material);
    addBox(data, [0, 0.9, -length * 0.35], [width * 1.4, 0.12, length * 0.12], body, material);
    addTaperedBox(data, [0, 1.2, length * 0.12], [0.6, 0.35, length * 0.18], 0.65, 0.7, glass, M.GLASS);
    addBox(data, [0, 1.35, -length * 0.35], [0.12, 0.8, 0.12], body, material);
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
    const pitch = Number.isFinite(state && state.flightPitch) ? state.flightPitch : 0;
    const bank = Number.isFinite(state && state.flightBank) ? state.flightBank : 0;
    if (pitch || bank) {
      const center = [0, 0.8, 0];
      for (let index = 0; index < data.positions.length / 3; index += 1) {
        const offset = index * 3;
        const point = around(rotateZ(rotateX(relative([data.positions[offset], data.positions[offset + 1], data.positions[offset + 2]], center), pitch), bank), center);
        const normal = rotateZ(rotateX([data.normals[offset], data.normals[offset + 1], data.normals[offset + 2]], pitch), bank);
        data.positions[offset] = point[0];
        data.positions[offset + 1] = point[1];
        data.positions[offset + 2] = point[2];
        data.normals[offset] = normal[0];
        data.normals[offset + 1] = normal[1];
        data.normals[offset + 2] = normal[2];
      }
    }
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
    const material = paintMaterial(settings);
    const dark = [0.025, 0.03, 0.04];
    const glass = settings.tint === 'dark' ? [0.015, 0.025, 0.04] : settings.tint === 'light' ? [0.08, 0.2, 0.28] : [0.035, 0.12, 0.2];
    const carbon = [0.025, 0.028, 0.032];
    const seatColor = settings.interior === 'race' ? [0.3, 0.04, 0.04] : settings.interior === 'luxury' ? [0.35, 0.25, 0.15] : dark;
    const seatMaterial = settings.interior === 'luxury' ? M.CLOTH : M.CARBON;
    const cabinWidth = model.cabinWidth || bodyWidth * 0.78;
    const cabinLength = model.cabinLength || bodyLength * 0.42;
    const cabinHeight = model.cabinHeight || 0.5;
    const cabinOffset = model.cabinOffset ?? -bodyLength * 0.08;
    const cabinY = bodyY + bodyHeight / 2 + cabinHeight / 2;
    const actualWheelSize = (model.wheelSize || 0.65) + (settings.rims === 'large' ? 0.1 : 0);
    const rimColor = settings.rims === 'chrome' ? [0.8, 0.8, 0.85] : settings.rims === 'black' ? [0.05, 0.05, 0.06] : [0.35, 0.35, 0.4];
    const rimMaterial = settings.rims === 'chrome' ? M.CHROME : M.ALUMINIUM;
    const headlightStyle = model.headlightStyle || 0;
    const taillightStyle = model.taillightStyle || 0;
    const grilleStyle = model.grilleStyle || 0;
    const headlightWidth = [0.32, 0.46, 0.2, 0.16][headlightStyle] || 0.32;
    const headlightHeight = [0.13, 0.08, 0.18, 0.1][headlightStyle] || 0.13;
    const taillightWidth = [0.42, 0.5, 0.22, 0.3][taillightStyle] || 0.42;
    const taillightHeight = [0.18, 0.1, 0.18, 0.08][taillightStyle] || 0.18;
    const wheelRanges = [];
    const lightRanges = [];
    const steeringRanges = [];

    addBox(data, [0, 0.04, 0], [bodyWidth * 1.15, 0.05, bodyLength * 1.08], dark, M.CARBON);
    addTaperedBox(data, [0, bodyY, 0], [bodyWidth, bodyHeight, bodyLength], 0.9, 0.94, body, material);
    addBox(data, [0, bodyY + bodyHeight * 0.42, bodyLength * 0.28], [bodyWidth * 0.88, 0.1, bodyLength * 0.34], body, material);
    addBox(data, [0, bodyY + bodyHeight * 0.38, -bodyLength * 0.34], [bodyWidth * 0.9, 0.09, bodyLength * 0.26], body, material);
    addTaperedBox(data, [0, cabinY, cabinOffset], [cabinWidth, cabinHeight, cabinLength], 0.76, 0.68, glass, M.GLASS);
    addBox(data, [0, cabinY + cabinHeight / 2 + 0.06, cabinOffset], [cabinWidth * 0.82, 0.12, cabinLength * 0.72], body, material);
    [-1, 1].forEach((side) => {
      addBox(data, [side * cabinWidth * 0.43, cabinY, cabinOffset + cabinLength * 0.28], [0.08, cabinHeight, 0.1], dark, M.CARBON);
      addBox(data, [side * cabinWidth * 0.43, cabinY, cabinOffset - cabinLength * 0.28], [0.08, cabinHeight, 0.1], dark, M.CARBON);
      addBox(data, [side * cabinWidth * 0.23, cabinY - 0.18, cabinOffset - 0.1], [cabinWidth * 0.28, 0.35, 0.45], seatColor, seatMaterial);
    });
    if (settings.livery === 'stripe') {
      addBox(data, [0, bodyY + bodyHeight * 0.52, bodyLength * 0.25], [bodyWidth * 0.16, 0.025, bodyLength * 0.42], [0.9, 0.9, 0.86], M.PAINT_GLOSS);
      addBox(data, [0, cabinY + cabinHeight * 0.52, cabinOffset], [cabinWidth * 0.16, 0.025, cabinLength * 0.65], [0.9, 0.9, 0.86], M.PAINT_GLOSS);
    } else if (settings.livery === 'rally') {
      [-1, 1].forEach((side) => addBox(data, [side * bodyWidth * 0.42, bodyY + 0.02, 0], [0.08, 0.08, bodyLength * 0.72], [0.9, 0.55, 0.05], M.PAINT_GLOSS));
      addBox(data, [0, bodyY + bodyHeight * 0.52, bodyLength * 0.25], [bodyWidth * 0.5, 0.025, 0.18], [0.9, 0.55, 0.05], M.PAINT_GLOSS);
    } else if (settings.livery === 'phantom') {
      addBox(data, [0, bodyY + bodyHeight * 0.52, bodyLength * 0.25], [bodyWidth * 0.72, 0.025, bodyLength * 0.38], carbon, M.CARBON);
      addBox(data, [0, cabinY + cabinHeight * 0.52, cabinOffset], [cabinWidth * 0.65, 0.025, cabinLength * 0.6], carbon, M.CARBON);
    }
    addBox(data, [0, cabinY - 0.22, cabinOffset + cabinLength * 0.32], [cabinWidth * 0.85, 0.16, 0.25], dark, M.CARBON);
    const steeringStart = data.positions.length / 3;
    const steeringCenter = [0, cabinY - 0.12, cabinOffset + cabinLength * 0.18];
    addCylinderZ(data, steeringCenter, 0.2, 0.06, 16, dark, M.RUBBER);
    steeringRanges.push({ start: steeringStart, end: data.positions.length / 3, center: steeringCenter });

    const wheelX = bodyWidth / 2 + 0.08 + (model.widebody ? 0.15 : 0);
    const wheelZ = bodyLength * 0.32;
    const wheelRadius = actualWheelSize * 0.5;
    [[-wheelX, wheelZ], [wheelX, wheelZ], [-wheelX, -wheelZ], [wheelX, -wheelZ]].forEach(([x, z]) => {
      const side = x > 0 ? 1 : -1;
      const outerX = x + side * 0.18;
      const wheelStart = data.positions.length / 3;
      const center = [x, wheelRadius + 0.03 + rideHeight, z];
      const rollStart = data.positions.length / 3;
      addCylinder(data, center, wheelRadius, 0.32, 18, [0.018, 0.02, 0.025], M.RUBBER);
      addCylinder(data, center, wheelRadius * 0.62, 0.34, 18, rimColor, rimMaterial);
      addCylinder(data, [outerX, center[1], z], wheelRadius * 0.42, 0.36, 14, [0.42, 0.44, 0.48], M.ALUMINIUM);
      for (let spoke = 0; spoke < 6; spoke += 1) {
        const angle = spoke * Math.PI / 3;
        addBox(data, [outerX + side * 0.04, center[1] + Math.sin(angle) * wheelRadius * 0.55, z + Math.cos(angle) * wheelRadius * 0.55], [0.05, 0.08, wheelRadius * 0.9], rimColor, rimMaterial);
      }
      const rollEnd = data.positions.length / 3;
      addBox(data, [outerX + side * 0.03, center[1] + wheelRadius * 0.45, z], [0.08, wheelRadius * 0.28, wheelRadius * 0.42], [0.75, 0.12, 0.08], M.METAL);
      wheelRanges.push({ start: wheelStart, end: data.positions.length / 3, rollStart, rollEnd, center, front: z > 0 });
    });

    const lightY = bodyY + 0.07;
    const lightZ = bodyLength / 2 + 0.04;
    [-1, 1].forEach((side) => {
      addBox(data, [side * bodyWidth * 0.32, lightY, lightZ], [headlightWidth + 0.14, headlightHeight + 0.07, 0.08], [0.35, 0.38, 0.42], M.CHROME);
      let start = data.positions.length / 3;
      if (headlightStyle === 2) addCylinderZ(data, [side * bodyWidth * 0.32, lightY, lightZ + 0.05], headlightHeight * 0.65, 0.04, 12, [1, 0.95, 0.75], M.EMISSIVE);
      else addBox(data, [side * bodyWidth * 0.32, lightY, lightZ + 0.05], [headlightWidth, headlightHeight, 0.04], [1, 0.95, 0.75], M.EMISSIVE);
      lightRanges.push({ start, end: data.positions.length / 3, type: 'headlight', color: [1, 0.95, 0.75], offColor: [0.04, 0.04, 0.035] });
      start = data.positions.length / 3;
      if (taillightStyle === 2) addCylinderZ(data, [side * bodyWidth * 0.32, lightY, -lightZ], taillightHeight * 0.55, 0.06, 12, [0.9, 0.05, 0.05], M.EMISSIVE);
      else addBox(data, [side * bodyWidth * 0.32, lightY, -lightZ], [taillightWidth, taillightHeight, 0.08], [0.9, 0.05, 0.05], M.EMISSIVE);
      lightRanges.push({ start, end: data.positions.length / 3, type: 'brake', color: [1, 0.025, 0.02], offColor: [0.18, 0.01, 0.01] });
      start = data.positions.length / 3;
      addBox(data, [side * bodyWidth * 0.18, lightY - 0.12, -lightZ - 0.01], [0.16, 0.1, 0.04], [0.9, 0.9, 0.8], M.EMISSIVE);
      lightRanges.push({ start, end: data.positions.length / 3, type: 'reverse', color: [0.9, 0.9, 0.8], offColor: [0.04, 0.04, 0.035] });
      start = data.positions.length / 3;
      addBox(data, [side * bodyWidth * 0.48, lightY, lightZ + 0.02], [0.12, 0.1, 0.04], [1, 0.35, 0.02], M.EMISSIVE);
      lightRanges.push({ start, end: data.positions.length / 3, type: 'indicator', side, color: [1, 0.35, 0.02], offColor: [0.08, 0.025, 0.005] });
      addBox(data, [side * bodyWidth * 0.58, cabinY - 0.05, cabinOffset + bodyLength * 0.18], [0.22, 0.16, 0.28], body, material);
      addBox(data, [side * bodyWidth * 0.59, cabinY - 0.05, cabinOffset + bodyLength * 0.18 + 0.15], [0.16, 0.1, 0.03], glass, M.GLASS);
      addBox(data, [side * bodyWidth * 0.51, bodyY + 0.02, -bodyLength * 0.05], [0.06, 0.06, 0.22], rimColor, M.CHROME);
      addCylinderZ(data, [side * bodyWidth * 0.25, 0.22, -bodyLength * 0.52], 0.08, 0.22, 10, rimColor, M.CHROME);
    });

    addBox(data, [0, bodyY - 0.18, bodyLength * 0.48], [bodyWidth * 0.96, 0.22, 0.18], dark, M.CARBON);
    addBox(data, [0, bodyY - 0.18, -bodyLength * 0.48], [bodyWidth * 0.96, 0.22, 0.18], dark, M.CARBON);
    addBox(data, [0, bodyY + 0.02, bodyLength * 0.51], [bodyWidth * 0.42, 0.22, 0.08], dark, M.CARBON);
    const grilleCount = [3, 5, 7, 2][grilleStyle] || 5;
    if (grilleStyle === 3) addBox(data, [0, bodyY + 0.02, bodyLength * 0.555], [bodyWidth * 0.42, 0.2, 0.03], dark, M.CARBON);
    for (let slat = 0; slat < grilleCount; slat += 1) {
      const offset = slat - (grilleCount - 1) / 2;
      addBox(data, [offset * bodyWidth * 0.07, bodyY + 0.02, bodyLength * 0.56], [0.035, 0.16, 0.04], rimColor, M.CHROME);
    }
    addBox(data, [0, bodyY + 0.02, bodyLength * 0.58], [bodyWidth * 0.34, 0.12, 0.04], rimColor, M.CHROME);
    addBox(data, [0, 0.015, 0], [bodyWidth * 1.35, 0.025, bodyLength * 1.2], [0.005, 0.006, 0.008], M.CARBON);
    addNumberPlate(data, car, bodyWidth, bodyY, bodyLength);

    if (model.roofScoop) addBox(data, [0, cabinY + cabinHeight / 2 + 0.18, cabinOffset - bodyLength * 0.1], [bodyWidth * 0.35, 0.18, bodyLength * 0.18], carbon, M.CARBON);
    if (model.widebody) {
      addBox(data, [-bodyWidth * 0.52, bodyY - 0.1, 0], [0.18, 0.25, bodyLength * 0.75], carbon, M.CARBON);
      addBox(data, [bodyWidth * 0.52, bodyY - 0.1, 0], [0.18, 0.25, bodyLength * 0.75], carbon, M.CARBON);
    }
    if (model.fins) {
      addBox(data, [-bodyWidth * 0.35, bodyY + bodyHeight / 2 + 0.25, -bodyLength * 0.42], [0.08, 0.5, 0.3], body, material);
      addBox(data, [bodyWidth * 0.35, bodyY + bodyHeight / 2 + 0.25, -bodyLength * 0.42], [0.08, 0.5, 0.3], body, material);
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
    const exhaustPulse = Math.min(1.5, (Number.isFinite(state.exhaustPulse) ? state.exhaustPulse : 0) * (1 + (settings.exhaust || 0) * 0.25));
    if (exhaustPulse > 0.05) {
      [-1, 1].forEach((side) => {
        const exhaustLength = 0.12 + exhaustPulse * 0.35;
        addBox(data, [side * bodyWidth * 0.25, 0.22, -bodyLength * 0.54 - exhaustLength / 2], [0.12, 0.12, exhaustLength], [0.95, 0.3 + exhaustPulse * 0.4, 0.04], M.EMISSIVE);
      });
    }
    if (settings.exhaust > 0) {
      [-1, 1].forEach((side) => addCylinderZ(data, [side * bodyWidth * 0.25, 0.22, -bodyLength * 0.55], 0.09 + settings.exhaust * 0.015, 0.28, 10, rimColor, M.CHROME));
    }
    return { wheelRanges, lightRanges, steeringRanges };
  }

  function build(car, customization, state, logic) {
    const data = emptyData();
    const currentState = state || {};
    if (car.type === 'jet') {
      const settings = customization || logic.createCustomization();
      const body = logic.hexToRgb(settings.paint, car.color).map((channel) => Math.min(1, channel * 1.08));
      buildJet(data, car, body, settings, currentState);
    } else {
      const ranges = buildCar(data, car, customization, currentState, logic);
      animateCar(data, currentState, ranges);
    }
    return data;
  }

  return { build };
});
