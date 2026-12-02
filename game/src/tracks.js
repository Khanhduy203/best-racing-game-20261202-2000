// Track definitions and circuit construction.
// Each circuit is a loop of road segments with curves, hills and scenery.
import { SEG_LEN, RUMBLE, easeIn, easeInOut, mulberry32 } from './road.js';

export const TRACKS = [
  {
    id: 'azure-coast',
    name: 'Azure Coast GP',
    place: 'Seaside circuit · Day',
    blurb: 'Fast sweepers above the surf, palm shadows and a long harbour straight.',
    seed: 1207,
    scenery: ['palm', 'palm', 'tree', 'sign', 'rock', 'umbrella'],
    palette: {
      skyTop: '#1f6fe0', skyMid: '#5fb2f2', skyLow: '#cdeffd',
      sun: '#fff3b0', sunGlow: 'rgba(255,240,170,0.55)',
      far: '#7fb2d9', mid: '#4d8f6a', sea: '#1b9bc4',
      groundLight: '#57b24a', groundDark: '#4da843',
      roadLight: '#5b5f6b', roadDark: '#545862',
      rumbleLight: '#f4f4f4', rumbleDark: '#d7263d',
      lane: '#f8fafc', fog: '#bfe6f7',
    },
    // [kind, enter, hold, leave, curve, hill]
    layout: [
      ['straight', 26, 26, 26, 0, 0],
      ['curve', 34, 34, 34, 3, 14],
      ['hill', 30, 30, 30, 1, 34],
      ['curve', 30, 30, 30, -4, -18],
      ['scurves', 26, 26, 26, 0, 0],
      ['curve', 36, 36, 36, 5, 10],
      ['hill', 28, 28, 28, -2, -40],
      ['curve', 30, 30, 30, -3, 6],
      ['straight', 24, 24, 24, 0, -6],
    ],
  },
  {
    id: 'neon-harbor',
    name: 'Neon Harbor',
    place: 'City circuit · Night',
    blurb: 'Tight neon corners between towers. Brake late, trust the grip, chase the glow.',
    seed: 90210,
    scenery: ['building', 'lamp', 'building', 'sign', 'lamp', 'tower'],
    palette: {
      skyTop: '#07031f', skyMid: '#24104d', skyLow: '#5b1e63',
      sun: '#f5f0ff', sunGlow: 'rgba(200,180,255,0.35)',
      far: '#1b1140', mid: '#120a30', sea: '#0d2b4d',
      groundLight: '#1d2440', groundDark: '#181f38',
      roadLight: '#343a4d', roadDark: '#2e3446',
      rumbleLight: '#f0f6ff', rumbleDark: '#e0218a',
      lane: '#9be7ff', fog: '#2a1650',
    },
    layout: [
      ['straight', 24, 24, 24, 0, 0],
      ['curve', 26, 26, 26, 5, 6],
      ['curve', 24, 24, 24, -6, 0],
      ['hill', 26, 26, 26, 2, 22],
      ['scurves', 24, 24, 24, 0, 0],
      ['curve', 28, 28, 28, -5, -14],
      ['curve', 26, 26, 26, 4, -8],
      ['hill', 24, 24, 24, -1, -6],
      ['straight', 22, 22, 22, 0, 0],
    ],
  },
  {
    id: 'alpine-sunset',
    name: 'Alpine Sunset',
    place: 'Mountain circuit · Dusk',
    blurb: 'Climbing switchbacks under snow peaks. The descent rewards the brave.',
    seed: 4711,
    scenery: ['pine', 'pine', 'rock', 'sign', 'pine', 'cabin'],
    palette: {
      skyTop: '#3b2a6d', skyMid: '#c94f6d', skyLow: '#ffb26b',
      sun: '#ffd9a0', sunGlow: 'rgba(255,170,90,0.55)',
      far: '#6d4a7a', mid: '#3f5a4a', sea: '#7a4a6d',
      groundLight: '#7a9a4e', groundDark: '#6f8f45',
      roadLight: '#5e5a63', roadDark: '#56525e',
      rumbleLight: '#fff6ea', rumbleDark: '#c22f2f',
      lane: '#ffe9c9', fog: '#e8a37c',
    },
    layout: [
      ['straight', 24, 24, 24, 0, 0],
      ['hill', 34, 34, 34, 2, 46],
      ['curve', 28, 28, 28, -5, 18],
      ['curve', 28, 28, 28, 6, -10],
      ['hill', 30, 30, 30, -2, -34],
      ['scurves', 26, 26, 26, 0, 0],
      ['curve', 32, 32, 32, -4, -16],
      ['hill', 26, 26, 26, 1, -4],
      ['straight', 24, 24, 24, 0, 0],
    ],
  },
];

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    sprites: [],
    cars: [],
    looped: false,
    fog: 0,
    clip: 0,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    band: Math.floor(n / RUMBLE) % 2,
  });
}

