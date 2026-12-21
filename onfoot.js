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
  const StoreInteriors = root.StoreInteriors || (typeof require === 'function' ? require('./store-interiors.js') : null);
  if (!Geometry || !Materials || !Logic || !StoreInteriors) throw new Error('On-foot dependencies failed to load');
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
    { id: 'waterfront-market', name: 'Waterfront Supermarket', type: 'market', fx: 0.75, fz: 0.76 },
    ...[
      ['corner-grocery', 'Corner Grocery', 'grocery'],
      ['supercenter', 'Supercenter', 'hypermarket'],
      ['convenience-store', 'Convenience Store', 'convenience'],
      ['bakery', 'Bakery', 'bakery'],
      ['butcher-shop', 'Butcher Shop', 'butcher'],
      ['fish-monger', 'Fish Monger', 'fishmonger'],
      ['deli', 'Deli', 'deli'],
      ['liquor-store', 'Liquor Store', 'liquor'],
      ['health-food-market', 'Health Food Market', 'health-food'],
      ['farmers-market', 'Farmers Market', 'farmers-market'],
      ['department-store', 'Department Store', 'department'],
      ['big-box-store', 'Big-Box Store', 'big-box'],
      ['warehouse-club', 'Warehouse Club', 'warehouse-club'],
      ['discount-store', 'Discount Store', 'discount'],
      ['outlet-store', 'Outlet Store', 'outlet'],
      ['bookstore', 'Bookstore', 'specialty-book'],
      ['pharmacy', 'Pharmacy', 'specialty-pharmacy'],
      ['toy-store', 'Toy Store', 'specialty-toy'],
      ['pet-shop', 'Pet Shop', 'specialty-pet'],
      ['boutique', 'Boutique', 'boutique'],
      ['flagship-store', 'Flagship Store', 'flagship'],
      ['furniture-showroom', 'Furniture Showroom', 'showroom'],
      ['thrift-store', 'Thrift Store', 'thrift'],
      ['vintage-consignment', 'Vintage Consignment', 'consignment'],
      ['pawn-antiques', 'Pawn & Antiques', 'pawn'],
      ['pop-up-shop', 'Pop-Up Shop', 'pop-up'],
      ['mall-kiosk', 'Mall Kiosk', 'kiosk'],
      ['duty-free', 'Duty Free', 'duty-free'],
      ['jewelers', 'Jewelers', 'specialty-jewelry'],
      ['sporting-goods', 'Sporting Goods', 'specialty-sport'],
      ['concept-store', 'Concept Store', 'concept'],
      ['home-improvement', 'Home Improvement', 'home-improvement'],
      ['electronics-store', 'Electronics Store', 'electronics'],
      ['office-supplies', 'Office Supplies', 'office-supplies'],
      ['appliance-showroom', 'Appliance Showroom', 'appliance-showroom']
    ].map(([id, name, type], index) => ({
      id,
      name,
      type,
      fx: 0.05 + (index % 8) * 0.11,
      fz: 0.05 + Math.floor(index / 8) * 0.2
    }))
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

  const PROCEDURAL_STORE_TYPES = STORE_LAYOUT
    .map((store) => ({ name: store.name, type: store.type }))
    .filter((entry, index, entries) => entries.findIndex((candidate) => candidate.type === entry.type) === index);
  const proceduralStoreCache = new Map();
  let cityProvider = null;
  let storeStreamKey = '';
  let streamedStores = [];
  let mapStores = null;

  function configureCity(provider) {
    cityProvider = provider && Number.isFinite(provider.CITY_SIZE) ? provider : null;
    proceduralStoreCache.clear();
    storeStreamKey = '';
    streamedStores = [];
    mapStores = null;
  }

  function getFixedStores() {
    const size = cityProvider && Number.isFinite(cityProvider.CITY_SIZE) ? cityProvider.CITY_SIZE : worldSize();
    return STORE_LAYOUT.map((store) => ({
      ...store,
      x: Number.isFinite(store.x) ? store.x : clamp(store.fx * size + 10, 20, size - 20),
      z: Number.isFinite(store.z) ? store.z : clamp(store.fz * size + 10, 20, size - 20)
    }));
  }

  function storeHash(x, z, salt = 0) {
    const value = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453123;
    return value - Math.floor(value);
  }

  function storeRoadOffset(road, provider) {
    const blockSize = provider.BLOCK_SIZE || 100;
    const majorInterval = provider.MAJOR_ROAD_INTERVAL || blockSize * 5;
    const major = road % majorInterval === 0;
    const halfWidth = major
      ? provider.MAJOR_ROAD_HALF_WIDTH || 9
      : provider.ROAD_HALF_WIDTH || 6;
    return halfWidth + 2;
  }

  function validStorePosition(x, z, provider) {
    const size = provider.CITY_SIZE;
    if (x < 10 || z < 10 || x > size - 10 || z > size - 10) return false;
    if (provider.isRoadAt(x, z) || !provider.isSidewalkAt(x, z)) return false;
    return !provider.collidesWithBuilding(x, z);
  }

  function generateBlockStore(blockX, blockZ) {
    const provider = cityProvider;
    if (!provider) return null;
    const blockSize = provider.BLOCK_SIZE || 100;
    const maxBlock = Math.ceil(provider.CITY_SIZE / blockSize) - 1;
    if (blockX < 0 || blockZ < 0 || blockX > maxBlock || blockZ > maxBlock) return null;
    const left = blockX * blockSize;
    const right = left + blockSize;
    const bottom = blockZ * blockSize;
    const top = bottom + blockSize;
    const leftOffset = storeRoadOffset(left, provider);
    const rightOffset = storeRoadOffset(right, provider);
    const bottomOffset = storeRoadOffset(bottom, provider);
    const topOffset = storeRoadOffset(top, provider);
    const candidates = [
      [left + blockSize / 2, bottom + bottomOffset],
      [left + blockSize / 2, top - topOffset],
      [left + leftOffset, bottom + blockSize / 2],
      [right - rightOffset, bottom + blockSize / 2],
      [left + leftOffset, bottom + bottomOffset],
      [right - rightOffset, bottom + bottomOffset],
      [left + leftOffset, top - topOffset],
      [right - rightOffset, top - topOffset]
    ];
    const rotation = Math.floor(storeHash(blockX, blockZ, 301) * candidates.length);
    const orderedCandidates = candidates.slice(rotation).concat(candidates.slice(0, rotation));
    const fixedStores = getFixedStores();
    for (const [x, z] of orderedCandidates) {
      if (!validStorePosition(x, z, provider)) continue;
      if (fixedStores.some((store) => Math.hypot(store.x - x, store.z - z) < 15)) continue;
      const type = PROCEDURAL_STORE_TYPES[Math.floor(storeHash(blockX, blockZ, 302) * PROCEDURAL_STORE_TYPES.length)];
      const district = provider.getDistrictAt ? provider.getDistrictAt(x, z) : null;
      return {
        id: `procedural-${blockX}-${blockZ}`,
        name: `${type.name} · ${district ? district.name : 'City'}`,
        type: type.type,
        x,
        z,
        procedural: true,
        blockX,
        blockZ,
        district: district ? district.name : ''
      };
    }
    return null;
  }

  function findMapStore(centerX, centerZ) {
    const provider = cityProvider;
    const blockSize = provider.BLOCK_SIZE || 100;
    const maxBlock = Math.ceil(provider.CITY_SIZE / blockSize) - 1;
    for (let radius = 0; radius <= 4; radius += 1) {
      for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
        for (let offsetZ = -radius; offsetZ <= radius; offsetZ += 1) {
          if (radius > 0 && Math.max(Math.abs(offsetX), Math.abs(offsetZ)) !== radius) continue;
          const blockX = centerX + offsetX;
          const blockZ = centerZ + offsetZ;
          if (blockX < 0 || blockZ < 0 || blockX > maxBlock || blockZ > maxBlock) continue;
          const cacheKey = `${blockX}:${blockZ}`;
          if (!proceduralStoreCache.has(cacheKey)) {
            proceduralStoreCache.set(cacheKey, generateBlockStore(blockX, blockZ));
          }
          const store = proceduralStoreCache.get(cacheKey);
          if (store) return store;
        }
      }
    }
    return null;
  }

  function getMapStores() {
    if (!cityProvider) return [];
    if (mapStores) return mapStores;
    const provider = cityProvider;
    const blockSize = provider.BLOCK_SIZE || 100;
    const maxBlock = Math.ceil(provider.CITY_SIZE / blockSize) - 1;
    const districts = Array.isArray(provider.DISTRICTS) ? provider.DISTRICTS : [];
    const stores = [];
    districts.forEach((district) => {
      for (let gridX = 0; gridX < 3; gridX += 1) {
        for (let gridZ = 0; gridZ < 3; gridZ += 1) {
          const x = district.minX + ((gridX + 0.5) / 3) * (district.maxX - district.minX);
          const z = district.minZ + ((gridZ + 0.5) / 3) * (district.maxZ - district.minZ);
          const centerX = clamp(Math.floor(x / blockSize), 0, maxBlock);
          const centerZ = clamp(Math.floor(z / blockSize), 0, maxBlock);
          const store = findMapStore(centerX, centerZ);
          if (store) stores.push(store);
        }
      }
    });
    mapStores = Array.from(new Map(stores.map((store) => [store.id, store])).values());
    return mapStores;
  }

  function updateStoreStream(city) {
    const provider = cityProvider;
    if (!provider || !city) {
      streamedStores = [];
      return;
    }
    const blockSize = provider.BLOCK_SIZE || 100;
    const maxBlock = Math.ceil(provider.CITY_SIZE / blockSize) - 1;
    const centerX = clamp(Math.floor(city.x / blockSize), 0, maxBlock);
    const centerZ = clamp(Math.floor(city.z / blockSize), 0, maxBlock);
    const key = `${centerX}:${centerZ}`;
    if (key === storeStreamKey) return;
    storeStreamKey = key;
    const viewDistance = provider.VIEW_DISTANCE || 180;
    const radius = Math.max(2, Math.ceil(viewDistance / blockSize) + 1);
    const nextStores = [];
    for (let blockX = centerX - radius; blockX <= centerX + radius; blockX += 1) {
      for (let blockZ = centerZ - radius; blockZ <= centerZ + radius; blockZ += 1) {
        const cacheKey = `${blockX}:${blockZ}`;
        if (!proceduralStoreCache.has(cacheKey)) {
          proceduralStoreCache.set(cacheKey, generateBlockStore(blockX, blockZ));
        }
        const store = proceduralStoreCache.get(cacheKey);
        if (store && Math.hypot(store.x - city.x, store.z - city.z) <= viewDistance * 2) nextStores.push(store);
      }
    }
    streamedStores = nextStores;
    if (proceduralStoreCache.size > 4096) proceduralStoreCache.clear();
  }

  function getStores(state) {
    if (state && state.city && state.city.insideStore) {
      return state.city.insideStore.store ? [state.city.insideStore.store] : [];
    }
    const fixedStores = getFixedStores();
    const districtStores = getMapStores();
    if (!state || !state.city || !cityProvider) return fixedStores.concat(districtStores);
    updateStoreStream(state.city);
    const districtIds = new Set(districtStores.map((store) => store.id));
    return fixedStores.concat(districtStores, streamedStores.filter((store) => !districtIds.has(store.id)))
      .map((store) => StoreInteriors.linkStore(store, cityProvider));
  }

  const ITEM_CATALOG = {};
  function addItem(item) {
    ITEM_CATALOG[item.id] = item;
    return item.id;
  }
  function consumable(id, name, price, description, effect) {
    return addItem({ id, kind: 'consumable', name, price, description, effect });
  }
  function upgrade(id, name, price, description, effect) {
    return addItem({ id, kind: 'upgrade', name, price, description, effect });
  }
  function collectible(id, name, price, description, reputation = 25) {
    return addItem({ id, kind: 'collectible', name, price, description, reputation });
  }

  WEAPONS.forEach((weapon) => {
    addItem({ id: weapon.id, kind: 'weapon', name: weapon.name, price: weapon.price, description: `${weapon.damage} damage · ${weapon.capacity}-round magazine` });
    addItem({ id: `${weapon.id}-ammo`, kind: 'ammo', weaponId: weapon.id, name: `${weapon.name} ammo`, price: weapon.ammoPrice, description: `${weapon.capacity} reserve rounds` });
  });
  addItem({ id: 'energy', kind: 'energy', name: 'Energy pack', price: 10, description: 'Restore stamina and health' });
  consumable('water', 'Bottled water', 2, 'Restore 35 stamina', { stamina: 35 });
  consumable('bread', 'Fresh bread', 4, 'Restore 20 stamina', { stamina: 20 });
  consumable('milk', 'Milk', 3, 'Restore 25 stamina', { stamina: 25 });
  consumable('eggs', 'Farm eggs', 5, 'Restore 30 stamina', { stamina: 30 });
  consumable('apples', 'Fresh apples', 3, 'Restore 20 stamina', { stamina: 20 });
  consumable('coffee', 'Coffee', 4, 'Restore 45 stamina', { stamina: 45 });
  consumable('snacks', 'Snack pack', 3, 'Restore 25 stamina', { stamina: 25 });
  consumable('pastry', 'Pastry', 5, 'Restore 30 stamina', { stamina: 30 });
  consumable('beef', 'Fresh beef', 12, 'Restore 60 stamina', { stamina: 60 });
  consumable('chicken', 'Roast chicken', 10, 'Restore 50 stamina', { stamina: 50 });
  consumable('fish', 'Fresh fish', 11, 'Restore 55 stamina', { stamina: 55 });
  consumable('sushi', 'Sushi box', 14, 'Restore 65 stamina', { stamina: 65 });
  consumable('sandwich', 'Deli sandwich', 7, 'Restore 40 stamina', { stamina: 40 });
  consumable('cheese', 'Aged cheese', 8, 'Restore 35 stamina', { stamina: 35 });
  consumable('wine', 'Bottle of wine', 18, 'Restore 50 stamina', { stamina: 50 });
  consumable('beer', 'Craft beer', 8, 'Restore 30 stamina', { stamina: 30 });
  consumable('vegetables', 'Fresh vegetables', 6, 'Restore 35 stamina', { stamina: 35 });
  consumable('honey', 'Local honey', 9, 'Restore 40 stamina', { stamina: 40 });
  consumable('protein', 'Protein shake', 6, 'Restore 55 stamina', { stamina: 55 });
  consumable('pasta', 'Fresh pasta', 6, 'Restore 35 stamina', { stamina: 35 });
  consumable('rice', 'Steamed rice', 4, 'Restore 30 stamina', { stamina: 30 });
  consumable('soup', 'Hot soup', 5, 'Restore 20 health and 20 stamina', { health: 20, stamina: 20 });
  consumable('salad', 'Garden salad', 5, 'Restore 30 stamina', { stamina: 30 });
  consumable('pizza', 'Wood-fired pizza', 8, 'Restore 45 stamina', { stamina: 45 });
  consumable('cake', 'Fruit cake', 6, 'Restore 25 stamina', { stamina: 25 });
  consumable('juice', 'Fresh juice', 3, 'Restore 25 stamina', { stamina: 25 });
  consumable('berries', 'Fresh berries', 4, 'Restore 20 stamina', { stamina: 20 });
  consumable('medicine', 'First-aid medicine', 15, 'Restore 60 health', { health: 60 });
  consumable('chocolate', 'Chocolate box', 7, 'Restore 30 stamina', { stamina: 30 });
  consumable('perfume', 'Duty-free perfume', 30, 'Restore 20 stamina and gain reputation', { stamina: 20, reputation: 10 });
  upgrade('running-shoes', 'Running shoes', 120, 'Permanently increase maximum stamina by 20', { maxStamina: 20 });
  upgrade('trail-shoes', 'Trail running shoes', 180, 'Permanently increase maximum stamina by 30', { maxStamina: 30 });
  upgrade('race-shoes', 'Racing shoes', 260, 'Permanently increase maximum stamina by 40 and gain 100 XP', { maxStamina: 40, xp: 100 });
  upgrade('workwear', 'Workwear', 150, 'Permanently increase maximum health by 20', { maxHealth: 20 });
  upgrade('backpack', 'Travel backpack', 90, 'Increase maximum stamina by 10', { maxStamina: 10 });
  upgrade('vitamins', 'Daily vitamins', 100, 'Increase maximum health by 10', { maxHealth: 10 });
  upgrade('training-manual', 'Training manual', 200, 'Gain 250 XP', { xp: 250 });
  upgrade('city-guide', 'City business guide', 180, 'Gain 40 reputation', { reputation: 40 });
  collectible('book', 'City history book', 20, 'Collect a piece of city history', 20);
  collectible('toy', 'Model car', 25, 'Collect a detailed model car', 20);
  collectible('pet-toy', 'Pet toy', 15, 'Collect a pet toy', 10);
  collectible('designer-jacket', 'Designer jacket', 180, 'Collect a designer jacket', 60);
  collectible('flagship-piece', 'Flagship design piece', 300, 'Collect a flagship design piece', 100);
  collectible('furniture', 'Designer furniture', 220, 'Collect a showroom furniture piece', 70);
  collectible('vintage-watch', 'Vintage watch', 160, 'Collect a vintage watch', 55);
  collectible('retro-console', 'Retro console', 140, 'Collect a retro console', 50);
  collectible('antique', 'Antique clock', 130, 'Collect an antique clock', 45);
  collectible('pop-up-print', 'Limited-edition print', 45, 'Collect a limited-edition print', 30);
  collectible('kiosk-trinket', 'Mall trinket', 12, 'Collect a mall trinket', 10);
  collectible('jewelry', 'Designer jewelry', 240, 'Collect a jewelry showcase piece', 80);
  collectible('sport-trophy', 'Sporting trophy', 90, 'Collect a sporting-goods trophy', 35);
  collectible('electronics-piece', 'Limited electronics', 130, 'Collect a limited electronics piece', 45);
  collectible('appliance', 'Designer appliance', 160, 'Collect a showroom appliance', 50);

  const STORE_CATALOGS = {
    gun: WEAPONS.flatMap((weapon) => [weapon.id, `${weapon.id}-ammo`]),
    market: ['energy', 'water', 'bread', 'coffee', 'pistol-ammo', 'pasta', 'soup', 'juice'],
    grocery: ['water', 'bread', 'milk', 'eggs', 'apples', 'pasta', 'rice', 'salad', 'berries'],
    hypermarket: ['water', 'bread', 'milk', 'coffee', 'energy', 'backpack', 'training-manual', 'pizza', 'cake', 'rice', 'trail-shoes'],
    convenience: ['water', 'coffee', 'snacks', 'energy'],
    bakery: ['bread', 'pastry', 'coffee', 'cake'],
    butcher: ['beef', 'chicken'],
    fishmonger: ['fish', 'sushi'],
    deli: ['sandwich', 'cheese', 'bread', 'pasta', 'salad'],
    liquor: ['wine', 'beer', 'chocolate'],
    'health-food': ['protein', 'vegetables', 'vitamins', 'soup', 'juice'],
    'farmers-market': ['apples', 'vegetables', 'honey', 'eggs', 'berries', 'salad'],
    department: ['running-shoes', 'trail-shoes', 'race-shoes', 'workwear', 'backpack', 'designer-jacket'],
    'big-box': ['workwear', 'training-manual', 'furniture'],
    'warehouse-club': ['water', 'protein', 'coffee', 'backpack'],
    discount: ['snacks', 'water', 'chocolate', 'kiosk-trinket'],
    outlet: ['running-shoes', 'trail-shoes', 'race-shoes', 'designer-jacket', 'vintage-watch'],
    'specialty-book': ['book', 'training-manual', 'city-guide'],
    'specialty-pharmacy': ['medicine', 'vitamins', 'protein'],
    'specialty-toy': ['toy', 'retro-console', 'pop-up-print'],
    'specialty-pet': ['pet-toy', 'chicken', 'vitamins'],
    boutique: ['designer-jacket', 'running-shoes', 'flagship-piece'],
    flagship: ['flagship-piece', 'designer-jacket', 'city-guide'],
    showroom: ['furniture', 'workwear', 'training-manual'],
    thrift: ['book', 'vintage-watch', 'designer-jacket'],
    consignment: ['vintage-watch', 'retro-console', 'antique'],
    pawn: ['antique', 'retro-console', 'vintage-watch'],
    'pop-up': ['pop-up-print', 'snacks', 'toy'],
    kiosk: ['coffee', 'snacks', 'kiosk-trinket'],
    'duty-free': ['perfume', 'wine', 'chocolate'],
    'specialty-jewelry': ['jewelry', 'vintage-watch'],
    'specialty-sport': ['running-shoes', 'trail-shoes', 'race-shoes', 'protein', 'sport-trophy'],
    concept: ['designer-jacket', 'book', 'pop-up-print'],
    'home-improvement': ['workwear', 'training-manual', 'furniture'],
    electronics: ['retro-console', 'electronics-piece', 'training-manual'],
    'office-supplies': ['book', 'training-manual', 'city-guide'],
    'appliance-showroom': ['appliance', 'furniture', 'workwear']
  };

  function getStoreItems(type) {
    const storeType = typeof type === 'string' ? type : type && type.type;
    const ids = STORE_CATALOGS[storeType] || STORE_CATALOGS.market;
    return ids.map((id) => ITEM_CATALOG[id]).filter(Boolean).map((item) => ({ ...item, effect: item.effect ? { ...item.effect } : undefined }));
  }

  function findItem(id) {
    return Object.values(ITEM_CATALOG).find((entry) => entry.id === id) || null;
  }

  function ensureState(state) {
    if (!state.player) state.player = {};
    const player = state.player;
    const city = state.city;
    if (!Number.isFinite(player.x)) player.x = city ? city.x : 0;
    if (!Number.isFinite(player.z)) player.z = city ? city.z : 0;
    if (!Number.isFinite(player.heading)) player.heading = city ? city.heading : 0;
    if (!Number.isFinite(player.maxStamina)) player.maxStamina = 100;
    if (!Number.isFinite(player.maxHealth)) player.maxHealth = 100;
    if (!Number.isFinite(player.stamina)) player.stamina = player.maxStamina;
    if (!Number.isFinite(player.health)) player.health = player.maxHealth;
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
    if (!inventory.items || typeof inventory.items !== 'object') inventory.items = {};
    if (!inventory.collectibles || typeof inventory.collectibles !== 'object') inventory.collectibles = {};
    if (!inventory.upgrades || typeof inventory.upgrades !== 'object') inventory.upgrades = {};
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
    ['x', 'z', 'heading', 'y', 'verticalVelocity', 'maxStamina', 'maxHealth', 'stamina', 'health', 'kills'].forEach((key) => {
      if (Number.isFinite(saved[key])) player[key] = saved[key];
    });
    if (saved.inventory && typeof saved.inventory === 'object') {
      player.inventory = {
        owned: Array.isArray(saved.inventory.owned) ? [...saved.inventory.owned] : ['pistol'],
        ammo: { ...(saved.inventory.ammo || {}) },
        items: { ...(saved.inventory.items || {}) },
        collectibles: { ...(saved.inventory.collectibles || {}) },
        upgrades: { ...(saved.inventory.upgrades || {}) }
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
    const position = state.onFoot ? state.player : state.city;
    if (!position) return null;
    if (state.city && state.city.insideStore) {
      const interior = state.city.insideStore;
      const interaction = StoreInteriors.getNearbyInteraction(interior, position.x, position.z, radius);
      if (!interaction || !interior.store) return null;
      return {
        ...interior.store,
        name: interaction.type === 'exit' ? `Exit ${interior.store.name}` : interior.store.name,
        seller: interaction.type === 'seller',
        exit: interaction.type === 'exit',
        sellerName: interaction.type === 'seller' ? interaction.name : interior.store.sellerName
      };
    }
    return getStores(state).find((store) => {
      const door = store.door || store;
      return Math.hypot(door.x - position.x, door.z - position.z) <= radius;
    }) || null;
  }

  function getNearbyPedestrian(state, radius = 3) {
    ensureState(state);
    if (!state.city || state.city.insideStore) return null;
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

  function applyItemEffect(state, profile, effect = {}) {
    const player = state.player;
    if (Number.isFinite(effect.stamina)) player.stamina = clamp(player.stamina + effect.stamina, 0, player.maxStamina);
    if (Number.isFinite(effect.health)) player.health = clamp(player.health + effect.health, 0, player.maxHealth);
    if (Number.isFinite(effect.maxStamina)) {
      player.maxStamina += effect.maxStamina;
      player.stamina = player.maxStamina;
    }
    if (Number.isFinite(effect.maxHealth)) {
      player.maxHealth += effect.maxHealth;
      player.health = player.maxHealth;
    }
    if (profile && Number.isFinite(effect.xp)) {
      profile.xp = Math.max(0, (Number.isFinite(profile.xp) ? profile.xp : 0) + effect.xp);
      profile.level = 1 + Math.floor(profile.xp / 1000);
    }
    if (profile && Number.isFinite(effect.reputation)) {
      profile.reputation = Math.max(0, (Number.isFinite(profile.reputation) ? profile.reputation : 0) + effect.reputation);
    }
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
    if (item.kind === 'upgrade' && player.inventory.upgrades[item.id]) {
      state.message = `${item.name} is already installed`;
      state.messageTime = 2;
      return false;
    }
    if (item.kind === 'collectible' && player.inventory.collectibles[item.id]) {
      state.message = `${item.name} is already in your collection`;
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
      player.stamina = player.maxStamina;
      player.health = player.maxHealth;
      state.message = 'Energy pack used — stamina and health restored';
    } else if (item.kind === 'consumable') {
      player.inventory.items[item.id] = (player.inventory.items[item.id] || 0) + 1;
      state.message = `Bought ${item.name} — use it from your inventory`;
    } else if (item.kind === 'upgrade') {
      player.inventory.upgrades[item.id] = true;
      applyItemEffect(state, profile, item.effect);
      state.message = `Installed ${item.name}`;
    } else if (item.kind === 'collectible') {
      player.inventory.collectibles[item.id] = (player.inventory.collectibles[item.id] || 0) + 1;
      applyItemEffect(state, profile, { reputation: item.reputation });
      state.message = `Collected ${item.name} · +${item.reputation} reputation`;
    }
    state.messageTime = 2;
    return true;
  }

  function useItem(state, itemId, profile) {
    ensureState(state);
    const item = findItem(itemId);
    const count = state.player.inventory.items[itemId] || 0;
    if (!item || item.kind !== 'consumable' || count <= 0) {
      state.message = 'That item is not in your inventory';
      state.messageTime = 2;
      return false;
    }
    state.player.inventory.items[itemId] = count - 1;
    if (state.player.inventory.items[itemId] <= 0) delete state.player.inventory.items[itemId];
    applyItemEffect(state, profile, item.effect);
    state.message = `Used ${item.name}`;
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
    const position = state.city && !state.onFoot ? state.city : state.player;
    const dx = navigation.x - position.x;
    const dz = navigation.z - position.z;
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
    const turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const strafe = (input.strafeRight ? 1 : 0) - (input.strafeLeft ? 1 : 0);
    if (turn) player.heading -= turn * 2.2 * step;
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
    if (player.sprinting) player.stamina = clamp(player.stamina - 18 * step, 0, player.maxStamina);
    else player.stamina = clamp(player.stamina + 10 * step, 0, player.maxStamina);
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
    if (city.insideStore) {
      if (state.onFoot) addPlayerMesh(data, state);
      return;
    }
    const viewDistance = root.CityEngine && Number.isFinite(root.CityEngine.VIEW_DISTANCE) ? root.CityEngine.VIEW_DISTANCE : 180;
    getStores(state).forEach((store) => {
      if (Math.hypot(store.x - city.x, store.z - city.z) > viewDistance) return;
      const color = store.type === 'market' ? [0.1, 0.8, 0.35] : [0.95, 0.55, 0.08];
      if (store.interior) {
        Geometry.addBox(data, [store.x, 1.5, store.z], [3.4, 3, 0.5], [0.18, 0.22, 0.28], M.BUILDING);
        Geometry.addBox(data, [store.x, 1.4, store.z - 0.3], [1.8, 2.6, 0.2], [0.06, 0.18, 0.28], M.GLASS);
        Geometry.addBox(data, [store.x, 3.4, store.z], [2.8, 0.8, 0.35], color, M.EMISSIVE);
      } else {
        Geometry.addBox(data, [store.x, 1.5, store.z], [2.4, 3, 2.4], color, M.BUILDING);
        Geometry.addBox(data, [store.x, 3.4, store.z], [0.35, 1.2, 0.35], color, M.EMISSIVE);
      }
    });
    if (state.navigation) {
      const navigation = state.navigation;
      const dx = navigation.x - city.x;
      const dz = navigation.z - city.z;
      const distance = Math.hypot(dx, dz);
      const lineLength = Math.min(distance, viewDistance);
      if (distance > 0 && lineLength > 0) {
        const directionX = dx / distance;
        const directionZ = dz / distance;
        const angle = Math.atan2(directionX, directionZ);
        const local = Geometry.emptyData();
        Geometry.addBox(local, [0, 0, 0], [0.45, 0.08, 3.2], [0.95, 0.75, 0.1], M.EMISSIVE);
        for (let travelled = 4; travelled <= lineLength; travelled += 8) {
          appendTransformed(data, local, [city.x + directionX * travelled, 0.12, city.z + directionZ * travelled], angle);
        }
      }
      if (distance <= viewDistance) {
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
    configureCity,
    getStores,
    getStoreItems,
    getItem: findItem,
    getWeapon,
    toggleVehicle,
    restore,
    getNearbyStore,
    getNearbyPedestrian,
    talkToPedestrian,
    buy,
    useItem,
    equip,
    reload,
    fire,
    setNavigation,
    getNavigationText,
    updateNavigation,
    updateState,
    addMesh
  };
});
