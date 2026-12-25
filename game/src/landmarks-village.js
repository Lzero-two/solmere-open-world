// Handcrafted procedural architecture across all 12 monuments: Hearthwind Village (lattice-framed
// windmill sails, warm-lit cottages, rising campfire embers, overlook stone balustrade, harbor pier),
// 4 stone viaducts, detailed Lumen Spire, Elder Canopy, Mossgate Arch, Whispering Cataract waterfall,
// grounded Redrock Natural Arch & rune-carved Solar Obelisk, fluted Astrolabe Citadel with glowing
// star-circle ritual floor, maritime channel buoys, and 5 Leyline Sundial Beacons.

import * as THREE from 'three';
import { BRIDGES, ROAD_NETWORK, WAYSTONES } from './config.js';
import { lerp, smoothstep } from './noise-math.js';
import { sampleTerrainHeight } from './world-terrain.js';

function createTimberWallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2e8d2';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 480; i += 1) {
    ctx.fillStyle = i % 2 ? 'rgba(175,152,118,0.16)' : 'rgba(255,249,235,0.22)';
    ctx.fillRect((i * 37) % 128, (i * 53) % 128, 4, 3);
  }
  ctx.fillStyle = '#5a3a24';
  ctx.fillRect(0, 0, 128, 10);
  ctx.fillRect(0, 116, 128, 12);
  ctx.fillRect(0, 58, 128, 8);
  ctx.fillRect(0, 0, 10, 128);
  ctx.fillRect(118, 0, 10, 128);
  ctx.fillRect(60, 0, 8, 128);
  // Diagonal timber braces
  ctx.strokeStyle = '#5a3a24';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(8, 118);
  ctx.lineTo(62, 62);
  ctx.moveTo(120, 118);
  ctx.lineTo(66, 62);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindmillSailTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f7ebd1';
  ctx.fillRect(0, 0, 128, 256);
  // Subtle canvas linen weave & warm sun tint
  for (let y = 0; y < 256; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(205,175,125,0.18)' : 'rgba(255,250,238,0.12)';
    ctx.fillRect(0, y, 128, 4);
  }
  // Crisp hand-crafted timber lattice framing across the sail
  ctx.fillStyle = '#593822';
  ctx.fillRect(0, 0, 128, 10);
  ctx.fillRect(0, 246, 128, 10);
  ctx.fillRect(0, 0, 10, 256);
  ctx.fillRect(118, 0, 10, 256);
  ctx.fillRect(58, 0, 8, 256);
  for (let y = 32; y < 256; y += 36) {
    ctx.fillRect(0, y, 128, 7);
  }
  // Terracotta coastal accent stripe near tip
  ctx.fillStyle = 'rgba(204, 78, 52, 0.72)';
  ctx.fillRect(10, 14, 108, 16);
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
      ctx.strokeStyle = 'rgba(40,16,10,0.28)';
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

function createMullionWindowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  // Warm radial candle-lit cottage pane gradient framed by dark timber mullions
  const g = ctx.createRadialGradient(64, 68, 8, 64, 64, 68);
  g.addColorStop(0.0, '#fff0b3');
  g.addColorStop(0.55, '#f2a849');
  g.addColorStop(1.0, '#a65d24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#472a18';
  ctx.fillRect(0, 0, 128, 12);
  ctx.fillRect(0, 116, 128, 12);
  ctx.fillRect(0, 0, 12, 128);
  ctx.fillRect(116, 0, 12, 128);
  ctx.fillRect(60, 0, 8, 128);
  ctx.fillRect(0, 60, 128, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStoneTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9aa1ab';
  ctx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 8; row += 1) {
    const y = row * 16;
    const shift = (row % 2) * 16;
    for (let col = -1; col < 5; col += 1) {
      const x = col * 32 + shift;
      const shade = 142 + ((row * 19 + col * 31) & 35);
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

function createRuneCircleTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.translate(128, 128);
  ctx.strokeStyle = '#ffdf78';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 114, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.stroke();

  // Twelve celestial compass rays & inscribed star geometry
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 52, Math.sin(a) * 52);
    ctx.lineTo(Math.cos(a) * 114, Math.sin(a) * 114);
    ctx.stroke();
    ctx.fillStyle = i % 2 === 0 ? '#fff5c2' : '#5ef2ff';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 105, Math.sin(a) * 105, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let k = 0; k < 2; k += 1) {
    ctx.beginPath();
    for (let i = 0; i <= 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + k * Math.PI * 0.25;
      const px = Math.cos(a) * 95;
      const py = Math.sin(a) * 95;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowHaloTexture(hexCore, rgbaMid) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.0, hexCore);
  g.addColorStop(0.32, rgbaMid);
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function createSoftBeamMaterial(hexColor, baseOpacity = 0.24) {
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
        float edgeFade = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.5);
        float alongFade = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 1.9);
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

function createWaterfallMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float streak1 = sin(vUv.x * 28.0 + sin(vUv.y * 10.0 + uTime * 3.5) * 1.1) * 0.5 + 0.5;
        float flow = sin(vUv.y * 30.0 + uTime * 8.5 + streak1 * 2.0) * 0.5 + 0.5;
        float foam = smoothstep(0.18, 0.78, streak1 * 0.65 + flow * 0.55);
        float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float baseMist = smoothstep(0.32, 0.0, vUv.y);
        vec3 col = mix(vec3(0.68, 0.94, 1.0), vec3(1.0, 1.0, 1.0), clamp(foam * 0.85 + baseMist * 0.75 + 0.25, 0.0, 1.0));
        float alpha = edge * clamp(0.84 + foam * 0.16 + baseMist * 0.2, 0.0, 0.98);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function addBox(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addBuntingString(root, ax, ay, az, bx, by, bz, sag = 1.4) {
  const g = new THREE.Group();
  const colors = [0xd94b3b, 0xf2c64b, 0x2f98c7, 0x5ab86f];
  const count = 9;
  for (let i = 1; i <= count; i += 1) {
    const t = i / (count + 1);
    const x = lerp(ax, bx, t);
    const z = lerp(az, bz, t);
    const y = lerp(ay, by, t) - Math.sin(t * Math.PI) * sag;
    const flag = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.66, 3),
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.7 }),
    );
    flag.position.set(x, y, z);
    flag.rotation.x = Math.PI;
    flag.rotation.y = Math.atan2(bx - ax, bz - az);
    g.add(flag);
  }
  root.add(g);
}

