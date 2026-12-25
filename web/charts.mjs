import {rad,rocket} from './flight.mjs';

export const channels={
  vy:['Vertical speed · m/s',s=>s.vy],
  throttle:['Main thrust · kN',s=>s.throttle*rocket.main],
  theta:['Body tilt · degrees',s=>s.theta/rad],
  fuel:['Fuel remaining · kg',s=>s.fuel]
};

export function chart(box,points,domain=null){
  const w=box.clientWidth,h=box.clientHeight;
  if(!w||!h)return;
  const left=39,right=w-17,top=13,bottom=h-25;
  const last=points.at(-1)[0];
  const values=points.map(p=>p[1]);
  const [min,max]=domain??[Math.min(0,Math.floor(Math.min(...values))),Math.max(1,Math.ceil(Math.max(...values)))];
  const x=t=>left+t/last*(right-left),y=v=>bottom-(v-min)/(max-min)*(bottom-top);
  const line=points.map(([t,v])=>x(t).toFixed(2)+','+y(v).toFixed(2)).join(' ');
  const ticks=domain?(w<460?4:8):(w<460?3:6);
  let grid='';
  for(let i=0;i<=ticks;i++){
    const t=i*last/ticks;
    grid+='<text x="'+x(t)+'" y="'+(h-6)+'" text-anchor="middle">'+Number(t.toFixed(1))+'</text>';
  }
  for(let i=0;i<=2;i++){
    const v=min+(max-min)*i/2;
    grid+='<path d="M'+left+' '+y(v)+'H'+right+'" stroke="#28384b"/><text text-anchor="end" x="'+(left-8)+'" y="'+(y(v)+4)+'">'+v+'</text>';
  }
  box.innerHTML=`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" font-size="11" fill="#a6bdce">
    ${grid}<polygon points="${left},${bottom} ${line} ${right},${bottom}" fill="#45d9ff" opacity=".07"/>
    <polyline points="${line}" fill="none" stroke="#73e6ff" stroke-width="2" stroke-linejoin="round"/>
    <g><path d="M0 ${top}V${bottom}" stroke="#ffb869" stroke-width="1.6"/><circle r="5" fill="#ffb869" stroke="white" stroke-width="2"/></g>
  </svg>`;
  const cursor=box.querySelector('g');
  return {
    move(i){
      const [t,v]=points[i];
      cursor.setAttribute('transform','translate('+x(t)+' 0)');
      cursor.lastElementChild.setAttribute('cy',y(v));
    },
    fraction(px){return Math.max(0,Math.min(1,(px-left)/(right-left)))}
  };
}

export function attitude(box){
  box.innerHTML=`<circle r="45" fill="#0a1523" stroke="#58869f"/>
    <path d="M-45 0A45 45 0 0 1 45 0Z" fill="#19354b"/>
    <path d="M-58 0H58 M0 -46V45" stroke="#6999b7" stroke-dasharray="4 3"/>
    <g id="body"><path d="M0 -31Q6 -26 6 -18V9L11 17V20L4 17H-4L-11 20V17L-6 9V-18Q-6 -26 0 -31" fill="#d2eeff"/>
    <path d="M-6 -9h12" stroke="#fff" stroke-width="3"/>
    <path id="vector" d="M0 18V39" stroke="#ffb869" stroke-width="4" stroke-linecap="round"/></g>`;
  const body=box.querySelector('#body'),vector=box.querySelector('#vector');
  return s=>{
    body.setAttribute('transform','rotate('+s.theta/rad+')');
    vector.setAttribute('transform','rotate('+s.gimbal/rad*4+' 0 18)');
    vector.setAttribute('opacity',s.throttle?1:0);
  };
}

export function altitude(box,value){
  const unit=value>40?2:1;
  let marks='';
  for(let i=Math.max(0,Math.floor(value/unit)-10);i<=value/unit+10;i++){
    const y=119+(value/unit-i)*12;
    if(y<7||y>231)continue;
    marks+='<path stroke="#d7edffbd" d="M3 '+y+'h'+(i%5?9:20)+'"/>';
    if(i%5===0)marks+='<text x="28" y="'+(y+4)+'">'+i*unit+'</text>';
  }
  box.innerHTML='<g fill="#fff" font-family="monospace" font-size="12">'+marks+
    '<path d="M1 119l10-15h84v30H11Z" fill="#071728" stroke="#7ae6ff"/>'+
    '<text x="51" y="125" font-size="17" text-anchor="middle" fill="#94edff">'+value.toFixed(1)+'</text></g>';
}

export function ruler(box,end){
  const w=box.clientWidth;
  if(!w)return;
  const total=w<430?4:8;
  let lines='';
  for(let i=0;i<=total*10;i++){
    const x=4+(w-8)*i/(10*total);
    lines+='<path stroke="#9bb2cc" opacity="'+(i%5?.35:.83)+'" d="M'+x+' 22v-'+(i%10===0?17:i%5?6:11)+'"/>';
    if(i%10===0)lines+='<text x="'+x+'" y="41" text-anchor="'+(i===0?'start':i===total*10?'end':'middle')+'">'+(end*i/(10*total)).toFixed(1)+'s</text>';
  }
  box.innerHTML='<svg viewBox="0 0 '+w+' 48" preserveAspectRatio="none" font-size="10.5" fill="#acbdd0">'+lines+
    '<g><path d="M0 4V29" stroke="#ffbd65" stroke-width="1.8"/><path d="M-4 1H4L0 8Z" fill="#ffbd65"/></g></svg>';
  const cursor=box.querySelector('g');
  return t=>cursor.setAttribute('transform','translate('+(4+(w-8)*t/end)+' 0)');
}
