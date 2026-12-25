// Synchronized 1:1 cartographic relief baker (strictly derived from sampleTerrainHeight),
// live circular HUD minimap, and high-clarity 5-Realm World Atlas featuring glowing
// golden sky-leyline arcs, 12 Windrings, 12 landmarks, 8 roads, 4 viaducts & 5 beacons.

import { BIOMES, BRIDGES, LANDMARKS, ROAD_NETWORK, WATER_LEVEL, WINDRINGS, WORLD_HALF, WORLD_SIZE } from './config.js';
import { clamp, lerp, smoothstep } from './noise-math.js';
import { sampleBiomeWeights, sampleRoadDistance, sampleTerrainHeight } from './world-terrain.js';

export function bakeTopographicAtlasCanvas(bakeSize = 440) {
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

      const dx = (hR - hL) * 0.3;
      const dz = (hD - hU) * 0.3;
      const shade = clamp(0.95 - dx * 0.15 - dz * 0.15, 0.54, 1.3);

      let r;
      let g;
      let b;

      if (h <= WATER_LEVEL) {
        const depth = clamp(-h / 9.8, 0, 1);
        r = lerp(38, 12, depth);
        g = lerp(172, 66, depth);
        b = lerp(198, 128, depth);
        // Cartographic nautical coastal ripples around fjords & sea stacks
        if (h > -0.78) {
          r = lerp(r, 214, 0.7);
          g = lerp(g, 248, 0.7);
          b = lerp(b, 255, 0.7);
        } else if (h > -2.4 && h < -1.75) {
          r = lerp(r, 146, 0.38);
          g = lerp(g, 226, 0.38);
          b = lerp(b, 240, 0.38);
        } else if (h > -4.6 && h < -4.1) {
          r = lerp(r, 82, 0.22);
          g = lerp(g, 178, 0.22);
          b = lerp(b, 212, 0.22);
        }
      } else {
        const w = sampleBiomeWeights(wx, wz);
        const snowT = smoothstep(22, 36, h);
        const rV = 112; const gV = 184; const bV = 92;
        const rF = 48; const gF = 132; const bF = 74;
        const rC = 216; const gC = 118; const bC = 66;
        const rP = lerp(108, 244, snowT);
        const gP = lerp(128, 249, snowT);
        const bP = lerp(146, 255, snowT);

        r = rV * w.village + rF * w.forest + rC * w.canyon + rP * w.peaks;
        g = gV * w.village + gF * w.forest + gC * w.canyon + gP * w.peaks;
        b = bV * w.village + bF * w.forest + bC * w.canyon + bP * w.peaks;

        if (h < 2.2) {
          const st = 1 - h / 2.2;
          r = lerp(r, 238, st * 0.7);
          g = lerp(g, 214, st * 0.7);
          b = lerp(b, 158, st * 0.7);
        }

        const mod = ((h % 8.5) + 8.5) % 8.5;
        const contour = mod < 0.6 ? 0.85 : 1.0;

        const rd = sampleRoadDistance(wx, wz);
        if (rd < 4.6) {
          const rt = 1 - smoothstep(1.8, 4.6, rd);
          r = lerp(r, 248, rt * 0.88);
          g = lerp(g, 224, rt * 0.88);
          b = lerp(b, 160, rt * 0.88);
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

  // Crisp parchment-gold dashed overland roads
  bCtx.strokeStyle = 'rgba(255, 244, 198, 0.78)';
  bCtx.lineWidth = 2.0;
  bCtx.setLineDash([5, 3.5]);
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

  // Gilded stone viaduct spans
  bCtx.strokeStyle = '#ffefbe';
  bCtx.lineWidth = 4.5;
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
  ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(9, 19, 34, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 204, 120, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(4.2, 0);
    ctx.lineTo(0, 3.4);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#ffe585' : '#d6b672';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(-4.2, 0);
    ctx.lineTo(0, 3.4);
    ctx.closePath();
    ctx.fillStyle = '#7c6030';
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ffe585';
  ctx.font = '700 10.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -r - 10);
  ctx.restore();
}

export function createMapSystem(minimapCanvas, atlasCanvas, callbacks) {
  const baked = bakeTopographicAtlasCanvas(440);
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
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  function drawPlayerArrow(ctx, x, y, yaw, inVehicle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI - yaw);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 17, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fillStyle = inVehicle ? 'rgba(90, 238, 255, 0.34)' : 'rgba(255, 230, 130, 0.3)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fillStyle = inVehicle ? '#59f2ff' : '#ffe169';
    ctx.fill();
    ctx.lineWidth = 1.6;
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

    miniCtx.fillStyle = '#0d3f6e';
    miniCtx.fillRect(0, 0, w, h);
    miniCtx.drawImage(baked, offsetX, offsetY, drawW, drawH);

    const toMini = (wx, wz) => [
      cx + (wx - playerState.x) * scale,
      cy + (wz - playerState.z) * scale,
    ];

    // Draw active glowing sky-leyline rays toward Astrolabe Citadel on minimap
    const [citX, citY] = toMini(18, -182);
    for (const ws of questSys.waystones) {
      if (!ws.activated || ws.id === 'shrine_frost') continue;
      const [bx, by] = toMini(ws.x, ws.z);
      miniCtx.save();
      miniCtx.strokeStyle = 'rgba(255, 224, 118, 0.72)';
      miniCtx.lineWidth = 2.0;
      miniCtx.beginPath();
      miniCtx.moveTo(bx, by);
      miniCtx.lineTo(citX, citY);
      miniCtx.stroke();
      miniCtx.restore();
    }

    if (objective) {
      const [ox, oy] = toMini(objective.x, objective.z);
      miniCtx.save();
      miniCtx.strokeStyle = 'rgba(255, 232, 128, 0.92)';
      miniCtx.lineWidth = 2.1;
      miniCtx.setLineDash([4, 3.5]);
      miniCtx.beginPath();
      miniCtx.moveTo(cx, cy);
      miniCtx.lineTo(ox, oy);
      miniCtx.stroke();
      miniCtx.restore();
    }

    // Nearby Sky-Current Windrings (cyan rings)
    for (const wr of WINDRINGS) {
      const [rx, ry] = toMini(wr.x, wr.z);
      miniCtx.beginPath();
      miniCtx.arc(rx, ry, 3.2, 0, Math.PI * 2);
      miniCtx.strokeStyle = '#6cf7ff';
      miniCtx.lineWidth = 1.4;
      miniCtx.stroke();
    }

    for (const sh of questSys.chartShards) {
      if (sh.collected) continue;
      const [mx, my] = toMini(sh.x, sh.z);
      drawPin(miniCtx, mx, my, '#fff099', '#5e4208', 2.4);
    }

    const activeCargo = questSys.getActiveCargo();
    if (activeCargo) {
      const [dx, dy] = toMini(activeCargo.toX, activeCargo.toZ);
      drawPin(miniCtx, dx, dy, '#62f5a6', '#0c3b22', 4.4);
    }

    for (const en of entities.enemies) {
      if (!en.alive) continue;
      const [mx, my] = toMini(en.x, en.z);
      drawPin(miniCtx, mx, my, '#ff5c4d', '#3a0f0c', 2.8);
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
      drawDiamond(miniCtx, px, py, 5.2, '#ffe066', '#2b1b05');
    }

    drawPlayerArrow(miniCtx, cx, cy, playerState.facing, playerState.inVehicle);
    miniCtx.restore();

    miniCtx.beginPath();
    miniCtx.arc(cx, cy, r, 0, Math.PI * 2);
    miniCtx.lineWidth = 2.8;
    miniCtx.strokeStyle = 'rgba(242, 206, 122, 0.94)';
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
    atlasCtx.fillStyle = '#0b2e52';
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

    // Draw luminous Golden Sky-Leylines linking every lit Beacon straight into Frostcrown Citadel!
    const [citX, citY] = worldToAtlas(18, -182, w, h);
    for (const ws of questSys.waystones) {
      if (!ws.activated || ws.id === 'shrine_frost') continue;
      const [bx, by] = worldToAtlas(ws.x, ws.z, w, h);
      const midX = (bx + citX) * 0.5 + (bx < citX ? -18 : 18);
      const midY = (by + citY) * 0.5 - 14;
      atlasCtx.save();
      atlasCtx.strokeStyle = 'rgba(94, 242, 255, 0.34)';
      atlasCtx.lineWidth = 7;
      atlasCtx.beginPath();
      atlasCtx.moveTo(bx, by);
      atlasCtx.quadraticCurveTo(midX, midY, citX, citY);
      atlasCtx.stroke();

      atlasCtx.strokeStyle = '#ffea8a';
      atlasCtx.lineWidth = 2.6;
      atlasCtx.beginPath();
      atlasCtx.moveTo(bx, by);
      atlasCtx.quadraticCurveTo(midX, midY, citX, citY);
      atlasCtx.stroke();
      atlasCtx.restore();
    }

    // Active route highlight
    if (objective) {
      const [p0x, p0y] = worldToAtlas(playerState.x, playerState.z, w, h);
      const [p1x, p1y] = worldToAtlas(objective.x, objective.z, w, h);
      atlasCtx.save();
      atlasCtx.strokeStyle = '#ffe878';
      atlasCtx.lineWidth = 2.8;
      atlasCtx.setLineDash([8, 5]);
      atlasCtx.beginPath();
      atlasCtx.moveTo(p0x, p0y);
      atlasCtx.lineTo(p1x, p1y);
      atlasCtx.stroke();
      atlasCtx.restore();
    }

    // 12 Sky-Current Windrings (bright emerald-cyan rings)
    for (const wr of WINDRINGS) {
      const [rx, ry] = worldToAtlas(wr.x, wr.z, w, h);
      atlasCtx.beginPath();
      atlasCtx.arc(rx, ry, 4.4, 0, Math.PI * 2);
      atlasCtx.strokeStyle = '#74ffb8';
      atlasCtx.lineWidth = 2.0;
      atlasCtx.stroke();
    }

    // 24 Chart-Shards
    for (const sh of questSys.chartShards) {
      if (sh.collected) continue;
      const [sx, sy] = worldToAtlas(sh.x, sh.z, w, h);
      drawPin(atlasCtx, sx, sy, '#ffe780', '#4f3506', 2.8);
    }

    // 12 Landmarks markers
    for (const lm of LANDMARKS) {
      const [lx, ly] = worldToAtlas(lm.x, lm.z, w, h);
      drawPin(atlasCtx, lx, ly, '#fff6da', '#261b0b', 4.4);
    }

    // 5 Leyline Beacons
    for (const ws of questSys.waystones) {
      const [wx, wy] = worldToAtlas(ws.x, ws.z, w, h);
      drawDiamond(atlasCtx, wx, wy, 8.6, ws.activated ? '#54f0ff' : '#ffbb4d', '#101f30');
    }

    // Bold cartographic realm banners (high contrast for thumbnail legibility!)
    atlasCtx.font = '700 13.5px Georgia, serif';
    atlasCtx.textAlign = 'center';
    atlasCtx.textBaseline = 'middle';
    for (const bm of BIOMES) {
      const [bx, by] = worldToAtlas(bm.center.x, bm.center.z, w, h);
      const labelY = bm.id === 'lake'
        ? by + 40
        : bm.id === 'peaks'
          ? by - 32
          : bm.id === 'canyon'
            ? by + 44
            : by + 32;
      atlasCtx.fillStyle = 'rgba(10, 20, 34, 0.84)';
      const tw = atlasCtx.measureText(bm.name).width + 14;
      atlasCtx.fillRect(bx - tw * 0.5, labelY - 10, tw, 20);
      atlasCtx.strokeStyle = 'rgba(235, 198, 114, 0.58)';
      atlasCtx.lineWidth = 1.2;
      atlasCtx.strokeRect(bx - tw * 0.5, labelY - 10, tw, 20);
      atlasCtx.fillStyle = '#faeed0';
      atlasCtx.fillText(bm.name, bx, labelY + 0.5);
    }

    const [px, py] = worldToAtlas(playerState.x, playerState.z, w, h);
    drawPlayerArrow(atlasCtx, px, py, playerState.facing, playerState.inVehicle);

    drawCompassRose(atlasCtx, 48, h - 48, 20);

    // Ornate double gilded cartographic border
    atlasCtx.strokeStyle = 'rgba(242, 206, 122, 0.94)';
    atlasCtx.lineWidth = 2.6;
    atlasCtx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    atlasCtx.strokeStyle = 'rgba(242, 206, 122, 0.36)';
    atlasCtx.lineWidth = 1.0;
    atlasCtx.strokeRect(pad + 5, pad + 5, w - (pad + 5) * 2, h - (pad + 5) * 2);
  }

  return {
    renderMinimap,
    renderAtlas,
  };
}
