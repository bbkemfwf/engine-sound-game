const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');
const Activities = require('../activities.js');

function cityState(activityId) {
  const state = logic.createState('comet', 'free-roam');
  city.createCityState(state, { x: 500, z: 500, heading: 0 });
  if (activityId) Activities.startActivity(state, activityId);
  return state;
}

test('activity catalogue starts real city objectives', () => {
  assert.ok(Activities.ACTIVITIES.length >= 8);
  const state = cityState('street-race');
  assert.equal(state.activity.status, 'active');
  assert.equal(state.activity.target, 5);
  assert.equal(state.mode, 'free-roam');
  assert.equal(Activities.startActivity(state, 'not-real'), null);
});

test('street race validates ordered checkpoints and pays once', () => {
  const state = cityState('street-race');
  const profile = logic.createProfile();
  const definition = Activities.getActivity('street-race');
  state.speed = 10;
  for (const point of definition.route) {
    state.city.x = point[0];
    state.city.z = point[1];
    Activities.updateActivity(state, 0.01, logic, profile);
  }
  assert.equal(state.activity.status, 'complete');
  const money = profile.money;
  const xp = profile.xp;
  Activities.updateActivity(state, 0.01, logic, profile);
  assert.equal(profile.money, money);
  assert.equal(profile.xp, xp);
});

test('police pursuit requires actual distance from officers', () => {
  const state = cityState('police-pursuit');
  const definition = Activities.getActivity('police-pursuit');
  state.city.x = definition.x;
  state.city.z = definition.z;
  state.city.police.forEach((officer) => { officer.x = 0; officer.z = 0; });
  state.activity.progress = 29.99;
  Activities.updateActivity(state, 0.05, logic, logic.createProfile());
  assert.equal(state.activity.status, 'complete');
  const waiting = cityState('police-pursuit');
  waiting.city.police = [];
  const progress = waiting.activity.progress;
  Activities.updateActivity(waiting, 0.05, logic, logic.createProfile());
  assert.equal(waiting.activity.progress, progress);
});

test('driving school and collection challenges complete from real state', () => {
  const school = cityState('driving-school');
  school.speed = 20;
  school.brakeLights = true;
  school.steeringAngle = 0.2;
  school.drifting = true;
  Activities.updateActivity(school, 0.05, logic, logic.createProfile());
  assert.equal(school.activity.status, 'complete');
  const collection = cityState('collection-challenge');
  const profile = logic.createProfile();
  profile.ownedVehicles = ['comet', 'nightfox', 'blue-comet', 'green-machine', 'silver-arrow'];
  Activities.updateActivity(collection, 0.05, logic, profile);
  assert.equal(collection.activity.status, 'complete');
});

test('city includes police, parked vehicles, and recoverable incidents', () => {
  const state = cityState();
  assert.ok(state.city.police.length > 0);
  assert.ok(state.city.parkedVehicles.length > 0);
  assert.ok(state.city.incidents.length > 0);
  const incident = state.city.incidents[0];
  city.updateIncidents(state.city, state, incident.timeLeft + 1);
  assert.equal(incident.active, false);
  const officer = state.city.police[0];
  const before = Math.hypot(officer.x - state.city.x, officer.z - state.city.z);
  Activities.startActivity(state, 'police-pursuit');
  city.updatePolice(state.city, state, 0.1);
  const after = Math.hypot(officer.x - state.city.x, officer.z - state.city.z);
  assert.ok(after < before);
});
