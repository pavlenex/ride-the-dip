import {clamp,storageScope} from './course.js'
import {critics} from './hazards.js'
import {cast,faceTexture} from './cast.js'

// Keep only the small square that the player approved. No full-size photos,
// file paths or portraits are sent with saved scores or shared rides.
const roles=[...critics,'Mystery miner']
const portraits=new Map()
const key=role=>'ride:portrait:'+storageScope+role
const originals=new Map()
async function loadPhoto(src){
 const img=new Image()
 img.src=src
 await img.decode()
 return img
}
// Decode once during menu startup. Each track reuses the same portrait
// canvases, even if the player restarts or switches to a new course.
export const facesReady=Promise.all(roles.map(async role=>{
 try{
  const img=await loadPhoto(cast[role].src)
  originals.set(role,faceTexture(role,img))
 }catch(error){console.warn('Could not load '+role,error)}
 try{
  const value=localStorage.getItem(key(role))
  if(!value?.startsWith('data:image/png;base64,')||value.length>400000)return
  portraits.set(role,await loadPhoto(value))
 }catch{}
}))
export const portrait=role=>portraits.get(role)||originals.get(role)
export const customPortrait=role=>portraits.has(role)
export const characterName=role=>originals.has(role)&&!portraits.has(role)?cast[role].name:role
function storePortrait(role,canvas){
 if(canvas)portraits.set(role,canvas)
 else portraits.delete(role)
 try{
  if(canvas)localStorage.setItem(key(role),canvas.toDataURL('image/png'))
  else localStorage.removeItem(key(role))
  return true
 }catch{return false}
}

export function facePicker(show,defaultFace){
 const inside=document.getElementById('inside')
 const byId=id=>document.getElementById(id)
 function list(message=''){
  show(`<h2 class="faceTitle">Character faces</h2>
   <p>Swap any face with your own photo or meme. Your changes stay in this browser.</p>
   <div id="faceList"></div>
   <p id="faceNote" role="status"></p>
   <button id="facesDone" class="action">DONE</button>`)
  byId('faceNote').textContent=message
  byId('facesDone').onclick=()=>byId('dismiss').click()
  for(const role of roles){
   const row=document.createElement('div'),pic=portrait(role)
   row.className='faceRow'
   row.innerHTML='<canvas width="96" height="96" aria-hidden="true"></canvas><b></b><button class="pick dark"></button><button class="resetFace" hidden>Reset</button><input type="file" hidden accept="image/jpeg,image/png,image/webp">'
   byId('faceList').append(row)
   const name=characterName(role)
   row.querySelector('b').textContent=name
   if(name!==role){
    const subtitle=document.createElement('span')
    subtitle.textContent=role==='Mystery miner'?'Energy drink':role
    row.querySelector('b').append(subtitle)
   }
   const g=row.querySelector('canvas').getContext('2d')
   if(pic)g.drawImage(pic,0,0,96,96)
   else defaultFace(role,g)
   const pick=row.querySelector('.pick'),reset=row.querySelector('.resetFace'),file=row.querySelector('input')
   pick.textContent=pic?'Change':'Add photo'
   pick.setAttribute('aria-label',pick.textContent+' for '+name)
   reset.hidden=!customPortrait(role)
   reset.setAttribute('aria-label','Reset '+role)
   reset.onclick=()=>list(storePortrait(role,null)?'Original face restored.':'Original face restored for this session.')
   pick.onclick=()=>{file.value='';file.click()}
   file.onchange=async()=>{
    const image=file.files[0]
    if(!image)return
    const status=byId('faceNote')
    if(!['image/jpeg','image/png','image/webp'].includes(image.type)||image.size>20*1024*1024){
     status.textContent='Choose a JPG, PNG or WebP image up to 20 MB.'
     return
    }
    const img=new Image(),url=URL.createObjectURL(image)
    try{
     img.src=url
     await img.decode()
     if(row.isConnected&&byId('modal').open)crop(role,img)
    }catch{status.textContent='Couldn’t open that image. Try a different one.'}
    finally{URL.revokeObjectURL(url)}
   }
  }
 }
 function crop(role,img){
  show(`<h2 class="faceTitle">Frame the face</h2>
   <p>Drag or use the arrow keys to center the face for <b></b>.</p>
   <canvas id="crop" width="256" height="256" tabindex="0" aria-label="Adjust face position with the arrow keys"></canvas>
   <label class="zoomLabel">Zoom<input id="faceZoom" type="range" min="1" max="5" step=".01" value="1"></label>
   <button id="useFace" class="action">USE FACE</button><button class="link" id="cancelCrop">Cancel</button>`)
  inside.querySelector('p b').textContent=characterName(role)
  const canvas=byId('crop'),g=canvas.getContext('2d'),zoom=byId('faceZoom')
  let x=img.width/2,y=img.height/2,scale,drag
  function draw(){
   scale=256/Math.min(img.width,img.height)*Number(zoom.value)
   const half=128/scale
   x=clamp(x,half,img.width-half);y=clamp(y,half,img.height-half)
   g.clearRect(0,0,256,256)
   g.imageSmoothingQuality='high'
   g.drawImage(img,x-half,y-half,half*2,half*2,0,0,256,256)
  }
  draw();zoom.oninput=draw
  canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId)
   drag={x:e.clientX,y:e.clientY,id:e.pointerId}
  }
  canvas.onpointermove=e=>{
   if(!drag||e.pointerId!==drag.id)return
   const px=256/canvas.getBoundingClientRect().width/scale
   x-=(e.clientX-drag.x)*px;y-=(e.clientY-drag.y)*px
   drag.x=e.clientX;drag.y=e.clientY;draw()
  }
  canvas.onlostpointercapture=()=>{drag=null}
  canvas.onkeydown=e=>{
   const delta={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
   if(!delta)return
   e.preventDefault();x+=delta[0]*5/scale;y+=delta[1]*5/scale;draw()
  }
  byId('cancelCrop').onclick=()=>list()
  byId('useFace').onclick=()=>{
   const saved=document.createElement('canvas')
   saved.width=saved.height=256
   saved.getContext('2d').drawImage(canvas,0,0)
   list(storePortrait(role,saved)?'Face saved for your next ride.':'Face set for this session. Browser storage is unavailable.')
  }
 }
 return ()=>list()
}
