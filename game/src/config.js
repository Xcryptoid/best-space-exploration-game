// Every tuning number, colour and planet type in one place. The world is a
// fixed 4600x3200 stretch of the Vela Drift; the camera follows the ship, so
// no rule below depends on the screen size. All art is drawn in code.

export const WORLD = { width: 4600, height: 3200 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Mission clock, in seconds: survey the Drift before it runs out. */
export const MISSION_SECONDS = 360;

export const SHIP = {
  radius: 13,
  thrust: 300,
  maxSpeed: 430,
  drag: 0.12,
  fuelMax: 100,
  fuelBurn: 3.4,
  hullMax: 100,
  turnSmoothing: 0.2,
};

export const SCAN = {
  /** How close to a planet's centre the ship must be to hold a scan lock. */
  range: 190,
  /** Seconds of steady lock to finish surveying one planet. */
  seconds: 2.2,
};

export const STATION = {
  radius: 34,
  dockRange: 170,
  refuelPerSecond: 30,
  repairPerSecond: 6,
};

export const ASTEROID = {
  count: 26,
  minRadius: 10,
  maxRadius: 30,
  maxDrift: 26,
  damage: 12,
  invulnerableSeconds: 1.2,
};

export const PLANET_COUNT = 9;

/** Planet kinds: what the surveyor finds on each world. */
export const PLANET_KINDS = [
  { key: 'ice', name: 'Ice World', color: '#a8d8ea', ring: false, resource: 'Glacier water', data: 180 },
  { key: 'ember', name: 'Ember World', color: '#e07840', ring: false, resource: 'Magma vents', data: 240 },
  { key: 'ringed', name: 'Ringed Giant', color: '#d8b25e', ring: true, resource: 'Helium-3', data: 320 },
  { key: 'ocean', name: 'Ocean World', color: '#3f8fd2', ring: false, resource: 'Plankton blooms', data: 260 },
  { key: 'barren', name: 'Barren Rock', color: '#9a8f80', ring: false, resource: 'Iron ore', data: 140 },
  { key: 'jungle', name: 'Jungle World', color: '#5da85a', ring: false, resource: 'Xenospores', data: 300 },
  { key: 'crystal', name: 'Crystal World', color: '#c07fe8', ring: false, resource: 'Xenocrystals', data: 380 },
  { key: 'storm', name: 'Storm Giant', color: '#e8e0c8', ring: true, resource: 'Storm lightning', data: 280 },
  { key: 'frozen', name: 'Frozen Moon', color: '#dfe8f0', ring: false, resource: 'Methane lakes', data: 160 },
];

export const PALETTE = {
  backdrop: '#05070f',
  starDim: '#8b93a3',
  starBright: '#eef1f5',
  nebulaA: '#1b2a4a',
  nebulaB: '#3a1b4a',
  ship: '#ffd166',
  shipFlame: '#ff7b2f',
  thrust: '#7fd4ff',
  scanRing: '#7cf2c7',
  waypoint: '#ffd166',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelEdge: '#2a3a5c',
  text: '#eef1f5',
  muted: '#8b93a3',
  good: '#7cf2c7',
  warn: '#ffb454',
  bad: '#ff6b5e',
  logNew: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = '"SF Mono", "Cascadia Code", Consolas, monospace';

/** Where the best survey total is kept between visits (this browser only). */
export const BEST_KEY = 'vela-drift.best';
