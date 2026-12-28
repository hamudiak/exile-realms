import { MYTHICAL_GEAR_CATALOG } from './dragons';
import {
  CharacterClass,
  CurrencyType,
  EquipSlot,
  EquipmentItem,
  GemProjStyle,
  ItemAffix,
  ItemRarity,
  SkillId,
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
  },
  crypton: {
    name: 'Crypton',
    short: 'Crypton',
    desc: 'Volcanic mythic currency (100% drop: 50–200 from Ultra Mythical Bosses). Spend in the Mythical Shop [P] on Ridable Dragons, Mythic Skills & Gear!',
    iconKey: 'orb_crypton'
  }
};

export const SUPPORT_GEMS: Record<SupportGemId, SupportGemDef> = {
  // ---- Standard Support Gems (Dismantle: 5 Shards • Forge: 15 Shards) ----
  gmp: {
    id: 'gmp',
    name: 'Greater Multiple Projectiles',
    shortTag: 'GMP',
    color: '#4de8a4',
    description: '+2 extra projectiles fired per attack/volley.',
    manaMult: 1.2,
    appliesTo: 'all',
    tier: 'support',
    shardCost: 15,
    dismantleValue: 5
  },
  fork: {
    id: 'fork',
    name: 'Forking Strikes',
    shortTag: 'Fork',
    color: '#5ce6d0',
    description: 'Arrows & bolts split into 2 angled projectiles on hit.',
    manaMult: 1.15,
    appliesTo: 'all',
    tier: 'support',
    shardCost: 15,
    dismantleValue: 5
  },
  chain: {
    id: 'chain',
    name: 'Chain Lightning',
    shortTag: 'Chain',
    color: '#6ec0ff',
    description: 'Projectiles & arcs bounce +2 times to nearby foes.',
    manaMult: 1.18,
    appliesTo: 'all',
    tier: 'support',
    shardCost: 15,
    dismantleValue: 5
  },
  added_fire: {
    id: 'added_fire',
    name: 'Added Fire Damage',
    shortTag: 'Fire',
    color: '#ff8a42',
    description: '+35% Fire damage & chance to ignite enemies.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'support',
    shardCost: 15,
    dismantleValue: 5
  },
  hypothermia: {
    id: 'hypothermia',
    name: 'Hypothermia',
    shortTag: 'Chill',
    color: '#88ddff',
    description: 'Hits chill enemies (-35% speed) for 2.5s.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'support',
    shardCost: 15,
    dismantleValue: 5
  },
  life_leech: {
    id: 'life_leech',
    name: 'Life Leech',
    shortTag: 'Leech',
    color: '#ff6470',
    description: 'Leeches 5% of damage dealt as Life.',
    manaMult: 1.1,
    appliesTo: 'all',
    tier: 'support',
    shardCost: 15,
    dismantleValue: 5
  },
  faster_attacks: {
    id: 'faster_attacks',
    name: 'Faster Casting / Attacks',
    shortTag: 'Haste',
    color: '#f5dc6e',
    description: '-22% cooldown & faster firing speed.',
    manaMult: 1.15,
    appliesTo: 'all',
    tier: 'support',
    shardCost: 15,
    dismantleValue: 5
  },
  conc_area: {
    id: 'conc_area',
    name: 'Concentrated Area',
    shortTag: 'AoE+',
    color: '#d482ff',
    description: '+40% skill damage & larger impact burst.',
    manaMult: 1.18,
    appliesTo: 'all',
    tier: 'support',
    shardCost: 15,
    dismantleValue: 5
  },

  // ---- Skill-Matched Mastery / Perfection Gems (Dismantle: 15 Shards • Forge: 30 Shards) ----
  perf_volley: {
    id: 'perf_volley',
    name: 'Volley Perfection',
    shortTag: 'P·Volley',
    color: '#fde047',
    description: '★ Perfects Bow/Projectile skills: +2 Proj, +1 Chain, +22% Pwr, -12% CD.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['split_arrow', 'rain_of_arrows', 'longshot_snipe', 'point_blank_blast', 'ricochet_barrage'],
    matchCategories: ['core', 'positional']
  },
  perf_tempest: {
    id: 'perf_tempest',
    name: 'Tempest Conduit Perfection',
    shortTag: 'P·Storm',
    color: '#38bdf8',
    description: '★ Perfects Lightning/Arc skills: +28% Pwr, +3 Chain, -18% CD & Shock.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['arc_shot', 'chain_plasma', 'lightning_tempest_ring', 'storm_totem_field'],
    matchCategories: ['core', 'spell', 'aoe']
  },
  perf_sanctuary: {
    id: 'perf_sanctuary',
    name: 'Sanctuary Grace Perfection',
    shortTag: 'P·Heal',
    color: '#4ade80',
    description: '★ Perfects Healing skills: +40% Heal Power, -22% CD, +25% AoE/Dur & cleanses Poison.',
    manaMult: 1.08,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['sanctuary_heal', 'healing_wave', 'soul_mend_chain', 'bloom_of_renewal', 'consecrated_ground', 'phoenix_rebirth'],
    matchCategories: ['support', 'area']
  },
  perf_radiant: {
    id: 'perf_radiant',
    name: 'Radiant Grace Perfection',
    shortTag: 'P·Light',
    color: '#fef08a',
    description: '★ Perfects Holy/Radiant skills: +25% Pwr & Heal, +1 Proj, +20% AoE/Dur, -18% CD.',
    manaMult: 1.08,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['radiant_bolt', 'aegis_dome', 'celestial_chorus', 'sanctum_rune_circle'],
    matchCategories: ['support', 'core']
  },
  perf_aegis: {
    id: 'perf_aegis',
    name: 'Immutable Ward Perfection',
    shortTag: 'P·Shield',
    color: '#22d3ee',
    description: '★ Perfects Shield/Defense skills: +35% Shield Strength, -24% CD & +25% Duration.',
    manaMult: 1.08,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['kinetic_barrier', 'thorn_aegis_shield', 'elemental_ward_shield', 'sacred_bulwark_shield', 'divine_aegis', 'immortal_sanctum', 'aegis_dome'],
    matchCategories: ['support']
  },
  perf_aura: {
    id: 'perf_aura',
    name: 'Conductor Hymn Perfection',
    shortTag: 'P·Aura',
    color: '#f5d0fe',
    description: '★ Perfects Buff/Aura skills: +35% Duration & Potency, +15% Heal/Shield, -24% CD.',
    manaMult: 1.08,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['banner_of_precision', 'zephyr_hymn', 'celestial_chorus', 'battle_cry_fury', 'arcane_clarity', 'time_dilation', 'vampiric_pact', 'draconic_roar'],
    matchCategories: ['support']
  },
  perf_veil: {
    id: 'perf_veil',
    name: 'Spectral Veil Perfection',
    shortTag: 'P·Veil',
    color: '#cbd5e1',
    description: '★ Perfects Mobility/Stealth/Ward skills: -26% CD, +30% Dur/AoE & +0.25s iFrames.',
    manaMult: 1.06,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['phantom_veil', 'shadow_sanctuary', 'blink_step', 'whirling_dash', 'purify_cleanse', 'truesight_ward', 'sanctuary_tether'],
    matchCategories: ['support', 'core']
  },
  perf_cataclysm: {
    id: 'perf_cataclysm',
    name: 'Cataclysm Core Perfection',
    shortTag: 'P·AoE',
    color: '#fb923c',
    description: '★ Perfects AoE Burst skills: +35% Pwr, +25% AoE Radius & -15% CD.',
    manaMult: 1.14,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['meteor_cataclysm', 'supernova_burst', 'seismic_rupture', 'void_singularity', 'plague_eruption', 'volcanic_cataclysm', 'crypton_nova', 'blood_maelstrom'],
    matchCategories: ['aoe']
  },
  perf_assassin: {
    id: 'perf_assassin',
    name: 'Shadow Edge Perfection',
    shortTag: 'P·Pos',
    color: '#e879f9',
    description: '★ Perfects Positional skills: +38% Pwr, +6% Leech & -18% CD.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['phantom_backstab', 'flank_crescent', 'executioners_lunge', 'orbital_glaives', 'vanguard_impale', 'abyssal_wing_slash'],
    matchCategories: ['positional']
  },
  perf_pyro: {
    id: 'perf_pyro',
    name: 'Pyromancer Ember Perfection',
    shortTag: 'P·Pyro',
    color: '#ff5722',
    description: '★ Perfects Fire skills: +36% Fire Pwr, Ignite, +18% AoE & -14% CD.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['fireball_barrage', 'magma_fissure', 'meteor_cataclysm', 'supernova_burst', 'vaal_supernova', 'volcanic_cataclysm', 'crypton_nova'],
    matchCategories: ['spell', 'aoe']
  },
  perf_glacier: {
    id: 'perf_glacier',
    name: 'Glacier Sovereign Perfection',
    shortTag: 'P·Frost',
    color: '#7dd3fc',
    description: '★ Perfects Cold skills: +34% Cold Pwr, Deep Chill, +22% AoE/Dur & -16% CD.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['glacial_nova', 'frostbolt_volley', 'blizzard_zone', 'starfall_shards', 'vaal_frost_epoch', 'abyssal_wing_slash'],
    matchCategories: ['spell', 'aoe', 'area']
  },
  perf_chaos: {
    id: 'perf_chaos',
    name: 'Void Harbinger Perfection',
    shortTag: 'P·Chaos',
    color: '#c084fc',
    description: '★ Perfects Chaos/Drain skills: +34% Pwr, +8% Leech, +20% AoE & -16% CD.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['chaos_bolt', 'soul_drain_beam', 'arcane_missiles', 'void_singularity', 'abyssal_vortex', 'blood_maelstrom', 'vaal_blood_eclipse'],
    matchCategories: ['spell', 'aoe']
  },
  perf_venom: {
    id: 'perf_venom',
    name: 'Plague Weaver Perfection',
    shortTag: 'P·Venom',
    color: '#22c55e',
    description: '★ Perfects Poison skills: +36% Pwr, +2 Proj, +25% AoE/Dur & -16% CD.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['venom_spires', 'toxic_miasma', 'thorn_bramble_patch', 'plague_eruption'],
    matchCategories: ['spell', 'area']
  },
  perf_zone: {
    id: 'perf_zone',
    name: 'Architect Domain Perfection',
    shortTag: 'P·Zone',
    color: '#2dd4bf',
    description: '★ Perfects Area Zones: +32% Duration, +26% AoE, +22% Pwr/Heal & -16% CD.',
    manaMult: 1.1,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['consecrated_ground', 'blizzard_zone', 'magma_fissure', 'toxic_miasma', 'storm_totem_field', 'abyssal_vortex', 'thorn_bramble_patch', 'sanctum_rune_circle', 'bloom_of_renewal', 'aegis_dome', 'shadow_sanctuary'],
    matchCategories: ['area']
  },
  perf_vaal: {
    id: 'perf_vaal',
    name: 'Vaal Ascendant Perfection',
    shortTag: 'P·Vaal',
    color: '#fb7185',
    description: '★ Perfects Vaal Ultimates: +45% Pwr, +28% AoE/Dur, +6% Leech & -15% Soul Cost.',
    manaMult: 1.0,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 30,
    dismantleValue: 15,
    perfectFor: ['vaal_tempest', 'vaal_supernova', 'vaal_frost_epoch', 'vaal_blood_eclipse', 'vaal_legion_call'],
    matchCategories: ['vaal']
  },
  perf_omni: {
    id: 'perf_omni',
    name: 'Grandmaster Omni Perfection',
    shortTag: 'P·Omni',
    color: '#facc15',
    description: '★ Universal Perfection for ANY skill: +24% Pwr, +18% Heal/Shield, -15% CD, +15% AoE/Dur & +4% Leech.',
    manaMult: 1.08,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 45,
    dismantleValue: 20
  },

  // ---- 28 NEW CATEGORY-MATCHED PERFECT / MASTERY GEMS (4 per Group • Forge: 40 Shards • Dismantle: 18) ----
  // CORE (4)
  perf_core_pierce: {
    id: 'perf_core_pierce',
    name: 'Piercing Talon Perfection',
    shortTag: 'P·Pierce',
    color: '#a3e635',
    description: '★ Core Volley: +2 Proj, +1 Fork, +26% Pwr & -12% CD.',
    manaMult: 1.1,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['split_arrow', 'rain_of_arrows', 'radiant_bolt', 'sharpshooter_ghost_vis', 'longshot_snipe'],
    matchCategories: ['core']
  },
  perf_core_ricochet: {
    id: 'perf_core_ricochet',
    name: 'Chainstorm Core Perfection',
    shortTag: 'P·Bounce',
    color: '#60a5fa',
    description: '★ Core Arc: +3 Chain, +1 Fork, +20% Pwr & applies Shock.',
    manaMult: 1.1,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['arc_shot', 'split_arrow', 'radiant_bolt', 'chain_plasma', 'ricochet_barrage'],
    matchCategories: ['core']
  },
  perf_core_tempo: {
    id: 'perf_core_tempo',
    name: 'Blitz Tempo Perfection',
    shortTag: 'P·Tempo',
    color: '#fde047',
    description: '★ Core Tempo: -28% CD, +22% Pwr & +0.20s Dash iFrames.',
    manaMult: 1.06,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['whirling_dash', 'split_arrow', 'arc_shot', 'sharpshooter_ghost_vis', 'radiant_bolt'],
    matchCategories: ['core']
  },
  perf_core_breaker: {
    id: 'perf_core_breaker',
    name: 'Siege Breaker Perfection',
    shortTag: 'P·Break',
    color: '#fb923c',
    description: '★ Core Heavy: +38% Pwr, +18% AoE & Ignites foes.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['forged_furnace_blast', 'rain_of_arrows', 'split_arrow', 'point_blank_blast', 'cursed_cannon_barrage'],
    matchCategories: ['core']
  },

  // AOE (4)
  perf_aoe_tremor: {
    id: 'perf_aoe_tremor',
    name: 'Tectonic Tremor Perfection',
    shortTag: 'P·Quake',
    color: '#f59e0b',
    description: '★ AoE Rupture: +36% Pwr, +28% AoE, +15% Dur & -14% CD.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['seismic_rupture', 'railmaster_phantom_train', 'meteor_cataclysm', 'supernova_burst', 'volcanic_cataclysm'],
    matchCategories: ['aoe']
  },
  perf_aoe_inferno: {
    id: 'perf_aoe_inferno',
    name: 'Hellfire Core Perfection',
    shortTag: 'P·Inferno',
    color: '#ff4d1a',
    description: '★ AoE Inferno: +40% Fire Pwr, Ignite, +20% AoE & -14% CD.',
    manaMult: 1.14,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['flaming_molten_cleave', 'meteor_cataclysm', 'supernova_burst', 'volcanic_cataclysm', 'crypton_nova', 'cursed_cannon_barrage'],
    matchCategories: ['aoe']
  },
  perf_aoe_siphon: {
    id: 'perf_aoe_siphon',
    name: 'Carnage Siphon Perfection',
    shortTag: 'P·Reave',
    color: '#fb7185',
    description: '★ AoE Blood: +34% Pwr, +10% Leech, +20% AoE & -16% CD.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['blood_maelstrom', 'void_singularity', 'plague_eruption', 'dusk_harmonic_convergence', 'blood_siphon_tendrils'],
    matchCategories: ['aoe']
  },
  perf_aoe_shatter: {
    id: 'perf_aoe_shatter',
    name: 'Rime Shatter Perfection',
    shortTag: 'P·Rime',
    color: '#7dd3fc',
    description: '★ AoE Frost/Storm: +36% Cold Pwr, Deep Chill, +22% AoE/Dur & -16% CD.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['glacial_nova', 'lightning_tempest_ring', 'cold_crystal_barricade', 'dusk_harmonic_convergence'],
    matchCategories: ['aoe']
  },

  // POSITIONAL (4)
  perf_pos_ambush: {
    id: 'perf_pos_ambush',
    name: 'Nightblade Ambush Perfection',
    shortTag: 'P·Ambush',
    color: '#d946ef',
    description: '★ Positional Strike: +44% Pwr, +0.30s iFrames, -20% CD & +6% Leech.',
    manaMult: 1.1,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['phantom_backstab', 'executioners_lunge', 'sharpshooter_ghost_vis', 'abyssal_wing_slash'],
    matchCategories: ['positional']
  },
  perf_pos_sniper: {
    id: 'perf_pos_sniper',
    name: 'Deadeye Caliber Perfection',
    shortTag: 'P·Snipe',
    color: '#facc15',
    description: '★ Positional Shot: +42% Pwr, +2 Proj, +1 Fork & -15% CD.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['longshot_snipe', 'point_blank_blast', 'ricochet_barrage', 'sharpshooter_ghost_vis'],
    matchCategories: ['positional']
  },
  perf_pos_rail: {
    id: 'perf_pos_rail',
    name: 'Iron Railgun Perfection',
    shortTag: 'P·Rail',
    color: '#38bdf8',
    description: '★ Positional Pierce: +38% Pwr, +3 Chain, Shock & -16% CD.',
    manaMult: 1.1,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['vanguard_impale', 'ricochet_barrage', 'longshot_snipe', 'railmaster_phantom_train'],
    matchCategories: ['positional']
  },
  perf_pos_duelist: {
    id: 'perf_pos_duelist',
    name: 'Dusk Duelist Perfection',
    shortTag: 'P·Duel',
    color: '#f472b6',
    description: '★ Positional Flow: +36% Pwr, +8% Leech, -22% CD & +16% AoE.',
    manaMult: 1.08,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['flank_crescent', 'orbital_glaives', 'executioners_lunge', 'abyssal_wing_slash', 'flaming_molten_cleave'],
    matchCategories: ['positional']
  },

  // SPELL (4)
  perf_spell_barrage: {
    id: 'perf_spell_barrage',
    name: 'Arcane Barrage Perfection',
    shortTag: 'P·Barrage',
    color: '#a78bfa',
    description: '★ Spell Volley: +3 Proj, +1 Fork, +26% Pwr & -16% CD.',
    manaMult: 1.14,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['arcane_missiles', 'fireball_barrage', 'frostbolt_volley', 'starfall_shards', 'venom_spires'],
    matchCategories: ['spell']
  },
  perf_spell_conduit: {
    id: 'perf_spell_conduit',
    name: 'Overloaded Conduit Perfection',
    shortTag: 'P·Volt',
    color: '#22d3ee',
    description: '★ Spell Arc: +36% Pwr, +3 Chain, Shock & -20% CD.',
    manaMult: 1.1,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['chain_plasma', 'forged_furnace_blast', 'dusk_harmonic_convergence', 'arcane_missiles'],
    matchCategories: ['spell']
  },
  perf_spell_leech: {
    id: 'perf_spell_leech',
    name: 'Crimson Channel Perfection',
    shortTag: 'P·Siphon',
    color: '#f43f5e',
    description: '★ Spell Drain: +36% Pwr, +12% Leech, +18% AoE & -16% CD.',
    manaMult: 1.1,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['soul_drain_beam', 'blood_siphon_tendrils', 'chaos_bolt', 'dusk_harmonic_convergence'],
    matchCategories: ['spell']
  },
  perf_spell_eclipse: {
    id: 'perf_spell_eclipse',
    name: 'Blight Eclipse Perfection',
    shortTag: 'P·Blight',
    color: '#4ade80',
    description: '★ Spell Affliction: +38% Pwr, Poison, Chill & +22% AoE/Dur.',
    manaMult: 1.12,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['venom_spires', 'bane_venom_brood', 'chaos_bolt', 'frostbolt_volley', 'starfall_shards'],
    matchCategories: ['spell']
  },

  // AREA (4)
  perf_area_domain: {
    id: 'perf_area_domain',
    name: 'Expanded Domain Perfection',
    shortTag: 'P·Expand',
    color: '#2dd4bf',
    description: '★ Area Domain: +38% AoE, +36% Dur, +20% Pwr/Heal & -14% CD.',
    manaMult: 1.1,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['consecrated_ground', 'sanctum_rune_circle', 'abyssal_vortex', 'blizzard_zone', 'magma_fissure'],
    matchCategories: ['area']
  },
  perf_area_tempest: {
    id: 'perf_area_tempest',
    name: 'Stormfield Conduit Perfection',
    shortTag: 'P·Field',
    color: '#38bdf8',
    description: '★ Area Storm: +34% Pwr, Shock, +2 Chain, +30% Dur & -18% CD.',
    manaMult: 1.1,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['storm_totem_field', 'electrode_storm_cloud', 'abyssal_vortex', 'blizzard_zone'],
    matchCategories: ['area']
  },
  perf_area_plague: {
    id: 'perf_area_plague',
    name: 'Rotbloom Domain Perfection',
    shortTag: 'P·Rot',
    color: '#84cc16',
    description: '★ Area Plague: +36% Pwr, Poison, +32% Dur, +26% AoE & -16% CD.',
    manaMult: 1.1,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['toxic_miasma', 'thorn_bramble_patch', 'bane_venom_brood', 'magma_fissure'],
    matchCategories: ['area']
  },
  perf_area_bastion: {
    id: 'perf_area_bastion',
    name: 'Sanctified Bastion Perfection',
    shortTag: 'P·Bastion',
    color: '#5eead4',
    description: '★ Area Ward: +34% Heal/Shield, +35% Dur, +24% AoE, -20% CD & Cleanse Poison.',
    manaMult: 1.08,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['cold_crystal_barricade', 'aegis_dome', 'bloom_of_renewal', 'shadow_sanctuary', 'consecrated_ground', 'sanctum_rune_circle'],
    matchCategories: ['area']
  },

  // SUPPORT (4)
  perf_sup_grace: {
    id: 'perf_sup_grace',
    name: 'Overflowing Grace Perfection',
    shortTag: 'P·Grace',
    color: '#4ade80',
    description: '★ Support Heal: +46% Heal, +24% Shield, +25% Dur, -22% CD & Cleanse Poison.',
    manaMult: 1.06,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['sanctuary_heal', 'healing_wave', 'soul_mend_chain', 'bloom_of_renewal', 'phoenix_rebirth'],
    matchCategories: ['support']
  },
  perf_sup_citadel: {
    id: 'perf_sup_citadel',
    name: 'Aegis Citadel Perfection',
    shortTag: 'P·Citadel',
    color: '#06b6d4',
    description: '★ Support Shield: +45% Shield, +35% Dur, +20% AoE & -26% CD.',
    manaMult: 1.06,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['kinetic_barrier', 'thorn_aegis_shield', 'elemental_ward_shield', 'sacred_bulwark_shield', 'divine_aegis', 'immortal_sanctum', 'aegis_dome'],
    matchCategories: ['support']
  },
  perf_sup_anthem: {
    id: 'perf_sup_anthem',
    name: 'Warlord Anthem Perfection',
    shortTag: 'P·Anthem',
    color: '#f9a8d4',
    description: '★ Support Aura: +40% Dur, +25% Heal/Shield, +20% AoE & -26% CD.',
    manaMult: 1.06,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['banner_of_precision', 'zephyr_hymn', 'celestial_chorus', 'battle_cry_fury', 'arcane_clarity', 'time_dilation', 'vampiric_pact', 'draconic_roar'],
    matchCategories: ['support']
  },
  perf_sup_eclipse: {
    id: 'perf_sup_eclipse',
    name: 'Umbral Covenant Perfection',
    shortTag: 'P·Covenant',
    color: '#cbd5e1',
    description: '★ Support Ward/Veil: +32% Dur/AoE, -28% CD, +0.35s iFrames & Cleanse Poison.',
    manaMult: 1.05,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['phantom_veil', 'shadow_sanctuary', 'blink_step', 'purify_cleanse', 'truesight_ward', 'sanctuary_tether'],
    matchCategories: ['support']
  },

  // VAAL (4)
  perf_vaal_harvest: {
    id: 'perf_vaal_harvest',
    name: 'Soul Harvest Perfection',
    shortTag: 'P·Harvest',
    color: '#fb7185',
    description: '★ Vaal Soul: -30% Soul Cost, +38% Pwr, +22% AoE & +8% Leech.',
    manaMult: 1.0,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['vaal_tempest', 'vaal_supernova', 'vaal_frost_epoch', 'vaal_blood_eclipse', 'vaal_legion_call'],
    matchCategories: ['vaal']
  },
  perf_vaal_cataclysm: {
    id: 'perf_vaal_cataclysm',
    name: 'Apocalypse Seal Perfection',
    shortTag: 'P·Seal',
    color: '#f97316',
    description: '★ Vaal Burst: +52% Pwr, +34% AoE, Ignite & Shock.',
    manaMult: 1.0,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['vaal_supernova', 'vaal_tempest', 'vaal_blood_eclipse'],
    matchCategories: ['vaal']
  },
  perf_vaal_epoch: {
    id: 'perf_vaal_epoch',
    name: 'Timeless Epoch Perfection',
    shortTag: 'P·Epoch',
    color: '#67e8f9',
    description: '★ Vaal Duration: +46% Dur, +36% Pwr, +26% AoE & Deep Chill.',
    manaMult: 1.0,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['vaal_frost_epoch', 'vaal_legion_call', 'vaal_tempest'],
    matchCategories: ['vaal']
  },
  perf_vaal_ascend: {
    id: 'perf_vaal_ascend',
    name: 'Avatar Ascension Perfection',
    shortTag: 'P·Avatar',
    color: '#fde047',
    description: '★ Vaal Sustain: +44% Pwr, +36% Heal/Shield, +12% Leech & -20% Soul Cost.',
    manaMult: 1.0,
    appliesTo: 'all',
    tier: 'mastery',
    shardCost: 40,
    dismantleValue: 18,
    perfectFor: ['vaal_legion_call', 'vaal_blood_eclipse', 'vaal_supernova', 'vaal_frost_epoch', 'vaal_tempest'],
    matchCategories: ['vaal']
  },

  // ---- 7 OP MYTHICAL GEMS (1 per Group • Un-Nerfed • Forge: 250–350 Shards • Dismantle: 100–140) ----
  myth_core_eclipse: {
    id: 'myth_core_eclipse',
    name: 'Eclipse Overdrive',
    shortTag: 'M·Eclipse',
    color: '#ff9d2e',
    description: '✧ MYTHICAL CORE: +85% Pwr, +4 Proj, +3 Chain, +2 Fork, -32% CD, Tri-Element & refunds 25% Mana on cast!',
    manaMult: 0.9,
    appliesTo: 'all',
    tier: 'mythical',
    shardCost: 250,
    dismantleValue: 100,
    perfectFor: ['split_arrow', 'arc_shot', 'whirling_dash', 'rain_of_arrows', 'radiant_bolt', 'sharpshooter_ghost_vis', 'forged_furnace_blast'],
    matchCategories: ['core']
  },
  myth_aoe_supernova: {
    id: 'myth_aoe_supernova',
    name: 'Worldbreaker Singularity',
    shortTag: 'M·Nova',
    color: '#ff3b5c',
    description: '✧ MYTHICAL AOE: +110% Pwr, +48% AoE, -28% CD, +12% Leech, Tri-Element & spawns a delayed Meteor Echo Blast!',
    manaMult: 0.92,
    appliesTo: 'all',
    tier: 'mythical',
    shardCost: 280,
    dismantleValue: 112,
    perfectFor: ['meteor_cataclysm', 'glacial_nova', 'blood_maelstrom', 'supernova_burst', 'seismic_rupture', 'void_singularity', 'lightning_tempest_ring', 'plague_eruption', 'volcanic_cataclysm', 'crypton_nova', 'railmaster_phantom_train', 'flaming_molten_cleave', 'cursed_cannon_barrage', 'dusk_harmonic_convergence'],
    matchCategories: ['aoe']
  },
  myth_pos_phantom: {
    id: 'myth_pos_phantom',
    name: 'Dimensional Reaper',
    shortTag: 'M·Reap',
    color: '#e879f9',
    description: '✧ MYTHICAL POSITIONAL: +105% Pwr, +3 Proj, +2 Fork, +3 Chain, -34% CD, +14% Leech, +0.55s iFrames & Ghost Phase!',
    manaMult: 0.9,
    appliesTo: 'all',
    tier: 'mythical',
    shardCost: 260,
    dismantleValue: 104,
    perfectFor: ['phantom_backstab', 'longshot_snipe', 'point_blank_blast', 'flank_crescent', 'executioners_lunge', 'orbital_glaives', 'ricochet_barrage', 'vanguard_impale', 'abyssal_wing_slash', 'sharpshooter_ghost_vis'],
    matchCategories: ['positional']
  },
  myth_spell_archmage: {
    id: 'myth_spell_archmage',
    name: 'Archmage Convergence',
    shortTag: 'M·Arch',
    color: '#38f5ff',
    description: '✧ MYTHICAL SPELL: +100% Pwr, +3 Proj, +4 Chain, +2 Fork, -32% CD, Quad-Element, +10% Leech & refunds 35% Mana!',
    manaMult: 0.85,
    appliesTo: 'all',
    tier: 'mythical',
    shardCost: 280,
    dismantleValue: 112,
    perfectFor: ['fireball_barrage', 'frostbolt_volley', 'arcane_missiles', 'chaos_bolt', 'chain_plasma', 'soul_drain_beam', 'starfall_shards', 'venom_spires', 'blood_siphon_tendrils', 'bane_venom_brood', 'dusk_harmonic_convergence', 'forged_furnace_blast'],
    matchCategories: ['spell']
  },
  myth_area_genesis: {
    id: 'myth_area_genesis',
    name: 'Sanctum of Genesis',
    shortTag: 'M·Genesis',
    color: '#34f5b5',
    description: '✧ MYTHICAL AREA: +80% Pwr & Heal/Shield, +55% AoE, +75% Dur, -32% CD, Cleanse All & Echo Sanctum Blast!',
    manaMult: 0.9,
    appliesTo: 'all',
    tier: 'mythical',
    shardCost: 270,
    dismantleValue: 108,
    perfectFor: ['consecrated_ground', 'blizzard_zone', 'magma_fissure', 'toxic_miasma', 'storm_totem_field', 'abyssal_vortex', 'thorn_bramble_patch', 'sanctum_rune_circle', 'electrode_storm_cloud', 'cold_crystal_barricade', 'bloom_of_renewal', 'aegis_dome', 'shadow_sanctuary'],
    matchCategories: ['area']
  },
  myth_support_seraph: {
    id: 'myth_support_seraph',
    name: 'Seraphim Apotheosis',
    shortTag: 'M·Seraph',
    color: '#fff176',
    description: '✧ MYTHICAL SUPPORT: +110% Heal & Shield, +70% Dur, +45% AoE, -38% CD, Cleanse All, Haste & 1.4s Divine Halo!',
    manaMult: 0.88,
    appliesTo: 'all',
    tier: 'mythical',
    shardCost: 280,
    dismantleValue: 112,
    perfectFor: ['divine_aegis', 'healing_wave', 'purify_cleanse', 'battle_cry_fury', 'arcane_clarity', 'blink_step', 'time_dilation', 'vampiric_pact', 'sanctuary_heal', 'bloom_of_renewal', 'soul_mend_chain', 'aegis_dome', 'banner_of_precision', 'zephyr_hymn', 'celestial_chorus', 'kinetic_barrier', 'thorn_aegis_shield', 'elemental_ward_shield', 'sacred_bulwark_shield', 'truesight_ward', 'sanctuary_tether', 'phantom_veil', 'shadow_sanctuary', 'immortal_sanctum', 'draconic_roar', 'phoenix_rebirth'],
    matchCategories: ['support']
  },
  myth_vaal_sovereign: {
    id: 'myth_vaal_sovereign',
    name: 'Sovereign of Eternity',
    shortTag: 'M·Sovrgn',
    color: '#ff66e5',
    description: '✧ MYTHICAL VAAL: +135% Pwr, +60% AoE, +75% Dur, -42% Souls, +15% Leech, 1.2s Divine Halo & cuts ALL skill CDs by 50%!',
    manaMult: 0.85,
    appliesTo: 'all',
    tier: 'mythical',
    shardCost: 350,
    dismantleValue: 140,
    perfectFor: ['vaal_tempest', 'vaal_supernova', 'vaal_frost_epoch', 'vaal_blood_eclipse', 'vaal_legion_call'],
    matchCategories: ['vaal']
  }
};

