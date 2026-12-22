// Treat saved courses and remote responses as untrusted. A bad refresh never
// replaces the last playable snapshot or gets mixed into a ride in progress.
const unix=t=>Number.isSafeInteger(t)&&t>=1231006505
const price=p=>Number.isFinite(p)&&p>0&&p<1e10
function validPrices(rows,end){
 return Array.isArray(rows)&&rows.length>=288&&rows.length<=400&&
  rows.every((r,i)=>Array.isArray(r)&&r.length===2&&unix(r[0])&&price(r[1])&&
   (!i||r[0]>rows[i-1][0]&&r[0]-rows[i-1][0]<=900))&&
  rows[0][0]<=end-86000&&rows.at(-1)[0]>=end-900&&rows.at(-1)[0]<=end
}
function validBlock(b){
 return Array.isArray(b)&&b.length===4&&Number.isSafeInteger(b[0])&&b[0]>0&&unix(b[1])&&
  typeof b[2]==='string'&&b[2].length>0&&b[2].length<=80&&!/[\u0000-\u001f\u007f]/.test(b[2])&&
  typeof b[3]==='string'&&/^[a-f0-9]{64}$/.test(b[3])
}
export function validSnapshot(data,now=Math.floor(Date.now()/1000)){
 if(!data||!unix(data.end)||data.end>now+120||!validPrices(data.prices,data.end))return false
 const {blocks,end}=data
 return Array.isArray(blocks)&&blocks.length>0&&blocks.length<=330&&
  blocks.every((b,i)=>validBlock(b)&&b[1]>=end-86400&&b[1]<=end+5&&(!i||blocks[i-1][0]>b[0]))&&
  blocks[0][1]>=end-10800
}
async function api(url,{signal,scheduled},timeout=8500){
 // The cron job can wait for slow upstream pages without blocking a rider.
 if(scheduled)timeout*=3
 const ctrl=new AbortController(),cancel=()=>ctrl.abort(),id=setTimeout(cancel,timeout)
 if(signal.aborted)cancel()
 signal.addEventListener('abort',cancel,{once:true})
 try{
  const res=await fetch(url,{signal:ctrl.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
  if(!res.ok||!res.body)throw Error('Unavailable feed')
  const reader=res.body.getReader(),decoder=new TextDecoder()
  let size=0,text=''
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   size+=value.byteLength
   if(size>1024*1024){cancel();throw Error('Feed is too large')}
   text+=decoder.decode(value,{stream:true})
  }
  return JSON.parse(text+decoder.decode())
 }catch(error){
  if(ctrl.signal.aborted&&error?.name==='AbortError'){
   throw Error(new URL(url).hostname+(signal.aborted?' exceeded the course refresh deadline':' timed out after '+timeout+' ms'))
  }
  throw error
 }finally{
  clearTimeout(id)
  signal.removeEventListener('abort',cancel)
 }
}
function candles(rows,now){
 if(!Array.isArray(rows)||rows.length>1000)throw Error('Invalid price feed')
 const prices=rows.slice(-302).map(r=>[r[0]+300,Number(r[4])])
 const last=prices.at(-1)
 if(!last||last[0]>now+305)throw Error('Invalid price time')
 last[0]=Math.min(now,last[0])
 // At the exact candle boundary the first trade can share the prior close.
 if(prices.at(-2)?.[0]===last[0])prices.splice(-2,1)
 if(!validPrices(prices,now))throw Error('Stale prices')
 return prices
}
async function fetchPrices(now,options){
 try{
  const result=await api('https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=300',options,6500)
  return candles(result.reverse(),now)
 }catch{
  if(options.signal.aborted)throw Error('Price feed exceeded the course refresh deadline')
  const result=await api('https://api.kraken.com/0/public/OHLC?pair=XBTUSD&interval=5',options)
  return candles(result.result.XXBTZUSD,now)
 }
}
async function fetchBlocks(now,cache,options){
 const blocks=[],known=new Map(cache.blocks.map(b=>[b[0],b]))
 for(let i=0;i<22;i++){
  const height=blocks.length?blocks.at(-1)[0]-1:0
  const page=await api('https://mempool.space/api/v1/blocks'+(height?'/'+height:''),options)
  if(!Array.isArray(page)||!page.length||page.length>30)throw Error('Invalid block page')
  for(const row of page){
   const b=[row.height,row.timestamp,row.extras?.pool?.name||'Unknown',row.id]
   if(!validBlock(b)||blocks.length&&b[0]!==blocks.at(-1)[0]-1)throw Error('Incomplete block data')
   blocks.push(b)
  }
  let last=blocks.at(-1)
  if(known.get(last[0])?.[3]===last[3]){
   while(known.has(last[0]-1)){last=known.get(last[0]-1);blocks.push(last)}
  }
  if(last[1]<now-86400) return blocks.filter(b=>b[1]>=now-86400&&b[1]<=now+5)
 }
 throw Error('Incomplete 24-hour history')
}
export async function loadSnapshot(cache,{scheduled=false}={}){
 const end=Math.floor(Date.now()/1000),ctrl=new AbortController()
 const timeout=setTimeout(()=>ctrl.abort(),scheduled?90000:24000)
 const options={signal:ctrl.signal,scheduled}
 try{
  const [prices,blocks]=await Promise.all([fetchPrices(end,options),fetchBlocks(end,cache,options)])
  const data={prices,blocks,end}
  if(!validSnapshot(data,end))throw Error('Invalid snapshot')
  return data
 }finally{clearTimeout(timeout);ctrl.abort()}
}
