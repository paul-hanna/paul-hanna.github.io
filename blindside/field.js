import * as T from './three.module.min.js'
import parts from './model.js'
export function stadium(gallery=false){
 const renderer=new T.WebGLRenderer({antialias:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,220)
 document.body.prepend(renderer.domElement)
 scene.background=new T.Color(0x182437)
 scene.add(new T.HemisphereLight(0xfffaff,0xb1bd96,1.65))
 const sun=new T.DirectionalLight(0xfff8dd,2.1)
 sun.position.set(-20,35,12);scene.add(sun)
 const wide=new T.OrthographicCamera(-60,60,40,-40,.1,260)
 if(gallery){
  scene.background=new T.Color(0xc8c6c0)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  sun.position.set(-45,26,-26)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-65,right:65,top:45,bottom:-45,near:.01,far:190})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.025
  sun.shadow.bias=-.00008
 }
 function add(g,m,parent=scene){
  const o=new T.Mesh(g,m);parent.add(o);return o
 }
 function panel(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'))
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshBasicMaterial({map,side:T.DoubleSide})
 }
 const grass=panel(4096,2816,c=>{
  c.scale(32,32);c.translate(64,44)
  for(let i=-10;i<10;i++){c.fillStyle=i%2?'#41834b':'#488e51';c.fillRect(i*6.8,-44,6.81,88)}
  for(let i=0;i<250000;i++){c.fillStyle=i%2?'#17391318':'#e5eeb612';c.fillRect(Math.random()*128-64,Math.random()*88-44,.07,.09)}
  if(gallery){
   c.fillStyle='#deddd7';c.fillRect(-64,-44,128,88)
   c.fillStyle='#eeede7';c.fillRect(-55,-36,110,72)
   for(let i=0;i<380000;i++){c.fillStyle=i%2?'#49484322':'#ffffff55';c.fillRect(Math.random()*128-64,Math.random()*88-44,.06,.055)}
  }
  c.strokeStyle=gallery?'#716f67':'#f0f6df';c.fillStyle=c.strokeStyle;c.lineWidth=.125
  c.strokeRect(-55,-36,110,72);c.fillRect(-.06,-36,.12,72)
  function circle(x,y,r,a=0,b=2*Math.PI){c.beginPath();c.arc(x,y,r,a,b);r<1?c.fill():c.stroke()}
  circle(0,0,9.15);circle(0,0,.18)
  for(let s of [-1,1]){
   c.scale(-1,1);c.strokeRect(-55,-20.16,16.5,40.32);c.strokeRect(-55,-9.16,5.5,18.32)
   circle(-44,0,.17);circle(-44,0,9.15,-.925,.925)
   circle(-55,-36,1,0,Math.PI/2);circle(-55,36,1,-Math.PI/2,0)
  }
 })
 add(new T.PlaneGeometry(128,88),grass).rotation.x=-Math.PI/2
 if(gallery){
  const screen=add(new T.PlaneGeometry(220,200),new T.ShadowMaterial({opacity:.64}))
  screen.rotation.x=-Math.PI/2;screen.position.y=.008;screen.receiveShadow=true
  const outside=add(new T.PlaneGeometry(220,200),new T.MeshBasicMaterial({color:0xdeddd7}))
  outside.position.y=-.02;outside.rotation.x=-Math.PI/2
 }
 const white=new T.MeshBasicMaterial({color:gallery?0x353532:0xffffff})
 const net=panel(512,160,c=>{c.fillStyle='#fff9';for(let i=0;i<512;i+=9){c.fillRect(i,0,1,160);c.fillRect(0,i,512,1)}})
 const backNet={}
 net.transparent=true
 for(let s of [-1,1]){
  function plane(w,h,x,y,z,angle,m){const o=add(new T.PlaneGeometry(w,h),m);o.position.set(x,y,z);o.rotation.y=angle;return o}
  for(let side of [-1,1]){
   add(new T.BoxGeometry(.13,2.44,.13),white).position.set(s*55,1.22,side*3.66)
   plane(2,2.44,s*56,1.22,side*3.66,0,net)
  }
  add(new T.BoxGeometry(.13,.13,7.45),white).position.set(s*55,2.44,0)
  backNet[s]=plane(7.32,2.44,s*57,1.22,0,Math.PI/2,net)
  plane(2,7.32,s*56,2.44,0,0,net).rotation.x=Math.PI/2
 }
 const materials=new Map()
 function cloth(name){
  if(!materials.has(name)){
   const map=new T.TextureLoader().load('./'+name+'.jpg')
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.wrapS=map.wrapT=T.RepeatWrapping
   const clothMaterial=new T.MeshLambertMaterial({map,side:T.DoubleSide})
   if(name==='pa_BRU_home'){
    clothMaterial.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 dyed = diffuseColor.rgb;
      float gold = smoothstep(.03,.2,min(dyed.r,dyed.g)-dyed.b);
      diffuseColor.rgb = mix(dyed,vec3(dyed.r,.012*dyed.g,.009*dyed.r),gold);`)
    }
   }
   materials.set(name,clothMaterial)
  }
  return materials.get(name)
 }
 function meshData(m){
  const g=new T.BufferGeometry()
  g.setIndex(m.idx)
  g.setAttribute('position',new T.Float32BufferAttribute(m.p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(m.uv,2))
  if(m.j.length){
   g.setAttribute('skinIndex',new T.Uint16BufferAttribute(m.j,4))
   g.setAttribute('skinWeight',new T.Float32BufferAttribute(m.w,4))
  }
  g.computeVertexNormals()
  return g
 }
 const colours={apron:0x334646,rim:0x12242a,rail:0xacb6a8,ochre:0xdfaf50,concourse:0x53615e,shade:0x172027,roof:0x28353e}
 if(!gallery)for(const m of parts.ground){
  const mat=m.name.startsWith('end')?cloth(m.name):new T.MeshLambertMaterial({color:colours[m.name],side:T.DoubleSide})
  add(meshData(m),mat).rotation.x=-Math.PI/2
 }
 const body=parts.body.map(meshData),cuts=parts.hair.map(meshData)
 const bind=[]
 for(const [parent,p,q] of parts.bind){
  const m=new T.Matrix4().compose(new T.Vector3(...p),new T.Quaternion(...q).normalize(),new T.Vector3(1,1,1))
  if(parent>=0)m.premultiply(bind[parent])
  bind.push(m)
 }
 const inverse=bind.map(m=>m.clone().invert())
 const nodeOrder=[12,0,1,8,10,9,11,2,4,6,3,5,7]
 const shadow=new T.MeshBasicMaterial({color:0x0c1f10,transparent:true,opacity:.32})
 function shade(r){const o=add(new T.CircleGeometry(r,22),shadow);o.rotation.x=-Math.PI/2;o.scale.y=.53;return o}
 const players=Array.from({length:22},(_,i)=>{
  const root=new T.Group();scene.add(root);root.rotation.x=-Math.PI/2
  if(i>=11)root.rotateZ(Math.PI)
  const kit=i===0?'pa_BRU_gk4':i===11?'pa_KMC_gk1':i<11?'pa_BRU_home':'pa_KMC_home'
  const bones=nodeOrder.map(()=>new T.Bone())
  const rig=new T.Skeleton(bones,inverse)
  for(const [k,g] of body.entries()){
   const name=parts.body[k].name.split('_')[0]
   const tex=({shoe:'shoe',sole:'shoe_sole',body:kit,sock:kit})[name]||'skin0'+(i%4+1)
   const tone=tex===kit?(i<11?0xf51812:0x1533ff):0x292827
   const ink=new T.MeshLambertMaterial({color:tone,emissive:tex===kit?(i<11?0x860000:0x000581):0x000000,side:T.DoubleSide})
   const piece=new T.SkinnedMesh(g,gallery?ink:cloth(tex))
   piece.castShadow=gallery
   piece.bindMode=T.DetachedBindMode
   piece.bind(rig,new T.Matrix4())
   piece.frustumCulled=false
   root.add(piece)
  }
  const hair=add(cuts[i%3],new T.MeshLambertMaterial({color:i%5?0x241916:0x885f32,side:T.DoubleSide}),root)
  return {root,bones,hair,ground:shade(.46)}
 })
 const ball=add(new T.IcosahedronGeometry(.145,2),white),spot=shade(.17)
 const sphere=new T.MeshBasicMaterial({color:gallery?0x008239:0x39ff14})
 const marker=add(new T.CircleGeometry(1,48),new T.MeshBasicMaterial({color:0x39ff14,depthTest:false,depthWrite:false}))
 const rim=add(new T.CircleGeometry(1,48),new T.MeshBasicMaterial({color:0x123410,depthTest:false,depthWrite:false}))
 marker.visible=rim.visible=false
 marker.renderOrder=101;rim.renderOrder=100
 ball.material=sphere;ball.castShadow=gallery
 const reviewCam=new T.OrthographicCamera(-10,10,10,-10,.1,220)
 const guide=add(new T.PlaneGeometry(1,72),new T.MeshBasicMaterial({color:0xf12112}))
 const ring=add(new T.RingGeometry(.65,.75,64),new T.MeshBasicMaterial({color:gallery?0x132fd9:0xffe600}))
 const limit=add(new T.RingGeometry(.65,.75,64),new T.MeshBasicMaterial({color:0xf12112}))
 const zone=add(new T.PlaneGeometry(1,72),new T.MeshBasicMaterial({
  color:gallery?0x4155a5:0xfdfdfd,transparent:true,opacity:.19,depthWrite:false
 }))
 zone.visible=limit.visible=false
 zone.rotation.x=limit.rotation.x=guide.rotation.x=ring.rotation.x=-Math.PI/2
 guide.visible=ring.visible=false
 let w,h
 function pose(a){
  players.forEach(({root,bones,hair,ground},i)=>{

   const k=32+i*108
   root.visible=ground.visible=!!a[k+2]
   if(!root.visible)return
   ground.position.set(a[k],.015,a[k+1])
   bones.forEach((bone,j)=>{
    const b=k+8+7*nodeOrder[j]
    bone.position.fromArray(a,b);bone.quaternion.fromArray(a,b+3)
    bone.updateMatrixWorld(true)
    if(j===2){hair.position.copy(bone.position);hair.quaternion.copy(bone.quaternion)}
   })
  })
  ball.position.set(a[0],Math.max(.145,a[2]),a[1]);spot.position.set(a[0],.02,a[1])
 }
 return (a,x,z,replay,live=a,penalty=false,angle=0,offside=null,goalSide=0)=>{
  if(w!==innerWidth||h!==innerHeight){
   w=innerWidth;h=innerHeight;renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));renderer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()
  }
  if(gallery){
   const H=h,stack=w/H<1.28
   const W=stack?w:Math.floor(w*.42),L=stack?Math.min(Math.floor(H*.38),Math.floor(w*.66)):H
   renderer.setScissorTest(false);renderer.setClearColor(0x11110f);renderer.clear()
   renderer.setScissorTest(true)
   function box(l,b,r,t){renderer.setViewport(l,b,r,t);renderer.setScissor(l,b,r,t)}
   box(0,h-L,W,L)
   const foulReplay=replay&&!offside
   if(foulReplay){
    // Elevated reverse angle across the challenge, locked to the same replay pose.
    pose(a)
    ball.scale.setScalar(1.12)
    cam.aspect=W/L;cam.updateProjectionMatrix()
    const reverse=angle+Math.PI*.81
    const distance=Math.max(1,.95/cam.aspect)
    cam.position.set(x-4.4*distance*Math.sin(reverse),.65+5.6*distance,z+4.4*distance*Math.cos(reverse))
    cam.lookAt(x,.65,z)
    renderer.render(scene,cam)
   }else{
    const span=Math.max(57,35*W/L)
    wide.left=-span;wide.right=span;wide.top=span*L/W;wide.bottom=-wide.top
    wide.position.set(0,96,33);wide.lookAt(0,0,0);wide.updateProjectionMatrix()
    pose(live)
    const radius=Math.max(.41,2.5*2*span/W)
    for(const dot of [marker,rim]){
     dot.visible=true
     dot.position.copy(ball.position)
     dot.quaternion.copy(wide.quaternion)
     dot.scale.setScalar(dot===rim?radius*1.26:radius)
    }
    renderer.render(scene,wide)
    marker.visible=rim.visible=false
   }
   const cw=stack?w:w-W-3,ch=stack?H-L-3:H
   box(stack?0:W+3,h-H,cw,ch)
   cam.aspect=cw/ch;cam.updateProjectionMatrix()
   if(offside)pose(a)
   ball.scale.setScalar(1.12)
   if(!replay&&!penalty&&!goalSide){
    const distance=Math.max(1,.95/cam.aspect)
    cam.position.set(x,8*distance,z+12*distance)
    cam.lookAt(x,.48,z);renderer.render(scene,cam);return
   }
  }else pose(a)
  if(goalSide){
   // Keep the posts around the shot and look straight through the back net.
   const distance=Math.max(7.4,8.8/cam.aspect)
   cam.fov=54;cam.updateProjectionMatrix()
   cam.position.set(goalSide*(55+distance),2.05,0)
   cam.lookAt(goalSide*55,1.3,0)
   backNet[goalSide].visible=false
   renderer.render(scene,cam)
   backNet[goalSide].visible=true
   cam.fov=32;cam.updateProjectionMatrix()
   return
  }
  if(offside){
   // Look across the field from RED's goal. Fit the receiving player and
   // the second- and third-last opponents to the same kick-time view.
   const {line,id,freeze,still}=offside
   const k=32+id*108
   const defenders=Array.from({length:11},(_,i)=>32+i*108)
    .filter(i=>still[i+2]).sort((i,j)=>still[i]-still[j])
   const boundary=defenders[1]??defenders[0]
   const points=[k,...defenders.slice(1,3)].map(i=>[still[i],still[i+1]])
   points.push([line,z])
   const byDefender=Math.abs(still[boundary]-line)<.015
   if(!byDefender&&line<-.01)points.push([still[0],still[1]])
   const yaw=.105,tilt=.53,c=Math.cos(yaw),s=Math.sin(yaw),e=Math.sin(tilt)
   const u=points.map(([px,pz])=>pz*c+px*s)
   const v=points.map(([px,pz])=>(px*c-pz*s)*e)
   const midU=(Math.min(...u)+Math.max(...u))/2
   const midV=(Math.min(...v)+Math.max(...v))/2
   const cx=midU*s+midV*c/e,cz=midU*c-midV*s/e
   const half=Math.max(5,(Math.max(...u)-Math.min(...u))*.58+1.8,
     ((Math.max(...v)-Math.min(...v))*.7+3.1)*cam.aspect)
   const depth=half/cam.aspect
   Object.assign(reviewCam,{left:-half,right:half,top:depth,bottom:-depth})
   reviewCam.updateProjectionMatrix()
   reviewCam.position.set(cx-90*c,90*Math.tan(tilt),cz+90*s)
   reviewCam.lookAt(cx,0,cz)
   guide.position.set(line,.024,0)
   guide.scale.x=Math.max(.09,half*.012)
   zone.position.set((line-55)/2,.012,0)
   zone.scale.x=Math.max(0,line+55)
   zone.visible=guide.visible=freeze
   ring.position.set(a[k],.04,a[k+1])
   limit.position.set(a[boundary],.04,a[boundary+1])
   ring.scale.setScalar(Math.max(1,half*.095))
   limit.scale.copy(ring.scale)
   ring.visible=true
   limit.visible=freeze&&byDefender
   renderer.render(scene,reviewCam)
   guide.visible=ring.visible=zone.visible=limit.visible=false
   return
  }
  if(penalty){
   // Look from behind RED toward the keeper, with the entire goal in frame.
   cam.position.set(33-Math.max(0, .8/cam.aspect-1)*10,5,1.8)
   cam.lookAt(49,.7,0)
   renderer.render(scene,cam)
   return
  }
  const zoom=Math.max(1,Math.min(1.52,1.25/cam.aspect))
  if(replay)cam.position.set(x-6.5*zoom*Math.sin(angle),2.5*zoom,z+6.5*zoom*Math.cos(angle))
  else cam.position.set(x*.84,13*zoom,z+20*zoom)
  cam.lookAt(x,replay?.96:.35,z);renderer.render(scene,cam)
 }
}
