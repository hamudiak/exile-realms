export type MapId = string;
export type TerritoryId = string;

export type MapSaga =
  | 'exile'
  | 'tl1'
  | 'tl2'
  | 'tl3'
  | 'minecraft'
  | 'atlas_shaper'
  | 'abyssal_depths'
  | 'celestial_rift'
  | 'nether_dominion'
  | 'eternal_void'
  | 'void';

export type BossMusicTheme =
  | 'woodland'
  | 'volcanic'
  | 'glacial'
  | 'clockwork'
  | 'void'
  | 'heroic';

export type TileType =
  | 'ground'
  | 'road'
  | 'water'
  | 'bridge'
  | 'cliff'
  | 'ruin_floor'
  | 'void_crack';

export type PropType =
  | 'conifer'
  | 'oak'
  | 'dead_tree'
  | 'charred_pine'
  | 'frost_pine'
  | 'crystal_spire'
  | 'void_monolith'
  | 'lantern_post'
  | 'brazier'
  | 'torch_post'
  | 'campfire'
  | 'ruin_cottage'
  | 'glowing_plant'
  | 'fallen_log'
  | 'stump'
  | 'rock'
  | 'bush'
  | 'flowers'
  | 'gravestone'
  | 'bone_pile'
  | 'cattail'
  | 'shrine_regen'
  | 'shrine_haste'
  | 'shrine_invis'
  | 'shrine_fortune'
  | 'chest'
  | 'waypoint'
  | 'map_portal'
  | 'void_breach_portal'
  | 'void_exit_portal';

export type CharacterClass = 'damage_dealer' | 'support';

export type ItemRarity = 'normal' | 'magic' | 'rare' | 'unique';
export type EquipSlot = 'weapon' | 'armor' | 'helm' | 'boots' | 'ring' | 'amulet';

export type StatKey =
  | 'maxHp' | 'maxMana' | 'physDmg' | 'fireDmg' | 'coldDmg' | 'lightDmg'
  | 'attackSpeed' | 'critChance' | 'moveSpeed' | 'armor' | 'eleResist'
  | 'lifeOnKill' | 'itemRarity' | 'manaRegen' | 'lifeRegen' | 'extraProj'
  | 'aoeScale' | 'cooldownRed' | 'lifeLeech' | 'vaalChargeRate'
  | 'healPower' | 'shieldPower' | 'auraEffect' | 'threatWard'
  | 'mountHp' | 'mountDmg' | 'mountSpeed' | 'mountManaEff' | 'cryptonFind';

export interface ItemAffix {
  stat: StatKey;
  value: number;
  label: string;
}

export interface EquipmentItem {
  id: string;
  name: string;
  baseName: string;
  slot: EquipSlot;
  rarity: ItemRarity;
  level: number;
  iconKey: string;
  implicit: ItemAffix;
  affixes: ItemAffix[];
  flavor?: string;
  itemClass?: CharacterClass;
}

export type CurrencyType = 'transmutation' | 'alchemy' | 'chaos' | 'void_shard' | 'crypton';

export type DragonId = 'abyssal_drake' | 'inferno_dragon' | 'nemesis_dragon';

export interface MountItem {
  id: string;
  dragonId: DragonId;
  name: string;
  level: number;
}

export type UltraBossId =
  | 'aboleth'
  | 'arch_hag'
  | 'blob_annihilation'
  | 'twin_fiends'
  | 'medusa'
  | 'mummy_lord'
  | 'performer'
  | 'planetar'
  | 'slaad_overlord'
  | 'sphinx'
  | 'obsidian_colossus'
  | 'frost_wyrm_king'
  | 'clockwork_seraph'
  | 'crimson_behemoth'
  | 'astral_leviathan'
  | 'nether_warden';

export type UltraBossPassiveId =
  | 'thorns_carapace'
  | 'soul_siphon'
  | 'frostbite_aura'
  | 'inferno_aura'
  | 'mana_burn_field'
  | 'juggernaut_hide'
  | 'void_mirror'
  | 'gravity_well'
  | 'plague_miasma'
  | 'storm_conduit'
  | 'dread_presence'
  | 'undying_ward';

export type UltraBossActiveId =
  | 'chrono_prison'
  | 'volcanic_fissure_cross'
  | 'serpent_gaze_cone'
  | 'twin_eclipse_blades'
  | 'blood_tsunami'
  | 'cauldron_storm_hex'
  | 'abyssal_gravity_crush'
  | 'solar_judgement_pillars'
  | 'frost_shatter_nova'
  | 'scarab_plague_swarm'
  | 'kaleidoscope_spiral'
  | 'dimensional_rift_summon';

