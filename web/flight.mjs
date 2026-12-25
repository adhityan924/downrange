import {guidance} from './guidance.mjs';
export const dt = 0.05, rad = Math.PI/180;
export const rocket = {dry:9000, main:220, jet:4, gimbal:8, gravity:9.81, pad:8};
export const clamp = (value, low, high) => Math.max(low,Math.min(high,value));
export const limits = {vx:1.25, vy:2.5, tilt:6, spin:10};

export const examples = {
  'Coastal approach': {x:-25, y:116, vx:1, vy:-21, tilt:7, drift:0.15, gust:0.24, phase:1.2, fuel:900},
  'Crosswind': {x:28, y:136, vx:-1, vy:-19, tilt:-9, drift:0.65, gust:0.72, phase:2, fuel:900},
  'Late burn': {x:10, y:64, vx:-3, vy:-29, tilt:11, drift:-0.3, gust:0.3, phase:4, fuel:600},
  'Low fuel': {x:-18, y:120, vx:0, vy:-22, tilt:5, drift:0.1, gust:0.3, phase:0, fuel:320}
};

export function random(seed){
  let state=seed>>>0;
  return ()=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return state/4294967296;
  };
}

export function starts(seed,n){
  const rng=random(seed), between=(a,b)=>a+rng()*(b-a);
  return Array.from({length:n},()=>({
    x:between(-34,34), y:between(86,154), vx:between(-4,4), vy:between(-27,-14),
    tilt:between(-15,15), drift:between(-.65,.65), gust:between(0,.7),
    phase:between(0,Math.PI*2), fuel:between(720,1000)
  }));
}

export function initial(start){
  return {t:0,x:start.x,y:start.y,vx:start.vx,vy:start.vy,theta:start.tilt*rad,
    omega:0,fuel:start.fuel,wind:0,throttle:0,gimbal:0,left:0,right:0};
}

// Positive angle rotates clockwise. The thrust at the base turns the nose the other way.
function feedback(s,w){
  const [braking,gain,sink,position,velocity,wind,turn,damping,vector,assist]=w;
  const h=Math.max(0,s.y-6);
  const target=Math.sqrt(2*braking*h+sink*sink);
  const lift=rocket.gravity+braking*h/(h+6)-gain*(s.vy+target);
  const lean=clamp(-position*s.x-velocity*s.vx-wind*s.wind,-.46,.46);
  const steer=turn*(lean-s.theta)-damping*s.omega;
  s.gimbal=clamp(-vector*steer,-rocket.gimbal*rad,rocket.gimbal*rad);
  s.throttle=clamp(lift*(rocket.dry+s.fuel)/(rocket.main*1000*Math.max(.65,Math.cos(s.theta+s.gimbal))),0,1);
  s.left=clamp(assist*steer,0,1);
  s.right=clamp(-assist*steer,0,1);
}

function switching(s){
  const target=s.y>65?19:s.y>28?11:s.y>12?5:1.2;
  s.throttle=s.vy < -target?1:0;
  const drift=s.x+4*s.vx;
  const lean=Math.abs(drift)<2?0:-Math.sign(drift)*7*rad;
  const error=lean-s.theta-.65*s.omega;
  const turn=Math.abs(error)<rad?0:Math.sign(error);
  s.gimbal=-turn*2*rad;
  s.left=turn>0 ? .25 : 0;
  s.right=turn<0 ? .25 : 0;
}

export function control(s,w){
  if(w==='rules')switching(s);
  else feedback(s,w);
  const need=dt*(rocket.main*s.throttle/2.55+rocket.jet*(s.left+s.right)/1.2);
  if(need>s.fuel){
    const fraction=s.fuel/need;
    s.left*=fraction;s.right*=fraction;s.throttle*=fraction;
  }
}

export function clearance(s){
  const c=Math.cos(s.theta),a=Math.abs(Math.sin(s.theta));
  return s.y-Math.max(6*c+3*a,-6*c+1.15*a);
}

export function step(s){
  const main=1000*rocket.main*s.throttle, side=1000*rocket.jet*(s.left-s.right);
  const mass=rocket.dry+s.fuel;
  const ax=(main*Math.sin(s.theta+s.gimbal)+side*Math.cos(s.theta))/mass+s.wind;
  const ay=(main*Math.cos(s.theta+s.gimbal)-side*Math.sin(s.theta))/mass-rocket.gravity;
  const angular=(4*side-5*main*Math.sin(s.gimbal))/(mass*12.3);
  const before=clearance(s);
  const x=s.x, y=s.y, angle=s.theta;
  function advance(h){
    s.x=x+(s.vx+.5*ax*h)*h;
    s.y=y+(s.vy+.5*ay*h)*h;
    s.theta=angle+(s.omega+.5*angular*h)*h;
  }
  let h=dt;
  advance(h);
  const contact=clearance(s)<=0;
  if(contact&&before>0){
    let lo=0, hi=dt;
    for(let i=0;i<20;i++){
      h=(lo+hi)/2;
      advance(h);
      if(clearance(s)>0)lo=h;else hi=h;
    }
  }
  s.t+=h;
  s.vx+=ax*h;s.vy+=ay*h;s.omega+=angular*h;
  s.fuel=Math.max(0,s.fuel-h*(main/2550+Math.abs(side)/1200));
  if(s.fuel<1e-8)s.fuel=0;
  return contact;
}

export function checks(s){
  const span=Math.abs(s.x-6*Math.sin(s.theta))+3*Math.abs(Math.cos(s.theta));
  return {
    'Off pad':span<=rocket.pad,
    'Hard landing':Math.abs(s.vy)<=limits.vy,
    'Lateral drift':Math.abs(s.vx)<=limits.vx,
    'Excess tilt':Math.abs(s.theta)<=limits.tilt*rad,
    'Excess spin':Math.abs(s.omega)<=limits.spin*rad
  };
}

export function simulate(start,weights,record=false){
  const s=initial(start),frames=record?[]:null;
  let status='Timeout',effort=0,command=weights;
  for(let i=0;i<500;i++){
    let contact=clearance(s)<=0;
    if(!contact){
      s.wind=start.drift+start.gust*(.7*Math.sin(1.37*s.t+start.phase)+.3*Math.sin(2.61*s.t));
      if(weights?.algorithm&&i%20===0)command=guidance(weights,s);
      control(s,command);
      if(record)frames.push({...s});
      const previous=s.t;
      contact=step(s);
      effort+=(s.t-previous)*(s.left+s.right+Math.abs(s.gimbal));
    }
    if(contact){
      const failures=Object.entries(checks(s)).filter(([,ok])=>!ok);
      status=failures[0]?.[0]??'Landed';
      break;
    }
    if(Math.abs(s.theta)>Math.PI*.5){status='Tumbled';break}
    if(Math.abs(s.x)>200||s.y>250){status='Out of range';break}
  }
  if(record)frames.push({...s});
  return {frames,status,final:s,burn:start.fuel-s.fuel,effort};
}

export function flightCSV(frames){
  const head='time_s,center_x_m,center_y_m,foot_clearance_m,vx_m_s,vy_m_s,tilt_deg,spin_deg_s,wind_m_s2,fuel_kg,main_kN,gimbal_deg,left_kN,right_kN';
  const rows=frames.map(s=>[s.t,s.x,s.y,Math.max(0,clearance(s)),s.vx,s.vy,s.theta/rad,s.omega/rad,
    s.wind,s.fuel,rocket.main*s.throttle,s.gimbal/rad,rocket.jet*s.left,rocket.jet*s.right].map(v=>v.toFixed(6)).join(','));
  return [head,...rows].join('\r\n')+'\r\n';
}
