// Connects the Nights engine to the page. It provides the names that modes.js uses for every edition.
const canvas=document.querySelector('canvas'),names=catalog.stages.map(s=>s[0])
edition.textContent=document.title='Peggle Nights'
catalog.stages.forEach(([n,t],i)=>level.add(new Option((Math.floor(i/5)+1)+'-'+(i%5+1)+' · '+t,n)))
if(boards.tilt){const o=new Option('Pinball Wizard','tilt');o.hidden=true;level.add(o)}
document.querySelector('#hud').hidden=true
let muted=false,fever=null,board=null,end=null,recording=[],playback=null,aiming=false,over=null,leaving=null,notice=null,starter=-1   // over: the window at the end of a level; leaving: the last one, on its way out; notice: the rules before the first Duel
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
 if(screens.open)screens.close();clearReplay();fever?.pause();fever=null;end=null;aiming=false;if(over&&!over.gone){over.slideOut();leaving=over}over=null;notice=null
 if(mode==='Adventure'&&player.anew)Object.assign(player,{anew:false,total:0,retries:0,tries:0})   // a new Adventure counts from nothing
 const progress=mode==='Adventure'&&!player.completed?level.selectedIndex:99,powerups={}
 for(const pair of (task.Powerups||'').split(',')){const [k,v]=pair.trim().split('=');if(k)powerups[k]=+v||1}
 const power=i=>masters[i][1],reached=Math.min(11,1+Math.floor((player.completed||!player.classic?names.length:player.stage)/5))
 board=new NightsBoard({ruler:view.brush,names:['Player 1',cpu?masters[opponentId][0].split(' ').at(-1):'Player 2'],level:boards[level.value],base:nightsBase,orange:+task.NumOrange||25,clearLevel:flag('ClearLevel'),greens:progress>0&&!flag('NoGreens'),purple:progress>1,
  covered:flag('FreeballCovered'),noFreeballs:flag('NoFreeballs'),shared:sharedSupply(),passed:()=>mode==='Challenge'&&!duel&&goals(true),balls:carriedBalls??(+task.Balls||(duel?6:10)),duel,cpu:[false,!!cpu],skill:[0,difficulty],
  masters:[power(masterId),power(duel?opponentId:masterId)],powerups,pool:Array.from({length:mode==='Adventure'?reached:11},(_,i)=>power(stageMaster(i*5))),bonuses,first:duel?firstPlayer():0,
  gravity:+task.GravityMod||1,speed:+task.ProjSpeedMod||1,penalty:+task.ScorePenaltyForNoOrange||0,
  progress:mode==='Adventure'?level.selectedIndex:player.completed?99:player.stage||0,newest:mode==='Adventure'&&!player.completed&&level.selectedIndex===(player.stage||0),
  help:mode==='Adventure'&&!player.completed?balls=>balls<=NightsRules.helpBalls(player.tries||0,level.selectedIndex):null,helpSteps:level.selectedIndex<4?3:2,
  intro:!start.plain,wait:()=>boards[level.value].some(o=>{const im=o.background&&o.image&&view.art('level-'+o.image);return im&&im.naturalWidth>400&&im.naturalHeight>400}),adventure:mode==='Adventure',
  seen(n){const was=player.seen>>>n&1;if(!was){player.seen|=1<<n;save()}return !was},rules:()=>!player.ruled,busy:()=>!!notice,
  prize(){sync();items=board.world.pegs.filter(b=>b.on&&!b.peg.hit);const won=wins();return NightsRules.prizeFor({kind:windowKind(won),mode:mode==='Quick Play'?'Quick':mode,full:board.cleared&&!duel,ahead:duel?scores[0]>scores[1]:board.won,ace:nightsAce[level.value]||0,score})},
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
// what a Duel between the same two adds up to, for as long as the page is open (0040a5d0)
const duels={wins:[0,0],holder:-1,streak:0,fevers:[0,0],points:[0,0]}
function countDuel([a,b]){
 const who=a>b?0:a<b?1:-1;if(who>=0)duels.wins[who]++
 if(who===duels.holder)duels.streak++;else{duels.holder=who;duels.streak=1}
 if(duels.points.some(n=>n>999999999))duels.points=[0,0];duels.points[0]+=a;duels.points[1]+=b
}
// 004b2220, 0041b150: the shared tips one after the other; every fifth time one about the Master instead
function nextTip(){
 const all=window.nightsTips;if(!all)return ''
 const t=player.tips=Object.assign({n:0,all:0,own:[]},player.tips),own=all.masters[masterId%10],levels=player.completed?names.length:player.stage
 const mine=t.n&&t.n%5===0&&levels>=2&&own?.length,tip=mine?own[(t.own[masterId%10]|0)%own.length]:all.all[t.all%all.all.length]
 t.n++;if(mine)t.own[masterId%10]=(t.own[masterId%10]|0)+1;else t.all++
 return tip||''
}
function finishBoard(){
 sync();items=board.world.pegs.filter(b=>b.on&&!b.peg.hit)
 const tries=player.tries||0,adventure=mode==='Adventure',last=adventure&&board.won&&player.stage===names.length-1,bonus=[100000,50000,25000][tries]||0,efficiency=Math.max(100000,(50-(player.retries||0))*200000),retries=player.retries||0,pegs=board.world.pegs.length
 if(adventure){
  if(board.won){player.tries=0;player.total=(player.total||0)+score+bonus;if(last){player.total+=efficiency;player.finished=(player.finished||0)+1;player.anew=true}}
  else{player.tries=tries+1;player.retries=retries+1}
 }
 const ace=!duel&&board.won&&nightsAce[level.value]&&score>=nightsAce[level.value]
 if(!duel)player.tops={...player.tops,[level.value]:Math.max(score,player.tops?.[level.value]||0)}
 if(ace)player.aces={...player.aces,[level.value]:true}
 if(!duel&&board.cleared)player.clears={...player.clears,[level.value]:true}
 let highs=null
 if(!duel&&score>0){const list=(data.scores??={})[level.value]??=[],mine=[player.name,score];list.push(mine);list.sort((a,b)=>b[1]-a[1]);list.length=Math.min(10,list.length);highs=list.map(q=>({name:q[0],score:q[1],fresh:q===mine,row:q}))}
 if(duel){countDuel(scores);player.ruled=true}
 result();if(end==='win'&&task.Id&&!duel){player.marks={...player.marks,[task.Id]:Math.max(bank+score,player.marks?.[task.Id]||0)};save()}
 if(end==='win'&&!board.finale)fx('applause')
 const won=end==='win',more=route.length-1-round,together=cumulativeDuel()||!!task.ScoreReq&&!flag('ScoreReset')
 const kind=windowKind(won)
 over=new NightsDialogs.EndLevel({kind,mode:mode==='Quick Play'?'Quick':mode,stage:Math.floor(player.stage/5),level:player.stage%5,last,finished:player.finished||0,duel:duel&&!(task.Id&&together),counted:!task.Id,cleared:board.cleared,ahead:duel?scores[0]>scores[1]:board.won,
  ace:duel&&!level.value?0:nightsAce[level.value]||0,score,sum:bank+score,total:player.total||0,bonus:adventure&&board.won?bonus:0,tries,efficiency,retries,shots:board.shots[0],free:board.freed[0],share:Math.floor((pegs-items.length)*100/pegs),fever:board.feverPoints[0],style:stylePoints,styled:stylePoints,scores,names:board.o.names,record:duels,
  task:task.Id?{points:+task.ScoreReq||0,under:+task.ScoreCeil||0,all:flag('ClearLevel'),lives:1,style:+task.StyleScoreReq||0,any:flag('NoForceWin')}:null,more,lives:1,tip:adventure||mode==='Quick Play'?nextTip():'',highs,fevered:!!board.fever},(n,rate)=>fx(n,rate)).open(view.pen.reset());save()
}
// the goals of a challenge, asked while a board is played (now) or after it
function goals(now){
 const more=task.StyleShots?task.StyleShots.split(',').length-board.styles.filter(s=>s.includes('Long Shot')).length:0
 return NightsRules.goalsMet({ahead:duel?board.score[0]>board.score[1]:board.won,anyway:flag('NoForceWin'),playOn:flag('NoEndOnWin'),now,last:round+1>=route.length,score:board.score[0]+bank,ceil:+task.ScoreCeil||0,points:+task.ScoreReq||0,
  shots:more,kinds:new Set(board.styles).size,wantKinds:+task.UniqueStyleShotsReq||0,style:board.stylePoints,wantStyle:+task.StyleScoreReq||0})
}
const windowKind=won=>NightsRules.endKind({mode,won,last:round+1>=route.length,together:cumulativeDuel()||!!(+task.ScoreReq||+task.ScoreCeil),lives:1})
// 004b49c0, 004b2c00: another name for a new high score
function rename(line){const n=prompt('Name for the high score',line.name)?.trim().slice(0,24);if(!n)return;line.name=n;line.row[0]=n;save()}
// a button of that window (004b2710). The original asks again before it restarts a challenge
function choose(id){
 const k=over.o.kind
 if(id==='new'){if(mode==='Challenge'){screens.mode=null;screens.show('challenges')}else screens.show('levels',mode==='Duel'?'duel':'quick');return menuState=null}
 if(id==='menu'){if(k===4)return restartRun();if(k===5)return advance();if(k===6){screens.mode=null;screens.show('challenges');return menuState=null}return openMenu()}
 if(k===1||k===2&&mode==='Adventure')return start()
 return advance()
}
const AIM_STEP=Math.PI/1800   // a tenth of a degree for each step of the wheel or press of an arrow key (004728f0)
function closeNotice(){canvas.style.cursor='';notice.slideOut();leaving=notice;notice=null}
// ---- input ----------------------------------------------------------------------
const spot=e=>{const r=canvas.getBoundingClientRect(),w=canvas.clientWidth,h=canvas.clientHeight;return [(e.clientX-r.left-canvas.clientLeft)*800/w,(e.clientY-r.top-canvas.clientTop)*600/h]}
const mine=()=>board.state==='aim'&&!board.o.cpu[board.player]
function aimAt([x,y]){if(mine())board.aim(NightsPowers.aim(x-75,y-40,{speed:NightsPhysics.LAUNCH*board.o.speed,gravity:NightsPhysics.GRAVITY*board.o.gravity}))}
function shoot(at){if(mine()&&board.balls[board.player]>0){clearReplay();board.shoot(at&&[at[0]-75,at[1]-40])}}
canvas.onpointermove=e=>{if(screens.open)return screens.move(spot(e));if(notice){canvas.style.cursor=notice.move(spot(e))?'pointer':'';return}if(over&&playback===null){over.move(spot(e));canvas.style.cursor=over.buttons.some(b=>b.over)||over.naming(spot(e))?'pointer':''}if(e.isPrimary&&view.host){const p=spot(e);view.host.mouse=[p[0]-75,p[1]-40]}if(playback===null&&!end&&e.isPrimary)aimAt(spot(e))}
canvas.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 const at=spot(e);if(screens.open)return screens.down(at)
 if(Math.hypot(at[0]-38,at[1]-565)<30)return menu.click()
 if(Math.hypot(at[0]-761,at[1]-565)<30&&(playback!==null||mine()||end))return replay.click()
 if(playback!==null)return replay.click()
 if(over){const line=over.naming(at);if(line){fx('button');return rename(line)}return over.press(at)}
 if(notice)return notice.press(at)
 if(board.click())return
 aimAt(at)
 if(e.pointerType==='touch'){aiming=true;canvas.setPointerCapture?.(e.pointerId)} // touch: drag to aim, let go to fire
 else shoot(at)
}
canvas.onpointerup=e=>{if(!e.isPrimary)return;if(screens.open)return screens.up(spot(e));if(notice&&playback===null){const ok=notice.release(spot(e));if(ok)closeNotice();return}if(over&&playback===null){const id=over.release(spot(e));if(e.pointerType==='touch')over?.move([-1,-1]);if(id){canvas.style.cursor='';choose(id)}return}if(aiming){aiming=false;if(playback===null&&!end){aimAt(spot(e));shoot(spot(e))}}else board.release()}
canvas.onpointercancel=()=>{aiming=false;board.release()}
canvas.addEventListener('wheel',e=>{if(mine()&&playback===null){e.preventDefault();board.aim(board.angle-Math.sign(e.deltaY)*AIM_STEP)}},{passive:false})
document.addEventListener('keydown',e=>{
 if(lobby.open||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return
 if(screens.open)return screens.key(e.key)
 if(e.key==='Escape')return menu.click()
 if(e.target.closest?.('button,select,input,textarea,a,summary'))return
 if(playback!==null){if(e.code==='Space'){e.preventDefault();if(!e.repeat)replay.click()}return}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();if(mine())board.aim(board.angle+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.02:AIM_STEP))}
 if(e.code==='Space'){e.preventDefault();if(e.repeat)return;if(notice){if(!notice.moving){fx('button');closeNotice()}}else if(over){if(!over.moving){fx('button');choose(over.buttons[2].shown?'go':'menu')}}else if(!board.click())shoot()}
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
  else if(e.type==='extreme'){if(duel)duels.fevers[board.player]++;music.stop();fever=new Audio('Nights/odetojoy.ogg');fever.muted=muted;fever.volume=.45;fever.play().catch(()=>{})}
  else if(e.type==='flip'){player.flips=Math.min(100,(player.flips||0)+1);save()}
  else if(e.type==='peg')music.oranges(board.left)
  else if(e.type==='over')finishBoard()
  else if(e.type==='rules')notice=new NightsDialogs.Notice('Duel Rules',DUEL_RULES,'Continue',(n,rate)=>fx(n,rate)).open(view.pen.reset(),e.still)
  else if(e.type==='turn')replay.disabled=!recording.length
 }
 board.events.length=0
 if(['shot','spin','clear','coin'].includes(board.state)&&board.time%2===0&&recording.length<6000)recording.push({...view.capture(board),steps:view.takeSteps()})
}
const DUEL_RULES='Players ^00FF00^take turns^oldclr^ shooting the ball.\n\nThe goal is to ^00FF00^score more points^oldclr^ than your opponent.\n\nYou are ^FF4444^penalized^oldclr^ if you ^00FF00^fail to hit an orange peg^oldclr^ on a shot!'
view.second=()=>{fx('ting');fx('applause');board.prizeText()}
// what the score windows say (engine/panels.js)
function info(s){
 const i=duel&&s.player?opponentId:masterId,at=level.selectedIndex,list=k=>(task[k]||'').split(',').filter(Boolean),best=data.scores?.[level.value]?.[0]   // the best score anyone has on this level (00465d90)
 const wanted=list('StyleShots').length,panel={mode:mode==='Quick Play'?'Quick':mode,names:['Player 1',cpu?masters[opponentId][0].split(' ').at(-1):'Player 2'],titles:[masters[masterId][0],masters[opponentId][0]],
  top:best?best[1]:player.tops?.[level.value]||0,holder:best?.[0]||player.name,ace:nightsAce[level.value]||0,stage:[Math.floor(at/5)+1,at%5+1],total:over?over.total:player.total||0,   // counts up with the window
  task:task.Id?{noFreeballs:flag('NoFreeballs'),styles:wanted,stylesDone:Math.min(wanted,styles.filter(x=>x.includes('Long Shot')).length),kinds:+task.UniqueStyleShotsReq||0,kindsDone:new Set(styles).size,
   points:+task.StyleScoreReq||0,got:stylePoints,boards:route.length,round,lives:1,life:1,lines:[task.name,task.SmallDesc||'']}:null}
 return {theme:i,panel,title:mode==='Challenge'?task.name:catalog.stages.find(q=>q[0]===level.value)?.[1]||'',windows:playback===null?[leaving,notice,over].filter(Boolean):[],full:board.cleared&&!duel}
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
  acc+=dt*100;while(acc>=1){acc--;view.tick();view.follow(board);step();over?.tick();notice?.tick();if(leaving){leaving.tick();if(leaving.gone)leaving=null}}
  sync()
 }
 render()
}
