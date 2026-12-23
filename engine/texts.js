// The words that float over the board: how they move, blink, fade, swing and are drawn, and the list that keeps them.
// Read from FloatingText (0045fe00 to 00461010) and FloatingTextMgr (004617d0 to 00461ab0), and compared with the original
// by tools/nights/compare_words.mjs. The board makes them (engine/game.js); a pen from engine/effects.js draws them.
;(function(scope){
'use strict'
const F=Math.fround,I=Math.trunc,TURN=F(2*Math.PI)
const SMALL=0x3b,TEXT=0xe,TEXT2=0xf,BIG=0x3c,WARM=0x3e,NEW=0x2f,BONK=0x32   // the game's own numbers for its fonts
// without a screen: every letter 7 wide, every line 30 high, as in the tests
const PLAIN={width:s=>7*s.length,metrics:()=>({ascent:24,height:30})}
// 0051cef0: ^RRGGBB^ changes the colour from there on, ^oldclr^ goes back, ^^ is the sign itself. Gives [words, colour before them]
const digit=c=>/[0-9a-fA-F]/.test(c)?parseInt(c,16):0
const pieces=s=>{
 const out=[['',null]];for(let i=0;i<s.length;i++){
  if(s[i]!=='^'){out.at(-1)[0]+=s[i];continue}
  if(s[i+1]==='^'){out.at(-1)[0]+='^';i++;continue}
  if(i>s.length-8)break
  const q=s.slice(i+1,i+7);out.push(['',q==='oldclr'?'old':[...q].reduce((n,c)=>(n<<4)+digit(c),0)&0xffffff]);i+=7
 }
 return out
}
class Words{
 constructor(ruler=PLAIN){
  Object.assign(this,{ruler,id:0,x:0,y:0,vx:0,vy:0,age:0,life:0,appear:0,vanish:0,blink:0,colour:0,shadow:0,font:0,layer:0,across:0,down:0,size:1,turn:0,spin:0,calm:0,
   panel:false,coded:false,arrow:0,from:0,to:0,above:0,lines:[],wide:0,high:0,sizes:[],places:[],follows:null,fx:0,fy:0,ink:{}})
 }
 set(text){
  this.ink={};this.coded||=text.includes('^');this.lines=text.split('\n')
  this.widths=this.lines.map(l=>this.coded?pieces(l).reduce((n,p)=>n+this.ruler.width(p[0],this.font),0):this.ruler.width(l,this.font));this.wide=Math.max(0,...this.widths)
  this.high=this.ruler.metrics(this.font).height*this.lines.length;return this
 }
 get text(){return this.lines.join('\n')}
 // from tick t on it has this size, growing or shrinking on the way there
 grow(t,k){k=F(k);this.sizes.push([t,k]);if(!t)this.size=k;return this}
 // a place to be at, `ticks` after the last one
 go(x,y,ticks){
  if(!this.places.length)this.places.push([this.x,this.y,this.age<=0?0:this.age])
  this.places.push([F(x),F(y),Math.max(this.places.at(-1)[2],this.age)+ticks]);return this
 }
 stay(ticks){
  if(!this.places.length)this.places.push([this.x,this.y,this.age<=0?0:this.age])
  const p=this.places.at(-1);return this.go(I(p[0]),I(p[1]),ticks)
 }
 follow(o){this.follows=o;if(o){this.fx=F(o.x);this.fy=F(o.y)}return this}
 tick(){
  if(++this.age<0)return true
  if(this.age>this.life&&this.life)return false
  const o=this.follows;if(o){this.x=F(F(o.x)-this.fx+this.x);this.y=F(F(o.y)-this.fy+this.y);this.fx=F(o.x);this.fy=F(o.y)}
  if(this.blink)this.blink--
  if(this.sizes.length)this.resize()
  if(this.age<this.calm||this.turn)this.swing()
  if(this.places.length>1)this.travel();else{this.x=F(this.vx+this.x);this.y=F(this.vy+this.y)}
  return true
 }
 resize(){
  let was=0,k=1
  for(const [t,to] of this.sizes){
   if(this.age<t){if(t>was){const p=(this.age-was)/(t-was);this.size=F(p*to+(1-p)*k)}return}
   was=t;k=to
  }
  this.size=k
 }
 swing(){
  const a=this.spin+this.turn;this.turn=F(a)
  if(this.spin>0){if(a>TURN)this.turn=this.age<this.calm?F(a-TURN):0}
  else if(a<0)this.turn=this.age>=this.calm?0:F(a+TURN)
 }
 travel(){
  const P=this.places;let i=1
  for(;i<P.length&&this.age>P[i][2];i++);
  if(i<P.length){
   const a=P[i-1],b=P[i],from=i>1?a[2]:0,d=b[2]-from
   if(d>0){
    if(a[0]===b[0]&&a[1]===b[1]){this.x=b[0];this.y=b[1]}
    else{const p=(this.age-from)/d;this.x=F(b[0]*p+a[0]*(1-p));this.y=F((1-p)*a[1]+p*b[1])}
   }
  }else{this.x=F(this.vx+this.x);this.y=F(this.vy+this.y)}
 }
 draw(g){
  if(this.age<0||this.blink&&I(this.blink/30)%2===0)return
  let a=255
  if(this.appear>0&&this.age<this.appear)a=I(this.age*255/this.appear)
  else if(this.vanish>0&&this.age>this.life-this.vanish){a=I((this.life-this.vanish-this.age)*255/this.vanish)+255;if(a<=0)return;a=Math.min(255,a)}
  if(this.size===1&&this.turn===0&&!this.ink.pic)return this.write(g,a)
  this.ink.pic??=this.paint(g);const pic=this.ink.pic
  const t=new scope.NightsEffects.Shape(),[w,h]=[I(pic.w/2),I(pic.h/2)]
  if(this.size!==1)t.scale(this.size)
  if(this.turn!==0&&(g.solid||this.size===1))t.turn(this.turn)
  const x=this.across===-1?F(w+this.x):this.across===1?F(this.x-w):this.x,y=this.down===-1?F(h+this.y):this.down===1?F(this.y-h):this.y
  if(a!==255)g.tint(1).colour(0xffffff,a)
  g.shape(pic,t,x,y);g.tint(0)
 }
 // the words as a picture, for drawing them in another size
 paint(g){
  const h=this.high+5,W=this.wide+5,H=h&1?h+1:h,keep={...this}
  Object.assign(this,{x:this.across===0?I(W/2):this.across===1?W:0,y:I(H/2),blink:0,down:0,appear:0,size:1,turn:0})
  const pic=g.device.picture(W,H,p=>this.draw(p));Object.assign(this,keep);return pic
 }
 write(g,a){
  const {ascent,height}=this.ruler.metrics(this.font);let y=F(ascent+this.y);if(!this.down)y=F(y-I(this.high/2))
  const top=I(y),left=I(this.across===0?this.x-I(this.wide/2):this.across===1?this.x-this.wide:this.x)
  if(this.panel){g.colour(0,I(a*100/255)).tint(1);g.box('DLG_TEXTRECT',left-5-2,I(y-5-ascent)-2,this.wide+10+4,this.high+5+4);g.tint(0)}
  let colour=this.colour;g.font=this.font
  this.lines.forEach((l,i)=>{
   const x=this.across===0?F(this.x-I(this.widths[i]/2)):this.across===1?F(this.x-this.widths[i]):this.x
   if(this.shadow){g.colour(this.shadow,a);this.coded?this.codes(g,l,I(x+2),I(y+2)):g.text(l,I(x+2),I(y+2))}
   g.colour(colour,a);if(this.coded)colour=this.codes(g,l,I(x),I(y),this.colour);else g.text(l,I(x),I(y))
   y=F(y+height)
  })
  if(!this.arrow)return
  if(a!==255)g.tint(1).colour(0xffffff,a)
  const base=top-ascent
  if(this.arrow===1)g.pic('TIPARROW',left-30,base-15,g.cel('TIPARROW',0))
  else if(this.arrow===2)g.pic('TIPARROW',left-30,this.high+base-15,g.cel('TIPARROW',1))
  else if(this.arrow===3){
   const from=this.lines.length&&!this.across?I(this.x-I(this.widths[0]/2)):left,d=this.to-this.from
   g.shape('CURSOR_POINTER',new scope.NightsEffects.Shape(),I(Math.sin(F(this.age*.015-1.5708))*d*.5+(I(d/2)+this.from))+from,this.above+base)
  }
  g.tint(0)
 }
 codes(g,line,x,y,first=g.rgba[0]<<16|g.rgba[1]<<8|g.rgba[2]){
  let now=g.rgba[0]<<16|g.rgba[1]<<8|g.rgba[2];const a=g.rgba[3]
  for(const [s,c] of pieces(line)){if(c!==null){now=c==='old'?first&0xffffff:c;g.colour(now,a)}g.text(s,x,y);x+=this.ruler.width(s,this.font)}
  return now
 }
}
class List{
 constructor(ruler){this.ruler=ruler||PLAIN;this.all=[];this.last=0}
 // 00468dd0: yellow, drifting up, gone after 100 ticks unless the maker says otherwise
 add(text,x,y,font=SMALL,o={}){
  const w=new Words(this.ruler);w.id=++this.last;this.all.push(w)
  Object.assign(w,{font,x:F(x),y:F(y),colour:0xffff00,vy:F(-.1),life:100,layer:1});for(const [k,v] of Object.entries(o))w[k]=['vx','vy','spin'].includes(k)?F(v):v
  w.set(text)
  return w
 }
 copy(){return this.all.map(w=>Object.assign(Object.create(Words.prototype),w))}
 find(id){return id&&this.all.find(w=>w.id===id)||null}
 remove(id){this.all=this.all.filter(w=>w.id!==id)}
 tick(){this.all=this.all.filter(w=>w.tick())}
 draw(g,layer){for(const w of this.all)if(w.layer===layer)w.draw(g)}
}
scope.NightsTexts={Words,List,SMALL,TEXT,TEXT2,BIG,WARM,NEW,BONK}
})(globalThis)