export const ALL_SUPPORT_GEM_IDS: SupportGemId[] = Object.keys(SUPPORT_GEMS) as SupportGemId[];
export const STANDARD_SUPPORT_GEM_IDS: SupportGemId[] = ALL_SUPPORT_GEM_IDS.filter((id) => SUPPORT_GEMS[id].tier !== 'mastery' && SUPPORT_GEMS[id].tier !== 'mythical');
export const MASTERY_SUPPORT_GEM_IDS: SupportGemId[] = ALL_SUPPORT_GEM_IDS.filter((id) => SUPPORT_GEMS[id].tier === 'mastery');
export const MYTHICAL_SUPPORT_GEM_IDS: SupportGemId[] = ALL_SUPPORT_GEM_IDS.filter((id) => SUPPORT_GEMS[id].tier === 'mythical');

export function gemAppliesToSkill(gem: SupportGemDef | undefined, skillId: SkillId): boolean {
  if (!gem) return false;
  return gem.appliesTo === 'all' || gem.appliesTo.includes(skillId);
}

export function isPerfectGemForSkill(skillId: SkillId, gemId: SupportGemId): boolean {
  const gem = SUPPORT_GEMS[gemId];
  if (!gem) return false;
  return gemId === 'perf_omni' || !!gem.perfectFor?.includes(skillId);
}

