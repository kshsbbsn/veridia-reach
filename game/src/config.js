// Every tuning number, name and colour in one place. The playfield is a fixed
// 1280x720 logical view into a much larger star map; the renderer scales the view
// to the window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Size of the star map the ship explores, in world units. */
export const WORLD = { width: 4800, height: 3000 };

export const SHIP = {
  radius: 14,
  thrust: 420, // acceleration, world units / s^2
  drag: 0.55, // velocity damping per second
  maxSpeed: 520,
  fuelBurn: 2.6, // fuel per second of full thrust
  scanRange: 170, // world units from a body's centre to its survey ring
  scanTime: 2.4, // seconds a survey channel takes
};

export const START = {
  fuel: 100,
  hull: 100,
  credits: 40,
};

export const FUEL = {
  tank: 100,
  pricePerUnit: 0.5, // credits per unit of fuel at Haven Ring
  lowWarn: 25,
};

/** Survey payouts, in credits, per body class. */
export const PAYOUT = { planet: 60, anomaly: 90 };

/** How many survey targets the chart needs for the mission to complete. */
export const PLANETS_TO_WIN = 8;

/** The eight worlds of the Veridia Reach and the three anomaly sites, in chart order. */
export const BODIES = [
  { name: 'Veyla', kind: 'planet', color: '#3ec6b8', dark: '#1d7a6e', radius: 64, resource: 'Helium-3', units: 12, blurb: 'Teal oceans under a thin methane sky.' },
  { name: 'Korthos', kind: 'planet', color: '#d97b4f', dark: '#8a4526', radius: 56, resource: 'Ferric Ore', units: 9, blurb: 'Rust deserts, buried magnetite veins.' },
  { name: 'Ilyndra', kind: 'planet', color: '#7fb2f0', dark: '#3c5f96', radius: 72, resource: 'Glacier Ice', units: 14, blurb: 'A frozen ocean world, creaking ice shelves.' },
  { name: 'Tarn', kind: 'planet', color: '#b08ae0', dark: '#5f3d94', radius: 48, resource: 'Xenocrystal', units: 7, blurb: 'Violet crystal spires hum at dusk.' },
  { name: 'Mirell', kind: 'planet', color: '#8fce6a', dark: '#4a7a2e', radius: 60, resource: 'Spore Samples', units: 11, blurb: 'Jungle canopy over warm shallow seas.' },
  { name: 'Ostara', kind: 'planet', color: '#f0c94f', dark: '#96742a', radius: 52, resource: 'Sulfur Glass', units: 8, blurb: 'Amber dunes beneath a sulphur haze.' },
  { name: 'Nyx', kind: 'planet', color: '#5a6b8a', dark: '#2b3547', radius: 58, resource: 'Dark Ice', units: 10, blurb: 'A tidally locked world, half night forever.' },
  { name: 'Caelum', kind: 'planet', color: '#f28bb1', dark: '#96455f', radius: 66, resource: 'Aether Gas', units: 13, blurb: 'Pink storm bands, lightning that never stops.' },
  { name: 'Derelict K-7', kind: 'anomaly', color: '#c9d2de', dark: '#6d7684', radius: 34, resource: 'Relic Tech', units: 5, blurb: 'A silent ark, cold for three centuries.' },
  { name: 'The Choir Signal', kind: 'anomaly', color: '#f2e394', dark: '#8a7a2e', radius: 30, resource: 'Signal Data', units: 5, blurb: 'A repeating song from no known source.' },
  { name: 'Bloom Nebula', kind: 'anomaly', color: '#e08ad0', dark: '#7a3d6e', radius: 40, resource: 'Nebula Spores', units: 6, blurb: 'A drifting garden of glowing spores.' },
];

export const ASTEROIDS = 26;

export const PALETTE = {
  space: '#05070f',
  nebulaA: '#1b2a52',
  nebulaB: '#3d1f4d',
  panel: 'rgba(10, 16, 30, 0.82)',
  panelEdge: '#2c3d5e',
  text: '#e8eef7',
  muted: '#93a3bd',
  accent: '#ffd166',
  good: '#5ee6a0',
  warn: '#ff9f43',
  bad: '#ff5d5d',
  ship: '#e8eef7',
  flame: '#ffb347',
  station: '#8fd0ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey (most credits banked) is kept between visits (this browser only). */
export const BEST_KEY = 'veridia-reach.best-credits';
