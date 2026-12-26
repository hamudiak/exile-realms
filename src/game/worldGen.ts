import { ENEMY_TEMPLATES, MAPS, NORMAL_MAP_MOD, RARE_ENEMY_MODS, TERRITORIES } from './biomes';
import {
  Critter,
  CritterKind,
  Enemy,
  EnemyArchetype,
  EnemyRarity,
  MapId,
  MapModifier,
  PropType,
  TerritoryId,
  TileType,
  WorldMap,
  WorldProp
} from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2d(x: number, y: number, seed: number): number {
  let h = x * 374761393 + y * 668265263 + seed * 1442695041;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, scale: number, seed: number): number {
  const gx = x / scale;
  const gy = y / scale;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2d(ix, iy, seed);
  const b = hash2d(ix + 1, iy, seed);
  const c = hash2d(ix, iy + 1, seed);
  const d = hash2d(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function pickWeighted<T extends string>(weights: Partial<Record<T, number>>, rng: () => number): T {
  const entries = Object.entries(weights) as [T, number][];
  let total = 0;
  for (const [, w] of entries) total += w;
  let r = rng() * total;
  for (const [k, w] of entries) {
    r -= w;
    if (r <= 0) return k;
  }
  return entries[0][0];
}

function makeEnemyEntity(
  id: number,
  arch: EnemyArchetype,
  x: number,
  y: number,
  lv: number,
  rarity: EnemyRarity,
  tid: TerritoryId,
  modifier: MapModifier,
  rng: () => number,
  overrideName?: string
): Enemy {
  const tpl = ENEMY_TEMPLATES[arch];
  const lvScale = 1 + (lv - 1) * 0.22;
  const rHp =
    rarity === 'elite_boss' ? 3.75 : rarity === 'miniboss' ? 12.6 : rarity === 'rare' ? 2.4 : rarity === 'magic' ? 1.5 : 1;
  const rDmg =
    rarity === 'elite_boss' ? 3.45 : rarity === 'miniboss' ? 4.95 : rarity === 'rare' ? 1.4 : rarity === 'magic' ? 1.2 : 1;
  const maxHp = Math.round(tpl.hp * lvScale * rHp * modifier.monsterHpMult);
  const damage = Math.round(tpl.damage * (1 + (lv - 1) * 0.14) * rDmg * modifier.monsterDmgMult);
  const mods: string[] = [];
  if (rarity === 'rare' || rarity === 'miniboss') {
    const m1 = RARE_ENEMY_MODS[Math.floor(rng() * RARE_ENEMY_MODS.length)];
    let m2 = RARE_ENEMY_MODS[Math.floor(rng() * RARE_ENEMY_MODS.length)];
    if (m2 === m1) m2 = RARE_ENEMY_MODS[(RARE_ENEMY_MODS.indexOf(m1) + 1) % RARE_ENEMY_MODS.length];
    mods.push(m1, m2);
  } else if (rarity === 'magic') {
    mods.push('Augmented');
  }
  const isBossLike = rarity === 'elite_boss' || rarity === 'miniboss';
  return {
    id,
    archetype: arch,
    name: overrideName ?? (rarity === 'rare' ? `Frenzied ${tpl.name}` : rarity === 'magic' ? `Dire ${tpl.name}` : tpl.name),
    level: lv,
    rarity,
    mods,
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
    speed: tpl.speed * (mods.includes('Hasted') || mods.includes('Swift') ? 1.2 : 1),
    radius: rarity === 'miniboss' ? Math.max(11, tpl.radius + 3) : tpl.radius,
    aggroRange: isBossLike ? Math.max(195, tpl.aggroRange) : tpl.aggroRange,
    attackRange: tpl.attackRange,
    attackCooldown: tpl.attackCooldown,
    attackTimer: rng() * 0.5,
    behavior: rarity === 'elite_boss' ? 'boss' : rarity === 'miniboss' ? 'boss' : tpl.behavior,
    animTimer: rng() * 6,
    hitFlash: 0,
    chillTimer: 0,
    igniteTimer: 0,
    igniteDps: 0,
    shockTimer: 0,
    facing: 1,
    bossPhaseTimer: isBossLike ? (rarity === 'miniboss' ? 4.4 : 3.2) : undefined,
    bossPattern: 0,
    aiStateTimer: rng() * 2
  };
}

function makeCritter(id: number, kind: CritterKind, x: number, y: number, rng: () => number): Critter {
  return {
    id,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    timer: 0.8 + rng() * 2.4,
    facing: rng() < 0.5 ? -1 : 1,
    anim: rng() * 8,
    state: 'idle',
    breathPhase: rng() * Math.PI * 2,
    hopZ: 0,
    hopVz: 0
  };
}

function bakeTerrain(
  width: number,
  height: number,
  tileSize: number,
  tiles: TileType[],
  territories: TerritoryId[],
  mapId: MapId,
  seed: number
): { terrainCanvas: HTMLCanvasElement; minimapCanvas: HTMLCanvasElement } {
  const mapDef = MAPS[mapId];
  const idx = (tx: number, ty: number) => ty * width + tx;
  const inBounds = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < width && ty < height;
  const isRoadLike = (tx: number, ty: number) => {
    if (!inBounds(tx, ty)) return false;
    const t = tiles[idx(tx, ty)];
    return t === 'road' || t === 'bridge';
  };

  const terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = width * tileSize;
  terrainCanvas.height = height * tileSize;
  const tctx = terrainCanvas.getContext('2d')!;
  tctx.imageSmoothingEnabled = false;

  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const tDef = TERRITORIES[territories[idx(tx, ty)]];
      const tile = tiles[idx(tx, ty)];
      const px = tx * tileSize;
      const py = ty * tileSize;
      const h = hash2d(tx, ty, seed + 7);
      const nMacro = valueNoise(tx, ty, 6.5, seed + 41);

      tctx.fillStyle = tDef.groundColors[0];
      tctx.fillRect(px, py, tileSize, tileSize);

      if (nMacro > 0.58) {
        tctx.fillStyle = tDef.groundColors[1];
        tctx.fillRect(px, py, tileSize, tileSize);
      } else if (nMacro < 0.34) {
        tctx.fillStyle = tDef.groundColors[2];
        tctx.fillRect(px, py, tileSize, tileSize);
      }

      for (let s = 0; s < 10; s++) {
        const sh1 = hash2d(tx * 13 + s, ty * 17 + s, seed + 3);
        const sh2 = hash2d(tx * 29 + s, ty * 7 + s, seed + 19);
        const sx = px + Math.floor(sh1 * 14);
        const sy = py + Math.floor(sh2 * 14);
        if (s % 4 === 0) {
          tctx.fillStyle = tDef.groundColors[3];
          tctx.fillRect(sx, sy, 2, 1);
          tctx.fillRect(sx + 1, sy - 1, 1, 1);
        } else if (s % 3 === 0) {
          tctx.fillStyle = tDef.groundColors[2];
          tctx.fillRect(sx, sy, 2, 2);
        } else {
          tctx.fillStyle = tDef.groundColors[1];
          tctx.fillRect(sx, sy, 2, 1);
        }
      }

      if (tile === 'road') {
        const up = isRoadLike(tx, ty - 1);
        const down = isRoadLike(tx, ty + 1);
        const left = isRoadLike(tx - 1, ty);
        const right = isRoadLike(tx + 1, ty);
        tctx.fillStyle = tDef.roadColor;
        tctx.fillRect(px, py, tileSize, tileSize);
        if (!up) {
          tctx.fillStyle = tDef.roadEdge;
          tctx.fillRect(px, py, tileSize, 2);
          for (let ox = 0; ox < tileSize; ox += 4) {
            if (hash2d(tx * 4 + ox, ty, seed + 51) > 0.45) {
              tctx.fillStyle = tDef.groundColors[0];
              tctx.fillRect(px + ox, py, 3, 2);
              tctx.fillStyle = tDef.roadEdge;
              tctx.fillRect(px + ox, py + 2, 3, 1);
            }
          }
        }
        if (!down) {
          tctx.fillStyle = tDef.roadEdge;
          tctx.fillRect(px, py + tileSize - 2, tileSize, 2);
          for (let ox = 0; ox < tileSize; ox += 4) {
            if (hash2d(tx * 4 + ox, ty, seed + 59) > 0.45) {
              tctx.fillStyle = tDef.groundColors[2];
              tctx.fillRect(px + ox, py + tileSize - 2, 3, 2);
              tctx.fillStyle = tDef.roadEdge;
              tctx.fillRect(px + ox, py + tileSize - 3, 3, 1);
            }
          }
        }
        if (!left) {
          tctx.fillStyle = tDef.roadEdge;
          tctx.fillRect(px, py, 2, tileSize);
        }
        if (!right) {
          tctx.fillStyle = tDef.roadEdge;
          tctx.fillRect(px + tileSize - 2, py, 2, tileSize);
        }
        for (let r = 0; r < 4; r++) {
          const rh1 = hash2d(tx * 9 + r, ty * 5 + r, seed + 71);
          const rh2 = hash2d(tx * 3 + r, ty * 11 + r, seed + 73);
          tctx.fillStyle = r % 2 === 0 ? tDef.roadEdge : '#b08b63';
          tctx.globalAlpha = 0.4;
          tctx.fillRect(px + 2 + Math.floor(rh1 * 12), py + 2 + Math.floor(rh2 * 12), 2, 1);
          tctx.globalAlpha = 1;
        }
      } else if (tile === 'ruin_floor') {
        const rf = tDef.ruinFloor ?? '#5d605d';
        tctx.fillStyle = '#2d3035';
        tctx.fillRect(px, py, tileSize, tileSize);
        tctx.fillStyle = rf;
        tctx.fillRect(px + 1, py + 1, 6, 6);
        tctx.fillRect(px + 9, py + 1, 6, 6);
        tctx.fillRect(px + 1, py + 9, 6, 6);
        tctx.fillRect(px + 9, py + 9, 6, 6);
        tctx.fillStyle = '#7b7f7c';
        tctx.fillRect(px + 1, py + 1, 4, 1);
        tctx.fillRect(px + 9, py + 9, 4, 1);
      } else if (tile === 'cliff') {
        tctx.fillStyle = tDef.cliffTop;
        tctx.fillRect(px, py, tileSize, 5);
        tctx.fillStyle = '#141518';
        tctx.fillRect(px, py + 5, tileSize, 1);
        tctx.fillStyle = tDef.cliffFace;
        tctx.fillRect(px, py + 6, tileSize, 7);
        tctx.fillStyle = tDef.cliffDark;
        tctx.fillRect(px, py + 12, tileSize, 4);
      } else if (tile === 'water') {
        tctx.fillStyle = mapDef.waterBase;
        tctx.fillRect(px, py, tileSize, tileSize);
        tctx.fillStyle = mapDef.waterMid;
        tctx.globalAlpha = 0.45;
        tctx.fillRect(px + 3, py + 2, 4, 12);
        tctx.fillRect(px + 10, py, 3, 14);
        tctx.globalAlpha = 1;
        const leftLand = tx > 0 && tiles[idx(tx - 1, ty)] !== 'water' && tiles[idx(tx - 1, ty)] !== 'bridge';
        const rightLand = tx < width - 1 && tiles[idx(tx + 1, ty)] !== 'water' && tiles[idx(tx + 1, ty)] !== 'bridge';
        if (leftLand) {
          tctx.fillStyle = mapDef.waterBank;
          tctx.fillRect(px, py, 4, tileSize);
          tctx.fillStyle = mapDef.waterFoam;
          tctx.fillRect(px + 4, py + ((ty % 2) * 4), 1, 7);
        }
        if (rightLand) {
          tctx.fillStyle = mapDef.waterBank;
          tctx.fillRect(px + tileSize - 4, py, 4, tileSize);
          tctx.fillStyle = mapDef.waterFoam;
          tctx.fillRect(px + tileSize - 5, py + (((ty + 1) % 2) * 5), 1, 7);
        }
      } else if (tile === 'bridge') {
        const plank = mapDef.bridgeStyle === 'iron' ? '#494e59' : mapDef.bridgeStyle === 'frost_wood' ? '#7b6c61' : '#946138';
        const plankHi = mapDef.bridgeStyle === 'iron' ? '#636a78' : mapDef.bridgeStyle === 'frost_wood' ? '#96867a' : '#b57b4a';
        const dark = mapDef.bridgeStyle === 'iron' ? '#252830' : '#422816';
        const rail = mapDef.bridgeStyle === 'iron' ? '#7e8696' : '#c9935b';
        tctx.fillStyle = dark;
        tctx.fillRect(px, py, tileSize, tileSize);
        for (let px2 = 1; px2 < tileSize; px2 += 4) {
          tctx.fillStyle = plank;
          tctx.fillRect(px + px2, py + 1, 3, tileSize - 2);
          tctx.fillStyle = plankHi;
          tctx.fillRect(px + px2, py + 1, 1, tileSize - 2);
        }
        if (ty > 0 && tiles[idx(tx, ty - 1)] !== 'bridge') {
          tctx.fillStyle = dark;
          tctx.fillRect(px, py, tileSize, 4);
          tctx.fillStyle = rail;
          tctx.fillRect(px, py + 1, tileSize, 2);
        }
        if (ty < height - 1 && tiles[idx(tx, ty + 1)] !== 'bridge') {
          tctx.fillStyle = dark;
          tctx.fillRect(px, py + tileSize - 4, tileSize, 4);
          tctx.fillStyle = rail;
          tctx.fillRect(px, py + tileSize - 3, tileSize, 2);
        }
      }
      void h;
    }
  }

  const minimapCanvas = document.createElement('canvas');
  minimapCanvas.width = width;
  minimapCanvas.height = height;
  const mctx = minimapCanvas.getContext('2d')!;
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const tile = tiles[idx(tx, ty)];
      const tDef = TERRITORIES[territories[idx(tx, ty)]];
      if (tile === 'water') mctx.fillStyle = mapDef.waterMid;
      else if (tile === 'bridge') mctx.fillStyle = '#d4a35a';
      else if (tile === 'road') mctx.fillStyle = '#9e7c58';
      else if (tile === 'cliff') mctx.fillStyle = '#29221d';
      else if (tile === 'ruin_floor') mctx.fillStyle = '#8b8e8b';
      else mctx.fillStyle = tDef.minimapColor;
      mctx.fillRect(tx, ty, 1, 1);
    }
  }

  return { terrainCanvas, minimapCanvas };
}

