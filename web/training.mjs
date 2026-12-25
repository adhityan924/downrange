import {showPaths} from './ensemble.mjs?v=4';
import {chart} from './charts.mjs?v=4';

const $=id=>document.getElementById(id);
const number=n=>n.toLocaleString('en-US');

export function setupTraining(data,names,fly,onFit){
  let curve,suite='standard',worker;
  const lessons={
    ppo:'PPO uses recent flights. It limits the incentive to change an action’s probability too far in one update.',
    sac:'Discrete SAC replays earlier decisions. Two critics score each braking mode and an exploration bonus rewards variety.',
    dqn:'Double DQN estimates future reward for each mode. One network chooses the next action and a slower copy scores it.'
  };
  const initialLesson=$('lesson').textContent;
  const run=()=>data[$('run').value];
  const current=()=>run().curve[+$('round').value];
  function showRound(){
    const row=current();
    $('generation').textContent=row.round+' / '+run().rounds;
    $('validation').textContent=row.landed+' of '+row.n+' validation flights landed';
    $('reward').textContent='Mean reward '+row.score.toFixed(1)+(row.round===run().best.round?' · Selected model':'');
    curve?.move(row.round);
    showPaths(row.weights,suite==="stress");
  }
  function plot(){
    if($('training').hidden)return;
    curve=chart($('curve'),run().curve.map(row=>[row.round,100*row.landed/row.n]),[0,100]);
    showRound();
  }
  function changeRun(){
    const kind=run().best.weights.algorithm;
    $('methodName').textContent=names[kind]||'Cross-entropy search';
    $('trainTitle').textContent=kind?'Train '+names[kind]:'Fine-tune the controller';
    $('lesson').textContent=kind?lessons[kind]+' Choose a seed to retrain from scratch.':initialLesson;
    $('price').hidden=$('cost').parentElement.hidden=!!kind;
    if(!worker)$('train').textContent=kind?'Train 2,048 flights':'Train 6,144 flights';
    $('round').max=run().rounds;
    $('round').value=run().best.round;
    $('summary').textContent='Validation success (%) by generation · '+number(run().attempts)+' training flights · Seed '+run().seed+' · '+run().price.toFixed(2)+' penalty/kg';
    plot();
  }
  function report(){
    $('suiteNote').textContent=suite==='stress'?'Faster descents, stronger winds, wider offsets and less fuel.':'Unseen starts from the training range. These results apply only to the simulation.';
    $('scores').replaceChildren();
    for(const [id,score] of Object.entries(data.scores)){
      const result=score[suite];
      const fail=Object.entries(result.outcomes).filter(([k])=>k!=='Landed').sort((a,b)=>b[1]-a[1])[0];
      const row=document.createElement('tr');
      for(const text of [names[id],result.landed+'/'+result.n,(100*result.landed/result.n)+'%',
          Math.round(result.meanFuel)+' kg',fail?fail[0]+' ('+fail[1]+')':'None']){
        row.insertCell().textContent=text;
      }
      const button=document.createElement('button');
      button.textContent='Fly';
      button.setAttribute('aria-label','Fly '+names[id]);
      button.onclick=()=>fly(id,data.models[id],names[id]);
      row.insertCell().append(button);
      $('scores').append(row);
    }
  }
  function finish(message){
    worker?.terminate();worker=null;
    $('progress').textContent=message;
    $('run').disabled=$('price').disabled=$('seed').disabled=false;
    changeRun();
  }
  function tune(){
    if(worker){finish('Training stopped. Earlier controllers are unchanged.');return}
    if(!$('seed').reportValidity())return;
    const price=+$('price').value,seed=+$('seed').value;
    const algorithm=run().best.weights.algorithm;
    $('run').disabled=$('price').disabled=$('seed').disabled=true;
    $('train').textContent='Cancel training';
    $('progress').textContent='Starting local training…';
    const failed=()=>finish('Training failed. The saved controllers remain available. Try again.');
    try{
      worker=new Worker(new URL('./worker.mjs?v=5',import.meta.url),{type:'module'});
      worker.onerror=failed;
      worker.onmessage=({data:message})=>{
        if(message.progress){
          const p=message.progress;
          $('progress').textContent='Generation '+p.round+' / '+p.rounds+' · '+p.landed+' of '+p.n+' validation flights landed.';
          return;
        }
        data.session=message.run;
        names.session='My controller';
        data.models.session=message.run.best.weights;
        onFit(data.models.session);
        data.scores.session=message.scores;
        if(!$('run').querySelector('[value=session]'))$('run').add(new Option('My training','session'));
        $('run').value='session';
        report();
        finish('Selected generation '+message.run.best.round+'. Choose Fly in the table to replay your controller.');
      };
      worker.postMessage({algorithm,price,seed,initial:data.models.trained});
    }catch{failed()}
  }
  $('round').oninput=showRound;
  $('run').onchange=changeRun;
  $('price').oninput=()=>$('cost').textContent=Number($('price').value).toFixed(2);
  $('price').oninput();
  $('fly').onclick=()=>fly('checkpoint',current().weights,$('run').selectedOptions[0].text+' · '+current().round);
  $('train').onclick=tune;
  for(const button of $('suite').children)button.onclick=()=>{
    suite=button.value;
    for(const b of $('suite').children)b.setAttribute('aria-pressed',b===button);
    report();showRound();
  };
  new ResizeObserver(plot).observe($('curve'));
  changeRun();report();
  return {draw:plot};
}
