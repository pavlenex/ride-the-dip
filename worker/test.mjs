import assert from 'node:assert/strict'
import worker from './index.js'
import {seedSQL} from './seed.mjs'
import {refresh,current} from './courses.js'
import {fixture,snapshot} from './fixture.mjs'
import {initialRide,launchSpeed} from '../physics.js'
import {course} from '../course.js'
import {stats,validRun,courseId,rulesVersion} from '../rules.js'
import {step} from '../replay.js'

const origin='https://ridethedip.com'
const {db,env}=fixture(origin,true)
const request=(path,body,site=origin,method=body?'POST':'GET')=>worker.fetch(new Request('https://scores.example.org/ride-api/'+path,{
 method,headers:{Origin:site,'Content-Type':'application/json'},body:body&&JSON.stringify(body)
}),env)
const send=run=>request('scores',run)
const get=async(period='all',bindings=env)=>(await (await worker.fetch(new Request('https://scores.example.org/ride-api/scores?period='+period,{headers:{Origin:origin}}),bindings)).json()).scores
const clock=Date.now
let now=Math.floor(clock()/1000)
Date.now=()=>now*1000
const end=now,data=snapshot(end),start={version:rulesVersion,courseId:courseId(end),end}
const ticket=async()=>await (await request('start',start)).json()
try{
 assert.equal((await request('scores',null,origin,'OPTIONS')).status,204)
 assert.equal((await request('start',start,'https://example.org')).status,403)
 assert.equal((await request('course')).status,503)
 // Make a migrated run outrank every current ride, even in date-filtered views.
 assert.equal(db.prepare("SELECT rules_version FROM runs WHERE id='old'").get().rules_version,1)
 db.prepare("UPDATE runs SET points=99000,created_at=? WHERE id='old'").run(now)
 for(const period of ['all','today','week','unranked'])assert.deepEqual(await get(period),[])
 const all=await request('scores')
 assert.equal(all.headers.get('access-control-allow-origin'),origin)
 assert.deepEqual((await all.json()).scores,[])
 const offset=fixture(origin)
 try{
  const ahead=snapshot(end+15)
  assert.equal(offset.db.prepare(seedSQL(ahead,end+15)).run().changes,1)
  assert.equal(offset.db.prepare(seedSQL(ahead,end+15)).run().changes,0)
  assert.throws(()=>seedSQL(ahead,end))
 }finally{offset.db.close()}
 const firstCourse=snapshot(end-5)
 firstCourse.blocks[0][2]="Rider's pool"
 assert.equal(db.prepare(seedSQL(firstCourse)).run().changes,1)
 assert.deepEqual(await current(env.DB),firstCourse)
 assert.equal(db.prepare(seedSQL(data)).run().changes,0)
 assert.throws(()=>seedSQL(snapshot(end-1800)),/fresh/)
 assert.equal((await get()).length,0)
 await refresh(env.DB,async(prev,options)=>{
  assert.deepEqual(prev,firstCourse)
  assert.equal(options.scheduled,true)
  return data
 })
 assert.deepEqual(await (await request('course')).json(),data)
 await assert.rejects(refresh(env.DB,async()=>({...data,blocks:[]})))
 assert.deepEqual(await current(env.DB),data)
 assert.equal((await request('start',{...start,end:end-86400,courseId:courseId(end-86400)})).status,410)
 const run={...start,...await ticket(),points:4000,time:149.345,total:data.blocks.length,passed:71,
  hops:3,coins:0,flips:0,escaped:0,lost:0,altHits:0,pedHits:0,handle:''}
 assert.ok(validRun(run))
 assert.equal((await send(run)).status,422,'must ride long enough')
 now+=180
 for(const invalid of [{points:700000,passed:0,hops:0},{points:4012},{points:-10},{points:4400},{time:4},{time:9999},
  {total:0},{total:133},{passed:130},{flips:4},{hops:88},{coins:500},{lost:250},{escaped:2},{id:1},{handle:'<tag>'},
  {end:1231006505},{end:end+3600},{ticket:'invalid'},{ticket:(await ticket()).ticket},{other:'z'.repeat(1200)}]){
  const response=await send({...run,...invalid})
  assert.ok([400,410,422].includes(response.status),JSON.stringify(invalid)+' '+response.status)
 }
 const first=await (await send(run)).json()
 assert.equal(first.rank,1)
 assert.notEqual(first.id,run.id)
 assert.equal(first.handle,'')
 assert.deepEqual(await (await send(run)).json(),first)
 assert.equal((await send({...run,points:4100,coins:1})).status,409)
 assert.equal((await send({...run,handle:'sample_rider'})).status,200)
 assert.equal((await send({...run,handle:'other'})).status,409)
 assert.equal((await (await send(run)).json()).handle,'sample_rider')
 const rows=await get()
 assert.equal(rows.length,1)
 assert.equal(rows[0].id,first.id)
 assert.ok(!JSON.stringify(rows).includes(run.id))
 const starts=await Promise.all(Array.from({length:56},ticket))
 now+=180
 for(const t of starts.slice(0,55))assert.equal((await send({...run,...t,time:131})).status,200)
 const low=await (await send({...run,...starts[55],time:179})).json()
 assert.equal(low.rank,57)
 const top=await get()
 assert.equal(top.length,50)
 assert.ok(top.every(row=>row.rules_version===rulesVersion))
 db.prepare('UPDATE runs SET hidden=1 WHERE id=?').run(first.id)
 now+=31
 assert.equal((await send(run)).status,409)
 assert.equal((await (await send({...run,...starts[55],time:179})).json()).rank,56)
 db.exec("UPDATE runs SET created_at=unixepoch()-172800 WHERE created_at IS NOT NULL")
 now+=31
 assert.equal((await get('today')).length,0)
 assert.equal((await get('week')).length,50)
 assert.equal((await request('scores?period=x')).status,400)
 // Exact seven-field POST from the old Finish dialog. Old flips did not
 // require a block hop. Preserve the original result without inventing stats.
 const old={id:'a'.repeat(32),end,points:27700,time:151.36,total:111,passed:104,handle:''}
 const fallback=await (await send(old)).json()
 assert.equal(fallback.ranked,false)
 assert.notEqual(fallback.id,old.id)
 assert.deepEqual(await (await send(old)).json(),fallback)
 assert.equal((await send({...old,points:27750})).status,409)
 assert.equal((await send({...old,ticket:'incomplete'})).status,400)
 assert.equal((await send({...old,points:700000,time:33,passed:0})).status,400)
 assert.equal((await send({...old,handle:'first_rider'})).status,200)
 assert.equal((await send({...old,handle:'other'})).status,409)
 assert.equal(db.prepare('SELECT points FROM runs WHERE id=?').get(fallback.id).points,27700)
 for(const p of ['all','week','today','unranked']){
  assert.ok(!(await get(p)).some(r=>r.id===fallback.id||r.id==='old'))
 }
 const rider='d'.repeat(32)
 const ranked={...run,...await ticket(),rider}
 const practice={...ranked,id:'b'.repeat(32),unranked:true,points:4400,coins:4}
 assert.equal((await send(practice)).status,400)
 delete practice.ticket;delete practice.issued
 const unranked=await (await send(practice)).json()
 assert.equal(unranked.ranked,false)
 assert.equal(unranked.best,4400)
 assert.deepEqual((await get('unranked')).map(r=>r.id),[unranked.id])
 assert.equal((await send({...practice,points:4500})).status,400)
 assert.equal((await send({...practice,rider:'e'.repeat(32)})).status,409)
 now+=180
 const saved=await (await send(ranked)).json()
 assert.equal(saved.ranked,true)
 assert.ok(saved.rank>0)
 assert.equal(saved.best,4400)
 assert.equal((await (await send({...ranked,handle:'first_rider'})).json()).best,4400)
 assert.ok(!JSON.stringify(await get('unranked')).includes(rider))
 assert.ok(!JSON.stringify(await get()).includes(rider))
 db.prepare('UPDATE runs SET hidden=1 WHERE id=?').run(unranked.id)
 assert.equal((await (await send(ranked)).json()).best,4000)
 assert.equal((await send(practice)).status,409)
 console.log('Private legacy records, current ranks, unranked results and personal bests passed')
 const c=course(data),s=initialRide()
 s.spd=launchSpeed
 const trace=[4,120*64+16+4,137*64+32+4]
 let i=0
 while(!s.done&&i<120000){
  step(s,c,i===120?20:i===137?36:4,()=>{});i++
 }
 assert.ok(s.done)
 env.REPLAY='required'
 const replay={...run,...await ticket(),...stats(s),trace}
 now+=Math.ceil(s.time)
 const t=performance.now()
 assert.equal((await send(replay)).status,200)
 console.log('Full verification on this machine (ms)',Math.round(performance.now()-t))
 assert.equal((await send({...replay,trace:[8]})).status,422)
 assert.equal((await send({...replay,trace:[2,1]})).status,422)
 now=end+86401
 assert.equal((await send({...practice,id:'f'.repeat(32)})).status,200)
 assert.equal((await send(run)).status,410)
 assert.equal((await request('course')).status,503)
 env.WRITES.limit=()=>({success:false})
 assert.equal((await send(run)).status,429)
 console.log('Migration, snapshots, signed starts, score math, rank, periods, hiding, retries and replay passed')
}finally{Date.now=clock;db.close()}
