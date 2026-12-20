const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');
const Activities = require('../activities.js');
const Landmarks = require('../landmarks.js');

test('wheel steering follows turn direction and rotation matches wheel radius', () => {
  const car = logic.getCar('comet');
  const right = logic.createState('comet', 'free-roam');
  const left = logic.createState('comet', 'free-roam');
  logic.updatePresentation(right, { right: true }, 0.1, car);
  logic.updatePresentation(left, { left: true }, 0.1, car);
  assert.ok(right.steeringAngle < 0);
  assert.ok(left.steeringAngle > 0);
  const rolling = logic.createState('comet', 'free-roam');
  rolling.speed = 10;
  logic.updatePresentation(rolling, {}, 1, car);
  const expected = (10 / (car.model.wheelSize * 0.5)) % (Math.PI * 2);
  assert.ok(Math.abs(rolling.wheelRotation - expected) < 0.000001);
});

test('sustained throttle builds a stronger progressive drive force', () => {
  const car = logic.customizationStats(logic.getCar('comet'), logic.createCustomization());
  const normal = logic.createState('comet', 'free-roam');
  const boosted = logic.createState('comet', 'free-roam');
  normal.speed = 20;
  boosted.speed = 20;
  boosted.throttleBoost = 1;
  const ratio = 20 / car.maxSpeed;
  assert.ok(logic.driveForce(boosted, car, 1, ratio) > logic.driveForce(normal, car, 1, ratio));
  logic.updateThrottleBoost(normal, true, 1);
  assert.ok(normal.throttleBoost > 0);
  logic.updateThrottleBoost(normal, false, 1);
  assert.ok(normal.throttleBoost < 0.55);
});

test('AI traffic uses varied catalogue models at 1:1 scale', () => {
  const state = logic.createState('comet', 'free-roam');
  state.aiVehicleIds = ['nightfox', 'comet'];
  city.createCityState(state);
  const models = new Set(state.city.traffic.map((vehicle) => vehicle.carId));
  assert.ok(models.size >= 20);
  assert.ok(state.city.traffic.some((vehicle) => vehicle.carId === 'nightfox'));
  state.city.traffic.forEach((vehicle) => {
    assert.equal(vehicle.scale, 1);
    assert.notEqual(logic.getCar(vehicle.carId).type, 'jet');
  });
  const withTraffic = city.buildWorldMesh(state, 0);
  state.city.traffic.forEach((vehicle) => { vehicle.active = false; });
  const withoutTraffic = city.buildWorldMesh(state, 0);
  assert.ok(withTraffic.positions.length > withoutTraffic.positions.length);
  assert.ok(withTraffic.positions.every(Number.isFinite));
});

test('traffic contact stops the player and applies damage once', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state, { x: 900, z: 900, heading: 0 });
  const vehicle = state.city.traffic[0];
  vehicle.x = 900;
  vehicle.z = 900;
  vehicle.speed = 0;
  state.speed = 20;
  city.updateTraffic(state.city, state, 1 / 60);
  assert.equal(state.speed, 0);
  assert.ok(state.damage > 0);
  assert.ok(state.city.collisionCooldown > 0);
  assert.match(state.message, /stopped/);
});

test('jet steering yaws the aircraft and road-mode flight follows its heading', () => {
  const cityState = logic.createState('fighter-jet', 'free-roam');
  city.createCityState(cityState);
  cityState.speed = 100;
  cityState.flightMode = true;
  cityState.flying = true;
  cityState.altitude = 10;
  const initialHeading = cityState.city.heading;
  for (let frame = 0; frame < 30; frame += 1) city.updateState(cityState, { right: true }, 1 / 60, logic);
  assert.ok(cityState.city.heading < initialHeading);
  assert.equal(cityState.flightHeading, cityState.city.heading);
  assert.equal(city.getCamera(cityState, 0, 0).angle, cityState.city.heading);
  const roadState = logic.createState('fighter-jet', 'time-trial');
  roadState.speed = 100;
  roadState.flightMode = true;
  roadState.flying = true;
  roadState.altitude = 10;
  logic.updateState(roadState, { right: true }, 0.05);
  assert.ok(roadState.flightHeading < 0);
});

test('the 1000 by 1000 world contains all locations and remaps legacy saves', () => {
  assert.equal(city.CITY_SIZE, 1000);
  for (const point of [...city.CITY_LOCATIONS, ...Landmarks.LANDMARKS, ...Activities.ACTIVITIES]) {
    assert.ok(point.x >= 0 && point.x <= city.CITY_SIZE, point.id);
    assert.ok(point.z >= 0 && point.z <= city.CITY_SIZE, point.id);
  }
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state, { x: 5000, z: 2500, heading: 0 });
  assert.equal(state.city.x, 500);
  assert.equal(state.city.z, 250);
});
