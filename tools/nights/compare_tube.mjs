import fs from 'node:fs';import {createRequire} from 'node:module'
// node tools/nights/compare_tube.mjs OUT_DIR   (tube.json written by record_tube.py)
// Does the same things to the ball tube of engine/game.js and compares every ball, every counter and the drop sound.
const need=createRequire(import.meta.url);for(const f of ['physics','powers','texts','effects','pieces','panels','curves','game'])need('../../engine/'+f+'.js')
const T=globalThis.NightsTube,runs=JSON.parse(fs.readFileSync(process.argv[2]+'/tube.json'));let steps=0,same=0,bad=0
const t=new T()   // one tube for all runs, as in the recorder
for(const [k,run] of runs.entries()){
 for(const [i,[op,n,want]] of run.entries()){
  steps++;t.loaded=false;const heard=t[op](n)
  const got=[+t.still,t.spring,t.push,t.landed,t.low,t.loaded?2:0,+(heard===true),...t.balls.flat()]
  if(got.length===want.length&&got.every((v,j)=>v===want[j]))same++
  else{if(bad++<3)console.log('run',k,'step',i,op,n,'\n original',want.join(' '),'\n engine  ',got.join(' '));process.exit(1)}
 }
}
console.log('ball tube: same',same,'of',steps,'steps in',runs.length,'runs');if(bad)process.exit(1)
