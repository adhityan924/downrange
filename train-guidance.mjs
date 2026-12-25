import {writeFileSync} from 'node:fs';
import {learn} from './web/learn.mjs';
import {benchmark} from './web/search.mjs';
import {modes} from './web/guidance.mjs';

const runs={},models={},scores={},repeats={};
for(const algorithm of ['ppo','sac','dqn']){
  const run=learn(algorithm);
  runs[algorithm]=run;
  models[algorithm]=run.best.weights;
  scores[algorithm]=benchmark(run.best.weights);
  repeats[algorithm]=[7312,9824].map(seed=>{
    const {best}=learn(algorithm,32,seed);
    return {seed,round:best.round,...benchmark(best.weights)};
  });
  console.log(algorithm,[scores[algorithm],...repeats[algorithm]].map(s=>[s.standard.landed,s.stress.landed]));
}
for(const [i,w] of modes.entries()){
  models['fixed'+i]=w;
  scores['fixed'+i]=benchmark(w);
}
writeFileSync('web/guidance.json',JSON.stringify({runs,models,scores,repeats})+'\n');
