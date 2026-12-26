import { Enemy, MapDef, MapModifier, TerritoryId, UltraBossId } from './types';

export interface UltraBossDef {
  id: UltraBossId;
  name: string;
  title: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  signatureAffliction: 'blindness' | 'slowness' | 'nausea' | 'dizziness' | 'no_healing' | 'poison' | 'silenced';
  description: string;
}

export const ULTRA_BOSS_ORDER: UltraBossId[] = [
  'aboleth',
  'arch_hag',
  'blob_annihilation',
  'twin_fiends',
  'medusa',
  'mummy_lord',
  'performer',
  'planetar',
  'slaad_overlord',
  'sphinx'
];

export const ULTRA_BOSS_CATALOG: Record<UltraBossId, UltraBossDef> = {
  aboleth: {
    id: 'aboleth',
    name: 'Aboleth, Mind-Eater',
    title: 'Abyssal Three-Eyed Horror',
    primaryColor: '#4b6b6c',
    secondaryColor: '#1d3238',
    accentColor: '#67e8f9',
    signatureAffliction: 'nausea',
    description: 'Ancient tentacled leviathan that warps reality with psychic fog and drowning waves.'
  },
  arch_hag: {
    id: 'arch_hag',
    name: 'Arch-Hag of the Iron Cauldron',
    title: 'Storm-Coven Sovereign',
    primaryColor: '#475569',
    secondaryColor: '#1e1b4b',
    accentColor: '#a78bfa',
    signatureAffliction: 'silenced',
    description: 'Horned elder witch brewing skull-storms and hexing lightning across the realm.'
  },
  blob_annihilation: {
    id: 'blob_annihilation',
    name: 'Blob of Annihilation',
    title: 'Cosmic Devouring Ooze',
    primaryColor: '#6d28d9',
    secondaryColor: '#2e1065',
    accentColor: '#e879f9',
    signatureAffliction: 'no_healing',
    description: 'A colossal screaming skull-surge of violet entropy that consumes worlds whole.'
  },
  twin_fiends: {
    id: 'twin_fiends',
    name: 'Twin Fiends of the Eclipse',
    title: 'Nightwing Sovereigns',
    primaryColor: '#1e293b',
    secondaryColor: '#0f172a',
    accentColor: '#38bdf8',
    signatureAffliction: 'blindness',
    description: 'Winged starlight succubus and incubus duo striking with eclipsing shadow darts.'
  },
  medusa: {
    id: 'medusa',
    name: 'Medusa, Serpent Sovereign',
    title: 'Obsidian Petrifier',
    primaryColor: '#292524',
    secondaryColor: '#1e3a5f',
    accentColor: '#fbbf24',
    signatureAffliction: 'slowness',
    description: 'Gilded gorgon crowned in writhing venomous vipers whose gaze turns heroes to stone.'
  },
  mummy_lord: {
    id: 'mummy_lord',
    name: 'Mummy Lord, Red Pharaoh',
    title: 'Immortal Tomb Tyrant',
    primaryColor: '#991b1b',
    secondaryColor: '#78350f',
    accentColor: '#fcd34d',
    signatureAffliction: 'poison',
    description: 'Crimson-robed undead pharaoh unleashing locust curses and rotting tomb fire.'
  },
  performer: {
    id: 'performer',
    name: 'Masked Performer, Chaos Maestro',
    title: 'Arcane Trickster Lord',
    primaryColor: '#0f766e',
    secondaryColor: '#3b0764',
    accentColor: '#a3e635',
    signatureAffliction: 'dizziness',
    description: 'Flamboyant planar virtuoso spinning hypnotic blades and chaotic musical rifts.'
  },
  planetar: {
    id: 'planetar',
    name: 'Fallen Planetar, Empyrean',
    title: 'Solar-Flame Archangel',
    primaryColor: '#15803d',
    secondaryColor: '#713f12',
    accentColor: '#fb923c',
    signatureAffliction: 'blindness',
    description: 'Winged emerald-skinned celestial wielding a blazing greatsword of scorching judgment.'
  },
  slaad_overlord: {
    id: 'slaad_overlord',
    name: 'Slaad Overlords, Red & Blue',
    title: 'Outer-Plane Chaos Brutes',
    primaryColor: '#b91c1c',
    secondaryColor: '#0369a1',
    accentColor: '#22d3ee',
    signatureAffliction: 'poison',
    description: 'Dual abyssal frog-aberrations tearing through portals with ferocious claws & venom.'
  },
  sphinx: {
    id: 'sphinx',
    name: 'Gilded Sphinx of Eternity',
    title: 'Celestial Time Guardian',
    primaryColor: '#e2e8f0',
    secondaryColor: '#7c2d12',
    accentColor: '#f59e0b',
    signatureAffliction: 'silenced',
    description: 'Crowned white-maned lion colossus roaring shockwaves that shatter time itself.'
  }
};

