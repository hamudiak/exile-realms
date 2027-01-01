import { DynamicLightSource } from './lighting';
import { SkillDef, SkillId } from './types';

export type SkillVisualTheme =
  | 'forged'
  | 'railmaster'
  | 'dusk_mage'
  | 'sharpshooter'
  | 'cursed_captain'
  | 'flaming_destroyer'
  | 'electrode'
  | 'cold_heart'
  | 'blood_drinker'
  | 'bane';

export type DecalKind =
  | 'scorch'
  | 'frost_crack'
  | 'lightning_burn'
  | 'blood_pool'
  | 'venom_stain'
  | 'radiant_rune'
  | 'rail_tracks'
  | 'shadow_rift'
  | 'crater';

export interface ThemePalette {
  primary: string;
  secondary: string;
  core: string;
  lightHex: number;
  decalKind: DecalKind;
  shakeMult: number;
  hitStopHeavy: number; // seconds
}

export const THEME_PALETTES: Record<SkillVisualTheme, ThemePalette> = {
  forged: {
    primary: '#f97316', secondary: '#94a3b8', core: '#fef08a', lightHex: 0xff8c3b,
    decalKind: 'scorch', shakeMult: 1.25, hitStopHeavy: 0.042
  },
  railmaster: {
    primary: '#d97706', secondary: '#64748b', core: '#fde68a', lightHex: 0xf59e0b,
    decalKind: 'rail_tracks', shakeMult: 1.4, hitStopHeavy: 0.048
  },
  dusk_mage: {
    primary: '#facc15', secondary: '#9333ea', core: '#ffffff', lightHex: 0xe8b948,
    decalKind: 'radiant_rune', shakeMult: 1.05, hitStopHeavy: 0.032
  },
  sharpshooter: {
    primary: '#7dd3fc', secondary: '#2dd4bf', core: '#f0f9ff', lightHex: 0x67e8f9,
    decalKind: 'crater', shakeMult: 0.9, hitStopHeavy: 0.025
  },
  cursed_captain: {
    primary: '#14b8a6', secondary: '#0f172a', core: '#99f6e4', lightHex: 0x2dd4bf,
    decalKind: 'shadow_rift', shakeMult: 1.2, hitStopHeavy: 0.038
  },
  flaming_destroyer: {
    primary: '#ff4500', secondary: '#fbbf24', core: '#fff7ed', lightHex: 0xff5a1a,
    decalKind: 'scorch', shakeMult: 1.3, hitStopHeavy: 0.044
  },
  electrode: {
    primary: '#38bdf8', secondary: '#818cf8', core: '#f0f9ff', lightHex: 0x60a5fa,
    decalKind: 'lightning_burn', shakeMult: 1.15, hitStopHeavy: 0.032
  },
  cold_heart: {
    primary: '#67e8f9', secondary: '#0284c7', core: '#ffffff', lightHex: 0x38bdf8,
    decalKind: 'frost_crack', shakeMult: 1.05, hitStopHeavy: 0.034
  },
  blood_drinker: {
    primary: '#e11d48', secondary: '#4c0519', core: '#fda4af', lightHex: 0xff2450,
    decalKind: 'blood_pool', shakeMult: 1.15, hitStopHeavy: 0.036
  },
  bane: {
    primary: '#4ade80', secondary: '#14532d', core: '#dcfce7', lightHex: 0x22c55e,
    decalKind: 'venom_stain', shakeMult: 0.95, hitStopHeavy: 0.028
  }
};

export type ElementalVfxFamily =
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'void'
  | 'poison'
  | 'holy'
  | 'physical'
  | 'ranged';

export type VfxShapeKind =
  | 'arrow_volley'
  | 'slash_arc'
  | 'nova_ring'
  | 'meteor_drop'
  | 'lightning_fork'
  | 'frost_shatter'
  | 'void_rift'
  | 'poison_cloud'
  | 'holy_sigil'
  | 'beam_lance'
  | 'dash_trail'
  | 'zone_field'
  | 'dragon_breath'
  | 'dragon_cataclysm';

export interface SkillVfxProfile {
  family: ElementalVfxFamily;
  shape: VfxShapeKind;
  theme: SkillVisualTheme;
  castGesture: 'attack_1' | 'attack_2' | 'cast';
  decal: DecalKind;
  shake: number;
  hitStop: number;
}

const mkProf = (
  family: ElementalVfxFamily,
  shape: VfxShapeKind,
  theme: SkillVisualTheme,
  castGesture: 'attack_1' | 'attack_2' | 'cast',
  decal: DecalKind,
  shake = 1.0,
  hitStop = 0.024
): SkillVfxProfile => ({ family, shape, theme, castGesture, decal, shake, hitStop });

/**
 * Explicit VFX coverage registry for ALL 81 active skills + ALL 6 mounted dragon abilities.
 * Drives elemental anticipation, cast gestures, shape-distinct impacts, ground decals & aftermath.
 */
