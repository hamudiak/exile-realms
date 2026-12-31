import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

interface CachedGltf {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  baseHeight: number;
  minY: number;
  centerX: number;
  centerZ: number;
}

export interface GltfInstanceOpts {
  targetHeight: number;
  yawOffset?: number;
  cloneMaterials?: boolean;
  tint?: number;
  tintStrength?: number;
  emissive?: number;
  emissiveIntensity?: number;
  roughness?: number;
  metalness?: number;
  opacity?: number;
  doubleSide?: boolean;
  noShadow?: boolean;
  alphaTest?: number;
  windUniforms?: { uWindTime: { value: number }; uCamOffset: { value: THREE.Vector2 } };
}

export interface GltfInstance {
  path: string;
  root: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  baseOpacity: number[];
  baseEmissive: number[];
  mixer: THREE.AnimationMixer | null;
  idleAction: THREE.AnimationAction | null;
  moveAction: THREE.AnimationAction | null;
  attackAction: THREE.AnimationAction | null;
  activeState: 'idle' | 'move' | 'attack' | null;
}

function getModelUrl(relPath: string): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  const normBase = base.endsWith('/') ? base : `${base}/`;
  return `${normBase}models/${relPath.replace(/^\/+/, '')}`;
}

function normalizeGeoForMerge(
  src: THREE.BufferGeometry,
  transform: THREE.Matrix4 | null,
  keepAttrs: string[],
  vertexColor?: THREE.Color
): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  if (transform) g.applyMatrix4(transform);
  for (const name of Object.keys(g.attributes)) {
    if (!keepAttrs.includes(name)) g.deleteAttribute(name);
  }
  if (keepAttrs.includes('normal') && !g.getAttribute('normal')) g.computeVertexNormals();
  // Normalize skinIndex to Uint16Array and skinWeight to Float32Array so mergeGeometries never fails on glTF Uint8 skin indices
  const si = g.getAttribute('skinIndex');
  if (si && !(si.array instanceof Uint16Array)) {
    const arr = new Uint16Array(si.count * si.itemSize);
    for (let i = 0; i < si.count * si.itemSize; i++) arr[i] = si.array[i];
    g.setAttribute('skinIndex', new THREE.BufferAttribute(arr, si.itemSize));
  }
  const sw = g.getAttribute('skinWeight');
  if (sw && !(sw.array instanceof Float32Array)) {
    const arr = new Float32Array(sw.count * sw.itemSize);
    for (let i = 0; i < sw.count * sw.itemSize; i++) arr[i] = sw.array[i];
    g.setAttribute('skinWeight', new THREE.BufferAttribute(arr, sw.itemSize));
  }
  if (vertexColor) {
    const count = g.getAttribute('position').count;
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = vertexColor.r;
      cols[i * 3 + 1] = vertexColor.g;
      cols[i * 3 + 2] = vertexColor.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  g.morphAttributes = {};
  return g;
}

