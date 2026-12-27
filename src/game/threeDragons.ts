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

// ================= PAIRED 512×512 PBR TEXTURE SUITE =================

interface PbrTexSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

function makeTex(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  opts?: { repeat?: boolean; srgb?: boolean }
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = opts?.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (opts?.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeDragonPbrEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#182440');
  grad.addColorStop(0.32, '#40567d');
  grad.addColorStop(0.49, '#ffdbb0');
  grad.addColorStop(0.56, '#7a2b1d');
  grad.addColorStop(1.0, '#0f0b12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  const sun = ctx.createRadialGradient(184, 34, 2, 184, 34, 44);
  sun.addColorStop(0, 'rgba(255,250,228,1)');
  sun.addColorStop(0.38, 'rgba(255,205,130,0.68)');
  sun.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(130, 0, 110, 88);

  const rim = ctx.createRadialGradient(60, 44, 2, 60, 44, 48);
  rim.addColorStop(0, 'rgba(125,211,252,0.9)');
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

function makeDiamondScaleSet(
  seed: number,
  pal: { dark: string; mid: string; light: string; seam: string; ridge: string; em?: string; roughBase: number; roughHi: number; cells: number }
): PbrTexSet {
  const S = 512;
  const rng = seededRand(seed);
  const step = S / pal.cells;
  const half = step * 0.5;
  const mapC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  const emC = pal.em ? document.createElement('canvas') : null;
  for (const cv of [mapC, bmpC, rghC, emC]) {
    if (!cv) continue;
    cv.width = S;
    cv.height = S;
  }
  const mctx = mapC.getContext('2d')!;
  const bctx = bmpC.getContext('2d')!;
  const rctx = rghC.getContext('2d')!;
  const ectx = emC ? emC.getContext('2d')! : null;

  mctx.fillStyle = pal.seam;
  mctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#141414';
  bctx.fillRect(0, 0, S, S);
  const baseR = Math.round(pal.roughBase * 255);
  const hiR = Math.round(pal.roughHi * 255);
  rctx.fillStyle = `rgb(${Math.min(255, baseR + 40)},${Math.min(255, baseR + 40)},${Math.min(255, baseR + 40)})`;
  rctx.fillRect(0, 0, S, S);
  if (ectx && pal.em) {
    ectx.fillStyle = pal.em;
    ectx.fillRect(0, 0, S, S);
  }

  for (let row = -1; row <= pal.cells + 1; row++) {
    const off = (row & 1) === 0 ? 0 : half;
    const cy = row * step;
    for (let col = -1; col <= pal.cells + 1; col++) {
      const cx = col * step + off;
      const jitter = (rng() - 0.5) * 0.16;
      const w = half * (1.06 + jitter * 0.2);
      const h = step * 0.72;

      const drawDiamond = (ctx: CanvasRenderingContext2D, scale: number) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - h * 0.55 * scale);
        ctx.quadraticCurveTo(cx + w * 0.92 * scale, cy - h * 0.08 * scale, cx, cy + h * 0.85 * scale);
        ctx.quadraticCurveTo(cx - w * 0.92 * scale, cy - h * 0.08 * scale, cx, cy - h * 0.55 * scale);
        ctx.closePath();
      };

      // Albedo gradient per scale (deep recessed base -> warm glossy crest)
      drawDiamond(mctx, 1.0);
      const mg = mctx.createLinearGradient(cx, cy - h * 0.5, cx, cy + h * 0.85);
      mg.addColorStop(0.0, pal.dark);
      mg.addColorStop(0.55, rng() > 0.35 ? pal.mid : pal.dark);
      mg.addColorStop(1.0, pal.light);
      mctx.fillStyle = mg;
      mctx.fill();
      mctx.strokeStyle = pal.seam;
      mctx.lineWidth = 1.6;
      mctx.stroke();

      // Subtle central keel ridge on each scale
      mctx.strokeStyle = pal.ridge;
      mctx.lineWidth = 1.25;
      mctx.beginPath();
      mctx.moveTo(cx, cy - h * 0.15);
      mctx.lineTo(cx, cy + h * 0.74);
      mctx.stroke();

      // Sculpted height map for bump relief
      drawDiamond(bctx, 0.96);
      const bg = bctx.createRadialGradient(cx, cy + h * 0.22, step * 0.06, cx, cy + h * 0.1, step * 0.75);
      bg.addColorStop(0.0, '#f2f2f2');
      bg.addColorStop(0.65, '#8c8c8c');
      bg.addColorStop(1.0, '#1e1e1e');
      bctx.fillStyle = bg;
      bctx.fill();
      bctx.strokeStyle = '#ffffff';
      bctx.lineWidth = 1.1;
      bctx.beginPath();
      bctx.moveTo(cx, cy - h * 0.12);
      bctx.lineTo(cx, cy + h * 0.72);
      bctx.stroke();

      // Glossy crest roughness, matte interstitial seams
      drawDiamond(rctx, 0.9);
      rctx.fillStyle = `rgb(${hiR},${hiR},${hiR})`;
      rctx.fill();

      // Emissive mask keeps centers dark so only seams between scales glow!
      if (ectx) {
        drawDiamond(ectx, 0.87);
        ectx.fillStyle = rng() > 0.82 ? '#1f0802' : '#000000';
        ectx.fill();
      }
    }
  }

  // Fine organic micro-grain & battle-scar streaks
  for (let i = 0; i < 650; i++) {
    const gx = rng() * S;
    const gy = rng() * S;
    mctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
    mctx.fillRect(gx, gy, 2 + rng() * 3, 1.5 + rng() * 2);
  }
  for (let s = 0; s < 14; s++) {
    const sx = rng() * S;
    const sy = rng() * S;
    const ang = rng() * Math.PI * 2;
    const len = 18 + rng() * 44;
    mctx.strokeStyle = 'rgba(0,0,0,0.16)';
    mctx.lineWidth = 1.2;
    mctx.beginPath();
    mctx.moveTo(sx, sy);
    mctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    mctx.stroke();
    bctx.strokeStyle = 'rgba(20,20,20,0.65)';
    bctx.lineWidth = 1.4;
    bctx.beginPath();
    bctx.moveTo(sx, sy);
    bctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    bctx.stroke();
  }

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return {
    map: wrap(mapC, true),
    bumpMap: wrap(bmpC, false),
    roughnessMap: wrap(rghC, false),
    emissiveMap: emC ? wrap(emC, true) : undefined
  };
}

function makeObsidianMagmaSet(): PbrTexSet {
  const S = 512;
  const rng = seededRand(9021);
  const mapC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  const emC = document.createElement('canvas');
  for (const cv of [mapC, bmpC, rghC, emC]) {
    cv.width = S;
    cv.height = S;
  }
  const mctx = mapC.getContext('2d')!;
  const bctx = bmpC.getContext('2d')!;
  const rctx = rghC.getContext('2d')!;
  const ectx = emC.getContext('2d')!;

  mctx.fillStyle = '#1b141d';
  mctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#383838'; // glossy volcanic glass!
  rctx.fillRect(0, 0, S, S);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, S, S);

  // Chiseled dark charcoal-violet basalt facets
  for (let i = 0; i < 160; i++) {
    const px = rng() * S;
    const py = rng() * S;
    const r = 18 + rng() * 44;
    const sides = 3 + Math.floor(rng() * 3);
    const tone = 22 + Math.floor(rng() * 32);
    const drawPoly = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath();
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + rng() * 0.6;
        const rr = r * (0.55 + rng() * 0.55);
        const x = px + Math.cos(a) * rr;
        const y = py + Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    drawPoly(mctx);
    mctx.fillStyle = `rgb(${tone + 6},${tone - 2},${tone + 12})`;
    mctx.fill();
    mctx.strokeStyle = 'rgba(0,0,0,0.45)';
    mctx.lineWidth = 1.5;
    mctx.stroke();

    drawPoly(bctx);
    const bv = 110 + Math.floor(rng() * 120);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fill();

    drawPoly(rctx);
    const rv = 40 + Math.floor(rng() * 55);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fill();
  }

  // Jagged incandescent molten-magma fracture cracks (glow STRICTLY inside cracks!)
  const cracks: [number, number][][] = [];
  for (let c = 0; c < 18; c++) {
    let vx = rng() * S;
    let vy = rng() * S;
    const pts: [number, number][] = [[vx, vy]];
    let ang = rng() * Math.PI * 2;
    for (let k = 0; k < 7; k++) {
      ang += (rng() - 0.5) * 1.3;
      const step = 28 + rng() * 44;
      vx += Math.cos(ang) * step;
      vy += Math.sin(ang) * step;
      pts.push([vx, vy]);
    }
    cracks.push(pts);
  }
  const strokeCrack = (ctx: CanvasRenderingContext2D, pts: [number, number][], col: string, lw: number) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  };
  for (const pts of cracks) {
    strokeCrack(bctx, pts, '#080808', 8);
    strokeCrack(rctx, pts, '#d8d8d8', 9);
    strokeCrack(mctx, pts, '#7c1a04', 9);
    strokeCrack(mctx, pts, '#ff5900', 4.5);
    strokeCrack(mctx, pts, '#fef08a', 1.6);
    strokeCrack(ectx, pts, '#a82200', 10);
    strokeCrack(ectx, pts, '#ff6a00', 5);
    strokeCrack(ectx, pts, '#fff176', 2.0);
  }

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return {
    map: wrap(mapC, true),
    bumpMap: wrap(bmpC, false),
    roughnessMap: wrap(rghC, false),
    emissiveMap: wrap(emC, true)
  };
}

function makeWingMembraneSet(style: 'abyssal' | 'inferno'): PbrTexSet {
  const S = 512;
  const rng = seededRand(style === 'abyssal' ? 404 : 808);
  const mapC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  const emC = document.createElement('canvas');
  for (const cv of [mapC, bmpC, rghC, emC]) {
    cv.width = S;
    cv.height = S;
  }
  const mctx = mapC.getContext('2d')!;
  const bctx = bmpC.getContext('2d')!;
  const rctx = rghC.getContext('2d')!;
  const ectx = emC.getContext('2d')!;

  if (style === 'abyssal') {
    const mg = mctx.createLinearGradient(0, 0, S, S);
    mg.addColorStop(0.0, '#7f1d1d');
    mg.addColorStop(0.45, '#b91c1c');
    mg.addColorStop(0.78, '#4c1420');
    mg.addColorStop(1.0, '#220b16');
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, S, S);

    const eg = ectx.createLinearGradient(0, 0, S, S);
    eg.addColorStop(0.0, '#5a1204');
    eg.addColorStop(0.55, '#2b0908');
    eg.addColorStop(1.0, '#050104');
    ectx.fillStyle = eg;
    ectx.fillRect(0, 0, S, S);
  } else {
    const mg = mctx.createLinearGradient(0, 0, 0, S);
    mg.addColorStop(0.0, '#2a1208');
    mg.addColorStop(0.5, '#6e230d');
    mg.addColorStop(0.84, '#f97316');
    mg.addColorStop(1.0, '#fef08a');
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, S, S);

    const eg = ectx.createLinearGradient(0, 0, 0, S);
    eg.addColorStop(0.0, '#0e0401');
    eg.addColorStop(0.55, '#421402');
    eg.addColorStop(0.86, '#ff6d00');
    eg.addColorStop(1.0, '#fff59d');
    ectx.fillStyle = eg;
    ectx.fillRect(0, 0, S, S);
  }

  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#707070';
  rctx.fillRect(0, 0, S, S);

  // Leathery anatomical stretch creases
  for (let i = 0; i < 48; i++) {
    const y0 = rng() * S;
    const y1 = y0 + (rng() - 0.5) * 90;
    bctx.strokeStyle = i % 2 === 0 ? 'rgba(220,220,220,0.22)' : 'rgba(20,20,20,0.32)';
    bctx.lineWidth = 2 + rng() * 3;
    bctx.beginPath();
    bctx.moveTo(0, y0);
    bctx.quadraticCurveTo(S * 0.5, (y0 + y1) * 0.5 + (rng() - 0.5) * 40, S, y1);
    bctx.stroke();
  }

  // Mottled membrane translucency pores / scorched patches
  for (let i = 0; i < 220; i++) {
    const px = rng() * S;
    const py = rng() * S;
    const r = 6 + rng() * 24;
    const g = mctx.createRadialGradient(px, py, 0, px, py, r);
    if (style === 'abyssal') {
      g.addColorStop(0, i % 3 === 0 ? 'rgba(255,115,29,0.24)' : 'rgba(28,6,14,0.28)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      g.addColorStop(0, i % 3 === 0 ? 'rgba(254,215,102,0.32)' : 'rgba(18,6,2,0.32)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    }
    mctx.fillStyle = g;
    mctx.beginPath();
    mctx.arc(px, py, r, 0, Math.PI * 2);
    mctx.fill();
  }

  // Branching glowing magma / blood capillary veins
  for (let v = 0; v < 22; v++) {
    let x = rng() * S * 0.25;
    let y = rng() * S;
    const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < 6; k++) {
      x += S * 0.14 + rng() * 30;
      y += (rng() - 0.5) * 70;
      pts.push([x, y]);
    }
    const strokeV = (ctx: CanvasRenderingContext2D, col: string, lw: number) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        ctx.quadraticCurveTo(
          (pts[i - 1][0] + pts[i][0]) * 0.5,
          (pts[i - 1][1] + pts[i][1]) * 0.5 + (rng() - 0.5) * 20,
          pts[i][0],
          pts[i][1]
        );
      }
      ctx.stroke();
    };
    strokeV(bctx, 'rgba(240,240,240,0.45)', 3.2);
    strokeV(mctx, style === 'abyssal' ? 'rgba(255,95,20,0.75)' : 'rgba(255,190,50,0.8)', 3.4);
    strokeV(ectx, style === 'abyssal' ? '#ff5500' : '#ff9100', 4.5);
    strokeV(ectx, '#fef08a', 1.4);
  }

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return {
    map: wrap(mapC, true),
    bumpMap: wrap(bmpC, false),
    roughnessMap: wrap(rghC, false),
    emissiveMap: wrap(emC, true)
  };
}

