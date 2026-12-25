// Third-person explorer character (flowing gold-trimmed cape, sculpted Sunwing glider with
// twin sky-stream ribbons, ritual/glide hero poses, grounded shadow, prism blade) and
// streamlined Zephyr Skiff hover-sail craft with glowing hydro-thrusters, spray droplets & wake.

import * as THREE from 'three';
import { WATER_LEVEL, WORLD_HALF } from './config.js';
import { clamp, lerp, lerpAngle } from './noise-math.js';
import { sampleTerrainNormal, sampleWalkableHeight } from './world-terrain.js';

function createCapeTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, '#c8332b');
  grad.addColorStop(0.68, '#b02422');
  grad.addColorStop(1, '#841618');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 192);

  ctx.fillStyle = '#f2c75c';
  ctx.fillRect(0, 174, 128, 10);
  ctx.fillRect(0, 0, 6, 192);
  ctx.fillRect(122, 0, 6, 192);
  ctx.strokeStyle = '#f5d276';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(64, 114, 20, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 20, 114 + Math.sin(a) * 20);
    ctx.lineTo(64 + Math.cos(a) * 30, 114 + Math.sin(a) * 30);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGliderWingTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 128);
  g.addColorStop(0, '#fff4cf');
  g.addColorStop(0.55, '#f2c45a');
  g.addColorStop(1, '#d45a36');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);

  // Feather-like golden sun-ribs & glowing azure wind edge
  ctx.strokeStyle = '#804a14';
  ctx.lineWidth = 4;
  for (let i = 1; i <= 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(i * 48, 124);
    ctx.stroke();
  }
  ctx.fillStyle = '#5ef2ff';
  ctx.fillRect(0, 118, 256, 10);
  ctx.fillStyle = '#ffdf78';
  ctx.fillRect(0, 0, 256, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSunSailTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#e34b34');
  g.addColorStop(0.55, '#c93326');
  g.addColorStop(1, '#9e201c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#f7e5b4';
  ctx.fillRect(0, 18, 256, 12);
  ctx.fillRect(0, 224, 256, 14);
  ctx.fillStyle = '#ecc054';
  ctx.fillRect(0, 32, 256, 5);
  ctx.fillRect(0, 217, 256, 5);

  ctx.save();
  ctx.translate(128, 126);
  ctx.strokeStyle = '#ffdf78';
  ctx.fillStyle = '#ffdf78';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const len = i % 2 === 0 ? 64 : 50;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const WAKE_SHADER_MAT = () => new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uIntensity: { value: 1.0 },
    uColor: { value: new THREE.Color(0xf6fdff) },
    uAccent: { value: new THREE.Color(0x52ebff) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uIntensity;
    uniform vec3 uColor;
    uniform vec3 uAccent;
    varying vec2 vUv;
    void main() {
      float along = vUv.y;
      float side = abs(vUv.x - 0.5) * 2.0;
      // Softly feathered organic churned V-wake & turquoise hydro-plume (no rigid plastic edges!)
      float waveJitter = sin(along * 26.0 - uTime * 11.0) * 0.06;
      float vArm = smoothstep(0.32 + waveJitter, 0.68, side) * (1.0 - smoothstep(0.76, 0.98, side));
      float innerWash = (1.0 - smoothstep(0.0, 0.55, side)) * 0.58 * along;
      float froth = sin(along * 34.0 - uTime * 12.0 + side * 14.0) * 0.22
                  + cos(along * 52.0 - uTime * 16.0 - side * 11.0) * 0.16 + 0.72;
      float foam = vArm * froth * 1.18 + innerWash * froth;
      float fadeTail = smoothstep(0.02, 0.52, along) * smoothstep(1.0, 0.9, along);
      float alpha = clamp(foam * fadeTail * uIntensity, 0.0, 0.94);
      if (alpha < 0.025) discard;
      vec3 col = mix(uAccent, uColor, clamp(vArm * 0.85 + 0.48, 0.0, 1.0));
      gl_FragColor = vec4(col, alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
});

function buildFlowingCapeGeometry() {
  const geo = new THREE.PlaneGeometry(0.96, 1.34, 6, 9);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = (0.67 - y) / 1.34;
    const widthScale = 0.56 + t * 0.82;
    const sweepBack = -(t * t * 0.54 + t * 0.14);
    const foldWave = Math.cos(x * 7.5) * 0.065 * t;
    pos.setXYZ(i, x * widthScale, -t * 1.26, sweepBack + foldWave);
  }
  geo.computeVertexNormals();
  return geo;
}

// Swept curved avian wing panel for the Sunwing Glider
function buildSweptWingGeometry(side) {
  const geo = new THREE.PlaneGeometry(2.85, 1.35, 8, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const u = (pos.getX(i) + 1.425) / 2.85; // 0 root -> 1 wingtip
    const v = pos.getY(i); // -0.675 trailing -> +0.675 leading
    const span = u * 2.85 * side;
    const chordScale = 1.0 - Math.pow(u, 1.45) * 0.58;
    const sweepBack = -Math.pow(u, 1.6) * 0.95;
    const camber = Math.sin(u * Math.PI * 0.85) * 0.24 - Math.abs(v) * 0.08;
    const archY = Math.sin(u * Math.PI * 0.72) * 0.34;
    pos.setXYZ(i, span, archY + camber, v * chordScale + sweepBack);
  }
  geo.computeVertexNormals();
  return geo;
}

// Soft gradient alpha texture for feathered glider wind-ribbons (zero harsh white wire lines!)
function createRibbonFadeTexture() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, 'rgba(210, 248, 255, 0.56)');
  g.addColorStop(0.35, 'rgba(135, 232, 255, 0.36)');
  g.addColorStop(0.75, 'rgba(135, 224, 255, 0.12)');
  g.addColorStop(1.0, 'rgba(135, 224, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Radial feathered sea-spray mist texture (replaces solid low-poly white balls!)
function createSprayMistTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.82)');
  g.addColorStop(0.42, 'rgba(225, 248, 255, 0.44)');
  g.addColorStop(0.78, 'rgba(190, 238, 255, 0.12)');
  g.addColorStop(1.0, 'rgba(190, 238, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Flowing translucent sky-current ribbon trailing gently behind each Sunwing glider tip
function buildWingRibbonGeometry() {
  const geo = new THREE.PlaneGeometry(0.16, 3.6, 1, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i); // -1.8..+1.8
    const t = (1.8 - y) / 3.6; // 0 at wingtip -> 1 trailing behind
    const taper = 1.0 - t * 0.85;
    const sway = Math.sin(t * Math.PI * 2.0) * 0.14 * t;
    pos.setXYZ(i, x * taper + sway, -t * 0.65 - t * t * 0.35, -t * 3.6);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildExplorerRig() {
  const group = new THREE.Group();
  group.name = 'ExplorerKaelen';

  const matBoot = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.86 });
  const matPants = new THREE.MeshStandardMaterial({ color: 0x24384f, roughness: 0.84 });
  const matTunic = new THREE.MeshStandardMaterial({ color: 0xf2e9d6, roughness: 0.74 });
  const matCape = new THREE.MeshStandardMaterial({
    map: createCapeTexture(),
    roughness: 0.66,
    side: THREE.DoubleSide,
  });
  const matSkin = new THREE.MeshStandardMaterial({ color: 0xf2c9a2, roughness: 0.62 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xf4c553, roughness: 0.28, metalness: 0.8 });
  const matHat = new THREE.MeshStandardMaterial({ color: 0x1d3f66, roughness: 0.74 });
  const matLeather = new THREE.MeshStandardMaterial({ color: 0x6b4428, roughness: 0.84 });
  const matBlade = new THREE.MeshStandardMaterial({
    color: 0xb6fbff,
    emissive: 0x4ae6ff,
    emissiveIntensity: 1.75,
    roughness: 0.14,
    metalness: 0.55,
  });

  // Ground contact shadow disc (eliminates floating figure illusion on sunny stone/grass)
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 18),
    new THREE.MeshBasicMaterial({ color: 0x0a1322, transparent: true, opacity: 0.34, depthWrite: false }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.04;
  group.add(contactShadow);

  // Articulated legs with boots
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.2, 0.96, 0);
  const legGeo = new THREE.CapsuleGeometry(0.135, 0.54, 5, 10);
  const lLegMesh = new THREE.Mesh(legGeo, matPants);
  lLegMesh.position.y = -0.35;
  lLegMesh.castShadow = true;
  const bootGeo = new THREE.BoxGeometry(0.23, 0.24, 0.39);
  const lBoot = new THREE.Mesh(bootGeo, matBoot);
  lBoot.position.set(0, -0.79, 0.06);
  lBoot.castShadow = true;
  leftLeg.add(lLegMesh, lBoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.2, 0.96, 0);
  const rLegMesh = new THREE.Mesh(legGeo, matPants);
  rLegMesh.position.y = -0.35;
  rLegMesh.castShadow = true;
  const rBoot = new THREE.Mesh(bootGeo, matBoot);
  rBoot.position.set(0, -0.79, 0.06);
  rBoot.castShadow = true;
  rightLeg.add(rLegMesh, rBoot);

  const torso = new THREE.Group();
  torso.position.y = 1.04;
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.84, 12), matTunic);
  chest.position.y = 0.42;
  chest.castShadow = true;
  torso.add(chest);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.3, 0.14, 12), matLeather);
  belt.position.y = 0.08;
  torso.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.08), matGold);
  buckle.position.set(0, 0.08, 0.29);
  torso.add(buckle);

  const scrollTube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.44, 8), matLeather);
  scrollTube.rotation.z = 0.85;
  scrollTube.position.set(0.26, 0.12, -0.2);
  torso.add(scrollTube);
  const lantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.12, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe484 }),
  );
  lantern.position.set(-0.32, 0.12, 0.15);
  torso.add(lantern);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.095, 8, 16), matCape);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.84;
  torso.add(scarf);

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.85, -0.22);
  const capeMesh = new THREE.Mesh(buildFlowingCapeGeometry(), matCape);
  capeMesh.castShadow = true;
  capePivot.add(capeMesh);
  torso.add(capePivot);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.03;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), matSkin);
  head.castShadow = true;
  headGroup.add(head);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.055, 16), matHat);
  brim.position.y = 0.18;
  brim.rotation.x = -0.06;
  brim.castShadow = true;
  headGroup.add(brim);
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.28, 0.08, 14), matGold);
  hatBand.position.y = 0.24;
  headGroup.add(hatBand);
  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.52, 14), matHat);
  hatCone.position.set(0, 0.48, -0.05);
  hatCone.rotation.x = -0.22;
  hatCone.castShadow = true;
  headGroup.add(hatCone);
  torso.add(headGroup);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.4, 0.74, 0);
  const armGeo = new THREE.CapsuleGeometry(0.105, 0.44, 5, 8);
  const lArmMesh = new THREE.Mesh(armGeo, matTunic);
  lArmMesh.position.y = -0.26;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.4, 0.74, 0);
  const rArmMesh = new THREE.Mesh(armGeo, matTunic);
  rArmMesh.position.y = -0.26;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);

  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -0.54, 0.16);
  swordGroup.rotation.x = Math.PI * 0.42;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 6), matGold);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.065, 0.08), matGold);
  guard.position.y = 0.14;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 0.045), matBlade);
  blade.position.y = 0.78;
  swordGroup.add(hilt, guard, blade);
  rightArm.add(swordGroup);
  torso.add(rightArm);

  // Sculpted Swept Sunwing Glider + softly feathered wingtip sky-ribbons
  const glider = new THREE.Group();
  glider.position.set(0, 1.48, -0.08);
  const wingMat = new THREE.MeshStandardMaterial({
    map: createGliderWingTexture(),
    emissive: 0x8f5d14,
    emissiveIntensity: 0.36,
    roughness: 0.44,
    side: THREE.DoubleSide,
  });
  const wingL = new THREE.Mesh(buildSweptWingGeometry(-1), wingMat);
  wingL.castShadow = true;
  const wingR = new THREE.Mesh(buildSweptWingGeometry(1), wingMat);
  wingR.castShadow = true;
  const centerCrest = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 18), matGold);
  centerCrest.position.set(0, 0.28, 0.06);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.2, 8), matGold);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, -0.18, 0.15);

  const ribbonMat = new THREE.MeshBasicMaterial({
    map: createRibbonFadeTexture(),
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ribbonGeo = buildWingRibbonGeometry();
  const ribbonL = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonL.position.set(-2.78, 0.18, -0.9);
  const ribbonR = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonR.position.set(2.78, 0.18, -0.9);
  glider.add(wingL, wingR, centerCrest, bar, ribbonL, ribbonR);
  glider.visible = false;
  torso.add(glider);

  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 2.35, 22, 1, -Math.PI * 0.45, Math.PI * 0.9),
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
    contactShadow,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    swordGroup,
    torso,
    headGroup,
    capePivot,
    glider,
    ribbonL,
    ribbonR,
    slashArc,
  };
}

