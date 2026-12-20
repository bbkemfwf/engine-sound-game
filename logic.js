(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.EngineLogic = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const GEAR_MAX_SPEEDS = [0, 12, 22, 34, 48, 64, 82];
  const ROAD_HALF_WIDTH = 9;
  const CHECKPOINT_INTERVAL = 500;
  const MODES = ['free-roam', 'time-trial', 'drift-challenge', 'speed-challenge', 'checkpoint-race', 'drag-race'];
  const VehicleData = root.VehicleData || (typeof require === 'function' ? require('./vehicles.js') : null);
  const CareerData = root.CareerData || (typeof require === 'function' ? require('./career.js') : null);
  if (!VehicleData || !CareerData) throw new Error('Game data failed to load');
  const CARS = VehicleData.VEHICLES;
  const SOUND_PROFILES = VehicleData.SOUND_PROFILES;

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
      ...CareerData.createCareerProfile(),
      points: 0,
      jetUnlocked: false,
      money: 500,
      xp: 0,
      level: 1,
      ownedVehicles: [CARS[0].id],
      carPaints: { [CARS[0].id]: '#f97316' },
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

  function rgbToHex(color) {
    return `#${color.map((channel) => Math.round(clamp(channel, 0, 1) * 255).toString(16).padStart(2, '0')).join('')}`;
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
    const owned = Array.isArray(profile.ownedVehicles) ? profile.ownedVehicles : [];
    if (carId === 'fighter-jet') return Boolean(profile.jetUnlocked) || owned.includes(carId);
    return owned.includes(carId);
  }

  function purchaseVehicle(profile, carId) {
    const car = getCar(carId);
    if (car.id === CARS[0].id || isCarUnlocked(carId, false, profile)) return false;
    if (car.type === 'jet') return purchaseJet(profile);
    if (!Array.isArray(profile.ownedVehicles)) profile.ownedVehicles = [];
    if (profile.money < car.price) return false;
    profile.money -= car.price;
    profile.ownedVehicles.push(car.id);
    return true;
  }

  function curveAt(distance) {
    return Math.sin(distance * 0.006) * 18 + Math.sin(distance * 0.0017) * 26;
  }

  function automaticGear(speed, maxSpeed = 82) {
    const scale = maxSpeed / 82;
    const absoluteSpeed = Math.abs(speed);
    if (absoluteSpeed < GEAR_MAX_SPEEDS[1] * scale) return 1;
    if (absoluteSpeed < GEAR_MAX_SPEEDS[2] * scale) return 2;
    if (absoluteSpeed < GEAR_MAX_SPEEDS[3] * scale) return 3;
    if (absoluteSpeed < GEAR_MAX_SPEEDS[4] * scale) return 4;
    if (absoluteSpeed < GEAR_MAX_SPEEDS[5] * scale) return 5;
    return 6;
  }

  function rpmFor(speed, gear, maxSpeed = 82) {
    if (gear === 0) return 900;
    const scale = maxSpeed / 82;
    const gearIndex = gear < 0 ? 1 : gear;
    const gearMaxSpeed = (GEAR_MAX_SPEEDS[gearIndex] || GEAR_MAX_SPEEDS[6]) * scale;
    return clamp(900 + (Math.abs(speed) / gearMaxSpeed) * 6100, 900, 7500);
  }

  function createState(carId = CARS[0].id, mode = 'checkpoint-race', customization = createCustomization()) {
    const selectedMode = MODES.includes(mode) ? mode : 'checkpoint-race';
    const times = {
      'free-roam': 9999,
      'time-trial': 60,
      'drift-challenge': 60,
      'speed-challenge': 45,
      'checkpoint-race': 45,
      'drag-race': 30
    };
    return {
      carId: getCar(carId).id,
      carClass: getCar(carId).class,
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
      altitude: 0,
      verticalSpeed: 0,
      flightStrafe: 0,
      landingGear: getCar(carId).type === 'jet',
      flightMode: false,
      flying: false,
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

  function toggleFlight(state) {
    if (getCar(state.carId).type !== 'jet') return false;
    state.flightMode = !state.flightMode;
    if (!state.flightMode && !state.flying) state.landingGear = true;
    state.message = state.flightMode ? 'Flight mode on — accelerate to take off' : 'Landing sequence — descend to land';
    state.messageTime = 3;
    return true;
  }

  function updateFlight(state, input, step, car) {
    if (car.type !== 'jet') return;
    if (state.flightMode && !state.flying && state.speed >= car.maxSpeed * 0.45) {
      state.flying = true;
      state.altitude = Math.max(state.altitude, 0.1);
      state.message = 'Jet airborne — W down, S up, A/D sides';
      state.messageTime = 3;
    }
    if (!state.flying) {
      state.altitude = 0;
      state.verticalSpeed = 0;
      state.flightStrafe = 0;
      state.landingGear = true;
      return;
    }
    const climb = input.brake || input.handbrake ? 1 : input.throttle ? -1 : 0;
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const targetStrafe = steer * 12;
    state.flightStrafe += (targetStrafe - state.flightStrafe) * Math.min(1, step * 4);
    const targetVerticalSpeed = climb * 10;
    state.verticalSpeed += (targetVerticalSpeed - state.verticalSpeed) * Math.min(1, step * 4);
    if (!state.flightMode) state.verticalSpeed = Math.min(state.verticalSpeed, -6);
    state.altitude = clamp(state.altitude + state.verticalSpeed * step, 0, 80);
    state.landingGear = false;
    if (state.altitude <= 0 && state.verticalSpeed <= 0) {
      state.altitude = 0;
      state.verticalSpeed = 0;
      state.flightStrafe = 0;
      state.flying = false;
      state.flightMode = false;
      state.landingGear = true;
      state.message = 'Jet landed';
      state.messageTime = 2;
    }
  }

  function updateState(state, input, dt) {
    if (state.gameOver) return state;
    const maxDelta = Number.isFinite(state.physicsMaxDelta) ? state.physicsMaxDelta : 0.05;
    const step = clamp(dt, 0, maxDelta);
    const car = customizationStats(getCar(state.carId), state.customization);
    const throttle = input.throttle ? 1 : 0;
    const brake = input.brake ? 1 : 0;
    const handbrake = input.handbrake ? 1 : 0;
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let acceleration = -0.25 - state.speed * 0.015;
    if (throttle) acceleration += car.acceleration * (1 - state.speed / car.maxSpeed);
    if (brake) acceleration -= state.speed > 0.2 ? car.brake : 3;
    if (handbrake) acceleration -= state.speed * 0.35;
    state.speed = clamp(state.speed + acceleration * step, -car.maxSpeed * 0.25, car.maxSpeed);
    updateFlight(state, input, step, car);
    const airborne = car.type === 'jet' && state.altitude > 2;
    state.progress += state.speed * step;
    const curveForce = !airborne && state.mode !== 'free-roam' ? (curveAt(state.progress + 4) - curveAt(state.progress)) * state.speed * step * 0.1 : 0;
    const grip = car.grip * (handbrake ? 0.25 : 1) * (state.offRoad ? 0.6 : 1) * (state.weather === 'rain' ? 0.8 : 1);
    const steeringDirection = state.speed < -0.2 ? -1 : 1;
    if (!airborne) state.lateralVelocity += steer * steeringDirection * (3 + Math.abs(state.speed) * 0.07) * car.handling * grip * step / (1 + Math.abs(state.speed) * 0.01);
    state.lateralVelocity -= curveForce;
    state.lateralVelocity *= Math.pow(handbrake ? 0.35 : 0.12, step);
    state.lateral += (state.lateralVelocity + (airborne ? state.flightStrafe : 0)) * step;
    state.drifting = Boolean(!airborne && handbrake && Math.abs(steer) > 0 && Math.abs(state.speed) > 10);
    if (state.drifting) {
      state.driftScore += Math.abs(state.lateralVelocity) * Math.abs(state.speed) * step * 0.15;
      state.suspension = clamp(state.suspension + steer * step * 2, -1, 1);
    } else {
      state.suspension *= Math.pow(0.05, step);
    }
    state.offRoad = !airborne && Math.abs(state.lateral) > ROAD_HALF_WIDTH;
    if (state.offRoad) {
      state.speed *= Math.pow(0.85, step);
      state.damage = clamp(state.damage + step * 2, 0, 100);
      if (state.mode !== 'free-roam') state.timeLeft -= step * 0.8;
    }
    if (!airborne && Math.abs(state.lateral) > ROAD_HALF_WIDTH + 4) {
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
      state.gear = state.speed < -0.2 ? -1 : state.speed < 0.2 && !throttle ? 0 : automaticGear(state.speed, car.maxSpeed);
    }
    state.rpm = rpmFor(state.speed, state.gear, car.maxSpeed);
    state.messageTime = Math.max(0, state.messageTime - step);
    if (state.mode === 'time-trial' && state.progress >= 2000) {
      finishState(state, 'Time trial complete!', 300 + state.timeLeft * 10);
    } else if (state.mode === 'drag-race' && state.progress >= 1000) {
      finishState(state, 'Drag race complete!', Math.max(100, 1000 - state.timeLeft * 10));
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
    SOUND_PROFILES,
    clamp,
    getCar,
    createCustomization,
    createProfile,
    hexToRgb,
    rgbToHex,
    customizationStats,
    purchaseUpgrade,
    claimReward,
    awardCheckpointPoints,
    purchaseJet,
    purchaseVehicle,
    isCarUnlocked,
    curveAt,
    automaticGear,
    rpmFor,
    createState,
    shiftGear,
    toggleTransmission,
    toggleFlight,
    updateFlight,
    updateState,
    ...CareerData
  };
});
