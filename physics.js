import {clamp,lerp} from './course.js'
import {checkHazards,energySeconds,quantumStep} from './hazards.js'
export const cruise=32,launchSpeed=14,recovery=1.06
export const steeringRate=s=>s.air>0?4.65:12
export function initialRide(){
 return {d:0,dist:0,x:0,dx:0,spd:0,lean:0,turn:0,air:0,vy:0,flight:0,flip:0,spin:0,spring:0,suspensionV:0,crank:0,rpm:0,boost:0,fuel:70,pad:0,wipe:0,time:0,score:0,hits:0,passed:0,coins:0,next:0,item:0,combo:0,queue:0,top:0,flips:0,hops:0,overBlock:false,done:false,
         hazard:0,altHits:0,pedHits:0,lost:0,energy:0,drank:false,
         quantum:-1,handSide:1,targetX:0,escape:0}
}
export function input(s,flip=false){
 if(s.wipe||s.done)return
 if(s.air>.05&&!s.spin&&!s.flip){
  s.spin=.001
 }else if(!flip&&s.flight<.01)s.queue=.15
}
export function tick(s,c,key,dt,event){
 if(s.done)return
 s.time+=dt
 const k=name=>key.has(name)
 const brake=k('ArrowDown')||k('KeyS'), gas=k('ArrowUp')||k('KeyW')||k('ShiftLeft')
 const steer=Number(k('ArrowRight')||k('KeyD'))-Number(k('ArrowLeft')||k('KeyA'))
 const wipe=reason=>{
  if(s.wipe>0)return
  s.wipe=recovery;s.combo=0;s.spd*=.31;s.pad=0;s.energy=0;s.boost=0;s.dx=-s.x*1.05
  s.air=s.vy=s.spin=s.flip=s.flight=s.queue=0;s.overBlock=false;s.hits++;event('crash',reason)
 }
 function jump(v){s.overBlock=false;s.vy=v;s.flight=.001;s.queue=0;event('jump',v)}
 const grade=c.S(s.d)
 s.wipe=Math.max(0,s.wipe-dt);s.pad=Math.max(0,s.pad-dt);s.queue=Math.max(0,s.queue-dt)
 // A damped suspension responds to the landing impulse without snapping the hips.
 s.suspensionV+=(-245*s.spring-22*s.suspensionV)*dt
 s.spring+=s.suspensionV*dt
 const rpm=s.wipe||brake||s.flight?0:Math.min(96,34+s.spd*1.52+9*s.boost)
 s.rpm=lerp(s.rpm,rpm,1-Math.exp(-dt*8))
 s.crank+=s.rpm*dt*Math.PI/30
 s.energy=Math.max(0,s.energy-dt)
 const boost=!s.wipe&&!brake&&((gas&&s.fuel>0)||s.pad>0||s.energy>0)
 s.boost=lerp(s.boost,Number(boost),dt*9)
 s.fuel=clamp(s.fuel+(!s.pad&&!s.energy&&boost?-22:!gas?3.8:0)*dt,0,100)
 const gravity=-Math.sin(c.pitch(s.d))
 const target=s.wipe?7:brake?10:(s.energy?64:boost?47:cruise)+gravity*(gravity>0?23:13)
 const acc=brake?2.7:s.energy?3.5:boost?2.18:s.spd>target?.72:1.42
 s.spd=lerp(s.spd,target,dt*acc)
 s.top=Math.max(s.top,s.spd)
 const turn=s.wipe?0:steer
 s.lean=lerp(s.lean,turn,dt*8)
 if(!s.wipe){
  const drift=c.B(s.d)*s.spd*.62
  s.dx=lerp(s.dx,turn*(brake?7.4:11.8)+drift,dt*steeringRate(s))
 }
 s.x+=s.dx*dt
 if(Math.abs(s.x)>4.84){
  s.x=Math.sign(s.x)*4.84
  if(Math.abs(s.dx)>4.4){s.dx*=-.57;s.spd*=.86;event('bump')}
  else s.dx=0
 }
 if(s.queue>0&&!s.flight&&!s.wipe)jump(9.85)
 if(s.flight>0){
  s.flight+=dt;s.vy-=18.9*dt;s.air+=s.vy*dt
  if(s.spin){s.spin=clamp(s.spin+dt*1.38,0,1);s.flip=Math.PI*2*s.spin*s.spin*(3-2*s.spin)}
  if(s.air<=0){
   s.flight=s.air=s.vy=0;s.suspensionV=-2.6
   if(s.spin>0){
    if(s.spin<.83)wipe('Faceplant!')
    else if(s.overBlock){s.score+=400;s.flips++;s.fuel=Math.min(100,s.fuel+14);event('flip')}
    else event('land')
    s.flip=s.spin=0
   }else event('land')
  }
 }
 s.dist+=s.spd*dt
 s.d+=s.spd*dt/Math.sqrt(1+grade*grade+c.V(s.d)**2)
 const b=c.obstacles[s.next]
 if(b&&s.d>b.d-1.03){
  s.next++
  if(!s.wipe&&Math.abs(s.x-b.x)<1.56&&s.air<1.41){s.smashed=b.id;wipe(b.pool+'  #'+b.id)}
  else if(!s.wipe){
   s.combo++;s.passed++
   const over=s.air>1.41&&Math.abs(s.x-b.x)<1.56
   s.score+=over?200:50
   if(over){s.hops++;s.overBlock=true;event('clear',b.pool)}
   else if(s.combo%10===0)event('combo',s.combo)
  }
 }
 while(s.item<c.packs.length&&c.packs[s.item].d<=s.d+.15){
  const i=c.packs[s.item++]
  if(s.wipe||Math.abs(s.x-i.x)>(i.type==='coin'?1.21:1.32))continue
  if(i.type==='coin'&&s.air<2.05){
   s.fuel=Math.min(100,s.fuel+8);s.score+=100;s.coins++;event('coin')
  }else if(i.type==='pad'&&s.air<.3){s.pad=1.56;s.fuel=Math.min(100,s.fuel+26);event('boost')}
  else if(i.type==='ramp'&&s.air<.2){jump(12.6);s.spd+=3.6}
 }
 checkHazards(s,c,event)
 const drink=c.drink
 if(!s.drank&&!s.wipe&&Math.abs(s.d-drink.d)<1.05&&Math.abs(s.x-drink.x)<=1.2&&s.air<1.7){
  s.drank=true;s.fuel=100;s.energy=energySeconds;event('energy')
 }
 quantumStep(s,c,dt,event)
 if(s.d>=c.length){s.d=c.length;s.done=true}
}
