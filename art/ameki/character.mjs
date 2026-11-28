
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const TAU = 2 * Math.PI
const vec = (x,y,z) => new T.Vector3(x,y,z)
const mix = T.MathUtils.lerp
const clamp = T.MathUtils.clamp
const cream = 0xf4e5d6
const frost = 0xf3f5ff
const leftRight = [-1,1]
let clothMaps

function canvas(size) {
  const c=document.createElement('canvas')
  c.width=c.height=size
  return c
}

export async function loadCloth(source) {
  const image = new Image()
  image.src=source
  await image.decode()
  const size=320, pixels=size*size
  const sourceCanvas=canvas(size)
  const context=sourceCanvas.getContext('2d',{willReadFrequently:true})
  context.drawImage(image,0,0,size,size)
  const raw=context.getImageData(0,0,size,size).data
  const tone=Float32Array.from({length:pixels},(_,i)=>(raw[4*i]+raw[4*i+1]+raw[4*i+2])/3)
  const pick=(x,y)=>tone[clamp(y,0,size-1)*size+clamp(x,0,size-1)]
  const albedo=canvas(size), normal=canvas(size)
  const a=albedo.getContext('2d'), n=normal.getContext('2d')
  const color=a.createImageData(size,size), bump=n.createImageData(size,size)
  for(let i=0;i<pixels;i++){
    const x=i%size,y=Math.floor(i/size)
    const variation=tone[i]-(pick(x-3,y)+pick(x+3,y)+pick(x,y-3)+pick(x,y+3))/4
    const g=clamp(Math.round(242+variation*.85),211,254)
    const dx=(pick(x-1,y)-pick(x+1,y))*.024
    const dy=(pick(x,y-1)-pick(x,y+1))*.024
    const norm=Math.hypot(dx,dy,1)
    color.data.set([g,g,g,255],i*4)
    bump.data.set([128+96*dx/norm,128+96*dy/norm,128+127/norm,255],i*4)
  }
  a.putImageData(color,0,0)
  n.putImageData(bump,0,0)
  const map=new T.CanvasTexture(albedo)
  map.colorSpace=T.SRGBColorSpace
  const normalMap=new T.CanvasTexture(normal)
  for(const texture of [map,normalMap]){
    texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping
    texture.repeat.set(3,3)
    texture.anisotropy=8
  }
  clothMaps={map,normalMap}
}

function fabric(color, options={}) {
  return new T.MeshPhysicalMaterial({color, roughness:.92, sheen:.72,
    sheenRoughness:.83, sheenColor:0xcfdafe, ...clothMaps,
    normalScale:new T.Vector2(.71,.71), ...options})
}
const smooth = (color, properties={}) => new T.MeshStandardMaterial({color,roughness:.66,...properties})

function group(parent,name='',x=0,y=0,z=0){
  const object=new T.Group()
  object.name=name
  object.position.set(x,y,z)
  parent?.add(object)
  return object
}

function mesh(parent,geometry,material,x=0,y=0,z=0) {
  const object=new T.Mesh(geometry,material)
  object.position.set(x,y,z)
  parent.add(object)
  return object
}

const sphere=new T.SphereGeometry(1,28,20)
const beadGeometry=new T.SphereGeometry(1,12,9)
function pill(parent,material,x,y,z,rx,ry,rz) {
  const o=mesh(parent,sphere,material,x,y,z)
  o.scale.set(rx,ry,rz)
  return o
}

function tube(parent,material,points,radius=.008,closed=false){
  const path=new T.CatmullRomCurve3(points.map(p=>p.isVector3?p:vec(...p)),closed)
  return mesh(parent,new T.TubeGeometry(path,Math.min(180,Math.max(12,points.length*4)),radius,7,closed),material)
}

