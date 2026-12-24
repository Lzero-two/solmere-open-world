// Unified terrain heightfield with organic archipelago coastlines, alpine ridged peaks,
// stepped Cindersteppe mesas, 8 Sunroad routes, 4 viaduct bridges, and PBR biome shading.

import * as THREE from 'three';
import {
  BIOMES,
  BRIDGES,
  FLAT_PADS,
  ROAD_NETWORK,
  TERRAIN_SEGMENTS,
  WATER_LEVEL,
  WORLD_HALF,
  WORLD_SIZE,
} from './config.js';
import {
  clamp,
  distToSegment2D,
  fbm2D,
  lerp,
  pointAlongSegment,
  ridgedNoise2D,
  smoothstep,
} from './noise-math.js';

export function sampleRoadDistance(x, z) {
  let minD = 9999;
  for (let p = 0; p < ROAD_NETWORK.length; p += 1) {
    const pts = ROAD_NETWORK[p];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const d = distToSegment2D(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < minD) minD = d;
    }
  }
  return minD;
}

export function sampleBiomeWeights(x, z) {
  const warpX = fbm2D(x * 0.008 + 11.3, z * 0.008 - 7.1, 2) * 26;
  const warpZ = fbm2D(x * 0.008 - 4.7, z * 0.008 + 19.2, 2) * 26;
  const wx = x + warpX;
  const wz = z + warpZ;

  const dVillage = Math.hypot((wx + 132) / 138, (wz - 115) / 128);
  const dForest = Math.hypot((wx + 150) / 145, (wz + 95) / 135);
  const dCanyon = Math.hypot((wx - 152) / 148, (wz - 78) / 145);
  const dPeaks = Math.hypot((wx - 18) / 165, (wz + 178) / 126);

  let village = Math.exp(-dVillage * dVillage * 2.1);
  let forest = Math.exp(-dForest * dForest * 2.0);
  let canyon = Math.exp(-dCanyon * dCanyon * 1.9);
  let peaks = Math.exp(-dPeaks * dPeaks * 2.35);

  const sum = village + forest + canyon + peaks + 1e-5;
  village /= sum;
  forest /= sum;
  canyon /= sum;
  peaks /= sum;

  // Expanded, organic central Mirrormere inland sea with scenic coves
  const lakeWarp = fbm2D(x * 0.015 + 3.1, z * 0.015 - 2.4, 3) * 18;
  const lakeDist = Math.hypot((x - 6) * 0.96, (z - 16) * 1.06) + lakeWarp;
  const lakeMask = 1 - smoothstep(68, 114, lakeDist);

  return { village, forest, canyon, peaks, lakeMask, lakeDist };
}

export function getDominantBiome(x, z, y) {
  const w = sampleBiomeWeights(x, z);
  const islandDist = Math.hypot(x - 8, z - 14);
  if (islandDist < 34 || (w.lakeMask > 0.44 && y < 3.5)) {
    return BIOMES[2];
  }
  const pairs = [
    [w.village, BIOMES[0]],
    [w.forest, BIOMES[1]],
    [w.canyon, BIOMES[3]],
    [w.peaks, BIOMES[4]],
  ];
  pairs.sort((a, b) => b[0] - a[0]);
  return pairs[0][1];
}

export function sampleContinentMask(x, z) {
  // Organic archipelago silhouette: dramatic bays, peninsulas, and headlands (1:1 with Atlas)
  const ang = Math.atan2(z, x);
  const coastNoise = fbm2D(x * 0.0082 + 4.3, z * 0.0082 - 6.7, 3) * 0.16;
  const fjordMod =
    Math.sin(ang * 3.0 + 0.4) * 0.055 +
    Math.cos(ang * 5.0 - 1.1) * 0.045 +
    Math.sin(ang * 7.0 + 2.2) * 0.025;
  const edgeR = Math.hypot(x / (WORLD_HALF * 0.92), z / (WORLD_HALF * 0.90)) + coastNoise + fjordMod;
  return 1 - smoothstep(0.72, 0.97, edgeR);
}

