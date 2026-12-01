# ASHFALL — Survive the Ember Island

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zairzuab/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zairzuab/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Stranded on an ember island. **ASHFALL** is an original top-down 2D survival game that runs offline in a desktop browser from its own static files — no library, no network request, all art drawn on canvas and all sound synthesized with WebAudio.

## How it plays

- **Move:** WASD or arrow keys (or click empty ground to face it). The camera follows you across a 2400×1800 island with a pond, forests, rocks, berry bushes and fiber grass.
- **Gather:** stand near a tree, rock, bush or grass tuft and hold **E** (or click it). Trees give wood, rocks give stone, bushes give berries, tufts give fiber. Every node takes 1–3 hits.
- **Survive:** health and hunger drain as you play. Eat berries with **Q** (cooked is better). An empty stomach eats your health.
- **Day and night:** a full day lasts 90 seconds. Dusk warns you; at night wolves spawn at the island's edge and hunt you. More wolves come every second night.
- **Fight:** **Space** (or click a nearby wolf) swings your axe — 16 damage in an arc, with knockback. A slain wolf drops meat.
- **Build:** stand still and press **1** campfire (4 wood + 2 stone, light that keeps wolves away and lets you cook with **C**), **2** wooden wall (3 wood, wolves must chew through it), **3** signal fire (8 wood + 4 stone + 2 fiber).
- **Win:** build the signal fire and survive to Day 5 — the rescue boat comes at dawn. Die, and the island keeps you.
- **Score:** days survived, resources gathered, things built, wolves slain. Best score is kept in your browser. **P** pauses, **M** mutes.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. Screenshots are real renders of the game's own code, staged with `?shot=day|night|build|dawn&seed=1` (see `shots.json`).

Entry for the [make.fun bounty "Make the best survival game"](https://make.fun/bounty/best-survival-game-20261130-2200).