export function buildHearthwindVillage(root, mats, colliders, animated) {
  function buildCottage(x, z, rotY, width, depth, height, roofMat, hasSmoke = false) {
    const g = new THREE.Group();
    const y = sampleTerrainHeight(x, z);
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    addBox(g, width + 0.6, 1.5, depth + 0.6, mats.stone, 0, 0.18, 0);
    addBox(g, width, height, depth, mats.plaster, 0, 0.9 + height * 0.5, 0);

    const roofH = height * 0.68;
    const slopeLen = Math.hypot(width * 0.5 + 0.75, roofH);
    const slopeAngle = Math.atan2(roofH, width * 0.5 + 0.75);
    addBox(g, slopeLen, 0.4, depth + 1.3, roofMat, -(width * 0.25 + 0.2), 0.9 + height + roofH * 0.45, 0, 0, 0, slopeAngle);
    addBox(g, slopeLen, 0.4, depth + 1.3, roofMat, width * 0.25 + 0.2, 0.9 + height + roofH * 0.45, 0, 0, 0, -slopeAngle);

    const frontGable = new THREE.Mesh(new THREE.ConeGeometry(width * 0.58, roofH, 4), mats.plaster);
    frontGable.position.set(0, 0.9 + height + roofH * 0.42, 0);
    frontGable.rotation.y = Math.PI / 4;
    frontGable.scale.set(1.0, 0.95, (depth * 0.96) / (width * 0.82));
    frontGable.castShadow = true;
    g.add(frontGable);

    const chimX = width * 0.28;
    const chimY = 0.9 + height + roofH * 0.65;
    const chimZ = -depth * 0.2;
    addBox(g, 1.1, roofH + 2.0, 1.1, mats.stone, chimX, chimY, chimZ);

    if (hasSmoke) {
      for (let p = 0; p < 3; p += 1) {
        const puff = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: mats.whiteMistTex,
            transparent: true,
            opacity: 0.24 - p * 0.05,
            depthWrite: false,
          }),
        );
        const s = 1.2 + p * 0.55;
        puff.scale.set(s, s, 1);
        puff.position.set(chimX + p * 0.35, chimY + roofH * 0.55 + 1.1 + p * 1.1, chimZ - p * 0.2);
        g.add(puff);
        animated.smokePuffs.push({ mesh: puff, baseY: puff.position.y, phase: p * 1.4 + x });
      }
    }

    addBox(g, 1.5, 2.5, 0.3, mats.darkWood, 0, 2.15, depth * 0.5 + 0.08);
    addBox(g, 2.5, 0.25, 1.4, mats.wood, 0, 3.65, depth * 0.5 + 0.65, 0.2, 0, 0);
    addBox(g, 1.25, 1.25, 0.16, mats.window, -width * 0.28, 2.6, depth * 0.5 + 0.06, 0, 0, 0, false);
    addBox(g, 1.25, 1.25, 0.16, mats.window, width * 0.28, 2.6, depth * 0.5 + 0.06, 0, 0, 0, false);
    addBox(g, 0.16, 1.25, 1.25, mats.window, width * 0.5 + 0.06, 2.6, 0, 0, 0, 0, false);
    addBox(g, 0.16, 1.25, 1.25, mats.window, -width * 0.5 - 0.06, 2.6, 0, 0, 0, 0, false);

    // Subtle botanical window planters (warm terracotta blooms + green foliage)
    const boxLeaf = new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.88 });
    const boxBloom = new THREE.MeshStandardMaterial({ color: 0xeb8454, roughness: 0.65 });
    for (const side of [-1, 1]) {
      const fx = side * width * 0.28;
      const fz = depth * 0.5 + 0.22;
      addBox(g, 1.44, 0.32, 0.38, mats.wood, fx, 1.84, fz);
      addBox(g, 1.26, 0.22, 0.28, boxLeaf, fx, 2.04, fz, 0, 0, 0, false);
      for (let b = -1; b <= 1; b += 1) {
        const bud = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), boxBloom);
        bud.position.set(fx + b * 0.38, 2.18, fz);
        g.add(bud);
      }
    }

    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mats.lantern);
    lantern.position.set(1.0, 3.25, depth * 0.5 + 0.95);
    g.add(lantern);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.goldGlowTex,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.position.set(1.0, 3.25, depth * 0.5 + 0.95);
    glow.scale.set(2.2, 2.2, 1);
    g.add(glow);

    root.add(g);
    colliders.push({ x, z, r: Math.max(width, depth) * 0.56 });
  }

  buildCottage(-148, 126, 0.65, 7.6, 6.2, 4.4, mats.roofRed, true);
  buildCottage(-138, 134, 0.1, 8.8, 6.6, 4.9, mats.roofBlue, true);
  buildCottage(-120, 132, -0.55, 7.4, 5.8, 4.2, mats.roofRed, false);
  buildCottage(-114, 118, -1.35, 7.0, 5.8, 4.1, mats.roofRed, true);
  buildCottage(-154, 114, 1.4, 6.8, 5.6, 4.0, mats.roofBlue, false);
  buildCottage(-100, 102, -0.7, 6.6, 5.2, 3.8, mats.roofRed, false);

  const sqY = sampleTerrainHeight(-136, 118);
  addBuntingString(root, -147, sqY + 6.3, 124, -140, sqY + 6.5, 131, 1.0);
  addBuntingString(root, -150, sqY + 6.2, 114, -150, sqY + 8.8, 106, 1.1);
  addBuntingString(root, -152, sqY + 6.0, 117, -147, sqY + 6.2, 123, 0.9);

  // Monument 1: Hearthwind Mill (-151, 104) with handcrafted timber-lattice sails!
  {
    const wx = -151;
    const wz = 104;
    const wy = sampleTerrainHeight(wx, wz);
    const mill = new THREE.Group();
    mill.position.set(wx, wy, wz);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 5.0, 15.0, 14), mats.plaster);
    tower.position.y = 7.4;
    tower.castShadow = true;
    tower.receiveShadow = true;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 5.6, 3.5, 14), mats.stone);
    base.position.y = 1.45;
    base.castShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.9, 4.8, 14), mats.roofRed);
    cap.position.y = 17.0;
    cap.castShadow = true;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.75, 4.75, 0.55, 14), mats.wood);
    deck.position.y = 5.8;
    const millWindow = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 0.2), mats.window);
    millWindow.position.set(3.4, 9.2, 2.3);
    millWindow.rotation.y = Math.PI * 0.3;
    mill.add(tower, base, cap, deck, millWindow);

    const hub = new THREE.Group();
    hub.position.set(2.2, 13.0, 2.2);
    hub.rotation.y = Math.PI * 0.25;
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.2, 10), mats.darkWood);
    axle.rotation.x = Math.PI / 2;
    const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.14, 8, 16), mats.gold);
    capRing.position.z = 0.85;
    hub.add(axle, capRing);
    for (let i = 0; i < 4; i += 1) {
      const armGroup = new THREE.Group();
      armGroup.rotation.z = (i * Math.PI) / 2;
      addBox(armGroup, 0.34, 9.1, 0.34, mats.darkWood, 0, 4.55, 0.52);
      addBox(armGroup, 2.25, 7.1, 0.08, mats.windmillSail, 1.18, 5.15, 0.58, 0, 0.16, 0);
      hub.add(armGroup);
    }
    mill.add(hub);
    animated.windmillBlades = hub;
    root.add(mill);
    colliders.push({ x: wx, z: wz, r: 5.8 });
  }

  // Overlook Cliff Stone Balustrade & Wayfarer Lantern Arch framing the starting vista
  {
    const posts = [
      [-164.5, 170.5],
      [-159.5, 165.0],
      [-154.0, 160.2],
      [-147.8, 156.5],
    ];
    for (let i = 0; i < posts.length; i += 1) {
      const [px, pz] = posts[i];
      const py = sampleTerrainHeight(px, pz);
      addBox(root, 0.65, 1.45, 0.65, mats.stone, px, py + 0.65, pz);
      addBox(root, 0.82, 0.2, 0.82, mats.marble, px, py + 1.42, pz);
      if (i === 1 || i === 3) {
        const lOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.lantern);
        lOrb.position.set(px, py + 1.85, pz);
        root.add(lOrb);
      }
      if (i < posts.length - 1) {
        const [nx, nz] = posts[i + 1];
        const ny = sampleTerrainHeight(nx, nz);
        const dx = nx - px;
        const dz = nz - pz;
        const len = Math.hypot(dx, dz);
        const mx = (px + nx) * 0.5;
        const mz = (pz + nz) * 0.5;
        const my = (py + ny) * 0.5 + 1.15;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, len), mats.darkWood);
        rail.position.set(mx, my, mz);
        rail.rotation.y = Math.atan2(dx, dz);
        rail.castShadow = true;
        root.add(rail);
      }
    }
  }

  // Monument 3: Overlook Watchtower (-170, 170)
  {
    const ox = -170;
    const oz = 170;
    const oy = sampleTerrainHeight(ox, oz);
    const wt = new THREE.Group();
    wt.position.set(ox, oy, oz);
    addBox(wt, 5.2, 9.5, 5.2, mats.stone, 0, 4.2, 0);
    addBox(wt, 6.0, 0.6, 6.0, mats.wood, 0, 9.2, 0);
    for (const sx of [-2.4, 2.4]) {
      for (const sz of [-2.4, 2.4]) {
        addBox(wt, 0.38, 3.6, 0.38, mats.darkWood, sx, 11.1, sz);
      }
    }
    const wtRoof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 3.8, 4), mats.roofBlue);
    wtRoof.position.y = 14.5;
    wtRoof.rotation.y = Math.PI / 4;
    wtRoof.castShadow = true;
    wt.add(wtRoof);
    const braz = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), mats.lantern);
    braz.position.set(0, 11.4, 0);
    wt.add(braz);
    root.add(wt);
    colliders.push({ x: ox, z: oz, r: 3.6 });
  }

  // Village Square Campfire (with rising glowing embers!), Market Stall, Wooden Pier & Boats
  {
    const fx = -135.5;
    const fz = 119.5;
    const fy = sampleTerrainHeight(fx, fz);
    const fireGroup = new THREE.Group();
    fireGroup.position.set(fx, fy, fz);
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), mats.stone);
      st.position.set(Math.cos(a) * 1.4, 0.24, Math.sin(a) * 1.4);
      fireGroup.add(st);
    }
    addBox(fireGroup, 2.0, 0.3, 0.34, mats.darkWood, 0, 0.22, 0, 0, 0.35, 0.22);
    addBox(fireGroup, 2.0, 0.3, 0.34, mats.darkWood, 0, 0.22, 0, 0, -0.75, -0.2);
    addBox(fireGroup, 1.8, 0.28, 0.3, mats.wood, 0, 0.3, 0, 0.22, 1.2, 0);
    const flame1 = new THREE.Mesh(
      new THREE.ConeGeometry(0.54, 1.32, 7),
      new THREE.MeshBasicMaterial({ color: 0xff6e24, transparent: true, opacity: 0.9 }),
    );
    flame1.position.y = 0.78;
    const flame2 = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.92, 7),
      new THREE.MeshBasicMaterial({ color: 0xffea88, transparent: true, opacity: 0.95 }),
    );
    flame2.position.set(0.1, 0.7, -0.06);
    const fireGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.goldGlowTex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    fireGlow.position.y = 1.05;
    fireGlow.scale.set(4.6, 4.6, 1);
    fireGroup.add(flame1, flame2, fireGlow);
    animated.fireFlames.push(flame1, flame2);

    // Rising glowing campfire embers (brings the village square alive!)
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xffd26b });
    for (let e = 0; e < 12; e += 1) {
      const em = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), emberMat);
      const ang = (e / 12) * Math.PI * 2;
      em.position.set(Math.cos(ang) * 0.45, 1.2 + (e % 5) * 0.6, Math.sin(ang) * 0.45);
      fireGroup.add(em);
      animated.embers.push({ mesh: em, phase: e * 0.85, angle: ang });
    }

    const fireLight = new THREE.PointLight(0xff9636, 28, 36, 1.45);
    fireLight.position.set(0, 2.6, 0);
    fireGroup.add(fireLight);
    animated.pointLights.push({ light: fireLight, base: 26, nightBoost: 24 });
    root.add(fireGroup);

    // Rustic timber planters with soft meadow lavender & golden marigold tufts (zero candy gems!)
    const flowerBedSpots = [
      { x: -131.2, z: 106.2, ry: 0.45 },
      { x: -140.8, z: 109.2, ry: -0.35 },
    ];
    const fbGreen = new THREE.MeshStandardMaterial({ color: 0x3b7838, roughness: 0.9 });
    const fbWarm = new THREE.MeshStandardMaterial({ color: 0xf0be4a, roughness: 0.72 });
    const fbCream = new THREE.MeshStandardMaterial({ color: 0xfff3d4, roughness: 0.72 });
    for (const fb of flowerBedSpots) {
      const bg = new THREE.Group();
      bg.position.set(fb.x, sampleTerrainHeight(fb.x, fb.z), fb.z);
      bg.rotation.y = fb.ry;
      addBox(bg, 3.2, 0.5, 1.05, mats.wood, 0, 0.25, 0);
      addBox(bg, 2.9, 0.24, 0.82, fbGreen, 0, 0.55, 0, 0, 0, 0, false);
      for (let k = -2; k <= 2; k += 1) {
        const bl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), k % 2 === 0 ? fbWarm : fbCream);
        bl.scale.set(1.1, 0.7, 1.1);
        bl.position.set(k * 0.52, 0.74, (k % 2 ? 0.12 : -0.12));
        bg.add(bl);
      }
      root.add(bg);
    }

    // Market stalls positioned cleanly along western & northern plaza (zero corner-edge clipping!)
    const stallConfigs = [
      { x: -143.8, z: 117.0, ry: 1.25, color: 0xc94834 },
      { x: -132.5, z: 129.0, ry: -0.25, color: 0x2c6e94 },
    ];
    for (const sc of stallConfigs) {
      const sg = new THREE.Group();
      sg.position.set(sc.x, sampleTerrainHeight(sc.x, sc.z), sc.z);
      sg.rotation.y = sc.ry;
      addBox(sg, 3.8, 1.0, 1.6, mats.wood, 0, 0.5, 0);
      addBox(sg, 0.2, 2.8, 0.2, mats.darkWood, -1.75, 1.4, -0.65);
      addBox(sg, 0.2, 2.8, 0.2, mats.darkWood, 1.75, 1.4, -0.65);
      addBox(sg, 0.2, 2.4, 0.2, mats.darkWood, -1.75, 1.2, 0.65);
      addBox(sg, 0.2, 2.4, 0.2, mats.darkWood, 1.75, 1.2, 0.65);
      addBox(sg, 4.2, 0.16, 2.3, new THREE.MeshStandardMaterial({ color: sc.color, roughness: 0.75 }), 0, 2.65, 0.05, 0.22, 0, 0);
      addBox(sg, 0.85, 0.7, 0.85, mats.wood, -1.0, 1.35, 0);
      addBox(sg, 0.75, 0.6, 0.75, new THREE.MeshStandardMaterial({ color: 0xe6a132, roughness: 0.8 }), 0.7, 1.3, 0);
      root.add(sg);
      colliders.push({ x: sc.x, z: sc.z, r: 2.0 });
    }

    // Monument 2: Suncrest Harbor Pier & bobbing sailboats (-84, 96)
    const pier = new THREE.Group();
    pier.position.set(-84, 1.35, 96);
    pier.rotation.y = -0.68;
    addBox(pier, 4.4, 0.35, 18, mats.wood, 0, 0, 6);
    for (let p = 0; p < 5; p += 1) {
      addBox(pier, 0.42, 4.2, 0.42, mats.darkWood, -1.9, -1.6, -1 + p * 3.8);
      addBox(pier, 0.42, 4.2, 0.42, mats.darkWood, 1.9, -1.6, -1 + p * 3.8);
    }
    const pierLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mats.lantern);
    pierLantern.position.set(1.9, 2.2, 14.2);
    pier.add(pierLantern);
    addBox(pier, 0.22, 2.2, 0.22, mats.darkWood, 1.9, 1.1, 14.2);
    addBox(pier, 1.1, 0.9, 1.1, mats.wood, -1.2, 0.6, 11.8);
    root.add(pier);

    for (const bs of [
      { x: -72, z: 91, ry: 0.5 },
      { x: -64, z: 101, ry: -0.9 },
      { x: -24, z: 74, ry: 1.1 },
    ]) {
      const boat = new THREE.Group();
      boat.position.set(bs.x, 0.15, bs.z);
      boat.rotation.y = bs.ry;
      addBox(boat, 2.1, 0.75, 5.2, mats.wood, 0, 0.2, 0);
      addBox(boat, 0.18, 4.8, 0.18, mats.darkWood, 0, 2.5, 0.2);
      const bSail = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.8, 3), mats.sailCloth);
      bSail.position.set(0.55, 2.9, 0.1);
      bSail.scale.set(0.25, 1.0, 0.88);
      boat.add(bSail);
      root.add(boat);
      animated.boats.push({ group: boat, phase: bs.x * 0.1 });
    }
  }
}

