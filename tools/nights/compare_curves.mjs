// node tools/nights/compare_curves.mjs CURVES.json   (written by record_curves.py)
// Reads the same curve texts with engine/curves.js and asks for the same values at the same times and after the same steps.
import fs from 'node:fs';import {createRequire} from 'node:module'
createRequire(import.meta.url)('../../engine/curves.js')
const N=JSON.parse(fs.readFileSync(process.argv[2])),T={},bad=[];let far=0
const test=(k,a,b,about)=>{const t=T[k]??={n:0,ok:0};t.n++;const d=Math.abs(a-b);if(a===b)t.ok++;else{if(d<1e-6)t.near=(t.near||0)+1;else bad.push([k,a,b,about]);far=Math.max(far,d)}}
for(const c of N){
 const q=new NightsCurve(c.text);test('kept inside its range',+!q.free,+!c.free,c.text);[q.min,q.max,q.rate,q.end].forEach((v,i)=>test('range, step and end',v,c.head[i],c.text))
 for(const [i,v] of c.at)test('value at a time',q.at(q.end*(i-100)/1100),v,c.text+' '+i)
 q.time=0;for(const [t,v,share,r,over,just,done,jump] of c.run){
  const mine=jump===undefined?q.step():q.to(jump),n=c.text+' '+t
  test('time after a step',q.time,t,n);test('value after a step',q.value,v,n);test('share of the way',q.share,share,n)
  if(r!==null){test('says it has passed the end',+mine,r,n);test('at the end',+(q.share>=1),done,n)}
  test('has passed the end',+q.over,over,n);if(just!==null)test('has passed the end, asked again',+q.over,just,n)
 }
}
for(const b of bad.slice(0,+process.argv[3]||8))console.log(b.join(' | '))
for(const [k,t] of Object.entries(T))console.log(`${k}: ${t.ok} of ${t.n}`+(t.near?`, ${t.near} more within 0.000001`:''))
console.log(`${N.length} curve texts, largest difference ${far}`);if(bad.length)process.exitCode=1
