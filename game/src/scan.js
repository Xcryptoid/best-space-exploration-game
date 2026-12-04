// Surveying: hold a scan lock on a planet and the survey completes, pays out
// data and credits, and lands in the discovery log. A lock needs the ship
// close and steady; drift out of range and the progress slips away.

import { SCAN } from './config.js';

export const SCAN_NONE = 0;
export const SCAN_LOCKING = 1;
export const SCAN_DONE = 2;

export function createScanner() {
  const scanner = {
    planet: null,
    progress: 0,
    state: SCAN_NONE,
  };

  function nearestUnsurveyed(ship, planets) {
    let best = null;
    let bestDist = Infinity;
    for (const planet of planets) {
      if (planet.surveyed) continue;
      const dx = planet.x - ship.x;
      const dy = planet.y - ship.y;
      const dist = Math.hypot(dx, dy) - planet.radius;
      if (dist < bestDist) {
        bestDist = dist;
        best = planet;
      }
    }
    return { planet: best, gap: bestDist };
  }

  /**
   * Advance the scan for one step. `holding` is true while the pilot holds the
   * scan key. Returns an event name when something worth announcing happens.
   */
  function updateScanner(step, ship, world, holding, onSurveyed) {
    const { planet, gap } = nearestUnsurveyed(ship, world.state.planets);
    if (!planet || gap > SCAN.range) {
      if (scanner.progress > 0) scanner.progress = Math.max(0, scanner.progress - step * 0.5);
      scanner.planet = null;
      scanner.state = SCAN_NONE;
      return null;
    }
    scanner.planet = planet;
    if (!holding) {
      scanner.state = SCAN_NONE;
      return null;
    }
    scanner.state = SCAN_LOCKING;
    scanner.progress += step / SCAN.seconds;
    if (scanner.progress >= 1) {
      planet.surveyed = true;
      world.state.data += planet.data;
      world.state.credits += planet.data;
      world.state.surveyedCount += 1;
      scanner.progress = 0;
      scanner.state = SCAN_DONE;
      scanner.planet = null;
      if (world.state.surveyedCount >= world.state.planets.length) world.state.complete = true;
      onSurveyed(planet);
      return 'surveyed';
    }
    return null;
  }

  function reset() {
    scanner.planet = null;
    scanner.progress = 0;
    scanner.state = SCAN_NONE;
  }

  return { scanner, updateScanner, reset, nearestUnsurveyed };
}
