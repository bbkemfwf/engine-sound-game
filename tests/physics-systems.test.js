const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');

function carWithDrivetrain(drivetrain) {
  return logic.CARS.find((car) => car.drivetrain === drivetrain && car.type !== 'jet');
}

test('vehicle catalogue includes all drivetrain layouts and distinct handling trims', () => {
  assert.deepEqual(new Set(logic.CARS.filter((car) => car.type !== 'jet').map((car) => car.drivetrain)), new Set(['fwd', 'rwd', 'awd']));
  assert.ok(new Set(logic.CARS.map((car) => car.handlingTrim)).size > 50);
  for (const drivetrain of ['fwd', 'rwd', 'awd']) assert.ok(carWithDrivetrain(drivetrain));
});

test('wet surface grip blends below dry grip', () => {
  const dry = logic.createState('comet', 'free-roam');
  const wet = logic.createState('comet', 'free-roam');
  wet.weather = 'rain';
  for (let index = 0; index < 10; index += 1) {
    logic.updateState(dry, {}, 0.05);
    logic.updateState(wet, {}, 0.05);
  }
  assert.ok(wet.gripLevel < dry.gripLevel);
  assert.ok(wet.gripLevel > 0.7);
});

test('ABS and traction control activate during low-grip braking and wheel slip', () => {
  const braking = logic.createState('comet', 'free-roam');
  braking.speed = 50;
  braking.weather = 'rain';
  for (let index = 0; index < 8; index += 1) logic.updateState(braking, {}, 0.05);
  logic.updateState(braking, { brake: true }, 0.05);
  assert.equal(braking.absActive, true);
  const traction = logic.createState('comet', 'free-roam');
  traction.speed = 10;
  traction.lateralVelocity = 5;
  logic.updateState(traction, { throttle: true }, 0.05);
  assert.equal(traction.tractionActive, true);
});

test('fixed-step updates are repeatable across frame partitioning', () => {
  const single = logic.createState('comet', 'time-trial');
  const partitioned = logic.createState('comet', 'time-trial');
  const input = { throttle: true, right: true };
  logic.updateState(single, input, 0.05);
  for (let index = 0; index < 3; index += 1) logic.updateState(partitioned, input, 1 / 60);
  assert.ok(Math.abs(single.progress - partitioned.progress) < 0.000001);
  assert.ok(Math.abs(single.lateral - partitioned.lateral) < 0.000001);
  assert.ok(Math.abs(single.timeLeft - partitioned.timeLeft) < 0.000001);
});

test('road collision damage has a cooldown instead of repeating every frame', () => {
  const state = logic.createState('comet', 'free-roam');
  state.speed = 20;
  state.lateral = logic.ROAD_HALF_WIDTH + 4.1;
  logic.updateState(state, {}, 0.01);
  const afterFirst = state.damage;
  logic.updateState(state, {}, 0.01);
  assert.ok(state.damage - afterFirst < 0.1);
  assert.ok(state.collisionCooldown > 0);
});
