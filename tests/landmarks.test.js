const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');
const Landmarks = require('../landmarks.js');

function stateAt(x, z) {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state, { x, z, heading: 0 });
  return state;
}

function stateAtLandmark(id) {
  const landmark = Landmarks.getLandmark(id);
  return stateAt(landmark.x, landmark.z);
}

test('landmark catalogue covers infrastructure and interaction types', () => {
  const types = new Set(Landmarks.LANDMARKS.map((landmark) => landmark.type));
  for (const type of ['petrol', 'dealership', 'parking', 'tunnel', 'bridge', 'roundabout', 'building', 'highway']) assert.ok(types.has(type), type);
  const bridge = Landmarks.getLandmark('bridge-waterfront');
  const roundabout = Landmarks.getLandmark('roundabout-central');
  const tunnel = Landmarks.getLandmark('tunnel-central');
  assert.equal(city.getRoadInfo(bridge.x, bridge.z).bridge, true);
  assert.equal(city.getRoadInfo(roundabout.x, roundabout.z).roundabout, true);
  assert.equal(city.getRoadInfo(tunnel.x, tunnel.z).tunnel, true);
});

test('petrol, parking, and building interactions change real state', () => {
  const petrol = stateAtLandmark('petrol-old-town');
  petrol.city.fuel = 20;
  city.interactWithLandmark(petrol);
  assert.equal(petrol.city.fuel, 100);
  const parking = stateAtLandmark('parking-central');
  city.interactWithLandmark(parking);
  assert.equal(parking.city.parked, true);
  city.updateState(parking, { throttle: true }, 0.05, logic);
  assert.equal(parking.speed, 0);
  city.interactWithLandmark(parking);
  assert.equal(parking.city.parked, false);
  const building = stateAtLandmark('building-old-town');
  city.interactWithLandmark(building);
  assert.equal(building.city.insideLandmark, 'building-old-town');
  const interior = city.buildWorldMesh(building, 0);
  assert.ok(interior.positions.length > 0);
  assert.ok(interior.positions.every(Number.isFinite));
  city.interactWithLandmark(building);
  assert.equal(building.city.insideLandmark, null);
});

test('dealership discount changes the actual purchase price', () => {
  const profile = logic.createProfile();
  profile.money = 1000000;
  const car = logic.CARS.find((entry) => entry.type !== 'jet' && entry.price > 1000 && !profile.ownedVehicles.includes(entry.id));
  const fullPrice = car.price;
  assert.equal(logic.purchaseVehicle(profile, car.id, 0.1), true);
  assert.equal(profile.money, 1000000 - Math.round(fullPrice * 0.9));
});

test('landmark meshes remain finite around every infrastructure type', () => {
  for (const landmark of Landmarks.LANDMARKS) {
    const state = stateAt(landmark.x, landmark.z);
    const mesh = city.buildWorldMesh(state, 0);
    assert.equal(mesh.positions.length / 3, mesh.materials.length, landmark.id);
    assert.ok(mesh.positions.every(Number.isFinite), landmark.id);
  }
});
