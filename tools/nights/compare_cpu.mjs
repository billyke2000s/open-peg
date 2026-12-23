import fs from 'node:fs';import {createRequire} from 'node:module'
// node tools/nights/compare_cpu.mjs OUT_DIR   (cpu.json written by record_cpu.py)
// Gives the recorded contacts and finished shots to engine/cpu.js and compares the points and the choice.
const need=createRequire(import.meta.url);for(const f of ['physics','powers','texts','effects','pieces','panels','curves','game','cpu'])need('../../engine/'+f+'.js')
const Search=globalThis.NightsSearch,N=JSON.parse(fs.readFileSync(process.argv[2]+'/cpu.json'))
const MASTER={1:'Guide',2:'Flippers',4:'Pyramid',6:'SpookyBall',7:'ZenBall',12:'Fireball',13:'LuckySpin'},bad=[],T={contacts:0,same:0,choices:0,chosen:0,exact:0}
const search=(o,skill,cpu)=>Object.assign(Object.create(Search.prototype),{board:o,skill,cpu,time:0,open:[]})
for(const [n,s] of N.scores.entries()){
 const o={duel:s.duel,master:MASTER[s.master],player:0,o:{},has:k=>s.active&&k===MASTER[s.master]},z=search(o,s.skill,s.cpu),pegs={}
 const shot={contact:-1,first:[],seen:new Set(),orangeAt:-1,left:s.left,sum:0,total:0,n:0,oranges:0,delay:0,balls:[]},b={x:0,y:0,fire:s.fire}
 for(const [kind,t,i,c,want] of s.events){
  z.time=t;const at=v=>v??-1
  if(kind==='freeball*')z.hole(shot,b,{id:'freeball',data:{}})
  else z.contact(shot,b,kind==='peg'?pegs[i]??={x:0,y:0,data:{},peg:{colour:c}}:{id:kind,data:{}})
  const got=[shot.total,shot.sum,shot.left,shot.oranges,+!!b.gone,shot.contact,at(shot.first[0]),at(shot.first[1]),at(shot.first[2]),shot.orangeAt],nat=want.slice(0,10)
  T.contacts++;if(JSON.stringify(got)===JSON.stringify(nat))T.same++;else{bad.push(['score',n,kind,JSON.stringify({...s,events:s.events.length}),'engine '+got,'native '+nat]);break}
 }
}
for(const [n,p] of N.picks.entries()){
 const power={Guide:p.guide,Fireball:p.fire},rolls=[...p.rolls],o={duel:p.duel,score:p.score,player:0,o:{clearLevel:p.clear},has:k=>!!power[k],int:m=>rolls.shift()%m},z=search(o,p.skill,true)
 const shots=p.shots.map(s=>({...s,first:s.first.filter(t=>t>=0),orangeAt:s.orange,total:s.score,sum:s.score}))
 const {best,easy}=z.choose(shots),err=z.error(easy);T.choices++
 const nat=p.none?null:p.shots.reduce((q,s)=>Math.abs(s.angle-p.angle)<Math.abs(q.angle-p.angle)?s:q)
 const same=nat?best&&Math.abs(best.angle-nat.angle)<1e-6:!best;T.chosen+=!!same
 if(same&&Math.abs(err-(nat?p.angle-nat.angle:p.angle))<2e-6&&(!nat||best.delay===p.wait))T.exact++
 else bad.push(['choice',n,JSON.stringify(p),'engine '+best?.angle+' '+err+' easy '+easy])
}
const A={boards:0,shots:0,same:0,boltSets:0,worst:0}
for(const t of N.tries){
 const rolls=[...t.rolls],o={player:0,o:{},angle:t.own,has:()=>false,int:m=>rolls.shift()%m},z=search(o,t.skill,true),got=[]
 z.bucket={mover:{time:600}};z.open=t.pegs.map(([x,y,colour])=>({x,y,kind:'circle',peg:{colour}}));z.add=(a,d=0)=>got.push([globalThis.NightsPowers.clampAim(a),d])
 if(t.bolt&&!t.zen)o.int=m=>0
 if(t.zen)for(let i=-120;i<=120;i++)z.add(t.own+i*.001);else if(t.bolt)z.boltShots();else z.cpuShots()
 A.boards++
 const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
 if(t.bolt&&!t.zen){   // which 15 pegs come first is the C library's shuffle; compare what is done with them
  const pegs=new Set(z.open.map(p=>0)),n=x=>new Map([...new Set(x.map(s=>s[1]))].map(d=>[d,x.filter(s=>s[1]===d).length])),g=n(got),w=n(t.shots)
  if(g.size===w.size&&[...w].every(([d,c])=>g.get(d)===c))A.boltSets++;else bad.push(['bolt tries',t.name,t.skill,t.pegs.length,JSON.stringify([...g]),JSON.stringify([...w])])
  continue
 }
 A.shots+=t.shots.length;let ok=got.length===t.shots.length
 t.shots.forEach((s,i)=>{if(!got[i])return;const e=turn(got[i][0],s[0]);if(process.env.SHOW&&e>1e-4)console.log(t.name,t.skill,i,got.length,got[i][0].toFixed(5),(s[0]+(s[0]<0?2*Math.PI:0)).toFixed(5));if(e<1e-4&&got[i][1]===s[1]){A.same++;A.worst=Math.max(A.worst,e)}else ok=false})
 if(!ok)bad.push(['tries',t.name,'skill '+t.skill,'zen '+t.zen,got.length,t.shots.length,JSON.stringify(got.slice(0,6)),JSON.stringify(t.shots.slice(0,6))])
}
console.log(T,A);for(const b of bad.slice(0,4))console.log(b.join('\\n  '))
if(bad.length)process.exit(1)
