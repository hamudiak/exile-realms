import { PassiveIconId, PassiveNode, PassiveWing, StatKey } from './types';

export interface ClusterWheelInfo {
  x: number;
  y: number;
  r: number;
  wing: PassiveWing;
  title: string;
}

// Constellation layout centered at (0, 0) — spaced generously for ornate PoE medallions
export const PASSIVE_NODES: PassiveNode[] = [
  {
    id: 'origin',
    name: 'Exile Origin',
    wing: 'origin',
    tier: 'origin',
    icon: 'atlas_star',
    x: 0,
    y: 0,
    isStart: true,
    stats: { maxHp: 10, maxMana: 10 },
    statLines: ['+10 to Maximum Life', '+10 to Maximum Mana'],
    summary: 'The awakening heart of your Atlas build. Branch northeast into Deadeye (bow & speed), south into Juggernaut (life & armour), or northwest into Elementalist (spells & mana).',
    description: '+10 Max Life, +10 Max Mana',
    connections: ['d1', 'j1', 'e1']
  },

  // ============ DEADEYE / RANGER WING (Top-Right, Emerald Green) ============
  {
    id: 'd1', name: 'Arrow Precision', wing: 'deadeye', tier: 'notable', icon: 'bow_arrow', x: 86, y: -50,
    stats: { physDmg: 5, attackSpeed: 6 },
    statLines: ['+5 Physical Damage', '+6% Attack Speed'],
    summary: 'Sharpens every arrow release so Split Arrow hits harder and fires more frequently.',
    description: '+5 Physical Damage, +6% Attack Speed',
    connections: ['origin', 'd2', 'd3']
  },
  {
    id: 'd2', name: 'Swift Stride', wing: 'deadeye', tier: 'notable', icon: 'wing_boot', x: 168, y: -24,
    stats: { moveSpeed: 10, attackSpeed: 5 },
    statLines: ['+10% Movement Speed', '+5% Attack Speed'],
    summary: 'Kite bosses, dodge telegraphed slams, and clear maps noticeably faster.',
    description: '+10% Move Speed, +5% Attack Speed',
    connections: ['d1', 'd4']
  },
  {
    id: 'd3', name: 'Eagle Sight', wing: 'deadeye', tier: 'notable', icon: 'eagle_eye', x: 140, y: -112,
    stats: { critChance: 6, physDmg: 6 },
    statLines: ['+6% Critical Strike Chance', '+6 Physical Damage'],
    summary: 'Boosts your odds of landing 1.75× critical strikes with stronger base arrow damage.',
    description: '+6% Crit Chance, +6 Physical Damage',
    connections: ['d1', 'd5', 'd6']
  },
  {
    id: 'd4', name: 'Heartseeker', wing: 'deadeye', tier: 'notable', icon: 'heart_arrow', x: 248, y: -52,
    stats: { critChance: 8, physDmg: 8 },
    statLines: ['+8% Critical Strike Chance', '+8 Physical Damage'],
    summary: 'Major marksman upgrade that accelerates burst damage against Mini-Bosses and PvP foes.',
    description: '+8% Crit Chance, +8 Physical Damage',
    connections: ['d2', 'd7', 'd8']
  },
  {
    id: 'd5', name: 'Fleetfoot', wing: 'deadeye', tier: 'notable', icon: 'wing_boot', x: 214, y: -158,
    stats: { moveSpeed: 12, itemRarity: 10 },
    statLines: ['+12% Movement Speed', '+10% Item Rarity'],
    summary: 'Blends agility with treasure-hunter instinct, boosting Rare and Unique drop odds.',
    description: '+12% Move Speed, +10% Item Rarity',
    connections: ['d3', 'd7']
  },
  {
    id: 'd6', name: 'Keen Edge', wing: 'deadeye', tier: 'notable', icon: 'twin_daggers', x: 96, y: -188,
    stats: { critChance: 7, attackSpeed: 8 },
    statLines: ['+7% Critical Strike Chance', '+8% Attack Speed'],
    summary: 'Fluid follow-through triggers more crits per second, ideal for Chain and Fork setups.',
    description: '+7% Crit Chance, +8% Attack Speed',
    connections: ['d3', 'd9']
  },
  {
    id: 'd7', name: 'Wind Dancer', wing: 'deadeye', tier: 'keystone', icon: 'wind_cyclone', x: 298, y: -136,
    isKeystone: true,
    stats: { moveSpeed: 20, attackSpeed: 15, critChance: 8 },
    statLines: ['+20% Movement Speed', '+15% Attack Speed', '+8% Critical Strike Chance'],
    summary: 'KEYSTONE: Turns you into a high-tempo skirmisher built for speed clearing and effortless dodging.',
    description: 'KEYSTONE: +20% Move Speed, +15% Attack Speed, +8% Crit Chance',
    connections: ['d4', 'd5']
  },
  {
    id: 'd8', name: 'Fletching Mastery', wing: 'deadeye', tier: 'notable', icon: 'triple_volley', x: 336, y: -16,
    stats: { physDmg: 10, extraProj: 1 },
    statLines: ['+10 Physical Damage', '+1 Additional Projectile'],
    summary: 'Fires an extra arrow on every attack — multiplies single-target and pack clear immediately.',
    description: '+10 Physical Damage, +1 Extra Projectile',
    connections: ['d4', 'd10']
  },
  {
    id: 'd9', name: 'Falconry', wing: 'deadeye', tier: 'notable', icon: 'falcon', x: 170, y: -242,
    stats: { physDmg: 8, lifeOnKill: 5 },
    statLines: ['+8 Physical Damage', '+5 Life gained on Kill'],
    summary: 'Adds sustain during dense monster packs so you rely less on Life Flask charges.',
    description: '+8 Physical Damage, +5 Life on Kill',
    connections: ['d6', 'd10']
  },
  {
    id: 'd10', name: "Deadeye's Volley", wing: 'deadeye', tier: 'keystone', icon: 'triple_volley', x: 338, y: -226,
    isKeystone: true,
    stats: { extraProj: 2, physDmg: 12, attackSpeed: 10 },
    statLines: ['+2 Additional Projectiles', '+12 Physical Damage', '+10% Attack Speed'],
    summary: 'KEYSTONE: Transforms Split Arrow into a sweeping fan of arrows that devastates entire screens and bosses.',
    description: 'KEYSTONE: +2 Extra Projectiles, +12 Physical Dmg, +10% Attack Speed',
    connections: ['d8', 'd9']
  },

  // ============ JUGGERNAUT / MARAUDER WING (Bottom, Crimson Red) ============
  {
    id: 'j1', name: 'Iron Constitution', wing: 'juggernaut', tier: 'notable', icon: 'iron_shield', x: 0, y: 92,
    stats: { maxHp: 28, armor: 18 },
    statLines: ['+28 to Maximum Life', '+18 to Armour'],
    summary: 'Solid early survivability that increases your health pool and lowers incoming melee hits.',
    description: '+28 Max Life, +18 Armour',
    connections: ['origin', 'j2', 'j3']
  },
  {
    id: 'j2', name: 'Thick Hide', wing: 'juggernaut', tier: 'notable', icon: 'granite_plate', x: -78, y: 152,
    stats: { armor: 28, eleResist: 10 },
    statLines: ['+28 to Armour', '+10% Elemental Resistance'],
    summary: 'Mitigates both physical ambushes and elemental fire/frost/void projectiles.',
    description: '+28 Armour, +10% Elemental Resist',
    connections: ['j1', 'j4']
  },
  {
    id: 'j3', name: 'Blood Drinker', wing: 'juggernaut', tier: 'notable', icon: 'blood_chalice', x: 78, y: 152,
    stats: { maxHp: 30, lifeOnKill: 6 },
    statLines: ['+30 to Maximum Life', '+6 Life gained on Kill'],
    summary: 'Every slain enemy restores a chunk of Health, keeping you healthy through waves.',
    description: '+30 Max Life, +6 Life on Kill',
    connections: ['j1', 'j5']
  },
  {
    id: 'j4', name: 'Granite Flesh', wing: 'juggernaut', tier: 'notable', icon: 'granite_plate', x: -136, y: 222,
    stats: { armor: 36, lifeRegen: 4 },
    statLines: ['+36 to Armour', '+4 Life Regenerated / sec'],
    summary: 'Steady passive health recovery paired with thick frontline physical mitigation.',
    description: '+36 Armour, +4 Life Regen/sec',
    connections: ['j2', 'j6', 'j7']
  },
  {
    id: 'j5', name: 'Vital Reserve', wing: 'juggernaut', tier: 'notable', icon: 'vaal_gem', x: 136, y: 222,
    stats: { maxHp: 45, vaalChargeRate: 25 },
    statLines: ['+45 to Maximum Life', '+25% Vaal Soul Charge Rate'],
    summary: 'Fills your Vaal Tempest meter faster on kills while granting a hefty health cushion.',
    description: '+45 Max Life, +25% Vaal Charge Rate',
    connections: ['j3', 'j6', 'j8']
  },
  {
    id: 'j6', name: 'Warden’s Resolve', wing: 'juggernaut', tier: 'notable', icon: 'iron_shield', x: 0, y: 228,
    stats: { eleResist: 16, lifeRegen: 5 },
    statLines: ['+16% Elemental Resistance', '+5 Life Regenerated / sec'],
    summary: 'Strongly reduces damage from Lava, Frost, and Void boss spells while regenerating life.',
    description: '+16% Elemental Resist, +5 Life Regen/sec',
    connections: ['j4', 'j5', 'j9']
  },
  {
    id: 'j7', name: 'Unstoppable', wing: 'juggernaut', tier: 'keystone', icon: 'jugg_helm', x: -206, y: 280,
    isKeystone: true,
    stats: { maxHp: 90, armor: 65, eleResist: 15 },
    statLines: ['+90 to Maximum Life', '+65 to Armour', '+15% Elemental Resistance'],
    summary: 'KEYSTONE: Massive defensive cornerstone built to survive Elite Boss slams and intense PvP duels.',
    description: 'KEYSTONE: +90 Max Life, +65 Armour, +15% Elemental Resist',
    connections: ['j4']
  },
  {
    id: 'j8', name: 'Vaal Siphon', wing: 'juggernaut', tier: 'keystone', icon: 'vaal_gem', x: 206, y: 280,
    isKeystone: true,
    stats: { vaalChargeRate: 60, lifeLeech: 4, lifeOnKill: 8 },
    statLines: ['+60% Vaal Soul Charge Rate', '+4% Life Leech on Hit', '+8 Life gained on Kill'],
    summary: 'KEYSTONE: Triggers Vaal Tempest far more often and leeches life directly from every hit.',
    description: 'KEYSTONE: +60% Vaal Charge Rate, +4% Life Leech, +8 Life on Kill',
    connections: ['j5']
  },
  {
    id: 'j9', name: 'Titan’s Heart', wing: 'juggernaut', tier: 'notable', icon: 'titan_heart', x: 0, y: 312,
    stats: { maxHp: 65, physDmg: 10 },
    statLines: ['+65 to Maximum Life', '+10 Physical Damage'],
    summary: 'Rewards tanky bruisers with both a huge health bar and heavier weapon strikes.',
    description: '+65 Max Life, +10 Physical Damage',
    connections: ['j6']
  },
  {
    id: 'j10', name: 'Fortune’s Guard', wing: 'juggernaut', tier: 'notable', icon: 'fortune_crown', x: -78, y: 290,
    stats: { itemRarity: 18, maxHp: 24 },
    statLines: ['+18% Item Rarity', '+24 to Maximum Life'],
    summary: 'Boosts your odds of dropping Rare & Unique gear from bosses and chests.',
    description: '+18% Item Rarity, +24 Max Life',
    connections: ['j4', 'j9']
  },

  // ============ ELEMENTALIST / WITCH WING (Top-Left, Arcane Blue) ============
  {
    id: 'e1', name: 'Arcane Spark', wing: 'elementalist', tier: 'notable', icon: 'lightning_bolt', x: -86, y: -50,
    stats: { lightDmg: 6, maxMana: 18 },
    statLines: ['+6 Lightning Damage', '+18 to Maximum Mana'],
    summary: 'Amplifies Arc Shot and adds flat lightning damage to every attack plus extra mana.',
    description: '+6 Lightning Dmg, +18 Max Mana',
    connections: ['origin', 'e2', 'e3']
  },
  {
    id: 'e2', name: 'Deep Well', wing: 'elementalist', tier: 'notable', icon: 'mana_well', x: -168, y: -24,
    stats: { maxMana: 28, manaRegen: 4 },
    statLines: ['+28 to Maximum Mana', '+4 Mana Regenerated / sec'],
    summary: 'Sustains continuous skill & summon casting without running dry.',
    description: '+28 Max Mana, +4 Mana Regen/sec',
    connections: ['e1', 'e4']
  },
  {
    id: 'e3', name: 'Pyre Heart', wing: 'elementalist', tier: 'notable', icon: 'pyre_frost', x: -140, y: -112,
    stats: { fireDmg: 9, coldDmg: 6 },
    statLines: ['+9 Fire Damage', '+6 Cold Damage'],
    summary: 'Adds dual elemental damage to arrows and spells for stronger boss burn and chill.',
    description: '+9 Fire Dmg, +6 Cold Dmg',
    connections: ['e1', 'e5', 'e6']
  },
  {
    id: 'e4', name: 'Frost Lattice', wing: 'elementalist', tier: 'notable', icon: 'frost_crystal', x: -248, y: -52,
    stats: { coldDmg: 12, aoeScale: 15 },
    statLines: ['+12 Cold Damage', '+15% Area of Effect Scale'],
    summary: 'Expands Rain of Arrows and Dash shockwave radius while adding biting frost damage.',
    description: '+12 Cold Dmg, +15% Area Scale',
    connections: ['e2', 'e7', 'e8']
  },
  {
    id: 'e5', name: 'Storm Conduit', wing: 'elementalist', tier: 'notable', icon: 'lightning_bolt', x: -214, y: -158,
    stats: { lightDmg: 14, critChance: 6 },
    statLines: ['+14 Lightning Damage', '+6% Critical Strike Chance'],
    summary: 'Supercharges chain lightning arcs and scales crit scaling across elemental builds.',
    description: '+14 Lightning Dmg, +6% Crit Chance',
    connections: ['e3', 'e7']
  },
  {
    id: 'e6', name: 'Runic Flow', wing: 'elementalist', tier: 'notable', icon: 'rune_hourglass', x: -96, y: -188,
    stats: { manaRegen: 5, cooldownRed: 10 },
    statLines: ['+5 Mana Regenerated / sec', '+10% Cooldown Recovery'],
    summary: 'Shortens cooldowns on Arc Shot, Dash, Rain of Arrows, and Summoning Skills.',
    description: '+5 Mana Regen/sec, +10% Cooldown Recovery',
    connections: ['e3', 'e9']
  },
  {
    id: 'e7', name: 'Elemental Overload', wing: 'elementalist', tier: 'keystone', icon: 'tri_element', x: -298, y: -136,
    isKeystone: true,
    stats: { fireDmg: 16, coldDmg: 16, lightDmg: 16, critChance: 10 },
    statLines: ['+16 Fire Damage', '+16 Cold Damage', '+16 Lightning Damage', '+10% Critical Strike Chance'],
    summary: 'KEYSTONE: Massive tri-elemental power spike (+48 total elemental damage!) that melts endgame bosses.',
    description: 'KEYSTONE: +16 Fire/Cold/Lightning Dmg, +10% Crit Chance',
    connections: ['e4', 'e5']
  },
  {
    id: 'e8', name: 'Expansive Mind', wing: 'elementalist', tier: 'notable', icon: 'frost_crystal', x: -336, y: -16,
    stats: { aoeScale: 22, maxMana: 36 },
    statLines: ['+22% Area of Effect Scale', '+36 to Maximum Mana'],
    summary: 'Widens AoE skills dramatically so Rain of Arrows blankets entire monster packs.',
    description: '+22% Area Scale, +36 Max Mana',
    connections: ['e4', 'e10']
  },
  {
    id: 'e9', name: 'Spell Weaver', wing: 'elementalist', tier: 'notable', icon: 'rune_hourglass', x: -170, y: -242,
    stats: { cooldownRed: 12, itemRarity: 14 },
    statLines: ['+12% Cooldown Recovery', '+14% Item Rarity'],
    summary: 'Faster spell/summon rotation paired with boosted loot quality from defeated bosses.',
    description: '+12% Cooldown Recovery, +14% Item Rarity',
    connections: ['e6', 'e10']
  },
  {
    id: 'e10', name: 'Arcane Surge', wing: 'elementalist', tier: 'keystone', icon: 'arcane_star', x: -338, y: -226,
    isKeystone: true,
    stats: { manaRegen: 10, cooldownRed: 20, lightDmg: 14 },
    statLines: ['+10 Mana Regenerated / sec', '+20% Cooldown Recovery', '+14 Lightning Damage'],
    summary: 'KEYSTONE: Near-limitless spell & summon uptime — spam Arc Shot, Rain, and Dash nonstop.',
    description: 'KEYSTONE: +10 Mana Regen/sec, +20% Cooldown Recovery, +14 Light Dmg',
    connections: ['e8', 'e9']
  }
];

