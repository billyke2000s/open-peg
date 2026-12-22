import fs from 'node:fs';import {createRequire} from 'node:module'
// node tools/nights/compare_rules.mjs OUT_DIR   (rules.json written by record_rules.py)
// Plays the recorded contacts through engine/game.js and compares the score, balls, streak and style shots after each one.
const need=createRequire(import.meta.url);for(const f of ['physics','powers','game'])need('../../engine/'+f+'.js')
const Board=globalThis.NightsBoard,cases=JSON.parse(fs.readFileSync(process.argv[2]+'/rules.json'))
// names by the game's own number, and [single, Duel] points from docs/nights-spec/rules.md
const STYLES=[['Long Shot',25000,5000],['Flipper Maniac',25000,5000],['Extreme Slide',50000,5000],['Orange Attack',50000,5000],['Cool Clear',50000,5000],['Multiball Madness',25000,5000],['Hat Trick',10000,2500],['Hot Stuff',25000,5000],['Free Ball Frenzy',100000,10000],['Free Ball Skills',5000,2500],['Double Power',25000,2500],['Kick the Bucket',25000,5000],['Lucky Bounce',25000,2500],['Mad Skillz',25000,5000],['Crazy Mad Skillz',100000,10000],['Super Long Shot',50000,10000],['Pyramid Pickup',10000,5000],['Bucket Bonus',0,2500],[null],['Mega Shot Bonus',0,2500],['Eye of the Pyramid',10000,5000],['Double Long Shot',25000,10000],['Off the Wall',25000,5000],['Shock It to Me',25000,5000]]
const bonuses=Object.fromEntries(STYLES.filter(s=>s[0]).map(([k,a,b])=>[k,[a,b]])),FIELDS=['shot','sum','hits','stylePoints','balls','streak','orange','other','fever'],T={contacts:0,same:0},seen={},bad=[]
const hole=(id,x)=>({kind:'hole',id,position:[x,556],width:130,height:20,visible:true,collidable:true,canmove:true,mover:{type:2,anchor:[326,556],time:600,radius:260,phase:.25,position:[326,556]}})
cases.forEach((c,n)=>{
 const level=c.colours.map((type,i)=>({kind:'circle',position:[60+i%12*45,150+Math.floor(i/12)*50],radius:10,visible:true,collidable:true,canmove:true,peg:{type,variable:false}}))
 const b=new Board({level,base:[hole('freeball',326)],bonuses,duel:c.duel,clearLevel:c.clear,purple:false,greens:true,orange:0,balls:10,masters:['Guide','Guide']})
 b.addGreens=()=>{};b.world.pegs.forEach((o,i)=>{o.peg.colour=c.colours[i];o.kind=c.kinds[i]});b.count()
 const counts=[{},{}];let ok=true
 c.shots.forEach((s,k)=>{
  if(!ok)return
  if(k){b.duel=false;const d=c.duel;b.turn();b.duel=d}   // the recorder keeps one player for the whole case
  if(c.duel)b.streak=0
  b.power.Pyramid=+s.pyramid;b.power.Fireball=+s.fire;b.state='shot'
  const made=(first)=>{const q={x:300,y:200,vx:0,vy:0,radius:6,first,fire:first&&s.fire};b.dress(q);return q},balls=[made(true)];b.balllist=[...balls]
  for(const e of s.events){
   if(!ok)return
   if(e[0]==='ball'){balls.push(made(false));b.balllist=[...balls];continue}
   const [kind,t,bi,x,y,vx,vy,j,want]=e,q=balls[bi];b.ticks=t;b.time=t
   if(!b.balllist.includes(q))b.balllist.push(q)
   const at=b.styles.length
   if(kind==='bucket'||kind==='feverhole'){b.balllist=[...balls];q.rimTop=y;q.gone=false;b.touch(q,kind==='bucket'?b.parts.bucket:{id:'fever',kind:'hole',x:0,y:0,data:{score:c.holes[j]}})}
   else{Object.assign(q,{x,y,vx,vy});b.balllist=[...balls];b.touch(q,kind==='peg'?b.world.pegs[j]:{id:kind,data:{},x:0,y:0})}
   for(const name of b.styles.slice(at)){counts[0][name]=(counts[0][name]||0)+1;seen[name]=(seen[name]||0)+1}
   const got=[b.shotTotal,b.sum,b.hits,b.styleTotal,b.balls[0],b.streak,b.left,b.other,+b.fever],nat=want.slice(0,9);nat[5]=Math.abs(nat[5])
   const diff=FIELDS.map((f,i)=>got[i]===nat[i]?null:f+' '+got[i]+' native '+nat[i]).filter(Boolean)
   STYLES.forEach(([name],i)=>{if(!name)return;const g=counts[0][name]||0;if(g!==want[9][i])diff.push(name+' '+g+' native '+want[9][i])})
   T.contacts++;if(diff.length){ok=false;bad.push([n,k,kind,t,diff.join('; ')])}else T.same++
  }
 })
})
const why={};for(const b of bad){const k=b[4].replace(/-?\d+/g,'#');(why[k]??=[]).push(b)}
console.log('cases',cases.length,'| contacts the same',T.same,'of',T.contacts,'before the first difference | cases that differ',bad.length)
for(const [k,v] of Object.entries(why).sort((a,b)=>b[1].length-a[1].length).slice(0,20))console.log(v.length,JSON.stringify(v[0]))
console.log('style shots given by the engine:',JSON.stringify(seen))
if(bad.length)process.exit(1)
