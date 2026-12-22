(() => {
  const logic = window.EngineLogic;
  const lighting = window.GameLighting;
  const config = window.GameConfig;
  const activities = window.Activities;
  const inputMode = window.DeviceInput ? window.DeviceInput.detect(window.navigator, window) : 'keyboard';
  const touchMode = inputMode === 'touch';
  if (window.DeviceInput) window.DeviceInput.apply(document, inputMode);
  let graphicsSettings;
  try {
    graphicsSettings = config ? config.load(window.localStorage) : null;
  } catch (error) {
    graphicsSettings = null;
  }
  if (!graphicsSettings) {
    graphicsSettings = {
      quality: 'high',
      debugOverlays: false,
      timeCycle: false,
      timeMinutes: 480,
      physics: { maxDelta: 0.05 },
      experimental: { shadowMaps: false, reflectionProbes: false, ambientOcclusion: false }
    };
  }
  const canvas = document.getElementById('game');
  const ui = {
    gameShell: document.getElementById('game-shell'),
    hud: document.querySelector('.hud'),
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
    minimap: document.getElementById('minimap'),
    districtLabel: document.getElementById('district-label'),
    message: document.getElementById('message'),
    storePanel: document.getElementById('store-panel'),
    storeTitle: document.getElementById('store-title'),
    storeItems: document.getElementById('store-items'),
    storeClose: document.getElementById('store-close'),
    inventoryPanel: document.getElementById('inventory-panel'),
    inventoryItems: document.getElementById('inventory-items'),
    inventoryClose: document.getElementById('inventory-close'),
    onFoot: document.getElementById('on-foot'),
    inventoryButton: document.getElementById('inventory-button'),
    mapButton: document.getElementById('map-button'),
    fullscreenButton: document.getElementById('fullscreen-button'),
    start: document.getElementById('start'),
    menuPlay: document.getElementById('menu-play'),
    menuGarage: document.getElementById('menu-garage'),
    menuCareer: document.getElementById('menu-career'),
    menuSettings: document.getElementById('menu-settings'),
    menuShare: document.getElementById('menu-share'),
    menuHome: document.getElementById('menu-home'),
    modeSelect: document.getElementById('mode-select'),
    activitySelect: document.getElementById('activity-select'),
    startActivity: document.getElementById('start-activity'),
    interact: document.getElementById('interact'),
    activityStatus: document.getElementById('activity-status'),
    transmission: document.getElementById('transmission'),
    flight: document.getElementById('flight'),
    weaponsStatus: document.getElementById('weapons-status'),
    fireGun: document.getElementById('fire-gun'),
    fireMissile: document.getElementById('fire-missile'),
    camera: document.getElementById('camera'),
    photoMode: document.getElementById('photo-mode'),
    photoZoom: document.getElementById('photo-zoom'),
    photoFov: document.getElementById('photo-fov'),
    photoLeft: document.getElementById('photo-left'),
    photoRight: document.getElementById('photo-right'),
    repairCar: document.getElementById('repair-car'),
    statDistance: document.getElementById('stat-distance'),
    statTime: document.getElementById('stat-time'),
    statRaces: document.getElementById('stat-races'),
    statWins: document.getElementById('stat-wins'),
    statCars: document.getElementById('stat-cars'),
    statDiscovery: document.getElementById('stat-discovery'),
    statAchievements: document.getElementById('stat-achievements'),
    statReputation: document.getElementById('stat-reputation'),
    challengeList: document.getElementById('challenge-list'),
    achievementList: document.getElementById('achievement-list'),
    mute: document.getElementById('mute'),
    carSelect: document.getElementById('car-select'),
    owner: document.getElementById('owner'),
    buyCar: document.getElementById('buy-car'),
    jet: document.getElementById('jet'),
    weatherSelect: document.getElementById('weather-select'),
    timeSelect: document.getElementById('time-select'),
    timeCycle: document.getElementById('time-cycle'),
    timeSlider: document.getElementById('time-slider'),
    qualitySelect: document.getElementById('quality-select'),
    debugOverlays: document.getElementById('debug-overlays'),
    debugOverlay: document.getElementById('debug-overlay'),
    resetGame: document.getElementById('reset-game'),
    paint: document.getElementById('paint'),
    finish: document.getElementById('finish'),
    tint: document.getElementById('tint'),
    livery: document.getElementById('livery'),
    interior: document.getElementById('interior'),
    rims: document.getElementById('rims'),
    bodyKit: document.getElementById('body-kit'),
    spoiler: document.getElementById('spoiler'),
    customizationStatus: document.getElementById('customization-status'),
    upgradeEngine: document.getElementById('upgrade-engine'),
    upgradeBrakes: document.getElementById('upgrade-brakes'),
    upgradeSuspension: document.getElementById('upgrade-suspension'),
    upgradeTyres: document.getElementById('upgrade-tyres'),
    upgradeExhaust: document.getElementById('upgrade-exhaust')
  };
  const minimapContext = ui.minimap ? ui.minimap.getContext('2d') : null;
  const input = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    handbrake: false,
    strafeLeft: false,
    strafeRight: false,
    boost: false,
    airBrake: false,
    fireQueued: false,
    jumpQueued: false,
    gun: false,
    missileQueued: false
  };
  const CAMERA_MODES = ['Chase', 'Hood', 'Cinematic', 'Cockpit'];
  const CAMERA_MODE_VALUES = [0, 1, 2, 4];
  let ownerMode = false;
  try {
    ownerMode = window.localStorage.getItem('engine-owner-mode') === 'true';
  } catch (error) {
    ownerMode = false;
  }
  let profile = loadProfile();
  let state = createGameState(logic.CARS[0].id, 'free-roam');
  let started = false;
  let menuOpen = true;
  let lastTime = 0;
  let audio = null;
  let muted = false;
  let cameraMode = 0;
  let photoMode = false;
  let storeOpen = false;
  let inventoryOpen = false;
  let activeStore = null;
  let mapExpanded = false;
  let photoZoom = 1;
  let photoFov = 60;
  let photoOrbit = 0;
  let lastCareerRender = 0;
  let lastFootSave = 0;
  let lookPointer = null;
  let lookX = 0;
  let weather = 'clear';
  let timeOfDay = 'day';
  let rainIntensity = 0;
  let fogIntensity = 0;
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

  async function shareGame() {
    const shareData = {
      title: 'Ultimate Racing',
      text: 'Explore a huge 3D city, drive 154+ vehicles and build your driving career. Play free!',
      url: window.location.href
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        if (ui.message) ui.message.textContent = 'Thanks for sharing Ultimate Racing!';
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareData.url);
        if (ui.message) ui.message.textContent = 'Game link copied. Send it to a friend!';
      } else {
        if (ui.message) ui.message.textContent = 'Copy this page address to invite a friend: ' + shareData.url;
      }
    } catch (error) {
      if (error && error.name !== 'AbortError' && ui.message) {
        ui.message.textContent = 'Sharing is unavailable here. Copy the page address to invite a friend.';
      }
    }
  }

  function migrateCityPosition(position) {
    if (!position || typeof position !== 'object') return position;
    const worldSize = Number(position.worldSize);
    if (Number.isFinite(worldSize) && worldSize > 0) return position;
    return { ...position, worldSize: 100000 };
  }

  function loadProfile() {
    const base = logic.createProfile();
    try {
      const saved = JSON.parse(window.localStorage.getItem('engine-profile') || 'null');
      if (!saved || typeof saved !== 'object') return base;
      return {
        ...base,
        ...saved,
        cityPosition: migrateCityPosition(saved.cityPosition),
        points: Number.isFinite(saved.points) ? Math.max(0, saved.points) : base.points,
        jetUnlocked: typeof saved.jetUnlocked === 'boolean' ? saved.jetUnlocked : base.jetUnlocked,
        money: Number.isFinite(saved.money) ? Math.max(0, saved.money) : base.money,
        xp: Number.isFinite(saved.xp) ? Math.max(0, saved.xp) : base.xp,
        level: Number.isFinite(saved.level) ? Math.max(1, saved.level) : base.level,
        ownedVehicles: Array.isArray(saved.ownedVehicles) ? Array.from(new Set([base.ownedVehicles[0], ...saved.ownedVehicles])) : base.ownedVehicles,
        carPaints: { ...base.carPaints, ...(saved.carPaints || {}) },
        discovered: Array.isArray(saved.discovered) ? saved.discovered : base.discovered,
        achievements: Array.isArray(saved.achievements) ? saved.achievements : base.achievements,
        challengeClaims: Array.isArray(saved.challengeClaims) ? saved.challengeClaims : base.challengeClaims,
        damage: saved.damage && typeof saved.damage === 'object' ? saved.damage : base.damage,
        dailyBaselines: { ...base.dailyBaselines, ...(saved.dailyBaselines || {}) },
        weeklyBaselines: { ...base.weeklyBaselines, ...(saved.weeklyBaselines || {}) },
        player: saved.player && typeof saved.player === 'object' ? saved.player : null,
        navigation: saved.navigation && typeof saved.navigation === 'object' ? saved.navigation : null,
        customization: { ...base.customization, ...(saved.customization || {}) }
      };
    } catch (error) {
      return base;
    }
  }

  function createGameState(carId, mode) {
    if (mode !== 'free-roam' && profile.player) profile.player.onFoot = false;
    const nextState = logic.createState(carId, mode, profile.customization);
    nextState.aiVehicleIds = Array.isArray(profile.ownedVehicles) ? [...new Set([...profile.ownedVehicles, carId])] : [carId];
    const savedDamage = profile.damage && profile.damage[carId];
    nextState.damage = Number.isFinite(savedDamage) ? savedDamage : 0;
    if (mode === 'free-roam' && window.CityEngine) {
      window.CityEngine.createCityState(nextState, profile.cityPosition);
      if (window.OnFoot && profile.player) window.OnFoot.restore(nextState, profile.player);
      if (window.OnFoot && profile.navigation) {
        const savedNavigation = profile.navigation;
        const navigation = window.OnFoot.setNavigation(nextState, savedNavigation.x, savedNavigation.z, savedNavigation.label);
        navigation.storeId = savedNavigation.storeId || null;
      }
    }
    return nextState;
  }

  function saveProfile() {
    try {
      if (state && state.city) {
        const parked = state.city.insideStore && state.city.storeReturnPosition ? state.city.storeReturnPosition : state.onFoot && state.city.parkedPosition ? state.city.parkedPosition : state.city;
        profile.cityPosition = { x: parked.x, z: parked.z, heading: parked.heading, worldSize: window.CityEngine.CITY_SIZE };
        profile.navigation = state.navigation ? { ...state.navigation } : null;
        if (state.player && window.OnFoot) {
          const playerPosition = state.city.insideStore && state.city.storeReturnPosition ? state.city.storeReturnPosition : state.player;
          profile.player = { ...state.player, ...playerPosition, onFoot: state.onFoot };
          if (!state.onFoot) {
            profile.player.x = state.city.x;
            profile.player.z = state.city.z;
            profile.player.heading = state.city.heading;
          }
        }
      }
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

  function saveGraphicsSettings() {
    try {
      return config ? config.save(window.localStorage, graphicsSettings) : false;
    } catch (error) {
      return false;
    }
  }

  function populateActivityOptions() {
    if (!ui.activitySelect || !activities) return;
    ui.activitySelect.innerHTML = '';
    activities.ACTIVITIES.forEach((activity) => {
      const option = document.createElement('option');
      option.value = activity.id;
      option.textContent = activity.name;
      ui.activitySelect.appendChild(option);
    });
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
    ui.tint.value = profile.customization.tint || 'stock';
    ui.livery.value = profile.customization.livery || 'stock';
    ui.interior.value = profile.customization.interior || 'stock';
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
    state = createGameState(selectedId, state.mode);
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
    const exhaustBoost = 1 + (profile.customization.exhaust || 0) * 0.08;
    const firingFrequency = Math.max(20, (state.rpm / 30) * sound.frequency * exhaustBoost);
    const rpmRatio = logic.clamp(state.rpm / 7500, 0, 1);
    const audible = started && !state.gameOver;
    const volume = audible ? 0.035 + (input.throttle ? 0.06 : 0.025) + rpmRatio * 0.05 : 0;
    audio.saw.frequency.setTargetAtTime(firingFrequency, now, 0.03);
    audio.square.frequency.setTargetAtTime(firingFrequency * 0.5, now, 0.03);
    audio.sub.frequency.setTargetAtTime(firingFrequency * 0.25, now, 0.03);
    audio.filter.frequency.setTargetAtTime((500 + state.rpm * 0.35 + (input.throttle ? 800 : 0)) * sound.filter * (1 + (profile.customization.exhaust || 0) * 0.05) * (state.city && state.city.inTunnel ? 0.35 : 1), now, 0.05);
    audio.engineGain.gain.setTargetAtTime(volume, now, 0.05);
    audio.master.gain.setTargetAtTime(muted ? 0 : 0.7, now, 0.05);
    audio.tyre.frequency.setTargetAtTime(900 + state.speed * 25, now, 0.05);
    audio.tyreGain.gain.setTargetAtTime(state.drifting && audible ? 0.025 : 0, now, 0.05);
  }

  function toggleMute() {
    muted = !muted;
    updateAudio();
  }

  function showMainMenu() {
    menuOpen = true;
    document.body.classList.add('menu-open');
    closePanels();
  }

  function closeMainMenu(target) {
    menuOpen = false;
    document.body.classList.remove('menu-open');
    if (target === 'garage') document.querySelector('.customization').scrollIntoView({ behavior: 'smooth' });
    if (target === 'career') document.querySelector('.career-panel').scrollIntoView({ behavior: 'smooth' });
    if (target === 'settings') document.querySelector('.settings-bar').scrollIntoView({ behavior: 'smooth' });
  }

  function startFromMenu() {
    menuOpen = false;
    document.body.classList.remove('menu-open');
    ui.modeSelect.value = 'free-roam';
    startGame();
  }

  function resetGame() {
    if (!window.confirm('Reset all saved progress? This cannot be undone.')) return;
    try {
      window.localStorage.removeItem('engine-profile');
      window.localStorage.removeItem('engine-owner-mode');
    } catch (error) {
      customizationMessage = 'Could not reset saved data';
      updateUI();
      return;
    }
    profile = logic.createProfile();
    ownerMode = false;
    weather = 'clear';
    timeOfDay = 'day';
    cameraMode = 0;
    photoMode = false;
    photoZoom = 1;
    photoFov = 60;
    photoOrbit = 0;
    muted = false;
    state = createGameState(logic.CARS[0].id, 'free-roam');
    started = false;
    customizationMessage = 'Game reset. Fresh start!';
    populateCarOptions();
    syncCustomizationUI();
    startFromMenu();
    state.message = 'Game reset. Fresh start!';
    state.messageTime = 4;
    updateUI();
    renderCareerPanels();
  }

  function startSelectedActivity() {
    if (!activities || !ui.activitySelect) return;
    if (state.onFoot) {
      state.message = 'Enter your vehicle before starting an activity';
      state.messageTime = 2;
      updateUI();
      return;
    }
    if (!state.city) state = createGameState(state.carId, 'free-roam');
    const activity = activities.startActivity(state, ui.activitySelect.value);
    if (!activity) return;
    ensureAudio();
    started = true;
    menuOpen = false;
    state.gameOver = false;
    state.finished = false;
    state.rewardClaimed = false;
    document.body.classList.remove('menu-open');
    saveProfile();
    updateUI();
  }

  function startGame() {
    ensureAudio();
    menuOpen = false;
    photoMode = false;
    closePanels();
    document.body.classList.remove('menu-open');
    const selectedId = prepareCarSelection(ui.carSelect.value || logic.CARS[0].id);
    state = createGameState(selectedId, ui.modeSelect.value);
    saveProfile();
    state.weather = weather;
    state.timeOfDay = timeOfDay;
    started = true;
    lastCheckpoints = 0;
    lastTime = performance.now();
    resetInput();
    playTone(220, 0.1, 'square', 0.05);
    updateUI();
  }

  function resetInput() {
    input.throttle = false;
    input.brake = false;
    input.left = false;
    input.right = false;
    input.handbrake = false;
    input.strafeLeft = false;
    input.strafeRight = false;
    input.boost = false;
    input.airBrake = false;
    input.fireQueued = false;
    input.jumpQueued = false;
    input.gun = false;
    input.missileQueued = false;
    document.querySelectorAll('[data-control].active').forEach((button) => button.classList.remove('active'));
  }

  function cycleCamera() {
    const currentIndex = CAMERA_MODE_VALUES.indexOf(cameraMode);
    cameraMode = CAMERA_MODE_VALUES[(currentIndex + 1) % CAMERA_MODE_VALUES.length];
    updateUI();
  }

  function setTouchSecondary(open) {
    const panel = document.getElementById('touch-secondary');
    if (panel) panel.hidden = !open;
    document.querySelectorAll('[data-action="toggle-secondary"]').forEach((button) => {
      button.setAttribute('aria-expanded', String(open));
      button.textContent = open ? 'Close' : 'More';
    });
  }

  function setMapExpanded(expanded) {
    mapExpanded = Boolean(expanded);
    if (ui.minimap && ui.minimap.parentElement) ui.minimap.parentElement.classList.toggle('map-open', mapExpanded);
    if (ui.mapButton) ui.mapButton.textContent = mapExpanded ? (touchMode ? 'Close map' : 'Close map (Tab)') : (touchMode ? 'Map' : 'Map (Tab)');
    const touchMap = document.querySelector('[data-action="map"]');
    if (touchMap) touchMap.textContent = mapExpanded ? 'Close map' : 'Map';
  }

  function toggleMap() {
    setMapExpanded(!mapExpanded);
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      if (document.exitFullscreen) document.exitFullscreen();
      return;
    }
    const target = ui.gameShell && ui.gameShell.requestFullscreen ? ui.gameShell : document.documentElement;
    if (!target || !target.requestFullscreen) {
      state.message = 'Full screen is not supported in this browser';
      state.messageTime = 2;
      updateUI();
      return;
    }
    const request = target.requestFullscreen();
    if (request && request.catch) request.catch(() => {
      state.message = 'Full screen request was declined';
      state.messageTime = 2;
    });
  }

  function closePanels() {
    setMapExpanded(false);
    setTouchSecondary(false);
    storeOpen = false;
    inventoryOpen = false;
    activeStore = null;
    if (ui.storePanel) ui.storePanel.hidden = true;
    if (ui.inventoryPanel) ui.inventoryPanel.hidden = true;
    resetInput();
  }

  function renderStore() {
    if (!activeStore || !window.OnFoot) return;
    ui.storeTitle.textContent = activeStore.seller ? `${activeStore.name} — ${activeStore.sellerName || 'Seller'}` : activeStore.name;
    ui.storeItems.innerHTML = '';
    window.OnFoot.getStoreItems(activeStore.type).forEach((item) => {
      const button = document.createElement('button');
      const owned = (item.kind === 'weapon' && state.player.inventory.owned.includes(item.id))
        || (item.kind === 'upgrade' && state.player.inventory.upgrades[item.id])
        || (item.kind === 'collectible' && state.player.inventory.collectibles[item.id]);
      button.textContent = `${owned ? 'Owned' : `Buy ${item.name}`} — $${item.price}`;
      button.disabled = owned;
      const description = document.createElement('small');
      description.textContent = item.description;
      button.appendChild(description);
      button.addEventListener('click', () => {
        if (!window.OnFoot.buy(state, item.id, profile)) {
          updateUI();
          return;
        }
        saveProfile();
        renderStore();
        renderInventory();
        updateUI();
      });
      ui.storeItems.appendChild(button);
    });
  }

  function openStore(store) {
    activeStore = store;
    storeOpen = true;
    inventoryOpen = false;
    ui.inventoryPanel.hidden = true;
    ui.storePanel.hidden = false;
    renderStore();
    resetInput();
  }

  function renderInventory() {
    if (!window.OnFoot || !state.player) return;
    window.OnFoot.ensureState(state);
    ui.inventoryItems.innerHTML = '';
    const summary = document.createElement('p');
    summary.textContent = `Stamina ${Math.round(state.player.stamina)}/${state.player.maxStamina} · Health ${Math.round(state.player.health)}/${state.player.maxHealth} · Reputation ${profile.reputation || 0} · Kills ${state.player.kills}`;
    ui.inventoryItems.appendChild(summary);
    state.player.inventory.owned.forEach((id) => {
      const weapon = window.OnFoot.getWeapon(id);
      if (!weapon) return;
      const button = document.createElement('button');
      const selected = state.player.selected === id;
      button.textContent = `${selected ? 'Equipped' : `Equip ${weapon.name}`}`;
      button.disabled = selected;
      const description = document.createElement('small');
      description.textContent = `Magazine ${state.player.magazine[id] || 0}/${weapon.capacity} · Reserve ${state.player.inventory.ammo[id] || 0}`;
      button.appendChild(description);
      button.addEventListener('click', () => {
        window.OnFoot.equip(state, id);
        saveProfile();
        renderInventory();
        updateUI();
      });
      ui.inventoryItems.appendChild(button);
    });
    Object.entries(state.player.inventory.items).forEach(([id, count]) => {
      const item = window.OnFoot.getItem(id);
      if (!item || !count) return;
      const button = document.createElement('button');
      button.textContent = `Use ${item.name} (${count})`;
      const description = document.createElement('small');
      description.textContent = item.description;
      button.appendChild(description);
      button.addEventListener('click', () => {
        if (window.OnFoot.useItem(state, id, profile)) {
          saveProfile();
          renderInventory();
          updateUI();
        }
      });
      ui.inventoryItems.appendChild(button);
    });
    const collectibles = Object.keys(state.player.inventory.collectibles);
    const upgrades = Object.keys(state.player.inventory.upgrades);
    if (collectibles.length) {
      const label = document.createElement('p');
      label.textContent = `Collection: ${collectibles.map((id) => window.OnFoot.getItem(id)?.name || id).join(', ')}`;
      ui.inventoryItems.appendChild(label);
    }
    if (upgrades.length) {
      const label = document.createElement('p');
      label.textContent = `Upgrades: ${upgrades.map((id) => window.OnFoot.getItem(id)?.name || id).join(', ')}`;
      ui.inventoryItems.appendChild(label);
    }
  }

  function toggleInventory() {
    if (!state.onFoot) {
      state.message = 'Exit your vehicle to use the inventory';
      state.messageTime = 2;
      updateUI();
      return;
    }
    inventoryOpen = !inventoryOpen;
    storeOpen = false;
    activeStore = null;
    ui.storePanel.hidden = true;
    ui.inventoryPanel.hidden = !inventoryOpen;
    if (inventoryOpen) renderInventory();
    resetInput();
  }

  function hasNearbyFootInteraction() {
    return Boolean(!storeOpen && !inventoryOpen && window.OnFoot && state.city && state.player
      && (window.OnFoot.getNearbyStore(state) || window.OnFoot.getNearbyPedestrian(state)));
  }

  function interactOnFoot() {
    if (!window.OnFoot) return;
    const store = window.OnFoot.getNearbyStore(state);
    if (store) {
      if (state.city.insideStore) {
        if (store.exit && window.CityEngine.exitStore) {
          window.CityEngine.exitStore(state);
          updateUI();
          return;
        }
        if (store.seller) {
          openStore(store);
          return;
        }
      }
      if (store.interior && window.CityEngine.enterStore) {
        window.CityEngine.enterStore(state, store);
        updateUI();
        return;
      }
      openStore(store);
      return;
    }
    const pedestrian = window.OnFoot.getNearbyPedestrian(state);
    if (pedestrian) {
      window.OnFoot.talkToPedestrian(state, pedestrian);
      saveProfile();
    } else {
      state.message = 'Nothing to interact with nearby';
      state.messageTime = 2;
    }
    updateUI();
  }

  function interactWithLandmark() {
    if (state.onFoot) {
      interactOnFoot();
      return;
    }
    if (!window.CityEngine || !state.city) return;
    window.CityEngine.interactWithLandmark(state);
    saveProfile();
    updateUI();
  }

  function toggleFlight() {
    if (logic.toggleFlight(state)) {
      ensureAudio();
      updateUI();
    }
  }

  function toggleVehicleOrFlight() {
    if (state.onFoot || logic.getCar(state.carId).type !== 'jet') {
      if (window.OnFoot && window.OnFoot.toggleVehicle(state, window.CityEngine)) {
        resetInput();
        saveProfile();
        updateUI();
      }
    } else toggleFlight();
  }

  function toggleOwnerMode() {
    ownerMode = !ownerMode;
    saveOwnerMode();
    const previousCarId = state.carId;
    populateCarOptions();
    if (!logic.isCarUnlocked(previousCarId, ownerMode, profile)) {
      state = createGameState(logic.CARS[0].id, state.mode);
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
    const discount = state.city && state.city.nearbyLandmark && state.city.nearbyLandmark.type === 'dealership' ? state.city.nearbyLandmark.discount || 0.1 : 0;
    if (logic.purchaseVehicle(profile, car.id, discount)) {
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
      { key: 'tyres', label: 'Tyres', cost: 200, button: ui.upgradeTyres },
      { key: 'exhaust', label: 'Exhaust', cost: 250, button: ui.upgradeExhaust }
    ];
    upgrades.forEach((upgrade) => {
      const level = profile.customization[upgrade.key] || 0;
      upgrade.button.textContent = `${upgrade.label} ${level}/3 · $${upgrade.cost}`;
      upgrade.button.disabled = level >= 3 || profile.money < upgrade.cost;
    });
  }

  function renderCareerPanels() {
    const stats = logic.getDriverStats(profile);
    ui.statDistance.textContent = `${stats.distance} m`;
    ui.statTime.textContent = `${stats.drivingTime} s`;
    ui.statRaces.textContent = stats.races;
    ui.statWins.textContent = stats.wins;
    ui.statCars.textContent = stats.carsOwned;
    ui.statDiscovery.textContent = `${stats.discoveryPercentage}%`;
    ui.statAchievements.textContent = `${stats.achievementPercentage}%`;
    ui.statReputation.textContent = stats.reputation;
    const progress = logic.getChallengeProgress(profile, new Date());
    ui.challengeList.innerHTML = '';
    [...progress.daily, ...progress.weekly].forEach((item) => {
      const row = document.createElement('div');
      row.className = 'challenge-item';
      row.textContent = `${item.name}: ${Math.min(item.current, item.target)}/${item.target} · $${item.reward}`;
      if (item.complete && !item.claimed) {
        const button = document.createElement('button');
        button.className = 'challenge-claim';
        button.textContent = 'Claim';
        button.addEventListener('click', () => {
          if (logic.claimChallenge(profile, item.id, new Date())) {
            customizationMessage = `Claimed ${item.name}`;
            saveProfile();
            renderCareerPanels();
            updateUI();
          }
        });
        row.appendChild(button);
      }
      ui.challengeList.appendChild(row);
    });
    ui.achievementList.innerHTML = '';
    logic.ACHIEVEMENTS.forEach((achievement) => {
      const row = document.createElement('div');
      row.className = 'achievement-item';
      const unlocked = profile.achievements.includes(achievement.id);
      row.textContent = `${unlocked ? '✓' : '○'} ${achievement.name} — ${achievement.description} ($${achievement.reward})`;
      ui.achievementList.appendChild(row);
    });
  }

  function drawMinimap() {
    if (!minimapContext) return;
    const context = minimapContext;
    const size = ui.minimap.width;
    context.clearRect(0, 0, size, size);
    context.fillStyle = '#020617';
    context.fillRect(0, 0, size, size);
    if (state.mode !== 'free-roam' || !state.city || !window.CityEngine) {
      ui.districtLabel.textContent = 'Road mode';
      return;
    }
    const citySize = window.CityEngine.CITY_SIZE;
    context.strokeStyle = '#475569';
    context.lineWidth = 1;
    const gridStep = Math.max(window.CityEngine.BLOCK_SIZE, citySize / 100);
    for (let position = 0; position <= citySize; position += gridStep) {
      const coordinate = (position / citySize) * size;
      context.beginPath();
      context.moveTo(coordinate, 0);
      context.lineTo(coordinate, size);
      context.stroke();
      context.beginPath();
      context.moveTo(0, coordinate);
      context.lineTo(size, coordinate);
      context.stroke();
    }
    window.CityEngine.CITY_LOCATIONS.forEach((location) => {
      context.fillStyle = state.city.discovered.includes(location.id) ? '#64748b' : '#fbbf24';
      context.beginPath();
      context.arc((location.x / citySize) * size, (location.z / citySize) * size, 2.5, 0, Math.PI * 2);
      context.fill();
    });
    if (window.Activities) {
      window.Activities.ACTIVITIES.forEach((activity) => {
        context.fillStyle = state.activity && state.activity.id === activity.id ? '#f97316' : '#38bdf8';
        context.beginPath();
        context.arc((activity.x / citySize) * size, (activity.z / citySize) * size, 3, 0, Math.PI * 2);
        context.fill();
      });
    }
    if (window.OnFoot) {
      window.OnFoot.getStores(state).forEach((store) => {
        context.fillStyle = store.type === 'market' ? '#22c55e' : '#f97316';
        context.beginPath();
        context.arc((store.x / citySize) * size, (store.z / citySize) * size, 3, 0, Math.PI * 2);
        context.fill();
      });
      if (state.navigation) {
        const targetX = (state.navigation.x / citySize) * size;
        const targetY = (state.navigation.z / citySize) * size;
        context.strokeStyle = '#fbbf24';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo((state.city.x / citySize) * size, (state.city.z / citySize) * size);
        context.lineTo(targetX, targetY);
        context.stroke();
        context.fillStyle = '#fbbf24';
        context.font = '10px sans-serif';
        context.fillText(state.navigation.label, Math.min(size - 70, targetX + 4), Math.max(10, targetY - 4));
      }
    }
    const playerX = (state.city.x / citySize) * size;
    const playerY = (state.city.z / citySize) * size;
    context.strokeStyle = '#f97316';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(playerX, playerY);
    context.lineTo(playerX + Math.sin(state.city.heading) * 9, playerY + Math.cos(state.city.heading) * 9);
    context.stroke();
    context.fillStyle = '#f97316';
    context.beginPath();
    context.arc(playerX, playerY, 4, 0, Math.PI * 2);
    context.fill();
    const navigationText = window.OnFoot ? window.OnFoot.getNavigationText(state) : '';
    const ruleText = window.RoadRules && state.city.roadRules ? ` · ${window.RoadRules.statusText(state.city.roadRules)}` : '';
    ui.districtLabel.textContent = `${state.city.district} · Fuel ${Math.round(state.city.fuel)}%${state.city.inTunnel ? ' · Tunnel' : ''}${ruleText}${navigationText ? ` · ${navigationText}` : ''}`;
  }

  function updateUI() {
    const driving = started && !state.onFoot;
    ui.gameShell.classList.toggle('driving-hud', driving);
    ui.gameShell.classList.toggle('on-foot', state.onFoot);
    if (ui.hud) ui.hud.hidden = !driving;
    document.querySelectorAll('.hud .stat').forEach((stat) => {
      stat.hidden = !driving || !stat.hasAttribute('data-hud');
    });
    ui.speed.textContent = state.onFoot ? Math.round((state.player && state.player.speed ? state.player.speed : 0) * 3.6) : Math.round(Math.abs(state.speed) * 3.6);
    ui.gear.textContent = state.onFoot ? 'Walk' : state.speed < -0.2 ? 'R' : state.gear;
    ui.rpm.textContent = state.onFoot ? '0' : Math.round(state.rpm).toLocaleString();
    ui.rpmFill.style.width = `${logic.clamp((state.rpm / 7500) * 100, 0, 100)}%`;
    ui.time.textContent = state.mode === 'free-roam' ? '∞' : state.timeLeft.toFixed(1);
    ui.checkpoints.textContent = state.checkpoints;
    ui.points.textContent = profile.points;
    ui.money.textContent = `$${profile.money}`;
    ui.level.textContent = profile.level;
    ui.drift.textContent = Math.round(state.driftScore);
    ui.damage.textContent = `${Math.round(state.damage)}%`;
    const repairDamage = Math.max(state.damage || 0, profile.damage[state.carId] || 0);
    const repairCost = Math.ceil(repairDamage * 10);
    ui.repairCar.textContent = repairDamage > 0 ? `Repair Current Car: $${repairCost}` : 'Repair Current Car';
    ui.repairCar.disabled = repairDamage <= 0;
    ui.start.textContent = started ? 'Restart' : 'Start engine';
    ui.modeSelect.value = state.mode;
    ui.transmission.textContent = `Transmission: ${state.automatic ? 'Auto' : 'Manual'}`;
    const jetSelected = logic.getCar(state.carId).type === 'jet';
    ui.flight.textContent = jetSelected ? `Flight: ${state.flightMode ? 'On' : 'Off'}` : 'Jet Flight';
    ui.flight.disabled = !jetSelected || state.onFoot;
    if (ui.onFoot) ui.onFoot.textContent = state.onFoot ? (touchMode ? 'Enter car' : 'Enter car (F)') : jetSelected ? (touchMode ? 'Jet Flight' : 'Jet Flight (F)') : (touchMode ? 'Exit car' : 'Exit car (F)');
    if (ui.inventoryButton) {
      ui.inventoryButton.disabled = !state.onFoot;
      ui.inventoryButton.textContent = touchMode ? 'Inventory' : 'Inventory (I)';
    }
    if (ui.interact) ui.interact.textContent = state.onFoot ? (touchMode ? 'Talk / Store' : 'Talk / Store (E)') : (touchMode ? 'Interact' : 'Interact (E)');
    if (ui.weaponsStatus) {
      if (state.onFoot && window.OnFoot) {
        window.OnFoot.ensureState(state);
        const weapon = window.OnFoot.getWeapon(state.player.selected);
        const ammunition = weapon ? ` · ${state.player.magazine[weapon.id] || 0}/${weapon.capacity} rounds` : '';
        ui.weaponsStatus.textContent = `${weapon ? weapon.name : 'Unarmed'}${ammunition} · ${Math.round(state.player.stamina)}% stamina`;
      } else {
        const gunAmmo = Number.isFinite(state.gunAmmo) ? state.gunAmmo : 250;
        const missileCount = Number.isFinite(state.missiles) ? state.missiles : 6;
        const gunStatus = state.gunReloading ? `Gun reload ${(state.gunReloadTimer || 0).toFixed(1)}s` : `Gun ${gunAmmo}/250`;
        const missileStatus = state.missileReloading ? `Missiles reload ${(state.missileReloadTimer || 0).toFixed(1)}s` : `Missiles ${missileCount}/6`;
        ui.weaponsStatus.textContent = jetSelected ? `${gunStatus} · ${missileStatus}` : 'Jet weapons';
      }
    }
    document.querySelectorAll('[data-control="gun"], [data-control="missileQueued"]').forEach((button) => { button.disabled = !(jetSelected || state.onFoot); });
    document.querySelectorAll('[data-control="jumpQueued"]').forEach((button) => { button.disabled = !state.onFoot; });
    if (ui.fireGun) ui.fireGun.textContent = touchMode ? 'Fire' : 'Gun (G)';
    if (ui.fireMissile) ui.fireMissile.textContent = state.onFoot ? 'Reload' : touchMode ? 'Missile' : 'Missile (R)';
    document.querySelectorAll('.touch-controls [data-control="gun"]').forEach((button) => { button.textContent = state.onFoot ? 'Fire' : 'Gun'; });
    document.querySelectorAll('.touch-controls [data-control="missileQueued"]').forEach((button) => { button.textContent = state.onFoot ? 'Reload' : 'Missile'; });
    document.querySelectorAll('.touch-controls [data-control="throttle"]').forEach((button) => { button.textContent = state.onFoot ? 'Forward' : 'Go'; });
    document.querySelectorAll('.touch-controls [data-control="brake"]').forEach((button) => { button.textContent = state.onFoot ? 'Back' : 'Brake'; });
    document.querySelectorAll('.touch-controls [data-control="boost"]').forEach((button) => { button.textContent = state.onFoot ? 'Sprint' : 'Boost'; });
    document.querySelectorAll('.touch-controls [data-control="strafeLeft"]').forEach((button) => { button.textContent = state.onFoot ? 'Strafe L' : 'Drift L'; });
    document.querySelectorAll('.touch-controls [data-control="strafeRight"]').forEach((button) => { button.textContent = state.onFoot ? 'Strafe R' : 'Drift R'; });
    const touchVehicle = document.querySelector('[data-action="vehicle"]');
    if (touchVehicle) touchVehicle.textContent = state.onFoot ? 'Enter' : jetSelected ? 'Fly' : 'Exit';
    const touchInteract = document.querySelector('[data-action="interact"]');
    if (touchInteract) touchInteract.textContent = 'Use';
    document.querySelectorAll('[data-control="boost"]').forEach((button) => { button.disabled = !jetSelected && !state.onFoot; });
    document.querySelectorAll('[data-control="strafeLeft"], [data-control="strafeRight"]').forEach((button) => { button.disabled = !jetSelected && !state.onFoot; });
    document.querySelectorAll('[data-control="airBrake"]').forEach((button) => { button.disabled = !jetSelected || state.onFoot; });
    document.querySelectorAll('.touch-controls [data-control="handbrake"]').forEach((button) => { button.disabled = state.onFoot; });
    ui.camera.textContent = `Camera: ${CAMERA_MODES[CAMERA_MODE_VALUES.indexOf(cameraMode)]}`;
    ui.photoMode.textContent = photoMode ? 'Exit Photo' : 'Photo Mode';
    ui.gameShell.classList.toggle('photo-mode', photoMode);
    [ui.photoZoom, ui.photoFov, ui.photoLeft, ui.photoRight].forEach((control) => {
      control.disabled = !photoMode;
    });
    ui.mute.textContent = `Sound: ${muted ? 'Off' : 'On'}`;
    ui.mute.setAttribute('aria-pressed', String(muted));
    ui.owner.textContent = `Owner unlock: ${ownerMode ? 'On' : 'Off'}`;
    ui.owner.setAttribute('aria-pressed', String(ownerMode));
    ui.weatherSelect.value = weather;
    ui.timeSelect.value = timeOfDay;
    if (ui.timeCycle) ui.timeCycle.checked = graphicsSettings.timeCycle;
    if (ui.timeSlider) ui.timeSlider.value = graphicsSettings.timeMinutes;
    if (ui.qualitySelect) ui.qualitySelect.value = graphicsSettings.quality;
    if (ui.debugOverlays) ui.debugOverlays.checked = graphicsSettings.debugOverlays;
    if (ui.debugOverlay) {
      ui.debugOverlay.hidden = !graphicsSettings.debugOverlays;
      ui.debugOverlay.textContent = `Quality: ${graphicsSettings.quality} | Mode: ${state.mode} | Speed: ${Math.round(Math.abs(state.speed) * 3.6)} km/h | District: ${state.city ? state.city.district : 'Road'}`;
    }
    if (ui.activityStatus) {
      if (state.activity && activities) {
        const definition = activities.getActivity(state.activity.id);
        const timer = definition && definition.time > 0 ? ` · ${state.activity.timeLeft.toFixed(1)}s` : '';
        ui.activityStatus.textContent = `${definition ? definition.name : state.activity.id}: ${state.activity.message}${timer}`;
      } else {
        ui.activityStatus.textContent = 'Choose an activity and press Start Activity, or explore freely.';
      }
    }
    const jet = logic.getCar('fighter-jet');
    const jetUnlocked = ownerMode || profile.jetUnlocked;
    ui.jet.textContent = jetUnlocked ? 'Fighter Jet: Unlocked' : `Unlock Jet: ${profile.points}/${jet.cost} pts`;
    ui.jet.disabled = jetUnlocked || profile.points < jet.cost;
    const selectedCar = logic.getCar(state.carId);
    const selectedLocked = !ownerMode && !logic.isCarUnlocked(selectedCar.id, false, profile);
    const dealershipDiscount = state.city && state.city.nearbyLandmark && state.city.nearbyLandmark.type === 'dealership' ? state.city.nearbyLandmark.discount || 0.1 : 0;
    const selectedPrice = selectedCar.type === 'jet' ? `${selectedCar.cost} pts` : `$${Math.round(selectedCar.price * (1 - dealershipDiscount))}${dealershipDiscount ? ' dealership' : ''}`;
    ui.buyCar.textContent = selectedLocked ? `Buy ${selectedCar.name}: ${selectedPrice}` : 'Owned';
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
      ui.overlaySubtitle.textContent = state.reward > 0 ? `Reward: $${state.reward}` : (touchMode ? 'Tap Restart' : 'Press Enter or Restart');
    }
    let message = state.message;
    if (!started) message = 'Choose a mode and press Start';
    else if (state.gameOver) message = state.reward > 0 ? `Finished! Reward: $${state.reward}` : state.message;
    else if (state.messageTime <= 0) {
      const hints = {
        'free-roam': `${state.city ? state.city.district : 'City'} · Explore and discover landmarks`,
        'time-trial': 'Reach 2000m before time runs out',
        'drift-challenge': 'Hold Space + steer to drift',
        'speed-challenge': 'Reach 85% of top speed',
        'checkpoint-race': 'Pass 5 checkpoints',
        'drag-race': 'Reach 1000m first'
      };
      if (state.onFoot) {
        const navigation = window.OnFoot ? window.OnFoot.getNavigationText(state) : '';
        message = navigation || 'Mouse look + WASD · Shift sprint · Space jump · E talk/store · G/click fire · 1/2/3 equip · Tab map';
      } else {
        message = state.offRoad ? 'Off road! Steer back onto the track' : hints[state.mode] || 'Find the next checkpoint';
      }
    }
    ui.message.textContent = message;
    ui.message.classList.toggle('alert', state.offRoad || state.gameOver);
  }

  function applyRoadRuleFine() {
    if (!state.city || !state.city.roadFine) return;
    const fine = state.city.roadFine;
    state.city.roadFine = 0;
    profile.money = Math.max(0, profile.money - fine);
    profile.roadFines = (profile.roadFines || 0) + fine;
    state.message = `Road rule fine: $${fine}`;
    state.messageTime = 3;
    saveProfile();
  }

  function frame(now) {
    const dt = lastTime ? Math.min((now - lastTime) / 1000, graphicsSettings.physics.maxDelta) : 0;
    lastTime = now;
    const previousMinutes = graphicsSettings.timeMinutes;
    if (graphicsSettings.timeCycle) {
      graphicsSettings.timeMinutes = (graphicsSettings.timeMinutes + dt * 2) % 1440;
      if (Math.floor(previousMinutes / 30) !== Math.floor(graphicsSettings.timeMinutes / 30)) saveGraphicsSettings();
    }
    timeOfDay = lighting ? lighting.getPeriod(graphicsSettings.timeMinutes) : timeOfDay;
    rainIntensity += ((weather === 'rain' ? 1 : 0) - rainIntensity) * Math.min(1, dt * 0.7);
    fogIntensity += ((weather === 'fog' ? 1 : 0) - fogIntensity) * Math.min(1, dt * 0.7);
    state.weather = weather;
    state.timeOfDay = timeOfDay;
    state.timeMinutes = graphicsSettings.timeMinutes;
    state.rainIntensity = rainIntensity;
    state.fogIntensity = fogIntensity;
    state.quality = graphicsSettings.quality;
    state.physicsMaxDelta = graphicsSettings.physics.maxDelta;
    state.photo = { zoom: photoZoom, fov: photoFov, orbit: photoOrbit };
    if (started && !state.gameOver && !photoMode && !menuOpen && !storeOpen && !inventoryOpen) {
      const previousGear = state.gear;
      const previousDamage = state.damage;
      let discovered = [];
      if (state.mode === 'free-roam' && window.CityEngine) {
        if (!state.city) window.CityEngine.createCityState(state, profile.cityPosition);
        window.CityEngine.updateState(state, input, dt, logic);
        applyRoadRuleFine();
        state.city.discovered = profile.discovered;
        discovered = window.CityEngine.getNearbyLocations(state.city.x, state.city.z)
          .map((location) => logic.discoverLocation(profile, location.id))
          .filter(Boolean);
      } else {
        logic.updateState(state, input, dt);
        discovered = logic.discoverLocations(profile, state.progress);
      }
      if (window.OnFoot) window.OnFoot.updateNavigation(state);
      if (!state.onFoot && window.JetWeapons) window.JetWeapons.update(state, input, dt);
      if (activities && state.activity && !state.onFoot) {
        const previousStatus = state.activity.status;
        activities.updateActivity(state, dt, logic, profile);
        if (previousStatus !== state.activity.status) {
          saveProfile();
          renderCareerPanels();
        }
      }
      if (!state.onFoot) logic.recordDrive(profile, state, dt);
      if (state.onFoot && now - lastFootSave > 5000) {
        saveProfile();
        lastFootSave = now;
      }
      if (discovered.length) {
        customizationMessage = `Discovered ${discovered[0].name}`;
        saveProfile();
      }
      const unlocked = logic.checkAchievements(profile);
      if (unlocked.length) {
        customizationMessage = `Achievement: ${unlocked[0].name}`;
        saveProfile();
      }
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
      logic.recordRaceResult(profile, state);
      if (state.reward > 0) logic.claimReward(profile, state.reward);
      logic.checkAchievements(profile);
      saveProfile();
    }
    updateAudio();
    renderer.render(state, input, photoMode ? 3 : cameraMode, now);
    drawMinimap();
    updateUI();
    if (now - lastCareerRender > 500) {
      lastCareerRender = now;
      renderCareerPanels();
    }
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
    Space: 'handbrake',
    KeyQ: 'strafeLeft',
    KeyE: 'strafeRight',
    ShiftLeft: 'boost',
    ShiftRight: 'boost',
    ControlLeft: 'airBrake',
    ControlRight: 'airBrake',
    KeyG: 'gun',
    KeyR: 'missileQueued'
  };

  window.addEventListener('keydown', (event) => {
    if (photoMode && (event.code === 'KeyA' || event.code === 'ArrowLeft')) {
      photoOrbit -= 0.2;
      event.preventDefault();
      return;
    }
    if (photoMode && (event.code === 'KeyD' || event.code === 'ArrowRight')) {
      photoOrbit += 0.2;
      event.preventDefault();
      return;
    }
    const control = keyMap[event.code];
    const footInteractionKey = state.onFoot && event.code === 'KeyE' && hasNearbyFootInteraction();
    if (control && !footInteractionKey) {
      if (control === 'missileQueued' && event.repeat) {
        event.preventDefault();
        return;
      }
      input[control] = true;
      ensureAudio();
      event.preventDefault();
    }
    if (event.code === 'Space' && state.onFoot && !event.repeat) {
      input.jumpQueued = true;
      event.preventDefault();
    }
    if (event.code === 'Tab' && !event.repeat) {
      toggleMap();
      event.preventDefault();
    }
    if (state.onFoot && !event.repeat && /^Digit[123]$/.test(event.code) && window.OnFoot) {
      const weapon = window.OnFoot.WEAPONS[Number(event.code.slice(-1)) - 1];
      if (weapon) {
        if (!state.player.inventory.owned.includes(weapon.id)) {
          state.message = `Buy ${weapon.name} at a gun store first`;
          state.messageTime = 2;
        } else {
          window.OnFoot.equip(state, weapon.id);
          saveProfile();
        }
        updateUI();
        event.preventDefault();
      }
    }
    if (event.code === 'Enter' && !event.repeat && (!started || state.gameOver)) {
      startGame();
      event.preventDefault();
    }
    if (event.code === 'KeyC' && !event.repeat) cycleCamera();
    if (event.code === 'KeyF' && !event.repeat) {
      toggleVehicleOrFlight();
      event.preventDefault();
    }
    if (event.code === 'KeyE' && !event.repeat) {
      if (state.onFoot) {
        if (hasNearbyFootInteraction()) interactOnFoot();
      } else if (!(logic.getCar(state.carId).type === 'jet' && state.flying)) interactWithLandmark();
      event.preventDefault();
    }
    if (event.code === 'KeyI' && !event.repeat) {
      toggleInventory();
      event.preventDefault();
    }
    if (event.code === 'Escape') closePanels();
    if (event.code === 'KeyX' && !event.repeat) {
      logic.toggleTransmission(state);
      ensureAudio();
    }
    if ((event.code === 'ShiftLeft' || event.code === 'ShiftRight') && started && !state.gameOver && !state.onFoot && !(logic.getCar(state.carId).type === 'jet' && state.flying)) {
      if (!event.repeat) logic.shiftGear(state, 1);
      event.preventDefault();
    }
    if ((event.code === 'ControlLeft' || event.code === 'ControlRight') && started && !state.gameOver && !state.onFoot && !(logic.getCar(state.carId).type === 'jet' && state.flying)) {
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

  const gameCanvas = document.getElementById('game');
  if (gameCanvas) {
    gameCanvas.addEventListener('pointerdown', (event) => {
      if (!state.onFoot || !started || storeOpen || inventoryOpen) return;
      input.fireQueued = true;
      lookPointer = event.pointerId;
      lookX = Number.isFinite(event.clientX) ? event.clientX : 0;
      if (gameCanvas.setPointerCapture) gameCanvas.setPointerCapture(event.pointerId);
      ensureAudio();
      event.preventDefault();
    });
    gameCanvas.addEventListener('pointermove', (event) => {
      if (!state.onFoot || !started || storeOpen || inventoryOpen || !state.player) return;
      const clientDelta = lookPointer !== null && event.pointerId === lookPointer && Number.isFinite(event.clientX) ? event.clientX - lookX : 0;
      const delta = Number.isFinite(event.movementX) && event.movementX ? event.movementX : clientDelta;
      if (lookPointer !== null && event.pointerId === lookPointer) lookX = Number.isFinite(event.clientX) ? event.clientX : lookX;
      if (!delta) return;
      state.player.heading += delta * 0.0025;
      if (state.city) state.city.heading = state.player.heading;
    });
    const releaseLook = (event) => {
      if (lookPointer !== null && event.pointerId === lookPointer) lookPointer = null;
    };
    gameCanvas.addEventListener('pointerup', releaseLook);
    gameCanvas.addEventListener('pointercancel', releaseLook);
  }
  if (ui.minimap) {
    ui.minimap.addEventListener('click', (event) => {
      if (!state.city || !window.CityEngine || !window.OnFoot) return;
      const bounds = ui.minimap.getBoundingClientRect();
      const clickX = logic.clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
      const clickY = logic.clamp((event.clientY - bounds.top) / bounds.height, 0, 1);
      const citySize = window.CityEngine.CITY_SIZE;
      const candidates = window.OnFoot.getStores(state).filter((entry) => Math.hypot(entry.x / citySize - clickX, entry.z / citySize - clickY) < 0.06);
      let store = candidates[0] || null;
      if (candidates.length > 1) {
        const currentIndex = candidates.findIndex((entry) => state.navigation && entry.id === state.navigation.storeId);
        store = candidates[(currentIndex + 1) % candidates.length];
      }
      const navigation = window.OnFoot.setNavigation(state, store ? store.x : clickX * citySize, store ? store.z : clickY * citySize, store ? store.name : 'Map point');
      navigation.storeId = store ? store.id : null;
      saveProfile();
      updateUI();
    });
  }

  window.addEventListener('blur', resetInput);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resetInput();
      lastTime = 0;
    }
  });

  document.querySelectorAll('.touch-controls button').forEach((button) => {
    if (window.DeviceInput && window.DeviceInput.preventTextCallout) {
      window.DeviceInput.preventTextCallout(button, button.hasAttribute('data-control'));
    }
  });

  document.querySelectorAll('[data-control]').forEach((button) => {
    const control = button.dataset.control;
    let activePointer = null;
    const release = (event) => {
      if (event && activePointer !== null && event.pointerId !== activePointer) return;
      activePointer = null;
      input[control] = false;
      button.classList.remove('active');
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      ensureAudio();
      activePointer = event.pointerId;
      input[control] = true;
      button.classList.add('active');
      if (button.setPointerCapture) button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  });

  document.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      const action = button.dataset.action;
      if (action === 'toggle-secondary') {
        const panel = document.getElementById('touch-secondary');
        setTouchSecondary(Boolean(panel && panel.hidden));
      } else if (action === 'interact') interactWithLandmark();
      else if (action === 'vehicle') toggleVehicleOrFlight();
      else if (action === 'inventory') toggleInventory();
      else if (action === 'map') toggleMap();
      else if (action === 'camera') cycleCamera();
      else if (action === 'fullscreen') toggleFullscreen();
    });
  });

  ui.menuPlay.addEventListener('click', startFromMenu);
  ui.menuGarage.addEventListener('click', () => closeMainMenu('garage'));
  ui.menuCareer.addEventListener('click', () => closeMainMenu('career'));
  ui.menuSettings.addEventListener('click', () => closeMainMenu('settings'));
  if (ui.menuShare) ui.menuShare.addEventListener('click', shareGame);
  ui.menuHome.addEventListener('click', showMainMenu);
  ui.start.addEventListener('click', startGame);
  if (ui.startActivity) ui.startActivity.addEventListener('click', startSelectedActivity);
  if (ui.interact) ui.interact.addEventListener('click', interactWithLandmark);
  ui.modeSelect.addEventListener('change', () => {
    if (started) startGame();
    else {
      state = createGameState(state.carId, ui.modeSelect.value);
      updateUI();
    }
  });
  ui.transmission.addEventListener('click', () => {
    logic.toggleTransmission(state);
    ensureAudio();
  });
  ui.flight.addEventListener('click', toggleFlight);
  if (ui.onFoot) ui.onFoot.addEventListener('click', toggleVehicleOrFlight);
  if (ui.inventoryButton) ui.inventoryButton.addEventListener('click', toggleInventory);
  if (ui.storeClose) ui.storeClose.addEventListener('click', closePanels);
  if (ui.inventoryClose) ui.inventoryClose.addEventListener('click', closePanels);
  if (ui.mapButton) ui.mapButton.addEventListener('click', toggleMap);
  if (ui.fullscreenButton) ui.fullscreenButton.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => {
    if (ui.fullscreenButton) ui.fullscreenButton.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  });
  ui.camera.addEventListener('click', cycleCamera);
  ui.photoMode.addEventListener('click', () => {
    photoMode = !photoMode;
    if (photoMode) {
      resetInput();
      state.speed = 0;
    }
    updateUI();
  });
  ui.photoZoom.addEventListener('input', (event) => {
    photoZoom = Number(event.target.value);
  });
  ui.photoFov.addEventListener('input', (event) => {
    photoFov = Number(event.target.value);
  });
  ui.photoLeft.addEventListener('click', () => {
    photoOrbit -= 0.4;
  });
  ui.photoRight.addEventListener('click', () => {
    photoOrbit += 0.4;
  });
  ui.repairCar.addEventListener('click', () => {
    const result = logic.repairVehicle(profile, state.carId, state.damage);
    if (result.success) {
      state.damage = 0;
      customizationMessage = `Repaired for $${result.cost}`;
    } else {
      customizationMessage = result.cost ? `Need $${result.cost} for repairs` : 'No damage to repair';
    }
    state.message = customizationMessage;
    state.messageTime = 3;
    saveProfile();
    updateUI();
  });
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
    if (config) {
      const minutes = timeOfDay === 'night' ? 0 : timeOfDay === 'sunset' ? 1080 : 720;
      graphicsSettings = config.normalizeConfig({ ...graphicsSettings, timeCycle: false, timeMinutes: minutes });
      saveGraphicsSettings();
    }
    updateUI();
  });
  if (ui.timeCycle) {
    ui.timeCycle.addEventListener('change', () => {
      if (!config) return;
      graphicsSettings = config.normalizeConfig({ ...graphicsSettings, timeCycle: ui.timeCycle.checked });
      saveGraphicsSettings();
      updateUI();
    });
  }
  if (ui.timeSlider) {
    ui.timeSlider.addEventListener('input', () => {
      if (!config) return;
      graphicsSettings = config.normalizeConfig({ ...graphicsSettings, timeCycle: false, timeMinutes: Number(ui.timeSlider.value) });
      timeOfDay = lighting ? lighting.getPeriod(graphicsSettings.timeMinutes) : timeOfDay;
      saveGraphicsSettings();
      updateUI();
    });
  }
  if (ui.qualitySelect) {
    ui.qualitySelect.addEventListener('change', () => {
      if (!config) return;
      graphicsSettings = config.normalizeConfig({ ...graphicsSettings, quality: ui.qualitySelect.value });
      if (!saveGraphicsSettings()) customizationMessage = 'Graphics preference could not be saved';
      state.quality = graphicsSettings.quality;
      updateUI();
    });
  }
  if (ui.debugOverlays) {
    ui.debugOverlays.addEventListener('change', () => {
      if (!config) return;
      graphicsSettings = config.normalizeConfig({ ...graphicsSettings, debugOverlays: ui.debugOverlays.checked });
      if (!saveGraphicsSettings()) customizationMessage = 'Graphics preference could not be saved';
      updateUI();
    });
  }
  ui.resetGame.addEventListener('click', resetGame);
  ui.paint.addEventListener('input', (event) => updateCustomization('paint', event.target.value));
  ui.finish.addEventListener('change', (event) => updateCustomization('finish', event.target.value));
  ui.tint.addEventListener('change', (event) => updateCustomization('tint', event.target.value));
  ui.livery.addEventListener('change', (event) => updateCustomization('livery', event.target.value));
  ui.interior.addEventListener('change', (event) => updateCustomization('interior', event.target.value));
  ui.rims.addEventListener('change', (event) => updateCustomization('rims', event.target.value));
  ui.bodyKit.addEventListener('change', (event) => updateCustomization('bodyKit', event.target.value));
  ui.spoiler.addEventListener('change', (event) => updateCustomization('spoiler', event.target.checked));
  ui.upgradeEngine.addEventListener('click', () => buyUpgrade('engine'));
  ui.upgradeBrakes.addEventListener('click', () => buyUpgrade('brakes'));
  ui.upgradeSuspension.addEventListener('click', () => buyUpgrade('suspension'));
  ui.upgradeTyres.addEventListener('click', () => buyUpgrade('tyres'));
  ui.upgradeExhaust.addEventListener('click', () => buyUpgrade('exhaust'));
  ui.carSelect.addEventListener('change', () => {
    if (started) startGame();
    else selectCar(ui.carSelect.value);
  });

  timeOfDay = lighting ? lighting.getPeriod(graphicsSettings.timeMinutes) : timeOfDay;
  populateActivityOptions();
  populateCarOptions();
  const initialId = prepareCarSelection(ui.carSelect.value || logic.CARS[0].id);
  state = createGameState(initialId, ui.modeSelect.value);
  syncCustomizationUI();
  updateUI();
  renderCareerPanels();
  requestAnimationFrame(frame);
})();
