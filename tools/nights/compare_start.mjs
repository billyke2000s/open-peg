// node tools/nights/compare_start.mjs START.json [errors to show]   (written by record_start.py)
// Plays the same level starts, the same clicks and the same turns with engine/game.js, and compares every tick.
import fs from 'node:fs';import {createRequire} from 'node:module'
const need=createRequire(import.meta.url);for(const f of ['physics','powers','texts','effects','pieces','panels','curves','dialog','game','cpu'])need('../../engine/'+f+'.js')
const {NightsBoard:Board,NightsTexts,NightsEffects,NightsRules}=globalThis,{Pen}=NightsEffects,R=JSON.parse(fs.readFileSync(process.argv[2])),T={},bad=[]
let two=0,changed=0
const test=(k,ok,...about)=>{const t=T[k]??={n:0,ok:0};t.n++;if(ok)t.ok++;else bad.push([k,...about]);return ok}
const J=JSON.stringify,close=(a,b,by=2e-4)=>Array.isArray(b)?Array.isArray(a)&&a.length===b.length&&b.every((v,i)=>close(a[i],v,by)):typeof b==='number'&&!Number.isInteger(b)?Math.abs(a-b)<=by:a===b
const hole=()=>({kind:'hole',id:'freeball',position:[326,556],width:130,height:20,visible:true,collidable:true,canmove:true,mover:{type:2,anchor:[326,556],time:600,radius:260,phase:.25,position:[326,556]}})
const board=(level,o={})=>new Board({level,base:[hole()],balls:10,greens:false,purple:false,orange:0,...o})
const peg=(x,y,type=1,variable=false)=>({kind:'circle',position:[x,y],radius:10,visible:true,collidable:true,canmove:true,peg:{type,variable}})
for(const c of R.gaps){
 const rolls=c.rolls.slice();let short=false
 const b=board(c.pegs.map(([,,,,p,v])=>peg(...p,1,v)),{rand:()=>{if(!rolls.length){short=true;return 0}return rolls.shift()}}),G=b.world.pegs
 G.forEach((q,i)=>{const [on,see,colour]=c.was[i],[,x,y,kind,p]=c.pegs[i];[q.x,q.y]=kind==='brick'?p:[x,y];q.on=!!on;q.visible=!!see;q.peg.colour=colour;q.peg.hit=c.hits.includes(i)})
 rolls.splice(0,rolls.length,...c.rolls);b.clearGaps()
 const got=G.map((q,i)=>[+!!q.on,+!!q.visible,q.peg.colour]),i=got.findIndex((q,i)=>!close(q,c.now[i].slice(0,3)))
 test('pegs behind the flippers',i<0&&!short&&!rolls.length,c.level,'peg '+i,J(c.pegs[i]),'was '+J(c.was[i]),'html '+J(got[i]),'game '+J(c.now[i]),'rolls left '+rolls.length+' short '+short)
 test('pegs left to clear',b.left===c.left,c.level,b.left,c.left)
 changed+=c.was.filter((w,i)=>!close(w,c.now[i])).length
}
const calls=[],dev=new Proxy({width:s=>7*s.length,metrics:()=>({ascent:24,height:30,pad:0,line:30})},{get:(o,k)=>o[k]||((...a)=>calls.push([k,...a]))})
for(const c of R.starts){
 const b=board(c.colours.map((k,i)=>peg(20+i,200,k)),{newest:true,intro:true,wait:!!c.wait,duel:!!c.duel,rules:()=>!!c.rules,busy:()=>false}),G=b.world.pegs
 for(const i of c.off)G[i].on=false
 const rung=new Set();let want=''
 for(const [t,[show,flash,came,draws]] of c.frames.entries()){
  if(t===c.click){b.click();rung.clear()}
  if(b.state==='ready')b.tube.still=false       // the first turn is compared on its own
  b.tick();for(const e of b.events)if(e.type==='ring')rung.add(G.findIndex(q=>q.x===e.x&&q.y===e.y));b.events=[];want=show??want;const got=G.map(q=>+q.visible).join('')
  if(!test('pegs that have come up, each tick',got===want,c.level,'tick '+t,'click '+c.click,'html '+got,'game '+want))break
  if(!test('the level has come up',(b.state==='ready')===!!came,c.level,'tick '+t,b.state,came,J([c.duel,c.rules,c.wait,c.click])))break
  if(flash)test('rings of light round the pegs',G.every((q,i)=>rung.has(i)===(flash[i][0]===1&&flash[i][1]===1)),c.level,t)
  const light=draws.length?draws[0][5]?.[3]??255:null,mine=b.titleLight>=1?255:Math.trunc(b.titleLight*255)
  if(light!==null||b.title)test("light and place of the level's name",light===null?mine===0:mine===light&&close(draws[0].slice(0,4),['blt',...NightsRules.titleAt(...c.size)]),c.level,'tick '+t,mine,J(draws[0]),J(c.size))
 }
}
const flat=w=>[w.text,0,w.font,w.colour|0,w.shadow|0,w.life,w.age,w.blink,w.appear,w.vanish,w.layer,w.across,w.down,w.high,w.wide,w.x,w.y,w.vx,w.vy,w.size,w.turn,w.spin,w.calm,+w.panel,+w.coded,w.arrow,w.from,w.to,w.above]
const words=(got,want)=>got.length===want.length&&got.every((w,i)=>{const a=flat(w),b=want[i].slice();b[1]=0;return close(a,b,1e-3)})
for(const c of R.tips){
 const v=c.at;let seen=v.seen;const b=board([peg(100,100)],{duel:!!v.duel,cpu:[!!v.cpu,false],progress:v.level,adventure:v.mode===1})
 b.texts.all=[];b.words={};b.told={bucket:!!v.bucket,points:!!v.points,coin:!!v.coin,far:!!v.far};b.balls=[v.balls,0];b.left=v.left;b.powers[0].Guide=v.guide
 b.o.seen=n=>{const was=seen>>>n&1;seen|=1<<n;return !was}
 if(c.had)b.words.turn=b.text('Last Ball!',325,120,0x3e).id
 b.tip();test('help tips',words(b.texts.all,c.words),J(v),J(b.texts.all.map(flat)),J(c.words))
 test('which tips were seen',seen>>>0===c.after,J(v),(seen>>>0).toString(2),c.after.toString(2));test('the place kept for help',!!b.words.turn===!!c.slot,J(v))
}
for(const [age,n,ages,slot] of R.hides){const b=board([peg(100,100)]);b.texts.all=[];for(let i=0;i<n;i++)b.words.turn=b.text('x',1,1).id;b.word('turn').age=age;b.calmTexts();test('help that goes away',close(b.texts.all.map(w=>w.age).slice(-1),ages.slice(-1))&&b.texts.all.length===ages.length&&!b.words.turn===!slot,age,n,J(b.texts.all.map(w=>w.age)),J(ages))}
const E=NightsEffects.Effects,list=fx=>fx.layers.map(l=>l.map(e=>[e.layer,e.type,e.age,e.life,e.x,e.y,e.vx,e.vy,e.g,e.turn,e.spin,e.n,e.colour,e.kind,e.more,+!!e.slow]))
for(const c of R.ends){
 const v=c.at,fx=new E({rand:()=>0}),mode={1:'Adventure',2:'Quick',3:'Duel',4:'Challenge',6:'Zen'}[v.mode],noise=[]
 const kind=NightsRules.prizeFor({kind:v.kind,mode,full:!!v.full,ahead:!!v.ahead,ace:v.ace,score:v.score}),b=board([peg(100,100)],{prize:()=>kind});b.texts.all=[];b.words={}
 b.balls=[0,0];b.next(true);if(kind>=0)fx.finale(kind)
 test('which prize',!!b.finale===!!c.waits&&close(list(fx),c.effects),J(v),kind,J(list(fx)),J(c.effects));test('words under the prize',words(b.texts.all,c.words),J(v),J(b.texts.all.map(flat)),J(c.words))
 b.events=[];for(let i=1;i<200&&b.finale;i++){b.done();for(const e of b.events)if(e.type==='sound')noise.push(['SOUND_'+e.name.toUpperCase(),i]);b.events=[]}
 test('sounds of the prize',close(noise,c.sounds),J(v),J(noise),J(c.sounds))
 for(const l of fx.layers)for(const e of l)e.age+=c.age
 if(c.second){const e=fx.ribbon(175,280,1,0);two++}
 if(c.ticks[0]>=100||!b.finale)continue
 b.click();if(b.events.some(e=>e.type==='hurry'))fx.hurry();test('a click on the prize',close(list(fx),c.after)&&b.ticks===c.ticks[1]&&!b.words.turn===!c.slot&&b.texts.all.length===c.said,J(v),b.ticks,J(c.ticks),J(list(fx)),J(c.after))
}
for(const [v,ahead,won,kind] of R.over||[]){ // when a board is over
 const mine=v.duel?v.score>v.rival:!v.left&&(!v.clear||!v.other),q={ahead:mine,anyway:!!v.anyway,playOn:!!v.playOn,last:v.at>=v.boards-1,score:v.score,ceil:v.ceil,points:v.points,shots:Math.max(...v.shots),kinds:v.styles.filter(n=>n>0).length,wantKinds:v.wantKinds,style:v.style,wantStyle:v.wantStyle}
 test('who is ahead',mine===!!ahead,J(v));const known=v.mode===4&&v.known,b=board([peg(100,100)],{duel:!!v.duel,clearLevel:!!v.clear,passed:()=>known&&!v.duel&&NightsRules.goalsMet({...q,now:true})});b.left=v.left;b.other=v.other
 test('the board is over',b.finished===!!won[0]&&b.won===!!won[1],J(v),b.finished,b.won,J(won))
 const good=known&&(mine||v.anyway)?NightsRules.goalsMet({...q,now:false}):mine
 test('which window follows',NightsRules.endKind({mode:v.mode===1?'Adventure':known?'Challenge':'Quick',won:good,last:q.last,together:!v.reset,lives:v.lives})===kind,J(v),kind)
}
{ // the plain window
 const NAMES={0x3d:'OVERLOAD24GRAD1',0x3f:'PLAINOUTLINE'},font=f=>NAMES[f]||f,F=f=>R.fonts[font(f)],out=[]
 const d=new Proxy({width:(s,f)=>F(f).wide*s.length,metrics:F,text:(s,x,y,k)=>out.push(['text',s,x,y,k,font(pen.font)])},{get:(o,k)=>k==='pair'?undefined:o[k]||((im,...a)=>out.push([k,im,...a]))}),pen=new Pen(d,im=>R.sizes[im])
 for(const c of R.windows||[]){
  const w=new globalThis.NightsDialogs.Notice(c.title,c.text,'Continue',null,c.wide).open(pen.reset(),true),b=w.buttons[0];out.length=0;w.draw(pen.reset())
  const i=c.calls.findIndex((q,i)=>!close(out[i],q))
  test('place of the plain window',close([w.x,w.y,w.w,w.h],c.rect)&&close([b.x,b.y,b.w,b.h,b.text],c.buttons[0]),J([w.x,w.y,w.w,w.h]),J(c.rect),J([b.x,b.y,b.w,b.h]),J(c.buttons));test('drawing of the plain window',i<0&&out.length===c.calls.length,J(out[i]),J(c.calls[i]),out.length,c.calls.length)
 }
}
for(const b of bad.slice(0,+process.argv[3]||8))console.log(b.map(x=>String(x).slice(0,400)).join(' | '))
for(const [k,t] of Object.entries(T))console.log(`${k}: ${t.ok} of ${t.n}`)
console.log(changed+' pegs were changed because of the flippers, '+two+' of the clicks came with two ribbons');if(bad.length)process.exitCode=1
