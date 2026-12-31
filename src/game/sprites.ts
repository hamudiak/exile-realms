import { buildSpookyHdFlaskIcon, buildSpookyHdSkillIcon } from './hdIcons';
import { SKILLS } from './skills';
import { SUMMON_ORDER, SUMMON_SKILLS } from './summons';
import { CritterKind, EnemyArchetype, PropType, SkillDef, SummonSkillId } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function outlineCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  outline = '#14181e'
) {
  for (let y = -r - 1; y <= r + 1; y++) {
    for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.hypot(x, y);
      if (d <= r) px(ctx, cx + x, cy + y, 1, 1, fill);
      else if (d <= r + 1.05) px(ctx, cx + x, cy + y, 1, 1, outline);
    }
  }
}

function buildPineSprite(
  palette: { outline: string; deep: string; mid: string; light: string; tip?: string; trunk: string; trunkDark: string },
  w = 28,
  h = 38,
  snowy = false
): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w, h);
  const cx = Math.floor(w / 2);
  ctx.fillStyle = 'rgba(10, 14, 16, 0.34)';
  ctx.fillRect(cx - 8, h - 5, 17, 4);
  ctx.fillRect(cx - 6, h - 6, 13, 2);

  px(ctx, cx - 2, h - 9, 5, 6, palette.outline);
  px(ctx, cx - 1, h - 9, 3, 5, palette.trunk);
  px(ctx, cx + 1, h - 9, 1, 5, palette.trunkDark);

  const layers = [
    { y: h - 10, halfW: 11, lh: 8 },
    { y: h - 17, halfW: 9, lh: 8 },
    { y: h - 24, halfW: 7, lh: 7 },
    { y: h - 30, halfW: 4, lh: 6 }
  ];

  for (const l of layers) {
    for (let row = 0; row < l.lh; row++) {
      const t = row / l.lh;
      const rw = Math.max(1, Math.round(l.halfW * t));
      const ry = l.y - l.lh + row;
      px(ctx, cx - rw - 1, ry, rw * 2 + 3, 1, palette.outline);
      px(ctx, cx - rw, ry, rw * 2 + 1, 1, palette.deep);
      if (rw >= 2) {
        px(ctx, cx - rw + 1, ry, Math.max(1, rw * 2 - 2), 1, row < 3 ? palette.light : palette.mid);
        if (row >= 1 && row <= 4) {
          px(ctx, cx - rw + 1, ry, Math.max(1, Math.floor(rw * 0.85)), 1, palette.light);
        }
      } else {
        px(ctx, cx, ry, 1, 1, palette.light);
      }
      if (row === l.lh - 1) {
        for (let sx = -rw; sx <= rw; sx += 3) {
          px(ctx, cx + sx - 1, ry + 1, 2, 1, palette.outline);
          px(ctx, cx + sx, ry, 1, 1, palette.deep);
        }
      }
      if (snowy && palette.tip && row <= 1) {
        px(ctx, cx - rw, ry, Math.max(1, rw * 2), 1, palette.tip);
      }
    }
  }
  px(ctx, cx, h - 37, 1, 1, palette.outline);
  px(ctx, cx, h - 36, 1, 1, snowy && palette.tip ? palette.tip : palette.light);
  return c;
}

function buildOakSprite(
  palette: { outline: string; deep: string; mid: string; light: string; trunk: string; trunkDark: string }
): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(32, 36);
  const cx = 16;
  ctx.fillStyle = 'rgba(10, 14, 16, 0.34)';
  ctx.fillRect(cx - 10, 30, 20, 4);
  ctx.fillRect(cx - 8, 29, 16, 2);

  px(ctx, cx - 3, 21, 6, 11, palette.outline);
  px(ctx, cx - 4, 29, 8, 2, palette.outline);
  px(ctx, cx - 2, 21, 4, 10, palette.trunk);
  px(ctx, cx + 1, 21, 1, 10, palette.trunkDark);
  px(ctx, cx - 3, 29, 2, 1, palette.trunk);

  const puffs = [
    { x: cx - 7, y: 17, r: 6 },
    { x: cx + 7, y: 17, r: 6 },
    { x: cx - 6, y: 11, r: 6 },
    { x: cx + 6, y: 11, r: 6 },
    { x: cx, y: 9, r: 7 },
    { x: cx, y: 16, r: 7 }
  ];
  for (const p of puffs) outlineCircle(ctx, p.x, p.y, p.r, palette.outline, palette.outline);
  for (const p of puffs) outlineCircle(ctx, p.x, p.y, p.r - 1, palette.deep, palette.outline);
  for (const p of puffs) {
    for (let dy = -p.r + 1; dy <= p.r - 2; dy++) {
      for (let dx = -p.r + 1; dx <= p.r - 1; dx++) {
        if (Math.hypot(dx, dy) <= p.r - 1.5 && dy <= 1) {
          px(ctx, p.x + dx, p.y + dy, 1, 1, palette.mid);
        }
      }
    }
  }
  const highlights = [
    { x: cx - 3, y: 7, r: 4 },
    { x: cx + 3, y: 8, r: 3 },
    { x: cx - 7, y: 12, r: 3 },
    { x: cx + 1, y: 13, r: 2 }
  ];
  for (const h of highlights) {
    for (let dy = -h.r; dy <= h.r; dy++) {
      for (let dx = -h.r; dx <= h.r; dx++) {
        if (Math.hypot(dx, dy) <= h.r - 0.5 && dx + dy < 1) {
          px(ctx, h.x + dx, h.y + dy, 1, 1, palette.light);
        }
      }
    }
  }
  for (let i = 0; i < 18; i++) {
    const sx = cx - 9 + ((i * 7) % 19);
    const sy = 6 + ((i * 5) % 15);
    px(ctx, sx, sy, 1, 1, i % 2 === 0 ? palette.deep : palette.light);
  }
  return c;
}

function buildDeadTree(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(28, 34);
  const cx = 14;
  ctx.fillStyle = 'rgba(10,12,14,0.34)';
  ctx.fillRect(cx - 7, 29, 14, 3);
  const o = '#141518', b = '#4c4640', d = '#332e2a', l = '#6c635b';
  px(ctx, cx - 3, 14, 6, 17, o);
  px(ctx, cx - 2, 14, 4, 16, b);
  px(ctx, cx + 1, 15, 1, 15, d);
  px(ctx, cx - 2, 15, 1, 14, l);
  const segs: [number, number, number, number][] = [
    [cx - 3, 14, -7, -7], [cx - 8, 9, -4, -3], [cx - 7, 11, -3, 2],
    [cx + 2, 13, 7, -8], [cx + 6, 8, 4, -2], [cx, 12, -2, -9]
  ];
  for (const [x0, y0, dx, dy] of segs) {
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let i = 0; i <= steps; i++) px(ctx, Math.round(x0 + (dx * i) / steps) - 1, Math.round(y0 + (dy * i) / steps) - 1, 3, 3, o);
    for (let i = 0; i <= steps; i++) px(ctx, Math.round(x0 + (dx * i) / steps), Math.round(y0 + (dy * i) / steps), 1, 1, i < steps * 0.5 ? b : l);
  }
  return c;
}

function buildSpire(core: string, mid: string, tip: string, dark: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 34);
  const cx = 12;
  ctx.fillStyle = 'rgba(8,10,16,0.4)';
  ctx.fillRect(cx - 7, 29, 14, 4);
  for (let y = 4; y < 30; y++) {
    const t = y < 14 ? (y - 4) / 10 : 1 - ((y - 14) / 22) * 0.25;
    const hw = Math.max(1, Math.round(t * 6));
    px(ctx, cx - hw - 1, y, hw * 2 + 3, 1, '#12101a');
    px(ctx, cx - hw, y, hw * 2 + 1, 1, dark);
    px(ctx, cx - hw + 1, y, Math.max(1, hw), 1, mid);
    if (y > 8 && y < 26) px(ctx, cx - 1, y, 2, 1, core);
  }
  px(ctx, cx - 1, 5, 2, 4, tip);
  for (let y = 18; y < 29; y++) {
    const hw = y < 22 ? 2 : 3;
    px(ctx, cx + 4, y, hw + 2, 1, '#12101a');
    px(ctx, cx + 5, y, hw, 1, y < 23 ? core : mid);
  }
  return c;
}

