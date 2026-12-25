// Quest progression, 5-Beacon Leyline win state, 12 Sky-Current Windrings, 24 Chart-Shards,
// 6 cross-realm Cargo Deliveries, 12 Landmark discoveries, and Alchemy inventory.

import { CARGO_CONTRACTS, CHART_SHARDS, ITEM_CATALOG, LANDMARKS, WAYSTONES, WINDRINGS } from './config.js';

export function buildInitialQuests() {
  return [
    {
      id: 'main_beacons',
      type: 'MAIN',
      title: 'Awaken 5 Leyline Beacons',
      summary: 'Rekindle all 5 Sundial Beacons to weave sky-leylines into Astrolabe Citadel.',
      progress: 1,
      goal: WAYSTONES.length,
      completed: false,
      rewardGold: 300,
    },
    {
      id: 'side_shards_chart',
      type: 'ATLAS',
      title: 'Recover 24 Chart-Shards',
      summary: 'Collect gilded Chart-Shards along roads, viaducts & 12 monuments.',
      progress: 0,
      goal: CHART_SHARDS.length,
      completed: false,
      rewardGold: 240,
    },
    {
      id: 'side_cargoes',
      type: 'CARGO',
      title: 'Deliver 6 Realm Cargoes',
      summary: 'Haul trade crates across Solmere harbors, canyons & alpine posts.',
      progress: 0,
      goal: CARGO_CONTRACTS.length,
      completed: false,
      rewardGold: 220,
    },
    {
      id: 'side_windrings',
      type: 'SKY',
      title: 'Ride 12 Sky Windrings',
      summary: 'Glide or skim through Sky-Current Windrings for slipstream boosts.',
      progress: 0,
      goal: WINDRINGS.length,
      completed: false,
      rewardGold: 180,
    },
    {
      id: 'side_herbs',
      type: 'SIDE',
      title: 'Moondew Harvest',
      summary: 'Gather 4 glowing Moondew Blooms in Verdant Weald for Linna.',
      progress: 1,
      goal: 4,
      completed: false,
      rewardGold: 90,
    },
    {
      id: 'side_chests',
      type: 'SIDE',
      title: 'Hidden Landmark Chests',
      summary: 'Open 4 hidden treasure chests across Solmere.',
      progress: 0,
      goal: 4,
      completed: false,
      rewardGold: 140,
    },
  ];
}

