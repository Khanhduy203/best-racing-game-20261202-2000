// Race simulation: player physics, rival AI, rankings and standings.
import {
  SEG_LEN, PLAYER_Z, CENTRIFUGAL, clamp, lerp, findSegment, overlap,
} from './road.js';
import { RIVALS } from './cars.js';

export const GRID_ROWS = [-1850, -1850, -1150, -1150, -450, -450, 250];
export const PLAYER_GRID_TOTAL = -2550;

export function createRivals() {
  return RIVALS.map((def, i) => ({
    def,
    name: def.name,
    total: GRID_ROWS[i],
    offset: i % 2 === 0 ? -0.46 : 0.46,
    baseOffset: i % 2 === 0 ? -0.46 : 0.46,
    speed: 0,
    phase: i * 1.37,
    steerVis: 0,
    braking: false,
    finishTime: null,
  }));
}

export function computeRank(game) {
  let rank = 1;
  for (const rival of game.rivals) {
    if (rival.total > game.total) rank++;
  }
  return rank;
}

export function buildStandings(game) {
  const finishTotal = game.laps * game.track.length;
  const entries = [{
    name: 'You',
    isPlayer: true,
    color: game.car.body,
    total: game.total,
    time: game.total >= finishTotal
      ? game.raceTime
      : game.raceTime + Math.max(0, finishTotal - game.total) / Math.max(3200, game.speed || 7000),
  }];
  for (const rival of game.rivals) {
    entries.push({
      name: rival.name,
      isPlayer: false,
      color: rival.def.body,
      total: rival.total,
      time: rival.finishTime != null
        ? rival.finishTime
        : game.raceTime + Math.max(0, finishTotal - rival.total) / Math.max(3200, rival.speed || 7000),
    });
  }
  entries.sort((a, b) => b.total - a.total);
  return entries;
}

export function updateRivals(game, dt) {
  const { segments, length } = game.track;
  for (const rival of game.rivals) {
    const z = ((rival.total % length) + length) % length;
    const seg = findSegment(segments, z);
    let target = 11300 * rival.def.skill;
    // Rivals lift off for strong corners.
    const curve = Math.abs(seg.curve);
    if (curve > 2.6) target *= 1 - (curve - 2.6) * 0.052;
    // Rubber-banding keeps the pack honest but close.
    const gap = game.total - rival.total;
    target *= 1 + clamp(gap / 52000, -0.045, 0.065);
    // Avoid piling into the car directly ahead.
    for (const other of game.rivals) {
      if (other === rival) continue;
      const ahead = other.total - rival.total;
      if (ahead > 0 && ahead < 520 && Math.abs(other.offset - rival.offset) < 0.55) {
        target = Math.min(target, other.speed + 240);
      }
    }
    rival.braking = target < rival.speed - 420;
    const rate = rival.braking ? 5200 : 2500;
    rival.speed += clamp(target - rival.speed, -rate * dt, rate * dt);
    rival.total += rival.speed * dt;
    // Wander between racing lines; dodge the player when alongside.
    let desired = rival.baseOffset + Math.sin(game.time * 0.32 + rival.phase) * 0.34;
    const playerGap = Math.abs(game.total - rival.total);
    if (playerGap < 700 && Math.abs(game.playerX - rival.offset) < 0.7) {
      desired = clamp(rival.offset + (rival.offset >= game.playerX ? 0.55 : -0.55), -0.85, 0.85);
    }
    const prevOffset = rival.offset;
    rival.offset += clamp(desired - rival.offset, -dt * 0.55, dt * 0.55);
    rival.steerVis = clamp((rival.offset - prevOffset) / Math.max(dt, 0.001) * 0.8, -1, 1);
    if (rival.finishTime == null && rival.total >= game.laps * length) {
      rival.finishTime = game.raceTime;
    }
  }
}

export function updatePlayer(game, input, dt) {
  const car = game.car;
  const speedPct = game.speed / car.maxSpeed;
  const seg = findSegment(game.track.segments, game.position + PLAYER_Z);
  game.currentCurve = seg.curve;

  const steerInput = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  game.steerVis = lerp(game.steerVis, steerInput, clamp(dt * 9, 0, 1));
  const gripFactor = 0.72 + car.grip * 0.5;
  const dx = dt * 1.6 * Math.max(0.12, speedPct) * gripFactor
    * (input.handbrake ? 1.6 : 1);
  if (game.speed > 60) game.playerX += dx * steerInput;
  // Centrifugal push throws the car wide in fast corners.
  game.playerX -= dx * speedPct * seg.curve * CENTRIFUGAL * (1.3 - car.grip * 0.58);
  game.playerX = clamp(game.playerX, -2.45, 2.45);
  game.offroad = Math.abs(game.playerX) > 1;
  game.drifting = input.handbrake && game.speed > 3400 && steerInput !== 0;

  game.boosting = input.boost && game.nitro > 0 && input.up && game.speed > 600;
  if (game.boosting) {
    game.nitro = Math.max(0, game.nitro - 33 * dt);
  } else if (game.drifting) {
    game.nitro = Math.min(100, game.nitro + 15 * dt);
  } else {
    game.nitro = Math.min(100, game.nitro + 3.2 * dt);
  }

  game.braking = input.downKey && game.speed > 80;
  const cap = car.maxSpeed * (game.boosting ? 1.16 : 1);
  if (input.up && game.speed < cap) {
    game.speed = Math.min(cap, game.speed + car.accelRate * (game.boosting ? 1.75 : 1) * dt);
  } else if (!input.up) {
    game.speed -= 1750 * dt;
  }
  if (input.downKey) game.speed -= 6400 * dt;
  if (input.handbrake) game.speed -= 2500 * dt;
  if (game.offroad && game.speed > 3300) game.speed -= 5600 * dt;
  if (game.speed > cap) game.speed = Math.max(cap, game.speed - 5200 * dt);
  game.speed = clamp(game.speed, 0, car.maxSpeed * 1.18);

  // Rival contact: scrub speed, shove sideways, spark.
  game.collided = false;
  for (const rival of game.rivals) {
    const gap = rival.total - game.total;
    if (gap > -180 && gap < 430 && overlap(game.playerX, 0.62, rival.offset, 0.62, 0.92)) {
      if (game.speed > rival.speed) {
        game.speed = Math.max(rival.speed * 0.93, game.speed - 2600 * dt * 8);
        game.collided = true;
        game.shake = Math.max(game.shake, 0.65);
      }
      game.playerX += (game.playerX >= rival.offset ? 1 : -1) * dt * 1.5;
    }
  }

  game.prevTotal = game.total;
  game.total += game.speed * dt;
  const len = game.track.length;
  game.position = ((game.total - PLAYER_Z) % len + len) % len;
  game.skyOffset += seg.curve * speedPct * dt * 16;
  game.hillOffset += seg.curve * speedPct * dt * 40;
}

export function syncPosition(game) {
  const len = game.track.length;
  game.position = ((game.total - PLAYER_Z) % len + len) % len;
}

export { SEG_LEN };
