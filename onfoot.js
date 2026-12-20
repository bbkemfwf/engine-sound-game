(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.OnFoot = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const Geometry = root.Geometry || (typeof require === 'function' ? require('./geometry.js') : null);
  const Materials = root.GameMaterials || (typeof require === 'function' ? require('./materials.js') : null);
  const Logic = root.EngineLogic || (typeof require === 'function' ? require('./logic.js') : null);
  if (!Geometry || !Materials || !Logic) throw new Error('On-foot dependencies failed to load');
  const M = Materials.MATERIALS;
  const WEAPONS = [
    { id: 'pistol', name: 'Pistol', price: 250, ammoPrice: 25, capacity: 12, damage: 34, rate: 0.35, range: 55 },
    { id: 'smg', name: 'SMG', price: 600, ammoPrice: 50, capacity: 30, damage: 20, rate: 0.1, range: 65 },
    { id: 'rifle', name: 'Rifle', price: 1200, ammoPrice: 75, capacity: 20, damage: 55, rate: 0.5, range: 90 }
  ];
  const STORE_LAYOUT = [
    { id: 'old-town-guns', name: 'Old Town Guns', type: 'gun', x: 108, z: 108 },
    { id: 'old-town-market', name: 'Old Town Supermarket', type: 'market', x: 92, z: 108 },
    { id: 'downtown-guns', name: 'Downtown Guns', type: 'gun', fx: 0.25, fz: 0.25 },
    { id: 'downtown-market', name: 'Downtown Supermarket', type: 'market', fx: 0.25, fz: 0.26 },
    { id: 'waterfront-guns', name: 'Waterfront Guns', type: 'gun', fx: 0.75, fz: 0.75 },
    { id: 'waterfront-market', name: 'Waterfront Supermarket', type: 'market', fx: 0.75, fz: 0.76 }
  ];
  const DIALOGUE = [
    'Hey, nice weather!',
    'Watch the traffic!',
    'The gun store is marked on your map.',
    'Stay on the sidewalk!'
  ];

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function worldSize() {
    return root.CityEngine && Number.isFinite(root.CityEngine.CITY_SIZE) ? root.CityEngine.CITY_SIZE : 10000000;
  }

  function getWeapon(id) {
    return WEAPONS.find((weapon) => weapon.id === id) || null;
  }

  function getStores() {
    const size = worldSize();
    return STORE_LAYOUT.map((store) => ({
      ...store,
      x: Number.isFinite(store.x) ? store.x : clamp(store.fx * size + 10, 20, size - 20),
      z: Number.isFinite(store.z) ? store.z : clamp(store.fz * size + 10, 20, size - 20)
    }));
  }

  function getStoreItems(type) {
    if (type === 'market') {
      return [
        { id: 'energy', kind: 'energy', name: 'Energy pack', price: 10, description: 'Restore stamina and health' },
        { id: 'pistol-ammo', kind: 'ammo', weaponId: 'pistol', name: 'Pistol ammo', price: 25, description: '12 reserve rounds' }
      ];
    }
    return WEAPONS.flatMap((weapon) => [
      { id: weapon.id, kind: 'weapon', name: weapon.name, price: weapon.price, description: `${weapon.damage} damage · ${weapon.capacity}-round magazine` },
      { id: `${weapon.id}-ammo`, kind: 'ammo', weaponId: weapon.id, name: `${weapon.name} ammo`, price: weapon.ammoPrice, description: `${weapon.capacity} reserve rounds` }
    ]);
  }

  function findItem(id) {
    for (const type of ['gun', 'market']) {
      const item = getStoreItems(type).find((entry) => entry.id === id);
      if (item) return item;
    }
    return null;
  }

  function ensureState(state) {
    if (!state.player) state.player = {};
    const player = state.player;
    const city = state.city;
    if (!Number.isFinite(player.x)) player.x = city ? city.x : 0;
    if (!Number.isFinite(player.z)) player.z = city ? city.z : 0;
    if (!Number.isFinite(player.heading)) player.heading = city ? city.heading : 0;
    if (!Number.isFinite(player.stamina)) player.stamina = 100;
    if (!Number.isFinite(player.health)) player.health = 100;
    if (!Number.isFinite(player.y)) player.y = 0;
    if (!Number.isFinite(player.verticalVelocity)) player.verticalVelocity = 0;
    if (!Number.isFinite(player.kills)) player.kills = 0;
    if (!Number.isFinite(player.fireCooldown)) player.fireCooldown = 0;
    if (!Number.isFinite(player.walkPhase)) player.walkPhase = 0;
    if (typeof state.onFoot !== 'boolean') state.onFoot = false;
    if (!Array.isArray(state.playerShots)) state.playerShots = [];
    if (!player.inventory) player.inventory = { owned: ['pistol'], ammo: { pistol: 12 } };
    const inventory = player.inventory;
    if (!Array.isArray(inventory.owned)) inventory.owned = ['pistol'];
    if (!inventory.ammo) inventory.ammo = {};
    if (!player.magazine) player.magazine = { pistol: 12 };
    WEAPONS.forEach((weapon) => {
      if (!Number.isFinite(inventory.ammo[weapon.id])) inventory.ammo[weapon.id] = 0;
      if (!Number.isFinite(player.magazine[weapon.id])) {
        player.magazine[weapon.id] = inventory.owned.includes(weapon.id) ? Math.min(weapon.capacity, inventory.ammo[weapon.id]) : 0;
      }
    });
    if (!inventory.owned.includes(player.selected)) {
      player.selected = inventory.owned.find((id) => player.magazine[id] > 0) || inventory.owned[0] || null;
    }
    return state;
  }

  function canStand(cityEngine, x, z) {
    const size = cityEngine && Number.isFinite(cityEngine.CITY_SIZE) ? cityEngine.CITY_SIZE : worldSize();
    if (x < 2 || z < 2 || x > size - 2 || z > size - 2) return false;
    return !cityEngine || !cityEngine.collidesWithBuilding(x, z);
  }

  function toggleVehicle(state, cityEngine) {
    ensureState(state);
    const city = state.city;
    if (!city) return false;
    const player = state.player;
    if (!state.onFoot) {
      if (city.insideLandmark) {
        state.message = 'Exit the building before entering your vehicle';
        state.messageTime = 2;
        return false;
      }
      const parked = { x: city.x, z: city.z, heading: city.heading };
      const rightX = Math.cos(parked.heading);
      const rightZ = -Math.sin(parked.heading);
      const forwardX = Math.sin(parked.heading);
      const forwardZ = Math.cos(parked.heading);
      const candidates = [
        [parked.x + rightX * 2.2, parked.z + rightZ * 2.2],
        [parked.x - rightX * 2.2, parked.z - rightZ * 2.2],
        [parked.x - forwardX * 2.5, parked.z - forwardZ * 2.5],
        [parked.x + forwardX * 2.5, parked.z + forwardZ * 2.5]
      ];
      const position = candidates.find(([x, z]) => canStand(cityEngine, x, z)) || [parked.x, parked.z];
      state.onFoot = true;
      state.speed = 0;
      state.lateralVelocity = 0;
      city.parkedPosition = parked;
      player.x = position[0];
      player.z = position[1];
      player.heading = parked.heading;
      player.y = 0;
      player.verticalVelocity = 0;
      city.x = player.x;
      city.z = player.z;
      city.heading = player.heading;
      state.message = 'On foot — WASD move, Shift sprint, E interact, Space fire, F enter car';
      state.messageTime = 4;
      return true;
    }
    const parked = city.parkedPosition;
    if (!parked || Math.hypot(player.x - parked.x, player.z - parked.z) > 4.5) {
      state.message = 'Return to your parked car to enter it';
      state.messageTime = 2;
      return false;
    }
    state.onFoot = false;
    city.x = parked.x;
    city.z = parked.z;
    city.heading = parked.heading;
    delete city.parkedPosition;
    player.x = city.x;
    player.z = city.z;
    player.heading = city.heading;
    player.y = 0;
    player.verticalVelocity = 0;
    state.message = 'Back in your vehicle';
    state.messageTime = 2;
    return true;
  }

  function restore(state, saved) {
    ensureState(state);
    if (!saved || typeof saved !== 'object') return state;
    const player = state.player;
    ['x', 'z', 'heading', 'y', 'verticalVelocity', 'stamina', 'health', 'kills'].forEach((key) => {
      if (Number.isFinite(saved[key])) player[key] = saved[key];
    });
    if (saved.inventory && typeof saved.inventory === 'object') {
      player.inventory = {
        owned: Array.isArray(saved.inventory.owned) ? [...saved.inventory.owned] : ['pistol'],
        ammo: { ...(saved.inventory.ammo || {}) }
      };
    }
    if (saved.magazine && typeof saved.magazine === 'object') player.magazine = { ...saved.magazine };
    if (typeof saved.selected === 'string') player.selected = saved.selected;
    state.onFoot = Boolean(saved.onFoot);
    ensureState(state);
    if (state.onFoot && state.city) {
      state.city.parkedPosition = { x: state.city.x, z: state.city.z, heading: state.city.heading };
      state.city.x = player.x;
      state.city.z = player.z;
      state.city.heading = player.heading;
    }
    return state;
  }

  function getNearbyStore(state, radius = 7) {
    ensureState(state);
    const player = state.player;
    return getStores().find((store) => Math.hypot(store.x - player.x, store.z - player.z) <= radius) || null;
  }

  function getNearbyPedestrian(state, radius = 3) {
    ensureState(state);
    if (!state.city) return null;
    const player = state.player;
    return state.city.pedestrians
      .filter((pedestrian) => !pedestrian.down && pedestrian.active !== false)
      .map((pedestrian) => ({ pedestrian, distance: Math.hypot(pedestrian.x - player.x, pedestrian.z - player.z) }))
      .filter((entry) => entry.distance <= radius)
      .sort((a, b) => a.distance - b.distance)[0]?.pedestrian || null;
  }

  function talkToPedestrian(state, pedestrian) {
    if (!pedestrian || pedestrian.down) return false;
    pedestrian.talked = true;
    pedestrian.wait = 2;
    const line = DIALOGUE[Math.abs(pedestrian.id || 0) % DIALOGUE.length];
    state.message = `Pedestrian: “${line}”`;
    state.messageTime = 3;
    return line;
  }

  function buy(state, itemId, profile) {
    ensureState(state);
    const item = findItem(itemId);
    if (!item || !profile) return false;
    const player = state.player;
    if (item.kind === 'weapon' && player.inventory.owned.includes(item.id)) {
      state.message = `${item.name} is already in your inventory`;
      state.messageTime = 2;
      return false;
    }
    if (item.kind === 'ammo') {
      const weapon = getWeapon(item.weaponId);
      const reserve = player.inventory.ammo[item.weaponId] || 0;
      if (!weapon || reserve >= weapon.capacity * 3) {
        state.message = 'Ammo reserve is full';
        state.messageTime = 2;
        return false;
      }
    }
    if (!Number.isFinite(profile.money) || profile.money < item.price) {
      state.message = `Not enough money — ${item.name} costs $${item.price}`;
      state.messageTime = 2;
      return false;
    }
    profile.money -= item.price;
    if (item.kind === 'weapon') {
      player.inventory.owned.push(item.id);
      player.magazine[item.id] = getWeapon(item.id).capacity;
      player.selected = item.id;
      state.message = `Bought ${item.name}`;
    } else if (item.kind === 'ammo') {
      const weapon = getWeapon(item.weaponId);
      const reserve = player.inventory.ammo[item.weaponId] || 0;
      player.inventory.ammo[item.weaponId] = Math.min(weapon.capacity * 3, reserve + weapon.capacity);
      state.message = `Bought ${item.name}`;
    } else if (item.kind === 'energy') {
      player.stamina = 100;
      player.health = 100;
      state.message = 'Energy pack used — stamina and health restored';
    }
    state.messageTime = 2;
    return true;
  }

  function equip(state, weaponId) {
    ensureState(state);
    if (!state.player.inventory.owned.includes(weaponId) || !getWeapon(weaponId)) return false;
    state.player.selected = weaponId;
    state.message = `${getWeapon(weaponId).name} equipped`;
    state.messageTime = 2;
    return true;
  }

  function reload(state) {
    ensureState(state);
    const player = state.player;
    const weapon = getWeapon(player.selected);
    if (!weapon || !player.inventory.owned.includes(weapon.id) || player.reloading) return false;
    if (player.magazine[weapon.id] >= weapon.capacity) {
      state.message = 'Magazine already full';
      state.messageTime = 1.5;
      return false;
    }
    if ((player.inventory.ammo[weapon.id] || 0) <= 0) {
      state.message = 'No reserve ammo — buy ammo at a store';
      state.messageTime = 2;
      return false;
    }
    player.reloading = { weaponId: weapon.id, timer: 1.4 };
    state.message = `Reloading ${weapon.name}`;
    state.messageTime = 1.5;
    return true;
  }

  function updateReload(state, step) {
    const player = state.player;
    if (!player.reloading) return;
    player.reloading.timer -= step;
    if (player.reloading.timer > 0) return;
    const weapon = getWeapon(player.reloading.weaponId);
    if (weapon) {
      const needed = weapon.capacity - player.magazine[weapon.id];
      const loaded = Math.min(needed, player.inventory.ammo[weapon.id] || 0);
      player.magazine[weapon.id] += loaded;
      player.inventory.ammo[weapon.id] -= loaded;
      state.message = `${weapon.name} reloaded`;
      state.messageTime = 1.5;
    }
    player.reloading = null;
  }

  function fire(state) {
    ensureState(state);
    const player = state.player;
    const weapon = getWeapon(player.selected);
    if (!weapon || !player.inventory.owned.includes(weapon.id)) {
      state.message = 'No weapon equipped — visit a gun store';
      state.messageTime = 1.5;
      return false;
    }
    if (player.reloading || player.fireCooldown > 0) return false;
    if (player.magazine[weapon.id] <= 0) {
      if (!reload(state)) {
        state.message = 'No ammo — buy ammo at a store';
        state.messageTime = 1.5;
      }
      return false;
    }
    player.magazine[weapon.id] -= 1;
    player.fireCooldown = weapon.rate;
    const directionX = Math.sin(player.heading);
    const directionZ = Math.cos(player.heading);
    const speed = 120;
    state.playerShots.push({
      x: player.x + directionX * 0.7,
      y: (player.y || 0) + 1.25,
      z: player.z + directionZ * 0.7,
      vx: directionX * speed,
      vz: directionZ * speed,
      life: weapon.range / speed,
      damage: weapon.damage,
      weapon: weapon.id
    });
    state.message = `${weapon.name} fired — ${player.magazine[weapon.id]} rounds`;
    state.messageTime = 1;
    if (player.magazine[weapon.id] <= 0 && (player.inventory.ammo[weapon.id] || 0) > 0) reload(state);
    return true;
  }

  function updateShots(state, step, cityEngine) {
    const player = state.player;
    const size = cityEngine && Number.isFinite(cityEngine.CITY_SIZE) ? cityEngine.CITY_SIZE : worldSize();
    state.playerShots.forEach((shot) => {
      shot.life -= step;
      const previousX = shot.x;
      const previousZ = shot.z;
      shot.x += shot.vx * step;
      shot.z += shot.vz * step;
      if (shot.life <= 0 || shot.x < 0 || shot.z < 0 || shot.x > size || shot.z > size) {
        shot.dead = true;
        return;
      }
      const segmentX = shot.x - previousX;
      const segmentZ = shot.z - previousZ;
      const segmentLength = segmentX * segmentX + segmentZ * segmentZ || 1;
      const target = state.city.pedestrians.find((pedestrian) => {
        if (pedestrian.down) return false;
        const projection = clamp(((pedestrian.x - previousX) * segmentX + (pedestrian.z - previousZ) * segmentZ) / segmentLength, 0, 1);
        const closestX = previousX + segmentX * projection;
        const closestZ = previousZ + segmentZ * projection;
        return Math.hypot(pedestrian.x - closestX, pedestrian.z - closestZ) < 1.2;
      });
      if (target) {
        target.down = true;
        target.active = false;
        player.kills += 1;
        shot.dead = true;
        state.message = 'Pedestrian down';
        state.messageTime = 1.5;
        return;
      }
      if (cityEngine && cityEngine.collidesWithBuilding(shot.x, shot.z)) shot.dead = true;
    });
    state.playerShots = state.playerShots.filter((shot) => !shot.dead);
  }

  function directionName(dx, dz) {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const angle = Math.atan2(dx, dz);
    return directions[(Math.round(angle / (Math.PI / 4)) + 8) % 8];
  }

  function updateNavigation(state, announce = false) {
    const navigation = state.navigation;
    if (!navigation) return;
    const player = state.player;
    const dx = navigation.x - player.x;
    const dz = navigation.z - player.z;
    navigation.distance = Math.hypot(dx, dz);
    navigation.direction = directionName(dx, dz);
    navigation.arrived = navigation.distance < 5;
    if (navigation.arrived && !navigation.announced) {
      state.message = `Arrived at ${navigation.label}`;
      state.messageTime = 2;
      navigation.announced = true;
    } else if (!navigation.arrived) {
      navigation.announced = false;
      if (announce) {
        state.message = `Directions: ${navigation.label} — ${Math.round(navigation.distance)}m ${navigation.direction}`;
        state.messageTime = 3;
      }
    }
  }

  function setNavigation(state, x, z, label) {
    ensureState(state);
    const size = worldSize();
    state.navigation = {
      x: clamp(Number.isFinite(x) ? x : state.player.x, 0, size),
      z: clamp(Number.isFinite(z) ? z : state.player.z, 0, size),
      label: label || 'Map point',
      distance: 0,
      direction: '',
      arrived: false,
      announced: false
    };
    updateNavigation(state, true);
    return state.navigation;
  }

  function getNavigationText(state) {
    const navigation = state.navigation;
    if (!navigation) return '';
    return `${navigation.label}: ${Math.round(navigation.distance)}m ${navigation.direction}${navigation.arrived ? ' · arrived' : ''}`;
  }

  function updateState(state, input, dt, logic, cityEngine) {
    ensureState(state);
    if (!state.onFoot || !state.city) return state;
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);
    const player = state.player;
    const city = state.city;
    player.fireCooldown = Math.max(0, player.fireCooldown - step);
    updateReload(state, step);
    const forward = (input.throttle ? 1 : 0) - (input.brake ? 1 : 0);
    const strafe = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const moving = forward !== 0 || strafe !== 0;
    const sprinting = Boolean(input.boost && moving && player.stamina > 0);
    const speed = sprinting ? 6 : 3.2;
    if (input.jumpQueued && player.y <= 0) {
      if (player.stamina >= 10) {
        player.verticalVelocity = 5.2;
        player.y = 0.01;
        player.stamina -= 10;
      } else {
        state.message = 'Too tired to jump';
        state.messageTime = 1.5;
      }
    }
    input.jumpQueued = false;
    player.verticalVelocity -= 14 * step;
    player.y = Math.max(0, player.y + player.verticalVelocity * step);
    if (player.y === 0) player.verticalVelocity = 0;
    const moveX = Math.sin(player.heading) * forward + Math.cos(player.heading) * strafe;
    const moveZ = Math.cos(player.heading) * forward - Math.sin(player.heading) * strafe;
    const moveLength = Math.hypot(moveX, moveZ);
    const distance = moveLength > 0 ? speed * step : 0;
    const directionX = moveLength > 0 ? moveX / moveLength : 0;
    const directionZ = moveLength > 0 ? moveZ / moveLength : 0;
    const nextX = player.x + directionX * distance;
    const nextZ = player.z + directionZ * distance;
    let moved = 0;
    if (canStand(cityEngine, nextX, nextZ)) {
      player.x = nextX;
      player.z = nextZ;
      moved = distance;
    } else {
      if (canStand(cityEngine, nextX, player.z)) {
        player.x = nextX;
        moved = distance;
      }
      if (canStand(cityEngine, player.x, nextZ)) {
        player.z = nextZ;
        moved = distance;
      }
    }
    player.walkPhase += Math.abs(moved) * 2;
    player.speed = Math.abs(moved) / Math.max(step, 0.0001);
    player.sprinting = sprinting && moved !== 0;
    if (player.sprinting) player.stamina = clamp(player.stamina - 18 * step, 0, 100);
    else player.stamina = clamp(player.stamina + 10 * step, 0, 100);
    city.x = player.x;
    city.z = player.z;
    city.heading = player.heading;
    city.distance += Math.abs(moved);
    state.speed = 0;
    state.offRoad = false;
    state.rpm = 900;
    const nearbyStore = getNearbyStore(state);
    const nearbyPedestrian = getNearbyPedestrian(state);
    player.nearbyStore = nearbyStore ? nearbyStore.id : null;
    player.nearbyPedestrian = nearbyPedestrian ? nearbyPedestrian.id : null;
    if (input.missileQueued) {
      reload(state);
      input.missileQueued = false;
    }
    if (input.fireQueued || input.gun) fire(state);
    input.fireQueued = false;
    updateShots(state, step, cityEngine);
    if (cityEngine && cityEngine.updateAmbient) cityEngine.updateAmbient(state, step);
    updateNavigation(state);
    state.messageTime = Math.max(0, (state.messageTime || 0) - step);
    return state;
  }

  function appendTransformed(data, local, center, angle) {
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    for (let index = 0; index < local.positions.length / 3; index += 1) {
      const offset = index * 3;
      const x = local.positions[offset];
      const y = local.positions[offset + 1];
      const z = local.positions[offset + 2];
      const normalX = local.normals[offset];
      const normalY = local.normals[offset + 1];
      const normalZ = local.normals[offset + 2];
      Geometry.pushVertex(
        data,
        [center[0] + x * cosine + z * sine, center[1] + y, center[2] - x * sine + z * cosine],
        [normalX * cosine + normalZ * sine, normalY, -normalX * sine + normalZ * cosine],
        [local.colors[offset], local.colors[offset + 1], local.colors[offset + 2]],
        local.materials[index] || 0
      );
    }
  }

  function addPlayerMesh(data, state) {
    const player = state.player;
    const local = Geometry.emptyData();
    const stride = Math.sin(player.walkPhase || 0) * 0.18;
    Geometry.addBox(local, [0, 1.05, 0], [0.55, 0.75, 0.32], [0.12, 0.2, 0.35], M.CLOTH);
    Geometry.addBox(local, [0, 1.65, 0], [0.34, 0.34, 0.34], [0.8, 0.58, 0.4], M.SKIN);
    Geometry.addBox(local, [-0.16, 0.48, stride], [0.18, 0.75, 0.22], [0.08, 0.1, 0.16], M.CLOTH);
    Geometry.addBox(local, [0.16, 0.48, -stride], [0.18, 0.75, 0.22], [0.08, 0.1, 0.16], M.CLOTH);
    Geometry.addBox(local, [-0.38, 1.05, 0], [0.16, 0.65, 0.2], [0.12, 0.2, 0.35], M.CLOTH);
    Geometry.addBox(local, [0.38, 1.05, 0], [0.16, 0.65, 0.2], [0.12, 0.2, 0.35], M.CLOTH);
    if (player.selected && player.inventory.owned.includes(player.selected)) {
      Geometry.addBox(local, [0.35, 1.15, 0.38], [0.13, 0.13, 0.75], [0.04, 0.05, 0.06], M.METAL);
    }
    appendTransformed(data, local, [player.x, player.y || 0, player.z], player.heading);
  }

  function addMesh(data, state) {
    ensureState(state);
    const city = state.city;
    if (!city) return;
    const viewDistance = root.CityEngine && Number.isFinite(root.CityEngine.VIEW_DISTANCE) ? root.CityEngine.VIEW_DISTANCE : 180;
    getStores().forEach((store) => {
      if (Math.hypot(store.x - city.x, store.z - city.z) > viewDistance) return;
      const color = store.type === 'market' ? [0.1, 0.8, 0.35] : [0.95, 0.55, 0.08];
      Geometry.addBox(data, [store.x, 1.5, store.z], [2.4, 3, 2.4], color, M.BUILDING);
      Geometry.addBox(data, [store.x, 3.4, store.z], [0.35, 1.2, 0.35], color, M.EMISSIVE);
    });
    if (state.navigation) {
      const navigation = state.navigation;
      if (Math.hypot(navigation.x - city.x, navigation.z - city.z) <= viewDistance) {
        Geometry.addBox(data, [navigation.x, 2.5, navigation.z], [0.25, 5, 0.25], [0.95, 0.75, 0.1], M.EMISSIVE);
      }
    }
    if (!state.onFoot) return;
    addPlayerMesh(data, state);
    state.playerShots.forEach((shot) => {
      const local = Geometry.emptyData();
      Geometry.addBox(local, [0, 0, 0], [0.1, 0.1, 0.8], [1, 0.75, 0.15], M.EMISSIVE);
      appendTransformed(data, local, [shot.x, shot.y, shot.z], Math.atan2(shot.vx, shot.vz));
    });
  }

  return {
    WEAPONS,
    ensureState,
    getStores,
    getStoreItems,
    getWeapon,
    toggleVehicle,
    restore,
    getNearbyStore,
    getNearbyPedestrian,
    talkToPedestrian,
    buy,
    equip,
    reload,
    fire,
    setNavigation,
    getNavigationText,
    updateState,
    addMesh
  };
});