export function rollDropGemId(isBossOrChest: boolean): SupportGemId {
  if (isBossOrChest && Math.random() < 0.008) {
    return MYTHICAL_SUPPORT_GEM_IDS[Math.floor(Math.random() * MYTHICAL_SUPPORT_GEM_IDS.length)];
  }
  const masteryChance = isBossOrChest ? 0.34 : 0.16;
  if (Math.random() < masteryChance) {
    return MASTERY_SUPPORT_GEM_IDS[Math.floor(Math.random() * MASTERY_SUPPORT_GEM_IDS.length)];
  }
  return STANDARD_SUPPORT_GEM_IDS[Math.floor(Math.random() * STANDARD_SUPPORT_GEM_IDS.length)];
}

export interface GemProjectileVisual {
  gemStyle: GemProjStyle;
  color: string;
  core: string;
  accent: string;
}

const GEM_PROJ_VISUALS: Record<SupportGemId, GemProjectileVisual> = {
  added_fire:     { gemStyle: 'flame',        color: '#ff6a1a', core: '#fff0a6', accent: '#ff2e00' },
  perf_pyro:      { gemStyle: 'solar_flame',  color: '#ff3d00', core: '#fff7c2', accent: '#facc15' },
  perf_cataclysm: { gemStyle: 'magma',        color: '#f97316', core: '#fde047', accent: '#b91c1c' },
  chain:          { gemStyle: 'spark',        color: '#38bdf8', core: '#e0f2fe', accent: '#7dd3fc' },
  perf_tempest:   { gemStyle: 'spark_arc',    color: '#60a5fa', core: '#f8fafc', accent: '#c084fc' },
  hypothermia:    { gemStyle: 'frost',        color: '#67e8f9', core: '#ffffff', accent: '#0ea5e9' },
  perf_glacier:   { gemStyle: 'frost_nova',   color: '#38bdf8', core: '#e0f2fe', accent: '#bae6fd' },
  perf_venom:     { gemStyle: 'poison',       color: '#4ade80', core: '#ecfccb', accent: '#15803d' },
  gmp:            { gemStyle: 'gale',         color: '#34d399', core: '#ecfdf5', accent: '#059669' },
  fork:           { gemStyle: 'prism',        color: '#2dd4bf', core: '#f0fdfa', accent: '#5eead4' },
  perf_volley:    { gemStyle: 'sparkle_gold', color: '#fde047', core: '#fffbeb', accent: '#f59e0b' },
  life_leech:     { gemStyle: 'blood',        color: '#f43f5e', core: '#ffe4e6', accent: '#9f1239' },
  perf_chaos:     { gemStyle: 'void',         color: '#c084fc', core: '#fae8ff', accent: '#6b21a8' },
  perf_assassin:  { gemStyle: 'shadow',       color: '#e879f9', core: '#fdf4ff', accent: '#581c87' },
  faster_attacks: { gemStyle: 'sparkle_gold', color: '#facc15', core: '#fefce8', accent: '#eab308' },
  conc_area:      { gemStyle: 'void',         color: '#d8b4fe', core: '#faf5ff', accent: '#9333ea' },
  perf_sanctuary: { gemStyle: 'holy',         color: '#4ade80', core: '#dcfce7', accent: '#fef08a' },
  perf_radiant:   { gemStyle: 'holy',         color: '#fef08a', core: '#ffffff', accent: '#fbbf24' },
  perf_aegis:     { gemStyle: 'frost',        color: '#22d3ee', core: '#ecfeff', accent: '#0284c7' },
  perf_aura:      { gemStyle: 'sparkle_gold', color: '#f5d0fe', core: '#ffffff', accent: '#fde68a' },
  perf_veil:      { gemStyle: 'shadow',       color: '#cbd5e1', core: '#f8fafc', accent: '#64748b' },
  perf_zone:      { gemStyle: 'prism',        color: '#2dd4bf', core: '#ccfbf1', accent: '#0d9488' },
  perf_vaal:      { gemStyle: 'solar_flame',  color: '#fb7185', core: '#fef08a', accent: '#dc2626' },
  perf_omni:      { gemStyle: 'omni',         color: '#facc15', core: '#ffffff', accent: '#38bdf8' },
  perf_core_pierce:    { gemStyle: 'gale',         color: '#a3e635', core: '#f7fee7', accent: '#4d7c0f' },
  perf_core_ricochet:  { gemStyle: 'spark_arc',    color: '#60a5fa', core: '#eff6ff', accent: '#2563eb' },
  perf_core_tempo:     { gemStyle: 'sparkle_gold', color: '#fde047', core: '#fefce8', accent: '#eab308' },
  perf_core_breaker:   { gemStyle: 'flame',        color: '#fb923c', core: '#fff7ed', accent: '#c2410c' },
  perf_aoe_tremor:     { gemStyle: 'magma',        color: '#f59e0b', core: '#fef3c7', accent: '#92400e' },
  perf_aoe_inferno:    { gemStyle: 'solar_flame',  color: '#ff4d1a', core: '#fffbeb', accent: '#991b1b' },
  perf_aoe_siphon:     { gemStyle: 'blood',        color: '#fb7185', core: '#ffe4e6', accent: '#881337' },
  perf_aoe_shatter:    { gemStyle: 'frost_nova',   color: '#7dd3fc', core: '#f0f9ff', accent: '#0369a1' },
  perf_pos_ambush:     { gemStyle: 'shadow',       color: '#d946ef', core: '#fdf4ff', accent: '#701a75' },
  perf_pos_sniper:     { gemStyle: 'sparkle_gold', color: '#facc15', core: '#fefce8', accent: '#a16207' },
  perf_pos_rail:       { gemStyle: 'spark_arc',    color: '#38bdf8', core: '#f0f9ff', accent: '#0284c7' },
  perf_pos_duelist:    { gemStyle: 'blood',        color: '#f472b6', core: '#fdf2f8', accent: '#9d174d' },
  perf_spell_barrage:  { gemStyle: 'void',         color: '#a78bfa', core: '#f5f3ff', accent: '#5b21b6' },
  perf_spell_conduit:  { gemStyle: 'spark_arc',    color: '#22d3ee', core: '#ecfeff', accent: '#0e7490' },
  perf_spell_leech:    { gemStyle: 'blood',        color: '#f43f5e', core: '#ffe4e6', accent: '#9f1239' },
  perf_spell_eclipse:  { gemStyle: 'poison',       color: '#4ade80', core: '#f0fdf4', accent: '#166534' },
  perf_area_domain:    { gemStyle: 'prism',        color: '#2dd4bf', core: '#f0fdfa', accent: '#115e59' },
  perf_area_tempest:   { gemStyle: 'spark_arc',    color: '#38bdf8', core: '#e0f2fe', accent: '#075985' },
  perf_area_plague:    { gemStyle: 'poison',       color: '#84cc16', core: '#f7fee7', accent: '#3f6212' },
  perf_area_bastion:   { gemStyle: 'frost',        color: '#5eead4', core: '#f0fdfa', accent: '#0f766e' },
  perf_sup_grace:      { gemStyle: 'holy',         color: '#4ade80', core: '#f0fdf4', accent: '#fef08a' },
  perf_sup_citadel:    { gemStyle: 'frost',        color: '#06b6d4', core: '#ecfeff', accent: '#155e75' },
  perf_sup_anthem:     { gemStyle: 'sparkle_gold', color: '#f9a8d4', core: '#ffffff', accent: '#fde047' },
  perf_sup_eclipse:    { gemStyle: 'shadow',       color: '#cbd5e1', core: '#f8fafc', accent: '#475569' },
  perf_vaal_harvest:   { gemStyle: 'blood',        color: '#fb7185', core: '#fef08a', accent: '#881337' },
  perf_vaal_cataclysm: { gemStyle: 'solar_flame',  color: '#f97316', core: '#fffbeb', accent: '#9a3412' },
  perf_vaal_epoch:     { gemStyle: 'frost_nova',   color: '#67e8f9', core: '#ffffff', accent: '#0e7490' },
  perf_vaal_ascend:    { gemStyle: 'holy',         color: '#fde047', core: '#ffffff', accent: '#f59e0b' },
  myth_core_eclipse:   { gemStyle: 'omni',         color: '#ff9d2e', core: '#ffffff', accent: '#38bdf8' },
  myth_aoe_supernova:  { gemStyle: 'solar_flame',  color: '#ff3b5c', core: '#fef08a', accent: '#a855f7' },
  myth_pos_phantom:    { gemStyle: 'void',         color: '#e879f9', core: '#ffffff', accent: '#38bdf8' },
  myth_spell_archmage: { gemStyle: 'omni',         color: '#38f5ff', core: '#ffffff', accent: '#ff66e5' },
  myth_area_genesis:   { gemStyle: 'holy',         color: '#34f5b5', core: '#ffffff', accent: '#fde047' },
  myth_support_seraph: { gemStyle: 'holy',         color: '#fff176', core: '#ffffff', accent: '#38f5ff' },
  myth_vaal_sovereign: { gemStyle: 'omni',         color: '#ff66e5', core: '#ffffff', accent: '#fde047' }
};

