// Synchronized 1:1 cartographic relief baker (strictly derived from sampleTerrainHeight),
// live circular HUD minimap, and interactive 5-Realm World Atlas with compass rose,
// 12 landmarks, 8 roads, 4 bridges, 5 beacons, 24 Chart-Shards, and 6 cargo routes.

import { BIOMES, BRIDGES, LANDMARKS, ROAD_NETWORK, WATER_LEVEL, WORLD_HALF, WORLD_SIZE } from './config.js';
import { clamp, lerp, smoothstep } from './noise-math.js';
import { sampleBiomeWeights, sampleRoadDistance, sampleTerrainHeight } from './world-terrain.js';

export function bakeTopographicAtlasCanvas(bakeSize = 360) {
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

      const dx = (hR - hL) * 0.28;
      const dz = (hD - hU) * 0.28;
      const shade = clamp(0.94 - dx * 0.14 - dz * 0.14, 0.56, 1.28);

      let r;
      let g;
      let b;

      if (h <= WATER_LEVEL) {
        const depth = clamp(-h / 9.8, 0, 1);
        r = lerp(42, 16, depth);
        g = lerp(176, 78, depth);
        b = lerp(196, 138, depth);
        // Dual cartographic coastal wave rings around archipelago bays & islets
        if (h > -0.75) {
          r = lerp(r, 206, 0.65);
          g = lerp(g, 246, 0.65);
          b = lerp(b, 252, 0.65);
        } else if (h > -2.3 && h < -1.7) {
          r = lerp(r, 140, 0.34);
          g = lerp(g, 224, 0.34);
          b = lerp(b, 236, 0.34);
        }
      } else {
        const w = sampleBiomeWeights(wx, wz);
        const snowT = smoothstep(22, 36, h);
        const rV = 112; const gV = 186; const bV = 94;
        const rF = 54; const gF = 136; const bF = 76;
        const rC = 216; const gC = 122; const bC = 70;
        const rP = lerp(112, 242, snowT);
        const gP = lerp(132, 248, snowT);
        const bP = lerp(146, 255, snowT);

        r = rV * w.village + rF * w.forest + rC * w.canyon + rP * w.peaks;
        g = gV * w.village + gF * w.forest + gC * w.canyon + gP * w.peaks;
        b = bV * w.village + bF * w.forest + bC * w.canyon + bP * w.peaks;

        if (h < 2.2) {
          const st = 1 - h / 2.2;
          r = lerp(r, 236, st * 0.68);
          g = lerp(g, 214, st * 0.68);
          b = lerp(b, 160, st * 0.68);
        }

        // Crisp topographic elevation contours every 9m
        const mod = ((h % 9) + 9) % 9;
        const contour = mod < 0.62 ? 0.86 : 1.0;

        const rd = sampleRoadDistance(wx, wz);
        if (rd < 4.5) {
          const rt = 1 - smoothstep(1.8, 4.5, rd);
          r = lerp(r, 246, rt * 0.85);
          g = lerp(g, 224, rt * 0.85);
          b = lerp(b, 162, rt * 0.85);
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

  const worldToBake = (wx, wz) => [
    ((wx + WORLD_HALF) / WORLD_SIZE) * bakeSize,
    ((wz + WORLD_HALF) / WORLD_SIZE) * bakeSize,
  ];

  // Subtle dashed overland road network
  bCtx.strokeStyle = 'rgba(255, 244, 200, 0.72)';
  bCtx.lineWidth = 1.6;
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

  // Crisp gilded stone viaduct spans
  bCtx.strokeStyle = '#ffebba';
  bCtx.lineWidth = 3.8;
  bCtx.lineCap = 'round';
  for (const br of BRIDGES) {
    const [x0, y0] = worldToBake(br.start.x, br.start.z);
    const [x1, y1] = worldToBake(br.end.x, br.end.z);
    bCtx.beginPath();
    bCtx.moveTo(x0, y0);
    bCtx.lineTo(x1, y1);
    bCtx.stroke();
  }

  return baked;
}

function drawCompassRose(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 22, 38, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 204, 120, 0.85)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(3.6, 0);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#ffe585' : '#d6b672';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(-3.6, 0);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fillStyle = '#806434';
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ffe585';
  ctx.font = '700 9px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -r - 8.5);
  ctx.restore();
}

export function createMapSystem(minimapCanvas, atlasCanvas, callbacks) {
  const baked = bakeTopographicAtlasCanvas(360);
  const miniCtx = minimapCanvas.getContext('2d');
  const atlasCtx = atlasCanvas.getContext('2d');

  function worldToAtlas(wx, wz, w, h) {
    const pad = 10;
    return [
      pad + ((wx + WORLD_HALF) / WORLD_SIZE) * (w - pad * 2),
      pad + ((wz + WORLD_HALF) / WORLD_SIZE) * (h - pad * 2),
    ];
  }

  function atlasToWorld(cx, cy, w, h) {
    const pad = 10;
    const u = clamp((cx - pad) / (w - pad * 2), 0, 1);
    const v = clamp((cy - pad) / (h - pad * 2), 0, 1);
    return { x: (u - 0.5) * WORLD_SIZE, z: (v - 0.5) * WORLD_SIZE };
  }

  atlasCanvas.addEventListener('click', (ev) => {
    const rect = atlasCanvas.getBoundingClientRect();
    const cx = (ev.clientX - rect.left) * (atlasCanvas.width / rect.width);
    const cy = (ev.clientY - rect.top) * (atlasCanvas.height / rect.height);
    const pt = atlasToWorld(cx, cy, atlasCanvas.width, atlasCanvas.height);
    if (callbacks.onAtlasClick) callbacks.onAtlasClick(pt.x, pt.z);
  });

  function drawPin(ctx, x, y, fill, stroke, radius = 4.5) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.4;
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
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  function drawPlayerArrow(ctx, x, y, yaw, inVehicle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI - yaw);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 16, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fillStyle = inVehicle ? 'rgba(90, 238, 255, 0.3)' : 'rgba(255, 230, 130, 0.28)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(5.5, 5.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5.5, 5.5);
    ctx.closePath();
    ctx.fillStyle = inVehicle ? '#59f2ff' : '#ffe169';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#132030';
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

    const viewSpanWorld = 300;
    const scale = w / viewSpanWorld;
    const drawW = WORLD_SIZE * scale;
    const drawH = WORLD_SIZE * scale;
    const offsetX = cx - ((playerState.x + WORLD_HALF) / WORLD_SIZE) * drawW;
    const offsetY = cy - ((playerState.z + WORLD_HALF) / WORLD_SIZE) * drawH;

    miniCtx.fillStyle = '#0f4778';
    miniCtx.fillRect(0, 0, w, h);
    miniCtx.drawImage(baked, offsetX, offsetY, drawW, drawH);

    const toMini = (wx, wz) => [
      cx + (wx - playerState.x) * scale,
      cy + (wz - playerState.z) * scale,
    ];

    if (objective) {
      const [ox, oy] = toMini(objective.x, objective.z);
      miniCtx.save();
      miniCtx.strokeStyle = 'rgba(255, 228, 110, 0.88)';
      miniCtx.lineWidth = 2;
      miniCtx.setLineDash([4, 4]);
      miniCtx.beginPath();
      miniCtx.moveTo(cx, cy);
      miniCtx.lineTo(ox, oy);
      miniCtx.stroke();
      miniCtx.restore();
    }

    // Nearby uncollected Chart-Shards
    for (const sh of questSys.chartShards) {
      if (sh.collected) continue;
      const [mx, my] = toMini(sh.x, sh.z);
      drawPin(miniCtx, mx, my, '#fff099', '#5e4208', 2.4);
    }

    // Active cargo target or available pickups
    const activeCargo = questSys.getActiveCargo();
    if (activeCargo) {
      const [dx, dy] = toMini(activeCargo.toX, activeCargo.toZ);
      drawPin(miniCtx, dx, dy, '#62f5a6', '#0c3b22', 4.4);
    }

    for (const en of entities.enemies) {
      if (!en.alive) continue;
      const [mx, my] = toMini(en.x, en.z);
      drawPin(miniCtx, mx, my, '#ff5c4d', '#3a0f0c', 3.0);
    }

    for (const ws of questSys.waystones) {
      const [mx, my] = toMini(ws.x, ws.z);
      drawDiamond(miniCtx, mx, my, 5.2, ws.activated ? '#5ef2ff' : '#ffce5c', '#112030');
    }

    if (!playerState.inVehicle) {
      const [sx, sy] = toMini(playerState.skiff.x, playerState.skiff.z);
      drawPin(miniCtx, sx, sy, '#61f0ff', '#0b2d42', 3.8);
    }

    if (objective) {
      const [ox, oy] = toMini(objective.x, objective.z);
      const dx = ox - cx;
      const dy = oy - cy;
      const d = Math.hypot(dx, dy);
      const maxD = r - 8;
      const px = d > maxD ? cx + (dx / d) * maxD : ox;
      const py = d > maxD ? cy + (dy / d) * maxD : oy;
      drawDiamond(miniCtx, px, py, 5.0, '#ffe066', '#2b1b05');
    }

    drawPlayerArrow(miniCtx, cx, cy, playerState.facing, playerState.inVehicle);
    miniCtx.restore();

    miniCtx.beginPath();
    miniCtx.arc(cx, cy, r, 0, Math.PI * 2);
    miniCtx.lineWidth = 2.6;
    miniCtx.strokeStyle = 'rgba(242, 206, 122, 0.92)';
    miniCtx.stroke();

    miniCtx.fillStyle = '#0e1e33';
    miniCtx.beginPath();
    miniCtx.arc(cx, 11, 8.5, 0, Math.PI * 2);
    miniCtx.fill();
    miniCtx.strokeStyle = '#f0ca76';
    miniCtx.lineWidth = 1.4;
    miniCtx.stroke();
    miniCtx.fillStyle = '#ffe58a';
    miniCtx.font = '700 9.5px system-ui, sans-serif';
    miniCtx.textAlign = 'center';
    miniCtx.textBaseline = 'middle';
    miniCtx.fillText('N', cx, 11.5);
  }

  function renderAtlas(playerState, questSys, entities, objective) {
    const w = atlasCanvas.width;
    const h = atlasCanvas.height;
    const pad = 10;

    atlasCtx.clearRect(0, 0, w, h);
    atlasCtx.fillStyle = '#0f365c';
    atlasCtx.fillRect(0, 0, w, h);
    atlasCtx.drawImage(baked, pad, pad, w - pad * 2, h - pad * 2);

    // Subtle sea chart rhumb grid
    atlasCtx.strokeStyle = 'rgba(255, 240, 198, 0.14)';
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

    // Active route highlight
    if (objective) {
      const [p0x, p0y] = worldToAtlas(playerState.x, playerState.z, w, h);
      const [p1x, p1y] = worldToAtlas(objective.x, objective.z, w, h);
      atlasCtx.save();
      atlasCtx.strokeStyle = '#ffe878';
      atlasCtx.lineWidth = 2.8;
      atlasCtx.setLineDash([7, 5]);
      atlasCtx.beginPath();
      atlasCtx.moveTo(p0x, p0y);
      atlasCtx.lineTo(p1x, p1y);
      atlasCtx.stroke();
      atlasCtx.restore();
    }

    // 24 Chart-Shards (uncollected gold stars)
    for (const sh of questSys.chartShards) {
      if (sh.collected) continue;
      const [sx, sy] = worldToAtlas(sh.x, sh.z, w, h);
      drawPin(atlasCtx, sx, sy, '#ffe780', '#4f3506', 2.7);
    }

    // 12 Landmarks markers
    for (const lm of LANDMARKS) {
      const [lx, ly] = worldToAtlas(lm.x, lm.z, w, h);
      drawPin(atlasCtx, lx, ly, '#fff6da', '#261b0b', 4.0);
    }

    // 5 Sundial Beacons
    for (const ws of questSys.waystones) {
      const [wx, wy] = worldToAtlas(ws.x, ws.z, w, h);
      drawDiamond(atlasCtx, wx, wy, 7.2, ws.activated ? '#54f0ff' : '#ffbb4d', '#101f30');
    }

    // Realm cartographic typography banners
    atlasCtx.font = '700 12px Georgia, serif';
    atlasCtx.textAlign = 'center';
    atlasCtx.textBaseline = 'middle';
    for (const bm of BIOMES) {
      const [bx, by] = worldToAtlas(bm.center.x, bm.center.z, w, h);
      const labelY = bm.id === 'lake'
        ? by + 35
        : bm.id === 'peaks'
          ? by - 28
          : bm.id === 'canyon'
            ? by + 40
            : by + 27;
      atlasCtx.fillStyle = 'rgba(10, 20, 34, 0.8)';
      const tw = atlasCtx.measureText(bm.name).width + 12;
      atlasCtx.fillRect(bx - tw * 0.5, labelY - 9, tw, 18);
      atlasCtx.strokeStyle = 'rgba(235, 198, 114, 0.45)';
      atlasCtx.lineWidth = 1;
      atlasCtx.strokeRect(bx - tw * 0.5, labelY - 9, tw, 18);
      atlasCtx.fillStyle = '#f9ecc8';
      atlasCtx.fillText(bm.name, bx, labelY + 0.5);
    }

    const [px, py] = worldToAtlas(playerState.x, playerState.z, w, h);
    drawPlayerArrow(atlasCtx, px, py, playerState.facing, playerState.inVehicle);

    // Ornate compass rose in lower-left ocean corner
    drawCompassRose(atlasCtx, 42, h - 42, 18);

    // Gilded outer map frame
    atlasCtx.strokeStyle = 'rgba(242, 206, 122, 0.92)';
    atlasCtx.lineWidth = 2.4;
    atlasCtx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  }

  return {
    renderMinimap,
    renderAtlas,
  };
}
