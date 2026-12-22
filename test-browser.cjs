const {chromium}=require('playwright')
const path=require('path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const html=path.resolve('docs/index.html')
// Simulate both Pages hosts locally. All HTTP responses are intercepted.
const custom='https://ridethedip.com/'
const project='https://example.github.io/ride-the-dip/'
const endpoint=(process.env.SCORE_API_ORIGIN||'').trim().replace(/\/$/,'')
const mobile={width:390,height:844},desktop={width:1280,height:720}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const errors=[],requests=[]
 try{
 const setup=async page=>{
  page.setDefaultTimeout(120000)
  page.on('pageerror',e=>{errors.push(e.message);console.log('Error',e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
  await page.addInitScript(()=>{
   window.csp=[]
   addEventListener('securitypolicyviolation',e=>window.csp.push([e.violatedDirective,e.blockedURI]))
   if(location.protocol==='https:'){
    localStorage.setItem('br3:/ride-the-dip/:saved',JSON.stringify({end:99999999999,blocks:[[1]],prices:[null]}))
    localStorage.setItem('br3:/ride-the-dip/:ridesV1',JSON.stringify([null,{},false]))
   }
  })
  await page.route(/^https?:\/\//,r=>{
   const u=r.request().url()
   requests.push(u)
   if(u===project||u===custom)return r.fulfill({path:html,contentType:'text/html'})
   for(const base of [custom,project]){
    if(!u.startsWith(base))continue
    const rel=u.slice(base.length)
    if(/^(?:(?:app|part)-[A-Z0-9]+\.js|assets\/[a-z0-9_-]+\.(?:woff2|webp|jpg))$/i.test(rel)){
     return r.fulfill({path:path.resolve('docs',rel)})
    }
   }
   if(endpoint&&u===endpoint+'/ride-api/scores')return r.fulfill({json:{scores:[]},headers:{'access-control-allow-origin':'*'}})
   return r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:'[]'})
  })
 }
 const page=await browser.newPage({viewport:desktop});await setup(page)
 await page.goto(custom)
 await page.waitForSelector('#play:enabled',{timeout:25000})
 assert.deepEqual(await page.locator('footer a').evaluateAll(links=>links.map(a=>a.href)),
  ['https://github.com/pavlenex/ride-the-dip','https://x.com/pavlenex'])
 assert.deepEqual(await page.evaluate(()=>window.csp),[])
 console.log('Custom domain launch passed with intercepted network')
 await page.goto(project)
 await page.waitForSelector('#play:enabled',{timeout:25000})
 await page.waitForFunction(()=>document.querySelector('#chartRider').style.transform.length>0)
 console.log('Initial',await page.innerText('#price'),await page.evaluate(()=>window.csp))
 assert.equal(await page.locator('#forecast span').innerText(),'Rain')
 for(const link of await page.locator('footer a').all()){
  await link.focus()
  const handled=await link.evaluate(a=>!a.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true,cancelable:true})))
  assert.equal(handled,false)
  assert.ok(await page.locator('body.menu').count())
 }
 await page.evaluate(()=>{
  for(const key of ['ctrlKey','altKey','metaKey']){
   for(const code of ['KeyM','KeyF'])document.body.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true,[key]:true}))
  }
 })
 assert.equal(await page.getAttribute('#sound','aria-pressed'),'true')
 await page.click('#board')
 await page.waitForFunction(()=>document.querySelector('#rankList').textContent!=='Loading…')
 assert.match(await page.innerText('#rankList'),endpoint?/No rides yet/:/unavailable/)
 await page.click('#return');await page.click('#settings');await page.click('#details')
 assert.equal(await page.locator('#ledger a').count(),134)
 await page.click('#dismiss');await page.click('#settings')
 assert.equal(await page.locator('#faces, #faceList, input[type=file]').count(),0)
 await page.click('#hideOptions');await page.click('#play')
 await page.waitForSelector('body.race #tips')
 await page.keyboard.down('w');await page.keyboard.press('Space');await page.waitForTimeout(450)
 await page.keyboard.up('w')
 await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>40)
 await page.keyboard.press('Escape');await page.waitForSelector('#resume')
 const extension=await page.evaluate(()=>{
  const gl=document.querySelector('#view').getContext('webgl2')
  window.ext=gl.getExtension('WEBGL_lose_context')
  window.ext?.loseContext()
  return !!window.ext
 })
 if(extension){
  await page.waitForFunction(()=>document.querySelector('#view').getContext('webgl2').isContextLost())
  await page.waitForTimeout(300)
  await page.evaluate(()=>window.ext.restoreContext())
  await page.waitForFunction(()=>!document.querySelector('#view').getContext('webgl2').isContextLost())
 }
 await page.click('#resume')
 const pausedTime=await page.innerText('#time')
 await page.waitForTimeout(700)
 assert.match(await page.innerText('#countdown'),/^[123]$/)
 assert.equal(await page.innerText('#time'),pausedTime)
 await page.waitForFunction(()=>document.querySelector('#countdown').textContent==='')
 await page.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR',bubbles:true,metaKey:true})))
 assert.ok(await page.locator('body.race').count())
 await page.keyboard.press('Escape');await page.click('#back')
 await page.waitForSelector('body.menu #play')
 assert.deepEqual(await page.evaluate(()=>window.csp),[])
 console.log('Static project, fallback data, fixed cast, race, pause, return, GPU restore',extension)
 if(endpoint)assert.ok(!requests.some(s=>s.includes('mempool.space')))
 const webRequests=requests.length
 await page.close()
 const phone=await browser.newPage({hasTouch:true,isMobile:true,viewport:mobile});await setup(phone)
 await phone.goto(pathToFileURL(path.resolve('docs/offline.html')).href)
 await phone.waitForSelector('#play:enabled')
 await phone.tap('#play');await phone.tap('#skip')
 await phone.waitForSelector('body.race #tips')
 assert.ok(await phone.locator('.touchGuide').isVisible())
 assert.equal(await phone.locator('#touch button').count(),3)
 const client=await phone.context().newCDPSession(phone)
 const send=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints})
 // Chrome may deliver pointer changes on the frame after the CDP call.
 const expectSide=side=>phone.waitForSelector(side?'#steer[data-side="'+side+'"]':'#steer:not([data-side])',{timeout:5000})
 const left={id:1,x:60,y:420},right={...left,x:125}
 const boost=await phone.locator('[data-k="KeyW"]').boundingBox()
 const thumb={id:2,x:boost.x+boost.width/2,y:boost.y+boost.height/2}
 await send('touchStart',left)
 await expectSide('left')
 await send('touchStart',left,thumb)
 await phone.waitForSelector('[data-k="KeyW"].pressed',{timeout:5000})
 await expectSide('left')
 // Drag and reverse without crossing the screen centre.
 await send('touchMove',right,thumb)
 await expectSide('right')
 await send('touchMove',left,thumb)
 await expectSide('left')
 await send('touchCancel')
 await expectSide(null)
 await phone.waitForSelector('#touch .pressed',{state:'detached',timeout:5000})
 await send('touchStart',left)
 await expectSide('left')
 await send('touchMove',{...left,y:345})
 await expectSide(null)
 await send('touchEnd')
 await phone.tap('[data-k="Space"]')
 await phone.tap('#pauseBtn')
 assert.match(await phone.innerText('#inside'),/Tap the left or right half/)
 assert.match(await phone.innerText('#inside'),/Swipe up to jump/)
 await phone.setViewportSize({width:844,height:390})
 await phone.tap('#again')
 await phone.waitForSelector('body.race #steer')
 await send('touchStart',{x:350,y:240,id:1})
 await expectSide('left')
 await send('touchEnd')
 await expectSide(null)
 await phone.tap('#pauseBtn')
 await phone.tap('#back')
 assert.deepEqual(await phone.evaluate(()=>window.csp),[])
 assert.ok(!requests.slice(webRequests).some(u=>u.includes('ride-api')))
 const calls=requests.slice(0,webRequests).filter(s=>s.includes('ride-api'))
 if(endpoint){
  assert.ok(calls.includes(endpoint+'/ride-api/scores'))
  assert.ok(calls.includes(endpoint+'/ride-api/course'))
  assert.ok(calls.includes(endpoint+'/ride-api/start'))
 }else assert.deepEqual(calls,[])
 assert.deepEqual(errors,[])
 console.log('Phone file launch, portrait and landscape steering, same-side drag, multi-touch boost, cancel, swipe, jump, restart, pause, return. No CSP or API errors.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
