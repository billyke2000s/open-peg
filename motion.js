let elapsed=0,obstacles=[],track
function soundtrack(){
 let url=game+'/'+(game==='Nights'?String(1+Math.floor(level.selectedIndex/5)%10).padStart(2,'0'):'PeggleBeats')+'.ogg'
 if(track?.getAttribute('src')!==url){track?.pause();track=new Audio(url);track.loop=true;track.volume=.22}
 track.muted=muted;if(!muted)track.play().catch(()=>{})
}
function position(p,time=elapsed){
 if(!p.m)return
 let [k,x,y,d,r,f,a]=p.m,period=time*100/d,phase=period+f,z=phase*2*Math.PI
 let u=Math.cos(z)*r,v=Math.sin(z)*r
 switch(k){
 case 1:u=0;v=r*Math.cos(z);break
 case 2:v=0;break
 case 4:v=r*Math.sin(2*z)*.5;break
 case 5:u=r*Math.sin(2*z)*.5;break
 case 6:case 7:u=r*Math.cos(Math.sin(z));v=r*Math.sin(Math.sin(z));break
 case 8:u=v=0;p.a=p.base+z;break
 case 11:case 12:{let w=r*(2*(phase-Math.floor(phase))-1);u=k===12?w:0;v=k===11?w:0;break}
 case 13:p.a=p.base+period*2*Math.PI;break
 }
 p.x=Math.max(10,Math.min(636,x+u*Math.cos(a)-v*Math.sin(a)))
 p.y=Math.max(38,Math.min(530,y+v*Math.cos(a)+u*Math.sin(a)))
}
function wallBounce(b){
 for(let poly of obstacles)for(let i=1;i<poly.length;i++){
 let [x,y]=poly[i-1],u=poly[i][0]-x,v=poly[i][1]-y
 let f=Math.max(0,Math.min(1,((b.x-x)*u+(b.y-y)*v)/(u*u+v*v||1)))
 let dx=b.x-x-f*u,dy=b.y-y-f*v,d=Math.hypot(dx,dy)
 if(d>radius+.00001||!d)continue
 dx/=d;dy/=d;let dot=b.u*dx+b.v*dy
 if(dot<0){const restitution=game==='Deluxe'?.82:.89;b.u-=(1+restitution)*dot*dx;b.v-=(1+restitution)*dot*dy;b.x+=dx*(radius-d);b.y+=dy*(radius-d)}
 }
}
function drawWalls(){
 for(let poly of obstacles){c.beginPath();for(let [x,y] of poly)c.lineTo(x,y);c.fillStyle='#26224d99';c.fill();c.strokeStyle='#ffdd82';c.lineWidth=3;c.stroke()}
}
