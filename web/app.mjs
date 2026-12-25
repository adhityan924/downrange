import {simulate,examples,clearance,clamp,rad,rocket,flightCSV,checks,dt} from './flight.mjs';
import {drawScene,prepare,orbit} from './scene.mjs?v=4';
import {chart,channels,attitude,altitude,ruler} from './charts.mjs?v=4';
import {setupTraining} from './training.mjs?v=5';

const $=id=>document.getElementById(id);
const scene=$('scene'),instrument=attitude($('attitude'));
const starts={...examples};
const names={rules:'On/off rules',starter:'Starter',early:'Generation 10',trained:'Trained',economy:'Fuel saver',
  ppo:'PPO',sac:'Discrete SAC',dqn:'Double DQN',fixed0:'Fixed A',fixed1:'Fixed B',fixed2:'Fixed C',fixed3:'Fixed D'};
const specs={
  x:['Pad offset (m)',-50,50],y:['Center height (m)',30,175],
  vx:['Lateral speed (m/s)',-8,8],vy:['Vertical speed (m/s)',-38,-2],
  tilt:['Body tilt (°)',-24,24],fuel:['Fuel (kg)',100,1100],
  drift:['Wind (m/s²)',-2,2],gust:['Gust strength (m/s²)',0,2]
};
let models,result,frames,index,raf,origin,base,trace,training;
let dismissed=false,mode='chase',channel='vy',moveRuler;
const format=(n,d=1)=>Number(n.toFixed(d))===0?(0).toFixed(d):n.toFixed(d);
const start=() => starts[$('scenario').value];

function option(id,key,label){
  const box=$(id);
  const found=[...box.options].find(o=>o.value===key);
  if(found)found.text=label;
  else box.add(new Option(label,key));
}
function toggle(id,action){
  for(const button of $(id).children)button.onclick=()=>{
    for(const item of $(id).children)item.setAttribute('aria-pressed',item===button);
    action(button.value);
  };
}