export type SupportGemId =
  | 'gmp' | 'fork' | 'chain' | 'added_fire'
  | 'hypothermia' | 'life_leech' | 'faster_attacks' | 'conc_area'
  | 'perf_volley' | 'perf_tempest' | 'perf_sanctuary' | 'perf_radiant'
  | 'perf_aegis' | 'perf_aura' | 'perf_veil' | 'perf_cataclysm'
  | 'perf_assassin' | 'perf_pyro' | 'perf_glacier' | 'perf_chaos'
  | 'perf_venom' | 'perf_zone' | 'perf_vaal' | 'perf_omni'
  // 28 New Category-Matched Perfect / Mastery Gems (4 per SkillCategory)
  | 'perf_core_pierce' | 'perf_core_ricochet' | 'perf_core_tempo' | 'perf_core_breaker'
  | 'perf_aoe_tremor' | 'perf_aoe_inferno' | 'perf_aoe_siphon' | 'perf_aoe_shatter'
  | 'perf_pos_ambush' | 'perf_pos_sniper' | 'perf_pos_rail' | 'perf_pos_duelist'
  | 'perf_spell_barrage' | 'perf_spell_conduit' | 'perf_spell_leech' | 'perf_spell_eclipse'
  | 'perf_area_domain' | 'perf_area_tempest' | 'perf_area_plague' | 'perf_area_bastion'
  | 'perf_sup_grace' | 'perf_sup_citadel' | 'perf_sup_anthem' | 'perf_sup_eclipse'
  | 'perf_vaal_harvest' | 'perf_vaal_cataclysm' | 'perf_vaal_epoch' | 'perf_vaal_ascend'
  // 7 OP Mythical Gems (1 per SkillCategory)
  | 'myth_core_eclipse' | 'myth_aoe_supernova' | 'myth_pos_phantom'
  | 'myth_spell_archmage' | 'myth_area_genesis' | 'myth_support_seraph' | 'myth_vaal_sovereign';

export interface SupportGemDef {
  id: SupportGemId;
  name: string;
  shortTag: string;
  color: string;
  description: string;
  manaMult: number;
  appliesTo: 'all' | SkillId[];
  tier?: 'support' | 'mastery' | 'mythical';
  shardCost?: number;
  dismantleValue?: number;
  perfectFor?: SkillId[];
  matchCategories?: SkillCategory[];
}

export type SkillCategory = 'core' | 'aoe' | 'positional' | 'spell' | 'area' | 'support' | 'vaal';

export type SkillMechanism =
  | 'arrow_volley' | 'chain_lightning' | 'dash_shock' | 'rain_telegraph' | 'vaal_tempest'
  | 'aoe_nova' | 'aoe_meteor' | 'aoe_vortex' | 'aoe_waves'
  | 'pos_backstab' | 'pos_longshot' | 'pos_pointblank' | 'pos_flank'
  | 'pos_lunge' | 'pos_orbital' | 'pos_ricochet' | 'pos_impale'
  | 'spell_fireball' | 'spell_frost' | 'spell_homing' | 'spell_chaos'
  | 'spell_beam' | 'spell_drain' | 'spell_starfall' | 'spell_venom'
  | 'area_zone'
  | 'support_buff' | 'support_heal' | 'support_cleanse' | 'support_blink' | 'support_chrono'
  | 'vaal_supernova' | 'vaal_winter' | 'vaal_eclipse' | 'vaal_legion'
  | 'sup_radiant_bolt' | 'sup_burst_heal' | 'sup_chain_heal'
  | 'sup_crit_banner' | 'sup_speed_hymn' | 'sup_chorus_aura'
  | 'sup_absorb_shield' | 'sup_reflect_shield' | 'sup_elem_shield' | 'sup_bulwark_shield'
  | 'sup_truesight_ward' | 'sup_hazard_ward'
  | 'sup_invis_veil' | 'sup_invis_dome' | 'sup_aegis_dome' | 'sup_team_invuln'
  | 'forged_furnace' | 'rail_train' | 'dusk_harmonic' | 'sharp_ghost_vis'
  | 'cursed_broadside' | 'flame_molten_cleave' | 'electrode_storm'
  | 'cold_ice_wall' | 'blood_siphon' | 'bane_spiders';

export type SkillId = string;

export interface SkillDef {
  id: SkillId;
  name: string;
  keyLabel: string;
  manaCost: number;
  baseCooldown: number;
  maxSockets: number;
  description: string;
  isVaal?: boolean;
  vaalCost?: number;
  category: SkillCategory;
  mechanism: SkillMechanism;
  color: string;
  accentColor: string;
  glyph: string;
  classRestriction?: CharacterClass;
  dmgMult?: number;
  radius?: number;
  duration?: number;
  mythicShopCost?: number;
  zoneKind?: 'consecrated' | 'blizzard' | 'magma' | 'miasma' | 'storm' | 'gravity' | 'bramble' | 'runic' | 'aegis_dome' | 'renewal_lotus' | 'shadow_sanctuary';
  buffKind?: 'aegis' | 'fury' | 'clarity' | 'vampiric' | 'chrono';
  element?: 'phys' | 'fire' | 'cold' | 'light' | 'poison' | 'chaos' | 'holy';
}

