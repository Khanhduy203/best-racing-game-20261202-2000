// Scene renderer: sky, parallax backdrop, pseudo-3D road, scenery,
// rival cars, the finish gantry, particles and the player car.
import {
  VIEW_W, VIEW_H, SEG_LEN, ROAD_WIDTH, CAM_HEIGHT, CAM_DEPTH, PLAYER_Z,
  DRAW_DISTANCE, FOG_DENSITY, CAR_WORLD_W, clamp, lerp, project,
  findSegment, exponentialFog, polygon, roundRect, mulberry32,
} from './road.js';
import { drawCar } from './cars.js';

const SPRITE_SIZE = {
  palm: [1150, 1.65], tree: [1250, 1.3], pine: [1050, 1.85],
  building: [1950, 1.95], tower: [1450, 2.6], lamp: [520, 2.5],
  sign: [950, 0.95], chevron: [820, 0.72], rock: [950, 0.55],
  umbrella: [1050, 0.85], cabin: [1900, 0.82], grandstand: [3800, 0.5],
};

function drawSky(ctx, game) {
  const pal = game.track.def.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = pal.groundDark;
  ctx.fillRect(0, VIEW_H * 0.52, VIEW_W, VIEW_H * 0.48);

  const night = game.track.def.id === 'neon-harbor';
  if (night) {
    const rand = mulberry32(777);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 130; i++) {
      const sx = rand() * VIEW_W;
      const sy = rand() * VIEW_H * 0.42;
      const r = rand() * 1.6 + 0.4;
      ctx.globalAlpha = 0.35 + rand() * 0.65;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun / moon with glow, drifting slowly against the curves.
  const sunX = VIEW_W * 0.72 - (game.skyOffset % 240);
  const sunY = night ? 108 : game.track.def.id === 'alpine-sunset' ? 252 : 118;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, pal.sunGlow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, night ? 34 : 44, 0, Math.PI * 2); ctx.fill();
  if (night) {
    ctx.fillStyle = pal.skyMid;
    ctx.beginPath(); ctx.arc(sunX + 16, sunY - 8, 30, 0, Math.PI * 2); ctx.fill();
  }

  drawBackdrop(ctx, game, pal, night);
}

function drawBackdrop(ctx, game, pal, night) {
  const horizon = VIEW_H * 0.545;
  const farOff = ((game.skyOffset * 0.35) % 360 + 360) % 360;
  const midOff = ((game.hillOffset * 0.7) % 300 + 300) % 300;

  if (game.track.def.id === 'azure-coast') {
    // Sea band glittering behind the circuit.
    const sea = ctx.createLinearGradient(0, horizon - 58, 0, horizon + 6);
    sea.addColorStop(0, '#37c6e8');
    sea.addColorStop(1, pal.sea);
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon - 58, VIEW_W, 64);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const y = horizon - 50 + (i * 37) % 52;
      const x = ((i * 173 - game.skyOffset * 0.5) % (VIEW_W + 120) + VIEW_W + 120) % (VIEW_W + 120) - 60;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 34, y); ctx.stroke();
    }
  }

  // Far ridge / skyline.
  ctx.fillStyle = pal.far;
  ctx.beginPath();
  ctx.moveTo(-360, horizon);
  for (let x = -360; x <= VIEW_W + 360; x += 120) {
    const peak = night
      ? 60 + ((x * 7919) % 130 + 130) % 130
      : 56 + Math.abs(Math.sin((x + farOff) * 0.008)) * 96;
    ctx.lineTo(x - farOff + 60, horizon - peak);
    ctx.lineTo(x - farOff + 120, horizon - (night ? peak * 0.92 : 22));
  }
  ctx.lineTo(VIEW_W + 360, horizon);
  ctx.closePath();
  ctx.fill();
  if (night) {
    // Lit windows on the skyline.
    const rand = mulberry32(4242);
    for (let i = 0; i < 220; i++) {
      const wx = rand() * VIEW_W;
      const wy = horizon - 18 - rand() * 150;
      ctx.fillStyle = rand() < 0.25 ? 'rgba(103,232,249,0.9)' : 'rgba(253,224,71,0.85)';
      ctx.fillRect(wx, wy, 3, 4);
    }
  } else if (game.track.def.id === 'alpine-sunset') {
    ctx.fillStyle = 'rgba(255,244,230,0.9)';
    for (let x = -360; x <= VIEW_W + 360; x += 120) {
      const peak = 56 + Math.abs(Math.sin((x + farOff) * 0.008)) * 96;
      const px = x - farOff + 60;
      ctx.beginPath();
      ctx.moveTo(px - 15, horizon - peak + 24);
      ctx.lineTo(px, horizon - peak);
      ctx.lineTo(px + 15, horizon - peak + 24);
      ctx.lineTo(px + 5, horizon - peak + 17);
      ctx.lineTo(px, horizon - peak + 25);
      ctx.lineTo(px - 6, horizon - peak + 16);
      ctx.closePath(); ctx.fill();
    }
  }

  // Near hills.
  ctx.fillStyle = pal.mid;
  ctx.beginPath();
  ctx.moveTo(-300, horizon + 8);
  for (let x = -300; x <= VIEW_W + 300; x += 50) {
    const y = horizon - 12 - Math.abs(Math.sin((x + midOff) * 0.016)) * 54;
    ctx.lineTo(x - midOff + 25, y);
    ctx.lineTo(x - midOff + 50, horizon + 8);
  }
  ctx.lineTo(VIEW_W + 300, horizon + 8);
  ctx.closePath();
  ctx.fill();
}

