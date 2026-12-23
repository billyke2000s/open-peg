import fs from 'node:fs';import {createRequire} from 'node:module'
// node tools/nights/compare_misc.mjs OUT_DIR   (misc.json written by record_misc.py)
const need=createRequire(import.meta.url);for(const f of ['physics','powers','texts','effects','pieces','panels','curves','game','cpu'])need('../../engine/'+f+'.js')
const P=globalThis.NightsPhysics,Board=globalThis.NightsBoard,N=JSON.parse(fs.readFileSync(process.argv[2]+'/misc.json')),bad=[]
const ball=([x,y,vx,vy])=>({x,y,vx,vy,radius:6}),flat=b=>[b.x,b.y,b.vx,b.vy]
let same=0,worst=0
for(const [was,hit,want] of N.pairs){
 const a=ball(was),b=ball(was.slice(4)),got=P.collide(a,b),e=Math.max(...[...flat(a),...flat(b)].map((v,i)=>Math.abs(v-want[i])))
 if(!!got===!!hit&&e<1e-3){same++;worst=Math.max(worst,e)}else bad.push(['pair',got,hit,e,was,want,[...flat(a),...flat(b)]])
}
console.log('two balls: same',same,'of',N.pairs.length,'worst',worst.toExponential(1))
let ticks=0,ok=0
for(const run of N.flips){
 const b=Object.create(Board.prototype);Object.assign(b,{cpuFlip:null,balllist:[],ticks:0,int:null});let up=false
 for(const [t,x,y,vx,vy,rolls,log,hold] of run){
  const r=[...rolls],mine=[];b.int=m=>r.shift()%m;b.flip=v=>mine.push(v?'up':'down');b.balllist=[{x,y,vx,vy}];b.ticks=t;b.cpuFlips();ticks++
  if(JSON.stringify(mine)===JSON.stringify(log)&&(b.cpuFlip.up||-1)===hold&&!r.length)ok++;else{bad.push(['flip',t,x,y,vx,vy,rolls.map(v=>v%100),log,hold,mine,b.cpuFlip]);break}
 }
}
console.log('CPU flippers: same',ok,'of',ticks,'ticks')
let hats=0,hok=0,hw=0
for(const [s,...run] of N.hats){
 const b=ball(s);Board.prototype.addHat.call({},b)
 for(const [i,w] of run.entries()){
  if(i){[b.x,b.y]=run[i-1]}else[b.x,b.y]=s
  Board.prototype.followHat(b);const e=Math.max(Math.abs(b.hat.x-w[4]),Math.abs(b.hat.y-21-w[5]));hats++;if(e<1e-2){hok++;hw=Math.max(hw,e)}else{bad.push(['hat',i,e,b.hat,w]);break}
 }
}
console.log('hat: same',hok,'of',hats,'worst',hw.toExponential(1))
for(const b of bad.slice(0,3))console.log(JSON.stringify(b));if(bad.length)process.exit(1)
