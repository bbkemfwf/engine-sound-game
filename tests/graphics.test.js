const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const city = require('../city.js');
const { MATERIALS } = require('../materials.js');
const VehicleMesh = require('../vehicle-mesh.js');
const GameLighting = require('../lighting.js');

function createContext() {
  const gradient = { addColorStop() {} };
  const context = {
    fillCount: 0,
    createLinearGradient() { return gradient; },
    fillRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() { context.fillCount += 1; },
    stroke() {}
  };
  return context;
}

test('shared vehicle meshes carry material IDs and lighting directions stay normalized', () => {
  const car = logic.getCar('comet');
  const data = VehicleMesh.build(car, logic.createCustomization(), logic.createState(car.id, 'free-roam'), logic);
  assert.equal(data.materials.length, data.positions.length / 3);
  assert.ok(data.materials.includes(MATERIALS.PAINT_METALLIC));
  assert.ok(data.materials.includes(MATERIALS.RUBBER));
  assert.ok(data.materials.includes(MATERIALS.GLASS));
  for (const timeOfDay of ['day', 'sunset', 'night']) {
    const lighting = GameLighting.getLighting({ timeOfDay, weather: 'clear' });
    assert.ok(Math.abs(Math.hypot(...lighting.direction) - 1) < 0.000001);
  }
});

test('software renderer draws detailed city rain and road scenes', () => {
  global.window = globalThis;
  window.CityEngine = city;
  require('../software-renderer.js');
  const context = createContext();
  const canvas = { width: 960, height: 600, getContext: (type) => type === '2d' ? context : null };
  const renderer = window.EngineSoftwareRenderer.create(canvas, logic);
  const cityState = logic.createState('comet', 'free-roam');
  city.createCityState(cityState);
  cityState.timeOfDay = 'night';
  cityState.weather = 'rain';
  cityState.photo = { zoom: 1, fov: 60, orbit: 0 };
  renderer.render(cityState, {}, 0, 0);
  renderer.render(cityState, { throttle: true }, 3, 16);
  const jetState = logic.createState('fighter-jet', 'free-roam');
  city.createCityState(jetState);
  jetState.timeOfDay = 'day';
  jetState.weather = 'clear';
  jetState.altitude = 5;
  jetState.landingGear = false;
  renderer.render(jetState, { throttle: true }, 0, 16);
  const roadState = logic.createState('comet', 'time-trial');
  roadState.timeOfDay = 'day';
  roadState.weather = 'clear';
  context.fillCount = 0;
  renderer.render(roadState, { throttle: true }, 0, 32);
  const clearRoadFillCount = context.fillCount;
  context.fillCount = 0;
  roadState.weather = 'rain';
  renderer.render(roadState, { throttle: true }, 0, 32);
  assert.ok(renderer);
  assert.ok(context.fillCount > clearRoadFillCount);
});
