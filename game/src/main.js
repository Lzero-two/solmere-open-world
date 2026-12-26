// Solmere: Horizon of Five Realms — Main Entry Point & Game Orchestrator
// Pure static ES module architecture powered by offline Three.js WebGL2 + WebAudio.

import * as THREE from 'three';
import { createQuestAndInventory } from './quest-inventory.js';
import { createAudioSynth } from './audio-synth.js';
import { createCameraAndInput } from './camera-input.js';
import { buildTerrainMesh, getDominantBiome, sampleTerrainHeight } from './world-terrain.js';
import { createHudController } from './hud-ui.js';
import { createMapSystem } from './minimap-atlas.js';
import { createAtmosphereAndWater } from './sky-water.js';
import { buildBiomeProps } from './biome-props.js';
import { buildWorldEntities } from './entities-ai.js';
import { createPlayerAndVehicle } from './player-vehicle.js';
import { buildLandmarksAndVillage } from './landmarks-village.js';
import { applyShotPresetIfRequested } from './shot-director.js';

function bootGame() {
  const viewport = document.getElementById('game-canvas');
  const minimapCanvas = document.getElementById('minimap-canvas');
  const atlasCanvas = document.getElementById('atlas-canvas');

  // Renderer with cinema-grade ACES Filmic tone mapping & soft PCF shadows
  const renderer = new THREE.WebGLRenderer({
    canvas: viewport,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.35, 1300);

  // Build world layers cleanly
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
    let bestDist = 7.2;

    // 1. Waystone Shrines (check vertical proximity so high-altitude gliding cannot trigger ground prompts)
    for (const ws of questSys.waystones) {
      const d = Math.hypot(ws.x - ps.x, ws.z - ps.z);
      const wy = sampleTerrainHeight(ws.x, ws.z);
      if (d < bestDist && !ws.activated && Math.abs(wy - ps.y) <= 4.5) {
        bestDist = d;
        best = { kind: 'shrine', item: ws, label: `[E] Rekindle ${ws.name}` };
      }
    }

    // 2. Village NPCs
    for (const npc of entities.npcs) {
      const d = Math.hypot(npc.x - ps.x, npc.z - ps.z);
      if (d < Math.min(bestDist, 5.4) && Math.abs(npc.y - ps.y) <= 4.0) {
        bestDist = d;
        best = { kind: 'npc', item: npc, label: `[E] Speak with ${npc.name} (${npc.role})` };
      }
    }

    // 3. Treasure Chests
    for (const ch of entities.chests) {
      if (ch.opened) continue;
      const d = Math.hypot(ch.x - ps.x, ch.z - ps.z);
      if (d < Math.min(bestDist, 5.2) && Math.abs(ch.y - ps.y) <= 4.0) {
        bestDist = d;
        best = { kind: 'chest', item: ch, label: `[E] Open ${ch.name}` };
      }
    }

    // 4. Gatherable Blooms & Crystals
    for (const g of entities.gatherables) {
      if (g.collected) continue;
      const d = Math.hypot(g.x - ps.x, g.z - ps.z);
      if (d < Math.min(bestDist, 5.0) && Math.abs(g.y - ps.y) <= 4.0) {
        bestDist = d;
        const name = g.item === 'moondew' ? 'Moondew Bloom' : g.item === 'cinder_shard' ? 'Cinder Shard' : 'Frost Quartz';
        best = { kind: 'gather', item: g, label: `[E] Gather ${name}` };
      }
    }

    // 5. Parked Zephyr Skiff nearby
    if (!ps.inVehicle) {
      const sd = Math.hypot(ps.skiff.x - ps.x, ps.skiff.z - ps.z);
      if (sd < Math.min(bestDist, 5.8) && Math.abs(ps.skiff.y - ps.y) <= 4.5) {
        best = { kind: 'skiff', item: ps.skiff, label: '[E] / [V] Board Zephyr Skiff' };
      }
    }

    return best;
  }

  function handleInteract() {
    if (!started || hud.isAtlasOpen() || hud.isInventoryOpen()) return;
    if (hud.isDialogueOpen()) {
      hud.closeDialogue();
      return;
    }
    const target = findNearestInteractable();
    if (!target) return;

    if (target.kind === 'shrine') {
      if (questSys.activateWaystone(target.item.id)) {
        landmarks.setShrineActivated(target.item.id);
        audio.playShrine();
      }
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
    if (!started || hud.isAtlasOpen() || hud.isInventoryOpen() || hud.isDialogueOpen()) return;
    const prev = playerCtrl.state.inVehicle;
    const changed = playerCtrl.toggleVehicle();
    if (changed) {
      audio.playMount(!prev);
      questSys.pushNotice(
        !prev ? 'Zephyr Skiff Ready — Skim Land & Mirrormere Water!' : 'Dismounted — On-Foot Exploration',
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

  function startExpedition() {
    if (started) return false;
    started = true;
    hud.hideTitle();
    audio.unlock();
    hud.showRegionBanner('Hearthwind Coast', 'Sunlit Terraces & Windmill Harbor');
    questSys.pushNotice(
      'Follow the golden trail to Lumen Spire Waystone (213m) — [V] Skiff · [E] Interact · [M] Atlas',
      'gold',
      6.0,
    );
    return true;
  }

  function handleToggleAtlas() {
    if (!started) return;
    if (hud.isDialogueOpen()) hud.closeDialogue();
    hud.setAtlasOpen(!hud.isAtlasOpen());
    if (hud.isAtlasOpen()) hud.forceRefreshPanels(questSys);
  }

  function handleToggleInventory() {
    if (!started) return;
    if (hud.isDialogueOpen()) hud.closeDialogue();
    hud.setInventoryOpen(!hud.isInventoryOpen());
    if (hud.isInventoryOpen()) hud.forceRefreshPanels(questSys);
  }

  function handleCycleTime() {
    if (!started) return;
    const preset = atmo.cycleTimePreset();
    atmo.setCycleRunning(false);
    questSys.pushNotice(`Sky shifted to ${preset.label}`, 'gold');
  }

  function handleCycleWeather() {
    if (!started) return;
    const w = atmo.cycleWeather();
    questSys.pushNotice(`Weather changed to ${w.label}`, 'cyan');
  }

  const hud = createHudController({
    onStartGame: startExpedition,
    onToggleVehicle: handleToggleVehicle,
    onToggleAtlas: handleToggleAtlas,
    onToggleInventory: handleToggleInventory,
    onBrewElixir() {
      if (!started) return;
      if (questSys.brewElixir()) {
        audio.playGather();
        hud.forceRefreshPanels(questSys);
      }
    },
    onUseElixir() {
      if (!started) return;
      if (questSys.useElixir(playerCtrl.state)) {
        audio.playGather();
        hud.forceRefreshPanels(questSys);
      }
    },
    onFastTravel: handleFastTravel,
    onPinWaypoint(x, z, label) {
      questSys.setCustomWaypoint({ x, z, label });
    },
    onCycleTime: handleCycleTime,
    onCycleWeather: handleCycleWeather,
    onToggleMute() {
      audio.unlock();
      return audio.toggleMute();
    },
  });

  const mapSys = createMapSystem(minimapCanvas, atlasCanvas, {
    onAtlasClick(wx, wz) {
      // Check if clicking near an activated Waystone for instant fast travel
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
    onUserActivity() {
      audio.unlock();
    },
    onStartFromKey: startExpedition,
    onToggleVehicle: handleToggleVehicle,
    onInteract: handleInteract,
    onAttack: handleAttack,
    onToggleAtlas: handleToggleAtlas,
    onToggleInventory: handleToggleInventory,
    onUseElixir() {
      if (!started) return;
      if (questSys.useElixir(playerCtrl.state)) {
        audio.playGather();
        hud.forceRefreshPanels(questSys);
      }
    },
    onCycleTime: handleCycleTime,
    onCycleWeather: handleCycleWeather,
    onEscape() {
      if (hud.isDialogueOpen()) hud.closeDialogue();
      else if (hud.isAtlasOpen()) hud.setAtlasOpen(false);
      else if (hud.isInventoryOpen()) hud.setInventoryOpen(false);
    },
  });

  // Check if launched in deterministic screenshot/verification preset mode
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

  // Expose lightweight debug telemetry hook for automated playtest verification
  window.__SOLMERE__ = {
    getState: () => ({
      started,
      x: Number(playerCtrl.state.x.toFixed(2)),
      y: Number(playerCtrl.state.y.toFixed(2)),
      z: Number(playerCtrl.state.z.toFixed(2)),
      inVehicle: playerCtrl.state.inVehicle,
      hp: playerCtrl.state.hp,
      gold: questSys.inventory.gold,
      shrinesLit: questSys.waystones.filter((w) => w.activated).length,
      chestsOpened: entities.chests.filter((c) => c.opened).length,
      biome: getDominantBiome(playerCtrl.state.x, playerCtrl.state.z, playerCtrl.state.y).name,
      shot: shotPreset ? shotPreset.shot : null,
      ready: true,
    }),
  };

  let lastTime = performance.now();
  let elapsed = shotPreset ? shotPreset.fixedElapsed : 0;

  function stepFrame(now) {
    const dt = shotPreset ? 0.016 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!shotPreset) elapsed += dt;

    const ps = playerCtrl.state;
    const modalOpen = hud.isAtlasOpen() || hud.isInventoryOpen() || hud.isDialogueOpen();
    const moveInput = started && !modalOpen && !shotPreset
      ? camInput.getMoveInput()
      : { forward: 0, right: 0, sprint: false, jumpPressed: false };

    if (!shotPreset) {
      playerCtrl.update(dt, elapsed, moveInput, camInput.camState.yaw);
    } else {
      playerCtrl.syncVisuals(elapsed);
    }

    const biome = getDominantBiome(ps.x, ps.z, ps.y);
    if (started && biome.id !== lastBiomeId) {
      lastBiomeId = biome.id;
      questSys.discoverRegion(biome.name);
      if (!shotPreset) hud.showRegionBanner(biome.name, biome.subtitle);
    }

    const objective = questSys.getActiveObjective(ps.x, ps.z);

    // Clear custom waypoint automatically upon arrival
    if (objective && objective.isCustom && Math.hypot(objective.x - ps.x, objective.z - ps.z) < 9) {
      questSys.setCustomWaypoint(null);
      questSys.pushNotice('Arrived at marked waypoint!', 'mint');
    }

    const focus = { x: ps.x, y: ps.y, z: ps.z };
    atmo.update(shotPreset ? 0 : dt, elapsed, focus);
    landmarks.update(shotPreset ? 0 : dt, elapsed, atmo.getLampGlow());
    props.update(shotPreset ? 0 : dt, elapsed, focus, biome.id);
    entities.update(shotPreset ? 0 : dt, elapsed, ps, (dmg, fx, fz) => {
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