export interface GroundZone {
  id: number;
  kind: 'consecrated' | 'blizzard' | 'magma' | 'miasma' | 'storm' | 'gravity' | 'bramble' | 'runic' | 'aegis_dome' | 'renewal_lotus' | 'shadow_sanctuary';
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  color: string;
  accent: string;
  damage: number;
  healPlayerPct?: number;
  pullStrength?: number;
  chill?: boolean;
  ignite?: boolean;
  poison?: boolean;
  shock?: boolean;
  overdrive?: boolean;
  shieldPerSec?: number;
  grantCritSpeed?: boolean;
  grantInvis?: boolean;
  cleansePoison?: boolean;
  visualOnly?: boolean;
  age?: number;
  placementDur?: number;
  burstTimer?: number;
  sourceSkillId?: SkillId;
  gemStyle?: GemProjStyle;
  gemCore?: string;
  gemAccent?: string;
}

export interface SkillProgress {
  level: number;
  kills: number;
}

export interface SkillSlotState {
  id: SkillId;
  cooldown: number;
  gems: SupportGemId[];
}

export type SummonSkillId =
  | 'necrosouls' | 'solar_seraphim' | 'ironforge_automata' | 'sylvan_dryads'
  | 'frostbound_valkyries' | 'pyre_drakelings' | 'void_stalkers' | 'storm_djinn'
  | 'blood_knights' | 'shadow_reapers' | 'crystal_golems' | 'plague_alchemists'
  | 'bone_archers' | 'astral_phoenix' | 'runic_sentinels' | 'abyss_hounds'
  | 'verdant_treants' | 'thunder_titans';

export interface SummonSkillDef {
  id: SummonSkillId;
  name: string;
  race: string;
  style: string;
  color: string;
  accentColor: string;
  baseHp: number;
  baseDmg: number;
  baseCount: number;
  speed: number;
  attackRange: number;
  attackCooldown: number;
  manaCost: number;
  cooldown: number;
  ranged: boolean;
  description: string;
  traitLabel: string;
}

export interface SummonUnit {
  id: number;
  skillId: SummonSkillId;
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  specialTimer: number;
  facing: number;
  anim: number;
  hitFlash: number;
  orbitAngle: number;
  life: number;
  maxLife: number;
  dead?: boolean;
}

export type PassiveWing = 'origin' | 'deadeye' | 'juggernaut' | 'elementalist' | 'dragonrider';

export type PassiveIconId =
  | 'atlas_star'
  | 'bow_arrow'
  | 'wing_boot'
  | 'eagle_eye'
  | 'heart_arrow'
  | 'twin_daggers'
  | 'wind_cyclone'
  | 'triple_volley'
  | 'falcon'
  | 'iron_shield'
  | 'blood_chalice'
  | 'granite_plate'
  | 'vaal_gem'
  | 'jugg_helm'
  | 'titan_heart'
  | 'fortune_crown'
  | 'lightning_bolt'
  | 'mana_well'
  | 'pyre_frost'
  | 'frost_crystal'
  | 'rune_hourglass'
  | 'tri_element'
  | 'arcane_star'
  | 'dragon_wing'
  | 'dragon_claw'
  | 'dragon_flame'
  | 'crypton_core';

export interface PassiveNode {
  id: string;
  name: string;
  wing: PassiveWing;
  tier: 'origin' | 'minor' | 'notable' | 'keystone';
  icon: PassiveIconId;
  x: number;
  y: number;
  isKeystone?: boolean;
  isStart?: boolean;
  stats: Partial<Record<StatKey, number>>;
  statLines: string[];
  summary: string;
  description: string;
  connections: string[];
}

export type EnemyArchetype =
  | 'slime_green' | 'slime_ice' | 'slime_void'
  | 'boar' | 'wolf' | 'wolf_frost' | 'ash_hound'
  | 'bandit_archer' | 'river_lurker' | 'treant'
  | 'skeleton' | 'bone_acolyte' | 'cinder_imp'
  | 'magma_golem' | 'pyromancer' | 'ashen_wraith'
  | 'frost_revenant' | 'arcane_sentinel' | 'void_stalker' | 'chaos_weaver'
  | 'boss_brambleheart' | 'boss_ignis' | 'boss_malakor' | 'boss_azathul';

export type EnemyRarity = 'normal' | 'magic' | 'rare' | 'miniboss' | 'elite_boss';

export type GhostVariant =
  | 'phantom'
  | 'banshee'
  | 'reaper'
  | 'crimson_stalker'
  | 'blood_harbinger'
  | 'sanguine_revenant';

export type OpThreatKind = 'skinwalker' | 'wendigo' | 'weeping_statue' | 'night_crawler' | 'mirror_clone';

export type JumpscareKind = 'skull_maw' | 'shadow_wraith' | 'weeping_face' | 'wendigo_skull' | 'mirror_phantom';

