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
const {List,TEXT,BIG,WARM,BONK}=scope.NightsTexts,{Panels}=scope.NightsPanels,Pieces=scope.NightsPieces,Curve=scope.NightsCurve
// what floats up when a green peg or the wheel gives a power. A name with turns is followed by how many (0046e530)
const TITLES={Guide:'Super Guide',Flippers:'Flippers',Multiball:'Multiball!',Pyramid:'Pyramid',SpookyBall:'SpookyBall!',ZenBall:'ZenBall',Fireball:'Fireball',ChainLightning:'Electrobolt'}
const turnsText=(name,n,next='')=>n<1?'':name+'\n'+(n===1||n>999?'Next Turn':(next&&next+' ')+n+' Turns')
const SOUNDS={Guide:'powerup_guide',Flippers:'powerup_flippers_4',Pyramid:'powerup_pyramid',ZenBall:'powerup_zen3',Fireball:'powerup_fireball3',ChainLightning:'powerup_lightning'}
const rand15=()=>Math.random()*32768|0   // for sparks, which change nothing in the game
// 0046b100: help that each player sees once. [text, more about it]
const TIPS={
 0:["You got the ^00FF00^ball in the bucket!^oldclr^\nThis ^00FF00^returns the ball^oldclr^ to the Ball-O-Tron!",{arrow:2,at:[20,110]}],
 1:["You got over ^FF00FF^25,000 points^oldclr^ on your last shot!\nThat earns you a ^00FF00^free ball!^oldclr^"],
 2:["If you ^00FF00^don't hit any pegs on a shot^oldclr^ then you can\nget your ball back by ^00FF00^winning a coin flip!^oldclr^"],
 3:["You have ^00FF00^4 balls left!^oldclr^",{arrow:1,at:[20,110]}],
 4:["You have ^FF8800^%d ORANGE %s^oldclr^ to go!\nClear all of the ^FF8800^orange pegs^oldclr^ to win!"],
 5:["Super Guide Tip: ^00FF00^Fine-tune^oldclr^ your shot with the ^00FF00^mouse wheel.^oldclr^"],
 8:["Use the ^00ff00^mouse cursor^oldclr^ to help aim!\nThe ball heads to ^00FF00^exactly^oldclr^ where you click.",{arrow:3,life:1500}]
}
// the level's name fades in while the pegs appear, and out when the first turn begins (00407f70)
const TITLE_IN='b+0,1,0.01,0.7,####         ~~###',TITLE_OUT='b+0,1,0.01,0.9,~###         ~####'
// the two places beside the flippers where they could never touch a peg (0046a190)
const GAPS=[[[0,448],[50,460],[92,470],[95,523],[0,530]],[[644,450],[600,455],[558,460],[555,523],[644,530]]]
const LONG=1e5   // ticks that never pass
const num=n=>n.toLocaleString('en-GB'),pegsText=(sum,n)=>num(sum)+' x '+n+(n===1?' Peg':' Pegs')
// style words with petals round them: they stay longer and swing
const PETALS=new Set(['Orange Attack','Cool Clear','Multiball Madness','Hat Trick','Hot Stuff','Free Ball Frenzy','Double Power','Kick the Bucket','Lucky Bounce','Mad Skillz','Crazy Mad Skillz','Super Long Shot','Double Long Shot'])
// Double Power has a name for each Master
const DOUBLES={Guide:'Double Guide!',Flippers:'Flip Out!',Multiball:'Triple Play!',Pyramid:'Pyramid Pileup!',SpaceBlast:'Big Bang!',SpookyBall:'Spooktacular!',ZenBall:'Zen Maniac!',FlowerPower:'Petal to the Metal!',Fireball:'Great Balls of Fire!',LuckySpin:'Spin Again!',ChainLightning:'Power Surge!'}
const WHEEL=['Random','MagicHat','TripleScore','MagicHat']

