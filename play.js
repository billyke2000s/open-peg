const canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),names=catalog.stages.map(s=>s[0])
edition.textContent=document.title='Peggle '+game
catalog.stages.forEach(([n,title],i)=>level.add(new Option((i+1)+' · '+title,n)))
if(boards.tilt){let opt=new Option('Pinball Wizard','tilt');opt.hidden=true;level.add(opt)}
function picture(path){let img=new Image();img.src=path;return img}
const cannon=picture(game+'/cannon.png')
const pegs=picture(game+'/pegs.png'),brick=picture(game+'/brick.png'),orb=picture(game+'/ball.png')
let muted=false,items,balls,score,left,shot,points,hits,guide,end,bg,age,angle=1.57,t=0,bucket=323,flash='',until=0
let caughtStreak=0,greens=0,startLeft=0,chainShot=false,slide=0,lastContact=0,wallPoint=null,shotStyles,bonusText="",flying,powers,styles,stylePoints,previous,fever,flip=0,waiting=0,shotBonus,catchCount,wrap,fire,chain,particles=[],music
function fx(n,r=1){if(!muted){let a=new Audio('Deluxe/'+n+'.ogg');a.volume=.35;a.playbackRate=r;a.play().catch(()=>{})}}
sound.onclick=()=>{sound.textContent=(muted=!muted)?'Sound off':'Sound on';if(music)music.muted=muted;if(track){track.muted=muted;if(!muted&&!fever)soundtrack()}}
function message(s){flash=s;until=t+1.5}
function flag(k){return /^(true|1|yes)$/i.test(task[k])}
let turnPowers,streaks,duelBalls
let bucketAwards=0
function activeMaster(){return duel&&turn?opponentId:masterId}
function hud(){
 hudBox.textContent=(duel?'P1 '+scores[0]+'  •  '+(cpu?'CPU '+masters[opponentId][0]:'P2')+' '+scores[1]+'  •  Turn '+(turn+1):'Score  '+score.toLocaleString())+'  •  Balls '+balls+'  •  Orange '+left
 if(mode==='Challenge'){
  if(route.length>1)hudBox.textContent+=' • Board '+(round+1)+'/'+route.length
  if(task.ScoreReq)hudBox.textContent+=' • Total '+(bank+score).toLocaleString()+'/'+Number(task.ScoreReq).toLocaleString()
  if(task.StyleScoreReq)hudBox.textContent+=' • Style '+stylePoints+'/'+task.StyleScoreReq
  if(task.UniqueStyleShotsReq)hudBox.textContent+=' • Styles '+new Set(styles).size+'/'+task.UniqueStyleShotsReq
  if(task.StyleShots)hudBox.textContent+=' • Long shots '+styles.filter(s=>s.includes('Long Shot')).length+'/'+task.StyleShots.split(',').length
 }
 hint.textContent=bonusText||masters[activeMaster()][0]+'   •   '+Object.entries(powers).filter(([k,v])=>v>0).map(([k,v])=>k+' '+v).join(' ')+'   '+(powers.Flippers?'Click or press Space to flip':task.Id?task.name+'  '+rules(task):'Click to fire  •  Arrow keys to aim  •  Space to shoot')
}
const hudBox=document.querySelector('#hud')
let recording=[],playback=null
function viewState(){
 return {items,flying,shot,age,angle,t,elapsed,bucket,fever,particles,fire,hat,flippers,pyramid,
  flip,powers,left,hits,points,end,until,flash}
}
function captureShot(){
 const state=viewState()
 state.items=items.map(({x,y,a,k,hit,gone})=>({x,y,a,k,hit,gone}))
 state.flying=flying.map(({x,y})=>({x,y}))
 state.shot=!!shot
 state.powers={...powers}
 state.particles=particles.map(p=>p.slice())
 recording.push(state)
}
function clearReplay(){
 recording=[];playback=null;replay.disabled=true;replay.textContent='Replay'
}
replay.onclick=()=>{
 if(!recording.length||replay.disabled)return
 playback=playback===null?0:null
 replay.textContent=playback===null?'Replay':'Stop'
 replay.blur()
}
function start(){
 clearReplay()
 music?.pause();elapsed=0;loadGeometry(level.value);if(!resume.hidden)soundtrack();bg=picture(game+'/'+level.value+'.jpg');items=boards[level.value].map(([x,y,a,m])=>({x,y,a,m,base:a,k:0}))
 for(let i=items.length-1;i;i--){let j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}
 left=Math.min(+task.NumOrange||25,items.length-1);items.forEach((p,i)=>p.k=i<left?1:i===left?2:i<=left+2&&!flag('NoGreens')?3:0)
 bucketAwards=0;showLesson();balls=carriedBalls??(+task.Balls||(duel?6:10));duelBalls=[balls,balls];score=guide=stylePoints=turn=age=0;scores=duelBank.slice();turnPowers=[{},{}];streaks=[0,0];flip=0;styles=[];caughtStreak=0;bonusText="";powers=turnPowers[0];particles=[];flying=[];shot=end=null;flash='';fever=false
 for(let pair of (task.Powerups||'').split(',')){let [k,v]=pair.trim().split('=');if(k)powers[k]=+v||1}
 hud()
}
level.onchange=()=>{if(mode==='Challenge')route[0]=level.value;restartRun();level.blur()}
reset.onclick=()=>{restartRun();reset.blur()}
function aim(e){let r=canvas.getBoundingClientRect();angle=Math.atan2(Math.max(8,(e.clientY-r.top-canvas.clientTop)*543/canvas.clientHeight-18),(e.clientX-r.left-canvas.clientLeft)*646/canvas.clientWidth-323)}
canvas.onpointermove=e=>{if(playback===null&&!shot&&!end&&!(cpu&&turn))aim(e)}
canvas.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 if(playback!==null)return replay.click()
 if(end)return advance()
 if(cpu&&turn)return
 if(shot){flip=t+.18;return}
 aim(e);launch()
}
document.addEventListener('keydown',e=>{
 if(!window.boards||lobby.open)return
 if(e.key==='Escape')return menu.click()
 if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('button,select,input,textarea,a,summary,[contenteditable]'))return
 if(playback!==null){if(e.code==='Space'){e.preventDefault();if(!e.repeat)replay.click()}return}
 if(cpu&&turn&&!end)return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault()
  if(!shot&&!end)angle=Math.max(.04,Math.min(3.1,angle+(e.key==='ArrowLeft'?.006:-.006)))
 }
 if(e.code==='Space'){e.preventDefault();if(!e.repeat){if(end)advance();else if(shot)flip=t+.18;else launch()}}
})
// Deluxe defaults from the local PE and Thunderball. Other editions retain estimated values.
const radius=game==='Deluxe'?6:7,launchSpeed=game==='Deluxe'?400:530,gravity=game==='Deluxe'?500:430
function ball(a){return {x:323,y:18,u:Math.cos(a)*launchSpeed,v:Math.sin(a)*launchSpeed}}
function travel(b,dt,time,preview){
 b.v+=gravity*dt;if(game==='Deluxe'){let speed=Math.hypot(b.u,b.v);if(speed>1500){b.u*=1500/speed;b.v*=1500/speed}}b.x+=b.u*dt;b.y+=b.v*dt
 if(b.x<radius||b.x>646-radius){
  b.x=Math.max(radius,Math.min(646-radius,b.x));b.u*=-.93
  if(!preview)wallPoint={x:b.x,y:b.y}
 }
 wallBounce(b);teleport(b,time,preview)
 if(b.y<radius){b.y=radius;b.v=Math.abs(b.v)}
}
function contact(b,p,large,piercing){
 let dx=b.x-p.x,dy=b.y-p.y
 if(Math.abs(dx)>30||Math.abs(dy)>30||p.gone)return false
 if(p.a!==null){
  let u=Math.cos(p.a),v=Math.sin(p.a),q=Math.max(-6,Math.min(6,dx*u+dy*v))
  dx-=q*u;dy-=q*v
 }
 let d=Math.hypot(dx,dy),r=(p.a===null?10:8)+radius+(large?6:0)
 if(d>=r||!d)return false
 if(!piercing){
  dx/=d;dy/=d;b.x+=dx*(r-d);b.y+=dy*(r-d)
  let dot=b.u*dx+b.v*dy
  if(dot<0){const restitution=game==='Deluxe'?.82:.89;b.u-=(1+restitution)*dot*dx;b.v-=(1+restitution)*dot*dy}
 }
 return true
}
function trace(a,show=false,record=null){
 const b=ball(a),seen=new Set(),dt=1/240
 const predicted=items.map(p=>p.m?{...p}:p)
 let value=0,time=elapsed
 for(let i=1;i<=600;i++){
  time+=dt;travel(b,dt,time,true)
  for(const p of predicted){
   if(p.m)position(p,time)
   if(!contact(b,p,powers.MagicHat,powers.Fireball)||seen.has(p))continue
   seen.add(p);value+=p.k===1?10:p.k===3?6:1
  }
  if(record)record.push([b.x,b.y])
  if(b.y>542)break
  if(show&&i%7===0){c.fillStyle='#ffffca';c.beginPath();c.arc(b.x,b.y,2.6,0,7);c.fill()}
  if(show&&seen.size>=2)break
 }
 return value
}
function launch(){
 clearReplay()
 if((duel?duelBalls[turn]:balls)<=0)return
 if(powers.ZenBall||cpu&&turn){
 let best=-1,a=angle,span=cpu&&turn?[4,9,16,23][difficulty]:16
 for(let j=-span;j<=span;j++){let q=cpu&&turn?1.57+j*1.376/span:angle+j*.006;if(q<.03||q>3.11)continue;let v=trace(q);if(v>best){a=q;best=v}}
 angle=a
 }
 greens=slide=lastContact=0;startLeft=left;chainShot=false;wallPoint=null;shotStyles=new Set();bonusText="";shot=ball(angle);flying=[shot];age=hits=points=shotBonus=catchCount=0;previous=null;if(duel){duelBalls[turn]--;balls=duelBalls[turn]}else balls--
 triple=!!powers.TripleScore;hat=!!powers.MagicHat;flippers=!!powers.Flippers;pyramid=!!powers.Pyramid;fire=!!powers.Fireball;chain=!!powers.ChainLightning;wrap=!!powers.SpookyBall
 for(let k in powers)if(powers[k]>0)powers[k]--
 captureShot();fx('cannonshot');hud()
}
function style(name,v){
 if(shotStyles.has(name)&&name!=='Free Ball Skills')return
 shotStyles.add(name)
 if(!bonuses[name])return
 v=bonuses[name][duel?1:0]
 if(duel&&name==='Bucket Bonus')v*=++bucketAwards
 styles.push(name);stylePoints+=v;shotBonus+=v;message(name+' +'+v)}
