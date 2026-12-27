import { SummonSkillDef, SummonSkillId } from './types';

export const SUMMON_DECAY_SEC = 24;
export const SUMMON_POST_CD_SEC = 68;

export const SUMMON_SKILLS: Record<SummonSkillId, SummonSkillDef> = {
  // ==================== Original 8 Summon Races ====================
  necrosouls: {
    id: 'necrosouls', name: 'Necrosouls', race: 'Vampire Bloodkin', style: 'Crimson Gothic',
    color: '#e63956', accentColor: '#ff96a8', baseHp: 140, baseDmg: 18, baseCount: 2, speed: 96,
    attackRange: 20, attackCooldown: 0.72, manaCost: 22, cooldown: 68, ranged: false,
    traitLabel: '25% Lifesteal • 30s',
    description: 'Summons swift Vampire thralls that engage nearby threats autonomously (25% lifesteal). Decays after 30s • 45s CD after decay or death.'
  },
  solar_seraphim: {
    id: 'solar_seraphim', name: 'Solar Seraphim', race: 'Celestial Angel', style: 'Radiant Gold',
    color: '#f5c451', accentColor: '#fff2b8', baseHp: 125, baseDmg: 20, baseCount: 2, speed: 78,
    attackRange: 130, attackCooldown: 1.05, manaCost: 26, cooldown: 68, ranged: true,
    traitLabel: '+4% HP/s Aura • 30s',
    description: 'Summons radiant Angels that fire bolts of solar light and heal you & nearby allies. Decays after 30s • 45s CD after decay or death.'
  },
  ironforge_automata: {
    id: 'ironforge_automata', name: 'Ironforge Automata', race: 'Clockwork Construct', style: 'Brass & Cyan Cyber',
    color: '#5ec9e6', accentColor: '#e0b05e', baseHp: 260, baseDmg: 22, baseCount: 2, speed: 68,
    attackRange: 24, attackCooldown: 1.25, manaCost: 28, cooldown: 68, ranged: false,
    traitLabel: 'AoE Slam • 35% DR • 30s',
    description: 'Summons armored mechanical constructs with 35% damage reduction and shockwave slams. Decays after 30s • 45s CD after decay or death.'
  },
  sylvan_dryads: {
    id: 'sylvan_dryads', name: 'Sylvan Dryads', race: 'Fae Nature Spirit', style: 'Emerald Woodland',
    color: '#4de083', accentColor: '#c2ffd6', baseHp: 115, baseDmg: 17, baseCount: 2, speed: 82,
    attackRange: 125, attackCooldown: 0.9, manaCost: 22, cooldown: 68, ranged: true,
    traitLabel: 'Poison & Slow • 30s',
    description: 'Summons Fae spirits firing venomous thorn darts that slow and poison foes. Decays after 30s • 45s CD after decay or death.'
  },
  frostbound_valkyries: {
    id: 'frostbound_valkyries', name: 'Frostbound Valkyries', race: 'Norse Ice-Kin', style: 'Glacial Sapphire',
    color: '#6ec5ff', accentColor: '#e3f5ff', baseHp: 175, baseDmg: 21, baseCount: 2, speed: 88,
    attackRange: 24, attackCooldown: 0.92, manaCost: 24, cooldown: 68, ranged: false,
    traitLabel: 'Frost Cleave • 30s',
    description: 'Summons shield-maidens of winter whose spear cleaves chill enemies in glacial novas. Decays after 30s • 45s CD after decay or death.'
  },
  pyre_drakelings: {
    id: 'pyre_drakelings', name: 'Pyre Drakelings', race: 'Dragonkin', style: 'Volcanic Ember',
    color: '#ff7338', accentColor: '#ffd485', baseHp: 135, baseDmg: 24, baseCount: 2, speed: 92,
    attackRange: 120, attackCooldown: 1.15, manaCost: 26, cooldown: 68, ranged: true,
    traitLabel: 'Explosive Ignite • 30s',
    description: 'Summons hovering flame drakes spitting explosive fireballs that ignite foes. Decays after 30s • 45s CD after decay or death.'
  },
  void_stalkers: {
    id: 'void_stalkers', name: 'Void Stalkers', race: 'Abyssal Eldritch', style: 'Cosmic Violet',
    color: '#b86bff', accentColor: '#f0b8ff', baseHp: 130, baseDmg: 25, baseCount: 2, speed: 108,
    attackRange: 22, attackCooldown: 0.78, manaCost: 25, cooldown: 68, ranged: false,
    traitLabel: 'Blink • +35% Crit • 30s',
    description: 'Summons eldritch assassins that blink behind targets for critical strikes. Decays after 30s • 45s CD after decay or death.'
  },
  storm_djinn: {
    id: 'storm_djinn', name: 'Storm Djinn', race: 'Tempest Elemental', style: 'Electric Azure',
    color: '#4de8ff', accentColor: '#d9fbff', baseHp: 120, baseDmg: 19, baseCount: 2, speed: 86,
    attackRange: 135, attackCooldown: 1.0, manaCost: 25, cooldown: 68, ranged: true,
    traitLabel: '3-Chain Shock • 30s',
    description: 'Summons storm spirits hurling 3-jump chain lightning that applies Shock. Decays after 30s • 45s CD after decay or death.'
  },

  // ==================== 10 New Summon Races (18 Total!) ====================
  blood_knights: {
    id: 'blood_knights', name: 'Blood Knights', race: 'Crimson Paladin', style: 'Dark Scarlet',
    color: '#dc2626', accentColor: '#fca5a5', baseHp: 240, baseDmg: 23, baseCount: 2, speed: 78,
    attackRange: 26, attackCooldown: 1.0, manaCost: 26, cooldown: 68, ranged: false,
    traitLabel: '20% Leech • Cleave • 30s',
    description: 'Summons vampiric knights whose broadsword cleaves drain 20% life. Decays after 30s • 45s CD after decay or death.'
  },
  shadow_reapers: {
    id: 'shadow_reapers', name: 'Shadow Reapers', race: 'Wraith Assassin', style: 'Obsidian Violet',
    color: '#7e22ce', accentColor: '#e9d5ff', baseHp: 120, baseDmg: 28, baseCount: 2, speed: 112,
    attackRange: 24, attackCooldown: 0.8, manaCost: 26, cooldown: 68, ranged: false,
    traitLabel: 'Blink • Execute • 30s',
    description: 'Summons spectral scythe-bearers dealing +45% execute strikes below 50% HP. Decays after 30s • 45s CD after decay or death.'
  },
  crystal_golems: {
    id: 'crystal_golems', name: 'Crystal Golems', race: 'Prismatic Construct', style: 'Diamond Aqua',
    color: '#22d3ee', accentColor: '#ecfeff', baseHp: 310, baseDmg: 20, baseCount: 1, speed: 62,
    attackRange: 26, attackCooldown: 1.35, manaCost: 28, cooldown: 68, ranged: false,
    traitLabel: '45% DR • Slam • 30s',
    description: 'Summons gemstone guardians with 45% DR and wide shockwave slams. Decays after 30s • 45s CD after decay or death.'
  },
  plague_alchemists: {
    id: 'plague_alchemists', name: 'Plague Alchemists', race: 'Blight Scholar', style: 'Acid Emerald',
    color: '#84cc16', accentColor: '#ecfccb', baseHp: 110, baseDmg: 19, baseCount: 2, speed: 80,
    attackRange: 130, attackCooldown: 1.05, manaCost: 24, cooldown: 68, ranged: true,
    traitLabel: 'Acid Poison • 30s',
    description: 'Summons chemists tossing acid flasks that splash and stack poison. Decays after 30s • 45s CD after decay or death.'
  },
  bone_archers: {
    id: 'bone_archers', name: 'Bone Archers', race: 'Skeletal Legion', style: 'Ivory & Teal',
    color: '#cbd5e1', accentColor: '#5eead4', baseHp: 95, baseDmg: 16, baseCount: 3, speed: 84,
    attackRange: 145, attackCooldown: 0.65, manaCost: 20, cooldown: 68, ranged: true,
    traitLabel: 'Rapid Volley • +1 • 30s',
    description: 'Raises a trio of swift skeletal marksmen firing rapid spectral arrows. Decays after 30s • 45s CD after decay or death.'
  },
  astral_phoenix: {
    id: 'astral_phoenix', name: 'Astral Phoenix', race: 'Starfire Beast', style: 'Solar Magenta',
    color: '#f43f5e', accentColor: '#fde047', baseHp: 155, baseDmg: 27, baseCount: 1, speed: 102,
    attackRange: 128, attackCooldown: 1.1, manaCost: 28, cooldown: 68, ranged: true,
    traitLabel: 'Starfire Splash • 30s',
    description: 'Calls forth a cosmic phoenix launching wide-splash incendiary flares. Decays after 30s • 45s CD after decay or death.'
  },
  runic_sentinels: {
    id: 'runic_sentinels', name: 'Runic Sentinels', race: 'Arcane Turret', style: 'Sapphire Gold',
    color: '#3b82f6', accentColor: '#fde68a', baseHp: 185, baseDmg: 18, baseCount: 2, speed: 56,
    attackRange: 145, attackCooldown: 0.72, manaCost: 24, cooldown: 68, ranged: true,
    traitLabel: '+Mana Aura • 30s',
    description: 'Conjures floating obelisks firing rapid bolts and regenerating your Mana. Decays after 30s • 45s CD after decay or death.'
  },
  abyss_hounds: {
    id: 'abyss_hounds', name: 'Abyss Hounds', race: 'Void Beast', style: 'Indigo Spark',
    color: '#6366f1', accentColor: '#a5b4fc', baseHp: 125, baseDmg: 20, baseCount: 3, speed: 116,
    attackRange: 20, attackCooldown: 0.62, manaCost: 22, cooldown: 68, ranged: false,
    traitLabel: 'Pack • Shock • 30s',
    description: 'Unleashes 3 shadow hounds overwhelming enemies with shocking bites. Decays after 30s • 45s CD after decay or death.'
  },
  verdant_treants: {
    id: 'verdant_treants', name: 'Verdant Treants', race: 'Ancient Grove', style: 'Moss & Amber',
    color: '#16a34a', accentColor: '#fde68a', baseHp: 285, baseDmg: 21, baseCount: 2, speed: 64,
    attackRange: 26, attackCooldown: 1.3, manaCost: 26, cooldown: 68, ranged: false,
    traitLabel: 'Root Chill Slam • 30s',
    description: 'Awakens towering living trees whose root slams chill and cleave foes. Decays after 30s • 45s CD after decay or death.'
  },
  thunder_titans: {
    id: 'thunder_titans', name: 'Thunder Titans', race: 'Storm Giant', style: 'Electric Platinum',
    color: '#0ea5e9', accentColor: '#f8fafc', baseHp: 220, baseDmg: 26, baseCount: 1, speed: 78,
    attackRange: 138, attackCooldown: 1.15, manaCost: 30, cooldown: 68, ranged: true,
    traitLabel: '4-Chain Storm • 30s',
    description: 'Summons a towering avatar of thunder hurling 4-jump chain lightning. Decays after 30s • 45s CD after decay or death.'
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
  // Smart fair scaling for Lv.1–1000 players & harder tactical CDs (summons stay useful without trivializing bosses)
  const hpProg = 1 + (progLv - 1) * 0.14 + Math.pow(Math.max(0, Math.min(progLv, 120) - 10), 1.15) * 0.04;
  const dmgProg = 1 + (progLv - 1) * 0.09 + Math.pow(Math.max(0, Math.min(progLv, 120) - 10), 1.08) * 0.025;
  const maxHp = Math.round(def.baseHp * 0.65 * (1 + (lv - 1) * 0.18) * hpProg);
  const damage = Math.round((def.baseDmg * 0.55 * (1 + (lv - 1) * 0.16) + playerBonusDmg * 0.12) * dmgProg);
  const count = def.baseCount + (lv >= 6 ? Math.min(3, Math.floor((lv - 3) / 3)) : 0);
  const speed = Math.round(def.speed * (1 + Math.min(0.22, (lv - 1) * 0.03)));
  const attackCooldown = +(def.attackCooldown * 1.28 * Math.max(0.76, 1 - (lv - 1) * 0.02)).toFixed(2);
  return { maxHp, damage, count, level: lv, speed, attackCooldown };
}
