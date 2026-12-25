import {simulate,rocket} from './flight.mjs';
import {testStarts,stressStarts} from './search.mjs';

export function samplePaths(weights,stress){
  return (stress?stressStarts():testStarts()).slice(0,48).map(start=>{
    const {frames,status}=simulate(start,weights,true);
    const points=frames.filter((_,i)=>i%4===0);
    if(points.at(-1)!==frames.at(-1))points.push(frames.at(-1));
    return {landed:status==='Landed',points};
  });
}

export function showPaths(weights,stress){
  const paths=samplePaths(weights,stress);
  const landed=paths.filter(p=>p.landed).length;
  const box=document.getElementById('pathsPlot');
  document.getElementById('setName').textContent=stress?'Stress':'Standard';
  document.getElementById('counts').textContent=landed+' landed · '+(48-landed)+' failed · First 48 test flights';
  let width=50,height=150;
  for(const {points} of paths)for(const s of points){
    width=Math.max(width,Math.abs(s.x));
    height=Math.max(height,s.y-6);
  }
  const dx=Math.ceil(width/50)*25,dy=Math.ceil(height/150)*30;
  const x=v=>195+75*v/dx,y=v=>225-40*v/dy;
  let grid='';
  for(let a=0;a<=5*dy;a+=dy){
    grid+='<path d="M34 '+y(a)+'h326" stroke="#243750"/><text x="26" text-anchor="end" y="'+(y(a)+4)+'">'+a+'</text>';
  }
  for(let a=-2*dx;a<=2*dx;a+=dx){
    grid+='<path d="M'+x(a)+' 16V225" stroke="#243750"/><text text-anchor="middle" x="'+x(a)+'" y="244">'+a+'</text>';
  }
  const trails=paths.map(({landed,points})=>{
    const d=points.map(s=>x(s.x).toFixed(1)+','+y(s.y-6).toFixed(1)).join(' ');
    return '<polyline points="'+d+'" fill="none" stroke="'+(landed?'#71edff':'#ff9475')+'" stroke-width="1.15" opacity=".61"/>';
  });
  box.innerHTML='<svg viewBox="0 0 372 250" role="img" aria-label="Lateral offset and centre height above upright touchdown, in metres" font-size="11" fill="#a9bcd3">'+
    '<text x="1" y="11">m</text>'+grid+trails.join('')+'<path d="M'+x(-rocket.pad)+' 225H'+x(rocket.pad)+'" stroke="#ffe3a2" stroke-width="4"/></svg>';
}
