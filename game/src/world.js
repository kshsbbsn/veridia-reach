// The world: the Veridia Reach star map, the survey ship, its cargo and log.
// One fixed-step simulation; rendering and input live elsewhere.
import { ASTEROIDS, BODIES, FUEL, PAYOUT, PLANETS_TO_WIN, SHIP, START, WORLD } from './config.js';
import { range } from './random.js';

export const EVENT_SCANNED = 1;
export const EVENT_DAMAGED = 2;
export const EVENT_COMPLETE = 4;
export const EVENT_FAILED = 8;
export const EVENT_REFUEL = 16;

const STATION = { x: 620, y: 1500, radius: 46 };
const DOCK_RANGE = 190;
const MIN_SEPARATION = 430;
const INVULNERABLE_SECONDS = 1.2;

/** Format the mission clock as mm:ss. */
export function clock(time) {
  const total = Math.floor(time);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function placeBodies(random) {
  const placed = [];
  for (const def of BODIES) {
    let x = 0;
    let y = 0;
    let ok = false;
    for (let tries = 0; tries < 200 && !ok; tries += 1) {
      x = range(random, 350, WORLD.width - 350);
      y = range(random, 300, WORLD.height - 300);
      ok = Math.hypot(x - STATION.x, y - STATION.y) > MIN_SEPARATION;
      for (const other of placed) {
        if (Math.hypot(x - other.x, y - other.y) < MIN_SEPARATION) ok = false;
      }
    }
    placed.push({ ...def, x, y, surveyed: false });
  }
  return placed;
}

function makeStars(random) {
  const layers = [[], [], []];
  const counts = [260, 150, 70];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let i = 0; i < counts[layer]; i += 1) {
      layers[layer].push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        size: 0.6 + random() * (layer + 1) * 0.7,
        twinkle: random() * Math.PI * 2,
      });
    }
  }
  return layers;
}

function makeNebulas(random) {
  const nebulas = [];
  const colors = ['#1b2a52', '#3d1f4d', '#142f3d', '#40204a'];
  for (let i = 0; i < 9; i += 1) {
    nebulas.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      radius: range(random, 320, 620),
      color: colors[i % colors.length],
    });
  }
  return nebulas;
}

function makeAsteroids(random) {
  const rocks = [];
  for (let i = 0; i < ASTEROIDS; i += 1) {
    const verts = [];
    const n = 7 + Math.floor(random() * 4);
    for (let v = 0; v < n; v += 1) verts.push(range(random, 0.7, 1.15));
    rocks.push({
      x: range(random, 200, WORLD.width - 200),
      y: range(random, 200, WORLD.height - 200),
      vx: range(random, -22, 22),
      vy: range(random, -18, 18),
      radius: range(random, 14, 34),
      rot: random() * Math.PI * 2,
      vr: range(random, -0.4, 0.4),
      verts,
    });
  }
  return rocks;
}

