const {older,launch}=require('./tests/browser.cjs');
(async()=>{let b=await launch();try{
let p=await b.newPage({viewport:{width:1100,height:800}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});p.on('requestfailed',r=>{if(!r.failure().errorText.includes('ABORTED'))throw Error(r.url()+r.failure().errorText)})
for(const g of older){const i=['Deluxe','Nights','Extreme'].indexOf(g)
await p.goto(require('url').pathToFileURL(__dirname+'/index.html').href)
await p.locator('section a').nth(i).click();await p.waitForSelector('dialog[open]',{timeout:4000})
await p.waitForTimeout(350);await p.screenshot({path:'menu'+i+'.png'})
await p.click('#go');await p.locator('canvas').click();await p.waitForTimeout(150)
console.log(await p.evaluate(async()=>{
 muted=true
 function run(){for(let j=0;j<6500&&shot;j++)step(1/240);if(shot)throw Error('stuck')}
 run();let initial=score
 for(let n of names){level.value=n;start();await bg.decode();draw()}
 for(let i=0;i<masters.length;i++){masterId=i;start();launch();activate(masters[i][1],items[0],shot);run();draw();if(!Number.isFinite(score))throw Error('score')}
 proposed='Challenge'
 for(let i=0;i<tasks.length;i++){challenge.selectedIndex=i;configure();go.onclick();if(!level.value||task.Levels==='Tilt'&&level.value!=='tilt')throw Error(task.name);await bg.decode();launch();run();draw()}
 proposed='Duel';configure();go.onclick();launch();run();if(turn!==1)throw Error('duel')
 proposed='Adventure';configure();go.onclick();launch();left=0;finish();advance();if(level.selectedIndex!==1)throw Error('save')
 return [game,names.length,masters.length,tasks.length,initial]}))
}}finally{await b.close()}})()
