import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

export type V2SkinTier = 'common' | 'rare' | 'legendary';

export type V2PlayerGearSlot =
  | 'head'
  | 'hair'
  | 'chest'
  | 'gloves'
  | 'legs'
  | 'boots'
  | 'cape'
  | 'weapon'
  | 'offhand';

export type V2BodyUnderLayer =
  | 'body_torso'
  | 'body_hands'
  | 'body_legs'
  | 'body_feet';

export type V2AnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'attack_1'
  | 'attack_2'
  | 'cast'
  | 'hit'
  | 'death';

export interface V2PbrMapPaths {
  baseColor?: string;
  normal?: string;
  orm?: string; // Packed R:AO, G:Roughness, B:Metallic
  emissive?: string;
}

export interface V2UnitSpec {
  id: 'player_damage_dealer' | 'player_support' | 'barrow_skeleton' | 'void_boss' | 'elite_boss';
  enabled: boolean;
  lodPaths: {
    lod0: string;
    lod1?: string;
    lod2?: string;
  };
  targetHeight: number;
  yawOffset?: number;
  targetSkinMaterial?: string; // Apply external skin maps ONLY to this named material slot
  skinMaps: Partial<Record<V2SkinTier, V2PbrMapPaths>>;
}

export const V2_VERTICAL_SLICE_SPECS: Record<V2UnitSpec['id'], V2UnitSpec> = {
  player_damage_dealer: {
    id: 'player_damage_dealer',
    enabled: true,
    lodPaths: { lod0: 'forge/player_damage_dealer.glb' },
    targetHeight: 24.5,
    yawOffset: 0,
    skinMaps: {}
  },
  player_support: {
    id: 'player_support',
    enabled: true,
    lodPaths: { lod0: 'forge/player_support.glb' },
    targetHeight: 24.5,
    yawOffset: 0,
    skinMaps: {}
  },
  barrow_skeleton: {
    id: 'barrow_skeleton',
    enabled: true,
    lodPaths: { lod0: 'forge/barrow_skeleton.glb' },
    targetHeight: 21.0,
    yawOffset: 0,
    skinMaps: {}
  },
  void_boss: {
    id: 'void_boss',
    enabled: true,
    lodPaths: { lod0: 'forge/void_boss.glb' },
    targetHeight: 35.0,
    yawOffset: 0,
    skinMaps: {}
  },
  elite_boss: {
    id: 'elite_boss',
    enabled: true,
    lodPaths: { lod0: 'forge/elite_boss.glb' },
    targetHeight: 32.0,
    yawOffset: 0,
    skinMaps: {}
  }
};

/** Body under-layer automatically hidden when the matching armor slot is equipped (prevents clipping). */
const ARMOR_HIDES_BODY: Partial<Record<V2PlayerGearSlot, V2BodyUnderLayer>> = {
  chest: 'body_torso',
  gloves: 'body_hands',
  legs: 'body_legs',
  boots: 'body_feet'
};

const DEFAULT_PLAYER_EQUIP: Record<V2PlayerGearSlot, boolean> = {
  head: true,
  hair: true,
  chest: true,
  gloves: true,
  legs: true,
  boots: true,
  cape: true,
  weapon: true,
  offhand: true
};

const ANIM_CLIP_REGEX: Record<V2AnimState, RegExp> = {
  idle: /^idle$|idle|stand|breath/i,
  walk: /^walk$|walk/i,
  run: /^run$|run|sprint/i,
  attack_1: /^attack_1$|attack.?1|slash|swing|attack/i,
  attack_2: /^attack_2$|attack.?2|heavy|strike/i,
  cast: /^cast$|cast|spell/i,
  hit: /^hit$|hit|stagger|hurt|react/i,
  death: /^death$|death|die/i
};

function resolveAssetUrl(relPath: string): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  const normBase = base.endsWith('/') ? base : `${base}/`;
  return `${normBase}models/${relPath.replace(/^\/+/, '')}`;
}

