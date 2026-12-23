// Draws the 800 x 600 Peggle Nights screen with the player's own extracted art.
// Positions come from the drawing code listed in docs/nights-spec/screen.md.
;(function(scope){
'use strict'
const I=Math.trunc,BX=75,BY=40,ROW={1:0,2:1,3:2,4:3}
// picture, frames and ticks for each frame of the ring that a hit peg gives off (0049e0b0 and resources.xml)
const PULSE={1:['pulse_normal',13,2],2:['pulse_goal',26,2],3:['pulse_score',21,3],4:['pulse_powerup',19,3]}
// art file behind each picture name of the original, where the two differ
const FILE={SPARKLE:'sparkle_medium',XFEVER:'uef',XFEVERGLOW:'uefglow',SPOOKYEYES:'spookball',SPOOKYTRAIL:'ball_',PYRAMIDBALL:'pyramidpower',LIGHTNING_BACK:'grittyblurry',LIGHTNING_FRONT:'boltstrike3',LIGHTNING_FRONT_SMALL:'boltstrike4',LIGHTNING_BALLSPARK:'lightningstrip',LIGHTNING_SPARK:'boltolite',
 STAR_STREAK:'starstreak',JIMMY:'cornerjimmy',JIMMYSPEECH:'jimmybubble',FEVERSTAR_RED:'feverstar',FEVERSTAR_GREEN:'feverstar-green',FEVERSTAR_BLUE:'feverstar-blue',FEVERRAINBOW:'rainbowchaser',
 INT_FEVERMETER:'lprogressbar',INT_FEVERMETERTOP:'lptop',INT_FEVERMETERBOTTOM:'lpbottom',INT_FREEBALLMETER:'rightprogressbar',INT_FREEBALLMETERTOP:'rpbtop',INT_BALL:'oldball',INT_BALLGLASS:'rglass',
 IP_SHOOTERBACK:'ip-shooterbacks',IP_ORBGLOW:'ip-orbglow',IP_POWERUPBANNER:'ip-banners',CHR_YINYANGEYE:'yinyangeye'}
const file=n=>FILE[n]||(/^(DLG|CHR_CHARACTER)_/.test(n)?n.toLowerCase().replaceAll('_','-'):n.replace(/^INT_/,'').toLowerCase())
const FONT={14:'text',15:'name',47:'new',50:'bonk',59:'small',60:'big',62:'warm',SMALL_DISP:'label',SCORE_DISP:'score',BALLSLEFT:'balls',OVERLOAD10OUTLINE:'turns',39:'plainb',61:'title',63:'plain',OVERLOAD12OUTLINE:'small',OVERLOAD16OUTLINE:'text',OVERLOADMONO12:'mono12',BUTTON:'button',LEVEL_TITLE:'level'}
// 00428e60: edge, letters and light of the text on a button, each rrggbbaa: a kind of button has three, for resting, under the mouse and pressed
const LETTERS='00264ccce7fff3ff19b24c5a 003366ccffff00ff33d8665a 003f7fccffff00ff4cff7f5a 000056ccdfa0ffff9966ff5a 00007fccefb0ffffbf99ff5a 0000c4ccffd0ffffe5ccff5a 560700ccffba02fffc5e005a 4c000cccfac841ffffaf005a c41400ccf6fd42fff4b2145a 821c01fffff3a3ffffcc005a b32702fffffadaffffe4005a e55e04fffffffffffffeac5a 0f5e14ccd3f65cff0add285a 0f5e14ccd3f65cff0add285a 510c72ccf3b1fdffdd54ff5a 540f51ccf5b3ffffd151ea5a 5b1e54fffb54eaffcc2bb75a 600256fffe94e7ffe08cef5a e533ccfffdb6f7ffff99ff5a 1333d8ff65f3f8ff4cc4f75a 1a3bd6ffffffffffd2f7ff5a 0a5dccffc2f6ffff7ffaff5a 006a29fffffde4fff6ff005a'.split(' ').map(s=>{const [e,m,l]=[0,8,16].map(i=>[0,2,4,6].map(j=>parseInt(s.slice(i+j,i+j+2),16)/255));return [[e],[m],[[0,0,0,0],l]]})
const NOISE={WHISTLE:'ultra2',WOOSH:'extremefever2',FEVERHIT:'feverhit',POWERUP_MULTIBALL:'powerup_multiball'}
// style words with petals round them, and those that can bring Jimmy Lightning, one shot in five (0046f5f0)
const PETALS=new Set(['Orange Attack','Cool Clear','Multiball Madness','Hat Trick','Hot Stuff','Free Ball Frenzy','Super Long Shot','Double Long Shot','Mad Skillz','Crazy Mad Skillz','Kick the Bucket','Lucky Bounce','Double Power'])
const JIMMY=new Set(['Extreme Slide','Orange Attack','Free Ball Frenzy','Super Long Shot','Double Long Shot','Mad Skillz','Crazy Mad Skillz','Double Power'])
const from=(im,s)=>im.k?s.map(v=>v*im.k):s   // a picture made here has more dots than its size
// Carries out the drawing calls of engine/effects.js on the page's canvas
class Brush{
 constructor(view){this.v=view}
 // the picture in the wanted colour. Light that is added can be dimmed instead, which keeps the number of tinted copies small
 ink(im,[r,g,b,a],add){
  if(im.pic){ // made here; coloured copies are kept with it
   if(r>250&&g>250&&b>250)return [im.pic,a/255]
   const key=[r,g,b].join();let t=im.inks?.[key];if(!t){t=document.createElement('canvas');t.width=im.pic.width;t.height=im.pic.height;const c=t.getContext('2d');c.drawImage(im.pic,0,0);c.globalCompositeOperation='multiply';c.fillStyle='rgb('+key+')';c.fillRect(0,0,t.width,t.height);c.globalCompositeOperation='destination-in';c.drawImage(im.pic,0,0);(im.inks??={})[key]=t}
   return [t,a/255]
  }
  const v=this.v,name=file(im);let k=a/255;if(im.startsWith('INT_BALLOMASK'))return [v.corner(name),k];if(im==='CANNON')return [v.gun(v.theme),k];if(im==='BACKGROUND')return [v.background,k]
  if(add){const m=Math.max(r,g,b)/255;if(!m)return [null,0];k*=m;[r,g,b]=[r,g,b].map(q=>Math.round(q/m/8.5)*8.5|0)}
  return [r>250&&g>250&&b>250?v.art(name):v.tint(name,'rgb('+[r,g,b]+')'),k]
 }
 put(im,colour,add,go){const [pic,k]=this.ink(im,colour,add);if(!pic||!(pic.naturalWidth||pic.width)||k<=0)return;const c=this.v.c;c.save();c.globalAlpha*=Math.min(1,k);if(add)c.globalCompositeOperation='lighter';go(c,pic);c.restore()}
 fill([x,y,w,h],[r,g,b,a],add){const c=this.v.c;c.save();if(add)c.globalCompositeOperation='lighter';c.fillStyle='rgba('+r+','+g+','+b+','+a/255+')';c.fillRect(x,y,w,h);c.restore()}
 blt(im,x,y,s,colour,add){this.put(im,colour,add,(c,p)=>c.drawImage(p,...from(im,s),x,y,s[2],s[3]))}
 bltf(...a){this.blt(...a)}
 stretch(im,d,s,colour,add){if(d[2]>0&&d[3]>0)this.put(im,colour,add,(c,p)=>c.drawImage(p,...from(im,s),...d))}
 mirror(im,x,y,s,colour,add){this.put(im,colour,add,(c,p)=>{c.translate(x+s[2],y);c.scale(-1,1);c.drawImage(p,...s,0,0,s[2],s[3])})}
 rot(im,x,y,s,colour,add,angle,cx,cy){this.put(im,colour,add,(c,p)=>{c.translate(x+cx,y+cy);c.rotate(-angle);c.drawImage(p,...from(im,s),-cx,-cy,s[2],s[3])})}
 matrix(im,x,y,m,s,colour,add){this.put(im,colour,add,(c,p)=>{c.transform(m[0],m[3],m[1],m[4],x+m[2],y+m[5]);c.drawImage(p,...from(im,s),-s[2]/2,-s[3]/2,s[2],s[3])})}
 // three corners, each [x, y, place across and down the picture]
 tris(im,[A,B,C],colour,add){
  this.put(im,colour,add,(c,p)=>{
   const W=p.naturalWidth||p.width,H=p.naturalHeight||p.height
   if(im==='FEVERRAINBOW'){ // one column of the picture on a slice of the ring. The first triangle of each pair gives three of its four corners
    if(B[3]!==1)return
    const [a,i,b]=[A,B,C],high=Math.hypot(a[0]-i[0],a[1]-i[1]),wide=Math.hypot(b[0]-a[0],b[1]-a[1]);c.transform((b[0]-a[0])/wide,(b[1]-a[1])/wide,(i[0]-a[0])/high,(i[1]-a[1])/high,a[0],a[1]);c.drawImage(p,Math.min(W-1,Math.floor(a[2]*W)),0,1,H,-.4,0,wide+.8,high);return
   }
   const [u0,v0,u1,v1,u2,v2]=[A,B,C].flatMap(q=>[q[2]*W,q[3]*H]),d=(u1-u0)*(v2-v0)-(u2-u0)*(v1-v0);if(Math.abs(d)<1e-6)return
   c.beginPath();c.moveTo(A[0],A[1]);c.lineTo(B[0],B[1]);c.lineTo(C[0],C[1]);c.clip()
   const f=i=>{const p=(B[i]-A[i])*(v2-v0)-(C[i]-A[i])*(v1-v0),q=(C[i]-A[i])*(u1-u0)-(B[i]-A[i])*(u2-u0);return [p/d,q/d,A[i]-(p*u0+q*v0)/d]},x=f(0),y=f(1)
   const l=Math.max(0,Math.floor(Math.min(u0,u1,u2))),t=Math.max(0,Math.floor(Math.min(v0,v1,v2))),w=Math.min(W-l,Math.ceil(Math.max(u0,u1,u2))-l+1),h=Math.min(H-t,Math.ceil(Math.max(v0,v1,v2))-t+1)
   if(w>0&&h>0){c.transform(x[0],y[0],x[1],y[1],x[2],y[2]);c.drawImage(p,l,t,w,h,l,t,w,h)}
  })
 }
 font(f){return FONT[f]||'small'}
 width(s,f){return Math.round(this.v.wide(this.font(f),s))}
 // base line and height of the game's own letters: the tallest one from the base of its layer (00520ec2)
 metrics(f){
  const F=(window.nightsFonts||{})[this.font(f)];if(!F)return {ascent:14,height:18,pad:0,line:18}
  const all=k=>F.layers.map(l=>l[k]||0),height=Math.max(...F.layers.map(l=>l.fixed||l.height||0));return {ascent:Math.max(...all('ascent')),height,pad:Math.min(...all('pad')),line:height+Math.max(...all('gap'))}
 }
 // a picture of its own, drawn once: words that grow, shrink or swing
 picture(w,h,go){const v=this.v,k=2,pic=document.createElement('canvas'),keep=v.c;pic.width=w*k;pic.height=h*k;v.c=pic.getContext('2d');v.c.scale(k,k);go(new scope.NightsEffects.Pen(this,v.pen.sizes));v.c=keep;return {w,h,pic,k}}
 // a brick's picture: its texture drawn on a strip of triangles. Each reaches a little over its neighbours to hide the joints
 brick(b,row,m){
  const im=this.v.art(row===8?'brickglow':'brick');if(!im.naturalWidth)return null
  const k=3,pic=document.createElement('canvas'),c=pic.getContext('2d'),W=im.naturalWidth,H=row===8?im.naturalHeight:im.naturalHeight/8,at=row===8?0:row*H,s=m.strip,n=s.length
  pic.width=m.w*k;pic.height=m.h*k;c.scale(k,k);if(row===8)c.fillRect(0,0,m.w,m.h)   // black adds no light
  c.beginPath();for(let i=0;i<n;i+=2)c.lineTo(s[i][0],s[i][1]);for(let i=n-1;i>0;i-=2)c.lineTo(s[i][0],s[i][1]);c.closePath();c.clip()
  for(let i=0;i<n-2;i++){
   const [A,B,C]=[s[i],s[i+1],s[i+2]],[u0,v0,u1,v1,u2,v2]=[A,B,C].flatMap(q=>[q[2]*W,at+q[3]*H]),d=(u1-u0)*(v2-v0)-(u2-u0)*(v1-v0);if(Math.abs(d)<1e-6)continue
   const mx=(A[0]+B[0]+C[0])/3,my=(A[1]+B[1]+C[1])/3,f=i=>{const p=(B[i]-A[i])*(v2-v0)-(C[i]-A[i])*(v1-v0),q=(C[i]-A[i])*(u1-u0)-(B[i]-A[i])*(u2-u0);return [p/d,q/d,A[i]-(p*u0+q*v0)/d]},x=f(0),y=f(1)
   c.save();c.beginPath();for(const [px,py] of [A,B,C]){const l=Math.hypot(px-mx,py-my)||1;c.lineTo(px+(px-mx)/l*.8,py+(py-my)/l*.8)}c.closePath();c.clip()
   c.transform(x[0],y[0],x[1],y[1],x[2],y[2]);c.drawImage(im,0,at,W,H,0,at,W,H);c.restore()
  }
  return {pic,k}
 }
 quarter(im){return im}
 text(s,x,y,[r,g,b,a]){const v=this.v,c=v.c;c.save();c.globalAlpha*=a/255;v.write(this.font(v.pen.font),s,x,y,{colour:'#'+[r,g,b].map(q=>q.toString(16).padStart(2,'0')).join(''),letters:v.pen.letters});c.restore()}
}
class View{
 constructor(canvas,folder){
  this.canvas=canvas;this.c=canvas.getContext('2d');this.folder=folder;this.images={};this.frames={};this.effects=[];this.steps=[]
  for(const n of 'ballpeg brick brickglow ball hat magichat fireball spookball ballback rglass plunger feverbars feverbarlites counter lprogressbar lptop lpbottom scorehilight oldball fbfreeball ballotron fevermeter lwindow rwindow shooterorb shooter boltstrike3 bonus10000 bonus50000 bonus100000 bonus5000 bonus25000 pegshadow ballshadow pegglow flower guiderect guidearrow guidehit spaceburst pulse_normal pulse_goal pulse_score pulse_powerup uef rainbowchaser feverscore feverscoretop feverglowstar feverstar feverstar-green feverstar-blue streak spacestar fireballfire coinheads cointails coinhilight spinner sparkle_medium feverray fevertrail spacehalo spacebubble uefglow flametrail ember smoke fleck spookypoof1 spookypoof2 spookyghost pyramidray pyramidpower catcherglow circle grittyblurry boltstrike4 curve starstreak cornerjimmy jimmybubble bubbles ball_ arrow haton tripleon randomon extraon ip-b ip-blc ip-brc ip-l1 ip-l2 ip-r1 ip-r2 ip-tl1 ip-tl2 ip-tr1 ip-tr2 ip-tlc ip-trc ip-shooterbacks ip-banners'.split(' '))this.image('art/'+n+'.png')
  for(const n of 'rightprogressbar rpbtop ballomaskbl ballomaskbr ballomasktl ballomasktr buttoncover replaybutton fblightup fbpoints fbglow feverglow feverglow1 feverglow2 feverglow3 lightningstrip boltolite yinyangeye ip-orbglow ip-seams'.split(' '))this.art(n)
  for(const n of 'dialogbox connector segment button3 blueframe masterstage masterstageprogbar stageprogress tip playbutton1 playwidget1'.split(' '))this.art('dlg-'+n);for(let i=1;i<12;i++)this.art('chr-character-new'+i)
  ;(window.nightsFaces||[]).forEach((f,i)=>{for(const n of ['face','lids','eye'])this.art(n+i)})
  for(const f of Object.values(window.nightsFonts||{}))for(const l of f.layers)this.art(l.image)
  this.brush=new Brush(this);this.pen=new scope.NightsEffects.Pen(this.brush,n=>{const im=n==='BACKGROUND'?this.background:n==='CANNON'?{naturalWidth:82,naturalHeight:192}:this.art(file(n));return [im.naturalWidth||1,im.naturalHeight||1]})
 }
 image(path){return this.images[path]??=Object.assign(new Image(),{src:this.folder+'/'+path})}
 art(n){return this.image('art/'+n+'.png')}
 // Resolves when everything asked for so far has loaded (or failed), for tests and first paint.
 ready(){return Promise.all(Object.values(this.images).map(i=>i.complete?0:new Promise(r=>{i.addEventListener('load',r,{once:true});i.addEventListener('error',r,{once:true})})))}
 fit(){
  const w=Math.max(320,this.canvas.clientWidth||800),k=Math.max(1,Math.min(2.5,w*(window.devicePixelRatio||1)/800)),W=Math.round(800*k)
  if(this.canvas.width!==W){this.canvas.width=W;this.canvas.height=Math.round(600*k)}
  this.k=this.canvas.width/800
 }
 load(board,name){
  this.background=this.image(name+'.jpg');this.effects=[];this.steps=[];this.live=this.effectsFor(true);this.again=null;this.luck=0;this.lastAngle=board.angle;this.zoom={size:0,hold:-1,grow:false,x:400,y:300};this.shake=0;this.bodies=board.world.bodies
  for(const b of this.bodies)if(b.data.image)this.art('level-'+b.data.image)
  this.host=new scope.NightsMaster(window.nightsFaces);this.host.mouse=[325,300];this.host.peg=[0,0]
  // drawing order: background, everything else, then the two foreground layers over the ball
  const layer=b=>b.data.background?0:b.data.foreground2?3:b.data.foreground?2:1
  this.order=[0,1,2,3].map(l=>this.bodies.map((b,i)=>i).filter(i=>layer(this.bodies[i])===l&&(this.bodies[i].peg||this.bodies[i].data.image||this.bodies[i].data.solidcolor!==undefined&&this.bodies[i].pts)))
 }
 // ---- a plain copy of all that is needed to draw one frame, also used for replays ----
 capture(g,part=1){
  const n=this.bodies.length,at=new Float32Array(n*3),show=new Uint8Array(n),back=1-part
  this.bodies.forEach((b,i)=>{
   if(!b.visible)return
   show[i]=b.peg?1+ROW[b.peg.colour]+(b.peg.hit?4:0):1
   at[3*i]=b.x-(b.vx||0)*back;at[3*i+1]=b.y-(b.vy||0)*back;at[3*i+2]=b.angle-(b.spin||0)*back
  })
  const lights={};this.bodies.forEach((b,i)=>{const p=b.peg;if(p&&show[i]&&(p.step===10&&p.flash||p.glow||p.sparks))lights[i]={flash:p.flash,step:p.step,glow:p.glow,sparks:p.sparks?.copy()}})
  return {at,show,lights,loaded:{sparks:g.loaded.sparks?.copy()},balls:g.balllist.filter(b=>!b.wait).map(b=>({x:b.x-((b.x-(b.px??b.x))*back),y:b.y-((b.y-(b.py??b.y))*back),vx:b.vx,at:[b.x,b.y],radius:b.radius,fire:b.fire,bolt:b.bolt,sparks:b.sparks?.copy(),hat:b.hat?[b.hat.x,b.hat.y]:null})),
   angle:g.angle,state:g.state,ticks:g.ticks,time:g.time,fever:g.fever,left:g.left,started:g.started,score:g.panel.slice(),tube:{rest:g.tube.rest(),y:g.tube.balls.slice(0,25).map(b=>Math.trunc(b[0]))},loading:g.loading,coin:g.coin&&{...g.coin},count:g.balls.slice(),player:g.player,duel:g.duel,
   sum:g.sum,hits:g.hits,shot:g.shotTotal,powers:{...g.power},hat:g.hat,triple:g.triple,master:g.o.masters[g.player],slow:g.speed,
   wheel:g.wheel?{angle:g.wheel.angle,done:g.wheel.done,prize:g.wheel.prize,quarter:g.wheel.quarter()}:null,texts:g.texts.copy(),meters:g.meters.copy(),host:this.host.copy(),launching:g.launching,flipTip:g.flipTip,title:g.titleLight,shots:g.shots.slice(),effects:this.effects.map(e=>({...e})),zoom:{...this.zoom},shake:this.shake}
 }
 event(e){
  if(e.type==='peg'||e.type==='ring')this.effects.push({type:'pulse',x:e.x,y:e.y,colour:e.colour,age:0,life:PULSE[e.colour][1]*PULSE[e.colour][2]})
  if(e.type==='zoom')this.zoom.grow=true
  if(e.type==='bolt')this.shake=40
  else if(e.type==='shake')this.shake=Math.max(this.shake,e.ticks)
  if(e.type==='pop')this.host.peg=[e.x,e.y]
  if(e.type==='power')this.host.blink(e.power==='Multiball'||e.power==='SpookyBall'?4:2)   // 0046eb4d
  this.start(e)
  if(['portal','flower'].includes(e.type))this.effects.push({...e,age:0,life:{portal:25,flower:100}[e.type]})
 }
 tick(){
  for(const e of this.effects)e.age++
  this.effects=this.effects.filter(e=>e.age<e.life)
 }
 // ---- the original's effects (engine/effects.js) ----
 // Every step is also written down, so that a replay can run them again.
 effectsFor(loud){
  let seed=Math.random()*2**31|0;const view=this,rand=()=>{seed=Math.imul(seed^seed>>>15,0x2c1b3c6d)+0x6d2b79f5|0;return (seed^seed>>>13)&0x7fffffff}
  return new scope.NightsEffects.Effects({rand,rand15:()=>rand()&0x7fff,share:()=>(rand()%1000-500)/500,balls:[],hole:{x:325,y:530},gun:{x:325,y:512},frame:0,time:0,wide:650,high:560,left:BX,top:BY,quiet:false,crowded:false,plain:false,
   get shaking(){return true},get back(){return view.background?.naturalWidth?[800,600]:null},get jimmy(){const im=view.art('cornerjimmy');return [im.naturalWidth||118,im.naturalHeight||129]},get zoom(){return view.zoom},get letter(){return view.letter()},
   shake(n){if(loud)view.shake=n},sound(n){if(loud)view.sound?.(NOISE[n],1,1)},told(){},done(){const e=view.live&&loud?view.live.ribbon(465,280,0):view.again?.fx.ribbon(465,280,0)??null;if(loud)view.second?.();return e}})
 }
 letter(){ // which dots of the EXTREME FEVER letters are solid; the sparks start there
  if(this.dots)return this.dots
  const im=this.art('uef'),w=im.naturalWidth,h=im.naturalHeight/10;if(!w)return {w:110,h:79,solid:()=>false}
  let data=null;try{const t=Object.assign(document.createElement('canvas'),{width:w,height:im.naturalHeight}),c=t.getContext('2d');c.drawImage(im,0,0);data=c.getImageData(0,0,w,im.naturalHeight).data}catch{}
  return this.dots={w,h,solid:(row,x,y)=>!data||data[4*((row*h+y)*w+x)+3]>0}
 }
 run(...step){this.steps.push(step);this.perform(this.live,step)}
 takeSteps(){const s=this.steps;this.steps=[];return s}
 perform(fx,[what,...a]){
  const w=fx.w
  if(what==='tick'){w.balls=a[1];w.hole.x=a[2][0];w.hole.y=a[2][1];w.time=a[3];w.frame++;fx.tick(a[0])}
  else if(what==='trail')fx.trail(...a)
  else if(what==='sink'){const e=fx.add(34,a[0].x,a[0].y);e.vx=a[0].vx;e.vy=a[0].vy;e.life=10;e.a={x:a[0].x,y:a[0].y,fire:a[0].fire,hat:a[0].hat&&{...a[0].hat,magic:1}};e.b=a[0].hole==='bucket'?w.hole:a[0].hole}
  else if(what==='hatoff'){const e=fx.add(32,a[0].x,a[0].y);e.vx=a[0].vx;e.vy=a[0].vy;e.life=0;e.g=Math.fround(.05);e.kind=1}
  else if(what==='hunters')for(let i=0;i<8;i++){const t=i*Math.PI/4,x=Math.cos(t)*4,y=Math.sin(t)*4,e=fx.add(4,x+a[0],y+a[1],2);e.life=1000;e.vx=x*(w.rand()%10/20+.75);e.kind=i;e.vy=(.75+w.rand()%10/20)*y;e.g=Math.fround(.05)} // 00470ccd
  else if(what==='ember'){const e=fx.add(46,...a);e.g=.025}
  else if(what==='bolts'){const [o,to,target,fire]=a;for(const [x,y] of to)fx.bolt(o,{x,y},0,fire);w.gun=target;fx.bolt(o,null,30)}
  else if(what==='bucket'){const again=fx.remove(28);fx.bucket(w.hole,again?0:10,a[0])}
  else if(what==='words'){fx.remove(31);fx.remove(41);fx.words(325,a[0]?50:100,a[0],a[1])}
  else fx[what](...a)
 }
 // what each thing that happens on the board sets off
 start(e){
  if(e.type==='peg'){this.lastPeg=e;if(e.fever){const b=this.bodies.find(b=>b.x===e.x&&b.y===e.y);this.run('burst',e.x,e.y+(b?.radius||0),false)}}
  else if(e.type==='extreme'){const b=this.lastPeg||{x:325,y:300};this.run('burst',b.x,b.y,true);this.run('hunters',b.x,b.y);this.run('words',!!e.ultra,10)}
  else if(e.type==='ultra')this.run('words',true,30)
  else if(e.type==='fever')this.run('firework',e.x,e.y,e.value>50000?2:e.value>10000?1:0)
  else if(e.type==='fire'){this.greeted=false;this.luck=Math.floor(Math.random()*100);this.run('dirt',e.x,e.y,e.angle)}
  else if(e.type==='gather')this.run('gather',e.x,e.y)
  else if(e.type==='blast')this.run('blast',e.x,e.y,e.wait)
  else if(e.type==='flower')this.run('fountain',e.x,e.y)
  else if(e.type==='bolt')this.run('bolts',{x:e.from[0],y:e.from[1]},e.to,e.target,!!e.fire)
  else if(e.type==='spooky')this.run('spooky',e.x,e.y,e.stay)
  else if(e.type==='wing')this.run('wing',e.x,e.y)
  else if(e.type==='sink'||e.type==='hatoff')this.run(e.type,e)
  else if(e.type==='bucket')this.run('bucket',this.pyramid)
  else if(e.type==='pyramid'){const b=this.bodies.find(b=>b.data.image==='bumperc');if(b)this.run('pyramid',e.x,e.y,{x:b.x,y:b.y})}
  else if(e.type==='style'){if(PETALS.has(e.name))this.run('petals',e.x,e.y);if(JIMMY.has(e.name)&&this.luck<20)this.greet()}
  else if(e.type==='slide'&&(e.n===20||this.luck<20))this.greet()
  else if(e.type==='count')this.run('rainbow')
  else if(e.type==='centre')this.run('centre')
  else if(e.type==='fly'&&this.inFever)this.run('finish')
  else if(e.type==='finale')this.run('finale',e.kind)
  else if(e.type==='hurry')this.run('hurry')
 }
 greet(){ // 0046f440: Jimmy comes from the side without balls, one at a time, once a shot, and never in Fever or with Flippers
  const x=this.live.w.balls.map(b=>b.x),low=Math.min(100000,...x),high=Math.max(-100000,...x)
  if(this.inFever||this.flippers||this.greeted||this.zoom.size>0||low<200&&high>400||this.live.find(33))return
  this.greeted=true
  this.run('jimmy',low<325)
 }
 effectsTick(g){
  this.inFever=g.fever;this.pyramid=g.has('Pyramid');this.flippers=g.has('Flippers')
  if(g.state==='shot')for(const b of g.balllist){ // 004742c0
   if(b.wait)continue
   const q={x:b.x,y:b.y,vx:b.vx,vy:b.vy}
   if(b.fire)this.run('flame',q)
   else if(g.fever||g.slow||g.zen){const run=b.run||0,v=Math.hypot(b.vx,b.vy);if(v>0){if(run+v>4)this.run('trail',{...q,run},g.ticks,g.fever||g.slow?0:1,!!g.fever);b.run=(run+v)%4||4}}
   else if(b.touched&&b.slide>0)this.run('scrape',{...q,slide:b.slide,slides:b.slides},g.ticks,[b.nx,b.ny])
  }
  // a loaded fireball drops embers while the cannon turns (00476d60)
  if(g.state==='aim'&&g.has('Fireball')&&!g.loading&&g.balls[g.player]>0&&g.angle!==this.lastAngle&&g.ticks%(Math.abs(g.angle-this.lastAngle)>=.05235988?5:10)===0){const m=scope.NightsPhysics.muzzle(g.angle);this.run('ember',m.x,m.y)}
  this.lastAngle=g.angle
  const h=g.parts.bucket;this.run('tick',!!g.slow,g.balllist.filter(b=>!b.wait).map(b=>({x:b.x,y:b.y,vx:b.vx,vy:b.vy,spooky:b.spooky,used:b.haunted})),[h.x,h.y],g.time)
 }
 // the Master looks round and the power banner blinks: once a tick (0040e1e0)
 hostTick(g,who){
  const h=this.host,b=g.state==='shot'?g.balllist.find(b=>!b.wait):null;h.select(who)
  if(g.state==='over')return h.finish()
  h.zen=g.has('ZenBall')&&(g.state==='aim'||g.state==='zen'&&g.ticks<180)
  h.watch({mouse:h.mouse,ball:b&&[b.x,b.y],peg:g.state!=='aim'&&g.state!=='zen'?h.peg:null,cpu:!!g.o.cpu[g.player]&&g.state==='aim'});h.tick()
  h.count(g.player,{power:g.master,aiming:g.state==='aim'||g.state==='zen',turns:g.power,lit:g.greenHit})
 }
 effectsSlow(k){this.run('slowly',k)}
 replayTo(n,frames){
  const r=this.again&&this.again.at<=n?this.again:this.again={at:-1,fx:this.effectsFor(false)}
  while(r.at<n)for(const q of frames[++r.at]?.steps||[])this.perform(r.fx,q)
 }
 layer(n,info){const fx=info.live===false?this.again?.fx:this.live;if(fx)fx.draw(this.pen.reset(),n)}
 // camera zoom (0040d660): grows while one ball is in slow motion, holds 10 ticks, then falls back
 follow(g){
  const z=this.zoom,b=g.balllist[0];if(this.shake>0)this.shake--
  if(b){z.x=b.x+BX;z.y=b.y+BY;if(z.y>400)z.y=Math.min(610,2*z.y-400)}
  if(g.slow&&z.grow){
   if(g.balllist.length<2){z.size+=.02;if(z.size>=1){z.size=1;z.hold=10;z.grow=false}}else z.grow=false
  }else if(z.size>0){
   if(!g.slow){z.hold=0;z.grow=false;z.size-=.01}else if(z.hold<0)z.size-=g.fever?.003:.01;else z.hold--
   z.size=Math.max(0,z.size)
  }
 }
 // a picture in another colour; black stays black, for pictures that are added as light
 tint(name,colour,flat=false){
  const im=this.art(name),k=name+colour;if(this.tints?.[k]||!im.naturalWidth)return this.tints?.[k]||im
  const t=document.createElement('canvas');t.width=im.naturalWidth;t.height=im.naturalHeight;const c=t.getContext('2d')
  c.drawImage(im,0,0);c.globalCompositeOperation='multiply';c.fillStyle=colour;c.fillRect(0,0,t.width,t.height)
  c.globalCompositeOperation='destination-in';c.drawImage(im,0,0);(this.tints??={})[k]=t;return t
 }
 // ---- pieces -----------------------------------------------------------------
 put(im,x,y){if(im.naturalWidth)this.c.drawImage(im,x,y)}
 cell(im,cols,rows,col,row,x,y){const w=im.naturalWidth/cols,h=im.naturalHeight/rows;if(w)this.c.drawImage(im,col*w,row*h,w,h-(row<rows-1?.5:0),x,y,w,h-(row<rows-1?.5:0))}   // stop short of the next picture on the sheet
 say(s,x,y,size,o={}){
  const c=this.c;c.font=(o.weight||900)+' '+size+'px "Trebuchet MS",Verdana,sans-serif';c.textAlign=o.align||'center';c.textBaseline='middle';c.lineJoin='round'
  if(o.line!==0){c.lineWidth=o.line||size/5;c.strokeStyle=o.edge||'#1a0d38';c.strokeText(s,x,y)}
  c.fillStyle=o.colour||'#fff';c.fillText(s,x,y)
 }
 // The game's own bitmap fonts, from Nights/fonts.js. A line is put together once for each font and colour, then reused.
 line(font,text,colour,letters){
  const own=font==='button'&&letters!=null?LETTERS[letters]:null,F=(window.nightsFonts||{})[font],key=font+(own?letters+'/':'')+colour+text;if(!F||F.layers.some(l=>!this.art(l.image).naturalWidth))return null
  const cache=this.lines??=new Map();if(cache.has(key))return cache.get(key)
  const c0=colour.match(/\w\w/g).map(h=>parseInt(h,16)/255),out=[];let wide=0,top=1e9,low=-1e9,left=0
  for(const [n,l] of F.layers.entries()){
   const m=own?own[n]?.[0]||l.mult:l.mult,a=own?own[n]?.[1]||[0,0,0,0]:l.add,rgb=[0,1,2].map(i=>Math.round(255*Math.min(1,c0[i]*m[i]+a[i]))),im=this.tint(l.image,'rgb('+rgb+')',true);let x=0
   for(let i=0;i<text.length;i++){
    const raw=text[i],ch=l.width[raw]===undefined&&F.map[raw]||raw,next=text[i+1]&&(l.width[text[i+1]]===undefined&&F.map[text[i+1]]||text[i+1])
    const q=l.rect[ch],o=l.shift[ch]||[0,0];if(q){const px=x+l.offset[0]+o[0],py=l.offset[1]+o[1]-l.ascent;out.push([im,q,px,py,Math.min(1,m[3]+a[3])]);top=Math.min(top,py);low=Math.max(low,py+q[3]);left=Math.min(left,px)}
    x+=(l.width[ch]||0)+l.space+(l.kern[ch+next]||0)
   }
   wide=Math.max(wide,x)
  }
  if(!out.length)top=low=0
  const pic=document.createElement('canvas');pic.width=Math.ceil(wide-left)+8;pic.height=Math.ceil(low-top)+2;const c=pic.getContext('2d')
  for(const [im,q,x,y,a] of out){c.globalAlpha=a;c.drawImage(im,...q,x-left+1,y-top+1,q[2],q[3])}
  const v={pic,wide,top:top-1,left:left-1,high:low-top};if(cache.size>400)cache.clear();cache.set(key,v);return v
 }
 // length of a line, from the font's own table, so it is known before the pictures have loaded
 wide(font,text){
  const F=(window.nightsFonts||{})[font];if(!F)return text.length*8
  const own=(l,c)=>c&&(l.width[c]===undefined&&F.map[c]||c);let wide=0
  for(const l of F.layers){let x=0;for(let i=0;i<text.length;i++){const c=own(l,text[i]);x+=(l.width[c]||0)+l.space+(l.kern[c+own(l,text[i+1])]||0)}wide=Math.max(wide,x)}
  return wide
 }
 write(font,text,x,y,o={}){
  const l=this.line(font,text,o.colour||'#ffffff',o.letters)
  if(!l)return this.say(text,x,y,{label:12,turns:12,small:14,score:18,balls:32,big:27}[font]||19,{colour:o.colour,align:o.align})
  this.c.drawImage(l.pic,x+l.left-(o.align==='center'?l.wide/2:o.align==='right'?l.wide:0),o.from==='top'?y:o.from==='middle'?y-l.high/2:y+l.top)
 }
 // what engine/bricks.js needs to know of a brick
 look(b,angle){const o=b.data;return Object.assign(b.seen??={pts:b.pts,type:o.type||0,subdiv:o.subdiv,texflip:o.texflip,pictures:{}},{moves:!!b.canmove,angle})}
 body(s,i){
  const v=s.show[i];if(!v)return
  const b=this.bodies[i],c=this.c,o=b.data,x=s.at[3*i],y=s.at[3*i+1],a=s.at[3*i+2]
  c.save();c.translate(x,y);c.rotate(-a)
  if(o.image){
   const im=this.art('level-'+o.image);c.translate(o.imagedx||0,o.imagedy||0);if(o.imagerot)c.rotate(-o.imagerot);if(o.imagemirror)c.scale(-1,1)
   if(im.naturalWidth)c.drawImage(im,-im.naturalWidth/2,-im.naturalHeight/2)
   if(b.peg&&v>4){c.globalCompositeOperation='lighter';c.globalAlpha=.5;if(im.naturalWidth)c.drawImage(im,-im.naturalWidth/2,-im.naturalHeight/2)}
  }else if(b.peg){
   if(b.kind!=='brick'){c.restore();return scope.NightsPieces.peg(this.pen.reset(),this.state(s,i),x,y,!!b.mover)}
   c.restore();return scope.NightsBricks.brick(this.pen.reset(),this.look(b,a),this.state(s,i),x,y)
  }
  else{c.beginPath();for(const [u,w] of b.pts)c.lineTo(u,w);c.closePath();c.fillStyle='#'+(o.solidcolor>>>0&0xffffff).toString(16).padStart(6,'0');c.fill()}
  c.restore()
 }
 // a peg as engine/pieces.js wants it
 state(s,i){const row=s.show[i]-1;return {colour:row%4+1,hit:row>3,flash:0,step:0,glow:0,...s.lights[i]}}
 // shadows lie 3 left and 3 down; hit pegs other than blue glow (0049e5d0)
 under(s){
  const Q=scope.NightsPieces
  for(const i of this.order[1]){
   const v=s.show[i],b=this.bodies[i];if(!v||!b.peg||b.data.image)continue
   const x=s.at[3*i],y=s.at[3*i+1]
   if(b.kind!=='brick'){const g=this.pen.reset();if(b.data.drawshadow)Q.pegShadow(g,x,y,!!b.mover);Q.pegGlow(g,this.state(s,i),x,y,b.canmove);continue}
   const g=this.pen.reset(),Q2=scope.NightsBricks,l=this.look(b,s.at[3*i+2]),p=this.state(s,i);if(b.data.drawshadow){Q2.shadow(g,l,p,x,y);Q2.glow(g,l,p,x,y)}
  }
 }
 ball(b,t){const [x,y]=b.at||[b.x,b.y];scope.NightsPieces.ball(this.pen.reset(),{vx:0,...b,x,y},b.x,b.y,t)}
 frame(theme){ // the metal frame is one picture for each Master
  if(this.frames[theme])return this.frames[theme]
  const F=document.createElement('canvas');F.width=800;F.height=600
  const keep=this.c;this.c=F.getContext('2d')
  const A=n=>this.art(n),row=(n,x,y)=>this.cell(A(n),1,11,0,theme,x,y),col=(n,x,y)=>this.cell(A(n),11,1,theme,0,x,y)
  const need=['ip-tlc','ip-b','ballotron','fevermeter','shooterorb','lwindow','rwindow','ip-brc'].every(n=>A(n).naturalWidth)
  row('ip-tlc',0,0);row('ip-tl1',130,42);row('ip-tl2',292,0);row('ip-tr2',477,0);row('ip-tr1',511,42);row('ip-trc',673,0)
  col('ip-l1',0,147);col('ip-l2',66,147);col('ip-r1',722,147);col('ip-r2',795,147);col('ip-blc',0,499);row('ip-b',99,591);col('ip-brc',707,499)
  this.put(A('ballotron'),0,62);this.put(A('fevermeter'),714,62);this.put(A('lwindow'),110,0);this.put(A('rwindow'),488,0);this.put(A('shooterorb'),312,0)
  this.c=keep;if(need)this.frames[theme]=F
  return F
 }
 // the five parts the original cuts it into (00462a60, 00463290)
 parts(theme){
  const F=this.frame(theme);if(F.parts)return F.parts
  const cut=(x,y,w,h)=>{const pic=document.createElement('canvas');pic.width=w;pic.height=h;pic.getContext('2d').drawImage(F,-x,-y);return {w,h,pic}}
  return F.parts={left:cut(0,0,88,600),right:cut(712,0,88,600),top:cut(88,0,624,74),gun:cut(345,74,110,70),low:cut(88,586,624,14)}
 }
 // the frame's own corners, laid over the free ball meter where it is full
 corner(name){
  const F=this.frame(this.theme),im=this.art(name),k=name+this.theme;if(!im.naturalWidth)return im
  if(F.corners?.[k])return F.corners[k]
  const [x,y]={bl:[5,499],br:[59,499],tl:[5,155],tr:[59,155]}[name.slice(-2)],t=document.createElement('canvas'),c=t.getContext('2d');t.width=im.naturalWidth;t.height=im.naturalHeight
  c.drawImage(im,0,0);c.globalCompositeOperation='source-in';c.drawImage(F,-x,-y);if(this.frames[this.theme])(F.corners??={})[k]=t;return t
 }
 // ---- whole screen -------------------------------------------------------------
 draw(s,info){
  this.fit();const c=this.c,A=n=>this.art(n)
  c.setTransform(this.k,0,0,this.k,0,0);c.clearRect(0,0,800,600);c.fillStyle='#0b0820';c.fillRect(0,0,800,600)
  if(this.background?.naturalWidth)c.drawImage(this.background,0,0,800,600)
  c.save();c.beginPath();c.rect(68,34,664,566);c.clip()
  const z=s.zoom,k=1+(z?.size||0)
  if(k>1){c.translate(z.x,z.y);c.scale(k,k);c.translate(-z.x,-z.y);if(this.background?.naturalWidth)c.drawImage(this.background,0,0,800,600)}
  if(s.shake)c.translate(Math.floor(Math.random()*5)-2,Math.floor(Math.random()*5)-2)
  c.translate(BX,BY)
  for(const i of this.order[0])this.body(s,i)
  this.layer(-1,info)
  this.under(s)
  for(const i of this.order[1])this.body(s,i)
  if(info.aim)this.aim(info.aim,info.guide,s.powers)
  if(s.coin){const q=s.coin;this.live.show(this.pen.reset(),{type:8,x:325,y:280,age:q.age,life:250,n:q.angle,colour:q.win?1:0})}
  this.layer(0,info);this.words(s,-1)
  for(const b of s.balls)this.ball(b,s.time)
  for(const i of this.order[2])this.body(s,i)
  this.layer(1,info)
  for(const i of this.order[3])this.body(s,i)
  if(s.title&&info.title)this.levelName(info.title,s.title)
  this.extras(s,info);c.restore()
  this.launcher(s,info);this.panels(s,info);s.host.banner(this.pen.reset(),s.player,s.master,info.theme)
  c.save();c.translate(BX,BY);this.words(s,0,1);c.restore()
  if(s.flipTip&&s.state==='shot')for(const x of [80,630])this.write('small','Click to Flip',x,510,{colour:'#ffff00'})   // 00477520
  c.save();c.translate(BX,BY);this.layer(2,info);this.words(s,2);this.layer(3,info);this.words(s,3);c.restore()
  if(s.wheel)this.spin(s.wheel)
  for(const w of info.windows||[])this.window(w)
 }
 // dots every 4 ticks, an arrow head at the end or a mark at the first touch (00499140), and with Super Guide a band
 // of light along the rest of the flight (004996a0)
 aim({path,at,turn,length},guide,powers){
  const c=this.c,light=powers.Fireball>0?'#903010':powers.ChainLightning>0?'#8c389a':powers.ZenBall>0?'#aaaa60':'#109090'
  const mark=(name,x,y,a,twice)=>{const im=this.tint(name,light);c.save();c.translate(x,y);c.rotate(a);for(let i=0;i<(twice?2:1);i++)c.drawImage(im,-im.width/2,-im.height/2);c.restore()}
  c.save();c.globalCompositeOperation='lighter'
  if(guide){
   const from=at<0||at>81?81:Math.max(1,at),rest=path.slice(from-1)
   if(rest.length>1){c.strokeStyle='#aa4020';c.lineCap='round';c.lineJoin='round';for(const w of [14,9,5,2]){c.globalAlpha=.45;c.lineWidth=w;c.beginPath();for(const [x,y] of rest)c.lineTo(x,y);c.stroke()}c.globalAlpha=1}
  }
  for(let i=6;;i+=4){
   const end=i>=length,p=path[i-1]
   if(at>=0&&(end?at+2:at)<i){const [x,y]=path[at];c.globalCompositeOperation='source-over';mark('guidehit',x,y,turn+Math.PI/2);c.globalCompositeOperation='lighter';mark('guidehit',x,y,turn+Math.PI/2);break}
   if(!p)break
   const q=path[i-2]||p,a=Math.atan2(p[1]-q[1],p[0]-q[0]);mark(end?'guidearrow':'guiderect',p[0],p[1],a)
   if(end)break
  }
  c.restore()
 }
 // the name of the level is a picture of its own, with light from the start of the board (0040c0a0, 0040fac0)
 levelName(name,light){
  const f='LEVEL_TITLE',m=this.brush.metrics(f);if(this.name?.text!==name||this.name.wide!==this.brush.width(name,f)){const wide=this.brush.width(name,f);if(!this.line('level',name,'#ffffff'))return
   this.name={text:name,wide,pic:this.brush.picture(wide+20,m.height+6,g=>{g.font=f;g.colour(0xffffff).text(name,10,m.height-16)})}}
  const p=this.name.pic,[,x,y]=scope.NightsRules.titleAt(p.w,p.h),g=this.pen.reset();if(light<1)g.tint(1).colour(0xffffff,I(light*255));g.pic(p,x,y,[0,0,p.w,p.h]);g.tint(0)
 }
 extras(s,info){
  const c=this.c
  for(const e of s.effects){
   if(e.age<0)continue
   const q=e.age/e.life;c.save()
   if(e.type==='pulse'){
    const [name,rows,delay]=PULSE[e.colour],im=this.art(name),w=im.naturalWidth,h=im.naturalHeight/rows;c.globalCompositeOperation='lighter';if(w)c.drawImage(im,0,Math.min(rows-1,Math.floor(e.age/delay))*h,w,h,e.x-w/2,e.y-h/2,w,h)
   }
   else if(e.type==='flower'){ // 0049e7f0: grows for 10 ticks, shrinks for 10, gone by 100
    const im=this.art('flower'),a=e.age,k=a<10?.5+a*.15:a<20?1+(20-a)/10:1;c.globalAlpha=a>80?(100-a)/20:1;c.translate(e.x,e.y);c.scale(k,k);if(im.naturalWidth)c.drawImage(im,-im.naturalWidth/2,-im.naturalHeight/2)
   }
   else if(e.type==='portal'){c.globalAlpha=1-q;c.strokeStyle='#b0f0ff';c.lineWidth=3;for(const [x,y] of [[e.x,e.y],[e.tx,e.ty]]){c.beginPath();c.arc(x,y,24*(1-q)+3,0,7);c.stroke()}}
   c.restore()
  }
  if(s.fever)for(const i of this.order[1].concat(this.order[2])){const b=this.bodies[i];if(b.id==='fever'&&b.kind==='hole'&&s.show[i]){
   const v=info.full?100000:b.data.score/(s.duel?2:1),im=this.art('bonus'+v);if(im.naturalWidth)this.cell(im,1,2,0,(Math.floor(s.time/15)+b.data.subid)%2,s.at[3*i]-im.naturalWidth/2,s.at[3*i+1]-im.naturalHeight/2-4)}}
 }
 // tube, frame, meters and score windows, drawn by engine/panels.js
 panels(s,info){
  const g=this.pen.reset(),p=s.meters;this.theme=p.theme
  const q={...info.panel,duel:s.duel,player:s.player,state:s.state,ticks:s.ticks,left:s.left,balls:s.count,score:s.score,shots:s.shots,tube:s.tube,frame:n=>this.parts(n),
   buttons:g=>{if(p.cover<10&&this.art('replaybutton').naturalWidth)g.pic('REPLAYBUTTON',736,540,g.cel('REPLAYBUTTON',I(p.button/30)%2))}}
  p.draw(g,q);p.ballCount(g,q)
 }
 // the cannon and the Master, drawn by engine/master.js. They lie behind the frame
 launcher(s,info){
  const g=this.pen.reset(),h=s.host;this.theme=s.meters.theme
  const ball=(x,y)=>{const m=scope.NightsPhysics.muzzle(s.angle);x+=m.x+BX;y+=m.y+BY;const fire=s.powers.Fireball>0,P=scope.NightsPhysics;this.ball({x,y,radius:fire?P.FIRE_RADIUS:P.BALL_RADIUS,fire,bolt:s.powers.ChainLightning>0,sparks:s.loaded.sparks,hat:s.hat?[x,y]:null},s.time)}
  h.cannon(g,{theme:info.theme,heavy:s.launching>0||s.state==='zen',fired:s.state==='shot'&&s.ticks<4,angle:s.angle,gun:[BX+325,BY+30],loading:s.loading,radius:s.powers.Fireball>0?scope.NightsPhysics.FIRE_RADIUS:scope.NightsPhysics.BALL_RADIUS,
   ball:(s.state==='aim'||s.state==='zen')&&s.count[s.player]>0?ball:null})
  h.window(g.reset(),s.time)
 }
 // the cannon with the Master's ring round it (00450b10)
 gun(theme){
  const k=theme??0;if(this.guns?.[k])return this.guns[k]
  const F=document.createElement('canvas'),c=F.getContext('2d'),ring=this.art('ip-seams'),im=this.art('shooter');F.width=82;F.height=192
  if(!ring.naturalWidth||!im.naturalWidth)return F
  for(const i of [0,1,2]){c.drawImage(ring,0,14*k,82,14,0,64*i+1,82,14);c.drawImage(im,0,64*i,63,64,10,64*i+3,63,64)}
  (this.guns??={})[k]=F;return F
 }
 // the words of one layer, drawn by engine/texts.js
 words(s,...layers){this.pen.reset();for(const l of layers)for(const w of s.texts)if(w.layer===l)w.draw(this.pen)}
 spin(w){
  const c=this.c,A=n=>this.art(n),im=A('spinner');if(!im.naturalWidth)return
  const x=400-im.naturalWidth/2,y=300-im.naturalHeight/2;c.fillStyle='#08041caa';c.fillRect(0,0,800,600);this.put(im,x,y)
  if(!w.done||Math.floor(w.done/20)%2){const [n,u,v]=[['randomon',75,19],['haton',19,76],['tripleon',72,212],['haton',206,76]][w.quarter];this.put(A(n),x+u,y+v)}
  const a=A('arrow');if(a.naturalWidth){c.save();c.translate(x+130+44,y+91+84);c.rotate(-w.angle);c.drawImage(a,-44,-84);c.restore()}
 }
 // a window of engine/dialog.js, drawn from its own corner, then its buttons
 window(w){const c=this.c,g=this.pen.reset();c.save();c.translate(w.x,w.y);w.draw(g);c.restore();for(const b of w.buttons)b.draw(g.reset())}
}
scope.NightsView=View
})(globalThis)
