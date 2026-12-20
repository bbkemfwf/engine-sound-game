(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.ShadowMapping = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function normalize(vector) {
    const length = Math.hypot(vector[0], vector[1], vector[2]) || 1;
    return vector.map((channel) => channel / length);
  }

  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }

  function dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function lookAt(eye, target, up) {
    const z = normalize(eye.map((channel, index) => channel - target[index]));
    const x = normalize(cross(up, z));
    const y = cross(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -dot(x, eye), -dot(y, eye), -dot(z, eye), 1
    ]);
  }

  function orthographic(left, right, bottom, top, near, far) {
    return new Float32Array([
      2 / (right - left), 0, 0, 0,
      0, 2 / (top - bottom), 0, 0,
      0, 0, -2 / (far - near), 0,
      -(right + left) / (right - left), -(top + bottom) / (top - bottom), -(far + near) / (far - near), 1
    ]);
  }

  function multiply(a, b) {
    const result = new Float32Array(16);
    for (let column = 0; column < 4; column += 1) {
      for (let row = 0; row < 4; row += 1) {
        result[column * 4 + row] = a[row] * b[column * 4] + a[4 + row] * b[column * 4 + 1] + a[8 + row] * b[column * 4 + 2] + a[12 + row] * b[column * 4 + 3];
      }
    }
    return result;
  }

  function lightCamera(direction, center = [0, 0, 0], distance = 120) {
    const sun = normalize(direction);
    const eye = [center[0] + sun[0] * distance, center[1] + sun[1] * distance, center[2] + sun[2] * distance];
    const view = lookAt(eye, center, Math.abs(sun[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]);
    const projection = orthographic(-65, 65, -65, 65, 1, distance * 2 + 20);
    return { eye, view, projection };
  }

  function shadowMatrix(view, projection) {
    const bias = new Float32Array([
      0.5, 0, 0, 0,
      0, 0.5, 0, 0,
      0, 0, 0.5, 0,
      0.5, 0.5, 0.5, 1
    ]);
    return multiply(bias, multiply(projection, view));
  }

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'Shadow shader failed');
    return shader;
  }

  function create(gl, size = 512) {
    if (!gl || !Number.isInteger(size) || size <= 0 || typeof gl.getExtension !== 'function' || !gl.getExtension('WEBGL_depth_texture') || typeof gl.createFramebuffer !== 'function') return null;
    let colorTexture = null;
    let depthTexture = null;
    let framebuffer = null;
    let program = null;
    let vertexShader = null;
    let fragmentShader = null;
    function cleanup() {
      if (typeof gl.bindFramebuffer === 'function') gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (framebuffer && typeof gl.deleteFramebuffer === 'function') gl.deleteFramebuffer(framebuffer);
      if (colorTexture && typeof gl.deleteTexture === 'function') gl.deleteTexture(colorTexture);
      if (depthTexture && typeof gl.deleteTexture === 'function') gl.deleteTexture(depthTexture);
      if (program && typeof gl.deleteProgram === 'function') gl.deleteProgram(program);
      if (vertexShader && typeof gl.deleteShader === 'function') gl.deleteShader(vertexShader);
      if (fragmentShader && typeof gl.deleteShader === 'function') gl.deleteShader(fragmentShader);
      colorTexture = null;
      depthTexture = null;
      framebuffer = null;
      program = null;
      vertexShader = null;
      fragmentShader = null;
    }
    function fail() {
      cleanup();
      return null;
    }
    try {
      colorTexture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, colorTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      depthTexture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, depthTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      framebuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTexture, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTexture, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return fail();
      vertexShader = compile(gl, gl.VERTEX_SHADER, `
        attribute vec3 aPosition;
        attribute float aMaterial;
        uniform mat4 uProjection;
        uniform mat4 uView;
        uniform mat4 uModel;
        varying float vMaterial;
        void main() {
          vMaterial = aMaterial;
          gl_Position = uProjection * uView * uModel * vec4(aPosition, 1.0);
        }
      `);
      fragmentShader = compile(gl, gl.FRAGMENT_SHADER, `
        precision mediump float;
        varying float vMaterial;
        void main() {
          if (vMaterial > 13.5 && vMaterial < 16.5) discard;
          gl_FragColor = vec4(1.0);
        }
      `);
      program = gl.createProgram();
      gl.attachShader(program, vertexShader);
      gl.attachShader(program, fragmentShader);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fail();
      if (typeof gl.deleteShader === 'function') {
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        vertexShader = null;
        fragmentShader = null;
      }
      const api = {
        texture: depthTexture,
        framebuffer,
        program,
        position: gl.getAttribLocation(program, 'aPosition'),
        material: gl.getAttribLocation(program, 'aMaterial'),
        projection: gl.getUniformLocation(program, 'uProjection'),
        view: gl.getUniformLocation(program, 'uView'),
        model: gl.getUniformLocation(program, 'uModel'),
        begin(view, projection) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
          gl.viewport(0, 0, size, size);
          gl.depthMask(true);
          gl.disable(gl.BLEND);
          gl.disable(gl.CULL_FACE);
          gl.clearColor(1, 1, 1, 1);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          gl.enable(gl.DEPTH_TEST);
          gl.useProgram(program);
          gl.uniformMatrix4fv(this.view, false, view);
          gl.uniformMatrix4fv(this.projection, false, projection);
        },
        draw(mesh, model) {
          gl.bindBuffer(gl.ARRAY_BUFFER, mesh.position);
          gl.enableVertexAttribArray(this.position);
          gl.vertexAttribPointer(this.position, 3, gl.FLOAT, false, 0, 0);
          if (mesh.material && this.material >= 0) {
            gl.bindBuffer(gl.ARRAY_BUFFER, mesh.material);
            gl.enableVertexAttribArray(this.material);
            gl.vertexAttribPointer(this.material, 1, gl.FLOAT, false, 0, 0);
          }
          gl.uniformMatrix4fv(this.model, false, model);
          gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
        },
        end() {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        },
        dispose: cleanup
      };
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return api;
    } catch (error) {
      return fail();
    }
  }

  return { create, lookAt, orthographic, lightCamera, shadowMatrix, multiply };
});
