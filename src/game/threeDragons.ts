import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRAGONS, DRAGON_ORDER } from './dragons';
import * as THREE from 'three';
import { DragonId } from './types';

export interface DragonRenderEntry {
  id: string;
  dragonId: DragonId;
  x: number;
  y: number;
  angle: number;
  level: number;
  moving: boolean;
  tailWhip: number;
  breathing: boolean;
  breathAngle: number;
  cloakColor: string;
  opacity?: number;
  hitFlash?: boolean;
  scaleX?: number;
  scaleY?: number;
}

export interface DragonStrikeEntry {
  x: number;
  y: number;
  progress: number; // 0..1
  dragonId: DragonId;
}

const modelUrl = (id: string) => import.meta.env.BASE_URL + 'models/forge/' + id + '.glb';
const jaw = new THREE.Vector3();
const end = new THREE.Vector3();
const axis = new THREE.Vector3();
const point = new THREE.Object3D();
const color = new THREE.Color();
const clamp = THREE.MathUtils.clamp;

// One transparent ribbon per stream. Core, turbulent edge and spiral bands share the same pass.
function breathMaterial(id: DragonId) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: new THREE.Color(DRAGONS[id].glowColor) },
      clock: { value: 0 },
      mode: { value: id === 'inferno_dragon' ? 1 : id === 'nemesis_dragon' ? 2 : 0 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v; uniform vec3 tint; uniform float clock,mode;
      void main(){
        float x=v.x, phase=x*31.-clock*17.;
        float y=v.y*2.-1.+sin(phase)*.047+sin(x*57.-clock*22.)*.032;
        float w=mix(.12,mode==1.?.34:.88,x);
        float d=abs(y)/w;
        float stream=1.-smoothstep(.05,1.,d);
        float swirl=sin(phase+y*(mode==2.?23.:11.));
        float spark=pow(max(0.,swirl),8.)*(1.-smoothstep(.55,1.2,d));
        float fade=1.-smoothstep(.76,1.,x);
        gl_FragColor=vec4(mix(tint,vec3(1.),stream*stream),fade*(stream*.95+spark*.64));
      }`,
  });
}

class Flight {
  root = new THREE.Group();
  private tilt = new THREE.Group();
  private body: THREE.Group;
  private parts: Record<string, THREE.Mesh> = {};
  private surface = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.24,
    roughness: 0.58,
    side: THREE.DoubleSide,
  });
  private cloth = this.surface.clone();
  private trail: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private shade = new THREE.Mesh(
    new THREE.CircleGeometry(1, 24),
    new THREE.MeshBasicMaterial({
      color: 0x110e1b,
      transparent: true,
      depthWrite: false,
      opacity: 0.32,
    }),
  );
  used = false;
  private phase = 0;
  private yaw = NaN;
  private bank = 0;
  private speed = 0;
  private flex = 0;
  private velocity = 0;

  constructor(
    readonly id: DragonId,
    source: THREE.Group,
  ) {
    this.body = source.clone();
    this.tilt.rotation.x = 0.68;
    this.tilt.add(this.body);
    this.trail = new THREE.Mesh(new THREE.PlaneGeometry(), breathMaterial(id));
    this.trail.material.forceSinglePass = true;
    this.trail.renderOrder = 12;
    this.root.add(this.tilt, this.shade, this.trail);
    this.body.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      // glTFLoader sanitizes Blender's duplicate-name suffix (.001).
      const key = o.name.replace(/\.?00[12]$/, '');
      this.parts[key] = o;
      o.material = key === 'Pennant' ? this.cloth : this.surface;
    });
    this.root.visible = false;
  }

  animate(d: DragonRenderEntry, dt: number, preview = false) {
    this.root.visible = this.used = true;
    dt = clamp(dt, 0, 0.05);
    const target = Math.PI / 2 - d.angle;
    if (!Number.isFinite(this.yaw)) this.yaw = target;
    const turn = Math.atan2(Math.sin(target - this.yaw), Math.cos(target - this.yaw));
    this.yaw += turn * (1 - Math.exp(-dt * 13));
    this.bank += (clamp(-turn * 0.34, -0.48, 0.48) - this.bank) * (1 - Math.exp(-dt * 7));
    this.speed += (Number(d.moving) - this.speed) * (1 - Math.exp(-dt * 5));
    this.phase += dt * (4.8 + this.speed * 3.6);
    const t = this.phase,
      beat = Math.sin(t),
      whip = d.tailWhip > 0 ? 1 : 0;
    // Damped wingtip inertia. Substep the spring during a long frame.
    const n = Math.max(1, Math.ceil(dt * 90));
    for (let i = 0; i < n; i++) {
      this.velocity += (((beat - this.flex) * 152 - 12 * this.velocity) * dt) / n;
      this.flex += (this.velocity * dt) / n;
    }
    const size = 1 + 0.022 * clamp(d.level - 1, 0, 9);
    this.tilt.scale.set(size * (d.scaleX ?? 1), size * (d.scaleY ?? 1), size);
    this.tilt.position.y = 18 - 2.8 * Math.cos(t - 0.3) + (d.breathing ? 1 : 0);
    this.body.rotation.set(
      0.13 * this.speed - 0.07 * beat - (d.breathing ? 0.16 : 0),
      this.yaw,
      this.bank + 0.1 * whip * Math.cos(3 * t),
      'YXZ',
    );
    const p = this.parts;
    for (const side of [-1, 1]) {
      const wing = side < 0 ? p.Port : p.Starboard;
      const fan = side < 0 ? p.PortFan : p.StarboardFan;
      wing.rotation.set(0.08 * Math.cos(t), side * 0.12 * this.speed, side * (0.08 + 0.44 * beat));
      fan.rotation.z = side * (-0.21 + 0.48 * this.flex);
      fan.rotation.y = side * (0.12 + 0.12 * Math.cos(t));
    }
    for (let i = 0; i < 6; i++) {
      const part = p['Whip' + i];
      part.rotation.y = Math.sin(t * 0.76 - i * 0.69) * (0.14 + whip * 0.32) - this.bank * (0.5 - i * 0.07);
      part.rotation.x = 0.07 * Math.sin(t - i * 0.55) + 0.025;
    }
    p.Pennant.rotation.x = 0.23 * Math.cos(t - 0.4) + 0.22 * this.speed;
    p.Pennant.rotation.y = -this.bank;
    p.Crown.rotation.set(
      0.08 * Math.cos(t) + Number(d.breathing) * 0.21,
      clamp(turn * 0.6, -0.52, 0.52),
      -this.bank * 0.66,
    );
    p.Mandible.rotation.x = d.breathing ? 0.54 : 0.05 + 0.045 * beat;
    this.cloth.color.set(d.cloakColor);
    this.surface.emissive.setHex(d.hitFlash ? 0xff865b : 0x000000);
    for (const m of [this.surface, this.cloth]) {
      m.opacity = d.opacity ?? 1;
      m.transparent = m.opacity < 0.995;
      m.depthWrite = !m.transparent;
      m.forceSinglePass = true;
    }
    this.shade.position.set(2, -2, -52);
    this.shade.scale.set((24 - beat * 2) * size, 8 * size, 1);
    this.shade.material.opacity = 0.29 * (d.opacity ?? 1);
    this.trail.visible = d.breathing;
    if (d.breathing) {
      this.root.updateMatrixWorld(true);
      jaw.set(0, 0.8, 5.8);
      p.Mandible.localToWorld(jaw);
      this.root.worldToLocal(jaw);
      const reach = preview ? 68 : DRAGONS[d.dragonId].skill1.radius;
      end.set(Math.cos(d.breathAngle) * reach, -Math.sin(d.breathAngle) * reach, 0);
      axis.subVectors(end, jaw);
      this.trail.position.lerpVectors(jaw, end, 0.5);
      this.trail.position.z += 4;
      this.trail.rotation.z = Math.atan2(axis.y, axis.x);
      this.trail.scale.set(Math.hypot(axis.x, axis.y), preview ? 18 : 52, 1);
      this.trail.material.uniforms.clock.value += dt;
    }
  }

  destroy() {
    this.root.removeFromParent();
    this.shade.geometry.dispose();
    this.shade.material.dispose();
    this.trail.geometry.dispose();
    this.trail.material.dispose();
    this.surface.dispose();
    this.cloth.dispose();
  }
}

// Load before mounting. The first local rider in each family has a reserved model.
export class ThreeDragonManager {
  private models = new Map<DragonId, THREE.Group>();
  private pool = new Map<string, Flight>();
  private retired = false;
  private warmupQueued = false;
  private rings = new THREE.InstancedMesh(
    new THREE.RingGeometry(0.91, 1, 40),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.87 }),
    64,
  );
  private bolts = new THREE.InstancedMesh(new THREE.OctahedronGeometry(), new THREE.MeshBasicMaterial(), 64);

  constructor(private scene: THREE.Scene) {
    this.rings.count = this.bolts.count = 0;
    this.rings.frustumCulled = this.bolts.frustumCulled = false;
    scene.add(this.rings, this.bolts);
    const loader = new GLTFLoader();
    for (const id of DRAGON_ORDER) {
      loader.load(
        modelUrl(id),
        ({ scene: source }) => {
          source.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              o.material.dispose();
              if (this.retired) o.geometry.dispose();
            }
          });
          if (this.retired) return;
          this.models.set(id, source);
          this.acquire('local_player', id);
        },
        undefined,
        () => console.warn('Using sprite for', id),
      );
    }
  }
  // All three models share the same shader variants. Compile one hidden rig
  // (including its breath ribbon) and the strike effects using the world lights.
  prepareShaders(renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
    if (this.warmupQueued || !this.models.size) return;
    const rig = this.pool.values().next().value;
    if (!rig) return;
    this.warmupQueued = true;
    const prepare = async () => {
      if (this.retired || renderer.getContext().isContextLost()) return;
      // Instanced color must exist when compiling the strike materials.
      if (!this.rings.instanceColor) this.rings.setColorAt(0, color);
      if (!this.bolts.instanceColor) this.bolts.setColorAt(0, color);
      for (const model of [rig.root, this.rings, this.bolts]) {
        if (this.retired || renderer.getContext().isContextLost()) return;
        await renderer.compileAsync(model, camera, this.scene);
      }
    };
    const run = () => void prepare().catch(() => {
      // Normal rendering will compile any program that was not prepared.
    });
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 1500 });
    else window.setTimeout(run, 100);
  }

  ready(id: DragonId) {
    return this.models.has(id);
  }
  private acquire(owner: string, id: DragonId) {
    const key = owner + '|' + id;
    let rig = this.pool.get(key);
    if (!rig) {
      rig = new Flight(id, this.models.get(id)!);
      this.scene.add(rig.root);
      this.pool.set(key, rig);
    }
    return rig;
  }
  update(
    dragons: DragonRenderEntry[],
    strikes: DragonStrikeEntry[],
    cx: number,
    cy: number,
    w: number,
    h: number,
    time: number,
    dt: number,
    preview = false,
  ) {
    for (const rig of this.pool.values()) rig.used = false;
    let count = 0;
    for (const d of dragons) {
      const x = d.x - cx,
        y = d.y - cy;
      if (!this.ready(d.dragonId) || x < -220 || y < -220 || x > w + 220 || y > h + 220) continue;
      const rig = this.acquire(d.id, d.dragonId);
      rig.root.position.set(x, -y, preview ? 0 : 280);
      rig.animate(d, dt, preview);
      count++;
    }
    for (const [key, rig] of this.pool) {
      if (rig.used) continue;
      rig.root.visible = false;
      if (this.pool.size > 12 && !key.startsWith('local_player|')) {
        rig.destroy();
        this.pool.delete(key);
      }
    }
    let i = 0;
    for (const s of strikes) {
      const x = s.x - cx,
        y = s.y - cy,
        p = clamp(s.progress, 0, 1);
      if (i >= 64 || x < -50 || x > w + 50 || y < -60 || y > h + 190) continue;
      const r = 9 + 15 * p;
      color.set(DRAGONS[s.dragonId].glowColor);
      point.position.set(x, -y, 300);
      point.scale.set(r, r * 0.62, 1);
      point.rotation.set(0, 0, 0);
      point.updateMatrix();
      this.rings.setMatrixAt(i, point.matrix);
      this.rings.setColorAt(i, color);
      point.position.y += 175 * (1 - p * p);
      point.scale.set(4, 13, 4);
      point.rotation.y = time * 8;
      point.updateMatrix();
      this.bolts.setMatrixAt(i, point.matrix);
      this.bolts.setColorAt(i, color);
      i++;
    }
    for (const batch of [this.rings, this.bolts]) {
      batch.count = i;
      batch.visible = i > 0;
      if (i) {
        batch.instanceMatrix.needsUpdate = true;
        batch.instanceColor!.needsUpdate = true;
      }
    }
    return count + i;
  }
  destroy() {
    this.retired = true;
    for (const rig of this.pool.values()) rig.destroy();
    this.pool.clear();
    for (const source of this.models.values())
      source.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
    this.models.clear();
    for (const batch of [this.rings, this.bolts]) {
      batch.removeFromParent();
      batch.dispose();
      batch.geometry.dispose();
      (batch.material as THREE.Material).dispose();
    }
  }
}

export class ThreeDragonShopPreview {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 2, 0.1, 600);
  private renderer?: THREE.WebGLRenderer;
  private mounts?: ThreeDragonManager;
  private times = new Map<DragonId, number>();
  constructor() {
    try {
      this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      this.renderer.setSize(480, 240, false);
      const key = new THREE.DirectionalLight(0xffe0b1, 2.6);
      key.position.set(80, 100, 75);
      this.scene.add(key, new THREE.HemisphereLight(0xfffaff, 0x707fbe, 1.45));
      this.mounts = new ThreeDragonManager(this.scene);
    } catch {
      this.renderer = undefined;
    }
  }
  isActive() {
    return !!this.renderer;
  }
  renderToCanvas(canvas: HTMLCanvasElement, id: DragonId, t: number, breath: boolean, whip: number) {
    if (!this.renderer || !this.mounts?.ready(id)) return false;
    const dt = Math.min(0.05, t - (this.times.get(id) ?? t - 0.03));
    this.times.set(id, t);
    const angle = 0.42 + 0.56 * Math.sin(t * 0.67);
    this.mounts.update(
      [
        {
          id: 'local_player',
          dragonId: id,
          x: 0,
          y: 0,
          angle,
          level: 1,
          moving: true,
          tailWhip: whip,
          breathing: breath,
          breathAngle: angle,
          cloakColor: DRAGONS[id].glowColor,
        },
      ],
      [],
      0,
      0,
      100,
      100,
      t,
      dt,
      true,
    );
    this.camera.position.set(0, -16, 122);
    this.camera.lookAt(breath ? 13 : 0, 16, 0);
    this.renderer.render(this.scene, this.camera);
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(this.renderer.domElement, 0, 0, canvas.width, canvas.height);
    return true;
  }
  destroy() {
    this.mounts?.destroy();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
  }
}
