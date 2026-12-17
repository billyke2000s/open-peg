const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage()
 for(const edition of ['Deluxe','Nights','Extreme']){
 await p.goto(pathToFileURL(__dirname+'/game.html').href+'?game='+edition)
 await p.waitForSelector('dialog[open]')
 const actual=await p.evaluate(()=>{
 muted=true;start();launch()
 const values=[25,16,15,11,10,7,6,4,3,1,0].map(n=>pegValue(0,n,false))
 left=1;points=hits=0
 for(const k of [1,0,2]){light({k,x:300,y:210},shot,true);values.push(points)}
 return values
 })
 assert.deepEqual(actual,[10,10,20,20,30,30,50,50,100,100,100,1000,2000,12000])
 console.log(edition,'passed')
 }
 }finally{await browser.close()}
})()