function buildLanternPost(flameColor = '#ffae38', hotColor = '#fff0a6', postColor = '#5e3d28'): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 28);
  const cx = 8;
  ctx.fillStyle = 'rgba(10,10,12,0.38)';
  ctx.fillRect(cx - 4, 24, 8, 3);
  px(ctx, cx - 2, 4, 4, 22, '#141518');
  px(ctx, cx - 1, 5, 2, 20, postColor);
  px(ctx, cx - 1, 4, 7, 3, '#141518');
  px(ctx, cx, 5, 5, 1, postColor);
  px(ctx, cx + 3, 7, 1, 2, '#141518');
  px(ctx, cx + 1, 9, 5, 6, '#141518');
  px(ctx, cx + 2, 10, 3, 4, flameColor);
  px(ctx, cx + 3, 11, 1, 2, hotColor);
  return c;
}

function buildBrazier(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 22);
  const cx = 8;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(cx - 5, 18, 10, 3);
  px(ctx, cx - 3, 12, 6, 8, '#121216');
  px(ctx, cx - 2, 13, 4, 6, '#3e424d');
  px(ctx, cx - 5, 9, 10, 4, '#121216');
  px(ctx, cx - 4, 10, 8, 2, '#515663');
  px(ctx, cx - 3, 6, 6, 4, '#d93818');
  px(ctx, cx - 2, 4, 4, 5, '#ff8e2b');
  px(ctx, cx - 1, 5, 2, 3, '#fff099');
  return c;
}

function buildSmallProp(kind: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(18, 16);
  switch (kind) {
    case 'rock':
      px(ctx, 3, 7, 12, 7, '#161a1f');
      px(ctx, 5, 5, 8, 9, '#161a1f');
      px(ctx, 4, 8, 10, 5, '#59636e');
      px(ctx, 6, 6, 6, 5, '#7c8794');
      px(ctx, 6, 6, 4, 2, '#a3aeb8');
      break;
    case 'bush':
      outlineCircle(ctx, 6, 10, 4, '#2f522f', '#141a14');
      outlineCircle(ctx, 12, 10, 4, '#2c4c2d', '#141a14');
      outlineCircle(ctx, 9, 7, 4, '#416e3a', '#141a14');
      px(ctx, 7, 5, 3, 2, '#62944c');
      px(ctx, 12, 8, 2, 2, '#e85d75');
      break;
    case 'flowers':
      px(ctx, 3, 8, 2, 2, '#fff5cc');
      px(ctx, 4, 9, 1, 1, '#ffd94a');
      px(ctx, 9, 5, 3, 2, '#ffffff');
      px(ctx, 10, 6, 1, 1, '#ffcf38');
      px(ctx, 13, 10, 2, 2, '#fff5cc');
      px(ctx, 7, 12, 2, 2, '#ffe36e');
      px(ctx, 5, 11, 1, 2, '#406b34');
      px(ctx, 10, 8, 1, 2, '#406b34');
      break;
    case 'stump':
      px(ctx, 5, 8, 8, 6, '#141518');
      px(ctx, 6, 9, 6, 4, '#6b472d');
      px(ctx, 6, 8, 6, 3, '#b88b5a');
      px(ctx, 8, 9, 2, 1, '#8c6239');
      break;
    case 'fallen_log':
      px(ctx, 1, 7, 16, 6, '#141518');
      px(ctx, 2, 8, 14, 4, '#66432b');
      px(ctx, 2, 8, 14, 2, '#8a5d3b');
      px(ctx, 14, 8, 2, 4, '#b88c5c');
      px(ctx, 6, 7, 3, 2, '#4c7538');
      break;
    case 'gravestone':
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(4, 12, 10, 3);
      px(ctx, 4, 4, 10, 10, '#141518');
      px(ctx, 5, 3, 8, 10, '#141518');
      px(ctx, 5, 4, 8, 9, '#6e757a');
      px(ctx, 6, 4, 5, 3, '#98a1a6');
      px(ctx, 8, 6, 2, 5, '#484e52');
      px(ctx, 7, 7, 4, 1, '#484e52');
      break;
    case 'bone_pile':
      px(ctx, 3, 9, 12, 4, '#1b181c');
      px(ctx, 4, 10, 10, 2, '#cfc6b6');
      px(ctx, 7, 6, 5, 4, '#1b181c');
      px(ctx, 8, 7, 3, 3, '#e3dbc9');
      px(ctx, 9, 8, 1, 1, '#262026');
      break;
    case 'cattail':
      px(ctx, 5, 4, 1, 10, '#3a6632');
      px(ctx, 9, 2, 1, 12, '#3a6632');
      px(ctx, 8, 3, 3, 4, '#59361f');
      px(ctx, 12, 5, 1, 9, '#4c7a3d');
      break;
  }
  return c;
}

function buildChest(open = false): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(20, 18);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(2, 13, 16, 4);
  px(ctx, 2, 5, 16, 11, '#141418');
  px(ctx, 3, 6, 14, 9, open ? '#332014' : '#7a4b21');
  px(ctx, 3, 6, 14, 2, open ? '#5c3c1e' : '#c99738');
  px(ctx, 3, 11, 14, 2, '#b8862f');
  px(ctx, 8, 9, 4, 4, '#f5d26a');
  px(ctx, 9, 10, 2, 2, '#5c3a12');
  if (open) {
    px(ctx, 4, 2, 12, 4, '#141418');
    px(ctx, 5, 3, 10, 2, '#9e6828');
    px(ctx, 6, 7, 8, 3, '#ffd966');
  }
  return c;
}

function buildShrine(color: string, glow: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 30);
  const cx = 12;
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(cx - 8, 25, 16, 4);
  px(ctx, cx - 7, 21, 14, 6, '#14151a');
  px(ctx, cx - 6, 22, 12, 4, '#5e6570');
  px(ctx, cx - 4, 9, 8, 13, '#14151a');
  px(ctx, cx - 3, 10, 6, 12, '#7d8591');
  px(ctx, cx - 2, 12, 4, 7, color);
  px(ctx, cx - 1, 13, 2, 4, glow);
  px(ctx, cx - 3, 2, 6, 6, '#14151a');
  px(ctx, cx - 2, 3, 4, 4, color);
  px(ctx, cx - 1, 3, 2, 2, glow);
  return c;
}

function buildPortal(voidStyle = false): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(34, 38);
  const cx = 17;
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(cx - 13, 32, 26, 5);
  px(ctx, cx - 12, 28, 24, 6, '#121318');
  px(ctx, cx - 11, 29, 22, 4, voidStyle ? '#3e235c' : '#585e6b');
  for (let a = 0; a < 360; a += 4) {
    const rad = (a * Math.PI) / 180;
    const x = Math.round(cx + Math.cos(rad) * 11);
    const y = Math.round(17 + Math.sin(rad) * 13);
    px(ctx, x - 2, y - 2, 4, 4, '#121318');
    px(ctx, x - 1, y - 1, 2, 2, voidStyle ? '#8f47d6' : '#6c7382');
  }
  for (let y = -11; y <= 11; y++) {
    for (let x = -9; x <= 9; x++) {
      const d = Math.hypot(x / 9, y / 11);
      if (d <= 0.92) {
        const col = voidStyle
          ? d < 0.32 ? '#ffe8ff' : d < 0.62 ? '#d957ff' : '#4f1282'
          : d < 0.35 ? '#e6fbff' : d < 0.65 ? '#5fd4ff' : '#3a62cc';
        px(ctx, cx + x, 17 + y, 1, 1, col);
      }
    }
  }
  return c;
}

