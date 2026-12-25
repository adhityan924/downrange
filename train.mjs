import {writeFileSync} from 'node:fs';
import {train,benchmark,starter} from './web/search.mjs';

const baseline=train();
const economy=train({initial:baseline.best.weights,price:.25,seed:7813,fine:true,rounds:16});
const models={
  rules:'rules',starter,early:baseline.curve[10].weights,
  trained:baseline.best.weights,economy:economy.best.weights
};
const scores={};
for(const [id,w] of Object.entries(models)){
  scores[id]=benchmark(w);
  console.log(id,scores[id]);
}
const repeats=[2795,6183].map(seed=>{
  const run=train({seed});
  return {seed,round:run.best.round,weights:run.best.weights,...benchmark(run.best.weights)};
});
console.log('Other seeds',repeats.map(s=>[s.seed,s.standard.landed,s.stress.landed]));
writeFileSync('web/policies.json',JSON.stringify({baseline,economy,models,scores,repeats},null,2)+'\n');
