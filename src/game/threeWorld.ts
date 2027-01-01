import { SceneShadows, ShadowShape, worldShadow } from './threeShadows';
import { Wildlands } from './wildlands';
import { WaterQuality, WaterRenderer } from './threeWater';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SolarLunarState } from './lighting';
import { getBiomeHazardEpochPhase, isGroundLayerHazard } from './worldThreats';
import { ThreeGltfBank, GltfInstance, GltfInstanceOpts } from './threeGltfBank';
import { ThreeV2AssetLoader, V2RigInstance, V2SkinTier, V2UnitSpec, V2_VERTICAL_SLICE_SPECS } from './threeV2Rig';
import {
  PbrTexSet,
  PbrTextureLibrary,
  make3DLightConeShader,
  makeCurvedSpike,
  makeLivingFlameShader,
  makeLoftedBody,
  makePortalSwirlShader,
  makeVolumetricLightShader,
  makeWebbedWing,
  seededRand
} from './threePbrLib';
import { SUMMON_SKILLS } from './summons';
import {
  CharacterClass,
  Critter,
  CritterKind,
  PropType,
  RemotePlayer,
  SummonSkillId,
  WorldHazard,
  WorldProp
} from './types';

export interface HeroRenderEntry {
  id: string;
  x: number;
  y: number;
  angle: number;
  aimAngle?: number;
  aimActive?: boolean;
  castAnim?: 'attack_1' | 'attack_2' | 'cast' | null;
  moving: boolean;
  speed?: number;
  anim: number;
  characterClass: CharacterClass;
  cloakColor: string;
  opacity?: number;
  hitFlash?: boolean;
  recoil?: number;
  castPose?: number; // 0..1 keyframed anticipation/strike wind-up curve
  scaleX?: number;
  scaleY?: number;
  outlineColor?: string | null;
  pvpProtected?: boolean;
  hasShield?: boolean;
  shieldColor?: number;
  hasInvuln?: boolean;
  hasWard?: boolean;
  wardColor?: number;
  skinTier?: V2SkinTier;
}

export interface HeroAimDebugState {
  lowerYaw: number;
  aimYaw: number;
  torsoTwist: number;
  effectiveWeaponYaw: number;
  isBackpedal: boolean;
  weaponDx: number;
  weaponDy: number;
  hasSocket: boolean;
}

export interface SummonRenderEntry {
  id: string;
  skillId: SummonSkillId;
  x: number;
  y: number;
  facing: number;
  anim: number;
  hitFlash?: boolean;
  opacity?: number;
}

interface PooledObj {
  key: string;
  root: THREE.Group;
  tilt: THREE.Group;
  fallbackGroup?: THREE.Group;
  gltf?: GltfInstance | null;
  gltfAlt?: GltfInstance | null; // e.g., open chest model
  gltfSpec?: { path: string; opts: GltfInstanceOpts };
  gltfAltSpec?: { path: string; opts: GltfInstanceOpts };
  v2Rig?: V2RigInstance | null;
  v2Spec?: V2UnitSpec;
  gltfParent?: THREE.Group;
  animA?: THREE.Object3D;
  animB?: THREE.Object3D;
  animC?: THREE.Object3D;
  legs?: THREE.Object3D[];
  wings?: THREE.Object3D[];
  tail?: THREE.Object3D;
  ring?: THREE.Mesh;
  ringMat?: THREE.MeshBasicMaterial;
  extraRing?: THREE.Mesh;
  extraRingMat?: THREE.MeshBasicMaterial;
  beamGroup?: THREE.Group;
  beamEntries?: { outer: THREE.Mesh; core: THREE.Mesh; orb: THREE.Mesh }[];
  cloakMat?: THREE.MeshStandardMaterial;
  mats?: THREE.MeshStandardMaterial[];
  baseOp?: number[];
  baseEm?: number[];
  shadow?: ShadowShape;
  nightEmissiveMats?: { mat: THREE.MeshStandardMaterial; baseDay: number; baseNight: number; flickerSpeed: number; seed: number }[];
  nightFlames?: THREE.Object3D[];
  vfxLightMat?: THREE.ShaderMaterial;
  vfxConeMat?: THREE.ShaderMaterial;
  vfxLightBase?: number;
  vfxLightNight?: number;
  vfxLightMesh?: THREE.Mesh;
  vfxConeMesh?: THREE.Mesh;
  inUse: boolean;
}

const TILT_X = 0.5;
const COS_TILT = Math.cos(TILT_X);
const UNIT_Z = new THREE.Vector3(0, 0, 1);

function makePbrMat(
  set: PbrTexSet,
  opts?: {
    color?: number;
    roughness?: number;
    metalness?: number;
    bumpScale?: number;
    emissive?: number;
    emissiveIntensity?: number;
    clearcoat?: number;
    side?: THREE.Side;
    transparent?: boolean;
    opacity?: number;
  }
): THREE.MeshStandardMaterial {
  if (opts?.clearcoat && opts.clearcoat > 0) {
    return new THREE.MeshPhysicalMaterial({
      color: opts.color ?? 0xffffff,
      map: set.map,
      bumpMap: set.bumpMap,
      bumpScale: opts.bumpScale ?? 0.65,
      roughnessMap: set.roughnessMap,
      roughness: opts.roughness ?? 0.55,
      metalness: opts.metalness ?? 0.12,
      clearcoat: opts.clearcoat,
      clearcoatRoughness: 0.22,
      emissive: opts.emissive ?? 0x000000,
      emissiveMap: opts.emissive ? set.emissiveMap ?? null : null,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      side: opts.side ?? THREE.FrontSide,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1
    });
  }
  return new THREE.MeshStandardMaterial({
    color: opts?.color ?? 0xffffff,
    map: set.map,
    bumpMap: set.bumpMap,
    bumpScale: opts?.bumpScale ?? 0.65,
    roughnessMap: set.roughnessMap,
    roughness: opts?.roughness ?? 0.72,
    metalness: opts?.metalness ?? 0.08,
    emissive: opts?.emissive ?? 0x000000,
    emissiveMap: opts?.emissive ? set.emissiveMap ?? null : null,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    side: opts?.side ?? THREE.FrontSide,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1
  });
}

function makeDisplacedRockGeo(seed: number, rx: number, ry: number, rz: number): THREE.BufferGeometry {
  const rng = seededRand(seed);
  const g = new THREE.DodecahedronGeometry(1, 1);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.78 + rng() * 0.36;
    pos.setXYZ(i, x * rx * n, Math.max(-ry * 0.25, y * ry * n), z * rz * n);
  }
  g.computeVertexNormals();
  return g;
}

const SHARED_TREE_WIND = {
  uWindTime: { value: 0 },
  uCamOffset: { value: new THREE.Vector2(0, 0) }
};

function getPropGltfSpec(type: PropType, variant: number): { path: string; opts: GltfInstanceOpts; variantCount: number } | null {
  const treeBaseOpts = { alphaTest: 0.42, windUniforms: SHARED_TREE_WIND };
  switch (type) {
    case 'conifer': {
      const files = ['v2/trees/conifer_v0.glb', 'v2/trees/conifer_v1.glb', 'v2/trees/conifer_v2.glb'];
      const v = Math.abs(variant) % files.length;
      return { path: files[v], opts: { ...treeBaseOpts, targetHeight: 49 + v * 3, yawOffset: v * 1.1 }, variantCount: files.length };
    }
    case 'oak': {
      const files = ['v2/trees/oak_v0.glb', 'v2/trees/oak_v1.glb', 'v2/trees/oak_v2.glb'];
      const v = Math.abs(variant) % files.length;
      return { path: files[v], opts: { ...treeBaseOpts, targetHeight: 46 + v * 2.5, yawOffset: v * 1.6 }, variantCount: files.length };
    }
    case 'frost_pine': {
      const files = ['v2/trees/frost_pine_v0.glb', 'v2/trees/frost_pine_v1.glb'];
      const v = Math.abs(variant) % files.length;
      return { path: files[v], opts: { ...treeBaseOpts, targetHeight: 49 + v * 2, yawOffset: v * 1.3 }, variantCount: files.length };
    }
    case 'charred_pine': {
      const files = ['v2/trees/charred_pine_v0.glb', 'v2/trees/charred_pine_v1.glb'];
      const v = Math.abs(variant) % files.length;
      return { path: files[v], opts: { ...treeBaseOpts, targetHeight: 47 + v * 2, yawOffset: v * 1.5 }, variantCount: files.length };
    }
    case 'dead_tree': {
      const files = ['v2/trees/dead_tree_v0.glb', 'v2/trees/dead_tree_v1.glb'];
      const v = Math.abs(variant) % files.length;
      return { path: files[v], opts: { ...treeBaseOpts, targetHeight: 44 + v * 2, yawOffset: v * 1.9 }, variantCount: files.length };
    }
    case 'rock': {
      const files = ['nature/rock_1.glb', 'nature/rock_2.glb', 'nature/rock_moss.glb', 'nature/rock_snow.glb'];
      const v = Math.abs(variant) % files.length;
      return { path: files[v], opts: { targetHeight: v === 1 ? 15 : 12.5, yawOffset: v * 1.4 }, variantCount: files.length };
    }
    case 'stump':
      return { path: 'nature/stump.glb', opts: { targetHeight: 8.5, yawOffset: (variant % 4) * 1.2 }, variantCount: 2 };
    case 'fallen_log':
      return { path: 'nature/log_moss.glb', opts: { targetHeight: 8.0, yawOffset: 0.4 + (variant % 2) * 1.1 }, variantCount: 2 };
    case 'bush': {
      const files = ['nature/bush_1.glb', 'nature/bush_berries.glb'];
      const v = Math.abs(variant) % files.length;
      return { path: files[v], opts: { targetHeight: 9.5, yawOffset: v * 1.7 }, variantCount: files.length };
    }
    case 'flowers':
      return { path: 'nature/flowers.glb', opts: { targetHeight: 5.5, yawOffset: (variant % 3) * 1.5 }, variantCount: 2 };
    case 'cattail':
      return { path: 'nature/plant_reed.glb', opts: { targetHeight: 13.5, yawOffset: (variant % 2) * 1.4 }, variantCount: 2 };
    case 'gravestone': {
      const files = ['props/coffin.glb', 'props/grave_altar.glb'];
      const v = Math.abs(variant) % files.length;
      return { path: files[v], opts: { targetHeight: v === 0 ? 12.0 : 15.0, yawOffset: v === 0 ? 0.3 : 0 }, variantCount: files.length };
    }
    case 'bone_pile': {
      const files = ['props/bones.glb', 'props/skull.glb'];
      const v = Math.abs(variant) % files.length;
      return { path: files[v], opts: { targetHeight: v === 0 ? 6.5 : 8.0, yawOffset: (variant % 3) * 0.9 }, variantCount: files.length };
    }
    case 'crystal_spire': {
      const files = ['props/crystal_1.glb', 'props/crystal_2.glb'];
      const v = Math.abs(variant) % files.length;
      return {
        path: files[v],
        opts: { targetHeight: 24, emissive: 0x0ea5e9, emissiveIntensity: 0.55, roughness: 0.18, metalness: 0.25 },
        variantCount: files.length
      };
    }
    case 'void_monolith':
      return {
        path: 'props/stone_altar.glb',
        opts: { targetHeight: 20, tint: 0x3b0764, tintStrength: 0.45, emissive: 0x7e22ce, emissiveIntensity: 0.35 },
        variantCount: 1
      };
    case 'brazier':
      return { path: 'props/bonfire.glb', opts: { targetHeight: 13.5 }, variantCount: 1 };
    case 'lantern_post':
      return {
        path: 'props/candelabrum.glb',
        opts: { targetHeight: 22, emissive: 0x451a03, emissiveIntensity: 0.15 },
        variantCount: 1
      };
    case 'shrine_regen':
    case 'shrine_haste':
    case 'shrine_invis':
    case 'shrine_fortune':
      return { path: 'props/pedestal.glb', opts: { targetHeight: 11.5, tint: 0x475569, tintStrength: 0.35 }, variantCount: 1 };
    case 'chest':
      return { path: 'props/chest_closed.glb', opts: { targetHeight: 13.5 }, variantCount: 1 };
    default:
      return null;
  }
}

function getCritterGltfSpec(kind: CritterKind, variant: number): { path: string; opts: GltfInstanceOpts } {
  switch (kind) {
    case 'cat':
      return {
        path: 'critters/cat_tabby.glb',
        opts: {
          targetHeight: 12.5,
          tint: variant % 2 === 1 ? 0x1e293b : undefined,
          tintStrength: 0.65
        }
      };
    case 'cow':
      return { path: 'critters/cow.glb', opts: { targetHeight: 18.0 } };
    case 'rabbit':
      return { path: 'critters/sheep_critter.glb', opts: { targetHeight: 10.5 } };
    case 'raven':
      return {
        path: 'critters/bird.glb',
        opts: { targetHeight: 9.0, tint: 0x0f172a, tintStrength: 0.85, roughness: 0.35 }
      };
    case 'chicken':
    default:
      return {
        path: 'critters/bird.glb',
        opts: { targetHeight: 8.2, tint: 0xf8fafc, tintStrength: 0.82 }
      };
  }
}

