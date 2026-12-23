// node tools/nights/compare_pieces.mjs PIECES.json [errors to show]   (written by record_pieces.py)
// Draws the same balls and round pegs with engine/pieces.js, and runs their ticks with the same random numbers.
import fs from 'node:fs';import {createRequire} from 'node:module'
const need=createRequire(import.meta.url);for(const f of ['effects','pieces'])need('../../engine/'+f+'.js')
const {Pen}=globalThis.NightsEffects,P=globalThis.NightsPieces,N=JSON.parse(fs.readFileSync(process.argv[2])),bad=[],T={}
const SIZES={BALLPEG:[20,160],LIGHTNING_BALLSPARK:[385,54],LIGHTNING_SPARK:[80,30],SUPERSWIRL:[32,32],BIGBALL:[100,100],BIGBALLSHADOW:[100,100],PEGSHADOW:[22,22],FIREBALL:[24,24],BALLSHADOW:[14,14],HAT:[27,22],MAGICHAT:[83,79],BALL:[14,14],PEGGLOW:[48,48]}
const calls=[],dev=new Proxy({},{get:(o,k)=>(im,...a)=>calls.push([k,im,...a])})
let odd=0,far=0
const close=(a,b)=>typeof b==='number'&&typeof a==='number'?a===b||!Number.isInteger(b)&&Math.abs(a-b)<=1e-5*Math.max(1,Math.abs(b))&&(far=Math.max(far,Math.abs(a-b)),true)||Number.isInteger(a)&&Number.isInteger(b)&&Math.abs(a-b)===1&&++odd>0:Array.isArray(b)?Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>close(v,b[i])):a===b
const sparks=q=>q&&Object.assign(new P.Sparks(Math.fround(q[0])),{list:q[1].map(([a,n])=>[Math.fround(a),n])}),read=s=>s?[s.size,s.list]:null
for(const [kind,solid,time,q,want,after] of N.draws){
 const g=new Pen(dev,im=>SIZES[im],!!solid),o={...q,sparks:sparks(q.sparks)};calls.length=0;for(const k of ['x','y','dx','dy','vx','glow'])if(o[k]!==undefined)o[k]=Math.fround(o[k])
 if(kind==='ball'){if(o.hat)o.hat=o.hat.map(Math.fround);P.ball(g,o,o.dx,o.dy,time)}
 else{P.pegShadow(g,o.x,o.y,o.moves);P.pegGlow(g,o,o.x,o.y,o.moves);calls.push(['--']);P.peg(g.reset(),o,o.x,o.y,o.moves)}
 const t=T[kind]??={cases:0,same:0,calls:0};t.cases++;t.calls+=want.filter(c=>c[0]!=='--').length
 const i=calls.findIndex((c,i)=>!close(c,want[i]??0))
 if(i<0&&calls.length===want.length&&(!after||close(read(o.sparks),after)))t.same++;else bad.push([kind+' solid '+solid+' time '+time,JSON.stringify(q),JSON.stringify(calls[i<0?want.length:i]),JSON.stringify(want[i<0?calls.length:i]),calls.length+' '+want.length])
}
let ticks=0,same=0,all=0
runs:for(const [n,[first,log]] of N.ticks.entries()){
 const p=P.freshPeg({...first,touches:0}),b={};all+=log.length
 for(const [k,[does,r1,r2,want,off,s1,s2]] of log.entries()){
  for(const d of does){const [what,v]=[].concat(d);if(what==='hit')p.lit=1;else if(what==='touches')p.touches=v;else if(what==='blink')P.blink(p,v);else if(what==='ring')P.ring(p,v);else if(what==='want')p.want=Math.fround(v);else b.bolt=!!v}
  const roll=l=>{let i=0;const f=()=>l[i++]??1/0;f.used=()=>i===l.length;return f},x=roll(r1),y=roll(r2),gone=P.pegTick(p,x);P.ballTick(b,y);ticks++
  if(close([p.lit,p.touches,p.flash,p.step,p.glow],want)&&gone===!!off&&x.used()&&y.used()&&close(read(p.sparks),s1)&&close(read(b.sparks),s2))same++
  else{bad.push(['run '+n+' tick '+k,JSON.stringify(does),JSON.stringify([p.lit,p.touches,p.flash,p.step,p.glow,gone,read(p.sparks),read(b.sparks)]),JSON.stringify([...want,off,s1,s2])]);continue runs}
 }
}
for(const b of bad.slice(0,+process.argv[3]||6))console.log(b.join('\n   '))
for(const [k,t] of Object.entries(T))console.log(`${k}: ${t.same} of ${t.cases}, ${t.calls} drawing calls`)
console.log(`ticks ${same} of ${all}, whole numbers one apart ${odd}, largest difference ${far}`)
if(bad.length)process.exitCode=1
