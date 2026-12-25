import * as T from './assets/three.module.min.js';

function noiseTable(seed) {
  const noise = Float32Array.from({length:65536}, () => (seed = seed * 16807 % 2147483647) / 2147483647);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    let u = x-i, v = y-j;
    u *= u*(3-2*u);
    v *= v*(3-2*v);
    const a = (j&255)*256, b = ((j+1)&255)*256;
    const left = i&255, right = (i+1)&255;
    return (noise[a+left]*(1-u) + noise[a+right]*u)*(1-v)
      + (noise[b+left]*(1-u) + noise[b+right]*u)*v;
  };
}

function panorama() {
  const canvas = document.createElement('canvas');
  const w = canvas.width = 4096, h = canvas.height = 256;
  const c = canvas.getContext('2d');
  const noise = noiseTable(384);
  let seed = 91;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const gradient = c.createLinearGradient(0,0,0,h);
  for(const [y,color] of [[0,'#030819'],[.42,'#07152f'],[.69,'#102c56'],[.87,'#285180'],[.956,'#7890b0'],[1,'#f5bc98']]){
    gradient.addColorStop(y,color);
  }
  c.fillStyle = gradient;
  c.fillRect(0,0,w,h);
  for(let i=0;i<4700;i++) {
    const x = rand()*w, y = 4+rand()*h*.86, size = rand()**7;
    c.fillStyle = 'rgba(203,229,255,'+(.21+.79*size)+')';
    c.fillRect(x,y,.7+size,.7+size);
    if(size>.93){
      c.fillStyle='#99ccff38';
      c.fillRect(x-2,y,6,1);
      c.fillRect(x,y-2,1,6);
    }
  }
  const image = c.getImageData(0,0,w,h), pixels = image.data;
  for(let x=0;x<w;x++){
    const distance = Math.abs(x-w/2);
    const glow = Math.exp(-distance/327);
    const seam = Math.min(1,x/135,(w-x)/135);
    for(let j=1;j<=184;j++){
      const p=4*((h-j)*w+x);
      const light=glow*Math.exp(-j/57);
      const offset = 18*noise(x/160,j/104);
      let f=0;
      for(let k=1;k<=32;k*=2)f+=(noise(k*x/110,k*(j+offset)/13)-.5)/k;
      const cloud=seam*Math.max(0,Math.min(.85,(f+.13)*1.7))*(1-j/184);
      const lit=cloud*(1.6+f)*Math.exp(-j/37);
      const grain=rand()*2-1;
      pixels[p]   = (pixels[p]+242*light)*(1-.63*cloud)+lit*(20+72*glow)+grain;
      pixels[p+1] = (pixels[p+1]+95*light)*(1-.58*cloud)+lit*(12+30*glow)+grain;
      pixels[p+2] = (pixels[p+2]+15*light)*(1-.43*cloud)+lit*11+grain;
    }
  }
  c.putImageData(image,0,0);
  const sun = c.createRadialGradient(w/2,h-9,3,w/2,h-9,57);
  sun.addColorStop(0,'#fff5be');
  sun.addColorStop(.14,'#ffbd60b0');
  sun.addColorStop(1,'#ff724300');
  c.fillStyle=sun;
  c.fillRect(w/2-60,h-70,120,70);
  c.fillStyle='#fff9de';
  c.beginPath();c.arc(w/2,h-9,4.4,0,Math.PI*2);c.fill();
  for(let layer=0;layer<3;layer++){
    for(let x=0;x<w;x++){
      const i=x/72, a=layer*19;
      const peaks=noise(i,a)*16+noise(i*3,a)*6+noise(i*12,a)*2+rand();
      const headland=Math.min(1,Math.abs(x-w/2)/147)*Math.min(1,x/89,(w-x)/89);
      const level=peaks*(1.5-layer*.36)*headland-3;
      if(level<=0)continue;
      c.fillStyle=['#525778','#2e405e','#101f37'][layer];
      c.fillRect(x,h-level,1,level);
      if(layer===2 && rand()<.25 && noise(i*3,27)>.32){
        const y=h-Math.min(level,1+rand()**2*3);
        c.fillStyle=rand()<.35?'#cbedff':'#ffd59e';
        c.fillRect(x,y,.6+rand()*1.4,.7+rand()*.65);
        c.fillStyle='#ffb9682b';
        c.fillRect(x-2,y-1,5,3);
      }
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS=T.RepeatWrapping;
  return texture;
}

function ripples(){
  const noise=noiseTable(63419);
  const size=256, pixels=new Uint8Array(size*size*4);
  for(let x=0;x<size;x++)for(let z=0;z<size;z++){
    const p=4*(x+size*z);
    pixels[p]=128+118*(noise(x+1,z)-noise(x-1,z));
    pixels[p+1]=128+118*(noise(x,z+1)-noise(x,z-1));
    pixels[p+3]=255;
  }
  const texture=new T.DataTexture(pixels,size,size);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.needsUpdate=true;
  return texture;
}

const vertexShader=`
varying vec3 ray;
void main(){
  vec2 v = (position.xy + projectionMatrix[2].xy) / vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  ray = vec3(v,-1.) * mat3(viewMatrix);
  gl_Position = vec4(position.xy,1.,1.);
}`;

const fragmentShader=`
varying vec3 ray;
uniform sampler2D sky, waves;
uniform float time;
uniform vec3 engine;
vec2 wave(vec2 p) {return texture2D(waves,p).rg - .5;}
vec3 horizon(vec3 d){
  float u = .5 + (atan(d.x,-d.z+.000001)+.57)*.159155;
  return texture2D(sky, vec2(u, max(.0,d.y)*2.55)).rgb;
}
void main(){
  vec3 d=normalize(ray);
  if(d.y>=0.){
    vec3 skyColor=horizon(d);
    if(d.y>.32){
      vec2 starGrid=180.*d.xz/(1.+d.y);
      vec3 h=fract(floor(starGrid).xyx*vec3(.1031,.1030,.0973));
      h+=dot(h,h.yzx+33.33);
      vec3 id=fract((h.xxy+h.yzz)*h.zyx);
      float radius=length(fract(starGrid)-(.14+.72*id.xy));
      float light=smoothstep(.90,1.,id.z)*(1.-smoothstep(.0,.14,radius));
      skyColor+=vec3(.65,.78,1.)*light*smoothstep(.32,.48,d.y);
    }
    gl_FragColor=vec4(skyColor,1.);
    return;
  }
  float distanceToSea=max(.01,cameraPosition.y+1.6)/max(-d.y,.00001);
  vec2 p=cameraPosition.xz+d.xz*distanceToSea;
  vec2 flow=vec2(.013,.025)*time;
  vec2 uv=p*vec2(.009,.027);
  vec2 slope=wave(uv+flow)+.63*wave(uv*2.73-flow)
            +.35*wave(uv*6.7+flow*3.)+.17*wave(p*.145-flow*5.);
  vec3 n=normalize(vec3(slope.x*.18,1.,slope.y*.40));
  vec3 r=reflect(d,n);
  float gloss=pow(max(.0,1.+dot(d,n)),4.);
  vec3 sea=mix(vec3(.016,.058,.114),vec3(.052,.158,.235),clamp(.46+1.2*slope.y,.0,1.));
  vec3 reflected=horizon(vec3(r.x,.068+.5*abs(r.y),r.z));
  sea=mix(sea,reflected,.29+.37*min(1.,gloss));
  float sun=clamp(dot(r,vec3(-.53963,.014,-.84183)),.0,1.);
  float glitter=clamp(.55+4.*slope.y,.04,1.);
  sea+=vec3(1.,.58,.27)*(.26*pow(sun,180.)+1.25*pow(sun,1600.)*glitter);
  vec3 target=vec3(engine.x-p.x,max(.6,engine.y-3.68),-p.y);
  float flame=clamp(dot(r,normalize(target)),0.,1.);
  sea+=vec3(1.,.52,.24)*engine.z*pow(flame,60.);
  float rim=abs(max(abs(p.x),abs(p.y))-8.);
  sea+=vec3(.07,.42,.51)*exp(-rim*.19)*clamp(.35+slope.y*2.,.0,1.);
  gl_FragColor=vec4(sea,1.);
}`;

export function makeHorizon(scene){
  const uniforms={
    sky:{value:panorama()}, waves:{value:ripples()},
    time:{value:0}, engine:{value:new T.Vector3()}
  };
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,
    depthTest:false,depthWrite:false,toneMapped:false});
  const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),material);
  backdrop.frustumCulled=false;
  backdrop.renderOrder=-1000;
  scene.add(backdrop);
  return (camera,s,finished=false)=>{
    uniforms.time.value=s.t;
    uniforms.engine.value.set(s.x,s.y,finished?0:s.throttle);
  };
}