function grid(rows,columns,point,reverse=false,weld=false) {
  const verts=[],uvs=[],colors=[],index=[]
  const withColor=point(0,0).length>3
  for(let i=0;i<=rows;i++) {
    for(let j=0;j<=columns;j++){
      const v=i/rows,u=j/columns
      const data=point(u,v)
      verts.push(...data.slice(0,3))
      uvs.push(u,v)
      if(withColor)colors.push(...data.slice(3))
    }
  }
  for(let i=0;i<rows;i++){
    for(let j=0;j<columns;j++){
      const a=i*(columns+1)+j,b=a+columns+1
      index.push(...(reverse?[a,b,a+1,a+1,b,b+1]:[a,a+1,b,b,a+1,b+1]))
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(index)
  geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  if(withColor)geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  if(weld){
    const n=geometry.getAttribute('normal')
    for(let i=0;i<=rows;i++){
      const a=i*(columns+1),b=a+columns
      const normal=vec(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize()
      n.setXYZ(a,...normal);n.setXYZ(b,...normal)
    }
  }
  return geometry
}

const signedPow = (v,p)=>Math.sign(v)*Math.abs(v)**p

function sampleProfile(profile,y){
  const index=profile.findIndex(row=>row[0]>=y)
  if(index===0)return profile[0].slice(1)
  if(index<0)return profile.at(-1).slice(1)
  const a=profile[index-1],b=profile[index],prior=profile[Math.max(0,index-2)],next=profile[Math.min(profile.length-1,index+1)]
  const span=b[0]-a[0]
  const t=(y-a[0])/span
  return a.slice(1).map((v,j)=>{
    const i=j+1,m1=(b[i]-prior[i])/(b[0]-prior[0])*span,m2=(next[i]-v)/(next[0]-a[0])*span
    return (2*t**3-3*t**2+1)*v+(t**3-2*t**2+t)*m1+(-2*t**3+3*t**2)*b[i]+(t**3-t**2)*m2
  })
}

function form(parent,mat,profile,shape=2){
  const point=(u,v)=>{
    const y=mix(profile[0][0],profile.at(-1)[0],v)
    const [w,d,z]=sampleProfile(profile,y)
    return [signedPow(Math.sin(u*TAU),2/shape)*w,y,signedPow(Math.cos(u*TAU),2/shape)*d+z]
  }
  return mesh(parent,grid(46,68,point,false,true),mat)
}

function setSurfaceUVs(geo,scale=1) {
  const pos=geo.getAttribute('position'),uv=geo.getAttribute('uv')
  for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)*scale+.5,pos.getY(i)*scale+.5)
}

/* Filled appliqué sewn onto a curved support. The two faces meet at a slightly rolled edge. */
function applique(parent,mat,coords,depthMap,thickness=.02,center) {
  const points=coords.map(([x,y])=>vec(x,y,0))
  const sampler=new T.CatmullRomCurve3(points,true,'centripetal')
  const rim=sampler.getSpacedPoints(88)
  const cx=center?.[0] ?? points.reduce((total,p)=>total+p.x,0)/points.length
  const cy=center?.[1] ?? points.reduce((total,p)=>total+p.y,0)/points.length
  let area=0
  for(let i=0;i<coords.length;i++){
    const a=coords[i],b=coords[(i+1)%coords.length]
    area+=a[0]*b[1]-b[0]*a[1]
  }
  const geometry=grid(26,88,(u,v)=>{
    const angle=mix(-Math.PI/2+.0001,Math.PI/2-.0001,v)
    const radius=Math.cos(angle)
    const p=rim[Math.round(u*88)]
    const x=mix(cx,p.x,radius),y=mix(cy,p.y,radius)
    return [x,y,depthMap(x,y)+thickness*.5*(Math.sin(angle)+1)]
  },area<0)
  setSurfaceUVs(geometry)
  return mesh(parent,geometry,mat)
}

function tuft(parent,mat,control,widthHint,palette,depth=.18){
  const points=control.map(p=>vec(...p.slice(0,3)))
  const path=new T.CatmullRomCurve3(points,false,'centripetal')
  const axis=vec(...widthHint)
  const colors=palette.map(c=>new T.Color(c))
  const sample=(t)=>{
    const center=path.getPoint(t), tangent=path.getTangent(t).normalize()
    const across=axis.clone().addScaledVector(tangent,-axis.dot(tangent)).normalize()
    const relaxed=across.clone().cross(tangent).normalize()
    const step=t*(control.length-1)
    const i=Math.min(control.length-2,Math.floor(step))
    const width=mix(control[i][3],control[i+1][3],T.MathUtils.smoothstep(step-i,0,1))
    return {center,across,relaxed,width}
  }
  const geometry=grid(42,24,(u,t)=>{
    const {center,across,relaxed,width}=sample(t)
    const angle=u*TAU
    const color=t<.60?colors[0].clone().lerp(colors[1],t/.60):colors[1].clone().lerp(colors[2],(t-.60)/.40)
    const p=center.clone().addScaledVector(across,signedPow(Math.sin(angle),.88)*width)
      .addScaledVector(relaxed,Math.cos(angle)*width*depth)
    return [...p,...color]
  },false,true)
  mesh(parent,geometry,mat)
  return sample
}

function beads(parent,mat,points,radius) {
  const geometries=points.map(p=>beadGeometry.clone().scale(radius,radius,radius).translate(...p))
  mesh(parent,mergeGeometries(geometries),mat)
  geometries.forEach(g=>g.dispose())
}

function stitch(parent,mat,points,count,size=.007) {
  const path=new T.CatmullRomCurve3(points.map(p=>vec(...p)))
  const dashes=[]
  for(let i=0;i<count;i++){
    const start=(i+.14)/count,end=(i+.73)/count
    const segment=new T.CatmullRomCurve3([path.getPointAt(start),path.getPointAt((start+end)*.5),path.getPointAt(end)])
    dashes.push(new T.TubeGeometry(segment,4,size,6))
  }
  mesh(parent,mergeGeometries(dashes),mat)
  dashes.forEach(g=>g.dispose())
}

function bloom(parent,mat,center,x,y,z,radius,turn=0) {
  const item=group(parent,'',x,y,z)
  item.rotation.z=turn
  for(let i=0;i<5;i++){
    const a=TAU*i/5
    pill(item,mat,Math.sin(a)*radius*.53,Math.cos(a)*radius*.53,0,
      radius*.33,radius*.44,radius*.14).rotation.z=-a
  }
  pill(item,center,0,0,radius*.12,radius*.22,radius*.22,radius*.13)
  return item
}

const headShape=[
  [0,.003,.003,.025],[.022,.33,.26,.022],[.080,.55,.398,.008],
  [.163,.664,.478,.003],[.293,.728,.531,0],[.460,.751,.550,0],
  [.674,.754,.554,-.006],[.901,.739,.537,-.014],[1.077,.691,.501,-.025],
  [1.215,.604,.445,-.035],[1.325,.477,.366,-.042],
  [1.398,.273,.236,-.048],[1.430,.005,.006,-.049]
]

function frontOfHead(x,y) {
  const [w,d,z]=sampleProfile(headShape,y)
  const exponent=2.48
  return d*Math.max(.004,1-Math.abs(x/w)**exponent)**(1/exponent)+z
}

function embroidery() {
  const c=canvas(1024)
  const g=c.getContext('2d')
  g.setTransform(860,0,0,-860,512,860*.82)
  let random=97253
  const rnd=()=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return random/4294967296}
  function thread(path,colors,bounds,stroke) {
    const [x,y,w,h]=bounds
    g.save()
    g.clip(path)
    if(colors.length===1){g.fillStyle=colors[0];g.fillRect(x,y,w,h)}
    else{
      let at=y
      colors.forEach(({shade,fraction})=>{g.fillStyle=shade;g.fillRect(x,at,w,h*fraction+.00012);at+=h*fraction})
    }
    for(let i=0;i<1410;i++){
      const a=x+rnd()*w,b=y+rnd()*h
      const white=rnd()>.55
      g.strokeStyle=white?'rgba(255,244,233,.22)':'rgba(45,23,44,.18)'
      g.lineWidth=.00063+rnd()*.0006
      g.beginPath();g.moveTo(a,b);g.lineTo(a+.004+rnd()*.008,b+(rnd()-.35)*.003);g.stroke()
    }
    g.restore()
    g.strokeStyle=stroke
    g.lineWidth=.004
    g.stroke(path)
  }
  for(const sign of leftRight){
    g.save()
    g.translate(sign*.330,.542)
    g.rotate(sign*-.17)
    const eye=new Path2D()
    eye.roundRect(-.059,-.130,.118,.260,.058)
    const palette=sign<0
      ? [{shade:'#f4cb62',fraction:.20},{shade:'#c28626',fraction:.28},{shade:'#844814',fraction:.52}]
      : [{shade:'#76d3e6',fraction:.20},{shade:'#268fc9',fraction:.30},{shade:'#173675',fraction:.50}]
    thread(eye,palette,[-.060,-.131,.12,.262],sign<0?'#94642b':'#244f83')
    g.restore()
    for(let i=-1;i<=1;i++){
      const x=sign*.364+i*.045,y=.366+sign*i*.007
      const blush=new Path2D()
      blush.moveTo(x-.008,y-.023);blush.quadraticCurveTo(x-.022,y-.02,x-.011,y+.022)
      blush.quadraticCurveTo(x+.004,y+.032,x+.006,y+.015);blush.quadraticCurveTo(x+.006,y-.018,x-.008,y-.023)
      thread(blush,['#b95364'],[x-.023,y-.027,.039,.064],'#be6272')
    }
  }
  const mouth=new Path2D()
  mouth.moveTo(-.141,.252)
  mouth.bezierCurveTo(-.142,.318,-.102,.350,-.028,.347)
  mouth.bezierCurveTo(.022,.348,.045,.339,.064,.320)
  mouth.bezierCurveTo(.077,.316,.088,.346,.105,.329)
  mouth.bezierCurveTo(.152,.304,.151,.223,.119,.190)
  mouth.bezierCurveTo(.084,.151,-.050,.153,-.096,.178)
  mouth.bezierCurveTo(-.130,.194,-.142,.209,-.141,.252)
  g.lineJoin='round'
  thread(mouth,['#df919e'],[-.147,.15,.299,.201],'#6a3648')
  g.strokeStyle='#6a3648'
  g.lineWidth=.011
  g.stroke(mouth)
  const m=new T.CanvasTexture(c)
  m.colorSpace=T.SRGBColorSpace
  m.anisotropy=8
  return new T.MeshStandardMaterial({map:m,transparent:true,alphaTest:.24,roughness:.93,depthWrite:true,side:T.DoubleSide})
}

