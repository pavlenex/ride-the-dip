import {stats,rulesVersion,courseId,validId,validBreakdown} from './rules.js'
import {outbox,recordBest,recordPoints,clearLegacyTimes} from './local-runs.js'
import {validHandle,scoreRows,shareURL} from './score-data.js'
import {date,when,get,save} from './course.js'
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-US')
const glyph='<svg><use href="#xmark"/></svg>'
const receipt=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')

export function scoreboard({show,formatTime,notify=()=>{}}){
 const web=/^https?:$/.test(location.protocol)
 const node=web&&document.documentElement.dataset.sharedBoard==='yes'
 const worker=web&&!node&&document.querySelector('meta[name=score-api]')?.content
 const connected=Boolean(worker||node)
 const queue=worker?outbox(worker):null
 const busy=new Set()
 let rider
 function riderKey(){
  const key='rider:'+worker
  rider??=get(key,null)
  if(!validId(rider)){rider=receipt();save(key,rider)}
  return rider
 }
 let starting,flushing=false,period='all'
 clearLegacyTimes()
 let entry,stat,track,upload,auth=false,profile=null,view=0
 async function api(route,body){
  const payload=body&&JSON.stringify(body)
  const response=await fetch((worker||'')+'/ride-api/'+route,{
   redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
   mode:worker?'cors':'same-origin',credentials:worker?'omit':'same-origin',
   signal:AbortSignal.timeout(8500),
   ...body?{method:'POST',keepalive:payload.length<60000,headers:{'Content-Type':'application/json'},body:payload}:{}
  })
  if(!response.ok){
   const messages={400:'The score did not match the game rules.',401:'Sign in and try again.',
    403:'This site cannot submit scores.',409:'This ride is already registered or hidden.',
    410:'This course expired. Refresh the chart for a ranked ride.',413:'This ride was too large to verify.',
    422:'This run could not be verified. Refresh the game before riding again.',429:'Please wait a minute before retrying.'}
   throw Object.assign(Error(messages[response.status]||'The score service is unavailable.'),{
    status:response.status,retry:response.status>=500||[408,429].includes(response.status)})
  }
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
 function start(c){
  if(!worker)return
  const body={end:c.end,courseId:courseId(c.end),version:rulesVersion}
  const requested=performance.now()
  const attempt=api('start',body).catch(error=>{
   // Retry a transient failure only during countdown. A late ticket
   // cannot establish the elapsed time of a ride already in progress.
   if(performance.now()-requested>1500||error.status===429||error.retry===false||starting!==attempt)throw error
   return api('start',body)
  }).then(value=>{
   if(value?.end!==c.end||!validId(value.id)||!Number.isSafeInteger(value.issued)||
      typeof value.ticket!=='string'||value.ticket.length!==44)throw Error()
   return value
  }).catch(error=>{
   if(starting===attempt)notify(error.status===422?'Update the game to rank. This ride is unranked.':'Unranked ride · your points still count toward your best.')
   return null
  })
  starting=attempt
  flush()
 }
 function finish(s,c){
  track=c;stat=s
  entry={id:receipt(),end:c.end,courseId:courseId(c.end),version:rulesVersion,...stats(s),handle:''}
  upload={publicId:null,pending:null,error:'',requested:'',rank:null}
  if(worker){
   const state=upload,run=entry
   run.rider=riderKey()
   state.pending=Promise.resolve(starting).then(start=>{
    state.pending=null
    if(start&&start.end===run.end){
     Object.assign(run,{id:start.id,issued:start.issued,ticket:start.ticket})
     if(start.replay)run.trace=s.trace
    }else run.unranked=true
    return submit('',state,run)
   })
   starting=null
  }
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
  const s=stat,c=track,old=recordBest(c.key,s.time),best=s.time<=old
  const penalties=[[s.altHits,'altcoin'],[s.pedHits,'pedestrian']].filter(([n])=>n>0)
   .map(([n,label])=>n+' '+label+(n===1?'':'s')).join(' · ')
  show(`<h2>Finish!</h2>
   <div class="finalStats"><div><b>${fmt(s.score)}</b> PTS<small id="pointBest">PERSONAL BEST ${fmt(recordPoints(s.score))}</small></div><div>${formatTime(s.time)}<small>${best?'COURSE BEST':'BEST TIME '+formatTime(old)}</small></div></div>
   <div class="row"><b>Blocks cleared</b><strong>${s.passed} / ${s.next}</strong></div>
   <div class="row"><b>Top speed</b><strong>${Math.round(s.top*3.6)} km/h</strong></div>
   <div class="row"><b>BTC / Flips / Wipeouts</b><strong>${s.coins} / ${s.flips} / ${s.hits}</strong></div>
   ${s.escape?`<div class="row"><b>Quantum Hand</b><strong>${s.escape===1?'Escaped  +500':'Caught'}</strong></div>`:''}
   ${penalties?`<div class="row"><b>Penalties</b><span>${penalties}</span><strong>${s.lost?'−'+fmt(s.lost):0} pts</strong></div>`:''}
   <div id="placement" hidden></div><div id="register"></div>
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
  $('pointBest').textContent='PERSONAL BEST '+fmt(recordPoints(entry.points))
  const placement=$('placement')
  placement.hidden=!upload.rank
  if(upload.rank)placement.textContent='All-time rank  #'+fmt(upload.rank)
  const notice=$('notice')
  const action=(label,fn)=>{
   const btn=document.createElement('button')
   btn.className='dark';btn.textContent=label;btn.onclick=fn;box.append(btn)
   return btn
  }
  if(!connected){notice.textContent='Leaderboard unavailable. This run hasn’t been submitted.';return}
  if(upload.pending){notice.textContent=entry.unranked?'Saving to Unranked…':'Saving to the global leaderboard…';return}
  if(upload.error){
   notice.textContent=(upload.publicId?'Score saved, handle update failed. ':'Leaderboard save failed. ')+upload.error
   if(upload.retry)action('Retry',()=>submit(upload.requested))
   return
  }
  const destination=entry.unranked?'Unranked':'the global leaderboard'
  if(upload.publicId&&entry.handle){
   notice.textContent='Saved to '+destination+' as @'+entry.handle+'.'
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
  notice.textContent=worker?'Saved as Rider '+upload.publicId.slice(-5).toUpperCase()+(entry.unranked?' in Unranked.':'.')+' Add an optional public X handle.':'Register to list your unverified X handle and score publicly.'
  const remembered=get('handle','')
  if(validHandle(remembered))$('handle').value=remembered
  $('claim').onsubmit=e=>{
   e.preventDefault()
   const h=$('handle').value.trim().replace(/^@/,'')
   if(!validHandle(h)){notice.textContent='Use 1–15 letters, numbers or underscores.';return}
   submit(h)
  }
 }
 function submit(handle,state=upload,run=entry){
  if(state.pending||busy.has(run.id))return state.pending
  let body={...run,handle}
  busy.add(run.id)
  state.requested=handle;state.error='';state.retry=false
  let saved=queue?.keep(body)
  state.pending=api('scores',body).catch(error=>{
   // Never downgrade a confirmed run or a temporary network failure.
   // Expired tickets and unverifiable replays can still save personal points.
   if(!worker||state.publicId||body.unranked||![410,413,422].includes(error.status)||!validBreakdown(body))throw error
   delete run.ticket;delete run.issued;delete run.trace
   run.unranked=true;run.rider??=riderKey()
   body={...run,handle}
   saved=queue.keep(body)
   return api('scores',body)
  }).then(result=>{
   if(!result||(result.handle!==''&&!validHandle(result.handle))||
      (worker&&(!validId(result.id)||result.id===run.id))||
      (handle&&result.handle!==handle))throw Error('Invalid response')
   if(body.unranked&&result.ranked!==false)throw Error('Missing unranked confirmation')
   if(Number.isInteger(result.best)&&result.best>=0&&result.best<=700000)recordPoints(result.best)
   queue?.discard(run.id)
   state.publicId=worker?result.id:run.id
   if(Number.isSafeInteger(result.rank)&&result.rank>0)state.rank=result.rank
   run.handle=result.handle
   if(handle&&!auth)save('handle',handle)
  }).catch(error=>{
   state.retry=error.retry??true
   state.error=error.status?error.message:'Check your connection.'
   if(!state.retry)queue?.discard(run.id)
   else if(saved)state.error+=' Queued for retry.'
  }).finally(()=>{
   busy.delete(run.id);state.pending=null
   if(state===upload)register()
   else if($('pointBest'))$('pointBest').textContent='PERSONAL BEST '+fmt(recordPoints())
  })
  if(state===upload)register()
  return state.pending
 }
 async function flush(){
  if(!worker||flushing||!navigator.onLine)return
  flushing=true
  try{
   for(const run of queue.queued()){
    if(busy.has(run.id))continue
    if(run.id===entry?.id){
     await submit(run.handle)
     if(upload.retry)break
    }else{
     const state={}
     await submit(run.handle,state,run)
     if(state.retry)break
    }
   }
  }finally{flushing=false}
 }
 if(worker){
  flush()
  addEventListener('online',flush)
  setInterval(flush,60000)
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
   if(btn.isConnected){register();if(!profile)$('notice').textContent='Sign-in was not completed.'}
  },600)
 }
 function open(fromFinish=false){
  if(fromFinish)period=entry.unranked?'unranked':'all'
  show(`<h2 class="boardTitle">Global leaderboard</h2>
  ${worker?'<div id="periods" aria-label="Leaderboard period"><button data-period="today">Today</button><button data-period="week">7 days</button><button data-period="all">All-time</button><button data-period="unranked">Unranked</button></div>':''}
  <p id="boardBest">Personal best · ${fmt(recordPoints())} pts</p>
  <div class="scoreLine legend"><span>#</span><span>RIDER</span><span>TIME</span><span>POINTS</span></div>
  <div id="rankList" aria-live="polite"></div><p id="boardNote"></p>
  <button class="link" id="return">${fromFinish?'Back to results':'Back to chart'}</button>`)
  for(const button of document.querySelectorAll('#periods button'))button.onclick=()=>{period=button.dataset.period;render()}
  $('return').onclick=()=>{if(fromFinish)results();else $('dismiss').click()}
  render(fromFinish)
 }
 async function render(fromFinish=false){
  const list=$('rankList'),note=$('boardNote'),v=++view
  for(const button of document.querySelectorAll('#periods button'))button.setAttribute('aria-pressed',String(period===button.dataset.period))
  if(!connected){list.textContent='Global leaderboard unavailable.';return}
  list.textContent='Loading…';note.textContent=''
  let rows
  try{
   // A player can open the board before the finish request returns.
   await upload?.pending
   if(v!==view||!list.isConnected)return
   if(fromFinish&&entry.unranked&&period!=='unranked'){period='unranked';return render()}
   const data=await api(period==='all'?'scores':'scores?period='+period)
   if(!Array.isArray(data?.scores))throw Error('Invalid response')
   const version=period==='unranked'?0:rulesVersion
   rows=scoreRows(data.scores,worker?version:undefined)
  }catch{
   if(v!==view||!list.isConnected)return
   list.textContent='Couldn’t load the leaderboard. '
   const retry=document.createElement('button')
   retry.className='dark';retry.textContent='Retry';retry.onclick=()=>render();list.append(retry)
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
    name.textContent='@'+s.handle
   }else name.textContent='Rider '+s.id.slice(-5).toUpperCase()
   const sub=document.createElement('small');sub.textContent=date(s.end).slice(0,6)+' · '+when(s.end)+' UTC';name.append(sub)
   time.textContent=formatTime(s.time);pts.textContent=fmt(s.points);list.append(el)
  })
  $('boardBest').textContent='Personal best · '+fmt(recordPoints())+' pts'
  if(period==='unranked'){
   note.textContent='Practice rides count toward personal bests. Handles are unverified.'
   return
  }
  note.textContent='Top 50 runs across all courses. Fastest time breaks ties. '+(auth?'Riders sign in with X.':worker?'Periods start at midnight UTC. Handles are unverified.':'Handles are self-reported.')
 }
 return {finish,open,start,origin:worker||''}
}