// Priority picks the most visually expressive linked gem so elemental/mastery styles shine clearly!
const GEM_STYLE_PRIORITY: SupportGemId[] = [
  'myth_vaal_sovereign', 'myth_spell_archmage', 'myth_aoe_supernova', 'myth_core_eclipse',
  'myth_pos_phantom', 'myth_area_genesis', 'myth_support_seraph',
  'perf_omni', 'perf_vaal_cataclysm', 'perf_vaal_epoch', 'perf_vaal_ascend', 'perf_vaal_harvest', 'perf_vaal',
  'perf_aoe_inferno', 'perf_aoe_shatter', 'perf_aoe_siphon', 'perf_aoe_tremor',
  'perf_spell_eclipse', 'perf_spell_conduit', 'perf_spell_leech', 'perf_spell_barrage',
  'perf_pos_ambush', 'perf_pos_sniper', 'perf_pos_rail', 'perf_pos_duelist',
  'perf_core_breaker', 'perf_core_ricochet', 'perf_core_pierce', 'perf_core_tempo',
  'perf_area_plague', 'perf_area_tempest', 'perf_area_bastion', 'perf_area_domain',
  'perf_sup_grace', 'perf_sup_citadel', 'perf_sup_anthem', 'perf_sup_eclipse',
  'perf_pyro', 'perf_venom', 'perf_tempest', 'perf_glacier',
  'perf_chaos', 'perf_assassin', 'perf_cataclysm', 'perf_volley', 'perf_radiant', 'perf_sanctuary',
  'perf_aegis', 'perf_aura', 'perf_veil', 'perf_zone',
  'added_fire', 'hypothermia', 'chain', 'life_leech', 'fork', 'conc_area', 'gmp', 'faster_attacks'
];

