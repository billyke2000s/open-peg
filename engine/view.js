// Draws the 800 x 600 Peggle Nights screen with the player's own extracted art.
// Positions come from the drawing code listed in docs/nights-spec/screen.md.
;(function(scope){
'use strict'
const BX=75,BY=40,ROW={1:0,2:1,3:2,4:3}
// picture, frames and ticks for each frame of the ring that a hit peg gives off (0049e0b0 and resources.xml)
const PULSE={1:['pulse_normal',13,2],2:['pulse_goal',26,2],3:['pulse_score',21,3],4:['pulse_powerup',19,3]}
const COLOURS=['#ff3030','#ff9a20','#ffe83a','#4dff4d','#40c8ff','#5a6bff','#c050ff','#ff60d0']
class View{
 constructor(canvas,folder){
  this.canvas=canvas;this.c=canvas.getContext('2d');this.folder=folder;this.images={};this.frames={};this.texts=[];this.effects=[];this.confetti=[]
  for(const n of 'ballpeg brick ball hat magichat fireball spookball ballback rglass plunger feverbars feverbarlites counter lprogressbar lptop lpbottom scorehilight oldball fbfreeball ballotron fevermeter lwindow rwindow shooterorb shooter boltstrike3 bonus10000 bonus50000 bonus100000 bonus5000 bonus25000 pegshadow ballshadow pegglow flower guiderect guidearrow guidehit spaceburst pulse_normal pulse_goal pulse_score pulse_powerup uef rainbowchaser feverscore feverscoretop feverglowstar feverstar feverstar-green feverstar-blue streak spacestar fireballfire coinheads cointails coinhilight spinner arrow haton tripleon randomon extraon ip-b ip-blc ip-brc ip-l1 ip-l2 ip-r1 ip-r2 ip-tl1 ip-tl2 ip-tr1 ip-tr2 ip-tlc ip-trc ip-shooterbacks ip-banners'.split(' '))this.image('art/'+n+'.png')
  for(const f of Object.values(window.nightsFonts||{}))for(const l of f.layers)this.art(l.image)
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
  this.background=this.image(name+'.jpg');this.texts=[];this.effects=[];this.confetti=[];this.letters=[];this.finale=null;this.sparks=[];this.flash=null;this.zoom={size:0,hold:-1,grow:false,x:400,y:300};this.shake=0;this.bodies=board.world.bodies
  for(const b of this.bodies)if(b.data.image)this.art('level-'+b.data.image)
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
  return {at,show,balls:g.balllist.filter(b=>!b.wait).map(b=>({x:b.x-((b.x-(b.px??b.x))*back),y:b.y-((b.y-(b.py??b.y))*back),fire:b.fire,spooky:b.spooky,hat:b.hat?[b.hat.x,b.hat.y]:null})),
   angle:g.angle,state:g.state,ticks:g.ticks,time:g.time,fever:g.fever,left:g.left,started:g.started,score:g.panel.slice(),tube:{rest:g.tube.rest(),y:g.tube.balls.slice(0,25).map(b=>Math.trunc(b[0]))},loading:g.loading,coin:g.coin&&{...g.coin},count:g.balls.slice(),player:g.player,duel:g.duel,
   sum:g.sum,hits:g.hits,shot:g.shotTotal,powers:{...g.power},hat:g.hat,triple:g.triple,master:g.o.masters[g.player],slow:g.speed,
   wheel:g.wheel?{angle:g.wheel.angle,done:g.wheel.done,prize:g.wheel.prize,quarter:g.wheel.quarter()}:null,texts:this.texts.map(t=>({...t})),effects:this.effects.map(e=>({...e})),confetti:this.confetti.map(p=>({...p})),flash:this.flash&&{...this.flash},zoom:{...this.zoom},shake:this.shake,letters:this.letters.map(l=>({...l})),finale:this.finale}
 }
 event(e){
  if(e.type==='peg'||e.type==='ring')this.effects.push({type:'pulse',x:e.x,y:e.y,colour:e.colour,age:0,life:PULSE[e.colour][1]*PULSE[e.colour][2]})
  if(e.type==='extreme'||e.type==='ultra')this.banner(e.type==='ultra'||e.ultra)
  else if(e.type==='count')this.finale=0
  if(e.type==='flash')this.flash={colour:e.colour,left:e.times*50-1}
  else if(e.type==='zoom')this.zoom.grow=true
  if(e.type==='bolt')this.shake=40
  else if(e.type==='shake')this.shake=Math.max(this.shake,e.ticks)
  else if(e.type==='extreme'){this.shake=20;const b=this.lastPeg||{x:325,y:300};this.burst(b.x,b.y,80,150,2)}
  else if(e.type==='peg'){this.lastPeg=e;if(e.fever)this.burst(e.x,e.y,20,20,1)}
  else if(e.type==='fever')this.firework(e.x,e.y,e.value>50000?2:e.value>10000?1:0)
  else if(e.type==='fire')this.dirt(e.x,e.y)
  if(e.type==='text'){
   const old=e.key&&this.texts.find(t=>t.key===e.key);if(old&&!old.leaving){old.text=e.text;return}
   this.texts.push({font:'small',colour:'#ffff00',wait:0,life:100,rise:-.1,fade:0,...e,age:-(e.wait||0)})
  }
  else if(e.type==='peg'){
   const b=this.bodies.find(b=>b.x===e.x&&b.y===e.y)
   this.texts.push({text:e.value.toLocaleString('en-GB'),x:e.x,y:e.y+(b?.radius||0),colour:'#ffff00',top:true,age:0,life:50,rise:0,fade:10,...e.fever?{font:'text',sizes:[[0,.2],[10,1.6],[12,1.3]]}:{font:'small'}})
  }
  else if(e.type==='turn')this.texts=this.texts.filter(t=>!t.key||t.leaving)
  // the total and the style points stay for `hold` ticks, then shrink into the score window in 10; the words above them just end
  else if(e.type==='fly'){for(const t of this.texts)if(t.key&&!t.leaving){
   const at=Math.max(0,t.age)+e.hold-(t.key==='styles'?20:0);t.leaving=true;t.life=at
   if(t.key!=='sum'){t.fly=[e.player?530:170,-60,t.x,t.y,at];t.life=at+10}
  }}
  else if(['blast','bolt','portal','flower'].includes(e.type))this.effects.push({...e,age:-(e.wait||0),life:{blast:40,bolt:45,portal:25,flower:100}[e.type]})
  else if(e.type==='extreme')this.confetti=Array.from({length:70},()=>({x:Math.random()*650,y:-Math.random()*560,vx:Math.random()-.5,vy:1+Math.random()*2,kind:Math.floor(Math.random()*4),size:20+10*Math.floor(Math.random()*3),s:Math.random()*6}))
 }
 tick(){
  for(const t of this.texts){
   if(++t.age<0)continue
   const f=t.fly;if(f&&t.age>f[4]){const q=Math.min(1,(t.age-f[4])/10);t.x=f[2]+(f[0]-f[2])*q;t.y=f[3]+(f[1]-f[3])*q;t.sizes=[[0,1-.5*q]]}else if(!f)t.y+=t.rise
  }
  this.texts=this.texts.filter(t=>t.age<t.life)
  for(const e of this.effects)e.age++
  for(const p of this.sparks)if(++p.age>0){p.x+=p.vx;p.y+=p.vy;p.vy+=p.g}
  if(this.sparks.length)this.sparks=this.sparks.filter(p=>p.age<p.life&&p.y<620)
  this.effects=this.effects.filter(e=>e.age<e.life)
  for(const l of this.letters)if(++l.age===15&&l.land)this.shake=Math.max(this.shake,10)
  this.letters=this.letters.filter(l=>l.age<l.life);if(this.finale!==null)this.finale++
  for(const p of this.confetti){p.x+=p.vx+Math.sin(p.s+=.05)*.6;p.y+=p.vy;if(p.y>570)p.y=-10}
 }
 // ---- sparks, from 0045db10, 0045dda0, 0045e030 and 0045e900. They are drawn live but left out of replays. ----
 spark(o){if(this.sparks.length<1500)this.sparks.push({age:0,g:.05,...o})}
 burst(x,y,streaks,dots,power){
  const R=Math.random
  for(let i=0;i<streaks;i++){const a=R()*7,v=.75*power+R()*1.25*power,d=R()*10;this.spark({kind:'streak',x:x+d*Math.cos(a),y:y+d*Math.sin(a),vx:v*Math.cos(a),vy:v*Math.sin(a)-1,life:45,colour:COLOURS[Math.floor(R()*COLOURS.length)]})}
  for(let i=0;i<dots;i++){const a=R()*7,v=.1+R()*2*power,d=R()*20;this.spark({kind:'dot',x:x+d*Math.cos(a),y:y+d*Math.sin(a),vx:v*Math.cos(a),vy:v*Math.sin(a)-1,life:33+R()*45,colour:COLOURS[Math.floor(R()*COLOURS.length)]})}
 }
 firework(x,y,size){
  const R=Math.random,f=[.7,.8,1][size],colours=[['#0066ff','#4444ff','#8888ff'],['#00ff00','#bbff00','#0044ff'],['#ff2200','#cc5515','#88aa30']][size]
  for(let i=0;i<[160,240,300][size];i++){const a=R()*Math.PI,v=f*7+R()*2-1;this.spark({kind:i%2?'dot':'streak',x:x+60*Math.cos(a),y,vx:v*Math.cos(a)*(.3+R()*.7),vy:-v*Math.sin(a),g:i%2?.075:.05,age:-Math.floor(R()*30),life:70+R()*60,colour:R()<.25?'#ffffff':colours[i%3]})}
 }
 dirt(x,y){
  const R=Math.random
  for(let i=0;i<40;i++){const a=-R()*Math.PI,v=2+R()*1.5;this.spark({kind:'streak',x:x+R()*10-5,y:y+R()*10-5,vx:v*Math.cos(a),vy:v*Math.sin(a)*.6,g:.1,life:5+R()*30,colour:'#994411'})}
 }
 trails(g){ // behind a ball in Fever, a Spooky Ball and a Fireball
  if(g.state!=='shot')return
  const R=Math.random
  for(const b of g.balllist){
   if(b.wait)continue
   if(b.spooky)for(let i=0;i<2;i++)this.spark({kind:'star',x:b.x+R()*12-6,y:b.y+R()*12-6,vx:R()*.4-.2,vy:R()*.4-.2,g:0,life:50,colour:'#ffffff'})
   if(b.fire&&g.time%3===0)this.spark({kind:'flame',x:b.x,y:b.y,vx:0,vy:-.3,g:0,life:60,turn:R()*7,colour:'#ffffff'})
   if(g.fever){const v=Math.hypot(b.vx,b.vy);b.run=(b.run||0)+v*(g.slow?g.slow.rate/1000:1);if(b.run>4){b.run%=4;const c=COLOURS[Math.floor(g.time/8)%COLOURS.length];this.spark({kind:'star',x:b.x,y:b.y,vx:0,vy:0,g:0,life:75,colour:c});this.spark({kind:'dot',x:b.x,y:b.y,vx:R()-.5,vy:R()-.5,life:50,colour:c})}}
  }
 }
 dust(){
  const c=this.c;if(!this.sparks.length)return
  c.save();c.globalCompositeOperation='lighter'
  for(const p of this.sparks){
   if(p.age<0)continue
   const left=Math.min(1,(p.life-p.age)/20);c.globalAlpha=Math.max(0,left)
   if(p.kind==='flame'){const im=this.art('fireballfire'),h=im.naturalHeight/30;c.globalAlpha=.8;c.save();c.globalCompositeOperation='source-over';c.translate(p.x,p.y);c.rotate(p.turn+p.age*.03);if(h)c.drawImage(im,0,Math.min(29,Math.floor(p.age/2))*h,im.naturalWidth,h,-14,-11,28,22);c.restore()}
   else if(p.kind==='streak'){const im=this.tint('streak',p.colour),v=Math.hypot(p.vx,p.vy),k=Math.min(1.5,.2+v*.2);c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(p.vy,p.vx)+Math.PI/2);c.drawImage(im,-1.6,-13*k,3.2,26*k);c.restore()}
   else{const im=this.tint('spacestar',p.colour),r=p.kind==='star'?12*left:6;c.drawImage(im,p.x-r,p.y-r,2*r,2*r)}
  }
  c.restore()
 }
 // camera zoom (0040d660): grows while one ball is in slow motion, holds 10 ticks, then falls back
 follow(g){
  const z=this.zoom,b=g.balllist[0];if(this.shake>0)this.shake--
  if(this.flash&&--this.flash.left<1)this.flash=null
  this.trails(g)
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
 line(font,text,colour){
  const F=(window.nightsFonts||{})[font],key=font+colour+text;if(!F||F.layers.some(l=>!this.art(l.image).naturalWidth))return null
  const cache=this.lines??=new Map();if(cache.has(key))return cache.get(key)
  const c0=colour.match(/\w\w/g).map(h=>parseInt(h,16)/255),out=[];let wide=0,top=1e9,low=-1e9,left=0
  for(const l of F.layers){
   const m=l.mult,a=l.add,rgb=[0,1,2].map(i=>Math.round(255*Math.min(1,c0[i]*m[i]+a[i]))),im=this.tint(l.image,'rgb('+rgb+')',true);let x=0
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
 wide(font,text){return this.line(font,text,'#ffffff')?.wide||text.length*8}
 write(font,text,x,y,o={}){
  const l=this.line(font,text,o.colour||'#ffffff')
  if(!l)return this.say(text,x,y,{label:12,turns:12,small:14,score:18,balls:32,big:27}[font]||19,{colour:o.colour,align:o.align})
  this.c.drawImage(l.pic,x+l.left-(o.align==='center'?l.wide/2:o.align==='right'?l.wide:0),o.from==='top'?y:o.from==='middle'?y-l.high/2:y+l.top)
 }
 // inner points run one way and outer points the other; a flat inner side has only two, so spread them out
 strip(b){
  if(b.strip)return b.strip
  const p=b.pts.slice(0,-1),few=[1,2,5].includes(b.data.type)?2:(b.data.subdiv??2)+2,inner=p.slice(0,few).reverse(),outer=p.slice(few),n=Math.max(inner.length,outer.length)
  const spread=l=>l.length===n?l:Array.from({length:n},(_,i)=>{const t=i/(n-1)*(l.length-1),j=Math.min(l.length-2,Math.floor(t)),f=t-j;return [l[j][0]+(l[j+1][0]-l[j][0])*f,l[j][1]+(l[j+1][1]-l[j][1])*f]})
  return b.strip=[spread(inner),spread(outer)]
 }
 brick(b,row){ // drawn once for each colour, then reused
  const im=this.art('brick');if(!im.naturalWidth)return
  const R=Math.ceil(Math.max(...b.pts.map(p=>Math.hypot(p[0],p[1]))))+2,q=3
  let pic=(b.pics??={})[row]
  if(!pic){
   pic=b.pics[row]=document.createElement('canvas');pic.width=pic.height=2*R*q
   const c=pic.getContext('2d'),[inner,outer]=this.strip(b),n=inner.length,w=32/(n-1);c.scale(q,q);c.translate(R,R)
   const area=(...p)=>{c.beginPath();for(const [x,y] of p)c.lineTo(x,y);c.closePath();c.clip()},on=(p,r)=>[r[0]+(r[0]-p[0])*.06,r[1]+(r[1]-p[1])*.06]
   for(let i=0;i<n-1;i++){
    const u=i*w,A=outer[i],B=outer[i+1],C=inner[i+1],D=inner[i],more=i<n-2,e=more?w*.06:0,B2=more?on(A,B):B,C2=more?on(D,C):C // reach a little into the next piece to hide the joint
    c.save();area(A,B2,C2,D)
    c.save();c.transform((C[0]-D[0])/w,(C[1]-D[1])/w,(C[0]-B[0])/20,(C[1]-B[1])/20,B[0]-(C[0]-D[0]),B[1]-(C[1]-D[1]));c.drawImage(im,u,row*20,w+e,20,0,0,w+e,20);c.restore()
    area(A,B2,D);c.transform((B[0]-A[0])/w,(B[1]-A[1])/w,(D[0]-A[0])/20,(D[1]-A[1])/20,A[0],A[1]);c.drawImage(im,u,row*20,w+e,20,0,0,w+e,20);c.restore()
   }
  }
  this.c.drawImage(pic,-R,-R,2*R,2*R)
 }
 body(s,i){
  const v=s.show[i];if(!v)return
  const b=this.bodies[i],c=this.c,o=b.data,x=s.at[3*i],y=s.at[3*i+1],a=s.at[3*i+2]
  c.save();c.translate(x,y);c.rotate(-a)
  if(o.image){
   const im=this.art('level-'+o.image);c.translate(o.imagedx||0,o.imagedy||0);if(o.imagerot)c.rotate(-o.imagerot);if(o.imagemirror)c.scale(-1,1)
   if(im.naturalWidth)c.drawImage(im,-im.naturalWidth/2,-im.naturalHeight/2)
   if(b.peg&&v>4){c.globalCompositeOperation='lighter';c.globalAlpha=.5;if(im.naturalWidth)c.drawImage(im,-im.naturalWidth/2,-im.naturalHeight/2)}
  }else if(b.peg){
   this.piece(b,v-1)
   const f=s.flash&&v<5&&v-1===ROW[s.flash.colour]?s.flash.left%50:0   // 10 ticks dark, 20 up to the lit picture, 20 back
   if(f>10){c.globalAlpha=f<=30?(f-10)/20:(50-f)/20;this.piece(b,v+3)}
  }
  else{c.beginPath();for(const [u,w] of b.pts)c.lineTo(u,w);c.closePath();c.fillStyle='#'+(o.solidcolor>>>0&0xffffff).toString(16).padStart(6,'0');c.fill()}
  c.restore()
 }
 piece(b,row){b.kind==='brick'?this.brick(b,row):this.c.drawImage(this.art('ballpeg'),0,row*20,20,20,-10,-10,20,20)}
 // shadows lie 3 left and 3 down; hit pegs other than blue glow (0049e5d0)
 under(s){
  const c=this.c,shadow=this.art('pegshadow'),glow=this.art('pegglow')
  for(const i of this.order[1]){
   const v=s.show[i],b=this.bodies[i];if(!v||!b.peg||b.data.image)continue
   const x=s.at[3*i],y=s.at[3*i+1]
   if(b.data.drawshadow){
    if(b.kind!=='brick'){c.globalAlpha=.565;this.put(shadow,x-14,y-8)}
    else{c.save();c.globalAlpha=.565;c.translate(x-3,y+3);c.rotate(-s.at[3*i+2]);c.beginPath();for(const [u,w] of b.pts)c.lineTo(u,w);c.closePath();c.fillStyle='#000';c.fill();c.restore()}
   }
   if(v>5){
    c.save();c.globalCompositeOperation='lighter'
    if(b.kind!=='brick'){c.globalAlpha=v===6?.5:.62;this.put(glow,x-24,y-24)}
    else{c.translate(x,y);c.rotate(-s.at[3*i+2]);c.beginPath();for(const [u,w] of b.pts)c.lineTo(u,w);c.closePath();c.strokeStyle=c.fillStyle=['','#ff8800','#ff00ff','#00ff00'][v-5];c.lineJoin='round';for(const w of [14,9,5]){c.globalAlpha=.16;c.lineWidth=w;c.stroke()}}
    c.restore()
   }
   c.globalAlpha=1
  }
 }
 ball(b,t){
  const c=this.c;c.globalAlpha=.565;this.put(this.art('ballshadow'),b.x-10,b.y-4);c.globalAlpha=1
  if(b.fire){const im=this.art('fireball');c.save();c.translate(b.x,b.y);c.rotate(t*.05);c.shadowColor='#ff7a18';c.shadowBlur=14*this.k;this.put(im,-12,-12);c.restore()}
  else if(b.spooky){const im=this.art('spookball');this.put(im,b.x-12.5,b.y-12)}
  else this.put(this.art('ball'),b.x-7,b.y-7)
  if(b.hat)this.put(this.art('magichat'),b.hat[0]-41,b.hat[1]-20-39)
 }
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
  this.under(s)
  for(const i of this.order[1])this.body(s,i)
  if(info.aim)this.aim(info.aim,info.guide,s.powers)
  if(info.live)this.dust()
  for(const b of s.balls)this.ball(b,s.time)
  for(const i of this.order[2])this.body(s,i)
  for(const i of this.order[3])this.body(s,i)
  this.extras(s,info);c.restore()
  if(s.fever){c.save();c.beginPath();c.rect(68,34,664,566);c.clip();c.translate(BX,BY);this.fever(s);c.restore()}   // not zoomed
  this.meters(s,info);c.drawImage(this.frame(info.theme),0,0);this.over(s,info)
  this.launcher(s,info)
  c.save();c.translate(BX,BY);if(s.coin)this.flipped(s.coin);this.words(s,info);c.restore()
  if(s.wheel)this.spin(s.wheel)
  if(info.banner)this.message(info.banner)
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
 extras(s,info){
  const c=this.c
  for(const e of s.effects){
   if(e.age<0)continue
   const q=e.age/e.life;c.save()
   if(e.type==='blast'){ // 200 units wide after 10 ticks, then a little more (00457960)
    const im=this.art('spaceburst'),r=200/128,k=e.age<10?1+e.age/10*(r-1):r+(e.age-10)*.01;c.globalAlpha=.8*Math.min(1,(e.life-e.age)/10)
    c.translate(e.x,e.y);c.scale(k,k);if(im.naturalWidth)c.drawImage(im,-64,-64)
   }
   else if(e.type==='pulse'){
    const [name,rows,delay]=PULSE[e.colour],im=this.art(name),w=im.naturalWidth,h=im.naturalHeight/rows;c.globalCompositeOperation='lighter';if(w)c.drawImage(im,0,Math.min(rows-1,Math.floor(e.age/delay))*h,w,h,e.x-w/2,e.y-h/2,w,h)
   }
   else if(e.type==='flower'){ // 0049e7f0: grows for 10 ticks, shrinks for 10, gone by 100
    const im=this.art('flower'),a=e.age,k=a<10?.5+a*.15:a<20?1+(20-a)/10:1;c.globalAlpha=a>80?(100-a)/20:1;c.translate(e.x,e.y);c.scale(k,k);if(im.naturalWidth)c.drawImage(im,-im.naturalWidth/2,-im.naturalHeight/2)
   }
   else if(e.type==='portal'){c.globalAlpha=1-q;c.strokeStyle='#b0f0ff';c.lineWidth=3;for(const [x,y] of [[e.x,e.y],[e.tx,e.ty]]){c.beginPath();c.arc(x,y,24*(1-q)+3,0,7);c.stroke()}}
   else if(e.type==='bolt'){
    // the beam is five lightning pictures repeated from the peg to its target below the board (00455ff0)
    const im=this.art('boltstrike3'),[X,Y]=e.from,dx=e.target.x-X,dy=e.target.y-Y,far=Math.hypot(dx,dy)||1,n=Math.max(1,Math.ceil(far/150)),w=im.naturalWidth/5
    c.globalAlpha=1-q;if(w){c.save();c.translate(X,Y);c.rotate(Math.atan2(dy,dx)-Math.PI/2);for(let i=0;i<n;i++)c.drawImage(im,Math.floor((e.age/3+i*2)%5)*w,0,w,im.naturalHeight,-w/2,i*far/n,w,far/n);c.restore()}
    c.strokeStyle='#cfe8ff';c.shadowColor='#3f6bff';c.shadowBlur=12*this.k;c.lineWidth=1.5;let [x,y]=e.from
    for(const [u,v] of e.to){c.beginPath();c.moveTo(x,y);for(let i=1;i<5;i++)c.lineTo(x+(u-x)*i/5+(Math.random()-.5)*12,y+(v-y)*i/5+(Math.random()-.5)*12);c.lineTo(u,v);c.stroke();x=u;y=v}
   }
   c.restore()
  }
  for(const p of s.confetti){const im=this.art(['feverglowstar','feverstar','feverstar-green','feverstar-blue'][p.kind]);if(im.naturalWidth){c.save();if(!p.kind)c.globalCompositeOperation='lighter';c.translate(p.x,p.y);c.rotate(p.s);c.drawImage(im,-p.size/2,-p.size/2,p.size,p.size);c.restore()}}
  if(s.fever)for(const i of this.order[1].concat(this.order[2])){const b=this.bodies[i];if(b.id==='fever'&&b.kind==='hole'&&s.show[i]){
   const v=info.full?100000:b.data.score/(s.duel?2:1),im=this.art('bonus'+v);if(im.naturalWidth)this.cell(im,1,2,0,(Math.floor(s.time/15)+b.data.subid)%2,s.at[3*i]-im.naturalWidth/2,s.at[3*i+1]-im.naturalHeight/2-4)}}
 }
 // "ULTRA" lands letter by letter, "EXTREME" slides in from the left and "FEVER" from the right (0045d6c0, 0045c1e0)
 banner(ultra){
  this.letters=[];let wait=10
  ;['ultra','extreme','fever'].forEach((word,row)=>{
   if(!row&&!ultra)return
   const step=78+[-3,0,3][row],life=300-(wait-10);let x=325-word.length*step/2+step/2
   for(const ch of word){this.letters.push({row:'ultraexmfv'.indexOf(ch),x,y:94+(ultra?row:row-1)*88,from:row?row===1?-500:500:0,slide:row===1?20:10,land:!row,age:-wait,life:300-wait});x+=step;if(!row)wait+=20}
   wait+=15
  })
 }
 fever(s){
  const c=this.c,w=s.finale
  if(w!==null&&w!==undefined){
   const im=this.art('rainbowchaser'),title=this.art('feverscore'),top=this.art('feverscoretop'),n=126
   if(im.naturalWidth){ // two half rings of light round (325, 500), 100 thick, put together on the side so the joints do not show
    const R=this.rings??=Object.assign(document.createElement('canvas'),{width:840,height:420}),g=R.getContext('2d'),u=Math.floor(w/2)%im.naturalWidth;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,840,420)
    for(let i=0;i<Math.min(n,w);i++)for(const r of [370,270]){
     const a=Math.PI-(i+.5)*Math.PI/n,len=(r+50)*Math.PI/n+1.5;g.setTransform(1,0,0,1,420+Math.cos(a)*r,420-Math.sin(a)*r);g.rotate(Math.PI/2-a);g.drawImage(im,u,0,1,im.naturalHeight,-len/2,-50,len,100)
    }
    c.globalAlpha=.55;c.drawImage(R,-95,80);c.globalAlpha=1
   }
   if(title.naturalWidth){const k=Math.min(1,w/20);c.save();c.translate(325,168);c.rotate((1-k)*Math.PI);c.scale(k||.01,k||.01);c.globalCompositeOperation='lighter';c.drawImage(title,-219,-68);c.globalCompositeOperation='source-over';c.drawImage(top,-219,-68);c.restore()}
  }
  const im=this.art('uef');if(im.naturalWidth)for(const l of s.letters||[]){
   if(l.age<0)continue
   let x=l.x,y=l.y,k=l.land&&l.age<15?1+(15-l.age)*3/15:1
   if(l.age<l.slide)x+=l.from*(l.slide-l.age)/l.slide;if(l.age>l.life-10){const q=(l.age-l.life+10)/10;if(l.land)y-=200*q;else x+=l.from*q}
   c.drawImage(im,0,l.row*79,110,79,x-55*k,y-39.5*k,110*k,79*k)
  }
 }
 // the tube behind the glass (00465560)
 meters(s){
  const A=n=>this.art(n),{rest,y}=s.tube
  this.put(A('ballback'),24,180);this.put(A('plunger'),28,rest+17)
  for(const at of y)this.put(A('oldball'),30,at)
  this.put(A('rglass'),3,92)
 }
 // the "Total Miss!" coin (00456a40): it turns by getting narrower and wider, and its words light up when it has landed
 flipped(q){
  const c=this.c,left=250-q.age,a=q.age<10?q.age/10:left<20?left/20:1,down=q.angle<0,lost=!q.win
  const im=this.art((down?lost:Math.trunc((q.angle+90)/180)%2)?'cointails':'coinheads'),k=down?1:Math.abs(Math.cos(q.angle*Math.PI/180))
  if(im.naturalWidth){
   c.save();c.translate(325,280);c.fillStyle='#000';c.globalAlpha=a*60/255;c.beginPath();c.ellipse(-20,15,97*k,97,0,0,7);c.fill()
   c.globalAlpha=a;c.scale(k,1);c.drawImage(im,-100,-100)
   const lit=q.age+q.angle;if(down&&lit<90&&Math.floor(lit/15)%2===0)this.cell(this.art('coinhilight'),1,2,0,+lost,-67,13)
   c.restore()
  }
  const words=q.age>100?(left-140)/10:a
  if(words>0){c.save();c.globalAlpha=words;this.write('warm','Total Miss!',325,180,{colour:'#ffff00',align:'center'});c.restore()}
 }
 over(s){
  const c=this.c,A=n=>this.art(n),got=Math.max(0,s.started-s.left),full=Math.min(25,Math.round(got*25/Math.max(1,s.started)))
  for(let i=0;i<full;i++)this.put(A(i===0?'lpbottom':i===24?'lptop':'lprogressbar'),737,509-14*i)
  ;[[371,10],[301,15],[244,19],[203,22]].forEach(([y,need],i)=>{
   this.cell(A('feverbars'),1,4,0,i,734,y)
   const next=[15,19,22,99][i],on=got>=need-(25-s.started)&&(got>=next-(25-s.started)||Math.floor(s.time/15)%2===0);if(on)this.cell(A('feverbarlites'),1,4,0,i,746,y+2)
  })
  this.write('balls',String(s.count[s.player]),39,140,{align:'center'})
 }
 launcher(s,info){
  const c=this.c,A=n=>this.art(n)
  this.cell(A('ip-shooterbacks'),1,11,0,info.theme,333,25)
  const turns=s.powers[s.master]||0
  this.cell(A('ip-banners'),2,11,!s.fever&&turns>0&&Math.floor(s.time/20)%2===0?1:0,info.theme,343,1)
  if(turns>0&&turns<100){this.put(A('counter'),382,17);this.write('turns',String(turns),400,32,{align:'center'})}
  const frame=s.state==='zen'?1:s.state==='shot'&&s.ticks<4?2:0,im=A('shooter')
  c.save();c.translate(400,70);c.rotate(-s.angle-Math.PI/2);c.translate(0,72);if(im.naturalWidth)this.cell(im,1,3,0,frame,-im.naturalWidth/2,-im.naturalHeight/6);c.restore()
  if((s.state==='aim'&&s.loading!==1||s.state==='zen')&&s.count[s.player]>0){
   const m=scope.NightsPhysics.muzzle(s.angle);this.ball({x:m.x+BX,y:m.y+BY,fire:s.powers.Fireball>0,spooky:s.powers.SpookyBall>0,hat:s.hat?[m.x+BX,m.y+BY]:null},s.time)
  }
  if(info.portrait?.naturalWidth){c.save();c.beginPath();c.arc(400,70,34,0,7);c.clip();c.drawImage(info.portrait,366,36,68,68);c.restore()}
  // the left window is 380 further left; long numbers and labels start 5 further out (00463e90, 00463f10)
  const f=n=>n.toLocaleString('en-GB'),label=(t,left,y)=>this.write('label',t,(this.wide('label',t)>75?502:508)-(left?380:0),y),score=(n,left)=>this.write('score',f(n),(this.wide('score',f(n))>100?675:670)-(left?377:0),28,{align:'right'})
  if(s.duel){
   this.put(A('scorehilight'),s.player?492:113,2)
   label(info.names[0],true,20);score(s.score[0],true);label(info.names[1],false,20);score(s.score[1],false)
   const left=n=>n===1?'Last Ball':'Balls '+n;label(left(s.count[0]),true,35);label(left(s.count[1]),false,35)
  }else{
   label(info.left,true,20);label('Score',true,35);score(s.score[0],true)
   info.right.forEach(([t,n],i)=>{label(t,false,i?35:20);if(n)this.write('label',n,678,i?35:20,{align:'right'})})
  }
 }
 words(s){
  const c=this.c
  for(const t of s.texts){
   if(t.age<0)continue
   c.save();c.globalAlpha=t.fade&&t.age>t.life-t.fade?Math.max(0,(t.life-t.age)/t.fade):1
   let k=1;const z=t.sizes;if(z){k=z.at(-1)[1];for(let i=1;i<z.length;i++)if(t.age<z[i][0]){const q=(t.age-z[i-1][0])/(z[i][0]-z[i-1][0]);k=z[i-1][1]+(z[i][1]-z[i-1][1])*q;break}}
   const w=this.wide(t.font,t.text)/2;c.translate(t.fly?t.x:Math.max(w+2,Math.min(648-w,t.x)),t.y);c.scale(k,k);this.write(t.font,t.text,0,0,{colour:t.colour||'#ffff00',align:'center',from:t.top?'top':'middle'})
   c.restore()
  }
 }
 spin(w){
  const c=this.c,A=n=>this.art(n),im=A('spinner');if(!im.naturalWidth)return
  const x=400-im.naturalWidth/2,y=300-im.naturalHeight/2;c.fillStyle='#08041caa';c.fillRect(0,0,800,600);this.put(im,x,y)
  if(!w.done||Math.floor(w.done/20)%2){const [n,u,v]=[['randomon',75,19],['haton',19,76],['tripleon',72,212],['haton',206,76]][w.quarter];this.put(A(n),x+u,y+v)}
  const a=A('arrow');if(a.naturalWidth){c.save();c.translate(x+130+44,y+91+84);c.rotate(-w.angle);c.drawImage(a,-44,-84);c.restore()}
 }
 message([big,small]){const c=this.c;c.fillStyle='#130b38d8';c.fillRect(75,235,650,130);this.write('warm',big,400,282,{align:'center',from:'middle'});this.write('text',small.replaceAll('•','-'),400,330,{align:'center',from:'middle'})}
}
scope.NightsView=View
})(globalThis)
