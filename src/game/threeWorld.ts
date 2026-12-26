import * as THREE from 'three';
import { getBiomeHazardEpochPhase, isGroundLayerHazard } from './worldThreats';
import {
  PbrTexSet,
  PbrTextureLibrary,
  makeCurvedSpike,
  makeLivingFlameShader,
  makeLoftedBody,
  makePortalSwirlShader,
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
  moving: boolean;
  anim: number;
  characterClass: CharacterClass;
  cloakColor: string;
  opacity?: number;
  hitFlash?: boolean;
  recoil?: number;
  scaleX?: number;
  scaleY?: number;
  outlineColor?: string | null;
  pvpProtected?: boolean;
  hasShield?: boolean;
  shieldColor?: number;
  hasInvuln?: boolean;
  hasWard?: boolean;
  wardColor?: number;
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
  cloakMat?: THREE.MeshStandardMaterial;
  mats?: THREE.MeshStandardMaterial[];
  baseOp?: number[];
  baseEm?: number[];
  inUse: boolean;
}

function makeShadowDisc(tex: THREE.CanvasTexture, rx: number, ry: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(rx * 2, ry * 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.25;
  m.renderOrder = -8;
  return m;
}

function makePbrMat(set: PbrTexSet, opts?: { color?: number; roughness?: number; metalness?: number; bumpScale?: number; emissive?: number; emissiveIntensity?: number; clearcoat?: number; side?: THREE.Side; transparent?: boolean; opacity?: number }): THREE.MeshStandardMaterial {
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
      emissiveMap: opts.emissive ? set.emissiveMap : undefined,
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
    emissiveMap: opts?.emissive ? set.emissiveMap : undefined,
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

export class ThreeWorldManager {
  private scene: THREE.Scene;
  private lib: PbrTextureLibrary;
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
  private heroYawCache = new Map<string, { x: number; y: number; yaw: number }>();

  // Shared materials (created once, disposed in destroy)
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
  private geoTrunk: THREE.BufferGeometry;
  private geoOakTrunk: THREE.BufferGeometry;
  private geoDeadTrunk: THREE.BufferGeometry;
  private geoRockA: THREE.BufferGeometry;
  private geoRockB: THREE.BufferGeometry;
  private geoBeamUnit: THREE.CylinderGeometry;

  constructor(scene: THREE.Scene, lib: PbrTextureLibrary) {
    this.scene = scene;
    this.lib = lib;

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

    this.sharedMats.push(
      this.flameShader, this.portalMapShader, this.portalVoidShader, this.portalExitShader, this.portalWayShader,
      this.matBarkOak, this.matBarkConifer, this.matBarkCharred, this.matBarkFrost, this.matBarkDead,
      this.matFolConifer, this.matFolOak, this.matFolFrost, this.matFolCharred,
      this.matRock, this.matObsidian, this.matCrystal, this.matGrave,
      this.matGold, this.matIron, this.matBone, this.matVoidRune
    );

    // Sculpted lofted tree trunks with flared roots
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
    this.geoBeamUnit = new THREE.CylinderGeometry(1.15, 1.15, 1, 8, 1, true);
    this.geoBeamUnit.rotateX(Math.PI / 2);
    this.geoBeamUnit.translate(0, 0, 0.5);
  }

  private acquire(poolMap: Map<string, PooledObj[]>, key: string, builder: () => PooledObj): PooledObj {
    let list = poolMap.get(key);
    if (!list) { list = []; poolMap.set(key, list); }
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

  // ---------- 1. ULTRA-HD 3D PROPS (ALL 26 PropTypes) ----------

  private buildProp(type: PropType, variant: number): PooledObj {
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.5;
    root.add(tilt);
    const obj: PooledObj = { key: `${type}_${variant % 2}`, root, tilt, inUse: true };

    if (type === 'conifer' || type === 'frost_pine' || type === 'charred_pine') {
      const isFrost = type === 'frost_pine';
      const isChar = type === 'charred_pine';
      const bark = isFrost ? this.matBarkFrost : isChar ? this.matBarkCharred : this.matBarkConifer;
      const fol = isFrost ? this.matFolFrost : isChar ? this.matFolCharred : this.matFolConifer;
      const g = new THREE.Group();
      g.add(new THREE.Mesh(this.geoTrunk, bark));
      const tiers = isChar ? 3 : 4;
      for (let i = 0; i < tiers; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(12.2 - i * 2.2, 13.5 - i * 1.4, 9), fol);
        cone.position.y = 11.5 + i * 6.8;
        cone.rotation.y = i * 0.7 + variant;
        g.add(cone);
      }
      if (isChar) {
        const fl = new THREE.Mesh(new THREE.PlaneGeometry(5, 8, 2, 4), this.flameShader);
        fl.position.set(1.5, 22, 0);
        g.add(fl);
      }
      tilt.add(makeShadowDisc(this.lib.shadowTex, 11.5, 7.5), g);
      obj.animA = g;
    } else if (type === 'oak') {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(this.geoOakTrunk, this.matBarkOak));
      const lobes: [number, number, number, number][] = [
        [0, 21, 0, 9.8], [-6.8, 18.5, 1.5, 6.8], [7.0, 19.2, -1.2, 7.0],
        [-2.2, 24.5, -4.5, 6.4], [3.4, 24.0, 4.2, 6.2]
      ];
      for (const [lx, ly, lz, r] of lobes) {
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), this.matFolOak);
        crown.scale.set(1.08, 0.84, 1.05);
        crown.position.set(lx, ly, lz);
        g.add(crown);
      }
      tilt.add(makeShadowDisc(this.lib.shadowTex, 13.5, 8.8), g);
      obj.animA = g;
    } else if (type === 'dead_tree') {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(this.geoDeadTrunk, this.matBarkDead));
      const branchDirs: THREE.Vector3[][] = [
        [new THREE.Vector3(0.4, 13, 0), new THREE.Vector3(-5.5, 18, 2.0), new THREE.Vector3(-9.5, 23, 3.2)],
        [new THREE.Vector3(0.6, 15, 0), new THREE.Vector3(6.2, 20, -1.5), new THREE.Vector3(9.8, 26, -2.8)],
        [new THREE.Vector3(0.2, 18, 0), new THREE.Vector3(-2.8, 24, -4.0), new THREE.Vector3(-4.5, 29, -6.2)],
        [new THREE.Vector3(-0.3, 10, 0), new THREE.Vector3(-6.0, 13, -3.2)]
      ];
      for (const pts of branchDirs) {
        g.add(new THREE.Mesh(makeCurvedSpike(pts, 1.3, 0.25, 6), this.matBarkDead));
      }
      tilt.add(makeShadowDisc(this.lib.shadowTex, 9.5, 6.0), g);
      obj.animA = g;
    } else if (type === 'rock') {
      const geo = variant % 2 === 0 ? this.geoRockA : this.geoRockB;
      const m = new THREE.Mesh(geo, this.matRock);
      m.position.y = 2.0;
      m.rotation.y = variant * 1.4;
      const sub = new THREE.Mesh(this.geoRockB, this.matRock);
      sub.scale.setScalar(0.55);
      sub.position.set(4.5, 1.1, 2.2);
      tilt.add(makeShadowDisc(this.lib.shadowTex, 8.8, 5.5), m, sub);
    } else if (type === 'stump') {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.6, 5.2, 9), this.matBarkOak);
      st.position.y = 2.6;
      const ring = new THREE.Mesh(new THREE.CircleGeometry(3.2, 9), this.matBone);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 5.25;
      tilt.add(makeShadowDisc(this.lib.shadowTex, 5.6, 3.6), st, ring);
    } else if (type === 'fallen_log') {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 15.0, 9), this.matBarkOak);
      log.rotation.z = Math.PI / 2;
      log.position.y = 2.4;
      tilt.add(makeShadowDisc(this.lib.shadowTex, 8.5, 3.4), log);
    } else if (type === 'bush') {
      for (const [bx, by, bz, r] of [[0, 3.5, 0, 4.4], [-3.4, 2.6, 1.2, 3.2], [3.5, 2.5, -1.0, 3.0]]) {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), this.matFolOak);
        b.scale.set(1.1, 0.78, 1.0);
        b.position.set(bx, by, bz);
        tilt.add(b);
      }
      tilt.add(makeShadowDisc(this.lib.shadowTex, 6.2, 3.8));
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
        tilt.add(st, hd);
      }
    } else if (type === 'cattail') {
      const stalkMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 });
      const headMat = new THREE.MeshStandardMaterial({ color: 0x5c3416, roughness: 0.92 });
      const g = new THREE.Group();
      for (let i = -1; i <= 1; i++) {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 11 + (i === 0 ? 3 : 0), 5), stalkMat);
        s.position.set(i * 2.1, 5.5, i * 0.8);
        const hd = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 2.4, 3, 6), headMat);
        hd.position.set(i * 2.1, 9.5 + (i === 0 ? 2 : 0), i * 0.8);
        g.add(s, hd);
      }
      tilt.add(g);
      obj.animA = g;
    } else if (type === 'gravestone') {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(7.2, 9.5, 2.4), this.matGrave);
      slab.position.y = 4.6;
      const arch = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 2.4, 10), this.matGrave);
      arch.rotation.x = Math.PI / 2;
      arch.position.y = 9.2;
      tilt.add(makeShadowDisc(this.lib.shadowTex, 5.6, 3.2), slab, arch);
    } else if (type === 'bone_pile') {
      const skull = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), this.matBone);
      skull.scale.set(0.95, 1.05, 1.1);
      skull.position.set(0, 2.2, 0.8);
      tilt.add(makeShadowDisc(this.lib.shadowTex, 5.8, 3.6), skull);
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 4.2, 3, 6), this.matBone);
        b.rotation.set(Math.PI / 2, 0, i * 0.85);
        b.position.set((i - 1.5) * 1.4, 0.9, -0.8 + (i % 2) * 1.6);
        tilt.add(b);
      }
    } else if (type === 'crystal_spire') {
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(4.2, 22, 6), this.matCrystal);
      c1.position.y = 10.5;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(2.8, 13, 5), this.matCrystal);
      c2.position.set(-3.6, 6.2, 1.8); c2.rotation.z = 0.35;
      const c3 = new THREE.Mesh(new THREE.ConeGeometry(2.4, 11, 5), this.matCrystal);
      c3.position.set(3.4, 5.2, -1.4); c3.rotation.z = -0.32;
      tilt.add(makeShadowDisc(this.lib.shadowTex, 7.2, 4.5), c1, c2, c3);
    } else if (type === 'void_monolith') {
      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(5.6, 0), this.matVoidRune);
      spire.scale.set(0.78, 2.6, 0.78);
      spire.position.y = 15.5;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.4, 3.0, 6), this.matObsidian);
      base.position.y = 1.5;
      tilt.add(makeShadowDisc(this.lib.shadowTex, 7.6, 4.8), base, spire);
      obj.animB = spire;
    } else if (type === 'lantern_post') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 19, 6), this.matIron);
      pole.position.y = 9.5;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.8, 0.8), this.matIron);
      arm.position.set(2.4, 18.5, 0);
      const bulb = new THREE.Mesh(
        new THREE.OctahedronGeometry(2.2, 0),
        new THREE.MeshBasicMaterial({ color: 0xffdc73 })
      );
      bulb.position.set(4.6, 16.0, 0);
      tilt.add(makeShadowDisc(this.lib.shadowTex, 4.5, 2.8), pole, arm, bulb);
      obj.animB = bulb;
    } else if (type === 'brazier') {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 2.6, 5.8, 8), this.matIron);
      bowl.position.y = 4.2;
      const fl1 = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 11.5, 2, 5), this.flameShader);
      fl1.position.y = 11.2;
      const fl2 = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 11.5, 2, 5), this.flameShader);
      fl2.position.y = 11.2; fl2.rotation.y = Math.PI / 2;
      tilt.add(makeShadowDisc(this.lib.shadowTex, 5.8, 3.6), bowl, fl1, fl2);
    } else if (type.startsWith('shrine_')) {
      const col = type === 'shrine_regen' ? 0x4ade80 : type === 'shrine_haste' ? 0x38bdf8 : type === 'shrine_invis' ? 0xc084fc : 0xfacc15;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.8, 4.5, 6), this.matRock);
      base.position.y = 2.2;
      const matCore = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.5, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.95 });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(4.2, 0), matCore);
      core.scale.set(0.85, 1.5, 0.85);
      core.position.y = 12.2;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.65, 6, 18), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72 }));
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 11.2;
      tilt.add(makeShadowDisc(this.lib.shadowTex, 7.6, 4.8), base, core, halo);
      obj.animB = core;
      obj.animC = halo;
      obj.mats = [matCore];
    } else if (type === 'chest') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(11.5, 6.6, 7.8), this.matBarkOak);
      body.position.y = 3.4;
      const band = new THREE.Mesh(new THREE.BoxGeometry(12.0, 1.1, 8.2), this.matGold);
      band.position.y = 5.6;
      const lid = new THREE.Group();
      lid.position.set(0, 6.7, -3.9);
      const lidM = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 11.6, 10, 1, false, 0, Math.PI), this.matGold);
      lidM.rotation.z = Math.PI / 2;
      lidM.position.set(0, 0, 3.9);
      lid.add(lidM);
      tilt.add(makeShadowDisc(this.lib.shadowTex, 7.6, 4.8), body, band, lid);
      obj.animA = lid;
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
        tilt.add(makeShadowDisc(this.lib.shadowTex, 12, 6), base, frame, disc);
        obj.animB = frame;
      }
    }
    return obj;
  }

  // ---------- 2. ULTRA-HD 3D STANDING HAZARDS ----------

  private buildHazard(kind: WorldHazard['kind']): PooledObj {
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.5;
    root.add(tilt);
    const obj: PooledObj = { key: kind, root, tilt, inUse: true };

    if (kind === 'blood_totem') {
      const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 6.2, 26, 6), this.matObsidian);
      obelisk.position.y = 13;
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(0, 27, 0);
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(5.6, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfef2f2 }));
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(2.8, 10, 8), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
      pupil.position.z = 4.4;
      eyeGroup.add(sclera, pupil);
      const beams = new THREE.Group();
      tilt.add(makeShadowDisc(this.lib.shadowTex, 8.5, 5.2), obelisk, eyeGroup, beams);
      obj.animB = eyeGroup;
      obj.beamGroup = beams;
    } else if (kind === 'cursed_mirror') {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(11, 2.0, 8, 20), this.matIron);
      frame.scale.set(0.75, 1.25, 0.7);
      frame.position.y = 16;
      const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, emissive: 0x7f1d1d, emissiveIntensity: 0.45, metalness: 0.95, roughness: 0.08, clearcoat: 1.0 });
      const glass = new THREE.Mesh(new THREE.CircleGeometry(10.2, 18), glassMat);
      glass.scale.set(0.72, 1.2, 1);
      glass.position.y = 16;
      tilt.add(makeShadowDisc(this.lib.shadowTex, 9.5, 5.2), frame, glass);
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
      tilt.add(makeShadowDisc(this.lib.shadowTex, 10.5, 5.5), post, arm, lantern);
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
      tilt.add(makeShadowDisc(this.lib.shadowTex, 11, 6.5), maw, ring);
      obj.extraRing = ring;
      obj.extraRingMat = rMat;
    } else if (kind === 'lightning_pylon') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(6, 7.5, 7, 6), this.matIron);
      base.position.y = 3.5;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 26, 8), this.matGold);
      rod.position.y = 18;
      const coilA = new THREE.Mesh(new THREE.TorusGeometry(5.6, 1.1, 6, 16), this.matGold);
      coilA.rotation.x = Math.PI / 2; coilA.position.y = 19;
      const coilB = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.95, 6, 16), this.matGold);
      coilB.rotation.x = Math.PI / 2; coilB.position.y = 25;
      const orbMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(4.8, 1), orbMat);
      orb.position.y = 35;
      tilt.add(makeShadowDisc(this.lib.shadowTex, 8.8, 5.2), base, rod, coilA, coilB, orb);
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

  // ---------- 3. ULTRA-HD 3D NEUTRAL CRITTERS (cat, chicken, cow, rabbit, raven) ----------

  private buildCritter(kind: CritterKind, variant: number): PooledObj {
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.5;
    root.add(tilt);
    const body = new THREE.Group();
    const legs: THREE.Object3D[] = [];
    const obj: PooledObj = { key: `${kind}_${variant % 2}`, root, tilt, animA: body, legs, inUse: true };

    if (kind === 'cat') {
      const matFur = makePbrMat(variant % 2 === 0 ? this.lib.furCatTabby : this.lib.furCatBlack, { bumpScale: 0.45, roughness: 0.72 });
      const matEye = new THREE.MeshBasicMaterial({ color: variant % 2 === 0 ? 0x4ade80 : 0xfacc15 });
      const torsoGeo = makeLoftedBody(
        [new THREE.Vector3(0, 4.4, -4.4), new THREE.Vector3(0, 4.8, 0), new THREE.Vector3(0, 5.0, 4.2)],
        [2.2, 2.5, 2.3], [2.1, 2.3, 2.2], 10, 10, 0.15
      );
      body.add(new THREE.Mesh(torsoGeo, matFur));
      // Rounded feline head + pointed ears + emerald/amber eyes + pink nose
      const head = new THREE.Group();
      head.position.set(0, 6.8, 5.6);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 10), matFur);
      skull.scale.set(1.05, 0.94, 1.0);
      head.add(skull);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.82, 2.2, 4), matFur);
        ear.position.set(s * 1.45, 2.0, 0.2);
        ear.rotation.z = s * -0.25;
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 6, 6), matEye);
        eye.position.set(s * 0.95, 0.35, 2.05);
        head.add(ear, eye);
      }
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), new THREE.MeshBasicMaterial({ color: 0xf4a5b5 }));
      nose.position.set(0, -0.3, 2.32);
      head.add(nose);
      body.add(head);
      obj.animB = head;

      // Curving animated feline tail!
      const tail = new THREE.Group();
      tail.position.set(0, 5.0, -4.2);
      const tGeo = makeCurvedSpike(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 2.8, -2.5), new THREE.Vector3(0.4, 6.0, -3.0), new THREE.Vector3(0.8, 7.6, -1.6)],
        0.72, 0.36, 7
      );
      tail.add(new THREE.Mesh(tGeo, matFur));
      body.add(tail);
      obj.tail = tail;

      for (const [lx, lz] of [[-1.3, 3.0], [1.3, 3.0], [-1.3, -3.0], [1.3, -3.0]]) {
        const lg = new THREE.Group();
        lg.position.set(lx, 3.8, lz);
        const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 2.6, 3, 6), matFur);
        p.position.y = -1.9;
        lg.add(p);
        body.add(lg);
        legs.push(lg);
      }
      tilt.add(makeShadowDisc(this.lib.shadowTex, 6.2, 3.8), body);
    } else if (kind === 'cow') {
      const matCow = makePbrMat(this.lib.furCow, { bumpScale: 0.4, roughness: 0.78 });
      const matSnout = new THREE.MeshStandardMaterial({ color: 0xe3a0ad, roughness: 0.6 });
      const torsoGeo = makeLoftedBody(
        [new THREE.Vector3(0, 7.5, -6.5), new THREE.Vector3(0, 7.8, 0), new THREE.Vector3(0, 8.2, 6.0)],
        [4.2, 4.9, 4.4], [4.0, 4.6, 4.2], 10, 10, 0.15
      );
      body.add(new THREE.Mesh(torsoGeo, matCow));
      const head = new THREE.Group();
      head.position.set(0, 9.6, 8.2);
      head.add(new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.2, 5.2), matCow));
      const sn = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 1.8), matSnout);
      sn.position.set(0, -1.0, 2.8);
      head.add(sn);
      for (const s of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.4, 5), this.matBone);
        h.position.set(s * 1.9, 2.6, 0); h.rotation.z = s * -0.45;
        head.add(h);
      }
      body.add(head);
      obj.animB = head;
      for (const [lx, lz] of [[-2.6, 4.6], [2.6, 4.6], [-2.6, -4.8], [2.6, -4.8]]) {
        const lg = new THREE.Group();
        lg.position.set(lx, 6.0, lz);
        const lm = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 4.4, 3, 6), matCow);
        lm.position.y = -3.0;
        lg.add(lm);
        body.add(lg);
        legs.push(lg);
      }
      tilt.add(makeShadowDisc(this.lib.shadowTex, 9.8, 5.8), body);
    } else if (kind === 'rabbit') {
      const matRab = makePbrMat(this.lib.furRabbit, { bumpScale: 0.35, roughness: 0.85 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), matRab);
      b.scale.set(0.9, 0.85, 1.2);
      b.position.y = 3.2;
      const hd = new THREE.Group();
      hd.position.set(0, 5.2, 2.8);
      hd.add(new THREE.Mesh(new THREE.SphereGeometry(2.0, 8, 8), matRab));
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 2.8, 3, 5), matRab);
        ear.position.set(s * 0.85, 2.6, -0.3);
        ear.rotation.x = -0.25;
        hd.add(ear);
      }
      const tail = new THREE.Mesh(new THREE.SphereGeometry(1.1, 6, 6), matRab);
      tail.position.set(0, 3.2, -3.8);
      body.add(b, hd, tail);
      obj.animB = hd;
      tilt.add(makeShadowDisc(this.lib.shadowTex, 4.8, 3.0), body);
    } else if (kind === 'raven') {
      const matFea = makePbrMat(this.lib.featherRaven, { bumpScale: 0.3, roughness: 0.42, metalness: 0.25 });
      const b = new THREE.Mesh(new THREE.CapsuleGeometry(1.8, 3.2, 4, 8), matFea);
      b.rotation.x = Math.PI / 2 - 0.35;
      b.position.y = 3.8;
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 4), this.matBone);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 5.4, 3.5);
      const wL = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.4, 3.0), matFea);
      wL.position.set(-2.8, 4.4, 0);
      const wR = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.4, 3.0), matFea);
      wR.position.set(2.8, 4.4, 0);
      body.add(b, beak, wL, wR);
      obj.wings = [wL, wR];
      tilt.add(makeShadowDisc(this.lib.shadowTex, 4.2, 2.6), body);
    } else {
      // Chicken
      const matCh = makePbrMat(this.lib.featherWhite, { bumpScale: 0.3, roughness: 0.8 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 8), matCh);
      b.scale.set(0.9, 0.9, 1.15);
      b.position.y = 3.4;
      const hd = new THREE.Group();
      hd.position.set(0, 5.6, 2.0);
      hd.add(new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), matCh));
      const comb = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 4), new THREE.MeshBasicMaterial({ color: 0xe03636 }));
      comb.position.set(0, 1.6, 0.2);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.4, 4), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0, 1.8);
      hd.add(comb, beak);
      body.add(b, hd);
      obj.animB = hd;
      tilt.add(makeShadowDisc(this.lib.shadowTex, 4.2, 2.6), body);
    }
    return obj;
  }

  // ---------- 4. ULTRA-HD 3D GROUND HEROES (damage_dealer & support) ----------

  private buildHero(cls: CharacterClass): PooledObj {
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.5;
    root.add(tilt);
    const body = new THREE.Group();

    const isSup = cls === 'support';
    const armorMat = makePbrMat(this.lib.skinArmor, { color: isSup ? 0x1e3a5f : 0x1e293b, roughness: 0.32, metalness: 0.72 });
    const trimMat = makePbrMat(this.lib.goldChest, { color: isSup ? 0xfef08a : 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
    const cloakMat = new THREE.MeshStandardMaterial({ color: isSup ? 0x38bdf8 : 0xd93848, roughness: 0.68, side: THREE.DoubleSide });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xefc6a6, roughness: 0.62 });
    const glowMat = new THREE.MeshStandardMaterial({ color: isSup ? 0x67e8f9 : 0xfbbf24, emissive: isSup ? 0x38bdf8 : 0xf59e0b, emissiveIntensity: 1.4 });
    const mats = [armorMat, trimMat, cloakMat, skinMat, glowMat];

    const torsoGeo = makeLoftedBody(
      [new THREE.Vector3(0, 7.6, 0), new THREE.Vector3(0, 12.0, 0), new THREE.Vector3(0, 15.8, 0)],
      [3.0, 4.4, 3.8], [2.4, 3.2, 2.8], 8, 10, 0.0
    );
    body.add(new THREE.Mesh(torsoGeo, armorMat));

    const head = new THREE.Mesh(new THREE.CapsuleGeometry(2.5, 1.4, 6, 10), skinMat);
    head.position.set(0, 18.8, 0.2);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(2.85, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), isSup ? trimMat : armorMat);
    helm.position.set(0, 19.2, 0);
    body.add(head, helm);

    // Sculpted cape
    const capeGeo = new THREE.PlaneGeometry(6.8, 12.8, 2, 4);
    capeGeo.translate(0, -6.4, 0);
    const cape = new THREE.Mesh(capeGeo, cloakMat);
    cape.position.set(0, 15.2, -2.6);
    cape.rotation.x = 0.24;
    body.add(cape);

    const legs: THREE.Object3D[] = [];
    for (const s of [-1, 1]) {
      const lg = new THREE.Group();
      lg.position.set(s * 2.0, 7.8, 0);
      const lm = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 4.8, 4, 6), armorMat);
      lm.position.y = -3.4;
      const boot = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.55, 2.4, 6), trimMat);
      boot.position.y = -6.4;
      lg.add(lm, boot);
      body.add(lg);
      legs.push(lg);
    }

    const rArm = new THREE.Group();
    rArm.position.set(4.8, 14.8, 0);
    const pR = new THREE.Mesh(new THREE.SphereGeometry(1.75, 8, 6), trimMat);
    pR.position.y = 0.6;
    const armM = new THREE.Mesh(new THREE.CapsuleGeometry(1.0, 4.2, 4, 6), armorMat);
    armM.position.y = -2.8;
    rArm.add(pR, armM);
    if (isSup) {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 21, 6), trimMat);
      staff.position.set(0, 0, 2.0);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 0), glowMat);
      orb.position.set(0, 11.2, 2.0);
      rArm.add(staff, orb);
    } else {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.52, 6, 16, Math.PI), trimMat);
      bow.rotation.set(0, Math.PI / 2, -Math.PI / 2);
      bow.position.set(0.5, -2.5, 4.2);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 12.4, 4), glowMat);
      str.position.set(0.5, -2.5, 4.2);
      rArm.add(bow, str);
    }
    const lArm = new THREE.Group();
    lArm.position.set(-4.8, 14.8, 0);
    lArm.add(new THREE.Mesh(new THREE.SphereGeometry(1.75, 8, 6), trimMat));
    const la = new THREE.Mesh(new THREE.CapsuleGeometry(1.0, 4.2, 4, 6), armorMat);
    la.position.y = -2.8;
    lArm.add(la);
    body.add(rArm, lArm);

    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(8.5, 11.2, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.6;

    const exMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
    const exRing = new THREE.Mesh(new THREE.TorusGeometry(12.2, 0.85, 6, 24), exMat);
    exRing.position.y = 11.5;

    tilt.add(makeShadowDisc(this.lib.shadowTex, 8.2, 5.2), ring, exRing, body);
    return {
      key: cls, root, tilt, animA: body, animB: cape, animC: rArm, legs,
      ring, ringMat, extraRing: exRing, extraRingMat: exMat,
      cloakMat, mats, baseOp: mats.map((m) => m.opacity), baseEm: mats.map((m) => m.emissiveIntensity), inUse: true
    };
  }

  // ---------- 5. ULTRA-HD 3D AUTONOMOUS SUMMONS (ALL 18 RACES) ----------

  private buildSummon(skillId: SummonSkillId): PooledObj {
    const def = SUMMON_SKILLS[skillId];
    const col = new THREE.Color(def.color).getHex();
    const acc = new THREE.Color(def.accentColor).getHex();
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.5;
    root.add(tilt);
    const body = new THREE.Group();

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
    body.add(torso, head);

    const wings: THREE.Object3D[] = [];
    const winged = skillId === 'solar_seraphim' || skillId === 'pyre_drakelings' || skillId === 'astral_phoenix' || skillId === 'frostbound_valkyries' || skillId === 'storm_djinn';
    if (winged) {
      const cA = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(8, 3, -1), new THREE.Vector3(12, 0, -4)]);
      const cB = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -1, -2), new THREE.Vector3(6, -3, -6)]);
      const wGeo = makeWebbedWing(cA, cB, -2.0, 1.0, 5, 4);
      const wL = new THREE.Mesh(wGeo, mAcc);
      wL.scale.x = -1; wL.position.set(-2.5, 10.5, -1.5);
      const wR = new THREE.Mesh(wGeo, mAcc);
      wR.position.set(2.5, 10.5, -1.5);
      body.add(wL, wR);
      wings.push(wL, wR);
    }

    tilt.add(makeShadowDisc(this.lib.shadowTex, 5.8, 3.6), body);
    return { key: skillId, root, tilt, animA: body, wings, mats: [mMain, mAcc], baseEm: [0.32, 1.05], inUse: true };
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
    hiddenPropId?: number
  ): number {
    this.flameShader.uniforms.uTime.value = time;
    this.portalMapShader.uniforms.uTime.value = time;
    this.portalVoidShader.uniforms.uTime.value = time;
    this.portalExitShader.uniforms.uTime.value = time;
    this.portalWayShader.uniforms.uTime.value = time;

    this.releaseMap(this.activeProps);
    this.releaseMap(this.activeCritters);
    this.releaseMap(this.activeHazards);
    this.releaseMap(this.activeHeroes);
    this.releaseMap(this.activeSummons);

    const depthZ = (wy: number) => Math.max(-220, Math.min(220, ((wy - camY) / Math.max(1, logicalH)) * 240 - 120));
    let count = 0;

    // 1. Props (viewport-capped & sorted closest-first to priority landmarks)
    const maxProps = mobileMode ? 48 : 115;
    let propCount = 0;
    for (const p of props) {
      if (propCount >= maxProps) break;
      if (hiddenPropId !== undefined && p.id === hiddenPropId) continue;
      if (p.x < camX - 48 || p.x > camX + logicalW + 48 || p.y < camY - 56 || p.y > camY + logicalH + 56) continue;
      const key = `${p.type}_${p.variant % 2}`;
      const o = this.acquire(this.propPools, key, () => this.buildProp(p.type, p.variant));
      this.activeProps.set(p.id, o);
      propCount++;
      count++;
      o.root.position.set(p.x - camX, -(p.y - camY), depthZ(p.y));
      if (o.animA && (p.type === 'conifer' || p.type === 'oak' || p.type === 'frost_pine' || p.type === 'charred_pine' || p.type === 'dead_tree' || p.type === 'cattail')) {
        o.animA.rotation.z = Math.sin(time * 1.9 + p.x * 0.03 + p.y * 0.02) * 0.048;
      } else if (o.animA && p.type === 'chest') {
        o.animA.rotation.x = p.used ? -1.15 : 0;
      }
      if (o.animB && (p.type === 'void_monolith' || p.type.startsWith('shrine_'))) {
        o.animB.rotation.y = time * 1.4 + p.id;
        o.animB.position.y = (p.type === 'void_monolith' ? 15.5 : 12.2) + Math.sin(time * 3 + p.id) * 1.2;
      }
      if (o.animC && p.type.startsWith('shrine_')) {
        o.animC.visible = !p.used;
        if (o.mats?.[0]) o.mats[0].emissiveIntensity = p.used ? 0.1 : 1.5;
      }
    }

    // 2. Standing 3D Hazards
    if (hazards) {
      for (const h of hazards) {
        if (isGroundLayerHazard(h.kind)) continue;
        if (h.x < camX - 180 || h.x > camX + logicalW + 180 || h.y < camY - 180 || h.y > camY + logicalH + 180) continue;
        const o = this.acquire(this.hazardPools, h.kind, () => this.buildHazard(h.kind));
        this.activeHazards.set(h.id, o);
        count++;
        o.root.position.set(h.x - camX, -(h.y - camY), depthZ(h.y));

        if (h.kind === 'blood_totem' && o.animB && o.beamGroup) {
          o.animB.rotation.y = Math.atan2(localX - h.x, localY - h.y);
          while (o.beamGroup.children.length > 0) o.beamGroup.remove(o.beamGroup.children[0]);
          if (h.active || (h.fireFlash && h.fireFlash > 0)) {
            const ids = h.targetIds ?? [];
            const col = h.fireFlash && h.fireFlash > 0 ? 0xffffff : 0xef4444;
            const bmMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: h.fireFlash && h.fireFlash > 0 ? 0.95 : 0.72, blending: THREE.AdditiveBlending });
            for (const tid of ids) {
              const rp = remotePlayers.get(tid);
              const tx = rp ? rp.x : localX;
              const ty = rp ? rp.y : localY;
              const v0 = new THREE.Vector3(0, 27, 0);
              const v1 = new THREE.Vector3(tx - h.x, 10, ty - h.y);
              const dist = v0.distanceTo(v1);
              const bm = new THREE.Mesh(this.geoBeamUnit, bmMat);
              bm.position.copy(v0);
              bm.lookAt(v1);
              bm.scale.set(h.fireFlash && h.fireFlash > 0 ? 2.4 : 0.9, h.fireFlash && h.fireFlash > 0 ? 2.4 : 0.9, dist);
              o.beamGroup.add(bm);
            }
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

    // 3. Neutral Critters (incl. Cats!)
    const maxCrit = mobileMode ? 8 : 16;
    let critCount = 0;
    for (const c of critters) {
      if (critCount >= maxCrit) break;
      if (c.x < camX - 30 || c.x > camX + logicalW + 30 || c.y < camY - 30 || c.y > camY + logicalH + 30) continue;
      const key = `${c.kind}_${c.id % 2}`;
      const o = this.acquire(this.critterPools, key, () => this.buildCritter(c.kind, c.id));
      this.activeCritters.set(c.id, o);
      critCount++;
      count++;
      o.root.position.set(c.x - camX, -(c.y - camY), depthZ(c.y));
      if (o.animA) {
        o.animA.position.y = c.hopZ;
        o.animA.rotation.y = Math.hypot(c.vx, c.vy) > 1 ? Math.atan2(c.vx, c.vy) : (c.facing < 0 ? -Math.PI / 2 : Math.PI / 2);
        const br = 1 + Math.sin(c.breathPhase) * 0.045;
        o.animA.scale.set(1, br, 1);
      }
      if (o.animB && (c.state === 'graze' || c.state === 'peck')) {
        o.animB.rotation.x = 0.55 + Math.sin(time * 7 + c.id) * 0.18;
      } else if (o.animB) {
        o.animB.rotation.x = Math.sin(time * 2.2 + c.id) * 0.06;
      }
      if (o.legs) {
        const str = c.state === 'walk' || c.state === 'hop' ? Math.sin(c.anim * 3.5) * 0.55 : 0;
        o.legs.forEach((lg, idx) => { lg.rotation.x = idx % 2 === 0 ? str : -str; });
      }
      if (o.tail) o.tail.rotation.z = Math.sin(time * 3.6 + c.id) * 0.35;
      if (o.wings) {
        const fl = Math.sin(time * 8 + c.id) * (c.hopZ > 0.5 ? 0.6 : 0.12);
        o.wings[0].rotation.z = fl;
        o.wings[1].rotation.z = -fl;
      }
    }

    // 4. Ground Heroes (local + remote unmounted)
    for (const h of heroes) {
      if (h.x < camX - 48 || h.x > camX + logicalW + 48 || h.y < camY - 56 || h.y > camY + logicalH + 56) continue;
      const o = this.acquire(this.heroPools, h.characterClass, () => this.buildHero(h.characterClass));
      this.activeHeroes.set(h.id, o);
      count++;
      o.root.position.set(h.x - camX, -(h.y - camY), depthZ(h.y));

      let hy = this.heroYawCache.get(h.id);
      if (!hy) {
        hy = { x: h.x, y: h.y, yaw: Math.atan2(Math.cos(h.angle), Math.sin(h.angle)) };
        this.heroYawCache.set(h.id, hy);
      }
      const ty = Math.atan2(Math.cos(h.angle), Math.sin(h.angle));
      const diff = Math.atan2(Math.sin(ty - hy.yaw), Math.cos(ty - hy.yaw));
      hy.yaw += diff * Math.min(1, dt * 16);
      hy.x = h.x; hy.y = h.y;

      if (o.animA) {
        o.animA.rotation.y = hy.yaw;
        o.animA.scale.set(h.scaleX ?? 1, h.scaleY ?? 1, 1);
      }
      if (o.animB) {
        o.animB.rotation.x = (h.moving ? 0.65 : 0.24) + Math.sin(time * (h.moving ? 11 : 4)) * 0.1;
      }
      if (o.animC) {
        o.animC.rotation.x = h.recoil && h.recoil > 0 ? -0.55 : h.moving ? Math.sin(h.anim * 2) * 0.25 : 0;
      }
      if (o.legs) {
        const str = h.moving ? Math.sin(h.anim * 2.2) * 0.65 : 0;
        o.legs[0].rotation.x = str;
        o.legs[1].rotation.x = -str;
      }
      if (o.cloakMat) o.cloakMat.color.set(h.cloakColor || '#d93848');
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
          o.mats[i].transparent = op < 0.99;
          o.mats[i].opacity = o.baseOp[i] * op;
          o.mats[i].emissiveIntensity = h.hitFlash ? Math.max(o.baseEm[i], 1.8) : o.baseEm[i];
        }
      }
    }

    // 5. Autonomous Summons (all 18 races)
    const maxSum = mobileMode ? 12 : 24;
    let sumCount = 0;
    for (const s of summons) {
      if (sumCount >= maxSum) break;
      if (s.x < camX - 40 || s.x > camX + logicalW + 40 || s.y < camY - 40 || s.y > camY + logicalH + 40) continue;
      const o = this.acquire(this.summonPools, s.skillId, () => this.buildSummon(s.skillId));
      this.activeSummons.set(s.id, o);
      sumCount++;
      count++;
      o.root.position.set(s.x - camX, -(s.y - camY), depthZ(s.y));
      if (o.animA) {
        o.animA.rotation.y = s.facing < 0 ? -Math.PI / 2 : Math.PI / 2;
        o.animA.position.y = Math.sin(time * 5 + s.anim) * 1.4;
      }
      if (o.wings && o.wings.length === 2) {
        const fl = Math.sin(time * 8 + s.anim) * 0.45;
        o.wings[0].rotation.z = fl;
        o.wings[1].rotation.z = -fl;
      }
      if (o.mats && o.baseEm) {
        o.mats[0].emissiveIntensity = s.hitFlash ? 1.9 : o.baseEm[0];
        o.mats[1].emissiveIntensity = s.hitFlash ? 2.2 : o.baseEm[1];
      }
    }

    return count;
  }

  destroy() {
    for (const map of [this.propPools, this.critterPools, this.hazardPools, this.heroPools, this.summonPools]) {
      for (const list of map.values()) {
        for (const item of list) {
          this.scene.remove(item.root);
          item.mats?.forEach((m) => m.dispose());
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
  }
}
