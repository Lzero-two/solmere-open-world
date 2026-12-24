// Living world entities: 6 Village & Outpost NPCs, 24 floating Chart-Shards,
// 6 Cargo Pickup/Dropoff beacons, Moss Stags, 16 soaring coastal & alpine birds,
// patrolling Constructs, gatherables, and 8 hidden treasure chests.

import * as THREE from 'three';
import { CARGO_CONTRACTS, CHART_SHARDS, NPC_DEFS } from './config.js';
import { clamp, createRng, lerpAngle } from './noise-math.js';
import { sampleWalkableHeight } from './world-terrain.js';

function createSoftGlowTex(innerHex, outerRgba) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0.0, innerHex);
  g.addColorStop(0.38, outerRgba);
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function buildNpcCharacters(root) {
  const npcs = [];
  const matSkin = new THREE.MeshStandardMaterial({ color: 0xeec49c, roughness: 0.66 });
  const matHair = new THREE.MeshStandardMaterial({ color: 0x4b3526, roughness: 0.88 });
  const matWhiteBeard = new THREE.MeshStandardMaterial({ color: 0xebe8df, roughness: 0.84 });
  const matEye = new THREE.MeshBasicMaterial({ color: 0x1e2530 });
  const matStaff = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.88 });
  const matGoldTrim = new THREE.MeshStandardMaterial({ color: 0xf0c659, roughness: 0.32, metalness: 0.7 });
  const matMarker = new THREE.MeshBasicMaterial({ color: 0xffe46b });

  for (const def of NPC_DEFS) {
    const g = new THREE.Group();
    const y = sampleWalkableHeight(def.x, def.z).y;
    g.position.set(def.x, y, def.z);
    g.rotation.y = def.facing;

    const robeMat = new THREE.MeshStandardMaterial({ color: def.cloakColor, roughness: 0.8 });
    const tunicMat = new THREE.MeshStandardMaterial({ color: def.tunicColor, roughness: 0.82 });

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.43, 0.96, 10), robeMat);
    skirt.position.y = 0.52;
    skirt.castShadow = true;
    g.add(skirt);

    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.31, 0.14, 10), matGoldTrim);
    sash.position.y = 0.98;
    g.add(sash);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.66, 10), tunicMat);
    torso.position.y = 1.32;
    torso.castShadow = true;
    g.add(torso);

    const shawl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.45, 0.3, 10), robeMat);
    shawl.position.y = 1.54;
    shawl.castShadow = true;
    g.add(shawl);

    const armGeo = new THREE.CapsuleGeometry(0.095, 0.44, 4, 8);
    const handGeo = new THREE.SphereGeometry(0.09, 8, 6);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeo, tunicMat);
      arm.position.set(side * 0.4, 1.3, 0.06);
      arm.rotation.z = side * 0.2;
      arm.rotation.x = side === 1 ? -0.35 : -0.14;
      arm.castShadow = true;
      g.add(arm);
      const hand = new THREE.Mesh(handGeo, matSkin);
      hand.position.set(side * 0.46, 1.02, side === 1 ? 0.22 : 0.12);
      g.add(hand);
    }

    if (def.id === 'elder_alwin') {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.3, 6), matStaff);
      staff.position.set(0.56, 1.15, 0.24);
      staff.castShadow = true;
      g.add(staff);
      const staffOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), matMarker);
      staffOrb.position.set(0.56, 2.34, 0.24);
      g.add(staffOrb);
    } else if (def.id === 'herbalist_linna') {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.26, 8), matStaff);
      basket.position.set(0.48, 0.96, 0.24);
      g.add(basket);
      const herbs = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.18, 0),
        new THREE.MeshStandardMaterial({ color: 0x62e88a, emissive: 0x206835, emissiveIntensity: 0.5 }),
      );
      herbs.position.set(0.48, 1.12, 0.24);
      g.add(herbs);
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), matSkin);
    head.position.y = 1.88;
    head.castShadow = true;
    g.add(head);
    for (const ex of [-0.085, 0.085]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), matEye);
      eye.position.set(ex, 1.9, 0.21);
      g.add(eye);
    }

    if (def.id === 'elder_alwin') {
      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 8), matWhiteBeard);
      beard.rotation.x = Math.PI;
      beard.position.set(0, 1.66, 0.17);
      g.add(beard);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.06, 12), robeMat);
      brim.position.y = 2.06;
      g.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.24, 10), robeMat);
      crown.position.y = 2.18;
      g.add(crown);
    } else {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), matHair);
      hair.position.set(0, 1.91, -0.02);
      g.add(hair);
      const sunHat = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.06, 12), robeMat);
      sunHat.position.y = 2.08;
      g.add(sunHat);
    }

    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), matMarker);
    marker.position.y = 2.75;
    g.add(marker);

    root.add(g);
    npcs.push({ ...def, y, group: g, marker });
  }
  return npcs;
}

