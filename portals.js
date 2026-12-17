let gates=[],swirl,exitSprite,portalAudio
function loadGeometry(name){
 const levelData=geometry[name]||{gates:[],lines:[]}
 gates=levelData.gates
 const anchors=gates.flatMap(g=>[g.entry,g.exit])
 obstacles=(walls[name]||[]).filter(poly=>{
  if(poly.length!==5)return true
  const x=(poly[0][0]+poly[2][0])/2,y=(poly[0][1]+poly[2][1])/2
  return !anchors.some(([u,v])=>Math.hypot(x-u,y-v)<4)
 }).concat(levelData.lines)
 if(gates.length){
  swirl??=picture(game+'/swirl.png')
  if(name==='blindfold')exitSprite??=picture('Deluxe/blindfoldexit.png')
  if(game==='Extreme')portalAudio??=new Audio('Extreme/portal.ogg')
 }
}
function portalExit(g,time){
 if(g.exit.length===2)return g.exit
 const [,x,y,d,r,f]=g.exit
 return [x+r*Math.cos(2*Math.PI*(time*100/d+f)),y]
}
function teleport(b,time,preview=false){
 if(time<b.gateUntil)return false
 for(const g of gates){
  if(Math.hypot(b.x-g.entry[0],b.y-g.entry[1])>g.radius)continue
  const [x,y]=portalExit(g,time)
  b.x=x;b.y=y;b.u*=.45;b.v=Math.max(100,Math.abs(b.v)*.65)
  b.gateUntil=time+.2
  if(!preview&&!muted){
   if(portalAudio){portalAudio.currentTime=0;portalAudio.volume=.35;portalAudio.play().catch(()=>{})}
   else fx('flip')
  }
  return true
 }
 return false
}
function drawPortals(time=elapsed){
 const exits=new Set()
 for(const g of gates){
  const [x,y]=g.entry,r=g.radius
  c.save();c.translate(x,y);c.rotate(-time*3)
  c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle='#150c32';c.fill()
  c.strokeStyle=game==='Extreme'?'#ffac22':'#cd8aff';c.shadowColor=c.strokeStyle;c.shadowBlur=7;c.lineWidth=3;c.stroke()
  if(swirl.naturalWidth)c.drawImage(swirl,-r,-r,2*r,2*r)
  c.restore()
  const [u,v]=portalExit(g,time),key=u+','+v
  if(exits.has(key))continue
  exits.add(key)
  c.save();c.translate(u,v)
  if(g.exit.length>2&&exitSprite?.naturalWidth)c.drawImage(exitSprite,-21,-21,42,42)
  c.beginPath();c.arc(0,0,19,0,Math.PI*2);c.strokeStyle='#58dfff';c.lineWidth=3;c.shadowColor='#00aeff';c.shadowBlur=7;c.stroke()
  const offset=time*18%10
  for(let j of [-1,1])line(0,offset+6,j*7,offset-1,3,'#ddfaff')
  c.restore()
 }
}
function paintBoard(time=elapsed){
 if(!bg.naturalWidth){c.clearRect(0,0,646,543);return}
 const sx=Math.max(0,(bg.naturalWidth-646)/2),sy=Math.max(0,Math.min(41,bg.naturalHeight-543))
 const inset=bg.naturalHeight===543?11:0
 if(inset)c.drawImage(bg,sx,sy,646,1,0,0,646,inset)
 c.drawImage(bg,sx,sy,646,543-inset,0,inset,646,543-inset)
 drawWalls();drawPortals(time)
}
