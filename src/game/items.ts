import {
  CurrencyType,
  EquipSlot,
  EquipmentItem,
  ItemAffix,
  ItemRarity,
  StatKey,
  SupportGemDef,
  SupportGemId
} from './types';

let nextItemId = 100;

export function makeItemId(prefix = 'it'): string {
  nextItemId += 1;
  return `${prefix}_${Date.now().toString(36)}_${nextItemId}`;
}

export const CURRENCY_INFO: Record<
  CurrencyType,
  { name: string; short: string; desc: string; iconKey: string }
> = {
  transmutation: {
    name: 'Orb of Transmutation',
    short: 'Transmute',
    desc: 'Upgrades a Normal item to Magic (1–2 random affixes).',
    iconKey: 'orb_transmute'
  },
  alchemy: {
    name: 'Orb of Alchemy',
    short: 'Alchemy',
    desc: 'Upgrades a Normal item to Rare (3–4 random affixes).',
    iconKey: 'orb_alchemy'
  },
  chaos: {
    name: 'Chaos Orb',
    short: 'Chaos',
    desc: 'Reforges a Rare item with brand new random affixes.',
    iconKey: 'orb_chaos'
  },
  void_shard: {
    name: 'Void Shard',
    short: 'Void Shard',
    desc: '10% drop (3–5) from mobs & chests • 25% drop (10–50) from Bosses. Collect 100 to open a Void Breach.',
    iconKey: 'orb_void_shard'
  }
};

export const SUPPORT_GEMS: Record<SupportGemId, SupportGemDef> = {
  gmp: {
    id: 'gmp',
    name: 'Greater Multiple Projectiles',
    shortTag: 'GMP',
    color: '#4de8a4',
    description: '+2 extra projectiles fired per attack/volley.',
    manaMult: 1.2,
    appliesTo: ['split_arrow', 'rain_of_arrows', 'vaal_tempest']
  },
  fork: {
    id: 'fork',
    name: 'Forking Strikes',
    shortTag: 'Fork',
    color: '#5ce6d0',
    description: 'Arrows split into 2 angled projectiles on hit.',
    manaMult: 1.15,
    appliesTo: ['split_arrow', 'vaal_tempest']
  },
  chain: {
    id: 'chain',
    name: 'Chain Lightning',
    shortTag: 'Chain',
    color: '#6ec0ff',
    description: 'Projectiles & arcs bounce +2 times to nearby foes.',
    manaMult: 1.18,
    appliesTo: ['split_arrow', 'arc_shot', 'vaal_tempest']
  },
  added_fire: {
    id: 'added_fire',
    name: 'Added Fire Damage',
    shortTag: 'Fire',
    color: '#ff8a42',
    description: '+35% Fire damage & chance to ignite enemies.',
    manaMult: 1.12,
    appliesTo: ['split_arrow', 'arc_shot', 'rain_of_arrows', 'vaal_tempest']
  },
  hypothermia: {
    id: 'hypothermia',
    name: 'Hypothermia',
    shortTag: 'Chill',
    color: '#88ddff',
    description: 'Hits chill enemies (-35% speed) for 2.5s.',
    manaMult: 1.12,
    appliesTo: ['split_arrow', 'arc_shot', 'rain_of_arrows', 'vaal_tempest', 'whirling_dash']
  },
  life_leech: {
    id: 'life_leech',
    name: 'Life Leech',
    shortTag: 'Leech',
    color: '#ff6470',
    description: 'Leeches 5% of damage dealt as Life.',
    manaMult: 1.1,
    appliesTo: ['split_arrow', 'arc_shot', 'rain_of_arrows', 'vaal_tempest', 'whirling_dash']
  },
  faster_attacks: {
    id: 'faster_attacks',
    name: 'Faster Casting / Attacks',
    shortTag: 'Haste',
    color: '#f5dc6e',
    description: '-22% cooldown & faster firing speed.',
    manaMult: 1.15,
    appliesTo: ['split_arrow', 'arc_shot', 'whirling_dash', 'rain_of_arrows']
  },
  conc_area: {
    id: 'conc_area',
    name: 'Concentrated Area',
    shortTag: 'AoE+',
    color: '#d482ff',
    description: '+40% skill damage & larger impact burst.',
    manaMult: 1.18,
    appliesTo: ['rain_of_arrows', 'arc_shot', 'whirling_dash', 'vaal_tempest']
  }
};

