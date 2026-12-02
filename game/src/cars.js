// Car definitions and the procedural rear-view car painter.
import { clamp, roundRect } from './road.js';

export const PLAYER_CARS = [
  {
    id: 'falcon',
    name: 'Falcon GT-R',
    blurb: 'Balanced all-rounder. Friendly everywhere.',
    topKmh: 292, accel: 0.72, grip: 0.74,
    maxSpeed: 11400, accelRate: 3400,
    body: '#e11d48', dark: '#881337', accent: '#fda4af', stripe: '#ffffff',
    spoiler: 0.16, cabin: 0.52, number: '7',
  },
  {
    id: 'viper',
    name: 'Viper Apex',
    blurb: 'Brutal top speed. Corners bite back.',
    topKmh: 318, accel: 0.62, grip: 0.55,
    maxSpeed: 12400, accelRate: 3050,
    body: '#f59e0b', dark: '#92400e', accent: '#fde68a', stripe: '#1f2937',
    spoiler: 0.24, cabin: 0.46, number: '3',
  },
  {
    id: 'lynx',
    name: 'Lynx Evo',
    blurb: 'Grip monster. Launches like a slingshot.',
    topKmh: 272, accel: 0.92, grip: 0.95,
    maxSpeed: 10600, accelRate: 3950,
    body: '#0ea5e9', dark: '#075985', accent: '#bae6fd', stripe: '#0f172a',
    spoiler: 0.11, cabin: 0.58, number: '11',
  },
];

export const RIVALS = [
  { name: 'Mara Voss', body: '#7c3aed', dark: '#4c1d95', accent: '#ddd6fe', stripe: '#ffffff', skill: 0.985, number: '5' },
  { name: 'Kenji Sato', body: '#16a34a', dark: '#14532d', accent: '#bbf7d0', stripe: '#052e16', skill: 0.972, number: '9' },
  { name: 'Lena Falk', body: '#f8fafc', dark: '#64748b', accent: '#e2e8f0', stripe: '#dc2626', skill: 0.965, number: '2' },
  { name: 'Diego Rios', body: '#ea580c', dark: '#7c2d12', accent: '#fed7aa', stripe: '#111827', skill: 0.955, number: '14' },
  { name: 'Aya Noor', body: '#db2777', dark: '#831843', accent: '#fbcfe8', stripe: '#ffffff', skill: 0.947, number: '21' },
  { name: 'Tomas Rey', body: '#334155', dark: '#0f172a', accent: '#94a3b8', stripe: '#38bdf8', skill: 0.938, number: '8' },
  { name: 'Ivy Chen', body: '#65a30d', dark: '#365314', accent: '#d9f99d', stripe: '#fefce8', skill: 0.93, number: '17' },
];

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

