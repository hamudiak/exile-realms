import { CurrencyType, QuestDef } from './types';

export interface QuestTierInfo {
  tier: number;
  roman: string;
  name: string;
  color: string;
  diffMultLabel: string;
  rewardMultLabel: string;
}

const CURRENCY_LABELS: Record<CurrencyType, string> = {
  transmutation: 'Transmute',
  alchemy: 'Alchemy',
  chaos: 'Chaos Orb',
  void_shard: 'Void Shards',
  crypton: 'Crypton'
};

function toRoman(num: number): string {
  if (num <= 0) return 'I';
  const vals: [number, string][] = [
    [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
    [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
  ];
  let n = Math.floor(num);
  let out = '';
  for (const [v, s] of vals) {
    while (n >= v) { out += s; n -= v; }
  }
  return out || String(num);
}

export function getQuestTierInfo(tier: number): QuestTierInfo {
  const safeTier = Math.max(1, Math.floor(tier || 1));
  const t = safeTier - 1;
  const roman = toRoman(safeTier);
  let name = `Tier ${roman} — Awakening`;
  let color = '#e0b96a';
  if (safeTier === 2) { name = `Tier ${roman} — Cruel`; color = '#38bdf8'; }
  else if (safeTier === 3) { name = `Tier ${roman} — Merciless`; color = '#f59e0b'; }
  else if (safeTier === 4) { name = `Tier ${roman} — Nightmare`; color = '#f97316'; }
  else if (safeTier === 5) { name = `Tier ${roman} — Torment`; color = '#ef4444'; }
  else if (safeTier === 6) { name = `Tier ${roman} — Abyssal`; color = '#c084fc'; }
  else if (safeTier >= 7) { name = `Tier ${safeTier} — Eternal Ascension +${safeTier - 6}`; color = '#f43f5e'; }

  return {
    tier: safeTier,
    roman,
    name,
    color,
    diffMultLabel: `${Math.round((1 + t * 0.55) * 100)}% Goals`,
    rewardMultLabel: `${Math.round((1 + t * 0.75) * 100)}% XP & Bonus Loot`
  };
}

function formatRewardText(q: QuestDef): string {
  const parts: string[] = [`${q.xpReward.toLocaleString()} XP`];
  if (q.passivePoints) parts.push(`+${q.passivePoints} Passive ${q.passivePoints === 1 ? 'Point' : 'Points'}`);
  if (q.itemReward) {
    const r = q.itemReward.rarity.charAt(0).toUpperCase() + q.itemReward.rarity.slice(1);
    const s = q.itemReward.slot ? ` ${q.itemReward.slot.charAt(0).toUpperCase() + q.itemReward.slot.slice(1)}` : ' Item';
    parts.push(`${r}${s}`);
  }
  if (q.currencyRewards) {
    for (const [k, v] of Object.entries(q.currencyRewards)) {
      if (v && v > 0) parts.push(`${v} ${CURRENCY_LABELS[k as CurrencyType] ?? k}`);
    }
  }
  return parts.join(' • ');
}

export function getScaledQuest(q: QuestDef, tier: number): QuestDef {
  const safeTier = Math.max(1, Math.floor(tier || 1));
  if (safeTier <= 1) {
    const desc = (q.descriptionTemplate ?? q.description).replace('{n}', q.target.toLocaleString());
    return { ...q, description: desc };
  }
  const t = safeTier - 1;

  let target = q.target;
  if (q.kind === 'discover_territories') {
    target = Math.min(40, q.target + t * 2);
  } else if (q.kind === 'kill_ultra' || q.kind === 'void_boss' || q.kind === 'kill_elite' || q.kind === 'obtain_summon') {
    target = Math.max(q.target + t, Math.round(q.target * (1 + t * 0.6)));
  } else {
    target = Math.max(q.target + t * 2, Math.round(q.target * (1 + t * 0.55)));
  }

  const xpReward = Math.round(q.xpReward * (1 + t * 0.75));
  const passivePoints = q.passivePoints
    ? q.passivePoints + (safeTier >= 3 && q.passivePoints >= 2 ? 1 : 0)
    : undefined;

  const currencyRewards: Partial<Record<CurrencyType, number>> = {};
  if (q.currencyRewards) {
    for (const [k, v] of Object.entries(q.currencyRewards)) {
      if (v && v > 0) currencyRewards[k as CurrencyType] = Math.round(v * (1 + t * 0.5));
    }
  }
  currencyRewards.void_shard = (currencyRewards.void_shard ?? 0) + t * 8;
  if (q.bonusCrypton || q.kind === 'kill_elite' || q.kind === 'void_boss' || q.kind === 'kill_ultra') {
    currencyRewards.crypton = (currencyRewards.crypton ?? 0) + t * 15;
  }

  const scaled: QuestDef = {
    ...q,
    target,
    xpReward,
    passivePoints,
    currencyRewards,
    description: (q.descriptionTemplate ?? q.description).replace('{n}', target.toLocaleString()),
    rewardText: ''
  };
  scaled.rewardText = formatRewardText(scaled);
  return scaled;
}

export const QUESTS: QuestDef[] = [
  {
    id: 'q_meadow_cull',
    title: 'Clear the Frontier',
    description: 'Slay 6 hostile creatures in Verdant Expanse.',
    descriptionTemplate: 'Slay {n} hostile creatures in Verdant Expanse.',
    mapId: 'verdant_expanse',
    kind: 'kill_map',
    target: 6,
    rewardText: '150 XP • 2 Transmute • 1 Alchemy',
    xpReward: 150,
    currencyRewards: { transmutation: 2, alchemy: 1 }
  },
  {
    id: 'q_explorer',
    title: 'Cartographer of Realms',
    description: 'Explore 4 different themed territories across the Atlas.',
    descriptionTemplate: 'Visit {n} different themed territories across the Atlas this tier.',
    kind: 'discover_territories',
    target: 4,
    rewardText: '220 XP • +1 Passive Point',
    xpReward: 220,
    passivePoints: 1
  },
  {
    id: 'q_verdant_miniboss',
    title: 'Lieutenants of the Wild',
    description: 'Defeat 2 Mini-Bosses guarding Verdant Expanse territories.',
    descriptionTemplate: 'Defeat {n} Mini-Bosses guarding Verdant Expanse territories.',
    mapId: 'verdant_expanse',
    kind: 'kill_miniboss',
    target: 2,
    rewardText: '320 XP • Rare Weapon • 1 Chaos Orb',
    xpReward: 320,
    currencyRewards: { chaos: 1 },
    itemReward: { rarity: 'rare', slot: 'weapon' }
  },
  {
    id: 'q_legion_master',
    title: 'Call of the Legion',
    description: 'Loot a Summoning Skill Tome from any Boss (10% / 20% drop).',
    descriptionTemplate: 'Loot {n} Summoning Skill Tome(s) from any Boss (10% / 20% drop).',
    kind: 'obtain_summon',
    target: 1,
    rewardText: '400 XP • +1 Passive Point',
    xpReward: 400,
    passivePoints: 1
  },
  {
    id: 'q_brambleheart',
    title: 'Fell the Warden',
    description: 'Slay Elite Boss Brambleheart in Sovereign Glade.',
    descriptionTemplate: 'Slay Elite Boss Brambleheart {n} time(s) in Verdant Expanse.',
    mapId: 'verdant_expanse',
    kind: 'kill_elite',
    target: 1,
    bonusCrypton: true,
    rewardText: '550 XP • +1 Passive Point • 2 Chaos Orbs',
    xpReward: 550,
    passivePoints: 1,
    currencyRewards: { chaos: 2 }
  },
  {
    id: 'q_cinder_hunt',
    title: 'Ashes of Cinderpeak',
    description: 'Slay 10 foes within Cinderpeak Wastes.',
    descriptionTemplate: 'Slay {n} foes within Cinderpeak Wastes.',
    mapId: 'cinderpeak_wastes',
    kind: 'kill_map',
    target: 10,
    rewardText: '650 XP • 2 Alchemy Orbs',
    xpReward: 650,
    currencyRewards: { alchemy: 2 }
  },
  {
    id: 'q_cinder_miniboss',
    title: 'Champions of the Caldera',
    description: 'Defeat 2 Mini-Bosses in Cinderpeak Wastes.',
    descriptionTemplate: 'Defeat {n} Mini-Bosses in Cinderpeak Wastes.',
    mapId: 'cinderpeak_wastes',
    kind: 'kill_miniboss',
    target: 2,
    rewardText: '900 XP • Rare Armor • 2 Chaos Orbs',
    xpReward: 900,
    currencyRewards: { chaos: 2 },
    itemReward: { rarity: 'rare', slot: 'armor' }
  },
  {
    id: 'q_ignis',
    title: 'Extinguish the Archon',
    description: 'Slay Elite Boss Ignis, The Ashen Archon.',
    descriptionTemplate: 'Slay Elite Boss Ignis {n} time(s) in Cinderpeak Wastes.',
    mapId: 'cinderpeak_wastes',
    kind: 'kill_elite',
    target: 1,
    bonusCrypton: true,
    rewardText: '1,400 XP • +1 Passive Point • Unique Item',
    xpReward: 1400,
    passivePoints: 1,
    itemReward: { rarity: 'unique' }
  },
  {
    id: 'q_frost_hunt',
    title: 'March Through Frostveil',
    description: 'Slay 12 foes in Frostveil & Voidbound Reach.',
    descriptionTemplate: 'Slay {n} foes in Frostveil & Voidbound Reach.',
    mapId: 'frostveil_reach',
    kind: 'kill_map',
    target: 12,
    rewardText: '1,500 XP • 3 Chaos Orbs',
    xpReward: 1500,
    currencyRewards: { chaos: 3 }
  },
  {
    id: 'q_void_breach',
    title: 'Shatter the Breach',
    description: 'Enter a Void Breach Portal and slay Azathul, Sovereign of the Breach.',
    descriptionTemplate: 'Slay Azathul in the Void Breach Sanctum {n} time(s).',
    mapId: 'void_sanctum',
    kind: 'void_boss',
    target: 1,
    bonusCrypton: true,
    rewardText: '1,800 XP • 3 Chaos Orbs • Unique Item',
    xpReward: 1800,
    currencyRewards: { chaos: 3 },
    itemReward: { rarity: 'unique' }
  },
  {
    id: 'q_malakor',
    title: 'Weaver’s Downfall',
    description: 'Slay Pinnacle Elite Boss Malakor, Weaver of Realms.',
    descriptionTemplate: 'Slay Malakor, Weaver of Realms {n} time(s) in Frostveil Reach.',
    mapId: 'frostveil_reach',
    kind: 'kill_elite',
    target: 1,
    bonusCrypton: true,
    rewardText: '2,600 XP • +2 Passive Points • Unique Item',
    xpReward: 2600,
    passivePoints: 2,
    itemReward: { rarity: 'unique' }
  },
  // ============ 14 New Repeatable & Endgame Atlas Quests ============
  {
    id: 'q_slayer_general',
    title: 'Endless Slaughter',
    description: 'Slay 25 hostile monsters anywhere across the Atlas.',
    descriptionTemplate: 'Slay {n} hostile monsters anywhere across the Atlas.',
    kind: 'kill_any',
    target: 25,
    rewardText: '500 XP • 2 Alchemy • 1 Chaos Orb',
    xpReward: 500,
    currencyRewards: { alchemy: 2, chaos: 1 }
  },
  {
    id: 'q_champion_breaker',
    title: 'Bane of Champions',
    description: 'Slay 8 Magic or Rare empowered monsters.',
    descriptionTemplate: 'Slay {n} Magic or Rare empowered monsters.',
    kind: 'kill_rare',
    target: 8,
    rewardText: '750 XP • Rare Helm • 2 Chaos Orbs',
    xpReward: 750,
    currencyRewards: { chaos: 2 },
    itemReward: { rarity: 'rare', slot: 'helm' }
  },
  {
    id: 'q_chest_raider',
    title: 'Relic Hunter',
    description: 'Open 5 treasure chests hidden in the wilderness.',
    descriptionTemplate: 'Open {n} treasure chests hidden in the wilderness.',
    kind: 'open_chest',
    target: 5,
    rewardText: '420 XP • 2 Transmute • 2 Alchemy',
    xpReward: 420,
    currencyRewards: { transmutation: 2, alchemy: 2 }
  },
  {
    id: 'q_energy_conduit',
    title: 'Conduit Seeker',
    description: 'Activate 4 Energy Poles (Shrines) across any realm.',
    descriptionTemplate: 'Activate {n} Energy Poles (Shrines) across any realm.',
    kind: 'use_shrine',
    target: 4,
    rewardText: '380 XP • +1 Passive Point',
    xpReward: 380,
    passivePoints: 1
  },
  {
    id: 'q_master_artisan',
    title: 'Forge of the Exiles',
    description: 'Craft or reforge 3 items using Currency Orbs.',
    descriptionTemplate: 'Craft or reforge {n} items using Currency Orbs.',
    kind: 'craft_item',
    target: 3,
    rewardText: '450 XP • 2 Chaos Orbs',
    xpReward: 450,
    currencyRewards: { chaos: 2 }
  },
  {
    id: 'q_night_survivor',
    title: 'Hunter of the Dark',
    description: 'Slay 6 creatures during Deadly Night.',
    descriptionTemplate: 'Slay {n} creatures during Deadly Night.',
    kind: 'kill_night',
    target: 6,
    rewardText: '950 XP • 2 Chaos Orbs • 10 Void Shards',
    xpReward: 950,
    currencyRewards: { chaos: 2, void_shard: 10 }
  },
  {
    id: 'q_ghost_exorcist',
    title: 'Spectral Exorcist',
    description: 'Banish 3 Wandering Ghosts or Night Phantoms.',
    descriptionTemplate: 'Banish {n} Wandering Ghosts or Night Phantoms.',
    kind: 'kill_ghost',
    target: 3,
    rewardText: '1,150 XP • +1 Passive Point • 15 Void Shards',
    xpReward: 1150,
    passivePoints: 1,
    currencyRewards: { void_shard: 15 }
  },
  {
    id: 'q_void_harvester',
    title: 'Void Shard Harvester',
    description: 'Collect 25 Void Shards dropped by foes or chests.',
    descriptionTemplate: 'Collect {n} Void Shards dropped by foes or chests.',
    kind: 'collect_void_shards',
    target: 25,
    rewardText: '1,000 XP • 3 Chaos Orbs',
    xpReward: 1000,
    currencyRewards: { chaos: 3 }
  },
  {
    id: 'q_torchlight_expedition',
    title: 'Torchlight Vanguard',
    description: 'Slay 15 monsters across Torchlight I, II, or III maps.',
    descriptionTemplate: 'Slay {n} monsters across Torchlight I, II, or III maps.',
    sagas: ['tl1', 'tl2', 'tl3'],
    kind: 'kill_saga',
    target: 15,
    rewardText: '1,250 XP • Rare Boots • 2 Chaos Orbs',
    xpReward: 1250,
    currencyRewards: { chaos: 2 },
    itemReward: { rarity: 'rare', slot: 'boots' }
  },
  {
    id: 'q_block_dimension',
    title: 'Dimension Delver',
    description: 'Slay 15 monsters inside Minecraft-themed dimensions.',
    descriptionTemplate: 'Slay {n} monsters inside Minecraft-themed dimensions.',
    sagas: ['minecraft'],
    kind: 'kill_saga',
    target: 15,
    rewardText: '1,300 XP • Rare Ring • 2 Chaos Orbs',
    xpReward: 1300,
    currencyRewards: { chaos: 2 },
    itemReward: { rarity: 'rare', slot: 'ring' }
  },
  {
    id: 'q_endgame_atlas',
    title: 'Atlas Conqueror',
    description: 'Slay 20 monsters in Atlas, Delve, Celestial, Infernal, or Eternal maps.',
    descriptionTemplate: 'Slay {n} monsters in Atlas, Delve, Celestial, Infernal, or Eternal maps.',
    sagas: ['atlas_shaper', 'abyssal_depths', 'celestial_rift', 'nether_dominion', 'eternal_void'],
    kind: 'kill_saga',
    target: 20,
    bonusCrypton: true,
    rewardText: '2,200 XP • +1 Passive Point • Unique Item • 20 Crypton',
    xpReward: 2200,
    passivePoints: 1,
    currencyRewards: { crypton: 20 },
    itemReward: { rarity: 'unique' }
  },
  {
    id: 'q_boss_bounty',
    title: 'Sovereign Bounty',
    description: 'Defeat 4 Mini-Bosses across any map.',
    descriptionTemplate: 'Defeat {n} Mini-Bosses across any map.',
    kind: 'kill_miniboss',
    target: 4,
    bonusCrypton: true,
    rewardText: '1,650 XP • 3 Chaos Orbs • 25 Void Shards • 15 Crypton',
    xpReward: 1650,
    currencyRewards: { chaos: 3, void_shard: 25, crypton: 15 }
  },
  {
    id: 'q_elite_conqueror',
    title: 'Warlord of Realms',
    description: 'Defeat 3 Elite Bosses across any realm.',
    descriptionTemplate: 'Defeat {n} Elite Bosses across any realm.',
    kind: 'kill_elite',
    target: 3,
    bonusCrypton: true,
    rewardText: '2,800 XP • +2 Passive Points • Unique Item • 35 Crypton',
    xpReward: 2800,
    passivePoints: 2,
    currencyRewards: { crypton: 35 },
    itemReward: { rarity: 'unique' }
  },
  {
    id: 'q_ultra_mythical',
    title: 'Godslayer of Crypton',
    description: 'Slay 1 Ultra Mythical Boss (spawns every 10 minutes!).',
    descriptionTemplate: 'Slay {n} Ultra Mythical Boss(es) across any map.',
    kind: 'kill_ultra',
    target: 1,
    bonusCrypton: true,
    rewardText: '4,500 XP • +2 Passive Points • Unique Item • 75 Crypton',
    xpReward: 4500,
    passivePoints: 2,
    currencyRewards: { crypton: 75 },
    itemReward: { rarity: 'unique' }
  }
];
