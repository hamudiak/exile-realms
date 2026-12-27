import { Enemy, JumpscareKind, MapDef, MapModifier, OpThreatKind, TerritoryId, WorldHazard, WorldHazardKind } from './types';

export interface ThreatScale {
  hpMult: number;
  dmgMult: number;
  speedMult: number;
  cdMult: number;
  effectiveLv: number;
}

export function getMapThreatScale(mapDef: MapDef, progressionBonus = 0): ThreatScale {
  const lv = Math.max(1, mapDef.levelRange[1]);
  const order = Math.max(0, mapDef.order ?? 0);
  const prog = Math.max(0, progressionBonus);
  // Difficulty Buff: tougher world threats, OP encounters, night threats & hazards across all 180 maps
  const hpMult = (1 + (lv - 1) * 0.36 + Math.pow(Math.max(0, lv - 5), 1.44) * 0.12 + order * 0.06 + prog * 0.05) * 1.55;
  const dmgMult = (1 + (lv - 1) * 0.24 + Math.pow(Math.max(0, lv - 5), 1.28) * 0.065 + order * 0.038 + prog * 0.03) * 1.40;
  const speedMult = 1 + Math.min(0.45, Math.max(0, lv - 8) * 0.0065);
  const cdMult = Math.max(0.66, 1 - Math.max(0, lv - 8) * 0.0045);
  return { hpMult, dmgMult, speedMult, cdMult, effectiveLv: Math.max(lv, mapDef.bossLevel) };
}

export interface BiomeHazardProfile {
  primary: WorldHazardKind;
  secondary: WorldHazardKind;
  count: number;
  themeLabel: string;
}

export function getMapBiomeHazards(mapDef: MapDef): BiomeHazardProfile {
  const id = mapDef.id;
  const name = mapDef.name ?? '';
  const count = Math.min(20, 12 + Math.floor((mapDef.order ?? 0) / 22));

  // Sandy / Desert maps — Moving Quicksand (slows to walk & swallows in 10s!)
  if (
    id === 'tl2_mana_wastes' ||
    id === 'tl2_estherian_steppes' ||
    id === 'mc_end_barrens' ||
    (mapDef.saga === 'atlas_shaper' && /Atoll|Sunlit|Causeway|Promenade/i.test(name))
  ) {
    return {
      primary: 'quicksand',
      secondary: id === 'mc_end_barrens' ? 'gravity_anomaly' : 'lava_vent',
      count,
      themeLabel: id === 'mc_end_barrens' ? 'Moving Sands & Gravity Rifts' : 'Moving Sands & Magma Vents'
    };
  }

  // Celestial / Eternal / Void / End Citadel / Black Palace / Netherim Spire
  if (
    mapDef.saga === 'celestial_rift' ||
    mapDef.saga === 'eternal_void' ||
    mapDef.saga === 'void' ||
    id === 'mc_end_citadel' ||
    id === 'tl1_black_palace' ||
    id === 'tl3_netherim_spire'
  ) {
    return {
      primary: 'gravity_anomaly',
      secondary: 'void_fissure',
      count,
      themeLabel: 'Gravity Anomalies & Void Fissures'
    };
  }

  // Deep Dark / Crypts / Warped Forest / Cursed Docks
  if (
    id === 'mc_deep_dark' ||
    id === 'tl1_crypt_depths' ||
    id === 'mc_warped_forest' ||
    id === 'tl3_cursed_docks'
  ) {
    return {
      primary: 'sculk_shrieker',
      secondary: 'toxic_bog',
      count,
      themeLabel: 'Sculk Shriekers & Toxic Bogs'
    };
  }

  // Volcanic / Lava realms
  if (mapDef.riverStyle === 'lava' || mapDef.bossMusic === 'volcanic' || mapDef.saga === 'nether_dominion') {
    return {
      primary: 'lava_vent',
      secondary: 'void_fissure',
      count,
      themeLabel: 'Lava Vents & Magma Fissures'
    };
  }

  // Glacial / Abyssal Depths
  if (mapDef.bossMusic === 'glacial' || mapDef.saga === 'abyssal_depths') {
    return {
      primary: 'ice_geyser',
      secondary: 'sculk_shrieker',
      count,
      themeLabel: 'Ice Geysers & Frost Shriekers'
    };
  }

  // Swamp / Bog / Lush / Hyvid / Caverns
  if (
    id === 'tl2_grunnheim_bog' ||
    id === 'tl1_tumbling_caverns' ||
    id === 'tl3_hyvid_caverns' ||
    id === 'mc_lush_caves'
  ) {
    return {
      primary: 'toxic_bog',
      secondary: 'thorns_snare',
      count,
      themeLabel: 'Toxic Bogs & Snaring Thorns'
    };
  }

  // Clockwork / Mines / Fortress / Aether / Atlas Citadels
  if (
    id === 'tl1_ember_mines' ||
    id === 'tl1_dwarven_fortress' ||
    id === 'tl2_clockwork_core' ||
    id === 'mc_aether_skies' ||
    (mapDef.saga === 'atlas_shaper' && /Citadel|Spire|Rampart/i.test(name))
  ) {
    return {
      primary: 'lightning_pylon',
      secondary: id === 'mc_aether_skies' ? 'gravity_anomaly' : 'lava_vent',
      count,
      themeLabel: id === 'mc_aether_skies' ? 'Arc Pylons & Gravity Rifts' : 'Lightning Pylons & Steam Vents'
    };
  }

  // Woodland / Plains / Frontier / Remaining realms
  return {
    primary: 'thorns_snare',
    secondary: 'toxic_bog',
    count,
    themeLabel: 'Briar Snares & Blight Bogs'
  };
}

