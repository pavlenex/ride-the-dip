import * as T from 'three'
import {characterName} from './portraits.js'
export {facesReady} from './portraits.js'
import {world} from './world.js'
import {bike} from './rider.js'
import {items} from './items.js'
import {dispose} from './geo.js'
import {initialRide,launchSpeed} from './physics.js'
import {touchSteering} from './touch-steering.js'
import {step,controlsMask,maxChanges} from './replay.js'
import {clamp,lerp,cash,when} from './course.js'
import {mixer} from './audio.js'
import {quantumHand} from './quantum.js'
import {grab,energySeconds} from './hazards.js'
const $=id=>document.getElementById(id)
import {formatTime} from './score-data.js'
export function ride(renderer,c,opts){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(65,innerWidth/innerHeight,.08,980)
 const sound=mixer(opts.sound),key=new Set()
 const wet=c.weather==='rain'
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let resumeIn=0,buttons=0,lastMask=0,ticks=0
 const trail=world(c,scene),animate=bike(scene,c.weather),things=items(scene,c,$('labels'))
 const hand=c.dip?quantumHand(scene,c):null
 const controller=new AbortController()
 const on=(el,e,f)=>el.addEventListener(e,f,{signal:controller.signal})
 let st=initialRide(),phase='setup',t=0,paused=false,rem=0,stamp=-1,jolt=0,lastCount=-1,msgTime=0
 const before={},visual={}
 const fields=['time','d','x','dx','dist','air','lean','spring','crank','boost','spd','flight']
 let lossUntil=0
 let manualGuide=false
 const showGuide=open=>{
  $('tips').hidden=!open
  $('guideBtn').setAttribute('aria-expanded',String(open))
 }
 on($('guideBtn'),'click',()=>{manualGuide=true;showGuide($('tips').hidden);$('guideBtn').blur()})
 let tracking=false,camX=0,camH=0,camYaw=0,camSlope=0,camRoll=0,camFov=0,camImpact=0
 // Reuse particle records and GPU buffers throughout the ride.
 const particles=Array.from({length:128},()=>({}))
 let active=0
 const particleColor=new T.Color(),dots=new T.InstancedMesh(new T.DodecahedronGeometry(.075),new T.MeshBasicMaterial(),particles.length)
 dots.frustumCulled=false;scene.add(dots)
 const dummy=new T.Object3D(),flyTarget=new T.Vector3(),v=new T.Vector3(),look=new T.Vector3()
 function burst(n=1,mode=0){
  const d=st.d-.6,x=c.X(d)+st.x,y=c.H(d,st.x)
  for(let i=0;i<n&&active<particles.length;i++){
   const p=particles[active++]
   p.x=x;p.z=-d
   if(wet&&!mode){
    p.y=y+.08;p.vx=(Math.random()<.5?-1:1)*(.6+Math.random()*1.8);p.vy=1+Math.random()*2
    p.vz=1.4+Math.random()*2.1;p.life=.17+Math.random()*.11;p.mode=3
   }else{
    p.y=y+.2;p.vx=(Math.random()-.5)*(mode?11:1.8);p.vy=Math.random()*(mode?8:1.7)
    p.vz=Math.random()*3;p.life=mode?.64:.34;p.mode=mode
   }
  }
 }
 function dust(dt){
  if(phase==='race'&&st.air<.01&&Math.random()<dt*(st.boost>.1?125:53))burst(1+(wet?2:0)+Math.floor(st.boost*3))
  let n=0
  for(let i=active-1;i>=0;i--){
   const p=particles[i]
   p.life-=dt
   if(p.life<0){particles[i]=particles[--active];particles[active]=p;continue}
   p.vy-=dt*(p.mode?13:2);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
   dummy.position.set(p.x,p.y,p.z);dummy.scale.setScalar((p.mode===3?1.8:p.mode?4:3)*p.life);dummy.rotation.set(p.life*3,p.x*3,p.life);dummy.updateMatrix()
   dots.setMatrixAt(n,dummy.matrix);dots.setColorAt(n,particleColor.setHex(p.mode===3?(n%2?0xc7eafa:0x92b4cc):p.mode===2?(n%2?0x7d4ce9:0xd9bcff):p.mode?(n%2?0xff7006:0xffcd1f):st.pad>0?0xffde00:st.boost>.45?0x55ffca:0xdfb583));n++
  }
  dots.count=n;dots.instanceMatrix.needsUpdate=true;if(dots.instanceColor)dots.instanceColor.needsUpdate=true
 }
 function say(msg,color='#fff'){
  $('pop').textContent=msg;$('pop').style.color=color;msgTime=t+1.05
 }
 function event(name,val){
  sound.event(name)
  if(name==='crash'){stopSteering();jolt=1;say('OUCH!  '+val,'#ffda58');burst(32,val==='Faceplant!'?1:2)}
  if(name==='coin'){say('₿  +100','#ffe257');burst(6,1)}
  if(name==='penalty'){
   lossUntil=t+1.25
   $('loss').textContent=characterName(val.label)+(val.loss?'  −'+val.loss:'  ·  0 PTS')
   $('gauge').classList.add('deduction')
  }
  if(name==='boost')say('⚡ TURBO!','#ffdf16')
  if(name==='energy'){say('SUPER BOOST!','#c8ff61');burst(20,4)}
  if(name==='flip')say('BACKFLIP +400','#ffe660')
  if(name==='combo')say(val+' CLEAN!')
  if(name==='clear')say('BLOCK HOP +200')
  if(name==='bump')jolt=.36
  if(name==='land')burst(6)
 }
 function camera(dt){
  const {d,x,lean,air,boost,spd,wipe}=visual
  const fly=phase==='fly'?(1-clamp(t/1.7,0,1))**2:0
  const alpha=hz=>tracking?1-Math.exp(-dt*hz):1
  // Filter the offsets, keeping the camera locked to distance along the course.
  camX=lerp(camX,x*.9+lean*.2,alpha(15))
  camH=lerp(camH,air*.54+.19*boost,alpha(9.5))
  camImpact=lerp(camImpact,wipe,alpha(7))
  camYaw=lerp(camYaw,Math.atan((c.X(d+10)-c.X(d-5))/15),alpha(13))
  // Position the camera around the rider. The horizon stays visible as a crest falls away.
  const slope=(c.H(d+14)-c.H(d-8))/22
  camSlope=lerp(camSlope,Math.atan(slope),alpha(7.8))
  camRoll=lerp(camRoll,-lean*.049+c.B(d)*.32,alpha(8))
  const down=clamp(-camSlope,0,1)
  camFov=lerp(camFov,(innerHeight>innerWidth?78:65)+boost*8+Math.min(3,spd*.081)+down*12,alpha(6))
  cam.fov=camFov;cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
  // Orbit at a consistent distance. Raise the arm on a drop instead of backing away.
  const radius=(innerWidth<620?5.66:5.27)+camImpact*1.12
  const base=c.H(d,camX),ax=c.X(d)+camX
  const lift=base+.97+camH*.87
  const front=Math.cos(camYaw),side=Math.sin(camYaw)
  let arm=clamp(.354-camSlope*.7,.018,1.24)
  // The ground behind the rider can rise much faster than a smoothed camera angle.
  for(let i=0;i<3;i++){
   const z=radius*Math.cos(arm)
   const high=c.H(d-z*front,camX)-base
   arm=Math.max(arm,Math.min(1.33,Math.atan2(high,z)+.105))
  }
  const reach=radius*Math.cos(arm)
  v.set(ax-side*reach,base+.97+radius*Math.sin(arm)+camH,-d+front*reach)
  const sight=Math.atan2(lift-v.y,reach)+.139+.018*down
  look.set(ax+side*6-camX*.1,v.y+(reach+6)*Math.tan(sight),-d-front*6)
  if(fly>0){
   const d0=d-52*fly
   v.set(lerp(v.x,ax-16,fly),Math.max(v.y+fly*40,c.H(d0)+2.3),v.z+52*fly)
   const end=d+66
   look.lerp(flyTarget.set(c.X(end),c.H(end)+7,-end),fly)
  }
  cam.position.copy(v);tracking=true
  if(reduced.matches)jolt=0
  cam.position.x+=jolt*Math.sin(t*48)*.105;cam.position.y+=jolt*Math.sin(t*36)*.086
  cam.lookAt(look);cam.rotateZ(camRoll+jolt*.013*Math.sin(t*49)-fly*.156)
  jolt*=Math.exp(-dt*7)
 }
 // The simulation runs at 120 Hz. Only change a DOM value when its
 // displayed digits change, and cap the running clock at 30 updates/s.
 const hud={}
 function display(){
  if(t>=lossUntil&&lossUntil){$('gauge').classList.remove('deduction');lossUntil=0}
  const clockTick=Math.floor(st.time*30)
  if(hud.clock!==clockTick||st.done){hud.clock=clockTick;$('time').textContent=formatTime(st.time)}
  const speed=Math.round(st.spd*3.6)
  if(speed!==hud.speed){hud.speed=speed;$('speed').textContent=speed}
  if(st.score!==hud.score){hud.score=st.score;$('score').textContent=st.score.toLocaleString('en-US')+' PTS'}
  const charged=st.energy>0,turbo=!charged&&st.pad>0
  if(hud.charged!==charged){hud.charged=charged;$('gauge').classList.toggle('charged',charged)}
  if(hud.turbo!==turbo){hud.turbo=turbo;$('gauge').classList.toggle('turbo',turbo)}
  const label=charged?'⚡ '+st.energy.toFixed(1)+'s':turbo?'⚡ TURBO':'⚡ BOOST'
  if(label!==hud.label){hud.label=label;$('boostLabel').textContent=label}
  const fill=Math.round((charged?st.energy/energySeconds:st.fuel/100)*500)
  if(fill!==hud.fill){hud.fill=fill;$('fill').style.transform='scaleX('+fill/500+')'}
  if(st.next!==hud.next){hud.next=st.next;$('pass').textContent=st.next+' / '+c.obstacles.length+' BLOCKS'}
  if(!manualGuide&&st.time>=12&&!$('tips').hidden)showGuide(false)
  const alert=st.quantum>=0&&st.quantum<grab.end
  if(hud.alert!==alert){hud.alert=alert;$('quantum').hidden=!alert}
  if(alert){
   const locked=st.quantum>=grab.lock
   const progress=locked?1-(st.quantum-grab.lock)/(grab.close-grab.lock):st.quantum/grab.lock
   $('grabTime').style.transform='scaleX('+clamp(progress,0,1)+')'
   const status=st.escape===1?'safe':locked?'locked':''
   if(hud.status!==status){hud.status=status;$('quantum').className=status}
   const text=st.escape===1?'ESCAPED  +'+grab.bonus:st.escape===-1?'CAUGHT!':locked?'DODGE OR JUMP!':'TRACKING YOU…'
   if($('warning').textContent!==text)$('warning').textContent=text
  }
  const alpha=alert?0:clamp((msgTime-t)*4,0,1)
  if(hud.alpha!==alpha){hud.alpha=alpha;$('pop').style.opacity=alpha}
  if(alpha)$('pop').style.transform='translate(-50%,'+Math.round((msgTime-t)*16)+'px) skewX(-9deg)'
  if(st.time-stamp>.07||st.time===0){
   stamp=st.time;const q=c.progress(st.d)
   const degrees=Math.round(c.pitch(st.d)*180/Math.PI)
   $('grade').textContent=(degrees<-1?'↘ ':degrees>1?'↗ ':'')+Math.abs(degrees)+'°'
   $('grade').style.color=degrees<-1?'#ffb279':degrees>1?'#6ef4b9':'#fff'
   opts.plot($('spark'),q);$('atPrice').textContent=cash(c.price(q));$('atHour').textContent=when(c.end-86400*(1-q))+' UTC'
  }
 }
 function draw(dt){
  // Interpolate the two last physics samples on high and variable refresh displays.
  Object.assign(visual,st)
  if(!st.done&&before.d!==undefined&&phase==='race'){
   const f=clamp(rem*120,0,1)
   for(const k of fields)visual[k]=lerp(before[k],st[k],f)
   if(Math.abs(st.flip-before.flip)<Math.PI)visual.flip=lerp(before.flip,st.flip,f)
  }
  trail.update(visual.d);animate(visual,c,t);camera(dt);dust(dt);things.update(visual,cam,t)
  hand?.(visual)
  trail.rain?.(cam,dt)
  renderer.render(scene,cam)
 }
 const surface=$('steer'),steering=touchSteering(()=>press('Space'))
 let finger=null
 function stopSteering(){
  finger=null;delete surface.dataset.side;steering.reset()
 }
 function hint(){
  const side=steering.side
  if(side!==surface.dataset.side){
   if(side)surface.dataset.side=side
   else delete surface.dataset.side
  }
 }
 on(surface,'pointerdown',e=>{
  if(e.button!==0||finger!==null||paused||resumeIn||phase!=='race'||st.wipe)return
  e.preventDefault()
  surface.setPointerCapture(e.pointerId)
  finger=e.pointerId
  steering.down(e.clientX,e.clientY,innerWidth)
  hint()
 })
 on(surface,'pointermove',e=>{
  if(e.pointerId!==finger)return
  steering.move(e.clientX,e.clientY,st)
  hint()
 })
 on(surface,'pointerup',e=>{
  if(e.pointerId!==finger)return
  steering.up(e.clientX,e.clientY,st)
  finger=null;delete surface.dataset.side
 })
 for(const type of ['pointercancel','lostpointercapture'])on(surface,type,e=>{
  if(e.pointerId===finger)stopSteering()
 })
 function clearControls(){
  stopSteering();key.clear();buttons=0
  for(const el of document.querySelectorAll('[data-k]'))el.classList.remove('pressed')
 }
 function launch(skip=false){
  manualGuide=false;showGuide(true)
  lossUntil=0;$('gauge').classList.remove('deduction');$('loss').textContent=''
  st=initialRide();st.trace=[];lastMask=ticks=0;opts.onStart();before.d=undefined;tracking=false;clearControls();stamp=-1;jolt=0;msgTime=0;active=0
  for(let light of trail.lights)light.material.color.setHex(0x411418)
  rem=0;resumeIn=0;paused=false;lastCount=-1;phase='fly';t=skip||reduced.matches?1.78:0
  sound.power(true);document.body.className='counting';$('countdown').textContent=''
  $('flash').style.opacity=skip||reduced.matches?0:1
  draw(0);display()
 }
 function frame(dt){
  if(paused||phase==='done')return
  if(resumeIn>0){
   resumeIn=Math.max(0,resumeIn-dt)
   $('countdown').textContent=resumeIn?Math.ceil(resumeIn):''
   return
  }
  t+=dt
  if(phase==='fly'){
   $('flash').style.opacity=reduced.matches?0:clamp(1-t*2.8,0,1)
   const n=Math.ceil((3.4-t)/.55)
   if(n<=3&&n!==lastCount){
    lastCount=n
    for(let i=0;i<3;i++)trail.lights[i].material.color.setHex(n<=0?0x3dff88:i<=3-n?0xff1614:0x411418)
    $('countdown').textContent=n>0?n:'GO!'
    sound.tone(n>0?330:660,n>0?330:915,.26,.24,'triangle')
    if(n<=0){phase='race';document.body.className='race';st.spd=launchSpeed}
   }
  }else{
   rem+=dt
   while(rem>=1/120&&!st.done){
    for(const k of fields)before[k]=st[k]
    before.flip=st.flip
    const mask=controlsMask(key)|buttons|steering.mask(st)
    if((mask!==lastMask||buttons)&&st.trace.length<=maxChanges)st.trace.push(ticks*64+mask)
    ticks++;buttons=0;lastMask=mask&15
    step(st,c,mask,event);rem-=1/120
   }
   if(st.time>.56&&lastCount===0){$('countdown').textContent='';lastCount=-1}
   sound.wind(st);display()
  }
  draw(dt)
  if(st.done){
   phase='done';clearControls();sound.wind({spd:0,boost:0});sound.event('finish')
   opts.onFinish(st)
  }
 }
 function pause(){
  if(paused||phase==='setup'||phase==='done')return
  paused=true;clearControls();sound.power(false);opts.onPause()
 }
 function resume(){
  if(!paused)return
  paused=false;sound.power(true)
  if(phase==='race'){resumeIn=3;$('countdown').textContent='3'}
 }
 function press(code){
  if(code==='Space'||code==='KeyX'){if(!resumeIn)buttons|=code==='Space'?16:32}
  else key.add(code)
 }
 on(window,'keydown',e=>{
  if(paused||phase==='setup'||phase==='done')return
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.defaultPrevented)return
  if(['Space','ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
  if(e.target.matches('input,textarea'))return
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();pause()}
  else if(e.code==='KeyR')opts.onRestart()
  else if(e.code==='Enter'&&phase==='fly'&&t<1.78)t=1.78
  else{
   if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code))stopSteering()
   press(e.code)
  }
 })
 on(window,'keyup',e=>key.delete(e.code))
 on(window,'blur',pause)
 on(window,'pagehide',pause)
 on(document,'visibilitychange',()=>{if(document.hidden)pause()})
 on($('pauseBtn'),'click',pause)
 for(const el of document.querySelectorAll('[data-k]')){
  on(el,'pointerdown',e=>{if(paused||phase==='done')return;e.preventDefault();el.setPointerCapture(e.pointerId);press(el.dataset.k);el.classList.add('pressed')})
  for(const type of ['pointerup','lostpointercapture','pointercancel'])on(el,type,()=>{key.delete(el.dataset.k);el.classList.remove('pressed')})
 }
 function free(){
  clearControls();sound.power(false);controller.abort();things.free();dispose(scene);$('countdown').textContent='';$('flash').style.opacity=0
 }
 return {frame,launch,pause,resume,free,prepare:()=>trail.prepare(),skip:()=>{if(phase==='fly'&&t<1.78)t=1.78},get paused(){return paused||phase==='done'},audio:sound.mute,resize:()=>{if(phase!=='setup')draw(0)}}
}
