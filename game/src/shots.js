// The screenshot scenes behind ?shot=cover|scan|route|complete. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (thrust toward the nearest unsurveyed planet,
// hold scan lock in range, refuel at a relay when the tank runs low), so the
// frame is what a short game really looks like and the same seed always gives
// the same frame.

import { MISSION_SECONDS, STEP } from './config.js';
import { SCAN_LOCKING } from './scan.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 34;
const ROUTE_SECONDS = 18;
const COMPLETE_SECONDS = 600;

/**
 * A unit thrust vector toward the autopilot's current goal: the nearest
 * unsurveyed planet, or a relay station when fuel is low. Slows near the
 * target so the ship settles into scan range instead of overshooting.
 */
function autopilotThrust(ship, world) {
  const state = world.state;
  let goal = null;
  if (ship.fuel < 30) {
    let bestDist = Infinity;
    for (const station of state.stations) {
      const dist = Math.hypot(station.x - ship.x, station.y - ship.y);
      if (dist < bestDist) { bestDist = dist; goal = station; }
    }
  } else {
    let bestDist = Infinity;
    for (const planet of state.planets) {
      if (planet.surveyed) continue;
      const dist = Math.hypot(planet.x - ship.x, planet.y - ship.y);
      if (dist < bestDist) { bestDist = dist; goal = planet; }
    }
  }
  if (!goal) return { x: 0, y: 0 };
  const dx = goal.x - ship.x;
  const dy = goal.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 60) return { x: 0, y: 0 };
  // Brake when closing fast: thrust against the velocity, not just toward goal.
  const speed = Math.hypot(ship.vx, ship.vy);
  const closing = (ship.vx * dx + ship.vy * dy) / (dist || 1);
  if (dist < 320 && closing > 120) {
    return { x: -ship.vx / (speed || 1), y: -ship.vy / (speed || 1) };
  }
  return { x: dx / dist, y: dy / dist };
}

/**
 * Run one fixed step of a staged game: steer, scan, dock, drift, and let the
 * clock run. Returns an event string when the mission ends.
 */
export function stageStep(shipApi, scannerApi, world, step, holdingScan, holdingDock) {
  const ship = shipApi.ship;
  const thrust = autopilotThrust(ship, world);
  shipApi.thrustShip(step, thrust.x, thrust.y);
  shipApi.driftShip(step);
  for (const rock of world.state.asteroids) {
    rock.x += rock.vx * step;
    rock.y += rock.vy * step;
    rock.spin += rock.spinSpeed * step;
    if (rock.x < 0 || rock.x > 4600) rock.vx *= -1;
    if (rock.y < 0 || rock.y > 3200) rock.vy *= -1;
  }
  for (const planet of world.state.planets) planet.spin += planet.spinSpeed * step;
  if (holdingDock) shipApi.dockAtStation(step, world.state.stations);
  const surveyed = scannerApi.updateScanner(step, ship, world, holdingScan, (planet) => {
    world.stampLog(`Surveyed ${planet.name} (${planet.kind}): +${planet.data} data, found ${planet.resource}.`);
  });
  for (const rock of world.state.asteroids) shipApi.hitAsteroid(rock);
  world.state.elapsed += step;
  world.state.timeLeft -= step;
  if (ship.hull <= 0) return 'lost';
  if (world.state.complete) return 'complete';
  if (world.state.timeLeft <= 0) return 'time';
  return surveyed;
}

/**
 * Set the game to the named scene and return the screen to draw over it and
 * the best score to show. Unknown names stage the title scene.
 */
export function stageShot(name, game) {
  const { world, shipApi, scannerApi } = game;
  world.reset(MISSION_SECONDS);
  shipApi.reset();
  scannerApi.reset();
  game.waypoint = null;
  game.target = null;

  if (name === 'scan') {
    // Stage until a scan lock is genuinely mid-progress on the fourth world or
    // later, so the frame always shows the ring, the percentage and a log with
    // entries — a fixed second count lands between scans too often.
    for (let index = 0; index < 90 / STEP; index += 1) {
      stageStep(shipApi, scannerApi, world, STEP, true, true);
      if (world.state.complete) break;
      if (world.state.surveyedCount >= 3 && scannerApi.scanner.state === SCAN_LOCKING && scannerApi.scanner.progress >= 0.4) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.data };
  }
  if (name === 'cover' || name === 'route') {
    const seconds = name === 'cover' ? COVER_SECONDS : ROUTE_SECONDS;
    for (let index = 0; index < seconds / STEP; index += 1) {
      stageStep(shipApi, scannerApi, world, STEP, true, true);
      if (world.state.complete) break;
    }
    // The route scene reads better with a target: the dashed nav line and the
    // distance readout show the pilot is flying somewhere on purpose.
    if (name === 'route') {
      let nearest = null;
      let nearestDist = Infinity;
      for (const planet of world.state.planets) {
        if (planet.surveyed) continue;
        const dist = Math.hypot(planet.x - shipApi.ship.x, planet.y - shipApi.ship.y);
        if (dist < nearestDist) { nearestDist = dist; nearest = planet; }
      }
      game.target = nearest;
    }
    return { screen: SCREEN_PLAY, best: world.state.data };
  }
  if (name === 'complete') {
    for (let index = 0; index < COMPLETE_SECONDS / STEP; index += 1) {
      const event = stageStep(shipApi, scannerApi, world, STEP, true, true);
      if (event === 'complete' || event === 'lost' || event === 'time') break;
    }
    const over = world.state.complete;
    return { screen: over ? SCREEN_COMPLETE : SCREEN_OVER, best: world.state.data };
  }
  // Title scene: a few seconds of drift so the backdrop is alive.
  for (let index = 0; index < 5 / STEP; index += 1) {
    shipApi.driftShip(STEP);
    for (const planet of world.state.planets) planet.spin += planet.spinSpeed * STEP;
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
