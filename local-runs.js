import {get,save,storageScope} from './course.js'
import {maxAge,validRun} from './rules.js'
import {validHandle} from './score-data.js'

const prefix='br3:'+storageScope
// Bound storage even for a rider who plays every new 5-minute course.
export function recordBest(key,time){
 const history=get('bests',[])
 const rows=Array.isArray(history)?history.filter(r=>Array.isArray(r)&&typeof r[0]==='string'&&Number.isFinite(r[1])&&r[1]>0):[]
 const previous=rows.find(r=>r[0]===key)?.[1]
 const best=Math.min(time,previous||Infinity)
 save('bests',[[key,best],...rows.filter(r=>r[0]!==key).slice(0,19)])
 return best
}
export function outbox(origin){
 const pending=prefix+'pending:'+origin+':'
 const discard=id=>{try{localStorage.removeItem(pending+id)}catch{}}
 function queued(){
  const rows=[]
  try{
   for(let i=localStorage.length-1;i>=0;i--){
    const key=localStorage.key(i)
    if(!key?.startsWith(pending))continue
    let run
    try{run=JSON.parse(localStorage.getItem(key))}catch{}
    if(!validRun(run)||key!==pending+run.id||typeof run.ticket!=='string'||run.ticket.length!==44||
       run.handle!==''&&!validHandle(run.handle)||run.end<Date.now()/1000-maxAge){
     localStorage.removeItem(key);continue
    }
    rows.push(run)
   }
  }catch{}
  return rows.sort((a,b)=>a.issued-b.issued)
 }
 function keep(run){
  try{
   // The signed submission is single-use and expires. Remove it on acknowledgement.
   const saved=queued()
   if(saved.length>=10&&!saved.some(row=>row.id===run.id))return false
   localStorage.setItem(pending+run.id,JSON.stringify(run))
   return true
  }catch{return false}
 }
 return {queued,keep,discard}
}
export function clearLegacyTimes(){
 try{
  for(let i=localStorage.length-1;i>=0;i--){
   const key=localStorage.key(i)
   if(key?.startsWith(prefix+'timealtitude-'))localStorage.removeItem(key)
  }
 }catch{}
}
