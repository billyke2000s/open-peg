const {chromium}=require('playwright-core')
;(async()=>{const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage()
 for(const game of ['Deluxe','Nights','Extreme']){
 await p.goto(require('node:url').pathToFileURL(__dirname+'/game.html').href+'?game='+game)
 await p.waitForSelector('dialog[open]')
 console.log(game,await p.evaluate(()=>{
 muted=true;let frames=0,shots=0
 for(const n of names){
 level.value=n
 for(const a of [1.1,1.57,2.05]){
 start();angle=a;let predicted=[];trace(a,false,predicted)
 launch();shots++
 for(const [x,y] of predicted){
 step(1/240)
 if(!shot||shot.y>500||hits>=2)break
 if(!Number.isFinite(shot.x+shot.y)||Math.hypot(shot.x-x,shot.y-y)>.001)throw Error(n+' mismatch '+[shot.x,shot.y,x,y])
 frames++
 }
 }
 }
 return {shots,frames}
 }))
 }
}finally{await browser.close()}})()