export const ALL_SUPPORT_GEM_IDS: SupportGemId[] = Object.keys(SUPPORT_GEMS) as SupportGemId[];

const BASES: Record<EquipSlot, { name: string; minLv: number; stat: StatKey; base: number; scale: number; icon: string }[]> = {
  weapon: [
    { name: 'Crude Bow', minLv: 1, stat: 'physDmg', base: 14, scale: 2.2, icon: 'slot_weapon' },
    { name: 'Recurve Bow', minLv: 4, stat: 'physDmg', base: 20, scale: 2.6, icon: 'slot_weapon' },
    { name: 'Thicket Bow', minLv: 8, stat: 'physDmg', base: 28, scale: 3.0, icon: 'slot_weapon' },
    { name: 'Spine Bow', minLv: 12, stat: 'physDmg', base: 36, scale: 3.5, icon: 'slot_weapon' }
  ],
  armor: [
    { name: 'Worn Jerkin', minLv: 1, stat: 'armor', base: 18, scale: 4, icon: 'slot_armor' },
    { name: 'Brigandine Coat', minLv: 5, stat: 'armor', base: 36, scale: 5.5, icon: 'slot_armor' },
    { name: 'Ashen Mantle', minLv: 10, stat: 'armor', base: 56, scale: 6.5, icon: 'slot_armor' }
  ],
  helm: [
    { name: 'Leather Hood', minLv: 1, stat: 'maxHp', base: 18, scale: 3.8, icon: 'slot_helm' },
    { name: 'Iron Tricorne', minLv: 6, stat: 'maxHp', base: 36, scale: 4.5, icon: 'slot_helm' },
    { name: 'Astral Crown', minLv: 12, stat: 'maxHp', base: 58, scale: 5.5, icon: 'slot_helm' }
  ],
  boots: [
    { name: 'Traveler Boots', minLv: 1, stat: 'moveSpeed', base: 10, scale: 1.0, icon: 'slot_boots' },
    { name: 'Gale Greaves', minLv: 6, stat: 'moveSpeed', base: 15, scale: 1.2, icon: 'slot_boots' },
    { name: 'Voidstriders', minLv: 12, stat: 'moveSpeed', base: 22, scale: 1.3, icon: 'slot_boots' }
  ],
  ring: [
    { name: 'Iron Ring', minLv: 1, stat: 'physDmg', base: 3, scale: 0.9, icon: 'slot_ring' },
    { name: 'Topaz Ring', minLv: 5, stat: 'eleResist', base: 10, scale: 1.5, icon: 'slot_ring' },
    { name: 'Opal Ring', minLv: 11, stat: 'lightDmg', base: 10, scale: 1.8, icon: 'slot_ring' }
  ],
  amulet: [
    { name: 'Amber Amulet', minLv: 1, stat: 'maxHp', base: 14, scale: 2.8, icon: 'slot_amulet' },
    { name: 'Jade Talisman', minLv: 6, stat: 'attackSpeed', base: 7, scale: 0.8, icon: 'slot_amulet' },
    { name: 'Shaper Locket', minLv: 12, stat: 'critChance', base: 6, scale: 0.7, icon: 'slot_amulet' }
  ]
};

interface AffixDef {
  stat: StatKey;
  min: number;
  max: number;
  scalePerLv: number;
  prefix?: string;
  suffix?: string;
  format: (v: number) => string;
}

