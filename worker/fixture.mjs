import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import seed from '../course.json' with {type:'json'}

export function fixture(origin,legacy=false){
 const db=new DatabaseSync(':memory:')
 const folder=new URL('./migrations/',import.meta.url)
 for(const file of readdirSync(folder).filter(f=>f.endsWith('.sql')).sort()){
  db.exec(readFileSync(new URL(file,folder),'utf8'))
  if(legacy&&file.startsWith('0001'))db.exec("INSERT INTO runs VALUES ('old','private','',100,180,1231006505,2,100)")
 }
 const limit=()=>({success:true})
 const DB={prepare(sql){
  const stmt=db.prepare(sql)
  function bind(...args){
   return {bind,first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)}
  }
  return bind()
 }}
 const env={DB,SITE_ORIGIN:origin,WRITES:{limit},READS:{limit},STARTS:{limit}}
 return {db,env}
}
export function snapshot(end){
 const shift=seed.end-end
 return {end,prices:seed.prices.map(([t,p])=>[t-shift,p]),blocks:seed.blocks.map(([h,t,...b])=>[h,t-shift,...b])}
}
