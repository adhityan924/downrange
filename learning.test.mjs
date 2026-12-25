import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {simulate,starts,examples,flightCSV,checks} from './web/flight.mjs';
import {train,starter,testStarts,stressStarts,evaluate,reward} from './web/search.mjs';

const archive=JSON.parse(readFileSync(new URL('./web/policies.json',import.meta.url)));

test('training can reproduce the saved weights and validation winner from the seed',()=>{
  const baseline=train();
  assert.deepEqual(baseline,archive.baseline);
  assert.deepEqual(baseline.best.weights,archive.models.trained);
  assert.equal(baseline.attempts,12288);
  assert.equal(Math.max(...baseline.curve.map(p=>p.score)),baseline.best.score);
  assert.deepEqual(starter,archive.models.starter);
  assert.deepEqual(baseline.curve[10].weights,archive.models.early);
});

test('fuel fine-tuning starts at the original winner and changes the objective',()=>{
  const run=train({initial:archive.models.trained,price:.25,seed:7813,fine:true,rounds:16});
  assert.deepEqual(run,archive.economy);
  assert.deepEqual(archive.models.economy,run.best.weights);
  const flight=simulate(examples.Crosswind,archive.models.trained);
  assert.ok(Math.abs(reward(flight,.02)-reward(flight,.25)-.23*flight.burn)<1e-8);
});

test('evaluation does not reuse validation starts and each condition has 200 unique flights',()=>{
  const cases=[...testStarts(), ...stressStarts(), ...starts(52734,48)];
  assert.equal(new Set(cases.map(s=>JSON.stringify(s))).size,448);
});

test('same-budget comparison reproduces the fuel versus landing trade-off',t=>{
  const control=train({initial:archive.models.trained,price:.02,seed:archive.economy.seed,
    fine:true,rounds:archive.economy.rounds});
  assert.equal(control.attempts,archive.economy.attempts);
  const cases=stressStarts();
  const original=evaluate(control.best.weights,cases,.02);
  const saver=evaluate(archive.economy.best.weights,cases,.02);
  assert.equal(original.landed-saver.landed,5);
  assert.equal(Math.round(original.meanFuel-saver.meanFuel),65);
  assert.ok(original.landingFuel>saver.landingFuel);

  const outcomes={both:0,controlOnly:0,saverOnly:0,neither:0};
  let saved=0;
  for(const start of cases){
    const a=simulate(start,control.best.weights);
    const b=simulate(start,archive.economy.best.weights);
    if(a.status==='Landed' && b.status==='Landed'){
      outcomes.both++;
      assert.ok(b.burn<a.burn);
      saved+=a.burn-b.burn;
    }else if(a.status==='Landed')outcomes.controlOnly++;
    else if(b.status==='Landed')outcomes.saverOnly++;
    else outcomes.neither++;
  }
  assert.deepEqual(outcomes,{both:122,controlOnly:37,saverOnly:32,neither:9});
  const meanSaving=(saved/outcomes.both).toFixed(1);
  assert.equal(meanSaving,'64.9');
  t.diagnostic(`Stress: ${JSON.stringify(outcomes)}. Mean fuel saved on shared landings: ${meanSaving} kg.`);
});

test('both result tables exactly match fresh simulations of all saved models',()=>{
  const runs=Object.entries(archive.models).map(([name,weights])=>({weights,...archive.scores[name]}));
  for(const run of [...runs,...archive.repeats]){
    for(const [key,cases] of [['standard',testStarts()],['stress',stressStarts()]]){
      const actual=evaluate(run.weights,cases,.02);
      assert.deepEqual(actual,run[key]);
      assert.equal(Object.values(actual.outcomes).reduce((a,b)=>a+b,0),cases.length);
    }
  }
});

test('coastal demo succeeds after training, while low fuel fails explicitly',()=>{
  const trial=w=>simulate(examples['Coastal approach'],w,true);
  assert.equal(trial(starter).status,'Off pad');
  const flight=trial(archive.models.trained);
  assert.ok(Object.values(checks(flight.final)).every(Boolean));
  assert.equal(flight.status,'Landed');
  const low=simulate(examples['Low fuel'],archive.models.trained,true);
  assert.equal(low.final.fuel,0);
  assert.equal(low.status,'Hard landing');
  for(const row of flightCSV(flight.frames).trim().split('\r\n').slice(1)){
    const values=row.split(',').map(Number);
    assert.equal(values.length,14);
    assert.ok(values.every(Number.isFinite));
    assert.ok(values[3]>=0 && values[9]>=0 && values[10]<=220 && Math.abs(values[11])<=8);
  }
});