export const SKILL_VFX_PROFILES: Record<string, SkillVfxProfile> = {
  // Core & Positional
  split_arrow: mkProf('ranged', 'arrow_volley', 'sharpshooter', 'attack_1', 'crater', 0.55, 0.014),
  arc_shot: mkProf('lightning', 'lightning_fork', 'electrode', 'cast', 'lightning_burn', 0.9, 0.022),
  whirling_dash: mkProf('physical', 'dash_trail', 'sharpshooter', 'attack_1', 'crater', 0.75, 0.018),
  rain_of_arrows: mkProf('ranged', 'meteor_drop', 'sharpshooter', 'attack_2', 'crater', 1.1, 0.026),
  vaal_tempest: mkProf('ranged', 'nova_ring', 'flaming_destroyer', 'cast', 'scorch', 1.35, 0.038),
  phantom_backstab: mkProf('void', 'slash_arc', 'cursed_captain', 'attack_2', 'shadow_rift', 1.15, 0.034),
  longshot_snipe: mkProf('ranged', 'beam_lance', 'sharpshooter', 'attack_1', 'crater', 0.95, 0.028),
  point_blank_blast: mkProf('fire', 'slash_arc', 'flaming_destroyer', 'attack_2', 'scorch', 1.25, 0.034),
  flank_crescent: mkProf('physical', 'slash_arc', 'sharpshooter', 'attack_2', 'crater', 1.05, 0.028),
  executioners_lunge: mkProf('physical', 'dash_trail', 'blood_drinker', 'attack_2', 'blood_pool', 1.2, 0.036),
  orbital_glaives: mkProf('ice', 'nova_ring', 'cold_heart', 'attack_1', 'frost_crack', 0.95, 0.024),
  ricochet_barrage: mkProf('ranged', 'arrow_volley', 'sharpshooter', 'attack_1', 'crater', 0.85, 0.02),
  vanguard_impale: mkProf('physical', 'beam_lance', 'blood_drinker', 'attack_2', 'blood_pool', 1.15, 0.034),
  // AoE Skills
  meteor_cataclysm: mkProf('fire', 'meteor_drop', 'flaming_destroyer', 'cast', 'scorch', 1.4, 0.044),
  glacial_nova: mkProf('ice', 'frost_shatter', 'cold_heart', 'cast', 'frost_crack', 1.15, 0.034),
  blood_maelstrom: mkProf('void', 'nova_ring', 'blood_drinker', 'attack_2', 'blood_pool', 1.25, 0.036),
  supernova_burst: mkProf('fire', 'nova_ring', 'flaming_destroyer', 'cast', 'scorch', 1.35, 0.042),
  seismic_rupture: mkProf('physical', 'nova_ring', 'railmaster', 'attack_2', 'crater', 1.45, 0.046),
  void_singularity: mkProf('void', 'void_rift', 'cursed_captain', 'cast', 'shadow_rift', 1.3, 0.038),
  lightning_tempest_ring: mkProf('lightning', 'lightning_fork', 'electrode', 'cast', 'lightning_burn', 1.25, 0.034),
  plague_eruption: mkProf('poison', 'poison_cloud', 'bane', 'cast', 'venom_stain', 1.15, 0.03),
  // Spells
  fireball_barrage: mkProf('fire', 'arrow_volley', 'forged', 'cast', 'scorch', 0.95, 0.022),
  frostbolt_volley: mkProf('ice', 'frost_shatter', 'cold_heart', 'cast', 'frost_crack', 0.85, 0.022),
  arcane_missiles: mkProf('holy', 'arrow_volley', 'dusk_mage', 'cast', 'radiant_rune', 0.75, 0.018),
  chaos_bolt: mkProf('void', 'void_rift', 'cursed_captain', 'cast', 'shadow_rift', 1.15, 0.03),
  chain_plasma: mkProf('lightning', 'lightning_fork', 'electrode', 'cast', 'lightning_burn', 1.05, 0.026),
  soul_drain_beam: mkProf('void', 'beam_lance', 'blood_drinker', 'cast', 'blood_pool', 0.9, 0.024),
  starfall_shards: mkProf('holy', 'meteor_drop', 'dusk_mage', 'cast', 'radiant_rune', 1.1, 0.03),
  venom_spires: mkProf('poison', 'arrow_volley', 'bane', 'cast', 'venom_stain', 0.85, 0.022),
  // Ground Zones
  consecrated_ground: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 0.75, 0.018),
  blizzard_zone: mkProf('ice', 'frost_shatter', 'cold_heart', 'cast', 'frost_crack', 0.95, 0.026),
  magma_fissure: mkProf('fire', 'zone_field', 'flaming_destroyer', 'cast', 'scorch', 1.15, 0.032),
  toxic_miasma: mkProf('poison', 'poison_cloud', 'bane', 'cast', 'venom_stain', 0.9, 0.022),
  storm_totem_field: mkProf('lightning', 'lightning_fork', 'electrode', 'cast', 'lightning_burn', 1.05, 0.026),
  abyssal_vortex: mkProf('void', 'void_rift', 'cursed_captain', 'cast', 'shadow_rift', 1.15, 0.032),
  thorn_bramble_patch: mkProf('poison', 'zone_field', 'bane', 'cast', 'venom_stain', 0.95, 0.024),
  sanctum_rune_circle: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 0.85, 0.02),
  // Utility & Buffs
  divine_aegis: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 0.7, 0.016),
  healing_wave: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 0.65, 0.016),
  purify_cleanse: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 0.7, 0.016),
  battle_cry_fury: mkProf('physical', 'nova_ring', 'forged', 'attack_2', 'scorch', 1.05, 0.026),
  arcane_clarity: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 0.65, 0.016),
  blink_step: mkProf('void', 'dash_trail', 'cursed_captain', 'cast', 'shadow_rift', 0.65, 0.016),
  time_dilation: mkProf('ice', 'nova_ring', 'cold_heart', 'cast', 'frost_crack', 0.95, 0.024),
  vampiric_pact: mkProf('void', 'nova_ring', 'blood_drinker', 'cast', 'blood_pool', 0.9, 0.022),
  // Vaal Ultimates
  vaal_supernova: mkProf('fire', 'nova_ring', 'flaming_destroyer', 'cast', 'scorch', 1.55, 0.048),
  vaal_frost_epoch: mkProf('ice', 'frost_shatter', 'cold_heart', 'cast', 'frost_crack', 1.45, 0.044),
  vaal_blood_eclipse: mkProf('void', 'void_rift', 'blood_drinker', 'cast', 'blood_pool', 1.5, 0.046),
  vaal_legion_call: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 1.35, 0.04),
  // Support Class 17 Skills
  radiant_bolt: mkProf('holy', 'arrow_volley', 'dusk_mage', 'attack_1', 'radiant_rune', 0.6, 0.016),
  sanctuary_heal: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 0.7, 0.016),
  bloom_of_renewal: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 0.75, 0.016),
  soul_mend_chain: mkProf('holy', 'lightning_fork', 'dusk_mage', 'cast', 'radiant_rune', 0.75, 0.018),
  aegis_dome: mkProf('holy', 'zone_field', 'dusk_mage', 'cast', 'radiant_rune', 0.95, 0.024),
  banner_of_precision: mkProf('holy', 'holy_sigil', 'forged', 'cast', 'radiant_rune', 0.85, 0.02),
  zephyr_hymn: mkProf('lightning', 'nova_ring', 'electrode', 'cast', 'radiant_rune', 0.75, 0.018),
  celestial_chorus: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 0.95, 0.024),
  kinetic_barrier: mkProf('ice', 'holy_sigil', 'cold_heart', 'cast', 'frost_crack', 0.75, 0.018),
  thorn_aegis_shield: mkProf('void', 'nova_ring', 'cursed_captain', 'cast', 'shadow_rift', 0.8, 0.02),
  elemental_ward_shield: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 0.8, 0.018),
  sacred_bulwark_shield: mkProf('holy', 'nova_ring', 'railmaster', 'cast', 'radiant_rune', 0.9, 0.022),
  truesight_ward: mkProf('void', 'holy_sigil', 'cursed_captain', 'cast', 'shadow_rift', 0.75, 0.018),
  sanctuary_tether: mkProf('holy', 'beam_lance', 'dusk_mage', 'cast', 'radiant_rune', 0.8, 0.018),
  phantom_veil: mkProf('void', 'dash_trail', 'cursed_captain', 'cast', 'shadow_rift', 0.65, 0.016),
  shadow_sanctuary: mkProf('void', 'zone_field', 'cursed_captain', 'cast', 'shadow_rift', 0.85, 0.02),
  immortal_sanctum: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 1.25, 0.036),
  // 5 Mythical Shop Skills
  volcanic_cataclysm: mkProf('fire', 'meteor_drop', 'flaming_destroyer', 'cast', 'scorch', 1.5, 0.046),
  draconic_roar: mkProf('fire', 'nova_ring', 'forged', 'attack_2', 'scorch', 1.4, 0.042),
  crypton_nova: mkProf('fire', 'nova_ring', 'flaming_destroyer', 'cast', 'scorch', 1.5, 0.046),
  abyssal_wing_slash: mkProf('void', 'slash_arc', 'cursed_captain', 'attack_2', 'shadow_rift', 1.35, 0.04),
  phoenix_rebirth: mkProf('fire', 'holy_sigil', 'flaming_destroyer', 'cast', 'scorch', 1.4, 0.042),
  // 10 Signature Class & Relic Subclass Skills
  forged_furnace_blast: mkProf('fire', 'slash_arc', 'forged', 'attack_2', 'scorch', 1.3, 0.04),
  railmaster_phantom_train: mkProf('physical', 'beam_lance', 'railmaster', 'attack_2', 'rail_tracks', 1.45, 0.046),
  dusk_harmonic_convergence: mkProf('holy', 'holy_sigil', 'dusk_mage', 'cast', 'radiant_rune', 1.15, 0.032),
  sharpshooter_ghost_vis: mkProf('ranged', 'dash_trail', 'sharpshooter', 'attack_1', 'crater', 0.95, 0.024),
  cursed_cannon_barrage: mkProf('void', 'meteor_drop', 'cursed_captain', 'cast', 'shadow_rift', 1.3, 0.038),
  flaming_molten_cleave: mkProf('fire', 'slash_arc', 'flaming_destroyer', 'attack_2', 'scorch', 1.35, 0.042),
  electrode_storm_cloud: mkProf('lightning', 'lightning_fork', 'electrode', 'cast', 'lightning_burn', 1.2, 0.032),
  cold_crystal_barricade: mkProf('ice', 'frost_shatter', 'cold_heart', 'cast', 'frost_crack', 1.15, 0.034),
  blood_siphon_tendrils: mkProf('void', 'beam_lance', 'blood_drinker', 'cast', 'blood_pool', 1.15, 0.034),
  bane_venom_brood: mkProf('poison', 'poison_cloud', 'bane', 'cast', 'venom_stain', 1.1, 0.03),
  // 6 Mounted Dragon Abilities
  fire_charge: mkProf('fire', 'dragon_breath', 'flaming_destroyer', 'cast', 'scorch', 1.3, 0.032),
  abomination: mkProf('fire', 'dragon_cataclysm', 'flaming_destroyer', 'attack_2', 'scorch', 1.55, 0.046),
  solar_blaze: mkProf('fire', 'dragon_breath', 'forged', 'cast', 'scorch', 1.25, 0.03),
  cinder_cataclysm: mkProf('fire', 'dragon_cataclysm', 'forged', 'attack_2', 'scorch', 1.45, 0.042),
  frost_torrent: mkProf('ice', 'dragon_breath', 'cold_heart', 'cast', 'frost_crack', 1.25, 0.03),
  nemesis_maelstrom: mkProf('ice', 'dragon_cataclysm', 'cold_heart', 'attack_2', 'frost_crack', 1.45, 0.042)
};