export function createQuestAndInventory() {
  const waystones = WAYSTONES.map((w) => ({ ...w }));
  const cargoes = CARGO_CONTRACTS.map((c) => ({ ...c, status: 'available' }));
  const chartShards = CHART_SHARDS.map((s) => ({ ...s, collected: false }));
  const passedWindrings = new Set();

  const inventory = {
    gold: 65,
    items: {
      chart_shard: 0,
      moondew: 1,
      cinder_shard: 0,
      frost_quartz: 0,
      sunleaf_elixir: 2,
      ancient_relic: 0,
    },
  };

  const quests = buildInitialQuests();
  const discoveredRealms = new Set(['Hearthwind Coast']);
  const discoveredLandmarks = new Set(['windmill', 'overlook_tower']);
  const notifications = [];
  let customWaypoint = null;
  let activeCargoId = null;
  let defeatedCount = 0;
  let victoryReached = false;
  let victoryDismissed = false;
  let milestoneBanner = null;
  let pulseCounter = 0;

  function pushNotice(text, tone = 'gold') {
    notifications.unshift({ text, tone, ttl: 4.0 });
    if (notifications.length > 3) notifications.length = 3;
    pulseCounter += 1;
  }

  function triggerMilestone(title, sub, tone = 'gold') {
    milestoneBanner = { title, sub, tone, ttl: 3.6 };
    pulseCounter += 1;
  }

  function updateNotices(dt) {
    for (let i = notifications.length - 1; i >= 0; i -= 1) {
      notifications[i].ttl -= dt;
      if (notifications[i].ttl <= 0) notifications.splice(i, 1);
    }
    if (milestoneBanner) {
      milestoneBanner.ttl -= dt;
      if (milestoneBanner.ttl <= 0) milestoneBanner = null;
    }
  }

  function getActiveCargo() {
    if (!activeCargoId) return null;
    return cargoes.find((c) => c.id === activeCargoId && c.status === 'carrying') || null;
  }

  function pickupCargo(cargoId) {
    const cargo = cargoes.find((c) => c.id === cargoId);
    if (!cargo || cargo.status !== 'available') return false;
    if (activeCargoId) {
      const prev = cargoes.find((c) => c.id === activeCargoId);
      if (prev && prev.status === 'carrying') prev.status = 'available';
    }
    cargo.status = 'carrying';
    activeCargoId = cargo.id;
    pushNotice(`Cargo Loaded: ${cargo.cargoLabel} → ${cargo.toName}`, 'cyan');
    triggerMilestone('CARGO ACCEPTED', `${cargo.title} · Deliver to ${cargo.toName}`, 'cyan');
    return true;
  }

  function deliverCargo(cargoId) {
    const cargo = cargoes.find((c) => c.id === cargoId);
    if (!cargo || cargo.status !== 'carrying') return false;
    cargo.status = 'delivered';
    if (activeCargoId === cargo.id) activeCargoId = null;
    inventory.gold += cargo.rewardGold;
    const delivered = cargoes.filter((c) => c.status === 'delivered').length;
    const q = quests.find((item) => item.id === 'side_cargoes');
    if (q) {
      q.progress = delivered;
      if (q.progress >= q.goal && !q.completed) {
        q.completed = true;
        inventory.gold += q.rewardGold;
        triggerMilestone('MASTER CARAVANEER', `All 6 Cargoes Delivered! (+${q.rewardGold}G)`, 'gold');
      } else {
        triggerMilestone('CARGO DELIVERED', `${cargo.title} (+${cargo.rewardGold}G · ${delivered}/${cargoes.length})`, 'mint');
      }
    }
    pushNotice(`Delivered ${cargo.cargoLabel}: +${cargo.rewardGold}G (${delivered}/${cargoes.length})`, 'mint');
    return { delivered, total: cargoes.length, skiffUpgraded: delivered >= 2 };
  }

  function recordWindringPass(ring, firstPass) {
    if (!firstPass) {
      pushNotice(`Slipstream Boost: ${ring.name}!`, 'cyan');
      return { count: passedWindrings.size, total: WINDRINGS.length };
    }
    passedWindrings.add(ring.id);
    inventory.gold += 25;
    const q = quests.find((item) => item.id === 'side_windrings');
    if (q) {
      q.progress = passedWindrings.size;
      if (q.progress >= q.goal && !q.completed) {
        q.completed = true;
        inventory.gold += q.rewardGold;
        triggerMilestone('SKYFLOW MASTER', `All 12 Windrings Charted! (+${q.rewardGold}G)`, 'cyan');
      }
    }
    pushNotice(`Windring Surged: ${ring.name} (${passedWindrings.size}/${WINDRINGS.length} · +25G)`, 'cyan');
    return { count: passedWindrings.size, total: WINDRINGS.length };
  }

  function collectChartShard(shardId) {
    const shard = chartShards.find((s) => s.id === shardId);
    if (!shard || shard.collected) return false;
    shard.collected = true;
    inventory.items.chart_shard += 1;
    inventory.gold += 20;
    const count = inventory.items.chart_shard;
    const q = quests.find((item) => item.id === 'side_shards_chart');
    if (q) {
      q.progress = count;
      if (q.progress >= q.goal && !q.completed) {
        q.completed = true;
        inventory.gold += q.rewardGold;
        triggerMilestone('MASTER CARTOGRAPHER', `All 24 Chart-Shards Recovered! (+${q.rewardGold}G)`, 'gold');
      } else if (count === 1 || count % 6 === 0) {
        const bonus = count === 1 ? 20 : 60;
        inventory.gold += bonus;
        triggerMilestone(
          count === 1 ? 'FIRST CHART-SHARD' : 'ATLAS MILESTONE',
          `${shard.name} (${count}/24 · +${bonus}G Bonus)`,
          'gold',
        );
      }
    }
    pushNotice(`Chart-Shard Found: ${shard.name} (${count}/${chartShards.length})`, 'gold');
    return { count, total: chartShards.length };
  }

  function addItem(itemId, count = 1) {
    if (!(itemId in inventory.items)) inventory.items[itemId] = 0;
    inventory.items[itemId] += count;
    const def = ITEM_CATALOG[itemId];
    if (def) pushNotice(`+ ${count} ${def.name}`, 'mint');

    if (itemId === 'moondew') {
      const q = quests.find((item) => item.id === 'side_herbs');
      if (q && !q.completed) {
        q.progress = Math.min(q.goal, inventory.items.moondew);
        if (q.progress >= q.goal) {
          q.completed = true;
          inventory.gold += q.rewardGold;
          inventory.items.sunleaf_elixir += 2;
          pushNotice(`Quest Complete: ${q.title} (+${q.rewardGold}G, +2 Elixirs)`, 'gold');
          triggerMilestone('QUEST COMPLETE', `${q.title} (+${q.rewardGold}G)`, 'mint');
        }
      }
    }
    return { skiffUpgraded: inventory.items.cinder_shard >= 3 };
  }

  function recordChestOpened(chest) {
    inventory.gold += chest.gold;
    inventory.items.ancient_relic += 1;
    pushNotice(`Opened ${chest.name}: +${chest.gold}G & Sundial Relic`, 'gold');
    const q = quests.find((item) => item.id === 'side_chests');
    if (q && !q.completed) {
      q.progress = Math.min(q.goal, q.progress + 1);
      if (q.progress >= q.goal) {
        q.completed = true;
        inventory.gold += q.rewardGold;
        triggerMilestone('RELIC HUNTER', `${q.title} (+${q.rewardGold}G)`, 'gold');
      }
    }
  }

  function recordEnemyDefeated(enemy) {
    defeatedCount += 1;
    const reward = enemy.type === 'frost' ? 50 : enemy.type === 'cinder' ? 38 : 30;
    inventory.gold += reward;
    pushNotice(`Defeated ${enemy.name}! +${reward}G`, 'amber');
    if (enemy.type === 'cinder') return addItem('cinder_shard', 1);
    if (enemy.type === 'frost') return addItem('frost_quartz', 1);
    return { skiffUpgraded: false };
  }

  function activateWaystone(shrineId) {
    const ws = waystones.find((w) => w.id === shrineId);
    if (!ws || ws.activated) return { lit: false, victory: false };
    ws.discovered = true;
    ws.activated = true;
    inventory.gold += 75;
    const litCount = waystones.filter((w) => w.activated).length;
    const main = quests[0];
    main.progress = litCount;
    pushNotice(`Leyline Awakened: ${ws.name} (${litCount}/${main.goal})`, 'cyan');

    if (litCount >= main.goal && !victoryReached) {
      main.completed = true;
      victoryReached = true;
      inventory.gold += main.rewardGold;
      triggerMilestone('SOLMERE RESTORED', 'All 5 Sky-Leylines Linked — Astrolabe Reborn!', 'gold');
      return { lit: true, victory: true, litCount };
    }
    triggerMilestone('LEYLINE AWAKENED', `${ws.name} (${litCount}/5) · Sky-Arc & Fast Travel Unlocked`, 'cyan');
    return { lit: true, victory: false, litCount };
  }

  function discoverLandmark(landmark) {
    if (discoveredLandmarks.has(landmark.id)) return false;
    discoveredLandmarks.add(landmark.id);
    inventory.gold += 30;
    pushNotice(`Monument Charted: ${landmark.name} (${discoveredLandmarks.size}/${LANDMARKS.length})`, 'gold');
    return true;
  }

  function discoverRegion(biomeName) {
    if (!discoveredRealms.has(biomeName)) {
      discoveredRealms.add(biomeName);
      inventory.gold += 35;
      pushNotice(`Realm Charted: ${biomeName} (+35G)`, 'cyan');
      return true;
    }
    return false;
  }

  function useElixir(playerState) {
    if (inventory.items.sunleaf_elixir <= 0) {
      pushNotice('No Sunleaf Elixirs left — brew from Moondew Blooms [I]', 'amber');
      return false;
    }
    if (playerState.hp >= playerState.maxHp && playerState.stamina >= playerState.maxStamina - 5) {
      pushNotice('Health and Stamina are already full.', 'cyan');
      return false;
    }
    inventory.items.sunleaf_elixir -= 1;
    playerState.hp = Math.min(playerState.maxHp, playerState.hp + 45);
    playerState.stamina = playerState.maxStamina;
    pushNotice('Drank Sunleaf Elixir (+45 HP, Full Stamina)', 'mint');
    return true;
  }

  function brewElixir() {
    if (inventory.items.moondew < 1) {
      pushNotice('Need 1 Moondew Bloom to brew a Sunleaf Elixir.', 'amber');
      return false;
    }
    inventory.items.moondew -= 1;
    inventory.items.sunleaf_elixir += 1;
    pushNotice('Brewed 1 Sunleaf Elixir!', 'mint');
    return true;
  }

  function getActiveObjective(px, pz) {
    if (customWaypoint) {
      return {
        x: customWaypoint.x,
        z: customWaypoint.z,
        label: customWaypoint.label || 'Pinned Route',
        kind: 'custom',
        isCustom: true,
      };
    }
    const cargo = getActiveCargo();
    if (cargo) {
      return {
        x: cargo.toX,
        z: cargo.toZ,
        label: `Deliver ${cargo.cargoLabel} → ${cargo.toName}`,
        kind: 'cargo',
        isCustom: false,
      };
    }
    // Guide brand-new explorers to the very first Overlook Shard right down the stone path (~11m)!
    const firstShard = chartShards[0];
    if (firstShard && !firstShard.collected && Math.hypot(firstShard.x - px, firstShard.z - pz) < 34) {
      return {
        x: firstShard.x,
        z: firstShard.z,
        label: 'Grab First Chart-Shard Ahead',
        kind: 'shard',
        isCustom: false,
      };
    }
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < waystones.length; i += 1) {
      const ws = waystones[i];
      if (ws.activated) continue;
      const d = Math.hypot(ws.x - px, ws.z - pz);
      if (d < bestD) {
        bestD = d;
        best = ws;
      }
    }
    if (best) {
      return { x: best.x, z: best.z, label: `Awaken ${best.name}`, kind: 'beacon', isCustom: false };
    }
    return { x: 18, z: -182, label: 'Astrolabe Citadel (Restored)', kind: 'citadel', isCustom: false };
  }

  function getSummaryCounts() {
    return {
      beaconsLit: waystones.filter((w) => w.activated).length,
      beaconsTotal: waystones.length,
      shardsFound: chartShards.filter((s) => s.collected).length,
      shardsTotal: chartShards.length,
      cargoesDone: cargoes.filter((c) => c.status === 'delivered').length,
      cargoesTotal: cargoes.length,
      windringsPassed: passedWindrings.size,
      windringsTotal: WINDRINGS.length,
      landmarksFound: discoveredLandmarks.size,
      landmarksTotal: LANDMARKS.length,
      realmsFound: discoveredRealms.size,
      chestsOpened: quests.find((q) => q.id === 'side_chests')?.progress ?? 0,
      defeatedCount,
      victoryReached,
      pulseCounter,
    };
  }

  return {
    waystones,
    cargoes,
    chartShards,
    inventory,
    quests,
    discoveries: discoveredRealms,
    discoveredLandmarks,
    notifications,
    getActiveCargo,
    getMilestoneBanner: () => milestoneBanner,
    isVictoryActive: () => victoryReached && !victoryDismissed,
    isVictoryReached: () => victoryReached,
    dismissVictory() { victoryDismissed = true; },
    getDefeatedCount: () => defeatedCount,
    getCustomWaypoint: () => customWaypoint,
    setCustomWaypoint(wp) {
      customWaypoint = wp;
      if (wp) pushNotice(`Route pinned: ${wp.label || 'Marked Waypoint'}`, 'cyan');
    },
    pushNotice,
    triggerMilestone,
    updateNotices,
    pickupCargo,
    deliverCargo,
    recordWindringPass,
    collectChartShard,
    addItem,
    recordChestOpened,
    recordEnemyDefeated,
    activateWaystone,
    discoverLandmark,
    discoverRegion,
    useElixir,
    brewElixir,
    getActiveObjective,
    getSummaryCounts,
  };
}
