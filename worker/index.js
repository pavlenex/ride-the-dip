import {validHandle} from '../score-data.js'
import {rulesVersion,validId,validSummary,validBreakdown,maxAge,courseId,coinLimit} from '../rules.js'
import {authorize,current,issue,refresh} from './courses.js'

const order=' ORDER BY points DESC,time ASC,end DESC,id LIMIT 50'
// The finish rank and the top 50 must count the same eligible runs.
const ranked='hidden=0 AND rules_version='+rulesVersion
const unranked="hidden=0 AND rules_version=0 AND course_id NOT LIKE 'legacy-%'"
const rankings='SELECT id,handle,points,time,end,rules_version FROM runs WHERE '
const rank='SELECT count(*)+1 AS rank FROM runs WHERE '+ranked+' AND (points>? OR (points=? AND (time<? OR (time=? AND (end>? OR (end=? AND id<?))))))'
const insert=`INSERT OR IGNORE INTO runs
 (receipt,handle,points,time,end,passed,total,created_at,course_id,rules_version,flips,coins,hops,escaped,lost,alt_hits,ped_hits,rider)
 VALUES (?,?,?,?,?,?,?,unixepoch(),?,?,?,?,?,?,?,?,?,?) RETURNING id,handle`
const cache=new WeakMap()
async function list(env,period,now){
 const today=Math.floor(now/86400)*86400
 const since=period==='today'?today:period==='week'?today-6*86400:0
 // Small, best-effort per-isolate cache. Never cache receipts or submissions.
 let entries=cache.get(env)
 if(!entries){entries=new Map();cache.set(env,entries)}
 const hit=entries.get(period)
 if(hit?.since===since&&hit.until>now)return hit.results
 const group=period==='unranked'?unranked:ranked
 const stmt=env.DB.prepare(rankings+group+(since?' AND created_at>=?':'')+order)
 const {results}=await (since?stmt.bind(since):stmt).all()
 if(cache.get(env)===entries)entries.set(period,{until:now+30,since,results})
 return results
}
async function save(env,s){
 const db=env.DB
 const fields=[s.points,s.time,s.end,s.passed,s.total,s.courseId,s.version,s.flips,s.coins,s.hops,s.escaped,s.lost,s.altHits,s.pedHits,s.rider??null]
 const existing=()=>db.prepare('SELECT * FROM runs WHERE receipt=?').bind(s.id).first()
 let row=await existing()
 if(!row){
  row=await db.prepare(insert).bind(s.id,s.handle,...fields).first()
  if(row)cache.delete(env)
  else row=await existing() // Concurrent retry.
 }
 if(!row||row.hidden)return null
 if(row.receipt){
  const stored=[row.points,row.time,row.end,row.passed,row.total,row.course_id,row.rules_version,row.flips,row.coins,
   row.hops,row.escaped,row.lost,row.alt_hits,row.ped_hits,row.rider]
  if(fields.some((x,i)=>x!==stored[i])||s.handle&&row.handle&&s.handle!==row.handle)return null
  if(s.handle&&!row.handle){
   row=await db.prepare("UPDATE runs SET handle=? WHERE receipt=? AND handle='' AND hidden=0 RETURNING id,handle")
    .bind(s.handle,s.id).first()
   if(!row){row=await existing();if(row?.hidden||row?.handle!==s.handle)return null}
   cache.delete(env)
  }
 }
 const result={id:row.id,handle:row.handle,ranked:s.version===rulesVersion}
 if(result.ranked){
  const {rank:position}=await db.prepare(rank).bind(s.points,s.points,s.time,s.time,s.end,s.end,row.id).first()
  result.rank=position
 }
 if(s.rider){
  const best=await db.prepare('SELECT points FROM runs WHERE rider=? AND hidden=0 ORDER BY points DESC LIMIT 1').bind(s.rider).first()
  result.best=best?.points??s.points
 }
 return result
}
// Preserve retries from old tabs privately. Only the original seven-field
// format is accepted here, and its course ID excludes it from both lists.
function legacy(s,now){
 if(!validSummary(s,now)||Object.keys(s).some(k=>!['id','end','points','time','total','passed','handle'].includes(k)))return null
 const ceiling=s.passed*200+coinLimit(s.total)*100+Math.ceil(s.time/.72)*400+500
 if(s.points>ceiling)return null
 return {...s,version:0,courseId:'legacy-'+s.end,flips:null,coins:null,hops:null,escaped:null,lost:null,altHits:null,pedHits:null}
}
async function readRun(request,limit){
 const reader=request.body?.getReader()
 if(!reader)return null
 let bytes=0,text=''
 const decoder=new TextDecoder()
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  bytes+=value.length
  if(bytes>limit){await reader.cancel();return null}
  text+=decoder.decode(value,{stream:true})
 }
 try{return JSON.parse(text+decoder.decode())}catch{return null}
}

