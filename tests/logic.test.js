const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');

test('automatic gear changes with speed', () => {
  assert.equal(logic.automaticGear(0), 1);
  assert.equal(logic.automaticGear(13), 2);
  assert.equal(logic.automaticGear(35), 4);
  assert.equal(logic.automaticGear(90), 6);
});

test('rpm stays within the display range', () => {
  assert.equal(logic.rpmFor(0, 0), 900);
  assert.equal(logic.rpmFor(100, 1), 7500);
  assert.equal(logic.rpmFor(20, 6), 900 + (20 / 82) * 6100);
});

test('throttle moves the car and consumes time', () => {
  const state = logic.createState();
  for (let frame = 0; frame < 60; frame += 1) {
    logic.updateState(state, { throttle: true }, 1 / 60);
  }
  assert.ok(state.speed > 0);
  assert.ok(state.progress > 0);
  assert.ok(state.timeLeft < 45);
});

test('checkpoints award score and time', () => {
  const state = logic.createState();
  state.progress = 499;
  state.speed = 20;
  logic.updateState(state, { throttle: true }, 0.05);
  assert.equal(state.checkpoints, 1);
  assert.equal(state.nextCheckpoint, 1000);
  assert.ok(state.timeLeft > 59);
});

test('off-road driving slows the car and drains extra time', () => {
  const state = logic.createState();
  state.lateral = 20;
  state.speed = 30;
  const initialTime = state.timeLeft;
  logic.updateState(state, {}, 0.05);
  assert.equal(state.offRoad, true);
  assert.ok(state.speed < 30);
  assert.ok(state.timeLeft < initialTime - 0.05);
});

test('manual shifting and transmission toggle work', () => {
  const state = logic.createState();
  logic.shiftGear(state, 1);
  assert.equal(state.automatic, false);
  assert.equal(state.gear, 1);
  logic.shiftGear(state, 1);
  assert.equal(state.gear, 2);
  logic.toggleTransmission(state);
  assert.equal(state.automatic, true);
});

test('time running out ends the game', () => {
  const state = logic.createState();
  state.timeLeft = 0.01;
  logic.updateState(state, {}, 0.05);
  assert.equal(state.gameOver, true);
  assert.equal(state.timeLeft, 0);
});

test('the garage contains at least 50 distinct vehicles', () => {
  assert.ok(logic.CARS.length >= 50);
  assert.equal(new Set(logic.CARS.map((car) => car.id)).size, logic.CARS.length);
  assert.equal(new Set(logic.CARS.map((car) => JSON.stringify(car.model))).size, logic.CARS.length);
});

test('owner mode unlocks every car', () => {
  const lockedCar = logic.CARS[1].id;
  assert.equal(logic.isCarUnlocked(lockedCar, false), false);
  assert.equal(logic.isCarUnlocked(lockedCar, true), true);
  assert.equal(logic.isCarUnlocked(logic.CARS[0].id, false), true);
});

test('selected cars use their own performance stats', () => {
  const first = logic.createState(logic.CARS[0].id);
  const last = logic.createState(logic.CARS[logic.CARS.length - 1].id);
  for (let frame = 0; frame < 60; frame += 1) {
    logic.updateState(first, { throttle: true }, 1 / 60);
    logic.updateState(last, { throttle: true }, 1 / 60);
  }
  assert.notEqual(first.speed, last.speed);
  assert.equal(last.carId, logic.CARS[logic.CARS.length - 1].id);
});

test('the last vehicle is a fighter jet costing 1000 points', () => {
  const jet = logic.CARS[logic.CARS.length - 1];
  assert.equal(jet.type, 'jet');
  assert.equal(jet.cost, 1000);
});

test('checkpoint points purchase and unlock the fighter jet', () => {
  const profile = logic.createProfile();
  logic.awardCheckpointPoints(profile, 9);
  assert.equal(profile.points, 900);
  assert.equal(logic.purchaseJet(profile), false);
  logic.awardCheckpointPoints(profile, 1);
  assert.equal(logic.purchaseJet(profile), true);
  assert.equal(profile.points, 0);
  assert.equal(profile.jetUnlocked, true);
  assert.equal(logic.isCarUnlocked('fighter-jet', false, profile), true);
});

