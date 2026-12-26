import { PassiveNode } from './types';

// Constellation layout centered at (0, 0)
export const PASSIVE_NODES: PassiveNode[] = [
  {
    id: 'origin',
    name: 'Exile Origin',
    wing: 'origin',
    x: 0,
    y: 0,
    isStart: true,
    stats: { maxHp: 10, maxMana: 10 },
    description: '+10 Max Life, +10 Max Mana',
    connections: ['d1', 'j1', 'e1']
  },

  // ============ DEADEYE / RANGER WING (Top-Right, Green) ============
  {
    id: 'd1', name: 'Arrow Precision', wing: 'deadeye', x: 72, y: -42,
    stats: { physDmg: 5, attackSpeed: 6 },
    description: '+5 Physical Damage, +6% Attack Speed',
    connections: ['origin', 'd2', 'd3']
  },
  {
    id: 'd2', name: 'Swift Stride', wing: 'deadeye', x: 142, y: -22,
    stats: { moveSpeed: 10, attackSpeed: 5 },
    description: '+10% Move Speed, +5% Attack Speed',
    connections: ['d1', 'd4']
  },
  {
    id: 'd3', name: 'Eagle Sight', wing: 'deadeye', x: 120, y: -96,
    stats: { critChance: 6, physDmg: 6 },
    description: '+6% Crit Chance, +6 Physical Damage',
    connections: ['d1', 'd5', 'd6']
  },
  {
    id: 'd4', name: 'Heartseeker', wing: 'deadeye', x: 215, y: -45,
    stats: { critChance: 8, physDmg: 8 },
    description: '+8% Crit Chance, +8 Physical Damage',
    connections: ['d2', 'd7', 'd8']
  },
  {
    id: 'd5', name: 'Fleetfoot', wing: 'deadeye', x: 185, y: -135,
    stats: { moveSpeed: 12, itemRarity: 10 },
    description: '+12% Move Speed, +10% Item Rarity',
    connections: ['d3', 'd7']
  },
  {
    id: 'd6', name: 'Keen Edge', wing: 'deadeye', x: 84, y: -162,
    stats: { critChance: 7, attackSpeed: 8 },
    description: '+7% Crit Chance, +8% Attack Speed',
    connections: ['d3', 'd9']
  },
  {
    id: 'd7', name: 'Wind Dancer', wing: 'deadeye', x: 256, y: -118,
    isKeystone: true,
    stats: { moveSpeed: 20, attackSpeed: 15, critChance: 8 },
    description: 'KEYSTONE: +20% Move Speed, +15% Attack Speed, +8% Crit Chance',
    connections: ['d4', 'd5']
  },
  {
    id: 'd8', name: 'Fletching Mastery', wing: 'deadeye', x: 292, y: -16,
    stats: { physDmg: 10, extraProj: 1 },
    description: '+10 Physical Damage, +1 Extra Projectile',
    connections: ['d4', 'd10']
  },
  {
    id: 'd9', name: 'Falconry', wing: 'deadeye', x: 146, y: -210,
    stats: { physDmg: 8, lifeOnKill: 5 },
    description: '+8 Physical Damage, +5 Life on Kill',
    connections: ['d6', 'd10']
  },
  {
    id: 'd10', name: "Deadeye's Volley", wing: 'deadeye', x: 292, y: -195,
    isKeystone: true,
    stats: { extraProj: 2, physDmg: 12, attackSpeed: 10 },
    description: 'KEYSTONE: +2 Extra Projectiles, +12 Physical Dmg, +10% Attack Speed',
    connections: ['d8', 'd9']
  },

  // ============ JUGGERNAUT / MARAUDER WING (Bottom, Red) ============
  {
    id: 'j1', name: 'Iron Constitution', wing: 'juggernaut', x: 0, y: 78,
    stats: { maxHp: 28, armor: 18 },
    description: '+28 Max Life, +18 Armour',
    connections: ['origin', 'j2', 'j3']
  },
  {
    id: 'j2', name: 'Thick Hide', wing: 'juggernaut', x: -64, y: 132,
    stats: { armor: 28, eleResist: 10 },
    description: '+28 Armour, +10% Elemental Resist',
    connections: ['j1', 'j4']
  },
  {
    id: 'j3', name: 'Blood Drinker', wing: 'juggernaut', x: 64, y: 132,
    stats: { maxHp: 30, lifeOnKill: 6 },
    description: '+30 Max Life, +6 Life on Kill',
    connections: ['j1', 'j5']
  },
  {
    id: 'j4', name: 'Granite Flesh', wing: 'juggernaut', x: -116, y: 192,
    stats: { armor: 36, lifeRegen: 4 },
    description: '+36 Armour, +4 Life Regen/sec',
    connections: ['j2', 'j6', 'j7']
  },
  {
    id: 'j5', name: 'Vital Reserve', wing: 'juggernaut', x: 116, y: 192,
    stats: { maxHp: 45, vaalChargeRate: 25 },
    description: '+45 Max Life, +25% Vaal Charge Rate',
    connections: ['j3', 'j6', 'j8']
  },
  {
    id: 'j6', name: 'Warden’s Resolve', wing: 'juggernaut', x: 0, y: 198,
    stats: { eleResist: 16, lifeRegen: 5 },
    description: '+16% Elemental Resist, +5 Life Regen/sec',
    connections: ['j4', 'j5', 'j9']
  },
  {
    id: 'j7', name: 'Unstoppable', wing: 'juggernaut', x: -175, y: 245,
    isKeystone: true,
    stats: { maxHp: 90, armor: 65, eleResist: 15 },
    description: 'KEYSTONE: +90 Max Life, +65 Armour, +15% Elemental Resist',
    connections: ['j4']
  },
  {
    id: 'j8', name: 'Vaal Siphon', wing: 'juggernaut', x: 175, y: 245,
    isKeystone: true,
    stats: { vaalChargeRate: 60, lifeLeech: 4, lifeOnKill: 8 },
    description: 'KEYSTONE: +60% Vaal Charge Rate, +4% Life Leech, +8 Life on Kill',
    connections: ['j5']
  },
  {
    id: 'j9', name: 'Titan’s Heart', wing: 'juggernaut', x: 0, y: 274,
    stats: { maxHp: 65, physDmg: 10 },
    description: '+65 Max Life, +10 Physical Damage',
    connections: ['j6']
  },
  {
    id: 'j10', name: 'Fortune’s Guard', wing: 'juggernaut', x: -64, y: 250,
    stats: { itemRarity: 18, maxHp: 24 },
    description: '+18% Item Rarity, +24 Max Life',
    connections: ['j4', 'j9']
  },

  // ============ ELEMENTALIST / WITCH WING (Top-Left, Blue) ============
  {
    id: 'e1', name: 'Arcane Spark', wing: 'elementalist', x: -72, y: -42,
    stats: { lightDmg: 6, maxMana: 18 },
    description: '+6 Lightning Dmg, +18 Max Mana',
    connections: ['origin', 'e2', 'e3']
  },
  {
    id: 'e2', name: 'Deep Well', wing: 'elementalist', x: -142, y: -22,
    stats: { maxMana: 28, manaRegen: 4 },
    description: '+28 Max Mana, +4 Mana Regen/sec',
    connections: ['e1', 'e4']
  },
  {
    id: 'e3', name: 'Pyre Heart', wing: 'elementalist', x: -120, y: -96,
    stats: { fireDmg: 9, coldDmg: 6 },
    description: '+9 Fire Dmg, +6 Cold Dmg',
    connections: ['e1', 'e5', 'e6']
  },
  {
    id: 'e4', name: 'Frost Lattice', wing: 'elementalist', x: -215, y: -45,
    stats: { coldDmg: 12, aoeScale: 15 },
    description: '+12 Cold Dmg, +15% Area Scale',
    connections: ['e2', 'e7', 'e8']
  },
  {
    id: 'e5', name: 'Storm Conduit', wing: 'elementalist', x: -185, y: -135,
    stats: { lightDmg: 14, critChance: 6 },
    description: '+14 Lightning Dmg, +6% Crit Chance',
    connections: ['e3', 'e7']
  },
  {
    id: 'e6', name: 'Runic Flow', wing: 'elementalist', x: -84, y: -162,
    stats: { manaRegen: 5, cooldownRed: 10 },
    description: '+5 Mana Regen/sec, +10% Cooldown Recovery',
    connections: ['e3', 'e9']
  },
  {
    id: 'e7', name: 'Elemental Overload', wing: 'elementalist', x: -256, y: -118,
    isKeystone: true,
    stats: { fireDmg: 16, coldDmg: 16, lightDmg: 16, critChance: 10 },
    description: 'KEYSTONE: +16 Fire/Cold/Lightning Dmg, +10% Crit Chance',
    connections: ['e4', 'e5']
  },
  {
    id: 'e8', name: 'Expansive Mind', wing: 'elementalist', x: -292, y: -16,
    stats: { aoeScale: 22, maxMana: 36 },
    description: '+22% Area Scale, +36 Max Mana',
    connections: ['e4', 'e10']
  },
  {
    id: 'e9', name: 'Spell Weaver', wing: 'elementalist', x: -146, y: -210,
    stats: { cooldownRed: 12, itemRarity: 14 },
    description: '+12% Cooldown Recovery, +14% Item Rarity',
    connections: ['e6', 'e10']
  },
  {
    id: 'e10', name: 'Arcane Surge', wing: 'elementalist', x: -292, y: -195,
    isKeystone: true,
    stats: { manaRegen: 10, cooldownRed: 20, lightDmg: 14 },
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