function renderSegment(ctx, pal, x1, y1, w1, x2, y2, w2, band, isFinish) {
  ctx.fillStyle = band ? pal.groundDark : pal.groundLight;
  ctx.fillRect(0, y2, VIEW_W, y1 - y2);
  const r1 = w1 * 1.16;
  const r2 = w2 * 1.16;
  polygon(ctx, x1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - r2, y2,
    band ? pal.rumbleDark : pal.rumbleLight);
  polygon(ctx, x1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + r2, y2,
    band ? pal.rumbleDark : pal.rumbleLight);
  polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2,
    band ? pal.roadDark : pal.roadLight);
  if (isFinish) {
    drawChecker(ctx, x1, y1, w1, x2, y2, w2);
  } else if (!band) {
    const lw1 = Math.max(1, w1 * 0.018);
    const lw2 = Math.max(1, w2 * 0.018);
    for (const laneX of [-1 / 3, 1 / 3]) {
      polygon(ctx,
        x1 + laneX * w1 * 2 - lw1, y1, x1 + laneX * w1 * 2 + lw1, y1,
        x2 + laneX * w2 * 2 + lw2, y2, x2 + laneX * w2 * 2 - lw2, y2, pal.lane);
    }
  }
}

// Chequered start/finish paint across the road surface.
function drawChecker(ctx, x1, y1, w1, x2, y2, w2) {
  const cols = 8;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    const t0 = r / rows;
    const t1 = (r + 1) / rows;
    const ya = lerp(y1, y2, t0);
    const yb = lerp(y1, y2, t1);
    const xa = lerp(x1, x2, t0);
    const xb = lerp(x1, x2, t1);
    const wa = lerp(w1, w2, t0);
    const wb = lerp(w1, w2, t1);
    for (let c = 0; c < cols; c++) {
      if ((c + r) % 2 !== 0) continue;
      const f0 = -1 + (c / cols) * 2;
      const f1 = -1 + ((c + 1) / cols) * 2;
      polygon(ctx,
        xa + f0 * wa, ya, xa + f1 * wa, ya,
        xb + f1 * wb, yb, xb + f0 * wb, yb, '#f8fafc');
    }
    // Dark squares are the road showing through; paint them for contrast.
    for (let c = 0; c < cols; c++) {
      if ((c + r) % 2 === 0) continue;
      const f0 = -1 + (c / cols) * 2;
      const f1 = -1 + ((c + 1) / cols) * 2;
      polygon(ctx,
        xa + f0 * wa, ya, xa + f1 * wa, ya,
        xb + f1 * wb, yb, xb + f0 * wb, yb, '#15181f');
    }
  }
}

