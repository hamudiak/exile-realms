import {
  BossMusicTheme,
  CritterKind,
  EnemyArchetype,
  MapDef,
  MapId,
  MapSaga,
  PropType,
  TerritoryDef,
  TerritoryId
} from './types';

export const MAX_MAPS = 180;

export const SAGA_INFO: Record<MapSaga, { label: string; color: string }> = {
  exile: { label: 'Exile Realms', color: '#e0b96a' },
  tl1: { label: 'Torchlight I', color: '#38bdf8' },
  tl2: { label: 'Torchlight II', color: '#fb923c' },
  tl3: { label: 'Torchlight III', color: '#f472b6' },
  minecraft: { label: 'Minecraft', color: '#4ade80' },
  atlas_shaper: { label: 'Atlas of Worlds', color: '#fbbf24' },
  abyssal_depths: { label: 'Abyssal Delve', color: '#22d3ee' },
  celestial_rift: { label: 'Celestial Astral', color: '#a78bfa' },
  nether_dominion: { label: 'Infernal Dominion', color: '#fb7185' },
  eternal_void: { label: 'Eternal Endgame', color: '#e879f9' },
  void: { label: 'Void Breach', color: '#c084fc' }
};

interface MapSeedSpec {
  id: MapId;
  name: string;
  subtitle: string;
  saga: MapSaga;
  bossMusic: BossMusicTheme;
  levelRange: [number, number];
  riverStyle: 'water' | 'lava' | 'glacier';
  bridgeStyle: 'wood' | 'iron' | 'frost_wood';
  water: [string, string, string, string]; // base, mid, foam, bank
  ground: [string, string, string, string];
  road: [string, string];
  cliff: [string, string, string];
  accent: string;
  minimap: string;
  ambient: TerritoryDef['ambientType'];
  ambientColor: string;
  tint?: string;
  trees: Partial<Record<PropType, number>>;
  details: Partial<Record<PropType, number>>;
  enemies: EnemyArchetype[];
  critters?: CritterKind[];
  bossArch: EnemyArchetype;
  bossName: string;
  musicScale: 'dorian' | 'phrygian' | 'lydian';
  territoryNames: [string, string, string, string, string];
  miniBossNames: [string, string, string, string];
}

function buildMapFromSpec(spec: MapSeedSpec, order: number): { map: MapDef; territories: TerritoryDef[] } {
  const anchors = [
    { tx: 22, ty: 72 },
    { tx: 54, ty: 54 },
    { tx: 22, ty: 24 },
    { tx: 78, ty: 74 },
    { tx: 78, ty: 20 }
  ];
  const tids: TerritoryId[] = spec.territoryNames.map((_, i) => `${spec.id}_t${i}`);
  const lvMin = spec.levelRange[0];
  const lvMax = spec.levelRange[1];
  const span = Math.max(1, lvMax - lvMin);

  const territories: TerritoryDef[] = spec.territoryNames.map((tName, i) => {
    const isBoss = i === 4;
    const tLv0 = isBoss ? lvMax : Math.min(lvMax, Math.round(lvMin + (span * i) / 5));
    const tLv1 = isBoss ? lvMax : Math.min(lvMax, tLv0 + 1);
    const mbArch = spec.enemies[i % spec.enemies.length] ?? 'skeleton';
    return {
      id: tids[i],
      mapId: spec.id,
      name: tName,
      levelRange: [tLv0, tLv1],
      isBossArea: isBoss,
      accentColor: spec.accent,
      minimapColor: spec.minimap,
      groundColors: spec.ground,
      roadColor: spec.road[0],
      roadEdge: spec.road[1],
      cliffTop: spec.cliff[0],
      cliffFace: spec.cliff[1],
      cliffDark: spec.cliff[2],
      ruinFloor: spec.road[0],
      ambientType: spec.ambient,
      ambientColor: spec.ambientColor,
      tintOverlay: spec.tint,
      treeWeights: spec.trees,
      detailWeights: spec.details,
      treeDensity: isBoss ? 0.065 : i === 2 ? 0.14 : 0.1,
      detailDensity: 0.08,
      enemies: spec.enemies,
      critters: i <= 1 ? spec.critters : undefined,
      anchor: anchors[i],
      miniBoss: isBoss ? undefined : { archetype: mbArch, name: spec.miniBossNames[i], level: Math.max(tLv1, tLv0 + 1) }
    };
  });

  const map: MapDef = {
    id: spec.id,
    name: spec.name,
    subtitle: spec.subtitle,
    saga: spec.saga,
    bossMusic: spec.bossMusic,
    levelRange: spec.levelRange,
    riverStyle: spec.riverStyle,
    bridgeStyle: spec.bridgeStyle,
    waterBase: spec.water[0],
    waterMid: spec.water[1],
    waterFoam: spec.water[2],
    waterBank: spec.water[3],
    bossArchetype: spec.bossArch,
    bossName: spec.bossName,
    bossLevel: spec.levelRange[1],
    territories: tids,
    order,
    musicScale: spec.musicScale
  };

  return { map, territories };
}