export function resolveGemProjectileVisual(gems: SupportGemId[]): GemProjectileVisual | null {
  if (!gems || gems.length === 0) return null;
  for (const gid of GEM_STYLE_PRIORITY) {
    if (gems.includes(gid)) return GEM_PROJ_VISUALS[gid];
  }
  return GEM_PROJ_VISUALS[gems[0]] ?? null;
}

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

const SUPPORT_BASES: Record<EquipSlot, { name: string; minLv: number; stat: StatKey; base: number; scale: number; icon: string }[]> = {
  weapon: [
    { name: 'Acolyte Staff', minLv: 1, stat: 'healPower', base: 18, scale: 2.4, icon: 'slot_weapon' },
    { name: 'Sanctum Scepter', minLv: 4, stat: 'healPower', base: 26, scale: 2.9, icon: 'slot_weapon' },
    { name: 'Seraphic Censer', minLv: 8, stat: 'healPower', base: 36, scale: 3.4, icon: 'slot_weapon' },
    { name: 'Astral Relic Staff', minLv: 12, stat: 'healPower', base: 46, scale: 4.0, icon: 'slot_weapon' }
  ],
  armor: [
    { name: 'Cleric Vestments', minLv: 1, stat: 'shieldPower', base: 20, scale: 2.5, icon: 'slot_armor' },
    { name: 'Aegis Robes', minLv: 5, stat: 'shieldPower', base: 32, scale: 3.2, icon: 'slot_armor' },
    { name: 'Celestial Raiment', minLv: 10, stat: 'shieldPower', base: 46, scale: 3.8, icon: 'slot_armor' }
  ],
  helm: [
    { name: 'Oracle Circlet', minLv: 1, stat: 'auraEffect', base: 14, scale: 1.8, icon: 'slot_helm' },
    { name: 'Halo Diadem', minLv: 6, stat: 'auraEffect', base: 24, scale: 2.4, icon: 'slot_helm' },
    { name: 'Seraphim Crown', minLv: 12, stat: 'auraEffect', base: 36, scale: 3.0, icon: 'slot_helm' }
  ],
  boots: [
    { name: 'Pilgrim Sandals', minLv: 1, stat: 'moveSpeed', base: 10, scale: 1.0, icon: 'slot_boots' },
    { name: 'Zephyr Slippers', minLv: 6, stat: 'moveSpeed', base: 16, scale: 1.2, icon: 'slot_boots' },
    { name: 'Astral Treads', minLv: 12, stat: 'moveSpeed', base: 24, scale: 1.4, icon: 'slot_boots' }
  ],
  ring: [
    { name: 'Moonstone Band', minLv: 1, stat: 'manaRegen', base: 4, scale: 0.7, icon: 'slot_ring' },
    { name: 'Beacon Ring', minLv: 5, stat: 'threatWard', base: 12, scale: 1.3, icon: 'slot_ring' },
    { name: 'Sanctified Signet', minLv: 11, stat: 'healPower', base: 18, scale: 2.0, icon: 'slot_ring' }
  ],
  amulet: [
    { name: 'Talisman of Grace', minLv: 1, stat: 'cooldownRed', base: 8, scale: 0.7, icon: 'slot_amulet' },
    { name: 'Heart of Sanctuary', minLv: 6, stat: 'auraEffect', base: 18, scale: 1.8, icon: 'slot_amulet' },
    { name: 'Prism of Dawn', minLv: 12, stat: 'shieldPower', base: 28, scale: 2.4, icon: 'slot_amulet' }
  ]
};

