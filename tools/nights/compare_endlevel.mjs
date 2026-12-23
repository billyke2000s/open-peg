// node tools/nights/compare_endlevel.mjs END.json   (written by record_endlevel.py)
// Opens the end-of-level window of engine/dialog.js with the same board, player and shot numbers, and compares its texts, its
// place while it slides in, every counter and sound of the count, and every drawing call of the window and its buttons.
import fs from 'node:fs';import {createRequire} from 'node:module'
const need=createRequire(import.meta.url);for(const f of ['effects','dialog'])need('../../engine/'+f+'.js')
const {Pen}=globalThis.NightsEffects,{EndLevel,Button}=globalThis.NightsDialogs,N=JSON.parse(fs.readFileSync(process.argv[2])),bad=[],T={}
const NAMES={0xe:'OVERLOAD16OUTLINE',0x27:'PLAIN',0x3c:'OVERLOAD24OUTLINE',0x3d:'OVERLOAD24GRAD1',0x3f:'PLAINOUTLINE'},font=f=>NAMES[f]||f
const calls=[],dev=new Proxy({width:(s,f)=>N.fonts[font(f)].wide*s.length,metrics:f=>N.fonts[font(f)],text:(s,x,y,k)=>calls.push(['text',s,x,y,k,font(pen.font)])},{get:(o,k)=>k==='pair'?undefined:o[k]||((im,...a)=>calls.push([k,im,...a]))}),pen=new Pen(dev,im=>N.sizes[im])
const same=(what,got,want,about)=>{const t=T[what]??={n:0,ok:0};t.n++;if(JSON.stringify(got)===JSON.stringify(want))return t.ok++,true;bad.push([what,JSON.stringify(got),JSON.stringify(want),JSON.stringify(about)]);return false}
let count=0
const drawn=(what,want,about)=>{const a=calls.map(x=>JSON.stringify(x)),b=want.map(x=>JSON.stringify(x)),i=a.findIndex((x,i)=>x!==b[i]);count+=want.length;return same(what,i<0&&a.length===b.length?'same':[i,a[i<0?b.length:i],a.length],i<0&&a.length===b.length?'same':[i,b[i<0?a.length:i],b.length],about)}
for(const c of N.cases){
 const o=c.o,heard=[],w=new EndLevel(o,(n,rate)=>heard.push([n,rate===undefined?0:Math.round(12*Math.log2(rate))])),look=()=>({rect:[w.x,w.y,w.w,w.h],buttons:w.buttons.map(b=>b.shown?[1,b.x,b.y,b.w,b.h]:null)})
 same('texts',[w.title,w.text,w.tip,w.buttons.map(b=>b.shown?b.text:null)],[c.first.title,c.first.text,c.first.tip,c.first.labels],o)
 pen.reset();w.open(pen)
 w.bounce=c.drop;w.side=c.side;let ok=true;for(const [i,want] of c.slides.entries()){
  const f=want.buttons[0];if(f){f[1]+=want.rect[0];f[2]+=want.rect[1]}   // this button lies inside the window, the other two on the screen
  if(i)w.slide();if(!(ok=same('places',look(),want,[i,o])))break}
 if(!ok)continue
 w.age=0;w.count();w.age++   // the tick in which the window arrives counts too
 let t=0,go=true
 for(const [now,noises,total] of c.ticks){
  for(const d of c.draws.filter(d=>d.at===t)){
   calls.length=0;w.draw(pen.reset());if(!drawn('windows',d.calls,[t,o]))go=false
   for(const [i,q] of d.buttons.entries())if(q){const b=Object.assign(new Button(),w.buttons[i],{x:0,y:0,down:!!q.down,over:!!q.over,fade:q.fade,blink:q.blink,shine:!!q.shine,kind:q.kind});calls.length=0;let kind=null;b.letters=null
    const g=pen.reset();Object.defineProperty(g,'letters',{configurable:true,set:v=>{if(v!==null)kind=v},get:()=>kind});b.draw(g);drawn('buttons',q.calls,[q.down,q.over,q.fade,q.blink,w.play]);same('button letters',kind===null?[]:[kind],q.letters,q)}
  }
  heard.length=0;w.count();w.age++
  const got=[...w.now.slice(0,5),w.yours,w.total,w.done,w.pause,w.wait,w.age]
  if(!same('ticks',got,now,[t,o])||!same('counting sounds',heard.filter(h=>h[1]||h[0]==='ting').map(h=>[h[0].toUpperCase(),h[1]]),noises.filter(n=>n[1]||n[0]==='SOUND_TING').map(n=>[n[0].slice(6),n[1]]),[t,o])||!go)break
  t++
 }
 if(go&&t===c.ticks.length){
  w.side=0;w.slideOut();for(const [i,want] of c.leaves.entries()){if(i)w.slide();const f=want.buttons[0];if(f){f[1]+=want.rect[0];f[2]+=want.rect[1]}if(!same('leaving',look(),want,[i,o]))break}
  same('gone',w.gone,true)
 }
 const b=new Button('x');for(const [over,want] of c.fades){b.over=!!over;b.tick();if(!same('hover fade',b.fade,want))break}
}
for(const b of bad.slice(0,+process.argv[3]||6))console.log(b.join('\n   ').slice(0,1800))
for(const [k,t] of Object.entries(T))console.log(`${k}: ${t.ok} of ${t.n}`)
console.log(`${N.cases.length} windows, ${count} drawing calls`)
if(bad.length)process.exitCode=1
