import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SceneShadows, enemyShadow, worldShadow } from '../src/game/threeShadows.ts';

const scene = new THREE.Scene();
const textures = { contactAoTex: new THREE.Texture(), castShadowTex: new THREE.Texture(), redMoonCastShadowTex: new THREE.Texture() };
const shadows = new SceneShadows(scene, textures);
const sun = { shadowAngle: 0.9, shadowLength: 1.4, shadowAlpha: 0.6 };
const root = new THREE.Group();
const tilt = new THREE.Group();
root.add(tilt);
root.position.set(200, -150, 30);
root.scale.setScalar(1.2);
tilt.rotation.x = 0.5;
const boss = enemyShadow(tilt, 'boss');
const prop = worldShadow(tilt, 6, 4);
const active = () => scene.children.filter(child => child.visible);
const layer = tex => active().find(m => m.material.map === tex);
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-5, a + ' != ' + b);

// Enough objects to require more than one page. No shadows should be dropped.
shadows.begin(400, 300, sun, 100, 1, false);
for (let i = 0; i < 291; ++i) shadows.add(prop);
shadows.finish();
for (const tex of [textures.contactAoTex, textures.castShadowTex]) {
  const pages = active().filter(m => m.material.map === tex);
  assert.equal(pages.reduce((n,m) => n + m.count, 0), 291);
  assert.ok(pages.every(m => m.count <= m.instanceMatrix.count));
}

// Check reuse, transformed coordinates, red moon tint and partial distance fade.
root.position.x += 95;
shadows.begin(400, 300, sun, 100, 1, true);
shadows.add(boss);
shadows.finish();
assert.equal(active().length, 2);
const cast = layer(textures.redMoonCastShadowTex);
const contact = layer(textures.contactAoTex);
assert.equal(cast.count, 1);
assert.equal(contact.count, 1);
near(cast.geometry.getAttribute('color').getW(0), sun.shadowAlpha * 1.25 * 0.5);
near(contact.geometry.getAttribute('color').getW(0), 0.86);
const matrix = new THREE.Matrix4();
contact.getMatrixAt(0, matrix);
const expected = tilt.matrixWorld.clone().multiply(boss.contact);
matrix.elements.forEach((v,i) => near(v, expected.elements[i]));

shadows.begin(400, 300, sun, 0, 1, false);
shadows.add(prop);
shadows.finish();
assert.deepEqual(active(), [contact]);
shadows.begin(400, 300, sun, 100, 1, false);
shadows.finish();
assert.equal(active().length, 0);
shadows.destroy();
assert.equal(scene.children.length, 0);
console.log('Shadow batching, reuse, transforms, fade, disabled casts and cleanup passed.');
