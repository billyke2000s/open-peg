const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(String(e)))
 for(const game of ['Deluxe','Nights','Extreme']){
 await p.goto(require('node:url').pathToFileURL(__dirname+'/game.html').href+'?game='+game)
 await p.waitForSelector('dialog[open]')
 const counts=await p.evaluate(async()=>{
 muted=true
 let count=0,lines=0
 for(let [n,data] of Object.entries(geometry)){
 if(!boards[n])continue
 level.value=n;start();await bg.decode()
 for(let [[x,y],[u,v]] of data.lines){
 let d=Math.hypot(u-x,v-y),nx=(y-v)/d,ny=(u-x)/d
 let b={x:(x+u)/2+6*nx,y:(y+v)/2+6*ny,u:-nx*200,v:-ny*200}
 wallBounce(b);if(b.u*nx+b.v*ny<=0)throw Error('line '+n);lines++
 }
 if(!gates.length)continue
 await swirl.decode();if(exitSprite)await exitSprite.decode()
 for(let g of gates){
 for(let time of [0,2.5,5]){
 elapsed=time;let [x,y]=g.entry
 let preview={x,y,u:10,v:200};teleport(preview,time,true)
 launch();shot.x=x;shot.y=y;shot.u=10;shot.v=200
 step(1/240)
 if(!shot?.gateUntil||Math.hypot(shot.x-preview.x,shot.y-preview.y)>8)throw Error('exit '+n)
 if(teleport(shot,elapsed))throw Error('cooldown')
 shot=null;flying=[]
 }
 count++
 }
 draw()
 }
 return [count,lines]})
 console.log(game,counts);assert.equal(counts[0],{Deluxe:5,Nights:3,Extreme:6}[game])
 for(let n of ({Deluxe:['holes','blindfold'],Nights:['renfield4','tula2'],Extreme:['portal1','crates','waterfall']})[game]){
 await p.evaluate(async n=>{level.value=n;start();await bg.decode();draw();lobby.close()},n)
 await p.locator('canvas').screenshot({path:'history/'+n+'-test.png'})
 }
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}})()