export const PASSIVE_MAP: Record<string, PassiveNode> = Object.fromEntries(
  PASSIVE_NODES.map((n) => [n.id, n])
);

export function canAllocateNode(id: string, allocated: Set<string>): boolean {
  if (allocated.has(id)) return false;
  const node = PASSIVE_MAP[id];
  if (!node) return false;
  return node.connections.some((cid) => allocated.has(cid));
}

export function findShortestPathToNode(targetId: string, allocated: Set<string>): string[] {
  if (allocated.has(targetId) || !PASSIVE_MAP[targetId]) return [];
  const visited = new Set<string>(allocated);
  const parent: Record<string, string | null> = {};
  const queue: string[] = [];

  for (const id of allocated) {
    const node = PASSIVE_MAP[id];
    if (!node) continue;
    for (const cid of node.connections) {
      if (!visited.has(cid) && PASSIVE_MAP[cid]) {
        visited.add(cid);
        parent[cid] = null;
        queue.push(cid);
      }
    }
  }

  let found = false;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === targetId) {
      found = true;
      break;
    }
    const node = PASSIVE_MAP[cur];
    if (!node) continue;
    for (const cid of node.connections) {
      if (!visited.has(cid) && PASSIVE_MAP[cid]) {
        visited.add(cid);
        parent[cid] = cur;
        queue.push(cid);
      }
    }
  }

  if (!found) return [];
  const path: string[] = [];
  let cur: string | null = targetId;
  while (cur !== null) {
    path.push(cur);
    cur = parent[cur] ?? null;
  }
  path.reverse();
  return path;
}