const AFFIX_POOL: AffixDef[] = [
  { stat: 'maxHp', min: 14, max: 28, scalePerLv: 3.5, prefix: 'Hale', format: (v) => `+${v} to Maximum Life` },
  { stat: 'maxMana', min: 10, max: 22, scalePerLv: 2.2, prefix: 'Azure', format: (v) => `+${v} to Maximum Mana` },
  { stat: 'physDmg', min: 3, max: 7, scalePerLv: 1.1, prefix: 'Serrated', format: (v) => `+${v} Physical Damage` },
  { stat: 'fireDmg', min: 4, max: 9, scalePerLv: 1.4, prefix: 'Flaring', format: (v) => `+${v} Fire Damage` },
  { stat: 'coldDmg', min: 4, max: 9, scalePerLv: 1.4, prefix: 'Rimed', format: (v) => `+${v} Cold Damage` },
  { stat: 'lightDmg', min: 4, max: 10, scalePerLv: 1.5, prefix: 'Crackling', format: (v) => `+${v} Lightning Damage` },
  { stat: 'attackSpeed', min: 5, max: 11, scalePerLv: 0.7, suffix: 'of Quickness', format: (v) => `+${v}% Attack Speed` },
  { stat: 'critChance', min: 4, max: 8, scalePerLv: 0.6, suffix: 'of Precision', format: (v) => `+${v}% Critical Strike Chance` },
  { stat: 'moveSpeed', min: 6, max: 12, scalePerLv: 0.6, suffix: 'of the Gale', format: (v) => `+${v}% Movement Speed` },
  { stat: 'armor', min: 10, max: 24, scalePerLv: 2.5, prefix: 'Sturdy', format: (v) => `+${v} to Armour` },
  { stat: 'eleResist', min: 6, max: 14, scalePerLv: 1.2, suffix: 'of Warding', format: (v) => `+${v}% Elemental Resistance` },
  { stat: 'lifeOnKill', min: 3, max: 8, scalePerLv: 0.9, suffix: 'of Siphoning', format: (v) => `+${v} Life gained on Kill` },
  { stat: 'itemRarity', min: 10, max: 22, scalePerLv: 1.2, suffix: 'of Fortune', format: (v) => `+${v}% Item Rarity` },
  { stat: 'manaRegen', min: 2, max: 5, scalePerLv: 0.5, suffix: 'of Flow', format: (v) => `+${v} Mana Regen / sec` }
];

const RARE_NAME_1 = ['Gloom', 'Bramble', 'Storm', 'Cinder', 'Frost', 'Void', 'Wraith', 'Iron', 'Solar', 'Dusk', 'Rune', 'Grim'];
const RARE_NAME_2 = ['Song', 'Crest', 'Talon', 'Fang', 'Veil', 'Ward', 'Bane', 'Grasp', 'Shroud', 'Stride', 'Spire', 'Oath'];

export interface UniqueTemplate {
  name: string;
  baseName: string;
  slot: EquipSlot;
  minLv: number;
  iconKey: string;
  implicit: ItemAffix;
  affixes: ItemAffix[];
  flavor: string;
}

