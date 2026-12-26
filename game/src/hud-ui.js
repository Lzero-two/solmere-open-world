// HUD presentation controller: vitals, compass bar, quest tracker, region banner,
// NPC dialogue box, World Atlas panel, inventory drawer, and action prompts.

import { ITEM_CATALOG, LANDMARKS } from './config.js';
import { wrapAngle } from './noise-math.js';

export function createHudController(handlers) {
  const el = {
    titleScreen: document.getElementById('title-screen'),
    startBtn: document.getElementById('btn-start-game'),
    hpFill: document.getElementById('hp-fill'),
    hpText: document.getElementById('hp-text'),
    stamFill: document.getElementById('stamina-fill'),
    stamText: document.getElementById('stamina-text'),
    goldValue: document.getElementById('gold-value'),
    shrineCount: document.getElementById('shrine-count'),
    elixirCount: document.getElementById('elixir-count'),
    modeBadge: document.getElementById('mode-badge'),
    compassStrip: document.getElementById('compass-markers'),
    compassObjText: document.getElementById('compass-objective'),
    regionName: document.getElementById('region-name'),
    regionSub: document.getElementById('region-sub'),
    timeWeather: document.getElementById('time-weather-pill'),
    questList: document.getElementById('quest-list'),
    promptBanner: document.getElementById('interact-prompt'),
    toastStack: document.getElementById('toast-stack'),
    regionToast: document.getElementById('region-banner'),
    regionToastTitle: document.getElementById('region-banner-title'),
    regionToastSub: document.getElementById('region-banner-sub'),
    dialogueBox: document.getElementById('dialogue-panel'),
    dialogueName: document.getElementById('dialogue-name'),
    dialogueRole: document.getElementById('dialogue-role'),
    dialogueText: document.getElementById('dialogue-text'),
    dialogueClose: document.getElementById('dialogue-close'),
    atlasDrawer: document.getElementById('atlas-drawer'),
    atlasWaystones: document.getElementById('atlas-waystone-list'),
    atlasClose: document.getElementById('atlas-close'),
    invPanel: document.getElementById('inventory-panel'),
    invGrid: document.getElementById('inventory-grid'),
    invClose: document.getElementById('inventory-close'),
    brewBtn: document.getElementById('btn-brew-elixir'),
    btnSkiff: document.getElementById('btn-skiff'),
    btnAtlas: document.getElementById('btn-atlas'),
    btnInv: document.getElementById('btn-inv'),
    btnTime: document.getElementById('btn-time'),
    btnWeather: document.getElementById('btn-weather'),
    btnAudio: document.getElementById('btn-audio'),
    minimapWrap: document.getElementById('minimap-wrap'),
    rightHud: document.getElementById('right-hud'),
    compassHud: document.getElementById('compass-hud'),
  };

  let atlasOpen = false;
  let invOpen = false;
  let dialogueOpen = false;
  let regionBannerTimer = 0;

  el.startBtn.addEventListener('click', () => {
    handlers.onStartGame();
  });
  el.dialogueClose.addEventListener('click', () => closeDialogue());
  el.atlasClose.addEventListener('click', () => setAtlasOpen(false));
  el.invClose.addEventListener('click', () => setInventoryOpen(false));
  el.brewBtn.addEventListener('click', () => handlers.onBrewElixir());
  el.btnSkiff.addEventListener('click', () => handlers.onToggleVehicle());
  el.btnAtlas.addEventListener('click', () => handlers.onToggleAtlas());
  el.minimapWrap.addEventListener('click', () => handlers.onToggleAtlas());
  el.btnInv.addEventListener('click', () => handlers.onToggleInventory());
  el.btnTime.addEventListener('click', () => handlers.onCycleTime());
  el.btnWeather.addEventListener('click', () => handlers.onCycleWeather());
  el.btnAudio.addEventListener('click', () => {
    const muted = handlers.onToggleMute();
    el.btnAudio.textContent = muted ? 'Audio: Off' : 'Audio: On';
  });

  function hideTitle() {
    el.titleScreen.classList.add('hidden');
  }

  function showRegionBanner(name, subtitle) {
    el.regionToastTitle.textContent = name;
    el.regionToastSub.textContent = subtitle;
    el.regionToast.classList.add('visible');
    regionBannerTimer = 3.2;
  }

  function openDialogue(npc) {
    dialogueOpen = true;
    el.dialogueName.textContent = npc.name;
    el.dialogueRole.textContent = npc.role;
    el.dialogueText.textContent = npc.greeting;
    el.dialogueBox.classList.remove('hidden');
  }

  function closeDialogue() {
    dialogueOpen = false;
    el.dialogueBox.classList.add('hidden');
  }

  function setAtlasOpen(open) {
    atlasOpen = Boolean(open);
    el.atlasDrawer.classList.toggle('hidden', !atlasOpen);
    // Hide top-right minimap & top compass while Atlas drawer is open to prevent any border overlap
    el.rightHud.classList.toggle('hidden', atlasOpen);
    el.compassHud.classList.toggle('hidden', atlasOpen);
    if (atlasOpen) setInventoryOpen(false);
  }

  function setInventoryOpen(open) {
    invOpen = Boolean(open);
    el.invPanel.classList.toggle('hidden', !invOpen);
    if (invOpen) setAtlasOpen(false);
  }

  function renderWaystoneButtons(questSys) {
    el.atlasWaystones.innerHTML = '';
    for (const ws of questSys.waystones) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ws-btn ${ws.activated ? 'active' : 'locked'}`;
      btn.innerHTML = `<span class="ws-dot"></span><span class="ws-name">${ws.name}</span><span class="ws-tag">${ws.activated ? 'Fast Travel' : 'Unlit'}</span>`;
      btn.addEventListener('click', () => {
        if (ws.activated) {
          handlers.onFastTravel(ws);
          setAtlasOpen(false);
        } else {
          handlers.onPinWaypoint(ws.x, ws.z, ws.name);
        }
      });
      el.atlasWaystones.appendChild(btn);
    }
  }

  function renderInventory(questSys) {
    el.invGrid.innerHTML = '';
    for (const [id, meta] of Object.entries(ITEM_CATALOG)) {
      const count = questSys.inventory.items[id] ?? 0;
      const card = document.createElement('div');
      card.className = 'inv-card';
      card.innerHTML = `
        <div class="inv-head">
          <span class="inv-icon" style="color:${meta.color}">${meta.icon}</span>
          <span class="inv-qty">×${count}</span>
        </div>
        <div class="inv-title">${meta.name}</div>
        <div class="inv-desc">${meta.desc}</div>
      `;
      if (id === 'sunleaf_elixir' && count > 0) {
        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.className = 'mini-action';
        useBtn.textContent = 'Drink [Q]';
        useBtn.addEventListener('click', () => handlers.onUseElixir());
        card.appendChild(useBtn);
      }
      el.invGrid.appendChild(card);
    }
  }

  function updateCompass(cameraYaw, playerState, objective) {
    // Camera forward vector in XZ is (-sin(yaw), -cos(yaw)); north is (0, -1) -> angle 0
    const viewAngle = Math.atan2(-Math.sin(cameraYaw), -Math.cos(cameraYaw));
    const fovHalf = 1.15;
    const markers = [
      { label: 'N', angle: 0, cls: 'cardinal' },
      { label: 'E', angle: Math.PI * 0.5, cls: 'cardinal' },
      { label: 'S', angle: Math.PI, cls: 'cardinal' },
      { label: 'W', angle: -Math.PI * 0.5, cls: 'cardinal' },
    ];

    for (const lm of LANDMARKS) {
      const ang = Math.atan2(lm.x - playerState.x, -(lm.z - playerState.z));
      markers.push({ label: '◆', title: lm.name, angle: ang, cls: 'landmark' });
    }
    if (objective) {
      const objAng = Math.atan2(objective.x - playerState.x, -(objective.z - playerState.z));
      const dist = Math.round(Math.hypot(objective.x - playerState.x, objective.z - playerState.z));
      markers.push({ label: '★', angle: objAng, cls: 'objective' });
      el.compassObjText.textContent = `${objective.label} · ${dist}m`;
    }

    let html = '';
    for (let i = 0; i < markers.length; i += 1) {
      const m = markers[i];
      const rel = wrapAngle(m.angle - viewAngle);
      if (Math.abs(rel) > fovHalf) continue;
      const pct = 50 + (rel / fovHalf) * 46;
      html += `<span class="c-mark ${m.cls}" style="left:${pct.toFixed(1)}%">${m.label}</span>`;
    }
    el.compassStrip.innerHTML = html;
  }

  let lastWaystoneSig = '';
  let lastInvSig = '';
  let lastQuestHtml = '';
  let lastToastHtml = '';
  let lastPrompt = null;

  function update(dt, stateBundle) {
    const { playerState, questSys, biome, atmo, cameraYaw, objective, nearestPrompt } = stateBundle;

    if (regionBannerTimer > 0) {
      regionBannerTimer -= dt;
      if (regionBannerTimer <= 0) el.regionToast.classList.remove('visible');
    }

    el.hpFill.style.width = `${Math.round((playerState.hp / playerState.maxHp) * 100)}%`;
    el.hpText.textContent = `${Math.round(playerState.hp)}/${playerState.maxHp}`;
    el.stamFill.style.width = `${Math.round((playerState.stamina / playerState.maxStamina) * 100)}%`;
    el.stamText.textContent = `${Math.round(playerState.stamina)}`;
    el.goldValue.textContent = `${questSys.inventory.gold}`;
    const lit = questSys.waystones.filter((w) => w.activated).length;
    el.shrineCount.textContent = `${lit}/5`;
    el.elixirCount.textContent = `${questSys.inventory.items.sunleaf_elixir}`;

    el.modeBadge.textContent = playerState.inVehicle
      ? (playerState.skiff.overWater ? 'SKIFF · HYDRO' : 'ZEPHYR SKIFF')
      : (playerState.gliding ? 'SUNWING GLIDER' : 'ON FOOT');
    el.modeBadge.className = `mode-badge ${playerState.inVehicle ? 'skiff' : 'foot'}`;

    el.regionName.textContent = biome.name;
    el.regionSub.textContent = biome.subtitle;
    el.timeWeather.textContent = `${atmo.getClockText()} · ${atmo.getTimeLabel()} · ${atmo.getWeatherLabel()}`;

    updateCompass(cameraYaw, playerState, objective);

    // Quest tracker panel (compact & legible even on shrunk contact sheet)
    let qHtml = '';
    for (const q of questSys.quests) {
      const doneCls = q.completed ? 'done' : '';
      qHtml += `
        <div class="q-item ${q.type === 'MAIN' ? 'main' : 'side'} ${doneCls}">
          <div class="q-row">
            <span class="q-tag">${q.type}</span>
            <span class="q-title">${q.title}</span>
            <span class="q-prog">${q.progress}/${q.goal}</span>
          </div>
        </div>
      `;
    }
    if (qHtml !== lastQuestHtml) {
      lastQuestHtml = qHtml;
      el.questList.innerHTML = qHtml;
    }

    // Context interact prompt
    if (nearestPrompt !== lastPrompt) {
      lastPrompt = nearestPrompt;
      if (nearestPrompt) {
        el.promptBanner.textContent = nearestPrompt;
        el.promptBanner.classList.remove('hidden');
      } else {
        el.promptBanner.classList.add('hidden');
      }
    }

    // Floating event notifications
    let toastHtml = '';
    for (const n of questSys.notifications) {
      toastHtml += `<div class="toast ${n.tone}">${n.text}</div>`;
    }
    if (toastHtml !== lastToastHtml) {
      lastToastHtml = toastHtml;
      el.toastStack.innerHTML = toastHtml;
    }

    const wsSig = questSys.waystones.map((w) => (w.activated ? '1' : '0')).join('');
    if (atlasOpen && wsSig !== lastWaystoneSig) {
      lastWaystoneSig = wsSig;
      renderWaystoneButtons(questSys);
    }

    const invSig = JSON.stringify(questSys.inventory.items);
    if (invOpen && invSig !== lastInvSig) {
      lastInvSig = invSig;
      renderInventory(questSys);
    }
  }

  return {
    hideTitle,
    showRegionBanner,
    openDialogue,
    closeDialogue,
    setAtlasOpen,
    setInventoryOpen,
    isAtlasOpen: () => atlasOpen,
    isInventoryOpen: () => invOpen,
    isDialogueOpen: () => dialogueOpen,
    update,
    forceRefreshPanels(questSys) {
      renderWaystoneButtons(questSys);
      renderInventory(questSys);
    },
  };
}
