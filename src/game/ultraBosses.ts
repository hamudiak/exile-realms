import { Enemy, MapDef, MapModifier, TerritoryId, UltraBossActiveId, UltraBossId, UltraBossPassiveId } from './types';

export const ULTRA_BOSS_INTERVAL_MS = 600_000; // Every 10 minutes!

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
  'sphinx',
  'obsidian_colossus',
  'frost_wyrm_king',
  'clockwork_seraph',
  'crimson_behemoth',
  'astral_leviathan',
  'nether_warden'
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
  },
  obsidian_colossus: {
    id: 'obsidian_colossus',
    name: 'Obsidian Colossus',
    title: 'Magma-Core Titan',
    primaryColor: '#1c1917',
    secondaryColor: '#450a0a',
    accentColor: '#ff521b',
    signatureAffliction: 'no_healing',
    description: 'Living mountain of volcanic glass veined with erupting magma rivers.'
  },
  frost_wyrm_king: {
    id: 'frost_wyrm_king',
    name: 'Frost Wyrm Sovereign',
    title: 'Glacial Extinction Drake',
    primaryColor: '#0c4a6e',
    secondaryColor: '#172554',
    accentColor: '#7dd3fc',
    signatureAffliction: 'slowness',
    description: 'Titanic ice-crowned wyrm breathing blizzards that shatter steel and bone.'
  },
  clockwork_seraph: {
    id: 'clockwork_seraph',
    name: 'Clockwork Seraph',
    title: 'Brass Chrono-Archon',
    primaryColor: '#78350f',
    secondaryColor: '#1f2937',
    accentColor: '#fde047',
    signatureAffliction: 'silenced',
    description: 'Six-winged mechanical angel forged from spinning golden gears and time-lances.'
  },
  crimson_behemoth: {
    id: 'crimson_behemoth',
    name: 'Crimson Behemoth',
    title: 'Blood-Horned Dreadnought',
    primaryColor: '#7f1d1d',
    secondaryColor: '#27070c',
    accentColor: '#fb7185',
    signatureAffliction: 'no_healing',
    description: 'Towering gore-armored demon lord fueled by endless carnage and blood waves.'
  },
  astral_leviathan: {
    id: 'astral_leviathan',
    name: 'Astral Leviathan',
    title: 'Star-Eater Serpent',
    primaryColor: '#312e81',
    secondaryColor: '#0f172a',
    accentColor: '#c084fc',
    signatureAffliction: 'dizziness',
    description: 'Cosmic serpent swimming between realms trailing gravity wells and nebulae.'
  },
  nether_warden: {
    id: 'nether_warden',
    name: 'Nether Warden',
    title: 'Hellfire Jailer Prime',
    primaryColor: '#4c0519',
    secondaryColor: '#18181b',
    accentColor: '#f97316',
    signatureAffliction: 'blindness',
    description: 'Chained executioner radiating scorching souls and silencing hellfire brands.'
  }
};

export const ULTRA_PASSIVES: Record<UltraBossPassiveId, { name: string; short: string; desc: string; color: string }> = {
  thorns_carapace: { name: 'Thorns Carapace', short: 'Thorns', desc: 'Reflects 12% of damage dealt back at attackers.', color: '#fb7185' },
  soul_siphon: { name: 'Soul Siphon', short: 'Siphon', desc: 'Regenerates 0.8% HP/s & leeches 2.5% HP on melee hit.', color: '#e879f9' },
  frostbite_aura: { name: 'Frostbite Aura', short: 'Frost Aura', desc: 'Pulses freezing chill & damage nearby.', color: '#7dd3fc' },
  inferno_aura: { name: 'Inferno Aura', short: 'Fire Aura', desc: 'Scorches & ignites nearby heroes periodically.', color: '#fb923c' },
  mana_burn_field: { name: 'Mana Burn Field', short: 'Mana Burn', desc: 'Drains 4% Max Mana/s from close foes.', color: '#60a5fa' },
  juggernaut_hide: { name: 'Juggernaut Hide', short: 'Iron Hide', desc: '-25% damage taken >50% HP; +35% speed <50% HP.', color: '#cbd5e1' },
  void_mirror: { name: 'Void Mirror', short: 'Mirror', desc: 'Raises a 50% DR reflective shield every 8s.', color: '#c084fc' },
  gravity_well: { name: 'Gravity Well', short: 'Gravity', desc: 'Pulls nearby players relentlessly inward.', color: '#a78bfa' },
  plague_miasma: { name: 'Plague Miasma', short: 'Miasma', desc: 'Drops toxic poison pools around its path.', color: '#4ade80' },
  storm_conduit: { name: 'Storm Conduit', short: 'Storm', desc: 'Calls crackling lightning strikes near targets.', color: '#fde047' },
  dread_presence: { name: 'Dread Presence', short: 'Dread', desc: 'Radiates terror & brief blindness every 5s.', color: '#f43f5e' },
  undying_ward: { name: 'Undying Ward', short: 'Undying', desc: 'Once at 25% HP, restores 15% HP in a shockwave.', color: '#facc15' }
};