// 4-frame expressive directional hero with fluttering crimson cloak & crisp outline
function buildHeroFrame(facing: number, step: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(22, 26);
  const cx = 11;
  const bob = step === 1 || step === 3 ? -1 : 0;
  const legStride = step === 1 ? 2 : step === 3 ? -2 : 0;

  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(cx - 6, 22, 12, 3);

  // Flowing cloak with dynamic billow
  const cloakBack = facing === 1 ? 3 : facing === 2 ? -3 : 0;
  const sway = step === 1 ? -1 : step === 3 ? 1 : 0;
  px(ctx, cx - 5 + cloakBack + sway, 10 + bob, 10, 10, '#121216');
  px(ctx, cx - 4 + cloakBack + sway, 11 + bob, 8, 8, '#a61c2c');
  px(ctx, cx - 3 + cloakBack + sway, 11 + bob, 5, 6, '#d93848');
  px(ctx, cx - 5 + cloakBack + sway * 2, 18 + bob, 3, 2, '#7d1422');

  // Boots striding
  px(ctx, cx - 3 + (facing === 1 || facing === 2 ? legStride : 0), 18 + (facing === 0 || facing === 3 ? legStride : 0), 3, 5, '#121216');
  px(ctx, cx + 1 - (facing === 1 || facing === 2 ? legStride : 0), 18 - (facing === 0 || facing === 3 ? legStride : 0), 3, 5, '#121216');
  px(ctx, cx - 2 + (facing === 1 || facing === 2 ? legStride : 0), 19 + (facing === 0 || facing === 3 ? legStride : 0), 1, 3, '#6e4f37');
  px(ctx, cx + 2 - (facing === 1 || facing === 2 ? legStride : 0), 19 - (facing === 0 || facing === 3 ? legStride : 0), 1, 3, '#6e4f37');

  // Armor tunic + gold trim
  px(ctx, cx - 4, 11 + bob, 8, 8, '#121216');
  px(ctx, cx - 3, 12 + bob, 6, 6, '#363f52');
  px(ctx, cx - 3, 15 + bob, 6, 1, '#c9a452');
  // Crimson scarf
  px(ctx, cx - 3, 11 + bob, 6, 2, '#d93848');
  px(ctx, cx - 2, 11 + bob, 3, 1, '#ff737d');

  // Head
  px(ctx, cx - 4, 3 + bob, 8, 8, '#121216');
  px(ctx, cx - 3, 4 + bob, 6, 6, facing === 3 ? '#593c28' : '#ecc3a3');
  // Hair / Ranger Hood
  px(ctx, cx - 4, 2 + bob, 8, 3, '#121216');
  px(ctx, cx - 3, 3 + bob, 6, 3, '#61412b');
  px(ctx, cx - 3, 3 + bob, 3, 2, '#875c3c');
  if (facing !== 3) {
    const ex = facing === 1 ? cx - 2 : facing === 2 ? cx + 1 : cx - 1;
    px(ctx, ex, 7 + bob, 1, 2, '#161920');
    if (facing === 0) px(ctx, cx + 1, 7 + bob, 1, 2, '#161920');
  }

  // Recurve bow held cleanly at side
  const bx = facing === 1 ? cx - 7 : cx + 5;
  px(ctx, bx, 9 + bob, 2, 10, '#121216');
  px(ctx, bx, 10 + bob, 1, 8, '#d4a157');
  px(ctx, bx + (facing === 1 ? 1 : 0), 11 + bob, 1, 6, '#70f0ff'); // subtle futuristic energy string glint
  return c;
}

function buildEnemySprite(arch: EnemyArchetype, frame: number): HTMLCanvasElement {
  const isBoss = arch.startsWith('boss_');
  const w = isBoss ? 42 : arch === 'treant' || arch === 'magma_golem' ? 26 : 20;
  const h = isBoss ? 46 : arch === 'treant' || arch === 'magma_golem' ? 28 : 22;
  const [c, ctx] = makeCanvas(w, h);
  const cx = Math.floor(w / 2);
  const bob = frame === 1 ? -1 : 0;

  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(cx - Math.floor(w * 0.34), h - 4, Math.floor(w * 0.68), 3);

  if (arch === 'slime_green' || arch === 'slime_ice' || arch === 'slime_void') {
    const cols =
      arch === 'slime_green'
        ? { d: '#287a38', m: '#44b856', hi: '#a3ff9e' }
        : arch === 'slime_ice'
        ? { d: '#2c6d99', m: '#57b5ed', hi: '#ccf2ff' }
        : { d: '#4f2078', m: '#8c42d6', hi: '#e3b3ff' };
    const sq = frame === 1 ? 1 : 0;
    const ry = 12 - sq;
    px(ctx, cx - 6 - sq, ry, 12 + sq * 2, 7 + sq, '#12151a');
    px(ctx, cx - 5, ry - 2, 10, 4, '#12151a');
    px(ctx, cx - 5 - sq, ry + 1, 10 + sq * 2, 5 + sq, cols.d);
    px(ctx, cx - 4, ry - 1, 8, 6, cols.m);
    px(ctx, cx - 3, ry, 3, 2, cols.hi);
    px(ctx, cx - 2, ry + 3, 1, 1, '#12151a');
    px(ctx, cx + 2, ry + 3, 1, 1, '#12151a');
    return c;
  }

  if (arch === 'boar' || arch === 'wolf' || arch === 'wolf_frost' || arch === 'ash_hound' || arch === 'void_stalker') {
    const coat =
      arch === 'boar'
        ? { m: '#6e4933', d: '#4a3021', hi: '#9c6c4d', eye: '#ffdf78' }
        : arch === 'wolf'
        ? { m: '#4c575c', d: '#31393d', hi: '#78868c', eye: '#ff9c42' }
        : arch === 'wolf_frost'
        ? { m: '#a8cbe0', d: '#6c91ab', hi: '#e3f4ff', eye: '#59f2ff' }
        : arch === 'ash_hound'
        ? { m: '#4d3a36', d: '#2e211f', hi: '#e86a2a', eye: '#ffda47' }
        : { m: '#38224f', d: '#211330', hi: '#9e5eff', eye: '#ff70e2' };
    px(ctx, cx - 7, 10 + bob, 14, 7, '#121318');
    px(ctx, cx - 6, 11 + bob, 12, 5, coat.m);
    px(ctx, cx - 6, 11 + bob, 10, 2, coat.hi);
    px(ctx, cx + 3, 8 + bob, 6, 6, '#121318');
    px(ctx, cx + 4, 9 + bob, 4, 4, coat.m);
    px(ctx, cx + 6, 10 + bob, 1, 1, coat.eye);
    px(ctx, cx + 7, 10 + bob, 1, 1, '#ffffff');
    const leg = frame === 1 ? 1 : 0;
    px(ctx, cx - 5, 16 + leg, 2, 3, coat.d);
    px(ctx, cx + 3, 16 - leg, 2, 3, coat.d);
    px(ctx, cx - 6, 12 + bob, 10, 1, '#090b0f'); // 3D under-jaw depth shadow
    return c;
  }

  if (isBoss) {
    const col =
      arch === 'boss_brambleheart'
        ? { o: '#101410', d: '#2f4528', m: '#4f7339', hi: '#a3d962', core: '#ffda59' }
        : arch === 'boss_ignis'
        ? { o: '#170d0c', d: '#4f2018', m: '#b5381c', hi: '#ff9633', core: '#fff199' }
        : arch === 'boss_azathul'
        ? { o: '#0c0618', d: '#36115c', m: '#8524c9', hi: '#f07dff', core: '#ff4d88' }
        : { o: '#0e0a1a', d: '#2b1b47', m: '#5d3499', hi: '#c98aff', core: '#6ff7ff' };
    px(ctx, cx - 12, 10 + bob, 24, 24, col.o);
    px(ctx, cx - 10, 12 + bob, 20, 20, col.d);
    px(ctx, cx - 8, 13 + bob, 16, 16, col.m);
    px(ctx, cx - 6, 14 + bob, 12, 6, col.hi);
    // Crown / Horns
    px(ctx, cx - 12, 4 + bob, 5, 8, col.o);
    px(ctx, cx + 7, 4 + bob, 5, 8, col.o);
    px(ctx, cx - 11, 5 + bob, 3, 6, col.hi);
    px(ctx, cx + 8, 5 + bob, 3, 6, col.hi);
    if (arch === 'boss_azathul') {
      px(ctx, cx - 3, 2 + bob, 6, 8, col.o);
      px(ctx, cx - 2, 3 + bob, 4, 6, col.core);
    }
    px(ctx, cx - 3, 21 + bob, 6, 6, col.o);
    px(ctx, cx - 2, 22 + bob, 4, 4, col.core);
    px(ctx, cx - 5, 16 + bob, 3, 2, col.core);
    px(ctx, cx + 2, 16 + bob, 3, 2, col.core);
    px(ctx, cx - 17, 14 - bob, 6, 16, col.o);
    px(ctx, cx + 11, 14 + bob, 6, 16, col.o);
    px(ctx, cx - 16, 15 - bob, 4, 14, col.m);
    px(ctx, cx + 12, 15 + bob, 4, 14, col.m);
    px(ctx, cx - 9, 34, 6, 8, col.o);
    px(ctx, cx + 3, 34, 6, 8, col.o);
    px(ctx, cx - 8, 35, 4, 6, col.d);
    px(ctx, cx + 4, 35, 4, 6, col.d);
    return c;
  }

  if (arch === 'treant' || arch === 'magma_golem') {
    const col =
      arch === 'treant'
        ? { m: '#5c4028', d: '#3b2819', hi: '#5a8f3d', eye: '#ffde59' }
        : { m: '#4a4042', d: '#292224', hi: '#ff7029', eye: '#fff08a' };
    px(ctx, cx - 8, 6 + bob, 16, 16, '#121216');
    px(ctx, cx - 7, 7 + bob, 14, 14, col.m);
    px(ctx, cx - 7, 7 + bob, 14, 5, col.hi);
    px(ctx, cx - 4, 13 + bob, 2, 2, col.eye);
    px(ctx, cx + 2, 13 + bob, 2, 2, col.eye);
    px(ctx, cx - 6, 22, 4, 4, col.d);
    px(ctx, cx + 2, 22, 4, 4, col.d);
    return c;
  }

  const pal: Record<string, { body: string; head: string; accent: string }> = {
    bandit_archer: { body: '#594230', head: '#d9ad8b', accent: '#9e2e2e' },
    river_lurker: { body: '#2f6e68', head: '#48a192', accent: '#8ef5d4' },
    skeleton: { body: '#525252', head: '#dfd8c8', accent: '#a89f8c' },
    bone_acolyte: { body: '#363b4d', head: '#e3dbc8', accent: '#5ef2e6' },
    cinder_imp: { body: '#9c2d1f', head: '#d94c24', accent: '#ffd257' },
    pyromancer: { body: '#3d1c22', head: '#e0b08a', accent: '#ff7829' },
    ashen_wraith: { body: '#4a3d54', head: '#8e7fa3', accent: '#d182ff' },
    frost_revenant: { body: '#3c5e82', head: '#b8e0ff', accent: '#69f0ff' },
    arcane_sentinel: { body: '#2f5c85', head: '#62d9f0', accent: '#e3fbff' },
    chaos_weaver: { body: '#2d1c45', head: '#7a49b8', accent: '#ff8ae2' }
  };
  const p = pal[arch] ?? { body: '#555', head: '#aaa', accent: '#fff' };
  px(ctx, cx - 4, 10 + bob, 8, 8, '#121318');
  px(ctx, cx - 3, 11 + bob, 6, 6, p.body);
  px(ctx, cx - 2, 12 + bob, 4, 2, p.accent);
  px(ctx, cx - 4, 3 + bob, 8, 7, '#121318');
  px(ctx, cx - 3, 4 + bob, 6, 5, p.head);
  px(ctx, cx - 2, 6 + bob, 1, 1, '#121318');
  px(ctx, cx + 1, 6 + bob, 1, 1, '#121318');
  const leg = frame === 1 ? 1 : 0;
  px(ctx, cx - 3, 17 + leg, 2, 3, '#121318');
  px(ctx, cx + 1, 17 - leg, 2, 3, '#121318');
  return c;
}