export function buildStoneViaducts(root, mats) {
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

      addBox(bg, bridge.width, 0.92, segLen + 0.35, mats.stone, 0, ym - 0.42, zPos, -slope, 0, 0);
      addBox(bg, 0.46, 0.96, segLen + 0.25, mats.marble, -bridge.width * 0.46, ym + 0.42, zPos, -slope, 0, 0);
      addBox(bg, 0.46, 0.96, segLen + 0.25, mats.marble, bridge.width * 0.46, ym + 0.42, zPos, -slope, 0, 0);
    }

    for (let p = 1; p < bridge.arches; p += 1) {
      const t = p / bridge.arches;
      const zPos = t * length;
      const ym = deckElevation(t);
      const pierH = ym + 9.5;
      // Stepped stone pier with waterline cutwater collar
      addBox(bg, bridge.width + 0.7, pierH, 2.3, mats.stone, 0, ym - pierH * 0.5 - 0.5, zPos);
      addBox(bg, bridge.width + 1.4, 1.5, 3.2, mats.darkStone, 0, 0.1, zPos);
      for (const side of [-1, 1]) {
        const lx = side * (bridge.width * 0.47);
        addBox(bg, 0.42, 2.35, 0.42, mats.darkWood, lx, ym + 1.5, zPos);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), mats.lantern);
        orb.position.set(lx, ym + 2.88, zPos);
        bg.add(orb);
      }
    }
    root.add(bg);
  }
}

