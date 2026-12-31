// Stable atlas order, independent of hotbar / skill sorting.
const cells = [
  'split_arrow',
  'arc_shot',
  'whirling_dash',
  'rain_of_arrows',
  'vaal_tempest',
  'meteor_cataclysm',
  'glacial_nova',
  'blood_maelstrom',
  'supernova_burst',
  'seismic_rupture',
  'void_singularity',
  'lightning_tempest_ring',
  'plague_eruption',
  'phantom_backstab',
  'longshot_snipe',
  'point_blank_blast',
  'flank_crescent',
  'executioners_lunge',
  'orbital_glaives',
  'ricochet_barrage',
  'vanguard_impale',
  'fireball_barrage',
  'frostbolt_volley',
  'arcane_missiles',
  'chaos_bolt',
  'chain_plasma',
  'soul_drain_beam',
  'starfall_shards',
  'venom_spires',
  'consecrated_ground',
  'blizzard_zone',
  'magma_fissure',
  'toxic_miasma',
  'storm_totem_field',
  'abyssal_vortex',
  'thorn_bramble_patch',
  'sanctum_rune_circle',
  'divine_aegis',
  'healing_wave',
  'purify_cleanse',
  'battle_cry_fury',
  'arcane_clarity',
  'blink_step',
  'time_dilation',
  'vampiric_pact',
  'vaal_supernova',
  'vaal_frost_epoch',
  'vaal_blood_eclipse',
  'vaal_legion_call',
  'radiant_bolt',
  'sanctuary_heal',
  'bloom_of_renewal',
  'soul_mend_chain',
  'aegis_dome',
  'banner_of_precision',
  'zephyr_hymn',
  'celestial_chorus',
  'kinetic_barrier',
  'thorn_aegis_shield',
  'elemental_ward_shield',
  'sacred_bulwark_shield',
  'truesight_ward',
  'sanctuary_tether',
  'phantom_veil',
  'shadow_sanctuary',
  'immortal_sanctum',
  'volcanic_cataclysm',
  'draconic_roar',
  'crypton_nova',
  'abyssal_wing_slash',
  'phoenix_rebirth',
  'forged_furnace_blast',
  'railmaster_phantom_train',
  'dusk_harmonic_convergence',
  'sharpshooter_ghost_vis',
  'cursed_cannon_barrage',
  'flaming_molten_cleave',
  'electrode_storm_cloud',
  'cold_crystal_barricade',
  'blood_siphon_tendrils',
  'bane_venom_brood',
];
const atlas = new Image();
atlas.src = import.meta.env.BASE_URL + 'skills.webp';
const mounted: Record<string, string> = {
  dragon_abyssal_drake_0: 'draconic_roar',
  dragon_abyssal_drake_1: 'volcanic_cataclysm',
  dragon_inferno_dragon_0: 'forged_furnace_blast',
  dragon_inferno_dragon_1: 'meteor_cataclysm',
  dragon_nemesis_dragon_0: 'frostbolt_volley',
  dragon_nemesis_dragon_1: 'glacial_nova',
};

// Use the decoded image directly for all hotbar, grimoire and shop sizes.
export function applySkillArt(img: HTMLImageElement, key: string, fallback: () => string) {
  const id = mounted[key] ?? (key.startsWith('skill_') ? key.slice(6) : '');
  const i = cells.indexOf(id);
  if (i < 0) {
    img.src = fallback();
    return;
  }
  img.style.imageRendering = 'auto';
  const paint = () => {
    if (!atlas.naturalWidth) {
      img.src = fallback();
      return;
    }
    img.src = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
    img.style.backgroundImage = 'url("' + atlas.src + '")';
    img.style.backgroundSize = '900% 900%';
    img.style.backgroundPosition = (i % 9) * 12.5 + '% ' + Math.floor(i / 9) * 12.5 + '%';
    img.style.backgroundRepeat = 'no-repeat';
  };
  if (atlas.complete) paint();
  else {
    atlas.addEventListener('load', paint, { once: true });
    atlas.addEventListener('error', paint, { once: true });
  }
}
