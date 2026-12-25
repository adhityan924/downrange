import * as T from './assets/three.module.min.js';

export function makePaths(scene){
  const group=new T.Group();
  scene.add(group);
  let previous;
  const line=(paint)=>{
    const strip=new T.Line(new T.BufferGeometry(),paint);
    group.add(strip);
    return strip;
  };
  const flown=line(new T.LineBasicMaterial({color:0x70f5ff}));
  const projection=line(new T.LineDashedMaterial({color:0xffc572,dashSize:.7,gapSize:.43}));
  const markers=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`void main(){
      gl_PointSize=13.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.4,.94,1.,exp(-r*8.)+.5*(1.-smoothstep(.08,.15,r)));
    }`
  }));
  group.add(markers);
  const touch=new T.Mesh(new T.RingGeometry(.65,.72,48),new T.MeshBasicMaterial({color:0xffc572,side:T.DoubleSide}));
  touch.rotation.x=-Math.PI/2;
  group.add(touch);
  return (frames,index,visible,wide)=>{
    group.visible=visible;
    if(!visible)return;
    if(previous!==frames){
      const samples=frames.map(s=>new T.Vector3(s.x,s.y,0));
      for(const geometry of [flown.geometry,projection.geometry,markers.geometry])geometry.dispose();
      flown.geometry=new T.BufferGeometry().setFromPoints(samples);
      projection.geometry=flown.geometry.clone();
      markers.geometry=new T.BufferGeometry().setFromPoints(samples.filter((_,i)=>i%10===0));
      projection.computeLineDistances();
      const end=frames.at(-1);
      touch.position.set(end.x,.04,0);
      touch.visible=end.y<8;
      previous=frames;
    }
    projection.material.scale=wide?.39:1;
    flown.geometry.setDrawRange(0,index+1);
    projection.geometry.setDrawRange(index,frames.length-index);
    markers.geometry.setDrawRange(0,Math.floor(index/10)+1);
  };
}
