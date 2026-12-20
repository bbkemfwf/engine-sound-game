const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');

test('the open world contains twelve connected districts', () => {
  assert.equal(city.CITY_SIZE, 10000000);
  assert.equal(city.DISTRICTS.length, 12);
  assert.equal(new Set(city.DISTRICTS.map((district) => district.id)).size, 12);
  assert.equal(city.getDistrictAt(100, 100).id, 'old-town');
  assert.equal(city.getDistrictAt(city.CITY_SIZE * 0.625, city.CITY_SIZE * 0.625).id, 'park');
});

test('the road grid connects intersections and city blocks', () => {
  assert.equal(city.isRoadAt(500, 500), true);
  assert.equal(city.isRoadAt(500, 750), true);
  assert.equal(city.isRoadAt(750, 500), true);
  assert.equal(city.isRoadAt(750, 750), false);
});

test('procedural buildings are deterministic and clear of road centers', () => {
  const first = city.getBlockFeatures(2, 3);
  const second = city.getBlockFeatures(2, 3);
  assert.deepEqual(first, second);
  first.buildings.forEach((building) => {
    assert.equal(city.isRoadAt(building.x, building.z), false);
    assert.ok(building.height > 0);
  });
});

test('city driving uses world coordinates and keeps agents in bounds', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state);
  for (let frame = 0; frame < 60; frame += 1) {
    city.updateState(state, { throttle: true, right: frame > 30 }, 1 / 60, logic);
  }
  assert.ok(state.speed > 0);
  assert.ok(state.city.z > 100 || Math.abs(state.city.x - 100) > 1);
  assert.ok(state.city.x >= 0 && state.city.x <= city.CITY_SIZE);
  assert.ok(state.city.z >= 0 && state.city.z <= city.CITY_SIZE);
  assert.equal(state.city.pedestrians.length, 140);
  assert.equal(state.city.traffic.length, 70);
  state.city.pedestrians.forEach((pedestrian) => {
    assert.ok(pedestrian.x >= 0 && pedestrian.x <= city.CITY_SIZE);
    assert.ok(pedestrian.z >= 0 && pedestrian.z <= city.CITY_SIZE);
  });
});

test('D steers right and A steers left in the city', () => {
  const rightState = logic.createState('comet', 'free-roam');
  const leftState = logic.createState('comet', 'free-roam');
  city.createCityState(rightState);
  city.createCityState(leftState);
  rightState.speed = 20;
  leftState.speed = 20;
  city.updateState(rightState, { right: true }, 1 / 60, logic);
  city.updateState(leftState, { left: true }, 1 / 60, logic);
  assert.ok(rightState.city.heading < 0);
  assert.ok(leftState.city.heading > 0);
});

test('held brake reverses in the city and releasing it stops backward motion', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state);
  const initialZ = state.city.z;
  for (let frame = 0; frame < 60; frame += 1) {
    city.updateState(state, { brake: true }, 1 / 60, logic);
  }
  assert.ok(state.speed < 0);
  assert.ok(state.city.z < initialZ);
  assert.equal(state.gear, -1);
  assert.equal(state.reverseLights, true);
  city.updateState(state, {}, 1 / 60, logic);
  assert.equal(state.speed, 0);
  assert.equal(state.reverseLights, false);
});

test('jet WASD controls ascend, descend, turn, and drift', () => {
  const state = logic.createState('fighter-jet', 'free-roam');
  city.createCityState(state);
  state.speed = 100;
  state.flightMode = true;
  state.flying = true;
  state.altitude = 10;
  const initialX = state.city.x;
  const initialHeading = state.city.heading;
  for (let frame = 0; frame < 30; frame += 1) {
    city.updateState(state, { right: true, brake: true }, 1 / 60, logic);
  }
  assert.ok(state.flightStrafe > 0);
  assert.ok(state.verticalSpeed > 0);
  assert.ok(state.city.x < initialX);
  assert.ok(state.city.heading < initialHeading);
  assert.equal(state.flightHeading, state.city.heading);
  for (let frame = 0; frame < 30; frame += 1) {
    city.updateState(state, { throttle: true }, 1 / 60, logic);
  }
  assert.ok(state.verticalSpeed < 0);
});

test('coordinate discoveries award each career location once', () => {
  const location = city.CITY_LOCATIONS[0];
  const profile = logic.createProfile();
  assert.ok(city.getNearbyLocations(location.x, location.z).some((entry) => entry.id === location.id));
  assert.equal(logic.discoverLocation(profile, location.id).id, location.id);
  assert.equal(logic.discoverLocation(profile, location.id), null);
  assert.equal(profile.discovered.length, 1);
});

test('the streamed city mesh is finite and bounded', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state);
  const mesh = city.buildWorldMesh(state);
  assert.ok(mesh.positions.length > 0);
  assert.ok(mesh.positions.length < 200000);
  mesh.positions.forEach((value) => assert.ok(Number.isFinite(value)));
});

test('rain adds puddles and animated 3D rain particles', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state);
  state.weather = 'clear';
  const clearMesh = city.buildWorldMesh(state, 1);
  state.weather = 'rain';
  const rainMesh = city.buildWorldMesh(state, 1);
  const laterRainMesh = city.buildWorldMesh(state, 2);
  assert.ok(rainMesh.positions.length > clearMesh.positions.length);
  assert.notDeepEqual(rainMesh.positions, laterRainMesh.positions);
  rainMesh.positions.forEach((value) => assert.ok(Number.isFinite(value)));
});

test('city cameras follow the vehicle in world space', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state, { x: 150, z: 250, heading: 1.2 });
  const camera = city.getCamera(state, 0, 0);
  assert.equal(camera.carX, 150);
  assert.equal(camera.carZ, 250);
  assert.equal(camera.angle, 1.2);
  camera.eye.forEach((value) => assert.ok(Number.isFinite(value)));
  camera.target.forEach((value) => assert.ok(Number.isFinite(value)));
});
