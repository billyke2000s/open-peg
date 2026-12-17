'use strict'

// Keep loading sequential: later scripts consume globals from earlier ones.
function loadScript(src) {
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src=src
  script.onload=resolve
  script.onerror=()=>reject(new Error(src))
  document.body.append(script)
 })
}
async function loadGameScripts(edition) {
 const scripts=['boards.js','catalog.js','bonuses.js','geometry.js'].map(name=>edition+'/'+name)
 scripts.push('play.js',edition+'/story.js','modes.js')
 try {
  for(const src of scripts)await loadScript(src)
 } catch(error) {
  const box=document.getElementById('loadError')
  box.textContent='Unable to load '+error.message+'. Check that all required local data has been generated and reload this page. See README.md for setup instructions.'
  box.hidden=false
  return false
 }
 return true
}
