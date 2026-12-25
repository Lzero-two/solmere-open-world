// Sky-Current Windrings, Thermal Updrafts, Golden Beacon Sky-Leylines,
// and visual reward burst VFX (sound-free visual payoff for shards, rings, cargoes & beacons).

import * as THREE from 'three';
import { WATER_LEVEL, WAYSTONES, WINDRINGS } from './config.js';
import { clamp } from './noise-math.js';
import { sampleTerrainHeight, sampleWalkableHeight } from './world-terrain.js';

function createLeylineMaterial(hexColor) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(hexColor) },
      uCore: { value: new THREE.Color(0xfff7d1) },
      uOpacity: { value: 0.9 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormV;
      varying vec3 vViewV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormV = normalize(normalMatrix * normal);
        vViewV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uCore;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormV;
      varying vec3 vViewV;
      void main() {
        float edgeSoft = pow(abs(dot(normalize(vNormV), normalize(vViewV))), 1.55);
        float pulse1 = pow(sin(vUv.x * 24.0 - uTime * 4.2) * 0.5 + 0.5, 3.0);
        float pulse2 = pow(sin(vUv.x * 54.0 - uTime * 7.8) * 0.5 + 0.5, 5.0);
        float endFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        vec3 col = mix(uColor, uCore, clamp(pulse1 * 0.55 + pulse2 * 0.45, 0.0, 1.0));
        float alpha = (0.38 + pulse1 * 0.36 + pulse2 * 0.22) * edgeSoft * endFade * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function createWindstreamShader(hexColor, baseAlpha = 0.62) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(hexColor) },
      uAlpha: { value: baseAlpha },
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
      uniform vec3 uColor;
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        float rib = pow(sin(vUv.x * 22.0 + vUv.y * 12.0 - uTime * 5.2) * 0.5 + 0.5, 2.2);
        float streak = smoothstep(0.25, 0.92, rib);
        float edge = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.86), streak * 0.55);
        float a = (0.28 + streak * 0.68) * edge * uAlpha;
        if (a < 0.02) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function buildSkyLeylines(root) {
  const citadelY = sampleTerrainHeight(18, -182) + 27.2;
  const target = new THREE.Vector3(18, citadelY, -182);
  const leylines = [];

  for (const ws of WAYSTONES) {
    if (ws.id === 'shrine_frost') continue;
    const wy = sampleTerrainHeight(ws.x, ws.z) + 4.8;
    const start = new THREE.Vector3(ws.x, wy, ws.z);
    const dist = start.distanceTo(target);
    const mid = start.clone().lerp(target, 0.5);
    mid.y = Math.max(wy, citadelY) + clamp(dist * 0.095, 12, 28);

    const curve = new THREE.QuadraticBezierCurve3(start, mid, target);
    const tubeGeo = new THREE.TubeGeometry(curve, 44, 0.30, 8, false);
    const mat = createLeylineMaterial(ws.color === 0xffcf5e ? 0xffcb52 : ws.color);
    mat.uniforms.uOpacity.value = 0.46;
    const coreMesh = new THREE.Mesh(tubeGeo, mat);

    const haloGeo = new THREE.TubeGeometry(curve, 36, 0.72, 6, false);
    const haloMat = createLeylineMaterial(ws.color);
    haloMat.uniforms.uOpacity.value = 0.11;
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);

    const group = new THREE.Group();
    group.add(coreMesh, haloMesh);
    group.visible = Boolean(ws.activated);
    root.add(group);

    leylines.push({
      id: ws.id,
      group,
      mat,
      haloMat,
      active: Boolean(ws.activated),
    });
  }
  return leylines;
}

