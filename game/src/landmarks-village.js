// Hand-crafted procedural landmarks, Hearthwind Village architecture, stone viaducts,
// Waystone shrines, signposts, and road lanterns across all five realms.

import * as THREE from 'three';
import { BRIDGES, ROAD_NETWORK, WAYSTONES } from './config.js';
import { lerp, smoothstep } from './noise-math.js';
import { sampleTerrainHeight } from './world-terrain.js';

function createTimberWallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#efe5cf';
  ctx.fillRect(0, 0, 128, 128);
  // Subtle plaster grain
  for (let i = 0; i < 400; i += 1) {
    ctx.fillStyle = i % 2 ? 'rgba(180,162,130,0.14)' : 'rgba(255,250,240,0.2)';
    ctx.fillRect((i * 37) % 128, (i * 53) % 128, 4, 3);
  }
  // Half-timbered wooden framing
  ctx.fillStyle = '#5c3c28';
  ctx.fillRect(0, 0, 128, 10);
  ctx.fillRect(0, 116, 128, 12);
  ctx.fillRect(0, 58, 128, 8);
  ctx.fillRect(0, 0, 10, 128);
  ctx.fillRect(118, 0, 10, 128);
  ctx.fillRect(60, 0, 8, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoofTileTexture(baseHex, shadeHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = shadeHex;
    ctx.fillRect(0, y + 12, 128, 4);
    const offset = ((y / 16) % 2) * 10;
    for (let x = -10; x < 138; x += 20) {
      ctx.strokeStyle = 'rgba(40,16,10,0.26)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + offset, y, 20, 16);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStoneTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9aa0a8';
  ctx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 8; row += 1) {
    const y = row * 16;
    const shift = (row % 2) * 16;
    for (let col = -1; col < 5; col += 1) {
      const x = col * 32 + shift;
      const shade = 138 + ((row * 19 + col * 31) & 31);
      ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
      ctx.fillRect(x + 2, y + 2, 28, 13);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftBeamMaterial(hexColor, baseOpacity = 0.26) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: baseOpacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        // Smooth radial edge fade + longitudinal tip & base fade (zero hard cap edges)
        float edgeFade = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.35);
        float alongFade = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 1.85);
        float alpha = edgeFade * alongFade * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function buildLandmarksAndVillage(scene) {
  const root = new THREE.Group();
  root.name = 'SolmereLandmarks';
  scene.add(root);

  const colliders = [];
  const animated = {
    windmillBlades: null,
    lighthouseBeam: null,
    astrolabeRings: [],
    obeliskRings: [],
    shrines: [],
    lanternMaterials: [],
    pointLights: [],
    fireFlames: [],
    boats: [],
    flags: [],
  };

  // Shared handcrafted materials
  const plasterTex = createTimberWallTexture();
  const roofRedTex = createRoofTileTexture('#bd4b34', '#8e3222');
  const roofBlueTex = createRoofTileTexture('#336087', '#234461');
  const stoneTex = createStoneTexture();

  const matPlaster = new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.85 });
  const matStone = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 });
  const matMarble = new THREE.MeshStandardMaterial({ color: 0xebe8e0, roughness: 0.65, metalness: 0.05 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x6b462b, roughness: 0.88 });
  const matDarkWood = new THREE.MeshStandardMaterial({ color: 0x472d1c, roughness: 0.9 });
  const matRoofRed = new THREE.MeshStandardMaterial({ map: roofRedTex, roughness: 0.78 });
  const matRoofBlue = new THREE.MeshStandardMaterial({ map: roofBlueTex, roughness: 0.78 });
  const matGold = new THREE.MeshStandardMaterial({
    color: 0xf0be4a,
    roughness: 0.32,
    metalness: 0.78,
    emissive: 0x3b2606,
    emissiveIntensity: 0.3,
  });
  const matRedRock = new THREE.MeshStandardMaterial({ color: 0xb05333, roughness: 0.92 });
  const matSailCloth = new THREE.MeshStandardMaterial({ color: 0xf7eed8, roughness: 0.75, side: THREE.DoubleSide });
  const matBanner = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.7, side: THREE.DoubleSide });
  const matGlowWindow = new THREE.MeshStandardMaterial({
    color: 0x3a5470,
    emissive: 0xffb84d,
    emissiveIntensity: 0.08,
    roughness: 0.22,
    metalness: 0.35,
  });

  const matLantern = new THREE.MeshStandardMaterial({
    color: 0xfff0b8,
    emissive: 0xffb340,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  animated.lanternMaterials.push(matLantern);

  function addBox(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // ---------------------------------------------------------------------------
  // 1. HEARTHWIND VILLAGE (SW Coast & Harbor)
  // ---------------------------------------------------------------------------
  function buildCottage(x, z, rotY, width, depth, height, roofMat) {
    const g = new THREE.Group();
    const y = sampleTerrainHeight(x, z);
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    // Stone foundation embedded slightly into ground
    addBox(g, width + 0.6, 1.4, depth + 0.6, matStone, 0, 0.2, 0);
    // Main half-timber body
    addBox(g, width, height, depth, matPlaster, 0, 0.9 + height * 0.5, 0);

    // Pitched roof (2 angled roof slopes + gable triangles via prism)
    const roofH = height * 0.68;
    const slopeLen = Math.hypot(width * 0.5 + 0.7, roofH);
    const slopeAngle = Math.atan2(roofH, width * 0.5 + 0.7);
    addBox(g, slopeLen, 0.38, depth + 1.2, roofMat, -(width * 0.25 + 0.2), 0.9 + height + roofH * 0.45, 0, 0, 0, slopeAngle);
    addBox(g, slopeLen, 0.38, depth + 1.2, roofMat, width * 0.25 + 0.2, 0.9 + height + roofH * 0.45, 0, 0, 0, -slopeAngle);

    // Gable wall fill
    const gableGeo = new THREE.CylinderGeometry(0.1, width * 0.5, roofH, 3);
    gableGeo.rotateY(Math.PI / 6);
    const frontGable = new THREE.Mesh(new THREE.ConeGeometry(width * 0.58, roofH, 4), matPlaster);
    frontGable.position.set(0, 0.9 + height + roofH * 0.42, 0);
    frontGable.rotation.y = Math.PI / 4;
    frontGable.scale.set(1.0, 0.95, (depth * 0.96) / (width * 0.82));
    frontGable.castShadow = true;
    frontGable.receiveShadow = true;
    g.add(frontGable);

    // Stone chimney
    addBox(g, 1.1, roofH + 2.0, 1.1, matStone, width * 0.28, 0.9 + height + roofH * 0.65, -depth * 0.2);

    // Wooden door + porch canopy
    addBox(g, 1.5, 2.5, 0.3, matDarkWood, 0, 2.15, depth * 0.5 + 0.08);
    addBox(g, 2.4, 0.25, 1.4, matWood, 0, 3.65, depth * 0.5 + 0.65, 0.2, 0, 0);

    // Warm glowing windows on front and sides
    addBox(g, 1.2, 1.2, 0.16, matGlowWindow, -width * 0.28, 2.6, depth * 0.5 + 0.06, 0, 0, 0, false);
    addBox(g, 1.2, 1.2, 0.16, matGlowWindow, width * 0.28, 2.6, depth * 0.5 + 0.06, 0, 0, 0, false);
    addBox(g, 0.16, 1.2, 1.2, matGlowWindow, width * 0.5 + 0.06, 2.6, 0, 0, 0, 0, false);
    addBox(g, 0.16, 1.2, 1.2, matGlowWindow, -width * 0.5 - 0.06, 2.6, 0, 0, 0, 0, false);

    // Hanging porch lantern
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), matLantern);
    lantern.position.set(1.0, 3.25, depth * 0.5 + 0.95);
    g.add(lantern);

    root.add(g);
    colliders.push({ x, z, r: Math.max(width, depth) * 0.56 });
  }

  // Six distinct cottages framing Hearthwind Square
  buildCottage(-148, 126, 0.65, 7.6, 6.2, 4.4, matRoofRed);
  buildCottage(-138, 134, 0.1, 8.8, 6.6, 4.9, matRoofBlue);
  buildCottage(-120, 132, -0.55, 7.4, 5.8, 4.2, matRoofRed);
  buildCottage(-114, 118, -1.35, 7.0, 5.8, 4.1, matRoofRed);
  buildCottage(-154, 114, 1.4, 6.8, 5.6, 4.0, matRoofBlue);
  buildCottage(-100, 102, -0.7, 6.6, 5.2, 3.8, matRoofRed);

  // Hearthwind Windmill Landmark (-151, 104)
  {
    const wx = -151;
    const wz = 104;
    const wy = sampleTerrainHeight(wx, wz);
    const mill = new THREE.Group();
    mill.position.set(wx, wy, wz);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, 16.5, 12), matPlaster);
    tower.position.y = 8.0;
    tower.castShadow = true;
    tower.receiveShadow = true;
    mill.add(tower);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.8, 3.6, 12), matStone);
    base.position.y = 1.4;
    base.castShadow = true;
    base.receiveShadow = true;
    mill.add(base);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.9, 5.2, 12), matRoofRed);
    cap.position.y = 18.6;
    cap.castShadow = true;
    mill.add(cap);

    // Timber walkway ring
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.9, 0.5, 12), matWood);
    deck.position.y = 6.2;
    mill.add(deck);

    // Rotating 4-sail windmill rotor facing southeast toward the square & overlook
    const hub = new THREE.Group();
    hub.position.set(2.3, 14.6, 2.3);
    hub.rotation.y = Math.PI * 0.25;
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.2, 8), matDarkWood);
    axle.rotation.x = Math.PI / 2;
    hub.add(axle);

    for (let i = 0; i < 4; i += 1) {
      const armGroup = new THREE.Group();
      armGroup.rotation.z = (i * Math.PI) / 2;
      addBox(armGroup, 0.34, 10.6, 0.34, matDarkWood, 0, 5.3, 0.55);
      const sail = addBox(armGroup, 2.35, 8.2, 0.08, matSailCloth, 1.25, 6.0, 0.62, 0, 0.14, 0);
      sail.castShadow = true;
      hub.add(armGroup);
    }
    mill.add(hub);
    animated.windmillBlades = hub;

    root.add(mill);
    colliders.push({ x: wx, z: wz, r: 5.8 });
  }

  // Village Square Campfire, Market Stalls, Stone Well & Welcome Arch
  {
    const fx = -135;
    const fz = 119;
    const fy = sampleTerrainHeight(fx, fz);
    const fireGroup = new THREE.Group();
    fireGroup.position.set(fx, fy, fz);

    // Stone fire ring
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), matStone);
      st.position.set(Math.cos(a) * 1.45, 0.25, Math.sin(a) * 1.45);
      fireGroup.add(st);
    }
    // Crossed logs
    addBox(fireGroup, 1.8, 0.28, 0.3, matDarkWood, 0, 0.25, 0, 0, 0.4, 0.18);
    addBox(fireGroup, 1.8, 0.28, 0.3, matDarkWood, 0, 0.25, 0, 0, -0.7, -0.15);

    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa630 });
    const flame1 = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.7, 6), flameMat);
    flame1.position.y = 0.9;
    fireGroup.add(flame1);
    const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.25, 6), new THREE.MeshBasicMaterial({ color: 0xfff099 }));
    flame2.position.set(0.15, 0.78, -0.1);
    fireGroup.add(flame2);
    animated.fireFlames.push(flame1, flame2);

    const fireLight = new THREE.PointLight(0xff9b38, 18, 28, 1.6);
    fireLight.position.set(0, 2.4, 0);
    fireGroup.add(fireLight);
    animated.pointLights.push({ light: fireLight, base: 18, nightBoost: 16 });
    root.add(fireGroup);

    // Market stalls with colorful awnings
    const stallConfigs = [
      { x: -144, z: 118, ry: 1.25, color: 0xd94c38 },
      { x: -127, z: 122, ry: -0.95, color: 0x2c7ea3 },
    ];
    for (const sc of stallConfigs) {
      const sg = new THREE.Group();
      sg.position.set(sc.x, sampleTerrainHeight(sc.x, sc.z), sc.z);
      sg.rotation.y = sc.ry;
      addBox(sg, 3.8, 1.0, 1.6, matWood, 0, 0.5, 0);
      addBox(sg, 0.2, 2.8, 0.2, matDarkWood, -1.75, 1.4, -0.65);
      addBox(sg, 0.2, 2.8, 0.2, matDarkWood, 1.75, 1.4, -0.65);
      addBox(sg, 0.2, 2.4, 0.2, matDarkWood, -1.75, 1.2, 0.65);
      addBox(sg, 0.2, 2.4, 0.2, matDarkWood, 1.75, 1.2, 0.65);
      const awningMat = new THREE.MeshStandardMaterial({ color: sc.color, roughness: 0.75 });
      addBox(sg, 4.2, 0.16, 2.3, awningMat, 0, 2.65, 0.05, 0.22, 0, 0);
      // Crates & goods
      addBox(sg, 0.85, 0.7, 0.85, matWood, -1.0, 1.35, 0);
      addBox(sg, 0.75, 0.6, 0.75, new THREE.MeshStandardMaterial({ color: 0xe6a132, roughness: 0.8 }), 0.7, 1.3, 0);
      root.add(sg);
      colliders.push({ x: sc.x, z: sc.z, r: 2.1 });
    }

    // Wooden Harbor Pier & Two Bobbing Sailboats at (-84, 96)
    const pier = new THREE.Group();
    pier.position.set(-84, 1.35, 96);
    pier.rotation.y = -0.68;
    addBox(pier, 4.4, 0.35, 18, matWood, 0, 0, 6);
    for (let p = 0; p < 5; p += 1) {
      addBox(pier, 0.42, 4.2, 0.42, matDarkWood, -1.9, -1.6, -1 + p * 3.8);
      addBox(pier, 0.42, 4.2, 0.42, matDarkWood, 1.9, -1.6, -1 + p * 3.8);
    }
    const pierLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), matLantern);
    pierLantern.position.set(1.9, 2.2, 14.2);
    pier.add(pierLantern);
    addBox(pier, 0.22, 2.2, 0.22, matDarkWood, 1.9, 1.1, 14.2);
    root.add(pier);

    // Moored boats gently bobbing on Mirrormere edge
    const boatSpots = [
      { x: -72, z: 91, ry: 0.5 },
      { x: -64, z: 101, ry: -0.9 },
    ];
    for (const bs of boatSpots) {
      const boat = new THREE.Group();
      boat.position.set(bs.x, 0.15, bs.z);
      boat.rotation.y = bs.ry;
      addBox(boat, 2.1, 0.75, 5.2, matWood, 0, 0.2, 0);
      addBox(boat, 0.18, 4.6, 0.18, matDarkWood, 0, 2.5, 0.2);
      const bSail = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.6, 3), matSailCloth);
      bSail.position.set(0.55, 2.8, 0.1);
      bSail.scale.set(0.25, 1.0, 0.85);
      boat.add(bSail);
      root.add(boat);
      animated.boats.push({ group: boat, phase: bs.x * 0.1 });
    }
  }

  // ---------------------------------------------------------------------------
  // 2. THREE ARCHED STONE VIADUCTS ACROSS MIRRORMERE
  // ---------------------------------------------------------------------------
  for (const bridge of BRIDGES) {
    const dx = bridge.end.x - bridge.start.x;
    const dz = bridge.end.z - bridge.start.z;
    const length = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const bg = new THREE.Group();
    bg.position.set(bridge.start.x, 0, bridge.start.z);
    bg.rotation.y = angle;

    const segs = 18;
    const segLen = length / segs;
    const startH = sampleTerrainHeight(bridge.start.x, bridge.start.z);
    const endH = sampleTerrainHeight(bridge.end.x, bridge.end.z);

    function deckElevation(t) {
      const archLift = Math.sin(t * Math.PI) * 2.1;
      const baseDeck = bridge.deckY + archLift;
      const endBlend = t < 0.14
        ? smoothstep(0.0, 0.14, t)
        : t > 0.86
          ? 1 - smoothstep(0.86, 1.0, t)
          : 1;
      return lerp(t < 0.5 ? startH : endH, baseDeck, endBlend);
    }

    for (let s = 0; s < segs; s += 1) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const tm = (t0 + t1) * 0.5;
      const y0 = deckElevation(t0);
      const y1 = deckElevation(t1);
      const ym = (y0 + y1) * 0.5;
      const slope = Math.atan2(y1 - y0, segLen);
      const zPos = tm * length;

      // Stone deck slab + side parapets
      addBox(bg, bridge.width, 0.9, segLen + 0.35, matStone, 0, ym - 0.42, zPos, -slope, 0, 0);
      addBox(bg, 0.45, 0.95, segLen + 0.25, matMarble, -bridge.width * 0.46, ym + 0.42, zPos, -slope, 0, 0);
      addBox(bg, 0.45, 0.95, segLen + 0.25, matMarble, bridge.width * 0.46, ym + 0.42, zPos, -slope, 0, 0);
    }

    // Sturdy stone piers planted into lakebed + glowing lantern pillars
    for (let p = 1; p < bridge.arches; p += 1) {
      const t = p / bridge.arches;
      const zPos = t * length;
      const ym = deckElevation(t);
      const pierH = ym + 9.5;
      addBox(bg, bridge.width + 0.7, pierH, 2.3, matStone, 0, ym - pierH * 0.5 - 0.5, zPos);

      // Decorative bridge lanterns on both sides
      for (const side of [-1, 1]) {
        const lx = side * (bridge.width * 0.47);
        addBox(bg, 0.42, 2.3, 0.42, matDarkWood, lx, ym + 1.5, zPos);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), matLantern);
        orb.position.set(lx, ym + 2.85, zPos);
        bg.add(orb);
      }
    }
    root.add(bg);
  }

  // ---------------------------------------------------------------------------
  // 3. LUMEN SPIRE LIGHTHOUSE (Mirrormere Central Island at 10, 10)
  // ---------------------------------------------------------------------------
  {
    const lx = 10;
    const lz = 10;
    const ly = sampleTerrainHeight(lx, lz);
    const tower = new THREE.Group();
    tower.position.set(lx, ly, lz);

    // Octagonal masonry base
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 8.2, 5.5, 8), matStone);
    plinth.position.y = 2.2;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    tower.add(plinth);

    // Alternating crisp marble & azure bands rising 38 units
    const bandColors = [0xf2efe6, 0x2b72a8, 0xf2efe6, 0x2b72a8, 0xf2efe6];
    for (let i = 0; i < bandColors.length; i += 1) {
      const rBot = 5.4 - i * 0.46;
      const rTop = 5.4 - (i + 1) * 0.46;
      const segMat = new THREE.MeshStandardMaterial({ color: bandColors[i], roughness: 0.65 });
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 6.2, 12), segMat);
      seg.position.y = 7.8 + i * 6.1;
      seg.castShadow = true;
      seg.receiveShadow = true;
      tower.add(seg);
    }

    // Observation gallery & lantern chamber
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 3.4, 1.3, 12), matGold);
    gallery.position.y = 35.8;
    tower.add(gallery);

    const glassCore = new THREE.Mesh(
      new THREE.CylinderGeometry(2.5, 2.5, 4.4, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff4bd }),
    );
    glassCore.position.y = 38.6;
    tower.add(glassCore);

    const dome = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5.6, 12), matRoofBlue);
    dome.position.y = 43.4;
    dome.castShadow = true;
    tower.add(dome);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), matGold);
    finial.position.y = 46.8;
    tower.add(finial);

    // Sweeping soft-fading translucent light beams (zero hard cone end-caps)
    const beamRig = new THREE.Group();
    beamRig.position.y = 38.6;
    const beamMat = createSoftBeamMaterial(0xffe99c, 0.28);
    // Open cylinder tapering from lantern core (r=0.9) outward (r=6.8) with smooth UV fade
    const beamGeo = new THREE.CylinderGeometry(6.8, 0.9, 48, 16, 1, true);
    beamGeo.translate(0, 24, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamA = new THREE.Mesh(beamGeo, beamMat);
    const beamB = new THREE.Mesh(beamGeo, beamMat);
    beamB.rotation.y = Math.PI;
    beamRig.add(beamA, beamB);
    tower.add(beamRig);
    animated.lighthouseBeam = beamRig;

    const beaconLight = new THREE.PointLight(0xffe999, 32, 95, 1.4);
    beaconLight.position.y = 39;
    tower.add(beaconLight);
    animated.pointLights.push({ light: beaconLight, base: 30, nightBoost: 30 });

    root.add(tower);
    colliders.push({ x: lx, z: lz, r: 8.2 });
  }

  // ---------------------------------------------------------------------------
  // 4. ELDER CANOPY GREAT TREE (Verdant Weald at -156, -114)
  // ---------------------------------------------------------------------------
  {
    const ex = -156;
    const ez = -114;
    const ey = sampleTerrainHeight(ex, ez);
    const sanctuary = new THREE.Group();
    sanctuary.position.set(ex, ey, ez);

    const barkMat = new THREE.MeshStandardMaterial({ color: 0x4f3926, roughness: 0.94 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2a7a42, roughness: 0.82 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x47a85c, roughness: 0.8 });
    const glowVineMat = new THREE.MeshBasicMaterial({ color: 0x7effb5, transparent: true, opacity: 0.8 });

    // Twisting massive trunk + buttress roots
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 6.2, 24, 10), barkMat);
    trunk.position.y = 11.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    sanctuary.add(trunk);

    for (let r = 0; r < 6; r += 1) {
      const a = (r / 6) * Math.PI * 2;
      const rootMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 2.2, 9.5, 7), barkMat);
      rootMesh.position.set(Math.cos(a) * 5.2, 2.6, Math.sin(a) * 5.2);
      rootMesh.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      rootMesh.castShadow = true;
      sanctuary.add(rootMesh);
    }

    // Lush tiered multi-cluster emerald canopy
    const clusters = [
      [0, 25, 0, 12.5, 7.2, leafMat1],
      [-8, 22, 5, 8.8, 5.4, leafMat2],
      [8.5, 21, 4, 9.0, 5.6, leafMat1],
      [2, 23, -8.5, 9.4, 5.8, leafMat2],
      [-7, 21, -7, 8.2, 5.2, leafMat1],
      [0, 30.5, 0, 8.6, 5.2, leafMat2],
    ];
    for (const [cx, cy, cz, rx, ry, mat] of clusters) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), mat);
      puff.position.set(cx, cy, cz);
      puff.scale.set(rx, ry, rx);
      puff.castShadow = true;
      puff.receiveShadow = true;
      sanctuary.add(puff);
    }

    // Hanging luminous bioluminescent vines beneath the boughs
    for (let v = 0; v < 14; v += 1) {
      const a = (v / 14) * Math.PI * 2 + 0.2;
      const dist = 6.5 + (v % 3) * 2.8;
      const len = 6.5 + (v % 4) * 2.1;
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.05, len, 5), glowVineMat);
      vine.position.set(Math.cos(a) * dist, 19.5 - len * 0.5, Math.sin(a) * dist);
      sanctuary.add(vine);
    }

    // Stone altar ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.65, 8, 24), matStone);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.45;
    sanctuary.add(ring);

    root.add(sanctuary);
    colliders.push({ x: ex, z: ez, r: 7.4 });
  }

  // ---------------------------------------------------------------------------
  // 5. CINDERSTEPPE RUINS: SOLAR OBELISK & RED ROCK ARCHWAY
  // ---------------------------------------------------------------------------
  {
    const ox = 162;
    const oz = 80;
    const oy = sampleTerrainHeight(ox, oz);
    const obGroup = new THREE.Group();
    obGroup.position.set(ox, oy, oz);

    // Stepped sandstone pedestal
    addBox(obGroup, 13.5, 2.2, 13.5, matRedRock, 0, 0.9, 0);
    addBox(obGroup, 9.8, 2.0, 9.8, matRedRock, 0, 2.8, 0);

    // Towering obelisk shaft + gilded pyramidion cap
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 4.1, 34, 4), matRedRock);
    shaft.position.y = 20.5;
    shaft.rotation.y = Math.PI / 4;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    obGroup.add(shaft);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(2.1, 5.4, 4), matGold);
    tip.position.y = 40.2;
    tip.rotation.y = Math.PI / 4;
    tip.castShadow = true;
    obGroup.add(tip);

    // Glowing solar glyph strips on all four faces
    const glyphMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    for (let s = 0; s < 4; s += 1) {
      const a = (s * Math.PI) / 2;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 24, 0.16), glyphMat);
      strip.position.set(Math.sin(a) * 2.45, 20.5, Math.cos(a) * 2.45);
      strip.rotation.y = a;
      obGroup.add(strip);
    }

    // Two orbiting bronze/gold solar rings around upper obelisk
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.36, 10, 32), matGold);
    ring1.position.y = 31;
    ring1.rotation.x = 0.65;
    obGroup.add(ring1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.28, 10, 36), matGold);
    ring2.position.y = 29;
    ring2.rotation.set(-0.55, 0.4, 0.3);
    obGroup.add(ring2);
    animated.obeliskRings.push(ring1, ring2);

    // Ruined colonnade pillars circling the plaza
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.35;
      const dist = 16.5;
      const px = Math.cos(a) * dist;
      const pz = Math.sin(a) * dist;
      const colH = 6.5 + (i % 3) * 3.4;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, colH, 8), matRedRock);
      pillar.position.set(px, colH * 0.5, pz);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      obGroup.add(pillar);
    }

    root.add(obGroup);
    colliders.push({ x: ox, z: oz, r: 7.5 });

    // Natural Red-Rock Archway firmly rooted deep into sandstone ground (zero floating gaps)
    const ax = 124;
    const az = 62;
    const ay = sampleTerrainHeight(ax, az);
    const archGroup = new THREE.Group();
    archGroup.position.set(ax, ay - 3.6, az);
    archGroup.rotation.y = -0.6;
    const archMesh = new THREE.Mesh(new THREE.TorusGeometry(13.8, 3.1, 10, 24, Math.PI * 1.18), matRedRock);
    archMesh.rotation.z = -0.09 * Math.PI;
    archMesh.scale.set(1.0, 1.24, 0.92);
    archMesh.position.y = 2.4;
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    archGroup.add(archMesh);
    // Anchored red-rock buttress piers sinking deep below terrain slope
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.2, 11.5, 8), matRedRock);
      pier.position.set(side * 13.4, -1.2, 0);
      pier.castShadow = true;
      pier.receiveShadow = true;
      archGroup.add(pier);
    }
    root.add(archGroup);
  }

  // ---------------------------------------------------------------------------
  // 6. FROSTCROWN ASTROLABE CITADEL (Northern Summit Crown at 18, -182)
  // ---------------------------------------------------------------------------
  {
    const cx = 18;
    const cz = -182;
    const cy = sampleTerrainHeight(cx, cz);
    const citadel = new THREE.Group();
    citadel.position.set(cx, cy, cz);

    // Tiered white marble sanctuary plinth
    for (let t = 0; t < 3; t += 1) {
      const tier = new THREE.Mesh(new THREE.CylinderGeometry(20 - t * 3.2, 21.5 - t * 3.2, 1.8, 24), matMarble);
      tier.position.y = 0.6 + t * 1.65;
      tier.receiveShadow = true;
      tier.castShadow = true;
      citadel.add(tier);
    }

    // 12 classical white columns with sculpted plinths, capitals & golden ring architrave
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const px = Math.cos(a) * 14.2;
      const pz = Math.sin(a) * 14.2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.0, 13.2, 12), matMarble);
      col.position.set(px, 10.6, pz);
      col.castShadow = true;
      col.receiveShadow = true;
      citadel.add(col);
      // Column base plinth & Ionic-style capital cap
      addBox(citadel, 2.35, 1.15, 2.35, matMarble, px, 4.35, pz);
      addBox(citadel, 2.25, 0.85, 2.25, matGold, px, 17.15, pz);
      // Warm torch brazier on alternating pillars
      if (i % 2 === 0) {
        const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), matLantern);
        brazier.position.set(px, 18.2, pz);
        citadel.add(brazier);
      }
    }
    const cornice = new THREE.Mesh(new THREE.TorusGeometry(14.2, 1.05, 12, 40), matGold);
    cornice.rotation.x = Math.PI / 2;
    cornice.position.y = 17.5;
    cornice.castShadow = true;
    citadel.add(cornice);

    // Monumental 3-axis rotating golden Astrolabe above the summit (smooth high-seg sun core + halo)
    const astrolabeHub = new THREE.Group();
    astrolabeHub.position.y = 26.5;
    const rOuter = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.78, 14, 56), matGold);
    const rMid = new THREE.Mesh(new THREE.TorusGeometry(10.2, 0.62, 14, 48), matGold);
    const rInner = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.52, 14, 40), matGold);
    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(2.7, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xfff5c7 }),
    );
    const sunHalo = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 20, 14),
      new THREE.MeshBasicMaterial({
        color: 0xffd770,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    astrolabeHub.add(rOuter, rMid, rInner, sunCore, sunHalo);
    citadel.add(astrolabeHub);
    animated.astrolabeRings.push(rOuter, rMid, rInner);

    // Soft-fading celestial spire beam visible from every corner of Solmere
    const skyBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 2.5, 118, 16, 1, true),
      createSoftBeamMaterial(0xffe694, 0.34),
    );
    skyBeam.position.y = 75;
    citadel.add(skyBeam);

    const summitLight = new THREE.PointLight(0xffdc82, 45, 110, 1.3);
    summitLight.position.y = 26;
    citadel.add(summitLight);
    animated.pointLights.push({ light: summitLight, base: 36, nightBoost: 38 });

    root.add(citadel);
    colliders.push({ x: cx, z: cz, r: 4.5 });
  }

  // ---------------------------------------------------------------------------
  // 7. FIVE WAYSTONE SHRINES (Interactive Teleport & Main Quest Anchors)
  // ---------------------------------------------------------------------------
  for (const ws of WAYSTONES) {
    const wy = sampleTerrainHeight(ws.x, ws.z);
    const sg = new THREE.Group();
    sg.position.set(ws.x, wy, ws.z);

    // Carved stone dais
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.1, 1.0, 8), matStone);
    dais.position.y = 0.4;
    dais.receiveShadow = true;
    sg.add(dais);

    // Twin framing stone monoliths
    addBox(sg, 0.9, 5.2, 0.9, matMarble, -2.1, 2.8, 0, 0, 0, -0.1);
    addBox(sg, 0.9, 5.2, 0.9, matMarble, 2.1, 2.8, 0, 0, 0, 0.1);

    // Floating rune crystal
    const crystalMat = new THREE.MeshStandardMaterial({
      color: ws.activated ? ws.color : 0x5c728a,
      emissive: ws.activated ? ws.color : 0x162436,
      emissiveIntensity: ws.activated ? 1.4 : 0.35,
      roughness: 0.2,
      metalness: 0.3,
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), crystalMat);
    crystal.scale.set(0.8, 1.65, 0.8);
    crystal.position.y = 3.8;
    crystal.castShadow = true;
    sg.add(crystal);

    // Delicate fading vertical beacon column (clean silhouette, zero harsh white bars)
    const beamMat = createSoftBeamMaterial(ws.color, ws.activated ? 0.24 : 0.08);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 1.05, 56, 12, 1, true), beamMat);
    beam.position.y = 29;
    sg.add(beam);

    const haloMat = new THREE.MeshBasicMaterial({
      color: ws.color,
      transparent: true,
      opacity: ws.activated ? 0.65 : 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.0, 24), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.98;
    sg.add(halo);

    root.add(sg);
    animated.shrines.push({
      id: ws.id,
      color: ws.color,
      group: sg,
      crystal,
      crystalMat,
      beam,
      beamMat,
      halo,
      haloMat,
      activated: ws.activated,
    });
  }

  // ---------------------------------------------------------------------------
  // 8. SUNROAD WAYFINDER SIGNPOSTS & ROADSIDE LANTERN POSTS
  // ---------------------------------------------------------------------------
  const signSpots = [
    { x: -145.5, z: 135.5, ry: 0.45 },
    { x: -130, z: 112, ry: -0.6 },
    { x: -148, z: 54, ry: 0.05 },
    { x: 16, z: 16, ry: 0.8 },
    { x: 102, z: 48, ry: -0.45 },
    { x: 10, z: -84, ry: 0.1 },
    { x: -138, z: -92, ry: 1.2 },
  ];
  for (const sp of signSpots) {
    const sy = sampleTerrainHeight(sp.x, sp.z);
    if (sy < 1.2) continue;
    const post = new THREE.Group();
    post.position.set(sp.x, sy, sp.z);
    post.rotation.y = sp.ry;
    addBox(post, 0.28, 3.4, 0.28, matDarkWood, 0, 1.7, 0);
    addBox(post, 1.9, 0.42, 0.12, matWood, 0.65, 2.85, 0.08, 0, 0.2, 0);
    addBox(post, 1.7, 0.42, 0.12, matWood, -0.58, 2.3, -0.08, 0, -0.4, 0);
    // Warm hanging trail lantern on the signpost
    const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), matLantern);
    glow.position.set(1.35, 2.48, 0.2);
    post.add(glow);
    // Fluttering cloth pennant
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), matBanner);
    flag.position.set(0.55, 3.15, 0);
    post.add(flag);
    animated.flags.push({ mesh: flag, phase: sp.x * 0.13 });
    root.add(post);
  }

  // Periodic roadside stone milestone lanterns along overland roads
  for (let r = 0; r < ROAD_NETWORK.length; r += 1) {
    const path = ROAD_NETWORK[r];
    for (let i = 0; i < path.length - 1; i += 1) {
      const ax = path[i][0];
      const az = path[i][1];
      const bx = path[i + 1][0];
      const bz = path[i + 1][1];
      const segLen = Math.hypot(bx - ax, bz - az);
      const count = Math.max(1, Math.floor(segLen / 34));
      const nx = -(bz - az) / Math.max(1, segLen);
      const nz = (bx - ax) / Math.max(1, segLen);
      for (let k = 1; k <= count; k += 1) {
        const t = k / (count + 1);
        const side = (k + i) % 2 === 0 ? 1 : -1;
        const lx = lerp(ax, bx, t) + nx * 4.4 * side;
        const lz = lerp(az, bz, t) + nz * 4.4 * side;
        const ly = sampleTerrainHeight(lx, lz);
        if (ly < 2.2) continue;
        const lamp = new THREE.Group();
        lamp.position.set(lx, ly, lz);
        addBox(lamp, 0.5, 2.4, 0.5, matStone, 0, 1.2, 0);
        const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), matLantern);
        bulb.position.y = 2.65;
        lamp.add(bulb);
        root.add(lamp);
      }
    }
  }

  function setShrineActivated(shrineId) {
    const entry = animated.shrines.find((s) => s.id === shrineId);
    if (!entry) return;
    entry.activated = true;
    entry.crystalMat.color.setHex(entry.color);
    entry.crystalMat.emissive.setHex(entry.color);
    entry.crystalMat.emissiveIntensity = 1.65;
    if (entry.beamMat.uniforms) entry.beamMat.uniforms.uOpacity.value = 0.26;
    entry.haloMat.opacity = 0.78;
  }

  function update(dt, elapsed, lampGlow) {
    if (animated.windmillBlades) {
      animated.windmillBlades.rotation.z -= dt * 0.72;
    }
    if (animated.lighthouseBeam) {
      animated.lighthouseBeam.rotation.y += dt * 0.42;
    }
    if (animated.astrolabeRings.length === 3) {
      animated.astrolabeRings[0].rotation.y = elapsed * 0.25;
      animated.astrolabeRings[0].rotation.x = Math.sin(elapsed * 0.2) * 0.25 + 0.35;
      animated.astrolabeRings[1].rotation.x = elapsed * 0.38;
      animated.astrolabeRings[1].rotation.z = elapsed * 0.22;
      animated.astrolabeRings[2].rotation.y = -elapsed * 0.55;
      animated.astrolabeRings[2].rotation.z = Math.cos(elapsed * 0.3) * 0.5;
    }
    for (let i = 0; i < animated.obeliskRings.length; i += 1) {
      animated.obeliskRings[i].rotation.z += dt * (i === 0 ? 0.45 : -0.32);
      animated.obeliskRings[i].rotation.y += dt * 0.24;
    }
    for (let i = 0; i < animated.shrines.length; i += 1) {
      const sh = animated.shrines[i];
      sh.crystal.rotation.y = elapsed * (sh.activated ? 1.15 : 0.45) + i;
      sh.crystal.position.y = 3.8 + Math.sin(elapsed * 2.0 + i) * 0.32;
      sh.halo.rotation.z = elapsed * 0.45;
    }
    for (let i = 0; i < animated.fireFlames.length; i += 1) {
      const f = animated.fireFlames[i];
      const s = 0.86 + Math.sin(elapsed * 11 + i * 2.1) * 0.16;
      f.scale.set(1, s, 1);
    }
    for (let i = 0; i < animated.boats.length; i += 1) {
      const b = animated.boats[i];
      b.group.position.y = 0.14 + Math.sin(elapsed * 1.8 + b.phase) * 0.14;
      b.group.rotation.z = Math.sin(elapsed * 1.4 + b.phase) * 0.06;
    }
    for (let i = 0; i < animated.flags.length; i += 1) {
      const fl = animated.flags[i];
      fl.mesh.rotation.y = Math.sin(elapsed * 3.8 + fl.phase) * 0.25;
    }
    for (let i = 0; i < animated.lanternMaterials.length; i += 1) {
      animated.lanternMaterials[i].emissiveIntensity = 0.45 + lampGlow * 0.9;
    }
    // Cottage windows stay cool reflective glass by day and glow warmly at sunset/night
    const warmWindow = Math.max(0, (lampGlow - 0.5) * 0.95);
    matGlowWindow.emissiveIntensity = warmWindow;
    matGlowWindow.color.setHex(warmWindow > 0.2 ? 0xffe4a0 : 0x3b5975);
    for (let i = 0; i < animated.pointLights.length; i += 1) {
      const p = animated.pointLights[i];
      p.light.intensity = p.base + lampGlow * p.nightBoost;
    }
  }

  return {
    root,
    colliders,
    shrines: animated.shrines,
    setShrineActivated,
    update,
  };
}
