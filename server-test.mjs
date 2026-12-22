import {makeServer} from './server.mjs'
import assert from 'node:assert/strict'
let origin,root
const run={id:'1'.repeat(32),version:2,hops:33,flips:0,coins:0,escaped:0,altHits:0,pedHits:0,lost:0,handle:'test_rider',points:10900,time:153.2,end:Math.floor(Date.now()/1000)-3600,passed:119,total:134}
run.courseId='btc-'+run.end
const post=(item,cookie='')=>fetch(root+'scores',{method:'POST',body:JSON.stringify(item),headers:{'Content-Type':'application/json',origin,cookie}})
for(const auth of [false,true]){
 const port=auth?48813:48812;origin='http://127.0.0.1:'+port;root=origin+'/ride-api/'
 const request=async(url,options)=>{
  if(url.endsWith('token')){
   assert.equal(options.body.get('code'),'mock')
   assert.ok(options.body.get('code_verifier').length>=43)
   return Response.json({access_token:'test'})
  }
  assert.equal(options.headers.Authorization,'Bearer test')
  return Response.json({data:{username:'example_user'}})
 }
 const http=makeServer({store:':memory:',origin,request,client:auth?'test':'',secret:auth?'testsecret':''})
 await new Promise(resolve=>http.listen(port,'127.0.0.1',resolve))
 try{
  const home=await fetch(origin)
  assert.equal(home.status,200)
  assert.match(home.headers.get('content-security-policy'),/frame-ancestors 'none'/)
  assert.match(await home.text(),/data-shared-board="yes"/)
  assert.equal((await fetch(root+'scores',{method:'POST',headers:{origin:'https://example.org','Content-Type':'application/json'},body:'{}'})).status,403)
  assert.equal((await post({payload:'x'.repeat(2048)})).status,413)
  assert.equal((await fetch(origin+'/scores.sqlite')).status,404)
  let cookie=''
  if(auth){
   assert.equal((await post(run)).status,401)
   const flow=await fetch(root+'login',{redirect:'manual'})
   const link=new URL(flow.headers.get('location'));assert.equal(link.hostname,'x.com')
   assert.equal(link.searchParams.get('code_challenge_method'),'S256')
   const callback=await fetch(root+'callback?code=mock&state='+link.searchParams.get('state'),{headers:{cookie:flow.headers.get('set-cookie').split(';')[0]}})
   assert.equal(callback.status,200)
   assert.match(callback.headers.get('content-security-policy'),/script-src 'sha256-/)
   assert.match(callback.headers.get('set-cookie'),/HttpOnly/)
   const secondTry=await fetch(root+'callback?code=mock&state='+link.searchParams.get('state'),{headers:{cookie:flow.headers.get('set-cookie').split(';')[0]}})
   assert.equal(secondTry.status,400)
   cookie=callback.headers.getSetCookie()[1].split(';')[0]
  }
  assert.equal((await post({...run,points:-10},cookie)).status,400)
  assert.equal((await post(run,cookie)).status,201)
  assert.equal((await post(run,cookie)).status,409)
  assert.equal((await post({...run,id:'2'.repeat(32),time:150},cookie)).status,201)
  const board=await (await fetch(root+'scores')).json()
  assert.equal(board.scores[0].time,150)
  assert.equal(board.scores[0].handle,auth?'example_user':'test_rider')
  console.log(auth?'Simulated X registration passed':'Guest scoreboard passed')
 }finally{await new Promise(resolve=>http.close(resolve))}
}
