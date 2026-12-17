const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage()
  for(const game of ['Deluxe','Nights','Extreme']){
   await p.goto(pathToFileURL(__dirname+'/game.html').href+'?game='+game)
   await p.waitForSelector('dialog[open]')
   const result=await p.evaluate(()=>{
    muted=true;proposed='Duel';rival.selectedIndex=0;configure();go.click()
    let before=scores[0]
    launch();points=10000;hits=2;left=startLeft-1;finish()
    let first=scores[0]-before
    turn=0;duelBalls[0]=6;duelBalls[1]=6;balls=6;scores=[0,0];launch();points=25000;hits=1;left=startLeft;shotBonus=catchCount=0;finish()
    return {first,threshold:scores[0],balls:duelBalls[0]}
   })
   assert.equal(result.first,10000,game+' multiplies per-peg total twice')
   assert.equal(result.threshold,27500,game+' Duel Mega Shot bonus')
   assert.equal(result.balls,5,game+' consumes one ball per shot')
   console.log(game,'scoring passed')
  }
 }finally{await browser.close()}
})()

