import * as T from './assets/three.module.min.js';

const pi=Math.PI;
const metal=(color,metalness=.42,roughness=.4)=>new T.MeshStandardMaterial({color,metalness,roughness});

function fuselage(){
  const shell=metal(0xf7fbff,.14,.34);
  if(typeof document==='undefined')return shell;
  const skin=document.createElement('canvas');
  skin.width=1024;
  skin.height=1280;
  const c=skin.getContext('2d');
  const ink='#142135';
  function rect(x,y,w,h,color){
    c.fillStyle=color;
    c.fillRect(x,y,w,h);
  }
  const paint=c.createLinearGradient(0,0,0,1280);
  for(const [p,col] of [[0,'#99a7b8'],[.09,'#ffffff'],[.74,'#e2e8ed'],[.88,'#a2aebc'],[1,'#44505d']])paint.addColorStop(p,col);
  rect(0,0,1024,1280,paint);
  for(let x=0;x<1024;x+=128){
    rect(x+63,0,2,1280,'#172b441f');
    rect(x+64,0,2,1280,'#ffffff44');
    rect(x+8,1055,112,83,'#4a556465');
    for(let j=0;j<8;j++)rect(x+16+j*12,1065,6,58,'#28394b');
  }
  for(const y of [21,185,210,390,795,1006,1022,1152,1208]){
    rect(0,y,1024,3,'#28426065');
    rect(0,y+3,1024,2,'#ffffff77');
    for(let x=0;x<1024;x+=16)rect(x,y-6,2,2,'#233243a0');
  }
  rect(0,160,1024,22,ink);
  rect(0,182,1024,9,'#ff8f37');
  rect(0,1142,1024,10,'#ff9334');
  rect(0,1164,1024,80,ink);
  c.textAlign='center';
  for(let x=0;x<=1024;x+=256){
    c.fillStyle=ink;
    c.font='900 144px Arial,sans-serif';
    c.fillText('01',x,351);
    c.save();
    c.translate(x,566);
    c.scale(.69,.69);
    c.fill(new Path2D('M0 -140L119 109L0 46L-119 109Z'));
    c.fillStyle='#f07724';
    c.fill(new Path2D('M0 63L35 85L0 156L-35 85Z'));
    c.restore();
    c.save();
    c.translate(x,845);
    c.rotate(pi/2);
    c.font='bold 51px Arial,sans-serif';
    c.fillText('DOWNRANGE',0,17);
    c.restore();
    rect(x-27,110,54,23,ink);
    rect(x-67,1182,134,42,'#9dadc5');
    for(let i=-1;i<=1;i++)rect(x-14+i*43,1187,28,32,ink);
  }
  shell.map=new T.CanvasTexture(skin);
  shell.map.colorSpace=T.SRGBColorSpace;
  shell.map.anisotropy=4;
  return shell;
}

function attach(group,geometry,material,y){
  const part=new T.Mesh(geometry,material);
  part.position.y=y;
  group.add(part);
  return part;
}

