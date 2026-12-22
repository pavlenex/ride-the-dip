import {validHandle,scoreRows,shareURL} from './score-data.js'
import {date,when,get,save} from './course.js'
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-US')
const glyph='<svg><use href="#xmark"/></svg>'
const receipt=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')

export function scoreboard({show,formatTime}){
 const web=/^https?:$/.test(location.protocol)
 const node=web&&document.documentElement.dataset.sharedBoard==='yes'
 const worker=web&&!node&&document.querySelector('meta[name=score-api]')?.content
 const connected=Boolean(worker||node)
 let entry,stat,track,upload,auth=false,profile=null,view=0
 async function api(route,body){
  const response=await fetch((worker||'')+'/ride-api/'+route,{
   redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
   mode:worker?'cors':'same-origin',credentials:worker?'omit':'same-origin',
   signal:AbortSignal.timeout(8500),
   ...body?{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}
  })
  if(!response.ok)throw Error(response.status===429?'Wait a minute and retry.':'Please retry.')
  return response.json()
 }
 async function session(){
  if(!node)return
  try{
   const status=await api('session')
   auth=status.board==='dip'&&status.auth===true
   profile=validHandle(status.handle)?status.handle:null
  }catch{}
 }
 if(node)session()
 function finish(s,c){
  track=c;stat=s
  entry={id:receipt(),end:c.end,points:s.score,time:+s.time.toFixed(3),total:s.next,passed:s.passed,handle:''}
  upload={publicId:null,pending:null,error:'',requested:''}
  if(worker)submit('')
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
  box.innerHTML='<p id="notice" role="status"></p>'
  const notice=$('notice')
  const action=(label,fn)=>{
   const btn=document.createElement('button')
   btn.className='dark';btn.textContent=label;btn.onclick=fn;box.append(btn)
   return btn
  }
  if(!connected){notice.textContent='Leaderboard unavailable. This run hasn’t been submitted.';return}
  if(upload.pending){notice.textContent='Saving to the global leaderboard…';return}
  if(upload.error){
   notice.textContent=(upload.publicId?'Score saved, handle update failed. ':'Score not saved. ')+upload.error
   action('Retry',()=>submit(upload.requested))
   return
  }
  if(upload.publicId&&entry.handle){
   notice.textContent='Saved to the global leaderboard as @'+entry.handle+'.'
   return
  }
  if(auth){
   notice.textContent='Register to share your X handle, time and points publicly.'
   action(profile?'Register as @'+profile:'Connect X profile',()=>profile?submit(profile):connect()).id='post'
   if(profile)action('Disconnect X',async()=>{
    try{await api('logout',{});profile=null;if(box.isConnected)register()}
    catch{notice.textContent='Could not disconnect. Please try again.'}
   }).className='link'
   return
  }
  box.insertAdjacentHTML('afterbegin',`<form id="claim"><label><span>@</span><input type="text" id="handle" aria-label="X handle" placeholder="X handle" maxlength="16" autocomplete="off" autocapitalize="none" spellcheck="false"></label><button class="dark" id="post">${worker?'Add handle':'Register score'}</button></form>`)
  notice.textContent=worker?'Saved as Rider '+upload.publicId.slice(-5).toUpperCase()+'. Add an optional public X handle.':'Register to list your unverified X handle and score publicly.'
  $('claim').onsubmit=e=>{
   e.preventDefault()
   const h=$('handle').value.trim().replace(/^@/,'')
   if(!validHandle(h)){notice.textContent='Use 1–15 letters, numbers or underscores.';return}
   submit(h)
  }
 }
 function submit(handle){
  const state=upload,run=entry
  if(state.pending)return
  state.requested=handle;state.error=''
  state.pending=api('scores',{...run,handle}).then(result=>{
   if(!result||(result.handle!==''&&!validHandle(result.handle))||
      (worker&&(!/^[a-f0-9]{32}$/.test(result.id)||result.id===run.id))||
      (handle&&result.handle!==handle))throw Error('Please retry.')
   state.publicId=worker?result.id:run.id
   run.handle=result.handle
  }).catch(error=>{
   state.error=error.message==='Wait a minute and retry.'?error.message:'Check your connection and retry.'
  }).finally(()=>{
   state.pending=null
   if(state===upload)register()
  })
  register()
 }
 addEventListener('online',()=>{
  if(worker&&upload?.error&&!upload.pending)submit(upload.requested)
 })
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
   if(btn.isConnected){register();if(!profile)$('notice').textContent='Sign-in was not completed.'}
  },600)
 }
 function open(fromFinish=false){
  show(`<h2 class="boardTitle">Global leaderboard</h2>
  <div class="scoreLine legend"><span>#</span><span>RIDER</span><span>TIME</span><span>POINTS</span></div>
  <div id="rankList" aria-live="polite"></div><p id="boardNote"></p>
  <button class="link" id="return">${fromFinish?'Back to results':'Back to chart'}</button>`)
  $('return').onclick=()=>{if(fromFinish)results();else $('dismiss').click()}
  render()
 }
 async function render(){
  const list=$('rankList'),note=$('boardNote'),v=++view
  if(!connected){list.textContent='Global leaderboard unavailable.';return}
  list.textContent='Loading…';note.textContent=''
  let rows
  try{
   // A player can open the board before the finish request returns.
   await upload?.pending
   if(v!==view||!list.isConnected)return
   const data=await api('scores')
   if(!Array.isArray(data?.scores))throw Error('Invalid response')
   rows=scoreRows(data.scores)
  }catch{
   if(v!==view||!list.isConnected)return
   list.textContent='Couldn’t load the leaderboard. '
   const retry=document.createElement('button')
   retry.className='dark';retry.textContent='Retry';retry.onclick=render;list.append(retry)
   return
  }
  if(v!==view||!list.isConnected)return
  list.replaceChildren()
  if(!rows.length)list.innerHTML='<div class="emptyBoard"><svg><use href="#trophy"/></svg><b>No rides yet</b>Finish a ride to set the first score.</div>'
  rows.slice(0,50).forEach((s,i)=>{
   const el=document.createElement('div');el.className='scoreLine'+(s.id===upload?.publicId?' latest':'')
   el.innerHTML='<b></b><div></div><span></span><strong></strong>'
   const [rank,name,time,pts]=el.children
   rank.textContent=i+1
   if(s.handle&&validHandle(s.handle)){
    const link=document.createElement('a');link.href='https://x.com/'+s.handle;link.textContent='@'+s.handle;link.target='_blank';link.rel='noopener noreferrer';name.append(link)
   }else name.textContent='Rider '+s.id.slice(-5).toUpperCase()
   const sub=document.createElement('small');sub.textContent=date(s.end).slice(0,6)+' · '+when(s.end)+' UTC';name.append(sub)
   time.textContent=formatTime(s.time);pts.textContent=fmt(s.points);list.append(el)
  })
  note.textContent='Top 50 runs across all courses. Fastest time breaks ties. '+(auth?'Riders sign in with X.':worker?'Runs are saved anonymously. X handles are optional and unverified.':'Handles are self-reported.')
 }
 return {finish,open}
}