export const SERVER_SHARD_COUNT = 3;

export function getFixedMapSeed(mapId: MapId): number {
  let h = 2166136261;
  for (let i = 0; i < mapId.length; i++) {
    h ^= mapId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 900000) + 10000;
}

export function generateVoidSanctum(
  seed = getFixedMapSeed('void_sanctum'),
  modifier: MapModifier = NORMAL_MAP_MOD,
  playerLevel = 1,
  sourceMapId: MapId = 'verdant_expanse'
): WorldMap {
  const width = 56;
  const height = 56;
  const tileSize = 16;
  const rng = mulberry32(seed);
  const tiles: TileType[] = new Array(width * height).fill('water');
  const territories: TerritoryId[] = new Array(width * height).fill('void_sanctum_arena');
  const idx = (tx: number, ty: number) => ty * width + tx;

  const cx = 28;
  const cy = 28;
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const d = Math.hypot(tx - cx, ty - cy);
      if (d < 19.5 + Math.sin(Math.atan2(ty - cy, tx - cx) * 6) * 2.2) {
        tiles[idx(tx, ty)] = d < 12 ? 'ruin_floor' : 'ground';
      }
    }
  }

  const spawnX = cx * tileSize + 8;
  const spawnY = (cy + 14) * tileSize + 8;
  const bossArenaX = cx * tileSize + 8;
  const bossArenaY = (cy - 5) * tileSize + 8;

  const props: WorldProp[] = [];
  let propId = 1;
  // Ring of glowing void monoliths
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rx = Math.round(cx + Math.cos(a) * 16) * tileSize + 8;
    const ry = Math.round(cy + Math.sin(a) * 16) * tileSize + 8;
    props.push({
      id: propId++,
      type: i % 3 === 0 ? 'crystal_spire' : 'void_monolith',
      x: rx,
      y: ry,
      solid: true,
      radius: 8,
      variant: 0,
      territory: 'void_sanctum_arena',
      glowColor: i % 3 === 0 ? '#5cf0ff' : '#c96bff',
      glowRadius: 52
    });
  }
  // Treasure chests guarding the sanctum edges
  for (const [ox, oy] of [[-10, 6], [10, 6], [-11, -8], [11, -8]]) {
    props.push({
      id: propId++,
      type: 'chest',
      x: (cx + ox) * tileSize + 8,
      y: (cy + oy) * tileSize + 8,
      solid: true,
      radius: 7,
      variant: 0,
      territory: 'void_sanctum_arena',
      glowColor: '#e08aff',
      glowRadius: 34
    });
  }
  // Shrines inside
  props.push({
    id: propId++,
    type: 'shrine_regen',
    x: (cx - 6) * tileSize + 8,
    y: (cy + 10) * tileSize + 8,
    solid: true,
    radius: 8,
    variant: 0,
    territory: 'void_sanctum_arena',
    glowColor: '#54eb7e',
    glowRadius: 48
  });

  const src = MAPS[sourceMapId] ?? MAPS.verdant_expanse;
  const mapLvDelta = Math.max(0, src.bossLevel - 6);
  const scaledMod: MapModifier = {
    ...modifier,
    monsterHpMult: +(modifier.monsterHpMult * (1 + mapLvDelta * 0.14)).toFixed(2),
    monsterDmgMult: +(modifier.monsterDmgMult * (1 + mapLvDelta * 0.1)).toFixed(2),
    rarityMult: +(modifier.rarityMult * (1 + mapLvDelta * 0.09)).toFixed(2),
    xpMult: +(modifier.xpMult * (1 + mapLvDelta * 0.1)).toFixed(2)
  };
  const baseLv = Math.max(src.bossLevel + 2, playerLevel + 1);
  const enemies: Enemy[] = [];
  let eid = 1;
  // 2 Normal Void Mini-Boss Guardians (3x boss stats + map-level Void scaling)
  enemies.push(makeEnemyEntity(eid++, 'void_stalker', (cx - 8) * tileSize, (cy + 2) * tileSize, baseLv, 'miniboss', 'void_sanctum_arena', scaledMod, rng, 'Void Warden Kael'));
  enemies.push(makeEnemyEntity(eid++, 'chaos_weaver', (cx + 8) * tileSize, (cy + 2) * tileSize, baseLv, 'miniboss', 'void_sanctum_arena', scaledMod, rng, 'Rift Herald Xyr'));
  // Void pack minions
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ex = (cx + Math.cos(a) * 11) * tileSize;
    const ey = (cy + Math.sin(a) * 10) * tileSize;
    const arch: EnemyArchetype = i % 3 === 0 ? 'slime_void' : i % 2 === 0 ? 'void_stalker' : 'chaos_weaver';
    enemies.push(makeEnemyEntity(eid++, arch, ex, ey, baseLv - 1, i % 3 === 0 ? 'magic' : 'normal', 'void_sanctum_arena', scaledMod, rng));
  }
  // Final Void Sanctum Elite Boss (3x boss stats + map-level Void scaling)
  enemies.push(makeEnemyEntity(eid++, 'boss_azathul', bossArenaX, bossArenaY, baseLv + 2, 'elite_boss', 'void_sanctum_arena', scaledMod, rng, 'Azathul, Sovereign of the Breach'));

  const { terrainCanvas, minimapCanvas } = bakeTerrain(width, height, tileSize, tiles, territories, 'void_sanctum', seed);

  return {
    id: 'void_sanctum',
    seed,
    modifier: scaledMod,
    width,
    height,
    tileSize,
    tiles,
    territories,
    props,
    enemies,
    critters: [],
    spawnX,
    spawnY,
    bossArenaX,
    bossArenaY,
    portalX: spawnX,
    portalY: spawnY,
    terrainCanvas,
    minimapCanvas,
    explored: new Uint8Array(width * height).fill(1),
    bossDefeated: false
  };
}

