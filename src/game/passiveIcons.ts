import { PassiveIconId, PassiveNode } from './types';

function octagonPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawClusterWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  spokes: number,
  tint: string
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle carved brass wheel rings
  ctx.strokeStyle = tint + '33';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, outerR, 0, Math.PI * 2); ctx.stroke();

  ctx.strokeStyle = tint + '22';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, outerR - 5, 0, Math.PI * 2); ctx.stroke();

  ctx.strokeStyle = tint + '2e';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, innerR, 0, Math.PI * 2); ctx.stroke();

  // Radial antique spokes + rivets
  for (let i = 0; i < spokes; i++) {
    const a = (i * Math.PI * 2) / spokes;
    ctx.strokeStyle = tint + '20';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
    ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
    ctx.stroke();

    ctx.fillStyle = tint + '44';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * outerR, Math.sin(a) * outerR, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWingCrest(
  ctx: CanvasRenderingContext2D,
  title: string,
  sub: string,
  cx: number,
  cy: number,
  color: string
) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 13.5px Cinzel, Georgia, serif';
  const w = Math.max(150, ctx.measureText(title).width + 38);

  // Subtle dark plaque
  ctx.fillStyle = 'rgba(8, 10, 18, 0.58)';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - 17, w, 34, 6);
  ctx.fill();
  ctx.strokeStyle = color + '55';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.globalAlpha = 0.92;
  ctx.fillText(title, cx, cy - 1);

  ctx.font = '600 9px Inter, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.globalAlpha = 0.72;
  ctx.fillText(sub, cx, cy + 11.5);
  ctx.restore();
}