export function createUltraMythicalBoss(
  id: number,
  ultraBossId: UltraBossId,
  x: number,
  y: number,
  territory: TerritoryId,
  mapDef: MapDef,
  playerLevel: number,
  modifier: MapModifier
): Enemy {
  const def = ULTRA_BOSS_CATALOG[ultraBossId];
  // Scale directly from Void Boss (boss_azathul) baseline for this map, then DOUBLE HP, ATK & skill stats (2x)!
  const voidBaseLv = Math.max(mapDef.bossLevel + 2, playerLevel + 1) + 2;
  const mapLvDelta = Math.max(0, mapDef.bossLevel - 6);
  const voidHpMult = modifier.monsterHpMult * (1 + mapLvDelta * 0.14 + Math.pow(mapLvDelta, 1.28) * 0.04);
  const voidDmgMult = modifier.monsterDmgMult * (1 + mapLvDelta * 0.09 + Math.pow(mapLvDelta, 1.15) * 0.025);

  const voidBossHp = (98 + voidBaseLv * 24) * 7.8 * 2.7 * voidHpMult;
  const voidBossDmg = (9 + voidBaseLv * 1.4) * 2.0 * 2.7 * voidDmgMult;

  const maxHp = Math.round(voidBossHp * 2.0);
  const damage = Math.round(voidBossDmg * 2.0);

  return {
    id,
    archetype: 'boss_azathul',
    ultraBossId,
    isUltraMythical: true,
    name: def.name,
    level: voidBaseLv + 3,
    rarity: 'elite_boss',
    mods: ['Ultra Mythical', '2× Void Boss Power', '100% Crypton (50–200)'],
    territory,
    x,
    y,
    vx: 0,
    vy: 0,
    homeX: x,
    homeY: y,
    hp: maxHp,
    maxHp,
    damage,
    speed: 62,
    radius: 26,
    aggroRange: 380,
    attackRange: 38,
    attackCooldown: 0.92,
    attackTimer: 0.4,
    behavior: 'boss',
    bossPhaseTimer: 2.0,
    bossPattern: 0,
    animTimer: 0,
    hitFlash: 0,
    chillTimer: 0,
    igniteTimer: 0,
    igniteDps: 0,
    shockTimer: 0,
    facing: 1,
    aiStateTimer: 0
  };
}

