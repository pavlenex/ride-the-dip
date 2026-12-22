import path from 'node:path'
import {build} from 'esbuild'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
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
const common={entryPoints:['main.js'],bundle:true,write:false,minify:true,legalComments:'none',target:'es2020'}
const files=new Map()
const emit=(name,contents)=>files.set(name,Buffer.from(contents))
const offline=await build({...common,format:'iife',loader:{'.jpg':'dataurl','.webp':'dataurl'}})
const web=await build({...common,format:'esm',splitting:true,outdir:'docs',entryNames:'app-[hash]',
 chunkNames:'part-[hash]',assetNames:'assets/[name]-[hash]',loader:{'.jpg':'file','.webp':'file'}})
for(const file of web.outputFiles)emit(path.relative('docs',file.path).split(path.sep).join('/'),file.contents)
const entry=[...files.keys()].find(name=>name.startsWith('app-'))
const code=offline.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const size=data=>gzipSync(data,{level:9}).length

for(const single of [true,false]){
 let css=read('style.css')
 fonts.forEach((name,i)=>{
  const font=fs.readFileSync('node_modules/'+name+'.woff2')
  const file='assets/font-'+createHash('sha256').update(font).digest('hex').slice(0,16)+'.woff2'
  if(!single)emit(file,font)
  css=css.replace('data:font/woff2;base64,FONT'+i,()=>single?'data:font/woff2;base64,'+font.toString('base64'):file)
 })
 const digest=hash(single?code:files.get(entry))
 const integrity=Object.fromEntries([...files].filter(([name])=>name.endsWith('.js')).map(([name,bytes])=>['./'+name,hash(bytes).slice(1,-1)]))
 const imports=JSON.stringify({integrity})
 const csp=[
  "default-src 'none'", "base-uri 'none'", "object-src 'none'", "form-action 'none'",
  'script-src '+(single?digest:"'self' "+hash(imports)),'style-src '+hash(css),
  single?'font-src data:':"font-src 'self'", single?'img-src data: blob:':"img-src 'self' data: blob:",
  "connect-src 'self' https://api.exchange.coinbase.com https://api.kraken.com https://mempool.space"+(!single&&scores?' '+scores:'')
 ].join('; ')
 const script=single?'<script>'+code+'</script>':
  '<script type="importmap">'+imports+'</script><script type="module" src="'+entry+'" integrity="'+digest.slice(1,-1)+'"></script>'
 const html=read('page.html').replace('CSP_POLICY',csp).replace('SCORE_API_ORIGIN',single?'':scores)
  .replace('/*STYLE*/',()=>css).replace('<script>/*BUNDLE*/</script>',()=>script).replace('<!--LICENSE-->',()=> '<!--\n'+legal+'\n-->')
 assert.ok(html.includes(script)&&html.includes('content="'+csp+'"'))
 assert.ok(!html.includes('data-shared-board="yes"')&&!html.includes('window.readyToTest'))
 assert.equal(html.match(/data:image\/(jpeg|webp);base64,/g)?.length||0,single?4:0)
 assert.equal(html.match(/<script\b/gi)?.length,single?1:2)
 if(single)assert.ok(size(html)<425*1024,'Offline build exceeded 425 KiB compressed')
 emit(single?'offline.html':'index.html',html)
}
emit('.nojekyll','')
const check=process.argv.includes('--check')
for(const [name,bytes] of files){
 const dest=path.join('docs',name)
 if(check){
  assert.ok(fs.existsSync(dest)&&bytes.equals(fs.readFileSync(dest)),'Rebuild '+dest+' with npm run build')
 }else{
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.writeFileSync(dest,bytes)
 }
}
// Never ship obsolete generated chunks. Leave all other project files alone.
for(const dir of ['','assets/']){
 for(const file of fs.readdirSync('docs/'+dir)){
  const key=dir+file
  if(!files.has(key)&&/^(?:(?:app|part)-[A-Z0-9]{8}\.js|assets\/(?:font-[0-9a-f]{16}\.woff2|\w+-[A-Z0-9]{8}\.(?:webp|jpg)))$/.test(key)){
   assert.ok(!check,'Stale generated file '+key)
   fs.unlinkSync('docs/'+key)
  }
 }
}
console.log('Gzipped HTML:',size(files.get('index.html')),'bytes online,',size(files.get('offline.html')),'bytes offline')
