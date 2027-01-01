import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file = path=>readFileSync(new URL('../'+path,import.meta.url));
function model(name) {
  const data=file('public/models/forge/'+name+'.glb');
  assert.equal(data.toString('ascii',0,4),'glTF');
  assert.equal(data.readUInt32LE(4),2);
  assert.equal(data.readUInt32LE(8),data.length);
  const doc=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
  const primitives=doc.meshes.flatMap(m=>m.primitives);
  const triangles=primitives.reduce((n,p)=>n+doc.accessors[p.indices].count/3,0);
  for(const p of primitives)assert.ok(Number.isInteger(p.attributes.COLOR_0));
  console.log(name,primitives.length,'primitives',triangles,'triangles',data.length,'bytes');
  return {doc,triangles,names:new Set(doc.nodes.map(n=>n.name.replace(/\.\d+$/,'')))};
}
for(const id of ['abyssal_drake','inferno_dragon','nemesis_dragon']){
  const {doc,triangles,names}=model(id);
  assert.ok(triangles<6600 && doc.meshes.length<=14);
  for(const part of ['Crown','Mandible','Pennant','Port','Starboard','PortFan','StarboardFan','Whip0','Whip1','Whip2','Whip3','Whip4','Whip5'])assert.ok(names.has(part),part);
}
for(const id of ['player_damage_dealer','player_support','barrow_skeleton']){
  const {doc,triangles}=model(id);
  assert.ok(triangles<3000);
  for(const state of ['idle','run','walk','attack_1','attack_2','cast','hit','death']){
    assert.ok(doc.animations.find(a=>a.name===state)?.channels.length>0,state);
  }
}
for(const id of ['void_boss','elite_boss']){
  const {doc,triangles}=model(id);
  assert.ok(triangles<5500);
  for(const state of ['idle','run','walk','attack_1','attack_2','cast','hit','death']){
    assert.ok(doc.animations.find(a=>a.name===state)?.channels.length>0,state);
  }
}
const {names}=model('wildlands');
for(const name of ['oak','conifer','dead_tree','frost_pine','charred_pine','rock','bush','crystal_spire','fallen_log','stump','flowers','cattail','gravestone','escarpment','cow','cat','dog','rat','rabbit','chicken','raven'])assert.ok(names.has(name),name);
const ids=Array.from(file('src/game/skills.ts').toString().matchAll(/^    id: '([a-z_]+)'/gm),m=>m[1]);
const slots=Array.from(file('src/game/skillArt.ts').toString().split('];')[0].matchAll(/'([a-z_]+)'/g),m=>m[1]);
assert.equal(slots.length,81);
assert.deepEqual(new Set(slots),new Set(ids));
for(const path of ['skills','earth'])assert.equal(file('public/'+path+'.webp').toString('ascii',8,12),'WEBP');
console.log('All model and atlas checks passed.');