function makeNemesisFinSet(): PbrTexSet {
  const S = 512;
  const mapC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  const emC = document.createElement('canvas');
  for (const cv of [mapC, bmpC, rghC, emC]) {
    cv.width = S;
    cv.height = S;
  }
  const mctx = mapC.getContext('2d')!;
  const bctx = bmpC.getContext('2d')!;
  const rctx = rghC.getContext('2d')!;
  const ectx = emC.getContext('2d')!;

  const g = mctx.createLinearGradient(0, 0, S, 0);
  g.addColorStop(0.0, '#075985');
  g.addColorStop(0.38, '#0ea5e9');
  g.addColorStop(0.76, '#67e8f9');
  g.addColorStop(1.0, '#f0f9ff');
  mctx.fillStyle = g;
  mctx.fillRect(0, 0, S, S);

  const eg = ectx.createLinearGradient(0, 0, S, 0);
  eg.addColorStop(0.0, '#051f33');
  eg.addColorStop(0.5, '#0c4a6e');
  eg.addColorStop(0.85, '#38bdf8');
  eg.addColorStop(1.0, '#e0f2fe');
  ectx.fillStyle = eg;
  ectx.fillRect(0, 0, S, S);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#2d2d2d'; // slick wet translucent fin
  rctx.fillRect(0, 0, S, S);

  // Corrugated pleats & crisp dark-navy curved anatomical fin rays
  const rays = 10;
  for (let i = 0; i <= rays; i++) {
    const y = (i / rays) * S;
    const yStart = S * 0.5 + (y - S * 0.5) * 0.16;
    const strokeRay = (ctx: CanvasRenderingContext2D, col: string, lw: number) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(0, yStart);
      ctx.quadraticCurveTo(S * 0.48, y - 16, S, y);
      ctx.stroke();
    };
    strokeRay(mctx, 'rgba(9, 20, 44, 0.88)', 5.2);
    strokeRay(mctx, 'rgba(186, 230, 253, 0.4)', 1.8);
    strokeRay(bctx, '#ffffff', 9);
    strokeRay(bctx, '#202020', 3.5);
    strokeRay(ectx, '#020617', 6);
  }

  // Fine bioluminescent frost speckles along outer rim
  const rng = seededRand(515);
  for (let i = 0; i < 160; i++) {
    const px = S * 0.45 + rng() * S * 0.55;
    const py = rng() * S;
    mctx.fillStyle = 'rgba(255,255,255,0.28)';
    mctx.beginPath();
    mctx.arc(px, py, 1.5 + rng() * 3.5, 0, Math.PI * 2);
    mctx.fill();
  }

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return {
    map: wrap(mapC, true),
    bumpMap: wrap(bmpC, false),
    roughnessMap: wrap(rghC, false),
    emissiveMap: wrap(emC, true)
  };
}