export interface V2RigInstance {
  specId: V2UnitSpec['id'];
  root: THREE.Group;
  lod: THREE.LOD;
  gearMeshes: Partial<Record<V2PlayerGearSlot, THREE.Object3D[]>>;
  bodyMeshes: Partial<Record<V2BodyUnderLayer, THREE.Object3D[]>>;
  materials: THREE.MeshStandardMaterial[];
  baseColors: number[];
  baseEmissive: number[];
  baseEmissiveColors: number[];
  baseOpacity: number[];
  baseMetalness: number[];
  baseRoughness: number[];
  mixer: THREE.AnimationMixer | null;
  actions: Partial<Record<V2AnimState, THREE.AnimationAction>>;
  activeState: V2AnimState | null;
  activeSkin: V2SkinTier;
  upperBody: THREE.Object3D | null;
  headPart: THREE.Object3D | null;
  capePart: THREE.Object3D | null;
  weaponHand: THREE.Object3D | null;
  weaponTipLocal: THREE.Vector3;
}

interface CachedTemplate {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  baseHeight: number;
  minY: number;
  centerX: number;
  centerZ: number;
}

export class ThreeV2AssetLoader {
  private gltfLoader = new GLTFLoader();
  private texLoader = new THREE.TextureLoader();
  private gltfCache = new Map<string, CachedTemplate>();
  private texCache = new Map<string, THREE.Texture>();
  private inflight = new Map<string, Promise<void>>();
  private failed = new Set<string>();

  preload(spec: V2UnitSpec) {
    if (!spec.enabled) return;
    this.loadGltf(spec.lodPaths.lod0);
    if (spec.lodPaths.lod1) this.loadGltf(spec.lodPaths.lod1);
    if (spec.lodPaths.lod2) this.loadGltf(spec.lodPaths.lod2);
  }

  private loadGltf(relPath: string) {
    if (this.gltfCache.has(relPath) || this.inflight.has(relPath) || this.failed.has(relPath)) return;
    const p = this.gltfLoader
      .loadAsync(resolveAssetUrl(relPath))
      .then((gltf) => {
        const scene = gltf.scene;
        scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(scene);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.frustumCulled = false;
            const geo = mesh.geometry;
            if (geo && geo.attributes.uv && !geo.attributes.uv1) {
              geo.setAttribute('uv1', geo.attributes.uv);
            }
          }
        });

