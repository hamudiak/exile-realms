import assert from 'node:assert/strict';
import { PropGrid, ResolutionControl } from '../src/game/performance.ts';
const grid = new PropGrid();
let props = Array.from({length:10000}, (_,i)=>({x:i*7919%4096,y:i*241%4095}));
let candidates = 0;
for(let i=0;i<1000;i++) {
  const x = i*97%4096, y = i*149%4096, r = i%2 ? 40 : 256;
  if(i===250) props.push({x,y});
  if(i===500) props = props.slice(50);
  const inside = p => Math.abs(p.x-x)<=r && Math.abs(p.y-y)<=r;
  const nearby = grid.query(props,x-r,y-r,x+r,y+r);
  candidates += nearby.length;
  assert.deepEqual(nearby.filter(inside),props.filter(inside));
}
console.log(candidates/1000,'average candidates');
const control = new ResolutionControl();
for(let i=0;i<300;i++) control.sample(1/30);
assert.equal(control.scale,0.55);
for(let i=0;i<4200;i++) control.sample(1/60);
assert.equal(control.scale,1);
assert.equal(control.sample(10),false);
