// The Master in the round window over the cannon: which way the head turns, where the pupils look, the power banner with
// its number, and the cannon. Read from CharacterMgr (00450880 to 00453e50) and compared with it by tools/nights/compare_master.mjs.
;(function(scope){
'use strict'
const F=Math.fround,I=Math.trunc,every=(n,ticks)=>I(n/ticks)%2===0
const unit=(x,y)=>{const l=F(Math.sqrt(F(x*x+y*y)));return l?[F(x/l),F(y/l)]:[x,y]}   // 0044b0b0
const ZEN='ZenBall',FIRE='Fireball'
class Master{
 // faces: window.nightsFaces, made by nights_data.py. `from` is where a big face shrinks from
 constructor(faces){
  Object.assign(this,{faces,who:0,at:faces.map(()=>0),left:faces.map(()=>true),look:[0,0],straight:false,want:[0,0,0,0],eyes:[0,0,0,0],wait:0,numberBlink:0,bannerBlink:0,beat:0,zen:false,calm:0,
   turns:[-2,-2],active:false,shrink:0,whole:0,from:[0,0],shown:true})
 }
 get face(){return this.faces[this.who]}
 get way(){return this.face.ways[this.at[this.who]]}
 get place(){const f=this.face,o=this.way.off;return [F(F(f.pos[0])-I(f.w/2)+o[0]),F(F(f.pos[1])-I(f.h/2)+o[1])]}
 select(n){n=(n%this.faces.length+this.faces.length)%this.faces.length;this.beat=0;if(n!==this.who){this.who=n;this.frame(true)}}   // 00452210
 blink(n){this.bannerBlink=n*40-1}       // 00453bc0: a power was won
 // 00453040. s: {power, aiming, turns: turns left of each power, lit: a power went off this shot, zap: the ball carries one}
 count(player,s){
  const k=s.power,n=s.turns[k]||0,less=v=>!s.aiming&&v>0?v-1:v;let v=-1,on=false
  if(k==='Guide'||k==='ChainLightning'){v=less(n);on=v>0}
  else if(k==='Flippers'||k==='Pyramid'||k==='SpookyBall'){v=n;on=v>0}
  else if(k==='Multiball'||k==='SpaceBlast'||k==='FlowerPower')on=!!s.lit
  else if(k===ZEN||k===FIRE){v=less(n);on=!!s.zap}
  this.active=on;if(v!==this.turns[player]){if(this.turns[player]!==-2)this.numberBlink=239;this.turns[player]=v}
 }
 // 00452bc0. Looks at the mouse while the player aims, at the ball in play, and at the last peg that vanished
 watch({mouse,ball,peg,aiming,demo=false,force=false,done=false,seek=null,cpu=false}){
  if(done)return
  let to=mouse,free=false,sure=false
  if(ball)to=ball;else if(peg)to=peg
  else{free=true;if(aiming==='launching'&&!force)return;if(cpu){if(seek){to=seek;sure=true}else if(!force)return}}
  this.straight=false
  if(free){if(demo&&!sure)this.straight=true;else this.facing()}
  this.look=[F(75+F(to[0])),F(40+F(to[1]))]
 }
 // 00452a40: something right in front of the face, or above it and near, gets a straight look
 facing(){
  const [px,py]=this.place,[x,y]=this.look,e=this.way.eyes
  if(y<=py&&px-150<=x&&x<=px+150)return this.straight=true
  const l=I(e[0]-50+px),r=I(e[2]+50+px),t=I(e[1]-50+py),b=I(t+90+py);return this.straight=l<=x&&x<=r&&t<=y&&y<=b
 }
 // 00452720: from the middle of the eye towards the thing, until the pupil meets the lid
 target(x,y,keep){
  const [px,py]=this.place,e=this.way.eyes,m=[F((F(e[2])+F(e[0]))*.5),F((F(e[3])+F(e[1]))*.5)],at=[F(px+x),F(y+py)]
  const [dx,dy]=unit(F(F(this.look[0]-px)-m[0]),F(F(this.look[1]-py)-m[1]))
  if(Math.abs(dx)<=.1&&Math.abs(dy)<=.1)return keep
  const [rx,ry,w,h,dots]=this.way.room,sx=F(x-rx),sy=F(y-ry);let n=0
  if(!this.straight)for(;;n++){const u=I(F(F(n*dx)+sx)),v=I(F(F(n*dy)+sy));if(u<0||v<0||u>=w||v>=h||dots[v][u]!=='1')break}
  n=Math.max(0,n-1-I(this.face.eye[0]/2));return [F(F(n*dx)+at[0]),F(F(n*dy)+at[1])]
 }
 frame(whole,again=false){ // 00452d10
  const f=this.face,e=this.way.eyes,n=f.ways.length,[px]=this.place
  if(e[0]>0)[this.want[0],this.want[1]]=this.target(e[0],e[1],this.want.slice(0,2))
  if(e[2]>0)[this.want[2],this.want[3]]=this.target(e[2],e[3],this.want.slice(2))
  const at=this.at[this.who]
  if(whole){this.wait=n>2&&at&&at!==n-1?f.wait:20;this.eyes=this.want.slice()}
  else for(const i of [0,2]){ // 00452950: half the way each time, between .5 and 3
   const dx=F(this.want[i]-this.eyes[i]),dy=F(this.want[i+1]-this.eyes[i+1]),d=F(dx*dx+dy*dy)
   if(d<1){this.eyes[i]=this.want[i];this.eyes[i+1]=this.want[i+1];continue}
   const s=Math.min(3,Math.max(.5,F(F(Math.sqrt(d))*.5))),[ux,uy]=unit(dx,dy);this.eyes[i]=F(this.eyes[i]+F(ux*s));this.eyes[i+1]=F(this.eyes[i+1]+F(uy*s))
  }
  if(n<2||this.wait||again)return
  let mid=I(I(f.w/2)+px);if(!whole)mid+=this.left[this.who]?f.back:-f.back      // it does not turn back at once
  const to=mid>this.look[0]?Math.max(0,at-1):Math.min(n-1,at+1);if(to===at)return
  this.at[this.who]=to;this.left[this.who]=this.look[0]<mid;this.frame(true,true)
 }
 settle(){if(this.wait&&!--this.wait)this.frame(false)}   // 00453e50
 finish(){ // 00453d80: the look at the end of a level
  const at=this.at[this.who],n=this.face.ways.length;if(!at||at===n-1)return
  this.at[this.who]=this.left[this.who]?0:n-1;this.wait=1;this.frame(true);this.wait=0
 }
 tick(){ // 00453be0
  if(this.wait)this.wait--;if(this.numberBlink)this.numberBlink--;if(this.bannerBlink)this.bannerBlink--
  this.beat++
  if(!this.zen){if(this.calm>0)this.calm=F(Math.max(0,Math.min(1,this.calm-F(.1))))}else if(this.calm<1)this.calm=F(Math.max(0,Math.min(1,this.calm+F(.1))))
  if(!this.shrink||--this.shrink<=this.whole-5)return this.frame(false)
  this.at[this.who]=this.face.ways.length-1;this.wait=1;this.frame(true);this.wait=0
 }
 copy(){return Object.assign(new Master(this.faces),this,{at:this.at.slice(),left:this.left.slice(),look:this.look.slice(),want:this.want.slice(),eyes:this.eyes.slice(),turns:this.turns.slice(),from:this.from.slice()})}

 // ---- drawing ----
 // 00453170. s: {theme, fired: a shot left in the last 4 ticks, heavy: the cannon is charged, angle, gun: [x, y], loading: ticks
 // since the ball went in, radius, ball(dx, dy)}
 cannon(g,s){
  const back=g.cel('IP_SHOOTERBACK',Math.min(9,Math.max(0,s.theme)));back[3]--;g.pic('IP_SHOOTERBACK',333,25,back)
  if(this.active)g.pic('IP_ORBGLOW',359,31,g.cel('IP_ORBGLOW',Math.min(9,Math.max(0,s.theme))))
  const row=s.heavy?1:s.fired?2:0,im='CANNON';g.shape(im,new scope.NightsEffects.Shape().shift(0,72).turn(F(s.angle+1.570796)).shift(s.gun[0],s.gun[1]),0,0,g.cel(im,row))
  if(row===1||!s.ball)return
  if(!s.loading)s.ball(0,0)
  else if(s.loading>25){const d=F(s.radius+2*s.loading-60);s.ball(I(F(d*Math.cos(s.angle))),I(F(-d*Math.sin(s.angle))))}   // it comes down the barrel
 }
 window(g,time=0){ // 004534f0
  const f=this.face,q=this.way,at=this.at[this.who],e=q.eyes,eyes=this.eyes.slice(),keep=g.clip;let [x,y]=this.place
  if(this.shrink){
   const k=F(this.shrink/this.whole),nx=F(x*(1-k)+(this.from[0]-I(f.w/2))*k),ny=F((this.from[1]-I(f.h/2))*k+y*(1-k)),dx=F(nx-x),dy=F(ny-y)
   x=nx;y=ny;for(const i of [0,2]){eyes[i]=F(dx+eyes[i]);eyes[i+1]=F(dy+eyes[i+1])}
  }else g.clip=g.cut(352,24,91,88)
  const n='FACE'+this.who;g.pic(n,I(x),I(y),[0,at*f.h,f.w,f.h])
  const [l,t,w,h]=q.lids,lx=I(F(l+x)),ly=I(F(t+y));g.clip=g.cut(lx,ly,w,h)||[0,0,0,0]
  if(!this.zen||this.calm<1)for(const i of [0,2])if(e[i]>0)g.float('EYE'+this.who,F(eyes[i]-f.eye[0]*.5),F(eyes[i+1]-f.eye[1]*.5))
  if(this.zen||this.calm>0){
   if(this.calm<1)g.tint(1).colour(0xffffff,I(this.calm*255))
   const im='CHR_YINYANGEYE',z=g.size(im),turn=-F(time*.05);for(const i of [0,2])if(e[i]>0)g.spin(im,F(eyes[i]-z.w*.5),F(eyes[i+1]-z.h*.5),turn,z.w/2,z.h/2)
   g.tint(0)
  }
  g.pic('LIDS'+this.who,lx,ly,[l,at*f.h+t,w,h]);g.clip=keep
 }
 banner(g,player,power,theme){ // 004539d0
  if(!this.shown||this.shrink)return
  let dark=this.bannerBlink&&every(this.bannerBlink,20);if(power===FIRE||power===ZEN)dark=every(this.beat,30)
  g.pic('IP_POWERUPBANNER',343,1,g.cel('IP_POWERUPBANNER',Math.max(0,Math.min(10,theme))*2+(!dark&&this.active?1:0)))
  const n=this.turns[player];if(n<0||n>99)return
  g.pic('INT_COUNTER',382,17);if(this.numberBlink&&every(this.numberBlink,30))return
  g.font='OVERLOAD10OUTLINE';g.colour(0xffffff);const t=String(n);g.text(t,400-I(g.device.width(t,g.font)/2),32)
 }
}
scope.NightsMaster=Master
})(globalThis)
