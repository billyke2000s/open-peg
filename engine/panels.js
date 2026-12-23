// The panels round the board: score windows, Fever meter, free ball meter and ball counter. One Panels keeps their
// counters and moves them each tick; the draw functions give the same drawing calls as the original.
// Read from InterfaceMgr (00463a40 to 00466980) and compared with it by tools/nights/compare_panels.mjs.
;(function(scope){
'use strict'
const I=Math.trunc,F=Math.fround,num=n=>n.toLocaleString('en-US'),on=(n,ticks)=>I(n/ticks)%2===0   // on for `ticks`, off for `ticks`
const FULL=25,STEPS=[25000,75000,125000]
const MARKS=[[371,10],[301,15],[244,19],[203,22]]   // x2, x3, x5 and x10: height, and the orange pegs they need
const RINGS=[0,1,3,7,6,4]                           // which rings of the Fever light are on, one step each 10 ticks
const LABEL='SMALL_DISP',SCORE='SCORE_DISP',BALLS='BALLSLEFT'
class Panels{
 constructor(){this.clear();this.cover=10}
 clear(){ // 00463a40
  Object.assign(this,{from:-1,fresh:0,run:-1,step:0,old:-1,fever:0,level:0,goal:0,most:0,free:0,cover:0,hot:0,flash:0,button:0,light:[0,0],blink:[0,0]});this.frames=[];this.lamps=Array(FULL).fill(0);return this
 }
 shoot(left){this.run=-1;this.from=FULL-left;this.free=0}          // 00465d10: the oranges hit before this shot
 settle(){this.from=this.run=-1;this.goal=0}                       // 00465d40: the shot has been counted
 count(){if(this.from!==-1){this.fresh=1;this.old=this.from}}      // 00465d70: the ball is gone; the new parts blink
 multiplied(){this.hot=1}                                          // 00466740
 won(shot){this.most=shot;this.free=1}                             // 00465d60: a free ball for points
 startFever(){this.fever=1;this.lamps.fill(0)}                     // 00466750
 // g: {shooting, fever, shot, left, paused, shut}
 // another Master's frame: the old one fades out over it
 master(n){if(this.theme!==undefined&&this.theme!==n)this.frames.push({theme:this.theme,k:1});this.theme=n}
 tick(g){ // 004667f0
  for(const f of this.frames)f.k=F(f.k-F(.04));this.frames=this.frames.filter(f=>f.k>0)
  for(const i of [0,1])if(this.blink[i]&&++this.blink[i]>=120)this.blink[i]=0
  this.meter(g)
  if(this.fresh&&++this.fresh>=180)this.fresh=0
  if(this.hot&&++this.hot>120)this.hot=0
  if(this.from!==-1&&++this.step===10){ // a light runs up the parts this shot has added, then rests
   const got=FULL-g.left;this.step=0
   if(this.from>=got)this.run=-1
   else if(this.run===-1)this.run=this.from
   else if(++this.run>=got){this.step=-30;this.run=this.from}
  }
  if(this.button)this.button--
  if(!g.shut){if(this.cover>0&&!--this.cover)this.button=60*(g.fever?8:1)+29}else if(this.cover<10)this.cover++   // the lid over the replay button, which then blinks: once, or 8 times in Fever (004cc3e0)
  if(this.flash)this.flash--
  if(this.fever&&!g.paused){
   const at=I(++this.fever/10)%6;for(let i=0;i<FULL;i++)if(i%6===at)this.lamps[i]=20;else if(this.lamps[i]>0)this.lamps[i]--
  }
 }
 meter(g){ // 00465f10
  if(g.shooting&&!g.fever){
   const next=STEPS.filter(t=>g.shot>=t&&this.level<t).at(-1);if(next)this.level=this.goal=next;else this.goal=g.shot   // jumps to a step it has passed
   this.most=Math.max(this.most,g.shot)
  }
  if(this.free&&++this.free>399){if(!this.level)this.most=0;this.free=0}
  const d=this.goal-this.level,n=Math.abs(d);if(!d)return
  if(d>0)this.level=Math.min(this.goal,this.level+(n>100000?5000:n>25000?1000:n>1000?200:n>100?100:10))
  else this.level=Math.max(this.goal,this.level-(n>100000?5000:0)-(n>25000?1000:200))
  if(!this.level&&!this.free)this.most=0
 }
 copy(){return Object.assign(new Panels(),this,{lamps:this.lamps.slice(),light:this.light.slice(),blink:this.blink.slice(),frames:this.frames.map(f=>({...f}))})}

 // ---- drawing: g is the pen, s the state of the game ----
 // s.tube: height of the spring and of each ball; s.frame(theme): the five parts of a Master's frame
 draw(g,s){ // 00465650
  g.pic('INT_BALLBACK',24,180);g.pic('INT_PLUNGER',28,s.tube.rest+17);for(const y of s.tube.y)g.pic('INT_BALL',30,y);g.pic('INT_BALLGLASS',3,92)   // 00465560
  const parts=({top,gun,left,right,low})=>{const w=g.size(left).w;g.pic(top,w,0);g.pic(gun,345,g.size(top).h);g.pic(left,0,0);g.pic(right,800-g.size(right).w,0);g.pic(low,w,586)}
  parts(s.frame(this.theme));for(const f of this.frames.slice().reverse()){g.tint(1).colour(0xffffff,I(f.k*255));parts(s.frame(f.theme));g.tint(0)}
  s.buttons?.(g)                                              // the page's own buttons, under the lid
  if(this.cover>=10)g.pic('INT_BUTTONCOVER',735,538)
  else if(this.cover>0){ // the two halves shrink towards the sides
   const im='INT_BUTTONCOVER',q=g.size(im),k=F(this.cover/10),half=I(q.w/2),l=I(half*k),r=I((q.w-half)*k);g.pic(im,735,538,[0,0,l,q.h]);g.pic(im,735+q.w-r,538,[q.w-r,0,r,q.h])
  }
  this.feverMeter(g,s);this.scores(g,s)
 }
 freeBallMeter(g){ // 004652a0
  const n=this.level,row=n<=25000?0:n<=75000?1:n<=125000?2:3,part=row<3?n-[0,25000,75000][row]:0,of=row?50000:25000
  const im='INT_FREEBALLMETER',top=im+'TOP',both=(im,y,src)=>{g.pic(im,5,y,src);g.pic(im,59,y,src,true)}
  const dark=this.free&&!on(this.free,30)&&this.free<140
  if(row&&!dark)both(im,165,g.cel(im,row-1))   // the last colour stays behind the new one
  const cel=g.cel(im,Math.min(2,row)),high=Math.min(cel[3],I(cel[3]*part/of));if(high<=0)return
  const y=165+cel[3]-high;both(im,y,[cel[0],cel[3]-high,cel[2],high])
  const cap=g.cel(top,Math.min(2,row)),at=y-cap[3]
  if(at>184&&at+cap[3]<=493)return both(top,at,cap)
  const keep=g.clip;g.clip=g.cut(0,163,75,350);both(top,at,cap)
  for(const [k,x,y] of [['BL',5,499],['BR',59,499],['TL',5,155],['TR',59,155]])g.pic('INT_BALLOMASK'+k,x,y)
  g.clip=keep
 }
 ballCount(g,s){ // 00465930
  this.freeBallMeter(g);g.glow(0).tint(0).colour(0xffffff)
  if(this.free<1&&(!this.flash||on(this.flash,30))){g.font=BALLS;const t=String(s.balls[s.player]);g.text(t,39-I(g.device.width(t,BALLS)/2),140)}
  if(!this.free)return
  const t=this.free,k=I(t/15),plain=!!s.task?.noFreeballs,row=this.most<75000?0:this.most<125000?1:2,colour=[0x88ff88,0xff44ff,0xffff44][row]
  let im=plain||I(k/4)%2?'INT_FBPOINTS':'INT_FBFREEBALL',lit=k%2,a=255,late=0
  if(!plain&&k>=20){im='INT_FBFREEBALL';lit=1;late=t-300}
  if(s.duel)im='INT_FBPOINTS'
  if(t<10)g.tint(1).colour(0xffffff,I(t*255/10))
  else if(late>60){a=I((60-late)*255/20)+255;if(a<0)return;g.tint(1).colour(0xffffff,a)}
  const mid=(im,n)=>{const q=g.cel(im,n);g.pic(im,I(39-q[2]/2+.5),I(125-q[3]/2+.5),q)}
  mid('INT_FBLIGHTUP',row);mid(im,row*2+lit)
  g.glow(1).tint(1).colour(colour,I(I(a*a/255)*(lit?255:128)/255));g.pic('INT_FBGLOW',0,20);g.glow(0).tint(0)
 }
 feverMeter(g,s){ // 00464e50
  const got=FULL-s.left;let shown=got,run=this.run,from=this.from===-1?1000:this.from
  if(this.fresh&&this.old!==-1&&got>this.old&&on(this.fresh,30)&&!this.fever)shown=this.old
  if(this.step<0||this.fresh>0)run=-1
  if(this.fresh>0)from=this.old
  for(let i=0;i<shown&&i<FULL;i++){
   const im='INT_FEVERMETER'+(i?i===24?'TOP':'':'BOTTOM'),y=509-14*i,lamp=this.fever&&this.lamps[i];g.pic(im,737,y)
   if(!lamp&&i!==run&&i<from)continue
   const v=lamp?I(lamp*170/20):170;g.glow(1).tint(1).colour(v<<16|v<<8|v);g.pic(im,737,y);g.glow(0).tint(0)
  }
  MARKS.forEach(([y,need],i)=>{
   g.pic('INT_FEVERBARS',734,y,g.cel('INT_FEVERBARS',i));if(got<need)return
   const lit=this.fever?(i===0||i===3)===on(this.fever,20):i<3&&got>=MARKS[i+1][1]||on(this.hot,15)   // the newest one blinks
   if(lit)g.pic('INT_FEVERBARLITES',746,y+2,g.cel('INT_FEVERBARLITES',i))
  })
  if(!this.fever)return
  const rings=RINGS[(I(this.fever/10)+5)%6],v=I(rings*255/7);g.glow(1).tint(1).colour(0x969696)
  for(const n of [3,2,1])if(rings&1<<n-1){const im='INT_FEVERGLOW'+n,q=g.size(im);g.pic(im,759-I(q.w/2),126-I(q.h/2))}
  g.colour(v<<16|I(v*128/255)<<8|I(v*80/255));g.pic('INT_FEVERGLOW',682,49);g.glow(0).tint(0)
 }
 lights(g){ // 00464130
  for(const i of [0,1])if(this.blink[i]>0&&on(this.blink[i],15))g.pic('INT_SCOREHILIGHT',i?492:113,2)
   else if(this.light[i]>0){g.tint(1).colour(0xffffff,I(this.light[i]*255));g.pic('INT_SCOREHILIGHT',i?492:113,2);g.tint(0)}
 }
 // s: {mode, duel, player, state, ticks, left, balls, score, shots, names, titles, ...}. The left window is 380 further left than
 // the right one. Long labels start 6 further left, long numbers end 5 further right
 scores(g,s){ // 00465650
  const wide=t=>g.device.width(t,g.font)
  const label=(t,left,low=false,more=0)=>{g.font=LABEL;g.colour(0xffffff);g.text(t,(wide(t)>75?502:508)-(left?380:0)+more,low?35:20)}   // 00463f10, 00463f80
  const score=(n,left)=>{g.font=SCORE;g.colour(0xffffff);const t=num(n);g.text(t,(wide(t)>100?675:670)-(left?375:0)-wide(t),28)}          // 00463e90
  const lives=n=>n===1?'Last Life':'Lives: '+n
  s.duel?this.duel(g,s,label,score,lives):s.mode==='Adventure'?this.adventure(g,s,label,score):s.mode==='Challenge'?this.challenge(g,s,label,score,lives):this.quick(g,s,label,score)
 }
 quick(g,s,label,score){ // 00464280
  this.lights(g);label({Quick:'Quick',Dev:'Dev',Demo:'Demo'}[s.mode]||'',true);label('Score',true,true);label('Top Score',false);score(s.score[0],true)
  if(s.mode==='Quick'){ // two small numbers under each other, end at 678
   label('Ace Score',false,true);g.colour(0xffffff);for(const [n,y] of [[s.top,20],[s.ace,35]]){const t=num(n);g.text(t,678-g.device.width(t,LABEL),y)}
  }else if(s.top>0){label(s.holder,false,true);score(s.top,false)}
 }
 adventure(g,s,label,score){ // 00464610
  this.lights(g);label('Stage',true);label(s.stage.join('-'),true,true,12);score(s.score[0],true)
  if(s.total>0){label('Total',false);label('Score',false,true);score(s.total,false)}
 }
 challenge(g,s,label,score,lives){ // 00464810. The original writes "Last Life" on the left, over the goal
  this.lights(g);label('Score',true,true)
  const t=s.task;if(t){
   label(goal(t),true)
   if(t.lives>1)label(lives(t.life),t.life===1);else{label(t.lines[0],false);label(t.lines[1],false,true)}
  }
  score(s.score[0],true)
 }
 duel(g,s,label,score,lives){ // 00464b60
  const fresh=s.state==='aim';if(!fresh)this.lights(g)
  if(!fresh||s.ticks>79||!on(s.ticks,15))g.pic('INT_SCOREHILIGHT',s.player?492:113,2)
  const t=s.task;label(t?boards(t):s.names[0],true)
  const balls=i=>{ // 00463ff0: the other player's Master until that player has shot
   const n=s.balls[i],me=i===s.player
   label(!me&&!s.shots[i]?s.titles[i]:me&&(n===1&&s.state==='aim'||n===0&&s.state==='shot')?'Last Ball':'Balls '+n,!i,true)
  }
  if(t&&t.lives>1)label(lives(t.life),true,true);else balls(0)
  label(s.names[1],false);balls(1);score(s.score[0],true);score(s.score[1],false)
 }
}
const boards=t=>t.boards===1?'Challenge':'Chal. '+(t.round+1)+'/'+t.boards
// what a challenge counts: style shots, kinds of style shot, points, or boards
const goal=t=>t.styles?'Chal. '+t.stylesDone+'/'+t.styles:t.kinds>0?'Chal. '+t.kindsDone+'/'+t.kinds:t.points>0?'Chal. '+I(t.got/1000)+'K/'+I(t.points/1000)+'K':boards(t)
scope.NightsPanels={Panels,FULL}
})(globalThis)
