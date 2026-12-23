'use strict'
// Loads one edition. Scripts run in order because later ones use names from earlier ones.
const game=new URLSearchParams(location.search).get('game')
const SCRIPTS={
 Nights:['Nights/boards.js','Nights/fonts.js','Nights/catalog.js','Nights/bonuses.js','Nights/story.js','engine/physics.js','engine/powers.js','engine/texts.js','engine/effects.js','engine/pieces.js','engine/bricks.js','engine/panels.js','engine/dialog.js','engine/curves.js','engine/game.js','engine/cpu.js','engine/master.js','engine/view.js','engine/music.js','engine/screens.js','engine/play.js','modes.js'],
 older:g=>['portals.js','motion.js',g+'/boards.js',g+'/catalog.js',g+'/bonuses.js',g+'/geometry.js','play.js',g+'/story.js','modes.js']
}
function loadScript(src){
 return new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(new Error(src));document.body.append(s)
 })
}
async function loadGame(){
 if(!['Deluxe','Nights','Extreme'].includes(game))return location.replace('index.html')
 const logo=document.querySelector('#logo'),canvas=document.querySelector('canvas')
 if(game==='Nights'){logo.remove();canvas.width=800;canvas.height=600}else logo.src='Deluxe/logo.png'
 document.body.classList.add(game)
 try{for(const src of game==='Nights'?SCRIPTS.Nights:SCRIPTS.older(game))await loadScript(src)}
 catch(error){
  const box=document.querySelector('#loadError');box.hidden=false
  box.textContent='Could not load '+error.message+'. Run "python setup.py" to build the game data from your installed copy, then reload. See README.md.'
 }
}
loadGame()
