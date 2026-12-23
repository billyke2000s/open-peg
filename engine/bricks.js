// Peg bricks: the texture bent onto the outline as a strip of triangles, and the brick's shadow, glow and light.
// Read from Brick (00494a00 to 00497810) and PegInfo (0049e450, 0049e5d0), and compared with them by
// tools/nights/compare_bricks.mjs. A pen from engine/effects.js draws them.
;(function(scope){
'use strict'
const F=Math.fround,I=Math.trunc,{light,blinks}=scope.NightsPieces
const GLOW=8                                     // the ninth picture of a brick: its glow, twice as large
// 00494a00: b is {pts, type, subdiv, texflip}; pts starts with the inner side, then the outer one, then the first point again.
// w and h are the size of one row of the texture, for the glow too. Gives the corners [x, y, across, down] of a strip and the size and place of the picture
function mesh(b,row,w,h){
 const arc=(b.subdiv??2)+2,inner=[1,2,5].includes(b.type)?2:arc,outer=[3,4,5].includes(b.type)?2:arc,n=Math.max(inner,outer),k=row===GLOW?2:1,out=[]
 const near=F(1/h),far=F((h-1)/h),[v0,v1]=b.texflip?[far,near]:[near,far],l=F(1/w),r=F((w-1)/w)
 for(let j=0;j<n;j++){
  let i=j,o=j;if(outer<inner)o=I(outer*j/(n-1));else if(inner<outer)i=I(inner*j/n)
  const p=b.pts[inner-1-i],q=b.pts[inner+o],u=F(i/(inner-1)),t=F(o/(outer-1))
  out.push([F(p[0]*k),F(p[1]*k),F(l*(1-u)+r*u),v0],[F(q[0]*k),F(q[1]*k),F(l*(1-t)+r*t),v1])
 }
 const all=i=>out.map(c=>c[i]),x0=Math.min(...all(0)),y0=Math.min(...all(1)),x1=Math.max(...all(0)),y1=Math.max(...all(1)),left=F(x0-1),top=F(y0-1)
 for(const c of out){c[0]=F(c[0]-left);c[1]=F(c[1]-top)}
 return {strip:out,w:I(F(x1-left)+3),h:I(F(y1-top)+3),middle:[F((x0+x1)*.5),F((y0+y1)*.5)]}
}
// ---- drawing. b: {pts, type, subdiv, texflip, moves, angle, pictures}; host.brick(b, row, mesh) makes the picture ----
const size=g=>{const s=g.size('BRICK');return [s.w,I(s.h/8)]}
function picture(g,b,row){
 const all=b.pictures??={};if(all[row])return all[row]
 const m=mesh(b,row,...size(g)),pic=g.device.brick(b,row,m);if(pic)all[row]=Object.assign(pic,{w:m.w,h:m.h,middle:m.middle});return pic
}
function colour(g,b,row,x,y,k=1){ // 00497650, 004a0810
 const im=picture(g,b,row);if(!im)return
 const main=row===GLOW?picture(g,b,b.row):im,[ox,oy]=main.middle.map(v=>F(v*k)),a=F(b.angle||0)
 if(!g.solid&&!a&&!b.moves){ // a copy of the picture moved by quarters of a dot
  const px=F(F(x+ox)-I(im.w/2)),py=F(F(y+oy)-I(im.h/2)),q=v=>I((v-Math.floor(v))*4);return g.pic(g.device.quarter(im,q(px),q(py)),px,py)
 }
 const w=im.w*.5,h=im.h*.5,l=F(F(ox+x)-w),t=F(F(oy+y)-h)
 if(a)g.spin(im,l,t,a,F(w-ox),F(h-oy));else if(g.solid||b.moves)g.float(im,l,t);else g.pic(im,l,t)
}
const rowOf=p=>p.colour-1+(p.hit?4:0)
// 0049e450
function brick(g,b,p,x,y,lit=false){
 colour(g,b,rowOf(p),x,y);if(lit)return
 const v=light(p);if(v!==null){g.tint(1).colour(0xffffff,v).glow(1);brick(g,b,{...p,hit:p.hit||blinks(p)},x,y,true);g.tint(0).glow(0)}
 p.sparks?.draw(g,I(x),I(y))
}
// 00497740: 3 left and 3 down, in the shape of the brick; without 3D not for one that moves or is turned
function shadow(g,b,p,x,y){
 if(!g.solid&&(b.moves||F(b.angle||0)))return
 g.tint(1).colour(0,144);colour(g,b,p.colour-1,x-3,y+3);g.tint(0)
}
// 0049e5d0: the shape filled with light, for hit bricks that are not blue
function glow(g,b,p,x,y,seen=true){
 if(!seen||!p.hit||p.colour===1)return
 g.glow(1).tint(1).colour([0xff8800,0xff00ff,0xff00][p.colour-2])
 b.row=p.colour;const big=picture(g,b,GLOW),main=picture(g,b,b.row);if(big&&main)colour(g,b,GLOW,x,y,F((big.w-3)/(main.w-3)))
 g.glow(0).tint(0)
}
scope.NightsBricks={mesh,brick,shadow,glow,GLOW}
})(globalThis)
