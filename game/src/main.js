// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between five screens: title, play, paused, chart
// complete and lost. A mouse click sets a nav beacon the ship steers toward on its
// own; holding E beside a world surveys it.
//
// ?seed=N fixes the chart. ?shot=start|play|survey|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, SHIP, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COMPLETE, EVENT_DAMAGED, EVENT_FAILED, EVENT_REFUEL, EVENT_SCANNED } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_FAILED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** How close the ship must get to its nav beacon before the beacon clears. */
const BEACON_ARRIVE = 60;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { thrusting: false, beacon: null, nextTarget: null });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  /** Nav beacon in world coordinates, with the body it was set on, or null. */
  let beacon = null;
  let lastRefuelSound = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    beacon = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Survey all 8 planets of the Veridia Reach.');
  }

  function endGame(complete) {
    screen = complete ? SCREEN_COMPLETE : SCREEN_FAILED;
    if (world.state.credits > best) {
      best = world.state.credits;
      saveBest(best);
    }
    if (complete) {
      audio.win();
      announce(`Star chart complete. ${world.state.credits} credits banked.`);
    } else {
      audio.fail();
      announce(`Ship lost. ${world.state.surveyedPlanets} of 8 planets surveyed.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && screen !== SCREEN_PLAY && screen !== SCREEN_PAUSED) {
      audio.unlock();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    const click = input.takeBeacon();
    if (click) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_COMPLETE || screen === SCREEN_FAILED) {
        // A click on those screens launches; the confirm action above starts it.
      } else if (screen === SCREEN_PLAY) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = VIEW.width / rect.width;
        const scaleY = VIEW.height / rect.height;
        const camX = Math.min(Math.max(world.state.ship.x - VIEW.width / 2, 0), WORLD.width - VIEW.width);
        const camY = Math.min(Math.max(world.state.ship.y - VIEW.height / 2, 0), WORLD.height - VIEW.height);
        const wx = camX + click.x * scaleX;
        const wy = camY + click.y * scaleY;
        let body = null;
        for (const b of world.state.bodies) {
          if (Math.hypot(wx - b.x, wy - b.y) < b.radius + 30) body = b;
        }
        beacon = { x: wx, y: wy, body };
        audio.blip();
      }
    }
  }

  /** Steer toward the nav beacon when no thrust key is held. */
  function beaconThrust() {
    if (!beacon) return { x: 0, y: 0 };
    const ship = world.state.ship;
    const dx = beacon.x - ship.x;
    const dy = beacon.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < BEACON_ARRIVE) {
      beacon = null;
      return { x: 0, y: 0 };
    }
    const want = Math.min(380, 60 + dist * 0.5);
    const wvx = (dx / dist) * want;
    const wvy = (dy / dist) * want;
    const tx = wvx - ship.vx;
    const ty = wvy - ship.vy;
    const mag = Math.hypot(tx, ty);
    if (mag < 20) return { x: 0, y: 0 };
    return { x: tx / mag, y: ty / mag };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { tx: 0, ty: 0, scan: false });
      return;
    }
    const keys = input.thrust();
    const thrust = keys.x !== 0 || keys.y !== 0 ? keys : beaconThrust();
    // Auto-survey when the beacon sits on a world and the ship has arrived.
    let scan = input.scanHeld();
    if (!scan && beacon && beacon.body && !beacon.body.surveyed) {
      const ship = world.state.ship;
      const d = Math.hypot(ship.x - beacon.body.x, ship.y - beacon.body.y) - beacon.body.radius;
      if (d < SHIP.scanRange * 0.55) scan = true;
    }
    const events = world.step(STEP, { tx: thrust.x, ty: thrust.y, scan });
    if (events & EVENT_SCANNED) {
      audio.scanDone();
      announce(world.state.log[world.state.log.length - 1]);
    } else if (events & EVENT_DAMAGED) {
      audio.hit();
      announce(world.state.log[world.state.log.length - 1]);
    }
    if (events & EVENT_REFUEL && performance.now() - lastRefuelSound > 600) {
      lastRefuelSound = performance.now();
      audio.refuel();
    }
    if (events & EVENT_COMPLETE) endGame(true);
    else if (events & EVENT_FAILED) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const keys = input.thrust();
    const thrusting = screen === SCREEN_PLAY && (keys.x !== 0 || keys.y !== 0 || beacon !== null);
    const nextTarget = world.nearestUnsurveyed(world.state.ship.x, world.state.ship.y);
    renderer.draw(world.state, screen, best, { thrusting, beacon, nextTarget });
  }

  // Leaving the tab pauses a running game rather than letting asteroids hit unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (event.code === 'KeyR' && (screen === SCREEN_COMPLETE || screen === SCREEN_FAILED)) startGame();
    if (event.code === 'KeyR' && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      startGame();
      announce('Mission restarted. Survey all 8 planets of the Veridia Reach.');
    }
  });

  announce('Veridia Reach. Press Space or click to launch the survey.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