function activate(k,p,b){
 fx('powerup');message(k.replace(/([a-z])([A-Z])/g,'$1 $2').toUpperCase())
 if(k==='Multiball')flying.push({...b,u:-b.u||150,v:-Math.abs(b.v)})
 else if(k==='SpaceBlast'||k==='FlowerPower'){
 let targets=items.filter(q=>!q.hit&&(k==='SpaceBlast'?Math.hypot(q.x-p.x,q.y-p.y)<85:q.k===1))
 if(k==='FlowerPower')targets=targets.slice(0,Math.ceil(left*.2))
 for(let q of targets)light(q,b,true)
 }else if(k==='LuckySpin')activate(['Multiball','MagicHat','TripleScore','Pyramid'][Math.floor(Math.random()*4)],p,b)
 else if(k==='SpookyBall')wrap=true
 else if(k==='ChainLightning')chain=true
 else powers[k]=(powers[k]||0)+({Guide:3,Flippers:3,Pyramid:5,TripleScore:1,MagicHat:3}[k]||1)
}
// Ghidra entries Deluxe 004370b0, Nights 0046a060, Extreme 00437050.
// Use the browser Fever state as the gate for the zero-orange branch.
function pegValue(kind,remaining,inFever){
 const multiplier=remaining===0&&inFever?100:remaining<4?10:remaining<7?5:remaining<11?3:remaining<16?2:1
 const base=kind===2&&multiplier===100?100:[10,100,500,10][kind]
 return base*multiplier
}
function light(p,b,indirect=false){
 if(p.hit)return
 p.hit=age||.001;hits++;points+=pegValue(p.k,left,fever)
 if(!indirect){
 fx('peghit',Math.min(2,.85+hits*.07))
 let far=previous&&previous.k&&p.k&&Math.hypot(previous.x-p.x,previous.y-p.y)>646/3
 if(far&&chainShot)style('Double Long Shot',25000)
 else if(far&&hits===2)style(Math.hypot(previous.x-p.x,previous.y-p.y)>1292/3?'Super Long Shot':'Long Shot',Math.hypot(previous.x-p.x,previous.y-p.y)>1292/3?50000:25000)
 chainShot=far&&hits===2
 if(wallPoint&&p.k&&Math.hypot(p.x-wallPoint.x,p.y-wallPoint.y)>646/5)style('Off the Wall',25000)
 wallPoint=null
 slide=age-lastContact<.12&&Math.hypot(b.u,b.v)>130?slide+1:1;lastContact=age
 if(slide===12)style('Extreme Slide',50000)
 if(items.every(q=>q.hit))style('Cool Clear',50000)
 if(b.afterFlip){b.afterFlip=false;b.flipHits=(b.flipHits||0)+1;if(b.flipHits===4)style('Flipper Maniac',25000)}
 if(b.rim&&p.k===1&&left===1)style('Kick the Bucket',25000)
 previous=p
 }
 if(p.k===3&&++greens===2)style('Double Power',25000)
 if(p.k===1)left--
 if(!fever&&!left&&(!flag('ClearLevel')||items.every(q=>q.hit))&&!flag('NoEndOnWin')){
 fever=true;track?.pause();fx('extremefever2');message('EXTREME FEVER!')
 music=new Audio(game+'/odetojoy.ogg');music.muted=muted;music.volume=.42;music.play().catch(()=>{})
 particles=Array.from({length:160},()=>[Math.random()*646,Math.random()*543,Math.random()*360,70+Math.random()*110])
 }
 if(p.k===3){if(activeMaster()===1&&fever)style('Multiball Madness',25000);activate(masters[activeMaster()][1],p,b)}
 if(chain&&!indirect){chain=false;let last=p;for(let i=0;i<12;i++){let dist=q=>Math.hypot(q.x-last.x,q.y-last.y);let q=items.filter(q=>!q.hit).sort((a,b)=>dist(a)-dist(b))[0];if(!q||dist(q)>105)break;light(q,b,true);if(i===11)style("Shock It to Me",25000);last=q}}
 hud()
}
function finish(){
 replay.disabled=!recording.length
 if(duel&&catchCount)style('Bucket Bonus')
 if(catchCount){
 caughtStreak++
 if(hits===1)style('Free Ball Skills',5000)
 if(catchCount>1)style('Free Ball Frenzy',100000)
 if(caughtStreak===5)style('Mad Skillz',25000)
 if(caughtStreak===10)style('Crazy Mad Skillz',100000)
 if(hat)style('Hat Trick',10000)
 if(pyramid||powers.Pyramid)style(game==='Nights'?'Eye of the Pyramid':'Pyramid Pickup',10000)
 }else caughtStreak=0
 if(startLeft>=8&&startLeft-left>=Math.ceil(startLeft*.65))style('Orange Attack',50000)
 let pegScore=points*(triple?3:1)
 let total=pegScore+shotBonus
 if(duel){
  if(left===startLeft){
   const penalty=Math.floor(Math.max(0,scores[turn]-duelBank[turn])*(game==='Deluxe'?.30:.25))
   scores[turn]-=penalty
   if(penalty)shotStyles.add('No orange −'+penalty.toLocaleString())
  }
  for(const threshold of [25000,75000,125000])if(pegScore>=threshold)total+=bonuses['Mega Shot Bonus'][1]
  if(fever)total+=Math.floor(balls/2)*5000
 }
 if(!left&&!duel&&(!flag('ClearLevel')||items.every(p=>p.hit))&&!flag('NoEndOnWin'))total+=balls*10000
 
 if(!duel&&!flag('NoFreeballs')&&!fever){
 if(catchCount||(!hits&&Math.random()<.5)){balls+=catchCount||1;message('FREE BALL!');fx('freeball2')}
 else if(!hits){message('Miss!');fx('miss')}
 for(let limit of [25000,75000,125000])if(total>=limit){balls++;message('FREE BALL!');fx('freeball2')}
 }
 bonusText=[...shotStyles].join(' · ')+'  +'+total.toLocaleString()
 if(!end&&hits)message('+'+total.toLocaleString())
 if(duel){
  scores[turn]+=total;score=scores[0];streaks[turn]=caughtStreak
  turn=1-turn
  if(duelBalls[turn]<=0&&duelBalls[1-turn]>0)turn=1-turn
  balls=duelBalls[turn];powers=turnPowers[turn];caughtStreak=streaks[turn];waiting=t+1.1
 }else score+=total
 items=items.filter(p=>!p.hit)
 let blue=items.filter(p=>p.k===0||p.k===2);blue.forEach(p=>p.k=0)
 if(blue.length)blue[Math.floor(Math.random()*blue.length)].k=2
 shot=null
 if(duel?duelBalls.every(n=>n<=0):!balls||!items.length||(!left&&!flag('ClearLevel')&&!flag('NoEndOnWin'))){result();if(end==='win')fx('applause')}
 hud()
}
let triple=false,flippers=false,pyramid=false,hat=false
function step(dt){
 elapsed+=dt;for(let p of items)if(p.m)position(p);t+=dt;bucket=323+263*Math.sin(t*1.35)
 if(!shot){if(cpu&&turn&&!end&&t>waiting)launch();return}
 age+=dt
 for(let b of [...flying]){
 travel(b,dt,elapsed,false)
 for(let p of items){
 if(!contact(b,p,hat,fire))continue
 if(fire){light(p,b);p.gone=true;continue}
 if(p.hit){if(age-p.hit>1.6)p.gone=true;continue}
 light(p,b)
 }
 if((flippers||powers.Flippers)&&b.v>0&&Math.min(b.x,646-b.x)<155&&Math.abs(b.y-(467+Math.min(b.x,646-b.x)*(flip>t?-.27:.25)))<11){b.afterFlip=true;b.v=flip>t?-610:-230;b.u=(b.x<323?1:-1)*225}
 if(!fever&&b.v>0&&b.y>508&&b.y<528){
 let delta=b.x-bucket,dist=Math.abs(delta)
 if(dist<55&&flag('FreeballCovered')||Math.abs(dist-52)<9){
 b.v*=-.84;b.u+=Math.sign(delta)*55;b.rim=true;b.y=507
 }
 }
 if(b.y>542||age>25){
 if(fever)shotBonus+=!duel&&items.every(p=>p.hit)?100000:[10000,50000,100000,50000,10000][Math.floor(b.x/129.2)]/(duel?2:1)
 else if(!flag('FreeballCovered')&&Math.abs(b.x-bucket)<(pyramid||powers.Pyramid?95:52)){catchCount++;if(b.rim)style(fire?'Hot Stuff':'Lucky Bounce',25000)}
 else if(wrap&&age<25){wrap=false;b.y=9;b.v=200;continue}
 flying.splice(flying.indexOf(b),1)
 }
 }
 if(!flying.length)finish()
 else{
  shot=flying[0]
  if(age*30>=recording.length)captureShot()
 }
}
function line(x,y,X,Y,w,color){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.strokeStyle=color;c.stroke()}
function label(s,x,y,size){c.font='900 '+size+'px Trebuchet MS';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#341043';c.strokeText(s,x,y);c.fillStyle='#fff197';c.fillText(s,x,y)}
function draw(state=viewState()){
 const {items,flying,shot,age,angle,t,elapsed,bucket,fever,particles,fire,hat,flippers,pyramid,
  flip,powers,left,hits,points,end,until,flash}=state
 paintBoard(elapsed)
 for(let p of items){
 if(p.gone)continue
 let im=p.a===null?pegs:brick,w=im.width;if(!w)continue
 c.save();c.translate(p.x,p.y);c.rotate(p.a||0);c.drawImage(im,0,(p.k+(p.hit?4:0))*20,w,20,-w/2,-10,w,20);c.restore()
 }
 if(!fever){
 line(bucket-52,519,bucket-42,542,8,'gold');line(bucket+52,519,bucket+42,542,8,'gold');line(bucket-43,535,bucket+43,535,16,'#154cbc');label(flag('FreeballCovered')?'CLOSED':duel?'BONUS':flag('NoFreeballs')?'CATCH':'FREE BALL',bucket,540,13)
 }else (duel?[5,25,50,25,5]:[10,50,100,50,10]).forEach((v,i)=>label(v+'k',65+i*129,530,21))
 let u=Math.cos(angle),v=Math.sin(angle)
 if(!shot&&!end&&powers.Guide)trace(angle,true);else if(!shot&&!end)for(let a=.09;a<(guide?1.3:.32);a+=.032){c.fillStyle='white';c.beginPath();c.arc(323+u*a*launchSpeed,18+v*a*launchSpeed+gravity*.5*a*a,2.4,0,7);c.fill()}
 if(cannon.naturalWidth){c.save();c.translate(323,18);c.rotate(angle-Math.PI/2);c.drawImage(cannon,0,shot&&age<.12?114:0,78,57,-39,-22,78,57);c.restore()}
 if(orb.naturalWidth)for(let b of shot?flying:[{x:323+u*32,y:18+v*32}]){
 c.save();if(shot&&fire){c.shadowColor='red';c.shadowBlur=18;c.fillStyle='orange';c.beginPath();c.arc(b.x,b.y,12,0,7);c.fill()}
 c.drawImage(orb,b.x-7,b.y-7,14,14);if(shot&&hat)label('♠',b.x,b.y-6,20);c.restore()}
 if(powers.Flippers||shot&&flippers)for(let x of [0,646])line(x,467,x?491:155,flip>t?425:506,14,'#e96834')
 if(left&&(powers.Pyramid||shot&&pyramid))for(let i of [-1,1])line(bucket+95*i,539,bucket+50*i,517,12,'gold')
 if(flag('FreeballCovered'))line(bucket-50,518,bucket+50,518,10,'#65193a')
 for(let [x,y,h,s] of particles){c.fillStyle='hsl('+h+' 95% 65%)';c.fillRect(x,(y+s*t)%543,5,9)}
 if(shot&&hits)label(points+' × '+hits,85,28,19)
 if(end){c.fillStyle='#130b38cc';c.fillRect(0,195,646,148);label(cumulativeDuel()&&round+1<route.length?'Round complete':duel?(scores[0]===scores[1]?'Draw':scores[0]>scores[1]?'Player 1 wins':cpu?'CPU wins':'Player 2 wins'):end==='win'?'Board cleared!':task.Id?'Challenge failed':'Out of balls',323,255,42);label(end==='win'?'Click to continue':'Click to retry',323,307,24)}
 else if(t<until)label(flash,323,106,29)
}
let last=performance.now(),acc=0
function frame(now){if(lobby.open){last=now;requestAnimationFrame(frame);return}const dt=Math.min(.05,(now-last)/1000);last=now
 if(playback!==null){
  draw(recording[Math.floor(playback)])
  label('REPLAY',568,30,18)
  playback+=dt*30
  if(playback>=recording.length)replay.click()
 }else{
  acc+=dt
  while(acc>=1/240){step(1/240);acc-=1/240}
  draw()
 }
 requestAnimationFrame(frame)
}
