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
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const offset = (y * size + x) * 4;
        const vertical = y / (size - 1);
        const horizon = clamp(vertical * 1.4);
        let color = sky.map((channel, index) => fog[index] + (channel - fog[index]) * horizon);
        if (face !== 2 && face !== 3 && vertical < 0.58 && hash(x, y, face) > 0.72) {
          color = color.map((channel) => channel * 0.35);
        }
        if (face === 2 && Math.hypot(x - size / 2, y - size / 2) < size * 0.18) {
          color = color.map((channel) => Math.min(1, channel + 0.35));
        }
        pixels[offset] = Math.round(clamp(color[0]) * 255);
        pixels[offset + 1] = Math.round(clamp(color[1]) * 255);
        pixels[offset + 2] = Math.round(clamp(color[2]) * 255);
        pixels[offset + 3] = 255;
      }
    }
    return pixels;
  }

  function create(gl, options = {}) {
    const size = options.size || 16;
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
