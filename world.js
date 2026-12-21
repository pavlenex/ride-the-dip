import * as T from 'three'
import {Poly,peak,cable,chalet,texture,plane,dispose} from './geo.js'
import {clamp,rand} from './course.js'
const orange=0xff5006,white=0xfff9e6,black=0x182023
const sign=(w,h,text,bg,fg,size=100)=>texture(w,h,(g,w,h)=>{
 g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font='italic '+size+'px Archivo, Arial'
 g.fillText(text,w/2,h*.54,w*.92)
})
function createSky(scene,weather){
 const far=new T.Group()
 const dome=new T.Mesh(new T.SphereGeometry(840,36,20),new T.ShaderMaterial({
  defines:{[weather.toUpperCase()]:1},
  side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 v;
   float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   float noise(vec2 p){
    vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),f.x),f.y);
   }
   void main(){
   vec3 d=normalize(v);float y=max(0.,d.y);
   vec2 uv=d.xz*2.2/(.09+y);
   float n=.55*noise(uv)+.27*noise(uv*2.23)+.13*noise(uv*5.43)+.05*noise(uv*12.64);
   #if defined(SUNNY)
    vec3 c=mix(vec3(.99,.95,.79),vec3(.225,.71,.98),smoothstep(-.05,.38,y));
    c=mix(c,vec3(.055,.34,.76),smoothstep(.28,1.,y));
    c=mix(c,vec3(1.,.99,.945),smoothstep(.59,.75,n)*smoothstep(.08,.25,y));
    float s=max(0.,dot(d,normalize(vec3(-.46,.35,-1.))));
    c+=vec3(1.,.76,.37)*(.23*pow(s,8.)+.51*pow(s,92.)+.63*pow(s,685.));
    c=mix(c,vec3(1.,1.,.9),smoothstep(.9983,.99865,s));
   #elif defined(RAIN)
    vec3 clouds=mix(vec3(.19,.25,.36),vec3(.53,.63,.72),smoothstep(.19,.82,n));
    vec3 c=mix(vec3(.67,.76,.81),clouds,smoothstep(-.04,.32,y));
   #else
    vec3 clouds=mix(vec3(.49,.61,.71),vec3(.94,.96,.98),smoothstep(.19,.75,n));
    vec3 c=mix(vec3(.86,.9,.92),clouds,smoothstep(.02,.35,y));
   #endif
   gl_FragColor=vec4(c,1.);
  }`
 }))
 far.add(dome)
 const p=new Poly(5352),r=p.r
 for(let i=-5;i<=5;i++){
  const x=i*130-20, z=-458+55*r()
  peak(p,x,-145,z,161+r()*122,216+r()*110,19,true)
 }
 for(let i=-5;i<=5;i++)peak(p,i*90+20,-137,-280+r()*26,122,121+r()*84,12,false)
 const mountains=p.mesh()
 mountains.material.fog=false
 if(weather==='rain')mountains.material.color.setRGB(.42,.51,.64)
 if(weather==='overcast')mountains.material.color.setRGB(.84,.89,.97)
 const color=mountains.geometry.attributes.color
 for(let i=0;i<color.count;i++){
  const d=-mountains.geometry.attributes.position.getZ(i)
  let a=clamp((d-145)/600,.16,.68)
  if(d<325)a=.29
  const t=color.getX(i)>.7?.18:a
  color.setXYZ(i,color.getX(i)*(1-t)+.69*t,color.getY(i)*(1-t)+.87*t,color.getZ(i)*(1-t)+.92*t)
 }
 far.add(mountains);scene.add(far)
 return far
}

// Recycle a volume of world-space droplets around the camera in a single draw.
// The streaks use relative velocity and depth-test against the track and bike.
function rainfall(scene){
 const geom=new T.InstancedBufferGeometry(),r=rand(2928)
 geom.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3))
 geom.setIndex([0,1,2,0,2,3])
 const seeds=Float32Array.from({length:4200*4},()=>r())
 geom.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
 geom.instanceCount=seeds.length/4
 const time={value:0},speed=new T.Vector3(),last=new T.Vector3(),move=new T.Vector3()
 const material=new T.ShaderMaterial({
  uniforms:{time,velocity:{value:speed}},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`attribute vec4 seed;
   uniform float time;
   uniform vec3 velocity;
   varying float opacity;
   void main(){
    vec3 fall=vec3(-3.4,-13.-6.*seed.w,.8);
    vec3 extent=vec3(32.,26.,32.);
    vec3 point=mod(seed.xyz*extent+fall*time-cameraPosition,extent)-.5*extent;
    float dist=length(point);
    vec3 trail=mat3(viewMatrix)*(velocity*.28-fall);
    vec3 offset=mat3(viewMatrix)*point;
    float width=(.004+.009*seed.w)*clamp(dist*.19,.42,1.5);
    vec2 side=normalize(vec2(-trail.y,trail.x)+.0001);
    offset+=trail*position.y*(.014+.021*seed.w)*min(1.,dist*.25);
    offset.xy+=side*position.x*width;
    opacity=(.24+.45*seed.w)*(1.-.86*position.y)*smoothstep(1.,2.,dist)*(1.-smoothstep(8.,13.,dist));
    gl_Position=projectionMatrix*vec4(offset,1.);
   }`,
  fragmentShader:`varying float opacity;void main(){gl_FragColor=vec4(.78,.908,1.,opacity);}`
 })
 material.forceSinglePass=true
 const drops=new T.Mesh(geom,material)
 drops.name='Rain';drops.frustumCulled=false;drops.renderOrder=4;scene.add(drops)
 return (cam,dt)=>{
  if(dt>0&&time.value>0)speed.lerp(move.subVectors(cam.position,last).multiplyScalar(1/dt).clampLength(0,48),1-Math.exp(-10*dt))
  else speed.setScalar(0)
  last.copy(cam.position);time.value+=dt
 }
}
function gate(c,d,start,scene){
 const g=new T.Group(),p=new Poly()
 g.position.set(c.X(d),c.H(d),-d);g.rotation.order='YXZ';g.rotation.y=-Math.atan(c.V(d))
 for(let s of [-1,1]){
  p.box(s*6.2,2.35,0,.92,7.2,1.3,black)
  p.box(s*6.2,1.05,.07,1.16,3.85,1.56,orange)
  p.box(s*6.2,2.5,.07,1.19,.19,1.59,white)
  p.box(s*6.2,5.45,0,1.35,1.6,1.6,orange)
  p.box(s*6.2,5.5,.864,.2,1,.12,white)
 }
 p.box(0,5.42,0,12.6,1.47,1.38,black)
 p.box(0,6.18,0,13.8,.14,1.6,orange)
 const flag=sign(1024,150,start?'RIDE THE DIP':'FINISH','#192023','#ffffff',118)
 for(let s of [-1,1]){
  if(start)plane(flag,4.1,.8,s*3.53,5.4,.713,g)
  else{
   for(let i=0;i<6;i++)for(let j=0;j<4;j++)if((i+j)%2===0)p.box(s*(3.08+.36*i),4.88+.36*j,.715,.36,.36,.049,white)
  }
 }
 if(!start)plane(flag,5.5,1.18,0,5.45,.72,g)
 const lights=[]
 if(start)for(let i=-1;i<=1;i++){
  let l=new T.Mesh(new T.SphereGeometry(.32,16,12),new T.MeshBasicMaterial({color:0x552729}));l.position.set(i*.9,5.44,.72);lights.push(l);g.add(l)
 }
 for(let k=0;k<3;k++)for(let j=0;j<20;j++){
  const x=(j-10)*.52,t=d+k*.52
  const pt=(v,u)=>[c.X(u)+v,c.H(u,v)+.053,-u]
  p.quad(pt(x,t),pt(x+.52,t),pt(x+.52,t+.52),pt(x,t+.52),(j+k)%2?white:black)
 }
 // Checker stripe is in course coordinates
 const a=p.mesh(),n=a.geometry.attributes.position,v=new T.Vector3()
 g.updateMatrixWorld()
 for(let i=n.count-360;i<n.count;i++){
  v.fromBufferAttribute(n,i);g.worldToLocal(v);n.setXYZ(i,v.x,v.y,v.z)
 }
 a.geometry.computeBoundingSphere();g.add(a);scene.add(g)
 return {g,lights}
}
const PINE=[0x81b349,0x8dc247,0x80ae40,0x85b943],DIRT=[0xd7a268,0xe5ad72,0xdca56e,0xe6af74]
function* section(c,index,buffers){
 const p=new Poly(123456+index*7123,buffers),r=p.r,from=index*80,to=from+80
 const wet=c.weather==='rain'
 const choose=a=>a[Math.floor(r()*a.length)]
 const bridge=index>0&&index%9===5
 const pt=(d,x,y=0)=>[c.X(d)+x,c.H(d,x)+y,-d]
 const terrain=(d,x)=>{
  let excess=Math.max(0,Math.abs(x)-6)
  return (Math.sin(d*.043+x*.076)+Math.sin(d*.135+x*.52)*.38)*Math.min(2,excess*.22)+
  excess*(.11+Math.sin(d*.013)*Math.sign(x)*.46)+Math.sin(d*.09+x*.15)*excess*.075
 }
 let prev=null
 for(let d=from;d<=to;d+=bridge?2:1){
  if((d-from)%8===0&&d!==from)yield
  const row=[-5.4,-5,-4.2,-2.8,-1.5,0,1.5,2.8,4.2,5,5.4].map((x,i)=>pt(d,i===0||i===10?x:x+.16*Math.sin(i*4+d*.42)))
  if(prev){
   if(bridge){
    for(let j=0;j<5;j++){
     const a=d-2+j*.4,b=a+.4
     p.quad(pt(a,-5.5),pt(a,5.5),pt(b,5.5),pt(b,-5.5),0xb97843,.75+r()*.42)
     p.quad(pt(a,-5.5,.01),pt(a,5.5,.01),pt(a+.03,5.5,.01),pt(a+.03,-5.5,.01),0x5c3822)
    }
   }else{
    for(let j=1;j<row.length;j++){
     let s=Math.abs(j-5.5)
     p.quad(prev[j-1],prev[j],row[j],row[j-1],s>4?0x936341:s>3?0xb9814f:choose(DIRT),.98+.06*r(),2)
    }
    for(let j=0;j<11;j++){
     const x=(r()-.5)*10.5,u=d-r(),w=.012+r()**3*.15
     p.tri(pt(u,x-w,.023),pt(u+.12,x+w,.023),pt(u+.12+r()*.42,x-w*.5,.023),choose([0xb48151,0xf3c28b,0xc58b52,0xf5ca8f]))
    }
    for(let x of [-3.2,-2.94,-.45,-.27,1.98,2.17]){
     const a=x+.7*Math.sin(d*.089+x*.07),b=x+.7*Math.sin((d-1)*.089+x*.07)
     p.quad(pt(d,a,.016),pt(d,a+.12,.016),pt(d-1,b+.12,.016),pt(d-1,b,.016),r()>.3?0xc68e56:0xd49f6a)
    }
   }
  }
  prev=row
 }
 // The wet dirt is darker, with pooled light on flatter stretches of trail.
 if(wet&&!bridge){
  for(let i=0;i<p.size;i+=3){
   p.c[i]*=.44;p.c[i+1]*=.55;p.c[i+2]*=.71
  }
  const puddle=rand(1357+index*601)
  for(let j=0;j<42;j++){
   if(j%14===0)yield
   const x=(puddle()-.5)*8.4,d=from+1+puddle()*78
   if(Math.abs(c.S(d))>.29||Math.abs(c.B(d))>.096)continue
   const sx=.22+puddle()*.63,sz=.24+puddle()*.59,a=pt(d,x,.034)
   const ring=[]
   for(let k=0;k<9;k++){
    const angle=k*Math.PI*2/9,radius=.6+.55*puddle()
    ring.push(pt(d+sz*radius*Math.cos(angle),x+sx*radius*Math.sin(angle),.034))
   }
   for(let k=0;k<9;k++)p.tri(a,ring[k],ring[(k+1)%9],k<3?0x78909c:0x657884)
   for(let k=-1;k<=1;k++){
    const u=d+sz*.24*k,b=x+sx*(puddle()-.5)*.58
    p.tri(pt(u,b-.36*sx,.042),pt(u,b+.36*sx,.042),pt(u+.043,b,.042),0xb2ccd5)
   }
  }
 }
 const shadeRanges=[[0,p.size]]
 for(const s of [-1,1]){
  const begin=p.size
  let last
  for(let d=from;d<=to;d+=2){
   if((d-from)%16===0)yield
   const row=[5.4,6.2,8,11,16,22,34,51,84,150].map(x=>{
    const v=x*s
    return pt(d,v,bridge&&x<51?-22+Math.sin(d*.2):terrain(d,v)-(x===5.4?.08:0))
   })
   if(last)for(let i=1;i<row.length;i++)p.quad(last[i-1],last[i],row[i],row[i-1],bridge&&i<8?0x3ab9c8:i>6?0x5f954a:choose(PINE),.88+.18*r(),2)
   last=row
  }
  for(let j=0;j<80;j++){
   if(j%10===0)yield
   const d=from+j,x=5.35*s
   if(j%4===0||bridge&&j%2===0){
    p.box(...pt(d,x,.42),.17,1.8,.19,bridge?0x744427:0x272c25)
    p.box(...pt(d,x,1.22),.19,.22,.21,white)
   }
   const barrier=bridge||index%4===2||index===0||Math.abs(c.B(d))>.083
   if(barrier){
    for(const h of bridge?[.42,1.08]:[.97]){
     const w=bridge?.23:.32
     p.quad(pt(d,x,h),pt(d,x,h-w),pt(d+1,x,h-w),pt(d+1,x,h),bridge?0xa76b3c:(j%4===0?white:orange))
    }
   }else p.quad(pt(d,x,.8),pt(d,x,.72),pt(d+1,x,.72),pt(d+1,x,.8),j%3===0?white:orange)
   if(bridge)continue
   for(let a=0;a<6;a++){
    const v=(5.63+r()*3.7)*s,t=d+r(),y=terrain(t,v)
    for(let k=-1;k<2;k++){
     let u=v+.11*k
     p.tri(pt(t,u-.1,y-.11),pt(t,u+.1,y-.12),pt(t+.1,u+.19*k,y+.12+r()*.48),choose([0x538c2e,0x74a126,0xbacf40,0x87a928]))
    }
    if(r()<.095)p.rock(...pt(t,v,y+.24),.115,r()>.5?0xffc500:0xfffaf1)
   }
  }
  shadeRanges.push([begin,p.size])
  if(!bridge){
   for(let i=0;i<118;i++){
    if(i%16===0)yield
    const d=from+80*r(),v=s*(7.2+r()**1.5*47),y=terrain(d,v),h=3+r()*10
    const [x,Y,z]=pt(d,v,y-.52)
    if(i%5===0||Math.abs(v)<8)p.rock(x,Y+.13,z,.55+r()*2.4,choose([0x777b77,0x9a927e,0x686d6a]))
    else {
     p.tree(x,Y-.3,z,h,Math.floor(r()*5),Math.abs(v)>19)

    }
   }
   if(index%3===0&&s>0)chalet(p,...pt(from+32,13,terrain(from+32,13)-1),3.2)
  }
  for(let i=0;i<2;i++){
   let t=from+i*40+12,v=5.9*s
   if(!bridge){
    p.box(...pt(t,v,1.9),.12,5,.12,black)
    let a=pt(t,v,4.36)
    p.quad(a,[a[0]+s*1.02,a[1]-.22,a[2]],[a[0]+s*.8,a[1]-3.2,a[2]],[a[0],a[1]-3.8,a[2]],orange)
    for(let u of [1.1,1.6,2.1])p.quad([a[0],a[1]-u,a[2]+.02],[a[0]+s*.86,a[1]-u-.24,a[2]+.02],[a[0]+s*.86,a[1]-u-.49,a[2]+.02],[a[0],a[1]-u-.24,a[2]+.02],white)
   }
   t+=19
   if(Math.abs(c.B(t))>.045&&Math.sign(c.B(t))===s){
    p.box(...pt(t,v,.8),.12,2,.12,black)
    p.box(...pt(t,v,1.82),1.85,1.62,.1,black)
    for(let h of [-1,1])p.quad(pt(t-.058,v-.62*s,1.82),pt(t-.058,v+.02*s,1.82),pt(t-.058,v+.62*s,1.82+h*.61),pt(t-.058,v-.02*s,1.82+h*.61),0xffcc00)
   }
  }
 }
 if(index%3===0){
  const d=from+56
  const a=pt(d,-8,7),b=pt(d,8,7)
  for(let s of [-1,1])p.box(...pt(d,s*8,2.1),.2,10,.2,black)
  cable(a,b,p,.04)
  for(let i=0;i<22;i++){
   const x=-7.7+i*.71,y=7-Math.sin((x+8)*Math.PI/16)*.88
   p.tri(pt(d,x,y),pt(d,x+.66,y),pt(d,x+.31,y-.84),[white,orange,0x1d2724][i%3])
  }
 }
 if(index%5===1){
  const t=from+28
  const a=pt(t,-46,17),b=pt(t+24,46,18);cable(a,b,p,.12)
  for(let i=0;i<4;i++){
   const v=.18+i*.22
   const [x,y,z]=a.map((x,j)=>x+(b[j]-x)*v-(j===1?Math.sin(v*Math.PI)*2.64:0))
   p.box(x,y-1.2,z,.12,2.5,.12,black);p.box(x,y-2.6,z,3.3,2.66,2.8,0xe63816)
   p.box(x,y-2.24,z,3.39,1.24,2.9,0x213a49)
   for(let dx of [-.95,.95])p.box(x+dx,y-2.24,z,.12,1.33,2.98,orange)
  }
 }
 // Break up the dirt and verge with cool, dappled shade from the trees.
 for(const [start,end] of shadeRanges)for(let k=start;k<end;k+=3){
  if((k-start)%4500===0)yield
  const d=-p.v[k+2], x=p.v[k]-c.X(d)
  if(Math.abs(x)>11||start>0&&p.v[k+1]>c.H(d,x)+1.22)continue
  const u=d-.54*x
  const shade=clamp((Math.sin(u*.73)+.58*Math.sin(u*.259)+.4*Math.sin(u*2.6+x*.5)+.44-.15*x)*.28,0,.47)*(c.weather==='sunny'?1.18:.38)
  p.c[k]*=1-shade;p.c[k+1]*=1-.87*shade;p.c[k+2]*=1-.43*shade
 }
 const mesh=p.mesh();mesh.name='Section '+index
 const middle=from+40
 mesh.geometry.boundingSphere=new T.Sphere(new T.Vector3(c.X(middle),c.H(middle),-middle),400)
 if(wet)mesh.material.color.setRGB(.58,.71,.97)
 else if(c.weather==='overcast')mesh.material.color.setRGB(.87,.91,.98)
 else mesh.material.color.setRGB(1.13,1.05,.96)
 return mesh
}
export function world(c,scene){
 const wet=c.weather==='rain'
 scene.fog=wet?new T.FogExp2(0x9db5c7,.012):c.weather==='sunny'?new T.FogExp2(0xfff2d6,.0057):new T.FogExp2(0xd1dfe4,.0075)
 const sky=createSky(scene,c.weather),gateA=gate(c,11,true,scene),gateB=gate(c,c.length,false,scene)
 const rain=wet?rainfall(scene):null
 // Build one section at a time while the camera is still several sections
 // away. Recycle its typed arrays only after its mesh leaves the scene.
 const chunks=new Map(),spare=[]
 const ahead=wet?210:c.weather==='sunny'?350:285
 const lastOffset=Math.ceil(ahead/80)+1
 const order=[0,1,-1]
 for(let i=2;i<=lastOffset;i++)order.push(i)
 function build(i,until){
  let job=chunks.get(i)
  if(!job){
   const buffers=spare.pop()||{v:new Float32Array(150000),c:new Float32Array(150000)}
   job={buffers,gen:section(c,i,buffers),mesh:null}
   chunks.set(i,job)
  }
  if(job.mesh)return true
  do{
   const step=job.gen.next()
   if(step.done){
    job.mesh=step.value;job.gen=null
    job.mesh.visible=false;scene.add(job.mesh)
    return true
   }
  }while(performance.now()<until)
  return false
 }
 function prepare(d=0,budget=4){
  const until=performance.now()+budget,index=Math.floor(d/80)
  for(const offset of order){
   if(!build(index+offset,until)||performance.now()>=until)break
  }
 }
 function update(d){
  const index=Math.floor(d/80)
  for(const [i,job] of chunks)if(i<index-1||i>index+lastOffset){
   if(job.mesh){scene.remove(job.mesh);dispose(job.mesh)}
   spare.push(job.buffers);chunks.delete(i)
  }
  // On skip, restart or seek, make sure the immediate road always exists.
  build(index,Infinity);build(index+1,Infinity)
  if(d-index*80<15)build(index-1,Infinity)
  prepare(d,2)
  for(const [i,{mesh}] of chunks)if(mesh){
   mesh.visible=(i+1)*80>d-(d<15?65:15)&&i*80<d+ahead
  }
  gateA.g.visible=d<40;gateB.g.visible=d>c.length-265
  sky.position.set(c.X(d)*.85,(c.H(d-24)+c.H(d)+c.H(d+24))/3-10,-d*.995)
 }
 return {update,prepare,lights:gateA.lights,rain}
}
