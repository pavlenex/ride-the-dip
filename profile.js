import {clamp,lerp,date,when} from './course.js'
const orange='#ff560d',ink='#171916',ivory='#faf9f5'
function biker(g,x,y,size,angle,roll,crank){
 g.save();g.translate(x,y);g.rotate(angle);g.scale(size,size);g.translate(0,10.5)
 const line=(pts,w,col=ink)=>{
  g.beginPath()
  for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1])
  g.strokeStyle=col;g.lineWidth=w;g.stroke()
 }
 const dot=(a,b,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(a,b,r,0,7);g.fill()}
 g.lineJoin='round';g.lineCap='round'
 for(const s of [-18,18]){
  dot(s,-10.5,11.6,ink);dot(s,-10.5,8.8,ivory)
  for(let i=0;i<5;i++){let a=i*Math.PI/5+roll;line([s+8*Math.cos(a),-10.5+8*Math.sin(a),s-8*Math.cos(a),-10.5-8*Math.sin(a)],.77,'#97988f')}
  dot(s+10.2*Math.cos(roll),-10.5+10.2*Math.sin(roll),1.04,'#ff8e34')
  dot(s,-10.5,2,ink)
 }
 const hip=-27+.93*Math.cos(crank*2),lean=clamp(-angle*4,-3,3)
 function leg(a,color){
  const px=5.1*Math.cos(a),py=-10.5+5.1*Math.sin(a)
  const dx=px+9,dy=py-hip,len=Math.hypot(dx,dy),k=Math.sqrt(Math.max(0,12*12-len*len/4))/len
  line([0,-10.5,px,py],1.6,ink)
  line([-9,hip,-9+dx*.5+dy*k,hip+dy*.5-dx*k,px,py],4.6,color)
  line([px-1,py,px+4,py],3.2,color)
 }
 leg(crank+Math.PI,'#565954')
 line([-18,-10.5,-9,-23,0,-10.5,-18,-10.5],2.4)
 line([-8,-23,11,-25,0,-10.5],3.2,orange)
 line([18,-10.5,10,-29,15,-30],2.8)
 line([16,-12,12,-20],2.8,orange)
 line([-13,-24,-6,-24],3.1)
 line([-8,hip-2,2+lean,hip-14],11.5,ink);line([-7,hip-3,2+lean,hip-13],8.7,orange)
 leg(crank,ink)
 line([-2+lean,hip-10,6,-31,14,-30],4.6)
 line([lean,hip-10,5,-33],4.1,orange)
 g.translate(lean,hip+27)
 dot(8,-47,6.9,ink);dot(10,-48,4.2,orange)
 line([3,-51,10,-52,17,-50],4,ink);line([10,-48,15,-47],2.5,ivory)
 line([8,-43,13,-42],2.6)
 g.restore()
}
function flag(g,x,y,s){
 g.save();g.translate(x,y);g.scale(s,s);g.lineCap='round';g.lineWidth=2.9;g.strokeStyle=ink;g.beginPath();g.moveTo(0,0);g.lineTo(0,-50);g.stroke()
 g.translate(1,-49);g.transform(1,.065,0,1,0,0)
 g.fillStyle='white';g.fillRect(0,0,30,20);g.fillStyle=ink
 for(let i=0;i<6;i++)for(let j=0;j<4;j++)if((i+j)%2===0)g.fillRect(i*5,j*5,5.1,5.1)
 g.lineWidth=.7;g.strokeRect(0,0,30,20);g.restore()
}
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
// Canvas coordinates increase downwards. The 3D preview uses these same pixels.
export function chartY(c,value,top,bottom){
 return lerp(bottom,top,(value-c.low)/c.range)
}
export function makeProfile(canvas,scrub,sprite){
 let w,h,l,r,top,bottom,dpr
 const ctx=sprite.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let route,path,scale,lap=0,distance=0,index=0,spin=0
 function resize(){
  w=Math.max(160,innerWidth);h=Math.max(100,innerHeight);dpr=Math.min(2,devicePixelRatio,Math.sqrt(5400000/(w*h)))
  canvas.width=w*dpr;canvas.height=h*dpr
  sprite.width=sprite.height=160*dpr;route=null
  const portrait=w<680,short=h<580
  l=portrait?26:Math.max(66,w*.081)
  r=w-(portrait?37:Math.max(88,w*.086))
  top=h*(short&&portrait?.397:portrait?.39:.365);bottom=h*(portrait?.676:.697)
  Object.assign(scrub.style,{left:l+'px',width:(r-l)+'px',top:(top-32)+'px',height:(bottom-top+64)+'px'})
 }
 // Sample a rolling tire against the actual polyline. Fit both axles to that
 // envelope, then parameterize by distance so a cliff never teleports the bike.
 function trace(c){
  route=c
  scale=Math.min(1.25,w<680?.67:h<580?.62:w/1220)
  const radius=11.6*scale,half=18*scale,width=r-l,margin=Math.ceil(half)+3
  const tire=new Float32Array(Math.ceil(width)+margin*2+2)
  const y=x=>chartY(c,c.price(clamp(x/width,0,1)),top,bottom)
  for(let i=0;i<tire.length;i++){
   const x=i-margin
   let cy=y(x)-radius
   for(let j=1;j<radius;j++)cy=Math.min(cy,Math.min(y(x-j),y(x+j))-Math.sqrt(radius*radius-j*j))
   tire[i]=cy-1
  }
  const at=x=>{const a=x+margin,j=Math.floor(a);return lerp(tire[j],tire[j+1],a-j)}
  const raw=[]
  for(let i=0;i<=Math.ceil(width);i++){
   const x=Math.min(i,width)
   let dx=half
   for(let j=0;j<4;j++){
    const grade=(at(x+dx)-at(x-dx))/(2*dx)
    dx=lerp(dx,half/Math.hypot(1,grade),.6)
   }
   const a=at(x-dx),b=at(x+dx)
   raw.push({y:(a+b)*.5,angle:clamp(Math.atan2(b-a,2*dx),-1.04,1.04)})
  }
  path=[];lap=0;index=0
  const span=Math.max(3,Math.round(7*scale))
  for(let i=0;i<raw.length;i++){
   let y=0,angle=0
   for(let j=-span;j<=span;j++){
    const s=raw[clamp(i+j,0,raw.length-1)],weight=(span+1-Math.abs(j))/((span+1)**2)
    y+=s.y*weight;angle+=s.angle*weight
   }
   if(i)lap+=Math.hypot(1,y-path[i-1].y)
   path.push({y,angle,dist:lap})
  }
  distance=0
 }
 function animate(c,dt){
  const fresh=c!==route
  if(fresh)trace(c)
  if(!fresh&&!dt)return
  if(reduced.matches&&distance===0&&!fresh)return
  if(reduced.matches){distance=0;index=0}
  else{
   distance+=dt*lap/clamp(w/115,8.5,15)
   if(distance>=lap){distance-=lap;index=0}
   spin+=dt*8.1
  }
  while(index<path.length-2&&path[index+1].dist<distance)index++
  const a=path[index],b=path[index+1],f=(distance-a.dist)/(b.dist-a.dist)
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,160,160)
  ctx.globalAlpha=1-ease((distance/lap-.97)/.03)
  biker(ctx,80,80,scale,lerp(a.angle,b.angle,f),distance/(11.6*scale),spin)
  sprite.style.transform='translate3d('+(l+index+f-80)+'px,'+(lerp(a.y,b.y,f)-80)+'px,0)'
 }
 function draw(c,focus,transition=0){
  const g=canvas.getContext('2d'),small=w<680,short=h<580
  const y=v=>chartY(c,v,top,bottom),x=t=>lerp(l,r,t)
  const off=ease(transition/.48),morph=ease(transition/.89),built=ease((transition-.75)/1.32)
  const dot=(u,v,r,col)=>{g.beginPath();g.arc(u,v,r,0,7);g.fillStyle=col;g.fill()}
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);g.lineJoin='round';g.lineCap='round'
  const base=bottom+(short?8:18)
  g.globalAlpha=1-off
  g.font='600 '+(small||short?10:12)+'px Inter';g.textBaseline='middle'
  g.strokeStyle='#3b473b32';g.lineWidth=1;g.beginPath();g.moveTo(l,base);g.lineTo(r,base);g.stroke()
  const labelY=base+(short?13:18)
  g.fillStyle='#616660';g.textAlign='left';g.fillText(c.live?'24h ago':'24h earlier',l,labelY)
  g.textAlign='right';g.fillText(c.live?'Now':'Saved · '+date(c.end).slice(0,6)+' '+when(c.end)+' UTC',r,labelY)
  const pts=c.values.map((v,i)=>[x(i/288),y(v)])
  g.beginPath();for(const [u,v] of pts)g.lineTo(u,v)
  g.lineTo(r,base);g.lineTo(l,base);g.closePath()
  let grad=g.createLinearGradient(0,top,0,base)
  grad.addColorStop(0,'#ff690a43');grad.addColorStop(.64,'#ff811423');grad.addColorStop(1,'#ffa34404')
  g.fillStyle=grad;g.fill()
  g.globalAlpha=1
  g.save()
  if(built>0){const edge=pts[Math.round(288*built)][0];g.beginPath();g.rect(edge-1,0,w,h);g.clip()}
  g.beginPath();for(const [u,v] of pts)g.lineTo(u,v)
  g.strokeStyle=ivory;g.lineWidth=(small?4.5:7)+morph*6;g.stroke()
  g.strokeStyle=orange;g.lineWidth=(small?2.4:3.6)+morph*3;g.stroke()
  g.restore()
  g.globalAlpha=1-off
  const s=Math.min(1.25,small?.67:short?.62:w/1220)
  if(focus===null){
   const last=pts.at(-1)
   flag(g,last[0],last[1],s*.89)
   dot(last[0],last[1],7,ivory);dot(last[0],last[1],4.6,orange)
  }else{
   const a=x(focus),b=y(c.price(focus))
   g.setLineDash([4,3]);g.strokeStyle=ink;g.lineWidth=1.15;g.beginPath();g.moveTo(a,b);g.lineTo(a,base);g.stroke();g.setLineDash([])
   dot(a,b,8,ivory);dot(a,b,5,orange);g.globalAlpha=1
   return [a,b]
  }
  g.globalAlpha=1
 }
 resize()
 return {draw,animate,resize,layout:()=>({w,h,l,r,top,bottom}),progress:clientX=>Math.round(clamp((clientX-l)/(r-l),0,1)*288)/288}
}
