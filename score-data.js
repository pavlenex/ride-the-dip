export const validHandle=h=>typeof h==='string'&&/^[A-Za-z0-9_]{1,15}$/.test(h)
export function scoreRows(raw,version){
 if(!Array.isArray(raw))return []
 return raw.slice(0,200).filter(r=>r&&(version===undefined||r.rules_version===version)&&typeof r.id==='string'&&r.id.length<=64&&
  (r.handle===''||validHandle(r.handle))&&Number.isInteger(r.end)&&
  r.end>=1231006505&&r.end<1e11&&Number.isFinite(r.time)&&r.time>0&&r.time<86400&&
  Number.isInteger(r.points)&&r.points>=0&&r.points<=700000)
}
export function shareURL(href){
 const page=new URL(href)
 if(page.protocol!=='https:'||['localhost','127.0.0.1','[::1]'].includes(page.hostname))return null
 // Preserve the project path and drop URL parameters, fragments and credentials.
 return page.origin+page.pathname.replace(/\/index\.html$/i,'/')
}
export const formatTime=t=>{const cs=Math.round(t*100);return Math.floor(cs/6000)+':'+(cs%6000/100).toFixed(2).padStart(5,'0')}