function drawScenery(ctx, sprite, x, groundY, w, game, segIndex) {
  const h = w * (SPRITE_SIZE[sprite.type]?.[1] || 1);
  const rand = mulberry32(segIndex * 131 + sprite.type.length * 17);
  const variant = rand();
  ctx.save();
  ctx.translate(x, groundY);
  switch (sprite.type) {
    case 'palm': {
      ctx.strokeStyle = '#8a5a33';
      ctx.lineWidth = Math.max(2, w * 0.07);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(w * 0.10, -h * 0.55, w * 0.22, -h * 0.92);
      ctx.stroke();
      ctx.strokeStyle = '#1e9e57';
      ctx.lineWidth = Math.max(2, w * 0.055);
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI * (0.08 + i * 0.14);
        ctx.beginPath();
        ctx.moveTo(w * 0.22, -h * 0.92);
        ctx.quadraticCurveTo(
          w * 0.22 + Math.cos(a) * w * 0.34, -h * 0.92 + Math.sin(a) * h * 0.30 - h * 0.10,
          w * 0.22 + Math.cos(a) * w * 0.55, -h * 0.92 + Math.sin(a) * h * 0.34 + h * 0.12);
        ctx.stroke();
      }
      ctx.fillStyle = '#6b4423';
      ctx.beginPath(); ctx.arc(w * 0.18, -h * 0.88, w * 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.27, -h * 0.86, w * 0.055, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'tree': {
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(-w * 0.045, -h * 0.42, w * 0.09, h * 0.42);
      const greens = ['#1f7a3d', '#27964c', '#35b35c'];
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = greens[i % 3];
        const a = (i / 5) * Math.PI * 2 + variant;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * w * 0.20, -h * 0.68 + Math.sin(a) * h * 0.16, w * 0.30, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#2fae57';
      ctx.beginPath(); ctx.arc(0, -h * 0.80, w * 0.32, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'pine': {
      ctx.fillStyle = '#5b3a22';
      ctx.fillRect(-w * 0.04, -h * 0.16, w * 0.08, h * 0.16);
      const tiers = ['#14532d', '#166534', '#15803d', '#16a34a'];
      for (let i = 0; i < 4; i++) {
        const tw = w * (0.95 - i * 0.20);
        const ty = -h * (0.12 + i * 0.21);
        ctx.fillStyle = tiers[i];
        ctx.beginPath();
        ctx.moveTo(-tw / 2, ty);
        ctx.lineTo(0, ty - h * 0.34);
        ctx.lineTo(tw / 2, ty);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,250,240,0.85)';
      ctx.beginPath();
      ctx.moveTo(-w * 0.10, -h * 0.90);
      ctx.lineTo(0, -h * 1.0);
      ctx.lineTo(w * 0.10, -h * 0.90);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'building':
    case 'tower': {
      const tones = ['#1c2450', '#232c5e', '#171d42', '#2a2158'];
      ctx.fillStyle = tones[Math.floor(variant * tones.length)];
      ctx.fillRect(-w / 2, -h, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(-w / 2, -h, w * 0.16, h);
      const cols = Math.max(3, Math.floor(w / 26));
      const rows = Math.max(4, Math.floor(h / 30));
      const neon = ['#67e8f9', '#f0abfc', '#fde047', '#a5f3fc'];
      for (let cx = 0; cx < cols; cx++) {
        for (let cy = 0; cy < rows; cy++) {
          const lit = mulberry32(segIndex * 977 + cx * 31 + cy * 57)();
          if (lit < 0.45) continue;
          ctx.fillStyle = neon[Math.floor(lit * 40) % neon.length];
          ctx.globalAlpha = 0.55 + lit * 0.45;
          ctx.fillRect(-w / 2 + (cx + 0.22) * (w / cols), -h + (cy + 0.25) * (h / rows),
            w / cols * 0.52, h / rows * 0.45);
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = variant < 0.5 ? '#e0218a' : '#06b6d4';
      ctx.fillRect(-w / 2, -h - Math.max(2, h * 0.012), w, Math.max(2, h * 0.016));
      break;
    }
    case 'lamp': {
      ctx.strokeStyle = '#3a4157';
      ctx.lineWidth = Math.max(2, w * 0.07);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, -h * 0.94);
      ctx.quadraticCurveTo(0, -h, (sprite.offset < 0 ? 1 : -1) * w * 0.55, -h);
      ctx.stroke();
      const lx = (sprite.offset < 0 ? 1 : -1) * w * 0.55;
      const glow = ctx.createRadialGradient(lx, -h, 2, lx, -h, w * 0.85);
      glow.addColorStop(0, 'rgba(165,243,252,0.75)');
      glow.addColorStop(1, 'rgba(165,243,252,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - w * 0.85, -h - w * 0.85, w * 1.7, w * 1.7);
      ctx.fillStyle = '#e0faff';
      ctx.beginPath(); ctx.arc(lx, -h, Math.max(2.5, w * 0.09), 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'sign': {
      ctx.fillStyle = '#4b5563';
      ctx.fillRect(-w * 0.03, -h * 0.62, w * 0.06, h * 0.62);
      const boards = [['APEX', '#dc2626'], ['GP', '#0ea5e9'], ['TURBO', '#f59e0b'], ['100', '#16a34a']];
      const [label, color] = boards[Math.floor(variant * boards.length)];
      ctx.fillStyle = color;
      roundRect(ctx, -w / 2, -h, w, h * 0.44, w * 0.06);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = Math.max(1.5, w * 0.025);
      roundRect(ctx, -w / 2 + w * 0.04, -h + h * 0.035, w * 0.92, h * 0.37, w * 0.045);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.max(8, w * 0.24)}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, -h * 0.775);
      break;
    }
    case 'chevron': {
      ctx.fillStyle = '#374151';
      ctx.fillRect(-w * 0.035, -h * 0.5, w * 0.07, h * 0.5);
      ctx.fillStyle = '#facc15';
      roundRect(ctx, -w / 2, -h, w, h * 0.55, w * 0.05);
      ctx.fill();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = Math.max(2, w * 0.09);
      ctx.lineCap = 'round';
      const dir = sprite.dir || 1;
      for (const off of [-0.22, 0.08]) {
        ctx.beginPath();
        ctx.moveTo(dir * (off - 0.13) * w, -h * 0.88);
        ctx.lineTo(dir * (off + 0.13) * w, -h * 0.725);
        ctx.lineTo(dir * (off - 0.13) * w, -h * 0.57);
        ctx.stroke();
      }
      break;
    }
    case 'rock': {
      ctx.fillStyle = '#7d8590';
      ctx.beginPath();
      ctx.moveTo(-w / 2, 0);
      ctx.lineTo(-w * 0.30, -h * 0.72);
      ctx.lineTo(-w * 0.02, -h);
      ctx.lineTo(w * 0.34, -h * 0.66);
      ctx.lineTo(w / 2, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#9aa3ad';
      ctx.beginPath();
      ctx.moveTo(-w * 0.02, -h);
      ctx.lineTo(w * 0.34, -h * 0.66);
      ctx.lineTo(w * 0.10, -h * 0.30);
      ctx.lineTo(-w * 0.16, -h * 0.52);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'umbrella': {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = Math.max(2, w * 0.035);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.08, -h * 0.78); ctx.stroke();
      const cols = variant < 0.5 ? ['#ef4444', '#ffffff'] : ['#0ea5e9', '#ffffff'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = cols[i % 2];
        ctx.beginPath();
        ctx.moveTo(w * 0.08, -h * 0.98);
        ctx.arc(w * 0.08, -h * 0.78, w * 0.52, Math.PI + (i / 6) * Math.PI, Math.PI + ((i + 1) / 6) * Math.PI);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'cabin': {
      ctx.fillStyle = '#7c4a2d';
      ctx.fillRect(-w / 2, -h * 0.62, w, h * 0.62);
      ctx.fillStyle = '#4a2c17';
      ctx.beginPath();
      ctx.moveTo(-w * 0.58, -h * 0.62);
      ctx.lineTo(0, -h);
      ctx.lineTo(w * 0.58, -h * 0.62);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd97a';
      ctx.fillRect(-w * 0.32, -h * 0.48, w * 0.20, h * 0.24);
      ctx.fillRect(w * 0.14, -h * 0.48, w * 0.20, h * 0.24);
      ctx.fillStyle = '#3b2413';
      ctx.fillRect(-w * 0.07, -h * 0.44, w * 0.14, h * 0.44);
      break;
    }
    case 'grandstand': {
      // Tiered stand with a crowd speckle and a roof.
      ctx.fillStyle = '#2f3a52';
      ctx.fillRect(-w / 2, -h * 0.86, w, h * 0.86);
      const crowd = mulberry32(segIndex * 613 + (sprite.offset < 0 ? 7 : 13));
      const dots = ['#f8fafc', '#fca5a5', '#93c5fd', '#fde68a', '#86efac', '#f0abfc'];
      const count = Math.floor(clamp(w * 0.55, 30, 260));
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = dots[Math.floor(crowd() * dots.length)];
        ctx.fillRect(-w / 2 + crowd() * w, -h * 0.82 + crowd() * h * 0.72,
          Math.max(2, w * 0.012), Math.max(2, w * 0.012));
      }
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-w * 0.55, -h * 0.86);
      ctx.lineTo(-w * 0.46, -h * 1.06);
      ctx.lineTo(w * 0.46, -h * 1.06);
      ctx.lineTo(w * 0.55, -h * 0.86);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.max(9, w * 0.055)}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (w > 240) ctx.fillText('APEX HORIZON GP', 0, -h * 0.955);
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

// Overhead start/finish gantry with chequered banner.
function drawGantry(ctx, seg, game) {
  const { x, y, w } = seg.p1.screen;
  if (w < 26) return;
  const postX = w * 1.24;
  const topY = y - w * 0.98;
  const bannerH = Math.max(14, w * 0.30);
  ctx.save();
  // Posts with truss diagonals.
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = Math.max(2, w * 0.045);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * postX, y);
    ctx.lineTo(x + side * postX, topY);
    ctx.stroke();
    ctx.lineWidth = Math.max(1, w * 0.018);
    for (let i = 0; i < 4; i++) {
      const y0 = lerp(y, topY, i / 4);
      const y1 = lerp(y, topY, (i + 1) / 4);
      ctx.beginPath();
      ctx.moveTo(x + side * postX - w * 0.07, y0);
      ctx.lineTo(x + side * postX + w * 0.07, y1);
      ctx.stroke();
    }
    ctx.lineWidth = Math.max(2, w * 0.045);
  }
  // Banner body.
  const bx = x - postX;
  const bw = postX * 2;
  const bannerGrad = ctx.createLinearGradient(0, topY, 0, topY + bannerH);
  bannerGrad.addColorStop(0, '#111827');
  bannerGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = bannerGrad;
  roundRect(ctx, bx, topY, bw, bannerH, Math.min(10, bannerH * 0.22));
  ctx.fill();
  // Chequered strips top and bottom of the banner.
  const sq = bannerH * 0.20;
  for (const stripY of [topY, topY + bannerH - sq]) {
    const cols = Math.floor(bw / sq);
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = c % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.fillRect(bx + c * sq, stripY, sq + 1, sq);
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(11, bannerH * 0.42)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ FINISH ★', x, topY + bannerH * 0.52);
  ctx.restore();
}

// Floating name plate over a nearby rival, so the pack reads as named
// racers you are hunting down rather than anonymous traffic.
function drawRivalTag(ctx, cx, groundY, carW, rival) {
  const label = rival.name.toUpperCase();
  const fontPx = clamp(carW * 0.078, 11, 17);
  ctx.font = `900 ${fontPx}px "Trebuchet MS", sans-serif`;
  const textW = ctx.measureText(label).width;
  const padX = fontPx * 0.85;
  const plateW = textW + padX * 2 + fontPx * 0.9;
  const plateH = fontPx * 1.72;
  const plateX = clamp(cx - plateW / 2, 6, VIEW_W - plateW - 6);
  const plateY = groundY - carW * 0.66 - plateH;
  ctx.fillStyle = 'rgba(6,10,22,0.72)';
  roundRect(ctx, plateX, plateY, plateW, plateH, plateH / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, plateX, plateY, plateW, plateH, plateH / 2);
  ctx.stroke();
  ctx.fillStyle = rival.def.body;
  ctx.beginPath();
  ctx.arc(plateX + padX * 0.82, plateY + plateH / 2, fontPx * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, plateX + padX + fontPx * 0.55, plateY + plateH / 2 + 0.5);
  // Little stem tying the plate to the rear wing.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, plateY + plateH);
  ctx.lineTo(cx, plateY + plateH + carW * 0.045);
  ctx.stroke();
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const t = p.life / p.maxLife;
    ctx.globalAlpha = clamp(t, 0, 1) * p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, game) {
  const { segments, length: trackLength } = game.track;
  const pal = game.track.def.palette;
  drawSky(ctx, game);

  const baseSegment = findSegment(segments, game.position);
  const basePercent = (game.position % SEG_LEN) / SEG_LEN;
  const playerSegment = findSegment(segments, game.position + PLAYER_Z);
  const playerPercent = ((game.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);

  // Rivals grouped by segment for the back-to-front pass.
  const rivalsBySegment = new Map();
  for (const rival of game.rivals) {
    const z = ((rival.total % trackLength) + trackLength) % trackLength;
    const idx = Math.floor(z / SEG_LEN) % segments.length;
    if (!rivalsBySegment.has(idx)) rivalsBySegment.set(idx, []);
    rivalsBySegment.get(idx).push(rival);
  }

  let maxy = VIEW_H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const drawn = [];
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const segment = segments[(baseSegment.index + n) % segments.length];
    segment.looped = segment.index < baseSegment.index;
    segment.fog = 1 - exponentialFog(n / DRAW_DISTANCE, FOG_DENSITY);
    segment.clip = maxy;
    const camZ = game.position - (segment.looped ? trackLength : 0);
    project(segment.p1, game.playerX * ROAD_WIDTH - x, CAM_HEIGHT + playerY, camZ);
    project(segment.p2, game.playerX * ROAD_WIDTH - x - dx, CAM_HEIGHT + playerY, camZ);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= CAM_DEPTH
      || segment.p2.screen.y >= segment.p1.screen.y
      || segment.p2.screen.y >= maxy) {
      continue;
    }
    renderSegment(ctx, pal,
      segment.p1.screen.x, segment.p1.screen.y, segment.p1.screen.w,
      segment.p2.screen.x, segment.p2.screen.y, segment.p2.screen.w,
      segment.band, segment.index <= 1);
    if (segment.fog > 0.02) {
      ctx.globalAlpha = segment.fog * 0.92;
      ctx.fillStyle = pal.fog;
      ctx.fillRect(0, segment.p2.screen.y, VIEW_W, segment.p1.screen.y - segment.p2.screen.y);
      ctx.globalAlpha = 1;
    }
    drawn.push(segment);
    maxy = segment.p1.screen.y;
  }

  // Back-to-front: scenery, gantry, then rival cars.
  for (let i = drawn.length - 1; i >= 0; i--) {
    const segment = drawn[i];
    const scale = segment.p1.screen.scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, segment.clip);
    ctx.clip();
    for (const sprite of segment.sprites) {
      const [worldW] = SPRITE_SIZE[sprite.type] || [1000, 1];
      const destW = worldW * scale * VIEW_W / 2;
      if (destW < 3) continue;
      const destX = segment.p1.screen.x + scale * sprite.offset * ROAD_WIDTH * VIEW_W / 2;
      const destY = segment.p1.screen.y;
      if (destX + destW < -80 || destX - destW > VIEW_W + 80) continue;
      ctx.globalAlpha = 1 - segment.fog * 0.88;
      drawScenery(ctx, sprite, destX, destY, destW, game, segment.index);
      ctx.globalAlpha = 1;
    }
    if (segment.index === 0) {
      ctx.globalAlpha = 1 - segment.fog * 0.7;
      drawGantry(ctx, segment, game);
      ctx.globalAlpha = 1;
    }
    const rivals = rivalsBySegment.get(segment.index);
    if (rivals) {
      const sorted = [...rivals].sort((a, b) => b.total - a.total);
      for (const rival of sorted) {
        const destW = CAR_WORLD_W * scale * VIEW_W / 2;
        if (destW < 5) continue;
        const destX = segment.p1.screen.x + scale * rival.offset * ROAD_WIDTH * VIEW_W / 2;
        ctx.globalAlpha = 1 - segment.fog * 0.85;
        drawCar(ctx, destX, segment.p1.screen.y, destW, rival.def, {
          steer: rival.steerVis || 0,
          brake: !!rival.braking,
        });
        if (destW >= 120 && game.state !== 'countdown' && game.state !== 'menu') {
          drawRivalTag(ctx, destX, segment.p1.screen.y, destW, rival);
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  drawParticles(ctx, game);

  // Player car: big, centred, leaning with steering and bouncing with speed.
  const speedPct = game.speed / game.car.maxSpeed;
  const bounce = Math.sin(game.time * 31) * speedPct * (game.offroad ? 5 : 1.6);
  const shakeX = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 14 : 0;
  const shakeY = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 8 : 0;
  const carW = 348;
  drawCar(ctx,
    VIEW_W / 2 + game.steerVis * 26 + shakeX,
    VIEW_H - 16 + bounce + shakeY,
    carW, game.car,
    { steer: game.steerVis, brake: game.braking, boost: game.boosting });

  if (game.boosting && game.speed > 1000) {
    ctx.strokeStyle = 'rgba(190,242,255,0.55)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + game.time * 2.2;
      const r0 = 330 + (i % 3) * 46;
      const cx = VIEW_W / 2 + Math.cos(a) * r0;
      const cy = VIEW_H / 2 + Math.sin(a) * r0 * 0.62;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 74, cy + Math.sin(a) * 46);
      ctx.stroke();
    }
  }

  // Soft vignette to seat the HUD.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
