// Synchronized topographic map baker (1:1 with the 3D terrain heightfield),
// live circular HUD minimap, and interactive World Atlas with fast travel & waypoints.

import { BIOMES, BRIDGES, LANDMARKS, ROAD_NETWORK, WATER_LEVEL, WORLD_HALF, WORLD_SIZE } from './config.js';
import { clamp, lerp, smoothstep } from './noise-math.js';
import { sampleBiomeWeights, sampleRoadDistance, sampleTerrainHeight } from './world-terrain.js';

export function createMapSystem(minimapCanvas, atlasCanvas, callbacks) {
  // 1. Bake high-resolution topographic relief map directly from terrain functions
  const bakeSize = 320;
  const baked = document.createElement('canvas');
  baked.width = bakeSize;
  baked.height = bakeSize;
  const bCtx = baked.getContext('2d');
  const img = bCtx.createImageData(bakeSize, bakeSize);
  const heights = new Float32Array(bakeSize * bakeSize);

  for (let py = 0; py < bakeSize; py += 1) {
    const wz = ((py / (bakeSize - 1)) - 0.5) * WORLD_SIZE;
    for (let px = 0; px < bakeSize; px += 1) {
      const wx = ((px / (bakeSize - 1)) - 0.5) * WORLD_SIZE;
      heights[py * bakeSize + px] = sampleTerrainHeight(wx, wz);
    }
  }

  for (let py = 0; py < bakeSize; py += 1) {
    const wz = ((py / (bakeSize - 1)) - 0.5) * WORLD_SIZE;
    for (let px = 0; px < bakeSize; px += 1) {
      const wx = ((px / (bakeSize - 1)) - 0.5) * WORLD_SIZE;
      const idx = py * bakeSize + px;
      const h = heights[idx];
      const hL = heights[py * bakeSize + Math.max(0, px - 1)];
      const hR = heights[py * bakeSize + Math.min(bakeSize - 1, px + 1)];
      const hU = heights[Math.max(0, py - 1) * bakeSize + px];
      const hD = heights[Math.min(bakeSize - 1, py + 1) * bakeSize + px];

      // Northwest directional hillshade for crisp cartographic relief
      const dx = (hR - hL) * 0.25;
      const dz = (hD - hU) * 0.25;
      const shade = clamp(0.92 - dx * 0.12 - dz * 0.12, 0.58, 1.24);

      let r;
      let g;
      let b;

      if (h <= WATER_LEVEL) {
        const depth = clamp(-h / 9.5, 0, 1);
        r = lerp(52, 22, depth);
        g = lerp(164, 86, depth);
        b = lerp(188, 140, depth);
        // Subtle shoreline contour foam line
        if (h > -0.8) {
          r = lerp(r, 178, 0.5);
          g = lerp(g, 232, 0.5);
          b = lerp(b, 240, 0.5);
        }
      } else {
        const w = sampleBiomeWeights(wx, wz);
        const snowT = smoothstep(24, 38, h);
        // Distinct, readable atlas biome palette
        const rV = 114; const gV = 178; const bV = 96;
        const rF = 58; const gF = 128; const bF = 76;
        const rC = 204; const gC = 120; const bC = 72;
        const rP = lerp(110, 232, snowT);
        const gP = lerp(128, 242, snowT);
        const bP = lerp(136, 250, snowT);

        r = rV * w.village + rF * w.forest + rC * w.canyon + rP * w.peaks;
        g = gV * w.village + gF * w.forest + gC * w.canyon + gP * w.peaks;
        b = bV * w.village + bF * w.forest + bC * w.canyon + bP * w.peaks;

        // Sandy shoreline band
        if (h < 2.3) {
          const st = 1 - h / 2.3;
          r = lerp(r, 228, st * 0.65);
          g = lerp(g, 206, st * 0.65);
          b = lerp(b, 154, st * 0.65);
        }

        // Subtle topographic contour lines every 8m
        const mod = ((h % 8) + 8) % 8;
        const contour = mod < 0.65 ? 0.87 : 1.0;

        // Golden Sunroad ribbon on land
        const rd = sampleRoadDistance(wx, wz);
        if (rd < 4.4) {
          const rt = 1 - smoothstep(1.8, 4.4, rd);
          r = lerp(r, 235, rt * 0.82);
          g = lerp(g, 212, rt * 0.82);
          b = lerp(b, 152, rt * 0.82);
        }

        r = clamp(r * shade * contour, 0, 255);
        g = clamp(g * shade * contour, 0, 255);
        b = clamp(b * shade * contour, 0, 255);
      }

      const o = idx * 4;
      img.data[o] = r;
      img.data[o + 1] = g;
      img.data[o + 2] = b;
      img.data[o + 3] = 255;
    }
  }
  bCtx.putImageData(img, 0, 0);

  // Overlay crisp viaduct bridge spans on baked map
  const worldToBake = (wx, wz) => [
    ((wx + WORLD_HALF) / WORLD_SIZE) * bakeSize,
    ((wz + WORLD_HALF) / WORLD_SIZE) * bakeSize,
  ];
  bCtx.strokeStyle = '#f5dfb0';
  bCtx.lineWidth = 3.2;
  bCtx.lineCap = 'round';
  for (const br of BRIDGES) {
    const [x0, y0] = worldToBake(br.start.x, br.start.z);
    const [x1, y1] = worldToBake(br.end.x, br.end.z);
    bCtx.beginPath();
    bCtx.moveTo(x0, y0);
    bCtx.lineTo(x1, y1);
    bCtx.stroke();
  }

  // Subtle dashed overland routes for extra readability when shrunk
  bCtx.strokeStyle = 'rgba(255, 240, 194, 0.55)';
  bCtx.lineWidth = 1.4;
  bCtx.setLineDash([4, 3]);
  for (const path of ROAD_NETWORK) {
    bCtx.beginPath();
    for (let i = 0; i < path.length; i += 1) {
      const [px, py] = worldToBake(path[i][0], path[i][1]);
      if (i === 0) bCtx.moveTo(px, py);
      else bCtx.lineTo(px, py);
    }
    bCtx.stroke();
  }
  bCtx.setLineDash([]);

  const miniCtx = minimapCanvas.getContext('2d');
  const atlasCtx = atlasCanvas.getContext('2d');

  // Helper to map world coords to atlas canvas pixels
  function worldToAtlas(wx, wz, w, h) {
    const pad = 12;
    return [
      pad + ((wx + WORLD_HALF) / WORLD_SIZE) * (w - pad * 2),
      pad + ((wz + WORLD_HALF) / WORLD_SIZE) * (h - pad * 2),
    ];
  }

  function atlasToWorld(cx, cy, w, h) {
    const pad = 12;
    const u = clamp((cx - pad) / (w - pad * 2), 0, 1);
    const v = clamp((cy - pad) / (h - pad * 2), 0, 1);
    return {
      x: (u - 0.5) * WORLD_SIZE,
      z: (v - 0.5) * WORLD_SIZE,
    };
  }

  // Click interaction on World Atlas: click Waystone to fast-travel, or terrain to pin waypoint
  atlasCanvas.addEventListener('click', (ev) => {
    const rect = atlasCanvas.getBoundingClientRect();
    const scaleX = atlasCanvas.width / rect.width;
    const scaleY = atlasCanvas.height / rect.height;
    const cx = (ev.clientX - rect.left) * scaleX;
    const cy = (ev.clientY - rect.top) * scaleY;
    const worldPt = atlasToWorld(cx, cy, atlasCanvas.width, atlasCanvas.height);

    if (callbacks.onAtlasClick) {
      callbacks.onAtlasClick(worldPt.x, worldPt.z);
    }
  });

  function drawPin(ctx, x, y, fill, stroke, radius = 5) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  function drawDiamond(ctx, x, y, size, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size, y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  function drawPlayerArrow(ctx, x, y, yaw, inVehicle) {
    ctx.save();
    ctx.translate(x, y);
    // In world coords +Z is South (down on map), +X is East (right on map)
    // Heading vector is (sin(yaw), cos(yaw)), canvas angle from -Y is Math.PI - yaw
    ctx.rotate(Math.PI - yaw);
    // Vision cone
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 18, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fillStyle = inVehicle ? 'rgba(90, 238, 255, 0.28)' : 'rgba(255, 230, 130, 0.26)';
    ctx.fill();

    // Crisp arrow marker
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.8, 6);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-5.8, 6);
    ctx.closePath();
    ctx.fillStyle = inVehicle ? '#59f2ff' : '#ffe169';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#182436';
    ctx.stroke();
    ctx.restore();
  }

  function renderMinimap(playerState, questSys, entities, objective) {
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = cx - 4;

    miniCtx.clearRect(0, 0, w, h);
    miniCtx.save();
    miniCtx.beginPath();
    miniCtx.arc(cx, cy, r, 0, Math.PI * 2);
    miniCtx.clip();

    // Draw zoomed slice centered on player (north-up so map matches atlas & cardinal compass)
    const viewSpanWorld = 310;
    const scale = w / viewSpanWorld;
    const drawW = WORLD_SIZE * scale;
    const drawH = WORLD_SIZE * scale;
    const offsetX = cx - ((playerState.x + WORLD_HALF) / WORLD_SIZE) * drawW;
    const offsetY = cy - ((playerState.z + WORLD_HALF) / WORLD_SIZE) * drawH;

    miniCtx.fillStyle = '#144c78';
    miniCtx.fillRect(0, 0, w, h);
    miniCtx.drawImage(baked, offsetX, offsetY, drawW, drawH);

    const toMini = (wx, wz) => [
      cx + (wx - playerState.x) * scale,
      cy + (wz - playerState.z) * scale,
    ];

    // Objective dashed route line
    if (objective) {
      const [ox, oy] = toMini(objective.x, objective.z);
      miniCtx.save();
      miniCtx.strokeStyle = 'rgba(255, 224, 102, 0.85)';
      miniCtx.lineWidth = 2;
      miniCtx.setLineDash([4, 4]);
      miniCtx.beginPath();
      miniCtx.moveTo(cx, cy);
      miniCtx.lineTo(ox, oy);
      miniCtx.stroke();
      miniCtx.restore();
    }

    // Unopened chests (gold specks) & living enemies (coral dots)
    for (const ch of entities.chests) {
      if (ch.opened) continue;
      const [mx, my] = toMini(ch.x, ch.z);
      drawPin(miniCtx, mx, my, '#ffd152', '#4f3309', 3.1);
    }
    for (const en of entities.enemies) {
      if (!en.alive) continue;
      const [mx, my] = toMini(en.x, en.z);
      drawPin(miniCtx, mx, my, '#ff5c4d', '#3a0f0c', 3.4);
    }

    // Waystone Shrines
    for (const ws of questSys.waystones) {
      const [mx, my] = toMini(ws.x, ws.z);
      drawDiamond(
        miniCtx,
        mx,
        my,
        5.5,
        ws.activated ? '#5ef2ff' : '#ffce5c',
        '#112030',
      );
    }

    // Parked Zephyr Skiff icon when on foot
    if (!playerState.inVehicle) {
      const [sx, sy] = toMini(playerState.skiff.x, playerState.skiff.z);
      drawPin(miniCtx, sx, sy, '#61f0ff', '#0b2d42', 4.2);
    }

    // Clamp objective ring to minimap rim if outside radius
    if (objective) {
      const [ox, oy] = toMini(objective.x, objective.z);
      const dx = ox - cx;
      const dy = oy - cy;
      const d = Math.hypot(dx, dy);
      const maxD = r - 9;
      const px = d > maxD ? cx + (dx / d) * maxD : ox;
      const py = d > maxD ? cy + (dy / d) * maxD : oy;
      drawDiamond(miniCtx, px, py, 5.5, '#ffe066', '#2b1b05');
    }

    drawPlayerArrow(miniCtx, cx, cy, playerState.facing, playerState.inVehicle);
    miniCtx.restore();

    // Crisp gilded rim & cardinal North badge
    miniCtx.beginPath();
    miniCtx.arc(cx, cy, r, 0, Math.PI * 2);
    miniCtx.lineWidth = 3;
    miniCtx.strokeStyle = 'rgba(235, 198, 114, 0.9)';
    miniCtx.stroke();

    miniCtx.fillStyle = '#122033';
    miniCtx.beginPath();
    miniCtx.arc(cx, 12, 9.5, 0, Math.PI * 2);
    miniCtx.fill();
    miniCtx.strokeStyle = '#ebc672';
    miniCtx.lineWidth = 1.5;
    miniCtx.stroke();
    miniCtx.fillStyle = '#ffe285';
    miniCtx.font = '700 10px system-ui, sans-serif';
    miniCtx.textAlign = 'center';
    miniCtx.textBaseline = 'middle';
    miniCtx.fillText('N', cx, 12.5);
  }

  function renderAtlas(playerState, questSys, entities, objective) {
    const w = atlasCanvas.width;
    const h = atlasCanvas.height;
    const pad = 12;

    atlasCtx.clearRect(0, 0, w, h);
    atlasCtx.fillStyle = '#113657';
    atlasCtx.fillRect(0, 0, w, h);
    atlasCtx.drawImage(baked, pad, pad, w - pad * 2, h - pad * 2);

    // Subtle decorative parchment grid & frame
    atlasCtx.strokeStyle = 'rgba(255, 240, 200, 0.16)';
    atlasCtx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      const gx = pad + ((w - pad * 2) * i) / 4;
      const gy = pad + ((h - pad * 2) * i) / 4;
      atlasCtx.beginPath();
      atlasCtx.moveTo(gx, pad);
      atlasCtx.lineTo(gx, h - pad);
      atlasCtx.stroke();
      atlasCtx.beginPath();
      atlasCtx.moveTo(pad, gy);
      atlasCtx.lineTo(w - pad, gy);
      atlasCtx.stroke();
    }

    // Active route highlight from player to objective
    if (objective) {
      const [p0x, p0y] = worldToAtlas(playerState.x, playerState.z, w, h);
      const [p1x, p1y] = worldToAtlas(objective.x, objective.z, w, h);
      atlasCtx.save();
      atlasCtx.strokeStyle = '#ffe478';
      atlasCtx.lineWidth = 2.6;
      atlasCtx.setLineDash([7, 5]);
      atlasCtx.beginPath();
      atlasCtx.moveTo(p0x, p0y);
      atlasCtx.lineTo(p1x, p1y);
      atlasCtx.stroke();
      atlasCtx.restore();
    }

    // Realm region labels (readable cartographic typography, offset cleanly from chest/route pins)
    atlasCtx.font = '700 12px Georgia, serif';
    atlasCtx.textAlign = 'center';
    atlasCtx.textBaseline = 'middle';
    for (const bm of BIOMES) {
      const [bx, by] = worldToAtlas(bm.center.x, bm.center.z, w, h);
      const labelY = bm.id === 'lake'
        ? by + 34
        : bm.id === 'peaks'
          ? by - 26
          : bm.id === 'canyon'
            ? by + 40
            : by + 26;
      atlasCtx.fillStyle = 'rgba(12, 22, 36, 0.78)';
      const tw = atlasCtx.measureText(bm.name).width + 12;
      atlasCtx.fillRect(bx - tw * 0.5, labelY - 9, tw, 18);
      atlasCtx.fillStyle = '#f7e9c6';
      atlasCtx.fillText(bm.name, bx, labelY + 0.5);
    }

    // Landmarks markers
    for (const lm of LANDMARKS) {
      const [lx, ly] = worldToAtlas(lm.x, lm.z, w, h);
      drawPin(atlasCtx, lx, ly, '#fff3cf', '#2a1d0b', 4.5);
    }

    // Chests & Waystones
    for (const ch of entities.chests) {
      if (ch.opened) continue;
      const [cx, cy] = worldToAtlas(ch.x, ch.z, w, h);
      drawPin(atlasCtx, cx, cy, '#ffcf4d', '#472d06', 3.4);
    }
    for (const ws of questSys.waystones) {
      const [wx, wy] = worldToAtlas(ws.x, ws.z, w, h);
      drawDiamond(
        atlasCtx,
        wx,
        wy,
        7.5,
        ws.activated ? '#54f0ff' : '#ffb84d',
        '#112030',
      );
    }

    // Skiff location & Player arrow
    if (!playerState.inVehicle) {
      const [sx, sy] = worldToAtlas(playerState.skiff.x, playerState.skiff.z, w, h);
      drawPin(atlasCtx, sx, sy, '#54f0ff', '#0a2538', 5);
    }
    const [px, py] = worldToAtlas(playerState.x, playerState.z, w, h);
    drawPlayerArrow(atlasCtx, px, py, playerState.facing, playerState.inVehicle);

    // Outer frame border
    atlasCtx.strokeStyle = 'rgba(235, 198, 114, 0.9)';
    atlasCtx.lineWidth = 2.5;
    atlasCtx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  }

  return {
    renderMinimap,
    renderAtlas,
  };
}