function face(parent,mat){
  form(parent,mat,headShape,2.48)
  for(const sign of leftRight){
    pill(parent,mat,sign*.713,.481,-.006,.108,.121,.096).rotation.z=sign*-.18
    pill(parent,fabric(0xdbb7ae),sign*.766,.485,.037,.045,.061,.028).rotation.z=sign*-.18
  }
  const size=1024/860
  const graphic=grid(36,48,(u,v)=>{
    const x=(u-.5)*size,y=.82-(1-v)*size
    return [x,y,frontOfHead(x,clamp(y,.027,1.398))+.006]
  })
  const labels=mesh(parent,graphic,embroidery())
  labels.userData.decal=true
}

function wing(parent, sign, palettes){
  const item=group(parent,sign<0?'LeftWingBow':'RightWingBow',sign*.676,1.055,-.216)
  item.rotation.y=sign*.43
  item.rotation.z=sign*-.16
  const outer=[[.001,-.202],[.177,-.225],[.283,-.171],[.322,-.060],
    [.308,.011],[.365,.124],[.384,.235],[.350,.351],[.286,.426],
    [.172,.449],[.062,.404],[-.020,.323],[-.065,.185],[-.068,.029]]
  const reflected=outer.map(([x,y])=>[x*sign,y])
  const bulge=(x,y)=>.004+.06*(1-Math.abs(x-sign*.156)/.40)-.10*(y-.13)**2
  applique(item,palettes.navy,reflected,bulge,.079,[sign*.13,.14])
  const outline=new T.CatmullRomCurve3(reflected.map(([x,y])=>vec(x,y,bulge(x,y)+.039)),true)
  tube(item,palettes.wingThread,outline.getSpacedPoints(95).slice(0,-1),.008,true)
  const inner=[[.0,-.13],[.129,-.153],[.228,-.117],[.216,-.055],[.171,.005],
    [.245,.117],[.267,.224],[.232,.282],[.157,.281],[.068,.202],[.015,.111],[-.047,.026]]
  const lining=inner.map(([x,y])=>[x*sign,y])
  applique(item,palettes.wingLining,lining,(x,y)=>bulge(x,y)+.061,.041)
  applique(item,palettes.wingLining,lining,(x,y)=>bulge(x,y)-.024,.076)
  return item
}

