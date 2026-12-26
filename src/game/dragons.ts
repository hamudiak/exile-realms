import { CharacterClass, ComputedStats, DragonId, EquipSlot, EquipmentItem, MountItem } from './types';

export interface DragonSkillDef {
  id: string;
  name: string;
  shortLabel: string;
  cooldown: number;
  manaCostPct: number; // fraction of maxMana (0.20 = 20%)
  duration: number; // breath duration or tail-whip strike duration
  radius: number; // breath range or AoE targeting radius beneath drake
  dmgMult: number;
  color: string;
  accentColor: string;
  description: string;
}

export interface DragonDef {
  id: DragonId;
  name: string;
  title: string;
  priceCrypton: number;
  maxLevel: number;
  baseHp: number;
  hpPerLv: number;
  baseAtk: number;
  atkPerLv: number;
  flySpeedMult: number;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  description: string;
  styleTag: string;
  skill1: DragonSkillDef;
  skill2: DragonSkillDef;
}

export const DRAGON_ORDER: DragonId[] = ['abyssal_drake', 'inferno_dragon', 'nemesis_dragon'];

export const DRAGONS: Record<DragonId, DragonDef> = {
  abyssal_drake: {
    id: 'abyssal_drake',
    name: 'Abyssal Drake',
    title: 'Obsidian Magma Wyvern',
    priceCrypton: 1000,
    maxLevel: 10,
    baseHp: 900,
    hpPerLv: 220,
    baseAtk: 145,
    atkPerLv: 38,
    flySpeedMult: 1.5,
    primaryColor: '#2d1c24',
    secondaryColor: '#c8231d',
    glowColor: '#ff7a18',
    styleTag: 'OBSIDIAN • VOLCANIC • APEX',
    description:
      'Armored volcanic drake cracked with molten magma veins and a spiked lava tail. Flies over all obstacles & water, evades ground-only melee units, and moves at 1.5× speed.',
    skill1: {
      id: 'fire_charge',
      name: 'Fire Charge',
      shortLabel: 'F.CHG',
      cooldown: 11.25,
      manaCostPct: 0.2,
      duration: 4.0,
      radius: 178,
      dmgMult: 1.0,
      color: '#ff521b',
      accentColor: '#ffe082',
      description: 'Roaring 3D volumetric dragonfire torrent cone for 4s (11.25s CD • drains 20% Mana over time). Wide AoE cone.'
    },
    skill2: {
      id: 'abomination',
      name: 'Abomination',
      shortLabel: 'ABOM',
      cooldown: 33.75,
      manaCostPct: 0.35,
      duration: 0.9,
      radius: 200,
      dmgMult: 3.1,
      color: '#ff3d00',
      accentColor: '#ffd54f',
      description: 'Shakes its lava-spined tail left & right in fury, hurling molten spines directly onto every enemy beneath the flying drake (33.75s CD • 35% Mana).'
    }
  },
  inferno_dragon: {
    id: 'inferno_dragon',
    name: 'Inferno Dragon',
    title: 'Solar-Ember Sovereign',
    priceCrypton: 750,
    maxLevel: 10,
    baseHp: 740,
    hpPerLv: 180,
    baseAtk: 118,
    atkPerLv: 30,
    flySpeedMult: 1.5,
    primaryColor: '#5c2408',
    secondaryColor: '#ea580c',
    glowColor: '#facc15',
    styleTag: 'SOLAR • EMBER • SCORCHER',
    description:
      'Blazing winged wyrm fringed with living golden fire and a flame-tufted tail. Flies over all obstacles & water, avoids ground melee units, and moves at 1.5× speed.',
    skill1: {
      id: 'solar_blaze',
      name: 'Solar Blaze',
      shortLabel: 'BLAZE',
      cooldown: 11.25,
      manaCostPct: 0.2,
      duration: 3.8,
      radius: 210,
      dmgMult: 0.92,
      color: '#f59e0b',
      accentColor: '#fef08a',
      description: 'Long-range piercing 3D solar-plasma lance beam with orbiting sun-rings for 3.8s (11.25s CD • drains 20% Mana over time). Focused high-DPS Ignite beam.'
    },
    skill2: {
      id: 'cinder_cataclysm',
      name: 'Cinder Cataclysm',
      shortLabel: 'CIND',
      cooldown: 33.75,
      manaCostPct: 0.35,
      duration: 0.9,
      radius: 185,
      dmgMult: 2.7,
      color: '#fb923c',
      accentColor: '#fef9c3',
      description: 'Whips blazing wings & tail left & right, raining solar meteors directly onto every enemy beneath the flying dragon (33.75s CD • 35% Mana).'
    }
  },
  nemesis_dragon: {
    id: 'nemesis_dragon',
    name: 'Nemesis Dragon',
    title: 'Glacial Abyss Leviathan',
    priceCrypton: 750,
    maxLevel: 10,
    baseHp: 760,
    hpPerLv: 185,
    baseAtk: 116,
    atkPerLv: 30,
    flySpeedMult: 1.5,
    primaryColor: '#131d36',
    secondaryColor: '#0284c7',
    glowColor: '#67e8f9',
    styleTag: 'LEVIATHAN • FROST • STORM',
    description:
      'Midnight-navy serpentine dragon crowned with luminous icy-cyan fins and glowing eyes. Flies over all obstacles & water, avoids ground melee units, and moves at 1.5× speed.',
    skill1: {
      id: 'frost_torrent',
      name: 'Abyssal Frost Torrent',
      shortLabel: 'FROST',
      cooldown: 11.25,
      manaCostPct: 0.2,
      duration: 3.8,
      radius: 188,
      dmgMult: 0.9,
      color: '#06b6d4',
      accentColor: '#e0f2fe',
      description: 'Wide sweeping 3D glacial frost-shard wave & triple-helix ice crystal storm for 3.8s (11.25s CD • drains 20% Mana over time). Heavy Chill & Shock.'
    },
    skill2: {
      id: 'nemesis_maelstrom',
      name: 'Nemesis Maelstrom',
      shortLabel: 'MAEL',
      cooldown: 33.75,
      manaCostPct: 0.35,
      duration: 0.9,
      radius: 192,
      dmgMult: 2.65,
      color: '#38bdf8',
      accentColor: '#f0f9ff',
      description: 'Lashes its razor cyan-finned serpent tail left & right, firing glacial storm spikes directly onto every enemy beneath (33.75s CD • 35% Mana).'
    }
  }
};

