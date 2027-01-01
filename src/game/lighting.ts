import type { WaterQuality } from './threeWater';

export type GraphicsQuality = 'ultra_smooth' | 'low' | 'medium' | 'high' | 'ultra_hd' | 'auto';
export type ShadowQuality = 'off' | 'low' | 'medium' | 'high';

export interface GraphicsSettings {
  quality: GraphicsQuality;
  shakeIntensity: number; // 0..1
  flashIntensity: number; // 0..1
  renderScale?: number; // 0.6..1.25 independent resolution multiplier
  waterQuality?: WaterQuality;
  shadowQuality?: ShadowQuality;
  particleDensity?: number; // 0.25..1.25
  foliageAnim?: boolean;
  bloomEnabled?: boolean;
}

export interface QualityBudget {
  quality: GraphicsQuality;
  pixelRatioCap: number;
  bloom: boolean;
  bloomStrength: number;
  volumetricShafts: boolean;
  shaftCount: number;
  volumetricFog: boolean;
  max3DPointLights: number;
  maxTerrainLights: number;
  nightLightCutouts: boolean;
  shadowDistance: number;
  particleScale: number;
  aoStrength: number;
  terrainAnimations: boolean;
  volumetricPropVfx: boolean;
  ultraSmooth: boolean;
  waterQuality: WaterQuality;
  shadowQuality: ShadowQuality;
}

export interface DynamicLightSource {
  x: number;
  y: number;
  color: string;
  hex: number;
  radius: number;
  intensity: number; // 0..2
  flickerAmp?: number;
  flickerSpeed?: number;
  seed?: number;
  priority?: number;
}

export interface BiomeLightingFlags {
  lava: boolean;
  glacial: boolean;
  isVoid: boolean;
  isClock: boolean;
}

export interface SolarLunarState {
  lightDirX: number;
  lightDirY: number;
  lightDirZ: number;
  shadowAngle: number; // ground-plane cast shadow direction (radians)
  shadowLength: number; // multiplier on base cast shadow length
  shadowAlpha: number; // 0..1
  sunColorHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  rimColorHex: number;
  sunIntensity: number;
  hemiIntensity: number;
  rimIntensity: number;
  exposure: number;
  nightGlowFactor: number; // 0 in day, 1 at night (smooth!)
  shaftColor: string;
  shaftAlpha: number;
  shaftAngle: number;
  fogColor: string;
  fogAlpha: number;
  gradeTint: string;
  gradeAlpha: number;
  isMoonPrimary: boolean;
  elevation: number;
}

const GFX_KEY = 'exile_realms_gfx_v1';

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

const VALID_QUALITIES = new Set<GraphicsQuality>(['ultra_smooth', 'low', 'medium', 'high', 'ultra_hd', 'auto']);
const VALID_LEVELS = new Set<WaterQuality>(['off', 'low', 'medium', 'high']);

export function resolveAutoQuality(mobileMode: boolean): Exclude<GraphicsQuality, 'auto'> {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
  const cores = nav?.hardwareConcurrency ?? 4;
  const mem = nav?.deviceMemory ?? 4;
  if (mobileMode) {
    if (cores <= 4 || mem <= 3) return 'low';
    return 'medium';
  }
  if (cores >= 8 && mem >= 8) return 'high';
  if (cores <= 4) return 'medium';
  return 'high';
}

