// The ball and the round pegs: shadows, glow, flashing, the hat, a turning fireball, and the sparks of an Electrobolt.
// Read from Ball (00491ac0 to 00494200), PegInfo (0049e080 to 0049e980) and Sparks (00433bb0 to 00433d30), and compared
// with them by tools/nights/compare_pieces.mjs.
;(function(scope){
'use strict'
const F=Math.fround,I=Math.trunc,{Shape}=scope.NightsEffects,STEP=F(.04),PI=F(Math.PI)
const LIFE=40,PEG=10,BALL=6
// little flashes of lightning round a ball or peg: each has an angle, below 0 when it runs backwards, and its ticks left
class Sparks{
 constructor(size=1){this.size=size;this.list=[]}
 tick(rand,more){ // 00433bd0
  for(const s of this.list)s[1]--;this.list=this.list.filter(s=>s[1]>0)
  if(!more||rand()%10||this.list.length>2)return
  const a=F(F(rand()/32767)*PI*2);this.list.push([rand()%2?a:-a,LIFE])
 }
 draw(g,x,y){ // 00433d30
  const im='LIGHTNING_BALLSPARK',s=g.size(im),each=F(Math.ceil(F(LIFE/s.cols)))
  for(const [a,left] of this.list){
   let n=I(left/each);if(a<0)n=s.cols-n-1
   g.tint(1).colour(0xffffff,200).glow(1).shape(im,new Shape().scale(this.size).turn(Math.abs(a)),x,y,[s.cw*n,0,s.cw,s.ch]);g.glow(0).tint(0)
  }
 }
 copy(){return Object.assign(new Sparks(this.size),{list:this.list.map(s=>[...s])})}
}
// sparks appear while they are wanted; the last ones burn out, then the store goes (00493870, 0049e980)
const spark=(o,on,rand,size)=>{if(on){o.sparks??=new Sparks(size);o.sparks.tick(rand,true)}else if(o.sparks){if(o.sparks.list.length)o.sparks.tick(rand,false);else o.sparks=null}}

// ---- pegs. p: {colour, hit, touches, crumble, lit, flash, step, glow, want, sparks} ----
const freshPeg=p=>Object.assign(p,{lit:0,flash:0,step:0,glow:0,want:0,sparks:null})
const ring=(p,step)=>{p.flash=1;p.step=step}                  // 0049e080: a ring of light runs outwards
const blink=(p,times)=>{p.flash=times*50-1;p.step=10}         // 0049e090
// one tick (0049e980). True when a crumbling peg has had its time
function pegTick(p,rand){
 let gone=false
 if(p.lit){p.lit++;if(p.crumble&&p.touches>=3&&p.touches<100)gone=++p.touches===100}
 if(p.flash){if(p.step===10){if(--p.flash<1)p.flash=p.step=0}else if(++p.flash>100)p.flash=0}
 spark(p,p.want===2,rand,.5)
 if(p.glow<p.want)p.glow=F(Math.min(1,p.want,p.glow+STEP));else if(p.glow>p.want)p.glow=F(Math.max(0,p.want,p.glow-STEP))
 return gone
}
// how lit up a blinking peg is: 10 ticks dark, 20 up, 20 down (0061efb0)
const pulse=t=>{t=t%50-10;return t<0?0:F((t>20?40-t:t)/20)}
const row=p=>p.colour-1+(p.hit?4:0)
function pegShadow(g,x,y,moves){ // 00493f10
 const im='PEGSHADOW',s=g.size(im);x=F(F(x-3)-PEG);y=F(F(y+3)-PEG);g.tint(1).colour(0,144)
 const [d,src]=moves?[1,g.full(im)]:[0,[1,1,s.w-2,s.h-2]];if(g.solid)g.float(im,F(x-d),F(y-d),src);else g.pic(im,x-d,y-d,src);g.tint(0)
}
function pegGlow(g,p,x,y,moves){ // 0049e5d0
 if(!p.hit||p.colour===1)return
 const [rgb,a]={2:[0xff8800,127],3:[0xff55ff,159],4:[0xff00,159]}[p.colour]
 g.glow(1).tint(1).colour(rgb,a).shape('PEGGLOW',new Shape(),x,y,undefined,g.solid||!!moves);g.glow(0).tint(0)
}
// a round peg, and over it, as light, the lit one while it blinks or itself while it is aimed at (0049e1b0)
function peg(g,p,x,y,moves,again=false){
 const im='BALLPEG',c=g.cel(im,row(p)),px=F(x-PEG),py=F(y-PEG)
 if(moves)g.float(im,F(px-1),F(py-1),c);else g.pic(im,px,py,[c[0]+1,c[1]+1,c[2]-2,c[3]-2])
 if(again)return
 const v=light(p);if(v!==null){g.tint(1).colour(0xffffff,v).glow(1);peg(g,{...p,hit:p.hit||blinks(p)},x,y,moves,true);g.tint(0).glow(0)}
 p.sparks?.draw(g,I(x),I(y))
}
// strength of that light, or null for none
const blinks=p=>p.step===10&&p.flash>0&&!p.hit
const light=p=>blinks(p)?I(pulse(p.flash)*200):p.glow?I(p.glow*255):null

// ---- the ball. b: {x, y, vx, radius, fire, bolt, hat: [x, y], sparks}, place to draw at: dx, dy ----
function hat(g,b,x,y,small=false){ // 00494110
 const im=small?'HAT':'MAGICHAT',s=g.size(im),tilt=F(Math.max(-1,Math.min(1,F(b.vx/3)))*.785398163)
 g.spin(im,F(F(x+b.hat[0]-b.x)-I(s.w/2)),F(F(y+b.hat[1]-b.y)-I(s.h/2)-20),tilt,s.w/2,s.h/2)
}
function ball(g,b,x,y,time=0){ // 00494200
 const r=b.radius;let l=F(x-r),t=F(y-r)
 if(r===BALL){
  if(b.hat)hat(g,b,x,y,b.small)
  g.tint(1).colour(0,96).float('BALLSHADOW',F(l-2),F(t+2));g.tint(0).float('BALL',l,t)
  if(b.bouncy>0){g.tint(1).glow(1).colour(b.bouncy===1?0x4488ff:0xff8844,250).spin('SUPERSWIRL',F(l-8),F(t-9),F(time*.25),16,16);g.tint(0).glow(0)}
  if(b.bolt)for(let i=7,off=0;i<25;i+=3,off+=1371){ // six little arcs run round it
   const n=I(i*time/50)%24,im='LIGHTNING_SPARK';if(n>3)continue
   const a=F((off+time)*-.0012499999720603228),c=g.cel(im,n)
   g.tint(1).glow(1).colour(0xffffff,200).spin(im,F(l-I(c[2]/2)+7+Math.sin(a)*9),F(t-I(c[3]/2)+7+Math.cos(a)*9),a,c[2]/2,c[3]/2,c);g.glow(0).tint(0)
  }
 }else if(b.fire){if(b.hat)hat(g,b,x,y,b.small);const s=g.size('FIREBALL');g.spin('FIREBALL',l,t,F(time*F(.05)),s.w/2,s.h/2)}
 else for(const [im,px,py] of [['BIGBALLSHADOW',x-2,y+2],['BIGBALL',x,y]])g.stretch(im,F(px)-r,F(py)-r,2*r,2*r)
 if(b.sparks){b.sparks.draw(g,I(x+1),I(y+1));b.sparks.size=F(b.fire?.65:.4)}
}
const ballTick=(b,rand)=>spark(b,!!b.bolt,rand,1)               // 00493870
scope.NightsPieces={Sparks,freshPeg,ring,blink,pegTick,pegShadow,pegGlow,peg,light,blinks,ball,ballTick}
})(globalThis)
