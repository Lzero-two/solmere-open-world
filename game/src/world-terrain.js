// Unified terrain heightfield with organic fjord archipelago coastlines, dramatic alpine ridges,
// stratified Cindersteppe mesas, 8 Sunroad routes, 4 viaducts, and high-detail bump-mapped PBR shading.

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

  // Dramatic asymmetric Mirrormere inland sea with winding coves and fjord inlets
  const lakeWarp = fbm2D(x * 0.0155 + 3.1, z * 0.0155 - 2.4, 3) * 22;
  const lakeAng = Math.atan2(z - 16, x - 6);
  const coveCut = Math.sin(lakeAng * 3.0 + 0.8) * 10 + Math.cos(lakeAng * 5.0 - 0.6) * 6;
  const lakeDist = Math.hypot((x - 6) * 0.94, (z - 16) * 1.08) + lakeWarp + coveCut;
  const lakeMask = 1 - smoothstep(66, 114, lakeDist);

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
  // Sculpted natural archipelago silhouette with bold headlands, sea fjords & deep bays (1:1 with Atlas)
  const ang = Math.atan2(z, x);
  const coastNoise = fbm2D(x * 0.0086 + 4.3, z * 0.0086 - 6.7, 3) * 0.22;
  const fjordMod =
    Math.sin(ang * 3.0 + 0.5) * 0.105 +
    Math.cos(ang * 5.0 - 1.2) * 0.078 +
    Math.sin(ang * 7.0 + 2.4) * 0.045;
  // Carve dramatic southern sea channel & northwestern sound while keeping all 5 realms & roads dry
  const southBay = Math.exp(-((x - 16) * (x - 16) / 6200 + (z - 228) * (z - 228) / 4800)) * 0.34;
  const nwSound = Math.exp(-((x + 258) * (x + 258) / 4800 + (z + 24) * (z + 24) / 4200)) * 0.28;
  const neChannel = Math.exp(-((x - 245) * (x - 245) / 5200 + (z + 115) * (z + 115) / 4600)) * 0.28;
  const edgeR =
    Math.hypot(x / (WORLD_HALF * 0.92), z / (WORLD_HALF * 0.90)) +
    coastNoise + fjordMod + southBay + nwSound + neChannel;
  return 1 - smoothstep(0.68, 0.95, edgeR);
}