const SUPPORT_AFFIX_POOL: AffixDef[] = [
  { stat: 'healPower', min: 10, max: 22, scalePerLv: 1.8, prefix: 'Restorative', format: (v) => `+${v}% Healing Power` },
  { stat: 'shieldPower', min: 10, max: 24, scalePerLv: 1.9, prefix: 'Aegis', format: (v) => `+${v}% Shield Strength` },
  { stat: 'auraEffect', min: 8, max: 18, scalePerLv: 1.3, prefix: 'Radiant', format: (v) => `+${v}% Aura Potency` },
  { stat: 'threatWard', min: 8, max: 18, scalePerLv: 1.2, suffix: 'of True Sight', format: (v) => `+${v}% Threat Ward` },
  { stat: 'cooldownRed', min: 5, max: 12, scalePerLv: 0.5, suffix: 'of Clarity', format: (v) => `+${v}% Cooldown Reduction` },
  { stat: 'maxMana', min: 16, max: 32, scalePerLv: 3.0, prefix: 'Sanctified', format: (v) => `+${v} to Maximum Mana` },
  { stat: 'manaRegen', min: 3, max: 7, scalePerLv: 0.6, suffix: 'of Devotion', format: (v) => `+${v} Mana Regen / sec` },
  { stat: 'maxHp', min: 16, max: 32, scalePerLv: 3.8, prefix: 'Blessed', format: (v) => `+${v} to Maximum Life` },
  { stat: 'eleResist', min: 8, max: 16, scalePerLv: 1.3, suffix: 'of Warding', format: (v) => `+${v}% Elemental Resistance` },
  { stat: 'aoeScale', min: 8, max: 18, scalePerLv: 1.0, suffix: 'of Expansion', format: (v) => `+${v}% Aura & Area Radius` },
  { stat: 'moveSpeed', min: 6, max: 13, scalePerLv: 0.6, suffix: 'of the Zephyr', format: (v) => `+${v}% Movement Speed` },
  { stat: 'armor', min: 12, max: 26, scalePerLv: 2.6, prefix: 'Wardbound', format: (v) => `+${v} to Armour` },
  { stat: 'lifeRegen', min: 3, max: 8, scalePerLv: 0.7, suffix: 'of Mending', format: (v) => `+${v} Life Regen / sec` },
  { stat: 'lightDmg', min: 5, max: 11, scalePerLv: 1.4, prefix: 'Solar', format: (v) => `+${v} Holy/Light Damage` }
];