export function buildLumenLighthouse(root, mats, colliders, animated) {
  const lx = 10;
  const lz = 10;
  const ly = sampleTerrainHeight(lx, lz);
  const tower = new THREE.Group();
  tower.position.set(lx, ly, lz);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 8.4, 5.5, 10), mats.stone);
  plinth.position.y = 2.2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  tower.add(plinth);

  const bandColors = [0xf7f4ec, 0x1b649c, 0xf7f4ec, 0x1b649c, 0xf7f4ec];
  for (let i = 0; i < bandColors.length; i += 1) {
    const rBot = 5.4 - i * 0.46;
    const rTop = 5.4 - (i + 1) * 0.46;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, 6.2, 14),
      new THREE.MeshStandardMaterial({ color: bandColors[i], roughness: 0.58 }),
    );
    seg.position.y = 7.8 + i * 6.1;
    seg.castShadow = true;
    tower.add(seg);
  }

  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 3.4, 1.3, 14), mats.gold);
  gallery.position.y = 35.8;
  const railRing = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.14, 8, 24), mats.gold);
  railRing.rotation.x = Math.PI / 2;
  railRing.position.y = 37.2;
  const glassCore = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.6, 4.6, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff8cc }),
  );
  glassCore.position.y = 38.6;
  // Crisp bronze lantern mullions around the glowing lens room
  for (let m = 0; m < 8; m += 1) {
    const a = (m / 8) * Math.PI * 2;
    addBox(tower, 0.22, 4.8, 0.22, mats.darkWood, Math.cos(a) * 2.7, 38.6, Math.sin(a) * 2.7);
  }
  const dome = new THREE.Mesh(new THREE.ConeGeometry(3.6, 5.6, 14), mats.roofBlue);
  dome.position.y = 43.4;
  dome.castShadow = true;
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), mats.gold);
  finial.position.y = 46.8;
  tower.add(gallery, railRing, glassCore, dome, finial);

  const glowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mats.goldGlowTex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glowSprite.position.y = 38.8;
  glowSprite.scale.set(22, 22, 1);
  tower.add(glowSprite);

  const beamRig = new THREE.Group();
  beamRig.position.y = 38.6;
  const beamMat = createSoftBeamMaterial(0xffec9c, 0.34);
  const beamGeo = new THREE.CylinderGeometry(7.2, 1.0, 56, 16, 1, true);
  beamGeo.translate(0, 28, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamA = new THREE.Mesh(beamGeo, beamMat);
  const beamB = new THREE.Mesh(beamGeo, beamMat);
  beamB.rotation.y = Math.PI;
  beamRig.add(beamA, beamB);
  tower.add(beamRig);
  animated.lighthouseBeam = beamRig;

  const beaconLight = new THREE.PointLight(0xffe999, 36, 102, 1.4);
  beaconLight.position.y = 39;
  tower.add(beaconLight);
  animated.pointLights.push({ light: beaconLight, base: 32, nightBoost: 32 });

  root.add(tower);
  colliders.push({ x: lx, z: lz, r: 8.2 });

  // Maritime navigation buoys marking open-water skiff channels (positioned clear of close camera framing)
  const buoyCoords = [[16, 78], [72, 68], [-34, 52], [-18, -14]];
  for (const [bx, bz] of buoyCoords) {
    const bg = new THREE.Group();
    bg.position.set(bx, 0.1, bz);
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 1.2, 8), mats.roofRed);
    hull.position.y = 0.25;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.2, 6), mats.gold);
    pole.position.y = 2.0;
    const lightOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), mats.lantern);
    lightOrb.position.y = 3.75;
    bg.add(hull, pole, lightOrb);
    root.add(bg);
    animated.boats.push({ group: bg, phase: bx * 0.25 });
  }
}

