const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');
const vehicles = require('../vehicles.js');
const Geometry = require('../geometry.js');
const VehicleMesh = require('../vehicle-mesh.js');
const RoadMesh = require('../road-mesh.js');
const Lighting = require('../lighting.js');

test('core modules expose their documented contracts without a canvas', () => {
  assert.equal(logic.MODES.length, 6);
  assert.equal(city.DISTRICTS.length, 12);
  assert.ok(vehicles.VEHICLES.length >= 90);
  assert.equal(typeof logic.updateState, 'function');
  assert.equal(typeof city.updateState, 'function');
  assert.equal(typeof Geometry.addTriangle, 'function');
  assert.equal(typeof VehicleMesh.build, 'function');
  assert.equal(typeof RoadMesh.build, 'function');
  assert.equal(typeof Lighting.getLighting, 'function');
});

test('renderer factories preserve the shared creation and fallback contract', () => {
  global.window = globalThis;
  require('../renderer.js');
  require('../software-renderer.js');
  assert.equal(typeof window.EngineRenderer.create, 'function');
  assert.equal(typeof window.EngineSoftwareRenderer.create, 'function');
  const canvas = { getContext: () => null };
  assert.equal(window.EngineRenderer.create(canvas, logic), null);
  assert.equal(window.EngineSoftwareRenderer.create(canvas, logic), null);
});

test('baseline profile and city state retain their persistent fields', () => {
  const profile = logic.createProfile();
  for (const key of ['money', 'xp', 'level', 'ownedVehicles', 'customization', 'discovered', 'achievements', 'damage']) {
    assert.ok(Object.hasOwn(profile, key), key);
  }
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state, { x: 500, z: 500, heading: 0 });
  assert.equal(state.city.x, 500);
  assert.equal(state.city.z, 500);
  assert.equal(state.city.pedestrians.length > 0, true);
  assert.equal(state.city.traffic.length > 0, true);
  const mesh = city.buildWorldMesh(state, 0);
  assert.equal(mesh.positions.length / 3, mesh.materials.length);
  assert.ok(mesh.positions.every(Number.isFinite));
});