export function sampleTerrainHeight(x, z) {
  const w = sampleBiomeWeights(x, z);
  const continentMask = sampleContinentMask(x, z);

  const macro = fbm2D(x * 0.0055, z * 0.0055, 4);
  const detail = fbm2D(x * 0.022 + 5.2, z * 0.022 - 3.7, 3);
  const ridge = ridgedNoise2D(x * 0.0095 - 2.1, z * 0.0095 + 6.4, 4);
  const sharpRidge = Math.pow(ridgedNoise2D(x * 0.0145 + 3.4, z * 0.0145 - 1.9, 4), 1.55);

  // 1. Hearthwind Coast: sunlit terraced rolling hills
  const hVillage = 7.4 + macro * 6.2 + detail * 1.4;

  // 2. Verdant Weald: lush forest ridges and mossy hollows
  const hForest = 12.2 + macro * 11.0 + ridge * 7.5 + detail * 2.1;

  // 3. Cindersteppe Ruins: crisp stepped sandstone mesas & stratified canyon walls
  const rawCanyon = 10.5 + macro * 14.5 + ridge * 14.5;
  const stepH = 7.2;
  const terraceStep = Math.floor(rawCanyon / stepH) * stepH;
  const terraceFrac = smoothstep(0.24, 0.78, ((rawCanyon % stepH) + stepH) % stepH / stepH);
  const hCanyon = terraceStep + terraceFrac * stepH + detail * 1.2;

  // 4. Frostcrown Peaks: sculpted alpine twin spires framing an open aurora notch behind the Citadel
  const peakCore = Math.exp(-((x - 18) * (x - 18) / 13800 + (z + 186) * (z + 186) / 8600));
  const spireWest = Math.exp(-((x + 68) * (x + 68) / 4200 + (z + 184) * (z + 184) / 3800));
  const spireEast = Math.exp(-((x - 104) * (x - 104) / 4400 + (z + 178) * (z + 178) / 3800));
  const hPeaks =
    17.5 +
    peakCore * 44.0 +
    spireWest * 46.0 +
    spireEast * 44.0 +
    sharpRidge * 21.0 +
    ridge * 11.0 +
    detail * 2.0;

  let h =
    hVillage * w.village +
    hForest * w.forest +
    hCanyon * w.canyon +
    hPeaks * w.peaks;

  h = lerp(-10.5, h, continentMask);

  // Three irregular sea islets around the archipelago perimeter (organic silhouettes on 1:1 Atlas)
  const iw = fbm2D(x * 0.045 + 1.7, z * 0.045 - 2.3, 2) * 9.5;
  const outer1 = 1 - smoothstep(8, 25, Math.hypot((x + 248) * 1.25, (z - 205) * 0.85) + iw);
  if (outer1 > 0.001) h = lerp(h, 6.5 + ridge * 6.0, outer1);
  const outer2 = 1 - smoothstep(10, 29, Math.hypot((x - 242) * 0.82, (z - 195) * 1.28) - iw);
  if (outer2 > 0.001) h = lerp(h, 9.5 + sharpRidge * 8.0, outer2);
  const outer3 = 1 - smoothstep(9, 27, Math.hypot((x - 235) * 1.18, (z + 185) * 0.84) + iw * 0.85);
  if (outer3 > 0.001) h = lerp(h, 11.0 + sharpRidge * 10.0, outer3);

  // Carve central Mirrormere inland sea
  h = lerp(h, -8.2 + detail * 1.1, smoothstep(0.14, 0.76, w.lakeMask));

  // Raise central Lumen Isle inside Mirrormere
  const isleDist = Math.hypot((x - 8) * 1.05, (z - 14) * 1.0);
  const isleMask = 1 - smoothstep(16, 35, isleDist);
  if (isleMask > 0.001) {
    h = lerp(h, 5.6 + detail * 0.85, isleMask);
  }

  // Secondary scenic rocky islets inside Mirrormere (positioned clear of the SE skiff vista)
  const islet2 = 1 - smoothstep(7, 18, Math.hypot(x + 48, z - 4));
  if (islet2 > 0.001) h = lerp(h, 2.9 + detail * 0.7, islet2);
  const islet3 = 1 - smoothstep(6, 16, Math.hypot(x - 56, z + 48));
  if (islet3 > 0.001) h = lerp(h, 3.6 + detail * 0.7, islet3);

  // Smoothly blend architectural flat pads
  for (let i = 0; i < FLAT_PADS.length; i += 1) {
    const pad = FLAT_PADS[i];
    const d = Math.hypot(x - pad.x, z - pad.z);
    if (d < pad.radius + pad.blend) {
      const m = 1 - smoothstep(pad.radius, pad.radius + pad.blend, d);
      h = lerp(h, pad.targetY, m);
    }
  }

  // Gentle road grading overland
  if (h > 1.2) {
    const rd = sampleRoadDistance(x, z);
    if (rd < 7.2) {
      const roadSmooth = 1 - smoothstep(2.4, 7.2, rd);
      h -= detail * 1.25 * roadSmooth;
    }
  }

  return h;
}