export const STAT_META: Record<string, { label: string; suffix: string }> = {
  maxHp: { label: 'Maximum Life', suffix: '' },
  maxMana: { label: 'Maximum Mana', suffix: '' },
  physDmg: { label: 'Physical Damage', suffix: '' },
  fireDmg: { label: 'Fire Damage', suffix: '' },
  coldDmg: { label: 'Cold Damage', suffix: '' },
  lightDmg: { label: 'Lightning Damage', suffix: '' },
  attackSpeed: { label: 'Attack Speed', suffix: '%' },
  critChance: { label: 'Critical Strike Chance', suffix: '%' },
  moveSpeed: { label: 'Movement Speed', suffix: '%' },
  armor: { label: 'Armour', suffix: '' },
  eleResist: { label: 'Elemental Resistance', suffix: '%' },
  lifeOnKill: { label: 'Life on Kill', suffix: '' },
  itemRarity: { label: 'Item Rarity', suffix: '%' },
  manaRegen: { label: 'Mana Regen', suffix: '/s' },
  lifeRegen: { label: 'Life Regen', suffix: '/s' },
  extraProj: { label: 'Extra Projectiles', suffix: '' },
  aoeScale: { label: 'Area of Effect', suffix: '%' },
  cooldownRed: { label: 'Cooldown Recovery', suffix: '%' },
  lifeLeech: { label: 'Life Leech', suffix: '%' },
  vaalChargeRate: { label: 'Vaal Charge Rate', suffix: '%' },
  mountHp: { label: 'Mount Bonus HP', suffix: '%' },
  mountDmg: { label: 'Dragon Attack Power', suffix: '%' },
  mountSpeed: { label: 'Dragon Flight Speed', suffix: '%' },
  mountManaEff: { label: 'Dragon Mana Cost Reduction', suffix: '%' },
  cryptonFind: { label: 'Crypton Drop Bonus', suffix: '%' }
};

