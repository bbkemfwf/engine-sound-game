(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.JetWeapons = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const Geometry = root.Geometry || (typeof require === 'function' ? require('./geometry.js') : null);
  const Materials = root.GameMaterials || (typeof require === 'function' ? require('./materials.js') : null);
  const Logic = root.EngineLogic || (typeof require === 'function' ? require('./logic.js') : null);
  if (!Geometry || !Materials || !Logic) throw new Error('Weapon dependencies failed to load');
  const M = Materials.MATERIALS;
  const MAX_MISSILES = 6;
  const GUN_CAPACITY = 250;
  const GUN_RELOAD_TIME = 2.5;
  const MISSILE_RELOAD_TIME = 3;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function ensureState(state) {
    if (!Array.isArray(state.projectiles)) state.projectiles = [];
    if (!Array.isArray(state.weaponEffects)) state.weaponEffects = [];
    if (!Number.isFinite(state.gunCooldown)) state.gunCooldown = 0;
    if (!Number.isFinite(state.missileCooldown)) state.missileCooldown = 0;
    if (!Number.isFinite(state.gunAmmo)) state.gunAmmo = GUN_CAPACITY;
    if (!Number.isFinite(state.gunReloadTimer)) state.gunReloadTimer = 0;
    if (!Number.isFinite(state.missiles)) state.missiles = MAX_MISSILES;
    if (!Number.isFinite(state.missileReloadTimer)) state.missileReloadTimer = 0;
    state.gunReloading = Boolean(state.gunReloading);
    state.missileReloading = Boolean(state.missileReloading);
    if (!Number.isFinite(state.weaponHits)) state.weaponHits = 0;
    if (!Number.isFinite(state.nextProjectileId)) state.nextProjectileId = 1;
    return state;
  }

  function getPose(state) {
    const progress = Number.isFinite(state.progress) ? state.progress : 0;
    const lateral = Number.isFinite(state.lateral) ? state.lateral : 0;
    const city = state.city;
    const x = city ? city.x : (state.mode === 'free-roam' ? 0 : -Logic.curveAt(progress)) - lateral;
    const z = city ? city.z : progress;
    const heading = city && Number.isFinite(city.heading)
      ? city.heading
      : Number.isFinite(state.flightHeading) ? state.flightHeading : 0;
    return {
      x,
      y: (Number.isFinite(state.altitude) ? state.altitude : 0) + 1.1,
      z,
      heading
    };
  }

  function startGunReload(state) {
    if (state.gunReloading) return;
    state.gunReloading = true;
    state.gunReloadTimer = GUN_RELOAD_TIME;
    state.message = 'Cannon empty — reloading 250 rounds';
    state.messageTime = 2;
  }

  function startMissileReload(state) {
    if (state.missileReloading) return;
    state.missileReloading = true;
    state.missileReloadTimer = MISSILE_RELOAD_TIME;
    state.message = 'Missiles empty — reloading';
    state.messageTime = 2;
  }

  function updateReload(state, type, step) {
    const gun = type === 'gun';
    const reloading = gun ? state.gunReloading : state.missileReloading;
    if (!reloading) return;
    const timerKey = gun ? 'gunReloadTimer' : 'missileReloadTimer';
    state[timerKey] = Math.max(0, state[timerKey] - step);
    if (state[timerKey] > 0) return;
    if (gun) {
      state.gunAmmo = GUN_CAPACITY;
      state.gunReloading = false;
      state.message = 'Cannon reloaded — 250 rounds';
    } else {
      state.missiles = MAX_MISSILES;
      state.missileReloading = false;
      state.message = 'Missiles reloaded — 6 ready';
    }
    state.messageTime = 2;
  }

  function fire(state, type) {
    if (!state || state.gameOver || Logic.getCar(state.carId).type !== 'jet') return false;
    ensureState(state);
    const cooldown = type === 'gun' ? state.gunCooldown : state.missileCooldown;
    if (cooldown > 0) return false;
    if (type === 'gun' && state.gunReloading) return false;
    if (type === 'missile' && state.missileReloading) return false;
    if (type === 'gun' && state.gunAmmo <= 0) {
      startGunReload(state);
      return false;
    }
    if (type === 'missile' && state.missiles <= 0) {
      startMissileReload(state);
      return false;
    }
    const pose = getPose(state);
    const vertical = clamp((state.verticalSpeed || 0) * 0.015, -0.18, 0.18);
    const direction = [Math.sin(pose.heading), vertical, Math.cos(pose.heading)];
    const length = Math.hypot(direction[0], direction[1], direction[2]) || 1;
    direction[0] /= length;
    direction[1] /= length;
    direction[2] /= length;
    const speed = type === 'gun' ? 220 : 90;
    const projectile = {
      id: state.nextProjectileId++,
      type,
      x: pose.x + direction[0] * 3,
      y: pose.y + direction[1] * 3,
      z: pose.z + direction[2] * 3,
      vx: direction[0] * speed,
      vy: direction[1] * speed,
      vz: direction[2] * speed,
      speed,
      life: type === 'gun' ? 1.4 : 7,
      damage: type === 'gun' ? 2 : 25
    };
    state.projectiles.push(projectile);
    if (type === 'gun') {
      state.gunCooldown = 0.09;
      state.gunAmmo -= 1;
      if (state.gunAmmo <= 0) startGunReload(state);
      else state.message = `Cannon fired — ${state.gunAmmo} rounds`;
    } else {
      state.missileCooldown = 1.1;
      state.missiles -= 1;
      if (state.missiles <= 0) startMissileReload(state);
      else state.message = `Missile away — ${state.missiles} remaining`;
    }
    state.messageTime = 1;
    return true;
  }

  function fireGun(state) {
    return fire(state, 'gun');
  }

  function fireMissile(state) {
    return fire(state, 'missile');
  }

  function impact(state, projectile) {
    projectile.dead = true;
    const life = projectile.type === 'missile' ? 0.65 : 0.18;
    state.weaponEffects.push({
      x: projectile.x,
      y: Math.max(0.2, projectile.y),
      z: projectile.z,
      life,
      maxLife: life,
      type: projectile.type
    });
    state.weaponHits += 1;
    state.message = projectile.type === 'missile' ? 'Missile impact' : 'Cannon impact';
    state.messageTime = 0.8;
  }

  function update(state, input, dt) {
    if (!state) return state;
    ensureState(state);
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);
    state.gunCooldown = Math.max(0, state.gunCooldown - step);
    state.missileCooldown = Math.max(0, state.missileCooldown - step);
    if (state.gunAmmo <= 0 && !state.gunReloading) startGunReload(state);
    if (state.missiles <= 0 && !state.missileReloading) startMissileReload(state);
    updateReload(state, 'gun', step);
    updateReload(state, 'missile', step);
    if (input.gun) fireGun(state);
    if (input.missileQueued) {
      fireMissile(state);
      input.missileQueued = false;
    }
    if (state.weaponsWereFlying && !state.flying) {
      const weaponsNeedReload = state.gunAmmo < GUN_CAPACITY || state.missiles < MAX_MISSILES || state.gunReloading || state.missileReloading;
      state.gunAmmo = GUN_CAPACITY;
      state.gunReloading = false;
      state.gunReloadTimer = 0;
      state.missiles = MAX_MISSILES;
      state.missileReloading = false;
      state.missileReloadTimer = 0;
      if (weaponsNeedReload) {
        state.message = 'Landing complete — weapons reloaded';
        state.messageTime = 2;
      }
    }
    state.weaponsWereFlying = Boolean(state.flying);
    const city = state.city;
    state.projectiles.forEach((projectile) => {
      projectile.life -= step;
      if (projectile.type === 'missile') {
        projectile.speed = Math.min(180, projectile.speed + 32 * step);
        const velocityLength = Math.hypot(projectile.vx, projectile.vy, projectile.vz) || 1;
        projectile.vx = projectile.vx / velocityLength * projectile.speed;
        projectile.vy = projectile.vy / velocityLength * projectile.speed;
        projectile.vz = projectile.vz / velocityLength * projectile.speed;
      }
      projectile.x += projectile.vx * step;
      projectile.y += projectile.vy * step;
      projectile.z += projectile.vz * step;
      if (projectile.life <= 0) {
        projectile.dead = true;
        return;
      }
      if (projectile.y <= 0.15) {
        impact(state, projectile);
        return;
      }
      if (city) {
        const cityEngine = root.CityEngine;
        if (cityEngine && (projectile.x < 0 || projectile.x > cityEngine.CITY_SIZE || projectile.z < 0 || projectile.z > cityEngine.CITY_SIZE)) {
          impact(state, projectile);
          return;
        }
        if (cityEngine && projectile.y < 24 && cityEngine.collidesWithBuilding(projectile.x, projectile.z)) {
          impact(state, projectile);
          return;
        }
        const target = city.traffic.find((vehicle) => Math.hypot(vehicle.x - projectile.x, vehicle.z - projectile.z) < 2.8 && projectile.y < 2.5);
        if (target) {
          target.stunned = 2;
          impact(state, projectile);
        }
      }
    });
    state.projectiles = state.projectiles.filter((projectile) => !projectile.dead);
    state.weaponEffects.forEach((effect) => { effect.life -= step; });
    state.weaponEffects = state.weaponEffects.filter((effect) => effect.life > 0);
    return state;
  }

  function addOrientedBox(data, center, size, angle, color, material) {
    const local = Geometry.emptyData();
    Geometry.addBox(local, [0, 0, 0], size, color, material);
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

  function addMesh(data, state) {
    if (!state || !Array.isArray(state.projectiles)) return;
    state.projectiles.forEach((projectile) => {
      const angle = Math.atan2(projectile.vx, projectile.vz);
      const forwardX = Math.sin(angle);
      const forwardZ = Math.cos(angle);
      if (projectile.type === 'gun') {
        addOrientedBox(data, [projectile.x, projectile.y, projectile.z], [0.12, 0.12, 2.4], angle, [1, 0.72, 0.16], M.EMISSIVE);
      } else {
        addOrientedBox(data, [projectile.x, projectile.y, projectile.z], [0.38, 0.38, 2.8], angle, [0.55, 0.58, 0.62], M.METAL);
        addOrientedBox(data, [projectile.x - forwardX * 1.55, projectile.y, projectile.z - forwardZ * 1.55], [0.24, 0.24, 0.5], angle, [1, 0.35, 0.04], M.EMISSIVE);
      }
    });
    (state.weaponEffects || []).forEach((effect) => {
      const strength = clamp(effect.life / effect.maxLife, 0, 1);
      const size = effect.type === 'missile' ? 2 + (1 - strength) * 5 : 0.5 + (1 - strength) * 1.5;
      Geometry.addBox(data, [effect.x, effect.y, effect.z], [size, size, size], effect.type === 'missile' ? [1, 0.25 + strength * 0.5, 0.03] : [1, 0.75, 0.15], M.EMISSIVE);
    });
  }

  return { MAX_MISSILES, GUN_CAPACITY, GUN_RELOAD_TIME, MISSILE_RELOAD_TIME, ensureState, getPose, fireGun, fireMissile, update, addMesh };
});
