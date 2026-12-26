import * as THREE from 'three';
import { DragonId } from './types';

export interface DragonRenderEntry {
  id: string;
  dragonId: DragonId;
  x: number;
  y: number;
  angle: number;
  level: number;
  moving: boolean;
  tailWhip: number;
  breathing: boolean;
  breathAngle: number;
  cloakColor: string;
  opacity?: number;
  hitFlash?: boolean;
  scaleX?: number;
  scaleY?: number;
}

export interface DragonStrikeEntry {
  x: number;
  y: number;
  progress: number; // 0..1
  dragonId: DragonId;
}

// ================= HIGH-RES PROCEDURAL 256×256 TEXTURE SUITE =================

function makeCanvasTex(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void, repeat = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function makeDragonTextures() {
  // 1. Abyssal Drake — sculpted crimson dragon scales
  const abyssalScale = makeCanvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, '#7f1d1d');
    g.addColorStop(0.5, '#b91c1c');
    g.addColorStop(1, '#581214');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) {
      const off = (y / 16) % 2 === 0 ? 0 : 8;
      for (let x = -8; x < s + 8; x += 16) {
        ctx.fillStyle = (x + y) % 32 === 0 ? 'rgba(153,27,27,0.72)' : 'rgba(69,10,10,0.45)';
        ctx.beginPath();
        ctx.arc(x + off + 8, y + 6, 8.5, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,110,40,0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }, true);

  // 2. Abyssal Drake — jagged dark obsidian volcanic rock cracked with glowing magma
  const abyssalMagma = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#251a24';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 60; i++) {
      const px = (i * 73) % s;
      const py = (i * 41) % s;
      ctx.fillStyle = i % 2 === 0 ? '#362634' : '#1b121c';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + 28, py + 8);
      ctx.lineTo(px + 14, py + 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#ff5722';
    ctx.lineWidth = 4.5;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      let vx = (i * 37) % s;
      let vy = (i * 23) % s;
      ctx.moveTo(vx, vy);
      for (let k = 0; k < 5; k++) {
        vx += ((i * 19 + k * 53) % 44) - 20;
        vy += ((i * 29 + k * 31) % 38) - 8;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      let vx = (i * 37) % s;
      let vy = (i * 23) % s;
      ctx.moveTo(vx, vy);
      for (let k = 0; k < 5; k++) {
        vx += ((i * 19 + k * 53) % 44) - 20;
        vy += ((i * 29 + k * 31) % 38) - 8;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }
  }, true);

  // 3. Abyssal Drake — glowing crimson lava-veined wing membrane
  const abyssalWing = makeCanvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, '#dc2626');
    g.addColorStop(0.55, '#991b1b');
    g.addColorStop(1, '#2a121b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#ff6a00';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 14; i++) {
      const a = (i * 19) % s;
      ctx.beginPath();
      ctx.moveTo(0, a);
      ctx.quadraticCurveTo(s * 0.45, a + ((i % 3) - 1) * 40, s, (a + i * 37) % s);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(254, 215, 102, 0.65)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 10; i++) {
      const a = (i * 27) % s;
      ctx.beginPath();
      ctx.moveTo(0, a);
      ctx.quadraticCurveTo(s * 0.5, a - 18, s, (a + 32) % s);
      ctx.stroke();
    }
  });

  // 4. Inferno Dragon — charred bronze scales pulsing with golden ember veins
  const infernoEmber = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#241106';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 110; i++) {
      const x = (i * 53) % s;
      const y = (i * 37) % s;
      const r = 6 + (i % 5) * 2.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, i % 3 === 0 ? '#fde047' : '#ff7b00');
      g.addColorStop(0.6, 'rgba(180,55,8,0.55)');
      g.addColorStop(1, 'rgba(36,17,6,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(20, 10, 4, 0.72)';
    ctx.lineWidth = 2;
    for (let y = 0; y < s; y += 16) {
      for (let x = 0; x < s; x += 18) {
        ctx.beginPath(); ctx.arc(x + ((y / 16) % 2) * 9, y, 8, 0, Math.PI); ctx.stroke();
      }
    }
  }, true);

  // 5. Inferno Dragon — mottled solar-ember wing membrane with blazing gold trailing edge
  const infernoWing = makeCanvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, s, 0, 0);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.18, '#ff7b00');
    g.addColorStop(0.45, '#7c2d12');
    g.addColorStop(1, '#261108');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 180; i++) {
      const x = (i * 47) % s;
      const y = (i * 61) % s;
      const hot = y < s * 0.45 || i % 4 === 0;
      ctx.fillStyle = hot ? 'rgba(255, 168, 30, 0.34)' : 'rgba(20, 8, 3, 0.36)';
      ctx.beginPath();
      ctx.arc(x, y, 4 + (i % 6) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 6. Nemesis Dragon — midnight-navy oceanic serpent scales with subtle cyan rim shimmer
  const nemesisScale = makeCanvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#0f1c3a');
    g.addColorStop(0.5, '#192a4f');
    g.addColorStop(1, '#091224');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 14) {
      const off = (y / 14) % 2 === 0 ? 0 : 7;
      for (let x = -8; x < s + 8; x += 14) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x + off + 7, y + 6, 6.5, 0, Math.PI);
        ctx.stroke();
      }
    }
  }, true);

  // 7. Nemesis Dragon — radiant pleated icy-cyan aquatic fin with crisp dark-navy curved rays
  const nemesisFin = makeCanvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, '#0369a1');
    g.addColorStop(0.42, '#38bdf8');
    g.addColorStop(0.82, '#a5f3fc');
    g.addColorStop(1, '#f0f9ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // Crisp dark navy aquatic fin ribs matching reference image!
    ctx.strokeStyle = 'rgba(11, 23, 46, 0.85)';
    ctx.lineWidth = 3.2;
    for (let i = 0; i <= 7; i++) {
      const y = (i / 7) * s;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.5 + (y - s * 0.5) * 0.2);
      ctx.quadraticCurveTo(s * 0.5, y - 10, s, y);
      ctx.stroke();
    }
  });

  // 8. Tileable VFX textures for the 3 distinct Skill 1 shapes
  const vfxFire = makeCanvasTex(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(255,255,220,0.95)');
    g.addColorStop(0.3, 'rgba(255,145,20,0.92)');
    g.addColorStop(0.75, 'rgba(210,30,15,0.68)');
    g.addColorStop(1, 'rgba(80,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 65; i++) {
      const x = (i * 43) % s;
      const y = (i * 31) % s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,245,157,0.45)' : 'rgba(255,61,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y, 10 + (i % 6) * 3, 26 + (i % 4) * 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }, true);

  const vfxSolar = makeCanvasTex(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(255,255,245,1)');
    g.addColorStop(0.4, 'rgba(254,224,71,0.92)');
    g.addColorStop(0.85, 'rgba(245,158,11,0.75)');
    g.addColorStop(1, 'rgba(255,110,0,0.15)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 5;
    for (let x = 16; x < s; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, s); ctx.stroke();
    }
  }, true);

  const vfxFrost = makeCanvasTex(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(240,253,255,0.95)');
    g.addColorStop(0.4, 'rgba(103,232,249,0.88)');
    g.addColorStop(0.85, 'rgba(2,132,199,0.6)');
    g.addColorStop(1, 'rgba(7,89,133,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 20; i++) {
      const y = (i * 19) % s;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(s * 0.5, y + 18, s, y);
      ctx.stroke();
    }
  }, true);

  return { abyssalScale, abyssalMagma, abyssalWing, infernoEmber, infernoWing, nemesisScale, nemesisFin, vfxFire, vfxSolar, vfxFrost };
}

type DragonTexSuite = ReturnType<typeof makeDragonTextures>;

// ================= SHARED RIG & VFX INTERFACES =================

interface VfxRig {
  root: THREE.Group;
  fireCones?: THREE.Mesh[];
  firePuffs?: { mesh: THREE.Mesh; phase: number; spreadX: number; spreadY: number; baseScale: number }[];
  fireHelices?: THREE.Mesh[];
  solarBeamCore?: THREE.Mesh;
  solarBeamSheath?: THREE.Mesh;
  solarRings?: { mesh: THREE.Mesh; phase: number }[];
  solarMuzzleStar?: THREE.Group;
  solarImpactGroup?: THREE.Group;
  frostRibbons?: THREE.Mesh[];
  frostShards?: { mesh: THREE.Mesh; phase: number; radial: number; theta: number; spin: number }[];
  frostArcs?: { mesh: THREE.Mesh; phase: number }[];
  muzzleGlow?: THREE.Mesh;
}

