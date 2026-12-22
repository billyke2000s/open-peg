// Test shots for CPU players, Zen Ball and the hidden aim help, written from docs/nights-spec/modes.md.
// All candidates run side by side in one copy of the board.
;(function(scope){
'use strict'
const P=scope.NightsPhysics,W=scope.NightsPowers,R=scope.NightsRules
const CAP={'-1':2,0:3,1:5,10:6},RAD=Math.PI/180
// what a green peg is worth to a CPU player; 100 for the others
const GREEN_VALUE={Guide:300,Flippers:300,Pyramid:300,SpookyBall:300,Fireball:300,ChainLightning:300,ZenBall:300,LuckySpin:5000}
const towards=(x,y)=>{const dx=x-P.GUN.x,dy=y-P.GUN.y,off=Math.min(1,(dx*dx+dy*dy)*1.3e-6*Math.abs(Math.atan2(dx,dy)));return Math.atan2(-dy,dx)+(dx<0?-off:off)}
class Search{
 // ahead: ticks until the shot will leave, so moving pegs are where they will be. help: small steps of the hidden aim help
 constructor(board,skill,around,ahead=0,help=0){
  this.board=board;this.skill=skill;this.around=around;this.cpu=board.o.cpu[board.player];this.done=false;this.angle=board.angle;this.delay=0;this.message='No Improvement!'
  this.help=help;this.world=board.world.clone();for(let i=0;i<ahead;i++)this.world.move();this.map=new Map(this.world.pegs.map(b=>[b.origin,b]))
  this.open=this.world.pegs.filter(b=>b.on&&!b.peg.hit);this.bucket=this.world.id('freeball').find(b=>b.kind==='hole')
  this.time=0;this.shots=[]
  const bolt=board.has('ChainLightning')
  const wide=help||120
  if(around!==undefined)for(let i=-wide;i<=wide;i++)this.add(around+i*.001,0,i===0)
  else if(bolt)this.boltShots();else this.cpuShots()
  this.length=500+Math.max(0,...this.shots.map(s=>s.delay))
 }
 add(a,delay=0,own=false){
  const A=W.clampAim(a),b=P.launch(A,P.LAUNCH*this.board.o.speed),o=this.board
  Object.assign(b,{fire:o.has('Fireball'),bolt:o.has('ChainLightning')});if(b.fire)b.radius=P.FIRE_RADIUS
  this.shots.push({angle:A,delay,own,balls:[b],seen:new Set(),first:[],contact:-1,orangeAt:-1,portal:-1,moving:false,left:o.left,sum:0,total:0,n:0,oranges:0,caught:false})
 }
 int(n){return this.board.int(n)}
 // straight at every orange when few are left, at every green, and random angles in equal slices
 cpuShots(){
  const orange=this.open.filter(b=>b.peg.colour===2);let n=30
  if(orange.length<10||this.skill<0){
   const extra={1:5,2:2,3:1}[orange.length]||0
   for(const o of orange){const a=W.clampAim(towards(o.x,o.y));this.add(a);for(let k=0;k<extra;k++)if(k){this.add(a-k*.01);this.add(a+k*.01)}else this.add(a)}
   if(!extra)n-=orange.length
  }
  for(const o of this.open)if(o.peg.colour===4)this.add(towards(o.x,o.y))
  // the slices run from the right edge, 7 degrees, round to the left one
  if(n>0&&this.skill>=0){const slice=194/n,whole=Math.max(1,Math.ceil(slice));for(let i=0;i<n;i++)this.add((7-i*slice-this.int(whole)+this.int(1000)/1000)*RAD)}
 }
 boltShots(){
  const list=this.open.filter(b=>b.kind==='circle')
  for(let i=0;i<list.length;i++){const j=this.int(list.length);[list[i],list[j]]=[list[j],list[i]]}
  list.length=Math.min(15,list.length)
  const k=list.length<10||this.skill<0?list.length<4?3:list.length<7?2:1:0,T=this.bucket?.mover?.time||2000,step=Math.trunc(T/10)
  for(const o of list){const a=towards(o.x,o.y);if(Math.abs(Math.sin((W.clampAim(a)-a)/2))<1e-9)for(let i=0;i<=k;i++)for(const q of i?[a-i*.02,a+i*.02]:[a])for(let d=0;d<=T;d+=step)this.add(q,d)}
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
  const t=this.time-s.delay,skill=this.skill
  if(s.contact<0){s.contact=t;s.moving=!!(o.mover&&o.canmove)}
  if(o.peg)return this.hit(s,b,o,t)
  if(o.id==='freeball'){
   if(skill<10){if(b.fire)s.total+=5000;else b.gone=true}else if(s.left===1)s.total-=15000
   if(s.changed)b.gone=true
  }else if(o.id==='flipper')b.gone=true
  else if(o.id==='freeballcover'){if(b.covered)b.gone=true;else{b.covered=true;if(b.fire)s.total+=5000}}
  else if(o.id==='bumperhole'){if(skill<0)b.gone=true;else if(skill>=10&&s.left<3&&this.board.duel&&this.cpu)s.total=Math.trunc(s.total*.1)}
 }
 hole(s,b,h){
  if(s.contact<0)s.contact=this.time-s.delay
  if(h.data.target){if(s.portal<0)s.portal=this.time-s.delay;const t=h.data.target.position;b.x=t[0];b.y=t[1];return}
  b.gone=true
  if(h.id==='freeball'&&this.skill>=10&&!this.board.duel&&s.total>0&&!s.changed)s.total+=2500
 }
 hit(s,b,o,t){
  if(o.peg.hit)return
  if(s.first.length<3)s.first.push(t)
  if(s.seen.has(o))return
  s.seen.add(o);s.n++
  const c=o.peg.colour,master=this.board.master;if(c===2&&s.orangeAt<0)s.orangeAt=t
  let v={1:10,2:100,3:500,4:this.cpu?GREEN_VALUE[master]??100:50}[c]
  const plain=c===4&&this.cpu&&master==='LuckySpin'
  // rims, ramps and flippers are about to change, so contacts with them say nothing any more
  if(c===4&&this.cpu&&(master==='Flippers'||master==='Pyramid')&&!this.board.has(master))s.changed=true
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
  // pegs reached through a power count before this one does
  if(b.bolt){b.bolt=false;this.many(s,b,W.electrobolt(o,this.boltTarget(),this.targets(s,o)),t)}
  if(c===4){
   if(master==='SpaceBlast')this.many(s,b,W.spaceBlast(o,this.targets(s,o)),t)
   else if(master==='FlowerPower')this.many(s,b,W.flowerPower(o,this.targets(s,o)),t)
   else if(master==='Multiball')s.balls.push({x:o.x,y:o.y,vx:o.x<b.x?-.75:.75,vy:-3.5,radius:6})
  }
  s.sum+=v;s.total+=(s.n-1)*v+s.sum
  if(c===2){s.oranges++;s.left--}
 }
 boltTarget(){const k=this.bucket,u=(k.ticks%k.mover.time)/k.mover.time;return {x:Math.trunc(k.x+32*(Math.max(0,1-4*Math.abs(.75-u))-Math.max(0,1-4*Math.abs(.25-u)))),y:512}}
 targets(s,skip){return this.board.targets.call({world:{pegs:this.open.filter(o=>!s.seen.has(o))}},skip)}
 many(s,b,list,t){for(const o of list)this.hit(s,b,o,t)}
 finish(){
  this.done=true
  const o=this.board,own=this.shots.find(s=>s.own),{best,easy}=this.choose(this.shots)
  if(best){this.angle=best.angle;this.delay=best.delay}
  else if(!own){const p=this.crowd();if(p)this.angle=W.clampAim(towards(p.x,p.y))}
  if(own&&best&&own.left&&(best.total>own.total||!best.left&&!o.o.clearLevel)){
   if(!own.raw||best.raw<=own.raw)this.message='Zen Achieved!'
   else{const n=Math.ceil((Math.trunc(best.raw*100/own.raw)-100)/10)*10;this.message=n<500?n+'% More Zen!':'MAXIMUM ZEN ACHIEVED!!'}
  }
  this.angle+=this.error(easy)
 }
 // weigh the finished shots and take the highest
 choose(shots){
  const o=this.board,duel=o.duel,me=o.player,skill=this.skill,clear=o.o.clearLevel,guide=o.has('Guide'),good=[];let best=null,easy=false
  for(const s of shots){
   s.raw=s.sum
   const [a=-1,b=-1,c=-1]=s.first,t=s.orangeAt
   let direct=a===t,near=t<=b&&t<a+25,other=a!==s.contact
   const soon=(c===-1||t<=c+25)&&t-a<150
   if(o.has('Fireball')&&t>=0&&t<s.contact+200){direct=near=true;s.oranges=1}
   if(guide){other=false;if(!direct)direct=t<=b&&t<a+50}
   if(!s.left&&s.oranges>0&&!clear){
    let v=duel&&o.score[1-me]<o.score[me]+10000?100000:25000
    if(skill<10&&!direct&&!near&&(skill===0||!soon))v/=20
    s.total+=v
   }else if(!duel&&best&&skill>=10&&s.oranges<best.oranges&&s.total<25000&&(s.total<8000||s.total<best.total*1.5))s.total=0
   if(skill<10){
    if(direct||near||soon){s.total*=direct?20:near?10:3;if(!other)s.total*=2}
    if(skill<0&&(other||!direct&&!near&&!soon))s.total=Math.trunc(s.total/5)
    if(skill<0&&direct)s.total*=10
   }
   if(duel&&!s.oranges)s.total=0
   if(this.help&&s.total>0&&this.shows(s))s.total=0
   if(skill<0&&direct&&!other&&s.total>500)good.push(s)
   if(s.total>(best?best.total:0)){best=s;easy=direct||near||soon}
  }
  // the easiest player takes any clean orange instead of the best one; the game rolls twice and ignores the first
  if(good.length){this.int(100);best=good[this.int(good.length)]}
  return {best,easy}
 }
 // the hidden help must not change what the short aiming line shows: the first touch stays within 5 ticks
 shows(s){
  const mine=this.shots.find(q=>q.own),at=mine.contact<0?41:mine.contact
  if(at>40){if(s.contact<=40&&!s.moving)return true}
  else if(Math.abs(s.contact-at)>5&&!s.moving&&(mine.moving?s.contact<at:true))return true
  else if(Math.abs(s.contact-at)>5&&!mine.moving&&at<s.contact)return true
  return Math.abs(s.portal-mine.portal)>5&&s.portal<=at
 }
 error(easy){
  const skill=this.skill,guide=this.board.has('Guide')
  if(skill>=10||easy&&skill===1&&(guide||this.int(100)>=25))return 0
  const e=(skill<0?.001:.0001)*(this.int(2)?-1:1)
  return guide&&this.int(100)<70?0:e
 }
 // nothing worth hitting was found: aim at the orange with the most others within 100
 crowd(){
  const list=this.open.filter(b=>b.peg.colour===2);let most=0,pick=null
  for(const p of list){const n=list.filter(q=>(q.x-p.x)**2+(q.y-p.y)**2<10000).length;if(n>most){most=n;pick=p}}
  return pick
 }
}
scope.NightsSearch=Search
})(globalThis)
