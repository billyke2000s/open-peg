import fs from 'node:fs';import {createRequire} from 'node:module';import {bonuses,wordsDiffer} from './styles.mjs'
// node tools/nights/compare_turns.mjs OUT_DIR   (turns.json written by record_turns.py)
// Ends the same shots in engine/game.js and compares, tick by tick: the stage, pegs still lit, the shot's points, both scores,
// the scores on the panel, balls, the tube, the coin, the loaded cannon, and every word on screen with its place, size, age and looks.
const need=createRequire(import.meta.url);for(const f of ['physics','powers','texts','effects','pieces','panels','curves','game'])need('../../engine/'+f+'.js')
const Board=globalThis.NightsBoard,cases=JSON.parse(fs.readFileSync(process.argv[2]+'/turns.json')),STAGE={clear:3,coin:4,tally:6,aim:1,done:'over'},bad=[],T={ticks:0,same:0,words:0,wordsSame:0},kinds={},odd=[]
const hole=x=>({kind:'hole',id:'freeball',position:[x,556],width:130,height:20,visible:true,collidable:true,canmove:true,mover:{type:2,anchor:[326,556],time:600,radius:260,phase:.25,position:[326,556]}})
for(const [n,c] of cases.entries()){
 const level=c.colours.map((type,i)=>({kind:'circle',position:[60+i%12*45,150+Math.floor(i/12)*50],radius:10,visible:true,collidable:true,canmove:true,peg:{type,variable:false}}))
 const b=new Board({bonuses:{...bonuses,'Extreme Slide':null},level,base:[hole(326)],duel:c.duel,shared:c.shared,first:c.player,purple:false,orange:0,greens:true,balls:c.balls,masters:['Guide','Guide'],names:['Player1','Player2']})
 b.addGreens=()=>{};b.world.pegs.forEach((o,i)=>{o.peg.colour=c.colours[i];o.kind=c.kinds[i]});b.count()
 for(const [i,[x,y,r]] of c.spots.entries()){const o=b.world.pegs[i];o.x=x;o.y=y;o.radius=r}   // where the words over the pegs go
 b.texts.all=[]
 b.score=c.score.slice();b.panel=c.score.slice();b.tube.spring=0;b.tube.fill(c.balls[c.player]);b.state='shot';b.loading=0
 const ball={x:300,y:300,vx:0,vy:0,radius:6,first:true};b.dress(ball);b.balllist=[ball]
 for(const [n,[j,t]] of c.hit.entries()){b.ticks=b.time=t;b.touch(ball,b.world.pegs[j]);for(const [at,v] of c.holes||[])if(at===n+1)b.add(v)}
 for(let i=0;i<c.gone;i++)b.pop()
 b.freeing=0;b.triple=c.triple;b.caught=+c.caught;b.int=m=>m===100?c.roll:m===360?c.start:Math.floor(Math.random()*m)
 const start=[b.shotTotal,b.sum,b.hits,b.styleTotal,b.balls[c.player]],was=c.sum.slice(0,5)
 if(start.some((v,i)=>v!==was[i])){bad.push([n,'before',start.join(),was.join()]);continue}
 const kind=[c.duel?'duel':'single',c.fever?'fever':c.hit.length?'hit':'miss',c.triple?'triple':'',c.gone?'some gone':''].filter(Boolean).join(' ');kinds[kind]=(kinds[kind]||0)+1
 b.balllist=[];b.events=[];let at=0,want,w=0,off=false
 for(let t=0;t<=c.ticks;t++){
  if(t)b.tick();else{b.endShot();b.texts.tick();b.tube.tick()}
  while(at<c.log.length&&c.log[at][0]<=t)want=c.log[at++][1]
  const last=c.over&&t===c.ticks
  b.events=[]
  const got={state:last?STAGE[b.state]:STAGE[b.state]??b.state,player:b.player,left:b.hitQueue.length,shot:b.shotTotal,score:b.score,balls:b.balls,panel:b.panel,tube:b.tube.balls.length,still:+b.tube.still,low:b.tube.low,loading:b.loading,coin:b.coin?b.coin.angle:null}
  if(c.fever){got.shown=b.shown;delete got.balls}
  const ref={...want,state:last?'over':want.state},diff=Object.keys(got).filter(k=>JSON.stringify(got[k])!==JSON.stringify(ref[k])).map(k=>k+' '+got[k]+' native '+ref[k])
  T.ticks++
  if(diff.length){bad.push([n,kind,'tick '+t,diff.join('; ')]);break}
  T.same++
  if(w<c.words.length&&c.words[w][0]===t){
   const diff=wordsDiffer(b.texts.all,c.words[w++][1]);T.words++;if(!diff)T.wordsSame++;else if(!off){off=true;odd.push([n,kind,'tick '+t,diff])}
  }
 }
}
console.log('turns the same',cases.length-bad.length,'of',cases.length,'| ticks the same',T.same,'of',T.ticks,'before the first difference')
console.log('words on screen the same',T.wordsSame,'of',T.words,'times they were written down');for(const b of odd.slice(0,8))console.log(b.join(' '))
console.log(JSON.stringify(kinds));for(const b of bad.slice(0,12))console.log(JSON.stringify(b));if(bad.length)process.exit(1)
