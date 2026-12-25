// Painterly stylized biome flora: organic sculpted multi-cluster canopies with sunlit-top
// cool-shadow shading, rooted snow-laden alpine spruces, shader wind-swaying meadow grass seas,
// delicate wildflowers, canyon cacti, alpine quartz crystals, and drifting golden pollen motes.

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
  grad.addColorStop(0.0, 'rgba(255,252,232,0.95)');
  grad.addColorStop(0.35, 'rgba(255,232,165,0.52)');
  grad.addColorStop(0.75, 'rgba(255,220,140,0.12)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

// Organic puffy foliage cluster geometry (softly displaced sphere — zero hard plastic icosahedra!)
function createOrganicCanopyGeometry() {
  const geo = new THREE.SphereGeometry(1.0, 12, 9);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const lump =
      1.0 +
      Math.sin(x * 3.4 + z * 2.1) * 0.14 +
      Math.cos(y * 3.8 - x * 2.5) * 0.12 +
      Math.sin(z * 4.2 + y * 2.8) * 0.08;
    // Slight dome crown on top, softly tucked bottom
    const yShape = y > 0 ? y * 0.94 : y * 0.72;
    pos.setXYZ(i, x * lump, yShape * lump, z * lump);
  }
  geo.computeVertexNormals();
  return geo;
}

