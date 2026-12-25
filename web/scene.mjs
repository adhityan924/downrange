import * as T from './assets/three.module.min.js';
import {clamp} from './flight.mjs';

const vec=(...v)=>new T.Vector3(...v);
const camera=new T.PerspectiveCamera(43,1,.08,6000);
const world=new T.Scene();
let renderer,vehicle,atmosphere,flame,paths;
let yaw=.93,pitch=.54;
const lights=new T.HemisphereLight(0xd9eaff,0x495577,1.78);
const key=new T.DirectionalLight(0xfff0d8,2.5);
key.position.set(-6,7,3);
const rim=new T.DirectionalLight(0x87ceff,2.6);
rim.position.set(2,4,-6);
world.add(key,rim,lights);

export async function prepare(canvas){
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false})||canvas.getContext('webgl',{antialias:true,alpha:false});
  if(!context)throw Error('WebGL is unavailable. Enable hardware acceleration and reload the page.');
  renderer=new T.WebGLRenderer({canvas,context,antialias:true});
  renderer.setClearColor(0x101827);
  const [{makeBooster},{makeDeck},{makeHorizon},{makePlume},{makePaths}]=await Promise.all([
    import('./booster.mjs'),import('./deck.mjs'),import('./horizon.mjs?v=3'),import('./plume.mjs?v=3'),import('./paths.mjs?v=3')]);
  vehicle=makeBooster();
  world.add(vehicle.group,makeDeck());
  atmosphere=makeHorizon(world);
  flame=makePlume(world,vehicle.group);
  paths=makePaths(world);
}

export function orbit(dx,dy){
  yaw-=dx*.009;
  pitch=clamp(pitch+dy*.008,.04,1.43);
}

function position(s,mode,frames,w,h){
  const focus=vec(s.x,s.y,0);
  const small=w<=850;
  const right=small?0:Math.min(w*.26,328);
  const usable=w-right;
  const upper=small?141:67,lower=small?139:110;
  const height=Math.max(230,h-upper-lower);
  const fit=h/height;
  const aspect=usable/height;
  camera.aspect=w/h;
  camera.setViewOffset(w,h,right*.44,(lower-upper)*.5,w,h);
  camera.up.set(0,1,0);
  let angle=small?.41:.28,elev=.108,range;
  camera.fov=43;
  if(mode==='chase'){
    const near=clamp((32-s.y)/12,0,1);
    focus.y-=near*Math.min(5.5,s.y*.35);
    range=Math.max(24+near*clamp(s.y-6,0,12),22/aspect);
    focus.x-=clamp(s.x*.22,-2,2);
  }else if(mode==='orbit'){
    angle=yaw;elev=pitch;
    focus.y-=Math.min(4,s.y*.3);
    range=Math.max(34,22/aspect);
  }else if(mode==='wide'){
    const xs=frames.map(f=>f.x),ys=frames.map(f=>f.y);
    const left=Math.min(-9,...xs)-5,rightEdge=Math.max(9,...xs)+5;
    const top=Math.max(...ys)+9;
    focus.set((left+rightEdge)/2,top*.5,0);
    range=Math.max(top+12,(rightEdge-left)/aspect)*1.35;
    angle=.09;elev=.05;
  }else if(mode==='pad'){
    camera.position.set(6.7,1.1,7.8);
    const distance=camera.position.distanceTo(focus);
    camera.fov=clamp(2*Math.atan(Math.max(8,5/aspect)*fit/distance)*180/Math.PI,18,108);
  }else if(mode==='onboard'){
    const body=vehicle.group;
    camera.position.copy(body.localToWorld(vec(.35,3,2.2)));
    focus.copy(body.localToWorld(vec(0,-9,-.55)));
    camera.up.set(0,0,-1);
    camera.fov=86;
  }
  if(mode!=='pad'&&mode!=='onboard'){
    const r=range*fit;
    camera.position.set(Math.sin(angle)*Math.cos(elev),Math.sin(elev),Math.cos(angle)*Math.cos(elev)).multiplyScalar(r).add(focus);
  }
  camera.lookAt(focus);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

export function drawScene(canvas,frames,index,mode,showPaths=true){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h||!vehicle)return;
  const dpr=Math.min(window.devicePixelRatio,1.7,Math.sqrt(2600000/(w*h)));
  if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){
    renderer.setPixelRatio(dpr);
    renderer.setSize(w,h,false);
  }
  const s=frames[index],finished=index===frames.length-1;
  vehicle.group.position.set(s.x,s.y,0);
  vehicle.group.rotation.z=-s.theta;
  vehicle.update(s,finished);
  position(s,mode,frames,w,h);
  atmosphere(camera,s,finished);
  paths(frames,index,showPaths&&mode!=='onboard',mode==='wide');
  flame(s,finished);
  renderer.render(world,camera);
}
