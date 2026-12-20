(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Activities = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const BASE_ACTIVITIES = [
    {
      id: 'street-race', name: 'Street Race', type: 'race', x: 10000, z: 10000, reward: 500, xp: 200, time: 90, target: 5,
      description: 'Pass five ordered city checkpoints.',
      route: [[10000, 10000], [10100, 10000], [10100, 10100], [10000, 10100], [10000, 10000]]
    },
    {
      id: 'highway-race', name: 'Highway Race', type: 'race', x: 90000, z: 90000, reward: 700, xp: 250, time: 75, target: 2500,
      description: 'Maintain speed and cover 2,500 metres on the highway.',
      route: []
    },
    {
      id: 'drift-competition', name: 'Drift Competition', type: 'drift', x: 50000, z: 50000, reward: 600, xp: 220, time: 60, target: 150,
      description: 'Build 150 drift points with controlled slides.',
      route: []
    },
    {
      id: 'police-pursuit', name: 'Police Pursuit', type: 'pursuit', x: 75000, z: 25000, reward: 800, xp: 300, time: 45, target: 30,
      description: 'Stay clear of police for 30 seconds.',
      route: []
    },
    {
      id: 'delivery-mission', name: 'Delivery Mission', type: 'delivery', x: 20000, z: 20000, reward: 450, xp: 150, time: 120, target: 2,
      description: 'Collect the parcel, then deliver it to the marked address.',
      route: [[20000, 20000], [20100, 20100]]
    },
    {
      id: 'taxi-mission', name: 'Taxi Mission', type: 'taxi', x: 30000, z: 20000, reward: 400, xp: 140, time: 120, target: 2,
      description: 'Pick up a passenger and reach the destination before time expires.',
      route: [[30000, 20000], [30100, 20100]]
    },
    {
      id: 'driving-school', name: 'Driving School', type: 'training', x: 10000, z: 30000, reward: 300, xp: 120, time: 120, target: 4,
      description: 'Complete acceleration, braking, steering, and controlled drift tasks.',
      route: []
    },
    {
      id: 'collection-challenge', name: 'Collection Challenge', type: 'collection', x: 40000, z: 10000, reward: 900, xp: 350, time: 0, target: 5,
      description: 'Own five vehicles to complete the collection challenge.',
      route: []
    }
  ];
  const ACTIVITY_WORLD_SCALE = 100;
  const ACTIVITIES = BASE_ACTIVITIES.map((activity) => ({
    ...activity,
    x: activity.x * ACTIVITY_WORLD_SCALE,
    z: activity.z * ACTIVITY_WORLD_SCALE,
    route: activity.route.map(([x, z]) => [x * ACTIVITY_WORLD_SCALE, z * ACTIVITY_WORLD_SCALE])
  }));

  function getActivity(id) {
    return ACTIVITIES.find((activity) => activity.id === id) || null;
  }

  function createActivityState(id) {
    const activity = getActivity(id);
    if (!activity) return null;
    return {
      id,
      status: 'active',
      stage: 0,
      progress: 0,
      target: activity.target,
      timeLeft: activity.time,
      tasks: {},
      rewardBonus: 0,
      message: activity.description,
      rewardClaimed: false
    };
  }

  function startActivity(state, id) {
    const activity = createActivityState(id);
    if (!activity || !state.city) return null;
    state.activity = activity;
    state.mode = 'free-roam';
    state.message = getActivity(id).description;
    state.messageTime = 4;
    return activity;
  }

  function getNearbyActivities(x, z, radius = 100) {
    return ACTIVITIES.filter((activity) => Math.hypot(activity.x - x, activity.z - z) <= radius);
  }

  function finish(state, logic, profile, failed = false) {
    const activity = state.activity;
    const definition = getActivity(activity.id);
    if (!definition || activity.status !== 'active') return null;
    activity.status = failed ? 'failed' : 'complete';
    activity.message = failed ? `${definition.name} failed. Restart from the activity menu.` : `${definition.name} complete!`;
    if (failed) return { failed: true, reward: 0, xp: 0 };
    const reward = definition.reward + (activity.rewardBonus || 0);
    const xp = definition.xp;
    if (logic && profile) {
      logic.claimReward(profile, reward);
      profile.xp += xp;
      logic.updateLevel(profile);
    }
    activity.rewardClaimed = true;
    activity.message += ` +$${reward} +${xp} XP`;
    return { failed: false, reward, xp };
  }

  function distanceTo(x, z, point) {
    return Math.hypot(point[0] - x, point[1] - z);
  }

  function updateActivity(state, dt, logic, profile) {
    const activity = state.activity;
    if (!activity || activity.status !== 'active' || !state.city) return activity;
    const definition = getActivity(activity.id);
    if (!definition) return activity;
    const step = Math.max(0, Math.min(dt, 0.05));
    if (definition.time > 0) {
      activity.timeLeft = Math.max(0, activity.timeLeft - step);
      if (activity.timeLeft <= 0) {
        finish(state, logic, profile, true);
        return activity;
      }
    }
    const city = state.city;
    if (definition.id === 'street-race') {
      const point = definition.route[activity.stage];
      if (point && distanceTo(city.x, city.z, point) < 15 && Math.abs(state.speed) > 2) {
        activity.stage += 1;
        activity.progress = activity.stage;
        if (activity.stage >= definition.target) finish(state, logic, profile);
        else activity.message = `Checkpoint ${activity.stage}/${definition.target}`;
      }
    } else if (definition.id === 'highway-race') {
      if (Math.abs(state.speed) >= 35) activity.progress += Math.abs(state.speed) * step;
      activity.message = `${Math.floor(activity.progress)}/${definition.target} m · keep speed above 126 km/h`;
      if (activity.progress >= definition.target) finish(state, logic, profile);
    } else if (definition.id === 'drift-competition') {
      activity.progress = Math.max(activity.progress, state.driftScore || 0);
      activity.message = `${Math.floor(activity.progress)}/${definition.target} drift points`;
      if (activity.progress >= definition.target) finish(state, logic, profile);
    } else if (definition.id === 'police-pursuit') {
      const officers = Array.isArray(city.police) ? city.police : [];
      const nearest = officers.reduce((minimum, officer) => Math.min(minimum, Math.hypot(officer.x - city.x, officer.z - city.z)), Infinity);
      const safeDistance = officers.length ? nearest : 0;
      if (safeDistance > 12) activity.progress += step;
      else activity.timeLeft = Math.max(0, activity.timeLeft - step);
      activity.message = safeDistance > 12 ? `Evasion ${activity.progress.toFixed(1)}/${definition.target}s` : 'Police too close — break away!';
      if (activity.progress >= definition.target) finish(state, logic, profile);
    } else if (definition.id === 'delivery-mission' || definition.id === 'taxi-mission') {
      const point = definition.route[activity.stage];
      if (point && distanceTo(city.x, city.z, point) < 15 && Math.abs(state.speed) < 12) {
        activity.stage += 1;
        activity.progress = activity.stage;
        if (activity.stage >= definition.target) {
          const bonus = definition.id === 'taxi-mission' ? Math.round(activity.timeLeft / 10) : 0;
          activity.rewardBonus = bonus;
          finish(state, logic, profile);
        } else activity.message = definition.id === 'taxi-mission' ? 'Passenger aboard — drive to the destination' : 'Parcel collected — deliver to the address';
      } else activity.message = activity.stage === 0 ? definition.description : 'Reach the destination slowly and safely';
    } else if (definition.id === 'driving-school') {
      if (Math.abs(state.speed) > 10) activity.tasks.accelerate = true;
      if (state.brakeLights) activity.tasks.brake = true;
      if (Math.abs(state.steeringAngle || 0) > 0.12) activity.tasks.steer = true;
      if (state.drifting) activity.tasks.drift = true;
      activity.progress = Object.keys(activity.tasks).filter((key) => activity.tasks[key]).length;
      activity.message = `Training tasks: ${activity.progress}/${definition.target}`;
      if (activity.progress >= definition.target) finish(state, logic, profile);
    } else if (definition.id === 'collection-challenge') {
      activity.progress = profile && Array.isArray(profile.ownedVehicles) ? profile.ownedVehicles.length : 0;
      activity.message = `Vehicles owned: ${activity.progress}/${definition.target}`;
      if (activity.progress >= definition.target) finish(state, logic, profile);
    }
    return activity;
  }

  return { ACTIVITIES, getActivity, createActivityState, startActivity, getNearbyActivities, updateActivity, finish };
});
