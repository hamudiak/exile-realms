import { SceneShadows, ShadowShape, enemyShadow } from './threeShadows';
import * as THREE from 'three';
import { DynamicLightSource, QualityBudget, SolarLunarState } from './lighting';
import { DragonRenderEntry, DragonStrikeEntry, ThreeDragonManager } from './threeDragons';
import { GltfInstance, GltfInstanceOpts, ThreeGltfBank } from './threeGltfBank';
import { ThreeV2AssetLoader, V2RigInstance, V2SkinTier, V2UnitSpec, V2_VERTICAL_SLICE_SPECS } from './threeV2Rig';
import {
  PbrTexSet,
  PbrTextureLibrary,
  createPbrEnvironment,
  disposePbrTextureLibrary,
  makeCurvedSpike,
  makeLoftedBody,
  makePbrTextureLibrary,
  makeWebbedWing
} from './threePbrLib';
import { HeroAimDebugState, HeroRenderEntry, SummonRenderEntry, ThreeWorldManager } from './threeWorld';
import { BossMusicTheme, Critter, Enemy, EnemyArchetype, MapSaga, RemotePlayer, WorldHazard, WorldProp } from './types';

export interface ThreeWorldContext {
  props: WorldProp[];
  terrain?: import('./types').WorldMap;
  critters: Critter[];
  hazards?: WorldHazard[];
  heroes: HeroRenderEntry[];
  summons: SummonRenderEntry[];
  remotePlayers: Map<string, RemotePlayer>;
  playerX: number;
  playerY: number;
  biomeTheme: BossMusicTheme;
  saga: MapSaga;
  riverStyle: 'water' | 'lava' | 'glacier';
  epochSec: number;
  hiddenPropId?: number;
}

type RigFamily = 'slime' | 'beast' | 'humanoid' | 'caster' | 'brute' | 'ghost' | 'chest' | 'boss' | 'ultra';

interface EnemyVisualSpec {
  family: RigFamily;
  primary: number;
  secondary: number;
  accent: number;
  eyeColor: number;
  metal?: number;
  skin?: number;
  emissive?: number;
  emissiveIntensity?: number;
  textureKind: 'scales' | 'armor' | 'bark' | 'wisp' | 'magma' | 'bone' | 'void' | 'furWolf' | 'furBoar' | 'gold';
  weaponKind?: 'bow' | 'sword' | 'staff' | 'scythe' | 'halberd' | 'orb' | 'claws' | 'hammer' | 'none';
  hasWings?: boolean;
  hasHorns?: boolean;
  hasAntlers?: boolean;
  hasCrown?: boolean;
  hasTail?: boolean;
  hasCloak?: boolean;
  clearcoat?: number;
  scaleMult: number;
  transparent?: boolean;
  opacity?: number;
  ultraId?: Enemy['ultraBossId'];
  opKind?: Enemy['opThreatKind'];
}

interface RigJoints {
  key: string;
  spec: EnemyVisualSpec;
  root: THREE.Group;
  tiltGroup: THREE.Group;
  body: THREE.Group;
  fallbackBody: THREE.Group;
  gltf?: GltfInstance | null;
  gltfSpec?: { path: string; opts: GltfInstanceOpts };
  v2Rig?: V2RigInstance | null;
  v2Spec?: V2UnitSpec;
  disguiseGroup?: THREE.Group;
  disguiseFallback?: THREE.Group;
  disguiseGltf?: GltfInstance | null;
  disguiseGltfSpec?: { path: string; opts: GltfInstanceOpts };
  head: THREE.Group;
  leftArm?: THREE.Group;
  rightArm?: THREE.Group;
  leftLeg?: THREE.Group;
  rightLeg?: THREE.Group;
  backLeftLeg?: THREE.Group;
  backRightLeg?: THREE.Group;
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  tail?: THREE.Group;
  jaw?: THREE.Group;
  weapon?: THREE.Group;
  aura?: THREE.Mesh;
  shadow: ShadowShape;
  materials: THREE.MeshStandardMaterial[];
  baseEmissive: number[];
  baseOpacity: number[];
  inUse: boolean;
}

function resolveEnemyGltf(key: string, spec: EnemyVisualSpec): { path: string; opts: GltfInstanceOpts } {
  const base: GltfInstanceOpts = { targetHeight: 19.5, cloneMaterials: true };
  if (key === 'chest_boss') {
    return { path: 'props/chest_gold.glb', opts: { ...base, targetHeight: 11.5, emissive: 0x6b21a8, emissiveIntensity: 0.25 } };
  }
  if (spec.family === 'ultra') {
    switch (spec.ultraId) {
      case 'aboleth': return { path: 'bosses/shark_overlord.glb', opts: { ...base, targetHeight: 18.0, tint: 0x0e7490, tintStrength: 0.35, emissive: spec.accent, emissiveIntensity: 0.3 } };
      case 'arch_hag': return { path: 'enemies/graveyard_keeper.glb', opts: { ...base, targetHeight: 17.5, tint: 0x581c87, tintStrength: 0.4, emissive: spec.accent, emissiveIntensity: 0.25 } };
      case 'blob_annihilation': return { path: 'enemies/slime_spiky.glb', opts: { ...base, targetHeight: 15.0, tint: 0x1e1b4b, tintStrength: 0.55, emissive: 0xec4899, emissiveIntensity: 0.4 } };
      case 'twin_fiends': return { path: 'enemies/devil_imp.glb', opts: { ...base, targetHeight: 17.5, tint: 0x991b1b, tintStrength: 0.35, emissive: 0xff5a00, emissiveIntensity: 0.38 } };
      case 'medusa': return { path: 'bosses/snake_medusa.glb', opts: { ...base, targetHeight: 16.5, tint: 0x15803d, tintStrength: 0.38, emissive: 0x4ade80, emissiveIntensity: 0.25 } };
      case 'mummy_lord': return { path: 'enemies/pirate_skeleton.glb', opts: { ...base, targetHeight: 18.0, tint: 0xd97706, tintStrength: 0.45, emissive: 0xf59e0b, emissiveIntensity: 0.28 } };
      case 'performer': return { path: 'bosses/nutcracker_performer.glb', opts: { ...base, targetHeight: 18.0, emissive: spec.accent, emissiveIntensity: 0.22 } };
      case 'planetar': return { path: 'heroes/golden_armor.glb', opts: { ...base, targetHeight: 18.5, emissive: 0xfef08a, emissiveIntensity: 0.38 } };
      case 'slaad_overlord': return { path: 'bosses/frog_slaad.glb', opts: { ...base, targetHeight: 15.5, tint: 0x7e22ce, tintStrength: 0.42, emissive: 0xc084fc, emissiveIntensity: 0.3 } };
      case 'sphinx': return { path: 'bosses/tricera_sphinx.glb', opts: { ...base, targetHeight: 16.5, tint: 0xd97706, tintStrength: 0.45, emissive: 0xfbbf24, emissiveIntensity: 0.22 } };
      case 'obsidian_colossus': return { path: 'enemies/yeti_golem.glb', opts: { ...base, targetHeight: 19.0, tint: 0x1e1b24, tintStrength: 0.65, emissive: 0xea580c, emissiveIntensity: 0.38 } };
      case 'frost_wyrm_king': return { path: 'bosses/fantasy_dragon_boss.glb', opts: { ...base, targetHeight: 18.0, tint: 0x38bdf8, tintStrength: 0.48, emissive: 0x7dd3fc, emissiveIntensity: 0.32 } };
      case 'clockwork_seraph': return { path: 'enemies/sentinel_robot.glb', opts: { ...base, targetHeight: 18.5, tint: 0xfacc15, tintStrength: 0.45, emissive: 0xfde047, emissiveIntensity: 0.32 } };
      case 'crimson_behemoth': return { path: 'bosses/trex_behemoth.glb', opts: { ...base, targetHeight: 19.0, tint: 0x991b1b, tintStrength: 0.48, emissive: 0xef4444, emissiveIntensity: 0.32 } };
      case 'astral_leviathan': return { path: 'bosses/kraken_leviathan.glb', opts: { ...base, targetHeight: 19.5, tint: 0x4c1d95, tintStrength: 0.45, emissive: 0xe879f9, emissiveIntensity: 0.4 } };
      case 'nether_warden': return { path: 'bosses/orc_raider_warden.glb', opts: { ...base, targetHeight: 18.5, tint: 0x7f1d1d, tintStrength: 0.45, emissive: 0xff6d00, emissiveIntensity: 0.35 } };
      default: return { path: 'bosses/orc_warlord.glb', opts: { ...base, targetHeight: 18.5, emissive: spec.accent, emissiveIntensity: 0.32 } };
    }
  }
  if (key.includes('boss_brambleheart')) return { path: 'bosses/mushroom_king.glb', opts: { ...base, targetHeight: 17.5, tint: 0x166534, tintStrength: 0.25, emissive: 0x22c55e, emissiveIntensity: 0.2 } };
  if (key.includes('boss_ignis')) return { path: 'bosses/orange_dragon_boss.glb', opts: { ...base, targetHeight: 18.0, emissive: 0xea580c, emissiveIntensity: 0.38 } };
  if (key.includes('boss_malakor')) return { path: 'bosses/orc_warlord.glb', opts: { ...base, targetHeight: 18.0, tint: 0x1e3a8a, tintStrength: 0.42, emissive: 0x38bdf8, emissiveIntensity: 0.28 } };
  if (key.includes('boss_azathul')) return { path: 'bosses/fantasy_dragon_boss.glb', opts: { ...base, targetHeight: 19.0, tint: 0x4c1d95, tintStrength: 0.52, emissive: 0xe879f9, emissiveIntensity: 0.42 } };

  if (spec.opKind === 'skinwalker') return { path: 'enemies/gargoyle.glb', opts: { ...base, targetHeight: 19.5, tint: 0x3f2e2b, tintStrength: 0.45, emissive: 0x991b1b, emissiveIntensity: 0.22 } };
  if (spec.opKind === 'wendigo') return { path: 'enemies/graveyard_keeper.glb', opts: { ...base, targetHeight: 20.5, tint: 0xd6cfc2, tintStrength: 0.45, emissive: 0x7f1d1d, emissiveIntensity: 0.24 } };
  if (spec.opKind === 'weeping_statue') return { path: 'heroes/golden_armor.glb', opts: { ...base, targetHeight: 20.5, tint: 0x94a3b8, tintStrength: 0.85, roughness: 0.85, metalness: 0.08 } };
  if (spec.opKind === 'night_crawler') return { path: 'enemies/spider_horror.glb', opts: { ...base, targetHeight: 12.0, tint: 0x180e16, tintStrength: 0.65, emissive: 0x991b1b, emissiveIntensity: 0.3 } };
  if (spec.opKind === 'mirror_clone') return { path: 'heroes/knight_hero.glb', opts: { ...base, targetHeight: 21.0, tint: 0x6b21a8, tintStrength: 0.55, emissive: 0xc084fc, emissiveIntensity: 0.38, opacity: 0.88 } };

  if (key === 'ghost_phantom') return { path: 'enemies/ghost_phantom.glb', opts: { ...base, targetHeight: 18.0, emissive: 0x06b6d4, emissiveIntensity: 0.38, opacity: 0.8 } };
  if (key === 'ghost_banshee') return { path: 'enemies/skull_phantom.glb', opts: { ...base, targetHeight: 18.5, tint: 0xc084fc, tintStrength: 0.45, emissive: 0x7e22ce, emissiveIntensity: 0.42, opacity: 0.82 } };
  if (key === 'ghost_reaper') return { path: 'enemies/gravedigger_reaper.glb', opts: { ...base, targetHeight: 20.0, tint: 0x111827, tintStrength: 0.68, emissive: 0x991b1b, emissiveIntensity: 0.38, opacity: 0.92 } };
  if (key === 'ghost_crimson_stalker') return { path: 'enemies/vampire.glb', opts: { ...base, targetHeight: 19.5, tint: 0x991b1b, tintStrength: 0.6, emissive: 0xff1744, emissiveIntensity: 0.48, opacity: 0.94 } };
  if (key === 'ghost_blood_harbinger') return { path: 'enemies/skull_phantom.glb', opts: { ...base, targetHeight: 19.5, tint: 0xbe123c, tintStrength: 0.62, emissive: 0xff1f44, emissiveIntensity: 0.56, opacity: 0.88 } };
  if (key === 'ghost_sanguine_revenant') return { path: 'bosses/orc_raider_warden.glb', opts: { ...base, targetHeight: 20.5, tint: 0x450a0a, tintStrength: 0.72, emissive: 0xef4444, emissiveIntensity: 0.52 } };

  const raw = key.replace(/^(std|mini|boss)_/, '');
  switch (raw) {
    case 'slime_green': return { path: 'enemies/slime_green.glb', opts: { ...base, targetHeight: 12.0, tint: 0x4ade80, tintStrength: 0.2 } };
    case 'slime_ice': return { path: 'enemies/slime_spiky.glb', opts: { ...base, targetHeight: 12.5, tint: 0x38bdf8, tintStrength: 0.35 } };
    case 'slime_void': return { path: 'enemies/slime_wizard.glb', opts: { ...base, targetHeight: 13.5, tint: 0x9333ea, tintStrength: 0.35, emissive: 0x6b21a8, emissiveIntensity: 0.3 } };
    case 'boar': {
      const isLeg = key.startsWith('boss_') || key.startsWith('mini_');
      return {
        path: 'v2/enemies/dire_boar_lod0.glb',
        opts: {
          ...base,
          targetHeight: isLeg ? 18.5 : 16.5,
          tint: isLeg ? 0x3b0f0a : undefined,
          tintStrength: isLeg ? 0.32 : undefined,
          emissive: isLeg ? 0x7c1d0f : undefined,
          emissiveIntensity: isLeg ? 0.35 : undefined
        }
      };
    }
    case 'wolf': return { path: 'enemies/wolf_animated.glb', opts: { ...base, targetHeight: 13.5 } };
    case 'wolf_frost': return { path: 'enemies/husky_frost.glb', opts: { ...base, targetHeight: 13.5, tint: 0x93c5fd, tintStrength: 0.38 } };
    case 'ash_hound': return { path: 'enemies/raptor_ash.glb', opts: { ...base, targetHeight: 14.5, tint: 0x4a251d, tintStrength: 0.45, emissive: 0xea580c, emissiveIntensity: 0.32 } };
    case 'bandit_archer': return { path: 'enemies/raider.glb', opts: { ...base, targetHeight: 19.5 } };
    case 'river_lurker': return { path: 'enemies/shark_lurker.glb', opts: { ...base, targetHeight: 19.0, tint: 0x0f766e, tintStrength: 0.25 } };
    case 'treant': return { path: 'enemies/tiki_treant.glb', opts: { ...base, targetHeight: 19.0 } };
    case 'skeleton': return { path: 'enemies/skeleton_warrior.glb', opts: { ...base, targetHeight: 19.0 } };
    case 'bone_acolyte': return { path: 'enemies/skeleton_mage.glb', opts: { ...base, targetHeight: 19.0, tint: 0x5eead4, tintStrength: 0.2 } };
    case 'cinder_imp': return { path: 'enemies/devil_imp.glb', opts: { ...base, targetHeight: 16.5, emissive: 0xea580c, emissiveIntensity: 0.3 } };
    case 'magma_golem': return { path: 'enemies/yeti_golem.glb', opts: { ...base, targetHeight: 20.0, tint: 0x3b231d, tintStrength: 0.55, emissive: 0xf97316, emissiveIntensity: 0.42 } };
    case 'pyromancer': return { path: 'enemies/vampire.glb', opts: { ...base, targetHeight: 19.5, tint: 0x991b1b, tintStrength: 0.3, emissive: 0xea580c, emissiveIntensity: 0.2 } };
    case 'ashen_wraith': return { path: 'enemies/skull_phantom.glb', opts: { ...base, targetHeight: 18.5, opacity: 0.85 } };
    case 'frost_revenant': return { path: 'enemies/zombie.glb', opts: { ...base, targetHeight: 19.5, tint: 0x38bdf8, tintStrength: 0.42, emissive: 0x0c4a6e, emissiveIntensity: 0.22 } };
    case 'arcane_sentinel': return { path: 'enemies/sentinel_robot.glb', opts: { ...base, targetHeight: 20.5, tint: 0x3b82f6, tintStrength: 0.28, emissive: 0x1d4ed8, emissiveIntensity: 0.24 } };
    case 'void_stalker': return { path: 'enemies/shadow_imp.glb', opts: { ...base, targetHeight: 18.0, emissive: 0x7e22ce, emissiveIntensity: 0.38 } };
    case 'chaos_weaver': return { path: 'enemies/blue_imp.glb', opts: { ...base, targetHeight: 18.0, tint: 0xa855f7, tintStrength: 0.35, emissive: 0x7e22ce, emissiveIntensity: 0.32 } };
    default: return { path: 'bosses/cactus_horror.glb', opts: { ...base, targetHeight: 18.5 } };
  }
}

