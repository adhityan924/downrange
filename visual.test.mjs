import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Group} from './web/assets/three.module.min.js';
import {makeBooster} from './web/booster.mjs';
import {makeDeck} from './web/deck.mjs';
import {makePaths} from './web/paths.mjs';
import {samplePaths} from './web/ensemble.mjs';
import {examples,simulate,rocket,rad} from './web/flight.mjs';
import {testStarts,stressStarts} from './web/search.mjs';

const {models}=JSON.parse(readFileSync(new URL('web/policies.json',import.meta.url)));

test('upright feet meet the deck plane at six metres of centre height',()=>{
  const {group}=makeBooster();
  group.position.y=6;
  const feet=new Box3().setFromObject(group).min.y;
  assert.ok(Math.abs(feet)<1e-5);
  const deck=new Box3().setFromObject(makeDeck().children[0]);
  assert.ok(Math.abs(deck.max.y)<1e-5);
  assert.equal(deck.min.x,-rocket.pad);
  assert.equal(deck.max.x,rocket.pad);
});

test('nozzle rotates clockwise with the commanded thrust vector',()=>{
  const {group,update}=makeBooster();
  for(const angle of [-8,0,8]){
    update({gimbal:angle*rad,throttle:.5,left:0,right:0},false);
    assert.equal(group.getObjectByName('gimbal').rotation.z,-angle*rad);
  }
});

test('flown and projected lines meet at the playhead after seeking and switching flights',()=>{
  const scene=new Group(),draw=makePaths(scene);
  for(const model of [models.trained,models.starter]){
    const {frames}=simulate(examples['Coastal approach'],model,true);
    for(const index of [frames.length-1,0,25]){
      draw(frames,index,true,true);
      const [past,future]=scene.children[0].children;
      assert.deepEqual(past.geometry.drawRange,{start:0,count:index+1});
      assert.deepEqual(future.geometry.drawRange,{start:index,count:frames.length-index});
      const point=future.geometry.attributes.position;
      assert.equal(point.getX(index),Math.fround(frames[index].x));
      assert.equal(point.getY(index),Math.fround(frames[index].y));
    }
  }
});

test('training paths retain terminal contact and classify the first 48 held-out starts',()=>{
  for(const stress of [false,true]){
    const sample=samplePaths(models.trained,stress);
    const starts=stress?stressStarts():testStarts();
    assert.equal(sample.length,48);
    assert.equal(sample.filter(p=>p.landed).length,stress?41:48);
    sample.forEach(({points,landed},i)=>{
      const {final,status}=simulate(starts[i],models.trained);
      assert.deepEqual(points.at(-1),final);
      assert.equal(landed,status==='Landed');
    });
  }
});