function backHair(parent,material){
  const back=group(parent,'BackHair',0,1.137,-.27)
  const rear=group(back,'',0,-1.137,.27)
  rear.rotation.y=Math.PI

  // The same cross section forms the outside and inside of the felt, with rounded edges.
  const hemline=[
    [0,-.25],[.075,-.416],[.126,-.484],[.195,-.369],
    [.252,-.415],[.332,-.574],[.393,-.493],[.455,-.370],
    [.52,-.455],[.604,-.601],[.659,-.532],[.723,-.389],
    [.781,-.439],[.843,-.532],[.896,-.465],[.954,-.383],[1,-.245]
  ]
  const partings=[.185,.449,.719,.925]
  const roots=new T.Color(0x9fb8e8)
  const lengths=new T.Color(0xa8bced)
  const ends=new T.Color(0xc9b4dc)
  const cloth=grid(84,156,(u,v)=>{
    const circle=u*TAU
    const across=(1-Math.cos(circle))*.5
    const flow=1-(1-v)**1.34
    const [tip]=sampleProfile(hemline,across)
    const y=mix(1.438,tip,flow)
    const [w,d,z]=sampleProfile(headShape,clamp(y-.010,.410,1.429))
    const drape=T.MathUtils.smoothstep(flow,.018,.30)
    const belowHead=1-T.MathUtils.smoothstep(y,-.53,.27)
    const tips=T.MathUtils.smoothstep(flow,.58,1)
    const side=Math.abs(across-.5)*2
    const sway=.133*Math.sin(flow*3.65)*(1-.31*side)-.104*flow**2
    const curl=.087*tips*Math.sin(TAU*(across-.12))
    const angle=(across-.5)*mix(2.86,2.45,belowHead)+sway+curl
    const grain=Math.cos(TAU*(across*12+.22*Math.sin(flow*2.8)))
    const creaseWidth=mix(.051,.036,tips)
    const grooves=partings.reduce((sum,seam)=>sum+Math.exp(-(((across-seam)/creaseWidth)**2)),0)
    const loft=drape*(.020-mix(.028,.051,tips)*grooves+.003*grain)
    const edge=clamp((1-flow)/.13,0,1)
    const thickness=drape*.024*Math.sqrt(1-(1-edge)**2)
    const crownEdge=.160+.871*((1-Math.cos(angle))*.5)**3.65
    const crownV=clamp((y-crownEdge)/(1.452-crownEdge),0,1)
    const cap=mix(.033,.023,crownV)*T.MathUtils.smoothstep(1-crownV,0,.030)+.001
    const crownScale=1-T.MathUtils.smoothstep(y,1.427,1.453)
    const x=signedPow(Math.sin(angle),.806)*(w*crownScale+mix(cap-.014,.060,drape)-.026*belowHead)
    const depth=signedPow(Math.cos(angle),.806)*(d*crownScale+mix(cap-.014,.055,drape)-.102*belowHead)-z
    const headClearance=.082*T.MathUtils.smoothstep(y,-.38,.18)*(1-T.MathUtils.smoothstep(y,.62,1.07))
    const tipCurl=tips*(.060+.029*Math.cos(TAU*(across*3.5+.14)))
    const surface=depth+drape*(.070*side**2+.028*belowHead)+headClearance+tipCurl+loft+thickness*Math.sin(circle)
    const color=roots.clone().lerp(lengths,1-T.MathUtils.smoothstep(y,.35,1.21))
      .lerp(ends,1-T.MathUtils.smoothstep(y,-.59,.22))
      .multiplyScalar(1+drape*(.012*grain-.046*grooves))
    return [x,y,surface,...color]
  },true,true)
  setSurfaceUVs(cloth)
  mesh(rear,cloth,material)
  return back
}

const fringeLine=[
  [-1.10,.59],[-.94,.70],[-.80,.85],[-.67,.862],[-.54,.816],[-.478,.788],
  [-.412,.82],[-.335,.881],[-.267,.945],[-.227,.983],[-.194,.950],
  [-.143,.874],[-.093,.787],[-.058,.742],[-.022,.731],[.010,.756],
  [.045,.711],[.083,.698],[.115,.731],[.147,.816],[.176,.917],
  [.211,.997],[.239,.973],[.303,.900],[.386,.827],[.461,.784],
  [.519,.791],[.620,.854],[.743,.877],[.955,.70],[1.10,.59],
]
const fringePartings=[-.221,.216]
const crownBlue=new T.Color(0x9fb8e8)
const fringeBlue=new T.Color(0xb1c7ef)

function hairline(angle){
  const forehead=(1+Math.cos(angle))*.5
  const sides=.160+.871*forehead**3.65
  const [front]=sampleProfile(fringeLine,angle)
  return mix(front,sides,T.MathUtils.smoothstep(Math.abs(angle),.82,1.12))
}

function crownSurface(angle,y,edge){
  const v=clamp((y-edge)/(1.452-edge),0,1)
  const [w,d,offset]=sampleProfile(headShape,Math.min(1.429,y-.010))
  const cap=mix(.033,.023,v)*T.MathUtils.smoothstep(1-v,0,.030)
  const taper=1-T.MathUtils.smoothstep(y,1.427,1.453)
  const front=1-T.MathUtils.smoothstep(Math.abs(angle),.60,1.11)
  const drop=1-v
  const sweep=.30*drop*(1-drop)+.105*(1-drop)**2
  const partings=fringePartings.reduce((sum,part)=>sum+Math.exp(-(((angle-part+sweep)/.058)**2)),0)
  const centerFold=.49*Math.exp(-(((angle-.010+sweep*1.65)/.047)**2))
  const grooves=partings+centerFold
  const turnIn=1-T.MathUtils.smoothstep(v,0,.110)
  const tipTaper=mix(.62,1,T.MathUtils.smoothstep(v,.010,.17))
  const volume=front*T.MathUtils.smoothstep(drop,.045,.32)*((.036-.021*grooves)*tipTaper-.063*turnIn)
  const roundedCrown=.022*T.MathUtils.smoothstep(y,1.375,1.432)*Math.sqrt(clamp((1.452-y)/.020,0,1))
  const radius=cap+roundedCrown+.001
  const x=signedPow(Math.sin(angle),.806)*(w*taper+radius+volume*.34)
  const z=signedPow(Math.cos(angle),.806)*(d*taper+radius+volume)+offset
  const tint=front*T.MathUtils.smoothstep(drop,.28,.85)
  const color=crownBlue.clone().lerp(fringeBlue,tint*.84)
    .multiplyScalar(1-.048*grooves*tint)
  return [x,y,z,...color]
}