const SUPPORT_UNIQUE_ITEMS: UniqueTemplate[] = [
  {
    name: 'Caduceus of Dawn', baseName: 'Seraphic Staff', slot: 'weapon', minLv: 1, iconKey: 'slot_weapon',
    implicit: { stat: 'healPower', value: 38, label: '+38% Healing Power' },
    affixes: [
      { stat: 'lightDmg', value: 24, label: '+24 Holy/Light Damage' },
      { stat: 'cooldownRed', value: 16, label: '+16% Cooldown Reduction' },
      { stat: 'auraEffect', value: 22, label: '+22% Aura Potency' }
    ],
    flavor: 'Where the dawn touches earth, every wound closes.'
  },
  {
    name: 'Aegis of the Unseen', baseName: 'Veilbound Robes', slot: 'armor', minLv: 2, iconKey: 'slot_armor',
    implicit: { stat: 'shieldPower', value: 45, label: '+45% Shield Strength' },
    affixes: [
      { stat: 'maxHp', value: 80, label: '+80 to Maximum Life' },
      { stat: 'threatWard', value: 28, label: '+28% Threat Ward' },
      { stat: 'eleResist', value: 32, label: '+32% Elemental Resistance' }
    ],
    flavor: 'Woven from sanctuary mist that blinds the searching eye.'
  },
  {
    name: 'Halo of True Sight', baseName: 'Oracle Diadem', slot: 'helm', minLv: 3, iconKey: 'slot_helm',
    implicit: { stat: 'auraEffect', value: 32, label: '+32% Aura Potency' },
    affixes: [
      { stat: 'threatWard', value: 35, label: '+35% Threat Ward' },
      { stat: 'manaRegen', value: 8, label: '+8 Mana Regen / sec' },
      { stat: 'maxMana', value: 55, label: '+55 to Maximum Mana' }
    ],
    flavor: 'Neither darkness nor blood-eye stare can pierce its vow.'
  },
  {
    name: 'Veilstep Slippers', baseName: 'Phantom Treads', slot: 'boots', minLv: 3, iconKey: 'slot_boots',
    implicit: { stat: 'moveSpeed', value: 24, label: '+24% Movement Speed' },
    affixes: [
      { stat: 'cooldownRed', value: 14, label: '+14% Cooldown Reduction' },
      { stat: 'threatWard', value: 20, label: '+20% Threat Ward' },
      { stat: 'lifeRegen', value: 7, label: '+7 Life Regen / sec' }
    ],
    flavor: 'Walk past monsters like a whispered memory.'
  },
  {
    name: 'Signet of Eternal Vow', baseName: 'Sanctified Band', slot: 'ring', minLv: 4, iconKey: 'slot_ring',
    implicit: { stat: 'healPower', value: 26, label: '+26% Healing Power' },
    affixes: [
      { stat: 'shieldPower', value: 26, label: '+26% Shield Strength' },
      { stat: 'manaRegen', value: 6, label: '+6 Mana Regen / sec' },
      { stat: 'aoeScale', value: 18, label: '+18% Aura & Area Radius' }
    ],
    flavor: 'Two hearts linked by oath share one shield.'
  },
  {
    name: 'Prism of the Watchful Eye', baseName: 'Beacon Amulet', slot: 'amulet', minLv: 5, iconKey: 'slot_amulet',
    implicit: { stat: 'threatWard', value: 30, label: '+30% Threat Ward' },
    affixes: [
      { stat: 'auraEffect', value: 28, label: '+28% Aura Potency' },
      { stat: 'cooldownRed', value: 15, label: '+15% Cooldown Reduction' },
      { stat: 'eleResist', value: 28, label: '+28% Elemental Resistance' }
    ],
    flavor: 'Turns the gaze of totems back upon the stone.'
  },
  {
    name: 'Censer of Haste', baseName: 'Blessed Scepter', slot: 'weapon', minLv: 6, iconKey: 'slot_weapon',
    implicit: { stat: 'healPower', value: 48, label: '+48% Healing Power' },
    affixes: [
      { stat: 'attackSpeed', value: 28, label: '+28% Attack/Cast Speed' },
      { stat: 'moveSpeed', value: 16, label: '+16% Movement Speed' },
      { stat: 'cooldownRed', value: 18, label: '+18% Cooldown Reduction' }
    ],
    flavor: 'Incense drifting like wind carries allies out of peril.'
  },
  {
    name: 'Bulwark of the Dawnkeeper', baseName: 'Astral Raiment', slot: 'armor', minLv: 8, iconKey: 'slot_armor',
    implicit: { stat: 'shieldPower', value: 62, label: '+62% Shield Strength' },
    affixes: [
      { stat: 'armor', value: 90, label: '+90 to Armour' },
      { stat: 'maxHp', value: 120, label: '+120 to Maximum Life' },
      { stat: 'auraEffect', value: 25, label: '+25% Aura Potency' }
    ],
    flavor: 'No darkness outlasts a keeper who refuses to kneel.'
  }
];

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
    case 'healPower': return `+${val}% Healing Power`;
    case 'shieldPower': return `+${val}% Shield Strength`;
    case 'auraEffect': return `+${val}% Aura Potency`;
    case 'threatWard': return `+${val}% Threat Ward`;
    case 'manaRegen': return `+${val} Mana Regen / sec`;
    case 'cooldownRed': return `+${val}% Cooldown Reduction`;
    default: return `+${val} ${stat}`;
  }
}

export function rollAffixes(
  level: number,
  count: number,
  characterClass: CharacterClass = 'damage_dealer'
): { affixes: ItemAffix[]; prefix?: string; suffix?: string } {
  const pool = [...(characterClass === 'support' ? SUPPORT_AFFIX_POOL : AFFIX_POOL)];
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

export function generateItem(
  level: number,
  forcedRarity?: ItemRarity,
  forcedSlot?: EquipSlot,
  characterClass: CharacterClass = 'damage_dealer'
): EquipmentItem {
  const rRoll = Math.random();
  let rarity: ItemRarity = forcedRarity ?? 'normal';
  if (!forcedRarity) {
    if (rRoll < 0.045) rarity = 'unique';
    else if (rRoll < 0.24) rarity = 'rare';
    else if (rRoll < 0.62) rarity = 'magic';
    else rarity = 'normal';
  }

  if (rarity === 'unique') {
    const uPool = characterClass === 'support' ? SUPPORT_UNIQUE_ITEMS : UNIQUE_ITEMS;
    const candidates = uPool.filter((u) => u.minLv <= Math.max(1, level + 2));
    const u = candidates[Math.floor(Math.random() * candidates.length)] ?? uPool[0];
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
      flavor: u.flavor,
      itemClass: characterClass
    };
  }

  const slots: EquipSlot[] = ['weapon', 'armor', 'helm', 'boots', 'ring', 'amulet'];
  const slot = forcedSlot ?? slots[Math.floor(Math.random() * slots.length)];
  const baseTable = characterClass === 'support' ? SUPPORT_BASES : BASES;
  const baseChoices = baseTable[slot].filter((b) => b.minLv <= Math.max(1, level + 1));
  const baseDef = baseChoices[baseChoices.length - 1] ?? baseTable[slot][0];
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
      affixes: [],
      itemClass: characterClass
    };
  }

  const count = rarity === 'magic' ? randInt(1, 2) : randInt(3, 4);
  const rolled = rollAffixes(level, count, characterClass);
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
    affixes: rolled.affixes,
    itemClass: characterClass
  };
}