interface DyingEntry {
  rig: RigJoints;
  x: number;
  y: number;
  yaw: number;
  timer: number;
  duration: number;
  scale: number;
}

const ARCHETYPE_SPECS: Record<EnemyArchetype, EnemyVisualSpec> = {
  slime_green: {
    family: 'slime', primary: 0x38c96b, secondary: 0x1d703c, accent: 0xa7f3a0, eyeColor: 0xfff8b3,
    textureKind: 'scales', clearcoat: 0.9, scaleMult: 1.0, transparent: true, opacity: 0.86
  },
  slime_ice: {
    family: 'slime', primary: 0x4cc9f0, secondary: 0x1d6fa3, accent: 0xe0f7ff, eyeColor: 0xffffff,
    textureKind: 'scales', clearcoat: 0.95, scaleMult: 1.05, transparent: true, opacity: 0.88
  },
  slime_void: {
    family: 'slime', primary: 0x9b5de5, secondary: 0x3c1361, accent: 0xf15bb5, eyeColor: 0xffde59,
    emissive: 0x581c87, emissiveIntensity: 0.55, textureKind: 'void', clearcoat: 0.88, scaleMult: 1.1, transparent: true, opacity: 0.92
  },
  boar: {
    family: 'beast', primary: 0x805336, secondary: 0x472917, accent: 0xf2e8d5, eyeColor: 0xff5a36,
    textureKind: 'furBoar', hasTail: true, scaleMult: 1.08
  },
  wolf: {
    family: 'beast', primary: 0x848f9f, secondary: 0x404754, accent: 0xe2e8f0, eyeColor: 0xffb703,
    textureKind: 'furWolf', hasTail: true, scaleMult: 1.15
  },
  wolf_frost: {
    family: 'beast', primary: 0xa8d8f7, secondary: 0x497494, accent: 0xf0f9ff, eyeColor: 0x67e8f9,
    emissive: 0x0c4a6e, emissiveIntensity: 0.35, textureKind: 'furWolf', clearcoat: 0.35, hasTail: true, scaleMult: 1.18
  },
  ash_hound: {
    family: 'beast', primary: 0x4a2f2b, secondary: 0x1e1110, accent: 0xff6b35, eyeColor: 0xffd166,
    emissive: 0x9a3412, emissiveIntensity: 0.65, textureKind: 'magma', hasHorns: true, hasTail: true, scaleMult: 1.2
  },
  bandit_archer: {
    family: 'humanoid', primary: 0x4a5d3f, secondary: 0x2a241f, accent: 0xc29c5f, eyeColor: 0xfee2e2,
    skin: 0xd6a682, metal: 0x9ca3af, textureKind: 'armor', weaponKind: 'bow', hasCloak: true, scaleMult: 1.16
  },
  river_lurker: {
    family: 'brute', primary: 0x2b7a78, secondary: 0x173e40, accent: 0x7ef9d6, eyeColor: 0xffee58,
    textureKind: 'scales', clearcoat: 0.72, weaponKind: 'claws', hasTail: true, scaleMult: 1.2
  },
  treant: {
    family: 'brute', primary: 0x61432a, secondary: 0x2d4a26, accent: 0x7bc950, eyeColor: 0xffcc4d,
    textureKind: 'bark', weaponKind: 'claws', hasAntlers: true, scaleMult: 1.4
  },
  skeleton: {
    family: 'humanoid', primary: 0xe2ddd0, secondary: 0x475569, accent: 0x94a3b8, eyeColor: 0x67e8f9,
    skin: 0xe6e1d6, metal: 0xa3b3c6, textureKind: 'bone', weaponKind: 'sword', hasCloak: false, scaleMult: 1.14
  },
  bone_acolyte: {
    family: 'caster', primary: 0x3b2c4e, secondary: 0x1f162b, accent: 0x94f0d0, eyeColor: 0x4ade80,
    skin: 0xdcd7c9, metal: 0xcbd5e1, textureKind: 'wisp', weaponKind: 'staff', hasCloak: true, scaleMult: 1.16
  },
  cinder_imp: {
    family: 'brute', primary: 0xc43c24, secondary: 0x59120b, accent: 0xffb703, eyeColor: 0xfff3b0,
    emissive: 0x9a3412, emissiveIntensity: 0.55, textureKind: 'magma', weaponKind: 'claws', hasHorns: true, hasWings: true, hasTail: true, scaleMult: 1.04
  },
  magma_golem: {
    family: 'brute', primary: 0x3e2c28, secondary: 0x1d1414, accent: 0xff6d00, eyeColor: 0xffea00,
    emissive: 0xc2410c, emissiveIntensity: 0.85, textureKind: 'magma', clearcoat: 0.45, weaponKind: 'hammer', hasHorns: true, scaleMult: 1.52
  },
  pyromancer: {
    family: 'caster', primary: 0x9b2226, secondary: 0x331012, accent: 0xffba08, eyeColor: 0xfff1a8,
    skin: 0xc99672, metal: 0xf59e0b, textureKind: 'armor', weaponKind: 'staff', hasCloak: true, hasCrown: true, scaleMult: 1.2
  },
  ashen_wraith: {
    family: 'ghost', primary: 0x7c8691, secondary: 0x212529, accent: 0xadb5bd, eyeColor: 0xff8c42,
    emissive: 0x495057, emissiveIntensity: 0.42, textureKind: 'wisp', weaponKind: 'scythe', scaleMult: 1.26, transparent: true, opacity: 0.86
  },
  frost_revenant: {
    family: 'humanoid', primary: 0x3d6e8c, secondary: 0x1c3144, accent: 0xa8e6ff, eyeColor: 0xe0f7ff,
    skin: 0xa5d8f3, metal: 0xcbeeff, emissive: 0x0c4a6e, emissiveIntensity: 0.45, textureKind: 'armor', clearcoat: 0.5, weaponKind: 'halberd', hasCloak: true, hasHorns: true, scaleMult: 1.28
  },
  arcane_sentinel: {
    family: 'humanoid', primary: 0x4361ee, secondary: 0x1b264f, accent: 0x72efdd, eyeColor: 0xffffff,
    metal: 0x90e0ef, emissive: 0x1d4ed8, emissiveIntensity: 0.48, textureKind: 'armor', clearcoat: 0.55, weaponKind: 'halberd', hasCrown: true, scaleMult: 1.32
  },
  void_stalker: {
    family: 'brute', primary: 0x4a1d6b, secondary: 0x190929, accent: 0xd946ef, eyeColor: 0xf9a8d4,
    emissive: 0x6b21a8, emissiveIntensity: 0.65, textureKind: 'void', clearcoat: 0.4, weaponKind: 'claws', hasHorns: true, hasTail: true, scaleMult: 1.26
  },
  chaos_weaver: {
    family: 'caster', primary: 0x6b21a8, secondary: 0x240b3d, accent: 0xf0abfc, eyeColor: 0xfef08a,
    skin: 0xa78bfa, metal: 0xe879f9, emissive: 0x701a75, emissiveIntensity: 0.58, textureKind: 'void', weaponKind: 'orb', hasCloak: true, hasCrown: true, scaleMult: 1.25
  },
  boss_brambleheart: {
    family: 'boss', primary: 0x523922, secondary: 0x1e4022, accent: 0x86efac, eyeColor: 0xffd166,
    emissive: 0x166534, emissiveIntensity: 0.55, textureKind: 'bark', weaponKind: 'hammer', hasAntlers: true, hasCrown: true, hasCloak: true, scaleMult: 2.42
  },
  boss_ignis: {
    family: 'boss', primary: 0x7c1d13, secondary: 0x240907, accent: 0xff9f1c, eyeColor: 0xfff59d,
    emissive: 0xea580c, emissiveIntensity: 0.92, textureKind: 'magma', clearcoat: 0.5, weaponKind: 'sword', hasHorns: true, hasWings: true, hasCrown: true, scaleMult: 2.52
  },
  boss_malakor: {
    family: 'boss', primary: 0x2e294e, secondary: 0x110e24, accent: 0x38bdf8, eyeColor: 0xf43f5e,
    emissive: 0x3730a3, emissiveIntensity: 0.68, textureKind: 'armor', clearcoat: 0.55, weaponKind: 'scythe', hasHorns: true, hasWings: true, hasCrown: true, hasCloak: true, scaleMult: 2.48
  },
  boss_azathul: {
    family: 'boss', primary: 0x3b0764, secondary: 0x11041c, accent: 0xe879f9, eyeColor: 0xfef08a,
    emissive: 0xa21caf, emissiveIntensity: 0.95, textureKind: 'void', clearcoat: 0.65, weaponKind: 'orb', hasHorns: true, hasWings: true, hasCrown: true, hasTail: true, scaleMult: 2.75
  }
};

