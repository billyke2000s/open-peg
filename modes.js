const {masters,tasks,stages}=catalog,key='peggle.web.2.'+game
function newPlayer(name){return {name,stage:0,best:{},wins:[]}}
function readProfiles(){
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  if(saved?.players?.length&&Array.isArray(saved.players)){
   saved.players=saved.players.map(p=>({
    name:typeof p?.name==='string'?p.name:'Guest',
    stage:Number.isInteger(p?.stage)&&stages[p.stage]?p.stage:0,
    best:p?.best&&typeof p.best==='object'?p.best:{},
    classic:!!p?.classic,tries:p?.tries|0,flips:p?.flips|0,retries:p?.retries|0,marks:p?.marks||{},tops:p?.tops||{},total:+p?.total||0,missed:!!p?.missed,finished:p?.finished|0,anew:!!p?.anew,seen:p?.seen|0,ruled:!!p?.ruled,tips:p?.tips&&typeof p.tips==='object'?p.tips:null,aces:p?.aces||{},clears:p?.clears||{},wins:Array.isArray(p?.wins)?p.wins:[],completed:!!p?.completed
   }))
   if(!Number.isInteger(saved.active)||!saved.players[saved.active])saved.active=0
   return saved
  }
 }catch{}
 return {active:0,players:[newPlayer('Guest')]}
}
let data=readProfiles()
let proposed='Adventure',mode='Quick Play',task={},route=[],round=0,bank=0,player,duel=false,cpu=false,turn=0,scores=[],current,masterId=0
let carriedBalls=null,opponentId=0,difficulty=0,duelBank=[0,0]
function sharedSupply(){return route.length>1&&!!task.Balls}
function cumulativeDuel(){return cpu&&task.ScoreReset==='false'}
function chooseOpponent(){
 if(mode==='Duel'){opponentId=rivalMaster.selectedIndex;difficulty=Math.max(0,rival.selectedIndex-1);if(game==='Nights')difficulty=[-1,0,1,10][difficulty];return}
 if(!cpu)return
 const name=task.Opponents.split(',')[round]?.trim()
 opponentId=name==='Rand'?Math.floor(Math.random()*masters.length):masters.findIndex(m=>m[0]===name)
 difficulty=Number(task.OpponentDifficulty?.split(',')[round])||0
 if(game==='Nights')difficulty=difficulty===2?10:Math.max(-1,Math.min(1,difficulty)) // skill used by the native CPU
}
function restartRun(){
 round=bank=0;carriedBalls=null;duelBank=[0,0]
 if(mode==='Challenge')level.value=route[0]
 chooseOpponent();start()
}
function save(){
 if(game==='Nights')menuState=null
 try{localStorage.setItem(key,JSON.stringify(data))}
 catch{saveWarning.hidden=false}
}
function profile(){player=data.players[data.active];profiles.replaceChildren(...data.players.map((p,i)=>new Option(p.name,i)));profiles.selectedIndex=data.active;configure()}
profiles.onchange=()=>{data.active=profiles.selectedIndex;resume.hidden=true;profile();save()}
create.onclick=()=>{let n=prompt('Player name')?.trim().slice(0,24);if(n){data.active=data.players.push(newPlayer(n))-1;resume.hidden=true;profile();save()}}
title.textContent='Peggle '+game
lobby.style.backgroundImage='linear-gradient(#18073555,#1b0a3d88),url('+game+'/'+(game==='Nights'?'mainmenu':'menu')+'.png)'
document.body.style.backgroundImage='radial-gradient(ellipse at top,#693cb566,#190d4ded),url('+game+'/'+(game==='Nights'?'mainmenu':'menu')+'.png)'
for(let [i,m] of masters.entries())master.add(new Option(m[0]+' · '+m[1],i))
for(let [i,q] of tasks.entries())challenge.add(new Option((i+1)+' · '+q.name,i))
for(let n of ['Adventure','Quick Play','Duel','Challenge']){
 let btn=document.createElement('button');btn.textContent=n;btn.title=n;btn.style.backgroundImage='url('+game+'/'+(n==='Quick Play'?'solo':n.toLowerCase())+'.png)';btn.onclick=()=>{proposed=n;configure()};modes.append(btn)
}
function stageMaster(i){return (game==='Nights'?[0,1,5,2,3,4,6,8,7,9,10]:[0,1,2,3,4,5,6,7,8,9])[Math.floor(i/5)]}
function storyFor(i){
 const ch=story[Math.floor(i/5)],tip=ch.tips[i%5]
 return {title:tip[0]||stages[i][1],text:[...(i%5===0?ch.pages:[]),tip[1]].filter(Boolean).join('\n\n')}
}
function showLesson(){
 lesson.hidden=mode!=='Adventure';lesson.open=false
 if(!lesson.hidden){
  const page=storyFor(level.selectedIndex)
  lessonName.textContent=page.title+' · Adventure notes';lessonText.textContent=page.text
 }
}
for(let [i,m] of masters.entries())rivalMaster.add(new Option(m[0],i))
for(let [i,[id,n]] of stages.entries())boardChoice.add(new Option((i+1)+' · '+n,id))
classic.onchange=()=>{player.classic=classic.checked;save();configure()}
randomBoard.onclick=()=>{
 const pool=[...boardChoice.options].filter(o=>!o.disabled)
 if(pool.length)boardChoice.value=pool[Math.floor(Math.random()*pool.length)].value
}
rival.onchange=()=>{configure();chooseOpponent()}
function configure(){
 if(game==='Nights')menuState=null
 classic.checked=!!player.classic
 const unlocked=player.completed||!player.classic?names.length:player.stage
 const full=unlocked===names.length
 const available=[true,unlocked>0,unlocked>=5,full||game==='Nights'&&unlocked>=15]
 for(let [i,b] of [...modes.children].entries()){
  b.disabled=!available[i]
  if(b.disabled&&proposed===b.textContent)proposed='Adventure'
 }
 for(const o of challenge.options)o.disabled=!full&&o.index>=5
 if(challenge.selectedOptions[0]?.disabled)challenge.selectedIndex=0
 for(let select of [boardChoice,level])for(let o of select.options)o.disabled=o.index<names.length&&o.index>=unlocked
 if(boardChoice.selectedIndex>=unlocked)boardChoice.selectedIndex=0
 const allowed=new Set([0])
 for(let i=0;i<=unlocked;i+=5)allowed.add(stageMaster(i))
 for(let select of [master,rivalMaster]){
  for(let o of select.options)o.disabled=!full&&!allowed.has(o.index)
  if(select.selectedOptions[0]?.disabled)select.selectedIndex=0
 }
 rivals.hidden=proposed!=='Duel'
 rival.setAttribute('aria-label','Duel opponent and CPU difficulty')
 boardOptions.hidden=!['Quick Play','Duel'].includes(proposed)&&!(proposed==='Challenge'&&tasks[challenge.selectedIndex].Levels.toLowerCase()==='pick')
 briefing.textContent=proposed==='Adventure'?storyFor(player.stage).text:''
 briefing.scrollTop=0
 for(let b of modes.children)b.classList.toggle('active',b.textContent===proposed)
 let adv=proposed==='Adventure',ch=proposed==='Challenge',q=tasks[challenge.selectedIndex],i=player.stage
 challenge.hidden=!ch
 let forced=adv?stageMaster(i):ch&&q.Characters?masters.findIndex(m=>m[0]===q.Characters):-1
 master.disabled=forced>=0;if(master.disabled)master.selectedIndex=forced
 portrait.src=(game==='Nights'?'Nights/':'Deluxe/')+['horney','hamster','kattut','alien','lobster','jack','flower','bunny','dragon','owl','eel'][master.selectedIndex]+'.png'
 description.textContent=masters[master.selectedIndex][2]
 objective.textContent=adv?'Board '+(i+1)+' / '+stages.length+' · '+stages[i][1]+'\nBest '+(player.best[stages[i][0]]||0).toLocaleString()+(player.aces?.[stages[i][0]]?' · Ace':''):ch?(player.wins.includes(q.Id)?'★ Completed · ':'')+(q.SmallDesc||q.Desc||rules(q)).replaceAll('\\n',' '):proposed==='Duel'?'Six balls each. Missing orange costs '+(game==='Deluxe'?30:25)+'% of your score.':'Choose your board and Master.'
}
function rules(q){return [q.NumOrange&&'Clear '+q.NumOrange+' oranges',q.ClearLevel&&'Clear every peg',q.ScoreReq&&'Score '+q.ScoreReq,q.Opponents&&'Beat '+q.Opponents,q.Balls&&q.Balls+' balls'].filter(Boolean).join(' · ')||'Clear all orange pegs'}
challenge.onchange=master.onchange=configure
menu.onclick=()=>{if(game==='Nights')return openMenu();if(level.selectedIndex<names.length)boardChoice.selectedIndex=level.selectedIndex;proposed=mode;configure();lobby.showModal()}
resume.onclick=()=>{if(game==='Nights')screens.close();lobby.close()}
lobby.oncancel=e=>{if(resume.hidden&&game!=='Nights')e.preventDefault()}
go.onclick=()=>{
 mode=proposed;task=mode==='Challenge'?tasks[challenge.selectedIndex]:{}
 if(level.value==='tilt')level.selectedIndex=0
 if(!boardOptions.hidden)level.value=boardChoice.value
 route=(task.Levels||'').toLowerCase().split(',').map(s=>s.trim()).map(n=>boards[n]?n:n==='pick'?level.value:['rand','rand2'].includes(n)?names[Math.floor(Math.random()*names.length)]:null)
 round=bank=0;masterId=master.selectedIndex;cpu=!!task.Opponents||mode==='Duel'&&rival.selectedIndex>0;duel=mode==='Duel'||cpu
 level.disabled=mode==='Adventure'||mode==='Challenge'&&!task.Levels.toLowerCase().includes('pick')
 if(mode==='Adventure'){level.selectedIndex=player.stage;level.options[player.stage].disabled=false}
 if(mode==='Challenge')level.value=route[0]
 resume.hidden=false;lobby.close();restartRun();fx('button')
}
// whether the board that has just ended was won
function wins(){
 if(game==='Nights'&&mode==='Challenge')return cumulativeDuel()&&round+1<route.length||goals(false)
 let total=score+(flag('ScoreReset')?0:bank)
 let won=duel?scores[0]>scores[1]:(!left||flag('NoForceWin'))&&(!flag('ClearLevel')||!items.length)&&(!task.ScoreReq||total>=+task.ScoreReq||round+1<route.length&&!flag('ScoreReset'))&&(!task.ScoreCeil||(game==='Nights'?total<+task.ScoreCeil:total<=+task.ScoreCeil))&&(!task.StyleScoreReq||stylePoints>=+task.StyleScoreReq)&&(!task.UniqueStyleShotsReq||new Set(styles).size>=+task.UniqueStyleShotsReq)&&(!task.StyleShots||styles.filter(s=>s.includes('Long Shot')).length>=task.StyleShots.split(',').length)
 if(cumulativeDuel()&&round+1<route.length)won=true
 if(sharedSupply()&&round+1<route.length&&!balls)won=false
 return won
}
function result(){
 player.best[level.value]=Math.max(score,player.best[level.value]||0)
 const won=wins();end=won?'win':'lose'
 if(won&&mode==='Adventure'){player.stage=(level.selectedIndex+1)%names.length;if(!player.stage)player.completed=true}
 if(won&&task.Id&&round+1===route.length&&!player.wins.includes(task.Id))player.wins.push(task.Id)
 save()
}
function advance(){
 if(mode==='Challenge'&&end==='lose')return restartRun()
 if(end==='win'){
 if(mode==='Adventure'){if(!player.stage)return menu.click();level.selectedIndex=player.stage;masterId=stageMaster(player.stage)??masterId}
 else if(mode==='Challenge'){
  if(round+1>=route.length)return menu.click()
  if(sharedSupply())carriedBalls=game==='Nights'?Math.max(1,balls):balls
  if(cumulativeDuel())duelBank=scores.slice()
  round++;bank=flag('ScoreReset')?0:bank+score;level.value=route[round];chooseOpponent()
 }
 else if(!duel)level.selectedIndex=(level.selectedIndex+1)%(player.classic&&!player.completed?Math.max(1,player.stage):names.length)
 }
 start()
}
profile();resume.hidden=true;start();if(game==='Nights')openMenu();else lobby.showModal();requestAnimationFrame(frame)
