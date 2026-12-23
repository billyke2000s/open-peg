import fs from 'node:fs';import {createRequire} from 'node:module'
// node tools/nights/compare_engine.mjs OUT_DIR   Tests engine/physics.js itself, the file the browser game loads,
// against the native recordings written by record_shots.py.
createRequire(import.meta.url)('../../engine/physics.js')
const P=globalThis.NightsPhysics,dir=process.argv[2],N=JSON.parse(fs.readFileSync(dir+'/native.json')),L=JSON.parse(fs.readFileSync(dir+'/levels.json'))
// the flights use the data the game really loads, if setup.py has built it
const built=new URL('../../Nights/boards.js',import.meta.url);let D=Object.fromEntries(Object.entries(L).map(([k,v])=>[k,v.objects])),from='level_format.py output'
if(fs.existsSync(built)){const w={};new Function('window',fs.readFileSync(built,'utf8'))(w);D={...w.boards,_base:w.nightsBase};from='Nights/boards.js'}
const SKIP=['fever','freeballcover','bumperhole','flipper'],s={ticks:0,ok:0,contact:0,okc:0,worst:0,convex:0,bricks:0}
let whole=0,flights=0
for(const [name,n] of Object.entries(N)){
 {const w=new P.World(L[name].objects,L._base.objects);for(const [i,,cx,closed] of n.edges){s.bricks++;const b=w.bodies[i];if(b.convex!==!!cx||b.solid!==(!!closed&&(b.data.normaldir??1)===1))s.convex++}}
 for(const shot of n.shots){
  const w=new P.World(D[name],D._base)
  for(const b of w.bodies)b.on=(b.on||!!b.peg)&&!SKIP.includes(b.id)
  const a=shot.deg*Math.PI/180,f=Math.fround,b={x:f(325+42*Math.cos(a)),y:f(30+42*Math.sin(a)),vx:f(4*Math.cos(a)),vy:f(4*Math.sin(a)),radius:6,bouncy:shot.bouncy||0},free={...b};let off=false
  for(let t=0;t<shot.path.length;t++){
   w.move();if(t)[b.x,b.y,b.vx,b.vy]=shot.path[t-1]
   let hit=false;P.tick(b,w.solid,()=>{hit=true});P.tick(free,w.solid)
   const q=shot.path[t],e=Math.max(Math.hypot(b.x-q[0],b.y-q[1]),Math.hypot(b.vx-q[2],b.vy-q[3]))
   s.ticks++;s.contact+=hit;if(e<.01){s.ok++;s.okc+=hit}else s.worst=Math.max(s.worst,e)
   if(Math.hypot(free.x-q[0],free.y-q[1])>1)off=true
  }
  flights++;whole+=!off
 }
}
console.log('flights use',from)
console.log('outline flags wrong',s.convex,'of',s.bricks)
console.log('single ticks within 0.01:',s.ok,'of',s.ticks,'| with a contact',s.okc,'of',s.contact,'| worst',s.worst.toFixed(3))
console.log('whole flights within 1 unit:',whole,'of',flights)
if(s.ok/s.ticks<.999)process.exit(1)
