import {random,starts,simulate} from './flight.mjs';
import {evaluate,reward} from './search.mjs';
import {modes,forward,greedy} from './guidance.mjs';

const gamma=.98, temperature=.08;
const zeros=n=>Array(n).fill(0);
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
export function probabilities(logits){
  const max=Math.max(...logits),weights=logits.map(z=>Math.exp(z-max));
  const sum=weights.reduce((a,b)=>a+b);
  return weights.map(w=>w/sum);
}

function network(rng,n){
  const layer=(rows,cols)=>Array.from({length:rows},()=>zeros(cols).map(()=>.6*(rng()-.5)));
  const net={input:layer(12,8),output:layer(n,13)};
  const rows=[...net.input,...net.output],blank=()=>rows.map(r=>zeros(r.length));
  const grad=blank(),m=blank(),v=blank();
  let t=0,count=0;
  function backward(x,h,delta){
    count++;
    for(let j=0;j<13;j++){
      let d=0;
      for(let k=0;k<n;k++){
        grad[12+k][j]+=delta[k]*h[j];
        d+=net.output[k][j]*delta[k];
      }
      if(j<12)for(let i=0;i<x.length;i++)grad[j][i]+=d*(1-h[j]*h[j])*x[i];
    }
  }
  function update(rate){
    t++;
    const step=rate*Math.sqrt(1-.999**t)/(1-.9**t);
    for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
      const d=grad[j][i]/count;
      m[j][i]=.9*m[j][i]+.1*d;
      v[j][i]=.999*v[j][i]+.001*d*d;
      rows[j][i]-=step*m[j][i]/(Math.sqrt(v[j][i])+1e-8);
      grad[j][i]=0;
    }
    count=0;
  }
  return {net,backward,update,predict:x=>forward(net,x).output};
}

function draw(p,rng){
  let u=rng();
  for(let i=0;i<p.length;i++)if((u-=p[i])<=0)return i;
  return p.length-1;
}

export function clippedSlope(ratio,advantage){
  return (advantage>0&&ratio>1.2)||(advantage<0&&ratio<.8)?0:-ratio*advantage;
}

function ppo(actor,rng){
  const value=network(rng,1);
  return {
    choose:x=>draw(probabilities(actor.predict(x)),rng),
    learn(batch){
      let future=0;
      for(let i=batch.length-1;i>=0;i--){
        const row=batch[i];
        future=row.r+(row.next?gamma*future:0);
        row.target=future;
        row.adv=future-value.predict(row.x)[0];
        row.old=probabilities(actor.predict(row.x))[row.a];
      }
      const mean=batch.reduce((s,r)=>s+r.adv,0)/batch.length;
      const sd=Math.sqrt(batch.reduce((s,r)=>s+(r.adv-mean)**2,0)/batch.length+1e-8);
      for(let epoch=0;epoch<4;epoch++){
        for(let i=batch.length-1;i>0;i--){
          const j=Math.floor(rng()*(i+1));
          [batch[i],batch[j]]=[batch[j],batch[i]];
        }
        for(let i=0;i<batch.length;i++){
          const {x,a,old,adv,target}=batch[i];
          const result=forward(actor.net,x),p=probabilities(result.output);
          const slope=clippedSlope(p[a]/old,(adv-mean)/sd);
          actor.backward(x,result.hidden,p.map((v,j)=>slope*((j===a?1:0)-v)));
          const v=forward(value.net,x);
          value.backward(x,v.hidden,[v.output[0]-target]);
          if((i+1)%64===0||i===batch.length-1){actor.update(.003);value.update(.004)}
        }
      }
    }
  };
}

export function softValue(p,q){
  return dot(p,q.map((v,j)=>v-temperature*Math.log(Math.max(p[j],1e-12))));
}

function offPolicy(actor,rng,sac){
  const critics=sac?[network(rng,4),network(rng,4)]:[actor];
  const targets=critics.map(q=>structuredClone(q.net)),buffer=[];
  const minimum=(a,b)=>a.map((v,j)=>Math.min(v,b[j]));
  let steps=0;
  function bootstrap(x){
    const qs=targets.map(t=>forward(t,x).output);
    if(!sac)return qs[0][greedy(actor.predict(x))];
    return softValue(probabilities(actor.predict(x)),minimum(...qs));
  }
  return {
    choose(x){
      steps++;
      if(sac)return draw(probabilities(actor.predict(x)),rng);
      return rng()<Math.max(.06,1-steps/15000)?Math.floor(rng()*4):greedy(actor.predict(x));
    },
    learn(batch){
      buffer.push(...batch);
      if(buffer.length>12000)buffer.splice(0,buffer.length-12000);
      for(let i=0;i<Math.ceil(batch.length/8);i++){
        for(let j=0;j<32;j++){
          const {x,a,r,next}=buffer[Math.floor(rng()*buffer.length)];
          const target=r+(next?gamma*bootstrap(next):0);
          const qs=critics.map(q=>{
            const {hidden,output}=forward(q.net,x),d=zeros(4);
            d[a]=output[a]-target;
            q.backward(x,hidden,d);
            return output;
          });
          if(sac){
            const {hidden,output}=forward(actor.net,x),p=probabilities(output);
            const q=minimum(...qs),v=softValue(p,q);
            actor.backward(x,hidden,p.map((z,k)=>z*(v+temperature*Math.log(Math.max(z,1e-12))-q[k])));
          }
        }
        if(sac)actor.update(.001);
        critics.forEach(({net,update},k)=>{
          update(.003);
          for(const key of ['input','output'])targets[k][key].forEach((row,j)=>{
            for(let c=0;c<row.length;c++)row[c]+=.03*(net[key][j][c]-row[c]);
          });
        });
      }
    }
  };
}

export function learn(algorithm,rounds=32,seed=4182,progress=()=>{}){
  if(!['ppo','sac','dqn'].includes(algorithm))throw Error('Unknown guidance algorithm');
  const rng=random(seed),actor=network(rng,modes.length);
  const method=algorithm==='ppo'?ppo(actor,rng):offPolicy(actor,rng,algorithm==='sac');
  const validation=starts(52734,48),curve=[],price=.02;
  const training=starts(seed+1,rounds*64);
  for(let round=0;round<=rounds;round++){
    if(round){
      const batch=[];
      for(const start of training.slice((round-1)*64,round*64)){
        const episode=[];
        const result=simulate(start,{algorithm,sample(x){
          const a=method.choose(x);
          episode.push({x,a});
          return a;
        }});
        const score=reward(result,price)/120;
        episode.forEach(({x,a},i)=>{
          const next=episode[i+1]?.x;
          batch.push({x,a,next,r:next?0:score});
        });
      }
      method.learn(batch);
    }
    const weights={algorithm,net:structuredClone(actor.net)};
    curve.push({round,weights,...evaluate(weights,validation,price)});
    progress({...curve.at(-1),rounds});
  }
  const best=curve.reduce((a,b)=>b.score>a.score?b:a);
  return {seed,rounds,attempts:training.length,price,curve,best};
}