function isSimpleSolidMat(mat: THREE.Material): mat is THREE.MeshStandardMaterial {
  const m = mat as THREE.MeshStandardMaterial;
  if (!m || !m.isMeshStandardMaterial || (m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) return false;
  return (
    !m.map && !m.normalMap && !m.bumpMap && !m.roughnessMap && !m.metalnessMap && !m.aoMap && !m.emissiveMap &&
    (!m.emissive || m.emissive.getHex() === 0) &&
    !m.transparent && m.opacity >= 0.99 && m.side === THREE.FrontSide && !m.vertexColors
  );
}

/**
 * Compacts multi-primitive GLBs at load time to drastically cut draw calls with zero visual change:
 * - Merges SkinnedMeshes sharing the exact same skeleton (e.g., dire_boar_lod0: 21 draws -> 3 draws!)
 * - Merges static multi-mesh GLBs with no animations into 1-2 draws per model.
 */
function compactGltfScene(scene: THREE.Group, animations: THREE.AnimationClip[]) {
  scene.updateMatrixWorld(true);
  const animatedNodes = new Set<string>();
  for (const clip of animations) {
    for (const track of clip.tracks) {
      const nodeName = track.name.split('.')[0];
      if (nodeName) animatedNodes.add(nodeName);
    }
  }

  // 1. Compact sibling SkinnedMeshes sharing a common skeleton (never touching bones!)
  const bySkel = new Map<THREE.Skeleton, THREE.SkinnedMesh[]>();
  scene.traverse((obj) => {
    const sm = obj as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh || !sm.skeleton || sm.bindMode !== 'attached') return;
    if (sm.morphTargetInfluences?.length || Array.isArray(sm.material)) return;
    // Skip if mesh or ancestor wrapper is directly keyframed (bone tracks are fine)
    let cur: THREE.Object3D | null = sm;
    while (cur && cur !== scene) {
      if (cur.name && animatedNodes.has(cur.name)) return;
      cur = cur.parent;
    }
    let list = bySkel.get(sm.skeleton);
    if (!list) bySkel.set(sm.skeleton, (list = []));
    list.push(sm);
  });

  for (const [skeleton, meshes] of bySkel) {
    if (meshes.length < 2) continue;
    // Pick the common Armature/skeleton container parent
    const skelParent = skeleton.bones[0]?.parent ?? scene;
    skelParent.updateMatrixWorld(true);
    const invParent = skelParent.matrixWorld.clone().invert();
    const bindMatrix = meshes[0].bindMatrix.clone();
    // Only merge if all meshes share the same bindMatrix
    const sameBind = meshes.every((m) => m.bindMatrix.equals(bindMatrix));
    if (!sameBind) continue;

    const solidBucket: THREE.SkinnedMesh[] = [];
    const byMat = new Map<THREE.Material, THREE.SkinnedMesh[]>();
    for (const sm of meshes) {
      const mat = sm.material as THREE.Material;
      if (isSimpleSolidMat(mat)) solidBucket.push(sm);
      else {
        let arr = byMat.get(mat);
        if (!arr) byMat.set(mat, (arr = []));
        arr.push(sm);
      }
    }

    const toRemove = new Set<THREE.SkinnedMesh>();
    const created: THREE.SkinnedMesh[] = [];

    const mergeBucket = (bucket: THREE.SkinnedMesh[], material: THREE.Material, bakeColor: boolean) => {
      if (bucket.length < 2) return;
      const hasUv = !bakeColor && bucket.every((m) => Boolean(m.geometry.getAttribute('uv')));
      const keepAttrs = ['position', 'normal', 'skinIndex', 'skinWeight'];
      if (hasUv) keepAttrs.push('uv');
      const geos: THREE.BufferGeometry[] = [];
      for (const sm of bucket) {
        const rel = invParent.clone().multiply(sm.matrixWorld);
        const isId = rel.equals(new THREE.Matrix4());
        const col = bakeColor ? (sm.material as THREE.MeshStandardMaterial).color : undefined;
        geos.push(normalizeGeoForMerge(sm.geometry, isId ? null : rel, keepAttrs, col));
      }
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) return;
      const out = new THREE.SkinnedMesh(merged, material);
      out.frustumCulled = false;
      out.bind(skeleton, bindMatrix);
      created.push(out);
      for (const sm of bucket) toRemove.add(sm);
    };

    if (solidBucket.length >= 2) {
      let rSum = 0, mSum = 0;
      for (const sm of solidBucket) {
        const mm = sm.material as THREE.MeshStandardMaterial;
        rSum += mm.roughness;
        mSum += mm.metalness;
      }
      const vMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: rSum / solidBucket.length,
        metalness: mSum / solidBucket.length,
        envMapIntensity: 1.15
      });
      mergeBucket(solidBucket, vMat, true);
    }
    for (const [mat, bucket] of byMat) {
      mergeBucket(bucket, mat, false);
    }

    if (created.length > 0) {
      for (const sm of toRemove) {
        const parent = sm.parent;
        sm.removeFromParent();
        sm.geometry.dispose();
        if (parent && parent !== skelParent && parent !== scene && parent.children.length === 0) {
          parent.removeFromParent();
        }
      }
      for (const out of created) skelParent.add(out);
    }
  }

  // 2. Compact completely static multi-mesh GLBs (zero animations, zero skins)
  if (animations.length === 0 && bySkel.size === 0) {
    const statics: THREE.Mesh[] = [];
    scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && !m.morphTargetInfluences?.length && !Array.isArray(m.material)) {
        statics.push(m);
      }
    });
    if (statics.length >= 2) {
      const invScene = scene.matrixWorld.clone().invert();
      const solidBucket: THREE.Mesh[] = [];
      const byMat = new Map<THREE.Material, THREE.Mesh[]>();
      for (const m of statics) {
        const mat = m.material as THREE.Material;
        if (isSimpleSolidMat(mat)) solidBucket.push(m);
        else {
          let arr = byMat.get(mat);
          if (!arr) byMat.set(mat, (arr = []));
          arr.push(m);
        }
      }
      const toRemove = new Set<THREE.Mesh>();
      const created: THREE.Mesh[] = [];
      const mergeStatic = (bucket: THREE.Mesh[], material: THREE.Material, bakeColor: boolean) => {
        if (bucket.length < 2) return;
        const hasUv = !bakeColor && bucket.every((m) => Boolean(m.geometry.getAttribute('uv')));
        const keepAttrs = hasUv ? ['position', 'normal', 'uv'] : ['position', 'normal'];
        const geos: THREE.BufferGeometry[] = [];
        for (const m of bucket) {
          const rel = invScene.clone().multiply(m.matrixWorld);
          const col = bakeColor ? (m.material as THREE.MeshStandardMaterial).color : undefined;
          geos.push(normalizeGeoForMerge(m.geometry, rel, keepAttrs, col));
        }
        const merged = mergeGeometries(geos, false);
        for (const g of geos) g.dispose();
        if (!merged) return;
        const out = new THREE.Mesh(merged, material);
        out.frustumCulled = false;
        created.push(out);
        for (const m of bucket) toRemove.add(m);
      };

      if (solidBucket.length >= 2) {
        let rSum = 0, mSum = 0;
        for (const m of solidBucket) {
          const mm = m.material as THREE.MeshStandardMaterial;
          rSum += mm.roughness;
          mSum += mm.metalness;
        }
        const vMat = new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: rSum / solidBucket.length,
          metalness: mSum / solidBucket.length,
          envMapIntensity: 1.15
        });
        mergeStatic(solidBucket, vMat, true);
      }
      for (const [mat, bucket] of byMat) {
        mergeStatic(bucket, mat, false);
      }
      if (created.length > 0) {
        for (const m of toRemove) {
          m.removeFromParent();
          m.geometry.dispose();
        }
        for (const out of created) scene.add(out);
      }
    }
  }
}

