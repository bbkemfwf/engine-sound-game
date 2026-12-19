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
    message: document.getElementById('message'),
    start: document.getElementById('start'),
    transmission: document.getElementById('transmission'),
    camera: document.getElementById('camera'),
    mute: document.getElementById('mute'),
    carSelect: document.getElementById('car-select'),
    owner: document.getElementById('owner'),
    jet: document.getElementById('jet')
  };
  const input = {
    throttle: false,
    brake: false,
    left: false,
    right: false
  };
  const CAMERA_MODES = ['Chase', 'Hood', 'Cinematic'];
  let ownerMode = false;
  try {
    ownerMode = window.localStorage.getItem('engine-owner-mode') === 'true';
  } catch (error) {
    ownerMode = false;
  }
  let profile = loadProfile();
  let lastCheckpoints = 0;
  let state = logic.createState();
  let started = false;
  let lastTime = 0;
  let audio = null;
  let muted = false;
  let cameraMode = 0;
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

  function populateCarOptions() {
    const preferred = logic.isCarUnlocked(state.carId, ownerMode, profile) ? state.carId : logic.CARS[0].id;
    ui.carSelect.innerHTML = '';
    logic.CARS.forEach((car) => {
      const option = document.createElement('option');
      const locked = !logic.isCarUnlocked(car.id, ownerMode, profile);
      option.value = car.id;
      option.textContent = `${car.name}${locked ? ' (locked)' : ''}`;
      option.disabled = locked;
      ui.carSelect.appendChild(option);
    });
    ui.carSelect.value = preferred;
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
    const sawGain = context.createGain();
    const squareGain = context.createGain();
    const subGain = context.createGain();
    master.gain.value = muted ? 0 : 0.7;
    filter.type = 'lowpass';
    filter.frequency.value = 1000;
    filter.Q.value = 1.2;
    engineGain.gain.value = 0;
    saw.type = 'sawtooth';
    square.type = 'square';
    sub.type = 'sine';
    sawGain.gain.value = 0.45;
    squareGain.gain.value = 0.18;
    subGain.gain.value = 0.35;
    saw.connect(sawGain);
    sawGain.connect(filter);
    square.connect(squareGain);
    squareGain.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(master);
    master.connect(context.destination);
    saw.start();
    square.start();
    sub.start();
    audio = { context, master, filter, engineGain, saw, square, sub };
  }

  function updateAudio() {
    if (!audio) return;
    const now = audio.context.currentTime;
    const firingFrequency = Math.max(20, state.rpm / 30);
    const rpmRatio = logic.clamp(state.rpm / 7500, 0, 1);
    const audible = started && !state.gameOver;
    const volume = audible ? 0.035 + (input.throttle ? 0.06 : 0.025) + rpmRatio * 0.05 : 0;
    audio.saw.frequency.setTargetAtTime(firingFrequency, now, 0.03);
    audio.square.frequency.setTargetAtTime(firingFrequency * 0.5, now, 0.03);
    audio.sub.frequency.setTargetAtTime(firingFrequency * 0.25, now, 0.03);
    audio.filter.frequency.setTargetAtTime(500 + state.rpm * 0.35 + (input.throttle ? 800 : 0), now, 0.05);
    audio.engineGain.gain.setTargetAtTime(volume, now, 0.05);
    audio.master.gain.setTargetAtTime(muted ? 0 : 0.7, now, 0.05);
  }

  function toggleMute() {
    muted = !muted;
    updateAudio();
  }

  function startGame() {
    ensureAudio();
    state = logic.createState(ui.carSelect.value || logic.CARS[0].id);
    started = true;
    lastCheckpoints = 0;
    lastTime = performance.now();
    resetInput();
  }

  function resetInput() {
    input.throttle = false;
    input.brake = false;
    input.left = false;
    input.right = false;
    document.querySelectorAll('[data-control].active').forEach((button) => button.classList.remove('active'));
  }

  function cycleCamera() {
    cameraMode = (cameraMode + 1) % CAMERA_MODES.length;
    updateUI();
  }

  function loadProfile() {
    try {
      const saved = JSON.parse(window.localStorage.getItem('engine-profile') || 'null');
      if (saved && Number.isFinite(saved.points) && typeof saved.jetUnlocked === 'boolean') {
        return { points: Math.max(0, saved.points), jetUnlocked: saved.jetUnlocked };
      }
    } catch (error) {
      return logic.createProfile();
    }
    return logic.createProfile();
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

  function toggleOwnerMode() {
    ownerMode = !ownerMode;
    saveOwnerMode();
    const previousCarId = state.carId;
    populateCarOptions();
    if (!logic.isCarUnlocked(previousCarId, ownerMode, profile)) {
      state = logic.createState(logic.CARS[0].id);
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
    else {
      state = logic.createState(jet.id);
      updateUI();
    }
  }

  function updateUI() {
    ui.speed.textContent = Math.round(state.speed * 3.6);
    ui.gear.textContent = state.gear;
    ui.rpm.textContent = Math.round(state.rpm).toLocaleString();
    ui.rpmFill.style.width = `${logic.clamp((state.rpm / 7500) * 100, 0, 100)}%`;
    ui.time.textContent = state.timeLeft.toFixed(1);
    ui.checkpoints.textContent = state.checkpoints;
    ui.points.textContent = profile.points;
    const jet = logic.getCar('fighter-jet');
    const jetUnlocked = ownerMode || profile.jetUnlocked;
    ui.jet.textContent = jetUnlocked ? 'Fighter Jet: Unlocked' : `Unlock Jet: ${profile.points}/${jet.cost} pts`;
    ui.jet.disabled = jetUnlocked || profile.points < jet.cost;
    ui.start.textContent = started ? 'Restart' : 'Start engine';
    ui.transmission.textContent = `Transmission: ${state.automatic ? 'Auto' : 'Manual'}`;
    ui.camera.textContent = `Camera: ${CAMERA_MODES[cameraMode]}`;
    ui.mute.textContent = `Sound: ${muted ? 'Off' : 'On'}`;
    ui.mute.setAttribute('aria-pressed', String(muted));
    ui.owner.textContent = `Owner unlock: ${ownerMode ? 'On' : 'Off'}`;
    ui.owner.setAttribute('aria-pressed', String(ownerMode));
    ui.carSelect.value = state.carId;
    ui.gameShell.classList.toggle('off-road', started && state.offRoad && !state.gameOver);
    ui.overlay.classList.toggle('hidden', started && !state.gameOver);
    if (!started) {
      ui.overlayTitle.textContent = 'ENGINE SOUND GAME';
      ui.overlaySubtitle.textContent = 'Press Start engine or Enter to drive';
    } else if (state.gameOver) {
      ui.overlayTitle.textContent = 'TIME UP';
      ui.overlaySubtitle.textContent = 'Press Enter or Restart to try again';
    }
    let message = state.message;
    if (!started) message = 'Press Start engine or Enter to drive';
    else if (state.gameOver) message = 'Time up! Press Enter or Restart to try again';
    else if (state.messageTime <= 0) message = state.offRoad ? 'Off road! Steer back onto the track' : 'Find the next checkpoint';
    ui.message.textContent = message;
    ui.message.classList.toggle('alert', state.offRoad || state.gameOver);
  }

  function frame(now) {
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0;
    lastTime = now;
    if (started && !state.gameOver) {
      logic.updateState(state, input, dt);
      if (state.checkpoints > lastCheckpoints) {
        const earned = state.checkpoints - lastCheckpoints;
        lastCheckpoints = state.checkpoints;
        logic.awardCheckpointPoints(profile, earned);
        saveProfile();
      }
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
    ArrowRight: 'right'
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
  ui.transmission.addEventListener('click', () => {
    logic.toggleTransmission(state);
    ensureAudio();
  });
  ui.camera.addEventListener('click', cycleCamera);
  ui.mute.addEventListener('click', toggleMute);
  ui.owner.addEventListener('click', toggleOwnerMode);
  ui.jet.addEventListener('click', purchaseJet);
  ui.carSelect.addEventListener('change', () => {
    if (started) startGame();
    else {
      state = logic.createState(ui.carSelect.value);
      updateUI();
    }
  });

  populateCarOptions();
  state = logic.createState(ui.carSelect.value);
  requestAnimationFrame(frame);
})();
