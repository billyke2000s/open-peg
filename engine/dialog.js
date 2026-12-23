// The game's windows: the frame that hangs from a chain and slides in, its buttons, and the window at the end of a level.
// Read from Dialog (004f2310 to 004f3160), ThunderDialog (004cd140 to 004cd7d0), ThunderButton (004cc340 to 004cc5a0) and
// EndLevelDialog (004b15d0 to 004b4a40), and compared with the original by tools/nights/compare_endlevel.mjs.
;(function(scope){
'use strict'
const I=Math.trunc,num=n=>n.toLocaleString('en-US')
const TEXT=0xe,PLAIN=0x27,BIG=0x3c,TITLE=0x3d,LINES=0x3f,LINE12='OVERLOAD12OUTLINE',LINE16='OVERLOAD16OUTLINE',MONO='OVERLOADMONO12',BUTTON='BUTTON'
const metrics=(g,f)=>g.device.metrics(f),wide=(g,t,f=g.font)=>g.device.width(t,f)
// ---- words with colours inside (0051cef0): ^RRGGBB^ changes the colour, ^oldclr^ goes back, ^^ is the sign itself ----
const digit=c=>/[0-9a-fA-F]/.test(c)?parseInt(c,16):0
function pieces(s){
 const out=[['',null]];for(let i=0;i<s.length;i++){
  if(s[i]!=='^'){out.at(-1)[0]+=s[i];continue}
  if(s[i+1]==='^'){out.at(-1)[0]+='^';i++;continue}
  if(i>s.length-8)break
  const q=s.slice(i+1,i+7);out.push(['',q[0]==='o'&&q==='oldclr'?'old':[...q].reduce((n,c)=>(n<<4)+digit(c),0)&0xffffff]);i+=7
 }
 return out
}
function say(g,s,x,y,{width=-1,side=-1,old=g.rgba.slice(0,3)}={}){ // side: -1 left, 0 middle, 1 right
 const parts=pieces(s),size=()=>parts.reduce((n,[t])=>n+wide(g,t),0)
 if(side>=0)x+=side?width-size():I((width-size())/2)
 for(const [t,colour] of parts){
  if(colour!==null){const [r,q,b]=colour==='old'?old:[colour>>16&255,colour>>8&255,colour&255];g.rgba=[r,q,b,g.rgba[3]]}
  g.text(t,x,y);x+=wide(g,t)
 }
}
const centre=(g,s,y,w)=>g.text(s,I((w-wide(g,s))/2),y)   // 004eb370
// 0051d310: breaks text into lines of width w. Gives the height
function wrap(g,s,[x,y,w],gap=metrics(g,g.font).line,side=-1,draw=true){
 const m=metrics(g,g.font),keep=g.rgba.slice();let at=m.ascent-m.pad,i=0,start=0,size=0,space=-1,c='',was=''
 const line=(a,b)=>{if(draw)say(g,s.slice(a,b),x,y+at,{width:w,side,old:keep.slice(0,3)})}
 while(i<s.length){
  c=s[i]
  if(c==='^'&&i+1<s.length){if(s[i+1]==='^')i++;else{i+=8;continue}}
  else if(c===' ')space=i
  else if(c==='\n'){size=w+1;space=i++}
  size+=g.device.pair?.(c,was,g.font)??wide(g,c);was=c
  if(size<=w){i++;continue}
  if(space!==-1){line(start,space);i=space+1;if(c!=='\n')while(i<s.length&&s[i]===' ')i++}
  else{if(i<start+1)i++;line(start,i)}
  start=i;at+=gap;space=-1;size=0;was=''
 }
 if(start<s.length){line(start,s.length);at+=gap}else if(c==='\n')at+=gap
 g.rgba=keep;return at+m.height-m.ascent-gap
}
const PLAINLY=0x17   // a kind of button whose letters keep the colours of the font
// ---- a button: three rows of a picture, for resting, under the mouse and pressed ----
class Button{
 constructor(id,text='',im='DLG_BUTTON3'){Object.assign(this,{id,text,im,rows:3,kind:0,x:0,y:0,w:0,h:0,shown:true,over:false,down:false,fade:0,blink:0,beat:60,soft:false,drop:5,shine:false})}
 start(times,half=false){this.blink=this.beat*times-1+(half?0:I(this.beat/2))}   // 004cc3e0
 enter(){this.over=true;this.blink=0}
 leave(){this.over=this.down=false}
 has([x,y]){return this.shown&&x>=this.x&&x<this.x+this.w&&y>=this.y&&y<this.y+this.h}
 tick(){ // 004f2230, 004cc560
  if(!this.down&&!this.over&&this.fade>0)this.fade=Math.max(0,this.fade-.08)
  else if(this.over&&this.fade<1)this.fade=Math.min(1,this.fade+.2)
  if(this.blink)this.blink--
 }
 row(g,n){const s=g.size(this.im),h=I(s.h/this.rows);return this.rows===2?n&&[0,h*(n-1),s.w,h]:[0,h*n,s.w,h]}   // with two rows, nothing is drawn at rest: the picture behind it shows the button
 face(g,over,fade,lit=1,dim=false){ // 004f35d0
  const {x,y,w,h}=this,part=n=>{const s=this.row(g,n);if(dim)g.tint(1).colour(0x404040);if(s)g.part(this.im,s,x,y,w,h);if(dim)g.tint(0)}
  if(this.down&&over)part(2)
  else if(fade<=0)part(over?1:0)
  else{if(fade<1)part(0);g.tint(1).colour(0xffffff,I(fade*255));part(lit);g.tint(0)}
  g.font=BUTTON;g.colour(0xffffff);const m=metrics(g,BUTTON)
  g.text(this.text,x+I((w-wide(g,this.text))/2),y+this.drop+I((m.ascent+h-I(m.ascent/6)-m.pad-1)/2))
 }
 draw(g){ // 004cc5a0
  if(!this.shown)return
  g.letters=this.kind===PLAINLY?null:this.kind+(this.down?1:0)+(this.over?1:0)
  const t=this.blink,half=I(this.beat/2)
  if(!t||!this.soft&&I(t/half)%2===0||this.down||this.over){
   this.face(g,this.over,this.fade);if(this.shine&&this.down&&this.over){g.glow(1);this.face(g,true,this.fade,1,true);g.glow(0)}
  }
  else if(!this.soft)this.face(g,true,0)
  else{const all=this.beat+30,n=t%all,v=n<half?n/half:n<half+30?1:(all-n)/half;this.face(g,false,v*v*.7,2)}
  g.letters=null
 }
}
// ---- the window ----
const SIDE=35,TOP=20,LOW=26,DEEP=34,GONE=null   // room inside the frame, height of a button
class Dialog{
 constructor(sound){Object.assign(this,{sound:sound||(()=>{}),x:0,y:0,w:0,h:0,title:'',to:GONE,next:GONE,bounce:0,side:0,chain:true,way:0,out:false,gone:false,age:0,buttons:[]})}
 get moving(){return this.to!==GONE}
 get contentTop(){return 32+TOP-12+this.titleHeight}        // 004cd580
 measure(g){this.titleHeight=metrics(g,TITLE).height}
 height(g){const m=metrics(g,TITLE);return LOW+TOP+(this.title?m.height-m.pad+8:0)+DEEP+8}   // 004f2c00
 slideIn(){this.sound('flip2');this.to=this.y<0?100:this.y;this.way=1;this.bounce=0;this.y=-this.h;this.out=this.gone=false;this.place()}   // 004cd3f0
 slideOut(){this.sound('flip2');this.to=-this.h;this.way=-1;this.next=GONE;this.out=true}                                                    // 004cd490
 land(){if(this.moving)this.y=this.to}
 slide(){ // 004cd5d0: a fifth of the way a tick, 10 to 40; it can fall `bounce` too far first and come back
  if(!this.moving)return
  const to=this.to+(this.way>0?this.bounce:0),step=this.out?40:Math.max(10,Math.min(40,I(Math.abs(this.y-to)/5))),y=this.y+(this.way<0?-step:step)
  if(this.way<0?y>to:y<to)this.y=y
  else{this.y=to;if(this.way>0&&this.bounce>0){this.way=-1;this.bounce=0}else this.to=GONE}
  this.x+=this.side;this.place();if(this.moving)return
  if(this.next!==GONE){this.to=this.next;this.next=GONE}else if(this.out)this.gone=true
 }
 place(){}
 paint(){}
 tick(){this.slide();for(const b of this.buttons)b.tick()}
 draw(g){ // 004f2d90, 004cd720. Everything is drawn from the window's own corner
  g.box('DLG_DIALOGBOX',0,0,this.w,this.h)
  if(this.title){const m=metrics(g,TITLE);g.font=TITLE;g.colour(0x63f7ff);centre(g,this.title,TOP+m.ascent-m.pad,this.w)}
  this.paint(g);if(!this.chain)return
  const s=g.size('DLG_SEGMENT'),c=g.size('DLG_CONNECTOR');for(let y=-c.h-24;this.y+s.h+y>=0;y-=35)g.pic('DLG_SEGMENT',I((this.w-s.w)/2),y)
  g.pic('DLG_CONNECTOR',I((this.w-c.w)/2),6-c.h)
 }
 // the pointer: false when it is not over a button
 move(p){const b=this.moving?null:this.buttons.find(b=>b.has(p));for(const q of this.buttons)if(q!==b&&q.over)q.leave();if(b&&!b.over){b.enter();if(this.held===b)b.down=true}return !!b}
 press(p){this.move(p);const b=this.buttons.find(b=>b.over);if(b){b.down=true;this.held=b;this.sound('button')}}
 release(p){const b=this.held;this.held=null;if(!b)return null;const hit=b.down&&b.has(p);b.down=false;return hit?b.id:null}
}
// ---- a window with a few lines and one button, such as the rules before the first Duel (004f2c00, 00429ea0) ----
class Notice extends Dialog{
 constructor(title,text,button,sound,w=340){super(sound);Object.assign(this,{title,text,w});this.buttons=[new Button('ok',button)]}
 lines(g,y,draw){g.font=LINES;g.colour(0xffffff);return wrap(g,this.text,[SIDE+2,y,this.w-2*SIDE-4],undefined,-1,draw)}
 open(g,still){this.measure(g);this.h=this.height(g)+32+this.lines(g,0,false);this.x=400-I(this.w/2);this.y=150;if(still)this.place();else this.slideIn();return this}
 place(){Object.assign(this.buttons[0],{x:this.x+SIDE,y:this.y+this.h-LOW-DEEP,w:this.w-2*SIDE,h:DEEP})}
 paint(g){const m=metrics(g,TITLE);this.lines(g,TOP+m.height-m.pad+32,true)}
}
// ---- the end of a level ----
const ORDER=[0,1,5,2,3,4,6,8,7,9,10,11]   // 004280c0: the Master of each stage
const BARS=[0,38,74,111,148],PLAY='DLG_PLAYBUTTON1'
const STEP=1500,JUMP=100000
const RESULT={WIN:0,PLAYED:1,LOST:2,LIFE:3,NEXT:4,PASSED:5,DONE:6}
class EndLevel extends Dialog{
 // o: {kind, mode, stage, level, last, finished, duel, counted, cleared, ahead, ace, score, total, bonus, tries, efficiency,
 //     retries, shots, free, share, fever, style, scores, names, record, trophy, task, more, lives, tip, highs}
 constructor(o,sound){super(sound);this.o=o;this.setup()}
 setup(){ // 004b15d0
  const o=this.o,k=o.kind,adventure=o.mode==='Adventure',quick=o.mode==='Quick';this.w=440
  this.stage=!k&&adventure;this.last=false;this.at=[o.stage,o.level]   // the level after this one, if it was won
  if(this.stage){
   this.at=o.level>0?[o.stage,o.level-1]:[(o.stage+11)%12,4]
   this.last=!!o.last;if((o.finished||0)-(this.last?1:0)>0)this.stage=false
  }
  this.done=0;this.duel=!!o.duel;this.table=this.duel&&!!o.counted;if(this.table)this.w=500
  this.results=adventure||quick;this.highs=quick&&o.highs?.some(h=>h.fresh)?o.highs:null
  this.text='';this.tip=(adventure||quick)&&!this.highs&&(k||!this.stage&&!this.last)?o.tip||'':''
  const fresh=new Button('new'),yes=new Button('menu','Main Menu'),no=new Button('go');this.buttons=[fresh,yes,no];fresh.shown=false;this.play=!!o.play   // the look of the "Next Level" button stays for as long as the same board is played on
  Object.assign(no,{soft:true,beat:120});if(adventure)no.start(1000,true)
  const won=o.cleared?'Level Cleared!':'Level Complete!',retry='Would you like to retry the challenge?',t=o.task||{}
  this.collect()
  if(k===0){
   this.title=won;yes.shown=false
   if(o.trophy)no.text='Grab Your New Trophy!'
   else if(!o.level&&!o.stage){this.title='Stage Complete!';no.text='Continue'}
   else{if(!o.level){this.title='Stage Complete!';no.text=this.last?'Continue':'Next Stage'}else no.text='Next Level';this.play=true}
  }else if(k===1){
   this.title=o.ahead?won:'Try Again!'
   if(o.trophy){no.text='Grab Your New Trophy!';yes.shown=false}else{fresh.shown=true;fresh.text='Play New Level';no.text='Replay Level'}
  }else if(k===2){
   this.title='Try Again!'
   if(o.mode==='Challenge'&&o.task){
    this.text=(t.points>0&&t.points>o.sum?"You didn't get "+num(t.points)+' points.\n\n':t.under>0&&t.under<o.sum?"You didn't stay under "+num(t.under)+' points.\n\n':t.all?"You didn't clear all of the pegs on the level.\n\n":
     t.lives>1?'You ran out of lives.\n\n':t.style>0&&t.style>o.styled?"You didn't get "+num(t.style)+' style points.\n\n':!t.any&&!o.fevered?"You didn't clear all of the orange pegs on the level.\n\n":'')+retry
    no.text='Retry Challenge';fresh.text='New Challenge';fresh.shown=true
   }else{no.text='Retry Level';yes.shown=false}
  }else if(k===3||k===4){
   if(k===3){this.title='Continue Challenge?';this.text="Don't let this level stop you.  You can do it!";if(t.lives>1)this.text+=o.lives===1?'\n\nThis is your last life.':'\n\nYou have '+o.lives+' lives left.'}
   else{this.title='Level Done';this.text=o.more===1?'There is 1 level left in this challenge.':'There are '+o.more+' levels left in this challenge.'}
   yes.text='Restart Challenge';no.text='Continue Challenge'
  }else{
   this.title=k===6?'Way to Go!':'Level Passed!';this.text=k===6?'Yay!  You beat the challenge!':"You're doing great.  Keep up the excellent work on the next level!"
   yes.text=k===6?'Trophy Menu':'Continue Challenge';if(o.trophy)no.text='Grab Your New Trophy!';else no.shown=false
  }
  if(this.play)Object.assign(no,{im:PLAY,rows:2})
  if(this.duel)this.title='Results'
 }
 collect(){ // 004b2000: what is counted up from nothing after a win in Adventure
  const o=this.o,rest=o.score-(o.fever||0)-(o.style||0),extra=this.last?o.efficiency||0:0,bonus=o.bonus||0
  this.wait=50;this.pause=0;this.note=0;this.final=[rest,o.fever||0,o.style||0,bonus,extra]
  if(o.ahead&&o.mode==='Adventure')Object.assign(this,{now:[0,0,0,0,0],yours:0,total:o.total-o.score-bonus-extra})
  else Object.assign(this,{now:[rest,o.fever||0,o.style||0,bonus,0],yours:o.score,total:o.total})
 }
 height(g){ // 004b24d0
  const o=this.o;let h=super.height(g)
  if(this.buttons[0].shown)h+=30
  if(this.play)h+=16
  if(o.ace>0)h+=30
  if(!o.kind)h+=o.bonus>0?60:30
  h+=this.stage?200:this.last?120:0
  if(this.results)h+=120
  if(this.tip)h+=20+this.drawTip(g,0,false)
  if(this.duel)h+=50
  if(this.table)h+=160
  if(this.highs)h+=210
  if(this.text){g.font=LINES;h+=30+wrap(g,this.text,[0,0,this.w-2*SIDE-4],undefined,-1,false)}
  return h
 }
 open(g){ // 004066e0: in the middle, between y = 55 and 590
  this.measure(g);this.h=this.height(g);this.x=I((800-this.w)/2);this.y=Math.max(55,I((600-this.h)/2));if(this.y+this.h>590)this.y=590-this.h
  this.slideIn();return this
 }
 place(){ // 004f3160, 004b2350
  const [fresh,yes,no]=this.buttons,x=this.x+SIDE,y=this.y+this.h-LOW-DEEP,w=I((this.w-2*SIDE-8)/2),right=x+2*w+8
  Object.assign(yes,{x,y,w,h:DEEP});Object.assign(no,{x:x+w+8,y,w,h:DEEP})
  if(!no.shown)yes.w=right-x
  if(!yes.shown){no.x=x;no.w=right-x;if(this.play){no.x+=32;no.w-=64}}
  if(fresh.shown){Object.assign(fresh,{x,y,w:right-x,h:DEEP});yes.y=no.y=y-DEEP-5}
 }
 tick(){ // 004b2f40
  super.tick();if(this.moving||this.gone)return
  this.count();this.age++
 }
 count(){ // 004b2ca0
  const {now,final}=this;if(this.stage&&this.age<30)return
  if(this.done)this.done++
  if(this.last&&this.pause>0&&this.pause<50&&++this.pause===50){this.sound('ting');this.done=1}
  if(this.duel&&this.age<200&&this.age%10===0)this.sound('scorecounter')
  if(this.wait>0){this.wait--;return}
  const i=now.findIndex((n,i)=>n!==final[i]);if(i<0)return
  const n=Math.min(final[i]-now[i],i===4?JUMP:STEP);if(!n)return
  now[i]+=n;this.total+=n
  if(i<3){this.yours+=n;if(this.yours===this.o.score)this.wait=50}
  else if(!this.pause&&now[3]===final[3]){this.pause=1;this.note=0;this.wait=100}
  if(this.age%10===0)this.sound('scorecounter',2**(++this.note/12))
 }
 // 004b4970, 004b49c0: over the new high score, within 15 of its middle
 naming([x,y]){return !this.moving&&this.mine&&x>=this.x&&x<this.x+this.w&&y-this.y>=this.mine.y-15&&y-this.y<this.mine.y+15?this.mine.line:null}
 // ---- drawing ----
 draw(g){ // 004b4880
  super.draw(g);let y=this.contentTop;const o=this.o
  if(this.done)y=this.adventureDone(g,y);else if(this.stage)y=this.stagePicture(g,y)
  if(this.duel)y=this.duelTable(g,y)
  if(this.results)y=this.drawResults(g,y)
  if(this.text){g.font=LINES;g.colour(0xffff88);y+=wrap(g,this.text,[SIDE+2,y,this.w-2*SIDE-4],undefined,0)}   // 004b4710
  if(this.tip)this.drawTip(g,y)
  if(this.highs)this.highScores(g,y)
  if(this.play){const s=g.size('DLG_PLAYWIDGET1');g.box('DLG_PLAYWIDGET1',36,this.h-s.h-6,370,s.h)}
 }
 stagePicture(g,y){ // 004b3ac0: the Master of the stage, and five parts of a bar, the newest one blinking
  const [stage,level]=this.at,im=stage===11?'DLG_MASTERSTAGE':'CHR_CHARACTER_NEW'+(ORDER[stage]+1),s=g.size(im),x=SIDE+195-I(s.w/2),top=y+80-I(s.h/2)
  this.rowTop=y+210;g.pic(im,x,top);g.box('DLG_BLUEFRAME',x-8,top-8,s.w+16,s.h+20)
  let n=Math.max(1,Math.min(5,level+1));if(I(this.age/40)%2===0&&this.age<800)n--
  g.pic('DLG_STAGEPROGRESS',x-8,top+180);const bar=g.cel('DLG_MASTERSTAGEPROGBAR',0);g.pic('DLG_MASTERSTAGEPROGBAR',x,top+188,[bar[0],bar[1],BARS[n]??bar[2],bar[3]])
  return this.rowTop
 }
 bigLine(g,label,n,y,line){ // 004b3440
  g.font=TEXT;g.colour(0x66ffbb);if(line)g.fill(50,y-5,340,1);say(g,label,50,y)
  g.colour(0xed88fe);const t=num(n);g.text(t,390-wide(g,t),y)
 }
 smallLine(g,label,n,x,right,y){g.font=LINES;g.colour(0xed90fe);g.text(label,x,y);g.colour(0x66ffaa);const t=num(n);g.text(t,right-wide(g,t),y)}   // 004b3340
 drawResults(g,y){ // 004b3550
  const o=this.o,win=!o.kind,m=metrics(g,LINE16),low=metrics(g,LINE12).height,step=m.height+(win?5:0);if(this.last&&!this.done&&!this.stage)y+=20
  y+=m.ascent-5;const line=(t,n)=>{this.bigLine(g,t,n,y,win);y+=step}
  if(this.done)y+=step;else if(win)line('Total Score:',this.total)
  if(o.ahead&&o.ace>0)line('Ace Score:',o.ace)
  line('Your Score:'+(o.ahead&&this.yours>(o.ace||0)?'^ffff99^ ACED!!^oldclr^':''),this.yours)
  if(win&&o.bonus>0)line(['Win on 1st Try:','Win on 2nd Try:','Win on 3rd Try:'][o.tries]||'Try Bonus:',this.now[3])
  for(const [i,[t,n]] of [['Shots:',o.shots],['Free Balls:',o.free],['% Cleared:',o.share]].entries())this.smallLine(g,t,n||0,50,170,y+i*low)
  for(const [i,t] of ['Shot Points:','Fever Points:','Style Points:'].entries())this.smallLine(g,t,this.final[i],210,390,y+i*low)
  return y+3*low
 }
 adventureDone(g,y){ // 004b3c70
  const o=this.o,a=this.done<20?I(this.done*255/20):255,left=SIDE+10,right=this.w-SIDE-10,base=y+(this.stage?50:25);g.font=BIG;g.colour(0xffff00,a);centre(g,'Adventure Complete!',base,this.w)
  y=base+metrics(g,BIG).height+10;g.font=TEXT;const step=metrics(g,TEXT).height
  for(const [t,n] of [['Retries:',String(this.last?o.retries||0:0)],['Efficiency Bonus:',num(this.now[4])],['Final Score:',num(this.total)]]){g.colour(0xffff88,a).text(t,left,y);g.colour(0x88ff88,a).text(n,right-wide(g,n),y);y+=step}
  g.colour(0xffffff,a).fill(left,y,right-left,1);g.colour(0,a).fill(left,y+1,right-left,1);return this.rowTop>0?this.rowTop:y+1
 }
 duelTable(g,y){ // 004b4100: both scores count up together; the winner shows as soon as the lower one is passed
  const o=this.o,[a,b]=o.scores;y+=30;let shown=Math.max(a,b);if(this.age<200)shown=I(this.age*shown/200)
  const known=this.age>=200||shown>=a||shown>=b,w=this.w,half=I(w/2);g.font=BIG;g.colour(0x88ff88)
  centre(g,a===b?"It's a Tie!":!this.table||known?o.names[a<b?1:0]+' Wins!':'',y,w)
  if(!this.table){const m=metrics(g,BIG);return y+m.height-m.ascent+10}
  let low=0
  for(const i of [0,1]){
   const mid=i?I(3*w/4):I(w/4)+20,left=i?half+20:40,right=i?w-30:half-10,r=o.record;g.font=TEXT;g.colour(0xffff88)
   const put=(t,y)=>g.text(t,mid-I(wide(g,t)/2),y);low=y+metrics(g,TEXT).ascent+10;put(o.names[i],low);low+=32
   g.font=BIG;put(num(Math.min(shown,o.scores[i])),low);g.colour(0xffff88).fill(left,low+1,right-left,1);low+=20;g.font=PLAIN
   if(known){const step=metrics(g,PLAIN).height;for(const [t,n] of [['Wins:',r.wins[i]],['Streak:',r.holder===i?r.streak:0],['Fevers:',r.fevers[i]],['Points:',r.points[i]]]){this.smallLine(g,t,n,left,right,low);low+=step}}
  }
  const m=metrics(g,g.font);return low+m.height-m.ascent
 }
 drawTip(g,y,draw=true){ // 004b47c0
  g.font=LINES;g.colour(0x87fdfd);const s=g.size('DLG_TIP'),h=wrap(g,this.tip,[77,y,this.w-SIDE-77],undefined,-1,draw);if(draw)g.pic('DLG_TIP',30,I((h-s.h)/2)+y);return h
 }
 highScores(g,y){ // 004b2f90
  g.font=LINE12;g.colour(0xffffff).fill(SIDE,y,this.w-2*SIDE,1);y+=25;centre(g,'New High Score!',y,this.w);y+=20
  const step=metrics(g,LINE12).height
  for(let i=0;i<10;i++){
   const h=this.highs[i];if(h)g.font=LINE12;g.colour(h?.fresh?scope.NightsEffects.hue(this.age%255):0xffffff);g.text(i+1+'.',65,y)
   if(h?.fresh)this.mine={line:h,y:y+I(step/2)-metrics(g,LINE12).ascent}   // the line that can be clicked for another name
   if(h){g.text(h.name,105,y);g.font=MONO;const t=num(h.score);g.text(t,355-wide(g,t),y)}
   y+=step
  }
 }
}
scope.NightsDialogs={Dialog,Button,EndLevel,Notice,RESULT,wrap,say}
})(globalThis)
