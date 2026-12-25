import {train,benchmark} from './search.mjs';

import {learn} from './learn.mjs';

self.onmessage=({data})=>{
  const report=progress=>self.postMessage({progress});
  const run=data.algorithm?learn(data.algorithm,32,data.seed,report):train({...data,rounds:16,fine:true},report);
  self.postMessage({run,scores:benchmark(run.best.weights)});
};