export function buildZephyrSkiff() {
  const group = new THREE.Group();
  group.name = 'ZephyrSkiff';

  const matHull = new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.34, metalness: 0.2 });
  const matWoodDeck = new THREE.MeshStandardMaterial({ color: 0x875632, roughness: 0.7 });
  const matTrim = new THREE.MeshStandardMaterial({ color: 0xf0be4a, roughness: 0.26, metalness: 0.84 });
  const matAccent = new THREE.MeshStandardMaterial({ color: 0x1b588c, roughness: 0.4, metalness: 0.3 });
  const matSail = new THREE.MeshStandardMaterial({
    map: createSunSailTexture(),
    roughness: 0.54,
    side: THREE.DoubleSide,
  });
  const matPennant = new THREE.MeshStandardMaterial({ color: 0xffd15c, roughness: 0.5, side: THREE.DoubleSide });
  const matGlow = new THREE.MeshBasicMaterial({ color: 0x5ef2ff });

  const hullLower = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.72, 4.4, 10), matAccent);
  hullLower.rotation.x = Math.PI / 2;
  hullLower.scale.set(1.05, 1.0, 0.45);
  hullLower.position.set(0, 0.46, 0.0);
  hullLower.castShadow = true;
  group.add(hullLower);

  const hullDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.05, 4.3, 10), matHull);
  hullDeck.rotation.x = Math.PI / 2;
  hullDeck.scale.set(1.08, 1.0, 0.26);
  hullDeck.position.set(0, 0.78, 0.0);
  hullDeck.castShadow = true;
  hullDeck.receiveShadow = true;
  group.add(hullDeck);

  const deckPlanks = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.1, 3.3), matWoodDeck);
  deckPlanks.position.set(0, 0.92, -0.15);
  group.add(deckPlanks);

  const prow = new THREE.Mesh(new THREE.ConeGeometry(1.26, 2.95, 8), matHull);
  prow.rotation.x = Math.PI / 2;
  prow.scale.set(1.0, 1.0, 0.42);
  prow.position.set(0, 0.68, 3.25);
  prow.castShadow = true;
  group.add(prow);

  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 1.85, 8), matTrim);
  bowsprit.rotation.x = Math.PI / 2 - 0.18;
  bowsprit.position.set(0, 0.96, 4.1);
  group.add(bowsprit);

  const crest = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 8, 18), matTrim);
  crest.position.set(0, 1.14, 2.55);
  group.add(crest);
  const headlight = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), matGlow);
  headlight.position.set(0, 1.14, 2.62);
  group.add(headlight);

  // Twin swept hydro-turbine pods with sleek translucent thruster plumes
  const thrusterPlumes = [];
  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0x6eeeff,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 3.4), matHull);
    fin.position.set(s * 1.25, 0.74, -0.2);
    fin.rotation.z = -s * 0.18;
    fin.castShadow = true;
    group.add(fin);

    const trimRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 4.5), matTrim);
    trimRail.position.set(s * 1.18, 0.98, 0.15);
    group.add(trimRail);

    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.9, 12), matAccent);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(s * 1.56, 0.54, -0.95);
    pod.castShadow = true;
    group.add(pod);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.065, 8, 18), matGlow);
    ring.position.set(s * 1.56, 0.54, -1.9);
    group.add(ring);

    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.8, 10), plumeMat);
    plume.rotation.x = -Math.PI / 2;
    plume.position.set(s * 1.56, 0.54, -3.3);
    group.add(plume);
    thrusterPlumes.push(plume);
  }

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.52, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x9cf0ff, transparent: true, opacity: 0.55, roughness: 0.12 }),
  );
  windshield.position.set(0, 1.28, 1.28);
  windshield.rotation.x = -0.58;
  group.add(windshield);

  const cargoMesh = new THREE.Group();
  cargoMesh.position.set(-0.56, 1.26, -1.25);
  const cWood = new THREE.MeshStandardMaterial({ color: 0xb56b2e, roughness: 0.68 });
  const cBox = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.72, 0.96), cWood);
  cBox.castShadow = true;
  const cBand = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 1.02), matTrim);
  cBand.position.y = 0.08;
  const cGem = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 1.04), matGlow);
  cGem.position.y = 0.08;
  cargoMesh.add(cBox, cBand, cGem);
  cargoMesh.visible = false;
  group.add(cargoMesh);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.85, 8), matTrim);
  mast.position.set(0.68, 2.95, -0.55);
  mast.rotation.x = -0.18;
  mast.rotation.z = -0.08;
  mast.castShadow = true;
  group.add(mast);

  const sailPivot = new THREE.Group();
  sailPivot.position.set(0.72, 3.45, -0.62);
  sailPivot.rotation.y = -0.32;
  const sailGeo = new THREE.PlaneGeometry(2.9, 2.75, 8, 6);
  const sp = sailGeo.attributes.position;
  for (let i = 0; i < sp.count; i += 1) {
    const sx = sp.getX(i);
    const sy = sp.getY(i);
    const topFrac = (sy + 1.375) / 2.75;
    const taper = 0.74 + topFrac * 0.34;
    const billow = Math.cos((sx / 1.45) * 1.35) * 0.58 + Math.sin(topFrac * Math.PI) * 0.24;
    sp.setXYZ(i, sx * taper, sy, billow);
  }
  sailGeo.computeVertexNormals();
  const sailMain = new THREE.Mesh(sailGeo, matSail);
  sailMain.castShadow = true;
  sailPivot.add(sailMain);
  group.add(sailPivot);

  const pennant = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.38, 4, 1), matPennant);
  pennant.position.set(0.85, 5.2, -1.7);
  pennant.rotation.y = Math.PI * 0.5;
  group.add(pennant);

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
  hoverRing.position.set(0, 0.14, -0.2);
  group.add(hoverRing);

  // Feathered V-shaped hydro-wake fan lifted cleanly onto sea surface even while bow pitches up at speed!
  const wakeMat = WAKE_SHADER_MAT();
  const wakeGeo = new THREE.PlaneGeometry(17.5, 28.0, 16, 16);
  wakeGeo.rotateX(-Math.PI / 2);
  const wp = wakeGeo.attributes.position;
  for (let i = 0; i < wp.count; i += 1) {
    const wx = wp.getX(i);
    const wz = wp.getZ(i);
    const along = (wz + 14.0) / 28.0;
    const fanWidth = 0.15 + (1.0 - along) * 1.1;
    wp.setX(i, wx * fanWidth);
  }
  wakeGeo.computeVertexNormals();
  const wakeFan = new THREE.Mesh(wakeGeo, wakeMat);
  wakeFan.position.set(0, 0.12, -14.8);
  wakeFan.rotation.x = 0.06;
  wakeFan.renderOrder = 8;
  wakeFan.visible = false;
  group.add(wakeFan);

  // Feathered radial sea-spray mist sprites (individual materials so every droplet keeps its own fade!)
  const sprayGroup = new THREE.Group();
  const sprayTex = createSprayMistTexture();
  const sprayDrops = [];
  for (let i = 0; i < 18; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const mat = new THREE.SpriteMaterial({
      map: sprayTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const m = new THREE.Sprite(mat);
    sprayGroup.add(m);
    sprayDrops.push({ mesh: m, mat, side, seed: i * 0.47 });
  }
  sprayGroup.visible = false;
  group.add(sprayGroup);

  return {
    group,
    sailPivot,
    pennant,
    hoverRing,
    cargoMesh,
    thrusterPlumes,
    wakeFan,
    wakeMat,
    sprayGroup,
    sprayDrops,
  };
}

export function createPlayerAndVehicle(scene, colliders) {
  const explorer = buildExplorerRig();
  const skiff = buildZephyrSkiff();
  scene.add(explorer.group);
  scene.add(skiff.group);

  // Spawn slightly left on Hearthwind Overlook path so Explorer stands cleanly on left-third without touching lighthouse base
  const startX = -154.2;
  const startZ = 171.2;
  const startY = sampleWalkableHeight(startX, startZ).y;

  const state = {
    x: startX,
    y: startY,
    z: startZ,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: 2.52,
    speed: 0,
    grounded: true,
    gliding: false,
    inVehicle: false,
    carryingCargo: false,
    heroPose: null,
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
      // Docked naturally at Suncrest Harbor pier below (never blocks the starting overlook vista; press [V] to summon!)
      x: -88.5,
      y: sampleWalkableHeight(-88.5, 98.0).y + 0.55,
      z: 98.0,
      vx: 0,
      vz: 0,
      facing: 1.05,
      speed: 0,
      overWater: false,
      roll: 0,
    },
  };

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
    state.heroPose = null;
    state.skiff.vx = state.vx * 0.5;
    state.skiff.vz = state.vz * 0.5;
    return true;
  }

  function dismountSkiff() {
    if (!state.inVehicle) return false;
    const surf = sampleWalkableHeight(state.skiff.x, state.skiff.z);
    if (surf.y < WATER_LEVEL - 0.5) return false;
    state.inVehicle = false;
    const sideAngle = state.skiff.facing + Math.PI / 2;
    const resolved = resolveWorldCollisions(
      state.skiff.x + Math.sin(sideAngle) * 2.5,
      state.skiff.z + Math.cos(sideAngle) * 2.5,
      0.8,
    );
    state.x = resolved.x;
    state.z = resolved.z;
    state.y = sampleWalkableHeight(state.x, state.z).y;
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.skiff.vx *= 0.25;
    state.skiff.vz *= 0.25;
    return true;
  }

  function toggleVehicle() {
    return state.inVehicle ? dismountSkiff() : mountSkiff(true);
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

  function updateSpray(elapsed, speed) {
    const active = state.skiff.overWater && speed > 5;
    skiff.sprayGroup.visible = active;
    if (!active) return;
    for (let i = 0; i < skiff.sprayDrops.length; i += 1) {
      const d = skiff.sprayDrops[i];
      const t = (elapsed * 2.4 + d.seed) % 1.0;
      const spread = 1.4 + t * 3.1;
      const back = 0.4 - t * 6.8;
      const arcY = 0.05 + Math.sin(t * Math.PI) * 0.85;
      const sz = (1.1 + t * 1.65) * clamp(speed / 30, 0.75, 1.35);
      d.mesh.position.set(d.side * spread, arcY, back);
      d.mesh.scale.set(sz, sz * 0.72, 1);
      d.mat.opacity = Math.sin(t * Math.PI) * 0.56;
    }
  }

  function applyHeroPoseVisuals(pose, elapsed) {
    explorer.torso.rotation.set(0, 0, 0);
    explorer.headGroup.rotation.set(0, 0, 0);
    explorer.glider.rotation.set(0, 0, 0);
    explorer.glider.visible = false;
    explorer.contactShadow.visible = true;

    if (pose === 'glide') {
      // Sweeping heroic Sunwing Glider dive: wing pitched up to show full sun-feathered canopy & crimson cape clearly!
      explorer.glider.visible = true;
      explorer.glider.rotation.set(-0.34, 0, 0);
      explorer.contactShadow.visible = false;
      explorer.torso.rotation.set(0.36, 0.08, -0.08);
      explorer.leftLeg.rotation.x = 0.74;
      explorer.rightLeg.rotation.x = 0.28;
      explorer.leftArm.rotation.set(-2.55, 0, -0.18);
      explorer.rightArm.rotation.set(-2.55, 0, 0.18);
      explorer.swordGroup.visible = false;
      explorer.capePivot.rotation.set(0.42 + Math.sin(elapsed * 6.5) * 0.06, 0, 0.14);
    } else if (pose === 'overlook') {
      explorer.leftLeg.rotation.x = -0.38;
      explorer.rightLeg.rotation.x = 0.32;
      explorer.torso.rotation.y = -0.24;
      explorer.leftArm.rotation.set(-0.25, 0, -0.28);
      explorer.rightArm.rotation.set(-0.52, 0, 0.24);
      explorer.swordGroup.visible = false;
      explorer.capePivot.rotation.set(0.52 + Math.sin(elapsed * 3.5) * 0.06, 0, 0.16);
    } else if (pose === 'dialogue') {
      explorer.leftLeg.rotation.x = -0.18;
      explorer.rightLeg.rotation.x = 0.15;
      explorer.torso.rotation.y = 0.12;
      explorer.leftArm.rotation.set(-0.35, 0, -0.16);
      explorer.rightArm.rotation.set(-0.55, 0, 0.22);
      explorer.swordGroup.visible = false;
      explorer.capePivot.rotation.set(0.26, 0, 0.06);
    } else if (pose === 'ritual' || pose === 'summit') {
      // Heroic Astrolabe awakening stance: raising glowing Prism Blade aloft with billowing cape!
      explorer.leftLeg.rotation.x = -0.32;
      explorer.rightLeg.rotation.x = 0.28;
      explorer.torso.rotation.set(-0.08, 0.14, 0);
      explorer.headGroup.rotation.x = -0.22;
      explorer.leftArm.rotation.set(-0.35, 0, -0.38);
      explorer.rightArm.rotation.set(-2.35, 0, 0.32);
      explorer.swordGroup.visible = true;
      explorer.capePivot.rotation.set(0.66 + Math.sin(elapsed * 4.5) * 0.07, 0, -0.14);
    }
  }

  function syncVisuals(elapsed = 0) {
    const sk = state.skiff;
    skiff.cargoMesh.visible = Boolean(state.carryingCargo);
    skiff.wakeMat.uniforms.uTime.value = elapsed;

    const showThrusters = state.inVehicle && (sk.speed > 8 || state.boostActive);
    for (const p of skiff.thrusterPlumes) {
      p.visible = showThrusters;
      if (showThrusters) {
        const stretch = (state.boostActive ? 1.45 : 0.85) + Math.sin(elapsed * 22) * 0.18;
        p.scale.set(1, stretch, 1);
      }
    }

    if (state.inVehicle) {
      const bank = sk.roll ?? -0.18;
      skiff.group.position.set(sk.x, sk.y, sk.z);
      skiff.group.rotation.set(-0.06, sk.facing, bank);
      skiff.wakeFan.visible = sk.overWater && sk.speed > 4;
      skiff.wakeMat.uniforms.uIntensity.value = clamp(sk.speed / 22, 0.55, 1.25);
      updateSpray(elapsed, sk.speed);
      explorer.swordGroup.visible = false;
      explorer.contactShadow.visible = false;
      explorer.group.position.set(sk.x - Math.cos(sk.facing) * 0.12, sk.y + 0.62, sk.z + Math.sin(sk.facing) * 0.12);
      explorer.group.rotation.set(-0.06, sk.facing, bank * 0.75);
      explorer.torso.rotation.set(0, 0, 0);
      explorer.leftLeg.rotation.x = -1.0;
      explorer.rightLeg.rotation.x = -1.0;
      explorer.leftArm.rotation.set(-0.78, 0, 0);
      explorer.rightArm.rotation.set(-0.78, 0, 0);
      explorer.glider.visible = false;
      explorer.capePivot.rotation.set(0.76 + Math.sin(elapsed * 8) * 0.08, 0, -0.12);
    } else {
      explorer.group.position.set(state.x, state.y, state.z);
      explorer.group.rotation.set(0, state.facing, 0);
      explorer.glider.visible = state.gliding;
      explorer.contactShadow.visible = state.grounded;
      if (state.heroPose) {
        applyHeroPoseVisuals(state.heroPose, elapsed);
      } else {
        explorer.swordGroup.visible = state.attackTimer > 0;
        explorer.torso.rotation.set(0, 0, 0);
        explorer.leftLeg.rotation.x = 0;
        explorer.rightLeg.rotation.x = 0;
        explorer.leftArm.rotation.set(0.08, 0, 0);
        explorer.rightArm.rotation.set(-0.14, 0, 0);
        explorer.capePivot.rotation.set(0.24 + Math.sin(elapsed * 3.5) * 0.06, 0, 0);
      }

      skiff.group.position.set(sk.x, sk.y, sk.z);
      skiff.group.rotation.set(0, sk.facing, Math.sin(elapsed * 1.4) * 0.025);
      skiff.wakeFan.visible = sk.overWater && sk.speed > 4;
      updateSpray(elapsed, sk.speed);
    }
  }

  function teleportTo(tx, tz, facing = state.facing, customY = null) {
    const surf = sampleWalkableHeight(tx, tz);
    state.x = tx;
    state.z = tz;
    state.y = customY !== null ? customY : Math.max(WATER_LEVEL + 0.5, surf.y);
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.facing = facing;
    state.gliding = false;
    state.skiff.x = tx + Math.sin(facing + 1.4) * 4.2;
    state.skiff.z = tz + Math.cos(facing + 1.4) * 4.2;
    state.skiff.y = Math.max(WATER_LEVEL + 0.6, sampleWalkableHeight(state.skiff.x, state.skiff.z).y + 0.55);
    state.skiff.facing = facing;
    state.skiff.vx = 0;
    state.skiff.vz = 0;
    syncVisuals(0);
  }

  function update(dt, elapsed, moveInput, cameraYaw) {
    if (state.attackTimer > 0) state.attackTimer = Math.max(0, state.attackTimer - dt);
    if (state.attackCooldown > 0) state.attackCooldown = Math.max(0, state.attackCooldown - dt);
    if (state.hurtTimer > 0) state.hurtTimer = Math.max(0, state.hurtTimer - dt);

    const sinY = Math.sin(cameraYaw);
    const cosY = Math.cos(cameraYaw);
    const wishX = -sinY * moveInput.forward + cosY * moveInput.right;
    const wishZ = -cosY * moveInput.forward - sinY * moveInput.right;
    const wishLen = Math.hypot(wishX, wishZ);
    const dirX = wishLen > 0.01 ? wishX / wishLen : 0;
    const dirZ = wishLen > 0.01 ? wishZ / wishLen : 0;

    if (wishLen > 0.05) state.heroPose = null;
    skiff.cargoMesh.visible = Boolean(state.carryingCargo);
    skiff.wakeMat.uniforms.uTime.value = elapsed;

    if (state.inVehicle) {
      const sk = state.skiff;
      const canBoost = moveInput.sprint && wishLen > 0.1 && state.stamina > 4;
      state.boostActive = canBoost;
      state.stamina = canBoost
        ? Math.max(0, state.stamina - 22 * dt)
        : Math.min(state.maxStamina, state.stamina + 18 * dt);

      const topSpeed = (canBoost ? 40 : 26) * (1 + (state.skiffTurboLevel - 1) * 0.16);
      const accel = canBoost ? 52 : 34;
      const drag = wishLen > 0.1 ? 1.75 : 3.1;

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
      const targetHoverY = Math.max(WATER_LEVEL + 0.72, surf.y + 0.78) + Math.sin(elapsed * 3.8) * 0.11;
      sk.y = lerp(sk.y, targetHoverY, clamp(dt * 11, 0, 1));
      sk.speed = Math.hypot(sk.vx, sk.vz);

      if (sk.speed > 0.6) {
        sk.facing = lerpAngle(sk.facing, Math.atan2(sk.vx, sk.vz), clamp(dt * 6.5, 0, 1));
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

      skiff.group.position.set(sk.x, sk.y, sk.z);
      skiff.group.rotation.y = sk.facing;
      const norm = sk.overWater ? { x: 0, y: 1, z: 0 } : sampleTerrainNormal(sk.x, sk.z, 1.5);
      const fwdDot = norm.x * Math.sin(sk.facing) + norm.z * Math.cos(sk.facing);
      const rightDot = norm.x * Math.cos(sk.facing) - norm.z * Math.sin(sk.facing);
      sk.roll = lerp(sk.roll || 0, rightDot * 0.42 - moveInput.right * 0.24, clamp(dt * 8, 0, 1));
      skiff.group.rotation.x = lerp(skiff.group.rotation.x, -fwdDot * 0.5 - (canBoost ? 0.08 : 0), clamp(dt * 8, 0, 1));
      skiff.group.rotation.z = sk.roll;

      explorer.contactShadow.visible = false;
      explorer.group.position.set(sk.x, sk.y + 0.56, sk.z);
      explorer.group.rotation.set(skiff.group.rotation.x * 0.5, sk.facing, sk.roll * 0.55);
      explorer.torso.rotation.set(0, 0, 0);
      explorer.leftLeg.rotation.x = -1.02;
      explorer.rightLeg.rotation.x = -1.02;
      explorer.leftArm.rotation.set(-0.75, 0, 0);
      explorer.rightArm.rotation.set(-0.75, 0, 0);
      explorer.glider.visible = false;
      explorer.capePivot.rotation.set(0.58 + clamp(sk.speed / 35, 0, 0.72) + Math.sin(elapsed * 12) * 0.08, 0, -moveInput.right * 0.14);
    } else {
      state.boostActive = false;
      const surfNow = sampleWalkableHeight(state.x, state.z);
      const wading = !surfNow.onBridge && surfNow.groundY < WATER_LEVEL - 0.1;
      const sprinting = moveInput.sprint && wishLen > 0.1 && state.stamina > 2 && !wading;

      if (sprinting) {
        state.stamina = Math.max(0, state.stamina - 18 * dt);
      } else if (state.gliding) {
        state.stamina = Math.max(0, state.stamina - 6.5 * dt);
        if (state.stamina <= 0.5) state.gliding = false;
      } else {
        state.stamina = Math.min(state.maxStamina, state.stamina + 22 * dt);
      }

      const maxRun = wading ? 5.6 : state.gliding ? 18.0 : sprinting ? 16.4 : 10.8;
      const accel = state.grounded ? 54 : 22;
      const damp = state.grounded ? 7.8 : 1.3;

      state.vx += dirX * accel * dt;
      state.vz += dirZ * accel * dt;
      state.vx -= state.vx * damp * dt;
      state.vz -= state.vz * damp * dt;

      const hSpd = Math.hypot(state.vx, state.vz);
      if (hSpd > maxRun) {
        state.vx = (state.vx / hSpd) * maxRun;
        state.vz = (state.vz / hSpd) * maxRun;
      }

      if (moveInput.jumpPressed) {
        if (state.grounded && !wading) {
          state.vy = 11.8;
          state.grounded = false;
        } else if (!state.grounded && state.vy < 2.2 && state.stamina > 6) {
          state.gliding = !state.gliding;
        }
      }

      const gravity = state.gliding ? 4.4 : 28.0;
      state.vy -= gravity * dt;
      if (state.gliding && state.vy < -3.2) state.vy = -3.2;

      let nx = state.x + state.vx * dt;
      let nz = state.z + state.vz * dt;
      const nextSurf = sampleWalkableHeight(nx, nz);
      if (!nextSurf.onBridge && nextSurf.groundY < WATER_LEVEL - 1.35 && !state.gliding) {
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
        state.facing = lerpAngle(state.facing, Math.atan2(state.vx, state.vz), clamp(dt * 12, 0, 1));
      }

      explorer.group.position.set(state.x, state.y, state.z);
      explorer.group.rotation.set(0, state.facing, 0);
      explorer.glider.visible = state.gliding;
      explorer.contactShadow.visible = state.grounded;

      if (state.grounded && state.speed > 0.4) {
        state.walkCycle += dt * (4.2 + state.speed * 0.75);
        const swing = Math.sin(state.walkCycle) * clamp(state.speed / 12, 0.25, 0.95);
        explorer.torso.rotation.set(0, 0, 0);
        explorer.leftLeg.rotation.x = swing;
        explorer.rightLeg.rotation.x = -swing;
        explorer.leftArm.rotation.set(-swing * 0.85, 0, 0);
        explorer.rightArm.rotation.set(state.attackTimer > 0 ? -1.4 : swing * 0.85, 0, 0);
        explorer.torso.position.y = 1.04 + Math.abs(Math.cos(state.walkCycle)) * 0.08;
        explorer.capePivot.rotation.set(0.26 + clamp(state.speed / 18, 0, 0.65) + Math.sin(elapsed * 6.5) * 0.1, 0, 0);
      } else if (!state.grounded) {
        explorer.torso.rotation.set(state.gliding ? 0.22 : 0, 0, 0);
        explorer.leftLeg.rotation.x = state.gliding ? 0.52 : 0.55;
        explorer.rightLeg.rotation.x = state.gliding ? 0.25 : -0.35;
        explorer.leftArm.rotation.set(state.gliding ? -2.5 : -0.8, 0, 0);
        explorer.rightArm.rotation.set(state.gliding ? -2.5 : -0.8, 0, 0);
        explorer.capePivot.rotation.set(state.gliding ? 0.86 : 0.45, 0, 0);
      } else if (!state.heroPose) {
        explorer.torso.rotation.set(0, 0, 0);
        explorer.leftLeg.rotation.x = lerp(explorer.leftLeg.rotation.x, 0, dt * 10);
        explorer.rightLeg.rotation.x = lerp(explorer.rightLeg.rotation.x, 0, dt * 10);
        explorer.leftArm.rotation.x = lerp(explorer.leftArm.rotation.x, 0, dt * 10);
        explorer.rightArm.rotation.x = lerp(explorer.rightArm.rotation.x, 0, dt * 10);
        explorer.torso.position.y = 1.04 + Math.sin(elapsed * 2.4) * 0.03;
        explorer.capePivot.rotation.set(0.24 + Math.sin(elapsed * 3.8) * 0.08, 0, 0);
      }

      const sk = state.skiff;
      const skSurf = sampleWalkableHeight(sk.x, sk.z);
      sk.y = Math.max(WATER_LEVEL + 0.62, skSurf.y + 0.55) + Math.sin(elapsed * 2.2) * 0.08;
      skiff.group.position.set(sk.x, sk.y, sk.z);
      skiff.group.rotation.set(0, sk.facing, Math.sin(elapsed * 1.5) * 0.025);
    }

    if (state.attackTimer > 0) {
      explorer.swordGroup.visible = true;
      const p = 1 - state.attackTimer / 0.34;
      explorer.rightArm.rotation.x = -1.6 + p * 2.2;
      explorer.rightArm.rotation.y = -0.8 + p * 1.6;
      explorer.slashArc.rotation.z = -1.1 + p * 2.4;
      explorer.slashArc.material.opacity = Math.sin(p * Math.PI) * 0.85;
    } else {
      if (!state.heroPose) explorer.swordGroup.visible = false;
      explorer.rightArm.rotation.y = lerp(explorer.rightArm.rotation.y, 0, dt * 10);
      explorer.slashArc.material.opacity = 0;
    }

    const showThrusters = state.inVehicle && (state.skiff.speed > 8 || state.boostActive);
    for (const p of skiff.thrusterPlumes) {
      p.visible = showThrusters;
      if (showThrusters) {
        p.scale.set(1, (state.boostActive ? 1.55 : 0.9) + Math.sin(elapsed * 24) * 0.16, 1);
      }
    }

    skiff.wakeFan.visible = state.skiff.overWater && state.skiff.speed > 4;
    skiff.wakeMat.uniforms.uIntensity.value = clamp(state.skiff.speed / 24, 0.45, 1.15);
    updateSpray(elapsed, state.skiff.speed);
    skiff.sailPivot.rotation.y = -0.32 + Math.sin(elapsed * 2.1) * 0.1 - moveInput.right * (state.inVehicle ? 0.22 : 0);
    skiff.pennant.rotation.y = Math.PI * 0.5 + Math.sin(elapsed * 6.5) * 0.22;
    skiff.hoverRing.scale.setScalar(1 + Math.sin(elapsed * 7) * 0.06 + (state.boostActive ? 0.24 : 0));
  }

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
