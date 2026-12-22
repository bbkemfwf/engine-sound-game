(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.EnvironmentReflections = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function clamp(value) {
    return Math.min(1, Math.max(0, value));
  }

  function hash(x, y, seed) {
    const value = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
    return value - Math.floor(value);
  }

  function facePixels(face, size, lighting) {
    const pixels = new Uint8Array(size * size * 4);
    const sky = lighting.reflection || lighting.sky;
    const fog = lighting.fog || sky;
    const sunDirection = [0.34, 0.72, 0.42];
    const sunLength = Math.hypot(...sunDirection);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const u = (x / Math.max(1, size - 1)) * 2 - 1;
        const v = (y / Math.max(1, size - 1)) * 2 - 1;
        let direction;
        if (face === 0) direction = [1, -v, -u];
        else if (face === 1) direction = [-1, -v, u];
        else if (face === 2) direction = [u, 1, v];
        else if (face === 3) direction = [u, -1, -v];
        else if (face === 4) direction = [u, -v, 1];
        else direction = [-u, -v, -1];
        const length = Math.hypot(...direction) || 1;
        direction = direction.map((channel) => channel / length);
        const elevation = clamp(direction[1] * 0.5 + 0.5);
        const horizon = clamp((direction[1] + 0.12) * 2.8);
        const horizonGlow = Math.exp(-Math.pow((direction[1] - 0.035) * 9, 2));
        const sunDot = Math.max(0, direction.reduce((sum, channel, index) => sum + channel * sunDirection[index] / sunLength, 0));
        const sunDisc = Math.pow(sunDot, 180);
        const sunHalo = Math.pow(sunDot, 12) * 0.22;
        const cloudNoise = hash(Math.floor((direction[0] + 1) * 42), Math.floor((direction[2] + 1) * 42), 7);
        const cloudBand = direction[1] > 0.08 && direction[1] < 0.72
          ? clamp((cloudNoise - 0.58) * 1.8) * 0.12
          : 0;
        const color = sky.map((channel, index) => {
          const atmospheric = fog[index] + (channel - fog[index]) * horizon;
          const warm = [0.22, 0.105, 0.045][index] * horizonGlow * 0.42;
          const cloud = (1 - atmospheric) * cloudBand;
          const glow = [1, 0.72, 0.42][index] * (sunDisc * 0.72 + sunHalo);
          return clamp(atmospheric + warm + cloud + glow);
        });
        const offset = (y * size + x) * 4;
        pixels[offset] = Math.round(color[0] * 255);
        pixels[offset + 1] = Math.round(color[1] * 255);
        pixels[offset + 2] = Math.round(color[2] * 255);
        pixels[offset + 3] = 255;
      }
    }
    return pixels;
  }

  function create(gl, options = {}) {
    const size = options.size || 48;
    let texture = null;
    let lastKey = '';
    function supported() {
      return Boolean(gl && typeof gl.createTexture === 'function' && typeof gl.bindTexture === 'function' && typeof gl.texImage2D === 'function' && gl.TEXTURE_CUBE_MAP);
    }
    function update(lighting) {
      if (!supported()) return null;
      const key = [lighting.sky, lighting.reflection, lighting.fog].map((color) => color.map((channel) => Math.round(channel * 100)).join(',')).join('|');
      if (!texture) texture = gl.createTexture();
      if (key === lastKey) return texture;
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture);
      const faces = [
        gl.TEXTURE_CUBE_MAP_POSITIVE_X,
        gl.TEXTURE_CUBE_MAP_NEGATIVE_X,
        gl.TEXTURE_CUBE_MAP_POSITIVE_Y,
        gl.TEXTURE_CUBE_MAP_NEGATIVE_Y,
        gl.TEXTURE_CUBE_MAP_POSITIVE_Z,
        gl.TEXTURE_CUBE_MAP_NEGATIVE_Z
      ];
      faces.forEach((face, index) => {
        gl.texImage2D(face, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, facePixels(index, size, lighting));
      });
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      lastKey = key;
      return texture;
    }
    function dispose() {
      if (texture && typeof gl.deleteTexture === 'function') gl.deleteTexture(texture);
      texture = null;
      lastKey = '';
    }
    return { update, dispose, get texture() { return texture; } };
  }

  return { create, facePixels };
});
