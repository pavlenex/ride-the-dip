import * as T from 'three'
import {Poly,texture,plane} from './geo.js'
import {characterName} from './portraits.js'
import {clamp} from './course.js'
import {tokens,critics,grab} from './hazards.js'
import {altcoin,pedestrian,walk,lightningPad,fitPad,spectator,offerDrink} from './hazard-art.js'
function block(){
 const g=new T.Group(),p=new Poly()
 const r=p.r
 p.box(0,.87,0,2.41,1.74,1.66,0x38208f)
 p.box(0,.83,0,2.49,1.52,1.7,0x7444ea)
 for(let s of [-1,1]){
  p.box(s*1.17,.85,.85,.102,1.64,.07,0xc6a7ff)
  p.box(0,.89+s*.752,.85,2.42,.087,.09,0xe6dcff)
 }
 for(let i=0;i<9;i++)for(let j=0;j<5;j++){
  const col=[0x7850df,0x975fea,0xb28cff,0x5631b8,0x7146dc][Math.floor(r()*5)]
  p.box((i-4)*.24,.34+j*.282,.867,.223,.265,.067,col)
  p.box((i-4)*.25,1.731,(j-2)*.307,.233,.059,.286,col)
 }
 p.box(0,.025,0,2.87,.026,1.99,0x73533a)
 g.add(p.mesh())
 const icon=texture(128,128,ctx=>{
  ctx.shadowColor='#251447';ctx.shadowBlur=16;ctx.fillStyle='white';ctx.font='bold 98px Arial';ctx.textAlign='center';ctx.fillText('₿',64,100)
 });plane(icon,1.47,1.4,0,.88,.92,g)
 return g
}
function pickup(type){
 const g=new T.Group()
 if(type==='coin'){
  const mat=new T.MeshBasicMaterial({color:0xff9c08})
  const coin=new T.Mesh(new T.CylinderGeometry(.49,.49,.16,32),mat);coin.rotation.x=Math.PI/2;g.add(coin)
  const label=texture(128,128,ctx=>{
   ctx.fillStyle='#ffbd02';ctx.strokeStyle='#fff994';ctx.lineWidth=8;ctx.beginPath();ctx.arc(64,64,59,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#833802';ctx.font='bold 84px Arial';ctx.textAlign='center';ctx.fillText('₿',64,94)
  })
  for(const s of [-1,1]){let m=plane(label,1,1,0,0,s*.09,g);if(s<0)m.rotation.y=Math.PI}
 }else{
  const p=new Poly()
  if(type==='ramp'){
   for(let i=0;i<11;i++){
    p.box(0,i*.086,4.8-i*.45,2.5,.13,.45,i%2?0xba753a:0xca8a50)
   }
   for(let s of [-1,1]){
    p.tri([s*1.24,.01,0],[s*1.24,.9,.25],[s*1.24,.01,5],0x754425)
    for(let z of [1.25,2.75])p.quad([0,1.16-z*.19,z-.65],[s*1.04,1.036-z*.19,z+.04],[s*1.04,.932-z*.19,z+.58],[0,1.065-z*.19,z-.11],0xfff9c5)
   }
  }
  g.add(p.mesh())
 }
 return g
}
export function items(scene,c,labels){
 const pool={block:block(),coin:pickup('coin'),pad:lightningPad(),ramp:pickup('ramp'),drink:spectator()}
 for(const name of tokens)pool[name]=altcoin(name)
 for(const name of critics)pool[name]=pedestrian(name)
 const active=new Map(),cache=Object.fromEntries(Object.keys(pool).map(k=>[k,[]]))
 const objs=[...c.obstacles,...c.packs,...c.hazards,c.drink].sort((a,b)=>a.d-b.d),v=new T.Vector3()
 const signs=Array.from({length:3},()=>{
  const el=document.createElement('div');el.className='tag';el.innerHTML='<b></b><span></span><i></i>';labels.append(el);return el
 })
 // Measure the HUD on layout changes only. The compact guide can cover the
 // first distant pool label on phones, especially while it is expanded.
 const timer=document.querySelector('.timer'),guide=document.getElementById('guide'),tips=document.getElementById('tips')
 const rider=new T.Vector3()
 let first=0,width=0,height=0,closed,clockBox,keysBox
 function update(st,cam,t){
  const {d}=st
  if(st.time>.56&&(width!==innerWidth||height!==innerHeight||closed!==tips.hidden)){
   width=innerWidth;height=innerHeight;closed=tips.hidden
   clockBox=timer.getBoundingClientRect();keysBox=guide.getBoundingClientRect()
  }
  for(const [o,m] of active)if(o.d<d-14||o.d>d+165){scene.remove(m);cache[m.userData.index].push(m);active.delete(o)}
  let i=0,prev=[]
  cam.updateMatrixWorld()
  const pitch=c.pitch(d)
  rider.set(c.X(d)+st.x,c.H(d,st.x)+st.air+2.15*Math.cos(pitch),-d+2.15*Math.sin(pitch)).project(cam)
  const rx=(1+rider.x)*innerWidth*.5,ry=(1-rider.y)*innerHeight*.5
  while(first>0&&objs[first-1].d>=d-14)first--
  while(first<objs.length&&objs[first].d<d-14)first++
  for(let cursor=first;cursor<objs.length;cursor++){
   const o=objs[cursor]
   const z=o.d-d
   if(z>165)break
   const kind=o.label||o.type||'block',person=o.type==='walker',alt=o.type==='alt'
   let m=active.get(o)
   if(!m){
    m=cache[kind].pop()||pool[kind].clone();m.userData.index=kind
    const {x=0,d}=o;m.position.set(c.X(d)+x,c.H(d,x)+.075,-d)
    m.rotation.order='YXZ';m.rotation.set(c.pitch(d),-Math.atan(c.V(d)),c.B(d))
    if(kind==='pad')fitPad(m,o,c)
    scene.add(m);active.set(o,m)
   }
   if(kind==='block'){m.visible=o.id!==st.smashed&&z>-.8}
   if(kind==='coin'){
    m.position.y=c.H(o.d,o.x)+1.03+Math.sin(t*5+o.d)*.13;m.rotation.y=t*3+o.d*.05
    m.visible=z>.15
   }
   if(alt){
    m.visible=z>.15
    m.position.y=c.H(o.d,o.x)+1.02+Math.sin(t*4.5+o.d)*.085
    m.rotation.set(c.pitch(o.d)*.72-.12,-Math.atan(c.V(o.d))+Math.sin(t*3+o.d)*.36,0)
   }
   if(person){
    m.visible=z>-.55
    if(m.visible)walk(m,o,c,st.time)
   }
   const danger=alt||person
   const drink=kind==='drink'&&!st.drank
   if(kind==='drink')offerDrink(m,o,c,st.time,st.drank)
   const near=danger?1.6:2.4
   if(st.time>.56&&(kind==='block'||danger||drink)&&z>near&&z<(person?48:alt?37:64)&&i<3){
    v.copy(m.position);v.y+=alt?.91:person?3.01:drink?3.02:2.18
    if(drink)v.x-=o.side*1.36
    v.project(cam)
    if(Math.abs(v.x)>.98||v.z>1||v.y<-.97)continue
    const el=signs[i],k=clamp(1.17-z*.009,.72,1.13)*(innerWidth<660?.84:1)
    const margin=person?121*k:drink?106*k:72
    const x=clamp((v.x+1)*innerWidth/2,margin,innerWidth-margin)
    let y=Math.max(70,(1-v.y)*innerHeight/2)
    if(!st.wipe&&Math.abs(x-rx)<.087*innerHeight+78*k)y=Math.max(65,Math.min(y,ry-22))
    const half=(person?119:drink?104:danger?64:85)*k
    if(x+half>keysBox.left)y=Math.max(y,keysBox.bottom+68*k+7)
    if(x-half<clockBox.right)y=Math.max(y,clockBox.bottom+68*k+7)
    if(i>0&&y<innerHeight*.27)continue
    if(st.quantum>=0&&st.quantum<grab.end&&Math.abs(x-innerWidth*.5)<163&&y<innerHeight*(innerWidth<590?.15:.04)+136)continue
    // A sign for a distant block must never cover a closer crossing or pickup.
    if(prev.some(a=>Math.abs(x-a.x)<155*k&&(Math.abs(y-a.y)<68*k||a.protect&&y>a.y&&y<a.y+185)))continue
    prev.push({x,y,protect:danger||drink})
    const id=danger?o.label:drink?'drink':String(o.id)
    if(el.dataset.id!==id){
     el.className=danger?'tag danger':drink?'tag energy':'tag'
     el.firstChild.textContent=danger?characterName(o.label):drink?characterName('Mystery miner'):o.pool
     el.children[1].textContent=danger?'−'+o.cost:drink?'⚡ ENERGY DRINK · 5s':'#'+o.id
     el.dataset.id=id
    }
    el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%) scale('+k+')';if(el.hidden)el.hidden=false
    el.style.opacity=clamp((z-near)/2,0,1);i++
   }
  }
  for(;i<3;i++)if(!signs[i].hidden)signs[i].hidden=true
 }
 function free(){
  for(let list of Object.values(cache))for(let obj of list)scene.add(obj)
  for(let obj of Object.values(pool))scene.add(obj)
  labels.replaceChildren()
 }
 return {update,free}
}