export const STAT_DISPLAY_LABELS: Record<string, (v: number) => string> = Object.fromEntries(
  Object.entries(STAT_META).map(([k, m]) => [k, (v: number) => `+${v}${m.suffix} ${m.label}`])
);

// ============ PROCEDURAL 1,140+ NODE ATLAS CONSTELLATION (1,171 TOTAL) ============
export const CLUSTER_WHEELS: ClusterWheelInfo[] = [
  { x: 212, y: -122, r: 162, wing: 'deadeye', title: 'Deadeye Core' },
  { x: -212, y: -122, r: 162, wing: 'elementalist', title: 'Elementalist Core' },
  { x: 0, y: 212, r: 152, wing: 'juggernaut', title: 'Juggernaut Core' }
];

type SectorKey = 'deadeye' | 'juggernaut' | 'elementalist';

interface StatPack {
  title: string;
  minorStat: StatKey;
  minorVal: number;
  notableStats: Partial<Record<StatKey, number>>;
  icon: PassiveIconId;
  summary: string;
}

const SECTOR_CONFIG: Record<
  SectorKey,
  {
    startDeg: number; // span is 120 deg
    coreBridges: string[];
    packs: StatPack[];
    keystones: { name: string; icon: PassiveIconId; stats: Partial<Record<StatKey, number>>; summary: string }[];
  }
> = {
  deadeye: {
    startDeg: -90,
    coreBridges: ['d7', 'd8', 'd9', 'd10'],
    packs: [
      { title: 'Falconry', minorStat: 'physDmg', minorVal: 3, notableStats: { physDmg: 10, attackSpeed: 6 }, icon: 'bow_arrow', summary: 'Reinforces physical bow output and smooths rapid attack cadence.' },
      { title: 'Gale Stride', minorStat: 'moveSpeed', minorVal: 2, notableStats: { moveSpeed: 8, attackSpeed: 5 }, icon: 'wing_boot', summary: 'Amplifies kiting speed and battlefield mobility across large endgame maps.' },
      { title: 'Eagle Focus', minorStat: 'critChance', minorVal: 2, notableStats: { critChance: 7, physDmg: 8 }, icon: 'eagle_eye', summary: 'Sharpens precision strikes to trigger frequent 1.75× critical arrows.' },
      { title: 'Heartpiercer', minorStat: 'physDmg', minorVal: 4, notableStats: { critChance: 6, lifeOnKill: 6 }, icon: 'heart_arrow', summary: 'Lethal volleys that sustain health through dense endgame monster packs.' },
      { title: 'Edge Dance', minorStat: 'attackSpeed', minorVal: 3, notableStats: { attackSpeed: 9, critChance: 5 }, icon: 'twin_daggers', summary: 'High-tempo finesse cluster ideal for rapid Chain and Fork triggers.' },
      { title: 'Cyclone Wind', minorStat: 'moveSpeed', minorVal: 2, notableStats: { moveSpeed: 9, cooldownRed: 5 }, icon: 'wind_cyclone', summary: 'Reduces Dash downtime while lifting top-end movement velocity.' },
      { title: 'Volley Craft', minorStat: 'physDmg', minorVal: 4, notableStats: { physDmg: 14, extraProj: 1 }, icon: 'triple_volley', summary: 'Master-fletcher cluster adding extra arrows to sweep entire corridors.' },
      { title: 'Sky Hunter', minorStat: 'itemRarity', minorVal: 4, notableStats: { itemRarity: 14, physDmg: 9 }, icon: 'falcon', summary: 'Turns marksman prowess into richer Rare, Unique, and Void Shard hunts.' },
      { title: 'Vampire Quiver', minorStat: 'lifeOnKill', minorVal: 3, notableStats: { lifeLeech: 2, physDmg: 10 }, icon: 'blood_chalice', summary: 'Siphons life directly from arrow impacts during long boss fights.' }
    ],
    keystones: [
      { name: 'Apex Sniper', icon: 'eagle_eye', stats: { physDmg: 36, critChance: 18, attackSpeed: 12 }, summary: 'ENDGAME KEYSTONE: Massive bow damage and critical mastery built to melt 3× scaled bosses.' },
      { name: 'Tempest Arrowhead', icon: 'triple_volley', stats: { extraProj: 3, physDmg: 22, moveSpeed: 14 }, summary: 'ENDGAME KEYSTONE: Turns every shot into a devastating storm volley of arrows.' },
      { name: 'Zephyr Phantom', icon: 'wind_cyclone', stats: { moveSpeed: 28, attackSpeed: 26, lifeLeech: 4 }, summary: 'ENDGAME KEYSTONE: Blinding mobility, machine-gun attack speed, and constant hit sustain.' }
    ]
  },
  juggernaut: {
    startDeg: 30,
    coreBridges: ['j7', 'j8', 'j9', 'j10'],
    packs: [
      { title: 'Iron Bastion', minorStat: 'armor', minorVal: 12, notableStats: { armor: 42, maxHp: 28 }, icon: 'iron_shield', summary: 'Hardens physical mitigation to stand tall against Boss slams.' },
      { title: 'Blood Forge', minorStat: 'maxHp', minorVal: 14, notableStats: { maxHp: 48, lifeOnKill: 6 }, icon: 'blood_chalice', summary: 'Expands raw health pool and rewards aggressive pack clearing.' },
      { title: 'Granite Carapace', minorStat: 'armor', minorVal: 14, notableStats: { armor: 48, lifeRegen: 4 }, icon: 'granite_plate', summary: 'Dense stone-forged plating paired with steady passive recovery.' },
      { title: 'Vaal Resonance', minorStat: 'vaalChargeRate', minorVal: 5, notableStats: { vaalChargeRate: 24, maxHp: 32 }, icon: 'vaal_gem', summary: 'Supercharges Vaal Tempest uptime during multi-phase Void Boss fights.' },
      { title: 'Warlord Helm', minorStat: 'eleResist', minorVal: 2, notableStats: { eleResist: 9, armor: 30 }, icon: 'jugg_helm', summary: 'Blunts elemental barrages across Volcanic, Glacial, and Void realms.' },
      { title: 'Titan Pulse', minorStat: 'maxHp', minorVal: 16, notableStats: { maxHp: 56, physDmg: 10 }, icon: 'titan_heart', summary: 'Heavy bruiser cluster converting colossal vigor into crushing strikes.' },
      { title: 'Gilded Ward', minorStat: 'itemRarity', minorVal: 4, notableStats: { itemRarity: 16, maxHp: 30 }, icon: 'fortune_crown', summary: 'Fortifies your defenses while boosting boss treasure drops.' },
      { title: 'Crimson Leech', minorStat: 'lifeRegen', minorVal: 2, notableStats: { lifeLeech: 3, maxHp: 36 }, icon: 'blood_chalice', summary: 'Sustains your life globe relentlessly while trading blows with elites.' },
      { title: 'Endurance Core', minorStat: 'eleResist', minorVal: 2, notableStats: { eleResist: 10, lifeRegen: 5 }, icon: 'iron_shield', summary: 'All-round elemental resilience paired with rapid passive life regeneration.' }
    ],
    keystones: [
      { name: 'Colossus Avatar', icon: 'jugg_helm', stats: { maxHp: 220, armor: 160, eleResist: 20 }, summary: 'ENDGAME KEYSTONE: Unbreakable wall of health, armour, and elemental resistance.' },
      { name: 'Sanguine Sovereign', icon: 'titan_heart', stats: { maxHp: 140, lifeLeech: 8, lifeRegen: 14 }, summary: 'ENDGAME KEYSTONE: Immense regenerative recovery & leech for endurance boss battles.' },
      { name: 'Vaal Juggernaut', icon: 'vaal_gem', stats: { vaalChargeRate: 85, physDmg: 30, armor: 95 }, summary: 'ENDGAME KEYSTONE: Unleashes relentless Vaal Tempest barrages with frontline armour.' }
    ]
  },
  elementalist: {
    startDeg: 150,
    coreBridges: ['e7', 'e8', 'e9', 'e10'],
    packs: [
      { title: 'Storm Conduit', minorStat: 'lightDmg', minorVal: 4, notableStats: { lightDmg: 15, critChance: 5 }, icon: 'lightning_bolt', summary: 'Electrifies Arc Shot and raises critical shock uptime.' },
      { title: 'Sapphire Well', minorStat: 'maxMana', minorVal: 12, notableStats: { maxMana: 42, manaRegen: 4 }, icon: 'mana_well', summary: 'Deepens your mana reservoir for uninterrupted spell and summon rotation.' },
      { title: 'Pyre & Rime', minorStat: 'fireDmg', minorVal: 4, notableStats: { fireDmg: 14, coldDmg: 12 }, icon: 'pyre_frost', summary: 'Dual elemental surge amplifying both Ignite burns and Chill slows.' },
      { title: 'Glacial Lattice', minorStat: 'coldDmg', minorVal: 4, notableStats: { coldDmg: 15, aoeScale: 10 }, icon: 'frost_crystal', summary: 'Broadens AoE impact zones while saturating hits with frost damage.' },
      { title: 'Chrono Rune', minorStat: 'cooldownRed', minorVal: 2, notableStats: { cooldownRed: 9, manaRegen: 4 }, icon: 'rune_hourglass', summary: 'Accelerates cooldown recovery on Arc Shot, Rain, Dash, and Summons.' },
      { title: 'Triad Mastery', minorStat: 'aoeScale', minorVal: 3, notableStats: { fireDmg: 10, coldDmg: 10, lightDmg: 10 }, icon: 'tri_element', summary: 'Balances all three elements for massive total spell and weapon output.' },
      { title: 'Astral Surge', minorStat: 'manaRegen', minorVal: 2, notableStats: { manaRegen: 7, itemRarity: 14 }, icon: 'arcane_star', summary: 'Arcane clarity that accelerates farming and rare/unique discovery.' },
      { title: 'Bolt Weaver', minorStat: 'lightDmg', minorVal: 5, notableStats: { lightDmg: 18, attackSpeed: 6 }, icon: 'lightning_bolt', summary: 'Rapid-fire storm damage designed to shred endgame Void packs.' },
      { title: 'Frozen Horizon', minorStat: 'aoeScale', minorVal: 4, notableStats: { aoeScale: 18, maxMana: 36 }, icon: 'frost_crystal', summary: 'Expands Rain of Arrows and Dash shockwaves across wide arenas.' }
    ],
    keystones: [
      { name: 'Tri-Elemental God', icon: 'tri_element', stats: { fireDmg: 36, coldDmg: 36, lightDmg: 36, critChance: 14 }, summary: 'ENDGAME KEYSTONE: Staggering +108 total elemental damage to obliterate Void Bosses.' },
      { name: 'Infinite Chronomancer', icon: 'rune_hourglass', stats: { cooldownRed: 35, manaRegen: 18, maxMana: 120 }, summary: 'ENDGAME KEYSTONE: Near-zero downtime across all spells, dashes, and summoning legions.' },
      { name: 'Supernova Conduit', icon: 'arcane_star', stats: { aoeScale: 45, lightDmg: 32, fireDmg: 24 }, summary: 'ENDGAME KEYSTONE: Massive screen-wide AoE explosions with heavy elemental scaling.' }
    ]
  }
};