export interface Enemy {
  id: number;
  archetype: EnemyArchetype;
  name: string;
  level: number;
  rarity: EnemyRarity;
  mods: string[];
  territory: TerritoryId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  radius: number;
  aggroRange: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  behavior: 'hop' | 'melee' | 'charge' | 'ranged' | 'caster' | 'boss' | 'ghost';
  ghostVariant?: GhostVariant;
  stealthCloak?: boolean;
  ghostAlerted?: boolean;
  phaseTimer?: number;
  chestBoss?: boolean;
  ultraBossId?: UltraBossId;
  isUltraMythical?: boolean;
  ultraPassives?: UltraBossPassiveId[];
  ultraActives?: UltraBossActiveId[];
  ultraPassiveTimer?: number;
  ultraShieldTimer?: number;
  ultraUndyingUsed?: boolean;
  ultraAccentColor?: string;
  ultraTitle?: string;
  opThreatKind?: OpThreatKind;
  disguised?: boolean;
  frozenByGaze?: boolean;
  burrowed?: boolean;
  respawnSec?: number;
  dormant?: boolean;
  animTimer: number;
  hitFlash: number;
  chillTimer: number;
  igniteTimer: number;
  igniteDps: number;
  shockTimer: number;
  poisonTimer?: number;
  poisonDps?: number;
  facing: number;
  bossPhaseTimer?: number;
  bossPattern?: number;
  bossPhaseReached?: number;
  vulnerableTimer?: number;
  aiStateTimer: number;
  dead?: boolean;
  lastHitSkillId?: SkillId;
  isNightThreat?: boolean;
  isRedMoonOnly?: boolean;
  redMoonEmpowered?: boolean;
  redMoonOrigMaxHp?: number;
  redMoonOrigDmg?: number;
  redMoonLethalCd?: number;
  attackAnim?: number;
  specialAnim?: number;
  lookAngle?: number;
  netTargetX?: number;
  netTargetY?: number;
  dynamicSpawn?: boolean;
}

export interface WorldProp {
  id: number;
  type: PropType;
  x: number;
  y: number;
  solid: boolean;
  radius: number;
  variant: number;
  territory: TerritoryId;
  used?: boolean;
  glowColor?: string;
  glowRadius?: number;
  expiresAt?: number;
}

export type CritterKind = 'chicken' | 'cow' | 'raven' | 'rabbit' | 'cat' | 'dog' | 'rat';

export interface Critter {
  id: number;
  kind: CritterKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  timer: number;
  facing: number;
  anim: number;
  state: 'idle' | 'walk' | 'graze' | 'peck' | 'hop';
  breathPhase: number;
  hopZ: number;
  hopVz: number;
  yaw?: number;
  grazeX?: number;
  grazeY?: number;
  grazePatchIdx?: number;
  hp?: number;
  maxHp?: number;
  dead?: boolean;
  respawnTimer?: number;
  homeX?: number;
  homeY?: number;
  hitFlash?: number;
  hideKind?: 'under_rock' | 'over_tree';
  hideTargetId?: number;
}

export type GrassKind = 'lush' | 'short_dry' | 'frost' | 'fire_lava' | 'void_wisp' | 'swamp_reed';

export interface GrassPatch {
  x: number;
  y: number;
  kind: GrassKind;
  blades: number;
  height: number;
  color: string;
  tipColor: string;
  phase: number;
  bend: number;
  bendDirX: number;
  bendDirY: number;
  eaten: number;
  regrowTimer?: number;
  radius: number;
}

export type PlayerDebuffKind =
  | 'blindness'
  | 'slowness'
  | 'nausea'
  | 'dizziness'
  | 'no_healing'
  | 'poison'
  | 'silenced';

export interface PlayerAfflictionPayload {
  kind: PlayerDebuffKind;
  duration: number;
  poisonDps?: number;
}

export type GemProjStyle =
  | 'flame' | 'solar_flame' | 'magma' | 'spark' | 'spark_arc'
  | 'frost' | 'frost_nova' | 'poison' | 'gale' | 'prism'
  | 'sparkle_gold' | 'blood' | 'void' | 'shadow' | 'holy' | 'omni';

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  ownerPlayerId?: string;
  fromSummon?: boolean;
  summonId?: SummonSkillId;
  kind:
    | 'arrow' | 'fire_arrow' | 'spirit_arrow' | 'enemy_bolt' | 'spore'
    | 'fireball' | 'void_orb' | 'frost_shard' | 'light_bolt' | 'thorn_dart' | 'storm_bolt';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  crit: boolean;
  life: number;
  maxLife: number;
  radius: number;
  color: string;
  hitIds: Set<number>;
  forkLeft: number;
  chainLeft: number;
  addFire: number;
  addCold: boolean;
  addPoison?: boolean;
  addShock?: boolean;
  splashRadius?: number;
  lifeLeech: number;
  pierce: number;
  affliction?: PlayerAfflictionPayload;
  homing?: boolean;
  bonusRangeScale?: boolean;
  startX?: number;
  startY?: number;
  visualOnly?: boolean;
  age?: number;
  placementDur?: number;
  burstTimer?: number;
  sourceSkillId?: SkillId;
  gemStyle?: GemProjStyle;
  gemCore?: string;
  gemAccent?: string;
}

