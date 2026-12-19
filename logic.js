(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.EngineLogic = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const GEAR_MAX_SPEEDS = [0, 12, 22, 34, 48, 64, 82];
  const ROAD_HALF_WIDTH = 9;
  const CHECKPOINT_INTERVAL = 500;
  const MODES = ['free-roam', 'time-trial', 'drift-challenge', 'speed-challenge', 'checkpoint-race'];
  const CARS = [
    { id: 'comet', name: 'Comet GT', color: [0.95, 0.35, 0.08], maxSpeed: 100, acceleration: 15, handling: 1, length: 4.4, width: 2, spoiler: false, brake: 24, weight: 1250, grip: 1, drift: 0.45 },
    { id: 'nightfox', name: 'Nightfox', color: [0.45, 0.2, 0.85], maxSpeed: 96, acceleration: 14.5, handling: 1.05, length: 4.2, width: 1.9, spoiler: true, brake: 23, weight: 1150, grip: 1.05, drift: 0.55 },
    { id: 'blue-comet', name: 'Blue Comet', color: [0.1, 0.45, 0.95], maxSpeed: 105, acceleration: 14, handling: 0.95, length: 4.6, width: 2.05, spoiler: false, brake: 25, weight: 1350, grip: 0.95, drift: 0.4 },
    { id: 'green-machine', name: 'Green Machine', color: [0.1, 0.75, 0.35], maxSpeed: 92, acceleration: 16, handling: 1.1, length: 4.1, width: 1.95, spoiler: false, brake: 22, weight: 1100, grip: 1.1, drift: 0.65 },
    { id: 'silver-arrow', name: 'Silver Arrow', color: [0.75, 0.8, 0.85], maxSpeed: 110, acceleration: 13, handling: 0.9, length: 4.7, width: 2.1, spoiler: true, brake: 26, weight: 1400, grip: 0.9, drift: 0.35 },
    { id: 'red-rocket', name: 'Red Rocket', color: [0.9, 0.08, 0.12], maxSpeed: 98, acceleration: 15.5, handling: 1, length: 4.3, width: 2, spoiler: false, brake: 24, weight: 1300, grip: 1, drift: 0.5 },
    { id: 'sunburst', name: 'Sunburst', color: [0.95, 0.75, 0.05], maxSpeed: 94, acceleration: 15, handling: 1.08, length: 4.2, width: 1.95, spoiler: false, brake: 23, weight: 1200, grip: 1.08, drift: 0.6 },
    { id: 'cyan-blade', name: 'Cyan Blade', color: [0.05, 0.8, 0.85], maxSpeed: 108, acceleration: 14.2, handling: 0.98, length: 4.5, width: 2, spoiler: true, brake: 25, weight: 1220, grip: 0.98, drift: 0.5 },
    { id: 'pink-pulse', name: 'Pink Pulse', color: [0.95, 0.25, 0.6], maxSpeed: 90, acceleration: 17, handling: 1.12, length: 4, width: 1.9, spoiler: false, brake: 22, weight: 1050, grip: 1.12, drift: 0.7 },
    { id: 'fighter-jet', name: 'Fighter Jet', type: 'jet', cost: 1000, color: [0.3, 0.33, 0.38], maxSpeed: 160, acceleration: 24, handling: 0.85, length: 6.5, width: 2, spoiler: false, brake: 28, weight: 900, grip: 0.85, drift: 0.3 }
  ];

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function getCar(carId) {
    return CARS.find((car) => car.id === carId) || CARS[0];
  }

  function createCustomization() {
    return {
      paint: '#f97316',
      finish: 'metallic',
      rims: 'sport',
      spoiler: false,
      bodyKit: 'stock',
      engine: 0,
      brakes: 0,
      suspension: 0,
      tyres: 0
    };
  }

  function createProfile() {
    return {
      points: 0,
      jetUnlocked: false,
      money: 500,
      xp: 0,
      level: 1,
      customization: createCustomization()
    };
  }

  function hexToRgb(hex, fallback = [1, 1, 1]) {
    if (typeof hex !== 'string') return fallback;
    const match = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!match) return fallback;
    const value = parseInt(match[1], 16);
    return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
  }

  function customizationStats(car, customization = createCustomization()) {
    const engine = customization.engine || 0;
    const brakes = customization.brakes || 0;
    const suspension = customization.suspension || 0;
    const tyres = customization.tyres || 0;
    return {
      ...car,
      maxSpeed: car.maxSpeed * (1 + engine * 0.06),
      acceleration: car.acceleration * (1 + engine * 0.08),
      brake: car.brake * (1 + brakes * 0.08),
      handling: car.handling * (1 + suspension * 0.04 + tyres * 0.03),
      grip: car.grip * (1 + tyres * 0.06),
      weight: car.weight * (1 - suspension * 0.02)
    };
  }

  function purchaseUpgrade(profile, type) {
    const costs = { engine: 300, brakes: 200, suspension: 200, tyres: 200 };
    if (!costs[type] || !profile.customization) return false;
    const current = profile.customization[type] || 0;
    if (current >= 3 || profile.money < costs[type]) return false;
    profile.money -= costs[type];
    profile.customization[type] = current + 1;
    return true;
  }

  function claimReward(profile, amount) {
    const reward = Math.max(0, Math.round(amount || 0));
    profile.money += reward;
    profile.xp += reward;
    profile.level = 1 + Math.floor(profile.xp / 1000);
    return profile;
  }

  function awardCheckpointPoints(profile, count = 1) {
    profile.points += count * 100;
    return profile;
  }

  function purchaseJet(profile) {
    const jet = CARS.find((car) => car.type === 'jet');
    if (!jet || profile.jetUnlocked || profile.points < jet.cost) return false;
    profile.points -= jet.cost;
    profile.jetUnlocked = true;
    return true;
  }

  function isCarUnlocked(carId, ownerMode, profile = {}) {
    if (ownerMode || carId === CARS[0].id) return true;
    if (carId === 'fighter-jet') return Boolean(profile.jetUnlocked);
    return false;
  }

  function curveAt(distance) {
    return Math.sin(distance * 0.006) * 18 + Math.sin(distance * 0.0017) * 26;
  }

  function automaticGear(speed, maxSpeed = 82) {
    const scale = maxSpeed / 82;
    if (speed < GEAR_MAX_SPEEDS[1] * scale) return 1;
    if (speed < GEAR_MAX_SPEEDS[2] * scale) return 2;
    if (speed < GEAR_MAX_SPEEDS[3] * scale) return 3;
    if (speed < GEAR_MAX_SPEEDS[4] * scale) return 4;
    if (speed < GEAR_MAX_SPEEDS[5] * scale) return 5;
    return 6;
  }

  function rpmFor(speed, gear, maxSpeed = 82) {
    if (gear <= 0) return 900;
    const scale = maxSpeed / 82;
    const gearMaxSpeed = (GEAR_MAX_SPEEDS[gear] || GEAR_MAX_SPEEDS[6]) * scale;
    return clamp(900 + (speed / gearMaxSpeed) * 6100, 900, 7500);
  }

  function createState(carId = CARS[0].id, mode = 'checkpoint-race', customization = createCustomization()) {
    const selectedMode = MODES.includes(mode) ? mode : 'checkpoint-race';
    const times = {
      'free-roam': 9999,
      'time-trial': 60,
      'drift-challenge': 60,
      'speed-challenge': 45,
      'checkpoint-race': 45
    };
    return {
      carId: getCar(carId).id,
      mode: selectedMode,
      customization,
      progress: 0,
      lateral: 0,
      lateralVelocity: 0,
      speed: 0,
      gear: 0,
      rpm: 900,
      timeLeft: times[selectedMode],
      checkpoints: 0,
      nextCheckpoint: CHECKPOINT_INTERVAL,
      offRoad: false,
      automatic: true,
      gameOver: false,
      finished: false,
      reward: 0,
      rewardClaimed: false,
      driftScore: 0,
      drifting: false,
      damage: 0,
      suspension: 0,
      message: 'Reach the checkpoints before time runs out',
      messageTime: 4
    };
  }

  function shiftGear(state, direction) {
    const car = customizationStats(getCar(state.carId), state.customization);
    state.automatic = false;
    state.gear = clamp((state.gear || 0) + direction, 1, 6);
    state.rpm = rpmFor(state.speed, state.gear, car.maxSpeed);
    return state;
  }

  function toggleTransmission(state) {
    const car = customizationStats(getCar(state.carId), state.customization);
    state.automatic = !state.automatic;
    if (state.automatic) state.gear = automaticGear(state.speed, car.maxSpeed);
    return state;
  }

  function finishState(state, message, reward) {
    state.timeLeft = Math.max(0, state.timeLeft);
    state.gameOver = true;
    state.finished = true;
    state.reward = Math.max(0, Math.round(reward || 0));
    state.message = message;
    state.messageTime = 999;
  }

  function updateState(state, input, dt) {
    if (state.gameOver) return state;
    const step = clamp(dt, 0, 0.05);
    const car = customizationStats(getCar(state.carId), state.customization);
    const throttle = input.throttle ? 1 : 0;
    const brake = input.brake ? 1 : 0;
    const handbrake = input.handbrake ? 1 : 0;
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let acceleration = -0.25 - state.speed * 0.015;
    if (throttle) acceleration += car.acceleration * (1 - state.speed / car.maxSpeed);
    if (brake) acceleration -= state.speed > 0 ? car.brake : 3;
    if (handbrake) acceleration -= state.speed * 0.35;
    state.speed = clamp(state.speed + acceleration * step, 0, car.maxSpeed);
    state.progress += state.speed * step;
    const curveForce = (curveAt(state.progress + 4) - curveAt(state.progress)) * state.speed * step * 0.1;
    const grip = car.grip * (handbrake ? 0.25 : 1) * (state.offRoad ? 0.6 : 1) * (state.weather === 'rain' ? 0.8 : 1);
    state.lateralVelocity += steer * (3 + state.speed * 0.07) * car.handling * grip * step / (1 + state.speed * 0.01);
    state.lateralVelocity -= curveForce;
    state.lateralVelocity *= Math.pow(handbrake ? 0.35 : 0.12, step);
    state.lateral += state.lateralVelocity * step;
    state.drifting = Boolean(handbrake && Math.abs(steer) > 0 && state.speed > 10);
    if (state.drifting) {
      state.driftScore += Math.abs(state.lateralVelocity) * state.speed * step * 0.15;
      state.suspension = clamp(state.suspension + steer * step * 2, -1, 1);
    } else {
      state.suspension *= Math.pow(0.05, step);
    }
    state.offRoad = Math.abs(state.lateral) > ROAD_HALF_WIDTH;
    if (state.offRoad) {
      state.speed = Math.max(0, state.speed - 12 * step);
      state.damage = clamp(state.damage + step * 2, 0, 100);
      if (state.mode !== 'free-roam') state.timeLeft -= step * 0.8;
    }
    if (Math.abs(state.lateral) > ROAD_HALF_WIDTH + 4) {
      state.speed *= 0.85;
      state.lateralVelocity *= -0.3;
      state.damage = clamp(state.damage + 5, 0, 100);
      state.message = 'Collision!';
      state.messageTime = 1.5;
    }
    if (state.mode !== 'free-roam') state.timeLeft -= step;
    while (state.progress >= state.nextCheckpoint) {
      state.checkpoints += 1;
      state.nextCheckpoint += CHECKPOINT_INTERVAL;
      if (state.mode === 'checkpoint-race') state.timeLeft += 15;
      else if (state.mode !== 'free-roam') state.timeLeft += 5;
      state.message = `Checkpoint ${state.checkpoints}! +100 pts`;
      state.messageTime = 2.5;
    }
    if (state.automatic) {
      state.gear = state.speed < 0.2 && !throttle ? 0 : automaticGear(state.speed, car.maxSpeed);
    }
    state.rpm = rpmFor(state.speed, state.gear, car.maxSpeed);
    state.messageTime = Math.max(0, state.messageTime - step);
    if (state.mode === 'time-trial' && state.progress >= 2000) {
      finishState(state, 'Time trial complete!', 300 + state.timeLeft * 10);
    } else if (state.mode === 'speed-challenge' && state.speed >= car.maxSpeed * 0.85) {
      finishState(state, 'Speed challenge complete!', 400);
    } else if (state.mode === 'checkpoint-race' && state.checkpoints >= 5) {
      finishState(state, 'Checkpoint race complete!', 500);
    } else if (state.mode === 'drift-challenge' && state.timeLeft <= 0) {
      finishState(state, 'Drift challenge complete!', state.driftScore / 50);
    } else if (state.mode !== 'free-roam' && state.mode !== 'drift-challenge' && state.timeLeft <= 0) {
      finishState(state, 'Time up!', state.checkpoints * 50);
    }
    return state;
  }

  return {
    GEAR_MAX_SPEEDS,
    ROAD_HALF_WIDTH,
    CHECKPOINT_INTERVAL,
    MODES,
    CARS,
    clamp,
    getCar,
    createCustomization,
    createProfile,
    hexToRgb,
    customizationStats,
    purchaseUpgrade,
    claimReward,
    awardCheckpointPoints,
    purchaseJet,
    isCarUnlocked,
    curveAt,
    automaticGear,
    rpmFor,
    createState,
    shiftGear,
    toggleTransmission,
    updateState
  };
});