function buildFrame(group){
  const black=metal(0x182435,.34),steel=metal(0xa1b8cb),silver=metal(0xcbd6df,.26);
  const light=new T.MeshBasicMaterial({color:0x96eaff});
  const amber=new T.MeshBasicMaterial({color:0xffa657});
  const cylinder=new T.CylinderGeometry(1,1,1,48);
  const pipe=new T.CylinderGeometry(1,1,1,10);
  const cube=new T.BoxGeometry();
  const axis=new T.Vector3(0,1,0);
  const parts=new Map();
  function piece(geometry,material,center,size,rotation=new T.Quaternion()){
    if(!parts.has(geometry))parts.set(geometry,new Map());
    const batches=parts.get(geometry);
    if(!batches.has(material))batches.set(material,[]);
    batches.get(material).push(new T.Matrix4().compose(center,rotation,new T.Vector3(...size)));
  }
  function ring(y,r,h,m){
    piece(cylinder,m,new T.Vector3(0,y,0),[r,h,r]);
  }
  function spar(a,b,r,m){
    const direction=b.clone().sub(a);
    const length=direction.length();
    piece(pipe,m,a.clone().lerp(b,.5),[r,length,r],new T.Quaternion().setFromUnitVectors(axis,direction.normalize()));
  }

  attach(group,new T.CylinderGeometry(1.05,1.05,8.25,64),fuselage(),1.075);
  ring(5.48,1.065,.56,black);
  ring(5.26,1.084,.07,steel);
  ring(5.79,1.08,.08,silver);
  attach(group,new T.CylinderGeometry(.89,1.05,.15,48),steel,5.905);
  ring(5.99,.72,.02,black);
  ring(-3.57,1.055,1.04,black);
  ring(-3.09,1.08,.08,steel);
  ring(-4.10,1.07,.09,steel);
  ring(-4.23,.88,.19,black);
  ring(-4.36,.48,.12,steel);

  for(let i=0;i<4;i++){
    const yaw=pi/4+i*pi/2;
    const rotation=new T.Quaternion().setFromAxisAngle(axis,yaw);
    const v=(radius,y,z=0)=>new T.Vector3(radius,y,z).applyQuaternion(rotation);
    const box=(m,at,w,h,d)=>piece(cube,m,at,[w,h,d],rotation);
    box(black,v(1.05,1.0),.11,7.75,.12);
    box(steel,v(1.111,.95),.018,7.3,.05);
    for(const y of [-2.48,.18,2.72,4.3])box(steel,v(1.085,y),.11,.07,.2);

    const foot=Math.sqrt(18);
    const ankle=v(foot,-5.79);
    box(black,v(foot,-5.93),.66,.14,.56);
    box(steel,v(foot,-5.815),.32,.09,.38);
    box(amber,v(foot+.31,-5.89),.065,.05,.32);
    box(black,v(1.05,-1.91),.3,.58,.32);
    const hinge=v(1.1,-1.8);
    const piston=hinge.clone().lerp(ankle,.58);
    spar(hinge,ankle,.082,steel);
    spar(hinge,piston,.145,black);
    spar(piston,piston.clone().lerp(ankle,.045),.153,silver);
    for(const side of [-1,1]){
      const root=v(.94,-3.93,side*.43);
      spar(root,ankle,.11,black);
      spar(root,root.clone().lerp(ankle,.14),.121,steel);
      spar(root,hinge.clone().lerp(ankle,.76),.041,steel);
    }
    box(black,v(1.14,4.51),.38,.46,.44);
    for(const side of [-1,1])box(steel,v(1.76,4.51,side*.5),1.02,.22,.055);
    for(const r of [1.26,2.26])box(steel,v(r,4.51),.055,.23,1.04);
    for(let j=-2;j<=2;j++){
      box(black,v(1.76+j/6,4.51),.025,.18,1);
      box(black,v(1.76,4.51,j/6),1,.18,.025);
    }
    box(light,v(2.29,4.51),.025,.053,.44);
    box(light,v(1.075,5.58),.04,.06,.24);
  }
  for(const [geometry,batches] of parts){
    for(const [material,matrices] of batches){
      const mesh=new T.InstancedMesh(geometry,material,matrices.length);
      matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
      group.add(mesh);
    }
  }
}

function sideJet(group,sign){
  const unit=new T.Group();
  group.add(unit);
  unit.position.set(sign*1.03,4,0);
  unit.rotation.z=-sign*pi/2;
  attach(unit,new T.CylinderGeometry(.115,.16,.22,12),metal(0x233247),.11);
  const vapor=new T.MeshBasicMaterial({color:0xa3ebff,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const jet=attach(unit,new T.CylinderGeometry(.23,.06,1,16),vapor,.22);
  return power=>{
    jet.visible=power>0;
    const density=Math.sqrt(power);
    jet.scale.set(.4+density,.06+1.7*density,.4+density);
    jet.position.y=.22+.5*jet.scale.y;
    vapor.opacity=.86*density;
  };
}

export function makeBooster(){
  const group=new T.Group();
  buildFrame(group);
  const jets=[sideJet(group,-1),sideJet(group,1)];
  const pivot=new T.Group();
  pivot.name='gimbal';
  pivot.position.y=-4.42;
  group.add(pivot);
  const bell=metal(0x3c4758,.56);
  const fire=new T.MeshBasicMaterial({color:0xffe8aa});
  attach(pivot,new T.CylinderGeometry(.28,.55,.86,40,1,true),bell,-.43);
  attach(pivot,new T.CylinderGeometry(.535,.535,.01,40),fire,-.84);
  attach(pivot,new T.CylinderGeometry(.559,.559,.045,40,1,true),metal(0xb2afaa),-.8375);

  function update(s,finished){
    pivot.rotation.z=-s.gimbal;
    const power=finished?0:s.throttle;
    fire.color.setHex(power>0?0xffebbc:0x14171f);
    bell.emissive.setHex(0xff5011).multiplyScalar(.46*power);
    jets[0](finished?0:s.left);
    jets[1](finished?0:s.right);
  }
  return {group,update};
}
