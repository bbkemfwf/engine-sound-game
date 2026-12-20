const test = require('node:test');
const assert = require('node:assert/strict');
const Config = require('../config.js');
const Capabilities = require('../capabilities.js');
const Textures = require('../textures.js');
const Lighting = require('../lighting.js');
const Rain = require('../rain.js');
const logic = require('../logic.js');

function createStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
}

function createTextureGL() {
  const state = { created: 0, deleted: 0, mipmaps: 0, uploads: 0 };
  const gl = {
    TEXTURE_2D: 1,
    RGBA: 2,
    UNSIGNED_BYTE: 3,
    CLAMP_TO_EDGE: 4,
    TEXTURE_WRAP_S: 5,
    TEXTURE_WRAP_T: 6,
    TEXTURE_MAG_FILTER: 7,
    TEXTURE_MIN_FILTER: 8,
    NEAREST: 9,
    LINEAR: 10,
    LINEAR_MIPMAP_LINEAR: 11,
    createTexture() { state.created += 1; return { id: state.created }; },
    bindTexture() {},
    texImage2D() { state.uploads += 1; },
    texParameteri() {},
    generateMipmap() { state.mipmaps += 1; },
    deleteTexture() { state.deleted += 1; }
  };
  return { gl, state };
}

test('configuration validates saved values and keeps experimental systems disabled', () => {
  const normalized = Config.normalizeConfig({
    quality: 'unsupported',
    debugOverlays: true,
    physics: { maxDelta: 99 },
    experimental: { shadowMaps: true, reflectionProbes: true, ambientOcclusion: true }
  });
  assert.equal(normalized.quality, 'high');
  assert.equal(normalized.debugOverlays, true);
  assert.equal(normalized.physics.maxDelta, 0.05);
  assert.deepEqual(normalized.experimental, { shadowMaps: false, reflectionProbes: false, ambientOcclusion: false });
  const storage = createStorage();
  assert.equal(Config.save(storage, { ...normalized, quality: 'low', physics: { maxDelta: 0.02 } }), true);
  assert.equal(Config.load(storage).quality, 'low');
  assert.equal(Config.load(storage).physics.maxDelta, 0.02);
  storage.setItem(Config.STORAGE_KEY, '{bad json');
  assert.equal(Config.load(storage).quality, 'high');
});

test('capability detection degrades safely when WebGL queries are unavailable', () => {
  assert.equal(Capabilities.detectWebGL(null).available, false);
  const capabilities = Capabilities.detectWebGL({
    getContextAttributes: () => ({ antialias: true }),
    getExtension: (name) => name === 'WEBGL_depth_texture' ? {} : null,
    getParameter: () => 4096,
    MAX_TEXTURE_SIZE: 1,
    MAX_COMBINED_TEXTURE_IMAGE_UNITS: 2
  });
  assert.equal(capabilities.antialias, true);
  assert.equal(capabilities.depthTexture, true);
  assert.equal(capabilities.floatTextures, false);
  assert.equal(capabilities.maxTextureSize, 4096);
  assert.equal(capabilities.textureUnits, 4096);
  assert.doesNotThrow(() => Capabilities.detectWebGL({}));
});

test('texture cache reuses resources, applies mipmaps, evicts, and handles missing assets', () => {
  const { gl, state } = createTextureGL();
  const cache = Textures.create(gl, { budget: 2 });
  const settings = { size: 64, kind: 'asphalt', colorSpace: 'linear', filtering: 'linear', mipmaps: true };
  const first = cache.get('road', settings);
  const second = cache.get('road', settings);
  assert.strictEqual(first, second);
  assert.equal(state.created, 1);
  assert.equal(state.uploads, 1);
  assert.equal(state.mipmaps, 1);
  assert.equal(cache.load('missing', null), null);
  cache.get('concrete', { ...settings, kind: 'concrete' });
  cache.get('paint', { ...settings, kind: 'paint' });
  assert.equal(cache.size, 2);
  assert.ok(state.deleted >= 1);
  cache.dispose();
  assert.equal(cache.size, 0);
  assert.ok(state.deleted >= 2);
});

test('rain quality budgets and lighting tone mapping remain deterministic', () => {
  function counts(options) {
    let boxes = 0;
    let quads = 0;
    Rain.addRain({}, { x: 0, y: 0, z: 0 }, 0, () => { boxes += 1; }, () => { quads += 1; }, options);
    return { boxes, quads };
  }
  assert.deepEqual(counts(), { boxes: Rain.DROP_COUNT, quads: Rain.SPLASH_COUNT });
  assert.deepEqual(counts({ dropCount: 48, splashCount: 12 }), { boxes: 48, quads: 12 });
  const day = Lighting.getLighting({ timeOfDay: 'day', weather: 'clear' });
  const rain = Lighting.getLighting({ timeOfDay: 'day', weather: 'rain' });
  assert.ok(rain.exposure < day.exposure);
  assert.ok(Number.isFinite(Lighting.toneMap(1)));
  assert.equal(Lighting.toneMap(-1), 0);
});

test('physics delta limit is configurable without changing default behavior', () => {
  const state = logic.createState('comet', 'time-trial');
  state.physicsMaxDelta = 0.01;
  logic.updateState(state, { throttle: true }, 1);
  assert.ok(state.timeLeft >= 59.99 && state.timeLeft <= 60);
  assert.ok(Number.isFinite(state.progress));
});
