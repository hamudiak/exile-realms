import { QuestDef } from './types';

export const QUESTS: QuestDef[] = [
  {
    id: 'q_meadow_cull',
    title: 'Clear the Frontier',
    description: 'Slay 6 hostile creatures in Verdant Expanse.',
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
    description: 'Loot your first Summoning Skill Tome from any Boss (10% / 20% drop).',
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
    mapId: 'verdant_expanse',
    kind: 'kill_elite',
    target: 1,
    rewardText: '550 XP • +1 Passive Point • 2 Chaos Orbs',
    xpReward: 550,
    passivePoints: 1,
    currencyRewards: { chaos: 2 }
  },
  {
    id: 'q_cinder_hunt',
    title: 'Ashes of Cinderpeak',
    description: 'Slay 10 foes within Cinderpeak Wastes.',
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
    mapId: 'cinderpeak_wastes',
    kind: 'kill_elite',
    target: 1,
    rewardText: '1,400 XP • +1 Passive Point • Unique Item',
    xpReward: 1400,
    passivePoints: 1,
    itemReward: { rarity: 'unique' }
  },
  {
    id: 'q_frost_hunt',
    title: 'March Through Frostveil',
    description: 'Slay 12 foes in Frostveil & Voidbound Reach.',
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
    mapId: 'void_sanctum',
    kind: 'void_boss',
    target: 1,
    rewardText: '1,800 XP • 3 Chaos Orbs • Unique Item',
    xpReward: 1800,
    currencyRewards: { chaos: 3 },
    itemReward: { rarity: 'unique' }
  },
  {
    id: 'q_malakor',
    title: 'Weaver’s Downfall',
    description: 'Slay Pinnacle Elite Boss Malakor, Weaver of Realms.',
    mapId: 'frostveil_reach',
    kind: 'kill_elite',
    target: 1,
    rewardText: '2,600 XP • +2 Passive Points • Unique Item',
    xpReward: 2600,
    passivePoints: 2,
    itemReward: { rarity: 'unique' }
  }
];
