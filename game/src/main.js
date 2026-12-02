// Apex Horizon GP — boot, game state machine and main loop.
import { VIEW_W, clamp } from './road.js';
import { TRACKS, buildTrack } from './tracks.js';
import { PLAYER_CARS } from './cars.js';
import {
  createRivals, computeRank, buildStandings, updateRivals, updatePlayer,
  syncPosition, PLAYER_GRID_TOTAL,
} from './race.js';
import { drawScene } from './render.js';
import {
  drawMenu, drawHUD, drawPause, drawResults,
  menuRegions, resultsRegions, pauseRegions,
} from './hud.js';
import { createInput } from './input.js';
import { SoundEngine } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const sound = new SoundEngine();
const trackCache = new Map();

function getTrack(index) {
  if (!trackCache.has(index)) trackCache.set(index, buildTrack(TRACKS[index]));
  return trackCache.get(index);
}

const game = {
  state: 'menu',
  time: 0,
  trackIndex: 0,
  carIndex: 0,
  track: getTrack(0),
  car: PLAYER_CARS[0],
  laps: 3,
  lap: 1,
  total: PLAYER_GRID_TOTAL,
  prevTotal: PLAYER_GRID_TOTAL,
  position: 0,
  playerX: 0,
  speed: 0,
  steerVis: 0,
  braking: false,
  boosting: false,
  drifting: false,
  offroad: false,
  collided: false,
  nitro: 55,
  raceTime: 0,
  lapTime: 0,
  bestLap: null,
  positionRank: 8,
  finalPosition: null,
  standings: null,
  rivals: createRivals(),
  particles: [],
  message: '',
  messageT: 0,
  countdownT: 3,
  countdownLights: 0,
  skyOffset: 0,
  hillOffset: 0,
  shake: 0,
  currentCurve: 0,
  frozen: false,
};
syncPosition(game);

function setupRace(trackIndex, carIndex, laps = 3, state = 'countdown') {
  game.trackIndex = trackIndex;
  game.carIndex = carIndex;
  game.track = getTrack(trackIndex);
  game.car = PLAYER_CARS[carIndex];
  game.laps = laps;
  game.lap = 1;
  game.total = PLAYER_GRID_TOTAL;
  game.prevTotal = PLAYER_GRID_TOTAL;
  game.playerX = 0;
  game.speed = 0;
  game.steerVis = 0;
  game.braking = false;
  game.boosting = false;
  game.drifting = false;
  game.offroad = false;
  game.nitro = 55;
  game.raceTime = 0;
  game.lapTime = 0;
  game.bestLap = null;
  game.finalPosition = null;
  game.standings = null;
  game.rivals = createRivals();
  game.particles = [];
  game.message = '';
  game.messageT = 0;
  game.countdownT = 3;
  game.countdownLights = 0;
  game.shake = 0;
  game.state = state;
  game.positionRank = computeRank(game);
  syncPosition(game);
}

function showMessage(label, seconds = 2.2) {
  game.message = label;
  game.messageT = seconds;
}