export const ULTRA_ACTIVES: Record<UltraBossActiveId, { name: string; callout: string; color: string }> = {
  chrono_prison: { name: 'Chrono Prison', callout: 'TIME SHATTERS!', color: '#fde047' },
  volcanic_fissure_cross: { name: 'Volcanic Fissure Cross', callout: 'MAGMA ERUPTS!', color: '#ff521b' },
  serpent_gaze_cone: { name: 'Serpent Gaze Cone', callout: 'PETRIFYING GAZE!', color: '#fbbf24' },
  twin_eclipse_blades: { name: 'Twin Eclipse Blades', callout: 'ECLIPSE VOLLEY!', color: '#38bdf8' },
  blood_tsunami: { name: 'Blood Tsunami', callout: 'CRIMSON TIDE!', color: '#e11d48' },
  cauldron_storm_hex: { name: 'Cauldron Storm Hex', callout: 'HEX TEMPEST!', color: '#a78bfa' },
  abyssal_gravity_crush: { name: 'Abyssal Gravity Crush', callout: 'GRAVITY CRUSH!', color: '#c084fc' },
  solar_judgement_pillars: { name: 'Solar Judgement Pillars', callout: 'SOLAR JUDGEMENT!', color: '#fb923c' },
  frost_shatter_nova: { name: 'Frost Shatter Nova', callout: 'GLACIAL SHATTER!', color: '#7dd3fc' },
  scarab_plague_swarm: { name: 'Scarab Plague Swarm', callout: 'PLAGUE SWARM!', color: '#4ade80' },
  kaleidoscope_spiral: { name: 'Kaleidoscope Spiral', callout: 'CHAOS SPIRAL!', color: '#a3e635' },
  dimensional_rift_summon: { name: 'Dimensional Rift Summon', callout: 'RIFT AWAKENS!', color: '#f472b6' }
};

const PASSIVE_LIST = Object.keys(ULTRA_PASSIVES) as UltraBossPassiveId[];
const ACTIVE_LIST = Object.keys(ULTRA_ACTIVES) as UltraBossActiveId[];
const PREFIXES = ['Sovereign', 'Apex', 'Eternal', 'Primeval', 'Mythic', 'Cataclysmic', 'Crowned', 'Arch-Lord', 'Dread', 'Abyssal'];

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface MapUltraBossProfile {
  ultraBossId: UltraBossId;
  name: string;
  title: string;
  passives: [UltraBossPassiveId, UltraBossPassiveId];
  actives: [UltraBossActiveId, UltraBossActiveId];
  accentColor: string;
}