function crownHair(parent,material){
  return mesh(parent,grid(88,288,(u,v)=>{
    const angle=(u-.5)*TAU
    const edge=hairline(angle)
    const y=mix(edge,1.452,v)
    return crownSurface(angle,y,edge)
  },false,true),material)
}

function crownFront(x,y){
  let left=-Math.PI/2,right=Math.PI/2
  for(let i=0;i<17;i++){
    const angle=(left+right)*.5
    if(crownSurface(angle,y,hairline(angle))[0]<x)left=angle
    else right=angle
  }
  const angle=(left+right)*.5
  return crownSurface(angle,y,hairline(angle))[2]
}

function crownJewels(parent,mats){
  const headJewels=group(parent,'HeadJewels')
  const surface=(x,y)=>crownFront(x,y)+.005
  function pearls(points){
    const path=new T.CatmullRomCurve3(points.map(([x,y])=>vec(x,y,0)))
    const positions=path.getSpacedPoints(Math.ceil(path.getLength()/.019))
    beads(headJewels,mats.pearl,positions.map(({x,y})=>[x,y,surface(x,y)+.006]),.011)
  }
  for(const sign of leftRight){
    pearls([[0,1.354],[sign*.135,1.281],[sign*.274,1.253],[sign*.406,1.251],[sign*.514,1.277]])
    pearls([[0,1.356],[sign*.151,1.342],[sign*.291,1.347],[sign*.423,1.302],[sign*.513,1.278]])
    const flower=bloom(headJewels,mats.flower,mats.button,sign*.320,1.334,surface(sign*.32,1.334)+.008,.049,sign*.2)
    flower.rotation.x=-.46
    flower.rotation.y=sign*.38
  }
  pill(headJewels,mats.button,0,1.357,surface(0,1.357)+.013,.036,.033,.017).rotation.x=-.49
  applique(headJewels,mats.teal,[[0,1.336],[.057,1.258],[.012,1.177],[-.064,1.256]],surface,.030)
  return headJewels
}

function hair(parent,mats){
  crownHair(parent,mats.gradient)
  for(const sign of leftRight)wing(parent,sign,mats)

  const back=backHair(parent,mats.gradient)
  const locksFront=[]
  for(const sign of leftRight){
    const side=group(parent,sign<0?'LeftFeltLock':'RightFeltLock',sign*.410,1.235,.273)
    const control=[
      [sign*.395,1.302,.276,.087],[sign*.544,1.205,.349,.147],
      [sign*.647,.989,.395,.168],[sign*.695,.744,.364,.161],[sign*.695,.458,.373,.148],
      [sign*.682,.166,.403,.124],[sign*.617,-.086,.451,.095],[sign*.510,-.243+(sign===1?-.048:0),.410,.005],
    ].map(([x,y,z,w])=>[x-sign*.410,y-1.235,z-.273,w])
    const path=tuft(side,mats.gradient,control,[.86,0,sign*-.51],[0xb1c8f3,0xc3e0e4,0xe5a1d3],.32)
    const detail=Array.from({length:12},(_,i)=>{
      const {center,across,relaxed,width}=path(.44+i*.031)
      return center.clone().addScaledVector(across,sign*.09*width).addScaledVector(relaxed,-width*.325).toArray()
    })
    tube(side,mats.hairThread,detail,.0045)
    const t=path(.58)
    const p=t.center.clone().addScaledVector(t.relaxed,-t.width*.32)
    const flower=bloom(side,mats.flower,mats.button,...p,.058,sign*.21)
    flower.rotation.y=sign*.47
    const flare=[
      [sign*.66,.839,.055,.104],[sign*.748,.682,.066,.125],[sign*.821,.572,.107,.089],[sign*.927,.559,.174,.006]
    ].map(([x,y,z,w])=>[x-sign*.410,y-1.235,z-.273,w])
    tuft(side,mats.gradient,flare,[.80,.52,0],[0xb6c2e8,0xccc7e9,0xd4add4],.25)
    locksFront.push(side)
  }

  crownJewels(parent,mats)
  const pin=group(parent,'ButterflyClip',-.513,1.069,frontOfHead(-.513,1.064)+.104)
  pin.rotation.set(-.12,-.49,.18)
  for(const x of [-.044,.038])pill(pin,mats.button,x,-.109,0,.024,.087,.013).rotation.z=.38
  const clip=[
    [-.014,-.008],[-.074,-.050],[-.129,-.023],[-.104,.033],[-.140,.092],
    [-.162,.170],[-.078,.154],[-.019,.100],[.044,.140],[.146,.147],
    [.138,.070],[.088,.027],[.108,-.019],[.050,-.045]
  ]
  applique(pin,mats.teal,clip,()=>.008,.036,[-.006,.046])
  pill(pin,mats.pearl,0,.029,.048,.029,.033,.021)
  return {back,locksFront}
}


function hem(parent,mat, p){
  const start=(u)=>{
    const a=u*TAU
    const wave=Math.cos(a*p.folds+p.phase)
    const finer=Math.cos(a*2*p.folds+p.phase+.65)
    const front=Math.cos(a)
    return {a,
      x:(p.x+wave*p.amp+finer*.009)*Math.sin(a),
      y:p.bottom+p.drop*front+wave*(p.waveY??.017)+finer*(p.waveY??.017)*.39,
      z:(p.z+wave*p.amp+finer*.009)*Math.cos(a)+.024}
  }
  const geometry=grid(15,144,(u,v)=>{
    const {a,x,y,z}=start(u)
    const branch=(1-v)**1.19
    const gather=Math.sin(v*Math.PI)*(p.gather??.017)*Math.sin(a*(p.folds+2)+1.3)
    return [mix(Math.sin(a)*p.waist,x,branch)+gather*Math.sin(a),
      mix(y,p.top,v),
      mix(Math.cos(a)*p.waistZ,z,branch)+gather*Math.cos(a)]
  },false,true)
  mesh(parent,geometry,mat)
  if(p.binding){
    const edge=Array.from({length:144},(_,i)=>{
      const {x,y,z}=start(i/144)
      return [x,y+.002,z]
    })
    tube(parent,p.binding,edge,p.bindRadius??.006,true)
  }
}

