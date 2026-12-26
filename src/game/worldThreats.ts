import { Enemy, JumpscareKind, MapDef, MapModifier, OpThreatKind, TerritoryId, WorldHazard } from './types';

export interface ThreatScale {
  hpMult: number;
  dmgMult: number;
  effectiveLv: number;
}

export function getMapThreatScale(mapDef: MapDef, progressionBonus = 0): ThreatScale {
  const lv = Math.max(1, mapDef.levelRange[1]);
  const order = Math.max(0, mapDef.order ?? 0);
  const prog = Math.max(0, progressionBonus);
  const hpMult = 1 + (lv - 1) * 0.28 + Math.pow(Math.max(0, lv - 8), 1.32) * 0.08 + order * 0.045 + prog * 0.04;
  const dmgMult = 1 + (lv - 1) * 0.18 + Math.pow(Math.max(0, lv - 8), 1.2) * 0.045 + order * 0.028 + prog * 0.025;
  return { hpMult, dmgMult, effectiveLv: Math.max(lv, mapDef.bossLevel) };
}

export const OP_THREAT_META: Record<
  OpThreatKind,
  { name: string; hpFactor: number; dmgFactor: number; speed: number; aggro: number; range: number; cd: number; rad: number; mods: string[] }
> = {
  skinwalker: {
    name: 'Hollow Skinwalker',
    hpFactor: 8.2,
    dmgFactor: 2.35,
    speed: 78,
    aggro: 260,
    range: 24,
    cd: 0.95,
    rad: 13,
    mods: ['OP Threat', 'Shapeshifter', 'Silence • Blind']
  },
  wendigo: {
    name: 'Starving Wendigo',
    hpFactor: 10.2,
    dmgFactor: 2.6,
    speed: 82,
    aggro: 280,
    range: 28,
    cd: 0.92,
    rad: 15,
    mods: ['OP Threat', 'Blood Leech', 'No Heal • Slow']
  },
  weeping_statue: {
    name: 'Weeping Stone Horror',
    hpFactor: 11.4,
    dmgFactor: 3.1,
    speed: 148,
    aggro: 320,
    range: 26,
    cd: 0.85,
    rad: 14,
    mods: ['OP Threat', 'Don\'t Blink', 'Lethal Ambush']
  },
  night_crawler: {
    name: 'Crimson Night-Crawler',
    hpFactor: 9.5,
    dmgFactor: 2.45,
    speed: 72,
    aggro: 250,
    range: 26,
    cd: 1.0,
    rad: 14,
    mods: ['OP Threat', 'Burrower', 'Bone Nova • Poison']
  },
  mirror_clone: {
    name: 'Dread Doppelgänger',
    hpFactor: 7.4,
    dmgFactor: 2.25,
    speed: 84,
    aggro: 310,
    range: 140,
    cd: 1.05,
    rad: 11,
    mods: ['OP Threat', 'Reflection', 'Volley • Blink']
  }
};

export function makeOpThreatEntity(
  id: number,
  kind: OpThreatKind,
  x: number,
  y: number,
  tid: TerritoryId,
  mapDef: MapDef,
  modifier: MapModifier,
  rng: () => number = Math.random,
  progressionBonus = 0
): Enemy {
  const m = OP_THREAT_META[kind];
  const sc = getMapThreatScale(mapDef, progressionBonus);
  const maxHp = Math.round(76 * sc.hpMult * m.hpFactor * modifier.monsterHpMult);
  const damage = Math.round(14 * sc.dmgMult * m.dmgFactor * modifier.monsterDmgMult);
  return {
    id,
    archetype: kind === 'weeping_statue' ? 'arcane_sentinel' : kind === 'night_crawler' ? 'void_stalker' : 'ashen_wraith',
    name: m.name,
    level: sc.effectiveLv + 2,
    rarity: 'miniboss',
    mods: [...m.mods],
    territory: tid,
    x,
    y,
    vx: 0,
    vy: 0,
    homeX: x,
    homeY: y,
    hp: maxHp,
    maxHp,
    damage,
    speed: m.speed,
    radius: m.rad,
    aggroRange: m.aggro,
    attackRange: m.range,
    attackCooldown: m.cd,
    attackTimer: rng() * 0.4,
    behavior: kind === 'mirror_clone' ? 'ranged' : 'charge',
    opThreatKind: kind,
    disguised: kind === 'skinwalker',
    burrowed: kind === 'night_crawler',
    frozenByGaze: kind === 'weeping_statue',
    ghostAlerted: kind === 'mirror_clone',
    phaseTimer: 1.6 + rng() * 1.4,
    animTimer: rng() * 6,
    hitFlash: 0,
    chillTimer: 0,
    igniteTimer: 0,
    igniteDps: 0,
    shockTimer: 0,
    facing: 1,
    aiStateTimer: rng() * 2
  };
}

