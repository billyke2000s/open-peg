// Compares the browser engine with shots recorded by the real game (main.pak/trailer/*.dat).
//   python replay_format.py OUT.json && node tools/nights/compare_replays.mjs OUT.json
// Two tests: every tick started from the recorded place and speed, and the whole flight from the first tick only.
import fs from 'node:fs'
import '../../engine/physics.js'
const P=globalThis.NightsPhysics,data=JSON.parse(fs.readFileSync(process.argv[2])),detail=process.argv.includes('-v')
const LIMIT=.001,LAG=1,STUCK=+(process.env.STUCK??50),off=(b,q)=>Math.max(Math.hypot(b.x-q[0],b.y-q[1]),Math.hypot(b.vx-q[2],b.vy-q[3]))
let radius=P.BALL_RADIUS
const ball=q=>({x:q[0],y:q[1],vx:q[2],vy:q[3],radius})
const sum=[0,0,0,0];let worst=0
for(const [name,replay] of Object.entries(data))for(const shot of replay.shots)for(const {path} of shot.flight.balls){
 const build=()=>{const w=new P.World(shot.objects.filter(o=>o&&o.kind!=='ball').map(o=>o.kind==='line'?{...o,x1:o.points[0][0],y1:o.points[0][1],x2:o.points[1][0],y2:o.points[1][1]}:o),[])
  for(const x of w.bodies)x.ticks=x.data.unk4c||0      // the board clock, saved with every object
  return w}
 const saved=shot.objects.find(o=>o?.kind==='ball'),fire=!!saved?.fireball;radius=saved?.radius??P.BALL_RADIUS
 // the left button works the flippers, as in Board.flip of engine/game.js
 const buttons=w=>t=>{for(const e of shot.flight.events)if(e.tick===t-LAG&&!e.second)for(const b of w.id('flipper'))if(b.on){
  const T=b.mover.time,u=b.ticks%T,up=!e.first
  if(up){if(u>T/2)b.ticks=T-u;if(b.ticks%T<T/2)b.playTo(.5)}else if(u>0)b.playTo(1)}}
 // with the flippers in play the bucket's travel eases to 130; when the last orange goes, Fever swaps the bucket for bumpers
 const parts=w=>{
  const flippers=w.id('flipper').some(b=>b.on),bucket=['freeball','bumperhole','freeballcover'].flatMap(n=>w.id(n)),oranges=new Set(w.pegs.filter(p=>p.on&&!p.data.peg.hit&&p.peg.colour===2))
  let fever=!oranges.size
  return {ease(){for(const {mover:m} of bucket)if(m?.type===2&&flippers&&m.radius!==130)m.radius+=Math.sign(130-m.radius)},
   hit(s){if(oranges.delete(s)&&!oranges.size&&!fever){fever=true;for(const b of bucket)b.on=false;for(const b of w.id('fever')){b.on=true;b.playTo(.5)}}}}}
 // a ball stuck for 50 ticks: the pegs hit so far vanish one by one (Board.stuckCheck and unstick in engine/game.js)
 // The wait is 50 in the code and in the engine. In trailer2 it is 100 (STUCK=100), and nothing found so far explains why.
 const freeing=()=>{
  const queue=[],trail=[],fading=[];let still=0,crept=false,wait=0
  const pop=()=>{fading.push([queue.shift(),4]);still=0;wait=queue.length?Math.max(1,Math.min(5,8-Math.floor(queue.length/10))):0}
  return {hit(s){if(s.peg&&!queue.includes(s)&&!s.data.peg.hit)queue.push(s)},
   before(x,y){if(++still%10)return
    const n=Math.max(1,Math.min(6,still/10|0)),was=crept;trail[n-1]=[x,y];crept=false
    for(let i=0;i<n-1;i++){const d=(trail[i][0]-x)**2+(trail[i][1]-y)**2;if(d>=4){still=0;return}if(d>=.04&&!was&&!crept){still-=5;crept=true}}},
   after(){for(const x of fading)if(--x[1]===0)x[0].on=false   // a popped peg stays solid for 4 more ticks
    if(wait){if(--wait===0)pop()}else if(still>=STUCK&&queue.length)pop()}}}
 let w=build(),press=buttons(w),part=parts(w),free=freeing(),ok=0,contacts=0,good=0;const bad=[]
 for(let t=1;t<path.length;t++){
  press(t);part.ease();w.move();const b={...ball(path[t-1]),fire},hits=[];free.before(b.x,b.y);P.tick(b,w.solid,s=>{hits.push(s)});hits.forEach(part.hit);hits.forEach(free.hit);free.after()
  const e=off(b,path[t]);worst=Math.max(worst,e);ok+=e<LIMIT;if(hits.length){contacts++;good+=e<LIMIT}
  if(e>=LIMIT)bad.push([t,+e.toFixed(4),hits.map(s=>s.kind+(s.mover?' mover '+s.mover.type:'')+(s.id?' #'+s.id:'')).join('+')||'no contact',path[t-1].slice(0,2).map(Math.round).join()])
 }
 w=build();press=buttons(w);part=parts(w);free=freeing();const b={...ball(path[0]),fire};let t=1
 for(;t<path.length;t++){press(t);part.ease();w.move();const hits=[];free.before(b.x,b.y);P.tick(b,w.solid,s=>hits.push(s));hits.forEach(part.hit);hits.forEach(free.hit);free.after();if(Math.hypot(b.x-path[t][0],b.y-path[t][1])>1)break}
 console.log(name,'ticks',ok,'/',path.length-1,'contacts',good,'/',contacts,'whole flight',t===path.length?'matches to the end':'matches for '+(t-1)+' ticks')
 sum[0]+=ok;sum[1]+=path.length-1;sum[2]+=good;sum[3]+=contacts
 if(detail)for(const x of bad)console.log('   ',...x)
}
console.log('all ticks',sum[0],'/',sum[1],'contacts',sum[2],'/',sum[3],'| within',LIMIT,'| worst miss',worst.toFixed(4))