function creamRuffle(parent,mat,x,y,z,rx,rz,depth,waves,matEdge){
  const item=group(parent,'',x,y,z)
  const spec={x:rx,z:rz,top:depth,bottom:0,waist:rx*.78,waistZ:rz*.79,phase:0,
    drop:.003,folds:waves,amp:.008,waveY:.007,binding:matEdge,bindRadius:.003}
  hem(item,mat,spec)
  return item
}

function dress(parent,m){
  form(parent,m.ivory,[
    [-.077,.014,.024,0],[.035,.311,.212,-.015],[.150,.345,.243,.009],
    [.268,.356,.253,.008],[.392,.343,.250,.010],[.461,.225,.195,.001],
    [.521,.116,.126,0],[.570,.053,.081,0],[.591,.002,.002,0]
  ],2.11)
  const neckTrim=[[ -.131,.501,.120],[-.092,.490,.154],[-.047,.481,.170],[0,.478,.177],
    [.047,.481,.170],[.093,.490,.154],[.131,.501,.120]]
  tube(parent,m.butterGold,neckTrim,.013)
  for(const [x,y,z] of neckTrim) pill(parent,m.pearl,x,y+.006,z+.012,.029,.018,.014)
  pill(parent,m.ribbon,0,.483,.198,.019,.023,.012)
  const base=[[-.35,.327],[-.291,.420],[-.200,.426],[-.080,.394],
    [.001,.370],[.088,.389],[.208,.427],[.308,.407],[.361,.311],
    [.343,.138],[.277,.080],[.009,.073],[-.269,.084],[-.347,.153]]
  const bodiceSurface=(x,y)=>.263-.89*x*x+.02*(1-y)
  applique(parent,m.front,base,bodiceSurface,.044,[0,.243])
  for(const sign of leftRight){
    const border=[[sign*.229,.421],[sign*.201,.349],[sign*.201,.238],
      [sign*.225,.149],[sign*.238,.105]]
    const points=border.map(([x,y])=>[x,y,bodiceSurface(x,y)+.043])
    tube(parent,m.azureThread,points,.005)
    stitch(parent,m.stitch,border.map(([x,y])=>[x+sign*.025,y,bodiceSurface(x+sign*.025,y)+.042]),14,.004)
    const strap=group(parent,'',sign*.306,.385,.171)
    strap.rotation.set(.07,sign*.26,sign*-.22)
    const edge=grid(14,32,(u,v)=>{
      const y=mix(-.030,.129,v),x=mix(-.035,.035,u)
      return [x+.014*Math.sin(v*TAU),y,.010+Math.cos(v*TAU*6)*.015*u]
    })
    mesh(strap,edge,m.icing)
  }
  const waistPanel=[[-.103,.273],[-.075,.094],[.078,.096],[.103,.268]]
  applique(parent,m.laceBase,waistPanel,(x,y)=>bodiceSurface(x,y)+.043,.012,[0,.177])
  for(const sign of leftRight){
    tube(parent,m.azureThread,[[sign*.078,.096,.323],[sign*.088,.180,.318],[sign*.095,.265,.315]],.004)
    for(let i=0;i<3;i++){
      const y=.106+i*.047
      tube(parent,m.ribbon,[[sign*.076,y,.324],[0,y+.021,.329],[-sign*.084,y+.044,.320]],.008)
    }
  }
  const pin=group(parent,'DressButterfly',0,.299,.343)
  pin.rotation.x=-.09
  for(const sign of leftRight){
    const wingPoints=[
      [.009,.026],[.068,.090],[.144,.121],[.188,.119],
      [.202,.087],[.180,.043],[.128,.017],[.172,-.021],
      [.148,-.072],[.096,-.081],[.072,-.110],[.029,-.093],[.013,-.049]
    ].map(([x,y])=>[x*sign,y])
    applique(pin,m.butterGold,wingPoints,()=>0,.020,[sign*.101,.020])
    tube(pin,m.goldThread,wingPoints.map(([x,y])=>[x,y,.012]),.006,true)
    for(const path of [
      [[.035,.037],[.091,.078],[.167,.091]],
      [[.039,.023],[.116,.051],[.169,.059]],
      [[.037,.001],[.083,.012],[.125,.006]],
      [[.034,-.020],[.087,-.017],[.138,-.035]],
      [[.031,-.039],[.073,-.046],[.109,-.065]]
    ]){
      tube(pin,m.goldThread,path.map(([x,y])=>[sign*x,y,.025]),.0043)
    }
  }
  pill(pin,m.goldThread,0,.019,.025,.030,.064,.023)
  pill(pin,m.ribbon,0,.031,.049,.020,.026,.014)
  const skirt=group(parent,'Skirt',0,.093,0)
  const skirtOptions={drop:.021,folds:10,phase:.34,amp:.025,gather:.009}
  hem(skirt,m.petticoat,{...skirtOptions,waist:.489,waistZ:.336,top:-.184,bottom:-.256,x:.541,z:.380,
    binding:m.creamThread,waveY:.012})
  hem(skirt,m.seafoam,{...skirtOptions,waist:.454,waistZ:.315,top:-.116,bottom:-.223,x:.576,z:.413,
    binding:m.seaThread,waveY:.017})
  hem(skirt,m.icing,{...skirtOptions,waist:.412,waistZ:.287,top:-.062,bottom:-.182,x:.557,z:.398,
    binding:m.creamThread,waveY:.016})
  hem(skirt,m.skirt,{...skirtOptions,waist:.324,waistZ:.218,top:.077,bottom:-.133,x:.546,z:.398,
    binding:m.azureThread,waveY:.015})
  hem(skirt,m.icing,{...skirtOptions,waist:.303,waistZ:.223,top:.118,bottom:.016,x:.432,z:.337,
    phase:.60,folds:12,amp:.026,drop:.009,binding:m.ribbon,waveY:.015,bindRadius:.004})
  for(const sign of leftRight){
    const bloomDetail=bloom(skirt,m.flower,m.button,sign*.317,-.111,.325,.060,sign*.41)
    bloomDetail.rotation.y=sign*.57
    const petalEdge=[[-.049,-.007],[-.071,-.029],[-.055,-.056],[-.010,-.048],[.009,-.023]]
    applique(bloomDetail,m.ribbon,petalEdge,()=>-.007,.010)
  }
  return skirt
}

