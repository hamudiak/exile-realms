import { CharacterClass, SkillDef, SkillId, SkillMechanism } from './types';

export const SKILL_SLOT_KEYS = ['LMB', 'RMB/Q', 'SHIFT', 'E', 'R'];

export const DEFAULT_EQUIPPED_SKILLS: SkillId[] = [
  'split_arrow',
  'arc_shot',
  'whirling_dash',
  'rain_of_arrows',
  'vaal_tempest'
];

export const DEFAULT_SUPPORT_SKILLS: SkillId[] = [
  'radiant_bolt',
  'sanctuary_heal',
  'phantom_veil',
  'aegis_dome',
  'immortal_sanctum'
];

export function getDefaultSkillsForClass(cls: CharacterClass): SkillId[] {
  return cls === 'support' ? [...DEFAULT_SUPPORT_SKILLS] : [...DEFAULT_EQUIPPED_SKILLS];
}

export const SKILLS: Record<SkillId, SkillDef> = {
  // ==================== 5 Core Starter Skills ====================
  split_arrow: {
    id: 'split_arrow', name: 'Split Arrow', keyLabel: 'LMB', manaCost: 2, baseCooldown: 0.28, maxSockets: 3,
    category: 'core', mechanism: 'arrow_volley', color: '#f5d76e', accentColor: '#fff5cc', glyph: 'arrow', element: 'phys',
    description: 'Fires crisp arrows toward the cursor. Scales with GMP, Fork, Chain & elemental gems.'
  },
  arc_shot: {
    id: 'arc_shot', name: 'Arc Shot', keyLabel: 'RMB/Q', manaCost: 11, baseCooldown: 0.85, maxSockets: 3,
    category: 'core', mechanism: 'chain_lightning', color: '#5ce1ff', accentColor: '#dffbff', glyph: 'bolt', element: 'light',
    description: 'Unleashes crackling lightning that jumps between nearby enemies.'
  },
  whirling_dash: {
    id: 'whirling_dash', name: 'Whirling Dash', keyLabel: 'SHIFT', manaCost: 8, baseCooldown: 1.55, maxSockets: 2,
    category: 'core', mechanism: 'dash_shock', color: '#7dd3fc', accentColor: '#e0f2fe', glyph: 'dash', element: 'phys',
    description: 'Swiftly dash with brief invulnerability and leave a damaging shockwave.'
  },
  rain_of_arrows: {
    id: 'rain_of_arrows', name: 'Rain of Arrows', keyLabel: 'E', manaCost: 18, baseCooldown: 3.4, maxSockets: 3,
    category: 'core', mechanism: 'rain_telegraph', color: '#fbbf24', accentColor: '#fef3c7', glyph: 'rain', element: 'phys',
    description: 'Calls down a deadly volley of arrows at the cursor location.'
  },
  vaal_tempest: {
    id: 'vaal_tempest', name: 'Vaal Tempest', keyLabel: 'R', manaCost: 0, baseCooldown: 0.5, maxSockets: 3,
    isVaal: true, vaalCost: 100,
    category: 'vaal', mechanism: 'vaal_tempest', color: '#f97316', accentColor: '#ffedd5', glyph: 'star', element: 'fire',
    description: 'Consume 100 Vaal Souls (from kills) to unleash a 5s storm of auto-targeting spirit arrows!'
  },

  // ==================== 8 Unique AoE Skills ====================
  meteor_cataclysm: {
    id: 'meteor_cataclysm', name: 'Meteor Cataclysm', keyLabel: 'AoE', manaCost: 22, baseCooldown: 3.8, maxSockets: 3,
    category: 'aoe', mechanism: 'aoe_meteor', color: '#f97316', accentColor: '#fde047', glyph: 'meteor', element: 'fire', dmgMult: 2.9, radius: 64,
    description: 'Calls down a colossal blazing meteor at the cursor that scorches & ignites everything inside.'
  },
  glacial_nova: {
    id: 'glacial_nova', name: 'Glacial Nova', keyLabel: 'AoE', manaCost: 16, baseCooldown: 2.4, maxSockets: 3,
    category: 'aoe', mechanism: 'aoe_nova', color: '#38bdf8', accentColor: '#e0f2fe', glyph: 'nova', element: 'cold', dmgMult: 1.95, radius: 92,
    description: 'Explodes outward with an expanding frost ring that heavily chills all nearby foes.'
  },
  blood_maelstrom: {
    id: 'blood_maelstrom', name: 'Blood Maelstrom', keyLabel: 'AoE', manaCost: 18, baseCooldown: 2.6, maxSockets: 3,
    category: 'aoe', mechanism: 'aoe_nova', color: '#e11d48', accentColor: '#fda4af', glyph: 'spiral', element: 'chaos', dmgMult: 1.85, radius: 84,
    description: 'Lashes out in a crimson blood ring around you, leeching 14% of all damage dealt as Life.'
  },
  supernova_burst: {
    id: 'supernova_burst', name: 'Supernova Burst', keyLabel: 'AoE', manaCost: 20, baseCooldown: 3.2, maxSockets: 3,
    category: 'aoe', mechanism: 'aoe_nova', color: '#fb923c', accentColor: '#fff7ed', glyph: 'star', element: 'fire', dmgMult: 2.45, radius: 100,
    description: 'Ignites a blinding solar blast centered on you that detonates & burns a huge radius.'
  },
  seismic_rupture: {
    id: 'seismic_rupture', name: 'Seismic Rupture', keyLabel: 'AoE', manaCost: 20, baseCooldown: 3.5, maxSockets: 3,
    category: 'aoe', mechanism: 'aoe_waves', color: '#d97706', accentColor: '#fde68a', glyph: 'wave', element: 'phys', dmgMult: 1.4, radius: 105,
    description: 'Slams the ground to unleash 3 staggered seismic shockwaves rippling outward.'
  },
  void_singularity: {
    id: 'void_singularity', name: 'Void Singularity', keyLabel: 'AoE', manaCost: 24, baseCooldown: 4.0, maxSockets: 3,
    category: 'aoe', mechanism: 'aoe_vortex', color: '#a855f7', accentColor: '#f3e8ff', glyph: 'vortex', element: 'chaos', dmgMult: 2.55, radius: 100,
    description: 'Spawns a gravity rift at the cursor that pulls enemies inward before violently detonating.'
  },
  lightning_tempest_ring: {
    id: 'lightning_tempest_ring', name: 'Lightning Tempest', keyLabel: 'AoE', manaCost: 19, baseCooldown: 2.9, maxSockets: 3,
    category: 'aoe', mechanism: 'aoe_nova', color: '#60a5fa', accentColor: '#e0f2fe', glyph: 'bolt', element: 'light', dmgMult: 2.0, radius: 96,
    description: 'Discharges a high-voltage ring around you that shocks enemies (+20% damage taken).'
  },
  plague_eruption: {
    id: 'plague_eruption', name: 'Plague Eruption', keyLabel: 'AoE', manaCost: 18, baseCooldown: 2.8, maxSockets: 3,
    category: 'aoe', mechanism: 'aoe_nova', color: '#22c55e', accentColor: '#bbf7d0', glyph: 'skull', element: 'poison', dmgMult: 1.75, radius: 90,
    description: 'Ruptures the earth in a toxic bloom that poisons & weakens every enemy around you.'
  },

  // ==================== 8 Positional Damage Skills ====================
  phantom_backstab: {
    id: 'phantom_backstab', name: 'Phantom Backstab', keyLabel: 'POS', manaCost: 14, baseCooldown: 2.2, maxSockets: 3,
    category: 'positional', mechanism: 'pos_backstab', color: '#c084fc', accentColor: '#fae8ff', glyph: 'dagger', element: 'chaos', dmgMult: 2.1,
    description: 'Blinks behind the target near your cursor. Deals +110% BACKSTAB damage from behind!'
  },
  longshot_snipe: {
    id: 'longshot_snipe', name: 'Longshot Snipe', keyLabel: 'POS', manaCost: 12, baseCooldown: 1.4, maxSockets: 3,
    category: 'positional', mechanism: 'pos_longshot', color: '#facc15', accentColor: '#fef9c3', glyph: 'crosshair', element: 'phys', dmgMult: 1.5,
    description: 'Fires a piercing sniper bolt that gains up to +100% damage the farther it travels!'
  },
  point_blank_blast: {
    id: 'point_blank_blast', name: 'Point-Blank Blast', keyLabel: 'POS', manaCost: 10, baseCooldown: 1.15, maxSockets: 3,
    category: 'positional', mechanism: 'pos_pointblank', color: '#fb7185', accentColor: '#ffe4e6', glyph: 'cone', element: 'fire', dmgMult: 1.35,
    description: 'Blasts a 5-shot close cone. Deals +90% POINT-BLANK damage to enemies within 70px!'
  },
  flank_crescent: {
    id: 'flank_crescent', name: 'Flank Crescent', keyLabel: 'POS', manaCost: 11, baseCooldown: 1.35, maxSockets: 3,
    category: 'positional', mechanism: 'pos_flank', color: '#2dd4bf', accentColor: '#ccfbf1', glyph: 'arc', element: 'phys', dmgMult: 1.45, radius: 72,
    description: 'Sweeps a wide crescent arc. Deals +75% guaranteed CRIT damage when flanking a foe!'
  },
  executioners_lunge: {
    id: 'executioners_lunge', name: "Executioner's Lunge", keyLabel: 'POS', manaCost: 14, baseCooldown: 2.0, maxSockets: 3,
    category: 'positional', mechanism: 'pos_lunge', color: '#ef4444', accentColor: '#fee2e2', glyph: 'blade', element: 'phys', dmgMult: 1.65,
    description: 'Lunges forward impaling foes in a line. Deals +85% EXECUTE damage vs <50% HP!'
  },
  orbital_glaives: {
    id: 'orbital_glaives', name: 'Orbital Glaives', keyLabel: 'POS', manaCost: 15, baseCooldown: 2.2, maxSockets: 3,
    category: 'positional', mechanism: 'pos_orbital', color: '#67e8f9', accentColor: '#ecfeff', glyph: 'ring', element: 'phys', dmgMult: 1.6, radius: 95,
    description: 'Launches 4 spinning blades around you — sweet-spot foes at 60–115px take +70% damage!'
  },
  ricochet_barrage: {
    id: 'ricochet_barrage', name: 'Ricochet Barrage', keyLabel: 'POS', manaCost: 13, baseCooldown: 1.5, maxSockets: 3,
    category: 'positional', mechanism: 'pos_ricochet', color: '#fbbf24', accentColor: '#fef3c7', glyph: 'chain', element: 'phys', dmgMult: 1.15,
    description: 'Hurls 3 bouncing chakrams that ricochet up to 4 times between nearby enemies.'
  },
  vanguard_impale: {
    id: 'vanguard_impale', name: 'Vanguard Impale', keyLabel: 'POS', manaCost: 14, baseCooldown: 1.75, maxSockets: 3,
    category: 'positional', mechanism: 'pos_impale', color: '#f43f5e', accentColor: '#ffe4e6', glyph: 'spear', element: 'phys', dmgMult: 1.55,
    description: 'Skewers all enemies in a long line toward the cursor; the farthest foe takes +70% dmg!'
  },

  // ==================== 8 New Spell Skills ====================
  fireball_barrage: {
    id: 'fireball_barrage', name: 'Fireball Barrage', keyLabel: 'SPELL', manaCost: 13, baseCooldown: 1.1, maxSockets: 3,
    category: 'spell', mechanism: 'spell_fireball', color: '#f97316', accentColor: '#ffedd5', glyph: 'orb', element: 'fire', dmgMult: 1.15,
    description: 'Launches 3 explosive fireballs that splash and ignite clustered enemies.'
  },
  frostbolt_volley: {
    id: 'frostbolt_volley', name: 'Frostbolt Volley', keyLabel: 'SPELL', manaCost: 12, baseCooldown: 1.0, maxSockets: 3,
    category: 'spell', mechanism: 'spell_frost', color: '#38bdf8', accentColor: '#e0f2fe', glyph: 'shard', element: 'cold', dmgMult: 1.05,
    description: 'Fires a fan of 5 crystalline frostbolts that chill and slow enemies.'
  },
  arcane_missiles: {
    id: 'arcane_missiles', name: 'Arcane Missiles', keyLabel: 'SPELL', manaCost: 14, baseCooldown: 1.25, maxSockets: 3,
    category: 'spell', mechanism: 'spell_homing', color: '#818cf8', accentColor: '#e0e7ff', glyph: 'missile', element: 'chaos', dmgMult: 0.78,
    description: 'Conjures 5 homing arcane missiles that curve through the air to chase enemies.'
  },
  chaos_bolt: {
    id: 'chaos_bolt', name: 'Chaos Bolt', keyLabel: 'SPELL', manaCost: 16, baseCooldown: 1.55, maxSockets: 3,
    category: 'spell', mechanism: 'spell_chaos', color: '#d946ef', accentColor: '#fae8ff', glyph: 'orb', element: 'chaos', dmgMult: 2.35,
    description: 'Hurls a massive volatile chaos sphere that detonates in a dark purple blast.'
  },
  chain_plasma: {
    id: 'chain_plasma', name: 'Chain Plasma', keyLabel: 'SPELL', manaCost: 16, baseCooldown: 1.45, maxSockets: 3,
    category: 'spell', mechanism: 'spell_beam', color: '#22d3ee', accentColor: '#cffafe', glyph: 'bolt', element: 'light', dmgMult: 1.55,
    description: 'Fires an energized plasma beam that arcs through up to 6 enemies & applies Shock.'
  },
  soul_drain_beam: {
    id: 'soul_drain_beam', name: 'Soul Drain Beam', keyLabel: 'SPELL', manaCost: 15, baseCooldown: 1.75, maxSockets: 3,
    category: 'spell', mechanism: 'spell_drain', color: '#f43f5e', accentColor: '#fecdd3', glyph: 'beam', element: 'chaos', dmgMult: 1.85,
    description: 'Channels a piercing crimson lance draining 18% of damage dealt back as Life.'
  },
  starfall_shards: {
    id: 'starfall_shards', name: 'Starfall Shards', keyLabel: 'SPELL', manaCost: 19, baseCooldown: 2.75, maxSockets: 3,
    category: 'spell', mechanism: 'spell_starfall', color: '#a5b4fc', accentColor: '#fef08a', glyph: 'star', element: 'cold', dmgMult: 1.65, radius: 42,
    description: 'Summons 4 rapid celestial shards crashing down around the cursor.'
  },
  venom_spires: {
    id: 'venom_spires', name: 'Venom Spires', keyLabel: 'SPELL', manaCost: 12, baseCooldown: 1.05, maxSockets: 3,
    category: 'spell', mechanism: 'spell_venom', color: '#4ade80', accentColor: '#dcfce7', glyph: 'cone', element: 'poison', dmgMult: 0.72,
    description: 'Sprays 7 razor-sharp toxic darts in a wide spread that inflict potent poison.'
  },

  // ==================== 8 Persistent Area Zone Skills ====================
  consecrated_ground: {
    id: 'consecrated_ground', name: 'Consecrated Ground', keyLabel: 'ZONE', manaCost: 18, baseCooldown: 5.5, maxSockets: 3,
    category: 'area', mechanism: 'area_zone', zoneKind: 'consecrated', color: '#facc15', accentColor: '#fef9c3', glyph: 'zone', element: 'holy', dmgMult: 0.55, radius: 78, duration: 7,
    description: 'Sanctifies the ground around you for 7s — heals 6% HP/s & burns enemies inside.'
  },
  blizzard_zone: {
    id: 'blizzard_zone', name: 'Blizzard Field', keyLabel: 'ZONE', manaCost: 22, baseCooldown: 6.0, maxSockets: 3,
    category: 'area', mechanism: 'area_zone', zoneKind: 'blizzard', color: '#38bdf8', accentColor: '#e0f2fe', glyph: 'zone', element: 'cold', dmgMult: 0.75, radius: 82, duration: 6.5,
    description: 'Summons a howling snowstorm at the cursor that chills and batters foes for 6.5s.'
  },
  magma_fissure: {
    id: 'magma_fissure', name: 'Magma Fissure', keyLabel: 'ZONE', manaCost: 22, baseCooldown: 5.8, maxSockets: 3,
    category: 'area', mechanism: 'area_zone', zoneKind: 'magma', color: '#ea580c', accentColor: '#fde047', glyph: 'zone', element: 'fire', dmgMult: 0.88, radius: 76, duration: 6,
    description: 'Cracks open a molten lava pool at the cursor that scorches & ignites foes for 6s.'
  },
  toxic_miasma: {
    id: 'toxic_miasma', name: 'Toxic Miasma', keyLabel: 'ZONE', manaCost: 20, baseCooldown: 5.5, maxSockets: 3,
    category: 'area', mechanism: 'area_zone', zoneKind: 'miasma', color: '#16a34a', accentColor: '#86efac', glyph: 'zone', element: 'poison', dmgMult: 0.72, radius: 86, duration: 7,
    description: 'Blankets an area in venomous fog for 7s, stacking lethal poison over time.'
  },
  storm_totem_field: {
    id: 'storm_totem_field', name: 'Storm Field', keyLabel: 'ZONE', manaCost: 22, baseCooldown: 6.2, maxSockets: 3,
    category: 'area', mechanism: 'area_zone', zoneKind: 'storm', color: '#3b82f6', accentColor: '#bae6fd', glyph: 'zone', element: 'light', dmgMult: 0.82, radius: 82, duration: 6.5,
    description: 'Electrifies the target zone for 6.5s, repeatedly shocking enemies inside.'
  },
  abyssal_vortex: {
    id: 'abyssal_vortex', name: 'Abyssal Vortex', keyLabel: 'ZONE', manaCost: 24, baseCooldown: 6.5, maxSockets: 3,
    category: 'area', mechanism: 'area_zone', zoneKind: 'gravity', color: '#9333ea', accentColor: '#e9d5ff', glyph: 'vortex', element: 'chaos', dmgMult: 0.72, radius: 92, duration: 6,
    description: 'Opens a swirling void well for 6s that drags monsters inward while crushing them.'
  },
  thorn_bramble_patch: {
    id: 'thorn_bramble_patch', name: 'Thorn Bramble', keyLabel: 'ZONE', manaCost: 19, baseCooldown: 5.5, maxSockets: 3,
    category: 'area', mechanism: 'area_zone', zoneKind: 'bramble', color: '#10b981', accentColor: '#a7f3d0', glyph: 'zone', element: 'poison', dmgMult: 0.68, radius: 80, duration: 7,
    description: 'Sprouts razor thorns at the cursor for 7s, chilling and poisoning all trespassers.'
  },
  sanctum_rune_circle: {
    id: 'sanctum_rune_circle', name: 'Runic Overdrive', keyLabel: 'ZONE', manaCost: 20, baseCooldown: 6.5, maxSockets: 3,
    category: 'area', mechanism: 'area_zone', zoneKind: 'runic', color: '#06b6d4', accentColor: '#cffafe', glyph: 'ring', element: 'holy', dmgMult: 0.5, radius: 84, duration: 8,
    description: 'Inscribes a glowing rune ring for 8s: +30% Damage & +25% Speed while standing inside!'
  },

  // ==================== 8 Supportive / Defensive / Utility Skills ====================
  divine_aegis: {
    id: 'divine_aegis', name: 'Divine Aegis', keyLabel: 'SUP', manaCost: 16, baseCooldown: 9.0, maxSockets: 2,
    category: 'support', mechanism: 'support_buff', buffKind: 'aegis', color: '#fbbf24', accentColor: '#fef3c7', glyph: 'shield', element: 'holy', duration: 6.0,
    description: 'Raises a sacred barrier for 6s reducing all damage taken by 45% & clearing Poison/No-Heal.'
  },
  healing_wave: {
    id: 'healing_wave', name: 'Healing Wave', keyLabel: 'SUP', manaCost: 20, baseCooldown: 8.5, maxSockets: 2,
    category: 'support', mechanism: 'support_heal', color: '#4ade80', accentColor: '#dcfce7', glyph: 'cross', element: 'holy', duration: 6.0,
    description: 'Restores 38% Max HP to you & all your summoned pets, plus 6s of strong life regen.'
  },
  purify_cleanse: {
    id: 'purify_cleanse', name: 'Purify Cleanse', keyLabel: 'SUP', manaCost: 12, baseCooldown: 7.0, maxSockets: 2,
    category: 'support', mechanism: 'support_cleanse', color: '#e0f2fe', accentColor: '#38bdf8', glyph: 'cross', element: 'holy', duration: 4.0,
    description: 'Purges ALL 7 afflictions (even while SILENCED!), restores 20% HP & grants Haste!'
  },
  battle_cry_fury: {
    id: 'battle_cry_fury', name: 'Battle Cry: Fury', keyLabel: 'SUP', manaCost: 14, baseCooldown: 10.0, maxSockets: 2,
    category: 'support', mechanism: 'support_buff', buffKind: 'fury', color: '#ef4444', accentColor: '#fecaca', glyph: 'flame', element: 'fire', duration: 7.0,
    description: 'War cry granting +35% Damage, +25% Attack Speed & +20% Crit Chance for 7s!'
  },
  arcane_clarity: {
    id: 'arcane_clarity', name: 'Arcane Clarity', keyLabel: 'SUP', manaCost: 0, baseCooldown: 10.0, maxSockets: 2,
    category: 'support', mechanism: 'support_buff', buffKind: 'clarity', color: '#60a5fa', accentColor: '#dbeafe', glyph: 'orb', element: 'light', duration: 7.0,
    description: 'Restores 75% Max Mana immediately, 3× Mana Regen & -35% skill cooldowns for 7s.'
  },
  blink_step: {
    id: 'blink_step', name: 'Blink Step', keyLabel: 'SUP', manaCost: 10, baseCooldown: 2.2, maxSockets: 2,
    category: 'support', mechanism: 'support_blink', color: '#a78bfa', accentColor: '#ede9fe', glyph: 'dash', element: 'chaos',
    description: 'Instantly teleports toward the cursor (max 150px) with 0.45s invulnerability!'
  },
  time_dilation: {
    id: 'time_dilation', name: 'Time Dilation', keyLabel: 'SUP', manaCost: 18, baseCooldown: 9.0, maxSockets: 2,
    category: 'support', mechanism: 'support_chrono', buffKind: 'chrono', color: '#38bdf8', accentColor: '#f0f9ff', glyph: 'clock', element: 'cold', radius: 135, duration: 5.0,
    description: 'Slows & chills all nearby enemies while granting +35% Move & Attack Speed for 5s.'
  },
  vampiric_pact: {
    id: 'vampiric_pact', name: 'Vampiric Pact', keyLabel: 'SUP', manaCost: 18, baseCooldown: 11.0, maxSockets: 2,
    category: 'support', mechanism: 'support_buff', buffKind: 'vampiric', color: '#be123c', accentColor: '#fda4af', glyph: 'skull', element: 'chaos', duration: 8.0,
    description: 'Dark pact granting +16% Life Leech on all skills & +30% Summon Damage for 8s!'
  },

  // ==================== 4 New Vaal Ultimates ====================
  vaal_supernova: {
    id: 'vaal_supernova', name: 'Vaal Supernova', keyLabel: 'VAAL', manaCost: 0, baseCooldown: 0.6, maxSockets: 3,
    isVaal: true, vaalCost: 100,
    category: 'vaal', mechanism: 'vaal_supernova', color: '#fb7185', accentColor: '#fef08a', glyph: 'star', element: 'fire', dmgMult: 4.5, radius: 155,
    description: 'Consume 100 Vaal Souls to unleash a colossal double solar nova + 16 firebolts!'
  },
  vaal_frost_epoch: {
    id: 'vaal_frost_epoch', name: 'Vaal Frost Epoch', keyLabel: 'VAAL', manaCost: 0, baseCooldown: 0.6, maxSockets: 3,
    isVaal: true, vaalCost: 100,
    category: 'vaal', mechanism: 'vaal_winter', color: '#38bdf8', accentColor: '#ffffff', glyph: 'nova', element: 'cold', dmgMult: 3.4, radius: 150,
    description: 'Consume 100 Vaal Souls to freeze everything nearby & conjure a massive Blizzard Field!'
  },
  vaal_blood_eclipse: {
    id: 'vaal_blood_eclipse', name: 'Vaal Blood Eclipse', keyLabel: 'VAAL', manaCost: 0, baseCooldown: 0.6, maxSockets: 3,
    isVaal: true, vaalCost: 100,
    category: 'vaal', mechanism: 'vaal_eclipse', color: '#e11d48', accentColor: '#f5d0fe', glyph: 'spiral', element: 'chaos', dmgMult: 3.8, radius: 145,
    description: 'Consume 100 Vaal Souls to siphon 100% HP from a massive ring of eclipse damage!'
  },
  vaal_legion_call: {
    id: 'vaal_legion_call', name: 'Vaal Legion Call', keyLabel: 'VAAL', manaCost: 0, baseCooldown: 0.6, maxSockets: 3,
    isVaal: true, vaalCost: 100,
    category: 'vaal', mechanism: 'vaal_legion', color: '#c084fc', accentColor: '#fef08a', glyph: 'star', element: 'holy', duration: 8.0,
    description: 'Consume 100 Vaal Souls to heal all summons, grant Fury+Aegis & fire a spirit volley!'
  },

  // ==================== 17 Dedicated Support Class Skills ====================
  radiant_bolt: {
    id: 'radiant_bolt', name: 'Radiant Bolt', keyLabel: 'LMB', manaCost: 3, baseCooldown: 0.32, maxSockets: 3,
    category: 'core', mechanism: 'sup_radiant_bolt', classRestriction: 'support', color: '#fde68a', accentColor: '#fffbeb', glyph: 'orb', element: 'holy', dmgMult: 1.1,
    description: 'Holy staff bolt dealing Light damage and pulsing a 4% HP micro-heal to self, summons & nearby teammates on hit.'
  },
  sanctuary_heal: {
    id: 'sanctuary_heal', name: 'Sanctuary Heal', keyLabel: 'RMB/Q', manaCost: 18, baseCooldown: 5.5, maxSockets: 3,
    category: 'support', mechanism: 'sup_burst_heal', classRestriction: 'support', color: '#4ade80', accentColor: '#dcfce7', glyph: 'cross', element: 'holy', duration: 6.0,
    description: 'AOE burst heal restoring 36% HP (scaled by Healing Power) + 6s regen to self, summons & team!'
  },
  bloom_of_renewal: {
    id: 'bloom_of_renewal', name: 'Bloom of Renewal', keyLabel: 'ZONE', manaCost: 22, baseCooldown: 9.0, maxSockets: 3,
    category: 'area', mechanism: 'area_zone', zoneKind: 'renewal_lotus', classRestriction: 'support', color: '#34d399', accentColor: '#d1fae5', glyph: 'zone', element: 'holy', dmgMult: 0.35, radius: 92, duration: 9.0,
    description: 'Drops a 9s Healing Lotus pulsing 9% HP/s AOE heal & cleansing Poison/No-Healing inside!'
  },
  soul_mend_chain: {
    id: 'soul_mend_chain', name: 'Soul Mend Chain', keyLabel: 'HEAL', manaCost: 16, baseCooldown: 6.5, maxSockets: 3,
    category: 'support', mechanism: 'sup_chain_heal', classRestriction: 'support', color: '#86efac', accentColor: '#fef9c3', glyph: 'chain', element: 'holy',
    description: 'Golden chain beam restoring 30% HP (× Healing Power) to self, summons & team, clearing Slow & Poison.'
  },
  aegis_dome: {
    id: 'aegis_dome', name: 'Aegis Sanctuary', keyLabel: 'E', manaCost: 24, baseCooldown: 11.0, maxSockets: 3,
    category: 'area', mechanism: 'sup_aegis_dome', zoneKind: 'aegis_dome', classRestriction: 'support', color: '#facc15', accentColor: '#fef3c7', glyph: 'shield', element: 'holy', dmgMult: 0.45, radius: 105, duration: 8.0,
    description: '8s Sanctuary dome healing 7% HP/s, refreshing Absorb Shield & granting +25% Crit, +30% Speed & +25% Dmg!'
  },
  banner_of_precision: {
    id: 'banner_of_precision', name: 'Banner of Precision', keyLabel: 'BUFF', manaCost: 18, baseCooldown: 12.0, maxSockets: 2,
    category: 'support', mechanism: 'sup_crit_banner', classRestriction: 'support', color: '#f97316', accentColor: '#ffedd5', glyph: 'crosshair', element: 'holy', duration: 9.0,
    description: 'Team AOE aura granting +35% Crit Chance & +30% Damage for 9s (scaled by Aura Potency).'
  },
  zephyr_hymn: {
    id: 'zephyr_hymn', name: 'Zephyr Hymn', keyLabel: 'BUFF', manaCost: 18, baseCooldown: 12.0, maxSockets: 2,
    category: 'support', mechanism: 'sup_speed_hymn', classRestriction: 'support', color: '#38bdf8', accentColor: '#e0f2fe', glyph: 'dash', element: 'holy', duration: 9.0,
    description: 'Team AOE hymn granting +45% Move Speed, +40% Attack/Cast Speed & -25% Cooldowns for 9s!'
  },
  celestial_chorus: {
    id: 'celestial_chorus', name: 'Celestial Chorus', keyLabel: 'AURA', manaCost: 26, baseCooldown: 15.0, maxSockets: 3,
    category: 'support', mechanism: 'sup_chorus_aura', classRestriction: 'support', color: '#f5d0fe', accentColor: '#fef08a', glyph: 'star', element: 'holy', duration: 10.0,
    description: 'Grand AOE aura (10s): +25% Crit, +30% Speed, +30% Armor/Resist + instant 22% HP heal & 6s regen!'
  },
  kinetic_barrier: {
    id: 'kinetic_barrier', name: 'Kinetic Barrier', keyLabel: 'SHLD', manaCost: 18, baseCooldown: 9.0, maxSockets: 2,
    category: 'support', mechanism: 'sup_absorb_shield', classRestriction: 'support', color: '#22d3ee', accentColor: '#ecfeff', glyph: 'shield', element: 'holy', duration: 10.0,
    description: 'Grants a heavy Absorption Shield equal to 48% Max HP (× Shield Strength) for 10s to self & team!'
  },
  thorn_aegis_shield: {
    id: 'thorn_aegis_shield', name: 'Mirror Thorn Shield', keyLabel: 'SHLD', manaCost: 18, baseCooldown: 10.0, maxSockets: 2,
    category: 'support', mechanism: 'sup_reflect_shield', classRestriction: 'support', color: '#c084fc', accentColor: '#f3e8ff', glyph: 'shield', element: 'holy', duration: 9.0,
    description: 'Reflective Mirror Shield (32% Max HP) reflecting 150% damage back to attackers & chilling them!'
  },
  elemental_ward_shield: {
    id: 'elemental_ward_shield', name: 'Prismatic Shield', keyLabel: 'SHLD', manaCost: 20, baseCooldown: 11.0, maxSockets: 2,
    category: 'support', mechanism: 'sup_elem_shield', classRestriction: 'support', color: '#818cf8', accentColor: '#e0e7ff', glyph: 'shield', element: 'holy', duration: 10.0,
    description: 'Elemental Shield (36% Max HP) + +45% Elemental Resist & +50% Armour for 10s!'
  },
  sacred_bulwark_shield: {
    id: 'sacred_bulwark_shield', name: 'Bulwark Nova Shield', keyLabel: 'SHLD', manaCost: 20, baseCooldown: 10.5, maxSockets: 2,
    category: 'support', mechanism: 'sup_bulwark_shield', classRestriction: 'support', color: '#fbbf24', accentColor: '#fef9c3', glyph: 'shield', element: 'holy', duration: 9.0,
    description: 'Golden Shield (28% Max HP) that detonates in a holy shockwave nova when shattered!'
  },
  truesight_ward: {
    id: 'truesight_ward', name: 'Truesight Ward', keyLabel: 'WARD', manaCost: 18, baseCooldown: 14.0, maxSockets: 2,
    category: 'support', mechanism: 'sup_truesight_ward', classRestriction: 'support', color: '#e879f9', accentColor: '#fdf4ff', glyph: 'ring', element: 'holy', duration: 12.0,
    description: '12s Ward: Breaks Blood-Eye Totem tracking locks & grants immunity to Blindness, Dizziness, Nausea & Silence! Usable while Silenced.'
  },
  sanctuary_tether: {
    id: 'sanctuary_tether', name: 'Sanctuary Tether', keyLabel: 'WARD', manaCost: 18, baseCooldown: 14.0, maxSockets: 2,
    category: 'support', mechanism: 'sup_hazard_ward', classRestriction: 'support', color: '#2dd4bf', accentColor: '#ccfbf1', glyph: 'ring', element: 'holy', duration: 12.0,
    description: '12s Ward: Blocks Abyssal Maw traps, Poison, No-Healing, Slowness & AFK Black Roots for self & team!'
  },
  phantom_veil: {
    id: 'phantom_veil', name: 'Phantom Veil', keyLabel: 'SHIFT', manaCost: 16, baseCooldown: 13.0, maxSockets: 2,
    category: 'support', mechanism: 'sup_invis_veil', classRestriction: 'support', color: '#94a3b8', accentColor: '#e2e8f0', glyph: 'dash', element: 'chaos', duration: 5.5,
    description: 'Turns self & team INVISIBLE to monsters, bosses, ghosts & hazards for 5.5s, drops locks & grants +30% Speed!'
  },
  shadow_sanctuary: {
    id: 'shadow_sanctuary', name: 'Cloaked Sanctuary', keyLabel: 'ZONE', manaCost: 24, baseCooldown: 16.0, maxSockets: 3,
    category: 'area', mechanism: 'sup_invis_dome', zoneKind: 'shadow_sanctuary', classRestriction: 'support', color: '#64748b', accentColor: '#cbd5e1', glyph: 'vortex', element: 'chaos', radius: 96, duration: 8.0,
    description: 'Drops an 8s Cloaked Mist zone — anyone inside becomes INVISIBLE to threats while regenerating HP & Shield!'
  },
  immortal_sanctum: {
    id: 'immortal_sanctum', name: 'Immortal Sanctum', keyLabel: 'R', manaCost: 30, baseCooldown: 45.0, maxSockets: 3,
    category: 'support', mechanism: 'sup_team_invuln', classRestriction: 'support', color: '#fde047', accentColor: '#ffffff', glyph: 'star', element: 'holy', duration: 4.5,
    description: 'HIGH CD (45s): Makes you & ALL teammates completely INVULNERABLE to all damage & afflictions for 4.5s, and cleanses all debuffs!'
  },

  // ==================== 5 Mythical Crypton Shop Skills ====================
  volcanic_cataclysm: {
    id: 'volcanic_cataclysm', name: 'Volcanic Cataclysm', keyLabel: 'MYTH', manaCost: 26, baseCooldown: 4.8, maxSockets: 3,
    category: 'aoe', mechanism: 'aoe_meteor', color: '#ff3d00', accentColor: '#fef08a', glyph: 'meteor', element: 'fire', dmgMult: 4.2, radius: 108, mythicShopCost: 280,
    description: 'MYTHICAL: Summons a colossal magma eruption that obliterates a massive radius with scorching Ignite burn.'
  },
  draconic_roar: {
    id: 'draconic_roar', name: 'Draconic Roar', keyLabel: 'MYTH', manaCost: 20, baseCooldown: 8.5, maxSockets: 2,
    category: 'support', mechanism: 'support_buff', buffKind: 'fury', color: '#f97316', accentColor: '#fed7aa', glyph: 'flame', element: 'fire', duration: 10, mythicShopCost: 220,
    description: 'MYTHICAL: Channels ancient dragon fury — +45% Damage, +30% Attack Speed & +30% Move Speed for 10s!'
  },
  crypton_nova: {
    id: 'crypton_nova', name: 'Crypton Nova', keyLabel: 'MYTH', manaCost: 24, baseCooldown: 3.6, maxSockets: 3,
    category: 'aoe', mechanism: 'aoe_nova', color: '#ff6d00', accentColor: '#fff7ed', glyph: 'star', element: 'fire', dmgMult: 3.6, radius: 132, mythicShopCost: 300,
    description: 'MYTHICAL: Releases a volcanic Crypton shockwave blasting, igniting, and shocking everything around you!'
  },
  abyssal_wing_slash: {
    id: 'abyssal_wing_slash', name: 'Abyssal Wing Slash', keyLabel: 'MYTH', manaCost: 16, baseCooldown: 1.65, maxSockets: 3,
    category: 'positional', mechanism: 'pos_flank', color: '#38bdf8', accentColor: '#e0f2fe', glyph: 'arc', element: 'cold', dmgMult: 2.8, radius: 98, mythicShopCost: 240,
    description: 'MYTHICAL: Sweeps a gigantic frost-flame wing arc dealing massive flanking crits & chilling foes!'
  },
  phoenix_rebirth: {
    id: 'phoenix_rebirth', name: 'Phoenix Rebirth', keyLabel: 'MYTH', manaCost: 28, baseCooldown: 18.0, maxSockets: 2,
    category: 'support', mechanism: 'support_heal', color: '#fbbf24', accentColor: '#fef9c3', glyph: 'cross', element: 'holy', duration: 8, mythicShopCost: 340,
    description: 'MYTHICAL: Restores 80% HP, grants a huge Solar Ward, cleanses all afflictions & boosts movement speed!'
  },

  // ==================== 10 Signature Class & Relic Skills (Phase 3) ====================
  forged_furnace_blast: {
    id: 'forged_furnace_blast', name: 'Furnace Cannon', keyLabel: 'FRG', manaCost: 20, baseCooldown: 3.2, maxSockets: 4,
    category: 'aoe', mechanism: 'forged_furnace', color: '#f97316', accentColor: '#fef08a', glyph: 'furnace', element: 'fire', dmgMult: 2.85, radius: 112,
    description: 'FORGED: Vents pressurized steam before blasting a scorching furnace cannon cone that ignites enemies.'
  },
  railmaster_phantom_train: {
    id: 'railmaster_phantom_train', name: 'Railbreaker Express', keyLabel: 'RAIL', manaCost: 24, baseCooldown: 4.5, maxSockets: 4,
    category: 'positional', mechanism: 'rail_train', color: '#d97706', accentColor: '#fde68a', glyph: 'train', element: 'phys', dmgMult: 3.1, radius: 138,
    description: 'RAILMASTER: Lays spectral tracks and summons an armored locomotive crashing through enemies with heavy shockwaves.'
  },
  dusk_harmonic_convergence: {
    id: 'dusk_harmonic_convergence', name: 'Harmonic Convergence', keyLabel: 'DUSK', manaCost: 22, baseCooldown: 3.8, maxSockets: 4,
    category: 'spell', mechanism: 'dusk_harmonic', color: '#facc15', accentColor: '#a855f7', glyph: 'harmonic', element: 'holy', dmgMult: 2.4, radius: 96, duration: 5,
    description: 'DUSK MAGE: Fires golden light spears & shadow bolts that converge into a brief Harmonic Form aura.'
  },
  sharpshooter_ghost_vis: {
    id: 'sharpshooter_ghost_vis', name: 'Ghost Vis Volley', keyLabel: 'SHRP', manaCost: 16, baseCooldown: 2.8, maxSockets: 4,
    category: 'positional', mechanism: 'sharp_ghost_vis', color: '#7dd3fc', accentColor: '#f0f9ff', glyph: 'ghostvis', element: 'phys', dmgMult: 2.0, radius: 80,
    description: 'SHARPSHOOTER: Acrobatic spectral dash firing rapid piercing arrows & summoning a brief spirit volley.'
  },
  cursed_cannon_barrage: {
    id: 'cursed_cannon_barrage', name: 'Cursed Broadside', keyLabel: 'CRSD', manaCost: 24, baseCooldown: 4.2, maxSockets: 4,
    category: 'area', mechanism: 'cursed_broadside', color: '#14b8a6', accentColor: '#99f6e4', glyph: 'barrel', element: 'chaos', dmgMult: 2.9, radius: 94,
    description: 'CURSED CAPTAIN: Drops cursed explosive barrels bombarded by ghostly cannonballs at the target area.'
  },
  flaming_molten_cleave: {
    id: 'flaming_molten_cleave', name: 'Molten Destroyer', keyLabel: 'FLM', manaCost: 20, baseCooldown: 3.0, maxSockets: 4,
    category: 'aoe', mechanism: 'flame_molten_cleave', color: '#ff4500', accentColor: '#fef08a', glyph: 'cleave', element: 'fire', dmgMult: 2.75, radius: 88, duration: 4,
    description: 'FLAMING DESTROYER: Heavy molten sword smash leaving burning fire trails & igniting a protective Flame Cloak.'
  },
  electrode_storm_cloud: {
    id: 'electrode_storm_cloud', name: 'Electrode Tempest', keyLabel: 'ELEC', manaCost: 22, baseCooldown: 4.0, maxSockets: 4,
    category: 'area', mechanism: 'electrode_storm', color: '#38bdf8', accentColor: '#818cf8', glyph: 'cloud', element: 'light', dmgMult: 2.3, radius: 92, duration: 5.5,
    description: 'ELECTRODE: Summons a local thundercloud that pelts enemies inside its radius with arcing chain shocks.'
  },
  cold_crystal_barricade: {
    id: 'cold_crystal_barricade', name: 'Crystal Frostwall', keyLabel: 'CLD', manaCost: 20, baseCooldown: 3.6, maxSockets: 4,
    category: 'area', mechanism: 'cold_ice_wall', color: '#67e8f9', accentColor: '#e0f2fe', glyph: 'icewall', element: 'cold', dmgMult: 2.45, radius: 86,
    description: 'COLD HEART: Erects a jagged crystal ice wall that chills & shatters into piercing frost shards.'
  },
  blood_siphon_tendrils: {
    id: 'blood_siphon_tendrils', name: 'Crimson Siphon', keyLabel: 'BLD', manaCost: 18, baseCooldown: 3.1, maxSockets: 4,
    category: 'spell', mechanism: 'blood_siphon', color: '#e11d48', accentColor: '#fda4af', glyph: 'tendril', element: 'chaos', dmgMult: 2.2, radius: 118,
    description: 'BLOOD DRINKER: Lashes crimson life-siphoning tendrils to nearby foes, heavily leeching HP back to you.'
  },
  bane_venom_brood: {
    id: 'bane_venom_brood', name: 'Bane Spider Cloud', keyLabel: 'BANE', manaCost: 21, baseCooldown: 3.9, maxSockets: 4,
    category: 'area', mechanism: 'bane_spiders', color: '#4ade80', accentColor: '#dcfce7', glyph: 'spider', element: 'poison', dmgMult: 2.15, radius: 90, duration: 5.0,
    description: 'BANE: Releases a choking toxic cloud swarming with venom spiders that poison & weaken every foe inside.'
  }
};