export function buildWealdSanctuaries(root, mats, colliders) {
  // Monument 6: Elder Canopy Great Tree (-156, -114)
  {
    const ex = -156;
    const ez = -114;
    const ey = sampleTerrainHeight(ex, ez);
    const sanctuary = new THREE.Group();
    sanctuary.position.set(ex, ey, ez);

    const barkMat = new THREE.MeshStandardMaterial({ color: 0x4f3926, roughness: 0.94 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2a7a42, roughness: 0.82 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x4db563, roughness: 0.8 });
    const glowVineMat = new THREE.MeshBasicMaterial({ color: 0x7effb5, transparent: true, opacity: 0.85 });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 6.2, 24, 12), barkMat);
    trunk.position.y = 11.5;
    trunk.castShadow = true;
    sanctuary.add(trunk);

    for (let r = 0; r < 6; r += 1) {
      const a = (r / 6) * Math.PI * 2;
      const rootMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 2.2, 9.5, 7), barkMat);
      rootMesh.position.set(Math.cos(a) * 5.2, 2.6, Math.sin(a) * 5.2);
      rootMesh.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      sanctuary.add(rootMesh);
    }

    const clusters = [
      [0, 25, 0, 12.5, 7.2, leafMat1],
      [-8, 22, 5, 8.8, 5.4, leafMat2],
      [8.5, 21, 4, 9.0, 5.6, leafMat1],
      [2, 23, -8.5, 9.4, 5.8, leafMat2],
      [-7, 21, -7, 8.2, 5.2, leafMat1],
      [0, 30.5, 0, 8.6, 5.2, leafMat2],
    ];
    for (const [cx, cy, cz, rx, ry, mat] of clusters) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat);
      puff.position.set(cx, cy, cz);
      puff.scale.set(rx, ry, rx);
      puff.castShadow = true;
      sanctuary.add(puff);
    }
    for (let v = 0; v < 14; v += 1) {
      const a = (v / 14) * Math.PI * 2 + 0.2;
      const dist = 6.5 + (v % 3) * 2.8;
      const len = 6.5 + (v % 4) * 2.1;
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.05, len, 5), glowVineMat);
      vine.position.set(Math.cos(a) * dist, 19.5 - len * 0.5, Math.sin(a) * dist);
      sanctuary.add(vine);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.65, 8, 24), mats.stone);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.45;
    sanctuary.add(ring);
    root.add(sanctuary);
    colliders.push({ x: ex, z: ez, r: 7.4 });
  }

  // Monument 7: Mossgate Stone Arch Ruins (-158, 12)
  {
    const mx = -158;
    const mz = 12;
    const my = sampleTerrainHeight(mx, mz);
    const gate = new THREE.Group();
    gate.position.set(mx, my, mz);
    addBox(gate, 2.2, 8.5, 2.4, mats.stone, -4.6, 4.0, 0);
    addBox(gate, 2.2, 8.5, 2.4, mats.stone, 4.6, 4.0, 0);
    addBox(gate, 12.2, 1.9, 2.8, mats.stone, 0, 8.8, 0);
    addBox(gate, 9.8, 0.7, 3.2, mats.gold, 0, 10.0, 0);
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x3b8f48, roughness: 0.9 });
    addBox(gate, 4.4, 0.45, 2.9, mossMat, -2.5, 9.9, 0.1);
    const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), mats.lantern);
    rune.position.set(0, 7.2, 0);
    gate.add(rune);
    root.add(gate);
    colliders.push({ x: mx - 4.6, z: mz, r: 1.5 }, { x: mx + 4.6, z: mz, r: 1.5 });
  }
}

