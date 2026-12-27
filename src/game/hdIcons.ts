import { SkillDef } from './types';

function makeHdCanvas(size = 96): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  return [c, ctx];
}

function drawSpookyFrame(ctx: CanvasRenderingContext2D, S: number, glowColor: string, accent: string, isVaal = false) {
  const half = S / 2;
  // Deep gothic obsidian radial backdrop
  const bg = ctx.createRadialGradient(half, half * 0.92, S * 0.06, half, half, S * 0.72);
  bg.addColorStop(0, `${glowColor}44`);
  bg.addColorStop(0.55, '#11131d');
  bg.addColorStop(1, '#05060a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Subtle ambient gothic mist ring
  ctx.save();
  ctx.strokeStyle = `${glowColor}38`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(half, half, S * 0.39, 0, Math.PI * 2);
  ctx.stroke();

  // Inner corner thorn/filigree ticks
  ctx.strokeStyle = isVaal ? '#fb923c88' : `${accent}44`;
  ctx.lineWidth = 1.8;
  const m = 8;
  const len = 9;
  const corners: [number, number, number, number][] = [
    [m, m, 1, 1], [S - m, m, -1, 1], [m, S - m, 1, -1], [S - m, S - m, -1, -1]
  ];
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + dx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * len);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp vignette border
  const brd = ctx.createLinearGradient(0, 0, 0, S);
  brd.addColorStop(0, `${glowColor}aa`);
  brd.addColorStop(1, '#1e2433');
  ctx.strokeStyle = brd;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, S - 3, S - 3);
}

