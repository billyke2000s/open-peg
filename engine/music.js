// Board music for Peggle Nights. Spec: docs/nights-spec/screen.md "Music".
// Each tune is six loops of 64 rows. Fewer oranges left means a higher loop, and a change waits for the next 16-row bar.
;(scope=>{
'use strict'
const BARS=4
// 1 to 6 by orange pegs left (0046a0b0)
const intensity=left=>left<4?6:left<7?5:left<11?4:left<16?3:left<21?2:1
class Music{
 constructor(names,folder){this.names=names;this.folder=folder;this.volume=.3;this.muted=false;this.next=0;this.ready={};this.list=[...names].sort(()=>Math.random()-.5)}
 // needs a click first, so the page calls it from Start
 wake(){
  if(!this.ctx){this.ctx=new AudioContext();this.gain=this.ctx.createGain();this.gain.connect(this.ctx.destination);this.level(this.muted)}
  if(this.ctx.state==='suspended')this.ctx.resume()
 }
 level(muted){this.muted=muted;if(this.gain)this.gain.gain.value=muted?0:this.volume}
 load(name){
  return this.ready[name]??=(async()=>{
   if(!scope.tunes?.[name])await new Promise((ok,no)=>{const s=document.createElement('script');s.src=this.folder+'/tune-'+name+'.js';s.onload=ok;s.onerror=()=>no(Error('no '+name));document.body.append(s)})
   const loops=scope.tunes[name];delete scope.tunes[name]
   return Promise.all(loops.map(async([length,data])=>({length,sound:await this.ctx.decodeAudioData(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)})))
  })()
 }
 // every board takes the next tune of a shuffled list (004082b0)
 async board(left){
  this.stop();if(!this.list.length)return
  this.wake();const turn=this.turn=(this.turn||0)+1,name=this.list[this.next++%this.list.length]
  this.want=intensity(left)
  try{const loops=await this.load(name);if(turn!==this.turn)return;this.loops=loops;this.play(this.want,this.ctx.currentTime+.05)}catch(e){console.warn('Board music',e.message)}
 }
 play(n,at){
  const l=this.loops[n-1],s=this.ctx.createBufferSource();s.buffer=l.sound;s.loop=true;s.loopEnd=Math.min(l.length,l.sound.duration);s.connect(this.gain);s.start(at)
  this.now?.source.stop(at);this.now={source:s,n,at,length:s.loopEnd}
 }
 // the music only climbs, and only when a hit takes the count past a step
 oranges(left){
  const n=intensity(left);if(n<=this.want)return
  this.want=n;if(!this.now)return
  const bar=this.now.length/BARS,t=this.ctx.currentTime,at=t<this.now.at?this.now.at+bar:this.now.at+Math.ceil((t-this.now.at+.02)/bar)*bar
  this.play(n,at)
 }
 stop(){this.turn=(this.turn||0)+1;this.now?.source.stop();this.now=this.loops=null}
}
scope.NightsMusic=Music;Music.intensity=intensity
})(globalThis)