export default {
 async scheduled(controller,env){await refresh(env.DB)},
 async fetch(request,env){
  const headers=new Headers({'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'})
  const send=(status,body={})=>Response.json(body,{status,headers})
  const url=new URL(request.url)
  const route=url.pathname
  const scores=route==='/ride-api/scores',course=route==='/ride-api/course',start=route==='/ride-api/start'
  if(!scores&&!course&&!start)return send(404)
  const origin=request.headers.get('Origin')
  if(!origin||origin!==env.SITE_ORIGIN)return send(403)
  headers.set('Access-Control-Allow-Origin',origin)
  if(request.method==='OPTIONS'){
   headers.set('Access-Control-Allow-Methods','GET, POST')
   headers.set('Access-Control-Allow-Headers','Content-Type')
   headers.set('Access-Control-Max-Age','600')
   return new Response(null,{status:204,headers})
  }
  const read=request.method==='GET'
  if(read?start:request.method!=='POST'||course)return send(405)
  try{
   const now=Math.floor(Date.now()/1000)
   const gate=read?env.READS:start?env.STARTS:env.WRITES
   if(!(await gate.limit({key:request.headers.get('CF-Connecting-IP')||'local'})).success){
    headers.set('Retry-After','60')
    return send(429)
   }
   if(course){
    const data=await current(env.DB)
    return data&&data.end>=now-900?send(200,data):send(503,{error:'refresh'})
   }
   if(read){
    const period=url.searchParams.get('period')||'all'
    if(!['all','today','week','unranked'].includes(period))return send(400)
    return send(200,{scores:await list(env,period,now)})
   }
   if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')return send(415)
   const limit=scores&&env.REPLAY==='required'?98304:1024
   if(Number(request.headers.get('Content-Length'))>limit)return send(413)
   const s=await readRun(request,limit)
   if(!s)return send(400)
   if(start){
    if(s.version!==rulesVersion)return send(422,{error:'version'})
    if(s.courseId!==courseId(s.end))return send(400)
    const receipt=await issue(env,s.end,now)
    return receipt?send(200,receipt):send(410,{error:'course'})
   }
   if(s.handle!==''&&!validHandle(s.handle))return send(400)
   let run=s
   if(s.version===undefined){
    run=legacy(s,now)
    if(!run)return send(400)
   }else{
    if(s.version!==rulesVersion)return send(422,{error:'version'})
    if(!validBreakdown(s,now)||s.rider!==undefined&&!validId(s.rider))return send(400)
    if(s.unranked===true){
     if(!s.rider||s.ticket!==undefined||s.issued!==undefined||s.trace!==undefined)return send(400)
     run={...s,version:0}
    }else{
     if(s.end<now-maxAge)return send(410,{error:'course'})
     if(!await authorize(env,s,now))return send(422,{error:'run'})
    }
   }
   const row=await save(env,run)
   return row?send(200,row):send(409)
  }catch{return send(503)}
 }
}
