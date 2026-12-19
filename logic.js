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
  const CARS = [
    { id: 'comet', name: 'Comet GT', color: [0.95, 0.35, 0.08], maxSpeed: 82, acceleration: 11, handling: 1, length: 4.4, width: 2, spoiler: false },
    { id: 'nightfox', name: 'Nightfox', color: [0.45, 0.2, 0.85], maxSpeed: 78, acceleration: 10.5, handling: 1.05, length: 4.2, width: 1.9, spoiler: true },
    { id: 'blue-comet', name: 'Blue Comet', color: [0.1, 0.45, 0.95], maxSpeed: 85, acceleration: 10, handling: 0.95, length: 4.6, width: 2.05, spoiler: false },
    { id: 'green-machine', name: 'Green Machine', color: [0.1, 0.75, 0.35], maxSpeed: 74, acceleration: 12, handling: 1.1, length: 4.1, width: 1.95, spoiler: false },
    { id: 'silver-arrow', name: 'Silver Arrow', color: [0.75, 0.8, 0.85], maxSpeed: 88, acceleration: 9.5, handling: 0.9, length: 4.7, width: 2.1, spoiler: true },
    { id: 'red-rocket', name: 'Red Rocket', color: [0.9, 0.08, 0.12], maxSpeed: 80, acceleration: 11.5, handling: 1, length: 4.3, width: 2, spoiler: false },
    { id: 'sunburst', name: 'Sunburst', color: [0.95, 0.75, 0.05], maxSpeed: 76, acceleration: 11, handling: 1.08, length: 4.2, width: 1.95, spoiler: false },
    { id: 'cyan-blade', name: 'Cyan Blade', color: [0.05, 0.8, 0.85], maxSpeed: 84, acceleration: 10.2, handling: 0.98, length: 4.5, width: 2, spoiler: true },
    { id: 'pink-pulse', name: 'Pink Pulse', color: [0.95, 0.25, 0.6], maxSpeed: 72, acceleration: 12.5, handling: 1.12, length: 4, width: 1.9, spoiler: false },
    { id: 'obsidian', name: 'Obsidian', color: [0.12, 0.14, 0.18], maxSpeed: 90, acceleration: 9, handling: 0.88, length: 4.8, width: 2.15, spoiler: true }
  ];

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function getCar(carId) {
    return CARS.find((car) => car.id === carId) || CARS[0];
  }

  function isCarUnlocked(carId, ownerMode) {
    return Boolean(ownerMode) || carId === CARS[0].id;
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

  function createState(carId = CARS[0].id) {
    return {
      carId: getCar(carId).id,
      progress: 0,
      lateral: 0,
      lateralVelocity: 0,
      speed: 0,
      gear: 0,
      rpm: 900,
      timeLeft: 45,
      checkpoints: 0,
      nextCheckpoint: CHECKPOINT_INTERVAL,
      offRoad: false,
      automatic: true,
      gameOver: false,
      message: 'Reach the checkpoints before time runs out',
      messageTime: 4
    };
  }

  function shiftGear(state, direction) {
    const car = getCar(state.carId);
    state.automatic = false;
    state.gear = clamp((state.gear || 0) + direction, 1, 6);
    state.rpm = rpmFor(state.speed, state.gear, car.maxSpeed);
    return state;
  }

  function toggleTransmission(state) {
    const car = getCar(state.carId);
    state.automatic = !state.automatic;
    if (state.automatic) state.gear = automaticGear(state.speed, car.maxSpeed);
    return state;
  }

  function updateState(state, input, dt) {
    if (state.gameOver) return state;
    const step = clamp(dt, 0, 0.05);
    const car = getCar(state.carId);
    const throttle = input.throttle ? 1 : 0;
    const brake = input.brake ? 1 : 0;
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let acceleration = -0.4 - state.speed * 0.025;
    if (throttle) acceleration += car.acceleration * (1 - state.speed / car.maxSpeed);
    if (brake) acceleration -= state.speed > 0 ? 20 : 3;
    state.speed = clamp(state.speed + acceleration * step, 0, car.maxSpeed);
    state.progress += state.speed * step;
    const curveForce = (curveAt(state.progress + 4) - curveAt(state.progress)) * state.speed * step * 0.12;
    state.lateralVelocity += steer * (3.5 + state.speed * 0.09) * car.handling * step;
    state.lateralVelocity -= curveForce;
    state.lateralVelocity *= Math.pow(0.12, step);
    state.lateral += state.lateralVelocity * step;
    state.offRoad = Math.abs(state.lateral) > ROAD_HALF_WIDTH;
    if (state.offRoad) {
      state.speed = Math.max(0, state.speed - 9 * step);
      state.timeLeft -= step * 0.8;
    }
    state.timeLeft -= step;
    while (state.progress >= state.nextCheckpoint) {
      state.checkpoints += 1;
      state.nextCheckpoint += CHECKPOINT_INTERVAL;
      state.timeLeft += 15;
      state.message = `Checkpoint ${state.checkpoints}! +15 seconds`;
      state.messageTime = 2.5;
    }
    if (state.automatic) {
      state.gear = state.speed < 0.2 && !throttle ? 0 : automaticGear(state.speed, car.maxSpeed);
    }
    state.rpm = rpmFor(state.speed, state.gear, car.maxSpeed);
    state.messageTime = Math.max(0, state.messageTime - step);
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.gameOver = true;
      state.message = 'Time up! Press Enter to restart.';
    }
    return state;
  }

  return {
    GEAR_MAX_SPEEDS,
    ROAD_HALF_WIDTH,
    CHECKPOINT_INTERVAL,
    CARS,
    clamp,
    getCar,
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
