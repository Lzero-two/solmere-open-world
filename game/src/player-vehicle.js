// Third-person explorer character (on-foot, sprint, jump, Sunwing glider, blade slash)
// and original Zephyr Skiff hover-sail vehicle (overland + water-skimming traversal).

import * as THREE from 'three';
import { WATER_LEVEL, WORLD_HALF } from './config.js';
import { clamp, lerp, lerpAngle } from './noise-math.js';
import { sampleTerrainHeight, sampleTerrainNormal, sampleWalkableHeight } from './world-terrain.js';

function createWakeSpriteTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.4, 'rgba(210,250,255,0.75)');
  g.addColorStop(1.0, 'rgba(120,235,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function buildExplorerRig() {
  const group = new THREE.Group();
  group.name = 'ExplorerKaelen';

  const matBoot = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.88 });
  const matPants = new THREE.MeshStandardMaterial({ color: 0x2a3b4f, roughness: 0.85 });
  const matTunic = new THREE.MeshStandardMaterial({ color: 0xede3cd, roughness: 0.78 });
  const matCloak = new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.72, side: THREE.DoubleSide });
  const matSkin = new THREE.MeshStandardMaterial({ color: 0xf0c7a1, roughness: 0.65 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.35, metalness: 0.75 });
  const matHat = new THREE.MeshStandardMaterial({ color: 0x26486e, roughness: 0.8 });
  const matPack = new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.86 });
  const matBlade = new THREE.MeshStandardMaterial({
    color: 0x8ef5ff,
    emissive: 0x38d0ff,
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.5,
  });

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.22, 0.95, 0);
  const legGeo = new THREE.CapsuleGeometry(0.14, 0.55, 4, 8);
  const lLegMesh = new THREE.Mesh(legGeo, matPants);
  lLegMesh.position.y = -0.35;
  lLegMesh.castShadow = true;
  leftLeg.add(lLegMesh);
  const bootGeo = new THREE.BoxGeometry(0.24, 0.22, 0.38);
  const lBoot = new THREE.Mesh(bootGeo, matBoot);
  lBoot.position.set(0, -0.78, 0.06);
  lBoot.castShadow = true;
  leftLeg.add(lBoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.22, 0.95, 0);
  const rLegMesh = new THREE.Mesh(legGeo, matPants);
  rLegMesh.position.y = -0.35;
  rLegMesh.castShadow = true;
  rightLeg.add(rLegMesh);
  const rBoot = new THREE.Mesh(bootGeo, matBoot);
  rBoot.position.set(0, -0.78, 0.06);
  rBoot.castShadow = true;
  rightLeg.add(rBoot);

  // Torso & traveler gear
  const torso = new THREE.Group();
  torso.position.y = 1.05;
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.82, 8), matTunic);
  chest.position.y = 0.42;
  chest.castShadow = true;
  torso.add(chest);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.14, 8), matBoot);
  belt.position.y = 0.08;
  torso.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), matGold);
  buckle.position.set(0, 0.08, 0.3);
  torso.add(buckle);

  // Glowing waist sundial lantern
  const lantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe484 }),
  );
  lantern.position.set(-0.34, 0.1, 0.14);
  torso.add(lantern);

  // Leather expedition backpack + bedroll
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.26), matPack);
  pack.position.set(0, 0.46, -0.32);
  pack.castShadow = true;
  torso.add(pack);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.54, 8), matGold);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.78, -0.32);
  torso.add(bedroll);

  // Flowing scarlet scarf & cape (animated dynamically by wind/speed)
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.09, 6, 12), matCloak);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.84;
  torso.add(scarf);

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.8, -0.22);
  const capeGeo = new THREE.BoxGeometry(0.68, 0.96, 0.06);
  capeGeo.translate(0, -0.48, 0);
  const capeMesh = new THREE.Mesh(capeGeo, matCloak);
  capeMesh.castShadow = true;
  capePivot.add(capeMesh);
  torso.add(capePivot);

  // Head + signature pointed wide-brim wayfarer hat
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.02;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), matSkin);
  head.castShadow = true;
  headGroup.add(head);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.06, 14), matHat);
  brim.position.y = 0.18;
  brim.castShadow = true;
  headGroup.add(brim);
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.08, 12), matGold);
  hatBand.position.y = 0.24;
  headGroup.add(hatBand);
  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.52, 12), matHat);
  hatCone.position.set(0, 0.48, -0.05);
  hatCone.rotation.x = -0.18;
  hatCone.castShadow = true;
  headGroup.add(hatCone);
  torso.add(headGroup);

  // Arms + Radiant Prism Blade in right hand
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.42, 0.74, 0);
  const armGeo = new THREE.CapsuleGeometry(0.11, 0.44, 4, 8);
  const lArmMesh = new THREE.Mesh(armGeo, matTunic);
  lArmMesh.position.y = -0.26;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 0.74, 0);
  const rArmMesh = new THREE.Mesh(armGeo, matTunic);
  rArmMesh.position.y = -0.26;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);

  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -0.54, 0.16);
  swordGroup.rotation.x = Math.PI * 0.42;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 6), matGold);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.08), matGold);
  guard.position.y = 0.14;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.12, 0.04), matBlade);
  blade.position.y = 0.72;
  swordGroup.add(hilt, guard, blade);
  rightArm.add(swordGroup);
  torso.add(rightArm);

  // Sunwing Glider (hidden until gliding mid-air)
  const glider = new THREE.Group();
  glider.position.set(0, 1.38, -0.12);
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xf7e7be,
    emissive: 0x5c3e08,
    emissiveIntensity: 0.25,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 1.05), wingMat);
  wingL.position.set(-1.1, 0.12, 0);
  wingL.rotation.z = -0.14;
  const wingR = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 1.05), wingMat);
  wingR.position.set(1.1, 0.12, 0);
  wingR.rotation.z = 0.14;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.1, 6), matGold);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 0.18;
  glider.add(wingL, wingR, bar);
  glider.visible = false;
  torso.add(glider);

  // Slash arc VFX
  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 2.25, 20, 1, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({
      color: 0x7ef2ff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.set(0, 1.35, 0.45);
  group.add(slashArc);

  group.add(leftLeg, rightLeg, torso);
  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    torso,
    capePivot,
    glider,
    slashArc,
  };
}