interface DragonRig {
  dragonId: DragonId;
  root: THREE.Group;
  tiltGroup: THREE.Group;
  airGroup: THREE.Group;
  shadowGroup: THREE.Group;
  bodyYaw: THREE.Group;
  shadowYaw: THREE.Group;
  // Articulated joints (synced with shadow mirrors!)
  leftWingInner?: THREE.Group;
  leftWingOuter?: THREE.Group;
  rightWingInner?: THREE.Group;
  rightWingOuter?: THREE.Group;
  shadowLeftWing?: THREE.Group;
  shadowRightWing?: THREE.Group;
  tailSegs: THREE.Group[];
  shadowTailSegs: THREE.Group[];
  serpentSegs?: THREE.Group[];
  shadowSerpentSegs?: THREE.Group[];
  headGroup: THREE.Group;
  jawGroup?: THREE.Group;
  legs?: THREE.Group[];
  flamePlumes?: { mesh: THREE.Mesh; baseScale: number; phase: number }[];
  whiskers?: { mesh: THREE.Mesh; side: number; phase: number }[];
  riderGroup: THREE.Group;
  cloakMesh: THREE.Mesh;
  cloakMat: THREE.MeshStandardMaterial;
  vfx: VfxRig;
  jawOffsetLocal: THREE.Vector3;
  materials: THREE.MeshStandardMaterial[];
  baseOpacity: number[];
  baseEmissive: number[];
  shadowMat: THREE.MeshBasicMaterial;
  yaw: number;
  inUse: boolean;
}

interface StrikeRig {
  dragonId: DragonId;
  root: THREE.Group;
  ring: THREE.Mesh;
  proj: THREE.Group;
  inUse: boolean;
}

// ================= HELPER GEOMETRY BUILDERS =================

function makeWingShape(points: [number, number][]): THREE.ExtrudeGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    sh.lineTo(x, y);
  }
  sh.closePath();
  return new THREE.ExtrudeGeometry(sh, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 1 });
}

function buildRiderGroup(cloakColor = '#c81e3a'): { group: THREE.Group; cloak: THREE.Mesh; cloakMat: THREE.MeshStandardMaterial; mats: THREE.MeshStandardMaterial[] } {
  const group = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xecc3a3, roughness: 0.65 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(cloakColor), roughness: 0.72, side: THREE.DoubleSide });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.0, 5.2, 8), armorMat);
  torso.position.y = 2.6;
  const pL = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), trimMat);
  pL.position.set(-2.6, 4.4, 0);
  const pR = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), trimMat);
  pR.position.set(2.6, 4.4, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(2.0, 10, 8), skinMat);
  head.position.set(0, 6.8, 0.2);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), trimMat);
  helm.position.set(0, 7.0, 0.05);

  const cloakGeo = new THREE.PlaneGeometry(4.4, 7.5, 1, 2);
  cloakGeo.translate(0, -3.75, 0);
  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.position.set(0, 4.8, -1.9);
  cloak.rotation.x = 0.55;

  group.add(torso, pL, pR, head, helm, cloak);
  return { group, cloak, cloakMat, mats: [armorMat, trimMat, skinMat, cloakMat] };
}

function registerMat(rig: DragonRig, mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  rig.materials.push(mat);
  rig.baseOpacity.push(mat.opacity);
  rig.baseEmissive.push(mat.emissiveIntensity);
  return mat;
}

// ================= 3 UNIQUE ULTRA-HD THREE.JS SKILL 1 VFX BUILDERS =================

