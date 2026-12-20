(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.GameLighting = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const PALETTES = {
    day: {
      sky: [0.12, 0.2, 0.32],
      light: [0.95, 0.9, 0.78],
      ambient: [0.32, 0.38, 0.48],
      reflection: [0.35, 0.55, 0.8],
      fog: [0.12, 0.18, 0.26],
      direction: [0.45, 0.8, 0.35],
      exposure: 1
    },
    sunset: {
      sky: [0.25, 0.1, 0.18],
      light: [1, 0.48, 0.25],
      ambient: [0.28, 0.22, 0.32],
      reflection: [0.65, 0.25, 0.2],
      fog: [0.18, 0.12, 0.18],
      direction: [-0.75, 0.25, 0.4],
      exposure: 1.08
    },
    night: {
      sky: [0.01, 0.02, 0.05],
      light: [0.25, 0.35, 0.55],
      ambient: [0.08, 0.12, 0.2],
      reflection: [0.03, 0.06, 0.12],
      fog: [0.02, 0.04, 0.08],
      direction: [-0.35, 0.65, -0.4],
      exposure: 1.25
    }
  };

  function normalize(vector) {
    const length = Math.hypot(vector[0], vector[1], vector[2]) || 1;
    return vector.map((channel) => channel / length);
  }

  function getLighting(state) {
    const palette = PALETTES[state.timeOfDay] || PALETTES.day;
    const rainy = state.weather === 'rain';
    const foggy = state.weather === 'fog';
    const rainFactor = rainy ? 0.65 : 1;
    return {
      ...palette,
      direction: normalize(palette.direction),
      light: palette.light.map((channel) => channel * rainFactor),
      sky: palette.sky.map((channel) => channel * rainFactor),
      wetness: rainy ? 1 : foggy ? 0.35 : 0,
      fogAmount: foggy ? 0.75 : rainy ? 0.25 : 0,
      night: state.timeOfDay === 'night' ? 1 : 0,
      exposure: palette.exposure * (rainy ? 0.9 : foggy ? 0.95 : 1)
    };
  }

  function toneMap(channel) {
    const value = Math.max(0, Number.isFinite(channel) ? channel : 0);
    return Math.pow(value / (value + 0.85), 1 / 2.2);
  }

  return { getLighting, toneMap, PALETTES };
});
