const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');
const onfoot = require('../onfoot.js');
const interiors = require('../store-interiors.js');

function footState() {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state);
  onfoot.toggleVehicle(state, city);
  return state;
}

function linkedStore(state, predicate = () => true) {
  const store = onfoot.getStores(state).find((entry) => entry.interior && predicate(entry));
  assert.ok(store);
  state.player.x = store.door.x;
  state.player.z = store.door.z;
  state.city.x = store.door.x;
  state.city.z = store.door.z;
  return store;
}

test('stores link to real building doors with sellers and interiors', () => {
  const state = footState();
  const stores = onfoot.getStores(state);
  const linked = stores.filter((store) => store.interior);
  assert.ok(linked.length > 0);
  assert.ok(linked.some((store) => store.building));
  linked.forEach((store) => {
    assert.ok(store.door && Number.isFinite(store.door.x) && Number.isFinite(store.door.z));
    assert.ok(store.interior.seller.name);
    assert.ok(store.interior.shelves.length >= 4);
  });
});

test('interior physics protects shelves while preserving the aisle and door corridor', () => {
  const interior = interiors.createInterior({ id: 'test-store', name: 'Test Store', type: 'market' }, null);
  assert.equal(interiors.collides(interior, 24, 43), false);
  assert.equal(interiors.collides(interior, 24, 20), false);
  assert.equal(interiors.collides(interior, 10, 23), true);
  assert.equal(interiors.collides(interior, 24, 49), false);
  assert.equal(interiors.collides(interior, 5, 49), true);
  assert.equal(interiors.getNearbyInteraction(interior, 24, 11).type, 'seller');
  assert.equal(interiors.getNearbyInteraction(interior, 24, 49).type, 'exit');
});

test('door entry, seller shopping, interior rendering, and exit restore the outdoor position', () => {
  const state = footState();
  const store = linkedStore(state, (entry) => onfoot.getStoreItems(entry.type).some((item) => item.kind === 'consumable'));
  const outdoor = { x: state.player.x, z: state.player.z };
  assert.equal(onfoot.getNearbyStore(state).interior, store.interior);
  assert.equal(city.enterStore(state, store), true);
  assert.equal(state.city.insideStore.store.id, store.id);
  assert.equal(interiors.collides(state.city.insideStore, state.player.x, state.player.z), false);
  const mesh = city.buildWorldMesh(state, 0);
  assert.ok(mesh.positions.length > 0);
  assert.ok(mesh.positions.every(Number.isFinite));
  state.player.x = store.interior.seller.x;
  state.player.z = store.interior.seller.z + 3;
  state.city.x = state.player.x;
  state.city.z = state.player.z;
  const seller = onfoot.getNearbyStore(state);
  assert.equal(seller.seller, true);
  assert.ok(seller.sellerName);
  const profile = logic.createProfile();
  profile.money = 5000;
  const food = onfoot.getStoreItems(store.type).find((item) => item.kind === 'consumable');
  assert.ok(food);
  assert.equal(onfoot.buy(state, food.id, profile), true);
  state.player.x = store.interior.exit.x;
  state.player.z = store.interior.exit.z;
  state.city.x = state.player.x;
  state.city.z = state.player.z;
  assert.equal(onfoot.getNearbyStore(state).exit, true);
  assert.equal(city.exitStore(state), true);
  assert.equal(state.city.insideStore, null);
  assert.deepEqual({ x: state.player.x, z: state.player.z }, outdoor);
});

test('food variety and running, trail, and racing shoe upgrades work', () => {
  const state = footState();
  const profile = logic.createProfile();
  profile.money = 10000;
  assert.ok(onfoot.getStoreItems('grocery').length >= 8);
  assert.ok(onfoot.getStoreItems('specialty-sport').some((item) => item.id === 'race-shoes'));
  state.player.stamina = 40;
  assert.equal(onfoot.buy(state, 'pizza', profile), true);
  assert.equal(onfoot.useItem(state, 'pizza', profile), true);
  assert.equal(state.player.stamina, 85);
  const startingStamina = state.player.maxStamina;
  const startingXp = profile.xp;
  assert.equal(onfoot.buy(state, 'running-shoes', profile), true);
  assert.equal(onfoot.buy(state, 'trail-shoes', profile), true);
  assert.equal(onfoot.buy(state, 'race-shoes', profile), true);
  assert.equal(state.player.maxStamina, startingStamina + 90);
  assert.equal(profile.xp, startingXp + 100);
});
