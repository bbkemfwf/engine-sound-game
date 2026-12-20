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

test('jumping uses gravity and WASD turns while Q/E strafes', () => {
  const state = footState();
  const startHeading = state.player.heading;
  city.updateState(state, { right: true }, 0.05, logic);
  assert.ok(state.player.heading < startHeading);
  state.player.heading = 0;
  const startX = state.player.x;
  city.updateState(state, { strafeRight: true }, 0.05, logic);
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

test('every store format has a real item catalog', () => {
  const requiredTypes = [
    'grocery', 'market', 'hypermarket', 'convenience', 'bakery', 'butcher', 'fishmonger',
    'deli', 'liquor', 'health-food', 'farmers-market', 'department', 'big-box',
    'warehouse-club', 'discount', 'outlet', 'specialty-book', 'specialty-pharmacy',
    'specialty-toy', 'specialty-pet', 'boutique', 'flagship', 'showroom', 'thrift',
    'consignment', 'pawn', 'pop-up', 'kiosk', 'duty-free', 'specialty-jewelry',
    'specialty-sport', 'concept', 'home-improvement', 'electronics', 'office-supplies',
    'appliance-showroom', 'gun'
  ];
  const stores = onfoot.getStores();
  assert.equal(new Set(stores.map((store) => `${store.x},${store.z}`)).size, stores.length);
  stores.forEach((store) => {
    assert.equal(city.isRoadAt(store.x, store.z), false, `${store.id} is on a road`);
    assert.equal(city.isSidewalkAt(store.x, store.z), true, `${store.id} is not on a sidewalk`);
    assert.equal(city.collidesWithBuilding(store.x, store.z), false, `${store.id} is inside a building`);
  });
  requiredTypes.forEach((type) => {
    assert.ok(stores.some((store) => store.type === type), `missing store type ${type}`);
    assert.ok(onfoot.getStoreItems(type).length > 0, `empty catalog ${type}`);
  });
});

test('consumables, permanent upgrades, and collectibles persist and work', () => {
  const state = footState();
  const profile = logic.createProfile();
  profile.money = 5000;
  state.player.stamina = 10;
  assert.equal(onfoot.buy(state, 'water', profile), true);
  assert.equal(state.player.inventory.items.water, 1);
  assert.equal(onfoot.useItem(state, 'water', profile), true);
  assert.equal(state.player.stamina, 45);
  assert.equal(state.player.inventory.items.water, undefined);
  assert.equal(onfoot.useItem(state, 'water', profile), false);
  assert.equal(onfoot.buy(state, 'running-shoes', profile), true);
  assert.equal(state.player.maxStamina, 120);
  assert.equal(state.player.stamina, 120);
  assert.equal(onfoot.buy(state, 'running-shoes', profile), false);
  assert.equal(onfoot.buy(state, 'book', profile), true);
  assert.equal(profile.reputation, 20);
  assert.equal(state.player.inventory.collectibles.book, 1);
  const restored = logic.createState('comet', 'free-roam');
  city.createCityState(restored, { x: 100, z: 100, heading: 0, worldSize: city.CITY_SIZE });
  onfoot.restore(restored, state.player);
  assert.equal(restored.player.maxStamina, 120);
  assert.equal(restored.player.inventory.upgrades['running-shoes'], true);
  assert.equal(restored.player.inventory.collectibles.book, 1);
});

test('navigation produces a world-space guide line and restores its destination', () => {
  const state = footState();
  const store = onfoot.getStores().find((entry) => entry.type === 'hypermarket');
  const navigation = onfoot.setNavigation(state, store.x, store.z, store.name);
  navigation.storeId = store.id;
  const mesh = city.buildWorldMesh(state, 0);
  assert.ok(mesh.positions.length > 0);
  assert.ok(mesh.positions.every(Number.isFinite));
  state.player.x = store.x;
  state.player.z = store.z;
  onfoot.updateNavigation(state);
  assert.equal(navigation.arrived, true);
  state.onFoot = false;
  state.city.x = store.x;
  state.city.z = store.z;
  state.player.x = 0;
  state.player.z = 0;
  onfoot.updateNavigation(state);
  assert.equal(navigation.distance, 0);
  assert.equal(navigation.arrived, true);
  const restored = logic.createState('comet', 'free-roam');
  city.createCityState(restored, { x: 100, z: 100, heading: 0, worldSize: city.CITY_SIZE });
  const restoredNavigation = onfoot.setNavigation(restored, navigation.x, navigation.z, navigation.label);
  restoredNavigation.storeId = navigation.storeId;
  assert.equal(restoredNavigation.storeId, store.id);
  assert.equal(restoredNavigation.label, store.name);
  assert.ok(restoredNavigation.distance > 0);
});

test('streamed stores cover every district with safe real catalogs', () => {
  const mapStores = onfoot.getStores();
  const mapDistricts = new Set(mapStores.map((store) => city.getDistrictAt(store.x, store.z).name));
  assert.equal(mapDistricts.size, city.DISTRICTS.length);
  city.DISTRICTS.forEach((district) => {
    assert.ok(mapStores.some((store) => store.procedural && city.getDistrictAt(store.x, store.z).name === district.name), district.name);
  });
  const coveredDistricts = new Set();
  city.DISTRICTS.forEach((district) => {
    const state = logic.createState('comet', 'free-roam');
    city.createCityState(state, {
      x: (district.minX + district.maxX) / 2,
      z: (district.minZ + district.maxZ) / 2,
      heading: 0,
      worldSize: city.CITY_SIZE
    });
    const stores = onfoot.getStores(state).filter((store) => store.procedural);
    assert.ok(stores.length > 0, `no streamed stores in ${district.name}`);
    stores.forEach((store) => {
      assert.equal(city.isRoadAt(store.x, store.z), false, store.id);
      assert.equal(city.isSidewalkAt(store.x, store.z), true, store.id);
      assert.equal(city.collidesWithBuilding(store.x, store.z), false, store.id);
      assert.ok(onfoot.getStoreItems(store.type).length > 0, store.type);
      coveredDistricts.add(store.district);
    });
    const repeated = onfoot.getStores(state).filter((store) => store.procedural).map((store) => store.id);
    assert.deepEqual(repeated, stores.map((store) => store.id));
  });
  assert.equal(coveredDistricts.size, city.DISTRICTS.length);
});

test('streamed stores follow travel and remain interactable', () => {
  const state = footState();
  const initialStores = onfoot.getStores(state).filter((store) => store.procedural);
  assert.ok(initialStores.length > 0);
  const target = initialStores[0];
  state.player.x = target.x;
  state.player.z = target.z;
  state.city.x = target.x;
  state.city.z = target.z;
  assert.equal(onfoot.getNearbyStore(state).id, target.id);
  const initialIds = initialStores.map((store) => store.id);
  state.city.x += city.BLOCK_SIZE;
  state.city.z += city.BLOCK_SIZE;
  state.player.x = state.city.x;
  state.player.z = state.city.z;
  const nextIds = onfoot.getStores(state).filter((store) => store.procedural).map((store) => store.id);
  assert.notDeepEqual(nextIds, initialIds);
  assert.ok(nextIds.some((id) => !initialIds.includes(id)));
});
