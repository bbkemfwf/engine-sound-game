(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.GameMaterials = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MATERIALS = Object.freeze({
    DEFAULT: 0,
    PAINT_METALLIC: 1,
    PAINT_MATTE: 2,
    GLASS: 3,
    RUBBER: 4,
    CHROME: 5,
    ALUMINIUM: 6,
    CARBON: 7,
    ASPHALT: 8,
    CONCRETE: 9,
    BUILDING: 10,
    WINDOW: 11,
    VEGETATION: 12,
    EMISSIVE: 13,
    RAIN_DROP: 14,
    RAIN_SPLASH: 15,
    SHADOW: 16,
    ROAD_PAINT: 17,
    SIDEWALK: 18,
    METAL: 19,
    GROUND: 20,
    WOOD: 21,
    WATER: 22,
    CLOTH: 23,
    SKIN: 24,
    PAINT_GLOSS: 25,
    PAINT_PEARL: 26
  });

  return { MATERIALS };
});