function buildSummonSprite(id: SummonSkillId, frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(22, 24);
  const cx = 11;
  const bob = frame === 1 ? -1 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(cx - 5, 20, 10, 3);

  switch (id) {
    case 'necrosouls': // Crimson Vampire
      px(ctx, cx - 6, 9 + bob, 12, 10, '#12080d');
      px(ctx, cx - 5, 10 + bob, 10, 8, '#7a1228');
      px(ctx, cx - 3, 11 + bob, 6, 6, '#21141e');
      px(ctx, cx - 1, 11 + bob, 2, 2, '#e63956');
      px(ctx, cx - 4, 3 + bob, 8, 7, '#12080d');
      px(ctx, cx - 3, 4 + bob, 6, 5, '#e8dce0');
      px(ctx, cx - 2, 6 + bob, 1, 1, '#ff2e55');
      px(ctx, cx + 1, 6 + bob, 1, 1, '#ff2e55');
      px(ctx, cx - 4, 2 + bob, 8, 2, '#1f1018');
      break;
    case 'solar_seraphim': // Golden Angel with wings
      px(ctx, cx - 9, 6 + bob, 5, 8, '#fff2b8');
      px(ctx, cx + 4, 6 + bob, 5, 8, '#fff2b8');
      px(ctx, cx - 4, 9 + bob, 8, 9, '#b8861e');
      px(ctx, cx - 3, 10 + bob, 6, 7, '#f5d26a');
      px(ctx, cx - 3, 3 + bob, 6, 6, '#ffe6cc');
      px(ctx, cx - 4, 1 + bob, 8, 1, '#fff399'); // halo
      break;
    case 'ironforge_automata': // Brass & Cyan Construct
      px(ctx, cx - 6, 6 + bob, 12, 13, '#171a20');
      px(ctx, cx - 5, 7 + bob, 10, 11, '#a67d3c');
      px(ctx, cx - 4, 8 + bob, 8, 4, '#d9b25f');
      px(ctx, cx - 2, 12 + bob, 4, 4, '#5ec9e6'); // glowing core
      px(ctx, cx - 3, 9 + bob, 2, 1, '#99f7ff');
      px(ctx, cx + 1, 9 + bob, 2, 1, '#99f7ff');
      break;
    case 'sylvan_dryads': // Emerald Fae Spirit
      px(ctx, cx - 4, 10 + bob, 8, 8, '#14291c');
      px(ctx, cx - 3, 11 + bob, 6, 6, '#39b86b');
      px(ctx, cx - 3, 4 + bob, 6, 6, '#d9f5d6');
      px(ctx, cx - 5, 2 + bob, 3, 3, '#4de083');
      px(ctx, cx + 2, 2 + bob, 3, 3, '#4de083');
      break;
    case 'frostbound_valkyries': // Glacial Ice Maiden
      px(ctx, cx - 4, 9 + bob, 8, 10, '#132436');
      px(ctx, cx - 3, 10 + bob, 6, 8, '#4f9fd6');
      px(ctx, cx - 3, 3 + bob, 6, 6, '#e3f5ff');
      px(ctx, cx + 5, 3 + bob, 2, 15, '#99ebff'); // ice spear
      break;
    case 'pyre_drakelings': // Hovering Flame Drake
      px(ctx, cx - 8, 6 - bob, 16, 6, '#b83214');
      px(ctx, cx - 6, 7 - bob, 12, 4, '#ff7338');
      px(ctx, cx - 3, 9 - bob, 6, 6, '#ffae42');
      px(ctx, cx - 2, 5 - bob, 4, 4, '#e04819');
      px(ctx, cx + 1, 6 - bob, 1, 1, '#fff099');
      break;
    case 'void_stalkers': // Cosmic Violet Assassin
      px(ctx, cx - 5, 8 + bob, 10, 11, '#12081c');
      px(ctx, cx - 4, 9 + bob, 8, 9, '#5e2499');
      px(ctx, cx - 3, 3 + bob, 6, 6, '#2e104d');
      px(ctx, cx - 2, 5 + bob, 1, 1, '#f09cff');
      px(ctx, cx + 1, 5 + bob, 1, 1, '#f09cff');
      px(ctx, cx + 5, 11 + bob, 3, 2, '#d978ff'); // blade
      break;
    case 'storm_djinn': // Electric Storm Spirit
      px(ctx, cx - 4, 10 - bob, 8, 8, '#1a75a6');
      px(ctx, cx - 3, 11 - bob, 6, 5, '#4de8ff');
      px(ctx, cx - 2, 16 - bob, 4, 3, '#c2f7ff');
      px(ctx, cx - 3, 3 - bob, 6, 6, '#99f0ff');
      px(ctx, cx - 1, 5 - bob, 2, 1, '#ffffff');
      break;
    case 'blood_knights': // Dark Scarlet Paladin
      px(ctx, cx - 6, 8 + bob, 12, 11, '#1a060a');
      px(ctx, cx - 5, 9 + bob, 10, 9, '#991b1b');
      px(ctx, cx - 3, 10 + bob, 6, 6, '#dc2626');
      px(ctx, cx - 4, 3 + bob, 8, 6, '#3f0d12');
      px(ctx, cx - 2, 5 + bob, 4, 2, '#fca5a5');
      px(ctx, cx + 6, 4 + bob, 2, 13, '#e2e8f0');
      break;
    case 'shadow_reapers': // Obsidian Scythe Wraith
      px(ctx, cx - 5, 8 + bob, 10, 11, '#11061c');
      px(ctx, cx - 4, 9 + bob, 8, 9, '#581c87');
      px(ctx, cx - 3, 3 + bob, 6, 6, '#1e1030');
      px(ctx, cx - 2, 5 + bob, 1, 1, '#e9d5ff');
      px(ctx, cx + 1, 5 + bob, 1, 1, '#e9d5ff');
      px(ctx, cx + 5, 2 + bob, 2, 15, '#94a3b8');
      px(ctx, cx + 2, 2 + bob, 5, 2, '#f3e8ff');
      break;
    case 'crystal_golems': // Diamond Construct
      px(ctx, cx - 7, 5 + bob, 14, 15, '#0c2733');
      px(ctx, cx - 6, 6 + bob, 12, 13, '#0891b2');
      px(ctx, cx - 4, 7 + bob, 8, 7, '#22d3ee');
      px(ctx, cx - 2, 9 + bob, 4, 3, '#ecfeff');
      px(ctx, cx - 3, 2 + bob, 6, 4, '#67e8f9');
      break;
    case 'plague_alchemists': // Acid Hooded Chemist
      px(ctx, cx - 5, 9 + bob, 10, 10, '#14210c');
      px(ctx, cx - 4, 10 + bob, 8, 8, '#3f6212');
      px(ctx, cx - 3, 3 + bob, 6, 7, '#65a30d');
      px(ctx, cx - 2, 5 + bob, 4, 2, '#ecfccb');
      px(ctx, cx + 4, 11 + bob, 4, 4, '#84cc16');
      break;
    case 'bone_archers': // Ivory Skeletal Marksman
      px(ctx, cx - 4, 9 + bob, 8, 9, '#1f2937');
      px(ctx, cx - 3, 10 + bob, 6, 7, '#cbd5e1');
      px(ctx, cx - 3, 3 + bob, 6, 6, '#e2e8f0');
      px(ctx, cx - 2, 5 + bob, 1, 1, '#5eead4');
      px(ctx, cx + 1, 5 + bob, 1, 1, '#5eead4');
      px(ctx, cx + 5, 6 + bob, 2, 10, '#5eead4');
      break;
    case 'astral_phoenix': // Starfire Beast
      px(ctx, cx - 9, 6 - bob, 18, 5, '#e11d48');
      px(ctx, cx - 7, 7 - bob, 14, 4, '#fb7185');
      px(ctx, cx - 4, 9 - bob, 8, 6, '#f59e0b');
      px(ctx, cx - 2, 4 - bob, 4, 5, '#fde047');
      px(ctx, cx - 1, 14 - bob, 2, 4, '#f43f5e');
      break;
    case 'runic_sentinels': // Floating Sapphire Turret
      px(ctx, cx - 4, 4 - bob, 8, 12, '#172554');
      px(ctx, cx - 3, 5 - bob, 6, 10, '#2563eb');
      px(ctx, cx - 2, 7 - bob, 4, 4, '#fde68a');
      px(ctx, cx - 6, 9 - bob, 2, 3, '#60a5fa');
      px(ctx, cx + 4, 9 - bob, 2, 3, '#60a5fa');
      break;
    case 'abyss_hounds': // Shadow Void Hound
      px(ctx, cx - 6, 10 + bob, 12, 6, '#1e1b4b');
      px(ctx, cx - 5, 11 + bob, 10, 4, '#4338ca');
      px(ctx, cx + 3, 8 + bob, 5, 5, '#6366f1');
      px(ctx, cx + 6, 10 + bob, 1, 1, '#c7d2fe');
      px(ctx, cx - 4, 15 + bob, 2, 3, '#312e81');
      px(ctx, cx + 2, 15 - bob, 2, 3, '#312e81');
      break;
    case 'verdant_treants': // Moss & Amber Tree Guardian
      px(ctx, cx - 7, 5 + bob, 14, 15, '#142614');
      px(ctx, cx - 6, 6 + bob, 12, 6, '#16a34a');
      px(ctx, cx - 5, 12 + bob, 10, 7, '#713f12');
      px(ctx, cx - 3, 14 + bob, 2, 2, '#fde68a');
      px(ctx, cx + 1, 14 + bob, 2, 2, '#fde68a');
      break;
    case 'thunder_titans': // Towering Storm Giant
      px(ctx, cx - 7, 4 + bob, 14, 16, '#0c1f33');
      px(ctx, cx - 6, 5 + bob, 12, 14, '#0284c7');
      px(ctx, cx - 4, 7 + bob, 8, 6, '#38bdf8');
      px(ctx, cx - 2, 8 + bob, 4, 3, '#f8fafc');
      px(ctx, cx + 6, 3 + bob, 2, 15, '#e0f2fe');
      break;
  }
  return c;
}