function spawnParticles(kind, count) {
  for (let i = 0; i < count; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    if (kind === 'smoke') {
      game.particles.push({
        x: VIEW_W / 2 + side * (105 + Math.random() * 45),
        y: 688 + Math.random() * 14,
        vx: side * (30 + Math.random() * 70) - game.steerVis * 60,
        vy: -25 - Math.random() * 45,
        size: 13 + Math.random() * 17,
        life: 0.75, maxLife: 0.75,
        color: '#e5e7eb', alpha: 0.5,
      });
    } else if (kind === 'dust') {
      game.particles.push({
        x: VIEW_W / 2 + side * (95 + Math.random() * 55),
        y: 694 + Math.random() * 10,
        vx: side * (45 + Math.random() * 80),
        vy: -35 - Math.random() * 55,
        size: 11 + Math.random() * 15,
        life: 0.65, maxLife: 0.65,
        color: '#c2a878', alpha: 0.55,
      });
    } else if (kind === 'sparks') {
      game.particles.push({
        x: VIEW_W / 2 + side * 150,
        y: 640 + Math.random() * 30,
        vx: side * (160 + Math.random() * 220),
        vy: -60 - Math.random() * 130,
        size: 2.5 + Math.random() * 3,
        life: 0.4, maxLife: 0.4,
        color: '#fbbf24', alpha: 0.95,
      });
    } else if (kind === 'boost') {
      game.particles.push({
        x: VIEW_W / 2 + side * 74,
        y: 700,
        vx: side * 14,
        vy: 130 + Math.random() * 90,
        size: 7 + Math.random() * 8,
        life: 0.32, maxLife: 0.32,
        color: '#38bdf8', alpha: 0.7,
      });
    }
  }
  if (game.particles.length > 340) {
    game.particles.splice(0, game.particles.length - 340);
  }
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= 26 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function checkLapCrossing() {
  const len = game.track.length;
  const prev = game.prevTotal;
  const now = game.total;
  if (prev < 0 && now >= 0) {
    game.lap = 1;
    game.lapTime = 0;
    return;
  }
  const prevLap = Math.floor(prev / len);
  const nowLap = Math.floor(now / len);
  if (nowLap > prevLap && now > 0) {
    if (game.bestLap == null || game.lapTime < game.bestLap) {
      game.bestLap = game.lapTime;
    }
    game.lapTime = 0;
    if (now >= game.laps * len) {
      finishRace();
    } else {
      game.lap = nowLap + 1;
      showMessage(game.lap === game.laps ? 'FINAL LAP!' : `LAP ${game.lap}/${game.laps}`);
    }
  }
}

function finishRace() {
  game.state = 'finished';
  game.lap = game.laps;
  game.positionRank = computeRank(game);
  game.finalPosition = game.positionRank;
  game.standings = buildStandings(game);
  showMessage('FINISH!', 3);
}

function updateCountdown(dt) {
  game.countdownT -= dt;
  const elapsed = 3 - game.countdownT;
  const lights = clamp(Math.floor(elapsed / 0.55), 0, 5);
  if (lights > game.countdownLights) {
    game.countdownLights = lights;
    sound.beep(false);
  }
  // Rivals creep on the grid, engines revving.
  for (const rival of game.rivals) rival.speed = 0;
  if (game.countdownT <= 0) {
    game.state = 'racing';
    game.countdownLights = 0;
    showMessage('GO!', 1.1);
    sound.beep(true);
  }
}

function updateRacing(dt, input) {
  game.raceTime += dt;
  game.lapTime += dt;
  updatePlayer(game, input, dt);
  updateRivals(game, dt);
  game.positionRank = computeRank(game);
  checkLapCrossing();
  if (game.drifting) spawnParticles('smoke', 3);
  if (game.offroad && game.speed > 2400) spawnParticles('dust', 3);
  if (game.collided) spawnParticles('sparks', 7);
  if (game.boosting) spawnParticles('boost', 2);
}

function updateFinished(dt) {
  // Victory roll: ease off, centre the car, let rivals stream past the line.
  game.speed = Math.max(4200, game.speed - 2600 * dt);
  game.playerX += clamp(-game.playerX, -dt * 0.8, dt * 0.8);
  game.steerVis *= 0.92;
  game.boosting = false;
  game.braking = false;
  game.prevTotal = game.total;
  game.total += game.speed * dt;
  syncPosition(game);
  updateRivals(game, dt);
}

function regionHit(regions, x, y) {
  return regions.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
}

const input = createInput(canvas, {
  onGesture() {
    sound.ensure();
    if (sound.ctx && sound.ctx.state === 'suspended') sound.ctx.resume();
  },
  onClick(x, y) {
    if (game.state === 'menu') {
      const hit = regionHit(menuRegions(), x, y);
      if (!hit) return true;
      if (hit.id.startsWith('track-')) {
        setupRace(Number(hit.id.slice(6)), game.carIndex, game.laps, 'menu');
      } else if (hit.id.startsWith('car-')) {
        setupRace(game.trackIndex, Number(hit.id.slice(4)), game.laps, 'menu');
      } else if (hit.id === 'start') {
        setupRace(game.trackIndex, game.carIndex, 3, 'countdown');
      }
      return true;
    }
    if (game.state === 'paused') {
      const hit = regionHit(pauseRegions(), x, y);
      if (hit?.id === 'resume') game.state = 'racing';
      if (hit?.id === 'restart') setupRace(game.trackIndex, game.carIndex, game.laps, 'countdown');
      if (hit?.id === 'menu') setupRace(game.trackIndex, game.carIndex, 3, 'menu');
      return true;
    }
    if (game.state === 'finished') {
      const hit = regionHit(resultsRegions(), x, y);
      if (hit?.id === 'again') setupRace(game.trackIndex, game.carIndex, 3, 'countdown');
      if (hit?.id === 'menu') setupRace(game.trackIndex, game.carIndex, 3, 'menu');
      return true;
    }
    return false; // racing/countdown: pointer hold steers
  },
  onKey(code) {
    if (code === 'KeyM') {
      showMessage(sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON', 1.2);
      return;
    }
    if (game.state === 'menu') {
      if (code === 'ArrowLeft' || code === 'KeyA') {
        setupRace((game.trackIndex + 2) % 3, game.carIndex, game.laps, 'menu');
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        setupRace((game.trackIndex + 1) % 3, game.carIndex, game.laps, 'menu');
      } else if (code === 'ArrowUp' || code === 'KeyW') {
        setupRace(game.trackIndex, (game.carIndex + 2) % 3, game.laps, 'menu');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        setupRace(game.trackIndex, (game.carIndex + 1) % 3, game.laps, 'menu');
      } else if (code === 'Enter' || code === 'Space') {
        setupRace(game.trackIndex, game.carIndex, 3, 'countdown');
      }
      return;
    }
    if ((code === 'KeyP' || code === 'Escape') && game.state === 'racing') {
      game.state = 'paused';
    } else if ((code === 'KeyP' || code === 'Escape') && game.state === 'paused') {
      game.state = 'racing';
    } else if (code === 'KeyR' && game.state === 'racing') {
      game.playerX = 0;
      game.speed *= 0.55;
      showMessage('BACK ON TRACK', 1.1);
    } else if (code === 'Enter' && game.state === 'finished') {
      setupRace(game.trackIndex, game.carIndex, 3, 'countdown');
    }
  },
});

// Deterministic screenshot staging: real game states, frozen for the shutter.
function stageShot(name) {
  game.frozen = true;
  if (name === 'cover') {
    setupRace(0, 0, 3, 'racing');
    const len = game.track.length;
    game.total = len + (len - 3900);
    game.prevTotal = game.total;
    game.lap = 2;
    game.speed = 9850;
    game.playerX = -0.16;
    game.steerVis = 0.35;
    game.raceTime = 42.6;
    game.lapTime = 19.4;
    game.bestLap = 18.9;
    game.nitro = 68;
    const gaps = [1850, 950, -1250, -2100, -3000, -3950, -5000];
    const offsets = [0.44, -0.48, -0.52, 0.4, -0.3, 0.55, -0.48];
    game.rivals.forEach((rival, i) => {
      rival.total = game.total + gaps[i];
      rival.offset = offsets[i];
      rival.baseOffset = offsets[i];
      rival.speed = 10100 - i * 260;
    });
    spawnParticles('smoke', 8);
  } else if (name === 'start') {
    setupRace(0, 0, 3, 'countdown');
    game.countdownT = 1.35;
    game.countdownLights = 3;
    game.nitro = 55;
  } else if (name === 'night') {
    setupRace(1, 2, 3, 'racing');
    const len = game.track.length;
    game.total = len * 0.42;
    game.prevTotal = game.total;
    game.lap = 1;
    game.speed = 8350;
    game.playerX = 0.34;
    game.steerVis = -0.85;
    game.drifting = true;
    game.raceTime = 17.8;
    game.lapTime = 17.8;
    game.nitro = 44;
    const gaps = [2100, 1250, 620, -1350, -2150, -3000, -3900];
    const offsets = [0.42, -0.5, 0.18, -0.46, 0.5, -0.28, 0.44];
    game.rivals.forEach((rival, i) => {
      rival.total = game.total + gaps[i];
      rival.offset = offsets[i];
      rival.baseOffset = offsets[i];
      rival.speed = 9800 - i * 300;
      rival.braking = i < 3;
    });
    spawnParticles('smoke', 44);
  } else if (name === 'results') {
    setupRace(2, 0, 3, 'finished');
    const len = game.track.length;
    game.total = 3 * len + 1250;
    game.prevTotal = game.total;
    game.lap = 3;
    game.speed = 5300;
    game.playerX = -0.1;
    game.raceTime = 57.4;
    game.lapTime = 19.1;
    game.bestLap = 18.6;
    game.nitro = 30;
    const gaps = [1650, -1250, -2350, -3500, -4750, -6100, -7600];
    const offsets = [-0.4, 0.46, -0.5, 0.38, -0.3, 0.52, -0.44];
    const times = [55.9, null, null, null, null, null, null];
    game.rivals.forEach((rival, i) => {
      rival.total = game.total + gaps[i];
      rival.offset = offsets[i];
      rival.baseOffset = offsets[i];
      rival.speed = 9600 - i * 320;
      rival.finishTime = times[i];
    });
    game.positionRank = computeRank(game);
    game.finalPosition = game.positionRank;
    game.standings = buildStandings(game);
  } else if (name === 'menu') {
    setupRace(0, 0, 3, 'menu');
  }
  game.positionRank = computeRank(game);
  if (name === 'results') {
    game.finalPosition = game.positionRank;
    game.standings = buildStandings(game);
  }
  syncPosition(game);
}

const shot = params.get('shot');
if (shot) {
  stageShot(shot);
} else if (params.get('autostart') === '1') {
  const laps = clamp(Number(params.get('laps')) || 3, 1, 9);
  setupRace(
    clamp(Number(params.get('track')) || 0, 0, 2),
    clamp(Number(params.get('car')) || 0, 0, 2),
    laps,
    'countdown',
  );
} else {
  setupRace(0, 0, 3, 'menu');
}

// Debug/test hook: lets automated play-tests drive and inspect the race.
window.__race = {
  game,
  startRace(track = 0, car = 0, laps = 3) {
    game.frozen = false;
    setupRace(track, car, laps, 'countdown');
  },
  teleport(total) {
    game.total = total;
    game.prevTotal = total;
    syncPosition(game);
  },
  snapshot() {
    return {
      state: game.state,
      lap: game.lap,
      laps: game.laps,
      speed: Math.round(game.speed),
      playerX: Number(game.playerX.toFixed(3)),
      total: Math.round(game.total),
      trackLength: game.track.length,
      positionRank: game.positionRank,
      raceTime: Number(game.raceTime.toFixed(2)),
      countdownLights: game.countdownLights,
      nitro: Math.round(game.nitro),
      finalPosition: game.finalPosition,
    };
  },
};

let lastTime = performance.now();
function frame(now) {
  const dt = clamp((now - lastTime) / 1000, 0, 0.033);
  lastTime = now;
  if (!game.frozen) {
    game.time += dt;
    if (game.messageT > 0) game.messageT -= dt;
    game.shake = Math.max(0, game.shake - dt * 2.4);
    if (game.state === 'countdown') updateCountdown(dt);
    else if (game.state === 'racing') updateRacing(dt, input);
    else if (game.state === 'finished') updateFinished(dt);
    if (game.state !== 'paused') updateParticles(dt);
    const revving = game.state === 'countdown' && input.up;
    sound.update(
      revving ? 0.3 : game.speed / game.car.maxSpeed,
      game.state === 'racing' || game.state === 'finished' || revving,
      game.drifting || (game.offroad && game.speed > 3000),
      game.boosting,
    );
  }
  drawScene(ctx, game);
  if (game.state === 'menu') drawMenu(ctx, game);
  else {
    drawHUD(ctx, game);
    if (game.state === 'paused') drawPause(ctx);
    if (game.state === 'finished') drawResults(ctx, game);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