// Draw a car from behind. (cx, groundY) is the contact patch centre, w the width.
export function drawCar(ctx, cx, groundY, w, car, opts = {}) {
  const h = w * 0.52;
  const steer = opts.steer || 0;
  const brake = !!opts.brake;
  const boost = !!opts.boost;
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.rotate(steer * 0.045);

  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.015, w * 0.54, h * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  const wheelW = w * 0.17;
  const wheelH = h * 0.42;
  // Wheels with hub detail.
  for (const side of [-1, 1]) {
    const wx = side * w * 0.40 - wheelW / 2;
    ctx.fillStyle = '#111318';
    roundRect(ctx, wx, -wheelH, wheelW, wheelH, wheelW * 0.32);
    ctx.fill();
    ctx.fillStyle = '#2b3038';
    roundRect(ctx, wx + wheelW * 0.18, -wheelH * 0.92, wheelW * 0.64, wheelH * 0.8, wheelW * 0.24);
    ctx.fill();
    ctx.fillStyle = '#c7ccd6';
    ctx.beginPath();
    ctx.arc(wx + wheelW / 2, -wheelH * 0.42, wheelW * 0.20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#596273';
    ctx.beginPath();
    ctx.arc(wx + wheelW / 2, -wheelH * 0.42, wheelW * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main body shell.
  const bodyGrad = ctx.createLinearGradient(0, -h, 0, 0);
  bodyGrad.addColorStop(0, shade(car.body, 42));
  bodyGrad.addColorStop(0.45, car.body);
  bodyGrad.addColorStop(1, shade(car.body, -46));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.50, -h * 0.10);
  ctx.quadraticCurveTo(-w * 0.52, -h * 0.46, -w * 0.42, -h * 0.58);
  ctx.quadraticCurveTo(-w * 0.30, -h * 0.70, -w * 0.16, -h * 0.72);
  ctx.lineTo(w * 0.16, -h * 0.72);
  ctx.quadraticCurveTo(w * 0.30, -h * 0.70, w * 0.42, -h * 0.58);
  ctx.quadraticCurveTo(w * 0.52, -h * 0.46, w * 0.50, -h * 0.10);
  ctx.quadraticCurveTo(w * 0.30, -h * 0.015, 0, -h * 0.015);
  ctx.quadraticCurveTo(-w * 0.30, -h * 0.015, -w * 0.50, -h * 0.10);
  ctx.closePath();
  ctx.fill();

  // Fender flares.
  ctx.fillStyle = shade(car.body, -30);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * w * 0.42, -h * 0.34, w * 0.13, h * 0.24, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cabin glass.
  const cabinW = w * (car.cabin || 0.52);
  const glass = ctx.createLinearGradient(0, -h * 1.02, 0, -h * 0.62);
  glass.addColorStop(0, '#bfe3ff');
  glass.addColorStop(0.35, '#33506e');
  glass.addColorStop(1, '#101c2c');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-cabinW / 2, -h * 0.66);
  ctx.quadraticCurveTo(-cabinW * 0.44, -h * 1.00, -cabinW * 0.22, -h * 1.04);
  ctx.lineTo(cabinW * 0.22, -h * 1.04);
  ctx.quadraticCurveTo(cabinW * 0.44, -h * 1.00, cabinW / 2, -h * 0.66);
  ctx.quadraticCurveTo(0, -h * 0.58, -cabinW / 2, -h * 0.66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(-cabinW * 0.30, -h * 0.68);
  ctx.lineTo(-cabinW * 0.10, -h * 1.01);
  ctx.lineTo(cabinW * 0.04, -h * 1.01);
  ctx.lineTo(-cabinW * 0.10, -h * 0.68);
  ctx.closePath();
  ctx.fill();
  // Roof panel in body colour.
  ctx.fillStyle = shade(car.body, 18);
  roundRect(ctx, -cabinW * 0.30, -h * 1.09, cabinW * 0.60, h * 0.09, h * 0.04);
  ctx.fill();

  // Racing stripe over the deck.
  ctx.fillStyle = car.stripe;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(-w * 0.052, -h * 0.70);
  ctx.lineTo(w * 0.052, -h * 0.70);
  ctx.lineTo(w * 0.078, -h * 0.16);
  ctx.lineTo(-w * 0.078, -h * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Rear wing on struts.
  const wingY = -h * (0.86 + (car.spoiler || 0.16));
  ctx.fillStyle = car.dark;
  for (const side of [-1, 1]) {
    ctx.fillRect(side * w * 0.24 - w * 0.022, wingY + h * 0.05, w * 0.045, -wingY - h * 0.62);
  }
  const wingGrad = ctx.createLinearGradient(0, wingY - h * 0.07, 0, wingY + h * 0.07);
  wingGrad.addColorStop(0, shade(car.dark, 55));
  wingGrad.addColorStop(1, car.dark);
  ctx.fillStyle = wingGrad;
  roundRect(ctx, -w * 0.54, wingY - h * 0.055, w * 1.08, h * 0.11, h * 0.045);
  ctx.fill();
  ctx.fillStyle = car.accent;
  ctx.fillRect(-w * 0.54, wingY + h * 0.028, w * 1.08, h * 0.026);
  for (const side of [-1, 1]) {
    ctx.fillStyle = car.dark;
    roundRect(ctx, side * w * 0.54 - w * 0.018, wingY - h * 0.13, w * 0.036, h * 0.24, w * 0.012);
    ctx.fill();
  }

  // Tail light bar (brightens under braking).
  const lightY = -h * 0.50;
  if (brake) {
    ctx.fillStyle = 'rgba(255,45,45,0.35)';
    roundRect(ctx, -w * 0.46, lightY - h * 0.055, w * 0.92, h * 0.19, h * 0.08);
    ctx.fill();
  }
  ctx.fillStyle = brake ? '#ff2d2d' : '#b91c1c';
  roundRect(ctx, -w * 0.43, lightY, w * 0.30, h * 0.085, h * 0.04);
  ctx.fill();
  roundRect(ctx, w * 0.13, lightY, w * 0.30, h * 0.085, h * 0.04);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-w * 0.43, lightY + h * 0.018, w * 0.30, h * 0.02);
  ctx.fillRect(w * 0.13, lightY + h * 0.018, w * 0.30, h * 0.02);

  // Number roundel.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -h * 0.40, w * 0.085, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.font = `900 ${Math.max(9, w * 0.105)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.number || '', 0, -h * 0.395);

  // Diffuser + exhausts.
  ctx.fillStyle = '#14171d';
  roundRect(ctx, -w * 0.34, -h * 0.17, w * 0.68, h * 0.15, h * 0.04);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = Math.max(1, w * 0.006);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * w * 0.11, -h * 0.16);
    ctx.lineTo(i * w * 0.13, -h * 0.035);
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    const ex = side * w * 0.20;
    if (boost) {
      const flame = ctx.createLinearGradient(ex, -h * 0.08, ex, h * 0.30);
      flame.addColorStop(0, 'rgba(190,242,255,0.95)');
      flame.addColorStop(0.4, 'rgba(56,189,248,0.85)');
      flame.addColorStop(1, 'rgba(37,99,235,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.045, -h * 0.07);
      ctx.lineTo(ex + w * 0.045, -h * 0.07);
      ctx.lineTo(ex, h * (0.26 + Math.random() * 0.10));
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#9aa3b2';
    ctx.beginPath();
    ctx.ellipse(ex, -h * 0.085, w * 0.042, h * 0.038, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1f26';
    ctx.beginPath();
    ctx.ellipse(ex, -h * 0.085, w * 0.026, h * 0.024, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
