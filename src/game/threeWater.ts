import * as THREE from 'three';
import { SolarLunarState } from './lighting';
import { WorldMap } from './types';

export type WaterQuality = 'off' | 'low' | 'medium' | 'high';

const MAX_WATER_TILES = 1400;

const WATER_VERT = /* glsl */ `
attribute vec4 aShore;
attribute vec2 aWorldTile;
varying vec2 vUv;
varying vec2 vWorldPos;
varying vec4 vShore;

void main() {
  vUv = uv;
  vShore = aShore;
  vWorldPos = aWorldTile + uv;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const WATER_FRAG = /* glsl */ `
precision mediump float;

uniform float uTime;
uniform float uNight;
uniform float uRedMoon;
uniform float uQuality;     // 1.0 = low, 2.0 = med, 3.0 = high
uniform float uStyle;       // 0 = river, 1 = lava, 2 = ice, 3 = void/blood
uniform vec3 uShallowCol;
uniform vec3 uDeepCol;
uniform vec3 uFoamCol;
uniform vec3 uSkyCol;
uniform vec2 uRippleTile;   // Player/dragon tile coords
uniform float uRippleAmt;   // 0..1 when skimming over or near water

varying vec2 vUv;
varying vec2 vWorldPos;
varying vec4 vShore;        // x=left, y=right, z=top, w=bottom

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  // Smooth distance to nearest adjacent land shoreline (0 = at bank, 1 = deep center)
  float dL = vShore.x > 0.5 ? vUv.x : 1.0;
  float dR = vShore.y > 0.5 ? (1.0 - vUv.x) : 1.0;
  float dT = vShore.z > 0.5 ? (1.0 - vUv.y) : 1.0;
  float dB = vShore.w > 0.5 ? vUv.y : 1.0;
  float shoreDist = min(min(dL, dR), min(dT, dB));

  // Directional river flow downstream (+y world) with organic dual-octave ripples
  float flowSpd = uStyle > 0.5 && uStyle < 1.5 ? 0.22 : 0.58;
  vec2 flow1 = vWorldPos * vec2(1.35, 1.15) + vec2(sin(uTime * 0.4 + vWorldPos.y * 0.6) * 0.12, -uTime * flowSpd);
  float n1 = noise(flow1);
  float n2 = uQuality >= 2.0 ? noise(vWorldPos * vec2(2.6, 2.2) + vec2(uTime * 0.24, -uTime * flowSpd * 1.45)) : n1;
  float ripple = n1 * 0.58 + n2 * 0.42;

  // Distorted shoreline mask so river edges look organically curved instead of blocky tiles
  float shoreWarp = (n1 - 0.5) * 0.16;
  float depth = smoothstep(0.04, 0.58, shoreDist + shoreWarp);

  // Base shallow-to-deep absorption color
  vec3 col = mix(uShallowCol, uDeepCol, depth);

  // Underwater caustics & specular shimmer (medium + high quality)
  if (uQuality >= 2.0) {
    float caust = pow(max(0.0, 1.0 - abs(n1 - n2) * 3.8), 3.0);
    if (uStyle > 0.5 && uStyle < 1.5) {
      // Lava: bright incandescent magma fissures between cooled basalt plates
      float vein = smoothstep(0.54, 0.86, ripple);
      col = mix(col * 0.65, uFoamCol * 1.25, vein);
      col += vec3(1.0, 0.65, 0.18) * caust * 0.45;
    } else {
      float causticVis = (1.0 - depth * 0.55) * (1.0 - uNight * 0.45);
      col += uFoamCol * caust * 0.26 * causticVis;
    }
  }

  // Fresnel grazing sky / moon / Red Moon specular highlight
  if (uQuality >= 2.0) {
    float waveSlope = abs(n1 - n2);
    float fresnel = smoothstep(0.18, 0.62, ripple) * (0.20 + waveSlope * 0.55);
    vec3 reflCol = mix(uSkyCol, vec3(0.95, 0.22, 0.28), uRedMoon * 0.72);
    float reflAmt = uStyle > 0.5 && uStyle < 1.5 ? 0.12 : (uQuality >= 3.0 ? 0.34 : 0.22);
    col = mix(col, reflCol, clamp(fresnel * reflAmt, 0.0, 0.55));
    // Crisp sun/moon sparkle glints on wave crests
    if (uQuality >= 3.0 && !(uStyle > 0.5 && uStyle < 1.5)) {
      float glint = smoothstep(0.76, 0.92, ripple);
      col += reflCol * glint * (0.45 - uNight * 0.12);
    }
  }

  // Animated organic shoreline foam surf (or molten shore glow for lava)
  float foamBand = smoothstep(0.32, 0.03, shoreDist + sin(uTime * 2.4 + vWorldPos.x * 2.1 + vWorldPos.y * 1.7) * 0.06 + shoreWarp * 0.7);
  float foamNoise = smoothstep(0.28, 0.74, ripple + 0.22);
  float foam = foamBand * foamNoise;
  col = mix(col, uFoamCol, clamp(foam * (uStyle > 0.5 && uStyle < 1.5 ? 0.75 : 0.68), 0.0, 0.85));

  // Interactive contact ripples from player / skimming dragons!
  if (uRippleAmt > 0.02) {
    float distR = length(vWorldPos - uRippleTile);
    if (distR < 3.4) {
      float ring = sin(distR * 8.5 - uTime * 7.2) * 0.5 + 0.5;
      float fade = (1.0 - distR / 3.4) * uRippleAmt;
      col += uFoamCol * pow(ring, 3.0) * fade * 0.55;
    }
  }

  // Soft alpha feather at shoreline edge so water blends seamlessly into bank terrain
  float edgeAlpha = smoothstep(0.0, 0.14, shoreDist + shoreWarp * 0.5);
  float alpha = mix(0.62, 0.92, edgeAlpha);
  gl_FragColor = vec4(col, alpha);
}
`;

export class WaterRenderer {
  private mesh: THREE.InstancedMesh;
  private mat: THREE.ShaderMaterial;
  private shoreAttr: THREE.InstancedBufferAttribute;
  private tileAttr: THREE.InstancedBufferAttribute;
  private dummy = new THREE.Object3D();
  private shallowCol = new THREE.Color();
  private deepCol = new THREE.Color();
  private foamCol = new THREE.Color();
  private skyCol = new THREE.Color();

  constructor(private scene: THREE.Scene) {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.shoreAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_WATER_TILES * 4), 4);
    this.tileAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_WATER_TILES * 2), 2);
    this.shoreAttr.setUsage(THREE.DynamicDrawUsage);
    this.tileAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aShore', this.shoreAttr);
    geo.setAttribute('aWorldTile', this.tileAttr);

    this.mat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uNight: { value: 0 },
        uRedMoon: { value: 0 },
        uQuality: { value: 3 },
        uStyle: { value: 0 },
        uShallowCol: { value: new THREE.Color(0x2d7b9c) },
        uDeepCol: { value: new THREE.Color(0x133854) },
        uFoamCol: { value: new THREE.Color(0xd8f3ff) },
        uSkyCol: { value: new THREE.Color(0x9bd4ff) },
        uRippleTile: { value: new THREE.Vector2(-999, -999) },
        uRippleAmt: { value: 0 }
      }
    });

    this.mesh = new THREE.InstancedMesh(geo, this.mat, MAX_WATER_TILES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.name = 'AnimatedWaterBatch';
    this.mesh.renderOrder = -10;
    this.scene.add(this.mesh);
  }

  update(
    world: WorldMap | undefined,
    camX: number,
    camY: number,
    logicalW: number,
    logicalH: number,
    time: number,
    solar: SolarLunarState,
    riverStyle: string | undefined,
    playerX: number,
    playerY: number,
    quality: WaterQuality,
    terrainAnimations: boolean
  ): number {
    if (!world || quality === 'off') {
      this.mesh.count = 0;
      this.mesh.visible = false;
      return 0;
    }

    const ts = world.tileSize;
    const minX = Math.max(0, Math.floor(camX / ts) - 1);
    const minY = Math.max(0, Math.floor(camY / ts) - 1);
    const maxX = Math.min(world.width, Math.ceil((camX + logicalW) / ts) + 1);
    const maxY = Math.min(world.height, Math.ceil((camY + logicalH) / ts) + 1);
    const w = world.width;
    const h = world.height;
    const tiles = world.tiles;

    let count = 0;
    const shoreArr = this.shoreAttr.array as Float32Array;
    const tileArr = this.tileAttr.array as Float32Array;

    for (let ty = minY; ty < maxY; ty++) {
      const row = ty * w;
      for (let tx = minX; tx < maxX; tx++) {
        if (tiles[row + tx] !== 'water') continue;
        if (count >= MAX_WATER_TILES) break;

        const isLand = (nx: number, ny: number) => {
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) return 0;
          const t = tiles[ny * w + nx];
          return t !== 'water' && t !== 'bridge' ? 1 : 0;
        };

        const px = (tx + 0.5) * ts - camX;
        const py = (ty + 0.5) * ts - camY;
        this.dummy.position.set(px, -py, -188);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(ts + 0.5, ts + 0.5, 1);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(count, this.dummy.matrix);

        const s4 = count * 4;
        shoreArr[s4] = isLand(tx - 1, ty);
        shoreArr[s4 + 1] = isLand(tx + 1, ty);
        shoreArr[s4 + 2] = isLand(tx, ty - 1);
        shoreArr[s4 + 3] = isLand(tx, ty + 1);

        const t2 = count * 2;
        tileArr[t2] = tx;
        tileArr[t2 + 1] = ty;
        count++;
      }
      if (count >= MAX_WATER_TILES) break;
    }

    this.mesh.count = count;
    this.mesh.visible = count > 0;
    if (count === 0) return 0;

    this.mesh.instanceMatrix.needsUpdate = true;
    this.shoreAttr.needsUpdate = true;
    this.tileAttr.needsUpdate = true;

    // Configure biome-accurate water palette + solar/lunar/Red Moon reflections
    const st = (riverStyle || 'river').toLowerCase();
    let styleCode = 0;
    if (st.includes('lava') || st.includes('magma') || st.includes('fire') || st.includes('ember')) {
      styleCode = 1;
      this.shallowCol.setHex(0x8c2308);
      this.deepCol.setHex(0x2e0b05);
      this.foamCol.setHex(0xffa73b);
      this.skyCol.setHex(0xff6b2b);
    } else if (st.includes('ice') || st.includes('frost') || st.includes('glacier') || st.includes('snow')) {
      styleCode = 2;
      this.shallowCol.setHex(0x4ea8c8);
      this.deepCol.setHex(0x164263);
      this.foamCol.setHex(0xe8f9ff);
      this.skyCol.setHex(0xcbeeff);
    } else if (st.includes('void') || st.includes('abyss') || st.includes('astral')) {
      styleCode = 3;
      this.shallowCol.setHex(0x4c1d95);
      this.deepCol.setHex(0x140826);
      this.foamCol.setHex(0xd8b4fe);
      this.skyCol.setHex(0xa855f7);
    } else if (st.includes('blood') || st.includes('crimson')) {
      styleCode = 3;
      this.shallowCol.setHex(0x7f1d1d);
      this.deepCol.setHex(0x29070b);
      this.foamCol.setHex(0xfca5a5);
      this.skyCol.setHex(0xef4444);
    } else if (st.includes('toxic') || st.includes('mire') || st.includes('swamp') || st.includes('poison')) {
      styleCode = 3;
      this.shallowCol.setHex(0x2f6b3c);
      this.deepCol.setHex(0x112a19);
      this.foamCol.setHex(0x86efac);
      this.skyCol.setHex(0x4ade80);
    } else {
      styleCode = 0;
      this.shallowCol.setHex(0x2e7d9b);
      this.deepCol.setHex(0x113652);
      this.foamCol.setHex(0xdcf4ff);
      this.skyCol.setHex(solar.nightGlowFactor > 0.45 ? 0x8fb5e8 : 0xffe2a8);
    }

    // Darken water slightly at night while preserving specular moon/Red Moon glints
    const nightDim = styleCode === 1 ? 1.0 : 1.0 - solar.nightGlowFactor * 0.36;
    const isRedMoon = solar.sunColorHex === 0xdc2626 || solar.rimColorHex === 0xf43f5e || solar.hemiSkyHex === 0x5c1122;
    this.mat.uniforms.uTime.value = terrainAnimations ? time : 0;
    this.mat.uniforms.uNight.value = solar.nightGlowFactor;
    this.mat.uniforms.uRedMoon.value = isRedMoon ? 1.0 : 0.0;
    this.mat.uniforms.uQuality.value = quality === 'high' ? 3 : quality === 'medium' ? 2 : 1;
    this.mat.uniforms.uStyle.value = styleCode;
    this.mat.uniforms.uShallowCol.value.copy(this.shallowCol).multiplyScalar(nightDim);
    this.mat.uniforms.uDeepCol.value.copy(this.deepCol).multiplyScalar(nightDim);
    this.mat.uniforms.uFoamCol.value.copy(this.foamCol);
    this.mat.uniforms.uSkyCol.value.copy(this.skyCol);

    // Interactive contact ripples if player/dragon is over or within 2 tiles of water
    const ptx = playerX / ts;
    const pty = playerY / ts;
    const pxInt = Math.floor(ptx);
    const pyInt = Math.floor(pty);
    let nearWater = false;
    for (let dy = -1; dy <= 1 && !nearWater; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = pxInt + dx, ny = pyInt + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && tiles[ny * w + nx] === 'water') {
          nearWater = true;
          break;
        }
      }
    }
    this.mat.uniforms.uRippleTile.value.set(ptx, pty);
    this.mat.uniforms.uRippleAmt.value = nearWater ? 1.0 : 0.0;

    return count;
  }

  destroy() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
