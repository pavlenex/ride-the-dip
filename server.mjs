// Optional same-origin scoreboard server. The standalone game does not need this.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const random=()=>randomBytes(32).toString('base64url')
const handle=/^[A-Za-z0-9_]{1,15}$/
const env=process.env
const port=Number(env.PORT||4173)
const base='http://127.0.0.1:'+port
const apiPath='/ride-api/'
export function makeServer({origin=env.PUBLIC_ORIGIN||base,client=env.X_CLIENT_ID,secret=env.X_CLIENT_SECRET,
     store=env.SCORE_DB||'scores.sqlite',request=fetch,
     html=new URL('./docs/index.html',import.meta.url)}={}){
 const site=new URL(origin),secure=site.protocol==='https:'
 if(site.origin!==origin||(!secure&&!['localhost','127.0.0.1'].includes(site.hostname)))throw Error('Set PUBLIC_ORIGIN to the exact HTTPS origin, without a trailing slash.')
 if(Boolean(client)!==Boolean(secret))throw Error('Both X_CLIENT_ID and X_CLIENT_SECRET are required for X sign-in.')
 const auth=Boolean(client&&secret),redirect=origin+apiPath+'callback'
 // This explicit opt-in prevents the static build from probing /ride-api/.
 const source=readFileSync(html,'utf8')
 const policy=source.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]
 if(!policy)throw Error('Run npm run build before starting the server.')
 const file=Buffer.from(source.replace('<html lang="en">','<html lang="en" data-shared-board="yes">'))
 const closePopup='window.close()'
 const closeHash=createHash('sha256').update(closePopup).digest('base64')
 const db=new DatabaseSync(store)
 db.exec('CREATE TABLE IF NOT EXISTS scores (id TEXT PRIMARY KEY,handle TEXT,points INTEGER,time REAL,end INTEGER,verified INTEGER)')
 db.exec('CREATE INDEX IF NOT EXISTS rank_scores ON scores (verified, points DESC, time ASC, end DESC)')
 const board=db.prepare('SELECT id,handle,points,time,end FROM scores WHERE verified=? ORDER BY points DESC,time ASC,end DESC LIMIT 50')
 const insert=db.prepare('INSERT OR IGNORE INTO scores VALUES (?,?,?,?,?,?)')
 const flows=new Map(),users=new Map(),limits=new Map()
 const cookie=(k,v,max)=>k+'='+v+'; Path=/ride-api/; HttpOnly; SameSite=Lax; Max-Age='+max+(secure?'; Secure':'')
 const cleanup=setInterval(()=>{for(const m of [flows,users,limits])for(const [k,v] of m)if(v.until<Date.now())m.delete(k)},60000)
 cleanup.unref()
 const http=createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:16384},async(req,res)=>{
  const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body))}
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=()')
  res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY')
  try{
   const u=new URL(req.url,origin),get=req.method==='GET'
   if(u.origin!==origin||req.headers.host!==site.host)return send(400,{})
   if(get&&u.pathname==='/'){
    res.setHeader('Content-Security-Policy',policy+"; frame-ancestors 'none'")
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(file)
   }
   if(!u.pathname.startsWith(apiPath))return send(404,{})
   const route=u.pathname.slice(apiPath.length)
   const cookies=Object.fromEntries((req.headers.cookie||'').split(/;\s*/).map(s=>s.split('=')))
   const session=users.get(cookies.dipSession)
   const user=session?.until>Date.now()?session.name:null
   if(!get&&(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json'))return send(403,{})
   if(!get&&Number(req.headers['content-length'])>1600)return send(413,{})
   const ip=(get&&['session','scores'].includes(route)?'read:':'write:')+req.socket.remoteAddress
   let limit=limits.get(ip)
   if(!limit&&limits.size>=10000)return send(429,{})
   if(!limit||limit.until<Date.now()){limit={until:Date.now()+60000,count:0};limits.set(ip,limit)}
   if(++limit.count>(ip.startsWith('read:')?240:36)){
    res.setHeader('Retry-After',String(Math.ceil((limit.until-Date.now())/1000)))
    return send(429,{})
   }
   if(get&&route==='session')return send(200,{board:'dip',auth,handle:user})
   if(get&&route==='scores')return send(200,{scores:board.all(+auth)})
   if(auth&&get&&route==='login'){
    if(flows.size>=5000||users.size>=10000)return send(503,{})
    const id=random(),state=random(),verifier=random()
    flows.set(id,{state,verifier,until:Date.now()+180000})
    const challenge=createHash('sha256').update(verifier).digest('base64url')
    const link=new URL('https://x.com/i/oauth2/authorize')
    link.search=new URLSearchParams({response_type:'code',client_id:client,redirect_uri:redirect,scope:'tweet.read users.read',state,code_challenge:challenge,code_challenge_method:'S256'})
    res.writeHead(302,{Location:link.href,'Set-Cookie':cookie('dipFlow',id,180)});return res.end()
   }
   if(auth&&get&&route==='callback'){
    const flow=flows.get(cookies.dipFlow),code=u.searchParams.get('code')
    flows.delete(cookies.dipFlow)
    if(!flow||flow.until<Date.now()||flow.state!==u.searchParams.get('state')||!code)return send(400,{error:'Sign-in cancelled or expired. Close this window to return to the ride.'})
    const token=await request('https://api.x.com/2/oauth2/token',{method:'POST',redirect:'error',headers:{
      'Content-Type':'application/x-www-form-urlencoded',Authorization:'Basic '+Buffer.from(client+':'+secret).toString('base64')},
      body:new URLSearchParams({code,grant_type:'authorization_code',redirect_uri:redirect,code_verifier:flow.verifier}),signal:AbortSignal.timeout(10000)})
    if(!token.ok)throw Error()
    const {access_token}=await token.json()
    if(!access_token)throw Error()
    const me=await request('https://api.x.com/2/users/me',{redirect:'error',headers:{Authorization:'Bearer '+access_token},signal:AbortSignal.timeout(10000)})
    if(!me.ok)throw Error()
    const name=(await me.json()).data?.username
    if(typeof name!=='string'||!handle.test(name))throw Error()
    users.delete(cookies.dipSession)
    const id=random();users.set(id,{name,until:Date.now()+3600000})
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'sha256-"+closeHash+"'; frame-ancestors 'none'; base-uri 'none'")
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':[cookie('dipFlow','',0),cookie('dipSession',id,3600)]})
    return res.end('<title>Ride the Dip</title><p>Connected. Close this window to register your score.</p><script>'+closePopup+'</script>')
   }
   if(!get&&route==='logout'){
    users.delete(cookies.dipSession);res.setHeader('Set-Cookie',cookie('dipSession','',0));return send(200,{})
   }
   if(!get&&route==='scores'){
    if(auth&&!user)return send(401,{})
    const parts=[];let length=0
    for await(const chunk of req){length+=chunk.byteLength;if(length>1600)return send(413,{});parts.push(chunk)}
    const input=Buffer.concat(parts).toString('utf8')
    let s
    try{s=JSON.parse(input)}catch{return send(400,{})}
    if(!s||typeof s!=='object')return send(400,{})
    const name=auth?user:s.handle
    if(typeof name!=='string'||!handle.test(name)||typeof s.id!=='string'||!/^[-a-zA-Z0-9]{10,64}$/.test(s.id)||
      !Number.isInteger(s.end)||s.end<1231006505||s.end>Date.now()/1000+600||
      !Number.isInteger(s.points)||s.points<0||s.points>700000||s.points%50||
      !Number.isFinite(s.time)||s.time<74||s.time>2400||
      !Number.isInteger(s.total)||s.total<1||s.total>330||
      !Number.isInteger(s.passed)||s.passed<0||s.passed>s.total)return send(400,{})
    const saved=insert.run(s.id,name,s.points,s.time,s.end,+auth)
    if(!saved.changes)return send(409,{})
    return send(201,{handle:name})
   }
   send(404,{})
  }catch{if(!res.headersSent)send(503,{error:'Service unavailable. Return to the game to retry.'})}
 })
 http.maxRequestsPerSocket=500
 http.on('close',()=>{clearInterval(cleanup);db.close()})
 return http
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 makeServer().listen(port,env.HOST||'127.0.0.1',()=>console.log('Ride the Dip · '+(env.PUBLIC_ORIGIN||base)))
}
