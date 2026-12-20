(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.RainEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const Materials = root.GameMaterials || (typeof require === 'function' ? require('./materials.js') : null);
  if (!Materials) throw new Error('Materials failed to load');
  const M = Materials.MATERIALS;
  const DROP_COUNT = 120;
  const SPLASH_COUNT = 28;

  function hash(index, salt) {
    const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453123;
    return value - Math.floor(value);
  }

  function positiveModulo(value, divisor) {
    return ((value % divisor) + divisor) % divisor;
  }

  function addRain(data, center, time, addBox, addQuad, options = {}) {
    const dropCount = Number.isFinite(options.dropCount) ? Math.max(0, Math.floor(options.dropCount)) : DROP_COUNT;
    const splashCount = Number.isFinite(options.splashCount) ? Math.max(0, Math.floor(options.splashCount)) : SPLASH_COUNT;
    const centerX = Number.isFinite(center.x) ? center.x : 0;
    const centerY = Number.isFinite(center.y) ? center.y : 0;
    const centerZ = Number.isFinite(center.z) ? center.z : 0;
    const elapsed = Number.isFinite(time) ? time : 0;
    const baseY = Math.max(0, centerY - 4);
    for (let index = 0; index < dropCount; index += 1) {
      const angle = hash(index, 1) * Math.PI * 2;
      const radius = 3 + hash(index, 2) * 45;
      const speed = 14 + hash(index, 3) * 10;
      const length = 0.8 + hash(index, 4) * 0.8;
      const x = centerX + Math.cos(angle) * radius + Math.sin(elapsed * 0.8 + index) * 0.25;
      const z = centerZ + Math.sin(angle) * radius;
      const y = baseY + positiveModulo(hash(index, 5) * 18 - elapsed * speed, 18);
      const shade = 0.45 + hash(index, 6) * 0.25;
      addBox(data, [x, y + length / 2, z], [0.035, length, 0.035], [shade * 0.65, shade * 0.8, shade], M.RAIN_DROP);
    }
    for (let index = 0; index < splashCount; index += 1) {
      const angle = hash(index, 11) * Math.PI * 2;
      const radius = 3 + hash(index, 12) * 40;
      const x = centerX + Math.cos(angle) * radius;
      const z = centerZ + Math.sin(angle) * radius;
      const phase = positiveModulo(elapsed * (1.5 + hash(index, 13) * 2) + hash(index, 14), 1);
      const size = 0.12 + phase * 0.65;
      const fade = 1 - phase;
      const color = [0.12 + fade * 0.25, 0.2 + fade * 0.35, 0.3 + fade * 0.45];
      addQuad(data, [x - size, 0.065, z], [x, 0.065, z - size], [x + size, 0.065, z], [x, 0.065, z + size], color, M.RAIN_SPLASH);
    }
  }

  return { DROP_COUNT, SPLASH_COUNT, addRain };
});
