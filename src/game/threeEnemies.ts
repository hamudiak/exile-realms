import * as THREE from 'three';
import { DragonRenderEntry, DragonStrikeEntry, ThreeDragonManager } from './threeDragons';
import { Enemy, EnemyArchetype } from './types';

type RigFamily = 'slime' | 'beast' | 'humanoid' | 'caster' | 'brute' | 'ghost' | 'chest' | 'boss' | 'ultra';

interface EnemyVisualSpec {
  family: RigFamily;
  primary: number;
  secondary: number;
  accent: number;
  eyeColor: number;
  metal?: number;
  skin?: number;
  roughness?: number;
  metalness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  textureKind: 'scales' | 'armor' | 'bark' | 'wisp' | 'magma' | 'bone';
  weaponKind?: 'bow' | 'sword' | 'staff' | 'scythe' | 'halberd' | 'orb' | 'claws' | 'hammer' | 'none';
  hasWings?: boolean;
  hasHorns?: boolean;
  hasAntlers?: boolean;
  hasCrown?: boolean;
  hasTail?: boolean;
  hasCloak?: boolean;
  scaleMult: number;
  transparent?: boolean;
  opacity?: number;
}

interface RigJoints {
  key: string;
  spec: EnemyVisualSpec;
  root: THREE.Group;
  tiltGroup: THREE.Group;
  body: THREE.Group;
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
  materials: THREE.MeshStandardMaterial[];
  baseEmissive: number[];
  baseOpacity: number[];
  inUse: boolean;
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
    textureKind: 'scales', scaleMult: 1.0, transparent: true, opacity: 0.86
  },
  slime_ice: {
    family: 'slime', primary: 0x4cc9f0, secondary: 0x1d6fa3, accent: 0xe0f7ff, eyeColor: 0xffffff,
    textureKind: 'scales', scaleMult: 1.05, transparent: true, opacity: 0.88
  },
  slime_void: {
    family: 'slime', primary: 0x9b5de5, secondary: 0x3c1361, accent: 0xf15bb5, eyeColor: 0xffde59,
    emissive: 0x3b0764, emissiveIntensity: 0.4, textureKind: 'wisp', scaleMult: 1.08, transparent: true, opacity: 0.9
  },
  boar: {
    family: 'beast', primary: 0x6b442a, secondary: 0x3e2416, accent: 0xe8dcc4, eyeColor: 0xff5a36,
    textureKind: 'bark', hasTail: true, scaleMult: 1.05
  },
  wolf: {
    family: 'beast', primary: 0x6d7582, secondary: 0x393e47, accent: 0xd8dee9, eyeColor: 0xffb703,
    textureKind: 'bark', hasTail: true, scaleMult: 1.12
  },
  wolf_frost: {
    family: 'beast', primary: 0x9cc9e8, secondary: 0x416987, accent: 0xeff8ff, eyeColor: 0x67e8f9,
    emissive: 0x0c4a6e, emissiveIntensity: 0.25, textureKind: 'scales', hasTail: true, scaleMult: 1.16
  },
  ash_hound: {
    family: 'beast', primary: 0x423030, secondary: 0x1c1212, accent: 0xff6b35, eyeColor: 0xffd166,
    emissive: 0x7c2d12, emissiveIntensity: 0.4, textureKind: 'magma', hasHorns: true, hasTail: true, scaleMult: 1.18
  },
  bandit_archer: {
    family: 'humanoid', primary: 0x4a5d3f, secondary: 0x2a241f, accent: 0xc29c5f, eyeColor: 0xfee2e2,
    skin: 0xd6a682, metal: 0x9ca3af, textureKind: 'armor', weaponKind: 'bow', hasCloak: true, scaleMult: 1.14
  },
  river_lurker: {
    family: 'brute', primary: 0x2b7a78, secondary: 0x173e40, accent: 0x7ef9d6, eyeColor: 0xffee58,
    textureKind: 'scales', weaponKind: 'claws', hasTail: true, scaleMult: 1.18
  },
  treant: {
    family: 'brute', primary: 0x5c4028, secondary: 0x2d4a26, accent: 0x7bc950, eyeColor: 0xffcc4d,
    textureKind: 'bark', weaponKind: 'claws', hasAntlers: true, scaleMult: 1.38
  },
  skeleton: {
    family: 'humanoid', primary: 0xd9d4c7, secondary: 0x475569, accent: 0x8b9eb3, eyeColor: 0x67e8f9,
    skin: 0xe2ddd2, metal: 0x94a3b8, textureKind: 'bone', weaponKind: 'sword', hasCloak: false, scaleMult: 1.12
  },
  bone_acolyte: {
    family: 'caster', primary: 0x3b2c4e, secondary: 0x1f162b, accent: 0x94f0d0, eyeColor: 0x4ade80,
    skin: 0xdcd7c9, metal: 0xcbd5e1, textureKind: 'wisp', weaponKind: 'staff', hasCloak: true, scaleMult: 1.15
  },
  cinder_imp: {
    family: 'brute', primary: 0xc43c24, secondary: 0x59120b, accent: 0xffb703, eyeColor: 0xfff3b0,
    emissive: 0x7f1d1d, emissiveIntensity: 0.35, textureKind: 'magma', weaponKind: 'claws', hasHorns: true, hasWings: true, hasTail: true, scaleMult: 1.0
  },
  magma_golem: {
    family: 'brute', primary: 0x3a2d2b, secondary: 0x1d1414, accent: 0xff6d00, eyeColor: 0xffea00,
    emissive: 0x9a3412, emissiveIntensity: 0.55, textureKind: 'magma', weaponKind: 'hammer', hasHorns: true, scaleMult: 1.48
  },
  pyromancer: {
    family: 'caster', primary: 0x9b2226, secondary: 0x331012, accent: 0xffba08, eyeColor: 0xfff1a8,
    skin: 0xc99672, metal: 0xf59e0b, textureKind: 'armor', weaponKind: 'staff', hasCloak: true, hasCrown: true, scaleMult: 1.18
  },
  ashen_wraith: {
    family: 'ghost', primary: 0x6c757d, secondary: 0x212529, accent: 0xadb5bd, eyeColor: 0xff8c42,
    emissive: 0x495057, emissiveIntensity: 0.35, textureKind: 'wisp', weaponKind: 'scythe', scaleMult: 1.24, transparent: true, opacity: 0.86
  },
  frost_revenant: {
    family: 'humanoid', primary: 0x3d6e8c, secondary: 0x1c3144, accent: 0xa8e6ff, eyeColor: 0xe0f7ff,
    skin: 0xa5d8f3, metal: 0xcbeeff, emissive: 0x0c4a6e, emissiveIntensity: 0.35, textureKind: 'armor', weaponKind: 'halberd', hasCloak: true, hasHorns: true, scaleMult: 1.26
  },
  arcane_sentinel: {
    family: 'humanoid', primary: 0x4361ee, secondary: 0x1b264f, accent: 0x72efdd, eyeColor: 0xffffff,
    metal: 0x90e0ef, emissive: 0x1d4ed8, emissiveIntensity: 0.4, textureKind: 'armor', weaponKind: 'halberd', hasCrown: true, scaleMult: 1.3
  },
  void_stalker: {
    family: 'brute', primary: 0x4a1d6b, secondary: 0x190929, accent: 0xd946ef, eyeColor: 0xf9a8d4,
    emissive: 0x581c87, emissiveIntensity: 0.45, textureKind: 'wisp', weaponKind: 'claws', hasHorns: true, hasTail: true, scaleMult: 1.22
  },
  chaos_weaver: {
    family: 'caster', primary: 0x6b21a8, secondary: 0x240b3d, accent: 0xf0abfc, eyeColor: 0xfef08a,
    skin: 0xa78bfa, metal: 0xe879f9, emissive: 0x701a75, emissiveIntensity: 0.42, textureKind: 'wisp', weaponKind: 'orb', hasCloak: true, hasCrown: true, scaleMult: 1.22
  },
  boss_brambleheart: {
    family: 'boss', primary: 0x4b3520, secondary: 0x1e4022, accent: 0x86efac, eyeColor: 0xffd166,
    emissive: 0x14532d, emissiveIntensity: 0.45, textureKind: 'bark', weaponKind: 'hammer', hasAntlers: true, hasCrown: true, hasCloak: true, scaleMult: 2.35
  },
  boss_ignis: {
    family: 'boss', primary: 0x7c1d13, secondary: 0x240907, accent: 0xff9f1c, eyeColor: 0xfff59d,
    emissive: 0xc2410c, emissiveIntensity: 0.65, textureKind: 'magma', weaponKind: 'sword', hasHorns: true, hasWings: true, hasCrown: true, scaleMult: 2.45
  },
  boss_malakor: {
    family: 'boss', primary: 0x2e294e, secondary: 0x110e24, accent: 0x38bdf8, eyeColor: 0xf43f5e,
    emissive: 0x312e81, emissiveIntensity: 0.55, textureKind: 'armor', weaponKind: 'scythe', hasHorns: true, hasWings: true, hasCrown: true, hasCloak: true, scaleMult: 2.4
  },
  boss_azathul: {
    family: 'boss', primary: 0x3b0764, secondary: 0x11041c, accent: 0xe879f9, eyeColor: 0xfef08a,
    emissive: 0x86198f, emissiveIntensity: 0.72, textureKind: 'wisp', weaponKind: 'orb', hasHorns: true, hasWings: true, hasCrown: true, hasTail: true, scaleMult: 2.65
  }
};

