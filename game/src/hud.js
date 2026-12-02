// HUD, menus, countdown, pause and results overlays.
import { VIEW_W, VIEW_H, clamp, roundRect } from './road.js';
import { TRACKS } from './tracks.js';
import { PLAYER_CARS, drawCar } from './cars.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';

export function formatTime(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(8,12,24,${alpha})`;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 900) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = `600 ${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'left', 600);
      line = word;
      yy += lineH;
    } else {
      line = trial;
    }
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', 600);
  return yy;
}

export function menuRegions() {
  const regions = [];
  for (let i = 0; i < 3; i++) {
    regions.push({ id: `track-${i}`, x: 66 + i * 404, y: 126, w: 368, h: 172 });
    regions.push({ id: `car-${i}`, x: 66 + i * 404, y: 326, w: 368, h: 212 });
  }
  regions.push({ id: 'start', x: 470, y: 562, w: 340, h: 64 });
  return regions;
}

export function resultsRegions() {
  return [
    { id: 'again', x: 402, y: 586, w: 220, h: 54 },
    { id: 'menu', x: 658, y: 586, w: 220, h: 54 },
  ];
}

export function pauseRegions() {
  return [
    { id: 'resume', x: 490, y: 318, w: 300, h: 54 },
    { id: 'restart', x: 490, y: 388, w: 300, h: 54 },
    { id: 'menu', x: 490, y: 458, w: 300, h: 54 },
  ];
}

function button(ctx, region, label, primary = false) {
  const grad = ctx.createLinearGradient(0, region.y, 0, region.y + region.h);
  if (primary) {
    grad.addColorStop(0, '#f43f5e');
    grad.addColorStop(1, '#be123c');
  } else {
    grad.addColorStop(0, 'rgba(51,65,85,0.95)');
    grad.addColorStop(1, 'rgba(30,41,59,0.95)');
  }
  ctx.fillStyle = grad;
  roundRect(ctx, region.x, region.y, region.w, region.h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, region.x, region.y, region.w, region.h, 14);
  ctx.stroke();
  text(ctx, label, region.x + region.w / 2, region.y + region.h / 2 + 1, 25, '#ffffff', 'center');
}

function statBar(ctx, x, y, w, label, value, color) {
  text(ctx, label, x, y, 13, '#cbd5e1', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x + 62, y - 6, w - 62, 12, 6);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + 62, y - 6, (w - 62) * clamp(value, 0, 1), 12, 6);
  ctx.fill();
}