export function buildChartShardsAndCargoes(root) {
  const shardNodes = [];
  const goldGlowTex = createSoftGlowTex('#fff8d4', 'rgba(255,204,72,0.55)');
  const cyanGlowTex = createSoftGlowTex('#e8ffff', 'rgba(72,226,255,0.55)');

  const shardMat = new THREE.MeshStandardMaterial({
    color: 0xffe478,
    emissive: 0xffb830,
    emissiveIntensity: 1.15,
    roughness: 0.18,
    metalness: 0.72,
  });
  const shardRingMat = new THREE.MeshBasicMaterial({
    color: 0xffdf70,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });

  for (const s of CHART_SHARDS) {
    const sy = sampleWalkableHeight(s.x, s.z).y;
    const g = new THREE.Group();
    g.position.set(s.x, sy, s.z);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), shardMat);
    crystal.scale.set(0.75, 1.45, 0.75);
    crystal.position.y = 1.45;
    crystal.castShadow = true;
    g.add(crystal);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: goldGlowTex,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.y = 1.45;
    halo.scale.set(2.8, 2.8, 1);
    g.add(halo);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 18), shardRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12;
    g.add(ring);

    root.add(g);
    shardNodes.push({ ...s, y: sy, collected: false, group: g, crystal, halo });
  }

  // 6 Cargo Pickup Crates + Delivery Dropzone Pads
  const cargoNodes = [];
  const crateWood = new THREE.MeshStandardMaterial({ color: 0x8a562d, roughness: 0.78 });
  const crateBand = new THREE.MeshStandardMaterial({
    color: 0x52ebff,
    emissive: 0x1ea8cc,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  for (const c of CARGO_CONTRACTS) {
    const fy = sampleWalkableHeight(c.fromX, c.fromZ).y;
    const ty = sampleWalkableHeight(c.toX, c.toZ).y;

    const pickupGroup = new THREE.Group();
    pickupGroup.position.set(c.fromX, fy, c.fromZ);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.92, 1.15), crateWood);
    box.position.y = 0.46;
    box.castShadow = true;
    box.receiveShadow = true;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 1.2), crateBand);
    strap.position.y = 0.52;
    const beacon = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cyanGlowTex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    beacon.position.y = 1.55;
    beacon.scale.set(2.2, 2.2, 1);
    pickupGroup.add(box, strap, beacon);
    root.add(pickupGroup);

    const dropGroup = new THREE.Group();
    dropGroup.position.set(c.toX, ty, c.toZ);
    const dropRing = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.15, 24),
      new THREE.MeshBasicMaterial({
        color: 0x61f2a8,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    dropRing.rotation.x = -Math.PI / 2;
    dropRing.position.y = 0.14;
    const dropPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 1.2, 16, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x61f2a8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    dropPillar.position.y = 8;
    dropGroup.add(dropRing, dropPillar);
    dropGroup.visible = false;
    root.add(dropGroup);

    cargoNodes.push({
      ...c,
      fromY: fy,
      toY: ty,
      pickupGroup,
      dropGroup,
      beacon,
    });
  }

  return { shardNodes, cargoNodes };
}