function buildFireChargeVfx(texSuite: DragonTexSuite): VfxRig {
  const root = new THREE.Group();
  root.visible = false;

  // Wide roaring volumetric dragonfire torrent cone (pointing along +Z!)
  const outerGeo = new THREE.ConeGeometry(34, 176, 20, 4, true);
  outerGeo.rotateX(-Math.PI / 2);
  outerGeo.translate(0, 0, 88);
  const outerMat = new THREE.MeshBasicMaterial({
    map: texSuite.vfxFire, color: 0xff5a1a, transparent: true, opacity: 0.72,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const outerCone = new THREE.Mesh(outerGeo, outerMat);

  const innerGeo = new THREE.ConeGeometry(19, 152, 16, 3, true);
  innerGeo.rotateX(-Math.PI / 2);
  innerGeo.translate(0, 0, 76);
  const innerMat = new THREE.MeshBasicMaterial({
    map: texSuite.vfxFire, color: 0xffe066, transparent: true, opacity: 0.88,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const innerCone = new THREE.Mesh(innerGeo, innerMat);

  const muzzleGlow = new THREE.Mesh(
    new THREE.SphereGeometry(9, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );

  // 24 animated billowing 3D fireballs surging down the roaring cone
  const puffGeo = new THREE.SphereGeometry(6.5, 10, 8);
  const firePuffs: NonNullable<VfxRig['firePuffs']> = [];
  for (let i = 0; i < 24; i++) {
    const col = i % 3 === 0 ? 0xfef08a : i % 3 === 1 ? 0xff7b00 : 0xdc2626;
    const pMat = new THREE.MeshBasicMaterial({
      color: col, transparent: true, opacity: 0.78,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(puffGeo, pMat);
    const spreadAng = (i * 2.3999) % (Math.PI * 2);
    const spreadMag = 0.25 + (i % 5) * 0.16;
    root.add(m);
    firePuffs.push({
      mesh: m, phase: i / 24,
      spreadX: Math.cos(spreadAng) * spreadMag,
      spreadY: Math.sin(spreadAng) * spreadMag * 0.65,
      baseScale: 0.65 + (i % 4) * 0.28
    });
  }

  // Twin helical ember ribbons spiraling inside the dragonfire
  const fireHelices: THREE.Mesh[] = [];
  for (let h = 0; h < 2; h++) {
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 26; s++) {
      const t = s / 26;
      const r = 3 + t * 24;
      const a = t * Math.PI * 6 + h * Math.PI;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.75, t * 168));
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 1.5, 6, false);
    const hm = new THREE.MeshBasicMaterial({
      color: h === 0 ? 0xfef08a : 0xff6d00, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const mesh = new THREE.Mesh(tube, hm);
    root.add(mesh);
    fireHelices.push(mesh);
  }

  root.add(outerCone, innerCone, muzzleGlow);
  return { root, fireCones: [outerCone, innerCone], firePuffs, fireHelices, muzzleGlow };
}

function buildSolarBlazeVfx(texSuite: DragonTexSuite): VfxRig {
  const root = new THREE.Group();
  root.visible = false;

  // Concentrated piercing 3D solar-plasma lance beam (208 units long!)
  const coreGeo = new THREE.CylinderGeometry(4.2, 5.2, 206, 14, 1, true);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, 103);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfffff0, transparent: true, opacity: 0.96,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const solarBeamCore = new THREE.Mesh(coreGeo, coreMat);

  const sheathGeo = new THREE.CylinderGeometry(9.5, 13.0, 208, 18, 2, true);
  sheathGeo.rotateX(Math.PI / 2);
  sheathGeo.translate(0, 0, 104);
  const sheathMat = new THREE.MeshBasicMaterial({
    map: texSuite.vfxSolar, color: 0xf59e0b, transparent: true, opacity: 0.76,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const solarBeamSheath = new THREE.Mesh(sheathGeo, sheathMat);

  // 6 spinning golden solar torus rings accelerating down the beam
  const ringGeo = new THREE.TorusGeometry(13.5, 1.35, 8, 20);
  const solarRings: NonNullable<VfxRig['solarRings']> = [];
  for (let i = 0; i < 6; i++) {
    const rm = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfef08a : 0xff9100, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(ringGeo, rm);
    root.add(m);
    solarRings.push({ mesh: m, phase: i / 6 });
  }

  // Rotating 3D starburst corona at the dragon's jaw
  const solarMuzzleStar = new THREE.Group();
  const starGeo = new THREE.ConeGeometry(2.8, 22, 4);
  const starMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a, transparent: true, opacity: 0.92,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  for (let i = 0; i < 6; i++) {
    const spike = new THREE.Mesh(starGeo, starMat);
    spike.rotation.z = (i * Math.PI) / 3;
    solarMuzzleStar.add(spike);
  }
  const muzzleGlow = new THREE.Mesh(
    new THREE.SphereGeometry(8.5, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  solarMuzzleStar.add(muzzleGlow);

  // Explosive blazing impact starburst sphere at beam tip
  const solarImpactGroup = new THREE.Group();
  solarImpactGroup.position.z = 204;
  const impCore = new THREE.Mesh(
    new THREE.SphereGeometry(14, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  const impRing = new THREE.Mesh(
    new THREE.TorusGeometry(20, 2.0, 8, 22),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  solarImpactGroup.add(impCore, impRing);

  root.add(solarBeamCore, solarBeamSheath, solarMuzzleStar, solarImpactGroup);
  return { root, solarBeamCore, solarBeamSheath, solarRings, solarMuzzleStar, solarImpactGroup, muzzleGlow };
}

function buildFrostTorrentVfx(texSuite: DragonTexSuite): VfxRig {
  const root = new THREE.Group();
  root.visible = false;

  // 3 intertwined sinusoidal 3D glacial frost-current ribbons
  const frostRibbons: THREE.Mesh[] = [];
  for (let r = 0; r < 3; r++) {
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 28; s++) {
      const t = s / 28;
      const spread = 5 + t * 28;
      const ang = t * Math.PI * 5 + (r * Math.PI * 2) / 3;
      pts.push(new THREE.Vector3(Math.cos(ang) * spread * 0.72, Math.sin(ang) * spread * 0.48, t * 184));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 2.8 - r * 0.35, 6, false);
    const mat = new THREE.MeshBasicMaterial({
      map: texSuite.vfxFrost, color: r === 0 ? 0xf0f9ff : r === 1 ? 0x67e8f9 : 0x0284c7,
      transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(geo, mat);
    root.add(m);
    frostRibbons.push(m);
  }

  // 20 spinning 3D octahedral ice crystals & razor frost spears fanning outward
  const shardGeo = new THREE.ConeGeometry(2.6, 13, 4);
  shardGeo.rotateX(Math.PI / 2);
  const cryGeo = new THREE.OctahedronGeometry(3.6, 0);
  const frostShards: NonNullable<VfxRig['frostShards']> = [];
  for (let i = 0; i < 20; i++) {
    const isSpear = i % 2 === 0;
    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xffffff : i % 3 === 1 ? 0x67e8f9 : 0x38bdf8,
      transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(isSpear ? shardGeo : cryGeo, mat);
    root.add(m);
    frostShards.push({
      mesh: m, phase: i / 20,
      radial: 0.18 + (i % 5) * 0.18,
      theta: (i * 2.3999) % (Math.PI * 2),
      spin: (i % 2 === 0 ? 1 : -1) * (4 + (i % 4) * 2)
    });
  }

  // 4 expanding crescent glacial shock-arcs surging forward
  const arcGeo = new THREE.TorusGeometry(16, 1.5, 6, 18, Math.PI * 1.15);
  const frostArcs: NonNullable<VfxRig['frostArcs']> = [];
  for (let i = 0; i < 4; i++) {
    const am = new THREE.MeshBasicMaterial({
      color: 0xa5f3fc, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(arcGeo, am);
    m.rotation.z = -Math.PI * 0.575;
    root.add(m);
    frostArcs.push({ mesh: m, phase: i / 4 });
  }

  const muzzleGlow = new THREE.Mesh(
    new THREE.OctahedronGeometry(7.5, 0),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  root.add(muzzleGlow);

  return { root, frostRibbons, frostShards, frostArcs, muzzleGlow };
}

// ================= 1. ABYSSAL DRAKE (Ref Image 1: Obsidian Magma Wyvern) =================

function buildAbyssalDrakeRig(tex: DragonTexSuite): DragonRig {
  const root = new THREE.Group();
  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.x = 0.5;
  root.add(tiltGroup);

  const airGroup = new THREE.Group();
  const shadowGroup = new THREE.Group();
  const bodyYaw = new THREE.Group();
  const shadowYaw = new THREE.Group();
  airGroup.add(bodyYaw);
  shadowGroup.add(shadowYaw);
  shadowGroup.scale.set(1, 0.04, 1);
  tiltGroup.add(shadowGroup, airGroup);

  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.36, depthWrite: false });
  const vfx = buildFireChargeVfx(tex);
  tiltGroup.add(vfx.root);

  const rig: DragonRig = {
    dragonId: 'abyssal_drake', root, tiltGroup, airGroup, shadowGroup, bodyYaw, shadowYaw,
    tailSegs: [], shadowTailSegs: [], headGroup: new THREE.Group(), legs: [],
    riderGroup: new THREE.Group(), cloakMesh: new THREE.Mesh(), cloakMat: new THREE.MeshStandardMaterial(),
    vfx, jawOffsetLocal: new THREE.Vector3(0, 5, 29),
    materials: [], baseOpacity: [], baseEmissive: [], shadowMat, yaw: 0, inUse: true
  };

  const mCrimson = registerMat(rig, new THREE.MeshStandardMaterial({ map: tex.abyssalScale, roughness: 0.45, metalness: 0.15, emissive: 0x3b0808, emissiveIntensity: 0.3 }));
  const mObsidian = registerMat(rig, new THREE.MeshStandardMaterial({ map: tex.abyssalMagma, roughness: 0.52, metalness: 0.35, emissive: 0xff4500, emissiveIntensity: 0.45 }));
  const mLava = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0xff7b00, emissive: 0xff5a00, emissiveIntensity: 1.55, roughness: 0.2 }));
  const mWingMem = registerMat(rig, new THREE.MeshStandardMaterial({ map: tex.abyssalWing, emissive: 0x7f1d1d, emissiveIntensity: 0.35, roughness: 0.42, side: THREE.DoubleSide }));
  const mFang = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0xfff5e0, roughness: 0.25, metalness: 0.1 }));
  const mEye = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0xfff176, emissive: 0xff9100, emissiveIntensity: 2.0 }));

  // Muscular crimson quadruped torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(6.8, 16, 6, 12), mCrimson);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 2, 0);
  bodyYaw.add(torso);
  const shTorso = new THREE.Mesh(new THREE.CapsuleGeometry(7.2, 16, 4, 8), shadowMat);
  shTorso.rotation.x = Math.PI / 2;
  shadowYaw.add(shTorso);

  // Glowing molten core chest plate radiating between obsidian collar armor
  const chestCore = new THREE.Mesh(new THREE.SphereGeometry(5.6, 10, 8), mLava);
  chestCore.position.set(0, 4.5, 9.5);
  bodyYaw.add(chestCore);

  // Iconic massive jagged dark-obsidian volcanic shoulder & neck collar spikes (Ref Image 1!)
  const spikeGeo = new THREE.ConeGeometry(2.6, 11.5, 5);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const sp = new THREE.Mesh(spikeGeo, mObsidian);
    const spread = 2.6 + (row % 3) * 2.8;
    sp.position.set(side * spread, 8.2 + (3 - Math.abs(row - 3)) * 0.9, 10 - row * 2.4);
    sp.rotation.set(-0.45 - row * 0.08, 0, side * -0.45);
    sp.scale.setScalar(0.85 + (row % 2) * 0.3);
    bodyYaw.add(sp);
  }

  // 4 strong clawed quadruped legs
  const legGeo = new THREE.CapsuleGeometry(1.9, 7.2, 4, 8);
  const clawGeo = new THREE.ConeGeometry(0.65, 3.0, 4);
  for (const [lx, lz] of [[-5.8, 7], [5.8, 7], [-5.2, -7], [5.2, -7]]) {
    const lg = new THREE.Group();
    lg.position.set(lx, -1.2, lz);
    const mesh = new THREE.Mesh(legGeo, mCrimson);
    mesh.position.y = -4.0;
    lg.add(mesh);
    for (let c = -1; c <= 1; c++) {
      const cl = new THREE.Mesh(clawGeo, mObsidian);
      cl.position.set(c * 1.1, -8.2, 1.4);
      cl.rotation.x = 0.85;
      lg.add(cl);
    }
    bodyYaw.add(lg);
    rig.legs!.push(lg);
  }

  // Armored horned snarling head + gaping jaw lined with sharp white fangs!
  rig.headGroup.position.set(0, 6.2, 15);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(4.2, 7.0, 5, 10), mCrimson);
  neck.rotation.x = Math.PI / 2 - 0.35;
  neck.position.set(0, -1.0, -2.2);
  const skull = new THREE.Mesh(new THREE.CapsuleGeometry(3.8, 7.6, 5, 10), mObsidian);
  skull.rotation.x = Math.PI / 2;
  skull.position.set(0, 1.2, 5.5);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(3.2, 7.5, 6), mObsidian);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.9, 10.8);
  const mawGlow = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 8), mLava);
  mawGlow.position.set(0, -0.4, 7.2);
  const eyeL = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), mEye);
  eyeL.position.set(-2.6, 2.3, 8.2);
  const eyeR = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), mEye);
  eyeR.position.set(2.6, 2.3, 8.2);

  // Twin jagged horns
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(1.1, 7.5, 5), mObsidian);
    h.position.set(s * 2.8, 4.2, 2.4);
    h.rotation.set(-0.75, 0, s * -0.45);
    rig.headGroup.add(h);
  }
  // Upper fangs
  const fangGeo = new THREE.ConeGeometry(0.46, 2.4, 4);
  for (let f = -2; f <= 2; f++) {
    const fg = new THREE.Mesh(fangGeo, mFang);
    fg.rotation.x = Math.PI;
    fg.position.set(f * 0.9, -0.7, 9.2 - Math.abs(f) * 0.9);
    rig.headGroup.add(fg);
  }
  // Articulated gaping lower jaw + lower fangs
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.6, 4.5);
  const jawMesh = new THREE.Mesh(new THREE.CapsuleGeometry(2.4, 6.2, 4, 8), mCrimson);
  jawMesh.rotation.x = Math.PI / 2;
  jawMesh.position.set(0, -0.5, 4.2);
  jawGroup.add(jawMesh);
  for (let f = -2; f <= 2; f++) {
    const fg = new THREE.Mesh(fangGeo, mFang);
    fg.position.set(f * 0.8, 0.9, 6.0 - Math.abs(f) * 0.8);
    jawGroup.add(fg);
  }
  jawGroup.rotation.x = 0.25;
  rig.jawGroup = jawGroup;
  rig.headGroup.add(neck, skull, snout, mawGlow, eyeL, eyeR, jawGroup);
  bodyYaw.add(rig.headGroup);

  // Huge Wyvern Wings with glowing magma-cracked obsidian elbow/wrist spurs!
  const innerMemGeo = makeWingShape([[0, 0], [18, 6], [24, -4], [14, -12], [3, -10]]);
  const outerMemGeo = makeWingShape([[0, 0], [26, 4], [32, -8], [18, -10], [8, -15], [0, -10]]);
  const buildWing = (side: number, isShadow: boolean): { inner: THREE.Group; outer: THREE.Group } => {
    const matBody = isShadow ? shadowMat : mCrimson;
    const matObs = isShadow ? shadowMat : mObsidian;
    const matMem = isShadow ? shadowMat : mWingMem;
    const inner = new THREE.Group();
    inner.position.set(side * 5.2, 5.8, 4.0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(2.0, 18, 4, 8), matBody);
    arm.rotation.z = side * Math.PI / 2;
    arm.position.set(side * 9.5, 1.5, 0);
    const mem1 = new THREE.Mesh(innerMemGeo, matMem);
    mem1.scale.x = side;
    mem1.rotation.x = -Math.PI / 2 + 0.14;
    // Obsidian magma-lit wrist spur cluster (signature detail from Ref Image 1!)
    const spur = new THREE.Mesh(new THREE.ConeGeometry(2.1, 7.5, 5), matObs);
    spur.position.set(side * 19, 3.2, 2.2);
    spur.rotation.set(0.3, 0, side * -0.5);
    const outer = new THREE.Group();
    outer.position.set(side * 19, 1.5, 1.2);
    const spar = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 24, 4, 6), matObs);
    spar.rotation.z = side * Math.PI / 2;
    spar.position.set(side * 12, -1.0, 0);
    const mem2 = new THREE.Mesh(outerMemGeo, matMem);
    mem2.scale.x = side;
    mem2.rotation.x = -Math.PI / 2 + 0.1;
    outer.add(spar, mem2);
    inner.add(arm, mem1, spur, outer);
    return { inner, outer };
  };
  const wl = buildWing(-1, false);
  const wr = buildWing(1, false);
  bodyYaw.add(wl.inner, wr.inner);
  rig.leftWingInner = wl.inner;
  rig.leftWingOuter = wl.outer;
  rig.rightWingInner = wr.inner;
  rig.rightWingOuter = wr.outer;

  const swl = buildWing(-1, true);
  const swr = buildWing(1, true);
  shadowYaw.add(swl.inner, swr.inner);
  rig.shadowLeftWing = swl.inner;
  rig.shadowRightWing = swr.inner;

  // 4-segment articulated tail ending in jagged obsidian-lava club!
  let parentT: THREE.Group = bodyYaw;
  let parentST: THREE.Group = shadowYaw;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 1.5 : 0, i === 0 ? -11.5 : -7.5);
    const r = 3.8 - i * 0.6;
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, 6.2, 4, 8), i === 3 ? mObsidian : mCrimson);
    m.rotation.x = Math.PI / 2;
    m.position.z = -3.0;
    seg.add(m);
    if (i === 3) {
      for (let k = 0; k < 5; k++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(1.5, 6.5, 5), k % 2 === 0 ? mObsidian : mLava);
        sp.position.set(Math.cos((k / 5) * Math.PI * 2) * 2.2, Math.sin((k / 5) * Math.PI * 2) * 1.8, -5.2);
        sp.rotation.x = -Math.PI / 2 + (k - 2) * 0.15;
        seg.add(sp);
      }
    } else {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(1.0, 4.2, 4), mObsidian);
      sp.position.set(0, r + 1.0, -3.0);
      sp.rotation.x = -0.3;
      seg.add(sp);
    }
    parentT.add(seg);
    rig.tailSegs.push(seg);
    parentT = seg;

    const sSeg = new THREE.Group();
    sSeg.position.copy(seg.position);
    const sm = new THREE.Mesh(new THREE.CapsuleGeometry(r * 1.08, 6.2, 3, 6), shadowMat);
    sm.rotation.x = Math.PI / 2;
    sm.position.z = -3.0;
    sSeg.add(sm);
    parentST.add(sSeg);
    rig.shadowTailSegs.push(sSeg);
    parentST = sSeg;
  }

  const rider = buildRiderGroup('#c81e3a');
  rider.group.position.set(0, 8.2, 1.5);
  bodyYaw.add(rider.group);
  rig.riderGroup = rider.group;
  rig.cloakMesh = rider.cloak;
  rig.cloakMat = rider.cloakMat;
  rider.mats.forEach((m) => registerMat(rig, m));

  return rig;
}

