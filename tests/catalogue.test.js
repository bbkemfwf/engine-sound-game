const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const VehicleMesh = require('../vehicle-mesh.js');

test('catalogue exceeds 150 unique vehicles with varied procedural designs', () => {
  assert.ok(logic.CARS.length >= 150);
  assert.equal(new Set(logic.CARS.map((car) => car.id)).size, logic.CARS.length);
  const designs = new Set(logic.CARS.map((car) => [
    car.model.bodyStyle,
    car.model.frontDesign,
    car.model.rearDesign,
    car.model.grilleStyle,
    car.model.headlightStyle,
    car.model.taillightStyle
  ].join(':')));
  assert.ok(designs.size >= 100);
});

test('every catalogue vehicle builds a finite material-tagged mesh', () => {
  for (const car of logic.CARS) {
    const state = logic.createState(car.id, 'free-roam');
    const data = VehicleMesh.build(car, state.customization, state, logic);
    assert.equal(data.positions.length, data.normals.length, car.id);
    assert.equal(data.positions.length, data.colors.length, car.id);
    assert.equal(data.positions.length / 3, data.materials.length, car.id);
    assert.ok(data.positions.every(Number.isFinite), car.id);
    assert.ok(data.normals.every(Number.isFinite), car.id);
  }
});
