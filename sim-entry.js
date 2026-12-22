import {touchSteering} from './touch-steering.js'
import {step,matchesReplay} from './replay.js'
import {course,initial,laneX} from './course.js'
import {initialRide,tick,input,cruise,launchSpeed} from './physics.js'
import assert from 'node:assert'
import {stats,validRun,rulesVersion,courseId} from './rules.js'
const c=course(initial()),k=new Set()
console.log(c.length,c.drop,c.change,c.obstacles.length,c.obstacles.slice(0,4))
for(const play of ['none','steer','jump','risk','boost','brake']){
 let st=initialRide(),events={}
 k.clear();st.spd=launchSpeed
 const fire=name=>events[name]=1+(events[name]||0)
 while(!st.done&&st.time<1200){
  k.clear()
  let b=c.obstacles[st.next]
  if(play==='steer'&&b){
   const target=b.x>0?-2.54:2.54
   if(Math.abs(st.x+st.dx*.075-target)>.12)k.add(st.x+st.dx*.075<target?'KeyD':'KeyA')
  }
  if(play==='boost')k.add('KeyW')
  if(play==='brake')k.add('KeyS')
  if((play==='jump'||play==='risk')&&b&&b.d-st.d<st.spd*.51&&!st.flight)input(st)
  if(st.flight>(play==='jump'?.06:.79)&&!st.spin)input(st,true)
  tick(st,c,k,1/120,fire)
  assert.ok(Number.isFinite(st.x+st.d+st.spd+st.air+st.score+st.flip))
  assert.ok(Math.abs(st.x)<4.85)
 }
 assert.equal(st.done,true);assert.equal(st.next,c.obstacles.length)
 assert.ok(validRun({...stats(st),id:'a'.repeat(32),version:rulesVersion,courseId:courseId(c.end),end:c.end},c.end),play)
 if(play==='steer'||play==='jump'){
  assert.equal(st.hits,0);assert.equal(st.passed,c.obstacles.length)
 }
 console.log(play,st.time.toFixed(2),st.hits,st.passed,events)
}

// Verify elevation, including the deepest single-candle dips, separately from steering.
const verifyProfile=route=>{
 let descent=0,maxError=0
 for(let i=0;i<=288;i++){
  const d=route.distanceAt(i/288)
  const expected=(route.values[i]-route.values[0])*route.metersPerDollar
  maxError=Math.max(maxError,Math.abs(expected-route.H(d)))
  assert.ok(Math.abs(route.progress(d)-i/288)<1e-10)
  if(!i)continue
  const prev=route.distanceAt((i-1)/288)
  const direction=Math.sign(route.values[i]-route.values[i-1])
  let h=route.H(prev)
  descent+=Math.max(0,h-route.H(d))
  for(let j=1;j<=20;j++){
   const next=route.H(prev+(d-prev)*j/20)
   assert.ok(direction*(next-h)>=-1e-7)
   if(!direction)assert.ok(Math.abs(next-h)<1e-7)
   h=next
  }
 }
 assert.ok(maxError<1e-7)
 assert.equal(route.drop,Math.round(descent))
 assert.ok(Number.isFinite(route.trailLength)&&route.trailLength>=route.length)
 return maxError
}
console.log('Maximum elevation error in meters',verifyProfile(c))
const data=initial()
for(const [last,expected] of [[9799.99,'rain'],[9800,'overcast'],[9800.01,'overcast'],[10000,'overcast'],[10000.01,'sunny']]){
 const prices=[[data.end-86400,10000],[data.end-43200,8800],[data.end,last]]
 const route=course({...data,prices})
 assert.equal(route.weather,expected)
}
console.log('Weather at and around -2% and 0% passed')
for(const value of [i=>40000, i=>42000-i*5, i=>40000+i*7, i=>44000-(i===165?5000:0),i=>43980+60*(i%2)]){
 const prices=Array.from({length:289},(_,i)=>[data.end-86400+300*i,value(i)])
 const route=course({...data,prices})
 verifyProfile(route)
 const s=initialRide()
 while(!s.done&&s.time<900)tick(s,route,new Set(),1/120,()=>{})
 assert.ok(s.done)
}
console.log('Flat, rising, falling, single-dip and alternating routes passed')
const state=initialRide();k.clear();state.spd=30
let maximum=0,peak=0
for(let i=0;i<1800;i++){
 if(i===120)input(state)
 tick(state,c,k,1/120,()=>{})
 maximum=Math.max(maximum,state.rpm)
 peak=Math.max(peak,state.air)
 assert.ok(Math.abs(state.spring)<.16)
}
console.log('Peak cadence',Math.round(maximum),'rpm; jump',peak.toFixed(2),'meters')
assert.ok(maximum<97&&peak>2.4)

