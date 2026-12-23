// iOS treats media-element playback and Web Audio differently. Start both
// directly from the tap and keep the crowd audible through the media path.
export function soundControl(button,createEffects,onChange){
 const ios=/iPhone|iPod|iPad/.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 let auto=true,ctx,bed,effects,wanted=false,starting=false,token=0,timer
 function session(type){
  if(!ios)return
  try{if(navigator.audioSession)navigator.audioSession.type=type}catch{}
 }
 function stop(label='Sound off',interrupted=false){
  token++;clearTimeout(timer);starting=false;wanted=interrupted
  onChange(null,null)
  bed?.pause()
  if(ctx&&ctx.state!=='closed')ctx.suspend().catch(()=>{})
  session('auto')
  button.textContent=label
 }
 function resume(){
  if(starting||document.hidden)return
  const id=++token
  wanted=starting=true
  button.textContent=auto?'Tap for sound':'Starting…'
  function fail(){if(token===id)stop(auto?'Tap for sound':'Retry sound')}
  timer=setTimeout(fail,8000)
  try{
   session('playback')
   if(!ctx||ctx.state==='closed'){
    ctx=new (window.AudioContext||window.webkitAudioContext)()
    effects=createEffects(ctx,ios)
    ctx.onstatechange=()=>{
     if(wanted&&!starting&&button.textContent==='Sound on'&&ctx.state!=='running')stop('Resume sound',true)
    }
   }
   if(ios&&!bed){
    bed=new Audio('./stands-mobile.mp3')
    bed.loop=true
    bed.onpause=()=>{
     if(wanted&&!starting&&bed.paused&&button.textContent==='Sound on')stop('Resume sound',true)
    }
   }
   const media=bed?.play()
   const running=ctx.resume()
   Promise.all([media,running]).then(()=>{
    if(id!==token)return
    if(ctx.state!=='running'||bed?.paused){fail();return}
    clearTimeout(timer);starting=false;auto=false
    onChange(ctx,effects)
    button.textContent='Sound on'
   }).catch(fail)
  }catch{fail()}
 }
 // A blocked AudioContext.resume() may stay pending until a gesture.
 // Retry from the gesture itself, invalidating the pending start.
 function unlock(){
  auto=false
  starting=false
  resume()
 }
 function firstTap(e){
  if(auto&&e.target!==button)unlock()
 }
 document.addEventListener('touchend',firstTap,{passive:true})
 document.addEventListener('click',firstTap)
 button.onclick=()=>{
  if(auto){unlock();return}
  if(starting||button.textContent==='Sound on')stop()
  else resume()
 }
 document.addEventListener('visibilitychange',()=>{
  if(auto&&!document.hidden){resume();return}
  if(!wanted)return
  if(document.hidden)stop('Resume sound',true)
  else resume()
 })
 resume()
}
