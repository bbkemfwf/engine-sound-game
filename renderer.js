(() => {
  function create(canvas, logic) {
    const gl = canvas.getContext('webgl', { antialias: true }) || canvas.getContext('experimental-webgl');
    if (!gl) return null;

    const vertexSource = `
      attribute vec3 aPosition;
      attribute vec3 aNormal;
      attribute vec3 aColor;
      uniform mat4 uProjection;
      uniform mat4 uView;
      uniform mat4 uModel;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vWorldPosition;
      varying float vDepth;
      void main() {
        vec4 worldPosition = uModel * vec4(aPosition, 1.0);
        vec4 viewPosition = uView * worldPosition;
        gl_Position = uProjection * viewPosition;
        vColor = aColor;
        vNormal = normalize((uModel * vec4(aNormal, 0.0)).xyz);
        vWorldPosition = worldPosition.xyz;
        vDepth = -viewPosition.z;
      }
    `;
    const fragmentSource = `
      precision highp float;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vWorldPosition;
      varying float vDepth;
      uniform vec3 uLightDirection;
      uniform vec3 uLightColor;
      uniform vec3 uAmbientColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform vec3 uCameraPosition;
      uniform float uWetness;
      uniform float uVehicle;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec3 normal = normalize(vNormal);
        vec3 viewDirection = normalize(uCameraPosition - vWorldPosition);
        if (dot(normal, viewDirection) < 0.0) normal = -normal;
        vec3 lightDirection = normalize(uLightDirection);
        float diffuse = max(dot(normal, lightDirection), 0.0);
        float bounce = max(dot(normal, -lightDirection), 0.0) * 0.12;
        float grain = noise(vWorldPosition.xz * 1.7) * 0.65 + noise(vWorldPosition.xz * 7.3) * 0.35;
        vec3 base = vColor * (0.92 + grain * 0.16);
        float luminance = dot(base, vec3(0.299, 0.587, 0.114));
        float horizontal = clamp(normal.y, 0.0, 1.0);
        float paint = uVehicle * smoothstep(0.16, 0.62, luminance);
        float wetRoad = (1.0 - uVehicle) * horizontal * uWetness;
        float shininess = mix(18.0, 96.0, paint) + wetRoad * 72.0;
        vec3 halfDirection = normalize(lightDirection + viewDirection);
        float specular = pow(max(dot(normal, halfDirection), 0.0), shininess);
        float specularStrength = uVehicle * (0.16 + paint * 0.62) + wetRoad * 0.42 + (1.0 - uVehicle) * (1.0 - horizontal) * 0.1;
        vec3 ambient = uAmbientColor * (0.55 + 0.45 * normal.y);
        vec3 color = base * (ambient + uLightColor * (diffuse * 0.85 + bounce));
        color += uLightColor * specular * specularStrength;
        float fresnel = pow(1.0 - max(dot(normal, viewDirection), 0.0), 3.0);
        float reflectivity = uVehicle * (0.1 + paint * 0.28) + wetRoad * 0.34 + (1.0 - uVehicle) * (1.0 - horizontal) * 0.08;
        vec3 reflection = uSkyColor * (0.65 + 0.35 * horizontal);
        color = mix(color, reflection, clamp(fresnel * reflectivity, 0.0, 0.55));
        float fogFactor = clamp((vDepth - 90.0) / 260.0, 0.0, 0.85);
        fogFactor = max(fogFactor, uWetness * clamp((vDepth - 35.0) / 180.0, 0.0, 0.55));
        color = mix(color, uFogColor, fogFactor);
        color = color / (color + vec3(0.85));
        color = pow(max(color, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(color, 1.0);
      }
    `;

    function compileShader(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed');
      }
      return shader;
    }

    const program = gl.createProgram();
    gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'Shader linking failed');
    }
    gl.useProgram(program);

    const attributes = {
      position: gl.getAttribLocation(program, 'aPosition'),
      normal: gl.getAttribLocation(program, 'aNormal'),
      color: gl.getAttribLocation(program, 'aColor')
    };
    const uniforms = {
      projection: gl.getUniformLocation(program, 'uProjection'),
      view: gl.getUniformLocation(program, 'uView'),
      model: gl.getUniformLocation(program, 'uModel'),
      light: gl.getUniformLocation(program, 'uLightDirection'),
      lightColor: gl.getUniformLocation(program, 'uLightColor'),
      ambientColor: gl.getUniformLocation(program, 'uAmbientColor'),
      skyColor: gl.getUniformLocation(program, 'uSkyColor'),
      fogColor: gl.getUniformLocation(program, 'uFogColor'),
      cameraPosition: gl.getUniformLocation(program, 'uCameraPosition'),
      wetness: gl.getUniformLocation(program, 'uWetness'),
      vehicle: gl.getUniformLocation(program, 'uVehicle')
    };

    function createMesh() {
      return {
        position: gl.createBuffer(),
        normal: gl.createBuffer(),
        color: gl.createBuffer(),
        count: 0
      };
    }

    function updateMesh(mesh, data) {
      const positions = new Float32Array(data.positions);
      const normals = new Float32Array(data.normals);
      const colors = new Float32Array(data.colors);
      mesh.count = positions.length / 3;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.position);
      gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normal);
      gl.bufferData(gl.ARRAY_BUFFER, normals, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.color);
      gl.bufferData(gl.ARRAY_BUFFER, colors, gl.DYNAMIC_DRAW);
    }

    function drawMesh(mesh) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.position);
      gl.enableVertexAttribArray(attributes.position);
      gl.vertexAttribPointer(attributes.position, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normal);
      gl.enableVertexAttribArray(attributes.normal);
      gl.vertexAttribPointer(attributes.normal, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.color);
      gl.enableVertexAttribArray(attributes.color);
      gl.vertexAttribPointer(attributes.color, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    function normalize(vector) {
      const length = Math.hypot(vector[0], vector[1], vector[2]) || 1;
      return [vector[0] / length, vector[1] / length, vector[2] / length];
    }

    function cross(a, b) {
      return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
      ];
    }

    function dot(a, b) {
      return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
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

    function emptyData() {
      return { positions: [], normals: [], colors: [] };
    }

    function pushVertex(data, point, normal, color) {
      data.positions.push(point[0], point[1], point[2]);
      data.normals.push(normal[0], normal[1], normal[2]);
      data.colors.push(color[0], color[1], color[2]);
    }

    function addTriangle(data, a, b, c, color) {
      const normal = normalize(cross(
        [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
      ));
      pushVertex(data, a, normal, color);
      pushVertex(data, b, normal, color);
      pushVertex(data, c, normal, color);
    }

    function addQuad(data, a, b, c, d, color) {
      addTriangle(data, a, b, c, color);
      addTriangle(data, a, c, d, color);
    }

    function addBox(data, center, size, color) {
      const x = center[0];
      const y = center[1];
      const z = center[2];
      const width = size[0];
      const height = size[1];
      const depth = size[2];
      const x0 = x - width / 2;
      const x1 = x + width / 2;
      const y0 = y - height / 2;
      const y1 = y + height / 2;
      const z0 = z - depth / 2;
      const z1 = z + depth / 2;
      const faces = [
        [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
        [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
        [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]],
        [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
        [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]],
        [[x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [x1, y0, z0]]
      ];
      faces.forEach((face) => addQuad(data, face[0], face[1], face[2], face[3], color));
    }

    function addCylinder(data, center, radius, length, segments, color) {
      const x = center[0];
      const y = center[1];
      const z = center[2];
      const x0 = x - length / 2;
      const x1 = x + length / 2;
      for (let index = 0; index < segments; index += 1) {
        const angle0 = (index / segments) * Math.PI * 2;
        const angle1 = ((index + 1) / segments) * Math.PI * 2;
        const y0 = y + Math.sin(angle0) * radius;
        const z0 = z + Math.cos(angle0) * radius;
        const y1 = y + Math.sin(angle1) * radius;
        const z1 = z + Math.cos(angle1) * radius;
        addQuad(data, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], color);
        addTriangle(data, [x0, y, z], [x0, y0, z0], [x0, y1, z1], color);
        addTriangle(data, [x1, y, z], [x1, y1, z1], [x1, y0, z0], color);
      }
    }

    function buildShadowMesh(car) {
      const data = emptyData();
      const segments = 20;
      const radiusX = car.width * 1.5;
      const radiusZ = car.length * 0.65;
      for (let index = 0; index < segments; index += 1) {
        const angle0 = (index / segments) * Math.PI * 2;
        const angle1 = ((index + 1) / segments) * Math.PI * 2;
        addTriangle(
          data,
          [0, 0.055, 0],
          [Math.cos(angle0) * radiusX, 0.055, Math.sin(angle0) * radiusZ],
          [Math.cos(angle1) * radiusX, 0.055, Math.sin(angle1) * radiusZ],
          [0.01, 0.015, 0.02]
        );
      }
      return data;
    }

    function buildWorldMesh(state) {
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
        city ? [0.12, 0.12, 0.14] : [0.025, 0.1, 0.06]
      );
      const halfRoad = logic.ROAD_HALF_WIDTH;
      const railHeight = city ? 0.08 : 0.55;
      const railColor = city ? [0.35, 0.35, 0.38] : [0.32, 0.36, 0.42];
      for (let distance = progress - 80; distance < progress + 200; distance += 4) {
        const nextDistance = distance + 4;
        const x0 = city ? 0 : -logic.curveAt(distance);
        const x1 = city ? 0 : -logic.curveAt(nextDistance);
        const shade = Math.floor(distance / 4) % 2 === 0 ? [0.16, 0.18, 0.22] : [0.14, 0.16, 0.2];
        addQuad(
          data,
          [x0 - halfRoad, 0, distance],
          [x0 + halfRoad, 0, distance],
          [x1 + halfRoad, 0, nextDistance],
          [x1 - halfRoad, 0, nextDistance],
          shade
        );
        addQuad(
          data,
          [x0 - halfRoad, 0.02, distance],
          [x0 - halfRoad + 0.18, 0.02, distance],
          [x1 - halfRoad + 0.18, 0.02, nextDistance],
          [x1 - halfRoad, 0.02, nextDistance],
          [0.85, 0.88, 0.92]
        );
        addQuad(
          data,
          [x0 + halfRoad - 0.18, 0.02, distance],
          [x0 + halfRoad, 0.02, distance],
          [x1 + halfRoad, 0.02, nextDistance],
          [x1 + halfRoad - 0.18, 0.02, nextDistance],
          [0.85, 0.88, 0.92]
        );
        if (!city && Math.floor(distance / 4) % 2 === 0) {
          addQuad(
            data,
            [x0 - 0.08, 0.03, distance],
            [x0 + 0.08, 0.03, distance],
            [x1 + 0.08, 0.03, nextDistance],
            [x1 - 0.08, 0.03, nextDistance],
            [0.95, 0.75, 0.1]
          );
        }
        addQuad(
          data,
          [x0 - halfRoad, 0, distance],
          [x0 - halfRoad, railHeight, distance],
          [x1 - halfRoad, railHeight, nextDistance],
          [x1 - halfRoad, 0, nextDistance],
          railColor
        );
        addQuad(
          data,
          [x0 + halfRoad, 0, distance],
          [x0 + halfRoad, railHeight, distance],
          [x1 + halfRoad, railHeight, nextDistance],
          [x1 + halfRoad, 0, nextDistance],
          railColor
        );
        const marker = Math.floor(distance / 40);
        if (marker % 2 === 0) {
          if (city) {
            const side = marker % 2 === 0 ? -1 : 1;
            const buildingX = x0 + side * (halfRoad + 4 + (marker % 3) * 2);
            const height = 8 + (marker % 5) * 4;
            addBox(data, [buildingX, height / 2, distance], [6, height, 6], [0.18, 0.2, 0.26]);
            if (marker % 3 === 0) {
              const lightX = x0 + side * (halfRoad + 1);
              addBox(data, [lightX, 2, distance], [0.15, 4, 0.15], [0.5, 0.5, 0.55]);
              addBox(data, [lightX, 4.2, distance], [0.3, 0.3, 0.3], marker % 2 === 0 ? [0.9, 0.1, 0.1] : [0.1, 0.9, 0.3]);
            }
          } else {
            const zone = ((Math.floor(distance / 1000) % 4) + 4) % 4;
            const side = marker % 4 === 0 ? -1 : 1;
            const sceneryX = x0 + side * (halfRoad + 8 + (marker % 5) * 3);
            const height = zone === 0 ? 10 + (marker % 4) * 4 : zone === 1 ? 4 + (marker % 3) * 2 : zone === 2 ? 8 + (marker % 5) * 3 : 6 + (marker % 4) * 2;
            const sceneryWidth = zone === 0 ? 6 : zone === 1 ? 2.5 : 4;
            const sceneryColor = zone === 0 ? [0.18, 0.2, 0.26] : zone === 1 ? [0.08, 0.3, 0.16] : zone === 2 ? [0.32, 0.32, 0.36] : [0.22, 0.22, 0.25];
            addBox(data, [sceneryX, height / 2, distance], [sceneryWidth, height, sceneryWidth], sceneryColor);
          }
        }
      }
      const checkpoint = state.nextCheckpoint;
      if (checkpoint > progress - 40 && checkpoint < progress + 200) {
        const x = city ? 0 : -logic.curveAt(checkpoint);
        const cyan = city ? [0.95, 0.65, 0.1] : [0.05, 0.85, 0.95];
        addBox(data, [x - halfRoad - 0.35, 1.5, checkpoint], [0.5, 3, 0.5], cyan);
        addBox(data, [x + halfRoad + 0.35, 1.5, checkpoint], [0.5, 3, 0.5], cyan);
        addBox(data, [x, 3.1, checkpoint], [halfRoad * 2 + 1.2, 0.35, 0.5], cyan);
      }
      if (state.weather === 'rain') {
        for (let index = 0; index < 60; index += 1) {
          const rainX = Math.sin(index * 12.9898) * 18;
          const rainZ = progress - 20 + (index * 17) % 220;
          const rainY = (index * 1.37 + progress * 0.2) % 10;
          addBox(data, [rainX, rainY, rainZ], [0.025, 0.8, 0.025], [0.35, 0.5, 0.65]);
        }
      }
      return data;
    }

    function buildCarMesh(car, customization, state) {
      const data = emptyData();
      const width = car.width;
      const length = car.length;
      const settings = customization || logic.createCustomization();
      const body = logic.hexToRgb(settings.paint, car.color).map((channel) => Math.min(1, channel * (settings.finish === 'matte' ? 0.72 : 1.08)));
      const dark = [0.03, 0.035, 0.05];
      const glass = [0.04, 0.12, 0.2];
      const rimColor = settings.rims === 'chrome' ? [0.8, 0.8, 0.85] : settings.rims === 'black' ? [0.05, 0.05, 0.06] : [0.35, 0.35, 0.4];
      const wheelSize = settings.rims === 'large' ? 0.75 : 0.65;
      if (car.type === 'jet') {
        const gearRetracted = Boolean(state && state.landingGear === false);
        const gearLift = gearRetracted ? 0.38 : 0;
        addBox(data, [0, 0.8, 0], [0.8, 0.6, length], body);
        addBox(data, [0, 0.8, length * 0.45], [0.5, 0.4, length * 0.25], body);
        addBox(data, [0, 0.75, 0], [width * 3, 0.12, length * 0.22], body);
        addBox(data, [0, 0.9, -length * 0.35], [width * 1.4, 0.12, length * 0.12], body);
        addBox(data, [0, 1.2, length * 0.12], [0.6, 0.35, length * 0.18], glass);
        addBox(data, [0, 1.35, -length * 0.35], [0.12, 0.8, length * 0.12], body);
        addBox(data, [-0.45, 0.65, -length * 0.4], [0.35, 0.35, length * 0.18], dark);
        addBox(data, [0.45, 0.65, -length * 0.4], [0.35, 0.35, length * 0.18], dark);
        addBox(data, [-0.45, 0.45 + gearLift, length * 0.25], [0.12, 0.6, 0.12], dark);
        addBox(data, [0.45, 0.45 + gearLift, length * 0.25], [0.12, 0.6, 0.12], dark);
        addCylinder(data, [-0.45, 0.18 + gearLift, length * 0.25], 0.18, 0.16, 10, dark);
        addCylinder(data, [0.45, 0.18 + gearLift, length * 0.25], 0.18, 0.16, 10, dark);
        addBox(data, [0, 0.45 + gearLift, -length * 0.35], [0.12, 0.6, 0.12], dark);
        addCylinder(data, [0, 0.18 + gearLift, -length * 0.35], 0.16, 0.14, 10, dark);
        return data;
      }
      const model = car.model || {};
      const bodyWidth = model.width || width;
      const bodyLength = model.length || length;
      const bodyHeight = model.bodyHeight || 0.65;
      const rideHeight = model.rideHeight || 0;
      const bodyY = 0.65 + rideHeight;
      const cabinWidth = model.cabinWidth || bodyWidth * 0.78;
      const cabinLength = model.cabinLength || bodyLength * 0.42;
      const cabinHeight = model.cabinHeight || 0.5;
      const cabinOffset = model.cabinOffset ?? -bodyLength * 0.08;
      const actualWheelSize = (model.wheelSize || wheelSize) + (settings.rims === 'large' ? 0.1 : 0);
      addBox(data, [0, 0.04, 0], [bodyWidth * 1.15, 0.05, bodyLength * 1.08], [0.01, 0.015, 0.02]);
      addBox(data, [0, bodyY, 0], [bodyWidth, bodyHeight, bodyLength], body);
      const cabinY = bodyY + bodyHeight / 2 + cabinHeight / 2;
      addBox(data, [0, cabinY, cabinOffset], [cabinWidth, cabinHeight, cabinLength], glass);
      addBox(data, [0, cabinY + cabinHeight / 2 + 0.06, cabinOffset], [cabinWidth * 1.05, 0.12, cabinLength * 1.05], body);
      const wheelX = bodyWidth / 2 + 0.08 + (model.widebody ? 0.15 : 0);
      const wheelZ = bodyLength * 0.32;
      [
        [-wheelX, wheelZ],
        [wheelX, wheelZ],
        [-wheelX, -wheelZ],
        [wheelX, -wheelZ]
      ].forEach(([x, z]) => {
        addCylinder(data, [x, 0.35 + rideHeight, z], actualWheelSize, 0.32, 12, [0.025, 0.025, 0.03]);
        addCylinder(data, [x, 0.35 + rideHeight, z], actualWheelSize * 0.58, 0.34, 12, rimColor);
      });
      const lightY = bodyY + 0.07;
      const lightZ = bodyLength / 2 + 0.04;
      addBox(data, [-bodyWidth * 0.32, lightY, lightZ], [0.42, 0.18, 0.08], [1, 0.95, 0.75]);
      addBox(data, [bodyWidth * 0.32, lightY, lightZ], [0.42, 0.18, 0.08], [1, 0.95, 0.75]);
      addBox(data, [-bodyWidth * 0.32, lightY, -lightZ], [0.42, 0.18, 0.08], [0.9, 0.05, 0.05]);
      addBox(data, [bodyWidth * 0.32, lightY, -lightZ], [0.42, 0.18, 0.08], [0.9, 0.05, 0.05]);
      if (model.roofScoop) {
        addBox(data, [0, cabinY + cabinHeight / 2 + 0.18, cabinOffset - bodyLength * 0.1], [bodyWidth * 0.35, 0.18, bodyLength * 0.18], dark);
      }
      if (model.widebody) {
        addBox(data, [-bodyWidth * 0.52, bodyY - 0.1, 0], [0.18, 0.25, bodyLength * 0.75], body);
        addBox(data, [bodyWidth * 0.52, bodyY - 0.1, 0], [0.18, 0.25, bodyLength * 0.75], body);
      }
      if (model.fins) {
        addBox(data, [-bodyWidth * 0.35, bodyY + bodyHeight / 2 + 0.25, -bodyLength * 0.42], [0.08, 0.5, 0.3], body);
        addBox(data, [bodyWidth * 0.35, bodyY + bodyHeight / 2 + 0.25, -bodyLength * 0.42], [0.08, 0.5, 0.3], body);
      }
      if (car.spoiler || settings.spoiler || (model.wing || 0) > 0.2) {
        const wingY = bodyY + bodyHeight / 2 + 0.5 + (model.wing || 0);
        addBox(data, [0, wingY, -bodyLength * 0.42], [bodyWidth * 0.9, 0.12, 0.35], body);
        addBox(data, [-bodyWidth * 0.35, wingY - 0.2, -bodyLength * 0.42], [0.12, 0.45, 0.12], dark);
        addBox(data, [bodyWidth * 0.35, wingY - 0.2, -bodyLength * 0.42], [0.12, 0.45, 0.12], dark);
      }
      if (settings.bodyKit === 'race') {
        addBox(data, [0, 0.35 + rideHeight, bodyLength * 0.48], [bodyWidth * 0.95, 0.12, 0.25], dark);
        addBox(data, [-bodyWidth * 0.48, 0.35 + rideHeight, 0], [0.12, 0.18, bodyLength * 0.7], dark);
        addBox(data, [bodyWidth * 0.48, 0.35 + rideHeight, 0], [0.12, 0.18, bodyLength * 0.7], dark);
      }
      if (settings.bodyKit === 'wide') {
        addBox(data, [-bodyWidth * 0.52, 0.55 + rideHeight, 0], [0.18, 0.35, bodyLength * 0.75], body);
        addBox(data, [bodyWidth * 0.52, 0.55 + rideHeight, 0], [0.18, 0.35, bodyLength * 0.75], body);
      }
      addBox(data, [0, 0.015, 0], [bodyWidth * 1.35, 0.025, bodyLength * 1.2], [0.005, 0.006, 0.008]);
      const bumper = [0.08, 0.09, 0.11];
      addBox(data, [0, bodyY - 0.18, bodyLength * 0.48], [bodyWidth * 0.96, 0.22, 0.18], bumper);
      addBox(data, [0, bodyY - 0.18, -bodyLength * 0.48], [bodyWidth * 0.96, 0.22, 0.18], bumper);
      addBox(data, [0, bodyY + 0.02, bodyLength * 0.51], [bodyWidth * 0.42, 0.22, 0.08], dark);
      addBox(data, [0, bodyY + 0.02, bodyLength * 0.56], [bodyWidth * 0.34, 0.12, 0.04], rimColor);
      [-1, 1].forEach((side) => {
        addBox(data, [side * bodyWidth * 0.58, cabinY - 0.05, cabinOffset + bodyLength * 0.18], [0.22, 0.16, 0.28], body);
        addBox(data, [side * bodyWidth * 0.51, bodyY + 0.02, -bodyLength * 0.05], [0.06, 0.06, 0.22], rimColor);
        addBox(data, [side * bodyWidth * 0.25, 0.22, -bodyLength * 0.52], [0.16, 0.16, 0.22], rimColor);
      });
      [-wheelX, wheelX].forEach((x) => {
        [-wheelZ, wheelZ].forEach((z) => {
          const outer = x > 0 ? 0.18 : -0.18;
          addBox(data, [x + outer, 0.35 + rideHeight, z], [0.08, actualWheelSize * 0.72, actualWheelSize * 0.72], [0.28, 0.3, 0.34]);
          addBox(data, [x + outer * 1.2, 0.35 + rideHeight, z], [0.06, actualWheelSize * 0.32, actualWheelSize * 0.32], [0.75, 0.12, 0.08]);
          for (let spoke = 0; spoke < 4; spoke += 1) {
            const angle = spoke * Math.PI / 2;
            addBox(data, [x + outer * 1.25, 0.35 + rideHeight + Math.sin(angle) * actualWheelSize * 0.25, z + Math.cos(angle) * actualWheelSize * 0.25], [0.05, 0.08, actualWheelSize * 0.5], rimColor);
          }
        });
      });
      return data;
    }

    const worldMesh = createMesh();
    const carMesh = createMesh();
    const shadowMesh = createMesh();
    const identity = identityMatrix();
    let renderedCarKey = null;

    function render(state, input, cameraMode, now) {
      const car = logic.getCar(state.carId);
      const customization = state.customization || logic.createCustomization();
      const carKey = `${car.id}:${JSON.stringify(customization)}:${state.landingGear ? 1 : 0}`;
      if (renderedCarKey !== carKey) {
        updateMesh(carMesh, buildCarMesh(car, customization, state));
        updateMesh(shadowMesh, car.type === 'jet' ? buildShadowMesh(car) : emptyData());
        renderedCarKey = carKey;
      }
      const cityEngine = window.CityEngine;
      const cityCamera = state.city && cityEngine ? cityEngine.getCamera(state, cameraMode, now) : null;
      updateMesh(worldMesh, cityCamera ? cityEngine.buildWorldMesh(state) : buildWorldMesh(state));
      const carX = cityCamera ? cityCamera.carX : (state.mode === 'free-roam' ? 0 : -logic.curveAt(state.progress)) - state.lateral;
      const carZ = cityCamera ? cityCamera.carZ : state.progress;
      const altitude = state.altitude || 0;
      const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const angle = cityCamera ? cityCamera.angle : -steer * 0.12 - state.lateralVelocity * 0.025;
      let eye = cityCamera ? cityCamera.eye : null;
      let target = cityCamera ? cityCamera.target : null;
      if (!cityCamera) {
        if (cameraMode === 1) {
          eye = [carX, 1.25, carZ + 1.2];
          target = [carX, 1, carZ + 18];
        } else if (cameraMode === 2) {
          const orbit = Math.sin(now * 0.0003) * 4;
          eye = [carX + 7 + orbit, 4.2, carZ - 5];
          target = [carX, 0.8, carZ + 2];
        } else if (cameraMode === 3) {
          const photo = state.photo || {};
          const zoom = photo.zoom || 1;
          const orbit = (photo.orbit || 0) + now * 0.0002;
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
      const palettes = {
        day: { sky: [0.12, 0.2, 0.32], light: [0.95, 0.9, 0.78], ambient: [0.32, 0.38, 0.48], reflection: [0.35, 0.55, 0.8], fog: [0.12, 0.18, 0.26] },
        sunset: { sky: [0.25, 0.1, 0.18], light: [1, 0.48, 0.25], ambient: [0.28, 0.22, 0.32], reflection: [0.65, 0.25, 0.2], fog: [0.18, 0.12, 0.18] },
        night: { sky: [0.01, 0.02, 0.05], light: [0.25, 0.35, 0.55], ambient: [0.08, 0.12, 0.2], reflection: [0.03, 0.06, 0.12], fog: [0.02, 0.04, 0.08] }
      };
      const palette = palettes[state.timeOfDay] || palettes.day;
      const rainFactor = state.weather === 'rain' ? 0.65 : 1;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(palette.sky[0] * rainFactor, palette.sky[1] * rainFactor, palette.sky[2] * rainFactor, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(program);
      const fov = cityCamera ? cityCamera.fov : cameraMode === 3 ? ((state.photo && state.photo.fov ? state.photo.fov : 60) * Math.PI / 180) : Math.PI / 3;
      gl.uniformMatrix4fv(uniforms.projection, false, perspective(fov, canvas.width / canvas.height, 0.1, 350));
      gl.uniformMatrix4fv(uniforms.view, false, lookAt(eye, target, [0, 1, 0]));
      gl.uniform3fv(uniforms.light, palette.light.map((channel) => channel * rainFactor));
      gl.uniform3fv(uniforms.lightColor, palette.light.map((channel) => channel * rainFactor));
      gl.uniform3fv(uniforms.ambientColor, palette.ambient);
      gl.uniform3fv(uniforms.skyColor, palette.reflection);
      gl.uniform3fv(uniforms.fogColor, palette.fog);
      gl.uniform3fv(uniforms.cameraPosition, eye);
      gl.uniform1f(uniforms.wetness, state.weather === 'rain' ? 1 : state.weather === 'fog' ? 0.35 : 0);
      gl.uniform1f(uniforms.vehicle, 0);
      gl.uniformMatrix4fv(uniforms.model, false, identity);
      drawMesh(worldMesh);
      if (car.type === 'jet') {
        gl.uniformMatrix4fv(uniforms.model, false, carModel(carX, 0, carZ, angle));
        drawMesh(shadowMesh);
      }
      gl.uniform1f(uniforms.vehicle, 1);
      gl.uniformMatrix4fv(uniforms.model, false, carModel(carX, altitude, carZ, angle));
      drawMesh(carMesh);
    }

    return { render };
  }

  window.EngineRenderer = { create };
})();
