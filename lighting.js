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

  function clamp(value, min = 0, max = 1) {
    return Math.min(max, Math.max(min, value));
  }

  function mix(a, b, amount) {
    return a + (b - a) * amount;
  }

  function normalize(vector) {
    const length = Math.hypot(vector[0], vector[1], vector[2]) || 1;
    return vector.map((channel) => channel / length);
  }

  function getPeriod(minutes) {
    const value = ((Number.isFinite(minutes) ? minutes : 720) % 1440 + 1440) % 1440;
    if (value < 300 || value >= 1200) return 'night';
    if (value < 480 || value >= 960) return 'sunset';
    return 'day';
  }

  function getContinuousPalette(minutes) {
    const value = ((Number.isFinite(minutes) ? minutes : 720) % 1440 + 1440) % 1440;
    const hour = value / 60;
    const daylight = clamp(Math.sin((hour - 6) / 12 * Math.PI));
    const sunset = clamp(1 - Math.abs(daylight - 0.22) / 0.22) * (hour >= 5 && hour <= 20 ? 1 : 0);
    const palette = {};
    for (const key of ['sky', 'light', 'ambient', 'reflection', 'fog']) {
      palette[key] = PALETTES.night[key].map((channel, index) => mix(mix(channel, PALETTES.day[key][index], daylight), PALETTES.sunset[key][index], sunset * 0.65));
    }
    const solarAngle = (hour - 6) / 12 * Math.PI;
    palette.direction = normalize([
      Math.cos(solarAngle) * 0.8,
      Math.max(0.08, Math.sin(solarAngle)),
      0.35
    ]);
    palette.exposure = 0.78 + daylight * 0.42 + sunset * 0.08;
    palette.night = 1 - daylight;
    return palette;
  }

  function toneMap(channel) {
    const value = Math.max(0, Number.isFinite(channel) ? channel : 0);
    return Math.pow(value / (value + 0.85), 1 / 2.2);
  }

  function getLighting(state) {
    const continuous = Number.isFinite(state.timeMinutes);
    const palette = continuous ? getContinuousPalette(state.timeMinutes) : PALETTES[state.timeOfDay] || PALETTES.day;
    const rainAmount = clamp(Number.isFinite(state.rainIntensity) ? state.rainIntensity : state.weather === 'rain' ? 1 : 0);
    const fogAmount = clamp(Number.isFinite(state.fogIntensity) ? state.fogIntensity : state.weather === 'fog' ? 1 : 0);
    const rainFactor = 1 - rainAmount * 0.35;
    return {
      ...palette,
      direction: normalize(palette.direction),
      light: palette.light.map((channel) => channel * rainFactor),
      sky: palette.sky.map((channel) => channel * rainFactor),
      ambient: palette.ambient.map((channel) => channel * (1 - rainAmount * 0.15)),
      reflection: palette.reflection.map((channel) => channel * rainFactor),
      fog: palette.fog.map((channel) => channel * rainFactor),
      wetness: clamp(rainAmount + fogAmount * 0.35),
      fogAmount: clamp(fogAmount * 0.75 + rainAmount * 0.25),
      night: continuous ? palette.night : state.timeOfDay === 'night' ? 1 : 0,
      exposure: palette.exposure * (1 - rainAmount * 0.1),
      rainIntensity: rainAmount,
      fogIntensity: fogAmount
    };
  }

  return { getLighting, getContinuousPalette, getPeriod, toneMap, PALETTES };
});