export function getMapUltraBossProfile(mapDef: MapDef): MapUltraBossProfile {
  const h = hashStr(`${mapDef.id}:${mapDef.order}:${mapDef.bossName}`);
  // Pick thematic archetype pool aligned to map's riverStyle / bossMusic
  let pool: UltraBossId[];
  if (mapDef.riverStyle === 'lava' || mapDef.bossMusic === 'volcanic') {
    pool = ['obsidian_colossus', 'crimson_behemoth', 'nether_warden', 'planetar', 'mummy_lord', 'slaad_overlord'];
  } else if (mapDef.riverStyle === 'glacier' || mapDef.bossMusic === 'glacial') {
    pool = ['frost_wyrm_king', 'aboleth', 'twin_fiends', 'astral_leviathan', 'sphinx'];
  } else if (mapDef.bossMusic === 'clockwork') {
    pool = ['clockwork_seraph', 'performer', 'sphinx', 'planetar', 'medusa'];
  } else if (mapDef.bossMusic === 'void') {
    pool = ['blob_annihilation', 'astral_leviathan', 'twin_fiends', 'aboleth', 'arch_hag'];
  } else {
    pool = ULTRA_BOSS_ORDER;
  }

  const ultraBossId = pool[h % pool.length];
  const baseDef = ULTRA_BOSS_CATALOG[ultraBossId];
  const prefix = PREFIXES[(h >>> 4) % PREFIXES.length];
  const shortArch = baseDef.name.split(',')[0];
  // Guaranteed unique boss identity per map across all 179 Atlas maps!
  const name = `${prefix} ${shortArch} of ${mapDef.name}`;
  const title = `${baseDef.title} • ${mapDef.name}`;

  const p1 = PASSIVE_LIST[(h >>> 7) % PASSIVE_LIST.length];
  let p2 = PASSIVE_LIST[(h >>> 11) % PASSIVE_LIST.length];
  if (p2 === p1) p2 = PASSIVE_LIST[(PASSIVE_LIST.indexOf(p1) + 3) % PASSIVE_LIST.length];

  const a1 = ACTIVE_LIST[(h >>> 15) % ACTIVE_LIST.length];
  let a2 = ACTIVE_LIST[(h >>> 19) % ACTIVE_LIST.length];
  if (a2 === a1) a2 = ACTIVE_LIST[(ACTIVE_LIST.indexOf(a1) + 4) % ACTIVE_LIST.length];

  const accents = [baseDef.accentColor, '#ff6d00', '#e879f9', '#38bdf8', '#facc15', '#fb7185', '#4ade80'];
  const accentColor = accents[(h >>> 23) % accents.length];

  return {
    ultraBossId,
    name,
    title,
    passives: [p1, p2],
    actives: [a1, a2],
    accentColor
  };
}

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
  const prof = getMapUltraBossProfile(mapDef);
  const actualUid = ultraBossId || prof.ultraBossId;
  // Scale steeply from Void Boss baseline with map level & order, then 6.0x!
  const voidBaseLv = Math.max(mapDef.bossLevel + 2, playerLevel + 1) + 2;
  const mapLvDelta = Math.max(0, mapDef.bossLevel - 6);
  const mapOrder = Math.max(0, mapDef.order ?? 0);
  const voidHpMult = modifier.monsterHpMult * (1 + mapLvDelta * 0.22 + Math.pow(mapLvDelta, 1.38) * 0.065 + mapOrder * 0.03);
  const voidDmgMult = modifier.monsterDmgMult * (1 + mapLvDelta * 0.14 + Math.pow(mapLvDelta, 1.24) * 0.042 + mapOrder * 0.018);
  const lvSpeed = 1 + Math.min(0.42, Math.max(0, mapDef.bossLevel - 10) * 0.006);
  const lvCd = Math.max(0.62, 1 - Math.max(0, mapDef.bossLevel - 10) * 0.004);

  const voidBossHp = (98 + voidBaseLv * 24) * 7.8 * 2.7 * voidHpMult;
  const voidBossDmg = (9 + voidBaseLv * 1.4) * 2.0 * 2.7 * voidDmgMult;

  const maxHp = Math.round(voidBossHp * 6.0);
  const damage = Math.round(voidBossDmg * 6.0);

  return {
    id,
    archetype: 'boss_azathul',
    ultraBossId: actualUid,
    isUltraMythical: true,
    ultraPassives: [...prof.passives],
    ultraActives: [...prof.actives],
    ultraPassiveTimer: 1.5,
    ultraShieldTimer: 0,
    ultraUndyingUsed: false,
    ultraAccentColor: prof.accentColor,
    ultraTitle: prof.title,
    name: prof.name,
    level: voidBaseLv + 4,
    rarity: 'elite_boss',
    mods: [
      'Ultra Mythical',
      '6× Void Power (3× Buffed)',
      `Passive: ${ULTRA_PASSIVES[prof.passives[0]].short} • ${ULTRA_PASSIVES[prof.passives[1]].short}`,
      `Active: ${ULTRA_ACTIVES[prof.actives[0]].name}`
    ],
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
    speed: Math.round(70 * lvSpeed),
    radius: 26,
    aggroRange: 400,
    attackRange: 40,
    attackCooldown: +(0.82 * lvCd).toFixed(2),
    attackTimer: 0.35,
    behavior: 'boss',
    bossPhaseTimer: 1.9,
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

// ================= ZERO-SHADOWBLUR PSEUDO-3D ULTRA BOSS RENDERER (16 ARCHETYPES) =================
export function renderUltraMythicalBoss(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  dx: number,
  dy: number,
  time: number
) {
  const uid = e.ultraBossId ?? 'blob_annihilation';
  const def = ULTRA_BOSS_CATALOG[uid];
  const accent = e.ultraAccentColor || def.accentColor;
  const hover = Math.sin(time * 2.8 + e.id) * 4;
  const pulse = 0.85 + Math.sin(time * 5) * 0.15;

  ctx.save();
  // Grounded deep cast shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
  ctx.beginPath();
  ctx.ellipse(dx, dy + 6, 32, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing Volcanic Crypton Rune Halo underneath boss
  ctx.strokeStyle = '#ff6a1a';
  ctx.lineWidth = 2.8;
  ctx.globalAlpha = 0.82 * pulse;
  ctx.beginPath();
  ctx.ellipse(dx, dy + 4, 36, 18, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.ellipse(dx, dy + 4, 43, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Void Mirror Active Shield Dome
  if ((e.ultraShieldTimer ?? 0) > 0) {
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dx, dy - 16 + hover, 38, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Translucent radial aura (zero shadowBlur!)
  const aura = ctx.createRadialGradient(dx, dy - 18 + hover, 4, dx, dy - 18 + hover, 50);
  aura.addColorStop(0, accent + '60');
  aura.addColorStop(0.55, def.primaryColor + '33');
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(dx, dy - 18 + hover, 50, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(dx, dy - 16 + hover);
  if (e.facing < 0) ctx.scale(-1, 1);
  if (e.hitFlash > 0) ctx.filter = 'brightness(2.2)';

  switch (uid) {
    case 'aboleth': {
      ctx.strokeStyle = '#2d4a4c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const w = Math.sin(time * 4.5 + i * 1.4) * 9;
        ctx.beginPath(); ctx.moveTo(i * 6, -4); ctx.quadraticCurveTo(i * 15, -24 + w, i * 18 + w * 0.6, -34); ctx.stroke();
      }
      const bg = ctx.createRadialGradient(-4, -8, 3, 0, 0, 24);
      bg.addColorStop(0, '#9dbeb9'); bg.addColorStop(0.65, '#486a6b'); bg.addColorStop(1, '#182b30');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, 0, 20, 22, 0, 0, Math.PI * 2); ctx.fill();
      for (const ey of [-12, -5, 2]) {
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(0, ey, 5.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(0, ey, 2.1, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(0, 11, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      for (let t = -7; t <= 7; t += 4.5) {
        ctx.beginPath(); ctx.moveTo(t, 7); ctx.lineTo(t + 2, 12); ctx.lineTo(t + 4, 7); ctx.fill();
      }
      break;
    }
    case 'arch_hag': {
      ctx.fillStyle = '#18181b'; ctx.beginPath(); ctx.ellipse(0, 14, 17, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.ellipse(0, 9, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.moveTo(-16, 12); ctx.lineTo(-7, -20); ctx.lineTo(9, -18); ctx.lineTo(17, 12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-4, -18); ctx.quadraticCurveTo(-18, -30, -13, -38); ctx.moveTo(4, -18); ctx.quadraticCurveTo(18, -30, 13, -38); ctx.stroke();
      ctx.fillStyle = '#d8b4fe'; ctx.fillRect(-5, -13, 3.5, 2.5); ctx.fillRect(2, -13, 3.5, 2.5);
      break;
    }
    case 'blob_annihilation': {
      const bg = ctx.createRadialGradient(-5, -6, 3, 0, 0, 29);
      bg.addColorStop(0, '#c084fc'); bg.addColorStop(0.5, '#6b21a8'); bg.addColorStop(1, '#1e0b36');
      ctx.fillStyle = bg; ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = 24 + Math.sin(time * 5 + i * 2) * 5;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ede9fe'; ctx.beginPath(); ctx.ellipse(0, -4, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2e1065'; ctx.beginPath(); ctx.arc(-4.5, -6, 3.6, 0, Math.PI * 2); ctx.arc(4.5, -6, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 5, 5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'twin_fiends': {
      ctx.fillStyle = '#1e293b'; ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(-32, -26); ctx.lineTo(-24, 6); ctx.closePath();
      ctx.moveTo(0, -6); ctx.lineTo(32, -26); ctx.lineTo(24, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = accent; ctx.lineWidth = 1.4; ctx.stroke();
      for (const ox of [-9, 9]) {
        ctx.fillStyle = ox < 0 ? '#334155' : '#0f172a';
        ctx.beginPath(); ctx.moveTo(ox - 6, 16); ctx.lineTo(ox - 4, -10); ctx.lineTo(ox + 4, -10); ctx.lineTo(ox + 6, 16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#bae6fd'; ctx.beginPath(); ctx.arc(ox, -13, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = accent; ctx.fillRect(ox - 2.5, -14.5, 2, 1.5); ctx.fillRect(ox + 0.5, -14.5, 2, 1.5);
      }
      break;
    }
    case 'medusa': {
      ctx.strokeStyle = '#84cc16'; ctx.lineWidth = 2.6;
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI + (i / 5) * Math.PI;
        const w = Math.sin(time * 7 + i) * 4;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 6, -12 + Math.sin(a) * 4); ctx.quadraticCurveTo(Math.cos(a) * 16 + w, -22, Math.cos(a) * 20, -14 + w); ctx.stroke();
      }
      ctx.fillStyle = '#1e3a5f'; ctx.beginPath(); ctx.moveTo(-14, 18); ctx.lineTo(-8, -8); ctx.lineTo(8, -8); ctx.lineTo(14, 18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#44403c'; ctx.beginPath(); ctx.arc(0, -11, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.fillRect(-4, -12.5, 3, 2); ctx.fillRect(1, -12.5, 3, 2);
      break;
    }
    case 'mummy_lord': {
      ctx.fillStyle = '#991b1b'; ctx.beginPath(); ctx.moveTo(-20, 18); ctx.lineTo(-10, -14); ctx.lineTo(10, -14); ctx.lineTo(20, 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a8a29e'; ctx.fillRect(-8, -6, 16, 22);
      ctx.fillStyle = '#78350f'; ctx.fillRect(-9, -4, 18, 3); ctx.fillRect(-9, 3, 18, 3); ctx.fillRect(-9, 10, 18, 3);
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.moveTo(-9, -15); ctx.lineTo(-14, -31); ctx.lineTo(14, -31); ctx.lineTo(9, -15); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e7e5e4'; ctx.beginPath(); ctx.arc(0, -11, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ef4444'; ctx.fillRect(-3, -12.5, 2.5, 2); ctx.fillRect(0.8, -12.5, 2.5, 2);
      break;
    }
    case 'performer': {
      ctx.strokeStyle = '#a3e635'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 22, time * 3, time * 3 + Math.PI * 1.3); ctx.stroke();
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 18, -time * 3.5, -time * 3.5 + Math.PI * 1.2); ctx.stroke();
      ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.moveTo(-10, 16); ctx.lineTo(-5, -8); ctx.lineTo(9, -12); ctx.lineTo(12, 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(-6, -10, 12, 8);
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(1, -15, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-2.5, -16.5, 6.5, 2.5);
      break;
    }
    case 'planetar': {
      ctx.fillStyle = '#f1f5f9'; ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(-34, -22); ctx.lineTo(-28, 4); ctx.lineTo(-10, 4); ctx.closePath();
      ctx.moveTo(0, -6); ctx.lineTo(34, -22); ctx.lineTo(28, 4); ctx.lineTo(10, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#16a34a'; ctx.fillRect(-7, -10, 14, 18);
      ctx.fillStyle = '#facc15'; ctx.fillRect(-9, 2, 18, 6);
      ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(0, -19, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -19, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(0, -13, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff6d00'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-18, 14); ctx.lineTo(20, -14); ctx.stroke();
      ctx.strokeStyle = '#fffbeb'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-18, 14); ctx.lineTo(20, -14); ctx.stroke();
      break;
    }
    case 'slaad_overlord': {
      ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.ellipse(2, 6, 17, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0c4a6e'; ctx.beginPath(); ctx.ellipse(2, 8, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a'; ctx.fillRect(-5, 0, 3, 3); ctx.fillRect(6, 0, 3, 3);
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.ellipse(-2, -13, 15, 11, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#450a0a'; ctx.beginPath(); ctx.ellipse(-2, -11, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.fillRect(-8, -18, 3, 2.5); ctx.fillRect(2, -18, 3, 2.5);
      break;
    }
    case 'sphinx': {
      ctx.fillStyle = '#9a3412'; ctx.beginPath(); ctx.ellipse(-2, 4, 21, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f1f5f9'; ctx.beginPath(); ctx.arc(4, -7, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(4, -2, 12, 0.3, Math.PI - 0.3); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.moveTo(-4, -18); ctx.lineTo(4, -29); ctx.lineTo(12, -18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#451a03'; ctx.beginPath(); ctx.ellipse(9, -3, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(2, -11, 3.5, 2.5); ctx.fillRect(9, -11, 3.5, 2.5);
      break;
    }
    case 'obsidian_colossus': {
      ctx.fillStyle = '#1c1917'; ctx.beginPath();
      ctx.moveTo(-20, 18); ctx.lineTo(-24, -12); ctx.lineTo(-10, -28); ctx.lineTo(10, -28); ctx.lineTo(24, -12); ctx.lineTo(20, 18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ff521b'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = '#ff6d00'; ctx.fillRect(-10, -14, 20, 4); ctx.fillRect(-4, -6, 8, 16);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(-7, -20, 4, 3); ctx.fillRect(3, -20, 4, 3);
      break;
    }
    case 'frost_wyrm_king': {
      const f = Math.sin(time * 5) * 6;
      ctx.fillStyle = '#0c4a6e'; ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(-34, -24 + f); ctx.lineTo(-24, 6); ctx.closePath();
      ctx.moveTo(0, -6); ctx.lineTo(34, -24 - f); ctx.lineTo(24, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.ellipse(0, -4, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.moveTo(-8, -22); ctx.lineTo(0, -35); ctx.lineTo(8, -22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-5, -14, 3.5, 2.5); ctx.fillRect(2, -14, 3.5, 2.5);
      break;
    }
    case 'clockwork_seraph': {
      // Spinning golden gear halo behind
      ctx.save(); ctx.rotate(time * 1.4); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.arc(0, -8, 25, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      ctx.fillStyle = '#b45309'; ctx.beginPath();
      ctx.moveTo(0, -8); ctx.lineTo(-30, -20); ctx.lineTo(-22, 6); ctx.closePath();
      ctx.moveTo(0, -8); ctx.lineTo(30, -20); ctx.lineTo(22, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#78350f'; ctx.fillRect(-8, -14, 16, 28);
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(0, -18, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-3, -19, 6, 2.5);
      break;
    }
    case 'crimson_behemoth': {
      ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.ellipse(0, 2, 24, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(-24, -32); ctx.moveTo(10, -14); ctx.lineTo(24, -32); ctx.stroke();
      ctx.fillStyle = '#450a0a'; ctx.beginPath(); ctx.ellipse(0, -10, 12, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.fillRect(-6, -13, 4, 3); ctx.fillRect(2, -13, 4, 3);
      break;
    }
    case 'astral_leviathan': {
      ctx.strokeStyle = '#4338ca'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-26, 8); ctx.bezierCurveTo(-12, -26, 12, 20, 26, -12); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-26, 8); ctx.bezierCurveTo(-12, -26, 12, 20, 26, -12); ctx.stroke();
      ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(24, -12, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5d0fe'; ctx.fillRect(21, -15, 3, 2.5); ctx.fillRect(26, -15, 3, 2.5);
      break;
    }
    case 'nether_warden': {
      ctx.fillStyle = '#27070c'; ctx.beginPath(); ctx.moveTo(-16, 18); ctx.lineTo(-14, -22); ctx.lineTo(14, -22); ctx.lineTo(16, 18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(-22, -6); ctx.lineTo(22, 6); ctx.moveTo(22, -6); ctx.lineTo(-22, 6); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, -14, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a'; ctx.fillRect(-4, -16, 3, 3); ctx.fillRect(1, -16, 3, 3);
      break;
    }
  }

  ctx.restore();

  // Floating Volcanic Crown Tag above Ultra Mythical Boss
  ctx.save();
  ctx.font = '700 8px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = `☠ ${e.name.toUpperCase()} ☠`;
  ctx.fillStyle = 'rgba(0,0,0,0.88)';
  ctx.fillText(label, dx + 0.8, dy - 52 + hover + 0.8);
  ctx.fillStyle = accent;
  ctx.fillText(label, dx, dy - 52 + hover);
  ctx.restore();
}
