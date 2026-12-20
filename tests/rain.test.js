const test = require('node:test');
const assert = require('node:assert/strict');
const rain = require('../rain.js');
const logic = require('../logic.js');
const city = require('../city.js');

function collectRain(center, time) {
  const boxes = [];
  const quads = [];
  rain.addRain({}, center, time, (data, position, size, color) => {
    boxes.push({ position, size, color });
  }, (data, a, b, c, d, color) => {
    quads.push({ points: [a, b, c, d], color });
  });
  return { boxes, quads };
}

test('3D rain creates elongated drops and ground splash geometry', () => {
  const { boxes, quads } = collectRain({ x: 500, y: 0, z: 1500 }, 1);
  assert.equal(boxes.length, rain.DROP_COUNT);
  assert.equal(quads.length, rain.SPLASH_COUNT);
  boxes.forEach((box) => {
    assert.ok(box.position.every(Number.isFinite));
    assert.ok(box.size.every(Number.isFinite));
    assert.ok(box.size[1] > box.size[0]);
    assert.ok(box.position[1] >= box.size[1] / 2);
    assert.ok(box.color.every(Number.isFinite));
  });
  quads.forEach((quad) => {
    assert.ok(quad.points.every((point) => point.every(Number.isFinite)));
    assert.ok(quad.points.every((point) => point[1] === 0.065));
  });
});

test('3D rain animates with time and follows the vehicle', () => {
  const first = collectRain({ x: 500, y: 0, z: 1500 }, 1);
  const later = collectRain({ x: 500, y: 0, z: 1500 }, 2);
  const moved = collectRain({ x: 700, y: 80, z: 1800 }, 1);
  assert.notDeepEqual(first.boxes.map((box) => box.position), later.boxes.map((box) => box.position));
  assert.notDeepEqual(first.quads.map((quad) => quad.points), later.quads.map((quad) => quad.points));
  first.boxes.forEach((box, index) => {
    assert.ok(Math.abs(moved.boxes[index].position[0] - box.position[0] - 200) < 0.000001);
    assert.ok(Math.abs(moved.boxes[index].position[2] - box.position[2] - 300) < 0.000001);
    assert.ok(moved.boxes[index].position[1] > box.position[1] + 70);
  });
});

test('city rain mesh contains animated 3D rain and remains finite', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state);
  state.weather = 'rain';
  const first = city.buildWorldMesh(state, 1);
  const later = city.buildWorldMesh(state, 2);
  assert.ok(first.positions.length > 0);
  assert.notDeepEqual(first.positions, later.positions);
  first.positions.forEach((value) => assert.ok(Number.isFinite(value)));
  first.normals.forEach((value) => assert.ok(Number.isFinite(value)));
  first.colors.forEach((value) => assert.ok(Number.isFinite(value)));
});