function makeSoftWispSpriteTex(seed: number): THREE.CanvasTexture {
  const rng = seededRand(seed);
  return makeTex(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // Multi-lobed turbulent cloud (zero hard circle edges!)
    for (let i = 0; i < 20; i++) {
      const a = rng() * Math.PI * 2;
      const dist = i === 0 ? 0 : rng() * s * 0.16;
      const cx = s * 0.5 + Math.cos(a) * dist;
      const cy = s * 0.5 + Math.sin(a) * dist;
      const r = s * (0.16 + rng() * 0.24);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0.0, 'rgba(255,255,255,0.46)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.2)');
      g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function makeDragonTextures() {
  const abyssalScale = makeDiamondScaleSet(101, {
    dark: '#450a0a', mid: '#8b1616', light: '#cf2e22', seam: '#1a0404',
    ridge: 'rgba(255,140,70,0.22)', em: '#260402', roughBase: 0.62, roughHi: 0.34, cells: 14
  });
  const abyssalObsidian = makeObsidianMagmaSet();
  const abyssalWing = makeWingMembraneSet('abyssal');

  const infernoSkin = makeDiamondScaleSet(202, {
    dark: '#140905', mid: '#2d1508', light: '#57250e', seam: '#ff6d00',
    ridge: 'rgba(254,224,102,0.28)', em: '#ff7b00', roughBase: 0.58, roughHi: 0.3, cells: 16
  });
  const infernoWing = makeWingMembraneSet('inferno');

  const nemesisScale = makeDiamondScaleSet(303, {
    dark: '#071126', mid: '#0f2247', light: '#1c3b6e', seam: '#040a18',
    ridge: 'rgba(103,232,249,0.34)', roughBase: 0.32, roughHi: 0.14, cells: 18
  });
  const nemesisFin = makeNemesisFinSet();

  const wispTex = makeSoftWispSpriteTex(707);
  const sparkTex = makeTex(64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0.0, 'rgba(255,255,255,1)');
    g.addColorStop(0.32, 'rgba(255,235,160,0.85)');
    g.addColorStop(1.0, 'rgba(255,120,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  return { abyssalScale, abyssalObsidian, abyssalWing, infernoSkin, infernoWing, nemesisScale, nemesisFin, wispTex, sparkTex };
}

type DragonTexSuite = ReturnType<typeof makeDragonTextures>;

function disposePbrSet(set: PbrTexSet) {
  set.map.dispose();
  set.bumpMap.dispose();
  set.roughnessMap.dispose();
  set.emissiveMap?.dispose();
}

// ================= CUSTOM SCULPTED ORGANIC 3D GEOMETRY BUILDERS =================

/**
 * Lofted organic tube along a CatmullRomCurve3 with variable elliptical cross-section
 * (muscular ribcage, tapered waist, flattened belly, smooth UVs & computed vertex normals).
 */
function makeSculptedCurveBody(
  points: THREE.Vector3[],
  radiiX: number[],
  radiiY?: number[],
  tubularSegs = 22,
  radialSegs = 14,
  bellyFlatten = 0.25
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const ryArr = radiiY ?? radiiX;

  const sampleRadius = (arr: number[], t: number) => {
    if (arr.length === 1) return arr[0];
    const f = t * (arr.length - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(arr.length - 1, i0 + 1);
    const k = f - i0;
    return arr[i0] + (arr[i1] - arr[i0]) * k;
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const upRef = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const tangent = frames.tangents[i];
    // Stabilize twist using world-up orthogonal frame
    let side = new THREE.Vector3().crossVectors(upRef, tangent);
    if (side.lengthSq() < 0.0001) side = new THREE.Vector3(1, 0, 0);
    else side.normalize();
    const up = new THREE.Vector3().crossVectors(tangent, side).normalize();

    const rx = sampleRadius(radiiX, t);
    const ry = sampleRadius(ryArr, t);
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cx = Math.cos(theta) * rx;
      let cy = Math.sin(theta) * ry;
      if (cy < 0) cy *= 1.0 - bellyFlatten;
      const vx = p.x + side.x * cx + up.x * cy;
      const vy = p.y + side.y * cx + up.y * cy;
      const vz = p.z + side.z * cx + up.z * cy;
      positions.push(vx, vy, vz);
      uvs.push(t * 2.5, u * 2.0);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom arched 3D webbed wing membrane spanning between two curved wing-finger bones,
 * featuring realistic aerodynamic camber and a concave scalloped trailing edge!
 */
function makeWebbedWingPanel(
  cA: THREE.CatmullRomCurve3,
  cB: THREE.CatmullRomCurve3,
  scallopDepth = 4.2,
  camberLift = 1.6,
  segsU = 10,
  segsV = 8
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let iu = 0; iu <= segsU; iu++) {
    const u = iu / segsU; // 0 = base, 1 = wingtip trailing edge
    const pA = cA.getPointAt(u);
    const pB = cB.getPointAt(u);
    for (let iv = 0; iv <= segsV; iv++) {
      const v = iv / segsV;
      const arch = Math.sin(v * Math.PI) * camberLift * (0.3 + u * 0.7);
      const x = pA.x + (pB.x - pA.x) * v;
      const y = pA.y + (pB.y - pA.y) * v + arch;
      const z = pA.z + (pB.z - pA.z) * v + Math.sin(v * Math.PI) * scallopDepth * Math.pow(u, 1.8);
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }
  const stride = segsV + 1;
  for (let iu = 0; iu < segsU; iu++) {
    for (let iv = 0; iv < segsV; iv++) {
      const a = iu * stride + iv;
      const b = (iu + 1) * stride + iv;
      const c = (iu + 1) * stride + (iv + 1);
      const d = iu * stride + (iv + 1);
      indices.push(a, d, b, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom corrugated pleated 3D aquatic fin for Nemesis sea-serpent leviathan.
 */
function makePleatedFinGeo(length: number, height: number, sweepBack: number, ribs = 6, doubleLobed = false): THREE.BufferGeometry {
  const segsU = 14;
  const segsV = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let iu = 0; iu <= segsU; iu++) {
    const u = iu / segsU; // 0 = attached root, 1 = outer flowing tip
    for (let iv = 0; iv <= segsV; iv++) {
      const v = iv / segsV; // 0 = bottom edge, 1 = top edge
      const fanSpread = doubleLobed
        ? (v - 0.5) * 2.0 * (0.28 + u * 0.72) * height
        : (v - 0.5) * (0.22 + u * 0.78) * height;
      const notch = doubleLobed ? 1.0 - 0.42 * Math.exp(-Math.pow((v - 0.5) * 5.0, 2.0)) : 1.0 - 0.08 * Math.sin(v * Math.PI * ribs);
      const x = u * length * notch;
      const y = fanSpread + Math.sin(u * Math.PI) * 1.6;
      const pleat = Math.sin(v * Math.PI * ribs * 2.0) * (0.35 + u * 1.15);
      const z = -u * u * sweepBack + pleat;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }
  const stride = segsV + 1;
  for (let iu = 0; iu < segsU; iu++) {
    for (let iv = 0; iv < segsV; iv++) {
      const a = iu * stride + iv;
      const b = (iu + 1) * stride + iv;
      const c = (iu + 1) * stride + (iv + 1);
      const d = iu * stride + (iv + 1);
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ================= VOLUMETRIC GLSL SHADER FACTORIES =================

const GLSL_NOISE_LIB = `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float vnoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.07 + vec3(13.1, 7.7, 5.3);
      a *= 0.5;
    }
    return v;
  }
`;

/**
 * Volumetric dragonfire / solar plasma / glacial cryo-mist shader cone!
 * Zero hard geometry edges via Fresnel rim fade + lengthwise fade + animated FBM turbulence.
 */
function makeVolumetricBreathShader(mode: 'fire' | 'solar' | 'frost', intensity = 1.0): THREE.ShaderMaterial {
  const modeId = mode === 'fire' ? 0.0 : mode === 'solar' ? 1.0 : 2.0;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uMode: { value: modeId },
      uIntensity: { value: intensity }
    },
    vertexShader: `
      uniform float uTime;
      uniform float uMode;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vTurb;
      ${GLSL_NOISE_LIB}
      void main() {
        vUv = uv;
        float dist = uv.y;
        float speed = uMode < 0.5 ? 5.2 : (uMode < 1.5 ? 7.0 : 4.2);
        vec3 nPos = vec3(position.x * 0.09, position.y * 0.09, position.z * 0.065 - uTime * speed);
        float n = fbm(nPos) - 0.5;
        vTurb = n;
        float amp = uMode < 0.5 ? (3.0 + dist * 16.0) : (uMode < 1.5 ? (1.2 + dist * 5.2) : (2.6 + dist * 14.0));
        vec3 displaced = position + normal * n * amp;
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vNormalW = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uMode;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vTurb;
      ${GLSL_NOISE_LIB}
      void main() {
        float dist = clamp(vUv.y, 0.0, 1.0);
        float speed = uMode < 0.5 ? 6.4 : (uMode < 1.5 ? 9.0 : 4.6);
        vec3 p = vec3(vUv.x * 8.0, dist * 7.5 - uTime * speed, uTime * 0.9);
        float n1 = fbm(p);
        float n2 = fbm(p * 1.9 + vec3(2.3, -uTime * 3.1, 4.1));
        float turb = n1 * 0.65 + n2 * 0.35;

        float fresnel = pow(clamp(abs(dot(normalize(vNormalW), normalize(vViewDir))), 0.0, 1.0), 0.72);
        float alongFade = smoothstep(0.0, 0.08, dist) * (1.0 - smoothstep(0.62, 1.0, dist));
        float heat = clamp((1.0 - dist * 0.85) * 0.8 + turb * 0.65 + vTurb * 0.35, 0.0, 1.0);

        vec3 col;
        if (uMode < 0.5) {
          // Black-body dragonfire ramp: white-hot core -> gold -> roaring orange -> crimson tips
          vec3 cDark = vec3(0.42, 0.04, 0.01);
          vec3 cRed = vec3(0.95, 0.16, 0.02);
          vec3 cOrg = vec3(1.0, 0.54, 0.06);
          vec3 cHot = vec3(1.0, 0.97, 0.72);
          col = mix(cDark, cRed, smoothstep(0.12, 0.38, heat));
          col = mix(col, cOrg, smoothstep(0.38, 0.68, heat));
          col = mix(col, cHot, smoothstep(0.68, 0.95, heat));
        } else if (uMode < 1.5) {
          // Solar plasma beam: deep amber -> blazing gold -> incandescent white
          vec3 cAmb = vec3(0.96, 0.42, 0.04);
          vec3 cGld = vec3(1.0, 0.88, 0.25);
          vec3 cWht = vec3(1.0, 1.0, 0.94);
          col = mix(cAmb, cGld, smoothstep(0.18, 0.58, heat));
          col = mix(col, cWht, smoothstep(0.58, 0.88, heat));
        } else {
          // Abyssal frost wave: deep sapphire -> electric cyan -> freezing mist white
          vec3 cDeep = vec3(0.02, 0.28, 0.68);
          vec3 cCyan = vec3(0.18, 0.82, 0.98);
          vec3 cIce = vec3(0.92, 0.99, 1.0);
          col = mix(cDeep, cCyan, smoothstep(0.15, 0.55, heat));
          col = mix(col, cIce, smoothstep(0.62, 0.94, heat));
        }

        float alpha = alongFade * fresnel * smoothstep(0.22, 0.78, turb + (1.0 - dist) * 0.25) * uIntensity;
        gl_FragColor = vec4(col * (1.25 + heat * 0.9), clamp(alpha, 0.0, 0.95));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

/**
 * Living animated licking fire-fin shader for Inferno Dragon's burning mane & tail brush!
 */
function makeLivingFlameManeShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 }
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uTime * 11.0 + uv.y * 6.5 + position.z * 0.35) * uv.y * 2.2;
        float flicker = cos(uTime * 17.0 + uv.y * 9.0) * uv.y * 0.9;
        p.x += sway;
        p.z -= uv.y * 2.4 + flicker;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      ${GLSL_NOISE_LIB}
      void main() {
        float h = vUv.y;
        float n = fbm(vec3(vUv.x * 5.0, h * 4.2 - uTime * 5.8, uTime * 0.7));
        float shape = (1.0 - h) * 1.15 - abs(vUv.x - 0.5) * 1.8 + n * 0.72;
        float alpha = smoothstep(0.22, 0.62, shape) * (1.0 - smoothstep(0.75, 1.0, h));
        vec3 col = mix(vec3(0.85, 0.14, 0.02), vec3(1.0, 0.55, 0.06), smoothstep(0.0, 0.45, n + (1.0 - h) * 0.3));
        col = mix(col, vec3(1.0, 0.96, 0.68), smoothstep(0.55, 0.92, (1.0 - h) * 0.8 + n * 0.35));
        gl_FragColor = vec4(col * 1.4, clamp(alpha, 0.0, 0.92));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

// ================= SHARED RIG & VFX INTERFACES =================

interface VfxRig {
  root: THREE.Group;
  shaderMats: THREE.ShaderMaterial[];
  breathLight?: THREE.PointLight;
  fireSprites?: { sprite: THREE.Sprite; phase: number; spreadX: number; spreadY: number; baseScale: number; isSmoke: boolean }[];
  sparkSprites?: { sprite: THREE.Sprite; phase: number; rx: number; ry: number; speed: number }[];
  fireHelices?: THREE.Mesh[];
  solarRings?: { mesh: THREE.Mesh; phase: number }[];
  solarMuzzleStar?: THREE.Group;
  solarImpactGroup?: THREE.Group;
  frostRibbons?: THREE.Mesh[];
  frostShards?: { mesh: THREE.Mesh; phase: number; radial: number; theta: number; spin: number }[];
  frostArcs?: { mesh: THREE.Mesh; phase: number }[];
  frostMist?: { sprite: THREE.Sprite; phase: number; spreadX: number; spreadY: number; baseScale: number }[];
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
  leftWingInner?: THREE.Group;
  leftWingOuter?: THREE.Group;
  rightWingInner?: THREE.Group;
  rightWingOuter?: THREE.Group;
  shadowLeftWing?: THREE.Group;
  shadowRightWing?: THREE.Group;
  shadowLeftWingOuter?: THREE.Group;
  shadowRightWingOuter?: THREE.Group;
  shadowHeadGroup?: THREE.Group;
  shadowLegs?: THREE.Group[];
  tailSegs: THREE.Group[];
  shadowTailSegs: THREE.Group[];
  serpentSegs?: THREE.Group[];
  shadowSerpentSegs?: THREE.Group[];
  headGroup: THREE.Group;
  jawGroup?: THREE.Group;
  mawGlow?: THREE.Mesh;
  wingAuras?: THREE.Mesh[];
  legs?: THREE.Group[];
  maneShaders?: THREE.ShaderMaterial[];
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
  accentLight?: THREE.PointLight;
  yaw: number;
  inUse: boolean;
}

interface StrikeRig {
  dragonId: DragonId;
  root: THREE.Group;
  ring: THREE.Mesh;
  proj: THREE.Group;
  shaderMats: THREE.ShaderMaterial[];
  inUse: boolean;
}

// ================= SHARED DETAILED HEAD, RIDER & VFX BUILDERS =================

function buildSculptedRider(cloakColor = '#c81e3a'): {
  group: THREE.Group;
  cloak: THREE.Mesh;
  cloakMat: THREE.MeshStandardMaterial;
  mats: THREE.MeshStandardMaterial[];
} {
  const group = new THREE.Group();
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2c1b14, roughness: 0.78 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.28 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.22 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.15 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(cloakColor), roughness: 0.72, side: THREE.DoubleSide });

  // Sculpted dragon saddle with raised pommel & cantle
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.4, 8.2), leatherMat);
  saddle.position.set(0, 0.2, 0);
  const pommel = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 5), trimMat);
  pommel.position.set(0, 1.9, 4.0);
  pommel.rotation.x = 0.25;
  const cantle = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 2.2, 8, 1, false, 0, Math.PI), leatherMat);
  cantle.position.set(0, 1.4, -3.5);
  cantle.rotation.y = -Math.PI / 2;

  // Armored chest & layered pauldrons
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 1.85, 5.4, 10), armorMat);
  torso.position.set(0, 3.2, 0);
  torso.rotation.x = 0.14;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.8, 10), trimMat);
  belt.position.set(0, 1.4, 0);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(1.55, 10, 8), trimMat);
    p.scale.set(1.15, 0.85, 1.0);
    p.position.set(s * 2.8, 5.0, 0.3);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 3.4, 4, 8), armorMat);
    arm.position.set(s * 2.7, 3.6, 2.2);
    arm.rotation.x = 1.05;
    group.add(p, arm);
  }

  // Visor-slit knight helm with swept crest
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(1.85, 1.1, 6, 12), armorMat);
  head.position.set(0, 7.2, 0.45);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.75, 1.2), visorMat);
  visor.position.set(0, 7.25, 1.9);
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.8, 4), cloakMat);
  crest.position.set(0, 9.0, -0.4);
  crest.rotation.x = -0.85;

  // Flowing multi-segment cape
  const cloakGeo = new THREE.PlaneGeometry(5.0, 9.2, 3, 5);
  cloakGeo.translate(0, -4.6, 0);
  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.position.set(0, 5.4, -2.1);
  cloak.rotation.x = 0.6;

  group.add(saddle, pommel, cantle, torso, belt, head, visor, crest, cloak);
  return { group, cloak, cloakMat, mats: [leatherMat, armorMat, trimMat, visorMat, cloakMat] };
}

function registerMat(rig: DragonRig, mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  rig.materials.push(mat);
  rig.baseOpacity.push(mat.opacity);
  rig.baseEmissive.push(mat.emissiveIntensity);
  return mat;
}

function makeCurvedHorn(pts: THREE.Vector3[], rBase: number, rTip: number, mat: THREE.Material): THREE.Mesh {
  const geo = makeSculptedCurveBody(pts, [rBase, rBase * 0.68, rBase * 0.4, rTip], undefined, 12, 8, 0.0);
  return new THREE.Mesh(geo, mat);
}

// ================= 3 ULTRA-HD VOLUMETRIC SKILL 1 VFX BUILDERS =================

function buildFireChargeVfx(tex: DragonTexSuite): VfxRig {
  const root = new THREE.Group();
  root.visible = false;
  const shaderMats: THREE.ShaderMaterial[] = [];

  // Orient cylinder along +Z with radius expanding from jaw (4) to mouth tip (38)!
  const outerGeo = new THREE.CylinderGeometry(39, 4.5, 178, 28, 18, true);
  outerGeo.rotateX(Math.PI / 2);
  outerGeo.translate(0, 0, 89);
  const outerShader = makeVolumetricBreathShader('fire', 0.92);
  const outerPlume = new THREE.Mesh(outerGeo, outerShader);
  shaderMats.push(outerShader);

  const coreGeo = new THREE.CylinderGeometry(18, 3.0, 146, 20, 14, true);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, 73);
  const coreShader = makeVolumetricBreathShader('fire', 1.15);
  const innerPlume = new THREE.Mesh(coreGeo, coreShader);
  shaderMats.push(coreShader);

  // Soft billowing flame sprites + subtle dark rolling charcoal smoke wisps
  const fireSprites: NonNullable<VfxRig['fireSprites']> = [];
  const rng = seededRand(1313);
  for (let i = 0; i < 36; i++) {
    const isSmoke = i >= 26;
    const mat = new THREE.SpriteMaterial({
      map: tex.wispTex,
      color: isSmoke ? 0x1c1412 : i % 3 === 0 ? 0xfff3b0 : i % 3 === 1 ? 0xff7b00 : 0xdc2626,
      transparent: true,
      opacity: isSmoke ? 0.42 : 0.72,
      blending: isSmoke ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    const a = rng() * Math.PI * 2;
    const r = (isSmoke ? 0.25 : 0.1) + rng() * 0.48;
    root.add(sp);
    fireSprites.push({
      sprite: sp,
      phase: i / 36,
      spreadX: Math.cos(a) * r,
      spreadY: Math.sin(a) * r * 0.72,
      baseScale: isSmoke ? 24 + rng() * 14 : 15 + rng() * 12,
      isSmoke
    });
  }

  // 28 blazing upward-drifting ember sparks
  const sparkSprites: NonNullable<VfxRig['sparkSprites']> = [];
  for (let i = 0; i < 28; i++) {
    const mat = new THREE.SpriteMaterial({
      map: tex.sparkTex,
      color: i % 2 === 0 ? 0xfef08a : 0xff8a00,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.setScalar(2.6 + rng() * 2.8);
    root.add(sp);
    sparkSprites.push({
      sprite: sp,
      phase: i / 28,
      rx: (rng() - 0.5) * 64,
      ry: (rng() - 0.5) * 34,
      speed: 1.5 + rng() * 1.4
    });
  }

  // Dynamic flickering warm point light illuminating dragon snout, horns & wings!
  const breathLight = new THREE.PointLight(0xff7b00, 0, 145, 1.5);
  breathLight.position.set(0, 4, 22);

  const muzzleGlow = new THREE.Mesh(
    new THREE.SphereGeometry(8.5, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff5c0, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
  );

  root.add(outerPlume, innerPlume, breathLight, muzzleGlow);
  return { root, shaderMats, breathLight, fireSprites, sparkSprites, muzzleGlow };
}

function buildSolarBlazeVfx(tex: DragonTexSuite): VfxRig {
  const root = new THREE.Group();
  root.visible = false;
  const shaderMats: THREE.ShaderMaterial[] = [];

  // Ultra-bright piercing 3D solar-plasma lance beam (208 units long!)
  const coreGeo = new THREE.CylinderGeometry(5.2, 4.0, 208, 22, 16, true);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, 104);
  const coreShader = makeVolumetricBreathShader('solar', 1.25);
  const coreBeam = new THREE.Mesh(coreGeo, coreShader);
  shaderMats.push(coreShader);

  const sheathGeo = new THREE.CylinderGeometry(14.5, 8.8, 210, 24, 16, true);
  sheathGeo.rotateX(Math.PI / 2);
  sheathGeo.translate(0, 0, 105);
  const sheathShader = makeVolumetricBreathShader('solar', 0.85);
  const sheathBeam = new THREE.Mesh(sheathGeo, sheathShader);
  shaderMats.push(sheathShader);

  // 7 spinning golden solar torus rings accelerating down the lance
  const ringGeo = new THREE.TorusGeometry(13.5, 1.4, 8, 24);
  const solarRings: NonNullable<VfxRig['solarRings']> = [];
  for (let i = 0; i < 7; i++) {
    const rm = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfef08a : 0xff9100,
      transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(ringGeo, rm);
    root.add(m);
    solarRings.push({ mesh: m, phase: i / 7 });
  }

  // 24 racing solar-ember sparks orbiting the plasma shaft
  const sparkSprites: NonNullable<VfxRig['sparkSprites']> = [];
  const rng = seededRand(2424);
  for (let i = 0; i < 24; i++) {
    const mat = new THREE.SpriteMaterial({
      map: tex.sparkTex, color: i % 2 === 0 ? 0xfffff0 : 0xfbbf24,
      transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.setScalar(3.0 + rng() * 2.5);
    root.add(sp);
    sparkSprites.push({ sprite: sp, phase: i / 24, rx: (rng() - 0.5) * 28, ry: (rng() - 0.5) * 28, speed: 2.2 + rng() * 1.4 });
  }

  // Rotating 3D starburst corona at jaw
  const solarMuzzleStar = new THREE.Group();
  const starGeo = new THREE.ConeGeometry(2.8, 26, 4);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const spike = new THREE.Mesh(starGeo, starMat);
    spike.rotation.z = (i * Math.PI) / 3;
    solarMuzzleStar.add(spike);
  }
  const muzzleGlow = new THREE.Mesh(
    new THREE.SphereGeometry(9.0, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  solarMuzzleStar.add(muzzleGlow);

  // Fiery impact starburst at lance tip
  const solarImpactGroup = new THREE.Group();
  solarImpactGroup.position.z = 205;
  const impCore = new THREE.Mesh(
    new THREE.SphereGeometry(15, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  const impHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex.wispTex, color: 0xf59e0b, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  impHalo.scale.setScalar(56);
  const impRing = new THREE.Mesh(
    new THREE.TorusGeometry(21, 2.0, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  solarImpactGroup.add(impCore, impHalo, impRing);

  const breathLight = new THREE.PointLight(0xfde047, 0, 155, 1.5);
  breathLight.position.set(0, 4, 24);

  root.add(coreBeam, sheathBeam, solarMuzzleStar, solarImpactGroup, breathLight);
  return { root, shaderMats, solarRings, solarMuzzleStar, solarImpactGroup, sparkSprites, breathLight, muzzleGlow };
}

function buildFrostTorrentVfx(tex: DragonTexSuite): VfxRig {
  const root = new THREE.Group();
  root.visible = false;
  const shaderMats: THREE.ShaderMaterial[] = [];

  // Volumetric freezing cryo-mist wave cone (GLSL FBM turbulence!)
  const mistGeo = new THREE.CylinderGeometry(42, 5.0, 190, 28, 18, true);
  mistGeo.rotateX(Math.PI / 2);
  mistGeo.translate(0, 0, 95);
  const mistShader = makeVolumetricBreathShader('frost', 0.95);
  const mistMesh = new THREE.Mesh(mistGeo, mistShader);
  shaderMats.push(mistShader);

  // 3 intertwined sinusoidal 3D glacial current ribbons
  const frostRibbons: THREE.Mesh[] = [];
  for (let r = 0; r < 3; r++) {
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 28; s++) {
      const t = s / 28;
      const spread = 5 + t * 30;
      const ang = t * Math.PI * 5 + (r * Math.PI * 2) / 3;
      pts.push(new THREE.Vector3(Math.cos(ang) * spread * 0.72, Math.sin(ang) * spread * 0.48, t * 186));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 34, 2.5 - r * 0.3, 6, false);
    const mat = new THREE.MeshBasicMaterial({
      color: r === 0 ? 0xf0f9ff : r === 1 ? 0x67e8f9 : 0x0284c7,
      transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(geo, mat);
    root.add(m);
    frostRibbons.push(m);
  }

  // 24 billowing soft cryo-vapor sprite puffs
  const frostMist: NonNullable<VfxRig['frostMist']> = [];
  const rng = seededRand(3535);
  for (let i = 0; i < 24; i++) {
    const mat = new THREE.SpriteMaterial({
      map: tex.wispTex,
      color: i % 3 === 0 ? 0xf0f9ff : i % 3 === 1 ? 0x67e8f9 : 0x0ea5e9,
      transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    const a = rng() * Math.PI * 2;
    const r = 0.12 + rng() * 0.5;
    root.add(sp);
    frostMist.push({
      sprite: sp, phase: i / 24,
      spreadX: Math.cos(a) * r,
      spreadY: Math.sin(a) * r * 0.65,
      baseScale: 16 + rng() * 14
    });
  }

  // 24 spinning faceted 3D ice spears & octahedral frost crystals
  const shardGeo = new THREE.ConeGeometry(2.5, 13.5, 4);
  shardGeo.rotateX(Math.PI / 2);
  const cryGeo = new THREE.OctahedronGeometry(3.6, 0);
  const frostShards: NonNullable<VfxRig['frostShards']> = [];
  for (let i = 0; i < 24; i++) {
    const isSpear = i % 2 === 0;
    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xffffff : i % 3 === 1 ? 0x67e8f9 : 0x38bdf8,
      transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(isSpear ? shardGeo : cryGeo, mat);
    root.add(m);
    frostShards.push({
      mesh: m, phase: i / 24,
      radial: 0.18 + (i % 5) * 0.18,
      theta: (i * 2.3999) % (Math.PI * 2),
      spin: (i % 2 === 0 ? 1 : -1) * (4.5 + (i % 4) * 2.2)
    });
  }

  // 4 expanding crescent glacial shock-arcs
  const arcGeo = new THREE.TorusGeometry(16, 1.4, 6, 20, Math.PI * 1.15);
  const frostArcs: NonNullable<VfxRig['frostArcs']> = [];
  for (let i = 0; i < 4; i++) {
    const am = new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(arcGeo, am);
    m.rotation.z = -Math.PI * 0.575;
    root.add(m);
    frostArcs.push({ mesh: m, phase: i / 4 });
  }

  const breathLight = new THREE.PointLight(0x38bdf8, 0, 145, 1.5);
  breathLight.position.set(0, 4, 22);

  const muzzleGlow = new THREE.Mesh(
    new THREE.OctahedronGeometry(7.8, 0),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
  );

  root.add(mistMesh, breathLight, muzzleGlow);
  return { root, shaderMats, frostRibbons, frostMist, frostShards, frostArcs, breathLight, muzzleGlow };
}

// ================= 1. ABYSSAL DRAKE (Ultra-HD Obsidian Magma Wyvern — Ref Image 1) =================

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
  shadowGroup.renderOrder = -10;
  shadowGroup.scale.set(1, 0.015, 1);
  tiltGroup.add(shadowGroup, airGroup);

  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.34, depthWrite: true, side: THREE.DoubleSide });
  const vfx = buildFireChargeVfx(tex);
  tiltGroup.add(vfx.root);

  const rig: DragonRig = {
    dragonId: 'abyssal_drake', root, tiltGroup, airGroup, shadowGroup, bodyYaw, shadowYaw,
    tailSegs: [], shadowTailSegs: [], headGroup: new THREE.Group(), shadowHeadGroup: new THREE.Group(), legs: [], shadowLegs: [],
    riderGroup: new THREE.Group(), cloakMesh: new THREE.Mesh(), cloakMat: new THREE.MeshStandardMaterial(),
    vfx, jawOffsetLocal: new THREE.Vector3(0, 5.5, 31),
    materials: [], baseOpacity: [], baseEmissive: [], shadowMat, yaw: 0, inUse: true
  };

  // True paired PBR materials with bump relief, glossy roughness maps & strict magma-crack emission!
  const mCrimson = registerMat(rig, new THREE.MeshStandardMaterial({
    map: tex.abyssalScale.map, bumpMap: tex.abyssalScale.bumpMap, bumpScale: 0.9,
    roughnessMap: tex.abyssalScale.roughnessMap, roughness: 0.72, metalness: 0.16,
    emissive: 0x450a0a, emissiveMap: tex.abyssalScale.emissiveMap, emissiveIntensity: 0.5
  }));
  const mObsidian = registerMat(rig, new THREE.MeshPhysicalMaterial({
    map: tex.abyssalObsidian.map, bumpMap: tex.abyssalObsidian.bumpMap, bumpScale: 1.35,
    roughnessMap: tex.abyssalObsidian.roughnessMap, roughness: 0.42, metalness: 0.45,
    clearcoat: 0.6, clearcoatRoughness: 0.25,
    emissive: 0xffffff, emissiveMap: tex.abyssalObsidian.emissiveMap, emissiveIntensity: 1.35
  }));
  const mLava = registerMat(rig, new THREE.MeshStandardMaterial({
    color: 0xff8a00, emissive: 0xff5a00, emissiveIntensity: 1.95, roughness: 0.18
  }));
  const mWingMem = registerMat(rig, new THREE.MeshStandardMaterial({
    map: tex.abyssalWing.map, bumpMap: tex.abyssalWing.bumpMap, bumpScale: 0.65,
    roughnessMap: tex.abyssalWing.roughnessMap, roughness: 0.6,
    emissive: 0xff4500, emissiveMap: tex.abyssalWing.emissiveMap, emissiveIntensity: 0.85,
    side: THREE.DoubleSide
  }));
  const mFang = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0xfdf6e3, roughness: 0.22, metalness: 0.08 }));
  const mEye = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0xfff59d, emissive: 0xffa000, emissiveIntensity: 2.6 }));

  // Sculpted muscular quadruped torso (broad chest, tapered waist, lifted shoulders!)
  const torsoPts = [
    new THREE.Vector3(0, 1.4, -12.5),
    new THREE.Vector3(0, 1.8, -5.0),
    new THREE.Vector3(0, 3.2, 3.5),
    new THREE.Vector3(0, 4.6, 11.2),
    new THREE.Vector3(0, 6.2, 16.5)
  ];
  const torsoGeo = makeSculptedCurveBody(torsoPts, [4.2, 5.8, 7.6, 7.2, 4.8], [3.8, 5.4, 7.2, 6.8, 4.6], 24, 16, 0.28);
  bodyYaw.add(new THREE.Mesh(torsoGeo, mCrimson));
  shadowYaw.add(new THREE.Mesh(torsoGeo, shadowMat));

  // Segmented overlapping dark obsidian belly armor scutes
  for (let i = 0; i < 6; i++) {
    const sc = new THREE.Mesh(new THREE.BoxGeometry(8.4 - i * 0.55, 1.35, 3.4), mObsidian);
    sc.position.set(0, -1.6 + Math.sin((i / 5) * Math.PI) * -0.4, 8.5 - i * 3.4);
    sc.rotation.x = 0.14;
    bodyYaw.add(sc);
  }

  // Recessed glowing molten furnace chest core + warm dynamic ambient glow
  const chestCore = new THREE.Mesh(new THREE.DodecahedronGeometry(5.2, 1), mLava);
  chestCore.scale.set(1.05, 0.88, 1.0);
  chestCore.position.set(0, 3.8, 9.8);
  bodyYaw.add(chestCore);
  const chestLight = new THREE.PointLight(0xff5a00, 1.6, 56, 1.6);
  chestLight.position.set(0, 5.2, 12);
  bodyYaw.add(chestLight);
  rig.accentLight = chestLight;

  // 18 layered chiseled volcanic obsidian collar & shoulder armor shards (iconic Ref Image 1!)
  const shardGeo = new THREE.ConeGeometry(2.6, 12.8, 5);
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const shard = new THREE.Mesh(shardGeo, mObsidian);
    const fan = 2.1 + (row % 3) * 2.9;
    shard.position.set(side * fan, 8.6 + (4 - Math.abs(row - 3.5)) * 0.78, 12.2 - row * 2.4);
    shard.rotation.set(-0.5 - row * 0.08, side * 0.15, side * -0.48);
    shard.scale.set(0.85 + (row % 2) * 0.28, 0.82 + (row % 3) * 0.24, 0.75);
    bodyYaw.add(shard);
  }

  // 4 sculpted two-joint muscular clawed quadruped legs
  const legConfig: [number, number, boolean][] = [[-6.0, 7.6, true], [6.0, 7.6, true], [-5.2, -7.2, false], [5.2, -7.2, false]];
  for (const [lx, lz, front] of legConfig) {
    const lg = new THREE.Group();
    lg.position.set(lx, front ? 1.2 : 0.4, lz);
    const upperGeo = makeSculptedCurveBody(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(lx < 0 ? -1.4 : 1.4, -4.0, front ? 1.6 : -1.4), new THREE.Vector3(lx < 0 ? -1.0 : 1.0, -8.2, front ? 2.4 : 0.8)],
      [2.6, 2.0, 1.45], undefined, 10, 10, 0.0
    );
    lg.add(new THREE.Mesh(upperGeo, mCrimson));
    // Obsidian knee guard spike
    const knee = new THREE.Mesh(new THREE.ConeGeometry(1.3, 4.2, 5), mObsidian);
    knee.position.set(lx < 0 ? -1.4 : 1.4, -4.0, front ? 2.8 : -0.6);
    knee.rotation.x = front ? 0.65 : -0.5;
    lg.add(knee);
    // Curved obsidian talon claws
    for (let c = -1; c <= 1; c++) {
      const talon = makeCurvedHorn(
        [new THREE.Vector3(c * 1.15, -8.0, front ? 2.4 : 0.8), new THREE.Vector3(c * 1.4, -9.2, front ? 4.4 : 2.8), new THREE.Vector3(c * 1.5, -10.5, front ? 5.6 : 3.9)],
        0.72, 0.14, mObsidian
      );
      lg.add(talon);
    }
    bodyYaw.add(lg);
    rig.legs!.push(lg);
    const sLg = new THREE.Group();
    sLg.position.copy(lg.position);
    sLg.add(new THREE.Mesh(upperGeo, shadowMat));
    shadowYaw.add(sLg);
    rig.shadowLegs!.push(sLg);
  }

  // Sculpted armored horned roaring head + recessed slit eyes + gaping fanged jaw + molten throat!
  rig.headGroup.position.set(0, 6.2, 16.0);
  const neckGeo = makeSculptedCurveBody(
    [new THREE.Vector3(0, -1.0, -2.5), new THREE.Vector3(0, 0.4, 2.4), new THREE.Vector3(0, 1.6, 6.2)],
    [4.4, 3.8, 3.2], undefined, 10, 12, 0.2
  );
  const craniumGeo = makeSculptedCurveBody(
    [new THREE.Vector3(0, 1.6, 4.6), new THREE.Vector3(0, 1.8, 8.2), new THREE.Vector3(0, 1.1, 12.2), new THREE.Vector3(0, 0.6, 14.6)],
    [3.8, 3.5, 2.6, 1.65], [3.1, 2.9, 2.1, 1.3], 12, 12, 0.35
  );
  const throatGlow = new THREE.Mesh(new THREE.SphereGeometry(2.7, 10, 8), mLava);
  throatGlow.position.set(0, -0.3, 8.0);
  rig.headGroup.add(new THREE.Mesh(neckGeo, mCrimson), new THREE.Mesh(craniumGeo, mObsidian), throatGlow);
  rig.shadowHeadGroup!.position.copy(rig.headGroup.position);
  rig.shadowHeadGroup!.add(new THREE.Mesh(neckGeo, shadowMat), new THREE.Mesh(craniumGeo, shadowMat));
  shadowYaw.add(rig.shadowHeadGroup!);

  // Heavy brow armor plates & fierce glowing eyes + flared nostrils
  for (const s of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 3.8), mObsidian);
    brow.position.set(s * 2.35, 3.0, 9.0);
    brow.rotation.set(0.18, s * 0.25, s * -0.32);
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), mEye);
    eye.scale.set(0.8, 0.65, 1.25);
    eye.position.set(s * 2.55, 2.25, 9.2);
    const cheek = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5.2, 5), mObsidian);
    cheek.position.set(s * 3.4, 0.6, 6.2);
    cheek.rotation.set(-0.95, s * 0.45, s * -0.5);
    // Curved swept horns
    const horn = makeCurvedHorn(
      [new THREE.Vector3(s * 2.2, 3.4, 5.6), new THREE.Vector3(s * 4.4, 6.2, 2.0), new THREE.Vector3(s * 5.8, 7.6, -2.5), new THREE.Vector3(s * 5.2, 9.2, -5.8)],
      1.35, 0.18, mObsidian
    );
    rig.shadowHeadGroup!.add(new THREE.Mesh(horn.geometry, shadowMat));
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.65, 6, 6), mObsidian);
    nostril.position.set(s * 1.15, 1.2, 13.8);
    rig.headGroup.add(brow, eye, cheek, horn, nostril);
  }

  // Curved ivory upper fangs
  const fangGeo = new THREE.ConeGeometry(0.46, 2.8, 5);
  for (let f = -3; f <= 3; f++) {
    const fg = new THREE.Mesh(fangGeo, mFang);
    fg.rotation.x = Math.PI + 0.12;
    fg.scale.setScalar(Math.abs(f) === 2 ? 1.28 : 0.9);
    fg.position.set(f * 0.78, -0.55, 13.2 - Math.abs(f) * 1.1);
    rig.headGroup.add(fg);
  }

  // Articulated gaping lower jaw + fangs + glowing molten tongue
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.4, 5.8);
  const jawGeo = makeSculptedCurveBody(
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.6, 4.4), new THREE.Vector3(0, -0.8, 8.2)],
    [2.7, 2.2, 1.35], [1.4, 1.25, 0.85], 10, 10, 0.2
  );
  jawGroup.add(new THREE.Mesh(jawGeo, mCrimson));
  const tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 4.2, 4, 6), mLava);
  tongue.rotation.x = Math.PI / 2;
  tongue.position.set(0, 0.4, 4.2);
  jawGroup.add(tongue);
  for (let f = -2; f <= 2; f++) {
    const fg = new THREE.Mesh(fangGeo, mFang);
    fg.position.set(f * 0.75, 0.8, 7.2 - Math.abs(f) * 1.1);
    fg.scale.setScalar(0.82);
    jawGroup.add(fg);
  }
  jawGroup.rotation.x = 0.26;
  rig.jawGroup = jawGroup;
  rig.headGroup.add(jawGroup);
  bodyYaw.add(rig.headGroup);

  // Articulated 4-finger sculpted arched wyvern wings with glowing lava-cracked wrist spurs!
  const buildWing = (side: number, isShadow: boolean) => {
    const matBone = isShadow ? shadowMat : mCrimson;
    const matObs = isShadow ? shadowMat : mObsidian;
    const matMem = isShadow ? shadowMat : mWingMem;
    const inner = new THREE.Group();
    inner.position.set(side * 5.2, 6.0, 4.4);

    // Muscular humerus & forearm
    const armCurve = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 10, 4.2, 1.8),
      new THREE.Vector3(side * 21, 2.8, 3.6)
    ];
    inner.add(new THREE.Mesh(makeSculptedCurveBody(armCurve, [2.8, 2.1, 1.8], undefined, 10, 10, 0.0), matBone));

    // Inner wing membrane curve pair
    const cRoot = new THREE.CatmullRomCurve3([new THREE.Vector3(side * 0.5, 0, 0), new THREE.Vector3(side * 1.0, -2.5, -16)]);
    const cElbow = new THREE.CatmullRomCurve3([new THREE.Vector3(side * 20, 2.6, 3.4), new THREE.Vector3(side * 16, -2.2, -17)]);
    inner.add(new THREE.Mesh(makeWebbedWingPanel(cRoot, cElbow, -3.5, 2.0, 10, 8), matMem));

    // Obsidian magma-lit wrist spur cluster (iconic Ref Image 1!)
    if (!isShadow) {
      for (let k = 0; k < 4; k++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(1.55 - k * 0.2, 7.6 - k * 0.8, 5), matObs);
        sp.position.set(side * (19.5 + k * 1.1), 4.0 + (k === 1 ? 1.5 : 0), 4.2 - k * 1.3);
        sp.rotation.set(0.35 - k * 0.16, 0, side * (-0.35 - k * 0.2));
        inner.add(sp);
      }
    }

    // Outer articulated wing fan (4 curved finger bones + scalloped arched membranes!)
    const outer = new THREE.Group();
    outer.position.set(side * 21, 2.8, 3.6);
    const fingers = [
      new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 16, 4.4, 2.4), new THREE.Vector3(side * 34, 0.5, -2.2)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 14, 1.5, -8.0), new THREE.Vector3(side * 26, -3.5, -16.5)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 8.5, -1.0, -10.5), new THREE.Vector3(side * 14, -4.5, -21.5)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 1.0, -1.8, -11.0), new THREE.Vector3(side * -5.0, -5.0, -20.6)])
    ];
    for (let f = 0; f < fingers.length; f++) {
      if (!isShadow) {
        const fMesh = new THREE.Mesh(new THREE.TubeGeometry(fingers[f], 12, Math.max(0.65, 1.35 - f * 0.2), 7, false), matObs);
        outer.add(fMesh);
      }
      if (f < fingers.length - 1) {
        const panelGeo = makeWebbedWingPanel(fingers[f], fingers[f + 1], -4.2, 1.8, 10, 7);
        outer.add(new THREE.Mesh(panelGeo, matMem));
      }
    }
    inner.add(outer);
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
  rig.shadowLeftWingOuter = swl.outer;
  rig.shadowRightWingOuter = swr.outer;

  // 6-segment tapered armored tail ending in jagged obsidian-lava mace club!
  let parentT: THREE.Group = bodyYaw;
  let parentST: THREE.Group = shadowYaw;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 1.4 : 0, i === 0 ? -12.0 : -5.6);
    const r0 = 3.8 - i * 0.48;
    const r1 = 3.2 - i * 0.45;
    const sGeo = makeSculptedCurveBody(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.2, -5.8)],
      [r0, Math.max(0.8, r1)], undefined, 6, 10, 0.2
    );
    seg.add(new THREE.Mesh(sGeo, i >= 4 ? mObsidian : mCrimson));
    if (i === 5) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(1.5, 7.6, 5), k % 2 === 0 ? mObsidian : mLava);
        sp.position.set(Math.cos(a) * 2.1, Math.sin(a) * 1.8, -5.8);
        sp.rotation.set(-Math.PI / 2 + Math.sin(a) * 0.45, 0, Math.cos(a) * -0.45);
        seg.add(sp);
      }
    } else {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.2 - i * 0.4, 5), mObsidian);
      sp.position.set(0, r0 + 0.9, -2.8);
      sp.rotation.x = -0.38;
      seg.add(sp);
    }
    parentT.add(seg);
    rig.tailSegs.push(seg);
    parentT = seg;

    const sSeg = new THREE.Group();
    sSeg.position.copy(seg.position);
    sSeg.add(new THREE.Mesh(sGeo, shadowMat));
    parentST.add(sSeg);
    rig.shadowTailSegs.push(sSeg);
    parentST = sSeg;
  }

  const rider = buildSculptedRider('#c81e3a');
  rider.group.position.set(0, 9.2, 2.0);
  bodyYaw.add(rider.group);
  rig.riderGroup = rider.group;
  rig.cloakMesh = rider.cloak;
  rig.cloakMat = rider.cloakMat;
  rider.mats.forEach((m) => registerMat(rig, m));
  shadowGroup.traverse((o) => { o.renderOrder = -10; });

  return rig;
}

// ================= 2. INFERNO DRAGON (Ultra-HD Ember Wyrm w/ Living Fire Mane — Ref Image 2) =================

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
  shadowGroup.renderOrder = -10;
  shadowGroup.scale.set(1, 0.015, 1);
  tiltGroup.add(shadowGroup, airGroup);

  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.34, depthWrite: true, side: THREE.DoubleSide });
  const vfx = buildSolarBlazeVfx(tex);
  tiltGroup.add(vfx.root);

  const rig: DragonRig = {
    dragonId: 'inferno_dragon', root, tiltGroup, airGroup, shadowGroup, bodyYaw, shadowYaw,
    tailSegs: [], shadowTailSegs: [], headGroup: new THREE.Group(), shadowHeadGroup: new THREE.Group(), legs: [], shadowLegs: [], maneShaders: [],
    riderGroup: new THREE.Group(), cloakMesh: new THREE.Mesh(), cloakMat: new THREE.MeshStandardMaterial(),
    vfx, jawOffsetLocal: new THREE.Vector3(0, 7.2, 32),
    materials: [], baseOpacity: [], baseEmissive: [], shadowMat, yaw: 0, inUse: true
  };

  const mBody = registerMat(rig, new THREE.MeshPhysicalMaterial({
    map: tex.infernoSkin.map, bumpMap: tex.infernoSkin.bumpMap, bumpScale: 0.95,
    roughnessMap: tex.infernoSkin.roughnessMap, roughness: 0.52, metalness: 0.34,
    clearcoat: 0.35, clearcoatRoughness: 0.38,
    emissive: 0xff7b00, emissiveMap: tex.infernoSkin.emissiveMap, emissiveIntensity: 1.05
  }));
  const mWingMem = registerMat(rig, new THREE.MeshStandardMaterial({
    map: tex.infernoWing.map, bumpMap: tex.infernoWing.bumpMap, bumpScale: 0.65,
    roughnessMap: tex.infernoWing.roughnessMap, roughness: 0.5,
    emissive: 0xff9100, emissiveMap: tex.infernoWing.emissiveMap, emissiveIntensity: 1.05,
    side: THREE.DoubleSide
  }));
  const mBone = registerMat(rig, new THREE.MeshStandardMaterial({
    color: 0x2c1106, roughness: 0.45, metalness: 0.25, emissive: 0xb45309, emissiveIntensity: 0.38
  }));
  const mEye = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfacc15, emissiveIntensity: 2.8 }));
  const mFang = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.2 }));

  // Sleek sculpted lean predator wyrm body
  const torsoPts = [
    new THREE.Vector3(0, 1.2, -12),
    new THREE.Vector3(0, 2.2, -3.5),
    new THREE.Vector3(0, 3.6, 5.0),
    new THREE.Vector3(0, 5.8, 12.2),
    new THREE.Vector3(0, 8.2, 17.5)
  ];
  const torsoGeo = makeSculptedCurveBody(torsoPts, [3.1, 4.6, 5.4, 4.4, 2.9], [3.0, 4.4, 5.2, 4.2, 2.9], 24, 16, 0.2);
  bodyYaw.add(new THREE.Mesh(torsoGeo, mBody));
  shadowYaw.add(new THREE.Mesh(torsoGeo, shadowMat));

  // Dynamic warm solar chest light
  const chestLight = new THREE.PointLight(0xff9100, 1.4, 54, 1.6);
  chestLight.position.set(0, 6.2, 14);
  bodyYaw.add(chestLight);
  rig.accentLight = chestLight;

  // Agile sculpted two-joint ember legs
  for (const [lx, lz, front] of [[-4.6, 6.6, true], [4.6, 6.6, true], [-4.0, -6.8, false], [4.0, -6.8, false]] as [number, number, boolean][]) {
    const lg = new THREE.Group();
    lg.position.set(lx, 1.0, lz);
    const lGeo = makeSculptedCurveBody(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(lx < 0 ? -1.1 : 1.1, -3.6, front ? 1.4 : -1.2), new THREE.Vector3(lx < 0 ? -0.8 : 0.8, -7.2, front ? 2.2 : 0.5)],
      [1.75, 1.35, 0.95], undefined, 10, 8, 0.0
    );
    lg.add(new THREE.Mesh(lGeo, mBody));
    for (let c = -1; c <= 1; c++) {
      lg.add(makeCurvedHorn(
        [new THREE.Vector3(c * 0.8, -7.2, front ? 2.2 : 0.5), new THREE.Vector3(c * 1.0, -8.4, front ? 3.8 : 2.1)],
        0.48, 0.1, mBone
      ));
    }
    bodyYaw.add(lg);
    rig.legs!.push(lg);
    const sLg = new THREE.Group();
    sLg.position.copy(lg.position);
    sLg.add(new THREE.Mesh(lGeo, shadowMat));
    shadowYaw.add(sLg);
    rig.shadowLegs!.push(sLg);
  }

  // Graceful arched S-neck & fierce glowing predator skull
  rig.headGroup.position.set(0, 8.2, 17.5);
  const skullGeo = makeSculptedCurveBody(
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.8, 4.4), new THREE.Vector3(0, 0.6, 8.8), new THREE.Vector3(0, 0.3, 12.0)],
    [3.0, 2.7, 2.0, 1.15], [2.6, 2.2, 1.6, 0.95], 12, 12, 0.3
  );
  rig.headGroup.add(new THREE.Mesh(skullGeo, mBody));
  rig.shadowHeadGroup!.position.copy(rig.headGroup.position);
  rig.shadowHeadGroup!.add(new THREE.Mesh(skullGeo, shadowMat));
  shadowYaw.add(rig.shadowHeadGroup!);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), mEye);
    eye.scale.set(0.7, 0.65, 1.3);
    eye.position.set(s * 2.0, 1.45, 5.8);
    const horn = makeCurvedHorn(
      [new THREE.Vector3(s * 1.6, 2.2, 2.4), new THREE.Vector3(s * 3.0, 4.4, -1.8), new THREE.Vector3(s * 3.6, 5.8, -6.2)],
      0.85, 0.12, mBone
    );
    rig.shadowHeadGroup!.add(new THREE.Mesh(horn.geometry, shadowMat));
    rig.headGroup.add(eye, horn);
  }
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.4, 3.6);
  jawGroup.add(new THREE.Mesh(
    makeSculptedCurveBody([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.4, 4.0), new THREE.Vector3(0, -0.5, 7.2)], [2.0, 1.5, 0.9], [1.1, 0.9, 0.6], 8, 8, 0.2),
    mBody
  ));
  for (let f = -2; f <= 2; f++) {
    const fg = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.8, 4), mFang);
    fg.position.set(f * 0.55, 0.55, 6.2 - Math.abs(f) * 0.9);
    jawGroup.add(fg);
  }
  jawGroup.rotation.x = 0.2;
  rig.jawGroup = jawGroup;
  rig.headGroup.add(jawGroup);
  bodyYaw.add(rig.headGroup);

  // Custom GLSL living licking fire-mane ribbon flowing down brow, neck, spine & throat!
  const maneMat = makeLivingFlameManeShader();
  rig.maneShaders!.push(maneMat);
  for (let i = 0; i < 10; i++) {
    const plGeo = new THREE.PlaneGeometry(4.2, 9.5 + (i < 4 ? 3.5 : 0), 2, 6);
    plGeo.translate(0, 4.7, 0);
    const pl = new THREE.Mesh(plGeo, maneMat);
    pl.rotation.y = Math.PI / 2;
    pl.position.set(0, 6.6 + Math.max(0, 5 - i) * 0.65, 16.5 - i * 3.0);
    bodyYaw.add(pl);
  }

  // Sweeping huge 5-finger scalloped ember wings with hooked thumb claws!
  const buildWing = (side: number, isShadow: boolean) => {
    const mb = isShadow ? shadowMat : mBone;
    const mm = isShadow ? shadowMat : mWingMem;
    const inner = new THREE.Group();
    inner.position.set(side * 4.4, 5.4, 4.2);

    const armCurve = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 11, 4.8, 1.4), new THREE.Vector3(side * 22, 3.6, 3.2)];
    inner.add(new THREE.Mesh(makeSculptedCurveBody(armCurve, [2.0, 1.5, 1.25], undefined, 10, 8, 0.0), mb));
    const cRoot = new THREE.CatmullRomCurve3([new THREE.Vector3(side * 0.5, 0, 0), new THREE.Vector3(side * 1.0, -3.2, -18)]);
    const cElbow = new THREE.CatmullRomCurve3([new THREE.Vector3(side * 21.5, 3.4, 3.0), new THREE.Vector3(side * 18, -2.8, -19)]);
    inner.add(new THREE.Mesh(makeWebbedWingPanel(cRoot, cElbow, -4.8, 2.2, 10, 8), mm));

    if (!isShadow) {
      const thumb = makeCurvedHorn(
        [new THREE.Vector3(side * 22, 3.8, 3.2), new THREE.Vector3(side * 24, 6.2, 6.2), new THREE.Vector3(side * 24.5, 7.6, 8.8)],
        0.9, 0.14, mb
      );
      inner.add(thumb);
    }

    const outer = new THREE.Group();
    outer.position.set(side * 22, 3.6, 3.2);
    const fingers = [
      new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 18, 5.4, 2.2), new THREE.Vector3(side * 38, 1.4, -3.0)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 15, 2.2, -9.2), new THREE.Vector3(side * 29, -3.0, -18.5)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 9.5, -0.5, -12.2), new THREE.Vector3(side * 16.5, -4.2, -23.5)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 2.0, -1.6, -12.6), new THREE.Vector3(side * -3.8, -4.8, -22.2)])
    ];
    for (let f = 0; f < fingers.length; f++) {
      if (!isShadow) {
        outer.add(new THREE.Mesh(new THREE.TubeGeometry(fingers[f], 12, Math.max(0.55, 1.15 - f * 0.16), 6, false), mb));
      }
      if (f < fingers.length - 1) {
        outer.add(new THREE.Mesh(makeWebbedWingPanel(fingers[f], fingers[f + 1], -5.2, 2.0, 10, 7), mm));
      }
    }
    inner.add(outer);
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
  rig.shadowLeftWingOuter = swl.outer;
  rig.shadowRightWingOuter = swr.outer;

  // 7-segment sinuous whip tail ending in blazing GLSL shader fire brush!
  let pT: THREE.Group = bodyYaw;
  let pST: THREE.Group = shadowYaw;
  for (let i = 0; i < 7; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 1.2 : 0, i === 0 ? -11.5 : -5.8);
    const r0 = Math.max(0.6, 2.85 - i * 0.34);
    const r1 = Math.max(0.45, 2.5 - i * 0.34);
    const sGeo = makeSculptedCurveBody([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -6.0)], [r0, r1], undefined, 6, 10, 0.18);
    seg.add(new THREE.Mesh(sGeo, mBody));
    if (i === 6) {
      for (let k = 0; k < 3; k++) {
        const tfGeo = new THREE.PlaneGeometry(5.5, 14.5, 2, 6);
        tfGeo.translate(0, 7.2, 0);
        const tf = new THREE.Mesh(tfGeo, maneMat);
        tf.rotation.set(-Math.PI / 2, (k * Math.PI) / 3, 0);
        tf.position.z = -5.4;
        seg.add(tf);
      }
    }
    pT.add(seg);
    rig.tailSegs.push(seg);
    pT = seg;

    const sSeg = new THREE.Group();
    sSeg.position.copy(seg.position);
    sSeg.add(new THREE.Mesh(sGeo, shadowMat));
    pST.add(sSeg);
    rig.shadowTailSegs.push(sSeg);
    pST = sSeg;
  }

  const rider = buildSculptedRider('#ea580c');
  rider.group.position.set(0, 8.2, 2.0);
  bodyYaw.add(rider.group);
  rig.riderGroup = rider.group;
  rig.cloakMesh = rider.cloak;
  rig.cloakMat = rider.cloakMat;
  rider.mats.forEach((m) => registerMat(rig, m));
  shadowGroup.traverse((o) => { o.renderOrder = -10; });

  return rig;
}

// ================= 3. NEMESIS DRAGON (Ultra-HD Wet-Scaled Wingless Sea-Serpent — Ref Image 3) =================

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
  shadowGroup.renderOrder = -10;
  shadowGroup.scale.set(1, 0.015, 1);
  tiltGroup.add(shadowGroup, airGroup);

  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.34, depthWrite: true, side: THREE.DoubleSide });
  const vfx = buildFrostTorrentVfx(tex);
  tiltGroup.add(vfx.root);

  const rig: DragonRig = {
    dragonId: 'nemesis_dragon', root, tiltGroup, airGroup, shadowGroup, bodyYaw, shadowYaw,
    tailSegs: [], shadowTailSegs: [], serpentSegs: [], shadowSerpentSegs: [],
    headGroup: new THREE.Group(), shadowHeadGroup: new THREE.Group(), whiskers: [],
    riderGroup: new THREE.Group(), cloakMesh: new THREE.Mesh(), cloakMat: new THREE.MeshStandardMaterial(),
    vfx, jawOffsetLocal: new THREE.Vector3(0, 5.2, 30),
    materials: [], baseOpacity: [], baseEmissive: [], shadowMat, yaw: 0, inUse: true
  };

  // Glossy wet sea-serpent clearcoat scales!
  const mScale = registerMat(rig, new THREE.MeshPhysicalMaterial({
    map: tex.nemesisScale.map, bumpMap: tex.nemesisScale.bumpMap, bumpScale: 0.85,
    roughnessMap: tex.nemesisScale.roughnessMap, roughness: 0.34, metalness: 0.3,
    clearcoat: 0.82, clearcoatRoughness: 0.16,
    emissive: 0x082f49, emissiveIntensity: 0.42
  }));
  const mBelly = registerMat(rig, new THREE.MeshStandardMaterial({
    color: 0x67a9cf, roughness: 0.4, metalness: 0.18, emissive: 0x075985, emissiveIntensity: 0.28
  }));
  const mFin = registerMat(rig, new THREE.MeshStandardMaterial({
    map: tex.nemesisFin.map, bumpMap: tex.nemesisFin.bumpMap, bumpScale: 0.9,
    roughnessMap: tex.nemesisFin.roughnessMap, roughness: 0.22,
    emissive: 0x38bdf8, emissiveMap: tex.nemesisFin.emissiveMap, emissiveIntensity: 0.82,
    transparent: true, opacity: 0.93, side: THREE.DoubleSide
  }));
  const mSpine = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0x0b152a, roughness: 0.32, metalness: 0.45 }));
  const mEye = registerMat(rig, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 3.0 }));

  const pecFinGeo = makePleatedFinGeo(26, 20, 12, 7, false);
  const dorsalFinGeo = makePleatedFinGeo(14, 14, 8, 5, false);
  const tailFanGeo = makePleatedFinGeo(24, 28, 6, 8, true);

  const eyeLight = new THREE.PointLight(0x38bdf8, 1.35, 52, 1.6);
  eyeLight.position.set(0, 6.2, 18);
  bodyYaw.add(eyeLight);
  rig.accentLight = eyeLight;

  // 10-segment sleek undulating wingless glacial sea-serpent leviathan!
  let pS: THREE.Group = bodyYaw;
  let pSS: THREE.Group = shadowYaw;
  for (let i = 0; i < 10; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 3.5 : 0, i === 0 ? 12 : -7.0);
    const r0 = Math.max(1.3, 5.4 - i * 0.42);
    const r1 = Math.max(1.0, 5.0 - i * 0.42);
    const sGeo = makeSculptedCurveBody([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -7.2)], [r0, r1], [r0 * 1.08, r1 * 1.08], 6, 12, 0.22);
    seg.add(new THREE.Mesh(sGeo, mScale));

    // Pale ice-blue ventral scute plate
    const bel = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.72, r1 * 0.72, 6.4, 8, 1, false, Math.PI * 0.65, Math.PI * 0.7), mBelly);
    bel.rotation.x = Math.PI / 2;
    bel.position.set(0, -r0 * 0.48, -3.5);
    seg.add(bel);

    // Curved dark shark dorsal spine
    const dSp = makeCurvedHorn(
      [new THREE.Vector3(0, r0 * 0.7, -2.5), new THREE.Vector3(0, r0 + 2.8 - i * 0.16, -4.6), new THREE.Vector3(0, r0 + 4.0 - i * 0.2, -6.8)],
      0.95 - i * 0.06, 0.12, mSpine
    );
    seg.add(dSp);

    // Tall swept ribbed cyan collar crest & mid-body dorsal fins
    if (i === 0 || i === 3 || i === 6) {
      const df = new THREE.Mesh(dorsalFinGeo, mFin);
      df.rotation.y = Math.PI / 2;
      df.scale.setScalar(i === 0 ? 1.25 : 0.85);
      df.position.set(0, r0 - 0.5, -1.2);
      seg.add(df);
    }

    // Dramatic sweeping left & right corrugated pectoral wing-fins on segment 1 (Ref Image 3!)
    if (i === 1) {
      const fl = new THREE.Group();
      const flm = new THREE.Mesh(pecFinGeo, mFin);
      flm.scale.x = -1;
      flm.rotation.x = -Math.PI / 2 + 0.18;
      fl.position.set(-4.2, 0.6, -2.2);
      fl.add(flm);
      seg.add(fl);
      rig.leftWingInner = fl;

      const fr = new THREE.Group();
      const frm = new THREE.Mesh(pecFinGeo, mFin);
      frm.rotation.x = -Math.PI / 2 + 0.18;
      fr.position.set(4.2, 0.6, -2.2);
      fr.add(frm);
      seg.add(fr);
      rig.rightWingInner = fr;
    }

    // Flowing ventral pelvic fins on segments 2 & 5
    if (i === 2 || i === 5) {
      for (const s of [-1, 1]) {
        const vf = new THREE.Mesh(dorsalFinGeo, mFin);
        vf.scale.set(0.75, 0.72, 0.8);
        vf.rotation.set(-Math.PI / 2 + 0.35, 0, s < 0 ? Math.PI : 0);
        vf.position.set(s * r0, -1.1, -3.0);
        seg.add(vf);
      }
    }

    // Dramatic double-lobed pleated icy-cyan caudal tail fan on final segment!
    if (i === 9) {
      const tf = new THREE.Mesh(tailFanGeo, mFin);
      tf.rotation.set(0, Math.PI / 2, 0);
      tf.position.set(0, 0, -6.2);
      seg.add(tf);
    }

    pS.add(seg);
    rig.serpentSegs!.push(seg);
    pS = seg;

    // Matching synced shadow serpent segment
    const sSeg = new THREE.Group();
    sSeg.position.copy(seg.position);
    sSeg.add(new THREE.Mesh(sGeo, shadowMat));
    if (i === 0 || i === 3 || i === 6) {
      const sdf = new THREE.Mesh(dorsalFinGeo, shadowMat);
      sdf.rotation.y = Math.PI / 2;
      sdf.scale.setScalar(i === 0 ? 1.25 : 0.85);
      sdf.position.set(0, r0 - 0.5, -1.2);
      sSeg.add(sdf);
    }
    if (i === 1) {
      const sfl = new THREE.Group();
      const sflm = new THREE.Mesh(pecFinGeo, shadowMat);
      sflm.scale.x = -1;
      sflm.rotation.x = -Math.PI / 2 + 0.18;
      sfl.position.set(-4.2, 0.6, -2.2);
      sfl.add(sflm);
      sSeg.add(sfl);
      rig.shadowLeftWing = sfl;

      const sfr = new THREE.Group();
      const sfrm = new THREE.Mesh(pecFinGeo, shadowMat);
      sfrm.rotation.x = -Math.PI / 2 + 0.18;
      sfr.position.set(4.2, 0.6, -2.2);
      sfr.add(sfrm);
      sSeg.add(sfr);
      rig.shadowRightWing = sfr;
    }
    if (i === 2 || i === 5) {
      for (const s of [-1, 1]) {
        const svf = new THREE.Mesh(dorsalFinGeo, shadowMat);
        svf.scale.set(0.75, 0.72, 0.8);
        svf.rotation.set(-Math.PI / 2 + 0.35, 0, s < 0 ? Math.PI : 0);
        svf.position.set(s * r0, -1.1, -3.0);
        sSeg.add(svf);
      }
    }
    if (i === 9) {
      const stf = new THREE.Mesh(tailFanGeo, shadowMat);
      stf.rotation.set(0, Math.PI / 2, 0);
      stf.position.set(0, 0, -6.2);
      sSeg.add(stf);
    }
    pSS.add(sSeg);
    rig.shadowSerpentSegs!.push(sSeg);
    pSS = sSeg;
  }

  // Sculpted streamlined deep-sea Leviathan head with pure-white eyes & 6 flowing curved whiskers!
  rig.headGroup.position.set(0, 5.2, 14.0);
  const skullGeo = makeSculptedCurveBody(
    [new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0, 0.6, 4.8), new THREE.Vector3(0, 0.4, 9.6), new THREE.Vector3(0, 0.2, 12.6)],
    [4.0, 3.6, 2.5, 1.3], [3.1, 2.8, 1.9, 1.0], 12, 12, 0.3
  );
  rig.headGroup.add(new THREE.Mesh(skullGeo, mScale));
  rig.shadowHeadGroup!.position.copy(rig.headGroup.position);
  rig.shadowHeadGroup!.add(new THREE.Mesh(skullGeo, shadowMat));
  shadowYaw.add(rig.shadowHeadGroup!);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1.45, 10, 8), mEye);
    eye.scale.set(0.62, 0.55, 1.45);
    eye.position.set(s * 2.95, 1.45, 5.8);
    const horn = makeCurvedHorn(
      [new THREE.Vector3(s * 2.2, 2.8, 1.4), new THREE.Vector3(s * 3.8, 4.8, -3.5), new THREE.Vector3(s * 4.4, 5.6, -8.5)],
      1.15, 0.14, mSpine
    );
    rig.shadowHeadGroup!.add(new THREE.Mesh(horn.geometry, shadowMat));
    rig.headGroup.add(eye, horn);

    // 3 flowing luminous icy-cyan curved barbels/whiskers per side
    for (let w = 0; w < 3; w++) {
      const len = 14.5 - w * 2.4;
      const wg = makeSculptedCurveBody(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(s * (2.5 + w * 0.8), -2.2, -len * 0.45),
          new THREE.Vector3(s * (4.0 + w * 1.1), -0.8, -len * 0.8),
          new THREE.Vector3(s * (2.2 + w * 0.9), -2.6, -len)
        ],
        [0.42 - w * 0.06, 0.28, 0.16, 0.06], undefined, 10, 6, 0.0
      );
      const wm = new THREE.Mesh(wg, mFin);
      wm.position.set(s * (2.8 + w * 0.3), -0.4 - w * 0.35, 8.8 - w * 1.8);
      rig.headGroup.add(wm);
      rig.whiskers!.push({ mesh: wm, side: s, phase: w * 1.15 });
    }
  }
  bodyYaw.add(rig.headGroup);

  const rider = buildSculptedRider('#38bdf8');
  rider.group.position.set(0, 9.0, 3.0);
  bodyYaw.add(rider.group);
  rig.riderGroup = rider.group;
  rig.cloakMesh = rider.cloak;
  rig.cloakMat = rider.cloakMat;
  rider.mats.forEach((m) => registerMat(rig, m));
  shadowGroup.traverse((o) => { o.renderOrder = -10; });

  return rig;
}

// ================= SHARED ANIMATION & SHADER VFX UPDATE =================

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
  // Phase 4: Attach glowing breath-charge maw/throat core & wingtip elemental aura motes!
  if (!rig.mawGlow) {
    const mawCol = rig.dragonId === 'nemesis_dragon' ? 0x38bdf8 : rig.dragonId === 'inferno_dragon' ? 0xfef08a : 0xff6d00;
    const mawMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 10, 8),
      new THREE.MeshBasicMaterial({ color: mawCol, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mawMesh.position.copy(rig.jawOffsetLocal).multiplyScalar(0.45);
    mawMesh.position.set(0, -0.3, 4.6);
    rig.headGroup.add(mawMesh);
    rig.mawGlow = mawMesh;
  }
  if (!rig.wingAuras && rig.leftWingInner && rig.rightWingInner) {
    const waCol = rig.dragonId === 'nemesis_dragon' ? 0x67e8f9 : rig.dragonId === 'inferno_dragon' ? 0xfacc15 : 0xff5a1a;
    const waGeo = new THREE.SphereGeometry(2.6, 8, 6);
    const makeWa = () => new THREE.Mesh(
      waGeo,
      new THREE.MeshBasicMaterial({ color: waCol, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const waL = makeWa(); waL.position.set(-18, 1.5, 0);
    const waR = makeWa(); waR.position.set(18, 1.5, 0);
    rig.leftWingInner.add(waL);
    rig.rightWingInner.add(waR);
    rig.wingAuras = [waL, waR];
  }

  const hover = 18 + Math.sin(time * (moving ? 5.2 : 3.2)) * 3.8 + (breathing ? 2.4 : 0);
  const flap = Math.sin(time * (moving ? 9.5 : breathing ? 7.8 : 5.0));
  const whip = tailWhip > 0 ? Math.sin(time * 38) * 0.72 : Math.sin(time * 3.1) * 0.14;
  const sizeScale = 1 + Math.min(9, Math.max(0, level - 1)) * 0.022;

  const targetYaw = Math.atan2(Math.cos(angle), Math.sin(angle));
  const yDiff = Math.atan2(Math.sin(targetYaw - rig.yaw), Math.cos(targetYaw - rig.yaw));
  rig.yaw += yDiff * Math.min(1, dt * 16);

  rig.airGroup.position.set(0, hover, 0);
  rig.airGroup.scale.set(sizeScale * scaleX, sizeScale * scaleY, sizeScale);
  rig.shadowGroup.position.set(5, -0.5, 6);
  const altShadow = Math.max(0.84, 1 - (hover - 18) * 0.015);
  rig.shadowGroup.scale.set(sizeScale * altShadow * scaleX, 0.015, sizeScale * altShadow);
  rig.shadowMat.opacity = Math.max(0.22, 0.34 - (hover - 18) * 0.008) * opacity;

  rig.bodyYaw.rotation.y = rig.yaw;
  rig.shadowYaw.rotation.y = rig.yaw;
  // Phase 4: Subtle casting recoil & S-wave Skill 2 torso torque!
  rig.bodyYaw.rotation.x = breathing ? -0.10 : tailWhip > 0 ? Math.sin(time * 28) * 0.13 : 0;
  rig.bodyYaw.rotation.z = Math.max(-0.32, Math.min(0.32, -yDiff * 0.32 + (tailWhip > 0 ? Math.cos(time * 26) * 0.11 : 0)));
  rig.shadowYaw.rotation.z = rig.bodyYaw.rotation.z * 0.55;

  // Animate living mane GLSL shaders
  if (rig.maneShaders) {
    for (const sm of rig.maneShaders) sm.uniforms.uTime.value = time;
  }

  // Articulated flapping wings (synced identically on ground shadow!)
  if (rig.dragonId === 'nemesis_dragon') {
    if (rig.leftWingInner) rig.leftWingInner.rotation.z = 0.25 + flap * 0.42;
    if (rig.rightWingInner) rig.rightWingInner.rotation.z = -(0.25 + flap * 0.42);
    if (rig.shadowLeftWing) rig.shadowLeftWing.rotation.z = 0.25 + flap * 0.42;
    if (rig.shadowRightWing) rig.shadowRightWing.rotation.z = -(0.25 + flap * 0.42);
    if (rig.serpentSegs && rig.shadowSerpentSegs) {
      for (let i = 0; i < rig.serpentSegs.length; i++) {
        const wave = Math.sin(time * (moving ? 6.8 : 4.2) - i * 0.6) * (0.14 + (tailWhip > 0 ? 0.22 : 0));
        rig.serpentSegs[i].rotation.y = wave;
        rig.shadowSerpentSegs[i].rotation.y = wave;
        rig.serpentSegs[i].position.y = i === 0 ? 3.5 : Math.sin(time * 5.2 - i * 0.65) * 0.85;
      }
    }
    if (rig.whiskers) {
      for (const w of rig.whiskers) {
        w.mesh.rotation.y = Math.sin(time * 5.5 + w.phase) * 0.22;
        w.mesh.rotation.x = Math.cos(time * 4.2 + w.phase) * 0.14;
      }
    }
  } else {
    const innerZ = flap * 0.56 + 0.12;
    const outerZ = flap * 0.34 - 0.18;
    if (rig.leftWingInner) rig.leftWingInner.rotation.z = innerZ;
    if (rig.rightWingInner) rig.rightWingInner.rotation.z = -innerZ;
    if (rig.leftWingOuter) rig.leftWingOuter.rotation.z = outerZ;
    if (rig.rightWingOuter) rig.rightWingOuter.rotation.z = -outerZ;
    if (rig.shadowLeftWing) rig.shadowLeftWing.rotation.z = innerZ;
    if (rig.shadowRightWing) rig.shadowRightWing.rotation.z = -innerZ;
    if (rig.shadowLeftWingOuter) rig.shadowLeftWingOuter.rotation.z = outerZ;
    if (rig.shadowRightWingOuter) rig.shadowRightWingOuter.rotation.z = -outerZ;
    for (let i = 0; i < rig.tailSegs.length; i++) {
      const a = whip * (0.55 + i * 0.18) + Math.sin(time * 4 - i * 0.65) * 0.08;
      rig.tailSegs[i].rotation.y = a;
      rig.shadowTailSegs[i].rotation.y = a;
    }
    if (rig.legs) {
      rig.legs.forEach((lg, idx) => {
        const lx = 0.26 + Math.sin(time * 3.5 + idx) * 0.08;
        lg.rotation.x = lx;
        if (rig.shadowLegs?.[idx]) rig.shadowLegs[idx].rotation.x = lx;
      });
    }
  }

  // Head breath roar, glowing throat charge core & wingtip elemental aura flare!
  rig.headGroup.rotation.x = breathing ? -0.22 + Math.sin(time * 22) * 0.04 : Math.sin(time * 2.5) * 0.05;
  if (rig.shadowHeadGroup) rig.shadowHeadGroup.rotation.x = rig.headGroup.rotation.x;
  if (rig.jawGroup) rig.jawGroup.rotation.x = breathing ? 0.68 : 0.18 + Math.abs(Math.sin(time * 3.2)) * 0.08;
  if (rig.mawGlow) {
    const gPulse = breathing ? 1.55 + Math.sin(time * 32) * 0.38 : 0.52 + Math.sin(time * 4.2) * 0.14;
    rig.mawGlow.scale.setScalar(gPulse);
    (rig.mawGlow.material as THREE.MeshBasicMaterial).opacity = breathing ? 0.88 : 0.28;
  }
  if (rig.wingAuras) {
    const wPulse = breathing || tailWhip > 0 ? 1.35 + Math.sin(time * 18) * 0.25 : 0.72 + Math.sin(time * 4) * 0.15;
    const wOp = breathing || tailWhip > 0 ? 0.62 : 0.2;
    for (const wa of rig.wingAuras) {
      wa.scale.setScalar(wPulse);
      (wa.material as THREE.MeshBasicMaterial).opacity = wOp;
    }
  }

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

  // Update the 3 completely distinct Ultra-HD Volumetric GLSL Skill 1 VFX!
  rig.vfx.root.visible = breathing;
  if (rig.vfx.breathLight) {
    rig.vfx.breathLight.intensity = breathing ? 4.8 + Math.sin(time * 28) * 1.25 : 0;
  }
  if (breathing) {
    for (const sm of rig.vfx.shaderMats) sm.uniforms.uTime.value = time;
    const bYaw = Math.atan2(Math.cos(breathAngle), Math.sin(breathAngle));
    const jawW = rig.jawOffsetLocal.clone().multiplyScalar(sizeScale).applyAxisAngle(new THREE.Vector3(0, 1, 0), rig.yaw);
    rig.vfx.root.position.set(jawW.x, hover + jawW.y, jawW.z);
    rig.vfx.root.rotation.set(0, bYaw, 0);

    if (rig.dragonId === 'abyssal_drake') {
      if (rig.vfx.fireSprites) {
        for (const p of rig.vfx.fireSprites) {
          const t = (time * (p.isSmoke ? 1.45 : 2.1) + p.phase) % 1;
          const dist = (p.isSmoke ? 28 : 0) + t * (p.isSmoke ? 168 : 172);
          p.sprite.position.set(p.spreadX * dist * 0.62, p.spreadY * dist * 0.52 + (p.isSmoke ? t * 18 : 0), dist);
          p.sprite.scale.setScalar(p.baseScale * (0.48 + t * 2.15));
          const sm = p.sprite.material as THREE.SpriteMaterial;
          if (!p.isSmoke) {
            if (t < 0.25) sm.color.setHex(0xfff5b8);
            else if (t < 0.55) sm.color.setHex(0xff7b00);
            else sm.color.setHex(0xb91c1c);
            sm.opacity = Math.sin(Math.min(1, t) * Math.PI) * 0.78;
          } else {
            sm.opacity = Math.sin(Math.min(1, t) * Math.PI) * 0.36;
          }
        }
      }
      if (rig.vfx.sparkSprites) {
        for (const sp of rig.vfx.sparkSprites) {
          const t = (time * sp.speed + sp.phase) % 1;
          sp.sprite.position.set(sp.rx * t, sp.ry * t + t * t * 22, 12 + t * 184);
          (sp.sprite.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.95;
        }
      }
      if (rig.vfx.muzzleGlow) rig.vfx.muzzleGlow.scale.setScalar(0.9 + Math.sin(time * 26) * 0.22);
    } else if (rig.dragonId === 'inferno_dragon') {
      for (const r of rig.vfx.solarRings!) {
        const t = (time * 2.6 + r.phase) % 1;
        r.mesh.position.z = t * 204;
        r.mesh.rotation.z = time * 5.6 + r.phase * 6;
        r.mesh.scale.setScalar(0.75 + Math.sin(t * Math.PI) * 0.65);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(t * Math.PI) * 0.92;
      }
      if (rig.vfx.sparkSprites) {
        for (const sp of rig.vfx.sparkSprites) {
          const t = (time * sp.speed + sp.phase) % 1;
          sp.sprite.position.set(sp.rx * (0.4 + t * 0.8), sp.ry * (0.4 + t * 0.8), 10 + t * 198);
          (sp.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(t * Math.PI) * 0.95;
        }
      }
      rig.vfx.solarMuzzleStar!.rotation.z = time * 5.0;
      rig.vfx.solarImpactGroup!.rotation.set(time * 3.2, time * 4.1, 0);
      rig.vfx.solarImpactGroup!.scale.setScalar(0.85 + Math.sin(time * 24) * 0.2);
    } else {
      rig.vfx.frostRibbons!.forEach((rb, idx) => {
        rb.rotation.z = time * (idx === 0 ? 3.2 : idx === 1 ? -2.6 : 4.0) + idx * 2.1;
      });
      if (rig.vfx.frostMist) {
        for (const p of rig.vfx.frostMist) {
          const t = (time * 1.85 + p.phase) % 1;
          const dist = t * 188;
          p.sprite.position.set(p.spreadX * dist * 0.6, p.spreadY * dist * 0.5, dist);
          p.sprite.scale.setScalar(p.baseScale * (0.5 + t * 2.1));
          (p.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(t * Math.PI) * 0.62;
        }
      }
      for (const sh of rig.vfx.frostShards!) {
        const t = (time * 1.9 + sh.phase) % 1;
        const dist = t * 188;
        const r = sh.radial * (10 + t * 56);
        sh.mesh.position.set(Math.cos(sh.theta + time * 1.8) * r, Math.sin(sh.theta + time * 1.8) * r * 0.68, dist);
        sh.mesh.rotation.z += sh.spin * dt;
        sh.mesh.scale.setScalar(0.6 + Math.sin(t * Math.PI) * 0.78);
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

// ================= HD SKILL 2 FALLING STRIKE RIGS =================

function buildStrikeRig(dragonId: DragonId, tex: DragonTexSuite): StrikeRig {
  const root = new THREE.Group();
  root.visible = false;
  const shaderMats: THREE.ShaderMaterial[] = [];
  const col = dragonId === 'nemesis_dragon' ? 0x38bdf8 : dragonId === 'inferno_dragon' ? 0xf59e0b : 0xff3d00;
  const hi = dragonId === 'nemesis_dragon' ? 0xe0f2fe : 0xfef08a;

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(19, 1.6, 8, 24),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  ring.rotation.x = Math.PI / 2 - 0.35;

  const proj = new THREE.Group();
  if (dragonId === 'abyssal_drake') {
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(8.5, 36, 6),
      new THREE.MeshStandardMaterial({
        map: tex.abyssalObsidian.map, bumpMap: tex.abyssalObsidian.bumpMap, bumpScale: 1.0,
        emissive: 0xffffff, emissiveMap: tex.abyssalObsidian.emissiveMap, emissiveIntensity: 1.6, roughness: 0.38
      })
    );
    spike.rotation.x = Math.PI;
    const tailGeo = new THREE.CylinderGeometry(3.2, 12, 42, 14, 6, true);
    tailGeo.translate(0, 21, 0);
    const ts = makeVolumetricBreathShader('fire', 1.1);
    shaderMats.push(ts);
    proj.add(spike, new THREE.Mesh(tailGeo, ts));
  } else if (dragonId === 'inferno_dragon') {
    const meteor = new THREE.Mesh(new THREE.DodecahedronGeometry(10.5, 1), new THREE.MeshBasicMaterial({ color: col }));
    const tailGeo = new THREE.CylinderGeometry(2.8, 12.5, 44, 14, 6, true);
    tailGeo.translate(0, 22, 0);
    const ts = makeVolumetricBreathShader('solar', 1.15);
    shaderMats.push(ts);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.wispTex, color: hi, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(34);
    proj.add(meteor, new THREE.Mesh(tailGeo, ts), halo);
  } else {
    const lance = new THREE.Mesh(new THREE.OctahedronGeometry(9.0, 0), new THREE.MeshBasicMaterial({ color: hi, transparent: true, opacity: 0.94 }));
    lance.scale.set(0.65, 3.0, 0.65);
    const tailGeo = new THREE.CylinderGeometry(2.5, 11, 38, 14, 6, true);
    tailGeo.translate(0, 19, 0);
    const ts = makeVolumetricBreathShader('frost', 1.0);
    shaderMats.push(ts);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(12, 1.2, 6, 18), new THREE.MeshBasicMaterial({ color: col, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.85 }));
    halo.rotation.x = Math.PI / 2;
    proj.add(lance, new THREE.Mesh(tailGeo, ts), halo);
  }
  root.add(ring, proj);
  return { dragonId, root, ring, proj, shaderMats, inUse: false };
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
      const pad = 135;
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

    for (const sr of this.strikePool) sr.inUse = false;
    for (const st of strikes) {
      if (st.x < camX - 60 || st.x > camX + logicalW + 60 || st.y < camY - 120 || st.y > camY + logicalH + 60) continue;
      let sr = this.strikePool.find((x) => !x.inUse && x.dragonId === st.dragonId);
      if (!sr) {
        if (this.strikePool.length >= 24) break;
        sr = buildStrikeRig(st.dragonId, this.texSuite);
        this.scene.add(sr.root);
        this.strikePool.push(sr);
      }
      sr.inUse = true;
      sr.root.visible = true;
      visible++;
      const p = Math.max(0, Math.min(1, st.progress));
      sr.root.position.set(st.x - camX, -(st.y - camY), 310);
      // Expanding high-contrast shockwave telegraph ring + surging projectile spin!
      sr.ring.scale.setScalar(p < 0.78 ? 0.55 + p * 0.95 : 1.3 + (p - 0.78) * 2.8);
      sr.proj.position.y = (1 - p) * 175;
      sr.proj.scale.setScalar(0.95 + p * 0.35);
      sr.proj.rotation.y = time * 11;
      for (const sm of sr.shaderMats) sm.uniforms.uTime.value = time;
    }
    for (const sr of this.strikePool) {
      if (!sr.inUse) sr.root.visible = false;
    }

    return visible;
  }

  private disposeRig(rig: DragonRig) {
    rig.materials.forEach((m) => m.dispose());
    rig.vfx.shaderMats.forEach((m) => m.dispose());
    rig.maneShaders?.forEach((m) => m.dispose());
    rig.shadowMat.dispose();
  }

  destroy() {
    for (const r of this.dragonRigs.values()) {
      this.scene.remove(r.root);
      this.disposeRig(r);
    }
    this.dragonRigs.clear();
    for (const sr of this.strikePool) {
      sr.shaderMats.forEach((m) => m.dispose());
      this.scene.remove(sr.root);
    }
    this.strikePool = [];
    disposePbrSet(this.texSuite.abyssalScale);
    disposePbrSet(this.texSuite.abyssalObsidian);
    disposePbrSet(this.texSuite.abyssalWing);
    disposePbrSet(this.texSuite.infernoSkin);
    disposePbrSet(this.texSuite.infernoWing);
    disposePbrSet(this.texSuite.nemesisScale);
    disposePbrSet(this.texSuite.nemesisFin);
    this.texSuite.wispTex.dispose();
    this.texSuite.sparkTex.dispose();
  }
}

// ================= SINGLE-CONTEXT ULTRA-HD 3D MYTHICAL SHOP PREVIEWER =================

export class ThreeDragonShopPreview {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private envTex: THREE.Texture | null = null;
  private camera: THREE.PerspectiveCamera;
  private texSuite: DragonTexSuite;
  private rigs: Partial<Record<DragonId, DragonRig>> = {};
  private lastTs = 0;

  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 2.0, 1, 900);
    this.camera.position.set(0, 48, 132);
    this.camera.lookAt(0, 16, 12);

    const hemi = new THREE.HemisphereLight(0xfff8e7, 0x1e293b, 1.45);
    const key = new THREE.DirectionalLight(0xffebc2, 2.5);
    key.position.set(90, 120, 100);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 1.35);
    rim.position.set(-100, 42, -70);
    this.scene.add(hemi, key, rim);

    this.texSuite = makeDragonTextures();

    try {
      this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.24;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
      this.renderer.setSize(560, 280, false);
      this.envTex = makeDragonPbrEnvironment(this.renderer);
      this.scene.environment = this.envTex;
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
    const orbitAng = Math.sin(time * 0.52) * 0.36 + (breathOn ? 0.16 : 0.55);
    animateDragonRig(
      rig, orbitAng, time, true, tailWhip, breathOn, orbitAng,
      dragonId === 'nemesis_dragon' ? '#38bdf8' : dragonId === 'inferno_dragon' ? '#ea580c' : '#c81e3a',
      1, dt
    );

    const w = target.width || 560;
    const h = target.height || 280;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.position.set(breathOn ? -20 : 0, 44, dragonId === 'nemesis_dragon' ? 124 : 142);
    this.camera.lookAt(breathOn ? 24 : 0, 18, 0);
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(w, h, false);
    this.renderer.render(this.scene, this.camera);

    const ctx = target.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w * 0.48, h * 0.56, 12, w * 0.48, h * 0.56, w * 0.55);
      grad.addColorStop(0, dragonId === 'nemesis_dragon' ? 'rgba(14,165,233,0.36)' : dragonId === 'inferno_dragon' ? 'rgba(245,158,11,0.38)' : 'rgba(255,82,27,0.4)');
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
      r.vfx.shaderMats.forEach((m) => m.dispose());
      r.maneShaders?.forEach((m) => m.dispose());
      r.shadowMat.dispose();
    }
    this.rigs = {};
    disposePbrSet(this.texSuite.abyssalScale);
    disposePbrSet(this.texSuite.abyssalObsidian);
    disposePbrSet(this.texSuite.abyssalWing);
    disposePbrSet(this.texSuite.infernoSkin);
    disposePbrSet(this.texSuite.infernoWing);
    disposePbrSet(this.texSuite.nemesisScale);
    disposePbrSet(this.texSuite.nemesisFin);
    this.texSuite.wispTex.dispose();
    this.texSuite.sparkTex.dispose();
    this.scene.environment = null;
    this.envTex?.dispose();
    this.envTex = null;
    this.renderer?.dispose();
    this.renderer = null;
  }
}
