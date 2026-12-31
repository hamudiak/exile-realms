import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { WorldProp, Critter, WorldMap } from './types';

const animals = new Set(['cow', 'cat', 'dog', 'rat', 'rabbit', 'chicken', 'raven']);
const trees = new Set(['oak', 'conifer', 'frost_pine', 'charred_pine', 'dead_tree']);

// One draw per visible species. Per-instance data drives the gait in the vertex shader.
export class Wildlands {
  private batches = new Map<string, THREE.InstancedMesh>();
  private pose = new THREE.Object3D();
  private shade = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 12),
    new THREE.MeshBasicMaterial({ color: 0x151222, opacity: 0.31, transparent: true, depthWrite: false }),
    300,
  );
  private ground = new THREE.MeshLambertMaterial({ vertexColors: true });
  private wildlife = new THREE.MeshLambertMaterial({ vertexColors: true });
  private gone = false;
  private tint = new THREE.Color();

  constructor(
    private scene: THREE.Scene,
    contact: THREE.Texture,
  ) {
    (this.shade.material as THREE.MeshBasicMaterial).map = contact;
    (this.shade.material as THREE.MeshBasicMaterial).opacity = 0.67;
    this.shade.frustumCulled = false;
    this.shade.count = 0;
    scene.add(this.shade);
    this.wildlife.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'attribute vec3 gait;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float foot=1.-smoothstep(.06,.4,position.y/gait.z);
        float swing=gait.x*sign(position.x*position.z);
        transformed.z+=foot*swing*gait.z*.15;
        transformed.y+=foot*abs(swing)*gait.z*.06;
        float reach=smoothstep(.22,.5,position.z/gait.z);
        transformed.y-=reach*gait.y*gait.z*.45;
        transformed.z+=reach*gait.y*gait.z*.1;
      `,
        );
    };
    new GLTFLoader().load(
      import.meta.env.BASE_URL + 'models/forge/wildlands.glb',
      ({ scene }) => {
        scene.traverse((m) => {
          if (!(m instanceof THREE.Mesh)) return;
          m.material.dispose();
          const geo = m.geometry;
          if (this.gone) {
            geo.dispose();
            return;
          }
          const animal = animals.has(m.name);
          geo.computeBoundingBox();
          if (animal) geo.setAttribute('gait', new THREE.InstancedBufferAttribute(new Float32Array(16 * 3), 3));
          const batch = new THREE.InstancedMesh(geo, animal ? this.wildlife : this.ground, animal ? 16 : 260);
          batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          batch.frustumCulled = false;
          batch.count = 0;
          batch.name = 'Wildlands ' + m.name;
          this.batches.set(m.name, batch);
          this.scene.add(batch);
        });
      },
      undefined,
      () => console.warn('Using fallback wilderness meshes'),
    );
  }

  begin() {
    this.shade.count = 0;
    for (const batch of this.batches.values()) batch.count = 0;
  }
  private contact(x: number, y: number, z: number, size: number) {
    if (this.shade.count >= 300) return;
    this.pose.position.set(x, y, z - 6);
    this.pose.rotation.set(0, 0, 0);
    this.pose.scale.set(size, size * 0.37, 1);
    this.pose.updateMatrix();
    this.shade.setMatrixAt(this.shade.count++, this.pose.matrix);
  }
  cliffs(world: WorldMap, cx: number, cy: number, w: number, h: number) {
    const batch = this.batches.get('escarpment');
    if (!batch) return 0;
    const ts = world.tileSize;
    const maxX = Math.min(world.width, Math.ceil((cx + w) / ts) + 1);
    const maxY = Math.min(world.height, Math.ceil((cy + h) / ts) + 1);
    for (let y = Math.max(0, Math.floor(cy / ts) - 1); y < maxY; y++) {
      for (let x = Math.max(0, Math.floor(cx / ts) - 1); x < maxX; x++) {
        if (world.tiles[y * world.width + x] !== 'cliff') continue;
        if (batch.count >= 260) return batch.count;
        const px = (x + 0.5) * ts - cx,
          py = (y + 0.68) * ts - cy;
        const v = Math.sin(11 * x + 37 * y);
        this.pose.position.set(px, -py, -154);
        this.pose.rotation.set(0.83, v * 0.18, 0);
        this.pose.scale.set(1.02, 1 + v * 0.28, 1.1);
        this.pose.updateMatrix();
        batch.setMatrixAt(batch.count, this.pose.matrix);
        batch.setColorAt(batch.count++, this.tint.setScalar(0.78 + v * 0.18));
      }
    }
    return batch.count;
  }
  prop(p: WorldProp, x: number, y: number, z: number, time: number) {
    const batch = this.batches.get(p.type);
    if (!batch || batch.count >= 260) return false;
    const tree = trees.has(p.type);
    const scale = 0.87 + 0.22 * Math.abs(Math.sin(p.id * 7.76));
    this.pose.position.set(x, y, z);
    this.pose.scale.setScalar(scale);
    this.pose.rotation.set(0.54, p.id * 2.4, tree && time ? 0.022 * Math.sin(time * 1.44 + p.id) : 0, 'XZY');
    this.pose.updateMatrix();
    batch.setMatrixAt(batch.count, this.pose.matrix);
    batch.setColorAt(batch.count++, this.tint.setScalar(0.8 + 0.29 * Math.abs(Math.sin(p.id))));
    this.contact(x, y, z, (tree ? 17 : p.type === 'flowers' ? 3 : 6) * scale);
    return true;
  }
  animal(c: Critter, x: number, y: number, z: number, yaw: number) {
    const batch = this.batches.get(c.kind);
    if (!batch || batch.count >= 16) return false;
    const h = batch.geometry.boundingBox!.max.y;
    const move = Math.hypot(c.vx, c.vy) > 1.2 || c.state === 'walk' || c.state === 'hop';
    const stride = move ? Math.sin(c.anim * 1.85) : 0;
    const graze = c.state === 'graze' || c.state === 'peck' ? 0.91 + 0.09 * Math.sin(c.anim * 3) : 0;
    const gait = batch.geometry.getAttribute('gait');
    gait.setXYZ(batch.count, stride, graze, h);
    const size = c.hideKind === 'under_rock' ? 0.58 : 1;
    this.pose.position.set(x, y + c.hopZ + Math.abs(stride) * 0.55 + (c.hideKind === 'over_tree' ? 16.5 : 0), z);
    this.pose.rotation.set(0.5, yaw, 0.06 * stride, 'XYZ');
    this.pose.scale.set(size, size * (1 + 0.03 * Math.sin(c.breathPhase)), size);
    this.pose.updateMatrix();
    batch.setMatrixAt(batch.count, this.pose.matrix);
    batch.setColorAt(batch.count++, this.tint.setScalar((c.hitFlash ?? 0) > 0 ? 3 : 1));
    this.contact(x, y, z, h * 0.61 * size);
    return true;
  }
  finish() {
    this.shade.visible = this.shade.count > 0;
    this.shade.instanceMatrix.needsUpdate = true;
    for (const batch of this.batches.values()) {
      batch.visible = batch.count > 0;
      if (!batch.visible) continue;
      batch.instanceMatrix.needsUpdate = true;
      batch.instanceColor!.needsUpdate = true;
      const gait = batch.geometry.getAttribute('gait');
      if (gait) gait.needsUpdate = true;
    }
  }
  destroy() {
    this.gone = true;
    this.ground.dispose();
    this.wildlife.dispose();
    (this.shade.material as THREE.Material).dispose();
    for (const batch of [this.shade, ...this.batches.values()]) {
      batch.removeFromParent();
      batch.geometry.dispose();
      batch.dispose();
    }
    this.batches.clear();
  }
}