export function getDragonStats(
  dragonId: DragonId,
  level: number,
  passives?: Partial<ComputedStats>
): { hp: number; atk: number; flySpeedMult: number; manaCostMult: number; upgradeCost: number } {
  const def = DRAGONS[dragonId];
  const lv = Math.max(1, Math.min(def.maxLevel, Math.floor(level || 1)));
  const hpMult = 1 + (passives?.mountHp ?? 0) / 100;
  const dmgMult = 1 + (passives?.mountDmg ?? 0) / 100;
  const spdMult = def.flySpeedMult * (1 + (passives?.mountSpeed ?? 0) / 100);
  const manaCostMult = Math.max(0.45, 1 - (passives?.mountManaEff ?? 0) / 100);
  const hp = Math.round((def.baseHp + (lv - 1) * def.hpPerLv) * hpMult);
  const atk = Math.round((def.baseAtk + (lv - 1) * def.atkPerLv) * dmgMult);
  const upgradeCost = lv >= def.maxLevel ? 0 : 90 + lv * 65;
  return { hp, atk, flySpeedMult: +spdMult.toFixed(2), manaCostMult, upgradeCost };
}

export function makeMountItem(dragonId: DragonId, level = 1): MountItem {
  return {
    id: `mnt_${dragonId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    dragonId,
    name: DRAGONS[dragonId].name,
    level: Math.max(1, Math.min(DRAGONS[dragonId].maxLevel, level))
  };
}

export interface MythicShopGearDef {
  id: string;
  name: string;
  baseName: string;
  slot: EquipSlot;
  priceCrypton: number;
  classTag: 'both' | CharacterClass;
  summary: string;
  flavor: string;
  implicit: EquipmentItem['implicit'];
  affixes: EquipmentItem['affixes'];
}

export const MYTHICAL_GEAR_CATALOG: MythicShopGearDef[] = [
  {
    id: 'myth_crypton_recurve',
    name: 'Crypton Cataclysm Bow',
    baseName: 'Volcanic Spine Bow',
    slot: 'weapon',
    priceCrypton: 380,
    classTag: 'damage_dealer',
    summary: '+125 Phys • +70 Fire • +2 Proj • +22% Crit • +28% Atk Spd',
    flavor: 'Forged inside an erupting shard of pure Crypton.',
    implicit: { stat: 'physDmg', value: 125, label: '+125 Physical Damage' },
    affixes: [
      { stat: 'fireDmg', value: 70, label: '+70 Fire Damage' },
      { stat: 'extraProj', value: 2, label: '+2 Additional Projectiles' },
      { stat: 'critChance', value: 22, label: '+22% Critical Strike Chance' },
      { stat: 'attackSpeed', value: 28, label: '+28% Attack Speed' },
      { stat: 'mountDmg', value: 25, label: '+25% Dragon Attack Power' }
    ]
  },
  {
    id: 'myth_solaris_staff',
    name: 'Sovereign Staff of Eternity',
    baseName: 'Mythic Astral Staff',
    slot: 'weapon',
    priceCrypton: 380,
    classTag: 'support',
    summary: '+95% Heal • +85% Shield • +75% Aura • +35% CDR',
    flavor: 'Carved from the crown-shard of the Gilded Sphinx.',
    implicit: { stat: 'healPower', value: 95, label: '+95% Healing Power' },
    affixes: [
      { stat: 'shieldPower', value: 85, label: '+85% Shield Strength' },
      { stat: 'auraEffect', value: 75, label: '+75% Aura Effectiveness' },
      { stat: 'cooldownRed', value: 35, label: '+35% Cooldown Reduction' },
      { stat: 'threatWard', value: 55, label: '+55% Threat Ward' },
      { stat: 'mountHp', value: 30, label: '+30% Mount Bonus HP' }
    ]
  },
  {
    id: 'myth_wyrmplate',
    name: 'Abyssal Wyrmplate Carapace',
    baseName: 'Obsidian Dragonscale',
    slot: 'armor',
    priceCrypton: 340,
    classTag: 'both',
    summary: '+520 Life • +290 Armour • +48% Ele Res • +35% Mount HP',
    flavor: 'Scales shed by the first Abyssal Drake beneath the Breach.',
    implicit: { stat: 'armor', value: 290, label: '+290 to Armour' },
    affixes: [
      { stat: 'maxHp', value: 520, label: '+520 to Maximum Life' },
      { stat: 'eleResist', value: 48, label: '+48% Elemental Resistance' },
      { stat: 'lifeLeech', value: 5, label: '5% of Damage Leeched as Life' },
      { stat: 'mountHp', value: 35, label: '+35% Mount Bonus HP' }
    ]
  },
  {
    id: 'myth_drake_crown',
    name: 'Crown of the Dragonlord',
    baseName: 'Gilded Wyrmhelm',
    slot: 'helm',
    priceCrypton: 260,
    classTag: 'both',
    summary: '+310 Life • +22% Dragon Atk • +18% Dragon Spd • +35% Crypton',
    flavor: 'All three great dragons bow to its volcanic crest.',
    implicit: { stat: 'maxHp', value: 310, label: '+310 to Maximum Life' },
    affixes: [
      { stat: 'mountDmg', value: 22, label: '+22% Dragon Attack Power' },
      { stat: 'mountSpeed', value: 18, label: '+18% Dragon Flight Speed' },
      { stat: 'cryptonFind', value: 35, label: '+35% Crypton Drop Bonus' },
      { stat: 'itemRarity', value: 55, label: '+55% Item Rarity' }
    ]
  },
  {
    id: 'myth_ember_signet',
    name: 'Signet of Volcanic Mastery',
    baseName: 'Crypton Ring',
    slot: 'ring',
    priceCrypton: 220,
    classTag: 'both',
    summary: '+45 Fire • +45 Cold • +45 Light • +20% Dragon Mana Eff.',
    flavor: 'Thrums softly whenever molten lava cracks the earth.',
    implicit: { stat: 'eleResist', value: 24, label: '+24% Elemental Resistance' },
    affixes: [
      { stat: 'fireDmg', value: 45, label: '+45 Fire Damage' },
      { stat: 'coldDmg', value: 45, label: '+45 Cold Damage' },
      { stat: 'lightDmg', value: 45, label: '+45 Lightning Damage' },
      { stat: 'mountManaEff', value: 20, label: '20% Reduced Dragon Mana Cost' }
    ]
  },
  {
    id: 'myth_celestial_talisman',
    name: 'Amulet of the Eternal Rift',
    baseName: 'Mythic Astral Amulet',
    slot: 'amulet',
    priceCrypton: 280,
    classTag: 'both',
    summary: '+260 Life • +160 Mana • +24% CDR • +25% Crit • +25% Crypton',
    flavor: 'A captive star spinning between realms.',
    implicit: { stat: 'aoeScale', value: 32, label: '+32% Area of Effect' },
    affixes: [
      { stat: 'maxHp', value: 260, label: '+260 to Maximum Life' },
      { stat: 'maxMana', value: 160, label: '+160 to Maximum Mana' },
      { stat: 'cooldownRed', value: 24, label: '+24% Cooldown Reduction' },
      { stat: 'critChance', value: 20, label: '+20% Critical Strike Chance' },
      { stat: 'cryptonFind', value: 25, label: '+25% Crypton Drop Bonus' }
    ]
  }
];

// ================= ZERO-SHADOWBLUR HD DIRECTIONAL DRAGON RENDERERS =================

export function drawMountedDragon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facingAngle: number,
  time: number,
  dragonId: DragonId,
  level: number,
  moving: boolean,
  tailWhipTimer: number,
  breathActive: boolean,
  breathAngle: number,
  cloakColor = '#c81e3a',
  explicitFaceLeft?: boolean
) {
  const sinA = Math.sin(facingAngle);
  const cosA = Math.cos(facingAngle);
  const pose: 'up' | 'down' | 'side' = sinA < -0.58 ? 'up' : sinA > 0.58 ? 'down' : 'side';
  const faceLeft = explicitFaceLeft !== undefined ? explicitFaceLeft : cosA < -0.08;

  const hover = 17 + Math.sin(time * (moving ? 5.2 : 3.2)) * 3.5;
  const flap = Math.sin(time * (moving ? 9.5 : 5.2));
  const whip = tailWhipTimer > 0 ? Math.sin(time * 38) * 1.15 : Math.sin(time * 3.4) * 0.25;
  const sizeScale = 1 + Math.min(9, Math.max(0, level - 1)) * 0.018;
  const bank = pose === 'up' ? cosA * 0.34 : pose === 'down' ? -cosA * 0.34 : 0;
  const sidePitch = pose === 'side' && (moving || breathActive) ? Math.max(-0.26, Math.min(0.26, sinA * 0.24)) : 0;

  // Pose-aware jaw origin for Skill 1 breath stream
  const jawX = pose === 'up' ? x + cosA * 10 : pose === 'down' ? x + cosA * 10 : x + Math.cos(breathAngle) * 22;
  const jawY =
    pose === 'up'
      ? y - hover - 22
      : pose === 'down'
      ? y - hover + 18
      : y - hover - 2 + Math.sin(breathAngle) * 12;

  // 1. Live pose-synced 2-layer HD silhouette shadow (mirrors head, wings, body & tail!)
  drawDragonSilhouetteShadow(ctx, x, y + 9, pose, dragonId, sizeScale, hover, flap, whip, faceLeft, bank, sidePitch);

  // If breathing UP, draw breath behind dragon body so stream flows outward from mouth
  if (breathActive && pose === 'up') {
    drawDragonBreathStream(ctx, jawX, jawY, breathAngle, time, dragonId, DRAGONS[dragonId].skill1.radius);
  }

  // 2. Airborne HD Dragon + Rider
  ctx.save();
  ctx.translate(x, y - hover);
  if (pose === 'side') {
    ctx.scale(faceLeft ? -sizeScale : sizeScale, sizeScale);
    if (sidePitch !== 0) ctx.rotate(sidePitch);
  } else {
    ctx.scale(sizeScale, sizeScale);
    if (bank !== 0) ctx.rotate(bank);
  }

  // Subtle ambient elemental aura beneath wings (zero shadowBlur!)
  const auraCol =
    dragonId === 'abyssal_drake'
      ? 'rgba(255, 92, 24, 0.20)'
      : dragonId === 'inferno_dragon'
      ? 'rgba(250, 204, 21, 0.22)'
      : 'rgba(56, 189, 248, 0.22)';
  const ag = ctx.createRadialGradient(0, 0, 3, 0, 0, 36);
  ag.addColorStop(0, auraCol);
  ag.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ag;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();

  if (pose === 'side') {
    if (dragonId === 'nemesis_dragon') {
      drawNemesisBody(ctx, time, flap, whip);
    } else if (dragonId === 'inferno_dragon') {
      drawInfernoBody(ctx, time, flap, whip);
    } else {
      drawAbyssalBody(ctx, time, flap, whip);
    }
  } else {
    drawDragonVerticalBody(ctx, dragonId, pose, time, flap, whip);
  }

  drawDragonRider(ctx, pose, time, moving, cloakColor);
  ctx.restore();

  // If breathing SIDE or DOWN, draw breath in front of body pouring from open jaw
  if (breathActive && pose !== 'up') {
    drawDragonBreathStream(ctx, jawX, jawY, breathAngle, time, dragonId, DRAGONS[dragonId].skill1.radius);
  }
}

function drawDragonSilhouetteShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  pose: 'up' | 'down' | 'side',
  dragonId: DragonId,
  sizeScale: number,
  hover: number,
  flap: number,
  whip: number,
  faceLeft: boolean,
  bank: number,
  sidePitch: number
) {
  const altScale = Math.max(0.84, 1 - (hover - 17) * 0.015);
  const coreAlpha = Math.max(0.22, 0.36 - (hover - 17) * 0.01);
  const passes: [number, number][] = [
    [1.09, coreAlpha * 0.42], // soft outer penumbra
    [1.0, coreAlpha] // crisp silhouette core
  ];

  for (const [pScale, alpha] of passes) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = `rgba(0, 0, 0, ${alpha.toFixed(3)})`;
    ctx.strokeStyle = `rgba(0, 0, 0, ${alpha.toFixed(3)})`;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const sc = sizeScale * altScale * pScale;
    if (pose === 'side') {
      ctx.scale(faceLeft ? -sc : sc, sc * 0.58);
      if (sidePitch !== 0) ctx.rotate(sidePitch * 0.55);
      const wingLift = flap * 11;

      // Tail silhouette
      ctx.lineWidth = dragonId === 'nemesis_dragon' ? 9 : 6;
      ctx.beginPath();
      ctx.moveTo(-8, 3);
      ctx.quadraticCurveTo(-18, 2 + whip * 8, -32, 3 + whip * 16);
      ctx.stroke();
      if (dragonId === 'nemesis_dragon') {
        ctx.beginPath();
        ctx.moveTo(-28, 3 + whip * 13);
        ctx.lineTo(-41, whip * 16 - 9);
        ctx.lineTo(-36, whip * 16);
        ctx.lineTo(-42, whip * 16 + 8);
        ctx.closePath();
        ctx.fill();
      }

      // Back wing silhouette
      ctx.beginPath();
      ctx.moveTo(-4, -3);
      ctx.quadraticCurveTo(-24, -27 + wingLift, -36, -12 + wingLift * 1.1);
      ctx.lineTo(-12, 4);
      ctx.closePath();
      ctx.fill();

      // Front wing silhouette
      ctx.beginPath();
      ctx.moveTo(2, -4);
      ctx.lineTo(-9, -28 + wingLift);
      ctx.lineTo(-34, -18 + wingLift * 1.25);
      ctx.lineTo(-26, -2 + wingLift * 0.7);
      ctx.lineTo(-12, 3);
      ctx.closePath();
      ctx.fill();

      // Torso & head silhouette
      ctx.beginPath();
      ctx.ellipse(0, 1, 14, 8, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(9, -3);
      ctx.lineTo(18, -9);
      ctx.lineTo(25, -3);
      ctx.lineTo(22, 3);
      ctx.lineTo(12, 3);
      ctx.closePath();
      ctx.fill();
    } else {
      // Vertical top-down silhouette ('up' or 'down')
      ctx.scale(sc, sc * 0.88);
      if (bank !== 0) ctx.rotate(bank);
      traceVerticalDragonSilhouette(ctx, dragonId, pose, flap, whip);
    }
    ctx.restore();
  }
}

function traceVerticalDragonSilhouette(
  ctx: CanvasRenderingContext2D,
  dragonId: DragonId,
  pose: 'up' | 'down',
  flap: number,
  whip: number
) {
  const dir = pose === 'up' ? -1 : 1; // head direction (-Y = up, +Y = down)
  const back = -dir; // tail direction
  const wingSpan = dragonId === 'nemesis_dragon' ? 28 - flap * 4 : 36 - flap * 5.5;
  const wingTipY = pose === 'up' ? -6 + flap * 7 : 18 + flap * 6;
  const wingMidY = pose === 'up' ? -11 + flap * 4 : 9 + flap * 3.5;
  const wingInnerY = pose === 'up' ? 8 + flap * 2.5 : 15 + flap * 2;
  const shoulderY = pose === 'up' ? -4 : -7;

  // Tail trailing behind
  const tx1 = whip * 7, ty1 = back * 18;
  const tx2 = whip * 15, ty2 = back * 30;
  const tx3 = whip * 20, ty3 = back * 39;
  ctx.lineWidth = dragonId === 'nemesis_dragon' ? 9 : 6;
  ctx.beginPath();
  ctx.moveTo(0, back * 7);
  ctx.quadraticCurveTo(tx1, ty1, tx2, ty2);
  ctx.lineTo(tx3, ty3);
  ctx.stroke();
  if (dragonId === 'nemesis_dragon') {
    ctx.beginPath();
    ctx.moveTo(tx2, ty2);
    ctx.lineTo(tx3 - 7, ty3 + back * 8);
    ctx.lineTo(tx3, ty3 + back * 3);
    ctx.lineTo(tx3 + 7, ty3 + back * 8);
    ctx.closePath();
    ctx.fill();
  }

  // Symmetric left & right wings
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 6, shoulderY);
    ctx.quadraticCurveTo(s * (wingSpan * 0.56), wingMidY, s * wingSpan, wingTipY);
    ctx.lineTo(s * (wingSpan * 0.72), wingInnerY + (pose === 'down' ? 6 : 0));
    ctx.lineTo(s * (wingSpan * 0.42), wingInnerY - 2);
    ctx.lineTo(s * 7, back * 5);
    ctx.closePath();
    ctx.fill();
  }

  // Torso
  ctx.beginPath();
  ctx.ellipse(0, 0, dragonId === 'nemesis_dragon' ? 7 : 9, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Neck + Horned Head
  ctx.beginPath();
  ctx.moveTo(-6, dir * 10);
  ctx.lineTo(-9, dir * 18);
  ctx.lineTo(0, dir * 27);
  ctx.lineTo(9, dir * 18);
  ctx.lineTo(6, dir * 10);
  ctx.closePath();
  ctx.fill();
}

function drawDragonVerticalBody(
  ctx: CanvasRenderingContext2D,
  dragonId: DragonId,
  pose: 'up' | 'down',
  time: number,
  flap: number,
  whip: number
) {
  const dir = pose === 'up' ? -1 : 1;
  const back = -dir;
  const isNem = dragonId === 'nemesis_dragon';
  const isInf = dragonId === 'inferno_dragon';

  // Palette tuned per dragon matching reference models
  const bodyDark = isNem ? '#0f1a33' : isInf ? '#6d2506' : '#25141c';
  const bodyMid = isNem ? '#17284f' : isInf ? '#b45309' : '#3a222c';
  const ridgeCol = isNem ? '#38bdf8' : isInf ? '#facc15' : '#ff6d00';
  const wingEdge = isNem ? '#e0f2fe' : isInf ? '#fde047' : '#26131a';
  const veinCol = isNem ? '#bae6fd' : isInf ? '#fef08a' : '#ffaa33';
  const eyeCol = isNem ? '#ffffff' : isInf ? '#fffbeb' : (Math.sin(time * 8) > 0 ? '#fff176' : '#ff6d00');

  // 1. Articulated Tail trailing behind (+Y when UP, -Y when DOWN)
  const tx1 = whip * 7, ty1 = back * 18;
  const tx2 = whip * 15, ty2 = back * 30;
  const tx3 = whip * 20, ty3 = back * 39;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // If moving DOWN, draw tail FIRST so it rises behind torso & wings!
  const drawTail = () => {
    ctx.strokeStyle = bodyDark;
    ctx.lineWidth = isNem ? 9 : 6.5;
    ctx.beginPath();
    ctx.moveTo(0, back * 7);
    ctx.quadraticCurveTo(tx1, ty1, tx2, ty2);
    ctx.lineTo(tx3, ty3);
    ctx.stroke();

    ctx.strokeStyle = ridgeCol;
    ctx.lineWidth = isNem ? 2.4 : 1.7;
    ctx.beginPath();
    ctx.moveTo(0, back * 8);
    ctx.quadraticCurveTo(tx1, ty1, tx2, ty2);
    ctx.stroke();

    if (isNem) {
      // Forked icy-cyan leviathan tail fin
      const fg = ctx.createLinearGradient(tx2, ty2, tx3, ty3 + back * 9);
      fg.addColorStop(0, '#0284c7');
      fg.addColorStop(0.6, '#67e8f9');
      fg.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(tx2, ty2);
      ctx.lineTo(tx3 - 7.5, ty3 + back * 8);
      ctx.lineTo(tx3, ty3 + back * 3);
      ctx.lineTo(tx3 + 7.5, ty3 + back * 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    } else if (isInf) {
      // Blazing golden flame tuft
      const fr = 4.5 + Math.sin(time * 14) * 1.1;
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(tx3, ty3, fr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath(); ctx.arc(tx3, ty3, fr * 0.48, 0, Math.PI * 2); ctx.fill();
    } else {
      // Abyssal magma tail spines
      for (const [sx, sy] of [[tx1, ty1], [tx2, ty2], [tx3, ty3]]) {
        ctx.fillStyle = '#ff9100';
        ctx.beginPath();
        ctx.moveTo(sx, sy + back * 4.5);
        ctx.lineTo(sx - 3.2, sy - back * 1.8);
        ctx.lineTo(sx + 3.2, sy - back * 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#2d1c24';
        ctx.fillRect(sx - 1.3, sy - 1.5, 2.6, 3);
      }
    }
  };

  // 2. Symmetric Left & Right Wings (side-spread on UP, angled strongly DOWNWARDS on DOWN!)
  const wingSpan = isNem ? 28 - flap * 4 : 36 - flap * 5.5;
  const wingMidX = wingSpan * 0.56;
  const wingTipY = pose === 'up' ? -6 + flap * 7 : 18 + flap * 6;
  const wingMidY = pose === 'up' ? -11 + flap * 4 : 9 + flap * 3.5;
  const wingInnerY = pose === 'up' ? 8 + flap * 2.5 : 15 + flap * 2;
  const shoulderY = pose === 'up' ? -4 : -7;

  const drawWings = () => {
    for (const s of [-1, 1]) {
      const wg = ctx.createLinearGradient(s * 6, shoulderY, s * wingSpan, wingTipY);
      if (isNem) {
        wg.addColorStop(0, '#0369a1');
        wg.addColorStop(0.55, '#38bdf8');
        wg.addColorStop(1, '#e0f2fe');
      } else if (isInf) {
        wg.addColorStop(0, '#7c2d12');
        wg.addColorStop(0.48, '#ea580c');
        wg.addColorStop(1, '#facc15');
      } else {
        wg.addColorStop(0, '#36131a');
        wg.addColorStop(0.45, '#b91c1c');
        wg.addColorStop(1, '#ef4444');
      }
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(s * 6, shoulderY);
      ctx.quadraticCurveTo(s * wingMidX, wingMidY, s * wingSpan, wingTipY);
      ctx.lineTo(s * (wingSpan * 0.72), wingInnerY + (pose === 'down' ? 6 : 0));
      ctx.lineTo(s * (wingSpan * 0.42), wingInnerY - 2);
      ctx.lineTo(s * 7, back * 5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = wingEdge;
      ctx.lineWidth = isNem ? 1.0 : 1.7;
      ctx.stroke();

      // Wing arm bone + predatory claw + glowing internal veins/ribs
      ctx.strokeStyle = isNem ? '#0c4a6e' : bodyDark;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(s * 6, shoulderY);
      ctx.lineTo(s * wingMidX, wingMidY);
      ctx.lineTo(s * wingSpan, wingTipY);
      ctx.stroke();

      ctx.strokeStyle = veinCol;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(s * wingMidX, wingMidY);
      ctx.lineTo(s * (wingSpan * 0.72), wingInnerY + (pose === 'down' ? 5 : -1));
      ctx.moveTo(s * wingMidX, wingMidY);
      ctx.lineTo(s * (wingSpan * 0.42), wingInnerY - 2);
      ctx.stroke();

      // Wing thumb spike
      ctx.fillStyle = isNem ? '#e0f2fe' : '#fde68a';
      ctx.beginPath();
      ctx.moveTo(s * wingMidX, wingMidY);
      ctx.lineTo(s * (wingMidX + 2.5), wingMidY + dir * 4.5);
      ctx.lineTo(s * (wingMidX - 2.0), wingMidY + dir * 1.5);
      ctx.closePath();
      ctx.fill();
    }
  };

  drawTail();
  drawWings();

  // 3. Sculpted 3D Torso & Armored Chest / Dorsal Ridge
  const tg = ctx.createRadialGradient(-2, dir * 2, 1.5, 0, 0, 14);
  if (pose === 'down') {
    tg.addColorStop(0, isNem ? '#38bdf8' : isInf ? '#f59e0b' : '#c8231d');
    tg.addColorStop(0.58, bodyMid);
    tg.addColorStop(1, bodyDark);
  } else {
    tg.addColorStop(0, bodyMid);
    tg.addColorStop(1, bodyDark);
  }
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.ellipse(0, 0, isNem ? 7.2 : 9.2, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = bodyDark;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Armor plates / dorsal spines
  if (pose === 'up') {
    for (let i = -1; i <= 2; i++) {
      const sy = i * 4.2;
      ctx.fillStyle = ridgeCol;
      ctx.beginPath();
      ctx.moveTo(0, sy - 2.2);
      ctx.lineTo(-2.1, sy + 1.8);
      ctx.lineTo(2.1, sy + 1.8);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Glowing chest ribs/plates facing forward-down
    ctx.strokeStyle = ridgeCol;
    ctx.lineWidth = 1.1;
    for (const ry of [-4, 0, 4]) {
      ctx.beginPath();
      ctx.moveTo(-4.5, ry);
      ctx.quadraticCurveTo(0, ry + 2.2, 4.5, ry);
      ctx.stroke();
    }
  }

  // 4. Neck & Horned Head (facing UP when 'up', snarling DOWN with glowing eyes when 'down')
  ctx.fillStyle = bodyDark;
  ctx.beginPath();
  ctx.moveTo(-6, dir * 10);
  ctx.lineTo(-8.5, dir * 18);
  ctx.lineTo(-3.5, dir * 26);
  ctx.lineTo(0, dir * 28);
  ctx.lineTo(3.5, dir * 26);
  ctx.lineTo(8.5, dir * 18);
  ctx.lineTo(6, dir * 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = isNem ? '#38bdf8' : bodyMid;
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Twin swept horns curving back
  ctx.strokeStyle = isNem ? '#67e8f9' : isInf ? '#fef08a' : '#2f1a22';
  ctx.lineWidth = 2.6;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 5.2, dir * 15);
    ctx.quadraticCurveTo(s * 10.5, dir * 11, s * 9.5, dir * 5.5);
    ctx.stroke();
  }

  if (pose === 'up') {
    // Crown crest ridge + subtle snout glow ahead
    ctx.fillStyle = ridgeCol;
    ctx.beginPath();
    ctx.moveTo(0, -25.5);
    ctx.lineTo(-2.5, -16);
    ctx.lineTo(2.5, -16);
    ctx.closePath();
    ctx.fill();
    if (isNem) {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-5, -22); ctx.quadraticCurveTo(-11, -18, -12, -13);
      ctx.moveTo(5, -22); ctx.quadraticCurveTo(11, -18, 12, -13);
      ctx.stroke();
    }
  } else {
    // Front-facing snarling head pointing DOWN with open molten/solar/frost jaws & 2 fierce eyes!
    ctx.fillStyle = ridgeCol;
    ctx.beginPath();
    ctx.moveTo(-4.2, 22);
    ctx.lineTo(0, 27.2);
    ctx.lineTo(4.2, 22);
    ctx.lineTo(0, 20.4);
    ctx.closePath();
    ctx.fill();
    // Two glowing dragon eyes
    ctx.fillStyle = eyeCol;
    ctx.beginPath();
    ctx.ellipse(-3.8, 18.2, 2.0, 1.35, 0.25, 0, Math.PI * 2);
    ctx.ellipse(3.8, 18.2, 2.0, 1.35, -0.25, 0, Math.PI * 2);
    ctx.fill();
    // Luminous whiskers on Nemesis Leviathan
    if (isNem) {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-5, 22); ctx.quadraticCurveTo(-12, 25, -13, 30);
      ctx.moveTo(5, 22); ctx.quadraticCurveTo(12, 25, 13, 30);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawDragonRider(
  ctx: CanvasRenderingContext2D,
  pose: 'up' | 'down' | 'side',
  time: number,
  moving: boolean,
  cloakColor: string
) {
  const capeWave = Math.sin(time * (moving ? 14 : 6)) * 2.5;
  ctx.save();
  if (pose === 'side') {
    ctx.translate(2, -6);
    // Flowing cape
    ctx.fillStyle = cloakColor;
    ctx.beginPath();
    ctx.moveTo(-2, -4);
    ctx.lineTo(-10 - capeWave, 2);
    ctx.lineTo(-9, 6);
    ctx.lineTo(-1, 3);
    ctx.closePath();
    ctx.fill();
    // Rider torso + metallic pauldron
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-3.5, -5, 7, 8);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-4, -5, 2.5, 3);
    // Head + hood/crown glint
    ctx.fillStyle = '#ecc3a3';
    ctx.beginPath();
    ctx.arc(0.5, -8.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, -9.2, 3.4, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (pose === 'up') {
    ctx.translate(0, -2);
    // Cloak billowing down behind rider
    ctx.fillStyle = cloakColor;
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.lineTo(4, -2);
    ctx.lineTo(5.8 + capeWave * 0.45, 9.5);
    ctx.lineTo(-5.8 + capeWave * 0.45, 9.5);
    ctx.closePath();
    ctx.fill();
    // Shoulders & armor back
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-4.5, -4, 9, 6.5);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-5.2, -4, 2.6, 3);
    ctx.fillRect(2.6, -4, 2.6, 3);
    // Helmet from behind
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, -7, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.translate(0, -2);
    // Cloak streaming UP behind rider toward tail
    ctx.fillStyle = cloakColor;
    ctx.beginPath();
    ctx.moveTo(-4.5, -1);
    ctx.lineTo(4.5, -1);
    ctx.lineTo(5.5 + capeWave * 0.4, -10.5);
    ctx.lineTo(-5.5 + capeWave * 0.4, -10.5);
    ctx.closePath();
    ctx.fill();
    // Armored chest + pauldrons
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-4.2, -3.5, 8.4, 7.2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-5.2, -3.5, 2.6, 3);
    ctx.fillRect(2.6, -3.5, 2.6, 3);
    // Face + visor brow facing down
    ctx.fillStyle = '#ecc3a3';
    ctx.beginPath();
    ctx.arc(0, 1.5, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, 0.2, 3.3, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAbyssalBody(ctx: CanvasRenderingContext2D, time: number, flap: number, whip: number) {
  const wingLift = flap * 11;
  // Back Wing (darker obsidian + molten red membrane)
  ctx.fillStyle = '#421015';
  ctx.beginPath();
  ctx.moveTo(-4, -4);
  ctx.quadraticCurveTo(-24, -28 + wingLift, -36, -12 + wingLift * 1.1);
  ctx.lineTo(-22, -2 + wingLift * 0.6);
  ctx.lineTo(-12, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ff6a1a';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Spiked Lava Tail (whips fiercely left/right during Abomination!)
  const tx1 = -16, ty1 = 2 + whip * 7;
  const tx2 = -28, ty2 = 4 + whip * 15;
  const tx3 = -38, ty3 = 2 + whip * 20;
  ctx.strokeStyle = '#25141b';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 3);
  ctx.quadraticCurveTo(tx1, ty1, tx2, ty2);
  ctx.lineTo(tx3, ty3);
  ctx.stroke();
  ctx.strokeStyle = '#ff5722';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-10, 3);
  ctx.quadraticCurveTo(tx1, ty1, tx2, ty2);
  ctx.stroke();
  // Glowing magma tail spines
  for (const [sx, sy] of [[tx1, ty1], [tx2, ty2], [tx3, ty3]]) {
    ctx.fillStyle = '#ff9800';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 5);
    ctx.lineTo(sx - 3, sy + 2);
    ctx.lineTo(sx + 3, sy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2d1c24';
    ctx.fillRect(sx - 1.5, sy - 2, 3, 4);
  }

  // Torso (3D obsidian armor with incandescent molten belly)
  const bg = ctx.createLinearGradient(0, -10, 0, 10);
  bg.addColorStop(0, '#3e2731');
  bg.addColorStop(0.55, '#1d1218');
  bg.addColorStop(1, '#c8231d');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(0, 1, 14, 8, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff521b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-6, 3); ctx.lineTo(-1, 5); ctx.lineTo(5, 2); ctx.lineTo(10, 4);
  ctx.stroke();

  // Jagged Obsidian Neck & Shoulders (matching attached model's spiky volcanic mane)
  ctx.fillStyle = '#2b1c24';
  for (let i = 0; i < 4; i++) {
    const sx = -4 + i * 4.5;
    ctx.beginPath();
    ctx.moveTo(sx, -4);
    ctx.lineTo(sx + 2, -13 - (i % 2) * 3);
    ctx.lineTo(sx + 5, -3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ff6d00';
  ctx.fillRect(-1, -7, 8, 2);

  // Front Wing (dramatic red-orange lava cracks between obsidian spars!)
  const wg = ctx.createLinearGradient(-4, -22, -32, 6);
  wg.addColorStop(0, '#b91c1c');
  wg.addColorStop(0.5, '#ef4444');
  wg.addColorStop(1, '#31141a');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.moveTo(2, -4);
  ctx.lineTo(-8, -28 + wingLift);
  ctx.lineTo(-34, -18 + wingLift * 1.25);
  ctx.lineTo(-27, -2 + wingLift * 0.7);
  ctx.lineTo(-18, -7 + wingLift * 0.5);
  ctx.lineTo(-12, 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#26141b';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Lava veins inside membrane
  ctx.strokeStyle = '#ffaa33';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-6, -24 + wingLift); ctx.lineTo(-14, -8 + wingLift * 0.5);
  ctx.moveTo(-8, -26 + wingLift); ctx.lineTo(-25, -13 + wingLift * 0.9);
  ctx.stroke();

  // Snarling Armored Head & Molten Jaw
  ctx.fillStyle = '#291a21';
  ctx.beginPath();
  ctx.moveTo(9, -3);
  ctx.lineTo(18, -9);
  ctx.lineTo(25, -3);
  ctx.lineTo(22, 3);
  ctx.lineTo(12, 3);
  ctx.closePath();
  ctx.fill();
  // Open glowing magma maw
  ctx.fillStyle = '#ff9100';
  ctx.beginPath();
  ctx.moveTo(16, -2); ctx.lineTo(24, -1); ctx.lineTo(21, 2.5); ctx.closePath();
  ctx.fill();
  // Glowing eyes
  ctx.fillStyle = Math.sin(time * 8) > 0 ? '#fff176' : '#ff6d00';
  ctx.fillRect(16, -6, 3, 2);
}

function drawInfernoBody(ctx: CanvasRenderingContext2D, time: number, flap: number, whip: number) {
  const wingLift = flap * 10;
  // Back Wing (ember-gold fringed)
  ctx.fillStyle = '#7c2d12';
  ctx.beginPath();
  ctx.moveTo(-4, -3);
  ctx.quadraticCurveTo(-22, -26 + wingLift, -33, -10 + wingLift * 1.1);
  ctx.lineTo(-14, 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Flaming Whip Tail with blazing tuft
  const tx = -33, ty = 3 + whip * 16;
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 2);
  ctx.quadraticCurveTo(-20, 1 + whip * 8, tx, ty);
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(tx, ty, 4.5 + Math.sin(time * 14) * 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7ed';
  ctx.beginPath();
  ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Solar-amber body
  const bg = ctx.createLinearGradient(0, -8, 0, 8);
  bg.addColorStop(0, '#f59e0b');
  bg.addColorStop(0.5, '#7c2d12');
  bg.addColorStop(1, '#f97316');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(0, 1, 13, 7, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Front Wing (blazing solar membrane matching reference model)
  const wg = ctx.createLinearGradient(0, -24, -30, 4);
  wg.addColorStop(0, '#facc15');
  wg.addColorStop(0.45, '#ea580c');
  wg.addColorStop(1, '#451a03');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.moveTo(2, -4);
  ctx.lineTo(-10, -26 + wingLift);
  ctx.lineTo(-32, -16 + wingLift * 1.2);
  ctx.lineTo(-22, -2 + wingLift * 0.65);
  ctx.lineTo(-12, 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Solar crested head
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.moveTo(9, -3);
  ctx.lineTo(17, -9);
  ctx.lineTo(24, -2.5);
  ctx.lineTo(19, 3);
  ctx.lineTo(11, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(11, -6); ctx.lineTo(15, -13); ctx.lineTo(18, -7); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(16, -6, 2.5, 2);
}

function drawNemesisBody(ctx: CanvasRenderingContext2D, time: number, flap: number, whip: number) {
  // Serpentine undulating midnight-navy leviathan with glowing icy-cyan fins!
  const wave1 = Math.sin(time * 6.5) * 4;
  const wave2 = Math.sin(time * 6.5 - 1.2) * 5;
  const wave3 = whip * 14;

  // Flowing icy-cyan tail fin
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(-26, wave2);
  ctx.lineTo(-40, wave3 - 9);
  ctx.lineTo(-35, wave3);
  ctx.lineTo(-41, wave3 + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Serpentine navy body
  ctx.strokeStyle = '#14203b';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(14, -4);
  ctx.quadraticCurveTo(2, wave1 - 2, -11, -wave1 + 2);
  ctx.quadraticCurveTo(-22, wave2 + 2, -32, wave3);
  ctx.stroke();

  // Luminous cyan ventral underbelly ridge
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.quadraticCurveTo(0, wave1 + 3, -12, -wave1 + 6);
  ctx.quadraticCurveTo(-22, wave2 + 5, -30, wave3 + 3);
  ctx.stroke();

  // Sweeping Pectoral & Dorsal Cyan Fins (signature look from attached Nemesis model!)
  const finLift = flap * 8;
  const drawFin = (fx: number, fy: number, fw: number, fh: number, dir: number) => {
    const fg = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh * dir);
    fg.addColorStop(0, '#0ea5e9');
    fg.addColorStop(0.65, '#67e8f9');
    fg.addColorStop(1, '#e0f2fe');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + fw * 0.4, fy + fh * dir + finLift * 0.4);
    ctx.lineTo(fx + fw, fy + fh * 0.4 * dir + finLift * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  };
  drawFin(8, -6, -15, -20, 1); // Tall crest dorsal fin
  drawFin(2, -1, -18, 16, 1); // Wing-like pectoral fin
  drawFin(-12, -wave1 - 2, -14, -13, 1); // Mid dorsal fin

  // Fierce horned leviathan head with glowing white eyes & whiskers
  ctx.fillStyle = '#0f1a33';
  ctx.beginPath();
  ctx.moveTo(10, -8);
  ctx.lineTo(22, -7);
  ctx.lineTo(26, -2);
  ctx.lineTo(18, 3);
  ctx.lineTo(10, 0);
  ctx.closePath();
  ctx.fill();
  // Luminous cyan whiskers
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(22, -1); ctx.quadraticCurveTo(27, 4, 24, 9);
  ctx.moveTo(19, 1); ctx.quadraticCurveTo(15, 7, 10, 10);
  ctx.stroke();
  // Piercing glowing white eye
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(18, -4.5, 2.8, 1.8, -0.25, 0, Math.PI * 2);
  ctx.fill();
}

export function drawDragonBreathStream(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  time: number,
  dragonId: DragonId,
  range: number
) {
  const outerCol =
    dragonId === 'nemesis_dragon'
      ? 'rgba(14, 165, 233, 0.38)'
      : dragonId === 'inferno_dragon'
      ? 'rgba(245, 158, 11, 0.42)'
      : 'rgba(239, 68, 68, 0.44)';
  const midCol =
    dragonId === 'nemesis_dragon'
      ? 'rgba(103, 232, 249, 0.65)'
      : dragonId === 'inferno_dragon'
      ? 'rgba(253, 224, 71, 0.68)'
      : 'rgba(255, 122, 24, 0.72)';
  const coreCol = dragonId === 'nemesis_dragon' ? '#f0f9ff' : '#fffbeb';

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const wobble = Math.sin(time * 28) * 5;
  const spread = 28 + Math.sin(time * 22) * 5;

  // Outer volumetric cone
  ctx.fillStyle = outerCol;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.quadraticCurveTo(range * 0.55, -spread * 0.65 + wobble, range, -spread);
  ctx.lineTo(range, spread);
  ctx.quadraticCurveTo(range * 0.55, spread * 0.65 + wobble, 0, 4);
  ctx.closePath();
  ctx.fill();

  // Mid elemental torrent
  ctx.fillStyle = midCol;
  ctx.beginPath();
  ctx.moveTo(0, -2.5);
  ctx.lineTo(range * 0.9, -spread * 0.55 + wobble * 0.6);
  ctx.lineTo(range * 0.9, spread * 0.55 + wobble * 0.6);
  ctx.lineTo(0, 2.5);
  ctx.closePath();
  ctx.fill();

  // White-hot / crystalline core beam
  ctx.fillStyle = coreCol;
  ctx.beginPath();
  ctx.moveTo(0, -1.5);
  ctx.lineTo(range * 0.72, -5 + wobble * 0.3);
  ctx.lineTo(range * 0.72, 5 + wobble * 0.3);
  ctx.lineTo(0, 1.5);
  ctx.closePath();
  ctx.fill();

  // Spiraling 3D ember / frost rings along beam
  for (let i = 0; i < 6; i++) {
    const t = ((time * 3.8 + i / 6) % 1);
    const rx = t * range * 0.95;
    const ry = Math.sin(time * 18 + i * 2) * (t * spread * 0.55);
    const sz = 2.5 + (1 - t) * 4.5;
    ctx.fillStyle = i % 2 === 0 ? coreCol : midCol;
    ctx.beginPath();
    ctx.arc(rx, ry, sz, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawDragonSkillStrike(
  ctx: CanvasRenderingContext2D,
  targetX: number,
  targetY: number,
  progress: number,
  dragonId: DragonId
) {
  const p = Math.max(0, Math.min(1, progress));
  const dropH = (1 - p) * 145;
  const col = dragonId === 'nemesis_dragon' ? '#38bdf8' : dragonId === 'inferno_dragon' ? '#f59e0b' : '#ff3d00';
  const hi = dragonId === 'nemesis_dragon' ? '#e0f2fe' : '#fef08a';

  ctx.save();
  // Target lock ring directly on enemy feet
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.6 + p * 1.4;
  ctx.globalAlpha = 0.55 + p * 0.45;
  ctx.beginPath();
  ctx.ellipse(targetX, targetY, 16 * (1.2 - p * 0.3), 10 * (1.2 - p * 0.3), 0, 0, Math.PI * 2);
  ctx.stroke();

  // Falling 3D lava spine / solar meteor / glacial lance
  const sy = targetY - dropH;
  ctx.globalAlpha = 1;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(targetX, sy + 8);
  ctx.lineTo(targetX - 7, sy - 16);
  ctx.lineTo(targetX, sy - 30);
  ctx.lineTo(targetX + 7, sy - 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = hi;
  ctx.beginPath();
  ctx.moveTo(targetX, sy + 4);
  ctx.lineTo(targetX - 3, sy - 14);
  ctx.lineTo(targetX + 3, sy - 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
