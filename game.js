(() => {
  const logic = window.EngineLogic;
  const canvas = document.getElementById('game');
  const ui = {
    gameShell: document.getElementById('game-shell'),
    overlay: document.getElementById('overlay'),
    overlayTitle: document.getElementById('overlay-title'),
    overlaySubtitle: document.getElementById('overlay-subtitle'),
    speed: document.getElementById('speed'),
    gear: document.getElementById('gear'),
    rpm: document.getElementById('rpm'),
    rpmFill: document.getElementById('rpm-fill'),
    time: document.getElementById('time'),
    checkpoints: document.getElementById('checkpoints'),
    points: document.getElementById('points'),
    money: document.getElementById('money'),
    level: document.getElementById('level'),
    drift: document.getElementById('drift'),
    damage: document.getElementById('damage'),
    message: document.getElementById('message'),
    start: document.getElementById('start'),
    modeSelect: document.getElementById('mode-select'),
    transmission: document.getElementById('transmission'),
    camera: document.getElementById('camera'),
    mute: document.getElementById('mute'),
    carSelect: document.getElementById('car-select'),
    owner: document.getElementById('owner'),
    buyCar: document.getElementById('buy-car'),
    jet: document.getElementById('jet'),
    weatherSelect: document.getElementById('weather-select'),
    timeSelect: document.getElementById('time-select'),
    paint: document.getElementById('paint'),
    finish: document.getElementById('finish'),
    rims: document.getElementById('rims'),
    bodyKit: document.getElementById('body-kit'),
    spoiler: document.getElementById('spoiler'),
    customizationStatus: document.getElementById('customization-status'),
    upgradeEngine: document.getElementById('upgrade-engine'),
    upgradeBrakes: document.getElementById('upgrade-brakes'),
    upgradeSuspension: document.getElementById('upgrade-suspension'),
    upgradeTyres: document.getElementById('upgrade-tyres')
  };
  const input = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    handbrake: false
  };
  const CAMERA_MODES = ['Chase', 'Hood', 'Cinematic'];
  let ownerMode = false;
  try {
    ownerMode = window.localStorage.getItem('engine-owner-mode') === 'true';
  } catch (error) {
    ownerMode = false;
  }
  let profile = loadProfile();
  let state = logic.createState(logic.CARS[0].id, 'checkpoint-race', profile.customization);
  let started = false;
  let lastTime = 0;
  let audio = null;
  let muted = false;
  let cameraMode = 0;
  let weather = 'clear';
  let timeOfDay = 'day';
  let lastCheckpoints = 0;
  let customizationMessage = 'Cosmetic changes are free. Upgrades cost money.';
  let renderer = null;
  try {
    renderer = window.EngineRenderer.create(canvas, logic);
  } catch (error) {
    renderer = null;
  }
  if (!renderer && window.EngineSoftwareRenderer) {
    const softwareCanvas = document.createElement('canvas');
    softwareCanvas.width = canvas.width;
    softwareCanvas.height = canvas.height;
    softwareCanvas.id = 'game';
    softwareCanvas.setAttribute('aria-label', '3D racing game');
    canvas.replaceWith(softwareCanvas);
    try {
      renderer = window.EngineSoftwareRenderer.create(softwareCanvas, logic);
    } catch (error) {
      renderer = null;
    }
  }
  if (!renderer) {
    ui.overlayTitle.textContent = '3D renderer unavailable';
    ui.overlaySubtitle.textContent = 'Try a modern browser with Canvas support.';
    ui.start.disabled = true;
    return;
  }

  function loadProfile() {
    const base = logic.createProfile();
    try {
      const saved = JSON.parse(window.localStorage.getItem('engine-profile') || 'null');
      if (!saved || typeof saved !== 'object') return base;
      return {
        ...base,
        ...saved,
        points: Number.isFinite(saved.points) ? Math.max(0, saved.points) : base.points,
        jetUnlocked: typeof saved.jetUnlocked === 'boolean' ? saved.jetUnlocked : base.jetUnlocked,
        money: Number.isFinite(saved.money) ? Math.max(0, saved.money) : base.money,
        xp: Number.isFinite(saved.xp) ? Math.max(0, saved.xp) : base.xp,
        level: Number.isFinite(saved.level) ? Math.max(1, saved.level) : base.level,
        ownedVehicles: Array.isArray(saved.ownedVehicles) ? Array.from(new Set([base.ownedVehicles[0], ...saved.ownedVehicles])) : base.ownedVehicles,
        carPaints: { ...base.carPaints, ...(saved.carPaints || {}) },
        customization: { ...base.customization, ...(saved.customization || {}) }
      };
    } catch (error) {
      return base;
    }
  }

  function saveProfile() {
    try {
      window.localStorage.setItem('engine-profile', JSON.stringify(profile));
      return true;
    } catch (error) {
      return false;
    }
  }

  function saveOwnerMode() {
    try {
      window.localStorage.setItem('engine-owner-mode', String(ownerMode));
      return true;
    } catch (error) {
      return false;
    }
  }

  function populateCarOptions() {
    const preferred = logic.isCarUnlocked(state.carId, ownerMode, profile) ? state.carId : logic.CARS[0].id;
    ui.carSelect.innerHTML = '';
    logic.CARS.forEach((car) => {
      const option = document.createElement('option');
      const locked = !logic.isCarUnlocked(car.id, ownerMode, profile);
      option.value = car.id;
      option.textContent = locked ? `${car.name} — ${car.type === 'jet' ? `${car.cost} pts` : `$${car.price}`}` : car.name;
      option.disabled = locked;
      ui.carSelect.appendChild(option);
    });
    ui.carSelect.value = preferred;
  }

  function syncCustomizationUI() {
    ui.paint.value = getCarPaint(logic.getCar(state.carId));
    ui.finish.value = profile.customization.finish;
    ui.rims.value = profile.customization.rims;
    ui.bodyKit.value = profile.customization.bodyKit;
    ui.spoiler.checked = Boolean(profile.customization.spoiler);
  }

  function getCarPaint(car) {
    return profile.carPaints[car.id] || logic.rgbToHex(car.color);
  }

  function prepareCarSelection(carId) {
    const car = logic.getCar(carId);
    if (car.id !== state.carId) profile.customization.paint = getCarPaint(car);
    return car.id;
  }

  function selectCar(carId) {
    const selectedId = prepareCarSelection(carId);
    state = logic.createState(selectedId, state.mode, profile.customization);
    saveProfile();
    syncCustomizationUI();
    updateUI();
  }

  function updateCustomization(key, value) {
    profile.customization[key] = value;
    if (key === 'paint') profile.carPaints[state.carId] = value;
    state.customization = profile.customization;
    customizationMessage = 'Customization saved';
    saveProfile();
    updateUI();
  }

  function buyUpgrade(type) {
    if (logic.purchaseUpgrade(profile, type)) {
      state.customization = profile.customization;
      customizationMessage = `${type[0].toUpperCase()}${type.slice(1)} upgraded`;
      saveProfile();
    } else {
      customizationMessage = 'Not enough money or already maxed out';
    }
    updateUI();
  }

  function ensureAudio() {
    if (audio) {
      if (audio.context.state === 'suspended') audio.context.resume();
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const master = context.createGain();
    const filter = context.createBiquadFilter();
    const engineGain = context.createGain();
    const saw = context.createOscillator();
    const square = context.createOscillator();
    const sub = context.createOscillator();
    const tyre = context.createOscillator();
    const sawGain = context.createGain();
    const squareGain = context.createGain();
    const subGain = context.createGain();
    const tyreGain = context.createGain();
    master.gain.value = muted ? 0 : 0.7;
    filter.type = 'lowpass';
    filter.frequency.value = 1000;
    filter.Q.value = 1.2;
    engineGain.gain.value = 0;
    saw.type = 'sawtooth';
    square.type = 'square';
    sub.type = 'sine';
    tyre.type = 'sawtooth';
    sawGain.gain.value = 0.45;
    squareGain.gain.value = 0.18;
    subGain.gain.value = 0.35;
    tyreGain.gain.value = 0;
    saw.connect(sawGain);
    sawGain.connect(filter);
    square.connect(squareGain);
    squareGain.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(master);
    tyre.connect(tyreGain);
    tyreGain.connect(master);
    master.connect(context.destination);
    saw.start();
    square.start();
    sub.start();
    tyre.start();
    audio = { context, master, filter, engineGain, saw, square, sub, tyre, tyreGain };
  }

  function playTone(frequency, duration, type = 'square', volume = 0.06) {
    if (!audio) return;
    const now = audio.context.currentTime;
    const oscillator = audio.context.createOscillator();
    const gain = audio.context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(audio.master);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function playGearShift() {
    playTone(180, 0.08, 'square', 0.05);
  }

  function playCollision() {
    playTone(70, 0.18, 'sawtooth', 0.12);
  }

  function updateAudio() {
    if (!audio) return;
    const now = audio.context.currentTime;
    const car = logic.getCar(state.carId);
    const sound = logic.SOUND_PROFILES[car.sound] || { frequency: 1, filter: 1 };
    const firingFrequency = Math.max(20, (state.rpm / 30) * sound.frequency);
    const rpmRatio = logic.clamp(state.rpm / 7500, 0, 1);
    const audible = started && !state.gameOver;
    const volume = audible ? 0.035 + (input.throttle ? 0.06 : 0.025) + rpmRatio * 0.05 : 0;
    audio.saw.frequency.setTargetAtTime(firingFrequency, now, 0.03);
    audio.square.frequency.setTargetAtTime(firingFrequency * 0.5, now, 0.03);
    audio.sub.frequency.setTargetAtTime(firingFrequency * 0.25, now, 0.03);
    audio.filter.frequency.setTargetAtTime((500 + state.rpm * 0.35 + (input.throttle ? 800 : 0)) * sound.filter, now, 0.05);
    audio.engineGain.gain.setTargetAtTime(volume, now, 0.05);
    audio.master.gain.setTargetAtTime(muted ? 0 : 0.7, now, 0.05);
    audio.tyre.frequency.setTargetAtTime(900 + state.speed * 25, now, 0.05);
    audio.tyreGain.gain.setTargetAtTime(state.drifting && audible ? 0.025 : 0, now, 0.05);
  }

  function toggleMute() {
    muted = !muted;
    updateAudio();
  }

  function startGame() {
    ensureAudio();
    const selectedId = prepareCarSelection(ui.carSelect.value || logic.CARS[0].id);
    state = logic.createState(selectedId, ui.modeSelect.value, profile.customization);
    saveProfile();
    state.weather = weather;
    state.timeOfDay = timeOfDay;
    started = true;
    lastCheckpoints = 0;
    lastTime = performance.now();
    resetInput();
    playTone(220, 0.1, 'square', 0.05);
  }

  function resetInput() {
    input.throttle = false;
    input.brake = false;
    input.left = false;
    input.right = false;
    input.handbrake = false;
    document.querySelectorAll('[data-control].active').forEach((button) => button.classList.remove('active'));
  }

  function cycleCamera() {
    cameraMode = (cameraMode + 1) % CAMERA_MODES.length;
    updateUI();
  }

  function toggleOwnerMode() {
    ownerMode = !ownerMode;
    saveOwnerMode();
    const previousCarId = state.carId;
    populateCarOptions();
    if (!logic.isCarUnlocked(previousCarId, ownerMode, profile)) {
      state = logic.createState(logic.CARS[0].id, state.mode, profile.customization);
      if (started) startGame();
    }
    updateUI();
  }

  function purchaseJet() {
    const jet = logic.getCar('fighter-jet');
    if (ownerMode || profile.jetUnlocked || !logic.purchaseJet(profile)) return;
    saveProfile();
    populateCarOptions();
    ui.carSelect.value = jet.id;
    if (started) startGame();
    else selectCar(jet.id);
  }

  function buyCar() {
    const car = logic.getCar(ui.carSelect.value);
    if (ownerMode || logic.isCarUnlocked(car.id, false, profile)) {
      customizationMessage = 'Vehicle already unlocked';
      updateUI();
      return;
    }
    if (logic.purchaseVehicle(profile, car.id)) {
      saveProfile();
      populateCarOptions();
      customizationMessage = `${car.name} purchased`;
      if (started) startGame();
      else selectCar(car.id);
    } else {
      customizationMessage = car.type === 'jet' ? 'Need 1,000 checkpoint points' : `Need $${Math.max(0, car.price - profile.money)} more`;
      updateUI();
    }
  }

  function updateUpgradeButtons() {
    const upgrades = [
      { key: 'engine', label: 'Engine', cost: 300, button: ui.upgradeEngine },
      { key: 'brakes', label: 'Brakes', cost: 200, button: ui.upgradeBrakes },
      { key: 'suspension', label: 'Suspension', cost: 200, button: ui.upgradeSuspension },
      { key: 'tyres', label: 'Tyres', cost: 200, button: ui.upgradeTyres }
    ];
    upgrades.forEach((upgrade) => {
      const level = profile.customization[upgrade.key] || 0;
      upgrade.button.textContent = `${upgrade.label} ${level}/3 · $${upgrade.cost}`;
      upgrade.button.disabled = level >= 3 || profile.money < upgrade.cost;
    });
  }

  function updateUI() {
    ui.speed.textContent = Math.round(state.speed * 3.6);
    ui.gear.textContent = state.gear;
    ui.rpm.textContent = Math.round(state.rpm).toLocaleString();
    ui.rpmFill.style.width = `${logic.clamp((state.rpm / 7500) * 100, 0, 100)}%`;
    ui.time.textContent = state.mode === 'free-roam' ? '∞' : state.timeLeft.toFixed(1);
    ui.checkpoints.textContent = state.checkpoints;
    ui.points.textContent = profile.points;
    ui.money.textContent = `$${profile.money}`;
    ui.level.textContent = profile.level;
    ui.drift.textContent = Math.round(state.driftScore);
    ui.damage.textContent = `${Math.round(state.damage)}%`;
    ui.start.textContent = started ? 'Restart' : 'Start engine';
    ui.modeSelect.value = state.mode;
    ui.transmission.textContent = `Transmission: ${state.automatic ? 'Auto' : 'Manual'}`;
    ui.camera.textContent = `Camera: ${CAMERA_MODES[cameraMode]}`;
    ui.mute.textContent = `Sound: ${muted ? 'Off' : 'On'}`;
    ui.mute.setAttribute('aria-pressed', String(muted));
    ui.owner.textContent = `Owner unlock: ${ownerMode ? 'On' : 'Off'}`;
    ui.owner.setAttribute('aria-pressed', String(ownerMode));
    ui.weatherSelect.value = weather;
    ui.timeSelect.value = timeOfDay;
    const jet = logic.getCar('fighter-jet');
    const jetUnlocked = ownerMode || profile.jetUnlocked;
    ui.jet.textContent = jetUnlocked ? 'Fighter Jet: Unlocked' : `Unlock Jet: ${profile.points}/${jet.cost} pts`;
    ui.jet.disabled = jetUnlocked || profile.points < jet.cost;
    const selectedCar = logic.getCar(state.carId);
    const selectedLocked = !ownerMode && !logic.isCarUnlocked(selectedCar.id, false, profile);
    ui.buyCar.textContent = selectedLocked ? `Buy ${selectedCar.name}: ${selectedCar.type === 'jet' ? `${selectedCar.cost} pts` : `$${selectedCar.price}`}` : 'Owned';
    ui.buyCar.disabled = !selectedLocked;
    ui.carSelect.value = state.carId;
    ui.customizationStatus.textContent = customizationMessage;
    updateUpgradeButtons();
    ui.gameShell.classList.toggle('off-road', started && state.offRoad && !state.gameOver);
    ui.gameShell.classList.toggle('weather-rain', weather === 'rain');
    ui.gameShell.classList.toggle('weather-fog', weather === 'fog');
    ui.gameShell.classList.toggle('time-night', timeOfDay === 'night');
    ui.gameShell.classList.toggle('time-sunset', timeOfDay === 'sunset');
    ui.overlay.classList.toggle('hidden', started && !state.gameOver);
    if (!started) {
      ui.overlayTitle.textContent = 'ULTIMATE RACING';
      ui.overlaySubtitle.textContent = 'Choose a mode and press Start';
    } else if (state.gameOver) {
      ui.overlayTitle.textContent = state.message === 'Time up!' ? 'TIME UP' : 'FINISH';
      ui.overlaySubtitle.textContent = state.reward > 0 ? `Reward: $${state.reward}` : 'Press Enter or Restart';
    }
    let message = state.message;
    if (!started) message = 'Choose a mode and press Start';
    else if (state.gameOver) message = state.reward > 0 ? `Finished! Reward: $${state.reward}` : state.message;
    else if (state.messageTime <= 0) {
      const hints = {
        'free-roam': 'Explore and collect checkpoints',
        'time-trial': 'Reach 2000m before time runs out',
        'drift-challenge': 'Hold Space + steer to drift',
        'speed-challenge': 'Reach 85% of top speed',
        'checkpoint-race': 'Pass 5 checkpoints'
      };
      message = state.offRoad ? 'Off road! Steer back onto the track' : hints[state.mode] || 'Find the next checkpoint';
    }
    ui.message.textContent = message;
    ui.message.classList.toggle('alert', state.offRoad || state.gameOver);
  }

  function frame(now) {
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0;
    lastTime = now;
    state.weather = weather;
    state.timeOfDay = timeOfDay;
    if (started && !state.gameOver) {
      const previousGear = state.gear;
      const previousDamage = state.damage;
      logic.updateState(state, input, dt);
      if (state.checkpoints > lastCheckpoints) {
        const earned = state.checkpoints - lastCheckpoints;
        lastCheckpoints = state.checkpoints;
        logic.awardCheckpointPoints(profile, earned);
        saveProfile();
      }
      if (state.gear !== previousGear) playGearShift();
      if (state.damage > previousDamage) playCollision();
    }
    if (started && state.gameOver && !state.rewardClaimed) {
      state.rewardClaimed = true;
      if (state.reward > 0) logic.claimReward(profile, state.reward);
      saveProfile();
    }
    updateAudio();
    renderer.render(state, input, cameraMode, now);
    updateUI();
    requestAnimationFrame(frame);
  }

  const keyMap = {
    KeyW: 'throttle',
    ArrowUp: 'throttle',
    KeyS: 'brake',
    ArrowDown: 'brake',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    Space: 'handbrake'
  };

  window.addEventListener('keydown', (event) => {
    const control = keyMap[event.code];
    if (control) {
      input[control] = true;
      ensureAudio();
      event.preventDefault();
    }
    if (event.code === 'Enter' && !event.repeat && (!started || state.gameOver)) {
      startGame();
      event.preventDefault();
    }
    if (event.code === 'KeyC' && !event.repeat) cycleCamera();
    if (event.code === 'KeyX' && !event.repeat) {
      logic.toggleTransmission(state);
      ensureAudio();
    }
    if ((event.code === 'ShiftLeft' || event.code === 'ShiftRight') && started && !state.gameOver) {
      if (!event.repeat) logic.shiftGear(state, 1);
      event.preventDefault();
    }
    if ((event.code === 'ControlLeft' || event.code === 'ControlRight') && started && !state.gameOver) {
      if (!event.repeat) logic.shiftGear(state, -1);
      event.preventDefault();
    }
    if (event.code === 'KeyM' && !event.repeat) toggleMute();
  });

  window.addEventListener('keyup', (event) => {
    const control = keyMap[event.code];
    if (control) {
      input[control] = false;
      event.preventDefault();
    }
  });

  window.addEventListener('blur', resetInput);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resetInput();
      lastTime = 0;
    }
  });

  document.querySelectorAll('[data-control]').forEach((button) => {
    const control = button.dataset.control;
    const release = () => {
      input[control] = false;
      button.classList.remove('active');
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      ensureAudio();
      input[control] = true;
      button.classList.add('active');
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('pointerleave', release);
  });

  ui.start.addEventListener('click', startGame);
  ui.modeSelect.addEventListener('change', () => {
    if (started) startGame();
    else {
      state = logic.createState(state.carId, ui.modeSelect.value, profile.customization);
      updateUI();
    }
  });
  ui.transmission.addEventListener('click', () => {
    logic.toggleTransmission(state);
    ensureAudio();
  });
  ui.camera.addEventListener('click', cycleCamera);
  ui.mute.addEventListener('click', toggleMute);
  ui.owner.addEventListener('click', toggleOwnerMode);
  ui.buyCar.addEventListener('click', buyCar);
  ui.jet.addEventListener('click', purchaseJet);
  ui.weatherSelect.addEventListener('change', () => {
    weather = ui.weatherSelect.value;
    updateUI();
  });
  ui.timeSelect.addEventListener('change', () => {
    timeOfDay = ui.timeSelect.value;
    updateUI();
  });
  ui.paint.addEventListener('input', (event) => updateCustomization('paint', event.target.value));
  ui.finish.addEventListener('change', (event) => updateCustomization('finish', event.target.value));
  ui.rims.addEventListener('change', (event) => updateCustomization('rims', event.target.value));
  ui.bodyKit.addEventListener('change', (event) => updateCustomization('bodyKit', event.target.value));
  ui.spoiler.addEventListener('change', (event) => updateCustomization('spoiler', event.target.checked));
  ui.upgradeEngine.addEventListener('click', () => buyUpgrade('engine'));
  ui.upgradeBrakes.addEventListener('click', () => buyUpgrade('brakes'));
  ui.upgradeSuspension.addEventListener('click', () => buyUpgrade('suspension'));
  ui.upgradeTyres.addEventListener('click', () => buyUpgrade('tyres'));
  ui.carSelect.addEventListener('change', () => {
    if (started) startGame();
    else selectCar(ui.carSelect.value);
  });

  populateCarOptions();
  const initialId = prepareCarSelection(ui.carSelect.value || logic.CARS[0].id);
  state = logic.createState(initialId, ui.modeSelect.value, profile.customization);
  syncCustomizationUI();
  updateUI();
  requestAnimationFrame(frame);
})();
