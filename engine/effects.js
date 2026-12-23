// The original's effects (sparks, rings, bolts, fireworks, words): how each one moves, what it draws, and what starts it.
// Read from Effect (00455cc0 to 0045ce20) and EffectMgr (00456fd0, 0045d2b0 to 0045fd50). A pen writes the drawing calls,
// so the same code draws in the browser and is compared call by call with the original (tools/nights/compare_effects.mjs).
;(function(scope){
'use strict'
const F=Math.fround,I=Math.trunc,{sin,cos,atan2,sqrt,min,max,abs}=Math,RAD=F(Math.PI),HALF=F(Math.PI/2),TURN=F(2*Math.PI),EIGHTH=F(Math.PI/4),GRAVITY=F(.05)
// rows and columns of the pictures that hold several frames, and ticks per frame
const GRID={SPARKLE:[1,14],SMOKE:[1,20],EMBER:[1,8,6],FLECK:[4,1],FIREBALLFIRE:[30,1],BUBBLES:[1,5],SPOOKYPOOF1:[2,1],SPOOKYPOOF2:[2,1],XFEVER:[10,1],XFEVERGLOW:[7,1],LIGHTNING_FRONT:[1,5],LIGHTNING_FRONT_SMALL:[1,5],COINHILIGHT:[2,1],TIPARROW:[1,2],
 INT_FREEBALLMETER:[1,3],INT_FREEBALLMETERTOP:[1,3],INT_FBLIGHTUP:[3,1],INT_FBFREEBALL:[3,2],INT_FBPOINTS:[3,2],INT_FEVERBARS:[4,1],INT_FEVERBARLITES:[4,1],REPLAYBUTTON:[2,1],
 IP_SHOOTERBACK:[11,1],IP_ORBGLOW:[11,1],IP_POWERUPBANNER:[11,2],CANNON:[3,1],
 BALLPEG:[8,1],DLG_MASTERSTAGEPROGBAR:[2,1],LIGHTNING_BALLSPARK:[1,7],LIGHTNING_SPARK:[1,4]}
const JIMMY=['Extreme!','Tubular!','Radical!','Awesome!','Insane!','Freak Out!','Whoa...','Wicked!','Mad Skills!','Excellent!','Rock On!','Toasty!']
const GLOW=[0,1,4,0,0,0,5,6,3,2]
const hue=(h,light=128)=>{ // 0054f880 at full strength
 const v=light<128?I(510*light/255):light+255-light,y=I(2*light-v),c=6*h>>8,f=(v-y)*((h-I(c*256/6))*6)/255,x=min(255,I(y+f)),z=max(0,I(v-f))
 const [r,g,b]=[[v,x,y],[z,v,y],[y,v,x],[y,z,v],[x,y,v],[v,y,z]][c]||[v,x,y]
 return r<<16|g<<8|b
}
// a turn, a stretch and a shift, kept apart until they have to be mixed (005606f0 to 00560920)
class Shape{
 constructor(){this.clear()}
 clear(){this.mixed=this.turned=this.scaled=false;this.ax=this.ay=this.bx=this.by=this.angle=0;this.sx=this.sy=1;return this}
 mix(){if(!this.mixed){this.m=this.matrix();this.mixed=true}}
 times(a){const b=this.m,m=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)m.push(F(a[3*i]*b[j]+a[3*i+1]*b[3+j]+a[3*i+2]*b[6+j]));this.m=m}
 matrix(){
  if(this.mixed)return this.m
  let m=[1,0,this.ax,0,1,this.ay,0,0,1]
  if(this.scaled){m[0]=this.sx;m[4]=this.sy}
  else if(this.turned){const c=F(cos(this.angle)),s=F(sin(this.angle));m=[c,s,F(c*this.ax+s*this.ay),-s,c,F(-s*this.ax+c*this.ay),0,0,1]}
  m[2]=F(m[2]+this.bx);m[5]=F(m[5]+this.by);return m
 }
 scale(x,y=x){
  x=F(x);y=F(y)
  if(!this.mixed&&!this.turned&&!this.ax&&!this.ay&&!(x<0&&F(this.sx*x)!==-1)&&y>=0){this.scaled=true;this.sx=F(this.sx*x);this.sy=F(this.sy*y)}
  else{this.mix();this.times([x,0,0,0,y,0,0,0,1])}
  return this
 }
 turn(a){a=F(a);if(!this.mixed&&!this.scaled){this.turned=true;this.angle=F(this.angle+a)}else{this.mix();const c=F(cos(a)),s=F(sin(a));this.times([c,s,0,-s,c,0,0,0,1])}return this}
 shift(x,y){x=F(x);y=F(y);if(this.mixed)this.times([1,0,x,0,1,y,0,0,1]);else if(this.turned||this.scaled){this.bx=F(this.bx+x);this.by=F(this.by+y)}else{this.ax=F(this.ax+x);this.ay=F(this.ay+y)}return this}
}
// the original's Graphics: colour, additive drawing, clipping, and the choice of drawing call. `device` gets the calls.
class Pen{
 constructor(device,sizes,solid=true){this.device=device;this.sizes=sizes;this.solid=solid;this.reset()}
 reset(){this.tinted=false;this.add=0;this.rgba=[255,255,255,255];this.clip=null;return this}
 size(im){if(im.w)return {w:im.w,h:im.h,rows:1,cols:1,cw:im.w,ch:im.h};const s=this.sizes(im),g=GRID[im]||[1,1];return {w:s[0],h:s[1],rows:g[0],cols:g[1],cw:I(s[0]/g[1]),ch:I(s[1]/g[0])}}
 cel(im,n){const s=this.size(im);return [(n%s.cols)*s.cw,I(n/s.cols)*s.ch,s.cw,s.ch]}
 full(im){const s=this.size(im);return [0,0,s.w,s.h]}
 tint(on){this.tinted=on;return this}
 glow(on){this.add=on?1:0;return this}
 colour(rgb,a=255){this.rgba=[rgb>>16&255,rgb>>8&255,rgb&255,a];return this}
 fade(k){for(let i=0;i<3;i++)this.rgba[i]=I(this.rgba[i]*F(k))}
 get c(){return this.tinted?this.rgba.slice():[255,255,255,255]}
 cut(x,y,w,h){const q=this.clip;if(!q)return [x,y,w,h];const l=max(x,q[0]),t=max(y,q[1]),r=min(x+w,q[0]+q[2]),b=min(y+h,q[1]+q[3]);return r>l&&b>t?[l,t,r-l,b-t]:null}
 fill(x,y,w,h){if(this.rgba[3])this.device.fill([I(x),I(y),w,h],this.rgba.slice(),this.add)}
 pic(im,x,y,src=this.full(im),mirror=false){
  const s=this.size(im);x=I(x);y=I(y);if(src[0]+src[2]>s.w||src[1]+src[3]>s.h)return
  const r=this.cut(x,y,src[2],src[3]);if(!r||r[2]<1||r[3]<1)return
  if(mirror)this.device.mirror(im,r[0],r[1],[src[0]+src[2]-r[0]-r[2]+x,src[1]-y+r[1],r[2],r[3]],this.c,this.add)
  else this.device.blt(im,r[0],r[1],[src[0]-x+r[0],src[1]-y+r[1],r[2],r[3]],this.c,this.add)
 }
 // 0051c890: nine parts of a picture, or of a piece of it, laid out as a box, the middle ones repeated
 part(im,s,x,y,w,h){
  if(s[2]<3||s[3]<3)return   // the picture has not loaded yet
  const l=s[0],t=s[1],a=I(s[2]/3),b=I(s[3]/3),mw=s[2]-2*a,mh=s[3]-2*b,keep=this.clip,piece=(u,v,p,q)=>[l+u,t+v,p,q]
  this.pic(im,x,y,piece(0,0,a,b));this.pic(im,x+w-a,y,piece(a+mw,0,a,b));this.pic(im,x,y+h-b,piece(0,b+mh,a,b));this.pic(im,x+w-a,y+h-b,piece(a+mw,b+mh,a,b))
  const within=(l,t,r,d,go)=>{const q=this.cut(l,t,r,d);if(q){this.clip=q;go()}this.clip=keep},cols=I((w-2*a+mw-1)/mw),rows=I((h-2*b+mh-1)/mh)
  within(x+a,y,w-2*a,h,()=>{for(let i=0;i<cols;i++){this.pic(im,x+a+i*mw,y,piece(a,0,mw,b));this.pic(im,x+a+i*mw,y+h-b,piece(a,b+mh,mw,b))}})
  within(x,y+b,w,h-2*b,()=>{for(let i=0;i<rows;i++){this.pic(im,x,y+b+i*mh,piece(0,b,a,mh));this.pic(im,x+w-a,y+b+i*mh,piece(a+mw,b,a,mh))}})
  within(x+a,y+b,w-2*a,h-2*b,()=>{for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)this.pic(im,x+a+i*mw,y+b+j*mh,piece(a,b,mw,mh))})
 }
 box(im,x,y,w,h){this.part(im,this.full(im),x,y,w,h)}
 float(im,x,y,src=this.full(im)){this.device.bltf(im,F(x),F(y),src,this.c,this.add)}
 stretch(im,x,y,w,h,src=this.full(im)){this.device.stretch(im,[I(x),I(y),I(w),I(h)],src,this.c,this.add)}
 spin(im,x,y,angle,cx,cy,src=this.full(im)){this.device.rot(im,F(x),F(y),src,this.c,this.add,angle,F(cx),F(cy))}
 // 0051c200: picks the plainest call that can show the shape
 shape(im,t,x,y,src=this.full(im),smooth=false){
  x=F(x);y=F(y);const w=F(src[2]*.5),h=F(src[3]*.5)
  if(t.mixed||(this.solid&&smooth))return this.device.matrix(im,x,y,t.matrix(),src,this.c,this.add)
  if(t.turned){
   const cx=F(w-t.ax),cy=F(h-t.ay);x=F(t.bx+x-cx+.5);y=F(t.by+y-cy+.5)
   return smooth?this.spin(im,x,y,t.angle,cx,cy,src):this.spin(im,I(x),I(y),t.angle,I(cx),I(cy),src)
  }
  if(t.scaled){
   if(t.sx===-1&&t.sy===1)return this.pic(im,F(t.ax+x+t.bx-w+.5),F(t.ay+y+t.by-h+.5),src,true)
   const sw=F(t.sx*w),sh=F(t.sy*h);return this.stretch(im,F(t.bx+x-sw),F(t.by+y-sh),sw*2,sh*2,src)
  }
  x=F(t.ax+x+t.bx-w+.5);y=F(t.ay+y+t.by-h+.5)
  return smooth?this.float(im,x,y,src):this.pic(im,x,y,src)
 }
 tris(im,...t){for(const v of t)this.device.tris(im,v,this.c,this.add)}
 text(s,x,y){this.device.text(s,I(x),I(y),this.rgba.slice())}
}
const mix=(p,a,b)=>F((1-p)*b+a*p),ramp=(p,n,a,b)=>p<n?F((1-p/n)*a+b*(p/n)):b
const ease=(e,a,b)=>e.age<a?e.age/a:e.age>e.life-b?(e.life-e.age)/b:1
const speed=e=>F(sqrt(e.vx*e.vx+e.vy*e.vy)),aim=e=>F(F(atan2(e.vx,e.vy))+RAD)
const shine=(g,n,strength)=>{let t=n%30;if(t>15)t=30-t;g.fade(I(t*strength/15)/255)}
// ---- what each kind draws (0045b1b0) ----
const DRAW={
 1(g,e){ // ring
  g.tint(1).colour(0xff0000,150-I(e.age*150/100));const s=g.size('CIRCLE'),d=F(e.n+.5+e.n+.5)
  if(s.w!==d||s.h!==d)g.stretch('CIRCLE',F(e.x-e.n),F(e.y-e.n),2*e.n,2*e.n)
  else if(g.solid)g.float('CIRCLE',e.x-s.w*.5,e.y-s.h*.5);else g.pic('CIRCLE',e.x-s.w*.5,e.y-s.h*.5)
  g.tint(0)
 },
 2(g,e){ // sparkle
  const s=g.size('SPARKLE'),x=F(e.x-I(s.cw/2)),y=F(e.y-I(s.ch/2));g.glow(1).tint(1)
  const c=e.n===1?hue(I(e.age*5)%255):0xffffff
  g.colour(c,e.age+10>e.life||e.more?I(e.more*max(0,min(10,e.life-e.age))/10):255)
  let f=(I(e.age/2)+e.kind)%s.cols;if(e.vx>0)f=s.cols-f-1
  if(g.solid)g.float('SPARKLE',x,y,g.cel('SPARKLE',f));else g.pic('SPARKLE',x,y,g.cel('SPARKLE',f))
  g.tint(0).glow(0)
 },
 5(g,e){ // fireball flame
  if(!g.solid)return
  const s=g.size('FIREBALLFIRE'),f=I(e.age/2);g.colour(0x141414)
  if(f<s.rows)g.spin('FIREBALLFIRE',e.x-I(s.cw/2),e.y-I(s.ch/2),F((e.n+e.age)*RAD/180),s.cw*.5,s.ch*.5,g.cel('FIREBALLFIRE',f))
 },
 6(g,e){ // streak
  const left=e.life-e.age,n=e.kind&2?20:10,v=speed(e),t=new Shape();g.glow(1).tint(1).colour(e.kind&1?e.colour:0xff9944,left<n?I(left*255/n):255)
  if(g.solid)t.scale(.65,e.kind&2?v*F(.3)+F(.15):v*.5+F(.3))
  t.turn(aim(e))
  g.shape('STREAK',t,e.x,e.y);g.tint(0).glow(0)
 },
 7(g,e){ // ribbon
  const t=new Shape(),im=e.kind<1?'BLUERIBBON':'ACEDRIBBON',rest=e.more===254?F(.85):1,q=g.solid;let x=e.x,y=e.y,k=rest
  if(e.more>1&&e.more<254){
   if(q&&e.age<=e.more){const p=F((e.more-e.age)/e.more);x=mix(p,x,175);y=mix(p,y,280);k=mix(p,1,F(.85))}else{x=175;y=280;k=F(.85)}
  }else if(e.age<20){g.tint(1).colour(0xffffff,I(e.age*255/20));if(q)k=F(e.age*1.5/20+F(.1))}
  else if(e.age<30){if(q)k=F(1.6-(e.age-20)*(1.6-rest)/10)}
  else if(e.life<1||e.age<=e.life-20)k=rest
  else{
   if(e.age>=e.life)return
   if(e.more===255&&e.kind>0){e.x=175;e.y=280;k=F(.85)}
   else k=1
   const p=F((e.life-e.age)/20);x=mix(p,e.x,e.kind<1?685:-50);y=mix(p,e.y,-16);k=mix(p,k,F(.1))
  }
  t.scale(k)
  g.shape(im,t,x,y);g.tint(0)
 },
 8(g,e){ // the Total Miss coin
  const left=e.life-e.age;if(left<0)return
  const a=e.age<10?I(e.age*255/10):left<20?I(left*255/20):255,x=I(e.x),y=I(e.y),t=new Shape();let since=-1,tails
  g.tint(1).colour(0xffffff,a)
  if(e.n>=0){tails=I((e.n+90)/180)%2!==0;t.scale(abs(F(cos(F((e.n%180)*RAD/180)))),1)}else{since=e.age+e.n;tails=e.colour===0}
  const im=tails?'COINTAILS':'COINHEADS',s=g.size('COINHEADS')
  if(g.solid){const c=g.rgba;g.colour(0,I(a*60/255));g.shape(im,t,x-20,y+15);g.rgba=c}
  g.shape(im,t,x,y)
  if(since>=0&&I(since/15)%2===0&&since<90)g.pic('COINHILIGHT',x-I(s.w/2)+33,y-I(s.h/2)+113,g.cel('COINHILIGHT',tails?1:0))
  g.tint(0)
  {const k=e.age>e.life-150?I((left-140)*255/10):a;if(k>=0){g.colour(0xffff00,k);g.font='FONT_OVERLOAD24GRAD2';g.text('Total Miss!',F(e.x)-I(g.device.width('Total Miss!',g.font)/2),y-100)}}
 },
 9(g,e,w){const s=g.size('BUBBLES');g.glow(1);const j=e.age%3===0?w.rand15()%2:0;g.pic('BUBBLES',F(e.x-I(s.cw/2)+j),F(e.y-I(s.ch/2)),g.cel('BUBBLES',e.n));g.glow(0)},
 10(g,e,w){ // the shaking piece of background behind a Space Blast
  if(!g.solid||!w.shaking||!w.back)return
  const s=w.back,k=F(min(F(.85),F((e.life-e.age)/(e.life*.7)))),a=I(k*255),cx=F(F(e.x-2)/s[0]),cy=F(F(e.y-12.5)/s[1])
  g.colour(0x8040ff,a).tint(1).glow(1);g.stretch('SPACEBURST',F(e.x-120),F(e.y-120),240,240);g.glow(0).tint(0)
  g.colour(0xffffff,a).tint(1)
  const spot=(n,far)=>{const j=w.rand15()%4,off=far%2===1?-.5:0,a=RAD*(n+off)*F(.025)+(j/100+e.age*RAD/20);return [F(sin(a)*(far*F(.065))),F(cos(a)*(far*F(.065)))]}
  for(let i=0;i<80;i++){
   const p=[spot(i-2,1),spot(i+2,1),spot(i,2)],uv=p.map(q=>[F(q[0]/1.19+cx),F(q[1]+cy)]),q=p.map(v=>[F(v[0]*543),F(v[1]*543)])
   const two=[F((q[0][0]+q[1][0])/3),F((q[0][1]+q[1][1])/3)],all=[F((q[0][0]+q[1][0]+q[2][0])/3),F((q[0][1]+q[1][1]+q[2][1])/3)]
   const n=max(1,min(e.age,I((e.life-e.age)/3)+I(e.life/4))),f=F((w.rand15()%n+n*8)/(e.life*9)),h=f*.25
   const put=(v,k)=>[F(e.x+v[0]+all[0]*f+two[0]*h),F(e.y+v[1]+all[1]*f+two[1]*h),...uv[k],0]
   const A=put(q[0],0),B=put(q[1],1),C=[F(e.x+two[0]*h+all[0]*f*.5),F(e.y+two[1]*h+all[1]*f*.5),cx,cy,0]
   const D=[F(e.x+q[2][0]+all[0]*h),F(e.y+q[2][1]+all[1]*h),...uv[2],0]
   g.tris('BACKGROUND',[A,B,C],[A,B,D])
  }
  g.tint(0)
 },
 11(g,e){ // widening halo
  g.glow(1).tint(1);const k=F((e.age>e.life-30?F((e.life-e.age)/30):1)*.8),v=e.age>10?max(0,I((10-e.age)*255/40)+255):255
  g.colour(0xff00ff|v<<8);g.fade(k);g.shape('SPACEHALO',new Shape().scale(e.age/15+.5),e.x,e.y);g.glow(0).tint(0)
 },
 12(g,e){ // the blast itself
  g.tint(1);const k=e.age>e.life-10?F((e.life-e.age)/10):1,n=e.age;let v=n>0?255-min(n,10)*10:255,b=0
  if(n>10){b=min(255,2*(5*n-50));v=min(255,v+3*n-30)}
  g.colour(0xff0000|v<<8|b,I(F(k*.8)*255))
  const s=200/g.size('SPACEBURST').w,f=F(n<10?(s-1)*n/10+1:(n-10)*F(.01)+s),t=new Shape();if(f!==1)t.scale(f)
  g.shape('SPACEBURST',t,e.x,e.y);g.tint(0)
 },
 13(g,e){
  g.glow(1).tint(1).colour(0x4400ff);g.fade(e.age>e.life-30?(e.life-e.age)/30:1)
  const f=F(e.age<40?e.age*1.5/40+F(.2):1.7),t=new Shape();if(f!==1)t.scale(f)
  g.shape('SPACEBUBBLE',t,e.x,e.y);g.glow(0).tint(0)
 },
 14(g,e){ // star thrown out by the blast
  g.glow(1).tint(1);let k=1,r=255,v=128
  if(e.age>e.life-20){k=(e.life-e.age)/20;r=max(0,(e.life-20-e.age)*10+255)}
  if(e.age>e.life-30)v=max(0,(e.life-30-e.age)*10+128)
  g.colour(r<<16|v<<8|255);g.fade(k);g.shape('SPACESTAR',new Shape().scale(.4),e.x,e.y);g.glow(0).tint(0)
 },
 15(g,e){const left=e.life-e.age;g.tint(1).colour(0x403010,left<20?I(left*255/20):255).glow(1);g.fill(e.x-1,e.y-1,2,2);g.glow(0).tint(0)},
 16(g,e){ // a ray of a firework
  g.glow(1).tint(1).colour([0x111122,0x052210,0x332210][e.kind===0?0:e.kind===1?1:2]);g.fade(ease(e,20,80))
  const h=g.size('FEVERRAY').h,k=F(e.age*F(.004)+F(e.n/h))
  g.shape('FEVERRAY',new Shape().scale(1,k).shift(0,-F(h*.5*k)).turn(F(e.spin*e.age+e.turn)),e.x,e.y);g.tint(0).glow(0)
 },
 17(g,e){ // a star of a firework
  const im=['FEVERGLOWSTAR','FEVERSTAR_RED','FEVERSTAR_GREEN','FEVERSTAR_BLUE'][e.kind]||'FEVERGLOWSTAR',t=new Shape(),end=e.age>e.life-50
  if(e.spin)t.turn(F(e.age*e.spin+e.turn));t.scale(e.n/g.size(im).w)
  if(e.kind===0){g.tint(1).glow(1).colour(e.colour);if(end)g.fade((e.life-e.age)/50)}
  else if(end)g.tint(1).colour(0xffffff,I((e.life-e.age)*255/50))
  g.shape(im,t,e.x,e.y);g.tint(0).glow(0)
 },
 18(g,e){ // spark that flies to the ball
  const m=e.more,v=speed(e)
  if(m===0)g.colour(hue(e.age*2%255));else g.colour(e.colour,min(255,I(v*30+(m&4?32:16))))
  g.glow(1).tint(1);if(m===0)shine(g,e.kind+e.colour,75)
  if(m===0||!g.solid)g.fill(F(e.x-e.n),F(e.y-e.n),2*e.n,2*e.n)
  else{
   const t=new Shape(),q=min(4,v)
   if(!(m&4))t.scale(.35,v*F(.3)+F(.05));else if(m&8)t.scale(q*F(.3)+F(.35));else t.scale(q*F(.35),1.5)
   g.shape(m&4?m&8?'SPACESTAR':'CURVE':'STREAK',t.turn(aim(e)),e.x,e.y)
  }
  g.glow(0).tint(0)
 },
 19(g,e){ // trail
  g.glow(1).tint(1);const c=e.kind&1?hue(e.age*2%255):e.colour;g.colour(c,e.kind&4?96:255)
  if(e.age+10>e.life)g.fade(max(0,min(10,e.life-e.age))/10)
  if(e.kind&4)g.stretch('SPACESTAR',F(e.x-e.n),F(e.y-e.n),2*e.n,2*e.n)
  else if(g.solid){const k=F(F(1.1)-e.age*F(.004));if(k<=0)return;g.shape('FEVERTRAIL',new Shape().scale(k),e.x,e.y,undefined,true)}
  else g.shape('FEVERTRAIL',new Shape(),e.x,e.y)
  g.tint(0).glow(0)
 },
 20(g,e){const n=e.age<e.more?2:I((e.life-e.age)*F(.35));g.glow(1).tint(1).colour(e.colour);g.stretch('SPACESTAR',F(e.x-n),F(e.y-n),2*n,2*n);g.glow(0).tint(0)},
 21(g,e){ // the arched Fever score
  const s=im=>325-I(g.size(im).w/2)
  if(!g.solid){g.colour(0xffffff,e.age<20?I(e.age*255/20):e.age>e.life-20?I((e.life-e.age)*255/20):255).tint(1).glow(1);g.pic('FEVERSCORE',s('FEVERSCORE'),100);g.glow(0);g.pic('FEVERSCORETOP',s('FEVERSCORETOP'),100);g.tint(0);return}
  const a=F(e.age<20?(1-e.age/20)*-HALF:e.age>e.life-20?(1-(e.life-e.age)/20)*HALF:0)
  g.glow(1);g.spin('FEVERSCORE',s('FEVERSCORE'),105,a,225,420);g.glow(0);g.spin('FEVERSCORETOP',s('FEVERSCORETOP'),105,a,225,420)
 },
 22(g,e){const n=I((e.life-e.age)*F(.05));g.glow(1).tint(1).colour(e.colour);g.stretch('SPACESTAR',F(e.x-n),F(e.y-n),2*n,2*n);g.glow(0).tint(0)},
 23(g,e,w){ // Electrobolt
  g.glow(1);if(!e.a||!e.b&&!e.more)return
  e.x=F(e.a.x);e.y=F(e.a.y);const b=e.b||w.gun;if(!b)return
  const dx=F(e.x-F(b.x)),dy=F(e.y-F(b.y)),far=F(sqrt(dy*dy+dx*dx)),im=far>g.size('LIGHTNING_FRONT_SMALL').h?'LIGHTNING_FRONT':'LIGHTNING_FRONT_SMALL'
  const s=g.size(im),src=g.cel(im,I(e.age/4)%s.cols),n=Math.ceil(F(far/s.h)),ux=F(dx/n),uy=F(dy/n),d=F(far/n),a=F(F(atan2(ux,uy))+RAD)
  for(let i=0;i<n;i++){
   const x=(-.5-i)*ux+e.x,y=(-.5-i)*uy+e.y;g.tint(1)
   if(g.solid){g.colour(e.colour);g.shape('LIGHTNING_BACK',new Shape().scale(.5,d/g.size('LIGHTNING_BACK').h).turn(a),x,y);g.colour(0xffffff)}
   g.tint(0);g.shape(im,new Shape().scale(d*.5/s.h+.5,d/s.h).turn(a),x,y,src)
  }
  g.colour(0xffffff).tint(0)
 },
 24(g,e){const o=e.a;g.device.object(o,ramp(e.age,e.life-5,e.x,F(o.x)),ramp(e.age,e.life-5,e.y,F(o.y)))},
 25(g,e){ // ray from the pyramid
  if(!e.a)return
  const x=F(e.a.x),y=F(e.a.y),h=g.size('PYRAMIDRAY').h,far=F(ramp(e.age,5,F(.2),1)*F(sqrt((e.x-x)**2+(e.y-y)**2)))
  g.glow(1).tint(1);const c=e.age>3000?max(0,min(255,I((e.age-3000)*6+136))):136;g.colour(c<<16|255<<8|136,I(F(ease(e,20,80))*255))
  const t=new Shape();if(g.solid){const k=F(far/h);t.scale(ramp(e.age,20,.5,1),k).shift(0,-F(.5*h*k))}else t.shift(0,-.5*h)
  g.shape('PYRAMIDRAY',t.turn(F(F(atan2(F(e.y-y),F(x-e.x)))-HALF)),e.x,e.y);g.tint(0).glow(0)
 },
 26(g,e){ // the Fever rainbow
  if(!g.solid)return
  let k=1,wide=100;if(e.age>e.life-40){k=F((e.life-e.age)*255/40/255);wide=F(k*100)}
  const outer=[],inner=[]
  ;[outer,inner].forEach((list,i)=>{let rx=F(wide*.5+370),ry=F(wide*.5+350);if(i){rx=F(rx-wide);ry=F(ry-wide)}for(let a=0;a<RAD;a=F(a+F(.025)))list.push([F(cos(a)*rx+e.x),F(e.y-sin(a)*ry)]);list.at(-1)[1]=list[0][1]})
  const n=outer.length;let to=I(e.age*1.5),from=0;to=to<0?0:min(to,n-1)
  if(e.life>0&&e.life-40<e.age){from=max(0,I((e.age-e.life+40)*(n-1)/40));to=n-1}
  g.tint(1).glow(0).colour(0xffffff,I(k*255));const u=F((I(e.age/2)%50+.5)/50);let left=to-from;const all=left
  for(let i=from;i<to;i++,left--){
   let a=outer[i],b=outer[i+1];const c=inner[i],d=inner[i+1]
   if(k<1){
    const p=F(1-(left-1)/all*(1-k)),q=F(1-left/all*(1-k))
    a=[F((a[0]-c[0])*q+c[0]),F(c[1]+q*(a[1]-c[1]))];b=[F((b[0]-d[0])*p+d[0]),F(d[1]+p*(b[1]-d[1]))];g.colour(0xffffff,I(p*p*p*(p*F(k*255))))
   }
   g.tris('FEVERRAINBOW',[[...a,u,0,0],[...c,u,1,0],[...b,u,0,0]],[[...c,u,1,0],[...b,u,0,0],[...d,u,1,0]])
  }
  if(to<122){
   g.glow(1);const a=outer[to],c=inner[to],s=g.size('STAR_STREAK'),turn=F(1.495997)-F(atan2(F(c[1]-a[1]),F(c[0]-a[0])));g.colour(0xffffff,150)
   const at=p=>[F(p*a[0]+(1-p)*c[0]),F(p*a[1]+(1-p)*c[1])]
   for(const p of [.5,.8,.2]){const q=at(p);g.spin('STAR_STREAK',I(q[0]-I(s.w/2)),I(q[1]-I(s.h/2)),turn,I(s.w/2),I(s.h/2))}
   g.glow(0).tint(0)
   ;[['FEVERSTAR_RED',.8],['FEVERSTAR_GREEN',.5],['FEVERSTAR_BLUE',.2]].forEach(([im,p])=>{const q=at(p);g.stretch(im,q[0]-30,q[1]-30,60,60)})
  }else g.glow(0).tint(0)
 },
 28(g,e){ // glow on the bucket
  if(!e.a)return
  const x=F(e.a.x),y=F(F(e.a.y)-57),a=e.age<20?I(e.age*255/20):e.age>e.life-30?I((e.life-e.age)*255/30):255
  g.tint(1).colour(0xffff88,I(a*.9));g.shape('CATCHERGLOW',new Shape(),x,y);g.glow(1)
  if(e.kind){
   const t=new Shape(),r=e.age*TURN/e.life;if(g.solid)t.turn(F(r+RAD));g.shape('PYRAMIDBALL',t,x,y+45)
   t.clear().scale(.66);if(g.solid)t.turn(F(RAD-r));g.shape('PYRAMIDBALL',t,x,y+45)
  }
  g.tint(0).glow(0)
 },
 29(g,e){ // spark round the bucket
  if(!e.a)return
  const full=355-100*e.kind,a=e.age<20?I(e.age*full/20):e.age>e.life-30?I((e.life-e.age)*full/30):full,m=e.more
  const r=e.age/e.life*F(.44)*(9-(m%13+5)/18)+m%17/17*TURN,far=(m+7)%11/.7
  g.tint(1).glow(1).colour(0xffff88,I(a*.9));g.stretch('SPACESTAR',F(sin(r)*far+(e.a.x+e.x)-e.kind),F(cos(r)*far+(e.a.y-e.y)-e.kind),2*e.kind,2*e.kind);g.tint(0).glow(0)
 },
 31(g,e,w){ // a letter of EXTREME FEVER
  const t=new Shape();if(e.more===1&&e.age<15){const k=F((15-e.age)*3/15+1);if(k!==1)t.scale(k)}
  const [x,y]=place(e)
  if(e.more===2||e.more===3){
   const at=I(e.turn),left=e.more===2
   if(e.age<at+20){
    const s=g.size('FLAMETRAIL');let w1=s.w,off=0,fx=F(x+(left?-s.w:0))
    if(e.age>=at){w1-=I((e.age-at)*s.w/20);off=s.w-w1;if(left)fx=F(fx+off)}
    const src=[off,0,w1,s.h];g.tint(1).colour(0xffffa0);g.pic('FLAMETRAIL',fx,F(y-15),src,left)
    const j=w.rand15()%20-10;g.glow(1).colour(0xa06030);g.pic('FLAMETRAIL',F(fx+j),F(y-15),src,left);g.glow(0).tint(0)
   }
  }
  const a=e.colour||255;g.tint(1)
  g.glow(1).colour(0xffffff,a);g.shape('XFEVERGLOW',t,x,y,g.cel('XFEVERGLOW',GLOW[e.kind]))
  g.glow(0).colour(0xffffff,a);g.shape('XFEVER',t,x,y,g.cel('XFEVER',e.kind));g.tint(0).glow(0)
 },
 32(g,e){const im=e.kind?'MAGICHAT':'HAT',s=g.size(im);g.spin(im,e.x-I(s.w/2),e.y-I(s.h/2)-20,max(-1,min(1,F(e.vx/3)))*EIGHTH,s.w*.5,s.h*.5)},
 33(g,e,w){ // Jimmy Lightning
  const s=g.size('JIMMY'),k=F(ease(e,20,20)),r=e.kind!==0,x=F(I(.5*s.h*(r?-1:1))*k+e.x),y=F(e.y-k*s.h)
  g.clip=e.layer<1?[0,w.high-33,w.wide,33]:[x<=300?3:-3,0,w.wide,w.high-33];g.pic('JIMMY',x,y,undefined,r);g.clip=null
  if(e.age<=20)return
  const a=e.age<21?(e.age-20)*255:e.age>e.life-21?(e.life-20-e.age)*255:255;if(a<0)return
  const p=g.size('JIMMYSPEECH'),bx=F(x+(r?-150:110)),by=F(y-50),word=JIMMY[e.colour%12]
  g.tint(1).colour(0xffffff,a);g.pic('JIMMYSPEECH',bx,by,undefined,r);g.tint(0).colour(0xffffff,a);g.font=14
  const f=g.device.metrics(g.font);g.text(word,F(I((p.w-g.device.width(word,g.font))/2)+bx),F(f.ascent+(I((p.h-f.height)/2)+by)))
 },
 34(g,e,w){ // a ball that comes back out of the tube
  const b=e.a;if(!b||!e.b)return
  const f=F(1-e.age/e.life),t=new Shape(),k=F(f*F(.9)+F(.1));if(k!==1)t.scale(k)
  if(b.hat){const im=b.hat.magic?'MAGICHAT':'HAT',x=F(e.x+F(F(b.hat.x-b.x)*f)),y=F(e.y+F(f*(F(b.hat.y-b.y)-20))),h=Object.assign(new Shape(),t);if(g.solid)h.turn(max(-1,min(1,F(e.vx/3)))*EIGHTH);g.shape(im,h,x,y)}
  if(!b.fire)return g.shape('BALL',t,e.x,e.y,undefined,true)
  if(g.solid)t.turn(F(w.time*F(.05)));g.shape('FIREBALL',t,e.x,e.y,undefined,true)
 },
 35(g,e){ // the badge for a finished stage
  const t=new Shape()
  if(e.age<20){if(e.age<5)g.tint(1).colour(0xffffff,I(e.age*255/5));if(g.solid)t.scale(F(e.age*1.5/20+F(.1)))}
  else if(e.age<30&&g.solid)t.scale(F(1.6-(e.age-20)*.6/10))
  g.shape('MASTERBADGE',t,e.x,e.y);g.tint(0)
 },
 36(g,e){ // puff
  const im=e.kind<2&&e.kind>=0?'SPOOKYPOOF1':'SPOOKYPOOF2',src=g.cel(im,e.kind===0||e.kind===2?0:1),left=e.life-e.age;g.tint(1)
  const a=left<40?I(left*255/40):255;if(a<1)return
  g.colour(0x44ff44,a);g.shape(im,new Shape().scale(e.age/10+F(.2)),e.x,e.y,src);g.tint(0)
 },
 37(g,e){ // little ghost on a spiral
  if(e.age<e.colour)return
  const d=F(e.kind===0?.03:-.03),at=(n,a)=>[F(cos(a)*F(n*3)+e.x),F(sin(a)*F(n*3)+e.y)],r=F(e.age*d+e.turn),p=at(e.age,r),q=at(e.age-1,F(r-d)),t=new Shape().turn(F(F(atan2(q[1]-p[1],p[0]-q[0]))-HALF))
  g.tint(1);const a=e.age<e.colour+10?I((e.age-e.colour)*255/10):e.age>e.life-70?I((e.life-e.age)*255/70):255
  if(a<1)return
  g.colour(0xaaffaa,a);g.shape('SPOOKYGHOST',t,...p);g.tint(0)
 },
 38(g,e,w){if(!w.balls.length)return;g.colour(0xffffff);for(const b of w.balls)if(b.used||b.spooky)g.shape('SPOOKYEYES',new Shape().scale(1.2),F(b.dx??b.x)+2,F(b.dy??b.y)+2)},
 39(g,e){ // spooky trail
  g.tint(1);const a=e.age<10?e.age:e.age>e.life-40?I((e.life-e.age)*10/40):10;if(a<1)return
  const im=e.kind?'SPACESTAR':'SPOOKYTRAIL',s=g.size(im);if(e.kind)g.glow(1).colour(0x808020,4*a);else g.colour(0x60ff20,a)
  g.pic(im,F(e.x-I(s.w/2)),F(e.y-I(s.h/2)));g.glow(0).tint(0)
 },
 40(g,e){if(!g.solid)return;g.colour(e.colour).glow(1).tint(1);shine(g,e.n+e.age,25);g.fill(F(e.x-1),F(e.y-1),2,2);g.glow(0).tint(0)},
 41(g,e){const q=GRID.EMBER;if(e.age>=q[1]*q[2])return;g.tint(1).glow(1).colour(0x806060,128);g.shape('EMBER',new Shape(),e.x,e.y,g.cel('EMBER',I(e.age/q[2])%q[1]),g.solid);g.glow(0).tint(0)},
 42(g,e){ // smoke and dust
  const f=I(e.age/3);if(f>=GRID.SMOKE[1])return
  const t=new Shape();if(e.kind)t.scale(.45);g.tint(1);if(e.kind)g.colour(e.colour,I((e.life-e.age)*64/e.life));else g.colour(0x303030,48)
  g.shape('SMOKE',t,e.x,e.y,g.cel('SMOKE',f),g.solid);g.glow(0).tint(0)
 },
 43(g,e){ // fleck of dirt
  let f=I((e.more+e.age)/12)%4;if(e.kind)f=3-f;const left=e.life-e.age
  g.tint(1).colour(e.colour,left<10?I(left*64/10):64);g.shape('FLECK',new Shape().scale(.33),e.x,e.y,g.cel('FLECK',f),g.solid);g.tint(0)
 },
 46(g,e){const f=I(e.age*F(.15));if(f>=GRID.EMBER[1])return;const t=new Shape();if(e.turn)t.turn(e.turn);g.tint(1).glow(1).colour(0xa08080);g.shape('EMBER',t,e.x,e.y,g.cel('EMBER',f),g.solid);g.glow(0).tint(0)},
 47(g,e){ // the lit picture over a bumper that was hit
  if(!e.a)return
  let a=200;if(e.age>e.life-10)a=I((e.life-e.age)*200/10);if(a<1)return
  if(a<255)g.tint(1).colour(0xffffff,a);const im=e.b&&e.b.image;if(im)g.shape(im,new Shape(),F(e.a.x),F(e.a.y));g.tint(0)
 },
 48(g,e){ // petal of light
  g.tint(1).glow(1);const m=min(e.age,e.life-e.age),q=F(m/20),n=min(15,m);g.colour(0x64ff9b,e.age>20?I(q*160*q):4*m+80)
  for(let i=0;i<n;i++){
   const s=I((15-i)/6+1),dx=F(((m+1)*(e.x-e.kind)/14+2*(e.x-e.kind))/3),dy=F((e.y-e.more)*(m+1)/14);let f=F(F(i/14)*F(i/14))
   if(e.age>I(e.life/4))f=F((e.life*.5-e.age)*F(.05)*f)
   g.stretch('SPACESTAR',F(F(.075)*i*e.vx+(-s+I(e.kind+dx))-f*dx*F(.3)),F(F(.075)*i*e.vy+(-s+I(e.more+dy))-f*dy*F(.3)),2*s,2*s)
  }
  g.glow(0).tint(0)
 },
 51(g,e){const s=g.size('SMOKE'),left=e.life-e.age;g.tint(1).glow(1).colour(0xffaa44,left<50?min(255,I(left*5/50)):5);g.pic('SMOKE',F(e.x-I(s.w/40)),F(e.y-I(s.h/2)),g.cel('SMOKE',6));g.tint(0).glow(0)},
 52(g,e){g.glow(1).tint(1).colour(0xff4411,min(20,e.age*5));if(e.age>=20)return;g.shape('SMOKE',new Shape().scale(.5),e.x,e.y,g.cel('SMOKE',e.age),g.solid);g.tint(0).glow(0)}
}
// 0045c1e0: where a letter of the banner is
function place(e){
 let x=e.x,y=e.y
 if(e.n){if(e.turn>e.age)x=F((e.turn-e.age)*e.n/e.turn+x);else if(e.life-10<e.age)x=F(I((e.age-e.life+10)*e.n/10)+x)}
 if(e.more===1&&e.life-10<e.age)y=F(y-I((e.age+10-e.life)*200/10))
 return [x,y]
}
// ---- one tick of each kind (0045cbf0) ----
const slow=(k,both=true)=>e=>{if(both)e.vx=F(e.vx*k);e.vy=F(e.vy*k)}
const STEP={
 4(e,s,w){ // rainbow star that hunts a ball
  const p=s.add(19,e.x,e.y,e.y>=150?0:2);p.kind|=7;p.life=25
  p.vx=F(e.vx*.25+(1-w.rand()%200/100)*F(.1));p.vy=F(.25*e.vy+(1-w.rand()%200/100)*F(.1));p.n=max(1,I(60/(e.age+10)))+4;p.colour=hue(e.age%255);p.age=-1
  if(!w.balls.length||e.age<20)return
  const b=w.balls[e.kind%w.balls.length],dx=F(F(b.x)-e.x),dy=F(F(b.y)-e.y),d=F(Math.pow(F(dx*dx+dy*dy),F(.6)));if(d<=0)return
  e.vx=F(dx*F(1.7)/d+e.vx*.95);e.vy=F(F(1.7)*dy/d+.95*e.vy);const q=F(e.vy*e.vy+e.vx*e.vx);if(q<6&&q>0){e.vx=F(e.vx*6/q);e.vy=F(6*e.vy/q)}
 },
 7(e,s,w){if(e.age>0&&e.age===e.life)w.told(e.kind===1?'ribbon':'badge');if((e.age>80||e.life>0)&&e.kind>1){e.kind--;const t=w.done();e.more=20;e.age=0;if(t)t.more=254}},
 8(e){ // the spinning coin
  const old=e.n;if(old<0)return
  e.n=(old+9)%360;if(e.n>87&&e.n<93)e.n=93;else if(e.n>267&&e.n<273)e.n=273
  if(e.life-e.age<150&&(e.colour===1?e.n<old:old<181&&e.n>179))e.n=-e.age
 },
 9(e){if(e.y<-20)e.life=e.age},
 14(e,s,w){const r=w.rand();e.vx=F((e.vx-(50-r%100)/100)*F(.95));e.vy=F(F(.95)*e.vy)},
 15:slow(.97),
 17(e){if(e.x<0||e.x>650)e.vx=F(-e.vx);if(e.y>630)e.life=e.age},
 18(e,s,w){ // drawn to a ball
  e.kind++;if(!e.more||w.quiet)return
  if(w.balls.length){
   const b=w.balls[w.rand()%w.balls.length],dy=F(e.y-F(b.y)),dx=F(e.x-F(b.x));if(dx===0&&dy===0)return
   const d=max(4,F(dx*dx+dy*dy))
   if(d<1000){const x=F(dx*2/d+e.vx),y=F(2*dy/d+e.vy),a=F(e.more&1?-.04:.04),c=cos(a),n=sin(a);e.vx=F(n*y+c*x);e.vy=F(c*y-n*x);return}
  }
  e.vx=F(e.vx*.95);e.vy=F(.95*e.vy)
 },
 20(e,s,w){ // a star that bursts
  e.colour=hue(e.kind%255);if(e.age!==e.more||w.crowded)return
  for(let i=0;i<5;i++){
   const l=e.y>=150?0:2,y=w.rand()%2,p=s.add(19,w.rand()%2+e.x,y+e.y,l);p.kind|=6;p.life=25
   p.vx=F((1-w.rand()%200/100)*F(3.6)+e.vx);p.vy=F(F(3.6)*(1-w.rand()%200/100)+e.vy);p.n=4;p.g=e.g;p.colour=e.colour;p.age=-1
  }
 },
 22:slow(F(.98)),
 24(e){if(e.kind&&e.age===e.life&&e.a)e.a.mark=1},
 29:slow(F(.99),false),
 31(e,s,w){ // a letter
  if(w.frame%10===0)e.y=F(e.y-1)
  if(e.age<0)return
  if(e.more===1){if(e.age===15){w.shake(10);w.sound('FEVERHIT')}else if(e.age===0)w.sound('WHISTLE')}else if(e.more>1&&e.age===20)w.sound('WOOSH')
  const [x,y]=place(e);let near=false
  if(e.age>=50){
   const z=w.zoom&&w.zoom.size>0?w.zoom:null,l=I(F(x-40+w.left)),t=I(F(y-40+w.top))
   near=w.balls.some(b=>{let bx=F(F(b.x)+w.left),by=F(F(b.y)+w.top);if(z){bx=F((bx-z.x)*(z.size+1)+z.x);by=F((by-z.y)*(z.size+1)+z.y)}bx=I(bx);by=I(by);return bx>=l&&bx<l+80&&by>=t&&by<t+80})
  }
  const left=e.life-e.age
  if(left<21)burn(e,42,x,y,100,1,s,w);else if(e.age<20&&e.more===0)burn(e,44,x,y,100,8,s,w)
  if(!near&&left>39&&e.age>14&&!w.plain)burn(e,41,x,y,50,1,s,w)
  if(left===20&&e.more>1)w.sound('WOOSH')
  if(near)e.colour=max(100,min(255,(e.colour||255)-5));else if(e.colour>0&&e.colour<255&&(e.colour+=5)>255)e.colour=0
 },
 32(e){if(e.y>630)e.life=e.age},
 33(e,s,w){ // Jimmy ducks when a ball comes near
  if(e.age===1)w.sound('POWERUP_MULTIBALL');if(e.age>=e.life-20)return
  const [jw,jh]=w.jimmy,wide=jw+100,high=jh+50,l=e.kind?w.wide-wide:0,t=w.high-high
  if(w.balls.some(b=>{const x=I(F(b.x)),y=I(F(b.y));return x>=l&&x<l+wide&&y>=t&&y<t+high}))e.age=max(e.life-e.age,e.life-20)
 },
 38(e,s,w){ // trail of each spooky ball
  let any=false
  for(const b of w.balls){
   if(!b.spooky&&!b.used)continue
   any=true
   for(let i=0;i<4;i++){const y=w.rand()%12,x=w.rand()%12,p=s.add(39,F(b.x)-6+x,F(b.y)-6+y,0,1);p.vx=F((w.rand()%5-2)/10);p.vy=F((w.rand()%5-2)/10);p.life=50;p.kind=w.rand()%2}
  }
  if(!any&&e.life===10000)e.life=e.age+1
 },
 45(e,s){ // weaving line of sparkles
  const a=F(cos(e.age*F(.3))*F(.5235988)+e.turn);e.x=F(sin(a)*e.spin+e.x);e.y=F(cos(a)*e.spin+e.y)
  const p=s.add(2,e.x,e.y,e.layer,1);p.life=min(15,e.life-e.age);p.kind=5;p.slow=1;p.more=255-I(e.age*255/e.life)
 },
 48(e){ // round a centre
  const ox=F(e.x-e.vx),oy=F(e.y-e.vy),a=F(e.age>18?F(.295)/(e.age-18):.295),dx=ox-e.kind,dy=oy-e.more,c=cos(a),s=sin(a)
  e.x=F(e.kind+dx*c+dy*s);e.y=F(e.more-s*dx+c*dy);e.vx=F(ox-e.x);e.vy=F(oy-e.y)
 },
 49(e,s,w){ // the volcano
  if(e.life-e.age<=100)return
  let p=s.add(50,w.rand()%70+295,540,1);p.vx=0;p.life=80;p.vy=-3
  for(let i=0;i<2;i++){const x=w.rand()%370+145,y=w.rand()%10+550;p=s.add(51,x,y,1);p.vx=0;p.vy=F(-.2);p.life=e.life-e.age}
 },
 51(e,s,w){ // smoke that rises and spreads
  const one=()=>w.rand()%2+1
  if(e.age<=120){
   if(e.x<280){e.vx=F(one()*F(.035)+e.vx);e.vy=F(e.vy-F(.0003))}else if(e.x>380){e.vx=F(e.vx-one()*F(.035));e.vy=F(e.vy-F(.0003))}
   else{e.vx=F((1-w.rand()%10*F(.01))*e.vx);if(e.vy>-3)e.vy=F(e.vy-F(.02))}
   return
  }
  if(e.y<110)e.vy=F(e.vy*F(.97)+F(.15));else if(e.y>300)e.vy=F(e.vy*F(.98)-F(.12))
  if(e.y<130)e.vx=e.x<330?F(e.vx-one()*F(.065)):F(one()*F(.062)+e.vx)
  if(e.x<215)e.vx=F(one()*F(.1)+e.vx);else if(e.x>435)e.vx=F(e.vx-one()*F(.1));else if(e.y>130)e.vx=F(e.vx*F(.99))
 }
}
// 0045bfc0: sparks leave the letter at its solid dots
function burn(e,type,x,y,chance,tries,s,w){
 for(let i=0;i<tries;i++){
  if(w.rand()%100>=chance)continue
  const W=w.letter.w,H=w.letter.h,cx=w.rand()%W;let cy=w.rand()%H;if(type===44)cy=H-1
  let at=cy*W+cx;while(at<W*H&&!w.letter.solid(e.kind,at%W,I(at/W)))at++
  if(at===W*H)continue
  const px=type===44?cx:at%W,py=type===44?cy:I(at/W),p=s.add(type,I(F(x-I(W/2)+px)),I(F(y-I(H/2)+py)),e.layer,type!==41),q=w.rand()%1000
  if(type===42){p.life=60;p.vy=F(-(q/1000))}
  else if(type===44){p.life=25;p.vy=F(q/1000*F(-.3))}
  else{p.life=60;p.vy=F(-(q/1000));const top=F(e.y-I(H/2)-30);if(top>F(p.vy*60+p.y))p.vy=F((top-p.y)/60)}
  p.slow=1
 }
}
const move=(e,k=1)=>{e.x=F(e.x+k*e.vx);e.y=F(k*e.vy+e.y);if(e.g>0){e.vy=F(k*e.g+e.vy);if(e.vy>10)e.vy=10}}
// ---- the five layers of effects (EffectMgr) ----
class Effects{
 constructor(world){this.w=world;this.layers=[[],[],[],[],[]]}
 clear(){for(const l of this.layers)l.length=0}
 add(type,x,y,layer=0,front=0){
  const e={layer,type,age:0,life:100,x:F(x),y:F(y),vx:0,vy:0,g:0,turn:0,spin:0,n:0,colour:0,kind:0,more:0,slow:0,a:null,b:null},l=this.layers[max(0,min(4,layer+1))]
  if(front)l.unshift(e);else l.push(e)
  return e
 }
 // `skip` leaves out the effects that run at normal speed while the rest is slowed (0045cbf0)
 step(e,skip=false){
  if(skip&&e.slow)return true
  e.age++;if(e.age<0){if(e.type===31)STEP[31](e,this,this.w);return true}
  if(e.life<e.age&&e.life!==0)return false
  if(e.type===18){if(skip)return true;STEP[18](e,this,this.w);move(e);return true}
  if(e.type===34){spring(e);return true}
  STEP[e.type]?.(e,this,this.w);if(!skip)move(e)
  return true
 }
 glide(e,k){if(e.slow)return this.step(e);if(e.age>=0){if(e.type===18)STEP[18](e,this,this.w);move(e,k)}return true}
 tick(skip){for(const l of this.layers)for(let i=0;i<l.length;i++){const e=l[i];if(!this.step(e,skip))l.splice(l.indexOf(e),1),i--;else i=l.indexOf(e)}}
 slowly(k){for(const l of this.layers)for(let i=0;i<l.length;i++){const e=l[i];if(!this.glide(e,k))l.splice(l.indexOf(e),1),i--;else i=l.indexOf(e)}}
 draw(g,layer){for(const e of this.layers[layer+1])if(e.age>=0)this.show(g,e)}
 show(g,e){(DRAW[e.type])?.(g,e,this.w)}
 find(type){for(const l of this.layers)for(const e of l)if(e.type===type)return e;return null}
 remove(type){let n=0;for(const l of this.layers)for(let i=l.length-1;i>=0;i--)if(l[i].type===type){l.splice(i,1);n++}return n}
 finish(){for(const l of this.layers)for(const e of l)if(e.type===26)e.life=e.age+100;else if(e.type===40)e.life=e.age+80;else if(e.type===21)e.life=e.age+60}
 // ---- what starts them ----
 angle(){return F(this.w.rand()%360*RAD/180)}
 ribbon(x,y,kind,wait=0){const e=this.add(7,x,y);e.age=-wait;e.life=0;e.kind=kind;return e}
 badge(x,y){const e=this.add(35,x,y);e.life=0;e.age=-130;return e}
 // what a finished level brings: 0 the badge of a trophy, 1 an Ace Score, 2 every peg, 3 both (0046bfa0)
 finale(kind){return kind?this.ribbon(325,320,[0,1,0,2][kind],130):this.badge(325,275)}
 // a click sends them on their way within 20 ticks (00472240). They are copied, so they lie over the others from now on
 hurry(){
  const all=this.layers.flat().filter(e=>e.type===7),b=this.find(35)
  if(all.length<3)for(const e of all){const q={...e,layer:2},l=this.layers.find(l=>l.includes(e));l.splice(l.indexOf(e),1);this.layers[3].push(q);q.life=q.age+20;if(all.length>1&&q.kind===1)q.more=-1}
  if(b)b.life=b.age+20
 }
 coin(x,y,win){const e=this.add(8,x,y);e.life=250;e.n=this.w.rand()%360;e.colour=win?1:0;return e}
 centre(){const e=this.add(21,400,300);e.life=100000;e.kind=3;return e}
 rainbow(){const e=this.add(26,325,500);e.life=100000;return e}
 fountain(x,y){const r=()=>this.w.rand();for(let i=0;i<50;i++){const a=this.angle(),d=r()%20,v=F(r()%1000/1000*.5+.25),e=this.add(15,d*cos(a)+x,d*sin(a)+y,1);e.life=r()%30+50;e.vx=F(v*cos(a));e.vy=F(v*sin(a)-F(.15));e.g=F(F(.15)*GRAVITY)}}
 burst(x,y,big){ // 0045db10 and 0045dda0
  const r=()=>this.w.rand();this.w.shake(big?20:0)
  for(let i=0;i<(big?80:20);i++){const a=F(r()%1000*RAD/500),q=r()%1000,v=F(big?q*2.5/1000+1.5:q*1.25/1000+.75),d=r()%10,e=this.add(6,d*sin(a)+x,cos(a)*d+y);e.colour=hue(r()%255,64);e.kind=3;e.vx=F(sin(a)*v);e.life=45;e.vy=F(v*cos(a)-1);e.g=GRAVITY}
  for(let i=0;i<(big?150:20);i++){const a=this.angle(),d=r()%20,q=r()%1000/1000,v=F(big?q*4+F(.1):q+q+F(.1)),e=this.add(20,d*cos(a)+x,d*sin(a)+y);e.vx=F(v*cos(a));e.vy=F(v*sin(a)-1);e.kind=r()%255;const n=r()%45;e.g=GRAVITY;e.more=n+3;e.life=n+33}
 }
 dirt(x,y,way=0){ // 0045e030
  const r=()=>this.w.rand(),base=way+HALF;y+=4
  for(let i=0;i<40;i++){const v=F(r()%1000*1.5/1000+F(.3)),a=F((1-r()%1000/500)*((1-v*F(.2))*.5)+base),d=r()%10,j=r()%10,k=r()%10,e=this.add(6,d*sin(a)+x+k-5,cos(a)*d+y+j-5,2);e.colour=0x994411;e.kind=3;e.vx=F(sin(a)*v);e.vy=F(v*cos(a));e.life=r()%30+5;e.g=F(GRAVITY*F(.1))}
  const cloud=(type,wide,layer,speed,cut,more)=>{for(let i=0;i<35;i++){const a=F((1-r()%1000/500)*wide+base),d=r()%20-10,v=F(speed(r()%1000/1000)),j=r()%10,k=r()%10,e=this.add(type,d*sin(a)+x+k-5,j+(d*cos(a)+y)-5,layer);more(e);e.vx=F(v*sin(a));e.vy=F(v*cos(a)-F(.2));e.life=I(r()%10+30-v*cut);e.g=F(GRAVITY*F(.1))}}
  cloud(42,.7,2,q=>q*1.5+F(.3),8,e=>{e.kind=1;e.colour=0xaaaaaa})
  cloud(43,.4,3,q=>q+q+F(.1),4,e=>{e.kind=r()%2;e.more=r()%16;e.colour=[0x404040,0x808080,0xf0f0f0][r()%3]})
 }
 gather(x,y){const r=()=>this.w.rand();for(let i=0;i<120;i++){const a=this.angle(),d=r()%20+150,v=F(r()%1000/1000+8.5),e=this.add(18,d*cos(a)+x,d*sin(a)+y,2);e.life=125;e.vx=F(-cos(a)*v);e.vy=F(v*-sin(a));e.more=r()%2+1;e.colour=0xffff88;e.age=-1;e.n=1}}
 blast(x,y,wait=0){ // 0045e6b0
  const r=()=>this.w.rand()
  for(const [type,layer,front,late,life] of [[10,-1,1,0,40],[12,0,0,0,30],[13,0,0,5,40],[11,0,0,5,40]]){const e=this.add(type,x,y,layer,front);e.age=-late-wait;e.life=life}
  for(let i=0;i<100;i++){const a=this.angle(),d=r()%60,v=F(r()%1000/1000*2.5+.75),e=this.add(14,d*cos(a)+x,d*sin(a)+y);e.age=-wait;e.life=60;e.vx=F(v*cos(a));e.vy=F(v*sin(a)-.25);e.g=F(GRAVITY*F(.15))}
 }
 ray(x,y){const e=this.add(16,x,y,1);e.life=200;e.n=this.w.rand()%100+362;e.turn=F((this.w.rand()%21-10)*RAD/180);e.spin=F(e.turn*F(.01));return e}
 firework(x,y,size,solid=true){ // 0045e900
  const r=()=>this.w.rand(),[rays,long,tall,cap,force,many]=[[10,150,160,50,F(.7),F(.5)],[15,180,240,60,F(.8),F(.8)],[25,250,300,70,1,F(1.1)]][size]
  for(let i=solid?rays:8;i>0;i--){const e=this.ray(x,y+20);e.life=long;e.age=-r()%5+0;e.n=r()%100+tall;e.kind=size;if(e.spin>.001||e.spin<-.001)e.spin=F(e.spin*.5)}
  const n=I(long*(solid?many:F(many*.75)))
  const throwOne=(type,wait,life)=>{
   const a=F(((r()%1000/500-1)*15+90)*RAD/180),v=F(r()%1000/500-1+force*7),e=this.add(type,cos(a)*60+x,y,1);e.age=wait
   e.turn=this.angle();e.spin=F(r()%1000/1000*F(.1)+F(.02));e.vx=F(v*cos(a));e.vy=F(-sin(a)*v)
   if(!solid&&r()%100<80)e.turn=e.spin=0;else if(e.vx>0)e.spin=F(-e.spin)
   e.life=life;e.n=r()%30+20;return e
  }
  for(let i=0;i<n;i++){
   const wait=-(r()%(long-30)+30);let life=I((wait+long)/F(1.2));if(life<=10)continue
   if(life>cap*1.5)life=I(cap*1.5)
   const e=throwOne(17,wait,life);e.g=F(GRAVITY*1.5);e.kind=3-size;e.colour=[0x66ff,0x4444ff,0x8888ff,0xff00,0xbbff00,0x44ff,0xff2200,0xcc5515,0x88aa30][size*3+r()%3]
   if(r()%4===0)e.colour=0xffffff;else e.kind=0
  }
  for(let i=0;i<n;i++){
   const wait=-(r()%(long-30)+30);let life=I((wait+long)/2);if(life<=10)continue
   if(life>cap)life=cap
   const e=throwOne(6,wait,life);e.g=GRAVITY;e.kind=3;e.colour=[0x66ff,0x4444ff,0x8888ff,0xff00,0xbbff00,0x44ff,0xff2200,0xbb4415,0x999930][size*3+r()%3]
  }
 }
 bubble(x,y){const e=this.add(9,x,y);e.vy=F(-[.67,.83,1,1.07,.76,.93][this.w.rand()%6]);e.n=this.w.rand()%4;if(e.n===3)e.n=this.w.rand()%4;e.life=0;return e}
 words(x,y,ultra,wait=0){ // 0045d6c0: (ULTRA) EXTREME FEVER
  if(this.w.plain)return
  let t=0,top=I(y+20)
  ;[['ultra',[0,0,-2,2,10],-3,20],['extreme',[-2,-4,2,-4,-7,-4,3],0,0],['fever',[4,-2,0,6,1],3,-22]].forEach(([word,shift,gap,start],k)=>{
   if(k===0&&!ultra)return
   let left=I(F(x-I(word.length*78/2)+39)+start)
   ;[...word].forEach((c,i)=>{
    const e=this.add(31,left,top,3);e.kind='ultraexmfv'.indexOf(c);e.life=300-t;e.slow=1;e.age=-(t+wait)
    if(k===0){t+=20;e.more=1}else{e.n=k===1?-500:500;e.turn=k===1?20:10;if(k===1&&i===0)e.more=2;if(k===2&&i===word.length-1)e.more=3}
    left+=78+gap;e.x=F(e.x+shift[i])
   });top+=88;t+=15
  })
 }
 bolt(from,to,wait=0,fire=false){ // 00456fd0: ten sparks and one flash, from one thing to another (or to the gun)
  const r=()=>this.w.rand(),g=to||this.w.gun
  for(let i=0;i<10;i++){const s=abs(this.w.share()),a=this.angle(),v=F(r()%1000/1000*1.5+F(.4)),e=this.add(22,20*cos(a)+(from.x*s+g.x*(1-s)),sin(a)*20+(from.y*s+g.y*(1-s)));e.age=fire?0:-wait;e.colour=fire?0xff6622:0x8888ff;e.life=130;e.vx=F(v*cos(a));e.vy=F(v*sin(a)-F(.1));e.g=F(.001)}
  const e=this.add(23,from.x,from.y);e.kind=1;e.colour=fire?0xff6622:0x6666ff;e.life=fire?30:45;e.more=to?0:1;e.a=from;e.b=to||null
  if(fire)for(let i=0;i<20;i++){const a=this.angle(),d=r()%10000*F(.001),p=this.add(41,cos(a)*d+g.x,sin(a)*d+g.y);p.life=35;p.vy=F(-(r()%1000/1000));p.age=-(r()%35)}
  return e
 }
 pyramid(x,y,target){if(!target)return null;const e=this.add(25,x,y,2);e.life=120;e.a=target;return e}
 bucket(b,wait=0,sparks=false){ // 0045f1c0
  if(!b)return
  const r=()=>this.w.rand(),e=this.add(28,b.x,b.y);e.age=-wait;e.life=90;e.a=b;if(sparks)e.kind=1
  for(let i=0;i<20;i++){const x=I((.5-r()%1000/1000)*60),p=this.add(29,x,20-r()%40);p.vx=F(x*F(.01));p.age=-wait;p.vy=F(F(.01)*(r()%50+50));p.life=r()%50+70;p.a=b;p.kind=r()%3+1;p.more=r()%100}
 }
 jimmy(right,word=-1){if(word<0)word=this.w.rand();for(const l of [-1,2]){const e=this.add(33,right?this.w.wide-40:40-this.w.jimmy[0],this.w.high-3,l);e.life=150;e.colour=word%255;e.age=-30;e.kind=right?1:0;e.slow=1}}
 // 00473cb0: what a ball leaves behind every 4 units in Fever and slow motion (kind 0) or as a Zen Ball (kind 1)
 trail(b,ticks,kind=0,fever=false,strong=true){
  const r=()=>this.w.rand(),bx=F(b.vx),by=F(b.vy),v=F(sqrt(F(bx*bx+by*by)));if(v<=0)return
  b.run=F((b.run||0)+v);if(b.run<=4)return
  const ux=F(bx/v),uy=F(by/v),back=F(F(atan2(by,bx))+RAD);let x=F(F(b.x)-F(ux*b.run)),y=F(F(b.y)-F(uy*b.run))
  do{
   b.run=F(b.run-4);const e=this.add(19,x,y,y<150?2:0);x=F(ux*4+x);y=F(uy*4+y);e.kind|=2;e.life=strong?150:75;e.age=-1
   if(kind<=0){e.kind|=1;e.colour=hue(ticks%255)}
   const p=r(),q=r(),wide=kind>0?0:I(p%1000/1000*5+1),n=I(q%1000/1000*10)+wide
   for(let i=0;i<n;i++){
    const d=this.add(18,e.x,e.y,e.layer);d.life=e.life+25
    if(kind>1){d.more=r()%2+5;if(r()%2)d.more|=8;if(kind===2)d.colour=hue(r()%40+130);else if(kind===3)d.colour=hue(r()%40)}
    else if(kind>0){d.more=r()%2+1;d.colour=0xffff88}else{d.kind|=1;d.colour=r()%0xffffff}
    d.x=F(r()%9-4+d.x);d.y=F(r()%9-4+d.y);d.spin=F((r()%1000/500-1)*0);const t=r();d.age=-1;d.n=1;d.turn=F(t%360*RAD/180)
    if(i>=wide){const k=r()%1000/1000,a=F((r()%2?F(-.3):F(.3))+back);d.vx=F(cos(a)*k);d.vy=F(sin(a)*k);d.life=r()%80+80;if(kind>1)d.life=I(d.life/3)}
   }
   if(fever)for(let i=0;i<8;i++){const j=r()%12,k=r()%12,d=this.add(52,3*bx+(k+e.x-6),j+e.y-6+by*3,1);d.life=20;d.vx=F((.5-r()%1000/1000)*3);d.vy=F((.5-r()%1000/1000)*3)}
  }while(b.run>4)
 }
 // the part of 004742c0 that draws: a flaming ball leaves flames, a ball that slides along bricks throws sparks off them
 flame(b){const e=this.add(5,b.x,b.y);e.life=60;e.n=this.w.rand()%360;return e}
 scrape(b,ticks,normal){
  if(!b.slide||!(b.slides>1)||ticks%max(1,3-I(b.slides/4)))return null
  const bx=F(b.vx),by=F(b.vy),q=bx*bx+by*by;if(q<=2.5)return null
  const r=()=>this.w.rand(),e=this.add(6,b.x,b.y),v=F(sqrt(F(q))),k=r()%1000/1000*.55,jx=1-r()%1000/500;e.life=25;e.g=F(GRAVITY*.25)
  e.vx=F(F(normal[0]*v)*k+(jx*F(.3)-bx));e.vy=F(k*F(v*normal[1])+((1-r()%1000/500)*F(.3)-by));e.vx=F(e.vx*.25);e.vy=F(.25*e.vy)
  const w=F(e.vx*e.vx+e.vy*e.vy);if(w>3){e.vx=F(e.vx*3/w);e.vy=F(3*e.vy/w)}
  e.x=F(e.vx*2-normal[0]*4.5+e.x);e.y=F(2*e.vy-4.5*normal[1]+e.y);return e
 }
 petals(x,y){for(let i=0;i<35;i++){const q=this.w.rand()%1000/1000,d=1-q*q,a=2*i*RAD/35,e=this.add(48,sin(a)*(d*90)+x,cos(a)*(d*30)+(y-10));e.life=40;e.kind=I(x);e.more=I(F(y-10));e.slow=1}}
 spooky(x,y,stay){ // 0045f600
  for(let i=0;i<4;i++){const e=this.add(36,x,y);if(i<2)e.vy=F(i?.3:-.3);else e.vx=F(i===2?.3:-.3);e.kind=i;e.life=40}
  const a=F(this.w.rand()%360*RAD/180);for(let i=0;i<3;i++){const e=this.add(37,x,y,2);e.life=100;e.age=-5;e.colour=5;e.turn=F(i*TURN/3+a)}
  if(stay)this.add(38,x,y,2).life=10000
 }
 wing(x,y){const e=this.add(37,x,y,2);e.turn=F(HALF);e.life=80;e.kind=x<325?1:0;return e}
 lit(b,picture){ // 0045f790: a bumper lights up; true when its sound should play
  let e=this.layers[1].find(q=>q.type===47&&q.a===b);const loud=!e||e.age>35;if(!e){e=this.add(47,b.x,b.y);e.life=40;e.a=b;e.b=picture;e.kind=b.part||0}
  e.age=0;return loud
 }
}
function spring(e){if(!e.a||!e.b)return;const k=F(.2),d=F(.7);e.vx=F((e.vx+(F(e.b.x)-e.x)*k)*d);e.vy=F((k*(F(e.b.y)-e.y)+e.vy)*d);e.x=F(e.x+e.vx);e.y=F(e.vy+e.y)}
const api={Effects,Pen,Shape,GRID,hue};scope.NightsEffects=api;if(typeof module!=='undefined')module.exports=api
})(typeof window==='undefined'?globalThis:window)