const EXTRA_MAP_SPECS: MapSeedSpec[] = [
  // ================= TORCHLIGHT I (6) =================
  {
    id: 'tl1_ember_mines', name: 'Ember Mines', subtitle: 'Torchlight I — Glowing ember veins & timber tunnels',
    saga: 'tl1', bossMusic: 'clockwork', levelRange: [2, 6], riverStyle: 'water', bridgeStyle: 'wood',
    water: ['#163b5c', '#2a77a8', '#8ce0ff', '#3b322b'], ground: ['#4f4236', '#5e4e3f', '#42362c', '#6e5a47'],
    road: ['#876f56', '#5c4b3a'], cliff: ['#594b3e', '#362d26', '#1f1a16'], accent: '#38bdf8', minimap: '#59483b',
    ambient: 'ember', ambientColor: '#66d9ff', trees: { charred_pine: 0.5, crystal_spire: 0.5 },
    details: { rock: 0.5, bone_pile: 0.25, stump: 0.25 }, enemies: ['skeleton', 'bandit_archer', 'cinder_imp'],
    bossArch: 'boss_ignis', bossName: 'Brink, Corrupt Alchemist', musicScale: 'dorian',
    territoryNames: ['Minehead Camp', 'Ember Veins', 'Deep Shafts', 'Forgotten Rail', 'The Ember Core'],
    miniBossNames: ['Foreman Crag', 'Vein Stalker', 'Soot Fang', 'Tunnel Breaker']
  },
  {
    id: 'tl1_crypt_depths', name: 'Order Crypts', subtitle: 'Torchlight I — Haunted tombstones & spectral halls',
    saga: 'tl1', bossMusic: 'void', levelRange: [4, 8], riverStyle: 'water', bridgeStyle: 'iron',
    water: ['#1c2e45', '#2f5273', '#9ed9e8', '#33363b'], ground: ['#3a3e47', '#434852', '#2f323b', '#4e5461'],
    road: ['#666b75', '#3e414a'], cliff: ['#474b57', '#2b2e36', '#191b21'], accent: '#6ee7b7', minimap: '#414752',
    ambient: 'wisp', ambientColor: '#76f2d8', tint: 'rgba(18, 28, 36, 0.14)', trees: { dead_tree: 0.7, void_monolith: 0.3 },
    details: { gravestone: 0.55, bone_pile: 0.3, rock: 0.15 }, enemies: ['skeleton', 'bone_acolyte', 'ashen_wraith'],
    bossArch: 'boss_malakor', bossName: 'King Revenant', musicScale: 'phrygian',
    territoryNames: ['Sunken Nave', 'Bone Cloister', 'Wailing Gallery', 'Ossuary Vault', 'Royal Sepulcher'],
    miniBossNames: ['Grave Warden', 'Crypt Keeper', 'Bone Lord', 'Dread Prelate']
  },
  {
    id: 'tl1_tumbling_caverns', name: 'Tumbling Caverns', subtitle: 'Torchlight I — Underground rivers & glowing fungi',
    saga: 'tl1', bossMusic: 'woodland', levelRange: [5, 10], riverStyle: 'water', bridgeStyle: 'wood',
    water: ['#12404d', '#1f7080', '#96f2ff', '#2a4542'], ground: ['#2d4745', '#355451', '#233837', '#446b65'],
    road: ['#61756f', '#3d4d48'], cliff: ['#36524e', '#203330', '#121f1d'], accent: '#2dd4bf', minimap: '#31524e',
    ambient: 'spore', ambientColor: '#5ef2d6', trees: { crystal_spire: 0.65, conifer: 0.35 },
    details: { rock: 0.5, bush: 0.3, fallen_log: 0.2 }, enemies: ['river_lurker', 'slime_green', 'treant'],
    bossArch: 'boss_brambleheart', bossName: 'Krakenjaw the Deep', musicScale: 'dorian',
    territoryNames: ['Moss Grotto', 'Azure Rapids', 'Glowcap Hollow', 'Tide Cavern', 'Abyssal Pool'],
    miniBossNames: ['Sporeback', 'Rippleclaw', 'Dampmaw', 'Elder Glowcap']
  },
  {
    id: 'tl1_molten_prison', name: 'Molten Prison', subtitle: 'Torchlight I — Volcanic cells & chained lava rivers',
    saga: 'tl1', bossMusic: 'volcanic', levelRange: [7, 12], riverStyle: 'lava', bridgeStyle: 'iron',
    water: ['#9e220d', '#eb5a1c', '#ffd166', '#33221d'], ground: ['#452d28', '#52342e', '#38231f', '#633c33'],
    road: ['#6e5049', '#422e2a'], cliff: ['#472d27', '#2b1a17', '#170d0c'], accent: '#fb923c', minimap: '#59332b',
    ambient: 'ember', ambientColor: '#ff8a3d', tint: 'rgba(50,15,8,0.12)', trees: { charred_pine: 0.7, dead_tree: 0.3 },
    details: { rock: 0.6, bone_pile: 0.4 }, enemies: ['magma_golem', 'cinder_imp', 'pyromancer'],
    bossArch: 'boss_ignis', bossName: 'Warden Kraxus', musicScale: 'phrygian',
    territoryNames: ['Ash Gate', 'Lava Causeway', 'Iron Cells', 'Furnace Pit', 'Execution Ring'],
    miniBossNames: ['Chainbreaker', 'Slag Brute', 'Ember Jailer', 'Pyre Hound']
  },
  {
    id: 'tl1_dwarven_fortress', name: 'Dwarven Fortress', subtitle: 'Torchlight I — Bronze clockwork halls & stone vaults',
    saga: 'tl1', bossMusic: 'clockwork', levelRange: [9, 14], riverStyle: 'water', bridgeStyle: 'iron',
    water: ['#263d52', '#3c688c', '#b5dcff', '#453d33'], ground: ['#594d3d', '#665845', '#4a3f32', '#786750'],
    road: ['#8f7a5c', '#5e4f3b'], cliff: ['#635542', '#3d3428', '#241e17'], accent: '#f5b342', minimap: '#66553f',
    ambient: 'firefly', ambientColor: '#ffd466', trees: { crystal_spire: 0.45, conifer: 0.55 },
    details: { rock: 0.55, gravestone: 0.25, stump: 0.2 }, enemies: ['arcane_sentinel', 'magma_golem', 'bandit_archer'],
    bossArch: 'boss_ignis', bossName: 'Automaton Prime', musicScale: 'dorian',
    territoryNames: ['Bronze Gate', 'Gear Foundry', 'Vaulted Hall', 'Anvil Ridge', 'Throne of Brass'],
    miniBossNames: ['Cog Crusher', 'Brass Warden', 'Steam Knight', 'Rune Forgemaster']
  },
  {
    id: 'tl1_black_palace', name: 'Black Palace', subtitle: 'Torchlight I — Corrupted ember citadel of Ordrak',
    saga: 'tl1', bossMusic: 'void', levelRange: [11, 16], riverStyle: 'lava', bridgeStyle: 'iron',
    water: ['#36124d', '#6f22a8', '#e6a6ff', '#211829'], ground: ['#261f30', '#2f273b', '#1d1726', '#3a2f4a'],
    road: ['#524663', '#31293d'], cliff: ['#322940', '#1e1826', '#0f0c14'], accent: '#c084fc', minimap: '#322640',
    ambient: 'void_mote', ambientColor: '#d082ff', tint: 'rgba(24,10,38,0.16)', trees: { void_monolith: 0.75, dead_tree: 0.25 },
    details: { gravestone: 0.45, bone_pile: 0.35, rock: 0.2 }, enemies: ['void_stalker', 'chaos_weaver', 'ashen_wraith'],
    bossArch: 'boss_malakor', bossName: 'Ordrak, Ember Dragon', musicScale: 'phrygian',
    territoryNames: ['Obsidian Steps', 'Shadow Court', 'Rift Gallery', 'Palace Spire', 'Ordrak’s Sanctum'],
    miniBossNames: ['Void Herald', 'Dark Alchemist', 'Palace Guard', 'Ember Corruptor']
  },

  // ================= TORCHLIGHT II (6) =================
  {
    id: 'tl2_estherian_steppes', name: 'Estherian Steppes', subtitle: 'Torchlight II — Golden highlands & windswept cliffs',
    saga: 'tl2', bossMusic: 'heroic', levelRange: [1, 5], riverStyle: 'water', bridgeStyle: 'wood',
    water: ['#1d4e7a', '#3176b0', '#c4e6ff', '#575436'], ground: ['#6f6b3a', '#7d7841', '#5c5830', '#968f4d'],
    road: ['#a6855c', '#735a3c'], cliff: ['#736c3e', '#544530', '#33291c'], accent: '#fbbf24', minimap: '#78733d',
    ambient: 'firefly', ambientColor: '#ffe885', trees: { oak: 0.7, conifer: 0.3 },
    details: { flowers: 0.4, rock: 0.35, bush: 0.25 }, enemies: ['boar', 'wolf', 'bandit_archer'],
    critters: ['chicken', 'cow', 'rabbit'], bossArch: 'boss_brambleheart', bossName: 'General Grell', musicScale: 'dorian',
    territoryNames: ['Enclave Road', 'Temple Steppes', 'Canyon Pass', 'Ruined Watch', 'Warlord’s Ridge'],
    miniBossNames: ['Sturm the Raider', 'Steppe Alpha', 'Rift Bandit', 'Redmane Brute']
  },
  {
    id: 'tl2_frosted_hills', name: 'Frosted Hills', subtitle: 'Torchlight II — Snow-bound timberlands & ice gorges',
    saga: 'tl2', bossMusic: 'glacial', levelRange: [5, 9], riverStyle: 'glacier', bridgeStyle: 'frost_wood',
    water: ['#21547c', '#3c84b8', '#e6f7ff', '#7d98b0'], ground: ['#9cb6cc', '#acc4d9', '#8aa6bd', '#c2d6e8'],
    road: ['#6b7b8f', '#4b5766'], cliff: ['#8ca4ba', '#4e637a', '#2d3b4a'], accent: '#7dd3fc', minimap: '#90acc4',
    ambient: 'snow', ambientColor: '#eef8ff', trees: { frost_pine: 0.85, dead_tree: 0.15 },
    details: { rock: 0.5, stump: 0.25, fallen_log: 0.25 }, enemies: ['wolf_frost', 'slime_ice', 'frost_revenant'],
    critters: ['rabbit', 'raven'], bossArch: 'boss_malakor', bossName: 'Ezrek the Frostbound', musicScale: 'lydian',
    territoryNames: ['Snowbound Trail', 'Ice Gorge', 'Hunter’s Ridge', 'Frozen Hollow', 'Winter Peak'],
    miniBossNames: ['Tundra Fang', 'Ice Reaver', 'Frost Shaman', 'Glacier Brute']
  },
  {
    id: 'tl2_mana_wastes', name: 'Mana Wastes', subtitle: 'Torchlight II — Sun-bleached deserts & arcane oases',
    saga: 'tl2', bossMusic: 'volcanic', levelRange: [7, 11], riverStyle: 'water', bridgeStyle: 'wood',
    water: ['#1b5c78', '#2f98bd', '#a6f0ff', '#9c7e4f'], ground: ['#9c7c4e', '#ad8a58', '#856941', '#c49f68'],
    road: ['#ba9765', '#7d633f'], cliff: ['#9e7b49', '#6b502c', '#3d2c17'], accent: '#f59e0b', minimap: '#9e7f52',
    ambient: 'ember', ambientColor: '#ffe078', trees: { crystal_spire: 0.55, dead_tree: 0.45 },
    details: { rock: 0.55, bone_pile: 0.3, bush: 0.15 }, enemies: ['cinder_imp', 'pyromancer', 'arcane_sentinel'],
    bossArch: 'boss_ignis', bossName: 'Djinn Sovereign', musicScale: 'phrygian',
    territoryNames: ['Dune Outpost', 'Mirage Oasis', 'Salt Flats', 'Sunken Obelisk', 'Sandstorm Throne'],
    miniBossNames: ['Dune Viper', 'Sun Cultist', 'Mirage Warden', 'Sand Golem']
  },
  {
    id: 'tl2_grunnheim_bog', name: 'Grunnheim Bog', subtitle: 'Torchlight II — Misty swamps, gnarled roots & lanterns',
    saga: 'tl2', bossMusic: 'woodland', levelRange: [9, 13], riverStyle: 'water', bridgeStyle: 'wood',
    water: ['#1d3b2b', '#2d5c42', '#8ce0b3', '#36402f'], ground: ['#374736', '#40523e', '#2d3b2c', '#4d6149'],
    road: ['#615946', '#3d372b'], cliff: ['#3c4a39', '#4a3d30', '#2b221b'], accent: '#4ade80', minimap: '#3b4f3a',
    ambient: 'spore', ambientColor: '#7af09a', tint: 'rgba(18,32,20,0.14)', trees: { dead_tree: 0.5, oak: 0.3, conifer: 0.2 },
    details: { cattail: 0.3, rock: 0.3, fallen_log: 0.25, gravestone: 0.15 }, enemies: ['treant', 'river_lurker', 'bone_acolyte'],
    critters: ['raven'], bossArch: 'boss_brambleheart', bossName: 'Blighted Hag Queen', musicScale: 'dorian',
    territoryNames: ['Reed Marsh', 'Sunken Causeway', 'Willow Rot', 'Witch’s Fen', 'Heart of the Bog'],
    miniBossNames: ['Bog Crawler', 'Fen Stalker', 'Mire Witch', 'Rotbark Elder']
  },
  {
    id: 'tl2_sundered_battlefield', name: 'Sundered Battlefield', subtitle: 'Torchlight II — War-torn plains & spectral siege lines',
    saga: 'tl2', bossMusic: 'heroic', levelRange: [11, 15], riverStyle: 'lava', bridgeStyle: 'iron',
    water: ['#6e2816', '#b3461f', '#ffb866', '#403834'], ground: ['#4d4642', '#59504c', '#3d3734', '#6b6059'],
    road: ['#786a62', '#4d443e'], cliff: ['#524844', '#332d2a', '#1c1816'], accent: '#f87171', minimap: '#544a45',
    ambient: 'ember', ambientColor: '#ff965e', trees: { dead_tree: 0.6, charred_pine: 0.4 },
    details: { bone_pile: 0.4, gravestone: 0.35, rock: 0.25 }, enemies: ['skeleton', 'ashen_wraith', 'pyromancer'],
    bossArch: 'boss_ignis', bossName: 'Iron Warlord Vane', musicScale: 'phrygian',
    territoryNames: ['Broken Trench', 'Siege Bridge', 'Fallen Banner', 'Ash Crater', 'Command Citadel'],
    miniBossNames: ['Siege Captain', 'Ghost Archer', 'Ash Knight', 'War Brute']
  },
  {
    id: 'tl2_clockwork_core', name: 'Clockwork Core', subtitle: 'Torchlight II — Netherlord’s mechanical heart & gears',
    saga: 'tl2', bossMusic: 'clockwork', levelRange: [14, 18], riverStyle: 'water', bridgeStyle: 'iron',
    water: ['#1a3c59', '#2b77ab', '#85e6ff', '#4a3d29'], ground: ['#4a3f2f', '#594b38', '#3a3124', '#6e5c42'],
    road: ['#877250', '#544631'], cliff: ['#5c4c36', '#382f22', '#1f1912'], accent: '#fbbf24', minimap: '#5e4f38',
    ambient: 'firefly', ambientColor: '#66e6ff', trees: { crystal_spire: 0.6, void_monolith: 0.4 },
    details: { rock: 0.6, bone_pile: 0.4 }, enemies: ['arcane_sentinel', 'magma_golem', 'chaos_weaver'],
    bossArch: 'boss_malakor', bossName: 'The Netherlord', musicScale: 'lydian',
    territoryNames: ['Outer Dynamo', 'Brass Conduit', 'Steam Spire', 'Tesla Ring', 'The Core Reactor'],
    miniBossNames: ['Dynamo Guard', 'Clockwork Titan', 'Arc Conduit', 'Prime Gearsmith']
  },

  // ================= TORCHLIGHT III (5) =================
  {
    id: 'tl3_goblin_frontier', name: 'Goblin Frontier', subtitle: 'Torchlight III — Lush frontier forts & campfire trails',
    saga: 'tl3', bossMusic: 'woodland', levelRange: [1, 5], riverStyle: 'water', bridgeStyle: 'wood',
    water: ['#1f4a73', '#326da3', '#b8e2ff', '#3a5432'], ground: ['#4b6935', '#58783e', '#40592d', '#6d8f4c'],
    road: ['#9e784f', '#6b5033'], cliff: ['#54703b', '#694e36', '#3d2c1e'], accent: '#a3e635', minimap: '#52733a',
    ambient: 'firefly', ambientColor: '#fff08a', trees: { oak: 0.55, conifer: 0.45 },
    details: { flowers: 0.35, bush: 0.3, rock: 0.2, fallen_log: 0.15 }, enemies: ['boar', 'bandit_archer', 'slime_green'],
    critters: ['chicken', 'cow', 'rabbit'], bossArch: 'boss_brambleheart', bossName: 'Bigfoot Gobb', musicScale: 'dorian',
    territoryNames: ['Trevail Point', 'Goblin Camp', 'Briar Ridge', 'Woodcut Trail', 'War Chief’s Fort'],
    miniBossNames: ['Scraptooth', 'Boomer Goblin', 'Ridge Bandit', 'Timber Brute']
  },
  {
    id: 'tl3_hyvid_caverns', name: 'Hyvid Caverns', subtitle: 'Torchlight III — Bioluminescent hive tunnels & silk webs',
    saga: 'tl3', bossMusic: 'void', levelRange: [4, 9], riverStyle: 'water', bridgeStyle: 'wood',
    water: ['#263d1f', '#426b2f', '#b2ff80', '#2e2b36'], ground: ['#353342', '#3f3d4f', '#2b2936', '#4f4c63'],
    road: ['#5e5a70', '#3d3a4a'], cliff: ['#423f54', '#282633', '#16151c'], accent: '#a3e635', minimap: '#3f3c4f',
    ambient: 'spore', ambientColor: '#b3ff66', trees: { crystal_spire: 0.5, dead_tree: 0.5 },
    details: { rock: 0.45, bone_pile: 0.35, bush: 0.2 }, enemies: ['slime_green', 'river_lurker', 'wolf'],
    bossArch: 'boss_brambleheart', bossName: 'Brood Queen Hyvid', musicScale: 'phrygian',
    territoryNames: ['Silk Entrance', 'Larva Pools', 'Chitin Pass', 'Spore Vault', 'Hive Throne'],
    miniBossNames: ['Venomfang', 'Hive Guard', 'Silk Weaver', 'Acid Drone']
  },
  {
    id: 'tl3_echonok_peaks', name: 'Echonok Peaks', subtitle: 'Torchlight III — High alpine crags & dwarven watchtowers',
    saga: 'tl3', bossMusic: 'glacial', levelRange: [8, 13], riverStyle: 'glacier', bridgeStyle: 'frost_wood',
    water: ['#1d4e70', '#3984b0', '#e3f7ff', '#788999'], ground: ['#7c8a99', '#8c9bab', '#697685', '#a3b3c4'],
    road: ['#5c6875', '#3d454f'], cliff: ['#8594a3', '#4c5763', '#2a3038'], accent: '#38bdf8', minimap: '#7e8c9c',
    ambient: 'snow', ambientColor: '#e6f4ff', trees: { frost_pine: 0.75, rock: 0.25 },
    details: { rock: 0.65, stump: 0.2, fallen_log: 0.15 }, enemies: ['wolf_frost', 'frost_revenant', 'arcane_sentinel'],
    bossArch: 'boss_malakor', bossName: 'Frost Titan Echonok', musicScale: 'lydian',
    territoryNames: ['Alpine Pass', 'Eagle Ridge', 'Glacier Bridge', 'Frost Ruins', 'Summit Citadel'],
    miniBossNames: ['Peak Stalker', 'Snow Warden', 'Stone Yeti', 'Highland Guard']
  },
  {
    id: 'tl3_cursed_docks', name: 'Cursed Docks', subtitle: 'Torchlight III — Haunted piers, fog & glowing lanterns',
    saga: 'tl3', bossMusic: 'clockwork', levelRange: [11, 15], riverStyle: 'water', bridgeStyle: 'wood',
    water: ['#142e3b', '#235166', '#7ad8e8', '#2f383d'], ground: ['#354045', '#3f4c52', '#2b3438', '#4f5d63'],
    road: ['#665b4c', '#40382e'], cliff: ['#3c474d', '#242b2e', '#13171a'], accent: '#38bdf8', minimap: '#38444a',
    ambient: 'wisp', ambientColor: '#75e8ff', tint: 'rgba(14,26,34,0.16)', trees: { dead_tree: 0.65, conifer: 0.35 },
    details: { gravestone: 0.4, bone_pile: 0.3, rock: 0.3 }, enemies: ['skeleton', 'river_lurker', 'ashen_wraith'],
    critters: ['raven'], bossArch: 'boss_malakor', bossName: 'Admiral Dreadtide', musicScale: 'dorian',
    territoryNames: ['Foggy Pier', 'Smuggler’s Bay', 'Wreckage Shoal', 'Lighthouse Bluff', 'Captain’s Galleon'],
    miniBossNames: ['Barnacle Bill', 'Tide Wraith', 'Dock Cutthroat', 'Cursed Bosun']
  },
  {
    id: 'tl3_netherim_spire', name: 'Netherim Spire', subtitle: 'Torchlight III — Astral crimson fortress of the Netherim',
    saga: 'tl3', bossMusic: 'void', levelRange: [14, 18], riverStyle: 'lava', bridgeStyle: 'iron',
    water: ['#4d0f2b', '#9c1e52', '#ff85b3', '#291521'], ground: ['#2e1928', '#381f31', '#24121f', '#4a2840'],
    road: ['#5e3c54', '#382231'], cliff: ['#3b2033', '#21111c', '#12080f'], accent: '#f472b6', minimap: '#3a1e32',
    ambient: 'void_mote', ambientColor: '#ff70b8', tint: 'rgba(38,10,28,0.14)', trees: { void_monolith: 0.7, charred_pine: 0.3 },
    details: { bone_pile: 0.45, gravestone: 0.3, rock: 0.25 }, enemies: ['void_stalker', 'chaos_weaver', 'pyromancer'],
    bossArch: 'boss_azathul', bossName: 'Veriss, Netherim Empress', musicScale: 'phrygian',
    territoryNames: ['Blood Stair', 'Crimson Nave', 'Pain Gallery', 'Astral Rift', 'Empress Throne'],
    miniBossNames: ['Blood Herald', 'Spire Stalker', 'Rift Weaver', 'Crimson Knight']
  },

  // ================= MINECRAFT DIMENSIONS (9) =================
  {
    id: 'mc_overworld_plains', name: 'Overworld Plains', subtitle: 'Minecraft — Emerald grasslands, oak groves & rivers',
    saga: 'minecraft', bossMusic: 'woodland', levelRange: [1, 5], riverStyle: 'water', bridgeStyle: 'wood',
    water: ['#1c52ad', '#3375e0', '#b8dbff', '#4b7a32'], ground: ['#599439', '#66a642', '#4c8030', '#7ec452'],
    road: ['#a68856', '#78613b'], cliff: ['#599439', '#785a3a', '#4a3622'], accent: '#4ade80', minimap: '#5b943a',
    ambient: 'firefly', ambientColor: '#fff599', trees: { oak: 0.72, conifer: 0.28 },
    details: { flowers: 0.5, bush: 0.25, rock: 0.25 }, enemies: ['slime_green', 'skeleton', 'bandit_archer'],
    critters: ['chicken', 'cow', 'rabbit'], bossArch: 'boss_brambleheart', bossName: 'Iron Golem Warden', musicScale: 'dorian',
    territoryNames: ['Village Green', 'Oak Crossing', 'Sunflower Field', 'Birch Ridge', 'Stronghold Dais'],
    miniBossNames: ['Giant Slime', 'Skeleton Horseman', 'Pillager Captain', 'Ravager Beast']
  },
  {
    id: 'mc_lush_caves', name: 'Lush Caves', subtitle: 'Minecraft — Mossy caverns, glow berries & azalea pools',
    saga: 'minecraft', bossMusic: 'woodland', levelRange: [4, 8], riverStyle: 'water', bridgeStyle: 'wood',
    water: ['#1a6369', '#2b9ea6', '#9ff7ff', '#3a6e38'], ground: ['#46783c', '#538c47', '#386330', '#69ab5a'],
    road: ['#7d6e52', '#524734'], cliff: ['#4c7a3f', '#594b3b', '#332a20'], accent: '#86efac', minimap: '#487a3d',
    ambient: 'spore', ambientColor: '#a3ff85', trees: { oak: 0.6, crystal_spire: 0.4 },
    details: { flowers: 0.45, bush: 0.35, rock: 0.2 }, enemies: ['slime_green', 'river_lurker', 'treant'],
    critters: ['rabbit'], bossArch: 'boss_brambleheart', bossName: 'Elder Moss Guardian', musicScale: 'lydian',
    territoryNames: ['Azalea Entry', 'Glowberry Terrace', 'Clay Pools', 'Spore Canopy', 'Heart of Moss'],
    miniBossNames: ['Dripleaf Brute', 'Axolotl Spirit', 'Clay Golem', 'Glowstalker']
  },
  {
    id: 'mc_deep_dark', name: 'Deep Dark', subtitle: 'Minecraft — Ancient sculk cities & bioluminescent silence',
    saga: 'minecraft', bossMusic: 'void', levelRange: [10, 15], riverStyle: 'water', bridgeStyle: 'iron',
    water: ['#0b2630', '#164b5c', '#4de8ff', '#16242b'], ground: ['#11242b', '#17303a', '#0c191e', '#1f4452'],
    road: ['#33414a', '#1d262b'], cliff: ['#18303b', '#112026', '#081014'], accent: '#22d3ee', minimap: '#172e36',
    ambient: 'wisp', ambientColor: '#38e8ff', tint: 'rgba(6,18,28,0.2)', trees: { void_monolith: 0.55, crystal_spire: 0.45 },
    details: { bone_pile: 0.4, gravestone: 0.35, rock: 0.25 }, enemies: ['void_stalker', 'skeleton', 'arcane_sentinel'],
    bossArch: 'boss_malakor', bossName: 'The Warden', musicScale: 'phrygian',
    territoryNames: ['Sculk Threshold', 'Ancient City', 'Silent Archive', 'Shrieker Hall', 'Portal Frame'],
    miniBossNames: ['Sculk Stalker', 'Sonic Herald', 'Echo Knight', 'Dark Sentinel']
  },
  {
    id: 'mc_nether_wastes', name: 'Nether Wastes', subtitle: 'Minecraft — Crimson netherrack & endless lava seas',
    saga: 'minecraft', bossMusic: 'volcanic', levelRange: [7, 12], riverStyle: 'lava', bridgeStyle: 'iron',
    water: ['#b8330d', '#f26a1b', '#ffe066', '#4d1914'], ground: ['#6e2822', '#7d2f28', '#591e1a', '#94372f'],
    road: ['#4a2a2a', '#2e1818'], cliff: ['#6e2822', '#4a1916', '#290d0b'], accent: '#f97316', minimap: '#6e2822',
    ambient: 'ember', ambientColor: '#ffaa44', tint: 'rgba(55,14,10,0.12)', trees: { charred_pine: 0.65, void_monolith: 0.35 },
    details: { rock: 0.55, bone_pile: 0.45 }, enemies: ['cinder_imp', 'magma_golem', 'pyromancer'],
    bossArch: 'boss_ignis', bossName: 'Wither Storm Lord', musicScale: 'phrygian',
    territoryNames: ['Obsidian Gate', 'Lava Bridge', 'Fortress Walk', 'Soul Crater', 'Blaze Sanctum'],
    miniBossNames: ['Piglin Brute', 'Blaze Captain', 'Magma King', 'Ghast Caller']
  },
  {
    id: 'mc_warped_forest', name: 'Warped Forest', subtitle: 'Minecraft — Turquoise nylium, tall warped fungi & endermen',
    saga: 'minecraft', bossMusic: 'void', levelRange: [9, 14], riverStyle: 'lava', bridgeStyle: 'frost_wood',
    water: ['#265c66', '#3ca6a6', '#b5fff5', '#1b4745'], ground: ['#1f5e5b', '#27736f', '#174745', '#34918c'],
    road: ['#426966', '#28403e'], cliff: ['#246663', '#382a38', '#1d151d'], accent: '#2dd4bf', minimap: '#21615e',
    ambient: 'spore', ambientColor: '#5ef2e6', trees: { crystal_spire: 0.6, void_monolith: 0.4 },
    details: { bush: 0.4, flowers: 0.3, rock: 0.3 }, enemies: ['void_stalker', 'chaos_weaver', 'slime_void'],
    bossArch: 'boss_malakor', bossName: 'Warped Endermage', musicScale: 'lydian',
    territoryNames: ['Teal Glade', 'Shroomlight Path', 'Ender Clearing', 'Nylium Ridge', 'Warped Spire'],
    miniBossNames: ['Ender Alpha', 'Warped Brute', 'Spore Phantom', 'Rift Walker']
  },
  {
    id: 'mc_basalt_deltas', name: 'Basalt Deltas', subtitle: 'Minecraft — Ash-filled volcanic spires & magma pools',
    saga: 'minecraft', bossMusic: 'volcanic', levelRange: [11, 15], riverStyle: 'lava', bridgeStyle: 'iron',
    water: ['#a83211', '#e86420', '#ffd46b', '#38363d'], ground: ['#42404a', '#4d4a57', '#33313b', '#5d5a69'],
    road: ['#5e5c69', '#3b3a42'], cliff: ['#4f4c59', '#2f2d36', '#19181c'], accent: '#fb923c', minimap: '#45434d',
    ambient: 'snow', ambientColor: '#d4d4d8', tint: 'rgba(30,24,26,0.14)', trees: { charred_pine: 0.7, rock: 0.3 },
    details: { rock: 0.7, bone_pile: 0.3 }, enemies: ['magma_golem', 'cinder_imp', 'ashen_wraith'],
    bossArch: 'boss_ignis', bossName: 'Basalt Magma King', musicScale: 'phrygian',
    territoryNames: ['Ash Landing', 'Magma Pools', 'Column Maze', 'Crater Lip', 'Delta Core'],
    miniBossNames: ['Cinder Cube', 'Basalt Giant', 'Ash Wraith', 'Sulfur Lord']
  },
  {
    id: 'mc_end_barrens', name: 'The End Barrens', subtitle: 'Minecraft — Pale end-stone islands & purple chorus woods',
    saga: 'minecraft', bossMusic: 'void', levelRange: [13, 17], riverStyle: 'glacier', bridgeStyle: 'iron',
    water: ['#160c24', '#2e1a4a', '#a86bff', '#4a4636'], ground: ['#c7c48b', '#d4d198', '#b0ad76', '#e3e0ad'],
    road: ['#8c8a62', '#5e5c3e'], cliff: ['#b8b57d', '#73704d', '#3d3b27'], accent: '#c084fc', minimap: '#bab780',
    ambient: 'void_mote', ambientColor: '#d48cff', trees: { void_monolith: 0.85, dead_tree: 0.15 },
    details: { rock: 0.65, bone_pile: 0.35 }, enemies: ['void_stalker', 'chaos_weaver', 'slime_void'],
    bossArch: 'boss_malakor', bossName: 'Ender Dragon', musicScale: 'lydian',
    territoryNames: ['Spawn Obsidian', 'Chorus Grove', 'Outer Barrens', 'Shulker Isle', 'Dragon Pillars'],
    miniBossNames: ['Enderman Lord', 'Shulker King', 'Chorus Fiend', 'Void Drifter']
  },
  {
    id: 'mc_end_citadel', name: 'End City Citadel', subtitle: 'Minecraft — Purpur spires, shulker sentinels & sky bridges',
    saga: 'minecraft', bossMusic: 'void', levelRange: [15, 19], riverStyle: 'glacier', bridgeStyle: 'iron',
    water: ['#190b2e', '#401d70', '#e3a6ff', '#52345e'], ground: ['#7a5187', '#8c5e9c', '#63416e', '#a674b8'],
    road: ['#9c75a8', '#5e4366'], cliff: ['#855894', '#51345c', '#2b1a30'], accent: '#e879f9', minimap: '#784e85',
    ambient: 'void_mote', ambientColor: '#f0abfc', trees: { void_monolith: 0.6, crystal_spire: 0.4 },
    details: { rock: 0.55, gravestone: 0.45 }, enemies: ['chaos_weaver', 'arcane_sentinel', 'void_stalker'],
    bossArch: 'boss_azathul', bossName: 'Shulker Sovereign', musicScale: 'phrygian',
    territoryNames: ['Purpur Gate', 'Bridge Spire', 'Vault Wing', 'End Ship Deck', 'Elytra Sanctum'],
    miniBossNames: ['Purpur Sentinel', 'Levitation Mage', 'City Guard', 'Void Captain']
  },
  {
    id: 'mc_aether_skies', name: 'Aether Sky Isles', subtitle: 'Minecraft — Floating golden clouds & sunlit marble temples',
    saga: 'minecraft', bossMusic: 'heroic', levelRange: [16, 20], riverStyle: 'glacier', bridgeStyle: 'frost_wood',
    water: ['#4785b8', '#70b8f0', '#f0f9ff', '#8fb592'], ground: ['#7db37e', '#8ec48f', '#69996a', '#a8dba9'],
    road: ['#d9cfa8', '#a39977'], cliff: ['#e6e0cc', '#8f9db0', '#5a6678'], accent: '#fde047', minimap: '#87bf88',
    ambient: 'firefly', ambientColor: '#fff59e', trees: { oak: 0.55, crystal_spire: 0.45 },
    details: { flowers: 0.5, rock: 0.3, bush: 0.2 }, enemies: ['arcane_sentinel', 'frost_revenant', 'wolf_frost'],
    critters: ['rabbit'], bossArch: 'boss_malakor', bossName: 'Valkyrie Queen', musicScale: 'lydian',
    territoryNames: ['Cloud Landing', 'Silver Meadow', 'Marble Bridge', 'Sun Altar', 'Sky Temple'],
    miniBossNames: ['Zephyr Lord', 'Cloud Knight', 'Aerwhale Spirit', 'Sun Sentinel']
  }
];

