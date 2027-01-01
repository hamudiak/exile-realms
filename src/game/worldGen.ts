import { ENEMY_TEMPLATES, MAPS, NORMAL_MAP_MOD, RARE_ENEMY_MODS, TERRITORIES } from './biomes';
import {
  Critter,
  CritterKind,
  DreadZone,
  Enemy,
  EnemyArchetype,
  EnemyRarity,
  GhostVariant,
  GrassKind,
  GrassPatch,
  MapId,
  MapModifier,
  OpThreatKind,
  PropType,
  TerritoryId,
  TileType,
  WorldHazard,
  WorldMap,
  WorldProp
} from './types';
import { getMapBiomeHazards, makeOpThreatEntity } from './worldThreats';

export const CHUNK_TILES = 16;
const MAX_CACHED_CHUNKS = 48; // 48 MiB of RGBA tiles at 2x
const textured = new WeakSet<WorldMap>();
let atlas: HTMLImageElement | undefined;
let pending = false;
let latestView = '';
let queuedWorld: WorldMap | undefined;
const ahead: [number,number][] = [];

function cacheChunk(world: WorldMap, x:number, y:number) {
  const cache = world.terrainChunks!;
  const key = x+','+y;
  const canvas = bakeTerrainChunk(world,x,y);
  cache.set(key,canvas);
  if (cache.size > MAX_CACHED_CHUNKS) {
    const first = cache.keys().next().value;
    if (first !== undefined) {
      const old = cache.get(first);
      if (old) {
        old.width = 0;
        old.height = 0;
      }
      cache.delete(first);
    }
  }
  return canvas;
}

// Schedule at most one neighboring chunk per idle callback. A changed view
// replaces the queue so a portal jump cannot finish baking the old map.
function warmEdge() {
  if (pending || !ahead.length || !window.requestIdleCallback) return;
  pending = true;
  window.requestIdleCallback(deadline => {
    pending = false;
    const world = queuedWorld;
    if (!world?.terrainChunks) return;
    if (deadline.timeRemaining() > 3) {
      while (ahead.length) {
        const [x,y] = ahead.pop()!;
        if (world.terrainChunks.has(x+','+y)) continue;
        cacheChunk(world,x,y);
        break;
      }
    }
    warmEdge();
  });
}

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
  // Deep steeper endgame scaling curve across Lv.1 -> Lv.105+ (on top of 3x Boss/Elite/Void buff!)
  const lvHp = 1 + (lv - 1) * 0.3 + Math.pow(Math.max(0, lv - 8), 1.38) * 0.085;
  const lvDmg = 1 + (lv - 1) * 0.19 + Math.pow(Math.max(0, lv - 8), 1.24) * 0.05;
  const lvSpeed = 1 + Math.min(0.45, Math.max(0, lv - 10) * 0.006);
  const lvCd = Math.max(0.68, 1 - Math.max(0, lv - 10) * 0.004);
  const rHp =
    rarity === 'elite_boss' ? 3.375 : rarity === 'miniboss' ? 11.34 : rarity === 'rare' ? 2.4 : rarity === 'magic' ? 1.5 : 1;
  const rDmg =
    rarity === 'elite_boss' ? 3.105 : rarity === 'miniboss' ? 4.455 : rarity === 'rare' ? 1.4 : rarity === 'magic' ? 1.2 : 1;
  const bossTierHp =
    rarity === 'elite_boss'
      ? 1 + Math.pow(Math.max(0, lv - 4), 1.42) * 0.11
      : rarity === 'miniboss'
      ? 1 + Math.pow(Math.max(0, lv - 4), 1.34) * 0.085
      : 1;
  const bossTierDmg =
    rarity === 'elite_boss'
      ? 1 + Math.pow(Math.max(0, lv - 4), 1.26) * 0.068
      : rarity === 'miniboss'
      ? 1 + Math.pow(Math.max(0, lv - 4), 1.22) * 0.052
      : 1;
  // Difficulty Buff: tougher enemies, bosses & elite bosses (player power stays rebalanced!)
  const diffHpMult = rarity === 'elite_boss' ? 1.75 : rarity === 'miniboss' ? 1.65 : 1.35;
  const diffDmgMult = rarity === 'elite_boss' ? 1.50 : rarity === 'miniboss' ? 1.45 : 1.30;
  const maxHp = Math.round(tpl.hp * lvHp * rHp * bossTierHp * modifier.monsterHpMult * diffHpMult);
  const damage = Math.round(tpl.damage * lvDmg * rDmg * bossTierDmg * modifier.monsterDmgMult * diffDmgMult);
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
  const dreadSpeed = mods.includes('Nightmare') || mods.includes('Stalker') ? 1.18 : 1;
  return {
    id,
    archetype: arch,
    name: overrideName ?? (rarity === 'rare' ? `${mods[0] === 'Nightmare' ? 'Dread' : 'Frenzied'} ${tpl.name}` : rarity === 'magic' ? `Dire ${tpl.name}` : tpl.name),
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
    speed: Math.round(tpl.speed * (mods.includes('Hasted') || mods.includes('Swift') ? 1.2 : 1) * dreadSpeed * lvSpeed),
    radius: rarity === 'miniboss' ? Math.max(11, tpl.radius + 3) : tpl.radius,
    aggroRange: isBossLike ? Math.max(210, tpl.aggroRange) : mods.includes('Stalker') ? tpl.aggroRange + 45 : tpl.aggroRange,
    attackRange: tpl.attackRange,
    attackCooldown: +(tpl.attackCooldown * lvCd).toFixed(2),
    attackTimer: rng() * 0.5,
    behavior: isBossLike ? 'boss' : tpl.behavior,
    animTimer: rng() * 6,
    hitFlash: 0,
    chillTimer: 0,
    igniteTimer: 0,
    igniteDps: 0,
    shockTimer: 0,
    facing: 1,
    bossPhaseTimer: isBossLike ? (rarity === 'miniboss' ? 4.2 : 3.0) : undefined,
    bossPattern: 0,
    aiStateTimer: rng() * 2
  };
}

