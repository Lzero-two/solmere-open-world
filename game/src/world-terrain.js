// Unified terrain heightfield, biome weights, Sunroad distance field, bridge physics,
// and stylized procedural multi-biome PBR terrain mesh.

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

  // Village (SW), Forest (NW), Canyon (SE), Peaks (N), Lake (Center)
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

  // Central Mirrormere basin influence (used both for depression and biome detection)
  const lakeWarp = fbm2D(x * 0.015 + 3.1, z * 0.015 - 2.4, 3) * 16;
  const lakeDist = Math.hypot((x - 4) * 1.02, (z - 14) * 1.12) + lakeWarp;
  const lakeMask = 1 - smoothstep(64, 108, lakeDist);

  return { village, forest, canyon, peaks, lakeMask, lakeDist };
}

export function getDominantBiome(x, z, y) {
  const w = sampleBiomeWeights(x, z);
  const islandDist = Math.hypot(x - 8, z - 14);
  if (islandDist < 34 || (w.lakeMask > 0.45 && y < 3.5)) {
    return BIOMES[2]; // Mirrormere Basin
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

export function sampleTerrainHeight(x, z) {
  const w = sampleBiomeWeights(x, z);

  // Outer archipelago island falloff so the world is cleanly ocean-bounded
  const edgeR = Math.hypot(x / (WORLD_HALF * 0.94), z / (WORLD_HALF * 0.92));
  const continentMask = 1 - smoothstep(0.76, 1.02, edgeR);

  // Base undulating elevation per biome
  const macro = fbm2D(x * 0.0055, z * 0.0055, 4);
  const detail = fbm2D(x * 0.022 + 5.2, z * 0.022 - 3.7, 3);
  const ridge = ridgedNoise2D(x * 0.0085 - 2.1, z * 0.0085 + 6.4, 4);

  // Village: gentle sunlit terraced coastal hills
  const hVillage = 7.5 + macro * 6.5 + detail * 1.6;

  // Verdant Weald: rolling forest valleys and mossy knolls
  const hForest = 12.5 + macro * 11.5 + ridge * 7.0 + detail * 2.2;

  // Cindersteppe: stepped red-rock mesas & eroded canyon bands
  const rawCanyon = 10.5 + macro * 14.0 + ridge * 13.5;
  const terraceStep = Math.floor(rawCanyon / 6.5) * 6.5;
  const terraceFrac = smoothstep(0.18, 0.84, (rawCanyon % 6.5 + 6.5) % 6.5 / 6.5);
  const hCanyon = terraceStep + terraceFrac * 6.5 + detail * 1.3;

  // Frostcrown Peaks: dramatic alpine ridge towering to the citadel horizon
  const peakCore = Math.exp(-((x - 18) * (x - 18) / 14500 + (z + 186) * (z + 186) / 9200));
  const flankWest = Math.exp(-((x + 64) * (x + 64) / 5600 + (z + 168) * (z + 168) / 4800));
  const flankEast = Math.exp(-((x - 102) * (x - 102) / 5800 + (z + 162) * (z + 162) / 5200));
  const hPeaks =
    18.0 +
    peakCore * 44.0 +
    flankWest * 30.0 +
    flankEast * 32.0 +
    ridge * 16.5 +
    detail * 2.4;

  let h =
    hVillage * w.village +
    hForest * w.forest +
    hCanyon * w.canyon +
    hPeaks * w.peaks;

  // Apply continent ocean drop-off
  h = lerp(-10.5, h, continentMask);

  // Carve central Mirrormere Basin
  const basinDepth = lerp(h, -7.8 + detail * 1.2, smoothstep(0.15, 0.78, w.lakeMask));
  h = basinDepth;

  // Raise central Lumen Isle inside the basin
  const isleDist = Math.hypot((x - 8) * 1.05, (z - 14) * 1.0);
  const isleMask = 1 - smoothstep(16, 36, isleDist);
  if (isleMask > 0.001) {
    h = lerp(h, 5.6 + detail * 0.9, isleMask);
  }

  // Secondary scenic islets in Mirrormere for visual depth
  const islet2 = 1 - smoothstep(8, 20, Math.hypot(x + 44, z - 2));
  if (islet2 > 0.001) h = lerp(h, 2.8 + detail * 0.7, islet2);
  const islet3 = 1 - smoothstep(7, 18, Math.hypot(x - 52, z + 38));
  if (islet3 > 0.001) h = lerp(h, 3.4 + detail * 0.7, islet3);

  // Smoothly blend named flat architectural pads
  for (let i = 0; i < FLAT_PADS.length; i += 1) {
    const pad = FLAT_PADS[i];
    const d = Math.hypot(x - pad.x, z - pad.z);
    if (d < pad.radius + pad.blend) {
      const m = 1 - smoothstep(pad.radius, pad.radius + pad.blend, d);
      h = lerp(h, pad.targetY, m);
    }
  }

  // Softly grade terrain along overland Sunroad segments (only above shoreline)
  if (h > 1.2) {
    const rd = sampleRoadDistance(x, z);
    if (rd < 7.5) {
      const roadSmooth = 1 - smoothstep(2.6, 7.5, rd);
      // Damp high-frequency detail along the road so it drives cleanly
      h -= detail * 1.35 * roadSmooth;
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
      // Gentle arched deck rise in the middle and ramped approaches at both ends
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

// Unified surface elevation query for characters, vehicles, and props (includes bridges).
export function sampleWalkableHeight(x, z) {
  const groundY = sampleTerrainHeight(x, z);
  const bridgeY = sampleBridgeHeight(x, z);
  if (bridgeY !== null && bridgeY > groundY - 0.5) {
    return { y: bridgeY, onBridge: true, groundY };
  }
  return { y: groundY, onBridge: false, groundY };
}

function createDetailTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  // Seamless periodic 2D value noise (zero directional banding / corduroy stripes)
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
    const a = tileHash(ix, iy, period);
    const b = tileHash(ix + 1, iy, period);
    const c = tileHash(ix, iy + 1, period);
    const d = tileHash(ix + 1, iy + 1, period);
    return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
  };

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const n1 = tileNoise(u, v, 8);
      const n2 = tileNoise(u, v, 16);
      const n3 = tileNoise(u, v, 32);
      const n4 = tileNoise(u, v, 64);
      const blend = n1 * 0.42 + n2 * 0.28 + n3 * 0.18 + n4 * 0.12;
      // Gentle painterly grain without harsh lines
      const val = clamp(0.87 + (blend - 0.5) * 0.22, 0.76, 1.0);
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
  tex.repeat.set(28, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTerrainMesh() {
  const geom = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  // Precompute heights
  for (let i = 0; i < count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = sampleTerrainHeight(x, z);
    pos.setY(i, y);
  }
  geom.computeVertexNormals();
  const normals = geom.attributes.normal;

  const colSand = new THREE.Color(0xe6cfa0);
  const colWetSand = new THREE.Color(0xb89f76);
  const colVillageGrass = new THREE.Color(0x5fa649);
  const colVillageMeadow = new THREE.Color(0x83bd51);
  const colForestFloor = new THREE.Color(0x2f6e3f);
  const colForestMoss = new THREE.Color(0x468949);
  const colCanyonDirt = new THREE.Color(0xc96b3b);
  const colCanyonGold = new THREE.Color(0xdf9c58);
  const colCanyonStrata = new THREE.Color(0x993f27);
  const colSnow = new THREE.Color(0xebf4fc);
  const colSnowShadow = new THREE.Color(0xc4daf0);
  const colRock = new THREE.Color(0x6d747d);
  const colRedRock = new THREE.Color(0x8c422c);
  const colRoad = new THREE.Color(0xcfb78b);
  const colRoadEdge = new THREE.Color(0xa8926d);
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

    // Biome base surface blend
    const rV = lerp(colVillageGrass.r, colVillageMeadow.r, patch);
    const gV = lerp(colVillageGrass.g, colVillageMeadow.g, patch);
    const bV = lerp(colVillageGrass.b, colVillageMeadow.b, patch);

    const rF = lerp(colForestFloor.r, colForestMoss.r, patch);
    const gF = lerp(colForestFloor.g, colForestMoss.g, patch);
    const bF = lerp(colForestFloor.b, colForestMoss.b, patch);

    const strata = Math.sin(y * 0.85 + fine * 1.4) * 0.5 + 0.5;
    const rC = lerp(lerp(colCanyonDirt.r, colCanyonGold.r, patch), colCanyonStrata.r, strata * 0.42);
    const gC = lerp(lerp(colCanyonDirt.g, colCanyonGold.g, patch), colCanyonStrata.g, strata * 0.42);
    const bC = lerp(lerp(colCanyonDirt.b, colCanyonGold.b, patch), colCanyonStrata.b, strata * 0.42);

    const snowLine = smoothstep(23, 34, y + (patch - 0.5) * 6);
    const rP = lerp(colForestFloor.r * 1.05, lerp(colSnowShadow.r, colSnow.r, fine), snowLine);
    const gP = lerp(colForestFloor.g * 1.05, lerp(colSnowShadow.g, colSnow.g, fine), snowLine);
    const bP = lerp(colForestFloor.b * 1.1, lerp(colSnowShadow.b, colSnow.b, fine), snowLine);

    tmp.setRGB(
      rV * w.village + rF * w.forest + rC * w.canyon + rP * w.peaks,
      gV * w.village + gF * w.forest + gC * w.canyon + gP * w.peaks,
      bV * w.village + bF * w.forest + bC * w.canyon + bP * w.peaks,
    );

    // Coastal beaches and underwater bed tint
    const beachMask = 1 - smoothstep(0.6, 3.8, y);
    if (beachMask > 0.001) {
      const shoreCol = y < 0.25 ? colWetSand : colSand;
      tmp.lerp(shoreCol, beachMask * 0.92);
    }

    // Steep cliff rock exposure (reddish cliff in Cindersteppe, cool slate elsewhere)
    const rockMask = smoothstep(0.16, 0.36, slope);
    if (rockMask > 0.001) {
      rockTmp.copy(colRock).lerp(colRedRock, w.canyon);
      const strataTint = 0.88 + strata * 0.22;
      rockTmp.multiplyScalar(strataTint);
      tmp.lerp(rockTmp, rockMask * 0.9);
    }

    // Alpine snow cap on high peaks even on moderate slopes
    const highSnow = smoothstep(38, 52, y) * (1 - smoothstep(0.32, 0.55, slope));
    if (highSnow > 0.001) {
      tmp.lerp(colSnow, highSnow * 0.95);
    }

    // Sunroad cobblestone/earth ribbon clearly legible from overlooks and distance
    if (y > 1.35) {
      const rd = sampleRoadDistance(x, z);
      if (rd < 4.6) {
        const core = 1 - smoothstep(1.9, 3.3, rd);
        const shoulder = 1 - smoothstep(2.9, 4.6, rd);
        tmp.lerp(colRoadEdge, shoulder * 0.58);
        tmp.lerp(colRoad, core * 0.85);
      }
    }

    // Village cobblestone plaza tint
    const plazaDist = Math.hypot(x + 136, z - 118);
    if (plazaDist < 19) {
      const pm = 1 - smoothstep(11, 19, plazaDist);
      tmp.lerp(colRoad, pm * 0.72);
    }

    // Subtle micro luminance variation for painterly depth
    const microShade = 0.93 + fine * 0.14;
    colors[i * 3] = clamp(tmp.r * microShade, 0, 1);
    colors[i * 3 + 1] = clamp(tmp.g * microShade, 0, 1);
    colors[i * 3 + 2] = clamp(tmp.b * microShade, 0, 1);
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const detailMap = createDetailTexture();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailMap,
    roughness: 0.89,
    metalness: 0.03,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'SolmereTerrain';
  return mesh;
}
