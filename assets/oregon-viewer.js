(()=>{
const root=document.querySelector('#explore'),q=s=>root.querySelector(s),stage=q('.o-stage'),box=q('.o-scene'),slider=q('input'),status=q('.o-loading')
const load=src=>new Promise((ok,fail)=>{const s=document.createElement('script');s.src='assets/oregon-'+src+'.js';s.onload=ok;s.onerror=fail;document.head.append(s)})
async function start(){
await Promise.all([load('three'),load('parts')])
const T=window.THREE,[meta,zip,art]=window.oregonParts
delete window.oregonParts
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const raw=await new Response(new Blob([bytes(zip)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,5000)
camera.up.set(0,0,1)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.outputEncoding=T.sRGBEncoding
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
box.append(renderer.domElement)
const orbit=new T.OrbitControls(camera,renderer.domElement)
orbit.minZoom=.65;orbit.maxZoom=6;orbit.enablePan=true;orbit.zoomSpeed=.85;orbit.rotateSpeed=.5
let bounds=[]
function draw(){
 if(!box.clientHeight)return
 const aspect=box.clientWidth/box.clientHeight
 const inv=camera.quaternion.clone().invert()
 let span=Math.max(1230,510*aspect)
 for(const pt of bounds){
  const v=pt.clone().applyQuaternion(inv)
  span=Math.max(span,2.15*Math.abs(v.x),2.5*aspect*Math.abs(v.y))
 }
 camera.left=-span/2;camera.right=span/2;camera.top=span/aspect/2;camera.bottom=-camera.top
 camera.updateProjectionMatrix();renderer.render(scene,camera)
}
function reset(){
 orbit.target.set(248,0,-6);camera.position.set(96,-1450,995);camera.zoom=1;camera.updateProjectionMatrix();orbit.update();draw()
}
function resize(){
 let w=box.clientWidth,h=box.clientHeight
 if(!w||!h)return
 renderer.setSize(w,h,false)
 draw()
}
scene.add(new T.HemisphereLight(0xddefff,0x879db2,.58))
for(const [x,y,z,color,power] of [[-4,-6,9,0xfff3d9,.79],[1,5,4,0xbce4ff,.88],[3,-4,-2,0x8cbacb,.5]]){
 const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light)
}
const groups={},moves={nose:[-139,0,0],port:[-139,-130,0],starboard:[-139,130,0],sail:[-32,0,114],hatch:[0,48,116],top:[0,0,109],bottom:[0,0,-104],base:[0,0,0]}
for(const key of Object.keys(moves)){groups[key]=new T.Group();scene.add(groups[key])}
const mat={}
for(const [key,color] of Object.entries({steel:0x293c49,fin:0x415763,dark:0x1c2c38,brass:0xd1a360,silver:0x99abaf,cards:0xb43832,red:0xf14825,wood:0xdfae73}))
 mat[key]=new T.MeshPhongMaterial({color:new T.Color(color).convertSRGBToLinear(),shininess:26,specular:0x0a0e12,side:T.DoubleSide})
const tex=await new T.TextureLoader().loadAsync('data:image/png;base64,'+art)
tex.anisotropy=renderer.capabilities.getMaxAnisotropy()
mat.wood.map=tex
mat.wood.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb *= mix(vec3(1.),vec3(.10,.044,.02),texture2D(map,vUv).r);')}
let offset=0
for(const [group,key,n,m] of meta){
 const g=new T.BufferGeometry(),pos=Float32Array.from(new Int16Array(raw,offset,3*n),v=>v/40);offset+=n*6
 const Index=n>65535?Uint32Array:Uint16Array,len=m*3*Index.BYTES_PER_ELEMENT
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(new T.BufferAttribute(new Index(raw.slice(offset,offset+len)),1));offset+=len
 g.computeVertexNormals()
 if(key==='wood'){
 const uv=new Float32Array(2*n)
 for(let i=0;i<n;i++){uv[2*i]=(pos[3*i]-114.164)/386.7;uv[2*i+1]=(pos[3*i+1]+36.7)/73.4}
 g.setAttribute('uv',new T.BufferAttribute(uv,2))
 }
 groups[group].add(new T.Mesh(g,mat[key]))
}
for(const [k,group] of Object.entries(groups)){
 const b=new T.Box3().setFromObject(group)
 for(let i=0;i<8;i++){
  const corner=new T.Vector3(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).sub(new T.Vector3(248,0,-6))
  bounds.push(corner,corner.clone().add(new T.Vector3(...moves[k])))
 }
}
const keys=['nose','planes','sail','hatch','rudders'],all=v=>Object.fromEntries(keys.map(k=>[k,v]))
let state=all(1),goal=all(1),frame
const lines=new T.LineSegments(new T.BufferGeometry(),new T.LineDashedMaterial({color:0x95d9c9,dashSize:5,gapSize:5,transparent:true,opacity:.55}))
scene.add(lines)
const anchors={nose:[-8,0,-42],port:[-14,-42,-35],starboard:[-14,42,-35],sail:[40,0,0],hatch:[306,0,-28],top:[694,0,-17],bottom:[694,0,-66]}
function update(){
 const points=[]
 for(const [k,a] of Object.entries(anchors)){
 const part=k==='top'||k==='bottom'?'rudders':k==='port'||k==='starboard'?'planes':k
 const p=groups[k].position
 p.fromArray(moves[k]).multiplyScalar(state[part])
 const origin=new T.Vector3(...a)
 if(part==='planes'){p.x=groups.nose.position.x;origin.x+=p.x}
 points.push(origin, new T.Vector3(...a).add(p))
 }
 lines.geometry.dispose();lines.geometry=new T.BufferGeometry().setFromPoints(points);lines.computeLineDistances()
 slider.value=Math.round(keys.reduce((a,k)=>a+state[k],0)*20)
 root.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',goal[b.dataset.part]>.5))
 root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',keys.every(k=>goal[k]===+b.dataset.mode)))
 draw()
}
function move(next,instant=false){
 cancelAnimationFrame(frame);goal=next
 const t=performance.now(),from={...state}
 function step(now){
 let v=instant||matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,Math.max(0,(now-t)/850))
 v=v*v*(3-2*v)
 for(const k of keys)state[k]=from[k]+(goal[k]-from[k])*v
 update();if(v<1)frame=requestAnimationFrame(step)
 }
 step(t)
}
slider.oninput=()=>move(all(slider.value/100),true)
root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>move(all(+b.dataset.mode)))
root.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>{const k=b.dataset.part;move({...goal,[k]:goal[k]>.5?0:1})})
q('[data-tool=reset]').onclick=reset
for(const [tool,factor] of [['plus',1.35],['minus',1/1.35]])q('[data-tool='+tool+']').onclick=()=>{camera.zoom=T.MathUtils.clamp(camera.zoom*factor,.65,6);camera.updateProjectionMatrix();draw()}
q('[data-tool=full]').onclick=()=>document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()
orbit.addEventListener('change',draw);reset();update();resize();new ResizeObserver(resize).observe(box)
status.hidden=true
}
const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){io.disconnect();start().catch(e=>{console.error(e);status.textContent='3D unavailable. See the assembly in the video below.';q('.o-controls').hidden=true;q('.o-tools').remove()})}},{rootMargin:'700px'})
io.observe(root)
})()
