(() => {
  const Geometry = typeof require === 'function' ? require('./geometry.js') : globalThis.Geometry;
  const Materials = typeof require === 'function' ? require('./materials.js') : globalThis.GameMaterials;
  const VehicleMesh = typeof require === 'function' ? require('./vehicle-mesh.js') : globalThis.VehicleMesh;
  const RoadMesh = typeof require === 'function' ? require('./road-mesh.js') : globalThis.RoadMesh;
  const Lighting = typeof require === 'function' ? require('./lighting.js') : globalThis.GameLighting;
  const Config = typeof require === 'function' ? require('./config.js') : globalThis.GameConfig;
  const Capabilities = typeof require === 'function' ? require('./capabilities.js') : globalThis.RenderCapabilities;
  const Textures = typeof require === 'function' ? require('./textures.js') : globalThis.TexturePipeline;
  const Environment = typeof require === 'function' ? require('./environment.js') : globalThis.EnvironmentReflections;
  const ShadowMapping = typeof require === 'function' ? require('./shadow-map.js') : globalThis.ShadowMapping;
  if (!Geometry || !Materials || !VehicleMesh || !RoadMesh || !Lighting || !Config || !Capabilities || !Textures || !Environment || !ShadowMapping) throw new Error('Renderer dependencies failed to load');
  const M = Materials.MATERIALS;

  function create(canvas, logic) {
    const gl = canvas.getContext('webgl', { antialias: true }) || canvas.getContext('experimental-webgl');
    if (!gl) return null;
    const capabilities = Capabilities.detectWebGL(gl);
    const textureCache = Textures.create(gl, { budget: Config.getQualityPreset('high').textureBudget });
    const environment = Environment.create(gl);
    const shadowMap = ShadowMapping.create(gl, 512);
    let activeQuality = null;
    let surfaceTexture = null;

    const vertexSource = `
      attribute vec3 aPosition;
      attribute vec3 aNormal;
      attribute vec3 aColor;
      attribute float aMaterial;
      uniform mat4 uProjection;
      uniform mat4 uView;
      uniform mat4 uModel;
      uniform mat4 uShadowMatrix;
      varying vec4 vShadowCoord;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vWorldPosition;
      varying vec3 vLocalPosition;
      varying float vMaterial;
      varying float vDepth;
      void main() {
        vec4 worldPosition = uModel * vec4(aPosition, 1.0);
        vec4 viewPosition = uView * worldPosition;
        gl_Position = uProjection * viewPosition;
        vShadowCoord = uShadowMatrix * worldPosition;
        vColor = aColor;
        vNormal = normalize((uModel * vec4(aNormal, 0.0)).xyz);
        vWorldPosition = worldPosition.xyz;
        vLocalPosition = aPosition;
        vMaterial = aMaterial;
        vDepth = -viewPosition.z;
      }
    `;
    const fragmentSource = `
      precision highp float;
      varying vec4 vShadowCoord;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vWorldPosition;
      varying vec3 vLocalPosition;
      varying float vMaterial;
      varying float vDepth;
      uniform vec3 uLightDirection;
      uniform vec3 uLightColor;
      uniform vec3 uAmbientColor;
      uniform vec3 uReflectionColor;
      uniform vec3 uFogColor;
      uniform sampler2D uSurfaceTexture;
      uniform float uTextureEnabled;
      uniform float uReflections;
      uniform float uExposure;
      uniform vec3 uHeadlightPosition;
      uniform vec3 uHeadlightDirection;
      uniform float uHeadlightOn;
      uniform float uAoEnabled;
      uniform samplerCube uEnvironmentMap;
      uniform float uEnvironmentEnabled;
      uniform vec3 uCameraPosition;
      uniform vec2 uShadowSize;
      uniform float uWetness;
      uniform float uVehicle;
      uniform float uNight;
      uniform float uFogAmount;
      uniform float uOpacity;
      uniform sampler2D uShadowMap;
      uniform float uShadowEnabled;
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
        float matId = floor(vMaterial + 0.5);
        if (matId > 15.5 && matId < 16.5) {
          vec2 shadowPoint = vLocalPosition.xz / max(uShadowSize, vec2(0.001));
          float shadowDistance = length(shadowPoint);
          float shadowAlpha = uOpacity * (1.0 - smoothstep(0.15, 1.0, shadowDistance));
          if (shadowAlpha < 0.01) discard;
          gl_FragColor = vec4(vColor, shadowAlpha);
          return;
        }
        vec3 base = vColor;
        float roughness = 0.7;
        float metallic = 0.0;
        float reflectivity = 0.08;
        float emissive = 0.0;
        vec2 texturePosition = mix(vWorldPosition.xz, vLocalPosition.xy, uVehicle);
        float grain = noise(texturePosition * 3.7) * 0.65 + noise(texturePosition * 17.3) * 0.35;
        if (uTextureEnabled > 0.5) {
          float textureScale = mix(0.035, 2.0, uVehicle);
          base *= mix(vec3(1.0), texture2D(uSurfaceTexture, texturePosition * textureScale).rgb, 0.22);
        }
        if (matId < 0.5) {
          base *= 0.92 + grain * 0.16;
        } else if (matId < 1.5) {
          float flake = noise(vLocalPosition.xy * 38.0 + vLocalPosition.z * vec2(13.1, 7.7));
          base *= 0.96 + flake * 0.08;
          roughness = 0.22;
          metallic = 0.75;
          reflectivity = 0.65;
        } else if (matId < 2.5) {
          base *= 0.94 + grain * 0.1;
          roughness = 0.88;
          metallic = 0.05;
          reflectivity = 0.12;
        } else if (matId < 3.5) {
          base = mix(base, uReflectionColor, 0.18);
          roughness = 0.08;
          metallic = 0.1;
          reflectivity = 0.9;
        } else if (matId < 4.5) {
          base *= 0.75 + grain * 0.25;
          roughness = 0.95;
          reflectivity = 0.02;
        } else if (matId < 5.5) {
          roughness = 0.06;
          metallic = 1.0;
          reflectivity = 1.0;
        } else if (matId < 6.5) {
          roughness = 0.28;
          metallic = 0.85;
          reflectivity = 0.75;
        } else if (matId < 7.5) {
          float weave = sin((vLocalPosition.x + vLocalPosition.z) * 55.0) * sin((vLocalPosition.x - vLocalPosition.z) * 55.0);
          base *= 0.75 + weave * 0.25;
          roughness = 0.38;
          metallic = 0.25;
          reflectivity = 0.35;
        } else if (matId < 8.5) {
          float coarse = noise(vWorldPosition.xz * 0.7);
          float fine = noise(vWorldPosition.xz * 18.0);
          float crack = 1.0 - smoothstep(0.0, 0.025, abs(noise(vWorldPosition.xz * 1.3) - 0.5));
          base *= 0.65 + coarse * 0.25 + fine * 0.1;
          base = mix(base, vec3(0.035), crack * 0.25);
          roughness = 0.88;
          reflectivity = 0.14;
        } else if (matId < 9.5) {
          base *= 0.82 + grain * 0.18;
          roughness = 0.85;
          reflectivity = 0.1;
        } else if (matId < 10.5) {
          float facade = noise(vec2(vWorldPosition.y * 1.7, (vWorldPosition.x + vWorldPosition.z) * 0.16));
          base *= 0.82 + facade * 0.18;
          roughness = 0.72;
          reflectivity = 0.12;
        } else if (matId < 11.5) {
          base = mix(base, uReflectionColor, 0.25);
          roughness = 0.12;
          metallic = 0.35;
          reflectivity = 0.85;
          emissive = uNight * 0.22;
        } else if (matId < 12.5) {
          base *= 0.78 + grain * 0.22;
          roughness = 0.9;
          reflectivity = 0.04;
        } else if (matId < 13.5) {
          roughness = 0.3;
          reflectivity = 0.2;
          emissive = 1.1;
        } else if (matId < 14.5 || (matId > 14.5 && matId < 15.5)) {
          base = mix(base, vec3(0.35, 0.55, 0.75), 0.25);
          roughness = 0.15;
          reflectivity = 0.75;
          emissive = 0.08;
        } else if (matId > 16.5 && matId < 17.5) {
          roughness = 0.55;
          reflectivity = 0.2;
        } else if (matId > 17.5 && matId < 18.5) {
          base *= 0.82 + grain * 0.18;
          roughness = 0.85;
          reflectivity = 0.1;
        } else if (matId > 18.5 && matId < 19.5) {
          roughness = 0.3;
          metallic = 0.8;
          reflectivity = 0.7;
        } else if (matId > 19.5 && matId < 20.5) {
          base *= 0.82 + grain * 0.18;
          roughness = 0.95;
          reflectivity = 0.06;
        } else if (matId < 21.5) {
          float woodGrain = noise(vec2(vWorldPosition.x * 2.0 + vWorldPosition.z * 0.3, vWorldPosition.y * 8.0));
          base *= 0.78 + woodGrain * 0.22;
          roughness = 0.8;
          reflectivity = 0.08;
        } else if (matId < 22.5) {
          roughness = 0.06;
          metallic = 0.1;
          reflectivity = 1.0;
        } else if (matId < 23.5) {
          base *= 0.88 + grain * 0.12;
          roughness = 0.9;
          reflectivity = 0.04;
        } else if (matId < 24.5) {
          base *= 0.9 + grain * 0.1;
          roughness = 0.65;
          reflectivity = 0.06;
        } else if (matId < 25.5) {
          roughness = 0.1;
          metallic = 0.9;
          reflectivity = 0.95;
        } else if (matId < 26.5) {
          float pearl = noise(vLocalPosition.xy * 9.0 + vLocalPosition.z * 4.0);
          base = mix(base, uReflectionColor, pearl * 0.18);
          roughness = 0.16;
          metallic = 0.65;
          reflectivity = 0.85;
        } else {
          base *= 0.9 + grain * 0.1;
          roughness = 0.65;
          reflectivity = 0.06;
        }
        float wetRoad = 0.0;
        if ((matId > 7.5 && matId < 8.5) || (matId > 21.5 && matId < 22.5)) wetRoad = uWetness;
        base *= 1.0 - wetRoad * 0.25;
        roughness = mix(roughness, 0.12, wetRoad);
        reflectivity = mix(reflectivity, 0.8, wetRoad);
        vec3 normal = normalize(vNormal);
        vec3 viewDirection = normalize(uCameraPosition - vWorldPosition);
        if (dot(normal, viewDirection) < 0.0) normal = -normal;
        vec3 lightDirection = normalize(uLightDirection);
        float diffuse = max(dot(normal, lightDirection), 0.0);
        float bounce = max(dot(normal, -lightDirection), 0.0) * 0.12;
        float ao = mix(0.55, 1.0, clamp(normal.y * 0.5 + 0.5, 0.0, 1.0));
        if (uAoEnabled > 0.5 && uVehicle < 0.5) ao *= mix(0.72, 1.0, clamp(vWorldPosition.y / 3.0, 0.0, 1.0));
        vec3 ambient = uAmbientColor * (0.45 + 0.55 * normal.y) * ao;
        vec3 color = base * (ambient + uLightColor * (diffuse * 0.85 + bounce));
        float shininess = mix(8.0, 128.0, 1.0 - roughness);
        vec3 halfDirection = normalize(lightDirection + viewDirection);
        float specular = pow(max(dot(normal, halfDirection), 0.0), shininess);
        float specularStrength = mix(0.04, 0.9, metallic) + reflectivity * 0.25;
        color += uLightColor * specular * specularStrength;
        float fresnel = pow(1.0 - max(dot(normal, viewDirection), 0.0), 3.0);
        vec3 reflected = reflect(-viewDirection, normal);
        float skyMix = clamp(reflected.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 reflection = mix(uFogColor, uReflectionColor, skyMix);
        if (uReflections > 0.5 && uEnvironmentEnabled > 0.5) reflection = mix(reflection, textureCube(uEnvironmentMap, reflected).rgb, 0.65);
        float sunGlint = pow(max(dot(reflected, lightDirection), 0.0), 64.0) * metallic;
        color = mix(color, reflection + sunGlint * uLightColor, clamp(fresnel * reflectivity * uReflections, 0.0, 0.75));
        color += base * emissive * (0.35 + uNight * 0.65);
        if (uHeadlightOn > 0.5 && uVehicle < 0.5) {
          vec3 toLight = vWorldPosition - uHeadlightPosition;
          float lightDistance = length(toLight);
          vec3 lightDirectionToSurface = toLight / max(lightDistance, 0.001);
          float cone = max(dot(lightDirectionToSurface, normalize(uHeadlightDirection)), 0.0);
          float attenuation = cone * cone / (1.0 + lightDistance * lightDistance * 0.08);
          color += base * vec3(1.0, 0.9, 0.65) * attenuation * 1.5;
        }
        if (uShadowEnabled > 0.5) {
          vec3 shadowCoord = vShadowCoord.xyz / max(vShadowCoord.w, 0.0001);
          shadowCoord = shadowCoord * 0.5 + 0.5;
          if (shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0 && shadowCoord.z <= 1.0) {
            float shadowDepth = texture2D(uShadowMap, shadowCoord.xy).r;
            float visibility = shadowCoord.z - 0.0015 > shadowDepth ? 0.48 : 1.0;
            color *= visibility;
          }
        }
        float fogFactor = clamp((vDepth - 90.0) / 260.0, 0.0, 0.85);
        fogFactor = max(fogFactor, uFogAmount * clamp((vDepth - 25.0) / 170.0, 0.0, 0.8));
        fogFactor = max(fogFactor, uWetness * clamp((vDepth - 35.0) / 180.0, 0.0, 0.55));
        color = mix(color, uFogColor, fogFactor);
        color = max(color, 0.0) * uExposure;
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
      color: gl.getAttribLocation(program, 'aColor'),
      material: gl.getAttribLocation(program, 'aMaterial')
    };
    const uniforms = {
      projection: gl.getUniformLocation(program, 'uProjection'),
      view: gl.getUniformLocation(program, 'uView'),
      model: gl.getUniformLocation(program, 'uModel'),
      light: gl.getUniformLocation(program, 'uLightDirection'),
      lightColor: gl.getUniformLocation(program, 'uLightColor'),
      ambientColor: gl.getUniformLocation(program, 'uAmbientColor'),
      reflectionColor: gl.getUniformLocation(program, 'uReflectionColor'),
      fogColor: gl.getUniformLocation(program, 'uFogColor'),
      surfaceTexture: gl.getUniformLocation(program, 'uSurfaceTexture'),
      textureEnabled: gl.getUniformLocation(program, 'uTextureEnabled'),
      reflections: gl.getUniformLocation(program, 'uReflections'),
      exposure: gl.getUniformLocation(program, 'uExposure'),
      headlightPosition: gl.getUniformLocation(program, 'uHeadlightPosition'),
      headlightDirection: gl.getUniformLocation(program, 'uHeadlightDirection'),
      headlightOn: gl.getUniformLocation(program, 'uHeadlightOn'),
      aoEnabled: gl.getUniformLocation(program, 'uAoEnabled'),
      environmentMap: gl.getUniformLocation(program, 'uEnvironmentMap'),
      environmentEnabled: gl.getUniformLocation(program, 'uEnvironmentEnabled'),
      cameraPosition: gl.getUniformLocation(program, 'uCameraPosition'),
      shadowSize: gl.getUniformLocation(program, 'uShadowSize'),
      wetness: gl.getUniformLocation(program, 'uWetness'),
      vehicle: gl.getUniformLocation(program, 'uVehicle'),
      night: gl.getUniformLocation(program, 'uNight'),
      fogAmount: gl.getUniformLocation(program, 'uFogAmount'),
      opacity: gl.getUniformLocation(program, 'uOpacity'),
      shadowMatrix: gl.getUniformLocation(program, 'uShadowMatrix'),
      shadowMap: gl.getUniformLocation(program, 'uShadowMap'),
      shadowEnabled: gl.getUniformLocation(program, 'uShadowEnabled')
    };

    function createMesh() {
      return {
        position: gl.createBuffer(),
        normal: gl.createBuffer(),
        color: gl.createBuffer(),
        material: gl.createBuffer(),
        count: 0
      };
    }

    function updateMesh(mesh, data) {
      const positions = new Float32Array(data.positions);
      const normals = new Float32Array(data.normals);
      const colors = new Float32Array(data.colors);
      mesh.count = positions.length / 3;
      const materials = new Float32Array(mesh.count);
      if (data.materials) {
        for (let index = 0; index < mesh.count; index += 1) materials[index] = data.materials[index] || 0;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.position);
      gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normal);
      gl.bufferData(gl.ARRAY_BUFFER, normals, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.color);
      gl.bufferData(gl.ARRAY_BUFFER, colors, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.material);
      gl.bufferData(gl.ARRAY_BUFFER, materials, gl.DYNAMIC_DRAW);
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
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.material);
      gl.enableVertexAttribArray(attributes.material);
      gl.vertexAttribPointer(attributes.material, 1, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    function updateSurfaceTexture(quality) {
      const preset = Config.getQualityPreset(quality);
      if (activeQuality !== quality) {
        textureCache.setBudget(preset.textureBudget);
        const entry = textureCache.get(`surface-detail-${quality}`, {
          size: preset.textureSize,
          kind: 'surface-detail',
          colorSpace: 'linear',
          filtering: 'linear',
          mipmaps: true
        });
        surfaceTexture = entry.texture;
        activeQuality = quality;
      }
      if (surfaceTexture) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, surfaceTexture);
      }
      if (typeof gl.uniform1i === 'function') gl.uniform1i(uniforms.surfaceTexture, 0);
      gl.uniform1f(uniforms.textureEnabled, surfaceTexture ? 1 : 0);
      return preset;
    }

    const normalize = Geometry.normalize;
    const cross = Geometry.cross;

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

    const worldMesh = createMesh();
    const carMesh = createMesh();
    const shadowMesh = createMesh();
    const identity = identityMatrix();
    let renderedCarKey = null;

    function render(state, input, cameraMode, now) {
      const timestamp = Number.isFinite(now) ? now : 0;
      const car = logic.getCar(state.carId);
      const customization = state.customization || logic.createCustomization();
      const carKey = `${car.id}:${JSON.stringify(customization)}:${state.landingGear ? 1 : 0}`;
      if (renderedCarKey !== carKey) {
        updateMesh(shadowMesh, buildShadowMesh(car));
        renderedCarKey = carKey;
      }
      updateMesh(carMesh, VehicleMesh.build(car, customization, state, logic));
      const cityEngine = window.CityEngine;
      const cityCamera = state.city && cityEngine ? cityEngine.getCamera(state, cameraMode, timestamp) : null;
      updateMesh(worldMesh, cityCamera ? cityEngine.buildWorldMesh(state, timestamp / 1000) : RoadMesh.build(state, logic, timestamp / 1000));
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
      const lighting = Lighting.getLighting(state);
      const qualityName = Config.normalizeConfig({ quality: state.quality }).quality;
      const quality = Config.getQualityPreset(qualityName);
      let activeShadowMatrix = null;
      if (quality.shadowMap && capabilities.depthTexture && shadowMap && lighting.night < 0.5) {
        const shadowCamera = ShadowMapping.lightCamera(lighting.direction, [carX, 0, carZ]);
        shadowMap.begin(shadowCamera.view, shadowCamera.projection);
        shadowMap.draw(worldMesh, identity);
        shadowMap.draw(carMesh, carModel(carX, altitude, carZ, angle));
        shadowMap.end();
        activeShadowMatrix = ShadowMapping.shadowMatrix(shadowCamera.view, shadowCamera.projection);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(lighting.sky[0], lighting.sky[1], lighting.sky[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(program);
      updateSurfaceTexture(qualityName);
      const environmentTexture = quality.reflections ? environment.update(lighting) : null;
      if (environmentTexture) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_CUBE_MAP, environmentTexture);
      }
      if (typeof gl.uniform1i === 'function') {
        gl.uniform1i(uniforms.environmentMap, 1);
        gl.uniform1i(uniforms.shadowMap, 2);
      }
      if (activeShadowMatrix) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, shadowMap.texture);
        gl.uniformMatrix4fv(uniforms.shadowMatrix, false, activeShadowMatrix);
      }
      gl.uniform1f(uniforms.shadowEnabled, activeShadowMatrix ? 1 : 0);
      gl.uniform1f(uniforms.environmentEnabled, environmentTexture ? 1 : 0);
      const fov = cityCamera ? cityCamera.fov : cameraMode === 4 ? Math.PI / 2.5 : cameraMode === 3 ? ((state.photo && state.photo.fov ? state.photo.fov : 60) * Math.PI / 180) : Math.PI / 3;
      gl.uniformMatrix4fv(uniforms.projection, false, perspective(fov, canvas.width / canvas.height, 0.1, 350));
      gl.uniformMatrix4fv(uniforms.view, false, lookAt(eye, target, [0, 1, 0]));
      gl.uniform3fv(uniforms.light, lighting.direction);
      gl.uniform3fv(uniforms.lightColor, lighting.light);
      gl.uniform3fv(uniforms.ambientColor, lighting.ambient);
      gl.uniform3fv(uniforms.reflectionColor, lighting.reflection);
      gl.uniform3fv(uniforms.fogColor, lighting.fog);
      gl.uniform3fv(uniforms.cameraPosition, eye);
      gl.uniform2fv(uniforms.shadowSize, [car.width * 1.5, car.length * 0.65]);
      gl.uniform1f(uniforms.wetness, lighting.wetness);
      gl.uniform1f(uniforms.night, lighting.night);
      gl.uniform1f(uniforms.fogAmount, lighting.fogAmount);
      gl.uniform1f(uniforms.exposure, lighting.exposure);
      gl.uniform1f(uniforms.reflections, quality.reflections ? 1 : 0);
      const forwardX = Math.sin(angle);
      const forwardZ = Math.cos(angle);
      gl.uniform3fv(uniforms.headlightPosition, [carX + forwardX * 2, altitude + 0.7, carZ + forwardZ * 2]);
      gl.uniform3fv(uniforms.headlightDirection, [forwardX, -0.08, forwardZ]);
      gl.uniform1f(uniforms.headlightOn, state.headlights !== false ? 1 : 0);
      gl.uniform1f(uniforms.aoEnabled, quality.ao ? 1 : 0);
      gl.uniform1f(uniforms.opacity, 1);
      gl.uniform1f(uniforms.vehicle, 0);
      gl.uniformMatrix4fv(uniforms.model, false, identity);
      drawMesh(worldMesh);
      if (quality.contactShadows) {
        gl.uniformMatrix4fv(uniforms.model, false, carModel(carX, 0, carZ, angle));
        gl.uniform1f(uniforms.opacity, 0.32);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        drawMesh(shadowMesh);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.uniform1f(uniforms.opacity, 1);
      }
      gl.uniform1f(uniforms.vehicle, 1);
      gl.uniformMatrix4fv(uniforms.model, false, carModel(carX, altitude, carZ, angle));
      drawMesh(carMesh);
    }

    return { render };
  }

  window.EngineRenderer = { create };
})();