test('upgrades improve vehicle performance and cost money', () => {
  const profile = logic.createProfile();
  const car = logic.getCar('comet');
  const before = logic.customizationStats(car, profile.customization);
  assert.equal(logic.purchaseUpgrade(profile, 'engine'), true);
  const after = logic.customizationStats(car, profile.customization);
  assert.ok(after.maxSpeed > before.maxSpeed);
  assert.ok(after.acceleration > before.acceleration);
  assert.equal(profile.money, 200);
  assert.equal(profile.customization.engine, 1);
});

test('race rewards increase money, XP, and driver level', () => {
  const profile = logic.createProfile();
  logic.claimReward(profile, 1000);
  assert.equal(profile.money, 1500);
  assert.equal(profile.xp, 1000);
  assert.equal(profile.level, 2);
});

test('handbrake steering produces drift score', () => {
  const state = logic.createState();
  state.speed = 30;
  for (let frame = 0; frame < 30; frame += 1) {
    logic.updateState(state, { throttle: true, handbrake: true, right: true }, 1 / 60);
  }
  assert.equal(state.drifting, true);
  assert.ok(state.driftScore > 0);
});

test('free roam does not drain the timer', () => {
  const state = logic.createState(logic.CARS[0].id, 'free-roam');
  const initialTime = state.timeLeft;
  logic.updateState(state, {}, 0.05);
  assert.equal(state.timeLeft, initialTime);
});

test('free roam city driving does not apply highway curve force', () => {
  const state = logic.createState(logic.CARS[0].id, 'free-roam');
  state.speed = 30;
  for (let frame = 0; frame < 60; frame += 1) {
    logic.updateState(state, {}, 1 / 60);
  }
  assert.equal(state.lateralVelocity, 0);
  assert.equal(state.lateral, 0);
});

test('held brake engages reverse and releasing it stops the car', () => {
  const state = logic.createState('comet', 'free-roam');
  for (let frame = 0; frame < 60; frame += 1) {
    logic.updateState(state, { brake: true }, 1 / 60);
  }
  assert.ok(state.speed < 0);
  assert.equal(state.gear, -1);
  assert.ok(state.progress < 0);
  assert.equal(state.reverseLights, true);
  logic.updateState(state, {}, 1 / 60);
  assert.equal(state.speed, 0);
  assert.equal(state.reverseLights, false);
});

test('jet takes off, climbs, and lands with landing gear', () => {
  const state = logic.createState('fighter-jet', 'free-roam');
  state.speed = 100;
  assert.equal(logic.toggleFlight(state), true);
  for (let frame = 0; frame < 120; frame += 1) {
    logic.updateState(state, { brake: true }, 1 / 60);
  }
  assert.equal(state.flying, true);
  assert.ok(state.altitude > 0);
  assert.equal(state.landingGear, false);
  logic.toggleFlight(state);
  for (let frame = 0; frame < 600; frame += 1) {
    logic.updateState(state, { throttle: true }, 1 / 60);
  }
  assert.equal(state.flying, false);
  assert.equal(state.altitude, 0);
  assert.equal(state.landingGear, true);
});

test('speed challenge finishes at the target speed', () => {
  const state = logic.createState(logic.CARS[0].id, 'speed-challenge');
  state.speed = logic.getCar('comet').maxSpeed;
  logic.updateState(state, {}, 0.016);
  assert.equal(state.gameOver, true);
  assert.equal(state.reward, 400);
});

test('the collection includes every vehicle class', () => {
  const classes = new Set(logic.CARS.map((car) => car.class));
  ['hypercar', 'supercar', 'jdm', 'muscle', 'luxury', 'hot-hatch', 'suv'].forEach((className) => {
    assert.ok(classes.has(className), `Missing class ${className}`);
  });
});