const meters=['Main engine','Left jet','Right jet','Fuel remaining'].map(name=>{
  const meter=document.createElement('div');
  meter.className='meter';
  meter.innerHTML='<div class="row"><span>'+name+'</span><b></b></div><div class="track"><i></i></div>';
  $('meters').append(meter);
  return [meter.querySelector('b'),meter.querySelector('i')];
});
function meter(i,fraction,label){
  const [value,bar]=meters[i];
  value.textContent=label;
  bar.style.width=100*fraction+'%';
}
const telemetry=[
  ['height',s=>Math.max(0,clearance(s)),'m'],
  ['vertical',s=>s.vy,'m/s'],
  ['offset',s=>s.x,'m'],
  ['lateral',s=>s.vx,'m/s']
]
function profile([id,read,unit]){
  const values=frames.map(read)
  const high=Math.max(0,...values),low=Math.min(0,...values)
  const x=i=>100*frames[i].t/(result.final.t||1)
  const y=n=>2+18*(high-n)/(high-low||1)
  const points=values.map((v,i)=>x(i).toFixed(2)+','+y(v).toFixed(2)).join(' ')
  const node=$(id)
  node.parentElement.querySelector('svg.profile')?.remove()
  node.insertAdjacentHTML('afterend',`<svg viewBox="0 0 100 22" class="profile" aria-hidden="true">
    <path d="M0 ${y(0)}H100" stroke-dasharray="2 3"/>
    <polyline points="${points}" />
    <circle r="2.2"/>
  </svg>`)
  node.parentElement.title='Full simulated flight, independent scale. Dot marks the selected time.'
  const marker=node.nextElementSibling.querySelector('circle')
  return i=>{
    node.innerHTML=format(values[i])+' <small>'+unit+'</small>'
    marker.setAttribute('cx',x(i))
    marker.setAttribute('cy',y(values[i]))
  }
}
let profiles=[]
function dissolveLens(){
  $('lens')?.remove();
  if(!scene.width||!scene.height||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const lens=document.createElement('canvas');
  lens.id='lens';
  lens.setAttribute('aria-hidden','true');
  lens.width=Math.min(scene.width,1440);
  lens.height=Math.round(lens.width*scene.height/scene.width);
  const context=lens.getContext('2d');
  if(!context)return;
  // WebGL releases the previous frame after compositing. Redraw at the current sample.
  drawScene(scene,frames,index,mode,$('paths').getAttribute('aria-pressed')==='true');
  context.drawImage(scene,0,0,lens.width,lens.height);
  scene.after(lens);
  const fade=lens.animate([{opacity:1},{opacity:0,transform:'scale(1.075)'}],
    {duration:380,easing:'cubic-bezier(.2,.7,.35,1)',fill:'forwards'});
  fade.onfinish=()=>lens.remove();
}
function paint(){
  const s=frames[index],finished=index===frames.length-1;
  drawScene(scene,frames,index,mode,$('paths').getAttribute('aria-pressed')==='true');
  instrument(s);
  altitude($('tape'),Math.max(0,clearance(s)));
  moveRuler?.(s.t);
  trace?.move(index);
  $('seek').value=index;
  $('seek').setAttribute('aria-valuetext',s.t.toFixed(2)+' seconds');
  $('clock').textContent=s.t.toFixed(2)+' / '+result.final.t.toFixed(2)+' s';
  $('wind').textContent='Wind '+(s.wind<0?'← ':'→ ')+Math.abs(s.wind).toFixed(2)+' m/s²';
  const status=finished?result.status:raf?'Flying':index===0?'Ready':'Paused';
  if($('status').textContent!==status)$('status').textContent=status;
  $('status').className=finished?status==='Landed'?'good':'bad':raf?'live':'';
  if(!finished)dismissed=false;
  $('propulsion').textContent=finished?'Last thrust command':'Propulsion';
  panels();
  for(const update of profiles)update(index)
  $('tilt').textContent=format(s.theta/rad,2)+'°';
  $('nozzle').textContent=format(s.gimbal/rad,2)+'°';
  $('spin').textContent=format(s.omega/rad,2)+'°/s';
  meter(0,s.throttle,format(s.throttle*rocket.main)+' kN · '+format(100*s.throttle,0)+'%');
  meter(1,s.left,format(s.left*rocket.jet,2)+' kN');
  meter(2,s.right,format(s.right*rocket.jet,2)+' kN');
  meter(3,s.fuel/start().fuel,format(s.fuel)+' / '+start().fuel+' kg');
}
function panels(){
  $('outcome').hidden=index!==frames.length-1||dismissed||!$('graphs').hidden;
  $('conditions').hidden=!$('outcome').hidden||!$('graphs').hidden;
}
function verdict(){
  const s=result.final;
  const contact=clearance(s)<.0001;
  $('reason').textContent=result.status+' · '+(contact?'First contact':'Flight stopped')+' at '+s.t.toFixed(2)+' s. Used '+format(result.burn)+' kg of fuel.'+(s.fuel===0?' No fuel remaining.':'');
  $('criteria').replaceChildren();
  if(!contact)return;
  const criteria=checks(s);
  const labels=['Both feet over pad','Vertical ≤ 2.5 m/s','Lateral ≤ 1.25 m/s','Tilt ≤ 6°','Spin ≤ 10°/s'];
  Object.values(criteria).forEach((ok,i)=>{
    const span=document.createElement('span');
    span.textContent=labels[i]+' · '+(ok?'Pass':'Fail');
    if(!ok)span.className='fail';
    $('criteria').append(span);
  });
}
function plot(){
  if(!frames||$('flight').hidden)return;
  moveRuler=ruler($('ticks'),result.final.t);
  moveRuler?.(frames[index].t);
  if($('graphs').hidden)return;
  const [title,read]=channels[channel];
  $('axis').textContent=title;
  trace=chart($('trace'),frames.map(s=>[s.t,read(s)]));
  trace?.move(index);
}
function playButton(){
  $('play').setAttribute('aria-label',raf?'Pause':index===frames.length-1?'Replay':'Play');
  $('play').innerHTML='<svg viewBox="0 0 16 16">'+(raf?'<path d="M2 1h4v14H2zm8 0h4v14h-4z"/>':'<path d="M3 1l12 7-12 7z"/>')+'</svg>';
}
function stop(){
  if(raf)cancelAnimationFrame(raf);
  raf=null;
}
function seek(i){
  stop();
  index=clamp(i,0,frames.length-1);
  paint();playButton();
}
function tick(now){
  const t=base+(now-origin)*Number($('speed').value)/1000;
  if(t>=result.final.t){seek(frames.length-1);return}
  const next=Math.max(0,Math.floor(t/dt+1e-8));
  if(index!==next){index=next;paint()}
  raf=requestAnimationFrame(tick);
}
function play(){
  if(raf){seek(index);return}
  if(index===frames.length-1)index=0;
  base=frames[index].t;origin=performance.now();
  raf=requestAnimationFrame(tick);
  playButton();paint();
}
function simulateFlight(preview=false){
  stop();
  result=simulate(start(),models[$('policy').value],true);
  frames=result.frames;
  profiles=telemetry.map(profile)
  $('seek').max=frames.length-1;
  index=preview?frames.findIndex(s=>s.y<=15.5):0;
  if(index<0)index=0;
  verdict();plot();seek(index);
}
function workspace(showTraining){
  seek(index);
  $('flight').hidden=showTraining;
  $('training').hidden=!showTraining;
  $('export').hidden=showTraining;
  $('flightTab').setAttribute('aria-pressed',!showTraining);
  $('trainingTab').setAttribute('aria-pressed',showTraining);
  if(showTraining)training.draw();
  else {plot();paint()}
}
function fly(id,weights,label){
  models[id]=weights;
  option('policy',id,label);
  $('policy').value=id;
  workspace(false);
  simulateFlight();
  $('play').focus({preventScroll:true});
}

function init(data){
  models={...data.models};
  for(const name of Object.keys(starts))option('scenario',name,name);
  for(const [key,name] of Object.entries(names))option('policy',key,name);
  $('policy').value='trained';
  $('load').hidden=true;$('flight').hidden=false;
  $('export').disabled=false;
  training=setupTraining(data,names,fly,weights=>{
    models.session=weights;
    option('policy','session','My controller');
    if($('policy').value==='session')simulateFlight();
  });
  simulateFlight(true);
  $('policy').onchange=$('scenario').onchange=()=>simulateFlight();
  $('play').onclick=play;
  $('restart').onclick=()=>seek(0);
  $('dismiss').onclick=()=>{dismissed=true;panels();$('end').focus()};
  $('end').onclick=()=>{
    dismissed=false;
    if(!$('graphs').hidden)$('showTrace').click();
    seek(frames.length-1);
  };
  $('seek').oninput=e=>seek(+e.target.value);
  $('speed').onchange=()=>{base=frames[index].t;origin=performance.now()};
  toggle('camera',value=>{
    if(value!==mode)dissolveLens();
    mode=value;scene.dataset.view=mode;
    $('hint').hidden=mode!=='orbit';
    $('paths').disabled=mode==='onboard';
    paint();
  });
  scene.onpointerdown=e=>{
    if(mode==='orbit')scene.setPointerCapture(e.pointerId);
  };
  scene.onpointermove=e=>{
    if(mode==='orbit'&&scene.hasPointerCapture(e.pointerId)){orbit(e.movementX,e.movementY);paint()}
  };
  $('camera').onkeydown=e=>{
    if(mode!=='orbit'||!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    orbit((e.key==='ArrowRight')*15-(e.key==='ArrowLeft')*15,(e.key==='ArrowDown')*15-(e.key==='ArrowUp')*15);
    paint();
  };
  $('paths').onclick=()=>{
    $('paths').setAttribute('aria-pressed',$('paths').getAttribute('aria-pressed')!=='true');
    paint();
  };
  $('showTrace').onclick=()=>{
    $('graphs').hidden=!$('graphs').hidden;
    panels();
    $('showTrace').setAttribute('aria-expanded',!$('graphs').hidden);
    plot();
  };
  $('hideTrace').onclick=()=>{$('showTrace').click();$('showTrace').focus()};
  toggle('channels',value=>{channel=value;plot()});
  $('trace').onclick=e=>{
    const t=trace.fraction(e.clientX-$('trace').getBoundingClientRect().left)*result.final.t;
    const midpoint=(frames.at(-2).t+result.final.t)/2;
    seek(t>=midpoint?frames.length-1:Math.round(t/dt));
  };
  $('flightTab').onclick=()=>workspace(false);
  $('trainingTab').onclick=()=>workspace(true);
  $('export').onclick=()=>{
    const a=document.createElement('a');
    a.download='downrange-'+$('scenario').value.toLowerCase().replaceAll(' ','-')+'-'+$('policy').value+'.csv';
    a.href=URL.createObjectURL(new Blob([flightCSV(frames)],{type:'text/csv'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };
  $('edit').onclick=()=>{
    seek(index);
    $('fields').replaceChildren();
    for(const [key,[name,min,max]] of Object.entries(specs)){
      const label=document.createElement('label');
      label.textContent=name;
      const input=document.createElement('input');
      Object.assign(input,{type:'number',name:key,min,max,step:'any',required:true,value:start()[key]});
      label.append(input);$('fields').append(label);
    }
    $('settings').showModal();
  };
  $('params').onsubmit=e=>{
    e.preventDefault();
    const values={...start()};
    for(const field of $('fields').querySelectorAll('input'))values[field.name]=field.valueAsNumber;
    starts.Custom=values;option('scenario','Custom','Custom');
    $('scenario').value='Custom';$('settings').close();simulateFlight();
  };
  $('cancel').onclick=()=>$('settings').close();
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf)seek(index)});
  new ResizeObserver(()=>{if(!$('flight').hidden){paint();plot()}}).observe($('stage'));
}
$('method').onclick=()=>{if(raf)seek(index);$('notes').showModal()};
$('close').onclick=()=>$('notes').close();
try{
  await prepare(scene);
  const response=await fetch('policies.json');
  if(!response.ok)throw Error('Missing policies');
  const data=await response.json();
  const guidance=await fetch('guidance.json');
  if(!guidance.ok)throw Error('Missing guidance checkpoints');
  const {runs,models,scores}=await guidance.json();
  Object.assign(data.models,models);
  Object.assign(data.scores,scores);
  init(Object.assign(data,runs));
}catch(error){
  console.error(error);
  $('load').hidden=false;$('flight').hidden=true;
  $('load').textContent=error.message;
}