export function loadGraphicsSettings(mobileMode: boolean): GraphicsSettings {
  const defaults: GraphicsSettings = {
    quality: mobileMode ? 'medium' : 'high',
    shakeIntensity: 1.0,
    flashIntensity: 1.0
  };
  try {
    const raw = localStorage.getItem(GFX_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
    const q = parsed.quality && VALID_QUALITIES.has(parsed.quality) ? parsed.quality : defaults.quality;
    const shake = typeof parsed.shakeIntensity === 'number' && Number.isFinite(parsed.shakeIntensity)
      ? clamp(parsed.shakeIntensity, 0, 1)
      : 1.0;
    const flash = typeof parsed.flashIntensity === 'number' && Number.isFinite(parsed.flashIntensity)
      ? clamp(parsed.flashIntensity, 0, 1)
      : 1.0;
    const out: GraphicsSettings = { quality: q, shakeIntensity: shake, flashIntensity: flash };
    if (typeof parsed.renderScale === 'number' && Number.isFinite(parsed.renderScale)) {
      out.renderScale = clamp(parsed.renderScale, 0.6, 1.25);
    }
    if (parsed.waterQuality && VALID_LEVELS.has(parsed.waterQuality)) out.waterQuality = parsed.waterQuality;
    if (parsed.shadowQuality && VALID_LEVELS.has(parsed.shadowQuality)) out.shadowQuality = parsed.shadowQuality;
    if (typeof parsed.particleDensity === 'number' && Number.isFinite(parsed.particleDensity)) {
      out.particleDensity = clamp(parsed.particleDensity, 0.25, 1.25);
    }
    if (typeof parsed.foliageAnim === 'boolean') out.foliageAnim = parsed.foliageAnim;
    if (typeof parsed.bloomEnabled === 'boolean') out.bloomEnabled = parsed.bloomEnabled;
    return out;
  } catch {
    return defaults;
  }
}

export function saveGraphicsSettings(s: GraphicsSettings): void {
  try {
    localStorage.setItem(GFX_KEY, JSON.stringify({
      quality: s.quality,
      shakeIntensity: clamp(s.shakeIntensity, 0, 1),
      flashIntensity: clamp(s.flashIntensity, 0, 1),
      renderScale: s.renderScale,
      waterQuality: s.waterQuality,
      shadowQuality: s.shadowQuality,
      particleDensity: s.particleDensity,
      foliageAnim: s.foliageAnim,
      bloomEnabled: s.bloomEnabled
    }));
  } catch {
    // ignore storage quota errors
  }
}

export function getQualityBudget(
  quality: GraphicsQuality,
  mobileMode: boolean,
  overrides?: Partial<GraphicsSettings>
): QualityBudget {
  const effQuality = quality === 'auto' ? resolveAutoQuality(mobileMode) : quality;
  let base: QualityBudget;
  if (effQuality === 'ultra_smooth') {
    base = {
      quality,
      pixelRatioCap: mobileMode ? 0.65 : 0.78,
      bloom: false,
      bloomStrength: 0,
      volumetricShafts: false,
      shaftCount: 0,
      volumetricFog: false,
      max3DPointLights: 0,
      maxTerrainLights: 0,
      nightLightCutouts: false,
      shadowDistance: 0,
      particleScale: 0.25,
      aoStrength: 0.55,
      terrainAnimations: false,
      volumetricPropVfx: false,
      ultraSmooth: true,
      waterQuality: 'off',
      shadowQuality: 'off'
    };
  } else if (effQuality === 'low') {
    base = {
      quality,
      pixelRatioCap: mobileMode ? 0.85 : 1.0,
      bloom: false,
      bloomStrength: 0,
      volumetricShafts: false,
      shaftCount: 0,
      volumetricFog: false,
      max3DPointLights: 1,
      maxTerrainLights: 8,
      nightLightCutouts: false,
      shadowDistance: 200,
      particleScale: 0.52,
      aoStrength: 0.78,
      terrainAnimations: true,
      volumetricPropVfx: false,
      ultraSmooth: false,
      waterQuality: 'low',
      shadowQuality: 'low'
    };
  } else if (effQuality === 'medium') {
    base = {
      quality,
      pixelRatioCap: mobileMode ? 1.05 : 1.15,
      bloom: true,
      bloomStrength: 0.14,
      volumetricShafts: false,
      shaftCount: 0,
      volumetricFog: true,
      max3DPointLights: mobileMode ? 1 : 2,
      maxTerrainLights: 16,
      nightLightCutouts: true,
      shadowDistance: 320,
      particleScale: 0.80,
      aoStrength: 0.95,
      terrainAnimations: true,
      volumetricPropVfx: true,
      ultraSmooth: false,
      waterQuality: 'medium',
      shadowQuality: 'medium'
    };
  } else if (effQuality === 'ultra_hd') {
    base = {
      quality,
      pixelRatioCap: mobileMode ? 1.35 : 1.75,
      bloom: true,
      bloomStrength: 0.24,
      volumetricShafts: true,
      shaftCount: mobileMode ? 2 : 3,
      volumetricFog: true,
      max3DPointLights: mobileMode ? 2 : 3,
      maxTerrainLights: 32,
      nightLightCutouts: true,
      shadowDistance: 560,
      particleScale: 1.15,
      aoStrength: 1.15,
      terrainAnimations: true,
      volumetricPropVfx: true,
      ultraSmooth: false,
      waterQuality: 'high',
      shadowQuality: 'high'
    };
  } else {
    base = {
      quality,
      pixelRatioCap: mobileMode ? 1.2 : 1.4,
      bloom: true,
      bloomStrength: 0.20,
      volumetricShafts: false,
      shaftCount: 0,
      volumetricFog: true,
      max3DPointLights: mobileMode ? 1 : 2,
      maxTerrainLights: 24,
      nightLightCutouts: true,
      shadowDistance: 440,
      particleScale: 1.0,
      aoStrength: 1.05,
      terrainAnimations: true,
      volumetricPropVfx: true,
      ultraSmooth: false,
      waterQuality: 'high',
      shadowQuality: 'high'
    };
  }

  if (!overrides) return base;
  if (typeof overrides.renderScale === 'number') {
    base.pixelRatioCap = clamp(base.pixelRatioCap * overrides.renderScale, 0.55, 2.0);
  }
  if (overrides.waterQuality) base.waterQuality = overrides.waterQuality;
  if (overrides.shadowQuality) {
    base.shadowQuality = overrides.shadowQuality;
    base.shadowDistance =
      overrides.shadowQuality === 'off' ? 0
      : overrides.shadowQuality === 'low' ? 200
      : overrides.shadowQuality === 'medium' ? 320
      : 480;
  }
  if (typeof overrides.particleDensity === 'number') {
    base.particleScale = clamp(overrides.particleDensity, 0.25, 1.25);
  }
  if (typeof overrides.foliageAnim === 'boolean') {
    base.terrainAnimations = overrides.foliageAnim;
  }
  if (typeof overrides.bloomEnabled === 'boolean') {
    base.bloom = overrides.bloomEnabled;
    if (!overrides.bloomEnabled) base.bloomStrength = 0;
    else if (base.bloomStrength <= 0) base.bloomStrength = 0.16;
  }
  return base;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHex(hexA: number, hexB: number, t: number): number {
  const c = clamp(t, 0, 1);
  const ar = (hexA >> 16) & 255;
  const ag = (hexA >> 8) & 255;
  const ab = hexA & 255;
  const br = (hexB >> 16) & 255;
  const bg = (hexB >> 8) & 255;
  const bb = hexB & 255;
  const r = Math.round(ar + (br - ar) * c);
  const g = Math.round(ag + (bg - ag) * c);
  const b = Math.round(ab + (bb - ab) * c);
  return (r << 16) | (g << 8) | b;
}

function hexToRgba(hex: number, alpha: number): string {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

export function computeSolarLunarState(
  cycleSec: number,
  cycleTotalSec: number,
  biome: BiomeLightingFlags,
  redMoon = false
): SolarLunarState {
  // Normalize to 0..360 timeline ratios so scaling DAY_NIGHT_CYCLE_SEC stays exact
  const t = ((cycleSec % cycleTotalSec) + cycleTotalSec) % cycleTotalSec;
  const s = (t / cycleTotalSec) * 360;

  // Biome base day palettes
  const daySunHex = biome.lava ? 0xffa870 : biome.glacial ? 0xdcf4ff : biome.isVoid ? 0xc4b5fd : biome.isClock ? 0xffe2a8 : 0xfff0c9;
  const mornSunHex = biome.lava ? 0xff8e53 : biome.glacial ? 0xcce8ff : biome.isVoid ? 0xb494f8 : 0xffd29a;
  const duskSunHex = biome.lava ? 0xff5a2c : biome.glacial ? 0x99a6f2 : biome.isVoid ? 0x9333ea : 0xff8247;
  const moonHex = biome.lava ? 0xd99b88 : biome.glacial ? 0xb6e3ff : biome.isVoid ? 0xc084fc : 0x9cbcff;

  const dayHemiSky = biome.lava ? 0xff8a5c : biome.glacial ? 0xc9ecff : biome.isVoid ? 0x7c5ca8 : 0xfff6df;
  const duskHemiSky = biome.lava ? 0xb84a2f : biome.glacial ? 0x5c68a8 : biome.isVoid ? 0x502680 : 0xa0646e;
  const nightHemiSky = biome.lava ? 0x52313a : biome.glacial ? 0x3b588c : biome.isVoid ? 0x3f2468 : 0x455a96;

  const dayHemiGnd = biome.lava ? 0x4f180b : biome.glacial ? 0x24425c : biome.isVoid ? 0x1c0b2e : 0x263042;
  const nightHemiGnd = biome.lava ? 0x290c07 : biome.glacial ? 0x122233 : biome.isVoid ? 0x10061c : 0x111726;

  const dayRimHex = biome.lava ? 0xff6d00 : biome.glacial ? 0x67e8f9 : biome.isVoid ? 0xe879f9 : 0x74ccff;
  const nightRimHex = biome.lava ? 0xd9480f : biome.glacial ? 0x38bdf8 : biome.isVoid ? 0xa855f7 : 0x6b82d6;

  // Celestial azimuth & elevation curves
  let sunAz = -1.35;
  let sunEl = 0.20;
  let moonAz = -1.25;
  let moonEl = 0.24;
  let nightGlowFactor = 0;
  let isMoonPrimary = false;
  let handoffDip = 1.0;

  let sunColorHex = daySunHex;
  let hemiSkyHex = dayHemiSky;
  let hemiGroundHex = dayHemiGnd;
  let rimColorHex = dayRimHex;
  let sunIntensity = biome.lava ? 1.72 : biome.isVoid ? 1.32 : 1.85;
  let hemiIntensity = biome.isVoid ? 0.96 : 1.2;
  let rimIntensity = biome.lava || biome.isVoid ? 1.22 : 0.98;
  let exposure = biome.isVoid ? 1.12 : 1.18;

  if (s < 120) {
    // Morning: golden sunrise sweeping East -> high morning
    const p = smoothstep(s / 120);
    const sunProg = clamp(s / 255, 0, 1);
    sunAz = -1.35 + sunProg * 2.70;
    sunEl = 0.20 + Math.sin(sunProg * Math.PI) * 0.72;
    sunColorHex = lerpHex(mornSunHex, daySunHex, p);
    hemiSkyHex = lerpHex(duskHemiSky, dayHemiSky, clamp(p * 1.4, 0, 1));
    sunIntensity = lerpNum(1.48, biome.lava ? 1.72 : biome.isVoid ? 1.32 : 1.85, p);
    hemiIntensity = lerpNum(0.95, biome.isVoid ? 0.96 : 1.2, p);
    exposure = lerpNum(1.13, biome.isVoid ? 1.12 : 1.18, p);
    nightGlowFactor = 0;
  } else if (s < 255) {
    // Sunny Day: high midday arc -> late afternoon warmth
    const sunProg = clamp(s / 255, 0, 1);
    sunAz = -1.35 + sunProg * 2.70;
    sunEl = 0.20 + Math.sin(sunProg * Math.PI) * 0.72;
    const lateWarm = smoothstep((s - 205) / 50);
    sunColorHex = lerpHex(daySunHex, duskSunHex, lateWarm * 0.45);
    hemiSkyHex = lerpHex(dayHemiSky, duskHemiSky, lateWarm * 0.25);
    nightGlowFactor = lateWarm * 0.12;
  } else if (s < 272) {
    // Dusk (17s): smooth sun -> moon handoff with shadow dip (zero snap!)
    const rawP = (s - 255) / 17;
    const p = smoothstep(rawP);
    sunAz = 1.35 + p * 0.28;
    sunEl = lerpNum(0.20, 0.04, p);
    moonAz = -1.25;
    moonEl = lerpNum(0.12, 0.24, p);
    isMoonPrimary = p >= 0.5;
    handoffDip = 1 - 0.78 * Math.sin(p * Math.PI);
    nightGlowFactor = lerpNum(0.12, 1.0, p);

    const midWarm = Math.sin(p * Math.PI);
    sunColorHex = p < 0.5
      ? lerpHex(lerpHex(daySunHex, duskSunHex, 0.45), duskSunHex, p * 2)
      : lerpHex(duskSunHex, moonHex, (p - 0.5) * 2);
    hemiSkyHex = lerpHex(lerpHex(dayHemiSky, duskHemiSky, 0.25 + midWarm * 0.65), nightHemiSky, p);
    hemiGroundHex = lerpHex(dayHemiGnd, nightHemiGnd, p);
    rimColorHex = lerpHex(dayRimHex, nightRimHex, p);
    sunIntensity = lerpNum(biome.lava ? 1.72 : biome.isVoid ? 1.32 : 1.85, biome.isVoid ? 0.86 : 0.96, p);
    hemiIntensity = lerpNum(biome.isVoid ? 0.96 : 1.2, biome.isVoid ? 0.68 : 0.78, p);
    rimIntensity = lerpNum(biome.lava || biome.isVoid ? 1.22 : 0.98, 1.38, p);
    exposure = lerpNum(biome.isVoid ? 1.12 : 1.18, 1.08, p);
  } else if (s < 340) {
    // Night (68s): moon sweeps smoothly across the sky
    const moonProg = clamp((s - 272) / 68, 0, 1);
    moonAz = -1.25 + moonProg * 2.50;
    moonEl = 0.24 + Math.sin(moonProg * Math.PI) * 0.56;
    isMoonPrimary = true;
    nightGlowFactor = 1.0;

    sunColorHex = moonHex;
    hemiSkyHex = nightHemiSky;
    hemiGroundHex = nightHemiGnd;
    rimColorHex = nightRimHex;
    sunIntensity = biome.isVoid ? 0.86 : 0.96;
    hemiIntensity = biome.isVoid ? 0.68 : 0.78;
    rimIntensity = 1.38;
    exposure = 1.08;
  } else {
    // Dawn (20s): smooth moon -> sun handoff with shadow dip
    const rawP = (s - 340) / 20;
    const p = smoothstep(rawP);
    moonAz = 1.25 + p * 0.22;
    moonEl = lerpNum(0.24, 0.05, p);
    sunAz = -1.35;
    sunEl = lerpNum(0.08, 0.20, p);
    isMoonPrimary = p < 0.5;
    handoffDip = 1 - 0.78 * Math.sin(p * Math.PI);
    nightGlowFactor = lerpNum(1.0, 0.0, p);

    sunColorHex = p < 0.5
      ? lerpHex(moonHex, mornSunHex, p * 2)
      : lerpHex(mornSunHex, mornSunHex, 1);
    hemiSkyHex = lerpHex(nightHemiSky, duskHemiSky, Math.min(1, p * 1.4));
    hemiGroundHex = lerpHex(nightHemiGnd, dayHemiGnd, p);
    rimColorHex = lerpHex(nightRimHex, dayRimHex, p);
    sunIntensity = lerpNum(biome.isVoid ? 0.86 : 0.96, 1.48, p);
    hemiIntensity = lerpNum(biome.isVoid ? 0.68 : 0.78, 0.95, p);
    rimIntensity = lerpNum(1.38, biome.lava || biome.isVoid ? 1.22 : 0.98, p);
    exposure = lerpNum(1.08, 1.13, p);
  }

  // Blend active celestial direction vector smoothly
  const activeAz = isMoonPrimary ? moonAz : sunAz;
  const activeEl = isMoonPrimary ? moonEl : sunEl;
  const horiz = Math.cos(activeEl);
  // Three.js scene axes: +X right, +Y up (screen north), +Z toward camera
  const lx = Math.sin(activeAz) * horiz;
  const ly = Math.max(0.18, Math.sin(activeEl) * 0.82 + 0.28);
  const lz = Math.cos(activeAz * 0.45) * 0.58 + 0.34;
  const lLen = Math.hypot(lx, ly, lz) || 1;
  const lightDirX = lx / lLen;
  const lightDirY = ly / lLen;
  const lightDirZ = lz / lLen;

  // Cast shadow on ground plane points strictly away from the light source
  const shadowAngle = Math.atan2(-lightDirY * 0.52, -lightDirX);
  const shadowLength = clamp(0.85 + (1 - activeEl) * 1.75, 0.9, 2.35);
  const baseShadowAlpha = isMoonPrimary ? 0.44 : lerpNum(0.56, 0.36, clamp((activeEl - 0.2) / 0.72, 0, 1));
  const shadowAlpha = clamp(baseShadowAlpha * handoffDip, 0.08, 0.68);

  // Volumetric shafts & fog
  const shaftHex = isMoonPrimary
    ? (biome.isVoid ? 0xc084fc : biome.glacial ? 0x93d8ff : 0xa5bfff)
    : biome.lava ? 0xff9a52 : biome.glacial ? 0xcfefff : biome.isVoid ? 0xb388ff : lerpHex(0xffe7a8, 0xffaa68, smoothstep((s - 205) / 65) * (s < 275 ? 1 : 0));
  const shaftAlpha = isMoonPrimary
    ? 0.055 * nightGlowFactor
    : lerpNum(0.085, 0.052, clamp((activeEl - 0.25) / 0.65, 0, 1)) * (1 - nightGlowFactor * 0.45);
  const shaftAngle = Math.atan2(lightDirY, lightDirX);

  const fogHex = isMoonPrimary
    ? (biome.lava ? 0x2b1210 : biome.glacial ? 0x0e2238 : biome.isVoid ? 0x1a0b2e : 0x0f1a33)
    : (biome.lava ? 0x451b10 : biome.glacial ? 0x7cb8d8 : biome.isVoid ? 0x2c1248 : 0x8ea69a);
  const fogAlpha = lerpNum(
    biome.lava || biome.isVoid ? 0.085 : biome.glacial ? 0.065 : 0.042,
    biome.isVoid ? 0.13 : 0.105,
    nightGlowFactor
  );

  // Subtle color grading tint (warm sunrise/day, golden dusk, cool moonlit night)
  let gradeHex = daySunHex;
  let gradeAlpha = 0.032;
  if (s >= 235 && s < 272) {
    const dp = Math.sin(clamp((s - 235) / 37, 0, 1) * Math.PI);
    gradeHex = duskSunHex;
    gradeAlpha = 0.032 + dp * 0.058;
  } else if (nightGlowFactor > 0.5) {
    gradeHex = biome.isVoid ? 0x6b21a8 : biome.glacial ? 0x1d4ed8 : 0x1e3a8a;
    gradeAlpha = 0.042 * nightGlowFactor;
  } else if (s < 90) {
    const mp = 1 - s / 90;
    gradeHex = mornSunHex;
    gradeAlpha = 0.036 + mp * 0.032;
  }

  // Red Moon Event Override: crimson moon, blood-tinted fog & deep dramatic contrast
  if (redMoon) {
    sunColorHex = 0xff3b4e;
    hemiSkyHex = 0x5c1122;
    hemiGroundHex = 0x1b0408;
    rimColorHex = 0xff1f44;
    sunIntensity = 1.28;
    hemiIntensity = 0.72;
    rimIntensity = 1.68;
    exposure = 1.12;
    nightGlowFactor = Math.max(nightGlowFactor, 0.92);
    isMoonPrimary = true;
    const rmShadowAlpha = Math.max(shadowAlpha, 0.68);
    return {
      lightDirX,
      lightDirY,
      lightDirZ,
      shadowAngle,
      shadowLength: Math.max(shadowLength, 1.35),
      shadowAlpha: rmShadowAlpha,
      sunColorHex,
      hemiSkyHex,
      hemiGroundHex,
      rimColorHex,
      sunIntensity,
      hemiIntensity,
      rimIntensity,
      exposure,
      nightGlowFactor,
      shaftColor: 'rgba(255, 42, 68, 0.095)',
      shaftAlpha: 0.095,
      shaftAngle,
      fogColor: 'rgba(135, 16, 30, 0.185)',
      fogAlpha: 0.185,
      gradeTint: 'rgba(155, 12, 28, 0.14)',
      gradeAlpha: 0.14,
      isMoonPrimary: true,
      elevation: activeEl
    };
  }

  return {
    lightDirX,
    lightDirY,
    lightDirZ,
    shadowAngle,
    shadowLength,
    shadowAlpha,
    sunColorHex,
    hemiSkyHex,
    hemiGroundHex,
    rimColorHex,
    sunIntensity,
    hemiIntensity,
    rimIntensity,
    exposure,
    nightGlowFactor,
    shaftColor: hexToRgba(shaftHex, shaftAlpha),
    shaftAlpha,
    shaftAngle,
    fogColor: hexToRgba(fogHex, fogAlpha),
    fogAlpha,
    gradeTint: hexToRgba(gradeHex, gradeAlpha),
    gradeAlpha,
    isMoonPrimary,
    elevation: activeEl
  };
}