function makeDetailTexture(kind: EnemyVisualSpec['textureKind']): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, 64, 64);

  if (kind === 'scales') {
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        const off = (y / 8) % 2 === 0 ? 0 : 4;
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.arc(x + off, y + 4, 4.5, 0, Math.PI);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(x + off - 1, y + 1, 3, 2);
      }
    }
  } else if (kind === 'armor') {
    for (let y = 0; y < 64; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, y, 64, 15);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(0, y + 15, 64, 1);
      for (let x = 6; x < 64; x += 14) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(x, y + 3, 2, 2);
        ctx.fillRect(x, y + 11, 2, 2);
      }
    }
  } else if (kind === 'bark') {
    for (let i = 0; i < 28; i++) {
      const x = (i * 19) % 64;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, 0, 2 + (i % 3), 64);
    }
  } else if (kind === 'magma') {
    ctx.fillStyle = '#a0a0a0';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 13) % 64, 0);
      ctx.lineTo((i * 19 + 12) % 64, 32);
      ctx.lineTo((i * 23 + 6) % 64, 64);
      ctx.stroke();
    }
  } else if (kind === 'bone') {
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, i * 4, 64, 2);
    }
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#d4d4d4');
    g.addColorStop(1, '#8c8c8c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect((i * 11) % 64, (i * 7) % 64, 4, 14);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createPbrEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#1e2c4a'); // cool twilight zenith
  grad.addColorStop(0.32, '#4a6085'); // upper sky bounce
  grad.addColorStop(0.49, '#ffd6a3'); // warm horizon key
  grad.addColorStop(0.55, '#6b2a1e'); // fiery volcanic lower rim
  grad.addColorStop(1.0, '#120d14'); // dark ground bounce
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  // Warm key sun studio highlight
  const sun = ctx.createRadialGradient(182, 34, 2, 182, 34, 42);
  sun.addColorStop(0, 'rgba(255,250,224,1)');
  sun.addColorStop(0.35, 'rgba(255,205,130,0.65)');
  sun.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(130, 0, 106, 86);
  // Cool rim fill lobe opposite key light
  const rim = ctx.createRadialGradient(64, 46, 2, 64, 46, 46);
  rim.addColorStop(0, 'rgba(125,211,252,0.85)');
  rim.addColorStop(0.5, 'rgba(56,189,248,0.28)');
  rim.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = rim;
  ctx.fillRect(10, 0, 110, 96);

  const srcTex = new THREE.CanvasTexture(c);
  srcTex.mapping = THREE.EquirectangularReflectionMapping;
  srcTex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(srcTex);
  srcTex.dispose();
  pmrem.dispose();
  return envRT.texture;
}

