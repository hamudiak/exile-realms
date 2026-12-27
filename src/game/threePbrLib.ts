import * as THREE from 'three';

export interface PbrTexSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export function disposePbrSet(set: PbrTexSet) {
  set.map.dispose();
  set.bumpMap.dispose();
  set.roughnessMap.dispose();
  set.emissiveMap?.dispose();
}

export function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finishTex(cv: HTMLCanvasElement, srgb: boolean, repeat = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.needsUpdate = true;
  return t;
}

export function createPbrEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#1e2c4a');
  grad.addColorStop(0.32, '#4a6085');
  grad.addColorStop(0.49, '#ffd6a3');
  grad.addColorStop(0.55, '#6b2a1e');
  grad.addColorStop(1.0, '#120d14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  const sun = ctx.createRadialGradient(182, 34, 2, 182, 34, 42);
  sun.addColorStop(0.0, 'rgba(255,250,224,1.0)');
  sun.addColorStop(0.35, 'rgba(255,205,130,0.65)');
  sun.addColorStop(1.0, 'rgba(255,150,70,0.0)');
  ctx.fillStyle = sun;
  ctx.fillRect(130, 0, 106, 86);

  const rim = ctx.createRadialGradient(64, 46, 2, 64, 46, 46);
  rim.addColorStop(0.0, 'rgba(125,211,252,0.85)');
  rim.addColorStop(0.5, 'rgba(56,189,248,0.28)');
  rim.addColorStop(1.0, 'rgba(56,189,248,0.0)');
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

export function makeGroundShadowTex(): THREE.CanvasTexture {
  // HD 512x512 two-tier contact AO + soft feathered penumbra shadow (crisp on giant bosses & world threats!)
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const half = S / 2;

  // Soft wide outer penumbra
  const outer = ctx.createRadialGradient(half, half, S * 0.04, half, half, S * 0.49);
  outer.addColorStop(0.0, 'rgba(3,5,10,0.68)');
  outer.addColorStop(0.32, 'rgba(3,5,10,0.52)');
  outer.addColorStop(0.62, 'rgba(3,5,10,0.26)');
  outer.addColorStop(0.84, 'rgba(3,5,10,0.08)');
  outer.addColorStop(1.0, 'rgba(3,5,10,0.0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, S, S);

  // Tight dark ambient-occlusion core directly beneath feet / hooves / base
  const core = ctx.createRadialGradient(half, half, S * 0.01, half, half, S * 0.24);
  core.addColorStop(0.0, 'rgba(2,3,6,0.44)');
  core.addColorStop(0.55, 'rgba(2,3,6,0.20)');
  core.addColorStop(1.0, 'rgba(2,3,6,0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, S, S);

  const tex = finishTex(c, true, false);
  tex.anisotropy = 4;
  return tex;
}

export function makeContactAoTex(): THREE.CanvasTexture {
  // Tight grounded dark ambient-occlusion contact shadow directly under feet / hooves / trunks / bases
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const half = S / 2;
  const g = ctx.createRadialGradient(half, half, S * 0.01, half, half, S * 0.46);
  g.addColorStop(0.0, 'rgba(1,2,5,0.82)');
  g.addColorStop(0.32, 'rgba(2,3,7,0.62)');
  g.addColorStop(0.64, 'rgba(3,5,10,0.22)');
  g.addColorStop(1.0, 'rgba(3,5,10,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = finishTex(c, true, false);
  tex.anisotropy = 4;
  return tex;
}

export function makeSoftCastShadowTex(): THREE.CanvasTexture {
  // Directional elongated soft shadow anchored near left edge (x=0.14) so rotating/scaling stretches cleanly from base!
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.save();
  ctx.translate(S * 0.54, S * 0.5);
  ctx.scale(1.0, 0.52);
  const g = ctx.createRadialGradient(-S * 0.14, 0, S * 0.04, 0, 0, S * 0.44);
  g.addColorStop(0.0, 'rgba(3,5,11,0.72)');
  g.addColorStop(0.36, 'rgba(3,5,11,0.52)');
  g.addColorStop(0.7, 'rgba(3,5,11,0.20)');
  g.addColorStop(1.0, 'rgba(3,5,11,0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, S * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const tex = finishTex(c, true, false);
  tex.anisotropy = 4;
  return tex;
}

export function makeRedMoonCastShadowTex(): THREE.CanvasTexture {
  // Deep pitch-black cast shadow framed with an unmistakable blood-red outer rim glow for Red Moon events!
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.save();
  ctx.translate(S * 0.54, S * 0.5);
  ctx.scale(1.0, 0.54);

  // Blood-red outer aura edge
  const rim = ctx.createRadialGradient(-S * 0.12, 0, S * 0.14, 0, 0, S * 0.47);
  rim.addColorStop(0.0, 'rgba(2,0,3,0.94)');
  rim.addColorStop(0.56, 'rgba(3,0,5,0.88)');
  rim.addColorStop(0.72, 'rgba(220,20,48,0.68)');
  rim.addColorStop(0.86, 'rgba(180,10,32,0.28)');
  rim.addColorStop(1.0, 'rgba(140,6,24,0.0)');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(0, 0, S * 0.47, 0, Math.PI * 2);
  ctx.fill();

  // Solid deep black core
  const core = ctx.createRadialGradient(-S * 0.14, 0, S * 0.02, -S * 0.02, 0, S * 0.34);
  core.addColorStop(0.0, 'rgba(1,0,2,0.96)');
  core.addColorStop(0.72, 'rgba(2,0,4,0.86)');
  core.addColorStop(1.0, 'rgba(2,0,4,0.0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, S * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = finishTex(c, true, false);
  tex.anisotropy = 4;
  return tex;
}

// ---------- Procedural 512×512 PBR Generators ----------

function makeBarkSet(
  seed: number,
  colors: [string, string, string],
  opts?: { ember?: string; snow?: boolean }
): PbrTexSet {
  const S = 512;
  const rng = seededRand(seed);
  const mc = document.createElement('canvas');
  const bc = document.createElement('canvas');
  const rc = document.createElement('canvas');
  const ec = opts?.ember ? document.createElement('canvas') : null;
  for (const cv of [mc, bc, rc, ec]) {
    if (!cv) continue;
    cv.width = S;
    cv.height = S;
  }
  const mx = mc.getContext('2d')!;
  const bx = bc.getContext('2d')!;
  const rx = rc.getContext('2d')!;
  const ex = ec ? ec.getContext('2d')! : null;

  mx.fillStyle = colors[0];
  mx.fillRect(0, 0, S, S);
  bx.fillStyle = '#707070';
  bx.fillRect(0, 0, S, S);
  rx.fillStyle = '#c8c8c8';
  rx.fillRect(0, 0, S, S);
  if (ex) {
    ex.fillStyle = '#000000';
    ex.fillRect(0, 0, S, S);
  }

  // Deep vertical bark furrows & ridges
  for (let i = 0; i < 64; i++) {
    const x0 = rng() * S;
    const w = 5 + rng() * 14;
    mx.fillStyle = i % 3 === 0 ? colors[1] : colors[2];
    bx.fillStyle = i % 2 === 0 ? '#282828' : '#b8b8b8';
    mx.beginPath();
    bx.beginPath();
    mx.moveTo(x0, 0);
    bx.moveTo(x0, 0);
    let x = x0;
    for (let y = 0; y <= S; y += 64) {
      x += (rng() - 0.5) * 18;
      mx.lineTo(x, y);
      bx.lineTo(x, y);
    }
    mx.lineWidth = w;
    mx.strokeStyle = i % 3 === 0 ? colors[1] : colors[2];
    mx.stroke();
    bx.lineWidth = w;
    bx.strokeStyle = i % 2 === 0 ? '#242424' : '#cccccc';
    bx.stroke();

    if (ex && opts?.ember && i % 5 === 0) {
      ex.strokeStyle = opts.ember;
      ex.lineWidth = 2.6 + rng() * 2.4;
      ex.beginPath();
      ex.moveTo(x0, rng() * S * 0.4);
      let exx = x0;
      for (let y = 0; y <= S; y += 64) {
        exx += (rng() - 0.5) * 16;
        ex.lineTo(exx, y);
      }
      ex.stroke();
    }
  }

  // Knot rings & organic moss/frost streaks
  for (let k = 0; k < 220; k++) {
    const kx = rng() * S;
    const ky = rng() * S;
    if (opts?.snow && k % 3 === 0) {
      mx.fillStyle = 'rgba(226,242,255,0.22)';
      mx.fillRect(kx, ky, 14 + rng() * 28, 4 + rng() * 10);
      rx.fillStyle = '#555555';
      rx.fillRect(kx, ky, 14 + rng() * 28, 4 + rng() * 10);
    } else {
      mx.fillStyle = k % 2 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.04)';
      mx.fillRect(kx, ky, 3 + rng() * 6, 14 + rng() * 34);
    }
  }

  return {
    map: finishTex(mc, true),
    bumpMap: finishTex(bc, false),
    roughnessMap: finishTex(rc, false),
    emissiveMap: ec ? finishTex(ec, true) : undefined
  };
}

function makeFoliageSet(seed: number, colors: [string, string, string, string], emberTips = false): PbrTexSet {
  const S = 512;
  const rng = seededRand(seed);
  const mc = document.createElement('canvas');
  const bc = document.createElement('canvas');
  const rc = document.createElement('canvas');
  const ec = emberTips ? document.createElement('canvas') : null;
  for (const cv of [mc, bc, rc, ec]) {
    if (!cv) continue;
    cv.width = S;
    cv.height = S;
  }
  const mx = mc.getContext('2d')!;
  const bx = bc.getContext('2d')!;
  const rx = rc.getContext('2d')!;
  const ex = ec ? ec.getContext('2d')! : null;

  mx.fillStyle = colors[0];
  mx.fillRect(0, 0, S, S);
  bx.fillStyle = '#383838';
  bx.fillRect(0, 0, S, S);
  rx.fillStyle = '#9e9e9e';
  rx.fillRect(0, 0, S, S);
  if (ex) {
    ex.fillStyle = '#000000';
    ex.fillRect(0, 0, S, S);
  }

  // Dense overlapping organic leaf / needle clusters
  for (let i = 0; i < 650; i++) {
    const cx = rng() * S;
    const cy = rng() * S;
    const r = 8 + rng() * 20;
    const col = colors[i % 4];
    mx.fillStyle = col;
    mx.beginPath();
    mx.ellipse(cx, cy, r, r * (0.42 + rng() * 0.48), rng() * Math.PI, 0, Math.PI * 2);
    mx.fill();
    bx.fillStyle = i % 3 === 0 ? '#dadada' : i % 2 === 0 ? '#888888' : '#262626';
    bx.beginPath();
    bx.ellipse(cx, cy, r * 0.9, r * 0.55, rng() * Math.PI, 0, Math.PI * 2);
    bx.fill();
    if (i % 4 === 3) {
      rx.fillStyle = '#606060';
      rx.beginPath();
      rx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
      rx.fill();
    }
    if (ex && i % 11 === 0) {
      ex.fillStyle = i % 22 === 0 ? '#ff9100' : '#b91c1c';
      ex.beginPath();
      ex.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
      ex.fill();
    }
  }
  return {
    map: finishTex(mc, true),
    bumpMap: finishTex(bc, false),
    roughnessMap: finishTex(rc, false),
    emissiveMap: ec ? finishTex(ec, true) : undefined
  };
}

function makeStoneSet(
  seed: number,
  base: string,
  facets: [string, string],
  crackColor?: string,
  roughVal = 0.72
): PbrTexSet {
  const S = 512;
  const rng = seededRand(seed);
  const mc = document.createElement('canvas');
  const bc = document.createElement('canvas');
  const rc = document.createElement('canvas');
  const ec = crackColor ? document.createElement('canvas') : null;
  for (const cv of [mc, bc, rc, ec]) {
    if (!cv) continue;
    cv.width = S;
    cv.height = S;
  }
  const mx = mc.getContext('2d')!;
  const bx = bc.getContext('2d')!;
  const rx = rc.getContext('2d')!;
  const ex = ec ? ec.getContext('2d')! : null;

  mx.fillStyle = base;
  mx.fillRect(0, 0, S, S);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, S, S);
  const rv = Math.round(roughVal * 255);
  rx.fillStyle = `rgb(${rv},${rv},${rv})`;
  rx.fillRect(0, 0, S, S);
  if (ex) {
    ex.fillStyle = '#000000';
    ex.fillRect(0, 0, S, S);
  }

  for (let i = 0; i < 190; i++) {
    const px = rng() * S;
    const py = rng() * S;
    const r = 14 + rng() * 48;
    const sides = 3 + Math.floor(rng() * 4);
    const draw = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath();
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + rng() * 0.5;
        const rr = r * (0.55 + rng() * 0.55);
        if (k === 0) ctx.moveTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr);
        else ctx.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr);
      }
      ctx.closePath();
    };
    draw(mx);
    mx.fillStyle = i % 2 === 0 ? facets[0] : facets[1];
    mx.fill();
    mx.strokeStyle = 'rgba(0,0,0,0.28)';
    mx.lineWidth = 1.6;
    mx.stroke();
    draw(bx);
    const bv = 80 + Math.floor(rng() * 160);
    bx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bx.fill();
  }

  if (crackColor) {
    for (let c = 0; c < 18; c++) {
      let x = rng() * S;
      let y = rng() * S;
      const pts: [number, number][] = [[x, y]];
      let a = rng() * Math.PI * 2;
      for (let k = 0; k < 6; k++) {
        a += (rng() - 0.5) * 1.4;
        x += Math.cos(a) * (24 + rng() * 40);
        y += Math.sin(a) * (24 + rng() * 40);
        pts.push([x, y]);
      }
      const stroke = (ctx: CanvasRenderingContext2D, col: string, lw: number) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      };
      stroke(bx, '#090909', 8);
      stroke(mx, crackColor, 4.5);
      stroke(mx, '#fef08a', 1.4);
      if (ex) {
        stroke(ex, crackColor, 7);
        stroke(ex, '#fff3b0', 2.0);
      }
    }
  }
  return {
    map: finishTex(mc, true),
    bumpMap: finishTex(bc, false),
    roughnessMap: finishTex(rc, false),
    emissiveMap: ec ? finishTex(ec, true) : undefined
  };
}