function formatStatLines(stats: Partial<Record<StatKey, number>>): string[] {
  return Object.entries(stats)
    .filter(([, v]) => typeof v === 'number' && v > 0)
    .map(([k, v]) => STAT_DISPLAY_LABELS[k]?.(v as number) ?? `+${v} ${k}`);
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

function expandAtlasPassiveTree() {
  const newNodes: PassiveNode[] = [];
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const pt = (r: number, deg: number) => ({
    x: Math.round(Math.cos(toRad(deg)) * r),
    y: Math.round(Math.sin(toRad(deg)) * r)
  });

  const makeNode = (
    id: string,
    name: string,
    wing: SectorKey,
    tier: PassiveNode['tier'],
    icon: PassiveIconId,
    x: number,
    y: number,
    stats: Partial<Record<StatKey, number>>,
    summary: string,
    connections: string[],
    isKeystone = false
  ): PassiveNode => {
    const statLines = formatStatLines(stats);
    const n: PassiveNode = {
      id,
      name,
      wing,
      tier,
      icon,
      x,
      y,
      isKeystone,
      stats,
      statLines,
      summary,
      description: statLines.join(', '),
      connections
    };
    newNodes.push(n);
    return n;
  };

  const sectors: SectorKey[] = ['deadeye', 'juggernaut', 'elementalist'];
  const ringConfigs = [
    { ring: 1, radius: 450, perSector: 24 }, // 72
    { ring: 2, radius: 760, perSector: 36 }, // 108
    { ring: 3, radius: 1120, perSector: 48 }, // 144
    { ring: 4, radius: 1520, perSector: 60 } // 180
  ];

  // Store node arrays for closed 360-degree rings
  const ringNodes: Record<number, PassiveNode[]> = {};
  const ringDegs: Record<number, number[]> = {};

  for (const rc of ringConfigs) {
    const list: PassiveNode[] = [];
    const degs: number[] = [];
    const total = rc.perSector * 3;
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const wing = sectors[sIdx];
      const cfg = SECTOR_CONFIG[wing];
      const step = 120 / rc.perSector;
      for (let i = 0; i < rc.perSector; i++) {
        const deg = cfg.startDeg + i * step + step * 0.5;
        const p = pt(rc.radius, deg);
        const pack = cfg.packs[(i + rc.ring * 2) % cfg.packs.length];
        const isNotable = i % (rc.ring <= 2 ? 4 : 5) === 0;
        const mult = 1 + (rc.ring - 1) * 0.25;
        const stats: Partial<Record<StatKey, number>> = isNotable
          ? Object.fromEntries(
              Object.entries(pack.notableStats).map(([k, v]) => [k, Math.max(1, Math.round((v as number) * mult))])
            )
          : { [pack.minorStat]: Math.max(1, Math.round(pack.minorVal * mult)) };
        const nName = isNotable
          ? `${pack.title} ${ROMAN[(rc.ring * 2 + Math.floor(i / 4)) % ROMAN.length]}`
          : `${STAT_META[pack.minorStat]?.label ?? pack.minorStat} +${stats[pack.minorStat]}`;
        const n = makeNode(
          `r${rc.ring}_${sIdx}_${i}`,
          nName,
          wing,
          isNotable ? 'notable' : 'minor',
          pack.icon,
          p.x,
          p.y,
          stats,
          isNotable ? pack.summary : `Outer Ring ${rc.ring} highway node connecting Cluster Wheels.`,
          []
        );
        list.push(n);
        degs.push(deg);
      }
    }
    // Close ring loop 360 deg
    for (let idx = 0; idx < total; idx++) {
      const next = (idx + 1) % total;
      list[idx].connections.push(list[next].id);
    }
    ringNodes[rc.ring] = list;
    ringDegs[rc.ring] = degs;
  }

  // Bridge original outer core nodes to Ring 1 so the entire 1,171-node Atlas connects smoothly
  const findNearestInRing = (ring: number, x: number, y: number): PassiveNode => {
    let best = ringNodes[ring][0];
    let bestD = Infinity;
    for (const n of ringNodes[ring]) {
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  };
  for (const wing of sectors) {
    for (const cid of SECTOR_CONFIG[wing].coreBridges) {
      const coreNode = PASSIVE_NODES.find((n) => n.id === cid);
      if (!coreNode) continue;
      const target = findNearestInRing(1, coreNode.x, coreNode.y);
      coreNode.connections.push(target.id);
    }
  }

  // Build Radial Spokes between rings (1->2: 18 spokes = 90, 2->3: 24 spokes = 120, 3->4: 24 spokes = 120)
  const spokeBelts = [
    { belt: 1, rIn: 450, rOut: 760, perSector: 6, steps: 5 },
    { belt: 2, rIn: 760, rOut: 1120, perSector: 8, steps: 5 },
    { belt: 3, rIn: 1120, rOut: 1520, perSector: 8, steps: 5 }
  ];

  for (const sb of spokeBelts) {
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const wing = sectors[sIdx];
      const cfg = SECTOR_CONFIG[wing];
      const span = 120 / sb.perSector;
      for (let k = 0; k < sb.perSector; k++) {
        const deg = cfg.startDeg + k * span + span * 0.5;
        const innerAnchor = findNearestInRing(sb.belt, pt(sb.rIn, deg).x, pt(sb.rIn, deg).y);
        const outerAnchor = findNearestInRing(sb.belt + 1, pt(sb.rOut, deg).x, pt(sb.rOut, deg).y);
        const pack = cfg.packs[(k + sb.belt * 3) % cfg.packs.length];
        let prevId = innerAnchor.id;
        for (let st = 1; st <= sb.steps; st++) {
          const frac = st / (sb.steps + 1);
          const rr = sb.rIn + (sb.rOut - sb.rIn) * frac;
          const p = pt(rr, deg);
          const isMidNotable = st === 3;
          const mult = 1 + sb.belt * 0.3;
          const stats: Partial<Record<StatKey, number>> = isMidNotable
            ? Object.fromEntries(
                Object.entries(pack.notableStats).map(([statK, v]) => [statK, Math.max(1, Math.round((v as number) * mult))])
              )
            : { [pack.minorStat]: Math.max(1, Math.round(pack.minorVal * mult)) };
          const n = makeNode(
            `sp${sb.belt}_${sIdx}_${k}_${st}`,
            isMidNotable ? `${pack.title} Conduit` : `${STAT_META[pack.minorStat]?.label ?? pack.minorStat} +${stats[pack.minorStat]}`,
            wing,
            isMidNotable ? 'notable' : 'minor',
            pack.icon,
            p.x,
            p.y,
            stats,
            isMidNotable ? pack.summary : `Conduit linking Ring ${sb.belt} toward Ring ${sb.belt + 1}.`,
            [prevId]
          );
          prevId = n.id;
        }
        outerAnchor.connections.push(prevId);
      }
    }
  }

  // Build 27 Themed Cluster Wheels (9 per sector, 3 per belt, 10 nodes each = 270 nodes)
  const wheelBelts = [
    { belt: 1, rCenter: 605, rWheel: 68, inRing: 1 },
    { belt: 2, rCenter: 940, rWheel: 76, inRing: 2 },
    { belt: 3, rCenter: 1320, rWheel: 84, inRing: 3 }
  ];

  for (const wb of wheelBelts) {
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const wing = sectors[sIdx];
      const cfg = SECTOR_CONFIG[wing];
      for (let w = 0; w < 3; w++) {
        // Place cleanly centered between adjacent spokes
        const deg = cfg.startDeg + w * 40 + 20;
        const center = pt(wb.rCenter, deg);
        const pack = cfg.packs[(wb.belt - 1) * 3 + w];
        const title = `${pack.title} Wheel`;
        CLUSTER_WHEELS.push({ x: center.x, y: center.y, r: wb.rWheel + 14, wing, title });

        const wNodes: PassiveNode[] = [];
        const baseAng = toRad(deg + 180); // index 0 faces inner highway, index 5 is apex outward!
        for (let i = 0; i < 10; i++) {
          const ang = baseAng + (i * Math.PI * 2) / 10;
          const x = Math.round(center.x + Math.cos(ang) * wb.rWheel);
          const y = Math.round(center.y + Math.sin(ang) * wb.rWheel);
          const isApex = i === 5;
          const isSideNotable = i === 3 || i === 7;
          const mult = 1 + wb.belt * 0.45 + (isApex ? 0.35 : 0);
          const stats: Partial<Record<StatKey, number>> =
            isApex || isSideNotable
              ? Object.fromEntries(
                  Object.entries(pack.notableStats).map(([k, v]) => [k, Math.max(1, Math.round((v as number) * mult))])
                )
              : { [pack.minorStat]: Math.max(1, Math.round(pack.minorVal * (1 + wb.belt * 0.32))) };
          const nName = isApex
            ? `Grand ${pack.title}`
            : isSideNotable
            ? `${pack.title} ${i === 3 ? 'Edge' : 'Heart'}`
            : `${STAT_META[pack.minorStat]?.label ?? pack.minorStat} +${stats[pack.minorStat]}`;
          const n = makeNode(
            `cw${wb.belt}_${sIdx}_${w}_${i}`,
            nName,
            wing,
            isApex || isSideNotable ? 'notable' : 'minor',
            pack.icon,
            x,
            y,
            stats,
            isApex ? `CLUSTER APEX: ${pack.summary}` : pack.summary,
            []
          );
          wNodes.push(n);
        }
        // Connect wheel into a 10-node ring
        for (let i = 0; i < 10; i++) {
          wNodes[i].connections.push(wNodes[(i + 1) % 10].id);
        }
        // Attach wheel entry nodes (0 and 9/1) to nearest inner ring highway node
        const attach = findNearestInRing(wb.inRing, center.x, center.y);
        wNodes[0].connections.push(attach.id);
      }
    }
  }

  // Build 9 Outer Rim Endgame Keystone Sanctums (3 per sector, 4 nodes each = 36 nodes)
  for (let sIdx = 0; sIdx < 3; sIdx++) {
    const wing = sectors[sIdx];
    const cfg = SECTOR_CONFIG[wing];
    for (let k = 0; k < 3; k++) {
      const ks = cfg.keystones[k];
      const deg = cfg.startDeg + k * 40 + 20;
      const anchor = findNearestInRing(4, pt(1520, deg).x, pt(1520, deg).y);
      const pack = cfg.packs[k * 2];
      const g1 = makeNode(
        `ksg_${sIdx}_${k}_1`,
        `${ks.name} Path I`,
        wing,
        'minor',
        ks.icon,
        pt(1595, deg - 2.2).x,
        pt(1595, deg - 2.2).y,
        { [pack.minorStat]: Math.max(1, Math.round(pack.minorVal * 2)) },
        `Gateway leading toward the ${ks.name} Keystone Sanctum.`,
        [anchor.id]
      );
      const g2 = makeNode(
        `ksg_${sIdx}_${k}_2`,
        `${ks.name} Path II`,
        wing,
        'minor',
        ks.icon,
        pt(1660, deg - 1.2).x,
        pt(1660, deg - 1.2).y,
        { [pack.minorStat]: Math.max(1, Math.round(pack.minorVal * 2.5)) },
        `Gateway leading toward the ${ks.name} Keystone Sanctum.`,
        [g1.id]
      );
      const g3 = makeNode(
        `ksg_${sIdx}_${k}_3`,
        `${ks.name} Seal`,
        wing,
        'notable',
        ks.icon,
        pt(1718, deg + 1.4).x,
        pt(1718, deg + 1.4).y,
        Object.fromEntries(
          Object.entries(pack.notableStats).map(([sk, v]) => [sk, Math.max(1, Math.round((v as number) * 2.2))])
        ),
        `Final seal guarding ${ks.name}.`,
        [g2.id]
      );
      makeNode(
        `eks_${sIdx}_${k}`,
        ks.name,
        wing,
        'keystone',
        ks.icon,
        pt(1785, deg).x,
        pt(1785, deg).y,
        ks.stats,
        ks.summary,
        [g3.id],
        true
      );
    }
  }

  // Add generated nodes into PASSIVE_NODES and PASSIVE_MAP
  for (const n of newNodes) {
    PASSIVE_NODES.push(n);
    PASSIVE_MAP[n.id] = n;
  }

  // Symmetrize all connections bidirectionally & deduplicate
  const edgeSets: Record<string, Set<string>> = {};
  for (const n of PASSIVE_NODES) edgeSets[n.id] = new Set();
  for (const n of PASSIVE_NODES) {
    for (const cid of n.connections) {
      if (PASSIVE_MAP[cid] && cid !== n.id) {
        edgeSets[n.id].add(cid);
        edgeSets[cid].add(n.id);
      }
    }
  }
  for (const n of PASSIVE_NODES) {
    n.connections = Array.from(edgeSets[n.id]);
  }
}

