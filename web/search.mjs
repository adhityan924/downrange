import {clamp,random,starts,simulate,rad} from './flight.mjs';

export const starter=[3,.55,3,.003,.032,.02,1.5,.18,.065,.3];
const spread=[1.1,.74,1.4,.008,.048,.05,2.8,1,.045,.48];
const bounds=[[.25,5],[.1,5],[.25,5],[0,.05],[0,.28],[0,.19],[.6,16],[.1,7],[.01,.23],[.05,2]];
export const testStarts=()=>starts(941297,200);

export function reward(result,fuelPrice){
  const {status,final:s,burn,effort}=result;
  const end=status==='Landed'?120:status==='Timeout'||status==='Out of range'||status==='Tumbled'?-160:0;
  return end-2*Math.abs(s.x)-5*Math.abs(s.vx)-3*Math.abs(s.vy)
    -Math.abs(s.theta/rad)-.4*Math.abs(s.omega/rad)-fuelPrice*burn-.6*effort;
}
export function evaluate(w,cases,price){
  let landed=0,score=0,fuel=0,successfulFuel=0;
  const outcomes={};
  for(const start of cases){
    const result=simulate(start,w);
    score+=reward(result,price);
    fuel+=result.burn;
    outcomes[result.status]=(outcomes[result.status]??0)+1;
    if(result.status==='Landed'){
      landed++;successfulFuel+=result.burn;
    }
  }
  return {n:cases.length,landed,score:score/cases.length,meanFuel:fuel/cases.length,
    landingFuel:landed?successfulFuel/landed:null,outcomes};
}

export function train({initial=starter,price=.02,rounds=32,seed=3825,fine=false}={},progress=()=>{}){
  const rng=random(seed),validation=starts(52734,48);
  const normal=()=>Math.sqrt(-2*Math.log(1-rng()))*Math.cos(2*Math.PI*rng());
  let mean=[...initial],sd=spread.map(x=>fine?.35*x:x);
  const curve=[];
  let best;
  function assess(weights,round){
    const validationRun=evaluate(weights,validation,price);
    const entry={round,weights,...validationRun};
    curve.push(entry);
    if(!best||entry.score>best.score)best=entry;
    progress({round,rounds,landed:entry.landed,n:entry.n,score:entry.score});
  }
  assess(mean,0);
  for(let round=1;round<=rounds;round++){
    const batch=starts(Math.floor(rng()*4294967296),12);
    const population=Array.from({length:32},()=>{
      const w=mean.map((v,i)=>clamp(v+sd[i]*normal(),...bounds[i]));
      return {w,score:evaluate(w,batch,price).score};
    });
    const elite=population.sort((a,b)=>b.score-a.score).slice(0,7);
    mean=mean.map((v,i)=>elite.reduce((sum,e)=>sum+e.w[i],0)/elite.length);
    sd=sd.map((v,i)=>{
      const variance=elite.reduce((sum,e)=>sum+(e.w[i]-mean[i])**2,0)/elite.length;
      return Math.max(.035*spread[i],.35*v+.65*Math.sqrt(variance));
    });
    assess(mean,round);
  }
  return {seed,price,rounds,attempts:rounds*32*12,curve,best};
}

export function stressStarts(){
  return starts(721351,200).map(s=>({
    ...s, x:1.45*s.x, vx:1.6*s.vx,vy:1.22*s.vy, gust:1.8*s.gust, drift:2*s.drift, fuel:.83*s.fuel
  }));
}

export function benchmark(w){
  return {
    standard:evaluate(w,testStarts(),.02),
    stress:evaluate(w,stressStarts(),.02)
  };
}
