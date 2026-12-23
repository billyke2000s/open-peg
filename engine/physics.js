// Peggle Nights ball physics and moving objects, written from docs/nights-spec/physics.md and level-format.md.
// Units: board pixels (650 x 560) and 10 ms ticks. No browser objects are used, so Node can test this file.
;(function(scope){
'use strict'
const f=Math.fround, TAU=2*Math.PI, RAD=Math.PI/180
const GRAVITY=f(.05), CAP=15, SKIN=.01, LAUNCH=4, BALL_RADIUS=6, FIRE_RADIUS=11
const BOUNCE={round:f(.9),edge:f(.82)}, ROLL={round:1,edge:f(1.4)}

// ---- movers -------------------------------------------------------------
function cycle(m,tick){
 const T=m.time,p1=m.pause1||0,p2=m.pause2||0,shift=f((m.phase||0)*T)
 let t=tick+(m.offset||0)
 if(p1>0){
  const total=T+p1+p2,a=Math.trunc(T*(m.phase1||0)/100),b=Math.trunc(((m.phase2||0)-(m.phase1||0))*T/100)+p1+a
  if(total>0){
   t=(Math.trunc((m.postdelayphase||0)*total)+t)%total
   if(t>a){
    if(t<=p1+a)t=a
    else if(t>b&&t<=b+p2)t=b-p1
    else t-=p1+(t>b?p2:0)
   }
  }
 }
 return f(Math.trunc((m.phase||0)*T+t)%T/T)
}
const K15=[f(.8),f(.2),0,.1772499978542328]
const spin=(p,c,a)=>{const x=p[0]-c[0],y=p[1]-c[1],k=Math.cos(a),s=Math.sin(a);return [c[0]+x*k+y*s,c[1]+y*k-x*s]}
function mover(m,tick,anchor=m.anchor){
 const [ax,ay]=anchor,base=m.rotation||0
 if(!m.type||!(m.time>0))return {x:ax,y:ay,angle:base}
 const dir=m.type>=0?1:-1,r=m.radius||0,r2=m.radius2||r,u=cycle(m,tick),w=u*TAU*dir,swing=m.maxangle||Math.PI
 let x=ax,y=ay,angle=base
 const orbit=a=>{x=ax+Math.cos(a)*r;y=ay-Math.sin(a)*r2}
 const facing=a=>m.radius2&&r?Math.atan2(r2*Math.sin(a+Math.PI/2),r*Math.cos(a+Math.PI/2)):a
 switch(Math.abs(m.type)){
 case 1:y=ay-Math.sin(w)*r2;break
 case 2:x=ax+Math.cos(w)*r;break
 case 3:orbit(w);break
 case 4:x=ax+Math.cos(w)*r;y=ay-Math.sin(2*w)*r2*.5;break
 case 5:x=ax+Math.sin(2*w)*r;y=ay-Math.sin(w)*r2;break
 case 6:orbit((Math.sin(u*TAU-Math.PI/2)+1)*swing*.5);break
 case 7:{const a=(Math.sin(u*TAU-Math.PI/2)+1)*swing*.5;x=ax+Math.sin(a)*r;y=ay-Math.cos(a)*r2;break}
 case 8:angle=base+(m.maxangle?dir*m.maxangle:w);break
 case 9:angle=base+(Math.sin(u*TAU)*swing+(m.moverotation||0))*dir;break
 case 11:y=ay-u*r2*dir;break
 case 12:x=ax+u*r*dir;break
 case 15:x=ax+r*(K15[0]*Math.cos(4*w)+K15[1]*Math.cos(3*w));y=ay-r2*(K15[0]*Math.sin(3*w)-K15[2]*Math.cos(2*w)+K15[3]*Math.sin(4*w));break
 case 13:orbit(w);angle=base+facing(w);break
 case 14:{const a=dir*(Math.sin((u-(m.phase||0))*TAU)*swing+(m.moverotation||0))+(m.phase||0)*TAU*dir;orbit(a);angle=base+facing(a);break}
 }
 if(m.moverotation)[x,y]=spin([x,y],anchor,m.moverotation)
 return {x,y,angle}
}
// ---- brick outline ------------------------------------------------------
function brick(b){
 const r=b.type===5?Math.min(600,b.radius):b.radius,R=b.radius+b.thickness,mid=b.brickrotation*RAD
 let a=(b.brickrotation-(b.angle||0)/2)*RAD,z=(b.brickrotation+(b.angle||0)/2)*RAD
 const at=(q,t)=>[Math.cos(t)*q,-Math.sin(t)*q],n=Math.max(0,b.subdiv)
 const arc=(q,from,to)=>Array.from({length:n+2},(_,i)=>at(q,from+(to-from)*i/(n+1)))
 const move=(p,q,t)=>{const d=at(q,t);return [p[0]+d[0],p[1]+d[1]]}
 let inner,outer
 if(b.type===5){
  const c=at(r,mid),h=r/2,s=[Math.sin(mid)*h,Math.cos(mid)*h]
  const p=[c[0]+s[0],c[1]+s[1]],q=[c[0]-s[0],c[1]-s[1]]
  inner=[q,p];outer=[move(p,b.thickness,mid+(b.leftangle||0)*RAD),move(q,b.thickness,mid+(b.rightangle||0)*RAD)]
 }else{
  inner=b.type===1?[at(r,z),at(r,a)]:b.type===2?[move(at(R,z),-b.thickness,mid),move(at(R,a),-b.thickness,mid)]:arc(r,z,a)
  outer=b.type===3?[at(R,a),at(R,z)]:b.type===4?[move(at(r,a),b.thickness,mid),move(at(r,z),b.thickness,mid)]:arc(R,a,z)
 }
 // a straight side that is upright or level but for a hundredth is made exactly so (00495810)
 for(const l of [inner,outer])if(l.length===2&&(b.type===5||(l===inner?b.type<3:b.type>2))){const [p,q]=l===inner?[l[1],l[0]]:l;if(Math.abs(p[0]-q[0])<.01)q[0]=p[0];else if(Math.abs(p[1]-q[1])<.01)q[1]=p[1]}
 const half=l=>{const i=l[Math.floor(l.length/2)],j=l[Math.floor((l.length-1)/2)];return [(i[0]+j[0])/2,(i[1]+j[1])/2]}
 const u=half(inner),v=half(outer),c=[(u[0]+v[0])/2+(b.unk160||0),(u[1]+v[1])/2+(b.unk164||0)]
 return [...inner,...outer,inner[0]].map(([x,y])=>[x-c[0],y-c[1]])
}
// ---- edges --------------------------------------------------------------
function edges(points,position,angle=0,onesided=true){
 const k=Math.cos(angle),s=Math.sin(angle),p=points.map(([x,y])=>[position[0]+x*k+y*s,position[1]+y*k-x*s])
 return p.slice(1).map((q,i)=>edge(p[i],q,onesided))
}
function edge([x1,y1],[x2,y2],onesided=false){
 [x1,y1,x2,y2]=[x1,y1,x2,y2].map(f)
 const [nx,ny]=unit(f(y1-y2),f(x2-x1)),dx=x2-x1,dy=y2-y1
 return {x1,y1,x2,y2,nx,ny,c:f(-f(nx*x1+ny*y1)),onesided,steep:Math.abs(dy)>Math.abs(dx),
  l:Math.min(x1,x2),r:Math.max(x1,x2),t:Math.min(y1,y2),b:Math.max(y1,y2)}
}
// ---- contact tests: each returns {t,x,y,nx,ny,...} or null; best = earliest time so far ------------
const root=v=>f(Math.sqrt(f(v))),unit=(x,y)=>{const l=root(x*x+y*y);return l?[f(x/l),f(y/l)]:[x,y]}
function hitCircle(b,p,best){
 // Single-precision absolute coordinates: the rounding here moves contacts by up to a few hundredths of a pixel.
 const R2=f(f(b.radius-SKIN+p.radius)**2),dx=f(b.x-p.x),dy=f(b.y-p.y)
 if(f(dx*dx+dy*dy)<R2)return {t:0,x:b.x,y:b.y}
 const A=f(b.vx*b.vx+b.vy*b.vy),B=f(2*f(dx*b.vx+dy*b.vy))
 const C=f(f(b.x*b.x+b.y*b.y)+f(p.x*p.x+p.y*p.y)-2*f(b.x*p.x+b.y*p.y)-R2),D=f(B*B-4*A*C)
 if(!(D>=0)||!A)return null
 const q=f(Math.sqrt(D));let t=f((-B-q)/(2*A))
 if(t<0)t=f((q-B)/(2*A))
 return t>=0&&t<best?{t,x:f(b.x+f(b.vx*t)),y:f(b.y+f(b.vy*t))}:null
}
function crossing(e,b,r){ // where the edge meets the ball outline
 const fx=f(e.x1-b.x),fy=f(e.y1-b.y),dx=f(e.x2-e.x1),dy=f(e.y2-e.y1),A=f(dx*dx+dy*dy),B=f(2*f(fx*dx+fy*dy))
 const D=f(B*B-4*A*f(f(fx*fx+fy*fy)-r*r))
 if(D<0)return []
 const q=root(D),ox=f(fx+b.x),oy=f(fy+b.y)
 return [f((q-B)/(2*A)),f((-B-q)/(2*A))].filter(t=>t>=0&&t<=1).map(t=>[f(f(dx*t)+ox),f(f(dy*t)+oy)])
}
function resting(b,e){
 const r=b.radius,rs=f(r-SKIN);let d=f(f(b.x*e.nx+b.y*e.ny)+e.c)
 if(Math.abs(d)>rs)return null
 if(e.steep?b.y+r<e.t||b.y-r>e.b:b.x+r<e.l||b.x-r>e.r)return null
 const c=crossing(e,b,rs)
 if(!c.length)return null
 if(c.length===2){
  let {nx,ny}=e;if(!e.onesided&&d<0){nx=-nx;ny=-ny;d=-d}
  const g=f(r-d);return {t:0,x:f(b.x+f(g*nx)),y:f(b.y+f(g*ny)),nx,ny}
 }
 const first=Math.hypot(e.x1-b.x,e.y1-b.y)<Math.hypot(e.x2-b.x,e.y2-b.y),[ex,ey]=first?[e.x1,e.y1]:[e.x2,e.y2]
 let ox=f(ex-c[0][0]),oy=f(ey-c[0][1])
 if(!ox&&!oy){[ox,oy]=unit(first?e.x1-e.x2:e.x2-e.x1,first?e.y1-e.y2:e.y2-e.y1);ox=f(ox*SKIN);oy=f(oy*SKIN)}
 const x=f(b.x+ox),y=f(b.y+oy),[nx,ny]=unit(f(x-ex),f(y-ey))
 return {t:0,x:f(x+f(nx*SKIN)),y:f(y+f(ny*SKIN)),nx,ny}
}
function face(b,e,best,state){
 let {nx,ny,c}=e;const r=b.radius
 if(!e.onesided&&f(nx*f(b.x-e.x1)+ny*f(b.y-e.y1))<0){nx=-nx;ny=-ny;c=-c}
 const v=f(nx*b.vx+ny*b.vy)
 if(v>.2)return null
 const inside=(x,y)=>e.steep?y>=e.t&&y<=e.b:x>=e.l&&x<=e.r
 if(v===0){
  if(!state.graze||ny||!inside(b.x-nx*r,b.y-ny*r)||Math.abs(nx*b.x+ny*b.y+c)>r)return null
  state.graze=false;return {t:0,x:b.x,y:b.y,nx,ny,still:true}
 }
 const t=f((r-SKIN-c-f(nx*b.x+ny*b.y))/v)
 if(t<0||t>=best)return null
 const x=f(b.x+f(b.vx*t)),y=f(b.y+f(b.vy*t))
 return inside(f(x-f(nx*r)),f(y-f(ny*r)))?{t,x:f(x+f(nx*SKIN)),y:f(y+f(ny*SKIN)),nx,ny}:null
}
function corner(b,ex,ey,best){
 const dx=f(b.x-ex),dy=f(b.y-ey),A=f(b.vx*b.vx+b.vy*b.vy),B=f(2*f(dx*b.vx+dy*b.vy)),r=f(b.radius-SKIN),D=f(B*B-4*A*f(f(dx*dx+dy*dy)-r*r))
 if(!(D>=0)||!A)return null
 let t=f((-B-root(D))/(2*A))
 if(!(t>=0&&t<best))return null
 t=f(t-SKIN/root(b.vx*b.vx+b.vy*b.vy));const x=f(b.x+f(b.vx*t)),y=f(b.y+f(b.vy*t)),[nx,ny]=unit(f(x-ex),f(y-ey))
 return {t:Math.max(0,t),x,y,nx,ny}
}
function hitEdge(b,e,best,state,both=true){
 const r=b.radius+20
 if(e.l>b.x+r||e.r<b.x-r||e.t>b.y+r||e.b<b.y-r)return null
 const rest=resting(b,e);if(rest)return rest
 let hit=null
 for(const test of [()=>face(b,e,best,state),()=>corner(b,e.x1,e.y1,best),...(both?[()=>corner(b,e.x2,e.y2,best)]:[])]){
  const h=test();if(h){hit=h;best=h.t}
 }
 return hit
}
function hitShape(b,s,best,state){
 const m=b.radius+20
 if(s.box&&(s.box[0]>b.x+m||s.box[2]<b.x-m||s.box[1]>b.y+m||s.box[3]<b.y-m))return null
 let hit=null,depth=1e7,near=null,odd=false
 for(const e of s.edges){
  const h=hitEdge(b,e,best,state,false);if(h){hit=h;best=h.t}
  if(!s.solid)continue
  const d=f(-(e.nx*(b.x-e.x1)+e.ny*(b.y-e.y1)))
  if(!s.convex){
   if((e.y1<=b.y&&b.y<e.y2||e.y2<=b.y&&b.y<e.y1)&&b.x<(b.y-e.y1)*(e.x2-e.x1)/(e.y2-e.y1)+e.x1)odd=!odd
   if(d<=0)continue
  }
  if(d<depth){depth=d;near=e}
 }
 if(s.convex&&depth>0)odd=true
 if(odd&&near&&best!==0)hit={t:0,x:b.x+(depth+b.radius)*near.nx,y:b.y+(depth+b.radius)*near.ny,nx:near.nx,ny:near.ny}
 return hit
}
// ---- responses ----------------------------------------------------------
// a ball may be bouncier than usual, in two steps (+0x1a4). No Master uses it
const livelier=(b,k)=>b.bouncy===1?f((k+1)*.5):b.bouncy===2?f((k+3)*.25):k
function offRound(b,p){
 const dx=f(p.x-b.x),dy=f(p.y-b.y),l=root(f(dx*dx)+f(dy*dy)),[nx,ny]=unit(dx,dy),gap=f(p.radius+b.radius-l)
 let k=f(f(f(b.vx-(p.vx||0))*nx+f(b.vy-(p.vy||0))*ny)*livelier(b,p.bouncy||BOUNCE.round))
 if(Math.abs(k)>(p.rolly||ROLL.round))k*=2
 k=f(f(k/1e12)*1e12)
 b.vx=f(b.vx-f(k*nx));b.vy=f(b.vy-f(k*ny));b.x=f(b.x-f(gap*nx));b.y=f(b.y-f(gap*ny))
}
function offEdge(b,s,h){
 const {nx,ny}=h;b.x=h.x;b.y=h.y
 const push=h.still?0:f((s.vx||0)*nx+(s.vy||0)*ny),ox=f(push*nx),oy=f(push*ny),w=s.spin||0
 const ex=f((h.y-s.y)*w),ey=f(-(h.x-s.x)*w)
 let close=-f(nx*f(f(b.vx-ox)-ex)+ny*f(f(b.vy-oy)-ey))
 if(close<0)return
 const k=livelier(b,s.bouncy||BOUNCE.edge)
 if(Math.abs(nx)>.99)close=f(close*5)
 const n=f(b.vx*nx+b.vy*ny)
 if(close<=(s.rolly||ROLL.edge)){ // slow contact: keep only the sliding part
  const z=Math.max(0,f(nx*ex+ny*ey))
  b.vx=f(ox+f(b.vx-f(n*nx))+f(z*nx));b.vy=f(oy+f(b.vy-f(n*ny))+f(z*ny));return
 }
 if(n<0){b.vx=f(k*f(b.vx-f(2*f(n*nx))));b.vy=f(k*f(b.vy-f(2*f(n*ny))))}
 const j=f(k+1),px=f(j*f(ox+ex)),py=f(j*f(oy+ey))
 if(f(px*nx+py*ny)>0){b.x=f(b.x+px);b.y=f(b.y+py)}
 b.vx=f(b.vx+px);b.vy=f(b.vy+py)
 const top=s.maxbouncevel
 if(top>0&&f(b.vx*b.vx+b.vy*b.vy)>top*top){const [x,y]=unit(b.vx,b.vy);b.vx=f(top*x);b.vy=f(top*y)}
}
// One 10 ms tick: gravity, speed cap, then up to 20 contacts.
const store=b=>{b.x=f(b.x);b.y=f(b.y);b.vx=f(b.vx);b.vy=f(b.vy)}
function tick(b,world,onHit,g=GRAVITY){
 b.touched=false
 b.vy=f(b.vy+g)
 const sp=b.vx*b.vx+b.vy*b.vy
 if(sp>CAP*CAP){const q=CAP/Math.sqrt(sp);b.vx*=q;b.vy*=q;store(b)}
 const box=[b.x-b.radius+Math.min(0,b.vx),b.y-b.radius+Math.min(0,b.vy),b.x+b.radius+Math.max(0,b.vx),b.y+b.radius+Math.max(0,b.vy)]
 const near=[];for(const s of world)if(s.on&&s.box&&s.box[0]<=box[2]&&s.box[2]>=box[0]&&s.box[1]<=box[3]&&s.box[3]>=box[1])near.push(s)
 let left=1;const state={graze:true}
 for(let i=0;i<20;i++){
  let best=left,hit=null,who=null
  for(const s of near){const h=s.edges?hitShape(b,s,best,state):hitCircle(b,s,best);if(h){hit=h;who=s;best=h.t}}
  if(!who){b.x=f(b.x+f(left*b.vx));b.y=f(b.y+f(left*b.vy));return}
  if(b.fire&&who.peg){near.splice(near.indexOf(who),1);onHit?.(who);continue} // a fireball touches pegs without bouncing
  b.touched=true
  if(who.edges){offEdge(b,who,hit);b.nx=hit.nx;b.ny=hit.ny}else{b.x=hit.x;b.y=hit.y;offRound(b,who)}
  store(b);onHit?.(who);left=f(left-best)
 }
}
// Will the ball, made `extra` bigger, touch this object within the next tick? (00493700)
const willHit=(b,s,extra)=>{const q={...b,radius:f(b.radius+extra)};return !!(s.edges?hitShape(q,s,1,{graze:true}):hitCircle(q,s,1))}
// Two balls: 0.95 of the closing speed is exchanged (physics.md, "Balls against balls").
function collide(a,b){
 const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy),gap=a.radius+b.radius-l
 if(gap<.01)return false
 const nx=l?dx/l:0,ny=l?dy/l:0,k=((a.vx-b.vx)*nx+(a.vy-b.vy)*ny)*.95
 // the game swaps this share even when the balls are already moving apart
 a.vx=f(a.vx-k*nx);a.vy=f(a.vy-k*ny);b.vx=f(b.vx+k*nx);b.vy=f(b.vy+k*ny)
 a.x=f(a.x-gap/2*nx);a.y=f(a.y-gap/2*ny);b.x=f(b.x+gap/2*nx);b.y=f(b.y+gap/2*ny)
 return true
}
// ---- board objects ------------------------------------------------------
const boxOf=e=>{let l=1e9,t=1e9,r=-1e9,b=-1e9;for(const q of e){if(q.l<l)l=q.l;if(q.t<t)t=q.t;if(q.r>r)r=q.r;if(q.b>b)b=q.b}return [l,t,r,b]}
class Body{
 constructor(o,key,movers){
  this.data=o;this.key=key;this.kind=o.kind;this.id=o.id||''
  this.on=!!o.collidable;this.visible=!!o.visible;this.canmove=!!o.canmove;this.ticks=0;this.run=0
  this.peg=o.peg&&(o.kind==='circle'||o.kind==='brick')?{colour:o.peg.type,variable:!!o.peg.variable,crumble:!!o.peg.crumble,hit:false,at:0,off:0}:null
  this.mover=o.mover?share(o.mover,key[0],movers):null
  const p=o.position||(this.mover?this.mover.at:[0,0])
  this.x=f(p[0]);this.y=f(p[1]);this.angle=o.mover?.angle??o.rotation??0;this.vx=this.vy=this.spin=0
  this.bouncy=o.bouncy;this.rolly=o.rolly;this.maxbouncevel=o.maxbouncevel;this.radius=o.radius
  this.side=(o.normaldir??1)!==0
  this.pts=o.kind==='brick'?brick(o):o.kind==='poly'?o.points:o.kind==='line'?[[o.x1-this.x,o.y1-this.y],[o.x2-this.x,o.y2-this.y]]:null
  if(this.pts){
   const n=this.pts.length,closed=n>2&&Math.hypot(this.pts[0][0]-this.pts[n-1][0],this.pts[0][1]-this.pts[n-1][1])<.01
   this.solid=closed&&(o.normaldir??1)===1;this.convex=closed&&convex(this.pts)
  }
  if(o.kind==='line')this.side=!!o.onesided
  this.shape()
 }
 shape(){
  if(this.pts){this.edges=edges(this.pts,[this.x,this.y],this.angle,this.side);this.box=boxOf(this.edges)}
  else if(this.kind==='circle')this.box=[this.x-this.radius,this.y-this.radius,this.x+this.radius,this.y+this.radius]
  else this.box=null
 }
 move(){
  const m=this.mover;if(!m)return
  if(!this.canmove&&!m.parent&&!this.moving)return
  const px=m.at[0],py=m.at[1]
  if(this.canmove)this.ticks++
  let an=m.anchor
  if(m.parent){const p=m.parent.at,q=m.parent_offset;an=[f(m.anchor[0]+p[0]-q[0]),f(m.anchor[1]+p[1]-q[1])]}
  const q=mover(m,this.ticks,an);m.at=[f(q.x),f(q.y)]
  this.x=m.at[0];this.y=m.at[1];this.vx=f(this.x-px);this.vy=f(this.y-py)
  let d=f(f(q.angle)-this.angle);while(d>Math.PI)d=f(d-TAU);while(d<-Math.PI)d=f(d+TAU)
  this.spin=d;this.angle=f(q.angle);this.shape()
  this.moving=this.canmove||!!(this.vx||this.vy||this.spin)
  if(this.run&&!--this.run)this.canmove=false
 }
 // Play the mover forward to the next time its cycle reaches `part` (0 to 1), then stop. See modes.md, Flippers.
 playTo(part){
  const T=this.mover.time;let n=Math.trunc(part*T)-this.ticks%T
  if(n<=0)n+=T
  this.run=n;this.canmove=true
 }
}
function share(m,prefix,movers){ // several objects can use one mover
 const k=prefix+m.ref
 if(!movers.has(k)){const c={...m};movers.set(k,c);c.at=(m.position||m.anchor).map(f);if(m.parent)c.parent=share(m.parent,prefix,movers)}
 return movers.get(k)
}
function convex(p){
 let sign=0
 for(let i=0,n=p.length-1;i<n;i++){
  const a=p[i],b=p[i+1],c=p[(i+2)%n],k=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])
  if(Math.abs(k)<1e-6)continue
  if(sign&&Math.sign(k)!==sign)return false
  sign=Math.sign(k)
 }
 return true
}
// level files hold 32-bit numbers, so the sums start from those and not from their decimal text
const single=v=>typeof v==='number'?f(v):Array.isArray(v)?v.map(single):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,single(x)])):v
class World{
 constructor(level,base){
  level=single(level);base=single(base)
  const movers=new Map()
  this.bodies=[...level.map((o,i)=>new Body(o,'l'+i,movers)),...base.map((o,i)=>new Body(o,'b'+i,movers))]
  this.pegs=this.bodies.filter(b=>b.peg)
  this.holes=this.bodies.filter(b=>b.kind==='hole')
  this.solid=this.bodies.filter(b=>b.kind==='circle'||b.pts)
 }
 move(){for(const b of this.bodies)if(b.mover)b.move()}
 id(name){return this.bodies.filter(b=>b.id===name)}
 // an independent copy for test shots
 clone(){
  const w=Object.create(World.prototype),movers=new Map()
  const copy=m=>{if(!m)return null;if(!movers.has(m)){const c={...m};movers.set(m,c);c.parent=copy(m.parent)}return movers.get(m)}
  w.bodies=this.bodies.map(b=>{const c=Object.assign(Object.create(Body.prototype),b);c.mover=copy(b.mover);c.peg=b.peg&&{...b.peg};c.origin=b;return c})
  w.pegs=w.bodies.filter(b=>b.peg);w.holes=w.bodies.filter(b=>b.kind==='hole');w.solid=w.bodies.filter(b=>b.kind==='circle'||b.pts)
  return w
 }
}
function inHole(b,h){
 const x=h.data.width/2,y=h.data.height/2,dx=b.x-h.x,dy=b.y-h.y
 return Math.abs(dx)<=x&&Math.abs(dy)<=y&&(!h.data.circular||dx*dx/(x*x)+dy*dy/(y*y)<=1)
}
// Gun: pivot (325,30), the ball starts at (92,1) from it turned to the aim angle. Angles have y up, 0 = right.
const GUN={x:325,y:30,length:92}
function muzzle(a){const c=Math.cos(a),s=Math.sin(a);return {x:f(GUN.x+GUN.length*c+s),y:f(GUN.y+c-GUN.length*s)}}
function launch(a,speed=LAUNCH){const m=muzzle(a);return {x:m.x,y:m.y,vx:f(speed*Math.cos(a)),vy:f(-speed*Math.sin(a)),radius:BALL_RADIUS}}
scope.NightsPhysics={willHit,GRAVITY,CAP,LAUNCH,BALL_RADIUS,FIRE_RADIUS,GUN,mover,brick,edges,tick,collide,Body,World,inHole,muzzle,launch}
})(globalThis)
