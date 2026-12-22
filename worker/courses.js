import {loadSnapshot,validSnapshot} from '../feeds.js'
import {rulesVersion,maxAge} from '../rules.js'

const latest='SELECT snapshot FROM courses ORDER BY end DESC LIMIT 1'
export async function current(db){
 const row=await db.prepare(latest).first()
 return row?JSON.parse(row.snapshot):null
}
export async function refresh(db,load=loadSnapshot){
 const previous=await current(db)
 const data=await load(previous||{blocks:[]},{scheduled:true})
 if(!validSnapshot(data))throw Error('Invalid course snapshot')
 await db.prepare('INSERT OR IGNORE INTO courses(end,total,snapshot) VALUES(?,?,?)')
  .bind(data.end,data.blocks.length,JSON.stringify(data)).run()
 await db.prepare('DELETE FROM courses WHERE end < ?').bind(data.end-maxAge-3600).run()
}

// Signed starts cost no D1 writes. Each receipt can insert only one run.
// The key stays in D1. Verification binds this start to one course and rule set.
const encoder=new TextEncoder()
async function signature(db,s,verify){
 const {secret}=await db.prepare('SELECT secret FROM board_key WHERE id=1').first()
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
 const msg=encoder.encode([rulesVersion,s.id,s.end,s.issued].join('/'))
 if(verify)return crypto.subtle.verify('HMAC',key,Uint8Array.from(atob(s.ticket),c=>c.charCodeAt(0)),msg)
 return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',key,msg))))
}
export async function issue(env,end,now){
 if(!Number.isSafeInteger(end)||end<now-900||end>now)return null
 const row=await env.DB.prepare('SELECT total FROM courses WHERE end=?').bind(end).first()
 if(!row)return null
 const ride={id:crypto.randomUUID().replaceAll('-',''),end,issued:now}
 return {...ride,ticket:await signature(env.DB,ride,false),replay:env.REPLAY==='required'}
}
export async function authorize(env,s,now){
 if(!Number.isSafeInteger(s.issued)||s.issued<s.end||s.issued>s.end+900||s.issued>now||
    s.time>now-s.issued+3||typeof s.ticket!=='string'||!/^[a-zA-Z0-9+/]{43}=$/.test(s.ticket))return false
 if(!await signature(env.DB,s,true))return false
 const row=await env.DB.prepare('SELECT total,snapshot FROM courses WHERE end=?').bind(s.end).first()
 if(!row||s.total!==row.total)return false
 if(env.REPLAY==='required'){
  const {matchesReplay}=await import('../replay.js')
  const {course}=await import('../course.js')
  return matchesReplay(course(JSON.parse(row.snapshot)),s)
 }
 return true
}