function makeGhostEntity(
  id: number,
  variant: GhostVariant,
  x: number,
  y: number,
  lv: number,
  tid: TerritoryId,
  modifier: MapModifier,
  rng: () => number
): Enemy {
  const lvHp = 1 + (lv - 1) * 0.3 + Math.pow(Math.max(0, lv - 8), 1.38) * 0.085;
  const lvDmg = 1 + (lv - 1) * 0.19 + Math.pow(Math.max(0, lv - 8), 1.24) * 0.05;
  const lvSpeed = 1 + Math.min(0.45, Math.max(0, lv - 10) * 0.006);
  const lvCd = Math.max(0.68, 1 - Math.max(0, lv - 10) * 0.004);
  const baseHp = 48;
  const baseDmg = 12;
  const cfg =
    variant === 'reaper'
      ? { name: 'Grim Reaper', rarity: 'miniboss' as EnemyRarity, hpMult: 6.75, dmgMult: 2.16, speed: 62, aggro: 235, range: 28, cd: 1.35, rad: 13, mods: ['Spectral', 'Soul-Reap', 'Lethal'] }
      : variant === 'banshee'
      ? { name: 'Wailing Banshee', rarity: 'rare' as EnemyRarity, hpMult: 3.6, dmgMult: 1.9, speed: 50, aggro: 215, range: 88, cd: 2.2, rad: 11, mods: ['Spectral', 'Soul-Scream'] }
      : { name: 'Pale Phantom', rarity: 'rare' as EnemyRarity, hpMult: 3.2, dmgMult: 1.8, speed: 56, aggro: 195, range: 22, cd: 1.1, rad: 10, mods: ['Spectral', 'Phasing'] };
  const maxHp = Math.round(baseHp * lvHp * cfg.hpMult * modifier.monsterHpMult * 1.55);
  const damage = Math.round(baseDmg * lvDmg * cfg.dmgMult * modifier.monsterDmgMult * 1.45);
  return {
    id,
    archetype: 'ashen_wraith',
    name: cfg.name,
    level: lv,
    rarity: cfg.rarity,
    mods: cfg.mods,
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
    speed: Math.round(cfg.speed * lvSpeed),
    radius: cfg.rad,
    aggroRange: cfg.aggro,
    attackRange: cfg.range,
    attackCooldown: +(cfg.cd * lvCd).toFixed(2),
    attackTimer: rng() * 0.4,
    behavior: 'ghost',
    ghostVariant: variant,
    ghostAlerted: false,
    phaseTimer: 1.5 + rng() * 1.5,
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

function makeCritter(id: number, kind: CritterKind, x: number, y: number, rng: () => number): Critter {
  const maxHp = kind === 'cow' ? 45 : kind === 'rat' ? 18 : undefined;
  return {
    id, kind, x, y, vx: 0, vy: 0, timer: 0.8 + rng() * 2.4,
    facing: rng() < 0.5 ? -1 : 1, anim: rng() * 8, state: 'idle',
    breathPhase: rng() * Math.PI * 2, hopZ: 0, hopVz: 0,
    hp: maxHp, maxHp, dead: false, respawnTimer: 0, homeX: x, homeY: y, hitFlash: 0
  };
}

function bakeTerrainChunk(world: WorldMap, cx: number, cy: number): HTMLCanvasElement {
  const { width, height, tileSize, tiles, territories, seed } = world;
  const mapDef = MAPS[world.id];
  const tx0 = cx * CHUNK_TILES;
  const ty0 = cy * CHUNK_TILES;
  const tw = Math.min(CHUNK_TILES, width - tx0);
  const th = Math.min(CHUNK_TILES, height - ty0);
  const idx = (tx: number, ty: number) => ty * width + tx;
  const isRoadLike = (tx: number, ty: number) => {
    if (tx < 0 || ty < 0 || tx >= width || ty >= height) return false;
    const t = tiles[idx(tx, ty)];
    return t === 'road' || t === 'bridge';
  };

  // HD 2x super-sampled (32px per tile) realistic organic terrain & wood chunk baking!
  const SC = 2;
  const ts = tileSize * SC;
  const c = document.createElement('canvas');
  c.width = tw * ts;
  c.height = th * ts;
  const tctx = c.getContext('2d')!;
  tctx.imageSmoothingEnabled = true;

  for (let ly = 0; ly < th; ly++) {
    const ty = ty0 + ly;
    for (let lx = 0; lx < tw; lx++) {
      const tx = tx0 + lx;
      const tDef = TERRITORIES[territories[idx(tx, ty)]];
      const tile = tiles[idx(tx, ty)];
      const px = lx * ts;
      const py = ly * ts;
      if (atlas?.naturalWidth && (tile==='ground'||tile==='cliff'||tile==='road'||tile==='ruin_floor')) {
        const rock=tile==='cliff', road=tile==='road', ruin=tile==='ruin_floor';
        const block=atlas.naturalWidth/2;
        const step=(block-6)/CHUNK_TILES;
        const u=(road||ruin?block:0)+3+lx*step;
        const v=(rock||ruin?block:0)+3+ly*step;
        // Round only the exposed corners of path tiles, leaving the walk grid intact.
        if (road) {
          const top=!isRoadLike(tx,ty-1), bottom=!isRoadLike(tx,ty+1);
          const left=!isRoadLike(tx-1,ty), right=!isRoadLike(tx+1,ty);
          const radius = ts*.48;
          tctx.drawImage(atlas,u-block,v,step,step,px,py,ts,ts);
          tctx.fillStyle=tDef.groundColors[0];
          tctx.globalAlpha=.45;
          tctx.fillRect(px,py,ts,ts);
          tctx.globalAlpha=1;
          tctx.save();
          tctx.beginPath();
          tctx.roundRect(px,py,ts,ts,[left&&top?radius:0,right&&top?radius:0,
            right&&bottom?radius:0,left&&bottom?radius:0]);
          tctx.clip();
        }
        tctx.drawImage(atlas,u,v,step,step,px,py,ts,ts);
        // Keep regional palettes, including the snow and ash biomes.
        tctx.fillStyle=rock?tDef.cliffFace:road?tDef.roadColor:ruin?tDef.ruinFloor??'#666668':tDef.groundColors[0];
        tctx.globalAlpha=(road||rock||ruin?.22:.40)+.13*valueNoise(tx,ty,6.5,seed+41);
        tctx.fillRect(px,py,ts,ts);
        tctx.globalAlpha=1;
        if (rock) {
          tctx.fillStyle='rgba(10,7,14,.48)';
          tctx.fillRect(px,py+ts*.61,ts,ts*.39);
          tctx.fillStyle='rgba(255,235,190,.26)';
          tctx.fillRect(px,py,ts,2);
        }
        if (road) {
          tctx.fillStyle='rgba(26,16,10,.30)';
          if(!isRoadLike(tx,ty-1)) tctx.fillRect(px,py,ts,3);
          if(!isRoadLike(tx,ty+1)) tctx.fillRect(px,py+ts-3,ts,3);
          if(!isRoadLike(tx-1,ty)) tctx.fillRect(px,py,3,ts);
          if(!isRoadLike(tx+1,ty)) tctx.fillRect(px+ts-3,py,3,ts);
          tctx.restore();
        }
        // Soft cliff-base contact AO & shoreline wet-bank feathering to eliminate harsh square borders!
        if (!rock) {
          if (ty > 0 && tiles[idx(tx, ty - 1)] === 'cliff') {
            const ao = tctx.createLinearGradient(px, py, px, py + ts * 0.48);
            ao.addColorStop(0, 'rgba(8,6,14,0.44)');
            ao.addColorStop(1, 'rgba(8,6,14,0)');
            tctx.fillStyle = ao;
            tctx.fillRect(px, py, ts, ts * 0.48);
          }
          const nearWaterL = tx > 0 && tiles[idx(tx - 1, ty)] === 'water';
          const nearWaterR = tx < width - 1 && tiles[idx(tx + 1, ty)] === 'water';
          const nearWaterT = ty > 0 && tiles[idx(tx, ty - 1)] === 'water';
          const nearWaterB = ty < height - 1 && tiles[idx(tx, ty + 1)] === 'water';
          if (nearWaterL || nearWaterR || nearWaterT || nearWaterB) {
            tctx.fillStyle = mapDef.waterBank;
            tctx.globalAlpha = 0.42;
            if (nearWaterL) tctx.fillRect(px, py, 6, ts);
            if (nearWaterR) tctx.fillRect(px + ts - 6, py, 6, ts);
            if (nearWaterT) tctx.fillRect(px, py, ts, 6);
            if (nearWaterB) tctx.fillRect(px, py + ts - 6, ts, 6);
            tctx.globalAlpha = 1;
          }
        }
        continue;
      }
      const nMacro = valueNoise(tx, ty, 6.5, seed + 41);
      const nMid = valueNoise(tx, ty, 2.8, seed + 97);

      // Base layered organic ground with smooth macro/midtone mottling (zero blocky pixel squares!)
      tctx.fillStyle = tDef.groundColors[0];
      tctx.fillRect(px, py, ts, ts);
      const blotCol = nMacro > 0.56 ? tDef.groundColors[1] : nMacro < 0.36 ? tDef.groundColors[2] : tDef.groundColors[3];
      tctx.globalAlpha = 0.28 + nMid * 0.32;
      tctx.fillStyle = blotCol;
      tctx.beginPath();
      tctx.ellipse(px + ts * (0.25 + nMid * 0.5), py + ts * (0.25 + nMacro * 0.5), ts * 0.72, ts * 0.62, nMacro * Math.PI, 0, Math.PI * 2);
      tctx.fill();
      tctx.globalAlpha = 1;

      // Fine organic soil grain, tiny pebbles & subtle sunlit blades
      for (let s = 0; s < 14; s++) {
        const sx = px + hash2d(tx * 13 + s, ty * 17 + s, seed + 3) * (ts - 2);
        const sy = py + hash2d(tx * 29 + s, ty * 7 + s, seed + 19) * (ts - 2);
        const sr = 0.8 + hash2d(tx + s * 5, ty + s * 3, seed + 29) * 1.9;
        tctx.fillStyle = s % 5 === 0 ? tDef.groundColors[3] : s % 3 === 0 ? tDef.groundColors[2] : tDef.groundColors[1];
        tctx.globalAlpha = 0.26 + (s % 4) * 0.1;
        tctx.beginPath();
        tctx.ellipse(sx, sy, sr, sr * 0.72, (s * 0.9), 0, Math.PI * 2);
        tctx.fill();
      }
      tctx.globalAlpha = 1;

      if (tile === 'road') {
        // Worn packed dirt / cobble road with soft organic shoulders & gravel specks
        tctx.fillStyle = tDef.roadColor;
        tctx.fillRect(px, py, ts, ts);
        tctx.globalAlpha = 0.22;
        tctx.fillStyle = '#000';
        tctx.fillRect(px, py + ts * 0.28, ts, ts * 0.12);
        tctx.fillRect(px, py + ts * 0.62, ts, ts * 0.12);
        tctx.globalAlpha = 1;
        const sh = 4;
        if (!isRoadLike(tx, ty - 1)) { tctx.fillStyle = tDef.roadEdge; tctx.fillRect(px, py, ts, sh); }
        if (!isRoadLike(tx, ty + 1)) { tctx.fillStyle = tDef.roadEdge; tctx.fillRect(px, py + ts - sh, ts, sh); }
        if (!isRoadLike(tx - 1, ty)) { tctx.fillStyle = tDef.roadEdge; tctx.fillRect(px, py, sh, ts); }
        if (!isRoadLike(tx + 1, ty)) { tctx.fillStyle = tDef.roadEdge; tctx.fillRect(px + ts - sh, py, sh, ts); }
        for (let r = 0; r < 6; r++) {
          const rx = px + 3 + hash2d(tx * 9 + r, ty * 5 + r, seed + 71) * (ts - 6);
          const ry = py + 3 + hash2d(tx * 3 + r, ty * 11 + r, seed + 73) * (ts - 6);
          tctx.fillStyle = r % 2 === 0 ? tDef.roadEdge : '#cbb18b';
          tctx.globalAlpha = 0.34;
          tctx.beginPath();
          tctx.ellipse(rx, ry, 2.0, 1.3, r, 0, Math.PI * 2);
          tctx.fill();
        }
        tctx.globalAlpha = 1;
      } else if (tile === 'ruin_floor') {
        // Carved weathered ashlar flagstones with mortar AO, soft bevels & subtle hairline cracks
        const rf = tDef.ruinFloor ?? '#5d605d';
        tctx.fillStyle = '#1f2329';
        tctx.fillRect(px, py, ts, ts);
        const cells: [number, number][] = [[2, 2], [17, 2], [2, 17], [17, 17]];
        cells.forEach(([ox, oy], ci) => {
          const tone = hash2d(tx + ci * 3, ty + ci * 7, seed + 55);
          tctx.fillStyle = rf;
          tctx.fillRect(px + ox, py + oy, 13, 13);
          tctx.fillStyle = tone > 0.55 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.14)';
          tctx.fillRect(px + ox, py + oy, 13, 13);
          tctx.fillStyle = 'rgba(255,255,255,0.18)';
          tctx.fillRect(px + ox, py + oy, 12, 1.5);
          tctx.fillRect(px + ox, py + oy, 1.5, 12);
          if (tone > 0.72) {
            tctx.strokeStyle = 'rgba(18,20,24,0.45)';
            tctx.lineWidth = 0.9;
            tctx.beginPath();
            tctx.moveTo(px + ox + 3, py + oy + 2);
            tctx.lineTo(px + ox + 7, py + oy + 7);
            tctx.lineTo(px + ox + 10, py + oy + 11);
            tctx.stroke();
          }
        });
      } else if (tile === 'cliff') {
        // Layered geological rock strata with sunlit rim & deep fissure shadows
        tctx.fillStyle = tDef.cliffTop; tctx.fillRect(px, py, ts, 9);
        tctx.fillStyle = 'rgba(255,255,255,0.14)'; tctx.fillRect(px, py, ts, 2.5);
        tctx.fillStyle = '#141518'; tctx.fillRect(px, py + 9, ts, 2);
        const cg = tctx.createLinearGradient(px, py + 11, px, py + ts);
        cg.addColorStop(0, tDef.cliffFace);
        cg.addColorStop(1, tDef.cliffDark);
        tctx.fillStyle = cg; tctx.fillRect(px, py + 11, ts, ts - 11);
        tctx.strokeStyle = 'rgba(10,12,16,0.42)';
        tctx.lineWidth = 1.2;
        for (let cr = 0; cr < 3; cr++) {
          const cxr = px + 5 + hash2d(tx + cr * 5, ty, seed + 131) * (ts - 10);
          tctx.beginPath(); tctx.moveTo(cxr, py + 11); tctx.lineTo(cxr + (cr - 1) * 2.5, py + ts - 2); tctx.stroke();
        }
      } else if (tile === 'water') {
        // Smooth deep water/lava with undulating surface reflections & pebbly shoreline banks
        const wg = tctx.createLinearGradient(px, py, px + ts, py + ts);
        wg.addColorStop(0, mapDef.waterBase);
        wg.addColorStop(0.55, mapDef.waterMid);
        wg.addColorStop(1, mapDef.waterBase);
        tctx.fillStyle = wg; tctx.fillRect(px, py, ts, ts);
        tctx.fillStyle = 'rgba(255,255,255,0.08)';
        tctx.beginPath(); tctx.ellipse(px + 10, py + 12, 8, 2.2, 0.1, 0, Math.PI * 2); tctx.fill();
        tctx.beginPath(); tctx.ellipse(px + 23, py + 24, 6, 1.8, -0.1, 0, Math.PI * 2); tctx.fill();
        if (tx > 0 && tiles[idx(tx - 1, ty)] !== 'water' && tiles[idx(tx - 1, ty)] !== 'bridge') {
          tctx.fillStyle = mapDef.waterBank; tctx.fillRect(px, py, 7, ts);
          tctx.fillStyle = mapDef.waterFoam; tctx.globalAlpha = 0.72;
          tctx.fillRect(px + 7, py + (ty % 2) * 8, 2.2, 14);
          tctx.globalAlpha = 1;
        }
        if (tx < width - 1 && tiles[idx(tx + 1, ty)] !== 'water' && tiles[idx(tx + 1, ty)] !== 'bridge') {
          tctx.fillStyle = mapDef.waterBank; tctx.fillRect(px + ts - 7, py, 7, ts);
          tctx.fillStyle = mapDef.waterFoam; tctx.globalAlpha = 0.72;
          tctx.fillRect(px + ts - 9.2, py + ((ty + 1) % 2) * 9, 2.2, 14);
          tctx.globalAlpha = 1;
        }
        if (ty > 0 && tiles[idx(tx, ty - 1)] !== 'water' && tiles[idx(tx, ty - 1)] !== 'bridge') {
          tctx.fillStyle = mapDef.waterBank; tctx.fillRect(px, py, ts, 6);
          tctx.fillStyle = mapDef.waterFoam; tctx.globalAlpha = 0.65;
          tctx.fillRect(px + (tx % 2) * 7, py + 6, 14, 2.2);
          tctx.globalAlpha = 1;
        }
        if (ty < height - 1 && tiles[idx(tx, ty + 1)] !== 'water' && tiles[idx(tx, ty + 1)] !== 'bridge') {
          tctx.fillStyle = mapDef.waterBank; tctx.fillRect(px, py + ts - 6, ts, 6);
          tctx.fillStyle = mapDef.waterFoam; tctx.globalAlpha = 0.65;
          tctx.fillRect(px + ((tx + 1) % 2) * 7, py + ts - 8.2, 14, 2.2);
          tctx.globalAlpha = 1;
        }
      } else if (tile === 'bridge') {
        // Realistic wood-grain plank bridge with beveled edges, grain fibers, iron nail heads & heavy rails!
        const plank = mapDef.bridgeStyle === 'iron' ? '#494e59' : mapDef.bridgeStyle === 'frost_wood' ? '#7b6c61' : '#8c5a34';
        const plankHi = mapDef.bridgeStyle === 'iron' ? '#687080' : mapDef.bridgeStyle === 'frost_wood' ? '#a09184' : '#b8804e';
        const plankLo = mapDef.bridgeStyle === 'iron' ? '#363a42' : mapDef.bridgeStyle === 'frost_wood' ? '#574c44' : '#5e391f';
        const dark = mapDef.bridgeStyle === 'iron' ? '#1e2128' : '#331d10';
        const rail = mapDef.bridgeStyle === 'iron' ? '#8b95a8' : '#c9935b';
        tctx.fillStyle = dark; tctx.fillRect(px, py, ts, ts);
        for (let ox = 2; ox < ts; ox += 7.5) {
          const pw = 6.2;
          const pg = tctx.createLinearGradient(px + ox, py, px + ox + pw, py);
          pg.addColorStop(0, plankHi); pg.addColorStop(0.45, plank); pg.addColorStop(1, plankLo);
          tctx.fillStyle = pg; tctx.fillRect(px + ox, py + 2, pw, ts - 4);
          // Subtle longitudinal wood-grain fibers
          tctx.strokeStyle = 'rgba(30,16,8,0.28)';
          tctx.lineWidth = 0.8;
          tctx.beginPath();
          tctx.moveTo(px + ox + 1.8, py + 3); tctx.lineTo(px + ox + 2.2, py + ts - 3);
          tctx.moveTo(px + ox + 4.3, py + 3); tctx.lineTo(px + ox + 3.9, py + ts - 3);
          tctx.stroke();
          // Tiny iron nail heads on both ends of each plank
          tctx.fillStyle = '#1d2026';
          tctx.fillRect(px + ox + 1.5, py + 5.5, 1.5, 1.5);
          tctx.fillRect(px + ox + 3.5, py + ts - 7, 1.5, 1.5);
        }
        if (ty > 0 && tiles[idx(tx, ty - 1)] !== 'bridge') {
          tctx.fillStyle = dark; tctx.fillRect(px, py, ts, 7);
          tctx.fillStyle = rail; tctx.fillRect(px, py + 2, ts, 3.2);
          tctx.fillStyle = 'rgba(255,255,255,0.22)'; tctx.fillRect(px, py + 2, ts, 1);
        }
        if (ty < height - 1 && tiles[idx(tx, ty + 1)] !== 'bridge') {
          tctx.fillStyle = dark; tctx.fillRect(px, py + ts - 7, ts, 7);
          tctx.fillStyle = rail; tctx.fillRect(px, py + ts - 5.2, ts, 3.2);
          tctx.fillStyle = 'rgba(255,255,255,0.22)'; tctx.fillRect(px, py + ts - 5.2, ts, 1);
        }
      }
    }
  }
  return c;
}

export function drawWorldTerrain(
  ctx: CanvasRenderingContext2D,
  world: WorldMap,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number
) {
  if (!world.terrainChunks) world.terrainChunks = new Map();
  if (!atlas) {
    atlas = new Image();
    atlas.src = import.meta.env.BASE_URL+'earth.webp';
  }
  if (atlas.naturalWidth && !textured.has(world)) {
    world.terrainChunks.clear();
    textured.add(world);
    latestView = '';
  }
  const ts = world.tileSize;
  const chunkPx = CHUNK_TILES * ts;
  const cx0 = Math.max(0, Math.floor(camX / chunkPx));
  const cy0 = Math.max(0, Math.floor(camY / chunkPx));
  const cx1 = Math.min(Math.ceil(world.width / CHUNK_TILES) - 1, Math.floor((camX + viewW) / chunkPx));
  const cy1 = Math.min(Math.ceil(world.height / CHUNK_TILES) - 1, Math.floor((camY + viewH) / chunkPx));

  const view = [cx0,cy0,cx1,cy1].join(',');
  if (queuedWorld!==world || view!==latestView) {
    queuedWorld=world;
    latestView=view;
    ahead.length=0;
    for(let y=cy0-1;y<=cy1+1;y++) for(let x=cx0-1;x<=cx1+1;x++){
      if(x<0||y<0||x*CHUNK_TILES>=world.width||y*CHUNK_TILES>=world.height) continue;
      if(x>=cx0&&x<=cx1&&y>=cy0&&y<=cy1) continue;
      if (!world.terrainChunks.has(x+','+y)) ahead.push([x,y]);
    }
    warmEdge();
  }
  for (let cy=cy0;cy<=cy1;cy++) for(let cx=cx0;cx<=cx1;cx++) {
    const key=cx+','+cy;
    let chunk=world.terrainChunks.get(key);
    if(!chunk) chunk=cacheChunk(world,cx,cy);
    else if (world.terrainChunks.size>=MAX_CACHED_CHUNKS) {
      world.terrainChunks.delete(key);
      world.terrainChunks.set(key,chunk);
    }
    const x=cx*chunkPx-camX, y=cy*chunkPx-camY;
    const sx=ctx.canvas.width/viewW, sy=ctx.canvas.height/viewH;
    const dx=Math.round(x*sx), dy=Math.round(y*sy);
    ctx.drawImage(chunk,dx/sx,dy/sy,(Math.round((x+chunk.width/2)*sx)-dx)/sx,
      (Math.round((y+chunk.height/2)*sy)-dy)/sy);
  }
}

function bakeMinimap(
  width: number,
  height: number,
  tiles: TileType[],
  territories: TerritoryId[],
  mapId: MapId
): HTMLCanvasElement {
  const mapDef = MAPS[mapId];
  const step = width >= 256 ? 2 : 1;
  const mw = Math.ceil(width / step);
  const mh = Math.ceil(height / step);
  const minimapCanvas = document.createElement('canvas');
  minimapCanvas.width = mw;
  minimapCanvas.height = mh;
  const mctx = minimapCanvas.getContext('2d')!;
  const idx = (tx: number, ty: number) => ty * width + tx;

  for (let my = 0; my < mh; my++) {
    const ty = Math.min(height - 1, my * step);
    for (let mx = 0; mx < mw; mx++) {
      const tx = Math.min(width - 1, mx * step);
      const tile = tiles[idx(tx, ty)];
      const tDef = TERRITORIES[territories[idx(tx, ty)]];
      if (tile === 'water') mctx.fillStyle = mapDef.waterMid;
      else if (tile === 'bridge') mctx.fillStyle = '#d4a35a';
      else if (tile === 'road') mctx.fillStyle = '#9e7c58';
      else if (tile === 'cliff') mctx.fillStyle = '#29221d';
      else if (tile === 'ruin_floor') mctx.fillStyle = '#8b8e8b';
      else mctx.fillStyle = tDef.minimapColor;
      mctx.fillRect(mx, my, 1, 1);
    }
  }
  return minimapCanvas;
}

export const SERVER_SHARD_COUNT = 99;
export const MAX_PLAYERS_PER_SERVER = 8;

export function getFixedMapSeed(mapId: MapId): number {
  let h = 2166136261;
  for (let i = 0; i < mapId.length; i++) {
    h ^= mapId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 900000) + 10000;
}

const dummyCanvas = document.createElement('canvas');
dummyCanvas.width = 1;
dummyCanvas.height = 1;

export function generateVoidSanctum(
  seed = getFixedMapSeed('void_sanctum'),
  modifier: MapModifier = NORMAL_MAP_MOD,
  playerLevel = 1,
  sourceMapId: MapId = 'verdant_expanse'
): WorldMap {
  const width = 120;
  const height = 120;
  const tileSize = 16;
  const rng = mulberry32(seed);
  const tiles: TileType[] = new Array(width * height).fill('water');
  const territories: TerritoryId[] = new Array(width * height).fill('void_sanctum_arena');
  const idx = (tx: number, ty: number) => ty * width + tx;

  const cx = 60, cy = 60;
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const d = Math.hypot(tx - cx, ty - cy);
      if (d < 44 + Math.sin(Math.atan2(ty - cy, tx - cx) * 7) * 5) {
        tiles[idx(tx, ty)] = d < 20 ? 'ruin_floor' : 'ground';
      }
    }
  }

  // Grand radial void bridges across the moat ring
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const d = Math.hypot(tx - cx, ty - cy);
      if (d > 22 && d < 27) tiles[idx(tx, ty)] = 'water';
    }
  }
  for (let d = -28; d <= 28; d++) {
    for (let w = -2; w <= 2; w++) {
      if (Math.abs(d) >= 21 && Math.abs(d) <= 28) {
        tiles[idx(cx + d, cy + w)] = 'bridge';
        tiles[idx(cx + w, cy + d)] = 'bridge';
      }
    }
  }

  const spawnX = cx * tileSize + 8;
  const spawnY = (cy + 36) * tileSize + 8;
  const bossArenaX = cx * tileSize + 8;
  const bossArenaY = cy * tileSize + 8;

  const props: WorldProp[] = [];
  let propId = 1;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const rx = Math.round(cx + Math.cos(a) * 38) * tileSize + 8;
    const ry = Math.round(cy + Math.sin(a) * 38) * tileSize + 8;
    props.push({
      id: propId++, type: i % 3 === 0 ? 'crystal_spire' : 'void_monolith',
      x: rx, y: ry, solid: true, radius: 8, variant: 0, territory: 'void_sanctum_arena',
      glowColor: i % 3 === 0 ? '#5cf0ff' : '#c96bff', glowRadius: 56
    });
  }
  for (const [ox, oy] of [[-14, 14], [14, 14], [-14, -14], [14, -14], [-32, 0], [32, 0]]) {
    props.push({
      id: propId++, type: 'chest', x: (cx + ox) * tileSize + 8, y: (cy + oy) * tileSize + 8,
      solid: true, radius: 7, variant: 0, territory: 'void_sanctum_arena', glowColor: '#e08aff', glowRadius: 34
    });
  }
  props.push({
    id: propId++, type: 'shrine_regen', x: (cx - 7) * tileSize + 8, y: (cy + 32) * tileSize + 8,
    solid: true, radius: 8, variant: 0, territory: 'void_sanctum_arena', glowColor: '#54eb7e', glowRadius: 48
  });
  props.push({
    id: propId++, type: 'shrine_fortune', x: (cx + 7) * tileSize + 8, y: (cy + 32) * tileSize + 8,
    solid: true, radius: 8, variant: 0, territory: 'void_sanctum_arena', glowColor: '#ffcf54', glowRadius: 48
  });
  // Permanent Cyan Escape Portal behind Sanctum Entry so players can leave if unable to beat Azathul
  props.push({
    id: propId++, type: 'void_exit_portal',
    x: cx * tileSize + 8, y: (cy + 40) * tileSize + 8,
    solid: false, radius: 12, variant: 0, territory: 'void_sanctum_arena',
    glowColor: '#38bdf8', glowRadius: 72
  });

  const src = MAPS[sourceMapId] ?? MAPS.verdant_expanse;
  const mapLvDelta = Math.max(0, src.bossLevel - 6);
  const scaledMod: MapModifier = {
    ...modifier,
    monsterHpMult: +(modifier.monsterHpMult * 1.65 * (1 + mapLvDelta * 0.22 + Math.pow(mapLvDelta, 1.38) * 0.065)).toFixed(2),
    monsterDmgMult: +(modifier.monsterDmgMult * 1.45 * (1 + mapLvDelta * 0.14 + Math.pow(mapLvDelta, 1.24) * 0.042)).toFixed(2),
    rarityMult: +(modifier.rarityMult * (1 + mapLvDelta * 0.11)).toFixed(2),
    xpMult: +(modifier.xpMult * (1 + mapLvDelta * 0.13)).toFixed(2)
  };
  const baseLv = Math.max(src.bossLevel + 2, playerLevel + 1);
  const enemies: Enemy[] = [];
  let eid = 1;
  // 4 Void Mini-Boss Guardians across cardinal quadrants
  enemies.push(makeEnemyEntity(eid++, 'void_stalker', (cx - 32) * tileSize, (cy + 8) * tileSize, baseLv, 'miniboss', 'void_sanctum_arena', scaledMod, rng, 'Void Warden Kael'));
  enemies.push(makeEnemyEntity(eid++, 'chaos_weaver', (cx + 32) * tileSize, (cy + 8) * tileSize, baseLv, 'miniboss', 'void_sanctum_arena', scaledMod, rng, 'Rift Herald Xyr'));
  enemies.push(makeEnemyEntity(eid++, 'ashen_wraith', (cx - 12) * tileSize, (cy - 32) * tileSize, baseLv + 1, 'miniboss', 'void_sanctum_arena', scaledMod, rng, 'Abyssal Whisperer'));
  enemies.push(makeEnemyEntity(eid++, 'arcane_sentinel', (cx + 12) * tileSize, (cy - 32) * tileSize, baseLv + 1, 'miniboss', 'void_sanctum_arena', scaledMod, rng, 'Oblivion Construct'));

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const rad = i % 2 === 0 ? 31 : 14;
    const arch: EnemyArchetype = i % 3 === 0 ? 'slime_void' : i % 2 === 0 ? 'void_stalker' : 'chaos_weaver';
    enemies.push(makeEnemyEntity(eid++, arch, (cx + Math.cos(a) * rad) * tileSize, (cy + Math.sin(a) * rad) * tileSize, baseLv - 1, i % 4 === 0 ? 'rare' : i % 2 === 0 ? 'magic' : 'normal', 'void_sanctum_arena', scaledMod, rng));
  }
  enemies.push(makeEnemyEntity(eid++, 'boss_azathul', bossArenaX, bossArenaY, baseLv + 2, 'elite_boss', 'void_sanctum_arena', scaledMod, rng, 'Azathul, Sovereign of the Breach'));

  // 2 Wandering Grim Reapers stalking the outer ring
  enemies.push(makeGhostEntity(eid++, 'reaper', (cx - 28) * tileSize, (cy - 22) * tileSize, baseLv + 1, 'void_sanctum_arena', scaledMod, rng));
  enemies.push(makeGhostEntity(eid++, 'reaper', (cx + 28) * tileSize, (cy - 22) * tileSize, baseLv + 1, 'void_sanctum_arena', scaledMod, rng));

  // 2 OP Abyssal Void Threats + 2 Abyssal Maw & 2 Void Fissure Traps guarding the Sanctum
  enemies.push(makeOpThreatEntity(eid++, 'wendigo', (cx - 18) * tileSize, (cy - 24) * tileSize, 'void_sanctum_arena', src, scaledMod, rng, 8));
  enemies.push(makeOpThreatEntity(eid++, 'weeping_statue', (cx + 18) * tileSize, (cy - 24) * tileSize, 'void_sanctum_arena', src, scaledMod, rng, 8));

  const worldHazards: WorldHazard[] = [
    { id: 1, kind: 'abyss_maw', x: (cx - 24) * tileSize + 8, y: cy * tileSize + 8, radius: 54, charge: 0, maxCharge: 0.95, cooldown: 0, active: false },
    { id: 2, kind: 'abyss_maw', x: (cx + 24) * tileSize + 8, y: cy * tileSize + 8, radius: 54, charge: 0, maxCharge: 0.95, cooldown: 0, active: false },
    { id: 3, kind: 'void_fissure', x: (cx - 14) * tileSize + 8, y: (cy + 20) * tileSize + 8, radius: 105, charge: 0, maxCharge: 0.85, cooldown: 0, active: false },
    { id: 4, kind: 'void_fissure', x: (cx + 14) * tileSize + 8, y: (cy + 20) * tileSize + 8, radius: 105, charge: 0, maxCharge: 0.85, cooldown: 0, active: false },
    { id: 5, kind: 'gravity_anomaly', x: (cx - 16) * tileSize + 8, y: (cy - 10) * tileSize + 8, radius: 68, charge: 0, maxCharge: 1.0, cooldown: 0, active: false },
    { id: 6, kind: 'gravity_anomaly', x: (cx + 16) * tileSize + 8, y: (cy - 10) * tileSize + 8, radius: 68, charge: 0, maxCharge: 1.0, cooldown: 0, active: false }
  ];

  const minimapCanvas = bakeMinimap(width, height, tiles, territories, 'void_sanctum');
  return {
    id: 'void_sanctum', seed, modifier: scaledMod, width, height, tileSize, tiles, territories,
    props, enemies, critters: [], dreadZones: [], worldHazards, spawnX, spawnY, bossArenaX, bossArenaY,
    portalX: spawnX, portalY: spawnY, terrainCanvas: dummyCanvas, terrainChunks: new Map(),
    minimapCanvas, explored: new Uint8Array(width * height).fill(1), bossDefeated: false
  };
}