function buildCritter(kind: CritterKind, frame: number): HTMLCanvasElement {
  if (kind === 'cow') {
    const [c, ctx] = makeCanvas(20, 15);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(3, 12, 14, 2);
    px(ctx, 2, 4, 13, 8, '#141518');
    px(ctx, 3, 5, 11, 6, '#f0ede4');
    px(ctx, 5, 6, 3, 2, '#3d332f');
    px(ctx, 10, 7, 2, 2, '#3d332f');
    px(ctx, 13, 3, 5, 5, '#141518');
    px(ctx, 14, 4, 3, 3, '#f0ede4');
    px(ctx, 15, 6, 2, 1, '#e396a6');
    const o = frame === 1 ? 1 : 0;
    px(ctx, 4, 11 + o, 2, 2, '#141518');
    px(ctx, 11, 11 - o, 2, 2, '#141518');
    return c;
  }
  if (kind === 'raven') {
    const [c, ctx] = makeCanvas(12, 12);
    const b = frame === 1 ? -1 : 0;
    px(ctx, 3, 5 + b, 6, 4, '#121318');
    px(ctx, 4, 6 + b, 4, 2, '#2d3345');
    px(ctx, 8, 6 + b, 2, 1, '#b8b4a6');
    return c;
  }
  if (kind === 'cat') {
    const [c, ctx] = makeCanvas(14, 12);
    const b = frame === 1 ? -1 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(3, 9, 8, 2);
    px(ctx, 3, 5 + b, 7, 4, '#141518');
    px(ctx, 4, 6 + b, 5, 2, '#d98a3a');
    px(ctx, 8, 3 + b, 4, 4, '#141518');
    px(ctx, 9, 4 + b, 2, 2, '#e8a252');
    px(ctx, 8, 2 + b, 1, 1, '#d98a3a');
    px(ctx, 11, 2 + b, 1, 1, '#d98a3a');
    px(ctx, 10, 4 + b, 1, 1, '#4ade80');
    px(ctx, 1, 4 + b, 2, 1, '#c4742a');
    px(ctx, 1, 3 + b, 1, 1, '#c4742a');
    const o = frame === 1 ? 1 : 0;
    px(ctx, 4, 9 + o, 1, 2, '#141518');
    px(ctx, 8, 9 - o, 1, 2, '#141518');
    return c;
  }
  if (kind === 'rabbit') {
    const [c, ctx] = makeCanvas(12, 12);
    const b = frame === 1 ? -1 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(3, 9, 6, 2);
    px(ctx, 3, 5 + b, 6, 4, '#18181c');
    px(ctx, 4, 6 + b, 4, 3, '#ebe6df');
    px(ctx, 7, 3 + b, 2, 3, '#18181c');
    px(ctx, 7, 3 + b, 1, 2, '#f0c4cc');
    px(ctx, 2, 6 + b, 1, 2, '#ffffff');
    return c;
  }
  const [c, ctx] = makeCanvas(10, 10);
  const b = frame === 1 ? -1 : 0;
  px(ctx, 2, 4 + b, 6, 4, '#141518');
  px(ctx, 3, 5 + b, 4, 2, '#f7f4eb');
  px(ctx, 4, 3 + b, 2, 1, '#e03636');
  px(ctx, 7, 5 + b, 1, 1, '#f2aa30');
  px(ctx, 4, 8, 1, 1, '#c98a2e');
  px(ctx, 6, 8, 1, 1, '#c98a2e');
  return c;
}