export function createWorld(random) {
  const state = {
    time: 0,
    ship: { x: STATION.x + 130, y: STATION.y, vx: 0, vy: 0, angle: 0, fuel: START.fuel, hull: START.hull },
    credits: START.credits,
    cargo: {},
    station: { ...STATION },
    bodies: placeBodies(random),
    asteroids: makeAsteroids(random),
    stars: makeStars(random),
    nebulas: makeNebulas(random),
    log: [],
    scan: null,
    invulnerable: 0,
    surveyedPlanets: 0,
    complete: false,
    failed: false,
    refuelled: 0,
    // Fractional credits owed from the per-frame refuel trickle: a single 1/60 s
    // frame buys less than one whole credit, so the remainder carries over.
    refuelRemainder: 0,
  };

  function addLog(text) {
    state.log.push(`[${clock(state.time)}] ${text}`);
    if (state.log.length > 40) state.log.shift();
  }

  // Snapshot the freshly built state so reset() can restore it exactly.
  const snapshot = JSON.parse(JSON.stringify({
    ship: state.ship,
    credits: state.credits,
    cargo: state.cargo,
    bodies: state.bodies,
    asteroids: state.asteroids,
    stars: state.stars,
    nebulas: state.nebulas,
  }));
  state.log.push('[00:00] Survey ship AURORA launched from Haven Ring.');
  state.log.push('[00:00] Mission: survey all 8 planets of the Veridia Reach.');

  function restoreSnapshot() {
    const copy = JSON.parse(JSON.stringify(snapshot));
    state.ship = copy.ship;
    state.credits = copy.credits;
    state.cargo = copy.cargo;
    state.bodies = copy.bodies;
    state.asteroids = copy.asteroids;
    state.stars = copy.stars;
    state.nebulas = copy.nebulas;
    state.time = 0;
    state.log = [];
    state.scan = null;
    state.invulnerable = 0;
    state.surveyedPlanets = 0;
    state.complete = false;
    state.failed = false;
    state.refuelled = 0;
    state.refuelRemainder = 0;
    addLog('Survey ship AURORA launched from Haven Ring.');
    addLog('Mission: survey all 8 planets of the Veridia Reach.');
  }

  /**
   * Advance the world one fixed step. `input` is { tx, ty, scan, dock } where tx/ty
   * is the thrust direction (-1..1 each) and scan/dock are held buttons.
   * Returns a bitmask of EVENT_* flags for this step.
   */
  function step(dt, input) {
    if (state.complete || state.failed) return 0;
    let events = 0;
    state.time += dt;
    const ship = state.ship;
    if (state.invulnerable > 0) state.invulnerable -= dt;

    // Thrust: accelerate along the input vector, burn fuel, face the motion.
    const mag = Math.hypot(input.tx, input.ty);
    if (mag > 0.01 && ship.fuel > 0) {
      const nx = input.tx / Math.max(1, mag);
      const ny = input.ty / Math.max(1, mag);
      ship.vx += nx * SHIP.thrust * dt;
      ship.vy += ny * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
      ship.angle = Math.atan2(ship.vy, ship.vx);
    }
    // Drag and speed cap, then move, bouncing softly off the chart edge.
    const damp = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Survey: hold scan near an unsurveyed body to channel it, then bank the find.
    const near = nearestBodyInRange(ship.x, ship.y);
    if (input.scan && near && !near.surveyed) {
      if (!state.scan || state.scan.body !== near) state.scan = { body: near, progress: 0 };
      state.scan.progress += dt / SHIP.scanTime;
      if (state.scan.progress >= 1) {
        near.surveyed = true;
        state.scan = null;
        state.credits += near.kind === 'planet' ? PAYOUT.planet : PAYOUT.anomaly;
        state.cargo[near.resource] = (state.cargo[near.resource] ?? 0) + near.units;
        if (near.kind === 'planet') state.surveyedPlanets += 1;
        addLog(`Surveyed ${near.name}: +${near.units} ${near.resource}, +${near.kind === 'planet' ? PAYOUT.planet : PAYOUT.anomaly} cr.`);
        events |= EVENT_SCANNED;
        if (state.surveyedPlanets >= PLANETS_TO_WIN) {
          state.complete = true;
          addLog('STAR CHART COMPLETE — all 8 planets surveyed!');
          events |= EVENT_COMPLETE;
        }
      }
    } else {
      state.scan = null;
    }

    // Docking: near Haven Ring, fuel tops up automatically, paid by the credit.
    const dockDist = Math.hypot(ship.x - state.station.x, ship.y - state.station.y);
    if (dockDist < DOCK_RANGE && ship.fuel < FUEL.tank && state.credits > 0) {
      const want = Math.min(24 * dt, FUEL.tank - ship.fuel);
      // Whole-credit charges only, so the credit figure never shows fractions:
      // the per-frame fraction accumulates until it buys a whole credit.
      state.refuelRemainder += want * FUEL.pricePerUnit;
      const cost = Math.max(0, Math.min(Math.floor(state.refuelRemainder), state.credits));
      const got = cost / FUEL.pricePerUnit;
      if (got > 0.01) {
        state.refuelRemainder -= cost;
        ship.fuel += got;
        state.credits -= cost;
        state.refuelled += got;
        events |= EVENT_REFUEL;
      }
    }

    // Asteroids drift, wrap at the chart edge, and dent the hull on impact.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.vr * dt;
      if (rock.x < -60) rock.x = WORLD.width + 60;
      if (rock.x > WORLD.width + 60) rock.x = -60;
      if (rock.y < -60) rock.y = WORLD.height + 60;
      if (rock.y > WORLD.height + 60) rock.y = -60;
      if (state.invulnerable <= 0) {
        const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
        if (d < rock.radius + SHIP.radius) {
          ship.hull -= 12;
          state.invulnerable = INVULNERABLE_SECONDS;
          const push = 260 / Math.max(1, d);
          ship.vx += (ship.x - rock.x) * push;
          ship.vy += (ship.y - rock.y) * push;
          addLog(`Hull hit by an asteroid! Hull ${Math.max(0, Math.round(ship.hull))}%.`);
          events |= EVENT_DAMAGED;
          if (ship.hull <= 0) {
            ship.hull = 0;
            state.failed = true;
            addLog('AURORA lost. The Reach keeps its secrets — for now.');
            events |= EVENT_FAILED;
          }
        }
      }
    }
    return events;
  }

  /** The nearest unsurveyed body within survey reach of (x, y), else null. */
  function nearestBodyInRange(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const body of state.bodies) {
      if (body.surveyed) continue;
      const d = Math.hypot(x - body.x, y - body.y) - body.radius;
      if (d < SHIP.scanRange && d < bestD) { best = body; bestD = d; }
    }
    return best;
  }

  /** The nearest body not yet surveyed, for the nav beacon and the autopilot. */
  function nearestUnsurveyed(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const body of state.bodies) {
      if (body.surveyed) continue;
      const d = Math.hypot(x - body.x, y - body.y);
      if (d < bestD) { best = body; bestD = d; }
    }
    return best;
  }

  return { state, step, reset: restoreSnapshot, nearestBodyInRange, nearestUnsurveyed, addLog };
}