expandAtlasPassiveTree();

// ============ +100 RIDABLES / DRAGONRIDER CONSTELLATION NODES (1,271 TOTAL) ============
function expandDragonriderTree() {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const pt = (r: number, deg: number) => ({
    x: Math.round(Math.cos(toRad(deg)) * r),
    y: Math.round(Math.sin(toRad(deg)) * r)
  });

  const findNearestOuter = (x: number, y: number): PassiveNode => {
    let best = PASSIVE_NODES[0];
    let bestD = Infinity;
    for (const n of PASSIVE_NODES) {
      if (n.wing === 'dragonrider') continue;
      if (Math.hypot(n.x, n.y) < 1400) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  };

  const added: PassiveNode[] = [];
  const makeDr = (
    id: string,
    name: string,
    tier: PassiveNode['tier'],
    icon: PassiveIconId,
    x: number,
    y: number,
    stats: Partial<Record<StatKey, number>>,
    summary: string,
    connections: string[],
    isKeystone = false
  ): PassiveNode => {
    const statLines = formatStatLines(stats);
    const n: PassiveNode = {
      id, name, wing: 'dragonrider', tier, icon, x, y, isKeystone, stats, statLines,
      summary, description: statLines.join(', '), connections
    };
    added.push(n);
    return n;
  };

  const packs: { title: string; stat: StatKey; val: number; notable: Partial<Record<StatKey, number>>; icon: PassiveIconId; summary: string }[] = [
    { title: 'Wyrmscale Hide', stat: 'mountHp', val: 4, notable: { mountHp: 12, maxHp: 45 }, icon: 'dragon_wing', summary: 'Hardens your dragon’s armored hide and amplifies bonus mount HP.' },
    { title: 'Molten Maw', stat: 'mountDmg', val: 3, notable: { mountDmg: 10, fireDmg: 16 }, icon: 'dragon_flame', summary: 'Fuels Fire Charge, Solar Blaze, and Abyssal Frost Torrent.' },
    { title: 'Gale Wingbeat', stat: 'mountSpeed', val: 2, notable: { mountSpeed: 6, moveSpeed: 6 }, icon: 'dragon_wing', summary: 'Accelerates aerial flight speed across vast realms and oceans.' },
    { title: 'Obsidian Talon', stat: 'mountDmg', val: 4, notable: { mountDmg: 12, critChance: 5 }, icon: 'dragon_claw', summary: 'Boosts dragon tail-whip Abomination & Maelstrom strike fury.' },
    { title: 'Crypton Hunger', stat: 'cryptonFind', val: 3, notable: { cryptonFind: 12, itemRarity: 14 }, icon: 'crypton_core', summary: 'Increases volcanic Crypton drops from Ultra Mythical Bosses.' },
    { title: 'Breath Discipline', stat: 'mountManaEff', val: 2, notable: { mountManaEff: 7, manaRegen: 6 }, icon: 'dragon_flame', summary: 'Lowers mana drain during dragon breath and tail-whip ultimates.' }
  ];

  // 4 symmetrical 25-node Dragonrider Constellation Wings = EXACTLY 100 nodes!
  const wings: { deg: number; title: string; keystone?: { name: string; icon: PassiveIconId; stats: Partial<Record<StatKey, number>>; summary: string } }[] = [
    {
      deg: -90,
      title: 'Abyssal Drake Crown',
      keystone: { name: 'Wyrmlord Sovereign', icon: 'dragon_claw', stats: { mountHp: 45, mountDmg: 40, mountSpeed: 15 }, summary: 'DRAGONRIDER KEYSTONE: Apex volcanic synergy — massively empowers all ridable dragons!' }
    },
    {
      deg: 0,
      title: 'Inferno Wing Arc',
      keystone: { name: 'Volcanic Heart', icon: 'dragon_flame', stats: { mountDmg: 35, mountManaEff: 25, cryptonFind: 30 }, summary: 'DRAGONRIDER KEYSTONE: Relentless breath uptime & huge Crypton rewards from Ultra Bosses!' }
    },
    {
      deg: 90,
      title: 'Nemesis Sky Vault',
      keystone: { name: 'Skybound Apex', icon: 'dragon_wing', stats: { mountSpeed: 25, mountHp: 30, cooldownRed: 20 }, summary: 'DRAGONRIDER KEYSTONE: Blazing supersonic flight with rapid dragon skill cooldowns!' }
    },
    {
      deg: 180,
      title: 'Crypton Vault Wheel',
      keystone: { name: 'Crypton Sovereign', icon: 'crypton_core', stats: { cryptonFind: 40, mountDmg: 28, mountHp: 28 }, summary: 'DRAGONRIDER KEYSTONE: Massive bonus Crypton from Ultra Mythical Boss kills!' }
    }
  ];

  wings.forEach((w, wIdx) => {
    const center = pt(2040, w.deg);
    const anchor = findNearestOuter(pt(1520, w.deg).x, pt(1520, w.deg).y);
    CLUSTER_WHEELS.push({ x: center.x, y: center.y, r: 165, wing: 'dragonrider', title: w.title });

    // 4 bridge nodes from Ring 4 to inner wheel
    let prevId = anchor.id;
    for (let b = 1; b <= 4; b++) {
      const rr = 1585 + (b - 1) * 86;
      const p = pt(rr, w.deg);
      const pk = packs[(wIdx + b) % packs.length];
      const bn = makeDr(
        `dr_b_${wIdx}_${b}`,
        `Dragon Path ${ROMAN[b - 1]}`,
        b === 4 ? 'notable' : 'minor',
        pk.icon,
        p.x,
        p.y,
        b === 4 ? pk.notable : { [pk.stat]: pk.val },
        pk.summary,
        [prevId]
      );
      prevId = bn.id;
    }

    // 14-node inner dragon wheel
    const innerWheel: PassiveNode[] = [];
    for (let i = 0; i < 14; i++) {
      const ang = toRad(w.deg + 180) + (i * Math.PI * 2) / 14;
      const x = Math.round(center.x + Math.cos(ang) * 95);
      const y = Math.round(center.y + Math.sin(ang) * 95);
      const pk = packs[(wIdx * 2 + i) % packs.length];
      const isNot = i % 3 === 0;
      const wn = makeDr(
        `dr_w_${wIdx}_${i}`,
        isNot ? `${pk.title} ${ROMAN[(i + wIdx) % ROMAN.length]}` : `${STAT_META[pk.stat]?.label ?? pk.stat} +${pk.val}`,
        isNot ? 'notable' : 'minor',
        pk.icon,
        x,
        y,
        isNot ? pk.notable : { [pk.stat]: pk.val },
        pk.summary,
        []
      );
      innerWheel.push(wn);
    }
    for (let i = 0; i < 14; i++) innerWheel[i].connections.push(innerWheel[(i + 1) % 14].id);
    innerWheel[0].connections.push(prevId);

    // 6-node outer crest arc branching from apex (index 7) + 1 apex Keystone = 25 total per wing! (4*25 = 100!)
    const crest: PassiveNode[] = [];
    for (let c = 0; c < 6; c++) {
      const offDeg = (c - 2.5) * 4.5;
      const rr = 2210 + (c === 2 || c === 3 ? 35 : 0);
      const p = pt(rr, w.deg + offDeg);
      const pk = packs[(wIdx + c) % packs.length];
      const isNot = c === 0 || c === 5;
      crest.push(makeDr(
        `dr_c_${wIdx}_${c}`,
        isNot ? `Grand ${pk.title}` : `${STAT_META[pk.stat]?.label ?? pk.stat} +${pk.val + 1}`,
        isNot ? 'notable' : 'minor',
        pk.icon,
        p.x,
        p.y,
        isNot ? pk.notable : { [pk.stat]: pk.val + 1 },
        pk.summary,
        []
      ));
    }
    for (let c = 0; c < 5; c++) crest[c].connections.push(crest[c + 1].id);
    crest[2].connections.push(innerWheel[6].id);
    crest[3].connections.push(innerWheel[8].id);

    const ksPt = pt(2340, w.deg);
    const ks = w.keystone!;
    makeDr(
      `dr_ks_${wIdx}`,
      ks.name,
      'keystone',
      ks.icon,
      ksPt.x,
      ksPt.y,
      ks.stats,
      ks.summary,
      [crest[2].id, crest[3].id],
      true
    );
  });

  // Register and symmetrize connections
  for (const n of added) {
    PASSIVE_NODES.push(n);
    PASSIVE_MAP[n.id] = n;
  }
  const edgeSets: Record<string, Set<string>> = {};
  for (const n of PASSIVE_NODES) edgeSets[n.id] = new Set();
  for (const n of PASSIVE_NODES) {
    for (const cid of n.connections) {
      if (PASSIVE_MAP[cid] && cid !== n.id) {
        edgeSets[n.id].add(cid);
        edgeSets[cid].add(n.id);
      }
    }
  }
  for (const n of PASSIVE_NODES) n.connections = Array.from(edgeSets[n.id]);
}

expandDragonriderTree();

// Balance Pass: Nerf all passive skill tree node upgrades by 50%,
// and further halve AoE radius & cooldown reduction upgrades (25% of original) for fair endgame balance!
export const PASSIVE_TREE_BALANCE_MULT = 0.5;
for (const n of PASSIVE_NODES) {
  const scaledLines: string[] = [];
  for (const [k, v] of Object.entries(n.stats)) {
    if (typeof v !== 'number') continue;
    const extraMult = (k === 'aoeScale' || k === 'cooldownRed') ? 0.5 : 1;
    const raw = v * PASSIVE_TREE_BALANCE_MULT * extraMult;
    // Keep 0.5 granularity for extraProj (2 nodes = +1 proj) and crisp 0.1/integer rounding for others
    const nv = k === 'extraProj' ? Math.max(0.5, Math.round(raw * 2) / 2) : Math.round(raw * 10) / 10;
    (n.stats as Record<string, number>)[k] = nv;
    const meta = STAT_META[k as StatKey];
    if (meta) scaledLines.push(`+${nv}${meta.suffix} ${meta.label}`);
  }
  if (scaledLines.length > 0) {
    n.statLines = scaledLines;
    n.description = `${n.isKeystone ? 'KEYSTONE: ' : ''}${scaledLines.join(', ')}`;
  }
}

// Precompute unique edge pairs once for locked-60 FPS viewport-culled rendering
export const PASSIVE_EDGES: [PassiveNode, PassiveNode][] = (() => {
  const seen = new Set<string>();
  const out: [PassiveNode, PassiveNode][] = [];
  for (const n of PASSIVE_NODES) {
    for (const cid of n.connections) {
      const k = n.id < cid ? `${n.id}|${cid}` : `${cid}|${n.id}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const o = PASSIVE_MAP[cid];
      if (o) out.push([n, o]);
    }
  }
  return out;
})();