export function buildCinderMonuments(root, mats, colliders, animated) {
  // Monument 9: Solar Obelisk Plaza (162, 80) with stepped altar & luminous sun glyphs
  const ox = 162;
  const oz = 80;
  const oy = sampleTerrainHeight(ox, oz);
  const obGroup = new THREE.Group();
  obGroup.position.set(ox, oy, oz);

  addBox(obGroup, 16.0, 2.2, 16.0, mats.redRock, 0, 0.8, 0);
  addBox(obGroup, 12.2, 2.0, 12.2, mats.redRock, 0, 2.8, 0);
  addBox(obGroup, 8.8, 1.8, 8.8, mats.gold, 0, 4.4, 0);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 4.4, 38, 4), mats.redRock);
  shaft.position.y = 23.5;
  shaft.rotation.y = Math.PI / 4;
  shaft.castShadow = true;
  obGroup.add(shaft);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(2.3, 6.4, 4), mats.gold);
  tip.position.y = 45.6;
  tip.rotation.y = Math.PI / 4;
  tip.castShadow = true;
  obGroup.add(tip);

  const obGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mats.goldGlowTex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  obGlow.position.y = 44.5;
  obGlow.scale.set(18, 18, 1);
  obGroup.add(obGlow);

  const glyphMat = new THREE.MeshBasicMaterial({ color: 0xffd066 });
  for (let s = 0; s < 4; s += 1) {
    const a = (s * Math.PI) / 2;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.48, 28, 0.16), glyphMat);
    strip.position.set(Math.sin(a) * 2.68, 23.5, Math.cos(a) * 2.68);
    strip.rotation.y = a;
    obGroup.add(strip);
  }

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(7.8, 0.44, 10, 36), mats.gold);
  ring1.position.y = 34;
  ring1.rotation.x = 0.65;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(10.5, 0.36, 10, 40), mats.gold);
  ring2.position.y = 31.5;
  ring2.rotation.set(-0.55, 0.4, 0.3);
  obGroup.add(ring1, ring2);
  animated.obeliskRings.push(ring1, ring2);

  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.35;
    const colH = 7.2 + (i % 3) * 3.8;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.25, colH, 8), mats.redRock);
    pillar.position.set(Math.cos(a) * 17.2, colH * 0.5, Math.sin(a) * 17.2);
    pillar.castShadow = true;
    obGroup.add(pillar);
  }
  root.add(obGroup);
  colliders.push({ x: ox, z: oz, r: 7.5 });

  // Monument 8: Sculpted Eroded Redrock Natural Arch (124, 62) with terraced talus base
  {
    const ax = 124;
    const az = 62;
    const ay = sampleTerrainHeight(ax, az);
    const archGroup = new THREE.Group();
    archGroup.position.set(ax, ay - 1.8, az);
    archGroup.rotation.y = -0.62;

    const rockDark = new THREE.MeshStandardMaterial({ color: 0xa64426, roughness: 0.94, flatShading: true });
    const rockLight = new THREE.MeshStandardMaterial({ color: 0xd66c3b, roughness: 0.9, flatShading: true });
    const blockGeo = new THREE.DodecahedronGeometry(1.0, 0);

    const segments = 15;
    for (let i = 0; i < segments; i += 1) {
      const t = i / (segments - 1);
      const ang = t * Math.PI;
      const rx = Math.cos(ang) * 15.6;
      const ry = Math.sin(ang) * 18.2 + 1.0;
      const isBase = i <= 2 || i >= segments - 3;
      const mat = i % 2 === 0 ? rockLight : rockDark;
      const stone = new THREE.Mesh(blockGeo, mat);
      stone.position.set(rx, ry, (i % 3 - 1) * 0.55);
      stone.scale.set(
        isBase ? 5.2 : 3.8,
        isBase ? 5.8 : 3.0,
        isBase ? 5.0 : 3.9,
      );
      stone.rotation.set(i * 0.4, i * 0.7, ang - Math.PI * 0.5);
      stone.castShadow = true;
      stone.receiveShadow = true;
      archGroup.add(stone);
    }
    // Natural layered talus boulder skirts blending both arch feet seamlessly into canyon terrain
    for (const side of [-1, 1]) {
      for (let b = 0; b < 4; b += 1) {
        const talus = new THREE.Mesh(blockGeo, b % 2 === 0 ? rockLight : rockDark);
        talus.position.set(side * (15.0 + b * 2.2), -2.4 - b * 0.9, (b - 1.5) * 2.4);
        talus.scale.set(5.4 - b * 0.5, 4.2, 5.2 - b * 0.4);
        talus.rotation.set(b * 0.5, b * 0.9, side * 0.3);
        talus.castShadow = true;
        talus.receiveShadow = true;
        archGroup.add(talus);
      }
    }
    const keyRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.26, 8, 24), mats.gold);
    keyRing.position.set(0, 15.2, 0);
    archGroup.add(keyRing);
    root.add(archGroup);
  }

  // Monument 10: Oasis Caravan Watchpost (112, 128)
  {
    const px = 112;
    const pz = 128;
    const py = sampleTerrainHeight(px, pz);
    const post = new THREE.Group();
    post.position.set(px, py, pz);
    addBox(post, 7.2, 0.8, 5.4, mats.redRock, 0, 0.3, 0);
    for (const sx of [-3.1, 3.1]) {
      for (const sz of [-2.2, 2.2]) {
        addBox(post, 0.35, 3.6, 0.35, mats.darkWood, sx, 2.1, sz);
      }
    }
    addBox(post, 7.8, 0.22, 5.8, new THREE.MeshStandardMaterial({ color: 0xe38a36, roughness: 0.72 }), 0, 4.0, 0, 0.08, 0, 0);
    addBox(post, 1.4, 1.1, 1.2, mats.wood, -1.8, 1.2, 0.6);
    addBox(post, 1.1, 0.9, 1.1, mats.wood, 1.6, 1.1, -0.5);
    const postLight = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), mats.lantern);
    postLight.position.set(0, 4.6, 0);
    post.add(postLight);
    root.add(post);
    colliders.push({ x: px, z: pz, r: 4.2 });
  }
}

export function buildFrostcrownCitadelAndFalls(root, mats, colliders, animated) {
  // Monument 12: Frostcrown Astrolabe Citadel (18, -182) with fluted marble columns & star-circle floor!
  {
    const cx = 18;
    const cz = -182;
    const cy = sampleTerrainHeight(cx, cz);
    const citadel = new THREE.Group();
    citadel.position.set(cx, cy, cz);

    for (let t = 0; t < 3; t += 1) {
      const tier = new THREE.Mesh(new THREE.CylinderGeometry(20.5 - t * 3.2, 22.0 - t * 3.2, 1.8, 28), mats.marble);
      tier.position.y = 0.6 + t * 1.65;
      tier.receiveShadow = true;
      tier.castShadow = true;
      citadel.add(tier);
    }

    // Glowing celestial ritual rune circle inlaid across the top marble dais!
    const runeMat = new THREE.MeshBasicMaterial({
      map: mats.runeCircleTex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const runeDisc = new THREE.Mesh(new THREE.CircleGeometry(15.2, 48), runeMat);
    runeDisc.rotation.x = -Math.PI / 2;
    runeDisc.position.y = 4.92;
    citadel.add(runeDisc);
    animated.citadelRuneDisc = runeDisc;

    // 12 Sculpted Columns (stepped plinth + fluted shaft + gilded collar + carved capital — zero ring clipping!)
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const px = Math.cos(a) * 14.4;
      const pz = Math.sin(a) * 14.4;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.96, 12.6, 14), mats.marble);
      col.position.set(px, 10.6, pz);
      col.castShadow = true;
      citadel.add(col);
      // Stepped base & gilded molding collar
      addBox(citadel, 2.5, 0.95, 2.5, mats.stone, px, 4.35, pz);
      addBox(citadel, 2.05, 0.55, 2.05, mats.marble, px, 5.05, pz);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.16, 8, 16), mats.gold);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(px, 16.45, pz);
      citadel.add(collar);
      addBox(citadel, 2.35, 0.72, 2.35, mats.marble, px, 17.0, pz);
      addBox(citadel, 2.6, 0.48, 2.6, mats.gold, px, 17.52, pz);
      if (i % 2 === 0) {
        const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), mats.lantern);
        brazier.position.set(px, 18.7, pz);
        citadel.add(brazier);
      }
    }

    const cornice = new THREE.Mesh(new THREE.TorusGeometry(14.4, 0.95, 12, 48), mats.gold);
    cornice.rotation.x = Math.PI / 2;
    cornice.position.y = 17.75;
    cornice.castShadow = true;
    citadel.add(cornice);

    // Suspended Astrolabe rings lifted cleanly above the temple cornice so zero clipping occurs!
    const astrolabeHub = new THREE.Group();
    astrolabeHub.position.y = 33.8;
    const rOuter = new THREE.Mesh(new THREE.TorusGeometry(13.2, 0.82, 16, 60), mats.gold);
    const rMid = new THREE.Mesh(new THREE.TorusGeometry(9.8, 0.65, 16, 52), mats.gold);
    const rInner = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.52, 16, 44), mats.gold);
    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(2.45, 28, 22),
      new THREE.MeshStandardMaterial({
        color: 0xffefad,
        emissive: 0xffc84a,
        emissiveIntensity: 1.55,
        roughness: 0.22,
      }),
    );
    const sunGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.goldGlowTex,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sunGlow.scale.set(14.5, 14.5, 1);
    astrolabeHub.add(rOuter, rMid, rInner, sunCore, sunGlow);
    citadel.add(astrolabeHub);
    animated.astrolabeRings.push(rOuter, rMid, rInner);

    const skyBeamMat = createSoftBeamMaterial(0xffe89c, 0.34);
    const skyBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.8, 128, 16, 1, true), skyBeamMat);
    skyBeam.position.y = 84;
    citadel.add(skyBeam);
    animated.citadelBeamMat = skyBeamMat;

    const summitLight = new THREE.PointLight(0xffdc82, 54, 125, 1.3);
    summitLight.position.y = 28;
    citadel.add(summitLight);
    animated.pointLights.push({ light: summitLight, base: 42, nightBoost: 44 });

    root.add(citadel);
    colliders.push({ x: cx, z: cz, r: 4.5 });
  }

  // Monument 5: Whispering Cataract Alpine Waterfall (-24, -92)
  {
    const fx = -24;
    const fz = -92;
    const fallsGroup = new THREE.Group();
    fallsGroup.position.set(fx, 0, fz);
    fallsGroup.rotation.y = 0.28;

    const fallMat = createWaterfallMaterial();
    animated.waterfallMat = fallMat;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 38, 8, 12), fallMat);
    sheet.position.set(0, 17.5, 4.5);
    sheet.rotation.x = -0.34;
    fallsGroup.add(sheet);

    const mistSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.whiteMistTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    mistSprite.position.set(0, 2.4, 10.2);
    mistSprite.scale.set(22, 10.5, 1);
    fallsGroup.add(mistSprite);
    root.add(fallsGroup);
  }

  // Monument 11: Frostgate Alpine Outpost (-32, -118)
  {
    const gx = -32;
    const gz = -118;
    const gy = sampleTerrainHeight(gx, gz);
    const camp = new THREE.Group();
    camp.position.set(gx, gy, gz);
    addBox(camp, 6.2, 4.2, 5.2, mats.plaster, -2.5, 2.1, -1.5);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 3.2, 4), mats.roofBlue);
    roof.position.set(-2.5, 5.8, -1.5);
    roof.rotation.y = Math.PI / 4;
    camp.add(roof);
    const campFire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.6, 6), new THREE.MeshBasicMaterial({ color: 0xffab3b }));
    campFire.position.set(2.4, 0.8, 1.8);
    camp.add(campFire);
    animated.fireFlames.push(campFire);
    root.add(camp);
    colliders.push({ x: gx - 2.5, z: gz - 1.5, r: 3.6 });
  }
}

