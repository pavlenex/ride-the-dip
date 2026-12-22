import {initialRide,input,tick,launchSpeed} from './physics.js'
import {stats} from './rules.js'

// One change = tick number and six control bits. Rendering, audio, pauses and
// device refresh rate are independent of the fixed 120 Hz simulation.
const controls=Array.from({length:16},(_,mask)=>new Set(
 ['KeyA','KeyD','KeyW','KeyS'].filter((_,i)=>mask&(1<<i))))
export const maxChanges=10000
export function controlsMask(keys){
 return Number(keys.has('KeyA')||keys.has('ArrowLeft'))|
  (keys.has('KeyD')||keys.has('ArrowRight')?2:0)|
  (keys.has('KeyW')||keys.has('ArrowUp')||keys.has('ShiftLeft')?4:0)|
  (keys.has('KeyS')||keys.has('ArrowDown')?8:0)
}
export function step(s,c,mask,event){
 if(mask&48)input(s,!(mask&16))
 tick(s,c,controls[mask&15],1/120,event)
}
const silent=()=>{}
export function matchesReplay(c,run){
 const trace=run.trace
 if(!Array.isArray(trace)||trace.length>maxChanges)return false
 const ticks=Math.round(run.time*120)
 if(ticks<1||ticks>432000)return false
 let previous=-1
 for(const change of trace){
  const at=Math.floor(change/64)
  if(!Number.isSafeInteger(change)||at<=previous||at>=ticks)return false
  previous=at
 }
 const s=initialRide()
 s.spd=launchSpeed
 let mask=0,j=0
 for(let i=0;i<ticks&&!s.done;i++){
  if(j<trace.length&&Math.floor(trace[j]/64)===i)mask=trace[j++]%64
  step(s,c,mask,silent)
  mask&=15
 }
 // Allow a tick of variation at the finish, never a different score.
 if(!s.done)step(s,c,mask,silent)
 const actual=stats(s)
 return s.done&&Math.abs(actual.time-run.time)<.01&&
  Object.keys(actual).every(k=>k==='time'||actual[k]===run[k])
}