export interface Telegraph {
  id: number;
  kind: 'rain_arrows' | 'boss_nova' | 'meteor' | 'void_beam' | 'shrine_ring' | 'red_moon_lethal';
  x: number;
  y: number;
  radius: number;
  timer: number;
  duration: number;
  color: string;
  damage: number;
  fromPlayer: boolean;
  triggered?: boolean;
  angle?: number;
  affliction?: PlayerAfflictionPayload;
  visualOnly?: boolean;
  age?: number;
  placementDur?: number;
  burstTimer?: number;
  sourceSkillId?: SkillId;
  gemStyle?: GemProjStyle;
  gemCore?: string;
  gemAccent?: string;
}

export interface LightningArc {
  points: { x: number; y: number }[];
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
  glow?: boolean;
  ambient?: boolean;
  leaf?: boolean;
  rot?: number;
  rotSpd?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface GroundLoot {
  id: number;
  kind: 'item' | 'currency' | 'gem' | 'hp_globe' | 'mana_globe' | 'summon_skill';
  x: number;
  y: number;
  z: number;
  vz: number;
  vx: number;
  vy: number;
  item?: EquipmentItem;
  currency?: CurrencyType;
  amount?: number;
  gemId?: SupportGemId;
  summonId?: SummonSkillId;
  label: string;
  color: string;
  beamColor?: string;
  life: number;
  landedTimer?: number;
  magnetActive?: boolean;
  isDuplicate?: boolean;
  // Multiplayer Loot Protection fields
  ownerId?: string;
  ownerTeamId?: string | null;
  ownerName?: string;
  isBossDrop?: boolean;
  protectedUntil?: number; // epoch ms
  worldDropId?: string; // persistent Supabase world_drops UUID (combat-log drop)
  syncId?: string; // unique shared-map loot ID for live pickup sync
  _cachedLabel?: string;
  _cachedW?: number;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: number;
  life: number;
  maxLife: number;
}

export interface ActiveBuff {
  id: string;
  label: string;
  remaining: number;
  color: string;
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  mapId?: MapId;
  sagas?: MapSaga[];
  kind:
    | 'kill_map'
    | 'kill_any'
    | 'kill_rare'
    | 'kill_night'
    | 'kill_ghost'
    | 'kill_saga'
    | 'discover_territories'
    | 'kill_miniboss'
    | 'kill_elite'
    | 'kill_ultra'
    | 'void_boss'
    | 'obtain_summon'
    | 'open_chest'
    | 'use_shrine'
    | 'craft_item'
    | 'collect_void_shards';
  target: number;
  descriptionTemplate?: string;
  bonusCrypton?: boolean;
  rewardText: string;
  xpReward: number;
  passivePoints?: number;
  currencyRewards?: Partial<Record<CurrencyType, number>>;
  itemReward?: { rarity: ItemRarity; slot?: EquipSlot };
}

export interface QuestProgressState {
  progress: number;
  claimed: boolean;
}

export interface TerritoryDef {
  id: TerritoryId;
  mapId: MapId;
  name: string;
  levelRange: [number, number];
  isBossArea?: boolean;
  accentColor: string;
  minimapColor: string;
  groundColors: [string, string, string, string];
  roadColor: string;
  roadEdge: string;
  cliffTop: string;
  cliffFace: string;
  cliffDark: string;
  ruinFloor?: string;
  ambientType: 'firefly' | 'spore' | 'wisp' | 'ember' | 'snow' | 'void_mote' | 'none';
  ambientColor: string;
  tintOverlay?: string;
  treeWeights: Partial<Record<PropType, number>>;
  detailWeights: Partial<Record<PropType, number>>;
  treeDensity: number;
  detailDensity: number;
  enemies: EnemyArchetype[];
  critters?: CritterKind[];
  anchor: { tx: number; ty: number };
  miniBoss?: { archetype: EnemyArchetype; name: string; level: number };
}

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  saga: MapSaga;
  bossMusic: BossMusicTheme;
  levelRange: [number, number];
  riverStyle: 'water' | 'lava' | 'glacier';
  bridgeStyle: 'wood' | 'iron' | 'frost_wood';
  waterBase: string;
  waterMid: string;
  waterFoam: string;
  waterBank: string;
  bossArchetype: EnemyArchetype;
  bossName: string;
  bossLevel: number;
  territories: TerritoryId[];
  order: number;
  musicScale: 'dorian' | 'phrygian' | 'lydian';
  isVoidRealm?: boolean;
}

export interface MapModifier {
  id: string;
  name: string;
  rarity: 'normal' | 'magic' | 'rare';
  packSizeMult: number;
  rarityMult: number;
  monsterDmgMult: number;
  monsterHpMult: number;
  xpMult: number;
  lines: string[];
}

