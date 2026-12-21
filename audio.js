let context,master,filter,gain,muted
export function mixer(enabled){
 muted=!enabled
 if(!context&&window.AudioContext){
  try{context=new AudioContext()}catch{return {power(){},tone(){},wind(){},event(){},mute(){}}}
  master=context.createGain();master.gain.value=0;master.connect(context.destination)
  const noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate)
  let wave=noise.getChannelData(0)
  for(let i=0;i<wave.length;i++)wave[i]=Math.random()*2-1
  const src=context.createBufferSource();src.buffer=noise;src.loop=true
  filter=context.createBiquadFilter();filter.type='lowpass';gain=context.createGain();gain.gain.value=0
  src.connect(filter).connect(gain).connect(master);src.start()
 }
 function power(on){if(context){if(on&&context.state==='suspended')context.resume().catch(()=>{});master.gain.setTargetAtTime(on&&!muted?.52:0,context.currentTime,.03)}}
 power(true)
 function tone(f,target,dur,vol=.18,type='sine',delay=0){
  if(!context||muted)return
  const at=context.currentTime+delay,osc=context.createOscillator(),env=context.createGain()
  osc.type=type;osc.frequency.setValueAtTime(f,at);osc.frequency.exponentialRampToValueAtTime(target,at+dur)
  env.gain.setValueAtTime(0,at);env.gain.linearRampToValueAtTime(vol,at+.009);env.gain.exponentialRampToValueAtTime(.0001,at+dur)
  osc.connect(env).connect(master);osc.start(at);osc.stop(at+dur+.01)
 }
 function wind(s){
  if(!context||muted)return
  filter.frequency.setTargetAtTime(240+s.spd*23+s.boost*700,context.currentTime,.06)
  gain.gain.setTargetAtTime(.009+s.spd*.005+Math.random()*.04,context.currentTime,.05)
 }
 function event(name){
  if(name==='jump')tone(108,590,.33,.17,'triangle')
  if(name==='coin'){tone(932,924,.18,.11);tone(1318,1350,.22,.08,'sine',.056)}
  if(name==='penalty'){tone(493,349,.13,.21,'triangle');tone(330,123,.32,.2,'triangle',.087)}
  if(name==='crash'){tone(132,35,.6,.24,'sawtooth');tone(398,88,.88,.12,'triangle',.11)}
  if(name==='land'||name==='bump')tone(97,24,.18,.32,'triangle')
  if(name==='boost')tone(72,432,.66,.075,'sawtooth')
  if(name==='energy')for(let j=0;j<4;j++)tone(220*1.5**j,440*1.5**j,.4,.15,'triangle',j*.074)
  if(name==='quantum')tone(70,310,1.12,.088,'sawtooth')
  if(name==='lock')for(let j=0;j<3;j++)tone(700,540,.15,.145,'triangle',j*.38)
  if(name==='escaped')for(let j=0;j<4;j++)tone(466*1.25**j,620*1.25**j,.29,.13,'sine',j*.077)
  if(name==='caught')tone(330,52,.48,.14,'sawtooth')
  if(['flip','clear','combo','finish'].includes(name))for(let j=0;j<(name==='finish'?7:3);j++)tone([523,659,784,1047,784,880,1047][j],1047,.3,.122,'triangle',j*.087)
 }
 return {tone,event,power,wind,mute:b=>{muted=!b;power(true)}}
}