export function drawMenu(ctx, game) {
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  shade.addColorStop(0, 'rgba(4,8,20,0.58)');
  shade.addColorStop(0.5, 'rgba(4,8,20,0.42)');
  shade.addColorStop(1, 'rgba(4,8,20,0.78)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  text(ctx, 'APEX HORIZON GP', VIEW_W / 2, 52, 54, '#ffffff', 'center');
  text(ctx, '3 CIRCUITS · 3 CARS · 8 RACERS · 3 LAPS', VIEW_W / 2, 92, 17, '#fda4af', 'center', 800);

  const regions = menuRegions();
  TRACKS.forEach((track, i) => {
    const r = regions[i * 2];
    const selected = game.trackIndex === i;
    panel(ctx, r.x, r.y, r.w, r.h, selected ? 0.78 : 0.6);
    if (selected) {
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 3.5;
      roundRect(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.stroke();
    }
    // Mini circuit preview: sky, sun and a road rushing to the horizon.
    ctx.save();
    roundRect(ctx, r.x + 12, r.y + 12, r.w - 24, 76, 10);
    ctx.clip();
    const pal = track.palette;
    const sky = ctx.createLinearGradient(0, r.y + 12, 0, r.y + 88);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(1, pal.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(r.x + 12, r.y + 12, r.w - 24, 76);
    ctx.fillStyle = pal.sun;
    ctx.beginPath();
    ctx.arc(r.x + r.w - 58, r.y + 36, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.groundLight;
    ctx.fillRect(r.x + 12, r.y + 58, r.w - 24, 30);
    ctx.fillStyle = pal.roadLight;
    ctx.beginPath();
    ctx.moveTo(r.x + r.w / 2 - 86, r.y + 88);
    ctx.lineTo(r.x + r.w / 2 - 13, r.y + 56);
    ctx.lineTo(r.x + r.w / 2 + 22, r.y + 56);
    ctx.lineTo(r.x + r.w / 2 + 112, r.y + 88);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(r.x + r.w / 2 + 4, r.y + 57);
    ctx.lineTo(r.x + r.w / 2 + 13, r.y + 88);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    text(ctx, track.name, r.x + 18, r.y + 108, 24, '#ffffff');
    text(ctx, track.place, r.x + r.w - 18, r.y + 108, 14, '#fda4af', 'right', 800);
    wrap(ctx, track.blurb, r.x + 18, r.y + 134, r.w - 36, 14, '#dbeafe', 18);
    if (selected) text(ctx, '✓ SELECTED', r.x + 26, r.y + 30, 13, '#ffffff', 'left');
  });

  PLAYER_CARS.forEach((car, i) => {
    const r = regions[i * 2 + 1];
    const selected = game.carIndex === i;
    panel(ctx, r.x, r.y, r.w, r.h, selected ? 0.78 : 0.6);
    if (selected) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      roundRect(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.stroke();
    }
    drawCar(ctx, r.x + 104, r.y + 104, 172, car, {});
    text(ctx, car.name, r.x + 196, r.y + 34, 24, '#ffffff');
    text(ctx, `${car.topKmh} km/h`, r.x + 196, r.y + 62, 16, '#7dd3fc', 'left', 800);
    wrap(ctx, car.blurb, r.x + 196, r.y + 86, r.w - 212, 13.5, '#dbeafe', 17);
    statBar(ctx, r.x + 20, r.y + 136, r.w - 40, 'SPEED', car.topKmh / 330, '#fb7185');
    statBar(ctx, r.x + 20, r.y + 162, r.w - 40, 'ACCEL', car.accel, '#facc15');
    statBar(ctx, r.x + 20, r.y + 188, r.w - 40, 'GRIP', car.grip, '#38bdf8');
  });

  button(ctx, regions[6], '🏁  START RACE', true);
  text(ctx, 'WASD / Arrows drive · Space drift · Shift nitro · P pause · R reset · M mute · Click cards or hold screen sides to steer',
    VIEW_W / 2, 664, 15.5, '#e2e8f0', 'center', 700);
  text(ctx, 'Beat 7 rivals over 3 laps. Brake for corners — grass and gravel are slow.',
    VIEW_W / 2, 692, 14, '#94a3b8', 'center', 600);
}

function drawMinimap(ctx, game) {
  const x = 24; const y = 478; const w = 214; const h = 218;
  panel(ctx, x, y, w, h, 0.58);
  text(ctx, game.track.def.name.toUpperCase(), x + w / 2, y + 22, 13.5, '#e2e8f0', 'center', 800);
  const pts = game.track.minimap;
  const px = (p) => x + 22 + p.x * (w - 44);
  const py = (p) => y + 42 + p.y * (h - 64);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p), py(p)) : ctx.lineTo(px(p), py(p))));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p), py(p)) : ctx.lineTo(px(p), py(p))));
  ctx.closePath(); ctx.stroke();
  // Finish marker: chequered square at the start point.
  const fp = pts[0];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111827';
      ctx.fillRect(px(fp) - 7 + c * 7, py(fp) - 7 + r * 7, 7, 7);
    }
  }
  const dotFor = (total) => {
    const frac = (((total % game.track.length) + game.track.length) % game.track.length) / game.track.length;
    return pts[Math.floor(frac * pts.length) % pts.length];
  };
  for (const rival of game.rivals) {
    const p = dotFor(rival.total);
    ctx.fillStyle = rival.def.body;
    ctx.beginPath(); ctx.arc(px(p), py(p), 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  const pp = dotFor(game.total);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(pp), py(pp), 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = game.car.body;
  ctx.beginPath(); ctx.arc(px(pp), py(pp), 5.5, 0, Math.PI * 2); ctx.fill();
}

function drawSpeedometer(ctx, game) {
  const x = 1006; const y = 478; const w = 250; const h = 218;
  panel(ctx, x, y, w, h, 0.58);
  const kmh = Math.round(game.speed / game.car.maxSpeed * game.car.topKmh
    * (game.boosting ? 1.12 : 1));
  const cx = x + w / 2;
  const cy = y + 104;
  const radius = 78;
  const startA = Math.PI * 0.78;
  const endA = Math.PI * 2.22;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.arc(cx, cy, radius, startA, endA); ctx.stroke();
  const frac = clamp(kmh / 340, 0, 1);
  ctx.strokeStyle = game.boosting ? '#38bdf8' : '#fb7185';
  ctx.beginPath(); ctx.arc(cx, cy, radius, startA, startA + (endA - startA) * frac); ctx.stroke();
  const needleA = startA + (endA - startA) * frac;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needleA) * (radius - 16), cy + Math.sin(needleA) * (radius - 16));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
  text(ctx, String(kmh), cx, cy + 40, 46, '#ffffff', 'center');
  text(ctx, 'km/h', cx + 58, cy + 48, 16, '#cbd5e1', 'left', 800);
  // Nitro meter.
  text(ctx, 'NITRO', x + 22, y + h - 24, 13, '#7dd3fc', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x + 82, y + h - 31, w - 104, 14, 7);
  ctx.fill();
  const nitroGrad = ctx.createLinearGradient(x + 82, 0, x + w - 22, 0);
  nitroGrad.addColorStop(0, '#0284c7');
  nitroGrad.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = nitroGrad;
  if (game.nitro > 0.5) {
    roundRect(ctx, x + 82, y + h - 31, (w - 104) * clamp(game.nitro / 100, 0, 1), 14, 7);
    ctx.fill();
  }
}

