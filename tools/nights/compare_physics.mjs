import fs from 'node:fs';import * as P from './physics-model.mjs'
// node tools/nights/compare_physics.mjs OUT_DIR   (folder written by record_shots.py)
const dir=process.argv[2],N=JSON.parse(fs.readFileSync(dir+'/native.json')),L=JSON.parse(fs.readFileSync(dir+'/levels.json')),SKIP=['fever','freeballcover','bumperhole','flipper']
const s={mover:[0,0,0],angle:[0,0,0],brick:[0,0,0],edge:[0,0,0]},worst={}
const add=(k,e,lim,w)=>{s[k][0]++;if(e>lim){s[k][1]++;}if(e>s[k][2]){s[k][2]=e;worst[k]=w}}
const box=(o)=>{const xs=o.edges.flatMap(e=>[e.x1,e.x2]),ys=o.edges.flatMap(e=>[e.y1,e.y2]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]}
const flights=[],S={ticks:0,contact:0,ok:0,okc:0,bad:[],worst:0};let lastHits=[];let kinds={}
for(const [name,n] of Object.entries(N)){
 const own=(o,s)=>{for(let m=o.mover;m;m=m.parent)m.key=s+m.ref;return o}
 const objs=[...L[name].objects.map(o=>own(o,'l')),...L._base.objects.map(o=>own(o,'b'))]
 for(const [i,t,x,y,a] of n.movers){const m=P.mover(objs[i].mover,t);const w=[name,i,objs[i].mover.type,t,[m.x,m.y,m.angle],[x,y,a]]
  const e=Math.hypot(m.x-x,m.y-y);add('mover',e,.01,w);if(e>.01)kinds[objs[i].mover.type]=(kinds[objs[i].mover.type]||0)+1
  const d=Math.abs(m.angle-a)%(2*Math.PI);add('angle',Math.min(d,2*Math.PI-d),.001,w)}
 for(const [i,v] of n.bricks){const p=P.brick(objs[i]);add('brick',p.length!==v.length?99:Math.max(...p.map((q,j)=>Math.hypot(q[0]-v[j][0],q[1]-v[j][1]))),.01,[name,i,objs[i].type,p,v])}
 const solid={}
 for(const [i,e,convex,closed] of n.edges){
  const o=objs[i],pts=o.kind==='brick'?P.brick(o):o.points,m=o.mover,mine=P.edges(pts,o.position,o.mover?.angle??o.rotation??0,(o.normaldir??1)!==0)
  solid[i]={convex:!!convex,solid:closed&&(o.normaldir??1)===1}
  add('edge',mine.length!==e.length?99:Math.max(...mine.map((q,j)=>Math.max(Math.hypot(q.x1-e[j][0],q.y1-e[j][1]),Math.hypot(q.nx-e[j][4],q.ny-e[j][5])))),.02,[name,i,o.kind,o.normaldir,mine[0],e[0]])}
 for(const shot of n.shots){
  const world=objs.map((o,i)=>({o,i})).filter(({o})=>(o.collidable||o.peg)&&['circle','brick','poly'].includes(o.kind)&&!SKIP.includes(o.id)).map(({o,i})=>({o,x:o.position[0],y:o.position[1],radius:o.radius,bouncy:o.bouncy,rolly:o.rolly,maxbouncevel:o.maxbouncevel,angle:o.mover?.angle??o.rotation??0,pts:o.kind==='circle'?null:o.kind==='brick'?P.brick(o):o.points,side:(o.normaldir??1)!==0,...solid[i]}))
  const place=w=>{if(w.pts){w.edges=P.edges(w.pts,[w.x,w.y],w.angle,w.side);w.box=box(w)}else w.box=[w.x-w.radius,w.y-w.radius,w.x+w.radius,w.y+w.radius]}
  world.forEach(place)
  const byObj=new Map(world.map(w=>[w.o,w])),cur=new Map(),F=Math.fround
  const seat=m=>{if(!cur.has(m.key))cur.set(m.key,(m.position||m.anchor).slice());return cur.get(m.key)}
  const run=(m,t)=>{let an=m.anchor;if(m.parent){const p=seat(m.parent),q=m.parent_offset;an=[F(m.anchor[0]+p[0]-q[0]),F(m.anchor[1]+p[1]-q[1])]}const r=P.mover(m,t,an);cur.set(m.key,[F(r.x),F(r.y)]);return r}
  const a=shot.deg*Math.PI/180,f=Math.fround,b={x:f(325+42*Math.cos(a)),y:f(30+42*Math.sin(a)),vx:f(4*Math.cos(a)),vy:f(4*Math.sin(a)),radius:6}
  let off=-1,first=-1,hits=0,big=0
  for(let t=0;t<shot.path.length;t++){
   for(const o of objs){const m=o.mover;if(!m||!['circle','brick','poly','line'].includes(o.kind))continue
    if(!o.canmove&&!m.parent)continue
    const [px,py]=seat(m),q=run(m,o.canmove?t+1:0),w=byObj.get(o);if(!w)continue
    w.x=F(q.x);w.y=F(q.y);w.vx=F(w.x-px);w.vy=F(w.y-py)
    if(w.pts){let d=F(F(q.angle)-w.angle);while(d>Math.PI)d=F(d-2*Math.PI);while(d<-Math.PI)d=F(d+2*Math.PI);w.spin=d;w.angle=F(q.angle)}place(w)}
   lastHits=[];if(t){[b.x,b.y,b.vx,b.vy]=shot.path[t-1]};P.tick(b,world,who=>{lastHits.push(who.o.kind+(who.o.mover?'+mv'+who.o.mover.type:'')+(who.o.id?'#'+who.o.id:''));hits++;if(first<0)first=t})
   const e=Math.hypot(b.x-shot.path[t][0],b.y-shot.path[t][1])
   {const q=shot.path[t],ev=Math.hypot(b.vx-q[2],b.vy-q[3]),z=Math.max(e,ev);S.ticks++;const c=lastHits.length>0;S.contact+=c;const good=z<.01;S.ok+=good;S.okc+=c&&good;if(good)S.worst=Math.max(S.worst,z);else S.bad.push([name,shot.deg,t,+e.toFixed(3),+ev.toFixed(3),[...new Set(lastHits)].join('|')])}
   if(off<0&&e>1){off=t}
   if(off<0)big=Math.max(big,e)
  }
  flights.push({name,deg:shot.deg,n:shot.path.length,off,first,hits,big,nat:shot.hits.length})
 }
}
for(const [k,[n,b,m]] of Object.entries(s))console.log(k.padEnd(6),'checked',n,'over tolerance',b,'worst',m.toFixed(5),b?JSON.stringify(worst[k]).slice(0,420):'')
if(Object.keys(kinds).length)console.log('mover types off',kinds)
console.log('single-tick: ticks',S.ticks,'within 0.01',S.ok,'| ticks with contact',S.contact,'within 0.01',S.okc,'| worst good',S.worst.toFixed(5));const g={};for(const x of S.bad)g[x[5]||'(model: no contact)']=(g[x[5]||'(model: no contact)']||0)+1;console.log(g);console.log(JSON.stringify(S.bad.slice(0,30)))