// The survey ship: inertia thrust, fuel that burns when you push, a hull that
// dents when you clip a rock, and docking at a relay station to refuel and
// patch up. The ship never steers itself; every move is the pilot's.

import { ASTEROID, SHIP, STATION, WORLD } from './config.js';

export function createShip() {
  const ship = {
    x: WORLD.width / 2,
    y: WORLD.height - 420,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    invulnerable: 0,
    thrusting: false,
    docked: false,
  };

  function reset() {
    ship.x = WORLD.width / 2;
    ship.y = WORLD.height - 420;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.invulnerable = 0;
    ship.thrusting = false;
    ship.docked = false;
  }

  /** Steer with a unit thrust vector (tx, ty) for one fixed step. */
  function thrustShip(step, tx, ty) {
    if (tx === 0 && ty === 0) {
      ship.thrusting = false;
      return;
    }
    if (ship.fuel <= 0) {
      ship.thrusting = false;
      return;
    }
    const len = Math.hypot(tx, ty) || 1;
    const nx = tx / len;
    const ny = ty / len;
    ship.vx += nx * SHIP.thrust * step;
    ship.vy += ny * SHIP.thrust * step;
    ship.angle = Math.atan2(ny, nx);
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * step);
    ship.thrusting = true;
  }

  function driftShip(step) {
    const drag = Math.max(0, 1 - SHIP.drag * step);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * step;
    ship.y += ship.vy * step;
    // The Drift has edges: bounce softly off them instead of leaving the map.
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.4; }
    if (ship.invulnerable > 0) ship.invulnerable -= step;
  }

  /** Bounce off a rock and dent the hull; returns true on a fresh hit. */
  function hitAsteroid(rock) {
    if (ship.invulnerable > 0) return false;
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    if (dist > SHIP.radius + rock.radius) return false;
    const nx = dx / (dist || 1);
    const ny = dy / (dist || 1);
    ship.vx = nx * 220;
    ship.vy = ny * 220;
    ship.x = rock.x + nx * (SHIP.radius + rock.radius + 2);
    ship.y = rock.y + ny * (SHIP.radius + rock.radius + 2);
    ship.hull = Math.max(0, ship.hull - ASTEROID.damage);
    ship.invulnerable = ASTEROID.invulnerableSeconds;
    return true;
  }

  /** Hold beside a relay station to refuel and patch the hull. */
  function dockAtStation(step, stations) {
    ship.docked = false;
    for (const station of stations) {
      const dx = station.x - ship.x;
      const dy = station.y - ship.y;
      if (Math.hypot(dx, dy) > STATION.dockRange) continue;
      ship.docked = true;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + STATION.refuelPerSecond * step);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + STATION.repairPerSecond * step);
      // Docking steadies the ship so it can sit at the relay.
      ship.vx *= 0.92;
      ship.vy *= 0.92;
      return station;
    }
    return null;
  }

  return { ship, reset, thrustShip, driftShip, hitAsteroid, dockAtStation };
}