// ================= 2. INFERNO DRAGON (Ref Image 2: Day of Dragons Ember Wyrm) =================

function buildInfernoDragonRig(tex: DragonTexSuite): DragonRig {
  const root = new THREE.Group();
  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.x = 0.5;
  root.add(tiltGroup);

  const airGroup = new THREE.Group();
  const shadowGroup = new THREE.Group();
  const bodyYaw = new THREE.Group();
  const shadowYaw = new THREE.Group();
  airGroup.add(bodyYaw);
  shadowGroup.add(shadowYaw);
  shadowGroup.scale.set(1, 0.04, 1);
  tiltGroup.add(shadowGroup, airGroup);

  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.34, depthWrite: false });
  const vfx = buildSolarBlazeVfx(tex);
  tiltGroup.add(vfx.root);

  const rig: DragonRig = {
    dragonId: 'inferno_dragon', root, tiltGroup, airGroup, shadowGroup, bodyYaw, shadowYaw,
    tailSegs: [], shadowTailSegs: [], headGroup: new THREE.Group(), legs: [], flamePlumes: [],
    riderGroup: new THREE.Group(), cloakMesh: new THREE.Mesh(), cloakMat: new THREE.MeshStandardMaterial(),
    vfx, jawOffsetLocal: new THREE.Vector3(0, 7, 30),
    materials: [], baseOpacity: [], baseEmissive: [], shadowMat, yaw: 0, inUse: true
  };

  const mBody = registerMat(rig, new THREE.MeshStandardMaterial({ map: tex.infernoEmber, emissive: 0xff6a00, emissiveIntensity: 0.55, roughness: 0.42, metalness: 0.25 }));
  const mWingMem = registerMat(rig, new THREE.MeshStandardMaterial({ map: tex.infernoWing, emissive: 0xf59e0b, emissiveIntensity: 0.65, roughness: 0.35, side: THREE.DoubleSide }));
  const mBone = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.5, emissive: 0x9a3412, emissiveIntensity: 0.25 }));
  const mFire = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xff9100, emissiveIntensity: 1.8, transparent: true, opacity: 0.9 }));
  const mEye = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfacc15, emissiveIntensity: 2.2 }));

  // Sleek lean ember torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(5.2, 16, 6, 12), mBody);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 2.2, 0);
  bodyYaw.add(torso);
  const shTorso = new THREE.Mesh(new THREE.CapsuleGeometry(5.6, 16, 4, 8), shadowMat);
  shTorso.rotation.x = Math.PI / 2;
  shadowYaw.add(shTorso);

  // Agile legs
  const legGeo = new THREE.CapsuleGeometry(1.3, 6.2, 4, 8);
  for (const [lx, lz] of [[-4.4, 6.2], [4.4, 6.2], [-4.0, -6.5], [4.0, -6.5]]) {
    const lg = new THREE.Group();
    lg.position.set(lx, -0.5, lz);
    const lm = new THREE.Mesh(legGeo, mBody);
    lm.position.y = -3.4;
    lg.add(lm);
    bodyYaw.add(lg);
    rig.legs!.push(lg);
  }

  // Graceful arched S-neck & living golden-orange fire mane streaming from brow to spine!
  rig.headGroup.position.set(0, 8.2, 16.5);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(2.8, 12, 5, 10), mBody);
  neck.rotation.x = Math.PI / 2 - 0.55;
  neck.position.set(0, -2.5, -4.5);
  const skull = new THREE.Mesh(new THREE.CapsuleGeometry(2.6, 6.6, 5, 10), mBody);
  skull.rotation.x = Math.PI / 2;
  skull.position.set(0, 1.5, 4.8);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(2.0, 6.8, 6), mBody);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 1.2, 9.6);
  const eyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), mEye);
  eyeL.position.set(-2.0, 2.3, 6.2);
  const eyeR = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), mEye);
  eyeR.position.set(2.0, 2.3, 6.2);
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.75, 6.5, 5), mBone);
    h.position.set(s * 1.9, 3.8, 1.5);
    h.rotation.set(-0.9, 0, s * -0.35);
    rig.headGroup.add(h);
  }
  rig.headGroup.add(neck, skull, snout, eyeL, eyeR);
  bodyYaw.add(rig.headGroup);

  // Living fire mane plumes down neck & spine (iconic Ref Image 2 look!)
  const plumeGeo = new THREE.ConeGeometry(1.4, 7.5, 5);
  for (let i = 0; i < 12; i++) {
    const pl = new THREE.Mesh(plumeGeo, mFire);
    pl.position.set(0, 7.0 + Math.max(0, 5 - i) * 0.75, 14 - i * 2.5);
    pl.rotation.x = -0.85;
    pl.scale.setScalar(0.85 + (i % 3) * 0.2);
    bodyYaw.add(pl);
    rig.flamePlumes!.push({ mesh: pl, baseScale: pl.scale.x, phase: i * 0.6 });
  }

  // Sweeping huge scalloped ember wings with blazing golden rim & curved thumb claws
  const innerMemGeo = makeWingShape([[0, 0], [20, 6], [24, -10], [16, -15], [5, -11]]);
  const outerMemGeo = makeWingShape([[0, 0], [29, 7], [35, -7], [21, -8], [13, -17], [0, -13]]);
  const buildWing = (side: number, isShadow: boolean) => {
    const mb = isShadow ? shadowMat : mBone;
    const mm = isShadow ? shadowMat : mWingMem;
    const inner = new THREE.Group();
    inner.position.set(side * 4.5, 5.2, 3.8);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 20, 4, 8), mb);
    arm.rotation.z = side * Math.PI / 2;
    arm.position.set(side * 10, 1.8, 0);
    const thumb = new THREE.Mesh(new THREE.ConeGeometry(0.9, 5.5, 5), isShadow ? shadowMat : mFire);
    thumb.position.set(side * 20, 3.2, 2.5);
    thumb.rotation.x = 0.65;
    const mem1 = new THREE.Mesh(innerMemGeo, mm);
    mem1.scale.x = side;
    mem1.rotation.x = -Math.PI / 2 + 0.14;
    const outer = new THREE.Group();
    outer.position.set(side * 20, 1.8, 1.2);
    const spar = new THREE.Mesh(new THREE.CapsuleGeometry(1.0, 28, 4, 6), mb);
    spar.rotation.z = side * Math.PI / 2;
    spar.position.set(side * 14, -0.5, 0);
    const mem2 = new THREE.Mesh(outerMemGeo, mm);
    mem2.scale.x = side;
    mem2.rotation.x = -Math.PI / 2 + 0.08;
    outer.add(spar, mem2);
    inner.add(arm, mem1, thumb, outer);
    return { inner, outer };
  };
  const wl = buildWing(-1, false);
  const wr = buildWing(1, false);
  bodyYaw.add(wl.inner, wr.inner);
  rig.leftWingInner = wl.inner;
  rig.leftWingOuter = wl.outer;
  rig.rightWingInner = wr.inner;
  rig.rightWingOuter = wr.outer;
  const swl = buildWing(-1, true);
  const swr = buildWing(1, true);
  shadowYaw.add(swl.inner, swr.inner);
  rig.shadowLeftWing = swl.inner;
  rig.shadowRightWing = swr.inner;

  // 5-segment sinuous whip tail ending in blazing golden flame brush!
  let pT: THREE.Group = bodyYaw;
  let pST: THREE.Group = shadowYaw;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 1.2 : 0, i === 0 ? -10.5 : -7.2);
    const r = 2.9 - i * 0.42;
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, 6.4, 4, 8), mBody);
    m.rotation.x = Math.PI / 2;
    m.position.z = -3.0;
    seg.add(m);
    if (i === 4) {
      for (let f = 0; f < 4; f++) {
        const fl = new THREE.Mesh(new THREE.ConeGeometry(2.1 - f * 0.35, 11.5 - f * 1.5, 6), mFire);
        fl.rotation.x = -Math.PI / 2;
        fl.position.set((f - 1.5) * 0.6, (f % 2) * 0.6, -7.8);
        seg.add(fl);
        rig.flamePlumes!.push({ mesh: fl, baseScale: 1, phase: f * 1.1 });
      }
    }
    pT.add(seg);
    rig.tailSegs.push(seg);
    pT = seg;

    const sSeg = new THREE.Group();
    sSeg.position.copy(seg.position);
    const sm = new THREE.Mesh(new THREE.CapsuleGeometry(r * 1.1, 6.4, 3, 6), shadowMat);
    sm.rotation.x = Math.PI / 2;
    sm.position.z = -3.0;
    sSeg.add(sm);
    pST.add(sSeg);
    rig.shadowTailSegs.push(sSeg);
    pST = sSeg;
  }

  const rider = buildRiderGroup('#ea580c');
  rider.group.position.set(0, 7.6, 1.5);
  bodyYaw.add(rider.group);
  rig.riderGroup = rider.group;
  rig.cloakMesh = rider.cloak;
  rig.cloakMat = rider.cloakMat;
  rider.mats.forEach((m) => registerMat(rig, m));

  return rig;
}

