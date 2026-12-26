import { SummonSkillDef, SummonSkillId } from './types';

export const SUMMON_SKILLS: Record<SummonSkillId, SummonSkillDef> = {
  // ==================== Original 8 Summon Races ====================
  necrosouls: {
    id: 'necrosouls', name: 'Necrosouls', race: 'Vampire Bloodkin', style: 'Crimson Gothic',
    color: '#e63956', accentColor: '#ff96a8', baseHp: 140, baseDmg: 18, baseCount: 2, speed: 96,
    attackRange: 20, attackCooldown: 0.72, manaCost: 22, cooldown: 12, ranged: false,
    traitLabel: '25% Lifesteal',
    description: 'Summons swift Vampire thralls that engage nearby threats autonomously. Each strike heals them for 25% of damage dealt.'
  },
  solar_seraphim: {
    id: 'solar_seraphim', name: 'Solar Seraphim', race: 'Celestial Angel', style: 'Radiant Gold',
    color: '#f5c451', accentColor: '#fff2b8', baseHp: 125, baseDmg: 20, baseCount: 2, speed: 78,
    attackRange: 130, attackCooldown: 1.05, manaCost: 26, cooldown: 14, ranged: true,
    traitLabel: '+4% HP/s Heal Aura',
    description: 'Summons radiant Angels that fire bolts of solar light and project a restorative aura healing you and nearby allies.'
  },
  ironforge_automata: {
    id: 'ironforge_automata', name: 'Ironforge Automata', race: 'Clockwork Construct', style: 'Brass & Cyan Cyber',
    color: '#5ec9e6', accentColor: '#e0b05e', baseHp: 260, baseDmg: 22, baseCount: 2, speed: 68,
    attackRange: 24, attackCooldown: 1.25, manaCost: 28, cooldown: 16, ranged: false,
    traitLabel: 'AoE Slam • 35% DR',
    description: 'Summons heavily armored mechanical constructs with 35% damage reduction that cleave enemies with shockwave slams.'
  },
  sylvan_dryads: {
    id: 'sylvan_dryads', name: 'Sylvan Dryads', race: 'Fae Nature Spirit', style: 'Emerald Woodland',
    color: '#4de083', accentColor: '#c2ffd6', baseHp: 115, baseDmg: 17, baseCount: 2, speed: 82,
    attackRange: 125, attackCooldown: 0.9, manaCost: 22, cooldown: 12, ranged: true,
    traitLabel: 'Poison & Slow -25%',
    description: 'Summons agile Fae spirits firing venomous thorn darts that slow enemies by 25% and inflict lethal poison over time.'
  },
  frostbound_valkyries: {
    id: 'frostbound_valkyries', name: 'Frostbound Valkyries', race: 'Norse Ice-Kin', style: 'Glacial Sapphire',
    color: '#6ec5ff', accentColor: '#e3f5ff', baseHp: 175, baseDmg: 21, baseCount: 2, speed: 88,
    attackRange: 24, attackCooldown: 0.92, manaCost: 24, cooldown: 14, ranged: false,
    traitLabel: 'Frost Nova Cleave',
    description: 'Summons shield-maidens of winter whose spear cleaves chill enemies and erupt in mini glacial novas.'
  },
  pyre_drakelings: {
    id: 'pyre_drakelings', name: 'Pyre Drakelings', race: 'Dragonkin', style: 'Volcanic Ember',
    color: '#ff7338', accentColor: '#ffd485', baseHp: 135, baseDmg: 24, baseCount: 2, speed: 92,
    attackRange: 120, attackCooldown: 1.15, manaCost: 26, cooldown: 14, ranged: true,
    traitLabel: 'Explosive Ignite',
    description: 'Summons hovering flame drakes spitting explosive fireballs that splash around targets and ignite foes.'
  },
  void_stalkers: {
    id: 'void_stalkers', name: 'Void Stalkers', race: 'Abyssal Eldritch', style: 'Cosmic Violet',
    color: '#b86bff', accentColor: '#f0b8ff', baseHp: 130, baseDmg: 25, baseCount: 2, speed: 108,
    attackRange: 22, attackCooldown: 0.78, manaCost: 25, cooldown: 13, ranged: false,
    traitLabel: 'Blink • +35% Crit',
    description: 'Summons eldritch assassins that phase-blink behind targets and deliver devastating critical strikes.'
  },
  storm_djinn: {
    id: 'storm_djinn', name: 'Storm Djinn', race: 'Tempest Elemental', style: 'Electric Azure',
    color: '#4de8ff', accentColor: '#d9fbff', baseHp: 120, baseDmg: 19, baseCount: 2, speed: 86,
    attackRange: 135, attackCooldown: 1.0, manaCost: 25, cooldown: 13, ranged: true,
    traitLabel: '3-Chain Lightning',
    description: 'Summons crackling storm spirits that hurl chain lightning jumping to up to 3 nearby enemies and applying Shock.'
  },

  // ==================== 10 New Summon Races (18 Total!) ====================
  blood_knights: {
    id: 'blood_knights', name: 'Blood Knights', race: 'Crimson Paladin', style: 'Dark Scarlet',
    color: '#dc2626', accentColor: '#fca5a5', baseHp: 240, baseDmg: 23, baseCount: 2, speed: 78,
    attackRange: 26, attackCooldown: 1.0, manaCost: 26, cooldown: 14, ranged: false,
    traitLabel: '20% Leech • Cleave',
    description: 'Summons armored vampiric knights whose broadsword cleaves hit surrounding foes and drain 20% life.'
  },
  shadow_reapers: {
    id: 'shadow_reapers', name: 'Shadow Reapers', race: 'Wraith Assassin', style: 'Obsidian Violet',
    color: '#7e22ce', accentColor: '#e9d5ff', baseHp: 120, baseDmg: 28, baseCount: 2, speed: 112,
    attackRange: 24, attackCooldown: 0.8, manaCost: 26, cooldown: 13, ranged: false,
    traitLabel: 'Blink • Execute Crit',
    description: 'Summons spectral scythe-bearers that blink behind foes and deal +45% lethal execute strikes below 50% HP.'
  },
  crystal_golems: {
    id: 'crystal_golems', name: 'Crystal Golems', race: 'Prismatic Construct', style: 'Diamond Aqua',
    color: '#22d3ee', accentColor: '#ecfeff', baseHp: 310, baseDmg: 20, baseCount: 1, speed: 62,
    attackRange: 26, attackCooldown: 1.35, manaCost: 28, cooldown: 16, ranged: false,
    traitLabel: '45% DR • Prism Slam',
    description: 'Summons colossal gemstone guardians with 45% damage reduction and wide shimmering shockwave slams.'
  },
  plague_alchemists: {
    id: 'plague_alchemists', name: 'Plague Alchemists', race: 'Blight Scholar', style: 'Acid Emerald',
    color: '#84cc16', accentColor: '#ecfccb', baseHp: 110, baseDmg: 19, baseCount: 2, speed: 80,
    attackRange: 130, attackCooldown: 1.05, manaCost: 24, cooldown: 13, ranged: true,
    traitLabel: 'Acid Splash Poison',
    description: 'Summons hooded chemists tossing volatile acid flasks that splash and inflict potent stacking poison.'
  },
  bone_archers: {
    id: 'bone_archers', name: 'Bone Archers', race: 'Skeletal Legion', style: 'Ivory & Teal',
    color: '#cbd5e1', accentColor: '#5eead4', baseHp: 95, baseDmg: 16, baseCount: 3, speed: 84,
    attackRange: 145, attackCooldown: 0.65, manaCost: 20, cooldown: 11, ranged: true,
    traitLabel: 'Rapid Volley • +1 Unit',
    description: 'Raises a trio of swift skeletal marksmen unleashing rapid spectral arrows from afar.'
  },
  astral_phoenix: {
    id: 'astral_phoenix', name: 'Astral Phoenix', race: 'Starfire Beast', style: 'Solar Magenta',
    color: '#f43f5e', accentColor: '#fde047', baseHp: 155, baseDmg: 27, baseCount: 1, speed: 102,
    attackRange: 128, attackCooldown: 1.1, manaCost: 28, cooldown: 15, ranged: true,
    traitLabel: 'Explosive Starfire',
    description: 'Calls forth a blazing cosmic phoenix launching wide-splash incendiary flares that ignite packs.'
  },
  runic_sentinels: {
    id: 'runic_sentinels', name: 'Runic Sentinels', race: 'Arcane Turret', style: 'Sapphire Gold',
    color: '#3b82f6', accentColor: '#fde68a', baseHp: 185, baseDmg: 18, baseCount: 2, speed: 56,
    attackRange: 145, attackCooldown: 0.72, manaCost: 24, cooldown: 13, ranged: true,
    traitLabel: 'Rapid Bolts • +Mana Aura',
    description: 'Conjures floating obelisk constructs firing rapid arcane bolts and regenerating your Mana.'
  },
  abyss_hounds: {
    id: 'abyss_hounds', name: 'Abyss Hounds', race: 'Void Beast', style: 'Indigo Spark',
    color: '#6366f1', accentColor: '#a5b4fc', baseHp: 125, baseDmg: 20, baseCount: 3, speed: 116,
    attackRange: 20, attackCooldown: 0.62, manaCost: 22, cooldown: 11, ranged: false,
    traitLabel: 'Pack Hunt • Shock',
    description: 'Unleashes a frenzied pack of 3 shadow hounds that overwhelm enemies with shocking bites.'
  },
  verdant_treants: {
    id: 'verdant_treants', name: 'Verdant Treants', race: 'Ancient Grove', style: 'Moss & Amber',
    color: '#16a34a', accentColor: '#fde68a', baseHp: 285, baseDmg: 21, baseCount: 2, speed: 64,
    attackRange: 26, attackCooldown: 1.3, manaCost: 26, cooldown: 15, ranged: false,
    traitLabel: 'Root Chill Slam',
    description: 'Awakens towering living trees whose root slams chill, slow, and cleave nearby threats.'
  },
  thunder_titans: {
    id: 'thunder_titans', name: 'Thunder Titans', race: 'Storm Giant', style: 'Electric Platinum',
    color: '#0ea5e9', accentColor: '#f8fafc', baseHp: 220, baseDmg: 26, baseCount: 1, speed: 78,
    attackRange: 138, attackCooldown: 1.15, manaCost: 30, cooldown: 16, ranged: true,
    traitLabel: '4-Chain Storm Bolt',
    description: 'Summons a towering avatar of thunder hurling 4-jump chain lightning bolts that shock foes.'
  }
};