function addRoad(segments, enter, hold, leave, curve, hill) {
  const startY = lastY(segments);
  const endY = startY + hill * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeIn(0, curve, n / enter),
      easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeInOut(curve, 0, n / leave),
      easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

function addFeature(segments, [kind, enter, hold, leave, curve, hill]) {
  if (kind === 'scurves') {
    addRoad(segments, enter, hold, leave, -3, 12);
    addRoad(segments, enter, hold, leave, 4, -16);
    addRoad(segments, enter, hold, leave, 2, 8);
    addRoad(segments, enter, hold, leave, -4, -4);
  } else {
    addRoad(segments, enter, hold, leave, curve, hill);
  }
}

// Place roadside scenery with a seeded RNG; grandstands flank the start.
function decorate(segments, track) {
  const rand = mulberry32(track.seed);
  const n = segments.length;
  for (let i = 0; i < n; i++) {
    const seg = segments[i];
    if (i > 4 && i < 60 && i % 15 === 0) {
      seg.sprites.push({ type: 'grandstand', offset: -4.3 });
      seg.sprites.push({ type: 'grandstand', offset: 4.3 });
      continue;
    }
    if (i % 3 !== 0) continue;
    const roll = rand();
    if (roll < 0.16) continue; // occasional clear verge
    const type = track.scenery[Math.floor(rand() * track.scenery.length)];
    const side = rand() < 0.5 ? -1 : 1;
    const big = type === 'building' || type === 'tower' ? 1.3 : 0;
    const offset = side * (2.1 + big + rand() * 2.6);
    seg.sprites.push({ type, offset });
    if (rand() < 0.38) {
      const type2 = track.scenery[Math.floor(rand() * track.scenery.length)];
      seg.sprites.push({ type: type2, offset: -side * (2.3 + rand() * 2.4) });
    }
    // Chevron boards warn about strong corners.
    if (Math.abs(seg.curve) >= 4 && i % 9 === 0) {
      seg.sprites.push({ type: 'chevron', offset: (seg.curve > 0 ? -1 : 1) * 1.55, dir: Math.sign(seg.curve) });
    }
  }
}

// Integrate segment curves into a closed-ish circuit outline for the minimap.
function buildMinimap(segments) {
  const points = [];
  let heading = -Math.PI / 2;
  let x = 0;
  let y = 0;
  for (const seg of segments) {
    heading += seg.curve * 0.0032 + (Math.PI * 2) / segments.length;
    x += Math.cos(heading);
    y += Math.sin(heading);
    points.push({ x, y });
  }
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = 1 / Math.max(spanX, spanY);
  return points.map((p) => ({
    x: 0.5 + (p.x - (minX + maxX) / 2) * scale,
    y: 0.5 + (p.y - (minY + maxY) / 2) * scale,
  }));
}

export function buildTrack(track) {
  const segments = [];
  for (const feature of track.layout) addFeature(segments, feature);
  // Ease the final stretch back to start height so the loop is seamless.
  const drop = lastY(segments);
  const tail = Math.min(60, segments.length - 1);
  for (let i = 0; i < tail; i++) {
    const seg = segments[segments.length - tail + i];
    const t = (i + 1) / tail;
    seg.p2.world.y -= drop * t * t;
    if (i + 1 < tail) segments[segments.length - tail + i + 1].p1.world.y = seg.p2.world.y;
  }
  segments[segments.length - 1].p2.world.y = 0;
  decorate(segments, track);
  return {
    def: track,
    segments,
    length: segments.length * SEG_LEN,
    minimap: buildMinimap(segments),
  };
}
