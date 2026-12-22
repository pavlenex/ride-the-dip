import {validHandle} from '../score-data.js'

const rankings='SELECT id,handle,points,time,end FROM runs ORDER BY points DESC,time ASC,end DESC,id LIMIT 50'
// The random receipt stays with the finishing tab. It never appears on the board.
// A retry can attach one handle but cannot change any of the run's numbers.
const submit=`INSERT INTO runs (receipt,handle,points,time,end,passed,total)
 VALUES (?,?,?,?,?,?,?)
 ON CONFLICT(receipt) DO UPDATE SET handle=CASE WHEN runs.handle='' THEN excluded.handle ELSE runs.handle END
 WHERE (runs.handle='' OR excluded.handle='' OR runs.handle=excluded.handle)
 AND runs.points=excluded.points AND runs.time=excluded.time AND runs.end=excluded.end
 AND runs.passed=excluded.passed AND runs.total=excluded.total
 RETURNING id,handle`

function validRun(s){
 return s && typeof s.id==='string' && /^[a-f0-9]{32}$/.test(s.id) &&
  (s.handle==='' || validHandle(s.handle)) &&
  Number.isInteger(s.total) && s.total>=1 && s.total<=330 &&
  Number.isInteger(s.passed) && s.passed>=0 && s.passed<=s.total &&
  Number.isInteger(s.end) && s.end>=1231006505 && s.end<=Date.now()/1000+600 &&
  Number.isFinite(s.time) && s.time>=Math.max(3900,s.total*34+90)*.77/90 && s.time<=3600 &&
  Number.isInteger(s.points) && s.points>=0 && s.points<=700000 && s.points%50===0
}

async function readRun(request){
 const reader=request.body?.getReader()
 if(!reader)return null
 let bytes=0,text=''
 const decoder=new TextDecoder()
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  bytes+=value.length
  if(bytes>1024){await reader.cancel();return null}
  text+=decoder.decode(value,{stream:true})
 }
 try{return JSON.parse(text+decoder.decode())}catch{return null}
}

export default {
 async fetch(request,env){
  const headers=new Headers({'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'})
  const send=(status,body={})=>Response.json(body,{status,headers})
  if(new URL(request.url).pathname!=='/ride-api/scores')return send(404)
  const origin=request.headers.get('Origin')
  if(!origin||origin!==env.SITE_ORIGIN)return send(403)
  headers.set('Access-Control-Allow-Origin',origin)
  if(request.method==='OPTIONS'){
   headers.set('Access-Control-Allow-Methods','GET, POST')
   headers.set('Access-Control-Allow-Headers','Content-Type')
   headers.set('Access-Control-Max-Age','600')
   return new Response(null,{status:204,headers})
  }
  if(!['GET','POST'].includes(request.method))return send(405)
  try{
   const isRead=request.method==='GET'
   const gate=isRead?env.READS:env.WRITES
   const key=request.headers.get('CF-Connecting-IP')||'local'
   if(!(await gate.limit({key})).success){
    headers.set('Retry-After','60')
    return send(429)
   }
   if(isRead){
    const {results}=await env.DB.prepare(rankings).all()
    return send(200,{scores:results})
   }
   if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')return send(415)
   if(Number(request.headers.get('Content-Length'))>1024)return send(413)
   const s=await readRun(request)
   if(!validRun(s))return send(400)
   const row=await env.DB.prepare(submit).bind(s.id,s.handle,s.points,s.time,s.end,s.passed,s.total).first()
   return row?send(200,row):send(409)
  }catch{return send(503)}
 }
}