function plushArm(body,sign,m) {
  const obj=group(body,sign<0?'LeftArm':'RightArm',sign*.326,.380,-.005)
  form(obj,m.ivory,[
    [-.325,.003,.003,.006],[-.300,.073,.069,.006],
    [-.236,.114,.112,.010],[-.156,.125,.117,.005],[-.074,.126,.120,0],
    [-.010,.113,.111,0],[.045,.076,.075,0],[.072,.003,.003,0]
  ])
  const wrist=group(obj,sign<0?'LeftElbow':'RightElbow',0,-.216,0)
  form(wrist,m.ribbon,[
    [-.044,.111,.111,.008],[-.022,.119,.117,.005],[.039,.120,.114,0],[.048,.111,.108,0]
  ])
  creamRuffle(wrist,m.icing,0,-.039,-.023,.137,.139,.020,11,m.creamThread)
  pill(wrist,m.ivory,0,-.103,.010,.105,.126,.101)
  tube(wrist,m.creamThread,[[sign*.021,-.219,.013],[sign*.059,-.196,.070],
    [sign*.078,-.140,.077],[sign*.065,-.085,.087]],.004)
  return {sign,shoulder:obj,elbow:wrist}
}

function plushLeg(parent,sign,m) {
  const leg=group(parent,sign<0?'LeftLeg':'RightLeg',sign*.203,0,0)
  const length=.157
  const thigh=new T.Bone(),shin=new T.Bone(),foot=new T.Bone()
  thigh.name=sign<0?'LeftThigh':'RightThigh'
  shin.name=sign<0?'LeftShin':'RightShin'
  foot.name=sign<0?'LeftFoot':'RightFoot'
  thigh.position.y=.462
  shin.position.y=-length
  foot.position.y=-length
  thigh.add(shin);shin.add(foot)
  leg.add(thigh)
  const profile=[
    [.003,.003,.003,.050],[.011,.092,.124,.056],[.033,.145,.166,.050],
    [.080,.160,.194,.052],[.144,.148,.174,.044],[.185,.127,.131,.016],
    [.222,.114,.117,.004],[.275,.119,.113,-.008],[.337,.121,.112,-.013],
    [.406,.114,.111,-.014],[.465,.090,.084,-.008],[.490,.002,.002,0]
  ]
  const geometry=grid(44,54,(u,v)=>{
    const y=mix(.003,.490,v)
    const [x,z,offset]=sampleProfile(profile,y)
    return [signedPow(Math.sin(u*TAU),.90)*x,y,signedPow(Math.cos(u*TAU),.90)*z+offset]
  },false,true)
  const idx=[],weights=[]
  const coords=geometry.getAttribute('position')
  for(let i=0;i<coords.count;i++){
    const y=coords.getY(i)
    if(y<.271){
      const blend=T.MathUtils.smoothstep(y,.166,.271)
      idx.push(1,2,0,0);weights.push(blend,1-blend,0,0)
    }else{
      const blend=T.MathUtils.smoothstep(y,.280,.390)
      idx.push(0,1,0,0);weights.push(blend,1-blend,0,0)
    }
  }
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  const boot=new T.SkinnedMesh(geometry,m.ivory)
  boot.frustumCulled=false
  leg.add(boot)
  parent.updateMatrixWorld(true)
  boot.bind(new T.Skeleton([thigh,shin,foot]))
  form(foot,m.ribbon,[[.045,.116,.119,.002],[.055,.126,.123,.002],[.080,.127,.123,.001],[.089,.118,.117,0]])
  creamRuffle(foot,m.icing,0,.039,-.023,.145,.146,.018,13,m.creamThread)
  tube(foot,m.creamThread,[[0,-.138,.172],[0,-.107,.226],[0,-.060,.243],[0,-.016,.211]],.005)
  return {sign,thigh,shin,foot,length}
}