        this.gltfCache.set(relPath, {
          scene,
          animations: gltf.animations ?? [],
          baseHeight: size.y > 0.001 ? size.y : 1,
          minY: Number.isFinite(box.min.y) ? box.min.y : 0,
          centerX: Number.isFinite(center.x) ? center.x : 0,
          centerZ: Number.isFinite(center.z) ? center.z : 0
        });
      })
      .catch((err) => {
        console.warn('[ThreeV2AssetLoader] failed to load', relPath, err);
        this.failed.add(relPath);
      })
      .finally(() => this.inflight.delete(relPath));
    this.inflight.set(relPath, p);
  }

  private getTexture(relPath: string, isColor: boolean): Promise<THREE.Texture | null> {
    const existing = this.texCache.get(relPath);
    if (existing) return Promise.resolve(existing);
    if (this.failed.has(relPath)) return Promise.resolve(null);
    return this.texLoader
      .loadAsync(resolveAssetUrl(relPath))
      .then((tex) => {
        tex.flipY = false; // glTF UV convention
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = 4;
        this.texCache.set(relPath, tex);
        return tex;
      })
      .catch(() => {
        this.failed.add(relPath);
        return null;
      });
  }

  tryCreateRig(spec: V2UnitSpec, initialSkin: V2SkinTier = 'common'): V2RigInstance | null {
    if (!spec.enabled) return null;
    const lod0Tpl = this.gltfCache.get(spec.lodPaths.lod0);
    if (!lod0Tpl) {
      this.preload(spec);
      return null;
    }

    const root = new THREE.Group();
    const lod = new THREE.LOD();
    lod.autoUpdate = false;
    root.add(lod);

    const gearMeshes: V2RigInstance['gearMeshes'] = {};
    const bodyMeshes: V2RigInstance['bodyMeshes'] = {};
    const materials: THREE.MeshStandardMaterial[] = [];
    const baseColors: number[] = [];
    const baseEmissive: number[] = [];
    const baseEmissiveColors: number[] = [];
    const baseOpacity: number[] = [];
    const baseMetalness: number[] = [];
    const baseRoughness: number[] = [];

    const addLevel = (tpl: CachedTemplate, distance: number, captureSlots: boolean): THREE.Group => {
      const cloned = cloneSkinned(tpl.scene) as THREE.Group;
      const sc = spec.targetHeight / Math.max(0.001, tpl.baseHeight);
      cloned.scale.setScalar(sc);
      cloned.position.set(-tpl.centerX * sc, -tpl.minY * sc, -tpl.centerZ * sc);
      if (spec.yawOffset) cloned.rotation.y = spec.yawOffset;

      cloned.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.frustumCulled = false;
          const cloneOne = (m: THREE.Material) => {
            const cm = m.clone() as THREE.MeshStandardMaterial;
            if ('envMapIntensity' in cm) cm.envMapIntensity = 1.25;
            if (cm.side !== THREE.DoubleSide && /cape|shroud|loin|mail/i.test(cm.name || obj.name)) {
              cm.side = THREE.DoubleSide;
            }
            materials.push(cm);
            baseColors.push(cm.color ? cm.color.getHex() : 0xffffff);
            baseEmissive.push(cm.emissiveIntensity ?? 0);
            baseEmissiveColors.push(cm.emissive ? cm.emissive.getHex() : 0x000000);
            baseOpacity.push(cm.opacity ?? 1);
            baseMetalness.push(cm.metalness ?? 0);
            baseRoughness.push(cm.roughness ?? 0.6);
            return cm;
          };
          mesh.material = Array.isArray(mesh.material)
            ? mesh.material.map(cloneOne)
            : cloneOne(mesh.material);
        }

        if (!captureSlots) return;
        const lower = obj.name.toLowerCase();
        for (const bodyKey of Object.values(ARMOR_HIDES_BODY)) {
          if (bodyKey && lower.includes(bodyKey)) {
            (bodyMeshes[bodyKey] ??= []).push(obj);
          }
        }
        const gearKeys: V2PlayerGearSlot[] = [
          'head', 'hair', 'chest', 'gloves', 'legs', 'boots', 'cape', 'weapon', 'offhand'
        ];
        for (const g of gearKeys) {
          if (lower === g || lower.startsWith(`${g}_`) || lower.endsWith(`_${g}`)) {
            (gearMeshes[g] ??= []).push(obj);
          }
        }
      });

      const wrap = new THREE.Group();
      wrap.add(cloned);
      lod.addLevel(wrap, distance);
      return cloned;
    };

    const primaryClone = addLevel(lod0Tpl, 0, true);
    const lod1Tpl = spec.lodPaths.lod1 ? this.gltfCache.get(spec.lodPaths.lod1) : undefined;
    const lod2Tpl = spec.lodPaths.lod2 ? this.gltfCache.get(spec.lodPaths.lod2) : undefined;
    if (lod1Tpl) addLevel(lod1Tpl, 190, false);
    if (lod2Tpl) addLevel(lod2Tpl, 380, false);

    let mixer: THREE.AnimationMixer | null = null;
    const actions: V2RigInstance['actions'] = {};
    if (lod0Tpl.animations.length > 0) {
      mixer = new THREE.AnimationMixer(primaryClone);
      const states: V2AnimState[] = ['idle', 'walk', 'run', 'attack_1', 'attack_2', 'cast', 'hit', 'death'];
      for (const st of states) {
        const clip = lod0Tpl.animations.find((c) => ANIM_CLIP_REGEX[st].test(c.name));
        if (!clip) continue;
        const act = mixer.clipAction(clip);
        if (st === 'attack_1' || st === 'attack_2' || st === 'cast' || st === 'hit') {
          act.setLoop(THREE.LoopOnce, 1);
          act.clampWhenFinished = false;
        } else if (st === 'death') {
          act.setLoop(THREE.LoopOnce, 1);
          act.clampWhenFinished = true;
        }
        actions[st] = act;
      }
      if (actions.idle) actions.idle.play();
    }

    let upperBody: THREE.Object3D | null = null;
    let headPart: THREE.Object3D | null = null;
    let capePart: THREE.Object3D | null = null;
    let weaponTipNode: THREE.Object3D | null = null;
    let weaponHand: THREE.Object3D | null = null;
    primaryClone.traverse((obj) => {
      const n = obj.name || '';
      if (!upperBody && /^Cuirass/i.test(n)) upperBody = obj;
      if (!headPart && /^Visor/i.test(n)) headPart = obj;
      if (!capePart && /^Cape/i.test(n)) capePart = obj;
      if (!weaponTipNode && /^WeaponTip/i.test(n)) weaponTipNode = obj;
      if (/^Bracer/i.test(n)) {
        const parent = obj.parent;
        // Right arm (s == +1 in art/build.py) carries the weapon at Pauldron x > 0
        if (!weaponHand || (parent && parent.position.x > 0)) {
          weaponHand = obj;
        }
      }
    });
    const weaponTipLocal = weaponTipNode ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(0, -3.0, 11.2);
    if (weaponTipNode) weaponHand = weaponTipNode;

    const inst: V2RigInstance = {
      specId: spec.id,
      root,
      lod,
      gearMeshes,
      bodyMeshes,
      materials,
      baseColors,
      baseEmissive,
      baseEmissiveColors,
      baseOpacity,
      baseMetalness,
      baseRoughness,
      mixer,
      actions,
      activeState: actions.idle ? 'idle' : null,
      activeSkin: initialSkin,
      upperBody,
      headPart,
      capePart,
      weaponHand,
      weaponTipLocal
    };

    if (spec.id === 'player_damage_dealer' || spec.id === 'player_support') {
      this.setEquippedSlots(inst, DEFAULT_PLAYER_EQUIP);
    }
    this.setLodLevel(inst, 0);
    void this.applySkin(inst, spec, initialSkin);
    return inst;
  }

  /** Explicit LOD selector (avoids OrthographicCamera corner-distance falsely forcing LOD2!). */
  setLodLevel(inst: V2RigInstance, level: 0 | 1 | 2) {
    const maxIdx = Math.max(0, inst.lod.levels.length - 1);
    const idx = Math.min(level, maxIdx);
    for (let i = 0; i < inst.lod.levels.length; i++) {
      inst.lod.levels[i].object.visible = i === idx;
    }
  }

  /** Toggle modular armor visibility and auto-hide covered body_* meshes to eliminate clipping. */
  setEquippedSlots(inst: V2RigInstance, equipped: Partial<Record<V2PlayerGearSlot, boolean>>) {
    for (const [slot, meshes] of Object.entries(inst.gearMeshes) as [V2PlayerGearSlot, THREE.Object3D[]][]) {
      const vis = Boolean(equipped[slot]);
      for (const m of meshes) m.visible = vis;
      const bodyKey = ARMOR_HIDES_BODY[slot];
      if (bodyKey && inst.bodyMeshes[bodyKey]) {
        for (const bm of inst.bodyMeshes[bodyKey]!) bm.visible = !vis;
      }
    }
  }

  /** Runtime Step 6 per-material-slot PBR skin switcher (common / rare / legendary). */
  async applySkin(inst: V2RigInstance, spec: V2UnitSpec, tier: V2SkinTier) {
    inst.activeSkin = tier;

    // 1. Apply external PBR maps ONLY to the target named material slot (never stomps leather/skin/wood!)
    const maps = spec.skinMaps[tier];
    if (maps && spec.targetSkinMaterial) {
      const [baseColor, normal, orm, emissive] = await Promise.all([
        maps.baseColor ? this.getTexture(maps.baseColor, true) : Promise.resolve(null),
        maps.normal ? this.getTexture(maps.normal, false) : Promise.resolve(null),
        maps.orm ? this.getTexture(maps.orm, false) : Promise.resolve(null),
        maps.emissive ? this.getTexture(maps.emissive, true) : Promise.resolve(null)
      ]);
      for (let i = 0; i < inst.materials.length; i++) {
        const mat = inst.materials[i];
        if (!mat.name.includes(spec.targetSkinMaterial)) continue;
        if (baseColor) mat.map = baseColor;
        if (normal) mat.normalMap = normal;
        if (orm) {
          mat.aoMap = orm;
          mat.roughnessMap = orm;
          mat.metalnessMap = orm;
        }
        if (emissive && tier === 'legendary') {
          mat.emissiveMap = emissive;
          mat.emissive.setHex(0xff7722);
          mat.emissiveIntensity = 1.05;
          inst.baseEmissive[i] = 1.05;
          inst.baseEmissiveColors[i] = 0xff7722;
        } else {
          mat.emissiveMap = null;
          mat.emissive.setHex(inst.baseEmissiveColors[i]);
          mat.emissiveIntensity = 0;
          inst.baseEmissive[i] = 0;
        }
        mat.needsUpdate = true;
      }
    }

    // 2. Clean per-material tier tuning for armor, cloak & eye embers
    for (let i = 0; i < inst.materials.length; i++) {
      const mat = inst.materials[i];
      const name = mat.name || '';
      if (name.includes('Forge')) {
        mat.color.setHex(tier === 'legendary' ? 0xffcd8b : tier === 'rare' ? 0xaddcff : 0xffffff);
        mat.metalness = tier === 'common' ? inst.baseMetalness[i] : 0.45;
        mat.emissive.setHex(tier === 'legendary' ? 0x562108 : tier === 'rare' ? 0x102548 : 0);
        mat.emissiveIntensity = tier === 'common' ? 0 : 0.32;
        inst.baseEmissive[i] = mat.emissiveIntensity;
        inst.baseEmissiveColors[i] = mat.emissive.getHex();
      } else if (spec.id === 'barrow_skeleton') {
        if (name.includes('Mat_EyeEmber')) {
          const hex = tier === 'legendary' ? 0xff5a1f : tier === 'rare' ? 0x67e8f9 : 0x4fd1c5;
          const emI = tier === 'legendary' ? 3.2 : tier === 'rare' ? 2.8 : 2.2;
          mat.color.setHex(hex);
          mat.emissive.setHex(hex);
          mat.emissiveIntensity = emI;
          inst.baseEmissive[i] = emI;
          inst.baseEmissiveColors[i] = hex;
        } else if (name.includes('Mat_RustedIron')) {
          mat.color.setHex(tier === 'legendary' ? 0x5c3e33 : tier === 'rare' ? 0x7b96ad : inst.baseColors[i]);
          mat.metalness = tier === 'common' ? inst.baseMetalness[i] : 0.78;
        }
      } else if (spec.id === 'player_damage_dealer' || spec.id === 'player_support') {
        if (name.includes('Mat_DarkSteel') || name.includes('Mat_SupportSteel')) {
          mat.color.setHex(tier === 'legendary' ? 0xe5c47a : tier === 'rare' ? 0x8fb8e6 : inst.baseColors[i]);
          mat.emissive.setHex(tier === 'legendary' ? 0x70450a : 0x000000);
          mat.emissiveIntensity = tier === 'legendary' ? 0.25 : 0;
          inst.baseEmissive[i] = mat.emissiveIntensity;
          inst.baseEmissiveColors[i] = mat.emissive.getHex();
          mat.metalness = tier === 'common' ? inst.baseMetalness[i] : 0.92;
          mat.roughness = tier === 'legendary' ? 0.25 : tier === 'rare' ? 0.30 : inst.baseRoughness[i];
        } else if (name.includes('Mat_CrimsonWool')) {
          mat.color.setHex(tier === 'legendary' ? 0x9f1724 : tier === 'rare' ? 0x355c8e : inst.baseColors[i]);
        } else if (name.includes('Mat_SupportCloak')) {
          mat.color.setHex(tier === 'legendary' ? 0xd9a441 : tier === 'rare' ? 0x38bdf8 : inst.baseColors[i]);
        }
      }
    }
  }

  updateAnim(inst: V2RigInstance, state: V2AnimState, dt: number, timeScale = 1.0) {
    if (!inst.mixer) return;
    const clampedScale =
      timeScale < 0
        ? Math.max(-2.6, Math.min(-0.35, timeScale))
        : Math.max(0.35, Math.min(2.8, timeScale));
    if (inst.activeState !== state) {
      const next =
        inst.actions[state] ??
        (state === 'run' ? inst.actions.walk : undefined) ??
        (state === 'walk' ? inst.actions.run : undefined) ??
        (state === 'attack_2' ? inst.actions.attack_1 : undefined) ??
        inst.actions.idle;
      const prev = inst.activeState ? inst.actions[inst.activeState] : undefined;
      if (next && next !== prev) {
        next.reset();
        next.setEffectiveWeight(1);
        next.setEffectiveTimeScale(clampedScale);
        next.fadeIn(state === 'hit' || state === 'death' ? 0.06 : 0.14);
        next.play();
        if (prev) prev.fadeOut(0.14);
      }
      inst.activeState = state;
    } else if (inst.activeState) {
      const cur =
        inst.actions[inst.activeState] ??
        (inst.activeState === 'run' ? inst.actions.walk : undefined) ??
        (inst.activeState === 'walk' ? inst.actions.run : undefined);
      if (cur) cur.setEffectiveTimeScale(clampedScale);
    }
    inst.mixer.update(Math.min(0.08, Math.max(0, dt)));
  }

  /**
   * Apply anatomical upper-body aiming twist AFTER AnimationMixer updates so the hero's
   * torso, arms, weapon & head track the 360° aim target independently of lower-body locomotion.
   */
  applyUpperBodyAim(
    inst: V2RigInstance,
    torsoTwistYaw: number,
    headTwistYaw: number,
    capePitchExtra = 0,
    capeYawExtra = 0
  ) {
    if (inst.upperBody) {
      inst.upperBody.rotation.y += Math.max(-1.15, Math.min(1.15, torsoTwistYaw));
    }
    if (inst.headPart) {
      inst.headPart.rotation.y = Math.max(-0.55, Math.min(0.55, headTwistYaw));
    }
    if (inst.capePart) {
      inst.capePart.rotation.x += capePitchExtra;
      inst.capePart.rotation.y += capeYawExtra;
    }
  }

  /**
   * Synchronously sample the animated weapon tip position in `rootContainer` local space
   * (where +X = world +x and -Y = world +y). Calling updateMatrixWorld(true) eliminates 1-frame lag.
   */
  getWeaponSocketLocalOffset(
    inst: V2RigInstance,
    rootContainer: THREE.Object3D,
    out: THREE.Vector3
  ): boolean {
    if (!inst.weaponHand) return false;
    rootContainer.updateMatrixWorld(true);
    out.copy(inst.weaponTipLocal);
    inst.weaponHand.localToWorld(out);
    rootContainer.worldToLocal(out);
    return Number.isFinite(out.x) && Number.isFinite(out.y);
  }

  disposeInstance(inst: V2RigInstance) {
    if (inst.mixer) {
      inst.mixer.stopAllAction();
      inst.mixer = null;
    }
    for (const m of inst.materials) m.dispose();
    inst.materials.length = 0;
  }

  destroy() {
    for (const t of this.texCache.values()) t.dispose();
    this.texCache.clear();
    this.gltfCache.clear();
    this.inflight.clear();
    this.failed.clear();
  }
}
