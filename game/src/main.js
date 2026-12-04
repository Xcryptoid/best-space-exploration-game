// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, mission over and survey complete.
//
// ?seed=N fixes the star system. ?shot=cover|scan|route|complete (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.

import { BEST_KEY, MISSION_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createShip } from './ship.js';
import { createScanner, SCAN_LOCKING } from './scan.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const minimap = document.getElementById('minimap');
const status = document.getElementById('status');

const hud = {
  fuelBar: document.getElementById('fuel-bar'),
  fuelText: document.getElementById('fuel-text'),
  hullBar: document.getElementById('hull-bar'),
  hullText: document.getElementById('hull-text'),
  dataText: document.getElementById('data-text'),
  creditsText: document.getElementById('credits-text'),
  timeText: document.getElementById('time-text'),
  surveyText: document.getElementById('survey-text'),
  scanText: document.getElementById('scan-text'),
  logList: document.getElementById('log-list'),
};

const world = createWorld(createRandom(seed));
const shipApi = createShip();
const scannerApi = createScanner();
const audio = createAudio();
const renderer = createRenderer(canvas, hud, minimap);

// A click on the map targets a planet under the cursor, or drops a waypoint.
let waypoint = null;
let target = null;

function handleClick(clientX, clientY) {
  const point = renderer.screenToWorld(clientX, clientY, shipApi.ship);
  if (!point) return;
  let nearest = null;
  let nearestDist = 90;
  for (const planet of world.state.planets) {
    const dist = Math.hypot(planet.x - point.x, planet.y - point.y);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = planet;
    }
  }
  if (nearest) {
    target = nearest;
    waypoint = null;
    status.textContent = `Target set: ${nearest.name}, ${nearest.surveyed ? 'already surveyed' : 'unsurveyed'}.`;
  } else {
    waypoint = { x: point.x, y: point.y };
    target = null;
    status.textContent = 'Waypoint set.';
  }
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best total then lasts this visit only.
  }
}

function runShot(name) {
  const game = { world, shipApi, scannerApi, waypoint, target };
  const scene = stageShot(name, game);
  waypoint = game.waypoint;
  target = game.target;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, shipApi.ship, scannerApi.scanner, scene.screen, waypoint, target, 0, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, handleClick);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastTick = 0;
  let warnedLowFuel = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset(MISSION_SECONDS);
    shipApi.reset();
    scannerApi.reset();
    waypoint = null;
    target = null;
    warnedLowFuel = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Surveying the Vela Drift. Fly to a planet and hold Space to scan.');
  }

  function endGame(complete) {
    screen = complete ? SCREEN_COMPLETE : SCREEN_OVER;
    if (world.state.data > best) {
      best = world.state.data;
      saveBest(best);
    }
    announce(complete
      ? `Survey complete. All nine worlds charted. Data ${world.state.data}.`
      : `Mission over. Surveyed ${world.state.surveyedCount} of 9 worlds. Data ${world.state.data}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_COMPLETE)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Surveying.');
    }
  }

  function step(time) {
    const ship = shipApi.ship;
    const thrust = input.thrustVector();
    shipApi.thrustShip(STEP, thrust.x, thrust.y);
    shipApi.driftShip(STEP);
    for (const rock of world.state.asteroids) {
      rock.x += rock.vx * STEP;
      rock.y += rock.vy * STEP;
      rock.spin += rock.spinSpeed * STEP;
      if (rock.x < 0 || rock.x > 4600) rock.vx *= -1;
      if (rock.y < 0 || rock.y > 3200) rock.vy *= -1;
    }
    for (const planet of world.state.planets) planet.spin += planet.spinSpeed * STEP;
    if (input.docking()) shipApi.dockAtStation(STEP, world.state.stations);
    const event = scannerApi.updateScanner(STEP, ship, world, input.scanning(), (planet) => {
      world.stampLog(`Surveyed ${planet.name} (${planet.kind}): +${planet.data} data, found ${planet.resource}.`);
      audio.surveyChime();
      announce(`Surveyed ${planet.name}. ${world.state.surveyedCount} of 9 worlds charted.`);
    });
    if (scannerApi.scanner.state === SCAN_LOCKING && time - lastTick > 0.4) {
      lastTick = time;
      audio.scanTick();
    }
    for (const rock of world.state.asteroids) {
      if (shipApi.hitAsteroid(rock)) {
        audio.thud();
        world.stampLog(`Hull hit by an asteroid — ${Math.round(ship.hull)}% hull left.`);
        announce(`Asteroid hit. Hull ${Math.round(ship.hull)}%.`);
      }
    }
    if (ship.fuel < 20 && !warnedLowFuel) {
      warnedLowFuel = true;
      audio.warningBeep();
      world.stampLog('Fuel low — dock at a relay station (hold E) to refuel.');
    }
    if (ship.fuel > 30) warnedLowFuel = false;
    world.state.elapsed += STEP;
    world.state.timeLeft -= STEP;
    if (ship.hull <= 0) endGame(false);
    else if (world.state.complete) endGame(true);
    else if (world.state.timeLeft <= 0) endGame(false);
    return event;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const time = now / 1000;
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        if (screen === SCREEN_PLAY) step(time);
        else {
          shipApi.driftShip(STEP);
          for (const planet of world.state.planets) planet.spin += planet.spinSpeed * STEP;
        }
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, shipApi.ship, scannerApi.scanner, screen, waypoint, target, time, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  world.reset(MISSION_SECONDS);
  announce('Vela Drift. Press Space or click to start the survey.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