// The tube of spare balls on the left, one step a tick. balls: [place of the ball's top edge, speed], the lowest one first.
// The next turn waits until it is still, and the cannon is loaded when its top ball has gone up the pipe.
const I=Math.trunc,f32=Math.fround,TOP=130,FALL=f32(.15),BOUNCE=f32(-.35)
class Tube{
 constructor(n=0){this.spring=0;this.fill(n)}
 fill(n){
  this.landed=this.low=Math.min(n,15);this.push=0;this.balls=[]
  for(let i=0,y=this.rest();i<n;i++,y-=20)this.balls.push([y,0])
  this.still=true;this.loaded=false
 }
 // where the lowest ball sits: the pile weighs the spring down, and loading squeezes it 40 further
 rest(){const s=this.spring,y=410+this.low*3+this.push;return s<21?y+2*s:s<30?y+(30-s)*2:y}
 // balls dropped in at the top; true if the drop is heard
 add(n){const heard=(n-this.balls.length)*4+56>=0&&n<3;this.still=false;for(let i=0;i<n;i++)this.balls.push([100-20*i,0]);return heard}
 // a ball pushed in from below
 below(){this.still=false;this.balls.unshift([0,0]);this.push+=20;this.balls[0][0]=this.rest();for(const b of this.balls.slice(0,25))b[1]=-1}
 load(){if(!this.balls.length)this.loaded=true;else{this.still=false;this.spring=1}}
 tick(){
  const a=this.balls
  if(!a.length||this.still){if(this.spring){this.loaded=true;this.spring=0}return}
  if(this.push)this.push=Math.max(0,this.push-3)
  const n=Math.min(25,a.length)
  if(this.spring&&++this.spring===20)for(let i=n-1;i>=0;i--)a[i][1]=i===n-1?-15:-1.5
  const floor=this.rest(),full=Math.min(15,a.length)-(this.spring>19?1:0);let gap=false
  if(!full)this.landed=0
  const b=a[0];b[0]=f32(b[0]+b[1])
  if(b[0]>floor){b[0]=floor;b[1]=Math.abs(b[1])>=1?f32(b[1]*BOUNCE):0;this.landed=Math.max(this.landed,1)}
  else if(b[0]<floor){gap=true;b[1]=f32(b[1]+FALL)}
  for(let i=1;i<n;i++){
   const b=a[i],under=a[i-1],room=f32(under[0]-(b[1]+b[0])-20)
   if(room>=0){if(room>5)gap=true;b[1]=f32(b[1]+FALL);b[0]=f32(b[1]+b[0]);continue}
   b[0]=f32(under[0]-20)
   let hit=f32(f32(Math.abs(b[1])+Math.abs(under[1]))*.375);if(hit<1)hit=0
   b[1]=f32(Math.min(0,b[1])-hit);under[1]=f32(Math.max(0,under[1])+hit)
   if(!gap)this.landed=Math.max(this.landed,i+1)
  }
  if(full<this.landed||this.landed>0&&full-this.landed>3)this.landed=full
  if(this.spring>20&&a[a.length-1][0]<TOP||this.spring>60){
   this.spring=0;a.pop();if(a.length>=25)a[24]=[TOP,0];this.loaded=true
  }
  if(!this.push&&!this.spring)this.still=a.slice(0,25).every(b=>!b[1])
  if(this.low===this.landed)return
  if(this.low<this.landed){if(++this.low===this.landed&&full<this.low)this.landed=full}else this.low--
  this.still=false
 }
}
// ticks until the next peg vanishes, by how many are left; and the steps a score counts up in
const popGap=n=>Math.max(1,Math.min(5,8-Math.floor(n/10))),countStep=d=>d>100000?5000:d>10000?1000:d>1000?200:d>100?100:10
// a peg note is a semitone higher for each peg of the shot
const note=n=>Math.pow(2,(n-12)/12)
const lost=b=>b.y-b.radius>570||b.x-b.radius>660||b.x+b.radius<-10||b.y+b.radius<-10
class Board{
 constructor(o){
  this.o=Object.assign({orange:25,greens:true,purple:true,balls:10,duel:false,cpu:[false,false],skill:[0,0],masters:['Guide','Guide'],powerups:{},pool:[],bonuses:{},gravity:1,speed:1},o)
  this.random=this.o.random||Math.random
  this.world=new P.World(this.o.level,this.o.base)
  this.events=[];this.time=0;this.texts=new List(this.o.ruler);this.words={}   // the words on screen, and the ones it will change later
  this.duel=!!this.o.duel
  this.balls=Array.isArray(this.o.balls)?this.o.balls.slice():[this.o.balls,this.duel?this.o.balls:0]
  this.score=[0,0];this.styles=[];this.stylePoints=0;this.bucketAwards=0;this.streak=0
  this.powers=[{},{}];Object.assign(this.powers[0],this.o.powerups)
  this.player=this.duel&&this.o.first!==undefined?this.o.first:0
  this.fever=false;this.result=null;this.spareGreens=this.duel?1:0;this.greenHit=false
  this.balllist=[];this.hitQueue=[];this.angle=-Math.PI/2;this.travel=260;this.slow=null
  this.parts={rims:this.world.id('freeball').filter(b=>b.kind!=='hole'),ramps:this.world.id('bumperhole'),cover:this.world.id('freeballcover'),flippers:this.world.id('flipper'),fever:this.world.id('fever'),bucket:this.world.id('freeball').find(b=>b.kind==='hole')}
  this.hides=this.parts.rims.map(b=>[b,b.on,b.visible])
  this.panel=[0,0];this.panelWait=0;this.coin=null;this.tube=new Tube();this.loading=0
  this.meters=new Panels();this.shut=true;this.shots=[0,0];this.freed=[0,0];this.feverPoints=[0,0]   // the panels' own counters; whether the replay button is covered; shots, free balls and Fever points of each player
  for(const b of this.world.pegs)Pieces.freshPeg(b.peg)
  this.loaded={};this.aimed=null   // what the ball in the cannon carries, and the peg an Electrobolt is aimed at
  this.told={}   // what happened in the last turn that a tip explains
  this.colour();if(this.o.intro)this.open();else this.turn(true)
 }
 // ---- the start of a board (state 8 of the original) ---------------------
 open(){ // 00469890, 00469fd0
  this.state='start';this.ticks=0;this.pause=0;this.title={fade:new Curve(TITLE_IN),out:new Curve(TITLE_OUT),shown:false}
  for(const b of this.world.pegs)b.visible=false
  const n=this.balls[this.player];this.tube.fill(0);this.tube.add(n);this.loading=1
  Object.assign(this,{hits:0,sum:0,shotTotal:0,styleTotal:0,shotStart:this.left,greensHit:0,record:[]});this.shape()
 }
 // one peg a tick from tick 30 on, the ones that are not blue with a ring (00473490)
 opening(){
  if(this.ticks<30&&(typeof this.o.wait==='function'?this.o.wait():this.o.wait!==false))return   // only a board with a large picture of its own behind it waits (004089a0)
  const next=this.world.pegs.find(b=>b.on&&!b.visible)
  if(next){next.visible=true;if(next.peg.colour!==BLUE){Pieces.ring(next.peg,1);this.emit('ring',{x:next.x,y:next.y,colour:ORANGE})}}
  if(next||this.title.fade.time<this.title.fade.end){this.pause=1;return}
  if(this.duel&&!this.ruled&&this.o.rules?.()){this.ruled=true;this.emit('rules',{still:!!this.skipped});this.pause=50;this.skipped=false;return}
  if(this.o.busy?.())return   // a window is open
  if(this.pause>0){this.pause--;return}
  this.title.shown=true;this.state='ready';this.ticks=0;this.skipped=false
 }
 ready(){ // 00473740: the first turn waits until the balls have come to rest
  if(this.ticks>1&&this.tube.still&&!this.o.busy?.()){this.calmTexts();this.turn(true)}
 }
 // a click shows everything at once (004751a0)
 skipStart(){
  if(this.state!=='start')return
  this.skipped=true;for(const b of this.world.pegs)if(b.on){b.visible=true;b.peg.flash=0}
  this.title.fade.time=this.title.fade.end;this.forget('turn');this.panel=this.score.slice();this.tube.fill(this.balls[this.player])
 }
 // the help on the screen goes: at once if it has not come up yet, else it fades (004732a0)
 calmTexts(){
  const w=this.word('turn');if(w){if(w.age<0)this.texts.remove(w.id);else if(w.age<1000)w.age=1000}
  this.words.turn=0
 }
 // the title keeps its own time, and the board stands still for the first fifth of it (0040e460)
 titleTick(){
  const t=this.title;if(!t)return false
  t.fade.step();if(t.shown&&!t.out.over)t.out.step()
  if(t.out.over)this.title=null
  return t.fade.share<.2
 }
 get titleLight(){const t=this.title;return t?(t.shown?t.out:t.fade).value:0}
 // 0046b100: at most one tip a turn. `seen` says true the first time it is asked for a number
 tip(){
  const o=this.o,first=o.seen,n=o.progress??99,t=this.told;if(!first||this.duel||o.cpu[0])return
  let k=-1
  if(t.bucket&&first(0))k=0
  else if(t.points&&first(1))k=1
  else if(t.coin&&first(2))k=2
  else if(this.balls[0]===4&&first(3))k=3
  else if(o.adventure&&!n&&this.left<=10&&first(4))k=4
  else if((this.guides??this.powers[0].Guide)>1&&first(5))k=5   // as many as before this turn took one
  else if(n<10&&(t.coin&&first(7)||t.far&&first(8)))k=8
  if(k<0)return
  const [text,{arrow=0,at,life=800}={}]=TIPS[k],s=text.replace('%d',this.left).replace('%s',this.left===1?'PEG':'PEGS'),r=this.texts.ruler
  this.forget('turn')
  const w=this.text(s,...(at||[325,140]),TEXT,{vy:0,life,arrow,colour:0xffffff,appear:10,vanish:30,age:-70})
  if(at){w.x+=I(w.wide/2);w.y+=I(w.high/2)}
  if(k===8){const a=s.indexOf('^'),b=s.indexOf('^',a+1),c=s.indexOf('^',b+1);w.from=r.width(s.slice(0,a),TEXT);w.to=w.from+r.width(s.slice(b+1,c),TEXT);w.above=r.metrics(TEXT).ascent-6}
  this.words.turn=w.id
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
 // a challenge can also be over because its goal has been reached (0046bae0)
 get finished(){return this.won||!!this.o.passed?.(this)}
 get master(){return this.o.masters[this.player]}
 get power(){return this.powers[this.player]}
 has(k){return this.power[k]>0}
 emit(type,data={}){this.events.push({type,...data})}
 sound(name,rate=1,volume=1){this.emit('sound',{name,rate,volume})}
 text(s,x,y,font,o){return this.texts.add(s,x,y,font,o)}
 word(k){return this.texts.find(this.words[k])}
 forget(k){this.texts.remove(this.words[k]);this.words[k]=0}
 // ---- turns -------------------------------------------------------------
 turn(first=false){
  if(!first){
   if(this.duel){const n=1-this.player;if(this.balls[n]>0)this.player=n}
   this.streak=!this.duel&&this.streaked?this.streak:0
   if(this.hits&&this.o.purple)this.movePurple()
   if(this.greenHit&&this.spareGreens>0&&this.o.greens){this.spareGreens--;this.addGreens(1)}
   this.guides=this.powers[0].Guide
   for(const k in this.power)if(TURNS[k]||k==='SpookyBall')if(this.power[k]>0)this.power[k]--
  }
  const p=this.power
  this.triple=p.TripleScore>0;if(this.triple)p.TripleScore--
  this.hat=p.MagicHat>0;if(this.hat)p.MagicHat--
  Object.assign(this,{state:'aim',ticks:0,greenHit:false,hits:0,sum:0,shotTotal:0,styleTotal:0,caught:0,streaked:false,orangeHit:false,shotOrange:0,greensHit:0,flips:0,record:[],shotStyles:[],stuck:0,stuckNow:false,freeing:0,zen:null,search:null,cpuFlip:null,launching:0,helped:null})
  this.shotStart=this.left
  this.shape();this.emit('turn',{player:this.player})
  if(first&&!this.o.intro||this.duel&&!first)this.tube.fill(this.balls[this.player])
  this.slowable=true;this.tube.load();this.loading=1   // the cannon is empty until the top ball has gone up the pipe
  const n=this.balls[this.player]
  if(!this.fever&&n>0&&(this.duel||n<4)){
   const who=this.o.names?.[this.player]||'Player '+(this.player+1),wait=this.shotsFired&&!this.duel?80:0
   const w=this.text(this.duel?who+(n===1?"'s Last Ball!":"'s Turn"):n===1?'Last Ball!':n+' Balls Left',325+(this.duel?this.player?190:-190:0),120,WARM,{age:-wait,life:360,down:-1,vanish:30}).grow(0,5)   // 0046ae20
   if(this.duel){w.stay(15).go(I(w.x),10,20);w.vy=0;w.grow(5,4).grow(12,3).grow(21,2).grow(35,1)}else w.grow(50,1)
   this.words.turn=w.id
  }
  this.tip();this.told.bucket=this.told.points=false
 }
 shape(){
  const fl=this.has('Flippers'),py=this.has('Pyramid');if(fl&&!this.based&&!this.fever&&this.world.pegs.length)this.clearGaps()
  this.travel=fl?130:py?200:260
  if(!this.fever){
   for(const b of this.parts.ramps){const d=b.data;b.visible=py&&!!d.image;b.on=py&&d.subid!==1}
   for(const [b,on,vis] of this.hides){b.on=on&&!py;b.visible=vis&&!py}
   const cover=this.o.covered||this.has('Fireball')||this.has('SpookyBall')
   for(const b of this.parts.cover)b.on=b.visible=cover
  }
  if(!fl)this.flipTip=false;else if(!this.o.cpu[this.player]&&(this.o.flips||0)<2)this.flipTip=true   // "Click to Flip", until the player has done it twice (0046aa40)
  for(const b of this.parts.flippers){b.on=b.visible=fl;if(!fl){b.canmove=false}}
 }

 // Pegs in the corners behind the flippers go. The orange ones among them are given to other pegs (0046a190), and pegs that
 // were already hit come back as blue ones if there are too few for that. It happens once on each board
 clearGaps(){
  this.based=this.state!=='start'
  const pegs=this.world.pegs,here=b=>b.on&&b.visible;let need=0
  for(const b of pegs)if(here(b)&&inGap(b)){b.on=b.visible=false;if(!b.peg.hit&&b.peg.colour===ORANGE)need++}
  const rest=pegs.filter(b=>b.on&&!b.peg.hit&&b.peg.colour!==ORANGE)
  for(const b of pegs)if(rest.length<need&&!b.visible&&b.peg.variable&&!inGap(b)){Object.assign(b.peg,{colour:BLUE,hit:false});Pieces.freshPeg(b.peg);b.on=b.visible=true;rest.push(b)}
  for(const b of this.shuffle(rest).slice(0,need))b.peg.colour=ORANGE
  this.count()
 }
 aim(a){if(this.state==='aim'&&!this.o.cpu[this.player])this.angle=W.clampAim(a)}
 // the player's button: the ball leaves 8 ticks later
 shoot(at){
  if(this.state!=='aim'||this.loading||this.launching||this.balls[this.player]<1||this.o.cpu[this.player])return false
  if(this.has('ZenBall'))return this.fire()
  this.launching=8;this.clicked=at;this.sound('guncock')
  if(!this.has('Guide')&&(this.triple||this.o.help?.(this.balls[this.player]))){
   const s=new scope.NightsSearch(this,10,this.angle,8,this.o.helpSteps||2);s.step(1000);this.helped=W.clampAim(s.angle)
  }
  return true
 }
 fire(a=this.angle){
  if(this.state!=='aim'||this.balls[this.player]<1||this.o.cpu[this.player]&&!this.search?.done)return false
  this.angle=W.clampAim(a)
  if(this.has('ZenBall')&&!this.zen){this.state='zen';this.ticks=0;this.zen={};return true}
  this.balls[this.player]--;this.shotsFired=(this.shotsFired||0)+1;this.shots[this.player]++;this.meters.shoot(this.left)
  const b=P.launch(this.angle,P.LAUNCH*this.o.speed)
  Object.assign(b,{first:true,fire:this.has('Fireball'),bolt:this.has('ChainLightning'),spooky:this.has('SpookyBall')});if(b.fire)b.radius=P.FIRE_RADIUS
  this.dress(b);if(this.hat)this.addHat(b)
  b.sparks=this.loaded.sparks||null;this.loaded.sparks=null
  this.balllist=[b];this.state='shot';this.ticks=0;this.shotStart=this.left
  this.sound(b.fire?'fireballshoot':'cannonshot');this.emit('fire',{x:b.x,y:b.y,angle:this.angle})
  return true
 }
 dress(b){Object.assign(b,{age:0,still:0,trail:[],lastBrick:-99,slide:0,slides:0,rimAt:0,rims:0,rimTop:10000,wallAt:0,flip:false,ramp:false,coverHit:false})}
 place(b,x,y){b.x=b.px=x;b.y=b.py=y}   // put down with no memory of the last place
 // the hat trails: a quarter of the way to the ball each tick, never more than 2 below it
 followHat(b){const h=b.hat;h.y=Math.min(h.y,b.y+2);h.x+=(b.x-h.x)*.25;h.y+=(b.y-h.y)*.25;return h}
 addHat(b){b.hatAge=0;b.hat={x:b.x<=325?b.x+200:b.x-200,y:b.y-200}}
 click(){
  if(this.state==='start'){this.skipStart();return true}
  if(this.state==='done'&&this.finale&&!this.finale.over){this.finale.over=true;this.ticks=100;this.forget('turn');this.emit('hurry');return true}
  if(this.state==='shot'){
   if(this.o.progress===0&&this.o.seen&&!this.fever&&!this.has('Flippers')&&!this.o.cpu[this.player]&&!this.word('turn'))   // 00472240
    this.words.turn=this.text('You can only fire ^00FF00^one ball^oldclr^ at a time!^oldclr^',325,140,TEXT,{vy:0,colour:0xffffff,life:200,appear:10,vanish:30,panel:true}).id
   if(this.slow){this.slowable=false;if(this.slow.hold)this.slow.hold=1}   // a click ends the slow motion, and there is no more this turn
   if(this.has('Flippers')&&!this.o.cpu[this.player]){this.flip(true);this.flipTip=false;this.o.flips=(this.o.flips||0)+1;this.emit('flip')}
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
  if(this.titleTick())return
  this.time++;this.ticks++
  if(this.time&1)this.ease()
  this.world.move();this.lights()
  switch(this.state){
  case 'start':this.opening();break
  case 'ready':this.ready();break
  case 'aim':
   if(this.loading>1&&++this.loading===30)this.loading=0
   if(this.launching){if(--this.launching===0)this.fire(this.helped??this.angle)}
   else if(this.o.cpu[this.player])this.think()
   this.remind();break
  case 'zen':this.meditate();break
  case 'shot':this.shot();break
  case 'clear':this.clear();break
  case 'coin':this.coinDone();break
  case 'tally':this.tally();break
  case 'done':this.done();break
  case 'spin':this.spin();break
  }
  this.panels();if(this.coin)this.flipCoin()
 }
 panels(){
  this.texts.tick();this.countPanel();this.meters.tick({shooting:this.state==='shot',fever:this.fever,shot:this.shotTotal,left:this.left,paused:this.state==='over',shut:this.shut})
  this.tube.tick();if(this.tube.loaded){this.tube.loaded=false;this.loading=2}
 }
 // while aiming, one colour of peg flashes, and later the last few oranges are ringed
 remind(){
  const first=!this.shotsFired,{progress:n=99,newest=false}=this.o
  if(first&&this.ticks===50||!first&&this.ticks===140){
   let colour=ORANGE,times=2
   if(newest&&first&&(n===2||n>0&&n<26&&n%5===0)){colour=GREEN;times=5}
   else if(newest&&first&&n===3){colour=PURPLE;times=5}
   else{if(n<2)times=5;if(this.left>10&&(n>1||!first))colour=0}
   if(colour)for(const b of this.world.pegs)if(b.on&&!b.peg.hit&&b.peg.colour===colour)Pieces.blink(b.peg,times)
  }
  if(this.ticks===75&&this.left<7)for(const b of this.world.pegs)if(b.on&&!b.peg.hit&&b.peg.colour===ORANGE){Pieces.ring(b.peg,1);this.emit('ring',{x:b.x,y:b.y,colour:ORANGE})}
 }
 ease(){for(const id of ['rims','ramps','cover'])for(const b of [...this.parts[id],...(id==='rims'?[this.parts.bucket]:[])]){const m=b?.mover;if(m&&m.type===2&&m.radius!==this.travel)m.radius+=Math.sign(this.travel-m.radius)}}
 lights(){
  this.aimBolt()
  for(const b of this.world.pegs)if(Pieces.pegTick(b.peg,rand15))b.on=b.visible=false   // a crumbling peg goes 97 ticks after its third touch
  for(const b of this.balllist)Pieces.ballTick(b,rand15)
  this.loaded.bolt=(this.state==='aim'||this.state==='zen')&&this.balls[this.player]>0&&this.loading!==1&&this.has('ChainLightning');Pieces.ballTick(this.loaded,rand15)
 }
 // While an Electrobolt is aimed, the first peg on its way glows and sparks, and the pegs on the line from there to the
 // bucket glow, the more the nearer they are (004986d0, 0046cd10, 00477520)
 aimBolt(){
  if(!this.loaded.bolt){if(this.aimed){this.aimed=null;for(const b of this.world.pegs)b.peg.want=0}return}
  if(this.aimed?.angle!==this.angle)this.aimed={angle:this.angle,peg:this.firstPeg()}
  for(const b of this.world.pegs)b.peg.want=0
  const o=this.aimed.peg;if(!o)return
  for(const [q,v] of W.boltGlow(o,this.bucketNow(),this.targets(null)))q.peg.want=f32(v)
  o.peg.want=2
 }
 firstPeg(){ // 120 ticks of flight
  const b=P.launch(this.angle,P.LAUNCH*this.o.speed);let found=null
  for(let i=0;i<120&&!found;i++)P.tick(b,this.world.solid,o=>{if(!found&&o.peg&&!o.peg.hit)found=o},P.GRAVITY*this.o.gravity)
  return found
 }
 shot(){
  const found=[]
  for(const b of [...this.balllist]){
   if(b.wait){b.still=0;if(--b.wait)continue;this.place(b,b.to.x,b.to.y);b.to=null}else this.stuckCheck(b)
   P.tick(b,this.world.solid,o=>found.push([b,o]),P.GRAVITY*this.o.gravity)
   b.age++;if(b.slide&&!--b.slide)b.slides=0
   if(b.rimAt&&b.y<b.rimTop)b.rimTop=Math.trunc(b.y)
   if(b.hat){
    const h=this.followHat(b)
    if(++b.hatAge>10)for(const o of this.world.pegs)if(o.on&&!o.peg.hit&&touches(h.x,h.y-21,20,o))found.push([b,o,true])
   }
   for(const h of this.world.holes)if(h.on&&!b.wait&&!b.gone&&P.inHole(b,h))found.push([b,h])
  }
  for(let i=0;i<this.balllist.length;i++)for(let j=i+1;j<this.balllist.length;j++)if(!this.balllist[i].wait&&!this.balllist[j].wait)P.collide(this.balllist[i],this.balllist[j])
  this.predict();this.calmDown()
  for(const [b,o,hat] of found)if(!b.gone)this.touch(b,o,hat)
  for(const b of [...this.balllist])if(!b.wait){if(b.spooky&&b.y-b.radius>560)this.haunt(b);else if(lost(b))this.lose(b)}
  if(this.state!=='shot')return
  this.stuck++
  if(this.stuck>=1500&&(this.stuck-1500)%700===0){this.stuckNow=true;this.stuck=500}
  this.unstick()
  if(this.o.cpu[this.player]&&this.has('Flippers'))this.cpuFlips()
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
  if(!this.balllist.length||!this.stuckNow&&!this.balllist.every(b=>b.wait||b.still>=50))return
  this.stuckNow=false;for(const b of this.balllist)b.still=0
  if(this.hitQueue.length)this.freeOne();else this.balllist=this.balllist.filter(b=>b.wait)
 }
 freeOne(){
  this.pop();this.stuck=Math.min(this.stuck,500);for(const b of this.balllist)b.still=0
  this.freeing=this.hitQueue.length?popGap(this.hitQueue.length):0
 }
 pop(){const o=this.hitQueue.shift();if(o&&(o.on||o.visible)){o.visible=false;if(this.state==='shot'&&o.on)(this.fading||=[]).push([o,4]);else o.on=false;this.emit('pop',{x:o.x,y:o.y});this.sound('pegpop',.9+Math.random()*.2,.5)}return o}
 touch(b,o,hat=false){
  if(o.data.logic==='movetoggle'&&!hat)o.canmove=!o.canmove
  if(o.peg){this.hit(b,o,false,hat);return}
  switch(o.id){
  case 'flipper':b.still=0;if(!b.flip){b.flip=true;this.sound('flipperbounce')}if(this.stuck>500)this.stuck=500;return
  case 'wall':if(!b.wallAt)b.wallAt=this.ticks;return
  case 'freeballcover':
   if(b.fire)this.sound('fireballbounce');if(b.fire&&!b.coverHit){b.coverHit=true;if(!this.o.covered)for(const c of this.parts.cover)c.on=c.visible=false}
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
   const t=o.data.target.position,wait=o.data.outdelay||0;if(wait>0){b.to={x:t[0],y:t[1]};b.wait=wait}else this.place(b,t[0],t[1])
   this.emit('portal',{x:o.x,y:o.y,tx:t[0],ty:t[1]});this.sound('flip')
  }else if(o.data.sound===4&&(!b.bumped||this.ticks-b.bumped>5)){b.bumped=this.ticks;this.sound('xbump_mod2')}
 }
 // ---- pegs --------------------------------------------------------------
 hit(b,o,indirect=false,hat=false){
  const p=o.peg;p.touches=p.touches||0;if(p.touches<3)p.touches++
  // bricks hit within 20 ticks of each other keep a slide going; slower balls get longer
  if(!indirect&&!hat&&o.kind==='brick'){
   if(this.ticks-b.lastBrick<20){const s=Math.hypot(b.vx,b.vy);b.slide=7+(s>10?0:Math.trunc((10-s)/2))}
   b.lastBrick=this.ticks
  }
  if(p.hit)return
  if(b.fire&&!hat)o.on=false
  if(!indirect){
   if(b.first&&!hat){
    if(!this.hits&&this.clicked&&Math.hypot(this.clicked[0]-o.x,this.clicked[1]-o.y)>60)this.told.far=true   // not where the player clicked
    this.distance(b,o)
   }
   if(b.flip&&!hat){b.flip=false;if(++this.flips===4)this.style('Flipper Maniac',b)}
   if(b.slide>0){b.slides++;if(b.slides===12)this.style('Extreme Slide',b);else if(b.slides===16||b.slides===20)this.emit('slide',{n:b.slides})}
  }
  this.stuck=Math.min(this.stuck,1000)
  p.hit=true;p.at=this.time;p.lit=1;Pieces.ring(p,p.colour-1);this.hitQueue.push(o)
  const mult=multiplier(this.left,this.o.clearLevel)
  if(p.colour===ORANGE){this.orangeHit=true;this.left--;if(++this.shotOrange===attackNeed(this.left+this.shotOrange))this.style('Orange Attack',b)}
  else this.other--
  const now=multiplier(this.left,this.o.clearLevel);if(now!==mult&&now<100)this.meters.multiplied()
  if(this.cleared&&!this.duel&&this.record.length>1&&this.record.some(r=>r.colour===ORANGE))this.style('Cool Clear',b)
  if(this.fever&&this.cleared&&!this.duel)this.emit('ultra')
  const value=pegValue(p.colour,mult)
  this.sum+=value;this.add(value*this.hits+this.sum);this.hits++   // added on top, so points from a Fever hole stay (004708b4)
  this.emit('peg',{x:o.x,y:o.y,value,colour:p.colour,fever:this.fever})
  const w=this.text(String(value),o.x,o.y+(o.radius||0),this.fever?TEXT:undefined,{vy:0,life:50,down:-1,vanish:10});if(this.fever)w.grow(0,.2).grow(10,1.6).grow(12,1.3)
  if(p.colour===PURPLE){this.text('Point Boost!',o.x,o.y,undefined,{vy:-.5,colour:0xff88ff,age:-35,vanish:10});this.sound('aah')}
  // from 25,000 points the note changes, and from 75,000 it is one sound without a tune
  if(!indirect)this.shotTotal<75000?this.sound(this.shotTotal<25000?'peghit':'peghit_plus4b',note(this.hits)):this.sound('peghit_plus_mega9')
  const last=!this.fever&&this.won
  if(last&&this.balllist.length===2)this.style('Multiball Madness',b)
  else if(last&&b.rimAt&&!hat)this.style('Kick the Bucket',b)
  if(last){this.sound('cymbal');this.startFever()}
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
  if(this.finished)return
  THRESHOLDS.forEach((t,i)=>{
   if(before>=t||this.shotTotal<t)return
   this.meters.won(this.shotTotal);if(!i)this.told.points=true
   if(this.duel)this.style('Mega Shot Bonus',{x:100,y:88})
   else if(!this.o.noFreeballs)this.addBall()
   if(!this.o.noFreeballs)this.freed[this.player]++   // 0046830a
   if(!this.o.noFreeballs)this.sound(['extraball','extraball2','extraball3'][i])
  })
 }
 style(name,at){
  const value=this.o.bonuses[name];if(!value)return
  let v=value[this.duel?1:0]
  if(name==='Bucket Bonus')v*=++this.bucketAwards
  this.styles.push(name);this.shotStyles.push(name);this.stylePoints+=v;this.styleTotal+=v
  // words within 20 units and 20 ticks of the last ones move 50 up and 50 towards the middle each time
  const w=this.styleAt;let {x,y}=at;if(at.vx!==undefined)y-=10   // over the ball (0046fda0)
  if(w&&this.ticks-w.at<20&&Math.abs(w.x-x)<20&&Math.abs(w.y-y)<20){w.n++;y-=50*w.n;x+=(w.x>325?-50:50)*w.n;w.at=this.ticks}else this.styleAt={x,y,n:0,at:this.ticks}
  const petals=PETALS.has(name);let age=0
  for(const [s,font] of [[name==='Double Power'?DOUBLES[this.master]||'Double Power!':name+'!',TEXT],['+'+(v<10000?v:num(v)),undefined]]){
   if(s==='+0')break
   const w=this.text(s,x,y,font,{vy:0,layer:2,life:petals?250:200,age,vanish:150,colour:0x80ff80,...petals?{spin:.3,calm:10}:{}}).grow(0,.5).grow(10,2).grow(30,1)
   y+=I(w.high/2)+5;age-=15
  }
  this.sound('gapbonus1')
  this.emit('style',{name,x,y})
 }
 // ---- powers ------------------------------------------------------------
 activate(k,b,o,spun=false){
  this.emit('power',{power:k})
  const p=this.power
  if(k==='Pyramid'&&!this.fever)this.emit('pyramid',{x:o.x,y:o.y})
  const had=p[k]||0,next=(had||1)+(k==='Guide'?2:0),title=k==='Flippers'||k==='Pyramid'?turnsText(TITLES[k],had+TURNS[k][1]):TURNS[k]?turnsText(TITLES[k],next,'Next'):k==='SpookyBall'||spun?TITLES[k]:null
  if(title&&(!this.fever||spun))this.text(title,o.x,o.y-(this.greensHit===2&&!spun?40:0),undefined,{vy:-.5,colour:0x88ff88,age:-35,vanish:10,life:150})
  if(TURNS[k]){p[k]=had+TURNS[k][had>0?1:0];if(k==='Flippers'||k==='Pyramid')this.shape();this.sound(SOUNDS[k]);return}
  switch(k){
  case 'Multiball':{
   const d=o.x-b.x||(this.int(2)?1:-1),n={x:o.x,y:o.y,vx:d<0?-.75:.75,vy:-3.5,radius:P.BALL_RADIUS,first:false,fire:false,bolt:false,spooky:false}
   this.dress(n);if(b.hat)this.addHat(n)
   const second=this.fever&&this.balllist.length===1;this.balllist.push(n)
   if(second)this.style('Multiball Madness',b);else this.sound('powerup_multiball');break
  }
  case 'SpaceBlast':{
   // a green lit by the blast goes off too, up to 50 ticks later in the picture; the last of them to finish shakes the board most
   this.blasts=(this.blasts||0)+1;this.emit('blast',{x:o.x,y:o.y,wait:Math.min(50,this.blasts*30-30)})
   this.many(W.spaceBlast(o,this.targets(o)),b)
   const more=this.blasts>1;if(more)this.chained=true
   this.emit('shake',{ticks:this.chained?50:20});if(more)this.sound('explode',Math.pow(2,-2));else this.sound('powerup_spaceblast')
   if(--this.blasts===0)this.chained=false
  }break
  case 'FlowerPower':for(const q of W.flowerPower(o,this.targets(o))){this.sound('peghit',note(this.hits));this.hit(b,q,true);this.emit('flower',{x:q.x,y:q.y})}this.sound('powerup_flowerpower2');break
  case 'SpookyBall':this.emit('spooky',{x:o.x,y:o.y,stay:!b.spooky&&!b.haunted});b.spooky=true;p.SpookyBall=(p.SpookyBall||0)+1;this.shape();this.sound(p.SpookyBall>1?'powerup_spooky2':b.haunted?'powerup_spooky3':'powerup_spooky1');break
  case 'LuckySpin':this.startSpin(b,o);break
  }
 }
 targets(skip){return this.world.pegs.filter(q=>q!==skip&&q.on&&!q.peg.hit).map(q=>({id:q,x:q.x,y:q.y,colour:q.peg.colour,pieces:q.kind==='brick'?q.edges.map(e=>[e.x1,e.y1]):null,corner:q.kind==='brick'?cornerOf(q):null}))}
 many(list,b){for(const q of list)this.hit(b,q,true)}
 bucketNow(){const k=this.parts.bucket,m=k.mover,u=(k.ticks%m.time)/m.time,e=Math.max(0,1-4*Math.abs(.25-u)),g=Math.max(0,1-4*Math.abs(.75-u));return {x:Math.trunc(k.x+32*(g-e)),y:512}}
 zap(b,o){
  const target=this.bucketNow(),list=W.electrobolt(o,target,this.targets(o))
  this.emit('bolt',{from:[o.x,o.y],to:list.map(q=>[q.x,q.y]),target,fire:b.fire});this.sound('poweruplightninghit')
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
  const p=this.power;this.sound(prize==='MagicHat'?'freeball2':prize==='TripleScore'?'aah':'ting')
  if(prize==='MagicHat'){p.MagicHat=(p.MagicHat||0)+1+(this.hat?1:0);this.hat=true;if(!b.hat)this.addHat(b);this.text(turnsText('Magic Hat!',p.MagicHat+1),o.x,o.y)}
  else if(prize==='TripleScore'){p.TripleScore=(p.TripleScore||0)+1+(this.triple?1:0);this.triple=true;this.text(turnsText('Score Tripler',p.TripleScore+1),o.x,o.y)}
  else{const pool=this.o.pool.filter(k=>k!=='LuckySpin');this.activate(pool.length?pool[this.int(pool.length)]:'Guide',b,o,true)}
 }
 // ---- bucket, holes, lost balls -----------------------------------------
 catch(b){
  const at={x:this.parts.bucket.x,y:this.parts.bucket.y-60},r=this.record,free=!this.o.noFreeballs,duelMiss=free&&this.duel&&!this.hits
  this.emit('sink',{...flying(b),hole:'bucket'});this.drop(b)
  if(duelMiss){this.bucketText('Total Miss\nNo Free Ball',undefined,20);return}
  this.forget('free')
  this.emit('bucket')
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
  this.told.bucket=true;this.caught++;this.freed[this.player]++;if(!name&&!this.duel)this.sound('freeball2')   // a style shot has its own sound
  if(!this.duel){this.addBall();if(!name)this.words.free=this.bucketText('Free Ball!',TEXT,0).id}
 }
 bucketText(s,font,up){const k=this.parts.bucket;return this.text(s,k.x,k.y-up,font,{vy:-1,layer:-1,vanish:10}).grow(0,.2).grow(10,1).follow(k)}   // it stays with the bucket
 feverHole(b,h){
  const v=this.cleared&&!this.duel?100000:h.data.score/(this.duel?2:1)
  this.shotTotal+=v;this.emit('fever',{subid:h.data.subid,value:v,x:h.x,y:h.y});this.sound('feverhit')
  this.emit('sink',{...flying(b),hole:{x:h.x,y:h.y}});if(b.spooky)this.haunt(b);else this.drop(b)
 }
 lose(b){if(b.spooky)this.haunt(b);else this.drop(b)}
 drop(b){if(b.hat)this.emit('hatoff',{x:b.hat.x,y:b.hat.y,vx:b.vx,vy:b.vy});b.gone=true;this.balllist=this.balllist.filter(q=>q!==b)}
 // Spooky Ball: back at the top with the same x and direction, at most 3 a tick
 haunt(b){
  const p=this.power;this.sound(b.haunted?'powerup_spooky4':p.SpookyBall===2?'powerup_spooky3':'powerup_spooky2');b.haunted=true
  p.SpookyBall=Math.max(0,(p.SpookyBall||1)-1);if(!p.SpookyBall)b.spooky=false
  this.shape()
  const s=Math.hypot(b.vx,b.vy);if(s>3){b.vx=f32(b.vx*3/s);b.vy=f32(b.vy*3/s)}
  // three test flights over a still board; the last two bend the speed by up to 1. With no new peg in reach the speed stays
  for(let i=0;i<3;i++){
   const vx=i?f32(b.vx+1-this.int(2000)/1000):b.vx,q={x:b.x,y:10,vx,vy:b.vy,radius:b.radius,fire:b.fire};let found=false
   for(let n=0;n<(i?350:400)&&!found;n++){P.tick(q,this.world.solid,o=>{if(o.peg&&!o.peg.hit)found=true});if(q.y>580)break}
   if(found){b.vx=vx;break}
  }
  this.place(b,b.x,10);this.emit('wing',{x:b.x,y:10});b.rimAt=b.rims=0;b.still=0;b.trail=[]
 }
 // ---- slow motion and Fever ---------------------------------------------
 // The board's clock (0040e2c0) runs once every 10 ms. In slow motion only some of those frames move the board: `rate` of 1,000
 // is added each time, and a tick happens when 1,000 is reached. The physics step itself never changes.
 slowDown(){this.slow={rate:100,part:0,hold:0,rising:false,goal:0};this.emit('zoom')}
 clock(){ // true when this frame moves the board
  const s=this.slow;if(!s)return true
  s.part+=s.rate;const whole=s.part>=1000;s.part%=1000
  if(!s.rising){if(s.hold>0&&--s.hold===0)s.rising=true}
  else{s.rate+=20;if(s.rate>=900&&s.rate<920&&this.slowable)this.sound('sigh');if(s.rate>=1000){this.slow=null;return true}}
  if(s.goal){
   if(s.rate!==s.goal)s.rate+=s.goal<s.rate?-1:1
   if(s.rate===s.goal)s.goal=0
   if(s.rate>=1000){this.slow=null;return true}
  }
  return whole
 }
 // One 10 ms frame. The panel and the tube of balls keep their own time during slow motion.
 frame(){const whole=this.clock();if(whole)this.tick();else this.panels();return whole}
 // how far the picture is between two ticks
 get part(){return this.slow?this.slow.part/1000:1}
 // Near the last peg the game flies a copy of each ball 4 ticks ahead (0040de20, 0040dac0)
 predict(){
  if(!this.slowable||this.balllist.length>3||!this.nearEnd())return
  const near=this.lastPegs();if(!near.length)return
  for(const b of this.balllist)if(!b.wait&&!b.gone&&!lost(b)&&this.lastPegAhead(b,near)){
   if(!this.slow){this.slowDown();this.slow.hold=100;this.sound('timpaniroll')}
   return
  }
 }
 // few enough pegs left to look for the end at all (0040dec1)
 nearEnd(){
  const all=!!this.o.clearLevel,left=all?this.left+this.other:this.left
  return left===1||this.master==='FlowerPower'&&left<=(all?3:2)||this.master==='SpaceBlast'&&left<=5
 }
 // the pegs that would win the board: the last one, or a green whose Space Blast or Flower Power would light all that are left
 lastPegs(){
  const all=!!this.o.clearLevel,left=all?this.left+this.other:this.left,blast=this.master==='SpaceBlast',flower=this.master==='FlowerPower'
  const open=this.world.pegs.filter(q=>q.on&&!q.peg.hit),orange=open.filter(q=>q.peg.colour===ORANGE),want=all?open:orange
  const out=left===1?(orange.length?orange:want).slice(0,1):[]
  if(blast||flower)for(const g of open)if(g.peg.colour===GREEN&&(blast?want.every(q=>(q.x-g.x)**2+(q.y-g.y)**2<=10000):all?this.left+1===left:this.left<3))out.push(g)
  return out
 }
 lastPegAhead(b,near){
  const q={x:b.x,y:b.y,vx:b.vx,vy:b.vy,radius:b.radius,fire:b.fire}
  for(let i=0;i<4;i++){
   P.tick(q,this.world.solid,null,P.GRAVITY*this.o.gravity);if(q.y>580)break
   if(near.some(o=>P.willHit(q,o,10)))return true
  }
  return false
 }
 // Fever holds half speed until every ball is slow and near the bottom, then eases back to full speed (00471620)
 calmDown(){
  const s=this.slow
  if(this.fever&&s&&!s.goal&&this.balllist.every(b=>lost(b)||b.y>=400&&b.vx*b.vx+b.vy*b.vy<=9))s.goal=1000
 }
 startFever(){
  this.fever=true;this.meters.startFever()
  if(this.slowable){this.slowDown();this.slow.goal=500;this.slow.hold=10000}
  for(const b of [...this.parts.rims,...this.parts.ramps,...this.parts.cover,this.parts.bucket]){
   b.on=false
   if(b.mover&&b.visible){b.mover={...b.mover,type:-11,anchor:[b.x,b.y],at:[b.x,b.y],radius:100,radius2:100,time:20,phase:0,offset:0};b.ticks=0;b.canmove=true;b.run=10}
  }
  for(const b of this.parts.fever){b.on=b.visible=true;b.playTo(.5)}
  this.emit('extreme',{ultra:this.cleared&&!this.duel})
 }
 // ---- after the shot ----------------------------------------------------
 endShot(){
  for(const [o] of this.fading||[])o.on=false
  this.fading=[]
  this.slow=null;this.state='clear';this.ticks=0;this.meters.count()
  if(this.has('Flippers'))this.flip(false)
  // once the board is won, the pegs nobody hit vanish too
  if(this.finished)for(const b of this.world.pegs)if(!b.peg.hit&&b.on)this.hitQueue.push(b)
  // pegs already taken away to free a stuck ball are counted first, without a peg (00474a60)
  this.ghosts=this.noOrange?0:Math.max(0,this.hits-this.hitQueue.length);this.vanished=this.noOrange?this.hits-this.hitQueue.length:0
  this.tripling=0;this.shown=0;this.pause=0;this.styled=this.fever||this.noOrange?0:this.styleTotal
  if(this.hits)this.gap=this.noOrange?25:50
  else{this.gap=this.freeing;this.freeing=0}
  this.forget('sum');this.forget('turn')
  if(!this.fever&&(this.hits||this.duel)){   // 00474c6c
   const no=this.noOrange,o={vy:0,down:-1,life:LONG,appear:20,age:no?-1000:0},cut=Number(this.o.penalty)
   this.words.sum=this.text(no?'No Orange':num(this.sum)+' x Pegs\n',330,150,TEXT,o).id;this.words.total=this.text(no?cut?cut+'%':'-25%':'',330,170,BIG,o).id
   this.stylesText(330,200)
  }
 }
 stylesText(x,y){if(this.styleTotal>0&&!(this.duel&&!this.orangeHit))this.words.styles=this.text('+'+num(this.styleTotal)+' Style Points',x,y,TEXT,{vy:0,down:-1,life:LONG,appear:20,age:-10000,colour:0x88ff88}).id}   // 004755d0
 // a Duel, or a challenge that asks for it, takes points off a shot without an orange peg
 get noOrange(){return !this.orangeHit&&(this.duel||!!Number(this.o.penalty))}
 addBall(){this.balls[this.player]++;if(this.tube.add(1))this.sound('ball_add')}
 clear(){ // hit pegs vanish in the order they were hit, then the shot is counted (00475b90)
  if(this.gap&&--this.gap===0)this.popNext()
  if(this.fever&&this.counting()||this.gap)return
  if(this.triple&&!this.tripling&&(!this.duel||this.orangeHit))this.tripling=1
  if(this.tripling&&this.tripling<125){
   if(++this.tripling===75&&(this.sum||this.fever)){
    this.add(this.shotTotal*2);this.shown=this.shotTotal
    this.word('sum')?.set('Score Tripled!');this.word('total')?.set(num(this.shotTotal))
   }
   return
  }
  this.settle()
 }
 popNext(){ // 00471ca0
  if(!this.hitQueue.length&&this.ghosts<1)return
  let left
  if(this.ghosts>0)left=this.hitQueue.length+this.ghosts--
  else{this.pop();left=this.hitQueue.length}
  if(left>0)this.gap=popGap(left)
  this.vanished++
  if(this.noOrange)for(const k of ['sum','total','styles']){const w=this.word(k);if(w)w.age=-1000}
  if(this.fever||this.noOrange)return
  const n=Math.max(1,this.orangeHit?Math.min(this.hits,this.vanished):this.hits-this.hitQueue.length-this.ghosts)
  this.word('sum')?.set(pegsText(this.sum,n));this.word('total')?.set(num(this.sum*n+Math.max(0,this.shotTotal-this.sum*this.hits)))   // extra points, as from a triple bonus, are in it from the first peg
 }
 settle(){ // the shot's points go to the score, or a shot that did nothing starts the coin flip
  this.meters.settle()
  const me=this.player;let wait=0
  if(this.noOrange){
   const share=Number(this.o.penalty)?Number(this.o.penalty)/100:-.25,cut=Math.floor(Math.abs(share)*this.score[me]/5)*5*Math.sign(share)
   this.shotTotal=this.styleTotal=0;this.score[me]=Math.max(0,this.score[me]+cut);if(this.hits)wait=30
   for(const k of ['sum','total']){const w=this.word(k);if(w)w.age=-wait}
   this.sound('penalty');this.penalised=cut
  }else if(this.shotTotal<1&&!this.hits&&!this.duel&&!this.caught&&!this.o.noFreeballs){
   // decided now, shown by the coin: 61 in 100, or 81 with no ball left (00476250)
   const roll=this.int(100),win=!!(this.o.sureMiss?.()||roll<=(this.balls[me]<1?80:60))
   this.coin={age:0,angle:this.int(360),win};this.state='coin';this.ticks=0;this.told.coin=true;this.sound('coin_spin');return
  }
  const total=this.shotTotal+this.styleTotal;this.score[me]+=total;this.lastShot=total;if(this.fever)this.feverPoints[me]=this.shotTotal
  // the total goes up to the score after a while and shrinks on the way, the style points with it; the score then counts to it
  const sums=this.word('total'),styles=this.word('styles'),x=me?530:170
  if(sums){
   const hold=styles?130:100,end=hold+Math.max(0,sums.age);sums.stay(hold).go(x,-60,10).grow(end,1).grow(end+10,.5);sums.life=end+10
   this.panelWait=Math.max(this.panelWait,sums.life-sums.age);const top=this.word('sum');if(top)top.life=hold+Math.max(0,top.age)
   if(styles){styles.age=-20;styles.stay(hold-20).go(x,-60,10).grow(hold-20,1).grow(hold-10,.5);styles.life=hold-10}
  }
  this.state='tally';this.ticks=0
 }
 tally(){ // 004763d0: the next turn waits until the tube of balls is still
  if(this.duel&&this.ticks<150||!this.tube.still)return
  if(!this.won)this.count()   // on a win, the count of pegs left tells a full clear from a normal one
  this.next(this.fever||this.cleared||this.finished)
 }
 next(end=false){
  if(end||(this.duel?this.balls.every(n=>n<1):this.balls[0]<1)){this.state='done';this.ticks=0;this.finish()}else this.turn()
 }
 // a ribbon or a badge for the board, which stays until a click (0046be60, 0046bfa0). `prize`: 0 a new trophy, 1 an Ace Score, 2 all pegs, 3 both
 finish(){
  const kind=this.o.prize?.(this);if(!(kind>=0))return
  this.finale={kind,age:0};this.emit('finale',{kind})
  this.prizeText()
 }
 prizeText(){this.forget('turn');this.words.turn=this.text('Click to Continue',325,440,TEXT,{vy:0,layer:2,life:0,appear:30,age:-300}).id}
 done(){ // the end screen waits for the score to finish counting
  const f=this.finale;if(f){if(++f.age===130)this.sound('ting');if(f.age===160)this.sound('applause');if(!f.over){this.ticks=0;return}}
  if(this.panel.some((n,i)=>n!==this.score[i]))this.ticks=0
  if(this.ticks<=100)return
  this.state='over';this.result=this.won?'cleared':'out';this.emit('over',{result:this.result})
 }
 // the coin turns 9 degrees a tick, never quite edge on; from tick 101 it stops at the first right side up (0045b4b0)
 flipCoin(){
  const c=this.coin;if(++c.age>250){this.coin=null;return}
  if(c.angle<0)return
  const was=c.angle;c.angle=(was+9)%360
  if(c.angle>=88&&c.angle<=92)c.angle=93;else if(c.angle>=268&&c.angle<=272)c.angle=273
  if(c.age>100&&(c.win?c.angle<was:was<=180&&c.angle>=180))c.angle=-c.age
 }
 coinDone(){ // 004762c0
  if(this.coin&&this.coin.angle>=0)return
  if(this.coin.win){this.sound('freeball2');this.addBall();this.state='tally';this.ticks=0}
  else{this.sound('coin_freeball_denied');this.count();this.next()}
 }
 // the score on the panel catches up in steps (004665d0)
 countPanel(){
  if(this.panelWait){this.panelWait--;return}
  for(const i of [0,1]){
   const d=this.score[i]-this.panel[i],n=Math.abs(d);if(!d)continue
   let step=d>0&&this.state==='done'?5000:countStep(n)
   if(d<0&&n>100000)step+=1000   // counting down takes both of the largest steps
   this.panel[i]+=Math.sign(d)*Math.min(n,step)
  }
 }
 // Fever: the shot score counts up in growing steps, then every unused ball is added, one each 10 ticks (004758b0).
 // True while it is still busy
 counting(){
  if(this.ticks<2){if(this.hitQueue.length)this.ticks=0;else{this.ticks=2;this.emit('count');this.sound('rainbow')}return true}
  if(this.ticks<=120){if(this.ticks===70){this.emit('centre');this.showShot()}return true}
  if(this.pause>0){this.pause--;return true}
  if(this.shown>=this.shotTotal)return this.countBall()
  this.shown=Math.min(this.shotTotal,this.shown+countStep(this.shotTotal-this.shown));this.sound('scorecounter')
  this.showCount()
  if(this.shown===this.shotTotal&&this.tube.balls.length&&!this.o.shared)this.pause=20
  return true
 }
 showShot(){const o={vy:0,down:-1,life:LONG};this.styled=this.styleTotal;this.words.sum=this.text('',325,175,WARM,o).grow(0,5).grow(30,1).id;this.words.total=this.text('',325,205,WARM,o).id;this.stylesText(325,290)}   // 00475720
 showCount(){const w=this.word('total');if(w){w.set(num(this.shown));w.font=BONK}}
 countBall(){ // 00475350
  const n=this.tube.balls.length-1;if(n<0||this.o.shared)return false   // balls that go on to the challenge's next board are not cashed in
  if(n<25)this.text('+'+(this.duel?'5,000':'10,000'),-35,I(this.tube.balls.at(-1)[0])-40,undefined,{vy:-1,vanish:10})
  this.balls[this.player]=n;this.tube.fill(n);this.shotTotal+=this.duel?5000:10000;this.shown=this.shotTotal;this.pause=10;this.cashed=(this.cashed||0)+1;this.sound('scorecounter',Math.pow(2,this.cashed/12))
  this.showCount()
  return true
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
  if(this.ticks===1){this.sound('gong',Math.pow(2,5/12));this.text('Divining Best Shot...',325,140,TEXT,{appear:10,vanish:10,life:120,layer:3})}
  if(this.ticks===2)z.search=new scope.NightsSearch(this,10,this.angle,128)
  if(z.search&&!z.search.done)z.search.step(this.ticks<126?6:500)
  if(this.ticks===130){
   this.sound('gong')
   this.text(z.search.message,325,140,TEXT,{appear:10,vanish:10,layer:3});this.angle=W.clampAim(z.search.angle)
   const m=P.muzzle(this.angle);this.emit('gather',{x:m.x+24*Math.cos(this.angle),y:m.y-24*Math.sin(this.angle)})
  }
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
// 0046a0f0. The game leaves other shapes than pegs and bricks alone
const inside=(P,x,y)=>{let n=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [a,b]=P[i],[c,d]=P[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)n=!n}return n}
const inGap=b=>b.data?.unkc8===1||b.data?.unkc8!==2&&b.y>=400&&(b.x<150&&inside(GAPS[0],b.x,b.y)||b.x>500&&inside(GAPS[1],b.x,b.y))
// last point of a brick's inner side, which sizes it for the Electrobolt
function cornerOf(q){const d=q.data,e=q.edges[[1,2,5].includes(d.type)?1:(d.subdiv??2)+1];return [e.x1,e.y1]}
const flying=b=>({x:b.x,y:b.y,vx:b.vx,vy:b.vy,fire:b.fire,hat:b.hat?{x:b.hat.x,y:b.hat.y}:null})
// distance test between a round thing and a peg
function touches(x,y,r,o){
 if(o.kind==='circle')return Math.hypot(o.x-x,o.y-y)<r+o.radius
 if(!o.box||x+r<o.box[0]||x-r>o.box[2]||y+r<o.box[1]||y-r>o.box[3])return false
 return o.edges.some(e=>{const u=e.x2-e.x1,v=e.y2-e.y1,t=Math.max(0,Math.min(1,((x-e.x1)*u+(y-e.y1)*v)/(u*u+v*v||1)));return Math.hypot(e.x1+t*u-x,e.y1+t*v-y)<r})
}
scope.NightsBoard=Board
scope.NightsTube=Tube
// hidden aim help in Adventure: how few balls must be left for it to start, by failed tries (00476ca0)
const helpBalls=(tries,index)=>{if(index===0)return 6;const n=tries-(index>=5?1:0);return n>=4?3:n===3?2:n===2?1:0}
// where the level's name is drawn, by the size of its picture (0040fac0)
const titleAt=(w,h)=>['TITLE',325-I(w/2),140+I(h/2)]
// Whether the goals of a challenge are met (004063b0, 00409ed0). `now` asks in the middle of a board, where NoEndOnWin makes it play on; the
// points only count on the last board, and have to be more than ScoreReq and less than ScoreCeil. o: {ahead, anyway: NoForceWin, playOn: NoEndOnWin,
// now, last, score, ceil, points, shots: style shots still wanted, kinds, wantKinds, style, wantStyle}
const goalsMet=o=>{
 if(!o.ahead&&(!o.anyway||o.now&&o.playOn))return false
 if(o.last&&(o.ceil>0&&o.score>=o.ceil||o.points>0&&o.score<=o.points))return false
 return !(o.shots>0)&&o.kinds>=(o.wantKinds||0)&&o.style>=(o.wantStyle||0)
}
// Which window follows a board (004064c0). o: {mode, won, last, together: points go on from board to board, lives}
const endKind=o=>o.mode==='Adventure'?o.won?0:2:o.mode!=='Challenge'?1:o.together&&!o.last?4:o.won?o.last?6:5:o.lives>1?3:2
// which prize (0046be60). o: {kind, mode, ace, score, full, ahead}, the kind of window that follows as in engine/dialog.js
const prizeFor=o=>{
 if(o.kind===6)return 0
 if(o.kind>1||o.mode==='Challenge'||o.mode==='Zen')return -1
 return o.mode!=='Duel'&&o.ahead&&o.score>=o.ace?o.full?3:1:o.full?2:-1
}
scope.NightsRules={titleAt,prizeFor,goalsMet,endKind,multiplier,helpBalls,pegValue,attackNeed,TITLES,WHEEL,touches}
})(globalThis)