export function sampleTerrainNormal(x, z, eps = 1.0) {
  const hL = sampleTerrainHeight(x - eps, z);
  const hR = sampleTerrainHeight(x + eps, z);
  const hD = sampleTerrainHeight(x, z - eps);
  const hU = sampleTerrainHeight(x, z + eps);
  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const inv = 1 / Math.hypot(nx, ny, nz);
  return { x: nx * inv, y: ny * inv, z: nz * inv };
}

export function sampleBridgeHeight(x, z) {
  let highest = null;
  for (let i = 0; i < BRIDGES.length; i += 1) {
    const b = BRIDGES[i];
    const proj = pointAlongSegment(x, z, b.start.x, b.start.z, b.end.x, b.end.z);
    if (proj.dist <= b.width * 0.56) {
      const archLift = Math.sin(proj.t * Math.PI) * 2.1;
      const deckY = b.deckY + archLift;
      const groundStart = sampleTerrainHeight(b.start.x, b.start.z);
      const groundEnd = sampleTerrainHeight(b.end.x, b.end.z);
      const endBlend = proj.t < 0.14
        ? smoothstep(0.0, 0.14, proj.t)
        : proj.t > 0.86
          ? 1 - smoothstep(0.86, 1.0, proj.t)
          : 1;
      const endpointY = proj.t < 0.5 ? groundStart : groundEnd;
      const finalY = lerp(endpointY + 0.12, deckY, endBlend);
      if (highest === null || finalY > highest) {
        highest = finalY;
      }
    }
  }
  return highest;
}

export function sampleWalkableHeight(x, z) {
  const groundY = sampleTerrainHeight(x, z);
  const bridgeY = sampleBridgeHeight(x, z);
  if (bridgeY !== null && bridgeY > groundY - 0.5) {
    return { y: bridgeY, onBridge: true, groundY };
  }
  return { y: groundY, onBridge: false, groundY };
}