export function getSkillVfxProfile(skillId: string, def?: SkillDef): SkillVfxProfile {
  const exact = SKILL_VFX_PROFILES[skillId];
  if (exact) return exact;
  const theme = resolveSkillTheme(skillId as SkillId, def);
  const pal = THEME_PALETTES[theme];
  return mkProf('physical', 'nova_ring', theme, 'cast', pal.decalKind, pal.shakeMult, pal.hitStopHeavy);
}

export function resolveSkillTheme(skillId: SkillId, def?: SkillDef): SkillVisualTheme {
  switch (skillId) {
    case 'forged_furnace_blast': return 'forged';
    case 'railmaster_phantom_train': return 'railmaster';
    case 'dusk_harmonic_convergence': return 'dusk_mage';
    case 'sharpshooter_ghost_vis': return 'sharpshooter';
    case 'cursed_cannon_barrage': return 'cursed_captain';
    case 'flaming_molten_cleave': return 'flaming_destroyer';
    case 'electrode_storm_cloud': return 'electrode';
    case 'cold_crystal_barricade': return 'cold_heart';
    case 'blood_siphon_tendrils': return 'blood_drinker';
    case 'bane_venom_brood': return 'bane';
  }
  if (!def) return 'forged';
  if (def.id === 'seismic_rupture' || def.id === 'iron_bulwark' || def.id === 'earthshaker_slam') return 'railmaster';
  if (def.id === 'blood_maelstrom' || def.id === 'crimson_drain' || def.id === 'vampiric_pact') return 'blood_drinker';
  if (def.id === 'void_singularity' || def.id === 'phantom_backstab' || def.id === 'shadow_sanctuary') return 'cursed_captain';
  if (def.id === 'whirling_dash' || def.id === 'split_arrow' || def.id === 'rain_of_arrows' || def.id === 'phantom_veil') return 'sharpshooter';
  if (def.element === 'fire') return def.category === 'aoe' || def.category === 'vaal' ? 'flaming_destroyer' : 'forged';
  if (def.element === 'light') return 'electrode';
  if (def.element === 'cold') return 'cold_heart';
  if (def.element === 'poison') return 'bane';
  if (def.element === 'holy') return 'dusk_mage';
  if (def.element === 'chaos') return def.id.includes('blood') || def.id.includes('drain') ? 'blood_drinker' : 'cursed_captain';
  return def.category === 'aoe' || def.category === 'area' ? 'railmaster' : 'sharpshooter';
}