export const UNIQUE_ITEMS: UniqueTemplate[] = [
  {
    name: 'Quill Rain',
    baseName: 'Short Bow',
    slot: 'weapon',
    minLv: 1,
    iconKey: 'slot_weapon',
    implicit: { stat: 'physDmg', value: 18, label: '+18 Physical Damage' },
    affixes: [
      { stat: 'attackSpeed', value: 38, label: '+38% Attack Speed' },
      { stat: 'extraProj', value: 1, label: '+1 Extra Projectile' },
      { stat: 'moveSpeed', value: 10, label: '+10% Movement Speed' }
    ],
    flavor: 'A storm of splinters falls before the bowstring stills.'
  },
  {
    name: 'Goldrim',
    baseName: 'Leather Cap',
    slot: 'helm',
    minLv: 1,
    iconKey: 'slot_helm',
    implicit: { stat: 'maxHp', value: 36, label: '+36 to Maximum Life' },
    affixes: [
      { stat: 'eleResist', value: 35, label: '+35% Elemental Resistance' },
      { stat: 'itemRarity', value: 30, label: '+30% Item Rarity' },
      { stat: 'manaRegen', value: 4, label: '+4 Mana Regen / sec' }
    ],
    flavor: 'He who walks unafraid beneath lightning fears no king.'
  },
  {
    name: "Brambleheart's Crest",
    baseName: 'Warden Plate',
    slot: 'armor',
    minLv: 3,
    iconKey: 'slot_armor',
    implicit: { stat: 'armor', value: 65, label: '+65 to Armour' },
    affixes: [
      { stat: 'maxHp', value: 75, label: '+75 to Maximum Life' },
      { stat: 'lifeRegen', value: 8, label: '+8 Life Regen / sec' },
      { stat: 'lifeOnKill', value: 10, label: '+10 Life gained on Kill' }
    ],
    flavor: 'The forest remembers every blade swung beneath its boughs.'
  },
  {
    name: 'Stormcloud',
    baseName: 'Long Bow',
    slot: 'weapon',
    minLv: 5,
    iconKey: 'slot_weapon',
    implicit: { stat: 'lightDmg', value: 28, label: '+28 Lightning Damage' },
    affixes: [
      { stat: 'attackSpeed', value: 26, label: '+26% Attack Speed' },
      { stat: 'critChance', value: 14, label: '+14% Critical Strike Chance' },
      { stat: 'maxMana', value: 35, label: '+35 to Maximum Mana' }
    ],
    flavor: 'Each draw wakes the sleeping thunder over the river.'
  },
  {
    name: 'Ashen Stride',
    baseName: 'Basalt Boots',
    slot: 'boots',
    minLv: 6,
    iconKey: 'slot_boots',
    implicit: { stat: 'moveSpeed', value: 28, label: '+28% Movement Speed' },
    affixes: [
      { stat: 'fireDmg', value: 18, label: '+18 Fire Damage' },
      { stat: 'eleResist', value: 22, label: '+22% Elemental Resistance' },
      { stat: 'cooldownRed', value: 12, label: '+12% Cooldown Recovery' }
    ],
    flavor: 'Footsteps stamped into cooled magma still glow at dusk.'
  },
  {
    name: 'Frostbite Mantle',
    baseName: 'Glacial Coat',
    slot: 'armor',
    minLv: 9,
    iconKey: 'slot_armor',
    implicit: { stat: 'armor', value: 85, label: '+85 to Armour' },
    affixes: [
      { stat: 'coldDmg', value: 26, label: '+26 Cold Damage' },
      { stat: 'maxMana', value: 55, label: '+55 to Maximum Mana' },
      { stat: 'eleResist', value: 32, label: '+32% Elemental Resistance' }
    ],
    flavor: 'Winter does not kill the careless; it preserves them.'
  },
  {
    name: 'Voidspark Band',
    baseName: 'Opal Ring',
    slot: 'ring',
    minLv: 10,
    iconKey: 'slot_ring',
    implicit: { stat: 'lightDmg', value: 18, label: '+18 Lightning Damage' },
    affixes: [
      { stat: 'critChance', value: 12, label: '+12% Critical Strike Chance' },
      { stat: 'vaalChargeRate', value: 35, label: '+35% Vaal Soul Charge Rate' },
      { stat: 'lifeLeech', value: 3, label: '+3% Life Leech' }
    ],
    flavor: 'A sliver of the Shaper’s sky caught in silver.'
  },
  {
    name: 'Heart of the Atlas',
    baseName: 'Astral Amulet',
    slot: 'amulet',
    minLv: 12,
    iconKey: 'slot_amulet',
    implicit: { stat: 'maxHp', value: 65, label: '+65 to Maximum Life' },
    affixes: [
      { stat: 'physDmg', value: 18, label: '+18 Physical Damage' },
      { stat: 'extraProj', value: 1, label: '+1 Extra Projectile' },
      { stat: 'itemRarity', value: 45, label: '+45% Item Rarity' },
      { stat: 'eleResist', value: 25, label: '+25% Elemental Resistance' }
    ],
    flavor: 'Fifteen territories beat as one pulse within its crystal.'
  }
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function formatImplicit(stat: StatKey, val: number): string {
  switch (stat) {
    case 'physDmg': return `+${val} Physical Damage`;
    case 'armor': return `+${val} to Armour`;
    case 'maxHp': return `+${val} to Maximum Life`;
    case 'moveSpeed': return `+${val}% Movement Speed`;
    case 'eleResist': return `+${val}% Elemental Resistance`;
    case 'lightDmg': return `+${val} Lightning Damage`;
    case 'attackSpeed': return `+${val}% Attack Speed`;
    case 'critChance': return `+${val}% Critical Strike Chance`;
    default: return `+${val} ${stat}`;
  }
}

export function rollAffixes(level: number, count: number): { affixes: ItemAffix[]; prefix?: string; suffix?: string } {
  const pool = [...AFFIX_POOL];
  const affixes: ItemAffix[] = [];
  let prefix: string | undefined;
  let suffix: string | undefined;

  for (let i = 0; i < count && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const def = pool.splice(idx, 1)[0];
    const value = Math.round(randInt(def.min, def.max) + (level - 1) * def.scalePerLv);
    affixes.push({ stat: def.stat, value, label: def.format(value) });
    if (!prefix && def.prefix) prefix = def.prefix;
    if (!suffix && def.suffix) suffix = def.suffix;
  }
  return { affixes, prefix, suffix };
}

export function generateItem(level: number, forcedRarity?: ItemRarity, forcedSlot?: EquipSlot): EquipmentItem {
  const rRoll = Math.random();
  let rarity: ItemRarity = forcedRarity ?? 'normal';
  if (!forcedRarity) {
    if (rRoll < 0.045) rarity = 'unique';
    else if (rRoll < 0.24) rarity = 'rare';
    else if (rRoll < 0.62) rarity = 'magic';
    else rarity = 'normal';
  }

  if (rarity === 'unique') {
    const candidates = UNIQUE_ITEMS.filter((u) => u.minLv <= Math.max(1, level + 2));
    const u = candidates[Math.floor(Math.random() * candidates.length)] ?? UNIQUE_ITEMS[0];
    return {
      id: makeItemId('uniq'),
      name: u.name,
      baseName: u.baseName,
      slot: u.slot,
      rarity: 'unique',
      level: Math.max(level, u.minLv),
      iconKey: u.iconKey,
      implicit: { ...u.implicit },
      affixes: u.affixes.map((a) => ({ ...a })),
      flavor: u.flavor
    };
  }

  const slots: EquipSlot[] = ['weapon', 'armor', 'helm', 'boots', 'ring', 'amulet'];
  const slot = forcedSlot ?? slots[Math.floor(Math.random() * slots.length)];
  const baseChoices = BASES[slot].filter((b) => b.minLv <= Math.max(1, level + 1));
  const baseDef = baseChoices[baseChoices.length - 1] ?? BASES[slot][0];
  const implicitVal = Math.round(baseDef.base + (level - 1) * baseDef.scale);
  const implicit: ItemAffix = {
    stat: baseDef.stat,
    value: implicitVal,
    label: formatImplicit(baseDef.stat, implicitVal)
  };

  if (rarity === 'normal') {
    return {
      id: makeItemId(),
      name: baseDef.name,
      baseName: baseDef.name,
      slot,
      rarity,
      level,
      iconKey: baseDef.icon,
      implicit,
      affixes: []
    };
  }

  const count = rarity === 'magic' ? randInt(1, 2) : randInt(3, 4);
  const rolled = rollAffixes(level, count);
  let name = baseDef.name;
  if (rarity === 'magic') {
    name = `${rolled.prefix ? rolled.prefix + ' ' : ''}${baseDef.name}${rolled.suffix ? ' ' + rolled.suffix : ''}`;
  } else {
    const n1 = RARE_NAME_1[Math.floor(Math.random() * RARE_NAME_1.length)];
    const n2 = RARE_NAME_2[Math.floor(Math.random() * RARE_NAME_2.length)];
    name = `${n1} ${n2}`;
  }

  return {
    id: makeItemId(),
    name,
    baseName: baseDef.name,
    slot,
    rarity,
    level,
    iconKey: baseDef.icon,
    implicit,
    affixes: rolled.affixes
  };
}

export function applyCurrencyToItem(item: EquipmentItem, currency: CurrencyType): { ok: boolean; msg: string } {
  if (item.rarity === 'unique') {
    return { ok: false, msg: 'Unique items cannot be modified by orbs.' };
  }
  if (currency === 'transmutation') {
    if (item.rarity !== 'normal') return { ok: false, msg: 'Requires a Normal (white) item.' };
    const rolled = rollAffixes(item.level, randInt(1, 2));
    item.rarity = 'magic';
    item.affixes = rolled.affixes;
    item.name = `${rolled.prefix ? rolled.prefix + ' ' : ''}${item.baseName}${rolled.suffix ? ' ' + rolled.suffix : ''}`;
    return { ok: true, msg: `Transmuted into ${item.name}!` };
  }
  if (currency === 'alchemy') {
    if (item.rarity !== 'normal') return { ok: false, msg: 'Requires a Normal (white) item.' };
    const rolled = rollAffixes(item.level, randInt(3, 4));
    item.rarity = 'rare';
    item.affixes = rolled.affixes;
    const n1 = RARE_NAME_1[Math.floor(Math.random() * RARE_NAME_1.length)];
    const n2 = RARE_NAME_2[Math.floor(Math.random() * RARE_NAME_2.length)];
    item.name = `${n1} ${n2}`;
    return { ok: true, msg: `Alchemized into ${item.name}!` };
  }
  if (currency === 'chaos') {
    if (item.rarity !== 'rare') return { ok: false, msg: 'Requires a Rare (gold) item.' };
    const rolled = rollAffixes(item.level, randInt(3, 4));
    item.affixes = rolled.affixes;
    const n1 = RARE_NAME_1[Math.floor(Math.random() * RARE_NAME_1.length)];
    const n2 = RARE_NAME_2[Math.floor(Math.random() * RARE_NAME_2.length)];
    item.name = `${n1} ${n2}`;
    return { ok: true, msg: `Chaos reforged into ${item.name}!` };
  }
  if (currency === 'void_shard') {
    return { ok: false, msg: 'Void Shards open Void Breach Portals in the Atlas [M] (100 required).' };
  }
  return { ok: false, msg: 'Invalid orb.' };
}

export function rollChestBossUltraRare(level: number): EquipmentItem {
  const lv = Math.max(1, Math.round(level));
  const isWeapon = Math.random() < 0.5;
  if (isWeapon) {
    if (Math.random() < 0.5) {
      const phys = 48 + lv * 7;
      const fire = 26 + lv * 4;
      const light = 26 + lv * 4;
      return {
        id: makeItemId('mimic_wep'),
        name: 'Avarice, Fang of the Mimic King',
        baseName: 'Mythic Imperial Bow',
        slot: 'weapon',
        rarity: 'unique',
        level: lv,
        iconKey: 'slot_weapon',
        implicit: { stat: 'physDmg', value: phys, label: `+${phys} Physical Damage` },
        affixes: [
          { stat: 'fireDmg', value: fire, label: `+${fire} Fire Damage` },
          { stat: 'lightDmg', value: light, label: `+${light} Lightning Damage` },
          { stat: 'attackSpeed', value: 45, label: '+45% Attack Speed' },
          { stat: 'critChance', value: 22, label: '+22% Critical Strike Chance' },
          { stat: 'extraProj', value: 2, label: '+2 Extra Projectiles' },
          { stat: 'lifeLeech', value: 8, label: '+8% Life Leech' }
        ],
        flavor: 'Forged from gilded fangs that devoured a hundred kings.'
      };
    }
    const phys = 44 + lv * 6;
    const cold = 30 + lv * 4;
    const light = 30 + lv * 4;
    return {
      id: makeItemId('mimic_wep'),
      name: 'Sovereign’s Eclipse',
      baseName: 'Mythic Astral Longbow',
      slot: 'weapon',
      rarity: 'unique',
      level: lv,
      iconKey: 'slot_weapon',
      implicit: { stat: 'physDmg', value: phys, label: `+${phys} Physical Damage` },
      affixes: [
        { stat: 'coldDmg', value: cold, label: `+${cold} Cold Damage` },
        { stat: 'lightDmg', value: light, label: `+${light} Lightning Damage` },
        { stat: 'attackSpeed', value: 40, label: '+40% Attack Speed' },
        { stat: 'critChance', value: 25, label: '+25% Critical Strike Chance' },
        { stat: 'extraProj', value: 2, label: '+2 Extra Projectiles' },
        { stat: 'moveSpeed', value: 22, label: '+22% Movement Speed' },
        { stat: 'itemRarity', value: 40, label: '+40% Item Rarity' }
      ],
      flavor: 'Its bowstring hums with the stolen hush of an eclipsed vault.'
    };
  }
  if (Math.random() < 0.5) {
    const armor = 140 + lv * 14;
    const hp = 220 + lv * 18;
    const regen = 22 + Math.round(lv * 0.8);
    return {
      id: makeItemId('mimic_arm'),
      name: 'Gilded Carapace of the Devourer',
      baseName: 'Mythic Sovereign Plate',
      slot: 'armor',
      rarity: 'unique',
      level: lv,
      iconKey: 'slot_armor',
      implicit: { stat: 'armor', value: armor, label: `+${armor} to Armour` },
      affixes: [
        { stat: 'maxHp', value: hp, label: `+${hp} to Maximum Life` },
        { stat: 'eleResist', value: 45, label: '+45% Elemental Resistance' },
        { stat: 'lifeRegen', value: regen, label: `+${regen} Life Regen / sec` },
        { stat: 'lifeLeech', value: 8, label: '+8% Life Leech' },
        { stat: 'moveSpeed', value: 20, label: '+20% Movement Speed' }
      ],
      flavor: 'Iron bands wrapped in dragon-gold refuse to let their wearer fall.'
    };
  }
  const armor = 130 + lv * 13;
  const hp = 200 + lv * 16;
  const lok = 24 + lv * 2;
  return {
    id: makeItemId('mimic_arm'),
    name: 'Aegis of the Endless Vault',
    baseName: 'Mythic Eternal Regalia',
    slot: 'armor',
    rarity: 'unique',
    level: lv,
    iconKey: 'slot_armor',
    implicit: { stat: 'armor', value: armor, label: `+${armor} to Armour` },
    affixes: [
      { stat: 'maxHp', value: hp, label: `+${hp} to Maximum Life` },
      { stat: 'eleResist', value: 48, label: '+48% Elemental Resistance' },
      { stat: 'attackSpeed', value: 24, label: '+24% Attack Speed' },
      { stat: 'critChance', value: 18, label: '+18% Critical Strike Chance' },
      { stat: 'itemRarity', value: 65, label: '+65% Item Rarity' },
      { stat: 'lifeOnKill', value: lok, label: `+${lok} Life gained on Kill` }
    ],
    flavor: 'Every fallen foe feeds another hoard into its bottomless lining.'
  };
}

export function createStarterGear(): Partial<Record<EquipSlot, EquipmentItem>> {
  return {
    weapon: {
      id: makeItemId('start'),
      name: 'Traveler’s Recurve',
      baseName: 'Crude Bow',
      slot: 'weapon',
      rarity: 'magic',
      level: 1,
      iconKey: 'slot_weapon',
      implicit: { stat: 'physDmg', value: 16, label: '+16 Physical Damage' },
      affixes: [{ stat: 'attackSpeed', value: 10, label: '+10% Attack Speed' }]
    },
    armor: {
      id: makeItemId('start'),
      name: 'Worn Cloak',
      baseName: 'Worn Jerkin',
      slot: 'armor',
      rarity: 'normal',
      level: 1,
      iconKey: 'slot_armor',
      implicit: { stat: 'armor', value: 18, label: '+18 to Armour' },
      affixes: []
    },
    boots: {
      id: makeItemId('start'),
      name: 'Swift Trail Boots',
      baseName: 'Traveler Boots',
      slot: 'boots',
      rarity: 'normal',
      level: 1,
      iconKey: 'slot_boots',
      implicit: { stat: 'moveSpeed', value: 10, label: '+10% Movement Speed' },
      affixes: []
    }
  };
}
