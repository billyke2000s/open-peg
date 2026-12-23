// node tools/nights/compare_panels.mjs PANELS.json   (written by record_panels.py)
// Sets the panels of engine/panels.js to the same values, and compares every drawing call and every counter of the tick.
import fs from 'node:fs';import {createRequire} from 'node:module'
const need=createRequire(import.meta.url);for(const f of ['effects','texts','panels'])need('../../engine/'+f+'.js')
const {Pen}=globalThis.NightsEffects,{Panels}=globalThis.NightsPanels,N=JSON.parse(fs.readFileSync(process.argv[2])),T={},bad=[]
const calls=[],dev=new Proxy({width:s=>7*s.length,text:(s,x,y,k)=>calls.push(['text',s,x,y,k,pen.font])},{get:(o,k)=>o[k]||((im,...a)=>calls.push([k,im,...a]))}),pen=new Pen(dev,im=>N.sizes[im])
const sum=l=>l.reduce((a,b)=>a+b,0)
const task=t=>t&&{noFreeballs:t.plain,styles:sum(t.kinds),stylesDone:sum(t.kinds)-sum(t.left.map(n=>Math.max(0,n))),kinds:t.kindsNeeded,kindsDone:t.seen.filter(n=>n>0).length,points:t.points,got:t.got,boards:t.boards,round:t.round,lives:t.lives,life:t.life,lines:['Clear Orange','2 Balls']}
for(const c of N.cases){
 const p=new Panels(),v=c.panel,q=c.game;for(const k of ['from','fresh','run','step','old','fever','level','goal','most','free','cover','hot','flash'])if(v[k]!==undefined)p[k]=v[k]
 p.light=[v.light0,v.light1];p.blink=[v.blink0,v.blink1];p.lamps=c.lamps;p.theme=0;p.frames=q.frames.map(k=>({theme:1,k:Math.fround(k)}))
 const s={mode:{quick:{0:'Dev',2:'Quick',6:'Demo'}[q.mode],adventure:'Adventure',challenge:'Challenge',frame:{0:'Dev',2:'Quick',6:'Demo'}[q.mode]}[c.what],duel:c.what==='duel'||['count','frame'].includes(c.what)&&!!q.duel,player:q.player,state:['','aim','shot','clear'][q.state],ticks:q.ticks,left:q.left,balls:q.balls,shots:q.shots,
  score:[v.shown0,v.shown1],names:['Player1','Player2'],titles:['Rival','Rival'],top:v.top,holder:'Holder',ace:q.ace,stage:[v.stage,v.number],total:v.total,task:task(c.task),
  tube:{rest:430,y:q.tube.slice(0,25)},frame:n=>Object.fromEntries(['top','gun','left','right','low'].map(k=>[k,(n?'OLD_':'FRAME_')+k.toUpperCase()]))}
 calls.length=0;pen.reset();const draw={light:()=>p.lights(pen),fever:()=>p.feverMeter(pen,s),free:()=>p.freeBallMeter(pen),count:()=>p.ballCount(pen,s)}[c.what]||(c.what==='frame'?()=>p.draw(pen,s):()=>p.scores(pen,s))
 draw();const t=T[c.what]??={cases:0,same:0,calls:0};t.cases++;t.calls+=c.calls.length
 const a=calls.map(x=>JSON.stringify(x)),b=c.calls.map(x=>JSON.stringify(x)),i=a.findIndex((x,i)=>x!==b[i])
 if(a.length===b.length&&i<0)t.same++;else bad.push([c.what,JSON.stringify(v),JSON.stringify(q),JSON.stringify(c.task),a[i<0?b.length:i],b[i<0?a.length:i],a.length+' '+b.length])
}
let ticks=0,same=0
for(const r of N.runs){
 const p=new Panels(),g={shooting:true,fever:false,shot:0,left:r.left,paused:false,shut:false};p.cover=0
 for(const [k,[does,want,frames,lamps,blinks]] of r.log.entries()){
  for(const d of does){const [what,n]=[].concat(d);if(what==='shoot')p.shoot(g.left);else if(what==='reset')p.settle();else if(what==='keep')p.count();else if(what==='points')g.shot=n;else if(what==='orange'){g.left--;p.multiplied()}
   else if(what==='free')p.won(g.shot);else if(what==='state')g.shooting=n===2;else if(what==='fever'){g.fever=true;p.startFever()}else if(what==='open')g.shut=!!n;else if(what==='frame')p.frames.push({theme:1,k:1});else if(what==='blinks'){p.blink=n.slice(0,2);p.flash=n[2]}}
  const was=p.cover;p.tick(g);ticks++;const got=N.fields.map(k=>k==='blink0'?p.blink[0]:k==='blink1'?p.blink[1]:p[k]),ok=JSON.stringify(frames)===JSON.stringify(p.frames.map(f=>f.k))&&(was>0&&!p.cover?p.button===60*blinks[0]+29&&blinks.length===1:!blinks.length)&&got.every((n,i)=>n===want[i])&&(!lamps||JSON.stringify(lamps)===JSON.stringify([...p.lamps.keys()].filter(i=>p.lamps[i])))
  if(ok)same++;else{bad.push(['tick '+k,JSON.stringify(does),JSON.stringify([p.frames.map(f=>f.k),frames]),N.fields.join(),got.join(),want.join()]);break}
 }
}
for(const b of bad.slice(0,+process.argv[3]||6))console.log(b.join('\n   '))
for(const [k,t] of Object.entries(T))console.log(`${k}: ${t.same} of ${t.cases}, ${t.calls} drawing calls`)
console.log(`ticks: ${same} of ${N.runs.reduce((n,r)=>n+r.log.length,0)}`)
if(bad.length)process.exitCode=1