// Balance Pass:
// - All player active skills now have 4 gem sockets (up from 3)
// - Power & durations nerfed 50%, radius nerfed 35% (tighter tactical AoE)
// - Cooldowns increased further (~2.025x original) so gameplay stays challenging and strategic
// (Enemies, bosses, elite bosses, void bosses, ultra bosses & world threats are untouched!)
for (const def of Object.values(SKILLS)) {
  def.maxSockets = 4;
  def.baseCooldown = Math.round(def.baseCooldown * 2.025 * 100) / 100;
  if (typeof def.dmgMult === 'number') def.dmgMult = Math.round(def.dmgMult * 0.5 * 100) / 100;
  if (typeof def.duration === 'number') def.duration = Math.max(1, Math.round(def.duration * 0.5 * 10) / 10);
  if (typeof def.radius === 'number') def.radius = Math.max(28, Math.round(def.radius * 0.72));
}

export const SKILL_ORDER: SkillId[] = Object.keys(SKILLS);

const USAGE_LEVEL_MECHANISMS = new Set<SkillMechanism>([
  'support_buff',
  'support_heal',
  'support_cleanse',
  'support_blink',
  'support_chrono',
  'sup_burst_heal',
  'sup_chain_heal',
  'sup_crit_banner',
  'sup_speed_hymn',
  'sup_chorus_aura',
  'sup_absorb_shield',
  'sup_reflect_shield',
  'sup_elem_shield',
  'sup_bulwark_shield',
  'sup_truesight_ward',
  'sup_hazard_ward',
  'sup_invis_veil',
  'sup_invis_dome',
  'sup_aegis_dome',
  'sup_team_invuln',
  'vaal_legion'
]);

const USAGE_LEVEL_ZONES = new Set<NonNullable<SkillDef['zoneKind']>>([
  'consecrated',
  'runic',
  'renewal_lotus',
  'aegis_dome',
  'shadow_sanctuary'
]);

/** Healing, buffs, shields, wards, utility, stealth & sanctuary zones level up by usage (casting), not kills. */
export function isUsageLeveledSkill(skillIdOrDef: SkillId | SkillDef): boolean {
  const def = typeof skillIdOrDef === 'string' ? SKILLS[skillIdOrDef] : skillIdOrDef;
  if (!def) return false;
  if (def.category === 'support') return true;
  if (USAGE_LEVEL_MECHANISMS.has(def.mechanism)) return true;
  if (def.zoneKind && USAGE_LEVEL_ZONES.has(def.zoneKind)) return true;
  return false;
}
