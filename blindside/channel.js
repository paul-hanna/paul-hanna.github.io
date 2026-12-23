import {soundControl} from './playback.js?v=auto'
import {matchSound} from './sound.js?v=mobile'
import {stadium} from './field.js?v=netcam'
const $=s=>document.querySelector(s),loading=$('#loading'),caption=$('footer')
let audio,muted=true,spoken,contact,announcement,review
function finishSpeech(line){
 if(line!==announcement)return
 announcement=null
 if(review?.line===line)review.until=Math.max(review.until,Date.now()+200)
}
soundControl($('button'),matchSound,(ctx,play)=>{
 audio=ctx;contact=play;muted=!ctx
 if(muted&&announcement){
  finishSpeech(announcement)
  window.speechSynthesis?.cancel()
 }
})
function whistle(call){
 if(muted)return
 for(let frequency of [3050,3180]){
  const source=audio.createOscillator(),volume=audio.createGain()
  source.frequency.value=frequency;volume.gain.value=.055
  volume.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.65)
  source.connect(volume).connect(audio.destination);source.start();source.stop(audio.currentTime+.7)
 }
 return announce(call)
}
function announce(call){
 if(!muted&&window.speechSynthesis){
  const line=new SpeechSynthesisUtterance(call);line.lang='en-GB'
  announcement=line
  line.onend=line.onerror=()=>finishSpeech(line)
  try{speechSynthesis.speak(line)}catch{finishSpeech(line)}
  return line
 }
}
const gallery=location.pathname.endsWith("gallery.html")||document.documentElement?.hasAttribute("data-gallery")
let draw
try{draw=stadium(gallery)}catch(e){loading.textContent='WebGL 2 is required for this broadcast.';throw e}
const duration=125000
// Keep animated poses from the nearest sample, anchored to the positions
// recorded by the referee at the actual touch (10 ms engine ticks).
function passReview(frames,a){
 const kick=a.subarray(2408)
 const [time,line,id]=kick
 let index=frames.length-1
 while(index>0&&Math.abs(frames[index-1][28]-time)<Math.abs(frames[index][28]-time))index--
 const still=frames[index].slice(0,2408)
 still.set(kick.subarray(3,6))
 for(let i=0;i<22;i++){
  const k=32+i*108,sign=i<11?1:-1
  const x=kick[6+2*i],z=kick[7+2*i]
  for(let j=0;j<14;j++){
   still[k+8+7*j]+=sign*(x-still[k])
   still[k+9+7*j]-=sign*(z-still[k+1])
  }
  still[k]=x;still[k+1]=z
 }
 const x=kick[6+2*id],z=kick[7+2*id]
 const gap=Math.round((line-x)*100)
 const distance=gap<1?'<1 cm':gap<100?gap+' cm':(gap/100).toFixed(2)+' m'
 return {index,still,line,id,x,z,text:'VAR   /   BLU offside by '+distance+'\nFree kick to RED'}
}
// Describe the recorded challenge independently of the referee's card.
function foulName(frames,impact,decision){
 const victim=decision[23]
 if(victim<0||impact<1)return 'Illegal contact'
 const i=32+decision[8]*108,j=32+victim*108
 const hit=frames[impact]??decision
 const before=frames[Math.max(0,impact-4)]
 const dt=(hit[28]-before[28])/1000
 if(hit[j+5]||decision[j+5])return 'Tripping'
 if(dt<=0||dt>.45)return 'Illegal contact'
 const distance=a=>Math.hypot(a[0]-a[j],a[1]-a[j+1])
 for(let n=impact-1;n>=0&&n>=impact-9;n--){
  const p=frames[n]
  if(hit[28]-p[28]>400)break
  if((p[7]===victim||hit[j+6]>p[j+6])&&distance(p)<1.25&&distance(hit)>1.65)
   return 'Late challenge'
 }
 const dx=before[j]-before[i],dz=before[j+1]-before[i+1],gap=Math.hypot(dx,dz)
 const forward=k=>((hit[k]-before[k])*dx+(hit[k+1]-before[k+1])*dz)/(gap*dt)
 if(gap>.1&&forward(j)>1&&forward(i)>forward(j))return 'Challenge from behind'
 if(gap>.1&&forward(i)>4.5)return 'Charging'
 return 'Illegal contact'
}
function fixture(seed){
 const worker=new Worker('./match.js?v=contact'),frames=[],events=[]
 let stop=-1
 const cards=[0,0,0,0]
 const booked=new Set()
 const game={seed,worker,frames,events,goals:[],restarts:[],percent:0,loaded:0}
 worker.onerror=()=>game.error=true
 worker.onmessage=({data:a})=>{
  if(typeof a==='string'){game.error=true;worker.terminate();return}
  if(a.loaded!==undefined){game.loaded=Math.min(1,a.loaded);return}
  if(a.attempt!==undefined){game.progress=a;return}
  const f=frames.length
  const prev=frames.at(-1)
  if(prev&&(a[3]>prev[3]||a[4]>prev[4])){
   game.goals.push({f,team:a[3]>prev[3]?'Red':'Blue'})
  }
  if(a[8]>=0&&a[10]!==stop){
   stop=a[10]
   const id=a[8],offset=id<11?0:2,second=a[9]===2&&booked.has(id)
   if(a[9]===2){booked.add(id);cards[offset]++}
   if(a[9]===3||second)cards[offset+1]++
   const card=second?'Second yellow · Red card':a[9]===3?'Red card':a[9]===2?'Yellow card':''
   const restart=a[11]?'Penalty to RED':'Free kick to RED'
   // GRF skips dead time at the whistle. Compare the foul time with
   // pre-stop samples and the stop time, never the repositioned players.
   let impact=f,delta=Math.abs(a[10]-a[27])
   for(let n=f-1;n>=0&&n>=f-80;n--){
    const d=Math.abs(frames[n][28]-a[27])
    if(d<delta){delta=d;impact=n}
    if(frames[n][28]<=a[27])break
   }
   const foul=foulName(frames,impact,a)
   events.push({f,impact,penalty:!!a[11],id,victim:a[23],card,foul,restart,cards:cards.slice()})
  }
  // Only the referee can identify offside. Never infer it from a kick.
  if(a[24]&&a[10]!==frames.at(-1)?.[10]&&a[8]<0){
   const team=a[25]===0?'RED':'BLU'
   const type=({2:'Goal kick',4:'Corner',5:'Throw-in'})[a[24]]
   if(a[26])game.restarts.push({f,offside:true,...passReview(frames,a)})
   else if(type)game.restarts.push({f,text:type+' to '+team})
  }
  frames.push(a)
  if(frames.length===3000)worker.terminate()
 }
 worker.postMessage(seed)
 return game
}
let current,next,shownGoal,last=-1,playhead,previousTime,catchUpAfter=0
// Freeze the local broadcast before the restart. Never skip a kick to catch up.
function playbackTime(now){
 if(playhead===undefined||now-previousTime>10000||now<previousTime){
  if(announcement){finishSpeech(announcement);window.speechSynthesis?.cancel()}
  review=null
  playhead=now
 }else{
  const elapsed=now-previousTime
  const rate=playhead>=catchUpAfter?1.12:1
  playhead=Math.min(now,playhead+elapsed*rate)
  if(review){
   // Some browsers never dispatch an error if no voice is installed.
   if(announcement&&now-review.started>12000&&!speechSynthesis.speaking)finishSpeech(announcement)
   if(now<review.until||(announcement&&announcement===review.line)){
    playhead=Math.min(playhead,review.freezeAt)
   }else{
    catchUpAfter=playhead+2100
    review=null
   }
  }
 }
 previousTime=now
 return playhead
}
function paint(){
 requestAnimationFrame(paint)
 const now=playbackTime(Date.now()),seed=Math.floor(now/duration),ms=now%duration
 if(current?.seed!==seed){
  current?.worker.terminate()
  if(next?.seed!==seed)next?.worker.terminate()
  current=next?.seed===seed?next:fixture(seed);next=null;last=-1
 }
 if(ms>73000&&!next&&current.frames.length===3000)next=fixture(seed+1)
 const f=Math.min(2999,Math.floor(ms/40)),a=current.frames[f]
 if(!a){
  loading.hidden=false
  // Estimate progress from asset bytes, simulation and catch-up to live.
  // A replacement fixture must not make the displayed percentage go backwards.
  const p=current.progress
  const ready=current.frames.length
  const estimate=ready?25+75*ready/(f+1):p?
   25+70*(1-Math.pow(.25,p.attempt)*(1-.75*p.f/3000)):20*current.loaded
  current.percent=Math.max(current.percent,Math.min(99,Math.floor(estimate)))
  const label=current.error?'Match unavailable · Reload to retry':'Loading '+current.percent+'%'
  if($('#percent').textContent!==label)$('#percent').textContent=label
  return
 }
 // Replay from recorded frames while the live clock stays on the goal.
 if(review?.shot&&previousTime>=review.startShot){
  const {first,end,side}=review.shot
  const index=Math.min(end,first+Math.floor((previousTime-review.startShot)/65))
  if(index===review.rendered)return
  review.rendered=index
  caption.hidden=true;caption.className=''
  const r=current.frames[index]
  draw(r,r[0],r[1],false,r,false,0,null,side)
  return
 }
 if(last===Math.floor(ms/40))return
 if(!muted&&last>=0&&f>last&&f-last<=6){
  for(let k=last+1;k<=f;k++)contact(current.frames[k],current.frames[k-1])
 }
 last=Math.floor(ms/40);loading.hidden=true
 const event=current.events.findLast(e=>e.f<=f),age=Math.floor(ms/40)-event?.f
 const reset=current.restarts.findLast(e=>e.f<=f)
 const replay=event?.id>=11&&age>=0&&age<50&&a[10]===current.frames[event.f][10]&&a[24]!==0&&(!reset||reset.f<event.f)
 const penaltyView=event?.penalty&&!replay&&age<94&&f!==2999&&
  (a[24]===6||(a[24]===0&&a[0]>38&&Math.abs(a[1])<9))
 const showReset=reset&&f!==2999&&(!event||event.f<reset.f)&&f-reset.f<(reset.offside?50:44)
 $('#RED').textContent=a[3]
 $('#BLU').textContent=a[4]
 $('time').textContent=f===2999?'FT':new Date(f*1800).toISOString().slice(14,19)
 for(const [i,id] of ['REDY','REDR','BLUY','BLUR'].entries()){
  $('#'+id).textContent=event?.cards[i]??0
 }
 const goal=current.goals.findLast(g=>g.f<=f)
 const showGoal=goal&&goal!==shownGoal&&f-goal.f<7&&!replay&&f!==2999&&
  (!event||goal.f>event.f)&&(!reset||goal.f>reset.f)
 if(showGoal){
  shownGoal=goal
  announce(goal.team+' goal!')
  const started=Date.now()
  const end=goal.f,side=goal.team==='Red'?1:-1
  let first=end
  // Stop at a restart or a discontinuity in the recorded ball path.
  while(first>0&&end-first<35){
   const p=current.frames[first-1],q=current.frames[first]
   if(p[24]||Math.hypot(q[0]-p[0],q[1]-p[1])>4)break
   first--
  }
  const startShot=started+1000
  review={started,freezeAt:now,until:startShot}
  if(first<end){
   review.shot={first,end,side}
   review.startShot=startShot
   review.until=startShot+(end-first)*65+350
  }
 }
 caption.className=showGoal?'goal':''
 caption.hidden=!showGoal&&!replay&&!penaltyView&&!showReset&&f!==2999
 if(penaltyView)caption.textContent=event.restart
 if(showReset){
  caption.textContent=reset.text
  if(reset.offside&&spoken!==reset){
   spoken=reset
   const started=Date.now(),line=whistle('Blue offside. Free kick to Red.')
   const start=seed*duration+reset.f*40
   review={started,line,until:started+Math.max(0,start+800-now)+2400,
    freezeAt:Math.max(now,start+1600)}
  }
 }
 if(showGoal)caption.textContent='GOAL'
 if(gallery)$('header').hidden=!caption.hidden&&!showGoal
 if(f===2999)caption.textContent='FULL TIME\nRED   '+a[3]+' – '+a[4]+'   BLU'
 if(showReset&&reset.offside){
  const lead=Math.ceil(Math.max(0,20-(f-reset.f))*.7)
  const r=lead?current.frames[Math.max(0,reset.index-lead)]:reset.still
  draw(r,reset.x,reset.z,true,a,false,0,{...reset,freeze:!lead})
 }else if(replay){
  if(event!==spoken){
   spoken=event
   const started=Date.now()
   const line=whistle(['Blue',event.foul,event.card,event.restart.replace('RED','Red')].filter(Boolean).join('. '))
   const start=seed*duration+event.f*40
   review={started,line,until:started+Math.max(0,start+800-now)+2000,
    freezeAt:Math.max(now,start+1600)}
  }
  const heading=gallery?'BLU   /   '+event.foul:'VAR   /   BLU   #'+(event.id-10)+'   ·   '+event.foul
  caption.textContent=[heading,event.card,event.restart].filter(Boolean).join('\n')
  // Hold the impact for at least two seconds and through the spoken decision.
  const r=current.frames[Math.max(0,event.impact-Math.ceil(Math.max(0,20-age)*.7))]
  const i=32+event.id*108,j=event.victim<0?i:32+event.victim*108
  // Keep both players in profile throughout the approach and freeze.
  const hit=current.frames[event.impact]
  const angle=Math.atan2(hit[i+1]-hit[j+1],hit[i]-hit[j])
  draw(r,(r[i]+r[j])/2,(r[i+1]+r[j+1])/2,true,a,false,angle)
 }else{
  let x=0,z=0,count=0
  for(let k=Math.max(0,f-9);k<=f;k++){
   const p=current.frames[k]
   if(Math.hypot(p[0]-a[0],p[1]-a[1])<9){x+=p[0];z+=p[1];count++}
  }
  draw(a,x/count,z/count,false,a,penaltyView)
 }
}
paint()
