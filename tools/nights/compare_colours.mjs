import fs from 'node:fs';import {createRequire} from 'node:module'
// node tools/nights/compare_colours.mjs OUT_DIR   (colours.json written by record_colours.py)
// Gives engine/game.js the same pegs and the same random numbers, and compares the colour of every peg at each step.
const need=createRequire(import.meta.url);for(const f of ['physics','powers','texts','effects','pieces','panels','curves','game'])need('../../engine/'+f+'.js')
const Board=globalThis.NightsBoard,cases=JSON.parse(fs.readFileSync(process.argv[2]+'/colours.json')),T={picks:0,same:0,start:0,startSame:0},bad=[]
const hole={kind:'hole',id:'freeball',position:[326,556],width:130,height:20,visible:true,collidable:true,canmove:true,mover:{type:2,anchor:[326,556],time:600,radius:260,phase:.25,position:[326,556]}}
cases.forEach((c,n)=>{
 let rolls=c.steps[0].rolls.slice(),short=false
 const pegs=c.pegs.map(([x,y,type,variable])=>({kind:'circle',position:[x,y],radius:10,visible:true,collidable:true,canmove:true,peg:{type,variable}}))
 const b=new Board({level:pegs,base:[structuredClone(hole)],duel:c.duel,newest:c.newest,orange:c.orange,rand:()=>{if(!rolls.length){short=true;return 0}return rolls.shift()}})
 c.steps.forEach((s,k)=>{
  if(k){
   rolls=s.rolls.slice()
   for(const h of s.hits){b.world.pegs[h].peg.hit=true}
   const hits=s.hits.length,green=s.hits.some(h=>c.steps[k-1].colours[h]===4)
   if(hits)b.movePurple()
   if(green&&b.spareGreens>0){b.spareGreens--;b.addGreens(1)}
  }
  const got=b.world.pegs.map(q=>q.peg.colour),ok=!short&&!rolls.length&&got.every((v,i)=>v===s.colours[i])
  T.picks++;T.same+=ok;if(!k){T.start++;T.startSame+=ok}
  if(!ok&&bad.length<8)bad.push([n,c.level,k,'left over',rolls.length,'ran out',short,got.map((v,i)=>v===s.colours[i]?null:[i,v,s.colours[i]]).filter(Boolean).slice(0,6)])
 })
})
console.log(JSON.stringify(T));for(const x of bad)console.log(JSON.stringify(x))
process.exitCode=T.same===T.picks?0:1
