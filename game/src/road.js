// Road geometry: segment constants, projection and small math helpers.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per rumble-strip band
export const ROAD_WIDTH = 2100;      // half-width of the road in world units
export const LANES = 3;
export const CAM_HEIGHT = 1150;
export const CAM_DEPTH = 0.84;
export const PLAYER_Z = CAM_HEIGHT * CAM_DEPTH;
export const DRAW_DISTANCE = 165;    // segments rendered ahead
export const FOG_DENSITY = 2.2;
export const CENTRIFUGAL = 0.31;
export const CAR_WORLD_W = 780;      // rival car width in world units

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeIn = (a, b, t) => a + (b - a) * t * t;
export const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half = (w1 + w2) / 2 * pct;
  return Math.abs(x1 - x2) < half;
};

// Deterministic RNG so scenery (and screenshots) are stable between runs.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function increase(start, increment, max) {
  let result = start + increment;
  while (result >= max) result -= max;
  while (result < 0) result += max;
  return result;
}

export function exponentialFog(distance, density) {
  return 1 / Math.pow(Math.E, distance * distance * density);
}

// Project a world point into screen space (classic pseudo-3D projection).
export function project(point, cameraX, cameraY, cameraZ) {
  point.camera.x = (point.world.x || 0) - cameraX;
  point.camera.y = (point.world.y || 0) - cameraY;
  point.camera.z = (point.world.z || 0) - cameraZ;
  point.screen.scale = CAM_DEPTH / Math.max(1, point.camera.z);
  point.screen.x = Math.round(VIEW_W / 2 + point.screen.scale * point.camera.x * VIEW_W / 2);
  point.screen.y = Math.round(VIEW_H / 2 - point.screen.scale * point.camera.y * VIEW_H / 2);
  point.screen.w = Math.round(point.screen.scale * ROAD_WIDTH * VIEW_W / 2);
}

export function findSegment(segments, z) {
  const n = segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return segments[(idx + n) % n];
}

export function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
