# solmere-open-world

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Lzero-two/solmere-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Lzero-two/solmere-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Solmere: Horizon of Five Realms** is an original offline 3D open-world exploration game built as plain static ES modules (powered by vendored Three.js r170 and real-time procedural WebAudio synthesis, zero build step, zero network requests).

## World Scope & Verified Systems

- **5 Interconnected Biomes**: **Hearthwind Coast**, **Verdant Weald**, **Mirrormere Basin**, **Cindersteppe Ruins**, and **Frostcrown Peaks** across an organic archipelago with coastal bays and outer sea islets.
- **12 Named Landmarks & Monuments**: Hearthwind Mill, Suncrest Harbor Pier, Overlook Watchtower, Lumen Spire Lighthouse, Whispering Cataract Waterfall, Elder Canopy Sanctuary, Mossgate Stone Arch, Redrock Natural Arch, Solar Obelisk Plaza, Oasis Caravan Post, Frostgate Outpost, and Astrolabe Citadel.
- **8 Connected Sunroad Routes & 4 Stone Viaduct Causeways**: Full five-realm overland road circuit linked across water and ravines by Hearthwind Viaduct, Sunarch Viaduct, Starbridge Causeway, and Mossgate Stone Bridge.
- **5 Sundial Beacons & Win State**: Relight all 5 realm beacons to unlock fast travel across the archipelago and trigger the **Solmere Restored** summit radiance & victory ceremony.
- **24 Collectible Chart-Shards**: Luminous gilded compass shards scattered along monuments, roads, and viaducts with live HUD counter, milestone rewards, and 1:1 Atlas markers.
- **6 Cross-Realm Cargo Deliveries**: Accept and haul physical trade cargoes (rendered on the skiff's cargo deck) between village, harbor, lighthouse, forest, canyon, and alpine posts for gold and skiff turbine upgrades.
- **On-Foot, Sunwing Glider & Hydro-Skimming Zephyr Skiff**: Sprint, jump, deploy the **Sunwing Glider** mid-air, or summon the sun-crested **Zephyr Skiff** (`[V]`) to skim roads and carve V-foam wakes across Mirrormere.
- **6 Village & Outpost NPCs, Wildlife, Combat & Alchemy**: Converse with chroniclers, quartermasters, and cartographers; encounter Moss Stags, soaring seabirds, and 6 patrolling guardian constructs; open 8 hidden treasure chests; brew Sunleaf Elixirs from gathered herbs.
- **1:1 Synchronized Archipelago Atlas & Dynamic Atmosphere**: Topographic relief minimap and interactive full **World Atlas** baked strictly 1:1 from `sampleTerrainHeight`, plus 4 time-of-day palettes (including Aurora Twilight) and 3 dynamic weather modes.

## Controls

- **Movement & Camera**: `WASD` / Arrow keys move, `Shift` sprint or Skiff turbo boost, `Space` jump (press mid-air to deploy Sunwing Glider), drag left/right mouse to orbit camera, scroll wheel to zoom.
- **Exploration, Cargo & Combat**: `V` summon/dismount Zephyr Skiff, `E` interact (relight Beacons, accept/deliver Cargoes, collect Chart-Shards, speak with NPCs, open chests, gather herbs), Left-click or `F` prism blade slash, `Q` drink Sunleaf Elixir.
- **Atlas & Atmosphere**: `M` toggle 1:1 World Atlas (click terrain to pin route, click lit Beacons to fast-travel), `I` / `Tab` open Satchel & Alchemy, `T` cycle time of day (Golden Morning / Sunlit Afternoon / Aurora Twilight / Starlight Aurora), `G` cycle weather.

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