// ================= ZERO-SHADOWBLUR PSEUDO-3D ULTRA BOSS RENDERER =================
export function renderUltraMythicalBoss(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  dx: number,
  dy: number,
  time: number
) {
  const uid = e.ultraBossId ?? 'blob_annihilation';
  const def = ULTRA_BOSS_CATALOG[uid];
  const hover = Math.sin(time * 2.8 + e.id) * 4;
  const pulse = 0.85 + Math.sin(time * 5) * 0.15;

  ctx.save();
  // Grounded deep cast shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(dx, dy + 6, 30, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing Volcanic Crypton Rune Halo underneath boss
  ctx.strokeStyle = '#ff6a1a';
  ctx.lineWidth = 2.6;
  ctx.globalAlpha = 0.78 * pulse;
  ctx.beginPath();
  ctx.ellipse(dx, dy + 4, 34, 17, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = def.accentColor;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.ellipse(dx, dy + 4, 41, 21, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Translucent radial aura (no shadowBlur!)
  const aura = ctx.createRadialGradient(dx, dy - 18 + hover, 4, dx, dy - 18 + hover, 48);
  aura.addColorStop(0, def.accentColor + '55');
  aura.addColorStop(0.55, def.primaryColor + '33');
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(dx, dy - 18 + hover, 48, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(dx, dy - 16 + hover);
  if (e.facing < 0) ctx.scale(-1, 1);
  if (e.hitFlash > 0) ctx.filter = 'brightness(2.2)';

  switch (uid) {
    case 'aboleth': {
      // Writhe tentacles behind
      ctx.strokeStyle = '#2d4a4c';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const w = Math.sin(time * 4.5 + i * 1.4) * 9;
        ctx.beginPath();
        ctx.moveTo(i * 6, -4);
        ctx.quadraticCurveTo(i * 15, -24 + w, i * 18 + w * 0.6, -34);
        ctx.stroke();
      }
      // 3D bulbous pale-teal body
      const bg = ctx.createRadialGradient(-4, -8, 3, 0, 0, 24);
      bg.addColorStop(0, '#9dbeb9');
      bg.addColorStop(0.65, '#486a6b');
      bg.addColorStop(1, '#182b30');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(0, 0, 20, 22, 0, 0, Math.PI * 2); ctx.fill();
      // Signature 3 vertical glowing cyan eyes
      for (const ey of [-12, -5, 2]) {
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(0, ey, 5.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#67e8f9'; ctx.beginPath(); ctx.arc(0, ey, 2.1, 0, Math.PI * 2); ctx.fill();
      }
      // Fanged maw
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(0, 11, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      for (let t = -7; t <= 7; t += 4.5) {
        ctx.beginPath(); ctx.moveTo(t, 7); ctx.lineTo(t + 2, 12); ctx.lineTo(t + 4, 7); ctx.fill();
      }
      break;
    }
    case 'arch_hag': {
      // Storm cauldron below
      ctx.fillStyle = '#18181b';
      ctx.beginPath(); ctx.ellipse(0, 14, 17, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a78bfa';
      ctx.beginPath(); ctx.ellipse(0, 9, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      // Cloaked hunched witch
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.moveTo(-16, 12); ctx.lineTo(-7, -20); ctx.lineTo(9, -18); ctx.lineTo(17, 12); ctx.closePath(); ctx.fill();
      // Curved stag horns
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-4, -18); ctx.quadraticCurveTo(-18, -30, -13, -38);
      ctx.moveTo(4, -18); ctx.quadraticCurveTo(18, -30, 13, -38);
      ctx.stroke();
      // Glowing wicked eyes
      ctx.fillStyle = '#d8b4fe';
      ctx.fillRect(-5, -13, 3.5, 2.5); ctx.fillRect(2, -13, 3.5, 2.5);
      break;
    }
    case 'blob_annihilation': {
      // Cosmic swirling violet ooze cloud
      const bg = ctx.createRadialGradient(-5, -6, 3, 0, 0, 29);
      bg.addColorStop(0, '#c084fc');
      bg.addColorStop(0.5, '#6b21a8');
      bg.addColorStop(1, '#1e0b36');
      ctx.fillStyle = bg;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = 24 + Math.sin(time * 5 + i * 2) * 5;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      // Giant screaming spectral skull face inside
      ctx.fillStyle = '#ede9fe';
      ctx.beginPath(); ctx.ellipse(0, -4, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2e1065';
      ctx.beginPath(); ctx.arc(-4.5, -6, 3.6, 0, Math.PI * 2); ctx.arc(4.5, -6, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 5, 5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'twin_fiends': {
      // Sweeping midnight starlight wings
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(-32, -26); ctx.lineTo(-24, 6); ctx.closePath();
      ctx.moveTo(0, -6); ctx.lineTo(32, -26); ctx.lineTo(24, 6); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.4; ctx.stroke();
      // Twin ethereal silhouettes (left & right)
      for (const ox of [-9, 9]) {
        ctx.fillStyle = ox < 0 ? '#334155' : '#0f172a';
        ctx.beginPath(); ctx.moveTo(ox - 6, 16); ctx.lineTo(ox - 4, -10); ctx.lineTo(ox + 4, -10); ctx.lineTo(ox + 6, 16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath(); ctx.arc(ox, -13, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(ox - 2.5, -14.5, 2, 1.5); ctx.fillRect(ox + 0.5, -14.5, 2, 1.5);
      }
      break;
    }
    case 'medusa': {
      // Writhing golden-green serpent crown
      ctx.strokeStyle = '#84cc16'; ctx.lineWidth = 2.6;
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI + (i / 5) * Math.PI;
        const w = Math.sin(time * 7 + i) * 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 6, -12 + Math.sin(a) * 4);
        ctx.quadraticCurveTo(Math.cos(a) * 16 + w, -22, Math.cos(a) * 20, -14 + w);
        ctx.stroke();
      }
      // Obsidian & cobalt royal robes
      ctx.fillStyle = '#1e3a5f';
      ctx.beginPath(); ctx.moveTo(-14, 18); ctx.lineTo(-8, -8); ctx.lineTo(8, -8); ctx.lineTo(14, 18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.6; ctx.stroke();
      // Face & glowing petrifying eyes
      ctx.fillStyle = '#44403c';
      ctx.beginPath(); ctx.arc(0, -11, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-4, -12.5, 3, 2); ctx.fillRect(1, -12.5, 3, 2);
      break;
    }
    case 'mummy_lord': {
      // Crimson billowing tomb cape
      ctx.fillStyle = '#991b1b';
      ctx.beginPath(); ctx.moveTo(-20, 18); ctx.lineTo(-10, -14); ctx.lineTo(10, -14); ctx.lineTo(20, 18); ctx.closePath(); ctx.fill();
      // Wrapped bronze-band torso
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(-8, -6, 16, 22);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-9, -4, 18, 3); ctx.fillRect(-9, 3, 18, 3); ctx.fillRect(-9, 10, 18, 3);
      // Tall golden Pharaoh crown
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.moveTo(-9, -15); ctx.lineTo(-14, -31); ctx.lineTo(14, -31); ctx.lineTo(9, -15); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e7e5e4';
      ctx.beginPath(); ctx.arc(0, -11, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-3, -12.5, 2.5, 2); ctx.fillRect(0.8, -12.5, 2.5, 2);
      break;
    }
    case 'performer': {
      // Swirling emerald & violet chaos ribbons
      ctx.strokeStyle = '#a3e635'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 22, time * 3, time * 3 + Math.PI * 1.3); ctx.stroke();
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 18, -time * 3.5, -time * 3.5 + Math.PI * 1.2); ctx.stroke();
      // Flamboyant leaping maestro torso
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath(); ctx.moveTo(-10, 16); ctx.lineTo(-5, -8); ctx.lineTo(9, -12); ctx.lineTo(12, 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(-6, -10, 12, 8);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(1, -15, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-2.5, -16.5, 6.5, 2.5);
      break;
    }
    case 'planetar': {
      // Giant white-gold feathered archangel wings
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(-34, -22); ctx.lineTo(-28, 4); ctx.lineTo(-10, 4); ctx.closePath();
      ctx.moveTo(0, -6); ctx.lineTo(34, -22); ctx.lineTo(28, 4); ctx.lineTo(10, 4); ctx.closePath();
      ctx.fill();
      // Emerald celestial torso + golden armor
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(-7, -10, 14, 18);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-9, 2, 18, 6);
      // Blazing solar-flame hair crown
      ctx.fillStyle = '#fb923c';
      ctx.beginPath(); ctx.arc(0, -19, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(0, -19, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(0, -13, 5.5, 0, Math.PI * 2); ctx.fill();
      // Fiery Greatsword across front
      ctx.strokeStyle = '#ff6d00'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-18, 14); ctx.lineTo(20, -14); ctx.stroke();
      ctx.strokeStyle = '#fffbeb'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-18, 14); ctx.lineTo(20, -14); ctx.stroke();
      break;
    }
    case 'slaad_overlord': {
      // Dual brutal aberrations: Red Slaad upper + Blue Slaad lower!
      // Blue Slaad (bottom front)
      ctx.fillStyle = '#0284c7';
      ctx.beginPath(); ctx.ellipse(2, 6, 17, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0c4a6e';
      ctx.beginPath(); ctx.ellipse(2, 8, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-5, 0, 3, 3); ctx.fillRect(6, 0, 3, 3);
      // Red Slaad (leaping overhead)
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.ellipse(-2, -13, 15, 11, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#450a0a';
      ctx.beginPath(); ctx.ellipse(-2, -11, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-8, -18, 3, 2.5); ctx.fillRect(2, -18, 3, 2.5);
      break;
    }
    case 'sphinx': {
      // Colossal white-maned lion body + golden pharaoh bracers
      ctx.fillStyle = '#9a3412';
      ctx.beginPath(); ctx.ellipse(-2, 4, 21, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath(); ctx.arc(4, -7, 14, 0, Math.PI * 2); ctx.fill();
      // Golden jeweled collar & crown
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(4, -2, 12, 0.3, Math.PI - 0.3); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.moveTo(-4, -18); ctx.lineTo(4, -29); ctx.lineTo(12, -18); ctx.closePath(); ctx.fill();
      // Roaring maw & bright amber eyes
      ctx.fillStyle = '#451a03';
      ctx.beginPath(); ctx.ellipse(9, -3, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(2, -11, 3.5, 2.5); ctx.fillRect(9, -11, 3.5, 2.5);
      break;
    }
  }

  ctx.restore();

  // Floating Volcanic Crown Tag above Ultra Mythical Boss
  ctx.save();
  ctx.font = '700 8px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = `☠ ${def.name.split(',')[0].toUpperCase()} ☠`;
  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  ctx.fillText(label, dx + 0.8, dy - 52 + hover + 0.8);
  ctx.fillStyle = '#ffb703';
  ctx.fillText(label, dx, dy - 52 + hover);
  ctx.restore();
}
