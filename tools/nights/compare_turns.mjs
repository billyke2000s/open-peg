import fs from 'node:fs';import {createRequire} from 'node:module'
// node tools/nights/compare_turns.mjs OUT_DIR   (turns.json written by record_turns.py)
// Ends the same shots in engine/game.js and compares, tick by tick: the stage, pegs still lit, the shot's points, both scores,
// the scores on the panel, balls, the tube, the coin, the loaded cannon and the total shown while the pegs vanish.
const need=createRequire(import.meta.url);for(const f of ['physics','powers','game'])need('../../engine/'+f+'.js')
const Board=globalThis.NightsBoard,cases=JSON.parse(fs.readFileSync(process.argv[2]+'/turns.json')),STAGE={clear:3,coin:4,tally:6,aim:1,done:'over'},bad=[],T={ticks:0,same:0},kinds={}
const hole=x=>({kind:'hole',id:'freeball',position:[x,556],width:130,height:20,visible:true,collidable:true,canmove:true,mover:{type:2,anchor:[326,556],time:600,radius:260,phase:.25,position:[326,556]}})
for(const [n,c] of cases.entries()){
 const level=c.colours.map((type,i)=>({kind:'circle',position:[60+i%12*45,150+Math.floor(i/12)*50],radius:10,visible:true,collidable:true,canmove:true,peg:{type,variable:false}}))
 const b=new Board({bonuses:{'Mega Shot Bonus':[0,2500]},level,base:[hole(326)],duel:c.duel,first:c.player,purple:false,orange:0,greens:true,balls:c.balls,masters:['Guide','Guide']})
 b.addGreens=()=>{};b.world.pegs.forEach((o,i)=>{o.peg.colour=c.colours[i];o.kind=c.kinds[i]});b.count()
 b.score=c.score.slice();b.panel=c.score.slice();b.tube.spring=0;b.tube.fill(c.balls[c.player]);b.state='shot';b.loading=0
 const ball={x:300,y:300,vx:0,vy:0,radius:6,first:true};b.dress(ball);b.balllist=[ball]
 for(const [n,[j,t]] of c.hit.entries()){b.ticks=b.time=t;b.touch(ball,b.world.pegs[j]);for(const [at,v] of c.holes||[])if(at===n+1)b.add(v)}
 for(let i=0;i<c.gone;i++)b.pop()
 b.freeing=0;b.triple=c.triple;b.caught=+c.caught;b.int=m=>m===100?c.roll:m===360?c.start:Math.floor(Math.random()*m)
 b.styleTotal=c.sum[3]   // no style shots here: compare_rules.mjs has them
 const start=[b.shotTotal,b.sum,b.hits,b.styleTotal,b.balls[c.player]],was=c.sum.slice(0,5);let word=null
 if(start.some((v,i)=>v!==was[i])){bad.push([n,'before',start.join(),was.join()]);continue}
 const kind=[c.duel?'duel':'single',c.fever?'fever':c.hit.length?'hit':'miss',c.triple?'triple':'',c.gone?'some gone':''].filter(Boolean).join(' ');kinds[kind]=(kinds[kind]||0)+1
 b.balllist=[];b.events=[];let at=0,want
 for(let t=0;t<=c.ticks;t++){
  if(t)b.tick();else{b.endShot();b.tube.tick()}
  while(at<c.log.length&&c.log[at][0]<=t)want=c.log[at++][1]
  const last=c.over&&t===c.ticks
  for(const e of b.events)if(e.type==='text'&&e.key==='total'&&b.state==='clear'&&!b.fever&&e.font!=='warm')word=Number(e.text.replace(/,/g,''))
  b.events=[]
  const got={state:last?STAGE[b.state]:STAGE[b.state]??b.state,player:b.player,left:b.hitQueue.length,shot:b.shotTotal,score:b.score,balls:b.balls,panel:b.panel,tube:b.tube.balls.length,still:+b.tube.still,low:b.tube.low,loading:b.loading,coin:b.coin?b.coin.angle:null}
  if(!c.fever&&!b.noOrange&&c.sum[1]&&STAGE[b.state]===3&&t>0&&want.word!==null&&b.vanished>0&&!b.tripling)got.word=word
  if(c.fever){got.shown=b.shown;delete got.balls}
  const ref={...want,state:last?'over':want.state},diff=Object.keys(got).filter(k=>JSON.stringify(got[k])!==JSON.stringify(ref[k])).map(k=>k+' '+got[k]+' native '+ref[k])
  T.ticks++
  if(diff.length){bad.push([n,kind,'tick '+t,diff.join('; ')]);break}
  T.same++
 }
}
console.log('turns the same',cases.length-bad.length,'of',cases.length,'| ticks the same',T.same,'of',T.ticks,'before the first difference')
console.log(JSON.stringify(kinds));for(const b of bad.slice(0,12))console.log(JSON.stringify(b));if(bad.length)process.exit(1)