export function isGroundLayerHazard(kind: WorldHazardKind): boolean {
  return (
    kind === 'abyss_maw' ||
    kind === 'lava_vent' ||
    kind === 'quicksand' ||
    kind === 'ice_geyser' ||
    kind === 'toxic_bog' ||
    kind === 'thorns_snare' ||
    kind === 'gravity_anomaly'
  );
}

export function getHazardEpochCycle(kind: WorldHazardKind): number {
  if (kind === 'lava_vent') return 8.0;
  if (kind === 'lightning_pylon') return 6.5;
  if (kind === 'gravity_anomaly') return 7.5;
  return 0;
}

export function getBiomeHazardEpochPhase(
  h: Pick<WorldHazard, 'id' | 'kind'>,
  epochSec: number
): { cycleIndex: number; phase: number; stage: 'dormant' | 'warning' | 'active' } {
  const period = getHazardEpochCycle(h.kind);
  if (period <= 0) return { cycleIndex: 0, phase: 0, stage: 'dormant' };
  const t = epochSec + h.id * 1.73;
  const cycleIndex = Math.floor(t / period);
  const phase = (t - cycleIndex * period) / period; // 0..1
  if (h.kind === 'lava_vent') {
    return { cycleIndex, phase, stage: phase < 0.48 ? 'dormant' : phase < 0.7 ? 'warning' : 'active' };
  }
  if (h.kind === 'lightning_pylon') {
    return { cycleIndex, phase, stage: phase < 0.56 ? 'dormant' : phase < 0.86 ? 'warning' : 'active' };
  }
  // gravity_anomaly
  return { cycleIndex, phase, stage: phase < 0.44 ? 'dormant' : phase < 0.82 ? 'warning' : 'active' };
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
    speed: Math.round(m.speed * sc.speedMult),
    radius: m.rad,
    aggroRange: m.aggro,
    attackRange: m.range,
    attackCooldown: +(m.cd * sc.cdMult).toFixed(2),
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

export function renderGroundBiomeHazard(
  ctx: CanvasRenderingContext2D,
  h: WorldHazard,
  cx: number,
  cy: number,
  time: number,
  epochSec: number
) {
  const sx = Math.round(h.x - cx);
  const sy = Math.round(h.y - cy);
  const rx = h.radius;
  const ry = Math.round(h.radius * 0.72);
  ctx.save();

  if (h.kind === 'quicksand') {
    // Sun-baked moving sand depression with swirling vortex rings & floating grit
    ctx.fillStyle = 'rgba(138, 96, 46, 0.72)';
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(92, 60, 26, 0.75)';
    ctx.beginPath(); ctx.ellipse(sx, sy, rx * 0.74, ry * 0.74, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(54, 33, 12, 0.85)';
    ctx.beginPath(); ctx.ellipse(sx, sy, rx * 0.42, ry * 0.42, 0, 0, Math.PI * 2); ctx.fill();

    // Animated inward spiral ripples
    ctx.strokeStyle = 'rgba(245, 208, 138, 0.58)';
    ctx.lineWidth = 1.6;
    for (let r = 0; r < 3; r++) {
      const k = ((time * 0.45 + r / 3 + h.id * 0.13) % 1);
      const scale = 1 - k * 0.82;
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.75;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx * scale, ry * scale, 0, time * 1.4 + r * 2.1, time * 1.4 + r * 2.1 + Math.PI * 1.25);
      ctx.stroke();
    }
    // Outer soft warning lip + swirling sand grains
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = '#d9a452';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fde68a';
    for (let g = 0; g < 6; g++) {
      const a = time * (1.2 + (g % 3) * 0.35) + g * 1.05 + h.id;
      const gr = rx * (0.25 + ((g * 0.17 + time * 0.08) % 0.65));
      ctx.fillRect(sx + Math.cos(a) * gr - 1, sy + Math.sin(a) * gr * 0.72 - 1, 2, 2);
    }
  } else if (h.kind === 'lava_vent') {
    const ep = getBiomeHazardEpochPhase(h, epochSec);
    // Basalt scorched crater ring
    ctx.fillStyle = '#24110f';
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ep.stage === 'active' ? '#ff9800' : ep.stage === 'warning' ? '#ef4444' : '#572a20';
    ctx.lineWidth = ep.stage === 'active' ? 2.6 : 1.5;
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();

    if (ep.stage === 'dormant') {
      // Cooling dark magma cracks with faint ember heartbeat
      const glow = 0.32 + Math.sin(time * 3.5 + h.id) * 0.16;
      ctx.strokeStyle = `rgba(249, 115, 22, ${glow.toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx - rx * 0.65, sy - 4); ctx.lineTo(sx - 6, sy + 5); ctx.lineTo(sx + rx * 0.55, sy - 6);
      ctx.moveTo(sx - 4, sy - ry * 0.6); ctx.lineTo(sx + 6, sy + ry * 0.58);
      ctx.stroke();
    } else if (ep.stage === 'warning') {
      // Boiling amber warning pulse expanding outward
      const wFrac = (ep.phase - 0.48) / 0.22;
      ctx.fillStyle = `rgba(255, 87, 34, ${(0.22 + wFrac * 0.34).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(sx, sy, rx * (0.35 + wFrac * 0.65), ry * (0.35 + wFrac * 0.65), 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.ellipse(sx, sy, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // Full scorching magma eruption floor!
      ctx.fillStyle = 'rgba(220, 38, 38, 0.85)';
      ctx.beginPath(); ctx.ellipse(sx, sy, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.9)';
      ctx.beginPath(); ctx.ellipse(sx, sy, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      const pulse = 0.75 + Math.sin(time * 18 + h.id) * 0.25;
      ctx.fillStyle = `rgba(254, 240, 138, ${pulse.toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(sx, sy, rx * 0.38, ry * 0.38, 0, 0, Math.PI * 2); ctx.fill();
      // Rising fire bubbles
      for (let b = 0; b < 5; b++) {
        const ang = b * 1.25 + time * 2.1 + h.id;
        const br = rx * (0.2 + ((b * 0.23 + time * 0.4) % 0.6));
        const by = ((time * 28 + b * 11) % 24);
        ctx.fillStyle = b % 2 === 0 ? '#fef08a' : '#fb923c';
        ctx.fillRect(sx + Math.cos(ang) * br - 1.5, sy + Math.sin(ang) * br * 0.72 - by, 3, 3);
      }
    }
  } else if (h.kind === 'ice_geyser') {
    // Cracked frost patch that erupts in jagged ice crystals when stepped on
    ctx.fillStyle = h.active ? 'rgba(56, 189, 248, 0.56)' : 'rgba(125, 211, 252, 0.26)';
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = h.active ? '#e0f2fe' : '#38bdf8';
    ctx.lineWidth = h.active ? 2.2 : 1.2;
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    // Fracture lines
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.75)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + h.id * 0.3;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * rx * 0.85, sy + Math.sin(a) * ry * 0.85); ctx.stroke();
    }
    if (h.active) {
      const pct = Math.min(1, h.charge / Math.max(0.01, h.maxCharge));
      ctx.fillStyle = 'rgba(224, 242, 254, 0.8)';
      ctx.beginPath(); ctx.ellipse(sx, sy, rx * pct, ry * pct, 0, 0, Math.PI * 2); ctx.fill();
      if (pct > 0.7) {
        // Rising crystal spikes right before eruption
        ctx.fillStyle = '#bae6fd';
        for (let s = -2; s <= 2; s++) {
          const spikeH = 12 + (pct - 0.7) * 90;
          ctx.beginPath();
          ctx.moveTo(sx + s * 9 - 4, sy + 2);
          ctx.lineTo(sx + s * 9, sy - spikeH);
          ctx.lineTo(sx + s * 9 + 4, sy + 2);
          ctx.closePath(); ctx.fill();
        }
      }
    }
  } else if (h.kind === 'toxic_bog') {
    // Acid-emerald bubbling swamp puddle
    ctx.fillStyle = 'rgba(20, 83, 45, 0.78)';
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(34, 197, 94, 0.42)';
    ctx.beginPath(); ctx.ellipse(sx, sy, rx * 0.74, ry * 0.74, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    for (let b = 0; b < 5; b++) {
      const k = (time * 0.9 + b * 0.21 + h.id * 0.17) % 1;
      const bx = sx + Math.sin(b * 2.4 + h.id) * rx * 0.52;
      const by = sy + Math.cos(b * 1.9 + h.id) * ry * 0.48;
      ctx.strokeStyle = `rgba(190, 242, 100, ${(1 - k).toFixed(2)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(bx, by, 1.8 + k * 5.2, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (h.kind === 'thorns_snare') {
    // Coiled dark briar vine snare that lashes inward when stepped on
    ctx.fillStyle = 'rgba(24, 34, 18, 0.55)';
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = h.active ? '#84cc16' : '#365314';
    ctx.lineWidth = h.active ? 2.6 : 1.9;
    const twists = 5;
    for (let i = 0; i < twists; i++) {
      const a0 = (i / twists) * Math.PI * 2 + h.id + (h.active ? Math.sin(time * 14) * 0.18 : 0);
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a0) * rx * 0.96, sy + Math.sin(a0) * ry * 0.96);
      ctx.quadraticCurveTo(
        sx + Math.cos(a0 + 0.55) * rx * 0.4,
        sy + Math.sin(a0 + 0.55) * ry * 0.4,
        sx + Math.cos(a0 + 1.1) * rx * (h.active ? 0.15 : 0.65),
        sy + Math.sin(a0 + 1.1) * ry * (h.active ? 0.15 : 0.65)
      );
      ctx.stroke();
    }
    // Red-tipped thorns
    ctx.fillStyle = h.active ? '#f87171' : '#713f12';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + h.id * 0.5;
      const tr = rx * (h.active ? 0.45 : 0.72);
      ctx.fillRect(sx + Math.cos(a) * tr - 1.5, sy + Math.sin(a) * tr * 0.72 - 1.5, 3, 3);
    }
  } else if (h.kind === 'gravity_anomaly') {
    const ep = getBiomeHazardEpochPhase(h, epochSec);
    // Cosmic spiraling purple-black gravity well
    ctx.fillStyle = ep.stage === 'active' ? 'rgba(88, 28, 135, 0.76)' : 'rgba(24, 10, 46, 0.62)';
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#05020c';
    ctx.beginPath(); ctx.ellipse(sx, sy, rx * 0.34, ry * 0.34, 0, 0, Math.PI * 2); ctx.fill();

    const rings = ep.stage === 'warning' ? 3 : 2;
    for (let r = 0; r < rings; r++) {
      const k = (time * (ep.stage === 'warning' ? 1.3 : 0.6) + r / rings) % 1;
      const sc = ep.stage === 'active' ? k : 1 - k * 0.78;
      ctx.strokeStyle = ep.stage === 'active' ? '#f0abfc' : ep.stage === 'warning' ? '#c084fc' : '#818cf8';
      ctx.lineWidth = ep.stage === 'active' ? 2.6 : 1.4;
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.85;
      ctx.beginPath(); ctx.ellipse(sx, sy, rx * sc, ry * sc, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = ep.stage === 'active' ? '#e879f9' : 'rgba(167, 139, 250, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(sx, sy, rx * 0.38, ry * 0.38, 0, time * 2.5, time * 2.5 + Math.PI * 1.4); ctx.stroke();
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
  playerY: number,
  epochSec = Date.now() / 1000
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
  } else if (h.kind === 'sculk_shrieker') {
    // Deep-dark bone-rimmed sonic shrieker with expanding sound rings
    ctx.fillStyle = 'rgba(0,0,0,0.46)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0c2733';
    ctx.beginPath(); ctx.ellipse(sx, sy - 4, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = h.active ? '#22d3ee' : '#0f766e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy - 4, 12, 8, 0, 0, Math.PI * 2); ctx.stroke();
    // Bone fangs circling the mouth
    ctx.fillStyle = '#cbd5e1';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      ctx.fillRect(sx + Math.cos(a) * 8 - 1.5, sy - 4 + Math.sin(a) * 5 - 3, 3, 5);
    }
    const core = h.active ? '#67e8f9' : '#083344';
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.ellipse(sx, sy - 4, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    if (h.active) {
      const pct = Math.min(1, h.charge / Math.max(0.01, h.maxCharge));
      for (let r = 0; r < 2; r++) {
        const k = (time * 2.2 + r * 0.5) % 1;
        ctx.strokeStyle = `rgba(34, 211, 238, ${((1 - k) * (0.45 + pct * 0.5)).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(sx, sy - 4, 14 + k * h.radius * 0.85, (14 + k * h.radius * 0.85) * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
  } else if (h.kind === 'lightning_pylon') {
    const ep = getBiomeHazardEpochPhase(h, epochSec);
    // Brass Tesla spire charging on epoch cycle
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 12, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    // Warning radius ring when charging/firing
    if (ep.stage !== 'dormant') {
      ctx.strokeStyle = ep.stage === 'active' ? '#fef08a' : 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = ep.stage === 'active' ? 2.4 : 1.4;
      ctx.setLineDash(ep.stage === 'warning' ? [5, 4] : []);
      ctx.beginPath(); ctx.ellipse(sx, sy, h.radius, h.radius * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#475569';
    ctx.fillRect(sx - 6, sy - 8, 12, 10);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(sx - 3, sy - 34, 6, 26);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(sx - 7, sy - 28, 14, 3);
    ctx.fillRect(sx - 6, sy - 20, 12, 3);
    // Glowing top capacitor orb
    const orbCol = ep.stage === 'active' ? '#fef08a' : ep.stage === 'warning' ? '#38bdf8' : '#0ea5e9';
    ctx.fillStyle = orbCol;
    ctx.beginPath(); ctx.arc(sx, sy - 37, ep.stage === 'active' ? 6.5 : 4.5, 0, Math.PI * 2); ctx.fill();
    if (ep.stage === 'warning' || ep.stage === 'active') {
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.4;
      for (let z = 0; z < 3; z++) {
        const a = time * 12 + z * 2.1 + h.id;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 37);
        ctx.lineTo(sx + Math.cos(a) * 10, sy - 37 + Math.sin(a) * 8);
        ctx.lineTo(sx + Math.cos(a + 0.4) * 16, sy - 34 + Math.sin(a + 0.4) * 12);
        ctx.stroke();
      }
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
