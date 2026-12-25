import {train,benchmark} from './search.mjs';

self.onmessage=({data})=>{
  const run=train({...data,rounds:16,fine:true},progress=>self.postMessage({progress}));
  self.postMessage({run,scores:benchmark(run.best.weights)});
};