// ============ 150 ENDGAME ATLAS MAPS (30 per Saga, Lv.20 → Lv.105) ============
interface EndgameThemeDef {
  saga: MapSaga;
  prefix: string;
  label: string;
  lvStart: number;
  lvStep: number;
  riverStyle: 'water' | 'lava' | 'glacier';
  bridgeStyle: 'wood' | 'iron' | 'frost_wood';
  water: [string, string, string, string];
  ground: [string, string, string, string];
  road: [string, string];
  cliff: [string, string, string];
  accent: string;
  minimap: string;
  ambient: TerritoryDef['ambientType'];
  ambientColor: string;
  tint?: string;
  trees: Partial<Record<PropType, number>>;
  details: Partial<Record<PropType, number>>;
  enemies: EnemyArchetype[];
  bosses: EnemyArchetype[];
  bossMusic: BossMusicTheme;
  musicScale: 'dorian' | 'phrygian' | 'lydian';
  adj: string[];
  noun: string[];
  bossTitle: string[];
}

const ENDGAME_SAGA_THEMES: EndgameThemeDef[] = [
  {
    saga: 'atlas_shaper', prefix: 'shaper', label: 'Atlas of Worlds', lvStart: 20, lvStep: 1.5,
    riverStyle: 'water', bridgeStyle: 'wood',
    water: ['#1d3b5c', '#2e6396', '#b8e1ff', '#3a4a33'], ground: ['#546940', '#607848', '#465734', '#708752'],
    road: ['#9e835c', '#69533a'], cliff: ['#635748', '#3d342a', '#241e18'], accent: '#fbbf24', minimap: '#5c7046',
    ambient: 'firefly', ambientColor: '#fde68a', trees: { oak: 0.5, conifer: 0.35, crystal_spire: 0.15 },
    details: { flowers: 0.35, rock: 0.35, bush: 0.3 },
    enemies: ['bandit_archer', 'skeleton', 'arcane_sentinel', 'treant'],
    bosses: ['boss_brambleheart', 'boss_malakor'], bossMusic: 'heroic', musicScale: 'dorian',
    adj: ['Gilded', 'Sovereign', 'Cartographer’s', 'Sunlit', 'Ancient', 'Crowned'],
    noun: ['Courtyard', 'Atoll', 'Citadel', 'Terrace', 'Orchard', 'Sanctuary', 'Promenade', 'Spire', 'Rampart', 'Causeway'],
    bossTitle: ['Atlas Warden', 'Shaper’s Herald', 'High Justicar', 'Grand Cartographer', 'Golden Sovereign']
  },
  {
    saga: 'abyssal_depths', prefix: 'abyss', label: 'Abyssal Delve', lvStart: 28, lvStep: 1.8,
    riverStyle: 'glacier', bridgeStyle: 'frost_wood',
    water: ['#0f2d3f', '#1c5d78', '#8cf0ff', '#233b4a'], ground: ['#233947', '#2b4759', '#1b2d38', '#35566b'],
    road: ['#4f6d7d', '#2d414d'], cliff: ['#2f4959', '#1d2f3b', '#101b24'], accent: '#22d3ee', minimap: '#284554',
    ambient: 'snow', ambientColor: '#67e8f9', tint: 'rgba(10, 26, 40, 0.14)',
    trees: { crystal_spire: 0.65, frost_pine: 0.35 }, details: { rock: 0.55, gravestone: 0.25, bone_pile: 0.2 },
    enemies: ['frost_revenant', 'river_lurker', 'slime_ice', 'wolf_frost'],
    bosses: ['boss_malakor', 'boss_azathul'], bossMusic: 'glacial', musicScale: 'lydian',
    adj: ['Sunken', 'Tidal', 'Glacial', 'Chilled', 'Fathomless', 'Sapphire'],
    noun: ['Trench', 'Cavern', 'Grotto', 'Rift', 'Abyss', 'Delve', 'Fjord', 'Basin', 'Hollow', 'Chasm'],
    bossTitle: ['Tide Sovereign', 'Depth Stalker', 'Glacier Monarch', 'Abyssal Leviathan', 'Rime Warden']
  },
  {
    saga: 'celestial_rift', prefix: 'astral', label: 'Celestial Astral', lvStart: 36, lvStep: 2.0,
    riverStyle: 'glacier', bridgeStyle: 'frost_wood',
    water: ['#261d4a', '#4e3b8c', '#dfd4ff', '#453c66'], ground: ['#352d59', '#41376e', '#282245', '#524687'],
    road: ['#786aa8', '#493f6e'], cliff: ['#4f4578', '#31294f', '#1c1730'], accent: '#a78bfa', minimap: '#433870',
    ambient: 'wisp', ambientColor: '#c4b5fd', tint: 'rgba(20, 12, 46, 0.14)',
    trees: { crystal_spire: 0.6, void_monolith: 0.4 }, details: { rock: 0.5, flowers: 0.25, gravestone: 0.25 },
    enemies: ['arcane_sentinel', 'chaos_weaver', 'ashen_wraith', 'void_stalker'],
    bosses: ['boss_malakor', 'boss_azathul'], bossMusic: 'clockwork', musicScale: 'lydian',
    adj: ['Starlit', 'Nebula', 'Eclipse', 'Astral', 'Lunar', 'Cosmic'],
    noun: ['Observatory', 'Nexus', 'Vault', 'Pinnacle', 'Reliquary', 'Crossing', 'Gallery', 'Horizon', 'Prism', 'Atrium'],
    bossTitle: ['Star Weaver', 'Eclipse Archon', 'Astral Arbiter', 'Celestial Regent', 'Comet Keeper']
  },
  {
    saga: 'nether_dominion', prefix: 'infernal', label: 'Infernal Dominion', lvStart: 44, lvStep: 2.1,
    riverStyle: 'lava', bridgeStyle: 'iron',
    water: ['#7a190a', '#cf3b17', '#ffbe55', '#3d221c'], ground: ['#422620', '#522f27', '#331c17', '#663a30'],
    road: ['#7a483a', '#4a2920'], cliff: ['#522c24', '#331914', '#1c0d0a'], accent: '#fb7185', minimap: '#542d26',
    ambient: 'ember', ambientColor: '#fb7185', tint: 'rgba(42, 10, 10, 0.14)',
    trees: { charred_pine: 0.65, void_monolith: 0.35 }, details: { bone_pile: 0.45, rock: 0.4, gravestone: 0.15 },
    enemies: ['magma_golem', 'pyromancer', 'cinder_imp', 'ash_hound'],
    bosses: ['boss_ignis', 'boss_azathul'], bossMusic: 'volcanic', musicScale: 'phrygian',
    adj: ['Molten', 'Cinder', 'Brimstone', 'Bloodforged', 'Ashen', 'Searing'],
    noun: ['Foundry', 'Caldera', 'Bastion', 'Crucible', 'Keep', 'Gate', 'Bridge', 'Throne', 'Furnace', 'Pit'],
    bossTitle: ['Forge Tyrant', 'Ash Emperor', 'Brimstone Lord', 'Cinder Executioner', 'Infernal Warlord']
  },
  {
    saga: 'eternal_void', prefix: 'eternal', label: 'Eternal Endgame', lvStart: 52, lvStep: 2.3,
    riverStyle: 'glacier', bridgeStyle: 'iron',
    water: ['#160926', '#3c1466', '#e8a6ff', '#2d1c42'], ground: ['#211530', '#2b1b40', '#160d21', '#382452'],
    road: ['#533c70', '#2e1f42'], cliff: ['#36244f', '#1e132e', '#0f0817'], accent: '#e879f9', minimap: '#321e4a',
    ambient: 'void_mote', ambientColor: '#f0abfc', tint: 'rgba(28, 6, 48, 0.18)',
    trees: { void_monolith: 0.75, crystal_spire: 0.25 }, details: { bone_pile: 0.4, rock: 0.35, gravestone: 0.25 },
    enemies: ['void_stalker', 'chaos_weaver', 'slime_void', 'arcane_sentinel'],
    bosses: ['boss_azathul', 'boss_malakor'], bossMusic: 'void', musicScale: 'phrygian',
    adj: ['Eldritch', 'Oblivion', 'Infinite', 'Fractured', 'Timeless', 'Voidbound'],
    noun: ['Threshold', 'Maw', 'Domain', 'Labyrinth', 'Sanctum', 'Dominion', 'Edge', 'Spiral', 'Monolith', 'Eclipse'],
    bossTitle: ['Void Sovereign', 'Harbinger of End', 'Oblivion Seeker', 'Elder Unmaker', 'Rift Monarch']
  }
];