export function buildWindringGates(root) {
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xe6b850,
    roughness: 0.32,
    metalness: 0.8,
    emissive: 0x452b05,
    emissiveIntensity: 0.35,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7b8999, roughness: 0.82 });
  const ringNodes = [];

  for (const def of WINDRINGS) {
    const groundY = Math.max(WATER_LEVEL, sampleWalkableHeight(def.x, def.z).y);
    const cy = groundY + def.yOffset;
    const g = new THREE.Group();
    g.position.set(def.x, cy, def.z);
    g.rotation.y = def.yaw;

    const ringColor = def.kind === 'sea' ? 0x52f2ff : def.kind === 'updraft' ? 0x78ffb4 : 0xffdf72;
    const streamMat = createWindstreamShader(ringColor, def.kind === 'sea' ? 0.78 : 0.72);

    // Ornate carved outer bronze sky-ring + luminous swirling inner current ribbon
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(def.radius, 0.24, 10, 36), bronzeMat);
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.88, 0.34, 8, 36), streamMat);
    g.add(outerRing, glowRing);

    // Four gilded cardinal chevron vanes catching the eye at thumbnail distance
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
      const vane = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), bronzeMat);
      vane.scale.set(0.65, 1.5, 0.65);
      vane.position.set(Math.cos(a) * (def.radius + 0.55), Math.sin(a) * (def.radius + 0.55), 0);
      vane.rotation.z = a;
      g.add(vane);
    }

    // Sea gates float cleanly above a luminous turquoise water ripple halo (zero clunky gray concrete pylons!)
    if (def.kind === 'sea') {
      const dropH = cy - WATER_LEVEL;
      const waterHalo = new THREE.Mesh(
        new THREE.RingGeometry(def.radius * 0.78, def.radius * 1.18, 32),
        new THREE.MeshBasicMaterial({
          color: 0x7ef8ff,
          transparent: true,
          opacity: 0.46,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      waterHalo.rotation.x = -Math.PI / 2;
      waterHalo.position.set(0, -dropH + 0.18, 0);
      g.add(waterHalo);
    }

    // Thermal updrafts add a rising translucent spiral wind column from terrain to ring
    let updraftMat = null;
    if (def.kind === 'updraft') {
      updraftMat = createWindstreamShader(0x78ffb8, 0.42);
      const colH = def.yOffset + 12;
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(def.radius * 0.72, def.radius * 0.48, colH, 16, 1, true),
        updraftMat,
      );
      col.position.y = -def.yOffset * 0.5 + 4;
      g.add(col);
    }

    root.add(g);
    ringNodes.push({
      ...def,
      cx: def.x,
      cy,
      cz: def.z,
      group: g,
      outerRing,
      glowRing,
      streamMat,
      updraftMat,
      cooldown: 0,
      passed: false,
      flash: 0,
    });
  }
  return ringNodes;
}

