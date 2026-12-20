const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');
const onfoot = require('../onfoot.js');

function footState() {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state);
  assert.equal(onfoot.toggleVehicle(state, city), true);
  return state;
}

test('F-style exit preserves the parked car and walking moves the player', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state);
  const parked = { x: state.city.x, z: state.city.z };
  assert.equal(onfoot.toggleVehicle(state, city), true);
  assert.equal(state.onFoot, true);
  assert.deepEqual(state.city.parkedPosition, { x: parked.x, z: parked.z, heading: 0 });
  const startZ = state.player.z;
  city.updateState(state, { throttle: true }, 0.05, logic);
  assert.ok(state.player.z > startZ);
  assert.equal(state.city.x, state.player.x);
  const camera = city.getCamera(state, 0, 0);
  assert.equal(camera.carX, parked.x);
  assert.equal(camera.carZ, parked.z);
  assert.ok(camera.eye.every(Number.isFinite));
  assert.equal(onfoot.toggleVehicle(state, city), true);
  assert.equal(state.onFoot, false);
  assert.equal(state.city.x, parked.x);
  assert.equal(state.city.z, parked.z);
});

test('sprinting consumes stamina and walking regenerates it', () => {
  const state = footState();
  for (let frame = 0; frame < 60; frame += 1) city.updateState(state, { throttle: true, boost: true }, 1 / 60, logic);
  assert.ok(state.player.stamina < 100);
  const drained = state.player.stamina;
  for (let frame = 0; frame < 60; frame += 1) city.updateState(state, {}, 1 / 60, logic);
  assert.ok(state.player.stamina > drained);
});

test('jumping uses gravity and A/D strafes relative to mouse look', () => {
  const state = footState();
  const startX = state.player.x;
  city.updateState(state, { right: true }, 0.05, logic);
  assert.ok(state.player.x > startX);
  state.player.heading = 0;
  state.player.y = 0;
  state.player.verticalVelocity = 0;
  city.updateState(state, { jumpQueued: true }, 0.05, logic);
  assert.ok(state.player.y > 0);
  for (let frame = 0; frame < 60; frame += 1) city.updateState(state, {}, 1 / 60, logic);
  assert.equal(state.player.y, 0);
});

test('stores sell weapons and ammo, equip items, reload, and restore stamina', () => {
  const state = footState();
  const profile = logic.createProfile();
  profile.money = 5000;
  assert.equal(onfoot.buy(state, 'smg', profile), true);
  assert.equal(profile.money, 4400);
  assert.ok(state.player.inventory.owned.includes('smg'));
  assert.equal(onfoot.buy(state, 'smg-ammo', profile), true);
  assert.equal(state.player.inventory.ammo.smg, 30);
  assert.equal(onfoot.equip(state, 'smg'), true);
  state.player.magazine.smg = 0;
  assert.equal(onfoot.reload(state), true);
  for (let frame = 0; frame < 30; frame += 1) onfoot.updateState(state, {}, 0.05, logic, city);
  assert.equal(state.player.magazine.smg, 30);
  assert.equal(state.player.inventory.ammo.smg, 0);
  state.player.stamina = 20;
  state.player.health = 50;
  assert.equal(onfoot.buy(state, 'energy', profile), true);
  assert.equal(state.player.stamina, 100);
  assert.equal(state.player.health, 100);
});

test('shots use segment collision and eliminate a pedestrian once', () => {
  const state = footState();
  const pedestrian = state.city.pedestrians[0];
  pedestrian.x = state.player.x;
  pedestrian.z = state.player.z + 5;
  pedestrian.active = true;
  pedestrian.down = false;
  state.player.heading = 0;
  state.player.fireCooldown = 0;
  assert.equal(onfoot.fire(state), true);
  for (let frame = 0; frame < 3; frame += 1) onfoot.updateState(state, {}, 0.05, logic, city);
  assert.equal(pedestrian.down, true);
  assert.equal(state.player.kills, 1);
  const mesh = city.buildWorldMesh(state, 0);
  assert.ok(mesh.positions.every(Number.isFinite));
});

test('map navigation identifies stores and reports distance and direction', () => {
  const state = footState();
  const store = onfoot.getStores()[0];
  const navigation = onfoot.setNavigation(state, store.x, store.z, store.name);
  assert.equal(navigation.label, store.name);
  assert.ok(navigation.distance >= 0);
  assert.ok(navigation.direction.length > 0);
  assert.match(onfoot.getNavigationText(state), /Old Town Guns/);
  assert.ok(onfoot.getStores().some((entry) => entry.type === 'market'));
});

test('on-foot inventory, position, and parked car survive restoration', () => {
  const state = footState();
  state.player.inventory.owned.push('smg');
  state.player.inventory.ammo.smg = 30;
  state.player.magazine.smg = 20;
  state.player.stamina = 42;
  state.player.x = 120;
  state.player.z = 120;
  state.city.x = 120;
  state.city.z = 120;
  const restored = logic.createState('comet', 'free-roam');
  city.createCityState(restored, { x: 100, z: 100, heading: 0, worldSize: city.CITY_SIZE });
  onfoot.restore(restored, { ...state.player, onFoot: true });
  assert.equal(restored.onFoot, true);
  assert.equal(restored.player.stamina, 42);
  assert.equal(restored.player.inventory.ammo.smg, 30);
  assert.deepEqual(restored.city.parkedPosition, { x: 100, z: 100, heading: 0 });
  assert.equal(restored.city.x, 120);
});

test('pedestrians remain on sidewalks during streaming and movement', () => {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state);
  for (let frame = 0; frame < 600; frame += 1) city.updateAmbient(state, 1 / 60);
  state.city.pedestrians.forEach((pedestrian) => {
    assert.equal(city.isRoadAt(pedestrian.x, pedestrian.z), false, `pedestrian ${pedestrian.id}`);
    assert.equal(city.isSidewalkAt(pedestrian.x, pedestrian.z), true, `pedestrian ${pedestrian.id}`);
  });
});
