import { EXTRA_MAPS, EXTRA_TERRITORIES, MAX_MAPS } from './mapCatalog';
import { EnemyArchetype, MapDef, MapId, MapModifier, TerritoryDef, TerritoryId } from './types';

export { MAX_MAPS, DEFAULT_UNLOCKED_MAPS, SAGA_INFO, TEAM_COLORS } from './mapCatalog';

const BASE_MAPS: Record<MapId, MapDef> = {
  verdant_expanse: {
    id: 'verdant_expanse',
    name: 'Verdant Expanse',
    subtitle: 'Sun-dappled woodlands, lantern bridges & ancient barrows',
    saga: 'exile',
    bossMusic: 'woodland',
    levelRange: [1, 6],
    riverStyle: 'water',
    bridgeStyle: 'wood',
    waterBase: '#1d3e6b',
    waterMid: '#2c5b96',
    waterFoam: '#b6dcff',
    waterBank: '#344c2e',
    bossArchetype: 'boss_brambleheart',
    bossName: 'Brambleheart, Warden of Roots',
    bossLevel: 6,
    territories: ['whispering_meadows', 'lantern_riverlands', 'sunless_bramblewood', 'sunken_barrowfield', 'sovereign_glade'],
    order: 0,
    musicScale: 'dorian'
  },
  cinderpeak_wastes: {
    id: 'cinderpeak_wastes',
    name: 'Cinderpeak Wastes',
    subtitle: 'Scorched highlands, magma rivers & basalt citadels',
    saga: 'exile',
    bossMusic: 'volcanic',
    levelRange: [6, 12],
    riverStyle: 'lava',
    bridgeStyle: 'iron',
    waterBase: '#a82a10',
    waterMid: '#e85a1a',
    waterFoam: '#ffd166',
    waterBank: '#3a2925',
    bossArchetype: 'boss_ignis',
    bossName: 'Ignis, The Ashen Archon',
    bossLevel: 12,
    territories: ['scorched_foothills', 'obsidian_magma_crossing', 'basalt_cliffs', 'blighted_bonefields', 'caldera_throne'],
    order: 1,
    musicScale: 'phrygian'
  },
  frostveil_reach: {
    id: 'frostveil_reach',
    name: 'Frostveil & Voidbound Reach',
    subtitle: 'Glacial frontier fractured by the Shaper’s eldritch Void',
    saga: 'exile',
    bossMusic: 'glacial',
    levelRange: [12, 18],
    riverStyle: 'glacier',
    bridgeStyle: 'frost_wood',
    waterBase: '#21547c',
    waterMid: '#3f86b8',
    waterFoam: '#e1f5ff',
    waterBank: '#7e99b5',
    bossArchetype: 'boss_malakor',
    bossName: 'Malakor, Weaver of Realms',
    bossLevel: 18,
    territories: ['snowpine_frontier', 'mirror_glacier_river', 'crystal_spire_glade', 'shapers_voidscar', 'nexus_of_the_exile'],
    order: 2,
    musicScale: 'lydian'
  },
  void_sanctum: {
    id: 'void_sanctum',
    name: 'Void Sanctum',
    subtitle: 'Hidden co-op eldritch rift — defeat Azathul to return',
    saga: 'void',
    bossMusic: 'void',
    levelRange: [10, 20],
    riverStyle: 'glacier',
    bridgeStyle: 'iron',
    waterBase: '#1b0f2e',
    waterMid: '#4f1e80',
    waterFoam: '#e2a3ff',
    waterBank: '#2c1d45',
    bossArchetype: 'boss_azathul',
    bossName: 'Azathul, Sovereign of the Breach',
    bossLevel: 15,
    territories: ['void_sanctum_arena'],
    order: 999,
    musicScale: 'phrygian',
    isVoidRealm: true
  }
};

export const MAPS: Record<MapId, MapDef> = { ...BASE_MAPS, ...EXTRA_MAPS };

// Atlas map list capped at MAX_MAPS (180 total including void_sanctum!)
export const MAP_ORDER: MapId[] = Object.keys(MAPS)
  .filter((id) => id !== 'void_sanctum')
  .sort((a, b) => MAPS[a].order - MAPS[b].order)
  .slice(0, MAX_MAPS - 1);

