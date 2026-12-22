// Cold-start recovery. Only insert a verified course if the scheduled job
// has not already published a recent one. Never overwrite a ride or snapshot.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {loadSnapshot,validSnapshot} from '../feeds.js'
import {course} from '../course.js'

export function seedSQL(data,now=Math.floor(Date.now()/1000)){
 if(!validSnapshot(data,now)||data.end<now-300||data.end>now)throw Error('Expected a fresh 24-hour course')
 const route=course(data)
 if(!Number.isFinite(route.trailLength)||route.values.length!==289||route.obstacles.length!==data.blocks.length)
  throw Error('Unplayable course')
 // Wrangler CLI has no parameter binding. Only numeric and hex literals
 // enter the statement, including when a pool name contains punctuation.
 const hex=Buffer.from(JSON.stringify(data)).toString('hex')
 // A laptop may run ahead of the D1 clock. Keep the same two-minute
 // tolerance as validSnapshot. The local check still rejects future feeds.
 return `INSERT INTO courses(end,total,snapshot)
 SELECT ${data.end},${data.blocks.length},CAST(X'${hex}' AS TEXT)
 WHERE ${data.end} BETWEEN unixepoch()-300 AND unixepoch()+120
 AND NOT EXISTS (SELECT 1 FROM courses WHERE end>=unixepoch()-600) RETURNING end`
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const mode=process.argv[2]
 if(!['--local','--remote'].includes(mode)||process.argv.length!==3)throw Error('Specify --local or --remote')
 const config=mode==='--remote'?'wrangler.deploy.json':'wrangler.json'
 const binding=JSON.parse(readFileSync(new URL(config,import.meta.url),'utf8')).d1_databases[0]
 if(binding.binding!=='DB'||binding.database_name!=='ride-the-dip-scores')throw Error('Wrong D1 binding')
 const data=await loadSnapshot({blocks:[]},{scheduled:true})
 const sql=seedSQL(data)
 console.log('Validated course',new Date(data.end*1000).toISOString(),data.blocks.length,'blocks up to',data.blocks[0][0])
 const output=execFileSync('npx',['--yes','wrangler@4.176.2','d1','execute','DB',mode,'--config',config,'--json','--command',sql],{
  cwd:fileURLToPath(new URL('.',import.meta.url)),encoding:'utf8',stdio:['ignore','pipe','inherit'],
  env:{...process.env,WRANGLER_HIDE_BANNER:'true',WRANGLER_SEND_METRICS:'false'}
 })
 const [result]=JSON.parse(output)
 if(!result?.success)throw Error('Course insert failed')
 if(result.results?.length||result.meta?.changes)console.log('Course inserted')
 else console.log('No insert. A course is already recent or the clocks differ by more than the allowed window.')
}