export class ThreeGltfBank {
  private loader = new GLTFLoader();
  private cache = new Map<string, CachedGltf>();
  private inflight = new Map<string, Promise<void>>();
  private failed = new Set<string>();
  private variantMatCache = new Map<string, THREE.Material>();

  preload(paths: string[]) {
    for (const p of paths) this.ensureLoaded(p);
  }

  private ensureLoaded(relPath: string) {
    if (this.cache.has(relPath) || this.inflight.has(relPath) || this.failed.has(relPath)) return;
    const url = getModelUrl(relPath);
    const p = this.loader
      .loadAsync(url)
      .then((gltf) => {
        const scene = gltf.scene;
        compactGltfScene(scene, gltf.animations ?? []);
        scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(scene);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        // Fallback if skinned mesh bounds collapse weirdly in bind pose
        const baseHeight = size.y > 0.001 && Number.isFinite(size.y) ? size.y : Math.max(1, size.x, size.z);
        const minY = Number.isFinite(box.min.y) ? box.min.y : 0;
        const centerX = Number.isFinite(center.x) ? center.x : 0;
        const centerZ = Number.isFinite(center.z) ? center.z : 0;

        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.frustumCulled = false;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              const std = m as THREE.MeshStandardMaterial;
              if (std && 'envMapIntensity' in std) {
                std.envMapIntensity = 1.15;
              }
            }
          }
        });

        this.cache.set(relPath, {
          scene,
          animations: gltf.animations ?? [],
          baseHeight,
          minY,
          centerX,
          centerZ
        });
      })
      .catch((err) => {
        console.warn('[ThreeGltfBank] failed to load', relPath, err);
        this.failed.add(relPath);
      })
      .finally(() => {
        this.inflight.delete(relPath);
      });
    this.inflight.set(relPath, p);
  }

  private getSharedTintedMat(
    relPath: string,
    srcMat: THREE.Material,
    idx: number,
    opts: GltfInstanceOpts
  ): THREE.Material {
    const key = `${relPath}|${idx}|${opts.tint ?? ''}|${opts.tintStrength ?? ''}|${opts.emissive ?? ''}|${opts.emissiveIntensity ?? ''}|${opts.roughness ?? ''}|${opts.metalness ?? ''}|${opts.opacity ?? ''}|${opts.doubleSide ? 1 : 0}|${opts.alphaTest ?? ''}|${opts.windUniforms ? 1 : 0}`;
    const existing = this.variantMatCache.get(key);
    if (existing) return existing;

    const cloned = srcMat.clone();
    this.applyMaterialOverrides(cloned, opts);
    this.variantMatCache.set(key, cloned);
    return cloned;
  }

  private applyMaterialOverrides(mat: THREE.Material, opts: GltfInstanceOpts) {
    const std = mat as THREE.MeshStandardMaterial;
    if (!std) return;
    if ('envMapIntensity' in std) std.envMapIntensity = 1.15;
    if (opts.tint !== undefined && std.color) {
      const tintColor = new THREE.Color(opts.tint);
      const strength = opts.tintStrength ?? 0.65;
      std.color.lerp(tintColor, strength);
    }
    if (opts.emissive !== undefined && std.emissive) {
      std.emissive.setHex(opts.emissive);
      std.emissiveIntensity = opts.emissiveIntensity ?? 0.45;
    }
    if (opts.roughness !== undefined && 'roughness' in std) {
      std.roughness = opts.roughness;
    }
    if (opts.metalness !== undefined && 'metalness' in std) {
      std.metalness = opts.metalness;
    }
    if (opts.opacity !== undefined && opts.opacity < 0.99) {
      std.transparent = true;
      std.opacity = opts.opacity;
    }
    if (opts.doubleSide) {
      std.side = THREE.DoubleSide;
    }
    const isFoliageMat = opts.alphaTest !== undefined && /leaf|needle|spine|foliage|card/i.test(std.name || '');
    if (isFoliageMat) {
      std.alphaTest = opts.alphaTest!;
      std.transparent = false;
      std.depthWrite = true;
      std.side = THREE.DoubleSide;
    }
    if (opts.windUniforms) {
      const wu = opts.windUniforms;
      const flutterAmp = isFoliageMat ? 0.068 : 0.012;
      const bendAmp = isFoliageMat ? 0.17 : 0.085;
      std.customProgramCacheKey = () => `exile_wind_${isFoliageMat ? 'leaf' : 'bark'}`;
      std.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = wu.uWindTime;
        shader.uniforms.uCamOffset = wu.uCamOffset;
        shader.vertexShader =
          `uniform float uWindTime;\nuniform vec2 uCamOffset;\n` +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            float _wh = clamp(position.y / 4.2, 0.0, 1.35);
            vec4 _wo = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            float _wp = (_wo.x + uCamOffset.x) * 0.032 + (-_wo.y + uCamOffset.y) * 0.025;
            float _wg = sin(uWindTime * 1.45 + _wp) + 0.42 * sin(uWindTime * 2.9 + _wp * 1.7 + position.x * 0.9);
            float _wf = sin(uWindTime * 4.8 + position.x * 3.4 + position.z * 2.9 + _wp) * ${flutterAmp.toFixed(4)};
            float _wk = _wh * _wh;
            transformed.x += (_wg * ${bendAmp.toFixed(4)} + _wf) * _wk;
            transformed.z += (_wg * ${(bendAmp * 0.55).toFixed(4)} + _wf * 0.7) * _wk;`
          );
      };
      std.needsUpdate = true;
    }
  }

  isLoaded(relPath: string): boolean {
    return this.cache.has(relPath);
  }

  getCachedScene(relPath: string): THREE.Group | null {
    return this.cache.get(relPath)?.scene ?? null;
  }

  isFailed(relPath: string): boolean {
    return this.failed.has(relPath);
  }

  tryInstantiate(relPath: string, opts: GltfInstanceOpts): GltfInstance | null {
    const cached = this.cache.get(relPath);
    if (!cached) {
      this.ensureLoaded(relPath);
      return null;
    }

    const clonedScene = cloneSkinned(cached.scene) as THREE.Group;
    const scale = opts.targetHeight / Math.max(0.001, cached.baseHeight);
    clonedScene.scale.setScalar(scale);
    clonedScene.position.set(
      -cached.centerX * scale,
      -cached.minY * scale,
      -cached.centerZ * scale
    );

    const root = new THREE.Group();
    if (opts.yawOffset) {
      const rotWrap = new THREE.Group();
      rotWrap.rotation.y = opts.yawOffset;
      rotWrap.add(clonedScene);
      root.add(rotWrap);
    } else {
      root.add(clonedScene);
    }

    const materials: THREE.MeshStandardMaterial[] = [];
    const baseOpacity: number[] = [];
    const baseEmissive: number[] = [];
    const cloneMats = Boolean(opts.cloneMaterials);
    const hasOverrides =
      opts.tint !== undefined ||
      opts.emissive !== undefined ||
      opts.roughness !== undefined ||
      opts.metalness !== undefined ||
      opts.opacity !== undefined ||
      opts.doubleSide === true ||
      opts.alphaTest !== undefined ||
      opts.windUniforms !== undefined;

    let matCounter = 0;
    clonedScene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.frustumCulled = false;

      const handleOne = (m: THREE.Material): THREE.Material => {
        const idx = matCounter++;
        if (cloneMats) {
          const cm = m.clone();
          this.applyMaterialOverrides(cm, opts);
          const std = cm as THREE.MeshStandardMaterial;
          if (std && 'emissiveIntensity' in std) {
            materials.push(std);
            baseOpacity.push(std.opacity ?? 1);
            baseEmissive.push(std.emissiveIntensity ?? 0);
          }
          return cm;
        }
        if (hasOverrides) {
          return this.getSharedTintedMat(relPath, m, idx, opts);
        }
        return m;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(handleOne);
      } else if (mesh.material) {
        mesh.material = handleOne(mesh.material);
      }
    });

    let mixer: THREE.AnimationMixer | null = null;
    let idleAction: THREE.AnimationAction | null = null;
    let moveAction: THREE.AnimationAction | null = null;
    let attackAction: THREE.AnimationAction | null = null;

    if (cached.animations.length > 0) {
      mixer = new THREE.AnimationMixer(clonedScene);
      const findClip = (re: RegExp) => cached.animations.find((c) => re.test(c.name));
      const idleClip = findClip(/idle|stand|breath|wait/i) ?? cached.animations[0];
      const moveClip = findClip(/walk|run|trot|gallop|move|swim|fly|crawl/i);
      const atkClip = findClip(/attack|slash|bite|strike|punch|swing|roar|cast|hit|jump/i);

      if (idleClip) idleAction = mixer.clipAction(idleClip);
      if (moveClip && moveClip !== idleClip) moveAction = mixer.clipAction(moveClip);
      if (atkClip && atkClip !== idleClip && atkClip !== moveClip) {
        attackAction = mixer.clipAction(atkClip);
        attackAction.setLoop(THREE.LoopOnce, 1);
        attackAction.clampWhenFinished = false;
      }

      if (idleAction) {
        idleAction.play();
      }
    }

    return {
      path: relPath,
      root,
      materials,
      baseOpacity,
      baseEmissive,
      mixer,
      idleAction,
      moveAction,
      attackAction,
      activeState: idleAction ? 'idle' : null
    };
  }

  setAnimState(inst: GltfInstance, state: 'idle' | 'move' | 'attack', dt: number, timeScale?: number) {
    if (!inst.mixer) return;
    const scale = Math.max(0.35, Math.min(2.8, timeScale ?? (state === 'move' ? 1.15 : 1.0)));
    if (inst.activeState !== state) {
      const target =
        state === 'attack'
          ? inst.attackAction ?? inst.moveAction ?? inst.idleAction
          : state === 'move'
          ? inst.moveAction ?? inst.idleAction
          : inst.idleAction;
      const prev =
        inst.activeState === 'attack'
          ? inst.attackAction
          : inst.activeState === 'move'
          ? inst.moveAction
          : inst.idleAction;
      if (target && target !== prev) {
        target.reset();
        target.setEffectiveTimeScale(scale);
        target.setEffectiveWeight(1);
        target.fadeIn(0.14);
        target.play();
        if (prev) prev.fadeOut(0.14);
      }
      inst.activeState = state;
    } else {
      const cur =
        inst.activeState === 'attack'
          ? inst.attackAction
          : inst.activeState === 'move'
          ? inst.moveAction
          : inst.idleAction;
      if (cur) cur.setEffectiveTimeScale(scale);
    }
    inst.mixer.update(Math.min(0.08, Math.max(0, dt)));
  }

  disposeInstance(inst: GltfInstance) {
    if (inst.mixer) {
      inst.mixer.stopAllAction();
      inst.mixer = null;
    }
    for (const m of inst.materials) {
      m.dispose();
    }
    inst.materials.length = 0;
  }

  destroy() {
    for (const m of this.variantMatCache.values()) {
      m.dispose();
    }
    this.variantMatCache.clear();
    this.cache.clear();
    this.inflight.clear();
    this.failed.clear();
  }
}
