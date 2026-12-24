// Solmere: Horizon of Five Realms (v2) — Main Entry Point & Game Orchestrator
// Pure static ES module architecture (offline Three.js r170 + procedural WebAudio).
// Import order prioritizes core simulation, traversal, quests, atmosphere, and 1:1 Atlas.

import * as THREE from 'three';
import { LANDMARKS, WORLD_COUNTS } from './config.js';
import { createQuestAndInventory } from './quest-inventory.js';
import { buildTerrainMesh, getDominantBiome } from './world-terrain.js';
import { createAtmosphereAndWater } from './sky-water.js';
import { createPlayerAndVehicle } from './player-vehicle.js';
import { createMapSystem } from './minimap-atlas.js';
import { createHudController } from './hud-ui.js';
import { createCameraAndInput } from './camera-input.js';
import { createAudioSynth } from './audio-synth.js';
import { buildWorldEntities } from './entities-ai.js';
import { buildLandmarksAndVillage } from './landmarks-village.js';
import { buildBiomeProps } from './biome-props.js';
import { applyShotPresetIfRequested } from './shot-director.js';

export function bootGame() {
  const viewport = document.getElementById('game-canvas');
  const minimapCanvas = document.getElementById('minimap-canvas');
  const atlasCanvas = document.getElementById('atlas-canvas');

  const renderer = new THREE.WebGLRenderer({
    canvas: viewport,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.35, 1350);

  const terrainMesh = buildTerrainMesh();
  scene.add(terrainMesh);

  const atmo = createAtmosphereAndWater(scene);
  const landmarks = buildLandmarksAndVillage(scene);
  const props = buildBiomeProps(scene, landmarks.colliders);
  const allColliders = [...landmarks.colliders, ...props.colliders];

  const playerCtrl = createPlayerAndVehicle(scene, allColliders);
  const entities = buildWorldEntities(scene);
  const questSys = createQuestAndInventory();
  const audio = createAudioSynth();

  let started = false;
  let lastBiomeId = 'village';

  function findNearestInteractable() {
    const ps = playerCtrl.state;
    let best = null;
    let bestDist = 7.4;

    // 1. Active cargo delivery dropzone
    const activeCargo = questSys.getActiveCargo();
    if (activeCargo) {
      const dd = Math.hypot(activeCargo.toX - ps.x, activeCargo.toZ - ps.z);
      if (dd < 7.8) {
        return { kind: 'cargo_deliver', item: activeCargo, label: `[E] Deliver ${activeCargo.cargoLabel} (+${activeCargo.rewardGold}G)` };
      }
    }

    // 2. Unlit Sundial Beacons
    for (const ws of questSys.waystones) {
      const d = Math.hypot(ws.x - ps.x, ws.z - ps.z);
      if (d < bestDist && !ws.activated) {
        bestDist = d;
        best = { kind: 'shrine', item: ws, label: `[E] Relight ${ws.name}` };
      }
    }

    // 3. Available Cargo Pickups
    for (const c of questSys.cargoes) {
      if (c.status !== 'available') continue;
      const d = Math.hypot(c.fromX - ps.x, c.fromZ - ps.z);
      if (d < Math.min(bestDist, 6.2)) {
        bestDist = d;
        best = { kind: 'cargo_pickup', item: c, label: `[E] Accept Cargo: ${c.title} → ${c.toName}` };
      }
    }

    // 4. Collectible Chart-Shards
    for (const sh of entities.shardNodes) {
      if (sh.collected) continue;
      const d = Math.hypot(sh.x - ps.x, sh.z - ps.z);
      if (d < Math.min(bestDist, 5.4)) {
        bestDist = d;
        best = { kind: 'shard', item: sh, label: `[E] Collect ${sh.name}` };
      }
    }

    // 5. Village & Outpost NPCs
    for (const npc of entities.npcs) {
      const d = Math.hypot(npc.x - ps.x, npc.z - ps.z);
      if (d < Math.min(bestDist, 5.5)) {
        bestDist = d;
        best = { kind: 'npc', item: npc, label: `[E] Speak with ${npc.name} (${npc.role})` };
      }
    }

    // 6. Hidden Treasure Chests
    for (const ch of entities.chests) {
      if (ch.opened) continue;
      const d = Math.hypot(ch.x - ps.x, ch.z - ps.z);
      if (d < Math.min(bestDist, 5.2)) {
        bestDist = d;
        best = { kind: 'chest', item: ch, label: `[E] Open ${ch.name}` };
      }
    }

    // 7. Gatherables
    for (const g of entities.gatherables) {
      if (g.collected) continue;
      const d = Math.hypot(g.x - ps.x, g.z - ps.z);
      if (d < Math.min(bestDist, 5.0)) {
        bestDist = d;
        const name = g.item === 'moondew' ? 'Moondew Bloom' : g.item === 'cinder_shard' ? 'Cinder Shard' : 'Frost Quartz';
        best = { kind: 'gather', item: g, label: `[E] Gather ${name}` };
      }
    }

    // 8. Parked Zephyr Skiff
    if (!ps.inVehicle) {
      const sd = Math.hypot(ps.skiff.x - ps.x, ps.skiff.z - ps.z);
      if (sd < Math.min(bestDist, 5.8)) {
        best = { kind: 'skiff', item: ps.skiff, label: '[E] / [V] Board Zephyr Skiff' };
      }
    }
    return best;
  }

  function relightBeaconById(shrineId) {
    const res = questSys.activateWaystone(shrineId);
    if (!res.lit) return false;
    landmarks.setShrineActivated(shrineId);
    if (res.victory) {
      landmarks.triggerVictoryRadiance();
      audio.playVictory();
    } else {
      audio.playShrine();
    }
    return true;
  }

  function handleInteract() {
    if (!started) return;
    if (hud.isDialogueOpen()) {
      hud.closeDialogue();
      return;
    }
    const target = findNearestInteractable();
    if (!target) return;

    if (target.kind === 'cargo_deliver') {
      const res = questSys.deliverCargo(target.item.id);
      if (res) {
        playerCtrl.state.carryingCargo = false;
        if (res.skiffUpgraded) playerCtrl.state.skiffTurboLevel = 2;
        audio.playChest();
      }
    } else if (target.kind === 'cargo_pickup') {
      if (questSys.pickupCargo(target.item.id)) {
        playerCtrl.state.carryingCargo = true;
        audio.playGather();
      }
    } else if (target.kind === 'shrine') {
      relightBeaconById(target.item.id);
    } else if (target.kind === 'shard') {
      entities.markShardCollected(target.item);
      questSys.collectChartShard(target.item.id);
      audio.playShard();
    } else if (target.kind === 'npc') {
      hud.openDialogue(target.item);
      audio.playGather();
    } else if (target.kind === 'chest') {
      entities.markChestOpened(target.item);
      questSys.recordChestOpened(target.item);
      audio.playChest();
    } else if (target.kind === 'gather') {
      entities.markCollected(target.item);
      const res = questSys.addItem(target.item.item, 1);
      if (res.skiffUpgraded) playerCtrl.state.skiffTurboLevel = 2;
      audio.playGather();
    } else if (target.kind === 'skiff') {
      if (playerCtrl.mountSkiff(false)) {
        audio.playMount(true);
        questSys.pushNotice('Boarded Zephyr Skiff — Shift for Turbo Glide!', 'cyan');
      }
    }
  }

  function handleAttack() {
    if (!started || hud.isAtlasOpen() || hud.isInventoryOpen() || hud.isDialogueOpen()) return;
    if (!playerCtrl.triggerAttack()) return;
    audio.playSlash();
    const ps = playerCtrl.state;
    const hits = entities.strikeEnemiesNear(ps.x, ps.z, ps.facing);
    for (const h of hits) {
      if (h.defeated) {
        const res = questSys.recordEnemyDefeated(h.enemy);
        if (res.skiffUpgraded) ps.skiffTurboLevel = 2;
        audio.playChest();
      } else {
        questSys.pushNotice(`Hit ${h.enemy.name} (${h.enemy.hp}/${h.enemy.maxHp} HP)`, 'amber');
      }
    }
  }

  function handleToggleVehicle() {
    if (!started) return;
    const prev = playerCtrl.state.inVehicle;
    const changed = playerCtrl.toggleVehicle();
    if (changed) {
      audio.playMount(!prev);
      questSys.pushNotice(
        !prev ? 'Zephyr Skiff Ready — Skim Roads & Mirrormere Sea!' : 'Dismounted — On-Foot Exploration',
        'cyan',
      );
    } else if (prev) {
      questSys.pushNotice('Glide to shore before dismounting the Zephyr Skiff.', 'amber');
    }
  }

  function handleFastTravel(ws) {
    playerCtrl.teleportTo(ws.x + 4.5, ws.z + 4.5, 0);
    audio.playShrine();
    questSys.pushNotice(`Fast Traveled to ${ws.name}`, 'cyan');
  }

  const hud = createHudController({
    onStartGame() {
      started = true;
      audio.unlock();
      hud.showRegionBanner('Hearthwind Coast', 'Sunlit Terraces & Windmill Harbor');
    },
    onToggleVehicle: handleToggleVehicle,
    onBrewElixir() {
      if (questSys.brewElixir()) {
        audio.playGather();
        hud.forceRefreshPanels(questSys);
      }
    },
    onUseElixir() {
      if (questSys.useElixir(playerCtrl.state)) {
        audio.playGather();
        hud.forceRefreshPanels(questSys);
      }
    },
    onFastTravel: handleFastTravel,
    onPinWaypoint(x, z, label) {
      questSys.setCustomWaypoint({ x, z, label });
    },
    onCycleTime() {
      const preset = atmo.cycleTimePreset();
      atmo.setCycleRunning(false);
      questSys.pushNotice(`Sky shifted to ${preset.label}`, 'gold');
    },
    onCycleWeather() {
      const w = atmo.cycleWeather();
      questSys.pushNotice(`Weather changed to ${w.label}`, 'cyan');
    },
    onToggleMute() {
      audio.unlock();
      return audio.toggleMute();
    },
    onDismissVictory() {
      questSys.dismissVictory();
    },
  });

  const mapSys = createMapSystem(minimapCanvas, atlasCanvas, {
    onAtlasClick(wx, wz) {
      for (const ws of questSys.waystones) {
        if (Math.hypot(ws.x - wx, ws.z - wz) < 22) {
          if (ws.activated) {
            handleFastTravel(ws);
            hud.setAtlasOpen(false);
            return;
          }
          questSys.setCustomWaypoint({ x: ws.x, z: ws.z, label: ws.name });
          return;
        }
      }
      questSys.setCustomWaypoint({ x: wx, z: wz, label: 'Marked Route' });
    },
  });

  const camInput = createCameraAndInput(camera, viewport, scene, {
    onUserActivity() { audio.unlock(); },
    onToggleVehicle: handleToggleVehicle,
    onInteract: handleInteract,
    onAttack: handleAttack,
    onToggleAtlas() {
      if (!started) return;
      hud.setAtlasOpen(!hud.isAtlasOpen());
      if (hud.isAtlasOpen()) hud.forceRefreshPanels(questSys);
    },
    onToggleInventory() {
      if (!started) return;
      hud.setInventoryOpen(!hud.isInventoryOpen());
      if (hud.isInventoryOpen()) hud.forceRefreshPanels(questSys);
    },
    onUseElixir() {
      if (!started) return;
      if (questSys.useElixir(playerCtrl.state)) audio.playGather();
    },
    onCycleTime() {
      if (!started) return;
      const preset = atmo.cycleTimePreset();
      atmo.setCycleRunning(false);
      questSys.pushNotice(`Sky shifted to ${preset.label}`, 'gold');
    },
    onCycleWeather() {
      if (!started) return;
      const w = atmo.cycleWeather();
      questSys.pushNotice(`Weather changed to ${w.label}`, 'cyan');
    },
    onEscape() {
      if (hud.isDialogueOpen()) hud.closeDialogue();
      else if (hud.isAtlasOpen()) hud.setAtlasOpen(false);
      else if (hud.isInventoryOpen()) hud.setInventoryOpen(false);
    },
  });

  const shotPreset = applyShotPresetIfRequested({
    playerCtrl,
    entities,
    questSys,
    landmarks,
    atmo,
    camInput,
    hud,
    mapSys,
  });
  if (shotPreset) {
    started = true;
    lastBiomeId = getDominantBiome(playerCtrl.state.x, playerCtrl.state.z, playerCtrl.state.y).id;
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Verification telemetry & complete end-to-end systems audit hook
  window.__SOLMERE__ = {
    getState: () => {
      const counts = questSys.getSummaryCounts();
      return {
        x: Number(playerCtrl.state.x.toFixed(2)),
        y: Number(playerCtrl.state.y.toFixed(2)),
        z: Number(playerCtrl.state.z.toFixed(2)),
        inVehicle: playerCtrl.state.inVehicle,
        carryingCargo: playerCtrl.state.carryingCargo,
        hp: playerCtrl.state.hp,
        gold: questSys.inventory.gold,
        shrinesLit: counts.beaconsLit,
        shards: counts.shardsFound,
        deliveries: counts.cargoesDone,
        landmarksFound: counts.landmarksFound,
        victoryReached: counts.victoryReached,
        counts: WORLD_COUNTS,
        biome: getDominantBiome(playerCtrl.state.x, playerCtrl.state.z, playerCtrl.state.y).name,
        shot: shotPreset ? shotPreset.shot : null,
        ready: true,
      };
    },
    runSystemAudit: () => {
      // Exercises real Chart-Shard collection, Cargo pickup/delivery, NPC dialogue,
      // Alchemy brewing, Time/Weather cycle, Glider state, and 5-Beacon Victory win state.
      const firstShard = entities.shardNodes[0];
      entities.markShardCollected(firstShard);
      const shardRes = questSys.collectChartShard(firstShard.id);

      const cargoOk = questSys.pickupCargo('cargo_flour');
      playerCtrl.state.carryingCargo = cargoOk;
      const deliverRes = questSys.deliverCargo('cargo_flour');
      playerCtrl.state.carryingCargo = false;

      const brewOk = questSys.brewElixir();
      const timeAfter = atmo.cycleTimePreset().label;
      const weatherAfter = atmo.cycleWeather().label;

      // Relight remaining beacons to verify win state triggers cleanly
      for (const ws of questSys.waystones) {
        if (!ws.activated) relightBeaconById(ws.id);
      }
      hud.renderVictoryOverlay(questSys);

      return {
        shardCollected: shardRes.count,
        cargoPicked: cargoOk,
        cargoDelivered: deliverRes.delivered,
        elixirBrewed: brewOk,
        timeAfter,
        weatherAfter,
        beaconsLit: questSys.getSummaryCounts().beaconsLit,
        victoryReached: questSys.isVictoryReached(),
        victoryModalVisible: hud.isVictoryOpen(),
        worldCounts: WORLD_COUNTS,
      };
    },
  };

  let lastTime = performance.now();
  let elapsed = shotPreset ? shotPreset.fixedElapsed : 0;

  function stepFrame(now) {
    const dt = shotPreset ? 0.016 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!shotPreset) elapsed += dt;

    const ps = playerCtrl.state;
    const modalOpen = hud.isAtlasOpen() || hud.isInventoryOpen() || hud.isDialogueOpen() || hud.isVictoryOpen();
    const moveInput = started && !modalOpen && !shotPreset
      ? camInput.getMoveInput()
      : { forward: 0, right: 0, sprint: false, jumpPressed: false };

    if (!shotPreset) {
      playerCtrl.update(dt, elapsed, moveInput, camInput.camState.yaw);
    } else {
      playerCtrl.syncVisuals(elapsed);
    }

    // Automatic walk-through pickup for Chart-Shards & Landmark discovery on approach
    if (started && !shotPreset) {
      for (const sh of entities.shardNodes) {
        if (!sh.collected && Math.hypot(sh.x - ps.x, sh.z - ps.z) < 3.4) {
          entities.markShardCollected(sh);
          questSys.collectChartShard(sh.id);
          audio.playShard();
        }
      }
      for (const lm of LANDMARKS) {
        if (Math.hypot(lm.x - ps.x, lm.z - ps.z) < 26) {
          questSys.discoverLandmark(lm);
        }
      }
    }

    const biome = getDominantBiome(ps.x, ps.z, ps.y);
    if (started && biome.id !== lastBiomeId) {
      lastBiomeId = biome.id;
      questSys.discoverRegion(biome.name);
      if (!shotPreset) hud.showRegionBanner(biome.name, biome.subtitle);
    }

    const objective = questSys.getActiveObjective(ps.x, ps.z);
    if (objective && objective.isCustom && Math.hypot(objective.x - ps.x, objective.z - ps.z) < 9) {
      questSys.setCustomWaypoint(null);
      questSys.pushNotice('Arrived at marked route!', 'mint');
    }

    const focus = { x: ps.x, y: ps.y, z: ps.z };
    atmo.update(shotPreset ? 0 : dt, elapsed, focus);
    landmarks.update(shotPreset ? 0 : dt, elapsed, atmo.getLampGlow());
    props.update(shotPreset ? 0 : dt, elapsed, focus, biome.id);
    entities.update(shotPreset ? 0 : dt, elapsed, ps, questSys, (dmg, fx, fz) => {
      if (playerCtrl.applyDamage(dmg, fx, fz)) {
        questSys.pushNotice(`Struck by guardian (-${dmg} HP)! Press [Q] to heal`, 'amber');
      }
    });

    camInput.updateCamera(dt, elapsed, ps, objective, Boolean(shotPreset));
    questSys.updateNotices(shotPreset ? 0 : dt);
    audio.update(dt, ps, biome.id);

    const nearest = started && !modalOpen ? findNearestInteractable() : null;
    hud.update(shotPreset ? 0 : dt, {
      playerState: ps,
      questSys,
      biome,
      atmo,
      cameraYaw: camInput.camState.yaw,
      objective,
      nearestPrompt: nearest ? nearest.label : null,
    });

    mapSys.renderMinimap(ps, questSys, entities, objective);
    if (hud.isAtlasOpen()) {
      mapSys.renderAtlas(ps, questSys, entities, objective);
    }

    renderer.render(scene, camera);
    requestAnimationFrame(stepFrame);
  }

  requestAnimationFrame(stepFrame);
}

bootGame();