export function generateWorld(
  mapId: MapId,
  seed = getFixedMapSeed(mapId),
  modifier: MapModifier = NORMAL_MAP_MOD
): WorldMap {
  if (mapId === 'void_sanctum') {
    return generateVoidSanctum(seed, modifier, 12);
  }
  const mapDef = MAPS[mapId];
  const width = 96;
  const height = 96;
  const tileSize = 16;
  const rng = mulberry32(seed);

  const tiles: TileType[] = new Array(width * height).fill('ground');
  const territories: TerritoryId[] = new Array(width * height);
  const idx = (tx: number, ty: number) => ty * width + tx;
  const inBounds = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < width && ty < height;

  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const wx = tx + (valueNoise(tx, ty, 12, seed + 11) - 0.5) * 14;
      const wy = ty + (valueNoise(tx, ty, 12, seed + 29) - 0.5) * 14;
      let best: TerritoryId = mapDef.territories[0];
      let bestDist = Infinity;
      for (const tid of mapDef.territories) {
        const t = TERRITORIES[tid];
        const d = Math.hypot(wx - t.anchor.tx, wy - t.anchor.ty);
        if (d < bestDist) { bestDist = d; best = tid; }
      }
      territories[idx(tx, ty)] = best;
    }
  }

  const riverCenterX = (ty: number) =>
    Math.round(58 + Math.sin(ty * 0.085 + seed * 0.01) * 6 + Math.cos(ty * 0.04) * 3);

  for (let ty = 0; ty < height; ty++) {
    const cx = riverCenterX(ty);
    for (let dx = -2; dx <= 1; dx++) {
      if (inBounds(cx + dx, ty)) tiles[idx(cx + dx, ty)] = 'water';
    }
  }

  const spawnTx = 22, spawnTy = 72, bossTx = 79, bossTy = 20;
  for (let ty = bossTy - 7; ty <= bossTy + 7; ty++) {
    for (let tx = bossTx - 8; tx <= bossTx + 8; tx++) {
      if (inBounds(tx, ty) && Math.hypot(tx - bossTx, ty - bossTy) < 7.2) tiles[idx(tx, ty)] = 'ruin_floor';
    }
  }

  const carveRoad = (x0: number, y0: number, x1: number, y1: number) => {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.2);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const wiggle = Math.sin(t * Math.PI * 2 + seed * 0.1) * 2.8;
      const len = Math.max(1, Math.hypot(x1 - x0, y1 - y0));
      const nx = Math.round(x0 + (x1 - x0) * t + (wiggle * (y1 - y0)) / len);
      const ny = Math.round(y0 + (y1 - y0) * t - (wiggle * (x1 - x0)) / len);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const rx = nx + dx, ry = ny + dy;
          if (!inBounds(rx, ry)) continue;
          if (Math.abs(dx) + Math.abs(dy) > 1 && i % 2 === 0) continue;
          const cur = tiles[idx(rx, ry)];
          if (cur === 'water') tiles[idx(rx, ry)] = 'bridge';
          else if (cur !== 'bridge' && cur !== 'ruin_floor') tiles[idx(rx, ry)] = 'road';
        }
      }
    }
  };

  carveRoad(spawnTx, spawnTy, 44, 62);
  carveRoad(44, 62, 24, 28);
  carveRoad(44, 62, riverCenterX(60) + 12, 60);
  carveRoad(riverCenterX(60) + 12, 60, 78, 72);
  carveRoad(riverCenterX(60) + 12, 60, bossTx, bossTy + 8);
  carveRoad(24, 28, riverCenterX(24) + 12, 24);
  carveRoad(riverCenterX(24) + 12, 24, bossTx - 7, bossTy);
  carveRoad(spawnTx - 9, spawnTy + 4, spawnTx + 11, spawnTy - 5);

  const bridgeLanterns: { x: number; y: number }[] = [];
  for (let ty = 2; ty < height - 2; ty++) {
    const cx = riverCenterX(ty);
    let hasBridge = false;
    for (let dx = -2; dx <= 1; dx++) if (tiles[idx(cx + dx, ty)] === 'bridge') hasBridge = true;
    if (hasBridge) {
      const aboveBridge =
        tiles[idx(riverCenterX(ty - 1), ty - 1)] === 'bridge' ||
        tiles[idx(riverCenterX(ty - 1) - 1, ty - 1)] === 'bridge';
      if (!aboveBridge) {
        const bHeight = 3;
        for (let by = ty; by < Math.min(height - 1, ty + bHeight); by++) {
          const bcx = riverCenterX(by);
          for (let dx = -2; dx <= 1; dx++) tiles[idx(bcx + dx, by)] = 'bridge';
          tiles[idx(bcx - 3, by)] = 'road';
          tiles[idx(bcx + 2, by)] = 'road';
        }
        bridgeLanterns.push(
          { x: (cx - 3.2) * tileSize, y: (ty - 0.1) * tileSize },
          { x: (cx + 2.8) * tileSize, y: (ty - 0.1) * tileSize },
          { x: (cx - 3.2) * tileSize, y: (ty + bHeight + 0.2) * tileSize },
          { x: (cx + 2.8) * tileSize, y: (ty + bHeight + 0.2) * tileSize }
        );
        ty += bHeight + 2;
      }
    }
  }

  for (let i = 0; i < 16; i++) {
    const cx = 8 + Math.floor(rng() * (width - 16));
    const cy = 8 + Math.floor(rng() * (height - 16));
    const len = 5 + Math.floor(rng() * 7);
    if (Math.hypot(cx - spawnTx, cy - spawnTy) < 12 || Math.hypot(cx - bossTx, cy - bossTy) < 12) continue;
    for (let dx = 0; dx < len; dx++) {
      const tx = cx + dx;
      const ty = cy + (dx % 4 === 3 ? (rng() < 0.5 ? 1 : -1) : 0);
      if (!inBounds(tx, ty) || Math.abs(tx - riverCenterX(ty)) < 5) continue;
      let clear = true;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (inBounds(tx + ox, ty + oy)) {
            const ct = tiles[idx(tx + ox, ty + oy)];
            if (ct !== 'ground' && ct !== 'cliff') clear = false;
          }
        }
      }
      if (clear) tiles[idx(tx, ty)] = 'cliff';
    }
  }

  const props: WorldProp[] = [];
  let propId = 1;
  const useBrazier = mapDef.bridgeStyle === 'iron';
  for (const pos of bridgeLanterns) {
    props.push({
      id: propId++, type: useBrazier ? 'brazier' : 'lantern_post',
      x: pos.x, y: pos.y, solid: true, radius: 4, variant: 0,
      territory: territories[idx(Math.floor(pos.x / tileSize), Math.floor(pos.y / tileSize))] ?? mapDef.territories[0],
      glowColor: useBrazier ? '#ff7d30' : '#ffb444', glowRadius: 56
    });
  }

  const spawnX = spawnTx * tileSize + 8;
  const spawnY = spawnTy * tileSize + 8;
  const portalX = (spawnTx - 3) * tileSize + 8;
  const portalY = (spawnTy - 2) * tileSize + 8;
  props.push({
    id: propId++, type: 'map_portal', x: portalX, y: portalY,
    solid: true, radius: 10, variant: 0, territory: mapDef.territories[0],
    glowColor: '#5fd4ff', glowRadius: 68
  });
  props.push({
    id: propId++, type: useBrazier ? 'brazier' : 'lantern_post', x: portalX - 24, y: portalY + 8,
    solid: true, radius: 4, variant: 0, territory: mapDef.territories[0], glowColor: '#ffb444', glowRadius: 48
  });
  props.push({
    id: propId++, type: useBrazier ? 'brazier' : 'lantern_post', x: portalX + 24, y: portalY + 8,
    solid: true, radius: 4, variant: 0, territory: mapDef.territories[0], glowColor: '#ffb444', glowRadius: 48
  });

  const shrinePositions: { tx: number; ty: number; type: PropType; glow: string }[] = [
    { tx: 26, ty: 32, type: 'shrine_haste', glow: '#4db8ff' },
    { tx: 76, ty: 68, type: 'shrine_fortune', glow: '#ffcf54' },
    { tx: 46, ty: 56, type: 'shrine_regen', glow: '#54eb7e' }
  ];
  for (const s of shrinePositions) {
    if (tiles[idx(s.tx, s.ty)] === 'water' || tiles[idx(s.tx, s.ty)] === 'cliff') tiles[idx(s.tx, s.ty)] = 'ground';
    props.push({
      id: propId++, type: s.type, x: s.tx * tileSize + 8, y: s.ty * tileSize + 8,
      solid: true, radius: 8, variant: 0, territory: territories[idx(s.tx, s.ty)],
      glowColor: s.glow, glowRadius: 52
    });
  }

  for (let i = 0; i < 8; i++) {
    for (let tries = 0; tries < 40; tries++) {
      const tx = 10 + Math.floor(rng() * (width - 20));
      const ty = 10 + Math.floor(rng() * (height - 20));
      if (tiles[idx(tx, ty)] !== 'ground') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 10 || Math.hypot(tx - bossTx, ty - bossTy) < 8) continue;
      if (props.some((p) => Math.hypot(p.x - tx * tileSize, p.y - ty * tileSize) < 42)) continue;
      props.push({
        id: propId++, type: 'chest', x: tx * tileSize + 8, y: ty * tileSize + 8,
        solid: true, radius: 7, variant: 0, territory: territories[idx(tx, ty)],
        glowColor: '#ffd466', glowRadius: 28
      });
      break;
    }
  }

  for (let ty = 2; ty < height - 2; ty++) {
    for (let tx = 2; tx < width - 2; tx++) {
      if (tiles[idx(tx, ty)] !== 'ground') continue;
      const px = tx * tileSize + 8;
      const py = ty * tileSize + 8;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 6 || Math.hypot(tx - bossTx, ty - bossTy) < 8) continue;

      const nearRoadOrBridge =
        tiles[idx(tx - 1, ty)] === 'road' || tiles[idx(tx + 1, ty)] === 'road' ||
        tiles[idx(tx, ty - 1)] === 'road' || tiles[idx(tx, ty + 1)] === 'road' ||
        tiles[idx(tx - 1, ty)] === 'bridge' || tiles[idx(tx + 1, ty)] === 'bridge';

      const tDef = TERRITORIES[territories[idx(tx, ty)]];
      const forestPatch = valueNoise(tx, ty, 7, seed + 101);
      const nearWater = tiles[idx(tx - 1, ty)] === 'water' || tiles[idx(tx + 1, ty)] === 'water';
      if (nearWater && rng() < 0.22 && mapDef.riverStyle === 'water') {
        props.push({ id: propId++, type: 'cattail', x: px, y: py, solid: false, radius: 0, variant: 0, territory: tDef.id });
        continue;
      }

      const treeChance = tDef.treeDensity * (forestPatch > 0.45 ? 1.8 : 0.45);
      if (!nearRoadOrBridge && rng() < treeChance) {
        const treeType = pickWeighted(tDef.treeWeights, rng);
        if (!props.some((p) => p.solid && Math.hypot(p.x - px, p.y - py) < 22)) {
          props.push({
            id: propId++, type: treeType, x: px + (rng() - 0.5) * 6, y: py + (rng() - 0.5) * 6,
            solid: true, radius: treeType === 'crystal_spire' || treeType === 'void_monolith' ? 7 : 6,
            variant: rng() < 0.5 ? 0 : 1, territory: tDef.id,
            glowColor: treeType === 'crystal_spire' ? '#55e8ff' : treeType === 'void_monolith' ? '#b86bff' : undefined,
            glowRadius: treeType === 'crystal_spire' || treeType === 'void_monolith' ? 38 : undefined
          });
          continue;
        }
      }

      if (rng() < tDef.detailDensity) {
        const detailType = pickWeighted(tDef.detailWeights, rng);
        const solid = detailType === 'rock' || detailType === 'gravestone' || detailType === 'stump';
        props.push({
          id: propId++, type: detailType, x: px + (rng() - 0.5) * 6, y: py + (rng() - 0.5) * 6,
          solid, radius: solid ? 5 : 0, variant: 0, territory: tDef.id
        });
      }
    }
  }

  for (let ty = 0; ty < height; ty += 2) {
    for (const tx of [1, width - 2]) {
      if (tiles[idx(tx, ty)] === 'ground') {
        const tDef = TERRITORIES[territories[idx(tx, ty)]];
        props.push({
          id: propId++, type: pickWeighted(tDef.treeWeights, rng),
          x: tx * tileSize + 8, y: ty * tileSize + 8, solid: true, radius: 7, variant: 0, territory: tDef.id
        });
      }
    }
  }

  const critters: Critter[] = [];
  let critId = 1;
  for (let i = 0; i < 20; i++) {
    const tx = 8 + Math.floor(rng() * (width - 16));
    const ty = 8 + Math.floor(rng() * (height - 16));
    if (tiles[idx(tx, ty)] !== 'ground' && tiles[idx(tx, ty)] !== 'road') continue;
    const tDef = TERRITORIES[territories[idx(tx, ty)]];
    if (!tDef.critters || tDef.critters.length === 0) continue;
    const kind = tDef.critters[Math.floor(rng() * tDef.critters.length)];
    critters.push(makeCritter(critId++, kind, tx * tileSize + 8, ty * tileSize + 8, rng));
  }
  if (mapId === 'verdant_expanse') {
    critters.push(
      makeCritter(critId++, 'chicken', spawnX - 38, spawnY + 18, rng),
      makeCritter(critId++, 'cow', spawnX + 54, spawnY + 26, rng),
      makeCritter(critId++, 'rabbit', spawnX - 18, spawnY - 36, rng),
      makeCritter(critId++, 'rabbit', spawnX + 42, spawnY - 34, rng)
    );
  }

  const enemies: Enemy[] = [];
  let enemyId = 1;

  if (mapId === 'verdant_expanse') {
    enemies.push(makeEnemyEntity(enemyId++, 'slime_green', spawnX - 88, spawnY - 26, 1, 'normal', 'whispering_meadows', modifier, rng));
    enemies.push(makeEnemyEntity(enemyId++, 'slime_green', spawnX + 94, spawnY - 12, 1, 'normal', 'whispering_meadows', modifier, rng));
  }

  // Spawn 1 named Normal Mini-Boss in each non-boss territory (safely far from starting camp!)
  for (const tid of mapDef.territories) {
    const tDef = TERRITORIES[tid];
    if (!tDef.miniBoss) continue;
    let bx = tDef.anchor.tx * tileSize + 8;
    let by = tDef.anchor.ty * tileSize + 8;
    for (let tries = 0; tries < 60; tries++) {
      const spread = tid === mapDef.territories[0] ? 28 : 16;
      const tx = Math.max(6, Math.min(width - 7, Math.round(tDef.anchor.tx + (rng() - 0.5) * spread)));
      const ty = Math.max(6, Math.min(height - 7, Math.round(tDef.anchor.ty + (rng() - 0.5) * spread)));
      if ((tiles[idx(tx, ty)] === 'ground' || tiles[idx(tx, ty)] === 'road') && Math.hypot(tx - spawnTx, ty - spawnTy) > 18) {
        bx = tx * tileSize + 8;
        by = ty * tileSize + 8;
        break;
      }
    }
    if (Math.hypot(bx / tileSize - spawnTx, by / tileSize - spawnTy) <= 18) {
      bx = (spawnTx + 19) * tileSize + 8;
      by = Math.max(10, spawnTy - 12) * tileSize + 8;
    }
    enemies.push(
      makeEnemyEntity(enemyId++, tDef.miniBoss.archetype, bx, by, tDef.miniBoss.level, 'miniboss', tid, modifier, rng, tDef.miniBoss.name)
    );
  }

  const packCount = Math.round(30 * modifier.packSizeMult);
  for (let p = 0; p < packCount; p++) {
    let tx = 0, ty = 0, found = false;
    for (let tries = 0; tries < 25; tries++) {
      tx = 6 + Math.floor(rng() * (width - 12));
      ty = 6 + Math.floor(rng() * (height - 12));
      const t = tiles[idx(tx, ty)];
      if (t !== 'ground' && t !== 'road') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 9 || Math.hypot(tx - bossTx, ty - bossTy) < 9) continue;
      found = true;
      break;
    }
    if (!found) continue;
    const tid = territories[idx(tx, ty)];
    const tDef = TERRITORIES[tid];
    const arch = tDef.enemies[Math.floor(rng() * tDef.enemies.length)];
    const lv = tDef.levelRange[0] + Math.floor(rng() * (tDef.levelRange[1] - tDef.levelRange[0] + 1));
    const packRoll = rng();
    const rarity: EnemyRarity = packRoll < 0.14 ? 'rare' : packRoll < 0.36 ? 'magic' : 'normal';
    const size = rarity === 'rare' ? 1 : rarity === 'magic' ? 3 : 2 + Math.floor(rng() * 2);
    for (let m = 0; m < size; m++) {
      const ex = (tx + (rng() - 0.5) * 3) * tileSize + 8;
      const ey = (ty + (rng() - 0.5) * 3) * tileSize + 8;
      enemies.push(makeEnemyEntity(enemyId++, arch, ex, ey, lv, rarity, tid, modifier, rng));
    }
  }

  const bossArenaX = bossTx * tileSize + 8;
  const bossArenaY = bossTy * tileSize + 8;
  enemies.push(
    makeEnemyEntity(enemyId++, mapDef.bossArchetype, bossArenaX, bossArenaY, mapDef.bossLevel, 'elite_boss', mapDef.territories[4], modifier, rng, mapDef.bossName)
  );

  const { terrainCanvas, minimapCanvas } = bakeTerrain(width, height, tileSize, tiles, territories, mapId, seed);

  return {
    id: mapId,
    seed,
    modifier,
    width,
    height,
    tileSize,
    tiles,
    territories,
    props,
    enemies,
    critters,
    spawnX,
    spawnY,
    bossArenaX,
    bossArenaY,
    portalX,
    portalY,
    terrainCanvas,
    minimapCanvas,
    explored: new Uint8Array(width * height),
    bossDefeated: false
  };
}

export function isTileWalkable(world: WorldMap, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) return false;
  const t = world.tiles[ty * world.width + tx];
  return t !== 'water' && t !== 'cliff';
}

export function getTerritoryAt(world: WorldMap, wx: number, wy: number): TerritoryId {
  const tx = Math.max(0, Math.min(world.width - 1, Math.floor(wx / world.tileSize)));
  const ty = Math.max(0, Math.min(world.height - 1, Math.floor(wy / world.tileSize)));
  return world.territories[ty * world.width + tx];
}
