const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');
const VehicleMesh = require('../vehicle-mesh.js');
const { MATERIALS } = require('../materials.js');

function build(state, customization) {
  const car = logic.getCar(state.carId);
  return VehicleMesh.build(car, customization || state.customization, state, logic);
}

test('wheel, steering, and body animation change real mesh vertices', () => {
  const state = logic.createState('comet', 'free-roam');
  const initial = build(state);
  state.wheelRotation = 1.2;
  state.steeringAngle = 0.35;
  state.bodyRoll = 0.08;
  state.bodyPitch = -0.04;
  const animated = build(state);
  assert.notDeepEqual(initial.positions, animated.positions);
  assert.ok(animated.positions.every(Number.isFinite));
  assert.ok(animated.normals.every(Number.isFinite));
});

test('brake, reverse, and indicator lights change emissive geometry', () => {
  const state = logic.createState('comet', 'free-roam');
  state.brakeLights = false;
  state.reverseLights = false;
  state.indicator = 0;
  const initial = build(state);
  state.brakeLights = true;
  state.reverseLights = true;
  state.indicator = 1;
  state.blinkOn = true;
  const active = build(state);
  assert.notDeepEqual(initial.colors, active.colors);
  assert.notDeepEqual(initial.materials, active.materials);
  assert.ok(active.materials.includes(MATERIALS.EMISSIVE));
});

test('finish, tint, livery, interior, and exhaust options alter the vehicle mesh', () => {
  const state = logic.createState('comet', 'free-roam');
  const base = build(state);
  const gloss = build(state, { ...state.customization, finish: 'gloss' });
  const tinted = build(state, { ...state.customization, tint: 'dark' });
  const liveried = build(state, { ...state.customization, livery: 'rally' });
  const interior = build(state, { ...state.customization, interior: 'race' });
  state.exhaustPulse = 1;
  const exhaust = build(state, { ...state.customization, exhaust: 2 });
  assert.notDeepEqual(base.materials, gloss.materials);
  assert.notDeepEqual(base.colors, tinted.colors);
  assert.notDeepEqual(base.positions, liveried.positions);
  assert.notDeepEqual(base.colors, interior.colors);
  assert.ok(exhaust.positions.length > base.positions.length);
});

test('cockpit camera is inside the vehicle and looks forward', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state, { x: 500, z: 500, heading: 0 });
  const camera = city.getCamera(state, 4, 0);
  assert.ok(Math.hypot(camera.eye[0] - state.city.x, camera.eye[2] - state.city.z) < 1);
  assert.ok(camera.target[2] > camera.eye[2]);
});
