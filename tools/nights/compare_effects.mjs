import fs from 'node:fs';import {createRequire} from 'node:module'
// node tools/nights/compare_effects.mjs EFFECTS.json [type]   (written by record_effects.py)
// Steps the same effects in engine/effects.js and compares every value, every new effect and every drawing call.
createRequire(import.meta.url)('../../engine/effects.js')
const {Effects,Pen,GRID}=globalThis.NightsEffects,N=JSON.parse(fs.readFileSync(process.argv[2])),only=process.argv[3]&&Number(process.argv[3])
const NAMES=['layer','type','age','life','x','y','vx','vy','g','turn','spin','n','colour','kind','more','slow'],FLOAT=new Set(['x','y','vx','vy','g','turn','spin'])
let near=0,odd=0
const grid=Object.entries(GRID).filter(([k,[r,c]])=>N.sizes[k]&&(N.sizes[k][2]!==r||N.sizes[k][3]!==c));if(grid.length)console.log('frame counts differ',grid.map(([k,v])=>[k,...v,...N.sizes[k]]))
// whole numbers must be equal; a float may differ by a hundredth of a pixel or a thousandth of itself; a whole pixel or colour step one apart is counted
function same(a,b,float){
 if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>same(v,b[i],float))
 if(typeof a==='number'&&typeof b==='number'){
  if(a===b)return true
  if(float||!Number.isInteger(a)||!Number.isInteger(b))return Math.abs(a-b)<=Math.max(.01,Math.abs(a)*.001)
  if(Math.abs(a-b)===1){odd++;return true}
 }
 return a===b
}
function world(c){
 const q=c.rolls.slice();let used=0
 return {rolls:()=>[used,q.length],rand(){if(used>=q.length){used++;return 0}return q[used++]},rand15(){return this.rand()},share(){return ((this.rand()%1000)-500)/500},
  balls:(c.balls||[]).map(b=>({...b})),frame:c.frame,time:c.frame,gun:{x:325,y:60},wide:650,high:560,left:75,top:40,jimmy:N.sizes.JIMMY,back:[800,600],shaking:true,quiet:!!c.quiet,crowded:false,plain:false,
  zoom:c.zoom?{size:c.zoom[0],x:c.zoom[1],y:c.zoom[2]}:null,letter:{w:N.sizes.XFEVER[0],h:N.sizes.XFEVER[1]/10,solid:(r,x,y)=>N.letters[r*(N.sizes.XFEVER[1]/10)+y]?.[x]==='1'},
  shook:0,shake(n){this.shook=n},sounds:[],sound(s){this.sounds.push('SOUND_'+s)},said:[0,0],told(k){this.said[k==='ribbon'?1:0]=1},done(){this.sounds.push('done');return null}}
}
const plain=e=>NAMES.map(k=>k==='slow'?+e[k]:k==='colour'?e[k]|0:e[k])
const equal=(a,b)=>NAMES.every((k,i)=>k==='colour'?(a[i]&0xffffff)===(b[i]&0xffffff):same(a[i],b[i],FLOAT.has(k)))
const T={},bad={},fail=(t,...w)=>{(bad[t]??=[]).length<2&&bad[t].push(w)}
for(const c of N.cases){
 if(only&&c.type!==only)continue
 const t=T[c.type]??={cases:0,ticks:0,same:0,calls:0,callsSame:0},w=world(c),s=new Effects(w),e={},calls=[];t.cases++
 NAMES.forEach((k,i)=>e[k]=c.start[i]);e.a=e.b=null
 const o=c.object,thing=(x,y)=>({x,y});if(o.length){e.a=thing(o[0],o[1]);if(o.length>2)e.b=thing(o[2],o[3])}
 if(c.hat){Object.assign(e.a,{fire:c.hat.fire,hat:c.hat.on?{x:c.hat.x,y:c.hat.y,magic:c.hat.magic}:null})}
 if(c.type===47&&e.b)e.b.image='BALL'
 const dev=new Proxy({width:s=>7*s.length,metrics:()=>({height:30,ascent:24}),object:(o,x,y)=>calls.push(['object',x,y]),text:(s,x,y,c)=>calls.push(['text',s,x,y,c,0])},{get:(o,k)=>o[k]||((...a)=>calls.push([k,...a]))})
 const pen=new Pen(dev,im=>N.sizes[im],!!c.solid)
 for(const [k,q] of c.ticks.entries()){
  w.frame=c.frame+k;w.sounds=[];calls.length=0;for(const l of s.layers)l.length=0
  w.shook=0;const made=[],add=s.add;s.add=(...a)=>{const p=add.apply(s,a);made.push([p,a[4]?1:0]);return p}
  const alive=s.step(e);s.add=add;t.ticks++
  const parts=[['alive',+alive,q.alive]]
  let ok=+alive===(q.alive?1:0)&&equal(plain(e),q.state)&&made.length===q.adds.length&&made.every(([p,f],i)=>equal(plain(p),q.adds[i])&&f===q.adds[i][16])&&same(w.sounds,q.sounds)&&(!q.told||same(w.said,q.told))&&(q.mark===undefined||(e.a.mark||0)===q.mark)&&(c.type!==31||!w.shook||w.shook===q.shake)
  if(!ok)fail(c.type,'tick',k,'\n   want',JSON.stringify(q.state),q.alive,q.sounds.join(),'\n   got ',JSON.stringify(plain(e)),+alive,w.sounds.join(),q.adds.length,made.length,JSON.stringify(q.adds[0]),JSON.stringify(made[0]&&plain(made[0][0])),JSON.stringify(c.balls))
  if(q.calls){
   s.show(pen,e);let drawn=calls.length===q.calls.length
   for(let i=0;i<Math.max(calls.length,q.calls.length);i++){t.calls++;const fine=calls[i]&&q.calls[i]&&same(calls[i],q.calls[i],false);if(fine)t.callsSame++;else{drawn=false;fail(c.type,'draw',k,i,'solid '+c.solid,'\n   want',JSON.stringify(q.calls[i]),'\n   got ',JSON.stringify(calls[i]),'\n   e',JSON.stringify(plain(e)))}}
   if(+pen.tinted!==q.left[0]||pen.add!==q.left[1]){drawn=false;fail(c.type,'left over',k,[+pen.tinted,pen.add],q.left)}
   ok&&=drawn
  }
  if(ok)t.same++;else NAMES.forEach((n,i)=>e[n]=q.state[i])
  const u=w.rolls();if(q===c.ticks.at(-1)&&u[0]!==u[1])fail(c.type,'random numbers',u)
 }
}
let a=0,b=0,d=0,f=0;for(const t of Object.values(T)){a+=t.ticks;b+=t.same;d+=t.calls;f+=t.callsSame}
for(const [k,t] of Object.entries(T))if(t.same<t.ticks)console.log('type',Number(k).toString(16),`${t.same} of ${t.ticks} ticks, ${t.callsSame} of ${t.calls} calls`)
for(const [k,l] of Object.entries(bad))for(const v of l)console.log(Number(k).toString(16),...v)
let starts=0,good=0;const lost={}
if(!only)for(const m of N.made){
 const w=world(m),s=new Effects(w),v=m.args,o=m.obj,g=(x,y)=>({x,y}),r=m.regs;w.shook=-1;const made=[],add=s.add;s.add=(...a)=>{const p=add.apply(s,a);made.push([p,a[4]?1:0]);return p}
 ;({fountain:()=>s.fountain(...v),big:()=>s.burst(...v,true),small:()=>s.burst(...v,false),dirt:()=>s.dirt(...v),gather:()=>s.gather(...v),blast:()=>s.blast(...v),ray:()=>s.ray(...v),firework:()=>s.firework(...v,!!m.solid),bubble:()=>s.bubble(...v),
  words:()=>s.words(...v),centre:()=>s.centre(),rainbow:()=>s.rainbow(),coin:()=>s.coin(...v),ribbon:()=>s.ribbon(...v,r.eax),badge:()=>s.badge(...v),wing:()=>s.wing(...v),petals:()=>s.petals(...v),spooky:()=>s.spooky(...v),jimmy:()=>s.jimmy(!!v[0],r.ecx),
  bucket:()=>s.bucket(g(o[0],o[1]),v[0],!!v[1]),pyramid:()=>s.pyramid(...v,g(o[0],o[1])),
  trails:()=>{const b=m.ball;if(m.kind)s.trail(b,m.tick,m.kind,!!m.fever);else if(b.fire)s.flame(b);else if(m.fever||m.slow)s.trail(b,m.tick,0,!!m.fever);else if(m.zen)s.trail(b,m.tick,1);else s.scrape(b,m.tick,m.normal);if(!same(b.run,m.after,true))made.push([{},0])},
  bolt:()=>s.bolt(g(o[0],o[1]),v[1]?g(o[2],o[3]):null,v[2],!!v[3])})[m.name]()
 starts++;const i=m.adds.findIndex((q,i)=>!made[i]||!equal(plain(made[i][0]),q)||made[i][1]!==q[16]),u=w.rolls()
 if(i<0&&made.length===m.adds.length&&u[0]===u[1]&&w.shook===m.shake)good++;else if(!lost[m.name]){lost[m.name]=1;console.log(m.name,'solid',m.solid,JSON.stringify(v),'at',i,made.length,m.adds.length,'rolls',u,'shake',w.shook,m.shake,'\n   want',JSON.stringify(m.adds[i]),'\n   got ',JSON.stringify(made[i]&&plain(made[i][0])))}
}
let steps=0,fine=0
if(!only)for(const [n,c] of (N.runs||[]).entries()){
 const w=world(c),s=new Effects(w);w.frame=1
 for(const [k,[what,v,out,want]] of c.log.entries()){
  let r;if(what==='tick'||what==='skip')s.tick(what==='skip');else if(what==='one')s.add(...v);else if(what==='remove')r=s.remove(...v);else if(what==='find')r=s.find(...v);else if(what==='big'||what==='small')s.burst(...v,what==='big');else if(what==='spooky')s.spooky(v[0],v[1],!!v[2]);else s[what](...v)
  steps++;const got=s.layers,ok=(what==='remove'?r===out:what==='find'?(r?out&&equal(plain(r),out):!out):true)&&got.every((l,i)=>typeof want[i]==='number'?l.length===want[i]:l.length===want[i].length&&l.every((e,j)=>equal(plain(e),want[i][j])))
  if(ok)fine++;else{console.log('manager',n,'step',k,what,v,'returned',r&&typeof r==='object'?plain(r):r,out,'\n   want',want.map(l=>typeof l==='number'?l:l.length),'\n   got ',got.map(l=>l.length));break}
 }
 const u=w.rolls();if(u[0]!==u[1])console.log('manager',n,'random numbers',u)
}
if(steps)console.log(`whole managers: steps ${fine} of ${N.runs.reduce((n,c)=>n+c.log.length,0)}`)
console.log(`ticks ${b} of ${a}, drawing calls ${f} of ${d}, starts ${good} of ${starts}, whole numbers one apart ${odd}`)