const BASE_TERRITORIES: Record<TerritoryId, TerritoryDef> = {
  whispering_meadows: {
    id: 'whispering_meadows', mapId: 'verdant_expanse', name: 'Whispering Meadows', levelRange: [1, 2],
    accentColor: '#7eb54e', minimapColor: '#56783d', groundColors: ['#4c6738', '#56733f', '#445e31', '#607d44'],
    roadColor: '#916e4b', roadEdge: '#6d5034', cliffTop: '#4e6b38', cliffFace: '#6f4e37', cliffDark: '#473021',
    ambientType: 'firefly', ambientColor: '#ffe97d', treeWeights: { conifer: 0.56, oak: 0.44 },
    detailWeights: { flowers: 0.42, bush: 0.25, rock: 0.16, stump: 0.09, fallen_log: 0.08 },
    treeDensity: 0.155, detailDensity: 0.095, enemies: ['slime_green', 'boar'],
    critters: ['chicken', 'cow', 'rabbit', 'cat'], anchor: { tx: 22, ty: 72 },
    miniBoss: { archetype: 'boar', name: 'Mossfang the Broodmother', level: 3 }
  },
  lantern_riverlands: {
    id: 'lantern_riverlands', mapId: 'verdant_expanse', name: 'Lantern Riverlands', levelRange: [2, 3],
    accentColor: '#4c9bd6', minimapColor: '#3f6e4b', groundColors: ['#44633e', '#4e6e44', '#3b5835', '#57774a'],
    roadColor: '#9a7752', roadEdge: '#6e5236', cliffTop: '#45643c', cliffFace: '#684c3a', cliffDark: '#402c20',
    ambientType: 'firefly', ambientColor: '#ffc966', treeWeights: { conifer: 0.5, oak: 0.5 },
    detailWeights: { flowers: 0.34, rock: 0.28, bush: 0.22, fallen_log: 0.08, stump: 0.08 },
    treeDensity: 0.13, detailDensity: 0.085, enemies: ['river_lurker', 'bandit_archer', 'slime_green'],
    critters: ['chicken', 'cow', 'rabbit', 'cat'], anchor: { tx: 54, ty: 54 },
    miniBoss: { archetype: 'bandit_archer', name: 'Captain Vaelen', level: 4 }
  },
  sunless_bramblewood: {
    id: 'sunless_bramblewood', mapId: 'verdant_expanse', name: 'Sunless Bramblewood', levelRange: [3, 4],
    accentColor: '#3db876', minimapColor: '#294834', groundColors: ['#2e4633', '#354f39', '#273c2c', '#3b563e'],
    roadColor: '#69533f', roadEdge: '#4a392a', cliffTop: '#314c35', cliffFace: '#544032', cliffDark: '#33251d',
    ambientType: 'spore', ambientColor: '#6df5a3', tintOverlay: 'rgba(12, 30, 22, 0.14)',
    treeWeights: { conifer: 0.78, oak: 0.12, dead_tree: 0.1 },
    detailWeights: { bush: 0.36, fallen_log: 0.2, rock: 0.2, stump: 0.16, flowers: 0.08 },
    treeDensity: 0.15, detailDensity: 0.08, enemies: ['wolf', 'treant', 'bandit_archer'],
    critters: ['raven', 'rabbit', 'cat'], anchor: { tx: 22, ty: 24 },
    miniBoss: { archetype: 'treant', name: 'Elder Ironbark', level: 4 }
  },
  sunken_barrowfield: {
    id: 'sunken_barrowfield', mapId: 'verdant_expanse', name: 'Sunken Barrowfield', levelRange: [4, 5],
    accentColor: '#6ed4cf', minimapColor: '#434d44', groundColors: ['#3e483e', '#465045', '#363f37', '#4e564a'],
    roadColor: '#6b675e', roadEdge: '#48453f', cliffTop: '#454e45', cliffFace: '#514f4c', cliffDark: '#2f2e2d',
    ruinFloor: '#5b5e5b', ambientType: 'wisp', ambientColor: '#76f2eb', tintOverlay: 'rgba(20, 32, 38, 0.14)',
    treeWeights: { dead_tree: 0.52, conifer: 0.48 },
    detailWeights: { gravestone: 0.44, rock: 0.24, bone_pile: 0.18, stump: 0.14 },
    treeDensity: 0.085, detailDensity: 0.09, enemies: ['skeleton', 'bone_acolyte', 'wolf'],
    critters: ['raven'], anchor: { tx: 78, ty: 74 },
    miniBoss: { archetype: 'bone_acolyte', name: 'Lich-Lord Morvath', level: 5 }
  },
  sovereign_glade: {
    id: 'sovereign_glade', mapId: 'verdant_expanse', name: 'Sovereign Glade', levelRange: [6, 6], isBossArea: true,
    accentColor: '#f2c95c', minimapColor: '#4f6d3b', groundColors: ['#3c5834', '#46643c', '#334c2c', '#536d40'],
    roadColor: '#7d735e', roadEdge: '#524b3d', cliffTop: '#3e5935', cliffFace: '#5f4938', cliffDark: '#3b2b20',
    ruinFloor: '#686b60', ambientType: 'firefly', ambientColor: '#ffd96b', treeWeights: { oak: 0.55, conifer: 0.45 },
    detailWeights: { flowers: 0.45, rock: 0.25, bush: 0.2, gravestone: 0.1 },
    treeDensity: 0.09, detailDensity: 0.07, enemies: ['treant', 'wolf', 'bone_acolyte'], anchor: { tx: 78, ty: 20 }
  },
  scorched_foothills: {
    id: 'scorched_foothills', mapId: 'cinderpeak_wastes', name: 'Scorched Foothills', levelRange: [6, 7],
    accentColor: '#e88b3a', minimapColor: '#694d38', groundColors: ['#5c4433', '#674c39', '#4f3a2b', '#73543c'],
    roadColor: '#826449', roadEdge: '#543e2d', cliffTop: '#5e4636', cliffFace: '#453129', cliffDark: '#261a16',
    ambientType: 'ember', ambientColor: '#ff9640', treeWeights: { charred_pine: 0.65, dead_tree: 0.35 },
    detailWeights: { rock: 0.46, bone_pile: 0.22, stump: 0.2, fallen_log: 0.12 },
    treeDensity: 0.09, detailDensity: 0.08, enemies: ['ash_hound', 'cinder_imp'],
    critters: ['raven'], anchor: { tx: 22, ty: 72 },
    miniBoss: { archetype: 'ash_hound', name: 'Cinderjaw Alpha', level: 8 }
  },
  obsidian_magma_crossing: {
    id: 'obsidian_magma_crossing', mapId: 'cinderpeak_wastes', name: 'Obsidian Magma Crossing', levelRange: [7, 9],
    accentColor: '#ff5d2e', minimapColor: '#5c3128', groundColors: ['#3b2c2a', '#443330', '#312423', '#4d3732'],
    roadColor: '#5c4b46', roadEdge: '#362b28', cliffTop: '#3e2f2d', cliffFace: '#2b2020', cliffDark: '#171111',
    ambientType: 'ember', ambientColor: '#ff6f2c', tintOverlay: 'rgba(60, 18, 8, 0.12)',
    treeWeights: { charred_pine: 0.8, dead_tree: 0.2 }, detailWeights: { rock: 0.6, bone_pile: 0.2, stump: 0.2 },
    treeDensity: 0.06, detailDensity: 0.075, enemies: ['magma_golem', 'cinder_imp', 'ash_hound'], anchor: { tx: 54, ty: 54 },
    miniBoss: { archetype: 'magma_golem', name: 'Obsidian Colossus', level: 9 }
  },
  basalt_cliffs: {
    id: 'basalt_cliffs', mapId: 'cinderpeak_wastes', name: 'Basalt Cliffs', levelRange: [8, 10],
    accentColor: '#f5b342', minimapColor: '#3d393f', groundColors: ['#343138', '#3c3840', '#2c2930', '#453d42'],
    roadColor: '#5c524b', roadEdge: '#38312d', cliffTop: '#3d3942', cliffFace: '#26232a', cliffDark: '#141217',
    ambientType: 'ember', ambientColor: '#ffbe4f', treeWeights: { charred_pine: 0.5, dead_tree: 0.25, crystal_spire: 0.25 },
    detailWeights: { rock: 0.62, bone_pile: 0.22, gravestone: 0.16 },
    treeDensity: 0.075, detailDensity: 0.085, enemies: ['pyromancer', 'magma_golem', 'ash_hound'], anchor: { tx: 22, ty: 24 },
    miniBoss: { archetype: 'pyromancer', name: 'Pyre-Lord Malis', level: 10 }
  },
  blighted_bonefields: {
    id: 'blighted_bonefields', mapId: 'cinderpeak_wastes', name: 'Blighted Bonefields', levelRange: [9, 11],
    accentColor: '#c475f5', minimapColor: '#4c3e4f', groundColors: ['#51484d', '#5c5258', '#443d42', '#61545c'],
    roadColor: '#6f6269', roadEdge: '#473e44', cliffTop: '#524750', cliffFace: '#392f38', cliffDark: '#211a21',
    ruinFloor: '#635963', ambientType: 'void_mote', ambientColor: '#d082ff', tintOverlay: 'rgba(34, 14, 42, 0.14)',
    treeWeights: { dead_tree: 0.72, void_monolith: 0.28 }, detailWeights: { bone_pile: 0.48, gravestone: 0.3, rock: 0.22 },
    treeDensity: 0.08, detailDensity: 0.1, enemies: ['ashen_wraith', 'pyromancer', 'skeleton'],
    critters: ['raven'], anchor: { tx: 78, ty: 74 },
    miniBoss: { archetype: 'ashen_wraith', name: 'Lady Veyra, Wraith Queen', level: 11 }
  },
  caldera_throne: {
    id: 'caldera_throne', mapId: 'cinderpeak_wastes', name: 'Caldera Throne', levelRange: [12, 12], isBossArea: true,
    accentColor: '#ff7733', minimapColor: '#592920', groundColors: ['#3d2320', '#482925', '#321c1a', '#522f27'],
    roadColor: '#69473a', roadEdge: '#402921', cliffTop: '#452824', cliffFace: '#2b1817', cliffDark: '#140a0a',
    ruinFloor: '#544542', ambientType: 'ember', ambientColor: '#ff8a3d', tintOverlay: 'rgba(55, 12, 8, 0.14)',
    treeWeights: { charred_pine: 0.6, void_monolith: 0.4 }, detailWeights: { rock: 0.55, bone_pile: 0.45 },
    treeDensity: 0.055, detailDensity: 0.06, enemies: ['magma_golem', 'pyromancer', 'ashen_wraith'], anchor: { tx: 78, ty: 20 }
  },
  snowpine_frontier: {
    id: 'snowpine_frontier', mapId: 'frostveil_reach', name: 'Snowpine Frontier', levelRange: [12, 13],
    accentColor: '#8cd3ff', minimapColor: '#a6bdd4', groundColors: ['#b6c9db', '#c5d6e6', '#a4b9ce', '#d1e0ed'],
    roadColor: '#8b99ab', roadEdge: '#667487', cliffTop: '#bfd1e2', cliffFace: '#607691', cliffDark: '#38485c',
    ambientType: 'snow', ambientColor: '#eef8ff', treeWeights: { frost_pine: 0.85, dead_tree: 0.15 },
    detailWeights: { rock: 0.45, bush: 0.25, stump: 0.15, fallen_log: 0.15 },
    treeDensity: 0.115, detailDensity: 0.07, enemies: ['wolf_frost', 'slime_ice'],
    critters: ['raven', 'rabbit'], anchor: { tx: 22, ty: 72 },
    miniBoss: { archetype: 'wolf_frost', name: 'Glacierfang Alpha', level: 13 }
  },
  mirror_glacier_river: {
    id: 'mirror_glacier_river', mapId: 'frostveil_reach', name: 'Mirror Glacier River', levelRange: [13, 15],
    accentColor: '#66c7ff', minimapColor: '#7ca2c4', groundColors: ['#8faec9', '#9ebbd4', '#7d9db8', '#aec7dd'],
    roadColor: '#6d7e91', roadEdge: '#4d5b6b', cliffTop: '#9cb7cf', cliffFace: '#48607a', cliffDark: '#27384a',
    ambientType: 'snow', ambientColor: '#dff2ff', tintOverlay: 'rgba(18, 42, 70, 0.1)',
    treeWeights: { frost_pine: 0.72, crystal_spire: 0.28 }, detailWeights: { rock: 0.55, gravestone: 0.2, stump: 0.25 },
    treeDensity: 0.08, detailDensity: 0.07, enemies: ['frost_revenant', 'wolf_frost', 'slime_ice'], anchor: { tx: 54, ty: 54 },
    miniBoss: { archetype: 'frost_revenant', name: 'Frostwarden Skadi', level: 15 }
  },
  crystal_spire_glade: {
    id: 'crystal_spire_glade', mapId: 'frostveil_reach', name: 'Crystal Spire Glade', levelRange: [14, 16],
    accentColor: '#5cf0f7', minimapColor: '#4c7ca1', groundColors: ['#4a7496', '#5683a8', '#3e6485', '#6492b8'],
    roadColor: '#6d8ca6', roadEdge: '#445f78', cliffTop: '#5b8ab0', cliffFace: '#2e5170', cliffDark: '#192f45',
    ruinFloor: '#779cb8', ambientType: 'wisp', ambientColor: '#75f7ff', tintOverlay: 'rgba(10, 38, 66, 0.12)',
    treeWeights: { crystal_spire: 0.62, frost_pine: 0.38 }, detailWeights: { rock: 0.65, flowers: 0.15, gravestone: 0.2 },
    treeDensity: 0.095, detailDensity: 0.065, enemies: ['arcane_sentinel', 'frost_revenant', 'slime_ice'], anchor: { tx: 22, ty: 24 },
    miniBoss: { archetype: 'arcane_sentinel', name: 'Arcane Archon', level: 16 }
  },
  shapers_voidscar: {
    id: 'shapers_voidscar', mapId: 'frostveil_reach', name: "Shaper's Voidscar", levelRange: [15, 17],
    accentColor: '#b56bff', minimapColor: '#36234d', groundColors: ['#291b3b', '#322247', '#201430', '#3a2752'],
    roadColor: '#4c3a63', roadEdge: '#2e2140', cliffTop: '#33224a', cliffFace: '#1e142e', cliffDark: '#0f091a',
    ruinFloor: '#47365e', ambientType: 'void_mote', ambientColor: '#ca8aff', tintOverlay: 'rgba(26, 8, 48, 0.16)',
    treeWeights: { void_monolith: 0.68, dead_tree: 0.32 }, detailWeights: { rock: 0.45, bone_pile: 0.35, gravestone: 0.2 },
    treeDensity: 0.085, detailDensity: 0.08, enemies: ['void_stalker', 'chaos_weaver', 'slime_void'], anchor: { tx: 78, ty: 74 },
    miniBoss: { archetype: 'void_stalker', name: 'Rift Stalker Prime', level: 17 }
  },
  nexus_of_the_exile: {
    id: 'nexus_of_the_exile', mapId: 'frostveil_reach', name: 'Nexus of the Exile', levelRange: [18, 18], isBossArea: true,
    accentColor: '#e8a6ff', minimapColor: '#4c2c6b', groundColors: ['#241f3b', '#2e274a', '#1b172e', '#382e57'],
    roadColor: '#564c7d', roadEdge: '#322c4d', cliffTop: '#2f284d', cliffFace: '#1b1630', cliffDark: '#0e0a1a',
    ruinFloor: '#49416e', ambientType: 'void_mote', ambientColor: '#e8b3ff', tintOverlay: 'rgba(20, 10, 42, 0.15)',
    treeWeights: { void_monolith: 0.5, crystal_spire: 0.5 }, detailWeights: { rock: 0.6, gravestone: 0.4 },
    treeDensity: 0.06, detailDensity: 0.055, enemies: ['void_stalker', 'arcane_sentinel', 'chaos_weaver'], anchor: { tx: 78, ty: 20 }
  },
  void_sanctum_arena: {
    id: 'void_sanctum_arena', mapId: 'void_sanctum', name: 'Sanctum of the Breach', levelRange: [12, 18], isBossArea: true,
    accentColor: '#e07aff', minimapColor: '#3a1a59', groundColors: ['#1e112e', '#29173d', '#150b21', '#361f52'],
    roadColor: '#57367d', roadEdge: '#301b47', cliffTop: '#311a4a', cliffFace: '#1b0d2b', cliffDark: '#0b0514',
    ruinFloor: '#40295c', ambientType: 'void_mote', ambientColor: '#f09cff', tintOverlay: 'rgba(32, 8, 52, 0.18)',
    treeWeights: { void_monolith: 0.85, crystal_spire: 0.15 }, detailWeights: { bone_pile: 0.35, rock: 0.4, gravestone: 0.25 },
    treeDensity: 0.075, detailDensity: 0.06, enemies: ['void_stalker', 'chaos_weaver', 'slime_void'], anchor: { tx: 28, ty: 28 }
  }
};

