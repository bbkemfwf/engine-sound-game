const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');
const VehicleMesh = require('../vehicle-mesh.js');

function flyingJet(mode = 'free-roam') {
  const state = logic.createState('fighter-jet', mode);
  if (mode === 'free-roam') city.createCityState(state);
  state.speed = 100;
  state.flightMode = true;
  state.flying = true;
  state.altitude = 10;
  return state;
}

test('jet banking turns the aircraft and Q/E produces independent strafing', () => {
  const state = flyingJet();
  const initialHeading = state.flightHeading;
  for (let frame = 0; frame < 30; frame += 1) logic.updateState(state, { right: true }, 1 / 60);
  assert.ok(state.flightBank < 0);
  assert.ok(state.flightHeading < initialHeading);
  assert.ok(state.flightStrafe > 0);
  const strafing = flyingJet();
  for (let frame = 0; frame < 30; frame += 1) logic.updateState(strafing, { strafeRight: true }, 1 / 60);
  assert.ok(strafing.flightStrafe > state.flightStrafe);
});

test('jet afterburner and air-brake change real flight speed', () => {
  const normal = flyingJet('time-trial');
  const boosted = flyingJet('time-trial');
  const braked = flyingJet('time-trial');
  logic.updateState(normal, { throttle: true }, 0.05);
  logic.updateState(boosted, { throttle: true, boost: true }, 0.05);
  logic.updateState(braked, { throttle: true, airBrake: true }, 0.05);
  assert.ok(boosted.speed > normal.speed);
  assert.ok(braked.speed < normal.speed);
});

test('jet pitch and bank visibly rotate the aircraft mesh', () => {
  const car = logic.getCar('fighter-jet');
  const level = logic.createState('fighter-jet', 'free-roam');
  const attitude = logic.createState('fighter-jet', 'free-roam');
  attitude.flightPitch = 0.24;
  attitude.flightBank = -0.48;
  const levelMesh = VehicleMesh.build(car, level.customization, level, logic);
  const attitudeMesh = VehicleMesh.build(car, attitude.customization, attitude, logic);
  assert.notDeepEqual(levelMesh.positions, attitudeMesh.positions);
  assert.ok(attitudeMesh.positions.every(Number.isFinite));
  assert.ok(attitudeMesh.normals.every(Number.isFinite));
});
