import fs from 'node:fs';import {createRequire} from 'node:module'
// node tools/nights/compare_slow.mjs OUT_DIR   (slow.json and levels.json written by record_slow.py)
// Asks engine/game.js the same: is this ball about to reach the last peg, and which frames of slow motion move the board?
const need=createRequire(import.meta.url);for(const f of ['physics','powers','texts','effects','pieces','panels','curves','game'])need('../../engine/'+f+'.js')
const Board=globalThis.NightsBoard,read=f=>JSON.parse(fs.readFileSync(process.argv[2]+'/'+f)),N=read('slow.json'),L=read('levels.json'),bad=[]
let balls=0,same=0,seen=0;const kinds={}
const POWER={1:'Guide',5:'SpaceBlast',9:'FlowerPower'}
for(const q of N.looks){
 const b=new Board({level:L[q.level].objects,base:L._base.objects,masters:[POWER[q.power],'Guide'],clearLevel:q.clear})
 const pegs=q.index.map(i=>b.world.bodies[i])   // level objects come first, in file order
 for(const o of b.world.bodies)if(['fever','freeballcover','bumperhole','flipper'].includes(o.id))o.on=false
 pegs.forEach((o,i)=>{o.on=q.kind[i]>0;o.peg.hit=!q.kind[i];o.peg.colour=q.kind[i]||1});b.count()
 const near=b.lastPegs()
 for(const [x,y,vx,vy,fire,want] of q.balls){
  const got=+(near.length>0&&b.lastPegAhead({x,y,vx,vy,radius:fire?11:6,fire:!!fire},near));balls++;seen+=want
  if(got===want)same++;else{kinds[q.level]=(kinds[q.level]||0)+1;if(bad.length<8)bad.push(['look',q.level,POWER[q.power],'clear '+q.clear,'near '+near.length,[x,y,vx,vy,fire].join(),'original '+want,'engine '+got])}
 }
}
let frames=0,ok=0
for(const [n,[op,run]] of N.clocks.entries()){
 const b=Object.create(Board.prototype);b.emit=()=>{};b.fever=op==='fever';b.slowable=true;b.balllist=[];b.slowDown();b.slow.hold=op==='slow'?100:10000;if(op==='fever')b.slow.goal=500
 for(const [t,[act,whole,on,rate,part]] of run.entries()){
  if(act==='calm')b.calmDown();if(act==='click'&&b.slow.hold)b.slow.hold=1
  const got=[+b.clock(),+!!b.slow,b.slow?.rate||0,b.slow?.part||0],want=[whole,on,rate,part];frames++
  if(got.join()===want.join())ok++;else{bad.push(['clock',n,op,'frame '+t,'original '+want,'engine '+got]);break}
 }
}
console.log('balls near the last peg: same',same,'of',balls,'|',seen,'seen coming');console.log('slow motion clock: same',ok,'of',frames,'frames in',N.clocks.length,'runs')
for(const b of bad.slice(0,12))console.log(b.join(' | '));if(bad.length){console.log(JSON.stringify(kinds));process.exit(1)}