export function buildSundialBeacons(root, mats, animated) {
  for (const ws of WAYSTONES) {
    const wy = sampleTerrainHeight(ws.x, ws.z);
    const sg = new THREE.Group();
    sg.position.set(ws.x, wy, ws.z);

    const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 4.0, 0.9, 10), mats.stone);
    dais.position.y = 0.4;
    dais.receiveShadow = true;
    sg.add(dais);

    addBox(sg, 0.85, 4.9, 0.85, mats.marble, -2.0, 2.6, 0, 0, 0, -0.09);
    addBox(sg, 0.85, 4.9, 0.85, mats.marble, 2.0, 2.6, 0, 0, 0, 0.09);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: ws.activated ? ws.color : 0x5c728a,
      emissive: ws.activated ? ws.color : 0x162436,
      emissiveIntensity: ws.activated ? 1.65 : 0.35,
      roughness: 0.18,
      metalness: 0.35,
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), crystalMat);
    crystal.scale.set(0.8, 1.65, 0.8);
    crystal.position.y = 3.7;
    crystal.castShadow = true;
    sg.add(crystal);

    // Subtle localized halo spire (replaces distracting full-height vertical stripe tearing across mountains!)
    const beamMat = createSoftBeamMaterial(ws.color, ws.activated ? 0.22 : 0.06);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 1.05, 24, 12, 1, true), beamMat);
    beam.position.y = 14;
    sg.add(beam);

    const haloMat = new THREE.MeshBasicMaterial({
      color: ws.color,
      transparent: true,
      opacity: ws.activated ? 0.82 : 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(2.3, 3.05, 24), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.96;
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
}

export function buildRoadsideWayfinders(root, mats, animated) {
  const signSpots = [
    { x: -146.0, z: 138.0, ry: 0.45 },
    { x: -148.0, z: 54.0, ry: 0.05 },
    { x: 16.0, z: 16.0, ry: 0.8 },
    { x: 102.0, z: 48.0, ry: -0.45 },
    { x: 10.0, z: -84.0, ry: 0.1 },
    { x: -138.0, z: -92.0, ry: 1.2 },
  ];
  for (const sp of signSpots) {
    const sy = sampleTerrainHeight(sp.x, sp.z);
    if (sy < 1.2) continue;
    const post = new THREE.Group();
    post.position.set(sp.x, sy, sp.z);
    post.rotation.y = sp.ry;
    addBox(post, 0.26, 3.3, 0.26, mats.darkWood, 0, 1.65, 0);
    addBox(post, 1.85, 0.4, 0.12, mats.wood, 0.65, 2.8, 0.08, 0, 0.2, 0);
    addBox(post, 1.65, 0.4, 0.12, mats.wood, -0.58, 2.25, -0.08, 0, -0.4, 0);
    const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.lantern);
    glow.position.set(1.35, 2.45, 0.2);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), mats.banner);
    flag.position.set(0.55, 3.1, 0);
    post.add(glow, flag);
    animated.flags.push({ mesh: flag, phase: sp.x * 0.13 });
    root.add(post);
  }

  for (let r = 0; r < ROAD_NETWORK.length; r += 1) {
    const path = ROAD_NETWORK[r];
    for (let i = 0; i < path.length - 1; i += 1) {
      const [ax, az] = path[i];
      const [bx, bz] = path[i + 1];
      const segLen = Math.hypot(bx - ax, bz - az);
      const count = Math.max(1, Math.floor(segLen / 34));
      const nx = -(bz - az) / Math.max(1, segLen);
      const nz = (bx - ax) / Math.max(1, segLen);
      for (let k = 1; k <= count; k += 1) {
        const t = k / (count + 1);
        const side = (k + i) % 2 === 0 ? 1 : -1;
        const lx = lerp(ax, bx, t) + nx * 4.5 * side;
        const lz = lerp(az, bz, t) + nz * 4.5 * side;
        if (lx < -148 && lz > 154) continue;
        const ly = sampleTerrainHeight(lx, lz);
        if (ly < 2.2) continue;
        const lamp = new THREE.Group();
        lamp.position.set(lx, ly, lz);
        addBox(lamp, 0.46, 2.35, 0.46, mats.stone, 0, 1.18, 0);
        const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mats.lantern);
        bulb.position.y = 2.6;
        lamp.add(bulb);
        root.add(lamp);
      }
    }
  }
}