// ================= 3. NEMESIS DRAGON (Ref Image 3: Wingless Glacial Sea-Serpent Leviathan!) =================

function buildNemesisDragonRig(tex: DragonTexSuite): DragonRig {
  const root = new THREE.Group();
  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.x = 0.5;
  root.add(tiltGroup);

  const airGroup = new THREE.Group();
  const shadowGroup = new THREE.Group();
  const bodyYaw = new THREE.Group();
  const shadowYaw = new THREE.Group();
  airGroup.add(bodyYaw);
  shadowGroup.add(shadowYaw);
  shadowGroup.scale.set(1, 0.04, 1);
  tiltGroup.add(shadowGroup, airGroup);

  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.34, depthWrite: false });
  const vfx = buildFrostTorrentVfx(tex);
  tiltGroup.add(vfx.root);

  const rig: DragonRig = {
    dragonId: 'nemesis_dragon', root, tiltGroup, airGroup, shadowGroup, bodyYaw, shadowYaw,
    tailSegs: [], shadowTailSegs: [], serpentSegs: [], shadowSerpentSegs: [],
    headGroup: new THREE.Group(), whiskers: [],
    riderGroup: new THREE.Group(), cloakMesh: new THREE.Mesh(), cloakMat: new THREE.MeshStandardMaterial(),
    vfx, jawOffsetLocal: new THREE.Vector3(0, 5, 29),
    materials: [], baseOpacity: [], baseEmissive: [], shadowMat, yaw: 0, inUse: true
  };

  const mScale = registerMat(rig, new THREE.MeshStandardMaterial({ map: tex.nemesisScale, roughness: 0.34, metalness: 0.3, emissive: 0x082f49, emissiveIntensity: 0.38 }));
  const mFin = registerMat(rig, new THREE.MeshStandardMaterial({ map: tex.nemesisFin, emissive: 0x38bdf8, emissiveIntensity: 0.72, transparent: true, opacity: 0.94, roughness: 0.25, side: THREE.DoubleSide }));
  const mSpine = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.4 }));
  const mEye = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 2.5 }));

  const pecFinGeo = makeWingShape([[0, 0], [18, 9], [24, 0], [14, -10], [2, -7]]);
  const dorsalFinGeo = makeWingShape([[0, 0], [10, 12], [14, 4], [7, -2]]);
  const tailFanGeo = makeWingShape([[0, 0], [16, 12], [19, 2], [12, 0], [19, -2], [16, -12]]);

  // 8-segment undulating sea-serpent body (NO bat wings — exact Ref Image 3!)
  let pS: THREE.Group = bodyYaw;
  let pSS: THREE.Group = shadowYaw;
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 3.5 : 0, i === 0 ? 11 : -8.2);
    const r = Math.max(1.8, 5.4 - i * 0.46);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, 7.6, 5, 10), mScale);
    m.rotation.x = Math.PI / 2;
    m.position.z = -3.8;
    seg.add(m);

    // Dark jagged dorsal spine on every segment
    const dSp = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.4 - i * 0.3, 4), mSpine);
    dSp.position.set(0, r + 1.4, -3.5);
    dSp.rotation.x = -0.35;
    seg.add(dSp);

    // Tall swept ribbed cyan collar fin & mid-body dorsal fins
    if (i === 0 || i === 3 || i === 5) {
      const df = new THREE.Mesh(dorsalFinGeo, mFin);
      df.rotation.y = Math.PI / 2;
      df.scale.setScalar(i === 0 ? 1.15 : 0.8);
      df.position.set(0, r - 0.5, -1.0);
      seg.add(df);
    }

    // Dramatic sweeping left & right ribbed pectoral wing-fins on segment 1 (exact match to Ref Image 3!)
    if (i === 1) {
      const fl = new THREE.Group();
      const flm = new THREE.Mesh(pecFinGeo, mFin);
      flm.scale.x = -1;
      flm.rotation.x = -Math.PI / 2 + 0.2;
      fl.position.set(-4.2, 0.5, -2.5);
      fl.add(flm);
      seg.add(fl);
      rig.leftWingInner = fl;

      const fr = new THREE.Group();
      const frm = new THREE.Mesh(pecFinGeo, mFin);
      frm.rotation.x = -Math.PI / 2 + 0.2;
      fr.position.set(4.2, 0.5, -2.5);
      fr.add(frm);
      seg.add(fr);
      rig.rightWingInner = fr;
    }

    // Flowing ventral side fins on segments 2 & 4
    if (i === 2 || i === 4) {
      for (const s of [-1, 1]) {
        const vf = new THREE.Mesh(dorsalFinGeo, mFin);
        vf.scale.set(0.68, 0.68, 0.8);
        vf.rotation.set(-Math.PI / 2 + 0.35, 0, s < 0 ? Math.PI : 0);
        vf.position.set(s * r, -1.0, -3.0);
        seg.add(vf);
      }
    }

    // Huge fanned icy-cyan ribbed tail fin on final segment!
    if (i === 7) {
      const tf = new THREE.Mesh(tailFanGeo, mFin);
      tf.rotation.set(0, Math.PI / 2, 0);
      tf.position.set(0, 0, -6.5);
      seg.add(tf);
    }

    pS.add(seg);
    rig.serpentSegs!.push(seg);
    pS = seg;

    // Matching shadow serpent segment
    const sSeg = new THREE.Group();
    sSeg.position.copy(seg.position);
    const sm = new THREE.Mesh(new THREE.CapsuleGeometry(r * 1.1, 7.6, 3, 6), shadowMat);
    sm.rotation.x = Math.PI / 2;
    sm.position.z = -3.8;
    sSeg.add(sm);
    if (i === 1) {
      const sfl = new THREE.Group();
      const sflm = new THREE.Mesh(pecFinGeo, shadowMat);
      sflm.scale.x = -1;
      sflm.rotation.x = -Math.PI / 2;
      sfl.position.set(-4.2, 0, -2.5);
      sfl.add(sflm);
      sSeg.add(sfl);
      rig.shadowLeftWing = sfl;

      const sfr = new THREE.Group();
      const sfrm = new THREE.Mesh(pecFinGeo, shadowMat);
      sfrm.rotation.x = -Math.PI / 2;
      sfr.position.set(4.2, 0, -2.5);
      sfr.add(sfrm);
      sSeg.add(sfr);
      rig.shadowRightWing = sfr;
    }
    if (i === 7) {
      const stf = new THREE.Mesh(tailFanGeo, shadowMat);
      stf.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      stf.position.set(0, 0, -6.5);
      sSeg.add(stf);
    }
    pSS.add(sSeg);
    rig.shadowSerpentSegs!.push(sSeg);
    pSS = sSeg;
  }

  // Fierce streamlined midnight-navy Leviathan head with piercing white eyes & 6 flowing cyan whiskers!
  rig.headGroup.position.set(0, 5.2, 13.5);
  const skull = new THREE.Mesh(new THREE.CapsuleGeometry(3.7, 7.2, 5, 10), mScale);
  skull.rotation.x = Math.PI / 2;
  skull.position.set(0, 0.5, 4.0);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(3.1, 7.0, 6), mScale);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.3, 9.2);
  // Piercing glowing pure-white almond eyes (signature Ref Image 3!)
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), mEye);
  eyeL.scale.set(0.7, 0.6, 1.35);
  eyeL.position.set(-2.9, 1.6, 5.6);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), mEye);
  eyeR.scale.set(0.7, 0.6, 1.35);
  eyeR.position.set(2.9, 1.6, 5.6);

  // Dark swept-back horns + glowing cyan cheek fin flares
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(1.2, 8.2, 5), mSpine);
    h.position.set(s * 2.5, 3.6, 0.8);
    h.rotation.set(-1.05, 0, s * -0.3);
    rig.headGroup.add(h);

    // 3 flowing luminous icy-cyan barbels/whiskers per side
    for (let w = 0; w < 3; w++) {
      const wg = new THREE.ConeGeometry(0.45 - w * 0.08, 12.5 - w * 2.0, 4);
      const wm = new THREE.Mesh(wg, mFin);
      wm.position.set(s * (3.1 + w * 0.35), -0.8 - w * 0.4, 7.2 - w * 2.2);
      wm.rotation.set(Math.PI * 0.65, 0, s * -0.45);
      rig.headGroup.add(wm);
      rig.whiskers!.push({ mesh: wm, side: s, phase: w * 1.1 });
    }
  }
  rig.headGroup.add(skull, snout, eyeL, eyeR);
  bodyYaw.add(rig.headGroup);

  const rider = buildRiderGroup('#38bdf8');
  rider.group.position.set(0, 8.6, 3.0);
  bodyYaw.add(rider.group);
  rig.riderGroup = rider.group;
  rig.cloakMesh = rider.cloak;
  rig.cloakMat = rider.cloakMat;
  rider.mats.forEach((m) => registerMat(rig, m));

  return rig;
}

