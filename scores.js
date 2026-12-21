import {validHandle,scoreRows,shareURL} from './score-data.js'
import {date,when,get,save} from './course.js'
const $=id=>document.getElementById(id)
const rank=(a,b)=>b.points-a.points||a.time-b.time||b.end-a.end
const fmt=n=>n.toLocaleString('en-US')

const glyph='<svg><use href="#xmark"/></svg>'
export function scoreboard({show,formatTime}){
 let local=scoreRows(get('ridesV1',[])),online=false,auth=false,shared=false,entry,stat,track,stored=true,profile=null,posting=false
 const http=document.documentElement.dataset.sharedBoard==='yes'&&/^https?:$/.test(location.protocol)
 async function api(route,body){
  const resp=await fetch('/ride-api/'+route,{redirect:'error',mode:'same-origin',signal:AbortSignal.timeout(8500),...body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'}})
  if(!resp.ok)throw Error('Scoreboard unavailable')
  return resp.json()
 }
 async function session(){
  if(!http)return
  try{
   const status=await api('session')
   online=status.board==='dip';auth=online&&status.auth===true;profile=validHandle(status.handle)?status.handle:null
  }catch{}
 }
 session()
 function saveHere(){
  local=scoreRows(get('ridesV1',local)).filter(row=>row.id!==entry.id)
  local.push({...entry});local.sort(rank);local=local.slice(0,200)
  save('ridesV1',local)
  stored=scoreRows(get('ridesV1',[])).some(row=>row.id===entry.id)
 }
 function finish(s,c){
  track=c;stat=s;shared=false
  entry={id:crypto.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2),end:c.end,points:s.score,time:+s.time.toFixed(3),total:s.next,passed:s.passed,handle:''}
  saveHere()
  results()
 }
 function share(){
  const a=new URL('https://x.com/intent/tweet')
  const signed=(track.change>=0?'+':'')+track.change.toFixed(2)
  a.searchParams.set('text','I scored '+fmt(entry.points)+' points in Ride the Dip! 🚵\n'+formatTime(entry.time)+' · '+entry.passed+'/'+entry.total+' blocks cleared · '+fmt(track.drop)+' m descent\nBTC '+signed+'% in 24h. Can you beat my run? #RideTheDip')
  const url=shareURL(location.href)
  if(url)a.searchParams.set('url',url)
  return a.href
 }
 function results(){
  const s=stat,c=track,old=get('time'+c.key,0),best=!Number.isFinite(old)||old<=0||s.time<=old
  if(best)save('time'+c.key,s.time)
  show(`<h2>Finish!</h2>
   <div class="finalStats"><div><b>${fmt(s.score)}</b> PTS</div><div>${formatTime(s.time)}<small>${best?'COURSE BEST':'BEST '+formatTime(old)}</small></div></div>
   <div class="row"><b>Blocks cleared</b><strong>${s.passed} / ${s.next}</strong></div>
   <div class="row"><b>Top speed</b><strong>${Math.round(s.top*3.6)} km/h</strong></div>
   <div class="row"><b>BTC / Flips / Wipeouts</b><strong>${s.coins} / ${s.flips} / ${s.hits}</strong></div>
   ${s.escape?`<div class="row"><b>Quantum Hand</b><strong>${s.escape===1?'Escaped  +500':'Caught'}</strong></div>`:''}
   ${s.altHits+s.pedHits?`<div class="row"><b>Penalties</b><span>${s.altHits} altcoin${s.altHits===1?'':'s'} · ${s.pedHits} pedestrian${s.pedHits===1?'':'s'}</span><strong>${s.lost?'−'+fmt(s.lost):0} pts</strong></div>`:''}
   <div id="register"></div>
   <div class="shareRow"><a target="_blank" rel="noopener noreferrer" id="share">${glyph} Share on X</a><button id="showStandings"><svg><use href="#trophy"/></svg>Scoreboard</button></div>
   <button class="action" id="again">RIDE AGAIN</button><button class="link" id="back">Price chart</button>`)
  $('share').href=share()
  $('showStandings').onclick=()=>open(true)
  register()
 }
 function register(){
  const box=$('register')
  if(!box)return
  const msg=stored?'Saved on this device.':'Saved for this session.'
  if(shared){box.innerHTML='<p id="notice"></p>';$('notice').textContent='Score registered on the shared board as @'+entry.handle+'.';return}
  if(auth){
   box.innerHTML='<p id="notice"></p><button class="dark" id="post"></button>'
   $('notice').textContent=msg+' Register to show your X handle, time and points on the shared board.'
   $('post').textContent=profile?'Register as @'+profile:'Connect X profile'
   $('post').onclick=()=>profile?submit(profile,true):connect()
   if(profile){
    const btn=document.createElement('button');btn.textContent='Disconnect X';btn.className='link'
    btn.onclick=async()=>{try{await api('logout',{});profile=null;if(btn.isConnected)register()}catch{if(btn.isConnected)$('notice').textContent='Could not disconnect. Please try again.'}}
    box.append(btn)
   }
  }else{
   box.innerHTML=`<form id="claim"><label><span>@</span><input type="text" id="handle" aria-label="X handle" placeholder="X handle" maxlength="16" autocomplete="off" autocapitalize="none" spellcheck="false"></label><button class="dark" id="post">${online?'Register score':'Save handle'}</button></form><p id="notice" aria-live="polite"></p>`
   const handle=entry.handle||get('handleV1','')
   $('handle').value=validHandle(handle)?handle:''
   $('notice').textContent=online?'Register to list your handle and score publicly. Handles are unverified.':msg+' Add an optional, unverified X handle.'
   $('claim').onsubmit=e=>{
    e.preventDefault()
    const h=$('handle').value.trim().replace(/^@/,'')
    if(!validHandle(h)){$('notice').textContent='Use 1–15 letters, numbers or underscores.';return}
    submit(h,online)
   }
  }
 }
 async function submit(h,publish){
  if(posting)return
  posting=true
  const btn=$('post'),n=$('notice')
  btn.disabled=true
  entry.handle=h;saveHere()
  if(!auth)save('handleV1',h)
  try{
   if(publish){
    const sending=entry,result=await api('scores',sending)
    if(!validHandle(result?.handle))throw Error('Invalid score response')
    if(entry!==sending)return
    entry.handle=result.handle;shared=true;saveHere();if(btn.isConnected)register()
   }else n.textContent='@'+h+' saved '+(stored?'on this device.':'for this session.')
  }catch{n.textContent='Couldn’t register online. Your local score is still available.'}
  finally{posting=false;btn.disabled=false}
 }
 function connect(){
  const w=window.open('/ride-api/login','dipAuth','popup,width=560,height=740')
  if(!w){$('notice').textContent='Allow the sign-in window to connect X.';return}
  // Keep the original ride isolated while the popup visits X.
  try{w.opener=null}catch{}
  const btn=$('post');btn.disabled=true
  const until=Date.now()+180000
  const id=setInterval(async()=>{
   if(!w.closed&&Date.now()<until)return
   clearInterval(id);await session()
   if(btn.isConnected){register();if(!profile)$('notice').textContent='Sign-in was not completed. Your score is saved locally.'}
  },600)
 }
 function open(fromFinish=false){
  show(`<h2 class="boardTitle">Scoreboard</h2>
  <div id="tabs">${online?'<button id="publicTab">Shared</button><button id="privateTab">On this device</button>':'<small>ON THIS DEVICE</small>'}</div>
  <div class="scoreLine legend"><span>#</span><span>RIDER</span><span>TIME</span><span>POINTS</span></div>
  <div id="rankList"></div><p id="boardNote"></p>
  <button class="link" id="return">${fromFinish?'Back to results':'Back to chart'}</button>`)
  $('return').onclick=()=>{if(fromFinish)results();else $('dismiss').click()}
  if(online){$('publicTab').onclick=()=>render(true);$('privateTab').onclick=()=>render(false)}
  render(online&&(!fromFinish||shared))
 }
 let state=0
 async function render(global){
  const list=$('rankList'),note=$('boardNote'),v=++state
  if(online){
   $('publicTab').classList.toggle('selected',global)
   $('privateTab').classList.toggle('selected',!global)
  }
  list.textContent='Loading…';note.textContent=''
  let rows
  try{rows=global?scoreRows((await api('scores')).scores):local.slice().sort(rank)}
  catch{list.textContent='The shared scoreboard is offline.';return}
  if(v!==state||!list.isConnected)return
  list.replaceChildren()
  if(!rows.length)list.innerHTML='<div class="emptyBoard"><svg><use href="#trophy"/></svg><b>No rides yet</b>Finish a ride to set the first score.</div>'
  rows.slice(0,50).forEach((s,i)=>{
   const el=document.createElement('div');el.className='scoreLine'+(s.id===entry?.id?' latest':'')
   el.innerHTML='<b></b><div></div><span></span><strong></strong>'
   const [rank,name,time,pts]=el.children
   rank.textContent=i+1
   if(s.handle&&validHandle(s.handle)){
    const link=document.createElement('a');link.href='https://x.com/'+s.handle;link.textContent='@'+s.handle;link.target='_blank';link.rel='noopener noreferrer';name.append(link)
   }else name.textContent='Rider'
   const sub=document.createElement('small');sub.textContent=date(s.end).slice(0,6)+' · '+when(s.end)+' UTC';name.append(sub)
   time.textContent=formatTime(s.time);pts.textContent=fmt(s.points);list.append(el)
  })
  note.textContent='Top 50 runs across all courses. Fastest time breaks ties. '+(global&&auth?'Riders sign in with X.':'Handles are self-reported.')
 }
 return {finish,open}
}
