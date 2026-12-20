(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.TexturePipeline = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function normalizeSize(value) {
    const requested = Number(value);
    if (!Number.isFinite(requested)) return 256;
    let size = 16;
    while (size < requested && size < 1024) size *= 2;
    return size;
  }

  function hash(x, y, seed) {
    const value = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
    return value - Math.floor(value);
  }

  function proceduralPixels(size, kind) {
    const pixels = new Uint8Array(size * size * 4);
    let seed = 0;
    for (let index = 0; index < kind.length; index += 1) seed += kind.charCodeAt(index) * (index + 1);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const offset = (y * size + x) * 4;
        const coarse = hash(Math.floor(x / 8), Math.floor(y / 8), seed);
        const fine = hash(x, y, seed + 19);
        const value = Math.round(190 + coarse * 35 + fine * 30);
        pixels[offset] = value;
        pixels[offset + 1] = value;
        pixels[offset + 2] = value;
        pixels[offset + 3] = 255;
      }
    }
    return pixels;
  }

  function create(gl, options = {}) {
    const cache = new Map();
    let budget = Number.isFinite(options.budget) ? Math.max(1, Math.floor(options.budget)) : 8;

    function supported() {
      return Boolean(gl && typeof gl.createTexture === 'function' && typeof gl.bindTexture === 'function' && typeof gl.texImage2D === 'function' && typeof gl.texParameteri === 'function');
    }

    function disposeEntry(entry) {
      if (entry && entry.texture && typeof gl.deleteTexture === 'function') gl.deleteTexture(entry.texture);
    }

    function evict() {
      while (cache.size > budget) {
        const oldestKey = cache.keys().next().value;
        disposeEntry(cache.get(oldestKey));
        cache.delete(oldestKey);
      }
    }

    function makeEntry(key, source, settings) {
      const size = normalizeSize(settings.size);
      const kind = typeof settings.kind === 'string' ? settings.kind : 'detail';
      const colorSpace = settings.colorSpace === 'srgb' ? 'srgb' : 'linear';
      const filtering = settings.filtering === 'nearest' ? 'nearest' : 'linear';
      const mipmaps = settings.mipmaps !== false;
      const cacheKey = JSON.stringify([key, size, kind, colorSpace, filtering, mipmaps, Boolean(source)]);
      if (cache.has(cacheKey)) return cache.get(cacheKey);
      let texture = null;
      if (supported()) {
        texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        const data = source || proceduralPixels(size, kind);
        if (ArrayBuffer.isView(data)) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
        } else {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
        }
        const wrap = gl.CLAMP_TO_EDGE;
        const filter = filtering === 'nearest' ? gl.NEAREST : gl.LINEAR;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        if (mipmaps && typeof gl.generateMipmap === 'function') {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.generateMipmap(gl.TEXTURE_2D);
        } else {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        }
      }
      const entry = { key: cacheKey, texture, size, kind, colorSpace, filtering, mipmaps };
      cache.set(cacheKey, entry);
      evict();
      return entry;
    }

    function get(key, settings = {}) {
      return makeEntry(key, null, settings);
    }

    function load(key, source, settings = {}) {
      if (!source) return null;
      return makeEntry(key, source, settings);
    }

    function setBudget(value) {
      if (!Number.isFinite(value)) return budget;
      budget = Math.max(1, Math.min(64, Math.floor(value)));
      evict();
      return budget;
    }

    function dispose() {
      cache.forEach(disposeEntry);
      cache.clear();
    }

    return {
      get,
      load,
      setBudget,
      dispose,
      get size() { return cache.size; },
      get budget() { return budget; }
    };
  }

  return { create, proceduralPixels, normalizeSize };
});