// Isolate each pickup and penalty on level ground with the real 120 Hz step.
const clearLane={...c,obstacles:[],packs:[],hazards:[],dip:null,drink:{d:5000,x:3.73},B:()=>0,V:()=>0,S:()=>0,pitch:()=>0}
// A tap can start and finish between frames. Feed only the resulting
// steering bits into the same simulation used to validate a ranked ride.
{
 let buttons=0,jumps=0
 const steer=touchSteering(()=>{buttons|=16;jumps++}),s=initialRide(),trace=[]
 const route={...clearLane,length:500}
 s.spd=launchSpeed
 let ticks=0,lastMask=0
 function advance(count,action=0){
  for(let i=0;i<count;i++){
   const mask=steer.mask(s)|action|buttons
   if(mask!==lastMask)trace.push(ticks*64+mask)
   lastMask=mask&15;ticks++;buttons=0
   step(s,route,mask,()=>{})
  }
 }
 const tap=x=>{steer.down(x,400,390);steer.up(x,400,s)}
 const inLane=i=>assert.ok(Math.abs(s.x-laneX[i])<.1,'lane '+i+' at '+s.x)
 tap(70);advance(60);inLane(1)
 tap(300);tap(300);advance(80,8);inLane(3)
 // Finger jitter and an extended press still count as one lane on lift.
 steer.down(70,400,390);steer.move(75,404,s);advance(90);inLane(3)
 steer.up(75,404,s);advance(60);inLane(2)
 // Both directions work on the same half of the screen.
 steer.down(75,400,390);steer.move(114,400,s);advance(60,4);inLane(3)
 steer.move(36,400,s);advance(60);inLane(1)
 steer.up(36,400,s);advance(60);inLane(1)
 // A drag clamps at the rail. Reversing has no dead travel.
 steer.down(100,400,390);steer.move(350,400,s);advance(90);inLane(4)
 steer.up(311,400,s);advance(60);inLane(3)
 steer.down(75,400,390);steer.move(75,386,s);steer.up(75,386,s)
 assert.equal(jumps,0)
 steer.down(300,400,390);steer.move(304,356,s);steer.move(308,310,s);steer.up(310,280,s)
 advance(14);assert.equal(jumps,1);assert.ok(s.air>0);inLane(3)
 // A fast swipe may arrive with only down/up. A second swipe flips.
 steer.down(70,400,390);steer.up(70,340,s);advance(5)
 assert.equal(jumps,2);assert.ok(s.spin>0);inLane(3)
 advance(145)
 steer.down(300,400,390);steer.move(200,400,s);steer.reset();advance(60);inLane(3)
 while(!s.done&&ticks<3000)advance(1)
 assert.ok(matchesReplay(route,{...stats(s),trace}))
 console.log('Tap timing, one-thumb drag, reversal, boost, brake, swipe, flip, cancel and replay passed')
}
function testRide(fields={},start={}){
 const test={...clearLane,...fields}
 const rider=Object.assign(initialRide(),{spd:cruise,score:1000},start)
 const events=[]
 function advance(seconds,keys=[]){
  const down=new Set(keys)
  for(let i=0;i<Math.round(seconds*120);i++)tick(rider,test,down,1/120,(n,v)=>events.push([n,v]))
 }
 return {rider,advance,events}
}
for(const token of ['ETH','SOL','XRP','LTC']){
 const object={type:'alt',x:0,d:5,label:token,cost:100}
 const route={hazards:[object]}
 const test=testRide(route)
 test.advance(1)
 assert.equal(test.rider.score,900);assert.equal(test.rider.lost,100)
 assert.equal(test.rider.altHits,1);assert.equal(test.rider.hits,0)
 assert.equal(test.rider.spd,cruise);assert.ok(Math.abs(test.rider.fuel-73.8)<.001)
 assert.equal(test.events.filter(e=>e[0]==='penalty').length,1)
 const avoid=testRide(route,{x:-3})
 avoid.advance(1);assert.equal(avoid.rider.score,1000)
 const floor=testRide(route,{score:50})
 floor.advance(1);assert.equal(floor.rider.score,0);assert.equal(floor.rider.lost,50)
}
const walker={type:'walker',cost:250,phase:0,rate:.85,d:4,label:'Gold Bug'}
const pedestrian=testRide({hazards:[walker]})
pedestrian.advance(.9);assert.equal(pedestrian.rider.pedHits,1)
assert.equal(pedestrian.rider.score,750);assert.equal(pedestrian.rider.spd,cruise)
assert.equal(pedestrian.rider.wipe,0)
const jumper=testRide({hazards:[{...walker,d:14,phase:-.43}]})
input(jumper.rider);jumper.advance(1.3);assert.equal(jumper.rider.score,1000)
const gold=testRide({packs:[{d:4,x:0,type:'coin'}]})
gold.advance(.8);assert.equal(gold.rider.score,1100)
const bolt=testRide({packs:[{d:4,x:0,type:'pad'}]})
bolt.advance(.8);assert.ok(bolt.rider.spd>42)
const handoff=testRide({drink:{d:4,x:3.73}},{x:3.73})
handoff.advance(1);assert.equal(handoff.rider.fuel,100);assert.ok(handoff.rider.spd>61)
assert.ok(handoff.rider.energy>4&&handoff.rider.energy<4.3)
handoff.advance(5);assert.equal(handoff.rider.energy,0)
assert.equal(handoff.events.filter(e=>e[0]==='energy').length,1)
const miss=testRide({drink:{d:4,x:3.73}})
miss.advance(1);assert.equal(miss.rider.drank,false)
assert.ok(c.hazards.every((h,i)=>c.obstacles.every(b=>Math.abs(h.d-b.d)>=11)&&(!i||h.d-c.hazards[i-1].d>=72)))
assert.ok(c.hazards.every(h=>Math.abs(h.d-c.drink.d)>=36))
console.log('BTC, altcoins, pedestrians, Lightning lanes, drink handoff and missed pickup passed')

