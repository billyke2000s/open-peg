// node tools/nights/compare_words.mjs WORDS.json   (written by record_words.py)
// Moves and draws the same floating words with engine/texts.js and compares every value and every drawing call.
import fs from 'node:fs';import {createRequire} from 'node:module';import {STYLES,bonuses,wordsDiffer} from './styles.mjs'
const need=createRequire(import.meta.url);for(const f of ['physics','powers','texts','effects','pieces','panels','curves','game'])need('../../engine/'+f+'.js')
const {Pen}=globalThis.NightsEffects,{List}=globalThis.NightsTexts,N=JSON.parse(fs.readFileSync(process.argv[2]))
const REAL=new Set(['x','y','vx','vy','size','turn','spin'])
let odd=0
const close=(a,b)=>typeof a==='number'&&typeof b==='number'?a===b||!Number.isInteger(b)&&Math.abs(a-b)<=2e-5*Math.max(1,Math.abs(b))||Number.isInteger(a)&&Number.isInteger(b)&&Math.abs(a-b)===1&&++odd>0:Array.isArray(a)&&Array.isArray(b)?a.length===b.length&&a.every((v,i)=>close(v,b[i])):a===b
const flat=w=>N.fields.map(k=>k==='text'?w.text:k==='panel'||k==='coded'?+w[k]:k==='colour'||k==='shadow'?w[k]|0:w[k])
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>REAL.has(N.fields[i])?close(v,b[i]):v===b[i])
const T={ticks:0,same:0,calls:0,callsSame:0},bad=[]
for(const [n,c] of N.cases.entries()){
 const calls=[],dev=new Proxy({text:(s,x,y,k)=>calls.push(['text',s,x,y,k,0]),picture(w,h,go){calls.push(['paper',w,h]);go(new Pen(dev,sizes,!!c.solid));return {w,h}}},{get:(o,k)=>o[k]||((im,...a)=>calls.push([k,im?.w?'paper '+im.w+' '+im.h:im,...a]))}),sizes=im=>N.sizes['IMAGE_'+im]
 const list=new List(),w=list.add(c.text,c.x,c.y,c.font<0?undefined:c.font);let o=null
 for(const [what,...v] of c.put){if(what==='set')w[v[0]]=v[1];else if(what==='follow'){o={x:v[0],y:v[1]};w.follow(o)}else w[what](...v)}
 if(!equal(flat(w),c.first[0])){bad.push([n,'made',flat(w),c.first[0]]);continue}
 for(const [k,[move,text,want,drawn]] of c.log.entries()){
  if(move)[o.x,o.y]=move
  if(text!==null)w.set(text)
  calls.length=0;list.tick();T.ticks++
  const got=list.all.map(flat);let ok=got.length===want.length&&got.every((g,i)=>equal(g,want[i]))
  if(!ok)bad.push([n,'tick '+k,JSON.stringify(got[0]),JSON.stringify(want[0]),JSON.stringify(c.put)])
  const pen=new Pen(dev,sizes,!!c.solid);list.draw(pen,w.layer);T.calls+=drawn.length
  let fine=calls.length===drawn.length;for(let i=0;i<drawn.length;i++)if(close(calls[i],drawn[i]))T.callsSame++;else{if(fine)bad.push([n,'draw '+k,JSON.stringify(calls[i]),JSON.stringify(drawn[i]),JSON.stringify(want[0]),'solid '+c.solid]);fine=false}
  if(calls.length!==drawn.length)bad.push([n,'calls '+k,calls.length,drawn.length,JSON.stringify(calls.at(-1))])
  if(ok&&fine)T.same++;else break
 }
}
// what makes them: a green peg, the wheel, style shots
const POWER={1:'Guide',2:'Flippers',3:'Multiball',4:'Pyramid',5:'SpaceBlast',6:'SpookyBall',7:'ZenBall',9:'FlowerPower',12:'Fireball',13:'LuckySpin',14:'ChainLightning'}
let made=0
const board=(duel,master='Guide')=>{
 const hole={kind:'hole',id:'freeball',position:[326,556],width:130,height:20,visible:true,collidable:true,canmove:true,mover:{type:2,anchor:[326,556],time:600,radius:260,phase:.25,position:[326,556]}}
 const pegs=[0,1,2].map(i=>({kind:'circle',position:[100+100*i,200],radius:10,visible:true,collidable:true,canmove:true,peg:{type:1,variable:false}})),b=new globalThis.NightsBoard({bonuses,level:pegs,base:[hole],duel,purple:false,orange:0,greens:false,masters:[master,master]})
 b.state='shot';b.texts.all=[];return b
}
for(const [what,v,want] of N.made||[]){
 let b
 if(what==='power'){const [k,have,fever,wheel,x,y]=v;b=board(false,POWER[k]);b.power[POWER[k]]=have;b.fever=!!fever;const q={x:300,y:200,vx:0,vy:0,radius:6,first:true};b.dress(q);b.balllist=[q];b.activate(POWER[k],q,{x,y,peg:{colour:4}},!!wheel)}
 else if(what==='wheel'){const [k,have,on,x,y,left]=v;b=board(false);b.hat=b.triple=!!on;b.power[k===2?'TripleScore':'MagicHat']=have;const q={x:300,y:300,vx:0,vy:0,radius:6};b.dress(q);b.prize({prize:k===2?'TripleScore':'MagicHat',b:q,o:{x,y}});if(b.power[k===2?'TripleScore':'MagicHat']!==left)bad.push(['turns of the prize',JSON.stringify(v)])}
 else if(what==='style'){const [duel,k,shots]=v;b=board(!!duel);for(const [t,x,y] of shots){b.ticks=t;b.style(STYLES[k][0],{x,y})}}
 else{b=board(false,POWER[v[0]]);b.ticks=1000;b.style('Double Power',{x:200,y:300})}
 const diff=wordsDiffer(b.texts.all,want);if(diff)bad.push(['made by '+what+' '+JSON.stringify(v),diff]);else made++
}
for(const b of bad.slice(0,8))console.log(b.join('\n   '))
console.log(`ticks ${T.same} of ${T.ticks}, drawing calls ${T.callsSame} of ${T.calls}, words ${N.cases.length-new Set(bad.map(b=>b[0]).filter(n=>typeof n==='number')).size} of ${N.cases.length}, whole numbers one apart ${odd}, made by the game ${made} of ${(N.made||[]).length}`)