export function drawPoEClusterBackdrop(
  ctx: CanvasRenderingContext2D,
  time: number,
  wheels?: { x: number; y: number; r: number; wing: string; title: string }[],
  view?: { minX: number; maxX: number; minY: number; maxY: number },
  zoom = 1,
  fastMode = false
) {
  // 4 Vast Cosmic colored wing nebulae spanning the entire Atlas (skip on mobile fastMode for fill-rate)
  if (!fastMode) {
    const nebulae: [number, number, number, string][] = [
      [620, -360, 980, 'rgba(34, 197, 94, 0.08)'],
      [-620, -360, 980, 'rgba(59, 130, 246, 0.09)'],
      [0, 680, 960, 'rgba(239, 68, 68, 0.09)'],
      [0, -2040, 520, 'rgba(249, 115, 22, 0.09)'],
      [2040, 0, 520, 'rgba(249, 115, 22, 0.09)'],
      [0, 2040, 520, 'rgba(245, 158, 11, 0.09)'],
      [-2040, 0, 520, 'rgba(234, 88, 12, 0.09)']
    ];
    for (const [nx, ny, nr, col] of nebulae) {
      const g = ctx.createRadialGradient(nx, ny, 30, nx, ny, nr);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(nx, ny, nr, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Viewport-culled Carved Bronze Cluster Wheels (all 30+ wheels across 4 rings!)
  const wheelList = wheels ?? [
    { x: 212, y: -122, r: 162, wing: 'deadeye', title: '' },
    { x: -212, y: -122, r: 162, wing: 'elementalist', title: '' },
    { x: 0, y: 212, r: 152, wing: 'juggernaut', title: '' }
  ];
  const detailed = !fastMode && zoom >= 0.36;
  for (const w of wheelList) {
    if (view && (w.x + w.r < view.minX || w.x - w.r > view.maxX || w.y + w.r < view.minY || w.y - w.r > view.maxY)) {
      continue;
    }
    const col = w.wing === 'deadeye' ? '#4ee083' : w.wing === 'elementalist' ? '#5ea8ff' : w.wing === 'dragonrider' ? '#f97316' : '#f0645b';
    if (fastMode) {
      ctx.strokeStyle = col + '2e';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
    } else {
      drawClusterWheel(ctx, w.x, w.y, w.r, w.r * 0.46, detailed ? 8 : 0, col);
    }
  }

  // Slowly rotating central Atlas Astrolabe around Origin (0,0)
  ctx.save();
  ctx.translate(0, 0);
  if (fastMode) {
    ctx.strokeStyle = 'rgba(224, 185, 106, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 68, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.rotate(time * 0.04);
    ctx.strokeStyle = 'rgba(224, 185, 106, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 68, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(224, 185, 106, 0.14)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(245, 210, 106, 0.34)' : 'rgba(224, 185, 106, 0.14)';
      ctx.lineWidth = i % 3 === 0 ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 58, Math.sin(a) * 58);
      ctx.lineTo(Math.cos(a) * (i % 3 === 0 ? 78 : 70), Math.sin(a) * (i % 3 === 0 ? 78 : 70));
      ctx.stroke();
    }
  }
  ctx.restore();

  // Concentric engraved Atlas ring compass circles
  ctx.save();
  ctx.strokeStyle = 'rgba(224, 185, 106, 0.06)';
  ctx.lineWidth = 2;
  for (const r of [450, 760, 1120, 1520, 1810]) {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();

  // Framed Wing Crest Banners (Core)
  if (zoom >= 0.35) {
    drawWingCrest(ctx, 'DEADEYE', 'RANGER • BOW & SPEED', 228, -290, '#4ee083');
    drawWingCrest(ctx, 'ELEMENTALIST', 'WITCH • SPELLS & MANA', -228, -290, '#5ea8ff');
    drawWingCrest(ctx, 'JUGGERNAUT', 'MARAUDER • LIFE & ARMOUR', 0, 376, '#f0645b');
  } else {
    drawWingCrest(ctx, 'DEADEYE', 'RANGER • 380+ NODES', 980, -680, '#4ee083');
    drawWingCrest(ctx, 'ELEMENTALIST', 'WITCH • 380+ NODES', -980, -680, '#5ea8ff');
    drawWingCrest(ctx, 'JUGGERNAUT', 'MARAUDER • 380+ NODES', 0, 1260, '#f0645b');
    drawWingCrest(ctx, 'DRAGONRIDER', 'RIDABLES • +100 NODES', 0, -2420, '#f97316');
  }
}

export function drawPassiveIcon(
  ctx: CanvasRenderingContext2D,
  icon: PassiveIconId,
  cx: number,
  cy: number,
  r: number,
  main: string,
  accent: string,
  allocated = true
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const s = r * 0.66;
  const muted = !allocated;
  const metal = muted ? '#94a3b8' : '#e2e8f0';
  const gold = muted ? '#b09a68' : '#f8d97c';

  switch (icon) {
    case 'atlas_star': {
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 1.1);
      g.addColorStop(0, '#fff7d6');
      g.addColorStop(0.45, '#f5c754');
      g.addColorStop(1, '#9c6a1e');
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const rad = i % 2 === 0 ? s * 1.16 : s * 0.42;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff5cf';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = '#0e1320';
      ctx.beginPath(); ctx.arc(0, 0, s * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath(); ctx.arc(0, 0, s * 0.14, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bow_arrow': {
      // Bowstring
      ctx.strokeStyle = '#dbeafe';
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, -s * 0.85);
      ctx.lineTo(-s * 0.65, 0);
      ctx.lineTo(-s * 0.18, s * 0.85);
      ctx.stroke();
      // Recurve wooden/gold limbs
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(1.8, r * 0.16);
      ctx.beginPath();
      ctx.arc(-s * 0.35, 0, s * 0.88, -1.2, 1.2);
      ctx.stroke();
      // Glowing arrow shaft + emerald fletching
      ctx.strokeStyle = main;
      ctx.lineWidth = Math.max(1.4, r * 0.12);
      ctx.beginPath(); ctx.moveTo(-s * 0.82, 0); ctx.lineTo(s * 0.88, 0); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(s * 0.98, 0); ctx.lineTo(s * 0.56, -s * 0.28); ctx.lineTo(s * 0.68, 0); ctx.lineTo(s * 0.56, s * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = Math.max(1, r * 0.09);
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, 0); ctx.lineTo(-s * 0.92, -s * 0.22);
      ctx.moveTo(-s * 0.72, 0); ctx.lineTo(-s * 0.92, s * 0.22);
      ctx.stroke();
      break;
    }
    case 'wing_boot': {
      const g = ctx.createLinearGradient(0, -s * 0.7, 0, s * 0.7);
      g.addColorStop(0, gold);
      g.addColorStop(1, '#7c531c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, -s * 0.62);
      ctx.lineTo(s * 0.18, -s * 0.62);
      ctx.lineTo(s * 0.18, s * 0.18);
      ctx.lineTo(s * 0.88, s * 0.38);
      ctx.lineTo(s * 0.88, s * 0.72);
      ctx.lineTo(-s * 0.38, s * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // Swept emerald/white speed wing
      ctx.fillStyle = muted ? '#a7f3d0' : '#6ee7b7';
      ctx.beginPath();
      ctx.moveTo(-s * 0.25, -s * 0.22);
      ctx.lineTo(-s * 0.98, -s * 0.68);
      ctx.lineTo(-s * 0.68, -s * 0.15);
      ctx.lineTo(-s * 0.92, s * 0.05);
      ctx.lineTo(-s * 0.25, s * 0.2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'eagle_eye': {
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.9);
      g.addColorStop(0, '#ecfdf5');
      g.addColorStop(0.5, main);
      g.addColorStop(1, '#064e3b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.quadraticCurveTo(0, -s * 0.82, s, 0);
      ctx.quadraticCurveTo(0, s * 0.82, -s, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(1.2, r * 0.1);
      ctx.stroke();
      ctx.fillStyle = '#07140f';
      ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath(); ctx.arc(-s * 0.09, -s * 0.09, s * 0.1, 0, Math.PI * 2); ctx.fill();
      // Crosshair ticks
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.9); ctx.lineTo(0, -s * 0.56);
      ctx.moveTo(0, s * 0.56); ctx.lineTo(0, s * 0.9);
      ctx.stroke();
      break;
    }
    case 'heart_arrow': {
      const g = ctx.createRadialGradient(-s * 0.2, -s * 0.25, 1, 0, 0, s);
      g.addColorStop(0, '#fda4af');
      g.addColorStop(0.45, '#e11d48');
      g.addColorStop(1, '#6b0f26');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.74);
      ctx.bezierCurveTo(-s * 0.95, s * 0.2, -s * 0.92, -s * 0.68, 0, -s * 0.22);
      ctx.bezierCurveTo(s * 0.92, -s * 0.68, s * 0.95, s * 0.2, 0, s * 0.74);
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(1.4, r * 0.12);
      ctx.beginPath(); ctx.moveTo(-s * 0.92, s * 0.72); ctx.lineTo(s * 0.88, -s * 0.72); ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(s * 0.96, -s * 0.8); ctx.lineTo(s * 0.55, -s * 0.72); ctx.lineTo(s * 0.84, -s * 0.42);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'twin_daggers': {
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        const bg = ctx.createLinearGradient(-s * 0.8, -s * 0.8, s * 0.3, s * 0.3);
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(0.55, metal);
        bg.addColorStop(1, '#475569');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(-s * 0.85, -s * 0.85);
        ctx.lineTo(s * 0.45, s * 0.25);
        ctx.lineTo(s * 0.18, s * 0.52);
        ctx.closePath();
        ctx.fill();
        // Crossguard + pommel
        ctx.strokeStyle = gold;
        ctx.lineWidth = Math.max(1.6, r * 0.13);
        ctx.beginPath();
        ctx.moveTo(s * 0.02, s * 0.58); ctx.lineTo(s * 0.55, s * 0.05);
        ctx.stroke();
        ctx.strokeStyle = '#92400e';
        ctx.beginPath(); ctx.moveTo(s * 0.32, s * 0.32); ctx.lineTo(s * 0.78, s * 0.78); ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'wind_cyclone': {
      ctx.lineWidth = Math.max(1.8, r * 0.14);
      for (let i = 0; i < 3; i++) {
        const a0 = (i * Math.PI * 2) / 3;
        ctx.strokeStyle = i === 0 ? '#a7f3d0' : main;
        ctx.beginPath();
        ctx.arc(Math.cos(a0) * s * 0.18, Math.sin(a0) * s * 0.18, s * 0.72, a0, a0 + 2.1);
        ctx.stroke();
      }
      const cg = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.35);
      cg.addColorStop(0, '#ecfdf5');
      cg.addColorStop(1, main);
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'triple_volley': {
      for (const [idx, ang] of ([-0.45, 0, 0.45] as const).entries()) {
        ctx.save();
        ctx.rotate(ang - Math.PI / 2);
        ctx.strokeStyle = idx === 1 ? '#fef08a' : gold;
        ctx.lineWidth = Math.max(1.4, r * 0.11);
        ctx.beginPath(); ctx.moveTo(-s * 0.8, 0); ctx.lineTo(s * 0.72, 0); ctx.stroke();
        ctx.fillStyle = idx === 1 ? '#6ee7b7' : main;
        ctx.beginPath();
        ctx.moveTo(s * 0.98, 0); ctx.lineTo(s * 0.5, -s * 0.24); ctx.lineTo(s * 0.62, 0); ctx.lineTo(s * 0.5, s * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'falcon': {
      const g = ctx.createLinearGradient(0, -s * 0.8, 0, s * 0.8);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.5, '#eab308');
      g.addColorStop(1, '#854d0e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.62);
      ctx.quadraticCurveTo(s * 0.58, -s * 0.98, s * 1.06, -s * 0.22);
      ctx.lineTo(s * 0.48, s * 0.12);
      ctx.lineTo(s * 0.26, s * 0.82);
      ctx.lineTo(0, s * 0.36);
      ctx.lineTo(-s * 0.26, s * 0.82);
      ctx.lineTo(-s * 0.48, s * 0.12);
      ctx.lineTo(-s * 1.06, -s * 0.22);
      ctx.quadraticCurveTo(-s * 0.58, -s * 0.98, 0, -s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(0, -s * 0.18, s * 0.14, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'iron_shield': {
      const g = ctx.createLinearGradient(-s * 0.7, -s * 0.8, s * 0.7, s * 0.8);
      g.addColorStop(0, '#e2e8f0');
      g.addColorStop(0.45, '#64748b');
      g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.92);
      ctx.lineTo(s * 0.82, -s * 0.56);
      ctx.lineTo(s * 0.7, s * 0.24);
      ctx.lineTo(0, s * 0.94);
      ctx.lineTo(-s * 0.7, s * 0.24);
      ctx.lineTo(-s * 0.82, -s * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(1.3, r * 0.1);
      ctx.stroke();
      // Heraldic crimson cross
      ctx.strokeStyle = muted ? '#94a3b8' : '#ef4444';
      ctx.lineWidth = Math.max(1.6, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.6); ctx.lineTo(0, s * 0.64);
      ctx.moveTo(-s * 0.48, -s * 0.1); ctx.lineTo(s * 0.48, -s * 0.1);
      ctx.stroke();
      break;
    }
    case 'blood_chalice': {
      const g = ctx.createRadialGradient(-s * 0.22, -s * 0.1, 1, 0, s * 0.1, s);
      g.addColorStop(0, '#fca5a5');
      g.addColorStop(0.4, '#dc2626');
      g.addColorStop(1, '#5c0c18');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.92);
      ctx.bezierCurveTo(s * 0.86, -s * 0.04, s * 0.74, s * 0.82, 0, s * 0.9);
      ctx.bezierCurveTo(-s * 0.74, s * 0.82, -s * 0.86, -s * 0.04, 0, -s * 0.92);
      ctx.fill();
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = '#fff1f2';
      ctx.beginPath(); ctx.ellipse(-s * 0.24, s * 0.05, s * 0.14, s * 0.32, -0.25, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'granite_plate': {
      const g = ctx.createLinearGradient(-s, -s, s, s);
      g.addColorStop(0, '#cbd5e1');
      g.addColorStop(0.5, '#64748b');
      g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-s * 0.56, -s * 0.84);
      ctx.lineTo(-s * 0.2, -s * 0.58);
      ctx.lineTo(s * 0.2, -s * 0.58);
      ctx.lineTo(s * 0.56, -s * 0.84);
      ctx.lineTo(s * 0.9, -s * 0.34);
      ctx.lineTo(s * 0.6, s * 0.8);
      ctx.lineTo(-s * 0.6, s * 0.8);
      ctx.lineTo(-s * 0.9, -s * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(1.2, r * 0.09);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.44, 0.05); ctx.lineTo(s * 0.44, 0.05); ctx.moveTo(0, -s * 0.46); ctx.lineTo(0, s * 0.6); ctx.stroke();
      break;
    }
    case 'vaal_gem': {
      const g = ctx.createLinearGradient(-s * 0.6, -s, s * 0.6, s);
      g.addColorStop(0, '#fecaca');
      g.addColorStop(0.35, '#ef4444');
      g.addColorStop(0.75, '#991b1b');
      g.addColorStop(1, '#450a0a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.0);
      ctx.lineTo(s * 0.72, -s * 0.2);
      ctx.lineTo(s * 0.5, s * 0.88);
      ctx.lineTo(-s * 0.5, s * 0.88);
      ctx.lineTo(-s * 0.72, -s * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = Math.max(1.2, r * 0.09);
      ctx.stroke();
      // Facet edges
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.96); ctx.lineTo(0, s * 0.84);
      ctx.moveTo(-s * 0.68, -s * 0.18); ctx.lineTo(s * 0.68, -s * 0.18);
      ctx.stroke();
      break;
    }
    case 'jugg_helm': {
      // Swept iron/gold horns
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(2, r * 0.17);
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, -s * 0.28); ctx.quadraticCurveTo(-s * 1.05, -s * 0.48, -s * 0.92, -s * 0.96);
      ctx.moveTo(s * 0.42, -s * 0.28); ctx.quadraticCurveTo(s * 1.05, -s * 0.48, s * 0.92, -s * 0.96);
      ctx.stroke();
      // Obsidian plated helm
      const g = ctx.createLinearGradient(-s * 0.6, -s * 0.7, s * 0.6, s * 0.8);
      g.addColorStop(0, '#94a3b8');
      g.addColorStop(0.5, '#334155');
      g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-s * 0.56, -s * 0.24);
      ctx.quadraticCurveTo(0, -s * 0.94, s * 0.56, -s * 0.24);
      ctx.lineTo(s * 0.62, s * 0.74);
      ctx.lineTo(0, s * 0.92);
      ctx.lineTo(-s * 0.62, s * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1;
      ctx.stroke();
      // Visor + glowing crimson eyes
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-s * 0.4, -s * 0.04, s * 0.8, s * 0.22);
      ctx.fillStyle = '#f87171';
      ctx.fillRect(-s * 0.28, s * 0.02, s * 0.16, s * 0.1);
      ctx.fillRect(s * 0.12, s * 0.02, s * 0.16, s * 0.1);
      break;
    }
    case 'titan_heart': {
      const g = ctx.createRadialGradient(-s * 0.2, -s * 0.2, 2, 0, 0, s);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.35, '#ef4444');
      g.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.88);
      ctx.bezierCurveTo(-s * 1.02, s * 0.2, -s * 0.96, -s * 0.8, 0, -s * 0.22);
      ctx.bezierCurveTo(s * 0.96, -s * 0.8, s * 1.02, s * 0.2, 0, s * 0.88);
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    }
    case 'fortune_crown': {
      const g = ctx.createLinearGradient(0, -s * 0.8, 0, s * 0.65);
      g.addColorStop(0, '#fef9c3');
      g.addColorStop(0.55, '#eab308');
      g.addColorStop(1, '#92400e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-s * 0.86, s * 0.62);
      ctx.lineTo(-s * 0.94, -s * 0.44);
      ctx.lineTo(-s * 0.36, s * 0.06);
      ctx.lineTo(0, -s * 0.8);
      ctx.lineTo(s * 0.36, s * 0.06);
      ctx.lineTo(s * 0.94, -s * 0.44);
      ctx.lineTo(s * 0.86, s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff7d6';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      // Royal gems
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(0, s * 0.3, s * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(-s * 0.48, s * 0.34, s * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.48, s * 0.34, s * 0.11, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'lightning_bolt': {
      const g = ctx.createLinearGradient(-s * 0.3, -s, s * 0.3, s);
      g.addColorStop(0, '#f0f9ff');
      g.addColorStop(0.45, '#38bdf8');
      g.addColorStop(1, '#1d4ed8');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(s * 0.2, -s * 0.98);
      ctx.lineTo(-s * 0.62, s * 0.06);
      ctx.lineTo(s * 0.02, s * 0.06);
      ctx.lineTo(-s * 0.22, s * 1.0);
      ctx.lineTo(s * 0.64, -s * 0.12);
      ctx.lineTo(s * 0.02, -s * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      break;
    }
    case 'mana_well': {
      // Flask neck
      ctx.fillStyle = gold;
      ctx.fillRect(-s * 0.26, -s * 0.88, s * 0.52, s * 0.26);
      // Glowing sapphire orb
      const g = ctx.createRadialGradient(-s * 0.22, -s * 0.05, 1, 0, s * 0.15, s * 0.8);
      g.addColorStop(0, '#bae6fd');
      g.addColorStop(0.4, '#2563eb');
      g.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, s * 0.16, s * 0.68, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(-s * 0.2, -s * 0.05, s * 0.16, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'pyre_frost': {
      // Blazing flame on left
      const fg = ctx.createLinearGradient(-s * 0.5, -s * 0.8, -s * 0.3, s * 0.8);
      fg.addColorStop(0, '#fef08a');
      fg.addColorStop(0.5, '#f97316');
      fg.addColorStop(1, '#9a3412');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-s * 0.32, -s * 0.92);
      ctx.quadraticCurveTo(s * 0.22, -s * 0.18, -s * 0.32, s * 0.84);
      ctx.quadraticCurveTo(-s * 0.96, -s * 0.02, -s * 0.32, -s * 0.92);
      ctx.fill();
      // Crystalline ice shard on right
      const ig = ctx.createLinearGradient(0, -s * 0.8, s * 0.9, s * 0.8);
      ig.addColorStop(0, '#f0f9ff');
      ig.addColorStop(0.5, '#38bdf8');
      ig.addColorStop(1, '#0369a1');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.moveTo(s * 0.44, -s * 0.86);
      ctx.lineTo(s * 0.92, s * 0.04);
      ctx.lineTo(s * 0.44, s * 0.86);
      ctx.lineTo(-s * 0.02, s * 0.04);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'frost_crystal': {
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = Math.max(1.5, r * 0.11);
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.95); ctx.stroke();
        ctx.strokeStyle = '#38bdf8';
        ctx.beginPath(); ctx.moveTo(-s * 0.24, -s * 0.56); ctx.lineTo(0, -s * 0.74); ctx.lineTo(s * 0.24, -s * 0.56); ctx.stroke();
        ctx.strokeStyle = '#bae6fd';
        ctx.restore();
      }
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'rune_hourglass': {
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(1.6, r * 0.12);
      ctx.beginPath();
      ctx.moveTo(-s * 0.64, -s * 0.86);
      ctx.lineTo(s * 0.64, -s * 0.86);
      ctx.moveTo(-s * 0.64, s * 0.86);
      ctx.lineTo(s * 0.64, s * 0.86);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.54, -s * 0.82);
      ctx.lineTo(s * 0.54, -s * 0.82);
      ctx.lineTo(s * 0.12, 0);
      ctx.lineTo(s * 0.54, s * 0.82);
      ctx.lineTo(-s * 0.54, s * 0.82);
      ctx.lineTo(-s * 0.12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.moveTo(-s * 0.36, s * 0.74); ctx.lineTo(s * 0.36, s * 0.74); ctx.lineTo(0, s * 0.16); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -s * 0.08); ctx.lineTo(0, s * 0.25); ctx.stroke();
      break;
    }
    case 'tri_element': {
      const pts: [number, number, string, string][] = [
        [0, -s * 0.6, '#fef08a', '#f97316'],
        [-s * 0.62, s * 0.45, '#e0f2fe', '#0284c7'],
        [s * 0.62, s * 0.45, '#fef9c3', '#eab308']
      ];
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.closePath(); ctx.stroke();
      for (const [px, py, c0, c1] of pts) {
        const og = ctx.createRadialGradient(px - s * 0.08, py - s * 0.08, 1, px, py, s * 0.38);
        og.addColorStop(0, c0);
        og.addColorStop(1, c1);
        ctx.fillStyle = og;
        ctx.beginPath(); ctx.arc(px, py, s * 0.36, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'arcane_star': {
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 1.1);
      g.addColorStop(0, '#f0f9ff');
      g.addColorStop(0.45, '#60a5fa');
      g.addColorStop(1, '#3730a3');
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const rad = i % 2 === 0 ? s * 1.08 : s * 0.38;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'dragon_wing': {
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(-s * 0.15, s * 0.55);
      ctx.quadraticCurveTo(-s * 0.9, -s * 0.3, -s * 0.95, -s * 0.78);
      ctx.lineTo(-s * 0.15, -s * 0.2);
      ctx.lineTo(s * 0.95, -s * 0.78);
      ctx.quadraticCurveTo(s * 0.9, -s * 0.3, s * 0.15, s * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      break;
    }
    case 'dragon_claw': {
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.8, r * 0.15);
      for (const ox of [-0.5, 0, 0.5]) {
        ctx.beginPath();
        ctx.moveTo(ox * s * 0.9, s * 0.75);
        ctx.quadraticCurveTo(ox * s * 1.1, -s * 0.1, ox * s * 0.55, -s * 0.85);
        ctx.stroke();
      }
      break;
    }
    case 'dragon_flame': {
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.95);
      ctx.quadraticCurveTo(s * 0.8, -s * 0.1, s * 0.55, s * 0.6);
      ctx.quadraticCurveTo(0, s * 0.95, -s * 0.55, s * 0.6);
      ctx.quadraticCurveTo(-s * 0.8, -s * 0.1, 0, -s * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, s * 0.22, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'crypton_core': {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.95);
      ctx.lineTo(s * 0.68, -s * 0.18);
      ctx.lineTo(s * 0.42, s * 0.85);
      ctx.lineTo(-s * 0.42, s * 0.85);
      ctx.lineTo(-s * 0.68, -s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.lineTo(s * 0.32, s * 0.12);
      ctx.lineTo(0, s * 0.55);
      ctx.lineTo(-s * 0.32, s * 0.12);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

export function drawPoENodeFrame(
  ctx: CanvasRenderingContext2D,
  node: PassiveNode,
  cx: number,
  cy: number,
  radius: number,
  wingColor: string,
  state: 'allocated' | 'available' | 'locked',
  hovered: boolean,
  selected: boolean,
  dimmed: boolean,
  pulse = 0,
  searchHit = false,
  pathPreview = false,
  zoom = 1,
  fastMode = false
) {
  ctx.save();
  if (dimmed && !searchHit && !pathPreview) ctx.globalAlpha = 0.24;

  // Sleek fast minor travel socket for 60 FPS across 1,171 nodes!
  if (node.tier === 'minor') {
    if (searchHit) {
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = zoom < 0.35 ? 6 : 2.5;
      ctx.beginPath(); ctx.arc(cx, cy, radius + 7 + Math.sin(pulse * 5) * 2, 0, Math.PI * 2); ctx.stroke();
    }
    if (pathPreview && !hovered) {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = zoom < 0.35 ? 5 : 2.2;
      ctx.beginPath(); ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = state === 'allocated' ? wingColor : '#121624';
    ctx.fill();
    ctx.strokeStyle =
      hovered || selected ? '#fff9e6' : pathPreview ? '#67e8f9' : state === 'allocated' ? '#f5d26a' : state === 'available' ? '#d8b460' : '#4b5568';
    ctx.lineWidth = hovered || selected ? 2.6 : 1.5;
    ctx.stroke();

    if (zoom >= 0.26) {
      ctx.beginPath(); ctx.arc(cx, cy, radius * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = state === 'allocated' ? '#fff7dc' : state === 'available' ? wingColor : '#64748b';
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Ambient PoE radial halo (skip expensive gradients on fastMode / zoomed out / locked)
  const useSimpleFill = fastMode && zoom < 0.55;
  if (!useSimpleFill && zoom >= 0.34 && (state === 'allocated' || state === 'available' || hovered || selected || pathPreview)) {
    const glowR = radius * (node.tier === 'keystone' ? 2.15 : 1.9);
    const glowCol = pathPreview
      ? '#67e8f9'
      : state === 'allocated'
      ? wingColor
      : state === 'available'
      ? '#f5d26a'
      : '#ffffff';
    const g = ctx.createRadialGradient(cx, cy, radius * 0.35, cx, cy, glowR);
    const alpha = state === 'allocated' ? '77' : pathPreview ? '66' : '4a';
    g.addColorStop(0, glowCol + alpha);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, glowR, 0, Math.PI * 2); ctx.fill();
  }

  // Search match beacon ring
  if (searchHit) {
    ctx.save();
    const sr = radius + 9 + Math.sin(pulse * 5) * 2.5;
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(cx, cy, sr, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Shortest-path preview ring
  if (pathPreview && !hovered) {
    ctx.save();
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(cx, cy, radius + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  const outerRim =
    hovered || selected
      ? '#fff9e6'
      : pathPreview
      ? '#67e8f9'
      : state === 'allocated'
      ? '#f5d26a'
      : state === 'available'
      ? '#d8b460'
      : '#565f75';

  if (node.tier === 'keystone') {
    // Gothic spiked octagonal PoE Keystone frame
    octagonPath(ctx, cx, cy, radius + 6);
    if (useSimpleFill) {
      ctx.fillStyle = state === 'allocated' ? '#3e321a' : '#242c40';
    } else {
      const rimGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
      rimGrad.addColorStop(0, '#5c4b2e');
      rimGrad.addColorStop(0.5, '#1d1c22');
      rimGrad.addColorStop(1, '#4a3d24');
      ctx.fillStyle = rimGrad;
    }
    ctx.fill();
    ctx.strokeStyle = outerRim;
    ctx.lineWidth = hovered || selected ? 3.2 : 2.5;
    ctx.stroke();

    // Inner beveled socket well
    octagonPath(ctx, cx, cy, radius + 0.5);
    if (useSimpleFill) {
      ctx.fillStyle = state === 'allocated' ? wingColor + '44' : '#161b2a';
    } else {
      const bg = ctx.createRadialGradient(cx - radius * 0.25, cy - radius * 0.3, 2, cx, cy, radius);
      if (state === 'allocated') {
        bg.addColorStop(0, wingColor + '66');
        bg.addColorStop(0.65, '#151926');
        bg.addColorStop(1, '#090b12');
      } else {
        bg.addColorStop(0, '#2a3248');
        bg.addColorStop(1, '#0b0e17');
      }
      ctx.fillStyle = bg;
    }
    ctx.fill();
    ctx.strokeStyle = state === 'allocated' ? wingColor : '#80693f';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 4 sculpted corner spikes + colored gemstones
    if (!useSimpleFill || hovered || selected) {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const gx = cx + Math.cos(a) * (radius + 6);
        const gy = cy + Math.sin(a) * (radius + 6);
        ctx.strokeStyle = outerRim;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (radius + 1), cy + Math.sin(a) * (radius + 1));
        ctx.lineTo(cx + Math.cos(a) * (radius + 10), cy + Math.sin(a) * (radius + 10));
        ctx.stroke();

        ctx.fillStyle = state === 'allocated' ? wingColor : '#b89448';
        ctx.beginPath(); ctx.arc(gx, gy, 2.3, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else {
    // Hammered gold/bronze circular Notable or Origin medallion
    ctx.beginPath(); ctx.arc(cx, cy, radius + 4.4, 0, Math.PI * 2);
    if (useSimpleFill) {
      ctx.fillStyle = state === 'allocated' ? '#3e321a' : '#242c40';
    } else {
      const bevel = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
      bevel.addColorStop(0, state === 'allocated' ? '#e5be68' : '#4a4e61');
      bevel.addColorStop(1, '#12151f');
      ctx.fillStyle = bevel;
    }
    ctx.fill();
    ctx.strokeStyle = outerRim;
    ctx.lineWidth = node.tier === 'origin' || hovered || selected ? 2.8 : 2.1;
    ctx.stroke();

    // 4 cardinal filigree prongs on Notables (8 on Origin) — skip when zoomed far out for crispness
    if (!useSimpleFill && zoom >= 0.34) {
      const prongs = node.tier === 'origin' ? 8 : 4;
      ctx.strokeStyle = outerRim;
      ctx.lineWidth = node.tier === 'origin' ? 1.8 : 1.5;
      for (let i = 0; i < prongs; i++) {
        const a = (i * Math.PI * 2) / prongs;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (radius + 2.5), cy + Math.sin(a) * (radius + 2.5));
        ctx.lineTo(cx + Math.cos(a) * (radius + (node.tier === 'origin' ? 8 : 6.2)), cy + Math.sin(a) * (radius + (node.tier === 'origin' ? 8 : 6.2)));
        ctx.stroke();
      }
    }

    // Recessed enamel well
    if (useSimpleFill) {
      ctx.fillStyle = state === 'allocated' ? wingColor + '44' : '#161b2a';
    } else {
      const bg = ctx.createRadialGradient(cx - radius * 0.28, cy - radius * 0.3, 1, cx, cy, radius);
      if (state === 'allocated') {
        bg.addColorStop(0, wingColor + '66');
        bg.addColorStop(0.7, '#161b2a');
        bg.addColorStop(1, '#0b0e15');
      } else {
        bg.addColorStop(0, '#2a334a');
        bg.addColorStop(1, '#0d111a');
      }
      ctx.fillStyle = bg;
    }
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    // Specular rim arc
    if (!useSimpleFill) {
      ctx.strokeStyle = 'rgba(255, 248, 220, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, radius - 1.2, -Math.PI * 0.85, -Math.PI * 0.2); ctx.stroke();
    }
  }

  // Rich multi-tone bespoke emblem inside (skip tiny sub-pixel icons when zoomed far out for smooth FPS)
  if (zoom >= (fastMode ? 0.48 : 0.34) || hovered || selected) {
    const iconMain = state === 'allocated' ? wingColor : state === 'available' ? '#f5df9c' : '#94a3b8';
    const iconAcc = state === 'allocated' ? '#fff7dc' : state === 'available' ? wingColor : '#cbd5e1';
    drawPassiveIcon(ctx, node.icon, cx, cy, radius, iconMain, iconAcc, state !== 'locked');
  } else {
    ctx.fillStyle = state === 'allocated' ? wingColor : state === 'available' ? '#f5df9c' : '#64748b';
    ctx.beginPath(); ctx.arc(cx, cy, radius * 0.42, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}
