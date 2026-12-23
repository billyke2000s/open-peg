// Rules of the Nights engine on made-up boards. Needs no game files and no browser: npm run nights
// It tests the engine against docs/nights-spec, not against the Windows game; tools/nights does that.
const test=require('node:test'),assert=require('node:assert/strict')
for(const f of ['physics','powers','texts','effects','pieces','bricks','panels','curves','game','cpu'])require('../engine/'+f+'.js')
const {NightsPhysics:P,NightsPowers:W,NightsBoard:Board,NightsRules:R}=globalThis

// ---- made-up boards ------------------------------------------------------
const peg=(x,y,type=1,variable=true)=>({kind:'circle',position:[x,y],radius:10,visible:true,collidable:true,canmove:true,peg:{type,variable}})
const wall=(x,y,points)=>({kind:'poly',position:[x,y],points,visible:true,collidable:true,canmove:true})
const box=(x,y,w,h)=>wall(x,y,[[-w/2,-h/2],[-w/2,h/2],[w/2,h/2],[w/2,-h/2],[-w/2,-h/2]])
const hole=(id,x,y,w,h)=>({kind:'hole',id,position:[x,y],width:w,height:h,visible:true,collidable:true,canmove:true})
const seeded=(a=7)=>()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const grid=(n=60)=>Array.from({length:n},(_,i)=>peg(60+(i%12)*48,180+Math.floor(i/12)*55))
const bucket=()=>({...hole('freeball',326,556,130,20),mover:{type:2,anchor:[326,556],time:600,radius:260,phase:.25,position:[326,556]}})
const make=(level=grid(),o={})=>new Board({level,base:[bucket()],random:seeded(),...o})
const run=(b,done,max=20000)=>{let n=0;while(!done()&&n++<max)b.tick();assert.ok(n<=max,'finished in time');return n}
const events=(b,type)=>b.events.filter(e=>e.type===type)

