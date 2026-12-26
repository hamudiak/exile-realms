import { PassiveNode } from './types';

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
  vaalChargeRate: { label: 'Vaal Charge Rate', suffix: '%' }
};

export const STAT_DISPLAY_LABELS: Record<string, (v: number) => string> = Object.fromEntries(
  Object.entries(STAT_META).map(([k, m]) => [k, (v: number) => `+${v}${m.suffix} ${m.label}`])
);