export const TERRITORIES: Record<TerritoryId, TerritoryDef> = { ...BASE_TERRITORIES, ...EXTRA_TERRITORIES };

export interface EnemyTemplate {
  name: string; hp: number; damage: number; speed: number; radius: number;
  aggroRange: number; attackRange: number; attackCooldown: number;
  behavior: 'hop' | 'melee' | 'charge' | 'ranged' | 'caster' | 'boss';
}

export const ENEMY_TEMPLATES: Record<EnemyArchetype, EnemyTemplate> = {
  slime_green: { name: 'Moss Slime', hp: 32, damage: 7, speed: 34, radius: 7, aggroRange: 110, attackRange: 15, attackCooldown: 1.15, behavior: 'hop' },
  slime_ice: { name: 'Rime Slime', hp: 40, damage: 9, speed: 36, radius: 7, aggroRange: 120, attackRange: 15, attackCooldown: 1.1, behavior: 'hop' },
  slime_void: { name: 'Void Slime', hp: 46, damage: 11, speed: 40, radius: 7, aggroRange: 130, attackRange: 15, attackCooldown: 1.0, behavior: 'hop' },
  boar: { name: 'Wild Boar', hp: 48, damage: 10, speed: 52, radius: 8, aggroRange: 125, attackRange: 17, attackCooldown: 1.25, behavior: 'charge' },
  wolf: { name: 'Bramble Wolf', hp: 44, damage: 11, speed: 62, radius: 8, aggroRange: 140, attackRange: 16, attackCooldown: 0.95, behavior: 'charge' },
  wolf_frost: { name: 'Frost Wolf', hp: 52, damage: 12, speed: 66, radius: 8, aggroRange: 145, attackRange: 16, attackCooldown: 0.9, behavior: 'charge' },
  ash_hound: { name: 'Ash Hound', hp: 50, damage: 12, speed: 64, radius: 8, aggroRange: 145, attackRange: 16, attackCooldown: 0.95, behavior: 'charge' },
  bandit_archer: { name: 'Bandit Archer', hp: 36, damage: 10, speed: 42, radius: 7, aggroRange: 175, attackRange: 120, attackCooldown: 1.6, behavior: 'ranged' },
  river_lurker: { name: 'River Lurker', hp: 46, damage: 11, speed: 46, radius: 8, aggroRange: 125, attackRange: 16, attackCooldown: 1.05, behavior: 'melee' },
  treant: { name: 'Bramble Treant', hp: 92, damage: 15, speed: 30, radius: 10, aggroRange: 125, attackRange: 20, attackCooldown: 1.5, behavior: 'melee' },
  skeleton: { name: 'Barrow Skeleton', hp: 54, damage: 12, speed: 44, radius: 7, aggroRange: 135, attackRange: 16, attackCooldown: 1.05, behavior: 'melee' },
  bone_acolyte: { name: 'Bone Acolyte', hp: 44, damage: 12, speed: 38, radius: 7, aggroRange: 180, attackRange: 130, attackCooldown: 1.75, behavior: 'caster' },
  cinder_imp: { name: 'Cinder Imp', hp: 42, damage: 11, speed: 56, radius: 7, aggroRange: 155, attackRange: 105, attackCooldown: 1.45, behavior: 'ranged' },
  magma_golem: { name: 'Magma Golem', hp: 108, damage: 17, speed: 28, radius: 11, aggroRange: 130, attackRange: 22, attackCooldown: 1.6, behavior: 'melee' },
  pyromancer: { name: 'Obsidian Pyromancer', hp: 52, damage: 14, speed: 38, radius: 7, aggroRange: 185, attackRange: 135, attackCooldown: 1.7, behavior: 'caster' },
  ashen_wraith: { name: 'Ashen Wraith', hp: 62, damage: 14, speed: 54, radius: 8, aggroRange: 160, attackRange: 115, attackCooldown: 1.4, behavior: 'caster' },
  frost_revenant: { name: 'Frost Revenant', hp: 74, damage: 15, speed: 46, radius: 8, aggroRange: 145, attackRange: 18, attackCooldown: 1.05, behavior: 'melee' },
  arcane_sentinel: { name: 'Arcane Sentinel', hp: 82, damage: 16, speed: 40, radius: 9, aggroRange: 190, attackRange: 140, attackCooldown: 1.55, behavior: 'caster' },
  void_stalker: { name: 'Void Stalker', hp: 78, damage: 17, speed: 66, radius: 8, aggroRange: 170, attackRange: 18, attackCooldown: 0.9, behavior: 'charge' },
  chaos_weaver: { name: 'Chaos Weaver', hp: 66, damage: 17, speed: 42, radius: 8, aggroRange: 195, attackRange: 145, attackCooldown: 1.5, behavior: 'caster' },
  boss_brambleheart: { name: 'Brambleheart, Warden of Roots', hp: 540, damage: 18, speed: 36, radius: 16, aggroRange: 180, attackRange: 26, attackCooldown: 1.4, behavior: 'boss' },
  boss_ignis: { name: 'Ignis, The Ashen Archon', hp: 820, damage: 22, speed: 40, radius: 16, aggroRange: 190, attackRange: 28, attackCooldown: 1.35, behavior: 'boss' },
  boss_malakor: { name: 'Malakor, Weaver of Realms', hp: 1120, damage: 25, speed: 46, radius: 16, aggroRange: 210, attackRange: 28, attackCooldown: 1.25, behavior: 'boss' },
  boss_azathul: { name: 'Azathul, Sovereign of the Breach', hp: 980, damage: 24, speed: 48, radius: 16, aggroRange: 220, attackRange: 28, attackCooldown: 1.2, behavior: 'boss' }
};

