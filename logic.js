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

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function curveAt(distance) {
    return Math.sin(distance * 0.006) * 18 + Math.sin(distance * 0.0017) * 26;
  }

  function automaticGear(speed) {
    if (speed < GEAR_MAX_SPEEDS[1]) return 1;
    if (speed < GEAR_MAX_SPEEDS[2]) return 2;
    if (speed < GEAR_MAX_SPEEDS[3]) return 3;
    if (speed < GEAR_MAX_SPEEDS[4]) return 4;
    if (speed < GEAR_MAX_SPEEDS[5]) return 5;
    return 6;
  }

  function rpmFor(speed, gear) {
    if (gear <= 0) return 900;
    const maxSpeed = GEAR_MAX_SPEEDS[gear] || GEAR_MAX_SPEEDS[6];
    return clamp(900 + (speed / maxSpeed) * 6100, 900, 7500);
  }

  function createState() {
    return {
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
    state.automatic = false;
    state.gear = clamp((state.gear || 0) + direction, 1, 6);
    state.rpm = rpmFor(state.speed, state.gear);
    return state;
  }

  function toggleTransmission(state) {
    state.automatic = !state.automatic;
    if (state.automatic) state.gear = automaticGear(state.speed);
    return state;
  }

  function updateState(state, input, dt) {
    if (state.gameOver) return state;
    const step = clamp(dt, 0, 0.05);
    const throttle = input.throttle ? 1 : 0;
    const brake = input.brake ? 1 : 0;
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let acceleration = -0.4 - state.speed * 0.025;
    if (throttle) acceleration += 11 * (1 - state.speed / 82);
    if (brake) acceleration -= state.speed > 0 ? 20 : 3;
    state.speed = clamp(state.speed + acceleration * step, 0, 82);
    state.progress += state.speed * step;
    const curveForce = (curveAt(state.progress + 4) - curveAt(state.progress)) * state.speed * step * 0.12;
    state.lateralVelocity += steer * (3.5 + state.speed * 0.09) * step;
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
      state.gear = state.speed < 0.2 && !throttle ? 0 : automaticGear(state.speed);
    }
    state.rpm = rpmFor(state.speed, state.gear);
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
    clamp,
    curveAt,
    automaticGear,
    rpmFor,
    createState,
    shiftGear,
    toggleTransmission,
    updateState
  };
});