export interface VoidPortalState {
  nextSpawnTimer: number;
  activePortal: {
    x: number;
    y: number;
    remaining: number;
    propId: number;
  } | null;
  inVoidRealm: boolean;
  voidReturnTimer: number;
}

export interface DreadZone {
  id: number;
  x: number;
  y: number;
  radius: number;
  triggered: boolean;
  label: string;
}

export type WorldHazardKind =
  | 'blood_totem'
  | 'abyss_maw'
  | 'cursed_mirror'
  | 'soul_gallows'
  | 'void_fissure'
  | 'lava_vent'
  | 'quicksand'
  | 'ice_geyser'
  | 'toxic_bog'
  | 'thorns_snare'
  | 'sculk_shrieker'
  | 'lightning_pylon'
  | 'gravity_anomaly';

export interface WorldHazard {
  id: number;
  kind: WorldHazardKind;
  x: number;
  y: number;
  radius: number;
  charge: number;
  maxCharge: number;
  cooldown: number;
  active: boolean;
  targetIds?: string[];
  fireFlash?: number;
}

export interface WorldMap {
  id: MapId;
  seed: number;
  modifier: MapModifier;
  width: number;
  height: number;
  tileSize: number;
  tiles: TileType[];
  territories: TerritoryId[];
  props: WorldProp[];
  enemies: Enemy[];
  critters: Critter[];
  grassPatches?: GrassPatch[];
  dreadZones?: DreadZone[];
  worldHazards?: WorldHazard[];
  spawnX: number;
  spawnY: number;
  bossArenaX: number;
  bossArenaY: number;
  portalX: number;
  portalY: number;
  terrainCanvas: HTMLCanvasElement;
  terrainChunks?: Map<string, HTMLCanvasElement>;
  minimapCanvas: HTMLCanvasElement;
  explored: Uint8Array;
  bossDefeated: boolean;
}

export interface ComputedStats {
  maxHp: number; maxMana: number; physDmg: number; fireDmg: number; coldDmg: number; lightDmg: number;
  attackSpeed: number; critChance: number; moveSpeed: number; armor: number; eleResist: number;
  lifeOnKill: number; itemRarity: number; manaRegen: number; lifeRegen: number; extraProj: number;
  aoeScale: number; cooldownRed: number; lifeLeech: number; vaalChargeRate: number;
  healPower: number; shieldPower: number; auraEffect: number; threatWard: number;
  mountHp: number; mountDmg: number; mountSpeed: number; mountManaEff: number; cryptonFind: number;
}

export type EquipPreference = 'auto' | 'dps' | 'tank' | 'elemental' | 'speed_mf' | 'support';

export interface SaveData {
  characterClass?: CharacterClass;
  level: number;
  xp: number;
  unspentPassives: number;
  allocatedPassives: string[];
  equipped: Partial<Record<EquipSlot, EquipmentItem>>;
  inventory: EquipmentItem[];
  currency: Record<CurrencyType, number>;
  gemStash: SupportGemId[];
  gemShards?: number;
  skillGems: Record<SkillId, SupportGemId[]>;
  skillProgress?: Partial<Record<SkillId, SkillProgress>>;
  equippedSkills?: SkillId[];
  equipPreference?: EquipPreference;
  ownedMounts?: MountItem[];
  equippedMountId?: string | null;
  unlockedMythicSkills?: SkillId[];
  summonLevels: Partial<Record<SummonSkillId, number>>;
  equippedSummons: (SummonSkillId | null)[];
  quests: Record<string, QuestProgressState>;
  questTier?: number;
  totalQuestsCompleted?: number;
  tierTerritories?: TerritoryId[];
  discoveredTerritories: TerritoryId[];
  unlockedMaps: MapId[];
  defeatedBosses: MapId[];
  currentMap: MapId;
  playerX?: number;
  playerY?: number;
  loggedOffInVoid?: boolean;
  kills: number;
}

// ============ Multiplayer, Social, PvP & Trading Types ============
export type PlayerPlatform = 'pc' | 'mobile';

export interface RemotePlayer {
  id: string;
  username: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: number;
  moving: boolean;
  actualSpeed?: number;
  hp: number;
  maxHp: number;
  mana?: number;
  maxMana?: number;
  shield?: number;
  level: number;
  teamId: string | null;
  teamColor: string | null;
  pvpProtected: boolean;
  alive: boolean;
  lastSeen: number;
  anim: number;
  hitFlash: number;
  platform?: PlayerPlatform;
  characterClass?: CharacterClass;
  mountedDragonId?: DragonId | null;
  mountLevel?: number;
  moveAngle?: number;
  aimAngle?: number;
  targetAimAngle?: number;
  aimActive?: boolean;
  castAnim?: 'attack_1' | 'attack_2' | 'cast' | null;
  faceLeft?: boolean;
  dragonBreathAngle?: number;
  dragonBreathing?: boolean;
  dragonBreathUntil?: number;
  dragonTailWhip?: number;
}

