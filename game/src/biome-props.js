// High-density instanced biome flora: multi-puff painted broadleaf canopies, snow-laden
// alpine pines, red-rock cacti, lush low-curved meadow grass seas, colorful wildflowers,
// alpine ice crystals, and ground-level ambient glow motes.

import * as THREE from 'three';
import { FLAT_PADS, WORLD_HALF } from './config.js';
import { createRng, fbm2D } from './noise-math.js';
import {
  sampleBiomeWeights,
  sampleRoadDistance,
  sampleTerrainHeight,
  sampleTerrainNormal,
} from './world-terrain.js';

function createSoftGlowSpriteTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.52)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

// Low, soft-arched 5-blade meadow tuft geometry (natural painterly grass, never harsh tall spikes)
function createCurvedGrassTuftGeometry() {
  const positions = [];
  const normals = [];
  const blades = 5;
  for (let b = 0; b < blades; b += 1) {
    const a = (b / blades) * Math.PI * 2 + (b % 2) * 0.3;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const w = 0.13;
    const h = 0.34 + (b % 3) * 0.06;
    const tipOut = 0.2 + (b % 2) * 0.06;
    const x0 = -sa * w + ca * 0.08;
    const z0 = ca * w + sa * 0.08;
    const x1 = sa * w + ca * 0.08;
    const z1 = -ca * w + sa * 0.08;
    const xt = ca * tipOut;
    const zt = sa * tipOut;
    positions.push(x0, 0, z0, x1, 0, z1, xt, h, zt);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    positions.push(x1, 0, z1, x0, 0, z0, xt, h, zt);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

export function buildBiomeProps(scene, existingColliders) {
  const root = new THREE.Group();
  root.name = 'SolmereFloraProps';
  scene.add(root);

  const rng = createRng(48279);
  const propColliders = [];
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  const broadleafTrunks = [];
  const broadleafCrowns = [];
  const pineTrunks = [];
  const pineTiers = [];
  const snowTrunks = [];
  const snowGreenTiers = [];
  const snowCapTiers = [];
  const cactusParts = [];
  const rocks = [];
  const grassTufts = [];
  const flowers = [];
  const crystals = [];

  function nearProtectedPad(x, z, extra = 3.5) {
    for (let i = 0; i < FLAT_PADS.length; i += 1) {
      const p = FLAT_PADS[i];
      if (Math.hypot(x - p.x, z - p.z) < p.radius + extra) return true;
    }
    for (let i = 0; i < existingColliders.length; i += 1) {
      const c = existingColliders[i];
      if (Math.hypot(x - c.x, z - c.z) < c.r + 3.4) return true;
    }
    return false;
  }

  // Helper to emit a 5-cluster painterly asymmetric cloud canopy (warm sunlit top, cool deep shadow bottom)
  function addPainterlyCanopy(x, y, z, trunkH, scale, topPalette, baseColor) {
    const offsets = [
      [0, 1.9, 0, 2.95, topPalette[0]],
      [-1.5, 0.9, 1.1, 2.35, topPalette[1]],
      [1.6, 1.0, 0.9, 2.4, topPalette[0]],
      [0.4, 0.7, -1.5, 2.3, baseColor],
      [-1.2, 0.5, -1.1, 2.1, baseColor],
    ];
    for (let c = 0; c < offsets.length; c += 1) {
      const [ox, oy, oz, rad, hex] = offsets[c];
      broadleafCrowns.push({
        x: x + ox * scale,
        y: y + trunkH + oy * scale,
        z: z + oz * scale,
        sx: rad * scale,
        sy: rad * 0.74 * scale,
        sz: rad * scale,
        color: hex,
      });
    }
  }

  // 1. Place ~1,500 stylized layered trees & desert cacti across all 5 realms
  for (let i = 0; i < 2750; i += 1) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 26);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 26);
    const y = sampleTerrainHeight(x, z);
    if (y < 2.1 || y > 54) continue;
    if (sampleRoadDistance(x, z) < 6.4) continue;
    if (sampleTerrainNormal(x, z, 1.2).y < 0.78) continue;
    if (nearProtectedPad(x, z, 3.0)) continue;

    const w = sampleBiomeWeights(x, z);
    const grove = fbm2D(x * 0.025 + 7.1, z * 0.025 - 3.9, 2);

    if (w.canyon > 0.48) {
      if (rng() > 0.34) continue;
      const h = 3.2 + rng() * 3.2;
      const rot = rng() * Math.PI * 2;
      cactusParts.push({ x, y: y + h * 0.45, z, sx: 0.46, sy: h, sz: 0.46, ry: rot, rz: 0, shade: 0.88 + rng() * 0.22 });
      const armH = h * 0.42;
      const armY = y + h * 0.52;
      cactusParts.push({ x: x + Math.cos(rot) * 0.7, y: armY + armH * 0.35, z: z - Math.sin(rot) * 0.7, sx: 0.32, sy: armH, sz: 0.32, ry: rot, rz: -0.25, shade: 0.94 });
      cactusParts.push({ x: x - Math.cos(rot) * 0.7, y: armY + armH * 0.22, z: z + Math.sin(rot) * 0.7, sx: 0.3, sy: armH * 0.85, sz: 0.3, ry: rot, rz: 0.28, shade: 0.9 });
      propColliders.push({ x, z, r: 0.9 });
      continue;
    }

    if (w.peaks > 0.45 && y > 19) {
      if (grove < -0.22 && rng() > 0.38) continue;
      const scale = 0.9 + rng() * 0.9;
      const trunkH = 3.5 * scale;
      snowTrunks.push({ x, y: y + trunkH * 0.45, z, sx: 0.52 * scale, sy: trunkH, sz: 0.52 * scale });
      for (let t = 0; t < 3; t += 1) {
        const tierR = (3.4 - t * 0.82) * scale;
        const tierH = (4.2 - t * 0.65) * scale;
        const ty = y + trunkH * 0.75 + t * 2.4 * scale;
        snowGreenTiers.push({ x, y: ty, z, sx: tierR, sy: tierH, sz: tierR });
        snowCapTiers.push({ x, y: ty + tierH * 0.16, z, sx: tierR * 0.94, sy: tierH * 0.65, sz: tierR * 0.94 });
      }
      propColliders.push({ x, z, r: 1.0 * scale });
      continue;
    }

    if (w.forest > 0.42 || (w.peaks > 0.3 && y <= 19)) {
      if (grove < -0.35 && rng() > 0.4) continue;
      const scale = 0.95 + rng() * 1.1;
      if (rng() < 0.62) {
        const trunkH = 4.2 * scale;
        pineTrunks.push({ x, y: y + trunkH * 0.46, z, sx: 0.5 * scale, sy: trunkH, sz: 0.5 * scale });
        for (let t = 0; t < 3; t += 1) {
          const tierR = (3.6 - t * 0.88) * scale;
          const tierH = (4.6 - t * 0.65) * scale;
          pineTiers.push({
            x, y: y + trunkH * 0.78 + t * 2.55 * scale, z,
            sx: tierR, sy: tierH, sz: tierR, lightShift: 0.85 + rng() * 0.3,
          });
        }
      } else {
        const trunkH = 4.4 * scale;
        broadleafTrunks.push({ x, y: y + trunkH * 0.46, z, sx: 0.6 * scale, sy: trunkH, sz: 0.6 * scale });
        addPainterlyCanopy(x, y, z, trunkH, scale, [0x46a854, 0x5abf5c], 0x266939);
      }
      propColliders.push({ x, z, r: 1.05 * scale });
      continue;
    }

    if (grove < -0.15 && rng() > 0.35) continue;
    const scale = 0.85 + rng() * 0.85;
    const trunkH = 3.8 * scale;
    broadleafTrunks.push({ x, y: y + trunkH * 0.45, z, sx: 0.54 * scale, sy: trunkH, sz: 0.54 * scale });
    if (rng() < 0.28) {
      addPainterlyCanopy(x, y, z, trunkH, scale, [0xf0b843, 0xe89a35], 0xb86624);
    } else {
      addPainterlyCanopy(x, y, z, trunkH, scale, [0x6ec24c, 0x57b046], 0x357a3c);
    }
    propColliders.push({ x, z, r: 0.95 * scale });
  }

  // 2. Boulders & canyon/alpine rocks
  for (let i = 0; i < 620; i += 1) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 20);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 20);
    const y = sampleTerrainHeight(x, z);
    if (y < 0.6 || y > 56) continue;
    if (sampleRoadDistance(x, z) < 5.6 || nearProtectedPad(x, z, 2.5)) continue;
    if (sampleTerrainNormal(x, z, 1.6).y < 0.85) continue;

    const w = sampleBiomeWeights(x, z);
    const s = 1.1 + rng() * (w.canyon > 0.45 ? 3.0 : 2.0);
    const rockHex = w.canyon > 0.45 ? 0xc46038 : w.peaks > 0.45 && y > 26 ? 0x8ea2b8 : 0x7a8590;
    rocks.push({
      x, y: y - s * 0.08, z,
      sx: s * (0.9 + rng() * 0.5), sy: s * (0.55 + rng() * 0.5), sz: s * (0.85 + rng() * 0.5),
      rx: rng() * Math.PI, ry: rng() * Math.PI, rz: rng() * Math.PI,
      color: rockHex, shade: 0.84 + rng() * 0.28,
    });
    if (s > 1.7) propColliders.push({ x, z, r: s * 0.78 });
  }

  // Alpine framing spruces around Frostcrown Citadel steps
  const alpineFraming = [
    [-7, -149], [16, -141], [26, -138], [39, -148], [44, -164],
    [-12, -162], [-18, -172], [46, -174], [34, -188], [-10, -184],
  ];
  for (const [sx, sz] of alpineFraming) {
    const sy = sampleTerrainHeight(sx, sz);
    if (sy < 22) continue;
    const scale = 1.05 + rng() * 0.5;
    const trunkH = 3.4 * scale;
    snowTrunks.push({ x: sx, y: sy + trunkH * 0.45, z: sz, sx: 0.52 * scale, sy: trunkH, sz: 0.52 * scale });
    for (let t = 0; t < 3; t += 1) {
      const tierR = (3.3 - t * 0.8) * scale;
      const tierH = (4.1 - t * 0.6) * scale;
      const ty = sy + trunkH * 0.72 + t * 2.35 * scale;
      snowGreenTiers.push({ x: sx, y: ty, z: sz, sx: tierR, sy: tierH, sz: tierR });
      snowCapTiers.push({ x: sx, y: ty + tierH * 0.16, z: sz, sx: tierR * 0.94, sy: tierH * 0.66, sz: tierR * 0.94 });
    }
  }

  // 3. Dense lush grass meadows & wildflowers (4,800+ grass tufts + 1,400+ flowers)
  for (let i = 0; i < 4800; i += 1) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 24);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 24);
    const y = sampleTerrainHeight(x, z);
    if (y < 1.8 || y > 58 || sampleRoadDistance(x, z) < 3.6) continue;
    if (Math.hypot(x + 164.0, z - 177.0) < 8.5 || Math.hypot(x + 158.8, z - 168.8) < 3.0) continue;

    const w = sampleBiomeWeights(x, z);
    if (w.peaks > 0.5 && y > 26) {
      if (rng() < 0.08 && crystals.length < 120) {
        const s = 0.8 + rng() * 1.4;
        crystals.push({ x, y: y + s * 0.7, z, sx: 0.45 * s, sy: 1.7 * s, sz: 0.45 * s, rx: (rng() - 0.5) * 0.4, ry: rng() * Math.PI, rz: (rng() - 0.5) * 0.4 });
      }
      continue;
    }
    if (w.canyon > 0.55) continue;

    const gHex = w.forest > 0.45 ? 0x3b8f48 : 0x67ba45;
    grassTufts.push({
      x, y: y - 0.03, z, s: 0.85 + rng() * 0.85, ry: rng() * Math.PI * 2,
      color: gHex, shade: 0.86 + rng() * 0.26,
    });
    if (rng() < 0.26 && flowers.length < 1100) {
      const fPalette = [0xffe45c, 0xff7b6b, 0xffffff, 0x82b8ff, 0xf7a1ea];
      flowers.push({
        x: x + (rng() - 0.5) * 1.1, y: y + 0.28, z: z + (rng() - 0.5) * 1.1,
        s: 0.22 + rng() * 0.16, color: fPalette[Math.floor(rng() * fPalette.length)],
      });
    }
  }

  // Extra lush foreground wildflower carpet around Overlook crest & Village outskirts
  // Keeps immediate camera near-plane zone clear so zero giant foreshortened blades clip the lens!
  for (let i = 0; i < 820; i += 1) {
    const x = -176 + rng() * 76;
    const z = 104 + rng() * 90;
    const y = sampleTerrainHeight(x, z);
    if (y < 2.4 || sampleRoadDistance(x, z) < 3.4) continue;
    if (Math.hypot(x + 136, z - 118) < 17.5) continue;
    if (Math.hypot(x + 164.0, z - 177.0) < 9.0) continue;
    grassTufts.push({
      x, y: y - 0.03, z, s: 0.72 + rng() * 0.58, ry: rng() * Math.PI * 2,
      color: i % 3 === 0 ? 0x7bc94c : 0x5eb346, shade: 0.9 + rng() * 0.2,
    });
    if (rng() < 0.38 && Math.hypot(x + 164.0, z - 177.0) > 11.5) {
      const fPalette = [0xffe869, 0xff8a66, 0xfffaf0, 0x8cc6ff, 0xffa6e8];
      flowers.push({
        x: x + (rng() - 0.5) * 0.8, y: y + 0.2, z: z + (rng() - 0.5) * 0.8,
        s: 0.18 + rng() * 0.12, color: fPalette[i % fPalette.length],
      });
    }
  }

  function createInstanced(geo, mat, items, setupFn, castShadow = true, receiveShadow = true) {
    if (items.length === 0) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    for (let i = 0; i < items.length; i += 1) setupFn(items[i], i, mesh);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    root.add(mesh);
    return mesh;
  }

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5e3f28, roughness: 0.94 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.0, flatShading: true });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2b7340, roughness: 0.9, flatShading: true });
  const snowPineMat = new THREE.MeshStandardMaterial({ color: 0x265c4c, roughness: 0.9, flatShading: true });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf4faff, roughness: 0.76, flatShading: true });
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x458c48, roughness: 0.86 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.92, metalness: 0.0, emissive: 0x1b3816, emissiveIntensity: 0.26,
  });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, emissive: 0x221b0c, emissiveIntensity: 0.2 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x94ecff, emissive: 0x3596cc, emissiveIntensity: 0.72, roughness: 0.18, metalness: 0.25,
  });

  const cylGeo = new THREE.CylinderGeometry(0.6, 1.0, 1.0, 6);
  const coneGeo = new THREE.ConeGeometry(1.0, 1.0, 7);
  const crownGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const crystalGeo = new THREE.OctahedronGeometry(1.0, 0);
  const tuftGeo = createCurvedGrassTuftGeometry();
  const flowerGeo = new THREE.DodecahedronGeometry(1.0, 0);

  createInstanced(cylGeo, barkMat, [...broadleafTrunks, ...pineTrunks, ...snowTrunks], (t, i, m) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(t.sx, t.sy, t.sz);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  }, true, true);

  createInstanced(crownGeo, leafMat, broadleafCrowns, (c, i, m) => {
    dummy.position.set(c.x, c.y, c.z);
    dummy.rotation.set(i * 0.3, i * 1.1, 0);
    dummy.scale.set(c.sx, c.sy, c.sz);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(c.color);
    m.setColorAt(i, colorTmp);
  }, true, true);

  createInstanced(coneGeo, pineMat, pineTiers, (t, i, m) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, i * 0.5, 0);
    dummy.scale.set(t.sx, t.sy, t.sz);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(0xffffff).multiplyScalar(t.lightShift);
    m.setColorAt(i, colorTmp);
  }, true, true);

  createInstanced(coneGeo, snowPineMat, snowGreenTiers, (t, i, m) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, i * 0.4, 0);
    dummy.scale.set(t.sx, t.sy, t.sz);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  }, true, true);

  createInstanced(coneGeo, snowCapMat, snowCapTiers, (t, i, m) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, i * 0.4, 0);
    dummy.scale.set(t.sx, t.sy, t.sz);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  }, false, true);

  createInstanced(cylGeo, cactusMat, cactusParts, (c, i, m) => {
    dummy.position.set(c.x, c.y, c.z);
    dummy.rotation.set(0, c.ry, c.rz);
    dummy.scale.set(c.sx, c.sy, c.sz);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(0xffffff).multiplyScalar(c.shade);
    m.setColorAt(i, colorTmp);
  }, true, true);

  createInstanced(rockGeo, rockMat, rocks, (r, i, m) => {
    dummy.position.set(r.x, r.y, r.z);
    dummy.rotation.set(r.rx, r.ry, r.rz);
    dummy.scale.set(r.sx, r.sy, r.sz);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(r.color).multiplyScalar(r.shade);
    m.setColorAt(i, colorTmp);
  }, true, true);

  createInstanced(tuftGeo, grassMat, grassTufts, (g, i, m) => {
    dummy.position.set(g.x, g.y, g.z);
    dummy.rotation.set(0, g.ry, 0);
    dummy.scale.set(g.s * 1.15, g.s * 0.92, g.s * 1.15);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(g.color).multiplyScalar(g.shade);
    m.setColorAt(i, colorTmp);
  }, false, true);

  createInstanced(flowerGeo, flowerMat, flowers, (f, i, m) => {
    dummy.position.set(f.x, f.y, f.z);
    dummy.rotation.set(0, i, 0);
    dummy.scale.set(f.s, f.s * 0.65, f.s);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(f.color);
    m.setColorAt(i, colorTmp);
  }, false, false);

  createInstanced(crystalGeo, crystalMat, crystals, (c, i, m) => {
    dummy.position.set(c.x, c.y, c.z);
    dummy.rotation.set(c.rx, c.ry, c.rz);
    dummy.scale.set(c.sx, c.sy, c.sz);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  }, true, false);

  // 4. Ground-hugging soft glow fireflies/snowflakes (stay low 1..8m so open skies stay spotless)
  const moteCount = 96;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i += 1) {
    motePos[i * 3] = (rng() - 0.5) * 75;
    motePos[i * 3 + 1] = 1.0 + rng() * 7.5;
    motePos[i * 3 + 2] = (rng() - 0.5) * 75;
    motePhase[i] = rng() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfff2b0,
    map: createSoftGlowSpriteTexture(),
    size: 0.24,
    transparent: true,
    opacity: 0.36,
    alphaTest: 0.02,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  root.add(motePoints);

  function update(dt, elapsed, focusPos, biomeId) {
    if (biomeId === 'peaks') {
      moteMat.color.setHex(0xedf8ff);
      moteMat.size = 0.32;
      moteMat.opacity = 0.55;
    } else if (biomeId === 'forest') {
      moteMat.color.setHex(0x88ffb8);
      moteMat.size = 0.28;
      moteMat.opacity = 0.48;
    } else if (biomeId === 'canyon') {
      moteMat.color.setHex(0xffbe75);
      moteMat.size = 0.2;
      moteMat.opacity = 0.24;
    } else {
      moteMat.color.setHex(0xfff1a8);
      moteMat.size = 0.22;
      moteMat.opacity = 0.3;
    }

    motePoints.position.set(focusPos.x, Math.max(0, focusPos.y - 1.5), focusPos.z);
    const arr = moteGeo.attributes.position.array;
    const fallRate = biomeId === 'peaks' ? -2.4 : 0.22;
    for (let i = 0; i < moteCount; i += 1) {
      const ph = motePhase[i];
      arr[i * 3] += Math.sin(elapsed * 0.7 + ph) * 0.85 * dt;
      arr[i * 3 + 1] += (fallRate + Math.cos(elapsed * 1.2 + ph) * 0.35) * dt;
      arr[i * 3 + 2] += Math.cos(elapsed * 0.6 + ph) * 0.85 * dt;
      if (arr[i * 3 + 1] < 0.4) arr[i * 3 + 1] = 8.5;
      if (arr[i * 3 + 1] > 9.5) arr[i * 3 + 1] = 0.8;
    }
    moteGeo.attributes.position.needsUpdate = true;
  }

  return {
    root,
    colliders: propColliders,
    update,
  };
}
