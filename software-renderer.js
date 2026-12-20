(() => {
  const Geometry = typeof require === 'function' ? require('./geometry.js') : globalThis.Geometry;
  const Materials = typeof require === 'function' ? require('./materials.js') : globalThis.GameMaterials;
  const VehicleMesh = typeof require === 'function' ? require('./vehicle-mesh.js') : globalThis.VehicleMesh;
  const RoadMesh = typeof require === 'function' ? require('./road-mesh.js') : globalThis.RoadMesh;
  const Lighting = typeof require === 'function' ? require('./lighting.js') : globalThis.GameLighting;
  const Config = typeof require === 'function' ? require('./config.js') : globalThis.GameConfig;
  if (!Geometry || !Materials || !VehicleMesh || !RoadMesh || !Lighting || !Config) throw new Error('Software renderer dependencies failed to load');
  const M = Materials.MATERIALS;

  function create(canvas, logic) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const normalize = Geometry.normalize;
    const cross = Geometry.cross;

    function dot(a, b) {
      return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    }

    function clamp(value, min = 0, max = 1) {
      return Math.min(max, Math.max(min, value));
    }

    function mix(a, b, amount) {
      return a + (b - a) * amount;
    }

    function smoothstep(edge0, edge1, value) {
      const t = clamp((value - edge0) / (edge1 - edge0));
      return t * t * (3 - 2 * t);
    }

    function perspective(fov, aspect, near, far) {
      const f = 1 / Math.tan(fov / 2);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) / (near - far), -1,
        0, 0, (2 * far * near) / (near - far), 0
      ]);
    }

    function lookAt(eye, target, up) {
      const z = normalize([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
      const x = normalize(cross(up, z));
      const y = cross(z, x);
      return new Float32Array([
        x[0], y[0], z[0], 0,
        x[1], y[1], z[1], 0,
        x[2], y[2], z[2], 0,
        -dot(x, eye), -dot(y, eye), -dot(z, eye), 1
      ]);
    }

    function identityMatrix() {
      return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
      ]);
    }

    function carModel(x, y, z, angle) {
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      return new Float32Array([
        cosine, 0, -sine, 0,
        0, 1, 0, 0,
        sine, 0, cosine, 0,
        x, y, z, 1
      ]);
    }

    function transform(matrix, vector) {
      return [
        matrix[0] * vector[0] + matrix[4] * vector[1] + matrix[8] * vector[2] + matrix[12] * vector[3],
        matrix[1] * vector[0] + matrix[5] * vector[1] + matrix[9] * vector[2] + matrix[13] * vector[3],
        matrix[2] * vector[0] + matrix[6] * vector[1] + matrix[10] * vector[2] + matrix[14] * vector[3],
        matrix[3] * vector[0] + matrix[7] * vector[1] + matrix[11] * vector[2] + matrix[15] * vector[3]
      ];
    }

    function transformNormal(matrix, normal) {
      return normalize([
        matrix[0] * normal[0] + matrix[4] * normal[1] + matrix[8] * normal[2],
        matrix[1] * normal[0] + matrix[5] * normal[1] + matrix[9] * normal[2],
        matrix[2] * normal[0] + matrix[6] * normal[1] + matrix[10] * normal[2]
      ]);
    }

    function hash2(x, y) {
      const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
      return value - Math.floor(value);
    }

    function noise2(x, y) {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      let fx = x - ix;
      let fy = y - iy;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const a = hash2(ix, iy);
      const b = hash2(ix + 1, iy);
      const c = hash2(ix, iy + 1);
      const d = hash2(ix + 1, iy + 1);
      return mix(mix(a, b, fx), mix(c, d, fx), fy);
    }

    function buildShadowMesh(car) {
      const data = Geometry.emptyData();
      const segments = 20;
      const radiusX = car.width * 1.5;
      const radiusZ = car.length * 0.65;
      for (let index = 0; index < segments; index += 1) {
        const angle0 = (index / segments) * Math.PI * 2;
        const angle1 = ((index + 1) / segments) * Math.PI * 2;
        Geometry.addTriangle(
          data,
          [0, 0.055, 0],
          [Math.cos(angle0) * radiusX, 0.055, Math.sin(angle0) * radiusZ],
          [Math.cos(angle1) * radiusX, 0.055, Math.sin(angle1) * radiusZ],
          [0.01, 0.015, 0.02],
          M.SHADOW
        );
      }
      return data;
    }

    function shade(baseColor, normal, depth, material, worldPosition, localPosition, lighting, eye, vehicle) {
      const matId = Math.round(material || 0);
      if (matId === M.SHADOW) {
        const size = lighting.shadowSize || [1, 1];
        const distance = Math.hypot(localPosition[0] / size[0], localPosition[2] / size[1]);
        const alpha = 0.32 * (1 - smoothstep(0.15, 1, distance));
        return alpha > 0.01 ? `rgba(3, 6, 10, ${alpha})` : null;
      }
      let base = baseColor.slice();
      let roughness = 0.7;
      let metallic = 0;
      let reflectivity = 0.08;
      let emissive = 0;
      const texturePosition = vehicle ? [localPosition[0], localPosition[1]] : [worldPosition[0], worldPosition[2]];
      const grain = noise2(texturePosition[0] * 3.7, texturePosition[1] * 3.7) * 0.65 + noise2(texturePosition[0] * 17.3, texturePosition[1] * 17.3) * 0.35;
      switch (matId) {
        case M.PAINT_METALLIC: {
          const flake = noise2(localPosition[0] * 38 + localPosition[2] * 13.1, localPosition[1] * 38 + localPosition[2] * 7.7);
          base = base.map((channel) => channel * (0.96 + flake * 0.08));
          roughness = 0.22;
          metallic = 0.75;
          reflectivity = 0.65;
          break;
        }
        case M.PAINT_MATTE:
          base = base.map((channel) => channel * (0.94 + grain * 0.1));
          roughness = 0.88;
          metallic = 0.05;
          reflectivity = 0.12;
          break;
        case M.GLASS:
          base = base.map((channel, index) => mix(channel, lighting.reflection[index], 0.18));
          roughness = 0.08;
          metallic = 0.1;
          reflectivity = 0.9;
          break;
        case M.RUBBER:
          base = base.map((channel) => channel * (0.75 + grain * 0.25));
          roughness = 0.95;
          reflectivity = 0.02;
          break;
        case M.CHROME:
          roughness = 0.06;
          metallic = 1;
          reflectivity = 1;
          break;
        case M.ALUMINIUM:
          roughness = 0.28;
          metallic = 0.85;
          reflectivity = 0.75;
          break;
        case M.CARBON: {
          const weave = Math.sin((localPosition[0] + localPosition[2]) * 55) * Math.sin((localPosition[0] - localPosition[2]) * 55);
          base = base.map((channel) => channel * (0.75 + weave * 0.25));
          roughness = 0.38;
          metallic = 0.25;
          reflectivity = 0.35;
          break;
        }
        case M.ASPHALT: {
          const coarse = noise2(worldPosition[0] * 0.7, worldPosition[2] * 0.7);
          const fine = noise2(worldPosition[0] * 18, worldPosition[2] * 18);
          const crack = 1 - smoothstep(0, 0.025, Math.abs(noise2(worldPosition[0] * 1.3, worldPosition[2] * 1.3) - 0.5));
          base = base.map((channel) => channel * (0.65 + coarse * 0.25 + fine * 0.1));
          base = base.map((channel) => mix(channel, 0.035, crack * 0.25));
          roughness = 0.88;
          reflectivity = 0.14;
          break;
        }
        case M.CONCRETE:
        case M.SIDEWALK:
          base = base.map((channel) => channel * (0.82 + grain * 0.18));
          roughness = 0.85;
          reflectivity = 0.1;
          break;
        case M.BUILDING: {
          const facade = noise2(worldPosition[1] * 1.7, (worldPosition[0] + worldPosition[2]) * 0.16);
          base = base.map((channel) => channel * (0.82 + facade * 0.18));
          roughness = 0.72;
          reflectivity = 0.12;
          break;
        }
        case M.WINDOW:
          base = base.map((channel, index) => mix(channel, lighting.reflection[index], 0.25));
          roughness = 0.12;
          metallic = 0.35;
          reflectivity = 0.85;
          emissive = lighting.night * 0.22;
          break;
        case M.VEGETATION:
          base = base.map((channel) => channel * (0.78 + grain * 0.22));
          roughness = 0.9;
          reflectivity = 0.04;
          break;
        case M.EMISSIVE:
          roughness = 0.3;
          reflectivity = 0.2;
          emissive = 1.1;
          break;
        case M.RAIN_DROP:
        case M.RAIN_SPLASH:
          base = base.map((channel, index) => mix(channel, [0.35, 0.55, 0.75][index], 0.25));
          roughness = 0.15;
          reflectivity = 0.75;
          emissive = 0.08;
          break;
        case M.ROAD_PAINT:
          roughness = 0.55;
          reflectivity = 0.2;
          break;
        case M.METAL:
          roughness = 0.3;
          metallic = 0.8;
          reflectivity = 0.7;
          break;
        case M.GROUND:
          base = base.map((channel) => channel * (0.82 + grain * 0.18));
          roughness = 0.95;
          reflectivity = 0.06;
          break;
        case M.WOOD: {
          const woodGrain = noise2(worldPosition[0] * 2 + worldPosition[2] * 0.3, worldPosition[1] * 8);
          base = base.map((channel) => channel * (0.78 + woodGrain * 0.22));
          roughness = 0.8;
          reflectivity = 0.08;
          break;
        }
        case M.WATER:
          roughness = 0.06;
          metallic = 0.1;
          reflectivity = 1;
          break;
        case M.CLOTH:
          base = base.map((channel) => channel * (0.88 + grain * 0.12));
          roughness = 0.9;
          reflectivity = 0.04;
          break;
        case M.PAINT_GLOSS:
          roughness = 0.1;
          metallic = 0.9;
          reflectivity = 0.95;
          break;
        case M.PAINT_PEARL: {
          const pearl = noise2(localPosition[0] * 9 + localPosition[2] * 4, localPosition[1] * 9);
          base = base.map((channel, index) => mix(channel, lighting.reflection[index], pearl * 0.18));
          roughness = 0.16;
          metallic = 0.65;
          reflectivity = 0.85;
          break;
        }
        default:
          base = base.map((channel) => channel * (0.9 + grain * 0.1));
          roughness = 0.65;
          reflectivity = 0.06;
      }
      const wetRoad = matId === M.ASPHALT || matId === M.WATER ? lighting.wetness : 0;
      base = base.map((channel) => channel * (1 - wetRoad * 0.25));
      roughness = mix(roughness, 0.12, wetRoad);
      reflectivity = mix(reflectivity, 0.8, wetRoad);
      let facingNormal = normal.slice();
      const viewDirection = normalize(eye.map((channel, index) => channel - worldPosition[index]));
      if (dot(facingNormal, viewDirection) < 0) facingNormal = facingNormal.map((channel) => -channel);
      const lightDirection = lighting.direction;
      const diffuse = Math.max(0, dot(facingNormal, lightDirection));
      const bounce = Math.max(0, dot(facingNormal, lightDirection.map((channel) => -channel))) * 0.12;
      let ao = mix(0.55, 1, clamp(facingNormal[1] * 0.5 + 0.5));
      if (lighting.ao && !vehicle) ao *= mix(0.72, 1, clamp(worldPosition[1] / 3));
      const ambient = lighting.ambient.map((channel) => channel * (0.45 + 0.55 * facingNormal[1]) * ao);
      const color = base.map((channel, index) => channel * (ambient[index] + lighting.light[index] * (diffuse * 0.85 + bounce)));
      const shininess = mix(8, 128, 1 - roughness);
      const halfDirection = normalize(lightDirection.map((channel, index) => channel + viewDirection[index]));
      const specular = Math.pow(Math.max(0, dot(facingNormal, halfDirection)), shininess);
      const specularStrength = mix(0.04, 0.9, metallic) + reflectivity * 0.25;
      for (let index = 0; index < 3; index += 1) color[index] += lighting.light[index] * specular * specularStrength;
      const fresnel = Math.pow(1 - Math.max(0, dot(facingNormal, viewDirection)), 3);
      const incomingDirection = viewDirection.map((channel) => -channel);
      const incomingDot = dot(incomingDirection, facingNormal);
      const reflected = incomingDirection.map((channel, index) => channel - 2 * incomingDot * facingNormal[index]);
      const skyMix = clamp(reflected[1] * 0.5 + 0.5);
      const reflection = lighting.fog.map((channel, index) => mix(channel, lighting.reflection[index], skyMix));
      const sunGlint = Math.pow(Math.max(0, dot(reflected, lightDirection)), 64) * metallic;
      const reflectionAmount = lighting.reflections === false ? 0 : clamp(fresnel * reflectivity, 0, 0.75);
      for (let index = 0; index < 3; index += 1) {
        color[index] = mix(color[index], reflection[index] + sunGlint * lighting.light[index], reflectionAmount);
        color[index] += base[index] * emissive * (0.35 + lighting.night * 0.65);
      }
      if (lighting.headlightOn && !vehicle) {
        const toLight = worldPosition.map((channel, index) => channel - lighting.headlightPosition[index]);
        const lightDistance = Math.hypot(...toLight);
        const directionToSurface = toLight.map((channel) => channel / Math.max(lightDistance, 0.001));
        const cone = Math.max(0, dot(directionToSurface, normalize(lighting.headlightDirection)));
        const attenuation = cone * cone / (1 + lightDistance * lightDistance * 0.08);
        for (let index = 0; index < 3; index += 1) color[index] += base[index] * [1, 0.9, 0.65][index] * attenuation * 1.5;
      }
      let fogFactor = clamp((depth - 90) / 260, 0, 0.85);
      fogFactor = Math.max(fogFactor, lighting.fogAmount * clamp((depth - 25) / 170, 0, 0.8));
      fogFactor = Math.max(fogFactor, lighting.wetness * clamp((depth - 35) / 180, 0, 0.55));
      for (let index = 0; index < 3; index += 1) {
        color[index] = mix(color[index], lighting.fog[index], fogFactor);
        color[index] = Lighting.toneMap(color[index] * lighting.exposure);
      }
      const channels = color.map((channel) => Math.round(clamp(channel) * 255));
      return `rgb(${channels[0]}, ${channels[1]}, ${channels[2]})`;
    }

    function collectTriangles(data, model, view, projection, triangles, lighting, eye, vehicle = false) {
      for (let offset = 0; offset < data.positions.length; offset += 9) {
        const points = [];
        const worldCenter = [0, 0, 0];
        const localCenter = [0, 0, 0];
        let depth = 0;
        let skipped = false;
        for (let vertex = 0; vertex < 3; vertex += 1) {
          const index = offset + vertex * 3;
          const local = [data.positions[index], data.positions[index + 1], data.positions[index + 2], 1];
          for (let axis = 0; axis < 3; axis += 1) localCenter[axis] += local[axis] / 3;
          const world = transform(model, local);
          for (let axis = 0; axis < 3; axis += 1) worldCenter[axis] += world[axis] / 3;
          const viewPoint = transform(view, world);
          if (viewPoint[2] > -0.1) {
            skipped = true;
            break;
          }
          const clip = transform(projection, viewPoint);
          if (clip[3] <= 0) {
            skipped = true;
            break;
          }
          const ndcX = clip[0] / clip[3];
          const ndcY = clip[1] / clip[3];
          points.push([
            (ndcX + 1) * 0.5 * canvas.width,
            (1 - ndcY) * 0.5 * canvas.height
          ]);
          depth += -viewPoint[2] / 3;
        }
        if (skipped) continue;
        const normal = transformNormal(model, [data.normals[offset], data.normals[offset + 1], data.normals[offset + 2]]);
        const material = data.materials ? data.materials[offset / 3] : 0;
        const color = shade(
          [data.colors[offset], data.colors[offset + 1], data.colors[offset + 2]],
          normal,
          depth,
          material,
          worldCenter,
          localCenter,
          lighting,
          eye,
          vehicle
        );
        if (color) triangles.push({ points, depth, color });
      }
    }

    const identity = identityMatrix();
    let cachedCarKey = null;
    let cachedCarData = null;
    let cachedShadowData = null;

    function render(state, input, cameraMode, now) {
      const timestamp = Number.isFinite(now) ? now : 0;
      const car = logic.getCar(state.carId);
      const customization = state.customization || logic.createCustomization();
      const carKey = `${car.id}:${JSON.stringify(customization)}:${state.landingGear ? 1 : 0}`;
      if (cachedCarKey !== carKey) {
        cachedShadowData = buildShadowMesh(car);
        cachedCarKey = carKey;
      }
      cachedCarData = VehicleMesh.build(car, customization, state, logic);
      const cityEngine = window.CityEngine;
      const cityCamera = state.city && cityEngine ? cityEngine.getCamera(state, cameraMode, timestamp) : null;
      const carX = cityCamera ? cityCamera.carX : (state.mode === 'free-roam' ? 0 : -logic.curveAt(state.progress)) - state.lateral;
      const carZ = cityCamera ? cityCamera.carZ : state.progress;
      const altitude = state.altitude || 0;
      const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const flightAngle = car.type === 'jet' && state.flying && Number.isFinite(state.flightHeading) ? state.flightHeading : null;
      const angle = cityCamera ? cityCamera.angle : flightAngle !== null ? flightAngle : -steer * 0.12 - state.lateralVelocity * 0.025;
      let eye = cityCamera ? cityCamera.eye : null;
      let target = cityCamera ? cityCamera.target : null;
      if (!cityCamera) {
        if (cameraMode === 1) {
          eye = [carX, 1.25, carZ + 1.2];
          target = [carX, 1, carZ + 18];
        } else if (cameraMode === 2) {
          const orbit = Math.sin(timestamp * 0.0003) * 4;
          eye = [carX + 7 + orbit, 4.2, carZ - 5];
          target = [carX, 0.8, carZ + 2];
        } else if (cameraMode === 4) {
          const forwardX = Math.sin(angle);
          const forwardZ = Math.cos(angle);
          eye = [carX + forwardX * 0.35, 1.25 + altitude, carZ + forwardZ * 0.35];
          target = [carX + forwardX * 18, 1.1 + altitude, carZ + forwardZ * 18];
        } else if (cameraMode === 3) {
          const photo = state.photo || {};
          const zoom = photo.zoom || 1;
          const orbit = (photo.orbit || 0) + timestamp * 0.0002;
          eye = [carX + Math.sin(orbit) * 8 * zoom, 3.2, carZ + Math.cos(orbit) * 8 * zoom];
          target = [carX, 0.8, carZ];
        } else {
          eye = [carX, 3.4, carZ - 8];
          target = [carX, 1, carZ + 10];
        }
      }
      if (altitude) {
        if (car.type === 'jet' && cameraMode === 0) {
          const forwardX = target[0] - eye[0];
          const forwardZ = target[2] - eye[2];
          const forwardLength = Math.hypot(forwardX, forwardZ) || 1;
          const distance = 8 + Math.min(altitude, 64);
          eye = [carX - (forwardX / forwardLength) * distance, altitude + 3.4, carZ - (forwardZ / forwardLength) * distance];
          target = [carX + (forwardX / forwardLength) * 10, 1 + altitude * 0.5, carZ + (forwardZ / forwardLength) * 10];
        } else {
          eye[1] += altitude;
          target[1] += altitude;
        }
      }
      const view = lookAt(eye, target, [0, 1, 0]);
      const fov = cityCamera ? cityCamera.fov : cameraMode === 4 ? Math.PI / 2.5 : cameraMode === 3 ? ((state.photo && state.photo.fov ? state.photo.fov : 60) * Math.PI / 180) : Math.PI / 3;
      const projection = perspective(fov, canvas.width / canvas.height, 0.1, 350);
      const lighting = Lighting.getLighting(state);
      const quality = Config.getQualityPreset(state.quality);
      lighting.reflections = quality.reflections;
      lighting.ao = quality.ao;
      const forwardX = Math.sin(angle);
      const forwardZ = Math.cos(angle);
      lighting.headlightPosition = [carX + forwardX * 2, altitude + 0.7, carZ + forwardZ * 2];
      lighting.headlightDirection = [forwardX, -0.08, forwardZ];
      lighting.headlightOn = state.headlights !== false;
      lighting.shadowSize = [car.width * 1.5, car.length * 0.65];
      const triangles = [];
      collectTriangles(cityCamera ? cityEngine.buildWorldMesh(state, timestamp / 1000) : RoadMesh.build(state, logic, timestamp / 1000), identity, view, projection, triangles, lighting, eye);
      if (quality.contactShadows) collectTriangles(cachedShadowData, carModel(carX, 0, carZ, angle), view, projection, triangles, lighting, eye, true);
      collectTriangles(cachedCarData, carModel(carX, altitude, carZ, angle), view, projection, triangles, lighting, eye, true);
      const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
      const sky = lighting.sky.map((channel) => Math.round(clamp(channel) * 255));
      const fog = lighting.fog.map((channel) => Math.round(clamp(channel) * 255));
      gradient.addColorStop(0, `rgb(${sky[0]}, ${sky[1]}, ${sky[2]})`);
      gradient.addColorStop(1, `rgb(${fog[0]}, ${fog[1]}, ${fog[2]})`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      triangles.sort((a, b) => b.depth - a.depth);
      triangles.forEach((triangle) => {
        ctx.beginPath();
        ctx.moveTo(triangle.points[0][0], triangle.points[0][1]);
        ctx.lineTo(triangle.points[1][0], triangle.points[1][1]);
        ctx.lineTo(triangle.points[2][0], triangle.points[2][1]);
        ctx.closePath();
        ctx.fillStyle = triangle.color;
        ctx.fill();
        ctx.strokeStyle = triangle.color;
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    }

    return { render };
  }

  window.EngineSoftwareRenderer = { create };
})();
