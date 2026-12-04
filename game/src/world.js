// The star system: a seeded scatter of planets, refuel stations and drifting
// asteroids across the Drift, plus the survey state and the discovery log.
// Nothing here moves the ship; it only describes what is out there to find.

import { ASTEROID, PLANET_COUNT, PLANET_KINDS, WORLD } from './config.js';

/** How far apart two planets must sit, so their scan ranges never overlap. */
const PLANET_SPACING = 620;
/** Margin from the world edge where no planet is placed. */
const EDGE_MARGIN = 320;

/** A planet's survey value, with a little seeded wobble so no two runs pay alike. */
function planetData(kind, random) {
  return Math.round((kind.data + (random() - 0.5) * 60) / 10) * 10;
}

function scatterPlanets(random) {
  const planets = [];
  const kinds = [...PLANET_KINDS];
  for (let index = 0; index < PLANET_COUNT; index += 1) {
    const kind = kinds[index % kinds.length];
    let x = 0;
    let y = 0;
    let placed = false;
    for (let tries = 0; tries < 200 && !placed; tries += 1) {
      x = EDGE_MARGIN + random() * (WORLD.width - EDGE_MARGIN * 2);
      y = EDGE_MARGIN + random() * (WORLD.height - EDGE_MARGIN * 2);
      placed = planets.every((other) => {
        const dx = other.x - x;
        const dy = other.y - y;
        return dx * dx + dy * dy > PLANET_SPACING * PLANET_SPACING;
      });
    }
    planets.push({
      id: index,
      kind: kind.key,
      name: kind.name,
      color: kind.color,
      ring: kind.ring,
      resource: kind.resource,
      data: planetData(kind, random),
      radius: 36 + random() * 26,
      x,
      y,
      surveyed: false,
      // A slow spin so each planet reads as a place, not a flat disc.
      spin: random() * Math.PI * 2,
      spinSpeed: (random() - 0.5) * 0.12,
    });
  }
  return planets;
}

function scatterStations(random, planets) {
  const stations = [];
  for (let index = 0; index < 2; index += 1) {
    let x = 0;
    let y = 0;
    let placed = false;
    for (let tries = 0; tries < 200 && !placed; tries += 1) {
      x = 260 + random() * (WORLD.width - 520);
      y = 260 + random() * (WORLD.height - 520);
      placed = planets.every((planet) => {
        const dx = planet.x - x;
        const dy = planet.y - y;
        return dx * dx + dy * dy > 520 * 520;
      });
    }
    stations.push({ id: index, name: index === 0 ? 'Relay Kestrel' : 'Relay Osprey', x, y });
  }
  return stations;
}

function scatterAsteroids(random, planets) {
  const rocks = [];
  for (let index = 0; index < ASTEROID.count; index += 1) {
    const angle = random() * Math.PI * 2;
    rocks.push({
      x: 120 + random() * (WORLD.width - 240),
      y: 120 + random() * (WORLD.height - 240),
      radius: ASTEROID.minRadius + random() * (ASTEROID.maxRadius - ASTEROID.minRadius),
      vx: Math.cos(angle) * random() * ASTEROID.maxDrift,
      vy: Math.sin(angle) * random() * ASTEROID.maxDrift,
      spin: random() * Math.PI * 2,
      spinSpeed: (random() - 0.5) * 0.6,
      // Keep rocks clear of planets so a survey is never ambushed at spawn.
      clear: planets.every((planet) => {
        const dx = planet.x - (120 + random() * (WORLD.width - 240));
        const dy = planet.y - (120 + random() * (WORLD.height - 240));
        return dx * dx + dy * dy > 260 * 260;
      }),
    });
  }
  return rocks.filter((rock) => rock.clear);
}

function scatterStars(random, count, layer) {
  const stars = [];
  for (let index = 0; index < count; index += 1) {
    stars.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      size: 0.6 + random() * (layer === 0 ? 1.1 : 1.9),
      twinkle: random() * Math.PI * 2,
      layer,
    });
  }
  return stars;
}

export function createWorld(random) {
  const planets = scatterPlanets(random);
  const stations = scatterStations(random, planets);
  const asteroids = scatterAsteroids(random, planets);
  const stars = [...scatterStars(random, 320, 0), ...scatterStars(random, 180, 1)];
  const state = {
    planets,
    stations,
    asteroids,
    stars,
    nebulaRandom: random,
    timeLeft: 0,
    elapsed: 0,
    data: 0,
    credits: 0,
    surveyedCount: 0,
    log: [],
    over: false,
    complete: false,
  };

  function stampLog(text) {
    const minutes = Math.floor(state.elapsed / 60);
    const seconds = Math.floor(state.elapsed % 60);
    const stamp = `T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    state.log.push({ stamp, text });
    if (state.log.length > 40) state.log.shift();
  }

  function reset(missionSeconds) {
    for (const planet of planets) planet.surveyed = false;
    state.timeLeft = missionSeconds;
    state.elapsed = 0;
    state.data = 0;
    state.credits = 0;
    state.surveyedCount = 0;
    state.log = [];
    state.over = false;
    state.complete = false;
    stampLog('Survey launch: 9 worlds on the chart, fuel full, clock running.');
  }

  return { state, reset, stampLog };
}
