const test = require('node:test');
const assert = require('node:assert/strict');
const Environment = require('../environment.js');
const Lighting = require('../lighting.js');

function createGL() {
  const state = { uploads: 0, deleted: 0 };
  const gl = {
    TEXTURE_CUBE_MAP: 1,
    TEXTURE_CUBE_MAP_POSITIVE_X: 2,
    TEXTURE_CUBE_MAP_NEGATIVE_X: 3,
    TEXTURE_CUBE_MAP_POSITIVE_Y: 4,
    TEXTURE_CUBE_MAP_NEGATIVE_Y: 5,
    TEXTURE_CUBE_MAP_POSITIVE_Z: 6,
    TEXTURE_CUBE_MAP_NEGATIVE_Z: 7,
    RGBA: 8,
    UNSIGNED_BYTE: 9,
    TEXTURE_MIN_FILTER: 10,
    TEXTURE_MAG_FILTER: 11,
    TEXTURE_WRAP_S: 12,
    TEXTURE_WRAP_T: 13,
    LINEAR: 14,
    CLAMP_TO_EDGE: 15,
    createTexture: () => ({}),
    bindTexture() {},
    texImage2D() { state.uploads += 1; },
    texParameteri() {},
    deleteTexture() { state.deleted += 1; }
  };
  return { gl, state };
}

test('environment cube map uploads six faces, caches, and disposes', () => {
  const { gl, state } = createGL();
  const environment = Environment.create(gl, { size: 4 });
  const lighting = Lighting.getLighting({ timeOfDay: 'day', weather: 'clear' });
  const texture = environment.update(lighting);
  assert.ok(texture);
  assert.equal(state.uploads, 6);
  assert.strictEqual(environment.update(lighting), texture);
  assert.equal(state.uploads, 6);
  environment.update({ ...lighting, sky: [0.5, 0.4, 0.3] });
  assert.equal(state.uploads, 12);
  environment.dispose();
  assert.equal(state.deleted, 1);
  assert.equal(environment.texture, null);
});

test('environment reflection falls back safely without WebGL cube maps', () => {
  const environment = Environment.create({});
  assert.equal(environment.update(Lighting.getLighting({ timeOfDay: 'day' })), null);
  const pixels = Environment.facePixels(0, 4, Lighting.getLighting({ timeOfDay: 'night' }));
  assert.equal(pixels.length, 4 * 4 * 4);
  assert.ok(pixels.every(Number.isFinite));
});