export const RARE_ENEMY_MODS = [
  'Hasted', 'Extra Life', 'Elemental Resistance', 'Powerful Crits',
  'Flame Touched', 'Frost Weaver', 'Swift', 'Volatile', 'Nightmare', 'Stalker'
];

export const NORMAL_MAP_MOD: MapModifier = {
  id: 'normal', name: 'Normal Map', rarity: 'normal',
  packSizeMult: 1, rarityMult: 1, monsterDmgMult: 1, monsterHpMult: 1, xpMult: 1,
  lines: ['Unmodified Atlas territory']
};

export const MAGIC_MAP_MODS: MapModifier[] = [
  { id: 'horde', name: 'Teeming Map', rarity: 'magic', packSizeMult: 1.3, rarityMult: 1.25, monsterDmgMult: 1.05, monsterHpMult: 1.1, xpMult: 1.25, lines: ['+30% Monster Pack Size', '+25% Item Rarity & XP'] },
  { id: 'frenzied', name: 'Frenzied Map', rarity: 'magic', packSizeMult: 1.15, rarityMult: 1.35, monsterDmgMult: 1.2, monsterHpMult: 1.15, xpMult: 1.3, lines: ['+20% Monster Damage', '+35% Item Rarity'] },
  { id: 'fortified', name: 'Armored Map', rarity: 'magic', packSizeMult: 1.2, rarityMult: 1.3, monsterDmgMult: 1.05, monsterHpMult: 1.3, xpMult: 1.3, lines: ['+30% Monster Life', '+30% Item Rarity & XP'] }
];

export const RARE_MAP_MODS: MapModifier[] = [
  { id: 'cataclysm', name: 'Cataclysmic Map', rarity: 'rare', packSizeMult: 1.45, rarityMult: 1.75, monsterDmgMult: 1.3, monsterHpMult: 1.35, xpMult: 1.6, lines: ['+45% Pack Size', '+30% Monster Damage & Life', '+75% Item Rarity'] },
  { id: 'eldritch', name: 'Eldritch Harvest', rarity: 'rare', packSizeMult: 1.5, rarityMult: 1.85, monsterDmgMult: 1.25, monsterHpMult: 1.4, xpMult: 1.7, lines: ['+50% Pack Size', '+40% Monster Life', '+85% Item Rarity & +70% XP'] }
];

export function rollMapModifier(rarity: 'normal' | 'magic' | 'rare'): MapModifier {
  if (rarity === 'normal') return { ...NORMAL_MAP_MOD };
  if (rarity === 'magic') return { ...MAGIC_MAP_MODS[Math.floor(Math.random() * MAGIC_MAP_MODS.length)] };
  return { ...RARE_MAP_MODS[Math.floor(Math.random() * RARE_MAP_MODS.length)] };
}
