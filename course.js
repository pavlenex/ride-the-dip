import {loadSnapshot,validSnapshot} from './feeds.js'
import seed from './course.json' with {type:'json'}
import {hazardLayout,placeDrink,biggestDip} from './hazards.js'
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t
export const laneX=[-3.45,-1.7,0,1.7,3.45]
export const rand = (s=713) => () => ((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296;
export const cash=(v,d=0)=>'$'+v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
export const when=t=>new Date(t*1000).toISOString().slice(11,16)
export const date=t=>new Date(t*1000).toLocaleDateString('en-GB',{timeZone:'UTC',day:'2-digit',month:'short',year:'numeric'})
export const storageScope=typeof location!=='undefined'&&location.protocol!=='file:'?new URL('.',location.href).pathname+':':''
export const get=(k,def)=>{try{return JSON.parse(localStorage.getItem('br3:'+storageScope+k)??'null')??def}catch{return def}}
export const save=(k,v)=>{try{localStorage.setItem('br3:'+storageScope+k,JSON.stringify(v))}catch{}}
export function initial(){
 const data=get('saved',seed)
 return data?.end>seed.end&&validSnapshot(data)?data:seed
}
export async function update(previous,origin=''){
 let data
 if(origin){
  const response=await fetch(origin+'/ride-api/course',{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)})
  if(!response.ok)throw Error('Shared course unavailable')
  data=await response.json()
  if(!validSnapshot(data))throw Error('Invalid shared course')
 }else data=await loadSnapshot(previous)
 save('saved',data)
 return data
}
export function course({prices,blocks,end}){
 const values=[],start=end-86400
 for(let i=0,j=0;i<=288;i++){
  const t=start+300*i
  while(j<prices.length-2&&prices[j+1][0]<t)j++
  const [a,x]=prices[j],[b,y]=prices[j+1]
  values.push(lerp(x,y,clamp((t-a)/(b-a||1),0,1)))
 }
 const low=Math.min(...values), high=Math.max(...values),range=Math.max(1,high-low)
 // The five-minute prices are elevation anchors. No baseline or smoothing of the heights.
 const count=values.length-1
 const sample=(a,q)=>{const u=clamp(q,0,a.length-1),i=Math.min(a.length-2,Math.floor(u));return lerp(a[i],a[i+1],u-i)}
 const price=t=>sample(values,t*count)
 const nominal=Math.max(3900,blocks.length*34+90)
 const variation=values.reduce((s,v,i)=>s+(i?Math.abs(v-values[i-1]):0),0)
 const metersPerDollar=nominal*Math.min(.16/range,.88/Math.max(variation,1))
 const elevations=values.map(v=>(v-values[0])*metersPerDollar)
 const stations=[0],gradients=[],derivatives=[]
 let descent=0
 // Give a big candle enough run for its full descent or climb. Never clip a price move.
 for(let i=0;i<count;i++){
  const dy=elevations[i+1]-elevations[i]
  const run=Math.hypot(nominal*.77/count,dy/(dy<0?1.28:.91))
  stations.push(stations[i]+run)
  gradients.push(dy/run)
  descent+=Math.max(0,-dy)
 }
 const length=stations[count],N=Math.ceil(length)
 const distanceAt=t=>sample(stations,t*count)
 // A short lookup table avoids binary searches in the terrain generator.
 const segments=new Uint16Array(N+1)
 for(let i=0,j=0;i<=N;i++){
  while(j<count-1&&i>=stations[j+1])j++
  segments[i]=j
 }
 const segment=d=>{
  const i=segments[clamp(Math.floor(d),0,N)]
  return i<count-1&&d>=stations[i+1]?i+1:i
 }
 const progress=d=>{
  const i=segment(d)
  return clamp((i+(d-stations[i])/(stations[i+1]-stations[i]))/count,0,1)
 }
 // Shape-preserving Hermite interpolation rounds transitions between candles.
 // Peaks and troughs keep their exact prices. Each interval remains monotone.
 for(let i=0;i<=count;i++){
  const l=gradients[Math.max(0,i-1)],r=gradients[Math.min(count-1,i)]
  derivatives.push(l*r>0?2*l*r/(l+r):0)
 }
 function height(d){
  if(d<=0)return d*derivatives[0]
  if(d>=length)return elevations[count]+(d-length)*derivatives[count]
  const i=segment(d),span=stations[i+1]-stations[i],u=(d-stations[i])/span
  return lerp(elevations[i],elevations[i+1],u*u*(3-2*u))+
   span*u*(1-u)*((1-u)*derivatives[i]-u*derivatives[i+1])
 }
 // Steering follows the broader bends independently of vertical relief.
 let xPts=Array.from({length:N+1},(_,d)=>(price(progress(d))-low-range*.5)/range*nominal*.036)
 for(const width of [19,17,13]){
  const a=xPts
  let sum=0
  for(let k=-width;k<=width;k++)sum+=a[Math.max(k,0)]
  xPts=a.map((_,i)=>{
   const x=sum/(2*width+1)
   sum+=a[Math.min(N,i+width+1)]-a[Math.max(0,i-width)]
   return x
  })
 }
 const V=d=>(sample(xPts,d+2)-sample(xPts,d-2))/4
 const X=d=>sample(xPts,d)
 const B=d=>clamp((V(d-12)-V(d+12))*.32,-.15,.15)
 const S=d=>(height(d+.65)-height(d-.65))/1.3
 const H=(d,x=0)=>height(d)+(x?x*B(d):0)
 const pitch=d=>Math.atan2(S(d),Math.hypot(1,V(d)))
 let trailLength=0
 for(let i=0;i<N;i++){
  const j=Math.min(length,i+1)
  trailLength+=Math.hypot(j-i,X(j)-X(i),height(j)-height(i))
 }
 const obstacles=[...blocks].reverse().map(([id,time,pool,hash],i)=>{
  const random=rand(id*31471)
  const d=65+(length-110)*(i/Math.max(1,blocks.length-1))
  const x=laneX[Math.floor(random()*laneX.length)]
  return {id,time,pool,hash,d,x,i}
 })
 const packs=[]
 for(let i=0;i<obstacles.length;i++){
  const b=obstacles[i],lane=b.x>0?-2.8:b.x<0?2.8:(i%2?-3:3)
  if(i%5===2)packs.push({d:b.d-8,x:lane,type:'pad'})
  else if(i%7===4)packs.push({d:b.d-12,x:b.x,type:'ramp'})
  else if(i%3===0)for(let j=-1;j<=1;j++)packs.push({d:b.d+j*4.6,x:lane,type:'coin'})
 }
 const dip=biggestDip(values,distanceAt,length)
 const hazards=hazardLayout(obstacles,packs,pitch).filter(h=>!dip||h.d<dip.start-15||h.d>dip.start+118)
 const drink=placeDrink(length,obstacles,packs,hazards,pitch,H,dip)
 // Stable for the same price profile and block layout across reloads.
 let fingerprint=0
 for(const ch of JSON.stringify([values,blocks.map(b=>b[0])]))fingerprint=Math.imul(fingerprint,31)+ch.charCodeAt(0)|0
 const key='v2-'+blocks[0][0]+'-'+(fingerprint>>>0).toString(36)
 // Suppress floating-point noise at exactly -2% without rounding to display precision.
 const change=+((values[288]-values[0])*100/values[0]).toFixed(9)
 const weather=change < -2?'rain':change > 0?'sunny':'overcast'
 return {values,price,low,high,range,length,trailLength,progress,distanceAt,metersPerDollar,X,H,V,S,B,pitch,obstacles,packs,hazards,drink,dip,key,end,drop:Math.round(descent),change,weather}
}
