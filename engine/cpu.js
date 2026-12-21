// Test shots for CPU players and Zen Ball, written from docs/nights-spec/modes.md ("CPU opponents", "Zen Ball").
// All candidates run side by side in one copy of the board.
;(function(scope){
'use strict'
const P=scope.NightsPhysics,W=scope.NightsPowers,R=scope.NightsRules
const CAP={'-1':2,0:3,1:5,10:6},RAD=Math.PI/180
const GREEN_VALUE={Guide:300,Flippers:300,Pyramid:300,SpookyBall:300,Fireball:300,ChainLightning:300,ZenBall:10,LuckySpin:5000}
const towards=(x,y)=>{const dx=x-P.GUN.x,dy=y-P.GUN.y,off=Math.min(1,(dx*dx+dy*dy)*1.3e-6*Math.abs(Math.atan2(dx,dy)));return Math.atan2(-dy,dx)+(dx<0?-off:off)}
class Search{
 constructor(board,skill,around){
  this.board=board;this.skill=skill;this.around=around;this.cpu=board.o.cpu[board.player];this.done=false;this.angle=board.angle;this.delay=0;this.message='No Improvement!'
  this.world=board.world.clone();this.map=new Map(this.world.pegs.map(b=>[b.origin,b]))
  this.open=this.world.pegs.filter(b=>b.on&&!b.peg.hit);this.bucket=this.world.id('freeball').find(b=>b.kind==='hole')
  this.time=0;this.shots=[]
  const bolt=board.has('ChainLightning')
  if(around!==undefined)for(let i=-120;i<=120;i++)this.add(around+i*.001,0,i===0)
  else if(bolt)this.boltShots();else this.cpuShots()
  this.length=500+Math.max(0,...this.shots.map(s=>s.delay))
 }
 add(a,delay=0,own=false){
  const A=W.clampAim(a),b=P.launch(A,P.LAUNCH*this.board.o.speed),o=this.board
  Object.assign(b,{fire:o.has('Fireball'),bolt:o.has('ChainLightning')})
  this.shots.push({angle:A,delay,own,balls:[b],seen:new Set(),first:[],contact:-1,orangeAt:-1,left:o.left,sum:0,total:0,n:0,oranges:0,caught:false})
 }
 int(n){return this.board.int(n)}
 cpuShots(){
  const orange=this.open.filter(b=>b.peg.colour===2);let n=30
  if(orange.length<10||this.skill<0){
   const extra={1:5,2:2,3:1}[orange.length]||0
   for(const o of orange){const a=towards(o.x,o.y);this.add(a);for(let k=1;k<extra;k++){this.add(a-k*.01);this.add(a+k*.01)}}
   if(!extra)n-=orange.length
  }
  for(const o of this.open)if(o.peg.colour===4)this.add(towards(o.x,o.y))
  if(n>0){const slice=Math.max(1,Math.ceil(194/n));for(let i=0;i<n;i++)this.add((173+i*slice+this.int(slice)+this.int(1000)/1000)*RAD)}
 }
 boltShots(){
  const pegs=this.open.filter(b=>b.kind==='circle').sort(()=>this.int(2)-.5).slice(0,15),list=pegs.length?pegs:this.open.slice(0,15)
  const k=list.length<10||this.skill<0?list.length<4?3:list.length<7?2:1:0,T=this.bucket?.mover?.time||600
  for(const o of list){const a=towards(o.x,o.y);for(let i=-k;i<=k;i++)for(let d=0;d<T;d+=T/10)this.add(a+i*.02,Math.trunc(d))}
 }
 step(n){
  for(;n>0&&!this.done;n--){
   this.time++;this.world.move();let alive=false
   for(const s of this.shots){
    if(this.time<=s.delay){alive=true;continue}
    for(const b of [...s.balls]){
     P.tick(b,this.world.solid,o=>this.contact(s,b,o))
     for(const h of this.world.holes)if(h.on&&!b.gone&&P.inHole(b,h))this.hole(s,b,h)
     if(b.y>580||b.x<-20||b.x>670)b.gone=true
    }
    if(s.balls.some(b=>b.gone))s.balls=s.balls.filter(b=>!b.gone)
    if(s.balls.length)alive=true
   }
   if(!alive||this.time>=this.length)this.finish()
  }
 }
 contact(s,b,o){
  const t=this.time-s.delay
  if(s.contact<0)s.contact=t
  if(o.peg)return this.hit(s,b,o,t)
  if(o.id==='freeball'){if(this.skill<10)b.gone=true;else if(s.left===1&&!s.rim){s.rim=true;s.total-=15000}}
  else if(o.id==='flipper'&&this.skill<10)b.gone=true
  else if(o.id==='freeballcover'){if(!s.cover){s.cover=true;if(b.fire)s.total+=5000}else b.gone=true}
  else if(o.id==='bumperhole'&&this.skill<0)b.gone=true
 }
 hole(s,b,h){
  if(h.data.target){const t=h.data.target.position;b.x=t[0];b.y=t[1];return}
  b.gone=true
  if(h.id==='freeball'&&this.skill>=10&&!this.board.duel&&s.total>0&&!s.caught){s.total+=2500;s.caught=true}
 }
 hit(s,b,o,t){
  if(s.seen.has(o)||o.peg.hit)return
  s.seen.add(o);s.n++;if(s.first.length<3)s.first.push(t)
  const c=o.peg.colour,master=this.board.master;if(c===2&&s.orangeAt<0)s.orangeAt=t
  let v={1:10,2:100,3:500,4:this.cpu?GREEN_VALUE[master]??100:50}[c],plain=c===4&&this.cpu&&master==='LuckySpin'
  if(this.cpu){
   if(s.n>CAP[this.skill])v=0
   else{
    if(s.n===1&&s.left===1&&c===2)v=Math.trunc(v*1.5)
    v=Math.trunc(10*v/(s.n+2));if(s.left<3)v=Math.trunc(10*v/(s.n+2+s.left))
    if(s.n===1&&c===2&&this.board.duel)v*=4
   }
  }
  if(!plain)v*=R.multiplier(s.left,this.board.o.clearLevel)
  if(c===3)v=Math.min(v,10000)
  s.sum+=v;s.total+=(s.n-1)*v+s.sum
  if(c===2){s.oranges++;s.left--}
  if(b.bolt){b.bolt=false;this.many(s,b,W.electrobolt(o,this.boltTarget(),this.targets(s,o)),t)}
  if(c===4){
   if(master==='SpaceBlast')this.many(s,b,W.spaceBlast(o,this.targets(s,o)),t)
   else if(master==='FlowerPower')this.many(s,b,W.flowerPower(o,this.targets(s,o)),t)
   else if(master==='Multiball')s.balls.push({x:o.x,y:o.y,vx:o.x<b.x?-.75:.75,vy:-3.5,radius:6})
  }
 }
 boltTarget(){const k=this.bucket,u=(k.ticks%k.mover.time)/k.mover.time;return {x:Math.trunc(k.x+32*(Math.max(0,1-4*Math.abs(.75-u))-Math.max(0,1-4*Math.abs(.25-u)))),y:512}}
 targets(s,skip){return this.board.targets.call({world:{pegs:this.open.filter(o=>!s.seen.has(o))}},skip)}
 many(s,b,list,t){for(const o of list)this.hit(s,b,o,t)}
 finish(){
  this.done=true
  const o=this.board,duel=o.duel,me=o.player,skill=this.skill;let best=null,easy=false
  for(const s of this.shots){
   s.raw=s.sum;const [a=-1,b=-1,c=-1]=s.first,t=s.orangeAt
   let direct=t>=0&&t===a,near=t>=0&&t<=(b<0?t:b)&&t<a+25,soon=t>=0&&(c<0||t<=c+25)&&t-a<150
   if(o.has('Fireball')&&t>=0&&t<s.contact+200)direct=near=true
   let clean=a===s.contact
   if(!s.left&&s.oranges&&!o.o.clearLevel){
    let v=duel&&o.score[me]<o.score[1-me]+10000?100000:25000
    if(skill<10&&!direct&&!near&&(skill===0||!soon))v/=20
    s.total+=v
   }else if(!duel&&best&&skill>=10&&s.oranges<best.oranges&&s.total<25000&&(s.total<8000||s.total<best.total*1.5))s.total=0
   if(skill<10){
    let hit=true
    if(direct)s.total*=20;else if(near)s.total*=10;else if(soon)s.total*=3;else hit=false
    if(hit&&clean)s.total*=2
    else if(!hit&&skill<0)s.total/=5
    if(skill<0&&direct)s.total*=10
   }
   if(duel&&!s.oranges)s.total=0
   if(s.total>(best?best.total:0)){best=s;easy=direct||near||soon}
  }
  const own=this.shots.find(s=>s.own)
  if(best){this.angle=best.angle;this.delay=best.delay}
  else if(!own){const s=this.shots[this.int(this.shots.length)];if(s)this.angle=s.angle}
  if(own&&best&&own.left&&(best.total>own.total||!best.left)){
   if(!own.raw||best.raw<=own.raw)this.message='Zen Achieved!'
   else{const n=Math.ceil((Math.trunc(best.raw*100/own.raw)-100)/10)*10;this.message=n<500?n+'% More Zen!':'MAXIMUM ZEN ACHIEVED!!'}
  }
  if(!own&&skill<10&&(skill<1||!easy||this.int(100)<25)){ // aiming error
   const guide=o.has('Guide')
   if(!(guide&&this.int(100)<70)&&(!guide||skill<1||!easy))this.angle+=(skill<0?.001:.0001)*(this.int(2)?1:-1)
  }
 }
}
scope.NightsSearch=Search
})(globalThis)
