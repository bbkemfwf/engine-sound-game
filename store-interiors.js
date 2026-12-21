(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.StoreInteriors = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const Geometry = root.Geometry || (typeof require === 'function' ? require('./geometry.js') : null);
  const Materials = root.GameMaterials || (typeof require === 'function' ? require('./materials.js') : null);
  if (!Geometry || !Materials) throw new Error('Store interior dependencies failed to load');
  const M = Materials.MATERIALS;
  const linkedStores = new Map();
  const SELLER_NAMES = ['Maya', 'Jonas', 'Elena', 'Marco', 'Sofia', 'Lucas', 'Nora', 'Felix'];

  function hash(text) {
    let value = 0;
    for (let index = 0; index < text.length; index += 1) value = (value * 31 + text.charCodeAt(index)) % 997;
    return value;
  }

  function createInterior(store, building) {
    const seller = SELLER_NAMES[hash(store.id) % SELLER_NAMES.length];
    return {
      id: `interior-${store.id}`,
      storeId: store.id,
      name: store.name,
      type: store.type,
      bounds: 52,
      entry: { x: 24, z: 43 },
      exit: { x: 24, z: 49 },
      seller: { x: 24, z: 8, name: seller },
      shelves: [
        { x: 10, z: 23, width: 4, depth: 24, color: [0.35, 0.18, 0.08] },
        { x: 38, z: 23, width: 4, depth: 24, color: [0.35, 0.18, 0.08] },
        { x: 17, z: 18, width: 3, depth: 14, color: [0.42, 0.25, 0.1] },
        { x: 31, z: 18, width: 3, depth: 14, color: [0.42, 0.25, 0.1] }
      ],
      building: building ? { id: building.id || `building-${Math.round(building.x)}-${Math.round(building.z)}`, x: building.x, z: building.z, width: building.width, depth: building.depth } : null
    };
  }

  function linkStore(store, provider) {
    if (!provider || store.interior) return store;
    if (linkedStores.has(store.id)) return { ...store, ...linkedStores.get(store.id) };
    const features = provider.getNearbyFeatures ? provider.getNearbyFeatures(store.x, store.z, 150) : { buildings: [] };
    const building = features.buildings
      .map((entry) => ({ entry, distance: Math.hypot(entry.x - store.x, entry.z - store.z) }))
      .sort((a, b) => a.distance - b.distance)[0]?.entry || null;
    const linked = {
      building,
      door: { x: store.x, z: store.z },
      interior: createInterior(store, building)
    };
    linkedStores.set(store.id, linked);
    if (linkedStores.size > 4096) linkedStores.clear();
    return { ...store, ...linked };
  }

  function collides(interior, x, z) {
    if (!interior) return true;
    const radius = 1.2;
    if (x < 2 || z < 2 || x > interior.bounds - 2 || z > interior.bounds - 2) return true;
    const inRoom = x >= 2 && x <= 46 && z >= 2 && z <= 46;
    const inDoor = x >= 21 && x <= 27 && z >= 46 && z <= interior.bounds - 2;
    if (!inRoom && !inDoor) return true;
    return inRoom && interior.shelves.some((shelf) => (
      Math.abs(x - shelf.x) <= shelf.width / 2 + radius && Math.abs(z - shelf.z) <= shelf.depth / 2 + radius
    ));
  }

  function getEngine(interior) {
    return {
      CITY_SIZE: interior.bounds,
      collidesWithBuilding: (x, z) => collides(interior, x, z),
      isRoadAt: () => false,
      isSidewalkAt: () => true,
      updateAmbient: () => {}
    };
  }

  function getNearbyInteraction(interior, x, z, radius = 5) {
    if (!interior) return null;
    const interactions = [
      { type: 'seller', x: interior.seller.x, z: interior.seller.z, name: interior.seller.name },
      { type: 'exit', x: interior.exit.x, z: interior.exit.z, name: 'Exit door' }
    ].map((entry) => ({ ...entry, distance: Math.hypot(entry.x - x, entry.z - z) }))
      .filter((entry) => entry.distance <= radius)
      .sort((a, b) => a.distance - b.distance);
    return interactions[0] || null;
  }

  function addInteriorMesh(data, interior) {
    Geometry.addBox(data, [24, -0.05, 24], [48, 0.1, 48], [0.18, 0.18, 0.2], M.CONCRETE);
    Geometry.addBox(data, [0, 2.5, 24], [1, 5, 48], [0.25, 0.26, 0.3], M.BUILDING);
    Geometry.addBox(data, [48, 2.5, 24], [1, 5, 48], [0.25, 0.26, 0.3], M.BUILDING);
    Geometry.addBox(data, [24, 2.5, 0], [48, 5, 1], [0.25, 0.26, 0.3], M.BUILDING);
    Geometry.addBox(data, [10.5, 2.5, 48], [21, 5, 1], [0.25, 0.26, 0.3], M.BUILDING);
    Geometry.addBox(data, [37.5, 2.5, 48], [21, 5, 1], [0.25, 0.26, 0.3], M.BUILDING);
    Geometry.addBox(data, [24, 5, 24], [48, 0.2, 48], [0.15, 0.16, 0.2], M.CONCRETE);
    for (let index = 0; index < 4; index += 1) {
      Geometry.addBox(data, [12 + index * 8, 4.7, 24], [3, 0.15, 3], [1, 0.85, 0.5], M.EMISSIVE);
    }
    interior.shelves.forEach((shelf, shelfIndex) => {
      Geometry.addBox(data, [shelf.x, 1.2, shelf.z], [shelf.width, 2.4, shelf.depth], shelf.color, M.WOOD);
      for (let item = 0; item < 4; item += 1) {
        const z = shelf.z - shelf.depth / 2 + 3 + item * (shelf.depth - 6) / 3;
        Geometry.addBox(data, [shelf.x, 2.65, z], [shelf.width * 0.65, 0.35, 1.2], [[0.8, 0.2, 0.15], [0.2, 0.65, 0.25], [0.9, 0.65, 0.15], [0.25, 0.4, 0.8]][(item + shelfIndex) % 4], M.EMISSIVE);
      }
    });
    Geometry.addBox(data, [24, 0.65, 13], [12, 0.7, 2], [0.35, 0.18, 0.08], M.WOOD);
    Geometry.addBox(data, [24, 1.25, 13], [10, 0.55, 1.4], [0.06, 0.14, 0.22], M.GLASS);
    const seller = interior.seller;
    Geometry.addBox(data, [seller.x, 1.05, seller.z], [0.65, 0.8, 0.4], [0.15, 0.25, 0.5], M.CLOTH);
    Geometry.addBox(data, [seller.x, 1.75, seller.z], [0.4, 0.4, 0.4], [0.8, 0.58, 0.4], M.SKIN);
    Geometry.addBox(data, [seller.x, 2.15, seller.z], [1.4, 0.25, 0.5], [0.95, 0.65, 0.1], M.EMISSIVE);
    Geometry.addBox(data, [24, 1.5, 48], [6, 3, 0.35], [0.05, 0.65, 0.25], M.EMISSIVE);
    Geometry.addBox(data, [24, 3.4, 47.7], [5, 0.8, 0.25], [0.95, 0.65, 0.1], M.EMISSIVE);
  }

  return { createInterior, linkStore, collides, getEngine, getNearbyInteraction, addInteriorMesh };
});
