// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the real
// rules forward from a fresh world for a fixed stretch, steered by a simple autopilot
// (thrust toward the nearest unsurveyed world, hold still to survey it, swing by
// Haven Ring when fuel runs low, sidestep asteroids), so the frame is what a real
// game looks like and the same seed always gives the same frame.
import { SHIP, STEP } from './config.js';
import { EVENT_COMPLETE, EVENT_FAILED } from './world.js';
import { SCREEN_COMPLETE, SCREEN_FAILED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const SURVEY_SECONDS = 58;
const END_LIMIT_SECONDS = 1200;
const SAMPLE = STEP;

/** Thrust toward `goal` at `cruise` speed, braking as the ship closes in. */
function steer(state, goal, cruise) {
  const ship = state.ship;
  const dx = goal.x - ship.x;
  const dy = goal.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.min(cruise, 60 + dist * 0.55);
  const wvx = dist > 1 ? (dx / dist) * want : 0;
  const wvy = dist > 1 ? (dy / dist) * want : 0;
  let tx = wvx - ship.vx;
  let ty = wvy - ship.vy;
  // Sidestep the nearest rock on the nose.
  for (const rock of state.asteroids) {
    const rx = rock.x - ship.x;
    const ry = rock.y - ship.y;
    const rd = Math.hypot(rx, ry);
    if (rd < 150 && rd > 1) {
      const closing = (rx * ship.vx + ry * ship.vy) / rd;
      if (closing > 40) {
        tx += (-ry / rd) * 260;
        ty += (rx / rd) * 260;
      }
    }
  }
  const mag = Math.hypot(tx, ty);
  if (mag < 20) return { tx: 0, ty: 0, scan: false };
  return { tx: tx / mag, ty: ty / mag, scan: false };
}

/** One autopilot step: pick a goal, steer, and scan when parked on a world. */
function autopilot(world, cruise) {
  const state = world.state;
  const ship = state.ship;
  // Low fuel: swing by Haven Ring first.
  if (ship.fuel < 30) {
    const d = Math.hypot(state.station.x - ship.x, state.station.y - ship.y);
    if (d > 120) return steer(state, state.station, cruise);
    return { tx: 0, ty: 0, scan: false };
  }
  const target = world.nearestUnsurveyed(ship.x, ship.y);
  if (!target) return { tx: 0, ty: 0, scan: false };
  const d = Math.hypot(target.x - ship.x, target.y - ship.y) - target.radius;
  if (d < SHIP.scanRange * 0.55) {
    // Parked on the survey ring: hold still and scan.
    const hold = steer(state, { x: ship.x, y: ship.y }, 0);
    return { tx: hold.tx, ty: hold.ty, scan: true };
  }
  // Aim at the ring, not the centre, so the ship stops in survey reach.
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const ring = { x: target.x - (dx / dist) * (target.radius + SHIP.scanRange * 0.4), y: target.y - (dy / dist) * (target.radius + SHIP.scanRange * 0.4) };
  return steer(state, ring, cruise);
}

function runFor(world, seconds, cruise) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(SAMPLE, autopilot(world, cruise));
    if (events & EVENT_COMPLETE) return 'complete';
    if (events & EVENT_FAILED) return 'failed';
  }
  return 'playing';
}

/**
 * Set `world` to the named scene (start, play, survey or end; any other name is
 * start) and return the screen to draw over it and the best credits to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { tx: 0, ty: 0, scan: false });
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, 420);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'survey') {
    runFor(world, SURVEY_SECONDS, 420);
    return { screen: SCREEN_PLAY, best: world.state.credits };
  }
  // end: fly the whole chart. If the ship is lost, restart calmer and try again.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const outcome = runFor(world, END_LIMIT_SECONDS, attempt === 0 ? 420 : 300);
    if (outcome === 'complete') return { screen: SCREEN_COMPLETE, best: world.state.credits };
    if (outcome === 'playing') return { screen: SCREEN_PLAY, best: world.state.credits };
    world.reset();
  }
  return { screen: SCREEN_FAILED, best: world.state.credits };
}
