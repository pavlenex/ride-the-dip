// Both back ends validate the same score breakdown. The browser never chooses
// the rules version or the number of blocks in a ranked Worker course.
export const rulesVersion=2
export const maxAge=24*3600
export const courseId=end=>'btc-'+end
export function stats(s){
 return {points:s.score,time:+s.time.toFixed(3),total:s.next,passed:s.passed,hops:s.hops,
  flips:s.flips,coins:s.coins,escaped:Number(s.escape===1),lost:s.lost,altHits:s.altHits,pedHits:s.pedHits}
}
export function coinLimit(total){
 let coins=0
 for(let i=0;i<total;i+=3)if(i%5!==2&&i%7!==4)coins+=3
 return coins
}
const count=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
export const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)
export function validSummary(s,now){
 return !!s&&validId(s.id)&&Number.isSafeInteger(s.end)&&s.end>=1231006505&&s.end<=now+120&&
  count(s.total,330)&&s.total>0&&count(s.passed,s.total)&&count(s.points,700000)&&s.points%50===0&&
  Number.isFinite(s.time)&&s.time<=3600&&s.time>=Math.max(3900,s.total*34+90)*.77/90
}
export function validBreakdown(s,now=Math.floor(Date.now()/1000)){
 if(!validSummary(s,now)||s.version!==rulesVersion||s.courseId!==courseId(s.end)||!count(s.hops,s.passed)||
    !count(s.flips,Math.min(s.hops,Math.floor(s.time)))||!count(s.coins,coinLimit(s.total))||
    !count(s.escaped,1)||!count(s.altHits,s.total)||!count(s.pedHits,s.total)||
    s.altHits+s.pedHits>Math.floor(s.total/2)||
    !count(s.lost,s.altHits*100+s.pedHits*250)||s.lost%50)return false
 return s.points===s.passed*50+s.hops*150+s.flips*400+s.coins*100+s.escaped*500-s.lost
}
export function validRun(s,now=Math.floor(Date.now()/1000)){
 return validBreakdown(s,now)&&s.end>=now-maxAge
}
