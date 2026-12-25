import * as T from './assets/three.module.min.js'
import {random,rocket} from './flight.mjs'

function artwork(size,paint){
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  c.translate(size/2,size/2)
  paint(c)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

function paintDeck(c){
  const rand=random(714),white='#edede2',gold='#ffb345'
  const box=(color,x,y,w,h)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function ring(color,r,width,dash=[]){
    c.beginPath()
    c.arc(0,0,r,0,Math.PI*2)
    c.strokeStyle=color
    c.lineWidth=width
    c.setLineDash(dash)
    c.stroke()
  }
  box('#111925',-512,-512,1024,1024)
  for(let x=-512;x<512;x+=128){
    for(let y=-512;y<512;y+=64){
      box(['#303c4a','#364251','#36414f','#34404e'][Math.floor(rand()*4)],x+1,y+1,127,63)
      box('#53606b',x+1,y+1,126,1)
      for(const ox of [5,123])for(const oy of [5,59])box('#162431',x+ox,y+oy,2,2)
    }
  }
  ring(white,350,14)
  ring('#a8b3ba',330,3)
  ring(white,379,7,[8,Math.PI*379/60-8])
  ring(gold,230,16)
  ring(white,77,5)
  const heat=c.createRadialGradient(0,0,0,0,0,232)
  heat.addColorStop(0,'#08070add')
  heat.addColorStop(.45,'#21171470')
  heat.addColorStop(1,'#23232900')
  box(heat,-235,-235,470,470)
  for(let i=0;i<4;i++){
    box('#0e1824',-356,470,712,44)
    box('#c1cbd4',-344,461,688,4)
    box('#a9b7be',-341,503,682,3)
    for(let x=-321;x<330;x+=18)box('#3b4954',x,474,13,25)
    for(const side of [-1,1]){
      box('#14202c',side*268-45,390,90,51)
      for(let j=-38;j<40;j+=6)box('#586574',side*268+j,396,3,39)
    }
    box(white,-3,10,6,110)
    box(gold,-9,200,18,67)
    box(white,-9,323,18,62)
    box(white,-53,406,106,6)
    for(const x of [-89,77])box(gold,x,388,12,44)
    c.save()
    c.rotate(Math.PI/4)
    box('#151f29',-122,554,244,49)
    c.transform(1,0,-.52,1,302,0)
    for(let x=-100;x<113;x+=30)box(gold,x,560,15,38)
    c.restore()
    c.rotate(Math.PI/2)
  }
  c.fillStyle=white
  c.font='bold 42px monospace'
  c.textAlign='center'
  for(let i=0;i<2;i++){
    c.fillText('D 01',0,313)
    c.rotate(Math.PI)
  }
  for(let i=0;i<16000;i++){
    box(rand()<.5?'#ffffff12':'#00000018',rand()*1024-512,rand()*1024-512,rand()*20,1+rand()*2)
  }
}

function glow(c){
  const g=c.createRadialGradient(0,0,0,0,0,32)
  g.addColorStop(0,'#ffffff')
  g.addColorStop(.08,'#ffffffe6')
  g.addColorStop(.22,'#ffffff60')
  g.addColorStop(.52,'#ffffff16')
  g.addColorStop(1,'#ffffff00')
  c.fillStyle=g
  c.fillRect(-32,-32,64,64)
}

export function makeDeck(){
  const deck=new T.Group()
  const r=rocket.pad, b=r*.67
  const shape=new T.Shape([[-b,-r],[b,-r],[r,-b],[r,b],[b,r],[-b,r],[-r,b],[-r,-b]]
    .map(([x,y])=>new T.Vector2(x,y)))
  const surface=new T.ShapeGeometry(shape)
  const {position,uv}=surface.attributes
  for(let i=0;i<position.count;i++){
    uv.setXY(i,position.getX(i)/(2*r)+.5,position.getY(i)/(2*r)+.5)
  }
  const map=artwork(1024,paintDeck)
  const pad=new T.Mesh(surface,new T.MeshStandardMaterial({
    map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.38,roughness:.74,metalness:.13
  }))
  pad.rotation.x=-Math.PI/2
  pad.receiveShadow=true
  deck.add(pad)
  const hull=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:1.92,bevelEnabled:false}),
    new T.MeshStandardMaterial({color:0x253245,roughness:.65,metalness:.45}))
  hull.rotation.x=-Math.PI/2
  hull.position.y=-1.96
  hull.scale.set(.96,.96,1)
  deck.add(hull)

  const beams=[],lamps=[],matrix=new T.Matrix4()
  function bar(yaw,x,y,z,w,h,d,color,angle=0){
    matrix.makeRotationY(yaw)
    const center=new T.Vector3(x,y,z).applyMatrix4(matrix)
    matrix.multiply(new T.Matrix4().makeRotationZ(angle))
    matrix.scale(new T.Vector3(w,h,d)).setPosition(center)
    beams.push([matrix.clone(),color])
  }
  for(let i=0;i<8;i++){
    const yaw=i*Math.PI/4,corner=i%2
    const z=corner?(r+b)/Math.SQRT2:r
    const span=corner?(r-b)*Math.SQRT2:2*b
    bar(yaw,0,-.12,z-.26,span,.24,.52,0x596575)
    bar(yaw,0,-.88,z-.22,span,.09,.18,0x92a4b2)
    bar(yaw,0,-1.36,z-.27,span,.14,.14,0xc47b38)
    const slots=corner?4:10, length=span/slots
    for(let j=0;j<slots;j++){
      const x=-span/2+(j+.5)*length
      bar(yaw,x,-.54,z-.23,Math.hypot(.66,length),.082,.1,0x617288,(j%2?1:-1)*Math.atan2(.66,length))
      if(j%2===0)bar(yaw,x-length/2,-.84,z-.2,.12,1.24,.19,0x43566e)
    }
    for(const u of corner?[0]:[-.45,-.225,0,.225,.45]){
      const p=new T.Vector3(u*span,.09,z-.1).applyAxisAngle(new T.Vector3(0,1,0),yaw)
      lamps.push([p,corner?0xff872a:0x68deff])
      bar(yaw,u*span,-.01,z-.1,.28,.11,.24,0x1c2635)
    }
  }
  const frame=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.58}),beams.length)
  beams.forEach(([transform,color],i)=>{
    frame.setMatrixAt(i,transform)
    frame.setColorAt(i,new T.Color(color))
  })
  deck.add(frame)
  const geometry=new T.BufferGeometry().setFromPoints(lamps.map(([p])=>p))
  geometry.setAttribute('color',new T.Float32BufferAttribute(lamps.flatMap(([,color])=>new T.Color(color).toArray()),3))
  deck.add(new T.Points(geometry,new T.PointsMaterial({
    size:2.4,map:artwork(64,glow),vertexColors:true,blending:T.AdditiveBlending,
    depthWrite:false,transparent:true,toneMapped:false
  })))
  return deck
}
