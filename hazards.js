export const tokens=['ETH','SOL','XRP','LTC']
export const critics=['Central Banker','Gold Bug','Bank CEO']
export const losses={alt:100,walker:250}
export const energySeconds=5
export const grab={lock:1.25,close:2.65,end:3.68,bonus:500,radius:1.58}

export function biggestDip(values,distanceAt,length){
 let peak=0,from=0,to=0,drop=0
 for(let i=1;i<values.length;i++){
  if(values[i]>values[peak])peak=i
  const fall=values[peak]-values[i]
  if(fall>drop){drop=fall;from=peak;to=i}
 }
 if(!drop)return null
 const trough=distanceAt(to/(values.length-1))
 // Start the tell before the trough and leave room to finish the grab on a
 // late dip, even at full boost. A completely rising course has no encounter.
 return {from,to,trough,start:Math.max(20,Math.min(length-170,trough-62))}
}

export function quantumStep(s,c,dt,event){
 if(!c.dip||s.d<c.dip.start||s.quantum>=grab.end)return
 if(s.quantum<0){
  s.quantum=0;s.handSide=s.x>0?-1:1
  event('quantum')
 }
 const elapsed=s.quantum
 s.quantum=Math.min(grab.end,elapsed+dt)
 if(elapsed<grab.lock){
  s.targetX=s.x
  if(s.quantum>=grab.lock)event('lock')
 }
 if(elapsed<grab.close&&s.quantum>=grab.close){
  const escaped=!s.wipe&&(Math.abs(s.x-s.targetX)>grab.radius||s.air>1.24)
  if(escaped){
   s.score+=grab.bonus;s.escape=1;event('escaped',grab.bonus)
  }else{
   s.escape=-1
   if(!s.wipe){s.spd*=.54;s.pad=0;s.energy=0}
   event('caught')
  }
 }
}

// Pick one gap with an open approach and exit on the same side.
export function placeDrink(length,blocks,packs,hazards,pitch,H,dip){
 let best,weight=Infinity
 for(let d=length*.32;d<length*.71;d+=3){
  const near=blocks.filter(b=>Math.abs(b.d-d)<62)
  if(dip&&Math.abs(dip.start-d)<320)continue
  if(near.some(b=>Math.abs(b.d-d)<10))continue
  const grade=Math.abs(pitch(d))
  const hidden=Math.max(0,H(d-12)-(H(d-24)+H(d))*.5)
  const nearby=packs.filter(p=>Math.abs(p.d-d)<20)
  const busy=hazards.some(h=>Math.abs(h.d-d)<41)
  for(const side of [-1,1]){
   const x=side*3.73
   let cost=grade*6+hidden*2+Math.abs(d/length-.5)*4+(busy?12:0)
   for(const p of nearby)cost+=Math.abs(p.x-x)<2.4?18:1.5
   for(const b of near){
    cost+=Math.max(0,20-Math.abs(b.d-d))*.32
    if(Math.abs(b.x-x)<2.5)cost+=b.d>d?24:8
   }
   if(cost<weight){weight=cost;best={type:'drink',d,x,side}}
  }
 }
 const spot=best||{type:'drink',d:length*.5,x:3.73,side:1}
 for(let i=hazards.length-1;i>=0;i--)if(Math.abs(hazards[i].d-spot.d)<36)hazards.splice(i,1)
 return spot
}

// Keep each crossing or token in its own gap, away from the takeoff for a jump.
export function hazardLayout(blocks,packs,pitch){
 const result=[]
 let coins=0,walkers=0,last=-Infinity
 for(let i=1;i<blocks.length;i++){
  const left=blocks[i-1],right=blocks[i]
  if(i-(result.at(-1)?.gap??-2)<2)continue
  const person=result.length%4===1
  let d,weight=Infinity
  for(const f of [.5,.43,.57,.36,.64,.31,.69]){
   const pos=left.d+(right.d-left.d)*f
   if(pos-left.d<11||right.d-pos<11||pos-last<72)continue
   if(packs.some(p=>Math.abs(p.d-pos)<(p.type==='ramp'?13:9)))continue
   const slope=Math.abs(pitch(pos))
   if(person&&slope>.59&&pos-last<210)continue
   const cost=Math.abs(f-.5)+(person?slope:.16*slope)
   if(cost<weight){d=pos;weight=cost}
  }
  if(d===undefined)continue
  // Seed the lane and walking rhythm from the preceding mined block.
  const seed=left.id*0.61803398875%1
  const type=person?'walker':'alt'
  const h={d,type,cost:losses[type],gap:i}
  if(person){
   h.label=critics[walkers++%critics.length]
   h.rate=.71+seed*.24
   h.phase=seed*2*Math.PI
  }else{
   h.label=tokens[coins++%tokens.length]
   const lanes=[-3.25,-1.65,0,1.65,3.25].filter(x=>Math.abs(x-left.x)>=1.5&&x!==result.at(-1)?.x)
   h.x=lanes[Math.floor(seed*lanes.length)]
  }
  result.push(h)
  last=d
 }
 return result
}

// Both the contact test and the renderer use the simulation clock. The walkers
// change direction smoothly at the tape, even if the rider brakes or pauses.
export function hazardX(o,time){
 if(o.type==='alt')return o.x
 return 4.46*Math.asin(.99*Math.sin(o.phase+time*o.rate))/Math.asin(.99)
}

export function checkHazards(s,c,event){
 while(s.hazard<c.hazards.length){
  const o=c.hazards[s.hazard],person=o.type==='walker'
  if(o.d-s.d>(person?.55:.15))break
  s.hazard++
  if(s.wipe||s.air>=(person?1.97:1.72))continue
  if(Math.abs(s.x-hazardX(o,s.time))>(person?.91:1.03))continue
  const loss=Math.min(s.score,o.cost)
  s.score-=loss
  s.lost+=loss
  if(person)s.pedHits++
  else s.altHits++
  event('penalty',{label:o.label,loss})
 }
}
