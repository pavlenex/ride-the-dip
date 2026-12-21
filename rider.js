import {clamp} from './course.js'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {recovery} from './physics.js'
import {texture,plane} from './geo.js'
export function bike(scene,weather){
 const root=new T.Group(),pivot=new T.Group(),frame=new T.Group(),body=new T.Group()
 scene.add(root);root.add(pivot);pivot.add(frame,body)
 const light=new T.HemisphereLight(0xfff7ed,0xc2cbef,1.86),sun=new T.DirectionalLight(0xffecd0,2.35)
 if(weather==='rain'){light.color.setHex(0xccdffd);light.intensity=2.16;sun.color.setHex(0xd5eeff);sun.intensity=1.44}
 else if(weather==='overcast'){sun.intensity=1.55;sun.color.setHex(0xffffff)}
 else sun.intensity=2.7
 sun.position.set(-4,7,2);scene.add(sun,light)
 const mat=new Map(),sphere=new T.SphereGeometry(1,16,12),cylinder=new T.CylinderGeometry(1,1,1,10),cube=new T.BoxGeometry(1,1,1)
 const dark=0x151927,red=0xf34008,rubber=0x141317,lightgray=0xbfc4c6,white=0xfffbee,carbon=0x303446,lemon=0xffbc0b
 function part(group,geo,col,x=0,y=0,z=0){
  if(!mat.has(col))mat.set(col,new T.MeshPhongMaterial({color:col,shininess:col===rubber?1:22,specular:col===rubber?0x070707:0x222222}))
  const obj=new T.Mesh(geo,mat.get(col));group.add(obj);obj.position.set(x,y,z);return obj
 }
 function ball(g,c,x,y,z,w,h=w,d=w){let o=part(g,sphere,c,x,y,z);o.scale.set(w,h,d);return o}
 function box(g,c,x,y,z,w,h,d){let o=part(g,cube,c,x,y,z);o.scale.set(w,h,d);return o}
 const up=new T.Vector3(0,1,0),v=new T.Vector3()
 function pose(o,a,b,width){
  o.position.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5)
  v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
  o.scale.set(width,v.length(),width);o.quaternion.setFromUnitVectors(up,v.normalize())
 }
 function pipe(g,c,a,b,w){let o=part(g,cylinder,c);pose(o,a,b,w);return o}
 const wheels=[]
 for(let s of [-1,1]){
  const z=s*.72,w=new T.Group();w.position.set(0,.4,z);frame.add(w);wheels.push(w)
  for(const [r,t,col] of [[.344,.059,rubber],[.292,.022,carbon],[.315,.008,lemon]]){
   const o=part(w,new T.TorusGeometry(r,t,10,40),col);o.rotation.y=Math.PI/2
  }
  let tread=new T.InstancedMesh(cube,mat.get(rubber),40)
  const dummy=new T.Object3D()
  for(let j=0;j<40;j++){
   const t=j*Math.PI/20
   dummy.position.set(0,.4*Math.cos(t),.4*Math.sin(t));dummy.rotation.x=t;dummy.scale.set(.096,.024,.036);dummy.updateMatrix();tread.setMatrixAt(j,dummy.matrix)
  }
  w.add(tread)
  pipe(w,carbon,[-.105,0,0],[.105,0,0],.054)
  for(let i=0;i<12;i++){
   let t=i/6*Math.PI;pipe(w,lightgray,[i%2?.045:-.045,0,0],[0,.3*Math.cos(t),.3*Math.sin(t)],.004)
  }
  const disk=part(w,new T.TorusGeometry(.108,.015,6,22),lightgray,-.074,0,0);disk.rotation.y=Math.PI/2
 }
 const crank=[0,.43,.036],seat=[0,.93,.29],stem=[0,.95,-.49]
 pipe(frame,lemon,crank,seat,.047);pipe(frame,red,seat,stem,.057);pipe(frame,red,crank,stem,.072)
 pipe(frame,dark,seat,[0,1.05,.31],.036)
 ball(frame,rubber,0,1.05,.3,.097,.049,.184)
 pipe(frame,dark,stem,[0,1.17,-.5],.048)
 pipe(frame,carbon,[-.47,1.17,-.52],[.47,1.17,-.52],.028)
 for(let s of [-1,1]){
  let axle=[.092*s,.4,.72],fork=[s*.073,.73,-.595]
  pipe(frame,red,axle,crank,.027);pipe(frame,carbon,axle,[0,.79,.2],.03)
  pipe(frame,lemon,[s*.081,.4,-.72],fork,.047);pipe(frame,lightgray,fork,[s*.07,1.08,-.47],.032)
  pipe(frame,rubber,[s*.32,1.17,-.52],[s*.485,1.17,-.52],.041)
 }
 pipe(frame,lightgray,[.1,.4,.72],[.1,.35,0],.014);pipe(frame,carbon,[-.118,.43,.036],[.118,.43,.036],.098)
 const torso=new T.Group();body.add(torso)
 const jersey=part(torso,new T.CylinderGeometry(.265,.19,.59,12),red,0,.29,0)
 jersey.scale.z=.7
 ball(torso,dark,0,.03,0,.22,.147,.162)
 ball(torso,red,0,.557,0,.292,.097,.174)
 const bib=texture(256,256,(g,w,h)=>{
  g.fillStyle='#151a21';g.beginPath();g.roundRect(7,5,242,234,22);g.fill()
  g.fillStyle='white';g.font='italic 142px Archivo';g.textAlign='center';g.fillText('21',124,205)
  g.fillStyle='#ff6910';g.font='26px Archivo';g.fillText('RIDE THE DIP',128,53)
 })
 const number=plane(bib,.323,.324,0,.35,.18,torso);number.rotation.x=.085
 ball(torso,dark,0,.675,-.025,.092,.11,.11)
 const head=new T.Group();torso.add(head);head.position.set(0,.854,-.074);head.rotation.x=.44
 ball(head,red,0,0,0,.228,.231,.246)
 ball(head,dark,0,-.063,-.02,.235,.133,.25)
 ball(head,0xff811d,0,.064,.01,.235,.183,.248)
 ball(head,white,0,.087,.01,.059,.17,.259)
 ball(head,0x17232d,0,-.126,-.13,.205,.107,.185)
 box(head,red,0,.105,-.214,.437,.04,.285).rotation.x=-.13
 box(head,red,0,-.058,.219,.305,.079,.048)
 for(let s of [-1,1]){
  ball(head,dark,s*.106,.213,.049,.031,.022,.106).rotation.z=-s*.47
  ball(head,dark,s*.106,.098,.212,.06,.029,.028)
  box(head,white,s*.225,-.035,-.013,.023,.049,.203)
 }
 // Batch rigid parts in their own local coordinate system. Each wheel
 // still rotates independently and the pedals and joints move freely.
 for(const group of [frame,torso,head,...wheels]){
  const batches=new Map()
  for(const part of group.children){
   if(!part.isMesh||part.isInstancedMesh||part.material.map)continue
   if(!batches.has(part.material))batches.set(part.material,[])
   batches.get(part.material).push(part)
  }
  for(const [material,parts] of batches){
   if(parts.length<2)continue
   const merged=mergeGeometries(parts.map(p=>{
    p.updateMatrix()
    return p.geometry.clone().applyMatrix4(p.matrix)
   }))
   if(merged){group.remove(...parts);group.add(new T.Mesh(merged,material))}
  }
 }
 const limbs=[]
 for(let s of [-1,1]){
  const upper=part(body,cylinder,red),lower=part(body,cylinder,dark),joint=ball(body,carbon,0,0,0,.086),glove=ball(body,dark,0,0,0,.076,.078,.086)
  const thigh=part(body,cylinder,dark),shin=part(body,cylinder,carbon),knee=ball(body,dark,0,0,0,.111)
  const boot=box(body,rubber,0,0,0,.15,.118,.313),sole=box(body,white,0,0,0,.155,.041,.319)
  const pedal=part(frame,cylinder,dark)
  limbs.push({s,upper,lower,joint,glove,thigh,shin,knee,boot,sole,pedal})
 }
 const shadowMap=texture(128,128,g=>{
  const grad=g.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'#060711de');grad.addColorStop(.6,'#10101d99');grad.addColorStop(1,'#18142100');g.fillStyle=grad;g.fillRect(0,0,128,128)
 })
 const shade=plane(shadowMap,1.24,3.14,0,0,0,scene)
 function animate(st,c,t){
  const {d,x,dx,lean,air,wipe,turn,flip,dist}=st
  const ground=c.H(d,x),fall=wipe>0?Math.sin((1-wipe/recovery)*Math.PI):0
  const tilt=c.pitch(d),yaw=-Math.atan(c.V(d)),off=.91*Math.sin(tilt)
  root.position.set(c.X(d)+x+off*Math.sin(yaw),ground+.91*Math.cos(tilt)+air+fall*.5,-d+off*Math.cos(yaw));root.rotation.order='YXZ'
  root.rotation.y=-Math.atan(c.V(d)+dx/Math.max(9,st.spd)*.78)
  root.rotation.z=-lean*.47+c.B(d)*.58
  root.rotation.x=c.pitch(d)+.018+flip+Math.sin(st.flight*4)*.12*clamp(air/.76,0,1)
  frame.position.y=-.9;frame.rotation.x=fall*-2.7;frame.rotation.z=fall*1.48
  body.position.set(fall*1.18,fall*1.86-.9,-fall*.56)
  body.rotation.x=-fall*4;body.rotation.y=fall*3.5
  shade.position.set(c.X(d)+x+.21+air*.22,ground+.075,-d)
  shade.rotation.order='ZXY';shade.rotation.set(-Math.PI/2+Math.atan(c.S(d)),0,c.B(d))
  shade.material.opacity=clamp(.69-air*.17,.16,.85)*(weather==='sunny'?1:.62)
  wheels.forEach(w=>w.rotation.x=-dist*2.48)
  const pump=.009*Math.sin(st.crank*2)+Math.sin(t*2.1)*.006+st.spring-.052*clamp(air/1.15,0,1)
  torso.position.set(lean*.072,1.1+pump,.21)
  torso.rotation.set(-.71-st.boost*.21+pump*.62,lean*-.14,-lean*.11)
  head.rotation.y=-lean*.28
  for(const a of limbs){
   const {s}=a,phase=st.crank+(s===1?Math.PI:0)
   const shoulder=[s*.235+lean*.126,1.52+pump-st.boost*.08,-.155-st.boost*.08]
   const elbow=[s*(.425+fall*.22),1.33+pump+fall*.47,-.21],hand=[s*(.411+fall*.48),1.18+fall*.85,-.51+fall*Math.sin(t*29)]
   pose(a.upper,shoulder,elbow,.09);pose(a.lower,elbow,hand,.065);a.joint.position.set(...elbow);a.glove.position.set(...hand)
   const foot=[s*.163,.47+.165*Math.cos(phase),.024+.163*Math.sin(phase)]
   pose(a.pedal,[s*.12,.43,.036],foot,.025)
   foot[0]+=fall*s*.47;foot[1]+=fall*Math.sin(t*21+s)*.21
   // Solve the two links of the leg from hip to moving pedal.
   const hy=1.13+pump,hz=.211,dy=foot[1]-hy,dz=foot[2]-hz
   const len=Math.max(.1,Math.hypot(dy,dz)),reach=Math.sqrt(Math.max(0,.454**2-(len*.5)**2))/len
   const knee=[s*.202,hy+.5*dy-dz*reach,hz+.5*dz+dy*reach]
   pose(a.thigh,[s*.125+lean*.055,1.13+pump,.211],knee,.112)
   pose(a.shin,knee,foot,.077);a.knee.position.set(...knee)
   a.boot.position.set(foot[0],foot[1],foot[2]-.04);a.sole.position.copy(a.boot.position);a.sole.position.y-=.066
  }
 }
 return animate
}