// ================= SHARED ANIMATION & VFX UPDATE FUNCTIONS =================

function animateDragonRig(
  rig: DragonRig,
  angle: number,
  time: number,
  moving: boolean,
  tailWhip: number,
  breathing: boolean,
  breathAngle: number,
  cloakColor: string,
  level: number,
  dt: number,
  scaleX = 1,
  scaleY = 1,
  opacity = 1,
  hitFlash = false
) {
  const hover = 18 + Math.sin(time * (moving ? 5.2 : 3.2)) * 3.8;
  const flap = Math.sin(time * (moving ? 9.5 : 5.0));
  const whip = tailWhip > 0 ? Math.sin(time * 38) * 0.62 : Math.sin(time * 3.1) * 0.14;
  const sizeScale = 1 + Math.min(9, Math.max(0, level - 1)) * 0.022;

  const targetYaw = Math.atan2(Math.cos(angle), Math.sin(angle));
  const yDiff = Math.atan2(Math.sin(targetYaw - rig.yaw), Math.cos(targetYaw - rig.yaw));
  rig.yaw += yDiff * Math.min(1, dt * 16);

  rig.airGroup.position.set(0, hover, 0);
  rig.airGroup.scale.set(sizeScale * scaleX, sizeScale * scaleY, sizeScale);
  rig.shadowGroup.position.set(0, 0, 0);
  const altShadow = Math.max(0.84, 1 - (hover - 18) * 0.015);
  rig.shadowGroup.scale.set(sizeScale * altShadow * scaleX, 0.04, sizeScale * altShadow);
  rig.shadowMat.opacity = Math.max(0.2, 0.36 - (hover - 18) * 0.01) * opacity;

  rig.bodyYaw.rotation.y = rig.yaw;
  rig.shadowYaw.rotation.y = rig.yaw;
  // Subtle dynamic bank during turn!
  rig.bodyYaw.rotation.z = Math.max(-0.28, Math.min(0.28, -yDiff * 0.32));

  // Articulated flapping wings (synced identically on ground shadow!)
  if (rig.dragonId === 'nemesis_dragon') {
    if (rig.leftWingInner) rig.leftWingInner.rotation.z = 0.25 + flap * 0.42;
    if (rig.rightWingInner) rig.rightWingInner.rotation.z = -(0.25 + flap * 0.42);
    if (rig.shadowLeftWing) rig.shadowLeftWing.rotation.z = 0.25 + flap * 0.42;
    if (rig.shadowRightWing) rig.shadowRightWing.rotation.z = -(0.25 + flap * 0.42);
    if (rig.serpentSegs && rig.shadowSerpentSegs) {
      for (let i = 0; i < rig.serpentSegs.length; i++) {
        const wave = Math.sin(time * (moving ? 6.8 : 4.2) - i * 0.65) * (0.14 + (tailWhip > 0 ? 0.22 : 0));
        rig.serpentSegs[i].rotation.y = wave;
        rig.shadowSerpentSegs[i].rotation.y = wave;
        rig.serpentSegs[i].position.y = i === 0 ? 3.5 : Math.sin(time * 5.2 - i * 0.7) * 0.9;
      }
    }
    if (rig.whiskers) {
      for (const w of rig.whiskers) {
        w.mesh.rotation.x = Math.PI * 0.65 + Math.sin(time * 7 + w.phase) * 0.16;
      }
    }
  } else {
    const innerZ = flap * 0.56 + 0.12;
    const outerZ = flap * 0.32 - 0.18;
    if (rig.leftWingInner) rig.leftWingInner.rotation.z = innerZ;
    if (rig.rightWingInner) rig.rightWingInner.rotation.z = -innerZ;
    if (rig.leftWingOuter) rig.leftWingOuter.rotation.z = outerZ;
    if (rig.rightWingOuter) rig.rightWingOuter.rotation.z = -outerZ;
    if (rig.shadowLeftWing) rig.shadowLeftWing.rotation.z = innerZ * 0.35;
    if (rig.shadowRightWing) rig.shadowRightWing.rotation.z = -innerZ * 0.35;
    for (let i = 0; i < rig.tailSegs.length; i++) {
      const a = whip * (0.65 + i * 0.25) + Math.sin(time * 4 - i * 0.7) * 0.08;
      rig.tailSegs[i].rotation.y = a;
      rig.shadowTailSegs[i].rotation.y = a;
    }
    if (rig.legs) {
      rig.legs.forEach((lg, idx) => {
        lg.rotation.x = 0.28 + Math.sin(time * 3.5 + idx) * 0.08;
      });
    }
    if (rig.flamePlumes) {
      for (const fp of rig.flamePlumes) {
        fp.mesh.scale.y = fp.baseScale * (0.88 + Math.sin(time * 16 + fp.phase) * 0.22);
      }
    }
  }

  // Head breath roar & jaw gape
  rig.headGroup.rotation.x = breathing ? -0.14 : Math.sin(time * 2.5) * 0.05;
  if (rig.jawGroup) rig.jawGroup.rotation.x = breathing ? 0.58 : 0.2 + Math.abs(Math.sin(time * 3.2)) * 0.08;

  // Rider cloak tint & wind wave
  rig.cloakMat.color.set(cloakColor || '#c81e3a');
  rig.cloakMesh.rotation.x = (moving ? 0.92 : 0.55) + Math.sin(time * (moving ? 14 : 6)) * 0.14;

  // Opacity & Hit Flash
  for (let i = 0; i < rig.materials.length; i++) {
    const m = rig.materials[i];
    const nextOp = rig.baseOpacity[i] * opacity;
    if (Math.abs(m.opacity - nextOp) > 0.01) m.opacity = nextOp;
    const nextTr = nextOp < 0.99 || rig.baseOpacity[i] < 0.99;
    if (m.transparent !== nextTr) m.transparent = nextTr;
    const nextEm = hitFlash ? Math.max(rig.baseEmissive[i], 1.8) : rig.baseEmissive[i];
    if (Math.abs(m.emissiveIntensity - nextEm) > 0.01) m.emissiveIntensity = nextEm;
  }

  // Update the 3 completely distinct 3D Skill 1 VFX!
  rig.vfx.root.visible = breathing;
  if (breathing) {
    const bYaw = Math.atan2(Math.cos(breathAngle), Math.sin(breathAngle));
    const jawW = rig.jawOffsetLocal.clone().multiplyScalar(sizeScale).applyAxisAngle(new THREE.Vector3(0, 1, 0), rig.yaw);
    rig.vfx.root.position.set(jawW.x, hover + jawW.y, jawW.z);
    rig.vfx.root.rotation.set(0, bYaw, 0);

    if (rig.dragonId === 'abyssal_drake') {
      // Wide roaring volumetric dragonfire torrent!
      const [outer, inner] = rig.vfx.fireCones!;
      const om = outer.material as THREE.MeshBasicMaterial;
      const im = inner.material as THREE.MeshBasicMaterial;
      if (om.map) om.map.offset.y = -(time * 2.8) % 1;
      if (im.map) im.map.offset.y = -(time * 3.8) % 1;
      outer.rotation.z = time * 1.4;
      inner.rotation.z = -time * 2.1;
      for (const h of rig.vfx.fireHelices!) h.rotation.z = time * 6.5;
      for (const p of rig.vfx.firePuffs!) {
        const t = (time * 2.2 + p.phase) % 1;
        const dist = t * 172;
        p.mesh.position.set(p.spreadX * dist * 0.55, p.spreadY * dist * 0.55, dist);
        p.mesh.scale.setScalar(p.baseScale * (0.45 + t * 2.2));
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      }
      if (rig.vfx.muzzleGlow) rig.vfx.muzzleGlow.scale.setScalar(0.9 + Math.sin(time * 24) * 0.2);
    } else if (rig.dragonId === 'inferno_dragon') {
      // Concentrated piercing solar-plasma lance beam with racing golden rings & starbursts!
      const sm = rig.vfx.solarBeamSheath!.material as THREE.MeshBasicMaterial;
      if (sm.map) sm.map.offset.y = -(time * 4.2) % 1;
      const pulse = 1 + Math.sin(time * 28) * 0.16;
      rig.vfx.solarBeamCore!.scale.set(pulse, pulse, 1);
      for (const r of rig.vfx.solarRings!) {
        const t = (time * 2.4 + r.phase) % 1;
        r.mesh.position.z = t * 202;
        r.mesh.rotation.z = time * 5.2 + r.phase * 6;
        r.mesh.scale.setScalar(0.75 + Math.sin(t * Math.PI) * 0.65);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(t * Math.PI) * 0.92;
      }
      rig.vfx.solarMuzzleStar!.rotation.z = time * 4.8;
      rig.vfx.solarImpactGroup!.rotation.set(time * 3, time * 4, 0);
      rig.vfx.solarImpactGroup!.scale.setScalar(0.85 + Math.sin(time * 22) * 0.22);
    } else {
      // Sweeping triple-helix glacial frost wave + spinning ice crystals + crescent shock-arcs!
      rig.vfx.frostRibbons!.forEach((rb, idx) => {
        rb.rotation.z = time * (idx === 0 ? 3.2 : idx === 1 ? -2.6 : 4.0) + idx * 2.1;
        const rm = rb.material as THREE.MeshBasicMaterial;
        if (rm.map) rm.map.offset.x = -(time * 2.4) % 1;
      });
      for (const sh of rig.vfx.frostShards!) {
        const t = (time * 1.9 + sh.phase) % 1;
        const dist = t * 186;
        const r = sh.radial * (10 + t * 56);
        sh.mesh.position.set(Math.cos(sh.theta + time * 1.8) * r, Math.sin(sh.theta + time * 1.8) * r * 0.68, dist);
        sh.mesh.rotation.z += sh.spin * dt;
        sh.mesh.scale.setScalar(0.6 + Math.sin(t * Math.PI) * 0.75);
        (sh.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.95;
      }
      for (const arc of rig.vfx.frostArcs!) {
        const t = (time * 1.65 + arc.phase) % 1;
        arc.mesh.position.z = t * 184;
        arc.mesh.scale.setScalar(0.55 + t * 1.85);
        (arc.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(t * Math.PI) * 0.88;
      }
      if (rig.vfx.muzzleGlow) rig.vfx.muzzleGlow.rotation.set(time * 5, time * 4, 0);
    }
  }
}

function buildStrikeRig(dragonId: DragonId): StrikeRig {
  const root = new THREE.Group();
  root.visible = false;
  const col = dragonId === 'nemesis_dragon' ? 0x38bdf8 : dragonId === 'inferno_dragon' ? 0xf59e0b : 0xff3d00;
  const hi = dragonId === 'nemesis_dragon' ? 0xe0f2fe : 0xfef08a;

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(18, 1.5, 6, 20),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  ring.rotation.x = Math.PI / 2 - 0.35;

  const proj = new THREE.Group();
  if (dragonId === 'abyssal_drake') {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(7.5, 34, 5), new THREE.MeshStandardMaterial({ color: 0x2a1a22, emissive: 0xff4500, emissiveIntensity: 1.4, roughness: 0.4 }));
    spike.rotation.x = Math.PI;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(6.2, 0), new THREE.MeshBasicMaterial({ color: hi }));
    core.position.y = 6;
    proj.add(spike, core);
  } else if (dragonId === 'inferno_dragon') {
    const meteor = new THREE.Mesh(new THREE.DodecahedronGeometry(9.5, 0), new THREE.MeshBasicMaterial({ color: col }));
    const tail = new THREE.Mesh(new THREE.ConeGeometry(8.5, 38, 10), new THREE.MeshBasicMaterial({ color: hi, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }));
    tail.position.y = 19;
    proj.add(meteor, tail);
  } else {
    const lance = new THREE.Mesh(new THREE.OctahedronGeometry(8.5, 0), new THREE.MeshBasicMaterial({ color: hi, transparent: true, opacity: 0.92 }));
    lance.scale.set(0.65, 2.8, 0.65);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(11, 1.1, 6, 16), new THREE.MeshBasicMaterial({ color: col, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.85 }));
    halo.rotation.x = Math.PI / 2;
    proj.add(lance, halo);
  }
  root.add(ring, proj);
  return { dragonId, root, ring, proj, inUse: false };
}