const DREAD_NAMES = [
  'Bloodmoon Ambush',
  'Whispering Slaughter',
  'Cursed Barrow Surge',
  'Nightmare Convergence',
  'Blighted Hunt',
  'Abyssal Stalker Trap',
  'Riftborn Reckoning',
  'Hollow Sovereign’s Call'
];

// True 10x Area Maps (304x304 = 92,416 tiles vs old 96x96 = 9,216 tiles!)
export function generateWorld(
  mapId: MapId,
  seed = getFixedMapSeed(mapId),
  modifier: MapModifier = NORMAL_MAP_MOD
): WorldMap {
  if (mapId === 'void_sanctum') {
    return generateVoidSanctum(seed, modifier, 12);
  }
  const mapDef = MAPS[mapId];
  const width = 304;
  const height = 304;
  const tileSize = 16;
  const rng = mulberry32(seed);
  const tiles: TileType[] = new Array(width * height).fill('ground');
  const territories: TerritoryId[] = new Array(width * height);
  const idx = (tx: number, ty: number) => ty * width + tx;
  const inBounds = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < width && ty < height;

  // 6 Varied Spawn / Boss Citadel Topologies
  const layouts: { sp: [number, number]; bs: [number, number]; mids: [number, number][] }[] = [
    { sp: [42, 258], bs: [262, 44], mids: [[138, 224], [62, 86], [238, 232]] },
    { sp: [258, 256], bs: [44, 46], mids: [[166, 220], [236, 86], [66, 228]] },
    { sp: [152, 268], bs: [152, 134], mids: [[70, 212], [234, 212], [152, 52]] },
    { sp: [152, 38], bs: [152, 264], mids: [[70, 96], [234, 96], [152, 178]] },
    { sp: [38, 152], bs: [266, 152], mids: [[112, 72], [112, 232], [208, 152]] },
    { sp: [266, 152], bs: [38, 152], mids: [[192, 72], [192, 232], [96, 152]] }
  ];
  const layout = layouts[seed % layouts.length];
  const [spawnTx, spawnTy] = layout.sp;
  const [bossTx, bossTy] = layout.bs;
  const anchors = [layout.sp, layout.mids[0], layout.mids[1], layout.mids[2], layout.bs];

  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const wx = tx + (valueNoise(tx, ty, 24, seed + 11) - 0.5) * 34;
      const wy = ty + (valueNoise(tx, ty, 24, seed + 29) - 0.5) * 34;
      let bestIdx = 0, bestDist = Infinity;
      for (let i = 0; i < 5; i++) {
        const d = Math.hypot(wx - anchors[i][0], wy - anchors[i][1]);
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      }
      territories[idx(tx, ty)] = mapDef.territories[bestIdx] ?? mapDef.territories[0];
    }
  }

  // 4 Varied River & Multi-Bridge Topologies
  const riverMode = (seed >> 3) % 4;
  const paintWater = (tx: number, ty: number, halfW = 2) => {
    for (let oy = -halfW; oy <= halfW; oy++) {
      for (let ox = -halfW; ox <= halfW; ox++) {
        if (ox * ox + oy * oy <= halfW * halfW + 1 && inBounds(tx + ox, ty + oy)) {
          tiles[idx(tx + ox, ty + oy)] = 'water';
        }
      }
    }
  };
  if (riverMode === 0) {
    // Winding vertical river + diagonal tributary
    for (let ty = 0; ty < height; ty++) {
      const cx = Math.round(156 + Math.sin(ty * 0.032 + seed * 0.01) * 26 + Math.cos(ty * 0.015) * 14);
      paintWater(cx, ty, 2);
      if (ty > 100 && ty < 260) paintWater(Math.round(40 + ty * 0.48 + Math.sin(ty * 0.04) * 12), ty, 2);
    }
  } else if (riverMode === 1) {
    // Winding horizontal canyon river + vertical branch
    for (let tx = 0; tx < width; tx++) {
      const cy = Math.round(152 + Math.sin(tx * 0.03 + seed * 0.02) * 24 + Math.cos(tx * 0.014) * 12);
      paintWater(tx, cy, 2);
      if (tx > 70 && tx < 230) paintWater(tx, Math.round(35 + tx * 0.5 + Math.cos(tx * 0.04) * 10), 2);
    }
  } else if (riverMode === 2) {
    // Twin parallel rivers creating 3 frontier belts
    for (let ty = 0; ty < height; ty++) {
      paintWater(Math.round(104 + Math.sin(ty * 0.028) * 14), ty, 2);
      paintWater(Math.round(202 + Math.cos(ty * 0.025 + seed) * 14), ty, 2);
    }
  } else {
    // Grand Island Moat encircling the Boss Citadel + outer stream
    for (let a = 0; a < 360; a++) {
      const rad = (a * Math.PI) / 180;
      paintWater(Math.round(bossTx + Math.cos(rad) * 26), Math.round(bossTy + Math.sin(rad) * 26), 2);
    }
    for (let ty = 0; ty < height; ty++) {
      paintWater(Math.round(152 + Math.sin(ty * 0.03) * 22), ty, 2);
    }
  }

  // Grand Boss Citadel ruin arena (11-tile radius)
  for (let ty = bossTy - 11; ty <= bossTy + 11; ty++) {
    for (let tx = bossTx - 11; tx <= bossTx + 11; tx++) {
      if (inBounds(tx, ty) && Math.hypot(tx - bossTx, ty - bossTy) < 10.6) tiles[idx(tx, ty)] = 'ruin_floor';
    }
  }
  // Safe Spawn camp clearing
  for (let ty = spawnTy - 7; ty <= spawnTy + 7; ty++) {
    for (let tx = spawnTx - 7; tx <= spawnTx + 7; tx++) {
      if (inBounds(tx, ty) && Math.hypot(tx - spawnTx, ty - spawnTy) < 7) tiles[idx(tx, ty)] = 'ground';
    }
  }

  // Multi-Bridge road carving connecting spawn -> all mid hubs -> boss citadel
  const bridgeMarkers: { x: number; y: number }[] = [];
  const lastBridgeTiles = new Set<string>();
  const carveRoad = (x0: number, y0: number, x1: number, y1: number) => {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.4);
    let wasWater = false;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const len = Math.max(1, Math.hypot(x1 - x0, y1 - y0));
      const wiggle = Math.sin(t * Math.PI * 2 + seed * 0.1) * 7.5;
      const nx = Math.round(x0 + (x1 - x0) * t + (wiggle * (y1 - y0)) / len);
      const ny = Math.round(y0 + (y1 - y0) * t - (wiggle * (x1 - x0)) / len);
      let crossedNow = false;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (Math.abs(dx) + Math.abs(dy) > 3) continue;
          const rx = nx + dx, ry = ny + dy;
          if (!inBounds(rx, ry)) continue;
          const cur = tiles[idx(rx, ry)];
          if (cur === 'water') { tiles[idx(rx, ry)] = 'bridge'; crossedNow = true; }
          else if (cur !== 'bridge' && cur !== 'ruin_floor') tiles[idx(rx, ry)] = 'road';
        }
      }
      if (crossedNow && !wasWater) {
        const bk = `${Math.floor(nx / 8)},${Math.floor(ny / 8)}`;
        if (!lastBridgeTiles.has(bk)) {
          lastBridgeTiles.add(bk);
          bridgeMarkers.push({ x: nx * tileSize + 8, y: ny * tileSize + 8 });
        }
      }
      wasWater = crossedNow;
    }
  };

  carveRoad(spawnTx, spawnTy, layout.mids[0][0], layout.mids[0][1]);
  carveRoad(spawnTx, spawnTy, layout.mids[1][0], layout.mids[1][1]);
  carveRoad(layout.mids[0][0], layout.mids[0][1], layout.mids[2][0], layout.mids[2][1]);
  carveRoad(layout.mids[1][0], layout.mids[1][1], bossTx, bossTy);
  carveRoad(layout.mids[2][0], layout.mids[2][1], bossTx, bossTy);
  carveRoad(layout.mids[0][0], layout.mids[0][1], layout.mids[1][0], layout.mids[1][1]);
  // Extra direct cross-island bridges if Island Moat
  if (riverMode === 3) {
    for (const [ox, oy] of [[32, 0], [-32, 0], [0, 32], [0, -32]]) {
      carveRoad(bossTx, bossTy, Math.max(12, Math.min(width - 12, bossTx + ox)), Math.max(12, Math.min(height - 12, bossTy + oy)));
    }
  }

  // Scattered cliff ridges (avoiding water, roads, spawn, and boss arena)
  for (let i = 0; i < 68; i++) {
    const cx = 14 + Math.floor(rng() * (width - 28));
    const cy = 14 + Math.floor(rng() * (height - 28));
    if (Math.hypot(cx - spawnTx, cy - spawnTy) < 18 || Math.hypot(cx - bossTx, cy - bossTy) < 18) continue;
    const len = 6 + Math.floor(rng() * 10);
    for (let dx = 0; dx < len; dx++) {
      const tx = cx + dx, ty = cy + (dx % 4 === 3 ? (rng() < 0.5 ? 1 : -1) : 0);
      if (inBounds(tx, ty) && tiles[idx(tx, ty)] === 'ground') tiles[idx(tx, ty)] = 'cliff';
    }
  }

  // Spatial occupancy hash (cell = 2 tiles = 32px) for blazing O(1) prop spacing across 92k tiles!
  const occ = new Map<number, { x: number; y: number }[]>();
  const occKey = (x: number, y: number) => (Math.floor(x / 32) << 12) | Math.floor(y / 32);
  const hasNearSolid = (x: number, y: number, dist: number): boolean => {
    const gx = Math.floor(x / 32), gy = Math.floor(y / 32), d2 = dist * dist;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const list = occ.get(((gx + ox) << 12) | (gy + oy));
        if (!list) continue;
        for (const pt of list) {
          const dx = pt.x - x, dy = pt.y - y;
          if (dx * dx + dy * dy < d2) return true;
        }
      }
    }
    return false;
  };

  const props: WorldProp[] = [];
  let propId = 1;
  const addProp = (p: WorldProp) => {
    props.push(p);
    if (p.solid) {
      const k = occKey(p.x, p.y);
      const list = occ.get(k);
      if (list) list.push({ x: p.x, y: p.y });
      else occ.set(k, [{ x: p.x, y: p.y }]);
    }
  };

  const useBrazier = mapDef.bridgeStyle === 'iron';
  // Varied bridge lighting & ominous guardians on bridges
  bridgeMarkers.forEach((bm, bi) => {
    const pType: PropType = bi % 3 === 2 ? 'void_monolith' : useBrazier ? 'brazier' : 'lantern_post';
    addProp({
      id: propId++, type: pType, x: bm.x - 28, y: bm.y - 16, solid: true, radius: 5, variant: 0,
      territory: territories[idx(Math.floor(bm.x / tileSize), Math.floor(bm.y / tileSize))] ?? mapDef.territories[0],
      glowColor: pType === 'void_monolith' ? '#c084fc' : useBrazier ? '#ff7d30' : '#ffb444', glowRadius: 56
    });
    addProp({
      id: propId++, type: pType, x: bm.x + 28, y: bm.y + 16, solid: true, radius: 5, variant: 0,
      territory: territories[idx(Math.floor(bm.x / tileSize), Math.floor(bm.y / tileSize))] ?? mapDef.territories[0],
      glowColor: pType === 'void_monolith' ? '#c084fc' : useBrazier ? '#ff7d30' : '#ffb444', glowRadius: 56
    });
  });

  // Ring Boss Citadel arena with blazing braziers/monoliths
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = (bossTx + Math.cos(a) * 10) * tileSize + 8;
    const ry = (bossTy + Math.sin(a) * 10) * tileSize + 8;
    addProp({
      id: propId++, type: i % 2 === 0 ? 'brazier' : 'void_monolith', x: rx, y: ry, solid: true, radius: 6, variant: 0,
      territory: mapDef.territories[4], glowColor: i % 2 === 0 ? '#ff6b35' : '#c084fc', glowRadius: 62
    });
  }

  const spawnX = spawnTx * tileSize + 8;
  const spawnY = spawnTy * tileSize + 8;
  const portalX = (spawnTx - 3) * tileSize + 8;
  const portalY = (spawnTy - 2) * tileSize + 8;
  addProp({ id: propId++, type: 'map_portal', x: portalX, y: portalY, solid: true, radius: 10, variant: 0, territory: mapDef.territories[0], glowColor: '#5fd4ff', glowRadius: 68 });
  addProp({ id: propId++, type: useBrazier ? 'brazier' : 'lantern_post', x: portalX - 24, y: portalY + 8, solid: true, radius: 4, variant: 0, territory: mapDef.territories[0], glowColor: '#ffb444', glowRadius: 48 });
  addProp({ id: propId++, type: useBrazier ? 'brazier' : 'lantern_post', x: portalX + 24, y: portalY + 8, solid: true, radius: 4, variant: 0, territory: mapDef.territories[0], glowColor: '#ffb444', glowRadius: 48 });

  // Phase 1 Night Lights: welcoming campfires, road torches, gothic cottages with lit windows & glowing night flora
  const isLavaMap = mapDef.riverStyle === 'lava' || mapDef.bossMusic === 'volcanic';
  const isFrostMap = mapDef.riverStyle === 'glacier' || mapDef.bossMusic === 'glacial';
  const isVoidMap = mapDef.bossMusic === 'void' || mapDef.saga === 'eternal_void' || mapDef.saga === 'void';
  const plantGlow = isLavaMap ? '#ff9d3b' : isFrostMap ? '#67e8f9' : isVoidMap ? '#e879f9' : '#5ef2b6';

  // Cozy Campfire near spawn clearing + 4–6 rest campfires across the map
  const campOffsets = [[46, 22], [-56, 36]];
  for (const [ox, oy] of campOffsets) {
    const cx = spawnX + ox, cy = spawnY + oy;
    const ctx = Math.floor(cx / tileSize), cty = Math.floor(cy / tileSize);
    if (ctx > 4 && cty > 4 && ctx < width - 4 && cty < height - 4 && tiles[idx(ctx, cty)] === 'ground' && !hasNearSolid(cx, cy, 20)) {
      addProp({ id: propId++, type: 'campfire', x: cx, y: cy, solid: true, radius: 6, variant: 0, territory: mapDef.territories[0], glowColor: '#ff7b24', glowRadius: 74 });
    }
  }
  for (let i = 0; i < 6; i++) {
    for (let tries = 0; tries < 28; tries++) {
      const tx = 20 + Math.floor(rng() * (width - 40));
      const ty = 20 + Math.floor(rng() * (height - 40));
      if (tiles[idx(tx, ty)] !== 'ground' && tiles[idx(tx, ty)] !== 'road') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 16 || Math.hypot(tx - bossTx, ty - bossTy) < 16) continue;
      const cx = tx * tileSize + 8, cy = ty * tileSize + 8;
      if (hasNearSolid(cx, cy, 34)) continue;
      addProp({ id: propId++, type: 'campfire', x: cx, y: cy, solid: true, radius: 6, variant: i % 2, territory: territories[idx(tx, ty)], glowColor: '#ff7b24', glowRadius: 74 });
      break;
    }
  }

  // Flickering Torch Posts flanking spawn road & citadel perimeter approaches
  for (let i = 0; i < 14; i++) {
    for (let tries = 0; tries < 28; tries++) {
      const tx = 14 + Math.floor(rng() * (width - 28));
      const ty = 14 + Math.floor(rng() * (height - 28));
      if (tiles[idx(tx, ty)] !== 'road' && tiles[idx(tx, ty)] !== 'ground') continue;
      const nearSpawn = Math.hypot(tx - spawnTx, ty - spawnTy);
      const nearBoss = Math.hypot(tx - bossTx, ty - bossTy);
      if (i < 4 && (nearSpawn < 5 || nearSpawn > 16)) continue;
      if (i >= 4 && i < 8 && (nearBoss < 12 || nearBoss > 22)) continue;
      const px = tx * tileSize + 8, py = ty * tileSize + 8;
      if (hasNearSolid(px, py, 24)) continue;
      addProp({ id: propId++, type: 'torch_post', x: px, y: py, solid: true, radius: 3.5, variant: i % 2, territory: territories[idx(tx, ty)], glowColor: '#ff9e38', glowRadius: 58 });
      break;
    }
  }

  // 3–4 Ruin Cottages with glowing amber windows at night (placed cleanly in clearings)
  const cottageCount = 3 + (rng() < 0.5 ? 1 : 0);
  for (let i = 0; i < cottageCount; i++) {
    for (let tries = 0; tries < 40; tries++) {
      const tx = 18 + Math.floor(rng() * (width - 36));
      const ty = 18 + Math.floor(rng() * (height - 36));
      if (tiles[idx(tx, ty)] !== 'ground') continue;
      const distSp = Math.hypot(tx - spawnTx, ty - spawnTy);
      if (i === 0 ? (distSp < 9 || distSp > 20) : distSp < 18) continue;
      if (Math.hypot(tx - bossTx, ty - bossTy) < 16) continue;
      const px = tx * tileSize + 8, py = ty * tileSize + 8;
      if (hasNearSolid(px, py, 56)) continue;
      addProp({ id: propId++, type: 'ruin_cottage', x: px, y: py, solid: true, radius: 13, variant: i % 2, territory: territories[idx(tx, ty)], glowColor: '#ffbe55', glowRadius: 68 });
      break;
    }
  }

  // 16 Bioluminescent Night Plants (non-solid ambient flora that softly glows after dusk!)
  for (let i = 0; i < 16; i++) {
    for (let tries = 0; tries < 30; tries++) {
      const tx = 12 + Math.floor(rng() * (width - 24));
      const ty = 12 + Math.floor(rng() * (height - 24));
      if (tiles[idx(tx, ty)] !== 'ground') continue;
      const px = tx * tileSize + 8 + (rng() - 0.5) * 8;
      const py = ty * tileSize + 8 + (rng() - 0.5) * 8;
      if (i < 3 && Math.hypot(tx - spawnTx, ty - spawnTy) > 15) continue;
      addProp({ id: propId++, type: 'glowing_plant', x: px, y: py, solid: false, radius: 2, variant: i % 3, territory: territories[idx(tx, ty)], glowColor: plantGlow, glowRadius: 40 });
      break;
    }
  }

  // 12 Energy Poles (Shrines) across the 10x map — synced 2-minute respawn cooldown!
  const shrineTypes: { type: PropType; glow: string }[] = [
    { type: 'shrine_regen', glow: '#54eb7e' },
    { type: 'shrine_haste', glow: '#4db8ff' },
    { type: 'shrine_invis', glow: '#c084fc' },
    { type: 'shrine_fortune', glow: '#ffcf54' }
  ];
  for (let i = 0; i < 12; i++) {
    for (let tries = 0; tries < 30; tries++) {
      const tx = 18 + Math.floor(rng() * (width - 36));
      const ty = 18 + Math.floor(rng() * (height - 36));
      if (tiles[idx(tx, ty)] !== 'ground' || Math.hypot(tx - spawnTx, ty - spawnTy) < 16) continue;
      const st = shrineTypes[i % shrineTypes.length];
      addProp({
        id: propId++, type: st.type, x: tx * tileSize + 8, y: ty * tileSize + 8,
        solid: true, radius: 8, variant: 0, territory: territories[idx(tx, ty)], glowColor: st.glow, glowRadius: 52
      });
      break;
    }
  }

  // 24 Treasure Chests across the 10x map (5% Void Shard drop each!)
  for (let i = 0; i < 24; i++) {
    for (let tries = 0; tries < 30; tries++) {
      const tx = 16 + Math.floor(rng() * (width - 32));
      const ty = 16 + Math.floor(rng() * (height - 32));
      if (tiles[idx(tx, ty)] !== 'ground') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 14 || Math.hypot(tx - bossTx, ty - bossTy) < 12) continue;
      if (hasNearSolid(tx * tileSize + 8, ty * tileSize + 8, 42)) continue;
      addProp({
        id: propId++, type: 'chest', x: tx * tileSize + 8, y: ty * tileSize + 8,
        solid: true, radius: 7, variant: 0, territory: territories[idx(tx, ty)], glowColor: '#ffd466', glowRadius: 28
      });
      break;
    }
  }

  // 7 Cursed Dread Ambush Zones with ominous monolith circles!
  const dreadZones: DreadZone[] = [];
  for (let i = 0; i < 7; i++) {
    for (let tries = 0; tries < 40; tries++) {
      const tx = 28 + Math.floor(rng() * (width - 56));
      const ty = 28 + Math.floor(rng() * (height - 56));
      if (tiles[idx(tx, ty)] !== 'ground' && tiles[idx(tx, ty)] !== 'road') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 32 || Math.hypot(tx - bossTx, ty - bossTy) < 22) continue;
      const zx = tx * tileSize + 8, zy = ty * tileSize + 8;
      if (dreadZones.some((z) => Math.hypot(z.x - zx, z.y - zy) < 420)) continue;
      dreadZones.push({
        id: i + 1, x: zx, y: zy, radius: 88, triggered: false,
        label: DREAD_NAMES[i % DREAD_NAMES.length]
      });
      for (let m = 0; m < 4; m++) {
        const a = (m / 4) * Math.PI * 2 + 0.4;
        addProp({
          id: propId++, type: m % 2 === 0 ? 'gravestone' : 'bone_pile',
          x: zx + Math.cos(a) * 44, y: zy + Math.sin(a) * 44,
          solid: m % 2 === 0, radius: m % 2 === 0 ? 5 : 0, variant: 0,
          territory: territories[idx(tx, ty)], glowColor: '#f43f5e', glowRadius: 34
        });
      }
      break;
    }
  }

  // Fast tree & detail scatter across 304x304 (step 2 + jitter keeps density rich & prop count crisp!)
  for (let ty = 4; ty < height - 4; ty += 2) {
    for (let tx = 4; tx < width - 4; tx += 2) {
      if (tiles[idx(tx, ty)] !== 'ground') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 9 || Math.hypot(tx - bossTx, ty - bossTy) < 12) continue;
      const px = tx * tileSize + 8 + (rng() - 0.5) * 10;
      const py = ty * tileSize + 8 + (rng() - 0.5) * 10;
      const tDef = TERRITORIES[territories[idx(tx, ty)]];
      const forestPatch = valueNoise(tx, ty, 12, seed + 101);
      if (rng() < tDef.treeDensity * (forestPatch > 0.46 ? 1.55 : 0.35) && !hasNearSolid(px, py, 28)) {
        const treeType = pickWeighted(tDef.treeWeights, rng);
        addProp({
          id: propId++, type: treeType, x: px, y: py, solid: true,
          radius: treeType === 'crystal_spire' || treeType === 'void_monolith' ? 7 : 6,
          variant: rng() < 0.5 ? 0 : 1, territory: tDef.id,
          glowColor: treeType === 'crystal_spire' ? '#55e8ff' : treeType === 'void_monolith' ? '#b86bff' : undefined,
          glowRadius: treeType === 'crystal_spire' || treeType === 'void_monolith' ? 38 : undefined
        });
      } else if (rng() < tDef.detailDensity * 0.55) {
        const detailType = pickWeighted(tDef.detailWeights, rng);
        const solid = detailType === 'rock' || detailType === 'gravestone' || detailType === 'stump';
        if (solid && hasNearSolid(px, py, 24)) continue;
        addProp({ id: propId++, type: detailType, x: px, y: py, solid, radius: solid ? 5 : 0, variant: 0, territory: tDef.id });
      }
    }
  }

  // Neutral pets & wildlife (abundant cows, sheep, cats, plus skittish dogs & rats!)
  const critters: Critter[] = [];
  let critId = 1;
  for (let i = 0; i < 95; i++) {
    const tx = 14 + Math.floor(rng() * (width - 28));
    const ty = 14 + Math.floor(rng() * (height - 28));
    if (tiles[idx(tx, ty)] !== 'ground' && tiles[idx(tx, ty)] !== 'road') continue;
    const tDef = TERRITORIES[territories[idx(tx, ty)]];
    if (!tDef.critters?.length) continue;
    critters.push(makeCritter(critId++, tDef.critters[Math.floor(rng() * tDef.critters.length)], tx * tileSize + 8, ty * tileSize + 8, rng));
  }
  const extraWildlife: CritterKind[] = ['cow', 'cow', 'cat', 'cat', 'dog', 'dog', 'rat', 'rat', 'rat', 'rabbit'];
  for (let i = 0; i < 48; i++) {
    const tx = 14 + Math.floor(rng() * (width - 28));
    const ty = 14 + Math.floor(rng() * (height - 28));
    if (tiles[idx(tx, ty)] !== 'ground' && tiles[idx(tx, ty)] !== 'road') continue;
    critters.push(makeCritter(critId++, extraWildlife[Math.floor(rng() * extraWildlife.length)], tx * tileSize + 8, ty * tileSize + 8, rng));
  }
  if (mapId === 'verdant_expanse') {
    critters.push(
      makeCritter(critId++, 'chicken', spawnX - 38, spawnY + 18, rng),
      makeCritter(critId++, 'cow', spawnX + 54, spawnY + 26, rng),
      makeCritter(critId++, 'cow', spawnX - 64, spawnY + 42, rng),
      makeCritter(critId++, 'rabbit', spawnX - 18, spawnY - 36, rng),
      makeCritter(critId++, 'cat', spawnX + 34, spawnY - 22, rng),
      makeCritter(critId++, 'cat', spawnX - 42, spawnY - 28, rng),
      makeCritter(critId++, 'dog', spawnX + 76, spawnY - 12, rng),
      makeCritter(critId++, 'rat', spawnX - 88, spawnY + 12, rng),
      makeCritter(critId++, 'rat', spawnX + 46, spawnY + 58, rng)
    );
  }

  const enemies: Enemy[] = [];
  let enemyId = 1;
  if (mapId === 'verdant_expanse') {
    enemies.push(makeEnemyEntity(enemyId++, 'slime_green', spawnX - 118, spawnY - 28, 1, 'normal', 'whispering_meadows', modifier, rng));
    enemies.push(makeEnemyEntity(enemyId++, 'slime_green', spawnX + 122, spawnY - 16, 1, 'normal', 'whispering_meadows', modifier, rng));
  }

  // 4 Territory Mini-Bosses positioned safely across the 10x expanse
  for (let ti = 0; ti < mapDef.territories.length; ti++) {
    const tid = mapDef.territories[ti];
    const tDef = TERRITORIES[tid];
    if (!tDef.miniBoss) continue;
    const [ax, ay] = anchors[ti];
    let bx = ax * tileSize + 8, by = ay * tileSize + 8;
    for (let tries = 0; tries < 40; tries++) {
      const tx = Math.max(12, Math.min(width - 13, Math.round(ax + (rng() - 0.5) * 44)));
      const ty = Math.max(12, Math.min(height - 13, Math.round(ay + (rng() - 0.5) * 44)));
      if ((tiles[idx(tx, ty)] === 'ground' || tiles[idx(tx, ty)] === 'road') && Math.hypot(tx - spawnTx, ty - spawnTy) > 26) {
        bx = tx * tileSize + 8; by = ty * tileSize + 8; break;
      }
    }
    enemies.push(makeEnemyEntity(enemyId++, tDef.miniBoss.archetype, bx, by, tDef.miniBoss.level, 'miniboss', tid, modifier, rng, tDef.miniBoss.name));
  }

  // 5 Extra Bridge / Frontier Guardian Mini-Bosses for thrilling 10x exploration!
  for (let g = 0; g < Math.min(5, bridgeMarkers.length); g++) {
    const bm = bridgeMarkers[g];
    if (Math.hypot(bm.x / tileSize - spawnTx, bm.y / tileSize - spawnTy) < 28) continue;
    const tid = territories[idx(Math.floor(bm.x / tileSize), Math.floor(bm.y / tileSize))];
    const tDef = TERRITORIES[tid];
    const arch = tDef.enemies[g % tDef.enemies.length];
    const gLv = Math.max(tDef.levelRange[1], mapDef.levelRange[0] + g);
    enemies.push(makeEnemyEntity(enemyId++, arch, bm.x, bm.y, gLv, 'miniboss', tid, modifier, rng, `Bridge Warden ${['Vex', 'Korr', 'Mael', 'Sable', 'Thorne'][g]}`));
  }

  // 145 Enemy Packs across the 304x304 realm!
  const packCount = Math.round(145 * modifier.packSizeMult);
  for (let p = 0; p < packCount; p++) {
    let tx = 0, ty = 0, found = false;
    for (let tries = 0; tries < 20; tries++) {
      tx = 12 + Math.floor(rng() * (width - 24));
      ty = 12 + Math.floor(rng() * (height - 24));
      const t = tiles[idx(tx, ty)];
      if (t !== 'ground' && t !== 'road') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 16 || Math.hypot(tx - bossTx, ty - bossTy) < 14) continue;
      found = true; break;
    }
    if (!found) continue;
    const tid = territories[idx(tx, ty)];
    const tDef = TERRITORIES[tid];
    const arch = tDef.enemies[Math.floor(rng() * tDef.enemies.length)];
    const lv = tDef.levelRange[0] + Math.floor(rng() * (tDef.levelRange[1] - tDef.levelRange[0] + 1));
    const packRoll = rng();
    const rarity: EnemyRarity = packRoll < 0.16 ? 'rare' : packRoll < 0.4 ? 'magic' : 'normal';
    const size = rarity === 'rare' ? 1 : rarity === 'magic' ? 3 : 2 + Math.floor(rng() * 3);
    for (let m = 0; m < size; m++) {
      const ex = (tx + (rng() - 0.5) * 3.5) * tileSize + 8;
      const ey = (ty + (rng() - 0.5) * 3.5) * tileSize + 8;
      enemies.push(makeEnemyEntity(enemyId++, arch, ex, ey, lv, rarity, tid, modifier, rng));
    }
  }

  const bossArenaX = bossTx * tileSize + 8;
  const bossArenaY = bossTy * tileSize + 8;
  enemies.push(makeEnemyEntity(enemyId++, mapDef.bossArchetype, bossArenaX, bossArenaY, mapDef.bossLevel, 'elite_boss', mapDef.territories[4], modifier, rng, mapDef.bossName));

  // 12 Wandering Ghosts (5 Phantoms, 4 Banshees, 3 Grim Reapers) haunting the 304x304 realm
  const ghostList: GhostVariant[] = [
    'phantom', 'phantom', 'phantom', 'phantom', 'phantom',
    'banshee', 'banshee', 'banshee', 'banshee',
    'reaper', 'reaper', 'reaper'
  ];
  for (const gv of ghostList) {
    let gx = (width * 0.5) * tileSize, gy = (height * 0.5) * tileSize, gTid = mapDef.territories[0];
    let gLv = mapDef.levelRange[0];
    for (let tries = 0; tries < 40; tries++) {
      const tx = 14 + Math.floor(rng() * (width - 28));
      const ty = 14 + Math.floor(rng() * (height - 28));
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 26 || Math.hypot(tx - bossTx, ty - bossTy) < 16) continue;
      gx = tx * tileSize + 8; gy = ty * tileSize + 8;
      gTid = territories[idx(tx, ty)];
      gLv = Math.max(TERRITORIES[gTid].levelRange[1], mapDef.levelRange[0] + (gv === 'reaper' ? 2 : 0));
      break;
    }
    enemies.push(makeGhostEntity(enemyId++, gv, gx, gy, gLv, gTid, modifier, rng));
  }

  // 4 Stealth Apex Night-Stalkers (nearly invisible until within 125px!)
  const stalkerNames = ['Night-Stalker Vael', 'Hollow Shade Nyx', 'Dusk Ripper Orin', 'Eclipse Fang Mora'];
  for (let s = 0; s < 4; s++) {
    let sx = 0, sy = 0, found = false, sTid = mapDef.territories[0];
    for (let tries = 0; tries < 40; tries++) {
      const tx = 14 + Math.floor(rng() * (width - 28));
      const ty = 14 + Math.floor(rng() * (height - 28));
      const t = tiles[idx(tx, ty)];
      if (t !== 'ground' && t !== 'road') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 28 || Math.hypot(tx - bossTx, ty - bossTy) < 16) continue;
      sx = tx * tileSize + 8; sy = ty * tileSize + 8; sTid = territories[idx(tx, ty)]; found = true; break;
    }
    if (!found) continue;
    const sLv = Math.max(TERRITORIES[sTid].levelRange[1], mapDef.levelRange[0] + 1);
    const st = makeEnemyEntity(enemyId++, 'void_stalker', sx, sy, sLv, 'miniboss', sTid, modifier, rng, stalkerNames[s]);
    st.stealthCloak = true;
    st.ghostAlerted = false;
    st.speed = 76;
    st.aggroRange = 130;
    st.mods = ['Cloaked', 'Shadow Ambush', 'Lethal'];
    st.phaseTimer = 0;
    enemies.push(st);
  }

  // Progression-Scaled OP Wilderness Threats (6 on early maps -> up to 14 on endgame Atlas maps!)
  const opBasePool: OpThreatKind[] = ['skinwalker', 'wendigo', 'weeping_statue', 'night_crawler'];
  const opThreatCount = Math.min(14, 6 + Math.floor((mapDef.order ?? 0) / 15));
  const guaranteedOp: OpThreatKind[] = ['skinwalker', 'wendigo', 'weeping_statue', 'night_crawler', 'skinwalker', 'wendigo'];
  for (let o = 0; o < opThreatCount; o++) {
    const okind = o < guaranteedOp.length ? guaranteedOp[o] : opBasePool[o % opBasePool.length];
    let ox = 0, oy = 0, found = false, oTid = mapDef.territories[0];
    for (let tries = 0; tries < 45; tries++) {
      const tx = 16 + Math.floor(rng() * (width - 32));
      const ty = 16 + Math.floor(rng() * (height - 32));
      const t = tiles[idx(tx, ty)];
      if (t !== 'ground' && t !== 'road') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 28 || Math.hypot(tx - bossTx, ty - bossTy) < 16) continue;
      ox = tx * tileSize + 8; oy = ty * tileSize + 8; oTid = territories[idx(tx, ty)]; found = true; break;
    }
    if (!found) continue;
    enemies.push(makeOpThreatEntity(enemyId++, okind, ox, oy, oTid, mapDef, modifier, rng, Math.floor((mapDef.order ?? 0) / 8)));
  }

  // Progression-Scaled Lethal World Hazards (15 -> up to 24 across the 304x304 realm!)
  const worldHazards: WorldHazard[] = [];
  let hazardId = 1;
  const baseHazards: WorldHazard['kind'][] = [
    'blood_totem', 'blood_totem', 'blood_totem', 'blood_totem',
    'abyss_maw', 'abyss_maw', 'abyss_maw', 'abyss_maw',
    'cursed_mirror', 'cursed_mirror', 'cursed_mirror',
    'soul_gallows', 'soul_gallows',
    'void_fissure', 'void_fissure'
  ];
  const extraHazardCount = Math.min(9, Math.floor((mapDef.order ?? 0) / 18));
  const extraPool: WorldHazard['kind'][] = ['cursed_mirror', 'soul_gallows', 'void_fissure', 'blood_totem', 'abyss_maw'];
  const hazardKinds: WorldHazard['kind'][] = [...baseHazards];
  for (let i = 0; i < extraHazardCount; i++) hazardKinds.push(extraPool[i % extraPool.length]);

  for (const hk of hazardKinds) {
    let hx = 0, hy = 0, found = false;
    for (let tries = 0; tries < 50; tries++) {
      const tx = 14 + Math.floor(rng() * (width - 28));
      const ty = 14 + Math.floor(rng() * (height - 28));
      const t = tiles[idx(tx, ty)];
      if (t !== 'ground' && t !== 'road') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 24 || Math.hypot(tx - bossTx, ty - bossTy) < 16) continue;
      const wx = tx * tileSize + 8, wy = ty * tileSize + 8;
      if (worldHazards.some((h) => Math.hypot(h.x - wx, h.y - wy) < 18 * tileSize)) continue;
      hx = wx; hy = wy; found = true; break;
    }
    if (!found) continue;
    worldHazards.push({
      id: hazardId++,
      kind: hk,
      x: hx,
      y: hy,
      radius: hk === 'blood_totem' ? 158 : hk === 'cursed_mirror' ? 135 : hk === 'soul_gallows' ? 125 : hk === 'void_fissure' ? 105 : 54,
      charge: 0,
      maxCharge: hk === 'blood_totem' ? 1.45 : hk === 'soul_gallows' ? 1.2 : 0.95,
      cooldown: 0,
      active: false
    });
  }

  // Personalized Biome-Themed Interactive Hazards (~70% primary, ~30% secondary)
  const biomeHaz = getMapBiomeHazards(mapDef);
  const biomeList: WorldHazard['kind'][] = [];
  for (let i = 0; i < biomeHaz.count; i++) {
    biomeList.push(i % 10 < 7 ? biomeHaz.primary : biomeHaz.secondary);
  }
  const getBiomeRadius = (k: WorldHazard['kind']) =>
    k === 'quicksand' ? 66
    : k === 'lava_vent' ? 56
    : k === 'ice_geyser' ? 54
    : k === 'toxic_bog' ? 62
    : k === 'thorns_snare' ? 48
    : k === 'sculk_shrieker' ? 120
    : k === 'lightning_pylon' ? 128
    : k === 'gravity_anomaly' ? 68
    : k === 'void_fissure' ? 105
    : 54;
  const getBiomeMaxCharge = (k: WorldHazard['kind']) =>
    k === 'quicksand' ? 10.0
    : k === 'ice_geyser' ? 1.15
    : k === 'sculk_shrieker' ? 1.35
    : k === 'thorns_snare' ? 1.1
    : 0.95;

  for (const hk of biomeList) {
    let hx = 0, hy = 0, found = false;
    for (let tries = 0; tries < 55; tries++) {
      const tx = 14 + Math.floor(rng() * (width - 28));
      const ty = 14 + Math.floor(rng() * (height - 28));
      const t = tiles[idx(tx, ty)];
      if (t !== 'ground' && t !== 'road') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < 18 || Math.hypot(tx - bossTx, ty - bossTy) < 14) continue;
      const wx = tx * tileSize + 8, wy = ty * tileSize + 8;
      if (worldHazards.some((h) => Math.hypot(h.x - wx, h.y - wy) < 14 * tileSize)) continue;
      hx = wx; hy = wy; found = true; break;
    }
    if (!found) continue;
    worldHazards.push({
      id: hazardId++,
      kind: hk,
      x: hx,
      y: hy,
      radius: getBiomeRadius(hk),
      charge: 0,
      maxCharge: getBiomeMaxCharge(hk),
      cooldown: 0,
      active: false
    });
  }

  // Generate disconnected organic biome grass patches (color/length/type matched per map; burning fire grass on lava maps!)
  const grassPatches: GrassPatch[] = [];
  const themeStr = `${mapId} ${mapDef.name} ${mapDef.subtitle ?? ''} ${mapDef.saga}`.toLowerCase();
  const grassKind: GrassKind =
    /lava|volcan|inferno|ember|nether|brimstone|magma|forge|ash|hell|fire|scorched|cinder|pyre|furnace/.test(themeStr)
      ? 'fire_lava'
      : /sand|desert|dune|arid|canyon|sun|oasis|badland|mesa|dust/.test(themeStr)
        ? 'short_dry'
        : /frost|snow|ice|glaci|tundra|winter|frozen|arctic|blizzard|boreal/.test(themeStr)
          ? 'frost'
          : /void|shadow|abyss|cosmic|eclipse|rift|astral|star|nebula|umbral|dark|hollow/.test(themeStr)
            ? 'void_wisp'
            : /swamp|bog|marsh|plague|toxic|blight|mire|fen|venom|rot|fung/.test(themeStr)
              ? 'swamp_reed'
              : 'lush';

  const gPalette: Record<GrassKind, { base: string[]; tip: string[]; hMin: number; hMax: number; bMin: number; bMax: number }> = {
    lush:       { base: ['#24522a', '#2e6b34', '#396f2c'], tip: ['#66b349', '#88cf57', '#56a33e'], hMin: 8, hMax: 13, bMin: 5, bMax: 8 },
    short_dry:  { base: ['#856834', '#9a783c', '#735b2e'], tip: ['#d1b36b', '#e2c982', '#bfa058'], hMin: 4, hMax: 6.5, bMin: 3, bMax: 5 },
    frost:      { base: ['#476985', '#5a809c', '#3c5870'], tip: ['#c9e8ff', '#e8f6ff', '#a8d8f5'], hMin: 5.5, hMax: 8.5, bMin: 4, bMax: 6 },
    fire_lava:  { base: ['#6e130c', '#8c1d10', '#4d0c09'], tip: ['#ff5a1a', '#ff9d26', '#ff2e12'], hMin: 7.5, hMax: 12, bMin: 5, bMax: 7 },
    void_wisp:  { base: ['#2b1942', '#3a2259', '#1e1230'], tip: ['#a855f7', '#d8b4fe', '#7e22ce'], hMin: 8.5, hMax: 13.5, bMin: 4, bMax: 6 },
    swamp_reed: { base: ['#283d23', '#364f2a', '#1f301d'], tip: ['#739e38', '#84cc16', '#5c7c2f'], hMin: 7.5, hMax: 11.5, bMin: 5, bMax: 7 }
  };
  const gpCfg = gPalette[grassKind];
  const clusterCount = 380;
  for (let cl = 0; cl < clusterCount; cl++) {
    const cx = 8 + Math.floor(rng() * (width - 16));
    const cy = 8 + Math.floor(rng() * (height - 16));
    if (tiles[idx(cx, cy)] !== 'ground') continue;
    const perCluster = 5 + Math.floor(rng() * 5);
    for (let k = 0; k < perCluster; k++) {
      const ox = Math.round((rng() - 0.5) * 10);
      const oy = Math.round((rng() - 0.5) * 10);
      const tx = cx + ox, ty = cy + oy;
      if (!inBounds(tx, ty) || tiles[idx(tx, ty)] !== 'ground') continue;
      if (Math.hypot(tx - spawnTx, ty - spawnTy) < (grassKind === 'fire_lava' ? 8 : 3)) continue;
      const wx = tx * tileSize + 2 + rng() * 12;
      const wy = ty * tileSize + 2 + rng() * 12;
      if (grassPatches.some((g) => Math.hypot(g.x - wx, g.y - wy) < 10)) continue;
      const ci = Math.floor(rng() * gpCfg.base.length);
      grassPatches.push({
        x: wx,
        y: wy,
        kind: grassKind,
        blades: gpCfg.bMin + Math.floor(rng() * (gpCfg.bMax - gpCfg.bMin + 1)),
        height: gpCfg.hMin + rng() * (gpCfg.hMax - gpCfg.hMin),
        color: gpCfg.base[ci],
        tipColor: gpCfg.tip[ci],
        phase: rng() * Math.PI * 2,
        bend: 0,
        bendDirX: 1,
        bendDirY: 0,
        eaten: 0,
        radius: 13
      });
    }
  }

  const minimapCanvas = bakeMinimap(width, height, tiles, territories, mapId);
  return {
    id: mapId, seed, modifier, width, height, tileSize, tiles, territories,
    props, enemies, critters, grassPatches, dreadZones, worldHazards, spawnX, spawnY, bossArenaX, bossArenaY,
    portalX, portalY, terrainCanvas: dummyCanvas, terrainChunks: new Map(),
    minimapCanvas, explored: new Uint8Array(width * height), bossDefeated: false
  };
}

