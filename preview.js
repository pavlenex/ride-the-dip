import * as T from 'three'
import {Poly,peak,texture,plane,chalet,cable,dispose} from './geo.js'
import {clamp,lerp} from './course.js'
import {chartY} from './profile.js'
export function makeMap(c,layout){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-60,60,40,-40,.1,420)
 const p=new Poly(7131),r=p.r
 // Keep the price trace fixed while revealing the terrain. Convert from
 // downward screen Y to upward world Y once, around the centre of the plot.
 const {w,h,l,r:right,top,bottom}=layout,px=(right-l)/98
 const cos=97/Math.hypot(60,97)
 const span=w/px,centerX=(w-l-right)/(2*px),centerY=(top+bottom-h)/(2*px*cos)+.32
 const knots=c.values.map(v=>((top+bottom)/2-chartY(c,v,top,bottom))/(px*cos))
 const Y=x=>{
  const f=clamp((x+49)*288/98,0,288),i=Math.min(287,Math.floor(f))
  return lerp(knots[i],knots[i+1],f-i)
 }
 const Z=x=>0
 const front=x=>8.5+2*Math.sin(.24*x)+2*Math.sin(.42*x+2)
 const back=x=>11+3*Math.cos(x*.4)
 const width=(x,s)=>Math.min(1,Math.sqrt(Math.max(.005,(54-Math.abs(x))*.25)))*(s>0?front(x):back(x))
 const lake=x=>Math.exp(-Math.pow((x-16)/5,4))
 function land(x,v){
  const a=Math.max(0,Math.abs(v)-1.05)
  const ridge=(Math.sin(x*.56+v*.7)+Math.cos(x*.33-v*.44)+Math.sin(v*1.32+x*.15))*.48
  const terrain=(Y(x-1.2)+2*Y(x-.55)+2*Y(x)+2*Y(x+.55)+Y(x+1.2))/8
  return lerp(Y(x),terrain,clamp(Math.abs(v)*.45,0,1))-.06+Math.min(1,a*.5)*ridge +a*(v<0?.35:-.28)-lake(x)*Math.min(1,.32*a)*3.55
 }
 function point(x,v,y=0){return [x,land(x,v)+y,Z(x)+v]}
 const shading=[0x9fc54a,0x9fbe41,0xa2c449,0x8cbb44,0x8ab349,0x85b344,0x95be46]
 const pick=arr=>arr[Math.floor(r()*arr.length)]
 for(const side of [-1,1]){
  let prev
  for(let i=0;i<=318;i++){
   const x=(i-159)*98/288,sz=width(x,side)*(1+Math.sin(x*3.5)*.038+(r()-.5)*.028),row=[]
   for(let j=0;j<=8;j++){
    const t=j/8,u=t*side*sz
    const q=point(x+(j&&j!==8?(r()-.5)*.17:0),u,(r()-.5)*t*.68)
    row.push(q)
   }
   let [a,b,z]=row[8]
   row.push([a+r()*.7,b-1.3-r()*.65,z+side*.23],[a+r()*.5,b-2.3-r()*1.7,z-side*.4],[a,b-4.85-r()*.5-.54*Math.cos(x*1.65),z-side*2.3])
   if(prev)for(let j=1;j<row.length;j++){
    const col=j<9?pick(shading):j===9?0x69764a:j===10?0x786a57:0x594f48
    p.quad(prev[j-1],row[j-1],row[j],prev[j],col,.83+.28*r(),j<9?2:false)
   }
   prev=row
  }
 }
 // Alpine ridgeline and a small glacial waterfall
 for(const [x,w,h] of [[-39,6,7],[-33,7.8,10.3],[-27,5,6],[-7,8,8],[-1.5,7.8,10.5],[5.7,7,7],[24,6,7.3],[29,8,9],[35,6,6]]){
  peak(p,x,Y(x)+.25,Z(x)-7.5,w,h,13)
 }
 for(let j=0;j<20;j++){
  let x=12+j*.41,m=Math.min(Y(12),Y(16),Y(20))-1.74,z=Z(x),f=front(x)-.1
  const col=pick([0x36c5cd,0x3dc4cf,0x42c1cc,0x57d5d8])
  const start=[x,m,z-8],end=[x,m,z+f]
  p.quad(start,[x+.44,m,z-8],[x+.44,m,Z(x+.41)+front(x+.41)],end,col)
  if(j>=5&&j<=13)p.quad(end,[x+.44,m,Z(x+.41)+front(x+.41)],[x+.44,m-6.2-r(),z+f+1.5],[x,m-6.3,z+f+1.5],col,1.1)
 }
 for(let i=0;i<640;i++){
  const x=r()*104-52,side=r()<.59?-1:1
  let v=side*(1.55+r()*(width(x,side)-1.7)),[a,b,z]=point(x,v)
  if(lake(x)>.4||Math.abs(x)>50&&Math.abs(v)<3)continue
  if(i%4===0)p.rock(a,b-.15,z,.22+.74*r(),pick([0x94988d,0xadb2a4,0x899182]))
  else if(v<0||Math.abs(v)>3){
   let h=(1.05+r()*2.7)*(side<0?1:.66)
   p.tree(a,b-.39,z,h,Math.floor(r()*5))
   p.tri([a-.25,b+.07,z-.19],[a+.25,b+.07,z+.25],[a+h*.54,b+.05,z-.45],0x5c873d)
  }
 }
 for(const [a,b,s] of [[-19,-4,1.28],[-15,-5,.86],[39,-4,1.3],[42,-5,.68],[-38,4,.73],[7,-3,.82]]){
  const [x,y,z]=point(a,b);chalet(p,x,y-.28,z,s)
 }
 // Cable cars
 const pole=(x,h)=>{const [a,b,z]=point(x,-4);p.box(a,b+h/2-.45,z,.23,h+1,.23,0x414f51);p.box(a,b+h,z,1.9,.26,.33,0x38444b);return [a,b+h,z]}
 const lift=[pole(-29,6.5),pole(-10,6.7),pole(-3,8.8)]
 for(let i=1;i<lift.length;i++){
  const a=lift[i-1],b=lift[i];cable(a,b,p,.071)
  if(i===1)for(const t of [.27,.73]){
   const [x,y,z]=a.map((v,k)=>lerp(v,b[k],t)-(k===1?Math.sin(t*Math.PI)*1.56:0))
   p.box(x,y-.64,z,.1,1.4,.1,0x333333);p.box(x,y-1.42,z,1.56,1.25,1.1,0xf93c10)
   p.box(x,y-1.22,z,1.58,.58,1.12,0x233847);p.box(x,y-1.22,z+.58,.09,.58,.08,0xff5511)
  }
 }
 // Extrude each segment with a constant projected width and round joins.
 const stripe=new Poly(),base=new Poly(),N=288
 const sin=60/Math.hypot(60,97)
 const spot=(x,w,h)=>[x,Y(x)+h,Z(x)+w]
 const lineWidth=clamp(2.6/px,.32,.49)
 for(let i=0;i<N;i++){
  const x=i/N*98-49,u=(i+1)/N*98-49
  const dy=(Y(u)-Y(x))*cos,dx=u-x,len=Math.hypot(dx,dy)
  for(const [obj,rad,h,col] of [[base,lineWidth*1.46,.32,0xfff7dd],[stripe,lineWidth,.32,0xff5709]]){
   const ox=dy/len*rad,oz=dx/len*rad/sin
   const q=(a,s)=>[a+s*ox,Y(a)+h,Z(a)+s*oz]
   obj.quad(q(x,-1),q(x,1),q(u,1),q(u,-1),col)
   const rim=j=>[x+Math.cos(j*Math.PI/6)*rad,Y(x)+h,Z(x)+Math.sin(j*Math.PI/6)*rad/sin]
   for(let j=0;j<12;j++)obj.tri([x,Y(x)+h,Z(x)],rim(j),rim(j+1),col)
  }
  if(x>10.6&&x<21.5){
   p.box(x,Y(x),Z(x),.39,.3,2.35,0x8a4e26)
   if(i%3===0)for(let s of [-1,1])p.box(x,Y(x)-1.3,Z(x)+s*.94,.26,3.46,.26,0x6e3823)
  }
 }
 const road=stripe.mesh()
 const landMesh=p.mesh()
 if(c.weather==='rain')landMesh.material.color.setRGB(.55,.7,1)
 else if(c.weather==='sunny')landMesh.material.color.setRGB(1.14,1.07,.94)
 const backing=base.mesh();backing.material.depthTest=false;road.material.depthTest=false;backing.renderOrder=2;road.renderOrder=3;scene.add(landMesh,backing,road)
 const marks=new Poly()
 for(let i=4;i<c.obstacles.length-2;i+=8){
  const x=98*c.progress(c.obstacles[i].d)-49,[a,y,z]=spot(x,-.94,.65)
  marks.box(a,y,z,.82,.88,.86,0x5433b9,.28)
  marks.box(a,y+.25,z,.845,.13,.878,0xaf8bff,.28)
 }
 scene.add(marks.mesh())
 for(const s of [-1,1]){
  const x=s*49,y=Y(x)+.36,z=Z(x)
  const pin=new Poly();pin.box(x,y+2.5,z,.2,5.2,.2,0x192022);pin.cone(x,y-.1,z,.64,.27,0x171d1a,16,1,.63)
  scene.add(pin.mesh())
  const flag=texture(256,124,(ctx,w,h)=>{
   ctx.fillStyle=s===1?'white':'#ff5800';ctx.fillRect(0,0,w,h)
   if(s===1){ctx.fillStyle='#121714';for(let i=0;i<8;i++)for(let j=0;j<4;j++)if((i+j)%2===0)ctx.fillRect(i*32,j*31,32,31)}
   else{ctx.font='italic 72px Anton,Impact,sans-serif';ctx.fillStyle='white';ctx.textAlign='center';ctx.fillText('START',w/2,91)}
  })
  const banner=plane(flag,5.2,2.53,x+2.6,y+4.42,z,scene);banner.rotation.x=-.46
 }
 // A miniature rider leads the orange course trace.
 const rider=new T.Group(),ink=0x172124
 const parts=new Poly(224)
 for(const sign of [-1,1]){
  const w=new T.Mesh(new T.TorusGeometry(.49,.098,6,18),new T.MeshBasicMaterial({color:ink}))
  w.position.set(sign*.92,.59,.02);rider.add(w)
 }
 const stick=(a,b,w,color)=>{
  const u=new T.Vector3(...a),v=new T.Vector3(...b)
  const rod=new T.Mesh(new T.CylinderGeometry(w,w,u.distanceTo(v),7),new T.MeshBasicMaterial({color}))
  rod.position.lerpVectors(u,v,.5);rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize());rider.add(rod)
 }
 stick([-.92,.58,0],[-.4,1.36,0],.09,ink);stick([-.92,.58,0],[0,.61,0],.084,ink)
 stick([-.41,1.3,0],[.65,1.25,0],.101,0xff5200);stick([.59,1.53,0],[.92,.59,0],.09,ink)
 stick([0,.62,0],[.65,1.25,0],.101,0xff5200);stick([-.5,1.42,0],[0,.61,0],.15,ink)
 stick([-.54,1.36,0],[.05,2.05,0],.25,0xff5311);stick([.02,1.96,0],[.58,1.5,0],.12,ink)
 const helmet=new T.Mesh(new T.SphereGeometry(.32,12,8),new T.MeshBasicMaterial({color:ink}))
 helmet.position.set(.26,2.35,0);rider.add(helmet)
 parts.box(.48,2.54,0,.57,.13,.3,0xff5800);rider.add(parts.mesh())
 rider.rotation.x=-.46;rider.traverse(o=>{o.renderOrder=7;if(o.material)o.material.depthTest=false});scene.add(rider)
 const projected=new T.Vector3()
 function project(t){
  const x=98*t-49
  projected.set(x,Y(x)+.32,Z(x)).multiply(scene.scale).project(cam)
  return [(projected.x+1)/2,(1-projected.y)/2]
 }
 function render(renderer,aspect,time){
  const zoom=clamp((time-2.73)/.88,0,1)**2
  cam.left=-span/2;cam.right=-cam.left;cam.top=span/aspect/2;cam.bottom=-cam.top
  const x=lerp(centerX,-48,zoom),y=lerp(centerY,Y(-49)+1.2,zoom),z=0
  cam.position.set(x-59*zoom,y+60-30*zoom,z+97-68*zoom)
  cam.up.set(0,1,0)
  cam.zoom=1+zoom*5;cam.lookAt(x,y,z);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  const f=clamp((time-.75)/1.32,0,1),t=f*f*(3-2*f)
  const riderX=t*98-49
  rider.position.set(riderX,Y(riderX)+.47,Z(riderX));rider.scale.setScalar(1.24)
  rider.rotation.z=clamp(Math.atan2((Y(riderX+.62)-Y(riderX-.62))*cos,1.24),-.88,.88)
  rider.visible=f>0&&f<1
  const edge=project(t)[0],reveal=t===0?0:clamp(edge+.04+t**15*.15,0,1)
  // Keep the WebGL canvas out of the browser's CSS mask compositing path.
  // Three's scissor dimensions are logical pixels, including on HiDPI displays.
  if(reveal>=1)return renderer.render(scene,cam)
  renderer.clear()
  if(reveal<=0)return
  renderer.setScissor(0,0,Math.ceil(w*reveal),h)
  renderer.setScissorTest(true)
  try{renderer.render(scene,cam)}finally{renderer.setScissorTest(false)}
 }
 return {render,project,free:()=>dispose(scene)}
}
