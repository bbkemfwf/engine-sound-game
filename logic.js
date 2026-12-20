(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.EngineLogic = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const GEAR_MAX_SPEEDS = [0, 12, 22, 34, 48, 64, 82];
  const ZERO_TO_100_SPEED = 100 / 3.6;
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
      tint: 'stock',
      livery: 'stock',
      interior: 'stock',
      exhaust: 0,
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
    const handlingTrim = car.handlingTrim || 1;
    const zeroTo100 = (car.zeroTo100 || 6) / (1 + engine * 0.08);
    return {
      ...car,
      maxSpeed: car.maxSpeed * (1 + engine * 0.06),
      topSpeedKmh: (car.topSpeedKmh || car.maxSpeed * 3.6) * (1 + engine * 0.06),
      zeroTo100,
      acceleration: car.acceleration * (1 + engine * 0.08),
      brake: car.brake * (1 + brakes * 0.08),
      handling: car.handling * (1 + suspension * 0.04 + tyres * 0.03) * handlingTrim,
      grip: car.grip * (1 + tyres * 0.06) * handlingTrim,
      weight: car.weight * (1 - suspension * 0.02)
    };
  }

  function updateThrottleBoost(state, throttle, step) {
    const direction = throttle ? 1 : -1;
    const rate = throttle ? 0.55 : 0.8;
    state.throttleBoost = clamp((state.throttleBoost || 0) + direction * rate * step, 0, 1);
  }

  function driveForce(state, car, drivetrainTraction, speedRatio, fuelFactor = 1) {
    const targetTime = clamp(car.zeroTo100 || ZERO_TO_100_SPEED / Math.max(car.acceleration, 0.1), 1, 30);
    const targetAcceleration = ZERO_TO_100_SPEED / targetTime;
    const speed = Math.max(0, state.speed);
    const speedFade = speed <= ZERO_TO_100_SPEED ? 1 : clamp(1 - (speed - ZERO_TO_100_SPEED) / Math.max(1, car.maxSpeed - ZERO_TO_100_SPEED), 0, 1);
    const launchCompensation = 0.25 + speed * 0.015;
    const progressiveBoost = speed <= ZERO_TO_100_SPEED ? 1 : 1 + speedRatio * 0.25 + (state.throttleBoost || 0) * 0.55;
    const launchTraction = speed <= ZERO_TO_100_SPEED ? 1 : drivetrainTraction;
    return (targetAcceleration + launchCompensation) * speedFade * launchTraction * progressiveBoost * fuelFactor;
  }

  function purchaseUpgrade(profile, type) {
    const costs = { engine: 300, brakes: 200, suspension: 200, tyres: 200, exhaust: 250 };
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

  function purchaseVehicle(profile, carId, discount = 0) {
    const car = getCar(carId);
    if (car.id === CARS[0].id || isCarUnlocked(carId, false, profile)) return false;
    if (car.type === 'jet') return purchaseJet(profile);
    if (!Array.isArray(profile.ownedVehicles)) profile.ownedVehicles = [];
    const price = Math.max(0, Math.round(car.price * (1 - clamp(discount, 0, 0.5))));
    if (profile.money < price) return false;
    profile.money -= price;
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
      driftSlip: 0,
      damage: 0,
      suspension: 0,
      wheelRotation: 0,
      steeringAngle: 0,
      bodyRoll: 0,
      bodyPitch: 0,
      brakeLights: false,
      reverseLights: false,
      indicator: 0,
      blinkOn: true,
      exhaustPulse: 0,
      headlights: true,
      elapsed: 0,
      absActive: false,
      tractionActive: false,
      abs: true,
      tractionControl: true,
      gripLevel: 1,
      slip: 0,
      weightTransfer: 0,
      collisionCooldown: 0,
      altitude: 0,
      verticalSpeed: 0,
      flightStrafe: 0,
      flightHeading: 0,
      flightPitch: 0,
      flightBank: 0,
      throttleBoost: 0,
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
    state.message = state.flightMode ? 'Flight mode on — accelerate to take off; W/S pitch, A/D bank' : 'Landing sequence — descend to land';
    state.messageTime = 3;
    return true;
  }

  function updateFlight(state, input, step, car) {
    if (car.type !== 'jet') return;
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const strafe = (input.strafeRight ? 1 : 0) - (input.strafeLeft ? 1 : 0);
    const cityHeading = state.city && Number.isFinite(state.city.heading) ? state.city.heading : null;
    if (!state.flying && cityHeading !== null) state.flightHeading = cityHeading;
    if (state.flightMode && !state.flying && state.speed >= car.maxSpeed * 0.45) {
      state.flying = true;
      state.altitude = Math.max(state.altitude, 0.1);
      if (cityHeading !== null) state.flightHeading = cityHeading;
      state.message = 'Jet airborne — W/S pitch, A/D bank, Q/E strafe, Shift boost';
      state.messageTime = 3;
    }
    if (!state.flying) {
      state.altitude = 0;
      state.verticalSpeed = 0;
      state.flightStrafe = 0;
      state.flightPitch = 0;
      state.flightBank = 0;
      state.landingGear = true;
      return;
    }
    const heading = Number.isFinite(state.flightHeading) ? state.flightHeading : (cityHeading || 0);
    const speedRatio = clamp(Math.abs(state.speed) / Math.max(car.maxSpeed, 1), 0, 1);
    const targetBank = -steer * 0.48;
    state.flightBank += (targetBank - state.flightBank) * Math.min(1, step * 5);
    const turnRate = state.flightBank * (0.95 + speedRatio * 0.55) * (car.handling || 1);
    state.flightHeading = heading + turnRate * step;
    const climb = input.brake || input.handbrake ? 1 : input.throttle ? -1 : 0;
    const targetPitch = -climb * 0.24;
    state.flightPitch += (targetPitch - state.flightPitch) * Math.min(1, step * 5);
    const targetStrafe = steer * 2 + strafe * 5;
    state.flightStrafe += (targetStrafe - state.flightStrafe) * Math.min(1, step * 4);
    const verticalResponse = (input.boost ? 1.25 : 1) * (input.airBrake ? 0.55 : 1);
    const targetVerticalSpeed = climb * 10 * verticalResponse;
    state.verticalSpeed += (targetVerticalSpeed - state.verticalSpeed) * Math.min(1, step * 4);
    if (!state.flightMode) state.verticalSpeed = Math.min(state.verticalSpeed, -6);
    state.altitude = clamp(state.altitude + state.verticalSpeed * step, 0, 120);
    state.landingGear = false;
    if (state.altitude <= 0 && state.verticalSpeed <= 0) {
      state.altitude = 0;
      state.verticalSpeed = 0;
      state.flightStrafe = 0;
      state.flightPitch = 0;
      state.flightBank = 0;
      state.flying = false;
      state.flightMode = false;
      state.landingGear = true;
      if (cityHeading !== null) state.flightHeading = cityHeading;
      state.message = 'Jet landed';
      state.messageTime = 2;
    }
  }

  function updateSpeed(state, input, step, car, fuelFactor = 1) {
    const throttle = input.throttle ? 1 : 0;
    const brake = input.brake ? 1 : 0;
    const handbrake = input.handbrake ? 1 : 0;
    const speedRatio = clamp(Math.abs(state.speed) / Math.max(car.maxSpeed, 1), 0, 1);
    const drivetrain = car.drivetrain || 'awd';
    const drivetrainTraction = drivetrain === 'fwd' ? 0.92 : drivetrain === 'rwd' ? 1 : 1.06;
    const reverseAllowed = car.type !== 'jet' || (!state.flightMode && !state.flying);
    const reverseRequested = Boolean(brake && !throttle && reverseAllowed && state.speed <= 0.2);
    const jetBoost = car.type === 'jet' && state.flying && input.boost;
    const jetAirBrake = car.type === 'jet' && state.flying && input.airBrake;
    let acceleration = state.speed < 0 ? 2.5 : -0.25 - state.speed * 0.015;
    if (throttle && !reverseRequested) {
      let drive = driveForce(state, car, drivetrainTraction, speedRatio, fuelFactor);
      if (jetBoost) drive *= 1.35;
      if (state.tractionControl && Math.abs(state.lateralVelocity) > 2.5 && speedRatio < 0.8) {
        drive *= 0.72;
        state.tractionActive = true;
      }
      acceleration += drive;
    }
    if (brake) {
      if (state.speed > 0.2 || throttle || !reverseAllowed) {
        let brakeForce = car.brake;
        if (state.abs && state.speed > 0.2 && state.gripLevel < 0.95) {
          brakeForce *= 0.9;
          state.absActive = true;
        }
        acceleration -= brakeForce;
      } else {
        acceleration -= 5.5 * (1 - clamp(-state.speed / 12, 0, 1) * 0.65);
      }
    }
    if (handbrake) acceleration -= state.speed * 0.35;
    if (jetAirBrake) acceleration -= 14;
    let nextSpeed = state.speed + acceleration * step;
    if (state.speed < 0 && !brake) nextSpeed = 0;
    if (!reverseRequested && state.speed >= 0 && nextSpeed < 0 && !brake) nextSpeed = 0;
    state.speed = clamp(nextSpeed, -12, car.maxSpeed);
    if (state.speed < 0 && !brake) state.speed = 0;
    return state;
  }

  function steeringYawRate(speed, steer, car, grip, handbrake = false) {
    const absoluteSpeed = Math.abs(speed);
    if (!steer || absoluteSpeed < 0.05) return 0;
    const speedRatio = clamp(absoluteSpeed / Math.max(car.maxSpeed, 1), 0, 1);
    const steerAngle = 0.42 * (1 - speedRatio * 0.55);
    const direction = speed < -0.2 ? -1 : 1;
    const lowSpeedFactor = clamp(absoluteSpeed / 3, 0, 1);
    const target = (absoluteSpeed / 2.8) * Math.tan(steerAngle) * steer * direction * lowSpeedFactor;
    const maxLateralAcceleration = 9.81 * clamp(grip, 0.2, 1.4) * (handbrake ? 1.25 : 1);
    const maxYawRate = maxLateralAcceleration / Math.max(absoluteSpeed, 4);
    return clamp(target, -maxYawRate, maxYawRate) * (handbrake ? 1.35 : 1);
  }

  function updatePresentation(state, input, step, car, previousGear) {
    const speedRatio = clamp(Math.abs(state.speed) / Math.max(car.maxSpeed, 1), 0, 1);
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    state.elapsed = (state.elapsed || 0) + step;
    const targetSteering = -steer * 0.42 * (1 - speedRatio * 0.55);
    state.steeringAngle += (targetSteering - state.steeringAngle) * Math.min(1, step * 8);
    const wheelDiameter = (car.model && car.model.wheelSize ? car.model.wheelSize : 0.65) + (state.customization && state.customization.rims === 'large' ? 0.1 : 0);
    const wheelRadius = Math.max(0.1, wheelDiameter * 0.5);
    state.wheelRotation = ((state.wheelRotation || 0) + state.speed * step / wheelRadius) % (Math.PI * 2);
    const targetRoll = -steer * speedRatio * 0.09 * (car.handling || 1);
    const targetPitch = (input.brake ? -0.055 : input.throttle ? 0.035 : 0) * speedRatio;
    state.bodyRoll += (targetRoll - state.bodyRoll) * Math.min(1, step * 5);
    state.bodyPitch += (targetPitch - state.bodyPitch) * Math.min(1, step * 5);
    const targetDriftSlip = state.drifting ? -steer * clamp(Math.abs(state.speed) / 20, 0, 1) : 0;
    state.driftSlip += (targetDriftSlip - state.driftSlip) * Math.min(1, step * 6);
    state.brakeLights = Boolean(input.brake && state.speed > 0.2);
    state.reverseLights = state.speed < -0.2;
    state.indicator = steer;
    state.blinkOn = Math.floor(state.elapsed * 3) % 2 === 0;
    const shifted = previousGear !== undefined && previousGear !== state.gear;
    const boosting = car.type === 'jet' && state.flying && input.boost;
    state.exhaustPulse = input.throttle || boosting
      ? clamp(0.2 + speedRatio * 0.8 + (shifted ? 0.35 : 0) + (boosting ? 0.25 : 0), 0, 1)
      : Math.max(0, (state.exhaustPulse || 0) - step * 2);
    state.headlights = state.headlights !== false;
  }

  function updateStateStep(state, input, dt) {
    if (state.gameOver) return state;
    const maxDelta = Number.isFinite(state.physicsMaxDelta) ? state.physicsMaxDelta : 0.05;
    const step = clamp(dt, 0, maxDelta);
    const car = customizationStats(getCar(state.carId), state.customization);
    const previousGear = state.gear;
    const throttle = input.throttle ? 1 : 0;
    const brake = input.brake ? 1 : 0;
    const handbrake = input.handbrake ? 1 : 0;
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    updateThrottleBoost(state, throttle, step);
    state.collisionCooldown = Math.max(0, (state.collisionCooldown || 0) - step);
    state.absActive = false;
    state.tractionActive = false;
    const speedRatio = clamp(Math.abs(state.speed) / Math.max(car.maxSpeed, 1), 0, 1);
    const drivetrain = car.drivetrain || 'awd';
    const rainAmount = Number.isFinite(state.rainIntensity) ? state.rainIntensity : state.weather === 'rain' ? 1 : 0;
    const fogAmount = Number.isFinite(state.fogIntensity) ? state.fogIntensity : state.weather === 'fog' ? 1 : 0;
    const surfaceTarget = state.offRoad ? 0.55 : clamp(1 - rainAmount * 0.22 - fogAmount * 0.1, 0.55, 1);
    state.gripLevel += (surfaceTarget - state.gripLevel) * Math.min(1, step * 3);
    updateSpeed(state, input, step, car);
    updateFlight(state, input, step, car);
    const airborne = car.type === 'jet' && state.altitude > 2;
    const flightHeading = airborne && Number.isFinite(state.flightHeading) ? state.flightHeading : 0;
    state.progress += state.speed * step * (airborne ? Math.cos(flightHeading) : 1);
    if (airborne) state.lateral += Math.sin(flightHeading) * state.speed * step;
    const curveForce = !airborne && state.mode !== 'free-roam' ? (curveAt(state.progress + 4) - curveAt(state.progress)) * state.speed * step * 0.1 : 0;
    const targetTransfer = (brake ? 1 : throttle ? -0.6 : 0) * speedRatio;
    state.weightTransfer += (targetTransfer - state.weightTransfer) * Math.min(1, step * 4);
    const drivetrainGrip = drivetrain === 'fwd' ? 0.96 : drivetrain === 'rwd' ? 1 : 1.04;
    const grip = car.grip * state.gripLevel * drivetrainGrip * (handbrake ? 0.25 : 1) * (1 - Math.abs(state.weightTransfer) * 0.05);
    let steeringGrip = grip;
    if (drivetrain === 'fwd') steeringGrip *= 1 - throttle * speedRatio * 0.18;
    if (drivetrain === 'rwd') steeringGrip *= 1 + throttle * speedRatio * 0.1;
    if (drivetrain === 'awd') steeringGrip *= 1.03;
    const yawRate = steeringYawRate(state.speed, steer, car, steeringGrip, Boolean(handbrake));
    if (!airborne) state.lateralVelocity += yawRate * (2.8 + Math.abs(state.speed) * 0.08) * car.handling * step;
    if (!airborne && handbrake && steer && Math.abs(state.speed) > 10) state.lateralVelocity += steer * speedRatio * (car.drift || 0.5) * 1.1 * step;
    state.lateralVelocity -= curveForce;
    state.lateralVelocity *= Math.pow(handbrake ? 0.35 : drivetrain === 'awd' ? 0.1 : 0.12, step);
    state.lateral += (state.lateralVelocity + (airborne ? state.flightStrafe : 0)) * step;
    state.slip = clamp(Math.abs(state.lateralVelocity) / (2 + Math.abs(state.speed) * 0.15), 0, 1);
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
      if (state.collisionCooldown <= 0) {
        state.damage = clamp(state.damage + 5, 0, 100);
        state.message = 'Collision!';
        state.messageTime = 1.5;
        state.collisionCooldown = 0.5;
      }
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
    updatePresentation(state, input, step, car, previousGear);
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

  function updateState(state, input, dt) {
    const maxDelta = Number.isFinite(state.physicsMaxDelta) ? state.physicsMaxDelta : 0.05;
    let remaining = clamp(dt, 0, maxDelta);
    const fixedStep = 1 / 60;
    while (remaining > 0 && !state.gameOver) {
      const step = Math.min(fixedStep, remaining);
      updateStateStep(state, input, step);
      remaining -= step;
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
    updateThrottleBoost,
    updateSpeed,
    steeringYawRate,
    driveForce,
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
    updatePresentation,
    updateState,
    ...CareerData
  };
});