export function buildLandmarksAndVillage(scene) {
  const root = new THREE.Group();
  root.name = 'SolmereLandmarks';
  scene.add(root);

  const colliders = [];
  const animated = {
    windmillBlades: null,
    lighthouseBeam: null,
    waterfallMat: null,
    citadelBeamMat: null,
    citadelRuneDisc: null,
    astrolabeRings: [],
    obeliskRings: [],
    shrines: [],
    lanternMaterials: [],
    pointLights: [],
    fireFlames: [],
    embers: [],
    smokePuffs: [],
    boats: [],
    flags: [],
  };

  const mats = {
    plaster: new THREE.MeshStandardMaterial({ map: createTimberWallTexture(), roughness: 0.84 }),
    stone: new THREE.MeshStandardMaterial({ map: createStoneTexture(), roughness: 0.88 }),
    darkStone: new THREE.MeshStandardMaterial({ color: 0x626b75, roughness: 0.92 }),
    marble: new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.56, metalness: 0.05 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x70482b, roughness: 0.86 }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x452b1a, roughness: 0.88 }),
    roofRed: new THREE.MeshStandardMaterial({ map: createRoofTileTexture('#c94d34', '#943322'), roughness: 0.76 }),
    roofBlue: new THREE.MeshStandardMaterial({ map: createRoofTileTexture('#2b618f', '#1c4366'), roughness: 0.76 }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xf4c54e, roughness: 0.28, metalness: 0.82, emissive: 0x4a2f06, emissiveIntensity: 0.36,
    }),
    redRock: new THREE.MeshStandardMaterial({ color: 0xc45a33, roughness: 0.9 }),
    sailCloth: new THREE.MeshStandardMaterial({ color: 0xf9f1dc, roughness: 0.72, side: THREE.DoubleSide }),
    windmillSail: new THREE.MeshStandardMaterial({ map: createWindmillSailTexture(), roughness: 0.72, side: THREE.DoubleSide }),
    banner: new THREE.MeshStandardMaterial({ color: 0xde4738, roughness: 0.68, side: THREE.DoubleSide }),
    window: new THREE.MeshStandardMaterial({
      map: createMullionWindowTexture(),
      emissive: 0xffa638,
      emissiveMap: createMullionWindowTexture(),
      emissiveIntensity: 0.52,
      roughness: 0.3,
      metalness: 0.12,
    }),
    lantern: new THREE.MeshStandardMaterial({
      color: 0xfff3c4, emissive: 0xffb840, emissiveIntensity: 1.15, roughness: 0.22,
    }),
    goldGlowTex: createGlowHaloTexture('#fffbe0', 'rgba(255,210,88,0.5)'),
    whiteMistTex: createGlowHaloTexture('#ffffff', 'rgba(215,244,255,0.45)'),
    runeCircleTex: createRuneCircleTexture(),
  };
  animated.lanternMaterials.push(mats.lantern);

  buildHearthwindVillage(root, mats, colliders, animated);
  buildStoneViaducts(root, mats);
  buildLumenLighthouse(root, mats, colliders, animated);
  buildWealdSanctuaries(root, mats, colliders);
  buildCinderMonuments(root, mats, colliders, animated);
  buildFrostcrownCitadelAndFalls(root, mats, colliders, animated);
  buildSundialBeacons(root, mats, animated);
  buildRoadsideWayfinders(root, mats, animated);

  function setShrineActivated(shrineId) {
    const entry = animated.shrines.find((s) => s.id === shrineId);
    if (!entry) return;
    entry.activated = true;
    entry.crystalMat.color.setHex(entry.color);
    entry.crystalMat.emissive.setHex(entry.color);
    entry.crystalMat.emissiveIntensity = 1.85;
    if (entry.beamMat.uniforms) entry.beamMat.uniforms.uOpacity.value = 0.26;
    entry.haloMat.opacity = 0.88;
  }

  function triggerVictoryRadiance() {
    if (animated.citadelBeamMat?.uniforms) {
      animated.citadelBeamMat.uniforms.uOpacity.value = 0.68;
    }
    for (const sh of animated.shrines) {
      if (sh.beamMat.uniforms) sh.beamMat.uniforms.uOpacity.value = 0.36;
    }
  }

  function update(dt, elapsed, lampGlow) {
    if (animated.windmillBlades) animated.windmillBlades.rotation.z = -elapsed * 0.72;
    if (animated.lighthouseBeam) animated.lighthouseBeam.rotation.y += dt * 0.42;
    if (animated.waterfallMat) animated.waterfallMat.uniforms.uTime.value = elapsed;
    if (animated.citadelRuneDisc) animated.citadelRuneDisc.rotation.z = elapsed * 0.24;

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
      sh.crystal.position.y = 3.7 + Math.sin(elapsed * 2.0 + i) * 0.3;
      sh.halo.rotation.z = elapsed * 0.45;
    }
    for (let i = 0; i < animated.fireFlames.length; i += 1) {
      const f = animated.fireFlames[i];
      f.scale.set(1, 0.86 + Math.sin(elapsed * 11 + i * 2.1) * 0.18, 1);
    }
    for (let i = 0; i < animated.embers.length; i += 1) {
      const e = animated.embers[i];
      const cycle = (elapsed * 0.85 + e.phase) % 3.2;
      e.mesh.position.y = 0.8 + cycle * 1.45;
      e.mesh.position.x = Math.cos(e.angle + elapsed * 1.6) * (0.25 + cycle * 0.22);
      e.mesh.position.z = Math.sin(e.angle + elapsed * 1.6) * (0.25 + cycle * 0.22);
      e.mesh.scale.setScalar(Math.max(0.2, 1 - cycle / 3.2));
    }
    for (let i = 0; i < animated.smokePuffs.length; i += 1) {
      const sm = animated.smokePuffs[i];
      sm.mesh.position.y = sm.baseY + Math.sin(elapsed * 1.1 + sm.phase) * 0.45;
    }
    for (let i = 0; i < animated.boats.length; i += 1) {
      const b = animated.boats[i];
      b.group.position.y = 0.14 + Math.sin(elapsed * 1.8 + b.phase) * 0.14;
      b.group.rotation.z = Math.sin(elapsed * 1.4 + b.phase) * 0.06;
    }
    for (let i = 0; i < animated.flags.length; i += 1) {
      animated.flags[i].mesh.rotation.y = Math.sin(elapsed * 3.8 + animated.flags[i].phase) * 0.25;
    }
    for (let i = 0; i < animated.lanternMaterials.length; i += 1) {
      animated.lanternMaterials[i].emissiveIntensity = 0.65 + lampGlow * 1.05;
    }
    const warmWindow = Math.max(0.32, lampGlow * 0.72);
    mats.window.emissiveIntensity = warmWindow;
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
    triggerVictoryRadiance,
    update,
  };
}
