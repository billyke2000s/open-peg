// Shared by the browser checks. CHROME_PATH picks another Chrome; editions without local data are skipped.
const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path')
const root=path.join(__dirname,'..'),built=g=>fs.existsSync(path.join(root,g,'boards.js'))
const chrome=process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']}:{channel:'chrome'}
// Deluxe and Extreme still run play.js; Nights has its own engine and tests/nights-browser.cjs
const older=['Deluxe','Extreme'].filter(built)
if(!older.length&&!path.basename(process.argv[1]||'').startsWith('nights')&&!path.basename(process.argv[1]||'').startsWith('source'))console.log('Skipped: no Deluxe or Extreme data here. Run setup.py with those games installed.')
module.exports={root,built,older,launch:()=>chromium.launch(chrome)}
