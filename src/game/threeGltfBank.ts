import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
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
