const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage()
  for(const game of ['Deluxe','Nights','Extreme']){
   await p.goto(pathToFileURL(__dirname+'/game.html').href+'?game='+game)
   await p.waitForSelector('dialog[open]')
   const result=await p.evaluate(()=>{
    muted=true
    const peg={x:300,y:200,a:null,k:1}
    const shot={x:315,y:200,u:-100,v:0}
    const hit=contact(shot,peg,false,false)
    return {hit,velocity:shot.u,cap:Math.hypot(...Object.values(ball(1.1)).slice(2))}
   })
   assert.ok(result.hit)
   assert.ok(Math.abs(result.velocity-(game==='Deluxe'?82:89))<1e-8,game+' restitution')
   assert.ok(result.cap<=(game==='Deluxe'?400:531),game+' launch speed')
   console.log(game,'collision constants passed')
  }
 }finally{await b.close()}
})()