export interface ServerPlayerInfo {
  id: string;
  username: string;
  level: number;
  mapId: MapId;
  platform: PlayerPlatform;
  characterClass: CharacterClass;
  teamColor?: string | null;
  isSelf?: boolean;
  isTeammate?: boolean;
  isAlly?: boolean;
  isFriend?: boolean;
  isEnemy?: boolean;
}

export type SocialRequestKind = 'friend' | 'team' | 'ally' | 'trade';

export interface SocialRequest {
  id: string;
  kind: SocialRequestKind;
  fromId: string;
  fromName: string;
  teamId?: string;
  teamColor?: string;
  teamLeaderId?: string;
  remaining: number; // seconds (15s timeout)
}

export interface TradeOffer {
  items: EquipmentItem[];
  mounts?: MountItem[];
  currency: Record<CurrencyType, number>;
  agreed: boolean;
}

export interface TradeSession {
  tradeId: string;
  partnerId: string;
  partnerName: string;
  myOffer: TradeOffer;
  theirOffer: TradeOffer;
  countdown: number | null; // 3s countdown when both agree
  status: 'open' | 'countdown' | 'done';
}

export interface StatusIconInfo {
  id: string;
  icon: string;
  label: string;
  remainingSec: number;
  color: string;
  tooltipTitle: string;
  tooltipBody: string;
}

export interface WorldDropPayloadItem {
  kind: 'item' | 'currency';
  item?: EquipmentItem;
  currency?: CurrencyType;
  amount?: number;
}

export interface DynamicEnemySnapshot {
  id: number;
  archetype: EnemyArchetype;
  name: string;
  level: number;
  rarity: EnemyRarity;
  mods: string[];
  territory: TerritoryId;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  radius: number;
  aggroRange: number;
  attackRange: number;
  attackCooldown: number;
  behavior: Enemy['behavior'];
  ghostVariant?: GhostVariant;
  stealthCloak?: boolean;
  ghostAlerted?: boolean;
  chestBoss?: boolean;
  opThreatKind?: OpThreatKind;
  disguised?: boolean;
  burrowed?: boolean;
  isNightThreat?: boolean;
  isRedMoonOnly?: boolean;
  ultraBossId?: UltraBossId;
  isUltraMythical?: boolean;
}

// [id, x, y, hp, facing, flags] (flags: 1=attackAnim, 2=specialAnim, 4=ghostAlerted, 8=disguised, 16=burrowed, 32=dead)
export type EnemyBatchSyncTuple = [number, number, number, number, number, number];

export interface BossAttackFxPayload {
  fromId: string;
  enemyId: number;
  floatText?: string;
  floatColor?: string;
  x: number;
  y: number;
  projs?: Array<{
    kind: Projectile['kind'];
    x: number;
    y: number;
    vx: number;
    vy: number;
    damage: number;
    life: number;
    radius: number;
    color: string;
    affliction?: PlayerAfflictionPayload;
  }>;
  telegraphs?: Array<{
    kind: Telegraph['kind'];
    x: number;
    y: number;
    radius: number;
    duration: number;
    color: string;
    damage: number;
    affliction?: PlayerAfflictionPayload;
  }>;
}

export interface SharedLootPayload {
  syncId: string;
  fromId: string;
  kind: 'item' | 'currency' | 'gem' | 'summon_skill';
  x: number;
  y: number;
  item?: EquipmentItem;
  currency?: CurrencyType;
  amount?: number;
  gemId?: SupportGemId;
  summonId?: SummonSkillId;
  label: string;
  color: string;
  beamColor?: string;
  ownerId?: string;
  ownerTeamId?: string | null;
  ownerName?: string;
  isBossDrop?: boolean;
  protectedUntil?: number;
}

export type WorldEventSyncPayload =
  | {
      kind: 'dynamic_enemies';
      fromId: string;
      enemies: DynamicEnemySnapshot[];
      toast?: string;
      toastCls?: string;
      openedPropId?: number;
      triggeredDreadZoneId?: number;
      hazardId?: number;
      hazardCooldown?: number;
    }
  | {
      kind: 'hazard_state';
      fromId: string;
      hazardId: number;
      active: boolean;
      cooldown: number;
      charge: number;
      targetIds?: string[];
      fired?: boolean;
      eventLabel?: string;
    }
  | {
      kind: 'void_portal_close';
      fromId: string;
    };

export interface RemoteSummonSnapshot {
  ownerId: string;
  units: Array<{
    id: number;
    skillId: SummonSkillId;
    x: number;
    y: number;
    facing: number;
    hp: number;
    maxHp: number;
  }>;
}