test('money purchases unlock regular vehicles', () => {
  const profile = logic.createProfile();
  profile.money = 100000;
  const car = logic.CARS.find((vehicle) => vehicle.class === 'supercar' && vehicle.price > 0);
  assert.equal(logic.purchaseVehicle(profile, car.id), true);
  assert.equal(profile.money, 100000 - car.price);
  assert.ok(profile.ownedVehicles.includes(car.id));
  assert.equal(logic.isCarUnlocked(car.id, false, profile), true);
});

test('discoveries award rewards and increase discovery percentage', () => {
  const profile = logic.createProfile();
  const found = logic.discoverLocations(profile, 500);
  assert.equal(found.length, 1);
  assert.ok(profile.discovered.includes('location-1'));
  assert.ok(profile.money > 500);
  assert.ok(logic.getDriverStats(profile).discoveryPercentage > 0);
});

test('achievements unlock and award rewards', () => {
  const profile = logic.createProfile();
  profile.distance = 100;
  const unlocked = logic.checkAchievements(profile);
  assert.ok(unlocked.some((achievement) => achievement.id === 'first-drive'));
  assert.ok(profile.achievements.includes('first-drive'));
  assert.ok(profile.money > 500);
});

test('rotating challenges can be completed and claimed', () => {
  const profile = logic.createProfile();
  const date = new Date('2026-01-01T00:00:00Z');
  const initial = logic.getChallengeProgress(profile, date);
  const item = initial.daily[0];
  if (item.stat === 'distance') profile.distance += item.target;
  if (item.stat === 'races') profile.races += item.target;
  if (item.stat === 'cleanRaces') profile.cleanRaces += item.target;
  if (item.stat === 'discovered') profile.discovered.push('test-location');
  const updated = logic.getChallengeProgress(profile, date);
  const challenge = updated.daily.find((entry) => entry.id === item.id);
  assert.equal(challenge.complete, true);
  const money = profile.money;
  assert.equal(logic.claimChallenge(profile, item.id, date), true);
  assert.ok(profile.money > money);
});

test('repairs cost money and clear vehicle damage', () => {
  const profile = logic.createProfile();
  profile.damage.comet = 50;
  profile.money = 1000;
  const result = logic.repairVehicle(profile, 'comet');
  assert.equal(result.success, true);
  assert.equal(result.cost, 500);
  assert.equal(profile.money, 500);
  assert.equal(profile.damage.comet, 0);
});

test('repairs use current damage and clear the saved value', () => {
  const profile = logic.createProfile();
  profile.money = 1000;
  const result = logic.repairVehicle(profile, 'comet', 50);
  assert.equal(result.success, true);
  assert.equal(result.cost, 500);
  assert.equal(profile.money, 500);
  assert.equal(profile.damage.comet, 0);
});

test('a fresh profile resets progression, unlocks, and saved city data', () => {
  const profile = logic.createProfile();
  profile.money = 99999;
  profile.xp = 5000;
  profile.points = 5000;
  profile.jetUnlocked = true;
  profile.ownedVehicles.push(logic.CARS[1].id);
  profile.discovered.push('location-1');
  profile.cityPosition = { x: 5000, z: 5000, heading: 1 };
  const fresh = logic.createProfile();
  assert.equal(fresh.money, 500);
  assert.equal(fresh.xp, 0);
  assert.equal(fresh.points, 0);
  assert.equal(fresh.jetUnlocked, false);
  assert.deepEqual(fresh.ownedVehicles, [logic.CARS[0].id]);
  assert.deepEqual(fresh.discovered, []);
  assert.equal(fresh.cityPosition, undefined);
});

test('drag races finish and record career statistics', () => {
  const state = logic.createState('comet', 'drag-race');
  state.progress = 999;
  state.speed = 20;
  logic.updateState(state, { throttle: true }, 0.05);
  assert.equal(state.gameOver, true);
  const profile = logic.createProfile();
  logic.recordRaceResult(profile, state);
  assert.equal(profile.races, 1);
  assert.equal(profile.dragWins, 1);
  assert.notEqual(profile.bestDragTime, null);
});
