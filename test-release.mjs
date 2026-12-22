import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {recordBest,recordPoints,clearLegacyTimes,outbox} from './local-runs.js'
import {course} from './course.js'
import {rulesVersion} from './rules.js'
import {loadSnapshot,validSnapshot} from './feeds.js'
import {scoreRows,shareURL} from './score-data.js'
const seed=JSON.parse(readFileSync('course.json','utf8'))
const {end,prices,blocks}=seed
const memory=new Map([['br3:timealtitude-legacy','100'],['other','keep']])
globalThis.localStorage={
 get length(){return memory.size},key:i=>Array.from(memory.keys())[i],
 getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)
}
try{
 clearLegacyTimes()
 assert.equal(memory.has('br3:timealtitude-legacy'),false)
 assert.ok(memory.has('other'))
 const shifted={end:end+10,blocks,prices:prices.map(([t,p])=>[t+10,p])}
 assert.equal(course(shifted).key,course(seed).key)
 for(let i=0;i<24;i++)recordBest('track'+i,125)
 assert.equal(recordBest('track23',150),125)
 assert.equal(recordBest('track23',90),90)
 assert.equal(JSON.parse(memory.get('br3:bests')).length,20)
 assert.equal(recordPoints(27700),27700)
 assert.equal(recordPoints(12000),27700)
 const box=outbox('https://test.invalid')
 const saved=i=>({id:i.toString(16).padStart(32,'0'),end,version:2,courseId:'btc-'+end,points:i*100,time:150,total:134,passed:0,
  coins:i,hops:0,flips:0,altHits:0,pedHits:0,lost:0,escaped:0,handle:'',rider:'b'.repeat(32),unranked:true})
 for(let i=1;i<=11;i++)assert.ok(box.keep(saved(i)))
 assert.equal(box.queued().length,10)
 assert.ok(box.queued().some(s=>s.points===1100))
 assert.equal(box.keep(saved(1)),false)
}finally{delete globalThis.localStorage}
assert.ok(validSnapshot(seed,end))
assert.ok(!validSnapshot({...seed,end:end+9000},end))
for(const bad of [null,{},[],[null],Array(331).fill(blocks[0]),[['height',...blocks[0].slice(1)]],[[...blocks[0].slice(0,3),'bogus']],[[blocks[0][0],end,{},blocks[0][3]]]]){
 assert.equal(validSnapshot({...seed,blocks:bad},end),false)
}
for(const bad of [null,[null],[],[...prices,[end,NaN]],[[0,0],...prices],prices.slice().reverse(),[...prices,[end,-1]]]){
 assert.equal(validSnapshot({...seed,prices:bad},end),false)
}
assert.deepEqual(scoreRows([{},null,2,{id:'a',handle:'invalid handle'}]),[])
assert.deepEqual(scoreRows('invalid'),[])
const score={id:'test',time:120,handle:'sample_rider',points:50,end}
assert.deepEqual(scoreRows([score,{...score,end:NaN}]),[score])
const current={...score,rules_version:rulesVersion},practice={...score,rules_version:0}
const mixed=[{...score,rules_version:1,points:99000},score,current,practice]
assert.deepEqual(scoreRows(mixed,rulesVersion),[current])
assert.deepEqual(scoreRows(mixed,0),[practice])
assert.equal(shareURL('https://example.github.io/ride-the-dip/index.html?code=drop#ignore'),'https://example.github.io/ride-the-dip/')
assert.equal(shareURL('https://ridethedip.com/index.html?code=drop#ignore'),'https://ridethedip.com/')
assert.equal(shareURL('file:///index.html'),null)
assert.equal(shareURL('http://127.0.0.1:4173/'),null)
console.log('Course, score validation and share links passed')