export interface ServerWorldState {
  openedProps: number[];
  slainBosses: number[];
  bossDefeated: boolean;
  shrineCooldowns?: { propId: number; readyAt: number }[];
  respawnTimers?: { id: number; respawnAt: number }[];
  activeUltraBoss?: {
    id: number;
    ultraBossId: UltraBossId;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    level: number;
    damage: number;
  } | null;
  lastUltraBossAt?: number;
  nextUltraBossAt?: number;
  triggeredDreadZones?: number[];
  dynamicEnemies?: DynamicEnemySnapshot[];
  enemyStates?: EnemyBatchSyncTuple[];
  activeVoidPortal?: { x: number; y: number; remaining: number; sourceMapId: MapId } | null;
  sharedLoot?: SharedLootPayload[];
}

export interface EnemyHitSyncPayload {
  fromId: string;
  enemyId: number;
  hp: number;
  maxHp: number;
  damage: number;
  crit: boolean;
}

export interface EnemyKillSyncPayload {
  fromId: string;
  enemyId: number;
  isUltraMythical?: boolean;
  respawnAt?: number;
  nextUltraBossAt?: number;
}

export interface EnemyRespawnSyncPayload {
  fromId: string;
  enemyId: number;
  x?: number;
  y?: number;
  hp?: number;
  maxHp?: number;
}

export interface UltraBossSpawnPayload {
  fromId: string;
  id: number;
  ultraBossId: UltraBossId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  level: number;
  damage: number;
  mapId: MapId;
  nextUltraBossAt: number;
}

export interface RemoteSkillFxPayload {
  fromId: string;
  fromName: string;
  skillId: SkillId | string;
  skillName: string;
  category: SkillCategory;
  x: number;
  y: number;
  color: string;
  accentColor: string;
  radius?: number;
  showTag?: boolean;
  dragonId?: DragonId;
  dragonBreath?: { duration: number; angle: number; radius: number };
  dragonTailWhip?: number;
  dragonStrikes?: Array<{ x: number; y: number; delay: number; duration: number; dragonId: DragonId }>;
  projs?: Array<{
    kind: Projectile['kind'];
    x: number; y: number; vx: number; vy: number;
    life: number; radius: number; color: string;
    homing?: boolean; splashRadius?: number; pierce?: number;
    gemStyle?: GemProjStyle; gemCore?: string; gemAccent?: string;
  }>;
  arcs?: Array<{ points: { x: number; y: number }[]; color: string; life: number }>;
  telegraphs?: Array<{ kind: Telegraph['kind']; x: number; y: number; radius: number; duration: number; color: string }>;
  zones?: Array<{ kind: GroundZone['kind']; x: number; y: number; radius: number; life: number; color: string; accent: string }>;
}

export interface TeamMemberVitals {
  id: string;
  username: string;
  level: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  shield: number;
  characterClass: CharacterClass;
  mapId: MapId;
  isLeader: boolean;
  isSelf: boolean;
  alive: boolean;
}

export interface TeamSupportPayload {
  fromId: string;
  fromName: string;
  teamId: string;
  skillName: string;
  healPct?: number;
  shieldPct?: number;
  cleanseAll?: boolean;
  cleansePoisonNoHeal?: boolean;
  buffs?: { id: string; label: string; duration: number; color: string }[];
  floatText?: string;
  color?: string;
}

export interface ChatMessagePayload {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  kind: 'global' | 'quick';
  mapId?: MapId;
  shardId?: number;
  teamColor?: string | null;
}

export const QUICK_CHAT_OPTIONS: readonly { label: string; icon: string }[] = [
  { label: 'Hi', icon: '👋' },
  { label: "Let's be friends", icon: '🤝' },
  { label: 'Follow me', icon: '👣' },
  { label: 'Help me!', icon: '🆘' },
  { label: "Let's go!", icon: '⚔️' },
  { label: 'Thanks!', icon: '✨' }
];

// ============ PUBG-Style WebRTC Voice Chat Types ============
export type VoiceMode = 'all' | 'team' | 'off';

export interface VoiceSignalPayload {
  fromId: string;
  toId: string;
  fromName: string;
  kind: 'offer' | 'answer' | 'ice';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

export interface VoiceStatePayload {
  id: string;
  username: string;
  hearMode: VoiceMode;
  speakMode: VoiceMode;
  teamId: string | null;
  mapId: MapId;
  micReady: boolean;
  speaking: boolean;
}

export interface VoicePeerSnapshot {
  id: string;
  username: string;
  slotNumber: number;
  slotColor: string;
  isTeammate: boolean;
  sameMap: boolean;
  distancePx: number;
  hearMode: VoiceMode;
  speakMode: VoiceMode;
  volume: number; // 0..100
  speaking: boolean;
  connected: boolean;
  audible: boolean;
  effectiveGain: number;
  mapId: MapId;
}

export interface VoiceHudSnapshot {
  hearMode: VoiceMode;
  speakMode: VoiceMode;
  micReady: boolean;
  micError: string | null;
  selfSpeaking: boolean;
  peers: VoicePeerSnapshot[];
}
