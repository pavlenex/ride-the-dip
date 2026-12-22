import {clamp,laneX} from './course.js'
import {steeringRate} from './physics.js'

// Generate ordinary steering inputs so touch rides replay like keyboard rides.
export function touchSteering(){
 let direction=0,lane=null,age=0
 const last=laneX.length-1
 function press(side,s){
  // Rapid taps build on the pending lane even between animation frames.
  const from=lane??laneX.reduce((best,x,i)=>Math.abs(s.x-x)<Math.abs(s.x-laneX[best])?i:best,0)
  lane=clamp(from+side,0,last)
  direction=side
  age=0
 }
 function release(){direction=0}
 function reset(){direction=0;lane=null}
 function mask(s){
  if(lane===null&&!direction)return 0
  // At 120 Hz a held thumb takes over after 1/6 s. Let a short tap
  // finish its lane change, then give control back to the course drift.
  if(++age>20&&direction)lane=null
  if(!direction&&age>60){reset();return 0}
  const target=laneX[lane??(direction<0?0:last)]
  // Sum the diminishing sideways velocity after releasing the key.
  const stop=s.x+s.dx*(1/steeringRate(s)-1/120)
  const gap=target-stop
  return gap<-.06?1:gap>.06?2:0
 }
 return {press,release,reset,mask}
}
