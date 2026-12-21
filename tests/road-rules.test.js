const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../road-rules.js');
const logic = require('../logic.js');
const city = require('../city.js');

function road(overrides = {}) {
  return {
    onRoad: true,
    nearestX: 100,
    nearestZ: 600,
    verticalDistance: 3,
    horizontalDistance: 50,
    verticalHalf: 6,
    horizontalHalf: 6,
    major: false,
    roundabout: false,
    ...overrides
  };
}

test('European limits vary by district and major road', () => {
  assert.equal(rules.speedLimit('old-town', false), 30);
  assert.equal(rules.speedLimit('old-town', true), 50);
  assert.equal(rules.speedLimit('highway', false), 100);
  assert.equal(rules.speedLimit('highway', true), 120);
});

test('right-side lane checks work in both directions on vertical and horizontal roads', () => {
  const verticalRoad = road();
  assert.equal(rules.evaluate({ x: 103, z: 550, speed: 10, heading: 0, road: verticalRoad, districtId: 'old-town' }).wrongSide, false);
  assert.equal(rules.evaluate({ x: 97, z: 550, speed: 10, heading: 0, road: verticalRoad, districtId: 'old-town' }).wrongSide, true);
  assert.equal(rules.evaluate({ x: 97, z: 550, speed: 10, heading: Math.PI, road: verticalRoad, districtId: 'old-town' }).wrongSide, false);
  const horizontalRoad = road({ nearestX: 500, nearestZ: 100, verticalDistance: 50, horizontalDistance: 3 });
  assert.equal(rules.evaluate({ x: 550, z: 97, speed: 10, heading: Math.PI / 2, road: horizontalRoad, districtId: 'old-town' }).wrongSide, false);
  assert.equal(rules.evaluate({ x: 550, z: 103, speed: 10, heading: Math.PI / 2, road: horizontalRoad, districtId: 'old-town' }).wrongSide, true);
});

test('wrong-side and speeding violations warn before fines and respect cooldown', () => {
  const wrongSide = rules.evaluate({ x: 97, z: 550, speed: 5, heading: 0, road: road(), districtId: 'old-town' });
  let current = rules.createState();
  let fine = 0;
  for (let frame = 0; frame < 121; frame += 1) {
    const result = rules.update(current, wrongSide, 1 / 60);
    current = result.state;
    fine += result.fine;
  }
  assert.equal(fine, 25);
  assert.equal(current.fineCooldown > 0, true);
  const speeding = rules.evaluate({ x: 500, z: 500, speed: 30, heading: 0, road: road({ verticalDistance: 0, horizontalDistance: 0 }), districtId: 'old-town' });
  current = rules.createState();
  fine = 0;
  for (let frame = 0; frame < 181; frame += 1) {
    const result = rules.update(current, speeding, 1 / 60);
    current = result.state;
    fine += result.fine;
  }
  assert.equal(fine, 40);
});

test('sustained wrong-side city driving produces a fine event', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state, { x: 97, z: 550, heading: 0 });
  state.speed = 5;
  for (let frame = 0; frame < 150; frame += 1) city.updateState(state, { throttle: true }, 1 / 60, logic);
  assert.ok(state.city.roadFine >= 25);
  assert.equal(state.city.roadRules.wrongSide, true);
});

test('city state carries road rules and rule signs remain finite', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state);
  assert.ok(state.city.roadRules);
  assert.equal(state.city.roadFine, 0);
  state.city.traffic.forEach((vehicle) => {
    const heading = vehicle.axis === 'z' ? (vehicle.direction > 0 ? 0 : Math.PI) : (vehicle.direction > 0 ? Math.PI / 2 : -Math.PI / 2);
    const road = city.getRoadInfo(vehicle.x, vehicle.z);
    const evaluation = rules.evaluate({ x: vehicle.x, z: vehicle.z, speed: vehicle.speed, heading, road, districtId: city.getDistrictAt(vehicle.x, vehicle.z).id, major: road.major });
    assert.equal(evaluation.wrongSide, false, `AI vehicle ${vehicle.id}`);
  });
  const mesh = city.buildWorldMesh(state, 0);
  assert.ok(mesh.positions.every(Number.isFinite));
  assert.equal(rules.statusText({ active: true, wrongSide: false, speedLimit: 30 }), 'Right side · 30 km/h');
});
