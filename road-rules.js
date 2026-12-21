(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.RoadRules = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DISTRICT_LIMITS = {
    'old-town': 30,
    downtown: 50,
    financial: 50,
    university: 30,
    residential: 30,
    shopping: 50,
    park: 30,
    industrial: 50,
    waterfront: 50,
    suburbs: 30,
    entertainment: 50,
    highway: 100
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function speedLimit(districtId, major = false) {
    const base = DISTRICT_LIMITS[districtId] || 50;
    if (districtId === 'highway') return major ? 120 : 100;
    return major ? Math.min(80, base + 20) : base;
  }

  function createState() {
    return {
      active: false,
      speedLimit: 50,
      speedKmh: 0,
      wrongSide: false,
      overspeed: false,
      axis: null,
      lateral: 0,
      wrongSideTime: 0,
      overspeedTime: 0,
      fineCooldown: 0
    };
  }

  function evaluate({ x, z, speed, heading, road, districtId, major }) {
    const limit = speedLimit(districtId, major);
    const speedKmh = Math.abs(Number.isFinite(speed) ? speed : 0) * 3.6;
    const result = {
      active: Boolean(road && road.onRoad),
      speedLimit: limit,
      speedKmh,
      wrongSide: false,
      overspeed: speedKmh > limit + 3,
      axis: null,
      lateral: 0
    };
    if (!result.active || road.roundabout) return result;
    const vertical = road.verticalDistance <= road.verticalHalf;
    const horizontal = road.horizontalDistance <= road.horizontalHalf;
    if (vertical && !horizontal) result.axis = 'z';
    else if (horizontal && !vertical) result.axis = 'x';
    else return result;
    const along = result.axis === 'z' ? Math.cos(heading) * speed : Math.sin(heading) * speed;
    if (Math.abs(along) < 0.5) return result;
    const direction = Math.sign(along);
    result.lateral = result.axis === 'z' ? (x - road.nearestX) * direction : (road.nearestZ - z) * direction;
    result.wrongSide = result.lateral < -0.8;
    return result;
  }

  function update(previous, evaluation, dt) {
    const prior = previous || createState();
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    const wrongSideTime = evaluation.wrongSide ? (Number.isFinite(prior.wrongSideTime) ? prior.wrongSideTime : 0) + step : 0;
    const overspeedTime = evaluation.overspeed ? (Number.isFinite(prior.overspeedTime) ? prior.overspeedTime : 0) + step : 0;
    const next = {
      ...prior,
      ...evaluation,
      wrongSideTime,
      overspeedTime,
      fineCooldown: Math.max(0, (Number.isFinite(prior.fineCooldown) ? prior.fineCooldown : 0) - step)
    };
    let fine = 0;
    let message = '';
    if (next.fineCooldown <= 0 && wrongSideTime >= 2) {
      fine = 25;
      message = 'Wrong-side driving — $25 fine';
    } else if (next.fineCooldown <= 0 && overspeedTime >= 3) {
      fine = 40;
      message = 'Speeding — $40 fine';
    }
    if (fine) {
      next.fineCooldown = 8;
      next.wrongSideTime = 0;
      next.overspeedTime = 0;
    }
    return { state: next, fine, message };
  }

  function statusText(rules) {
    if (!rules || !rules.active) return 'Off road';
    return `${rules.wrongSide ? 'Wrong side' : 'Right side'} · ${rules.speedLimit} km/h`;
  }

  return { DISTRICT_LIMITS, speedLimit, createState, evaluate, update, statusText };
});
