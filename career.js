(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.CareerData = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const LOCATION_NAMES = [
    'Abandoned Foundry', 'Coastal Viewpoint', 'Mountain Pass', 'Secret Garage', 'Sunset Pier',
    'Industrial Rooftops', 'Hidden Canyon', 'Old Airfield', 'Forest Overlook', 'Dockyard Maze',
    'Desert Road', 'City Tunnel', 'River Bend', 'Hilltop Sign', 'Abandoned Station',
    'Cliffside Road', 'Warehouse District', 'Palm Grove', 'Railway Junction', 'Lake View',
    'Old Quarry', 'Neon Alley', 'Mountain Tunnel', 'Coastal Tunnel', 'Summit Lookout'
  ];
  const CAREER_LOCATIONS = LOCATION_NAMES.map((name, index) => ({
    id: `location-${index + 1}`,
    name,
    progress: (index + 1) * 500,
    reward: 100 + index * 25,
    xp: 50 + index * 10
  }));
  const ACHIEVEMENTS = [
    { id: 'first-drive', name: 'First Drive', description: 'Drive 100 metres', reward: 100, check: (profile) => profile.distance >= 100 },
    { id: 'first-victory', name: 'First Victory', description: 'Win a race', reward: 250, check: (profile) => profile.wins >= 1 },
    { id: 'drag-king', name: 'Drag King', description: 'Win 3 drag races', reward: 500, check: (profile) => profile.dragWins >= 3 },
    { id: 'explorer', name: 'Explorer', description: 'Discover 25 locations', reward: 1000, check: (profile) => profile.discovered.length >= 25 },
    { id: 'car-collector', name: 'Car Collector', description: 'Own 10 vehicles', reward: 750, check: (profile) => profile.ownedVehicles.length >= 10 },
    { id: 'speed-demon', name: 'Speed Demon', description: 'Reach 500 km/h', reward: 600, check: (profile) => profile.bestSpeed >= 139 },
    { id: 'career-professional', name: 'Career Professional', description: 'Reach level 20', reward: 1000, check: (profile) => profile.level >= 20 },
    { id: 'perfectionist', name: 'Perfectionist', description: 'Finish a race without collisions', reward: 400, check: (profile) => profile.cleanRaces >= 1 },
    { id: 'legend', name: 'Legend', description: 'Reach level 50', reward: 2500, check: (profile) => profile.level >= 50 }
  ];
  const DAILY_CHALLENGES = [
    { id: 'daily-distance', name: 'Daily Distance', stat: 'distance', target: 1000, reward: 200 },
    { id: 'daily-races', name: 'Daily Races', stat: 'races', target: 3, reward: 300 },
    { id: 'daily-clean', name: 'Clean Drive', stat: 'cleanRaces', target: 1, reward: 250 },
    { id: 'daily-discovery', name: 'Discovery', stat: 'discovered', target: 1, reward: 200 }
  ];
  const WEEKLY_CHALLENGES = [
    { id: 'weekly-xp', name: 'Weekly XP', stat: 'xp', target: 5000, reward: 1000 },
    { id: 'weekly-time-trials', name: 'Time Trials', stat: 'timeTrials', target: 5, reward: 800 },
    { id: 'weekly-drag', name: 'Drag Wins', stat: 'dragWins', target: 1, reward: 600 },
    { id: 'weekly-collection', name: 'New Vehicle', stat: 'ownedVehicles', target: 1, reward: 500 }
  ];
  const CLASS_RANK = { 'hot-hatch': 1, jdm: 2, muscle: 3, supercar: 4, luxury: 5, suv: 6, hypercar: 7, jet: 8 };

  function createCareerProfile() {
    return {
      distance: 0,
      drivingTime: 0,
      races: 0,
      wins: 0,
      dragWins: 0,
      timeTrials: 0,
      cleanRaces: 0,
      bestSpeed: 0,
      bestDragTime: null,
      bestLapTime: null,
      discovered: [],
      favouriteCar: 'comet',
      highestClass: 'supercar',
      achievements: [],
      reputation: 0,
      damage: {},
      dailyDate: '',
      weeklyDate: '',
      dailyBaselines: {},
      weeklyBaselines: {},
      challengeClaims: []
    };
  }

  function updateLevel(profile) {
    profile.level = 1 + Math.floor(profile.xp / 1000);
  }

  function recordDrive(profile, state, dt) {
    profile.distance += Math.abs(state.speed) * dt;
    profile.drivingTime += dt;
    profile.bestSpeed = Math.max(profile.bestSpeed, state.speed);
    profile.damage[state.carId] = state.damage;
    profile.favouriteCar = state.carId;
    const carClass = state.carClass || 'supercar';
    if ((CLASS_RANK[carClass] || 0) > (CLASS_RANK[profile.highestClass] || 0)) {
      profile.highestClass = carClass;
    }
  }

  function recordRaceResult(profile, state) {
    const completed = state.finished && state.message !== 'Time up!';
    profile.races += 1;
    if (completed) profile.wins += 1;
    if (state.mode === 'drag-race') {
      if (completed) profile.dragWins += 1;
      const time = 30 - state.timeLeft;
      profile.bestDragTime = profile.bestDragTime === null ? time : Math.min(profile.bestDragTime, time);
    }
    if (state.mode === 'time-trial') {
      profile.timeTrials += 1;
      const time = 60 - state.timeLeft;
      profile.bestLapTime = profile.bestLapTime === null ? time : Math.min(profile.bestLapTime, time);
    }
    if (completed && state.damage === 0) profile.cleanRaces += 1;
    profile.favouriteCar = state.carId;
  }

  function discoverLocation(profile, id) {
    const location = CAREER_LOCATIONS.find((entry) => entry.id === id);
    if (!location || profile.discovered.includes(id)) return null;
    profile.discovered.push(id);
    profile.money += location.reward;
    profile.xp += location.xp;
    profile.reputation += location.xp;
    updateLevel(profile);
    return location;
  }

  function discoverLocations(profile, progress) {
    const found = [];
    CAREER_LOCATIONS.forEach((location) => {
      if (progress >= location.progress) {
        const discovered = discoverLocation(profile, location.id);
        if (discovered) found.push(discovered);
      }
    });
    return found;
  }

  function checkAchievements(profile) {
    const unlocked = [];
    ACHIEVEMENTS.forEach((achievement) => {
      if (!profile.achievements.includes(achievement.id) && achievement.check(profile)) {
        profile.achievements.push(achievement.id);
        profile.money += achievement.reward;
        profile.xp += achievement.reward;
        profile.reputation += achievement.reward;
        unlocked.push(achievement);
      }
    });
    updateLevel(profile);
    return unlocked;
  }

  function currentStats(profile) {
    return {
      distance: profile.distance,
      xp: profile.xp,
      races: profile.races,
      wins: profile.wins,
      dragWins: profile.dragWins,
      timeTrials: profile.timeTrials,
      cleanRaces: profile.cleanRaces,
      discovered: profile.discovered.length,
      ownedVehicles: profile.ownedVehicles.length
    };
  }

  function getDateKeys(date) {
    const dayKey = date.toISOString().slice(0, 10);
    const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
    const weekKey = `${date.getUTCFullYear()}-W${Math.floor((date.getTime() - yearStart) / 604800000)}`;
    return { dayKey, weekKey };
  }

  function getChallengeRotation(date) {
    const dayIndex = Math.floor(date.getTime() / 86400000);
    return {
      daily: [DAILY_CHALLENGES[dayIndex % DAILY_CHALLENGES.length], DAILY_CHALLENGES[(dayIndex + 1) % DAILY_CHALLENGES.length]],
      weekly: [WEEKLY_CHALLENGES[dayIndex % WEEKLY_CHALLENGES.length], WEEKLY_CHALLENGES[(dayIndex + 1) % WEEKLY_CHALLENGES.length]]
    };
  }

  function ensureChallengeState(profile, date) {
    const { dayKey, weekKey } = getDateKeys(date);
    if (profile.dailyDate !== dayKey) {
      profile.dailyDate = dayKey;
      profile.dailyBaselines = currentStats(profile);
    }
    if (profile.weeklyDate !== weekKey) {
      profile.weeklyDate = weekKey;
      profile.weeklyBaselines = currentStats(profile);
    }
    return getChallengeRotation(date);
  }

  function getChallengeProgress(profile, date) {
    const rotation = ensureChallengeState(profile, date);
    const { dayKey, weekKey } = getDateKeys(date);
    const stats = currentStats(profile);
    const map = (items, baselines, dateKey) => items.map((item) => {
      const current = Math.max(0, (stats[item.stat] || 0) - (baselines[item.stat] || 0));
      const key = `${dateKey}:${item.id}`;
      return { ...item, current, complete: current >= item.target, claimed: profile.challengeClaims.includes(key), key };
    });
    return {
      daily: map(rotation.daily, profile.dailyBaselines, dayKey),
      weekly: map(rotation.weekly, profile.weeklyBaselines, weekKey)
    };
  }

  function claimChallenge(profile, id, date) {
    const groups = getChallengeProgress(profile, date);
    const item = [...groups.daily, ...groups.weekly].find((challenge) => challenge.id === id);
    if (!item || item.claimed || !item.complete) return false;
    profile.challengeClaims.push(item.key);
    profile.money += item.reward;
    profile.xp += item.reward;
    profile.reputation += item.reward;
    updateLevel(profile);
    return true;
  }

  function repairVehicle(profile, carId, currentDamage) {
    const savedDamage = profile.damage[carId] || 0;
    const damage = Math.max(savedDamage, Number.isFinite(currentDamage) ? currentDamage : 0);
    profile.damage[carId] = damage;
    const cost = Math.ceil(damage * 10);
    if (damage <= 0) return { success: false, cost: 0 };
    if (profile.money < cost) return { success: false, cost };
    profile.money -= cost;
    profile.damage[carId] = 0;
    return { success: true, cost };
  }

  function getDriverStats(profile) {
    return {
      level: profile.level,
      xp: profile.xp,
      money: profile.money,
      points: profile.points,
      carsOwned: profile.ownedVehicles.length,
      distance: Math.round(profile.distance),
      drivingTime: Math.round(profile.drivingTime),
      races: profile.races,
      wins: profile.wins,
      dragWins: profile.dragWins,
      bestDragTime: profile.bestDragTime,
      bestLapTime: profile.bestLapTime,
      locations: profile.discovered.length,
      discoveryPercentage: Math.round((profile.discovered.length / CAREER_LOCATIONS.length) * 100),
      favouriteCar: profile.favouriteCar,
      highestClass: profile.highestClass,
      achievementPercentage: Math.round((profile.achievements.length / ACHIEVEMENTS.length) * 100),
      reputation: profile.reputation
    };
  }

  return {
    CAREER_LOCATIONS,
    ACHIEVEMENTS,
    DAILY_CHALLENGES,
    WEEKLY_CHALLENGES,
    createCareerProfile,
    updateLevel,
    recordDrive,
    recordRaceResult,
    discoverLocation,
    discoverLocations,
    checkAchievements,
    getChallengeRotation,
    ensureChallengeState,
    getChallengeProgress,
    claimChallenge,
    repairVehicle,
    getDriverStats
  };
});
