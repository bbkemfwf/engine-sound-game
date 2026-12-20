(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.VehicleData = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MODEL_PRESETS = {
    hypercar: { length: 4.8, width: 2.1, bodyHeight: 0.55, cabinLength: 1.8, cabinHeight: 0.42, cabinOffset: -0.25, rideHeight: 0, wheelSize: 0.68, wing: 0.25, style: 'hypercar' },
    supercar: { length: 4.5, width: 2, bodyHeight: 0.6, cabinLength: 1.7, cabinHeight: 0.48, cabinOffset: -0.1, rideHeight: 0, wheelSize: 0.65, wing: 0.15, style: 'supercar' },
    jdm: { length: 4.3, width: 1.9, bodyHeight: 0.62, cabinLength: 1.6, cabinHeight: 0.5, cabinOffset: -0.05, rideHeight: 0, wheelSize: 0.64, wing: 0.1, style: 'jdm' },
    muscle: { length: 4.9, width: 2.05, bodyHeight: 0.68, cabinLength: 1.5, cabinHeight: 0.52, cabinOffset: -0.25, rideHeight: 0, wheelSize: 0.7, wing: 0.05, style: 'muscle' },
    luxury: { length: 5.1, width: 2, bodyHeight: 0.7, cabinLength: 2.2, cabinHeight: 0.55, cabinOffset: -0.1, rideHeight: 0, wheelSize: 0.66, wing: 0, style: 'luxury' },
    'hot-hatch': { length: 4, width: 1.85, bodyHeight: 0.68, cabinLength: 1.5, cabinHeight: 0.58, cabinOffset: 0, rideHeight: 0, wheelSize: 0.63, wing: 0.05, style: 'hot-hatch' },
    suv: { length: 4.8, width: 2.1, bodyHeight: 0.85, cabinLength: 2, cabinHeight: 0.65, cabinOffset: -0.1, rideHeight: 0.35, wheelSize: 0.78, wing: 0, style: 'suv' }
  };
  const BODY_VARIANTS = [
    { bodyStyle: 'coupe', cabinLength: -0.15, cabinHeight: -0.03, cabinOffset: -0.08 },
    { bodyStyle: 'sedan', cabinLength: 0.3, cabinHeight: 0.05, cabinOffset: 0.08 },
    { bodyStyle: 'hatch', length: -0.2, cabinLength: 0.12, cabinOffset: 0.12 },
    { bodyStyle: 'wagon', length: 0.22, cabinLength: 0.38, cabinOffset: -0.12 },
    { bodyStyle: 'roadster', cabinLength: -0.25, cabinHeight: -0.16, cabinOffset: -0.12 },
    { bodyStyle: 'offroad', rideHeight: 0.22, wheelSize: 0.1, bodyHeight: 0.1 },
    { bodyStyle: 'widebody', width: 0.14, widebody: true },
    { bodyStyle: 'grand-tourer', length: 0.18, cabinLength: 0.22, cabinHeight: 0.03 }
  ];
  const SOUND_PROFILES = {
    v12: { frequency: 1.15, filter: 1.1 },
    w16: { frequency: 1.2, filter: 1.2 },
    w12: { frequency: 1.18, filter: 1.15 },
    v8: { frequency: 1, filter: 1 },
    v10: { frequency: 1.08, filter: 1.05 },
    v6: { frequency: 0.95, filter: 0.95 },
    inline6: { frequency: 1.02, filter: 1 },
    inline5: { frequency: 0.98, filter: 1.02 },
    inline4: { frequency: 0.9, filter: 0.9 },
    boxer4: { frequency: 0.94, filter: 0.96 },
    boxer6: { frequency: 1.04, filter: 1.04 },
    turbo4: { frequency: 0.95, filter: 1.1 },
    rotary: { frequency: 1.25, filter: 1.15 },
    electric: { frequency: 1.35, filter: 1.2 },
    jet: { frequency: 1.5, filter: 1.3 }
  };

  function hashId(id) {
    let hash = 0;
    for (let index = 0; index < id.length; index += 1) {
      hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
    }
    return hash;
  }

  function createModel(car, index = 0) {
    const preset = MODEL_PRESETS[car.class] || MODEL_PRESETS.supercar;
    const variation = (hashId(car.id) % 100) / 100;
    const bodyVariant = BODY_VARIANTS[hashId(car.id) % BODY_VARIANTS.length];
    const design = hashId(car.id);
    return {
      ...preset,
      ...bodyVariant,
      variant: index,
      length: (car.length || preset.length) + (bodyVariant.length || 0) + (variation - 0.5) * 0.4,
      width: (car.width || preset.width) + (bodyVariant.width || 0) + (variation - 0.5) * 0.15,
      bodyHeight: preset.bodyHeight + (bodyVariant.bodyHeight || 0) + (variation - 0.5) * 0.08,
      cabinLength: preset.cabinLength + (bodyVariant.cabinLength || 0) + (variation - 0.5) * 0.3,
      cabinHeight: preset.cabinHeight + (bodyVariant.cabinHeight || 0) + (variation - 0.5) * 0.06,
      cabinOffset: preset.cabinOffset + (bodyVariant.cabinOffset || 0) + (variation - 0.5) * 0.35 + index * 0.002,
      rideHeight: (preset.rideHeight || 0) + (bodyVariant.rideHeight || 0),
      wheelSize: preset.wheelSize + (bodyVariant.wheelSize || 0) + (variation - 0.5) * 0.06,
      wing: preset.wing + (variation > 0.65 ? 0.15 : 0),
      roofScoop: variation > 0.72,
      widebody: Boolean(bodyVariant.widebody) || variation > 0.58,
      fins: variation > 0.82,
      frontDesign: design % 4,
      rearDesign: Math.floor(design / 4) % 4,
      grilleStyle: Math.floor(design / 16) % 4,
      headlightStyle: Math.floor(design / 64) % 4,
      taillightStyle: Math.floor(design / 256) % 4
    };
  }

  function v(id, name, className, price, maxSpeed, acceleration, handling, brake, weight, grip, drift, sound, color, spoiler = false) {
    return { id, name, class: className, price, maxSpeed, acceleration, handling, brake, weight, grip, drift, sound, color, spoiler };
  }

  const BASE_VEHICLES = [
    { id: 'comet', name: 'Comet GT', class: 'supercar', price: 0, color: [0.95, 0.35, 0.08], maxSpeed: 100, acceleration: 15, handling: 1, length: 4.4, width: 2, spoiler: false, brake: 24, weight: 1250, grip: 1, drift: 0.45, sound: 'v8' },
    { id: 'nightfox', name: 'Nightfox', class: 'supercar', price: 0, color: [0.45, 0.2, 0.85], maxSpeed: 96, acceleration: 14.5, handling: 1.05, length: 4.2, width: 1.9, spoiler: true, brake: 23, weight: 1150, grip: 1.05, drift: 0.55, sound: 'v6' },
    { id: 'blue-comet', name: 'Blue Comet', class: 'supercar', price: 0, color: [0.1, 0.45, 0.95], maxSpeed: 105, acceleration: 14, handling: 0.95, length: 4.6, width: 2.05, spoiler: false, brake: 25, weight: 1350, grip: 0.95, drift: 0.4, sound: 'v8' },
    { id: 'green-machine', name: 'Green Machine', class: 'jdm', price: 0, color: [0.1, 0.75, 0.35], maxSpeed: 92, acceleration: 16, handling: 1.1, length: 4.1, width: 1.95, spoiler: false, brake: 22, weight: 1100, grip: 1.1, drift: 0.65, sound: 'turbo4' },
    { id: 'silver-arrow', name: 'Silver Arrow', class: 'hypercar', price: 0, color: [0.75, 0.8, 0.85], maxSpeed: 110, acceleration: 13, handling: 0.9, length: 4.7, width: 2.1, spoiler: true, brake: 26, weight: 1400, grip: 0.9, drift: 0.35, sound: 'v12' },
    { id: 'red-rocket', name: 'Red Rocket', class: 'muscle', price: 0, color: [0.9, 0.08, 0.12], maxSpeed: 98, acceleration: 15.5, handling: 1, length: 4.3, width: 2, spoiler: false, brake: 24, weight: 1300, grip: 1, drift: 0.5, sound: 'v8' },
    { id: 'sunburst', name: 'Sunburst', class: 'supercar', price: 0, color: [0.95, 0.75, 0.05], maxSpeed: 94, acceleration: 15, handling: 1.08, length: 4.2, width: 1.95, spoiler: false, brake: 23, weight: 1200, grip: 1.08, drift: 0.6, sound: 'v6' },
    { id: 'cyan-blade', name: 'Cyan Blade', class: 'supercar', price: 0, color: [0.05, 0.8, 0.85], maxSpeed: 108, acceleration: 14.2, handling: 0.98, length: 4.5, width: 2, spoiler: true, brake: 25, weight: 1220, grip: 0.98, drift: 0.5, sound: 'v8' },
    { id: 'pink-pulse', name: 'Pink Pulse', class: 'hot-hatch', price: 0, color: [0.95, 0.25, 0.6], maxSpeed: 90, acceleration: 17, handling: 1.12, length: 4, width: 1.9, spoiler: false, brake: 22, weight: 1050, grip: 1.12, drift: 0.7, sound: 'turbo4' },
    { id: 'fighter-jet', name: 'Fighter Jet', class: 'jet', type: 'jet', cost: 1000, price: 1000, color: [0.3, 0.33, 0.38], maxSpeed: 160, acceleration: 24, handling: 0.85, length: 6.5, width: 2, spoiler: false, brake: 28, weight: 900, grip: 0.85, drift: 0.3, sound: 'jet' }
  ];

  const ADDITIONAL_VEHICLES = [
    v('bugatti-chiron', 'Bugatti Chiron', 'hypercar', 120000, 180, 26, 0.95, 28, 1995, 1, 0.35, 'w16', [0.1, 0.4, 0.8], true),
    v('bugatti-bolide', 'Bugatti Bolide', 'hypercar', 150000, 190, 28, 0.9, 30, 1450, 1, 0.3, 'w16', [0.8, 0.1, 0.1], true),
    v('koenigsegg-jesko', 'Koenigsegg Jesko', 'hypercar', 140000, 185, 27, 0.96, 29, 1420, 1.02, 0.35, 'v8', [0.2, 0.2, 0.25], true),
    v('koenigsegg-regera', 'Koenigsegg Regera', 'hypercar', 145000, 180, 28, 0.94, 28, 1590, 1, 0.32, 'electric', [0.7, 0.7, 0.75], true),
    v('koenigsegg-agera-rs', 'Koenigsegg Agera RS', 'hypercar', 130000, 175, 26, 0.95, 27, 1410, 1, 0.35, 'v8', [0.8, 0.8, 0.85], true),
    v('mclaren-speedtail', 'McLaren Speedtail', 'hypercar', 135000, 180, 25, 0.97, 28, 1430, 1.01, 0.35, 'v8', [0.2, 0.45, 0.8], true),
    v('mclaren-p1', 'McLaren P1', 'hypercar', 125000, 170, 26, 0.96, 27, 1395, 1, 0.36, 'v8', [0.9, 0.5, 0.05], true),
    v('mclaren-senna', 'McLaren Senna', 'hypercar', 130000, 168, 27, 0.98, 28, 1198, 1.05, 0.4, 'v8', [0.9, 0.1, 0.1], true),
    v('ferrari-laferrari', 'Ferrari LaFerrari', 'hypercar', 128000, 172, 26, 0.97, 28, 1370, 1.02, 0.38, 'v12', [0.9, 0.7, 0.1], true),
    v('ferrari-sf90', 'Ferrari SF90', 'hypercar', 132000, 175, 27, 0.98, 29, 1570, 1.03, 0.4, 'v8', [0.8, 0.1, 0.1], true),
    v('pagani-huayra', 'Pagani Huayra', 'hypercar', 138000, 178, 26, 0.96, 28, 1350, 1, 0.37, 'v12', [0.6, 0.6, 0.65], true),
    v('pagani-utopia', 'Pagani Utopia', 'hypercar', 142000, 180, 25, 0.97, 28, 1280, 1.01, 0.36, 'v12', [0.75, 0.75, 0.8], true),
    v('rimac-nevera', 'Rimac Nevera', 'hypercar', 136000, 185, 29, 0.99, 30, 1950, 1.04, 0.42, 'electric', [0.1, 0.7, 0.8], true),
    v('lamborghini-revuelto', 'Lamborghini Revuelto', 'hypercar', 134000, 183, 28, 0.97, 29, 1775, 1.02, 0.4, 'v12', [0.8, 0.1, 0.05], true),
    v('aston-martin-valkyrie', 'Aston Martin Valkyrie', 'hypercar', 145000, 186, 27, 0.96, 29, 1030, 1.02, 0.38, 'v12', [0.15, 0.15, 0.18], true),
    v('lamborghini-huracan', 'Lamborghini Huracán', 'supercar', 45000, 160, 22, 1.02, 26, 1422, 1.05, 0.45, 'v10', [0.8, 0.1, 0.1], true),
    v('lamborghini-aventador', 'Lamborghini Aventador', 'supercar', 50000, 165, 23, 1, 27, 1575, 1.02, 0.42, 'v12', [0.9, 0.7, 0.05], true),
    v('lamborghini-gallardo', 'Lamborghini Gallardo', 'supercar', 35000, 150, 20, 1.04, 25, 1410, 1.06, 0.48, 'v10', [0.8, 0.8, 0.85], true),
    v('ferrari-488-gtb', 'Ferrari 488 GTB', 'supercar', 48000, 162, 22, 1.01, 26, 1370, 1.04, 0.44, 'v8', [0.8, 0.1, 0.1], true),
    v('ferrari-458-italia', 'Ferrari 458 Italia', 'supercar', 42000, 155, 21, 1.03, 25, 1380, 1.05, 0.46, 'v8', [0.9, 0.7, 0.1], true),
    v('ferrari-f8-tributo', 'Ferrari F8 Tributo', 'supercar', 47000, 160, 22, 1.02, 26, 1330, 1.04, 0.45, 'v8', [0.8, 0.1, 0.1], true),
    v('mclaren-720s', 'McLaren 720S', 'supercar', 46000, 162, 23, 1.03, 26, 1298, 1.06, 0.46, 'v8', [0.9, 0.5, 0.05], true),
    v('mclaren-570s', 'McLaren 570S', 'supercar', 38000, 150, 21, 1.04, 25, 1303, 1.05, 0.47, 'v8', [0.9, 0.5, 0.05], true),
    v('porsche-911-turbo-s', 'Porsche 911 Turbo S', 'supercar', 44000, 158, 23, 1.06, 27, 1640, 1.08, 0.42, 'inline6', [0.1, 0.1, 0.12], true),
    v('porsche-911-gt3-rs', 'Porsche 911 GT3 RS', 'supercar', 47000, 160, 22, 1.08, 27, 1450, 1.1, 0.5, 'inline6', [0.8, 0.8, 0.85], true),
    v('audi-r8-v10', 'Audi R8 V10', 'supercar', 43000, 155, 22, 1.02, 26, 1555, 1.04, 0.44, 'v10', [0.1, 0.1, 0.12], true),
    v('mercedes-amg-gt', 'Mercedes-AMG GT', 'supercar', 45000, 158, 23, 1.01, 27, 1555, 1.03, 0.43, 'v8', [0.7, 0.7, 0.75], true),
    v('chevrolet-corvette-c8', 'Chevrolet Corvette C8', 'supercar', 40000, 155, 23, 1.02, 26, 1530, 1.04, 0.46, 'v8', [0.9, 0.7, 0.1], true),
    v('ford-gt', 'Ford GT', 'supercar', 49000, 165, 23, 1.03, 27, 1385, 1.05, 0.45, 'v6', [0.1, 0.1, 0.12], true),
    v('nissan-skyline-gtr-r34', 'Nissan Skyline GT-R R34', 'jdm', 28000, 145, 21, 1.08, 25, 1500, 1.1, 0.6, 'inline6', [0.2, 0.4, 0.8], true),
    v('nissan-gtr-r35', 'Nissan GT-R R35', 'jdm', 32000, 155, 23, 1.06, 27, 1740, 1.08, 0.5, 'v6', [0.2, 0.2, 0.25], true),
    v('nissan-silvia-s15', 'Nissan Silvia S15', 'jdm', 18000, 130, 18, 1.1, 23, 1300, 1.12, 0.7, 'inline4', [0.8, 0.1, 0.1], false),
    v('nissan-350z', 'Nissan 350Z', 'jdm', 16000, 135, 19, 1.07, 24, 1400, 1.08, 0.62, 'v6', [0.8, 0.8, 0.85], true),
    v('nissan-370z', 'Nissan 370Z', 'jdm', 17000, 140, 20, 1.08, 24, 1500, 1.09, 0.6, 'v6', [0.8, 0.1, 0.1], true),
    v('toyota-supra-mk4', 'Toyota Supra MK4', 'jdm', 30000, 150, 22, 1.07, 26, 1500, 1.08, 0.58, 'inline6', [0.8, 0.8, 0.85], true),
    v('toyota-gr-supra', 'Toyota GR Supra', 'jdm', 32000, 155, 23, 1.06, 26, 1520, 1.07, 0.55, 'inline6', [0.8, 0.1, 0.1], true),
    v('toyota-ae86', 'Toyota AE86', 'jdm', 12000, 110, 15, 1.12, 21, 1000, 1.15, 0.75, 'inline4', [0.8, 0.8, 0.85], false),
    v('mazda-rx-7-fd', 'Mazda RX-7 FD', 'jdm', 22000, 140, 20, 1.09, 23, 1300, 1.1, 0.68, 'rotary', [0.9, 0.7, 0.1], true),
    v('mazda-mx-5', 'Mazda MX-5', 'jdm', 10000, 105, 14, 1.15, 21, 1050, 1.15, 0.7, 'inline4', [0.8, 0.1, 0.1], false),
    v('honda-nsx', 'Honda NSX', 'jdm', 35000, 150, 22, 1.08, 25, 1350, 1.1, 0.55, 'v6', [0.8, 0.1, 0.1], true),
    v('honda-civic-type-r', 'Honda Civic Type R', 'jdm', 20000, 125, 18, 1.12, 23, 1400, 1.12, 0.62, 'turbo4', [0.9, 0.1, 0.1], true),
    v('mitsubishi-lancer-evolution-ix', 'Mitsubishi Lancer Evolution IX', 'jdm', 19000, 135, 20, 1.1, 24, 1350, 1.12, 0.65, 'turbo4', [0.1, 0.3, 0.8], true),
    v('subaru-impreza-wrx-sti', 'Subaru Impreza WRX STI', 'jdm', 18000, 135, 20, 1.1, 24, 1450, 1.12, 0.62, 'turbo4', [0.1, 0.1, 0.12], true),
    v('lexus-lfa', 'Lexus LFA', 'jdm', 38000, 155, 23, 1.06, 26, 1480, 1.06, 0.5, 'v10', [0.8, 0.1, 0.1], true),
    v('ford-mustang-gt', 'Ford Mustang GT', 'muscle', 22000, 140, 22, 1.02, 25, 1780, 1.02, 0.55, 'v8', [0.8, 0.1, 0.1], false),
    v('ford-mustang-shelby-gt500', 'Ford Mustang Shelby GT500', 'muscle', 35000, 155, 25, 1, 27, 1850, 1.03, 0.52, 'v8', [0.1, 0.1, 0.12], true),
    v('dodge-challenger-hellcat', 'Dodge Challenger Hellcat', 'muscle', 32000, 160, 26, 1, 28, 1930, 1.03, 0.5, 'v8', [0.1, 0.1, 0.12], true),
    v('dodge-charger-hellcat', 'Dodge Charger Hellcat', 'muscle', 30000, 158, 25, 1.01, 28, 1900, 1.04, 0.52, 'v8', [0.1, 0.1, 0.12], true),
    v('chevrolet-camaro-zl1', 'Chevrolet Camaro ZL1', 'muscle', 28000, 155, 25, 1.02, 27, 1850, 1.04, 0.54, 'v8', [0.9, 0.7, 0.1], true),
    v('chevrolet-corvette-c7', 'Chevrolet Corvette C7', 'muscle', 30000, 158, 24, 1.03, 27, 1530, 1.05, 0.5, 'v8', [0.9, 0.7, 0.1], true),
    v('chevrolet-chevelle-ss', 'Chevrolet Chevelle SS', 'muscle', 20000, 140, 23, 1, 25, 1700, 1.02, 0.58, 'v8', [0.8, 0.1, 0.1], false),
    v('dodge-viper', 'Dodge Viper', 'muscle', 26000, 150, 25, 1.01, 26, 1600, 1.03, 0.55, 'v10', [0.8, 0.1, 0.1], true),
    v('pontiac-gto', 'Pontiac GTO', 'muscle', 18000, 135, 21, 1.02, 24, 1600, 1.03, 0.6, 'v8', [0.8, 0.8, 0.85], false),
    v('ford-mustang-dark-horse', 'Ford Mustang Dark Horse', 'muscle', 24000, 145, 23, 1.03, 26, 1800, 1.04, 0.56, 'v8', [0.1, 0.1, 0.12], true),
    v('mercedes-s-class', 'Mercedes-Benz S-Class', 'luxury', 40000, 130, 18, 1.05, 24, 2100, 1.08, 0.35, 'inline6', [0.1, 0.1, 0.12], false),
    v('mercedes-amg-e63', 'Mercedes-AMG E63', 'luxury', 35000, 150, 23, 1.04, 26, 1950, 1.06, 0.45, 'v8', [0.1, 0.1, 0.12], true),
    v('bmw-m5', 'BMW M5', 'luxury', 32000, 155, 23, 1.06, 27, 1880, 1.08, 0.48, 'inline6', [0.1, 0.1, 0.12], true),
    v('bmw-m3', 'BMW M3', 'luxury', 28000, 145, 21, 1.08, 25, 1700, 1.1, 0.52, 'inline6', [0.8, 0.8, 0.85], true),
    v('bmw-m4', 'BMW M4', 'luxury', 30000, 150, 22, 1.07, 26, 1750, 1.08, 0.5, 'inline6', [0.8, 0.1, 0.1], true),
    v('audi-rs6-avant', 'Audi RS6 Avant', 'luxury', 33000, 150, 23, 1.05, 26, 2000, 1.07, 0.46, 'v8', [0.1, 0.1, 0.12], false),
    v('audi-rs7', 'Audi RS7', 'luxury', 34000, 152, 23, 1.05, 26, 1950, 1.07, 0.46, 'v8', [0.1, 0.1, 0.12], true),
    v('porsche-panamera', 'Porsche Panamera', 'luxury', 36000, 155, 23, 1.06, 27, 2000, 1.07, 0.45, 'v6', [0.1, 0.1, 0.12], true),
    v('bentley-continental-gt', 'Bentley Continental GT', 'luxury', 45000, 150, 22, 1.04, 26, 2200, 1.05, 0.4, 'w12', [0.1, 0.1, 0.12], false),
    v('rolls-royce-wraith', 'Rolls-Royce Wraith', 'luxury', 50000, 145, 21, 1.03, 25, 2300, 1.04, 0.38, 'v12', [0.1, 0.1, 0.12], false),
    v('mercedes-amg-g63', 'Mercedes-AMG G63', 'luxury', 38000, 140, 22, 1.02, 27, 2500, 1.02, 0.42, 'v8', [0.1, 0.1, 0.12], false),
    v('range-rover-sport', 'Range Rover Sport', 'luxury', 32000, 135, 20, 1.04, 26, 2200, 1.06, 0.42, 'inline6', [0.1, 0.1, 0.12], false),
    v('volkswagen-golf-gti', 'Volkswagen Golf GTI', 'hot-hatch', 10000, 120, 17, 1.12, 23, 1400, 1.12, 0.6, 'turbo4', [0.8, 0.1, 0.1], false),
    v('volkswagen-golf-r', 'Volkswagen Golf R', 'hot-hatch', 14000, 130, 19, 1.13, 24, 1500, 1.13, 0.58, 'turbo4', [0.1, 0.1, 0.12], true),
    v('audi-rs3', 'Audi RS3', 'hot-hatch', 16000, 135, 20, 1.12, 24, 1500, 1.13, 0.58, 'turbo4', [0.8, 0.1, 0.1], true),
    v('mercedes-amg-a45', 'Mercedes-AMG A45', 'hot-hatch', 17000, 140, 21, 1.1, 24, 1500, 1.1, 0.55, 'turbo4', [0.1, 0.1, 0.12], true),
    v('ford-focus-rs', 'Ford Focus RS', 'hot-hatch', 15000, 135, 20, 1.12, 24, 1450, 1.12, 0.6, 'turbo4', [0.1, 0.3, 0.8], true),
    v('renault-megane-rs', 'Renault Megane RS', 'hot-hatch', 14000, 135, 20, 1.12, 24, 1400, 1.12, 0.62, 'turbo4', [0.9, 0.7, 0.1], true),
    v('hyundai-i30-n', 'Hyundai i30 N', 'hot-hatch', 12000, 130, 19, 1.13, 24, 1400, 1.13, 0.62, 'turbo4', [0.1, 0.3, 0.8], false),
    v('bmw-m135i', 'BMW M135i', 'hot-hatch', 16000, 135, 20, 1.12, 24, 1500, 1.12, 0.58, 'inline6', [0.1, 0.1, 0.12], true),
    v('toyota-gr-yaris', 'Toyota GR Yaris', 'hot-hatch', 18000, 140, 21, 1.14, 24, 1280, 1.15, 0.65, 'turbo4', [0.8, 0.1, 0.1], true),
    v('porsche-cayenne-turbo-gt', 'Porsche Cayenne Turbo GT', 'suv', 30000, 150, 22, 1.04, 27, 2100, 1.06, 0.45, 'v6', [0.1, 0.1, 0.12], true),
    v('lamborghini-urus', 'Lamborghini Urus', 'suv', 35000, 155, 23, 1.03, 27, 2200, 1.05, 0.48, 'v8', [0.8, 0.1, 0.1], true),
    v('bmw-x5-m', 'BMW X5 M', 'suv', 28000, 145, 22, 1.04, 26, 2200, 1.06, 0.46, 'inline6', [0.1, 0.1, 0.12], false),
    v('mercedes-g63-amg', 'Mercedes G63 AMG', 'suv', 30000, 140, 22, 1.02, 27, 2500, 1.03, 0.45, 'v8', [0.1, 0.1, 0.12], false),
    v('ford-bronco', 'Ford Bronco', 'suv', 18000, 125, 19, 1.08, 24, 2000, 1.1, 0.55, 'turbo4', [0.8, 0.1, 0.1], false),
    v('jeep-wrangler', 'Jeep Wrangler', 'suv', 15000, 115, 17, 1.1, 22, 1900, 1.12, 0.6, 'v6', [0.1, 0.3, 0.8], false),
    v('toyota-land-cruiser', 'Toyota Land Cruiser', 'suv', 20000, 120, 18, 1.08, 24, 2300, 1.1, 0.5, 'v8', [0.8, 0.8, 0.85], false),
    v('range-rover-sport-sv', 'Range Rover Sport SV', 'suv', 28000, 145, 22, 1.04, 27, 2200, 1.06, 0.46, 'v8', [0.1, 0.1, 0.12], true),
    v('audi-rs-q8', 'Audi RS Q8', 'suv', 26000, 150, 23, 1.04, 27, 2200, 1.06, 0.46, 'v8', [0.1, 0.1, 0.12], true)
  ];

  const EXPANSION_VEHICLES = [
    v('alpine-a110', 'Alpine A110', 'hot-hatch', 18000, 120, 17, 1.15, 23, 1100, 1.15, 0.7, 'turbo4', [0.1, 0.3, 0.8], false),
    v('alpine-a290', 'Alpine A290', 'hot-hatch', 32000, 105, 16, 1.12, 23, 1500, 1.12, 0.62, 'electric', [0.8, 0.1, 0.1], false),
    v('audi-tt-rs', 'Audi TT RS', 'hot-hatch', 58000, 155, 22, 1.08, 26, 1500, 1.08, 0.5, 'inline5', [0.1, 0.1, 0.12], true),
    v('bmw-z4-m40i', 'BMW Z4 M40i', 'supercar', 62000, 155, 23, 1.06, 26, 1600, 1.06, 0.48, 'inline6', [0.8, 0.8, 0.85], false),
    v('bmw-8-gran-coupe', 'BMW 8 Series Gran Coupe', 'luxury', 110000, 155, 23, 1.04, 26, 1950, 1.06, 0.42, 'v8', [0.1, 0.1, 0.12], false),
    v('mercedes-sl55', 'Mercedes SL 55 AMG', 'supercar', 120000, 160, 24, 1.05, 27, 1800, 1.05, 0.45, 'v8', [0.8, 0.8, 0.85], false),
    v('mercedes-c63', 'Mercedes C63 AMG', 'luxury', 75000, 155, 24, 1.04, 27, 1850, 1.05, 0.5, 'v8', [0.1, 0.1, 0.12], true),
    v('audi-s5', 'Audi S5', 'luxury', 65000, 140, 21, 1.06, 25, 1750, 1.07, 0.44, 'v6', [0.8, 0.8, 0.85], false),
    v('jaguar-f-type', 'Jaguar F-Type', 'supercar', 75000, 155, 23, 1.05, 26, 1600, 1.05, 0.5, 'v6', [0.7, 0.1, 0.1], true),
    v('jaguar-xe-sv', 'Jaguar XE SV Project 8', 'luxury', 150000, 165, 26, 1.06, 28, 1700, 1.08, 0.52, 'v8', [0.1, 0.1, 0.12], true),
    v('lexus-rc-f', 'Lexus RC F', 'supercar', 65000, 145, 21, 1.07, 25, 1800, 1.07, 0.52, 'v8', [0.8, 0.8, 0.85], true),
    v('lexus-lc500', 'Lexus LC 500', 'luxury', 110000, 150, 22, 1.05, 26, 1850, 1.06, 0.45, 'v8', [0.8, 0.1, 0.1], false),
    v('toyota-gr86', 'Toyota GR86', 'hot-hatch', 32000, 125, 18, 1.14, 23, 1270, 1.14, 0.72, 'boxer4', [0.8, 0.8, 0.85], false),
    v('subaru-brz', 'Subaru BRZ', 'hot-hatch', 30000, 125, 18, 1.14, 23, 1270, 1.14, 0.72, 'boxer4', [0.1, 0.3, 0.8], false),
    v('ford-fiesta-st', 'Ford Fiesta ST', 'hot-hatch', 24000, 125, 18, 1.12, 23, 1200, 1.12, 0.65, 'turbo4', [0.8, 0.1, 0.1], false),
    v('ford-puma-st', 'Ford Puma ST', 'hot-hatch', 28000, 130, 19, 1.12, 24, 1250, 1.12, 0.62, 'turbo4', [0.1, 0.3, 0.8], false),
    v('opel-corsa-gsi', 'Opel Corsa GSi', 'hot-hatch', 26000, 120, 17, 1.12, 23, 1150, 1.12, 0.62, 'turbo4', [0.8, 0.8, 0.85], false),
    v('peugeot-208-gti', 'Peugeot 208 GTi', 'hot-hatch', 27000, 125, 18, 1.13, 23, 1150, 1.13, 0.65, 'turbo4', [0.8, 0.1, 0.1], false),
    v('renault-clio-rs', 'Renault Clio RS', 'hot-hatch', 29000, 130, 19, 1.12, 24, 1200, 1.12, 0.62, 'turbo4', [0.9, 0.7, 0.1], true),
    v('seat-leon-cupra', 'Seat Leon Cupra', 'hot-hatch', 38000, 140, 21, 1.1, 24, 1450, 1.1, 0.55, 'v6', [0.1, 0.1, 0.12], true),
    v('cupra-formentor-vz5', 'Cupra Formentor VZ5', 'hot-hatch', 48000, 150, 22, 1.1, 25, 1550, 1.1, 0.55, 'v6', [0.8, 0.1, 0.1], true),
    v('skoda-octavia-vrs', 'Skoda Octavia vRS', 'luxury', 42000, 140, 21, 1.06, 25, 1500, 1.07, 0.48, 'v6', [0.1, 0.1, 0.12], false),
    v('volvo-s60-polestar', 'Volvo S60 Polestar', 'luxury', 62000, 145, 22, 1.06, 26, 1800, 1.07, 0.46, 'v6', [0.1, 0.1, 0.12], false),
    v('polestar-2', 'Polestar 2', 'luxury', 55000, 135, 22, 1.05, 26, 2100, 1.06, 0.45, 'electric', [0.1, 0.1, 0.12], false),
    v('tesla-model-3-performance', 'Tesla Model 3 Performance', 'luxury', 60000, 145, 25, 1.08, 28, 1850, 1.08, 0.5, 'electric', [0.8, 0.8, 0.85], false),
    v('tesla-model-s-plaid', 'Tesla Model S Plaid', 'hypercar', 130000, 180, 29, 1.02, 30, 2100, 1.08, 0.42, 'electric', [0.8, 0.8, 0.85], false),
    v('porsche-taycan-turbo-s', 'Porsche Taycan Turbo S', 'hypercar', 180000, 175, 28, 1.04, 30, 2300, 1.08, 0.45, 'electric', [0.1, 0.1, 0.12], false),
    v('porsche-718-cayman-gt4', 'Porsche 718 Cayman GT4', 'supercar', 95000, 145, 21, 1.1, 27, 1400, 1.1, 0.58, 'boxer6', [0.8, 0.8, 0.85], false),
    v('porsche-911-carrera', 'Porsche 911 Carrera', 'supercar', 120000, 160, 23, 1.08, 27, 1500, 1.08, 0.48, 'boxer6', [0.8, 0.8, 0.85], false),
    v('porsche-911-dakar', 'Porsche 911 Dakar', 'suv', 220000, 150, 23, 1.08, 28, 1600, 1.1, 0.5, 'boxer6', [0.9, 0.7, 0.1], true),
    v('mazda-mx5-rf', 'Mazda MX-5 RF', 'hot-hatch', 35000, 110, 15, 1.16, 22, 1050, 1.16, 0.72, 'inline4', [0.8, 0.1, 0.1], false),
    v('toyota-corolla-gr', 'Toyota Corolla GR', 'hot-hatch', 28000, 130, 19, 1.12, 24, 1300, 1.12, 0.62, 'turbo4', [0.8, 0.1, 0.1], true),
    v('honda-civic-si', 'Honda Civic Si', 'hot-hatch', 30000, 125, 18, 1.13, 23, 1350, 1.13, 0.62, 'inline4', [0.8, 0.8, 0.85], false),
    v('acura-integra-type-s', 'Acura Integra Type S', 'hot-hatch', 48000, 140, 21, 1.12, 24, 1400, 1.12, 0.6, 'turbo4', [0.8, 0.8, 0.85], true),
    v('genesis-g80', 'Genesis G80', 'luxury', 65000, 140, 22, 1.06, 26, 1900, 1.07, 0.45, 'v6', [0.1, 0.1, 0.12], false),
    v('genesis-gv60', 'Genesis GV60', 'suv', 60000, 140, 23, 1.07, 27, 2100, 1.08, 0.46, 'electric', [0.8, 0.8, 0.85], false),
    v('kia-stinger-gt', 'Kia Stinger GT', 'luxury', 45000, 150, 23, 1.06, 26, 1700, 1.07, 0.5, 'v6', [0.8, 0.1, 0.1], true),
    v('hyundai-ioniq-5-n', 'Hyundai Ioniq 5 N', 'suv', 75000, 150, 25, 1.08, 28, 2200, 1.08, 0.5, 'electric', [0.1, 0.3, 0.8], true),
    v('mini-cooper-s', 'Mini Cooper S', 'hot-hatch', 28000, 115, 16, 1.14, 22, 1200, 1.14, 0.65, 'turbo4', [0.8, 0.1, 0.1], false),
    v('mini-jcw', 'Mini John Cooper Works', 'hot-hatch', 38000, 125, 18, 1.14, 24, 1250, 1.14, 0.65, 'turbo4', [0.1, 0.1, 0.12], true),
    v('fiat-500e-abarth', 'Fiat 500e Abarth', 'hot-hatch', 35000, 110, 17, 1.12, 23, 1400, 1.12, 0.62, 'electric', [0.9, 0.7, 0.1], false),
    v('abarth-695', 'Abarth 695', 'hot-hatch', 32000, 120, 17, 1.14, 23, 1100, 1.14, 0.68, 'turbo4', [0.8, 0.1, 0.1], false),
    v('alfa-giulia-quadrifoglio', 'Alfa Romeo Giulia Quadrifoglio', 'luxury', 85000, 155, 24, 1.07, 27, 1600, 1.08, 0.52, 'v6', [0.8, 0.1, 0.1], true),
    v('alfa-stelvio-quadrifoglio', 'Alfa Romeo Stelvio Quadrifoglio', 'suv', 90000, 155, 24, 1.07, 27, 1900, 1.08, 0.5, 'v6', [0.8, 0.1, 0.1], true),
    v('maserati-grecale-modena', 'Maserati Grecale Modena', 'suv', 85000, 150, 23, 1.06, 27, 1950, 1.07, 0.48, 'v6', [0.8, 0.8, 0.85], false),
    v('maserati-mc20', 'Maserati MC20', 'hypercar', 230000, 175, 27, 1.04, 29, 1500, 1.06, 0.45, 'v6', [0.8, 0.1, 0.1], true),
    v('mclaren-artura', 'McLaren Artura', 'hypercar', 240000, 170, 27, 1.05, 29, 1400, 1.07, 0.48, 'v6', [0.9, 0.5, 0.05], true),
    v('ferrari-296-gtb', 'Ferrari 296 GTB', 'hypercar', 270000, 175, 28, 1.05, 30, 1470, 1.07, 0.48, 'v6', [0.9, 0.7, 0.1], true),
    v('ferrari-amalfi', 'Ferrari Amalfi', 'supercar', 280000, 175, 28, 1.05, 30, 1500, 1.07, 0.48, 'v8', [0.8, 0.1, 0.1], true),
    v('lamborghini-temerario', 'Lamborghini Temerario', 'hypercar', 290000, 180, 29, 1.04, 30, 1600, 1.06, 0.45, 'v8', [0.9, 0.7, 0.1], true),
    v('lamborghini-urus-se', 'Lamborghini Urus SE', 'suv', 230000, 155, 24, 1.05, 28, 2300, 1.07, 0.48, 'v8', [0.8, 0.1, 0.1], true),
    v('bentley-bentayga-speed', 'Bentley Bentayga Speed', 'suv', 200000, 150, 23, 1.05, 27, 2400, 1.06, 0.42, 'w12', [0.1, 0.1, 0.12], false),
    v('rolls-cullinan-black-badge', 'Rolls-Royce Cullinan Black Badge', 'suv', 400000, 155, 23, 1.04, 28, 2600, 1.06, 0.4, 'v12', [0.1, 0.1, 0.12], false),
    v('aston-db12', 'Aston Martin DB12', 'luxury', 220000, 160, 24, 1.06, 28, 1800, 1.07, 0.48, 'v8', [0.1, 0.3, 0.8], true),
    v('aston-vantage', 'Aston Martin Vantage', 'supercar', 190000, 160, 24, 1.07, 28, 1600, 1.08, 0.5, 'v8', [0.8, 0.8, 0.85], true),
    v('nissan-z-proto', 'Nissan Z Proto', 'supercar', 55000, 150, 22, 1.08, 26, 1500, 1.09, 0.55, 'v6', [0.8, 0.8, 0.85], true),
    v('ford-f150-raptor', 'Ford F-150 Raptor', 'suv', 80000, 145, 22, 1.08, 27, 2600, 1.1, 0.5, 'v6', [0.8, 0.1, 0.1], false),
    v('rivian-r1t', 'Rivian R1T', 'suv', 90000, 150, 25, 1.08, 28, 2800, 1.1, 0.48, 'electric', [0.1, 0.3, 0.8], false),
    v('mercedes-sprinter', 'Mercedes Sprinter', 'suv', 65000, 120, 17, 1.02, 24, 3200, 1.04, 0.35, 'v6', [0.8, 0.8, 0.85], false),
    v('ford-transit-custom', 'Ford Transit Custom', 'suv', 55000, 120, 17, 1.02, 24, 2800, 1.04, 0.35, 'v6', [0.8, 0.8, 0.85], false)
  ];

  function drivetrainFor(car) {
    if (car.drivetrain) return car.drivetrain;
    if (car.type === 'jet' || car.class === 'suv' || car.class === 'hypercar') return 'awd';
    if (car.class === 'muscle' || car.class === 'supercar') return 'rwd';
    if (car.class === 'hot-hatch' || car.class === 'luxury') return hashId(car.id) % 3 === 0 ? 'awd' : 'fwd';
    return hashId(car.id) % 3 === 0 ? 'fwd' : hashId(car.id) % 3 === 1 ? 'rwd' : 'awd';
  }

  const REFERENCE_ZERO_TO_100 = {
    'bugatti-chiron': 2.4,
    'bugatti-bolide': 2.2,
    'tesla-model-s-plaid': 2.1,
    'nissan-gtr-r35': 2.7,
    'lamborghini-temerario': 2.7,
    'ferrari-296-gtb': 2.9,
    'mclaren-artura': 3.0,
    'tesla-model-3-performance': 3.1,
    'porsche-taycan-turbo-s': 2.8,
    'hyundai-ioniq-5-n': 3.4,
    'audi-rs3': 3.8,
    'aston-db12': 3.6,
    'bmw-8-gran-coupe': 3.8,
    'range-rover-sport': 3.8,
    'alfa-giulia-quadrifoglio': 3.9,
    'alfa-stelvio-quadrifoglio': 3.8,
    'mercedes-c63': 3.4,
    'mercedes-amg-gt': 2.8,
    'porsche-panamera': 3.2,
    'bentley-continental-gt': 3.2,
    'bentley-bentayga-speed': 3.6,
    'genesis-gv60': 3.4
  };
  const BASE_ZERO_TO_100 = {
    comet: 5.8,
    nightfox: 5.4,
    'blue-comet': 5.6,
    'green-machine': 6.8,
    'silver-arrow': 3.8,
    'red-rocket': 5.2,
    sunburst: 6.1,
    'cyan-blade': 4.9,
    'pink-pulse': 7.4,
    'fighter-jet': 3
  };
  const CLASS_ACCELERATION = {
    hypercar: [2.2, 5.5],
    supercar: [3.2, 7],
    jdm: [4.5, 9],
    muscle: [4.2, 7.5],
    luxury: [5.5, 10],
    'hot-hatch': [6.5, 12],
    suv: [5, 10]
  };
  const CLASS_TOP_SPEED = {
    hypercar: [300, 400],
    supercar: [250, 340],
    jdm: [210, 280],
    muscle: [230, 300],
    luxury: [220, 300],
    'hot-hatch': [200, 260],
    suv: [180, 290]
  };

  function clampValue(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function performanceFor(car, index) {
    const variation = (hashId(car.id) % 100) / 100;
    const accelerationRange = CLASS_ACCELERATION[car.class] || CLASS_ACCELERATION.supercar;
    const accelerationBase = (accelerationRange[0] + accelerationRange[1]) / 2;
    const accelerationEstimate = accelerationBase + (variation - 0.5) * (accelerationRange[1] - accelerationRange[0]) + (car.acceleration - 20) * 0.12 + (car.weight - 1500) / 1500 * 0.35 + (index % 5) * 0.06;
    const zeroTo100 = REFERENCE_ZERO_TO_100[car.id] || BASE_ZERO_TO_100[car.id] || Math.round(clampValue(accelerationEstimate, 1.8, 15) * 10) / 10;
    const topSpeedRange = CLASS_TOP_SPEED[car.class] || CLASS_TOP_SPEED.supercar;
    const topSpeedEstimate = (topSpeedRange[0] + topSpeedRange[1]) / 2 + (car.maxSpeed - 150) * 0.8 + (variation - 0.5) * 30;
    const topSpeedKmh = car.type === 'jet' ? Math.round(car.maxSpeed * 3.6) : Math.round(clampValue(topSpeedEstimate, topSpeedRange[0], topSpeedRange[1]));
    return { zeroTo100, topSpeedKmh, accelerationSource: REFERENCE_ZERO_TO_100[car.id] ? 'reference' : BASE_ZERO_TO_100[car.id] ? 'base' : 'estimate' };
  }

  const VEHICLES = [
    ...BASE_VEHICLES.slice(0, -1),
    ...ADDITIONAL_VEHICLES,
    ...EXPANSION_VEHICLES,
    BASE_VEHICLES[BASE_VEHICLES.length - 1]
  ].map((car, index) => {
    const performance = performanceFor(car, index);
    return {
      ...car,
      maxSpeed: performance.topSpeedKmh / 3.6,
      topSpeedKmh: performance.topSpeedKmh,
      zeroTo100: performance.zeroTo100,
      accelerationSource: performance.accelerationSource,
      acceleration: (100 / 3.6) / performance.zeroTo100,
      drivetrain: drivetrainFor(car),
      handlingTrim: 0.9 + (hashId(car.id) % 121) / 1000,
      model: createModel(car, index)
    };
  });

  const reservedAcceleration = new Set([...Object.values(REFERENCE_ZERO_TO_100), ...Object.values(BASE_ZERO_TO_100)]);
  const estimatedAcceleration = new Set();
  VEHICLES.forEach((car) => {
    if (car.accelerationSource === 'estimate') {
      while (reservedAcceleration.has(car.zeroTo100) || estimatedAcceleration.has(car.zeroTo100)) car.zeroTo100 = Math.round((car.zeroTo100 + 0.05) * 100) / 100;
      estimatedAcceleration.add(car.zeroTo100);
    }
  });
  const assignedAcceleration = new Set();
  VEHICLES.forEach((car) => {
    while (assignedAcceleration.has(car.zeroTo100)) {
      car.zeroTo100 = Math.round((car.zeroTo100 + 0.05) * 100) / 100;
      car.accelerationSource = 'estimate';
    }
    assignedAcceleration.add(car.zeroTo100);
    car.acceleration = (100 / 3.6) / car.zeroTo100;
  });

  return { VEHICLES, MODEL_PRESETS, SOUND_PROFILES, createModel };
});
