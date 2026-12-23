// Space Blast, Flower Power, Electrobolt and the aim help, written from docs/nights-spec/modes.md and physics.md.
// tools/nights/compare_powers.mjs compares this file with the native functions.
;(function(scope){
'use strict'
const f=Math.fround
/** pegs: [{id,x,y,colour (1 blue, 2 orange, 3 purple, 4 green),pieces:[[x,y]..]|null,corner:[x,y]|null}], not yet hit */
function spaceBlast(green,pegs){return pegs.filter(p=>(p.x-green.x)**2+(p.y-green.y)**2<=100*100).map(p=>p.id)}
function flowerPower(green,pegs){
 const orange=pegs.filter(p=>p.colour===2),n=orange.length>1?Math.max(2,Math.ceil(orange.length*.2)):Math.ceil(orange.length*.2)
 return orange.map(p=>[(p.x-green.x)**2+(p.y-green.y)**2,p.id]).sort((a,b)=>a[0]-b[0]).slice(0,n).map(x=>x[1])
}
function electrobolt(green,target,pegs,glow=false){
 const dx=target.x-green.x,dy=target.y-green.y,L=Math.hypot(dx,dy),half=7,far={x:green.x+dx*10,y:green.y+dy*10}
 const len=Math.hypot(dx-half,dy) // the original divides both lines by the length of the first one
 const line=(x,y,o)=>((dx+o)*(y-green.y)-dy*(x-green.x))/len
 const m=dx/-dy,sign=dy>=0?1:-1
 // In front of the green peg. Two oddities of the original are kept: a brick is judged by its first outline
 // point only, and the far end compares y with an x coordinate, so it can drop pegs that are well in range.
 const ahead=(p,[x,y])=>sign*(p.y-((x-green.x)*m+green.y))>=0&&sign*((y-far.x)*m+far.y-p.y)>=0
 const list=[]
 for(const p of pegs){
  if(!ahead(p,p.pieces?p.pieces[0]:[p.x,p.y]))continue
  const size=p.pieces?Math.trunc((p.corner?Math.hypot(p.corner[0]-p.x,p.corner[1]-p.y):0)*.55+(p.colour===1?0:3)):p.colour===1?10:12
  const a=line(p.x,p.y,-half),b=line(p.x,p.y,half)
  const near=Math.min(Math.abs(a),Math.abs(b));if(glow){if(near<=size+15)list.push([p.id,1-near/(size+15)])}else if(near<=50+size)list.push({p,size,a,b})
 }
 if(glow)return list
 let last=1e5;const got=[],inside=(a,b,r)=>a<0&&b>0||Math.abs(a)<=r||Math.abs(b)<=r
 for(let w=0;w<=50;w+=w/50<.25?.25:w/50<.5?.5:1){
  const cap=w<=0?1e5:Math.ceil((1-w/50)**2.5*15+2)
  if(got.length>=last)break
  last=cap
  for(let i=0;i<list.length;){
   const {p,size,a,b}=list[i]
   if(inside(a,b,size+w)&&(!p.pieces||p.pieces.some(([x,y])=>inside(line(x,y,-half),line(x,y,half),w+5)))){got.push(p);list.splice(i,1)}else i++
  }
  if(got.length>cap)break
 }
 return got.map(p=>[(p.x-green.x)**2+(p.y-green.y)**2,p.id]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])
}
// the pegs that light up while the bolt is only aimed, with how brightly (0046cd10): [peg, 0 to 1]
const boltGlow=(green,target,pegs)=>electrobolt(green,target,pegs,true)
/** pointer -> aim angle (radians, y up, 0 = right), before the 7 degree limit */
function aim(px,py,{x=325,y=30,length=92,speed=4,gravity=.05}={}){
 const dx=px-x,dy=py-y,off=Math.min(1,(dx*dx+dy*dy)*1.3e-6*Math.abs(Math.atan2(dx,dy)))
 const guess=Math.atan2(-dy,dx)+(dx<0?-off:off)
 if(Math.hypot(px-(x+length),py-(y+1))<length+10)return guess   // the game measures from the unturned muzzle
 let best=1e6,out=guess
 for(let i=-10;i<10;i++){
  const a=guess+i*.01,c=Math.cos(a),s=Math.sin(a),mx=x+length*c+s,my=y+c-length*s,gx=px-mx,gy=py-my
  let e
  if(Math.abs(c)<.001)e=gx===0?0:1e6
  else{const t=gx/(c*speed);e=t<0?1e6:Math.abs(gravity/2*t*t-t*speed*s-gy)}
  if(e<best){best=e;out=a}
 }
 return out
}
const clampAim=a=>{const T=2*Math.PI,l=7*Math.PI/180,r=((a%T)+T)%T;return r>l&&r<Math.PI-l?(r<=Math.PI/2?l:Math.PI-l):r}
scope.NightsPowers={spaceBlast,flowerPower,electrobolt,boltGlow,aim,clampAim}
})(globalThis)
