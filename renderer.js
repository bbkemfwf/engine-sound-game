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
      varying float vDepth;
      void main() {
        vec4 worldPosition = uModel * vec4(aPosition, 1.0);
        vec4 viewPosition = uView * worldPosition;
        gl_Position = uProjection * viewPosition;
        vColor = aColor;
        vNormal = normalize((uModel * vec4(aNormal, 0.0)).xyz);
        vDepth = -viewPosition.z;
      }
    `;
    const fragmentSource = `
      precision mediump float;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying float vDepth;
      uniform vec3 uLightDirection;
      void main() {
        vec3 normal = normalize(vNormal);
        float diffuse = 0.35 + 0.65 * abs(dot(normal, normalize(uLightDirection)));
        vec3 color = vColor * diffuse;
        float fogFactor = clamp((vDepth - 70.0) / 150.0, 0.0, 1.0);
        vec3 fogColor = vec3(0.03, 0.06, 0.10);
        color = mix(color, fogColor, fogFactor);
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
      light: gl.getUniformLocation(program, 'uLightDirection')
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
      for (let distance = progress - 40; distance < progress + 200; distance += 4) {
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
      return data;
    }

    function buildCarMesh(car, customization) {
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
        addBox(data, [0, 0.04, 0], [width * 2.8, 0.05, length * 1.1], [0.01, 0.015, 0.02]);
        addBox(data, [0, 0.8, 0], [0.8, 0.6, length], body);
        addBox(data, [0, 0.8, length * 0.45], [0.5, 0.4, length * 0.25], body);
        addBox(data, [0, 0.75, 0], [width * 3, 0.12, length * 0.22], body);
        addBox(data, [0, 0.9, -length * 0.35], [width * 1.4, 0.12, length * 0.12], body);
        addBox(data, [0, 1.2, length * 0.12], [0.6, 0.35, length * 0.18], glass);
        addBox(data, [0, 1.35, -length * 0.35], [0.12, 0.8, length * 0.12], body);
        addBox(data, [-0.45, 0.65, -length * 0.4], [0.35, 0.35, length * 0.18], dark);
        addBox(data, [0.45, 0.65, -length * 0.4], [0.35, 0.35, length * 0.18], dark);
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
      ].forEach(([x, z]) => addBox(data, [x, 0.35 + rideHeight, z], [0.28, actualWheelSize, actualWheelSize], rimColor));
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
      return data;
    }

    const worldMesh = createMesh();
    const carMesh = createMesh();
    const identity = identityMatrix();
    let renderedCarKey = null;

    function render(state, input, cameraMode, now) {
      const car = logic.getCar(state.carId);
      const customization = state.customization || logic.createCustomization();
      const carKey = `${car.id}:${JSON.stringify(customization)}`;
      if (renderedCarKey !== carKey) {
        updateMesh(carMesh, buildCarMesh(car, customization));
        renderedCarKey = carKey;
      }
      const cityEngine = window.CityEngine;
      const cityCamera = state.city && cityEngine ? cityEngine.getCamera(state, cameraMode, now) : null;
      updateMesh(worldMesh, cityCamera ? cityEngine.buildWorldMesh(state) : buildWorldMesh(state));
      const carX = cityCamera ? cityCamera.carX : (state.mode === 'free-roam' ? 0 : -logic.curveAt(state.progress)) - state.lateral;
      const carZ = cityCamera ? cityCamera.carZ : state.progress;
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
      const palettes = {
        day: { sky: [0.12, 0.2, 0.32], light: [0.4, 0.8, 0.3] },
        sunset: { sky: [0.25, 0.1, 0.18], light: [0.9, 0.4, 0.2] },
        night: { sky: [0.01, 0.02, 0.05], light: [0.2, 0.3, 0.5] }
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
      gl.uniformMatrix4fv(uniforms.model, false, identity);
      drawMesh(worldMesh);
      gl.uniformMatrix4fv(uniforms.model, false, carModel(carX, 0, carZ, angle));
      drawMesh(carMesh);
    }

    return { render };
  }

  window.EngineRenderer = { create };
})();
