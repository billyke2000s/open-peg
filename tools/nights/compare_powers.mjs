import fs from 'node:fs';import {createRequire} from 'node:module'
// node tools/nights/compare_powers.mjs OUT_DIR   (powers.json written by record_powers.py)
createRequire(import.meta.url)('../../engine/powers.js');const M=globalThis.NightsPowers
const N=JSON.parse(fs.readFileSync(process.argv[2]+'/powers.json')),T={},bad=[]
for(const [name,b] of Object.entries(N)){
 if(name==='_aim')continue
 const all=Object.keys(b.kinds).map(k=>{const q=b.piece[k],c=q?.at(-1)[0];return {id:+k,x:b.pos[k][0],y:b.pos[k][1],colour:b.kinds[k],pieces:q?q.slice(0,-1).map(v=>v.slice(0,2)):null,corner:q&&q[c]}})
 for(const [k,i,arg,want] of b.runs){
  if(arg[2])continue   // +0x1f8 is never set in the game
  if(k==='glow'){ // the pegs that light up while an Electrobolt is aimed
   const all2=all.filter(p=>p.id!==i),got=M.boltGlow(all.find(p=>p.id===i),{x:arg[0],y:arg[1]},all2),s=T.glow??={runs:0,same:0,pegs:0};s.runs++;s.pegs+=want.length
   if(got.length===want.length&&got.every(([id,v],n)=>id===want[n][0]&&Math.abs(v-want[n][1])<1e-4))s.same++;else bad.push([name,k,i,arg,got.slice(0,4),want.slice(0,4),got.length,want.length]);continue
  }
  const green=all.find(p=>p.id===i),pegs=all.filter(p=>p!==green),got=k==='bolt'?M.electrobolt(green,{x:arg[0],y:arg[1]},pegs):k==='blast'?M.spaceBlast(green,pegs):M.flowerPower(green,pegs)
  const s=T[k+(arg[2]?' wide':'')]??={runs:0,same:0,sameSet:0,pegs:0};s.runs++;s.pegs+=want.length
  const o=JSON.stringify(got)===JSON.stringify(want),e=JSON.stringify([...got].sort())===JSON.stringify([...want].sort());s.same+=o;s.sameSet+=e
  if(!e)bad.push([name,k,i,arg,'extra',got.filter(x=>!want.includes(x)),'missing',want.filter(x=>!got.includes(x))])
 }
}
console.log(T);if(bad.length)console.log(bad.length,'different',JSON.stringify(bad.slice(0,12)))
let w=0,n=0;const worst=[];for(const [x,y,a] of N._aim){const g=M.aim(x,y),d=Math.abs(Math.atan2(Math.sin(g-a),Math.cos(g-a)));if(d>1e-4){n++;worst.push([x,y,a,g])}else w=Math.max(w,d)}
console.log('aim help: pointers',N._aim.length,'over 0.0001 rad',n,'worst good',w,JSON.stringify(worst.slice(0,6)))
