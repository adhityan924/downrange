import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {learn,probabilities,clippedSlope,softValue} from './web/learn.mjs';
import {simulate,starts} from './web/flight.mjs';
import {benchmark,testStarts,stressStarts} from './web/search.mjs';
import {modes} from './web/guidance.mjs';

const archive=JSON.parse(readFileSync(new URL('web/guidance.json',import.meta.url)));
test('stable probabilities, directional PPO clipping and entropy bonus',()=>{
  assert.deepEqual(probabilities([1000,1000]),[.5,.5]);
  assert.equal(clippedSlope(1.3,2),0);
  assert.equal(clippedSlope(.7,-2),0);
  assert.equal(clippedSlope(1.3,-2),2.6);
  assert.ok(Math.abs(softValue([.5,.5],[2,4])-(3+.08*Math.log(2)))<1e-10);
  assert.throws(()=>learn('unknown'));
});
test('one mode every second exactly reproduces its continuous feedback baseline',()=>{
  for(const [i,w] of modes.entries()){
    assert.deepEqual(benchmark(w),archive.scores['fixed'+i]);
    for(const start of starts(895,8)){
      let decisions=0;
      const result=simulate(start,{algorithm:'fixed',sample(){decisions++;return i}},true);
      assert.deepEqual(result,simulate(start,w,true));
      assert.equal(decisions,Math.ceil((result.frames.length-1)/20));
    }
  }
});
test('all training runs exclude validation and both evaluation sets',()=>{
  const held=new Set([...testStarts(),...stressStarts(),...starts(52734,48)].map(s=>s.x));
  for(const seed of [4182,7312,9824])assert.ok(starts(seed+1,2048).every(s=>!held.has(s.x)));
});
for(const id of ['ppo','sac','dqn']){
  test(id+' reproduces every saved checkpoint and both held-out reports',()=>{
    const run=learn(id);
    assert.deepEqual(run,archive.runs[id]);
    assert.notDeepEqual(run.curve[0].weights,run.best.weights);
    assert.equal(run.best.score,Math.max(...run.curve.map(p=>p.score)));
    assert.deepEqual(archive.models[id],run.best.weights);
    assert.deepEqual(benchmark(run.best.weights),archive.scores[id]);
    for(const row of archive.repeats[id]){
      const {best}=learn(id,32,row.seed);
      assert.deepEqual({seed:row.seed,round:best.round,...benchmark(best.weights)},row);
    }
  });
}