function buildIcon(key: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 16);
  const o = '#111216';
  switch (key) {
    case 'slot_weapon':
      for (let i = 2; i <= 13; i++) {
        const bx = Math.round(5 + Math.sin(((i - 2) / 11) * Math.PI) * 5);
        px(ctx, bx - 1, i - 1, 3, 3, o);
      }
      for (let i = 2; i <= 13; i++) {
        const bx = Math.round(5 + Math.sin(((i - 2) / 11) * Math.PI) * 5);
        px(ctx, bx, i, 1, 1, '#d9a45c');
      }
      px(ctx, 5, 3, 1, 10, '#78ecff');
      px(ctx, 3, 7, 10, 1, '#e6eef7');
      px(ctx, 12, 6, 2, 3, '#ffd966');
      break;
    case 'slot_armor':
      px(ctx, 3, 3, 10, 10, o);
      px(ctx, 4, 4, 8, 8, '#5a6e85');
      px(ctx, 5, 5, 6, 2, '#8cb1d9');
      px(ctx, 6, 3, 4, 2, '#111216');
      px(ctx, 7, 7, 2, 5, '#d2ae66');
      break;
    case 'slot_helm':
      px(ctx, 3, 4, 10, 9, o);
      px(ctx, 4, 5, 8, 6, '#8793a3');
      px(ctx, 5, 5, 5, 2, '#b8c4d4');
      px(ctx, 5, 9, 6, 2, '#111216');
      break;
    case 'slot_boots':
      px(ctx, 3, 4, 4, 8, o);
      px(ctx, 3, 9, 10, 4, o);
      px(ctx, 4, 5, 2, 6, '#7a5436');
      px(ctx, 4, 10, 8, 2, '#a37148');
      break;
    case 'slot_ring':
      outlineCircle(ctx, 8, 9, 5, '#d4af5c', o);
      ctx.clearRect(7, 8, 2, 2);
      px(ctx, 7, 3, 2, 2, '#6ec6ff');
      break;
    case 'slot_amulet':
      px(ctx, 5, 2, 1, 5, '#c9a653');
      px(ctx, 10, 2, 1, 5, '#c9a653');
      px(ctx, 5, 6, 6, 7, o);
      px(ctx, 6, 7, 4, 5, '#c94c4c');
      px(ctx, 7, 8, 2, 2, '#ff9e9e');
      break;
    case 'orb_transmute':
      outlineCircle(ctx, 8, 8, 5, '#4682d6', o);
      px(ctx, 6, 5, 3, 3, '#99ccff');
      break;
    case 'orb_alchemy':
      outlineCircle(ctx, 8, 8, 5, '#d9a432', o);
      px(ctx, 6, 5, 3, 3, '#fff099');
      break;
    case 'orb_chaos':
      outlineCircle(ctx, 8, 8, 5, '#8c7653', o);
      px(ctx, 6, 5, 4, 2, '#e3d5b8');
      px(ctx, 6, 8, 1, 2, '#241a0d');
      px(ctx, 9, 8, 1, 2, '#241a0d');
      break;
    case 'orb_void_shard':
      px(ctx, 7, 2, 2, 2, o);
      px(ctx, 5, 4, 6, 8, o);
      px(ctx, 7, 12, 2, 2, o);
      px(ctx, 7, 3, 2, 10, '#d946ef');
      px(ctx, 6, 5, 4, 6, '#9333ea');
      px(ctx, 7, 4, 1, 5, '#f5d0fe');
      px(ctx, 8, 8, 1, 3, '#e879f9');
      break;
    case 'orb_crypton':
      // Volcanic fiery Crypton crystal!
      px(ctx, 6, 1, 4, 2, '#2a0805');
      px(ctx, 4, 3, 8, 10, '#2a0805');
      px(ctx, 6, 13, 4, 2, '#2a0805');
      px(ctx, 5, 4, 6, 8, '#dc2626');
      px(ctx, 6, 2, 4, 12, '#ea580c');
      px(ctx, 7, 3, 2, 9, '#facc15');
      px(ctx, 7, 4, 1, 4, '#fffbeb');
      px(ctx, 5, 6, 1, 3, '#ff9800');
      px(ctx, 10, 8, 1, 3, '#ff9800');
      break;
    case 'slot_mount':
      outlineCircle(ctx, 8, 8, 6, '#3b1d2a', o);
      px(ctx, 3, 5, 4, 3, '#ff6d00');
      px(ctx, 9, 5, 4, 3, '#ff6d00');
      px(ctx, 6, 6, 4, 5, '#facc15');
      px(ctx, 7, 7, 2, 3, '#fffbeb');
      break;
    case 'mount_abyssal_drake':
      px(ctx, 2, 4, 12, 8, '#1a0c12');
      px(ctx, 2, 3, 5, 5, '#b91c1c');
      px(ctx, 9, 3, 5, 5, '#b91c1c');
      px(ctx, 5, 5, 6, 6, '#2d1c24');
      px(ctx, 6, 6, 4, 4, '#ff521b');
      px(ctx, 7, 7, 2, 2, '#fef08a');
      break;
    case 'mount_inferno_dragon':
      px(ctx, 2, 4, 12, 8, '#451a03');
      px(ctx, 2, 3, 5, 5, '#f59e0b');
      px(ctx, 9, 3, 5, 5, '#f59e0b');
      px(ctx, 5, 5, 6, 6, '#ea580c');
      px(ctx, 6, 6, 4, 4, '#fde047');
      px(ctx, 7, 7, 2, 2, '#fffbeb');
      break;
    case 'mount_nemesis_dragon':
      px(ctx, 2, 4, 12, 8, '#0f172a');
      px(ctx, 2, 3, 5, 5, '#0ea5e9');
      px(ctx, 9, 3, 5, 5, '#0ea5e9');
      px(ctx, 5, 5, 6, 6, '#13203d');
      px(ctx, 6, 6, 4, 4, '#67e8f9');
      px(ctx, 7, 7, 2, 2, '#ffffff');
      break;
    case 'gem_support':
      px(ctx, 4, 3, 8, 10, o);
      px(ctx, 5, 4, 6, 8, '#38c7a9');
      px(ctx, 6, 5, 2, 4, '#b8fff0');
      break;
    case 'flask_life':
      px(ctx, 6, 2, 4, 2, '#c9a653');
      px(ctx, 4, 4, 8, 10, o);
      px(ctx, 5, 6, 6, 7, '#c72832');
      px(ctx, 6, 7, 2, 4, '#ff7878');
      break;
    case 'flask_mana':
      px(ctx, 6, 2, 4, 2, '#c9a653');
      px(ctx, 4, 4, 8, 10, o);
      px(ctx, 5, 6, 6, 7, '#2764b8');
      px(ctx, 6, 7, 2, 4, '#7dc4ff');
      break;
    case 'flask_quick':
      px(ctx, 6, 2, 4, 2, '#c9a653');
      px(ctx, 4, 4, 8, 10, o);
      px(ctx, 5, 6, 6, 7, '#c99c2c');
      px(ctx, 6, 7, 2, 4, '#fff09c');
      break;
    case 'skill_split_arrow':
      px(ctx, 2, 8, 11, 1, '#dbe2eb');
      px(ctx, 3, 4, 9, 1, '#dbe2eb');
      px(ctx, 3, 12, 9, 1, '#dbe2eb');
      px(ctx, 11, 7, 3, 3, '#ffd966');
      break;
    case 'skill_arc_shot':
      px(ctx, 8, 2, 3, 5, '#7ad7ff');
      px(ctx, 5, 6, 7, 3, '#e6fbff');
      px(ctx, 5, 9, 3, 5, '#4c99ff');
      break;
    case 'skill_whirling_dash':
      px(ctx, 2, 9, 7, 2, '#ff6e6e');
      px(ctx, 5, 6, 8, 2, '#a3e4ff');
      px(ctx, 10, 4, 4, 6, '#e6f7ff');
      break;
    case 'skill_rain_of_arrows':
      for (const x of [3, 7, 11]) {
        px(ctx, x, 2, 1, 9, '#f2d98a');
        px(ctx, x - 1, 9, 3, 2, '#ffd966');
      }
      break;
    case 'skill_vaal_tempest':
      outlineCircle(ctx, 8, 8, 6, '#9c2c1f', '#ff8c42');
      px(ctx, 7, 3, 2, 10, '#fff09c');
      px(ctx, 3, 7, 10, 2, '#fff09c');
      break;
    case 'summon_necrosouls':
      outlineCircle(ctx, 8, 8, 5, '#e63956', '#1c0810');
      px(ctx, 6, 6, 1, 2, '#fff');
      px(ctx, 9, 6, 1, 2, '#fff');
      break;
    case 'summon_solar_seraphim':
      outlineCircle(ctx, 8, 8, 5, '#f5c451', '#2b1e08');
      px(ctx, 7, 4, 2, 8, '#fff7d1');
      px(ctx, 4, 7, 8, 2, '#fff7d1');
      break;
    case 'summon_ironforge_automata':
      px(ctx, 3, 3, 10, 10, '#171a20');
      px(ctx, 4, 4, 8, 8, '#c99b49');
      px(ctx, 6, 6, 4, 4, '#5ec9e6');
      break;
    case 'summon_sylvan_dryads':
      outlineCircle(ctx, 8, 8, 5, '#4de083', '#102919');
      px(ctx, 7, 5, 2, 6, '#d9ffe6');
      break;
    case 'summon_frostbound_valkyries':
      outlineCircle(ctx, 8, 8, 5, '#6ec5ff', '#102438');
      px(ctx, 7, 3, 2, 10, '#ffffff');
      break;
    case 'summon_pyre_drakelings':
      outlineCircle(ctx, 8, 8, 5, '#ff7338', '#2e0d04');
      px(ctx, 6, 6, 4, 4, '#ffe699');
      break;
    case 'summon_void_stalkers':
      outlineCircle(ctx, 8, 8, 5, '#b86bff', '#1a082b');
      px(ctx, 6, 7, 2, 2, '#ffffff');
      px(ctx, 9, 7, 2, 2, '#ffffff');
      break;
    case 'summon_storm_djinn':
      outlineCircle(ctx, 8, 8, 5, '#4de8ff', '#0b2938');
      px(ctx, 7, 4, 3, 4, '#ffffff');
      px(ctx, 6, 8, 3, 4, '#ffffff');
      break;
    case 'summon_tome':
      px(ctx, 3, 2, 10, 12, '#14101c');
      px(ctx, 4, 3, 8, 10, '#8e36d9');
      px(ctx, 5, 4, 6, 8, '#c77dff');
      px(ctx, 7, 5, 2, 6, '#fff0ff');
      break;
  }
  return c;
}