// Tapered wind-ready 7-blade meadow grass tuft geometry (vHeight stored in uv.y for shader sway)
function createWindGrassTuftGeometry() {
  const positions = [];
  const uvs = [];
  const normals = [];
  const blades = 7;
  for (let b = 0; b < blades; b += 1) {
    const a = (b / blades) * Math.PI * 2 + (b % 2) * 0.28;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const w = 0.11;
    const h = 0.42 + (b % 3) * 0.11;
    const midOut = 0.14 + (b % 2) * 0.06;
    const tipOut = 0.34 + (b % 3) * 0.08;
    const ox = ca * 0.12;
    const oz = sa * 0.12;

    const x0 = ox - sa * w;
    const z0 = oz + ca * w;
    const x1 = ox + sa * w;
    const z1 = oz - ca * w;
    const xm0 = ox + ca * midOut - sa * (w * 0.55);
    const zm0 = oz + sa * midOut + ca * (w * 0.55);
    const xm1 = ox + ca * midOut + sa * (w * 0.55);
    const zm1 = oz + sa * midOut - ca * (w * 0.55);
    const xt = ox + ca * tipOut;
    const zt = oz + sa * tipOut;

    // Lower quad (2 tris) + upper tip tri
    positions.push(
      x0, 0, z0, x1, 0, z1, xm1, h * 0.55, zm1,
      x0, 0, z0, xm1, h * 0.55, zm1, xm0, h * 0.55, zm0,
      xm0, h * 0.55, zm0, xm1, h * 0.55, zm1, xt, h, zt,
    );
    uvs.push(
      0, 0, 1, 0, 1, 0.55,
      0, 0, 1, 0.55, 0, 0.55,
      0, 0.55, 1, 0.55, 0.5, 1.0,
    );
    for (let k = 0; k < 9; k += 1) normals.push(0, 1, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

// Painterly stylized foliage shader: warm sunlit rim/top, cool atmospheric shadow underside!
function createStylizedFoliageMaterial(sunDirRef) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = sunDirRef;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocalNorm;\nvarying vec3 vWorldPosF;')
      .replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nvLocalNorm = normal;',
      )
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvWorldPosF = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSunDir;\nvarying vec3 vLocalNorm;\nvarying vec3 vWorldPosF;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float canopyUp = clamp(vLocalNorm.y * 0.5 + 0.5, 0.0, 1.0);
         float sunKiss = clamp(dot(normalize(vLocalNorm), normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
         vec3 coolShade = diffuseColor.rgb * vec3(0.56, 0.68, 0.86);
         vec3 warmCrown = diffuseColor.rgb * vec3(1.22, 1.18, 0.88);
         diffuseColor.rgb = mix(coolShade, warmCrown, smoothstep(0.18, 0.88, canopyUp * 0.65 + sunKiss * 0.35));`,
      );
  };
  return mat;
}

// Wind-animated instanced grass shader with golden sunlit tips & deep emerald roots
function createWindGrassMaterial(timeUniform) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uSunColor: { value: new THREE.Color(0xffe096) },
      uFogColor: { value: new THREE.Color(0xc2b8cf) },
      uFogDensity: { value: 0.00175 },
    },
    vertexShader: `
      uniform float uTime;
      varying float vH;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      void main() {
        vH = uv.y;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.42, 0.72, 0.28);
        #endif
        vec4 worldBase = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 pos = position;
        // Rolling wind wave across sunlit meadows
        float wave = sin(worldBase.x * 0.14 + worldBase.z * 0.11 + uTime * 2.4) * 0.22
                   + cos(worldBase.x * 0.28 - worldBase.z * 0.18 + uTime * 3.8) * 0.09;
        pos.x += wave * vH * vH;
        pos.z += wave * 0.55 * vH * vH;
        vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying float vH;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 rootCol = vColor * vec3(0.54, 0.66, 0.56);
        vec3 tipCol = mix(vColor * 1.24, uSunColor * 0.96, 0.28);
        vec3 col = mix(rootCol, tipCol, smoothstep(0.05, 0.95, vH));
        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.92, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 0.9));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

export function buildBiomeProps(scene, existingColliders, atmoRef = null) {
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

  function addPainterlyCanopy(x, y, z, trunkH, scale, topPalette, baseColor) {
    const offsets = [
      [0, 2.1, 0, 3.15, topPalette[0]],
      [-1.7, 1.0, 1.2, 2.5, topPalette[1]],
      [1.8, 1.15, 0.9, 2.6, topPalette[0]],
      [0.4, 0.8, -1.7, 2.45, baseColor],
      [-1.3, 0.55, -1.3, 2.25, baseColor],
      [0.2, 2.8, 0.35, 2.1, topPalette[1]],
    ];
    for (let c = 0; c < offsets.length; c += 1) {
      const [ox, oy, oz, rad, hex] = offsets[c];
      broadleafCrowns.push({
        x: x + ox * scale,
        y: y + trunkH + oy * scale,
        z: z + oz * scale,
        sx: rad * scale,
        sy: rad * 0.72 * scale,
        sz: rad * scale,
        color: hex,
      });
    }
  }

  // 1. Place ~1,450 painterly layered trees & canyon cacti across all 5 realms
  for (let i = 0; i < 2700; i += 1) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 26);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 26);
    const y = sampleTerrainHeight(x, z);
    if (y < 2.2 || y > 52) continue;
    if (sampleRoadDistance(x, z) < 6.6) continue;
    const ny = sampleTerrainNormal(x, z, 1.5).y;
    if (ny < 0.82) continue; // Prevents floating trees on steep mountain faces!
    if (nearProtectedPad(x, z, 3.2)) continue;

    const w = sampleBiomeWeights(x, z);
    const grove = fbm2D(x * 0.025 + 7.1, z * 0.025 - 3.9, 2);

    if (w.canyon > 0.48) {
      if (rng() > 0.34) continue;
      const h = 3.2 + rng() * 3.2;
      const rot = rng() * Math.PI * 2;
      cactusParts.push({ x, y: y + h * 0.42, z, sx: 0.46, sy: h, sz: 0.46, ry: rot, rz: 0, shade: 0.88 + rng() * 0.22 });
      const armH = h * 0.42;
      const armY = y + h * 0.5;
      cactusParts.push({ x: x + Math.cos(rot) * 0.7, y: armY + armH * 0.35, z: z - Math.sin(rot) * 0.7, sx: 0.32, sy: armH, sz: 0.32, ry: rot, rz: -0.25, shade: 0.94 });
      cactusParts.push({ x: x - Math.cos(rot) * 0.7, y: armY + armH * 0.22, z: z + Math.sin(rot) * 0.7, sx: 0.3, sy: armH * 0.85, sz: 0.3, ry: rot, rz: 0.28, shade: 0.9 });
      propColliders.push({ x, z, r: 0.9 });
      continue;
    }

    if (w.peaks > 0.45 && y > 20) {
      // Keep upper sheer snow-face sparse & natural (no plastic sticker pines on bare snow cliffs)
      if (y > 38 || ny < 0.86 || (grove < -0.1 && rng() > 0.32)) continue;
      const scale = 0.95 + rng() * 0.9;
      const trunkH = 4.0 * scale;
      // Root trunk deeply into ground so zero pines ever float on slopes
      snowTrunks.push({ x, y: y + trunkH * 0.3 - 0.8, z, sx: 0.55 * scale, sy: trunkH + 1.6, sz: 0.55 * scale });
      for (let t = 0; t < 4; t += 1) {
        const tierR = (3.5 - t * 0.72) * scale;
        const tierH = (3.6 - t * 0.45) * scale;
        const ty = y + trunkH * 0.48 + t * 2.0 * scale;
        snowGreenTiers.push({ x, y: ty, z, sx: tierR, sy: tierH, sz: tierR });
        snowCapTiers.push({ x, y: ty + tierH * 0.18, z, sx: tierR * 0.92, sy: tierH * 0.58, sz: tierR * 0.92 });
      }
      propColliders.push({ x, z, r: 1.0 * scale });
      continue;
    }

    if (w.forest > 0.42 || (w.peaks > 0.3 && y <= 20)) {
      if (grove < -0.35 && rng() > 0.4) continue;
      const scale = 0.95 + rng() * 1.1;
      if (rng() < 0.58) {
        const trunkH = 4.4 * scale;
        pineTrunks.push({ x, y: y + trunkH * 0.35 - 0.7, z, sx: 0.52 * scale, sy: trunkH + 1.4, sz: 0.52 * scale });
        for (let t = 0; t < 4; t += 1) {
          const tierR = (3.7 - t * 0.74) * scale;
          const tierH = (3.9 - t * 0.48) * scale;
          pineTiers.push({
            x, y: y + trunkH * 0.52 + t * 2.1 * scale, z,
            sx: tierR, sy: tierH, sz: tierR, lightShift: 0.82 + rng() * 0.34,
          });
        }
      } else {
        const trunkH = 4.5 * scale;
        broadleafTrunks.push({ x, y: y + trunkH * 0.38 - 0.6, z, sx: 0.62 * scale, sy: trunkH + 1.2, sz: 0.62 * scale, lean: (rng() - 0.5) * 0.14 });
        addPainterlyCanopy(x, y, z, trunkH, scale, [0x4ba850, 0x6ac458], 0x246638);
      }
      propColliders.push({ x, z, r: 1.05 * scale });
      continue;
    }

    if (grove < -0.15 && rng() > 0.35) continue;
    const scale = 0.85 + rng() * 0.88;
    const trunkH = 3.9 * scale;
    broadleafTrunks.push({ x, y: y + trunkH * 0.38 - 0.6, z, sx: 0.56 * scale, sy: trunkH + 1.2, sz: 0.56 * scale, lean: (rng() - 0.5) * 0.16 });
    if (rng() < 0.34) {
      addPainterlyCanopy(x, y, z, trunkH, scale, [0xf2b544, 0xe88e35], 0xa85522);
    } else {
      addPainterlyCanopy(x, y, z, trunkH, scale, [0x74c248, 0x5ba844], 0x32733a);
    }
    propColliders.push({ x, z, r: 0.95 * scale });
  }

  // 2. Sculpted natural boulders & layered canyon mesas rocks
  for (let i = 0; i < 680; i += 1) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 20);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 20);
    const y = sampleTerrainHeight(x, z);
    if (y < 0.6 || y > 56) continue;
    if (sampleRoadDistance(x, z) < 5.6 || nearProtectedPad(x, z, 2.5)) continue;
    if (sampleTerrainNormal(x, z, 1.6).y < 0.84) continue;

    const w = sampleBiomeWeights(x, z);
    const s = 1.1 + rng() * (w.canyon > 0.45 ? 3.2 : 2.1);
    const rockHex = w.canyon > 0.45 ? 0xb8522d : w.peaks > 0.45 && y > 26 ? 0x7e92a8 : 0x747f8a;
    rocks.push({
      x, y: y - s * 0.18, z,
      sx: s * (0.95 + rng() * 0.55), sy: s * (0.52 + rng() * 0.48), sz: s * (0.85 + rng() * 0.55),
      rx: rng() * Math.PI, ry: rng() * Math.PI, rz: rng() * Math.PI,
      color: rockHex, shade: 0.82 + rng() * 0.3,
    });
    if (s > 1.7) propColliders.push({ x, z, r: s * 0.78 });
  }

  // Grounded alpine framing spruces flanking Frostcrown Citadel terrace (clear of summit beacon sightline!)
  const alpineFraming = [
    [-8, -148], [26, -142], [32, -138], [40, -148], [45, -165],
    [-13, -162], [-19, -173], [46, -175], [34, -189], [-11, -184],
  ];
  for (const [sx, sz] of alpineFraming) {
    const sy = sampleTerrainHeight(sx, sz);
    if (sy < 22) continue;
    const scale = 1.08 + rng() * 0.48;
    const trunkH = 3.8 * scale;
    snowTrunks.push({ x: sx, y: sy + trunkH * 0.3 - 0.8, z: sz, sx: 0.55 * scale, sy: trunkH + 1.6, sz: 0.55 * scale });
    for (let t = 0; t < 4; t += 1) {
      const tierR = (3.4 - t * 0.7) * scale;
      const tierH = (3.5 - t * 0.44) * scale;
      const ty = sy + trunkH * 0.48 + t * 1.95 * scale;
      snowGreenTiers.push({ x: sx, y: ty, z: sz, sx: tierR, sy: tierH, sz: tierR });
      snowCapTiers.push({ x: sx, y: ty + tierH * 0.18, z: sz, sx: tierR * 0.92, sy: tierH * 0.58, sz: tierR * 0.92 });
    }
  }

  // 3. Dense wind-swaying grass meadows & natural wildflowers (7,200+ tufts!)
  for (let i = 0; i < 5600; i += 1) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 24);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 24);
    const y = sampleTerrainHeight(x, z);
    if (y < 1.8 || y > 58 || sampleRoadDistance(x, z) < 3.5) continue;

    const w = sampleBiomeWeights(x, z);
    if (w.peaks > 0.5 && y > 26) {
      if (rng() < 0.08 && crystals.length < 130) {
        const s = 0.8 + rng() * 1.4;
        crystals.push({ x, y: y + s * 0.65, z, sx: 0.45 * s, sy: 1.7 * s, sz: 0.45 * s, rx: (rng() - 0.5) * 0.4, ry: rng() * Math.PI, rz: (rng() - 0.5) * 0.4 });
      }
      continue;
    }
    if (w.canyon > 0.55) continue;

    const gHex = w.forest > 0.45 ? 0x388542 : (rng() < 0.35 ? 0x89ba45 : 0x5ca840);
    grassTufts.push({
      x, y: y - 0.04, z, s: 0.95 + rng() * 0.95, ry: rng() * Math.PI * 2,
      color: gHex, shade: 0.86 + rng() * 0.28,
    });
    if (rng() < 0.22 && flowers.length < 1100) {
      // Natural warm coastal & meadow wildflowers (buttercup, cream daisy, soft lavender, poppy)
      const fPalette = [0xf7dc6f, 0xfff8e6, 0xe87458, 0xb8a6f2];
      flowers.push({
        x: x + (rng() - 0.5) * 0.9, y: y + 0.32, z: z + (rng() - 0.5) * 0.9,
        s: 0.14 + rng() * 0.09, color: fPalette[Math.floor(rng() * fPalette.length)],
      });
    }
  }

  // Lush rolling wind-grass sea carpeting the Hearthwind Overlook cliff & coastal slopes!
  for (let i = 0; i < 1850; i += 1) {
    const x = -182 + rng() * 92;
    const z = 96 + rng() * 102;
    const y = sampleTerrainHeight(x, z);
    if (y < 2.2 || sampleRoadDistance(x, z) < 3.1) continue;
    if (Math.hypot(x + 136, z - 118) < 17.0) continue;
    grassTufts.push({
      x, y: y - 0.04, z, s: 0.92 + rng() * 0.85, ry: rng() * Math.PI * 2,
      color: i % 3 === 0 ? 0x94bf47 : i % 3 === 1 ? 0x6ab344 : 0x52993e,
      shade: 0.88 + rng() * 0.24,
    });
    if (rng() < 0.3) {
      const fPalette = [0xf7dc6f, 0xfff8e6, 0xe87458, 0xc0b0f0];
      flowers.push({
        x: x + (rng() - 0.5) * 0.8, y: y + 0.3, z: z + (rng() - 0.5) * 0.8,
        s: 0.12 + rng() * 0.08, color: fPalette[i % fPalette.length],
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

  const sunDirUniform = { value: atmoRef ? atmoRef.getSunDir().clone() : new THREE.Vector3(0.5, 0.35, -0.7).normalize() };
  const timeUniform = { value: 0 };

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x593a24, roughness: 0.94 });
  const leafMat = createStylizedFoliageMaterial(sunDirUniform);
  const pineMat = createStylizedFoliageMaterial(sunDirUniform);
  const snowPineMat = createStylizedFoliageMaterial(sunDirUniform);
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf4faff, roughness: 0.72 });
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x458c48, roughness: 0.86 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true });
  const grassMat = createWindGrassMaterial(timeUniform);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, emissive: 0x241c0a, emissiveIntensity: 0.18 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x94ecff, emissive: 0x3596cc, emissiveIntensity: 0.78, roughness: 0.18, metalness: 0.25,
  });

  const cylGeo = new THREE.CylinderGeometry(0.56, 1.08, 1.0, 7);
  const coneGeo = new THREE.ConeGeometry(1.0, 1.0, 8);
  const crownGeo = createOrganicCanopyGeometry();
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const crystalGeo = new THREE.OctahedronGeometry(1.0, 0);
  const tuftGeo = createWindGrassTuftGeometry();
  const flowerGeo = new THREE.CylinderGeometry(1.0, 0.3, 0.45, 5);

  createInstanced(cylGeo, barkMat, [...broadleafTrunks, ...pineTrunks, ...snowTrunks], (t, i, m) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(t.lean || 0, i * 0.7, (t.lean || 0) * 0.6);
    dummy.scale.set(t.sx, t.sy, t.sz);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  }, true, true);

  createInstanced(crownGeo, leafMat, broadleafCrowns, (c, i, m) => {
    dummy.position.set(c.x, c.y, c.z);
    dummy.rotation.set((i % 5) * 0.18, i * 1.1, 0);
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
    colorTmp.setHex(0x2a7040).multiplyScalar(t.lightShift);
    m.setColorAt(i, colorTmp);
  }, true, true);

  createInstanced(coneGeo, snowPineMat, snowGreenTiers, (t, i, m) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, i * 0.4, 0);
    dummy.scale.set(t.sx, t.sy, t.sz);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(0x23594a);
    m.setColorAt(i, colorTmp);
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
    dummy.scale.set(g.s * 1.12, g.s * 0.96, g.s * 1.12);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(g.color).multiplyScalar(g.shade);
    m.setColorAt(i, colorTmp);
  }, false, false);

  createInstanced(flowerGeo, flowerMat, flowers, (f, i, m) => {
    dummy.position.set(f.x, f.y, f.z);
    dummy.rotation.set(0, i, 0);
    dummy.scale.set(f.s, f.s, f.s);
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

  // 4. Living golden pollen, fireflies, and alpine snowdrift motes drifting gently in the breeze
  const moteCount = 140;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i += 1) {
    motePos[i * 3] = (rng() - 0.5) * 68;
    motePos[i * 3 + 1] = 0.8 + rng() * 9.5;
    motePos[i * 3 + 2] = (rng() - 0.5) * 68;
    motePhase[i] = rng() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffe99c,
    map: createSoftGlowSpriteTexture(),
    size: 0.34,
    transparent: true,
    opacity: 0.58,
    alphaTest: 0.02,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  root.add(motePoints);

  function update(dt, elapsed, focusPos, biomeId) {
    timeUniform.value = elapsed;
    if (atmoRef) {
      sunDirUniform.value.copy(atmoRef.getSunDir());
      if (scene.fog) {
        grassMat.uniforms.uFogColor.value.copy(scene.fog.color);
        grassMat.uniforms.uFogDensity.value = scene.fog.density;
      }
    }

    if (biomeId === 'peaks') {
      moteMat.color.setHex(0xedf8ff);
      moteMat.size = 0.38;
      moteMat.opacity = 0.65;
    } else if (biomeId === 'forest') {
      moteMat.color.setHex(0x88ffb8);
      moteMat.size = 0.36;
      moteMat.opacity = 0.64;
    } else if (biomeId === 'canyon') {
      moteMat.color.setHex(0xffc978);
      moteMat.size = 0.28;
      moteMat.opacity = 0.42;
    } else {
      moteMat.color.setHex(0xffea94);
      moteMat.size = 0.32;
      moteMat.opacity = 0.55;
    }

    motePoints.position.set(focusPos.x, Math.max(0, focusPos.y - 1.2), focusPos.z);
    const arr = moteGeo.attributes.position.array;
    const fallRate = biomeId === 'peaks' ? -2.2 : 0.28;
    for (let i = 0; i < moteCount; i += 1) {
      const ph = motePhase[i];
      arr[i * 3] += Math.sin(elapsed * 0.8 + ph) * 1.05 * dt;
      arr[i * 3 + 1] += (fallRate + Math.cos(elapsed * 1.3 + ph) * 0.35) * dt;
      arr[i * 3 + 2] += Math.cos(elapsed * 0.7 + ph) * 1.05 * dt;
      if (arr[i * 3 + 1] < 0.4) arr[i * 3 + 1] = 10.2;
      if (arr[i * 3 + 1] > 10.8) arr[i * 3 + 1] = 0.8;
    }
    moteGeo.attributes.position.needsUpdate = true;
  }

  return {
    root,
    colliders: propColliders,
    update,
  };
}