export function buildWorldEntities(scene) {
  const root = new THREE.Group();
  root.name = 'SolmereEntities';
  scene.add(root);

  const rng = createRng(7331);
  const npcs = buildNpcCharacters(root);
  const { shardNodes, cargoNodes } = buildChartShardsAndCargoes(root);

  // Wildlife: 6 Moss Stags & 16 Soaring Sea/Mountain Birds
  const deerList = [];
  const stagMat = new THREE.MeshStandardMaterial({ color: 0x9c6e46, roughness: 0.86 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0xe6d6b8, roughness: 0.72 });
  const deerSpots = [
    [-118, 62], [-142, 34], [-132, -56], [-165, -72], [-92, -96], [-124, 152],
  ];
  for (let i = 0; i < deerSpots.length; i += 1) {
    const [dx, dz] = deerSpots[i];
    const dy = sampleWalkableHeight(dx, dz).y;
    const dg = new THREE.Group();
    dg.position.set(dx, dy, dz);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 1.55), stagMat);
    body.position.y = 1.15;
    body.castShadow = true;
    dg.add(body);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.78, 0.42), stagMat);
    neck.position.set(0, 1.62, 0.65);
    neck.rotation.x = 0.25;
    dg.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.56), stagMat);
    head.position.set(0, 1.98, 0.92);
    dg.add(head);
    for (const side of [-1, 1]) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.75, 5), antlerMat);
      ant.position.set(side * 0.22, 2.34, 0.82);
      ant.rotation.z = -side * 0.45;
      dg.add(ant);
    }
    const legs = [];
    for (const [lx, lz] of [[-0.25, 0.48], [0.25, 0.48], [-0.25, -0.52], [0.25, -0.52]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.96, 0.16), stagMat);
      leg.position.set(lx, 0.48, lz);
      leg.castShadow = true;
      dg.add(leg);
      legs.push(leg);
    }
    root.add(dg);
    deerList.push({
      group: dg, legs, homeX: dx, homeZ: dz, x: dx, z: dz,
      facing: rng() * Math.PI * 2, wanderTimer: 1 + rng() * 3,
      targetX: dx, targetZ: dz, fleeing: false, phase: rng() * 6,
    });
  }

  // 16 Soaring Sea Gulls & Alpine Hawks framing landmarks and open skies
  const birds = [];
  const birdMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdbeeff,
    emissiveIntensity: 0.25,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  const birdAnchors = [
    { cx: 10, cz: 10, alt: 40, r: 42 },
    { cx: -110, cz: 105, alt: 34, r: 48 },
    { cx: 65, cz: 45, alt: 32, r: 38 },
    { cx: 145, cz: 78, alt: 46, r: 44 },
    { cx: 18, cz: -170, alt: 88, r: 45 },
  ];
  for (let i = 0; i < 16; i += 1) {
    const anchor = birdAnchors[i % birdAnchors.length];
    const bg = new THREE.Group();
    const wGeo = new THREE.PlaneGeometry(1.55, 0.48);
    wGeo.translate(0.77, 0, 0);
    const wingR = new THREE.Mesh(wGeo, birdMat);
    const wingL = new THREE.Mesh(wGeo, birdMat);
    wingL.rotation.y = Math.PI;
    bg.add(wingR, wingL);
    root.add(bg);
    birds.push({
      group: bg, wingL, wingR, anchor,
      angle: (i / 16) * Math.PI * 2,
      radius: anchor.r * (0.68 + rng() * 0.52),
      alt: anchor.alt + (rng() - 0.5) * 14,
      speed: 0.24 + rng() * 0.16,
      phase: rng() * 6,
    });
  }

  // 6 Patrolling Guardian Constructs
  const enemies = [];
  const enemyDefs = [
    { id: 'en_1', name: 'Bramble Sentinel', type: 'bramble', x: -128, z: -76, maxHp: 60 },
    { id: 'en_2', name: 'Bramble Sentinel', type: 'bramble', x: -168, z: -88, maxHp: 60 },
    { id: 'en_3', name: 'Cinder Construct', type: 'cinder', x: 118, z: 66, maxHp: 75 },
    { id: 'en_4', name: 'Cinder Construct', type: 'cinder', x: 146, z: 102, maxHp: 75 },
    { id: 'en_5', name: 'Cinder Construct', type: 'cinder', x: 172, z: 62, maxHp: 85 },
    { id: 'en_6', name: 'Frost Warden', type: 'frost', x: 48, z: -136, maxHp: 90 },
  ];
  for (const ed of enemyDefs) {
    const g = new THREE.Group();
    const y = sampleWalkableHeight(ed.x, ed.z).y;
    g.position.set(ed.x, y, ed.z);

    const armorHex = ed.type === 'cinder' ? 0x8f3926 : ed.type === 'frost' ? 0x5d7c99 : 0x3f5e39;
    const coreHex = ed.type === 'cinder' ? 0xff7b29 : ed.type === 'frost' ? 0x6ce8ff : 0x8cff66;
    const armorMat = new THREE.MeshStandardMaterial({ color: armorHex, roughness: 0.78, flatShading: true });
    const coreMat = new THREE.MeshStandardMaterial({ color: coreHex, emissive: coreHex, emissiveIntensity: 1.4, roughness: 0.2 });

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), coreMat);
    core.position.y = 2.0;
    core.castShadow = true;
    const bodyPlate = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), armorMat);
    bodyPlate.scale.set(1.15, 0.85, 0.9);
    bodyPlate.position.y = 2.25;
    bodyPlate.castShadow = true;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.45, 0.55), armorMat);
    armL.position.set(-1.35, 1.85, 0.2);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.45, 0.55), armorMat);
    armR.position.set(1.35, 1.85, 0.2);
    const telegraph = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 2.8, 24),
      new THREE.MeshBasicMaterial({ color: 0xff4c3b, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }),
    );
    telegraph.rotation.x = -Math.PI / 2;
    telegraph.position.y = 0.15;
    g.add(core, bodyPlate, armL, armR, telegraph);
    root.add(g);

    enemies.push({
      ...ed, hp: ed.maxHp, alive: true, homeX: ed.x, homeZ: ed.z, y,
      facing: rng() * Math.PI * 2, group: g, core, coreMat, armL, armR, telegraph,
      windup: 0, cooldown: 0, hitFlash: 0, patrolAngle: rng() * Math.PI * 2,
    });
  }

  // 18 Gatherable Blooms & Crystals
  const gatherables = [];
  const gatherSpecs = [
    { item: 'moondew', x: -146, z: 62 }, { item: 'moondew', x: -158, z: 18 },
    { item: 'moondew', x: -152, z: -42 }, { item: 'moondew', x: -138, z: -88 },
    { item: 'moondew', x: -162, z: -102 }, { item: 'moondew', x: -146, z: -124 },
    { item: 'moondew', x: -116, z: -104 }, { item: 'cinder_shard', x: 108, z: 54 },
    { item: 'cinder_shard', x: 132, z: 74 }, { item: 'cinder_shard', x: 158, z: 96 },
    { item: 'cinder_shard', x: 124, z: 118 }, { item: 'cinder_shard', x: 170, z: 72 },
    { item: 'cinder_shard', x: 142, z: 52 }, { item: 'frost_quartz', x: -16, z: -108 },
    { item: 'frost_quartz', x: 38, z: -118 }, { item: 'frost_quartz', x: 58, z: -152 },
    { item: 'frost_quartz', x: 32, z: -168 }, { item: 'frost_quartz', x: 2, z: -166 },
  ];
  for (let i = 0; i < gatherSpecs.length; i += 1) {
    const gs = gatherSpecs[i];
    const gy = sampleWalkableHeight(gs.x, gs.z).y;
    if (gy < 1.0) continue;
    const g = new THREE.Group();
    g.position.set(gs.x, gy, gs.z);
    const isHerb = gs.item === 'moondew';
    const colHex = isHerb ? 0x74f5a8 : gs.item === 'cinder_shard' ? 0xff7b36 : 0x7ce6ff;
    const mat = new THREE.MeshStandardMaterial({ color: colHex, emissive: colHex, emissiveIntensity: 0.9, roughness: 0.28 });
    if (isHerb) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.7, 5), new THREE.MeshStandardMaterial({ color: 0x2c7d42 }));
      stem.position.y = 0.35;
      const blossom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), mat);
      blossom.position.y = 0.78;
      g.add(stem, blossom);
    } else {
      for (let c = 0; c < 3; c += 1) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.45 - c * 0.08, 0), mat);
        shard.scale.set(0.65, 1.85, 0.65);
        shard.position.set((c - 1) * 0.34, 0.65 - c * 0.08, c % 2 ? 0.2 : -0.2);
        shard.rotation.z = (c - 1) * 0.32;
        shard.castShadow = true;
        g.add(shard);
      }
    }
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.75, 16),
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    g.add(ring);
    root.add(g);
    gatherables.push({ id: `gath_${i}`, item: gs.item, x: gs.x, y: gy, z: gs.z, collected: false, group: g });
  }

  // 8 Hidden Treasure Chests
  const chests = [];
  const chestSpecs = [
    { id: 'chest_1', name: 'Hearthwind Plaza Coffer', x: -137.5, z: 121.5, gold: 45 },
    { id: 'chest_2', name: 'Overlook Cache', x: -162, z: 178, gold: 40 },
    { id: 'chest_3', name: 'Lumen Isle Reliquary', x: 20, z: 6, gold: 65 },
    { id: 'chest_4', name: 'Elder Canopy Strongbox', x: -164, z: -116, gold: 75 },
    { id: 'chest_5', name: 'Mossgate Stash', x: -152, z: 15, gold: 55 },
    { id: 'chest_6', name: 'Red Arch Coffer', x: 112, z: 126, gold: 80 },
    { id: 'chest_7', name: 'Solar Obelisk Vault', x: 168, z: 92, gold: 95 },
    { id: 'chest_8', name: 'Summit Stargazer Chest', x: 6, z: -176, gold: 120 },
  ];
  const matChestWood = new THREE.MeshStandardMaterial({ color: 0x7a3e22, roughness: 0.75 });
  const matChestGold = new THREE.MeshStandardMaterial({
    color: 0xffcb47, emissive: 0x5c3c00, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.85,
  });
  for (const cs of chestSpecs) {
    const cy = sampleWalkableHeight(cs.x, cs.z).y;
    const cg = new THREE.Group();
    cg.position.set(cs.x, cy, cs.z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.82, 1.05), matChestWood);
    base.position.y = 0.42;
    base.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.2, 1.1), matChestGold);
    band.position.y = 0.52;
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.84, -0.5);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.36, 1.08), matChestWood);
    lid.position.set(0, 0.16, 0.5);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.12), matChestGold);
    clasp.position.set(0, 0.04, 1.05);
    lidPivot.add(lid, clasp);
    const glow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe478, transparent: true, opacity: 0.88 }),
    );
    glow.position.y = 1.65;
    cg.add(base, band, lidPivot, glow);
    root.add(cg);
    chests.push({ ...cs, y: cy, opened: false, group: cg, lidPivot, glow });
  }

  function syncCargoVisuals(questSys) {
    const active = questSys.getActiveCargo();
    for (const node of cargoNodes) {
      const state = questSys.cargoes.find((c) => c.id === node.id);
      if (!state) continue;
      node.pickupGroup.visible = state.status === 'available';
      node.dropGroup.visible = Boolean(active && active.id === node.id);
    }
  }

  function update(dt, elapsed, playerState, questSys, onPlayerHit) {
    for (let i = 0; i < npcs.length; i += 1) {
      const n = npcs[i];
      n.marker.position.y = 2.72 + Math.sin(elapsed * 3.0 + i) * 0.16;
      n.marker.rotation.y = elapsed * 1.5;
      const dist = Math.hypot(playerState.x - n.x, playerState.z - n.z);
      if (dist < 14) {
        const desired = Math.atan2(playerState.x - n.x, playerState.z - n.z);
        n.group.rotation.y = lerpAngle(n.group.rotation.y, desired, clamp(dt * 4, 0, 1));
      }
    }

    for (let i = 0; i < shardNodes.length; i += 1) {
      const sh = shardNodes[i];
      if (sh.collected) continue;
      sh.crystal.rotation.y = elapsed * 2.1 + i * 0.4;
      sh.crystal.position.y = 1.45 + Math.sin(elapsed * 2.8 + i) * 0.22;
      sh.halo.position.y = sh.crystal.position.y;
    }

    syncCargoVisuals(questSys);

    for (let i = 0; i < deerList.length; i += 1) {
      const d = deerList[i];
      const pDist = Math.hypot(playerState.x - d.x, playerState.z - d.z);
      let spd = 2.2;
      if (pDist < 12) {
        d.fleeing = true;
        const len = Math.max(0.1, Math.hypot(d.x - playerState.x, d.z - playerState.z));
        d.targetX = d.x + ((d.x - playerState.x) / len) * 18;
        d.targetZ = d.z + ((d.z - playerState.z) / len) * 18;
        spd = 7.6;
      } else {
        d.fleeing = false;
        d.wanderTimer -= dt;
        if (d.wanderTimer <= 0) {
          d.wanderTimer = 3.5 + rng() * 4.0;
          const a = rng() * Math.PI * 2;
          const r = 6 + rng() * 14;
          d.targetX = d.homeX + Math.cos(a) * r;
          d.targetZ = d.homeZ + Math.sin(a) * r;
        }
      }
      const dx = d.targetX - d.x;
      const dz = d.targetZ - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.2) {
        const nx = d.x + (dx / dist) * spd * dt;
        const nz = d.z + (dz / dist) * spd * dt;
        const ny = sampleWalkableHeight(nx, nz).y;
        if (ny > 1.5) {
          d.x = nx;
          d.z = nz;
          d.group.position.set(d.x, ny, d.z);
          d.facing = lerpAngle(d.facing, Math.atan2(dx, dz), clamp(dt * 5, 0, 1));
          d.group.rotation.y = d.facing;
          d.phase += dt * (d.fleeing ? 12 : 4.5);
          const sw = Math.sin(d.phase) * 0.45;
          d.legs[0].rotation.x = sw;
          d.legs[3].rotation.x = sw;
          d.legs[1].rotation.x = -sw;
          d.legs[2].rotation.x = -sw;
        }
      }
    }

    for (let i = 0; i < birds.length; i += 1) {
      const b = birds[i];
      b.angle += b.speed * dt;
      const bx = b.anchor.cx + Math.cos(b.angle) * b.radius;
      const bz = b.anchor.cz + Math.sin(b.angle) * b.radius;
      const by = b.alt + Math.sin(elapsed * 1.4 + b.phase) * 2.2;
      b.group.position.set(bx, by, bz);
      b.group.rotation.y = -b.angle;
      const flap = Math.sin(elapsed * 6.5 + b.phase) * 0.48;
      b.wingR.rotation.z = flap;
      b.wingL.rotation.z = -flap;
    }

    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.alive) continue;
      if (e.hitFlash > 0) {
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        e.coreMat.emissiveIntensity = 1.4 + e.hitFlash * 5.0;
      }
      if (e.cooldown > 0) e.cooldown = Math.max(0, e.cooldown - dt);
      const dx = playerState.x - e.x;
      const dz = playerState.z - e.z;
      const dist = Math.hypot(dx, dz);
      e.core.rotation.y = elapsed * 2.2 + i;
      e.armL.position.y = 1.85 + Math.sin(elapsed * 3 + i) * 0.18;
      e.armR.position.y = 1.85 - Math.sin(elapsed * 3 + i) * 0.18;

      if (dist < 24) {
        e.facing = lerpAngle(e.facing, Math.atan2(dx, dz), clamp(dt * 6, 0, 1));
        if (dist > 4.2 && e.windup <= 0) {
          const step = 5.4 * dt;
          const nx = e.x + (dx / dist) * step;
          const nz = e.z + (dz / dist) * step;
          const ny = sampleWalkableHeight(nx, nz).y;
          if (ny > 1.0) { e.x = nx; e.z = nz; e.y = ny; }
        } else if (dist <= 4.8 && e.cooldown <= 0 && e.windup <= 0) {
          e.windup = 0.72;
        }
      } else {
        e.patrolAngle += dt * 0.35;
        const tx = e.homeX + Math.cos(e.patrolAngle) * 7.5;
        const tz = e.homeZ + Math.sin(e.patrolAngle) * 7.5;
        const td = Math.hypot(tx - e.x, tz - e.z);
        if (td > 0.2) {
          e.x += ((tx - e.x) / td) * 2.5 * dt;
          e.z += ((tz - e.z) / td) * 2.5 * dt;
          e.y = sampleWalkableHeight(e.x, e.z).y;
          e.facing = lerpAngle(e.facing, Math.atan2(tx - e.x, tz - e.z), clamp(dt * 3, 0, 1));
        }
      }

      if (e.windup > 0) {
        e.windup -= dt;
        e.telegraph.material.opacity = 0.72;
        e.telegraph.scale.setScalar(1.0 + (0.72 - e.windup) * 0.75);
        if (e.windup <= 0) {
          e.telegraph.material.opacity = 0;
          e.cooldown = 2.0;
          if (dist < 5.0 && onPlayerHit) onPlayerHit(14, e.x, e.z);
        }
      } else {
        e.telegraph.material.opacity = 0;
      }
      e.group.position.set(e.x, e.y + Math.sin(elapsed * 2.6 + i) * 0.14, e.z);
      e.group.rotation.y = e.facing;
    }

    for (let i = 0; i < gatherables.length; i += 1) {
      if (!gatherables[i].collected) gatherables[i].group.rotation.y = elapsed * 0.7 + i;
    }
    for (let i = 0; i < chests.length; i += 1) {
      const c = chests[i];
      if (!c.opened) {
        c.glow.position.y = 1.65 + Math.sin(elapsed * 3.2 + i) * 0.16;
        c.glow.rotation.y = elapsed * 1.8;
      }
    }
  }

  function strikeEnemiesNear(px, pz, facing, range = 5.4, damage = 28) {
    const hits = [];
    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.alive) continue;
      const dx = e.x - px;
      const dz = e.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= range) {
        e.hp -= damage;
        e.hitFlash = 0.3;
        e.windup = 0;
        const push = 2.2 / Math.max(0.5, dist);
        e.x += dx * push;
        e.z += dz * push;
        e.y = sampleWalkableHeight(e.x, e.z).y;
        if (e.hp <= 0) {
          e.alive = false;
          e.group.visible = false;
          hits.push({ enemy: e, defeated: true });
        } else {
          hits.push({ enemy: e, defeated: false });
        }
      }
    }
    return hits;
  }

  function markShardCollected(shardNode) {
    shardNode.collected = true;
    shardNode.group.visible = false;
  }

  function markCollected(gath) {
    gath.collected = true;
    gath.group.visible = false;
  }

  function markChestOpened(chest) {
    chest.opened = true;
    chest.lidPivot.rotation.x = -1.35;
    chest.glow.visible = false;
  }

  return {
    npcs,
    shardNodes,
    cargoNodes,
    deerList,
    birds,
    enemies,
    gatherables,
    chests,
    update,
    strikeEnemiesNear,
    markShardCollected,
    markCollected,
    markChestOpened,
  };
}