export const SUMMON_ORDER: SummonSkillId[] = [
  'necrosouls',
  'solar_seraphim',
  'ironforge_automata',
  'sylvan_dryads',
  'frostbound_valkyries',
  'pyre_drakelings',
  'void_stalkers',
  'storm_djinn',
  'blood_knights',
  'shadow_reapers',
  'crystal_golems',
  'plague_alchemists',
  'bone_archers',
  'astral_phoenix',
  'runic_sentinels',
  'abyss_hounds',
  'verdant_treants',
  'thunder_titans'
];

export function getSummonStats(
  id: SummonSkillId,
  level: number,
  playerLevel = 1,
  mapLevel = 1,
  playerBonusDmg = 0
) {
  const def = SUMMON_SKILLS[id];
  const lv = Math.max(1, level);
  const progLv = Math.max(1, playerLevel, Math.round(mapLevel * 0.75));
  const hpProg = 1 + (progLv - 1) * 0.22 + Math.pow(Math.max(0, progLv - 10), 1.25) * 0.08;
  const dmgProg = 1 + (progLv - 1) * 0.16 + Math.pow(Math.max(0, progLv - 10), 1.18) * 0.05;
  const maxHp = Math.round(def.baseHp * (1 + (lv - 1) * 0.28) * hpProg);
  const damage = Math.round((def.baseDmg * (1 + (lv - 1) * 0.25) + playerBonusDmg * 0.22) * dmgProg);
  const count = def.baseCount + (lv >= 5 ? lv - 4 : 0);
  const speed = Math.round(def.speed * (1 + Math.min(0.3, (lv - 1) * 0.04)));
  const attackCooldown = +(def.attackCooldown * Math.max(0.65, 1 - (lv - 1) * 0.035)).toFixed(2);
  return { maxHp, damage, count, level: lv, speed, attackCooldown };
}