/** Spooky modern painted 96x96 gothic potion flasks for Health, Mana & Speed (Quicksilver). */
export function buildSpookyHdFlaskIcon(kind: 'flask_life' | 'flask_mana' | 'flask_quick'): HTMLCanvasElement {
  const S = 96;
  const [c, ctx] = makeHdCanvas(S);
  const cx = S / 2;

  const cfg =
    kind === 'flask_life'
      ? { glow: '#ef4444', liqA: '#ff4d5a', liqB: '#8f0d1b', liqC: '#3d040c', cork: '#9a7d52', trim: '#7a6852' }
      : kind === 'flask_mana'
        ? { glow: '#38bdf8', liqA: '#7dd3fc', liqB: '#1d4ed8', liqC: '#0a194a', cork: '#8fa0b5', trim: '#64748b' }
        : { glow: '#facc15', liqA: '#fef08a', liqB: '#d97706', liqC: '#5c2404', cork: '#b8944a', trim: '#8a6d32' };

  drawSpookyFrame(ctx, S, cfg.glow, cfg.liqA);

  // Outer ghostly potion aura
  const aura = ctx.createRadialGradient(cx, 56, 6, cx, 56, 36);
  aura.addColorStop(0, `${cfg.glow}66`);
  aura.addColorStop(1, `${cfg.glow}00`);
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, 56, 36, 0, Math.PI * 2);
  ctx.fill();

  // Cork / bone stopper
  ctx.fillStyle = '#3b2c1e';
  ctx.beginPath();
  ctx.roundRect(cx - 8, 9, 16, 12, 3);
  ctx.fill();
  ctx.fillStyle = cfg.cork;
  ctx.fillRect(cx - 6, 10, 5, 9);

  // Small decorative bat wings on Quicksilver speed flask
  if (kind === 'flask_quick') {
    ctx.fillStyle = '#d4a84c';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 10, 22);
      ctx.quadraticCurveTo(cx + s * 28, 10, cx + s * 32, 24);
      ctx.quadraticCurveTo(cx + s * 22, 22, cx + s * 18, 28);
      ctx.quadraticCurveTo(cx + s * 14, 24, cx + s * 10, 27);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Bottle silhouette path (distinct gothic shape per potion!)
  ctx.save();
  ctx.beginPath();
  if (kind === 'flask_life') {
    // Round bulbous apothecary blood vial
    ctx.moveTo(cx - 9, 24);
    ctx.lineTo(cx - 9, 34);
    ctx.bezierCurveTo(cx - 32, 42, cx - 32, 82, cx, 84);
    ctx.bezierCurveTo(cx + 32, 82, cx + 32, 42, cx + 9, 34);
    ctx.lineTo(cx + 9, 24);
  } else if (kind === 'flask_mana') {
    // Tall faceted diamond gothic soul elixir
    ctx.moveTo(cx - 8, 24);
    ctx.lineTo(cx - 8, 33);
    ctx.lineTo(cx - 26, 56);
    ctx.lineTo(cx - 16, 82);
    ctx.lineTo(cx + 16, 82);
    ctx.lineTo(cx + 26, 56);
    ctx.lineTo(cx + 8, 33);
    ctx.lineTo(cx + 8, 24);
  } else {
    // Sleek tapered wraith haste flask
    ctx.moveTo(cx - 8, 24);
    ctx.lineTo(cx - 10, 36);
    ctx.quadraticCurveTo(cx - 26, 54, cx - 18, 80);
    ctx.quadraticCurveTo(cx, 86, cx + 18, 80);
    ctx.quadraticCurveTo(cx + 26, 54, cx + 10, 36);
    ctx.lineTo(cx + 8, 24);
  }
  ctx.closePath();

  // Dark smoked glass body
  const glass = ctx.createLinearGradient(cx - 28, 26, cx + 28, 84);
  glass.addColorStop(0, 'rgba(30, 38, 56, 0.92)');
  glass.addColorStop(0.5, 'rgba(10, 12, 20, 0.94)');
  glass.addColorStop(1, 'rgba(26, 32, 48, 0.92)');
  ctx.fillStyle = glass;
  ctx.fill();

  // Clip glowing swirling liquid inside the flask!
  ctx.save();
  ctx.clip();

  const liqY = kind === 'flask_life' ? 45 : kind === 'flask_mana' ? 43 : 46;
  const lg = ctx.createLinearGradient(cx, liqY, cx, 86);
  lg.addColorStop(0, cfg.liqA);
  lg.addColorStop(0.35, cfg.liqB);
  lg.addColorStop(1, cfg.liqC);
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(0, liqY + 3);
  ctx.bezierCurveTo(cx - 14, liqY - 5, cx + 10, liqY + 8, S, liqY);
  ctx.lineTo(S, S);
  ctx.lineTo(0, S);
  ctx.closePath();
  ctx.fill();

  // Luminous meniscus wave line
  ctx.strokeStyle = '#ffffffcc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 24, liqY + 2);
  ctx.bezierCurveTo(cx - 10, liqY - 4, cx + 8, liqY + 6, cx + 24, liqY + 1);
  ctx.stroke();

  // Spooky internal motif (faint skull for HP, arcane star/crescent for MP, lightning streak for Speed!)
  if (kind === 'flask_life') {
    ctx.fillStyle = 'rgba(255, 220, 220, 0.42)';
    ctx.beginPath(); ctx.arc(cx, 62, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - 5, 68, 10, 5);
    ctx.fillStyle = '#4a060e';
    ctx.beginPath(); ctx.arc(cx - 3.2, 62, 2.2, 0, Math.PI * 2); ctx.arc(cx + 3.2, 62, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - 1.5, 66, 3, 2);
  } else if (kind === 'flask_mana') {
    ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.beginPath();
    ctx.moveTo(cx, 50); ctx.lineTo(cx + 3, 60); ctx.lineTo(cx + 12, 63); ctx.lineTo(cx + 3, 66);
    ctx.lineTo(cx, 76); ctx.lineTo(cx - 3, 66); ctx.lineTo(cx - 12, 63); ctx.lineTo(cx - 3, 60);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255, 250, 210, 0.78)';
    ctx.beginPath();
    ctx.moveTo(cx + 5, 48); ctx.lineTo(cx - 7, 63); ctx.lineTo(cx, 63);
    ctx.lineTo(cx - 4, 77); ctx.lineTo(cx + 8, 60); ctx.lineTo(cx + 1, 60);
    ctx.closePath(); ctx.fill();
  }

  // Rising bubbles
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(cx - 12, 68, 2.6, 0, Math.PI * 2);
  ctx.arc(cx + 11, 56, 2.0, 0, Math.PI * 2);
  ctx.arc(cx - 5, 51, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Crisp metallic/obsidian bottle outline
  ctx.strokeStyle = '#d4d8e2cc';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Curved glass specular highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 15, 42);
  ctx.quadraticCurveTo(cx - 22, 56, cx - 14, 72);
  ctx.stroke();

  // Brass / bone neck collar ring
  ctx.fillStyle = cfg.trim;
  ctx.beginPath();
  ctx.roundRect(cx - 11, 21, 22, 6, 2.5);
  ctx.fill();
  ctx.strokeStyle = '#1b1d24';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  return c;
}

