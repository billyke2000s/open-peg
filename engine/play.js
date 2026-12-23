// Connects the Nights engine to the page. It provides the names that modes.js uses for every edition.
const canvas=document.querySelector('canvas'),names=catalog.stages.map(s=>s[0])
edition.textContent=document.title='Peggle Nights'
catalog.stages.forEach(([n,t],i)=>level.add(new Option((Math.floor(i/5)+1)+'-'+(i%5+1)+' · '+t,n)))
if(boards.tilt){const o=new Option('Pinball Wizard','tilt');o.hidden=true;level.add(o)}
document.querySelector('#hud').hidden=true
let muted=false,fever=null,board=null,end=null,recording=[],playback=null,aiming=false,banner=null,starter=-1
// modes.js reads these when a board ends
let score=0,left=0,balls=0,items=[],styles=[],stylePoints=0
const view=new NightsView(canvas,'Nights')
const pool={}
function fx(n,rate=1,volume=1){
 if(muted)return
 const free=(pool[n]??=[]).find(a=>a.paused||a.ended)||(pool[n].length<6?pool[n][pool[n].push(new Audio('Nights/'+n+'.ogg'))-1]:pool[n][0])
 free.volume=Math.min(1,.45*volume*(nightsVolume[n]??1));free.preservesPitch=false;free.playbackRate=Math.max(.25,Math.min(4,rate));free.currentTime=0;free.play().catch(()=>{})
}
const music=new NightsMusic(nightsTunes,'Nights')
// ---- the original front screens, joined to the rules in modes.js ----
let menuMusic=null,menuState=null
function screenState(){
 return menuState??=(()=>{
  const full=player.completed||!player.classic,done=full?names.length:player.stage,stages=Math.floor(done/5),wins=new Set(player.wins),can=[...modes.children].map(b=>!b.disabled)
  const aced=names.filter(n=>player.aces?.[n]).length,cleared=names.filter(n=>player.clears?.[n]).length
  return {player:player.name,fresh:!player.stage&&!player.completed&&!Object.keys(player.best).length,completed:player.completed,at:(Math.floor(player.stage/5)+1)+'-'+(player.stage%5+1),stages,aced,cleared,wins:tasks.filter(q=>wins.has(q.Id)).length,tasks:tasks.length,
   can:{quick:can[1],duel:can[2],challenges:can[3]},trophies:[!!player.completed,cleared===names.length,tasks.every(q=>wins.has(q.Id)),aced===names.length],
   levels:catalog.stages.map(([id,name])=>({id,name,ace:nightsAce[id]||0})),clear:n=>!!player.clears?.[n],ace:n=>!!player.aces?.[n],scores:n=>data.scores?.[n]||[],
   challenge:id=>{const i=tasks.findIndex(q=>q.Id===id);return {open:!challenge.options[i]?.disabled,won:wins.has(id),best:player.marks?.[id]||0}},taskName:id=>tasks.find(q=>q.Id===id)?.name||''}
 })()
}
const screens=new NightsScreens({view,sound:(n,rate)=>fx(n,rate),state:screenState,
 music(n){if(!n){menuMusic?.pause();return}music.stop();menuMusic??=Object.assign(new Audio('Nights/menu.ogg'),{loop:true});menuMusic.volume=.3;menuMusic.muted=muted;menuMusic.play().catch(()=>{})},
 pick(kind,id){
  if(kind==='pick'){proposed='Challenge';challenge.selectedIndex=tasks.findIndex(q=>q.Id===screens.task)}else proposed=kind==='duel'?'Duel':'Quick Play'
  boardChoice.value=id;configure();lobby.showModal()
 },
 task(id){proposed='Challenge';challenge.selectedIndex=tasks.findIndex(q=>q.Id===id);configure();lobby.showModal()},
 back(){if(!resume.hidden)screens.close()},
 menu(id){
  if(id==='adventure'){proposed='Adventure';configure();lobby.showModal()}
  else if(id==='quit')location.href='index.html'
  else if(id==='options'){configure();lobby.showModal()}
  else screens.saying={key:'This page is not rebuilt yet.',age:0}
 }})
