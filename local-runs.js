import {get,save,storageScope} from './course.js'
import {validBreakdown,validId} from './rules.js'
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
// Record points before any network call, separately from per-course times.
export function recordPoints(points=0){
 const stored=get('highScore',0)
 const best=Math.max(Number.isSafeInteger(stored)&&stored>=0&&stored<=700000?stored:0,points)
 if(best!==stored)save('highScore',best)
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
    if(!validBreakdown(run)||key!==pending+run.id||run.handle!==''&&!validHandle(run.handle)||
       (run.unranked===true?!validId(run.rider):typeof run.ticket!=='string'||run.ticket.length!==44)){
     localStorage.removeItem(key);continue
    }
    rows.push(run)
   }
  }catch{}
  return rows.sort((a,b)=>(a.issued??a.end)-(b.issued??b.end))
 }
 function keep(run){
  try{
   // Keep the highest pending run even if the ten retry slots fill up.
   const saved=queued()
   let lowest
   if(saved.length>=10&&!saved.some(row=>row.id===run.id)){
    lowest=saved.reduce((a,b)=>a.points<=b.points?a:b)
    if(run.points<=lowest.points)return false
   }
   localStorage.setItem(pending+run.id,JSON.stringify(run))
   if(lowest)discard(lowest.id)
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
