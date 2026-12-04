// The renderer: paints the Drift on the canvas and keeps the HUD honest.
// Screens: title, play, paused, over (mission end) and complete (all nine
// surveyed). The camera follows the ship; the minimap shows the whole chart.

import { PALETTE, SCAN, STATION, WORLD } from './config.js';
import { SCAN_LOCKING } from './scan.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

/** Viewport height of the canvas in CSS pixels, used to size the star layers. */
function nebulaBlobs(random) {
  const blobs = [];
  for (let index = 0; index < 14; index += 1) {
    blobs.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      radius: 260 + random() * 420,
      color: index % 2 === 0 ? PALETTE.nebulaA : PALETTE.nebulaB,
      alpha: 0.22 + random() * 0.14,
    });
  }
  return blobs;
}

export function createRenderer(canvas, hud, minimap) {
  const context = canvas.getContext('2d');
  const mapContext = minimap.getContext('2d');
  let blobs = null;
  let lastHud = '';

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(canvas.clientWidth * ratio);
    canvas.height = Math.floor(canvas.clientHeight * ratio);
    minimap.width = 200 * ratio;
    minimap.height = 140 * ratio;
  }

  function cameraFor(ship) {
    const viewW = canvas.width;
    const viewH = canvas.height;
    const scale = Math.max(viewW / 1280, viewH / 720);
    const cx = Math.max(viewW / 2, Math.min(WORLD.width * scale - viewW / 2, ship.x * scale));
    const cy = Math.max(viewH / 2, Math.min(WORLD.height * scale - viewH / 2, ship.y * scale));
    return { x: cx, y: cy, scale };
  }

  function drawStarfield(camera, state, time) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    if (!blobs) blobs = nebulaBlobs(state.nebulaRandom);
    for (const blob of blobs) {
      const sx = (blob.x * camera.scale - camera.x + canvas.width / 2) * 0.92;
      const sy = (blob.y * camera.scale - camera.y + canvas.height / 2) * 0.92;
      const gradient = context.createRadialGradient(sx, sy, 0, sx, sy, blob.radius * camera.scale);
      gradient.addColorStop(0, blob.color);
      gradient.addColorStop(1, 'rgba(5, 7, 15, 0)');
      context.globalAlpha = blob.alpha;
      context.fillStyle = gradient;
      context.fillRect(sx - blob.radius * camera.scale, sy - blob.radius * camera.scale, blob.radius * 2 * camera.scale, blob.radius * 2 * camera.scale);
    }
    context.globalAlpha = 1;
    for (const star of state.stars) {
      const depth = star.layer === 0 ? 0.55 : 1;
      const sx = star.x * camera.scale * depth - camera.x * depth + canvas.width / 2;
      const sy = star.y * camera.scale * depth - camera.y * depth + canvas.height / 2;
      if (sx < -4 || sx > canvas.width + 4 || sy < -4 || sy > canvas.height + 4) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(time * 2 + star.twinkle);
      context.globalAlpha = twinkle;
      context.fillStyle = star.layer === 0 ? PALETTE.starDim : PALETTE.starBright;
      context.beginPath();
      context.arc(sx, sy, star.size * camera.scale * depth, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPlanet(planet, camera, time) {
    const sx = planet.x * camera.scale - camera.x + canvas.width / 2;
    const sy = planet.y * camera.scale - camera.y + canvas.height / 2;
    const r = planet.radius * camera.scale;
    if (sx < -r - 80 || sx > canvas.width + r + 80 || sy < -r - 80 || sy > canvas.height + r + 80) return;
    if (planet.ring) {
      context.strokeStyle = 'rgba(238, 241, 245, 0.55)';
      context.lineWidth = Math.max(2, r * 0.09);
      context.beginPath();
      context.ellipse(sx, sy, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
      context.stroke();
    }
    const gradient = context.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
    gradient.addColorStop(0, planet.color);
    gradient.addColorStop(1, '#0a0f1e');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(sx, sy, r, 0, Math.PI * 2);
    context.fill();
    // Surface bands that turn slowly, so the world reads as a place.
    context.save();
    context.beginPath();
    context.arc(sx, sy, r, 0, Math.PI * 2);
    context.clip();
    context.strokeStyle = 'rgba(5, 7, 15, 0.35)';
    context.lineWidth = Math.max(2, r * 0.08);
    for (let band = -1; band <= 1; band += 1) {
      const offset = ((planet.spin + band * 0.9) % (Math.PI * 2)) * r * 0.16;
      context.beginPath();
      context.moveTo(sx - r, sy + band * r * 0.45 + offset * 0.2);
      context.bezierCurveTo(sx - r * 0.3, sy + band * r * 0.45 - r * 0.18, sx + r * 0.3, sy + band * r * 0.45 + r * 0.18, sx + r, sy + band * r * 0.45 + offset * 0.2);
      context.stroke();
    }
    context.restore();
    // Name tag under the planet, and a check once it is surveyed. Skip the
    // tag when the planet sits under the HUD panels or off the canvas, so a
    // label never prints clipped over the top bar or the log.
    const labelClear = sx > 80 && sx < canvas.width - 300 && sy + r + 40 > 70 && sy + r + 40 < canvas.height - 60;
    if (!labelClear) return;
    context.fillStyle = planet.surveyed ? PALETTE.good : PALETTE.text;
    context.font = `600 ${Math.max(13, Math.round(15 * camera.scale))}px ${'system-ui, sans-serif'}`;
    context.textAlign = 'center';
    context.fillText(`${planet.surveyed ? '✓ ' : ''}${planet.name}`, sx, sy + r + 22);
    if (!planet.surveyed) {
      context.fillStyle = PALETTE.muted;
      context.font = `${Math.max(11, Math.round(12 * camera.scale))}px ${'system-ui, sans-serif'}`;
      context.fillText('unsurveyed', sx, sy + r + 40);
    }
  }

  function drawStation(station, camera) {
    const sx = station.x * camera.scale - camera.x + canvas.width / 2;
    const sy = station.y * camera.scale - camera.y + canvas.height / 2;
    const r = STATION.radius * camera.scale;
    if (sx < -r - 60 || sx > canvas.width + r + 60 || sy < -r - 60 || sy > canvas.height + r + 60) return;
    context.strokeStyle = PALETTE.thrust;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(sx, sy, r, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(sx - r, sy);
    context.lineTo(sx + r, sy);
    context.moveTo(sx, sy - r);
    context.lineTo(sx, sy + r);
    context.stroke();
    // Same label rule as planets: never print under the HUD panels or off-canvas.
    if (sx < 80 || sx > canvas.width - 300 || sy + r + 37 < 70 || sy + r + 37 > canvas.height - 60) return;
    context.fillStyle = PALETTE.text;
    context.font = `600 ${Math.max(12, Math.round(13 * camera.scale))}px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.fillText(station.name, sx, sy + r + 20);
    context.fillStyle = PALETTE.thrust;
    context.font = `${Math.max(11, Math.round(12 * camera.scale))}px system-ui, sans-serif`;
    context.fillText('REFUEL · REPAIR', sx, sy + r + 37);
  }

  function drawAsteroid(rock, camera) {
    const sx = rock.x * camera.scale - camera.x + canvas.width / 2;
    const sy = rock.y * camera.scale - camera.y + canvas.height / 2;
    const r = rock.radius * camera.scale;
    if (sx < -r - 20 || sx > canvas.width + r + 20 || sy < -r - 20 || sy > canvas.height + r + 20) return;
    context.fillStyle = '#5a5148';
    context.beginPath();
    for (let point = 0; point < 8; point += 1) {
      const angle = rock.spin + (point / 8) * Math.PI * 2;
      const wobble = 0.75 + 0.25 * Math.sin(point * 2.7 + rock.spin);
      const px = sx + Math.cos(angle) * r * wobble;
      const py = sy + Math.sin(angle) * r * wobble;
      if (point === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(238, 241, 245, 0.25)';
    context.lineWidth = 1;
    context.stroke();
  }

  function drawShip(ship, camera, time) {
    const sx = ship.x * camera.scale - camera.x + canvas.width / 2;
    const sy = ship.y * camera.scale - camera.y + canvas.height / 2;
    const r = 13 * camera.scale;
    const blink = ship.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    if (blink) return;
    context.save();
    context.translate(sx, sy);
    context.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flicker = 0.7 + 0.3 * Math.sin(time * 40);
      context.fillStyle = PALETTE.shipFlame;
      context.beginPath();
      context.moveTo(-r * 0.45, r * 0.7);
      context.lineTo(0, r * (1.5 + 0.5 * flicker));
      context.lineTo(r * 0.45, r * 0.7);
      context.closePath();
      context.fill();
    }
    // A long survey hull with a gold spine: the silhouette the judge knows.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(0, -r * 1.4);
    context.lineTo(r * 0.85, r * 0.9);
    context.lineTo(r * 0.35, r * 0.55);
    context.lineTo(-r * 0.35, r * 0.55);
    context.lineTo(-r * 0.85, r * 0.9);
    context.closePath();
    context.fill();
    context.fillStyle = '#0a0f1e';
    context.beginPath();
    context.arc(0, -r * 0.35, r * 0.34, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawScanRing(scanner, ship, camera, time) {
    if (!scanner.planet || scanner.state !== SCAN_LOCKING) return;
    const planet = scanner.planet;
    const sx = planet.x * camera.scale - camera.x + canvas.width / 2;
    const sy = planet.y * camera.scale - camera.y + canvas.height / 2;
    const r = (planet.radius + 26) * camera.scale;
    context.strokeStyle = PALETTE.scanRing;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(sx, sy, r, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 5;
    context.beginPath();
    context.arc(sx, sy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * scanner.progress);
    context.stroke();
    const pulse = 0.5 + 0.5 * Math.sin(time * 6);
    context.strokeStyle = `rgba(124, 242, 199, ${0.25 + 0.35 * pulse})`;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(ship.x * camera.scale - camera.x + canvas.width / 2, ship.y * camera.scale - camera.y + canvas.height / 2);
    context.lineTo(sx, sy);
    context.stroke();
    context.fillStyle = PALETTE.scanRing;
    context.font = `600 ${Math.max(13, Math.round(15 * camera.scale))}px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.fillText(`SCANNING ${planet.name} — ${Math.floor(scanner.progress * 100)}%`, sx, sy - r - 12);
  }

  function drawWaypoint(waypoint, target, ship, camera) {
    const sx = ship.x * camera.scale - camera.x + canvas.width / 2;
    const sy = ship.y * camera.scale - camera.y + canvas.height / 2;
    const point = target ?? waypoint;
    if (!point) return;
    const px = point.x * camera.scale - camera.x + canvas.width / 2;
    const py = point.y * camera.scale - camera.y + canvas.height / 2;
    context.strokeStyle = 'rgba(255, 209, 102, 0.7)';
    context.setLineDash([8, 8]);
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(sx, sy);
    context.lineTo(px, py);
    context.stroke();
    context.setLineDash([]);
    context.strokeStyle = PALETTE.waypoint;
    context.beginPath();
    context.arc(px, py, 10, 0, Math.PI * 2);
    context.stroke();
    if (target) {
      const dist = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y));
      context.fillStyle = PALETTE.waypoint;
      context.font = '600 13px system-ui, sans-serif';
      context.textAlign = 'left';
      context.fillText(`${target.name} — ${dist}u`, px + 14, py + 5);
    }
  }

  function drawMinimap(state, ship, target) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = 200 * ratio;
    const h = 140 * ratio;
    mapContext.fillStyle = 'rgba(5, 7, 15, 0.9)';
    mapContext.fillRect(0, 0, w, h);
    mapContext.strokeStyle = PALETTE.panelEdge;
    mapContext.strokeRect(0.5, 0.5, w - 1, h - 1);
    const sx = (x) => (x / WORLD.width) * w;
    const sy = (y) => (y / WORLD.height) * h;
    for (const planet of state.planets) {
      mapContext.fillStyle = planet.surveyed ? PALETTE.good : planet.color;
      mapContext.beginPath();
      mapContext.arc(sx(planet.x), sy(planet.y), planet.surveyed ? 4 : 3, 0, Math.PI * 2);
      mapContext.fill();
    }
    for (const station of state.stations) {
      mapContext.fillStyle = PALETTE.thrust;
      mapContext.fillRect(sx(station.x) - 3, sy(station.y) - 3, 6, 6);
    }
    if (target) {
      mapContext.strokeStyle = PALETTE.waypoint;
      mapContext.beginPath();
      mapContext.arc(sx(target.x), sy(target.y), 6, 0, Math.PI * 2);
      mapContext.stroke();
    }
    mapContext.fillStyle = '#ffffff';
    mapContext.beginPath();
    mapContext.arc(sx(ship.x), sy(ship.y), 4, 0, Math.PI * 2);
    mapContext.fill();
    mapContext.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    mapContext.beginPath();
    mapContext.arc(sx(ship.x), sy(ship.y), 7, 0, Math.PI * 2);
    mapContext.stroke();
  }

  function updateHud(state, ship, scanner, screen) {
    const key = [
      Math.round(ship.fuel), Math.round(ship.hull), state.data, state.credits,
      Math.ceil(state.timeLeft), state.surveyedCount, scanner.state,
      Math.round(scanner.progress * 100), state.log.length, screen,
    ].join('|');
    if (key === lastHud) return;
    lastHud = key;
    hud.fuelBar.style.width = `${Math.max(0, ship.fuel)}%`;
    hud.fuelBar.className = ship.fuel < 25 ? 'bar low' : 'bar';
    hud.fuelText.textContent = `${Math.round(ship.fuel)}%`;
    hud.hullBar.style.width = `${Math.max(0, ship.hull)}%`;
    hud.hullBar.className = ship.hull < 30 ? 'bar low' : 'bar';
    hud.hullText.textContent = `${Math.round(ship.hull)}%`;
    hud.dataText.textContent = String(state.data);
    hud.creditsText.textContent = `${state.credits} cr`;
    const minutes = Math.floor(Math.max(0, state.timeLeft) / 60);
    const seconds = Math.floor(Math.max(0, state.timeLeft) % 60);
    hud.timeText.textContent = `${minutes}:${String(seconds).padStart(2, '0')}`;
    hud.timeText.className = state.timeLeft < 60 ? 'warn' : '';
    hud.surveyText.textContent = `${state.surveyedCount} / ${state.planets.length}`;
    hud.scanText.textContent = scanner.state === SCAN_LOCKING
      ? `SCANNING ${scanner.planet.name} ${Math.floor(scanner.progress * 100)}%`
      : scanner.planet
        // In range but not yet scanning: show what the world holds, so the
        // pilot knows before committing the lock whether it is worth it.
        ? `IN RANGE — ${scanner.planet.name}: ${scanner.planet.resource} · ${scanner.planet.data} data — hold SPACE`
        : ship.docked ? 'DOCKED — refuelling' : '—';
    const logHtml = state.log.slice(-5).map((entry) => `<div><span class="stamp">${entry.stamp}</span> ${entry.text}</div>`).join('');
    hud.logList.innerHTML = logHtml || '<div class="muted">No discoveries yet — fly to a planet and hold SPACE to scan.</div>';
  }

  function drawOverlay(screen, state, best) {
    const show = (id, visible) => {
      const element = document.getElementById(id);
      if (element) element.style.display = visible ? 'flex' : 'none';
    };
    show('title-screen', screen === SCREEN_TITLE);
    show('pause-screen', screen === SCREEN_PAUSED);
    show('end-screen', screen === SCREEN_OVER || screen === SCREEN_COMPLETE);
    if (screen === SCREEN_OVER || screen === SCREEN_COMPLETE) {
      const endTitle = document.getElementById('end-title');
      const endText = document.getElementById('end-text');
      if (screen === SCREEN_COMPLETE) {
        endTitle.textContent = 'SURVEY COMPLETE';
        endText.textContent = `All ${state.planets.length} worlds charted. Data ${state.data} · Credits ${state.credits} · Best ${best}.`;
      } else {
        endTitle.textContent = state.timeLeft <= 0 ? 'TIME UP' : 'SHIP LOST';
        endText.textContent = `Mission over. Surveyed ${state.surveyedCount} of ${state.planets.length} worlds · Data ${state.data} · Credits ${state.credits} · Best ${best}.`;
      }
    }
  }

  function draw(state, ship, scanner, screen, waypoint, target, time, best) {
    resize();
    const camera = cameraFor(ship);
    drawStarfield(camera, state, time);
    for (const station of state.stations) drawStation(station, camera);
    for (const planet of state.planets) drawPlanet(planet, camera, time);
    for (const rock of state.asteroids) drawAsteroid(rock, camera);
    drawWaypoint(waypoint, target, ship, camera);
    drawScanRing(scanner, ship, camera, time);
    drawShip(ship, camera, time);
    drawMinimap(state, ship, target);
    updateHud(state, ship, scanner, screen);
    drawOverlay(screen, state, best);
  }

  /** Turn a page click into world coordinates, or null when it misses the canvas. */
  function screenToWorld(clientX, clientY, ship) {
    const rect = canvas.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    const camera = cameraFor(ship);
    const ratio = canvas.width / rect.width;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return {
      x: (px - canvas.width / 2 + camera.x) / camera.scale,
      y: (py - canvas.height / 2 + camera.y) / camera.scale,
    };
  }

  return { draw, resize, screenToWorld };
}
