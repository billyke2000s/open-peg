// Peggle Nights rules, written from docs/nights-spec/rules.md and modes.md. One call to tick() is 10 ms.
// No browser objects are used. What the screen and speakers need is pushed to `events`.
;(function(scope){
'use strict'
const P=scope.NightsPhysics,W=scope.NightsPowers
const BLUE=1,ORANGE=2,PURPLE=3,GREEN=4
const POINTS={1:10,2:100,3:500,4:10}
const THRESHOLDS=[25000,75000,125000]
const multiplier=(left,clearLevel)=>left<1&&!clearLevel?100:left<4?10:left<7?5:left<11?3:left<16?2:1
const pegValue=(colour,mult)=>(colour===PURPLE&&mult>=100?100:POINTS[colour])*mult
const attackNeed=n=>n>=31?15:n>=21?10:n>=16?9:n>=11?8:n>=7?n-2:n>=5?n-1:1000
// what one green peg adds: [when none is left, otherwise]
const TURNS={Guide:[4,3],Flippers:[3,3],Pyramid:[5,5],ZenBall:[2,1],Fireball:[2,1],ChainLightning:[2,1]}
const TITLES={Guide:'Super Guide!',Flippers:'Flippers!',Multiball:'Multiball!',Pyramid:'Pyramid!',SpaceBlast:'Space Blast!',SpookyBall:'Spooky Ball!',ZenBall:'Zen Shot!',FlowerPower:'Flower Power!',Fireball:'Fireball!',ChainLightning:'Electrobolt!',LuckySpin:'Lucky Spin!'}
// how each floating text looks: font, colour, ticks before it shows, ticks it lasts, rise a tick, [tick, size] steps
const WORDS={
 power:{colour:'#88ff88',wait:35,life:150,rise:-.5,fade:10},
 boost:{colour:'#ff88ff',wait:35,life:100,rise:-.5,fade:10},
 style:{font:'text',colour:'#80ff80',life:200,rise:0,fade:150,sizes:[[0,.5],[10,2],[30,1]]},
 ball:{font:'text',life:100,rise:-1,fade:10,sizes:[[0,.2],[10,1]]},
 turn:{font:'warm',life:360,fade:30,top:true,sizes:[[0,5],[5,4],[12,3],[21,2],[35,1]]},
 sum:{font:'text',life:1e9,rise:0,top:true},
 total:{font:'big',life:1e9,rise:0,top:true},
 zen:{font:'text',life:120,fade:10}
}
const num=n=>n.toLocaleString('en-GB'),pegsText=(sum,n)=>num(sum)+' x '+n+(n===1?' Peg':' Pegs')
const WHEEL=['Random','MagicHat','TripleScore','MagicHat']

class Board{
 constructor(o){
  this.o=Object.assign({orange:25,greens:true,purple:true,balls:10,duel:false,cpu:[false,false],skill:[0,0],masters:['Guide','Guide'],powerups:{},pool:[],bonuses:{},gravity:1,speed:1},o)
  this.random=this.o.random||Math.random
  this.world=new P.World(this.o.level,this.o.base)
  this.events=[];this.time=0
  this.duel=!!this.o.duel
  this.balls=Array.isArray(this.o.balls)?this.o.balls.slice():[this.o.balls,this.duel?this.o.balls:0]
  this.score=[0,0];this.styles=[];this.stylePoints=0;this.bucketAwards=0;this.streak=0
  this.powers=[{},{}];Object.assign(this.powers[0],this.o.powerups)
  this.player=this.duel&&this.o.first!==undefined?this.o.first:0
  this.fever=false;this.result=null;this.spareGreens=this.duel?1:0;this.greenHit=false
  this.balllist=[];this.hitQueue=[];this.angle=-Math.PI/2;this.travel=260;this.slow=null
  this.parts={rims:this.world.id('freeball').filter(b=>b.kind!=='hole'),ramps:this.world.id('bumperhole'),cover:this.world.id('freeballcover'),flippers:this.world.id('flipper'),fever:this.world.id('fever'),bucket:this.world.id('freeball').find(b=>b.kind==='hole')}
  this.hides=this.parts.rims.map(b=>[b,b.on,b.visible])
  this.colour();this.turn(true)
 }
 // ---- colours -----------------------------------------------------------
 // the original takes a whole random number and keeps the remainder; a test can hand over the game's own numbers
 int(n){return this.o.rand?this.o.rand()%n:Math.floor(this.random()*n)}
 // 00466b10: 1,000 swaps of two random places
 shuffle(list){if(list.length>1)for(let i=0;i<1000;i++){const a=this.int(list.length),b=this.int(list.length);[list[a],list[b]]=[list[b],list[a]]}return list}
 colour(){ // 00468e50, then the purple before the greens, as 00469890 does
  const pegs=this.world.pegs
  for(const b of pegs){b.on=b.visible=true;b.peg.hit=false}
  const mixed=this.shuffle(pegs.filter(b=>b.peg.variable))
  let n=pegs.filter(b=>!b.peg.variable&&b.peg.colour===ORANGE).length
  while(n<this.o.orange&&mixed.length){mixed.pop().peg.colour=ORANGE;n++}
  for(const b of mixed)b.peg.colour=BLUE
  // colours set in the level file only show while the player is on that level for the first time
  if(!this.o.newest)for(const b of pegs)if(!b.peg.variable&&b.peg.colour!==ORANGE)b.peg.colour=BLUE
  this.purple=null
  if(this.o.purple)this.movePurple()
  if(this.o.greens)this.addGreens(this.duel?1:2)
  this.count();this.started=this.left
 }
 // every peg that is not orange and not hit yet, in level order
 others(){return this.world.pegs.filter(b=>!b.peg.hit&&b.peg.colour!==ORANGE)}
 // 004692c0: any blue peg above y = 350, else one that may be orange; 150 from the last green, then anywhere
 addGreens(want){
  let last={x:-1000,y:-1000},list=[]
  for(const b of this.others()){
   if(b.peg.colour===GREEN){last=b;want--}
   else if(b.peg.colour===BLUE&&b.y<350)list.push(b)
  }
  if(want<=0)return
  if(!list.length)list=this.others().filter(b=>b.peg.colour===BLUE&&b.peg.variable)
  this.shuffle(list)
  for(const near of [false,true])for(const b of list){
   if(want<=0)return
   if(b.peg.colour===GREEN||!near&&(last.x-b.x)**2+(last.y-b.y)**2<22500)continue
   if(!near)last=b
   b.peg.colour=GREEN;want--
  }
 }
 // 00469600: a purple peg from the level file is used first; otherwise a random blue one
 movePurple(){
  const old=this.purple,blue=[]
  for(const b of this.others()){
   if(b.peg.colour===PURPLE&&b!==old){this.purple=b;return}
   if(b.peg.colour===BLUE)blue.push(b)
  }
  if(!blue.length)return
  if(old&&!old.peg.hit)old.peg.colour=BLUE
  this.purple=blue[this.int(blue.length)];this.purple.peg.colour=PURPLE
 }
 count(){
  this.left=this.other=0
  for(const b of this.world.pegs)if(!b.peg.hit&&b.on)b.peg.colour===ORANGE?this.left++:this.other++
 }
 get cleared(){return !this.left&&!this.other}
 get won(){return !this.left&&(!this.o.clearLevel||!this.other)}
 get master(){return this.o.masters[this.player]}
 get power(){return this.powers[this.player]}
 has(k){return this.power[k]>0}
 emit(type,data={}){this.events.push({type,...data})}
 sound(name,rate=1,volume=1){this.emit('sound',{name,rate,volume})}
 text(s,x,y,style,o={}){this.emit('text',{text:s,x,y,...WORDS[style],...o})}
 // ---- turns -------------------------------------------------------------
 turn(first=false){
  if(!first){
   if(this.duel){const n=1-this.player;if(this.balls[n]>0)this.player=n}
   this.streak=!this.duel&&this.streaked?this.streak:0
   if(this.hits&&this.o.purple)this.movePurple()
   if(this.greenHit&&this.spareGreens>0&&this.o.greens){this.spareGreens--;this.addGreens(1)}
   for(const k in this.power)if(TURNS[k]||k==='SpookyBall')if(this.power[k]>0)this.power[k]--
  }
  const p=this.power
  this.triple=p.TripleScore>0;if(this.triple)p.TripleScore--
  this.hat=p.MagicHat>0;if(this.hat)p.MagicHat--
  Object.assign(this,{state:'aim',ticks:0,greenHit:false,hits:0,sum:0,shotTotal:0,styleTotal:0,caught:0,streaked:false,orangeHit:false,shotOrange:0,greensHit:0,flips:0,record:[],shotStyles:[],stuck:0,stuckNow:false,freeing:0,zen:null,search:null,cpuFlip:null,launching:0,helped:null})
  this.shotStart=this.left
  this.shape();this.emit('turn',{player:this.player})
  const n=this.balls[this.player]
  if(!this.fever&&n>0&&(this.duel||n<4)){
   const who=this.o.names?.[this.player]||'Player '+(this.player+1),wait=this.shotsFired&&!this.duel?80:0
   this.text(this.duel?who+(n===1?"'s Last Ball!":"'s Turn"):n===1?'Last Ball!':n+' Balls Left',325+(this.duel?this.player?190:-190:0),120,'turn',{wait})
  }
 }
 shape(){
  const fl=this.has('Flippers'),py=this.has('Pyramid')
  this.travel=fl?130:py?200:260
  if(!this.fever){
   for(const b of this.parts.ramps){const d=b.data;b.visible=py&&!!d.image;b.on=py&&d.subid!==1}
   for(const [b,on,vis] of this.hides){b.on=on&&!py;b.visible=vis&&!py}
   const cover=this.o.covered||this.has('Fireball')||this.has('SpookyBall')
   for(const b of this.parts.cover)b.on=b.visible=cover
  }
  for(const b of this.parts.flippers){b.on=b.visible=fl;if(!fl){b.canmove=false}}
 }
 aim(a){if(this.state==='aim'&&!this.o.cpu[this.player])this.angle=W.clampAim(a)}
 // the player's button: the ball leaves 8 ticks later
 shoot(){
  if(this.state!=='aim'||this.launching||this.balls[this.player]<1||this.o.cpu[this.player])return false
  if(this.has('ZenBall'))return this.fire()
  this.launching=8;this.sound('guncock')
  if(!this.has('Guide')&&(this.triple||this.o.help?.(this.balls[this.player]))){
   const s=new scope.NightsSearch(this,10,this.angle,8,this.o.helpSteps||2);s.step(1000);this.helped=W.clampAim(s.angle)
  }
  return true
 }
 fire(a=this.angle){
  if(this.state!=='aim'||this.balls[this.player]<1||this.o.cpu[this.player]&&!this.search?.done)return false
  this.angle=W.clampAim(a)
  if(this.has('ZenBall')&&!this.zen){this.state='zen';this.ticks=0;this.zen={};this.text('Divining Best Shot...',325,140,'zen');this.sound('powerup_zen3');return true}
  this.balls[this.player]--;this.shotsFired=(this.shotsFired||0)+1
  const b=P.launch(this.angle,P.LAUNCH*this.o.speed)
  Object.assign(b,{first:true,fire:this.has('Fireball'),bolt:this.has('ChainLightning'),spooky:this.has('SpookyBall')});if(b.fire)b.radius=P.FIRE_RADIUS
  this.dress(b);if(this.hat)this.addHat(b)
  this.balllist=[b];this.state='shot';this.ticks=0;this.shotStart=this.left
  this.sound(b.fire?'fireballshoot':'cannonshot');this.emit('fire',{x:b.x,y:b.y})
  return true
 }
 dress(b){Object.assign(b,{age:0,still:0,trail:[],lastBrick:-99,slide:0,slides:0,rimAt:0,rims:0,rimTop:10000,wallAt:0,flip:false,ramp:false,coverHit:false})}
 // the hat trails: a quarter of the way to the ball each tick, never more than 2 below it
 followHat(b){const h=b.hat;h.y=Math.min(h.y,b.y+2);h.x+=(b.x-h.x)*.25;h.y+=(b.y-h.y)*.25;return h}
 addHat(b){b.hat={x:b.x<=325?b.x+200:b.x-200,y:b.y-200}}
 click(){
  if(this.state==='shot'){
   if(this.slow&&!this.fever)this.slow.hold=Math.min(this.slow.hold,1)
   if(this.has('Flippers')&&!this.o.cpu[this.player])this.flip(true)
   return true
  }
  return false
 }
 release(){if(this.state==='shot'&&!this.o.cpu[this.player])this.flip(false)}
 flip(up){
  let any=false
  for(const b of this.parts.flippers){
   if(!b.on)continue
   const T=b.mover.time,u=b.ticks%T
   if(up){if(u>T/2)b.ticks=T-u;if(b.ticks%T<T/2){b.playTo(.5);any=true}}
   else if(u>0){b.playTo(1);any=true}
  }
  if(any)this.sound(up?'flipperup':'flipperdown')
 }
 // ---- one 10 ms tick ----------------------------------------------------
 tick(){
  this.time++;this.ticks++
  if(this.time&1)this.ease()
  this.world.move();this.crumble()
  switch(this.state){
  case 'aim':
   if(this.launching){if(--this.launching===0)this.fire(this.helped??this.angle)}
   else if(this.o.cpu[this.player])this.think()
   this.remind();break
  case 'zen':this.meditate();break
  case 'shot':this.shot();break
  case 'clear':this.clear();break
  case 'tally':this.tally();break
  case 'spin':this.spin();break
  }
 }
 // while aiming, one colour of peg flashes, and later the last few oranges are ringed
 remind(){
  const first=!this.shotsFired,{progress:n=99,newest=false}=this.o
  if(first&&this.ticks===50||!first&&this.ticks===140){
   let colour=ORANGE,times=2
   if(newest&&first&&(n===2||n>0&&n<26&&n%5===0)){colour=GREEN;times=5}
   else if(newest&&first&&n===3){colour=PURPLE;times=5}
   else{if(n<2)times=5;if(this.left>10&&(n>1||!first))colour=0}
   if(colour)this.emit('flash',{colour,times})
  }
  if(this.ticks===75&&this.left<7)for(const b of this.world.pegs)if(b.on&&!b.peg.hit&&b.peg.colour===ORANGE)this.emit('ring',{x:b.x,y:b.y,colour:ORANGE})
 }
 ease(){for(const id of ['rims','ramps','cover'])for(const b of [...this.parts[id],...(id==='rims'?[this.parts.bucket]:[])]){const m=b?.mover;if(m&&m.type===2&&m.radius!==this.travel)m.radius+=Math.sign(this.travel-m.radius)}}
 crumble(){for(const b of this.world.pegs){const p=b.peg;if(p.crumble&&p.touches>=3&&b.on&&++p.touches>=100)b.on=b.visible=false}}
 shot(){
  const found=[]
  for(const b of [...this.balllist]){
   if(b.wait){if(--b.wait===0){b.x=b.to.x;b.y=b.to.y;b.to=null}continue}
   this.stuckCheck(b)
   P.tick(b,this.world.solid,o=>found.push([b,o]),P.GRAVITY*this.o.gravity)
   b.age++;if(b.slide&&!--b.slide)b.slides=0
   if(b.rimAt&&b.y<b.rimTop)b.rimTop=Math.trunc(b.y)
   if(b.hat){
    const h=this.followHat(b)
    for(const o of this.world.pegs)if(o.on&&!o.peg.hit&&touches(h.x,h.y-21,20,o))found.push([b,o,true])
   }
   for(const h of this.world.holes)if(h.on&&!b.wait&&!b.gone&&P.inHole(b,h))found.push([b,h])
  }
  for(let i=0;i<this.balllist.length;i++)for(let j=i+1;j<this.balllist.length;j++)if(!this.balllist[i].wait&&!this.balllist[j].wait)P.collide(this.balllist[i],this.balllist[j])
  this.predict()
  for(const [b,o,hat] of found)if(!b.gone)this.touch(b,o,hat)
  for(const b of [...this.balllist])if(!b.wait&&(b.y-b.radius>570||b.x-b.radius>660||b.x+b.radius<-10||b.y+b.radius<-10))this.lose(b)
  if(this.state!=='shot')return
  this.stuck++
  if(this.stuck>=1500&&(this.stuck-1500)%700===0){this.stuckNow=true;this.stuck=500}
  this.unstick()
  if(this.o.cpu[this.player]&&this.has('Flippers'))this.cpuFlips()
  this.pace()
  if(!this.balllist.length)this.endShot()
 }
 // physics.md "Stuck ball": 50 ticks within 2 units of points noted every 10 ticks; a slow creep gets a little longer
 stuckCheck(b){
  if(++b.still%10)return
  const n=Math.max(1,Math.min(6,b.still/10|0)),crept=b.crept;b.trail[n-1]=[b.x,b.y];b.crept=false
  for(let i=0;i<n-1;i++){
   const d=(b.trail[i][0]-b.x)**2+(b.trail[i][1]-b.y)**2
   if(d>=4){b.still=0;return}
   if(d>=.04&&!crept&&!b.crept){b.still-=5;b.crept=true}
  }
 }
 // hit pegs then vanish one after another while the ball stays in play; with none left the balls are taken away
 unstick(){
  if(this.fading?.length)this.fading=this.fading.filter(x=>--x[1]||(x[0].on=false)) // a popped peg stays solid for 4 more ticks
  if(this.freeing){if(--this.freeing===0)this.freeOne();return}
  if(!this.balllist.length||!this.stuckNow&&!this.balllist.every(b=>b.still>=50))return
  this.stuckNow=false;for(const b of this.balllist)b.still=0
  if(this.hitQueue.length)this.freeOne();else this.balllist=[]
 }
 freeOne(){
  this.pop();this.stuck=Math.min(this.stuck,500);for(const b of this.balllist)b.still=0
  this.freeing=this.hitQueue.length?this.popGap():0
 }
 pop(){const o=this.hitQueue.shift();if(o&&(o.on||o.visible)){o.visible=false;if(this.state==='shot'&&o.on)(this.fading||=[]).push([o,4]);else o.on=false;this.emit('pop',{x:o.x,y:o.y});this.sound('pegpop',.9+Math.random()*.2,.5)}return o}
 popGap(){return Math.max(1,Math.min(5,8-Math.floor(this.hitQueue.length/10)))}
 touch(b,o,hat=false){
  if(o.data.logic==='movetoggle'&&!hat)o.canmove=!o.canmove
  if(o.peg){this.hit(b,o,false,hat);return}
  switch(o.id){
  case 'flipper':b.still=0;if(!b.flip){b.flip=true;this.sound('flipperbounce')}if(this.stuck>500)this.stuck=500;return
  case 'wall':if(!b.wallAt)b.wallAt=this.ticks;return
  case 'freeballcover':
   if(b.fire&&!b.coverHit){b.coverHit=true;if(!this.o.covered)for(const c of this.parts.cover)c.on=c.visible=false}
   this.sound('buckethit');return
  case 'bumperhole':b.ramp=true;this.sound('buckethit');return
  case 'freeball':
   if(o.kind==='hole'){this.catch(b);return}
   if(b.x>15&&b.x<635){if(!b.rimAt){b.rimAt=this.ticks;this.sound('buckethit')}else if(this.ticks-b.rimAt>9)b.rims++}
   return
  case 'fever':
   if(o.kind==='hole')this.feverHole(b,o)
   else if(!b.bumped||this.ticks-b.bumped>5){b.bumped=this.ticks;this.sound('xbump_mod2')}
   return
  }
  if(o.kind==='hole'&&o.data.target){
   const t=o.data.target.position;b.to={x:t[0],y:t[1]};b.wait=o.data.outdelay||1;this.emit('portal',{x:o.x,y:o.y,tx:t[0],ty:t[1]});this.sound('flip')
  }else if(o.data.sound===4&&(!b.bumped||this.ticks-b.bumped>5)){b.bumped=this.ticks;this.sound('xbump_mod2')}
 }
 // ---- pegs --------------------------------------------------------------
 hit(b,o,indirect=false,hat=false){
  const p=o.peg;p.touches=Math.min(3,(p.touches||0)+(p.touches>3?0:1))
  // bricks hit within 20 ticks of each other keep a slide going; slower balls get longer
  if(!indirect&&!hat&&o.kind==='brick'){
   if(this.ticks-b.lastBrick<20){const s=Math.hypot(b.vx,b.vy);b.slide=7+(s>10?0:Math.trunc((10-s)/2))}
   b.lastBrick=this.ticks
  }
  if(p.hit)return
  if(b.fire&&!hat)o.on=false
  if(!indirect){
   if(b.first&&!hat)this.distance(b,o)
   if(b.flip&&!hat){b.flip=false;if(++this.flips===4)this.style('Flipper Maniac',b)}
   if(b.slide>0&&++b.slides===12)this.style('Extreme Slide',b)
  }
  this.stuck=Math.min(this.stuck,1000)
  p.hit=true;p.at=this.time;this.hitQueue.push(o)
  const mult=multiplier(this.left,this.o.clearLevel)
  if(p.colour===ORANGE){this.orangeHit=true;this.left--;if(++this.shotOrange===attackNeed(this.left+this.shotOrange))this.style('Orange Attack',b)}
  else this.other--
  if(this.cleared&&!this.duel&&this.record.length>1&&this.record.some(r=>r.colour===ORANGE))this.style('Cool Clear',b)
  if(this.fever&&this.cleared&&!this.duel)this.emit('ultra')
  const value=pegValue(p.colour,mult),before=this.shotTotal
  this.sum+=value;this.hits++;this.add(this.sum*this.hits-before)
  this.emit('peg',{x:o.x,y:o.y,value,colour:p.colour,fever:this.fever})
  if(!indirect)this.sound(p.colour===ORANGE?'peghit':'peghit',Math.pow(2,Math.min(24,this.hits-1)/12)*.75)
  if(p.colour===PURPLE)this.text('Point Boost!',o.x,o.y,'boost')
  const last=!this.fever&&this.won&&!this.o.noEndOnWin
  if(last&&this.balllist.length===2)this.style('Multiball Madness',b)
  else if(last&&b.rimAt&&!hat)this.style('Kick the Bucket',b)
  if(last)this.startFever()
  if(p.colour===GREEN){this.greenHit=true;if(++this.greensHit===2&&this.o.greens)this.style('Double Power',b);this.activate(this.master,b,o)}
  if(b.bolt&&!hat){b.bolt=false;this.zap(b,o)}
 }
 distance(b,o){
  const r=this.record;r.push({at:this.ticks,colour:o.peg.colour,x:b.x,y:b.y})
  if(this.fever&&o.peg.colour===GREEN&&this.master==='Multiball')return
  const d=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y),score=n=>{if(n>450)this.style('Super Long Shot',b);else if(n>200)this.style('Long Shot',b)}
  if(r.length===1){if(r[0].colour!==BLUE&&b.wallAt>0&&this.ticks-b.wallAt>40)this.style('Off the Wall',b)}
  else if(r.length===2){if(r[0].colour!==BLUE&&r[1].colour!==BLUE)score(d(r[0],r[1]))}
  else if(r.length===3&&r[0].colour!==BLUE&&r[2].colour!==BLUE){
   if(r[1].colour===BLUE){if(r[2].at-r[1].at<10)score(d(r[0],r[1]))}
   else if(d(r[0],r[1])>200&&d(r[2],r[1])>200)this.style('Double Long Shot',b)
  }
 }
 add(n){
  const before=this.shotTotal;this.shotTotal+=n
  if(this.won)return
  THRESHOLDS.forEach((t,i)=>{
   if(before>=t||this.shotTotal<t)return
   if(this.duel)this.style('Mega Shot Bonus',{x:100,y:98})
   else if(!this.o.noFreeballs){this.balls[this.player]++;this.text('Free Ball!',325,110+i*24,'ball')}
   this.sound(['extraball','extraball2','extraball3'][i])
  })
 }
 style(name,at){
  const value=this.o.bonuses[name];if(!value)return
  let v=value[this.duel?1:0]
  if(name==='Bucket Bonus')v*=++this.bucketAwards
  this.styles.push(name);this.shotStyles.push(name);this.stylePoints+=v;this.styleTotal+=v
  this.text(name+'!',at.x,at.y,'style');this.text('+'+num(v),at.x,at.y+22,'style',{font:'small',wait:15});this.sound('awardfanfarev2')
 }
 // ---- powers ------------------------------------------------------------
 activate(k,b,o){
  const p=this.power;this.sound('powerup')
  this.text(TITLES[k]||k,o.x,o.y,'power')
  if(TURNS[k]){p[k]=(p[k]||0)+TURNS[k][p[k]>0?1:0];if(k==='Flippers'||k==='Pyramid')this.shape();else if(k==='Guide')this.sound('powerup_guide');return}
  switch(k){
  case 'Multiball':{
   const d=o.x-b.x||(this.int(2)?1:-1),n={x:o.x,y:o.y,vx:d<0?-.75:.75,vy:-3.5,radius:P.BALL_RADIUS,first:false,fire:false,bolt:false,spooky:false}
   this.dress(n);if(b.hat)this.addHat(n)
   if(this.fever&&this.balllist.length===1)this.style('Multiball Madness',o)
   this.balllist.push(n);this.sound('powerup_multiball');break
  }
  case 'SpaceBlast':this.sound('powerup_spaceblast');this.emit('blast',{x:o.x,y:o.y});this.many(W.spaceBlast(o,this.targets(o)),b);break
  case 'FlowerPower':this.sound('powerup_flowerpower2');{const list=W.flowerPower(o,this.targets(o));for(const q of list)this.emit('flower',{x:q.x,y:q.y});this.many(list,b)}break
  case 'SpookyBall':b.spooky=true;p.SpookyBall=(p.SpookyBall||0)+1;this.shape();this.sound('powerup_spooky1');break
  case 'LuckySpin':this.startSpin(b,o);break
  }
 }
 targets(skip){return this.world.pegs.filter(q=>q!==skip&&q.on&&!q.peg.hit).map(q=>({id:q,x:q.x,y:q.y,colour:q.peg.colour,pieces:q.kind==='brick'?q.edges.map(e=>[e.x1,e.y1]):null,corner:q.kind==='brick'?cornerOf(q):null}))}
 many(list,b){for(const q of list)this.hit(b,q,true)}
 zap(b,o){
  const k=this.parts.bucket,m=k.mover,u=(k.ticks%m.time)/m.time,e=Math.max(0,1-4*Math.abs(.25-u)),g=Math.max(0,1-4*Math.abs(.75-u))
  const target={x:Math.trunc(k.x+32*(g-e)),y:512},list=W.electrobolt(o,target,this.targets(o))
  this.emit('bolt',{from:[o.x,o.y],to:list.map(q=>[q.x,q.y]),target});this.sound('poweruplightninghit')
  this.many(list,b);if(list.length>=12)this.style('Shock It to Me',b)
 }
 startSpin(b,o){
  const w={b,o,angle:this.int(360)*Math.PI/180,speed:.15,hold:40,delay:this.int(100),done:0,slot:-1}
  w.quarter=()=>{const a=w.angle;return a<Math.PI/4?0:a<3*Math.PI/4?1:a<5*Math.PI/4?2:a<7*Math.PI/4?3:0}
  this.wheel=w;this.state='spin';this.sound('powerup_luckyspin')
 }
 spin(){
  const w=this.wheel,full=2*Math.PI
  if(w.done){if(++w.done>140){this.wheel=null;this.state='shot';this.prize(w)}return}
  if(w.hold>0){w.hold--;return}
  w.angle=((w.angle-w.speed)%full+full)%full
  if(w.delay>0)w.delay--
  const slot=Math.floor(w.angle/full*40)
  if((slot-5)%10&&w.delay===0)w.speed-=(slot+4)%10===0&&slot!==w.slot?.0016:.0008
  if((slot+4)%10===0&&slot!==w.slot)this.sound('ting')
  w.slot=slot
  if(w.speed<=0){w.done=1;w.speed=0;w.prize=WHEEL[w.quarter()];this.sound('ultra2')}
 }
 prize({prize,b,o}){
  const p=this.power
  if(prize==='MagicHat'){p.MagicHat=(p.MagicHat||0)+1+(this.hat?1:0);this.hat=true;if(!b.hat)this.addHat(b);this.text('Magic Hat!',o.x,o.y,'power')}
  else if(prize==='TripleScore'){p.TripleScore=(p.TripleScore||0)+1+(this.triple?1:0);this.triple=true;this.text('Triple Score!',o.x,o.y,'power')}
  else{const pool=this.o.pool.filter(k=>k!=='LuckySpin');this.activate(pool.length?pool[this.int(pool.length)]:'Guide',b,o)}
 }
 // ---- bucket, holes, lost balls -----------------------------------------
 catch(b){
  const at={x:this.parts.bucket.x,y:this.parts.bucket.y-60},r=this.record,free=!this.o.noFreeballs,duelMiss=free&&this.duel&&!this.hits
  this.drop(b)
  if(duelMiss){this.text('Total Miss',at.x,at.y-20,'ball',{rise:0,life:200});this.text('No Free Ball',at.x,at.y,'ball',{rise:0,life:200});return}
  this.sound('freeball2');this.emit('bucket')
  const skill=b.first&&(this.hits===1||r.length===2&&r[1].at-r[0].at<20&&this.ticks-r[1].at<50)
  const counts=skill||b.first&&this.hits>0;if(counts){this.streak++;this.streaked=true}
  // a ball that flew back above y = 395 after the rim needs less than half the wait
  const wait=(b.rims>0?50:150)*(520-b.rimTop>125?.4:1)
  let name=null
  if(counts&&this.streak%10===0)name='Crazy Mad Skillz'
  else if(b.hat&&this.hits)name='Hat Trick'
  else if(b.coverHit&&this.has('Fireball'))name='Hot Stuff'
  else if(this.caught)name='Free Ball Frenzy'
  else if(b.rimAt&&this.hits&&this.ticks-b.rimAt>wait)name='Lucky Bounce'
  else if(counts&&this.streak===5)name='Mad Skillz'
  else if(skill)name='Free Ball Skills'
  if(name)this.style(name,at)
  if(this.duel)this.style('Bucket Bonus',at)
  if(b.ramp)this.style('Pyramid Pickup',at)
  else if(this.has('Pyramid')&&this.hits)this.style('Eye of the Pyramid',at)
  if(!free)return
  this.caught++
  if(!this.duel){this.balls[this.player]++;if(!name)this.text('Free Ball!',at.x,at.y+60,'ball')}
 }
 feverHole(b,h){
  const v=this.cleared&&!this.duel?100000:h.data.score/(this.duel?2:1)
  this.shotTotal+=v;this.text(num(v),h.x,h.y-50,'ball',{font:'big'});this.emit('fever',{subid:h.data.subid,value:v,x:h.x,y:h.y});this.sound('feverhit')
  if(b.spooky)this.haunt(b);else this.drop(b)
 }
 lose(b){if(b.spooky)this.haunt(b);else this.drop(b)}
 drop(b){b.gone=true;this.balllist=this.balllist.filter(q=>q!==b)}
 // Spooky Ball: back at the top with the same x and direction, at most 3 a tick
 haunt(b){
  const p=this.power;p.SpookyBall=Math.max(0,(p.SpookyBall||1)-1);if(!p.SpookyBall)b.spooky=false
  this.shape();this.sound('powerup_spooky2')
  const s=Math.hypot(b.vx,b.vy);if(s>3){b.vx=Math.fround(b.vx*3/s);b.vy=Math.fround(b.vy*3/s)}
  let vx=b.vx
  for(let i=0;i<3;i++){
   const w=this.world.clone(),q={x:b.x,y:10,vx,vy:b.vy,radius:b.radius,fire:b.fire};let found=false
   for(let n=0;n<(i?350:400)&&q.y<580&&!found;n++){w.move();P.tick(q,w.solid,o=>{if(o.peg&&!o.peg.hit)found=true})}
   b.vx=Math.fround(vx);if(found)break
   vx+=1-this.int(2000)/1000
  }
  b.y=10;b.rimAt=b.rims=0;b.still=0;b.trail=[]
 }
 // ---- slow motion and Fever ---------------------------------------------
 // `speed` is the share of a tick shown per 10 ms. The physics step itself never changes.
 get speed(){return this.slow?this.slow.rate:1}
 predict(){
  if(this.slow||this.fever||this.balllist.length>3)return
  const need=this.o.clearLevel?this.left+this.other:this.left;if(need!==1&&!(need<=(this.master==='SpaceBlast'?9:this.master==='FlowerPower'?2:0)))return
  const near=this.world.pegs.filter(q=>q.on&&!q.peg.hit&&(need===1&&(this.o.clearLevel||q.peg.colour===ORANGE)||q.peg.colour===GREEN&&this.finishes(q)))
  if(!near.length)return
  for(const b of this.balllist){
   if(b.wait)continue
   const q={x:b.x,y:b.y,vx:b.vx,vy:b.vy}
   for(let i=0;i<4;i++){q.vy+=P.GRAVITY;q.x+=q.vx;q.y+=q.vy;for(const o of near)if(touches(q.x,q.y,16,o)){this.slow={rate:.1,hold:100};this.emit('zoom');this.sound('timpaniroll');return}}
  }
 }
 finishes(q){
  if(this.o.clearLevel)return false
  const set=this.master==='SpaceBlast'?W.spaceBlast(q,this.targets(q)):this.master==='FlowerPower'?W.flowerPower(q,this.targets(q)):[]
  return this.left>0&&set.filter(o=>o.peg.colour===ORANGE).length===this.left
 }
 pace(){ // called once a tick, but the spec counts these steps in 10 ms frames, so scale by the speed
  const s=this.slow;if(!s)return
  const frames=1/s.rate
  if(this.fever){
   const calm=s.rate>=.5&&this.balllist.length&&this.balllist.every(b=>b.y>=400&&b.vx*b.vx+b.vy*b.vy<=9);if(calm)s.goal=1
   s.rate=Math.min(s.goal,s.rate+.001*frames);if(s.rate>=1)this.slow=null
   return
  }
  if(s.hold>0){s.hold-=frames;return}
  s.rate+=.02*frames;if(s.rate>=1)this.slow=null
 }
 startFever(){
  this.fever=true;this.slow={rate:.1,goal:.5,hold:0}
  for(const b of [...this.parts.rims,...this.parts.ramps,...this.parts.cover,this.parts.bucket]){
   b.on=false
   if(b.mover&&b.visible){b.mover={...b.mover,type:-11,anchor:[b.x,b.y],at:[b.x,b.y],radius:100,radius2:100,time:20,phase:0,offset:0};b.ticks=0;b.canmove=true;b.run=10}
  }
  for(const b of this.parts.fever){b.on=b.visible=true;b.playTo(.5)}
  this.sound('extremefever2');this.emit('extreme',{ultra:this.cleared&&!this.duel});this.emit('zoom')
 }
 // ---- after the shot ----------------------------------------------------
 endShot(){
  for(const [o] of this.fading||[])o.on=false
  this.fading=[]
  this.slow=null;this.state='clear';this.ticks=0
  if(this.has('Flippers'))this.flip(false)
  // once the board is won, the pegs nobody hit vanish too
  if(this.won)for(const b of this.world.pegs)if(!b.peg.hit&&b.on)this.hitQueue.push(b)
  this.vanished=0
  if(!this.fever&&this.hits&&(!this.duel||this.orangeHit)){this.text(pegsText(this.sum,0),330,150,'sum',{key:'sum'});this.text('0',330,170,'total',{key:'total'})}
  this.gap=this.hits?this.duel&&!this.orangeHit?25:50:1
 }
 clear(){ // hit pegs vanish in the order they were hit
  if(--this.gap>0)return
  const gone=this.pop()
  if(gone&&!this.fever&&(!this.duel||this.orangeHit)&&this.vanished<this.hits){
   this.vanished++;this.text(pegsText(this.sum,this.vanished),330,150,'sum',{key:'sum'});this.text(num(this.sum*this.vanished),330,170,'total',{key:'total'})
  }
  if(!gone){this.state='tally';this.ticks=0;this.startTally();return}
  this.gap=this.popGap()
 }
 startTally(){
  this.wait=this.duel?150:60;this.shown=0;this.pause=0
  if(this.triple&&this.shotTotal&&(!this.duel||this.orangeHit)){this.add(this.shotTotal*2);this.text('Triple Score!',325,120,'style')}
  const me=this.player
  if((this.duel||Number(this.o.penalty))&&!this.orangeHit&&!this.fever){
   const mod=Number(this.o.penalty)?Number(this.o.penalty)/100:-.25,base=this.o.bank?.[me]||0
   const cut=Math.floor(Math.abs(mod)*Math.max(0,this.score[me]+base)/5)*5*Math.sign(mod)
   this.shotTotal=this.styleTotal=0;this.score[me]+=cut
   this.text('No Orange',330,150,'sum',{key:'sum'});this.text(cut?num(cut):Math.round(mod*100)+'%',330,170,'total',{key:'total'});this.sound('penalty');this.penalised=cut
   return
  }
  if(!this.hits&&!this.shotTotal&&!this.caught&&!this.duel&&!this.fever&&!this.o.noFreeballs){
   const r=this.int(100),back=this.o.sureMiss?.()||r<=(this.balls[me]<1?80:60)
   if(back){this.balls[me]++;this.text('Total Miss',325,260,'ball',{rise:0,life:150});this.text('Free Ball!',325,285,'ball',{rise:0,life:150});this.sound('freeball2')}
   else{this.text('Total Miss',325,280,'ball',{rise:0,life:150});this.sound('miss')}
   return
  }
  if(this.fever){this.emit('count');this.text('0',325,205,'total',{font:'warm',key:'total'})}
  else if(this.hits){
   this.text(pegsText(this.sum,this.hits),330,150,'sum',{key:'sum'});this.text(num(this.shotTotal),330,170,'total',{key:'total'})
   if(this.styleTotal)this.text('+'+num(this.styleTotal)+' Style Points',330,200,'sum',{key:'styles',colour:'#88ff88'})
  }
 }
 tally(){
  if(this.fever&&!this.counted()){this.wait=this.ticks+60;return}
  if(this.ticks<this.wait)return
  this.emit('fly',{player:this.player})   // the totals go up to the score
  this.score[this.player]+=this.shotTotal+this.styleTotal;this.lastShot=this.shotTotal+this.styleTotal
  if(!this.won||this.o.noEndOnWin)this.count()   // on a win, the count of pegs left tells a full clear from a normal one
  const out=this.duel?this.balls.every(n=>n<1):this.balls[0]<1
  if(this.fever||this.cleared||this.won&&!this.o.noEndOnWin||out){this.state='over';this.result=this.won?'cleared':'out';this.emit('over',{result:this.result});return}
  this.turn()
 }
 // Fever: the shot score counts up in growing steps, then every unused ball is added, one each 10 ticks
 counted(){
  if(this.ticks<=120)return false
  if(this.pause>0){this.pause--;return false}
  const d=this.shotTotal-this.shown
  if(d<=0){
   if(this.balls[this.player]<1)return true
   this.balls[this.player]--;this.shotTotal+=this.duel?5000:10000;this.shown=this.shotTotal;this.pause=10;this.sound('scorecounter')
   this.text('+'+(this.duel?'5,000':'10,000'),60,250-20*Math.min(14,this.balls[this.player]),'ball',{font:'small'})
  }else{
   this.shown=Math.min(this.shotTotal,this.shown+(d<=100?10:d<=1000?100:d<=10000?200:d<=100000?1000:5000));this.sound('scorecounter')
   if(this.shown===this.shotTotal&&this.balls[this.player]>0)this.pause=20
  }
  this.text(num(this.shown),325,205,'total',{font:'warm',key:'total'})
  return false
 }
 // ---- CPU and Zen -------------------------------------------------------
 think(){
  if(this.balls[this.player]<1)return
  if(this.ticks>=(this.shotsFired?150:100)&&!this.search)this.search=new scope.NightsSearch(this,this.o.skill[this.player],undefined,149)
  const s=this.search;if(!s)return
  if(!s.done){s.step(10);if(s.done){this.goal=W.clampAim(s.angle);this.found=this.ticks}return}
  const wait=this.ticks-this.found,d=Math.atan2(Math.sin(this.goal-this.angle),Math.cos(this.goal-this.angle)),step=Math.max(.02,Math.min(.4,Math.abs(d)*.1))
  if(wait>=20)this.angle=Math.abs(d)<=step?this.goal:this.angle+Math.sign(d)*step
  if(wait>=100+s.delay-Math.trunc(s.delay/10)){this.angle=this.goal;this.fire(this.goal)}
 }
 meditate(){
  const z=this.zen
  // the game searches in one go at tick 130 and fires 50 ticks later without allowing for that wait
  if(this.ticks===2)z.search=new scope.NightsSearch(this,10,this.angle,128)
  if(z.search&&!z.search.done)z.search.step(this.ticks<126?6:500)
  if(this.ticks===130){this.text(z.search.message,325,140,'zen');this.angle=W.clampAim(z.search.angle)}
  if(this.ticks>=180){this.state='aim';this.fire(this.angle)}
 }
 cpuFlips(){
  const c=this.cpuFlip||={last:-99,up:0,flipped:false}
  if(c.up){if(this.ticks>=c.up){this.flip(false);c.up=0;c.last=this.ticks}return}
  if(this.ticks-c.last<50)return
  for(const b of this.balllist)if(b.y>360&&b.y<510&&(b.x<95||b.x>565)){
   const v=Math.trunc(b.vx*b.vx+b.vy*b.vy),first=!c.flipped
   if(this.int(100)>(v<6?first?10:2:v<11?first?20:5:first?40:10))continue
   // near the inner end of a flipper and heading for the gap, a short flip is enough
   const short=b.x<95?b.x>=55&&b.vx>.2:b.x<=605&&b.vx<-.2,r=short?100:this.int(100)
   this.flip(true);c.flipped=true;c.up=this.ticks+5+(r<10?100:r<40?50:0);return
  }
 }
}
// last point of a brick's inner side, which sizes it for the Electrobolt
function cornerOf(q){const d=q.data,e=q.edges[[1,2,5].includes(d.type)?1:(d.subdiv??2)+1];return [e.x1,e.y1]}
// distance test between a round thing and a peg
function touches(x,y,r,o){
 if(o.kind==='circle')return Math.hypot(o.x-x,o.y-y)<r+o.radius
 if(!o.box||x+r<o.box[0]||x-r>o.box[2]||y+r<o.box[1]||y-r>o.box[3])return false
 return o.edges.some(e=>{const u=e.x2-e.x1,v=e.y2-e.y1,t=Math.max(0,Math.min(1,((x-e.x1)*u+(y-e.y1)*v)/(u*u+v*v||1)));return Math.hypot(e.x1+t*u-x,e.y1+t*v-y)<r})
}
scope.NightsBoard=Board
// hidden aim help in Adventure: how few balls must be left for it to start, by failed tries (00476ca0)
const helpBalls=(tries,index)=>{if(index===0)return 6;const n=tries-(index>=5?1:0);return n>=4?3:n===3?2:n===2?1:0}
scope.NightsRules={multiplier,helpBalls,pegValue,attackNeed,TITLES,WHEEL,touches}
})(globalThis)