function buildZephyrSkiff() {
  const group = new THREE.Group();
  group.name = 'ZephyrSkiff';

  const matHull = new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.45, metalness: 0.18 });
  const matTrim = new THREE.MeshStandardMaterial({ color: 0xe8b548, roughness: 0.32, metalness: 0.78 });
  const matAccent = new THREE.MeshStandardMaterial({ color: 0x265d8f, roughness: 0.5, metalness: 0.25 });
  const matSail = new THREE.MeshStandardMaterial({ color: 0xd94336, roughness: 0.62, side: THREE.DoubleSide });
  const matSailStripe = new THREE.MeshStandardMaterial({ color: 0xf7e3a6, roughness: 0.55, side: THREE.DoubleSide });
  const matGlow = new THREE.MeshBasicMaterial({ color: 0x52ebff });

  // Sleek tapered skiff hull pointing along +Z
  const hullMain = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 4.1), matHull);
  hullMain.position.set(0, 0.62, -0.1);
  hullMain.castShadow = true;
  hullMain.receiveShadow = true;
  group.add(hullMain);

  const prow = new THREE.Mesh(new THREE.ConeGeometry(1.48, 2.5, 4), matHull);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.y = Math.PI / 4;
  prow.scale.set(1.0, 1.0, 0.44);
  prow.position.set(0, 0.64, 2.95);
  prow.castShadow = true;
  group.add(prow);

  // Side cobalt wing-rails + golden prow horn
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 4.4), matAccent);
    rail.position.set(s * 1.1, 0.85, 0.1);
    rail.castShadow = true;
    group.add(rail);

    const trimStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 4.6), matTrim);
    trimStrip.position.set(s * 1.24, 0.94, 0.2);
    group.add(trimStrip);

    // Side levitation turbine pods with glowing azure cores
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 1.7, 10), matAccent);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(s * 1.48, 0.56, -1.05);
    pod.castShadow = true;
    group.add(pod);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 16), matGlow);
    ring.position.set(s * 1.48, 0.56, -1.9);
    group.add(ring);
  }

  // Forward brass sundial crest & headlight crystal
  const crest = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 16), matTrim);
  crest.position.set(0, 1.15, 2.35);
  group.add(crest);
  const headlight = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), matGlow);
  headlight.position.set(0, 1.15, 2.45);
  group.add(headlight);

  // Cockpit windshield & seat
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.55, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x8beaff, transparent: true, opacity: 0.6, roughness: 0.15 }),
  );
  windshield.position.set(0, 1.24, 1.05);
  windshield.rotation.x = -0.55;
  group.add(windshield);

  // Raked aft mast + billowed crimson & gold sun-sail
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.2, 8), matTrim);
  mast.position.set(0, 2.6, -1.55);
  mast.rotation.x = -0.22;
  mast.castShadow = true;
  group.add(mast);

  const sailPivot = new THREE.Group();
  sailPivot.position.set(0, 2.75, -1.6);
  const sailMain = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 2.9, 6, 4), matSail);
  const sPos = sailMain.geometry.attributes.position;
  for (let i = 0; i < sPos.count; i += 1) {
    const sx = sPos.getX(i);
    const sy = sPos.getY(i);
    // Natural wind-billowed curvature
    sPos.setZ(i, Math.cos((sx / 1.3) * 1.2) * 0.42 + Math.cos((sy / 1.5) * 1.1) * 0.15);
  }
  sailMain.geometry.computeVertexNormals();
  sailMain.castShadow = true;
  sailPivot.add(sailMain);

  const sailStripe = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.42, 0.14), matSailStripe);
  sailStripe.position.set(0, 0.25, 0.36);
  sailPivot.add(sailStripe);
  group.add(sailPivot);

  // Hover energy ring beneath hull
  const hoverRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.65, 24),
    new THREE.MeshBasicMaterial({
      color: 0x52ebff,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  hoverRing.rotation.x = -Math.PI / 2;
  hoverRing.position.set(0, 0.12, -0.2);
  group.add(hoverRing);

  // Twin engine wake spray particles (soft radial foam/energy sprite, zero square blocks)
  const wakeCount = 84;
  const wakePositions = new Float32Array(wakeCount * 3);
  const wakeGeo = new THREE.BufferGeometry();
  wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePositions, 3));
  const wakeMat = new THREE.PointsMaterial({
    color: 0xd8f8ff,
    map: createWakeSpriteTexture(),
    size: 0.82,
    transparent: true,
    opacity: 0.42,
    alphaTest: 0.02,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const wakePoints = new THREE.Points(wakeGeo, wakeMat);
  wakePoints.frustumCulled = false;

  // Twin tapered hydro-foam wake ribbons trailing behind the skiff turbines
  const ribbonMat = new THREE.MeshBasicMaterial({
    color: 0xe4faff,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ribbonGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    const rGeo = new THREE.PlaneGeometry(0.95, 13.5, 1, 8);
    rGeo.rotateX(-Math.PI / 2);
    const rp = rGeo.attributes.position;
    for (let i = 0; i < rp.count; i += 1) {
      const z = rp.getZ(i); // -6.75 to +6.75
      const t = (z + 6.75) / 13.5; // 0 at rear, 1 at boat
      rp.setX(i, rp.getX(i) * (1.85 - t * 1.25));
    }
    const rMesh = new THREE.Mesh(rGeo, ribbonMat);
    rMesh.position.set(s * 1.45, -0.35, -8.5);
    rMesh.rotation.y = s * 0.09;
    ribbonGroup.add(rMesh);
  }
  ribbonGroup.visible = false;
  group.add(ribbonGroup);

  return {
    group,
    sailPivot,
    hoverRing,
    ribbonGroup,
    wakePoints,
    wakeGeo,
    wakeCount,
    wakeMat,
  };
}

export function createPlayerAndVehicle(scene, colliders) {
  const explorer = buildExplorerRig();
  const skiff = buildZephyrSkiff();
  scene.add(explorer.group);
  scene.add(skiff.group);
  scene.add(skiff.wakePoints);

  // Start on Hearthwind Overlook road with the skiff parked cleanly beside the player
  const startX = -153;
  const startZ = 172;
  const startY = sampleWalkableHeight(startX, startZ).y;

  const state = {
    x: startX,
    y: startY,
    z: startZ,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: 2.55, // Facing NE across village, lake, bridges, and Frostcrown Citadel
    speed: 0,
    grounded: true,
    gliding: false,
    inVehicle: false,
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    attackTimer: 0,
    attackCooldown: 0,
    hurtTimer: 0,
    walkCycle: 0,
    boostActive: false,
    skiffTurboLevel: 1,
    skiff: {
      x: -148.5,
      y: sampleWalkableHeight(-148.5, 169).y + 0.55,
      z: 169,
      vx: 0,
      vz: 0,
      facing: 2.52,
      speed: 0,
      overWater: false,
    },
  };

  // Wake trail particle state
  const wakeParticles = Array.from({ length: skiff.wakeCount }, () => ({
    x: state.skiff.x,
    y: -100,
    z: state.skiff.z,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
  }));
  let wakeCursor = 0;

  function resolveWorldCollisions(px, pz, radius) {
    let rx = clamp(px, -WORLD_HALF + 16, WORLD_HALF - 16);
    let rz = clamp(pz, -WORLD_HALF + 16, WORLD_HALF - 16);
    for (let i = 0; i < colliders.length; i += 1) {
      const c = colliders[i];
      const dx = rx - c.x;
      const dz = rz - c.z;
      const minD = radius + c.r;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const push = (minD - d) / d;
        rx += dx * push;
        rz += dz * push;
      }
    }
    return { x: rx, z: rz };
  }

  function mountSkiff(summonToPlayer = true) {
    if (state.inVehicle) return false;
    const dist = Math.hypot(state.x - state.skiff.x, state.z - state.skiff.z);
    if (summonToPlayer || dist > 10) {
      state.skiff.x = state.x;
      state.skiff.z = state.z;
      state.skiff.facing = state.facing;
    }
    state.inVehicle = true;
    state.gliding = false;
    state.skiff.vx = state.vx * 0.5;
    state.skiff.vz = state.vz * 0.5;
    return true;
  }

  function dismountSkiff() {
    if (!state.inVehicle) return false;
    const surf = sampleWalkableHeight(state.skiff.x, state.skiff.z);
    if (surf.y < WATER_LEVEL - 0.5) {
      return false; // Keep rider safe on skiff while over deep water
    }
    // Try right side, left side, astern, then current deck spot so dismounting on viaduct bridges stays safely on deck
    const f = state.skiff.facing;
    const candidates = [
      [state.skiff.x + Math.sin(f + Math.PI / 2) * 2.4, state.skiff.z + Math.cos(f + Math.PI / 2) * 2.4],
      [state.skiff.x + Math.sin(f - Math.PI / 2) * 2.4, state.skiff.z + Math.cos(f - Math.PI / 2) * 2.4],
      [state.skiff.x - Math.sin(f) * 2.4, state.skiff.z - Math.cos(f) * 2.4],
      [state.skiff.x, state.skiff.z],
    ];
    let safePos = null;
    for (let i = 0; i < candidates.length; i += 1) {
      const resolved = resolveWorldCollisions(candidates[i][0], candidates[i][1], 0.8);
      const checkSurf = sampleWalkableHeight(resolved.x, resolved.z);
      if (checkSurf.y >= WATER_LEVEL - 0.5 && (!surf.onBridge || checkSurf.onBridge)) {
        safePos = { x: resolved.x, z: resolved.z, y: checkSurf.y };
        break;
      }
    }
    if (!safePos) {
      safePos = { x: state.skiff.x, z: state.skiff.z, y: surf.y };
    }
    state.inVehicle = false;
    state.x = safePos.x;
    state.z = safePos.z;
    state.y = safePos.y;
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.skiff.vx *= 0.25;
    state.skiff.vz *= 0.25;
    return true;
  }

  function toggleVehicle() {
    if (state.inVehicle) return dismountSkiff();
    return mountSkiff(true);
  }

  function triggerAttack() {
    if (state.inVehicle || state.attackCooldown > 0) return false;
    state.attackTimer = 0.34;
    state.attackCooldown = 0.44;
    return true;
  }

  function applyDamage(amount, fromX, fromZ) {
    if (state.hurtTimer > 0) return false;
    state.hp = Math.max(10, state.hp - amount);
    state.hurtTimer = 0.75;
    const dx = state.x - fromX;
    const dz = state.z - fromZ;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    if (state.inVehicle) {
      state.skiff.vx += (dx / len) * 9;
      state.skiff.vz += (dz / len) * 9;
    } else {
      state.vx += (dx / len) * 8;
      state.vz += (dz / len) * 8;
      state.vy = Math.max(state.vy, 4.5);
    }
    return true;
  }

  function syncVisuals(elapsed = 0) {
    const sk = state.skiff;
    if (state.inVehicle) {
      skiff.group.position.set(sk.x, sk.y, sk.z);
      skiff.group.rotation.set(-0.04, sk.facing, 0);
      skiff.ribbonGroup.visible = sk.speed > 5;
      explorer.group.position.set(sk.x, sk.y + 0.56, sk.z);
      explorer.group.rotation.set(0, sk.facing, 0);
      explorer.leftLeg.rotation.x = -1.05;
      explorer.rightLeg.rotation.x = -1.05;
      explorer.leftArm.rotation.x = -0.75;
      explorer.rightArm.rotation.x = -0.75;
      explorer.glider.visible = false;
      explorer.capePivot.rotation.x = 0.65 + Math.sin(elapsed * 8) * 0.08;
    } else {
      explorer.group.position.set(state.x, state.y, state.z);
      explorer.group.rotation.set(0, state.facing, 0);
      explorer.glider.visible = state.gliding;
      explorer.leftLeg.rotation.x = 0;
      explorer.rightLeg.rotation.x = 0;
      explorer.leftArm.rotation.x = 0.08;
      explorer.rightArm.rotation.x = -0.14;
      explorer.capePivot.rotation.x = 0.22 + Math.sin(elapsed * 3.5) * 0.07;

      skiff.group.position.set(sk.x, sk.y, sk.z);
      skiff.group.rotation.set(0, sk.facing, Math.sin(elapsed * 1.4) * 0.02);
      skiff.ribbonGroup.visible = false;
    }
  }

  function teleportTo(tx, tz, facing = state.facing) {
    const safePlayer = resolveWorldCollisions(tx, tz, 0.72);
    const surf = sampleWalkableHeight(safePlayer.x, safePlayer.z);
    state.inVehicle = false;
    state.x = safePlayer.x;
    state.z = safePlayer.z;
    state.y = Math.max(WATER_LEVEL + 0.5, surf.y);
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.facing = facing;
    state.gliding = false;
    const safeSkiff = resolveWorldCollisions(
      state.x + Math.sin(facing + 1.4) * 4.2,
      state.z + Math.cos(facing + 1.4) * 4.2,
      1.8,
    );
    state.skiff.x = safeSkiff.x;
    state.skiff.z = safeSkiff.z;
    state.skiff.y = Math.max(WATER_LEVEL + 0.6, sampleWalkableHeight(state.skiff.x, state.skiff.z).y + 0.55);
    state.skiff.facing = facing;
    state.skiff.vx = 0;
    state.skiff.vz = 0;
    syncVisuals(0);
  }

  function emitWake(dt, elapsed) {
    const sk = state.skiff;
    const spd = Math.hypot(sk.vx, sk.vz);
    if (spd > 3.5 || state.inVehicle) {
      const rate = state.boostActive ? 3 : 2;
      const fwdX = Math.sin(sk.facing);
      const fwdZ = Math.cos(sk.facing);
      const rightX = Math.cos(sk.facing);
      const rightZ = -Math.sin(sk.facing);
      for (let k = 0; k < rate; k += 1) {
        const p = wakeParticles[wakeCursor];
        wakeCursor = (wakeCursor + 1) % wakeParticles.length;
        const side = k % 2 === 0 ? 1.42 : -1.42;
        p.x = sk.x - fwdX * 2.0 + rightX * side + (Math.sin(elapsed * 23 + k) * 0.25);
        p.y = sk.y + (sk.overWater ? 0.12 : 0.35);
        p.z = sk.z - fwdZ * 2.0 + rightZ * side + (Math.cos(elapsed * 19 + k) * 0.25);
        p.vx = -fwdX * (2.5 + spd * 0.15) + rightX * side * 0.8;
        p.vy = sk.overWater ? 2.1 : 1.1;
        p.vz = -fwdZ * (2.5 + spd * 0.15) + rightZ * side * 0.8;
        p.life = 0.65;
      }
    }

    const arr = skiff.wakeGeo.attributes.position.array;
    for (let i = 0; i < wakeParticles.length; i += 1) {
      const p = wakeParticles[i];
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 3.2 * dt;
        arr[i * 3] = p.x;
        arr[i * 3 + 1] = p.y;
        arr[i * 3 + 2] = p.z;
      } else {
        arr[i * 3 + 1] = -200;
      }
    }
    skiff.wakeGeo.attributes.position.needsUpdate = true;
    skiff.wakeMat.color.setHex(sk.overWater ? 0xd8faff : state.boostActive ? 0xffd166 : 0x6ceeff);
  }

  function update(dt, elapsed, moveInput, cameraYaw) {
    if (state.attackTimer > 0) state.attackTimer = Math.max(0, state.attackTimer - dt);
    if (state.attackCooldown > 0) state.attackCooldown = Math.max(0, state.attackCooldown - dt);
    if (state.hurtTimer > 0) state.hurtTimer = Math.max(0, state.hurtTimer - dt);

    // Transform WASD input relative to camera yaw
    const sinY = Math.sin(cameraYaw);
    const cosY = Math.cos(cameraYaw);
    const wishX = -sinY * moveInput.forward + cosY * moveInput.right;
    const wishZ = -cosY * moveInput.forward - sinY * moveInput.right;
    const wishLen = Math.hypot(wishX, wishZ);
    const dirX = wishLen > 0.01 ? wishX / wishLen : 0;
    const dirZ = wishLen > 0.01 ? wishZ / wishLen : 0;

    if (state.inVehicle) {
      // Zephyr Skiff responsive hover-sail physics (glides effortlessly over both land & Mirrormere)
      const sk = state.skiff;
      const canBoost = moveInput.sprint && wishLen > 0.1 && state.stamina > 4;
      state.boostActive = canBoost;
      if (canBoost) {
        state.stamina = Math.max(0, state.stamina - 24 * dt);
      } else {
        state.stamina = Math.min(state.maxStamina, state.stamina + 18 * dt);
      }

      const topSpeed = (canBoost ? 36 : 24) * (1 + (state.skiffTurboLevel - 1) * 0.16);
      const accel = canBoost ? 46 : 30;
      const drag = wishLen > 0.1 ? 1.85 : 3.2;

      sk.vx += dirX * accel * dt;
      sk.vz += dirZ * accel * dt;
      sk.vx -= sk.vx * drag * dt;
      sk.vz -= sk.vz * drag * dt;

      const curSpeed = Math.hypot(sk.vx, sk.vz);
      if (curSpeed > topSpeed) {
        sk.vx = (sk.vx / curSpeed) * topSpeed;
        sk.vz = (sk.vz / curSpeed) * topSpeed;
      }

      const nextPos = resolveWorldCollisions(sk.x + sk.vx * dt, sk.z + sk.vz * dt, 1.8);
      sk.x = nextPos.x;
      sk.z = nextPos.z;

      const surf = sampleWalkableHeight(sk.x, sk.z);
      sk.overWater = !surf.onBridge && surf.groundY < WATER_LEVEL + 0.15;
      const targetHoverY = Math.max(WATER_LEVEL + 0.72, surf.y + 0.78) + Math.sin(elapsed * 3.8) * 0.12;
      sk.y = lerp(sk.y, targetHoverY, clamp(dt * 11, 0, 1));
      sk.speed = Math.hypot(sk.vx, sk.vz);

      if (sk.speed > 0.6) {
        const moveYaw = Math.atan2(sk.vx, sk.vz);
        sk.facing = lerpAngle(sk.facing, moveYaw, clamp(dt * 6.5, 0, 1));
      }

      state.x = sk.x;
      state.y = sk.y + 0.55;
      state.z = sk.z;
      state.vx = sk.vx;
      state.vz = sk.vz;
      state.speed = sk.speed;
      state.facing = sk.facing;
      state.grounded = true;
      state.gliding = false;

      // Sync skiff mesh pitch/bank to terrain slope & steering
      skiff.group.position.set(sk.x, sk.y, sk.z);
      skiff.group.rotation.y = sk.facing;
      const norm = sk.overWater ? { x: 0, y: 1, z: 0 } : sampleTerrainNormal(sk.x, sk.z, 1.5);
      const fwdDot = norm.x * Math.sin(sk.facing) + norm.z * Math.cos(sk.facing);
      const rightDot = norm.x * Math.cos(sk.facing) - norm.z * Math.sin(sk.facing);
      skiff.group.rotation.x = lerp(skiff.group.rotation.x, -fwdDot * 0.55 - (canBoost ? 0.06 : 0), clamp(dt * 8, 0, 1));
      skiff.group.rotation.z = lerp(skiff.group.rotation.z, rightDot * 0.45 - moveInput.right * 0.16, clamp(dt * 8, 0, 1));

      // Place Explorer seated inside the cockpit
      explorer.group.position.set(sk.x, sk.y + 0.46, sk.z);
      explorer.group.rotation.set(skiff.group.rotation.x * 0.5, sk.facing, skiff.group.rotation.z * 0.5);
      explorer.leftLeg.rotation.x = -1.1;
      explorer.rightLeg.rotation.x = -1.1;
      explorer.leftArm.rotation.x = -0.7;
      explorer.rightArm.rotation.x = -0.7;
      explorer.glider.visible = false;
      explorer.capePivot.rotation.x = 0.5 + clamp(sk.speed / 35, 0, 0.75) + Math.sin(elapsed * 12) * 0.08;
    } else {
      // On-foot weighty exploration + Sunwing gliding
      state.boostActive = false;
      const surfNow = sampleWalkableHeight(state.x, state.z);
      const wading = !surfNow.onBridge && surfNow.groundY < WATER_LEVEL - 0.1;
      const sprinting = moveInput.sprint && wishLen > 0.1 && state.stamina > 2 && !wading;

      if (sprinting) {
        state.stamina = Math.max(0, state.stamina - 18 * dt);
      } else if (state.gliding) {
        state.stamina = Math.max(0, state.stamina - 8 * dt);
        if (state.stamina <= 0.5) state.gliding = false;
      } else {
        state.stamina = Math.min(state.maxStamina, state.stamina + 22 * dt);
      }

      const maxRun = wading ? 5.6 : state.gliding ? 15.5 : sprinting ? 15.8 : 10.2;
      const accel = state.grounded ? 52 : 18;
      const damp = state.grounded ? 7.8 : 1.6;

      state.vx += dirX * accel * dt;
      state.vz += dirZ * accel * dt;
      state.vx -= state.vx * damp * dt;
      state.vz -= state.vz * damp * dt;

      const hSpd = Math.hypot(state.vx, state.vz);
      if (hSpd > maxRun) {
        state.vx = (state.vx / hSpd) * maxRun;
        state.vz = (state.vz / hSpd) * maxRun;
      }

      // Jump & Sunwing Glider toggle
      if (moveInput.jumpPressed) {
        if (state.grounded && !wading) {
          state.vy = 11.4;
          state.grounded = false;
        } else if (!state.grounded && state.vy < 1.5 && state.stamina > 8) {
          state.gliding = !state.gliding;
        }
      }

      const gravity = state.gliding ? 5.2 : 28.0;
      state.vy -= gravity * dt;
      if (state.gliding && state.vy < -3.8) state.vy = -3.8;

      let nx = state.x + state.vx * dt;
      let nz = state.z + state.vz * dt;
      // Prevent walking into deep abyss water (wadeable near shore, auto-stop at chest-deep)
      const nextSurf = sampleWalkableHeight(nx, nz);
      if (!nextSurf.onBridge && nextSurf.groundY < WATER_LEVEL - 1.35) {
        nx = state.x;
        nz = state.z;
        state.vx *= 0.2;
        state.vz *= 0.2;
      }

      const resolved = resolveWorldCollisions(nx, nz, 0.72);
      state.x = resolved.x;
      state.z = resolved.z;

      const floorSurf = sampleWalkableHeight(state.x, state.z);
      const floorY = Math.max(WATER_LEVEL - 1.2, floorSurf.y);
      state.y += state.vy * dt;
      if (state.y <= floorY + 0.02) {
        state.y = floorY;
        state.vy = 0;
        state.grounded = true;
        state.gliding = false;
      } else {
        state.grounded = false;
      }

      state.speed = Math.hypot(state.vx, state.vz);
      if (state.speed > 0.35) {
        const desiredFacing = Math.atan2(state.vx, state.vz);
        state.facing = lerpAngle(state.facing, desiredFacing, clamp(dt * 12, 0, 1));
      }

      // Animate explorer limbs, cape, glider & blade slash
      explorer.group.position.set(state.x, state.y, state.z);
      explorer.group.rotation.set(0, state.facing, 0);
      explorer.glider.visible = state.gliding;

      if (state.grounded && state.speed > 0.4) {
        state.walkCycle += dt * (4.2 + state.speed * 0.75);
        const swing = Math.sin(state.walkCycle) * clamp(state.speed / 12, 0.25, 0.95);
        explorer.leftLeg.rotation.x = swing;
        explorer.rightLeg.rotation.x = -swing;
        explorer.leftArm.rotation.x = -swing * 0.85;
        explorer.rightArm.rotation.x = state.attackTimer > 0 ? -1.4 : swing * 0.85;
        explorer.torso.position.y = 1.05 + Math.abs(Math.cos(state.walkCycle)) * 0.08;
      } else if (!state.grounded) {
        explorer.leftLeg.rotation.x = state.gliding ? 0.35 : 0.55;
        explorer.rightLeg.rotation.x = state.gliding ? 0.15 : -0.35;
        explorer.leftArm.rotation.x = state.gliding ? -2.4 : -0.8;
        explorer.rightArm.rotation.x = state.gliding ? -2.4 : -0.8;
      } else {
        explorer.leftLeg.rotation.x = lerp(explorer.leftLeg.rotation.x, 0, dt * 10);
        explorer.rightLeg.rotation.x = lerp(explorer.rightLeg.rotation.x, 0, dt * 10);
        explorer.leftArm.rotation.x = lerp(explorer.leftArm.rotation.x, 0, dt * 10);
        explorer.rightArm.rotation.x = lerp(explorer.rightArm.rotation.x, 0, dt * 10);
        explorer.torso.position.y = 1.05 + Math.sin(elapsed * 2.4) * 0.03;
      }

      // Dynamic wind-blown scarlet cape
      const capeLift = 0.14 + clamp(state.speed / 18, 0, 0.65) + (state.gliding ? 0.55 : 0);
      explorer.capePivot.rotation.x = capeLift + Math.sin(elapsed * 6.5 + state.walkCycle) * 0.12;

      // Parked skiff gently hovers in place waiting for its rider
      const sk = state.skiff;
      const skSurf = sampleWalkableHeight(sk.x, sk.z);
      sk.y = Math.max(WATER_LEVEL + 0.62, skSurf.y + 0.55) + Math.sin(elapsed * 2.2) * 0.08;
      skiff.group.position.set(sk.x, sk.y, sk.z);
      skiff.group.rotation.set(0, sk.facing, Math.sin(elapsed * 1.5) * 0.025);
    }

    // Sword slash arc animation
    if (state.attackTimer > 0) {
      const p = 1 - state.attackTimer / 0.34;
      explorer.rightArm.rotation.x = -1.6 + p * 2.2;
      explorer.rightArm.rotation.y = -0.8 + p * 1.6;
      explorer.slashArc.rotation.z = -1.1 + p * 2.4;
      explorer.slashArc.material.opacity = Math.sin(p * Math.PI) * 0.85;
    } else {
      explorer.rightArm.rotation.y = lerp(explorer.rightArm.rotation.y, 0, dt * 10);
      explorer.slashArc.material.opacity = 0;
    }

    // Sail billow, wake ribbons & hover ring pulse
    skiff.ribbonGroup.visible = state.inVehicle && state.skiff.speed > 5;
    skiff.sailPivot.rotation.y = Math.sin(elapsed * 2.1) * 0.12 - moveInput.right * (state.inVehicle ? 0.25 : 0);
    skiff.hoverRing.scale.setScalar(1 + Math.sin(elapsed * 7) * 0.06 + (state.boostActive ? 0.24 : 0));

    emitWake(dt, elapsed);
  }

  // Ensure explorer & skiff render at starting overlook position on frame 0
  syncVisuals(0);

  return {
    state,
    explorer,
    skiff,
    mountSkiff,
    dismountSkiff,
    toggleVehicle,
    triggerAttack,
    applyDamage,
    teleportTo,
    syncVisuals,
    update,
  };
}
