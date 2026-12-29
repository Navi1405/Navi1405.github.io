const N=['body','chest','shoulders','biceps','triceps','forearms','traps','lats','middle back','lower back','abdominals','glutes','abductors','quadriceps','adductors','hamstrings','calves','neck'];
const LABEL={abdominals:'Abs',quadriceps:'Quads',adductors:'Inner thighs',abductors:'Outer hips'};
const BACK=new Set(['triceps','traps','lats','middle back','lower back','glutes','hamstrings','calves']);
const label=m=>LABEL[m]||m[0].toUpperCase()+m.slice(1);
const KIT={dumbbell:'Dumbbell',barbell:'Barbell',cable:'Cable',machine:'Machine',kettlebells:'Kettlebell',bands:'Bands','medicine ball':'Medicine ball','exercise ball':'Exercise ball','e-z curl bar':'EZ bar','foam roll':'Foam roller'};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const el=(t,p={},...c)=>{const n=Object.assign(document.createElement(t),p);n.append(...c);return n};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('fyt-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('fyt-'+k,JSON.stringify(v))}catch{}}};
const ex=await fetch('exercises.json').then(r=>r.json()),by=new Map(ex.map(x=>[x.n,x]));

/* which exercises the weekly plan may use: [bodyweight, dumbbells, gym] */
const ABS=['Plank','Dead Bug','Reverse Crunch','Crunches','Side Bridge','Russian Twist'];
const POOL={
 chest:[['Pushups','Incline Push-Up','Decline Push-Up','Push-Up Wide'],['Dumbbell Bench Press','Incline Dumbbell Press','Dumbbell Flyes','Pushups'],['Barbell Bench Press - Medium Grip','Incline Dumbbell Press','Cable Crossover','Machine Bench Press']],
 back:[['Pullups','Chin-Up','Superman'],['One-Arm Dumbbell Row','Bent Over Two-Dumbbell Row','Dumbbell Incline Row'],['Wide-Grip Lat Pulldown','Seated Cable Rows','Bent Over Barbell Row','Pullups']],
 shoulders:[['Push-Ups With Feet Elevated','Push Up to Side Plank'],['Dumbbell Shoulder Press','Side Lateral Raise','Reverse Flyes','Arnold Dumbbell Press'],['Barbell Shoulder Press','Side Lateral Raise','Face Pull','Machine Shoulder (Military) Press']],
 biceps:[['Chin-Up'],['Dumbbell Bicep Curl','Hammer Curls','Concentration Curls'],['Barbell Curl','Hammer Curls','Preacher Curl']],
 triceps:[['Bench Dips','Push-Ups - Close Triceps Position','Incline Push-Up Close-Grip'],['Standing Dumbbell Triceps Extension','Tricep Dumbbell Kickback','Close-Grip Dumbbell Press'],['Triceps Pushdown','EZ-Bar Skullcrusher','Cable Rope Overhead Triceps Extension']],
 quads:[['Bodyweight Squat','Bodyweight Walking Lunge','Freehand Jump Squat'],['Dumbbell Squat','Dumbbell Lunges','Split Squat with Dumbbells','Dumbbell Step Ups'],['Barbell Squat','Leg Press','Leg Extensions','Goblet Squat']],
 hams:[['Butt Lift (Bridge)','Single Leg Glute Bridge','Glute Kickback'],['Stiff-Legged Dumbbell Deadlift','Single Leg Glute Bridge','Butt Lift (Bridge)'],['Romanian Deadlift','Lying Leg Curls','Barbell Hip Thrust','Seated Leg Curl']],
 calves:[[],['Standing Dumbbell Calf Raise','Dumbbell Seated One-Leg Calf Raise'],['Standing Calf Raises','Seated Calf Raise']],
 abs:[ABS,ABS,['Cable Crunch','Plank','Reverse Crunch','Side Bridge']]};
const GROUP={chest:'chest',shoulders:'shoulders',biceps:'biceps',forearms:'biceps',triceps:'triceps',traps:'back',lats:'back','middle back':'back','lower back':'back',neck:'neck',abdominals:'abs',glutes:'hams',abductors:'hams',adductors:'quads',quadriceps:'quads',hamstrings:'hams',calves:'calves'};
export const missing=Object.values(POOL).flat(2).filter(n=>!by.has(n));if(missing.length)console.error('Plan exercises not in data',missing);
const STAPLE=[...new Set(Object.values(POOL).flat(2))];

let muscle='chest',kit=0,mode='train',all=false,hover=null;
const picks=new Set(store.get('picks',[]).filter(n=>by.has(n)));

/* body: a 3D model built from the front and back pictures */
const fig=$('.fig'),cv=$('#stage'),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let T3,B=null,yaw=-.55,goal=-.55,spin=!calm,drag=null,mouse=null,dirty=true;
// zoom: z = how close, x and y = where the camera looks. V is on screen now, G is where it is going
const V={z:1,x:0,y:0},G={z:1,x:0,y:0},ZMAX=3.5,HALF=Math.tan(Math.PI/18)*5.75,touch=new Map();let pinch=null;
// the one accent color comes from --lime in style.css
const ACC=getComputedStyle(document.documentElement).getPropertyValue('--lime').trim().slice(1).match(/../g).map(h=>parseInt(h,16)/255);
const wrap=a=>a-Math.round(a/(2*Math.PI))*2*Math.PI;
async function body(){
 T3=await import('./vendor/three.module.js');const T=T3;
 const tex=u=>new T.TextureLoader().loadAsync(u);
 const [buf,tf,tb,ts]=await Promise.all([fetch('body.bin').then(r=>r.arrayBuffer()),tex('img/tex-front.webp'),tex('img/tex-back.webp'),tex('img/tex-side.webp')]);
 const ren=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});ren.setPixelRatio(Math.min(devicePixelRatio,2));
 for(const t of [tf,tb,ts]){t.colorSpace=T.NoColorSpace;t.anisotropy=8}
 const [nv,nt]=new Uint32Array(buf,0,2);let o=8;const take=(C,n)=>{const a=new C(buf,o,n);o+=Math.ceil(a.byteLength/4)*4;return a};
 const idx=take(Uint32Array,nt*3),q=take(Int16Array,nv*3),nr=take(Int8Array,nv*3),lab=take(Uint8Array,nv),part=take(Uint8Array,nv),pos=Float32Array.from(q,v=>v/32767*1.2);
 const geo=new T.BufferGeometry();geo.setIndex(new T.BufferAttribute(idx,1));geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(nr,3,true));
 geo.setAttribute('part',new T.BufferAttribute(Float32Array.from(part),1));const sel=new T.BufferAttribute(new Float32Array(nv),1),hov=new T.BufferAttribute(new Float32Array(nv),1);geo.setAttribute('sel',sel);geo.setAttribute('hov',hov);geo.computeBoundingSphere();
 // how far each point of the legs moves in when they get thin: toward the middle line of its own leg
 const slim=new Float32Array(nv*3),st=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};{const K=60,sum=Array.from({length:K},()=>[0,0,0]),bin=y=>Math.min(K-1,Math.max(0,(y+.92)/.94*K));
  for(let i=0;i<nv;i++){const y=pos[i*3+1];if(part[i]||y>.02)continue;const s=sum[Math.floor(bin(y))];s[0]+=Math.abs(pos[i*3]);s[1]+=pos[i*3+2];s[2]++}
  const mean=sum.map((_,k)=>{let a=0,b=0,c=0;for(let j=Math.max(0,k-4);j<=Math.min(K-1,k+4);j++)if(sum[j][2]){a+=sum[j][0]/sum[j][2];b+=sum[j][1]/sum[j][2];c++}return[a/(c||1),b/(c||1)]});
  for(let i=0;i<nv;i++){const x=pos[i*3],y=pos[i*3+1];if(part[i]||y>-.01)continue;const w=st(.01,.17,-y)*(1-.75*st(.70,.82,-y))*.5*(y>-.13?st(0,.05,Math.abs(x)):1),f=Math.min(K-1.001,Math.max(0,bin(y)-.5)),k=Math.floor(f),t=f-k,cx=mean[k][0]*(1-t)+mean[k+1][0]*t,cz=mean[k][1]*(1-t)+mean[k+1][1]*t;
   const web=y>-.2?1-st(.012,.075,Math.abs(x)):0;slim[i*3]=(Math.sign(x)*cx-x)*w;slim[i*3+1]=Math.max(0,-.035-y)*web;slim[i*3+2]=(cz-pos[i*3+2])*w}}
 geo.setAttribute('slim',new T.BufferAttribute(slim,3));
 const mat=new T.ShaderMaterial({uniforms:{uT:{value:0},tf:{value:tf},tb:{value:tb},ts:{value:ts},uH:{value:0},uA:{value:new T.Vector3(...ACC)}},
  vertexShader:`attribute vec3 slim;uniform float uT;attribute float sel,hov,part;varying float vS,vH,vA;varying vec3 vP,vN,vW,vV;void main(){vS=sel;vA=part;vH=hov;vP=position;vN=normal;vW=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position+slim*uT,1.);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
  fragmentShader:`uniform sampler2D tf,tb,ts;uniform float uH;uniform vec3 uA;varying float vS,vH,vA;varying vec3 vP,vN,vW,vV;
  void main(){vec3 n=normalize(vW),v=normalize(vV);float nz=normalize(vN).z;
   float y=.5+vP.y*960./1850.,x=vP.x*960./966.;
   float photo=mix(texture2D(tb,vec2(.5-x,y)).r,texture2D(tf,vec2(.5+x,y)).r,smoothstep(-.12,.12,nz));
   vec3 l=normalize(vec3(-.45,.6,.66)),h=normalize(l+v);
   float dif=max(dot(n,l),0.),side=max(dot(n,normalize(vec3(.8,.1,.35))),0.);
   float lit=.055+dif*.15+side*.05+pow(max(dot(n,h),0.),22.)*.20;
   // the side picture: panel 1 body, panel 2 arm, panel 3 where the body is not hidden by the arm
   float nx=normalize(vN).x,su=clamp((580.-vP.z*960.-380.)/380.,.01,.99),a=step(.5,vA);
   float side2=texture2D(ts,vec2((su+a)/3.,y)).r,ok=mix(texture2D(ts,vec2((su+2.)/3.,y)).r,1.,a)*step(0.,nx*vP.x);
   float kz=smoothstep(.22,.68,abs(nz)),kx=smoothstep(.22,.68,abs(nx))*ok,k0=max(0.,1.-kz-kx),sp=pow(max(dot(n,h),0.),30.)*.05;
   float c=(lit*k0+(photo*kz+side2*kx)*(.80+.32*dif)+sp*(kz+kx))/(k0+kz+kx);
   vec3 col=c*vec3(.97,.99,1.04);
   float t=min(1.,.40+c*1.75),hi=max(0.,c-.3)*1.2;vec3 lime=uA*t+hi*vec3(.5,.35,.6);
   col=mix(col,lime,smoothstep(.35,.65,vH)*.35*uH);col=mix(col,lime,smoothstep(.35,.65,vS));
   float rim=pow(1.-max(dot(n,v),0.),3.);col+=vec3(.36,.39,.38)*rim*.55;
   gl_FragColor=vec4(col,1.);}`});
 const mesh=new T.Mesh(geo,mat),scene=new T.Scene(),cam=new T.PerspectiveCamera(20,1,.1,20);scene.add(mesh);cam.position.z=5.75;
 // where each muscle sits, right side of the body, for the label line
 const mid={};for(let i=0;i<nv;i++){const m=lab[i];if(!m)continue;const s=pos[i*3]>0?'R':'L',c=(mid[m]??={R:[0,0,0,0,0,0],L:[0,0,0,0,0,0]})[s];c[0]+=pos[i*3];c[1]+=pos[i*3+1];c[2]+=pos[i*3+2];c[3]++;c[4]+=nr[i*3]/127;c[5]+=nr[i*3+2]/127}
 function paint(at,m){const id=N.indexOf(m);let w=new Float32Array(nv);if(id>0){for(let i=0;i<nv;i++)w[i]=lab[i]===id?1:0;for(let k=0;k<4;k++){const s=new Float32Array(nv),c=new Float32Array(nv);for(let i=0;i<idx.length;i+=3){const a=idx[i],b=idx[i+1],d=idx[i+2],t=w[a]+w[b]+w[d];s[a]+=t;s[b]+=t;s[d]+=t;c[a]+=3;c[b]+=3;c[d]+=3}for(let i=0;i<nv;i++)w[i]=s[i]/(c[i]||1)}}at.array.set(w);at.needsUpdate=true;dirty=true}
 function size(){const r=cv.getBoundingClientRect();if(!r.width)return;ren.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix();dirty=true}
 new ResizeObserver(size).observe(cv);size();
 const ray=new T.Raycaster(),pt=new T.Vector2();
 // press test on a coarse copy: every hit is refined by the full mesh only when needed
 B={ren,scene,cam,mesh,lab,mid,mat,paint,sel,hov,T,
  pick(e){const r=cv.getBoundingClientRect();pt.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);mesh.updateMatrixWorld();ray.setFromCamera(pt,cam);const h=ray.intersectObject(mesh)[0];if(!h)return null;const f=h.face,m=[f.a,f.b,f.c].map(i=>lab[i]).find(Boolean);return m?N[m]:null}};
 fig.classList.add('ready');draw();let last=performance.now();
 ren.setAnimationLoop(t=>{const dt=Math.min(.05,(t-last)/1000);last=t;if(spin&&!drag)goal+=dt*.35;const d=goal-yaw;if(Math.abs(d)>.0004){yaw+=drag||calm?d:d*(1-Math.exp(-dt*7));dirty=true}
  const tg=skipped?1:0;if(Math.abs(tg-thin.v)>.0005||Math.abs(thin.s)>.002){thin.s+=((tg-thin.v)*70-thin.s*9)*dt;thin.v+=thin.s*dt;mat.uniforms.uT.value=thin.v;dirty=true}else if(mat.uniforms.uT.value!==tg){thin.v=mat.uniforms.uT.value=tg;thin.s=0;dirty=true}
  let moved=false;for(const k of ['z','x','y']){const e=G[k]-V[k];if(Math.abs(e)>.0003){V[k]+=calm||drag||pinch?e:e*(1-Math.exp(-dt*11));moved=true}}
  if(moved){cam.zoom=V.z;cam.position.x=V.x;cam.position.y=V.y;cam.updateProjectionMatrix();dirty=true}
  if(mouse&&!drag){const e=mouse;mouse=null;setHover(B.pick(e))}
  if(!dirty)return;dirty=false;mesh.rotation.y=yaw;mesh.updateMatrixWorld();ren.render(scene,cam)})}
/* no WebGL (for example, hardware acceleration is off in Chrome): the same body as two flat pictures, front and back */
async function flatBody(){
 const c=cv.getContext('2d');if(!c)throw Error('no canvas');
 const W=966,H=1850,A=ACC.map(v=>v*255),px=async u=>{const i=new Image();i.src=u;await i.decode();const k=el('canvas',{width:W,height:H}),g=k.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);return g.getImageData(0,0,W,H).data};
 const S=(await Promise.all([['img/front.webp','img/front-map.png'],['img/back.webp','img/back-map.png']].map(p=>Promise.all(p.map(px))))).map(([p,m])=>({p,m,k:el('canvas',{width:W,height:H}),old:true}));
 let sel=0,hov=0;yaw=goal=0;spin=false;
 // green is used as the brightness: it leaves out the red outline of the pictures
 function fill(s){const g=s.k.getContext('2d'),o=g.createImageData(W,H),d=o.data,{p,m}=s;for(let i=0;i<d.length;i+=4){if(!p[i+3])continue;const v=p[i+1],l=m[i];let r=v*.97,e=v*.99,b=Math.min(255,v*1.04);
   if(l&&(l===sel||l===hov)){const n=v/255,t=Math.min(1,.4+n*1.75),h=Math.max(0,n-.3)*306,k=l===sel?1:.35;r+=(A[0]*t+h*.5-r)*k;e+=(A[1]*t+h*.35-e)*k;b+=(A[2]*t+h*.6-b)*k}
   d[i]=r;d[i+1]=e;d[i+2]=b;d[i+3]=p[i]-p[i+1]>26?p[i+3]*.25:p[i+3]}g.putImageData(o,0,0);s.old=false}
 const face=()=>S[Math.cos(yaw)>=0?0:1],box=()=>{const u=cv.clientHeight/2/HALF*V.z,w=W/960*u*Math.max(.02,Math.abs(Math.cos(yaw))),h=H/960*u;return{x:cv.clientWidth/2-V.x*u-w/2,y:cv.clientHeight/2+V.y*u-h/2,w,h}};
 const at={},hv={};B={flat:true,mid:{},sel:at,hov:hv,mat:{uniforms:{uH:{set value(v){if(!v&&hov){hov=0;S.forEach(s=>s.old=true)}}}}},
  paint(a,m){const id=N.indexOf(m);a===at?sel=id:hov=id;S.forEach(s=>s.old=true);dirty=true},
  pick(e){const r=cv.getBoundingClientRect(),q=box(),x=Math.floor((e.clientX-r.left-q.x)/q.w*W),y=Math.floor((e.clientY-r.top-q.y)/q.h*H);if(x<0||y<0||x>=W||y>=H)return null;const l=face().m[(y*W+x)*4];return l?N[l]:null}};
 const size=()=>{const d=Math.min(devicePixelRatio,2);cv.width=cv.clientWidth*d;cv.height=cv.clientHeight*d;dirty=true};new ResizeObserver(size).observe(cv);size();
 fig.classList.add('ready');$('#views').classList.add('two');cv.setAttribute('aria-label','Picture of the body. Use the arrow keys to see the other side, press a muscle to see its exercises. The muscle menu does the same.');draw();if(BACK.has(muscle))turnTo(Math.PI);
 let last=performance.now();const step=t=>{requestAnimationFrame(step);const dt=Math.min(.05,(t-last)/1000);last=t;const d=goal-yaw;if(Math.abs(d)>.0004){yaw+=drag||calm?d:d*(1-Math.exp(-dt*9));dirty=true}
  for(const k of ['z','x','y']){const e=G[k]-V[k];if(Math.abs(e)>.0003){V[k]+=calm||drag||pinch?e:e*(1-Math.exp(-dt*11));dirty=true}}
  if(mouse&&!drag){const e=mouse;mouse=null;setHover(B.pick(e))}
  if(!dirty)return;dirty=false;const s=face(),q=box(),r=cv.width/cv.clientWidth;if(s.old)fill(s);c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,cv.clientWidth,cv.clientHeight);c.imageSmoothingQuality='high';c.drawImage(s.k,q.x,q.y,q.w,q.h)};requestAnimationFrame(step)}
function setHover(m){if(m===hover)return;hover=m;cv.classList.toggle('hot',!!m);if(B){B.mat.uniforms.uH.value=m?1:0;if(m)B.paint(B.hov,m);dirty=true}}
function draw(){if(B)B.paint(B.sel,muscle)}
function turnTo(a){spin=false;if(B?.flat)a=Math.cos(a)>=0?0:Math.PI;goal=yaw+wrap(a-yaw)}
function look(z,x,y){G.z=Math.min(ZMAX,Math.max(1,z));if(G.z<1.02)G.z=1;const lx=.5*(1-1/G.z),ly=G.z===1?0:Math.max(0,1-HALF/G.z);G.x=Math.min(lx,Math.max(-lx,x));G.y=Math.min(ly,Math.max(-ly,y));
 if(G.z>1)spin=false;fig.classList.toggle('zoomed',G.z>1);$('#zoom [data-z="1"]').disabled=G.z>=ZMAX;$('#zoom [data-z="-1"]').disabled=G.z<=1}
// keeps the point under the cursor or between the fingers in place
function zoomAt(z,cx,cy){const r=cv.getBoundingClientRect(),u=((cx-r.left)/r.width*2-1)*HALF*r.width/r.height,v=(1-(cy-r.top)/r.height*2)*HALF;z=Math.min(ZMAX,Math.max(1,z));look(z,G.x+u/G.z-u/z,G.y+v/G.z-v/z)}
const two=()=>{const [a,b]=[...touch.values()];return{d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
// wheel down at normal size still scrolls the page
cv.addEventListener('wheel',e=>{if(!B||(e.deltaY>0&&G.z<=1&&!e.ctrlKey))return;e.preventDefault();const k=e.deltaMode===1?18:1;zoomAt(G.z*Math.exp(-Math.max(-120,Math.min(120,e.deltaY*k))*(e.ctrlKey?.01:.0028)),e.clientX,e.clientY)},{passive:false});
cv.addEventListener('touchstart',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
cv.addEventListener('gesturestart',e=>e.preventDefault());
$$('#zoom button').forEach(b=>b.onclick=()=>{let y=G.y;if(G.z===1&&B){const g=B.mid[N.indexOf(muscle)];if(g){const q=g.R[3]?g.R:g.L;y=q[1]/q[3]}}look(G.z*(+b.dataset.z>0?1.6:1/1.6),G.x,y)});
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);touch.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touch.size===2){drag=null;pinch=two();spin=false;goal=yaw;setHover(null);return}if(touch.size>2)return;drag={x:e.clientX,y:e.clientY,g:yaw,m:0,py:G.y};goal=yaw});
cv.addEventListener('pointermove',e=>{if(touch.has(e.pointerId))touch.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pinch){if(touch.size<2)return;const n=two(),r=cv.getBoundingClientRect(),w=2*HALF/r.height/G.z;look(G.z,G.x-(n.x-pinch.x)*w,G.y+(n.y-pinch.y)*w);zoomAt(G.z*n.d/pinch.d,n.x,n.y);pinch=n;return}
 if(drag){const d=e.clientX-drag.x;drag.m=Math.max(drag.m,Math.hypot(d,e.clientY-drag.y));if(drag.m>6){spin=false;goal=drag.g+d*.0095/Math.sqrt(G.z);if(G.z>1)look(G.z,G.x,drag.py+(e.clientY-drag.y)*2*HALF/cv.clientHeight/G.z);cv.classList.add('grab');setHover(null)}}else if(e.pointerType==='mouse')mouse=e});
const lift=e=>{touch.delete(e.pointerId);if(pinch&&touch.size<2)pinch=null};
cv.addEventListener('pointerup',e=>{lift(e);const tap=drag&&drag.m<=6;drag=null;if(B?.flat&&!tap)turnTo(yaw);cv.classList.remove('grab');if(tap&&B){const m=B.pick(e);spin=false;if(m)choose(m,false)}});
cv.addEventListener('pointercancel',e=>{lift(e);drag=null;cv.classList.remove('grab')});cv.addEventListener('pointerleave',()=>{mouse=null;setHover(null)});
cv.addEventListener('keydown',e=>{const d={ArrowLeft:-.4,ArrowRight:.4}[e.key];if(d){e.preventDefault();spin=false;if(B?.flat)turnTo(Math.cos(goal)>=0?Math.PI:0);else goal+=d}if('+=-'.includes(e.key)&&!e.ctrlKey&&!e.metaKey)$(`#zoom [data-z="${e.key==='-'?-1:1}"]`).click()});
$$('#views [data-a]').forEach(b=>b.onclick=()=>turnTo(+b.dataset.a));
/* skip leg day: the legs of the body get thin until the visitor trains them again */
let skipped=false;const thin={v:0,s:0};
$('#skip').onclick=()=>{skipped=!skipped;$('#skip').textContent=skipped?'Train legs':'Skip leg day';$('#skip').setAttribute('aria-pressed',skipped);const j=$('#joke');if(skipped)j.textContent='You by March.';j.classList.toggle('on',skipped);look(1,0,0);turnTo(-.35);if(calm)thin.v=+skipped;dirty=true};

/* exercise list */
const lv={beginner:0,intermediate:1,expert:2},rank=x=>(STAPLE.includes(x.n)?STAPLE.indexOf(x.n)-500:0)+(x.k==='strength'||x.k==='powerlifting'?0:x.k==='stretching'?20:10)+lv[x.l]*2+(x.c?0:1);
const GEAR=await fetch('gear.json').then(r=>r.json());
const steps=(x,log=true)=>{const box=el('div',{className:'info'}),q=x.n.replace(/ - /g,' ')+' proper form';
 const items=[...x.g.map(k=>el('figure',{},el('img',{src:`img/gear/${k}.webp`,alt:'',width:96,height:96,loading:'lazy'}),el('figcaption',{textContent:GEAR[k]}))),...x.go.map(t=>el('figure',{className:'word'},el('figcaption',{textContent:t})))];
 if(items.length)box.append(el('h4',{textContent:'You need'}),el('div',{className:'gear'},...items));else if(x.e==='body only')box.append(el('h4',{textContent:'You need'}),el('p',{textContent:'Nothing. Floor space is enough.'}));
 box.append(...(log?startLine(x):[]),el('a',{className:'yt',target:'_blank',rel:'noopener',href:'https://www.youtube.com/results?search_query='+encodeURIComponent(q),textContent:'Watch the technique on YouTube'}),el('h4',{textContent:'How to do it'}),el('ol',{},...x.t.map(t=>el('li',{textContent:t}))));if(log&&x.k!=='stretching')box.append(logBox(x.n));return box};
/* warm-up and stretch. Curated first, none of these needs a partner */
const WARM={chest:['Jumping Jacks','Arm Circles','Dynamic Chest Stretch'],shoulders:['Arm Circles','Shoulder Circles','Elbow Circles'],biceps:['Arm Circles','Elbow Circles','Wrist Circles'],triceps:['Arm Circles','Elbow Circles','Wrist Circles'],forearms:['Wrist Circles','Elbow Circles','Arm Circles'],traps:['Shoulder Raise','Shoulder Circles','Arm Circles'],lats:['Dynamic Back Stretch','Arm Circles','Cat Stretch'],'middle back':['Cat Stretch','Dynamic Back Stretch','Arm Circles'],'lower back':['Cat Stretch','Standing Pelvic Tilt','Pelvic Tilt Into Bridge'],abdominals:['High Knees','Cat Stretch','Standing Pelvic Tilt'],glutes:['High Knees','Standing Hip Circles','Butt Lift (Bridge)'],abductors:['High Knees','Standing Hip Circles','Side Leg Raises'],quadriceps:['High Knees','Standing Hip Circles','Bodyweight Squat'],adductors:['Side Leg Raises','Standing Hip Circles','Bodyweight Squat'],hamstrings:['Butt Kicks','Front Leg Raises','Inchworm'],calves:['Jumping Jacks','Ankle Circles','Knee Circles'],neck:['Shoulder Raise','Shoulder Circles','Arm Circles']};
const COOL={chest:['Elbows Back','Chest And Front Of Shoulder Stretch'],shoulders:['Shoulder Stretch','Upward Stretch'],biceps:['Standing Biceps Stretch'],triceps:['Triceps Stretch','Tricep Side Stretch'],forearms:['Kneeling Forearm Stretch','Side Wrist Pull'],traps:['Side Neck Stretch','Upper Back Stretch'],lats:['One Arm Against Wall','Side-Lying Floor Stretch'],'middle back':['Middle Back Stretch','Upper Back Stretch',"Child's Pose"],'lower back':["Child's Pose",'Hug Knees To Chest','Seated Spinal Twist'],abdominals:['Standing Lateral Stretch','Overhead Stretch','Seated Overhead Stretch'],glutes:['Ankle On The Knee','Knee Across The Body'],abductors:['Knee Across The Body','IT Band and Glute Stretch'],quadriceps:['On Your Side Quad Stretch','Kneeling Hip Flexor','All Fours Quad Stretch'],adductors:['Side Lying Groin Stretch','Groin and Back Stretch'],hamstrings:['90/90 Hamstring','Seated Floor Hamstring Stretch','Standing Toe Touches'],calves:['Calf Stretch Hands Against Wall','Standing Soleus And Achilles Stretch','Seated Calf Stretch'],neck:['Side Neck Stretch','Chin To Chest Stretch']};
{const no=[...Object.values(WARM),...Object.values(COOL)].flat().filter(n=>!by.has(n));if(no.length)console.error('Warm-up or stretch not in data',no)}
const DOSE={'Jumping Jacks':'30 sec','High Knees':'30 sec','Butt Kicks':'30 sec',Inchworm:'5 reps','Cat Stretch':'3 reps'};
const HINT={warm:'Do these first. Then one easy set of your first exercise.',stretch:'Do these after training. Hold about 30 seconds, no pain, both sides.'};

/* units. Everything is stored in kg and cm */
const LB=.45359237;let unit=store.get('unit',navigator.language==='en-US'?'lb':'kg');
const show1=v=>String(Math.round(v*10)/10),toU=kg=>unit==='lb'?kg/LB:kg,wt=kg=>`${show1(toU(kg))} ${unit}`;
const num=s=>{const t=String(s).trim().replace(',','.');return t===''?NaN:Number(t)};

/* dumbbell size. Ratios: one-rep max of one dumbbell / body weight, [starting, few months, year or more],
   from strengthlevel.com strength standards, read 2026-12-28 */
const LIFT={'Side Lateral Raise':['m.05 .10 .20','f.05 .10 .15'],'Standing Dumbbell Triceps Extension':['m.05 .15 .25','f.05 .10 .20'],'Dumbbell Flyes':['m.10 .20 .30','f.05 .10 .20'],'Dumbbell Bicep Curl':['m.10 .15 .30','f.05 .10 .20'],'Dumbbell Shoulder Press':['m.15 .25 .40','f.10 .15 .25'],'Dumbbell Lunges':['m.10 .20 .40','f.10 .20 .30'],'Standing Dumbbell Calf Raise':['m.10 .25 .45','f.10 .20 .35'],'Dumbbell Bench Press':['m.20 .35 .50','f.10 .20 .30'],'One-Arm Dumbbell Row':['m.20 .35 .55','f.15 .25 .35'],'Stiff-Legged Dumbbell Deadlift':['m.20 .35 .55','f.15 .30 .45'],'Dumbbell Shrug':['m.20 .35 .55','f.10 .20 .40']};
for(const k in LIFT)LIFT[k]=Object.fromEntries(LIFT[k].map(s=>[s[0],s.slice(1).split(' ').map(Number)]));
const ONE=new Set(['Standing Dumbbell Triceps Extension','One-Arm Dumbbell Row']);
const PAIRS=[['Side Lateral Raise','Standing Dumbbell Triceps Extension'],['Dumbbell Bicep Curl','Dumbbell Shoulder Press'],['Dumbbell Bench Press','One-Arm Dumbbell Row','Stiff-Legged Dumbbell Deadlift']];
const SIZES={kg:[1,2,3,4,5,6,7,8,9,10,12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,42,44,46,48,50],lb:[2,3,5,8,10,12,15,20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100,105,110]};
const me=Object.assign({sex:null,lvl:0,w:null,h:null},store.get('me',{}));
const ready=()=>me.sex&&me.w>=30&&me.w<=250&&me.h>=120&&me.h<=230;
// above BMI 25 only 40% of the extra weight counts: fat does not press dumbbells
const base=()=>{const top=25*(me.h/100)**2;return me.w>top?top+.4*(me.w-top):me.w};
// 12 clean reps, so sets of 8-12 leave a little in reserve (Epley: 1RM = w * (1 + reps / 30))
const raw=n=>LIFT[n][me.sex][me.lvl]*base()/(1+12/30);
const down=kg=>{const v=toU(kg);return SIZES[unit].reduce((a,b)=>b<=v+.25?b:a)};
const hold=n=>ONE.has(n)?'one dumbbell':'in each hand';

/* progress log: {exercise:[{d:'2026-12-28',w:kg,r:reps}]} */
let logs=store.get('log',{});if(!logs||typeof logs!=='object'||Array.isArray(logs))logs={};
const today=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const day=s=>new Date(s+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const timed=n=>['Plank','Side Bridge'].includes(n)||/^Isometric/.test(n);
const setTxt=(n,e)=>e.w?`${wt(e.w)} x ${e.r}${timed(n)?' sec':''}`:`${e.r} ${timed(n)?'sec':e.r===1?'rep':'reps'}`;
const score=e=>e.w?(e.r===1?e.w:e.w*(1+e.r/30)):e.r;
// best set of every day; once a weight was used, only sets with weight are compared
function series(n){const a=logs[n]||[],h=a.some(e=>e.w),m=new Map();for(const e of a)if(!h||e.w){const o=m.get(e.d);if(!o||score(e)>score(o))m.set(e.d,e)}return[...m.values()].sort((p,q)=>p.d<q.d?-1:1)}
const gain=s=>Math.round((score(s.at(-1))/score(s[0])-1)*100);
const NS='http://www.w3.org/2000/svg',sv=(t,a,txt)=>{const n=document.createElementNS(NS,t);for(const k in a)n.setAttribute(k,a[k]);if(txt!=null)n.textContent=txt;return n};
function chart(n,s){const W=420,H=150,T=24,Bm=112,L=8,R=412,ts=s.map(e=>+new Date(e.d+'T12:00')),v=s.map(score),lo=Math.min(...v),hi=Math.max(...v),pad=(hi-lo)*.12||1;
 const X=i=>L+(ts[i]-ts[0])/(ts.at(-1)-ts[0])*(R-L),Y=i=>Bm-(v[i]-lo+pad)/(hi-lo+2*pad)*(Bm-T),box=el('div',{className:'chart'}),tip=el('div',{className:'tip',hidden:true});
 const g=sv('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':`${n}: ${setTxt(n,s[0])} on ${day(s[0].d)}, ${setTxt(n,s.at(-1))} on ${day(s.at(-1).d)}`});
 const cross=sv('line',{y1:T-10,y2:Bm+8,class:'ax','stroke-width':1,visibility:'hidden'}),last=s.length-1;
 g.append(sv('line',{x1:L,x2:R,y1:Bm+8,y2:Bm+8,stroke:'#f3f4f0','stroke-opacity':.14}),cross,sv('polyline',{points:s.map((_,i)=>`${X(i)},${Y(i)}`).join(' '),fill:'none',class:'ln','stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'}));
 s.forEach((_,i)=>{if(s.length<=20||i===last)g.append(sv('circle',{cx:X(i),cy:Y(i),r:4,class:'pt','stroke-width':2}))});
 g.append(sv('text',{x:L,y:H-12},day(s[0].d)),sv('text',{x:R,y:H-12,'text-anchor':'end'},day(s[last].d)),sv('text',{class:'v',x:R,y:Math.max(14,Y(last)-12),'text-anchor':'end'},setTxt(n,s[last])));
 g.onpointermove=e=>{const r=g.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W;let k=0;s.forEach((_,i)=>{if(Math.abs(X(i)-x)<Math.abs(X(k)-x))k=i});cross.setAttribute('x1',X(k));cross.setAttribute('x2',X(k));cross.setAttribute('visibility','visible');tip.hidden=false;tip.textContent=`${day(s[k].d)}: ${setTxt(n,s[k])}`;tip.style.left=Math.min(82,Math.max(18,X(k)/W*100))+'%';tip.style.top=Y(k)/H*100-6+'%'};
 g.onpointerleave=()=>{tip.hidden=true;cross.setAttribute('visibility','hidden')};box.append(g,tip);return box}
function logBox(n,full,changed){const box=el('div',{className:'log'}),x=by.get(n);
 const draw=(msg='')=>{const a=logs[n]||[],prev=a.at(-1),s=series(n),body=x.e==='body only';
  const start=LIFT[n]&&ready()?show1(down(raw(n))):'';
  const w=el('input',{inputMode:'decimal',autocomplete:'off',value:prev?(prev.w?show1(toU(prev.w)):''):start,placeholder:body?'0':''}),r=el('input',{inputMode:'numeric',autocomplete:'off',value:prev?prev.r:''}),m=el('p',{className:'msg',textContent:msg});m.setAttribute('role','status');
  const f=el('form',{noValidate:true},el('label',{},body?`Added ${unit}`:unit==='kg'?'Weight, kg':'Weight, lb',w),el('label',{},timed(n)?'Seconds':'Reps',r),el('button',{textContent:'Save set'}));
  f.onsubmit=e=>{e.preventDefault();const wv=w.value.trim()===''?(body?0:NaN):num(w.value),rv=num(r.value),kg=unit==='lb'?wv*LB:wv;
   if(!(kg>=0&&kg<=700)){m.textContent='Write the weight as a number.';w.focus();return}if(!(Number.isInteger(rv)&&rv>0&&rv<=999)){m.textContent=timed(n)?'Write the seconds as a whole number.':'Write the reps as a whole number.';r.focus();return}
   const it={d:today(),w:Math.round(kg*1000)/1000,r:rv},old=series(n),best=old.length?Math.max(...old.map(score)):null,cmp=old.length&&!!old[0].w===!!it.w;(logs[n]??=[]).push(it);store.set('log',logs);draw(cmp&&score(it)>best+1e-6?'Saved. New best.':'Saved.');changed?.();box.querySelector('form button').focus()};
  box.replaceChildren(...(full?[]:[el('div',{className:'top'},el('h4',{textContent:'Your sets'}),unitSeg())]),f,m);
  if(s.length>1){const p=gain(s),wtd=s[0].w;box.append(el('p',{className:'grow',textContent:`${setTxt(n,s[0])} → ${setTxt(n,s.at(-1))}`}),el('p',{className:'note',textContent:p===0?'Same level as on the first day.':wtd?`Estimated one-rep max is ${p>0?'up':'down'} ${Math.abs(p)}%. Extra reps count too.`:`Best set is ${p>0?'up':'down'} ${Math.abs(p)}%.`}),chart(n,s))}
  else if(s.length)box.append(el('p',{className:'note',textContent:'The chart starts on your second training day.'}));
  const days=[...new Set(a.map(e=>e.d))].sort().reverse();if(days.length)box.append(el('ul',{className:'hist'},...days.slice(0,full?60:3).map(d=>el('li',{},el('b',{textContent:day(d)}),el('div',{},...a.filter(e=>e.d===d).map(e=>{const b=el('button',{textContent:'×',type:'button'});b.setAttribute('aria-label',`Remove ${setTxt(n,e)}, ${day(d)}`);b.onclick=()=>{logs[n].splice(logs[n].indexOf(e),1);if(!logs[n].length)delete logs[n];store.set('log',logs);draw('Removed.');changed?.()};return el('span',{textContent:setTxt(n,e)+' '},b)}))))))};
 draw();box.redraw=()=>draw();return box}
function unitSeg(){const s=el('div',{className:'seg'},...['lb','kg'].map(u=>{const b=el('button',{textContent:u,type:'button',onclick:()=>setUnit(u)});b.dataset.v=u;b.setAttribute('aria-label',u==='lb'?'US units, pounds':'Metric units, kilograms');return b}));pressed(s,unit);return s}
// every open exercise follows the chosen units at once
function setUnit(u){unit=u;store.set('unit',u);units();$$('.log').forEach(l=>l.redraw?.());$$('.start').forEach(p=>{const n=startLine(by.get(p.dataset.n))[0];if(n)p.replaceWith(n)});if($('#fitd').open)fitForm();if($('#progd').open)progress()}
function startLine(x){if(!LIFT[x.n])return[];const b=el('button',{className:'link',textContent:ready()?'Change':'Which dumbbells should I take?',type:'button',onclick:openFit});const p=ready()?el('p',{className:'start'},`Start with about ${down(raw(x.n))} ${unit} ${ONE.has(x.n)?'(one dumbbell)':'in each hand'}. `,b):el('p',{className:'start'},b);p.dataset.n=x.n;return[p]}

/* lock: details open after the visitor pastes the link to the post about this site.
   id: the number at the end of the post link. While it is empty, any post of this account opens the site. */
const POST={user:'genneelcool',id:'2137663844956680482'};
let opened=store.get('open',''),after=null;const isOpen=()=>opened===(POST.id||'any');
function detail(row,n,x,log=true){const o=row.querySelector('.info');if(!o&&!isOpen()){after=()=>detail(row,n,x,log);$('#ge').textContent='';$('#gi').value='';$('#gate').showModal();gateStep();return}
 o?o.remove():row.append(steps(x,log));n.setAttribute('aria-expanded',!o)}
function check(v){const m=v.trim().match(/^(?:https?:\/\/)?(?:www\.|mobile\.|m\.)?(?:x|twitter)\.com\/(\w+)(?:\/web)?\/status\/(\d{5,25})(?![\w])/i);
 if(!m)return v.trim()?'This is not a link to an X post.':'Paste the link first.';
 const user=m[1].toLowerCase(),own=user===POST.user||user==='i';
 return POST.id?(m[2]===POST.id?'':`This is another post. Use the one from @${POST.user}.`):user===POST.user?'':own?`Use the link that has ${POST.user} in it.`:`This is another post. Use the one from @${POST.user}.`}
$('#gp').href=`https://x.com/${POST.user}${POST.id?'/status/'+POST.id:''}`;
$('#gf').onsubmit=e=>{e.preventDefault();const t=check($('#gi').value);$('#ge').textContent=t;if(t){$('#gi').focus();return}store.set('link',POST.id||'any');gateStep()};
/* step 2: follow. The site cannot see who follows whom, so it trusts the visitor's word. */
function gateStep(){const two=store.get('link','')===(POST.id||'any');$('#gf').hidden=two;$('#gs').hidden=!two;$('#gate').setAttribute('aria-labelledby',two?'gh':'gt');(two?$('#gh'):$('#gi')).focus()}
$('#gu').textContent='@'+POST.user;$('#gl').textContent='Follow @'+POST.user;$('#gl').href='https://x.com/intent/follow?screen_name='+POST.user;
$('#gl').onclick=()=>setTimeout(()=>$('#gd').hidden=false,1500);
$('#gd').onclick=()=>{opened=POST.id||'any';store.set('open',opened);const f=after;after=null;$('#gate').close();f?.()};
$('#gx').onclick=()=>$('#gate').close();
function pressed(box,v){[...box.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===String(v)))}
const train=(m,k)=>{const a=ex.filter(x=>x.m===m&&x.q===k),b=a.filter(x=>x.k!=='stretching'||STAPLE.includes(x.n));return b.length?b:a};
function moves(){const w=mode==='warm',n=w?WARM[muscle]:[...new Set([...COOL[muscle],...ex.filter(x=>x.m===muscle&&x.k==='stretching'&&x.q===0&&!/partner/i.test(x.t.join(' '))&&!WARM[muscle].includes(x.n)&&!/circles|raises|superman/i.test(x.n)).map(x=>x.n)])];
 return n.map(k=>{const x=by.get(k),row=el('div',{className:'row'}),b=el('button',{className:'name',textContent:k});b.setAttribute('aria-expanded',false);b.onclick=()=>detail(row,b,x,false);row.append(el('div',{className:'line'},b,el('span',{className:'tag',textContent:w?DOSE[k]||'10 reps':'30 sec'})));return row})}
$$('#mode button').forEach(b=>b.onclick=()=>{mode=b.dataset.v;all=false;list()});
function list(top=true){pressed($('#mode'),mode);$('#kit').hidden=mode!=='train';if(mode!=='train'){$('#list').replaceChildren(el('p',{id:'hint',textContent:HINT[mode]}),...moves());$('#list').scrollTop=0;return}
 const r=train(muscle,kit).sort((a,b)=>rank(a)-rank(b)),box=$('#list'),max=innerWidth>860?12:5;pressed($('#kit'),kit);box.replaceChildren();if(top)box.scrollTop=0;
 if(!r.length)box.append(el('p',{className:'empty',textContent:'Nothing here with that kit. Try another option above.'}));
 (all?r:r.slice(0,max)).forEach(x=>{const on=picks.has(x.n),p=el('button',{className:'pick',textContent:on?'✓':'+'});p.setAttribute('aria-pressed',on);p.setAttribute('aria-label',`Add ${x.n} to my week`);
  p.onclick=()=>{const o=!picks.has(x.n);o?picks.add(x.n):picks.delete(x.n);p.textContent=o?'✓':'+';p.setAttribute('aria-pressed',o);store.set('picks',[...picks]);count()};
  const row=el('div',{className:'row'}),n=el('button',{className:'name',textContent:x.n});n.setAttribute('aria-expanded',false);
  n.onclick=()=>detail(row,n,x);
  row.append(el('div',{className:'line'},n,el('span',{className:'tag',textContent:kit===2&&KIT[x.e]||''}),p));box.append(row)});
 if(!all&&r.length>max)box.append(el('button',{className:'name more',textContent:`Show all ${r.length}`,onclick(){all=true;list(false)}}))}
function count(){$('#week').textContent=picks.size?`My week (${picks.size})`:'My week'}
function choose(m,turn=true){muscle=m;all=false;hover=null;$('#muscle').value=m;
 if(turn)turnTo(BACK.has(m)?Math.PI-.35:m==='abductors'?-1.1:-.35);
 if(turn&&G.z>1&&B){const g=B.mid[N.indexOf(m)],q=g&&(g.R[3]?g.R:g.L);if(q)look(G.z,0,q[1]/q[3])}
 if(!ex.some(x=>x.m===m&&x.q===kit&&x.k!=='stretching'))kit=[0,1,2].find(k=>ex.some(x=>x.m===m&&x.q===k&&x.k!=='stretching'))??[0,1,2].find(k=>ex.some(x=>x.m===m&&x.q===k));
 draw();list()}
$('#muscle').append(...N.slice(1).map(m=>el('option',{value:m,textContent:label(m)})));$('#muscle').onchange=e=>choose(e.target.value);
$$('#kit button').forEach(b=>b.onclick=()=>{kit=+b.dataset.v;all=false;list()});

/* weekly plan */
const T={A:['Full body A',['quads','chest','back','hams','shoulders','abs']],B:['Full body B',['hams','back','chest','quads','triceps','biceps']],C:['Full body C',['quads','shoulders','back','hams','chest','abs']],
 U:['Upper body',['chest','back','shoulders','back','biceps','triceps']],L:['Lower body',['quads','hams','quads','hams','calves','abs']],P:['Push',['chest','shoulders','chest','shoulders','triceps']],Q:['Pull',['back','back','biceps','biceps','abs']]};
const WEEK={2:[['MON','A'],['THU','B']],3:[['MON','A'],['WED','B'],['FRI','C']],4:[['MON','U'],['TUE','L'],['THU','U'],['FRI','L']],5:[['MON','U'],['TUE','L'],['WED','P'],['FRI','Q'],['SAT','L']]};
const opt=Object.assign({days:3,kit:null,goal:'muscle'},store.get('opt',{}));let plan=store.get('plan',null);
const valid=p=>Array.isArray(p)&&p.every(d=>d.items?.every(i=>by.has(i.n)));if(!valid(plan))plan=null;
/* small muscles and stretches are added on top, they never replace a main exercise */
const EXTRA=new Set(['neck','forearms','traps','abductors','adductors']);
const mine=g=>[...picks].filter(n=>{const x=by.get(n);return GROUP[x.m]===g&&!EXTRA.has(x.m)&&x.k!=='stretching'});
const pool=g=>[...new Set([...mine(g),...(POOL[g]?.[opt.kit]??[])])];
function make(){const used={};plan=WEEK[opt.days].map(([d,t])=>{const today=new Set(),items=[];for(const g of T[t][1]){const free=pool(g).filter(n=>!today.has(n));if(!free.length)continue;const n=free.reduce((a,b)=>(used[b]||0)<(used[a]||0)?b:a);used[n]=(used[n]||0)+1;today.add(n);items.push({n,g})}return{d,t:T[t][0],items}});
 for(const n of picks)if(!used[n]){const g=GROUP[by.get(n).m],c=plan.filter(d=>d.items.some(i=>i.g===g)),to=(c.length?c:plan).reduce((a,b)=>b.items.length<a.items.length?b:a);to.items.push({n,g})}
 save()}
const save=()=>{store.set('plan',plan);store.set('opt',opt)};
function sets(n){const x=by.get(n);if(x.k==='stretching'&&n!=='Superman')return'2 x 30 sec';if(['Plank','Side Bridge'].includes(n))return'3 x 30-60 sec';if(/^Isometric Neck/.test(n))return'3 x 10-20 sec';if(x.q===0)return'3 x max, minus 2';
 return opt.goal==='strength'?(x.c?'4 x 4-6':'3 x 8-10'):opt.goal==='fit'?'3 x 12-15':'3 x 8-12'}
const REST={muscle:'Rest 90 seconds between sets.',strength:'Rest 2-3 minutes on the big lifts.',fit:'Rest 45-60 seconds between sets.'};
function show(){$$('.opts .seg').forEach(s=>pressed(s,opt[s.dataset.o]));
 const bw=plan.some(d=>d.items.some(i=>by.get(i.n).q===0));
 $('#note').textContent=REST[opt.goal]+(opt.kit?' When you hit the top number on every set, add weight.':'')+(bw?' "Max, minus 2" means stop when you have 2 good reps left.':'')+(plan.some(d=>d.items.some(i=>/^(Pullups|Chin-Up)$/.test(i.n)))?' Pull-ups need a bar. No bar? Swap them.':'');
 $('#days').replaceChildren(...plan.map(d=>el('section',{className:'day'},el('h3',{textContent:d.t},el('span',{textContent:d.d[0]+d.d.slice(1).toLowerCase()})),...d.items.map(i=>{const row=el('div',{className:'row'}),n=el('button',{className:'name',textContent:i.n});n.setAttribute('aria-expanded',false);
  n.onclick=()=>detail(row,n,by.get(i.n));
  const line=el('div',{className:'line'},n,el('span',{className:'sets',textContent:sets(i.n)})),p=pool(i.g),next=[...p.slice(p.indexOf(i.n)+1),...p].find(q=>!d.items.some(k=>k.n===q));
  if(next){const s=el('button',{className:'swap',textContent:'⇄',title:'Swap for '+next});s.setAttribute('aria-label',`Swap ${i.n}`);s.onclick=()=>{i.n=next;save();show()};line.append(s)}
  row.append(line);return row}))))}
let sig=store.get('sig','');const now=()=>JSON.stringify([opt,[...picks]]);
function week(fromKit){if(opt.kit===null)opt.kit=fromKit;if(!plan||sig!==now()){make();store.set('sig',sig=now())}show();const d=$('#plan');if(!d.open)d.showModal();d.scrollTop=0}
$('#build').onclick=()=>{opt.kit=kit;week(kit)};$('#week').onclick=()=>week(kit);
$$('.opts button').forEach(b=>b.onclick=()=>{const k=b.parentNode.dataset.o;opt[k]=k==='goal'?b.dataset.v:+b.dataset.v;if(k!=='goal')make();else save();store.set('sig',sig=now());show()});
$('#close').onclick=()=>$('#plan').close();$('#print').onclick=()=>print();
$('#copy').onclick=async e=>{const b=e.currentTarget,t=plan.map(d=>`${d.d}: ${d.t}\n`+d.items.map(i=>`  ${i.n}, ${sets(i.n)}`).join('\n')).join('\n\n');try{await navigator.clipboard.writeText(t);b.textContent='Copied'}catch{b.textContent='Could not copy'}setTimeout(()=>b.textContent='Copy as text',1800)};

/* dumbbell picker */
const units=()=>$$('[data-u]').forEach(s=>pressed(s,unit));let fitDirty=false;
function fitForm(){units();$$('[data-f]').forEach(s=>pressed(s,me[s.dataset.f]));const F=(t,v,set)=>{const i=el('input',{inputMode:'decimal',autocomplete:'off',value:v});i.oninput=()=>{set(num(i.value));fitSave()};return el('label',{},t,i)};
 if(unit==='kg')$('#nums').replaceChildren(F('Weight, kg',me.w?show1(me.w):'',v=>me.w=v||null),F('Height, cm',me.h?String(Math.round(me.h)):'',v=>me.h=v||null));
 else{let t=me.h?Math.round(me.h/2.54):null,ft=t?Math.floor(t/12):null,inch=t?t%12:null;const put=()=>me.h=ft?(ft*12+(inch||0))*2.54:null;$('#nums').replaceChildren(F('Weight, lb',me.w?show1(me.w/LB):'',v=>me.w=v?v*LB:null),F('Height, ft',ft??'',v=>{ft=v;put()}),F('Inches',inch??'',v=>{inch=v;put()}))}
 fitShow()}
function fitSave(){store.set('me',me);fitDirty=true;fitShow()}
function fitShow(){const o=$('#fitout');if(!ready()){const bad=(me.w&&(me.w<30||me.w>250))||(me.h&&(me.h<120||me.h>230));o.replaceChildren(el('p',{textContent:bad&&me.sex?'Check the numbers. The table covers adults of 30 to 250 kg and 120 to 230 cm.':'Fill in all the fields, and the weights show up here.'}));return}
 const p=[...new Set(PAIRS.map(g=>down(g.reduce((a,n)=>a+raw(n),0)/g.length)))],t=p.length>1?p.slice(0,-1).join(', ')+' and '+p.at(-1):p[0];
 o.replaceChildren(el('p',{className:'take',textContent:`Take ${t} ${unit}`}),el('p',{textContent:p.length>1?'A pair of each. The light pair is for raises, the heavy one for presses, rows and deadlifts. If your exact size below is missing, use the next lighter pair.':'One pair is enough to start.'}),
  el('div',{className:'lifts'},...Object.keys(LIFT).map(n=>el('div',{className:'row'},el('div',{className:'line'},el('span',{textContent:n}),el('b',{},`${down(raw(n))} ${unit} `,el('small',{textContent:hold(n)})))))),
  el('p',{textContent:'These are estimates for 8 to 12 reps. If you cannot do 8 clean ones, go lighter. If 12 feel easy, take the next size.'}),
  el('p',{className:'note'},'Based on average lifts from ',el('a',{href:'https://strengthlevel.com/strength-standards',target:'_blank',rel:'noopener',textContent:'Strength Level'}),'. Height is used when weight is above BMI 25: then only part of the extra weight counts. For adults without injuries.'))}
function openFit(){fitForm();const d=$('#fitd');if(!d.open)d.showModal();d.scrollTop=0}
$('#fit').onclick=openFit;
$$('[data-f] button').forEach(b=>b.onclick=()=>{const k=b.parentNode.dataset.f;me[k]=k==='lvl'?+b.dataset.v:b.dataset.v;pressed(b.parentNode,me[k]);fitSave()});
$$('[data-u] button').forEach(b=>b.onclick=()=>setUnit(b.dataset.v));
$$('.shut').forEach(b=>b.onclick=()=>b.closest('dialog').close());
const refresh=()=>{if(!fitDirty)return;fitDirty=false;list(false);if($('#plan').open)show()};$('#fitd').addEventListener('close',refresh);$('#progd').addEventListener('close',refresh);

/* progress page */
let openLog=null;
function progress(){units();const names=Object.keys(logs).filter(n=>by.has(n)).sort((a,b)=>logs[b].at(-1).d<logs[a].at(-1).d?-1:1);if(openLog&&!names.includes(openLog))names.unshift(openLog);
 const pickable=[...new Set([...(plan||[]).flatMap(d=>d.items.map(i=>i.n)),...picks,...STAPLE])].filter(n=>by.get(n).k!=='stretching').sort();
 $('#logsel').replaceChildren(el('option',{value:'',textContent:'Choose an exercise'}),...pickable.map(n=>el('option',{value:n,textContent:n})));
 $('#logs').replaceChildren(...(names.length?names.map(n=>{const row=el('div',{className:'row'}),b=el('button',{className:'name',textContent:n}),sum=el('span',{className:'sum'});
  const upd=()=>{const s=series(n);sum.textContent=!s.length?'':s.length>1?`${setTxt(n,s[0])} → ${setTxt(n,s.at(-1))}`:setTxt(n,s[0])};upd();
  const flip=o=>{const l=row.querySelector('.log');if(l)l.remove();if(o)row.append(logBox(n,true,()=>{upd();fitDirty=true}));b.setAttribute('aria-expanded',o)};
  b.onclick=()=>{const o=!row.querySelector('.log');openLog=o?n:null;flip(o)};row.append(el('div',{className:'line'},b,sum));flip(n===openLog);return row}):[el('p',{className:'empty',textContent:'No sets yet. Choose an exercise above and write the first one.'})]))}
$('#logsel').onchange=e=>{if(!e.target.value)return;openLog=e.target.value;progress();const l=$('#logs .log');[...$$('#logs .log input')].find(i=>!i.value)?.focus();l?.scrollIntoView({block:'nearest'})};
$('#prog').onclick=()=>{progress();const d=$('#progd');d.showModal();d.scrollTop=0};

count();list();$('#muscle').value=muscle;
const has3D=()=>{try{const g=document.createElement('canvas').getContext('webgl2');g?.getExtension('WEBGL_lose_context')?.loseContext();return!!g}catch{return false}};
(has3D()?body().catch(e=>{console.error('3D body did not load',e);return flatBody()}):flatBody()).catch(e=>{console.error('Body did not load',e);fig.classList.add('flat')});
