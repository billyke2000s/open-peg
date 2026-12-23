// The movement curves of the original: short texts such as "b+0,1,0.01,0.7,####         ~~###" (00434630).
// They hold the lowest and the highest value, how far time goes on each step, the last time, and then the points. A point is a letter for its
// height and three letters for its slope; between two points stand blanks of a tenth each and a letter for the rest of the way.
;(function(scope){
'use strict'
const f=Math.fround
const letter=c=>{let n=c.charCodeAt(0);if(n>=92)n--;return n-35}                                   // 00433f40
const part=c=>f(letter(c)/90)                                                                    // 00433f10
const slope=s=>f(Math.tan(f(f(((letter(s[0])*90+letter(s[1]))*90+letter(s[2]))*360/729000)*f(Math.PI)/180)))   // 00433f50
class Curve{
 constructor(text){this.reset(text)}
 reset(text){ // 00434cf0
  const bits=text.split(',',4),shape=text.slice(bits.join(',').length+1)
  this.free=!!(letter(text[1])&1);this.min=f(+bits[0].slice(2));this.max=f(+bits[1]);this.rate=f(+bits[2]);this.end=f(+bits[3])
  this.points=[];let x=0,i=0
  while(i<shape.length){
   this.points.push([x,part(shape[i]),slope(shape.slice(i+1,i+4))]);i+=4
   for(;i<shape.length;){const c=shape[i++];if(c===' ')x=f(x+f(.1));else{x=f(Math.min(1,part(c)*f(.1)+x));break}}
  }
  this.pieces=[]
  for(let k=1;k<this.points.length;k++){ // 00403730
   const [x0,y0,s0]=this.points[k-1],[x1,y1,s1]=this.points[k],w=x1-x0,mid=f((y1-y0)/w),a=f((mid-s0)/w),b=f((s1-mid)/w)
   this.pieces.push([y0,s0,a,f((b-a)/w)])
  }
  this.time=0;this.over=false;return this
 }
 smooth(x){ // 00403590
  x=f(x)
  for(let i=0;i<this.pieces.length;i++)if(x<this.points[i+1][0]){
   const [p,q,r,s]=this.pieces[i],a=f(x-this.points[i][0]),b=f(x-this.points[i+1][0]);let v=f(a*q+p);const a2=f(a*a),a3=f(a2*b)
   v=f(a2*r+v);return f(a3*s+v)
  }
  return this.points.at(-1)[1]
 }
 at(t){ // 00434ee0
  const v=(this.max-this.min)*this.smooth(t/this.end>=1?1:t/this.end)+this.min
  return this.free?v:this.min<this.max?Math.min(this.max,Math.max(this.min,v)):Math.max(this.max,Math.min(this.min,v))
 }
 get value(){return this.at(this.time)}                                                          // 00435250
 // both are true while it is on its way, and false from the step that would leave it, or if it does not move by itself
 step(n=1){return this.rate!==0&&this.settle(this.time+this.rate*n)}                                            // 004353d0, 00435380
 to(t){this.over=false;return this.settle(t)}                                                    // 00435330
 settle(t){this.time=t<0?0:t>this.end?this.end:t;if(this.time===t)return true;this.over=true;return false}   // 00434e10
 get share(){return Math.max(0,Math.min(1,this.time/this.end))}                                  // 00435410
}
scope.NightsCurve=Curve
})(globalThis)
