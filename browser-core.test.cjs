const {test}=require('node:test'),assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs')
const source=name=>fs.readFileSync(__dirname+'/'+name,'utf8')
function loader(fail){
 const loaded=[],box={hidden:true},context=vm.createContext({document:{
  createElement:()=>({}),getElementById:()=>box,
  body:{append(script){loaded.push(script.src);queueMicrotask(()=>script.src===fail?script.onerror():script.onload())}}
 }})
 vm.runInContext(source('bootstrap.js'),context)
 return {loaded,box,run:()=>vm.runInContext("loadGameScripts('Test')",context)}
}
test('script loading proceeds in dependency order',async()=>{
 const {run,loaded,box}=loader()
 assert.equal(await run(),true)
 assert.deepEqual(loaded,['Test/boards.js','Test/catalog.js','Test/bonuses.js','Test/geometry.js','play.js','Test/story.js','modes.js'])
 assert.equal(box.hidden,true)
})
test('missing dependency stops loading and provides a visible diagnostic',async()=>{
 const {run,loaded,box}=loader('Test/catalog.js')
 assert.equal(await run(),false)
 assert.deepEqual(loaded,['Test/boards.js','Test/catalog.js'])
 assert.equal(box.hidden,false)
 assert.match(box.textContent,/Test\/catalog\.js/)
})
function runtime(){
 const canvas={getContext:()=>({})},listeners={},replay={disabled:false,blur(){}}
 const context=vm.createContext({canvas,document:{
  querySelector:()=>canvas,addEventListener:(name,fn)=>listeners[name]=fn
 },catalog:{stages:[]},boards:{},window:{boards:{}},game:'Test',edition:{},Image:class{},sound:{},
 level:{},reset:{},replay,lobby:{open:false},cpu:false,turn:0,elapsed:0,performance:{now:()=>0}})
 const run=s=>vm.runInContext(s,context)
 run(source('play.js'))
 run('items=[];flying=[];particles=[];powers={};shot=null;end=null;angle=1.57')
 return {run,listeners,canvas,replay}
}
test('keyboard only aims when idle and never hijacks interactive controls',()=>{
 const {run,listeners}=runtime()
 function key(key,control=false){
  let prevented=false
  listeners.keydown({key,code:key,target:{closest:()=>control},preventDefault(){prevented=true}})
  return prevented
 }
 assert.equal(key('ArrowUp'),false)
 assert.equal(key('ArrowLeft',true),false)
 assert.equal(run('angle'),1.57)
 assert.equal(key('ArrowLeft'),true)
 assert.ok(run('angle')>1.57)
 run('shot={};angle=1.57')
 key('ArrowRight')
 assert.equal(run('angle'),1.57)
})
test('secondary pointers and non-primary buttons do not trigger a shot',()=>{
 const {run,canvas}=runtime()
 run('launch=()=>{throw new Error("unexpected launch")}')
 canvas.onpointerdown({isPrimary:false,button:0})
 canvas.onpointerdown({isPrimary:true,button:2})
})
test('empty replay cannot start and recorded frames are detached',()=>{
 const {run,replay}=runtime()
 replay.onclick()
 assert.equal(run('playback'),null)
 run('items=[{x:1,y:2,k:0}];shot={x:1,y:2};flying=[shot];particles=[[1,2,3,4]];powers={test:2};captureShot();items[0].x=9;shot.x=9;particles[0][0]=9;powers.test=0')
 assert.equal(run('recording[0].items[0].x'),1)
 assert.equal(run('recording[0].flying[0].x'),1)
 assert.equal(run('recording[0].particles[0][0]'),1)
 assert.equal(run('recording[0].powers.test'),2)
 assert.equal(run('recording[0].shot'),true)
})