// ================= GAMEPLAY MANAGER (SHARES EXISTING #three-canvas SCENE) =================

export class ThreeDragonManager {
  private scene: THREE.Scene;
  private texSuite: DragonTexSuite;
  private dragonRigs = new Map<string, DragonRig>();
  private strikePool: StrikeRig[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.texSuite = makeDragonTextures();
  }

  private getOrCreateRig(key: string, dragonId: DragonId): DragonRig {
    const existing = this.dragonRigs.get(key);
    if (existing && existing.dragonId === dragonId) {
      existing.inUse = true;
      existing.root.visible = true;
      return existing;
    }
    if (existing) {
      this.scene.remove(existing.root);
      this.disposeRig(existing);
    }
    const created =
      dragonId === 'nemesis_dragon'
        ? buildNemesisDragonRig(this.texSuite)
        : dragonId === 'inferno_dragon'
        ? buildInfernoDragonRig(this.texSuite)
        : buildAbyssalDrakeRig(this.texSuite);
    this.scene.add(created.root);
    this.dragonRigs.set(key, created);
    return created;
  }

  update(
    dragons: DragonRenderEntry[],
    strikes: DragonStrikeEntry[],
    camX: number,
    camY: number,
    logicalW: number,
    logicalH: number,
    time: number,
    dt: number
  ): number {
    for (const r of this.dragonRigs.values()) r.inUse = false;
    let visible = 0;

    for (const d of dragons) {
      const pad = 120;
      if (d.x < camX - pad || d.x > camX + logicalW + pad || d.y < camY - pad || d.y > camY + logicalH + pad) continue;
      const rig = this.getOrCreateRig(d.id, d.dragonId);
      visible++;
      rig.root.position.set(d.x - camX, -(d.y - camY), 280);
      animateDragonRig(
        rig, d.angle, time, d.moving, d.tailWhip, d.breathing, d.breathAngle,
        d.cloakColor, d.level, dt, d.scaleX ?? 1, d.scaleY ?? 1, d.opacity ?? 1, !!d.hitFlash
      );
    }

    for (const [k, r] of this.dragonRigs.entries()) {
      if (!r.inUse) {
        r.root.visible = false;
        if (this.dragonRigs.size > 12) {
          this.scene.remove(r.root);
          this.disposeRig(r);
          this.dragonRigs.delete(k);
        }
      }
    }

    // Falling Ultra-HD 3D Skill 2 Strikes
    for (const sr of this.strikePool) sr.inUse = false;
    for (const st of strikes) {
      if (st.x < camX - 60 || st.x > camX + logicalW + 60 || st.y < camY - 120 || st.y > camY + logicalH + 60) continue;
      let sr = this.strikePool.find((x) => !x.inUse && x.dragonId === st.dragonId);
      if (!sr) {
        if (this.strikePool.length >= 24) break;
        sr = buildStrikeRig(st.dragonId);
        this.scene.add(sr.root);
        this.strikePool.push(sr);
      }
      sr.inUse = true;
      sr.root.visible = true;
      visible++;
      const p = Math.max(0, Math.min(1, st.progress));
      sr.root.position.set(st.x - camX, -(st.y - camY), 310);
      sr.ring.scale.setScalar(1.25 - p * 0.35);
      sr.proj.position.y = (1 - p) * 160;
      sr.proj.rotation.y = time * 8;
    }
    for (const sr of this.strikePool) {
      if (!sr.inUse) sr.root.visible = false;
    }

    return visible;
  }

