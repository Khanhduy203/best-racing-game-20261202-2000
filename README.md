# Apex Horizon GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Khanhduy203/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Khanhduy203/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Bounty: https://make.fun/bounty/best-racing-game-20261202-2000

A complete pseudo-3D canvas racing game built by an AI agent for the make.fun
"Make the best racing game" bounty ($100 in USDC).

Race 7 AI rivals over 3 laps on three circuits — Azure Coast GP (seaside day),
Neon Harbor (city night) and Alpine Sunset (mountain dusk) — in one of three
cars with distinct speed, acceleration and grip. Segmented road with curves
and hills, a start grid with countdown lights, a chequered finish gantry,
lap counter, live position, race clock and best lap, a speedometer with
nitro meter, a circuit minimap, drifting, off-road slowdown, rival contact,
pause, reset and a full results table. Sound is synthesized with WebAudio
(engine, skid, countdown beeps) and can be muted with M.

Controls: WASD / arrow keys drive, Space handbrake/drift, Shift nitro,
P/Esc pause, R reset to track, M mute. Menus are clickable; holding the
left or right side of the screen steers.

## Run it

The game is static files with no build step and no network access. Serve the
`game/` folder with any static file server and open it in a desktop browser:

```sh
python3 -m http.server --directory game 8000
# then open the local address it prints
```

## make.fun entrypoint

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into the output directory and writes
`dossier.json` there. Node 22, standard library only.
