// Run explicitly from an authenticated machine. The Pages build never needs a Cloudflare token.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const cwd=fileURLToPath(new URL('.',import.meta.url))
const config=JSON.parse(readFileSync(new URL('wrangler.json',import.meta.url),'utf8'))
const deployed='wrangler.deploy.json'
function wrangler(args,json=false){
 const result=execFileSync('npx',['--yes','wrangler@4.176.2',...args],{
  cwd,encoding:'utf8',stdio:json?['inherit','pipe','inherit']:'inherit',
  env:{...process.env,WRANGLER_HIDE_BANNER:'true'}
 })
 if(json)return JSON.parse(result)
}
const db=config.d1_databases[0]
const find=()=>wrangler(['d1','list','--json'],true).find(row=>row.name===db.database_name)
let existing=find()
if(!existing){
 wrangler(['d1','create',db.database_name,'--no-update-config'])
 existing=find()
}
if(!existing?.uuid)throw Error('D1 did not return the database ID. Check your Cloudflare account and retry.')
db.database_id=existing.uuid
writeFileSync(new URL(deployed,import.meta.url),JSON.stringify(config,null,2)+'\n')
wrangler(['d1','migrations','apply',db.binding,'--remote','--config',deployed])
wrangler(['deploy','--config',deployed])
console.log('Set the GitHub Actions repository variable SCORE_API_ORIGIN to the HTTPS Worker origin printed above, then run Game checks on main.')