function buildEndgame150Maps(): MapSeedSpec[] {
  const out: MapSeedSpec[] = [];
  for (const th of ENDGAME_SAGA_THEMES) {
    for (let i = 0; i < 30; i++) {
      const a = th.adj[Math.floor(i / 5) % th.adj.length];
      const n = th.noun[i % th.noun.length];
      const tierNum = i + 1;
      const lv0 = Math.min(100, Math.round(th.lvStart + i * th.lvStep));
      const lv1 = Math.min(105, lv0 + 4);
      const bTitle = th.bossTitle[i % th.bossTitle.length];
      const name = `${a} ${n} ${i >= 10 ? (i >= 20 ? 'III' : 'II') : 'I'}`.replace(/ I$/, '');
      out.push({
        id: `${th.prefix}_${String(tierNum).padStart(2, '0')}`,
        name,
        subtitle: `${th.label} • Tier ${tierNum}/30 — Lv.${lv0}–${lv1} scaled realm`,
        saga: th.saga,
        bossMusic: th.bossMusic,
        levelRange: [lv0, lv1],
        riverStyle: th.riverStyle,
        bridgeStyle: th.bridgeStyle,
        water: th.water,
        ground: th.ground,
        road: th.road,
        cliff: th.cliff,
        accent: th.accent,
        minimap: th.minimap,
        ambient: th.ambient,
        ambientColor: th.ambientColor,
        tint: th.tint,
        trees: th.trees,
        details: th.details,
        enemies: th.enemies,
        bossArch: th.bosses[i % th.bosses.length],
        bossName: `${bTitle} of ${n}`,
        musicScale: th.musicScale,
        territoryNames: [
          `${n} Entry`,
          `${a} Approach`,
          `${n} Heart`,
          `Outer ${n}`,
          `${bTitle} Arena`
        ],
        miniBossNames: [
          `${a} Sentinel`,
          `Riftborn ${n}`,
          `${th.label.split(' ')[0]} Guard`,
          `Dread ${bTitle}`
        ]
      });
    }
  }
  return out;
}

const ALL_EXTRA_SPECS: MapSeedSpec[] = [...EXTRA_MAP_SPECS, ...buildEndgame150Maps()];

export const EXTRA_MAPS: Record<MapId, MapDef> = {};
export const EXTRA_TERRITORIES: Record<TerritoryId, TerritoryDef> = {};

ALL_EXTRA_SPECS.forEach((spec, idx) => {
  const built = buildMapFromSpec(spec, idx + 4);
  EXTRA_MAPS[spec.id] = built.map;
  for (const t of built.territories) {
    EXTRA_TERRITORIES[t.id] = t;
  }
});

export const DEFAULT_UNLOCKED_MAPS: MapId[] = [
  'verdant_expanse',
  'tl1_ember_mines',
  'tl2_estherian_steppes',
  'tl3_goblin_frontier',
  'mc_overworld_plains',
  'shaper_01',
  'abyss_01',
  'astral_01',
  'infernal_01',
  'eternal_01'
];

export const TEAM_COLORS = [
  '#38bdf8', // Sky
  '#4ade80', // Emerald
  '#facc15', // Amber
  '#fb923c', // Orange
  '#c084fc', // Violet
  '#2dd4bf', // Teal
  '#f472b6', // Pink
  '#a3e635'  // Lime
];