test('colours: 25 orange, 2 green well apart, 1 purple',()=>{
 for(let s=0;s<50;s++){
  const b=make(grid(),{random:seeded(s)}),n=c=>b.world.pegs.filter(p=>p.peg.colour===c)
  assert.deepEqual([n(2).length,n(4).length,n(3).length],[25,2,1])
  const [p,q]=n(4);assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=150)
 }
})
test('greens come from the top of the board, closer than 150 only when nothing else is left',()=>{
 for(let s=0;s<50;s++)assert.ok(make(grid(),{random:seeded(s)}).world.pegs.filter(p=>p.peg.colour===4).every(p=>p.y<350))
 const tight=make([peg(300,200),peg(320,200),peg(340,200),peg(300,470)],{orange:0,purple:false})
 assert.deepEqual(tight.world.pegs.filter(p=>p.peg.colour===4).map(p=>p.y),[200,200])
})
test('a green or purple peg set in the level file only shows on the newest level',()=>{
 const level=()=>[...grid(),peg(300,470,3,false),peg(350,470,4,false)]
 assert.ok(make(level(),{newest:true}).world.pegs.slice(-2).every((p,i)=>p.peg.colour===3+i))
 assert.ok(make(level()).world.pegs.slice(-2).every(p=>p.peg.colour!==4))
})
test('fixed pegs keep the colour in the file',()=>{
 const level=[...grid(),peg(300,470,1,false),peg(350,470,2,false)],b=make(level)
 assert.deepEqual(b.world.pegs.slice(-2).map(p=>p.peg.colour),[1,2])
 assert.equal(b.left,25)
})
test('multiplier steps',()=>assert.deepEqual([25,16,15,11,10,7,6,4,3,1,0].map(n=>R.multiplier(n)),[1,1,2,2,3,3,5,5,10,10,100]))
test('shot score is the sum of points times the pegs hit',()=>{
 const b=make();b.aim(-1.5);b.fire()
 const ball=b.balllist[0],blue=b.world.pegs.filter(p=>p.peg.colour===1),orange=b.world.pegs.filter(p=>p.peg.colour===2)
 b.hit(ball,blue[0],true);b.hit(ball,blue[1],true);b.hit(ball,orange[0],true)
 assert.equal(b.shotTotal,(10+10+100)*3)
})
test('launch: starts at (324, 122) going down at 4, gravity adds 0.05 a tick',()=>{
 const s=P.launch(-Math.PI/2)
 assert.deepEqual([s.x,s.y,s.vy],[324,122,4]);assert.ok(Math.abs(s.vx)<1e-9)
 const y=s.vy;P.tick(s,[]);assert.ok(Math.abs(s.vy-y-.05)<1e-5)
})
test('aim stops 7 degrees above level on each side',()=>{
 const up=d=>d*Math.PI/180,near=(a,b)=>assert.ok(Math.abs(Math.sin((a-b)/2))<1e-9,a+' '+b)
 near(W.clampAim(up(60)),up(7));near(W.clampAim(up(120)),up(173));near(W.clampAim(up(5)),up(5));near(W.clampAim(up(-90)),up(-90));near(W.clampAim(up(-185)),up(-185))
})
test('stuck ball: hit pegs vanish while it stays in play',()=>{
 // a pit with two pegs as its floor; more pegs above keep the board unfinished
 const level=[...grid(40).filter(p=>Math.abs(p.position[0]-325)>70),peg(317,440),peg(333,440),box(300,415,8,90),box(350,415,8,90)]
 const b=make(level,{orange:5});b.fire(-Math.PI/2)
 run(b,()=>events(b,'pop').length>0,4000)
 assert.equal(b.state,'shot');assert.equal(b.balllist.length,1)
 run(b,()=>b.state==='aim',6000)
})
test('stuck ball with no peg hit: the ball is taken away',()=>{
 const b=make([...grid(24).map(p=>(p.position[0]+=p.position[0]>300?60:-50,p)),wall(325,400,[[-60,-60],[0,30],[60,-60],[60,60],[-60,60],[-60,-60]])],{orange:5})
 b.fire(-Math.PI/2);b.o.sureMiss=()=>false
 run(b,()=>b.state!=='shot',6000);assert.equal(b.hits,0);assert.equal(b.balllist.length,0)
})
test('a bucket catch gives a ball; NoFreeballs stops it',()=>{
 for(const [no,want] of [[false,10],[true,9]]){
  const b=make(grid(24),{noFreeballs:no,orange:5})
  for(const p of b.world.pegs)if(Math.abs(p.x-325)<40)p.on=false
  b.parts.bucket.canmove=false;b.parts.bucket.x=325
  b.fire(-Math.PI/2);run(b,()=>b.state==='aim');assert.equal(b.balls[0],want)
 }
})
test('power turns: multiball adds a ball, counters drop with each turn',()=>{
 const b=make(grid(),{masters:['Multiball','Guide']});b.aim(-1.5);b.fire()
 const g=b.world.pegs.find(p=>p.peg.colour===4);b.hit(b.balllist[0],g,true);assert.equal(b.balllist.length,2)
 const c=make(grid(),{greens:false,powerups:{Guide:3}});c.fire(-1.2);run(c,()=>c.state==='aim');assert.equal(c.powers[0].Guide,2)
})
test('last orange starts Fever; unused balls pay 10,000 each',()=>{
 const b=make(grid(),{orange:1});b.fire(-1.5)
 const o=b.world.pegs.find(p=>p.peg.colour===2);b.hit(b.balllist[0],o,true);assert.ok(b.fever)
 b.balllist[0].y=700;run(b,()=>b.state==='over')
 assert.equal(b.result,'cleared');assert.equal(b.balls[0],0);assert.equal(b.score[0],9*10000+100*10)
})
test('Duel: missing every orange costs a quarter, in steps of 5',()=>{
 const b=make(grid(),{duel:true,first:0,balls:6});b.score=[10019,0]
 for(const p of b.world.pegs)p.on=p.visible=p.peg.colour===2&&p.x<100&&p.y>300
 b.fire(-1.2);run(b,()=>b.state==='aim'||b.state==='over');assert.equal(b.score[0],10019-2500)
})
test('Lucky Spin wheel: two hats, one triple, one random power',()=>{
 assert.equal(R.WHEEL.length,4);assert.deepEqual([...R.WHEEL].sort(),['MagicHat','MagicHat','Random','TripleScore'])
})
test('whole games end for every Master, alone and in Duel',()=>{
 const all=['Guide','Multiball','Pyramid','SpaceBlast','Flippers','SpookyBall','FlowerPower','LuckySpin','Fireball','ZenBall','ChainLightning']
 for(const m of all)for(const duel of [false,true]){
  const random=seeded(all.indexOf(m)+duel*20),b=make(grid(),{random,masters:[m,m],duel,balls:duel?3:4,cpu:[false,duel],skill:[0,0]})
  run(b,()=>{if(b.state==='aim'&&!b.o.cpu[b.player]){b.aim(-.3-random()*2.5);b.fire()}return b.state==='over'},400000)
  assert.ok(Number.isFinite(b.score[0])&&b.score[0]%5===0,m+' '+b.score)
 }
})
test('last orange with two balls is Multiball Madness, after the rim Kick the Bucket',()=>{
 for(const two of [true,false]){
  const b=make(grid(),{bonuses:{'Multiball Madness':[1,1],'Kick the Bucket':[1,1]}});b.fire(-1.5);const ball=b.balllist[0]
  if(two)b.balllist.push({...ball});else ball.rimAt=5
  for(const o of b.world.pegs.filter(p=>p.peg.colour===2))b.hit(ball,o,true)
  assert.deepEqual(b.styles,[two?'Multiball Madness':'Kick the Bucket'])
 }
})
test('the button fires 8 ticks later; the pegs left over vanish after a win',()=>{
 const b=make();b.aim(-1.5);assert.equal(b.shoot(),false);run(b,()=>!b.loading);assert.ok(b.shoot());assert.equal(run(b,()=>b.state==='shot'),8);assert.equal(b.balls[0],9)
 for(const o of b.world.pegs.filter(p=>p.peg.colour===2))b.hit(b.balllist[0],o,true)
 assert.ok(b.won);b.balllist=[];run(b,()=>b.state==='over');assert.ok(b.world.pegs.every(p=>!p.on));assert.equal(b.cleared,false)
})
test('a fireball is bigger, and a peg popped in mid-shot stays solid for 4 ticks',()=>{
 const b=make(grid(),{master:'Fireball'});b.powers??={};const has=b.has.bind(b);b.has=n=>n==='Fireball'||has(n);b.fire(-1.5);assert.equal(b.balllist[0].radius,11)
 const c=make();c.fire(-1.5);assert.equal(c.balllist[0].radius,6);const o=c.world.pegs[0];c.hitQueue.push(o);c.freeOne()
 for(let i=0;i<3;i++)c.unstick();assert.ok(o.on);c.unstick();assert.equal(o.on,false)
})
test('hidden help: only with few balls left, and only by tiny steps',()=>{
 assert.deepEqual([[0,0],[0,4],[2,4],[3,4],[4,4],[3,5],[5,30]].map(a=>R.helpBalls(...a)),[6,0,1,2,3,1,3])
 const b=make(grid(),{help:n=>n<=6,helpSteps:3,balls:6});run(b,()=>!b.loading);b.aim(-1.5);const a=b.angle;b.shoot()
 assert.ok(Math.abs(b.helped-a)<.0031);run(b,()=>b.state==='shot')
})
test('oranges flash 140 ticks into a turn, and rings mark the last six at 75',()=>{
 const b=make(grid(),{orange:5});b.shotsFired=1;for(let i=0;i<140;i++)b.tick()
 assert.equal(events(b,'ring').length,5);const lit=b.world.pegs.filter(p=>p.peg.step===10);assert.ok(lit.length===5&&lit.every(p=>p.peg.colour===2&&p.peg.flash>90))
})
test('a shot that does nothing flips a coin: it lands on the side already decided, and heads gives the ball back',()=>{
 for(const win of [true,false]){
  const b=make();b.o.sureMiss=()=>win;b.int=m=>m===100?99:0;b.fire(-1.5);b.balllist=[];b.ticks=0
  run(b,()=>b.state==='coin');assert.equal(b.balls[0],9)
  const ticks=run(b,()=>b.coin.angle<0);assert.ok(ticks>=100&&ticks<=141,String(ticks))
  run(b,()=>b.state==='aim');assert.equal(b.balls[0],win?10:9);assert.equal(b.tube.balls.length,b.balls[0])
 }
})
test('the panel counts up to the score after the words have flown there',()=>{
 const b=make();b.fire(-1.5);b.hit(b.balllist[0],b.world.pegs.find(p=>p.peg.colour===2),true);b.balllist=[]
 run(b,()=>b.score[0]>0);assert.equal(b.panel[0],0);assert.equal(run(b,()=>b.panel[0]===b.score[0]),109+b.score[0]/10)
})
test('slow motion moves the board on one frame in ten, holds for 100 frames and ends 45 frames later',()=>{
 const b=make();b.slowDown();b.slow.hold=100;let frames=0,moved=0
 while(b.slow){frames++;moved+=b.clock()}
 assert.equal(frames,145);assert.ok(moved>10&&moved<60,String(moved))
})
test('a click in slow motion ends it, and no more comes this turn',()=>{
 const b=make();b.fire(-1.5);b.slowDown();b.slow.hold=100;b.click();let frames=0
 while(b.slow){b.clock();frames++}
 assert.equal(frames,46);assert.equal(b.slowable,false)
})
test('the peg note changes at 25,000 and 75,000 points',()=>{
 for(const [points,name] of [[0,'peghit'],[25000,'peghit_plus4b'],[75000,'peghit_plus_mega9']]){
  const b=make();b.fire(-1.5);b.shotTotal=points;b.events=[];b.hit(b.balllist[0],b.world.pegs.find(p=>p.peg.colour===1))
  assert.ok(b.events.some(e=>e.type==='sound'&&e.name===name),name)
 }
})
test('a peg hit after another ball fell in a Fever hole keeps the points of the hole',()=>{
 const b=make();b.fire(-1.5);const [p,q]=b.world.pegs.filter(p=>p.peg.colour===1),ball=b.balllist[0]
 b.hit(ball,p);const one=b.shotTotal;b.shotTotal+=100000;b.hit(ball,q);assert.equal(b.shotTotal,100000+4*one)
})
// ---- effects (engine/effects.js); tools/nights/compare_effects.mjs compares them with the original ----
require('../engine/effects.js')
const {Effects,Pen}=globalThis.NightsEffects
function sparks(){
 let n=0;const w={rand:()=>(n=Math.imul(n,1103515245)+12345&0x7fffffff)>>>3,share:()=>.5,balls:[],gun:{x:325,y:512},frame:1,wide:650,high:560,left:75,top:40,jimmy:[118,129],letter:{w:110,h:79,solid:()=>true},shook:0,shake(v){this.shook=v},sounds:[],sound(v){this.sounds.push(v)},told(){},done(){return null}}
 w.rand15=()=>w.rand()&32767;return new Effects(w)
}
const count=s=>s.layers.map(l=>l.length)
test('each event starts as many effects as the original, on the same layers',()=>{
 const n=f=>{const s=sparks();f(s);return count(s)}
 assert.deepEqual(n(s=>s.burst(300,200,true)),[0,230,0,0,0]);assert.deepEqual(n(s=>s.burst(300,200,false)),[0,40,0,0,0])
 assert.deepEqual(n(s=>s.dirt(300,60,-1.5)),[0,0,0,75,35]);assert.deepEqual(n(s=>s.blast(300,200)),[1,103,0,0,0])
 assert.deepEqual(n(s=>s.words(325,50,true,10)),[0,0,0,0,17]);assert.deepEqual(n(s=>s.petals(300,200)),[0,35,0,0,0])
})
test('effects end by themselves and only draw while they are on',()=>{
 const s=sparks();s.burst(300,200,true);s.blast(300,200);let calls=0
 const pen=new Pen(new Proxy({},{get:()=>()=>{calls++}}),()=>[24,24]);s.draw(pen,0);assert.ok(calls>200)
 for(let i=0;i<120;i++)s.tick(false);assert.deepEqual(count(s),[0,0,0,0,0])
})
test('the words of Fever land with a shake, a whistle and a whoosh',()=>{
 const s=sparks();s.words(325,50,true,0);for(let i=0;i<40;i++)s.tick(false)
 assert.equal(s.w.shook,10);assert.ok(s.w.sounds.includes('WHISTLE')&&s.w.sounds.includes('FEVERHIT'))
})
// ---- floating words (engine/texts.js); tools/nights/compare_words.mjs and compare_turns.mjs compare them with the original ----
test('a power says how many turns it lasts, and the words are the original\'s',()=>{
 const said=(k,had,o={})=>{const b=make(grid(),{masters:[k,k],...o});b.fire(-1.5);b.texts.all=[];b.power[k]=had;b.activate(k,b.balllist[0],b.world.pegs[0]);return b.texts.all.map(w=>w.text)}
 assert.deepEqual(said('Guide',0),['Super Guide\nNext 3 Turns']);assert.deepEqual(said('Fireball',0),['Fireball\nNext Turn']);assert.deepEqual(said('Flippers',4),['Flippers\n7 Turns'])
})
test('words over the pegs last 50 ticks and the total flies to the score',()=>{
 const b=make();b.fire(-1.5);b.texts.all=[];b.hit(b.balllist[0],b.world.pegs.find(p=>p.peg.colour===2),true)
 const w=b.texts.all[0];assert.equal(w.life,50);b.balllist=[];run(b,()=>b.state==='tally');const total=b.word('total'),y=total.y
 for(let i=0;i<108;i++)b.tick();assert.ok(total.y<y-150&&total.size<1);for(let i=0;i<5;i++)b.tick();assert.equal(b.word('total'),null)
})
test('balls shared with the next board of a challenge are not cashed in after Fever',()=>{
 for(const shared of [false,true]){
  const b=make(grid(),{shared});b.fire(-1.5);for(const p of b.world.pegs)if(p.peg.colour===2)b.hit(b.balllist[0],p,true)
  assert.ok(b.fever);b.balllist=[];run(b,()=>b.state==='done');assert.ok(shared?b.balls[0]>=9:b.balls[0]===0,String(b.balls[0]))
 }
})
// ---- the end window (engine/dialog.js); tools/nights/compare_endlevel.mjs compares it with the original ----
test('the end window counts an Adventure win up to the full score, and its buttons press',()=>{
 require('../engine/effects.js');require('../engine/dialog.js')
 const {EndLevel}=NightsDialogs,pen=new NightsEffects.Pen({width:s=>7*s.length,metrics:()=>({ascent:20,pad:4,height:26,line:26}),text(){},fill(){},blt(){}},()=>[60,60]),heard=[]
 const w=new EndLevel({kind:0,mode:'Adventure',stage:2,level:3,ahead:true,ace:50000,score:90000,total:1140000,bonus:50000,tries:1,fever:40000,style:5000,scores:[90000,0],names:['A','B'],tip:'x'},n=>heard.push(n)).open(pen)
 let n=0;while(w.moving){w.tick();assert.ok(++n<200)}
 assert.deepEqual([w.total,w.yours,w.tip,w.x],[1000000,0,'',180]);for(let i=0;i<600;i++)w.tick()
 assert.deepEqual([w.total,w.yours,w.now],[1140000,90000,[45000,40000,5000,50000,0]]);w.draw(pen.reset())
 const go=w.buttons[2],at=[go.x+5,go.y+5];assert.equal(go.text,'Next Level');w.press(at);assert.equal(w.release([0,0]),null);w.press(at);assert.equal(w.release(at),'go');assert.ok(heard.includes('scorecounter'))
 w.slideOut();for(let i=0;i<60;i++)w.tick();assert.ok(w.gone)
})
// ---- panels (engine/panels.js); tools/nights/compare_panels.mjs compares them with the original ----
test('the free ball meter follows the shot, a free ball lights its sign, and the meter empties after the shot',()=>{
 const b=make();b.fire(-1.5);b.add(20000);for(let i=0;i<200;i++)b.panels();assert.equal(b.meters.level,20000)
 b.add(6000);assert.equal(b.meters.free,1);b.panels();assert.equal(b.meters.level,25000)
 b.sum=100;b.hits=1;b.balllist=[];run(b,()=>b.state==='tally');assert.equal(b.meters.goal,0);run(b,()=>!b.meters.level)
})
test('new parts of the Fever meter blink when the ball is gone, and a new multiplier lights its mark',()=>{
 const b=make();b.fire(-1.5);assert.equal(b.meters.from,25-b.left);const need=b.left-15
 b.world.pegs.filter(p=>p.peg.colour===2).slice(0,need).forEach((p,i)=>{b.hit(b.balllist[0],p,true);assert.equal(!!b.meters.hot,i===need-1)})
 b.balllist=[];run(b,()=>b.state==='clear');assert.ok(b.meters.fresh>0)
})
// ---- the Master (engine/master.js); tools/nights/compare_master.mjs compares it with the original ----
test('the Master turns to the mouse, and the pupils stay inside the eyes',()=>{
 require('../engine/effects.js');require('../engine/master.js')
 const dots=Array.from({length:20},()=>'1'.repeat(20)),way=x=>({eyes:[20,30,50,30],off:[0,0],lids:[8,18,60,26],room:[x,20,50,20,dots.map(r=>r+'0'.repeat(10)+r)]})
 const m=new NightsMaster([{w:80,h:80,eye:[8,8],pos:[400,70],wait:6,back:50,ways:[way(10),way(10),way(10)]}])
 for(const [x,at] of [[600,2],[50,0]]){for(let i=0;i<120;i++){m.watch({mouse:[x,500]});m.tick()}assert.equal(m.at[0],at);assert.ok(Math.abs(m.eyes[0]-380)<=10&&Math.sign(m.eyes[0]-380)===(at?1:-1),String(m.eyes))}
})
// ---- the ball and the pegs (engine/pieces.js); tools/nights/compare_pieces.mjs compares them with the original ----
test('an aimed Electrobolt lights the first peg on its way, and the light goes when it is fired',()=>{
 const b=make(grid(),{masters:['ChainLightning','ChainLightning'],powerups:{ChainLightning:3}});for(let a=-2.4;a<-.7&&!b.firstPeg();a+=.05)b.angle=a
 for(let i=0;i<60;i++)b.tick()
 const o=b.aimed.peg;assert.ok(o.peg&&o.peg.want===2&&o.peg.glow>.9);assert.ok(b.loaded.bolt)
 b.fire(b.angle);let first=null;const hit=b.hit;b.hit=function(ball,q,...a){first??=q;return hit.call(this,ball,q,...a)};run(b,()=>first)
 assert.equal(first,o);assert.equal(o.peg.want,0);assert.ok(b.world.pegs.every(p=>!p.peg.want))
})
// ---- the start and the end of a board; tools/nights/compare_start.mjs compares them with the original ----
test('pegs come up one a tick, the name comes and goes, and the first turn waits for the balls to rest',()=>{
 const b=make(grid(),{intro:true,wait:true}),up=()=>b.world.pegs.filter(p=>p.visible).length
 for(let i=0;i<13;i++)b.tick();assert.equal(b.ticks,0);while(b.ticks<30)b.tick();assert.equal(up(),1);for(let i=0;i<9;i++)b.tick();assert.equal(up(),10);assert.ok(!b.shoot())
 run(b,()=>b.state==='aim');assert.equal(up(),60);assert.ok(b.tube.balls.length===10&&b.title);run(b,()=>!b.title);assert.equal(b.balls[0],10)
 const c=make(grid(),{intro:true,wait:false});for(let i=0;i<20;i++)c.tick();c.click();assert.ok(c.world.pegs.every(p=>p.visible));assert.ok(run(c,()=>c.state==='aim')<9)
})
test('a tip is shown once, and not in a Duel',()=>{
 const seen=new Set(),one=n=>!seen.has(n)&&!!seen.add(n),b=make(grid(),{seen:one,progress:0,balls:4});assert.match(b.word('turn').text,/4 balls left/);assert.equal(b.word('turn').age,-70)
 assert.ok(!/4 balls left/.test(make(grid(),{seen:one,progress:0,balls:4}).word('turn')?.text||''));assert.equal(make(grid(),{seen:()=>true,duel:true,balls:4}).texts.all.some(w=>w.arrow),false)
})
test('a challenge ends when its goal is met, and clearing the oranges always ends it',()=>{
 const goal={anyway:true,last:true,ceil:0,points:50000,kinds:0,style:0};assert.ok(!R.goalsMet({...goal,score:50000}));assert.ok(R.goalsMet({...goal,score:50010}))
 assert.ok(!R.goalsMet({...goal,score:90000,now:true,playOn:true}));assert.ok(R.goalsMet({...goal,score:0,last:false}))
 const b=make(grid(),{passed:q=>q.score[0]>50});b.fire(-1.5);b.hit(b.balllist[0],b.world.pegs.find(p=>p.peg.colour===2),true);b.balllist=[];run(b,()=>b.state==='over');assert.ok(b.left>0&&b.balls[0]===9&&b.balls[1]===0)
})
test('the pegs behind the flippers go, and their orange moves to others',()=>{
 const b=make([...grid(),peg(50,480,2,false),peg(600,480,2,false)],{orange:27});assert.equal(b.left,27);b.fire(-1.5);const n=b.world.pegs.length
 b.activate('Flippers',b.balllist[0],b.world.pegs[0]);assert.deepEqual(b.world.pegs.slice(-2).map(p=>p.on),[false,false]);assert.equal(b.left,27);assert.equal(b.world.pegs.filter(p=>p.on).length,n-2)
})
test('a ribbon stays until a click',()=>{
 const b=make([peg(300,200,2,false),peg(400,200)],{orange:0,greens:false,purple:false,prize:()=>1});b.fire(-1.5);b.hit(b.balllist[0],b.world.pegs[0],true);b.balllist=[]
 run(b,()=>b.finale);for(let i=0;i<999;i++)b.tick();assert.equal(b.state,'done');assert.ok(b.word('turn'));b.click();run(b,()=>b.state==='over');assert.ok(!b.words.turn)
})
test('a movement written as text',()=>{
 const c=new NightsCurve('b+0,1,0.01,0.7,####         ~~###');assert.equal(c.value,0);let n=1;while(c.step())n++;assert.equal(n,71);assert.equal(c.value,1);assert.ok(Math.abs(c.at(.35)-.5)<1e-6)
})
