// All drawing: the star map, the ship, the HUD, the expedition log, the minimap
// and the title / pause / end screens. One canvas, one fixed 1280x720 logical
// view; CSS scales it to the window.
import { FONT, PALETTE, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_FAILED = 'failed';

const MAP_W = 208;
const MAP_H = 130;
const MAP_X = VIEW.width - MAP_W - 16;
const MAP_Y = VIEW.height - MAP_H - 16;
const LOG_LINES = 6;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  /** Camera: the view follows the ship, clamped so it never leaves the chart. */
  function camera(ship) {
    return {
      x: Math.min(Math.max(ship.x - VIEW.width / 2, 0), WORLD.width - VIEW.width),
      y: Math.min(Math.max(ship.y - VIEW.height / 2, 0), WORLD.height - VIEW.height),
    };
  }

  function drawBackground(cam, time) {
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    return cam;
  }

  function drawNebulas(state, cam) {
    for (const neb of state.nebulas) {
      const x = neb.x - cam.x;
      const y = neb.y - cam.y;
      if (x < -neb.radius || x > VIEW.width + neb.radius || y < -neb.radius || y > VIEW.height + neb.radius) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, neb.radius);
      g.addColorStop(0, neb.color);
      g.addColorStop(1, 'rgba(5,7,15,0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = g;
      ctx.fillRect(x - neb.radius, y - neb.radius, neb.radius * 2, neb.radius * 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawStars(state, cam, time) {
    const factors = [0.25, 0.5, 0.85];
    for (let layer = 0; layer < 3; layer += 1) {
      const f = factors[layer];
      for (const star of state.stars[layer]) {
        const x = (((star.x - cam.x * f) % WORLD.width) + WORLD.width) % WORLD.width;
        const y = (((star.y - cam.y * f) % WORLD.height) + WORLD.height) % WORLD.height;
        if (x > VIEW.width || y > VIEW.height) continue;
        const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
        ctx.globalAlpha = tw * (0.35 + layer * 0.25);
        ctx.fillStyle = '#dfe9ff';
        ctx.fillRect(x, y, star.size, star.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(body, cam, time) {
    const x = body.x - cam.x;
    const y = body.y - cam.y;
    if (x < -body.radius - 40 || x > VIEW.width + body.radius + 40 || y < -body.radius - 40 || y > VIEW.height + body.radius + 40) return;
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(x, y, body.radius * 0.7, x, y, body.radius * 1.5);
    glow.addColorStop(0, body.color + '44');
    glow.addColorStop(1, 'rgba(5,7,15,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - body.radius * 1.6, y - body.radius * 1.6, body.radius * 3.2, body.radius * 3.2);
    // Body.
    const g = ctx.createRadialGradient(x - body.radius * 0.35, y - body.radius * 0.4, body.radius * 0.1, x, y, body.radius);
    g.addColorStop(0, body.color);
    g.addColorStop(0.75, body.dark);
    g.addColorStop(1, '#0a0d16');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, body.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface bands.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, body.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.arc(x, y + i * body.radius * 0.45, body.radius * 0.95, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Survey ring and name.
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    if (body.surveyed) {
      ctx.strokeStyle = PALETTE.good;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(x, y, body.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.good;
      ctx.fillText(`✓ ${body.name} — surveyed`, x, y - body.radius - 20);
    } else {
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(body.name, x, y - body.radius - 20);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText(body.resource, x, y - body.radius - 5);
    }
  }

  function drawStation(station, cam, time) {
    const x = station.x - cam.x;
    const y = station.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.15);
    ctx.strokeStyle = PALETTE.station;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -station.radius);
      ctx.lineTo(0, -station.radius - 14);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.station;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#06283f';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('HAVEN RING — refuel', x, y - station.radius - 22);
  }

  function drawAsteroid(rock, cam) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#5d6675';
    ctx.strokeStyle = '#39404d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < rock.verts.length; i += 1) {
      const a = (i / rock.verts.length) * Math.PI * 2;
      const r = rock.radius * rock.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawShip(state, cam, ui) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    // Engine flame while thrusting.
    if (ui.thrusting && ship.fuel > 0) {
      const flick = 14 + Math.random() * 10;
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.moveTo(-12, 6);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-12, -6);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a swept survey ship.
    ctx.fillStyle = state.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0 ? '#ff8a8a' : PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, 11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b6cb0';
    ctx.beginPath();
    ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Scan channel: a beam and progress ring on the target.
    if (state.scan) {
      const body = state.scan.body;
      const bx = body.x - cam.x;
      const by = body.y - cam.y;
      ctx.strokeStyle = 'rgba(94, 230, 160, 0.7)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = PALETTE.good;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(bx, by, body.radius + 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scan.progress);
      ctx.stroke();
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.good;
      ctx.fillText(`SCANNING ${body.name.toUpperCase()}… ${Math.round(state.scan.progress * 100)}%`, bx, by - body.radius - 38);
    }
    // Nav beacon marker.
    if (ui.beacon) {
      const bx = ui.beacon.x - cam.x;
      const by = ui.beacon.y - cam.y;
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - 18, by);
      ctx.lineTo(bx - 6, by);
      ctx.moveTo(bx + 6, by);
      ctx.lineTo(bx + 18, by);
      ctx.moveTo(bx, by - 18);
      ctx.lineTo(bx, by - 6);
      ctx.moveTo(bx, by + 6);
      ctx.lineTo(bx, by + 18);
      ctx.stroke();
    }
  }

  function bar(x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, x, y - 5);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w, y - 5);
  }

  function drawHud(state, ui) {
    const ship = state.ship;
    // Top bar.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW.width, 64);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 64.5);
    ctx.lineTo(VIEW.width, 64.5);
    ctx.stroke();
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('VERIDIA REACH', 16, 26);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Starlight Survey  •  Ship AURORA', 16, 46);
    bar(250, 30, 150, 10, ship.fuel / 100, ship.fuel < 25 ? PALETTE.warn : '#4fc3f7', 'FUEL', `${Math.round(ship.fuel)}%`);
    bar(430, 30, 150, 10, ship.hull / 100, ship.hull < 35 ? PALETTE.bad : PALETTE.good, 'HULL', `${Math.round(ship.hull)}%`);
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`◈ ${Math.round(state.credits)} cr`, 610, 26);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    const cargoEntries = Object.entries(state.cargo);
    const shown = cargoEntries.slice(0, 3).map(([k, v]) => `${v} ${k}`).join('  •  ');
    const extra = cargoEntries.length > 3 ? `  •  +${cargoEntries.length - 3} more` : '';
    const cargoText = cargoEntries.length === 0 ? 'Cargo: empty' : `Cargo: ${shown}${extra}`;
    ctx.fillText(cargoText, 610, 46);
    ctx.textAlign = 'right';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`PLANETS  ${state.surveyedPlanets}/8`, VIEW.width - 16, 26);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Mission clock ${formatClock(state.time)}`, VIEW.width - 16, 46);
    // Low fuel warning.
    if (ship.fuel < 25 && ship.fuel > 0) {
      ctx.textAlign = 'center';
      ctx.font = `700 14px ${FONT}`;
      ctx.fillStyle = PALETTE.warn;
      ctx.fillText('⚠ LOW FUEL — return to Haven Ring to refuel', VIEW.width / 2, 88);
    }
    if (ship.fuel <= 0) {
      ctx.textAlign = 'center';
      ctx.font = `700 14px ${FONT}`;
      ctx.fillStyle = PALETTE.bad;
      ctx.fillText('⛽ OUT OF FUEL — drift to Haven Ring or restart (R)', VIEW.width / 2, 88);
    }
    // Expedition log, bottom left.
    const log = state.log.slice(-LOG_LINES);
    const logH = 24 + log.length * 18;
    const logY = VIEW.height - logH - 16;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(16, logY, 430, logH);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(16.5, logY + 0.5, 430, logH);
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('EXPEDITION LOG', 28, logY + 18);
    ctx.font = `12px ${FONT}`;
    log.forEach((line, i) => {
      ctx.fillStyle = i === log.length - 1 ? PALETTE.text : PALETTE.muted;
      ctx.fillText(line, 28, logY + 38 + i * 18);
    });
    // Controls hint, bottom centre, between the log panel and the minimap.
    ctx.textAlign = 'center';
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD / arrows — thrust  •  Click — nav beacon  •  E — survey  •  P — pause  •  M — mute', 751, VIEW.height - 22);
    // Minimap, bottom right.
    drawMinimap(state);
    // Off-screen pointer toward the nearest unsurveyed world (clamped camera,
    // the same one the world is drawn with).
    const target = ui.nextTarget;
    if (target) {
      const cam = camera(state.ship);
      const sx = target.x - cam.x;
      const sy = target.y - cam.y;
      if (sx < 60 || sx > VIEW.width - 60 || sy < 90 || sy > VIEW.height - 90) {
        const cx = Math.min(Math.max(sx, 70), VIEW.width - 70);
        const cy = Math.min(Math.max(sy, 100), VIEW.height - 100);
        const ang = Math.atan2(sy - (VIEW.height / 2), sx - (VIEW.width / 2));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillStyle = PALETTE.accent;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-8, 8);
        ctx.lineTo(-8, -8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.font = `600 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.accent;
        ctx.fillText(target.name, cx, cy + 26);
      }
    }
  }

  function drawMinimap(state) {
    const sx = MAP_W / WORLD.width;
    const sy = MAP_H / WORLD.height;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(MAP_X, MAP_Y, MAP_W, MAP_H);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(MAP_X + 0.5, MAP_Y + 0.5, MAP_W, MAP_H);
    ctx.font = `700 10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('CHART', MAP_X + 6, MAP_Y + 13);
    for (const body of state.bodies) {
      ctx.fillStyle = body.color;
      ctx.beginPath();
      ctx.arc(MAP_X + body.x * sx, MAP_Y + body.y * sy, body.surveyed ? 2.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (body.surveyed) {
        ctx.strokeStyle = PALETTE.good;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(MAP_X + body.x * sx, MAP_Y + body.y * sy, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = PALETTE.station;
    ctx.fillRect(MAP_X + state.station.x * sx - 3, MAP_Y + state.station.y * sy - 3, 6, 6);
    // Viewport rectangle.
    const cam = camera(state.ship);
    ctx.strokeStyle = 'rgba(232,238,247,0.5)';
    ctx.strokeRect(MAP_X + cam.x * sx, MAP_Y + cam.y * sy, VIEW.width * sx, VIEW.height * sy);
    // Ship.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(MAP_X + state.ship.x * sx, MAP_Y + state.ship.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(4, 6, 12, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText(title, VIEW.width / 2, 250);
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 300 + i * 28);
    });
  }

  function formatClock(time) {
    const total = Math.floor(time);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  /** Split a long line into lines of at most `width` characters, on word breaks. */
  function wrapText(text, width) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      if (line.length + word.length + 1 > width && line.length > 0) {
        lines.push(line);
        line = word;
      } else {
        line = line.length === 0 ? word : `${line} ${word}`;
      }
    }
    if (line.length > 0) lines.push(line);
    return lines;
  }

  /** Paint one frame. `ui` carries the frame's transient view state. */
  function draw(state, screen, best, ui) {
    const cam = camera(state.ship);
    drawBackground(cam, state.time);
    drawNebulas(state, cam);
    drawStars(state, cam, state.time);
    for (const body of state.bodies) drawPlanet(body, cam, state.time);
    drawStation(state.station, cam, state.time);
    for (const rock of state.asteroids) drawAsteroid(rock, cam);
    drawShip(state, cam, ui);
    if (screen === SCREEN_TITLE) {
      overlay('VERIDIA REACH', [
        'A Starlight Survey  •  chart all 8 planets of the Reach',
        'Thrust with WASD or arrows — click anywhere to set a nav beacon.',
        'Hold E beside a world to survey it. Mind your fuel: Haven Ring refuels you.',
        'Dodge the asteroids. Bank credits, fill the cargo hold, finish the chart.',
        '',
        'Press SPACE or click to launch',
      ], PALETTE.accent);
      if (best > 0) {
        ctx.font = `13px ${FONT}`;
        ctx.fillStyle = PALETTE.muted;
        ctx.fillText(`Best survey so far: ${best} credits banked`, VIEW.width / 2, 300 + 6 * 28);
      }
      return;
    }
    drawHud(state, ui);
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or click to keep flying.'], PALETTE.text);
    } else if (screen === SCREEN_COMPLETE) {
      const cargo = Object.entries(state.cargo).map(([k, v]) => `${v} ${k}`).join('  •  ') || '—';
      const lines = [
        `All 8 planets surveyed in ${formatClock(state.time)}.`,
        `Credits banked: ${Math.round(state.credits)}`,
        'Cargo:',
        ...wrapText(cargo, 72),
        `Fuel refuelled at Haven Ring: ${Math.round(state.refuelled)} units.`,
        '',
        'Press SPACE or click to survey the Reach again.',
      ];
      overlay('STAR CHART COMPLETE', lines, PALETTE.good);
    } else if (screen === SCREEN_FAILED) {
      overlay('AURORA LOST', [
        'The hull gave out among the asteroids.',
        `Planets surveyed: ${state.surveyedPlanets}/8   •   Credits banked: ${Math.round(state.credits)}`,
        '',
        'Press SPACE or click to launch a new survey.',
      ], PALETTE.bad);
    }
  }

  return { draw };
}