export function createTerrainDetailTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  const tileHash = (ix, iy, period) => {
    const wx = ((ix % period) + period) % period;
    const wy = ((iy % period) + period) % period;
    let n = Math.imul(wx, 374761393) + Math.imul(wy, 668265263) + Math.imul(period, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const tileNoise = (u, v, period) => {
    const x = u * period;
    const y = v * period;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    return lerp(
      lerp(tileHash(ix, iy, period), tileHash(ix + 1, iy, period), sx),
      lerp(tileHash(ix, iy + 1, period), tileHash(ix + 1, iy + 1, period), sx),
      sy,
    );
  };

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const blend =
        tileNoise(u, v, 8) * 0.38 +
        tileNoise(u, v, 16) * 0.28 +
        tileNoise(u, v, 32) * 0.20 +
        tileNoise(u, v, 64) * 0.14;
      const val = clamp(0.88 + (blend - 0.5) * 0.24, 0.76, 1.0);
      const c = Math.round(val * 255);
      const idx = (y * size + x) * 4;
      img.data[idx] = c;
      img.data[idx + 1] = c;
      img.data[idx + 2] = c;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 32);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTerrainMesh() {
  const geom = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 1) {
    pos.setY(i, sampleTerrainHeight(pos.getX(i), pos.getZ(i)));
  }
  geom.computeVertexNormals();
  const normals = geom.attributes.normal;

  const colSand = new THREE.Color(0xefd9a8);
  const colWetSand = new THREE.Color(0xc4aa7e);
  const colVillageGrass = new THREE.Color(0x55a846);
  const colVillageMeadow = new THREE.Color(0x88c953);
  const colForestFloor = new THREE.Color(0x2d7842);
  const colForestMoss = new THREE.Color(0x4b9952);
  const colCanyonDirt = new THREE.Color(0xd96b38);
  const colCanyonGold = new THREE.Color(0xed9d55);
  const colCanyonStrata = new THREE.Color(0xa64226);
  const colSnow = new THREE.Color(0xf6fbff);
  const colSnowShadow = new THREE.Color(0xd2e8ff);
  const colRock = new THREE.Color(0x7c93ad);
  const colRedRock = new THREE.Color(0xd66335);
  const colRoad = new THREE.Color(0xdcc79b);
  const colRoadEdge = new THREE.Color(0xb59f77);
  const colAlpinePath = new THREE.Color(0xa6b8cc);
  const tmp = new THREE.Color();
  const rockTmp = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = normals.getY(i);
    const slope = 1 - clamp(ny, 0, 1);

    const w = sampleBiomeWeights(x, z);
    const patch = fbm2D(x * 0.035 + 1.9, z * 0.035 - 4.3, 3) * 0.5 + 0.5;
    const fine = fbm2D(x * 0.09, z * 0.09, 2) * 0.5 + 0.5;

    const rV = lerp(colVillageGrass.r, colVillageMeadow.r, patch);
    const gV = lerp(colVillageGrass.g, colVillageMeadow.g, patch);
    const bV = lerp(colVillageGrass.b, colVillageMeadow.b, patch);

    const rF = lerp(colForestFloor.r, colForestMoss.r, patch);
    const gF = lerp(colForestFloor.g, colForestMoss.g, patch);
    const bF = lerp(colForestFloor.b, colForestMoss.b, patch);

    const strata = Math.sin(y * 0.92 + fine * 1.4) * 0.5 + 0.5;
    const rC = lerp(lerp(colCanyonDirt.r, colCanyonGold.r, patch), colCanyonStrata.r, strata * 0.45);
    const gC = lerp(lerp(colCanyonDirt.g, colCanyonGold.g, patch), colCanyonStrata.g, strata * 0.45);
    const bC = lerp(lerp(colCanyonDirt.b, colCanyonGold.b, patch), colCanyonStrata.b, strata * 0.45);

    const snowLine = smoothstep(21, 31, y + (patch - 0.5) * 5);
    const rP = lerp(colForestFloor.r * 1.08, lerp(colSnowShadow.r, colSnow.r, fine), snowLine);
    const gP = lerp(colForestFloor.g * 1.1, lerp(colSnowShadow.g, colSnow.g, fine), snowLine);
    const bP = lerp(colForestFloor.b * 1.18, lerp(colSnowShadow.b, colSnow.b, fine), snowLine);

    tmp.setRGB(
      rV * w.village + rF * w.forest + rC * w.canyon + rP * w.peaks,
      gV * w.village + gF * w.forest + gC * w.canyon + gP * w.peaks,
      bV * w.village + bF * w.forest + bC * w.canyon + bP * w.peaks,
    );

    const beachMask = 1 - smoothstep(0.6, 3.6, y);
    if (beachMask > 0.001) {
      tmp.lerp(y < 0.25 ? colWetSand : colSand, beachMask * 0.9);
    }

    // Crisp exposed cliffs: glacial blue-silver on snow peaks, bright terracotta on canyons
    const rockMask = smoothstep(0.16, 0.36, slope);
    if (rockMask > 0.001) {
      rockTmp.copy(colRock).lerp(colRedRock, w.canyon);
      rockTmp.multiplyScalar(0.95 + strata * 0.18);
      tmp.lerp(rockTmp, rockMask * (w.peaks > 0.4 ? 0.65 : 0.88));
    }

    // Bright alpine snow blanket across Frostcrown slopes (prevents warm terracotta bleed on snow peaks)
    const highSnow = smoothstep(26, 42, y) * (1 - smoothstep(0.32, 0.58, slope));
    if (highSnow > 0.001) {
      tmp.lerp(colSnow, highSnow * 0.96);
    }
    if (z < -95 && y > 14 && w.peaks > 0.35) {
      tmp.lerp(colSnowShadow, smoothstep(14, 26, y) * 0.65);
    }

    // Sunroad cobblestone ribbon (switches to alpine stone paving above snowline)
    if (y > 1.35) {
      const rd = sampleRoadDistance(x, z);
      if (rd < 4.5) {
        const core = 1 - smoothstep(1.8, 3.2, rd);
        const shoulder = 1 - smoothstep(2.8, 4.5, rd);
        const roadCol = y > 28 && w.peaks > 0.45 ? colAlpinePath : colRoad;
        tmp.lerp(colRoadEdge, shoulder * (y > 28 ? 0.32 : 0.55));
        tmp.lerp(roadCol, core * (y > 28 ? 0.62 : 0.86));
      }
    }

    // Hearthwind cobblestone plaza with patterned warmth
    const plazaDist = Math.hypot(x + 136, z - 118);
    if (plazaDist < 20) {
      const pm = 1 - smoothstep(12, 20, plazaDist);
      const cobble = Math.sin(x * 1.4) * Math.cos(z * 1.4) * 0.04;
      tmp.lerp(colRoad, pm * 0.78);
      tmp.offsetHSL(0, 0, cobble * pm);
    }

    const microShade = 0.94 + fine * 0.12;
    colors[i * 3] = clamp(tmp.r * microShade, 0, 1);
    colors[i * 3 + 1] = clamp(tmp.g * microShade, 0, 1);
    colors[i * 3 + 2] = clamp(tmp.b * microShade, 0, 1);
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const detailMap = createTerrainDetailTexture();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailMap,
    roughness: 0.87,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'SolmereTerrain';
  return mesh;
}
