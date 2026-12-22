import {clamp,lerp,cash,when,date,initial,course,update,save,get} from './course.js'
import {makeProfile} from './profile.js'
import {protectFinish,showDialog as show} from './dialogs.js'
import {scoreboard} from './scores.js'
import {formatTime} from './score-data.js'
let WebGLRenderer,makeMap,ride,graphics,starting=false
// Give the chart a first paint before loading Three.js and decoding portraits.
function loadGraphics(){
 if(!graphics)graphics=Promise.all([import('./renderer.js'),import('./preview.js'),import('./ride.js')])
  .then(async ([engine,preview,racing])=>{
   WebGLRenderer=engine.WebGLRenderer;makeMap=preview.makeMap;ride=racing.ride
   await racing.facesReady
  })
 return graphics
}
const $=s=>document.getElementById(s),body=document.body
let renderer,contextLost=false,resizePending=false
const view=$('view')
// The chart, menu and saved scores work without a WebGL device.
function initGraphics(){
 if(renderer)return !contextLost
 try{
  renderer=new WebGLRenderer({canvas:view,antialias:true,alpha:true,powerPreference:'high-performance'})
 }catch{
  $('unsupported').hidden=false
  return false
 }
 $('unsupported').hidden=true
 view.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  contextLost=true
  game?.pause()
  toast('Graphics interrupted. Waiting for your device…')
 })
 view.addEventListener('webglcontextrestored',()=>{
  contextLost=false;last=0;resizePending=true
  toast('Graphics restored')
 })
 return true
}
const profile=makeProfile($('profile'),$('scrub'),$('chartRider'))
let data=initial(),c=course(data),map,game,mode='menu',focus=null,rate=1,needs=true,ready=false,staged
let verified=false,clock=0,last=0,started=0,average=16,frames=0,loading
function size(){
 needs=true
 if(!renderer||contextLost)return
 if(mode==='menu'){renderer.setDrawingBufferSize(1,1,1);return}
 const budget=innerWidth<760?1350000:2500000
 const px=Math.min(devicePixelRatio,1.6,Math.sqrt(budget/Math.max(1,innerWidth*innerHeight)))*rate
 renderer.setDrawingBufferSize(Math.max(1,innerWidth),Math.max(1,innerHeight),px)
}
function topography(){
 const el=$('contour'),ratio=Math.min(1.5,Math.sqrt(3200000/Math.max(1,innerWidth*innerHeight)))
 const w=el.width=Math.round(innerWidth*ratio),h=el.height=Math.round(innerHeight*ratio),ctx=el.getContext('2d')
 ctx.lineWidth=1.1
 for(const [x,y,phase,s] of [[-.03,.13,2,1],[1.04,.74,5,1.3],[-.06,.94,4,.74],[.97,-.11,3,.69]]){
  ctx.save();ctx.translate(w*x,h*y)
  const rad=Math.min(w*.33,h*.53)*s
  for(let i=0;i<29;i++){
   ctx.beginPath()
   for(let j=0;j<=300;j++){
    const a=j*Math.PI/150,t=i/29
    const r=(.13+t*.89)*rad*(1+.1*Math.sin(4*a+phase+t*4)+.048*Math.cos(a*7+t*6)+.022*Math.sin(a*11+phase))
    ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)
   }
   ctx.strokeStyle='rgba(105,109,72,'+(.13*(1-i/29)**.7)+')';ctx.stroke()
  }ctx.restore()
 }
}
function install(d){
 if(data!==d){data=d;c=course(d)}
 map?.free();map=null
 const [dollars,cents]=cash(c.values.at(-1),2).split('.')
 $('price').innerHTML=dollars+'<em>.'+cents+'</em>'
 const gain=c.values[288]-c.values[0],sign=gain<0?'−':'+'
 $('delta').textContent=(c.change<0?'↘ −':c.change>0?'↗ +':'')+Math.abs(c.change).toFixed(2)+'%'
 $('delta').style.color=c.change<0?'#d44126':c.change>0?'#13834f':'#656962'
 $('delta').title='24h change in USD · '+sign+cash(Math.abs(gain),2)
 const forecast=$('forecast')
 forecast.className=c.weather
 forecast.querySelector('use').setAttribute('href','#'+c.weather)
 forecast.querySelector('span').textContent={rain:'Rain',sunny:'Sunny',overcast:'Overcast'}[c.weather]
 forecast.title='Down more than 2% brings rain. Gains bring sunshine. Otherwise the sky is overcast.'
 $('km').innerHTML=(c.trailLength/1000).toFixed(2)+' <em>KM</em>'
 $('drop').innerHTML=c.drop+' <em>M</em>';$('num').textContent=c.obstacles.length
 state();needs=true;focus=null;$('bubble').hidden=true
}
function state(){
 const live=verified&&Date.now()/1000-data.end<900&&Date.now()/1000>=data.end-120
 $('refresh').classList.toggle('live',live)
 const status=(live?'Live':'Saved')+' · #'+data.blocks[0][0]+' · '+when(data.end)+' UTC'
 $('refresh').title='Refresh 24-hour course · '+date(data.end)+' '+when(data.end)+' UTC'
 if($('status').textContent!==status)needs=true
 $('status').textContent=status
 c.live=live
}
let toastTimer
function toast(msg){clearTimeout(toastTimer);$('toast').textContent=msg;toastTimer=setTimeout(()=>$('toast').textContent='',3400)}
function reload(manual){
 if(!loading)loading=loadCourse(manual)
 else if(manual)toast('Updating prices and mining blocks…')
 return loading
}
async function loadCourse(manual){
 $('refresh').classList.add('busy')
 try{const d=await update(data,scores.origin)
  if(mode==='menu'&&!$('modal').open){staged=null;verified=true;install(d);if(manual)toast('Course updated with the latest 24 hours')}
  else staged=d
 }catch{if(manual)toast('Couldn’t reach both feeds. The saved course is ready to ride.')}
 finally{loading=null;$('refresh').classList.remove('busy');state()}
}
function inspect(t){
 focus=t===null?null:clamp(t,0,1);needs=true
 $('bubble').hidden=focus===null
 if(focus===null)return
 const time=c.end-(1-focus)*86400,b=c.obstacles.reduce((near,b)=>Math.abs(b.time-time)<Math.abs(near.time-time)?b:near)
 const el=$('bubble')
 el.replaceChildren(when(c.end-(1-focus)*86400)+' UTC',document.createElement('b'),document.createElement('br'),'#'+b.id+' · '+b.pool)
 el.querySelector('b').textContent=cash(c.price(focus),2)
 $('scrub').setAttribute('aria-valuenow',Math.round(focus*100))
 $('scrub').setAttribute('aria-valuetext',el.textContent)
}
$('scrub').onpointermove=$('scrub').onpointerdown=e=>inspect(profile.progress(e.clientX))
$('scrub').onpointerleave=$('scrub').onblur=()=>inspect(null)
$('scrub').onkeydown=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&['ArrowRight','ArrowLeft'].includes(e.code)){e.preventDefault();inspect((focus??0)+(e.code==='ArrowRight'?1:-1)/288)}}
$('refresh').onclick=()=>reload(true)
const modal=$('modal'),inside=$('inside'),options=$('options')
$('settings').onclick=()=>options.showModal()
$('hideOptions').onclick=()=>options.close()
const outside=(box,e)=>{
 if(e.target!==box)return false
 const rect=box.getBoundingClientRect()
 return e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom
}
options.onclick=e=>{if(outside(options,e))options.close()}
const touchHelp='<p class="touchHelp"><b>Tap the left or right half of the screen to move one lane.</b> Drag sideways anywhere to steer. Swipe up to jump and again in the air to flip. You can also use Jump while steering.</p>'
$('how').onclick=()=>show(`<h2>How to ride</h2><p>Race the last 24 hours of BTC/USD. Gravity gets you rolling. Dodge the purple mining blocks or hop over them. Earn points for clean passes and coins. Land a backflip over a block for +400. Faster times break ties on the scoreboard.</p>
${touchHelp}
<div class="keyboardHelp">
<div class="row"><b>Steer</b><span><kbd>A</kbd> <kbd>D</kbd> or <kbd>←</kbd> <kbd>→</kbd></span></div>
<div class="row"><b>Jump</b><kbd>Space</kbd></div>
<div class="row"><b>Boost</b><span><kbd>W</kbd> or <kbd>↑</kbd></span></div>
<div class="row"><b>Brake</b><span><kbd>S</kbd> or <kbd>↓</kbd></span></div>
<div class="row"><b>Backflip in midair</b><span><kbd>X</kbd> or tap Jump again</span></div>
<div class="row"><b>Pause / Restart</b><span><kbd>Esc</kbd> / <kbd>R</kbd></span></div>
</div>
<p><b>Gold BTC adds 100 points.</b> Dodge or jump over red altcoins (−100) and crossing skeptics (−250). They cost points without knocking you off the bike. Your score stops at zero.</p>
<p>Ride the Lightning bolts for turbo. Once per ride, steer close to the spectator’s glowing can to refill boost and get five seconds of extra speed.</p>
<p><b>Quantum Hand</b> strikes at the biggest dip. Wait for it to lock on, then change lanes or jump clear for 500 points. Getting caught slows you down.</p>
<p>Ride a wooden ramp for extra airtime. Flip early to land on your wheels.</p>
<button class="action" id="begin">START RIDE</button>`)
function plot(el,progress){
 const ctx=el.getContext('2d'),w=el.width,h=el.height,lobby=progress===undefined
 const py=v=>(1-(v-c.low)/c.range)*(h-20)+10
 ctx.clearRect(0,0,w,h)
 const col=lobby?'#ff540c':'#ff9558'
 ctx.beginPath();c.values.forEach((v,i)=>ctx.lineTo(w*i/288,py(v)))
 ctx.strokeStyle=col;ctx.lineWidth=lobby?3:4;ctx.lineJoin='round';ctx.stroke()
 ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fillStyle='#ff640d30';ctx.fill()
 if(!lobby){let x=w*progress,y=py(c.price(progress));ctx.fillStyle='white';ctx.fillRect(x-1.5,0,3,h);ctx.beginPath();ctx.arc(x,y,7,0,7);ctx.fill()}
}
$('details').onclick=()=>{
 show(`<h2>Course data</h2><small>${date(c.end)} · ${when(c.end)} UTC · 24 HOURS</small><canvas id="plot" width="840" height="145"></canvas><div class="priceRange"><b>Low ${cash(c.low)}</b><b>High ${cash(c.high)}</b></div><p>Each five-minute BTC/USD price sets the trail elevation. Dips are descents and rallies are climbs. Total descent adds up all the drops. The course starts 24 hours ago and ends at the latest reading. Blocks appear in height order with room to dodge each one.</p><div class="row"><b>${c.obstacles.length} blocks</b><a href="https://mempool.space" target="_blank" rel="noopener">mempool.space ↗</a></div><div id="ledger"></div>`)
 const climate=document.createElement('p')
 climate.textContent='The 24-hour price change sets the weather. A drop of more than 2% brings rain. A gain brings sun. In between, the sky stays overcast.'
 inside.querySelector('.row').before(climate)
 plot($('plot'))
 for(const b of [...c.obstacles].reverse()){
  const a=document.createElement('a');a.target='_blank';a.rel='noopener';a.href='https://mempool.space/block/'+b.hash
  a.innerHTML='<b></b><strong></strong><span></span><svg><use href="#arrow"/></svg>'
  a.children[0].textContent='#'+b.id
  a.children[1].textContent=b.pool
  a.children[2].textContent=when(b.time)
  $('ledger').append(a)
 }
}
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('Fullscreen isn’t available in this browser.')}}
let sound=get('sound',true)!==false
function soundIcon(){$('sound').querySelector('use').setAttribute('href',sound?'#volume':'#mute');$('sound').querySelector('span').textContent=sound?'Sound on':'Sound off';$('sound').setAttribute('aria-pressed',String(sound))}
$('sound').onclick=()=>{sound=!sound;save('sound',sound);soundIcon();game?.audio(sound)}
soundIcon()
function frame(ms){
 if(document.hidden||contextLost&&mode!=='menu'){last=0;requestAnimationFrame(frame);return}
 if(resizePending){
  resizePending=false;size()
  if(mode!=='ride')profile.resize()
  if(mode==='menu')topography()
  if(mode==='zoom'){map.free();map=makeMap(c,profile.layout())}
  if(game?.paused)game.resize()
 }
 const dt=last?clamp((ms-last)/1000,0,.066):0
 last=ms;clock+=dt
 if(mode==='menu'){
  profile.animate(c,modal.open||options.open?0:dt)
 }
 if(mode==='menu'&&needs){
  const pos=profile.draw(c,focus)
  if(pos){
   const [x,y]=pos
   $('bubble').style.left=clamp(x,110,innerWidth-110)+'px'
   $('bubble').style.top=Math.max(90,y)+'px'
  }
  needs=false
 }else if(mode==='zoom'){
  game.prepare()
  const time=(clock-started)*1.25
  map.render(renderer,innerWidth/innerHeight,time)
  if(time<2.1)profile.draw(c,null,time)
  else $('profile').hidden=true
  if(time>=3.61)fly()
 }else if(mode==='ride'){
  // Changing the canvas resolution clears its color buffer. Resize before
  // drawing, so adaptive quality never presents an empty frame.
  if(!game.paused&&dt>.001){
   average=average*.94+dt*60
   if(++frames%60===0){
    let before=rate;rate=clamp(rate+(average>24?-.12:average<17?.06:0),.56,1)
    if(before!==rate)size()
   }
  }
  game.frame(dt)
 }
 requestAnimationFrame(frame)
}
addEventListener('resize',()=>{resizePending=true})
function refreshIfStale(){
 if(mode==='menu'&&!document.hidden){
  state()
  if(Date.now()/1000-data.end>=300)reload(false)
 }
}
document.addEventListener('visibilitychange',()=>{last=0;if(ready)refreshIfStale()})
addEventListener('online',()=>{if(ready)refreshIfStale()})
size();topography()
document.fonts.ready.then(async()=>{
 install(data);requestAnimationFrame(frame)
 requestAnimationFrame(()=>requestAnimationFrame(()=>loadGraphics().catch(()=>{})))
 const pending=document.hidden?null:reload(false)
 if(scores.origin&&Date.now()/1000-data.end>900)await pending
 ready=true;$('play').disabled=false
})
setInterval(refreshIfStale,300000)
// The Worker issues starts for 15 minutes. Restart on fresh data before
// that window closes, even when the rider never went back to the chart.
const needsCourse=()=>scores.origin&&(!verified||Date.now()/1000-c.end>=890)
function restart(){
 if(needsCourse()){home();begin()}
 else game.launch(true)
}
async function begin(){
 if(!ready||starting||mode!=='menu')return
 starting=true;$('play').disabled=true
 const label=$('play').querySelector('span')
 label.textContent='LOADING…'
 try{await Promise.all([loadGraphics(),needsCourse()?reload(false):null])}
 catch{toast('Could not load the ride. Refresh to try again.');return}
 finally{starting=false;$('play').disabled=false;label.textContent='START RIDE'}
 if(mode!=='menu')return
 if(staged){verified=true;install(staged);staged=null}
 if(!initGraphics()){modal.close();return}
 modal.close();document.activeElement.blur();inspect(null);mode='zoom';body.className='previewing';$('lobby').inert=true;started=clock;last=0;frames=0;average=16;size()
 map=makeMap(c,profile.layout());$('skip').hidden=false
 game=ride(renderer,c,{sound,plot,onPause:pauseMenu,onFinish:results,onRestart:restart,onStart:()=>scores.start(c)})
}
function fly(skip=false){
 if(contextLost)return
 mode='ride';rate=1;$('profile').hidden=true;$('skip').hidden=true
 map.free();map=null;size();game.launch(skip)
}
$('skip').onclick=()=>{if(mode==='zoom')fly(true)}
function home(){game?.free();game=null;mode='menu';if(!contextLost)renderer.clear();profile.resize();topography();$('profile').hidden=false;body.className='menu';$('lobby').inert=false;rate=1;size();if(staged){verified=true;install(staged);staged=null}needs=true;refreshIfStale()}
const scores=scoreboard({show,formatTime,notify:toast})
$('board').onclick=()=>scores.open()
let resultOpen=false
function pauseMenu(){
 resultOpen=false
 show(`<h2>Paused</h2>${touchHelp}<p class="keyboardHelp">Steer with A / D or the arrow keys. Space jumps, W boosts, S brakes. Tap X in the air to backflip.</p>
 <p>Collect gold BTC (+100). Avoid red altcoins (−100) and crossing skeptics (−250).</p>
 <p>Ride the yellow Lightning bolts or grab the miner’s drink for a boost. Dodge the Quantum Hand after it locks on (+500).</p>
 <button class="action" id="resume">RESUME</button><button class="link" id="again">Restart ride</button><button class="link" id="back">Price chart</button>`)
}
function results(st){
 resultOpen=true
 scores.finish(st,c)
 protectFinish(modal)
}
function closeDialog(target){
 if(contextLost&&mode==='ride'&&target!=='back'&&!resultOpen){
  const help=inside.querySelector('p')
  if(help)help.textContent='Graphics interrupted. Wait for recovery or return to the price chart to try again.'
  return
 }
 modal.close()
 if(mode!=='ride'){if(staged){verified=true;install(staged);staged=null}return}
 if(target==='back'||(resultOpen&&target!=='again'))home()
 else if(target==='again')restart()
 else game.resume()
}
modal.oncancel=e=>{e.preventDefault();closeDialog()}
modal.onclick=e=>{if(outside(modal,e))closeDialog()}

$('play').onclick=begin
$('dismiss').onclick=()=>closeDialog()
inside.onclick=e=>{if(e.target.id==='begin')begin();else if(['again','back','resume'].includes(e.target.id))closeDialog(e.target.id)}
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target.matches('input,textarea,select,[contenteditable]'))return
 if(e.repeat||e.defaultPrevented)return
 if(mode==='zoom'&&(e.code==='Enter'||e.code==='Space')){e.preventDefault();fly(true);return}
 if(mode==='ride'&&modal.open&&e.code==='KeyR'){e.preventDefault();closeDialog('again')}
 if(e.code==='KeyM')$('sound').click()
 if(e.code==='KeyF')$('full').click()
 if(mode==='menu'&&!modal.open&&!options.open&&['Enter','Space'].includes(e.code)&&!e.target.closest('button,a,[role=slider]')){e.preventDefault();begin()}
})
