// The Nights page in a real browser with the boards from your own install: npm run nights-browser
// Shows that the page works. It says nothing about how close the game is to Windows; docs/nights-spec covers that.
const {launch,built,root}=require('./browser.cjs'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url')
const page=pathToFileURL(path.join(root,'game.html')).href+'?game=Nights'
if(!built('Nights')){console.log('Skipped: no Nights data here. Run setup.py first.');process.exit(0)}
;(async()=>{
 const browser=await launch(),errors=[]
 const open=async(options={})=>{
  const p=await(await browser.newContext({viewport:{width:1000,height:800},...options})).newPage()
  p.on('pageerror',e=>errors.push(e.stack||String(e)));p.on('requestfailed',r=>{if(!/ABORTED/.test(r.failure().errorText))errors.push(r.url().split('/').pop()+' '+r.failure().errorText)})
  await p.goto(page);await p.waitForFunction(()=>typeof screens==='object'&&screens.name==='menu');await p.evaluate(()=>screens.load());if(!options.menu)await p.evaluate(()=>lobby.showModal());return p
 }
 const step=(name,...x)=>console.log('ok',name,...x)
 // run the rules without waiting for the clock
 const tools=()=>{muted=true;music.level(true);start.plain=true   // boards begin at once, without the pegs coming up
  window.drive=(done,max=200000)=>{let n=0;while(!done()&&n++<max){if(board.finale&&!board.finale.over)board.click();view.tick();tick();view.effectsTick(board)}if(n>max)throw Error('did not finish: '+level.value+' '+board.state);return n}
  // a ball can rest on a flipper until the player moves it, as in the original, so press now and then
  window.shootAll=()=>drive(()=>{if(board.state==='shot'&&!board.o.cpu[board.player]&&board.ticks%150===0)board.flip(board.ticks%300===0);if(board.state==='aim'&&!board.o.cpu[board.player]){board.aim(-.4-Math.random()*2.3);board.fire()}return !!end},900000)}
 try{
  let p=await open()
  // a shot with the mouse, in real time, with music, then a replay that changes nothing
  await p.locator('#modes button').nth(1).click();await p.click('#go')
  await p.waitForFunction(()=>nightsTunes.length===0||music.now,null,{timeout:15000})
  const box=await p.locator('canvas').boundingBox(),at=(x,y)=>[box.x+x*box.width/800,box.y+y*box.height/600]
  await p.waitForFunction(()=>board.state==='aim'&&!board.loading,null,{timeout:15000})   // a click does nothing until the ball is in the cannon
  await p.mouse.move(...at(500,300));await p.mouse.click(...at(500,300))
  await p.waitForFunction(()=>board.state==='shot'&&board.balllist.length,null,{timeout:3000})
  assert.equal(await p.evaluate(()=>board.balls[0]),9)
  await p.waitForFunction(()=>board.state==='aim',null,{timeout:60000})
  const state=()=>p.evaluate(()=>JSON.stringify([board.score,board.balls,board.left,board.powers,board.world.pegs.map(b=>[b.peg.colour,b.peg.hit])]))
  const before=await state();await p.mouse.click(...at(761,565));assert.notEqual(await p.evaluate(()=>playback),null)
  await p.waitForFunction(()=>playback===null,null,{timeout:60000});assert.equal(await state(),before);step('mouse shot, music and replay',await p.evaluate(()=>nightsTunes.length)+' tunes')
  await p.mouse.click(...at(38,565));assert.equal(await p.evaluate(()=>screens.name),'menu');await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>screens.open),false);step('menu orb, and Escape back to the game')
  // every board draws and plays one ball
  await p.evaluate(tools)
  const boardsPlayed=await p.evaluate(async()=>{proposed='Quick Play';configure();for(const n of [...names,'tilt'].filter(n=>boards[n])){level.value=n;start();await view.ready();board.aim(-1.2);board.fire();drive(()=>board.state!=='shot'&&board.state!=='spin');render()}return names.length+1})
  step('boards draw and play',boardsPlayed)
  const games=await p.evaluate(()=>{const out={};for(let i=0;i<masters.length;i++){proposed='Quick Play';configure();master.selectedIndex=i;boardChoice.selectedIndex=(i*7)%names.length;go.click();shootAll();render();out[masters[i][1]]=[end,score,styles.length]}return out})
  for(const [k,v] of Object.entries(games))assert.ok(Number.isFinite(v[1]),k);step('whole game with every Master',JSON.stringify(games))
  // Duel against each CPU level and every challenge
  step('duels',JSON.stringify(await p.evaluate(()=>[1,2,3,4].map(i=>{proposed='Duel';rival.selectedIndex=i;rivalMaster.selectedIndex=i*2;configure();boardChoice.selectedIndex=i*5;go.click();shootAll();return [rival.options[i].text,...scores]}))))
  step('challenges',await p.evaluate(()=>{
   for(let i=0;i<tasks.length;i++){
    const q=tasks[i];proposed='Challenge';challenge.selectedIndex=i;configure();go.click()
    if(route.some(n=>!boards[n]))throw Error('missing board in '+q.name)
    if(q.Balls&&board.balls[0]!==+q.Balls)throw Error('balls '+q.name)
    if(q.NumOrange&&board.left!==+q.NumOrange)throw Error('oranges '+q.name)
    if(flag('NoGreens')&&board.world.pegs.some(b=>b.peg.colour===4&&b.peg.variable))throw Error('greens '+q.name)
    shootAll();render()
   }
   return tasks.length
  }))
  // Adventure: win, reload, still on board 2
  await p.evaluate(()=>{proposed='Adventure';configure();go.click();for(const b of board.world.pegs)if(b.peg.colour===2)b.on=false;board.count();const o=board.world.pegs.find(b=>b.peg.colour===2);o.on=true;board.count();board.fire(-1.5);board.hit(board.balllist[0],o,true);drive(()=>!!end)})
  assert.equal(await p.evaluate(()=>end),'win');assert.deepEqual(await p.evaluate(()=>[over.title,over.o.bonus,over.buttons[2].text]),['Level Complete!',100000,'Next Level'])
  await p.reload();await p.waitForFunction(()=>typeof screens==='object'&&screens.name==='menu');assert.equal(await p.evaluate(()=>player.stage),1);step('Adventure progress is kept')
  await p.evaluate(()=>localStorage.setItem(key,'{'));await p.reload();await p.waitForFunction(()=>typeof screens==='object'&&screens.name==='menu');assert.equal(await p.evaluate(()=>player.name),'Guest');step('broken save is replaced')
  // the original menu, level picker and challenge room, with the mouse
  {
   const q=await open({menu:true}),box=await q.locator('canvas').boundingBox(),click=async(x,y)=>{await q.mouse.click(box.x+x*box.width/800,box.y+y*box.height/600)},name=()=>q.evaluate(()=>[screens.name,screens.mode,screens.page[screens.name]])
   await click(680,230);assert.deepEqual(await name(),['levels','quick',0]);await click(455,565);assert.deepEqual(await name(),['levels','quick',1])
   await click(140,170);await q.waitForSelector('dialog[open]');assert.equal(await q.evaluate(()=>[proposed,boardChoice.value].join()),'Quick Play,jimmy1');await q.click('#go');assert.equal(await q.evaluate(()=>[screens.open,level.value].join()),'false,jimmy1')
   await click(38,565);await click(680,370);assert.equal((await name())[1],'duel');await click(30,565);await click(680,510);assert.equal((await name())[0],'challenges')
   await click(140,170);await q.waitForSelector('dialog[open]');assert.equal(await q.evaluate(()=>tasks[challenge.selectedIndex].Id),'1');await q.click('#go');assert.equal(await q.evaluate(()=>board.balls[0]),5)
   const ids=await q.evaluate(()=>[nightsMenu.pages.flatMap(p=>p.tasks.map(t=>t.id)).sort().join(),tasks.map(t=>t.Id).sort().join()]);assert.equal(ids[0],ids[1])
   await q.evaluate(()=>{player.classic=true;player.stage=5;save();configure();openMenu();screens.show('levels','quick')})
   assert.deepEqual(await q.evaluate(()=>{screens.page.levels=0;const out=[screens.locked(0)];screens.page.levels=1;out.push(screens.locked(0));return out}),[false,true]);await q.close();step('menu, level picker and challenge room')
  }
  // phone: drag to aim, let go to fire, nothing wider than the screen
  p=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true});await p.locator('#modes button').nth(1).tap();await p.locator('#go').scrollIntoViewIfNeeded();await p.locator('#go').tap()
  await p.waitForFunction(()=>!lobby.open&&board.state==='aim'&&!board.loading);await p.locator('canvas').scrollIntoViewIfNeeded()
  const small=await p.locator('canvas').boundingBox();assert.ok(small.x>=0&&small.x+small.width<=391,'canvas fits '+JSON.stringify(small))
  await p.touchscreen.tap(small.x+small.width*.6,small.y+small.height*.6);await p.waitForFunction(()=>board.state!=='aim'||board.balls[0]<10,null,{timeout:4000})
  if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,'phone.png')})
  step('touch on a phone screen')
  assert.deepEqual(errors,[])
 }finally{if(errors.length)console.log(errors.slice(0,5));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