// A flip must land after an actual overhead pass, once per jump.
for(const [blocks,bonus] of [[[],0],[[{x:0,d:17}],400],[[{x:3,d:17}],0],[[{x:0,d:14},{x:0,d:19}],400]]){
 const test=testRide({obstacles:blocks})
 input(test.rider);test.advance(.1);input(test.rider,true);test.advance(1)
 assert.equal(test.rider.flips,bonus/400)
 assert.equal(test.rider.score,1000+test.rider.hops*150+test.rider.passed*50+bonus)
 input(test.rider);test.advance(.1);input(test.rider,true);test.advance(1.2,['KeyS'])
 assert.equal(test.rider.flips,bonus/400)
}
console.log('One flip reward per landed block jump, no stationary farming')
const qRoute={dip:{start:0}}
const caught=testRide(qRoute)
caught.advance(2.7);assert.equal(caught.rider.escape,-1);assert.ok(caught.rider.spd>cruise*.54&&caught.rider.spd<cruise*.58)
assert.equal(caught.rider.wipe,0);assert.equal(caught.rider.score,1000)
const dodge=testRide(qRoute)
dodge.advance(1.4);dodge.advance(.33,['KeyD']);dodge.advance(6)
assert.equal(dodge.rider.escape,1);assert.equal(dodge.rider.score,1500)
assert.equal(dodge.events.filter(e=>e[0]==='escaped').length,1)
const leap=testRide(qRoute)
leap.advance(2.12);input(leap.rider);leap.advance(4)
assert.equal(leap.rider.score,1500)
const chart=course({...data,prices:[[data.end-86400,50000],[data.end-86400+600,48000],[data.end-43200,62000],[data.end,52000]]})
assert.equal(chart.dip.to,288);assert.equal(chart.dip.from,144)
assert.equal(course({...data,prices:[[data.end-86400,45000],[data.end,47000]]}).dip,null)
console.log('Largest drawdown, no dip, lock, grab, steering, jump and one-time +500 passed')

// Run the real Three.js projection without a GPU. Only the decorative flag
// textures need a stub canvas. Sample the chart sweep and camera dive separately.
import {makeMap} from './preview.js'
import {Vector3} from 'three'
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
try{
 for(const [w,h] of [[1280,720],[390,844],[844,390]]){
  const l=w<680?26:Math.max(66,w*.081),r=w-(w<680?37:Math.max(88,w*.086))
  const top=h*(w<680?.39:.365),bottom=h*(w<680?.676:.697)
  const values=w===390?[...c.values].reverse():c.values
  const map=makeMap({...c,values},{w,h,l,r,top,bottom})
  let scissor=false
  const renderer={
   clear(){},setScissor(){},setScissorTest(v){scissor=v},
   render(scene,camera){
    const base=new Vector3(0,0,0).project(camera),up=new Vector3(0,1,0).project(camera)
    assert.ok(up.y>base.y,'The map camera must stay upright')
   }
  }
  for(const t of [0,1.42,2.5,3.1,3.61]){
   map.render(renderer,w/h,t)
   assert.ok(!scissor)
   if(t>2.73)continue
   values.forEach((value,i)=>{
    const [x,y]=map.project(i/288)
    assert.ok(Math.abs(x*w-(l+i*(r-l)/288))<.01)
    assert.ok(Math.abs(y*h-(bottom-(value-c.low)/c.range*(bottom-top)))<.01)
   })
  }
  map.free()
 }
}finally{delete globalThis.document}
console.log('Upright preview, 289 chart positions, camera dive and scissor reset passed')