export class ThreeEnemyRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private envTex: THREE.Texture | null = null;
  private camera: THREE.OrthographicCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private textures: Record<EnemyVisualSpec['textureKind'], THREE.CanvasTexture>;
  private pools = new Map<string, RigJoints[]>();
  private dying: DyingEntry[] = [];
  private activeIds = new Map<number, RigJoints>();
  private motionCache = new Map<number, { x: number; y: number; yaw: number }>();
  private dragonManager: ThreeDragonManager;
  private enabled = false;
  private hadVisible = true;
  private lastW = 1;
  private lastH = 1;

  // Shared reusable geometries (zero per-frame allocations!)
  private geoSlimeBody: THREE.LatheGeometry;
  private geoCloak: THREE.LatheGeometry;
  private geoTorso: THREE.CylinderGeometry;
  private geoWaist: THREE.CylinderGeometry;
  private geoHead: THREE.CapsuleGeometry;
  private geoLimb: THREE.CapsuleGeometry;
  private geoLeg: THREE.CapsuleGeometry;
  private geoPauldron: THREE.ConeGeometry;
  private geoHorn: THREE.ConeGeometry;
  private geoBoot: THREE.CylinderGeometry;
  private geoEye: THREE.OctahedronGeometry;
  private geoGemCore: THREE.OctahedronGeometry;
  private geoHalo: THREE.TorusGeometry;
  private geoWing: THREE.ExtrudeGeometry;
  private geoBlade: THREE.ConeGeometry;

  constructor(canvas: HTMLCanvasElement, mobileMode: boolean) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, 480, 0, -270, -600, 600);
    this.camera.position.set(0, 0, 260);

    this.hemiLight = new THREE.HemisphereLight(0xfff6dc, 0x262e42, 1.15);
    this.sunLight = new THREE.DirectionalLight(0xffebc2, 1.75);
    this.sunLight.position.set(160, 240, 280);
    this.rimLight = new THREE.DirectionalLight(0x74ccff, 1.05);
    this.rimLight.position.set(-180, -80, 120);
    this.scene.add(this.hemiLight, this.sunLight, this.rimLight);
    this.dragonManager = new ThreeDragonManager(this.scene);

    this.textures = {
      scales: makeDetailTexture('scales'),
      armor: makeDetailTexture('armor'),
      bark: makeDetailTexture('bark'),
      wisp: makeDetailTexture('wisp'),
      magma: makeDetailTexture('magma'),
      bone: makeDetailTexture('bone')
    };

    // Sculpted LatheGeometry slime profile (bell with flared base skirt)
    this.geoSlimeBody = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(7.5, 0.4),
        new THREE.Vector2(8.8, 2.2),
        new THREE.Vector2(7.4, 5.8),
        new THREE.Vector2(4.6, 9.2),
        new THREE.Vector2(0.01, 10.6)
      ],
      14
    );

    // Sculpted flowing cloak / spectral robe
    this.geoCloak = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(7.8, 0.4),
        new THREE.Vector2(6.6, 4.5),
        new THREE.Vector2(4.5, 10.0),
        new THREE.Vector2(4.2, 13.8),
        new THREE.Vector2(2.2, 15.6)
      ],
      12
    );

    // Tapered heroic torso & waist (not plain boxes!)
    this.geoTorso = new THREE.CylinderGeometry(4.8, 3.0, 7.6, 9);
    this.geoWaist = new THREE.CylinderGeometry(3.2, 4.0, 2.6, 8);
    this.geoHead = new THREE.CapsuleGeometry(2.8, 1.8, 5, 10);
    this.geoLimb = new THREE.CapsuleGeometry(1.15, 4.4, 4, 8);
    this.geoLeg = new THREE.CapsuleGeometry(1.3, 4.6, 4, 8);
    this.geoPauldron = new THREE.ConeGeometry(2.6, 3.2, 6);
    this.geoHorn = new THREE.ConeGeometry(0.9, 4.8, 6);
    this.geoBoot = new THREE.CylinderGeometry(1.4, 1.85, 2.2, 6);
    this.geoEye = new THREE.OctahedronGeometry(0.72, 0);
    this.geoGemCore = new THREE.OctahedronGeometry(2.5, 0);
    this.geoHalo = new THREE.TorusGeometry(9.0, 0.65, 6, 22);
    this.geoBlade = new THREE.ConeGeometry(1.2, 11.5, 4);

    // Sculpted swept dragon/demon wing
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(10, 6.5);
    wingShape.lineTo(13, 2.5);
    wingShape.lineTo(8.5, -1.5);
    wingShape.lineTo(5.5, -4.5);
    wingShape.lineTo(2, -1.8);
    wingShape.closePath();
    this.geoWing = new THREE.ExtrudeGeometry(wingShape, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.25, bevelSegments: 1 });

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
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

  isActive(): boolean {
    return this.enabled && this.renderer !== null;
  }

  resize(cssW: number, cssH: number, mobileMode: boolean) {
    if (!this.renderer) return;
    this.lastW = Math.max(1, cssW);
    this.lastH = Math.max(1, cssH);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileMode ? 1.35 : 2.0));
    this.renderer.setSize(this.lastW, this.lastH, false);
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
        metal: 0xfacc15, emissive: accentHex || 0xff6d00, emissiveIntensity: 0.72,
        textureKind: 'magma', weaponKind: 'scythe', hasWings: true, hasHorns: true, hasCrown: true, hasTail: true, hasCloak: true,
        scaleMult: 2.85
      };
    }
    if (e.chestBoss) {
      return {
        family: 'chest', primary: 0x8b4513, secondary: 0x3b1706, accent: 0xfacc15, eyeColor: 0xff1f44,
        metal: 0xfbbf24, emissive: 0x581c87, emissiveIntensity: 0.45,
        textureKind: 'armor', hasCrown: true, scaleMult: 1.95
      };
    }
    if (e.opThreatKind === 'skinwalker') {
      return {
        family: 'brute', primary: 0x5a4636, secondary: 0x2a1a16, accent: 0xef4444, eyeColor: 0xff1f44,
        emissive: 0x450a0a, emissiveIntensity: 0.35, textureKind: 'bark', weaponKind: 'claws', hasAntlers: true, scaleMult: 1.48
      };
    }
    if (e.opThreatKind === 'wendigo') {
      return {
        family: 'brute', primary: 0xd6cfc2, secondary: 0x3f2e2b, accent: 0xb91c1c, eyeColor: 0xef4444,
        emissive: 0x7f1d1d, emissiveIntensity: 0.4, textureKind: 'bone', weaponKind: 'claws', hasAntlers: true, hasCloak: true, scaleMult: 1.75
      };
    }
    if (e.opThreatKind === 'weeping_statue') {
      return {
        family: 'humanoid', primary: 0x9ca3af, secondary: 0x4b5563, accent: 0xe5e7eb, eyeColor: 0xef4444,
        skin: 0xb4bcc4, metal: 0x6b7280, textureKind: 'bone', weaponKind: 'none', hasWings: true, hasCloak: true, scaleMult: 1.45
      };
    }
    if (e.opThreatKind === 'night_crawler') {
      return {
        family: 'brute', primary: 0x1e1b24, secondary: 0x09080c, accent: 0xef4444, eyeColor: 0xfacc15,
        emissive: 0x7f1d1d, emissiveIntensity: 0.5, textureKind: 'scales', weaponKind: 'claws', hasHorns: true, hasTail: true, scaleMult: 1.5
      };
    }
    if (e.opThreatKind === 'mirror_clone') {
      return {
        family: 'humanoid', primary: 0x312e81, secondary: 0x0f172a, accent: 0xc084fc, eyeColor: 0xe879f9,
        skin: 0x94a3b8, metal: 0xe879f9, emissive: 0x4c1d95, emissiveIntensity: 0.5,
        textureKind: 'wisp', weaponKind: 'sword', hasCloak: true, scaleMult: 1.38, transparent: true, opacity: 0.88
      };
    }
    if (e.ghostVariant === 'phantom') {
      return {
        family: 'ghost', primary: 0x67e8f9, secondary: 0x164e63, accent: 0xe0f2fe, eyeColor: 0xffffff,
        emissive: 0x0891b2, emissiveIntensity: 0.55, textureKind: 'wisp', weaponKind: 'claws', scaleMult: 1.28, transparent: true, opacity: 0.78
      };
    }
    if (e.ghostVariant === 'banshee') {
      return {
        family: 'ghost', primary: 0xc084fc, secondary: 0x3b0764, accent: 0xf5d0fe, eyeColor: 0xffffff,
        emissive: 0x7e22ce, emissiveIntensity: 0.62, textureKind: 'wisp', weaponKind: 'orb', hasCrown: true, scaleMult: 1.38, transparent: true, opacity: 0.82
      };
    }
    if (e.ghostVariant === 'reaper') {
      return {
        family: 'ghost', primary: 0x1e1b24, secondary: 0x09080c, accent: 0xef4444, eyeColor: 0xff1f44,
        emissive: 0x7f1d1d, emissiveIntensity: 0.52, textureKind: 'wisp', weaponKind: 'scythe', hasHorns: true, scaleMult: 1.72, transparent: true, opacity: 0.92
      };
    }

    const base = ARCHETYPE_SPECS[e.archetype] ?? ARCHETYPE_SPECS.skeleton;
    if (e.rarity === 'miniboss') {
      return { ...base, hasCrown: true, scaleMult: Math.max(base.scaleMult * 1.38, 1.62) };
    }
    if (e.rarity === 'elite_boss' && base.family !== 'boss') {
      return { ...base, family: 'boss', hasCrown: true, hasWings: true, scaleMult: 2.32 };
    }
    return base;
  }

  private createMat(
    rig: RigJoints,
    color: number,
    opts?: { emissive?: number; emissiveIntensity?: number; metalness?: number; roughness?: number; tex?: THREE.CanvasTexture; transparent?: boolean; opacity?: number }
  ): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({
      color,
      map: opts?.tex,
      emissive: opts?.emissive ?? 0x000000,
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
      metalness: opts?.metalness ?? 0.18,
      roughness: opts?.roughness ?? 0.58,
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1
    });
    rig.materials.push(m);
    rig.baseEmissive.push(m.emissiveIntensity);
    rig.baseOpacity.push(m.opacity);
    return m;
  }

  private buildWeapon(rig: RigJoints, kind: EnemyVisualSpec['weaponKind'], spec: EnemyVisualSpec): THREE.Group | undefined {
    if (!kind || kind === 'none') return undefined;
    const g = new THREE.Group();
    const metalMat = this.createMat(rig, spec.metal ?? 0xcbd5e1, { metalness: 0.78, roughness: 0.25, emissive: spec.emissive, emissiveIntensity: (spec.emissiveIntensity ?? 0) * 0.6 });
    const glowMat = this.createMat(rig, spec.accent, { emissive: spec.accent, emissiveIntensity: 0.85, roughness: 0.22 });
    const woodMat = this.createMat(rig, 0x5a3825, { roughness: 0.75 });

    if (kind === 'sword') {
      const blade = new THREE.Mesh(this.geoBlade, metalMat);
      blade.scale.set(0.65, 1.0, 0.22);
      blade.position.y = 7.5;
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 4.2, 6), glowMat);
      guard.rotation.z = Math.PI / 2;
      guard.position.y = 1.8;
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 3.2, 6), woodMat);
      g.add(hilt, guard, blade);
    } else if (kind === 'scythe') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 17, 6), woodMat);
      shaft.position.y = 6.5;
      const blade = new THREE.Mesh(this.geoBlade, glowMat);
      blade.scale.set(0.55, 0.9, 0.16);
      blade.rotation.z = -1.25;
      blade.position.set(4.5, 14.2, 0);
      g.add(shaft, blade);
    } else if (kind === 'halberd') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 18, 6), woodMat);
      shaft.position.y = 7.2;
      const spear = new THREE.Mesh(this.geoBlade, metalMat);
      spear.scale.set(0.55, 0.55, 0.18);
      spear.position.y = 16.5;
      const axe = new THREE.Mesh(this.geoPauldron, glowMat);
      axe.rotation.z = -Math.PI / 2;
      axe.scale.set(0.85, 0.95, 0.25);
      axe.position.set(1.8, 13.8, 0);
      g.add(shaft, spear, axe);
    } else if (kind === 'hammer') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 15, 6), woodMat);
      shaft.position.y = 6;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 5.2, 8), metalMat);
      head.rotation.z = Math.PI / 2;
      head.position.y = 13.5;
      const core = new THREE.Mesh(this.geoGemCore, glowMat);
      core.scale.setScalar(0.55);
      core.position.y = 13.5;
      g.add(shaft, head, core);
    } else if (kind === 'staff') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 16, 6), woodMat);
      shaft.position.y = 6;
      const gem = new THREE.Mesh(this.geoGemCore, glowMat);
      gem.scale.setScalar(0.75);
      gem.position.y = 15;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.25, 5, 12), metalMat);
      ring.position.y = 15;
      g.add(shaft, gem, ring);
    } else if (kind === 'bow') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.38, 6, 14, Math.PI), woodMat);
      bow.rotation.z = -Math.PI / 2;
      bow.position.set(1.2, 1.5, 0);
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 10.4, 4), glowMat);
      string.position.set(1.2, 1.5, 0);
      g.add(bow, string);
    } else if (kind === 'orb') {
      const orb = new THREE.Mesh(this.geoGemCore, glowMat);
      orb.scale.setScalar(1.0);
      orb.position.y = 4.5;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.22, 5, 14), metalMat);
      halo.position.y = 4.5;
      halo.rotation.x = 0.7;
      g.add(orb, halo);
    } else if (kind === 'claws') {
      for (let i = -1; i <= 1; i++) {
        const claw = new THREE.Mesh(this.geoHorn, glowMat);
        claw.scale.set(0.32, 0.65, 0.32);
        claw.position.set(i * 0.7, -1.8, 0.4);
        claw.rotation.x = 0.4;
        g.add(claw);
      }
    }
    return g;
  }

  private buildRig(key: string, spec: EnemyVisualSpec): RigJoints {
    const root = new THREE.Group();
    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.x = 0.5; // Subtle 3D ARPG isometric elevation so silhouettes pop!
    root.add(tiltGroup);

    const body = new THREE.Group();
    const head = new THREE.Group();
    tiltGroup.add(body);

    const rig: RigJoints = {
      key, spec, root, tiltGroup, body, head,
      materials: [], baseEmissive: [], baseOpacity: [], inUse: true
    };

    const tex = this.textures[spec.textureKind];
    const mPrimary = this.createMat(rig, spec.primary, {
      tex, emissive: spec.emissive, emissiveIntensity: spec.emissiveIntensity,
      transparent: spec.transparent, opacity: spec.opacity
    });
    const mSecondary = this.createMat(rig, spec.secondary, {
      tex, roughness: 0.68, transparent: spec.transparent, opacity: spec.opacity
    });
    const mAccent = this.createMat(rig, spec.accent, {
      emissive: spec.accent, emissiveIntensity: spec.family === 'boss' || spec.family === 'ultra' ? 0.65 : 0.28,
      metalness: 0.45, roughness: 0.3
    });
    const mEye = this.createMat(rig, spec.eyeColor, { emissive: spec.eyeColor, emissiveIntensity: 1.4, roughness: 0.1 });
    const mSkin = this.createMat(rig, spec.skin ?? spec.primary, { roughness: 0.62 });

    // Glowing halo/aura ring for Bosses, Mini-Bosses & Ultra Mythicals
    if (spec.family === 'boss' || spec.family === 'ultra' || spec.scaleMult >= 1.6) {
      const auraMat = this.createMat(rig, spec.accent, {
        emissive: spec.accent, emissiveIntensity: spec.family === 'ultra' ? 1.5 : 0.9,
        transparent: true, opacity: 0.65, roughness: 0.2
      });
      const aura = new THREE.Mesh(this.geoHalo, auraMat);
      aura.rotation.x = Math.PI / 2;
      aura.position.y = 0.8;
      aura.scale.setScalar(spec.family === 'ultra' ? 1.25 : 0.95);
      tiltGroup.add(aura);
      rig.aura = aura;
    }

    if (spec.family === 'slime') {
      const bell = new THREE.Mesh(this.geoSlimeBody, mPrimary);
      const core = new THREE.Mesh(this.geoGemCore, mAccent);
      core.position.set(0, 4.6, 0);
      core.scale.setScalar(1.05);
      const eL = new THREE.Mesh(this.geoEye, mEye);
      eL.position.set(-2.2, 5.2, 5.8);
      const eR = new THREE.Mesh(this.geoEye, mEye);
      eR.position.set(2.2, 5.2, 5.8);
      const mouth = new THREE.Mesh(this.geoWaist, mSecondary);
      mouth.scale.set(0.7, 0.25, 0.25);
      mouth.position.set(0, 3.0, 6.2);
      body.add(bell, core, eL, eR, mouth);
      rig.head.add(core);
    } else if (spec.family === 'beast') {
      // Sculpted quadruped normalized to canonical +Z forward (matching all other families!)
      const chest = new THREE.Mesh(this.geoTorso, mPrimary);
      chest.rotation.x = Math.PI / 2;
      chest.scale.set(0.95, 1.32, 0.9);
      chest.position.set(0, 7.2, 0.2);
      const rump = new THREE.Mesh(this.geoHead, mPrimary);
      rump.scale.set(1.22, 0.85, 1.15);
      rump.position.set(0, 7.2, -4.5);
      const shoulders = new THREE.Mesh(this.geoHead, mPrimary);
      shoulders.scale.set(1.28, 0.92, 1.1);
      shoulders.position.set(0, 7.6, 3.8);
      const mane = new THREE.Mesh(this.geoPauldron, mSecondary);
      mane.scale.set(1.4, 1.45, 1.5);
      mane.position.set(0, 9.4, 3.2);
      mane.rotation.x = 0.45;
      body.add(chest, rump, shoulders, mane);

      head.position.set(0, 9.0, 6.2);
      const skull = new THREE.Mesh(this.geoHead, mPrimary);
      skull.rotation.x = Math.PI / 2;
      skull.scale.setScalar(0.96);
      const snout = new THREE.Mesh(this.geoHorn, mSecondary);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, -0.4, 3.1);
      snout.scale.set(1.38, 0.92, 1.38);
      const eL = new THREE.Mesh(this.geoEye, mEye);
      eL.position.set(-1.6, 1.0, 1.85);
      const eR = new THREE.Mesh(this.geoEye, mEye);
      eR.position.set(1.6, 1.0, 1.85);
      const earL = new THREE.Mesh(this.geoHorn, mSecondary);
      earL.scale.set(0.65, 0.55, 0.65);
      earL.position.set(-1.7, 2.7, -0.4);
      const earR = new THREE.Mesh(this.geoHorn, mSecondary);
      earR.scale.set(0.65, 0.55, 0.65);
      earR.position.set(1.7, 2.7, -0.4);
      head.add(skull, snout, eL, eR, earL, earR);
      if (spec.hasHorns) {
        const h1 = new THREE.Mesh(this.geoHorn, mAccent);
        h1.position.set(-1.6, 3.2, 0.4); h1.rotation.x = -0.45;
        const h2 = new THREE.Mesh(this.geoHorn, mAccent);
        h2.position.set(1.6, 3.2, 0.4); h2.rotation.x = -0.45;
        head.add(h1, h2);
      } else {
        // Forward-curving tusks for boars / wolves
        const tL = new THREE.Mesh(this.geoHorn, mAccent);
        tL.scale.set(0.45, 0.55, 0.45); tL.position.set(-1.45, -0.85, 3.2); tL.rotation.x = 0.85;
        const tR = new THREE.Mesh(this.geoHorn, mAccent);
        tR.scale.set(0.45, 0.55, 0.45); tR.position.set(1.45, -0.85, 3.2); tR.rotation.x = 0.85;
        head.add(tL, tR);
      }
      body.add(head);

      const makeLeg = (x: number, z: number) => {
        const lg = new THREE.Group();
        lg.position.set(x, 6.2, z);
        const limb = new THREE.Mesh(this.geoLeg, mSecondary);
        limb.position.y = -2.8;
        limb.scale.set(0.85, 0.85, 0.85);
        const paw = new THREE.Mesh(this.geoBoot, mAccent);
        paw.scale.set(0.65, 0.55, 0.65);
        paw.position.y = -5.4;
        lg.add(limb, paw);
        body.add(lg);
        return lg;
      };
      rig.leftLeg = makeLeg(-2.4, 4.0);
      rig.rightLeg = makeLeg(2.4, 4.0);
      rig.backLeftLeg = makeLeg(-2.4, -4.0);
      rig.backRightLeg = makeLeg(2.4, -4.0);

      if (spec.hasTail) {
        const tail = new THREE.Group();
        tail.position.set(0, 8.0, -5.8);
        const tMesh = new THREE.Mesh(this.geoHorn, mAccent);
        tMesh.rotation.x = -1.1;
        tMesh.scale.set(0.75, 1.05, 0.75);
        tMesh.position.set(0, 0.8, -2.2);
        tail.add(tMesh);
        body.add(tail);
        rig.tail = tail;
      }
    } else if (spec.family === 'chest') {
      // Hinged Mimic Chest Boss with teeth, eyes, tongue & claw feet!
      const base = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 6.8, 8), mPrimary);
      base.scale.set(1.25, 1, 0.92);
      base.position.y = 6.2;
      const trim = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 1.1, 8), mAccent);
      trim.scale.set(1.25, 1, 0.92);
      trim.position.y = 9.0;
      body.add(base, trim);

      const jaw = new THREE.Group();
      jaw.position.set(0, 9.6, -4.5);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.3, 4.2, 8), mPrimary);
      lid.scale.set(1.25, 1, 0.92);
      lid.position.set(0, 2.2, 4.5);
      const eL = new THREE.Mesh(this.geoEye, mEye);
      eL.scale.setScalar(1.3);
      eL.position.set(-3.0, 2.2, 9.5);
      const eR = new THREE.Mesh(this.geoEye, mEye);
      eR.scale.setScalar(1.3);
      eR.position.set(3.0, 2.2, 9.5);
      for (let i = -3; i <= 3; i++) {
        const tooth = new THREE.Mesh(this.geoHorn, mSkin);
        tooth.scale.set(0.55, 0.45, 0.55);
        tooth.rotation.x = Math.PI;
        tooth.position.set(i * 1.9, -0.5, 9.2);
        jaw.add(tooth);
      }
      jaw.add(lid, eL, eR);
      body.add(jaw);
      rig.jaw = jaw;

      const makeFoot = (x: number) => {
        const lg = new THREE.Group();
        lg.position.set(x, 4.0, 1.2);
        const l = new THREE.Mesh(this.geoLeg, mSecondary);
        l.position.y = -2.0;
        const c = new THREE.Mesh(this.geoBoot, mAccent);
        c.position.y = -3.6;
        lg.add(l, c);
        body.add(lg);
        return lg;
      };
      rig.leftLeg = makeFoot(-4.5);
      rig.rightLeg = makeFoot(4.5);
    } else if (spec.family === 'ghost') {
      // Spectral flowing robe, hooded face, skeletal clawed arms & cursed scythe/orb
      const robe = new THREE.Mesh(this.geoCloak, mPrimary);
      robe.position.y = 2.0;
      body.add(robe);

      head.position.set(0, 18.2, 0);
      const skull = new THREE.Mesh(this.geoHead, mSkin);
      skull.scale.setScalar(0.95);
      const hood = new THREE.Mesh(this.geoPauldron, mSecondary);
      hood.scale.set(1.55, 1.7, 1.55);
      hood.position.set(0, 1.4, -0.4);
      const eL = new THREE.Mesh(this.geoEye, mEye);
      eL.position.set(-1.1, 0.2, 2.6);
      const eR = new THREE.Mesh(this.geoEye, mEye);
      eR.position.set(1.1, 0.2, 2.6);
      head.add(skull, hood, eL, eR);
      body.add(head);

      const armL = new THREE.Group();
      armL.position.set(-4.6, 13.5, 0);
      const aLm = new THREE.Mesh(this.geoLimb, mSecondary);
      aLm.position.y = -2.8;
      armL.add(aLm);
      const armR = new THREE.Group();
      armR.position.set(4.6, 13.5, 0);
      const aRm = new THREE.Mesh(this.geoLimb, mSecondary);
      aRm.position.y = -2.8;
      armR.add(aRm);
      const wpn = this.buildWeapon(rig, spec.weaponKind, spec);
      if (wpn) {
        wpn.position.set(0, -5.0, 1.0);
        armR.add(wpn);
        rig.weapon = wpn;
      }
      body.add(armL, armR);
      rig.leftArm = armL;
      rig.rightArm = armR;
    } else {
      // Articulated Humanoid / Caster / Brute / Boss / Ultra Mythical Boss
      const isHeavy = spec.family === 'brute' || spec.family === 'boss' || spec.family === 'ultra';
      const torsoScale = isHeavy ? 1.24 : 1.0;

      const waist = new THREE.Mesh(this.geoWaist, mSecondary);
      waist.position.y = 8.4;
      waist.scale.setScalar(torsoScale);
      const torso = new THREE.Mesh(this.geoTorso, mPrimary);
      torso.position.y = 13.0;
      torso.scale.set(torsoScale * 1.08, torsoScale, torsoScale * 0.85);
      const chestCore = new THREE.Mesh(this.geoGemCore, mAccent);
      chestCore.scale.setScalar(isHeavy ? 0.82 : 0.45);
      chestCore.position.set(0, 13.5, torsoScale * 3.8);
      body.add(waist, torso, chestCore);

      if (spec.hasCloak) {
        const cloak = new THREE.Mesh(this.geoCloak, mSecondary);
        cloak.scale.set(torsoScale * 0.92, 0.88, 0.42);
        cloak.position.set(0, 1.8, -torsoScale * 2.8);
        body.add(cloak);
      }

      // Legs + armored boots
      const makeLeg = (side: number) => {
        const lg = new THREE.Group();
        lg.position.set(side * (isHeavy ? 2.8 : 2.1), 7.8, 0);
        const thigh = new THREE.Mesh(this.geoLeg, mSecondary);
        thigh.position.y = -3.4;
        const boot = new THREE.Mesh(this.geoBoot, mAccent);
        boot.position.y = -6.5;
        lg.add(thigh, boot);
        body.add(lg);
        return lg;
      };
      rig.leftLeg = makeLeg(-1);
      rig.rightLeg = makeLeg(1);

      // Head + face + helmet/horns/antlers/crown
      head.position.set(0, isHeavy ? 19.6 : 18.6, 0);
      const skull = new THREE.Mesh(this.geoHead, mSkin);
      skull.scale.setScalar(isHeavy ? 1.12 : 0.95);
      const helm = new THREE.Mesh(this.geoPauldron, mSecondary);
      helm.scale.set(isHeavy ? 1.48 : 1.25, 1.05, isHeavy ? 1.48 : 1.25);
      helm.position.set(0, 2.2, -0.2);
      const eL = new THREE.Mesh(this.geoEye, mEye);
      eL.position.set(-1.1, 0.2, isHeavy ? 3.0 : 2.5);
      const eR = new THREE.Mesh(this.geoEye, mEye);
      eR.position.set(1.1, 0.2, isHeavy ? 3.0 : 2.5);
      head.add(skull, helm, eL, eR);

      if (spec.hasCrown) {
        const crown = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.42, 5, 8), mAccent);
        crown.rotation.x = Math.PI / 2;
        crown.position.y = 3.2;
        head.add(crown);
      }
      if (spec.hasHorns) {
        for (const s of [-1, 1]) {
          const h = new THREE.Mesh(this.geoHorn, mAccent);
          h.position.set(s * 2.5, 3.0, 0);
          h.rotation.z = -s * 0.52;
          head.add(h);
        }
      }
      if (spec.hasAntlers) {
        for (const s of [-1, 1]) {
          const main = new THREE.Mesh(this.geoHorn, mAccent);
          main.scale.set(0.85, 1.8, 0.85);
          main.position.set(s * 3.0, 4.6, 0);
          main.rotation.z = -s * 0.65;
          const branch = new THREE.Mesh(this.geoHorn, mAccent);
          branch.scale.set(0.55, 1.0, 0.55);
          branch.position.set(s * 4.4, 6.2, 0.4);
          branch.rotation.z = -s * 0.2;
          head.add(main, branch);
        }
      }
      body.add(head);

      // Shoulders / Pauldrons + Arms + Weapon
      const makeArm = (side: number, withWeapon: boolean) => {
        const ag = new THREE.Group();
        ag.position.set(side * (isHeavy ? 6.2 : 5.0), isHeavy ? 15.8 : 15.2, 0);
        const pauldron = new THREE.Mesh(this.geoPauldron, mAccent);
        pauldron.scale.setScalar(isHeavy ? 1.05 : 0.72);
        pauldron.position.y = 0.8;
        const limb = new THREE.Mesh(this.geoLimb, mPrimary);
        limb.position.y = -3.0;
        const hand = new THREE.Mesh(this.geoEye, mSkin);
        hand.scale.setScalar(1.3);
        hand.position.y = -5.8;
        ag.add(pauldron, limb, hand);
        if (withWeapon) {
          const wpn = this.buildWeapon(rig, spec.weaponKind, spec);
          if (wpn) {
            wpn.position.set(0, -5.6, 0.8);
            ag.add(wpn);
            rig.weapon = wpn;
          }
        }
        body.add(ag);
        return ag;
      };
      rig.leftArm = makeArm(-1, false);
      rig.rightArm = makeArm(1, true);

      // Swept Wings (Dragons / Demons / Angels / Bosses / Ultra Mythicals)
      if (spec.hasWings) {
        const wingMat = this.createMat(rig, spec.accent, {
          emissive: spec.emissive ?? spec.accent, emissiveIntensity: 0.45,
          roughness: 0.4, transparent: true, opacity: 0.88
        });
        const wL = new THREE.Group();
        wL.position.set(-torsoScale * 2.5, 14.8, -torsoScale * 2.6);
        const meshL = new THREE.Mesh(this.geoWing, wingMat);
        meshL.scale.set(-0.92, 0.92, 0.7);
        wL.add(meshL);
        const wR = new THREE.Group();
        wR.position.set(torsoScale * 2.5, 14.8, -torsoScale * 2.6);
        const meshR = new THREE.Mesh(this.geoWing, wingMat);
        meshR.scale.set(0.92, 0.92, 0.7);
        wR.add(meshR);
        body.add(wL, wR);
        rig.leftWing = wL;
        rig.rightWing = wR;
      }

      if (spec.hasTail) {
        const tail = new THREE.Group();
        tail.position.set(0, 7.6, -torsoScale * 2.6);
        const t = new THREE.Mesh(this.geoHorn, mSecondary);
        t.rotation.x = -1.9;
        t.scale.set(1.1, 1.8, 1.1);
        t.position.set(0, -1.2, -3.6);
        tail.add(t);
        body.add(tail);
        rig.tail = tail;
      }
    }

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
    rig.body.position.set(0, 0, 0);
    rig.body.rotation.set(0, 0, 0);
    rig.body.scale.set(1, 1, 1);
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
      rig, x: e.x, y: e.y, yaw,
      timer: 0, duration: 0.65,
      scale: rig.spec.scaleMult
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
    dragonStrikes: DragonStrikeEntry[] = []
  ) {
    if (!this.renderer || !this.enabled) return;

    // Sync orthographic camera 1:1 with the 2D canvas camera (Y flipped upward!)
    this.camera.left = 0;
    this.camera.right = logicalW;
    this.camera.top = 0;
    this.camera.bottom = -logicalH;
    this.camera.updateProjectionMatrix();

    // Sync Day / Night Lighting smoothly
    this.sunLight.intensity = 1.55 - nightIntensity * 0.85;
    this.sunLight.color.setHex(nightIntensity > 0.5 ? 0x9bb8ff : 0xffe9ba);
    this.hemiLight.intensity = 1.05 - nightIntensity * 0.42;
    this.hemiLight.color.setHex(nightIntensity > 0.5 ? 0x5c72b5 : 0xfff6dc);
    this.rimLight.intensity = 0.85 + nightIntensity * 0.45;
    this.rimLight.color.setHex(nightIntensity > 0.5 ? 0xc084fc : 0x6ec5ff);

    // Release previous frame active rigs
    for (const r of this.activeIds.values()) this.releaseRig(r);
    this.activeIds.clear();

    const maxRigs = mobileMode ? 16 : 32;
    const padX = 72;
    const padY = 90;
    let count = 0;

    for (const e of enemies) {
      if (e.dead || e.dormant) continue;
      if (e.x < camX - padX || e.x > camX + logicalW + padX || e.y < camY - padY || e.y > camY + logicalH + padY) continue;
      if (count >= maxRigs) break;

      const key = this.getVisualKey(e);
      const rig = this.acquireRig(key, e);
      this.activeIds.set(e.id, rig);
      count++;

      const sx = e.x - camX;
      const sy = -(e.y - camY);
      const depthZ = Math.max(-220, Math.min(220, ((e.y - camY) / Math.max(1, logicalH)) * 240 - 120));
      const sc = rig.spec.scaleMult;
      rig.root.position.set(sx, sy, depthZ);
      rig.root.scale.setScalar(sc);
      // Fixed isometric camera pitch ONLY — never flip tiltGroup.rotation.y!
      rig.tiltGroup.rotation.set(0.5, 0, 0);

      // Compute true 360° yaw from actual movement displacement / lookAngle / velocity (+Z forward = South/+dy)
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
      if (stepDist > 0.06 && stepDist < 90) {
        desiredYaw = Math.atan2(ddx, ddy);
      } else if (e.lookAngle !== undefined) {
        desiredYaw = Math.atan2(Math.cos(e.lookAngle), Math.sin(e.lookAngle));
      } else if (Math.hypot(e.vx, e.vy) > 4) {
        desiredYaw = Math.atan2(e.vx, e.vy);
      }
      const yawDiff = Math.atan2(Math.sin(desiredYaw - mc.yaw), Math.cos(desiredYaw - mc.yaw));
      mc.yaw += yawDiff * Math.min(1, dt * 13);
      mc.x = e.x;
      mc.y = e.y;
      rig.body.rotation.y = mc.yaw;

      const moving = stepDist > 0.06 || Math.hypot(e.vx, e.vy) > 4;
      const stride = moving ? Math.sin(e.animTimer * 2.1) : 0;
      const breath = Math.sin(time * 3.1 + e.id) * 0.04;
      const atk = e.attackAnim ?? 0;
      const spc = e.specialAnim ?? 0;

      // Idle breathing + Walk bob + forward lunge attack / backward recoil hit
      rig.body.scale.set(1 - breath * 0.35, 1 + breath, 1 - breath * 0.35);
      rig.body.position.y =
        Math.abs(stride) * (rig.spec.family === 'slime' ? 2.4 : 1.0) +
        (spc > 0 ? Math.sin(spc * Math.PI) * 5.2 : 0) +
        (rig.spec.family === 'ghost' ? Math.sin(time * 3.8 + e.id) * 2.2 : 0);
      rig.body.rotation.x = atk > 0 ? Math.sin(atk * Math.PI) * 0.24 : e.hitFlash > 0 ? -0.22 : 0;
      rig.body.rotation.z = 0;

      // Head animation
      rig.head.rotation.y = Math.sin(time * 1.8 + e.id) * 0.18;

      // Limb walk/attack/special animations
      if (rig.leftLeg) rig.leftLeg.rotation.x = stride * 0.65;
      if (rig.rightLeg) rig.rightLeg.rotation.x = -stride * 0.65;
      if (rig.backLeftLeg) rig.backLeftLeg.rotation.x = -stride * 0.6;
      if (rig.backRightLeg) rig.backRightLeg.rotation.x = stride * 0.6;

      if (rig.leftArm) {
        rig.leftArm.rotation.x = spc > 0 ? -2.2 * Math.sin(spc * Math.PI) : -stride * 0.55;
        rig.leftArm.rotation.z = spc > 0 ? -0.6 : 0;
      }
      if (rig.rightArm) {
        rig.rightArm.rotation.x = spc > 0
          ? -2.3 * Math.sin(spc * Math.PI)
          : atk > 0
          ? -2.1 * Math.sin(atk * Math.PI)
          : stride * 0.5;
        rig.rightArm.rotation.z = spc > 0 ? 0.65 : 0;
      }
      if (rig.leftWing) rig.leftWing.rotation.y = Math.sin(time * 5.2 + e.id) * 0.45;
      if (rig.rightWing) rig.rightWing.rotation.y = -Math.sin(time * 5.2 + e.id) * 0.45;
      if (rig.tail) rig.tail.rotation.y = Math.sin(time * 4.5 + e.id) * 0.42;
      if (rig.jaw) rig.jaw.rotation.x = -0.35 - Math.abs(Math.sin(time * 4.2)) * 0.45 - atk * 0.4;
      if (rig.aura) {
        rig.aura.rotation.z = time * 1.4;
        const pulse = spc > 0 ? 1.35 + Math.sin(spc * Math.PI) * 0.45 : 0.95 + Math.sin(time * 3.5) * 0.08;
        rig.aura.scale.setScalar((rig.spec.family === 'ultra' ? 1.25 : 0.95) * pulse);
      }

      // Stealth Cloak, Hit Flash & Chill Material Tints (skip redundant dirty writes!)
      const alphaMult = e.stealthCloak ? (e.ghostAlerted ? 0.92 : 0.14) : e.opThreatKind === 'night_crawler' && e.burrowed ? 0.12 : 1;
      const nextTransp = !!rig.spec.transparent || alphaMult < 0.99;
      for (let i = 0; i < rig.materials.length; i++) {
        const mat = rig.materials[i];
        const nextOp = rig.baseOpacity[i] * alphaMult;
        const nextEm = e.hitFlash > 0
          ? Math.max(rig.baseEmissive[i], 1.65)
          : e.chillTimer > 0
          ? Math.max(rig.baseEmissive[i], 0.5)
          : rig.baseEmissive[i];
        if (mat.transparent !== nextTransp) mat.transparent = nextTransp;
        if (Math.abs(mat.opacity - nextOp) > 0.01) mat.opacity = nextOp;
        if (Math.abs(mat.emissiveIntensity - nextEm) > 0.01) mat.emissiveIntensity = nextEm;
      }
    }

    // Update Death Collapse & Dissolve Animations (0.65s)
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i];
      d.timer += dt;
      const p = Math.min(1, d.timer / d.duration);
      const sx = d.x - camX;
      const sy = -(d.y - camY);
      d.rig.root.position.set(sx, sy - p * 4, 0);
      d.rig.root.scale.setScalar(d.scale * (1 - p * 0.25));
      d.rig.tiltGroup.rotation.set(0.5 + p * 1.45, 0, 0);
      d.rig.body.rotation.y = d.yaw;
      for (let m = 0; m < d.rig.materials.length; m++) {
        d.rig.materials[m].transparent = true;
        d.rig.materials[m].opacity = d.rig.baseOpacity[m] * (1 - p);
      }
      if (p >= 1) {
        this.releaseRig(d.rig);
        this.dying.splice(i, 1);
      }
    }

    const dragonVisCount = this.dragonManager.update(
      dragons, dragonStrikes, camX, camY, logicalW, logicalH, time, dt
    );

    if (count === 0 && this.dying.length === 0 && dragonVisCount === 0) {
      if (this.hadVisible) {
        this.renderer.clear();
        this.hadVisible = false;
      }
      return;
    }
    this.hadVisible = true;
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.dragonManager.destroy();
    for (const list of this.pools.values()) {
      for (const r of list) {
        this.scene.remove(r.root);
        for (const m of r.materials) m.dispose();
      }
    }
    this.pools.clear();
    this.dying = [];
    this.activeIds.clear();
    this.motionCache.clear();
    Object.values(this.textures).forEach((t) => t.dispose());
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
    this.geoWing.dispose();
    this.geoBlade.dispose();
    this.scene.environment = null;
    this.envTex?.dispose();
    this.envTex = null;
    this.renderer?.dispose();
    this.renderer = null;
    this.enabled = false;
  }
}
