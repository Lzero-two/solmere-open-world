// High-density instanced biome flora, stylized multi-cluster trees, boulders,
// cacti, alpine crystals, wildflowers, and biome-reactive ambient particles.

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
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 0, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function createGrassClusterGeometry() {
  // Four crossed outward-facing double-sided leaf blades with upward-biased normals
  // so every grass tuft stays vibrantly lit from both sides (zero black backfaces).
  const positions = [];
  const normals = [];
  const blades = 4;
  for (let b = 0; b < blades; b += 1) {
    const a = (b / blades) * Math.PI + (b % 2) * 0.25;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const w = 0.22;
    const lean = 0.14;
    const h = 0.8 + (b % 2) * 0.22;
    const x0 = -ca * w; const z0 = -sa * w;
    const x1 = ca * w; const z1 = sa * w;
    const xt = sa * lean; const zt = -ca * lean;
    // Front face & explicit reverse-wound back face both carrying upward normal (0,1,0)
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

  const rng = createRng(48271);
  const propColliders = [];

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  // Arrays of transforms per prop archetype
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

  function nearProtectedPad(x, z, extra = 4) {
    for (let i = 0; i < FLAT_PADS.length; i += 1) {
      const p = FLAT_PADS[i];
      if (Math.hypot(x - p.x, z - p.z) < p.radius + extra) {
        return true;
      }
    }
    for (let i = 0; i < existingColliders.length; i += 1) {
      const c = existingColliders[i];
      if (Math.hypot(x - c.x, z - c.z) < c.r + 3.5) {
        return true;
      }
    }
    return false;
  }

  // 1. Place ~1,450 stylized multi-layered trees & desert cacti across all 5 realms
  const treeAttempts = 2600;
  for (let i = 0; i < treeAttempts; i += 1) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 26);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 26);
    const y = sampleTerrainHeight(x, z);
    if (y < 2.1 || y > 54) continue;

    const roadD = sampleRoadDistance(x, z);
    if (roadD < 6.4) continue;

    const norm = sampleTerrainNormal(x, z, 1.2);
    if (norm.y < 0.78) continue;
    if (nearProtectedPad(x, z, 3.0)) continue;

    const w = sampleBiomeWeights(x, z);
    // Natural grove clumping noise
    const grove = fbm2D(x * 0.025 + 7.1, z * 0.025 - 3.9, 2);

    if (w.canyon > 0.48) {
      // Cindersteppe saguaro cacti
      if (rng() > 0.34) continue;
      const h = 3.2 + rng() * 3.4;
      const rot = rng() * Math.PI * 2;
      cactusParts.push({ x, y: y + h * 0.45, z, sx: 0.48, sy: h, sz: 0.48, ry: rot, rz: 0, shade: 0.85 + rng() * 0.25 });
      // Twin side arms
      const armH = h * 0.42;
      const armY = y + h * 0.52;
      const cx1 = Math.cos(rot) * 0.72;
      const cz1 = -Math.sin(rot) * 0.72;
      cactusParts.push({ x: x + cx1, y: armY + armH * 0.35, z: z + cz1, sx: 0.34, sy: armH, sz: 0.34, ry: rot, rz: -0.25, shade: 0.92 });
      cactusParts.push({ x: x - cx1, y: armY + armH * 0.22, z: z - cz1, sx: 0.32, sy: armH * 0.85, sz: 0.32, ry: rot, rz: 0.28, shade: 0.88 });
      propColliders.push({ x, z, r: 0.9 });
      continue;
    }

    if (w.peaks > 0.45 && y > 19) {
      // Alpine snow-laden spruce
      if (grove < -0.22 && rng() > 0.35) continue;
      const scale = 0.85 + rng() * 0.9;
      const trunkH = 3.6 * scale;
      snowTrunks.push({ x, y: y + trunkH * 0.45, z, sx: 0.55 * scale, sy: trunkH, sz: 0.55 * scale });
      for (let t = 0; t < 3; t += 1) {
        const tierR = (3.4 - t * 0.82) * scale;
        const tierH = (4.2 - t * 0.65) * scale;
        const ty = y + trunkH * 0.75 + t * 2.4 * scale;
        snowGreenTiers.push({ x, y: ty, z, sx: tierR, sy: tierH, sz: tierR, shade: 0.82 + rng() * 0.22 });
        snowCapTiers.push({ x, y: ty + tierH * 0.14, z, sx: tierR * 0.92, sy: tierH * 0.62, sz: tierR * 0.92 });
      }
      propColliders.push({ x, z, r: 1.0 * scale });
      continue;
    }

    if (w.forest > 0.42 || (w.peaks > 0.3 && y <= 19)) {
      // Verdant Weald dense pines + mossy oaks
      if (grove < -0.35 && rng() > 0.4) continue;
      const scale = 0.95 + rng() * 1.15;
      if (rng() < 0.64) {
        const trunkH = 4.2 * scale;
        pineTrunks.push({ x, y: y + trunkH * 0.46, z, sx: 0.52 * scale, sy: trunkH, sz: 0.52 * scale });
        for (let t = 0; t < 3; t += 1) {
          const tierR = (3.6 - t * 0.88) * scale;
          const tierH = (4.6 - t * 0.65) * scale;
          pineTiers.push({
            x,
            y: y + trunkH * 0.78 + t * 2.55 * scale,
            z,
            sx: tierR,
            sy: tierH,
            sz: tierR,
            hueShift: (rng() - 0.5) * 0.05,
            lightShift: 0.8 + rng() * 0.34,
          });
        }
      } else {
        const trunkH = 4.5 * scale;
        broadleafTrunks.push({ x, y: y + trunkH * 0.46, z, sx: 0.64 * scale, sy: trunkH, sz: 0.64 * scale });
        const canopyColors = [0x2e8242, 0x3b964c, 0x4ca852, 0x28703c];
        for (let c = 0; c < 3; c += 1) {
          const ang = c * 2.1 + rng() * 0.8;
          const off = c === 0 ? 0 : 1.55 * scale;
          const rad = (c === 0 ? 3.3 : 2.55) * scale;
          broadleafCrowns.push({
            x: x + Math.cos(ang) * off,
            y: y + trunkH + (c === 0 ? 1.8 : 0.7) * scale,
            z: z + Math.sin(ang) * off,
            sx: rad,
            sy: rad * 0.78,
            sz: rad,
            color: canopyColors[Math.floor(rng() * canopyColors.length)],
          });
        }
      }
      propColliders.push({ x, z, r: 1.05 * scale });
      continue;
    }

    // Hearthwind Village sunlit groves (vibrant meadow greens & warm autumn-gold oaks)
    if (grove < -0.15 && rng() > 0.35) continue;
    const scale = 0.85 + rng() * 0.85;
    const trunkH = 3.8 * scale;
    broadleafTrunks.push({ x, y: y + trunkH * 0.45, z, sx: 0.56 * scale, sy: trunkH, sz: 0.56 * scale });
    const isGolden = rng() < 0.24;
    const palette = isGolden
      ? [0xdf9e38, 0xe8b548, 0xc97b2c]
      : [0x4ea344, 0x62b548, 0x3f8f42];
    for (let c = 0; c < 3; c += 1) {
      const ang = c * 2.09 + rng();
      const off = c === 0 ? 0 : 1.35 * scale;
      const rad = (c === 0 ? 3.1 : 2.35) * scale;
      broadleafCrowns.push({
        x: x + Math.cos(ang) * off,
        y: y + trunkH + (c === 0 ? 1.5 : 0.6) * scale,
        z: z + Math.sin(ang) * off,
        sx: rad,
        sy: rad * 0.76,
        sz: rad,
        color: palette[Math.floor(rng() * palette.length)],
      });
    }
    propColliders.push({ x, z, r: 0.95 * scale });
  }

  // 2. Place ~480 weathered boulders & coastal/canyon rock formations
  for (let i = 0; i < 620; i += 1) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 20);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 20);
    const y = sampleTerrainHeight(x, z);
    if (y < 0.6 || y > 56) continue;
    if (sampleRoadDistance(x, z) < 5.6) continue;
    if (nearProtectedPad(x, z, 2.5)) continue;

    const w = sampleBiomeWeights(x, z);
    const s = 1.1 + rng() * (w.canyon > 0.45 ? 3.2 : 2.1);
    const rockHex = w.canyon > 0.45
      ? 0xb55938
      : w.peaks > 0.45 && y > 26
        ? 0x8998a8
        : 0x767f87;
    rocks.push({
      x,
      y: y + s * 0.22,
      z,
      sx: s * (0.9 + rng() * 0.55),
      sy: s * (0.55 + rng() * 0.55),
      sz: s * (0.85 + rng() * 0.55),
      rx: rng() * Math.PI,
      ry: rng() * Math.PI,
      rz: rng() * Math.PI,
      color: rockHex,
      shade: 0.8 + rng() * 0.32,
    });
    if (s > 1.7) propColliders.push({ x, z, r: s * 0.78 });
  }

  // Extra scenic snow-spruce framing around Frostcrown Peaks summit approach (keeping steps open)
  const alpineFraming = [
    [-7, -149], [16, -141], [26, -138], [39, -148], [44, -164],
    [-12, -162], [-18, -172], [46, -174], [34, -188], [-10, -184],
  ];
  for (const [sx, sz] of alpineFraming) {
    const sy = sampleTerrainHeight(sx, sz);
    if (sy < 24) continue;
    const scale = 1.05 + rng() * 0.55;
    const trunkH = 3.5 * scale;
    snowTrunks.push({ x: sx, y: sy + trunkH * 0.45, z: sz, sx: 0.55 * scale, sy: trunkH, sz: 0.55 * scale });
    for (let t = 0; t < 3; t += 1) {
      const tierR = (3.3 - t * 0.8) * scale;
      const tierH = (4.1 - t * 0.6) * scale;
      const ty = sy + trunkH * 0.72 + t * 2.35 * scale;
      snowGreenTiers.push({ x: sx, y: ty, z: sz, sx: tierR, sy: tierH, sz: tierR, shade: 0.88 });
      snowCapTiers.push({ x: sx, y: ty + tierH * 0.16, z: sz, sx: tierR * 0.94, sy: tierH * 0.66, sz: tierR * 0.94 });
    }
  }

  // 3. Place ~3,200 lush organic grass tufts & colorful wildflowers + alpine ice crystals
  for (let i = 0; i < 4200; i += 1) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 24);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 24);
    const y = sampleTerrainHeight(x, z);
    if (y < 1.8 || y > 58) continue;
    if (sampleRoadDistance(x, z) < 3.9) continue;

    const w = sampleBiomeWeights(x, z);
    if (w.peaks > 0.5 && y > 26) {
      if (rng() < 0.08 && crystals.length < 120) {
        const s = 0.8 + rng() * 1.4;
        crystals.push({ x, y: y + s * 0.7, z, sx: 0.45 * s, sy: 1.7 * s, sz: 0.45 * s, rx: (rng() - 0.5) * 0.45, ry: rng() * Math.PI, rz: (rng() - 0.5) * 0.45 });
      }
      continue;
    }
    if (w.canyon > 0.55) continue;

    const tuftScale = 0.75 + rng() * 0.95;
    const gHex = w.forest > 0.45 ? 0x3b8a47 : 0x62b044;
    grassTufts.push({
      x,
      y: y - 0.05,
      z,
      s: tuftScale,
      ry: rng() * Math.PI,
      color: gHex,
      shade: 0.82 + rng() * 0.3,
    });

    if (rng() < 0.24 && flowers.length < 900) {
      const fPalette = [0xffe054, 0xff7b6b, 0xf7f5eb, 0x82b8ff, 0xf29be6];
      flowers.push({
        x: x + (rng() - 0.5) * 1.2,
        y: y + 0.36,
        z: z + (rng() - 0.5) * 1.2,
        s: 0.22 + rng() * 0.18,
        color: fPalette[Math.floor(rng() * fPalette.length)],
      });
    }
  }

  // Extra dense foreground wildflower meadow near Hearthwind Overlook & Village outskirts
  for (let i = 0; i < 260; i += 1) {
    const x = -168 + rng() * 64;
    const z = 104 + rng() * 84;
    const y = sampleTerrainHeight(x, z);
    if (y < 2.5 || sampleRoadDistance(x, z) < 3.6) continue;
    if (Math.hypot(x + 136, z - 118) < 16) continue;
    grassTufts.push({ x, y: y - 0.04, z, s: 0.85 + rng() * 0.75, ry: rng() * Math.PI, color: 0x68b648, shade: 0.88 + rng() * 0.24 });
    if (rng() < 0.32) {
      const fPalette = [0xffe469, 0xff8c69, 0xfff8e7, 0x91c4ff];
      flowers.push({ x: x + (rng() - 0.5) * 0.8, y: y + 0.32, z: z + (rng() - 0.5) * 0.8, s: 0.2 + rng() * 0.14, color: fPalette[i % fPalette.length] });
    }
  }

  // Build InstancedMeshes cleanly
  function createInstanced(geo, mat, items, setupFn, castShadow = true, receiveShadow = true) {
    if (items.length === 0) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    for (let i = 0; i < items.length; i += 1) {
      setupFn(items[i], i, mesh);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    root.add(mesh);
    return mesh;
  }

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e28, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.0, flatShading: true });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2b6e3e, roughness: 0.92, flatShading: true });
  const snowPineMat = new THREE.MeshStandardMaterial({ color: 0x265445, roughness: 0.92, flatShading: true });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xedf6ff, roughness: 0.8, flatShading: true });
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x458547, roughness: 0.88 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, flatShading: true });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
    emissive: 0x162e12,
    emissiveIntensity: 0.22,
  });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x8be6ff,
    emissive: 0x2d87b8,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.25,
  });

  const cylGeo = new THREE.CylinderGeometry(0.6, 1.0, 1.0, 6);
  const coneGeo = new THREE.ConeGeometry(1.0, 1.0, 7);
  const crownGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const crystalGeo = new THREE.OctahedronGeometry(1.0, 0);

  // Organic multi-blade crossed grass tuft geometry
  const blade1 = createGrassClusterGeometry();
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

  createInstanced(blade1, grassMat, grassTufts, (g, i, m) => {
    dummy.position.set(g.x, g.y, g.z);
    dummy.rotation.set(0, g.ry, 0);
    dummy.scale.set(g.s * 1.15, g.s * 0.9, g.s * 1.15);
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

  // 4. Delicate Soft-Glow Ambient Atmosphere Motes (radial sprite, zero hard squares!)
  const moteCount = 140;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i += 1) {
    motePos[i * 3] = (rng() - 0.5) * 95;
    motePos[i * 3 + 1] = 1.8 + rng() * 22;
    motePos[i * 3 + 2] = (rng() - 0.5) * 95;
    motePhase[i] = rng() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const softSprite = createSoftGlowSpriteTexture();
  const moteMat = new THREE.PointsMaterial({
    color: 0xfff2b0,
    map: softSprite,
    size: 0.34,
    transparent: true,
    opacity: 0.5,
    alphaTest: 0.02,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  root.add(motePoints);

  function update(dt, elapsed, focusPos, biomeId) {
    // Shift ambient particle color to match current biome mood
    if (biomeId === 'peaks') {
      moteMat.color.setHex(0xedf8ff);
      moteMat.size = 0.42;
      moteMat.opacity = 0.58;
    } else if (biomeId === 'forest') {
      moteMat.color.setHex(0x88ffb8);
      moteMat.size = 0.38;
      moteMat.opacity = 0.55;
    } else if (biomeId === 'canyon') {
      moteMat.color.setHex(0xffbe75);
      moteMat.size = 0.28;
      moteMat.opacity = 0.36;
    } else {
      moteMat.color.setHex(0xfff1a8);
      moteMat.size = 0.32;
      moteMat.opacity = 0.44;
    }

    motePoints.position.set(focusPos.x, Math.max(0, focusPos.y - 3), focusPos.z);
    const arr = moteGeo.attributes.position.array;
    const fallRate = biomeId === 'peaks' ? -2.6 : 0.35;
    for (let i = 0; i < moteCount; i += 1) {
      const ph = motePhase[i];
      arr[i * 3] += Math.sin(elapsed * 0.7 + ph) * 1.1 * dt;
      arr[i * 3 + 1] += (fallRate + Math.cos(elapsed * 1.2 + ph) * 0.5) * dt;
      arr[i * 3 + 2] += Math.cos(elapsed * 0.6 + ph) * 1.0 * dt;
      if (arr[i * 3 + 1] < 0.4) arr[i * 3 + 1] = 24;
      if (arr[i * 3 + 1] > 26) arr[i * 3 + 1] = 1.2;
    }
    moteGeo.attributes.position.needsUpdate = true;
  }

  return {
    root,
    colliders: propColliders,
    update,
  };
}
