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
  const SOUND_PROFILES = {
    v12: { frequency: 1.15, filter: 1.1 },
    w16: { frequency: 1.2, filter: 1.2 },
    w12: { frequency: 1.18, filter: 1.15 },
    v8: { frequency: 1, filter: 1 },
    v10: { frequency: 1.08, filter: 1.05 },
    v6: { frequency: 0.95, filter: 0.95 },
    inline6: { frequency: 1.02, filter: 1 },
    inline4: { frequency: 0.9, filter: 0.9 },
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
    return {
      ...preset,
      variant: index,
      length: (car.length || preset.length) + (variation - 0.5) * 0.4,
      width: (car.width || preset.width) + (variation - 0.5) * 0.15,
      bodyHeight: preset.bodyHeight + (variation - 0.5) * 0.08,
      cabinLength: preset.cabinLength + (variation - 0.5) * 0.3,
      cabinHeight: preset.cabinHeight + (variation - 0.5) * 0.06,
      cabinOffset: preset.cabinOffset + (variation - 0.5) * 0.35 + index * 0.002,
      wheelSize: preset.wheelSize + (variation - 0.5) * 0.06,
      wing: preset.wing + (variation > 0.65 ? 0.15 : 0),
      roofScoop: variation > 0.72,
      widebody: variation > 0.58,
      fins: variation > 0.82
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

  const VEHICLES = [
    ...BASE_VEHICLES.slice(0, -1),
    ...ADDITIONAL_VEHICLES,
    BASE_VEHICLES[BASE_VEHICLES.length - 1]
  ].map((car, index) => ({ ...car, model: createModel(car, index) }));

  return { VEHICLES, MODEL_PRESETS, SOUND_PROFILES, createModel };
});
