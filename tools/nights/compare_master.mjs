// node tools/nights/compare_master.mjs NIGHTS_FOLDER MASTER.json [errors to show]   (written by record_master.py)
// Gives engine/master.js the same mouse, balls, pegs and powers, and compares every value after each tick and every drawing call.
import fs from 'node:fs';import {createRequire} from 'node:module'
const need=createRequire(import.meta.url);for(const f of ['effects','master'])need('../../engine/'+f+'.js')
const {Pen}=globalThis.NightsEffects,Master=globalThis.NightsMaster,[,,folder,file,show]=process.argv,N=JSON.parse(fs.readFileSync(file)),bad=[]
const faces=new Function('window',fs.readFileSync(folder+'/boards.js','utf8')+';return window.nightsFaces')({})
const SIZES={IP_SHOOTERBACK:[134,1221],IP_ORBGLOW:[83,913],IP_POWERUPBANNER:[228,462],CANNON:[82,192],INT_COUNTER:[44,20],CHR_YINYANGEYE:[16,16]}
const sizes=im=>SIZES[im]||(im.startsWith('EYE')?faces[im.slice(3)].eye:[faces[im.slice(4)].w,faces[im.slice(4)].h*faces[im.slice(4)].ways.length])
const calls=[],dev=new Proxy({width:s=>7*s.length,text:(s,x,y,k)=>calls.push(['text',s,x,y,k])},{get:(o,k)=>o[k]||((im,...a)=>calls.push([k,im,...a]))})
let odd=0,far=0
const close=(a,b)=>typeof b==='number'&&typeof a==='number'?a===b||!Number.isInteger(b)&&Math.abs(a-b)<=1e-5*Math.max(1,Math.abs(b))&&(far=Math.max(far,Math.abs(a-b)),true)||Number.isInteger(a)&&Number.isInteger(b)&&Math.abs(a-b)===1&&++odd>0:Array.isArray(b)?Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>close(v,b[i])):a===b
const state=m=>[m.who,m.at[m.who],+m.left[m.who],...m.look,+m.straight,...m.want,...m.eyes,m.wait,m.numberBlink,m.bannerBlink,m.beat,m.calm,...m.turns,+m.active,m.shrink]
const T={ticks:0,same:0,draws:0,drawsSame:0,calls:0}
runs:for(const [n,r] of N.runs.entries()){
 const m=new Master(faces);m.who=r.who
 for(const [k,{do:does,see,power,gun,now,draw}] of r.log.entries()){
  for(const [what,v] of does){if(what==='zen')m.zen=!!v;else if(what==='grow')[m.shrink,m.whole,...m.from]=v;else m[what](v)}
  const [mouse,ball,peg,st,ticks,demo,force,fast,cpu,seek]=see
  m.watch({mouse,ball,peg:st===3||st===4?peg:null,aiming:fast?'launching':'',demo:!!demo,force:!!force,done:st===10,cpu:!!cpu,seek});m.tick();T.ticks++
  if(!close(state(m),now)){bad.push(['run '+n+' tick '+k,JSON.stringify(does),JSON.stringify(see),JSON.stringify(state(m)),JSON.stringify(now)]);continue runs}
  T.same++;if(!draw)continue
  const [theme,time,solid,want,after]=draw,row=theme<0||theme>11?0:N.order[theme],pen=new Pen(dev,sizes,!!solid);calls.length=0
  const [kind,player,lit,zap,turns]=power,[heavy,loading,angle]=gun
  m.count(player,{power:kind,aiming:st===1,turns,lit,zap})
  m.cannon(pen,{theme:row,heavy:!!heavy,fired:st===2&&ticks<4&&!fast,angle:Math.fround(angle),gun:[400,70],loading,radius:6,ball:(x,y)=>calls.push(['ball',x,y])})
  calls.push(['--']);m.window(pen.reset(),time);calls.push(['--']);pen.reset();m.banner(pen,player,kind,m.who);T.draws++;T.calls+=want.length-2
  const i=calls.findIndex((c,i)=>!close(c,want[i]??0))
  if(i<0&&calls.length===want.length&&close(state(m),after))T.drawsSame++;else{bad.push(['run '+n+' draw '+k,JSON.stringify([m.face.w,m.who,see,power,gun]),JSON.stringify(calls[i<0?want.length:i]),JSON.stringify(want[i<0?calls.length:i]),calls.length+' '+want.length,JSON.stringify(state(m)),JSON.stringify(after)]);if(!close(state(m),after))continue runs}
 }
}
for(const b of bad.slice(0,+show||4))console.log(b.join('\n   '))
console.log(`ticks ${T.same} of ${N.runs.reduce((a,r)=>a+r.log.length,0)}, drawings ${T.drawsSame} of ${T.draws}, ${T.calls} drawing calls, whole numbers one apart ${odd}, largest difference ${far}`)
if(bad.length)process.exitCode=1