  private disposeRig(rig: DragonRig) {
    rig.materials.forEach((m) => m.dispose());
    rig.shadowMat.dispose();
  }

  destroy() {
    for (const r of this.dragonRigs.values()) {
      this.scene.remove(r.root);
      this.disposeRig(r);
    }
    this.dragonRigs.clear();
    for (const sr of this.strikePool) this.scene.remove(sr.root);
    this.strikePool = [];
    Object.values(this.texSuite).forEach((t) => t.dispose());
  }
}

// ================= SINGLE-CONTEXT 3D MYTHICAL SHOP PREVIEWER =================

export class ThreeDragonShopPreview {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private texSuite: DragonTexSuite;
  private rigs: Partial<Record<DragonId, DragonRig>> = {};
  private lastTs = 0;

  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 2.0, 1, 800);
    this.camera.position.set(0, 48, 128);
    this.camera.lookAt(0, 16, 12);

    const hemi = new THREE.HemisphereLight(0xfff8e7, 0x1e293b, 1.35);
    const key = new THREE.DirectionalLight(0xffe9ba, 2.2);
    key.position.set(80, 110, 90);
    const rim = new THREE.DirectionalLight(0x67e8f9, 1.15);
    rim.position.set(-90, 40, -60);
    this.scene.add(hemi, key, rim);

    this.texSuite = makeDragonTextures();

    try {
      this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.2;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      this.renderer.setSize(420, 210, false);
    } catch {
      this.renderer = null;
    }
  }

  isActive(): boolean {
    return this.renderer !== null;
  }

  renderToCanvas(target: HTMLCanvasElement, dragonId: DragonId, time: number, breathOn: boolean, tailWhip: number) {
    if (!this.renderer) return;
    const now = performance.now();
    const dt = this.lastTs > 0 ? Math.min(0.05, (now - this.lastTs) / 1000) : 0.016;
    this.lastTs = now;

    if (!this.rigs[dragonId]) {
      const r =
        dragonId === 'nemesis_dragon'
          ? buildNemesisDragonRig(this.texSuite)
          : dragonId === 'inferno_dragon'
          ? buildInfernoDragonRig(this.texSuite)
          : buildAbyssalDrakeRig(this.texSuite);
      r.tiltGroup.rotation.x = 0.08;
      this.scene.add(r.root);
      this.rigs[dragonId] = r;
    }

    for (const [id, r] of Object.entries(this.rigs)) {
      if (r) r.root.visible = id === dragonId;
    }
    const rig = this.rigs[dragonId]!;
    const orbitAng = Math.sin(time * 0.55) * 0.35 + (breathOn ? 0.15 : 0.55);
    const breathAng = orbitAng;
    animateDragonRig(
      rig, orbitAng, time, true, tailWhip, breathOn, breathAng,
      dragonId === 'nemesis_dragon' ? '#38bdf8' : dragonId === 'inferno_dragon' ? '#ea580c' : '#c81e3a',
      1, dt
    );

    const w = target.width || 420;
    const h = target.height || 210;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.position.set(breathOn ? -18 : 0, 44, dragonId === 'nemesis_dragon' ? 120 : 138);
    this.camera.lookAt(breathOn ? 22 : 0, 18, 0);
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(w, h, false);
    this.renderer.render(this.scene, this.camera);

    const ctx = target.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w * 0.48, h * 0.56, 12, w * 0.48, h * 0.56, w * 0.52);
      grad.addColorStop(0, dragonId === 'nemesis_dragon' ? 'rgba(14,165,233,0.34)' : dragonId === 'inferno_dragon' ? 'rgba(245,158,11,0.34)' : 'rgba(255,82,27,0.36)');
      grad.addColorStop(1, 'rgba(5,7,14,0.98)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(this.renderer.domElement, 0, 0, w, h);
    }
  }

  destroy() {
    for (const r of Object.values(this.rigs)) {
      if (!r) continue;
      this.scene.remove(r.root);
      r.materials.forEach((m) => m.dispose());
      r.shadowMat.dispose();
    }
    this.rigs = {};
    Object.values(this.texSuite).forEach((t) => t.dispose());
    this.renderer?.dispose();
    this.renderer = null;
  }
}
