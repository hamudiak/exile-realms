import * as THREE from 'three';
import type { SolarLunarState } from './lighting';
import type { PbrTextureLibrary } from './threePbrLib';

// Immutable dimensions for a pooled model. Only the sun angle and world transform
// change during play. The parent includes the model's tilt, scale and depth.
export interface ShadowShape {
  parent: THREE.Object3D;
  contact: THREE.Matrix4;
  length: number;
  width: number;
  enemyAlpha?: number;
}

export function worldShadow(parent: THREE.Object3D, rx: number, ry: number, height = 1): ShadowShape {
  return {
    parent,
    contact: new THREE.Matrix4().makeScale(rx * 1.9, 1, ry * 1.7).setPosition(0, 0.28, 0),
    length: Math.max(10, rx * 2.15) * (0.58 + height * 0.42),
    width: Math.max(8, rx * 2.05) * (0.85 + Math.min(0.45, height * 0.14))
  };
}

export function enemyShadow(parent: THREE.Object3D, family: string): ShadowShape {
  const scale = family === 'ultra' ? 1.48 : family === 'boss' ? 1.32 : 1.05;
  const height = family === 'ultra' ? 1.45 : family === 'boss' ? 1.3 : 1;
  return {
    parent,
    contact: new THREE.Matrix4().makeScale(18 * scale, 1, 12 * scale).setPosition(0, 0.24, 0),
    length: 17.5 * scale * height,
    width: 12.2 * scale,
    enemyAlpha: height > 1 ? 0.86 : 0.74
  };
}

const PAGE_SIZE = 128;

// Allocate another page only when needed. Unused pages stay hidden for reuse.
class ShadowLayer {
  private pages: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private material: THREE.MeshBasicMaterial;
  private count = 0;

  private scene: THREE.Scene;
  private cast: boolean;

  constructor(scene: THREE.Scene, texture: THREE.Texture, cast: boolean) {
    this.scene = scene;
    this.cast = cast;
    this.material = new THREE.MeshBasicMaterial({
      map: texture, vertexColors: true, transparent: true, depthWrite: false
    });
  }

  private createPage() {
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    if (this.cast) plane.translate(0.36, 0, 0);
    // A 4-component instanced color carries each shadow's distance fade.
    const rgba = new THREE.InstancedBufferAttribute(new Float32Array(PAGE_SIZE * 4).fill(1), 4);
    plane.setAttribute('color', rgba.setUsage(THREE.DynamicDrawUsage));
    const mesh = new THREE.InstancedMesh(plane, this.material, PAGE_SIZE);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; // The renderer already selected the visible objects.
    mesh.renderOrder = this.cast ? -9 : -7;
    this.scene.add(mesh);
    this.pages.push(mesh);
    return mesh;
  }

  begin(texture: THREE.Texture) {
    this.material.map = texture;
    this.count = 0;
  }

  push(matrix: THREE.Matrix4, opacity: number) {
    const page = this.pages[Math.floor(this.count / PAGE_SIZE)] ?? this.createPage();
    const i = this.count++ % PAGE_SIZE;
    page.setMatrixAt(i, matrix);
    page.geometry.getAttribute('color').setW(i, opacity);
  }

  finish() {
    let remaining = this.count;
    for (const page of this.pages) {
      page.count = Math.min(PAGE_SIZE, remaining);
      page.visible = page.count > 0;
      if (!page.visible) continue;
      remaining -= page.count;
      this.upload(page.instanceMatrix, page.count);
      this.upload(page.geometry.getAttribute('color') as THREE.InstancedBufferAttribute, page.count);
    }
  }

  private upload(buffer: THREE.InstancedBufferAttribute, count: number) {
    buffer.clearUpdateRanges();
    buffer.addUpdateRange(0, count * buffer.itemSize);
    buffer.needsUpdate = true;
  }

  destroy() {
    for (const page of this.pages) {
      page.removeFromParent();
      page.dispose();
      page.geometry.dispose();
    }
    this.pages.length = 0;
    this.material.dispose();
  }
}

type ShadowTextures = Pick<PbrTextureLibrary, 'contactAoTex' | 'castShadowTex' | 'redMoonCastShadowTex'>;

export class SceneShadows {
  private textures: ShadowTextures;
  private contact: ShadowLayer;
  private cast: ShadowLayer;
  private center = new THREE.Vector2();
  private matrix = new THREE.Matrix4();
  private local = new THREE.Matrix4();
  private rotation = new THREE.Matrix4();
  private scale = new THREE.Vector3();
  private distance = 0;
  private length = 0;
  private alpha = 0;
  private ao = 0;
  private worldAlpha = 0;

  constructor(scene: THREE.Scene, textures: ShadowTextures) {
    this.textures = textures;
    this.contact = new ShadowLayer(scene, textures.contactAoTex, false);
    this.cast = new ShadowLayer(scene, textures.castShadowTex, true);
  }

  begin(w: number, h: number, solar: SolarLunarState, distance: number, ao: number, redMoon: boolean) {
    this.contact.begin(this.textures.contactAoTex);
    this.cast.begin(redMoon ? this.textures.redMoonCastShadowTex : this.textures.castShadowTex);
    this.center.set(w / 2, -h / 2);
    this.rotation.makeRotationY(-solar.shadowAngle);
    this.length = solar.shadowLength;
    this.distance = distance;
    this.alpha = solar.shadowAlpha * (redMoon ? 1.25 : 1);
    this.ao = ao;
    this.worldAlpha = Math.min(0.96, (redMoon ? 0.92 : 0.72) * ao);
  }

  add(shape?: ShadowShape, allowCast = true, opacity = 1) {
    if (!shape || opacity <= 0) return;
    const { parent, enemyAlpha } = shape;
    parent.updateWorldMatrix(true, false);
    const world = parent.matrixWorld;
    const ao = enemyAlpha === undefined ? this.worldAlpha : Math.min(0.92, enemyAlpha * this.ao);
    if (ao > 0) this.contact.push(this.matrix.multiplyMatrices(world, shape.contact), ao * opacity);

    if (!allowCast || this.distance <= 0 || this.alpha <= 0) return;
    const d = Math.hypot(world.elements[12] - this.center.x, world.elements[13] - this.center.y);
    const fade = Math.min(1, (1.15 - d / this.distance) / 0.4);
    if (fade <= 0.04) return;
    this.local.copy(this.rotation).scale(this.scale.set(shape.length * this.length, 1, shape.width));
    this.local.setPosition(0, enemyAlpha === undefined ? 0.2 : 0.16, 0);
    const alpha = Math.min(enemyAlpha === undefined ? 0.94 : 0.95, this.alpha * fade);
    this.cast.push(this.matrix.multiplyMatrices(world, this.local), alpha * opacity);
  }

  finish() {
    this.contact.finish();
    this.cast.finish();
  }

  destroy() {
    this.contact.destroy();
    this.cast.destroy();
  }
}