export function sampleTerrainHeight(x, z) {
  const w = sampleBiomeWeights(x, z);
  const continentMask = sampleContinentMask(x, z);

  const macro = fbm2D(x * 0.0055, z * 0.0055, 4);
  const detail = fbm2D(x * 0.024 + 5.2, z * 0.024 - 3.7, 3);
  const microCrag = ridgedNoise2D(x * 0.048 - 1.3, z * 0.048 + 2.9, 2);
  const ridge = ridgedNoise2D(x * 0.0095 - 2.1, z * 0.0095 + 6.4, 4);
  const sharpRidge = Math.pow(ridgedNoise2D(x * 0.0148 + 3.4, z * 0.0148 - 1.9, 4), 1.65);

  // 1. Hearthwind Coast: terraced sunlit rolling coastal hills
  const hVillage = 7.4 + macro * 6.4 + detail * 1.5;

  // 2. Verdant Weald: lush forest ridges and mossy hollows
  const hForest = 12.2 + macro * 11.2 + ridge * 7.8 + detail * 2.2;

  // 3. Cindersteppe Ruins: sharp carved sandstone mesas with crisp canyon benches
  const rawCanyon = 10.2 + macro * 15.2 + ridge * 15.8;
  const stepH = 6.8;
  const terraceStep = Math.floor(rawCanyon / stepH) * stepH;
  const terraceFrac = smoothstep(0.32, 0.72, ((rawCanyon % stepH) + stepH) % stepH / stepH);
  const hCanyon = terraceStep + terraceFrac * stepH + detail * 1.15 + microCrag * 0.85;

  // 4. Frostcrown Peaks: crisp chiseled alpine twin spires framing the Astrolabe Citadel
  const peakCore = Math.exp(-((x - 18) * (x - 18) / 13800 + (z + 186) * (z + 186) / 8600));
  const spireWest = Math.exp(-((x + 70) * (x + 70) / 3800 + (z + 184) * (z + 184) / 3500));
  const spireEast = Math.exp(-((x - 104) * (x - 104) / 4100 + (z + 178) * (z + 178) / 3500));
  const hPeaks =
    17.5 +
    peakCore * 44.5 +
    spireWest * 50.0 +
    spireEast * 47.0 +
    sharpRidge * 24.5 +
    ridge * 11.5 +
    detail * 2.0;

  let h =
    hVillage * w.village +
    hForest * w.forest +
    hCanyon * w.canyon +
    hPeaks * w.peaks;

  h = lerp(-10.8, h, continentMask);

  // Sculpted archipelago outer islets & sea stacks (visible on both 3D horizon & 1:1 Atlas)
  const iw = fbm2D(x * 0.045 + 1.7, z * 0.045 - 2.3, 2) * 9.5;
  const outerIslets = [
    [-254, 204, 1.25, 0.85, 8, 26, 7.2 + ridge * 6.5],
    [244, 198, 0.82, 1.28, 10, 30, 10.5 + sharpRidge * 8.5],
    [238, -184, 1.18, 0.84, 9, 28, 12.0 + sharpRidge * 10.5],
    [-250, -172, 0.92, 1.18, 8, 24, 9.0 + ridge * 7.5],
    [18, 256, 1.35, 0.78, 7, 22, 6.2 + ridge * 5.2],
  ];
  for (let k = 0; k < outerIslets.length; k += 1) {
    const [ix, iz, sx, sz, r0, r1, ih] = outerIslets[k];
    const m = 1 - smoothstep(r0, r1, Math.hypot((x - ix) * sx, (z - iz) * sz) + (k % 2 ? -iw : iw));
    if (m > 0.001) h = lerp(h, ih, m);
  }

  // Carve central Mirrormere inland sea
  h = lerp(h, -8.4 + detail * 1.1, smoothstep(0.14, 0.76, w.lakeMask));

  // Raise central Lumen Isle inside Mirrormere
  const isleDist = Math.hypot((x - 8) * 1.05, (z - 14) * 1.0);
  const isleMask = 1 - smoothstep(16, 35, isleDist);
  if (isleMask > 0.001) {
    h = lerp(h, 5.6 + detail * 0.85, isleMask);
  }

  // Scenic sea stacks inside Mirrormere (positioned clear of primary sailing lanes)
  const islet2 = 1 - smoothstep(7, 17, Math.hypot(x + 48, z - 4));
  if (islet2 > 0.001) h = lerp(h, 3.2 + detail * 0.8, islet2);
  const islet3 = 1 - smoothstep(6, 15, Math.hypot(x - 56, z + 48));
  if (islet3 > 0.001) h = lerp(h, 4.1 + detail * 0.8, islet3);
  const reef4 = 1 - smoothstep(4, 11, Math.hypot(x - 36, z - 82));
  if (reef4 > 0.001) h = lerp(h, 2.2 + microCrag * 2.1, reef4);

  // Smoothly blend architectural flat pads
  for (let i = 0; i < FLAT_PADS.length; i += 1) {
    const pad = FLAT_PADS[i];
    const d = Math.hypot(x - pad.x, z - pad.z);
    if (d < pad.radius + pad.blend) {
      const m = 1 - smoothstep(pad.radius, pad.radius + pad.blend, d);
      h = lerp(h, pad.targetY, m);
    }
  }

  // Crisp overland Sunroad grading
  if (h > 1.2) {
    const rd = sampleRoadDistance(x, z);
    if (rd < 7.2) {
      const roadSmooth = 1 - smoothstep(2.3, 7.2, rd);
      h -= detail * 1.28 * roadSmooth;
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

export function createTerrainDetailTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');
  const cImg = cCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  const bImg = bCtx.createImageData(size, size);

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
      // Painterly brush-stroke & crisp mineral grain texture (breaks smooth plastic clay look!)
      const n1 = tileNoise(u, v, 8);
      const n2 = tileNoise(u * 1.0 + n1 * 0.08, v * 1.0 - n1 * 0.08, 24);
      const n3 = tileNoise(u, v, 64);
      const ridgeGrain = Math.abs(tileNoise(u, v, 32) * 2 - 1);
      const strataStroke = Math.sin((v * 16 + n1 * 2.2) * Math.PI) * 0.5 + 0.5;

      const albedoMod = clamp(0.84 + (n1 * 0.32 + n2 * 0.34 + n3 * 0.2 + strataStroke * 0.14 - 0.5) * 0.34, 0.72, 1.04);
      const bumpVal = clamp(0.42 + (n2 * 0.45 + ridgeGrain * 0.35 + n3 * 0.2 - 0.5) * 0.95, 0.0, 1.0);

      const idx = (y * size + x) * 4;
      const c = Math.round(albedoMod * 255);
      cImg.data[idx] = c;
      cImg.data[idx + 1] = Math.round(clamp(albedoMod * 0.995, 0, 1) * 255);
      cImg.data[idx + 2] = Math.round(clamp(albedoMod * 0.975, 0, 1) * 255);
      cImg.data[idx + 3] = 255;

      const b = Math.round(bumpVal * 255);
      bImg.data[idx] = b;
      bImg.data[idx + 1] = b;
      bImg.data[idx + 2] = b;
      bImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const detailMap = new THREE.CanvasTexture(colorCanvas);
  detailMap.wrapS = THREE.RepeatWrapping;
  detailMap.wrapT = THREE.RepeatWrapping;
  detailMap.repeat.set(36, 36);
  detailMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(36, 36);

  return { detailMap, bumpMap };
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

  const colSand = new THREE.Color(0xf0d7a2);
  const colWetSand = new THREE.Color(0xb5986b);
  const colVillageGrass = new THREE.Color(0x4b9440);
  const colVillageMeadow = new THREE.Color(0x88b84b);
  const colVillageGold = new THREE.Color(0xb8b252);
  const colForestFloor = new THREE.Color(0x235e36);
  const colForestMoss = new THREE.Color(0x3f8448);
  const colCanyonDirt = new THREE.Color(0xc75c2f);
  const colCanyonGold = new THREE.Color(0xe6954c);
  const colCanyonStrata = new THREE.Color(0x852f1b);
  const colSnow = new THREE.Color(0xf6fbff);
  const colSnowShadow = new THREE.Color(0xc5defa);
  const colAlpineRock = new THREE.Color(0x526780);
  const colCoastRock = new THREE.Color(0x6e7880);
  const colRedRock = new THREE.Color(0xb84a26);
  const colRoad = new THREE.Color(0xdcc392);
  const colRoadEdge = new THREE.Color(0x9e8860);
  const colAlpinePath = new THREE.Color(0x96acc4);
  const tmp = new THREE.Color();
  const rockTmp = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = normals.getY(i);
    const slope = 1 - clamp(ny, 0, 1);

    const w = sampleBiomeWeights(x, z);
    const patch = fbm2D(x * 0.036 + 1.9, z * 0.036 - 4.3, 3) * 0.5 + 0.5;
    const fine = fbm2D(x * 0.095, z * 0.095, 2) * 0.5 + 0.5;
    const warmDry = smoothstep(0.58, 0.85, patch);

    // Rich sunlit coastal meadows with golden-grass ridges
    const rV = lerp(lerp(colVillageGrass.r, colVillageMeadow.r, patch), colVillageGold.r, warmDry * 0.35);
    const gV = lerp(lerp(colVillageGrass.g, colVillageMeadow.g, patch), colVillageGold.g, warmDry * 0.35);
    const bV = lerp(lerp(colVillageGrass.b, colVillageMeadow.b, patch), colVillageGold.b, warmDry * 0.35);

    const rF = lerp(colForestFloor.r, colForestMoss.r, patch);
    const gF = lerp(colForestFloor.g, colForestMoss.g, patch);
    const bF = lerp(colForestFloor.b, colForestMoss.b, patch);

    // Sharp multi-banded desert sandstone strata for Cindersteppe cliffs
    const strataWave = Math.sin(y * 1.55 + fine * 1.6) * 0.5 + 0.5;
    const strataBand = smoothstep(0.30, 0.74, strataWave);
    const rC = lerp(lerp(colCanyonDirt.r, colCanyonGold.r, patch), colCanyonStrata.r, strataBand * 0.68);
    const gC = lerp(lerp(colCanyonDirt.g, colCanyonGold.g, patch), colCanyonStrata.g, strataBand * 0.68);
    const bC = lerp(lerp(colCanyonDirt.b, colCanyonGold.b, patch), colCanyonStrata.b, strataBand * 0.68);

    const snowLine = smoothstep(20, 31, y + (patch - 0.5) * 5);
    const rP = lerp(colForestFloor.r * 1.06, lerp(colSnowShadow.r, colSnow.r, fine), snowLine);
    const gP = lerp(colForestFloor.g * 1.08, lerp(colSnowShadow.g, colSnow.g, fine), snowLine);
    const bP = lerp(colForestFloor.b * 1.15, lerp(colSnowShadow.b, colSnow.b, fine), snowLine);

    tmp.setRGB(
      rV * w.village + rF * w.forest + rC * w.canyon + rP * w.peaks,
      gV * w.village + gF * w.forest + gC * w.canyon + gP * w.peaks,
      bV * w.village + bF * w.forest + bC * w.canyon + bP * w.peaks,
    );

    const beachMask = 1 - smoothstep(0.55, 3.4, y);
    if (beachMask > 0.001) {
      tmp.lerp(y < 0.3 ? colWetSand : colSand, beachMask * 0.92);
    }

    // Crisp exposed cliffs: sculpted glacial slate on snow peaks, stratified terracotta on canyons
    const rockMask = smoothstep(0.13, 0.31, slope);
    if (rockMask > 0.001) {
      rockTmp.copy(w.peaks > 0.35 ? colAlpineRock : colCoastRock).lerp(colRedRock, w.canyon);
      rockTmp.multiplyScalar(0.84 + strataBand * 0.34);
      tmp.lerp(rockTmp, rockMask * (w.peaks > 0.4 ? 0.82 : 0.92));
    }

    // Crisp alpine snow blanket on upper peaks while letting steep dark rock ridges cut through!
    const highSnow = smoothstep(26, 40, y) * (1 - smoothstep(0.24, 0.44, slope));
    if (highSnow > 0.001) {
      tmp.lerp(colSnow, highSnow * 0.96);
    }
    if (z < -95 && y > 14 && w.peaks > 0.35 && slope < 0.28) {
      tmp.lerp(colSnowShadow, smoothstep(14, 26, y) * 0.58);
    }

    // Cobblestone Sunroad with stone curb borders & tactile flagstones
    if (y > 1.35) {
      const rd = sampleRoadDistance(x, z);
      if (rd < 4.7) {
        const core = 1 - smoothstep(1.9, 3.2, rd);
        const shoulder = 1 - smoothstep(2.9, 4.7, rd);
        const flagstone = Math.sin(x * 1.35 + Math.cos(z * 0.9)) * Math.cos(z * 1.35) * 0.055;
        const roadCol = y > 28 && w.peaks > 0.45 ? colAlpinePath : colRoad;
        tmp.lerp(colRoadEdge, shoulder * (y > 28 ? 0.38 : 0.65));
        tmp.lerp(roadCol, core * (y > 28 ? 0.68 : 0.9));
        tmp.offsetHSL(0, 0, flagstone * core);
      }
    }

    // Hearthwind cobblestone plaza with crisp radial flagstone paving
    const plazaDist = Math.hypot(x + 136, z - 118);
    if (plazaDist < 20.5) {
      const pm = 1 - smoothstep(11, 20.5, plazaDist);
      const cobble = (Math.sin(x * 2.1) * Math.cos(z * 2.1) + Math.sin((x + z) * 1.4)) * 0.048;
      tmp.lerp(colRoad, pm * 0.84);
      tmp.offsetHSL(0, 0, cobble * pm);
    }

    const microShade = 0.91 + fine * 0.16;
    colors[i * 3] = clamp(tmp.r * microShade, 0, 1);
    colors[i * 3 + 1] = clamp(tmp.g * microShade, 0, 1);
    colors[i * 3 + 2] = clamp(tmp.b * microShade, 0, 1);
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const { detailMap, bumpMap } = createTerrainDetailTextures();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailMap,
    bumpMap,
    bumpScale: 0.42,
    roughness: 0.89,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'SolmereTerrain';
  return mesh;
}