function openMenu(){menuState=null;fever?.pause();aiming=false;screens.show('menu')}
sound.onclick=()=>{muted=!muted;sound.textContent=muted?'Sound off':'Sound on';music.level(muted);if(fever)fever.muted=muted;if(menuMusic)menuMusic.muted=muted}
function flag(k){return /^(true|1|yes)$/i.test(task[k])}
function theme(i=board.player){return duel&&i?opponentId:masterId}
function clearReplay(){recording=[];view.takeSteps();playback=null;replay.disabled=true;replay.textContent='Replay'}
replay.onclick=()=>{
 if(!recording.length||replay.disabled)return
 playback=playback===null?0:null;replay.textContent=playback===null?'Replay':'Stop';replay.blur()
}
function firstPlayer(){ // 00469c40: random for the first Duel board after the game opens, then the other player every time
 starter=starter<0?Math.floor(Math.random()*2):1-starter;return starter
}
function start(){
 if(screens.open)screens.close();clearReplay();fever?.pause();fever=null;banner=null;end=null;aiming=false
 const progress=mode==='Adventure'&&!player.completed?level.selectedIndex:99,powerups={}
 for(const pair of (task.Powerups||'').split(',')){const [k,v]=pair.trim().split('=');if(k)powerups[k]=+v||1}
 const power=i=>masters[i][1],reached=Math.min(11,1+Math.floor((player.completed||!player.classic?names.length:player.stage)/5))
 board=new NightsBoard({ruler:view.brush,names:['Player 1',cpu?masters[opponentId][0].split(' ').at(-1):'Player 2'],level:boards[level.value],base:nightsBase,orange:+task.NumOrange||25,clearLevel:flag('ClearLevel'),greens:progress>0&&!flag('NoGreens'),purple:progress>1,
  covered:flag('FreeballCovered'),noFreeballs:flag('NoFreeballs'),shared:sharedSupply(),noEndOnWin:flag('NoEndOnWin'),balls:carriedBalls??(+task.Balls||(duel?6:10)),duel,cpu:[false,!!cpu],skill:[0,difficulty],
  masters:[power(masterId),power(duel?opponentId:masterId)],powerups,pool:Array.from({length:mode==='Adventure'?reached:11},(_,i)=>power(stageMaster(i*5))),bonuses,first:duel?firstPlayer():0,
  gravity:+task.GravityMod||1,speed:+task.ProjSpeedMod||1,penalty:+task.ScorePenaltyForNoOrange||0,
  progress:mode==='Adventure'?level.selectedIndex:player.completed?99:player.stage||0,newest:mode==='Adventure'&&!player.completed&&level.selectedIndex===(player.stage||0),
  help:mode==='Adventure'&&!player.completed?balls=>balls<=NightsRules.helpBalls(player.tries||0,level.selectedIndex):null,helpSteps:level.selectedIndex<4?3:2,
  flips:player.flips,sureMiss:()=>{if(player.missed)return false;player.missed=true;save();return true}})
 board.score=[duel?duelBank[0]:0,duel?duelBank[1]:0];board.panel=board.score.slice()
 board.meters.master(theme());view.load(board,level.value);view.host.select(theme());view.host.frame(true)
 showLesson();if(!resume.hidden)music.board(board.left);sync()
}
function sync(){
 score=board.score[0];scores=board.score;turn=board.player;left=board.left;balls=board.balls[board.player];styles=board.styles;stylePoints=board.stylePoints
 const p=Object.entries(board.power).filter(([,v])=>v>0).map(([k,v])=>k.replace(/([a-z])([A-Z])/g,'$1 $2')+(v<100?' '+v:'')).join(' • ')
 let s=task.Id?task.name+' • '+rules(task):p?'Active: '+p:matchMedia('(pointer:coarse)').matches?'Drag to aim, let go to fire':'Move to aim and click to fire • Arrow keys for fine aim • Space to shoot'
 if(board.has('Flippers')&&board.state==='shot')s='Hold the mouse button or Space to raise the flippers'
 if(mode==='Challenge'){
  if(route.length>1)s+=' • Board '+(round+1)+'/'+route.length
  if(task.ScoreReq)s+=' • Total '+(bank+score).toLocaleString('en-GB')+'/'+Number(task.ScoreReq).toLocaleString('en-GB')
  if(task.StyleScoreReq)s+=' • Style '+stylePoints.toLocaleString('en-GB')+'/'+Number(task.StyleScoreReq).toLocaleString('en-GB')
  if(task.UniqueStyleShotsReq)s+=' • Styles '+new Set(styles).size+'/'+task.UniqueStyleShotsReq
  if(task.StyleShots)s+=' • Long shots '+styles.filter(x=>x.includes('Long Shot')).length+'/'+task.StyleShots.split(',').length
 }
 if(hint.textContent!==s)hint.textContent=s
}
function finishBoard(){
 sync();items=board.world.pegs.filter(b=>b.on&&!b.peg.hit)
 let note=''
 if(mode==='Adventure'){
  if(board.won){
   const bonus=[100000,50000,25000][player.tries||0]||0;if(bonus){board.score[0]+=bonus;board.panel[0]+=bonus;score=board.score[0];note='Try Bonus '+bonus.toLocaleString('en-GB')}
   player.tries=0;player.total=(player.total||0)+score
   if(player.stage===names.length-1){const e=Math.max(100000,(50-(player.retries||0))*200000);player.total+=e;note+='  Efficiency Bonus '+e.toLocaleString('en-GB')}
  }else{player.tries=(player.tries||0)+1;player.retries=(player.retries||0)+1}
 }
 const ace=!duel&&board.won&&nightsAce[level.value]&&score>=nightsAce[level.value]
 if(!duel)player.tops={...player.tops,[level.value]:Math.max(score,player.tops?.[level.value]||0)}
 if(ace)player.aces={...player.aces,[level.value]:true}
 if(!duel&&board.cleared)player.clears={...player.clears,[level.value]:true}
 if(!duel&&score>0){const list=(data.scores??={})[level.value]??=[];list.push([player.name,score]);list.sort((a,b)=>b[1]-a[1]);list.length=Math.min(10,list.length)}
 result();if(end==='win'&&task.Id&&!duel){player.marks={...player.marks,[task.Id]:Math.max(bank+score,player.marks?.[task.Id]||0)};save()}
 if(end==='win')fx('applause')
 const text=cumulativeDuel()&&round+1<route.length?'Round complete':duel?(scores[0]===scores[1]?'Draw':scores[0]>scores[1]?'Player 1 wins':cpu?masters[opponentId][0]+' wins':'Player 2 wins'):end==='win'?(board.cleared?'100% Clear!':ace?'Ace Score!':'Board cleared!'):task.Id?'Challenge failed':'Out of balls'
 banner=[text,(note?note+'  •  ':'')+(end==='win'?'Click to continue':'Click to retry')]
}
// ---- input ----------------------------------------------------------------------
const spot=e=>{const r=canvas.getBoundingClientRect(),w=canvas.clientWidth,h=canvas.clientHeight;return [(e.clientX-r.left-canvas.clientLeft)*800/w,(e.clientY-r.top-canvas.clientTop)*600/h]}
const mine=()=>board.state==='aim'&&!board.o.cpu[board.player]
function aimAt([x,y]){if(mine())board.aim(NightsPowers.aim(x-75,y-40,{speed:NightsPhysics.LAUNCH*board.o.speed,gravity:NightsPhysics.GRAVITY*board.o.gravity}))}
function shoot(){if(mine()&&board.balls[board.player]>0){clearReplay();board.shoot()}}
canvas.onpointermove=e=>{if(screens.open)return screens.move(spot(e));if(e.isPrimary&&view.host){const p=spot(e);view.host.mouse=[p[0]-75,p[1]-40]}if(playback===null&&!end&&e.isPrimary)aimAt(spot(e))}
canvas.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 const at=spot(e);if(screens.open)return screens.down(at)
 if(Math.hypot(at[0]-38,at[1]-565)<30)return menu.click()
 if(Math.hypot(at[0]-761,at[1]-565)<30&&(playback!==null||mine()||end))return replay.click()
 if(playback!==null)return replay.click()
 if(end)return advance()
 if(board.click())return
 aimAt(at)
 if(e.pointerType==='touch'){aiming=true;canvas.setPointerCapture?.(e.pointerId)} // touch: drag to aim, let go to fire
 else shoot()
}
canvas.onpointerup=e=>{if(!e.isPrimary)return;if(screens.open)return screens.up(spot(e));if(aiming){aiming=false;if(playback===null&&!end){aimAt(spot(e));shoot()}}else board.release()}
canvas.onpointercancel=()=>{aiming=false;board.release()}
canvas.addEventListener('wheel',e=>{if(mine()&&playback===null){e.preventDefault();board.aim(board.angle+Math.sign(e.deltaY)*.0025)}},{passive:false})
document.addEventListener('keydown',e=>{
 if(lobby.open||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return
 if(screens.open)return screens.key(e.key)
 if(e.key==='Escape')return menu.click()
 if(e.target.closest?.('button,select,input,textarea,a,summary'))return
 if(playback!==null){if(e.code==='Space'){e.preventDefault();if(!e.repeat)replay.click()}return}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();if(mine())board.aim(board.angle+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.02:.0025))}
 if(e.code==='Space'){e.preventDefault();if(e.repeat)return;if(end)advance();else if(!board.click())shoot()}
})
document.addEventListener('keyup',e=>{if(e.code==='Space'&&board&&!lobby.open)board.release()})
level.onchange=()=>{if(mode==='Challenge')route[0]=level.value;restartRun();level.blur()}
reset.onclick=()=>{if(mode==='Adventure'&&!end&&board.state!=='over'&&board.score[0]+board.hits>0){player.tries=(player.tries||0)+1;player.retries=(player.retries||0)+1;save()}restartRun();reset.blur()}
// ---- the aiming line: a test flight in a still copy of the board (004981c0) -----------------
// `at` is the tick of the first touch. With Super Guide the flight goes on for 140 ticks, or 5 if the first touch moves.
function preview(){
 if(!mine()||playback!==null||board.loading>0&&board.loading<11)return null   // no aim line until the ball is in (004996a0)
 const guide=board.has('Guide'),bodies=board.world.solid,g=NightsPhysics.GRAVITY*board.o.gravity,path=[]
 const b=Object.assign(NightsPhysics.launch(board.angle,NightsPhysics.LAUNCH*board.o.speed),board.has('Fireball')?{fire:true,radius:NightsPhysics.FIRE_RADIUS}:{})
 let at=-1,turn=0,more=guide?140:1
 for(let i=0;i<200&&b.y<540&&more>0;i++){
  const was=[b.vx,b.vy];let hits=0;NightsPhysics.tick(b,bodies,o=>{hits++;if(o.mover&&o.canmove)more=Math.min(more,5)},g);path.push([b.x,b.y])
  if(at>=0){more--;if(hits)break}else if(hits){at=i;turn=Math.atan2(was[1],was[0])}
 }
 return {path,at,turn,length:guide?80:40}
}
// ---- main loop: 100 ticks a second, less during slow motion ------------------------
function step(){   // one frame of 10 ms; while the board is slowed, most effects move a part of a step every frame (0040e1e0)
 board.meters.master(theme());board.shut=replay.disabled
 if(board.clock()){tick();view.effectsTick(board);view.hostTick(board,theme())}else{board.panels();view.host.settle()}
 humming()
 if(board.slow)view.effectsSlow(board.slow.rate/1000)
}
view.sound=(n,rate,volume)=>fx(n,rate,volume)
// the fireball's burning and the Electrobolt's humming go on as long as there is one, in the cannon or on the board (00492550, 004925e0)
const hums={}
function hum(name,on,wait=0){
 const a=hums[name]??=Object.assign(new Audio('Nights/'+name+'.ogg'),{loop:true,ticks:0})
 a.ticks=on?a.ticks+1:0;const go=on&&a.ticks>wait&&!muted;a.volume=Math.min(1,.45*(nightsVolume[name]??1))
 if(go&&a.paused)a.play().catch(()=>{});else if(!go&&!a.paused){a.pause();a.currentTime=0}
}
function humming(){
 const aim=(board.state==='aim'||board.state==='zen')&&board.balls[board.player]>0&&board.loading!==1,bolt=!!board.loaded.bolt
 if(bolt&&!hums.lightning_shockwave?.ticks)fx('lightning_shockstart')
 hum('fireballloopv4',aim&&board.has('Fireball')||board.balllist.some(b=>b.fire));hum('lightning_shockwave',bolt||board.balllist.some(b=>b.bolt),40)
}
function tick(){
 for(const b of board.balllist){b.px=b.x;b.py=b.y}
 board.tick()
 for(const e of board.events){
  view.event(e)
  if(e.type==='sound')fx(e.name,e.rate,e.volume)
  else if(e.type==='extreme'){music.stop();fever=new Audio('Nights/odetojoy.ogg');fever.muted=muted;fever.volume=.45;fever.play().catch(()=>{})}
  else if(e.type==='flip'){player.flips=Math.min(100,(player.flips||0)+1);save()}
  else if(e.type==='peg')music.oranges(board.left)
  else if(e.type==='over')finishBoard()
  else if(e.type==='turn')replay.disabled=!recording.length
 }
 board.events.length=0
 if(['shot','spin','clear','coin'].includes(board.state)&&board.time%2===0&&recording.length<6000)recording.push({...view.capture(board),steps:view.takeSteps()})
}
// what the score windows say (engine/panels.js)
function info(s){
 const i=duel&&s.player?opponentId:masterId,at=level.selectedIndex,list=k=>(task[k]||'').split(',').filter(Boolean),best=data.scores?.[level.value]?.[0]   // the best score anyone has on this level (00465d90)
 const wanted=list('StyleShots').length,panel={mode:mode==='Quick Play'?'Quick':mode,names:['Player 1',cpu?masters[opponentId][0].split(' ').at(-1):'Player 2'],titles:[masters[masterId][0],masters[opponentId][0]],
  top:best?best[1]:player.tops?.[level.value]||0,holder:best?.[0]||player.name,ace:nightsAce[level.value]||0,stage:[Math.floor(at/5)+1,at%5+1],total:player.total||0,
  task:task.Id?{noFreeballs:flag('NoFreeballs'),styles:wanted,stylesDone:Math.min(wanted,styles.filter(x=>x.includes('Long Shot')).length),kinds:+task.UniqueStyleShotsReq||0,kindsDone:new Set(styles).size,
   points:+task.StyleScoreReq||0,got:stylePoints,boards:route.length,round,lives:1,life:1,lines:[task.name,task.SmallDesc||'']}:null}
 return {theme:i,panel,banner:playback===null?banner:null,full:board.cleared&&!duel}
}
let last=0,acc=0
function render(){
 const s=playback===null?view.capture(board,Math.min(1,board.slow?(board.slow.part+board.slow.rate*acc)/1000:acc)):recording[Math.floor(playback)],o=info(s)
 o.live=playback===null;if(!o.live)view.replayTo(Math.floor(playback),recording);o.aim=preview();o.guide=board.has('Guide');view.draw(s,o)
 if(playback!==null)view.write('text','Instant Replay',400,130,{align:'center'})
}
function draw(){render()}
function frame(now){
 requestAnimationFrame(frame)
 const dt=Math.min(.05,(now-last)/1000||0);last=now
 if(screens.open||lobby.open||playback!==null||end)for(const n in hums)hum(n,false)
 if(screens.open){acc+=dt*100;while(acc>=1){acc--;screens.tick()}return screens.draw()}
 if(lobby.open)return
 if(playback!==null){playback+=dt*50;if(playback>=recording.length)replay.click()}
 else{
  acc+=dt*100;while(acc>=1){acc--;view.tick();view.follow(board);step()}
  sync()
 }
 render()
}
