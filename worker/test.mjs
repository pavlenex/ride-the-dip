import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from './index.js'

const db=new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('./migrations/0001_runs.sql',import.meta.url),'utf8'))
// Exercise the production SQL in CI without any Cloudflare credentials.
const DB={prepare(query){
 const stmt=db.prepare(query)
 return {
  bind(...values){return {first:()=>stmt.get(...values)}},
  all(){return {results:stmt.all()}}
 }
}}
const SITE_ORIGIN='https://ridethedip.com'
const env={DB,SITE_ORIGIN,READS:{limit:()=>({success:true})},WRITES:{limit:()=>({success:true})}}
const url='https://scores.example.org/ride-api/scores'
const request=(method='GET',body,origin=SITE_ORIGIN)=>worker.fetch(new Request(url,{
 method,headers:{Origin:origin,'Content-Type':'application/json'},body:body&&JSON.stringify(body)
}),env)
const send=run=>request('POST',run)
const get=async()=>(await (await request()).json()).scores
const run={id:'a'.repeat(32),end:Math.floor(Date.now()/1000),points:4000,time:149.345,total:122,passed:71,handle:''}
assert.equal((await request('OPTIONS')).status,204)
assert.equal((await request()).headers.get('access-control-allow-origin'),SITE_ORIGIN)
assert.equal((await request('POST',run,'https://example.org')).status,403)
// Leave enough margin that a slow runner cannot move the future case inside the clock-skew allowance.
for(const invalid of [{points:4012},{points:-100},{time:4},{time:9999},{total:0},{passed:130},{id:1},{handle:'<tag>'},{end:run.end+3600}]){
 assert.equal((await send({...run,...invalid})).status,400,JSON.stringify(invalid))
}
assert.equal((await send({...run,other:'z'.repeat(1200)})).status,400)
assert.deepEqual(await get(),[])
const first=await (await send(run)).json()
assert.notEqual(first.id,run.id)
assert.equal(first.handle,'')
assert.deepEqual(await (await send(run)).json(),first)
assert.equal((await send({...run,points:4200})).status,409)
assert.equal((await send({...run,handle:'sample_rider'})).status,200)
assert.equal((await send({...run,handle:'other'})).status,409)
assert.equal((await (await send(run)).json()).handle,'sample_rider')
let rows=await get()
assert.equal(rows.length,1)
assert.equal(rows[0].id,first.id)
assert.ok(!JSON.stringify(rows).includes(run.id))
await send({...run,id:'b'.repeat(32),time:131})
await send({...run,id:'c'.repeat(32),points:4250})
rows=await get()
assert.deepEqual(rows.map(r=>r.points),[4250,4000,4000])
assert.equal(rows[1].time,131)
for(let i=0;i<55;i++)await send({...run,id:i.toString(16).padStart(32,'0'),points:50})
assert.equal((await get()).length,50)
env.WRITES.limit=()=>({success:false})
assert.equal((await send(run)).status,429)
assert.equal((await get()).length,50)
db.close()
console.log('D1 schema, limits, CORS, receipt privacy, retry, claims and top 50 passed')