/** Modern, spooky dark-fantasy 96x96 painted skill bar icon generator for ALL active skills. */
export function buildSpookyHdSkillIcon(def: SkillDef): HTMLCanvasElement {
  const S = 96;
  const [c, ctx] = makeHdCanvas(S);
  const cx = S / 2;
  const cy = S / 2;
  const col = def.color || '#f5d76e';
  const acc = def.accentColor || '#ffffff';

  drawSpookyFrame(ctx, S, col, acc, !!def.isVaal);

  // Soft bloom glow behind glyph
  ctx.save();
  ctx.shadowColor = col;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawCore = (fn: () => void) => {
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 6.2; ctx.shadowBlur = 16; fn();
    ctx.strokeStyle = acc; ctx.fillStyle = acc; ctx.lineWidth = 2.6; ctx.shadowBlur = 4; fn();
  };

  switch (def.glyph) {
    case 'arrow':
      drawCore(() => {
        for (const dy of [-18, 0, 18]) {
          ctx.beginPath(); ctx.moveTo(20, cy + dy * 0.45); ctx.lineTo(68, cy + dy); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(76, cy + dy); ctx.lineTo(60, cy + dy - 6); ctx.lineTo(60, cy + dy + 6); ctx.closePath(); ctx.fill();
        }
      });
      break;
    case 'bolt':
      drawCore(() => {
        ctx.beginPath();
        ctx.moveTo(54, 16); ctx.lineTo(30, 50); ctx.lineTo(48, 50);
        ctx.lineTo(39, 80); ctx.lineTo(68, 43); ctx.lineTo(50, 43);
        ctx.closePath(); ctx.fill();
      });
      break;
    case 'dash':
      drawCore(() => {
        for (let i = 0; i < 3; i++) {
          const y = 32 + i * 16;
          ctx.beginPath(); ctx.moveTo(18 + i * 6, y); ctx.lineTo(58 + i * 5, y - 6); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(78, 38); ctx.lineTo(58, 28); ctx.lineTo(62, 52); ctx.closePath(); ctx.fill();
      });
      break;
    case 'rain':
      drawCore(() => {
        for (const x of [26, 48, 70]) {
          ctx.beginPath(); ctx.moveTo(x - 6, 18); ctx.lineTo(x + 4, 66); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x + 6, 74); ctx.lineTo(x - 2, 60); ctx.lineTo(x + 11, 59); ctx.closePath(); ctx.fill();
        }
      });
      break;
    case 'star':
    case 'missile':
      drawCore(() => {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 - Math.PI / 2;
          const r = i % 2 === 0 ? 30 : 11;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill();
      });
      break;
    case 'meteor':
    case 'flame':
      drawCore(() => {
        ctx.beginPath();
        ctx.moveTo(cx, 16);
        ctx.bezierCurveTo(72, 34, 78, 56, 62, 74);
        ctx.quadraticCurveTo(cx, 84, 34, 74);
        ctx.bezierCurveTo(18, 56, 24, 36, cx, 16);
        ctx.closePath(); ctx.fill();
      });
      break;
    case 'nova':
    case 'ring':
      drawCore(() => {
        ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
      });
      break;
    case 'spiral':
    case 'vortex':
      drawCore(() => {
        ctx.beginPath();
        for (let i = 0; i < 42; i++) {
          const t = i / 41;
          const a = t * Math.PI * 4.5;
          const r = 4 + t * 28;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      break;
    case 'wave':
    case 'arc':
      drawCore(() => {
        ctx.beginPath(); ctx.arc(cx - 8, cy + 4, 28, -1.1, 1.1); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx - 18, cy + 4, 20, -0.9, 0.9); ctx.stroke();
      });
      break;
    case 'skull':
      drawCore(() => {
        ctx.beginPath(); ctx.arc(cx, cy - 4, 22, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(64, 68); ctx.lineTo(32, 68); ctx.closePath(); ctx.fill();
      });
      ctx.fillStyle = '#0c0d14';
      ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.arc(cx - 8, cy - 4, 5.2, 0, Math.PI * 2); ctx.arc(cx + 8, cy - 4, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(cx - 3, cy + 5, 6, 7);
      break;
    case 'dagger':
    case 'blade':
    case 'spear':
      drawCore(() => {
        ctx.beginPath(); ctx.moveTo(22, 74); ctx.lineTo(74, 22); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(78, 18); ctx.lineTo(60, 26); ctx.lineTo(70, 36); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(28, 56); ctx.lineTo(40, 68); ctx.stroke();
      });
      break;
    case 'shield':
      drawCore(() => {
        ctx.beginPath();
        ctx.moveTo(cx, 18);
        ctx.lineTo(72, 28);
        ctx.quadraticCurveTo(72, 62, cx, 80);
        ctx.quadraticCurveTo(24, 62, 24, 28);
        ctx.closePath();
        ctx.fill();
      });
      ctx.strokeStyle = '#090b12aa'; ctx.lineWidth = 3; ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.moveTo(cx, 26); ctx.lineTo(cx, 70); ctx.moveTo(32, 46); ctx.lineTo(64, 46); ctx.stroke();
      break;
    case 'cross':
      drawCore(() => {
        ctx.fillRect(cx - 9, 20, 18, 56);
        ctx.fillRect(20, cy - 9, 56, 18);
      });
      break;
    case 'crosshair':
      drawCore(() => {
        ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, 14); ctx.lineTo(cx, 32); ctx.moveTo(cx, 64); ctx.lineTo(cx, 82);
        ctx.moveTo(14, cy); ctx.lineTo(32, cy); ctx.moveTo(64, cy); ctx.lineTo(82, cy); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
      });
      break;
    case 'clock':
      drawCore(() => {
        ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, 30); ctx.moveTo(cx, cy); ctx.lineTo(62, cy + 8); ctx.stroke();
      });
      break;
    case 'zone':
      drawCore(() => {
        ctx.beginPath(); ctx.ellipse(cx, cy + 12, 30, 14, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(cx, cy + 12, 16, 7, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, 18); ctx.lineTo(cx, cy + 10); ctx.stroke();
      });
      break;
    case 'chain':
      drawCore(() => {
        ctx.beginPath(); ctx.arc(34, 48, 12, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(62, 48, 12, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(42, 48); ctx.lineTo(54, 48); ctx.stroke();
      });
      break;
    case 'beam':
    case 'cone':
      drawCore(() => {
        ctx.beginPath(); ctx.moveTo(18, cy); ctx.lineTo(76, 24); ctx.lineTo(76, 72); ctx.closePath(); ctx.fill();
      });
      break;
    case 'shard':
      drawCore(() => {
        ctx.beginPath(); ctx.moveTo(cx, 16); ctx.lineTo(64, 46); ctx.lineTo(cx, 80); ctx.lineTo(32, 46); ctx.closePath(); ctx.fill();
      });
      break;
    case 'furnace':
      drawCore(() => {
        ctx.beginPath(); ctx.arc(cx, cy + 4, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(cx - 8, 16, 16, 18);
      });
      ctx.fillStyle = '#0c0d14'; ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx + 10, cy + 12); ctx.lineTo(cx - 10, cy + 12); ctx.closePath(); ctx.fill();
      break;
    case 'train':
      drawCore(() => {
        ctx.beginPath(); ctx.roundRect(22, 26, 52, 34, 6); ctx.fill();
        ctx.fillRect(28, 16, 12, 12);
        ctx.beginPath(); ctx.arc(34, 68, 7, 0, Math.PI * 2); ctx.arc(62, 68, 7, 0, Math.PI * 2); ctx.fill();
      });
      break;
    case 'harmonic':
      drawCore(() => {
        ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI); ctx.fill();
      });
      ctx.save(); ctx.fillStyle = '#a855f7'; ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(cx, cy, 24, Math.PI, Math.PI * 2); ctx.fill(); ctx.restore();
      break;
    case 'ghostvis':
      drawCore(() => {
        ctx.beginPath(); ctx.moveTo(18, cy + 6); ctx.lineTo(68, 28); ctx.lineTo(52, 48); ctx.lineTo(78, 56); ctx.lineTo(28, 66); ctx.closePath(); ctx.fill();
      });
      break;
    case 'barrel':
      drawCore(() => {
        ctx.beginPath(); ctx.roundRect(28, 20, 40, 56, 12); ctx.fill();
      });
      ctx.strokeStyle = '#0c0d14'; ctx.lineWidth = 4; ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.moveTo(28, 36); ctx.lineTo(68, 36); ctx.moveTo(28, 60); ctx.lineTo(68, 60); ctx.stroke();
      break;
    case 'cleave':
      drawCore(() => {
        ctx.beginPath(); ctx.arc(cx - 4, cy + 6, 30, -Math.PI * 0.8, Math.PI * 0.25); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(28, 72); ctx.lineTo(72, 24); ctx.stroke();
      });
      break;
    case 'cloud':
      drawCore(() => {
        ctx.beginPath(); ctx.arc(36, 44, 15, 0, Math.PI * 2); ctx.arc(54, 40, 18, 0, Math.PI * 2); ctx.arc(68, 46, 12, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(46, 56); ctx.lineTo(38, 74); ctx.lineTo(52, 68); ctx.lineTo(44, 82); ctx.stroke();
      });
      break;
    case 'icewall':
      drawCore(() => {
        for (const [lx, h] of [[24, 34], [38, 52], [54, 44], [68, 30]]) {
          ctx.beginPath(); ctx.moveTo(lx - 7, 74); ctx.lineTo(lx, 74 - h); ctx.lineTo(lx + 7, 74); ctx.closePath(); ctx.fill();
        }
      });
      break;
    case 'tendril':
      drawCore(() => {
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath(); ctx.moveTo(cx, 78); ctx.quadraticCurveTo(cx + i * 26, 46, cx + i * 18, 20); ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(cx, 54, 8, 0, Math.PI * 2); ctx.fill();
      });
      break;
    case 'spider':
      drawCore(() => {
        ctx.beginPath(); ctx.ellipse(cx, cy + 4, 14, 17, 0, 0, Math.PI * 2); ctx.fill();
        for (const s of [-1, 1]) {
          for (const dy of [-12, -2, 8, 18]) {
            ctx.beginPath(); ctx.moveTo(cx + s * 10, cy + dy * 0.6); ctx.lineTo(cx + s * 28, cy + dy); ctx.stroke();
          }
        }
      });
      break;
    case 'orb':
    default:
      drawCore(() => {
        ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill();
      });
      break;
  }

  ctx.restore();
  return c;
}
