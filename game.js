(() => {
  const logic = window.EngineLogic;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    speed: document.getElementById('speed'),
    gear: document.getElementById('gear'),
    rpm: document.getElementById('rpm'),
    rpmFill: document.getElementById('rpm-fill'),
    time: document.getElementById('time'),
    checkpoints: document.getElementById('checkpoints'),
    message: document.getElementById('message'),
    start: document.getElementById('start'),
    transmission: document.getElementById('transmission'),
    mute: document.getElementById('mute')
  };
  const input = {
    throttle: false,
    brake: false,
    left: false,
    right: false
  };
  let state = logic.createState();
  let started = false;
  let lastTime = 0;
  let audio = null;
  let muted = false;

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
    state = logic.createState();
    started = true;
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

  function drawRoad() {
    const width = canvas.width;
    const height = canvas.height;
    const scale = 4;
    const carY = height * 0.74;
    const currentCurve = logic.curveAt(state.progress);
    const halfRoad = logic.ROAD_HALF_WIDTH * scale;
    ctx.fillStyle = '#07150f';
    ctx.fillRect(0, 0, width, height);
    for (let index = -2; index < 16; index += 1) {
      const cycle = height + 140;
      const y = ((index * 70 + state.progress * scale * 0.15) % cycle + cycle) % cycle - 70;
      ctx.fillStyle = index % 2 === 0 ? '#0b1f16' : '#0a1b13';
      ctx.fillRect(0, y, width, 35);
    }
    for (let distance = state.progress - 50; distance < state.progress + 240; distance += 5) {
      const nextDistance = distance + 5;
      const y0 = carY - (distance - state.progress) * scale;
      const y1 = carY - (nextDistance - state.progress) * scale;
      if ((y0 < -60 && y1 < -60) || (y0 > height + 60 && y1 > height + 60)) continue;
      const x0 = width / 2 + (logic.curveAt(distance) - currentCurve) * scale;
      const x1 = width / 2 + (logic.curveAt(nextDistance) - currentCurve) * scale;
      ctx.fillStyle = Math.floor(distance / 5) % 2 === 0 ? '#334155' : '#2f3b4c';
      ctx.beginPath();
      ctx.moveTo(x0 - halfRoad, y0);
      ctx.lineTo(x0 + halfRoad, y0);
      ctx.lineTo(x1 + halfRoad, y1);
      ctx.lineTo(x1 - halfRoad, y1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0 - halfRoad, y0);
      ctx.lineTo(x1 - halfRoad, y1);
      ctx.moveTo(x0 + halfRoad, y0);
      ctx.lineTo(x1 + halfRoad, y1);
      ctx.stroke();
      if (Math.floor(distance / 5) % 2 === 0) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 14]);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    const checkpointY = carY - (state.nextCheckpoint - state.progress) * scale;
    if (checkpointY > -40 && checkpointY < height + 40) {
      const checkpointX = width / 2 + (logic.curveAt(state.nextCheckpoint) - currentCurve) * scale;
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(checkpointX - halfRoad, checkpointY);
      ctx.lineTo(checkpointX + halfRoad, checkpointY);
      ctx.stroke();
      ctx.fillStyle = '#a5f3fc';
      ctx.font = '800 16px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('CHECKPOINT', checkpointX, checkpointY - 12);
    }
  }

  function drawCar() {
    const scale = 4;
    const x = canvas.width / 2 + state.lateral * scale;
    const y = canvas.height * 0.74;
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const angle = steer * 0.12 + state.lateralVelocity * 0.025;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(-20, -32, 44, 76);
    ctx.fillStyle = '#111827';
    ctx.fillRect(-25, -26, 7, 20);
    ctx.fillRect(18, -26, 7, 20);
    ctx.fillRect(-25, 14, 7, 20);
    ctx.fillRect(18, 14, 7, 20);
    ctx.fillStyle = state.offRoad ? '#f87171' : '#f97316';
    ctx.fillRect(-18, -36, 36, 72);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(-14, -30, 28, 18);
    ctx.fillStyle = '#164e63';
    ctx.fillRect(-13, -12, 26, 22);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(-14, -34, 8, 5);
    ctx.fillRect(6, -34, 8, 5);
    ctx.fillStyle = '#fecaca';
    ctx.fillRect(-14, 29, 8, 5);
    ctx.fillRect(6, 29, 8, 5);
    ctx.restore();
  }

  function drawOverlay() {
    if (started && !state.gameOver) return;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 44px system-ui';
    ctx.fillText(state.gameOver ? 'TIME UP' : 'ENGINE SOUND GAME', canvas.width / 2, canvas.height / 2 - 30);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 20px system-ui';
    const subtitle = state.gameOver ? 'Press Enter or Restart to try again' : 'Press Start engine or Enter to drive';
    ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 20);
  }

  function draw() {
    drawRoad();
    drawCar();
    if (state.offRoad && started && !state.gameOver) {
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.8)';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
    }
    drawOverlay();
  }

  function updateUI() {
    ui.speed.textContent = Math.round(state.speed * 3.6);
    ui.gear.textContent = state.gear;
    ui.rpm.textContent = Math.round(state.rpm).toLocaleString();
    ui.rpmFill.style.width = `${logic.clamp((state.rpm / 7500) * 100, 0, 100)}%`;
    ui.time.textContent = state.timeLeft.toFixed(1);
    ui.checkpoints.textContent = state.checkpoints;
    ui.start.textContent = started ? 'Restart' : 'Start engine';
    ui.transmission.textContent = `Transmission: ${state.automatic ? 'Auto' : 'Manual'}`;
    ui.mute.textContent = `Sound: ${muted ? 'Off' : 'On'}`;
    ui.mute.setAttribute('aria-pressed', String(muted));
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
    if (started && !state.gameOver) logic.updateState(state, input, dt);
    updateAudio();
    draw();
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
  ui.mute.addEventListener('click', toggleMute);

  requestAnimationFrame(frame);
})();
