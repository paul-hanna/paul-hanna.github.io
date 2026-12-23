// Browser version of attack_press.py. Each worker owns one fresh GRF instance.
function play(m,seed,emit){
 m._startFixture(seed)
 const targets=[],last=[],release=[]
 let prev=-1
 for(let f=0;f<3000;f++){
  const b=m._advance()/4,a=m.HEAPF32.slice(b,b+(m.HEAPF32[b+26]?2458:2408))
  if(f%5===0||f%5===2){
   const bx=a[0],by=a[1],c=a[7],tick=f*.4
   if(c!==prev && prev>=11) release[prev]=tick
   prev=c
   const p=Array.from({length:22},(_,i)=>32+i*108)
   const x=i=>a[p[i]],y=i=>a[p[i]+1],dist=(i,j)=>Math.hypot(x(i)-x(j),y(i)-y(j)),gap=i=>Math.hypot(x(i)-bx,y(i)-by)
   const active=p.map((_,i)=>i).filter(i=>a[p[i]+2])
   const blue=active.filter(i=>i>=11),mates=active.filter(i=>i>0&&i<11).sort((i,j)=>gap(i)-gap(j))
   const runners=blue.filter(i=>i!==c&&gap(i)>=4.5)
   const best=(list,cost)=>list.reduce((j,k)=>cost(k)<cost(j)?k:j)
   for(let s=0;s<11;s++){
    const i=a[12+s],doIt=(...cmds)=>cmds.forEach(cmd=>m._act(s,cmd))
    if(i<=0||a[5]||!a[6]||!blue.length){doIt(32);continue}
    const dir=(u,v)=>(Math.round(Math.atan2(v-y(i),u-x(i))*4/Math.PI)+4)%8+1
    const run=(u,v)=>doIt(18,31,dir(u,v))
    if(i===c){
     const free=mates.filter(j=>x(j)>x(i)+6&&dist(j,i)<29&&Math.abs(y(j))<17&&blue.every(k=>dist(j,k)>3))
     if(Math.hypot(54.4-x(i),y(i))<23&&Math.abs(y(i))<14)doIt(30,31,dir(54.4,0),12)
     else if(free.length){const j=best(free,k=>.55*Math.abs(y(k))-x(k));doIt(30,31,dir(x(j),y(j)),11)}
     else run(Math.min(52,x(i)+10),Math.abs(y(i))>5?0:y(i))
     continue
    }
    if(c<0&&i===mates[0]){run(bx,by);continue}
    // Six swarm the carrier. Number seven still chases an off-ball runner.
    const swarm=c>=11&&i<=6
    const hunt=!swarm&&[2,5,7].includes(i)&&runners.length
    const j=swarm?c:best(hunt?runners:blue,k=>dist(i,k)+(hunt?(targets[i]===k?-1.5:0):i<8?.78*Math.abs(gap(k)-3.8)-(tick-release[k]<17?4:0)-(targets[i]===k?2:0):0))
    targets[i]=j
    if(dist(i,j)<3.15&&tick-(last[i]??-100)>6){last[i]=tick;doIt(18,31,dir(x(j),y(j)),14)}
    else if(i<8)run(x(j),y(j))
    
    else run(Math.min(48,Math.max(bx,blue.map(x).sort((a,b)=>b-a)[1]||0,0)-1.5),(i-9)*10)
   }
  }
  emit(a,f)
 }
}
// Release the opening frames only once GRF has actually awarded a Blue foul.
// A fresh module per attempt avoids state leaking between candidates.
async function air(load,seed,emit,progress=()=>{}){
 for(let attempt=0;;attempt++){
  const m=await load()
  const candidate=(seed+Math.imul(attempt,0x9e3779b9))>>>0
  let pending=[]
  play(m,candidate,(a,f)=>{
   if(!pending){emit(a,f);return}
   pending.push(a)
   if(a[8]>=11&&a[23]>=0&&a[23]<11){
    pending.forEach(emit)
    pending=null
   }else if(f%10===0)progress(attempt,f)
  })
  if(!pending)return candidate
 }
}
if(typeof importScripts==='function'){
 importScripts('football.js')
 onmessage=async({data})=>{
  try{
   // The fetch stream contains decoded bytes. Emscripten's package
   // metadata gives the decoded size even when HTTP uses gzip.
   let packageBytes=0
   await air(()=>Football({printErr:()=>{},
    locateFile:name=>name.endsWith(".wasm")?name+"?v=contact":name,
    getPreloadedPackage(_name,size){packageBytes=size;return null},
    setStatus:status=>{
    const bytes=status.match(/[(](\d+)\/(\d+)[)]/)
    if(bytes&&packageBytes>0)postMessage({loaded:Math.min(1,+bytes[1]/packageBytes)})
   }}),data,
     a=>postMessage(a,[a.buffer]),(attempt,f)=>postMessage({attempt,f}))
  }catch(e){postMessage(String(e))}
 }
}else module.exports=air