export function isTileWalkable(world: WorldMap, tx: number, ty: number, flying = false): boolean {
  if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) return false;
  if (flying) return tx >= 2 && ty >= 2 && tx < world.width - 2 && ty < world.height - 2;
  const t = world.tiles[ty * world.width + tx];
  return t !== 'water' && t !== 'cliff';
}

export function findRandomWalkablePoint(
  world: WorldMap,
  minDistFromSpawn = 26
): { x: number; y: number; territory: TerritoryId } {
  const ts = world.tileSize;
  const spawnTx = Math.floor(world.spawnX / ts);
  const spawnTy = Math.floor(world.spawnY / ts);
  for (let tries = 0; tries < 120; tries++) {
    const tx = 16 + Math.floor(Math.random() * Math.max(1, world.width - 32));
    const ty = 16 + Math.floor(Math.random() * Math.max(1, world.height - 32));
    if (!isTileWalkable(world, tx, ty, false)) continue;
    if (Math.hypot(tx - spawnTx, ty - spawnTy) < minDistFromSpawn) continue;
    const t = world.tiles[ty * world.width + tx];
    if (t === 'bridge') continue;
    const wx = tx * ts + 8;
    const wy = ty * ts + 8;
    return { x: wx, y: wy, territory: getTerritoryAt(world, wx, wy) };
  }
  return { x: world.bossArenaX, y: world.bossArenaY + 48, territory: getTerritoryAt(world, world.bossArenaX, world.bossArenaY) };
}

export function getTerritoryAt(world: WorldMap, wx: number, wy: number): TerritoryId {
  const tx = Math.max(0, Math.min(world.width - 1, Math.floor(wx / world.tileSize)));
  const ty = Math.max(0, Math.min(world.height - 1, Math.floor(wy / world.tileSize)));
  return world.territories[ty * world.width + tx];
}
