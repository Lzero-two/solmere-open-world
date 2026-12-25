// Keyboard & mouse controller (instant play on any movement key), horizon-framing
// third-person camera rig, and glowing 3D golden Wayfinder route markers.

import * as THREE from 'three';
import { clamp, lerp } from './noise-math.js';
import { sampleWalkableHeight } from './world-terrain.js';

export function createCameraAndInput(camera, domElement, scene, actions) {
  const keys = new Set();
  let jumpQueued = false;
  let dragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let dragDistance = 0;

  // Opening orbit tuned to keep full Explorer head-to-boot cleanly above title banner with clear horizon sightline
  const camState = {
    yaw: -0.78,
    pitch: 0.14,
    distance: 10.6,
    targetDistance: 11.4,
    lookAhead: 15.0,
    lookHeight: 1.5,
    manualOverride: null,
  };

  const smoothPos = new THREE.Vector3();
  const smoothLook = new THREE.Vector3();
  let cameraInitialized = false;

  // Delicate glowing Wayfinder motes guiding the player along their active route
  const trailDots = [];
  const trailGroup = new THREE.Group();
  const trailGeo = new THREE.SphereGeometry(0.18, 10, 8);
  const trailMat = new THREE.MeshBasicMaterial({
    color: 0xffe994,
    transparent: true,
    opacity: 0.58,
  });
  for (let i = 0; i < 8; i += 1) {
    const m = new THREE.Mesh(trailGeo, trailMat);
    trailGroup.add(m);
    trailDots.push(m);
  }
  scene.add(trailGroup);
  let trailEnabled = true;

  const START_TRIGGER_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space', 'Enter', 'KeyV', 'KeyE',
  ]);

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    if (START_TRIGGER_KEYS.has(code) && actions.onAutoStart) {
      actions.onAutoStart();
    }
    if (!keys.has(code)) {
      if (code === 'Space') jumpQueued = true;
      if (code === 'KeyV') actions.onToggleVehicle();
      if (code === 'KeyE') actions.onInteract();
      if (code === 'KeyF') actions.onAttack();
      if (code === 'KeyM') actions.onToggleAtlas();
      if (code === 'KeyI' || code === 'Tab') {
        e.preventDefault();
        actions.onToggleInventory();
      }
      if (code === 'KeyQ') actions.onUseElixir();
      if (code === 'KeyT') actions.onCycleTime();
      if (code === 'KeyG') actions.onCycleWeather();
      if (code === 'KeyP' || code === 'Escape') actions.onEscape();
    }
    keys.add(code);
    actions.onUserActivity();
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    dragging = false;
  });

  domElement.addEventListener('mousedown', (e) => {
    actions.onUserActivity();
    if (e.button === 0 || e.button === 2) {
      dragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      dragDistance = 0;
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    dragDistance += Math.hypot(dx, dy);
    camState.yaw -= dx * 0.0052;
    camState.pitch = clamp(camState.pitch + dy * 0.0042, 0.04, 0.78);
  });

  window.addEventListener('mouseup', (e) => {
    if (dragging && e.button === 0 && dragDistance < 6) {
      actions.onAttack();
    }
    dragging = false;
  });

  domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  domElement.addEventListener('wheel', (e) => {
    e.preventDefault();
    camState.targetDistance = clamp(camState.targetDistance + e.deltaY * 0.012, 7.5, 24.0);
  }, { passive: false });

  function getMoveInput() {
    const forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0)
      - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const right = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
      - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const jumpPressed = jumpQueued;
    jumpQueued = false;
    return { forward, right, sprint, jumpPressed };
  }

  function updateWayfinderTrail(elapsed, playerState, objective) {
    if (!trailEnabled || !objective) {
      trailGroup.visible = false;
      return;
    }
    const dx = objective.x - playerState.x;
    const dz = objective.z - playerState.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 6) {
      trailGroup.visible = false;
      return;
    }
    trailGroup.visible = true;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    for (let i = 0; i < trailDots.length; i += 1) {
      const stepDist = Math.min(dist - 2, 4.5 + i * 4.8 + ((elapsed * 4.5) % 4.8));
      const tx = playerState.x + dirX * stepDist;
      const tz = playerState.z + dirZ * stepDist;
      const surf = sampleWalkableHeight(tx, tz);
      const ty = Math.max(0.5, surf.y) + 1.15 + Math.sin(elapsed * 3.5 - i * 0.6) * 0.22;
      trailDots[i].position.set(tx, ty, tz);
      trailDots[i].rotation.y = elapsed * 2.4 + i;
      const fade = 1 - i / trailDots.length;
      trailDots[i].scale.setScalar(0.75 + fade * 0.6);
    }
  }

  function updateCamera(dt, elapsed, playerState, objective, instant = false) {
    updateWayfinderTrail(elapsed, playerState, objective);

    if (camState.manualOverride) {
      const ov = camState.manualOverride;
      camera.position.set(ov.pos[0], ov.pos[1], ov.pos[2]);
      camera.lookAt(ov.look[0], ov.look[1], ov.look[2]);
      return;
    }

    const desiredDist = playerState.inVehicle
      ? camState.targetDistance + 2.8 + (playerState.boostActive ? 1.8 : 0)
      : playerState.gliding
        ? camState.targetDistance + 1.6
        : camState.targetDistance;
    camState.distance = lerp(camState.distance, desiredDist, instant ? 1 : clamp(dt * 6, 0, 1));

    const horiz = Math.cos(camState.pitch) * camState.distance;
    const vert = Math.sin(camState.pitch) * camState.distance;

    const camX = playerState.x + Math.sin(camState.yaw) * horiz;
    const camZ = playerState.z + Math.cos(camState.yaw) * horiz;
    const groundAtCam = sampleWalkableHeight(camX, camZ).y;
    const desiredCamY = Math.max(groundAtCam + 2.2, playerState.y + 2.4 + vert);

    const fwdX = -Math.sin(camState.yaw);
    const fwdZ = -Math.cos(camState.yaw);
    const lookX = playerState.x + fwdX * camState.lookAhead;
    const lookZ = playerState.z + fwdZ * camState.lookAhead;
    const lookY = playerState.y + camState.lookHeight;

    if (!cameraInitialized || instant) {
      smoothPos.set(camX, desiredCamY, camZ);
      smoothLook.set(lookX, lookY, lookZ);
      cameraInitialized = true;
    } else {
      const k = clamp(dt * 8.5, 0, 1);
      smoothPos.x = lerp(smoothPos.x, camX, k);
      smoothPos.y = lerp(smoothPos.y, desiredCamY, k);
      smoothPos.z = lerp(smoothPos.z, camZ, k);
      smoothLook.x = lerp(smoothLook.x, lookX, k);
      smoothLook.y = lerp(smoothLook.y, lookY, k);
      smoothLook.z = lerp(smoothLook.z, lookZ, k);
    }

    camera.position.copy(smoothPos);
    camera.lookAt(smoothLook);
  }

  return {
    camState,
    getMoveInput,
    updateCamera,
    setManualCamera(override) {
      camState.manualOverride = override;
    },
    setTrailEnabled(enabled) {
      trailEnabled = Boolean(enabled);
      if (!trailEnabled) trailGroup.visible = false;
    },
    setOrbit(yaw, pitch, distance) {
      camState.yaw = yaw;
      camState.pitch = pitch;
      camState.distance = distance;
      camState.targetDistance = distance;
    },
  };
}