function getSummonGltfSpec(skillId: SummonSkillId): { path: string; opts: GltfInstanceOpts } {
  const def = SUMMON_SKILLS[skillId];
  const col = new THREE.Color(def.color).getHex();
  const base: GltfInstanceOpts = { targetHeight: 17.5, cloneMaterials: true };
  switch (skillId) {
    case 'necrosouls': return { path: 'enemies/vampire.glb', opts: { ...base, targetHeight: 18.5, tint: 0x991b1b, tintStrength: 0.35 } };
    case 'solar_seraphim': return { path: 'heroes/golden_armor.glb', opts: { ...base, targetHeight: 19.5, emissive: 0xf59e0b, emissiveIntensity: 0.3 } };
    case 'ironforge_automata': return { path: 'enemies/sentinel_robot.glb', opts: { ...base, targetHeight: 20.5, tint: 0x38bdf8, tintStrength: 0.28 } };
    case 'sylvan_dryads': return { path: 'enemies/tiki_treant.glb', opts: { ...base, targetHeight: 17.5, tint: 0x22c55e, tintStrength: 0.4 } };
    case 'frostbound_valkyries': return { path: 'heroes/knight_hero.glb', opts: { ...base, targetHeight: 18.5, tint: 0x38bdf8, tintStrength: 0.42 } };
    case 'pyre_drakelings': return { path: 'bosses/orange_dragon_boss.glb', opts: { ...base, targetHeight: 15.5, emissive: 0xea580c, emissiveIntensity: 0.35 } };
    case 'void_stalkers': return { path: 'enemies/shadow_imp.glb', opts: { ...base, targetHeight: 16.5, emissive: 0x7e22ce, emissiveIntensity: 0.32 } };
    case 'storm_djinn': return { path: 'enemies/blue_imp.glb', opts: { ...base, targetHeight: 16.5, emissive: 0x06b6d4, emissiveIntensity: 0.35 } };
    case 'blood_knights': return { path: 'heroes/knight_hero.glb', opts: { ...base, targetHeight: 19.5, tint: 0xdc2626, tintStrength: 0.48 } };
    case 'shadow_reapers': return { path: 'enemies/gravedigger_reaper.glb', opts: { ...base, targetHeight: 19.5, tint: 0x4c1d95, tintStrength: 0.5, emissive: 0x6b21a8, emissiveIntensity: 0.28 } };
    case 'crystal_golems': return { path: 'enemies/yeti_golem.glb', opts: { ...base, targetHeight: 21.5, tint: 0x22d3ee, tintStrength: 0.52, emissive: 0x0891b2, emissiveIntensity: 0.25 } };
    case 'plague_alchemists': return { path: 'enemies/graveyard_keeper.glb', opts: { ...base, targetHeight: 18.0, tint: 0x84cc16, tintStrength: 0.38 } };
    case 'bone_archers': return { path: 'enemies/skeleton_mage.glb', opts: { ...base, targetHeight: 17.5, tint: 0x5eead4, tintStrength: 0.25 } };
    case 'astral_phoenix': return { path: 'enemies/cave_bat.glb', opts: { ...base, targetHeight: 15.0, tint: 0xf43f5e, tintStrength: 0.55, emissive: 0xf59e0b, emissiveIntensity: 0.42 } };
    case 'runic_sentinels': return { path: 'props/crystal_1.glb', opts: { ...base, targetHeight: 18.0, tint: 0x3b82f6, tintStrength: 0.5, emissive: 0x60a5fa, emissiveIntensity: 0.55 } };
    case 'abyss_hounds': return { path: 'enemies/wolf_animated.glb', opts: { ...base, targetHeight: 14.5, tint: 0x4f46e5, tintStrength: 0.55, emissive: 0x4338ca, emissiveIntensity: 0.25 } };
    case 'verdant_treants': return { path: 'enemies/tiki_treant.glb', opts: { ...base, targetHeight: 21.5, tint: 0x16a34a, tintStrength: 0.48 } };
    case 'thunder_titans': return { path: 'bosses/orc_warlord.glb', opts: { ...base, targetHeight: 23.0, tint: 0x0ea5e9, tintStrength: 0.4, emissive: 0x38bdf8, emissiveIntensity: 0.3 } };
    default: return { path: 'enemies/shadow_imp.glb', opts: { ...base, tint: col, tintStrength: 0.4 } };
  }
}

function makeCrossedFlameGeo(w: number, h: number, segY: number): THREE.BufferGeometry {
  const a = new THREE.PlaneGeometry(w, h, 2, segY);
  const b = new THREE.PlaneGeometry(w, h, 2, segY);
  b.rotateY(Math.PI / 2);
  const merged = mergeGeometries([a, b], false);
  a.dispose();
  b.dispose();
  return merged ?? new THREE.PlaneGeometry(w, h, 2, segY);
}

/** Merges static sibling meshes inside a prop fallback Group by shared material to cut draw calls with zero visual change. */
function compactStaticGroup(group: THREE.Group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert();
  const byMat = new Map<THREE.Material, THREE.Mesh[]>();
  for (const child of [...group.children]) {
    const m = child as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material) || m.children.length > 0) continue;
    let arr = byMat.get(m.material);
    if (!arr) byMat.set(m.material, (arr = []));
    arr.push(m);
  }
  for (const [mat, list] of byMat) {
    if (list.length < 2) continue;
    const hasUv = list.every((m) => Boolean(m.geometry.getAttribute('uv')));
    const geos: THREE.BufferGeometry[] = [];
    for (const m of list) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
      for (const k of Object.keys(g.attributes)) {
        if (k !== 'position' && k !== 'normal' && !(hasUv && k === 'uv')) g.deleteAttribute(k);
      }
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    for (const m of list) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    group.add(new THREE.Mesh(merged, mat));
  }
}

export class ThreeWorldManager {
  private scene: THREE.Scene;
  private lib: PbrTextureLibrary;
  private gltfBank: ThreeGltfBank;
  private v2Loader?: ThreeV2AssetLoader;
  private propPools = new Map<string, PooledObj[]>();
  private critterPools = new Map<string, PooledObj[]>();
  private hazardPools = new Map<string, PooledObj[]>();
  private heroPools = new Map<string, PooledObj[]>();
  private summonPools = new Map<string, PooledObj[]>();

  private activeProps = new Map<number, PooledObj>();
  private activeCritters = new Map<number, PooledObj>();
  private activeHazards = new Map<number, PooledObj>();
  private activeHeroes = new Map<string, PooledObj>();
  private activeSummons = new Map<string, PooledObj>();
  private heroYawCache = new Map<string, {
    x: number;
    y: number;
    yaw: number;
    torsoTwist: number;
    aimYaw: number;
    isBackpedal: boolean;
    weaponDx: number;
    weaponDy: number;
    hasSocket: boolean;
  }>();
  private critterYawCache = new Map<number, number>();
  private tmpSocketVec = new THREE.Vector3();

  // Shared materials & geometries
  private flameShader: THREE.ShaderMaterial;
  private portalMapShader: THREE.ShaderMaterial;
  private portalVoidShader: THREE.ShaderMaterial;
  private portalExitShader: THREE.ShaderMaterial;
  private portalWayShader: THREE.ShaderMaterial;
  private sharedMats: THREE.Material[] = [];
  private matBarkOak: THREE.MeshStandardMaterial;
  private matBarkConifer: THREE.MeshStandardMaterial;
  private matBarkCharred: THREE.MeshStandardMaterial;
  private matBarkFrost: THREE.MeshStandardMaterial;
  private matBarkDead: THREE.MeshStandardMaterial;
  private matFolConifer: THREE.MeshStandardMaterial;
  private matFolOak: THREE.MeshStandardMaterial;
  private matFolFrost: THREE.MeshStandardMaterial;
  private matFolCharred: THREE.MeshStandardMaterial;
  private matRock: THREE.MeshStandardMaterial;
  private matObsidian: THREE.MeshStandardMaterial;
  private matCrystal: THREE.MeshStandardMaterial;
  private matGrave: THREE.MeshStandardMaterial;
  private matGold: THREE.MeshStandardMaterial;
  private matIron: THREE.MeshStandardMaterial;
  private matBone: THREE.MeshStandardMaterial;
  private matVoidRune: THREE.MeshStandardMaterial;
  private matBeamTrackOuter: THREE.MeshBasicMaterial;
  private matBeamTrackCore: THREE.MeshBasicMaterial;
  private matBeamFireOuter: THREE.MeshBasicMaterial;
  private matBeamFireCore: THREE.MeshBasicMaterial;
  private matBeamImpact: THREE.MeshBasicMaterial;
  private geoTrunk: THREE.BufferGeometry;
  private geoOakTrunk: THREE.BufferGeometry;
  private geoDeadTrunk: THREE.BufferGeometry;
  private geoRockA: THREE.BufferGeometry;
  private geoRockB: THREE.BufferGeometry;
  private geoBeamUnit: THREE.CylinderGeometry;
  private geoImpactOrb: THREE.SphereGeometry;
  private geoLightPoolUnit: THREE.PlaneGeometry;
  private geoLightConeUnit: THREE.CylinderGeometry;

  private wildlands: Wildlands;
  private waterRenderer: WaterRenderer;
  constructor(scene: THREE.Scene, lib: PbrTextureLibrary, gltfBank: ThreeGltfBank, v2Loader?: ThreeV2AssetLoader) {
    this.scene = scene;
    this.wildlands = new Wildlands(scene,lib.contactAoTex);
    this.waterRenderer = new WaterRenderer(scene);
    this.lib = lib;
    this.gltfBank = gltfBank;
    this.v2Loader = v2Loader;

    this.flameShader = makeLivingFlameShader();
    this.portalMapShader = makePortalSwirlShader(0x0284c7, 0x7dd3fc);
    this.portalVoidShader = makePortalSwirlShader(0x7e22ce, 0xf0abfc);
    this.portalExitShader = makePortalSwirlShader(0x0ea5e9, 0xe0f2fe);
    this.portalWayShader = makePortalSwirlShader(0x1d4ed8, 0xfef08a);

    this.matBarkOak = makePbrMat(lib.barkOak, { bumpScale: 0.9, roughness: 0.88 });
    this.matBarkConifer = makePbrMat(lib.barkConifer, { bumpScale: 0.9, roughness: 0.88 });
    this.matBarkCharred = makePbrMat(lib.barkCharred, { bumpScale: 1.0, roughness: 0.85, emissive: 0xff6a00, emissiveIntensity: 0.95 });
    this.matBarkFrost = makePbrMat(lib.barkFrost, { bumpScale: 0.85, roughness: 0.72 });
    this.matBarkDead = makePbrMat(lib.barkDead, { bumpScale: 0.95, roughness: 0.9 });
    this.matFolConifer = makePbrMat(lib.foliageConifer, { bumpScale: 0.75, roughness: 0.8 });
    this.matFolOak = makePbrMat(lib.foliageOak, { bumpScale: 0.75, roughness: 0.78 });
    this.matFolFrost = makePbrMat(lib.foliageFrost, { bumpScale: 0.7, roughness: 0.55, clearcoat: 0.25 });
    this.matFolCharred = makePbrMat(lib.foliageCharred, { bumpScale: 0.8, roughness: 0.82, emissive: 0xff5a00, emissiveIntensity: 0.65 });
    this.matRock = makePbrMat(lib.stoneGranite, { bumpScale: 1.15, roughness: 0.84 });
    this.matObsidian = makePbrMat(lib.stoneObsidian, { bumpScale: 1.25, roughness: 0.34, metalness: 0.4, clearcoat: 0.55, emissive: 0xffffff, emissiveIntensity: 1.15 });
    this.matCrystal = makePbrMat(lib.stoneCrystal, { bumpScale: 0.65, roughness: 0.16, metalness: 0.25, clearcoat: 0.85, emissive: 0x38bdf8, emissiveIntensity: 0.72, transparent: true, opacity: 0.9 });
    this.matGrave = makePbrMat(lib.stoneGrave, { bumpScale: 0.9, roughness: 0.88 });
    this.matGold = makePbrMat(lib.goldChest, { bumpScale: 0.45, roughness: 0.24, metalness: 0.85 });
    this.matIron = makePbrMat(lib.skinArmor, { color: 0x475569, bumpScale: 0.4, roughness: 0.36, metalness: 0.8 });
    this.matBone = makePbrMat(lib.skinBone, { bumpScale: 0.55, roughness: 0.62 });
    this.matVoidRune = makePbrMat(lib.skinVoid, { bumpScale: 0.8, roughness: 0.36, metalness: 0.32, emissive: 0xc084fc, emissiveIntensity: 1.1 });

    // Shared dual-layer Blood-Eye laser beam materials (no per-frame allocation!)
    this.matBeamTrackOuter = new THREE.MeshBasicMaterial({
      color: 0xef4444, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.matBeamTrackCore = new THREE.MeshBasicMaterial({
      color: 0xffd1d6, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.matBeamFireOuter = new THREE.MeshBasicMaterial({
      color: 0xff1f44, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.matBeamFireCore = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.matBeamImpact = new THREE.MeshBasicMaterial({
      color: 0xff4d6d, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false
    });

    this.sharedMats.push(
      this.flameShader, this.portalMapShader, this.portalVoidShader, this.portalExitShader, this.portalWayShader,
      this.matBarkOak, this.matBarkConifer, this.matBarkCharred, this.matBarkFrost, this.matBarkDead,
      this.matFolConifer, this.matFolOak, this.matFolFrost, this.matFolCharred,
      this.matRock, this.matObsidian, this.matCrystal, this.matGrave,
      this.matGold, this.matIron, this.matBone, this.matVoidRune,
      this.matBeamTrackOuter, this.matBeamTrackCore, this.matBeamFireOuter, this.matBeamFireCore, this.matBeamImpact
    );

    this.geoTrunk = makeLoftedBody(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 6, 0), new THREE.Vector3(0.4, 15, 0), new THREE.Vector3(0, 26, 0)],
      [3.8, 2.2, 1.5, 0.75], undefined, 10, 10, 0.0
    );
    this.geoOakTrunk = makeLoftedBody(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.6, 5, 0.4), new THREE.Vector3(0.5, 11, -0.3), new THREE.Vector3(0.2, 17, 0)],
      [4.5, 2.9, 2.2, 1.5], undefined, 10, 10, 0.0
    );
    this.geoDeadTrunk = makeLoftedBody(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-1.2, 7, 0.5), new THREE.Vector3(1.1, 14, -0.5), new THREE.Vector3(0.4, 21, 0.2)],
      [3.6, 2.2, 1.4, 0.6], undefined, 12, 9, 0.0
    );
    this.geoRockA = makeDisplacedRockGeo(701, 7.5, 6.2, 6.8);
    this.geoRockB = makeDisplacedRockGeo(802, 5.8, 4.8, 5.2);
    this.geoBeamUnit = new THREE.CylinderGeometry(1.0, 1.0, 1, 10, 1, true);
    this.geoBeamUnit.rotateX(Math.PI / 2);
    this.geoBeamUnit.translate(0, 0, 0.5);
    this.geoImpactOrb = new THREE.SphereGeometry(3.4, 10, 8);
    this.geoLightPoolUnit = new THREE.PlaneGeometry(1, 1);
    this.geoLightPoolUnit.rotateX(-Math.PI / 2);
    this.geoLightConeUnit = new THREE.CylinderGeometry(0.18, 0.92, 1, 16, 1, true);
    this.geoLightConeUnit.translate(0, 0.5, 0);
  }

  private attach3DVolumetricLight(
    tilt: THREE.Group,
    obj: PooledObj,
    colorHex: number,
    poolRadius: number,
    dayIntensity: number,
    nightIntensity: number,
    coneHeight = 24
  ) {
    const lMat = makeVolumetricLightShader(colorHex);
    const pool = new THREE.Mesh(this.geoLightPoolUnit, lMat);
    pool.position.y = 0.42;
    pool.scale.set(poolRadius * 2.1, 1, poolRadius * 1.85);
    pool.renderOrder = -4;
    tilt.add(pool);

    const cMat = make3DLightConeShader(colorHex);
    const cone = new THREE.Mesh(this.geoLightConeUnit, cMat);
    cone.position.y = 0.6;
    cone.scale.set(poolRadius * 0.48, coneHeight, poolRadius * 0.48);
    cone.renderOrder = 6;
    tilt.add(cone);

    obj.vfxLightMat = lMat;
    obj.vfxConeMat = cMat;
    obj.vfxLightBase = dayIntensity;
    obj.vfxLightNight = nightIntensity;
    obj.vfxLightMesh = pool;
    obj.vfxConeMesh = cone;
  }