function buildDynamicSkillIcon(def: SkillDef): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 16);
  // Rich dark bezel frame colored by category
  const frameBg =
    def.category === 'vaal' ? '#2e0b1f'
    : def.category === 'aoe' ? '#24110b'
    : def.category === 'positional' ? '#101c24'
    : def.category === 'area' ? '#101d16'
    : def.category === 'support' ? '#181c2b'
    : '#141724';
  px(ctx, 1, 1, 14, 14, '#0a0c12');
  px(ctx, 2, 2, 12, 12, frameBg);
  // Glowing corner rim
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 1;
  ctx.strokeRect(2.5, 2.5, 11, 11);

  const col = def.color;
  const hi = def.accentColor;
  switch (def.glyph) {
    case 'meteor':
      outlineCircle(ctx, 9, 9, 3, col, '#1c0b05');
      px(ctx, 4, 3, 4, 2, hi); px(ctx, 5, 5, 3, 2, col);
      break;
    case 'nova':
    case 'ring':
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(8, 8, 4.2, 0, Math.PI * 2); ctx.stroke();
      px(ctx, 7, 7, 2, 2, hi);
      break;
    case 'spiral':
    case 'vortex':
      ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(8, 8, 4.2, 0, Math.PI * 1.6); ctx.stroke();
      outlineCircle(ctx, 8, 8, 2, hi, col);
      break;
    case 'wave':
      px(ctx, 3, 10, 10, 2, col); px(ctx, 5, 7, 6, 2, hi); px(ctx, 6, 4, 4, 2, col);
      break;
    case 'skull':
      outlineCircle(ctx, 8, 7, 3, col, '#0e0a0f');
      px(ctx, 6, 10, 4, 2, col); px(ctx, 6, 7, 1, 1, '#09090b'); px(ctx, 9, 7, 1, 1, '#09090b');
      break;
    case 'dagger':
    case 'blade':
    case 'spear':
      ctx.strokeStyle = hi; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(4, 12); ctx.lineTo(12, 4); ctx.stroke();
      px(ctx, 4, 10, 3, 3, col);
      break;
    case 'crosshair':
      ctx.strokeStyle = col; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(8, 8, 4, 0, Math.PI * 2); ctx.stroke();
      px(ctx, 7, 3, 2, 10, hi); px(ctx, 3, 7, 10, 2, hi);
      break;
    case 'cone':
      px(ctx, 4, 7, 2, 2, hi); px(ctx, 6, 6, 3, 4, col); px(ctx, 9, 4, 3, 8, col);
      break;
    case 'arc':
      ctx.strokeStyle = hi; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(8, 9, 4.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      break;
    case 'chain':
    case 'bolt':
      px(ctx, 8, 3, 3, 4, hi); px(ctx, 6, 6, 4, 3, col); px(ctx, 5, 9, 3, 4, hi);
      break;
    case 'shard':
    case 'missile':
      px(ctx, 7, 3, 2, 10, col); px(ctx, 5, 6, 6, 3, hi);
      break;
    case 'beam':
      px(ctx, 2, 7, 12, 2, hi); px(ctx, 2, 6, 12, 4, col); px(ctx, 2, 7, 12, 2, '#fff');
      break;
    case 'zone':
      ctx.fillStyle = col; ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.ellipse(8, 9, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      px(ctx, 7, 4, 2, 6, hi);
      break;
    case 'shield':
      px(ctx, 4, 4, 8, 6, col); px(ctx, 5, 10, 6, 2, col); px(ctx, 6, 12, 4, 1, col);
      px(ctx, 6, 5, 4, 5, hi);
      break;
    case 'cross':
      px(ctx, 7, 3, 2, 10, hi); px(ctx, 3, 7, 10, 2, hi);
      break;
    case 'flame':
      outlineCircle(ctx, 8, 9, 3, col, '#2b0d09');
      px(ctx, 7, 4, 2, 5, hi);
      break;
    case 'clock':
      ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(8, 8, 4.5, 0, Math.PI * 2); ctx.stroke();
      px(ctx, 8, 5, 1, 3, hi); px(ctx, 8, 8, 3, 1, hi);
      break;
    case 'star':
      px(ctx, 7, 3, 2, 10, hi); px(ctx, 3, 7, 10, 2, hi); px(ctx, 5, 5, 6, 6, col);
      break;
    default:
      outlineCircle(ctx, 8, 8, 4, col, '#111');
      px(ctx, 6, 6, 4, 4, hi);
      break;
  }
  return c;
}

export class SpriteBank {
  props: Record<PropType, HTMLCanvasElement[]> = {} as Record<PropType, HTMLCanvasElement[]>;
  chestOpen: HTMLCanvasElement;
  hero: HTMLCanvasElement[][] = [];
  enemies: Record<EnemyArchetype, HTMLCanvasElement[]> = {} as Record<EnemyArchetype, HTMLCanvasElement[]>;
  summons: Record<SummonSkillId, HTMLCanvasElement[]> = {} as Record<SummonSkillId, HTMLCanvasElement[]>;
  critters: Record<CritterKind, HTMLCanvasElement[]> = {} as Record<CritterKind, HTMLCanvasElement[]>;
  icons: Record<string, HTMLCanvasElement> = {};

  constructor() {
    this.props.conifer = [
      buildPineSprite({ outline: '#121a19', deep: '#1e3836', mid: '#2c544b', light: '#44755b', trunk: '#593b27', trunkDark: '#362216' }, 28, 38),
      buildPineSprite({ outline: '#121a19', deep: '#1b332d', mid: '#294d3d', light: '#436e4b', trunk: '#523624', trunkDark: '#301f14' }, 26, 35)
    ];
    this.props.oak = [
      buildOakSprite({ outline: '#141a14', deep: '#354a28', mid: '#5f7836', light: '#9aa84c', trunk: '#5c3c26', trunkDark: '#382316' }),
      buildOakSprite({ outline: '#141a14', deep: '#2e4526', mid: '#4e6b32', light: '#829944', trunk: '#543723', trunkDark: '#332014' })
    ];
    this.props.charred_pine = [
      buildPineSprite({ outline: '#120f0f', deep: '#241e1c', mid: '#3b2f2c', light: '#5c4236', trunk: '#261b18', trunkDark: '#17100e' }, 26, 35)
    ];
    this.props.frost_pine = [
      buildPineSprite({ outline: '#15202b', deep: '#264257', mid: '#3b647d', light: '#5c8ca6', tip: '#e3f3ff', trunk: '#544032', trunkDark: '#33261d' }, 28, 38, true)
    ];
    this.props.dead_tree = [buildDeadTree()];
    this.props.crystal_spire = [buildSpire('#99f7ff', '#3ca0d9', '#ffffff', '#1d4f78')];
    this.props.void_monolith = [buildSpire('#e88aff', '#7c34c4', '#ffffff', '#2e164d')];
    this.props.lantern_post = [buildLanternPost('#ffa834', '#fff099', '#613f28')];
    this.props.brazier = [buildBrazier()];
    this.props.rock = [buildSmallProp('rock')];
    this.props.bush = [buildSmallProp('bush')];
    this.props.flowers = [buildSmallProp('flowers')];
    this.props.stump = [buildSmallProp('stump')];
    this.props.fallen_log = [buildSmallProp('fallen_log')];
    this.props.gravestone = [buildSmallProp('gravestone')];
    this.props.bone_pile = [buildSmallProp('bone_pile')];
    this.props.cattail = [buildSmallProp('cattail')];
    this.props.shrine_regen = [buildShrine('#3ec464', '#b8ffcb')];
    this.props.shrine_haste = [buildShrine('#3da8f5', '#c2ebff')];
    this.props.shrine_invis = [buildShrine('#94a3b8', '#e9d5ff')];
    this.props.shrine_fortune = [buildShrine('#e8b83a', '#fff2a6')];
    this.props.chest = [buildChest(false)];
    this.chestOpen = buildChest(true);
    this.props.waypoint = [buildPortal(false)];
    this.props.map_portal = [buildPortal(false)];
    this.props.void_breach_portal = [buildPortal(true)];
    this.props.void_exit_portal = [buildPortal(false)];

    for (let f = 0; f < 4; f++) {
      this.hero[f] = [buildHeroFrame(f, 0), buildHeroFrame(f, 1), buildHeroFrame(f, 2), buildHeroFrame(f, 3)];
    }

    const arches: EnemyArchetype[] = [
      'slime_green', 'slime_ice', 'slime_void', 'boar', 'wolf', 'wolf_frost', 'ash_hound',
      'bandit_archer', 'river_lurker', 'treant', 'skeleton', 'bone_acolyte', 'cinder_imp',
      'magma_golem', 'pyromancer', 'ashen_wraith', 'frost_revenant', 'arcane_sentinel',
      'void_stalker', 'chaos_weaver', 'boss_brambleheart', 'boss_ignis', 'boss_malakor', 'boss_azathul'
    ];
    for (const a of arches) this.enemies[a] = [buildEnemySprite(a, 0), buildEnemySprite(a, 1)];

    for (const s of SUMMON_ORDER) this.summons[s] = [buildSummonSprite(s, 0), buildSummonSprite(s, 1)];

    this.critters.chicken = [buildCritter('chicken', 0), buildCritter('chicken', 1)];
    this.critters.cow = [buildCritter('cow', 0), buildCritter('cow', 1)];
    this.critters.raven = [buildCritter('raven', 0), buildCritter('raven', 1)];
    this.critters.rabbit = [buildCritter('rabbit', 0), buildCritter('rabbit', 1)];
    this.critters.cat = [buildCritter('cat', 0), buildCritter('cat', 1)];

    const iconKeys = [
      'slot_weapon', 'slot_armor', 'slot_helm', 'slot_boots', 'slot_ring', 'slot_amulet',
      'orb_transmute', 'orb_alchemy', 'orb_chaos', 'orb_void_shard', 'orb_crypton', 'gem_support',
      'slot_mount', 'mount_abyssal_drake', 'mount_inferno_dragon', 'mount_nemesis_dragon',
      'flask_life', 'flask_mana', 'flask_quick',
      'skill_split_arrow', 'skill_arc_shot', 'skill_whirling_dash', 'skill_rain_of_arrows', 'skill_vaal_tempest',
      'summon_tome'
    ];
    for (const k of iconKeys) this.icons[k] = buildIcon(k);

    // Upgrade Health, Mana & Speed Potion Flasks + ALL Active Skill Bar icons to modern spooky 96x96 HD painted icons!
    this.icons['flask_life'] = buildSpookyHdFlaskIcon('flask_life');
    this.icons['flask_mana'] = buildSpookyHdFlaskIcon('flask_mana');
    this.icons['flask_quick'] = buildSpookyHdFlaskIcon('flask_quick');

    // Ensure ALL 18 summon races have sharp colored jewel icons
    for (const sid of SUMMON_ORDER) {
      const k = `summon_${sid}`;
      if (!this.icons[k]) {
        const sDef = SUMMON_SKILLS[sid];
        const [ic, ictx] = makeCanvas(16, 16);
        outlineCircle(ictx, 8, 8, 5, sDef.color, '#12101a');
        px(ictx, 6, 6, 4, 4, sDef.accentColor);
        this.icons[k] = ic;
      }
    }
  }

  private urls = new Map<string,string>();
  iconDataUrl(key: string): string {
    if (key.startsWith('dragon_')) key = 'mount_'+key.slice(7,-2);
    const cached = this.urls.get(key);
    if (cached) return cached;
    if (key.startsWith('skill_')) {
      const def = SKILLS[key.slice(6) as keyof typeof SKILLS];
      if (def) this.icons[key] ??= buildSpookyHdSkillIcon(def);
    }
    const url = this.icons[key]?.toDataURL() ?? '';
    if (url) this.urls.set(key,url);
    return url;
  }
}