export function drawHUD(ctx, game) {
  // Lap + position, top left.
  panel(ctx, 24, 20, 248, 112, 0.58);
  text(ctx, 'LAP', 44, 52, 17, '#fda4af', 'left', 800);
  text(ctx, `${Math.min(game.lap, game.laps)}/${game.laps}`, 104, 54, 48, '#ffffff');
  text(ctx, 'POS', 44, 102, 17, '#7dd3fc', 'left', 800);
  text(ctx, `${game.positionRank}/8`, 104, 104, 38, '#ffffff');

  // Race clock, top right.
  panel(ctx, 1006, 20, 250, 112, 0.58);
  text(ctx, 'TIME', 1026, 46, 15, '#fda4af', 'left', 800);
  text(ctx, formatTime(game.raceTime), 1236, 48, 34, '#ffffff', 'right');
  text(ctx, 'BEST LAP', 1026, 88, 15, '#7dd3fc', 'left', 800);
  text(ctx, formatTime(game.bestLap), 1236, 90, 27, '#ffffff', 'right');
  text(ctx, `LAP TIME ${formatTime(game.lapTime)}`, 1236, 116, 14, '#cbd5e1', 'right', 700);

  drawMinimap(ctx, game);
  drawSpeedometer(ctx, game);

  if (game.message && game.messageT > 0) {
    const label = game.message;
    ctx.font = `900 40px ${FONT}`;
    const w = ctx.measureText(label).width + 64;
    panel(ctx, VIEW_W / 2 - w / 2, 34, w, 66, 0.66);
    text(ctx, label, VIEW_W / 2, 68, 40, '#ffffff', 'center');
  }

  if (game.state === 'countdown') {
    panel(ctx, VIEW_W / 2 - 190, 118, 380, 92, 0.66);
    for (let i = 0; i < 5; i++) {
      const lx = VIEW_W / 2 + (i - 2) * 64;
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(lx, 156, 25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < game.countdownLights ? '#ef4444' : '#3f3f46';
      ctx.beginPath(); ctx.arc(lx, 156, 19, 0, Math.PI * 2); ctx.fill();
      if (i < game.countdownLights) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath(); ctx.arc(lx - 6, 149, 6, 0, Math.PI * 2); ctx.fill();
      }
    }
    text(ctx, 'GET READY…', VIEW_W / 2, 194, 16, '#e2e8f0', 'center', 800);
  }

  text(ctx, 'WASD drive · Space drift · Shift nitro · P pause',
    VIEW_W / 2, VIEW_H - 14, 13.5, 'rgba(255,255,255,0.78)', 'center', 700);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4,8,20,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 430, 196, 420, 348, 0.82);
  text(ctx, 'PAUSED', VIEW_W / 2, 252, 46, '#ffffff', 'center');
  const [resume, restart, menu] = pauseRegions();
  button(ctx, resume, '▶  RESUME', true);
  button(ctx, restart, '↻  RESTART RACE');
  button(ctx, menu, '☰  MAIN MENU');
}

export function drawResults(ctx, game) {
  ctx.fillStyle = 'rgba(4,8,20,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 330, 56, 620, 606, 0.84);
  const place = game.finalPosition || game.positionRank;
  const medal = place === 1 ? '🏆' : place === 2 ? '🥈' : place === 3 ? '🥉' : '🏁';
  text(ctx, `${medal} FINISH — P${place}`, VIEW_W / 2, 104, 44, '#ffffff', 'center');
  text(ctx, `${game.track.def.name} · ${game.car.name} · Best lap ${formatTime(game.bestLap)}`,
    VIEW_W / 2, 142, 16, '#cbd5e1', 'center', 700);
  const rows = game.standings || [];
  rows.forEach((row, i) => {
    const y = 186 + i * 47;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(244,63,94,0.30)';
      roundRect(ctx, 362, y - 20, 556, 42, 10);
      ctx.fill();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      roundRect(ctx, 362, y - 20, 556, 42, 10);
      ctx.stroke();
    }
    text(ctx, `${i + 1}`, 392, y, 24, i < 3 ? '#facc15' : '#e2e8f0', 'center');
    ctx.fillStyle = row.color;
    roundRect(ctx, 420, y - 11, 34, 22, 6);
    ctx.fill();
    text(ctx, row.isPlayer ? `${row.name} (YOU)` : row.name, 468, y, 21,
      row.isPlayer ? '#ffffff' : '#e2e8f0');
    text(ctx, formatTime(row.time), 896, y, 21, '#ffffff', 'right');
  });
  const [again, menu] = resultsRegions();
  button(ctx, again, '↻  RACE AGAIN', true);
  button(ctx, menu, '☰  MAIN MENU');
}