  private acquire(poolMap: Map<string, PooledObj[]>, key: string, builder: () => PooledObj): PooledObj {
    let list = poolMap.get(key);
    if (!list) {
      list = [];
      poolMap.set(key, list);
    }
    for (const item of list) {
      if (!item.inUse) {
        item.inUse = true;
        item.root.visible = true;
        return item;
      }
    }
    const created = builder();
    this.scene.add(created.root);
    list.push(created);
    return created;
  }

  private releaseMap(active: Map<unknown, PooledObj>) {
    for (const o of active.values()) {
      o.inUse = false;
      o.root.visible = false;
    }
    active.clear();
  }

  private ensureGltfAttached(o: PooledObj) {
    if (this.v2Loader && !o.v2Rig && o.v2Spec && o.gltfParent) {
      const v2 = this.v2Loader.tryCreateRig(o.v2Spec, 'common');
      if (v2) {
        o.v2Rig = v2;
        o.gltfParent.add(v2.root);
        if (o.fallbackGroup) o.fallbackGroup.visible = false;
        if (o.gltf) o.gltf.root.visible = false;
        o.mats = v2.materials;
        o.baseOp = v2.baseOpacity;
        o.baseEm = v2.baseEmissive;
        return;
      }
    }
    if (o.v2Rig) return;
    if (!o.gltf && o.gltfSpec && o.gltfParent) {
      const inst = this.gltfBank.tryInstantiate(o.gltfSpec.path, o.gltfSpec.opts);
      if (inst) {
        o.gltf = inst;
        o.gltfParent.add(inst.root);
        if (o.fallbackGroup) o.fallbackGroup.visible = false;
        if (inst.materials.length > 0 && o.gltfSpec.opts.cloneMaterials) {
          o.mats = inst.materials;
          o.baseOp = inst.baseOpacity;
          o.baseEm = inst.baseEmissive;
        }
      }
    }
    if (!o.gltfAlt && o.gltfAltSpec && o.gltfParent) {
      const instAlt = this.gltfBank.tryInstantiate(o.gltfAltSpec.path, o.gltfAltSpec.opts);
      if (instAlt) {
        instAlt.root.visible = false;
        o.gltfAlt = instAlt;
        o.gltfParent.add(instAlt.root);
      }
    }
  }

  // ---------- 1. ULTRA-HD 3D PROPS (GLB + clean procedural fallback) ----------