export class ThreeEnemyRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private envTex: THREE.Texture | null = null;
  private camera: THREE.OrthographicCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private playerTorchLight: THREE.PointLight;
  private bossAccentLight: THREE.PointLight;
  private dynamicPointLights: THREE.PointLight[] = [];
  private static readonly MAX_DYNAMIC_LIGHTS = 2;
  private pbrLib: PbrTextureLibrary;
  private gltfBank: ThreeGltfBank;
  private v2Loader: ThreeV2AssetLoader;
  private pools = new Map<string, RigJoints[]>();
  private dying: DyingEntry[] = [];
  private activeIds = new Map<number, RigJoints>();
  private motionCache = new Map<number, { x: number; y: number; yaw: number }>();
  private dragonManager: ThreeDragonManager;
  private worldManager: ThreeWorldManager;
  private enabled = false;
  private hadVisible = true;

  // Shared sculpted reusable geometries
  private geoSlimeBody: THREE.LatheGeometry;
  private geoCloak: THREE.LatheGeometry;
  private geoTorso: THREE.BufferGeometry;
  private geoWaist: THREE.CylinderGeometry;
  private geoHead: THREE.CapsuleGeometry;
  private geoLimb: THREE.CapsuleGeometry;
  private geoLeg: THREE.CapsuleGeometry;
  private geoPauldron: THREE.ConeGeometry;
  private geoHorn: THREE.BufferGeometry;
  private geoBoot: THREE.CylinderGeometry;
  private geoEye: THREE.OctahedronGeometry;
  private geoGemCore: THREE.OctahedronGeometry;
  private geoHalo: THREE.TorusGeometry;
  private geoWingPanel: THREE.BufferGeometry;
  private geoBlade: THREE.ConeGeometry;
  private shadows: SceneShadows;
  private compiledGltfKeys = new Set<string>();
  private compilingGltfKeys = new Set<string>();
  private worldShadersWarmed = false;
  private preloadedEnemyPaths = [
    'props/chest_closed.glb',
    'props/chest_open.glb',
    'v2/enemies/dire_boar_lod0.glb',
    'enemies/slime_green.glb',
    'enemies/wolf_animated.glb',
    'enemies/raider.glb',
    'enemies/tiki_treant.glb',
    'enemies/skeleton_mage.glb'
  ];
  private retired = false;

  constructor(canvas: HTMLCanvasElement, mobileMode: boolean) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, 480, 0, -270, -600, 600);
    this.camera.position.set(0, 0, 260);

    this.hemiLight = new THREE.HemisphereLight(0xfff6dc, 0x262e42, 1.15);
    this.sunLight = new THREE.DirectionalLight(0xffebc2, 1.75);
    this.sunLight.position.set(160, 240, 280);
    this.rimLight = new THREE.DirectionalLight(0x74ccff, 1.05);
    this.rimLight.position.set(-180, -80, 120);
    this.playerTorchLight = new THREE.PointLight(0xffc970, 0.9, 175, 1.4);
    this.bossAccentLight = new THREE.PointLight(0xff5a00, 0, 210, 1.4);
    this.scene.add(this.hemiLight, this.sunLight, this.rimLight, this.playerTorchLight, this.bossAccentLight);
    for (let i = 0; i < ThreeEnemyRenderer.MAX_DYNAMIC_LIGHTS; i++) {
      const pl = new THREE.PointLight(0xffffff, 0, 180, 1.45);
      pl.position.set(0, 0, 95);
      this.dynamicPointLights.push(pl);
      this.scene.add(pl);
    }

    this.pbrLib = makePbrTextureLibrary();
    this.gltfBank = new ThreeGltfBank();
    this.gltfBank.preload(this.preloadedEnemyPaths);
    this.v2Loader = new ThreeV2AssetLoader();
    this.v2Loader.preload(V2_VERTICAL_SLICE_SPECS.player_damage_dealer);
    this.v2Loader.preload(V2_VERTICAL_SLICE_SPECS.player_support);
    this.v2Loader.preload(V2_VERTICAL_SLICE_SPECS.barrow_skeleton);
    this.v2Loader.preload(V2_VERTICAL_SLICE_SPECS.void_boss);
    this.v2Loader.preload(V2_VERTICAL_SLICE_SPECS.elite_boss);
    this.dragonManager = new ThreeDragonManager(this.scene);
    this.worldManager = new ThreeWorldManager(this.scene, this.pbrLib, this.gltfBank, this.v2Loader);

    this.geoSlimeBody = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(7.8, 0.4),
        new THREE.Vector2(9.2, 2.2),
        new THREE.Vector2(7.8, 5.8),
        new THREE.Vector2(4.8, 9.6),
        new THREE.Vector2(0.01, 11.2)
      ],
      18
    );

    this.geoCloak = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(8.2, 0.4),
        new THREE.Vector2(6.9, 4.5),
        new THREE.Vector2(4.8, 10.4),
        new THREE.Vector2(4.4, 14.2),
        new THREE.Vector2(2.3, 16.0)
      ],
      14
    );

    this.geoTorso = makeLoftedBody(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 4.0, 0), new THREE.Vector3(0, 7.8, 0)],
      [3.1, 4.8, 4.4], [2.6, 3.6, 3.2], 8, 12, 0.0
    );
    this.geoWaist = new THREE.CylinderGeometry(3.2, 4.2, 2.8, 10);
    this.geoHead = new THREE.CapsuleGeometry(2.8, 1.8, 6, 12);
    this.geoLimb = new THREE.CapsuleGeometry(1.18, 4.6, 5, 8);
    this.geoLeg = new THREE.CapsuleGeometry(1.32, 4.8, 5, 8);
    this.geoPauldron = new THREE.ConeGeometry(2.8, 3.6, 7);
    this.geoHorn = makeCurvedSpike(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.4, 2.6, -0.8), new THREE.Vector3(0.9, 5.2, -2.0)],
      0.95, 0.14, 7
    );
    this.geoBoot = new THREE.CylinderGeometry(1.42, 1.9, 2.3, 7);
    this.geoEye = new THREE.OctahedronGeometry(0.76, 0);
    this.geoGemCore = new THREE.OctahedronGeometry(2.6, 0);
    this.geoHalo = new THREE.TorusGeometry(9.4, 0.68, 7, 26);
    this.geoBlade = new THREE.ConeGeometry(1.25, 12.2, 4);
    this.shadows = new SceneShadows(this.scene, this.pbrLib);

    const wA = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(8, 5.5, -1), new THREE.Vector3(15, 2.5, -4)]);
    const wB = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -2, -2), new THREE.Vector3(7, -3.5, -7), new THREE.Vector3(12, -5.5, -10)]);
    this.geoWingPanel = makeWebbedWing(wA, wB, -2.8, 1.6, 8, 6);

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false,
        powerPreference: 'high-performance'
      });
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.18;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileMode ? 1.35 : 2.0));
      this.envTex = createPbrEnvironment(this.renderer);
      this.scene.environment = this.envTex;
      this.enabled = true;
    } catch {
      this.renderer = null;
      this.enabled = false;
    }
  }

  dragonReady(id: DragonRenderEntry['dragonId']) {
    return this.isActive() && this.dragonManager.ready(id);
  }

  drawCalls() {
    return this.hadVisible ? this.renderer?.info.render.calls ?? 0 : 0;
  }

  isActive(): boolean {
    return this.enabled && this.renderer !== null;
  }

  resize(cssW: number, cssH: number, mobileMode: boolean, pixelRatioCap?: number) {
    if (!this.renderer) return;
    const cap = pixelRatioCap ?? (mobileMode ? 1.35 : 2.0);
    const ratio = Math.min(window.devicePixelRatio || 1, cap);
    this.renderer.setDrawingBufferSize(Math.max(1, cssW), Math.max(1, cssH), ratio);
  }

  applyQuality(cssW: number, cssH: number, budget: QualityBudget) {
    if (!this.renderer) return;
    const wantEnv = budget.ultraSmooth ? null : this.envTex;
    if (this.scene.environment !== wantEnv) this.scene.environment = wantEnv;
    this.resize(cssW, cssH, false, budget.pixelRatioCap);
  }

  private getTexSet(kind: EnemyVisualSpec['textureKind']): PbrTexSet {
    switch (kind) {
      case 'scales': return this.pbrLib.skinScales;
      case 'armor': return this.pbrLib.skinArmor;
      case 'bark': return this.pbrLib.barkOak;
      case 'wisp': return this.pbrLib.skinWisp;
      case 'magma': return this.pbrLib.skinMagma;
      case 'bone': return this.pbrLib.skinBone;
      case 'void': return this.pbrLib.skinVoid;
      case 'furWolf': return this.pbrLib.furWolf;
      case 'furBoar': return this.pbrLib.furBoar;
      case 'gold': return this.pbrLib.goldChest;
    }
  }

  private getVisualKey(e: Enemy): string {
    if (e.isUltraMythical) return `ultra_${e.ultraBossId ?? 'default'}`;
    if (e.chestBoss) return 'chest_boss';
    if (e.opThreatKind) return `op_${e.opThreatKind}`;
    if (e.ghostVariant) return `ghost_${e.ghostVariant}`;
    if (e.rarity === 'elite_boss') return `boss_${e.archetype}`;
    if (e.rarity === 'miniboss') return `mini_${e.archetype}`;
    return `std_${e.archetype}`;
  }

  private getSpec(e: Enemy): EnemyVisualSpec {
    if (e.isUltraMythical) {
      const accentHex = e.ultraAccentColor ? parseInt(e.ultraAccentColor.replace('#', ''), 16) : 0xff6d00;
      return {
        family: 'ultra', primary: 0x260824, secondary: 0x10020f, accent: accentHex || 0xff6d00, eyeColor: 0xfef08a,
        metal: 0xfacc15, emissive: accentHex || 0xff6d00, emissiveIntensity: 0.9,
        textureKind: e.ultraBossId === 'clockwork_seraph' ? 'gold' : e.ultraBossId === 'frost_wyrm_king' ? 'scales' : 'magma',
        clearcoat: 0.6, weaponKind: e.ultraBossId === 'twin_fiends' ? 'sword' : e.ultraBossId === 'planetar' ? 'halberd' : 'scythe',
        hasWings: true, hasHorns: true, hasCrown: true, hasTail: true, hasCloak: true,
        scaleMult: 2.95, ultraId: e.ultraBossId
      };
    }
    if (e.chestBoss) {
      return {
        family: 'chest', primary: 0x8b4513, secondary: 0x3b1706, accent: 0xfacc15, eyeColor: 0xff1f44,
        metal: 0xfbbf24, emissive: 0x6b21a8, emissiveIntensity: 0.55,
        textureKind: 'gold', clearcoat: 0.45, hasCrown: true, scaleMult: 2.02
      };
    }
    if (e.opThreatKind === 'skinwalker') {
      return {
        family: 'brute', primary: 0x5a4636, secondary: 0x2a1a16, accent: 0xef4444, eyeColor: 0xff1f44,
        emissive: 0x450a0a, emissiveIntensity: 0.4, textureKind: 'bark', weaponKind: 'claws', hasAntlers: true, scaleMult: 1.52, opKind: 'skinwalker'
      };
    }
    if (e.opThreatKind === 'wendigo') {
      return {
        family: 'brute', primary: 0xd6cfc2, secondary: 0x3f2e2b, accent: 0xb91c1c, eyeColor: 0xef4444,
        emissive: 0x7f1d1d, emissiveIntensity: 0.5, textureKind: 'bone', weaponKind: 'claws', hasAntlers: true, hasCloak: true, scaleMult: 1.82, opKind: 'wendigo'
      };
    }
    if (e.opThreatKind === 'weeping_statue') {
      return {
        family: 'humanoid', primary: 0xa4acb5, secondary: 0x4b5563, accent: 0xe5e7eb, eyeColor: 0xef4444,
        skin: 0xbcc4cc, metal: 0x6b7280, textureKind: 'bone', weaponKind: 'none', hasWings: true, hasCloak: true, scaleMult: 1.48, opKind: 'weeping_statue'
      };
    }
    if (e.opThreatKind === 'night_crawler') {
      return {
        family: 'brute', primary: 0x241620, secondary: 0x09080c, accent: 0xef4444, eyeColor: 0xfacc15,
        emissive: 0x991b1b, emissiveIntensity: 0.65, textureKind: 'scales', clearcoat: 0.72, weaponKind: 'claws', hasHorns: true, hasTail: true, scaleMult: 1.55, opKind: 'night_crawler'
      };
    }
    if (e.opThreatKind === 'mirror_clone') {
      return {
        family: 'humanoid', primary: 0x312e81, secondary: 0x0f172a, accent: 0xc084fc, eyeColor: 0xe879f9,
        skin: 0x94a3b8, metal: 0xe879f9, emissive: 0x4c1d95, emissiveIntensity: 0.62,
        textureKind: 'void', clearcoat: 0.8, weaponKind: 'sword', hasCloak: true, scaleMult: 1.42, transparent: true, opacity: 0.88, opKind: 'mirror_clone'
      };
    }
    if (e.ghostVariant === 'phantom') {
      return {
        family: 'ghost', primary: 0x67e8f9, secondary: 0x164e63, accent: 0xe0f2fe, eyeColor: 0xffffff,
        emissive: 0x0891b2, emissiveIntensity: 0.68, textureKind: 'wisp', weaponKind: 'claws', scaleMult: 1.32, transparent: true, opacity: 0.8
      };
    }
    if (e.ghostVariant === 'banshee') {
      return {
        family: 'ghost', primary: 0xc084fc, secondary: 0x3b0764, accent: 0xf5d0fe, eyeColor: 0xffffff,
        emissive: 0x7e22ce, emissiveIntensity: 0.76, textureKind: 'wisp', weaponKind: 'orb', hasCrown: true, scaleMult: 1.42, transparent: true, opacity: 0.84
      };
    }
    if (e.ghostVariant === 'reaper') {
      return {
        family: 'ghost', primary: 0x1e1b24, secondary: 0x09080c, accent: 0xef4444, eyeColor: 0xff1f44,
        emissive: 0x7f1d1d, emissiveIntensity: 0.65, textureKind: 'wisp', weaponKind: 'scythe', hasHorns: true, scaleMult: 1.78, transparent: true, opacity: 0.94
      };
    }
    if (e.ghostVariant === 'crimson_stalker') {
      return {
        family: 'humanoid', primary: 0x7f1d1d, secondary: 0x1f070c, accent: 0xff1744, eyeColor: 0xfef08a,
        skin: 0xd6a6a6, metal: 0xff5252, emissive: 0x991b1b, emissiveIntensity: 0.68,
        textureKind: 'armor', weaponKind: 'claws', hasHorns: true, hasCloak: true, scaleMult: 1.38
      };
    }
    if (e.ghostVariant === 'blood_harbinger') {
      return {
        family: 'ghost', primary: 0xbe123c, secondary: 0x2c0612, accent: 0xff4d6d, eyeColor: 0xffffff,
        emissive: 0xe11d48, emissiveIntensity: 0.85, textureKind: 'wisp', weaponKind: 'staff', hasCrown: true, hasCloak: true, scaleMult: 1.54, transparent: true, opacity: 0.9
      };
    }
    if (e.ghostVariant === 'sanguine_revenant') {
      return {
        family: 'boss', primary: 0x3f0b14, secondary: 0x110306, accent: 0xff1744, eyeColor: 0xfde047,
        metal: 0x991b1b, emissive: 0xb91c1c, emissiveIntensity: 0.72,
        textureKind: 'magma', weaponKind: 'hammer', hasHorns: true, hasCrown: true, hasCloak: true, scaleMult: 1.74
      };
    }

    const base = ARCHETYPE_SPECS[e.archetype] ?? ARCHETYPE_SPECS.skeleton;
    if (e.rarity === 'miniboss') {
      return { ...base, hasCrown: true, scaleMult: Math.max(base.scaleMult * 1.4, 1.65) };
    }
    if (e.rarity === 'elite_boss' && base.family !== 'boss') {
      return { ...base, family: 'boss', hasCrown: true, hasWings: true, scaleMult: 2.38 };
    }
    return base;
  }

  private createMat(
    rig: RigJoints,
    color: number,
    opts?: { emissive?: number; emissiveIntensity?: number; metalness?: number; roughness?: number; texSet?: PbrTexSet; clearcoat?: number; transparent?: boolean; opacity?: number; side?: THREE.Side }
  ): THREE.MeshStandardMaterial {
    const texSet = opts?.texSet;
    const matOpts = {
      color,
      map: texSet?.map ?? null,
      bumpMap: texSet?.bumpMap ?? null,
      bumpScale: 0.85,
      roughnessMap: texSet?.roughnessMap ?? null,
      emissive: opts?.emissive ?? 0x000000,
      emissiveMap: opts?.emissive ? texSet?.emissiveMap ?? null : null,
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
      metalness: opts?.metalness ?? 0.2,
      roughness: opts?.roughness ?? 0.56,
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1,
      side: opts?.side ?? THREE.FrontSide
    };
    const m = opts?.clearcoat && opts.clearcoat > 0
      ? new THREE.MeshPhysicalMaterial({ ...matOpts, clearcoat: opts.clearcoat, clearcoatRoughness: 0.2 })
      : new THREE.MeshStandardMaterial(matOpts);
    rig.materials.push(m);
    rig.baseEmissive.push(m.emissiveIntensity);
    rig.baseOpacity.push(m.opacity);
    return m;
  }

  private buildWeapon(rig: RigJoints, kind: EnemyVisualSpec['weaponKind'], spec: EnemyVisualSpec): THREE.Group | undefined {
    if (!kind || kind === 'none') return undefined;
    const g = new THREE.Group();
    const metalMat = this.createMat(rig, spec.metal ?? 0xcbd5e1, { metalness: 0.82, roughness: 0.22, texSet: this.pbrLib.skinArmor, emissive: spec.emissive, emissiveIntensity: (spec.emissiveIntensity ?? 0) * 0.5 });
    const glowMat = this.createMat(rig, spec.accent, { emissive: spec.accent, emissiveIntensity: 1.05, roughness: 0.2 });
    const woodMat = this.createMat(rig, 0x5a3825, { texSet: this.pbrLib.barkOak, roughness: 0.78 });

    if (kind === 'sword') {
      const blade = new THREE.Mesh(this.geoBlade, metalMat);
      blade.scale.set(0.68, 1.05, 0.22);
      blade.position.y = 7.8;
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 4.6, 7), glowMat);
      guard.rotation.z = Math.PI / 2; guard.position.y = 1.8;
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 3.2, 6), woodMat);
      g.add(hilt, guard, blade);
    } else if (kind === 'scythe') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 18, 7), woodMat);
      shaft.position.y = 6.8;
      const blade = new THREE.Mesh(this.geoBlade, glowMat);
      blade.scale.set(0.6, 0.96, 0.16);
      blade.rotation.z = -1.25; blade.position.set(4.8, 14.8, 0);
      g.add(shaft, blade);
    } else if (kind === 'halberd') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 19, 7), woodMat);
      shaft.position.y = 7.6;
      const spear = new THREE.Mesh(this.geoBlade, metalMat);
      spear.scale.set(0.55, 0.55, 0.18); spear.position.y = 17.2;
      const axe = new THREE.Mesh(this.geoPauldron, glowMat);
      axe.rotation.z = -Math.PI / 2; axe.scale.set(0.9, 1.0, 0.25); axe.position.set(1.9, 14.4, 0);
      g.add(shaft, spear, axe);
    } else if (kind === 'hammer') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 15.5, 7), woodMat);
      shaft.position.y = 6;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 5.4, 8), metalMat);
      head.rotation.z = Math.PI / 2; head.position.y = 13.8;
      const core = new THREE.Mesh(this.geoGemCore, glowMat);
      core.scale.setScalar(0.58); core.position.y = 13.8;
      g.add(shaft, head, core);
    } else if (kind === 'staff') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 16.5, 7), woodMat);
      shaft.position.y = 6;
      const gem = new THREE.Mesh(this.geoGemCore, glowMat);
      gem.scale.setScalar(0.82); gem.position.y = 15.4;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.26, 6, 14), metalMat);
      ring.position.y = 15.4;
      g.add(shaft, gem, ring);
    } else if (kind === 'bow') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.4, 6, 16, Math.PI), woodMat);
      bow.rotation.z = -Math.PI / 2; bow.position.set(1.2, 1.5, 0);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 11.0, 4), glowMat);
      str.position.set(1.2, 1.5, 0);
      g.add(bow, str);
    } else if (kind === 'orb') {
      const orb = new THREE.Mesh(this.geoGemCore, glowMat);
      orb.position.y = 4.6;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.25, 6, 16), metalMat);
      halo.position.y = 4.6; halo.rotation.x = 0.7;
      g.add(orb, halo);
    } else if (kind === 'claws') {
      for (let i = -1; i <= 1; i++) {
        const claw = new THREE.Mesh(this.geoHorn, glowMat);
        claw.scale.set(0.34, 0.65, 0.34);
        claw.position.set(i * 0.7, -1.8, 0.4);
        claw.rotation.x = 0.4;
        g.add(claw);
      }
    }
    return g;
  }

  /** Idle async shader warmup for common Standard/Physical/Skinned enemy & prop permutations to avoid mid-flight compile freezes. */
  private prepareWorldShaders() {
    if (this.worldShadersWarmed || !this.renderer || this.retired) return;
    if (!this.preloadedEnemyPaths.every((p) => this.gltfBank.isLoaded(p) || this.gltfBank.isFailed(p))) return;
    this.worldShadersWarmed = true;
    const renderer = this.renderer;
    const run = async () => {
      if (this.retired || renderer.getContext().isContextLost()) return;
      // 1. Warm common procedural Standard + Physical (clearcoat) shader variants with PBR texture maps
      const dummyGeo = new THREE.BoxGeometry(1, 1, 1);
      const dummyMats: THREE.Material[] = [
        new THREE.MeshStandardMaterial({ map: this.pbrLib.skinScales.map, bumpMap: this.pbrLib.skinScales.bumpMap, roughnessMap: this.pbrLib.skinScales.roughnessMap }),
        new THREE.MeshPhysicalMaterial({ map: this.pbrLib.skinScales.map, bumpMap: this.pbrLib.skinScales.bumpMap, roughnessMap: this.pbrLib.skinScales.roughnessMap, clearcoat: 0.8 }),
        new THREE.MeshPhysicalMaterial({ color: 0x1e293b, emissive: 0x7f1d1d, metalness: 0.9, roughness: 0.1, clearcoat: 1.0 })
      ];
      try {
        for (const mat of dummyMats) {
          if (this.retired || renderer.getContext().isContextLost()) break;
          const m = new THREE.Mesh(dummyGeo, mat);
          await renderer.compileAsync(m, this.camera, this.scene);
        }
      } catch {
        // Fallback: regular rendering compiles on demand
      } finally {
        dummyGeo.dispose();
        for (const mat of dummyMats) mat.dispose();
      }
      // 2. Warm preloaded enemy & prop GLB scenes one by one during idle
      for (const relPath of this.preloadedEnemyPaths) {
        if (this.retired || renderer.getContext().isContextLost()) return;
        const sc = this.gltfBank.getCachedScene(relPath);
        if (!sc) continue;
        try {
          await renderer.compileAsync(sc, this.camera, this.scene);
          this.compiledGltfKeys.add(`glb:${relPath}:o`);
        } catch {
          // ignore
        }
      }
    };
    const trigger = () => void run();
    if (window.requestIdleCallback) window.requestIdleCallback(trigger, { timeout: 1500 });
    else window.setTimeout(trigger, 120);
  }

  private ensureCompiledAsync(cacheKey: string, obj: THREE.Object3D): boolean {
    if (this.compiledGltfKeys.has(cacheKey)) return true;
    if (!this.renderer || this.retired || this.renderer.getContext().isContextLost()) {
      this.compiledGltfKeys.add(cacheKey);
      return true;
    }
    if (!this.compilingGltfKeys.has(cacheKey)) {
      this.compilingGltfKeys.add(cacheKey);
      const renderer = this.renderer;
      void renderer
        .compileAsync(obj, this.camera, this.scene)
        .catch(() => {})
        .finally(() => {
          this.compilingGltfKeys.delete(cacheKey);
          this.compiledGltfKeys.add(cacheKey);
        });
    }
    return false;
  }

  private ensureEnemyGltf(rig: RigJoints) {
    if (!rig.v2Rig && rig.v2Spec) {
      const v2 = this.v2Loader.tryCreateRig(rig.v2Spec, 'common');
      if (v2) {
        rig.v2Rig = v2;
        rig.body.add(v2.root);
        const ready = this.ensureCompiledAsync(`v2:${rig.v2Spec.id}`, v2.root);
        v2.root.visible = ready;
        rig.fallbackBody.visible = !ready;
        if (rig.gltf) rig.gltf.root.visible = false;
        rig.materials = v2.materials;
        rig.baseEmissive = v2.baseEmissive;
        rig.baseOpacity = v2.baseOpacity;
      }
    } else if (rig.v2Rig && !rig.v2Rig.root.visible && rig.v2Spec) {
      if (this.ensureCompiledAsync(`v2:${rig.v2Spec.id}`, rig.v2Rig.root)) {
        rig.v2Rig.root.visible = true;
        rig.fallbackBody.visible = false;
      }
    }
    if (!rig.v2Rig && !rig.gltf && rig.gltfSpec) {
      const inst = this.gltfBank.tryInstantiate(rig.gltfSpec.path, rig.gltfSpec.opts);
      if (inst) {
        rig.gltf = inst;
        rig.body.add(inst.root);
        const cKey = `glb:${rig.gltfSpec.path}:${rig.gltfSpec.opts.opacity && rig.gltfSpec.opts.opacity < 0.99 ? 't' : 'o'}`;
        const ready = this.ensureCompiledAsync(cKey, inst.root);
        inst.root.visible = ready;
        rig.fallbackBody.visible = !ready;
        if (inst.materials.length > 0) {
          rig.materials = inst.materials;
          rig.baseEmissive = inst.baseEmissive;
          rig.baseOpacity = inst.baseOpacity;
        }
      }
    } else if (!rig.v2Rig && rig.gltf && !rig.gltf.root.visible && rig.gltfSpec) {
      const cKey = `glb:${rig.gltfSpec.path}:${rig.gltfSpec.opts.opacity && rig.gltfSpec.opts.opacity < 0.99 ? 't' : 'o'}`;
      if (this.ensureCompiledAsync(cKey, rig.gltf.root)) {
        rig.gltf.root.visible = true;
        rig.fallbackBody.visible = false;
      }
    }
    if (!rig.disguiseGltf && rig.disguiseGltfSpec && rig.disguiseGroup) {
      const dInst = this.gltfBank.tryInstantiate(rig.disguiseGltfSpec.path, rig.disguiseGltfSpec.opts);
      if (dInst) {
        rig.disguiseGltf = dInst;
        rig.disguiseGroup.add(dInst.root);
        if (rig.disguiseFallback) rig.disguiseFallback.visible = false;
      }
    }
  }

  private buildRig(key: string, spec: EnemyVisualSpec): RigJoints {
    const root = new THREE.Group();
    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.x = 0.5;
    root.add(tiltGroup);

    const body = new THREE.Group();
    const fallbackBody = new THREE.Group();
    body.add(fallbackBody);
    const head = new THREE.Group();
    tiltGroup.add(body);

    const isBarrowSkel = /^(std|mini|boss)_skeleton$/.test(key);
    const isVoidBoss = /^boss_azathul/.test(key) || (spec.family === 'boss' && spec.textureKind === 'void');
    const isEliteOrUltraBoss = !isVoidBoss && (spec.family === 'ultra' || /^ultra_/.test(key) || /^elite_/.test(key));
    const v2Spec = isBarrowSkel && V2_VERTICAL_SLICE_SPECS.barrow_skeleton.enabled
      ? V2_VERTICAL_SLICE_SPECS.barrow_skeleton
      : isVoidBoss && V2_VERTICAL_SLICE_SPECS.void_boss.enabled
      ? V2_VERTICAL_SLICE_SPECS.void_boss
      : isEliteOrUltraBoss && V2_VERTICAL_SLICE_SPECS.elite_boss.enabled
      ? V2_VERTICAL_SLICE_SPECS.elite_boss
      : undefined;
    const rig: RigJoints = {
      key, spec, root, tiltGroup, body, fallbackBody, head,
      shadow: enemyShadow(tiltGroup, spec.family),
      gltfSpec: v2Spec ? undefined : resolveEnemyGltf(key, spec),
      v2Spec,
      materials: [], baseEmissive: [], baseOpacity: [], inUse: true
    };

    const texSet = this.getTexSet(spec.textureKind);
    const mPrimary = this.createMat(rig, spec.primary, {
      texSet, emissive: spec.emissive, emissiveIntensity: spec.emissiveIntensity,
      clearcoat: spec.clearcoat, transparent: spec.transparent, opacity: spec.opacity
    });
    const mSecondary = this.createMat(rig, spec.secondary, {
      texSet, roughness: 0.66, transparent: spec.transparent, opacity: spec.opacity
    });
    const mAccent = this.createMat(rig, spec.accent, {
      emissive: spec.accent, emissiveIntensity: spec.family === 'boss' || spec.family === 'ultra' ? 0.85 : 0.36,
      metalness: 0.52, roughness: 0.28, clearcoat: spec.family === 'ultra' ? 0.55 : 0
    });
    const mEye = this.createMat(rig, spec.eyeColor, { emissive: spec.eyeColor, emissiveIntensity: 1.8, roughness: 0.1 });
    const mSkin = this.createMat(rig, spec.skin ?? spec.primary, { roughness: 0.6 });

    // Glowing rune halo for Bosses, Mini-Bosses & Ultra Mythicals
    if (spec.family === 'boss' || spec.family === 'ultra' || spec.scaleMult >= 1.65) {
      const auraMat = this.createMat(rig, spec.accent, {
        emissive: spec.accent, emissiveIntensity: spec.family === 'ultra' ? 1.8 : 1.0,
        transparent: true, opacity: 0.72, roughness: 0.18
      });
      const aura = new THREE.Mesh(this.geoHalo, auraMat);
      aura.rotation.x = Math.PI / 2;
      aura.position.y = 0.85;
      aura.scale.setScalar(spec.family === 'ultra' ? 1.3 : 0.98);
      tiltGroup.add(aura);
      rig.aura = aura;
    }

    // Disguise meshes for shapeshifting OP threats (`skinwalker` stag GLB & `night_crawler` soil mound)
    if (spec.opKind === 'skinwalker') {
      const d = new THREE.Group();
      const dFb = new THREE.Group();
      const paleFur = this.createMat(rig, 0xe2e8f0, { texSet: this.pbrLib.furRabbit, roughness: 0.75 });
      const tGeo = makeLoftedBody([new THREE.Vector3(0, 6, -4), new THREE.Vector3(0, 6.4, 4)], [2.8, 3.0], undefined, 8, 8, 0.1);
      dFb.add(new THREE.Mesh(tGeo, paleFur));
      d.add(dFb);
      d.visible = false;
      tiltGroup.add(d);
      rig.disguiseGroup = d;
      rig.disguiseFallback = dFb;
      rig.disguiseGltfSpec = { path: 'critters/stag_animated.glb', opts: { targetHeight: 17.5, cloneMaterials: true, tint: 0xe2e8f0, tintStrength: 0.25 } };
    } else if (spec.opKind === 'night_crawler') {
      const d = new THREE.Group();
      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8, 1), this.createMat(rig, 0x261414, { texSet: this.pbrLib.stoneObsidian, emissive: 0xef4444, emissiveIntensity: 0.5 }));
      mound.scale.set(1.2, 0.35, 1.1);
      mound.position.y = 1.0;
      d.add(mound);
      d.visible = false;
      tiltGroup.add(d);
      rig.disguiseGroup = d;
    }

    if (spec.family === 'slime') {
      const bell = new THREE.Mesh(this.geoSlimeBody, mPrimary);
      const core = new THREE.Mesh(this.geoGemCore, mAccent);
      core.position.set(0, 4.8, 0);
      const eL = new THREE.Mesh(this.geoEye, mEye);
      eL.position.set(-2.2, 5.4, 6.0);
      const eR = new THREE.Mesh(this.geoEye, mEye);
      eR.position.set(2.2, 5.4, 6.0);
      fallbackBody.add(bell, core, eL, eR);
      rig.head.add(core);
    } else if (spec.family === 'beast') {
      // Sculpted organic quadruped body with 512px fur PBR texture
      const bGeo = makeLoftedBody(
        [new THREE.Vector3(0, 6.8, -6.2), new THREE.Vector3(0, 7.2, 0), new THREE.Vector3(0, 7.8, 5.4)],
        [3.6, 4.6, 4.2], [3.5, 4.4, 4.0], 12, 12, 0.22
      );
      fallbackBody.add(new THREE.Mesh(bGeo, mPrimary));
      const mane = new THREE.Mesh(this.geoPauldron, mSecondary);
      mane.scale.set(1.5, 1.6, 1.6); mane.position.set(0, 9.6, 3.2); mane.rotation.x = 0.5;
      fallbackBody.add(mane);

      head.position.set(0, 9.2, 6.4);
      const skull = new THREE.Mesh(this.geoHead, mPrimary);
      skull.rotation.x = Math.PI / 2;
      const snout = new THREE.Mesh(this.geoHorn, mSecondary);
      snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.4, 3.2); snout.scale.set(1.4, 0.9, 1.4);
      const eL = new THREE.Mesh(this.geoEye, mEye); eL.position.set(-1.6, 1.0, 2.0);
      const eR = new THREE.Mesh(this.geoEye, mEye); eR.position.set(1.6, 1.0, 2.0);
      head.add(skull, snout, eL, eR);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(this.geoHorn, mSecondary);
        ear.scale.set(0.65, 0.58, 0.65); ear.position.set(s * 1.7, 2.7, -0.3);
        head.add(ear);
        const h = new THREE.Mesh(this.geoHorn, mAccent);
        if (spec.hasHorns) {
          h.position.set(s * 1.6, 3.2, 0.4); h.rotation.x = -0.45;
        } else {
          h.scale.set(0.45, 0.55, 0.45); h.position.set(s * 1.45, -0.85, 3.2); h.rotation.x = 0.85;
        }
        head.add(h);
      }
      fallbackBody.add(head);

      const makeLeg = (x: number, z: number) => {
        const lg = new THREE.Group();
        lg.position.set(x, 6.2, z);
        const limb = new THREE.Mesh(this.geoLeg, mSecondary);
        limb.position.y = -2.8; limb.scale.setScalar(0.85);
        const paw = new THREE.Mesh(this.geoBoot, mAccent);
        paw.scale.set(0.65, 0.55, 0.65); paw.position.y = -5.4;
        lg.add(limb, paw);
        fallbackBody.add(lg);
        return lg;
      };
      rig.leftLeg = makeLeg(-2.5, 4.0);
      rig.rightLeg = makeLeg(2.5, 4.0);
      rig.backLeftLeg = makeLeg(-2.5, -4.2);
      rig.backRightLeg = makeLeg(2.5, -4.2);

      if (spec.hasTail) {
        const tail = new THREE.Group();
        tail.position.set(0, 8.0, -5.8);
        const tMesh = new THREE.Mesh(this.geoHorn, mAccent);
        tMesh.rotation.x = -1.1; tMesh.scale.set(0.8, 1.15, 0.8); tMesh.position.set(0, 0.8, -2.2);
        tail.add(tMesh);
        fallbackBody.add(tail);
        rig.tail = tail;
      }
    } else if (spec.family === 'chest') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(15.2, 7.6, 10.6), mSecondary);
      base.position.y = 6.2;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(15.8, 1.25, 11.2), mPrimary);
      trim.position.y = 9.0;
      fallbackBody.add(base, trim);

      const jaw = new THREE.Group();
      jaw.position.set(0, 9.6, -5.2);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 15.2, 12, 1, false, 0, Math.PI), mPrimary);
      lid.rotation.z = Math.PI / 2; lid.position.set(0, 0.2, 5.2);
      const eL = new THREE.Mesh(this.geoEye, mEye); eL.scale.setScalar(1.35); eL.position.set(-3.4, 2.2, 9.8);
      const eR = new THREE.Mesh(this.geoEye, mEye); eR.scale.setScalar(1.35); eR.position.set(3.4, 2.2, 9.8);
      jaw.add(lid, eL, eR);
      fallbackBody.add(jaw);
      rig.jaw = jaw;
      for (const x of [-4.8, 4.8]) {
        const lg = new THREE.Group();
        lg.position.set(x, 4.0, 1.2);
        const l = new THREE.Mesh(this.geoLeg, mSecondary); l.position.y = -2.0;
        const c = new THREE.Mesh(this.geoBoot, mAccent); c.position.y = -3.6;
        lg.add(l, c); fallbackBody.add(lg);
        if (x < 0) rig.leftLeg = lg; else rig.rightLeg = lg;
      }
    } else if (spec.family === 'ghost') {
      const robe = new THREE.Mesh(this.geoCloak, mPrimary);
      robe.position.y = 2.0;
      fallbackBody.add(robe);
      head.position.set(0, 18.6, 0);
      const skull = new THREE.Mesh(this.geoHead, mSkin);
      const hood = new THREE.Mesh(this.geoPauldron, mSecondary);
      hood.scale.set(1.55, 1.7, 1.55); hood.position.set(0, 1.4, -0.4);
      const eL = new THREE.Mesh(this.geoEye, mEye); eL.position.set(-1.1, 0.2, 2.6);
      const eR = new THREE.Mesh(this.geoEye, mEye); eR.position.set(1.1, 0.2, 2.6);
      head.add(skull, hood, eL, eR);
      fallbackBody.add(head);

      const armL = new THREE.Group(); armL.position.set(-4.6, 13.8, 0);
      const aLm = new THREE.Mesh(this.geoLimb, mSecondary); aLm.position.y = -2.8; armL.add(aLm);
      const armR = new THREE.Group(); armR.position.set(4.6, 13.8, 0);
      const aRm = new THREE.Mesh(this.geoLimb, mSecondary); aRm.position.y = -2.8; armR.add(aRm);
      const wpn = this.buildWeapon(rig, spec.weaponKind, spec);
      if (wpn) { wpn.position.set(0, -5.0, 1.0); armR.add(wpn); rig.weapon = wpn; }
      fallbackBody.add(armL, armR);
      rig.leftArm = armL; rig.rightArm = armR;
    } else {
      const isHeavy = spec.family === 'brute' || spec.family === 'boss' || spec.family === 'ultra';
      const ts = isHeavy ? 1.26 : 1.0;

      const waist = new THREE.Mesh(this.geoWaist, mSecondary);
      waist.position.y = 8.4; waist.scale.setScalar(ts);
      const torso = new THREE.Mesh(this.geoTorso, mPrimary);
      torso.position.y = 8.2; torso.scale.set(ts * 1.12, ts * 1.15, ts * 1.05);
      const chestCore = new THREE.Mesh(this.geoGemCore, mAccent);
      chestCore.scale.setScalar(isHeavy ? 0.9 : 0.48);
      chestCore.position.set(0, 13.6, ts * 4.0);
      fallbackBody.add(waist, torso, chestCore);

      if (spec.hasCloak) {
        const cloak = new THREE.Mesh(this.geoCloak, mSecondary);
        cloak.scale.set(ts * 0.95, 0.92, 0.44);
        cloak.position.set(0, 1.8, -ts * 3.0);
        fallbackBody.add(cloak);
      }

      const makeLeg = (side: number) => {
        const lg = new THREE.Group();
        lg.position.set(side * (isHeavy ? 3.0 : 2.1), 7.8, 0);
        const thigh = new THREE.Mesh(this.geoLeg, mSecondary); thigh.position.y = -3.4;
        const boot = new THREE.Mesh(this.geoBoot, mAccent); boot.position.y = -6.5;
        lg.add(thigh, boot); fallbackBody.add(lg);
        return lg;
      };
      rig.leftLeg = makeLeg(-1); rig.rightLeg = makeLeg(1);

      head.position.set(0, isHeavy ? 19.8 : 18.8, 0);
      const skull = new THREE.Mesh(this.geoHead, mSkin); skull.scale.setScalar(isHeavy ? 1.15 : 0.95);
      const helm = new THREE.Mesh(this.geoPauldron, mSecondary);
      helm.scale.set(isHeavy ? 1.5 : 1.25, 1.1, isHeavy ? 1.5 : 1.25); helm.position.set(0, 2.2, -0.2);
      const eL = new THREE.Mesh(this.geoEye, mEye); eL.position.set(-1.1, 0.2, isHeavy ? 3.0 : 2.5);
      const eR = new THREE.Mesh(this.geoEye, mEye); eR.position.set(1.1, 0.2, isHeavy ? 3.0 : 2.5);
      head.add(skull, helm, eL, eR);
      fallbackBody.add(head);

      const makeArm = (side: number, withWeapon: boolean) => {
        const ag = new THREE.Group();
        ag.position.set(side * (isHeavy ? 6.4 : 5.0), isHeavy ? 16.0 : 15.2, 0);
        const pauldron = new THREE.Mesh(this.geoPauldron, mAccent);
        pauldron.scale.setScalar(isHeavy ? 1.12 : 0.74); pauldron.position.y = 0.8;
        const limb = new THREE.Mesh(this.geoLimb, mPrimary); limb.position.y = -3.0;
        const hand = new THREE.Mesh(this.geoEye, mSkin); hand.scale.setScalar(1.3); hand.position.y = -5.8;
        ag.add(pauldron, limb, hand);
        if (withWeapon) {
          const wpn = this.buildWeapon(rig, spec.weaponKind, spec);
          if (wpn) { wpn.position.set(0, -5.6, 0.8); ag.add(wpn); rig.weapon = wpn; }
        }
        fallbackBody.add(ag);
        return ag;
      };
      rig.leftArm = makeArm(-1, false);
      rig.rightArm = makeArm(1, true);

      if (spec.hasTail) {
        const tail = new THREE.Group();
        tail.position.set(0, 7.6, -ts * 2.6);
        const t = new THREE.Mesh(this.geoHorn, mSecondary);
        t.rotation.x = -1.9; t.scale.set(1.15, 1.9, 1.15); t.position.set(0, -1.2, -3.6);
        tail.add(t); fallbackBody.add(tail);
        rig.tail = tail;
      }
    }

    this.ensureEnemyGltf(rig);
    this.scene.add(root);
    return rig;
  }

  private acquireRig(key: string, e: Enemy): RigJoints {
    let list = this.pools.get(key);
    if (!list) { list = []; this.pools.set(key, list); }
    for (const r of list) {
      if (!r.inUse) {
        r.inUse = true;
        r.root.visible = true;
        return r;
      }
    }
    const created = this.buildRig(key, this.getSpec(e));
    list.push(created);
    return created;
  }

  private releaseRig(rig: RigJoints) {
    rig.inUse = false;
    rig.root.visible = false;
    rig.root.rotation.set(0, 0, 0);
    rig.tiltGroup.rotation.set(0.5, 0, 0);
    rig.body.visible = true;
    rig.body.position.set(0, 0, 0);
    rig.body.rotation.set(0, 0, 0);
    rig.body.scale.set(1, 1, 1);
    if (rig.disguiseGroup) rig.disguiseGroup.visible = false;
    for (let i = 0; i < rig.materials.length; i++) {
      rig.materials[i].opacity = rig.baseOpacity[i];
      rig.materials[i].emissiveIntensity = rig.baseEmissive[i];
    }
  }

  triggerDeath(e: Enemy) {
    if (!this.isActive()) return;
    const key = this.getVisualKey(e);
    const rig = this.acquireRig(key, e);
    const cached = this.motionCache.get(e.id);
    const yaw = cached?.yaw ?? (e.lookAngle !== undefined ? Math.atan2(Math.cos(e.lookAngle), Math.sin(e.lookAngle)) : e.facing < 0 ? -Math.PI / 2 : Math.PI / 2);
    this.motionCache.delete(e.id);
    this.dying.push({
      rig, x: e.x, y: e.y, yaw, timer: 0, duration: 0.65, scale: rig.spec.scaleMult
    });
  }

  render(
    enemies: Enemy[],
    camX: number,
    camY: number,
    logicalW: number,
    logicalH: number,
    time: number,
    dt: number,
    nightIntensity: number,
    mobileMode: boolean,
    dragons: DragonRenderEntry[] = [],
    dragonStrikes: DragonStrikeEntry[] = [],
    worldCtx?: ThreeWorldContext,
    solar?: SolarLunarState,
    dynamicLights?: DynamicLightSource[],
    budget?: QualityBudget,
    flashIntensity = 1.0,
    redMoonActive = false
  ) {
    if (!this.renderer || !this.enabled) return;

    this.camera.left = 0;
    this.camera.right = logicalW;
    this.camera.top = 0;
    this.camera.bottom = -logicalH;
    this.camera.updateProjectionMatrix();

    // Smooth Solar/Lunar Lighting Pipeline (zero color snapping!)
    const biome = worldCtx?.biomeTheme ?? 'woodland';
    const lava = worldCtx?.riverStyle === 'lava' || biome === 'volcanic';
    const glacial = worldCtx?.riverStyle === 'glacier' || biome === 'glacial';
    const isVoid = biome === 'void' || worldCtx?.saga === 'eternal_void' || worldCtx?.saga === 'void';

    const activeSolar: SolarLunarState = solar ?? {
      lightDirX: 0.45, lightDirY: 0.68, lightDirZ: 0.58,
      shadowAngle: -2.4, shadowLength: 1.15, shadowAlpha: 0.46,
      sunColorHex: 0xffebc2, hemiSkyHex: 0xfff6dc, hemiGroundHex: 0x262e42, rimColorHex: 0x74ccff,
      sunIntensity: 1.75 - nightIntensity * 0.8, hemiIntensity: 1.15 - nightIntensity * 0.35,
      rimIntensity: 1.0 + nightIntensity * 0.35, exposure: 1.16 - nightIntensity * 0.08,
      nightGlowFactor: nightIntensity, shaftColor: 'rgba(255,230,170,0.06)', shaftAlpha: 0.06,
      shaftAngle: 0.9, fogColor: 'rgba(130,155,145,0.04)', fogAlpha: 0.04,
      gradeTint: 'rgba(255,235,190,0.03)', gradeAlpha: 0.03, isMoonPrimary: nightIntensity > 0.5, elevation: 0.65
    };
    const shadowDistLimit = budget?.shadowDistance ?? 380;
    const aoStrength = budget?.aoStrength ?? 1.0;
    this.shadows.begin(logicalW, logicalH, activeSolar, shadowDistLimit, aoStrength, redMoonActive);

    const ultraSmooth = Boolean(budget?.ultraSmooth);
    const wantEnv = ultraSmooth ? null : this.envTex;
    if (this.scene.environment !== wantEnv) this.scene.environment = wantEnv;

    this.sunLight.position.set(
      activeSolar.lightDirX * 320,
      activeSolar.lightDirY * 320,
      Math.max(85, activeSolar.lightDirZ * 320)
    );
    this.sunLight.intensity = activeSolar.sunIntensity;
    this.sunLight.color.setHex(activeSolar.sunColorHex);
    this.hemiLight.intensity = activeSolar.hemiIntensity;
    this.hemiLight.color.setHex(activeSolar.hemiSkyHex);
    this.hemiLight.groundColor.setHex(activeSolar.hemiGroundHex);
    this.rimLight.intensity = ultraSmooth ? 0 : activeSolar.rimIntensity;
    this.rimLight.color.setHex(activeSolar.rimColorHex);
    this.renderer.toneMappingExposure = activeSolar.exposure;

    if (worldCtx && !ultraSmooth) {
      const flicker = Math.sin(time * 9.5) * 0.14 + Math.cos(time * 15.2) * 0.08;
      this.playerTorchLight.position.set(worldCtx.playerX - camX, -(worldCtx.playerY - camY) + 28, 120);
      this.playerTorchLight.color.setHex(lava ? 0xff8c42 : glacial ? 0x93e5ff : isVoid ? 0xd8b4fe : 0xffd082);
      this.playerTorchLight.intensity = 85 * ((isVoid ? 1.35 : 0.75) + activeSolar.nightGlowFactor * 2.05 + flicker);
    } else {
      this.playerTorchLight.intensity = 0;
    }

    // Assign closest/highest-priority visible dynamic world & skill lights to the pooled PointLight bank!
    const maxPool = Math.min(ThreeEnemyRenderer.MAX_DYNAMIC_LIGHTS, budget?.max3DPointLights ?? 2);
    // Keep the shader light count stable within each graphics preset.
    this.dynamicPointLights.forEach((light, i) => light.visible = i < maxPool);
    this.rimLight.visible = this.playerTorchLight.visible = this.bossAccentLight.visible = !ultraSmooth;
    // Reduce ambient reflections at dusk and bring out silhouettes against dark ground.
    this.scene.environmentIntensity = 1 - 0.42 * activeSolar.nightGlowFactor;
    this.rimLight.intensity *= 1 + 0.35 * activeSolar.nightGlowFactor;
    const fxGain = Math.max(0.25, Math.min(1.2, flashIntensity));
    if (dynamicLights && dynamicLights.length > 0 && maxPool > 0) {
      const cxMid = camX + logicalW * 0.5;
      const cyMid = camY + logicalH * 0.5;
      const ranked = dynamicLights
        .filter((l) => l.x >= camX - 180 && l.x <= camX + logicalW + 180 && l.y >= camY - 180 && l.y <= camY + logicalH + 180)
        .sort((a, b) => {
          const sa = (b.priority ?? 0) * 180 - Math.hypot(b.x - cxMid, b.y - cyMid) * 0.5;
          const sb = (a.priority ?? 0) * 180 - Math.hypot(a.x - cxMid, a.y - cyMid) * 0.5;
          return sa - sb;
        });
      for (let i = 0; i < ThreeEnemyRenderer.MAX_DYNAMIC_LIGHTS; i++) {
        const pl = this.dynamicPointLights[i];
        if (i < maxPool && i < ranked.length) {
          const src = ranked[i];
          const flick = src.flickerAmp
            ? 1 + Math.sin(time * (src.flickerSpeed ?? 10) + (src.seed ?? i * 2.3)) * src.flickerAmp
            : 1;
          pl.position.set(src.x - camX, -(src.y - camY) + 18, 92);
          pl.color.setHex(src.hex);
          pl.distance = Math.max(70, src.radius * 2.15);
          // Compensate for world-unit attenuation so spells illuminate nearby meshes.
          pl.intensity = Math.min(260, Math.max(0, src.intensity * 105 * flick * fxGain));
        } else {
          pl.intensity = 0;
        }
      }
    } else {
      for (let i = 0; i < ThreeEnemyRenderer.MAX_DYNAMIC_LIGHTS; i++) {
        this.dynamicPointLights[i].intensity = 0;
      }
    }

    for (const r of this.activeIds.values()) this.releaseRig(r);
    this.activeIds.clear();

    const maxRigs = ultraSmooth ? (mobileMode ? 22 : 36) : mobileMode ? 16 : 36;
    const padX = 76;
    const padY = 96;
    const cxMid = camX + logicalW * 0.5;
    const cyMid = camY + logicalH * 0.5;
    const visEnemies: { e: Enemy; prio: number; d2: number }[] = [];
    for (const e of enemies) {
      if (e.dead || e.dormant) continue;
      if (e.x < camX - padX || e.x > camX + logicalW + padX || e.y < camY - padY || e.y > camY + logicalH + padY) continue;
      const prio = e.isUltraMythical || e.rarity === 'elite_boss' ? 0 : e.rarity === 'miniboss' ? 1 : 2;
      const ddx = e.x - cxMid;
      const ddy = e.y - cyMid;
      visEnemies.push({ e, prio, d2: ddx * ddx + ddy * ddy });
    }
    if (visEnemies.length > maxRigs) {
      visEnemies.sort((a, b) => a.prio - b.prio || a.d2 - b.d2);
      visEnemies.length = maxRigs;
    }

    let count = 0;
    let closestBossDist = Infinity;
    let bossLightPos: { x: number; y: number; col: number } | null = null;

    for (const { e } of visEnemies) {
      const key = this.getVisualKey(e);
      const rig = this.acquireRig(key, e);
      this.ensureEnemyGltf(rig);
      this.activeIds.set(e.id, rig);
      count++;

      const sx = e.x - camX;
      const sy = -(e.y - camY);
      const depthZ = Math.max(-220, Math.min(220, ((e.y - camY) / Math.max(1, logicalH)) * 240 - 120));
      const sc = rig.spec.scaleMult;
      rig.root.position.set(sx, sy, depthZ);
      rig.root.scale.setScalar(sc);
      rig.tiltGroup.rotation.set(0.5, 0, 0);

      this.shadows.add(rig.shadow);

      // Track closest visible Boss / Ultra Boss for dynamic accent lighting
      if (worldCtx && (e.isUltraMythical || e.rarity === 'elite_boss')) {
        const d = Math.hypot(e.x - worldCtx.playerX, e.y - worldCtx.playerY);
        if (d < closestBossDist) {
          closestBossDist = d;
          bossLightPos = { x: sx, y: sy + 32, col: rig.spec.accent };
        }
      }

      // Shapeshifting OP threat disguise state (`skinwalker` stag, `night_crawler` burrowed mound)
      const isDisguised = (e.opThreatKind === 'skinwalker' && !!e.disguised) || (e.opThreatKind === 'night_crawler' && !!e.burrowed);
      if (rig.disguiseGroup) {
        rig.disguiseGroup.visible = isDisguised;
        rig.body.visible = !isDisguised;
      }

      let mc = this.motionCache.get(e.id);
      if (!mc) {
        const initYaw = e.lookAngle !== undefined
          ? Math.atan2(Math.cos(e.lookAngle), Math.sin(e.lookAngle))
          : (e.facing < 0 ? -Math.PI / 2 : Math.PI / 2);
        mc = { x: e.x, y: e.y, yaw: initYaw };
        this.motionCache.set(e.id, mc);
      }
      const ddx = e.x - mc.x;
      const ddy = e.y - mc.y;
      const stepDist = Math.hypot(ddx, ddy);
      let desiredYaw = mc.yaw;
      if (stepDist > 0.06 && stepDist < 90) desiredYaw = Math.atan2(ddx, ddy);
      else if (e.lookAngle !== undefined) desiredYaw = Math.atan2(Math.cos(e.lookAngle), Math.sin(e.lookAngle));
      else if (Math.hypot(e.vx, e.vy) > 4) desiredYaw = Math.atan2(e.vx, e.vy);
      const yawDiff = Math.atan2(Math.sin(desiredYaw - mc.yaw), Math.cos(desiredYaw - mc.yaw));
      mc.yaw += yawDiff * Math.min(1, dt * 13);
      mc.x = e.x; mc.y = e.y;
      rig.body.rotation.y = mc.yaw;
      if (rig.disguiseGroup) rig.disguiseGroup.rotation.y = mc.yaw;

      const actualSpeed = dt > 0.0001 && stepDist < 90 ? Math.min(300, stepDist / dt) : Math.hypot(e.vx, e.vy);
      const moving = actualSpeed > 3.5;
      const stride = moving ? Math.sin(e.animTimer * 2.1) : 0;
      const breath = Math.sin(time * 3.1 + e.id) * 0.04;
      const atk = e.attackAnim ?? 0;
      const spc = e.specialAnim ?? 0;

      rig.body.scale.set(1 - breath * 0.35, 1 + breath, 1 - breath * 0.35);
      // Only add procedural step bounce on non-skinned fallback meshes & floating ghosts/slimes
      rig.body.position.y =
        (!rig.v2Rig && !rig.gltf ? Math.abs(stride) * (rig.spec.family === 'slime' ? 2.4 : 1.0) : 0) +
        (spc > 0 ? Math.sin(spc * Math.PI) * 5.2 : 0) +
        (rig.spec.family === 'ghost' ? Math.sin(time * 3.8 + e.id) * 2.2 : 0);
      rig.body.rotation.x = atk > 0 ? Math.sin(atk * Math.PI) * 0.24 : e.hitFlash > 0 ? -0.22 : 0;

      if (rig.v2Rig && !isDisguised) {
        const nextSkin: V2SkinTier =
          e.rarity === 'miniboss' || e.rarity === 'elite_boss'
            ? 'legendary'
            : e.rarity === 'magic' || e.rarity === 'rare'
            ? 'rare'
            : 'common';
        if (rig.v2Rig.activeSkin !== nextSkin && rig.v2Spec) {
          void this.v2Loader.applySkin(rig.v2Rig, rig.v2Spec, nextSkin);
        }
        const dist = worldCtx ? Math.hypot(e.x - worldCtx.playerX, e.y - worldCtx.playerY) : 0;
        this.v2Loader.setLodLevel(rig.v2Rig, ultraSmooth ? 2 : mobileMode && dist > 180 ? 1 : dist > 380 ? 2 : 0);
        const v2State =
          atk > 0.05 || spc > 0.05
            ? 'attack_1'
            : e.hitFlash > 0
            ? 'hit'
            : !moving
            ? 'idle'
            : actualSpeed < 64
            ? 'walk'
            : 'run';
        const v2Scale =
          v2State === 'walk'
            ? Math.max(0.5, Math.min(1.65, actualSpeed / 44))
            : v2State === 'run'
            ? Math.max(0.85, Math.min(2.4, actualSpeed / 70))
            : 1.0;
        this.v2Loader.updateAnim(rig.v2Rig, v2State, dt, v2Scale);
      } else if (rig.gltf?.mixer && !isDisguised) {
        const st = atk > 0.05 || spc > 0.05 ? 'attack' : moving ? 'move' : 'idle';
        const mScale = st === 'move' ? Math.max(0.55, Math.min(2.4, actualSpeed / 52)) : 1.0;
        this.gltfBank.setAnimState(rig.gltf, st, dt, mScale);
      }
      if (rig.disguiseGltf?.mixer && isDisguised) {
        this.gltfBank.setAnimState(rig.disguiseGltf, moving ? 'move' : 'idle', dt, moving ? Math.max(0.6, Math.min(2.2, actualSpeed / 48)) : 1.0);
      }

      if (!rig.gltf && !rig.v2Rig) {
        rig.head.rotation.y = Math.sin(time * 1.8 + e.id) * 0.18;
        if (rig.leftLeg) rig.leftLeg.rotation.x = stride * 0.65;
        if (rig.rightLeg) rig.rightLeg.rotation.x = -stride * 0.65;
        if (rig.backLeftLeg) rig.backLeftLeg.rotation.x = -stride * 0.6;
        if (rig.backRightLeg) rig.backRightLeg.rotation.x = stride * 0.6;
        if (rig.leftArm) {
          rig.leftArm.rotation.x = spc > 0 ? -2.2 * Math.sin(spc * Math.PI) : -stride * 0.55;
          rig.leftArm.rotation.z = spc > 0 ? -0.6 : 0;
        }
        if (rig.rightArm) {
          rig.rightArm.rotation.x = spc > 0 ? -2.3 * Math.sin(spc * Math.PI) : atk > 0 ? -2.1 * Math.sin(atk * Math.PI) : stride * 0.5;
          rig.rightArm.rotation.z = spc > 0 ? 0.65 : 0;
        }
        if (rig.leftWing && rig.rightWing) {
          const frozenStatue = e.opThreatKind === 'weeping_statue' && !!e.frozenByGaze;
          const wAng = frozenStatue ? -0.35 : Math.sin(time * 5.2 + e.id) * 0.48;
          rig.leftWing.rotation.y = wAng;
          rig.rightWing.rotation.y = -wAng;
        }
        if (rig.tail) rig.tail.rotation.y = Math.sin(time * 4.5 + e.id) * 0.42;
        if (rig.jaw) rig.jaw.rotation.x = -0.35 - Math.abs(Math.sin(time * 4.2)) * 0.45 - atk * 0.4;
      }
      if (rig.aura) {
        rig.aura.rotation.z = time * 1.4;
        const pulse = spc > 0 ? 1.35 + Math.sin(spc * Math.PI) * 0.45 : 0.95 + Math.sin(time * 3.5) * 0.08;
        rig.aura.scale.setScalar((rig.spec.family === 'ultra' ? 1.3 : 0.98) * pulse);
      }

      const cloakOp = e.stealthCloak && !e.ghostAlerted ? 0.14 : 1.0;
      const hitBoost = e.hitFlash > 0 ? 2.2 : 0;
      for (let m = 0; m < rig.materials.length; m++) {
        const mat = rig.materials[m];
        const nextOp = rig.baseOpacity[m] * cloakOp;
        const nextTr = nextOp < 0.99 || rig.baseOpacity[m] < 0.99;
        const nextEm = hitBoost > 0 ? Math.max(rig.baseEmissive[m], hitBoost) : rig.baseEmissive[m];
        if (mat.transparent !== nextTr) mat.transparent = nextTr;
        if (Math.abs(mat.opacity - nextOp) > 0.01) mat.opacity = nextOp;
        if (Math.abs(mat.emissiveIntensity - nextEm) > 0.01) mat.emissiveIntensity = nextEm;
      }
    }

    if (bossLightPos && !ultraSmooth) {
      this.bossAccentLight.position.set(bossLightPos.x, bossLightPos.y, 120);
      this.bossAccentLight.color.setHex(bossLightPos.col);
      this.bossAccentLight.intensity = 220 + Math.sin(time * 6) * 45;
    } else {
      this.bossAccentLight.intensity = 0;
    }

    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i];
      d.timer += dt;
      const p = Math.min(1, d.timer / d.duration);
      const shrink = p > 0.62 ? Math.max(0.01, (1 - (p - 0.62) / 0.38) * 0.85) : 1 - p * 0.24;
      d.rig.root.position.set(d.x - camX, -(d.y - camY) - p * 6, 0);
      d.rig.root.scale.setScalar(d.scale * shrink);
      d.rig.tiltGroup.rotation.set(0.5 + (d.rig.v2Rig ? p * 0.35 : p * 1.45), 0, 0);
      this.shadows.add(d.rig.shadow, true, 1 - p);
      d.rig.body.rotation.y = d.yaw;
      if (d.rig.v2Rig) this.v2Loader.updateAnim(d.rig.v2Rig, 'death', dt);
      for (let m = 0; m < d.rig.materials.length; m++) {
        // Keep opaque materials opaque during death sink/shrink so Three.js never recompiles transparent shaders mid-combat!
        if (d.rig.baseOpacity[m] < 0.99) {
          d.rig.materials[m].opacity = d.rig.baseOpacity[m] * (1 - p);
        }
        if (d.rig.baseEmissive[m] > 0) {
          d.rig.materials[m].emissiveIntensity = d.rig.baseEmissive[m] * (1 - p);
        }
      }
      if (p >= 1) {
        this.releaseRig(d.rig);
        this.dying.splice(i, 1);
      }
    }

    const worldVisCount = worldCtx
      ? this.worldManager.update(
          worldCtx.props, worldCtx.critters, worldCtx.hazards,
          worldCtx.heroes, worldCtx.summons, worldCtx.remotePlayers,
          worldCtx.playerX, worldCtx.playerY, camX, camY, logicalW, logicalH,
          time, dt, mobileMode, worldCtx.epochSec, worldCtx.hiddenPropId,
          activeSolar, this.shadows,
          budget?.terrainAnimations ?? true, budget?.volumetricPropVfx ?? true, ultraSmooth,
          worldCtx.terrain, worldCtx.riverStyle,
          (budget as { waterQuality?: import('./threeWater').WaterQuality } | undefined)?.waterQuality ?? (ultraSmooth ? 'off' : 'high')
        )
      : 0;

    this.shadows.finish();
    this.dragonManager.prepareShaders(this.renderer, this.camera);
    this.prepareWorldShaders();
    const dragonVisCount = this.dragonManager.update(
      dragons, dragonStrikes, camX, camY, logicalW, logicalH, time, dt
    );

    if (count === 0 && this.dying.length === 0 && dragonVisCount === 0 && worldVisCount === 0) {
      if (this.hadVisible) {
        this.renderer.clear();
        this.hadVisible = false;
      }
      return;
    }
    this.hadVisible = true;
    this.renderer.render(this.scene, this.camera);
  }

  syncHeroAimImmediate(
    heroId: string,
    moveAngle: number,
    aimAngle: number,
    aimActive: boolean,
    isMoving: boolean,
    castAnim?: 'attack_1' | 'attack_2' | 'cast' | null
  ) {
    return this.worldManager.syncHeroAimImmediate(heroId, moveAngle, aimAngle, aimActive, isMoving, castAnim);
  }

  getHeroWeaponSocketWorldOffset(heroId: string) {
    return this.worldManager.getHeroWeaponSocketWorldOffset(heroId);
  }

  getHeroAimDebugState(heroId: string): HeroAimDebugState | null {
    return this.worldManager.getHeroAimDebugState(heroId);
  }

  destroy() {
    this.retired = true;
    this.dragonManager.destroy();
    this.worldManager.destroy();
    for (const list of this.pools.values()) {
      for (const r of list) {
        this.scene.remove(r.root);
        if (r.gltf) this.gltfBank.disposeInstance(r.gltf);
        if (r.disguiseGltf) this.gltfBank.disposeInstance(r.disguiseGltf);
        if (r.v2Rig) this.v2Loader.disposeInstance(r.v2Rig);
        else for (const m of r.materials) m.dispose();
      }
    }
    this.pools.clear();
    this.gltfBank.destroy();
    this.v2Loader.destroy();
    this.dying = [];
    this.activeIds.clear();
    this.motionCache.clear();
    disposePbrTextureLibrary(this.pbrLib);
    this.geoSlimeBody.dispose();
    this.geoCloak.dispose();
    this.geoTorso.dispose();
    this.geoWaist.dispose();
    this.geoHead.dispose();
    this.geoLimb.dispose();
    this.geoLeg.dispose();
    this.geoPauldron.dispose();
    this.geoHorn.dispose();
    this.geoBoot.dispose();
    this.geoEye.dispose();
    this.geoGemCore.dispose();
    this.geoHalo.dispose();
    this.geoWingPanel.dispose();
    this.geoBlade.dispose();
    this.shadows.destroy();
    this.scene.environment = null;
    this.envTex?.dispose();
    this.envTex = null;
    this.renderer?.dispose();
    this.renderer = null;
    this.enabled = false;
  }
}