export interface GroundDecal {
  kind: DecalKind;
  x: number;
  y: number;
  radius: number;
  angle: number;
  life: number;
  maxLife: number;
  color: string;
  accent: string;
  seed: number;
}

export type BurstKind =
  | 'anticipation'
  | 'impact'
  | 'aftermath'
  | 'steam_vent'
  | 'rail_train'
  | 'harmonic_aura'
  | 'ghost_dash'
  | 'cannon_barrel'
  | 'molten_cleave'
  | 'storm_cloud'
  | 'ice_wall'
  | 'blood_tendril'
  | 'spider_swarm'
  | 'debris_chunk'
  | 'secondary_burst';

export interface SkillVfxBurst {
  kind: BurstKind;
  shape?: VfxShapeKind;
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  life: number;
  maxLife: number;
  color: string;
  accent: string;
  core: string;
  lightHex: number;
  seed: number;
  delayed?: number; // seconds before activating (for staggered secondary bursts!)
}

export class SkillVfxManager {
  decals: GroundDecal[] = [];
  bursts: SkillVfxBurst[] = [];
  private maxDecals = 48;
  private maxBursts = 120;

  clear() {
    this.decals.length = 0;
    this.bursts.length = 0;
  }

  spawnDecal(kind: DecalKind, x: number, y: number, radius: number, color: string, accent: string, duration = 4.5, angle = 0) {
    if (this.decals.length >= this.maxDecals) this.decals.shift();
    this.decals.push({
      kind, x, y, radius: Math.max(12, radius), angle,
      life: duration, maxLife: duration, color, accent, seed: Math.random() * 100
    });
  }

