const test = require('node:test');
const assert = require('node:assert/strict');
const Lighting = require('../lighting.js');
const logic = require('../logic.js');
const RoadMesh = require('../road-mesh.js');
const city = require('../city.js');

test('continuous solar time produces distinct periods and normalized light directions', () => {
  assert.equal(Lighting.getPeriod(0), 'night');
  assert.equal(Lighting.getPeriod(720), 'day');
  assert.equal(Lighting.getPeriod(1080), 'sunset');
  const midnight = Lighting.getLighting({ timeMinutes: 0, weather: 'clear' });
  const noon = Lighting.getLighting({ timeMinutes: 720, weather: 'clear' });
  assert.notDeepEqual(midnight.direction, noon.direction);
  assert.ok(noon.exposure > midnight.exposure);
  for (const lighting of [midnight, noon]) assert.ok(Math.abs(Math.hypot(...lighting.direction) - 1) < 0.000001);
});

test('rain and fog intensities blend wetness and visibility independently', () => {
  const rain = Lighting.getLighting({ timeOfDay: 'day', weather: 'rain', rainIntensity: 0.5, fogIntensity: 0 });
  const fog = Lighting.getLighting({ timeOfDay: 'day', weather: 'fog', rainIntensity: 0, fogIntensity: 0.5 });
  assert.equal(rain.wetness, 0.5);
  assert.equal(rain.fogIntensity, 0);
  assert.equal(fog.wetness, 0.175);
  assert.equal(fog.rainIntensity, 0);
  assert.ok(fog.fogAmount > 0);
});

test('rain geometry scales with transition intensity in road and city meshes', () => {
  const road = logic.createState('comet', 'time-trial');
  road.weather = 'rain';
  road.rainIntensity = 0.25;
  const lightRoad = RoadMesh.build(road, logic, 0);
  road.rainIntensity = 1;
  const fullRoad = RoadMesh.build(road, logic, 0);
  assert.ok(fullRoad.positions.length > lightRoad.positions.length);
  const cityState = logic.createState('comet', 'free-roam');
  city.createCityState(cityState);
  cityState.weather = 'rain';
  cityState.rainIntensity = 0.25;
  const lightCity = city.buildWorldMesh(cityState, 0);
  cityState.rainIntensity = 1;
  const fullCity = city.buildWorldMesh(cityState, 0);
  assert.ok(fullCity.positions.length > lightCity.positions.length);
});
