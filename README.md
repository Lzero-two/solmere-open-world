# solmere-open-world

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Lzero-two/solmere-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Lzero-two/solmere-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Solmere: Horizon of Five Realms** is an original offline 3D open-world exploration game built as plain static ES modules (powered by vendored Three.js r170 and real-time procedural WebAudio synthesis, with zero network requests). Cross five interconnected realms—**Hearthwind Coast**, **Verdant Weald**, **Mirrormere Basin**, **Cindersteppe Ruins**, and **Frostcrown Peaks**—linked by the cobblestone Sunroad and arched stone viaducts. Explore on foot, deploy your **Sunwing Glider**, or summon the hydro-skimming **Zephyr Skiff** to glide across inland waters, converse with village NPCs, battle patrolling constructs, gather glowing herbs and shards, unlock hidden treasure chests, fast-travel via Waystone Shrines on a 1:1 synchronized topographic **World Atlas**, and rekindle the summit **Astrolabe Citadel**.

## Controls

- **Movement & Camera**: `WASD` / Arrow keys move, `Shift` sprint or Skiff turbo boost, `Space` jump (press mid-air to deploy Sunwing Glider), drag left/right mouse to orbit camera, scroll wheel to zoom.
- **Exploration & Combat**: `V` summon/dismount Zephyr Skiff, `E` interact (NPCs, Waystone Shrines, chests, gatherables), Left-click or `F` prism blade slash, `Q` drink Sunleaf Elixir.
- **Map & Atmosphere**: `M` toggle interactive World Atlas (click terrain to pin route, click lit Waystones to fast-travel), `I` / `Tab` open Satchel & Alchemy, `T` cycle time of day (Morning / Afternoon / Amber Twilight / Aurora Night), `G` cycle weather.

## Run it

```sh
node serve.ts
```

Open `http://127.0.0.1:8080` in desktop Chrome or Edge (100% static files, zero network requests).

To build the deterministic submission dossier locally:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=ar1mrsw4&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
