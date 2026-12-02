import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { frameCamera } from '../src/flight-camera.js';
import { Run, makeCourse, multiplier } from '../src/game.js';
import { dailySeed, captureEcho, readEcho, saveEcho, EchoRace, ECHO_KEY } from '../src/echo.js';
const day='2026-12-02';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k), setItem:(k,v)=>m.set(k,v)}};
function fly(seed) {
  const r=new Run(0,seed);
  for(const e of r.course){r.advance(e.ms-250);

    while(r.lane!==e.lane)r.step(Math.sign(e.lane-r.lane));
    r.advance(e.ms);
  }r.advance(60000);return r;
}
test('all variants: parked in any lane never delivers or earns a point',()=>{
 for(let seed=0;seed<8;seed++)for(const lane of [-1,0,1]){const r=new Run(0,seed);r.step(lane);r.advance(60000);assert.deepEqual([r.score,r.gates],[0,0]);}
});
test('paired gates are readable, reachable and on integer deadlines',()=>{
 const routes=new Set();for(let seed=0;seed<8;seed++){
 const c=makeCourse(seed);routes.add(c.map(e=>e.lane).join(','));assert.equal(c.length%2,0);
 assert.equal(c[0].lane,0);assert.equal(c[1].lane,1);assert.ok(c.length>=42);
 for(let i=0;i<c.length;i++){const e=c[i];assert.equal(e.type,i%2?'out':'in');assert.equal(e.pair,Math.floor(i/2));assert.equal(Number.isInteger(e.ms),true);assert.ok(!e.blocked.includes(e.lane));if(i){assert.ok(e.ms-c[i-1].ms>=650);assert.ok(Math.abs(e.lane-c[i-1].lane)<=1)}if(i%2)assert.notEqual(e.lane,c[i-1].lane)}
 }assert.equal(routes.size,8);
});
test('one clean transfer earns a bonus; jitter adds no points; boundary repeats are ignored',()=>{
 const run=(jitter)=>{const r=new Run(0,0);const [en,ex]=r.course;r.advance(en.ms);assert.equal(r.score,0);r.step(1);if(jitter){r.step(-1);r.step(1)}else r.step(1);r.advance(ex.ms);return r};
 const a=run(false),b=run(true);assert.equal(a.gates,1);assert.equal(b.gates,1);assert.equal(a.clean,1);assert.equal(b.clean,0);assert.ok(a.score>b.score);
});
test('missing the intake cannot pay at the paired exit; a late input cannot change a resolved gate',()=>{
 const r=new Run(0,1);r.step(1);r.advance(r.course[0].ms);r.advance(r.course[1].ms);assert.equal(r.score,0);assert.equal(r.gates,0);r.step(-1);assert.equal(r.score,0);
});
test('a clean flight completes every pair; score fits the local board; splits sum to total',()=>{
 for(let seed=0;seed<8;seed++){const r=fly(seed);assert.equal(r.gates,r.course.length/2);assert.equal(r.gates,r.clean);assert.ok(r.score>2500&&r.score<60000);assert.equal(r.score,r.sectors.reduce((a,b)=>a+b,0));assert.equal(multiplier(r.streak),5)}
});
test('echo is anonymous and replays every instant identically even if frames are dropped',()=>{
 const seed=dailySeed(day),r=fly(seed),rec=captureEcho(r,day);assert.deepEqual(Object.keys(rec).sort(),['day','moves','seed','v']);const a=new EchoRace(rec), b=new EchoRace(rec);
 const probe=new Run(0,seed);let i=0;for(const ms of [500,3000,7444,19000,40210,59500,60000]){
 while(i<r.moves.length&&r.moves[i][0]<=ms){const [time,dir]=r.moves[i++];probe.advance(time);probe.step(dir)}probe.advance(ms);a.advance(ms);assert.deepEqual([a.run.lane,a.run.score],[probe.lane,probe.score]);}
 b.advance(60000);assert.deepEqual([b.run.score,b.run.clean,b.run.lane],[r.score,r.clean,r.lane]);
});
test('only a completed delivery run becomes a rival, same local day and scoring version',()=>{
 const s=storage(),seed=dailySeed(day),r=fly(seed);assert.equal(captureEcho(new Run(0,seed),day),null);const afk=new Run(0,seed);afk.advance(60000);assert.equal(captureEcho(afk,day),null);
 const rec=captureEcho(r,day);assert.equal(saveEcho(s,rec),true);assert.deepEqual(readEcho(s,day),rec);assert.equal(readEcho(s,'2026-12-03'),null);assert.equal(saveEcho(null,rec),false);
 for(const bad of [{...rec,v:0},{...rec,seed:seed+1},{...rec,moves:[[800,1],[300,-1]]},{...rec,moves:[[3,7]]},{...rec,moves:[[60000,1]]}]){s.setItem(ECHO_KEY,JSON.stringify(bad));assert.equal(readEcho(s,day),null)}
 s.setItem(ECHO_KEY,'{');assert.equal(readEcho(s,day),null);
});
test('actual GLB stays inside the frame on phones, tablets and desktop in all three lanes',()=>{
 const buf=readFileSync(new URL('../public/models/kestrel.glb',import.meta.url));const jl=buf.readUInt32LE(12), data=JSON.parse(buf.toString('utf8',20,20+jl)),start=28+jl;
 const vertices=[];for(const prim of data.meshes[0].primitives){const a=data.accessors[prim.attributes.POSITION],v=data.bufferViews[a.bufferView];assert.equal(a.componentType,5126);for(let i=0;i<a.count;i++){const off=start+(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??12);vertices.push(new Vector3(...[0,4,8].map(k=>buf.readFloatLE(off+k))));}}
 const cam=new PerspectiveCamera(),probe=new Vector3();for(const [w,h] of [[320,720],[360,800],[390,844],[768,1024],[950,800],[1024,768],[1440,900],[1920,1080]]){
 for(const active of [false,true])for(const lane of active?[-1,0,1]:[0]){const x=lane*3.25;frameCamera(cam,w,h,active,x,x*(w<=h?.46:.28));
 let max=0;for(const v of vertices){probe.copy(v).multiplyScalar(active?.56:.83);probe.x+=x;probe.y+=active?.68:.90;probe.z-=1.15;probe.project(cam);max=Math.max(max,Math.abs(probe.x),Math.abs(probe.y));}assert.ok(max<1,`aircraft outside ${w}×${h}; lane=${lane}, run=${active}: ${max}`);
 }}
});
test('same-timestamp inputs resolve after the gate and replay stays bounded',()=>{
 const seed=dailySeed(day), r=new Run(0,seed);r.advance(r.course[0].ms);r.step(1);r.advance(r.course[1].ms);assert.equal(r.score,240);r.step(-1);r.step(1);r.step(-1);r.advance(60000);
 const rec=captureEcho(r,day);const rep=new EchoRace(rec);rep.advance(60000);assert.deepEqual([r.score,r.gates,r.blockers,r.lane],[rep.run.score,rep.run.gates,rep.run.blockers,rep.run.lane]);
 const over=new Run(0,seed);for(let i=0;i<4100;i++)over.step(i%2?-1:1);over.advance(1800);over.step(1);over.advance(60000);assert.equal(over.moves.length,4096);assert.equal(captureEcho(over,day),null);
});
