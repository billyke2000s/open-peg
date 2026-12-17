const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{let b=await chromium.launch({channel:'chrome'})
try{let p=await b.newPage({viewport:{width:390,height:780}}),errors=[]
p.on('pageerror',e=>errors.push(String(e)))
for(let g of ['Deluxe','Nights','Extreme']){
 await p.goto(require('url').pathToFileURL(__dirname+'/game.html').href+'?game='+g)
 await p.waitForSelector('dialog[open]');await p.waitForTimeout(450)
 await p.screenshot({path:'history/'+g+'-small.png'})
 const report=await p.evaluate(()=>{
  const check=(ok,n)=>{if(!ok)throw Error(game+' '+n)}
  muted=true
  check(lobby.scrollWidth<=lobby.clientWidth+1,'dialog overflow')
  check(story.length*5===names.length,'chapter count')
  for(let i=0;i<names.length;i++)check(storyFor(i).text,'chapter '+i)
  classic.click()
  check(modes.children[1].disabled&&modes.children[2].disabled&&modes.children[3].disabled,'locks')
  player.stage=5;configure();check(!modes.children[2].disabled,'duel locked')
  check([...boardChoice.options].filter(o=>!o.disabled).length===5,'boards')
  if(game==='Nights'){player.stage=15;configure();check(!modes.children[3].disabled&&challenge.options[5].disabled,'nights page')}
  classic.click();proposed='Duel';rival.selectedIndex=4;rivalMaster.selectedIndex=1;configure();go.click()
  check(balls===6&&duelBalls[0]===6&&duelBalls[1]===6&&cpu&&difficulty===3,'duel')
  scores[0]=10000;launch();hits=1;finish()
  check(scores[0]===(game==='Deluxe'?7000:7500),'penalty')
  check(activeMaster()===1,'opponent')
  launch();check(Number.isFinite(shot.u),'cpu aim')
  start();launch();catchCount=1;hits=2;finish();launch();catchCount=1;hits=2;finish()
  check(scores[1]===2*scores[0]&&scores[0]>0,'bucket bonus')
  check(duelBalls[0]===5&&duelBalls[1]===5,'Duel catch awards points only')
  duelBalls=[0,4];turn=0;balls=0;shot={};flying=[];hits=points=shotBonus=catchCount=0;left=1
  finish()
  check(turn===1&&balls===4&&!end,'skip empty Duel player')
  duelBalls=[0,0];turn=1;balls=0;shot={};flying=[];hits=points=shotBonus=catchCount=0
  finish()
  check(end!==null,'finish Duel after both empty')
  return [game,story.length,storyFor(0).title]
 })
 console.log(report)
}
assert.deepEqual(errors,[])
}finally{await b.close()}})()


