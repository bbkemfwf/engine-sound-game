(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.GameConfig = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STORAGE_KEY = 'engine-graphics-config';
  const QUALITY_PRESETS = Object.freeze({
    low: Object.freeze({ contactShadows: false, shadowMap: false, reflections: false, ao: false, rainDrops: 48, rainSplashes: 12, textureSize: 128, textureBudget: 4 }),
    medium: Object.freeze({ contactShadows: true, shadowMap: false, reflections: true, ao: true, rainDrops: 80, rainSplashes: 20, textureSize: 256, textureBudget: 8 }),
    high: Object.freeze({ contactShadows: true, shadowMap: true, reflections: true, ao: true, rainDrops: 120, rainSplashes: 28, textureSize: 512, textureBudget: 16 }),
    ultra: Object.freeze({ contactShadows: true, shadowMap: true, reflections: true, ao: true, rainDrops: 160, rainSplashes: 40, textureSize: 1024, textureBudget: 24 })
  });
  const DEFAULT_CONFIG = Object.freeze({
    quality: 'high',
    debugOverlays: false,
    timeCycle: false,
    timeMinutes: 480,
    physics: Object.freeze({ maxDelta: 0.05 }),
    experimental: Object.freeze({ shadowMaps: false, reflectionProbes: false, ambientOcclusion: false })
  });

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function normalizeConfig(input) {
    const source = input && typeof input === 'object' ? input : {};
    const physics = source.physics && typeof source.physics === 'object' ? source.physics : {};
    const maxDelta = Number(physics.maxDelta);
    return {
      quality: Object.hasOwn(QUALITY_PRESETS, source.quality) ? source.quality : DEFAULT_CONFIG.quality,
      debugOverlays: source.debugOverlays === true,
      timeCycle: source.timeCycle === true,
      timeMinutes: Number.isFinite(Number(source.timeMinutes)) ? clamp(Number(source.timeMinutes), 0, 1439) : DEFAULT_CONFIG.timeMinutes,
      physics: { maxDelta: Number.isFinite(maxDelta) ? clamp(maxDelta, 0.01, 0.05) : DEFAULT_CONFIG.physics.maxDelta },
      experimental: {
        shadowMaps: false,
        reflectionProbes: false,
        ambientOcclusion: false
      }
    };
  }

  function getQualityPreset(quality) {
    return QUALITY_PRESETS[quality] || QUALITY_PRESETS[DEFAULT_CONFIG.quality];
  }

  function load(storage) {
    try {
      const raw = storage && storage.getItem(STORAGE_KEY);
      return normalizeConfig(raw ? JSON.parse(raw) : null);
    } catch (error) {
      return normalizeConfig();
    }
  }

  function save(storage, value) {
    try {
      if (!storage) return false;
      storage.setItem(STORAGE_KEY, JSON.stringify(normalizeConfig(value)));
      return true;
    } catch (error) {
      return false;
    }
  }

  return { STORAGE_KEY, QUALITY_PRESETS, DEFAULT_CONFIG, normalizeConfig, getQualityPreset, load, save };
});
