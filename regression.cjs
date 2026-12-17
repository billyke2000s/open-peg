const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')

;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  for(const edition of ['Deluxe','Nights','Extreme']){
   const url=pathToFileURL(__dirname+'/game.html').href+'?game='+edition
   await p.goto(url)
   await p.waitForSelector('dialog[open]')
   await p.evaluate(()=>localStorage.setItem(key,'{'))
   await p.reload()
   await p.waitForSelector('dialog[open]',{timeout:4000})
   console.log(edition,await p.evaluate(()=>{
    muted=true
    let checks=0
    function check(value,why){if(!value)throw Error(game+' '+why);checks++}
    function begin(q){
     proposed=q?'Challenge':'Duel'
     if(q)challenge.selectedIndex=tasks.indexOf(q)
     configure();go.click()
     check(route.every(n=>!q||boards[n]),'route '+q?.name)
     if(q){
      if(q.Balls)check(balls===+q.Balls,'ball limit '+q.name)
      if(q.NumOrange)check(left===+q.NumOrange,'orange count '+q.name)
      if(q.FreeballCovered==='true')check(flag('FreeballCovered'),'covered bucket '+q.name)
      if(q.NoFreeballs==='true')check(flag('NoFreeballs'),'free balls disabled '+q.name)
      if(q.NoGreens==='true')check(items.every(p=>p.k!==3),'green pegs disabled '+q.name)
      if(q.Powerups)for(const pair of q.Powerups.split(',')){
       const [power,duration]=pair.trim().split('=')
       check((powers[power]||0)===+duration,'power '+power+' '+q.name)
      }
     }
    }
    check(player.name==='Guest','corrupt save')
    begin()
    launch();powers.Guide=3;hits=1;catchCount=1;finish()
    check(turn===1&&!powers.Guide&&scores[0]>=2500,'second player')
    launch();hits=1;finish()
    check(turn===0&&powers.Guide===3,'first player')
    for(const q of tasks){
     begin(q)
     if(cpu){
      turn=1
      check(masters[activeMaster()]&&(q.Opponents.startsWith('Rand')||masters[activeMaster()][0]===q.Opponents),'opponent')
      if(cumulativeDuel()){
       scores=[0,100];result();advance()
       check(round===1&&scores[1]===100,'cumulative duel')
      }
     }
     if(sharedSupply()){
      left=0;balls=2;result();advance()
      check(round===1&&balls===2,'shared supply')
      balls=0;left=1;result();advance()
      check(!round&&!bank&&balls===+q.Balls&&level.value===route[0],'retry')
      left=balls=0;result();check(end==='lose','empty supply')
     }
     if(q.ClearLevel){
      for(const orangeFirst of [true,false]){
       start();launch();items=items.slice(0,2);left=1
       items[0].k=Number(orangeFirst);items[1].k=1-items[0].k
       light(items[0],shot);check(!fever,'early finale')
       light(items[1],shot);check(fever,'missing finale')
       finish();check(end==='win','clear all')
      }
     }
     if(q.ScoreReq&&route.length>1){
      for(let i=0;i<route.length;i++){
       left=0;score=i===0?+q.ScoreReq-1:0;result()
       if(i+1<route.length)advance()
      }
      check(end==='lose'&&!player.wins.includes(q.Id),'below threshold')
      score=1;result();check(end==='win'&&player.wins.includes(q.Id),'threshold')
     }
    }
    return checks
   }))
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
