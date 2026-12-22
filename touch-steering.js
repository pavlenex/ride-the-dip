import {clamp,laneX} from './course.js'
import {steeringRate} from './physics.js'

// A tap commits on lift. Movement locks one axis, so an upward swipe
// doesn't also change lanes and a long press never repeats a tap.
export function touchSteering(jump){
 let gesture=null,target=null,settle=0
 const last=laneX.length-1
 function down(x,y,width){
  gesture={x,y,previous:x,side:x<width/2?-1:1,axis:'',scale:1.7/clamp(width*.1,34,52)}
 }
 function move(x,y,s){
  const g=gesture
  if(!g)return
  const dx=x-g.x,dy=y-g.y
  if(!g.axis){
   if(Math.max(Math.abs(dx),Math.abs(dy))<9)return
   if(Math.abs(dy)>Math.abs(dx))g.axis='vertical'
   else{g.axis='drag';target=s.x}
  }
  if(g.axis==='drag'){
   // Incremental motion lets the thumb reverse immediately at either rail.
   const delta=x-g.previous
   target=clamp(target+delta*g.scale,laneX[0],laneX[last])
   g.previous=x
   if(delta)g.side=Math.sign(delta)
  }else if(g.axis==='vertical'&&dy<=-30){
   g.axis='jump'
   jump()
  }
 }
 function up(x,y,s){
  if(!gesture)return
  move(x,y,s)
  if(!gesture.axis){
   // Rapid taps build on the pending lane even between animation frames.
   const from=target??s.x
   const lane=laneX.reduce((best,pos,i)=>Math.abs(from-pos)<Math.abs(from-laneX[best])?i:best,0)
   target=laneX[clamp(lane+gesture.side,0,last)]
  }
  if(!gesture.axis||gesture.axis==='drag')settle=60
  gesture=null
 }
 function reset(){gesture=null;target=null;settle=0}
 function mask(s){
  if(target===null)return 0
  // Allow half a second for a lane change, then let course drift resume.
  if(gesture?.axis!=='drag'&&settle--<=0){target=null;return 0}
  // Project the remaining coast. Only send ordinary inputs to the replay.
  const stop=s.x+s.dx*(1/steeringRate(s)-1/120)
  const gap=target-stop
  return gap<-.06?1:gap>.06?2:0
 }
 return {down,move,up,reset,mask,get side(){
  if(!gesture||gesture.axis==='vertical'||gesture.axis==='jump')return ''
  return gesture.side<0?'left':'right'
 }}
}