export function buildCharacter(){
  if(!clothMaps)throw Error('Cloth texture is not ready')
  const m={
    ivory:fabric(cream), icing:fabric(frost,{side:T.DoubleSide}), petticoat:fabric(0xe2e5fa,{side:T.DoubleSide}),
    gradient:fabric(0xffffff,{vertexColors:true}),
    navy:fabric(0x19294d),wingLining:fabric(0x9ac7f2),teal:fabric(0x5bbacb),button:fabric(0xf6ca49),
    pearl:smooth(0xf4e9d4,{roughness:.26,metalness:.06}),flower:fabric(0xabc9f6),
    wingThread:smooth(0xa8b1ce),hairThread:smooth(0x647499),
    front:fabric(0xc3d1ed), skirt:fabric(0xaecbe6,{side:T.DoubleSide}),
    seafoam:fabric(0x76c7d4,{side:T.DoubleSide}),
    laceBase:fabric(0xcde8f4), ribbon:fabric(0x72b1d3,{roughness:.48,sheen:1,sheenColor:0xd6f0ff}),
    creamThread:smooth(0xe3d7cd),azureThread:smooth(0x809fbf),stitch:smooth(0x5e7194),seaThread:smooth(0x63aabe),
    butterGold:fabric(0xd4b375),goldThread:smooth(0x866845,{roughness:.54})
  }
  const root=group(null,'Ameki')
  const body=group(root,'Body',0,.464,0)
  const skirt=dress(body,m)
  const head=group(body,'Head',0,.516,.013)
  face(head,m.ivory)
  const hairParts=hair(head,m)
  const arms=leftRight.map(sign=>plushArm(body,sign,m))
  const legs=leftRight.map(sign=>plushLeg(root,sign,m))
  const posed=[root,body,head,skirt,hairParts.back,...hairParts.locksFront,
    ...arms.flatMap(({shoulder,elbow})=>[shoulder,elbow]),
    ...legs.flatMap(({thigh,shin,foot})=>[thigh,shin,foot])]
  return {root,body,head,skirt,arms,legs,...hairParts,posed}
}


export const duration = 2.04
export const phases = [{label:'待机', time:0},{label:'蓄力', time:.59},{label:'起跳', time:.72},
  {label:'腾空', time:.97},{label:'落地',time:1.31},{label:'回稳',time:1.64}]

const frames = [
  // time, hip dip, lean, arm swing, forward distance, lift, toe reach, follow-through
  [0,0,.01,0,0,0,0,0], [.11,-.012,.03,.04,0,0,0,.02],
  [.34,-.112,.19,.48,0,0,0,.15], [.59,-.249,.34,.72,0,0,0,.28],
  [.675,.020,.10,-.46,.026,.020,-.04,-.22], [.75,-.025,.11,-.83,.242,.343,-.11,-.35],
  [.96,-.097,.15,-.64,.99,.798,-.14,-.31], [1.14,-.05,.09,-.31,1.71,.494,.11,-.12],
  [1.26,-.024,.13,.10,2.12,.016,.12,.11], [1.34,-.179,.26,.33,2.12,0,.12,.30],
  [1.49,-.052,.05,.09,2.12,0,.12,.03], [1.69,.004,-.03,-.02,2.12,0,.12,-.04],
  [duration,0,.01,0,2.12,0,.12,0]
]

function motionAt(time) {
  const t = T.MathUtils.clamp(time, 0, duration)
  const k = frames.findIndex(frame=>frame[0] >= t)
  if (k <= 0) return frames[0].slice(1)
  const a = frames[k-1], b = frames[k]
  const u = (t-a[0])/(b[0]-a[0])
  // Hermite interpolation gives launch and impact continuous motion with one-sided velocities at contact.
  const prior = frames[Math.max(k-2,0)]
  const following = frames[Math.min(k+1,frames.length-1)]
  return a.slice(1).map((v,j)=>{
    const col = j+1
    if ((j === 3 || j === 4 || j === 5) && (a[0] <= .59 || b[0] >= 1.34)) {
      return T.MathUtils.lerp(v,b[col],u)
    }
    const span = b[0]-a[0]
    const m = (b[col]-prior[col])/(b[0]-prior[0])*span
    const n = (following[col]-v)/(following[0]-a[0])*span
    return (2*u**3-3*u**2+1)*v + (u**3-2*u**2+u)*m + (-2*u**3+3*u**2)*b[col] + (u**3-u**2)*n
  })
}


const down=vec(0,-1,0)

export function pose(fig,time){
  const [dip,lean,swing,forward,lift,reach,follow]=motionAt(time)
  fig.root.position.set(0,Math.max(0,lift),forward)
  fig.body.position.set(0,.464+dip*.80,-.090*Math.max(0,-dip/.249)+reach*.44)
  fig.body.rotation.x=lean
  fig.head.rotation.x=-lean*.62+follow*.093
  fig.skirt.rotation.x=-follow*.40
  fig.back.rotation.x=-follow*.34
  for(const [i,lock] of fig.locksFront.entries()){
    lock.rotation.x=-follow*.28
    lock.rotation.z=follow*.13*(i===0?-1:1)
  }
  for(const {shoulder,elbow,sign} of fig.arms){
    shoulder.rotation.set(swing,sign*-.07,sign*(.62+Math.abs(swing)*.17))
    elbow.rotation.x=-.055-Math.max(0,-swing)*.43
  }
  for(const {thigh,shin,foot,sign,length} of fig.legs){
    const hip=vec(-sign*.008,fig.body.position.y-.001,fig.body.position.z)
    const ankle=vec(sign*.012,.149+Math.max(0,lift)*(.040+sign*.025),reach+Math.max(0,lift)*sign*.073)
    const delta=ankle.clone().sub(hip)
    const midpoint=hip.clone().lerp(ankle,.5)
    const projection=Math.sqrt(Math.max(.00007,length*length-delta.lengthSq()/4))
    const direction=vec(0,delta.z,-delta.y).normalize()
    const knee=midpoint.addScaledVector(direction,projection)
    const upperQ=new T.Quaternion().setFromUnitVectors(down,knee.clone().sub(hip).normalize())
    const lowerQ=new T.Quaternion().setFromUnitVectors(down,ankle.clone().sub(knee).normalize())
    const footQ=new T.Quaternion().setFromEuler(new T.Euler(lift*.37,sign*.048,0))
    thigh.position.copy(hip)
    thigh.quaternion.copy(upperQ)
    shin.position.copy(knee).sub(hip).applyQuaternion(upperQ.clone().invert())
    shin.quaternion.copy(upperQ.clone().invert().multiply(lowerQ))
    foot.position.copy(ankle).sub(knee).applyQuaternion(lowerQ.clone().invert())
    foot.quaternion.copy(lowerQ.clone().invert().multiply(footQ))
  }
}
