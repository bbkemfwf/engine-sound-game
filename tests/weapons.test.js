const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');
const weapons = require('../weapons.js');

function jetState() {
  const state = logic.createState('fighter-jet', 'free-roam');
  city.createCityState(state);
  state.speed = 100;
  state.flightMode = true;
  state.flying = true;
  state.altitude = 10;
  return state;
}

test('only the jet can fire weapons and the cannon has a real cooldown', () => {
  const car = logic.createState('comet', 'free-roam');
  assert.equal(weapons.fireGun(car), false);
  assert.equal(weapons.fireMissile(car), false);
  const state = jetState();
  assert.equal(weapons.fireGun(state), true);
  assert.equal(state.projectiles.length, 1);
  assert.equal(weapons.fireGun(state), false);
  const projectile = state.projectiles[0];
  const initialZ = projectile.z;
  weapons.update(state, {}, 1 / 60);
  assert.ok(projectile.z > initialZ);
  const mesh = city.buildWorldMesh(state, 0);
  assert.ok(mesh.positions.length > 0);
  assert.ok(mesh.positions.every(Number.isFinite));
});

test('missiles consume ammunition, accelerate, and reload after landing', () => {
  const state = jetState();
  assert.equal(weapons.fireMissile(state), true);
  assert.equal(state.missiles, weapons.MAX_MISSILES - 1);
  const missile = state.projectiles[0];
  const initialSpeed = missile.speed;
  weapons.update(state, {}, 0.05);
  assert.ok(missile.speed > initialSpeed);
  state.flying = false;
  state.flightMode = false;
  state.altitude = 0;
  weapons.update(state, {}, 1 / 60);
  assert.equal(state.missiles, weapons.MAX_MISSILES);
});

test('the cannon fires exactly 250 rounds and automatically reloads', () => {
  const state = jetState();
  for (let shot = 0; shot < weapons.GUN_CAPACITY; shot += 1) {
    state.gunCooldown = 0;
    assert.equal(weapons.fireGun(state), true, `shot ${shot + 1}`);
  }
  assert.equal(state.gunAmmo, 0);
  assert.equal(state.gunReloading, true);
  state.gunCooldown = 0;
  assert.equal(weapons.fireGun(state), false);
  for (let frame = 0; frame < 60; frame += 1) weapons.update(state, {}, 0.05);
  assert.equal(state.gunAmmo, weapons.GUN_CAPACITY);
  assert.equal(state.gunReloading, false);
});

test('an empty missile rack reloads automatically without landing', () => {
  const state = jetState();
  for (let shot = 0; shot < weapons.MAX_MISSILES; shot += 1) {
    state.missileCooldown = 0;
    assert.equal(weapons.fireMissile(state), true);
  }
  assert.equal(state.missiles, 0);
  assert.equal(state.missileReloading, true);
  for (let frame = 0; frame < 70; frame += 1) weapons.update(state, {}, 0.05);
  assert.equal(state.missiles, weapons.MAX_MISSILES);
  assert.equal(state.missileReloading, false);
  assert.equal(state.flying, true);
});

test('weapon impacts create visible effects and stun traffic briefly', () => {
  const state = jetState();
  const vehicle = state.city.traffic[0];
  vehicle.x = state.city.x;
  vehicle.z = state.city.z + 8;
  vehicle.stunned = 0;
  weapons.fireGun(state);
  const projectile = state.projectiles[0];
  projectile.x = vehicle.x;
  projectile.y = 1;
  projectile.z = vehicle.z;
  projectile.vx = 0;
  projectile.vy = 0;
  projectile.vz = 0;
  weapons.update(state, {}, 1 / 60);
  assert.equal(projectile.dead, true);
  assert.ok(state.weaponHits > 0);
  assert.ok(state.weaponEffects.length > 0);
  assert.ok(vehicle.stunned > 0);
});

test('grip-limited steering keeps high-speed yaw bounded and preserves direction', () => {
  const car = logic.getCar('comet');
  const right = logic.steeringYawRate(60, 1, car, 1, false);
  const left = logic.steeringYawRate(60, -1, car, 1, false);
  assert.ok(right > 0);
  assert.ok(left < 0);
  assert.ok(Math.abs(right) <= 9.81 / 60 + 0.001);
  assert.ok(Math.abs(right) < logic.steeringYawRate(10, 1, car, 1, false));
});
