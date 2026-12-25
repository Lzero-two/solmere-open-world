// HUD presentation controller: gilded translucent explorer vitals, animated counter feedback
// (Beacons, Chart-Shards, Windrings, Cargoes, Monuments), celestial compass, clickable
// time-of-day shift, compact NPC dialogue, high-clarity 1:1 Atlas drawer & Victory ceremony.

import { ITEM_CATALOG, LANDMARKS } from './config.js';
import { wrapAngle } from './noise-math.js';

export function createHudController(handlers) {
  const el = {
    titleScreen: document.getElementById('title-screen'),
    startBtn: document.getElementById('btn-start-game'),
    leftHud: document.getElementById('left-hud'),
    rightHud: document.getElementById('right-hud'),
    compassHud: document.getElementById('compass-hud'),
    hpFill: document.getElementById('hp-fill'),
    hpText: document.getElementById('hp-text'),
    stamFill: document.getElementById('stamina-fill'),
    stamText: document.getElementById('stamina-text'),
    goldValue: document.getElementById('gold-value'),
    shrineCount: document.getElementById('shrine-count'),
    shardCount: document.getElementById('shard-count'),
    ringCount: document.getElementById('ring-count'),
    cargoCount: document.getElementById('cargo-count'),
    landmarkCount: document.getElementById('landmark-count'),
    pillBeacons: document.getElementById('pill-beacons'),
    pillShards: document.getElementById('pill-shards'),
    pillRings: document.getElementById('pill-rings'),
    pillCargoes: document.getElementById('pill-cargoes'),
    elixirCount: document.getElementById('elixir-count'),
    activeCargoPill: document.getElementById('active-cargo-pill'),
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
    milestoneBanner: document.getElementById('milestone-banner'),
    milestoneTitle: document.getElementById('milestone-title'),
    milestoneSub: document.getElementById('milestone-sub'),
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
    victoryModal: document.getElementById('victory-modal'),
    victoryStats: document.getElementById('victory-stats'),
    victoryContinue: document.getElementById('btn-victory-continue'),
    minimapWrap: document.getElementById('minimap-wrap'),
    bottomDock: document.getElementById('bottom-dock'),
  };

  let atlasOpen = false;
  let invOpen = false;
  let dialogueOpen = false;
  let regionBannerTimer = 0;
  let hideDockMode = false;

  document.body.classList.add('title-active');

  const prevCounts = { beacons: 1, shards: 0, rings: 0, cargoes: 0 };

  function flashPill(pillEl) {
    if (!pillEl) return;
    pillEl.classList.remove('pop-flash');
    void pillEl.offsetWidth;
    pillEl.classList.add('pop-flash');
    setTimeout(() => pillEl.classList.remove('pop-flash'), 420);
  }

  el.startBtn.addEventListener('click', () => {
    hideTitle();
    handlers.onStartGame();
  });
  el.dialogueClose.addEventListener('click', () => closeDialogue());
  el.atlasClose.addEventListener('click', () => setAtlasOpen(false));
  el.invClose.addEventListener('click', () => setInventoryOpen(false));
  el.brewBtn.addEventListener('click', () => handlers.onBrewElixir());
  el.victoryContinue.addEventListener('click', () => {
    el.victoryModal.classList.add('hidden');
    if (handlers.onDismissVictory) handlers.onDismissVictory();
  });
  el.minimapWrap.addEventListener('click', () => setAtlasOpen(!atlasOpen));
  el.timeWeather.addEventListener('click', () => handlers.onCycleTime());

  function hideTitle() {
    el.titleScreen.classList.add('hidden');
    document.body.classList.remove('title-active');
  }

  function setDockVisible(visible) {
    hideDockMode = !visible;
    el.bottomDock.classList.toggle('hidden', hideDockMode || atlasOpen || dialogueOpen);
  }

  function showRegionBanner(name, subtitle) {
    el.regionToastTitle.textContent = name;
    el.regionToastSub.textContent = subtitle;
    el.regionToast.classList.add('visible');
    regionBannerTimer = 3.0;
  }

  function openDialogue(npc) {
    dialogueOpen = true;
    el.dialogueName.textContent = npc.name;
    el.dialogueRole.textContent = npc.role;
    el.dialogueText.textContent = npc.greeting;
    el.dialogueBox.classList.remove('hidden');
    el.bottomDock.classList.add('hidden');
  }

  function closeDialogue() {
    dialogueOpen = false;
    el.dialogueBox.classList.add('hidden');
    if (!atlasOpen && !hideDockMode) el.bottomDock.classList.remove('hidden');
  }

  function setAtlasOpen(open) {
    atlasOpen = Boolean(open);
    el.atlasDrawer.classList.toggle('hidden', !atlasOpen);
    el.leftHud.classList.toggle('hidden', atlasOpen);
    el.rightHud.classList.toggle('hidden', atlasOpen);
    el.compassHud.classList.toggle('hidden', atlasOpen);
    el.bottomDock.classList.toggle('hidden', atlasOpen || dialogueOpen || hideDockMode);
    if (atlasOpen) setInventoryOpen(false);
  }

  function setInventoryOpen(open) {
    invOpen = Boolean(open);
    el.invPanel.classList.toggle('hidden', !invOpen);
    if (invOpen) setAtlasOpen(false);
  }

  function renderWaystoneButtons(questSys) {
    el.atlasWaystones.innerHTML = '';
    const shortNames = {
      shrine_hearthwind: 'Hearthwind',
      shrine_lumen: 'Lumen Spire',
      shrine_verdant: 'Canopy',
      shrine_cinder: 'Obelisk',
      shrine_frost: 'Citadel',
    };
    for (const ws of questSys.waystones) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ws-chip ${ws.activated ? 'active' : 'locked'}`;
      btn.title = ws.activated ? `Fast travel to ${ws.name}` : `Pin route to ${ws.name}`;
      btn.innerHTML = `<span class="ws-dot"></span><span>${shortNames[ws.id] || ws.name}</span>`;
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

  function renderVictoryOverlay(questSys) {
    const s = questSys.getSummaryCounts();
    el.victoryStats.innerHTML = `
      <div class="v-stat"><strong>${s.beaconsLit}/${s.beaconsTotal}</strong><span>Leylines Lit</span></div>
      <div class="v-stat"><strong>${s.shardsFound}/${s.shardsTotal}</strong><span>Chart-Shards</span></div>
      <div class="v-stat"><strong>${s.windringsPassed}/${s.windringsTotal}</strong><span>Windrings</span></div>
      <div class="v-stat"><strong>${s.cargoesDone}/${s.cargoesTotal}</strong><span>Cargoes</span></div>
      <div class="v-stat"><strong>${s.landmarksFound}/${s.landmarksTotal}</strong><span>Monuments</span></div>
      <div class="v-stat"><strong>${questSys.inventory.gold}G</strong><span>Expedition Gold</span></div>
    `;
    el.victoryModal.classList.remove('hidden');
  }

  function updateCompass(cameraYaw, playerState, objective) {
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
      markers.push({ label: '◆', angle: ang, cls: 'landmark' });
    }
    if (objective) {
      const objAng = Math.atan2(objective.x - playerState.x, -(objective.z - playerState.z));
      const dist = Math.round(Math.hypot(objective.x - playerState.x, objective.z - playerState.z));
      markers.push({ label: '★', angle: objAng, cls: 'objective' });
      el.compassObjText.textContent = `★ ${objective.label} · ${dist}m`;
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

  function update(dt, stateBundle) {
    const { playerState, questSys, biome, atmo, cameraYaw, objective, nearestPrompt } = stateBundle;
    const counts = questSys.getSummaryCounts();

    if (regionBannerTimer > 0) {
      regionBannerTimer -= dt;
      if (regionBannerTimer <= 0) el.regionToast.classList.remove('visible');
    }

    el.hpFill.style.width = `${Math.round((playerState.hp / playerState.maxHp) * 100)}%`;
    el.hpText.textContent = `${Math.round(playerState.hp)}`;
    el.stamFill.style.width = `${Math.round((playerState.stamina / playerState.maxStamina) * 100)}%`;
    el.stamText.textContent = `${Math.round(playerState.stamina)}`;
    el.goldValue.textContent = `${questSys.inventory.gold}`;

    if (counts.beaconsLit !== prevCounts.beacons) { prevCounts.beacons = counts.beaconsLit; flashPill(el.pillBeacons); }
    if (counts.shardsFound !== prevCounts.shards) { prevCounts.shards = counts.shardsFound; flashPill(el.pillShards); }
    if (counts.windringsPassed !== prevCounts.rings) { prevCounts.rings = counts.windringsPassed; flashPill(el.pillRings); }
    if (counts.cargoesDone !== prevCounts.cargoes) { prevCounts.cargoes = counts.cargoesDone; flashPill(el.pillCargoes); }

    el.shrineCount.textContent = `${counts.beaconsLit}/${counts.beaconsTotal}`;
    el.shardCount.textContent = `${counts.shardsFound}/${counts.shardsTotal}`;
    el.ringCount.textContent = `${counts.windringsPassed}/${counts.windringsTotal}`;
    el.cargoCount.textContent = `${counts.cargoesDone}/${counts.cargoesTotal}`;
    el.landmarkCount.textContent = `${counts.landmarksFound}/${counts.landmarksTotal}`;
    el.elixirCount.textContent = `${questSys.inventory.items.sunleaf_elixir}`;

    const isGlide = !playerState.inVehicle && (playerState.gliding || playerState.heroPose === 'glide');
    el.modeBadge.textContent = playerState.inVehicle
      ? (playerState.skiff.overWater ? 'SKIFF · HYDRO' : 'ZEPHYR SKIFF')
      : (isGlide ? 'SUNWING GLIDE' : 'ON FOOT');
    el.modeBadge.className = `mode-badge ${playerState.inVehicle ? 'skiff' : isGlide ? 'glide' : 'foot'}`;

    el.regionName.textContent = biome.name;
    el.regionSub.textContent = biome.subtitle;
    el.timeWeather.textContent = `${atmo.getClockText()} · ${atmo.getTimeLabel()}`;

    updateCompass(cameraYaw, playerState, objective);

    let qHtml = '';
    const displayQuests = questSys.quests.slice(0, 3);
    for (const q of displayQuests) {
      qHtml += `
        <div class="q-item ${q.type === 'MAIN' ? 'main' : 'side'} ${q.completed ? 'done' : ''}">
          <div class="q-row">
            <span class="q-tag">${q.type}</span>
            <span class="q-title">${q.title}</span>
            <span class="q-prog">${q.progress}/${q.goal}</span>
          </div>
        </div>
      `;
    }
    el.questList.innerHTML = qHtml;

    const activeCargo = questSys.getActiveCargo();
    if (activeCargo) {
      const cd = Math.round(Math.hypot(activeCargo.toX - playerState.x, activeCargo.toZ - playerState.z));
      el.activeCargoPill.textContent = `Cargo: ${activeCargo.cargoLabel} → ${activeCargo.toName} (${cd}m)`;
      el.activeCargoPill.classList.remove('hidden');
    } else {
      el.activeCargoPill.classList.add('hidden');
    }

    if (nearestPrompt) {
      el.promptBanner.textContent = nearestPrompt;
      el.promptBanner.classList.remove('hidden');
    } else {
      el.promptBanner.classList.add('hidden');
    }

    const mb = questSys.getMilestoneBanner();
    if (mb && !atlasOpen) {
      el.milestoneTitle.textContent = mb.title;
      el.milestoneSub.textContent = mb.sub;
      el.milestoneBanner.classList.remove('hidden');
    } else {
      el.milestoneBanner.classList.add('hidden');
    }

    let toastHtml = '';
    for (const n of questSys.notifications) {
      toastHtml += `<div class="toast ${n.tone}">${n.text}</div>`;
    }
    el.toastStack.innerHTML = toastHtml;

    if (questSys.isVictoryActive() && el.victoryModal.classList.contains('hidden')) {
      renderVictoryOverlay(questSys);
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
    setDockVisible,
    showRegionBanner,
    openDialogue,
    closeDialogue,
    setAtlasOpen,
    setInventoryOpen,
    isAtlasOpen: () => atlasOpen,
    isInventoryOpen: () => invOpen,
    isDialogueOpen: () => dialogueOpen,
    isVictoryOpen: () => !el.victoryModal.classList.contains('hidden'),
    renderVictoryOverlay,
    update,
    forceRefreshPanels(questSys) {
      renderWaystoneButtons(questSys);
      renderInventory(questSys);
    },
  };
}
