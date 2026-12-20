const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');
const Activities = require('../activities.js');
const Landmarks = require('../landmarks.js');
const VehicleMesh = require('../vehicle-mesh.js');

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
  normal.speed = 40;
  boosted.speed = 40;
  boosted.throttleBoost = 1;
  const ratio = 40 / car.maxSpeed;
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
  city.createCityState(state, { x: 90000, z: 90000, heading: 0 });
  const vehicle = state.city.traffic[1];
  vehicle.x = 90000;
  vehicle.z = 90000;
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

test('the 10000000 by 10000000 world contains all locations and remaps versioned saves', () => {
  assert.equal(city.CITY_SIZE, 10000000);
  for (const point of [...city.CITY_LOCATIONS, ...Landmarks.LANDMARKS, ...Activities.ACTIVITIES]) {
    assert.ok(point.x >= 0 && point.x <= city.CITY_SIZE, point.id);
    assert.ok(point.z >= 0 && point.z <= city.CITY_SIZE, point.id);
  }
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state, { x: 500, z: 250, heading: 0, worldSize: 1000 });
  assert.equal(state.city.x, 5000000);
  assert.equal(state.city.z, 2500000);
  const preserved = logic.createState('comet', 'free-roam');
  city.createCityState(preserved, { x: 5000, z: 2500, heading: 0 });
  assert.equal(preserved.city.x, 5000);
  assert.equal(preserved.city.z, 2500);
});

test('every vehicle has a distinct acceleration target and simulated launches match it', () => {
  assert.equal(new Set(logic.CARS.map((car) => car.zeroTo100)).size, logic.CARS.length);
  for (const id of ['comet', 'bugatti-chiron', 'ford-fiesta-st']) {
    const car = logic.getCar(id);
    const state = logic.createState(id, 'free-roam');
    let elapsed = 0;
    while (state.speed < 100 / 3.6 && elapsed < 20) {
      logic.updateState(state, { throttle: true }, 1 / 60);
      elapsed += 1 / 60;
    }
    assert.ok(Math.abs(elapsed - car.zeroTo100) < 0.25, `${id}: ${elapsed} vs ${car.zeroTo100}`);
    assert.ok(car.topSpeedKmh > 0);
  }
});

test('handbrake drifting produces visible rear-wheel slip', () => {
  const state = logic.createState('comet', 'free-roam');
  state.speed = 30;
  for (let frame = 0; frame < 30; frame += 1) logic.updateState(state, { handbrake: true, right: true }, 1 / 60);
  assert.equal(state.drifting, true);
  assert.ok(state.driftSlip < 0);
  const car = logic.getCar(state.carId);
  const still = logic.createState('comet', 'free-roam');
  const sliding = logic.createState('comet', 'free-roam');
  sliding.driftSlip = -1;
  const stillMesh = VehicleMesh.build(car, still.customization, still, logic);
  const slidingMesh = VehicleMesh.build(car, sliding.customization, sliding, logic);
  assert.notDeepEqual(stillMesh.positions, slidingMesh.positions);
  assert.ok(slidingMesh.positions.every(Number.isFinite));
});

test('generated building footprints stay off roads across the world', () => {
  for (let blockX = 0; blockX <= 4; blockX += 1) {
    for (let blockZ = 0; blockZ <= 4; blockZ += 1) {
      const features = city.getBlockFeatures(blockX, blockZ);
      for (const building of features.buildings) {
        for (let xStep = 0; xStep <= 4; xStep += 1) {
          for (let zStep = 0; zStep <= 4; zStep += 1) {
            const x = building.x + (xStep / 4 - 0.5) * building.width;
            const z = building.z + (zStep / 4 - 0.5) * building.depth;
            assert.equal(city.isRoadAt(x, z), false, `${blockX}:${blockZ}`);
          }
        }
      }
    }
  }
});
