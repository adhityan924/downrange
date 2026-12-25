import * as T from './assets/three.module.min.js';
import {clamp,random} from './flight.mjs';

function texture(cloud){
  const el=document.createElement('canvas');
  el.width=el.height=128;
  const ctx=el.getContext('2d'),rng=random(732);
  for(let i=0;i<(cloud?100:1);i++){
    const x=cloud?32+rng()*64:64,y=cloud?32+rng()*64:64,r=cloud?14+rng()*18:64;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,cloud?'#ffffff49':'white');
    g.addColorStop(.36,cloud?'#ffffff18':'#ffffff59');
    g.addColorStop(1,'#ffffff00');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  }
  return new T.CanvasTexture(el);
}

export function makePlume(scene,body){
  const pivot=body.getObjectByName('gimbal'),burn=new T.Group();
  pivot.add(burn);
  burn.position.y=-.86;
  const flare=texture(false),smoke=texture(true);
  const rng=random(742);
  const sprites=(count,parent,cloud)=>Array.from({length:count},()=>{
    const material=new T.SpriteMaterial({map:cloud?smoke:flare,transparent:true,depthWrite:false,
      blending:cloud?T.NormalBlending:T.AdditiveBlending});
    const sprite=new T.Sprite(material);
    sprite.material.rotation=rng()*6;
    parent.add(sprite);
    return sprite;
  });
  const fire=sprites(36,burn,false),mist=sprites(36,scene,true);
  const lamp=new T.PointLight(0xff8735,0,20,1.7);
  lamp.position.y=-.42;burn.add(lamp);
  const spill=new T.PointLight(0xffa03b,0,15,1.6);
  scene.add(spill);
  return (s,finished)=>{
    const power=finished?0:s.throttle;
    const flicker=1+.05*Math.sin(81*s.t);
    const heat=clamp((14-s.y)/10,0,1);
    burn.visible=power>0;
    lamp.intensity=power*45*flicker;
    spill.position.set(s.x,1.3,0);
    spill.intensity=heat*power*90;
    const length=Math.min(s.y-5.28,(3.2+power*6)*flicker);
    fire.forEach((sprite,i)=>{
      const f=i/fire.length;
      const width=(1.45+.5*Math.sin(f*30-s.t*5))*(1-f*.7);
      sprite.scale.setScalar(i===0?6:width);
      sprite.material.color.setRGB(1,.16+.82*(1-f)**3,.04+.75*(1-f)**6);
      sprite.material.opacity=i===0?.38:Math.min(1,1.5*(1-f)*Math.sqrt(power));
      sprite.position.set(Math.sin(11*s.t+i)*f*.12,-length*f,0);
    });
    mist.forEach((sprite,i)=>{
      const a=i*2.39996,f=(s.t*.79+i*.319)%1;
      const r=f*(4+4*heat),spread=clamp(1.65-f,0,1);
      const y=(.32+f*f*1.6)*heat+(s.y-5.7-length*(.46+f*.88))*(1-heat);
      sprite.position.set(s.x+Math.cos(a)*r+s.wind*f,Math.max(.18,y),Math.sin(a)*r);
      sprite.scale.setScalar((1.5+f*3)*(1+heat*.32));
      sprite.material.color.setRGB(.49+.4*heat*spread,.55,.65-.14*heat);
      sprite.material.opacity=(1-f)*(.11+.38*heat)*Math.min(1,s.throttle*2);
      sprite.visible=s.throttle>0;
    });
  };
}
