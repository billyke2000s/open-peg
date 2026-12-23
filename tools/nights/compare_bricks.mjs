// node tools/nights/compare_bricks.mjs BRICKS.json [errors to show]   (written by record_bricks.py)
// Bends the texture onto the same outlines with engine/bricks.js, and draws the same bricks with their shadow, glow and light.
import fs from 'node:fs';import {createRequire} from 'node:module'
const need=createRequire(import.meta.url);for(const f of ['effects','pieces','physics','bricks'])need('../../engine/'+f+'.js')
const {Pen}=globalThis.NightsEffects,B=globalThis.NightsBricks,N=JSON.parse(fs.readFileSync(process.argv[2])),bad=[],T={},calls=[]
const SIZES={BRICK:[32,160],BRICKGLOW:[62,54]};let far=0,odd=0
const close=(a,b,by=2e-4)=>typeof b==='number'&&typeof a==='number'?a===b||!(Number.isInteger(a)&&Number.isInteger(b))&&Math.abs(a-b)<=by&&(far=Math.max(far,Math.abs(a-b)),true):Array.isArray(b)?Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>close(v,b[i],by)):a===b
const dev=new Proxy({brick:(b,row,m)=>({name:'PIC'+row,mesh:m}),quarter:(im,x,y)=>({...im,name:im.name+'~'+x+y})},{get:(o,k)=>o[k]||((im,...a)=>calls.push([k,im.name||im,...a]))})
const test=(k,ok,...about)=>{const t=T[k]??={n:0,ok:0};t.n++;if(ok)t.ok++;else bad.push([k,...about])}
let drawn=0
for(const c of N){
 const v=c.at,o=c.shape,b={...o,texflip:!!o.texflip,moves:!!v.moves,angle:v.angle}
 const mine=NightsPhysics.brick({...o,subdiv:o.subdiv??2,type:o.type??0});test('outline',mine.length===c.pts.length&&mine.every((p,i)=>close(p,c.pts[i],2e-3)),JSON.stringify(o),JSON.stringify(mine),JSON.stringify(c.pts))
 b.pts=c.pts   // the same dots from here on
 for(const [row,want] of Object.entries(c.pics)){
  const m=B.mesh(b,+row,32,20),strip=m.strip.slice(2).map((p,i)=>[m.strip[i],m.strip[i+1],p])
  test('strip',close(strip,want.strip),JSON.stringify([o,row]),JSON.stringify(strip),JSON.stringify(want.strip))
  test('size and place',m.w===want.w&&m.h===want.h&&(!want.middle||close(m.middle,want.middle))&&want.set[0]===m.w&&want.set[1]===m.h&&want.skin===(+row===8?'BRICKGLOW':'BRICK_'+row),JSON.stringify([m.w,m.h,m.middle]),JSON.stringify(want))
 }
 const p={colour:v.colour,hit:!!v.hit,flash:v.flash,step:v.step,glow:Math.fround(v.glow)},x=Math.fround(v.x),y=Math.fround(v.y),g=new Pen(dev,im=>SIZES[im],!!v.solid)
 for(const [what,want,go] of [['under',c.under,()=>{if(v.cast){B.shadow(g,b,p,x,y);B.glow(g,b,p,x,y,!!v.shines)}}],['brick',c.top,()=>B.brick(g,b,p,x,y)]]){
  calls.length=0;g.reset();go();drawn+=want.length;const i=want.findIndex((q,i)=>!close(calls[i],q));test(what,i<0&&calls.length===want.length,JSON.stringify(v),JSON.stringify(calls[i<0?want.length:i]),JSON.stringify(want[i<0?calls.length:i]),calls.length+' '+want.length)
 }
}
for(const b of bad.slice(0,+process.argv[3]||6))console.log(b.map(x=>String(x).slice(0,700)).join('\n   '))
for(const [k,t] of Object.entries(T))console.log(`${k}: ${t.ok} of ${t.n}`)
console.log(`${N.length} bricks, ${drawn} drawing calls, largest difference ${far}`);if(bad.length)process.exitCode=1