  private pushBurst(b: SkillVfxBurst) {
    if (this.bursts.length >= this.maxBursts) this.bursts.shift();
    this.bursts.push(b);
  }

  spawnCastAnticipation(x: number, y: number, angle: number, theme: SkillVisualTheme, radius = 26, shape?: VfxShapeKind) {
    const pal = THEME_PALETTES[theme];
    this.pushBurst({
      kind: 'anticipation', shape, x, y, tx: x, ty: y, vx: 0, vy: 0,
      radius, angle, life: 0.22, maxLife: 0.22,
      color: pal.primary, accent: pal.secondary, core: pal.core, lightHex: pal.lightHex,
      seed: Math.random() * 50
    });
  }

  spawnSkillImpact(x: number, y: number, angle: number, theme: SkillVisualTheme, radius = 42, heavy = false, shape?: VfxShapeKind) {
    const pal = THEME_PALETTES[theme];
    this.pushBurst({
      kind: 'impact', shape, x, y, tx: x, ty: y, vx: 0, vy: 0,
      radius, angle, life: heavy ? 0.42 : 0.28, maxLife: heavy ? 0.42 : 0.28,
      color: pal.primary, accent: pal.secondary, core: pal.core, lightHex: pal.lightHex,
      seed: Math.random() * 50
    });
    if (heavy) {
      this.spawnDecal(pal.decalKind, x, y, radius * 0.92, pal.primary, pal.secondary, 5.2, angle);
      this.spawnDebrisBurst(x, y, pal.primary, pal.core, 8, radius);
    }
  }

  spawnThemedSpecial(
    kind: BurstKind,
    opts: {
      x: number; y: number; tx?: number; ty?: number; angle?: number;
      radius?: number; duration?: number; color: string; accent: string; core?: string; lightHex?: number;
    }
  ) {
    const dur = opts.duration ?? 0.65;
    this.pushBurst({
      kind,
      x: opts.x, y: opts.y,
      tx: opts.tx ?? opts.x, ty: opts.ty ?? opts.y,
      vx: 0, vy: 0,
      radius: opts.radius ?? 36,
      angle: opts.angle ?? 0,
      life: dur, maxLife: dur,
      color: opts.color, accent: opts.accent, core: opts.core ?? '#ffffff',
      lightHex: opts.lightHex ?? 0xffb454,
      seed: Math.random() * 100
    });
  }