export function createWindAndLeylineSystem(scene) {
  const root = new THREE.Group();
  root.name = 'SolmereWindLeylines';
  scene.add(root);

  const leylines = buildSkyLeylines(root);
  const windrings = buildWindringGates(root);

  // Sound-free visual celebration bursts (expanding light ring + rising golden sparks)
  const bursts = [];
  const sparkGeo = new THREE.OctahedronGeometry(0.24, 0);

  function spawnBurst(x, y, z, hexColor = 0xffe478) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const ringMat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.35, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    const sparks = [];
    const sparkMat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      sp.position.set(Math.cos(a) * 0.6, 0.4, Math.sin(a) * 0.6);
      group.add(sp);
      sparks.push({
        mesh: sp,
        vx: Math.cos(a) * (4.5 + (i % 3) * 2.2),
        vy: 4.0 + (i % 4) * 1.8,
        vz: Math.sin(a) * (4.5 + (i % 3) * 2.2),
      });
    }

    root.add(group);
    bursts.push({ group, ring, ringMat, sparkMat, sparks, age: 0, duration: 0.95 });
  }

  function activateLeyline(shrineId) {
    const line = leylines.find((l) => l.id === shrineId);
    if (!line) return;
    line.active = true;
    line.group.visible = true;
  }

  function update(dt, elapsed, playerState, onRingTriggered) {
    for (let i = 0; i < leylines.length; i += 1) {
      const l = leylines[i];
      if (!l.active) continue;
      l.mat.uniforms.uTime.value = elapsed;
      l.haloMat.uniforms.uTime.value = elapsed * 0.85;
    }

    for (let i = 0; i < windrings.length; i += 1) {
      const wr = windrings[i];
      wr.streamMat.uniforms.uTime.value = elapsed + i * 0.7;
      if (wr.updraftMat) wr.updraftMat.uniforms.uTime.value = elapsed * 1.2 + i;
      wr.glowRing.rotation.z = elapsed * 1.35 + i;
      if (wr.cooldown > 0) wr.cooldown = Math.max(0, wr.cooldown - dt);
      if (wr.flash > 0) {
        wr.flash = Math.max(0, wr.flash - dt * 2.0);
        wr.group.scale.setScalar(1 + wr.flash * 0.22);
      } else {
        wr.group.scale.setScalar(1.0);
      }

      if (!playerState) continue;
      const dx = playerState.x - wr.cx;
      const dz = playerState.z - wr.cz;
      const horizD = Math.hypot(dx, dz);

      // Continuous thermal updraft lift while gliding inside an updraft column
      if (wr.kind === 'updraft' && horizD < wr.radius * 0.95 && !playerState.inVehicle) {
        if (playerState.y < wr.cy + 14 && (playerState.gliding || !playerState.grounded)) {
          playerState.vy = Math.min(13.5, playerState.vy + 34 * dt);
          playerState.stamina = Math.min(playerState.maxStamina, playerState.stamina + 40 * dt);
          playerState.gliding = true;
        }
      }

      // Crossing through the windring gate triggers slipstream surge!
      const dy = Math.abs(playerState.y + 1.1 - wr.cy);
      if (wr.cooldown <= 0 && horizD < wr.radius + 1.8 && dy < wr.radius + 2.4) {
        wr.cooldown = 3.2;
        wr.flash = 1.0;
        const firstPass = !wr.passed;
        wr.passed = true;

        const fx = Math.sin(playerState.facing);
        const fz = Math.cos(playerState.facing);
        playerState.stamina = playerState.maxStamina;

        if (playerState.inVehicle) {
          playerState.skiff.vx += fx * wr.boost * 0.85;
          playerState.skiff.vz += fz * wr.boost * 0.85;
          playerState.boostActive = true;
        } else {
          playerState.vx += fx * wr.boost * 0.65;
          playerState.vz += fz * wr.boost * 0.65;
          if (!playerState.grounded || wr.kind !== 'sea') {
            playerState.vy = Math.max(playerState.vy, 9.5);
            playerState.gliding = true;
          }
        }

        spawnBurst(wr.cx, wr.cy, wr.cz, wr.kind === 'sea' ? 0x56f2ff : 0xffe478);
        if (onRingTriggered) onRingTriggered(wr, firstPass);
      }
    }

    for (let i = bursts.length - 1; i >= 0; i -= 1) {
      const b = bursts[i];
      b.age += dt;
      const t = b.age / b.duration;
      if (t >= 1) {
        root.remove(b.group);
        b.ringMat.dispose();
        b.sparkMat.dispose();
        bursts.splice(i, 1);
        continue;
      }
      b.ring.scale.setScalar(1 + t * 5.8);
      b.ringMat.opacity = (1 - t) * 0.9;
      b.sparkMat.opacity = 1 - t * t;
      for (let s = 0; s < b.sparks.length; s += 1) {
        const sp = b.sparks[s];
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += (sp.vy - t * 6.0) * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.mesh.rotation.y += dt * 7;
      }
    }
  }

  return {
    root,
    leylines,
    windrings,
    activateLeyline,
    spawnBurst,
    update,
  };
}
