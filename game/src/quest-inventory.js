// Quest progression, inventory management, Waystone discovery/fast-travel,
// gold & crafting, and waypoint navigation state for Solmere.

import { ITEM_CATALOG, WAYSTONES } from './config.js';

export function createQuestAndInventory() {
  const waystones = WAYSTONES.map((w) => ({ ...w }));

  const inventory = {
    gold: 65,
    items: {
      moondew: 1,
      cinder_shard: 0,
      frost_quartz: 0,
      sunleaf_elixir: 2,
      ancient_relic: 0,
    },
  };

  const quests = [
    {
      id: 'main_shrines',
      type: 'MAIN',
      title: 'Rekindle 5 Sundial Shrines',
      summary: 'Travel across Solmere by foot or Zephyr Skiff to rekindle all 5 Waystones.',
      progress: 1,
      goal: 5,
      completed: false,
      rewardGold: 250,
    },
    {
      id: 'side_herbs',
      type: 'SIDE',
      title: 'Moondew Harvest',
      summary: 'Gather 4 glowing Moondew Blooms in Verdant Weald for Herbalist Linna.',
      progress: 1,
      goal: 4,
      completed: false,
      rewardGold: 90,
    },
    {
      id: 'side_shards',
      type: 'SIDE',
      title: 'Zephyr Turbine Overdrive',
      summary: 'Collect 3 Cinder Shards from Cindersteppe Ruins for Torin.',
      progress: 0,
      goal: 3,
      completed: false,
      rewardGold: 120,
    },
    {
      id: 'side_chests',
      type: 'SIDE',
      title: 'Relics of the Five Realms',
      summary: 'Discover and open 4 hidden treasure chests across landmarks.',
      progress: 0,
      goal: 4,
      completed: false,
      rewardGold: 140,
    },
  ];

  const discoveries = new Set(['Hearthwind Coast']);
  const notifications = [];
  let customWaypoint = null; // { x, z, label }
  let defeatedCount = 0;

  function pushNotice(text, tone = 'gold', ttl = 4.5) {
    notifications.unshift({ text, tone, ttl });
    if (notifications.length > 4) notifications.length = 4;
  }

  function updateNotices(dt) {
    for (let i = notifications.length - 1; i >= 0; i -= 1) {
      notifications[i].ttl -= dt;
      if (notifications[i].ttl <= 0) notifications.splice(i, 1);
    }
  }

  function addItem(itemId, count = 1) {
    if (!(itemId in inventory.items)) inventory.items[itemId] = 0;
    inventory.items[itemId] += count;
    const def = ITEM_CATALOG[itemId];
    if (def) {
      pushNotice(`+ ${count} ${def.name}`, 'mint');
    }

    if (itemId === 'moondew') {
      const q = quests.find((item) => item.id === 'side_herbs');
      if (q && !q.completed) {
        q.progress = Math.min(q.goal, inventory.items.moondew);
        if (q.progress >= q.goal) {
          q.completed = true;
          inventory.gold += q.rewardGold;
          inventory.items.sunleaf_elixir += 2;
          pushNotice(`Quest Complete: ${q.title} (+${q.rewardGold}G, +2 Elixirs)`, 'gold');
        }
      }
    }

    if (itemId === 'cinder_shard') {
      const q = quests.find((item) => item.id === 'side_shards');
      if (q && !q.completed) {
        q.progress = Math.min(q.goal, inventory.items.cinder_shard);
        if (q.progress >= q.goal) {
          q.completed = true;
          inventory.gold += q.rewardGold;
          pushNotice(`Quest Complete: ${q.title} — Skiff Turbine Upgraded!`, 'gold');
          return { skiffUpgraded: true };
        }
      }
    }
    return { skiffUpgraded: false };
  }

  function recordChestOpened(chest) {
    inventory.gold += chest.gold;
    inventory.items.ancient_relic += 1;
    pushNotice(`Opened ${chest.name}: +${chest.gold} Gold & Sundial Relic!`, 'gold');
    const q = quests.find((item) => item.id === 'side_chests');
    if (q && !q.completed) {
      q.progress = Math.min(q.goal, q.progress + 1);
      if (q.progress >= q.goal) {
        q.completed = true;
        inventory.gold += q.rewardGold;
        pushNotice(`Quest Complete: ${q.title} (+${q.rewardGold}G)`, 'gold');
      }
    }
  }

  function recordEnemyDefeated(enemy) {
    defeatedCount += 1;
    const reward = enemy.type === 'frost' ? 50 : enemy.type === 'cinder' ? 38 : 30;
    inventory.gold += reward;
    pushNotice(`Defeated ${enemy.name}! +${reward} Gold`, 'amber');
    if (enemy.type === 'cinder') {
      return addItem('cinder_shard', 1);
    }
    if (enemy.type === 'frost') {
      return addItem('frost_quartz', 1);
    }
    return { skiffUpgraded: false };
  }

  function activateWaystone(shrineId) {
    const ws = waystones.find((w) => w.id === shrineId);
    if (!ws || ws.activated) return false;
    ws.discovered = true;
    ws.activated = true;
    inventory.gold += 55;
    const main = quests[0];
    main.progress = waystones.filter((w) => w.activated).length;
    pushNotice(`Waystone Rekindled: ${ws.name} (${main.progress}/${main.goal})`, 'cyan');
    if (main.progress >= main.goal && !main.completed) {
      main.completed = true;
      inventory.gold += main.rewardGold;
      pushNotice('All Five Sundial Shrines Rekindled! Solmere Restored!', 'gold', 8.0);
    }
    return true;
  }

  function useElixir(playerState) {
    if (inventory.items.sunleaf_elixir <= 0) {
      pushNotice('No Sunleaf Elixirs left — gather Moondew Blooms to brew more!', 'amber');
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
    pushNotice('Brewed 1 Sunleaf Elixir from Moondew Bloom!', 'mint');
    return true;
  }

  function discoverRegion(biomeName) {
    if (!discoveries.has(biomeName)) {
      discoveries.add(biomeName);
      inventory.gold += 25;
      pushNotice(`Discovered Realm: ${biomeName} (+25G)`, 'cyan');
      return true;
    }
    return false;
  }

  function getActiveObjective(px, pz) {
    if (customWaypoint) {
      return {
        x: customWaypoint.x,
        z: customWaypoint.z,
        label: customWaypoint.label || 'Custom Waypoint',
        isCustom: true,
      };
    }
    // Guide toward nearest unactivated Waystone Shrine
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
      return { x: best.x, z: best.z, label: best.name, isCustom: false };
    }
    return { x: 18, z: -182, label: 'Astrolabe Citadel', isCustom: false };
  }

  return {
    waystones,
    inventory,
    quests,
    discoveries,
    notifications,
    getDefeatedCount: () => defeatedCount,
    getCustomWaypoint: () => customWaypoint,
    setCustomWaypoint(wp) {
      customWaypoint = wp;
      if (wp) pushNotice(`Waypoint pinned: ${wp.label || 'Marked Route'}`, 'cyan');
    },
    pushNotice,
    updateNotices,
    addItem,
    recordChestOpened,
    recordEnemyDefeated,
    activateWaystone,
    useElixir,
    brewElixir,
    discoverRegion,
    getActiveObjective,
  };
}
