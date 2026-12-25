import test from 'node:test';
import assert from 'node:assert/strict';
import {initial, control, step, clearance, checks, simulate, starts, flightCSV} from './web/flight.mjs';

const upright = {x:0, y:80, vx:0, vy:0, tilt:0, drift:0, gust:0, phase:0, fuel:1000};
const hover = Array(10).fill(0);
const degree = Math.PI/180;
const near = (a,b,tolerance=1e-9) => assert.ok(Math.abs(a-b)<=tolerance, a+' ≠ '+b);

test('unpowered motion follows gravity and horizontal wind acceleration',()=>{
  const s=initial({...upright,vx:-2,vy:-3});
  s.wind=.4;
  assert.equal(step(s),false);
  near(s.t,.05);
  near(s.x,-2*.05+.2*.05**2);
  near(s.y,80-3*.05-9.81*.05**2/2);
  near(s.vy,-3-9.81*.05);
  near(s.vx,-2+.4*.05);
  assert.equal(s.fuel,1000);
});

test('an angled main engine pushes right and turns the nose left',()=>{
  const s=initial(upright);
  s.gimbal=8*degree;
  s.throttle=1;
  step(s);
  const horizontal=220000*Math.sin(8*degree);
  near(s.vx,horizontal*.05/10000);
  near(s.vy,(22*Math.cos(8*degree)-9.81)*.05);
  near(s.omega,-5*horizontal*.05/(10000*12.3));
  near(s.theta,s.omega*.05/2);
  near(s.fuel,1000-220000*.05/2550);
});

test('opposing side jets generate opposite impulses and equal fuel use',()=>{
  for(const sign of [-1,1]){
    const s=initial(upright);
    s[sign===1?'left':'right']=1;
    step(s);
    near(s.vx,sign*.02);
    near(s.vy,-9.81*.05);
    near(s.omega,sign*4*4000*.05/(10000*12.3));
    near(s.fuel,1000-4000*.05/1200);
  }
});

test('saturation respects both nozzle limits and shares the last fuel',()=>{
  const w=[0,2,0,1,0,0,10,0,1,1];
  const start={...upright,x:10,vy:-30};
  const full=initial(start);
  control(full,w);
  assert.deepEqual([full.throttle,full.left,full.right],[1,0,1]);
  near(full.gimbal,8*degree);
  const low=initial({...start,fuel:.1});
  control(low,w);
  near(low.throttle,.1/(.05*(220000/2550+4000/1200)));
  near(low.throttle,low.right);
  step(low);
  assert.equal(low.fuel,0);
  control(low,w);
  assert.deepEqual([low.throttle,low.left,low.right],[0,0,0]);
  const vy=low.vy;
  step(low);
  near(low.vy,vy-9.81*.05);
});

test('contact is solved within the step and bills only elapsed propellant',()=>{
  const s=initial({...upright,y:6.04,vy:-2});
  s.throttle=98100/220000;
  assert.equal(step(s),true);
  near(s.t,.02,1e-7);
  near(clearance(s),0,1e-6);
  near(s.fuel,1000-98100*.02/2550,5e-6);
});

test('a trial starting at ground contact cannot spend fuel or advance time',()=>{
  const start={...upright,y:6,vy:-3};
  const flight=simulate(start,hover,true);
  assert.equal(flight.status,'Hard landing');
  assert.deepEqual(flight.frames,[initial(start)]);
  assert.equal(flight.effort,0);
  assert.equal(flight.burn,0);
});

test('steering effort stops at the interpolated contact time',()=>{
  const flight=simulate({...upright,x:1,y:6.02,vy:-1},[0,0,0,1,0,0,10,0,1,1],true);
  assert.equal(flight.frames.length,2);
  assert.ok(flight.final.t>0 && flight.final.t<.05);
  near(flight.effort,flight.final.t*(1+8*degree));
});

test('touchdown limits include exact boundaries and account for both feet',()=>{
  const base={...initial(upright),y:6,x:-5,vx:-1.25,vy:-2.5,omega:10*degree};
  assert.ok(Object.values(checks(base)).every(Boolean));
  for(const [key,change] of [
    ['Off pad',{x:5.0001}],['Lateral drift',{vx:1.251}],['Hard landing',{vy:-2.501}],
    ['Excess tilt',{theta:-6.01*degree}],['Excess spin',{omega:-10.01*degree}]
  ]){
    const result=checks({...base,...change});
    assert.deepEqual(Object.keys(result).filter(k=>!result[k]),[key]);
  }
  const tilted={...base,x:5,theta:6*degree};
  near(clearance(tilted),6-6*Math.cos(6*degree)-3*Math.sin(6*degree));
  assert.ok(Object.values(checks(tilted)).every(Boolean));
  assert.equal(checks({...tilted,x:-5})['Off pad'],false);
});

test('a gentle landing outside the platform remains a miss',()=>{
  for(const [x,status] of [[5,'Landed'],[5.1,'Off pad']]){
    const flight=simulate({...upright,x,y:7,vy:-1},hover,true);
    assert.equal(flight.status,status);
    near(flight.final.t,1,1e-7);
    near(flight.final.y,6,1e-7);
    assert.deepEqual(flight.frames.at(-1),flight.final);
  }
});

test('reflecting the flight swaps left and right without changing vertical motion',()=>{
  const a={...upright,x:-12,vx:3,vy:-22,tilt:9,drift:.4,gust:.2};
  const b={...a,x:12,vx:-3,tilt:-9,drift:-.4,gust:-.2};
  const w=[2,1,1,.008,.04,.1,3,2,.1,.3];
  const left=simulate(a,w,true),right=simulate(b,w,true);
  assert.equal(left.status,right.status);
  assert.equal(left.frames.length,right.frames.length);
  left.frames.forEach((p,i)=>{
    const q=right.frames[i];
    for(const key of ['x','vx','theta','omega','gimbal','wind'])near(p[key],-q[key]);
    for(const key of ['y','vy','fuel','t','throttle'])near(p[key],q[key]);
    near(p.left,q.right);
    near(p.right,q.left);
  });
});

test('deterministic seeds, bounded hover and replay export agree',()=>{
  assert.deepEqual(starts(25,3),starts(25,3));
  assert.notDeepEqual(starts(25,3),starts(26,3));
  const run=simulate(upright,hover,true);
  assert.equal(run.status,'Timeout');
  assert.equal(run.frames.length,501);
  near(run.final.t,25);
  near(run.final.y,80);
  assert.deepEqual(run.final,simulate(upright,hover).final);
  const csv=flightCSV(run.frames).trim().split('\r\n');
  assert.equal(csv.length,502);
  assert.equal(csv[0].split(',').length,14);
  const first=csv[1].split(',').map(Number);
  near(first[3],74);
  near(first[10],98.1);
  near(Number(csv.at(-1).split(',')[0]),25);
});