// ================= ZERO-SHADOWBLUR PSEUDO-3D SCARY RENDERERS =================
export function renderOpThreatEntity(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  dx: number,
  dy: number,
  time: number
) {
  const kind = e.opThreatKind;
  if (!kind) return;
  ctx.save();
  if (e.hitFlash > 0) ctx.filter = 'brightness(2.4)';

  if (kind === 'skinwalker') {
    if (e.disguised) {
      // Looks like an innocent pale wilderness stag/rabbit until player gets close!
      const breath = 1 + Math.sin(time * 3 + e.id) * 0.04;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(dx, dy + 2, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.translate(dx, dy);
      ctx.scale(e.facing < 0 ? -1 : 1, breath);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.ellipse(0, -6, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.arc(6, -12, 3.8, 0, Math.PI * 2); ctx.fill();
      // Subtle wrongness: tiny twitching dark crimson eyes!
      if (Math.sin(time * 9 + e.id) > 0.72) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(6.5, -13, 2, 1.5);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(7, -13, 1.4, 1.4);
      }
      ctx.restore();
      return;
    }
    // Revealed stretched gaunt pale horror with unhinged crimson maw!
    const jitter = Math.sin(time * 26 + e.id) * 1.4;
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath(); ctx.ellipse(dx, dy + 3, 12, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(dx + jitter, dy);
    ctx.scale(e.facing < 0 ? -1 : 1, 1);
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-4, 0); ctx.lineTo(-7, -16);
    ctx.moveTo(4, 0); ctx.lineTo(7, -16);
    ctx.moveTo(-5, -20); ctx.lineTo(-14, -8 + Math.sin(time * 12) * 3);
    ctx.moveTo(5, -20); ctx.lineTo(15, -7 - Math.sin(time * 12) * 3);
    ctx.stroke();
    ctx.fillStyle = '#1e1b24';
    ctx.beginPath(); ctx.ellipse(0, -17, 7, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.ellipse(0, -29, 6.2, 8.5, 0, 0, Math.PI * 2); ctx.fill();
    // Unhinged screaming black maw + glowing red eyes
    ctx.fillStyle = '#450a0a';
    ctx.beginPath(); ctx.ellipse(0, -24, 3.6, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff1f44';
    ctx.fillRect(-3.5, -33, 2.2, 2.4); ctx.fillRect(1.5, -33, 2.2, 2.4);
  } else if (kind === 'wendigo') {
    const hover = Math.sin(time * 4 + e.id) * 1.8;
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath(); ctx.ellipse(dx, dy + 4, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(dx, dy + hover);
    ctx.scale(e.facing < 0 ? -1 : 1, 1);
    // Tall gnarled antlers
    ctx.strokeStyle = '#3f3f46'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-3, -32); ctx.lineTo(-14, -44); ctx.moveTo(-9, -39); ctx.lineTo(-7, -47);
    ctx.moveTo(3, -32); ctx.lineTo(14, -44); ctx.moveTo(9, -39); ctx.lineTo(7, -47);
    ctx.stroke();
    // Gaunt frost-blood torso
    ctx.fillStyle = '#18181b';
    ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(-7, -26); ctx.lineTo(7, -26); ctx.lineTo(9, 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-4, -18); ctx.lineTo(4, -18); ctx.moveTo(-4, -13); ctx.lineTo(4, -13); ctx.stroke();
    // Pale stag skull head + dripping blood jaw
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath(); ctx.moveTo(-6, -32); ctx.lineTo(6, -32); ctx.lineTo(4, -21); ctx.lineTo(-4, -21); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-3.8, -30, 2.5, 2.5); ctx.fillRect(1.5, -30, 2.5, 2.5);
    ctx.fillRect(-1.5, -21, 3, 4);
  } else if (kind === 'weeping_statue') {
    const frozen = !!e.frozenByGaze;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.ellipse(dx, dy + 4, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(dx, dy);
    // Cracked marble pedestal & draped stone angel
    ctx.fillStyle = frozen ? '#64748b' : '#475569';
    ctx.fillRect(-10, -4, 20, 6);
    // Stone wings (spread wide when NOT watched!)
    ctx.fillStyle = frozen ? '#475569' : '#334155';
    const wSpread = frozen ? 11 : 22;
    ctx.beginPath();
    ctx.moveTo(0, -18); ctx.lineTo(-wSpread, -29); ctx.lineTo(-wSpread + 4, -8); ctx.closePath();
    ctx.moveTo(0, -18); ctx.lineTo(wSpread, -29); ctx.lineTo(wSpread - 4, -8); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = frozen ? '#94a3b8' : '#64748b';
    ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(-6, -24); ctx.lineTo(6, -24); ctx.lineTo(7, -2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -29, 6.2, 0, Math.PI * 2); ctx.fill();
    if (!frozen) {
      // Glowing crimson weeping tears & screaming cracks when sprinting!
      ctx.fillStyle = '#ff1f44';
      ctx.fillRect(-3, -31, 2, 7); ctx.fillRect(1.5, -31, 2, 7);
      ctx.fillStyle = '#09090b';
      ctx.beginPath(); ctx.ellipse(0, -25, 2.8, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-3, -30); ctx.lineTo(3, -30); ctx.stroke();
    }
  } else if (kind === 'night_crawler') {
    if (e.burrowed) {
      // Subtle trembling dark soil fissure
      const p = 0.45 + Math.sin(time * 10 + e.id) * 0.25;
      ctx.fillStyle = `rgba(20, 8, 16, ${p.toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(dx, dy, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(239, 68, 68, ${(p * 0.7).toFixed(2)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(dx - 8, dy); ctx.lineTo(dx - 2, dy - 3); ctx.lineTo(dx + 4, dy + 2); ctx.lineTo(dx + 9, dy - 1); ctx.stroke();
      ctx.restore();
      return;
    }
    // Erupted Crimson Multi-Fanged Centipede Horror
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.ellipse(dx, dy + 3, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(dx, dy);
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(Math.sin(time * 12) * 8, -14, 0, -28); ctx.stroke();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const ly = -4 - i * 6;
      ctx.beginPath(); ctx.moveTo(-5, ly); ctx.lineTo(-14, ly - 3); ctx.moveTo(5, ly); ctx.lineTo(14, ly - 3); ctx.stroke();
    }
    ctx.fillStyle = '#0f050a';
    ctx.beginPath(); ctx.arc(0, -30, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef2f2';
    for (let f = -5; f <= 5; f += 3.3) {
      ctx.beginPath(); ctx.moveTo(f, -24); ctx.lineTo(f + 1.4, -20); ctx.lineTo(f + 2.8, -24); ctx.fill();
    }
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-4, -33, 2.5, 2); ctx.fillRect(1.5, -33, 2.5, 2);
  } else {
    // Dread Doppelgänger (Mirror Clone)
    const aura = ctx.createRadialGradient(dx, dy - 12, 2, dx, dy - 12, 22);
    aura.addColorStop(0, 'rgba(239, 68, 68, 0.42)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(dx, dy - 12, 22, 0, Math.PI * 2); ctx.fill();
    ctx.translate(dx, dy);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-5, -18, 10, 18);
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath(); ctx.moveTo(-5, -16); ctx.lineTo(-12, -2); ctx.lineTo(-4, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#18181b';
    ctx.beginPath(); ctx.arc(0, -21, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff2a55';
    ctx.fillRect(-3, -22, 2, 2); ctx.fillRect(1, -22, 2, 2);
  }
  ctx.restore();
}

export function renderExtraWorldHazard(
  ctx: CanvasRenderingContext2D,
  h: WorldHazard,
  cx: number,
  cy: number,
  time: number,
  playerX: number,
  playerY: number
) {
  const sx = Math.round(h.x - cx);
  const sy = Math.round(h.y - cy);
  ctx.save();
  if (h.kind === 'cursed_mirror') {
    const broken = h.cooldown > 0;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.ellipse(sx, sy - 16, 10, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = broken ? '#09090b' : '#1e293b';
    ctx.beginPath(); ctx.ellipse(sx, sy - 16, 7.5, 13, 0, 0, Math.PI * 2); ctx.fill();
    if (!broken) {
      // Sinister glowing figure staring out from inside the glass
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath(); ctx.ellipse(sx, sy - 17, 4, 8, 0, 0, Math.PI * 2); ctx.fill();
      if (Math.sin(time * 4 + h.id) > 0.1) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(sx - 3, sy - 20, 2, 2); ctx.fillRect(sx + 1, sy - 20, 2, 2);
      }
    } else {
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx - 5, sy - 24); ctx.lineTo(sx, sy - 14); ctx.lineTo(sx + 5, sy - 8); ctx.stroke();
    }
  } else if (h.kind === 'soul_gallows') {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Timber gallows post & crossbar
    ctx.fillStyle = '#292524';
    ctx.fillRect(sx - 2, sy - 34, 4, 36);
    ctx.fillRect(sx - 2, sy - 34, 18, 3);
    // Hanging iron skull lantern
    const sway = Math.sin(time * 3.5 + h.id) * 2.5;
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx + 13, sy - 31); ctx.lineTo(sx + 13 + sway, sy - 20); ctx.stroke();
    ctx.fillStyle = h.active ? '#ff1f44' : '#cbd5e1';
    ctx.beginPath(); ctx.arc(sx + 13 + sway, sy - 18, 4.2, 0, Math.PI * 2); ctx.fill();
    if (h.active) {
      const px = Math.round(playerX - cx);
      const py = Math.round(playerY - 8 - cy);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath(); ctx.moveTo(sx + 13 + sway, sy - 18); ctx.lineTo(px, py); ctx.stroke();
      ctx.setLineDash([]);
    }
  } else if (h.kind === 'void_fissure') {
    const pulse = 0.55 + Math.sin(time * 5.2 + h.id) * 0.35;
    ctx.fillStyle = '#090312';
    ctx.beginPath(); ctx.ellipse(sx, sy, 20, 9, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = h.active ? '#ff3d00' : `rgba(192, 132, 252, ${pulse.toFixed(2)})`;
    ctx.lineWidth = h.active ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.moveTo(sx - 18, sy - 2); ctx.lineTo(sx - 6, sy + 4); ctx.lineTo(sx + 5, sy - 4); ctx.lineTo(sx + 18, sy + 2);
    ctx.stroke();
    if (h.active) {
      ctx.fillStyle = 'rgba(168, 85, 247, 0.34)';
      ctx.fillRect(sx - 14, sy - 58, 28, 58);
    }
  }
  ctx.restore();
}

// ================= FULL-SCREEN PROCEDURAL JUMPSCARE VISAGE =================
export function drawJumpscareVisage(canvas: HTMLCanvasElement, kind: JumpscareKind, progress: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const p = Math.max(0, Math.min(1, progress));
  const zoom = 0.65 + p * 0.85;
  const shakeX = (Math.random() - 0.5) * 28 * (1 - p * 0.4);
  const shakeY = (Math.random() - 0.5) * 22 * (1 - p * 0.4);

  // Strobe crimson-black background
  ctx.fillStyle = Math.random() < 0.22 ? '#2b0209' : '#030206';
  ctx.fillRect(0, 0, w, h);

  // Radial blood vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.08, w / 2, h / 2, Math.max(w, h) * 0.62);
  vg.addColorStop(0, 'rgba(180, 12, 34, 0.12)');
  vg.addColorStop(1, 'rgba(0, 0, 0, 0.96)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2 + shakeX, h / 2 + shakeY);
  ctx.scale(zoom, zoom);
  const s = Math.min(w, h) * 0.36;

  // Distorted outer shadow halo
  ctx.fillStyle = 'rgba(220, 20, 50, 0.22)';
  ctx.beginPath(); ctx.ellipse(0, 0, s * 1.15, s * 1.35, 0, 0, Math.PI * 2); ctx.fill();

  if (kind === 'wendigo_skull') {
    ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = s * 0.09;
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.6); ctx.lineTo(-s * 1.25, -s * 1.35);
    ctx.moveTo(s * 0.3, -s * 0.6); ctx.lineTo(s * 1.25, -s * 1.35);
    ctx.stroke();
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.moveTo(-s * 0.55, -s * 0.65); ctx.lineTo(s * 0.55, -s * 0.65); ctx.lineTo(s * 0.3, s * 0.85); ctx.lineTo(-s * 0.3, s * 0.85); ctx.closePath(); ctx.fill();
  } else if (kind === 'weeping_face') {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.72, s * 0.98, 0, 0, Math.PI * 2); ctx.fill();
    // Pouring blood tears
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-s * 0.42, -s * 0.2, s * 0.16, s * 1.25);
    ctx.fillRect(s * 0.26, -s * 0.2, s * 0.16, s * 1.25);
  } else if (kind === 'mirror_phantom') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.78, s * 1.05, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = s * 0.05;
    ctx.beginPath(); ctx.moveTo(-s * 0.85, -s * 0.75); ctx.lineTo(s * 0.1, 0); ctx.lineTo(s * 0.9, s * 0.65); ctx.stroke();
  } else {
    ctx.fillStyle = kind === 'shadow_wraith' ? '#111827' : '#e5e7eb';
    ctx.beginPath(); ctx.ellipse(0, -s * 0.1, s * 0.78, s * 0.92, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Hollow screaming eye sockets + blazing red pupils
  ctx.fillStyle = '#030206';
  ctx.beginPath(); ctx.ellipse(-s * 0.32, -s * 0.22, s * 0.22, s * 0.28, 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(s * 0.32, -s * 0.22, s * 0.22, s * 0.28, -0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = Math.random() < 0.35 ? '#ffffff' : '#ff1e42';
  ctx.beginPath(); ctx.arc(-s * 0.32, -s * 0.22, s * 0.085, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.32, -s * 0.22, s * 0.085, 0, Math.PI * 2); ctx.fill();

  // Giant unhinged jagged-fang maw
  ctx.fillStyle = '#030206';
  ctx.beginPath(); ctx.ellipse(0, s * 0.44, s * 0.46, s * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  for (let i = -3; i <= 3; i++) {
    const fx = i * s * 0.11;
    ctx.beginPath(); ctx.moveTo(fx - s * 0.04, s * 0.07); ctx.lineTo(fx, s * 0.32); ctx.lineTo(fx + s * 0.04, s * 0.07); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx - s * 0.04, s * 0.8); ctx.lineTo(fx, s * 0.56); ctx.lineTo(fx + s * 0.04, s * 0.8); ctx.fill();
  }
  ctx.restore();

  // Horizontal VHS glitch bars
  for (let b = 0; b < 5; b++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255, 20, 60, 0.25)' : 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, Math.random() * h, w, 2 + Math.random() * 8);
  }
}
