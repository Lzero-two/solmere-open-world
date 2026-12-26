// Deterministic live-engine scene presets for playtesting and real browser capture.
// Every preset drives the real simulation, terrain, lighting, HUD, and synchronized map.

import { sampleWalkableHeight } from './world-terrain.js';

export function applyShotPresetIfRequested(context) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;

  const { playerCtrl, entities, questSys, landmarks, atmo, camInput, hud, mapSys } = context;
  const ps = playerCtrl.state;

  // Dismiss title overlay so live gameplay world & HUD are directly visible
  hud.hideTitle();
  atmo.setCycleRunning(false);

  if (shot === 'overlook') {
    // Cover Shot: Unobstructed panoramic hero vista! Explorer stands on sunlit grass crest
    // looking northeast down the Sunroad across Hearthwind Village & Windmill, Mirrormere
    // Viaducts & Lumen Spire Lighthouse, Verdant Weald, Cindersteppe Arch & Obelisk,
    // and Frostcrown Peaks' golden Astrolabe Citadel; Zephyr Skiff parked cleanly down-right.
    atmo.setTimePreset('afternoon');
    atmo.setWeather('clear');

    const px = -152.0;
    const pz = 171.2;
    playerCtrl.teleportTo(px, pz, 2.46);
    ps.inVehicle = false;
    ps.hp = 100;
    ps.stamina = 96;
    // Moor Zephyr Skiff cleanly at the harbor shoreline below so the grassy hillside stays uncluttered
    ps.skiff.x = -76.0;
    ps.skiff.z = 92.0;
    ps.skiff.facing = 1.65;
    ps.skiff.y = 0.85;
    playerCtrl.syncVisuals(14.2);

    camInput.setTrailEnabled(false);
    camInput.setOrbit(-0.66, 0.17, 12.0);
    camInput.setManualCamera({
      pos: [px - 4.4, ps.y + 3.45, pz + 6.2],
      look: [8, 22.0, -48],
    });
    questSys.setCustomWaypoint(null);
    questSys.notifications.length = 0;
    return { shot, fixedElapsed: 14.2 };
  }

  if (shot === 'village') {
    // Shot 2: Open-sky sunlit Hearthwind Village Square from the clear north-northeast plaza approach!
    // Hearthwind Waystone sits cleanly off to the left as a glowing accent; Explorer stands face-to-face
    // with Elder Alwin & Herbalist Linna with zero occlusion above the dialogue box; full uncropped
    // rotating Windmill stands cleanly to the right beneath open blue morning sky, clear of the compass.
    atmo.setTimePreset('morning');
    atmo.setWeather('clear');

    const px = -128.5;
    const pz = 111.5;
    playerCtrl.teleportTo(px, pz, -2.42);
    ps.inVehicle = false;
    ps.skiff.x = -96.0;
    ps.skiff.z = 92.0;
    ps.skiff.facing = 1.6;
    ps.skiff.y = sampleWalkableHeight(ps.skiff.x, ps.skiff.z).y + 0.55;
    playerCtrl.syncVisuals(22.8);

    questSys.inventory.gold = 145;
    questSys.inventory.items.moondew = 2;
    questSys.quests[1].progress = 2;
    questSys.notifications.length = 0;

    // Place Elder Alwin & Herbalist Linna cleanly facing Explorer in open cobblestone plaza
    const elder = entities.npcs[0];
    const ex = -131.8;
    const ez = 114.6;
    elder.group.position.set(ex, sampleWalkableHeight(ex, ez).y, ez);
    elder.group.rotation.y = Math.atan2(px - ex, pz - ez);

    const linna = entities.npcs[1];
    const lx = -135.2;
    const lz = 113.0;
    linna.group.position.set(lx, sampleWalkableHeight(lx, lz).y, lz);
    linna.group.rotation.y = Math.atan2(px - lx, pz - lz);
    hud.openDialogue(elder);

    // Clear open-sky camera north of the Waystone so Explorer, Elder Alwin, Windmill & cottages shine
    const baseY = ps.y;
    camInput.setTrailEnabled(false);
    camInput.setOrbit(0.76, 0.12, 16.0);
    camInput.setManualCamera({
      pos: [-115.2, baseY + 4.4, 96.8],
      look: [-139.0, baseY + 4.1, 118.8],
    });
    return { shot, fixedElapsed: 22.8 };
  }

  if (shot === 'skiff') {
    // Shot 3: Wide hero chase camera on the open turquoise expanse of Mirrormere Basin!
    // Full Zephyr Skiff + rider + crimson sun-sail + twin hydro-foam wakes centered lower-left
    // above the dock, framing broad sparkling lake, arched viaduct, and Cindersteppe Arch + Obelisk!
    atmo.setTimePreset('afternoon');
    atmo.setWeather('breeze');

    questSys.activateWaystone('shrine_lumen');
    landmarks.setShrineActivated('shrine_lumen');
    questSys.inventory.gold = 215;
    questSys.inventory.items.cinder_shard = 2;
    questSys.quests[2].progress = 2;
    questSys.notifications.length = 0;
    questSys.pushNotice('Hydro-Gliding across Mirrormere toward Cindersteppe', 'cyan');

    const sx = 18;
    const sz = 49;
    const heading = 1.18; // Cutting across open Mirrormere waters toward Cindersteppe arch & obelisk
    playerCtrl.teleportTo(sx, sz, heading);
    playerCtrl.mountSkiff(true);
    ps.skiff.x = sx;
    ps.skiff.z = sz;
    ps.skiff.y = 0.85;
    ps.skiff.facing = heading;
    ps.skiff.vx = Math.sin(heading) * 29;
    ps.skiff.vz = Math.cos(heading) * 29;
    ps.skiff.speed = 29;
    ps.skiff.overWater = true;
    ps.boostActive = true;
    ps.stamina = 78;

    for (let k = 0; k < 24; k += 1) {
      playerCtrl.update(0.03, 30 + k * 0.03, { forward: 1, right: 0, sprint: true, jumpPressed: false }, -1.8);
      ps.skiff.x = sx;
      ps.skiff.z = sz;
      ps.skiff.y = 0.85;
      ps.skiff.facing = heading;
    }
    playerCtrl.syncVisuals(31.4);

    // Classic hero high-rear-3/4 chase camera framing full hull + sail + twin foam wake over open water
    camInput.setTrailEnabled(false);
    camInput.setOrbit(-1.88, 0.2, 14.0);
    camInput.setManualCamera({
      pos: [sx - 12.6, 6.2, sz + 6.4],
      look: [56, 7.6, 39.5],
    });
    return { shot, fixedElapsed: 31.4 };
  }

  if (shot === 'peaks') {
    // Shot 4: Amber Twilight on Frostcrown Peaks — clean left-side alpine vista with Explorer,
    // snow pines, twilight horizon sky, and full uncropped Astrolabe Citadel; right-side displays
    // the synchronized 5-realm World Atlas with zero HUD overlap or stray parked skiff clutter.
    atmo.setTimePreset('sunset');
    atmo.setWeather('clear');

    questSys.activateWaystone('shrine_lumen');
    landmarks.setShrineActivated('shrine_lumen');
    questSys.activateWaystone('shrine_verdant');
    landmarks.setShrineActivated('shrine_verdant');
    questSys.activateWaystone('shrine_cinder');
    landmarks.setShrineActivated('shrine_cinder');
    questSys.inventory.gold = 390;
    questSys.inventory.items.frost_quartz = 3;
    questSys.inventory.items.ancient_relic = 3;
    questSys.quests[3].progress = 3;
    questSys.notifications.length = 0;
    questSys.pushNotice('Discovered Realm: Frostcrown Peaks (+25G)', 'cyan');

    const px = 6.5;
    const pz = -139.0;
    playerCtrl.teleportTo(px, pz, 2.86);
    ps.inVehicle = false;
    // Park skiff at the foothills camp out of the summit frame so the right edge stays crisp
    ps.skiff.x = -32.0;
    ps.skiff.z = -118.0;
    ps.skiff.facing = 0.4;
    ps.skiff.y = sampleWalkableHeight(ps.skiff.x, ps.skiff.z).y + 0.55;
    playerCtrl.syncVisuals(44.5);

    hud.setAtlasOpen(true);
    hud.forceRefreshPanels(questSys);

    camInput.setTrailEnabled(false);
    camInput.setOrbit(0.26, 0.14, 15.0);
    camInput.setManualCamera({
      pos: [-3.2, ps.y + 5.8, pz + 13.8],
      look: [44, 71.5, -182],
    });

    const obj = questSys.getActiveObjective(ps.x, ps.z);
    mapSys.renderAtlas(ps, questSys, entities, obj);
    return { shot, fixedElapsed: 44.5 };
  }

  return null;
}
