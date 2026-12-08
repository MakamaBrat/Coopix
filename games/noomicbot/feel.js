/* ---------- Noomic Bot: «ощущение» игры — умная камера, трюки и серии с очками, звук, частицы, вибрация ----------
   Вставляется скриптом scripts/build_noomic_plus.py после i18n.js. Физику не меняет: запись и повторы работают как раньше.
   Модуль стоит внутри основного скрипта ДО строк «let W=…», «const cam», «const SFX» — поэтому W, cam, SFX, RP, screen
   трогаем только внутри функций, которые вызываются позже (кадр, события, DOMContentLoaded). */
{
const FT={
 ru:{"f.flipB":"Сальто назад","f.flipF":"Сальто вперёд","f.flip2B":"Двойное сальто назад","f.flip2F":"Двойное сальто вперёд","f.flip3B":"Тройное сальто назад","f.flip3F":"Тройное сальто вперёд","f.flipNB":"Сальто назад ×{0}","f.flipNF":"Сальто вперёд ×{0}",
  "f.tw1":"Полвинта","f.tw2":"Винт","f.tw3":"Полтора винта","f.tw4":"Двойной винт","f.twN":"Винт ×{0}","f.giant":"Солнышко","f.gap":"Перелёт","f.regrab":"Перехват","f.foot":"Хват ногами",
  "f.land":"Приземление","f.dismount":"Соскок","f.sloppy":"Неточное приземление","f.glass":"Стекло","f.combo":"Серия","f.lost":"Серия сорвана","f.rec":"Рекорд карты!","f.best":"Рекорд",
  "f.cam":"Умная камера","f.vib":"Вибрация","f.tricks":"Очки за трюки","f.half":"половина очков"},
 uk:{"f.flipB":"Сальто назад","f.flipF":"Сальто вперед","f.flip2B":"Подвійне сальто назад","f.flip2F":"Подвійне сальто вперед","f.flip3B":"Потрійне сальто назад","f.flip3F":"Потрійне сальто вперед","f.flipNB":"Сальто назад ×{0}","f.flipNF":"Сальто вперед ×{0}",
  "f.tw1":"Півгвинта","f.tw2":"Гвинт","f.tw3":"Півтора гвинта","f.tw4":"Подвійний гвинт","f.twN":"Гвинт ×{0}","f.giant":"Сонечко","f.gap":"Переліт","f.regrab":"Перехоплення","f.foot":"Хват ногами",
  "f.land":"Приземлення","f.dismount":"Зіскок","f.sloppy":"Неточне приземлення","f.glass":"Скло","f.combo":"Серія","f.lost":"Серію зірвано","f.rec":"Рекорд карти!","f.best":"Рекорд",
  "f.cam":"Розумна камера","f.vib":"Вібрація","f.tricks":"Очки за трюки","f.half":"половина очок"},
 en:{"f.flipB":"Back flip","f.flipF":"Front flip","f.flip2B":"Double back flip","f.flip2F":"Double front flip","f.flip3B":"Triple back flip","f.flip3F":"Triple front flip","f.flipNB":"Back flip ×{0}","f.flipNF":"Front flip ×{0}",
  "f.tw1":"Half twist","f.tw2":"Full twist","f.tw3":"1½ twist","f.tw4":"Double twist","f.twN":"Twist ×{0}","f.giant":"Giant swing","f.gap":"Release move","f.regrab":"Regrab","f.foot":"Foot hang",
  "f.land":"Landing","f.dismount":"Dismount","f.sloppy":"Sloppy landing","f.glass":"Glass","f.combo":"Combo","f.lost":"Combo lost","f.rec":"Map record!","f.best":"Best",
  "f.cam":"Smart camera","f.vib":"Vibration","f.tricks":"Trick score","f.half":"half points"}};
for(const L in I18N)Object.assign(I18N[L],FT[L]||FT.en);

const cl=(v,a,b)=>v<a?a:v>b?b:v;
const fmtN=n=>{try{return Math.round(n).toLocaleString(LANG==="uk"?"uk":LANG==="ru"?"ru":"en").replace(/,/g," ")}catch(e){return String(Math.round(n))}};
const alive=()=>typeof W!=="undefined"&&W&&W.B&&W.st;
const seeking=()=>typeof RP!=="undefined"&&RP&&RP.target>=0;

/* ================= вибрация (Android; на iPhone navigator.vibrate нет — тихо ничего не делаем) ================= */
const canVib=typeof navigator!=="undefined"&&typeof navigator.vibrate==="function";
/* до первого касания Chrome вибрацию запрещает и пишет ошибку в консоль — тогда молчим */
function buzz(p){if(!canVib||SAVE.set.vib===false||seeking())return;const ua=navigator.userActivation;if(ua&&!ua.hasBeenActive)return;try{navigator.vibrate(p)}catch(e){}}
window.__ncBuzz=buzz;

/* ================= умная камера: опережение по скорости, отдаление на скорости, в портрете шире обзор ================= */
const CAMX={x:0,y:0,lx:0,ly:0,z:1,t:0,snap:true};
const camAdjust=function(view,t,i){
  const now=performance.now();let dt=(now-CAMX.t)/1000;CAMX.t=now;if(!(dt>0)||dt>.25){dt=1/60;CAMX.snap=true}
  const c=t.com(),st=t.st||{},air=st.mode==="air";
  /* тряска, которую добавил основной кадр (случайный сдвиг относительно его камеры) — сохраняем */
  const sx=i.cx-cam.x,sy=i.cy-cam.y;
  const w=st.ragdoll?.5:air?1:st.mode==="bar"?.3:0;
  const tlx=cl(c.vx*.32,-2.6,2.6)*w,tly=cl(c.vy*.12,-.9,1.1)*w,ka=1-Math.exp(-dt*(air?2.4:1.3));
  CAMX.lx+=(tlx-CAMX.lx)*ka;CAMX.ly+=(tly-CAMX.ly)*ka;
  /* портрет: обзор по горизонтали ~4 м в каждую сторону (раньше ~2,7 м — следующую перекладину было не видно) */
  const cm=view.camera,asp=cm.aspect||1;let pf=1;
  if(asp<1){const th=Math.tan(cm.fov*Math.PI/360)*asp;pf=cl(4.1/(5*th),1,1.9)}
  const sp=Math.hypot(c.vx,c.vy),tz=1+cl((sp-4)/15,0,.3)*(air?1:.45);
  CAMX.z+=(tz-CAMX.z)*(1-Math.exp(-dt*1.4));
  const tx=c.x+CAMX.lx,ty=c.y+.3+CAMX.ly;
  if(CAMX.snap||Math.hypot(tx-CAMX.x,ty-CAMX.y)>9){CAMX.x=tx;CAMX.y=ty;CAMX.lx=CAMX.ly=0;CAMX.z=1;CAMX.snap=false}
  else{CAMX.x+=(tx-CAMX.x)*(1-Math.exp(-dt*5.2));CAMX.y+=(ty-CAMX.y)*(1-Math.exp(-dt*3.8))}
  return Object.assign({},i,{cx:CAMX.x+sx,cy:CAMX.y+sy,D:i.D*pf*CAMX.z})};

/* ================= частицы: мел с ладоней при хвате, пыль при приземлении, искры серии ================= */
const PN=200,PS={x:new Float32Array(PN),y:new Float32Array(PN),z:new Float32Array(PN),vx:new Float32Array(PN),vy:new Float32Array(PN),vz:new Float32Array(PN),
 life:new Float32Array(PN),max:new Float32Array(PN),s0:new Float32Array(PN),s1:new Float32Array(PN),dr:new Float32Array(PN),gr:new Float32Array(PN),
 cr:new Float32Array(PN),cg:new Float32Array(PN),cb:new Float32Array(PN),a0:new Float32Array(PN),i:0,live:0,obj:null,view:null};
const hexC=h=>{const n=parseInt(h.slice(1),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};
const PC={chalk:["#ffffff","#f1f1f4","#e6e6ec"].map(hexC),dust:["#efe6d6","#e0d6c4","#f6f1e8"].map(hexC),gold:["#ffd24a","#fff3b8","#ffb020","#ffffff"].map(hexC),
 red:["#ff5a4a","#ff8a6a","#ffffff"].map(hexC),water:["#d8f4ff","#ffffff","#9fdfff"].map(hexC)};
function psBuild(view){
  const g=new T3.BufferGeometry();
  g.setAttribute("position",new T3.BufferAttribute(new Float32Array(PN*3),3));
  g.setAttribute("pcol",new T3.BufferAttribute(new Float32Array(PN*3),3));
  g.setAttribute("palpha",new T3.BufferAttribute(new Float32Array(PN),1));
  g.setAttribute("psize",new T3.BufferAttribute(new Float32Array(PN),1));
  const m=new T3.ShaderMaterial({uniforms:{sc:{value:400}},transparent:true,depthWrite:false,
   vertexShader:"attribute vec3 pcol;attribute float palpha;attribute float psize;uniform float sc;varying vec3 vC;varying float vA;void main(){vC=pcol;vA=palpha;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=psize>0.0?max(1.5,psize*sc/max(.2,-mv.z)):0.0;gl_Position=projectionMatrix*mv;}",
   fragmentShader:"varying vec3 vC;varying float vA;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d)*4.0;if(r>1.0||vA<.004)discard;gl_FragColor=vec4(vC,vA*(1.0-r));}"});
  const p=new T3.Points(g,m);p.frustumCulled=false;p.renderOrder=30;view.scene.add(p);PS.obj=p;PS.view=view}
function burst(x,y,n,o){
  for(let k=0;k<n;k++){const i=PS.i=(PS.i+1)%PN,a=(o.a0!=null?o.a0+Math.random()*(o.a1-o.a0):Math.random()*Math.PI*2),sp=o.v0+Math.random()*(o.v1-o.v0),r=o.r||.08;
   PS.x[i]=x+(Math.random()-.5)*r*2;PS.y[i]=y+(Math.random()-.5)*r;PS.z[i]=(Math.random()-.5)*(o.zr||.6);
   PS.vx[i]=Math.cos(a)*sp+(o.vx||0);PS.vy[i]=Math.sin(a)*sp+(o.vy||0);PS.vz[i]=(Math.random()-.5)*sp*.7;
   PS.life[i]=PS.max[i]=o.l0+Math.random()*(o.l1-o.l0);PS.s0[i]=o.s0*(.7+Math.random()*.6);PS.s1[i]=o.s1*(.7+Math.random()*.6);PS.dr[i]=o.dr||2;PS.gr[i]=o.g||0;
   const c=o.c[(Math.random()*o.c.length)|0];PS.cr[i]=c[0];PS.cg[i]=c[1];PS.cb[i]=c[2];PS.a0[i]=o.al||.9}
  PS.live=PN}
const FXP={
 chalk:(x,y,k)=>burst(x,y,Math.round(10+8*k),{c:PC.chalk,v0:.25,v1:.9+k,l0:.55,l1:1.1,s0:.07,s1:.34,dr:3.2,g:-.35,r:.12,al:.85}),
 dust:(x,y,k)=>{burst(x,y,Math.round(8+14*k),{c:PC.dust,a0:Math.PI*.05,a1:Math.PI*.3,v0:.6,v1:1.4+2.2*k,l0:.45,l1:.95,s0:.1,s1:.5,dr:2.6,g:.6,r:.25,al:.8});
  burst(x,y,Math.round(8+14*k),{c:PC.dust,a0:Math.PI*.7,a1:Math.PI*.95,v0:.6,v1:1.4+2.2*k,l0:.45,l1:.95,s0:.1,s1:.5,dr:2.6,g:.6,r:.25,al:.8})},
 gold:(x,y,k)=>burst(x,y,Math.round(18+20*k),{c:PC.gold,v0:1.6,v1:3.6+2*k,l0:.5,l1:1,s0:.09,s1:.02,dr:2.4,g:2.2,r:.3,al:1}),
 red:(x,y)=>burst(x,y,16,{c:PC.red,v0:1,v1:2.6,l0:.35,l1:.7,s0:.08,s1:.02,dr:3,g:3,r:.2,al:1})};
function psStep(view,dt){
  if(!PS.obj||PS.view!==view)psBuild(view);
  const p=PS.obj;if(!PS.live){p.visible=false;return}
  p.visible=true;const g=p.geometry,P=g.attributes.position.array,C=g.attributes.pcol.array,A=g.attributes.palpha.array,S=g.attributes.psize.array;let n=0;
  for(let i=0;i<PN;i++){
   if(PS.life[i]<=0){if(S[i]!==0){S[i]=0;A[i]=0}continue}
   n++;PS.life[i]-=dt;const k=Math.exp(-PS.dr[i]*dt);PS.vx[i]*=k;PS.vy[i]=PS.vy[i]*k-PS.gr[i]*dt;PS.vz[i]*=k;
   PS.x[i]+=PS.vx[i]*dt;PS.y[i]+=PS.vy[i]*dt;PS.z[i]+=PS.vz[i]*dt;
   const u=1-Math.max(0,PS.life[i])/PS.max[i];
   P[i*3]=PS.x[i];P[i*3+1]=PS.y[i];P[i*3+2]=PS.z[i];C[i*3]=PS.cr[i];C[i*3+1]=PS.cg[i];C[i*3+2]=PS.cb[i];
   A[i]=PS.life[i]>0?PS.a0[i]*Math.min(1,u*10)*Math.pow(1-u,1.3):0;S[i]=PS.life[i]>0?PS.s0[i]+(PS.s1[i]-PS.s0[i])*u:0}
  PS.live=n;g.attributes.position.needsUpdate=g.attributes.pcol.needsUpdate=g.attributes.palpha.needsUpdate=g.attributes.psize.needsUpdate=true;
  const h=view.renderer.domElement.height||600;p.material.uniforms.sc.value=h/(2*Math.tan(view.camera.fov*Math.PI/360))}

/* ================= звук: хват, отпускание, свист воздуха, приземление, батут, серии ================= */
const SND={wind:null,wg:null,wf:null};
const PENTA=[0,2,4,7,9,12,14,16,19,21,24,26];
function sfxInit(){
  if(typeof SFX==="undefined"||SFX.grab)return;
  Object.assign(SFX,{
   whoosh(dur,f0,f1,vol,dl){if(!this.ok())return;const c=this.ctx,t=c.currentTime+.004+(dl||0),s=c.createBufferSource();s.buffer=this.nb;const f=c.createBiquadFilter();f.type="bandpass";f.Q.value=1.1;
    f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);s.connect(f);const g=c.createGain();g.gain.setValueAtTime(1e-4,t);g.gain.exponentialRampToValueAtTime(vol,t+dur*.35);g.gain.exponentialRampToValueAtTime(1e-4,t+dur);
    f.connect(g);g.connect(this.out);s.start(t,Math.random()*.4,dur+.05)},
   grab(v){if(!this.ok())return;const t=this.ctx.currentTime+.003,k=cl(.35+v/9,.35,1),p=.96+Math.random()*.08;
    this.noise(t,.05,"bandpass",2400,1.3,.2*k,.045);                                   /* шлепок ладоней по перекладине */
    this.ping(t,520*p,.07*k,.22,"triangle");this.ping(t,1388*p,.03*k,.16);this.ping(t,2690*p,.014*k,.1);   /* звон металла */
    const o=this.ctx.createOscillator();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(70,t+.13);this.env(o,t,.003,.2*k,.14);o.start(t);o.stop(t+.22)},
   release(v){this.whoosh(.28,700,1500+v*80,.09+Math.min(.12,v*.012))},
   flipS(n){this.whoosh(.22,500+n*90,1700+n*160,.08)},
   twistS(){this.whoosh(.16,1800,3600,.05)},
   land(v){if(!this.ok())return;const t=this.ctx.currentTime+.003,k=cl(v/9,.18,1);this.noise(t,.3,"lowpass",380,.8,.55*k,.2);
    const o=this.ctx.createOscillator();o.frequency.setValueAtTime(95,t);o.frequency.exponentialRampToValueAtTime(42,t+.18);this.env(o,t,.003,.5*k,.2);o.start(t);o.stop(t+.3)},
   boing(v){if(!this.ok())return;const c=this.ctx,t=c.currentTime+.003,o=c.createOscillator(),k=cl(.4+v/16,.4,1);o.type="sine";
    o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(380+v*12,t+.09);o.frequency.exponentialRampToValueAtTime(240,t+.32);
    const l=c.createOscillator(),lg=c.createGain();l.frequency.value=22;lg.gain.value=18;l.connect(lg);lg.connect(o.frequency);l.start(t);l.stop(t+.4);
    this.env(o,t,.004,.2*k,.32);o.start(t);o.stop(t+.4)},
   splash(v){if(!this.ok())return;const c=this.ctx,t=c.currentTime+.003,k=cl(v/10,.3,1),s=c.createBufferSource();s.buffer=this.nb;const f=c.createBiquadFilter();f.type="lowpass";
    f.frequency.setValueAtTime(3200,t);f.frequency.exponentialRampToValueAtTime(380,t+.55);s.connect(f);this.env(f,t,.01,.5*k,.55);s.start(t,Math.random()*.3,.7);
    for(let i=0;i<9;i++)this.ping(t+.05+Math.random()*.4,500+Math.random()*900,.03*k,.06+Math.random()*.06)},
   note(i,vol){if(!this.ok())return;const t=this.ctx.currentTime+.003,f=587.33*Math.pow(2,PENTA[Math.min(PENTA.length-1,i)]/12);this.ping(t,f,vol||.07,.28,"triangle");this.ping(t,f*2,(vol||.07)*.35,.18)},
   bankS(n){if(!this.ok())return;const t=this.ctx.currentTime+.003,b=Math.min(7,2+(n>>1));for(let i=0;i<4;i++){const f=523.25*Math.pow(2,PENTA[b+i]/12);this.ping(t+i*.075,f,.075,.34,"triangle");this.ping(t+i*.075,f*2,.03,.22)}
    for(let i=0;i<10;i++)this.ping(t+.25+Math.random()*.35,3000+Math.random()*4000,.012,.08)},
   cheer(k){if(!this.ok())return;const t=this.ctx.currentTime+.05;for(let i=0;i<Math.round(26*k+10);i++){this.noise(t+Math.pow(Math.random(),1.6)*1.4,.04,"bandpass",1100+Math.random()*1900,1.6,.05+.06*k*Math.random(),.03)}},
   failS(){if(!this.ok())return;const c=this.ctx,t=c.currentTime+.003,o=c.createOscillator(),f=c.createBiquadFilter();o.type="triangle";o.frequency.setValueAtTime(330,t);o.frequency.exponentialRampToValueAtTime(92,t+.42);
    f.type="lowpass";f.frequency.value=1200;o.connect(f);this.env(f,t,.01,.22,.42);o.start(t);o.stop(t+.5)}})}
/* свист воздуха: непрерывный шум, громкость и тон — от скорости */
/* свист воздуха выключен: пользователь назвал шипение на фоне лишним */
function windStep(on,sp,air){if(SND.wg){try{SND.wg.gain.value=0;SND.wind.stop()}catch(e){}SND.wind=SND.wg=null}return;
  if(typeof SFX==="undefined"||!SFX.ctx){if(on&&sp>3&&typeof SFX!=="undefined")SFX.ok();return}
  const c=SFX.ctx;
  if(!SND.wind){try{const s=c.createBufferSource();s.buffer=SFX.nb;s.loop=true;const f=c.createBiquadFilter();f.type="bandpass";f.Q.value=.7;f.frequency.value=500;const g=c.createGain();g.gain.value=0;s.connect(f);f.connect(g);g.connect(SFX.out);s.start();SND.wind=s;SND.wf=f;SND.wg=g}catch(e){return}}
  const tg=on&&SAVE.set.snd!==false&&!document.hidden?(air?cl((sp-2.6)/10,0,1)*.15:cl((sp-4.2)/8,0,1)*.07):0,now=c.currentTime;
  SND.wg.gain.setTargetAtTime(tg,now,tg>SND.wg.gain.value?.06:.15);SND.wf.frequency.setTargetAtTime(320+cl(sp,0,18)*95,now,.08)}

/* ================= трюки и серии ================= */
const CB={on:false,pts:0,mult:0,list:[],last:0,air:null,gBar:null,gN:0,landT:0};
const cbKey=()=>{const M=W&&W.M;return M?(M.custom?"c:"+(M.id||M.name):M.name):""};
const cbOk=()=>SAVE.set.tricks!==false&&W&&W.M&&!W.M.chal&&lesson<0;
const flipName=(n,back)=>n===1?T(back?"f.flipB":"f.flipF"):n===2?T(back?"f.flip2B":"f.flip2F"):n===3?T(back?"f.flip3B":"f.flip3F"):T(back?"f.flipNB":"f.flipNF",n);
const twName=n=>n<=4?T("f.tw"+n):T("f.twN",(n/2).toLocaleString(LANG));
/* HUD */
const hud=document.createElement("div");hud.id="cbBox";hud.innerHTML='<div class="p"><span id="cbP">0</span><b id="cbM">×1</b></div><div class="l" id="cbL"></div>';
const pops=document.createElement("div");pops.id="cbPops";
{const g=document.getElementById("game");if(g){g.appendChild(hud);g.appendChild(pops)}
 const st=document.createElement("style");st.textContent=
 "#cbBox{position:absolute;left:50%;top:calc(var(--cbt,10.5vmin));transform:translateX(-50%) scale(.9);z-index:4;display:flex;flex-direction:column;align-items:center;gap:.3vmin;pointer-events:none;opacity:0;transition:opacity .2s,transform .2s;padding:.6vmin 2.6vmin .9vmin;border-radius:2.2vmin;background:linear-gradient(180deg,#0b0b10b8,#0b0b1080);border:1px solid #ffffff26}"+
 "#cbBox.on{opacity:1;transform:translateX(-50%) scale(1)}#cbBox.bump{animation:cbB .22s ease-out}@keyframes cbB{0%{transform:translateX(-50%) scale(1.12)}100%{transform:translateX(-50%) scale(1)}}"+
 "#cbBox .p{display:flex;align-items:baseline;gap:1.2vmin;font-weight:900;font-size:max(12px,2.9vmin);color:#fff;letter-spacing:.03em;font-variant-numeric:tabular-nums;line-height:1.05}"+
 "#cbBox .p b{color:#ffd24a;font-size:.8em}#cbBox .l{max-width:50vw;font-size:max(9px,1.6vmin);font-weight:700;color:#d8d8e2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"+
 "#cbPops{position:absolute;left:0;right:0;top:calc(var(--cbt,10.5vmin) + max(40px,9vmin));height:0;z-index:4;pointer-events:none}"+
 ".cbPop{position:absolute;left:50%;top:0;transform:translate(-50%,0);white-space:nowrap;font-weight:800;font-size:max(12px,2.7vmin);color:#fff;text-shadow:0 .2vmin 0 #000,0 0 1vmin #000c;letter-spacing:.02em;animation:cbP .95s cubic-bezier(.2,.9,.3,1) forwards}"+
 ".cbPop i{font-style:normal;color:#7dffb2;margin-left:.5em}@keyframes cbP{0%{opacity:0;transform:translate(-50%,1vmin) scale(.85)}12%{opacity:1;transform:translate(-50%,0) scale(1.04)}22%{transform:translate(-50%,0) scale(1)}70%{opacity:1}100%{opacity:0;transform:translate(-50%,-2.4vmin)}}"+
 ".cbPop.big{font-size:max(18px,4.6vmin);color:#ffd24a;animation-duration:1.5s}.cbPop.big small{display:block;text-align:center;font-size:.42em;color:#fff;letter-spacing:.08em;text-transform:uppercase}"+
 ".cbPop.rec small{color:#7dffb2}.cbPop.bad{color:#ff8a7a;font-size:max(13px,3vmin)}.cbPop.bad s{color:#ffffffa0;margin-left:.5em;font-size:.8em}"+
 "#evt{top:calc(var(--cbt,10.5vmin) + max(92px,22vmin))!important}"+
 "@media(orientation:portrait){#game{--cbt:24vw}#cbBox{padding:1vw 3.6vw 1.4vw;border-radius:3.4vw}#cbBox .p{font-size:4.2vw}#cbBox .l{font-size:2.4vw;max-width:70vw}.cbPop{font-size:3.9vw}.cbPop.big{font-size:6.4vw}.cbPop.bad{font-size:4.2vw}#cbPops{top:calc(var(--cbt) + 12vw)}}"+
 "body.ncp #cbBox,body.ncp #cbPops,#game.rp #cbBox{display:none!important}";
 document.head.appendChild(st)}
function pop(html,cls,ms){
  if(seeking())return null;
  while(pops.children.length>1)pops.firstChild.remove();
  const d=document.createElement("div");d.className="cbPop"+(cls?" "+cls:"");d.innerHTML=html;
  const kids=[...pops.children];kids.forEach((k,j)=>{k.style.marginTop=(-(kids.length-j)*5.4)+"vmin"});
  pops.appendChild(d);setTimeout(()=>d.remove(),ms||1050);return d}
let hudT=0;
function hudShow(bump){
  if(!CB.on){hud.classList.remove("on");return}
  document.getElementById("cbP").textContent=fmtN(CB.pts);document.getElementById("cbM").textContent="×"+Math.max(1,CB.mult);
  document.getElementById("cbL").textContent=CB.list.join(" · ");hud.classList.add("on");
  if(bump){hud.classList.remove("bump");void hud.offsetWidth;hud.classList.add("bump")}}
const esc2=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
/* трюк идёт только в плашку серии (очки и список) — без отдельных надписей посреди экрана.
   quiet: частые действия (солнышко, перехват, перелёт, стекло) — без «подпрыгивания» плашки */
function trick(name,pts,link,merge,quiet){
  if(!cbOk())return;
  if(!CB.on){CB.on=true;CB.pts=0;CB.mult=0;CB.list=[]}
  CB.pts+=pts;if(link)CB.mult=Math.min(12,CB.mult+1);CB.last=W.time;CB.landT=0;
  if(merge&&merge.li!=null&&CB.list[merge.li]!=null&&merge.li===CB.list.length-1)CB.list[merge.li]=name;else{CB.list.push(name);if(CB.list.length>4)CB.list.shift();if(merge)merge.li=CB.list.length-1}
  hudShow(!quiet);
  if(!seeking())SFX.note(CB.mult+(merge&&merge.k?merge.k:0))}
function bank(kind,bonusName,bonus){
  if(!CB.on)return;
  if(bonusName){CB.pts+=bonus;CB.mult=Math.min(12,CB.mult+1);CB.list.push(bonusName);if(CB.list.length>4)CB.list.shift()}
  const m=Math.max(1,CB.mult),tot=Math.round(CB.pts*m*(kind==="sloppy"?.5:1));CB.on=false;CB.landT=0;hudShow();
  if(tot<=0||seeking())return;
  const key=cbKey();SAVE.cbest=SAVE.cbest||{};const rec=(typeof RP==="undefined"||!RP)&&tot>(SAVE.cbest[key]|0);
  if(rec){SAVE.cbest[key]=tot;persist()}
  if(m<2&&!rec)pop("+"+fmtN(tot),"",900);
  else pop("+"+fmtN(tot)+"<small>"+esc2(rec?T("f.rec"):T("f.combo")+" ×"+m+(kind==="sloppy"?" · "+T("f.half"):""))+"</small>","big"+(rec?" rec":""),1600);
  SFX.bankS(m);if(kind==="stick"||rec)SFX.cheer(Math.min(1,.35+m/8));buzz(rec?[14,50,14,50,24]:[12,40,18]);
  try{const c=W.com();FXP.gold(c.x,c.y+.3,Math.min(1,m/6))}catch(e){}}
function lose(){
  if(!CB.on)return;const was=Math.round(CB.pts*Math.max(1,CB.mult));CB.on=false;CB.landT=0;hudShow();
  if(seeking()||was<=0)return;pop(esc2(T("f.lost"))+"<s>"+fmtN(was)+"</s>","bad",1500);SFX.failS();buzz([30,40,30])}
/* разбор событий физики (они приходят во время шага; эффекты — сразу, это быстро) */
function onEv(s,d){
  const st=W.st;if(!st)return;
  if(seeking()){CB.on=false;CB.air=null;return}
  switch(s){
   case"spawn":CAMX.snap=true;if(CB.on)lose();CB.on=false;CB.air=null;CB.gBar=null;CB.gN=0;hudShow();break;
   case"release":{const c=W.com(),v=Math.hypot(c.vx,c.vy);CB.air={flips:0,tw:0,fm:{k:0},tm:{k:2},x:c.x,bar:st.relBar};SFX.release(v);break}
   case"unstick":if(d&&d.jump){CB.air={flips:0,tw:0,fm:{k:0},tm:{k:2},x:W.com().x,bar:null};SFX.release(5)}break;
   case"flip":{const a=CB.air||(CB.air={flips:0,tw:0,fm:{k:0},tm:{k:2}});a.flips=d.n;const n=d.n,p=n===1?150:n===2?250:n===3?400:600;
    trick(flipName(n,!!d.back),p,n===1,a.fm);SFX.flipS(n);break}
   case"halftwist":{const a=CB.air||(CB.air={flips:0,tw:0,fm:{k:0},tm:{k:2}});a.tw=d.n;trick(twName(d.n),70,d.n===1,a.tm);SFX.twistS();break}
   case"giant":{const b=st.bar;if(b!==CB.gBar){CB.gBar=b;CB.gN=0}CB.gN++;const p=Math.max(20,Math.round(110/Math.pow(1.45,CB.gN-1)));trick(T("f.giant")+(CB.gN>1?" ×"+CB.gN:""),p,CB.gN===1,CB.gN>1?CB.gm:(CB.gm={k:1}),true);break}
   case"regrab":{CB.landT=0;const c=W.com(),v=Math.hypot(c.vx,c.vy);SFX.grab(v);buzz(v>5?16:10);
    /* перекладина ещё не записана в st.bar — берём ближайшую к ладоням */
    let bp=null,bd=9;for(const b of W.bars){const q=W.barPos(b),h=W.handPoint("armL"),dd=Math.hypot(q.x-h.x,q.y-h.y);if(dd<bd){bd=dd;bp=q}}
    if(bp)FXP.chalk(bp.x,bp.y,cl(v/9,0,1));
    const a=CB.air;CB.air=null;CB.gBar=null;CB.gN=0;
    if(d.same)trick(T("f.regrab"),a&&(a.flips||a.tw)?140:80,true,null,true);
    else{const dist=a&&bp?Math.abs(bp.x-a.x):3;trick(T("f.gap"),Math.round(200+55*Math.min(12,dist)),true,null,true)}
    break}
   case"footgrab":trick(T("f.foot"),120,true);SFX.grab(3);buzz(10);break;
   case"stuck":{const a=CB.air;CB.air=null;const v=Math.max(st.fallV||0,3);SFX.land(v);buzz(Math.round(10+Math.min(30,v*3)));
    try{const B=W.B,fx=(B.footL.getPosition().x+B.footR.getPosition().x)/2,fy=Math.min(B.footL.getPosition().y,B.footR.getPosition().y)-.04;FXP.dust(fx,fy,cl(v/10,.1,1))}catch(e){}
    if(d.flips>0||d.tw>0){if(!CB.on&&cbOk()){CB.on=true;CB.pts=0;CB.mult=0;CB.list=[]}bank("stick",T(d.fromBar?"f.dismount":"f.land"),250+120*d.flips+50*d.tw)}
    else if(CB.on)bank("stick",T("f.land"),150);break}
   case"land":if(CB.on&&!CB.landT)CB.landT=W.time;{const v=st.fallV||0;if(v>4){SFX.land(v*.7);try{const c=W.com();FXP.dust(c.x,c.y-1.1,cl(v/14,.1,.6))}catch(e){}}}break;
   case"bounce":{const c=W.com();SFX.boing(Math.abs(c.vy));buzz(8);break}
   case"glass":trick(T("f.glass"),50,false,null,true);break;
   case"hit":case"fell":case"reset":lose();try{const c=W.com();if(s==="hit")FXP.red(c.x,c.y)}catch(e){}buzz([30,40,30]);break}}
{const _emF=GP.emit;GP.emit=function(s,d){const r=_emF.call(this,s,d);if(typeof W!=="undefined"&&this===W){try{onEv(s,d||{})}catch(e){if(window.__errs)window.__errs.push("feel:"+e.message)}}return r}}
/* бассейн: всплеск слышно */
{const _ps=GP.propStep;if(_ps)GP.propStep=function(dt){const n=this.splashes?this.splashes.length:0;const r=_ps.call(this,dt);try{if(this===W&&this.splashes&&this.splashes.length>n&&!seeking())SFX.splash(this.splashes[this.splashes.length-1].v)}catch(e){}return r}}

/* ================= кадр: камера, частицы, свист, тайм-ауты серии ================= */
let lastF=performance.now();
const _rdF=View3D.prototype.render;
View3D.prototype.render=function(t,i){
  if(typeof VIEW!=="undefined"&&this===VIEW&&i&&!i.noMap){
   try{
    const now=performance.now(),dt=Math.min(.05,Math.max(0,(now-lastF)/1000));lastF=now;
    const game=typeof W!=="undefined"&&t===W&&alive();
    if(game&&SAVE.set.cam!==false)i=camAdjust(this,t,i);
    const paused=typeof screen!=="undefined"&&screen==="pause"&&!(typeof NET!=="undefined"&&NET.live);
    psStep(this,paused?0:dt);
    if(game){
     const st=t.st,c=t.com(),sp=Math.hypot(c.vx,c.vy),playing=screen==="game"&&!(RP&&(RP.paused||RP.done));
     windStep(playing,sp,st.mode==="air");
     if(CB.on&&!seeking()){
      if(st.mode==="bar"&&t.time-CB.last>2.6)bank("bar");
      else if(CB.landT&&t.time-CB.landT>.7&&st.mode!=="stuck"&&st.mode!=="bar")bank("sloppy");
      else if(!cbOk()){CB.on=false;hudShow()}}
    }else windStep(false,0,false);
   }catch(e){if(window.__errs)window.__errs.push("feelR:"+e.message)}
  }
  return _rdF.call(this,t,i)};

/* ================= настройки: умная камера, вибрация, очки за трюки ================= */
{const _rs=renderSettings;renderSettings=function(){_rs();const b=document.getElementById("stBody");if(!b)return;
  mkCtl(b,T("f.cam"),()=>SAVE.set.cam!==false?1:0,s=>{SAVE.set.cam=!!s},2,onoff);
  mkCtl(b,T("f.tricks"),()=>SAVE.set.tricks!==false?1:0,s=>{SAVE.set.tricks=!!s;if(!s){CB.on=false;hudShow()}},2,onoff);
  if(canVib)mkCtl(b,T("f.vib"),()=>SAVE.set.vib!==false?1:0,s=>{SAVE.set.vib=!!s;if(s)buzz(20)},2,onoff);
  const card=b.querySelector(".card");if(card)b.appendChild(card)}}

/* ================= рекорд серии в списке карт ================= */
{const _rm=renderMaps;renderMaps=function(){_rm.apply(this,arguments);try{
  const items=[...document.querySelectorAll("#mList .it")],list=mapList();
  items.forEach((el,k)=>{const it=list[k];if(!it)return;const m=it.m,key=m.custom?"c:"+(m.id||m.name):m.name,b=(SAVE.cbest||{})[key];
   if(b&&!m.chal&&!el.querySelector(".cbRec")){const s=document.createElement("span");s.className="cbRec";s.textContent=fmtN(b);el.insertBefore(s,el.querySelector(".dots"))}})}catch(e){}}
 const st=document.createElement("style");st.textContent="#mList .it .cbRec{margin-left:auto;margin-right:1.4vmin;font-size:.78em;font-weight:800;color:#ffd24a;font-variant-numeric:tabular-nums}#mList .it.on .cbRec{color:#a06a00}";document.head.appendChild(st)}

/* ================= звук и вибрация по нажатию кнопок управления ================= */
addEventListener("DOMContentLoaded",()=>{
  sfxInit();
  document.querySelectorAll(".zone").forEach(z=>z.addEventListener("pointerdown",()=>buzz(6),{passive:true}));
});
window.__ncFeel={CB,CAMX,PS,burst:FXP};
}
