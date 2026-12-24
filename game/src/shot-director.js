// Deterministic live-engine scene presets for playtesting and real browser capture (v2.3).
// Every preset drives the real simulation, terrain, shaders, HUD, and 1:1 synchronized Atlas.

import { sampleWalkableHeight } from './world-terrain.js';

export function applyShotPresetIfRequested(context) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;

  const { playerCtrl, entities, questSys, landmarks, atmo, camInput, hud, mapSys } = context;
  const ps = playerCtrl.state;

  hud.hideTitle();
  atmo.setCycleRunning(false);

  if (shot === 'overlook') {
    // Cover Shot (768x480 hero): Unobstructed Sunlit Afternoon panorama from Hearthwind cliff crest (y=27.5m).
    // Explorer stands 100% clear with full boots & billowing gold-trimmed cape; full Windmill village at left;
    // vivid open turquoise Mirrormere at center-right with a clearly visible red sun-sail Zephyr Skiff carving
    // snow-white V-wake south of the viaducts; Lumen Spire, Frostcrown Citadel & sunlit Redrock Arch/Obelisk ahead!
    atmo.setTimePreset('afternoon');
    atmo.setWeather('clear');

    const px = -158.8;
    const pz = 168.8;
    playerCtrl.teleportTo(px, pz, 2.38);
    ps.inVehicle = false;
    ps.heroPose = 'overlook';
    ps.hp = 100;
    ps.stamina = 98;

    for (const id of ['cs_02', 'cs_04']) {
      questSys.collectChartShard(id);
      const node = entities.shardNodes.find((s) => s.id === id);
      if (node) entities.markShardCollected(node);
    }
    questSys.notifications.length = 0;
    questSys.updateNotices(10);

    // Sail red sun-crest Zephyr Skiff prominently across open unobstructed turquoise Mirrormere bay
    ps.skiff.x = -8.0;
    ps.skiff.z = 60.0;
    ps.skiff.facing = 0.88;
    ps.skiff.y = 0.92;
    ps.skiff.speed = 38;
    ps.skiff.overWater = true;
    ps.carryingCargo = true;
    playerCtrl.syncVisuals(14.6);

    camInput.setTrailEnabled(false);
    camInput.setOrbit(-0.68, 0.19, 11.0);
    camInput.setManualCamera({
      pos: [-164.0, ps.y + 4.8, 177.0],
      look: [-14.0, 14.2, -8.0],
    });
    questSys.setCustomWaypoint(null);
    return { shot, fixedElapsed: 14.6 };
  }

  if (shot === 'village') {
    // Shot 2 (256x160): Balanced Golden Morning wide-medium square interaction!
    // Camera pulls back to SE plaza edge (36m from Windmill) so all 4 X-posed Windmill sails sit 100%
    // inside open blue sky well below the compass & left of the minimap; Explorer, Elder Alwin, and
    // inward-facing Linna stand in a wide non-overlapping arc with full boots clearly visible above the
    // slim dialogue box, beside the warm crackling wood campfire, vibrant flowerbeds & bunting cottages!
    atmo.setTimePreset('morning');
    atmo.setWeather('clear');

    const px = -137.4;
    const pz = 116.2;
    playerCtrl.teleportTo(px, pz, 1.72);
    ps.inVehicle = false;
    ps.heroPose = 'dialogue';
    ps.skiff.x = -92.0;
    ps.skiff.z = 96.0;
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

    // Wide non-overlapping conversational arc: Explorer left 3/4 profile facing Elder, Elder center welcoming, Linna right facing inward
    const elder = entities.npcs[0];
    const ex = -135.4;
    const ez = 113.8;
    elder.group.position.set(ex, sampleWalkableHeight(ex, ez).y, ez);
    elder.group.rotation.y = 0.92;

    const linna = entities.npcs[1];
    const lx = -130.8;
    const lz = 111.4;
    linna.group.position.set(lx, sampleWalkableHeight(lx, lz).y, lz);
    linna.group.rotation.y = 0.24;

    // Keep Smith Torin at his workshop doorstep out of the lower-left frame edge
    const torin = entities.npcs[2];
    if (torin) {
      torin.group.position.set(-120.5, sampleWalkableHeight(-120.5, 130.0).y, 130.0);
    }

    for (const n of entities.npcs) n.marker.visible = false;
    hud.openDialogue(elder);

    const baseY = ps.y;
    camInput.setTrailEnabled(false);
    camInput.setOrbit(-0.84, 0.14, 16.0);
    camInput.setManualCamera({
      pos: [-117.2, baseY + 4.8, 124.2],
      look: [-145.5, baseY + 5.6, 109.2],
    });
    return { shot, fixedElapsed: 22.9 };
  }

  if (shot === 'skiff') {
    // Shot 3 (256x160): Front-lit Sunlit Afternoon open-sea hydro-skimming toward Cindersteppe!
    // Organic non-periodic turquoise-to-sapphire waves (zero grid), oak-and-gold cargo crate on deck,
    // streamlined red sun-sail skiff positioned cleanly in mid-lower frame so the wide 24m snow-white
    // V-shaped hydro-foam wake fans dramatically across open water toward sunlit Redrock Arch & Obelisk.
    atmo.setTimePreset('afternoon');
    atmo.setWeather('breeze');

    questSys.activateWaystone('shrine_lumen');
    landmarks.setShrineActivated('shrine_lumen');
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

    const sx = 20.0;
    const sz = 46.0;
    const heading = 1.24;
    playerCtrl.teleportTo(sx, sz, heading);
    playerCtrl.mountSkiff(true);
    ps.skiff.x = sx;
    ps.skiff.z = sz;
    ps.skiff.y = 0.85;
    ps.skiff.facing = heading;
    ps.skiff.vx = Math.sin(heading) * 34;
    ps.skiff.vz = Math.cos(heading) * 34;
    ps.skiff.speed = 34;
    ps.skiff.overWater = true;
    ps.boostActive = true;
    ps.stamina = 84;
    playerCtrl.syncVisuals(31.8);

    // Move soaring seabirds higher out of canyon rock skyline so zero white specks clutter the arch
    for (const b of entities.birds) b.group.visible = false;

    // Elevated wide chase camera leaving generous lower-left turquoise sea for the dramatic V-wake
    camInput.setTrailEnabled(false);
    camInput.setOrbit(-1.75, 0.24, 24.0);
    camInput.setManualCamera({
      pos: [sx - 26.5, 11.2, sz + 15.8],
      look: [66.0, 7.6, 52.0],
    });
    return { shot, fixedElapsed: 31.8 };
  }

  if (shot === 'peaks') {
    // Shot 4 (256x160): Pure cloud-free Aurora Twilight on Frostcrown Citadel snow terrace + 1:1 Atlas!
    // Standing directly on the wide flat summit snow terrace ensures 100% pristine white snow foreground
    // beneath the Explorer's boots (zero dark purple void below); zero foreground clouds ever cross the
    // Astrolabe rings, leaving crisp flowing emerald-violet aurora ribbons filling the northern sky!
    atmo.setTimePreset('sunset');
    atmo.setWeather('clear');

    for (const id of ['shrine_lumen', 'shrine_verdant', 'shrine_cinder']) {
      questSys.activateWaystone(id);
      landmarks.setShrineActivated(id);
    }
    questSys.inventory.gold = 440;
    questSys.notifications.length = 0;
    questSys.updateNotices(10);

    const px = 12.2;
    const pz = -153.5;
    playerCtrl.teleportTo(px, pz, 2.95);
    ps.inVehicle = false;
    ps.heroPose = 'summit';
    ps.skiff.x = -32.0;
    ps.skiff.z = -118.0;
    ps.skiff.facing = 0.4;
    ps.skiff.y = sampleWalkableHeight(ps.skiff.x, ps.skiff.z).y + 0.55;
    playerCtrl.syncVisuals(44.5);

    hud.setAtlasOpen(true);
    hud.forceRefreshPanels(questSys);

    camInput.setTrailEnabled(false);
    camInput.setOrbit(0.22, 0.1, 12.0);
    camInput.setManualCamera({
      pos: [1.5, ps.y + 3.4, pz + 12.6],
      look: [39.0, 82.0, -182.0],
    });

    const obj = questSys.getActiveObjective(ps.x, ps.z);
    mapSys.renderAtlas(ps, questSys, entities, obj);
    return { shot, fixedElapsed: 44.5 };
  }

  return null;
}
