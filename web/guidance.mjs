// The four modes change vertical guidance only. All use the same lateral stabilizer.
export const modes=[
  [.9,1.6,.85],[1.7,1.6,1.35],[2.9,1.6,2.1],[4.1,1.6,3.3]
].map(vertical=>[...vertical,.014,.084,.066,6,3.2,.08,.95]);

export function observation(s){
  const h=Math.max(0,s.y-6);
  return [h/75-1,s.vy/20,(s.vy+Math.sqrt(4*h))/12,s.fuel/600-1,
    Math.abs(s.x)/30,Math.abs(s.vx)/4,Math.abs(s.theta)*3,1];
}

export function forward(net,x){
  const hidden=[];
  for(const row of net.input){
    let sum=0;
    for(let j=0;j<x.length;j++)sum+=row[j]*x[j];
    hidden.push(Math.tanh(sum));
  }
  hidden.push(1);
  const output=net.output.map(row=>{
    let sum=0;
    for(let j=0;j<hidden.length;j++)sum+=row[j]*hidden[j];
    return sum;
  });
  return {hidden,output};
}

export function greedy(values){
  return values.indexOf(Math.max(...values));
}

export function guidance(policy,state){
  const x=observation(state);
  const action=policy.sample?policy.sample(x):greedy(forward(policy.net,x).output);
  return modes[action];
}
