const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{let b=await chromium.launch({channel:'chrome'})
try{let p=await b.newPage(),errors=[]
p.on('pageerror',e=>errors.push(String(e)))
await p.goto(require('url').pathToFileURL(__dirname+'/Decompiled/index.html').href)
for(const [g,n,q,addr] of [['Deluxe',10957,'CalcScoreMult','004370b0'],['Nights',12421,'005582b0','005582b0'],['Extreme',10971,'004aae20','004aae20']]){
 await p.selectOption('#edition',g);await p.waitForFunction(n=>data.length===n,n)
 await p.fill('#query',q);await p.waitForFunction(a=>active?.[0]===a,addr,{timeout:5000})
 assert.ok((await p.innerText('#code')).length>80)
 if(g==='Nights')assert.ok(await p.isVisible('#alt'))
 if(g==='Extreme')assert.match(await p.innerText('#locationText'),/alternate/)
 console.log(g,n,addr)
}
assert.deepEqual(errors,[])
}finally{await b.close()}})()
