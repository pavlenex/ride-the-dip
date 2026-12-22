// Exercise the real finish UI in isolated browser contexts. The optional local
// Wrangler path is deliberately fixed to loopback so tests never submit live runs.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import worker from './worker/index.js'

const local=process.argv.includes('--local-worker')
const origin='http://127.0.0.1:8793'
const api='http://127.0.0.1:8794'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('worker/migrations/0001_runs.sql','utf8'))
const limit=()=>({success:true})
const env={SITE_ORIGIN:origin,READS:{limit},WRITES:{limit},DB:{
 prepare(query){
  const sql=db.prepare(query)
  return {bind:(...args)=>({first:()=>sql.get(...args)}),all:()=>({results:sql.all()})}
 }
}}
const code=(await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
 import {scoreboard} from './scores.js'
 const board=scoreboard({show:html=>{document.body.innerHTML=html},formatTime:t=>t+' s'})
 window.finish=()=>board.finish({score:12350,time:179.45,passed:97,next:105,coins:2,flips:0,hits:8,top:56},
  {end:Math.floor(Date.now()/1000),key:'test',change:-2.5,drop:817})
 window.showBoard=()=>board.open()
`}})).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',headless:true})
const html=`<meta name="score-api" content="${api}"><body><script>${code}</script>`
const site=createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html)})
try{
 if(local)await new Promise((resolve,reject)=>site.once('error',reject).listen(8793,'127.0.0.1',resolve))
 const makeTab=async()=>{
  const page=await browser.newPage()
  if(!local)await page.route(origin+'/',r=>r.fulfill({contentType:'text/html',body:html}))
  if(!local)await page.route(api+'/ride-api/scores',async r=>{
   const req=r.request()
   const res=await worker.fetch(new Request(req.url(),{method:req.method(),headers:{Origin:origin,'Content-Type':'application/json'},body:req.postData()}),env)
   await r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()})
  })
  await page.goto(origin)
  return page
 }
 const rider=await makeTab()
 await rider.evaluate(()=>window.finish())
 await rider.waitForSelector('#handle')
 assert.match(await rider.innerText('#notice'),/Saved as Rider/)
 const other=await makeTab()
 await other.evaluate(()=>window.showBoard())
 await other.waitForSelector('.scoreLine strong')
 assert.equal(await other.innerText('.scoreLine strong >> nth=0'),'12,350')
 const count=await other.locator('#rankList .scoreLine').count()
 await rider.fill('#handle','@test_rider')
 await rider.click('#post')
 await rider.waitForFunction(()=>document.querySelector('#notice').textContent.includes('@test_rider'))
 await rider.evaluate(()=>localStorage.clear())
 await rider.close()
 await other.reload()
 await other.evaluate(()=>window.showBoard())
 await other.waitForSelector('#rankList a')
 assert.equal(await other.locator('#rankList a').first().innerText(),'@test_rider')
 assert.equal(await other.locator('#rankList .scoreLine').count(),count)
 console.log('Cross-browser anonymous finish, public claim, storage clear, reload and one score passed')
 if(!local){
  let offline=true
  await other.route(api+'/ride-api/scores',r=>offline?r.abort():r.fallback())
  await other.evaluate(()=>window.finish())
  await other.waitForSelector('#register button')
  assert.match(await other.innerText('#notice'),/not saved/)
  offline=false
  await other.click('#register button')
  await other.waitForSelector('#handle')
  await other.click('#showStandings')
  await other.waitForSelector('#rankList .latest')
  assert.equal(await other.locator('#rankList .scoreLine').count(),count+1)
  console.log('Failed submission, retry and current rank passed')
 }
}finally{if(site.listening)site.close();await browser.close();db.close()}