  spawnDebrisBurst(x: number, y: number, color: string, accent: string, count: number, radius: number, scale = 1.0) {
    const n = Math.max(2, Math.round(count * scale));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (32 + Math.random() * 68) * Math.min(1.6, Math.max(0.75, radius / 55));
      this.pushBurst({
        kind: 'debris_chunk', x, y, tx: x, ty: y,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 36 - Math.random() * 28,
        radius: 2.5 + Math.random() * 3.2, angle: Math.random() * Math.PI * 2,
        life: 0.45 + Math.random() * 0.35, maxLife: 0.8,
        color, accent, core: '#fff', lightHex: 0, seed: Math.random() * 80
      });
    }
  }

  spawnSecondaryBursts(x: number, y: number, color: string, accent: string, radius: number, count = 4) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.7;
      const dist = radius * (0.28 + Math.random() * 0.62);
      const delay = 0.08 + i * 0.085;
      this.pushBurst({
        kind: 'secondary_burst',
        x: x + Math.cos(a) * dist, y: y + Math.sin(a) * dist * 0.72,
        tx: 0, ty: 0, vx: 0, vy: 0,
        radius: 16 + Math.random() * 16, angle: a,
        life: 0.32, maxLife: 0.32, delayed: delay,
        color, accent, core: '#ffffff', lightHex: 0xff9a3b, seed: Math.random() * 60
      });
    }
  }

  update(dt: number) {
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) this.decals.splice(i, 1);
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      if (b.delayed && b.delayed > 0) {
        b.delayed -= dt;
        continue;
      }
      b.life -= dt;
      if (b.kind === 'debris_chunk') {
        b.x += b.vx * dt;
        b.y += b.vy * dt + 77.5*dt*dt;
        b.vy += 155 * dt;
        b.angle += 6.5 * dt;
      } else if (b.kind === 'rail_train') {
        const prog = 1 - b.life / Math.max(0.01, b.maxLife);
        b.x += (b.tx - b.x) * Math.min(1, dt * 7.5 + prog * 0.08);
        b.y += (b.ty - b.y) * Math.min(1, dt * 7.5 + prog * 0.08);
      }
      if (b.life <= 0) this.bursts.splice(i, 1);
    }
  }

  collectVfxLights(out: DynamicLightSource[], cx: number, cy: number, w: number, h: number) {
    let added = 0;
    for (let i = this.bursts.length - 1; i >= 0 && added < 8; i--) {
      const b = this.bursts[i];
      if ((b.delayed && b.delayed > 0) || !b.lightHex) continue;
      if (b.x < cx - 90 || b.x > cx + w + 90 || b.y < cy - 90 || b.y > cy + h + 90) continue;
      const fade = Math.max(0, b.life / Math.max(0.01, b.maxLife));
      if (fade < 0.1) continue;
      added++;
      out.push({
        x: b.x, y: b.y, color: b.color, hex: b.lightHex,
        radius: Math.max(36, b.radius * 1.4), intensity: fade * 1.15, priority: 5
      });
    }
  }

  renderDecals(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, ultraSmooth = false) {
    if (this.decals.length === 0) return;
    ctx.save();
    for (const d of this.decals) {
      if (d.x < cx - d.radius - 20 || d.x > cx + w + d.radius + 20 || d.y < cy - d.radius - 20 || d.y > cy + h + d.radius + 20) continue;
      const dx = d.x - cx, dy = d.y - cy;
      const alpha = Math.min(1, d.life / Math.min(1.4, d.maxLife)) * 0.56;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(dx, dy);
      if (d.kind === 'rail_tracks') {
        ctx.rotate(d.angle);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-d.radius, -7); ctx.lineTo(d.radius, -7);
        ctx.moveTo(-d.radius, 7); ctx.lineTo(d.radius, 7);
        ctx.stroke();
        ctx.strokeStyle = '#473021';
        ctx.lineWidth = 3;
        for (let tx = -d.radius + 6; tx < d.radius; tx += 12) {
          ctx.beginPath(); ctx.moveTo(tx, -10); ctx.lineTo(tx, 10); ctx.stroke();
        }
      } else if (d.kind === 'frost_crack') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.beginPath(); ctx.ellipse(0, 0, d.radius, d.radius * 0.72, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.3;
        for (let i = 0; i < 6; i++) {
          const a = d.seed + (i / 6) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * d.radius * 0.9, Math.sin(a) * d.radius * 0.65); ctx.stroke();
        }
      } else if (d.kind === 'blood_pool') {
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath(); ctx.ellipse(0, 0, d.radius * 0.9, d.radius * 0.64, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#450a0a';
        ctx.beginPath(); ctx.ellipse(4, 2, d.radius * 0.56, d.radius * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === 'venom_stain') {
        ctx.fillStyle = 'rgba(22, 163, 74, 0.42)';
        ctx.beginPath(); ctx.ellipse(0, 0, d.radius, d.radius * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === 'radiant_rune') {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(0, 0, d.radius * 0.85, d.radius * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#a855f7';
        ctx.beginPath(); ctx.ellipse(0, 0, d.radius * 0.52, d.radius * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
      } else {
        // scorch / lightning_burn / crater / shadow_rift
        if (ultraSmooth) {
          ctx.fillStyle = d.kind === 'shadow_rift' ? 'rgba(15, 23, 42, 0.52)' : d.kind === 'lightning_burn' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(42, 18, 12, 0.45)';
        } else {
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, d.radius);
          g.addColorStop(0, d.kind === 'shadow_rift' ? 'rgba(15, 23, 42, 0.82)' : 'rgba(18, 12, 10, 0.78)');
          g.addColorStop(0.55, d.kind === 'lightning_burn' ? 'rgba(56, 189, 248, 0.25)' : 'rgba(124, 45, 18, 0.32)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
        }
        ctx.beginPath(); ctx.ellipse(0, 0, d.radius, d.radius * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  renderBursts(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, time: number, reduced = false) {
    if (this.bursts.length === 0) return;
    ctx.save();
    for (const b of this.bursts) {
      if (b.delayed && b.delayed > 0) continue;
      if (b.x < cx - 140 || b.x > cx + w + 140 || b.y < cy - 140 || b.y > cy + h + 140) continue;
      const p = 1 - Math.max(0, b.life / Math.max(0.01, b.maxLife));
      const fade = Math.max(0, 1 - p);
      const bx = b.x - cx, by = b.y - cy;

      ctx.save();
      if (b.kind === 'anticipation') {
        const r = b.radius * (1.2 - p * 0.75);
        ctx.globalAlpha = fade * 0.85;
        if (b.shape === 'slash_arc') {
          ctx.translate(bx, by);
          ctx.rotate(b.angle);
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 3.2 * fade;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(10, r * 1.15), -0.95, 0.95);
          ctx.stroke();
        } else if (b.shape === 'arrow_volley' || b.shape === 'beam_lance') {
          ctx.translate(bx, by);
          ctx.rotate(b.angle);
          ctx.strokeStyle = b.core;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(r * 0.55, -r * 0.42);
          ctx.lineTo(r * 1.15, 0);
          ctx.lineTo(r * 0.55, r * 0.42);
          ctx.stroke();
        } else if (b.shape === 'holy_sigil') {
          ctx.translate(bx, by);
          ctx.scale(1, 0.72);
          ctx.rotate(b.seed + p * 1.4);
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 1.8;
          ctx.strokeRect(-r * 0.65, -r * 0.65, r * 1.3, r * 1.3);
          ctx.rotate(Math.PI / 4);
          ctx.strokeStyle = b.core;
          ctx.strokeRect(-r * 0.65, -r * 0.65, r * 1.3, r * 1.3);
        } else if (b.shape === 'void_rift') {
          ctx.translate(bx, by);
          ctx.scale(1, 0.72);
          ctx.rotate(-p * 2.6 + b.seed);
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 2.2;
          for (let k = 0; k < 3; k++) {
            const a0 = (k / 3) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(0, 0, r * (0.65 + k * 0.14), a0, a0 + 1.2);
            ctx.stroke();
          }
        } else {
          ctx.strokeStyle = b.core;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(bx, by, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (b.kind === 'impact' || b.kind === 'secondary_burst') {
        // Exponential expansion with shape-distinct elemental geometry (lightning forks, frost prisms,
        // void singularity spirals, holy geometric sigils, toxic bubbles, weapon slash arcs).
        const r = b.radius * (0.14 + .96 * (1 - Math.pow(fade, 2.6)));
        ctx.globalCompositeOperation = 'lighter';
        if (!reduced && b.kind === 'impact') {
          ctx.save();
          ctx.translate(bx, by);
          ctx.scale(1, 0.72);
          if (b.shape === 'lightning_fork') {
            ctx.globalAlpha = fade * 0.92;
            ctx.strokeStyle = b.core;
            ctx.lineWidth = 2.0 * fade;
            for (let f = 0; f < 6; f++) {
              const fa = b.seed + (f / 6) * Math.PI * 2;
              const mid = r * 0.52;
              const zig = (f % 2 === 0 ? 1 : -1) * 0.24;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(Math.cos(fa + zig) * mid, Math.sin(fa + zig) * mid);
              ctx.lineTo(Math.cos(fa) * r, Math.sin(fa) * r);
              ctx.stroke();
            }
          } else if (b.shape === 'frost_shatter') {
            ctx.rotate(b.seed + p * 0.35);
            ctx.globalAlpha = fade * 0.9;
            ctx.fillStyle = b.color;
            for (let f = 0; f < 8; f++) {
              ctx.rotate(Math.PI / 4);
              ctx.beginPath();
              ctx.moveTo(r * 0.32, 0);
              ctx.lineTo(r * 0.72, 3.2 * fade);
              ctx.lineTo(r * 1.05, 0);
              ctx.lineTo(r * 0.72, -3.2 * fade);
              ctx.closePath();
              ctx.fill();
            }
          } else if (b.shape === 'void_rift') {
            ctx.rotate(-p * 3.8 + b.seed);
            ctx.globalAlpha = fade * 0.88;
            ctx.strokeStyle = b.color;
            ctx.lineWidth = 3.2 * fade;
            for (let arm = 0; arm < 4; arm++) {
              const a0 = (arm / 4) * Math.PI * 2;
              ctx.beginPath();
              ctx.arc(0, 0, r * (0.45 + arm * 0.14), a0, a0 + 1.35);
              ctx.stroke();
            }
          } else if (b.shape === 'holy_sigil') {
            ctx.rotate(b.seed + p * 0.8);
            ctx.globalAlpha = fade * 0.9;
            ctx.strokeStyle = b.color;
            ctx.lineWidth = 2.4 * fade;
            ctx.strokeRect(-r * 0.68, -r * 0.68, r * 1.36, r * 1.36);
            ctx.rotate(Math.PI / 4);
            ctx.strokeStyle = b.core;
            ctx.strokeRect(-r * 0.68, -r * 0.68, r * 1.36, r * 1.36);
          } else if (b.shape === 'poison_cloud') {
            ctx.globalAlpha = fade * 0.72;
            ctx.fillStyle = b.color;
            for (let k = 0; k < 6; k++) {
              const ka = b.seed + (k / 6) * Math.PI * 2;
              ctx.beginPath();
              ctx.arc(Math.cos(ka) * r * 0.52, Math.sin(ka) * r * 0.52, r * 0.34, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            ctx.rotate(b.angle + b.seed + p * 0.22);
            ctx.globalAlpha = 0.86 * fade * fade;
            ctx.fillStyle = b.accent;
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
              const reach = r * (0.78 + 0.29 * Math.sin(i * 8.4 + b.seed));
              ctx.moveTo(reach * 0.52, 0);
              ctx.lineTo(reach, 1.5 * fade);
              ctx.lineTo(reach + 7 * fade, 0);
              ctx.lineTo(reach, -1.5 * fade);
              ctx.closePath();
              ctx.rotate(Math.PI / 5);
            }
            ctx.fill();
            ctx.fillStyle = b.core;
            ctx.beginPath();
            ctx.arc(0, 0, Math.min(13, b.radius * 0.26) * fade ** 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.globalAlpha = fade * 0.9;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = Math.max(1.2, 4.5 * fade);
        ctx.beginPath(); ctx.ellipse(bx, by, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = b.core;
        ctx.lineWidth = Math.max(0.8, 2.0 * fade);
        ctx.beginPath(); ctx.ellipse(bx, by, r * 0.65, r * 0.46, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (b.kind === 'steam_vent') {
        ctx.globalAlpha = fade * 0.65;
        ctx.fillStyle = '#e2e8f0';
        for (let i = 0; i < 4; i++) {
          const sa = b.angle + (i - 1.5) * 0.25;
          const sd = (14 + p * b.radius) * (0.75 + i * 0.12);
          ctx.beginPath(); ctx.arc(bx + Math.cos(sa) * sd, by + Math.sin(sa) * sd - p * 12, 4 + p * 8, 0, Math.PI * 2); ctx.fill();
        }
      } else if (b.kind === 'rail_train') {
        ctx.translate(bx, by);
        ctx.rotate(b.angle);
        ctx.globalAlpha = Math.min(1, fade * 1.6);
        // Iron spectral locomotive + glowing headlight cone!
        const hg = ctx.createLinearGradient(12, 0, 56, 0);
        hg.addColorStop(0, 'rgba(253, 224, 71, 0.7)');
        hg.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.moveTo(12, -5); ctx.lineTo(56, -22); ctx.lineTo(56, 22); ctx.lineTo(12, 5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-24, -10, 38, 20, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(14, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.fillRect(-16, -6, 16, 12);
      } else if (b.kind === 'harmonic_aura') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade * 0.75;
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(bx, by, b.radius, b.radius * 0.72, 0, time * 3, time * 3 + Math.PI); ctx.stroke();
        ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(bx, by, b.radius, b.radius * 0.72, 0, time * 3 + Math.PI, time * 3 + Math.PI * 2); ctx.stroke();
      } else if (b.kind === 'ghost_dash') {
        ctx.globalAlpha = fade * 0.68;
        ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 3.2 * fade;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(b.tx - cx, b.ty - cy); ctx.stroke();
      } else if (b.kind === 'cannon_barrel') {
        ctx.globalAlpha = Math.min(1, fade * 1.4);
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#2dd4bf'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(bx - 7, by - 9, 14, 18, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#99f6e4';
        ctx.beginPath(); ctx.arc(bx, by, 3 + Math.sin(time * 22 + b.seed) * 1.5, 0, Math.PI * 2); ctx.fill();
      } else if (b.kind === 'molten_cleave') {
        ctx.translate(bx, by);
        ctx.rotate(b.angle);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade * 0.92;
        ctx.strokeStyle = '#ff4500'; ctx.lineWidth = 10 * fade;
        ctx.beginPath(); ctx.arc(0, 0, b.radius * (0.65 + p * 0.35), -1.05, 1.05); ctx.stroke();
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 4 * fade;
        ctx.beginPath(); ctx.arc(0, 0, b.radius * (0.65 + p * 0.35), -0.9, 0.9); ctx.stroke();
      } else if (b.kind === 'storm_cloud') {
        ctx.globalAlpha = Math.min(0.82, fade * 1.4);
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.ellipse(bx, by - 36, b.radius * 0.65, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(bx, by - 36, b.radius * 0.65, 16, 0, 0, Math.PI * 2); ctx.stroke();
        if (Math.sin(time * 26 + b.seed) > 0.35) {
          ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(bx + Math.sin(time * 12) * 14, by - 26); ctx.lineTo(bx + Math.cos(time * 19) * 12, by - 10); ctx.lineTo(bx, by); ctx.stroke();
        }
      } else if (b.kind === 'ice_wall') {
        ctx.translate(bx, by);
        ctx.rotate(b.angle);
        ctx.globalAlpha = Math.min(0.95, fade * 1.4);
        const rise = Math.min(1, p * 4.5);
        for (let i = -3; i <= 3; i++) {
          const sx = i * 9;
          const sh = (16 + (i % 2 === 0 ? 7 : 0)) * rise;
          ctx.fillStyle = i % 2 === 0 ? '#67e8f9' : '#0284c7';
          ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(sx - 4, 2); ctx.lineTo(sx, -sh); ctx.lineTo(sx + 4, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else if (b.kind === 'blood_tendril') {
        const tx = b.tx - cx, ty = b.ty - cy;
        ctx.globalAlpha = fade * 0.9;
        ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 3.2 * fade;
        const mx = (bx + tx) * 0.5 + Math.sin(time * 16 + b.seed) * 10;
        const my = (by + ty) * 0.5 + Math.cos(time * 16 + b.seed) * 10;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke();
        ctx.strokeStyle = '#fda4af'; ctx.lineWidth = 1.2 * fade;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke();
      } else if (b.kind === 'spider_swarm') {
        ctx.globalAlpha = Math.min(0.95, fade * 1.4);
        for (let i = 0; i < 6; i++) {
          const a = b.seed + (i / 6) * Math.PI * 2 + time * 2.2;
          const dist = 10 + ((p * b.radius + i * 9) % Math.max(14, b.radius));
          const sx = bx + Math.cos(a) * dist;
          const sy = by + Math.sin(a) * dist * 0.72;
          ctx.fillStyle = '#4ade80';
          ctx.beginPath(); ctx.arc(sx, sy, 2.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#14532d';
          ctx.beginPath(); ctx.arc(sx, sy, 1.4, 0, Math.PI * 2); ctx.fill();
        }
      } else if (b.kind === 'debris_chunk') {
        ctx.translate(bx, by);
        ctx.rotate(b.angle);
        ctx.globalAlpha = fade * 0.9;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(-b.radius,0);
        ctx.lineTo(0,-b.radius*.64);
        ctx.lineTo(b.radius*.75,0);
        ctx.lineTo(b.radius*.2,b.radius);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = b.accent;
        ctx.fillRect(-b.radius * 0.25, -b.radius * 0.25, b.radius * 0.5, b.radius * 0.5);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}