  private buildProp(type: PropType, variant: number, poolKey: string): PooledObj {
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = TILT_X;
    root.add(tilt);
    const modelWrap = new THREE.Group();
    const fb = new THREE.Group();
    modelWrap.add(fb);
    tilt.add(modelWrap);

    const spec = getPropGltfSpec(type, variant);
    const obj: PooledObj = {
      key: poolKey,
      root,
      tilt,
      fallbackGroup: fb,
      gltfParent: modelWrap,
      gltfSpec: spec ? { path: spec.path, opts: spec.opts } : undefined,
      inUse: true
    };

    if (type === 'conifer' || type === 'frost_pine' || type === 'charred_pine') {
      const isFrost = type === 'frost_pine';
      const isChar = type === 'charred_pine';
      const bark = isFrost ? this.matBarkFrost : isChar ? this.matBarkCharred : this.matBarkConifer;
      const fol = isFrost ? this.matFolFrost : isChar ? this.matFolCharred : this.matFolConifer;
      fb.add(new THREE.Mesh(this.geoTrunk, bark));
      const tiers = isChar ? 3 : 4;
      for (let i = 0; i < tiers; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(12.2 - i * 2.2, 13.5 - i * 1.4, 9), fol);
        cone.position.y = 11.5 + i * 6.8;
        cone.rotation.y = i * 0.7 + variant;
        fb.add(cone);
      }
      if (isChar) {
        const fl = new THREE.Mesh(new THREE.PlaneGeometry(5, 8, 2, 4), this.flameShader);
        fl.position.set(1.5, 22, 0);
        modelWrap.add(fl);
      }
      obj.shadow = worldShadow(tilt, 11.5, 7.5, 2.05);
      obj.animA = modelWrap;
    } else if (type === 'oak') {
      fb.add(new THREE.Mesh(this.geoOakTrunk, this.matBarkOak));
      const lobes: [number, number, number, number][] = [
        [0, 21, 0, 9.8], [-6.8, 18.5, 1.5, 6.8], [7.0, 19.2, -1.2, 7.0],
        [-2.2, 24.5, -4.5, 6.4], [3.4, 24.0, 4.2, 6.2]
      ];
      for (const [lx, ly, lz, r] of lobes) {
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), this.matFolOak);
        crown.scale.set(1.08, 0.84, 1.05);
        crown.position.set(lx, ly, lz);
        fb.add(crown);
      }
      obj.shadow = worldShadow(tilt, 13.5, 8.8, 1.95);
      obj.animA = modelWrap;
    } else if (type === 'dead_tree') {
      fb.add(new THREE.Mesh(this.geoDeadTrunk, this.matBarkDead));
      const branchDirs: THREE.Vector3[][] = [
        [new THREE.Vector3(0.4, 13, 0), new THREE.Vector3(-5.5, 18, 2.0), new THREE.Vector3(-9.5, 23, 3.2)],
        [new THREE.Vector3(0.6, 15, 0), new THREE.Vector3(6.2, 20, -1.5), new THREE.Vector3(9.8, 26, -2.8)],
        [new THREE.Vector3(-0.3, 10, 0), new THREE.Vector3(-6.0, 13, -3.2)]
      ];
      for (const pts of branchDirs) {
        fb.add(new THREE.Mesh(makeCurvedSpike(pts, 1.3, 0.25, 6), this.matBarkDead));
      }
      obj.shadow = worldShadow(tilt, 9.5, 6.0, 1.85);
      obj.animA = modelWrap;
    } else if (type === 'rock') {
      const geo = variant % 2 === 0 ? this.geoRockA : this.geoRockB;
      const m = new THREE.Mesh(geo, this.matRock);
      m.position.y = 2.0;
      m.rotation.y = variant * 1.4;
      fb.add(m);
      obj.shadow = worldShadow(tilt, 8.8, 5.5, 0.65);
    } else if (type === 'stump') {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.6, 5.2, 9), this.matBarkOak);
      st.position.y = 2.6;
      fb.add(st);
      obj.shadow = worldShadow(tilt, 5.6, 3.6, 0.45);
    } else if (type === 'fallen_log') {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 15.0, 9), this.matBarkOak);
      log.rotation.z = Math.PI / 2;
      log.position.y = 2.4;
      fb.add(log);
      obj.shadow = worldShadow(tilt, 8.5, 3.4, 0.4);
    } else if (type === 'bush') {
      for (const [bx, by, bz, r] of [[0, 3.5, 0, 4.4], [-3.4, 2.6, 1.2, 3.2], [3.5, 2.5, -1.0, 3.0]]) {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), this.matFolOak);
        b.scale.set(1.1, 0.78, 1.0);
        b.position.set(bx, by, bz);
        fb.add(b);
      }
      obj.shadow = worldShadow(tilt, 6.2, 3.8, 0.55);
    } else if (type === 'flowers') {
      const col = variant % 3 === 0 ? 0xfef08a : variant % 3 === 1 ? 0xf472b6 : 0x7dd3fc;
      const fMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.5 });
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f7d2f, roughness: 0.8 });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + variant;
        const r = 2.0 + (i % 2) * 1.8;
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 3.5, 4), stemMat);
        st.position.set(Math.cos(a) * r, 1.7, Math.sin(a) * r);
        const hd = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), fMat);
        hd.position.set(Math.cos(a) * r, 3.6, Math.sin(a) * r);
        fb.add(st, hd);
      }
    } else if (type === 'cattail') {
      const stalkMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 });
      const headMat = new THREE.MeshStandardMaterial({ color: 0x5c3416, roughness: 0.92 });
      for (let i = -1; i <= 1; i++) {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 11 + (i === 0 ? 3 : 0), 5), stalkMat);
        s.position.set(i * 2.1, 5.5, i * 0.8);
        const hd = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 2.4, 3, 6), headMat);
        hd.position.set(i * 2.1, 9.5 + (i === 0 ? 2 : 0), i * 0.8);
        fb.add(s, hd);
      }
      obj.animA = modelWrap;
    } else if (type === 'gravestone') {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(7.2, 9.5, 2.4), this.matGrave);
      slab.position.y = 4.6;
      fb.add(slab);
      obj.shadow = worldShadow(tilt, 5.6, 3.2, 0.9);
    } else if (type === 'bone_pile') {
      const skull = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), this.matBone);
      skull.position.set(0, 2.2, 0.8);
      fb.add(skull);
      obj.shadow = worldShadow(tilt, 5.8, 3.6, 0.4);
    } else if (type === 'crystal_spire') {
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(4.2, 22, 6), this.matCrystal);
      c1.position.y = 10.5;
      fb.add(c1);
      obj.shadow = worldShadow(tilt, 7.2, 4.5, 1.55);
      this.attach3DVolumetricLight(tilt, obj, 0x38bdf8, 30, 0.34, 0.72, 26);
    } else if (type === 'void_monolith') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.4, 3.0, 6), this.matObsidian);
      base.position.y = 1.5;
      fb.add(base);
      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(4.6, 0), this.matVoidRune);
      spire.scale.set(0.72, 2.2, 0.72);
      spire.position.y = 22.0;
      obj.shadow = worldShadow(tilt, 7.6, 4.8, 1.6);
      this.attach3DVolumetricLight(tilt, obj, 0xc084fc, 34, 0.32, 0.76, 28);
      tilt.add(spire);
      obj.animB = spire;
    } else if (type === 'lantern_post') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 19, 6), this.matIron);
      pole.position.y = 9.5;
      fb.add(pole);
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe49c, emissive: 0xffb347, emissiveIntensity: 0.5, roughness: 0.25 });
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(2.0, 0), bulbMat);
      bulb.position.set(0, 22.2, 0);
      obj.shadow = worldShadow(tilt, 4.5, 2.8, 1.35);
      this.attach3DVolumetricLight(tilt, obj, 0xffb444, 36, 0.22, 0.78, 22);
      tilt.add(bulb);
      obj.animB = bulb;
      obj.nightEmissiveMats = [{ mat: bulbMat, baseDay: 0.38, baseNight: 2.35, flickerSpeed: 9.2, seed: variant * 1.7 + 0.5 }];
    } else if (type === 'brazier') {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 2.6, 5.8, 8), this.matIron);
      bowl.position.y = 4.2;
      fb.add(bowl);
      const fl = new THREE.Mesh(makeCrossedFlameGeo(7.2, 11.5, 5), this.flameShader);
      fl.position.y = 11.8;
      obj.shadow = worldShadow(tilt, 5.8, 3.6, 0.9);
      this.attach3DVolumetricLight(tilt, obj, 0xff7b24, 42, 0.34, 0.85, 24);
      tilt.add(fl);
      obj.nightFlames = [fl];
    } else if (type === 'torch_post') {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.25, 18.5, 7), this.matBarkOak);
      post.position.y = 9.25;
      const bandA = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 1.2, 7), this.matIron);
      bandA.position.y = 14.5;
      const bandB = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 1.2, 7), this.matIron);
      bandB.position.y = 6.0;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 4.2), this.matIron);
      arm.position.set(0, 17.8, 2.0);
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 1.2, 3.2, 7), this.matIron);
      basket.position.set(0, 19.3, 3.4);
      const emberMat = new THREE.MeshStandardMaterial({ color: 0xff5a00, emissive: 0xff6d00, emissiveIntensity: 0.7, roughness: 0.5 });
      const embers = new THREE.Mesh(new THREE.SphereGeometry(1.5, 7, 6), emberMat);
      embers.scale.set(1.1, 0.55, 1.1);
      embers.position.set(0, 20.6, 3.4);
      const fl = new THREE.Mesh(makeCrossedFlameGeo(5.6, 9.6, 4), this.flameShader);
      fl.position.set(0, 24.4, 3.4);
      fb.add(post, bandA, bandB, arm, basket, embers);
      compactStaticGroup(fb);
      obj.shadow = worldShadow(tilt, 4.6, 2.9, 1.35);
      this.attach3DVolumetricLight(tilt, obj, 0xff9436, 38, 0.28, 0.80, 24);
      tilt.add(fl);
      obj.nightFlames = [fl];
      obj.nightEmissiveMats = [{ mat: emberMat, baseDay: 0.55, baseNight: 2.6, flickerSpeed: 12.5, seed: variant * 2.1 }];
    } else if (type === 'campfire') {
      // Ring of 8 displaced hearth stones
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85 + (i % 2) * 0.45, 0), this.matRock);
        st.scale.set(1.15, 0.68, 1.0);
        st.position.set(Math.cos(a) * 6.2, 0.9, Math.sin(a) * 6.2);
        st.rotation.y = a;
        fb.add(st);
      }
      // 3 crossed charred firewood logs
      for (let i = 0; i < 3; i++) {
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 8.8, 7), this.matBarkCharred);
        lg.rotation.z = Math.PI * 0.42;
        lg.rotation.y = (i / 3) * Math.PI;
        lg.position.y = 1.6;
        fb.add(lg);
      }
      const emberMat = new THREE.MeshStandardMaterial({ color: 0x6b1d0a, emissive: 0xff5100, emissiveIntensity: 0.95, roughness: 0.72 });
      const bed = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 1.1, 10), emberMat);
      bed.position.y = 0.65;
      fb.add(bed);
      compactStaticGroup(fb);
      const fl = new THREE.Mesh(makeCrossedFlameGeo(8.8, 13.5, 5), this.flameShader);
      fl.position.y = 7.4;
      obj.shadow = worldShadow(tilt, 7.6, 5.0, 0.72);
      this.attach3DVolumetricLight(tilt, obj, 0xff7b24, 52, 0.36, 0.88, 22);
      tilt.add(fl);
      obj.nightFlames = [fl];
      obj.nightEmissiveMats = [{ mat: emberMat, baseDay: 0.75, baseNight: 2.8, flickerSpeed: 10.4, seed: variant * 3.3 }];
    } else if (type === 'ruin_cottage') {
      // Gothic weathered stone cottage with gabled slate roof, timber beams, chimney & flickering lit windows!
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(24.5, 2.2, 18.5), this.matRock);
      plinth.position.y = 1.1;
      const walls = new THREE.Mesh(new THREE.BoxGeometry(22.4, 14.0, 16.4), this.matGrave);
      walls.position.y = 9.0;
      const beamMat = this.matBarkOak;
      for (const sx of [-11.2, 11.2]) {
        for (const sz of [-8.2, 8.2]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(1.7, 14.6, 1.7), beamMat);
          post.position.set(sx, 9.2, sz);
          fb.add(post);
        }
      }
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, bumpMap: this.lib.stoneGrave.bumpMap, bumpScale: 0.7, roughness: 0.78, metalness: 0.12 });
      const roofL = new THREE.Mesh(new THREE.BoxGeometry(25.6, 1.6, 11.8), roofMat);
      roofL.position.set(0, 18.4, 4.4);
      roofL.rotation.x = 0.56;
      const roofR = new THREE.Mesh(new THREE.BoxGeometry(25.6, 1.6, 11.8), roofMat);
      roofR.position.set(0, 18.4, -4.4);
      roofR.rotation.x = -0.56;
      const ridge = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 25.8, 6), beamMat);
      ridge.rotation.z = Math.PI / 2;
      ridge.position.y = 21.8;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(4.2, 11.0, 4.2), this.matRock);
      chimney.position.set(7.4, 21.8, -3.2);
      const door = new THREE.Mesh(new THREE.BoxGeometry(4.8, 8.4, 0.9), beamMat);
      door.position.set(0, 6.2, 8.15);
      // Warm glowing amber window panes with iron mullions (kindling smoothly at night!)
      const winMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1a, emissive: 0xffb347, emissiveIntensity: 0.08, roughness: 0.22, metalness: 0.15 });
      const wL = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.8, 0.7), winMat);
      wL.position.set(-6.4, 10.6, 8.2);
      const wR = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.8, 0.7), winMat);
      wR.position.set(6.4, 10.6, 8.2);
      const wSide = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.6, 3.6), winMat);
      wSide.position.set(11.2, 10.6, 0);
      const mulL1 = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.38, 0.9), this.matIron);
      mulL1.position.set(-6.4, 10.6, 8.22);
      const mulL2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.9, 0.9), this.matIron);
      mulL2.position.set(-6.4, 10.6, 8.22);
      const mulR1 = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.38, 0.9), this.matIron);
      mulR1.position.set(6.4, 10.6, 8.22);
      const mulR2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.9, 0.9), this.matIron);
      mulR2.position.set(6.4, 10.6, 8.22);
      fb.add(plinth, walls, roofL, roofR, ridge, chimney, door, wL, wR, wSide, mulL1, mulL2, mulR1, mulR2);
      compactStaticGroup(fb);
      obj.shadow = worldShadow(tilt, 16.0, 10.5, 1.85);
      this.attach3DVolumetricLight(tilt, obj, 0xffbe55, 48, 0.08, 0.72, 20);
      obj.nightEmissiveMats = [{ mat: winMat, baseDay: 0.06, baseNight: 2.0, flickerSpeed: 4.8, seed: variant * 2.7 + 1.1 }];
    } else if (type === 'glowing_plant') {
      const pCol = variant % 3 === 0 ? 0x5ef2b6 : variant % 3 === 1 ? 0x67e8f9 : 0xe879f9;
      const capMat = new THREE.MeshStandardMaterial({ color: pCol, emissive: pCol, emissiveIntensity: 0.32, roughness: 0.3, transparent: true, opacity: 0.94 });
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
      const offsets: [number, number, number][] = [
        [0, 0, 1.0], [-3.2, 1.6, 0.72], [3.0, -1.2, 0.8], [1.4, 2.8, 0.62]
      ];
      for (const [ox, oz, sc] of offsets) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * sc, 0.68 * sc, 4.8 * sc, 6), stemMat);
        stem.position.set(ox, 2.4 * sc, oz);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(2.3 * sc, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), capMat);
        cap.position.set(ox, 4.6 * sc, oz);
        fb.add(stem, cap);
      }
      compactStaticGroup(fb);
      obj.shadow = worldShadow(tilt, 5.2, 3.2, 0.42);
      this.attach3DVolumetricLight(tilt, obj, pCol, 28, 0.14, 0.68, 12);
      obj.nightEmissiveMats = [{ mat: capMat, baseDay: 0.22, baseNight: 1.95, flickerSpeed: 2.6, seed: variant * 1.9 }];
    } else if (type.startsWith('shrine_')) {
      const col = type === 'shrine_regen' ? 0x4ade80 : type === 'shrine_haste' ? 0x38bdf8 : type === 'shrine_invis' ? 0xc084fc : 0xfacc15;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.8, 4.5, 6), this.matRock);
      base.position.y = 2.2;
      fb.add(base);
      const matCore = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.5, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.95 });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(4.0, 0), matCore);
      core.scale.set(0.85, 1.45, 0.85);
      core.position.y = 15.2;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.65, 6, 18), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72 }));
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 13.8;
      obj.shadow = worldShadow(tilt, 7.6, 4.8, 1.3);
      this.attach3DVolumetricLight(tilt, obj, col, 38, 0.34, 0.78, 30);
      tilt.add(core, halo);
      obj.animB = core;
      obj.animC = halo;
      obj.mats = [matCore];
    } else if (type === 'chest') {
      // FIXED procedural fallback chest: solid domed lid + iron/gold bands + front lock clasp (no gap!)
      const body = new THREE.Mesh(new THREE.BoxGeometry(11.4, 6.2, 7.8), this.matBarkOak);
      body.position.y = 3.1;
      const trimBot = new THREE.Mesh(new THREE.BoxGeometry(11.9, 1.0, 8.3), this.matGold);
      trimBot.position.y = 0.6;
      const trimMid = new THREE.Mesh(new THREE.BoxGeometry(12.0, 1.0, 8.4), this.matGold);
      trimMid.position.y = 6.0;
      const lid = new THREE.Group();
      lid.position.set(0, 6.2, -3.9);
      const lidBox = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.0, 7.8), this.matBarkOak);
      lidBox.position.set(0, 1.5, 3.9);
      const lidCap = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 11.4, 12, 1, false, 0, Math.PI), this.matBarkOak);
      lidCap.rotation.z = Math.PI / 2;
      lidCap.rotation.x = -Math.PI / 2;
      lidCap.scale.set(1, 1, 0.52);
      lidCap.position.set(0, 2.8, 3.9);
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.4, 0.9), this.matGold);
      clasp.position.set(0, 0.2, 8.0);
      lid.add(lidBox, lidCap, clasp);
      fb.add(body, trimBot, trimMid, lid);
      obj.animA = lid;
      obj.gltfAltSpec = { path: 'props/chest_open.glb', opts: { targetHeight: 13.5 } };
      obj.shadow = worldShadow(tilt, 7.6, 4.8, 0.72);
    } else if (type === 'waypoint' || type === 'map_portal' || type === 'void_breach_portal' || type === 'void_exit_portal') {
      const isVoid = type === 'void_breach_portal';
      const isExit = type === 'void_exit_portal';
      const isWay = type === 'waypoint';
      const shader = isVoid ? this.portalVoidShader : isExit ? this.portalExitShader : isWay ? this.portalWayShader : this.portalMapShader;
      if (isWay) {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 13.0, 1.8, 12), this.matIron);
        pad.position.y = 0.9;
        const disc = new THREE.Mesh(new THREE.CircleGeometry(9.6, 20), shader);
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = 2.0;
        tilt.add(pad, disc);
      } else {
        const ringMat = isVoid ? this.matVoidRune : this.matIron;
        const frame = new THREE.Mesh(new THREE.TorusGeometry(12.5, 2.2, 8, 22), ringMat);
        frame.position.y = 14.2;
        const disc = new THREE.Mesh(new THREE.CircleGeometry(11.6, 22), shader);
        disc.position.y = 14.2;
        const base = new THREE.Mesh(new THREE.BoxGeometry(18, 2.6, 6), this.matRock);
        base.position.y = 1.3;
        obj.shadow = worldShadow(tilt, 12, 6, 1.65);
        this.attach3DVolumetricLight(tilt, obj, isVoid ? 0xc084fc : isExit ? 0x38bdf8 : 0x5fd4ff, 56, 0.42, 0.85, 34);
        tilt.add(base, frame, disc);
        obj.animB = frame;
      }
    }

    this.ensureGltfAttached(obj);
    return obj;
  }

  // ---------- 2. ULTRA-HD 3D STANDING HAZARDS (FIXED BLOOD-EYE BEAM!) ----------

  private buildHazard(kind: WorldHazard['kind']): PooledObj {
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = TILT_X;
    root.add(tilt);
    const obj: PooledObj = { key: kind, root, tilt, inUse: true };

    if (kind === 'blood_totem') {
      // Sculpted obsidian obelisk pedestal + horned cradle + glowing tracking eyeball
      const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 7.2, 4.2, 6), this.matObsidian);
      base.position.y = 2.1;
      const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 5.6, 24, 6), this.matObsidian);
      obelisk.position.y = 14;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(5.8, 1.15, 6, 12), this.matIron);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 22.8;
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(
          makeCurvedSpike([new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 2.5, 4.5, 0), new THREE.Vector3(s * 1.4, 9.5, 0.5)], 1.25, 0.25, 6),
          this.matObsidian
        );
        horn.position.set(s * 4.5, 22.5, 0);
        tilt.add(horn);
      }

      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(0, 27, 0);
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(5.6, 14, 12), new THREE.MeshBasicMaterial({ color: 0xfef2f2 }));
      const iris = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 10), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      iris.position.z = 3.6;
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(1.75, 10, 8), new THREE.MeshBasicMaterial({ color: 0x1a0307 }));
      pupil.position.z = 5.0;
      eyeGroup.add(sclera, iris, pupil);

      // CRITICAL BUG FIX: Parent beamGroup directly on `root` (NOT `tilt`!) so orthographic XY maps 1:1 to world!
      const beams = new THREE.Group();
      root.add(beams);

      obj.shadow = worldShadow(tilt, 9.5, 5.8, 1.45);
      tilt.add(base, obelisk, collar, eyeGroup);
      obj.animB = eyeGroup;
      obj.beamGroup = beams;
      obj.beamEntries = [];
    } else if (kind === 'cursed_mirror') {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(11, 2.0, 8, 20), this.matIron);
      frame.scale.set(0.75, 1.25, 0.7);
      frame.position.y = 16;
      const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, emissive: 0x7f1d1d, emissiveIntensity: 0.45, metalness: 0.95, roughness: 0.08, clearcoat: 1.0 });
      const glass = new THREE.Mesh(new THREE.CircleGeometry(10.2, 18), glassMat);
      glass.scale.set(0.72, 1.2, 1);
      glass.position.y = 16;
      obj.shadow = worldShadow(tilt, 9.5, 5.2, 1.45);
      tilt.add(frame, glass);
      obj.mats = [glassMat];
    } else if (kind === 'soul_gallows') {
      const post = new THREE.Mesh(new THREE.BoxGeometry(3.2, 34, 3.2), this.matBarkDead);
      post.position.set(-6, 17, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(18, 2.6, 2.6), this.matBarkDead);
      arm.position.set(2, 32, 0);
      const lantern = new THREE.Group();
      lantern.position.set(9, 30.5, 0);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 9, 4), this.matIron);
      chain.position.y = -4.5;
      const skull = new THREE.Mesh(new THREE.SphereGeometry(3.6, 10, 8), this.matBone);
      skull.position.y = -10.5;
      lantern.add(chain, skull);
      obj.shadow = worldShadow(tilt, 10.5, 5.5, 1.65);
      tilt.add(post, arm, lantern);
      obj.animA = lantern;
    } else if (kind === 'sculk_shrieker') {
      const maw = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 11.5, 8.5, 8), new THREE.MeshStandardMaterial({ color: 0x0c2733, emissive: 0x0891b2, emissiveIntensity: 0.55, roughness: 0.35 }));
      maw.position.y = 4.2;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const fang = new THREE.Mesh(new THREE.ConeGeometry(1.8, 7.5, 4), this.matBone);
        fang.position.set(Math.cos(a) * 8.2, 9.5, Math.sin(a) * 8.2);
        tilt.add(fang);
      }
      const rMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(12, 16, 24), rMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 1.5;
      obj.shadow = worldShadow(tilt, 11, 6.5, 0.85);
      tilt.add(maw, ring);
      obj.extraRing = ring;
      obj.extraRingMat = rMat;
    } else if (kind === 'lightning_pylon') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(6, 7.5, 7, 6), this.matIron);
      base.position.y = 3.5;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 26, 8), this.matGold);
      rod.position.y = 18;
      const coilA = new THREE.Mesh(new THREE.TorusGeometry(5.6, 1.1, 6, 16), this.matGold);
      coilA.rotation.x = Math.PI / 2;
      coilA.position.y = 19;
      const coilB = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.95, 6, 16), this.matGold);
      coilB.rotation.x = Math.PI / 2;
      coilB.position.y = 25;
      const orbMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(4.8, 1), orbMat);
      orb.position.y = 35;
      obj.shadow = worldShadow(tilt, 8.8, 5.2, 1.75);
      tilt.add(base, rod, coilA, coilB, orb);
      obj.animB = orb;
    } else if (kind === 'void_fissure') {
      const crack = new THREE.Mesh(new THREE.OctahedronGeometry(7.2, 0), this.matVoidRune);
      crack.scale.set(2.2, 0.45, 0.95);
      crack.position.y = 1.2;
      const spire = new THREE.Mesh(new THREE.PlaneGeometry(24, 38), this.portalVoidShader);
      spire.position.y = 16;
      tilt.add(crack, spire);
      obj.animB = spire;
    }
    return obj;
  }

  // ---------- 3. ARTICULATED 3D NEUTRAL CRITTERS (Animated Cow, Sheep, Cat + GLB Raven/Chicken) ----------

  private buildCritter(kind: CritterKind, variant: number): PooledObj {
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = TILT_X;
    root.add(tilt);
    const body = new THREE.Group();
    body.rotation.order = 'YXZ';

    const shR = kind === 'cow' ? 11.2 : kind === 'dog' ? 7.8 : kind === 'rabbit' ? 7.6 : kind === 'cat' ? 6.8 : kind === 'rat' ? 4.4 : 4.8;
    const critHf = kind === 'cow' ? 0.9 : kind === 'dog' ? 0.65 : kind === 'rabbit' ? 0.55 : kind === 'cat' ? 0.5 : 0.35;
    const shadow = worldShadow(tilt, shR, shR * 0.68, critHf);
    tilt.add(body);

    const makeLeg = (x: number, y: number, z: number, len: number, rad: number, legMat: THREE.Material, hoofMat?: THREE.Material) => {
      const piv = new THREE.Group();
      piv.position.set(x, y, z);
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.84, len, 7), legMat);
      limb.position.y = -len * 0.5;
      piv.add(limb);
      if (hoofMat) {
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.88, rad * 0.96, Math.max(0.8, len * 0.24), 7), hoofMat);
        hoof.position.y = -len + Math.max(0.4, len * 0.12);
        piv.add(hoof);
      }
      body.add(piv);
      return piv;
    };

    if (kind === 'cow') {
      const isBrown = variant % 2 === 1;
      const hideCol = isBrown ? 0xf3eee6 : 0xf6f3ee;
      const spotCol = isBrown ? 0x6b3f22 : 0x1e222b;
      const mHide = new THREE.MeshStandardMaterial({ color: hideCol, roughness: 0.78 });
      const mSpot = new THREE.MeshStandardMaterial({ color: spotCol, roughness: 0.82 });
      const mMuzzle = new THREE.MeshStandardMaterial({ color: 0xe6a6a0, roughness: 0.68 });
      const mHoof = new THREE.MeshStandardMaterial({ color: 0x22201d, roughness: 0.62 });
      const mHorn = new THREE.MeshStandardMaterial({ color: 0xe6dbc4, roughness: 0.52 });
      const mEye = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.22 });

      // Barrel torso + spots + udder
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(3.5, 6.2, 6, 10), mHide);
      torso.rotation.x = Math.PI / 2;
      torso.position.set(0, 7.6, 0);
      torso.scale.set(0.95, 1.0, 0.98);
      const spot1 = new THREE.Mesh(new THREE.SphereGeometry(2.5, 8, 8), mSpot);
      spot1.position.set(2.0, 8.6, -1.2); spot1.scale.set(0.6, 0.95, 1.25);
      const spot2 = new THREE.Mesh(new THREE.SphereGeometry(2.1, 8, 8), mSpot);
      spot2.position.set(-2.1, 8.0, 1.8); spot2.scale.set(0.55, 0.9, 1.1);
      const udder = new THREE.Mesh(new THREE.SphereGeometry(1.4, 7, 7), mMuzzle);
      udder.position.set(0, 4.7, -2.5);
      body.add(torso, spot1, spot2, udder);

      // Articulated legs (diagonal trot gait!)
      const legFL = makeLeg(-2.1, 5.8, 3.6, 5.8, 0.82, mHide, mHoof);
      const legFR = makeLeg(2.1, 5.8, 3.6, 5.8, 0.82, mHide, mHoof);
      const legBL = makeLeg(-2.1, 5.8, -3.6, 5.8, 0.86, mHide, mHoof);
      const legBR = makeLeg(2.1, 5.8, -3.6, 5.8, 0.86, mHide, mHoof);

      // Articulated head/neck pivot (lowers all the way to ground to eat grass!)
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 8.8, 5.2);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.5, 3.6, 8), mHide);
      neck.rotation.x = Math.PI * 0.42; neck.position.set(0, 0.2, 1.2);
      const skull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.1, 3.8), mHide);
      skull.position.set(0, 0.9, 3.2);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.9, 1.8), mMuzzle);
      snout.position.set(0, 0.1, 5.0);
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.36, 6, 6), mEye); eL.position.set(-1.3, 1.5, 4.5);
      const eR = new THREE.Mesh(new THREE.SphereGeometry(0.36, 6, 6), mEye); eR.position.set(1.3, 1.5, 4.5);
      const earL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 0.9), mSpot); earL.position.set(-2.3, 1.6, 2.4); earL.rotation.z = 0.22;
      const earR = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 0.9), mSpot); earR.position.set(2.3, 1.6, 2.4); earR.rotation.z = -0.22;
      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.7, 6), mHorn); hornL.position.set(-1.35, 2.9, 2.6); hornL.rotation.z = 0.45;
      const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.7, 6), mHorn); hornR.position.set(1.35, 2.9, 2.6); hornR.rotation.z = -0.45;
      headPivot.add(neck, skull, snout, eL, eR, earL, earR, hornL, hornR);
      body.add(headPivot);

      // Tufted swishing tail
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 8.6, -5.6);
      const tailStem = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 4.2, 6), mHide);
      tailStem.position.set(0, -1.9, -0.4); tailStem.rotation.x = 0.2;
      const tailTuft = new THREE.Mesh(new THREE.SphereGeometry(0.65, 6, 6), mSpot);
      tailTuft.position.set(0, -3.9, -0.8);
      tailPivot.add(tailStem, tailTuft);
      body.add(tailPivot);

      return {
        key: `${kind}_${variant % 2}`, root, tilt, animA: body, animB: headPivot, tail: tailPivot,
        legs: [legFL, legFR, legBL, legBR], shadow, inUse: true
      };
    }

    if (kind === 'rabbit') {
      // Fluffy articulated Meadow Sheep (replaces static 0-anim sheep_critter.glb!)
      const mWool = new THREE.MeshStandardMaterial({ color: variant % 2 === 0 ? 0xf6f3ea : 0xe5dfd1, roughness: 0.94 });
      const mFace = new THREE.MeshStandardMaterial({ color: 0x2f2d2b, roughness: 0.78 });
      const mEye = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 });

      const puffCore = new THREE.Mesh(new THREE.SphereGeometry(3.1, 10, 9), mWool);
      puffCore.scale.set(0.95, 0.92, 1.32); puffCore.position.set(0, 5.2, 0);
      const puffL = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8), mWool); puffL.position.set(-1.5, 5.4, -0.6);
      const puffR = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8), mWool); puffR.position.set(1.5, 5.4, -0.6);
      const puffTop = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8), mWool); puffTop.position.set(0, 6.2, 0.8);
      const puffBack = new THREE.Mesh(new THREE.SphereGeometry(2.1, 8, 8), mWool); puffBack.position.set(0, 5.3, -2.6);
      body.add(puffCore, puffL, puffR, puffTop, puffBack);

      const legFL = makeLeg(-1.35, 3.8, 2.2, 3.8, 0.48, mFace);
      const legFR = makeLeg(1.35, 3.8, 2.2, 3.8, 0.48, mFace);
      const legBL = makeLeg(-1.35, 3.8, -2.2, 3.8, 0.5, mFace);
      const legBR = makeLeg(1.35, 3.8, -2.2, 3.8, 0.5, mFace);

      const headPivot = new THREE.Group();
      headPivot.position.set(0, 5.8, 3.4);
      const headWool = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 8), mWool); headWool.position.set(0, 0.9, 0.7);
      const snout = new THREE.Mesh(new THREE.SphereGeometry(1.25, 8, 8), mFace);
      snout.scale.set(0.9, 0.85, 1.35); snout.position.set(0, 0.1, 1.6);
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), mEye); eL.position.set(-0.72, 0.45, 2.2);
      const eR = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), mEye); eR.position.set(0.72, 0.45, 2.2);
      const earL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 0.6), mFace); earL.position.set(-1.3, 0.4, 0.9); earL.rotation.z = 0.45;
      const earR = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 0.6), mFace); earR.position.set(1.3, 0.4, 0.9); earR.rotation.z = -0.45;
      headPivot.add(headWool, snout, eL, eR, earL, earR);
      body.add(headPivot);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 5.2, -4.3);
      const tPuff = new THREE.Mesh(new THREE.SphereGeometry(0.85, 7, 7), mWool);
      tPuff.position.set(0, -0.3, -0.4);
      tailPivot.add(tPuff);
      body.add(tailPivot);

      return {
        key: `${kind}_${variant % 2}`, root, tilt, animA: body, animB: headPivot, tail: tailPivot,
        legs: [legFL, legFR, legBL, legBR], shadow, inUse: true
      };
    }

    if (kind === 'cat') {
      // Sleek articulated 3D Feline (replaces static Cat_Blob!)
      const coatCol = variant % 3 === 0 ? 0xd98236 : variant % 3 === 1 ? 0x3b4252 : 0xe5e7eb;
      const stripeCol = variant % 3 === 0 ? 0x7c3e14 : variant % 3 === 1 ? 0x1e2430 : 0x6b7280;
      const mCoat = new THREE.MeshStandardMaterial({ color: coatCol, roughness: 0.72 });
      const mStripe = new THREE.MeshStandardMaterial({ color: stripeCol, roughness: 0.76 });
      const mNose = new THREE.MeshStandardMaterial({ color: 0xf4a8a8, roughness: 0.55 });
      const mEye = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 0.35, roughness: 0.2 });

      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(1.55, 3.8, 6, 10), mCoat);
      torso.rotation.x = Math.PI / 2; torso.position.set(0, 4.1, 0);
      torso.scale.set(0.92, 1.0, 0.88);
      const st1 = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.22, 6, 12), mStripe); st1.position.set(0, 4.15, -0.5);
      const st2 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.22, 6, 12), mStripe); st2.position.set(0, 4.15, 0.9);
      const chest = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 8), mCoat); chest.position.set(0, 4.1, 2.0);
      body.add(torso, st1, st2, chest);

      const legFL = makeLeg(-0.85, 3.4, 1.9, 3.4, 0.36, mCoat, mStripe);
      const legFR = makeLeg(0.85, 3.4, 1.9, 3.4, 0.36, mCoat, mStripe);
      const legBL = makeLeg(-0.85, 3.4, -1.8, 3.4, 0.4, mCoat, mStripe);
      const legBR = makeLeg(0.85, 3.4, -1.8, 3.4, 0.4, mCoat, mStripe);

      const headPivot = new THREE.Group();
      headPivot.position.set(0, 4.8, 2.6);
      const head = new THREE.Mesh(new THREE.SphereGeometry(1.38, 10, 9), mCoat);
      head.scale.set(1.06, 0.95, 1.02); head.position.set(0, 0.55, 0.9);
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.55, 7, 7), mCoat); muzzle.position.set(0, 0.12, 2.05);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), mNose); nose.position.set(0, 0.22, 2.52);
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), mEye); eL.position.set(-0.56, 0.65, 2.02);
      const eR = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), mEye); eR.position.set(0.56, 0.65, 2.02);
      const earL = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.15, 4), mStripe); earL.position.set(-0.82, 1.85, 0.72); earL.rotation.z = 0.25;
      const earR = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.15, 4), mStripe); earR.position.set(0.82, 1.85, 0.72); earR.rotation.z = -0.25;
      headPivot.add(head, muzzle, nose, eL, eR, earL, earR);
      body.add(headPivot);

      // Graceful curved swishing tail!
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 4.5, -2.5);
      const tCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 1.1, -1.6),
        new THREE.Vector3(0, 2.8, -2.4),
        new THREE.Vector3(0, 3.8, -1.8)
      ]);
      const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 10, 0.26, 6, false), mStripe);
      tailPivot.add(tailMesh);
      body.add(tailPivot);

      return {
        key: `${kind}_${variant % 2}`, root, tilt, animA: body, animB: headPivot, tail: tailPivot,
        legs: [legFL, legFR, legBL, legBR], shadow, inUse: true
      };
    }

    if (kind === 'dog') {
      // Articulated skittish 3D Dog (runs away from player and hides under rocks / behind trees!)
      const coatCol = variant % 3 === 0 ? 0xc28a49 : variant % 3 === 1 ? 0x5c3d28 : 0x3f434a;
      const patchCol = variant % 3 === 0 ? 0xf3e8d2 : 0x262220;
      const mCoat = new THREE.MeshStandardMaterial({ color: coatCol, roughness: 0.76 });
      const mPatch = new THREE.MeshStandardMaterial({ color: patchCol, roughness: 0.8 });
      const mNose = new THREE.MeshStandardMaterial({ color: 0x16161b, roughness: 0.35 });
      const mCollar = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });

      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(1.95, 4.4, 6, 10), mCoat);
      torso.rotation.x = Math.PI / 2; torso.position.set(0, 4.7, 0); torso.scale.set(0.95, 1.0, 0.94);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.28, 6, 12), mCollar);
      collar.position.set(0, 5.2, 2.3); collar.rotation.x = 0.3;
      body.add(torso, collar);

      const legFL = makeLeg(-1.05, 4.0, 2.1, 4.0, 0.46, mCoat, mPatch);
      const legFR = makeLeg(1.05, 4.0, 2.1, 4.0, 0.46, mCoat, mPatch);
      const legBL = makeLeg(-1.05, 4.0, -2.1, 4.0, 0.48, mCoat, mPatch);
      const legBR = makeLeg(1.05, 4.0, -2.1, 4.0, 0.48, mCoat, mPatch);

      const headPivot = new THREE.Group();
      headPivot.position.set(0, 5.8, 3.0);
      const head = new THREE.Mesh(new THREE.SphereGeometry(1.65, 10, 9), mCoat);
      head.position.set(0, 0.6, 0.9);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 2.0), mPatch);
      snout.position.set(0, 0.15, 2.2);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), mNose);
      nose.position.set(0, 0.32, 3.18);
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), mNose); eL.position.set(-0.68, 0.85, 2.15);
      const eR = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), mNose); eR.position.set(0.68, 0.85, 2.15);
      const earL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.45, 0.95), mPatch); earL.position.set(-1.35, 0.55, 0.6); earL.rotation.z = 0.45;
      const earR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.45, 0.95), mPatch); earR.position.set(1.35, 0.55, 0.6); earR.rotation.z = -0.45;
      headPivot.add(head, snout, nose, eL, eR, earL, earR);
      body.add(headPivot);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 5.4, -3.2);
      const tStem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 2.9, 6), mCoat);
      tStem.position.set(0, 1.0, -0.9); tStem.rotation.x = -0.75;
      tailPivot.add(tStem);
      body.add(tailPivot);

      return {
        key: `${kind}_${variant % 2}`, root, tilt, animA: body, animB: headPivot, tail: tailPivot,
        legs: [legFL, legFR, legBL, legBR], shadow, inUse: true
      };
    }

    if (kind === 'rat') {
      // Articulated scurrying 3D Rat (flees under rocks or climbs up over trees when player nears; killable for HP!)
      const mFur = new THREE.MeshStandardMaterial({ color: variant % 2 === 0 ? 0x5f5b58 : 0x453e3a, roughness: 0.84 });
      const mPink = new THREE.MeshStandardMaterial({ color: 0xdca5a5, roughness: 0.58 });
      const mEye = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.2 });

      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 2.3, 6, 8), mFur);
      torso.rotation.x = Math.PI / 2; torso.position.set(0, 1.85, 0); torso.scale.set(0.95, 1.0, 0.82);
      body.add(torso);

      const legFL = makeLeg(-0.68, 1.4, 1.05, 1.4, 0.22, mPink);
      const legFR = makeLeg(0.68, 1.4, 1.05, 1.4, 0.22, mPink);
      const legBL = makeLeg(-0.72, 1.4, -1.05, 1.4, 0.26, mPink);
      const legBR = makeLeg(0.72, 1.4, -1.05, 1.4, 0.26, mPink);

      const headPivot = new THREE.Group();
      headPivot.position.set(0, 1.9, 1.65);
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.92, 2.1, 7), mFur);
      snout.rotation.x = Math.PI / 2; snout.position.set(0, 0.0, 0.9);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), mPink); nose.position.set(0, 0.02, 1.95);
      const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 8), mPink); earL.rotation.x = Math.PI / 2; earL.position.set(-0.78, 0.72, 0.22);
      const earR = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 8), mPink); earR.rotation.x = Math.PI / 2; earR.position.set(0.78, 0.72, 0.22);
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), mEye); eL.position.set(-0.42, 0.34, 0.95);
      const eR = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), mEye); eR.position.set(0.42, 0.34, 0.95);
      headPivot.add(snout, nose, earL, earR, eL, eR);
      body.add(headPivot);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 1.6, -1.8);
      const tCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.3, -1.6),
        new THREE.Vector3(0, 0.1, -3.2)
      ]);
      const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 8, 0.14, 5, false), mPink);
      tailPivot.add(tailMesh);
      body.add(tailPivot);

      return {
        key: `${kind}_${variant % 2}`, root, tilt, animA: body, animB: headPivot, tail: tailPivot,
        legs: [legFL, legFR, legBL, legBR], shadow, inUse: true
      };
    }

    // Raven / Chicken fallback keeps existing GLB loader
    const fb = new THREE.Group();
    body.add(fb);
    const spec = getCritterGltfSpec(kind, variant);
    const obj: PooledObj = {
      key: `${kind}_${variant % 2}`, root, tilt, fallbackGroup: fb,
      gltfParent: body, gltfSpec: spec, animA: body, shadow, inUse: true
    };
    const mFb = new THREE.MeshStandardMaterial({ color: kind === 'raven' ? 0x1e293b : 0xf5f1e8, roughness: 0.72 });
    const fbMesh = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 8), mFb);
    fbMesh.position.y = 3.0;
    fb.add(fbMesh);
    this.ensureGltfAttached(obj);
    return obj;
  }

  // ---------- 4. ULTRA-HD 3D GROUND HEROES (FIXED! Rigged Knight & Royal Cleric GLB) ----------

  private buildHero(cls: CharacterClass): PooledObj {
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = TILT_X;
    root.add(tilt);
    const body = new THREE.Group();
    const fb = new THREE.Group();
    body.add(fb);

    const isSup = cls === 'support';
    const armorMat = makePbrMat(this.lib.skinArmor, { color: isSup ? 0x1e3a5f : 0x334155, roughness: 0.32, metalness: 0.72 });
    const trimMat = makePbrMat(this.lib.goldChest, { color: isSup ? 0xfef08a : 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
    const cloakMat = new THREE.MeshStandardMaterial({ color: isSup ? 0x38bdf8 : 0xd93848, roughness: 0.68, side: THREE.DoubleSide });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xefc6a6, roughness: 0.62 });
    const glowMat = new THREE.MeshStandardMaterial({ color: isSup ? 0x67e8f9 : 0xfbbf24, emissive: isSup ? 0x38bdf8 : 0xf59e0b, emissiveIntensity: 1.4 });

    // Clean, compact procedural fallback (no oversized torus hoop or floating paper triangle!)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.0, 8.2, 10), armorMat);
    torso.position.y = 11.4;
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.8, 12, 10), skinMat);
    head.position.set(0, 18.2, 0.2);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(3.05, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), isSup ? trimMat : armorMat);
    helm.position.set(0, 18.6, 0);
    fb.add(torso, head, helm);

    const legs: THREE.Object3D[] = [];
    for (const s of [-1, 1]) {
      const lg = new THREE.Group();
      lg.position.set(s * 1.9, 7.6, 0);
      const lm = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 4.4, 4, 6), armorMat);
      lm.position.y = -3.4;
      lg.add(lm);
      fb.add(lg);
      legs.push(lg);
    }

    // Floating class crest halo for Support heroes (visible on top of GLB too!)
    let supportHalo: THREE.Object3D | undefined;
    if (isSup) {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.8, 0), glowMat);
      orb.position.set(6.2, 20.5, 0);
      body.add(orb);
      supportHalo = orb;
    }

    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(8.5, 11.4, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.6;

    const exMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
    const exRing = new THREE.Mesh(new THREE.TorusGeometry(12.2, 0.85, 6, 28), exMat);
    exRing.position.y = 11.5;

    const heroGltf = isSup
      ? { path: 'heroes/royal_cleric.glb', opts: { targetHeight: 24.5, cloneMaterials: true } }
      : { path: 'heroes/knight_hero.glb', opts: { targetHeight: 24.0, cloneMaterials: true } };

    const fbMats = [armorMat, trimMat, cloakMat, skinMat, glowMat];
    const obj: PooledObj = {
      key: cls,
      root,
      tilt,
      fallbackGroup: fb,
      gltfParent: body,
      gltfSpec: heroGltf,
      v2Spec: isSup
        ? V2_VERTICAL_SLICE_SPECS.player_support
        : V2_VERTICAL_SLICE_SPECS.player_damage_dealer,
      animA: body,
      animB: supportHalo,
      legs,
      ring,
      ringMat,
      extraRing: exRing,
      extraRingMat: exMat,
      cloakMat,
      mats: fbMats,
      baseOp: fbMats.map((m) => m.opacity),
      baseEm: fbMats.map((m) => m.emissiveIntensity),
      inUse: true
    };
    obj.shadow = worldShadow(tilt, 8.2, 5.2, 1.25);
    tilt.add(ring, exRing, body);
    this.ensureGltfAttached(obj);
    return obj;
  }

  // ---------- 5. ULTRA-HD 3D AUTONOMOUS SUMMONS (ALL 18 RACES WITH GLB MODELS!) ----------

  private buildSummon(skillId: SummonSkillId): PooledObj {
    const def = SUMMON_SKILLS[skillId];
    const col = new THREE.Color(def.color).getHex();
    const acc = new THREE.Color(def.accentColor).getHex();
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = TILT_X;
    root.add(tilt);
    const body = new THREE.Group();
    const fb = new THREE.Group();
    body.add(fb);

    const mMain = makePbrMat(
      skillId.includes('golem') || skillId.includes('titan') || skillId.includes('automata') || skillId.includes('sentinel')
        ? this.lib.skinArmor
        : skillId.includes('treant') || skillId.includes('dryad')
        ? this.lib.barkOak
        : this.lib.skinWisp,
      { color: col, roughness: 0.42, metalness: 0.35, emissive: col, emissiveIntensity: 0.32 }
    );
    const mAcc = new THREE.MeshStandardMaterial({ color: acc, emissive: acc, emissiveIntensity: 1.05, roughness: 0.25 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.2, 7.6, 8), mMain);
    torso.position.y = 8.4;
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.3, 8, 8), mAcc);
    head.position.y = 14.0;
    fb.add(torso, head);

    const wings: THREE.Object3D[] = [];
    if (skillId === 'solar_seraphim') {
      const cA = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(8, 3, -1), new THREE.Vector3(12, 0, -4)]);
      const cB = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -1, -2), new THREE.Vector3(6, -3, -6)]);
      const wGeo = makeWebbedWing(cA, cB, -2.0, 1.0, 5, 4);
      const wL = new THREE.Mesh(wGeo, mAcc);
      wL.scale.x = -1;
      wL.position.set(-2.5, 11.5, -2.5);
      const wR = new THREE.Mesh(wGeo, mAcc);
      wR.position.set(2.5, 11.5, -2.5);
      body.add(wL, wR);
      wings.push(wL, wR);
    }

    const spec = getSummonGltfSpec(skillId);
    const obj: PooledObj = {
      key: skillId,
      root,
      tilt,
      fallbackGroup: fb,
      gltfParent: body,
      gltfSpec: spec,
      animA: body,
      wings,
      mats: [mMain, mAcc],
      baseOp: [1, 1],
      baseEm: [0.32, 1.05],
      inUse: true
    };
    obj.shadow = worldShadow(tilt, 5.8, 3.6, 0.95);
    tilt.add(body);
    this.ensureGltfAttached(obj);
    return obj;
  }

  // ---------- MAIN PER-FRAME UPDATE ----------

  update(
    props: WorldProp[],
    critters: Critter[],
    hazards: WorldHazard[] | undefined,
    heroes: HeroRenderEntry[],
    summons: SummonRenderEntry[],
    remotePlayers: Map<string, RemotePlayer>,
    localX: number,
    localY: number,
    camX: number,
    camY: number,
    logicalW: number,
    logicalH: number,
    time: number,
    dt: number,
    mobileMode: boolean,
    epochSec: number,
    hiddenPropId: number | undefined,
    solar: SolarLunarState,
    shadows: SceneShadows,
    terrainAnimations = true,
    volumetricPropVfx = true,
    ultraSmooth = false,
    terrain?: import('./types').WorldMap,
    riverStyle?: string,
    waterQuality: WaterQuality = 'high'
  ): number {
    this.flameShader.uniforms.uTime.value = terrainAnimations ? time : 0;
    this.portalMapShader.uniforms.uTime.value = time;
    this.portalVoidShader.uniforms.uTime.value = time;
    this.portalExitShader.uniforms.uTime.value = time;
    this.portalWayShader.uniforms.uTime.value = time;
    if (terrainAnimations) {
      SHARED_TREE_WIND.uWindTime.value = time;
      SHARED_TREE_WIND.uCamOffset.value.set(camX, camY);
    } else {
      SHARED_TREE_WIND.uWindTime.value = 0;
    }

    this.releaseMap(this.activeProps);
    this.releaseMap(this.activeCritters);
    this.releaseMap(this.activeHazards);
    this.releaseMap(this.activeHeroes);
    this.releaseMap(this.activeSummons);

    const depthZ = (wy: number) => Math.max(-220, Math.min(220, ((wy - camY) / Math.max(1, logicalH)) * 240 - 120));
    let count = 0;

    const cxMid = camX + logicalW * 0.5;
    const cyMid = camY + logicalH * 0.5;

    // 1. Props (prioritize landmarks & closest-to-camera so zooming out NEVER hides trees/objects!)
    const maxProps = ultraSmooth ? (mobileMode ? 180 : 260) : mobileMode ? 120 : 220;
    const propPadX = ultraSmooth ? 36 : 48;
    const propPadY = ultraSmooth ? 42 : 56;
    const visProps: { p: WorldProp; prio: number; d2: number }[] = [];
    for (const p of props) {
      if (hiddenPropId !== undefined && p.id === hiddenPropId) continue;
      if (p.x < camX - propPadX || p.x > camX + logicalW + propPadX || p.y < camY - propPadY || p.y > camY + logicalH + propPadY) continue;
      const isLandmark = p.type === 'map_portal' || p.type === 'void_breach_portal' || p.type === 'void_exit_portal'
        || p.type === 'waypoint' || p.type === 'chest' || p.type === 'campfire' || p.type === 'ruin_cottage'
        || p.type.startsWith('shrine_');
      const ddx = p.x - cxMid;
      const ddy = p.y - cyMid;
      visProps.push({ p, prio: isLandmark ? 0 : 1, d2: ddx * ddx + ddy * ddy });
    }
    if (visProps.length > maxProps) {
      visProps.sort((a, b) => a.prio - b.prio || a.d2 - b.d2);
      visProps.length = maxProps;
    }

    this.wildlands.begin();
    if (terrain && !ultraSmooth) count += this.wildlands.cliffs(terrain,camX,camY,logicalW,logicalH);
    const effWaterQ: WaterQuality = ultraSmooth ? 'off' : mobileMode && waterQuality === 'high' ? 'medium' : waterQuality;
    if (terrain) {
      this.waterRenderer.update(
        terrain, camX, camY, logicalW, logicalH, time, solar,
        riverStyle, localX, localY, effWaterQ, terrainAnimations
      );
    } else {
      this.waterRenderer.update(undefined, camX, camY, logicalW, logicalH, time, solar, riverStyle, localX, localY, 'off', false);
    }
    for (const { p } of visProps) {
      if (this.wildlands.prop(p,p.x-camX,camY-p.y,depthZ(p.y),terrainAnimations?time:0)) {
        count++;
        continue;
      }
      const spec = getPropGltfSpec(p.type, p.variant);
      const vc = spec ? spec.variantCount : 2;
      const key = `${p.type}_${Math.abs(p.variant) % vc}`;
      const o = this.acquire(this.propPools, key, () => this.buildProp(p.type, p.variant, key));
      if (!ultraSmooth) this.ensureGltfAttached(o);
      this.activeProps.set(p.id, o);
      count++;
      o.root.position.set(p.x - camX, -(p.y - camY), depthZ(p.y));
      shadows.add(o.shadow, !ultraSmooth);

      // In Ultra Smooth, swap heavy alphaTest GLB foliage/props to crisp low-poly fallback meshes for massive FPS gains!
      if (o.fallbackGroup) {
        if (ultraSmooth) {
          o.fallbackGroup.visible = true;
          if (o.gltf) o.gltf.root.visible = false;
          if (o.gltfAlt) o.gltfAlt.root.visible = false;
        } else if (p.type === 'chest' && o.gltf && o.gltfAlt) {
          o.gltf.root.visible = !p.used;
          o.gltfAlt.root.visible = Boolean(p.used);
          o.fallbackGroup.visible = false;
        } else if (o.gltf || o.v2Rig) {
          o.fallbackGroup.visible = false;
          if (o.gltf) o.gltf.root.visible = true;
        }
      }

      if (!ultraSmooth && o.nightEmissiveMats) {
        for (const entry of o.nightEmissiveMats) {
          const flick = Math.sin(time * entry.flickerSpeed + p.id * 1.3 + entry.seed) * 0.14
            + Math.cos(time * entry.flickerSpeed * 1.7 + p.id) * 0.06;
          const base = entry.baseDay + (entry.baseNight - entry.baseDay) * solar.nightGlowFactor;
          entry.mat.emissiveIntensity = Math.max(0.02, base * (1 + flick * (0.4 + 0.6 * solar.nightGlowFactor)));
        }
      }
      if (!ultraSmooth && o.nightFlames) {
        const fScale = 0.72 + solar.nightGlowFactor * 0.48 + Math.sin(time * 11 + p.id) * 0.09;
        const wScale = 0.88 + solar.nightGlowFactor * 0.24;
        for (const fl of o.nightFlames) {
          fl.scale.set(wScale, fScale, wScale);
        }
      }

      if (o.animA && (p.type === 'conifer' || p.type === 'oak' || p.type === 'frost_pine' || p.type === 'charred_pine' || p.type === 'dead_tree' || p.type === 'cattail')) {
        // GPU vertex shader drives organic branch/leaf wind flutter; subtle root-pivot sway adds gust life!
        o.animA.rotation.z = terrainAnimations && !ultraSmooth ? Math.sin(time * 1.35 + p.x * 0.025 + p.y * 0.02) * 0.022 : 0;
      } else if (p.type === 'chest') {
        if (!ultraSmooth && o.gltf && o.gltfAlt) {
          o.gltf.root.visible = !p.used;
          o.gltfAlt.root.visible = Boolean(p.used);
          if (o.fallbackGroup) o.fallbackGroup.visible = false;
        } else if (o.animA) {
          o.animA.rotation.x = p.used ? -1.15 : 0;
        }
      }
      if (!ultraSmooth && o.animB && (p.type === 'void_monolith' || p.type.startsWith('shrine_'))) {
        o.animB.rotation.y = time * 1.4 + p.id;
        o.animB.position.y = (p.type === 'void_monolith' ? 22.0 : 15.2) + Math.sin(time * 3 + p.id) * 1.2;
      }
      if (o.animC && p.type.startsWith('shrine_')) {
        o.animC.visible = !p.used;
        if (o.mats?.[0]) o.mats[0].emissiveIntensity = p.used ? 0.1 : 1.5;
      }
      if (o.vfxLightMat && o.vfxConeMat) {
        const disabled = ultraSmooth || !volumetricPropVfx || (p.type.startsWith('shrine_') && Boolean(p.used));
        if (o.vfxLightMesh) o.vfxLightMesh.visible = !disabled;
        if (o.vfxConeMesh) o.vfxConeMesh.visible = !disabled;
        if (!disabled) {
          const base = (o.vfxLightBase ?? 0.25) + ((o.vfxLightNight ?? 0.7) - (o.vfxLightBase ?? 0.25)) * solar.nightGlowFactor;
          const flick = 0.9 + 0.1 * Math.sin(time * 6.5 + p.id * 1.9);
          o.vfxLightMat.uniforms.uTime.value = time + p.id * 0.7;
          o.vfxLightMat.uniforms.uIntensity.value = base * flick;
          o.vfxConeMat.uniforms.uTime.value = time + p.id * 0.7;
          o.vfxConeMat.uniforms.uIntensity.value = base * 0.56 * flick;
        }
      }
    }

    // 2. Standing 3D Hazards (FIXED Blood-Eye Totem beam!)
    if (hazards) {
      for (const h of hazards) {
        if (isGroundLayerHazard(h.kind)) continue;
        if (h.x < camX - 180 || h.x > camX + logicalW + 180 || h.y < camY - 180 || h.y > camY + logicalH + 180) continue;
        const o = this.acquire(this.hazardPools, h.kind, () => this.buildHazard(h.kind));
        this.activeHazards.set(h.id, o);
        count++;
        o.root.position.set(h.x - camX, -(h.y - camY), depthZ(h.y));
        shadows.add(o.shadow);

        if (h.kind === 'blood_totem' && o.animB && o.beamGroup && o.beamEntries) {
          const EYE_Y = 27 * COS_TILT;
          const CHEST_Y = 11 * COS_TILT;
          const ids = h.targetIds ?? [];
          const hasLock = Boolean(h.active || (h.fireFlash && h.fireFlash > 0));
          const primaryRp = ids.length > 0 ? remotePlayers.get(ids[0]) : undefined;
          const eyeTx = hasLock && ids.length > 0 ? (primaryRp ? primaryRp.x : localX) : localX;
          const eyeTy = hasLock && ids.length > 0 ? (primaryRp ? primaryRp.y : localY) : localY;

          // Orient eyeball iris/pupil to actually gaze at the player in orthographic screen space!
          const edx = eyeTx - h.x;
          const edy = -(eyeTy - h.y) + CHEST_Y - EYE_Y;
          o.animB.rotation.set(
            Math.max(-0.65, Math.min(0.65, -edy * 0.008)),
            Math.max(-0.9, Math.min(0.9, edx * 0.008)),
            0
          );

          const isFiring = Boolean(h.fireFlash && h.fireFlash > 0);
          const need = hasLock ? ids.length : 0;

          while (o.beamEntries.length < need) {
            const outer = new THREE.Mesh(this.geoBeamUnit, this.matBeamTrackOuter);
            const core = new THREE.Mesh(this.geoBeamUnit, this.matBeamTrackCore);
            const orb = new THREE.Mesh(this.geoImpactOrb, this.matBeamImpact);
            outer.renderOrder = 20;
            core.renderOrder = 21;
            orb.renderOrder = 22;
            o.beamGroup.add(outer, core, orb);
            o.beamEntries.push({ outer, core, orb });
          }

          for (let i = 0; i < o.beamEntries.length; i++) {
            const entry = o.beamEntries[i];
            if (i >= need) {
              entry.outer.visible = false;
              entry.core.visible = false;
              entry.orb.visible = false;
              continue;
            }
            const tid = ids[i];
            const rp = remotePlayers.get(tid);
            const tx = rp ? rp.x : localX;
            const ty = rp ? rp.y : localY;

            // Exact local endpoints inside `root` (ortho XY maps 1:1 to screen pixels!)
            const v0 = new THREE.Vector3(0, EYE_Y, 28);
            const v1 = new THREE.Vector3(tx - h.x, -(ty - h.y) + CHEST_Y, 28);
            const dir = v1.clone().sub(v0);
            const dist = Math.max(0.1, dir.length());
            const quat = new THREE.Quaternion().setFromUnitVectors(UNIT_Z, dir.normalize());
            const pulse = 1 + Math.sin(time * 24 + i) * 0.12;
            const rOuter = (isFiring ? 3.2 : 1.75) * pulse;
            const rCore = (isFiring ? 1.45 : 0.65) * pulse;

            entry.outer.visible = true;
            entry.core.visible = true;
            entry.orb.visible = true;
            entry.outer.material = isFiring ? this.matBeamFireOuter : this.matBeamTrackOuter;
            entry.core.material = isFiring ? this.matBeamFireCore : this.matBeamTrackCore;

            entry.outer.position.copy(v0);
            entry.outer.quaternion.copy(quat);
            entry.outer.scale.set(rOuter, rOuter, dist);

            entry.core.position.copy(v0);
            entry.core.quaternion.copy(quat);
            entry.core.scale.set(rCore, rCore, dist);

            entry.orb.position.copy(v1);
            entry.orb.scale.setScalar((isFiring ? 1.9 : 0.95) * pulse);
          }
        } else if (h.kind === 'soul_gallows' && o.animA) {
          o.animA.rotation.z = Math.sin(time * 2.8 + h.id) * 0.14;
        } else if (h.kind === 'cursed_mirror' && o.mats?.[0]) {
          o.mats[0].emissiveIntensity = h.cooldown > 0 ? 0.0 : 0.45 + Math.sin(time * 4 + h.id) * 0.2;
        } else if (h.kind === 'sculk_shrieker' && o.extraRing && o.extraRingMat) {
          if (h.active) {
            const k = (time * 2.0) % 1;
            o.extraRing.scale.setScalar(1 + k * (h.radius / 16));
            o.extraRingMat.opacity = (1 - k) * 0.85;
          } else {
            o.extraRingMat.opacity = 0;
          }
        } else if (h.kind === 'lightning_pylon' && o.animB) {
          const ep = getBiomeHazardEpochPhase(h, epochSec);
          o.animB.scale.setScalar(ep.stage === 'active' ? 1.65 : ep.stage === 'warning' ? 1.2 + Math.sin(time * 18) * 0.15 : 0.95);
        }
      }
    }

    // 3. Neutral Critters (prioritize closest-to-camera so zoom-out keeps nearby fauna!)
    const maxCrit = ultraSmooth ? (mobileMode ? 10 : 16) : mobileMode ? 8 : 16;
    const visCrits: { c: Critter; d2: number }[] = [];
    for (const c of critters) {
      if (c.dead) continue;
      if (c.x < camX - 30 || c.x > camX + logicalW + 30 || c.y < camY - 30 || c.y > camY + logicalH + 30) continue;
      const ddx = c.x - cxMid;
      const ddy = c.y - cyMid;
      visCrits.push({ c, d2: ddx * ddx + ddy * ddy });
    }
    if (visCrits.length > maxCrit) {
      visCrits.sort((a, b) => a.d2 - b.d2);
      visCrits.length = maxCrit;
    }
    for (const { c } of visCrits) {
      let yaw = this.critterYawCache.get(c.id) ?? c.yaw ?? (c.facing < 0 ? -Math.PI/2 : Math.PI/2);
      if (Math.hypot(c.vx,c.vy)>1.2) {
        const delta = Math.atan2(c.vx,c.vy)-yaw;
        yaw += Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*11));
      }
      if (this.wildlands.animal(c,c.x-camX,camY-c.y,depthZ(c.y),yaw)) {
        this.critterYawCache.set(c.id,yaw);
        count++;
        continue;
      }
      const key = `${c.kind}_${c.id % 2}`;
      const o = this.acquire(this.critterPools, key, () => this.buildCritter(c.kind, c.id));
      this.ensureGltfAttached(o);
      this.activeCritters.set(c.id, o);
      count++;
      o.root.position.set(c.x - camX, -(c.y - camY), depthZ(c.y));
      shadows.add(o.shadow, !ultraSmooth);
      if (o.animA) {
        const cSpd = Math.hypot(c.vx, c.vy);
        const isMoving = cSpd > 1.2 || c.state === 'walk' || c.state === 'hop';
        // Smooth velocity-synced directional facing (exact match to hero/enemy coordinate convention!)
        let curYaw = this.critterYawCache.get(c.id);
        if (curYaw === undefined) {
          curYaw = c.yaw !== undefined ? c.yaw : (c.facing < 0 ? -Math.PI / 2 : Math.PI / 2);
        }
        if (cSpd > 1.2) {
          const wantYaw = Math.atan2(c.vx, c.vy);
          const diff = Math.atan2(Math.sin(wantYaw - curYaw), Math.cos(wantYaw - curYaw));
          curYaw += diff * Math.min(1, dt * 11);
        }
        this.critterYawCache.set(c.id, curYaw);
        o.animA.rotation.y = curYaw;

        const isGraze = c.state === 'graze' || c.state === 'peck';
        const br = 1 + Math.sin(c.breathPhase) * 0.032;
        const hideElev = c.hideKind === 'over_tree' ? 16.5 : 0;
        const hideScale = c.hideKind === 'under_rock' ? 0.58 : 1.0;
        const stepBounce = isMoving && o.legs ? Math.abs(Math.sin(c.anim * 1.85)) * (c.kind === 'cow' ? 0.55 : c.kind === 'rat' ? 0.35 : 0.7) : (isMoving && !o.legs ? Math.abs(Math.sin(c.anim * 3.2)) * 1.1 : 0);
        o.animA.position.y = c.hopZ + stepBounce + hideElev;
        const flashPop = (c.hitFlash ?? 0) > 0 ? 1.16 : 1.0;
        o.animA.scale.set(hideScale * flashPop, br * hideScale * flashPop, hideScale * flashPop);

        // Articulated 4-leg diagonal trot walk cycle synced to true speed!
        if (o.legs && o.legs.length === 4) {
          const swingAmp = isMoving ? Math.min(0.68, 0.28 + (cSpd / 28) * 0.42) : 0;
          const phase = c.anim * 1.85;
          const sA = Math.sin(phase) * swingAmp;
          const sB = -sA;
          o.legs[0].rotation.x += (sA - o.legs[0].rotation.x) * Math.min(1, dt * 16);
          o.legs[3].rotation.x += (sA - o.legs[3].rotation.x) * Math.min(1, dt * 16);
          o.legs[1].rotation.x += (sB - o.legs[1].rotation.x) * Math.min(1, dt * 16);
          o.legs[2].rotation.x += (sB - o.legs[2].rotation.x) * Math.min(1, dt * 16);
        }

        // Articulated head grazing (cows & sheep drop head down to eat grass patches and chew!)
        if (o.animB) {
          const targetHeadPitch = isGraze
            ? (c.kind === 'cow' ? 0.92 : 0.85) + Math.sin(time * 9.5 + c.id) * 0.12
            : isMoving
              ? Math.sin(c.anim * 1.85) * 0.08
              : Math.sin(c.breathPhase * 0.7) * 0.05;
          o.animB.rotation.x += (targetHeadPitch - o.animB.rotation.x) * Math.min(1, dt * 9);
          o.animB.rotation.y = isGraze ? Math.sin(time * 3.8 + c.id) * 0.18 : 0;
        } else {
          o.animA.rotation.x = isGraze ? 0.18 + Math.sin(time * 6 + c.id) * 0.08 : 0;
        }

        // Articulated tail swishing
        if (o.tail) {
          const tailSpd = c.kind === 'cat' ? (isMoving ? 6.5 : 3.2) : 2.8;
          const tailAmp = c.kind === 'cat' ? 0.42 : 0.24;
          o.tail.rotation.y = Math.sin(time * tailSpd + c.id * 1.7) * tailAmp;
          o.tail.rotation.x = c.kind === 'cat' && isMoving ? 0.22 : 0;
        }

        if (o.gltf?.mixer) {
          this.gltfBank.setAnimState(o.gltf, isMoving ? 'move' : 'idle', dt, isMoving ? Math.max(0.65, Math.min(2.2, cSpd / 28)) : 1.0);
        }
      }
    }

    this.wildlands.finish();

    // 4. Ground Heroes (FIXED! Layered upper/lower-body 360° aiming + socket sync!)
    for (const h of heroes) {
      if (h.x < camX - 48 || h.x > camX + logicalW + 48 || h.y < camY - 56 || h.y > camY + logicalH + 56) continue;
      const o = this.acquire(this.heroPools, h.characterClass, () => this.buildHero(h.characterClass));
      this.ensureGltfAttached(o);
      this.activeHeroes.set(h.id, o);
      count++;
      o.root.position.set(h.x - camX, -(h.y - camY), depthZ(h.y));
      shadows.add(o.shadow);

      const spd = h.speed ?? (h.moving ? 84 : 0);
      const isActuallyMoving = spd > 4;
      const aimAng = h.aimAngle ?? h.angle;
      const aimActive = !!h.aimActive;
      const solved = ThreeWorldManager.solveHeroAimPose(h.angle, aimAng, aimActive, isActuallyMoving);

      let hy = this.heroYawCache.get(h.id);
      if (!hy) {
        hy = {
          x: h.x,
          y: h.y,
          yaw: solved.wantLower,
          torsoTwist: solved.wantTorso,
          aimYaw: solved.aimYaw,
          isBackpedal: solved.isBackpedal,
          weaponDx: Math.cos(aimAng) * 10,
          weaponDy: -10 + Math.sin(aimAng) * 8,
          hasSocket: false
        };
        this.heroYawCache.set(h.id, hy);
      }
      const lowerRate = aimActive ? 22 : 16;
      const diff = Math.atan2(Math.sin(solved.wantLower - hy.yaw), Math.cos(solved.wantLower - hy.yaw));
      hy.yaw = Math.atan2(
        Math.sin(hy.yaw + diff * Math.min(1, dt * lowerRate)),
        Math.cos(hy.yaw + diff * Math.min(1, dt * lowerRate))
      );
      const twistTarget = o.v2Rig?.upperBody ? solved.wantTorso : 0;
      hy.torsoTwist += (twistTarget - hy.torsoTwist) * Math.min(1, dt * 26);
      // Fallback for non-V2 meshes without separate upper body: orient whole rig to aimYaw when aiming
      if (!o.v2Rig?.upperBody && aimActive) {
        const aimDiff = Math.atan2(Math.sin(solved.aimYaw - hy.yaw), Math.cos(solved.aimYaw - hy.yaw));
        hy.yaw = Math.atan2(
          Math.sin(hy.yaw + aimDiff * Math.min(1, dt * 24)),
          Math.cos(hy.yaw + aimDiff * Math.min(1, dt * 24))
        );
      }
      hy.aimYaw = solved.aimYaw;
      hy.isBackpedal = solved.isBackpedal;
      hy.x = h.x;
      hy.y = h.y;

      if (o.animA) {
        o.animA.rotation.order = 'YXZ';
        o.animA.rotation.y = hy.yaw;
        // Real speed-scaled forward/backpedal momentum lean, turn banking & Phase 3 cast anticipation/punch!
        const castP = h.castPose ?? 0;
        const castLean = castP > 0 ? Math.sin(castP * Math.PI) * 0.24 - (castP > 0.72 ? 0.14 : 0) : 0;
        const leanSign = solved.isBackpedal ? -0.55 : 1.0;
        const targetPitch = (isActuallyMoving ? Math.min(0.20, spd / 720) * leanSign : 0) + castLean;
        const targetBank = isActuallyMoving ? Math.max(-0.14, Math.min(0.14, -diff * 0.28)) : 0;
        o.animA.rotation.x += (targetPitch - o.animA.rotation.x) * Math.min(1, dt * 14);
        o.animA.rotation.z += (targetBank - o.animA.rotation.z) * Math.min(1, dt * 12);
        const bob = isActuallyMoving && !o.gltf?.mixer && !o.v2Rig?.mixer ? Math.abs(Math.sin(h.anim * 2.2)) * 1.6 : 0;
        o.animA.position.y = bob + (castP > 0 ? Math.sin(castP * Math.PI) * 2.0 : 0);
        const squash = castP > 0 ? 1 + Math.sin(castP * Math.PI) * 0.08 : 1;
        o.animA.scale.set((h.scaleX ?? 1) * squash, (h.scaleY ?? 1) * (1 - (squash - 1) * 0.5), 1);
      }
      if (o.v2Rig && this.v2Loader) {
        const nextSkin = h.skinTier ?? 'common';
        if (o.v2Rig.activeSkin !== nextSkin && o.v2Spec) {
          void this.v2Loader.applySkin(o.v2Rig, o.v2Spec, nextSkin);
        }
        this.v2Loader.setLodLevel(o.v2Rig, ultraSmooth ? 2 : mobileMode && h.id !== 'local_player' ? 1 : 0);
        const isAttacking = (h.recoil && h.recoil > 0.04) || (h.castPose && h.castPose > 0.04);
        const v2State = isAttacking
          ? (h.castAnim ?? 'attack_1')
          : !isActuallyMoving
          ? 'idle'
          : spd < 105
          ? 'walk'
          : 'run';
        const dirSign = solved.isBackpedal && (v2State === 'walk' || v2State === 'run') ? -1 : 1;
        const v2Scale =
          isAttacking
            ? 1.28
            : v2State === 'walk'
            ? dirSign * Math.max(0.52, Math.min(1.58, spd / 62))
            : v2State === 'run'
            ? dirSign * Math.max(0.95, Math.min(2.65, spd / 86))
            : 1.0;
        this.v2Loader.updateAnim(o.v2Rig, v2State, dt, v2Scale);
        // Apply anatomical upper-body aiming twist + cape wind/momentum sway AFTER mixer update!
        const capeSwayX = isActuallyMoving ? Math.min(0.28, spd / 420) + Math.sin(time * 7.5 + h.anim) * 0.06 : Math.sin(time * 2.4) * 0.04;
        const capeSwayY = -hy.torsoTwist * 0.35 + Math.max(-0.22, Math.min(0.22, -diff * 0.4));
        this.v2Loader.applyUpperBodyAim(o.v2Rig, hy.torsoTwist, solved.wantHead, capeSwayX, capeSwayY);
        if (this.v2Loader.getWeaponSocketLocalOffset(o.v2Rig, o.root, this.tmpSocketVec)) {
          hy.weaponDx = this.tmpSocketVec.x;
          hy.weaponDy = -this.tmpSocketVec.y;
          hy.hasSocket = true;
        }
      } else if (o.gltf?.mixer) {
        const animState = h.recoil && h.recoil > 0.05 ? 'attack' : isActuallyMoving ? 'move' : 'idle';
        const moveScale = isActuallyMoving ? Math.max(0.55, Math.min(2.5, spd / 72)) : 1.0;
        this.gltfBank.setAnimState(o.gltf, animState, dt, animState === 'attack' ? 1.25 : moveScale);
      }
      if (o.animB) {
        // Floating Support crystal crest
        o.animB.rotation.y = time * 2.5;
        o.animB.position.y = 20.5 + Math.sin(time * 4) * 1.3;
      }
      if (o.legs && !o.gltf && !o.v2Rig) {
        const str = h.moving ? Math.sin(h.anim * 2.2) * 0.65 : 0;
        o.legs[0].rotation.x = str;
        o.legs[1].rotation.x = -str;
      }
      if (o.ring && o.ringMat) {
        if (h.outlineColor) {
          o.ringMat.color.set(h.outlineColor);
          o.ringMat.opacity = 0.85;
        } else if (h.hasWard && h.wardColor) {
          o.ringMat.color.setHex(h.wardColor);
          o.ringMat.opacity = 0.72;
        } else {
          o.ringMat.opacity = 0;
        }
      }
      if (o.extraRing && o.extraRingMat) {
        if (h.hasInvuln) {
          o.extraRingMat.color.setHex(0xfde047);
          o.extraRingMat.opacity = 0.92;
        } else if (h.hasShield && h.shieldColor) {
          o.extraRingMat.color.setHex(h.shieldColor);
          o.extraRingMat.opacity = 0.78;
        } else if (h.pvpProtected) {
          o.extraRingMat.color.setHex(0x5ae6ff);
          o.extraRingMat.opacity = 0.78;
        } else {
          o.extraRingMat.opacity = 0;
        }
      }
      if (o.mats && o.baseOp && o.baseEm) {
        const op = h.opacity ?? 1;
        for (let i = 0; i < o.mats.length; i++) {
          const nextTr = op < 0.99 || o.baseOp[i] < 0.99;
          if (o.mats[i].transparent !== nextTr) o.mats[i].transparent = nextTr;
          o.mats[i].opacity = o.baseOp[i] * op;
          o.mats[i].emissiveIntensity = h.hitFlash ? Math.max(o.baseEm[i], 1.8) : o.baseEm[i];
        }
      }
    }

    // 5. Autonomous Summons (all 18 races with GLB models!)
    const maxSum = mobileMode ? 12 : 24;
    let sumCount = 0;
    for (const s of summons) {
      if (sumCount >= maxSum) break;
      if (s.x < camX - 40 || s.x > camX + logicalW + 40 || s.y < camY - 40 || s.y > camY + logicalH + 40) continue;
      const o = this.acquire(this.summonPools, s.skillId, () => this.buildSummon(s.skillId));
      this.ensureGltfAttached(o);
      this.activeSummons.set(s.id, o);
      sumCount++;
      count++;
      o.root.position.set(s.x - camX, -(s.y - camY), depthZ(s.y));
      shadows.add(o.shadow);
      if (o.animA) {
        o.animA.rotation.y = s.facing < 0 ? -Math.PI / 2 : Math.PI / 2;
        o.animA.position.y = Math.sin(time * 5 + s.anim) * 1.4;
      }
      if (o.gltf?.mixer) {
        this.gltfBank.setAnimState(o.gltf, 'move', dt);
      }
      if (o.wings && o.wings.length === 2) {
        const fl = Math.sin(time * 8 + s.anim) * 0.45;
        o.wings[0].rotation.z = fl;
        o.wings[1].rotation.z = -fl;
      }
      if (o.mats && o.baseEm) {
        const op = s.opacity ?? 1;
        for (let i = 0; i < o.mats.length; i++) {
          o.mats[i].emissiveIntensity = s.hitFlash ? 1.9 : o.baseEm[i];
          if (o.baseOp && op < 0.99) {
            o.mats[i].transparent = true;
            o.mats[i].opacity = o.baseOp[i] * op;
          }
        }
      }
    }

    return count;
  }

  /** Compute anatomically clamped lower-body yaw + upper-body twist so weapon always points at aimAngle without 180° torso twisting. */
  private static solveHeroAimPose(
    moveAngle: number,
    aimAngle: number,
    aimActive: boolean,
    isMoving: boolean
  ): { wantLower: number; wantTorso: number; wantHead: number; isBackpedal: boolean; aimYaw: number } {
    const moveYaw = Math.atan2(Math.cos(moveAngle), Math.sin(moveAngle));
    const aimYaw = Math.atan2(Math.cos(aimAngle), Math.sin(aimAngle));
    if (!aimActive) {
      return { wantLower: moveYaw, wantTorso: 0, wantHead: 0, isBackpedal: false, aimYaw };
    }
    if (!isMoving) {
      return { wantLower: aimYaw, wantTorso: 0, wantHead: 0, isBackpedal: false, aimYaw };
    }
    const delta = Math.atan2(Math.sin(aimYaw - moveYaw), Math.cos(aimYaw - moveYaw));
    const MAX_TORSO_TWIST = 1.05; // ~60 deg anatomical upper-body rotation limit
    if (Math.abs(delta) <= MAX_TORSO_TWIST) {
      return { wantLower: moveYaw, wantTorso: delta, wantHead: 0, isBackpedal: false, aimYaw };
    }
    const backDelta = Math.atan2(Math.sin(moveYaw + Math.PI - aimYaw), Math.cos(moveYaw + Math.PI - aimYaw));
    if (Math.abs(backDelta) <= 0.96) {
      // Backpedaling while shooting behind: hips orient toward target, torso adds <=24 deg, legs stride in reverse
      const wantLower = Math.atan2(Math.sin(aimYaw + backDelta * 0.42), Math.cos(aimYaw + backDelta * 0.42));
      const wantTorso = Math.max(-0.68, Math.min(0.68, Math.atan2(Math.sin(aimYaw - wantLower), Math.cos(aimYaw - wantLower))));
      return { wantLower, wantTorso, wantHead: 0, isBackpedal: true, aimYaw };
    }
    // Sharp perpendicular strafe: hips turn part-way toward target, torso adds ~30 deg
    const sign = delta >= 0 ? 1 : -1;
    const wantLower = Math.atan2(Math.sin(aimYaw - sign * 0.52), Math.cos(aimYaw - sign * 0.52));
    return { wantLower, wantTorso: sign * 0.52, wantHead: 0, isBackpedal: false, aimYaw };
  }

  /**
   * Synchronously align a hero rig and sample its animated weapon socket right before projectile spawn.
   * Eliminates any 1-frame delay between sudden aim changes, animation pose, and projectile release.
   */
  syncHeroAimImmediate(
    heroId: string,
    moveAngle: number,
    aimAngle: number,
    aimActive: boolean,
    isMoving: boolean,
    castAnim?: 'attack_1' | 'attack_2' | 'cast' | null
  ): { dx: number; dy: number; hasSocket: boolean } | null {
    const o = this.activeHeroes.get(heroId);
    if (!o) return null;
    const solved = ThreeWorldManager.solveHeroAimPose(moveAngle, aimAngle, aimActive, isMoving);
    let hy = this.heroYawCache.get(heroId);
    if (!hy) {
      hy = {
        x: 0, y: 0, yaw: solved.wantLower, torsoTwist: solved.wantTorso,
        aimYaw: solved.aimYaw, isBackpedal: solved.isBackpedal,
        weaponDx: Math.cos(aimAngle) * 10, weaponDy: -10 + Math.sin(aimAngle) * 8, hasSocket: false
      };
      this.heroYawCache.set(heroId, hy);
    } else {
      hy.yaw = solved.wantLower;
      hy.torsoTwist = solved.wantTorso;
      hy.aimYaw = solved.aimYaw;
      hy.isBackpedal = solved.isBackpedal;
    }
    if (o.animA) {
      o.animA.rotation.order = 'YXZ';
      o.animA.rotation.y = hy.yaw;
    }
    if (o.v2Rig && this.v2Loader) {
      if (castAnim) {
        this.v2Loader.updateAnim(o.v2Rig, castAnim, 0.016, 1.25);
      }
      this.v2Loader.applyUpperBodyAim(o.v2Rig, hy.torsoTwist, solved.wantHead, 0, 0);
      if (this.v2Loader.getWeaponSocketLocalOffset(o.v2Rig, o.root, this.tmpSocketVec)) {
        hy.weaponDx = this.tmpSocketVec.x;
        hy.weaponDy = -this.tmpSocketVec.y;
        hy.hasSocket = true;
        return { dx: hy.weaponDx, dy: hy.weaponDy, hasSocket: true };
      }
    }
    return { dx: Math.cos(aimAngle) * 10, dy: -10 + Math.sin(aimAngle) * 8, hasSocket: false };
  }

  getHeroWeaponSocketWorldOffset(heroId: string): { dx: number; dy: number; hasSocket: boolean } | null {
    const hy = this.heroYawCache.get(heroId);
    if (!hy) return null;
    return { dx: hy.weaponDx, dy: hy.weaponDy, hasSocket: hy.hasSocket };
  }

  getHeroAimDebugState(heroId: string): HeroAimDebugState | null {
    const hy = this.heroYawCache.get(heroId);
    if (!hy) return null;
    const eff = Math.atan2(Math.sin(hy.yaw + hy.torsoTwist), Math.cos(hy.yaw + hy.torsoTwist));
    return {
      lowerYaw: hy.yaw,
      aimYaw: hy.aimYaw,
      torsoTwist: hy.torsoTwist,
      effectiveWeaponYaw: eff,
      isBackpedal: hy.isBackpedal,
      weaponDx: hy.weaponDx,
      weaponDy: hy.weaponDy,
      hasSocket: hy.hasSocket
    };
  }

  destroy() {
    this.wildlands.destroy();
    this.waterRenderer.destroy();
    for (const map of [this.propPools, this.critterPools, this.hazardPools, this.heroPools, this.summonPools]) {
      for (const list of map.values()) {
        for (const item of list) {
          this.scene.remove(item.root);
          if (item.gltf) this.gltfBank.disposeInstance(item.gltf);
          if (item.gltfAlt) this.gltfBank.disposeInstance(item.gltfAlt);
          if (item.v2Rig && this.v2Loader) this.v2Loader.disposeInstance(item.v2Rig);
          if (!item.v2Rig) item.mats?.forEach((m) => m.dispose());
        }
      }
      map.clear();
    }
    this.sharedMats.forEach((m) => m.dispose());
    this.geoTrunk.dispose();
    this.geoOakTrunk.dispose();
    this.geoDeadTrunk.dispose();
    this.geoRockA.dispose();
    this.geoRockB.dispose();
    this.geoBeamUnit.dispose();
    this.geoImpactOrb.dispose();
    this.geoLightPoolUnit.dispose();
    this.geoLightConeUnit.dispose();
  }
}
