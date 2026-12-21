import * as T from 'three'
import {rand,clamp} from './course.js'
const colors=new Map()
function tint(hex){
 if(!colors.has(hex))colors.set(hex,new T.Color(hex))
 return colors.get(hex)
}
export class Poly{
 constructor(seed,buffers){
  this.r=rand(seed);this.size=0;this.buffers=buffers
  this.v=buffers?.v||[];this.c=buffers?.c||[]
 }
 tri(a,b,c,col,light=1,lit=false){
  let m=light
  if(lit){
   const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],h=c[0]-a[0],i=c[1]-a[1],j=c[2]-a[2]
   let x=v*j-w*i,y=w*h-u*j,z=u*i-v*h
   const div=Math.sqrt(x*x+y*y+z*z)||1
   if(lit===2&&y<0){x=-x;y=-y;z=-z}
   m*=.57+.13*y/div+.47*Math.max(0,(-.55*x+.82*y+.32*z)/div)
  }
  const p=tint(col)
  const i=this.size
  if(this.buffers&&i+9>this.v.length){
   const v=new Float32Array(this.v.length*2),rgb=new Float32Array(v.length)
   v.set(this.v);rgb.set(this.c)
   this.buffers.v=this.v=v;this.buffers.c=this.c=rgb
  }
  const v=this.v,rgb=this.c
  v[i]=a[0];v[i+1]=a[1];v[i+2]=a[2]
  v[i+3]=b[0];v[i+4]=b[1];v[i+5]=b[2]
  v[i+6]=c[0];v[i+7]=c[1];v[i+8]=c[2]
  rgb[i]=rgb[i+3]=rgb[i+6]=p.r*m
  rgb[i+1]=rgb[i+4]=rgb[i+7]=p.g*m
  rgb[i+2]=rgb[i+5]=rgb[i+8]=p.b*m+(m<.65?.009:0)
  this.size=i+9
 }
 quad(a,b,c,d,col,m=1,lit=false){
  this.tri(a,b,c,col,m,lit);this.tri(a,c,d,col,m,lit)
 }
 box(x,y,z,w,h,d,col,yaw=0,m=1){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const p=(u,v,t)=>[x+(u*w*c+t*d*s)/2,y+v*h/2,z+(t*d*c-u*w*s)/2]
  const a=p(-1,-1,1),b=p(1,-1,1),e=p(1,1,1),f=p(-1,1,1),g=p(-1,-1,-1),j=p(1,-1,-1),k=p(1,1,-1),l=p(-1,1,-1)
  this.quad(a,b,e,f,col,.91*m);this.quad(b,j,k,e,col,.57*m);this.quad(j,g,l,k,col,.68*m);this.quad(g,a,f,l,col,1.06*m);this.quad(f,e,k,l,col,1.24*m);this.quad(g,j,b,a,col,.5*m)
 }
 cone(x,y,z,r,h,col,n=7,m=1,rt=0){
  let a=this.r()*4
  const pt=(i,R,Y)=>[x+Math.cos(a+6.283185*i/n)*R,Y,z+Math.sin(a+6.283185*i/n)*R]
  for(let i=0;i<n;i++){
   const b=pt(i,r,y),c=pt(i+1,r,y),d=pt(i,rt,y+h)
   this.tri(c,b,d,col,m,true)
   if(rt>0)this.tri(pt(i+1,rt,y+h),c,d,col,m,true)
  }
 }
 rock(x,y,z,size,col=0x89928f,h=.77){
  const a=this.r()*6, n=5
  let prev=[],next=[]
  for(let i=0;i<n;i++){
   let l=a+i*6.283185/n,r=size*(.7+.45*this.r()),u=Math.cos(l)*r,v=Math.sin(l)*r
   prev.push([x+u,y-size*.36,z+v]);next.push([x+u*.6,y+size*h*(.5+.5*this.r()),z+v*.7])
  }
  for(let i=0;i<n;i++){
   const j=(i+1)%n;this.quad(prev[j],prev[i],next[i],next[j],col,1,true)
   this.tri(next[j],next[i],[x-size*.14,y+size*h*1.12,z],col,1,true)
  }
 }
 tree(x,y,z,h,kind=0,lite=false){
  const r=h*(.135+this.r()*.095), l=.78+this.r()*.33
  const c=[0x20705a,0x368053,0x18594c,0x518d4b,0x296451][kind%5]
  if(!lite)this.cone(x,y-.14*h,z,.04*h,h*.66,0x533831,5,.85,.022*h)
  const n=lite?4:7
  this.cone(x,y+(lite?0:.16)*h,z,r,.56*h,c,n,.72*l)
  this.cone(x,y+.37*h,z,r*.82,.48*h,c,n,1.12*l)
  if(!lite)this.cone(x,y+.58*h,z,r*.59,.45*h,c,n,1.44*l)
 }
 mesh(){
  const g=new T.BufferGeometry()
  if(this.buffers){
   g.setAttribute('position',new T.BufferAttribute(this.v.subarray(0,this.size),3))
   g.setAttribute('color',new T.BufferAttribute(this.c.subarray(0,this.size),3))
   const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
   m.frustumCulled=false
   return m
  }
  g.setAttribute('position',new T.Float32BufferAttribute(this.v,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
  g.computeBoundingSphere()
  return new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
 }
}
export function dispose(obj){
 const materials=new Set()
 obj.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)o.geometry.dispose();if(o.material)materials.add(o.material)})
 materials.forEach(m=>{if(m.map)m.map.dispose();m.dispose()});obj.clear()
}
export function texture(w,h,draw){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 draw(canvas.getContext('2d'),w,h)
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
export function plane(map,w,h,x,y,z,parent){
 let m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide}))
 m.position.set(x,y,z);parent.add(m);return m
}
export function cable(a,b,p,w,col=0x2b373e){
 let last=a
 for(let i=1;i<=16;i++){
  const t=i/16,to=a.map((v,k)=>v+(b[k]-v)*t-(k===1?Math.sin(t*Math.PI)*w*22:0))
  let shift=v=>[v[0],v[1]-w,v[2]+w]
  p.quad(last,to,shift(to),shift(last),col);last=to
 }
}
export function chalet(p,x,y,z,s){
 const roof=0xcd4523
 const box=(a,b,c,w,h,d,col)=>p.box(x+a*s,y+b*s,z+c*s,w*s,h*s,d*s,col)
 box(0,.45,0,2,1.35,1.44,0xffe6b5);box(0,.32,0,2.05,.7,1.48,0x87432c)
 box(-.46,.55,.762,.4,.71,.046,0x342f32);box(.43,.81,.755,.55,.4,.08,0x27424b)
 box(.43,.81,.796,.06,.44,.025,0xfffff1)
 box(.55,1.64,-.23,.25,.8,.25,0x523d38)
 for(let a of [-1,1]){
  p.tri([x,y+1.7*s,z+a*.721*s],[x-s,y+s,z+a*.721*s],[x+s,y+s,z+a*.721*s],0xe8b47e)
  p.quad([x,y+1.76*s,z-s],[x,y+1.76*s,z+s],[x+1.3*a*s,y+.93*s,z+s],[x+1.3*a*s,y+.93*s,z-s],roof,a>0?.74:1.24)
 }
}
export function peak(p,x,y,z,w,h,n=12,snow=true){
 const pt=(t,r,H)=>[x+Math.cos(t)*r,y+H,z+Math.sin(t)*r*.72]
 const cap=[x+w*.08,y+h,z],rows=[]
 for(let i=0;i<n;i++){
  const t=i/n*6.283185,r=w*(.74+.5*p.r()),a=.52+.28*p.r()
  rows.push([pt(t,r,-h*.17),pt(t+.09,r*.69,h*.31*p.r()),pt(t,r*(1-a)*.78,h*a),pt(t+.08,r*.155,h*(.79+p.r()*.11))])
 }
 for(let i=0;i<n;i++){
  const a=rows[i],b=rows[(i+1)%n]
  const tone=.85+.29*p.r()
  for(let j=0;j<3;j++)p.quad(b[j],a[j],a[j+1],b[j+1],j===2&&snow?0xfcffff:j===0?0x637a76:0x8a9599,tone,true)
  p.tri(b[3],a[3],cap,snow?0xffffff:0x8c9897,1.1,true)
 }
}
