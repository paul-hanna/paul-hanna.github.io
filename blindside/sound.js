// Web Audio version of the Pitch Algorithm contact envelopes and crowd mix.
export function matchSound(ctx,mediaBed=false){
 const baseline=mediaBed?0:.95
 const crowd=ctx.createGain()
 crowd.gain.value=baseline
 crowd.connect(ctx.destination)
 fetch('./stands.mp3').then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
  const bed=ctx.createBufferSource()
  bed.buffer=buffer;bed.loop=true;bed.connect(crowd);bed.start()
 }).catch(console.warn)
 function swell(peak,length){
  const g=crowd.gain,t=ctx.currentTime
  g.cancelScheduledValues(t);g.setValueAtTime(g.value,t)
  g.linearRampToValueAtTime(Math.max(g.value,peak),t+.38)
  g.setTargetAtTime(baseline,t+.4,length)
 }
 function sample(kind){
  const rate=24000,buffer=ctx.createBuffer(1,rate*.32,rate),wave=buffer.getChannelData(0)
  let noise=0
  for(let i=0;i<wave.length;i++){
   const t=i/rate,r=Math.random()*2-1
   noise=noise*.78+r*.22
   const hit=Math.sin(2*Math.PI*(98*t+.95*(1-Math.exp(-t/.015))))*Math.exp(-t/.042)
   wave[i]=(1-Math.exp(-t/.001))*(kind==='slide'?noise*Math.exp(-t/.105):
    kind==='fall'?.75*hit+noise*Math.exp(-t/.065):hit+.54*r*Math.exp(-t/.007))
  }
  return buffer
 }
 const sounds={kick:sample('kick'),slide:sample('slide'),fall:sample('fall')}
 function play(kind,level,x){
  const pan=Math.max(-.48,Math.min(.48,x/110)),rate=(kind==='fall'?.68:1)*(.91+.18*Math.random())
  for(const [delay,gain] of [[0,1],[.061,.18],[.112,.09]]){
   const src=ctx.createBufferSource(),vol=ctx.createGain(),stereo=ctx.createStereoPanner()
   src.buffer=sounds[kind];src.playbackRate.value=rate
   vol.gain.value=level*gain*(mediaBed?1.75:1);stereo.pan.value=delay?-pan:pan
   src.connect(vol).connect(stereo).connect(ctx.destination);src.start(ctx.currentTime+delay)
  }
 }
 return (a,prev)=>{
  if(a[3]>prev[3]||a[4]>prev[4])swell(4,3.2)
  for(let k=32;k<2408;k+=108){
   if(!a[k+2])continue
   if(a[k+6]>prev[k+6]&&a[k+6]>0){
    const kind=a[k+7]
    play('kick',kind===2?.145:kind===1?.094:.033,a[k])
    if(kind===2)swell(2,1.5)
   }
   if(a[k+4]&&!prev[k+4])play('slide',.065,a[k])
   if(a[k+5]&&a[k+17]<.72&&prev[k+17]>=.72)play('fall',.085,a[k])
  }
 }
}
