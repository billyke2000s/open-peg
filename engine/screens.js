// The original front screens: main menu (lounge), level picker and challenge room.
// Places, texts, fonts and timings are listed in docs/nights-spec/menus.md.
;(scope=>{
'use strict'
const STAGE=['One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve']
const SPOT=[[14,62],[276,62],[540,62],[13,312],[539,312]]             // five pictures of 250 x 215
const TROPHY=[['trophy_cup_menu_gold',427,126,434,145,80,100,'This trophy is awarded for completing Adventure Mode!'],
 ['trophy_crown_menu_gold',385,105,380,108,70,130,'This trophy is awarded for clearing all of the levels!'],
 ['trophy_zen_menu_gold',496,135,494,135,90,110,'This trophy is awarded for beating all of the challenges!'],
 ['trophy_torch_menu_gold',345,138,342,142,50,95,'This trophy is awarded for acing all of the levels!']]
const nf=n=>n.toLocaleString('en-GB'),mod=(a,b)=>((a%b)+b)%b
class Screens{
 // host: {view, sound(name,rate), music(name), state(), pick(kind,value), task(id)}
 constructor(host){this.host=host;this.view=host.view;this.name=null;this.time=0;this.mouse=[-1,-1];this.fade={};this.page={levels:0,challenges:0};this.saying=null;this.moved=false}
 get open(){return !!this.name}
 show(name,mode){this.name=name;this.mode=mode||this.mode;this.fade={};this.over=null;this.held=null;this.moved=false;this.saying=name==='menu'?{key:0}:null;this.host.music(name==='menu'?'menu':null)}
 close(){this.name=null;this.host.music(null)}
 // ---- what can be pressed: [id, x, y, w, h, picture, rows, note of the hover sound] ----
 buttons(){
  const s=this.host.state()
  if(this.name==='menu')return [
   {id:'adventure',x:588,y:27,w:188,h:119,art:'adventure',note:0,say:1},{id:'quick',x:577,y:172,w:199,h:115,art:'solo',note:2,say:2,locked:!s.can.quick},
   {id:'duel',x:577,y:314,w:199,h:115,art:'duel',note:4,say:3,locked:!s.can.duel},{id:'challenges',x:588,y:456,w:188,h:119,art:'challenge',note:5,say:4,locked:!s.can.challenges},
   {id:'quit',x:7,y:542,w:51,h:51,art:'purplebutton',rows:3,text:'Quit',note:12,say:8},{id:'stats',x:108,y:554,w:99,h:35,art:'brownbutton1',rows:3,text:'Stats',note:11,say:9},
   {id:'options',x:264,y:554,w:99,h:35,art:'brownbutton1',rows:3,text:'Options',note:9,say:7},{id:'replays',x:417,y:554,w:99,h:35,art:'brownbutton1',rows:3,text:'Replays',note:7,say:6}]
  const out=SPOT.map(([x,y],i)=>({id:'pick'+i,pick:i,x,y,w:250,h:215})).filter(b=>this.item(b.pick))
  out.push(this.mode==='pick'?{id:'back',x:6,y:541,w:51,h:51,art:'purplebutton',rows:3,text:'Back'}:{id:'main',x:3,y:539,w:57,h:57,art:'mainmenubutton'},
   {id:'previous',x:284,y:546,w:115,h:36,art:'backbutton'},{id:'next',x:399,y:546,w:115,h:36,art:'nextbutton'})
  if(this.name==='levels'&&this.mode!=='pick')out.push({id:'random',x:740,y:539,w:57,h:57,art:'randombutton'})
  return out
 }
 item(i){
  if(this.name==='levels')return this.host.state().levels[this.page.levels*5+i]
  return scope.nightsMenu.pages[this.page.challenges]?.tasks[i]
 }
 locked(i){const s=this.host.state();return this.name==='levels'?this.page.levels>=s.stages:!s.challenge(this.item(i).id).open}
 at([x,y]){return this.buttons().find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)||null}
 // ---- input ----
 move(p){
  this.mouse=p;const b=this.at(p),was=this.over?.id
  if(b&&b.id!==was&&!(this.hovered>this.time-30)){this.hovered=this.time;if(b.note!==undefined)this.host.sound('mouseoverv1',2**(b.note/12))}
  this.over=b
  if(this.name==='menu'&&this.moved){const t=b?null:this.trophies().find(t=>p[0]>=t[3]&&p[0]<t[3]+t[5]&&p[1]>=t[4]&&p[1]<t[4]+t[6]);this.say(b?b.say:t?t[7]:0)}
  this.moved=true
 }
 say(key){if(this.saying?.key!==key){this.wants=key;this.wait??=10}else this.wait=undefined}
 down(p){this.move(p);this.held=this.over?.id}
 up(p){this.move(p);const b=this.over;if(b&&b.id===this.held)this.press(b);this.held=null}
 key(k){
  if(k==='Escape'){if(this.name==='menu')this.host.back();else{const pick=this.mode==='pick';this.show(pick?'challenges':'menu');this.mode=null}return}
  const id={ArrowLeft:'previous',ArrowRight:'next'}[k],b=id&&this.buttons().find(b=>b.id===id);if(b)this.press(b)
 }
 press(b){
  const s=this.host.state()
  if(b.pick!==undefined&&this.locked(b.pick)||b.locked){if(b.locked)this.notice=[b.note,this.time];return}
  this.host.sound('button')
  if(b.pick!==undefined){const it=this.item(b.pick);return this.name==='levels'?this.host.pick(this.mode,it.id):it.levels==='pick'?(this.task=it.id,this.show('levels','pick')):this.host.task(it.id)}
  if(b.id==='main')return this.show('menu')
  if(b.id==='back'){this.show('challenges');this.mode=null;return}
  if(b.id==='next'||b.id==='previous'){const n=this.name==='levels'?12:scope.nightsMenu.pages.length;this.page[this.name]=mod(this.page[this.name]+(b.id==='next'?1:-1),n);this.fade={};this.over=null;return}
  if(b.id==='random'){const open=s.levels.slice(0,s.stages*5);if(open.length)this.host.pick(this.mode,open[Math.floor(Math.random()*open.length)].id);return}
  if(b.id==='quick'||b.id==='duel')return this.show('levels',b.id)
  if(b.id==='challenges'){this.mode=null;return this.show('challenges')}
  this.host.menu(b.id)
 }
 // ---- one tick is 1/100 second ----
 tick(){
  this.time++
  for(const b of this.buttons()){const v=this.fade[b.id]||0;this.fade[b.id]=this.over?.id===b.id?Math.min(1,v+(b.pick!==undefined?.04:.08)):Math.max(0,v-.2)}
  if(this.wait!==undefined&&--this.wait<=0){this.saying={key:this.wants,age:0};this.wait=undefined}
  if(this.saying)this.saying.age=(this.saying.age||0)+1
 }
 // ---- drawing ----
 draw(){
  const v=this.view;v.fit();const c=v.c;c.setTransform(v.k,0,0,v.k,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.fillStyle='#000';c.fillRect(0,0,800,600)
  if(this.name==='menu')this.menu();else this.pictures()
 }
 art(n){return this.view.art(n)}
 button(b){
  const v=this.view,c=v.c,im=this.art(b.art),rows=b.rows||2,h=im.naturalHeight/rows,w=im.naturalWidth;if(!w)return
  const row=r=>c.drawImage(im,0,r*h,w,h,b.x,b.y,w,h),down=this.held===b.id&&this.over?.id===b.id
  c.save();if(b.locked)c.filter='grayscale(1) brightness(.6)'
  row(0);const f=b.locked?0:this.fade[b.id]||0;if(f>0){c.globalAlpha=f;row(1)}if(down&&rows===3){c.globalAlpha=1;row(2)}
  c.restore();if(b.text)v.write('button',b.text,b.x+w/2,b.y+h/2,{align:'center',from:'middle'})
 }
 // text broken into lines and centred in a box; returns the height
 box(font,text,x,y,w,colour,gap=0){
  const v=this.view,step=({plain:17,text:20,small:16}[font]||18)+gap,lines=[]
  for(const part of text.split('\n')){let l='';for(const word of part.split(' ')){const t=l?l+' '+word:word;if(l&&v.wide(font,t)>w){lines.push(l);l=word}else l=t}lines.push(l)}
  lines.forEach((l,i)=>v.write(font,l,x+w/2,y+i*step+12,{colour,align:'center'}));return lines.length*step
 }
 trophies(){const t=this.host.state().trophies;return [1,3,2,0].filter(i=>t[i]).map(i=>TROPHY[i])}
 menu(){
  const v=this.view,c=v.c,t=this.time,put=(n,x,y)=>v.put(this.art(n),x,y)
  put('mainmenu',0,0)
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=((Math.floor(t/16)*1321+Math.floor(t/13)*773)%42+174)/255;put('firelight',64,224)
  for(let i=0;i<10;i++){ // flames: size, place and light all come from the tick count
   const j=7+i,u=32+3*i,wide=((Math.floor((j+Math.floor(t/3)*3)/18)*(u+200))%11+70)/75,high=((Math.trunc((Math.trunc(t/2)*7+112+16*i)/16)*u)%7+23)/26
   const im=this.art('flame'+((j&3)+1)),w=im.naturalWidth*wide,h=im.naturalHeight*high;if(!w)continue
   c.globalAlpha=((Math.floor(t/7)*1321+1488+31*i+Math.floor(t/6)*773)%53+201)/255
   c.drawImage(im,488+(1197+171*i)%73-.5*w,420+(2597+371*i)%47-.8*h,w,h)
  }
  c.restore()
  const n=Math.floor(t/5)%500 // the bicycle passes the window every 25 seconds
  if(n>400){const q=n%100,im=this.art('bicycle');c.save();c.beginPath();c.rect(3,96,119,86);c.clip();c.translate(1.3*q-35+15.5,155-.5*q-5*Math.sin(q*Math.PI/100)+10);c.rotate(-(.19-.002*q)*Math.PI);if(im.naturalWidth)c.drawImage(im,-15.5,-10);c.restore()}
  put('window',3,96)
  const steam=this.art('steam');if(steam.naturalWidth){const q=t%4000*.00025,x=225+15*Math.sin(q*2*Math.PI+4.2),H=steam.naturalHeight,f=Math.floor(H*q),W=steam.naturalWidth;if(H-f>0)c.drawImage(steam,0,f,W,H-f,x,160,W,H-f);if(f>0)c.drawImage(steam,0,0,W,f,x,160+H-f,W,f)}
  for(const [name,x,y] of this.trophies())put(name,x,y)
  put('mmleft',0,0);put('mmtop',46,0);put('mmright',800-264,0);put('mmbottom',64,520)
  for(const b of this.buttons())this.button(b)
  this.bubble()
 }
 bubble(){
  const s=this.host.state(),key=this.saying?.key;if(key===undefined)return
  const texts={1:s.fresh?'New to Peggle Nights?\nClick here to start your adventure!':s.completed?'Start a new Adventure!\nCan you get a high score?':'Continue your adventure on\nStage '+s.at+'!',
   2:'Play individual levels that you have unlocked in Adventure!',3:'Play against a friend or the computer in this two player mode!',4:'Complete all of these extra\ndifficult challenges to boost\nyour Peggle Master rank!',
   6:"View instant replays\nthat you've saved!",7:'Set options like sound volume\nand colorblind mode.\nHelp is also available here.',8:'See you again soon!',9:'Check your progress\nthrough the game.'}
  const v=this.view,c=v.c,text=key===0?(s.fresh?'Welcome to Peggle Nights,\n':'Welcome Back,\n')+s.player:typeof key==='string'?key:texts[key]
  const extra=key===2?[['All Cleared:',s.cleared+' / 60','#aa0000'],['Aced:',s.aced+' / 60','#2222bb']]:key===4?[['Completed:',s.wins+' / '+s.tasks,'#945e1e']]:[]
  const step=18,width=key===0?235:170,lines=[];for(const part of text.split('\n')){let l='';for(const w of part.split(' ')){const q=l?l+' '+w:w;if(l&&v.wide('plainb',q)>width){lines.push(l);l=w}else l=q}lines.push(l)}
  const w=Math.max(150,...lines.map(l=>v.wide('plainb',l)))-30,h=Math.max(10,(lines.length+extra.length)*step-46),x=192-60,y=202-35-80-h,A=n=>this.art(n)
  c.save();c.globalAlpha=Math.min(1,(this.saying.age||0)/12)
  const part=(n,px,py,pw=40,ph=40)=>{const im=A(n);if(im.naturalWidth)c.drawImage(im,px,py,pw,ph)}
  part('topleft',x,y);part('top',x+40,y,w,40);part('topright',x+40+w,y);part('left',x,y+40,40,h);part('center',x+40,y+40,w,h);part('right',x+40+w,y+40,40,h)
  part('bottomleft',x,y+40+h);part('bottom',x+40,y+40+h,w,40);part('bottomright',x+40+w,y+40+h);part('bottompoint',x+40,y+75+h,51,40)
  const mid=x+40+w/2,top=y+40+h/2-(lines.length+extra.length)*step/2+13
  lines.forEach((l,i)=>v.write('plainb',l,mid,top+i*step,{colour:key===0&&i===lines.length-1?'#6633aa':'#000000',align:'center'}))
  extra.forEach(([a,b,colour],i)=>{const q=top+(lines.length+i)*step;v.write('plainb',a,mid-2,q,{colour:'#000064',align:'right'});v.write('plainb',b,mid+8,q,{colour})})
  c.restore()
 }
 thumb(it,x,y){
  const v=this.view,c=v.c
  if(this.name==='levels'){const im=v.image('art/thumb-'+it.id+'.jpg');if(im.naturalWidth)c.drawImage(im,x,y,200,177);return}
  const list=it.levels.split(','),im=n=>v.image('art/thumb-'+n+'.jpg')
  if(/^rand/.test(list[0])||list[0]==='pick'){const row={1:0,2:1,3:2,4:3,5:4,6:5,10:6}[list.length],s=this.art('randomlevels'),h=s.naturalHeight/7;if(row!==undefined&&h)c.drawImage(s,0,row*h,192,h,x+4,y,192,h)}
  else if(list.length===3){
   for(let i=0;i<177;i++){c.fillStyle='rgb(0,0,'+Math.min(255,96+i)+')';c.fillRect(x,y+i,200,1)}
   for(const [i,px,py] of [[2,100,98],[1,-1,98],[0,49,30]]){const p=im(list[i]);if(p.naturalWidth)c.drawImage(p,x+px,y+py,102,86);c.strokeStyle='#808080';c.lineWidth=1;c.strokeRect(x+px+.5,y+py+.5,101,85)}
  }else{const p=im(list[0]);if(p.naturalWidth)c.drawImage(p,x,y,200,177)}
 }
 pictures(){
  const v=this.view,c=v.c,s=this.host.state(),levels=this.name==='levels',list=[0,1,2,3,4].filter(i=>this.item(i)),put=(n,x,y)=>v.put(this.art(n),x,y)
  for(const i of list){
   const [x,y]=SPOT[i],it=this.item(i);c.save();c.beginPath();c.rect(x-10,y-10,270,235);c.clip();if(this.locked(i))c.filter='brightness(.59)';this.thumb(it,x+25,y+19);c.restore()
   if(!levels&&s.challenge(it.id).won)put('littlemaster',x+125-76,y+107+10-76)
   if(levels&&this.locked(i))put('locked',x+29,y+18)
  }
  put('levelscreen',0,0)
  for(const i of list){
   const [x,y]=SPOT[i],it=this.item(i),lock=this.locked(i),hot=this.over?.pick===i,f=this.fade['pick'+i]||0
   if(!levels&&lock)put('locked',x+29,y+18)
   v.write('name',it.name,x+125,y+26+13,{colour:hot?'#fff600':'#93c814',align:'center'})
   if(f>0){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=f*(lock?.5:1);put('levelselector',x+4,y);c.restore()}
   if(levels&&this.mode==='quick'){if(s.clear(it.id))put('tinyribbon',x+190,y+177);if(s.ace(it.id))put('tinyaced',x+25,y+177)}
  }
  put('levelscreenleft',15,524);if(levels&&this.mode!=='pick')put('levelscreenright',703,508)
  const heading=levels?this.mode==='duel'?'Two Player Duel':this.mode==='pick'?s.taskName(this.task):'Quick Play':this.page.challenges?'Master Challenges':'Initiate Challenges'
  v.write('title',heading,400,48,{colour:'#b6ffff',align:'center'})
  for(const b of this.buttons())if(b.art)this.button(b)
  levels?this.levelInfo():this.taskInfo()
  if(levels&&this.mode==='quick'){put('tinyaced',111,550);put('tinyribbon',581,550);v.write('name',s.aced+' / 60',210,583,{align:'right'});v.write('name',s.cleared+' / 60',680,583,{align:'right'})}
  if(!levels){put('mastar',613,545);v.write('name',s.wins+' / '+s.tasks,710,583,{align:'right'})}
 }
 levelInfo(){
  const v=this.view,s=this.host.state(),i=this.over?.pick,help={duel:'Face off against a friend or the computer in this two player game mode!',pick:'Pick a level for the challenge!'}[this.mode]
  if(i===undefined){
   const random=this.over?.id==='random';v.write('text',random?'Play Random Level':'Stage '+STAGE[this.page.levels],400,365,{align:'center'})
   this.box('plain',random?"Can't decide on a level?  Select one randomly!":help||'Play any level that\nyou have unlocked in Adventure Mode!',300,395,190,'#ffffff');return
  }
  const it=this.item(i)
  if(this.locked(i)){v.write('text','Level locked!',400,365,{align:'center'});this.box('plain','Complete stage '+STAGE[this.page.levels].toLowerCase()+'\nin adventure mode to unlock!',303,395,190,'#ffffff');return}
  v.write('text',it.name,400,365,{align:'center'})
  if(help)return this.box('plain',help,300,395,190,'#ffffff')
  v.write('plain','Ace Score: '+nf(it.ace),400,388,{align:'center'})
  v.write('small','Top Five Scores',400,416,{align:'center'})
  s.scores(it.id).slice(0,5).forEach(([name,score],n)=>{const y=436+n*15;v.write('tiny',n+1+'.',310,y);v.write('tiny',name.slice(0,14),330,y);v.write('mono',nf(score),490,y+4,{align:'right'})})
 }
 taskInfo(){
  const v=this.view,s=this.host.state(),p=scope.nightsMenu.pages[this.page.challenges],i=this.over?.pick,it=i===undefined?null:this.item(i)
  v.write('small','Page '+(this.page.challenges+1),440,505,{colour:'#ffff00'})
  const title=it?it.name:p.title,two=title.includes('\n')||v.wide('text',title)>200,h=this.box('text',title,300,two?340:348,200,'#ffff00',-4)
  this.box('plain',it?.desc||p.desc,300,(two?328:348)+15+h-12,198,'#ffffff')
  const best=it&&s.challenge(it.id).best;if(best)v.write('small','Your Best: '+nf(best),400,485,{colour:'#88ff88',align:'center'})
 }
 load(){for(const n of 'mainmenu mmleft mmright mmtop mmbottom firelight flame1 flame2 flame3 flame4 steam window bicycle adventure solo duel challenge trophy_cup_menu_gold trophy_crown_menu_gold trophy_zen_menu_gold trophy_torch_menu_gold levelscreen levelscreenleft levelscreenright levelselector littlemaster backbutton nextbutton mainmenubutton randombutton locked randomlevels tinyribbon tinyaced mastar top topleft topright left right center bottom bottomleft bottomright bottompoint purplebutton brownbutton1'.split(' '))this.art(n);return this.view.ready()}
}
scope.NightsScreens=Screens
})(globalThis)