function makeFurSet(seed: number, colors: [string, string, string], stripes?: string): PbrTexSet {
  const S = 512;
  const rng = seededRand(seed);
  const mc = document.createElement('canvas');
  const bc = document.createElement('canvas');
  const rc = document.createElement('canvas');
  for (const cv of [mc, bc, rc]) {
    cv.width = S;
    cv.height = S;
  }
  const mx = mc.getContext('2d')!;
  const bx = bc.getContext('2d')!;
  const rx = rc.getContext('2d')!;
  mx.fillStyle = colors[0];
  mx.fillRect(0, 0, S, S);
  bx.fillStyle = '#707070';
  bx.fillRect(0, 0, S, S);
  rx.fillStyle = '#b4b4b4';
  rx.fillRect(0, 0, S, S);

  if (stripes) {
    mx.fillStyle = stripes;
    for (let s = 0; s < 10; s++) {
      mx.beginPath();
      mx.ellipse(rng() * S, (s / 10) * S, 90 + rng() * 60, 14 + rng() * 14, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
      mx.fill();
    }
  }

  // Fine directional hair / feather strokes for lifelike sheen
  for (let i = 0; i < 1600; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const len = 10 + rng() * 18;
    const ang = Math.PI * 0.5 + (rng() - 0.5) * 0.38;
    mx.strokeStyle = colors[i % 3];
    mx.lineWidth = 1.6 + rng() * 1.4;
    mx.beginPath();
    mx.moveTo(x, y);
    mx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    mx.stroke();

    bx.strokeStyle = i % 2 === 0 ? '#d8d8d8' : '#303030';
    bx.lineWidth = 1.5;
    bx.beginPath();
    bx.moveTo(x, y);
    bx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bx.stroke();
  }
  return { map: finishTex(mc, true), bumpMap: finishTex(bc, false), roughnessMap: finishTex(rc, false) };
}

function makeScaleOrArmorSet(
  seed: number,
  kind: 'scales' | 'armor' | 'bone' | 'wisp' | 'void' | 'gold'
): PbrTexSet {
  const S = 512;
  const rng = seededRand(seed);
  const mc = document.createElement('canvas');
  const bc = document.createElement('canvas');
  const rc = document.createElement('canvas');
  const ec = kind === 'void' || kind === 'wisp' ? document.createElement('canvas') : null;
  for (const cv of [mc, bc, rc, ec]) {
    if (!cv) continue;
    cv.width = S;
    cv.height = S;
  }
  const mx = mc.getContext('2d')!;
  const bx = bc.getContext('2d')!;
  const rx = rc.getContext('2d')!;
  const ex = ec ? ec.getContext('2d')! : null;

  if (kind === 'scales') {
    mx.fillStyle = '#404856';
    mx.fillRect(0, 0, S, S);
    bx.fillStyle = '#181818';
    bx.fillRect(0, 0, S, S);
    rx.fillStyle = '#585858';
    rx.fillRect(0, 0, S, S);
    const step = 32;
    for (let y = -step; y <= S + step; y += step) {
      const off = ((y / step) & 1) * (step / 2);
      for (let x = -step; x <= S + step; x += step) {
        const cx = x + off;
        const g = mx.createRadialGradient(cx, y + 6, 2, cx, y, step * 0.65);
        g.addColorStop(0.0, '#f0f0f0');
        g.addColorStop(0.65, '#b8b8b8');
        g.addColorStop(1.0, '#505050');
        mx.fillStyle = g;
        mx.beginPath();
        mx.arc(cx, y, step * 0.56, 0, Math.PI * 2);
        mx.fill();
        mx.strokeStyle = 'rgba(0,0,0,0.4)';
        mx.lineWidth = 2;
        mx.stroke();

        bx.fillStyle = g;
        bx.beginPath();
        bx.arc(cx, y, step * 0.54, 0, Math.PI * 2);
        bx.fill();
      }
    }
  } else if (kind === 'armor' || kind === 'gold') {
    mx.fillStyle = kind === 'gold' ? '#d4a644' : '#c0c7d4';
    mx.fillRect(0, 0, S, S);
    bx.fillStyle = '#909090';
    bx.fillRect(0, 0, S, S);
    rx.fillStyle = kind === 'gold' ? '#383838' : '#4a4a4a';
    rx.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 64) {
      mx.fillStyle = 'rgba(0,0,0,0.22)';
      mx.fillRect(0, y + 60, S, 4);
      bx.fillStyle = '#141414';
      bx.fillRect(0, y + 59, S, 5);
      for (let x = 24; x < S; x += 64) {
        mx.fillStyle = 'rgba(255,255,255,0.55)';
        mx.beginPath();
        mx.arc(x, y + 14, 4.5, 0, Math.PI * 2);
        mx.fill();
        bx.fillStyle = '#ffffff';
        bx.beginPath();
        bx.arc(x, y + 14, 5, 0, Math.PI * 2);
        bx.fill();
      }
    }
    // Fine brushed metal grain
    for (let i = 0; i < 400; i++) {
      mx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      mx.fillRect(0, rng() * S, S, 1.5);
    }
  } else if (kind === 'bone') {
    mx.fillStyle = '#e5dfd1';
    mx.fillRect(0, 0, S, S);
    bx.fillStyle = '#888888';
    bx.fillRect(0, 0, S, S);
    rx.fillStyle = '#969696';
    rx.fillRect(0, 0, S, S);
    for (let i = 0; i < 320; i++) {
      mx.fillStyle = i % 2 === 0 ? 'rgba(120,104,84,0.14)' : 'rgba(255,255,255,0.18)';
      mx.fillRect(rng() * S, rng() * S, 4 + rng() * 14, 24 + rng() * 52);
      bx.fillStyle = i % 2 === 0 ? '#5a5a5a' : '#bababa';
      bx.fillRect(rng() * S, rng() * S, 3, 28 + rng() * 44);
    }
  } else {
    // Spectral wisp or eldritch void runes
    mx.fillStyle = kind === 'void' ? '#1e0b36' : '#c8e4f2';
    mx.fillRect(0, 0, S, S);
    bx.fillStyle = '#707070';
    bx.fillRect(0, 0, S, S);
    rx.fillStyle = kind === 'void' ? '#484848' : '#303030';
    rx.fillRect(0, 0, S, S);
    if (ex) {
      ex.fillStyle = '#000000';
      ex.fillRect(0, 0, S, S);
    }
    for (let i = 0; i < 120; i++) {
      const gx = rng() * S;
      const gy = rng() * S;
      const r = 10 + rng() * 28;
      const g = mx.createRadialGradient(gx, gy, 0, gx, gy, r);
      g.addColorStop(0, kind === 'void' ? 'rgba(192,132,252,0.55)' : 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      mx.fillStyle = g;
      mx.beginPath();
      mx.arc(gx, gy, r, 0, Math.PI * 2);
      mx.fill();
      if (ex && i % 3 === 0) {
        ex.strokeStyle = kind === 'void' ? '#d946ef' : '#67e8f9';
        ex.lineWidth = 3;
        ex.beginPath();
        ex.arc(gx, gy, r * 0.6, 0, Math.PI * 2);
        ex.stroke();
      }
    }
  }

  return {
    map: finishTex(mc, true),
    bumpMap: finishTex(bc, false),
    roughnessMap: finishTex(rc, false),
    emissiveMap: ec ? finishTex(ec, true) : undefined
  };
}

export interface PbrTextureLibrary {
  shadowTex: THREE.CanvasTexture;
  contactAoTex: THREE.CanvasTexture;
  castShadowTex: THREE.CanvasTexture;
  redMoonCastShadowTex: THREE.CanvasTexture;
  barkOak: PbrTexSet;
  barkConifer: PbrTexSet;
  barkCharred: PbrTexSet;
  barkFrost: PbrTexSet;
  barkDead: PbrTexSet;
  foliageConifer: PbrTexSet;
  foliageOak: PbrTexSet;
  foliageFrost: PbrTexSet;
  foliageCharred: PbrTexSet;
  stoneGranite: PbrTexSet;
  stoneObsidian: PbrTexSet;
  stoneCrystal: PbrTexSet;
  stoneGrave: PbrTexSet;
  furWolf: PbrTexSet;
  furBoar: PbrTexSet;
  furCatTabby: PbrTexSet;
  furCatBlack: PbrTexSet;
  furCow: PbrTexSet;
  furRabbit: PbrTexSet;
  featherWhite: PbrTexSet;
  featherRaven: PbrTexSet;
  skinScales: PbrTexSet;
  skinArmor: PbrTexSet;
  skinMagma: PbrTexSet;
  skinBone: PbrTexSet;
  skinWisp: PbrTexSet;
  skinVoid: PbrTexSet;
  goldChest: PbrTexSet;
  heroCloth: PbrTexSet;
}

export function makePbrTextureLibrary(): PbrTextureLibrary {
  return {
    shadowTex: makeGroundShadowTex(),
    contactAoTex: makeContactAoTex(),
    castShadowTex: makeSoftCastShadowTex(),
    redMoonCastShadowTex: makeRedMoonCastShadowTex(),
    barkOak: makeBarkSet(11, ['#4f3723', '#2e1e12', '#6b4c32']),
    barkConifer: makeBarkSet(12, ['#452d1d', '#291a10', '#5c3c26']),
    barkCharred: makeBarkSet(13, ['#1e1818', '#0d0909', '#362724'], { ember: '#ff6a00' }),
    barkFrost: makeBarkSet(14, ['#4c5461', '#2c323c', '#738194'], { snow: true }),
    barkDead: makeBarkSet(15, ['#3c3631', '#211d1a', '#575049']),
    foliageConifer: makeFoliageSet(21, ['#1a3d28', '#255638', '#306e46', '#142f1f']),
    foliageOak: makeFoliageSet(22, ['#2c5a24', '#3d7730', '#54963d', '#21451b']),
    foliageFrost: makeFoliageSet(23, ['#9fc4d9', '#cce4f2', '#e8f5fc', '#567a94']),
    foliageCharred: makeFoliageSet(24, ['#2a1a18', '#3f221a', '#5c2c18', '#170f0d'], true),
    stoneGranite: makeStoneSet(31, '#646b75', ['#7c8591', '#4c525b'], undefined, 0.78),
    stoneObsidian: makeStoneSet(32, '#1c1520', ['#2d2233', '#120d16'], '#ff5900', 0.36),
    stoneCrystal: makeStoneSet(33, '#25638a', ['#38bdf8', '#1d4ed8'], '#a5f3fc', 0.16),
    stoneGrave: makeStoneSet(34, '#596069', ['#707882', '#42474f'], undefined, 0.85),
    furWolf: makeFurSet(41, ['#647080', '#8794a5', '#3e4652']),
    furBoar: makeFurSet(42, ['#5c3a23', '#7a4f32', '#382113']),
    furCatTabby: makeFurSet(43, ['#d4883e', '#f0b16a', '#9e581d'], '#4a290c'),
    furCatBlack: makeFurSet(44, ['#151821', '#272c3a', '#0c0e14']),
    furCow: makeFurSet(45, ['#ece8df', '#d9d3c6', '#f7f4ed'], '#3b302a'),
    furRabbit: makeFurSet(46, ['#ebe6dd', '#d4cdc0', '#ffffff']),
    featherWhite: makeFurSet(47, ['#f5f1e8', '#dfd8ca', '#ffffff']),
    featherRaven: makeFurSet(48, ['#131722', '#262f47', '#0b0e16']),
    skinScales: makeScaleOrArmorSet(51, 'scales'),
    skinArmor: makeScaleOrArmorSet(52, 'armor'),
    skinMagma: makeStoneSet(53, '#2c1816', ['#472520', '#1a0c0a'], '#ff5a00', 0.45),
    skinBone: makeScaleOrArmorSet(54, 'bone'),
    skinWisp: makeScaleOrArmorSet(55, 'wisp'),
    skinVoid: makeScaleOrArmorSet(56, 'void'),
    goldChest: makeScaleOrArmorSet(57, 'gold'),
    heroCloth: makeFurSet(58, ['#c4ccd9', '#9ea8ba', '#e6ebf2'])
  };
}

export function disposePbrTextureLibrary(lib: PbrTextureLibrary) {
  lib.shadowTex.dispose();
  lib.contactAoTex.dispose();
  lib.castShadowTex.dispose();
  lib.redMoonCastShadowTex.dispose();
  for (const [k, v] of Object.entries(lib)) {
    if (k === 'shadowTex' || k === 'contactAoTex' || k === 'castShadowTex' || k === 'redMoonCastShadowTex') continue;
    disposePbrSet(v as PbrTexSet);
  }
}

// ---------- Shared Organic Sculpted 3D Geometry Builders ----------

export function makeLoftedBody(
  points: THREE.Vector3[],
  radiiX: number[],
  radiiY?: number[],
  tubularSegs = 16,
  radialSegs = 12,
  bellyFlatten = 0.2
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const ryArr = radiiY ?? radiiX;

  const sample = (arr: number[], t: number) => {
    if (arr.length === 1) return arr[0];
    const f = t * (arr.length - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(arr.length - 1, i0 + 1);
    return arr[i0] + (arr[i1] - arr[i0]) * (f - i0);
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const upRefY = new THREE.Vector3(0, 1, 0);
  const upRefZ = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const tangent = frames.tangents[i];
    const upRef = Math.abs(tangent.y) > 0.92 ? upRefZ : upRefY;
    const side = new THREE.Vector3().crossVectors(upRef, tangent).normalize();
    const up = new THREE.Vector3().crossVectors(tangent, side).normalize();

    const rx = sample(radiiX, t);
    const ry = sample(ryArr, t);
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const th = u * Math.PI * 2;
      const cx = Math.cos(th) * rx;
      let cy = Math.sin(th) * ry;
      if (cy < 0) cy *= 1.0 - bellyFlatten;
      positions.push(p.x + side.x * cx + up.x * cy, p.y + side.y * cx + up.y * cy, p.z + side.z * cx + up.z * cy);
      uvs.push(t * 2.0, u * 2.0);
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

export function makeCurvedSpike(points: THREE.Vector3[], rBase: number, rTip: number, radialSegs = 7): THREE.BufferGeometry {
  return makeLoftedBody(points, [rBase, rBase * 0.68, rBase * 0.36, rTip], undefined, 10, radialSegs, 0.0);
}

export function makeWebbedWing(
  cA: THREE.CatmullRomCurve3,
  cB: THREE.CatmullRomCurve3,
  scallopDepth = -3.4,
  camberLift = 1.4,
  segsU = 8,
  segsV = 6
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let iu = 0; iu <= segsU; iu++) {
    const u = iu / segsU;
    const pA = cA.getPointAt(u);
    const pB = cB.getPointAt(u);
    for (let iv = 0; iv <= segsV; iv++) {
      const v = iv / segsV;
      const arch = Math.sin(v * Math.PI) * camberLift * (0.3 + u * 0.7);
      positions.push(
        pA.x + (pB.x - pA.x) * v,
        pA.y + (pB.y - pA.y) * v + arch,
        pA.z + (pB.z - pA.z) * v + Math.sin(v * Math.PI) * scallopDepth * Math.pow(u, 1.7)
      );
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

export function makeLivingFlameShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0.0 } },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.x += sin(uTime * 10.0 + uv.y * 6.0) * uv.y * 1.4;
        p.z += cos(uTime * 12.0 + uv.y * 5.0) * uv.y * 0.9;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float h = vUv.y;
        float w = abs(vUv.x - 0.5) * 2.0;
        float flick = 0.5 + 0.5 * sin(uTime * 14.0 - h * 9.0 + vUv.x * 8.0);
        float shape = (1.0 - h) * 1.1 - w * 1.35 + flick * 0.28;
        float a = smoothstep(0.15, 0.55, shape) * (1.0 - smoothstep(0.75, 1.0, h));
        vec3 col = mix(vec3(0.95, 0.22, 0.02), vec3(1.0, 0.65, 0.1), smoothstep(0.1, 0.5, 1.0 - h));
        col = mix(col, vec3(1.0, 0.96, 0.68), smoothstep(0.55, 0.95, 1.0 - h));
        gl_FragColor = vec4(col * 1.35, clamp(a, 0.0, 0.92));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

export function makePortalSwirlShader(colorHex: number, accentHex: number): THREE.ShaderMaterial {
  const c1 = new THREE.Color(colorHex);
  const c2 = new THREE.Color(accentHex);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uColA: { value: c1 },
      uColB: { value: c2 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColA;
      uniform vec3 uColB;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = atan(p.y, p.x);
        float swirl = sin(a * 4.0 + r * 12.0 - uTime * 5.0) * 0.5 + 0.5;
        float ring = smoothstep(0.98, 0.62, r);
        vec3 col = mix(uColA, uColB, swirl * (1.0 - r * 0.5));
        float core = exp(-r * r * 5.5);
        col = mix(col, vec3(1.0, 1.0, 1.0), core * 0.85);
        float alpha = ring * (0.55 + swirl * 0.35 + core * 0.35);
        gl_FragColor = vec4(col * 1.3, clamp(alpha, 0.0, 0.96));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

/** Smooth 3D WebGL Gaussian ground light pool VFX (zero hard circular edges!). */
export function makeVolumetricLightShader(colorHex: number): THREE.ShaderMaterial {
  const c = new THREE.Color(colorHex);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uIntensity: { value: 0.5 },
      uColor: { value: c }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float d2 = dot(p, p);
        float ang = atan(p.y, p.x);
        float shimmer = 0.92 + 0.08 * sin(uTime * 3.8 + ang * 3.0 + d2 * 5.0);
        // Smooth exponential Gaussian falloff reaching exact zero before quad edge
        float edgeMask = smoothstep(1.0, 0.35, sqrt(d2));
        float falloff = exp(-d2 * 5.6) * edgeMask;
        vec3 col = mix(uColor, vec3(1.0, 0.97, 0.92), exp(-d2 * 18.0) * 0.32);
        float alpha = clamp(falloff * uIntensity * shimmer, 0.0, 0.62);
        gl_FragColor = vec4(col * 1.15, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

/** Soft vertical 3D volumetric glow column / aura dome for portals, shrines, fires & lanterns. */
export function make3DLightConeShader(colorHex: number): THREE.ShaderMaterial {
  const c = new THREE.Color(colorHex);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uIntensity: { value: 0.36 },
      uColor: { value: c }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      void main() {
        float h = vUv.y;
        float vFade = pow(max(0.0, 1.0 - h), 2.1) * smoothstep(0.0, 0.14, h);
        float edge = pow(abs(vNormal.z), 1.45);
        float wisp = 0.78 + 0.22 * sin(h * 12.0 - uTime * 3.2 + vUv.x * 6.2831);
        float alpha = clamp(vFade * edge * wisp * uIntensity, 0.0, 0.52);
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.95), vFade * 0.28);
        gl_FragColor = vec4(col * 1.2, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide
  });
}
