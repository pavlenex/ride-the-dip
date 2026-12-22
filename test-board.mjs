// The browser only talks to a mocked Worker or an explicitly selected local D1 instance.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import worker from './worker/index.js'
import {fixture,snapshot} from './worker/fixture.mjs'
import {refresh} from './worker/courses.js'

const local=process.argv.includes('--local-worker')
const origin='http://127.0.0.1:8793'
const api='http://127.0.0.1:8794'
const {env,db}=fixture(origin)
const data=snapshot(Math.floor(Date.now()/1000)-300)
await refresh(env.DB,async()=>data)
const code=(await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
 import {showDialog,protectFinish} from './dialogs.js'
 import {scoreboard} from './scores.js'
 import {course,update,initial} from './course.js'
 const modal=document.getElementById('modal')
 document.getElementById('dismiss').onclick=()=>modal.close()
 const board=scoreboard({show:showDialog,formatTime:t=>t+' s'})
 let c
 window.start=async()=>{
  c=course(await update(initial(),board.origin))
  board.start(c)
 }
 window.finish=(coins=3)=>{board.finish({score:12050+coins*100,time:149.45,passed:97,next:c.obstacles.length,coins,flips:0,hops:48,
   lost:0,altHits:0,pedHits:0,hits:8,top:56,escape:0},c);protectFinish(modal)}
 window.showBoard=()=>board.open()
`}})).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',headless:true})
const html=`<meta name="score-api" content="${api}"><body><dialog id="modal"><button id="dismiss">Close</button><div id="inside"></div></dialog><script>${code}</script>`
const site=createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html)})
let fail=0,failedStart=0
try{
 if(local)await new Promise((resolve,reject)=>site.once('error',reject).listen(8793,'127.0.0.1',resolve))
 const makeTab=async()=>{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e))
  if(!local)await page.route(origin+'/',r=>r.fulfill({contentType:'text/html',body:html}))
  if(!local)await page.route(api+'/ride-api/**',async r=>{
   const req=r.request(),post=req.method()==='POST'
   if(post&&req.url().endsWith('/start')&&failedStart){
    return r.fulfill({status:failedStart,json:{},headers:{'Access-Control-Allow-Origin':origin}})
   }
   if(post&&req.url().endsWith('/scores')&&fail&&!req.postDataJSON().unranked){
    return r.fulfill({status:fail,json:{},headers:{'Access-Control-Allow-Origin':origin}})
   }
   const clock=Date.now
   // Only move the mock clock for issuance so a test race needn't take minutes.
   if(req.url().endsWith('/start'))Date.now=()=>clock()-160000
   let res
   try{res=await worker.fetch(new Request(req.url(),{method:req.method(),headers:{Origin:origin,'Content-Type':'application/json'},body:req.postData()}),env)}
   finally{Date.now=clock}
   await r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()})
  })
  await page.goto(origin)
  return page
 }
 const finish=async (page,coins=3)=>{
  await page.evaluate(()=>window.start())
  if(local)await page.waitForTimeout(151000)
  await page.evaluate(n=>window.finish(n),coins)
 }
 const rider=await makeTab()
 await finish(rider)
 assert.equal(await rider.evaluate(()=>document.activeElement.tagName),'H2')
 await rider.keyboard.press('Space')
 await rider.waitForSelector('#handle')
 assert.ok(await rider.locator('dialog[open]').count())
 assert.match(await rider.innerText('#notice'),/Saved as Rider/)
 assert.match(await rider.innerText('#placement'),/rank  ?#\d/)
 const other=await makeTab()
 await other.evaluate(()=>window.showBoard())
 await other.waitForSelector('.scoreLine strong')
 assert.equal(await other.innerText('.scoreLine strong >> nth=0'),'12,350')
 const count=await other.locator('#rankList .scoreLine').count()
 await rider.fill('#handle','@test_rider')
 await rider.click('#post')
 await rider.waitForFunction(()=>document.querySelector('#notice').textContent.includes('@test_rider'))
 if(!local){
  await finish(rider)
  await rider.waitForSelector('#handle')
  assert.equal(await rider.inputValue('#handle'),'test_rider')
  assert.match(await rider.innerText('#notice'),/Saved as Rider/)
 }
 await rider.evaluate(()=>localStorage.clear())
 await rider.close()
 await other.reload()
 await other.evaluate(()=>window.showBoard())
 await other.getByText('@test_rider',{exact:false}).first().waitFor()
 assert.equal(await other.locator('#rankList a').count(),0)
 const total=count+(local?0:1)
 assert.equal(await other.locator('#rankList .scoreLine').count(),total)
 await other.click('[data-period=today]')
 await other.waitForSelector('#rankList strong')
 assert.equal(await other.locator('#rankList .scoreLine').count(),total)
 console.log('Anonymous finish, rank, handle consent, storage clear, second browser, Today and plain text passed')
 if(!local){
  fail=503
  await finish(other)
  await other.waitForSelector('#register button')
  assert.match(await other.innerText('#notice'),/Queued for retry/)
  await finish(other)
  await other.waitForSelector('#register button')
  const pending=()=>other.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('pending:')).length)
  assert.equal(await pending(),2)
  fail=0
  await other.reload()
  await other.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.includes('pending:')))
  await other.evaluate(()=>window.showBoard())
  await other.waitForSelector('#rankList strong')
  assert.equal(await other.locator('#rankList .scoreLine').count(),total+2)
  console.log('Two failed runs persisted across another ride and reload and retried once')
  fail=422
  await finish(other,10)
  await other.waitForFunction(()=>document.querySelector('#notice')?.textContent.includes('in Unranked'))
  assert.equal(await pending(),0)
  assert.match(await other.innerText('#pointBest'),/13,050/)
  assert.equal(await other.locator('#placement').isVisible(),false)
  await other.click('#showStandings')
  await other.waitForSelector('#rankList strong')
  assert.equal(await other.innerText('#rankList strong'),'13,050')
  await other.click('[data-period=all]')
  await other.waitForFunction(()=>document.querySelector('#rankList strong')?.textContent==='12,350')
  fail=0;failedStart=410
  await finish(other,1)
  await other.waitForFunction(()=>document.querySelector('#notice')?.textContent.includes('in Unranked'))
  assert.match(await other.innerText('#pointBest'),/13,050/)
  await other.evaluate(()=>localStorage.removeItem('br3:/:highScore'))
  await other.reload()
  failedStart=0
  await finish(other,2)
  await other.waitForSelector('#handle')
  assert.match(await other.innerText('#placement'),/rank/)
  assert.match(await other.innerText('#pointBest'),/13,050/)
  console.log('Unranked fallback for rejected or expired starts. Lower scores preserved the best in D1.')
 }
}finally{if(site.listening)site.close();await browser.close();db.close()}
