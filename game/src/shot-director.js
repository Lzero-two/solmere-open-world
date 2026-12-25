// Deterministic live-engine scene presets for playtesting and real browser capture (v3).
// Every preset drives the real simulation, terrain, shaders, Windrings, Leylines & 1:1 Atlas.

import { sampleWalkableHeight } from './world-terrain.js';

export function applyShotPresetIfRequested(context) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;

  const { playerCtrl, entities, questSys, landmarks, windLeylines, atmo, camInput, hud, mapSys } = context;
  const ps = playerCtrl.state;

  hud.hideTitle();
  hud.setDockVisible(false);
  atmo.setCycleRunning(false);

  if (shot === 'overlook') {
    // Cover Shot (768x480 hero): Golden Horizon 3/4 elevated swooping glide panorama!
    // Camera floats above & to the left-rear of the Explorer so low golden sun illuminates the sculpted
    // Sunwing Glider top surface & crimson cape; feathered azure ribbons trail gracefully behind;
    // open-sky Windring #1 guides sightline toward Hearthwind Mill, turquoise Mirrormere, Lumen Spire,
    // Redrock Arch, Solar Obelisk, and twin arched Golden Sky-Leylines crowning Frostcrown Citadel!
    atmo.setTimePreset('golden');
    atmo.setWeather('clear');

    questSys.activateWaystone('shrine_lumen');
    landmarks.setShrineActivated('shrine_lumen');
    windLeylines.activateLeyline('shrine_lumen');

    for (const id of ['cs_01', 'cs_02', 'cs_04']) {
      questSys.collectChartShard(id);
      const node = entities.shardNodes.find((s) => s.id === id);
      if (node) entities.markShardCollected(node);
    }
    questSys.notifications.length = 0;
    questSys.updateNotices(10);

    const px = -148.5;
    const pz = 160.5;
    const gY = sampleWalkableHeight(px, pz).y;
    playerCtrl.teleportTo(px, pz, 2.34, gY + 10.6);
    ps.inVehicle = false;
    ps.grounded = false;
    ps.gliding = true;
    ps.heroPose = 'glide';
    ps.hp = 100;
    ps.stamina = 92;

    // Showcase the red sun-sail Zephyr Skiff skimming Mirrormere bay with glowing V-wake below
    ps.skiff.x = -12.0;
    ps.skiff.z = 62.0;
    ps.skiff.facing = 0.92;
    ps.skiff.y = 0.92;
    ps.skiff.speed = 38;
    ps.skiff.overWater = true;
    ps.carryingCargo = true;
    playerCtrl.syncVisuals(14.6);

    camInput.setTrailEnabled(false);
    camInput.setOrbit(-0.62, 0.24, 12.2);
    camInput.setManualCamera({
      pos: [-158.8, gY + 15.8, 167.2],
      look: [-14.0, 14.5, -14.0],
    });
    questSys.setCustomWaypoint(null);
    return { shot, fixedElapsed: 14.6 };
  }

  if (shot === 'village') {
    // Shot 2 (256x160): Lively Amber Morning village square with tight framing (zero empty mud foreground!).
    // Explorer strides into sunlit foreground right of the crackling campfire; Elder Alwin & Linna wave
    // beside the lattice-sail Windmill & warm mullion-window cottages; grazing Moss Stag on the meadow!
    atmo.setTimePreset('morning');
    atmo.setWeather('clear');

    const px = -131.6;
    const pz = 119.8;
    playerCtrl.teleportTo(px, pz, -2.28);
    ps.inVehicle = false;
    ps.heroPose = 'dialogue';
    ps.skiff.x = -96.0;
    ps.skiff.z = 98.0;
    ps.skiff.facing = 1.6;
    ps.skiff.y = sampleWalkableHeight(ps.skiff.x, ps.skiff.z).y + 0.55;
    playerCtrl.syncVisuals(22.9);

    questSys.inventory.gold = 145;
    for (const id of ['cs_01', 'cs_02', 'cs_03']) {
      questSys.collectChartShard(id);
      const node = entities.shardNodes.find((s) => s.id === id);
      if (node) entities.markShardCollected(node);
    }
    questSys.pickupCargo('cargo_flour');
    questSys.deliverCargo('cargo_flour');
    questSys.notifications.length = 0;
    questSys.updateNotices(10);

    const elder = entities.npcs[0];
    elder.group.position.set(-135.2, sampleWalkableHeight(-135.2, 113.8).y, 113.8);
    elder.group.rotation.y = 0.62;
    elder.marker.visible = true;

    const linna = entities.npcs[1];
    linna.group.position.set(-128.8, sampleWalkableHeight(-128.8, 113.8).y, 113.8);
    linna.group.rotation.y = -0.35;
    linna.marker.visible = true;

    const torin = entities.npcs[2];
    if (torin) {
      torin.group.position.set(-122.0, sampleWalkableHeight(-122.0, 129.0).y, 129.0);
    }

    if (entities.deerList[0]) {
      const dx = -140.4;
      const dz = 107.2;
      entities.deerList[0].x = dx;
      entities.deerList[0].z = dz;
      entities.deerList[0].group.position.set(dx, sampleWalkableHeight(dx, dz).y, dz);
      entities.deerList[0].group.rotation.y = 1.35;
    }

    const baseY = ps.y;
    camInput.setTrailEnabled(false);
    camInput.setOrbit(-0.82, 0.14, 13.5);
    camInput.setManualCamera({
      pos: [-123.6, baseY + 2.85, 125.6],
      look: [-140.8, baseY + 5.9, 111.4],
    });
    return { shot, fixedElapsed: 22.9 };
  }

  if (shot === 'skiff') {
    // Shot 3 (256x160): Bright side-lit Sunlit Azure hydro-carving straight toward Sea Windrings & Redrock Arch!
    // Front-side sunlit mesas glow warm terracotta-gold; crystal rippled turquoise sea sparkles beneath the
    // banking red-sail Zephyr Skiff with feathered sea-spray mist, clean V-wake, floating Sea Gates & gulls!
    atmo.setTimePreset('afternoon');
    atmo.setWeather('breeze');

    questSys.activateWaystone('shrine_lumen');
    landmarks.setShrineActivated('shrine_lumen');
    windLeylines.activateLeyline('shrine_lumen');
    questSys.pickupCargo('cargo_oil');
    questSys.deliverCargo('cargo_oil');
    questSys.pickupCargo('cargo_ore');
    ps.carryingCargo = true;
    questSys.inventory.gold = 260;
    for (const id of ['cs_06', 'cs_07']) {
      questSys.collectChartShard(id);
      const node = entities.shardNodes.find((s) => s.id === id);
      if (node) entities.markShardCollected(node);
    }
    questSys.notifications.length = 0;
    questSys.updateNotices(10);

    const sx = 38.0;
    const sz = 52.0;
    const heading = 1.18;
    playerCtrl.teleportTo(sx, sz, heading);
    playerCtrl.mountSkiff(true);
    ps.skiff.x = sx;
    ps.skiff.z = sz;
    ps.skiff.y = 0.88;
    ps.skiff.facing = heading;
    ps.skiff.vx = Math.sin(heading) * 38;
    ps.skiff.vz = Math.cos(heading) * 38;
    ps.skiff.speed = 38;
    ps.skiff.overWater = true;
    ps.skiff.roll = -0.21;
    ps.boostActive = true;
    ps.stamina = 86;
    playerCtrl.syncVisuals(31.8);

    // Keep soaring gulls comfortably below the top compass bar
    for (const b of entities.birds) {
      b.group.visible = true;
      if (b.alt > 28) b.alt = 22;
    }

    camInput.setTrailEnabled(false);
    camInput.setOrbit(-1.62, 0.14, 14.0);
    camInput.setManualCamera({
      pos: [sx - 12.4, 5.2, sz + 7.2],
      look: [86.0, 9.8, 56.0],
    });
    return { shot, fixedElapsed: 31.8 };
  }

  if (shot === 'peaks') {
    // Shot 4 (256x160): Aurora Twilight Astrolabe Awakening + Flush-Right High-Clarity 1:1 Atlas!
    // Explorer stands squarely on the upper snow terrace stairs raising the glowing Prism Blade right
    // in the lower-left hero zone, framed against fluted columns, full triple-ring Astrolabe,
    // soft converging Golden Sky-Leylines, polar aurora, and crisp 1:1 Archipelago Atlas!
    atmo.setTimePreset('sunset');
    atmo.setWeather('clear');

    for (const id of ['shrine_lumen', 'shrine_verdant', 'shrine_cinder', 'shrine_frost']) {
      questSys.activateWaystone(id);
      landmarks.setShrineActivated(id);
      windLeylines.activateLeyline(id);
    }
    questSys.dismissVictory();
    questSys.inventory.gold = 480;
    questSys.notifications.length = 0;
    questSys.updateNotices(10);

    // Place Explorer directly on the elevated Astrolabe snow terrace stairs (y≈60m) cleanly in frame!
    const px = 14.2;
    const pz = -157.8;
    playerCtrl.teleportTo(px, pz, 2.92);
    ps.inVehicle = false;
    ps.heroPose = 'ritual';
    ps.skiff.x = -32.0;
    ps.skiff.z = -118.0;
    ps.skiff.facing = 0.4;
    ps.skiff.y = sampleWalkableHeight(ps.skiff.x, ps.skiff.z).y + 0.55;
    playerCtrl.syncVisuals(44.5);

    // Hide distant circling gulls so zero tiny dark specks clutter the Astrolabe rings
    for (const b of entities.birds) b.group.visible = false;

    windLeylines.spawnBurst(18, sampleWalkableHeight(18, -162).y + 3.2, -162, 0xffe478);

    hud.setAtlasOpen(true);
    hud.forceRefreshPanels(questSys);

    camInput.setTrailEnabled(false);
    camInput.setOrbit(0.24, 0.12, 20.0);
    camInput.setManualCamera({
      pos: [6.4, ps.y + 4.4, -137.4],
      look: [26.8, ps.y + 16.4, -182.0],
    });

    const obj = questSys.getActiveObjective(ps.x, ps.z);
    mapSys.renderAtlas(ps, questSys, entities, obj);
    return { shot, fixedElapsed: 44.5 };
  }

  return null;
}
