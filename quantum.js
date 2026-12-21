import * as T from 'three'
import {Poly,texture,plane} from './geo.js'
import {clamp} from './course.js'
import {grab} from './hazards.js'

const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
export function quantumHand(scene,c){
 const root=new T.Group(),palm=new T.Group(),fingers=[]
 const base=0x130f31,metal=0x433487,shell=0x8138ef,light=0xff3dbe,ice=0x6bffff
 const p=new Poly()
 p.box(0,0,2.36,1.15,.65,3.5,base)
 p.box(0,.14,2.64,1.27,.58,3.1,metal)
 for(let i=-1;i<=1;i++){
  p.box(i*.38,.443,2.78,.058,.042,2.6,i?ice:light)
 }
 for(let i=0;i<3;i++){
  p.box(0,0,.9+i*.3,1.46,.91,.21,base)
  p.box(0,0,.9+i*.3,1.5,.954,.079,i===1?ice:light)
 }
 p.box(0,0,0,1.9,.58,1.52,base)
 p.box(0,.168,0,1.83,.49,1.49,metal)
 p.box(0,.32,.065,1.48,.277,1.23,shell)
 for(const side of [-1,1]){
  p.box(side*.83,.39,.04,.09,.055,1.05,light)
  p.box(side*.965,.07,0,.061,.102,1.05,ice)
 }
 palm.add(p.mesh())
 const emblem=texture(192,192,g=>{
  g.translate(96,96);g.fillStyle='#14083d';g.beginPath();g.arc(0,0,95,0,7);g.fill()
  g.lineWidth=7;g.strokeStyle='#72ffff'
  for(let j=0;j<3;j++){g.beginPath();g.ellipse(0,0,76,31,j*Math.PI/3,0,Math.PI*2);g.stroke()}
  g.fillStyle='#ff5cde';g.beginPath();g.arc(0,0,16,0,7);g.fill()
 })
 plane(emblem,1.18,1.18,0,.469,.08,palm).rotation.x=-Math.PI/2
 for(let i=0;i<5;i++){
  const thumb=i===4,length=[1.53,1.86,1.77,1.44,1.13][i],width=thumb?.414:.34
  const anchor=new T.Group(),bones=[]
  anchor.position.set(thumb?-.92:(i-1.5)*.474,0,thumb?.32:-.69)
  palm.add(anchor)
  let parent=anchor
  for(let j=0;j<3;j++){
   const segment=new Poly(),size=length*[.43,.32,.25][j]
   segment.box(0,0,-size/2,width,.34,size,base)
   segment.box(0,.077,-size*.5,width+.044,.294,size*.78,j===2?light:shell)
   segment.box(0,.239,-size*.57,.082,.033,size*.48,j===2?0xffe6fc:ice)
   segment.box(0,0,-.034,width+.016,.39,.061,metal)
   const joint=segment.mesh()
   if(j)joint.position.z=-length*(j===1?.43:.32)
   parent.add(joint);parent=joint;bones.push(joint)
  }
  fingers.push({anchor,bones})
 }
 const reticle=texture(256,256,g=>{
  g.translate(128,128);g.fillStyle='#fc088a44';g.beginPath();g.arc(0,0,121,0,7);g.fill()
  g.strokeStyle='#fe34b1';g.lineWidth=12;g.stroke()
  g.strokeStyle='white';g.lineWidth=5
  for(let i=0;i<8;i++){
   g.rotate(Math.PI*.25);g.beginPath();g.arc(0,0,109,0,.37);g.stroke()
  }
 })
 const zone=new T.Mesh(new T.PlaneGeometry(1,1,12,12),new T.MeshBasicMaterial({
  map:reticle,transparent:true,depthWrite:false,side:T.DoubleSide
 }))
 zone.frustumCulled=false
 const {position,uv}=zone.geometry.attributes
 scene.add(zone)
 root.add(palm);root.visible=false;scene.add(root)
 return st=>{
  const t=st.quantum
  root.visible=zone.visible=t>=0&&t<grab.end
  if(!root.visible)return
  const {d,targetX:x}=st
  root.position.set(c.X(d)+x,c.H(d,x),-d)
  root.rotation.set(c.pitch(d),-Math.atan(c.V(d)),c.B(d),'YXZ')
  root.scale.x=st.handSide
  const enter=ease(t/.73),reach=ease((t-grab.lock)/1.38)
  const curl=ease((t-grab.close+.24)/.43),leave=ease((t-grab.close-.19)/.81)
  palm.position.set(3.24+4.3*(1-enter)-1.84*reach+5.7*leave,1.31+.12*Math.sin(t*6)+.73*reach+leave,.99+.36*(1-reach))
  palm.rotation.set(.13-.23*reach,.99+.13*reach,.94-.32*reach,'YXZ')
  for(const [i,{anchor,bones}] of fingers.entries()){
   anchor.rotation.y=i===4?.99-.55*curl:(1.5-i)*(.18-.13*curl)
   bones[0].rotation.x=.17+.084*Math.sin(t*8+i)-.43*curl
   bones[1].rotation.x=-.225-.1*Math.cos(i+t*7)-.86*curl
   bones[2].rotation.x=-.24-.84*curl
  }
  zone.material.opacity=(.73+.26*Math.sin(t*16))*(1-leave)
  // Bend the warning circle over the actual banked trail around the target.
  const cos=Math.cos(c.pitch(d))
  for(let i=0;i<position.count;i++){
   const lane=x+(uv.getX(i)*2-1)*grab.radius
   const dist=d+(uv.getY(i)*2-1)*grab.radius*cos
   position.setXYZ(i,c.X(dist)+lane,c.H(dist,lane)+.15,-dist)
  }
  position.needsUpdate=true
 }
}
