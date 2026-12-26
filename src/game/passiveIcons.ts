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

export function drawPassiveIcon(
  ctx: CanvasRenderingContext2D,
  icon: PassiveIconId,
  cx: number,
  cy: number,
  r: number,
  main: string,
  accent: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = main;
  ctx.fillStyle = main;
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const s = r * 0.62;

  switch (icon) {
    case 'atlas_star': {
      // PoE Atlas 8-point compass star
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const rad = i % 2 === 0 ? s * 1.15 : s * 0.45;
        const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bow_arrow': {
      // Curved bow + arrow
      ctx.beginPath();
      ctx.arc(-s * 0.25, 0, s * 0.85, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(-s * 0.25 + Math.cos(-1.1) * s * 0.85, Math.sin(-1.1) * s * 0.85);
      ctx.lineTo(-s * 0.25 + Math.cos(1.1) * s * 0.85, Math.sin(1.1) * s * 0.85);
      ctx.stroke();
      ctx.strokeStyle = main;
      ctx.lineWidth = Math.max(1.2, r * 0.13);
      ctx.beginPath(); ctx.moveTo(-s * 0.9, 0); ctx.lineTo(s * 0.95, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 0.65, -s * 0.28); ctx.lineTo(s, 0); ctx.lineTo(s * 0.65, s * 0.28); ctx.stroke();
      break;
    }
    case 'wing_boot': {
      // Boot silhouette + swept wing
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, -s * 0.6);
      ctx.lineTo(s * 0.05, -s * 0.6);
      ctx.lineTo(s * 0.05, s * 0.2);
      ctx.lineTo(s * 0.85, s * 0.35);
      ctx.lineTo(s * 0.85, s * 0.72);
      ctx.lineTo(-s * 0.45, s * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, -s * 0.1);
      ctx.lineTo(-s * 0.95, -s * 0.55);
      ctx.moveTo(-s * 0.4, s * 0.15);
      ctx.lineTo(-s * 0.88, -s * 0.15);
      ctx.stroke();
      break;
    }
    case 'eagle_eye': {
      // Crosshair eye
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.quadraticCurveTo(0, -s * 0.82, s, 0);
      ctx.quadraticCurveTo(0, s * 0.82, -s, 0);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0d1018';
      ctx.beginPath(); ctx.arc(0, 0, s * 0.14, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'heart_arrow': {
      // Heart pierced by diagonal arrow
      ctx.beginPath();
      ctx.moveTo(0, s * 0.72);
      ctx.bezierCurveTo(-s * 0.95, s * 0.2, -s * 0.9, -s * 0.65, 0, -s * 0.22);
      ctx.bezierCurveTo(s * 0.9, -s * 0.65, s * 0.95, s * 0.2, 0, s * 0.72);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.beginPath(); ctx.moveTo(-s * 0.9, s * 0.75); ctx.lineTo(s * 0.9, -s * 0.75); ctx.stroke();
      break;
    }
    case 'twin_daggers': {
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        ctx.beginPath();
        ctx.moveTo(-s * 0.75, -s * 0.75);
        ctx.lineTo(s * 0.55, s * 0.45);
        ctx.lineTo(s * 0.25, s * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.beginPath(); ctx.moveTo(s * 0.15, s * 0.15); ctx.lineTo(s * 0.78, s * 0.78); ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'wind_cyclone': {
      // Swirling wind spirals
      ctx.strokeStyle = main;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        const a0 = (i * Math.PI * 2) / 3;
        ctx.arc(Math.cos(a0) * s * 0.2, Math.sin(a0) * s * 0.2, s * 0.68, a0, a0 + 1.9);
        ctx.stroke();
      }
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.24, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'triple_volley': {
      // Three fanned arrows
      for (const ang of [-0.42, 0, 0.42]) {
        ctx.save();
        ctx.rotate(ang - Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(-s * 0.78, 0); ctx.lineTo(s * 0.85, 0); ctx.stroke();
        ctx.strokeStyle = accent;
        ctx.beginPath(); ctx.moveTo(s * 0.5, -s * 0.22); ctx.lineTo(s * 0.9, 0); ctx.lineTo(s * 0.5, s * 0.22); ctx.stroke();
        ctx.strokeStyle = main;
        ctx.restore();
      }
      break;
    }
    case 'falcon': {
      // Spread raptor wings
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.quadraticCurveTo(s * 0.55, -s * 0.9, s * 1.05, -s * 0.25);
      ctx.lineTo(s * 0.45, s * 0.1);
      ctx.lineTo(s * 0.2, s * 0.75);
      ctx.lineTo(0, s * 0.35);
      ctx.lineTo(-s * 0.2, s * 0.75);
      ctx.lineTo(-s * 0.45, s * 0.1);
      ctx.lineTo(-s * 1.05, -s * 0.25);
      ctx.quadraticCurveTo(-s * 0.55, -s * 0.9, 0, -s * 0.55);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'iron_shield': {
      // PoE Heraldic tower shield
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.88);
      ctx.lineTo(s * 0.78, -s * 0.55);
      ctx.lineTo(s * 0.68, s * 0.22);
      ctx.lineTo(0, s * 0.9);
      ctx.lineTo(-s * 0.68, s * 0.22);
      ctx.lineTo(-s * 0.78, -s * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.62); ctx.lineTo(0, s * 0.62);
      ctx.moveTo(-s * 0.45, -s * 0.12); ctx.lineTo(s * 0.45, -s * 0.12);
      ctx.stroke();
      break;
    }
    case 'blood_chalice': {
      // Blood drop over goblet rim
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.9);
      ctx.bezierCurveTo(s * 0.82, -s * 0.05, s * 0.72, s * 0.78, 0, s * 0.85);
      ctx.bezierCurveTo(-s * 0.72, s * 0.78, -s * 0.82, -s * 0.05, 0, -s * 0.9);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.ellipse(-s * 0.22, s * 0.05, s * 0.14, s * 0.3, -0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'granite_plate': {
      // Heavy breastplate cuirass
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s * 0.82);
      ctx.lineTo(-s * 0.2, -s * 0.58);
      ctx.lineTo(s * 0.2, -s * 0.58);
      ctx.lineTo(s * 0.55, -s * 0.82);
      ctx.lineTo(s * 0.88, -s * 0.38);
      ctx.lineTo(s * 0.62, s * 0.78);
      ctx.lineTo(-s * 0.62, s * 0.78);
      ctx.lineTo(-s * 0.88, -s * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.beginPath(); ctx.moveTo(-s * 0.42, 0); ctx.lineTo(s * 0.42, 0); ctx.moveTo(0, -s * 0.45); ctx.lineTo(0, s * 0.55); ctx.stroke();
      break;
    }
    case 'vaal_gem': {
      // Iconic crimson Vaal facet crystal
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.98);
      ctx.lineTo(s * 0.68, -s * 0.22);
      ctx.lineTo(s * 0.48, s * 0.85);
      ctx.lineTo(-s * 0.48, s * 0.85);
      ctx.lineTo(-s * 0.68, -s * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.95); ctx.lineTo(0, s * 0.82);
      ctx.moveTo(-s * 0.64, -s * 0.2); ctx.lineTo(s * 0.64, -s * 0.2);
      ctx.stroke();
      break;
    }
    case 'jugg_helm': {
      // Horned Juggernaut helm
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s * 0.25);
      ctx.quadraticCurveTo(0, -s * 0.95, s * 0.55, -s * 0.25);
      ctx.lineTo(s * 0.62, s * 0.72);
      ctx.lineTo(0, s * 0.9);
      ctx.lineTo(-s * 0.62, s * 0.72);
      ctx.closePath();
      ctx.fill();
      // Horns
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -s * 0.35); ctx.quadraticCurveTo(-s * 1.0, -s * 0.55, -s * 0.92, -s * 0.95);
      ctx.moveTo(s * 0.5, -s * 0.35); ctx.quadraticCurveTo(s * 1.0, -s * 0.55, s * 0.92, -s * 0.95);
      ctx.stroke();
      ctx.fillStyle = '#120a0d';
      ctx.fillRect(-s * 0.38, -s * 0.02, s * 0.76, s * 0.2);
      break;
    }
    case 'titan_heart': {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s * 1.0, s * 0.2, -s * 0.95, -s * 0.78, 0, -s * 0.22);
      ctx.bezierCurveTo(s * 0.95, -s * 0.78, s * 1.0, s * 0.2, 0, s * 0.85);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, s * 0.06, s * 0.25, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'fortune_crown': {
      ctx.beginPath();
      ctx.moveTo(-s * 0.82, s * 0.62);
      ctx.lineTo(-s * 0.9, -s * 0.4);
      ctx.lineTo(-s * 0.35, s * 0.05);
      ctx.lineTo(0, -s * 0.75);
      ctx.lineTo(s * 0.35, s * 0.05);
      ctx.lineTo(s * 0.9, -s * 0.4);
      ctx.lineTo(s * 0.82, s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, s * 0.3, s * 0.16, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'lightning_bolt': {
      ctx.beginPath();
      ctx.moveTo(s * 0.18, -s * 0.95);
      ctx.lineTo(-s * 0.58, s * 0.05);
      ctx.lineTo(s * 0.02, s * 0.05);
      ctx.lineTo(-s * 0.2, s * 0.98);
      ctx.lineTo(s * 0.62, -s * 0.12);
      ctx.lineTo(s * 0.02, -s * 0.12);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'mana_well': {
      // Glowing flask / crescent mana basin
      ctx.beginPath(); ctx.arc(0, s * 0.1, s * 0.68, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(-s * 0.18, -s * 0.1, s * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = main;
      ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.82); ctx.lineTo(s * 0.3, -s * 0.82); ctx.stroke();
      break;
    }
    case 'pyre_frost': {
      // Dual flame & ice shard
      ctx.fillStyle = '#ff8a3d';
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, -s * 0.85);
      ctx.quadraticCurveTo(s * 0.25, -s * 0.2, -s * 0.28, s * 0.78);
      ctx.quadraticCurveTo(-s * 0.92, -s * 0.05, -s * 0.28, -s * 0.85);
      ctx.fill();
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(s * 0.42, -s * 0.78);
      ctx.lineTo(s * 0.85, s * 0.05);
      ctx.lineTo(s * 0.42, s * 0.82);
      ctx.lineTo(0, s * 0.05);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'frost_crystal': {
      // 6-branch snowflake crystal
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.92); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-s * 0.22, -s * 0.56); ctx.lineTo(0, -s * 0.72); ctx.lineTo(s * 0.22, -s * 0.56); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'rune_hourglass': {
      // Arcane hourglass
      ctx.beginPath();
      ctx.moveTo(-s * 0.62, -s * 0.82);
      ctx.lineTo(s * 0.62, -s * 0.82);
      ctx.lineTo(s * 0.15, 0);
      ctx.lineTo(s * 0.62, s * 0.82);
      ctx.lineTo(-s * 0.62, s * 0.82);
      ctx.lineTo(-s * 0.15, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(-s * 0.35, s * 0.68); ctx.lineTo(s * 0.35, s * 0.68); ctx.lineTo(0, s * 0.18); ctx.closePath(); ctx.fill();
      break;
    }
    case 'tri_element': {
      // Three elemental orbs inside a golden triangle
      const pts: [number, number, string][] = [
        [0, -s * 0.62, '#ff783d'],
        [-s * 0.62, s * 0.45, '#66d9ff'],
        [s * 0.62, s * 0.45, '#fde047']
      ];
      ctx.strokeStyle = accent;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.closePath(); ctx.stroke();
      for (const [px, py, col] of pts) {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(px, py, s * 0.34, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'arcane_star': {
      // Radiant arcane burst
      ctx.fillStyle = main;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const rad = i % 2 === 0 ? s * 1.05 : s * 0.4;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.28, 0, Math.PI * 2); ctx.fill();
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
  pulse = 0
) {
  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.28;

  // Ambient aura for allocated, available, hovered, or selected nodes
  if (state === 'allocated' || state === 'available' || hovered || selected) {
    const glowR = radius * (node.tier === 'keystone' ? 1.9 : 1.7);
    const glowCol = state === 'allocated' ? wingColor : state === 'available' ? '#f5d26a' : '#ffffff';
    const g = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, glowR);
    g.addColorStop(0, glowCol + (state === 'allocated' ? '66' : '48'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, glowR, 0, Math.PI * 2); ctx.fill();
  }

  // Outer ornate frame
  const outerRim =
    hovered || selected
      ? '#fff5cf'
      : state === 'allocated'
      ? '#f5d26a'
      : state === 'available'
      ? (pulse > 0 ? '#fde68a' : '#b89448')
      : '#4a5266';

  if (node.tier === 'keystone') {
    // Iconic octagonal spiked PoE Keystone medallion
    octagonPath(ctx, cx, cy, radius + 4.5);
    ctx.fillStyle = '#0c0f16';
    ctx.fill();
    ctx.strokeStyle = outerRim;
    ctx.lineWidth = hovered || selected ? 3.2 : 2.4;
    ctx.stroke();

    // Inner beveled gold socket
    octagonPath(ctx, cx, cy, radius);
    const bg = ctx.createRadialGradient(cx - radius * 0.25, cy - radius * 0.25, 2, cx, cy, radius);
    if (state === 'allocated') {
      bg.addColorStop(0, wingColor + '55');
      bg.addColorStop(1, '#12151f');
    } else {
      bg.addColorStop(0, '#232a3c');
      bg.addColorStop(1, '#0d1018');
    }
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = state === 'allocated' ? wingColor : '#695638';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Corner filigree ticks
    ctx.strokeStyle = outerRim;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (radius + 1), cy + Math.sin(a) * (radius + 1));
      ctx.lineTo(cx + Math.cos(a) * (radius + 7), cy + Math.sin(a) * (radius + 7));
      ctx.stroke();
    }
  } else {
    // Origin / Notable gilded circular medallion
    ctx.beginPath(); ctx.arc(cx, cy, radius + 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#0b0e15';
    ctx.fill();
    ctx.strokeStyle = outerRim;
    ctx.lineWidth = node.tier === 'origin' || hovered || selected ? 2.8 : 2.0;
    ctx.stroke();

    const bg = ctx.createRadialGradient(cx - radius * 0.25, cy - radius * 0.25, 1, cx, cy, radius);
    if (state === 'allocated') {
      bg.addColorStop(0, wingColor + '55');
      bg.addColorStop(1, '#131722');
    } else {
      bg.addColorStop(0, '#252c40');
      bg.addColorStop(1, '#0e121c');
    }
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();

    if (node.tier === 'origin') {
      ctx.strokeStyle = '#e0b96a';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (radius + 2), cy + Math.sin(a) * (radius + 2));
        ctx.lineTo(cx + Math.cos(a) * (radius + 6.5), cy + Math.sin(a) * (radius + 6.5));
        ctx.stroke();
      }
    }
  }

  // Bespoke emblem icon inside
  const iconMain = state === 'allocated' ? wingColor : state === 'available' ? '#f5df9c' : '#8590a8';
  const iconAcc = state === 'allocated' ? '#fff7dc' : state === 'available' ? wingColor : '#cbd5e1';
  drawPassiveIcon(ctx, node.icon, cx, cy, radius, iconMain, iconAcc);

  ctx.restore();
}