export function applyCurrencyToItem(item: EquipmentItem, currency: CurrencyType): { ok: boolean; msg: string } {
  if (item.rarity === 'unique') {
    return { ok: false, msg: 'Unique items cannot be modified by orbs.' };
  }
  const itemCls: CharacterClass = item.itemClass === 'support' ? 'support' : 'damage_dealer';
  if (currency === 'transmutation') {
    if (item.rarity !== 'normal') return { ok: false, msg: 'Requires a Normal (white) item.' };
    const rolled = rollAffixes(item.level, randInt(1, 2), itemCls);
    item.rarity = 'magic';
    item.affixes = rolled.affixes;
    item.name = `${rolled.prefix ? rolled.prefix + ' ' : ''}${item.baseName}${rolled.suffix ? ' ' + rolled.suffix : ''}`;
    return { ok: true, msg: `Transmuted into ${item.name}!` };
  }
  if (currency === 'alchemy') {
    if (item.rarity !== 'normal') return { ok: false, msg: 'Requires a Normal (white) item.' };
    const rolled = rollAffixes(item.level, randInt(3, 4), itemCls);
    item.rarity = 'rare';
    item.affixes = rolled.affixes;
    const n1 = RARE_NAME_1[Math.floor(Math.random() * RARE_NAME_1.length)];
    const n2 = RARE_NAME_2[Math.floor(Math.random() * RARE_NAME_2.length)];
    item.name = `${n1} ${n2}`;
    return { ok: true, msg: `Alchemized into ${item.name}!` };
  }
  if (currency === 'chaos') {
    if (item.rarity !== 'rare') return { ok: false, msg: 'Requires a Rare (gold) item.' };
    const rolled = rollAffixes(item.level, randInt(3, 4), itemCls);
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

export function rollChestBossUltraRare(level: number, characterClass: CharacterClass = 'damage_dealer'): EquipmentItem {
  const lv = Math.max(1, Math.round(level));
  const isWeapon = Math.random() < 0.5;
  if (characterClass === 'support') {
    if (isWeapon) {
      if (Math.random() < 0.5) {
        const hp = 68 + lv * 5;
        const light = 32 + lv * 4;
        return {
          id: makeItemId('mimic_sup_wep'),
          name: 'Seraphim’s Gilded Caduceus',
          baseName: 'Mythic Astral Staff',
          slot: 'weapon', rarity: 'unique', level: lv, iconKey: 'slot_weapon', itemClass: 'support',
          implicit: { stat: 'healPower', value: hp, label: `+${hp}% Healing Power` },
          affixes: [
            { stat: 'shieldPower', value: 55 + lv * 3, label: `+${55 + lv * 3}% Shield Strength` },
            { stat: 'auraEffect', value: 42 + lv * 2, label: `+${42 + lv * 2}% Aura Potency` },
            { stat: 'lightDmg', value: light, label: `+${light} Holy/Light Damage` },
            { stat: 'cooldownRed', value: 24, label: '+24% Cooldown Reduction' },
            { stat: 'threatWard', value: 35, label: '+35% Threat Ward' }
          ],
          flavor: 'A royal relic whose chime turns lethal blows into golden dew.'
        };
      }
      return {
        id: makeItemId('mimic_sup_wep'),
        name: 'Chronicle of the Immortal Choir',
        baseName: 'Mythic Sanctuary Scepter',
        slot: 'weapon', rarity: 'unique', level: lv, iconKey: 'slot_weapon', itemClass: 'support',
        implicit: { stat: 'healPower', value: 62 + lv * 5, label: `+${62 + lv * 5}% Healing Power` },
        affixes: [
          { stat: 'auraEffect', value: 48 + lv * 2, label: `+${48 + lv * 2}% Aura Potency` },
          { stat: 'manaRegen', value: 14 + lv, label: `+${14 + lv} Mana Regen / sec` },
          { stat: 'aoeScale', value: 32, label: '+32% Aura & Area Radius' },
          { stat: 'attackSpeed', value: 32, label: '+32% Cast Speed' },
          { stat: 'moveSpeed', value: 22, label: '+22% Movement Speed' }
        ],
        flavor: 'Every note buys your party another breath against the abyss.'
      };
    }
    if (Math.random() < 0.5) {
      return {
        id: makeItemId('mimic_sup_arm'),
        name: 'Mantle of the Sovereign Aegis',
        baseName: 'Mythic Seraphim Robes',
        slot: 'armor', rarity: 'unique', level: lv, iconKey: 'slot_armor', itemClass: 'support',
        implicit: { stat: 'shieldPower', value: 85 + lv * 6, label: `+${85 + lv * 6}% Shield Strength` },
        affixes: [
          { stat: 'maxHp', value: 190 + lv * 16, label: `+${190 + lv * 16} to Maximum Life` },
          { stat: 'threatWard', value: 45, label: '+45% Threat Ward' },
          { stat: 'eleResist', value: 48, label: '+48% Elemental Resistance' },
          { stat: 'cooldownRed', value: 22, label: '+22% Cooldown Reduction' },
          { stat: 'lifeRegen', value: 20 + Math.round(lv * 0.8), label: `+${20 + Math.round(lv * 0.8)} Life Regen / sec` }
        ],
        flavor: 'Unbroken light spun thick enough to turn a reaper’s scythe.'
      };
    }
    return {
      id: makeItemId('mimic_sup_arm'),
      name: 'Shroud of the Unseen Vault',
      baseName: 'Mythic Veilbound Raiment',
      slot: 'armor', rarity: 'unique', level: lv, iconKey: 'slot_armor', itemClass: 'support',
      implicit: { stat: 'shieldPower', value: 78 + lv * 5, label: `+${78 + lv * 5}% Shield Strength` },
      affixes: [
        { stat: 'auraEffect', value: 46 + lv * 2, label: `+${46 + lv * 2}% Aura Potency` },
        { stat: 'healPower', value: 52 + lv * 3, label: `+${52 + lv * 3}% Healing Power` },
        { stat: 'threatWard', value: 50, label: '+50% Threat Ward' },
        { stat: 'moveSpeed', value: 24, label: '+24% Movement Speed' },
        { stat: 'itemRarity', value: 55, label: '+55% Item Rarity' }
      ],
      flavor: 'Even blood-eye totems forget you are standing there.'
    };
  }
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

export function createMythicShopItem(gearId: string, level: number, _cls: CharacterClass): EquipmentItem | null {
  const def = MYTHICAL_GEAR_CATALOG.find((g) => g.id === gearId);
  if (!def) return null;
  return {
    id: makeItemId('mythic'),
    name: def.name,
    baseName: def.baseName,
    slot: def.slot,
    rarity: 'unique',
    level: Math.max(10, Math.round(level)),
    iconKey: `slot_${def.slot}`,
    itemClass: def.classTag === 'support' ? 'support' : undefined,
    implicit: { ...def.implicit },
    affixes: def.affixes.map((a) => ({ ...a })),
    flavor: def.flavor
  };
}

export function rollUltraMythicalGear(level: number, cls: CharacterClass): EquipmentItem {
  const pool = MYTHICAL_GEAR_CATALOG.filter((g) => g.classTag === 'both' || g.classTag === cls);
  const pick = pool[Math.floor(Math.random() * pool.length)] ?? MYTHICAL_GEAR_CATALOG[0];
  const base = createMythicShopItem(pick.id, Math.max(15, level), cls)!;
  const boost = 1 + Math.min(0.45, Math.max(0, level - 12) * 0.02);
  base.implicit.value = Math.round(base.implicit.value * boost);
  base.affixes = base.affixes.map((a) => {
    const val = a.stat === 'extraProj' ? a.value : Math.round(a.value * boost);
    return {
      ...a,
      value: val,
      label: a.label.replace(/\d+/, String(val))
    };
  });
  return base;
}

export function createStarterGear(characterClass: CharacterClass = 'damage_dealer'): Partial<Record<EquipSlot, EquipmentItem>> {
  if (characterClass === 'support') {
    return {
      weapon: {
        id: makeItemId('start_sup'),
        name: "Initiate's Sacred Staff",
        baseName: 'Acolyte Staff',
        slot: 'weapon',
        rarity: 'magic',
        level: 1,
        iconKey: 'slot_weapon',
        itemClass: 'support',
        implicit: { stat: 'healPower', value: 18, label: '+18% Healing Power' },
        affixes: [
          { stat: 'lightDmg', value: 14, label: '+14 Holy/Light Damage' },
          { stat: 'shieldPower', value: 10, label: '+10% Shield Strength' }
        ]
      },
      armor: {
        id: makeItemId('start_sup'),
        name: 'Acolyte Robes',
        baseName: 'Cleric Vestments',
        slot: 'armor',
        rarity: 'magic',
        level: 1,
        iconKey: 'slot_armor',
        itemClass: 'support',
        implicit: { stat: 'shieldPower', value: 20, label: '+20% Shield Strength' },
        affixes: [{ stat: 'armor', value: 16, label: '+16 to Armour' }]
      },
      boots: {
        id: makeItemId('start_sup'),
        name: 'Pilgrim Sandals',
        baseName: 'Pilgrim Sandals',
        slot: 'boots',
        rarity: 'magic',
        level: 1,
        iconKey: 'slot_boots',
        itemClass: 'support',
        implicit: { stat: 'moveSpeed', value: 10, label: '+10% Movement Speed' },
        affixes: [{ stat: 'cooldownRed', value: 8, label: '+8% Cooldown Reduction' }]
      }
    };
  }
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
