import {build} from 'esbuild'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const bytes=file=>fs.readFileSync(file).toString('base64')
const read=file=>fs.readFileSync(file,'utf8').replace(/\r\n?/g,'\n')
const hash=text=>"'sha256-"+createHash('sha256').update(text).digest('base64')+"'"
const scores=(process.env.SCORE_API_ORIGIN||'').trim().replace(/\/$/,'')
if(scores){
 assert.ok(/^(?:https:\/\/[a-z0-9.-]+|http:\/\/(?:localhost|127\.0\.0\.1))(?::[0-9]+)?$/i.test(scores)&&
  new URL(scores).origin===scores,'SCORE_API_ORIGIN must be an HTTPS origin, or use a local development port')
}
const fonts=['@fontsource/anton/files/anton-latin-400-normal','@fontsource/archivo-black/files/archivo-black-latin-400-normal','@fontsource-variable/inter/files/inter-latin-wght-normal']
const notices=['three','@fontsource/anton','@fontsource/archivo-black','@fontsource-variable/inter'].map(pkg=>read('node_modules/'+pkg+'/LICENSE'))
const legal=['Ride the Dip',read('LICENSE'),'The project license excludes the portrait photographs and third-party assets. The bundled library and font notices follow.',...notices].join('\n')
const bundled=await build({entryPoints:['main.js'],loader:{'.jpg':'dataurl','.webp':'dataurl'},bundle:true,write:false,format:'iife',minify:true,legalComments:'none',target:'es2020'})
const code=bundled.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
let css=read('style.css')
fonts.forEach((f,i)=>css=css.replace('FONT'+i,()=>bytes('node_modules/'+f+'.woff2')))
// Static hosts can serve this unchanged under any project path. Only the
// optional Node service opts in to same-origin API calls via its HTML marker.
const csp=[
 "default-src 'none'", "base-uri 'none'", "object-src 'none'", "form-action 'none'",
 'script-src '+hash(code), 'style-src '+hash(css), 'font-src data:', 'img-src data: blob:',
 "connect-src 'self' https://api.exchange.coinbase.com https://api.kraken.com https://mempool.space"+(scores?' '+scores:'')
].join('; ')
const html=read('page.html').replace('CSP_POLICY',csp).replace('SCORE_API_ORIGIN',scores).replace('/*STYLE*/',()=>css).replace('/*BUNDLE*/',()=>code).replace('<!--LICENSE-->','<!--\n'+legal+'\n-->')
assert.ok(html.includes('content="'+csp+'"')&&html.includes('<script>'+code+'</script>'))
assert.ok(!html.includes('data-shared-board="yes"')&&!html.includes('window.readyToTest'))
assert.equal(html.match(/data:image\/(jpeg|webp);base64,/g)?.length,4)
assert.equal(html.match(/<script\b/gi)?.length,1)
const compressed=gzipSync(html,{level:9}).length
assert.ok(compressed<425*1024,'Static build exceeded 425 KiB compressed')
if(process.argv.includes('--check')){
 assert.ok(fs.existsSync('docs/index.html')&&read('docs/index.html')===html,'Run npm run build to refresh docs/index.html')
 assert.ok(fs.existsSync('docs/.nojekyll'))
}else{
 fs.mkdirSync('docs',{recursive:true})
 fs.writeFileSync('docs/index.html',html)
 fs.writeFileSync('docs/.nojekyll','')
}
console.log('Game build',Buffer.byteLength(html),'bytes,',compressed,'bytes gzipped')