const original=globalThis.fetch,clock=Date.now
const rows=prices.map(([t,p])=>[t-300,0,0,0,p])
const history=blocks.concat([[blocks.at(-1)[0]-1,end-86500,'Unknown','0'.repeat(64)]])
let fallback=false,missing=false,calls=0
try{
 Date.now=()=>end*1000
 globalThis.fetch=async(url,opts)=>{
  assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store')
  const u=new URL(url)
  if(u.host==='api.exchange.coinbase.com')return Response.json(fallback?[]:rows.slice().reverse())
  if(u.host==='api.kraken.com')return Response.json({result:{XXBTZUSD:rows}})
  assert.equal(u.host,'mempool.space')
  const h=Number(u.pathname.split('/').at(-1))||history[0][0]
  const start=history[0][0]-h
  calls++
  const page=history.slice(start,start+15).map(([height,timestamp,name,id])=>({height,timestamp,id,extras:{pool:{name}}}))
  if(missing&&start===0)page[1].height-=3
  return Response.json(page)
 }
 const cold=await loadSnapshot({blocks:[]})
 assert.deepEqual(cold.blocks,blocks)
 assert.equal(cold.prices.at(-1)[1],prices.at(-1)[1])
 const initialRequests=calls
 calls=0;fallback=true
 const warm=await loadSnapshot(seed)
 assert.deepEqual(warm,cold)
 assert.ok(calls<initialRequests)
 console.log('Fresh and cached histories agree, block requests',initialRequests,'to',calls)
 const next=[blocks[0][0]+1,end,'New pool','a'.repeat(64)]
 history.unshift(next)
 const advanced=await loadSnapshot(warm)
 assert.deepEqual(advanced.blocks,[next,...blocks])
 assert.deepEqual(warm.blocks,blocks,'An ongoing ride must not change under the rider')
 history[0]=[next[0],end,'Replacement pool','b'.repeat(64)]
 const replaced=await loadSnapshot(advanced)
 assert.deepEqual(replaced.blocks,[history[0],...blocks])
 console.log('New blocks, updated miner attribution and previous ride isolation passed')
 missing=true
 await assert.rejects(loadSnapshot(seed),/Incomplete block data/)
 // Fail a slow page deterministically without waiting for a real provider.
 const setTimer=globalThis.setTimeout
 const scheduled=[]
 try{
  globalThis.setTimeout=(fn,ms)=>{scheduled.push(ms);if(ms===25500)queueMicrotask(fn);return 0}
  globalThis.fetch=async(url,{signal})=>{
   if(url.includes('coinbase.com'))return Response.json(rows.slice().reverse())
   return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))
  }
  await assert.rejects(loadSnapshot(seed,{scheduled:true}),/mempool.space timed out after 25500 ms/)
  assert.deepEqual(scheduled,[90000,19500,25500])
 }finally{globalThis.setTimeout=setTimer}
 globalThis.fetch=async()=>new Response('x'.repeat(1024*1024+1))
 await assert.rejects(loadSnapshot(seed),/too large/)
}finally{Date.now=clock;globalThis.fetch=original}

// Forks can serve the same build from a project path without a custom domain.
const files=readdirSync('docs',{withFileTypes:true})
assert.ok(files.every(e=>e.isFile()||e.name==='assets'&&e.isDirectory()))
const names=files.map(entry=>entry.name)
const fixed=names.filter(name=>name!=='CNAME'&&!/^(app|part)-[A-Z0-9]{8}\.js$/.test(name))
assert.deepEqual(fixed.sort(),['.nojekyll','assets','index.html','offline.html','ride-the-dip.png'])
const assets=readdirSync('docs/assets',{withFileTypes:true})
assert.equal(assets.length,7)
assert.ok(assets.every(a=>a.isFile()&&/^(?:font-[0-9a-f]{16}\.woff2|\w+-[A-Z0-9]{8}\.(?:jpg|webp))$/.test(a.name)))
const image=readFileSync('docs/ride-the-dip.png')
assert.equal(image.readUInt32BE(16),1200)
assert.equal(image.readUInt32BE(20),630)
if(names.includes('CNAME')){
 const domain=readFileSync('docs/CNAME','utf8').trim()
 assert.ok(domain.length<=253 && domain.includes('.') && domain.split('.').every(label=>
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)
 ),'CNAME must contain one hostname without a protocol, port or path')
}
const digest=content=>'sha256-'+createHash('sha256').update(content).digest('base64')
for(const name of ['index','offline']){
 const page=readFileSync('docs/'+name+'.html','utf8')
 assert.ok(page.includes(readFileSync('LICENSE','utf8').replace(/\r\n?/g,'\n')),'Missing project license')
 const policy=page.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]
 assert.ok(policy&&page.indexOf(policy)<page.indexOf('<style>'))
 assert.doesNotMatch(policy,/unsafe-inline|unsafe-eval/)
 assert.doesNotMatch(page,/\sstyle="|data-shared-board="yes"|\/(?:Users|home)\/[^/\s]+\//)
 assert.ok(policy.includes("'"+digest(page.split('<style>')[1].split('</style>')[0])+"'"))
 assert.match(page,/twitter:card" content="summary_large_image"/)
 assert.match(page,/og:image" content="https:\/\/ridethedip.com\/ride-the-dip.png"/)
 if(name==='offline'){
  assert.ok(policy.includes("'"+digest(page.split('<script>')[1].split('</script>')[0])+"'"))
  assert.doesNotMatch(page,/<script[^>]*src=|url\(assets\//)
 }else{
  const map=page.split('<script type="importmap">')[1].split('</script>')[0]
  assert.ok(policy.includes("'"+digest(map)+"'"))
  const [,entry,hash]=page.match(/type="module" src="([^"]+)" integrity="([^"]+)"/)
  assert.equal(hash,digest(readFileSync('docs/'+entry)))
  const {integrity}=JSON.parse(map)
  for(const file of names.filter(n=>n.endsWith('.js'))){
   assert.equal(integrity['./'+file],digest(readFileSync('docs/'+file)))
  }
  assert.ok(page.length<70000)
  assert.ok(readFileSync('docs/'+entry,'utf8').includes('import('))
 }
}
console.log('Pages assets, integrity hashes, social card and offline game passed')
