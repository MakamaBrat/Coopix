
;
const M=(t,e)=>Math.floor(t*e/65536)|0,
DV=(t,e)=>Math.floor(Math.trunc(t*4294967296/e)/65536)|0,
ABS=t=>t<0?-t:t,
LEN=(t,e)=>{
  t=ABS(t),
  e=ABS(e);
  const n=e>=t?e:t,
  A=e>=t?t:e;
  return M(64448,n)+M(28224,A)
},
PI2H=102944,
TWO_PI=411775,
PI=205887,
SIN_T=[0,1608,3215,4821,6423,8022,9616,11204,12785,14359,15923,17479,19024,20557,22078,23586,25079,26557,28020,29465,30893,32302,33692,35061,36409,37736,39039,40319,41575,42806,44011,45189,46340,47464,48558,49624,50660,51665,52639,53581,54491,55368,56212,57022,57797,58538,59243,59913,60547,61144,61705,62228,62714,63162,63571,63943,64276,64571,64826,65043,65220,65358,65457,65516],
ATAN_T=[0,1023,2047,3069,4090,5109,6126,7139,8149,9155,10157,11155,12146,13133,14113,15087,16054,17015,17967,18912,19849,20778,21698,22610,23512,24405,25289,26163,27027,27882,28726,29561,30385,31199,32003,32796,33579,34352,35114,35866,36608,37339,38060,38771,39471,40161,40841,41512,42172,42822,43463,44094,44716,45328,45931,46524,47109,47684,48251,48809,49358,49899,50431,50955],
TK=64<<16;
function fsin(t){
  for(;t>=PI;)t-=TWO_PI;
  for(;t<=-PI;)t+=TWO_PI;
  return t>=PI2H&&(t=PI-t),
  t<=-PI2H&&(t=-PI-t),
  t<0?-SIN_T[DV(M(-t,TK),PI2H)>>16]:SIN_T[DV(M(t,TK),PI2H)>>16]
}
const fcos=t=>fsin(PI2H-t);
function fatan(t){
  let e=0,
  n=!1;
  if(t<0&&(n=!0,t=-t),t<=65536){
    const A=M(t,TK);
    e=A>>16===64?PI2H:ATAN_T[A>>16]|0
  }else{
    const A=M(DV(65536,t),TK);
    e=PI2H-(ATAN_T[A>>16]|0)
  }
  return n?-e:e
}
function fatan2(t,e){
  if(ABS(e)<3)return(t>0?1:-1)*PI2H;
  const n=fatan(DV(t,e));
  return t>0?e>0?n:PI+n:e>0?n:n-PI
}
function prepTrack(t){
  {
    const A=t.pts[t.pts.length-1];
    t.tail||(t.pts.push([A[0]+300*8192,A[1]],[A[0]+1500*8192,A[1]]),t.tail=1)
  }
  const e=t.pts,
  n=e.length;
  t.norm=[],
  t.startI=0,
  t.finI=0;
  for(let A=0;A<n;A++){
    const s=e[(A+1)%n][0]-e[A][0],
    a=-(e[(A+1)%n][1]-e[A][1]),
    i=s,
    r=LEN(a,i);
    t.norm.push([DV(a,r),DV(i,r)]),
    t.startI===0&&e[A][0]>t.startX&&(t.startI=A+1),
    t.finI===0&&e[A][0]>t.finX&&(t.finI=A)
  }
  return t
}
function trackY(t,e){
  const n=t.pts;
  let A=0,
  s=n.length-1;
  if(e<=n[0][0])return n[0][1];
  if(e>=n[s][0])return n[s][1];
  for(;s-A>1;){
    const a=A+s>>1;
    n[a][0]<=e?A=a:s=a
  }
  const o=(e-n[A][0])/(n[s][0]-n[A][0]);
  return n[A][1]+(n[s][1]-n[A][1])*o
}
const RAD=[114688,65536,32768];
function bikeParams(t){
  const e=typeof t=="object"&&t?t:{h:t|0},
  n=Math.max(0,Math.min(3,e.h|0)),
  A=bikeBase(n);
  return A.acc=Math.round(A.acc*(e.acc||1)),
  A.Q=Math.round(A.Q*(e.top||1)),
  A.P=Math.round(A.P*(e.top||1)),
  A.A=Math.round(A.A*(e.lean||1)),
  A.stab=e.stab||0,
  A.lean=e.lean||1,
  A
}
function bikeBase(t){
  const e={
    h:t,
    g:45875,
    f:13107,
    e:39321,
    y:1310720,
    x:262144,
    j:6553,
    Y:1310,
    grav:1638400
  };
  return t===3?Object.assign(e,{
    ae:32768,
    ad:32768,
    P:1441792,
    Q:78643200,
    acc:3538944,
    ab:6553,
    W:26214,
    A:65536,
    lim:1310720,
    q:21626880
  }):t===2?Object.assign(e,{
    ae:32768,
    ad:32768,
    P:1310720,
    Q:75366400,
    acc:3473408,
    ab:6553,
    W:26214,
    A:39321,
    lim:327680,
    q:21626880
  }):t===1?Object.assign(e,{
    ae:32768,
    ad:32768,
    P:1114112,
    Q:65536e3,
    acc:3276800,
    ab:6553,
    W:26214,
    A:26214,
    lim:327680,
    q:19660800
  }):Object.assign(e,{
    ae:19660,
    ad:19660,
    P:1114112,
    Q:52428800,
    acc:3276800,
    ab:327,
    W:0,
    A:32768,
    lim:327680,
    q:19660800
  }),
  e
}
const st=()=>({x:0,y:0,a:0,vx:0,vy:0,w:0,fx:0,fy:0,t:0});
class Bike{
  constructor(e,n,A){
    this.T=e,
    this.soft=!!A,
    this.B=bikeParams(n||0),
    this.ea=0,
    this.fa=0,
    this.ka=0,
    this.kk=0,
    this.cn=[0,0],
    this.va=0,
    this.wa=1,
    this.xa=-1,
    this.lean=32768,
    this.reset()
  }
  startX(){return this.T.startX<<1}startY(){return this.T.startY<<1}startLine(){return this.T.pts[this.T.startI][0]<<1}finishLine(){return this.T.pts[this.T.finI][0]<<1}win(e,n){
    const A=this.T,
    s=A.pts,
    o=s.length;
    e>>=1;
    let a=n>>1;
    if(this.fa=this.fa<o-1?this.fa:o-1,this.ea=this.ea<0?0:this.ea,a>this.kk)for(;this.fa<o-1&&a>s[++this.fa][0];);
    else if(e<this.ka)for(;this.ea>0&&e<s[--this.ea][0];);
    else{
      for(;this.ea<o-1&&e>s[++this.ea][0];);
      for(this.ea>0&&--this.ea;this.fa>0&&a<s[--this.fa][0];);
      this.fa=this.fa+1<o-1?this.fa+1:o-1
    }
    this.ka=s[this.ea][0],
    this.kk=s[this.fa][0]
  }
  touch(e,n){
    const A=this.T,
    s=A.pts,
    o=A.norm,
    a=this.R1[n],
    i=this.R2[n];
    let r=0,
    u=2;
    const f=e.x>>1,
    l=(e.y>>1)-65536;
    let c=0,
    d=0;
    for(let p=this.ea;p<this.fa;p++){
      const h=s[p][0],
      g=s[p][1],
      y=s[p+1][0],
      w=s[p+1][1];
      if(f-a>y||f+a<h)continue;
      let m=h-y,
      b=g-w;
      const B=M(m,m)+M(b,b),
      C=M(f-h,-m)+M(l-g,-b);
      let x=ABS(B)>=3?DV(C,B):(C>0?1:-1)*(B>0?1:-1)*2147483647;
      x<0&&(x=0),
      x>65536&&(x=65536);
      const k=h+M(x,-m),
      P=g+M(x,-b);
      m=f-k,
      b=l-P;
      const Q=M(m,m)+M(b,b),
      v=Q<a?Q>=i?1:0:2,
      D=M(o[p][0],e.vx)+M(o[p][1],e.vy)<0;
      if(v===0&&D)return this.cn[0]=o[p][0],
      this.cn[1]=o[p][1],
      0;
      v!==1||!D||(u=1,++r===1?(c=o[p][0],d=o[p][1]):(c+=o[p][0],d+=o[p][1]))
    }
    if(u===1){
      if(M(c,e.vx)+M(d,e.vy)>=0)return 2;
      this.cn[0]=c,
      this.cn[1]=d
    }
    return u
  }
  reset(e){
    const n=this.B;
    if(!this.R1){
      this.R1=[],
      this.R2=[];
      for(let s=0;s<3;s++)this.R1[s]=M(RAD[s]+19660>>1,RAD[s]+19660>>1),
      this.R2[s]=M(RAD[s]-19660>>1,RAD[s]-19660>>1)
    }
    this.mot=0,
    this.k=0,
    this.crashed=!1,
    this.dead=!1,
    this.fin=!1,
    this.frontTouch=!1,
    this.lean=32768,
    this.inGas=this.inBrake=this.inBack=this.inFwd=!1,
    this.ea=0,
    this.fa=0,
    this.ka=0,
    this.kk=0,
    this.va=0,
    this.wa=1,
    /* как у нового мотоцикла: иначе первый тик после рестарта зависит от прошлой попытки и призрак расходится */
    this.grounded=!1;
    let A=this.startY();
    if(e!=null){
      let s=-1e12;
      for(let o=-24;o<=24;o+=3)s=Math.max(s,trackY(this.T,e+o*8192));
      this.air=0,
      this.cpT=40,
      this.init(e<<1,Math.round(s+18*8192)<<1),
      this.snap();
      return
    }
    if(this.soft){
      const s=this.T.startX;
      let o=-1e12;
      for(let a=-24;a<=24;a+=3)o=Math.max(o,trackY(this.T,s+a*8192));
      o+=18*8192,
      this.T.startY>o&&(A=Math.round(o)<<1)
    }
    this.air=0,
    this.init(this.startX(),A),
    this.snap()
  }
  init(e,n){
    const A=this.B;
    this.H=[];
    for(let a=0;a<6;a++){
      let i=0,
      r=0,
      u=0,
      f=0,
      l=0;
      a===0?(i=1,r=360448):a===4?(i=1,r=229376,u=-131072,f=196608):a===3?(i=1,r=229376,u=131072,f=196608):a===1?(i=0,r=98304,u=229376):a===2?(i=0,r=360448,u=-229376,l=21626):a===5&&(i=2,r=294912,f=327680);
      const c={
        r:RAD[i],
        type:i,
        im:M(Math.trunc(281474976710656/r/65536)|0,A.y),
        iw:l,
        s:[st(),st(),st(),st(),st(),st()]
      };
      c.s[0].x=c.s[5].x=e+u,
      c.s[0].y=c.s[5].y=n+f,
      this.H.push(c)
    }
    const s=[];
    for(let a=0;a<10;a++)s.push({k:A.q,len:0,d:A.x});
    [229376,229376,236293,236293,262144,219814,219814,185363,185363,327680].forEach((a,i)=>s[i].len=a),
    s[5].d=M(A.x,45875),
    s[6].k=s[5].k=M(6553,A.q),
    s[9].k=s[8].k=s[7].k=M(72089,A.q),
    this.S=s
  }
  input(e,n,A,s){this.inGas=e,this.inBrake=n,this.inBack=A,this.inFwd=s}control(){
    const e=this.B,
    n=this.H,
    A=this.va;
    if(this.crashed)return;
    const s=this.inBack,
    o=this.inFwd;
    this.controlInner(0),
    this.soft&&this.stabilize(s,o)
  }
  stabilize(e,n){
    const A=this.H,
    s=this.va,
    o=this.B.stab||0;
    if(this.air<=3&&o<=0)return;
    let a=0,
    i=0;
    for(const h of A)a+=h.s[s].x,
    i+=h.s[s].y;
    a/=6,
    i/=6;
    let r=0,
    u=0;
    for(const h of A){
      const g=h.s[s],
      y=g.x-a,
      w=g.y-i;
      r+=y*g.vy-w*g.vx,
      u+=y*y+w*w
    }
    if(u<=0)return;
    const f=r/u,
    l=Math.atan2(A[1].s[s].y-A[2].s[s].y,A[1].s[s].x-A[2].s[s].x);
    let c=f,
    d=0;
    if(this.air>3){
      if(e||n)Math.abs(f)>4.2&&(c=Math.sign(f)*4.2,d=.25);
      else if(d=.045,c=0,o>0){
        const h=(A[1].s[s].x+A[2].s[s].x)/4,
        g=Math.atan2(trackY(this.T,h+6*8192)-trackY(this.T,h-6*8192),12*8192);
        c=Math.max(-2,Math.min(2,-(l-Math.max(-.4,Math.min(.4,g)))*3*o)),
        d=.04+.05*o
      }
    }else{
      const h=(A[1].s[s].x+A[2].s[s].x)/4,
      g=Math.atan2(trackY(this.T,h+6*8192)-trackY(this.T,h-6*8192),12*8192),
      y=l-g;
      y>.6&&f>0&&!e?(c=0,d=Math.min(.6,(y-.5)*1.5)*o):y<-.8&&f<0&&!n&&(c=0,d=.15*o)
    }
    if(!d)return;
    const p=(c-f)*d;
    for(const h of A){
      const g=h.s[s],
      y=g.x-a,
      w=g.y-i;
      g.vx=Math.round(g.vx-p*w),
      g.vy=Math.round(g.vy+p*y)
    }
  }
  controlInner(e){
    const n=this.B,
    A=this.H,
    s=this.va;
    let o=A[1].s[s].x-A[2].s[s].x,
    a=A[1].s[s].y-A[2].s[s].y;
    const i=LEN(o,a);
    if(o=DV(o,i),a=DV(a,i),this.inGas&&this.mot>=-n.Q&&(this.mot-=n.acc),this.inBrake&&(this.mot=0,A[1].s[s].w=M(A[1].s[s].w,65536-n.ab),A[2].s[s].w=M(A[2].s[s].w,65536-n.ab),A[1].s[s].w<6553&&(A[1].s[s].w=0),A[2].s[s].w<6553&&(A[2].s[s].w=0)),A[0].im=M(11915,n.y),A[4].im=M(18724,n.y),A[3].im=M(18724,n.y),A[1].im=M(43690,n.y),A[2].im=M(11915,n.y),A[5].im=M(14563,n.y),this.inBack?(A[0].im=M(18724,n.y),A[4].im=M(14563,n.y),A[3].im=M(18724,n.y),A[1].im=M(43690,n.y),A[2].im=M(10082,n.y)):this.inFwd&&(A[0].im=M(18724,n.y),A[4].im=M(18724,n.y),A[3].im=M(14563,n.y),A[1].im=M(26214,n.y),A[2].im=M(11915,n.y)),this.inBack||this.inFwd){
      const r=-a,
      u=o,
      f=this.soft?M(Math.max(n.A,36044)+(this.B.h|0)*3277,94372):n.A,
      l=this.soft?M(n.lim,85197):n.lim;
      if(this.inBack&&this.k>-l){
        let c=65536;
        this.k<0&&(c=DV(l-ABS(this.k),l));
        const d=M(f,c),
        p=M(r,d),
        h=M(u,d),
        g=M(o,d),
        y=M(a,d);
        this.lean=this.lean>32768?Math.max(0,this.lean-1638):Math.max(0,this.lean-3276),
        A[4].s[s].vx-=p,
        A[4].s[s].vy-=h,
        A[3].s[s].vx+=p,
        A[3].s[s].vy+=h,
        A[5].s[s].vx-=g,
        A[5].s[s].vy-=y
      }
      if(this.inFwd&&this.k<l){
        let c=65536;
        this.k>0&&(c=DV(l-this.k,l));
        const d=M(f,c),
        p=M(r,d),
        h=M(u,d),
        g=M(o,d),
        y=M(a,d);
        this.lean=this.lean>32768?Math.min(65536,this.lean+1638):Math.min(65536,this.lean+3276),
        A[4].s[s].vx+=p,
        A[4].s[s].vy+=h,
        A[3].s[s].vx-=p,
        A[3].s[s].vy-=h,
        A[5].s[s].vx+=g,
        A[5].s[s].vy+=y
      }
      return
    }
    this.lean<26214?this.lean+=3276:this.lean>39321?this.lean-=3276:this.lean=32768
  }
  step(){
    this.air=this.grounded?0:this.air+1,
    this.grounded=!1,
    this.control();
    const e=this.u(this.B.Y);
    return e===5||this.dead?(this.dead=!0,5):this.crashed?3:this.beforeStart()?(this.frontTouch=!1,4):e
  }
  beforeStart(){return this.H[1].s[this.va].x<this.startLine()}pastFinish(){
    return this.H[1].s[this.wa].x>this.finishLine()||this.H[2].s[this.wa].x>this.finishLine()
  }
  u(e){
    const n=this.fin;
    let A=0,
    s=e,
    o;
    for(;A<e;){
      if(this.integrate(s-A),!n&&this.pastFinish()?o=3:o=this.collide(this.wa),!n&&this.fin)return o!==3?2:1;
      if(o===0){
        if(s=A+s>>1,ABS(s-A)>=65)continue;
        return 5
      }
      if(o===3){
        this.fin=!0,
        s=A+s>>1;
        continue
      }
      if(o===1){
        let l;
        do if(this.bounce(this.wa),l=this.collide(this.wa),l===0)return 5;
        while(l!==2)
      }
      A=s,
      s=e,
      this.va=this.va===1?0:1,
      this.wa=this.wa===1?0:1
    }
    const a=this.H,
    i=this.va,
    r=a[1].s[i].x-a[2].s[i].x,
    u=a[1].s[i].y-a[2].s[i].y,
    f=M(r,r)+M(u,u);
    return(this.soft?f<42e4||f>8388608:f<983040||f>4587520)&&(this.crashed=!0),
    0
  }
  forces(e){
    const n=this.B,
    A=this.H,
    s=this.S;
    for(let l=0;l<6;l++){
      const c=A[l].s[e];
      c.fx=0,
      c.fy=0,
      c.t=0,
      c.fy-=DV(n.grav,A[l].im)
    }
    this.crashed||(this.spring(A[0],s[1],A[2],e,65536),this.spring(A[0],s[0],A[1],e,65536),this.spring(A[2],s[6],A[4],e,131072),this.spring(A[1],s[5],A[3],e,131072)),
    this.spring(A[0],s[2],A[3],e,65536),
    this.spring(A[0],s[3],A[4],e,65536),
    this.spring(A[3],s[4],A[4],e,65536),
    this.spring(A[5],s[8],A[3],e,65536),
    this.spring(A[5],s[7],A[4],e,65536),
    this.spring(A[5],s[9],A[0],e,65536);
    const o=A[2].s[e];
    o.t=this.mot=M(this.mot,65536-n.j),
    o.w>n.P&&(o.w=n.P),
    o.w<-n.P&&(o.w=-n.P);
    let a=0,
    i=0;
    for(let l=0;l<6;l++)a+=A[l].s[e].vx,
    i+=A[l].s[e].vy;
    a=DV(a,393216),
    i=DV(i,393216);
    let r=0;
    for(let l=0;l<6;l++){
      const c=A[l].s[e].vx-a,
      d=A[l].s[e].vy-i;
      r=LEN(c,d),
      !(r<=1966080)&&(A[l].s[e].vx-=DV(c,r),A[l].s[e].vy-=DV(d,r))
    }
    const u=A[2].s[e].y-A[0].s[e].y>=0?1:-1,
    f=A[2].s[e].vx-A[0].s[e].vx>=0?1:-1;
    this.k=u*f>0?r:-r
  }
  spring(e,n,A,s,o){
    const a=e.s[s],
    i=A.s[s];
    let r=a.x-i.x,
    u=a.y-i.y;
    const f=LEN(r,u);
    if(ABS(f)<3)return;
    r=DV(r,f),
    u=DV(u,f);
    const l=f-n.len;
    let c=M(r,M(l,n.k)),
    d=M(u,M(l,n.k));
    const p=M(M(r,a.vx-i.vx)+M(u,a.vy-i.vy),n.d);
    c+=M(r,p),
    d+=M(u,p),
    c=M(c,o),
    d=M(d,o),
    a.fx-=c,
    a.fy-=d,
    i.fx+=c,
    i.fy+=d
  }
  deriv(e,n,A){
    for(const s of this.H){
      const o=s.s[e],
      a=s.s[n];
      a.x=M(o.vx,A),
      a.y=M(o.vy,A);
      const i=M(A,s.im);
      a.vx=M(o.fx,i),
      a.vy=M(o.fy,i)
    }
  }
  mix(e,n,A){
    for(const s of this.H){
      const o=s.s[e],
      a=s.s[n],
      i=s.s[A];
      o.x=a.x+(i.x>>1),
      o.y=a.y+(i.y>>1),
      o.vx=a.vx+(i.vx>>1),
      o.vy=a.vy+(i.vy>>1)
    }
  }
  integrate(e){
    const n=this.va,
    A=this.wa;
    this.forces(n),
    this.deriv(n,2,e),
    this.mix(4,n,2),
    this.forces(4),
    this.deriv(4,3,e>>1),
    this.mix(4,n,3),
    this.mix(A,n,2),
    this.mix(A,A,3);
    for(let s=1;s<=2;s++){
      const o=this.H[s].s[n],
      a=this.H[s].s[A];
      a.a=o.a+M(e,o.w),
      a.w=o.w+M(e,M(this.H[s].iw,o.t))
    }
  }
  collide(e){
    const n=this.H;
    let A=2,
    s=n[1].s[e].x<n[2].s[e].x?n[2].s[e].x:n[1].s[e].x;
    s=s<n[5].s[e].x?n[5].s[e].x:s;
    let o=n[1].s[e].x<n[2].s[e].x?n[1].s[e].x:n[2].s[e].x;
    o=o<n[5].s[e].x?o:n[5].s[e].x,
    this.win(o-RAD[0],s+RAD[0]);
    let a=n[1].s[e].x-n[2].s[e].x,
    i=n[1].s[e].y-n[2].s[e].y;
    const r=LEN(a,i);
    a=DV(a,r);
    const u=-DV(i,r),
    f=a;
    for(let l=0;l<6;l++){
      if(l===4||l===3)continue;
      const c=n[l].s[e];
      l===0&&(c.x+=u,c.y+=f);
      const d=this.touch(c,n[l].type);
      if(l===0&&(c.x-=u,c.y-=f),this.E=this.cn[0],this.C=this.cn[1],l===5&&d!==2&&(!this.soft||f<-9e3)&&(this.dead=!0),l===1&&d!==2&&(this.frontTouch=!0),(l===1||l===2)&&d!==2&&(this.grounded=!0),d===1){
        this.xa=l,
        A=1;
        continue
      }
      if(d===0){
        this.xa=l,
        A=0;
        break
      }
    }
    return A
  }
  bounce(e){
    const n=this.B,
    A=this.H[this.xa],
    s=A.s[e];
    s.x+=M(this.E,3276),
    s.y+=M(this.C,3276);
    let o,
    a,
    i,
    r,
    u;
    this.inBrake&&(this.xa===2||this.xa===1)&&s.w<6553?(o=n.g-n.W,a=13107,i=39321,r=26214-n.W,u=26214-n.W):(o=n.g,a=n.f,i=n.e,r=n.ae,u=n.ad);
    const f=LEN(this.E,this.C);
    this.E=DV(this.E,f),
    this.C=DV(this.C,f);
    const l=s.vx,
    c=s.vy,
    d=-(M(l,this.E)+M(c,this.C)),
    p=-(M(l,-this.C)+M(c,this.E)),
    h=M(o,s.w)-M(a,DV(p,A.r)),
    g=M(r,p)-M(i,M(s.w,A.r)),
    y=-M(u,d);
    s.w=h,
    s.vx=M(-g,-this.C)+M(-y,this.E),
    s.vy=M(-g,this.E)+M(-y,this.C)
  }
  snap(){
    const e=this.H,
    n=this.va;
    this.view=e.map(A=>({x:A.s[n].x,y:A.s[n].y,a:A.s[n].a,vx:A.s[n].vx,vy:A.s[n].vy}))
  }
  progress(){
    const e=this.T,
    n=this.view,
    A=(this.crashed?n[0].x:Math.max(n[1].x,n[2].x))>>1,
    s=e.pts[e.startI][0],
    o=e.pts[e.finI][0];
    return ABS(o-s)<3||A-s>o-s?1:Math.max(0,(A-s)/(o-s))
  }
}
var b64u=t=>{
  let e="";
  for(const n of t)e+=String.fromCharCode(n);
  return btoa(e).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")
},
unb64u=t=>{
  for(t=t.replace(/-/g,"+").replace(/_/g,"/");t.length%4;)t+="=";
  const e=atob(t),
  n=new Uint8Array(e.length);
  for(let A=0;A<e.length;A++)n[A]=e.charCodeAt(A);
  return n
};
function ip6b(t){
  if(!/^[0-9a-fA-F:]+$/.test(t))return null;
  const e=t.split("::");
  if(e.length>2)return null;
  const n=r=>r?r.split(":"):[],
  A=n(e[0]),
  s=e.length==2?n(e[1]):[],
  o=8-A.length-s.length;
  if(e.length==1?A.length!=8:o<1)return null;
  const a=[...A,...Array(e.length==2?o:0).fill("0"),...s];
  if(a.length!=8)return null;
  const i=[];
  for(const r of a){
    if(!/^[0-9a-fA-F]{1,4}$/.test(r))return null;
    const u=parseInt(r,16);
    i.push(u>>8,u&255)
  }
  return i
}
function candPack(t){
  const e=/^a=candidate:\S+ 1 udp (\d+) (\S+) (\d+) typ host(?: .*)?$/i.exec(t);
  if(!e||/raddr|tcptype/i.test(t))return null;
  const n=+e[1],
  A=e[2],
  s=+e[3];
  if(!(n>=0&&n<=4294967295&&s>0&&s<65536))return null;
  let o,
  a;
  const i=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(A);
  if(i){
    if(a=i.slice(1).map(Number),a.some(r=>r>255))return null;
    o=0
  }else if(A.includes(":")){
    if(a=ip6b(A),!a)return null;
    o=1
  }else{
    const r=/^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i.exec(A);
    if(!r)return null;
    const u=r.slice(1).join("");
    a=[];
    for(let f=0;f<32;f+=2)a.push(parseInt(u.substr(f,2),16));
    o=2
  }
  return[o,...a,s>>8,s&255,n>>>24&255,n>>>16&255,n>>>8&255,n&255]
}
function sdpPack(t){
  const e=String(t).split(/\r?\n/).filter(Boolean);
  let n=null,
  A=null,
  s=null,
  o=-1,
  a=null,
  i=null,
  r=0;
  const u=[];
  for(const l of e)if(l.startsWith("m=")){
    if(r++,!/^m=application \d+ UDP\/DTLS\/SCTP webrtc-datachannel/.test(l))return null
  }else if(l.startsWith("a=ice-ufrag:"))n=l.slice(12);
  else if(l.startsWith("a=ice-pwd:"))A=l.slice(10);
  else if(l.startsWith("a=fingerprint:")){
    const c=/^a=fingerprint:sha-256 ((?:[0-9A-Fa-f]{2}:){31}[0-9A-Fa-f]{2})$/.exec(l);
    if(!c)return null;
    s=c[1].split(":").map(d=>parseInt(d,16))
  }else if(l.startsWith("a=setup:"))o=["actpass","active","passive"].indexOf(l.slice(8));
  else if(l.startsWith("a=mid:"))a=l.slice(6);
  else if(l.startsWith("a=sctp-port:"))i=l.slice(12);
  else if(l.startsWith("a=candidate:")){
    const c=candPack(l);
    if(!c)return null;
    u.push(c)
  }else if(l.startsWith("a=ice-lite"))return null;
  if(r!=1||!n||!A||!s||o<0||a!="0"||i!="5000"||!u.length||u.length>12||!/^[\x21-\x7e]{1,255}$/.test(n)||!/^[\x21-\x7e]{1,255}$/.test(A))return null;
  const f=[n.length,...[...n].map(l=>l.charCodeAt(0)),A.length,...[...A].map(l=>l.charCodeAt(0)),...s,u.length];
  for(const l of u)f.push(...l);
  return{su:o,b:f}
}
function sdpDecode(t){
  let e=0;
  const n=()=>{
    if(e>=t.length)throw new Error("Код обрезан — скопируйте/отсканируйте его целиком");
    return t[e++]
  },
  A=n();
  if(A>>4!=1)throw new Error("Неизвестная версия кода — обновите игру на обоих устройствах");
  const s=A&1,
  o=A>>1&3;
  if(o>2)throw new Error("Неверный код");
  const a=()=>{
    const p=n();
    let h="";
    for(let g=0;g<p;g++)h+=String.fromCharCode(n());
    return h
  },
  i=a(),
  r=a(),
  u=[];
  for(let p=0;p<32;p++)u.push(n().toString(16).padStart(2,"0").toUpperCase());
  const f=n(),
  l=[];
  for(let p=0;p<f;p++){
    const h=n();
    let g;
    if(h==0)g=[n(),n(),n(),n()].join(".");
    else if(h==1||h==2){
      const m=[];
      for(let b=0;b<16;b++)m.push(n());
      if(h==1){
        const b=[];
        for(let B=0;B<16;B+=2)b.push((m[B]<<8|m[B+1]).toString(16));
        g=b.join(":")
      }else{
        const b=m.map(B=>B.toString(16).padStart(2,"0")).join("");
        g=b.slice(0,8)+"-"+b.slice(8,12)+"-"+b.slice(12,16)+"-"+b.slice(16,20)+"-"+b.slice(20)+".local"
      }
    }else throw new Error("Неверный код");
    const y=n()<<8|n(),
    w=n()*16777216+(n()<<16)+(n()<<8)+n();
    l.push("a=candidate:"+(p+1)+" 1 udp "+w+" "+g+" "+y+" typ host generation 0")
  }
  const c=new TextDecoder().decode(t.slice(e)),
  d=["v=0","o=- "+(1e9+Math.floor(Math.random()*9e9))+" 2 IN IP4 127.0.0.1","s=-","t=0 0","a=group:BUNDLE 0","m=application 9 UDP/DTLS/SCTP webrtc-datachannel","c=IN IP4 0.0.0.0",...l,"a=ice-ufrag:"+i,"a=ice-pwd:"+r,"a=fingerprint:sha-256 "+u.join(":"),"a=setup:"+["actpass","active","passive"][o],"a=mid:0","a=sctp-port:5000","a=max-message-size:262144"].join(`\r
`)+`\r
`;
  return{t:s?"a":"o",s:d,n:c}
}
function sdpEnc(t){
  try{
    if(!t||t.t!="o"&&t.t!="a")return null;
    const e=sdpPack(t.s);
    if(!e)return null;
    const n=new TextEncoder().encode(String(t.n||"")),
    A=new Uint8Array(1+e.b.length+n.length);
    A[0]=16|(t.t=="a"?1:0)|e.su<<1,
    A.set(e.b,1),
    A.set(n,1+e.b.length);
    const s="c"+b64u(A),
    o=sdpDecode(unb64u(s.slice(1))),
    a=sdpPack(o.s);
    return!a||a.su!=e.su||a.b.join()!=e.b.join()||o.n!=String(t.n||"")||o.t!=t.t?null:s
  }catch{return null}
}
async function pipeS(t,e,n){
  return new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new e(n))).arrayBuffer())
}
async function enc(t){
  const e=sdpEnc(t);
  if(e)return e;
  const n=new TextEncoder().encode(JSON.stringify(t));
  if(window.CompressionStream)try{
    const A=await pipeS(n,CompressionStream,"deflate");
    if(A.length<n.length)return"d"+b64u(A)
  }catch{}return"r"+b64u(n)
}
async function decBody(t){
  if(t[0]=="c")return sdpDecode(unb64u(t.slice(1)));
  let e=unb64u(t.slice(1));
  if(t[0]=="d"||t[0]=="z"){
    if(!window.DecompressionStream)throw new Error("Этот браузер не умеет распаковывать код. Откройте игру в Chrome/Safari");
    try{
      e=await pipeS(e,DecompressionStream,t[0]=="d"?"deflate":"deflate-raw")
    }catch{
      throw new Error("Код повреждён или обрезан — скопируйте его целиком")
    }
  }else if(t[0]!="r")throw new Error("Неверный код");
  return JSON.parse(new TextDecoder().decode(e))
}
async function dec(t){
  t=String(t);
  const e=/BD[A-Za-z0-9_\-]{30,}/g,
  n=[...(t.match(e)||[]).sort((o,a)=>a.length-o.length)],
  A=t.replace(/\s+/g,"");
  for(const o of(A.match(e)||[]).sort((a,i)=>i.length-a.length))n.includes(o)||n.push(o);
  if(!n.length){
    const o=A.replace(/[^A-Za-z0-9_\-]/g,"");
    if(o.length<30)throw new Error("Код не найден в вставленном тексте");
    for(const a of["d","z"])n.push("BD"+a+o)
  }
  let s=null;
  for(const o of n)try{return await decBody(o.slice(2))}catch(a){s=a}throw s||new Error("Неверный код")
}
var pack=async t=>"BD"+await enc(t),
unpack=dec,
ICE=[],
gathered=t=>new Promise(e=>{
  if(t.iceGatheringState==="complete")return e();
  t.onicegatheringstatechange=()=>t.iceGatheringState==="complete"&&e(),
  setTimeout(e,3e3)
});
function makePeer(t,e){
  const n={
    rel:null,
    fast:null,
    open:!1,
    close(){
      try{t.close()}catch{}
    },
    send(s,o){
      const a=o?n.fast:n.rel;
      if(a&&a.readyState==="open"&&(!o||a.bufferedAmount<64e3))try{a.send(JSON.stringify(s))}catch{}
    },
    bind(s){
      s.onmessage=o=>{
        try{e.msg(JSON.parse(o.data),n)}catch{}
      },
      s.onopen=()=>{
        !n.open&&n.rel?.readyState==="open"&&n.fast?.readyState==="open"&&(n.open=!0,e.open(n))
      },
      s.onclose=()=>A()
    }
  },
  A=()=>{n.open&&(n.open=!1,e.close(n))};
  return t.onconnectionstatechange=()=>{
    const s=t.connectionState;
    clearTimeout(n.dt),
    s==="failed"||s==="closed"?A():s==="disconnected"&&(n.dt=setTimeout(()=>{t.connectionState!=="connected"&&A()},2e4))
  },
  n
}
async function hostOffer(t){
  const e=new RTCPeerConnection({iceServers:ICE}),
  n=makePeer(e,t);
  return n.rel=e.createDataChannel("r"),
  n.fast=e.createDataChannel("f",{ordered:!1,maxRetransmits:0}),
  n.bind(n.rel),
  n.bind(n.fast),
  await e.setLocalDescription(await e.createOffer()),
  await gathered(e),
  {
    peer:n,
    code:await pack({t:"o",s:e.localDescription.sdp,n:""}),
    async finish(A){
      const s=await unpack(A);
      if(s.t!=="a")throw new Error("Это не ответный код друга");
      await e.setRemoteDescription({type:"answer",sdp:s.s})
    }
  }
}
async function guestAnswer(t,e){
  const n=await unpack(t);
  if(n.t!=="o")throw new Error("Это не код хоста");
  const A=new RTCPeerConnection({iceServers:ICE}),
  s=makePeer(A,e);
  return A.ondatachannel=o=>{
    o.channel.label==="r"?s.rel=o.channel:s.fast=o.channel,
    s.bind(o.channel)
  },
  await A.setRemoteDescription({type:"offer",sdp:n.s}),
  await A.setLocalDescription(await A.createAnswer()),
  await gathered(A),
  {
    peer:s,
    code:await pack({t:"a",s:A.localDescription.sdp,n:""})
  }
}
var drawQR=(t,e)=>{
  const n=qrcode(0,"L");
  n.addData(e,"Byte"),
  n.make();
  const A=n.getModuleCount(),
  s=4,
  o=(A+8)*s;
  t.width=t.height=o;
  const a=t.getContext("2d");
  a.fillStyle="#fff",
  a.fillRect(0,0,o,o),
  a.fillStyle="#000";
  for(let i=0;i<A;i++)for(let r=0;r<A;r++)n.isDark(i,r)&&a.fillRect((r+4)*s,(i+4)*s,s,s)
},
MAXG=3,
STUN=[{
  urls:["stun:stun.l.google.com:19302","stun:stun.cloudflare.com:3478","stun:stun.nextcloud.com:3478"]
},{
  urls:["turn:openrelay.metered.ca:80","turn:openrelay.metered.ca:443","turn:openrelay.metered.ca:443?transport=tcp"],
  username:"openrelayproject",
  credential:"openrelayproject"
}],
MPT=5,
MPERR="",
lsG=t=>{
  try{return localStorage.getItem(t)}catch{return null}
},
lsS=(t,e)=>{
  try{localStorage.setItem(t,e)}catch{}
},
myName=()=>{
  const t=$("mpn");
  return(t&&t.value.trim()||lsG("gdName")||"Игрок").slice(0,16)
},
gathered2=t=>new Promise(e=>{
  if(t.iceGatheringState==="complete")return e();
  let n=0;
  t.addEventListener("icegatheringstatechange",()=>t.iceGatheringState==="complete"&&e()),
  t.addEventListener("icecandidate",A=>{
    A.candidate&&/ typ relay/.test(A.candidate.candidate)&&!n++&&setTimeout(e,600)
  }),
  setTimeout(e,MPT===5?7e3:3e3)
});
async function rtcOffer2(t,e){
  const n=new RTCPeerConnection({iceServers:e}),
  A=makePeer(n,t);
  return A.rel=n.createDataChannel("r"),
  A.fast=n.createDataChannel("f",{ordered:!1,maxRetransmits:0}),
  A.bind(A.rel),
  A.bind(A.fast),
  await n.setLocalDescription(await n.createOffer()),
  await gathered2(n),
  {
    peer:A,
    pc:n,
    sdp:n.localDescription.sdp,
    finish:s=>n.setRemoteDescription({type:"answer",sdp:s})
  }
}
async function rtcAnswer2(t,e,n){
  const A=new RTCPeerConnection({iceServers:n}),
  s=makePeer(A,e);
  return A.ondatachannel=o=>{
    o.channel.label==="r"?s.rel=o.channel:s.fast=o.channel,
    s.bind(o.channel)
  },
  await A.setRemoteDescription({type:"offer",sdp:t}),
  await A.setLocalDescription(await A.createAnswer()),
  await gathered2(A),
  {peer:s,pc:A,sdp:A.localDescription.sdp}
}
var NT="https://ntfy.sh/";
function h53(t){
  let e=3735928559,
  n=1103547991;
  for(let A=0;A<t.length;A++){
    const s=t.charCodeAt(A);
    e=Math.imul(e^s,2654435761),
    n=Math.imul(n^s,1597334677)
  }
  return e=Math.imul(e^e>>>16,2246822507)^Math.imul(n^n>>>13,3266489909),
  n=Math.imul(n^n>>>16,2246822507)^Math.imul(e^e>>>13,3266489909),
  (4294967296*(2097151&n)+(e>>>0)).toString(36)
}
var AU={
  topic:"",
  es:null,
  st:"",
  rooms:new Map,
  hosting:null,
  hes:null,
  tm:0,
  ann:0,
  seen:new Set,
  busy:0,
  joining:0,
  ans:null,
  quick:0,
  qtry:0,
  word:"",
  online:0
},
rtopic=t=>"gdf1r-"+t+"-"+h53(AU.topic+t);
function sse(t,e,n,A){
  const s=new EventSource(NT+t+"/sse"+(e?"?since="+e:""));
  return s.addEventListener("message",o=>{
    try{n(JSON.parse(JSON.parse(o.data).message))}catch{}
  }),
  A&&(s.onerror=A),
  s
}
var pub=(t,e)=>fetch(NT+t,{method:"POST",body:JSON.stringify(e)}),
iceNow=()=>MPT===5?STUN:ICE;
async function autoOpen(){
  if(role==="guest"||AU.es||AU.st==="conn")return;
  AU.st="conn",
  MPERR="",
  mpUI();
  const t=MPT===5,
  e=$(t?"mpw":"mpwr"),
  n=(e&&e.value||"").trim().toLowerCase();
  let A="";
  if(AU.online=t,AU.word=n,!n&&!t)try{
    A=(await(await fetch("https://api.ipify.org?format=json")).json()).ip
  }catch{}if(!A&&!n&&!t){
    AU.st="",
    MPERR="Не удалось определить сеть (нет интернета?). Введите одинаковое слово комнаты на обоих устройствах или используйте «QR и коды».",
    mpUI();
    return
  }
  AU.topic=t?"gdf1o-"+h53("net|"+n):"gdf1-"+h53(A+"|"+n),
  AU.es=sse(AU.topic,"45s",s=>{
    s.k==="room"&&s.id?(AU.rooms.set(s.id,{id:s.id,name:s.name,n:s.n|0,mx:s.mx|0,lk:s.lk|0,seen:Date.now()}),mpUI(),tieBreak()):s.k==="gone"&&(AU.rooms.delete(s.id),mpUI())
  },()=>{
    AU.st!=="open"&&(MPERR="Нет связи с сервисом поиска (ntfy.sh). Нужен интернет на обоих устройствах — или используйте «QR и коды».",mpUI())
  }),
  AU.es.onopen=()=>{AU.st="open",MPERR="",mpUI(),AU.quick&&setTimeout(quickDecide,1800)},
  AU.tm=setInterval(()=>{
    const s=Date.now();
    let o=0;
    for(const[a,i]of AU.rooms)s-i.seen>45e3&&(AU.rooms.delete(a),o=1);
    o&&mpUI()
  },4e3)
}
function autoClose(){
  AU.quick=0,
  AU.qtry=0,
  clearTimeout(AU.hostT),
  autoStop(!0);
  try{AU.es&&AU.es.close()}catch{}clearInterval(AU.tm),
  AU.es=null,
  AU.st="",
  AU.rooms.clear()
}
function autoStop(t){
  clearInterval(AU.ann);
  try{AU.hes&&AU.hes.close(),AU.ans&&AU.ans.close()}catch{}if(AU.hosting&&AU.topic&&pub(AU.topic,{k:"gone",id:AU.hosting.id}).catch(()=>{}),AU.hosting=null,AU.hes=null,AU.ans=null,AU.busy=0,AU.joining=0,t||role==="guest"){
    try{AU.es&&AU.es.close()}catch{}clearInterval(AU.tm),
    AU.es=null,
    AU.st="",
    AU.rooms.clear()
  }
}
var pendAns=null;
function autoHost(){
  if(!AU.es||AU.hosting||role==="guest")return;
  const t=Math.random().toString(36).slice(2,8);
  AU.hosting={id:t},
  AU.seen=new Set,
  role==="solo"&&(role="host",mpMsg=""),
  AU.hes=sse(rtopic(t),"25s",async n=>{
    if(!(n.k!=="offer"||role==="guest"||AU.busy||AU.seen.has(n.g)||guests.length>=MAXG)){
      AU.seen.add(n.g),
      AU.busy=1;
      try{
        const A=await rtcAnswer2(n.sdp,hostH,iceNow());
        A.peer.nm=(n.name||"").slice(0,16),
        A.peer.via=MPT===5?"online":"auto",
        pendAns=A,
        await pub(rtopic(t)+"-"+n.g,{k:"answer",sdp:A.sdp}),
        setTimeout(()=>{pendAns===A&&!A.peer.open&&(AU.busy=0,pendAns=null,A.peer.close())},35e3)
      }catch(A){AU.busy=0,MPERR="Ошибка: "+A.message,mpUI()}
    }
  });
  const e=()=>pub(AU.topic,{
    k:"room",
    id:t,
    name:myName(),
    n:guests.length+1,
    mx:MAXG+1,
    lk:AU.word?1:0
  }).catch(()=>{});
  AU.an=e,
  e(),
  AU.ann=setInterval(e,15e3),
  clearTimeout(AU.hostT),
  AU.hostT=setTimeout(()=>{
    if(AU.hosting&&AU.hosting.id===t){
      const n=!guests.length;
      autoUnhost(),
      AU.quick=0,
      n&&(MPERR="Никто не подключился за 12 минут — комната закрыта.",role==="host"&&!guests.length&&(role="solo")),
      mpUI()
    }
  },72e4),
  mpUI()
}
function autoUnhost(){
  clearInterval(AU.ann),
  clearTimeout(AU.hostT);
  try{AU.hes&&AU.hes.close()}catch{}AU.hosting&&pub(AU.topic,{k:"gone",id:AU.hosting.id}).catch(()=>{}),
  AU.hosting=null,
  AU.hes=null,
  AU.busy=0,
  role==="host"&&!guests.length&&(role="solo"),
  mpUI()
}
async function autoJoin(t,e){
  if(AU.joining||role!=="solo"||AU.hosting)return;
  AU.joining=1,
  AU.lastJoin=t,
  MPERR="",
  mpUI();
  const n=Math.random().toString(36).slice(2,8),
  A=rtopic(t);
  let s=0,
  o=null;
  const a=i=>{
    if(!(s>1)){
      s=2,
      AU.joining=0;
      try{AU.ans&&AU.ans.close()}catch{}o&&o.peer.close(),
      MPERR=i,
      mpUI(),
      quickRetry()
    }
  };
  AU.ans=sse(A+"-"+n,"30s",async i=>{
    if(i.k==="answer"&&!s&&o){
      s=1;
      try{AU.ans.close(),await o.finish(i.sdp)}catch(r){a("Ошибка: "+r.message)}
    }
  });
  try{
    o=await rtcOffer2(guestH,iceNow()),
    o.peer.nm=(e||"").slice(0,16),
    o.peer.via=MPT===5?"online":"auto",
    await pub(A,{k:"offer",g:n,name:myName(),sdp:o.sdp})
  }catch(i){
    a("Ошибка: "+i.message);
    return
  }
  setTimeout(()=>{
    role!=="guest"&&AU.joining&&s<2&&(s=0,a(MPT===5?"Не удалось соединиться (у кого-то строгий NAT или мобильный интернет). Попробуйте Wi‑Fi или другую комнату.":"Хост не ответил. Возможно, он закрыл игру — обновите список."))
  },35e3)
}
function quickPlay(){
  if(role!=="solo"||AU.joining||AU.hosting)return;
  lsS("gdName",myName()),
  AU.quick=1,
  AU.qtry=0,
  MPERR="";
  const t=$("mpw"),
  e=(t&&t.value||"").trim().toLowerCase();
  if(AU.es&&AU.topic!=="gdf1o-"+h53("net|"+e)){
    const n=AU.quick;
    autoClose(),
    AU.quick=n
  }
  AU.es&&AU.st==="open"?quickDecide():AU.es||autoOpen(),
  mpUI()
}
function quickDecide(){
  if(!AU.quick||role!=="solo"||AU.joining||AU.hosting)return;
  const t=[...AU.rooms.values()].filter(e=>!(e.mx&&e.n>=e.mx)).sort((e,n)=>(n.n|0)-(e.n|0)||(e.id<n.id?-1:1));
  t.length?autoJoin(t[0].id,t[0].name):autoHost(),
  mpUI()
}
function tieBreak(){
  if(!AU.quick||!AU.hosting||role==="guest"||AU.busy||guests.length)return;
  const t=[...AU.rooms.values()].filter(e=>e.id<AU.hosting.id&&!(e.mx&&e.n>=e.mx)).sort((e,n)=>e.id<n.id?-1:1)[0];
  t&&(autoUnhost(),autoJoin(t.id,t.name))
}
function quickRetry(){
  if(!(!AU.quick||role!=="solo"||AU.hosting||AU.joining)){
    if((AU.qtry=(AU.qtry|0)+1)>=4){
      AU.quick=0,
      mpUI();
      return
    }
    AU.lastJoin&&AU.rooms.delete(AU.lastJoin),
    setTimeout(quickDecide,700)
  }
}
function quickCancel(){
  if(AU.quick=0,AU.qtry=0,AU.hosting)autoUnhost();
  else{
    AU.joining=0;
    try{AU.ans&&AU.ans.close()}catch{}
  }
  MPERR="",
  mpUI()
}
function autoConnected(t,e){
  pendAns=null,
  AU.busy=0,
  AU.joining=0,
  AU.quick=0,
  AU.qtry=0,
  e?guests.length>=MAXG?autoStop(!1):AU.an&&AU.hosting&&AU.an():autoStop(!0),
  connSave(e?"host":"guest",t.nm||"",t.via||"qr")
}
var CONN_V={online:["Онлайн",5],auto:["Wi‑Fi",1],qr:["QR / код",4]},
cEsc=t=>String(t).replace(/[&<>"']/g,e=>"&#"+e.charCodeAt(0)+";");
function ago(t){
  const e=Math.max(0,(Date.now()-t)/6e4|0);
  if(e<1)return"только что";
  if(e<60)return e+" мин назад";
  const n=e/60|0;
  return n<24?n+" ч назад":(n/24|0)+" дн назад"
}
function connLoad(){
  try{
    const t=JSON.parse(lsG("gdConn")||"[]");
    return Array.isArray(t)?t.filter(e=>e&&CONN_V[e.v]&&(e.r==="host"||e.r==="guest")).slice(0,6):[]
  }catch{return[]}
}
function connSave(t,e,n){
  e=String(e||"").slice(0,16);
  const A=connLoad(),
  s=A.findIndex(a=>a.r===t&&a.v===n&&a.n===e),
  o={r:t,v:n,n:e,w:n==="online"&&AU.word||"",c:1,t:Date.now()};
  s>=0&&(o.c=(A[s].c|0)+1,A.splice(s,1)),
  A.unshift(o),
  lsS("gdConn",JSON.stringify(A.slice(0,6))),
  connRender()
}
function connRender(){
  const t=connLoad(),
  e=$("mprec");
  if(e){
    if(!t.length||role!=="solo"){
      e.innerHTML="",
      e.style.display="none";
      return
    }
    e.style.display="",
    e.innerHTML='<div class="rh"><span>Недавние подключения</span><button data-clr="1">Очистить</button></div>'+t.slice(0,4).map((n,A)=>'<div class="rm"><span><b>'+(n.r==="host"?"Хост":"Гость")+" · "+CONN_V[n.v][0]+"</b><small>"+cEsc(n.n||"друг")+(n.w?" · слово «"+cEsc(n.w)+"»":"")+" · "+(n.c|0)+"× · "+ago(n.t)+'</small></span><button class="pr" data-rep="'+A+'">↻ Повторить</button></div>').join("")+'<div id="mprm" class="rm2"></div>'
  }
}
function connRepeat(t){
  if(!t||role!=="solo")return;
  const e=A=>{
    const s=$("mprm");
    s&&(s.textContent=A||"")
  };
  setMpTab(CONN_V[t.v][1]),
  MPERR="";
  const n=(A,s,o,a)=>{
    let i=0;
    const r=setInterval(()=>{
      if(role==="guest"){
        clearInterval(r);
        return
      }
      A()?(clearInterval(r),s()):++i>=o&&(clearInterval(r),a&&a())
    },400)
  };
  if(t.v==="online"){
    t.w!=null&&($("mpw").value=t.w),
    quickPlay();
    return
  }
  if(t.v==="qr"){
    t.r==="host"?$("mph").click():$("mpj").click();
    return
  }
  t.v==="auto"&&(t.r==="host"?(e("Создаю игру…"),n(()=>AU.es&&AU.st==="open"&&!AU.hosting,()=>{autoHost(),e("Игра создана — ждём друга")},25,()=>e("Не удалось создать игру. Проверьте интернет."))):(e("Ищу игру «"+t.n+"»…"),n(()=>[...AU.rooms.values()].some(A=>A.name===t.n),()=>{
    const A=[...AU.rooms.values()].find(s=>s.name===t.n);
    autoJoin(A.id,A.name),
    e("Подключаюсь…")
  },25,()=>e("Игра «"+t.n+"» не найдена. Пусть хост создаст игру, потом выберите её в списке."))))
}
function setMpTab(t){
  const e=MPT===5!=(t===5);
  MPT=t,
  lsS("gdTab",t),
  MPERR="",
  e&&role==="solo"&&autoClose();
  for(const n of[1,4,5]){
    const A=$("mpp"+n),
    s=$("mt"+n);
    A&&(A.style.display=n===t?"":"none"),
    s&&(s.className=n===t?"ac":"")
  }
  mpUI(),
  role==="solo"&&(t===1||t===5)&&curScreen==="mp"&&autoOpen()
}
function roomList(t,e,n){
  t.textContent="";
  const A=e.filter(s=>s.id!==n&&!(s.mx&&s.n>=s.mx));
  if(!A.length){
    const s=document.createElement("p");
    s.className="em",
    s.textContent="Пока игр нет. Создай свою — друг увидит её здесь.",
    t.appendChild(s)
  }
  for(const s of A){
    const o=document.createElement("div"),
    a=document.createElement("span"),
    i=document.createElement("button");
    o.className="rm",
    a.textContent=(s.lk?"[закрыта] ":"")+s.name+(s.n?" · "+s.n+"/"+s.mx:""),
    i.className="pr",
    i.textContent="Играть",
    i.onclick=()=>autoJoin(s.id,s.name),
    o.append(a,i),
    t.appendChild(o)
  }
  return A.length
}
function mpExtra(){
  if(!AU)return;
  const t=role==="solo",
  e=t&&mpStep==="none",
  n=(u,f)=>{
    const l=$(u);
    l&&(l.style.display=f?"":"none")
  };
  n("mpsetup",(e||role==="host"&&!!AU.hosting)&&mpStep==="none"),
  n("mpp4",MPT===4&&e),
  role==="host"&&AU.hosting&&n("mpp4",!1);
  const A=$("mps");
  if(t&&mpStep==="none"){
    let u;
    MPT===5?u=AU.hosting?"Комната создана — ждём игроков…":AU.joining?"Подключаюсь…":AU.quick?"Ищем игру…":AU.st==="open"?"Онлайн. Нажми «Играть онлайн» или выбери комнату":AU.st==="conn"?"Подключаюсь к сервису поиска…":"Поиск не запущен":MPT===1?u=AU.hosting?"Игра создана — ждём друга…":AU.joining?"Подключаюсь…":AU.st==="open"?"Ищем игры в вашей сети… (выберите из списка)":AU.st==="conn"?"Подключаюсь к сервису поиска…":"Поиск не запущен":u="Хост показывает QR (или отправляет код), друг его фотографирует — и наоборот",
    mpMsg&&(u+=" · "+mpMsg),
    A.textContent=u,
    A.classList.toggle("bz",/…$/.test(u))
  }else role==="host"&&AU.hosting&&(A.textContent="Хост · игроков "+(guests.length+1)+" из "+(MAXG+1)+" · комната открыта, друзья могут заходить");
  const s=$("mper");
  s&&(s.textContent=role==="solo"?MPERR:"");
  const o=roomList($("mporl"),[...AU.rooms.values()],AU.hosting&&AU.hosting.id),
  a=roomList($("mparl"),[...AU.rooms.values()],AU.hosting&&AU.hosting.id);
  {
    const u=$("mponc");
    u&&(u.textContent=MPT===5&&o?o:"");
    const f=$("mpnac");
    f&&(f.textContent=MPT===1&&a?a:"")
  }
  const i=!!(AU.quick||AU.hosting||AU.joining);
  n("mpqk",!i),
  n("mpqc",i),
  n("mpah",!AU.hosting),
  n("mpau",!!AU.hosting);
  const r=$("mpah");
  r&&(r.disabled=AU.st!=="open"||!!AU.joining),
  connRender()
}
function mpxInit(){
  const t=$("mpn");
  t&&(t.value=lsG("gdName")||"",t.onchange=()=>lsS("gdName",myName()));
  const e=$("mpw");
  e&&(e.value=lsG("gdWord")||"",e.onchange=()=>{
    lsS("gdWord",e.value.trim()),
    role==="solo"&&!AU.hosting&&!AU.joining&&(autoClose(),MPT===5&&autoOpen())
  });
  for(const A of[1,4,5]){
    const s=$("mt"+A);
    s&&(s.onclick=()=>setMpTab(A))
  }
  $("mpqk").onclick=quickPlay,
  $("mpqc").onclick=quickCancel,
  $("mpah").onclick=()=>{AU.st==="open"&&autoHost()},
  $("mpau").onclick=autoUnhost,
  $("mpwgo").onclick=()=>{autoClose(),autoOpen()},
  $("mprec").onclick=A=>{
    const s=A.target.closest&&A.target.closest("button");
    if(s){
      if(s.dataset.clr){
        lsS("gdConn","[]"),
        connRender();
        return
      }
      s.dataset.rep!=null&&connRepeat(connLoad()[+s.dataset.rep])
    }
  };
  const n=+lsG("gdTab");
  MPT=[1,4,5].includes(n)?n:5,
  setMpTab(MPT)
}
const $=t=>document.getElementById(t),
b64buf=t=>{
  const e=atob(t),
  n=new Uint8Array(e.length);
  for(let A=0;A<e.length;A++)n[A]=e.charCodeAt(A);
  return n.buffer
},
/* группы трасс: 0 — кампания (уровни по порядку), 4 — свои нарисованные, 5 — трасса от хоста в сетевой гонке.
   Номера 4 и 5 остались от старых версий: их шлёт мультиплеер. 1–3 пустые. */
GROUPS=[[],[],[],[],[],[]];
const LEAGUES=["Кампания","","","","Мои трассы","Сеть"],
BCLS={
  dirt:{acc:.97,top:.95,lean:1.18},
  sport:{acc:1.1,top:1.12,lean:.95},
  heavy:{acc:.95,top:1,lean:.9,stab:.15},
  road:{acc:1,top:1,lean:1}
},
BIKES=[["Мопед «Кузнечик»","мягкий и послушный — для первых трасс","#3fae49",0,"road",0],["Скрамблер «Бирюза»","лёгкий, легко наклоняется","#1f9a9a",150,"dirt",0],["Кросс «Оса»","цепкий кроссовый байк","#f2c21b",300,"dirt",0],["Классик «Синий»","ровный и надёжный","#2f6fe0",450,"road",0],["Боббер «Олива»","тяжёлый, устойчивый","#6b7444",600,"heavy",1],["Кросс «Пламя»","прыгучий кросс","#e8412c",800,"dirt",1],["Кафе‑рейсер «Сталь»","быстрый на прямых","#8b8f98",1e3,"road",1],["Нейкед «Апельсин»","резвый и злой","#f08a1c",1300,"sport",1],["Эндуро «Ралли»","лучший для кочек","#e64030",1600,"dirt",1],["Чоппер «Ночь»","низкий и мощный","#2a2a30",1900,"heavy",2],["Скрамблер «Ворон»","сильный мотор, лёгкий наклон","#3a3a44",2200,"dirt",2],["Кросс «Лёд»","профи‑кросс","#2b8ae8",2600,"dirt",2],["Чоппер «Ретро»","мощный, устойчивый","#b8242a",3e3,"heavy",2],["Турер «Странник»","тяжёлый, сам держит равновесие","#d22a2a",3500,"heavy",2,.3],["Спорт «Ракета»","очень быстрый","#e8412c",4e3,"sport",2,.2],["Спорт «Изумруд»","быстрый и точный","#2fa84a",5e3,"sport",3,.25],["Чоппер «Фиолет»","зверь с длинной вилкой","#7a3fc8",6e3,"heavy",3,.35],["Спорт «Аметист»","топ‑спорт","#8a3fd8",7500,"sport",3,.35],["Спорт «Чемпион»","гоночный, с помощником наклона","#2f6fe0",9e3,"sport",3,.45],["«Кибер»","легенда: максимум мощи и помощник равновесия","#22d8f0",12e3,"sport",3,.6]].map(([t,e,n,A,s,o,a],i)=>{
  const r=BCLS[s],
  u=1+.018*i;
  return{
    n:t,
    d:e,
    c:n,
    p:A,
    k:s,
    s:{
      h:o,
      acc:r.acc*u,
      top:r.top*(1+.012*i),
      lean:r.lean,
      stab:Math.max(a||0,r.stab||0,o>=2?.3:0)
    }
  }
}),
bikeSpec=t=>(BIKES[t]||BIKES[0]).s,
RAW=t=>[[0,.33,.66,1][t.h]*.6+t.top*.4,[0,.33,.66,1][t.h]*.55+t.acc*.45,t.lean],
STAT_MM=[0,1,2].map(t=>{
  const e=BIKES.map(n=>RAW(n.s)[t]);
  return[Math.min(...e),Math.max(...e)]
}),
statOf=t=>RAW(t).map((e,n)=>.15+.85*(e-STAT_MM[n][0])/(STAT_MM[n][1]-STAT_MM[n][0]||1));
/* сохранение: best/done — свои трассы (ключ «группа-номер[-мотоцикл]»), lv — кампания: id уровня -> [лучшее время мс, звёзды],
   st — статистика (сальто, финиши), gh — номер версии призраков. Старые поля читаются как раньше. */
let SAVE={
  best:{},
  done:{},
  lv:{},
  st:{},
  bike:0,
  coins:0,
  own:[0],
  set:{zoom:1,sound:1,d3:1,all:0,theme:"paper"}
};
try{
  const t=JSON.parse(lsG("gdSave")||"null");
  t&&(SAVE=Object.assign(SAVE,t,{
    set:Object.assign(SAVE.set,t.set||{})
  }))
}catch{}Array.isArray(SAVE.own)||(SAVE.own=[0]),
SAVE.own.includes(SAVE.bike)||SAVE.own.push(SAVE.bike);
(!SAVE.lv||typeof SAVE.lv!="object")&&(SAVE.lv={});
(!SAVE.st||typeof SAVE.st!="object")&&(SAVE.st={});
const save=()=>lsS("gdSave",JSON.stringify(SAVE)),
lvRec=i=>{const L=GROUPS[0][i];return L&&SAVE.lv[L.id]||null},
lvStars=i=>{const r=lvRec(i);return r?r[1]|0:0},
/* звёзды за время: 3 — не дольше st[0], 2 — не дольше st[1], 1 — просто доехал */
starsFor=(L,tm)=>!L||!L.st?1:tm<=L.st[0]?3:tm<=L.st[1]?2:1,
unlocked=(t,e)=>t!==0||SAVE.set.all||e===0||!!lvRec(e-1)||!!lvRec(e),
fmt=t=>{
  if(t==null)return"—";
  const e=Math.floor(t/10),
  n=Math.floor(e/100);
  return Math.floor(n/60)+":"+String(n%60).padStart(2,"0")+"."+String(e%100).padStart(2,"0")
},
STEP_MS=15;
let G=null,
paused=!1;
/* готовая трасса из описания уровня: строится один раз, пока точки те же */
function trackOf(A){
  return(!A._T||A._T.src!==A.pts)&&(A._T=buildTrack(A),A._T.src=A.pts),A._T
}
function startTrack(t,e,n={}){
  const A=GROUPS[t][e],
  s=trackOf(A),
  o=new Bike(s,bikeSpec(SAVE.bike),SAVE.set.phys!=="orig");
  G={
    g:t,
    t:e,
    L:t===0?A:null,
    T:s,
    bike:o,
    time:0,
    run:!1,
    state:"ride",
    endT:0,
    msg:GROUPS[t][e].name,
    msgT:2.2,
    acc:0,
    ox:0,
    oy:0,
    cd:n.cd||0,
    race:!!n.race
  },
  G.cps=cpList(s),
  G.cp=-1,
  G.hh=hitchFor(s,t,e),
  G.prev=G.cur=o.view,
  runReset(),
  ghostLoad();
  const a=camTarget(o.view);
  G.camX=a[0],
  G.camY=a[1],
  paused=!1,
  showScreen(null),
  hud(!0),
  sfx.start(),
  hudStatic()
}
/* состояние одной попытки: запись ввода для призрака, сальто, полёт */
function runReset(){
  G.rec={m:[],ev:[],sp:[],n:0,last:-1},
  G.tk=0,
  G.stk=0,
  G.fl={air:0,acc:0,ang:null,n:0,coins:0,best:0},
  G.flips=0,
  G.flipCoins=0,
  G.shk=0
}
/* призрак лучшего заезда (только кампания): записанный по тикам ввод проигрывается на своём мотоцикле
   в ногу с игроком. Физика целочисленная и без случайностей, поэтому повтор точный.
   Хранится в своём ключе gdGh_<id уровня>; h — отпечаток трассы, v — версия физики. */
const GH_V=1,
ghKey=id=>"gdGh_"+id;
function trkHash(T){
  let h=T.pts.length|0;
  for(const p of T.pts)h=Math.imul(h^p[0],16777619)^p[1];
  return h>>>0
}
function ghostLoad(){
  G.gh=null,
  G.ghT=null;
  const L=G.L;
  if(!L||NET.on)return;
  let d=null;
  try{d=JSON.parse(lsG(ghKey(L.id))||"null")}catch{}
  if(!d||d.v!==GH_V||d.h!==trkHash(G.T)||!Array.isArray(d.m)||!d.m.length||!(d.n>0))return;
  G.ghT=Array.isArray(d.sp)?d.sp:null;
  if(SAVE.set.ghost===0)return;
  G.gh={d,bike:null,i:0,k:0,n:0,e:0,prev:null,cur:null,dead:!1,done:!1},
  ghostReset()
}
function ghostReset(){
  const g=G&&G.gh;
  if(!g)return;
  const b=new Bike(G.T,bikeSpec(g.d.b),g.d.p!=="orig");
  g.bike=b,
  g.i=g.k=g.n=g.e=0,
  g.dead=g.done=!1,
  g.prev=g.cur=b.view
}
function ghostTick(){
  const g=G.gh;
  if(!g||g.done)return;
  const d=g.d,
  b=g.bike;
  for(;g.e<d.ev.length&&d.ev[g.e][0]<=g.n;g.e++){
    const x=G.cps[d.ev[g.e][1]];
    x!=null&&(b.reset(x),g.dead=!1,g.prev=g.cur=b.view)
  }
  if(g.n>=d.n){g.done=!0;return}
  for(;g.i<d.m.length&&g.k>=d.m[g.i+1];)g.i+=2,g.k=0;
  const m=d.m[g.i]|0;
  if(g.k++,g.n++,g.dead)return;
  b.input(!!(m&1),!!(m&2),!!(m&4),!!(m&8));
  const r=b.step();
  b.snap(),
  g.prev=g.cur,
  g.cur=b.view,
  r===3||r===5?g.dead=!0:(r===1||r===2)&&(g.done=!0)
}
function ghostSave(){
  const L=G.L,
  r=G.rec;
  if(!L||!r.n)return;
  try{lsS(ghKey(L.id),JSON.stringify({v:GH_V,h:trkHash(G.T),b:SAVE.bike,p:SAVE.set.phys==="orig"?"orig":"soft",t:G.time,n:r.n,m:r.m,ev:r.ev,sp:r.sp}))}catch{}
}
/* надпись посреди экрана: сальто, полёт, отрыв от рекорда (DOM, всплывает и гаснет сама) */
function popup(t,e,n){
  const A=$("hud");
  if(!A)return;
  const s=document.createElement("div");
  s.className="pop",
  s.style.color=n||"",
  s.innerHTML=esc(t)+(e?"<small>"+esc(e)+"</small>":""),
  A.appendChild(s),
  setTimeout(()=>s.remove(),1500)
}
/* тряска камеры при падении, затухает за полсекунды */
function shake(t){G&&(G.shk=Math.max(G.shk||0,t))}
/* Мягкая физика может положить гонщика под мотоцикл без удара головой: ни упасть, ни поехать, только «заново».
   В езде голова всегда на 10–18 ед. над линией колёс (у всех мотоциклов); ниже 6 дольше ~0.5 с — лежит, это падение.
   Физику не трогаем: призрак и бот считают как раньше. */
function turtle(){
  const v=G.cur,R=v[2],F=v[1],H=v[5],dx=F.x-R.x,dy=F.y-R.y,
  h=(dx*(H.y-R.y)-dy*(H.x-R.x))/(Math.hypot(dx,dy)||1)/16384;
  return G.stk=h<6?(G.stk|0)+1:0,G.stk>35
}
function cpList(t){
  if(t.cps)return t.cps.slice();
  const e=t.pts,
  n=e[t.startI][0],
  A=e[t.finI][0],
  s=[],
  o=8192;
  if(A-n<500*o)return s;
  const a=A-n>2400*o?4:A-n>1200*o?3:2;
  for(let i=1;i<=a;i++){
    const r=n+(A-n)*i/(a+1);
    let u=r,
    f=1e9;
    for(let l=-90;l<=90;l+=6){
      const c=r+l*o;
      let d=0;
      for(let p=-24;p<=24;p+=8)d+=Math.abs(trackY(t,c+p*o+4*o)-trackY(t,c+p*o-4*o))/(8*o);
      d+Math.abs(l)*.002<f&&(f=d+Math.abs(l)*.002,u=c)
    }
    s.push(Math.round(u))
  }
  return s
}
function respawn(){
  const t=G.bike;
  t.reset(G.cps[G.cp]),
  G.state="ride",
  G.endT=0,
  G.wreck=null,
  G.prev=G.cur=t.view,
  G.rec.ev.push([G.rec.n,G.cp]),
  G.stk=0,
  G.fl.air=0,
  G.fl.ang=null,
  say("С чекпоинта "+(G.cp+1),1.2),
  netSendState(!0)
}
/* «Заново»: призрак перечитываем из сохранения — рекорд, поставленный только что, сразу едет рядом */
function restart(){
  G&&(G.hh&&!NET.on&&(G.hh.on=!1,G.hh.gone=!1,G.hh.lying=null),G.hh&&NET.on&&G.hh.on&&(G.hh.on=!1),G.cp=-1,G.bike.reset(),G.time=0,G.run=!1,G.state="ride",G.endT=0,G.wreck=null,G.prev=G.cur=G.bike.view,runReset(),ghostLoad(),hudStatic(),netSendState(!0))
}
/* ввод попытки по тикам: длины серий одинаковых нажатий (для призрака) */
function recInput(m){
  const r=G.rec;
  m===r.last?r.m[r.m.length-1]++:(r.m.push(m,1),r.last=m),
  r.n++
}
const TAU=Math.PI*2;
/* сальто и полёт: угол рамы копится только в воздухе, засчитывается при чистом приземлении */
function flipTick(b,n){
  const f=G.fl,
  v=G.cur,
  a=Math.atan2(v[1].y-v[2].y,v[1].x-v[2].x);
  if(b.air>3&&G.state==="ride"){
    if(f.ang!=null){
      let d=a-f.ang;
      d>Math.PI?d-=TAU:d<-Math.PI&&(d+=TAU),
      f.acc+=d
    }
    f.air++
  }else{
    if(f.air>0&&G.state==="ride"&&n!==3&&n!==5){
      const k=Math.floor((Math.abs(f.acc)+.9)/TAU),
      s=f.air*.02;
      if(k>0){
        const c=15*k*(k+1)/2;
        G.flips+=k,
        G.flipCoins+=c,
        f.best=Math.max(f.best,k),
        SAVE.st.fl=(SAVE.st.fl|0)+k,
        popup((k>1?k+"× ":"")+(f.acc>0?"Сальто назад":"Сальто вперёд"),"+"+c,"#ffb21e"),
        sfx.trick(k)
      }else s>=1.4&&popup("Полёт "+s.toFixed(1)+" с","","#4cc3ff")
    }
    f.air=0,
    f.acc=0
  }
  f.ang=a
}
function tick(){
  const t=G.bike,
  e0=G.cd>0||G.state!=="ride",
  m=e0?0:(K.gas?1:0)|(K.brake?2:0)|(K.back?4:0)|(K.fwd?8:0);
  if(G.cd<=0&&(recInput(m),ghostTick()),G.wreck&&G.wreck.mode==="bike")return;
  t.input(!!(m&1),!!(m&2),!!(m&4),!!(m&8)),
  G.run&&G.state==="ride"&&(G.time+=20);
  let n=t.step();
  if(t.snap(),G.prev=G.cur,G.cur=t.view,flipTick(t,n),G.state==="ride"){
    if(n===4&&G.cp<0){
      G.time=0,
      G.run=!1;
      return
    }
    if(G.run=!0,hitchTick(n),G.cps&&G.cps.length&&n!==3&&n!==5){
      const A=Math.max(G.cur[1].x,G.cur[2].x)>>1;
      for(;G.cp+1<G.cps.length&&A>G.cps[G.cp+1];){
        G.cp++,
        G.rec.sp[G.cp]=G.time,
        say("Чекпоинт "+(G.cp+1)+" из "+G.cps.length,1.2);
        /* отрыв от своего рекорда на этом чекпоинте */
        const b=G.ghT&&G.ghT[G.cp];
        b!=null&&popup((G.time<=b?"−":"+")+fmt(Math.abs(G.time-b)).replace(/^0:0?/,""),"к рекорду",G.time<=b?"#2fbf5a":"#e8412c");
        try{sfx.beep(!0)}catch{}
      }
    }
    const stk=n===0&&turtle();
    stk&&(n=3);
    if(n===3||n===5){
      const A=stk?"rider":n===3||Math.random()<.5?"bike":"rider";
      G.state="crash",
      G.endT=G.cp>=0?1.3:2.2,
      G.wreck=startWreck(G.T,G.cur,G.prev,A,{lean:t.lean,bike:SAVE.bike}),
      say(stk?"Перевернулся!":A==="bike"?"Мотоцикл вдребезги!":"Вылетел из седла!",1.6),
      sfx.crash(),
      shake(A==="bike"?1:.7),
      netSend({
        t:"cr",
        id:NET.id,
        tr:G.g+"-"+G.t,
        mode:A,
        v:packView(G.cur),
        pv:packView(G.prev),
        l:t.lean
      }),
      netSendState(!0)
    }else(n===1||n===2)&&(n===2&&(G.time-=10),G.state="fin",G.endT=1.4,say(t.frontTouch?"Финиш!":"На заднем колесе!",2),sfx.finish(),finished())
  }
}
function finished(){
  const L=G.L,
  tm=G.time;
  let c=0;
  if(G.flips=G.flips|0,SAVE.st.fin=(SAVE.st.fin|0)+1,L){
    const r=SAVE.lv[L.id],
    pT=r?r[0]:null,
    pS=r?r[1]|0:0,
    s=starsFor(L,tm),
    bS=Math.max(s,pS);
    G.newBest=pT==null||tm<pT,
    G.stars=s,
    G.prevStars=pS,
    G.prevBest=pT,
    G.firstWin=!r,
    SAVE.lv[L.id]=[G.newBest?tm:pT,bS],
    c=Math.round((r?L.c*.2:L.c)+(bS-pS)*L.c*.5+(G.newBest&&r?10:0)),
    G.newBest&&ghostSave()
  }else{
    const t=G.g+"-"+G.t,
    e=t+"-"+SAVE.bike,
    n=SAVE.best[e];
    G.newBest=n==null||tm<n,
    G.newBest&&(SAVE.best[e]=tm),
    G.stars=0,
    SAVE.done[t]=1
  }
  G.coins=c+G.flipCoins,
  G.hh&&G.hh.on&&(G.coins+=HITCH_PAY,G.hhPaid=1),
  SAVE.coins=(SAVE.coins|0)+G.coins,
  save(),
  netFinish(tm)
}
function say(t,e){G&&(G.msg=t,G.msgT=e)}const K={gas:!1,brake:!1,back:!1,fwd:!1},
KEYMAP={
  ArrowUp:"gas",
  KeyW:"gas",
  ArrowDown:"brake",
  KeyS:"brake",
  ArrowLeft:"back",
  KeyA:"back",
  ArrowRight:"fwd",
  KeyD:"fwd",
  Numpad8:"gas",
  Numpad2:"brake",
  Numpad4:"back",
  Numpad6:"fwd"
};
addEventListener("keydown",t=>{
  if(t.target&&/INPUT|TEXTAREA/.test(t.target.tagName))return;
  const e=KEYMAP[t.code];
  if(e&&G&&!curScreen){
    K[e]=!0,
    t.preventDefault();
    return
  }
  if(t.code==="KeyR"&&G&&!curScreen&&restart(),typeof ED<"u"&&ED.on){
    t.code==="Escape"&&edClose();
    return
  }(t.code==="Escape"||t.code==="KeyP")&&(curScreen==="pause"?resume():G&&!curScreen?pauseGame():curScreen&&curScreen!=="main"&&back()),
  (t.code==="Enter"||t.code==="Space")&&curScreen==="res"&&$("rnext").click()
}),
addEventListener("keyup",t=>{
  const e=KEYMAP[t.code];
  e&&(K[e]=!1)
}),
addEventListener("blur",()=>{for(const t in K)K[t]=!1});
function bindPad(t,e){
  const n=$(t),
  A=s=>{K[e]=s,n.classList.toggle("on",s)};
  n.addEventListener("pointerdown",s=>{
    s.preventDefault(),
    n.setPointerCapture(s.pointerId),
    A(!0),
    sfx.unlock()
  });
  for(const s of["pointerup","pointercancel","lostpointercapture"])n.addEventListener(s,()=>A(!1))
}
const PX=16384;
function camTarget(t){return[t[0].x/PX,t[0].y/PX]}function stepCam(t){
  const e=G.cur,
  n=Math.min(1,t/.03),
  A=e[0].vx/PX,
  s=e[0].vy/PX,
  o=viewMin()*.32;
  G.ox+=(Math.max(-o,Math.min(o,A*.26))-G.ox)*.08*n,
  G.oy+=(Math.max(-o,Math.min(o,s*.18))-G.oy)*.06*n
}
const cv=$("cv");
let ctx=cv.getContext("2d"),
W=0,
H=0,
DPR=1,
S=3,
dprCap=2,
slowT=0,
fastT=0;
function resize(){
  DPR=Math.min(dprCap,window.devicePixelRatio||1),
  W=innerWidth,
  H=innerHeight,
  cv.width=Math.round(W*DPR),
  cv.height=Math.round(H*DPR),
  cv.style.width=W+"px",
  cv.style.height=H+"px",
  stillDrawn=0
}
addEventListener("resize",resize),
resize();
const viewMin=()=>Math.min(W,H)/S;
function frameOf(t,e,n,A,s){
  for(t+=e;t<0;)t+=n;
  for(;t>=n;)t-=n;
  s&&(t=n-t);
  const o=M(DV(t,n),A<<16)>>16;
  return o<A-1?o:A-1
}
let camX=0,
camY=0,
alpha=1;
const sx=t=>t-camX,
sy=t=>camY-t;
function drawCell(t,e,n,A,s,o){
  if(!t.complete||!t.naturalWidth)return;
  const a=t.naturalWidth/e,
  i=t.naturalHeight/n;
  ctx.drawImage(t,A%e*a,Math.floor(A/e)*i,a,i,Math.round((sx(s)-a/2)*4)/4,Math.round((sy(o)-i/2)*4)/4,a,i)
}
function line(t,e,n,A){ctx.moveTo(sx(t),sy(e)),ctx.lineTo(sx(n),sy(A))}function lerpView(t,e,n){
  return e.map((A,s)=>({
    x:t[s].x+(A.x-t[s].x)*n,
    y:t[s].y+(A.y-t[s].y)*n,
    a:t[s].a+(A.a-t[s].a)*n,
    vx:A.vx,
    vy:A.vy
  }))
}
function drawTrack(t,e){
  const n=t.pts,
  A=camX-W/S/2-40,
  s=camX+W/S/2+40,
  o=camY-H/S;
  let a=0;
  for(;a<n.length-1&&n[a+1][0]/8192<A;)a++;
  let i=a;
  for(;i<n.length-1&&n[i][0]/8192<s;)i++;
  const r=[];
  for(let h=a;h<=i;h++)r.push([n[h][0]/8192,n[h][1]/8192+8]);
  if(r.length<2)return;
  const u=camX,
  f=camY+400,
  l=SAVE.set.d3?26:0,
  c=r.map(([h,g])=>{
    const y=u-h,
    w=f-g,
    m=Math.hypot(y,w)||1;
    return[h+y/m*l,g+w/m*l]
  }),
  d=sy(o)+50;
  /* градиент задан в координатах камеры, поэтому один на все кадры */
  neonGr||(neonGr=ctx.createLinearGradient(0,-60,0,140),neonGr.addColorStop(0,"#3a2560"),neonGr.addColorStop(1,"#140a26")),
  ctx.fillStyle=neonGr,
  ctx.beginPath(),
  ctx.moveTo(sx(r[0][0]),d);
  for(const[h,g]of r)ctx.lineTo(sx(h),sy(g));
  if(ctx.lineTo(sx(r[r.length-1][0]),d),ctx.closePath(),ctx.fill(),l){
    ctx.fillStyle="rgba(120,255,140,.10)",
    ctx.beginPath();
    for(let h=0;h<r.length;h++)h?ctx.lineTo(sx(r[h][0]),sy(r[h][1])):ctx.moveTo(sx(r[h][0]),sy(r[h][1]));
    for(let h=c.length-1;h>=0;h--)ctx.lineTo(sx(c[h][0]),sy(c[h][1]));
    ctx.closePath(),
    ctx.fill(),
    ctx.strokeStyle="rgba(60,200,90,.55)",
    ctx.lineWidth=.6,
    ctx.beginPath();
    for(let h=0;h<c.length;h++)line(r[h][0],r[h][1],c[h][0],c[h][1]);
    for(let h=0;h<c.length-1;h++)line(c[h][0],c[h][1],c[h+1][0],c[h+1][1]);
    ctx.stroke()
  }
  /* свечение — широкий полупрозрачный штрих под основным (shadowBlur на длинной линии очень дорогой) */
  ctx.beginPath();
  for(let h=0;h<r.length;h++)h?ctx.lineTo(sx(r[h][0]),sy(r[h][1])):ctx.moveTo(sx(r[h][0]),sy(r[h][1]));
  ctx.lineJoin=ctx.lineCap="round",
  ctx.strokeStyle="rgba(93,255,122,.16)",
  ctx.lineWidth=4.2,
  ctx.stroke(),
  ctx.strokeStyle="rgba(93,255,122,.3)",
  ctx.lineWidth=2.2,
  ctx.stroke(),
  ctx.strokeStyle="#5dff7a",
  ctx.lineWidth=1.1,
  ctx.stroke(),
  drawCps(t,A,s);
  for(const[h,g]of[[t.startI,0],[t.finI,1]]){
    const y=n[h][0]/8192,
    w=n[h][1]/8192+8;
    y<A||y>s||drawFlag(y,w,g)
  }
}
let neonGr=null,
skyGr=null,
skyKey=0;
const HILLS=[];
for(let t=0;t<3;t++){
  const e=[];
  let n=0;
  for(let A=0;A<64;A++)n+=(Math.sin(A*1.7+t*3)+Math.sin(A*.53+t))*9,
  e.push(n*(.5+t*.25));
  HILLS.push(e)
}
function drawSky(){
  skyKey!==H*DPR&&(skyKey=H*DPR,skyGr=ctx.createLinearGradient(0,0,0,H*DPR),skyGr.addColorStop(0,"#0d0720"),skyGr.addColorStop(.55,"#2a1250"),skyGr.addColorStop(1,"#5a2a6e")),
  ctx.setTransform(1,0,0,1,0,0),
  ctx.fillStyle=skyGr,
  ctx.fillRect(0,0,cv.width,cv.height),
  ctx.fillStyle="rgba(255,255,255,.55)";
  for(let n=0;n<60;n++){
    const A=(n*977+13)%1e3/1e3*cv.width,
    s=(n*571+7)%1e3/1e3*cv.height*.6;
    ctx.fillRect((A-camX*.02*DPR%cv.width+cv.width)%cv.width,s,DPR,DPR)
  }
  const e=["#2b1650","#22113f","#170b2e"];
  for(let n=0;n<3;n++){
    const A=.08+n*.1,
    s=cv.height*(.58+n*.1)+camY*A*DPR*.4,
    o=cv.width/10,
    a=camX*A*DPR%(o*64);
    ctx.fillStyle=e[n],
    ctx.beginPath(),
    ctx.moveTo(0,cv.height);
    for(let i=-1;i<=11;i++){
      const r=Math.floor((i*o+a)/o),
      u=(i*o+a)/o-r,
      f=HILLS[n][(r%64+64)%64],
      l=HILLS[n][((r+1)%64+64)%64];
      ctx.lineTo(i*o-a%o+o*0,s-(f+(l-f)*u)*DPR)
    }
    ctx.lineTo(cv.width,cv.height),
    ctx.fill()
  }
}
const dust=[];
function addDust(t,e,n){
  dust.length<80&&dust.push({
    x:t,
    y:e,
    vx:-n*.15+(Math.random()-.5)*20,
    vy:10+Math.random()*25,
    t:0,
    life:.5+Math.random()*.4
  })
}
function drawDust(t){
  ctx.fillStyle=theme().dust;
  for(let e=dust.length-1;e>=0;e--){
    const n=dust[e];
    if(n.t+=t,n.x+=n.vx*t,n.y+=n.vy*t,n.vy-=40*t,n.t>n.life){
      dust.splice(e,1);
      continue
    }
    const A=.6+n.t*3;
    ctx.globalAlpha=1-n.t/n.life,
    ctx.fillRect(sx(n.x)-A/2,sy(n.y)-A/2,A,A)
  }
  ctx.globalAlpha=1
}
function render(t){
  if(ctx.setTransform(1,0,0,1,0,0),ctx.imageSmoothingEnabled=!1,typeof ED<"u"&&ED.on){
    edRender();
    return
  }
  if(!G){
    drawSky();
    return
  }
  const e=lerpView(G.prev,G.cur,alpha);
  /* масштаб: в вертикальном экране видно ~190 единиц по ширине (раньше ~150 — дорогу впереди было не видно) */
  S=Math.max(1.4,Math.min(6,W<H?W/190:Math.min(W,H)/150))*(SAVE.set.zoom||1),
  stepCam(t);
  let n=e[0].x/PX+G.ox,
  A=e[0].y/PX+G.oy*.6;
  if(G.wreck){
    const c=wreckHead(G.wreck);
    n=c[0],
    A=c[1]
  }
  const s=Math.min(1,t*7);
  G.camX+=(n-G.camX)*s,
  G.camY+=(A-G.camY)*s,
  camX=G.camX,
  camY=G.camY;
  if(G.shk>0){
    const c=G.shk*G.shk*2.4;
    camX+=(Math.random()-.5)*c,
    camY+=(Math.random()-.5)*c,
    G.shk=Math.max(0,G.shk-t*2.2)
  }
  const o=SAVE.set.theme!=="neon";
  o?drawPaper():drawSky(),
  ctx.setTransform(S*DPR,0,0,S*DPR,W*DPR/2,H*DPR*.52),
  ctx.imageSmoothingEnabled=!0;
  const a=SAVE.set.deco!==0,
  i=!!SAVE.set.d3;
  a&&drawDecoFar(G.T),
  a&&drawDeco(G.T,i?o?22:26:0),
  o?drawTrackPaper(G.T):drawTrack(G.T);
  const gh=G.gh;
  gh&&gh.cur&&!gh.dead&&drawBikeAndRider(gh.done?gh.cur:lerpView(gh.prev,gh.cur,alpha),{lean:gh.bike.lean,alpha:.34,col:"#8a8a96",bike:gh.d.b,hat:SAVE.hat,top:SAVE.top});
  for(const c of ghosts())c.wreck?drawWreck(c.wreck,{col:c.col,alpha:.6,hat:c.hat,top:c.top,bike:c.bike},t,c.wreck.mode==="rider"?c.v:null):(NET.players.get(c.id)||{}).hh&&G.hh?(drawBikeAndRider(c.v,{
    lean:c.lean,
    alpha:.6,
    name:c.name,
    col:c.col,
    jacket:"#555",
    vx:c.vx,
    vy:c.vy,
    bike:c.bike,
    hat:c.hat,
    top:c.top
  }),ctx.save(),ctx.globalAlpha=.6,drawPassenger(c.v,c.lean),ctx.restore()):drawBikeAndRider(c.v,{
    lean:c.lean,
    alpha:.6,
    name:c.name,
    col:c.col,
    jacket:"#555",
    vx:c.vx,
    vy:c.vy,
    bike:c.bike,
    hat:c.hat,
    top:c.top
  });
  if(G.state==="ride"&&K.gas&&Math.random()<.6){
    const c=e[2];
    addDust(c.x/PX,c.y/PX-6,c.vx/PX)
  }
  drawDust(t);
  const r=NET.on?myColor():"#e8412c",
  u=STEP_MS/1e3,
  f=(G.cur[0].x-G.prev[0].x)/PX/u,
  l=(G.cur[0].y-G.prev[0].y)/PX/u;
  G.wreck&&drawWreck(G.wreck,{col:r,hat:SAVE.hat,top:SAVE.top,bike:SAVE.bike},t,G.wreck.mode==="rider"?e:null),
  G.hh&&!G.hh.on&&!G.hh.gone&&G.hh.taken==null&&(G.hh.lying?drawLyingHitcher(G.hh):drawHitcher(G.hh)),
  G.wreck||drawBikeAndRider(e,{
    lean:G.bike.lean,
    col:r,
    hat:SAVE.hat,
    top:SAVE.top,
    vx:f,
    vy:l,
    bike:SAVE.bike,
    gas:K.gas&&G.state==="ride"
  }),
  G.hh&&G.hh.on&&!G.wreck&&drawPassenger(e,G.bike.lean)
}
function setZoom(t){
  SAVE.set.zoom=Math.max(.45,Math.min(2.2,Math.round(t*100)/100)),
  save();
  const e=$("hzv");
  e&&(e.textContent=Math.round(SAVE.set.zoom*100)+"%",e.classList.add("on"),clearTimeout(setZoom.t),setZoom.t=setTimeout(()=>e.classList.remove("on"),900))
}
function hud(t){document.body.classList.toggle("ingame",!!t)}const hudV={};
function hset(t,e,n){
  const A=t+e;
  if(hudV[A]===n)return;
  hudV[A]=n;
  const s=$(t);
  e==="t"?s.textContent=n:e==="h"?s.innerHTML=n:s.style[e]=n
}
let hudPlT=0,
hudTT=0;
function updHud(t){
  const e=SAVE.set.theme!=="neon";
  hudV.paper!==e&&(hudV.paper=e,document.body.classList.toggle("paper",e)),
  (hudTT-=t)<=0||G.state!=="ride"?(hudTT=.066,hset("htime","t",fmt(G.time)),hset("hprog","transform","scaleX("+G.bike.progress().toFixed(3)+")")):0;
  const L=G.L;
  if(L&&L.st){
    const n=G.time>L.st[1]?2:G.time>L.st[0]?1:0;
    hudV.goal!==n&&(hudV.goal=n,$("hgoal").className="g"+n)
  }
  G.msgT>0?(G.msgT-=t,hset("hmsg","t",G.msg),hset("hmsg","opacity",String(Math.round(Math.min(1,G.msgT*2)*20)/20))):hset("hmsg","opacity","0"),
  G.cd>0?(hset("hcd","display",""),hset("hcd","t",String(Math.ceil(G.cd)))):hset("hcd","display","none"),
  hudPlT-=t,
  hudPlT<=0&&(hudPlT=.25,hset("hpl","h",NET.on?raceBoard():""))
}
/* то, что не меняется за попытку: рекорд и цели на звёзды (пройденная цель гаснет в updHud) */
function hudStatic(){
  if(!G)return;
  const L=G.L,
  b=SAVE.best[G.g+"-"+G.t+"-"+SAVE.bike],
  r=L?SAVE.lv[L.id]:b!=null?[b]:null,
  e=$("hgoal");
  hset("hbest","t",r?"рекорд "+fmt(r[0]):""),
  hudV.goal=-1,
  e.className="",
  e.innerHTML=L&&L.st?`<b>${IC.star.repeat(2)}${fmt(L.st[1])}</b><b>${IC.star.repeat(3)}${fmt(L.st[0])}</b>`:""
}
const sfx=(()=>{
  let t=null,
  e=null,
  n=null,
  A=null,
  s=null;
  const o=()=>SAVE.set.sound;
  function a(){
    if(!(t||!o()))try{
      t=new(window.AudioContext||window.webkitAudioContext),
      e=t.createOscillator(),
      n=t.createOscillator(),
      A=t.createGain(),
      s=t.createBiquadFilter(),
      e.type="sawtooth",
      n.type="square",
      s.type="lowpass",
      s.frequency.value=700,
      e.connect(s),
      n.connect(s),
      s.connect(A),
      A.connect(t.destination),
      A.gain.value=0,
      e.start(),
      n.start()
    }catch{t=null}
  }
  /* мотор: параметры меняются, только когда заметно изменились; в тишине звук засыпает (меньше работы телефону) */
  let lf=-1,
  lg=-1,
  qt=0,
  zz=!1;
  const wake=()=>{zz&&(zz=!1,qt=performance.now(),t.resume().catch(()=>{}))};
  function i(){
    if(!t)return;
    const u=G&&G.state==="ride"&&!curScreen&&o(),
    f=G?Math.abs(G.bike.H[2].s[G.bike.va].w)/65536:0,
    l=Math.round(38+Math.min(140,f*4.2)+(K.gas?18:0)),
    g=u?K.gas?.07:.035:0,
    c=performance.now();
    if(u&&wake(),zz)return;
    Math.abs(l-lf)>=2&&(lf=l,e.frequency.setTargetAtTime(l,t.currentTime,.05),n.frequency.setTargetAtTime(l*.5,t.currentTime,.05)),
    g!==lg&&(lg=g,A.gain.setTargetAtTime(g,t.currentTime,.08)),
    u?qt=c:c-qt>2500&&(zz=!0,t.suspend().catch(()=>{}))
  }
  function r(u,f,l="square",c=.12,d=u){
    if(!t||!o())return;
    wake();
    const p=t.createOscillator(),
    h=t.createGain();
    p.type=l,
    p.frequency.setValueAtTime(u,t.currentTime),
    p.frequency.exponentialRampToValueAtTime(Math.max(20,d),t.currentTime+f),
    h.gain.setValueAtTime(c,t.currentTime),
    h.gain.exponentialRampToValueAtTime(.001,t.currentTime+f),
    p.connect(h),
    h.connect(t.destination),
    p.start(),
    p.stop(t.currentTime+f)
  }
  return{
    unlock:a,
    upd:i,
    start(){a()},
    crash(){r(180,.5,"sawtooth",.18,30),r(90,.35,"square",.12,25)},
    finish(){
      r(523,.15),
      setTimeout(()=>r(659,.15),150),
      setTimeout(()=>r(784,.3),300)
    },
    beep(u){r(u?880:440,.15)},
    /* сальто: короткое восходящее арпеджио, чем больше оборотов — тем длиннее */
    trick(u){
      const f=[523,659,784,1047,1319];
      for(let l=0;l<Math.min(5,2+u);l++)setTimeout(()=>r(f[l],.14,"triangle",.11),l*65)
    },
    star(u){setTimeout(()=>r(660+u*220,.18,"triangle",.12,990+u*220),u*260)}
  }
})();
addEventListener("pointerdown",()=>sfx.unlock(),{once:!0}),
addEventListener("keydown",()=>sfx.unlock(),{once:!0});
let last=performance.now(),
NOW=0;
var stillDrawn=0;
/* Качество (плотность пикселей холста) по скорости кадров. Рывки длиннее 0.25 с не в счёт (фон, загрузка).
   Стабильно медленно (>22 мс 2 с подряд) — ступенька вниз; если через 3 с не стало заметно быстрее, дело не
   в пикселях: возвращаем как было и больше не трогаем. Гладко долго на сниженной — пробуем ступеньку вверх. */
const QS=[1,1.25,1.5,1.75,2];
let qE=16.7,
qSlow=0,
qOk=0,
qWarm=2,
qTry=null,
qLock=0,
qWait=20;
function setQ(t){dprCap=t,resize(),qWarm=1,qSlow=qOk=0}
function autoQ(t){
  if(t<=0||t>.25||qLock)return;
  if(qWarm>0){qWarm-=t;return}
  if(qE+=(t*1e3-qE)*.06,qTry){
    if((qTry.t-=t)>0)return;
    const e=qTry;
    qTry=null,
    e.down?qE>e.e*.85&&(setQ(e.cap),qLock=1):qE>20&&(setQ(e.cap),qWait*=2);
    return
  }
  const e=Math.min(2,window.devicePixelRatio||1);
  qE>22?(qSlow+=t,qOk=0):(qSlow=Math.max(0,qSlow-t),qE<17.5?qOk+=t:qOk=0),
  qSlow>2&&dprCap>1?(qTry={down:1,cap:dprCap,e:qE,t:3},setQ(QS.filter(n=>n<dprCap).pop()||1)):qOk>qWait&&dprCap<e&&(qTry={down:0,cap:dprCap,e:qE,t:3},setQ(Math.min(e,QS.find(n=>n>dprCap)||e)))
}
function frame(t){
  /* следующий кадр — сразу: ошибка в отрисовке не должна останавливать игру */
  requestAnimationFrame(frame);
  const e=Math.max(0,Math.min(.1,(t-last)/1e3)),
  n=G&&!paused&&!(curScreen&&curScreen!=="res"),
  A=typeof ED<"u"&&ED.on;
  if(last=t,NOW=t,n){
    if(curScreen||autoQ(e),G.cd>0){
      const s=Math.ceil(G.cd);
      G.cd-=e,
      Math.ceil(G.cd)!==s&&sfx.beep(G.cd<=0),
      G.cd<=0&&(G.cd=0,say("Вперёд!",1))
    }
    G.cd>0?G.acc=0:G.acc+=e*1e3;
    let s=0;
    for(;G.acc>=STEP_MS&&s<12;)tick(),
    G.acc-=STEP_MS,
    s++;
    G.acc>STEP_MS*4&&(G.acc=0),
    alpha=Math.min(1,G.acc/STEP_MS),
    G.state!=="ride"&&(G.endT-=e,G.endT<=0&&(G.state==="crash"?G.cp>=0&&G.cps&&G.cps[G.cp]!=null?respawn():restart():G.state==="fin"&&curScreen!=="res"&&showResults())),
    updHud(e),
    hitchUi(),
    netTick(t)
  }else G&&(alpha=1,netTick(t));
  if(sfx.upd(),curScreen==="main"&&!A){stillDrawn=0;return}
  /* под паузой и меню сцена стоит: рисуем один раз (в сетевой игре соперники двигаются — рисуем всегда) */
  if(!n&&!A&&!(NET.on&&G)){
    if(stillDrawn)return;
    stillDrawn=1
  }else stillDrawn=0;
  render(e)
}
let curScreen="main";
function showScreen(t){
  curScreen=t,
  stillDrawn=0,
  qWarm=Math.max(qWarm,1);
  for(const e of document.querySelectorAll(".scr"))e.classList.toggle("open",e.id==="s-"+t);
  document.body.classList.toggle("menu",!!t&&t!=="res");
  for(const e in K)K[e]=!1
}
function back(){
  (curScreen==="tracks"||curScreen==="bikes"||curScreen==="style"||curScreen==="set"||curScreen==="help"||curScreen==="mp")&&showScreen(G&&pausedFrom?"pause":"main")
}
let pausedFrom=!1;
function pauseGame(){
  G&&(paused=!0,pausedFrom=!0,showScreen("pause"),$("pname").textContent=trkTitle(G.g,G.t))
}
function resume(){paused=!1,pausedFrom=!1,showScreen(null)}function toMain(){
  G=null,
  paused=!1,
  pausedFrom=!1,
  hud(!1),
  showScreen("main"),
  renderMain()
}
/* значки интерфейса (SVG вместо эмодзи: одинаковые на всех телефонах). В разметке — data-ic="имя". */
const SV=(t,e)=>`<svg class="i${e?" f":""}" viewBox="0 0 24 24" aria-hidden="true">${t}</svg>`,
IC={
  star:SV('<path d="M12 2.6l2.83 5.94 6.53.79-4.8 4.5 1.24 6.47L12 17.1l-5.8 3.2 1.24-6.47-4.8-4.5 6.53-.79z"/>',1),
  coin:SV('<circle cx="12" cy="12" r="9.2" fill="#ffc531" stroke="#8a5a00" stroke-width="1.6"/><circle cx="12" cy="12" r="5.6" fill="none" stroke="#b37a00" stroke-width="1.6"/>'),
  lock:SV('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.2 10.5V7.8a3.8 3.8 0 017.6 0v2.7"/>'),
  check:SV('<path d="M4.5 12.5l4.6 4.6L19.5 6.8"/>'),
  trophy:SV('<path d="M7.5 3.8h9v5.4a4.5 4.5 0 01-9 0z"/><path d="M7.5 5.6H4.2c0 3 1.4 4.6 3.6 4.9M16.5 5.6h3.3c0 3-1.4 4.6-3.6 4.9M12 13.7v3.6M8.4 20.2h7.2M9.6 17.3h4.8v2.9H9.6z"/>'),
  clock:SV('<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2V12l3.2 2.2"/>'),
  play:SV('<path d="M7.5 4.6v14.8L19.6 12z"/>',1),
  pause:SV('<rect x="6.2" y="4.8" width="4" height="14.4" rx="1"/><rect x="13.8" y="4.8" width="4" height="14.4" rx="1"/>',1),
  again:SV('<path d="M19.2 12.2a7.2 7.2 0 11-2.4-5.6"/><path d="M17.8 2.8v4.4h-4.4"/>'),
  snd:SV('<path d="M4.2 9.2h3.6L12.6 5v14l-4.8-4.2H4.2z"/><path d="M15.6 8.8a4.6 4.6 0 010 6.4M18.2 6.2a8.3 8.3 0 010 11.6"/>'),
  mute:SV('<path d="M4.2 9.2h3.6L12.6 5v14l-4.8-4.2H4.2z"/><path d="M16 9.4l5 5.2M21 9.4l-5 5.2"/>'),
  bike:SV('<circle cx="5.6" cy="15.6" r="3.6"/><circle cx="18.4" cy="15.6" r="3.6"/><path d="M5.6 15.6l4.2-6h5.2l3.4 6M9.4 9.6H7M13.2 6.4h2.6l1.4 3.2M9.8 9.6l2.4 4.4h3.4"/>'),
  flag:SV('<path d="M5.6 21V3.6"/><path d="M5.6 4.2h12.6l-2.6 4.1 2.6 4.1H5.6"/>'),
  pencil:SV('<path d="M4.2 19.8l1-4.6L16 4.4a2 2 0 012.8 0l.8.8a2 2 0 010 2.8L8.8 18.8z"/><path d="M14 6.4l3.6 3.6"/>'),
  share:SV('<path d="M12 15.2V3.6M7.6 8l4.4-4.4L16.4 8"/><path d="M5.2 12.4v6.2a1.6 1.6 0 001.6 1.6h10.4a1.6 1.6 0 001.6-1.6v-6.2"/>'),
  trash:SV('<path d="M4.4 6.6h15.2M9.4 6.4V4.2h5.2v2.2M6.4 6.6l1 13.2h9.2l1-13.2M10 10.4v5.6M14 10.4v5.6"/>'),
  inbox:SV('<path d="M12 3.6v10.2M7.8 9.6l4.2 4.2 4.2-4.2"/><path d="M4.2 13.6v4.8a1.6 1.6 0 001.6 1.6h12.4a1.6 1.6 0 001.6-1.6v-4.8"/>'),
  cap:SV('<path d="M3.6 15.4c0-5.6 3.6-9.4 8.4-9.4s8 3.4 8 8.6v.8z"/><path d="M12 15.4h9.4M12 6v9.4"/>'),
  net:SV('<circle cx="12" cy="17.6" r="1.6" style="fill:currentColor"/><path d="M8.4 14a5.1 5.1 0 017.2 0M5.2 10.8a9.6 9.6 0 0113.6 0M2.4 7.8a13.6 13.6 0 0119.2 0"/>'),
  gear:SV('<circle cx="12" cy="12" r="7" stroke-width="3.6" stroke-dasharray="2.6 2.9"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1.6"/>'),
  home:SV('<path d="M3.8 11.2L12 4.2l8.2 7"/><path d="M6.2 9.6v10.2h4.2v-5.4h3.2v5.4h4.2V9.6"/>'),
  ghost:SV('<path d="M5.6 20.4V10.8a6.4 6.4 0 0112.8 0v9.6l-2.1-1.6-2.2 1.6-2.1-1.6-2.1 1.6-2.2-1.6z"/><circle cx="9.8" cy="11" r=".9" style="fill:currentColor"/><circle cx="14.2" cy="11" r=".9" style="fill:currentColor"/>'),
  map:SV('<path d="M3.6 6.4l5.4-2.2 6 2.2 5.4-2.2v13.4l-5.4 2.2-6-2.2-5.4 2.2zM9 4.2v13.4M15 6.4v13.4"/>'),
  /* экран мультиплеера */
  globe:SV('<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.6 2.6 3.6 5.6 3.6 8.6s-1 6-3.6 8.6c-2.6-2.6-3.6-5.6-3.6-8.6s1-6 3.6-8.6z"/>'),
  qr:SV('<rect x="3.8" y="3.8" width="6.4" height="6.4" rx="1"/><rect x="13.8" y="3.8" width="6.4" height="6.4" rx="1"/><rect x="3.8" y="13.8" width="6.4" height="6.4" rx="1"/><path d="M13.8 13.8h2.6v2.6M17.4 17.4h2.8v2.8h-2.8"/>'),
  bolt:SV('<path d="M13.4 2.8L5.2 13.4h6l-1 7.8 8.6-11h-6.2z"/>',1),
  search:SV('<circle cx="10.4" cy="10.4" r="6.2"/><path d="M15 15l5.2 5.2"/>'),
  pad:SV('<path d="M7.4 7.6h9.2a4.2 4.2 0 014.1 3.4l1 5.2a2.4 2.4 0 01-4.1 2.1l-2.2-2.5H8.6l-2.2 2.5a2.4 2.4 0 01-4.1-2.1l1-5.2a4.2 4.2 0 014.1-3.4z"/><path d="M8 10.6v3.2M6.4 12.2h3.2"/><circle cx="15.6" cy="11.4" r=".8" style="fill:currentColor"/><circle cx="17.4" cy="13.2" r=".8" style="fill:currentColor"/>'),
  user:SV('<circle cx="12" cy="8.2" r="3.8"/><path d="M4.6 20.2a7.4 7.4 0 0114.8 0"/>'),
  plus:SV('<path d="M12 5v14M5 12h14"/>')
},
stars=(t,e)=>[1,2,3].map(n=>`<i class="${n<=t?"on":""}${e&&n>e&&n<=t?" new":""}">${IC.star}</i>`).join(""),
/* заголовок трассы: «Лес 2-3 · Подъём к флагу» для кампании, «Мои трассы · …» для своих */
trkTitle=(t,e)=>{
  const n=GROUPS[t]&&GROUPS[t][e];
  return n?t===0?WORLDS[n.w].n+" "+(n.w+1)+"-"+(e%8+1)+" · "+n.name:LEAGUES[t]+" · "+n.name:""
},
/* следующий уровень для «Играть»: первый не пройденный, затем первый без трёх звёзд */
nextLevel=()=>{
  const t=GROUPS[0];
  for(let e=0;e<t.length;e++)if(!lvRec(e)&&unlocked(0,e))return e;
  for(let e=0;e<t.length;e++)if(lvStars(e)<3)return e;
  return 0
};
function renderMain(){
  $("mbike").innerHTML=esc(BIKES[SAVE.bike].n)+" · "+IC.coin+" "+(SAVE.coins|0);
  const t=GROUPS[0],
  e=t.filter((A,s)=>lvRec(s)).length,
  n=t.reduce((A,s,o)=>A+lvStars(o),0),
  A=nextLevel();
  $("mprog").innerHTML=`<span>${IC.star} ${n} / ${t.length*3}</span><span>${IC.flag} ${e} / ${t.length}</span>`,
  $("bplays").textContent=lvRec(A)?"Ещё звёзды: "+trkTitle(0,A):"Дальше: "+trkTitle(0,A)
}
let tabG=0;
function renderTracks(){
  const t=GROUPS[0],
  e=t.reduce((n,A,s)=>n+lvStars(s),0);
  $("tl-tabs").innerHTML=`<button class="${tabG===0?"ac":""}" data-g="0"><b>${IC.flag} Кампания</b><small>${IC.star} ${e} / ${t.length*3}</small></button><button class="${tabG===4?"ac":""}" data-g="4"><b>${IC.pencil} Мои трассы</b><small>${MINE.length} шт.</small></button>`;
  if(tabG===0){
    let n="";
    WORLDS.forEach((A,s)=>{
      const o=t.map((i,r)=>r).filter(i=>t[i].w===s),
      a=o.reduce((i,r)=>i+lvStars(r),0);
      n+=`<div class="wh" style="--wc:${A.c}"><b>${s+1}. ${A.n}</b><small>${IC.star} ${a} / ${o.length*3}</small></div><div class="lvg">`+o.map(i=>{
        const r=t[i],
        u=unlocked(0,i),
        f=lvRec(i),
        l=G&&G.g===0&&G.t===i;
        return`<button class="lv${u?"":" lk"}${f?" dn":""}${!f&&u?" nx":""}${l?" cur":""}" data-t="${i}" ${u?"":"disabled"}><i>${s+1}-${i%8+1}</i><span>${esc(r.name)}</span><em class="sr3">${stars(f?f[1]:0)}</em><small>${u?f?fmt(f[0]):r.hh?"попутчик":"":IC.lock}</small></button>`
      }).join("")+"</div>"
    }),
    $("tl").className="camp",
    $("tl").innerHTML=n;
    return
  }
  const n=`<button class="tr dn" data-x="draw"><i>${IC.pencil}</i><span><b>Нарисовать новую трассу</b></span><small>пальцем или мышкой</small></button><button class="tr" data-x="import"><i>${IC.inbox}</i><span>Вставить код трассы от друга</span><small></small></button>`;
  $("tl").className="",
  $("tl").innerHTML=n+MINE.map((A,s)=>{
    const o=SAVE.done["4-"+s],
    a=SAVE.best["4-"+s+"-"+SAVE.bike];
    return`<button class="tr ${o?"dn":""}" data-t="${s}"><i>${s+1}</i><span>${esc(A.name)}${A.from?" <small>от "+esc(A.from)+"</small>":""}</span><small><em data-ed="${s}" title="Изменить">${IC.pencil}</em><em data-sh="${s}" title="Поделиться">${IC.share}</em><em data-del="${s}" title="Удалить">${IC.trash}</em>${a!=null?fmt(a):""}</small></button>`
  }).join("")
}
const esc=t=>String(t).replace(/`/g,"’").replace(/[&<>"']/g,e=>"&#"+e.charCodeAt(0)+";");
function renderBikes(){
  const t=(e,n)=>`<i style="display:inline-block;width:46px;height:5px;border-radius:3px;background:rgba(255,255,255,.15);vertical-align:middle;margin:0 6px 0 3px"><i style="display:block;height:100%;width:${Math.round(Math.max(.08,Math.min(1,e))*100)}%;background:${n};border-radius:3px"></i></i>`;
  $("bl").innerHTML=`<div class="coins">${IC.coin} Монеты: ${SAVE.coins|0} <small>за уровни, звёзды и сальто</small></div>`+BIKES.map((e,n)=>{
    const A=SAVE.own.includes(n),
    s=ASSETS.pack.bikes.it[n]?{s:thumbURL("bike",n)}:null,
    o=e.s,
    a=(SAVE.coins|0)>=e.p,
    i=statOf(o),
    r=i[0],
    u=i[1],
    f=i[2],
    l=o.stab/.6;
    return`<button class="bk ${n===SAVE.bike?"ac":""} ${A?"":"lk"}" data-b="${n}" style="display:flex;gap:10px;align-items:center;text-align:left">${s?`<img src="${s.s}" alt="" style="height:46px;flex:none;${A?"":"filter:grayscale(.6) brightness(.8)"}">`:""}<span style="flex:1;min-width:0"><b>${e.n}</b><small>${e.d}</small><small style="display:block;opacity:.85;font-size:10px">скорость${t(r,"#ffb347")}разгон${t(u,"#5cd65c")}наклон${t(f,"#55aaff")}${o.stab?"помощник"+t(l,"#c78bff"):""}</small></span><em style="font-style:normal;font-weight:800;white-space:nowrap">${A?n===SAVE.bike?IC.check:"":(a?IC.coin:IC.lock)+" "+e.p}</em></button>`
  }).join("")
}
function renderSet(){
  const t=SAVE.set;
  $("setl").innerHTML=[["phys","Физика",t.phys==="orig"?"Оригинал (жёсткая)":"Лёгкая"],["ghost","Призрак рекорда",t.ghost!==0?"вкл":"выкл"],["theme","Стиль",t.theme==="neon"?"Неон":"Бумага"],["sound","Звук",t.sound?"вкл":"выкл"],["d3","3D трасса",t.d3?"вкл":"выкл"],["zoom","Масштаб",Math.round(t.zoom*100)+"%"],["deco","Декорации",t.deco!==0?"вкл":"выкл"],["all","Открыть все уровни",t.all?"да":"нет"],["reset","Сбросить прогресс",""]].map(([e,n,A])=>`<button class="sr" data-k="${e}"><span>${n}</span><b>${A}</b></button>`).join("")
}
function showResults(){
  showScreen("res");
  const t=G.L,
  e=t?SAVE.lv[t.id]:null,
  n=t?e&&e[0]:SAVE.best[G.g+"-"+G.t+"-"+SAVE.bike],
  A=nextTrack();
  $("rtitle").textContent=G.bike.frontTouch?"Финиш!":"Финиш на заднем колесе!",
  $("rtime").textContent=fmt(G.time),
  $("rname").textContent=trkTitle(G.g,G.t)+" · "+BIKES[SAVE.bike].n,
  $("rstars").innerHTML=t?stars(G.stars,G.prevStars):"",
  $("rstars").style.display=t?"":"none",
  $("rgoal").innerHTML=t&&t.st?G.stars<3?`${IC.star.repeat(G.stars<2?2:3)} за ${fmt(t.st[G.stars<2?1:0])} — ещё ${((G.time-t.st[G.stars<2?1:0])/1e3).toFixed(2)} с`:"Все три звезды!":"",
  $("rbest").innerHTML=[G.newBest&&n!=null?`<b class="nb">${IC.trophy} Новый рекорд!</b>`:n!=null?"Рекорд: "+fmt(n):"",G.coins?`<b class="cn">${IC.coin} +${G.coins}</b>`:"",G.flips?"Сальто: "+G.flips:"",G.hhPaid?"Попутчик доволен":""].filter(Boolean).join("<i>·</i>"),
  $("rnext").style.display=A&&(!NET.on||NET.role!=="guest")?"":"none",
  $("rnext").querySelector("b").textContent=G.g===0?"Следующий уровень":"Следующая трасса",
  $("rboard").innerHTML=NET.on?raceBoard(!0):"";
  if(t)for(let s=G.prevStars+1;s<=G.stars;s++)sfx.star(s-G.prevStars)
}
function nextTrack(){
  return!G||G.g===5||!GROUPS[G.g]||G.t+1>=GROUPS[G.g].length?null:[G.g,G.t+1]
}
function play(t,e){
  if(NET.on&&NET.role==="host"){
    netStartRace(t,e);
    return
  }
  if(NET.on&&NET.role==="guest"){
    say("Трассу выбирает хост",2);
    return
  }
  startTrack(t,e)
}
var role="solo",
guests=[],
mpStep="none",
mpMsg="",
mpPeer=null,
hs=null;
const NET={on:!1,role:"solo",id:0,players:new Map,race:null,lastSend:0,res:[]},
COLORS=["#ffd23c","#5cff9a","#ff5c8a","#5cc8ff"],
myColor=()=>COLORS[NET.id%4];
function ghosts(){
  const t=[],
  e=performance.now()-110;
  for(const[n,A]of NET.players){
    if(n===NET.id||!A.s1||!G||A.tr!==G.g+"-"+G.t)continue;
    const s=A.s0||A.s1,
    o=A.s1,
    a=o.at-s.at,
    i=a>0?Math.max(0,Math.min(1.2,(e-s.at)/a)):1,
    r=o.v.map((l,c)=>({
      x:s.v[c].x+(l.x-s.v[c].x)*i,
      y:s.v[c].y+(l.y-s.v[c].y)*i,
      a:s.v[c].a+(l.a-s.v[c].a)*i,
      vx:0,
      vy:0
    }));
    A.wreck&&!o.cr&&(A.wreck=null);
    const u=a>0?(o.v[0].x-s.v[0].x)/PX/(a/1e3):0,
    f=a>0?(o.v[0].y-s.v[0].y)/PX/(a/1e3):0;
    t.push({
      id:n,
      v:r,
      bike:A.bike|0,
      hat:A.hat,
      top:A.top,
      lean:o.lean,
      cr:o.cr,
      name:A.name,
      col:COLORS[n%4],
      wreck:A.wreck,
      vx:u,
      vy:f
    })
  }
  return t
}
function netSend(t,e){
  if(NET.role==="host")for(const n of guests)n.peer.send(t,e);
  else mpPeer&&mpPeer.send(t,e)
}
function packView(t){
  const e=[];
  for(const n of t)e.push(n.x,n.y,n.a);
  return e
}
function unpackView(t){
  const e=[];
  for(let n=0;n<6;n++)e.push({x:t[n*3],y:t[n*3+1],a:t[n*3+2]});
  return e
}
function netSendState(t){
  if(!NET.on||!G)return;
  const e=performance.now();
  if(!t&&e-NET.lastSend<50)return;
  NET.lastSend=e;
  const n={
    t:"s",
    id:NET.id,
    tr:G.g+"-"+G.t,
    v:packView(G.cur),
    l:G.bike.lean,
    c:G.state==="crash"?1:0,
    bk:SAVE.bike,
    ht:SAVE.hat,
    tp:SAVE.top,
    tm:G.time,
    pr:Math.round(G.bike.progress()*1e3)
  };
  netSend(n,!0)
}
function netTick(t){NET.on&&G&&netSendState(!1)}function gotState(t){
  let e=NET.players.get(t.id);
  e||(e={name:"Игрок",bike:0},NET.players.set(t.id,e)),
  e.s0=e.s1,
  e.s1={v:unpackView(t.v),lean:t.l,cr:!!t.c,at:performance.now()},
  e.tr!==t.tr&&(e.s0=null),
  e.tr=t.tr,
  e.bike=t.bk,
  e.hat=t.ht,
  e.top=t.tp,
  e.tm=t.tm,
  e.pr=t.pr
}
function netFinish(t){
  if(!NET.on)return;
  const e={t:"f",id:NET.id,tr:G.g+"-"+G.t,tm:t};
  NET.role==="host"?gotFinish(e):netSend(e)
}
function gotFinish(t){
  if(!NET.race||NET.race.tr!==t.tr)return;
  const e=NET.race.res,
  n=e.find(A=>A.id===t.id);
  n?t.tm<n.tm&&(n.tm=t.tm):e.push({id:t.id,tm:t.tm}),
  e.sort((A,s)=>A.tm-s.tm),
  broadcastRoom()
}
function raceBoard(t){
  const e=[];
  for(const[n,A]of NET.players){
    const s=NET.res.find(o=>o.id===n);
    e.push({
      id:n,
      name:n===NET.id?myName()+" (ты)":A.name,
      col:COLORS[n%4],
      pr:n===NET.id&&G?G.bike.progress()*1e3:A.pr||0,
      tm:s?s.tm:null
    })
  }
  return e.sort((n,A)=>(n.tm!=null?-1e9+n.tm:-n.pr)-(A.tm!=null?-1e9+A.tm:-A.pr)),
  e.map((n,A)=>`<div class="pl"><i style="background:${n.col}">${A+1}</i><span>${esc(n.name)}</span><b>${n.tm!=null?IC.flag+" "+fmt(n.tm):t?"в пути "+Math.round(n.pr/10)+"%":Math.round(n.pr/10)+"%"}</b></div>`).join("")
}
function roomMsg(){
  return{
    t:"room",
    players:[...NET.players].map(([t,e])=>({id:t,name:e.name,bike:e.bike})),
    race:NET.race&&{tr:NET.race.tr,g:NET.race.g,t:NET.race.t},
    res:NET.race?NET.race.res:[]
  }
}
function broadcastRoom(){
  NET.role==="host"&&(NET.res=NET.race?NET.race.res:[],netSend(roomMsg()),mpRender())
}
function netStartRace(t,e){
  /* гостю всегда уходит сама трасса (g=5): списки уровней у разных версий могут не совпадать,
     а старые версии игры такой формат понимают */
  const A=GROUPS[t][e],
  n={name:A.name,pts:A.pts,biome:A.biome||"",hh:A.hh?1:0};
  GROUPS[5][0]=Object.assign({},n),
  t=5,
  e=0,
  NET.race={g:t,t:e,tr:t+"-"+e,res:[],trk:n},
  NET.res=[],
  netSend({t:"go",g:t,tr:e,trk:n}),
  broadcastRoom(),
  startTrack(t,e,{cd:3,race:!0})
}
function hostMsg(t,e){
  const n=guests.find(A=>A.peer===e);
  if(n){
    if(t.t==="hi"){
      const A=NET.players.get(n.id)||{};
      A.name=String(t.name||"Игрок").slice(0,16),
      A.bike=t.bike|0,
      NET.players.set(n.id,A),
      e.nm=A.name,
      broadcastRoom(),
      NET.race&&e.send({t:"go",g:NET.race.g,tr:NET.race.t,late:1,trk:NET.race.trk});
      return
    }
    if(t.t==="s"){
      t.id=n.id,
      gotState(t);
      for(const A of guests)A!==n&&A.peer.send(t,!0);
      return
    }
    if(t.t==="cr"){
      t.id=n.id,
      gotCrash(t);
      for(const A of guests)A!==n&&A.peer.send(t);
      return
    }
    if(t.t==="hh"){
      t.by=n.id,
      gotHH(t);
      for(const A of guests)A!==n&&A.peer.send(t);
      return
    }
    if(t.t==="f"){
      t.id=n.id,
      gotFinish(t);
      return
    }
    if(t.t==="trk"){
      gotTrack(t);
      for(const A of guests)A!==n&&A.peer.send(t);
      return
    }
  }
}
function guestMsg(t){
  if(t.t==="id"){
    NET.id=t.id,
    mpRender();
    return
  }
  if(t.t==="room"){
    const e=new Map(NET.players);
    NET.players=new Map;
    for(const n of t.players)NET.players.set(n.id,Object.assign(e.get(n.id)||{},{name:n.name,bike:n.bike}));
    NET.res=t.res||[],
    NET.race=t.race||null,
    mpRender();
    return
  }
  if(t.t==="go"){
    if(NET.res=[],t.g!==5||!t.trk||!Array.isArray(t.trk.pts)){
      toast("У хоста старая версия игры — пусть перезапустит её");
      return
    }
    GROUPS[5][0]={name:String(t.trk.name||"Трасса"),pts:t.trk.pts,biome:typeof t.trk.biome=="string"?t.trk.biome:"",hh:t.trk.hh?1:0},
    startTrack(5,0,{cd:t.late?0:3,race:!0});
    return
  }
  if(t.t==="trk"){
    gotTrack(t);
    return
  }
  if(t.t==="s"){
    gotState(t);
    return
  }
  if(t.t==="cr"){
    gotCrash(t);
    return
  }
  if(t.t==="hh"){
    gotHH(t);
    return
  }
}
function gotCrash(t){
  if(t.id===NET.id||!G||t.tr!==G.g+"-"+G.t)return;
  let e=NET.players.get(t.id);
  e&&(e.wreck=startWreck(G.T,unpackView(t.v),unpackView(t.pv),t.mode,{lean:t.l,bike:e.bike|0}),e.s1&&(e.s1.cr=!0))
}
var hostH={
  open(t){
    if(guests.length>=MAXG)return t.close();
    hs&&hs.peer===t&&(hs=null,mpStep="none",mpMsg="");
    const e=[1,2,3].find(n=>!guests.some(A=>A.id===n))||guests.length+1;
    guests.push({peer:t,id:e}),
    role="host",
    netUp("host"),
    NET.players.set(e,{name:t.nm||"Игрок",bike:0}),
    t.send({t:"id",id:e}),
    autoConnected(t,!0),
    broadcastRoom(),
    mpUI()
  },
  msg:hostMsg,
  close(t){
    const e=guests.find(n=>n.peer===t);
    e&&(guests.splice(guests.indexOf(e),1),NET.players.delete(e.id),!guests.length&&!(typeof AU<"u"&&AU.hosting)&&(role="solo",netDown()),broadcastRoom(),toast((e.peer.nm||"Игрок")+" вышел"),mpUI())
  }
},
guestH={
  open(t){
    mpPeer=t,
    role="guest",
    hs=null,
    mpStep="none",
    mpMsg="",
    netUp("guest"),
    t.send({t:"hi",name:myName(),bike:SAVE.bike}),
    autoConnected(t,!1),
    mpUI(),
    toast("Подключено! Трассу выбирает хост")
  },
  msg:guestMsg,
  close(){role==="guest"&&mpLeave("Хост отключился")}
};
function netUp(t){
  NET.on=!0,
  NET.role=t,
  t==="host"&&(NET.id=0,NET.players.set(0,{name:myName(),bike:SAVE.bike})),
  document.body.classList.add("net")
}
function netDown(){
  NET.on=!1,
  NET.role="solo",
  NET.players.clear(),
  NET.race=null,
  NET.res=[],
  document.body.classList.remove("net")
}
function mpLeave(t){
  autoClose(),
  cancelHs();
  for(const e of guests)e.peer.close();
  guests=[],
  mpPeer&&mpPeer.close(),
  mpPeer=null,
  role="solo",
  mpStep="none",
  mpMsg=t||"",
  netDown(),
  t&&toast(t),
  mpUI()
}
function toast(t){
  const e=$("toast");
  e.textContent=t,
  e.classList.add("on"),
  clearTimeout(toast.t),
  toast.t=setTimeout(()=>e.classList.remove("on"),2600)
}
var cancelHs=()=>{hs&&(hs.peer.close(),hs=null)},
stopScan=()=>{},
giveUp=t=>setTimeout(()=>{
  hs===t&&role!=="guest"&&(cancelHs(),mpStep="none",mpMsg="Не вышло соединиться: устройства должны быть в одной Wi‑Fi сети",mpUI())
},6e4);
async function hostAdd(){
  cancelHs(),
  mpStep="hostOffer",
  mpMsg="Создаю код…",
  $("mpo").value="",
  $("mpm").value="",
  mpUI();
  try{
    hs=await hostOffer(hostH),
    role==="solo"&&(role="host",netUp("host")),
    mpMsg="",
    $("mpo").value=hs.code,
    drawQR($("mpq"),hs.code)
  }catch(t){mpStep="none",mpMsg=t.message}mpUI()
}
function guestJoin(){
  cancelHs(),
  mpStep="guestScan",
  mpMsg="",
  $("mpm").value="",
  $("mpo").value="",
  mpUI()
}
async function submitCode(t){
  try{
    if(mpStep==="hostOffer"){
      const e=hs;
      await e.finish(t),
      mpMsg="Подключаем…",
      giveUp(e)
    }else if(mpStep==="guestScan"){
      const e=await guestAnswer(t,guestH);
      hs=e,
      $("mpo").value=e.code,
      drawQR($("mpq"),e.code),
      mpStep="guestAnswer",
      mpMsg="",
      giveUp(e)
    }
  }catch(e){mpMsg=e.message}mpUI()
}
function mpUI(){
  const t=role==="solo",
  e=mpStep,
  n=(o,a)=>{
    const i=$(o);
    i&&(i.style.display=a?"":"none")
  };
  $("mps").textContent=[role==="host"?"Хост · игроков "+(guests.length+1):role==="guest"?"Ты в игре друга":"Играйте вдвоём и больше — до 4 игроков",mpMsg].filter(Boolean).join(" · "),
  n("mp0",t&&e==="none"),
  n("mp1",role==="host"&&e==="none"),
  n("mpx",e!=="none");
  const A=e==="hostOffer"||e==="guestAnswer",
  s=e==="hostOffer"||e==="guestScan";
  for(const o of["mpq","mpo","mpcp"])n(o,A);
  for(const o of["mpm","mpok","mpsc"])n(o,s);
  $("mpt").textContent={
    hostOffer:"1. Дай другу сфотографировать этот QR (или отправь код). 2. Затем сфотографируй его ответный QR или вставь его код.",
    guestScan:"Сфотографируй QR хоста (QR должен занять почти весь кадр) или вставь его код.",
    guestAnswer:"Покажи этот QR хосту: он нажмёт «Сфотографировать». Ждём подключения…",
    none:""
  }[e],
  n("mpl",!t||e!=="none"),
  $("mpl").textContent=e!=="none"?"Отмена":"Выйти из игры по сети",
  mpExtra(),
  mpRender()
}
function mpRender(){
  const t=$("mproom");
  if(t){
    if(!NET.on){
      t.style.display="none";
      return
    }
    t.style.display="",
    $("mpplayers").innerHTML=[...NET.players].map(([e,n])=>`<div class="pl"><i style="background:${COLORS[e%4]}">${e+1}</i><span>${esc(e===NET.id?myName()+" (ты)":n.name)}</span><b>${BIKES[n.bike|0]?BIKES[n.bike|0].n:""}</b></div>`).join(""),
    $("mprace").textContent=NET.race?"Гонка: "+(GROUPS[NET.race.g]&&GROUPS[NET.race.g][NET.race.t]?GROUPS[NET.race.g][NET.race.t].name:""):NET.role==="host"?"Выбери трассу — все поедут её вместе":"Ждём, пока хост выберет трассу…",
    $("mppick").style.display=NET.role==="host"?"":"none"
  }
}
function wire(){
  for(const A of document.querySelectorAll("[data-ic]"))A.innerHTML=IC[A.dataset.ic]||"";
  bindPad("pgas","gas"),
  bindPad("pbrk","brake"),
  bindPad("pback","back"),
  bindPad("pfwd","fwd"),
  document.addEventListener("contextmenu",A=>{document.body.classList.contains("ingame")&&A.preventDefault()}),
  $("bplay").onclick=()=>play(0,nextLevel()),
  $("bdraw").onclick=()=>edOpen(null),
  $("btracks").onclick=()=>{pausedFrom=!1,renderTracks(),showScreen("tracks")},
  $("bbike").onclick=()=>{pausedFrom=!1,renderBikes(),showScreen("bikes")},
  $("bstyle").onclick=()=>{pausedFrom=!1,renderStyle(),showScreen("style")};
  for(const[A,s]of[["sthat","hat"],["sttop","top"]])$(A).onclick=o=>{
    const a=o.target.closest("button");
    if(!a)return;
    const i=+a.dataset.i;
    SAVE[s]=i<0?null:i,
    save(),
    renderStyle(),
    netSendState&&netSendState(!0)
  };
  $("bset").onclick=()=>{pausedFrom=!1,renderSet(),showScreen("set")},
  $("bhelp").onclick=()=>{pausedFrom=!1,showScreen("help")},
  $("bmp").onclick=()=>{
    pausedFrom=!1,
    showScreen("mp"),
    mpUI(),
    role==="solo"&&(MPT===1||MPT===5)&&autoOpen()
  };
  for(const A of document.querySelectorAll("[data-back]"))A.onclick=back;
  $("tl-tabs").onclick=A=>{
    const s=A.target.closest("button");
    s&&(tabG=+s.dataset.g,renderTracks())
  },
  $("tl").onclick=A=>{
    const s=A.target.closest("em");
    if(s){
      if(A.stopPropagation(),s.dataset.ed!=null){
        const a=+s.dataset.ed,
        i=MINE[a];
        MINE.splice(a,1),
        saveMine(),
        edOpen(i),
        ED.saved=!0,
        addMine(i)
      }else s.dataset.sh!=null?shareTrack(+s.dataset.sh):s.dataset.del!=null&&confirm("Удалить трассу «"+MINE[+s.dataset.del].name+"»?")&&(MINE.splice(+s.dataset.del,1),saveMine(),renderTracks());
      return
    }
    const o=A.target.closest("button");
    if(o){
      if(o.dataset.x==="draw"){
        edOpen(null);
        return
      }
      if(o.dataset.x==="import"){
        importTrack();
        return
      }
      o.disabled||play(tabG,+o.dataset.t)
    }
  },
  $("bl").onclick=A=>{
    const s=A.target.closest("button");
    if(!s)return;
    const o=+s.dataset.b;
    if(!SAVE.own.includes(o)){
      if((SAVE.coins|0)<BIKES[o].p){
        s.animate([{transform:"translateX(-4px)"},{transform:"translateX(4px)"},{transform:"none"}],200);
        return
      }
      if(!confirmBuy(o))return;
      SAVE.coins-=BIKES[o].p,
      SAVE.own.push(o)
    }
    SAVE.bike=o,
    save(),
    renderBikes(),
    renderMain(),
    G&&(G.bike=new Bike(G.T,bikeSpec(SAVE.bike),SAVE.set.phys!=="orig"),restart()),
    NET.on&&NET.role==="guest"&&mpPeer&&mpPeer.send({t:"hi",name:myName(),bike:SAVE.bike}),
    NET.on&&NET.role==="host"&&(NET.players.get(0).bike=SAVE.bike,broadcastRoom())
  },
  $("setl").onclick=A=>{
    const s=A.target.closest("button");
    if(!s)return;
    const o=s.dataset.k,
    a=SAVE.set;
    o==="sound"&&(a.sound=a.sound?0:1,setTimeout(sndUi)),
    o==="deco"&&(a.deco=a.deco===0?1:0),
    o==="phys"&&(a.phys=a.phys==="orig"?"easy":"orig",G&&(G.bike=new Bike(G.T,bikeSpec(SAVE.bike),a.phys!=="orig"),restart())),
    o==="theme"&&(a.theme=a.theme==="neon"?"paper":"neon"),
    o==="d3"&&(a.d3=a.d3?0:1),
    o==="zoom"&&(a.zoom={.5:.7,.7:.85,.85:1,1:1.2,1.2:1.5,1.5:.5}[a.zoom]||1),
    o==="all"&&(a.all=a.all?0:1),
    o==="ghost"&&(a.ghost=a.ghost===0?1:0,G&&G.L&&(ghostLoad(),hudStatic())),
    o==="reset"&&confirm("Стереть все рекорды, звёзды и пройденные уровни? Монеты и мотоциклы останутся.")&&(SAVE.best={},SAVE.done={},SAVE.lv={},CAMPAIGN.forEach(e=>{try{localStorage.removeItem(ghKey(e.id))}catch{}}),G&&G.L&&(ghostLoad(),hudStatic())),
    save(),
    renderSet(),
    renderMain()
  },
  $("hpause").onclick=pauseGame,
  $("hbike").onclick=()=>{pauseGame(),pausedFrom=!0,renderBikes(),showScreen("bikes")},
  cv.addEventListener("wheel",A=>{
    G&&(A.preventDefault(),setZoom(SAVE.set.zoom*Math.pow(1.0015,-A.deltaY)))
  },{passive:!1});
  const t=new Map;
  let e=0,
  n=1;
  cv.addEventListener("pointerdown",A=>{
    if(t.set(A.pointerId,[A.clientX,A.clientY]),t.size===2){
      const[s,o]=[...t.values()];
      e=Math.hypot(s[0]-o[0],s[1]-o[1]),
      n=SAVE.set.zoom
    }
  }),
  cv.addEventListener("pointermove",A=>{
    if(t.has(A.pointerId)&&(t.set(A.pointerId,[A.clientX,A.clientY]),t.size===2&&e>0)){
      const[s,o]=[...t.values()];
      setZoom(n*Math.hypot(s[0]-o[0],s[1]-o[1])/e)
    }
  });
  for(const A of["pointerup","pointercancel"])cv.addEventListener(A,s=>{t.delete(s.pointerId),t.size<2&&(e=0)});
  addEventListener("keydown",A=>{
    !G||curScreen||((A.key==="+"||A.key==="=")&&setZoom(SAVE.set.zoom*1.2),(A.key==="-"||A.key==="_")&&setZoom(SAVE.set.zoom/1.2))
  }),
  $("hrst").onclick=()=>restart(),
  $("bres").onclick=resume,
  $("brst").onclick=()=>{resume(),restart()},
  $("btr2").onclick=()=>{
    pausedFrom=!0,
    tabG=G.g===4?4:0,
    renderTracks(),
    showScreen("tracks")
  },
  $("bbk2").onclick=()=>{pausedFrom=!0,renderBikes(),showScreen("bikes")},
  $("bmp2").onclick=()=>{pausedFrom=!0,showScreen("mp"),mpUI()},
  $("bexit").onclick=toMain,
  $("rnext").onclick=()=>{
    const A=nextTrack();
    A&&play(A[0],A[1])
  },
  $("ragain").onclick=()=>{
    NET.on&&NET.role==="host"?netStartRace(G.g,G.t):(showScreen(null),restart())
  },
  $("rmenu").onclick=()=>{
    tabG=G.g===4?4:0,
    renderTracks(),
    pausedFrom=!1,
    showScreen("tracks")
  },
  $("mph").onclick=hostAdd,
  $("mpa").onclick=hostAdd,
  $("mpj").onclick=guestJoin,
  $("mpok").onclick=()=>submitCode($("mpm").value),
  $("mpsc").onclick=()=>scanQR(submitCode),
  $("mpcp").onclick=()=>{
    const A=$("mpo");
    A.select();
    try{navigator.clipboard.writeText(A.value)}catch{document.execCommand("copy")}toast("Код скопирован")
  },
  $("mpl").onclick=()=>{
    mpStep!=="none"?(cancelHs(),mpStep="none",mpMsg="",mpUI()):mpLeave("")
  },
  $("mppick").onclick=()=>{pausedFrom=!!G,renderTracks(),showScreen("tracks")},
  mpxInit(),
  renderMain()
}
function scanQRFile(t){
  const e=$("mpf");
  e.value="",
  e.onchange=()=>{
    const n=e.files&&e.files[0];
    if(!n)return;
    const A=new Image,
    s=URL.createObjectURL(n);
    A.onload=()=>{
      URL.revokeObjectURL(s);
      let o=null;
      for(const a of[1600,1e3,800,640,480]){
        const i=Math.min(1,a/Math.max(A.width,A.height)),
        r=document.createElement("canvas");
        r.width=Math.round(A.width*i),
        r.height=Math.round(A.height*i);
        const u=r.getContext("2d",{willReadFrequently:!0});
        u.drawImage(A,0,0,r.width,r.height);
        const f=u.getImageData(0,0,r.width,r.height),
        l=jsQR(f.data,r.width,r.height,{inversionAttempts:"attemptBoth"});
        if(l&&l.data&&l.data.includes("BD")){
          o=l.data;
          break
        }
      }
      o?t(o):(mpMsg="QR не найден на фото — сними ближе и ровнее",mpUI())
    },
    A.src=s
  },
  e.click()
}
wire(),
requestAnimationFrame(frame),
window.__gd={
  get G(){return G},
  K,
  NET,
  startTrack,
  restart,
  SAVE,
  GROUPS,
  get guests(){return guests},
  play
};
function netWokeUp(){}function scanQR(t){
  const e=navigator.mediaDevices;
  if(!e||!e.getUserMedia)return scanQRFile(t);
  const n=document.createElement("div");
  n.style.cssText="position:fixed;inset:0;z-index:99999;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font:600 15px system-ui,sans-serif;color:#fff;padding:16px",
  n.innerHTML='<div style="position:relative;width:min(80vw,60vh);aspect-ratio:1;border-radius:16px;overflow:hidden;background:#111"><video playsinline muted autoplay style="width:100%;height:100%;object-fit:cover"></video><div style="position:absolute;inset:12%;border:3px solid #ffd23c;border-radius:12px;box-shadow:0 0 0 999px rgba(0,0,0,.35)"></div></div><div class="qm">Наведи камеру на QR‑код друга</div><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button data-f style="padding:11px 16px;border-radius:10px;border:2px solid #fff;background:#222;color:#fff;font:inherit">Фото из галереи</button><button data-x style="padding:11px 16px;border-radius:10px;border:2px solid #fff;background:#fff;color:#000;font:inherit">Отмена</button></div>',
  document.body.appendChild(n);
  const A=n.querySelector("video"),
  s=document.createElement("canvas"),
  o=s.getContext("2d",{willReadFrequently:!0});
  let a=null,
  i=!1;
  const r=()=>{
    if(i=!0,a)for(const u of a.getTracks())u.stop();
    n.remove()
  };
  n.querySelector("[data-x]").onclick=r,
  n.querySelector("[data-f]").onclick=()=>{r(),scanQRFile(t)},
  e.getUserMedia({
    video:{facingMode:"environment"},
    audio:!1
  }).then(u=>{
    if(i){
      for(const l of u.getTracks())l.stop();
      return
    }
    a=u,
    A.srcObject=u;
    const f=()=>{
      if(!i){
        if(A.readyState>=2&&A.videoWidth){
          const l=Math.min(1,720/Math.max(A.videoWidth,A.videoHeight));
          s.width=Math.round(A.videoWidth*l),
          s.height=Math.round(A.videoHeight*l),
          o.drawImage(A,0,0,s.width,s.height);
          const c=jsQR(o.getImageData(0,0,s.width,s.height).data,s.width,s.height,{inversionAttempts:"dontInvert"});
          if(c&&c.data&&c.data.includes("BD")){
            r(),
            t(c.data);
            return
          }
        }
        setTimeout(f,120)
      }
    };
    f()
  }).catch(()=>{r(),scanQRFile(t)})
}
var NET_GRACE=3e4,
lastHidden=0;
window.__scanQR=t=>scanQR(t),
document.addEventListener("visibilitychange",()=>{document.hidden?lastHidden=performance.now():netWokeUp&&void 0});
function fileToast(t){
  let e=document.getElementById("ftoast");
  e||(e=document.createElement("div"),e.id="ftoast",e.style.cssText="position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;background:rgba(20,10,45,.95);color:#fff;border:2px solid #b07bff;border-radius:12px;padding:10px 16px;font:600 14px system-ui,sans-serif;max-width:calc(100vw - 32px);text-align:center;transition:opacity .3s",document.body.appendChild(e)),
  e.textContent=t,
  e.style.opacity=1,
  clearTimeout(fileToast.t),
  fileToast.t=setTimeout(()=>e.style.opacity=0,3200)
}
function saveTxt(t,e,n){
  const A=e+`
Не редактируйте строку ниже — это ваш прогресс.
`+JSON.stringify(n)+`
`,
  s=new Date,
  o=s.getFullYear()+"-"+String(s.getMonth()+1).padStart(2,"0")+"-"+String(s.getDate()).padStart(2,"0")+"_"+String(s.getHours()).padStart(2,"0")+String(s.getMinutes()).padStart(2,"0"),
  a=URL.createObjectURL(new Blob([A],{type:"text/plain;charset=utf-8"})),
  i=document.createElement("a");
  i.href=a,
  i.download=t+"_"+o+".txt",
  document.body.appendChild(i),
  i.click(),
  i.remove(),
  setTimeout(()=>URL.revokeObjectURL(a),4e3)
}
function loadTxt(t,e){
  const n=document.createElement("input");
  n.type="file",
  n.accept=".txt,text/plain",
  n.onchange=()=>{
    const A=n.files&&n.files[0];
    A&&A.text().then(s=>{
      if(!s.startsWith(t)){
        fileToast("Это не файл сохранения этой игры");
        return
      }
      const o=s.split(`
`).find(i=>i.trim().startsWith("{"));
      let a=null;
      try{a=JSON.parse(o)}catch{}if(!a){
        fileToast("Файл повреждён");
        return
      }
      e(a)
    })
  },
  n.click()
}
const GD_HEAD="GRAVITY DEFIED SAVE v1";
function gdSave(){
  saveTxt("gravity_save",GD_HEAD,{
    game:"gravity",
    v:1,
    best:SAVE.best,
    done:SAVE.done,
    lv:SAVE.lv,
    st:SAVE.st,
    bike:SAVE.bike,
    coins:SAVE.coins|0,
    own:SAVE.own,
    hat:SAVE.hat,
    top:SAVE.top,
    set:SAVE.set,
    at:Date.now()
  }),
  fileToast("Сохранено: пройдено уровней "+Object.keys(SAVE.lv).length+", монет "+(SAVE.coins|0))
}
function gdLoad(){
  loadTxt(GD_HEAD,t=>{
    if(t.game!=="gravity"){
      fileToast("Это сохранение другой игры");
      return
    }
    for(const e in t.best||{}){
      const n=+t.best[e];
      n>0&&(SAVE.best[e]==null||n<SAVE.best[e])&&(SAVE.best[e]=n)
    }
    for(const e in t.done||{})SAVE.done[e]=1;
    for(const e in t.lv||{}){
      const n=t.lv[e],
      A=SAVE.lv[e];
      Array.isArray(n)&&+n[0]>0&&(SAVE.lv[e]=A?[Math.min(A[0],+n[0]),Math.max(A[1]|0,n[1]|0)]:[+n[0],n[1]|0])
    }
    t.coins!=null&&(SAVE.coins=t.coins|0),
    Array.isArray(t.own)&&(SAVE.own=t.own.filter(e=>e>=0&&e<BIKES.length)),
    SAVE.own.includes(0)||SAVE.own.push(0),
    "hat"in t&&(SAVE.hat=t.hat),
    "top"in t&&(SAVE.top=t.top),
    t.bike>=0&&t.bike<BIKES.length&&SAVE.own.includes(t.bike|0)&&(SAVE.bike=t.bike|0),
    save(),
    renderMain(),
    curScreen==="tracks"&&renderTracks(),
    NET.on&&NET.role==="guest"&&mpPeer&&mpPeer.send({t:"hi",name:myName(),bike:SAVE.bike}),
    NET.on&&NET.role==="host"&&NET.players.get(0)&&(NET.players.get(0).bike=SAVE.bike,broadcastRoom()),
    G&&(G.bike=new Bike(G.T,bikeSpec(SAVE.bike),SAVE.set.phys!=="orig"),restart()),
    fileToast("Загружено: пройдено уровней "+Object.keys(SAVE.lv).length+", мотоцикл "+BIKES[SAVE.bike].n)
  })
}
$("bsave").onclick=gdSave,
$("bload").onclick=gdLoad;
const DECO_IMG=new Image;
DECO_IMG.src="data:image/webp;base64,"+ASSETS.deco;
const DM=ASSETS.decoMap;
function decoRnd(t){
  let e=t>>>0||1;
  return()=>(e^=e<<13,e>>>=0,e^=e>>17,e^=e<<5,e>>>=0,e/4294967296)
}
const BIOME={
  forest:{
    veg:["tree","tree2","tree","tree2"],
    low:["bush","bush2","bush3","rock"],
    far:["tree","tree2"],
    gap:[80,220]
  },
  park:{
    veg:["tree2","tree","bush2"],
    low:["bush","bush2","bush3"],
    far:["tree2","tree"],
    gap:[110,260],
    man:["lamp","board","banner","lamp","feather"]
  },
  desert:{
    veg:["cactus","cactus","rock2"],
    low:["rock","rock2","bush3"],
    far:["cactus","rock2","cactus"],
    gap:[120,320],
    man:["sign","arrows"]
  },
  mount:{
    veg:["rock2","tree2","rock2"],
    low:["rock","rock2","bush3"],
    far:["tree2","rock2","tree"],
    gap:[90,240],
    man:["sign"]
  }
};
function biomeOf(t){
  if(t.biome&&BIOME[t.biome])return t.biome;
  const e=t.pts,
  n=(e.length*7+(e[e.length-1][0]>>13))%4;
  return["forest","park","mount","desert"][n]
}
function decoFor(t){
  if(t.deco)return t.deco;
  const e=8192,
  n=t.pts,
  A=n[t.startI][0]/e,
  s=n[t.finI][0]/e,
  o=n[0][0]/e+4,
  a=n[n.length-1][0]/e-4,
  i=decoRnd(Math.round(A*7+s*13+n.length*31)),
  r=[],
  u=[],
  f=biomeOf(t),
  l=BIOME[f],
  c=g=>trackY(t,g*e)/e,
  d=g=>(c(g+5)-c(g-5))/10,
  p=g=>g[Math.floor(i()*g.length)],
  h=(g,y,w=1,m=1)=>{
    if(!DM[g]||y<o||y>a||m>0)return;
    const b=DM[g][2]/DM[g][3]*DM[g][4]*w/2;
    r.push({k:g,x:y,y:Math.min(c(y-b*.6),c(y),c(y+b*.6)),sc:w,layer:m,fl:i()<.5})
  };
  h("light",A+14,.8,2),
  h("board",A-70,.8,0),
  h("banner",s+70,.8,0),
  h("finflag",s+30,.8,0);
  for(let g=A+70;g<s-60;){
    if(Math.abs(d(g))<.6){
      const w=1+Math.floor(i()*3);
      for(let m=0;m<w;m++){
        const b=p(l.veg);
        h(b,g+(i()-.5)*26,.62+i()*.28,0)
      }
      for(let m=0;m<1+Math.floor(i()*3);m++)h(p(l.low),g+(i()-.5)*40,.7+i()*.4,0);
      l.man&&i()<.22&&h(p(l.man),g+40+i()*30,.75,0)
    }
    g+=l.gap[0]+i()*(l.gap[1]-l.gap[0])
  }
  for(let g=1;g<n.length-1;g++){
    const y=n[g][0]/e,
    w=(n[g+1][1]-n[g][1])/e,
    m=(n[g+1][0]-n[g][0])/e;
    m>0&&m<5&&w<-8&&y>A&&y<s&&(h("cone",y-6,.9,2),h(w<-60?"sign":"tires",y-30,.8,1),g+=3)
  }
  for(let g=n[0][0]/e/2-200;g<n[n.length-1][0]/e/2+300;g+=22+i()*60){
    const y=p(l.far);
    u.push({k:y,x:g,sc:.45+i()*.25,fl:i()<.5,dy:i()*10})
  }
  return r.sort((g,y)=>g.layer-y.layer),
  t.far=u,
  t.deco=r
}
const DECO_FAR={};
function decoFar(t){
  const e=t?"n":"p";
  if(DECO_FAR[e])return DECO_FAR[e];
  if(!DECO_IMG.complete||!DECO_IMG.naturalWidth)return null;
  const n=document.createElement("canvas");
  n.width=DECO_IMG.naturalWidth,
  n.height=DECO_IMG.naturalHeight;
  const A=n.getContext("2d");
  A.drawImage(DECO_IMG,0,0);
  const s=A.getImageData(0,0,n.width,n.height),
  o=s.data;
  for(let a=0;a<o.length;a+=4){
    const i=(o[a]*.3+o[a+1]*.55+o[a+2]*.15)/255;
    if(t)o[a]=40+i*50,
    o[a+1]=22+i*30,
    o[a+2]=70+i*60;
    else{
      const r=200+i*40;
      o[a]=r-6,
      o[a+1]=r-4,
      o[a+2]=r
    }
  }
  return A.putImageData(s,0,0),
  DECO_FAR[e]=n
}
function drawDecoItem(t,e,n,A,s,o,a){
  a?(ctx.save(),ctx.translate(n+s/2,0),ctx.scale(-1,1),ctx.drawImage(t,e[0],e[1],e[2],e[3],-s/2,A,s,o),ctx.restore()):ctx.drawImage(t,e[0],e[1],e[2],e[3],n,A,s,o)
}
function drawDecoFar(t){
  const e=(decoFor(t),t.far),
  n=SAVE.set.theme==="neon",
  A=decoFar(n);
  if(!A||!e)return;
  const s=camX*.5,
  o=W/S/2+60,
  a=8192;
  ctx.save(),
  ctx.globalAlpha=n?.7:.55;
  for(const i of e){
    if(i.x<s-o||i.x>s+o)continue;
    const r=DM[i.k],
    u=r[4]*i.sc,
    f=r[2]/r[3]*u,
    l=trackY(t,i.x*2*a)/a*.5+6-i.dy,
    c=i.x-s-f/2,
    d=camY*.5-l-u;
    drawDecoItem(A,r,c,d,f,u,i.fl)
  }
  ctx.restore()
}
function drawDeco(t,e){
  if(!DECO_IMG.complete||!DECO_IMG.naturalWidth)return;
  const n=decoFor(t),
  A=camX-W/S/2-80,
  s=camX+W/S/2+80,
  o=SAVE.set.theme==="neon";
  ctx.save(),
  o&&(ctx.globalAlpha=.85);
  for(const a of n){
    if(a.x<A||a.x>s)continue;
    let i=a.x,
    r=a.y+8.6;
    const u=e*(a.layer===0?.95:a.layer===1?.6:.15);
    if(u){
      const d=camX-i,
      p=camY+400-r,
      h=Math.hypot(d,p)||1;
      i+=d/h*u,
      r+=p/h*u
    }
    const f=DM[a.k],
    l=f[4]*a.sc,
    c=f[2]/f[3]*l;
    drawDecoItem(DECO_IMG,f,sx(i)-c/2,sy(r)-l+.5,c,l,a.fl)
  }
  ctx.restore()
}
function renderStyle(){
  for(const[t,e,n]of[["sthat","hat","Обычная"],["sttop","top","Обычная"]]){
    const A=e==="hat"?HATS:ASSETS.pack.wear.top,
    s=SAVE[e]==null?-1:SAVE[e];
    $(t).innerHTML=`<button data-i="-1" class="${s<0?"ac":""}">${n}</button>`+A.map((o,a)=>`<button data-i="${a}" class="${a===s?"ac":""}"><img src="${e==="hat"?hatThumb(a):thumbURL("top",a)}" alt=""></button>`).join("")
  }
  stylePreview()
}
function stylePreview(){
  const t=$("stpv"),
  e=t.getContext("2d"),
  n=[ctx,camX,camY],
  A=new Bike(buildTrack({pts:[[0,0],[100,0],[200,0],[300,0],[2e3,0]]}),SAVE.bike,!0);
  for(let i=0;i<40;i++)A.step();
  A.snap();
  const s=A.view,
  o=s[0].x/PX,
  a=s[0].y/PX;
  ctx=e,
  camX=o,
  camY=a,
  e.setTransform(1,0,0,1,0,0),
  e.clearRect(0,0,t.width,t.height),
  e.setTransform(3.3,0,0,3.3,t.width/2,t.height*.5),
  camY=a+17;
  try{
    drawBikeAndRider(s,{lean:32768,col:"#e8412c",hat:SAVE.hat,top:SAVE.top,bike:SAVE.bike})
  }catch(i){console.error(i)}[ctx,camX,camY]=n
}
function confirmBuy(t){
  const e=$("bl").querySelector('[data-b="'+t+'"]');
  if(e&&e.dataset.sure)return!0;
  if(e){
    e.dataset.sure=1;
    const n=e.querySelector("em");
    n&&(n.textContent="Купить за "+BIKES[t].p+" монет?")
  }
  return!1
}
function sndUi(){
  const t=!!SAVE.set.sound,
  e=$("hsnd");
  e&&(e.innerHTML=t?IC.snd:IC.mute,e.setAttribute("aria-label",t?"Выключить звук":"Включить звук"));
  for(const n of document.querySelectorAll("[data-snd]"))n.querySelector(".ic").innerHTML=t?IC.snd:IC.mute,
  n.querySelector("b").textContent=t?"Звук: вкл":"Звук: выкл",
  n.querySelector("small").textContent=t?"нажми, чтобы выключить":"нажми, чтобы включить"
}
function toggleSound(){
  SAVE.set.sound=SAVE.set.sound?0:1,
  save(),
  sndUi();
  try{SAVE.set.sound&&sfx.unlock(),sfx.upd&&sfx.upd()}catch{}curScreen==="set"&&renderSet()
}
for(const t of["hsnd","bsnd","bsnd2"]){
  const e=$(t);
  e&&(e.addEventListener("pointerdown",n=>n.stopPropagation()),e.addEventListener("click",n=>{n.stopPropagation(),toggleSound(),e.blur()}))
}
addEventListener("keydown",t=>{
  t.code==="KeyM"&&!(t.target&&/INPUT|TEXTAREA/.test(t.target.tagName))&&toggleSound()
}),
sndUi();
const HITCH_PAY=150;
function hitchFor(t,e,n){
  /* попутчик — только там, где он задан в уровне (hh); в сетевой гонке хост передаёт этот флаг вместе с трассой */
  const L=GROUPS[e]&&GROUPS[e][n];
  if(!L||!L.hh)return null;
  const A=8192,
  s=t.pts,
  o=s[t.startI][0]/A,
  a=s[t.finI][0]/A,
  i=f=>trackY(t,f*A)/A;
  let r=null,
  u=1e9;
  for(let f=o+(a-o)*.25;f<o+(a-o)*.6;f+=6){
    let l=0;
    for(let c=-30;c<=30;c+=6)l+=Math.abs(i(f+c+3)-i(f+c-3));
    l<u&&(u=l,r=f)
  }
  return r==null||u>12?null:{x:r,y:i(r),on:!1,gone:!1,hat:(e*5+n*3)%HATS.length,t:0}
}
function hitchTick(t){
  const e=G.hh;
  if(!e||e.gone)return;
  if(e.on){
    if(t===3||t===5)if(e.on=!1,NET.on){
      const a=G.cur[0].x/PX,
      i=trackY(G.T,a*8192)/8192;
      e.lying={x:a,y:i},
      e.taken=null,
      netSend({t:"hh",tr:G.g+"-"+G.t,st:"drop",x:a,y:i,by:NET.id}),
      say("Попутчик остался лежать — его может подобрать другой",2)
    }else e.gone=!0,
    say("Попутчик сбежал!",1.6);
    return
  }
  if(e.taken!=null||e.lying)return;
  const n=G.cur,
  A=Math.max(n[1].x,n[2].x)/PX/2*2/2,
  s=(n[1].x+n[2].x)/2/PX,
  o=Math.abs(n[0].x-G.prev[0].x)/PX/(STEP_MS/1e3);
  if(Math.abs(s-e.x)<22&&Math.abs(n[0].y/PX-e.y)<40)if(o<110&&G.state==="ride"){
    hitchTake(),
    say("Попутчик сел! Довези до финиша: +"+HITCH_PAY,2.2);
    try{sfx.beep(!0)}catch{}
  }else e.warned||(e.warned=1,say("Притормози, чтобы подобрать попутчика",1.6));
  else s>e.x+40&&(e.warned=0)
}
function drawHitcher(t){
  const e=performance.now()/1e3,
  n=INK(),
  A=t.x+4,
  s=t.y+8;
  ctx.save(),
  ctx.lineCap=ctx.lineJoin="round";
  const o=[A,s+9],
  a=[A,s+17],
  i=[A,s+21.5];
  seg(o,[A-2.2,s+.5],n,2),
  seg(o,[A+2.2,s+.5],n,2),
  seg(o,a,n,3.6),
  seg(o,a,"#e8a33a",2.4);
  const r=Math.sin(e*7)*.6,
  u=[A-4.5,s+21.5],
  f=[u[0]+Math.sin(r)*4.2,u[1]+Math.cos(r)*5];
  seg(a,u,n,1.8),
  seg(u,f,n,1.6),
  seg(a,u,"#e8a33a",.9),
  ctx.fillStyle=n,
  ctx.beginPath(),
  ctx.arc(sx(f[0]),sy(f[1]),.9,0,6.283),
  ctx.fill();
  const l=[A+6.5,s+15.5];
  seg(a,l,n,1.8),
  seg(a,l,"#e8a33a",.9),
  seg(l,[l[0]+.2,l[1]+1.8],n,.9),
  ctx.save(),
  ctx.translate(sx(i[0]),sy(i[1])),
  ctx.scale(-1,1),
  drawHead(ctx,t.hat,n,!1),
  ctx.restore(),
  ctx.fillStyle="#e9d3a6",
  ctx.strokeStyle=n,
  ctx.lineWidth=.6,
  seg([A-12,s+4],[A-12,s],n,.8),
  ctx.fillStyle="#e9d3a6",
  ctx.fillRect(sx(A-19),sy(s+9.5),14,5.5),
  ctx.strokeRect(sx(A-19),sy(s+9.5),14,5.5),
  ctx.fillStyle=n,
  ctx.font="bold 2.3px sans-serif",
  ctx.textAlign="center",
  ctx.fillText("ПОДВЕЗИ!",sx(A-12),sy(s+6)),
  ctx.restore()
}
function drawPassenger(t,e){
  const n=bikeGeo(t,e,SAVE.bike),
  A=riderPose(n),
  s=INK(),
  o=A.fw,
  a=A.up,
  i=(h,g,y)=>[h[0]+o[0]*g+a[0]*y,h[1]+o[1]*g+a[1]*y],
  r=i(A.hip,-5.4,.3),
  u=i(r,-.8,7.6),
  f=i(u,.5,4.4),
  l=i(r,3.2,-4),
  c=i(l,-1.2,-4.4),
  d=i(A.sh,-1.6,-1.2);
  ctx.save(),
  ctx.lineCap=ctx.lineJoin="round",
  limbs([[r,l,3],[l,c,2.6]],"#4a4e5c"),
  limbs([[r,u,4.2]],"#e8a33a"),
  limbs([[u,d,2.1]],"#e8a33a");
  const p=Math.atan2(n.ny,n.nx)-Math.PI/2;
  ctx.save(),
  ctx.translate(sx(f[0]),sy(f[1])),
  ctx.rotate(-p),
  drawHead(ctx,G.hh.hat,s,!1),
  ctx.restore(),
  ctx.restore()
}
function hitchTake(){
  const t=G.hh;
  t.on=!0,
  t.lying=null,
  t.taken=null,
  NET.on&&netSend({t:"hh",tr:G.g+"-"+G.t,st:"on",by:NET.id})
}
function gotHH(t){
  if(!G||!G.hh||t.tr!==G.g+"-"+G.t||t.by===NET.id)return;
  const e=NET.players.get(t.by);
  if(e&&(e.hh=t.st==="on"?1:0),t.st==="on"){
    if(G.hh.on)return;
    G.hh.taken=t.by,
    G.hh.lying=null
  }
  t.st==="drop"&&(G.hh.taken=null,G.hh.lying={x:+t.x,y:+t.y})
}
function drawLyingHitcher(t){
  const e=INK(),
  n=t.lying.x,
  A=t.lying.y+8.8,
  s=performance.now()/1e3;
  ctx.save(),
  ctx.lineCap=ctx.lineJoin="round";
  const o=[n+3,A+1.2],
  a=[n-5,A+1.4];
  seg(o,[n+9,A+.8],e,2),
  seg(o,[n+8,A+3.2],e,2),
  seg(o,a,e,3.6),
  seg(o,a,"#e8a33a",2.4);
  const i=Math.sin(s*6)*.5,
  r=[a[0]+1+Math.sin(i)*2,a[1]+6];
  seg(a,r,e,1.6),
  seg(a,r,"#e8a33a",.8),
  ctx.save(),
  ctx.translate(sx(n-9),sy(A+2.6)),
  ctx.rotate(-Math.PI/2),
  drawHead(ctx,t.hat,e,!1),
  ctx.restore(),
  ctx.restore()
}
let hhBtn=null;
function hitchUi(){
  const t=G&&G.hh;
  let e=!1;
  if(t&&t.lying&&!t.on&&t.taken==null&&G.state==="ride"&&!curScreen){
    const n=G.cur,
    A=(n[1].x+n[2].x)/2/PX,
    s=Math.abs(n[0].x-G.prev[0].x)/PX/(STEP_MS/1e3);
    e=Math.abs(A-t.lying.x)<34&&s<140
  }
  hhBtn||(hhBtn=document.createElement("button"),hhBtn.textContent="Подобрать попутчика",hhBtn.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom) + 120px);z-index:7;padding:12px 18px;border-radius:14px;border:2px solid #1b1b1f;background:#ffd23c;color:#1b1b1f;font:800 16px system-ui,sans-serif;display:none;touch-action:manipulation",hhBtn.addEventListener("pointerdown",n=>{
    n.stopPropagation(),
    n.preventDefault(),
    G&&G.hh&&G.hh.lying&&(hitchTake(),say("Попутчик снова в пути! +"+HITCH_PAY+" на финише",2))
  }),document.body.appendChild(hhBtn)),
  hhBtn.style.display=e?"":"none"
}
addEventListener("keydown",t=>{
  t.code==="KeyE"&&G&&G.hh&&G.hh.lying&&hhBtn&&hhBtn.style.display!=="none"&&(hitchTake(),say("Попутчик снова в пути!",1.6))
});
const THEMES={
  paper:{
    bg:"#fbf9f2",
    grid:"rgba(90,140,220,.13)",
    margin:"rgba(230,90,90,.28)",
    ink:"#1b1b1f",
    ground:"rgba(27,27,31,.05)",
    hatch:"rgba(27,27,31,.16)",
    strip:"rgba(27,27,31,.045)",
    stripLn:"rgba(27,27,31,.25)",
    rim:"#8a8a93",
    dust:"rgba(60,50,40,.35)",
    name:"#1b1b1f"
  },
  neon:{
    bg:null,
    ink:"#5dff7a",
    ground:null,
    rim:"#9a9ab0",
    dust:"rgba(220,190,255,.5)",
    name:"#fff"
  }
},
theme=()=>THEMES[SAVE.set.theme==="neon"?"neon":"paper"],
INK=()=>SAVE.set.theme==="neon"?"#0b0614":"#1b1b1f";
/* бумага в клетку: заливка цветом и тонкие полосы клеток (раньше — узор с дробным масштабом на весь экран) */
function drawPaper(){
  const t=theme();
  ctx.setTransform(1,0,0,1,0,0),
  ctx.fillStyle=t.bg,
  ctx.fillRect(0,0,cv.width,cv.height);
  const e=16*S*DPR;
  if(e<6)return;
  const n=((W*DPR/2-camX*S*DPR)%e+e)%e,
  A=((H*DPR*.52+camY*S*DPR)%e+e)%e,
  s=Math.max(1,Math.round(DPR*.8));
  ctx.fillStyle=t.grid;
  for(let o=n;o<cv.width;o+=e)ctx.fillRect(Math.round(o),0,s,cv.height);
  for(let o=A;o<cv.height;o+=e)ctx.fillRect(0,Math.round(o),cv.width,s)
}
/* земля под трассой: оттенок и штриховка в одной плитке, плитка в пикселях экрана (без пересчёта при заливке) */
let hatchPat=null,
hatchKey="";
function groundPattern(t,e,n){
  const A=Math.max(6,Math.round(5*n)),
  s=t+e+A;
  if(hatchPat&&hatchKey===s)return hatchPat;
  const o=document.createElement("canvas");
  o.width=o.height=A;
  const a=o.getContext("2d");
  a.fillStyle=t,
  a.fillRect(0,0,A,A),
  a.strokeStyle=e,
  a.lineWidth=Math.max(1,.35*n),
  a.beginPath();
  for(const i of[-A,0,A])a.moveTo(i,A),
  a.lineTo(i+A,0);
  return a.stroke(),
  hatchPat=ctx.createPattern(o,"repeat"),
  hatchKey=s,
  hatchPat
}
const wob=(t,e)=>Math.sin(t*.37+e)*.18+Math.sin(t*.11+e*2)*.12;
function drawTrackPaper(t){
  const e=theme(),
  n=t.pts,
  A=camX-W/S/2-40,
  s=camX+W/S/2+40,
  o=camY-H/S-20;
  let a=0;
  for(;a<n.length-1&&n[a+1][0]/8192<A;)a++;
  let i=a;
  for(;i<n.length-1&&n[i][0]/8192<s;)i++;
  const r=[];
  for(let f=a;f<=i;f++)r.push([n[f][0]/8192,n[f][1]/8192+8]);
  if(r.length<2)return;
  ctx.beginPath(),
  ctx.moveTo(sx(r[0][0]),sy(o));
  for(const[f,l]of r)ctx.lineTo(sx(f),sy(l));
  ctx.lineTo(sx(r[r.length-1][0]),sy(o)),
  ctx.closePath();
  const f=S*DPR,
  u=groundPattern(e.ground,e.hatch,f),
  l=Math.max(6,Math.round(5*f)),
  c=Math.round(((W*DPR/2-camX*f)%l+l)%l),
  d=Math.round(((H*DPR*.52+camY*f)%l+l)%l);
  try{u.setTransform(new DOMMatrix([1/f,0,0,1/f,(c-W*DPR/2)/f,(d-H*DPR*.52)/f]))}catch{}
  if(ctx.fillStyle=u,ctx.fill(),SAVE.set.d3){
    const f=camX,
    l=camY+400,
    c=22,
    d=r.map(([p,h])=>{
      const g=f-p,
      y=l-h,
      w=Math.hypot(g,y)||1;
      return[p+g/w*c,h+y/w*c]
    });
    ctx.fillStyle=e.strip,
    ctx.beginPath();
    for(let p=0;p<r.length;p++)p?ctx.lineTo(sx(r[p][0]),sy(r[p][1])):ctx.moveTo(sx(r[p][0]),sy(r[p][1]));
    for(let p=d.length-1;p>=0;p--)ctx.lineTo(sx(d[p][0]),sy(d[p][1]));
    ctx.closePath(),
    ctx.fill(),
    ctx.strokeStyle=e.stripLn,
    ctx.lineWidth=.45,
    ctx.beginPath();
    for(let p=0;p<d.length;p++)line(r[p][0],r[p][1],d[p][0],d[p][1]);
    for(let p=0;p<d.length-1;p++)line(d[p][0],d[p][1],d[p+1][0],d[p+1][1]);
    ctx.stroke()
  }
  ctx.strokeStyle=e.ink,
  ctx.lineCap="round",
  ctx.lineJoin="round";
  for(const[f,l,c]of[[1.5,0,1],[.6,3,.55]]){
    ctx.globalAlpha=c,
    ctx.lineWidth=f,
    ctx.beginPath();
    for(let d=0;d<r.length-1;d++){
      const[p,h]=r[d],
      [g,y]=r[d+1],
      w=Math.max(1,Math.ceil(Math.hypot(g-p,y-h)/6));
      for(let m=0;m<=w;m++){
        const b=p+(g-p)*m/w,
        B=h+(y-h)*m/w+wob(b,l);
        d===0&&m===0?ctx.moveTo(sx(b),sy(B)):ctx.lineTo(sx(b),sy(B))
      }
    }
    ctx.stroke()
  }
  ctx.globalAlpha=1,
  drawCps(t,A,s);
  for(const[f,l]of[[t.startI,0],[t.finI,1]]){
    const c=n[f][0]/8192,
    d=n[f][1]/8192+8;
    c<A||c>s||drawFlag(c,d,l)
  }
}
function drawFlag(t,e,n){
  const A=theme(),
  s=Math.sin(NOW/180+t)*1.2;
  ctx.strokeStyle=A.ink,
  ctx.lineWidth=.9,
  ctx.beginPath(),
  line(t,e,t,e+30),
  ctx.stroke();
  const o=13,
  a=8,
  i=e+30,
  r=(d,p)=>[t+d*o,i-p*a+Math.sin(d*3+NOW/160)*1.1*d+s*d*.3];
  /* n: 0 старт (зелёный), 1 финиш (клетчатый), 2 чекпоинт впереди (жёлтый), 3 пройденный чекпоинт (синий) */
  if(n===1)for(let d=0;d<4;d++)for(let p=0;p<2;p++){
    const h=r(d/4,p/2),
    g=r((d+1)/4,p/2),
    y=r((d+1)/4,(p+1)/2),
    w=r(d/4,(p+1)/2);
    ctx.fillStyle=(d+p)%2?"#fff":A.ink,
    ctx.beginPath(),
    ctx.moveTo(sx(h[0]),sy(h[1])),
    ctx.lineTo(sx(g[0]),sy(g[1])),
    ctx.lineTo(sx(y[0]),sy(y[1])),
    ctx.lineTo(sx(w[0]),sy(w[1])),
    ctx.fill()
  }else{
    const d=r(0,0),
    p=r(1,0),
    h=r(1,1),
    g=r(0,1);
    ctx.fillStyle=n===2?"#ffc21a":n===3?"#2fa8ff":"#3fbf5a",
    ctx.beginPath(),
    ctx.moveTo(sx(d[0]),sy(d[1])),
    ctx.lineTo(sx(p[0]),sy(p[1])),
    ctx.lineTo(sx(h[0]),sy(h[1])),
    ctx.lineTo(sx(g[0]),sy(g[1])),
    ctx.fill()
  }
  const u=r(0,0),
  f=r(1,0),
  l=r(1,1),
  c=r(0,1);
  ctx.strokeStyle=A.ink,
  ctx.lineWidth=.6,
  ctx.beginPath(),
  ctx.moveTo(sx(u[0]),sy(u[1])),
  ctx.lineTo(sx(f[0]),sy(f[1])),
  ctx.lineTo(sx(l[0]),sy(l[1])),
  ctx.lineTo(sx(c[0]),sy(c[1])),
  ctx.closePath(),
  ctx.stroke()
}
function bikeGeo(t,e,k){
  const n=w=>[w.x/PX,w.y/PX];
  let A=t[3].x-t[4].x,
  s=t[3].y-t[4].y;
  const o=Math.hypot(A,s)||1;
  return A/=o,
  s/=o,
  {ux:A,uy:s,nx:-s,ny:A,C:n(t[0]),R:n(t[2]),F:n(t[1]),A:n(t[3]),B:n(t[4]),Hd:n(t[5]),lean:e==null?32768:e,bk:k|0}
}
const add=(t,e,n)=>[t[0]+e,t[1]+n],
mid=(t,e,n=.5)=>[t[0]+(e[0]-t[0])*n,t[1]+(e[1]-t[1])*n];
function poly(t,e,n,A){
  ctx.beginPath(),
  t.forEach((s,o)=>o?ctx.lineTo(sx(s[0]),sy(s[1])):ctx.moveTo(sx(s[0]),sy(s[1]))),
  ctx.closePath(),
  e&&(ctx.fillStyle=e,ctx.fill()),
  n&&(ctx.strokeStyle=n,ctx.lineWidth=A||.8,ctx.stroke())
}
function seg(t,e,n,A){
  ctx.strokeStyle=n,
  ctx.lineWidth=A,
  ctx.beginPath(),
  line(t[0],t[1],e[0],e[1]),
  ctx.stroke()
}
function wheel(t,e,n,A,s=1){
  const o=6.6*s;
  ctx.lineWidth=2.3*s,
  ctx.strokeStyle=n,
  ctx.beginPath(),
  ctx.arc(sx(t[0]),sy(t[1]),o,0,6.283),
  ctx.stroke(),
  ctx.lineWidth=.5,
  ctx.strokeStyle=SAVE.set.theme==="neon"?"#3a3a48":"#fbf9f2",
  ctx.beginPath();
  for(let a=0;a<10;a++){
    const i=e+a*.628;
    ctx.moveTo(sx(t[0]+Math.cos(i)*(o-.6)),sy(t[1]+Math.sin(i)*(o-.6))),
    ctx.lineTo(sx(t[0]+Math.cos(i+.18)*(o+.5)),sy(t[1]+Math.sin(i+.18)*(o+.5)))
  }
  ctx.stroke(),
  ctx.lineWidth=.6,
  ctx.strokeStyle=A,
  ctx.beginPath(),
  ctx.arc(sx(t[0]),sy(t[1]),o-1.9,0,6.283),
  ctx.stroke(),
  ctx.lineWidth=.4,
  ctx.beginPath();
  for(let a=0;a<6;a++){
    const i=e+a*1.047;
    line(t[0],t[1],t[0]+Math.cos(i)*(o-1.9),t[1]+Math.sin(i)*(o-1.9))
  }
  ctx.stroke(),
  ctx.fillStyle=n,
  ctx.beginPath(),
  ctx.arc(sx(t[0]),sy(t[1]),1.1*s,0,6.283),
  ctx.fill()
}
function drawBikeVec(t,e){
  const n=theme(),
  A=INK(),
  s=e.bike==null?1:e.bike,
  o=e.bike!=null&&typeof BIKES<"u"&&BIKES[s]?BIKES[s].c:e.col||"#e8412c",
  {ux:a,uy:i,nx:r,ny:u,C:f,R:l,F:c,A:d,B:p}=t,
  h=(k,P,Q)=>[k[0]+a*P+r*Q,k[1]+i*P+u*Q],
  g="#e8b93a",
  y=s===3?g:s===2?"#c9c9d2":n.rim,
  w=h(f,-2.5,-.5);
  if(e.noRear||wheel(l,e.ar||0,A,y,s===0?.88:s===3?1.06:1),e.noFront||wheel(c,e.af||0,A,y,s===0?.88:1),e.noRear||(seg(l,w,A,1.6),seg(add(l,r*.6,u*.6),add(w,r*.6,u*.6),"#777",.5)),!e.noFront){
    const k=h(d,1,1.2);
    seg(k,c,A,1.5),
    seg(add(k,-a*.9,-i*.9),add(c,-a*.9,-i*.9),"#9a9aa5",.7);
    const P=Math.atan2(c[1]-k[1],c[0]-k[0]);
    ctx.strokeStyle=o,
    ctx.lineWidth=1.3,
    ctx.beginPath(),
    ctx.arc(sx(c[0]),sy(c[1]),8.6,-(P+Math.PI+.95),-(P+Math.PI-.55)),
    ctx.stroke(),
    seg(k,h(k,-2.4,2.2),A,1.1),
    seg(h(k,-2.4,2.2),h(k,-3.6,2.4),A,1.5)
  }
  const m=s===3?"#d8d8e2":"#8d8d96",
  b=s===0?.9:1.4;
  if(seg(h(f,2.5,-2.2),h(f,-6,-1.6),m,b),seg(h(f,-6,-1.6),h(l,1,1.6),m,b+.2),s>=2&&(seg(h(f,2,-.6),h(f,-6.5,.2),m,1.1),seg(h(f,-6.5,.2),h(l,.5,3.4),m,1.2)),s===3&&e.gas){
    const k=h(l,.5,3.4),
    P=2.5+Math.random()*2.5;
    ctx.fillStyle="rgba(255,140,40,.85)",
    ctx.beginPath(),
    ctx.arc(sx(k[0]-a*P*.6),sy(k[1]-i*P*.6),1.2+Math.random(),0,6.283),
    ctx.fill(),
    ctx.fillStyle="rgba(90,170,255,.8)",
    ctx.beginPath(),
    ctx.arc(sx(k[0]-a*.8),sy(k[1]-i*.8),.8,0,6.283),
    ctx.fill()
  }
  const B=s===0?.75:s===3?1.2:1;
  poly([h(f,-3.2*B,-3.4*B),h(f,3.4*B,-3.4*B),h(f,4*B,.8),h(f,-3.2*B,1.2)],s===3?"#2a2a30":"#55555f",A,.7),
  s===3&&seg(h(f,-2.6,-2.2),h(f,3,-2.2),g,.9),
  seg(h(f,-2.2,-1.2),h(f,2.8,-1.2),"#8d8d96",.5);
  const C=[h(d,-.5,.2),h(d,-1.2,2.4),h(mid(d,p),0,2.6),h(mid(d,p),.5,.2)],
  x=[h(mid(d,p),.4,2.2),h(p,-1.5,1.6),h(p,-2.6,.6),h(mid(d,p),.4,.6)];
  if(seg(h(d,-.5,.2),h(f,2.2,.5),A,1.3),seg(h(p,-1,.4),w,A,1.1),poly(C,o,A,.8),s===2&&seg(h(d,-.9,1.4),h(mid(d,p),.2,1.6),"#fff",.7),s===3&&seg(h(d,-.9,1.4),h(mid(d,p),.2,1.6),g,.8),s===0&&poly([h(p,-1.2,1.4),h(p,1.6,1.6),h(p,1.8,.4),h(p,-1,.4)],"#b07a3a",A,.5),poly(x,s===3?"#7a1f1f":"#2a2a30",A,.7),s===3&&(poly([h(d,.4,.6),h(d,3.6,.2),h(d,3.2,3.6),h(d,1,4.4)],o,A,.7),poly([h(d,1,4.4),h(d,3.2,3.6),h(d,2,6.4)],"rgba(170,220,255,.65)",A,.5)),!e.noRear){
    ctx.strokeStyle=o,
    ctx.lineWidth=1.2;
    const k=Math.atan2(p[1]-l[1],p[0]-l[0]);
    ctx.beginPath(),
    ctx.arc(sx(l[0]),sy(l[1]),8.4,-(k+.9),-(k-.6)),
    ctx.stroke()
  }
  poly([h(d,.6,1.6),h(d,2.4,1),h(d,2.2,-.8),h(d,.4,-.4)],"#fff",A,.5)
}
/* Гонщик. Поза строится от мотоцикла: таз на сиденье, ступня на подножке, кисть на руле (точки сняты
   со спрайта каждого мотоцикла, px спрайта: сиденье x,y, подножка x,y, руль x,y), колени и локти — по IK.
   Шлем — чуть выше физической точки головы H[5] (по ней считается удар головой). */
const SEAT=[[55,21,70,66,110,6],[55,22,74,66,104,5],[70,25,78,72,104,4],[55,25,72,74,102,5],[58,31,74,70,102,5],[66,26,76,74,104,5],[56,31,74,74,108,6],[62,27,80,76,120,6],[66,30,78,78,108,6],[58,42,86,70,80,5],[58,30,76,72,102,5],[70,24,82,76,104,5],[62,42,88,74,98,6],[78,50,92,92,116,24],[70,30,80,72,110,16],[64,30,78,76,124,15],[62,68,104,98,92,8],[68,30,80,76,124,12],[68,32,84,80,124,22],[66,24,80,58,118,14]],
LIMB={th:8.2,sh:8,ua:5.6,fa:5.4};
/* два звена от A к цели B (длины a, b), s=+1 — сгиб против часовой стрелки; если не дотягивается — звенья тянутся */
function ik2(A,B,a,b,s){
  const dx=B[0]-A[0],
  dy=B[1]-A[1],
  d=Math.hypot(dx,dy)||1e-6;
  if(d>a+b-.05){
    const k=d/(a+b-.05);
    a*=k,
    b*=k
  }
  const c=Math.max(-1,Math.min(1,(a*a+d*d-b*b)/(2*a*d))),
  q=Math.acos(c)*s,
  ux=dx/d,
  uy=dy/d,
  cs=Math.cos(q),
  sn=Math.sin(q);
  return[A[0]+(ux*cs-uy*sn)*a,A[1]+(ux*sn+uy*cs)*a]
}
function riderPose(t){
  const R=t.R,
  F=t.F,
  bk=t.bk|0,
  sp=bikeSprite(bk),
  a=SEAT[bk]||SEAT[0];
  let ux=F[0]-R[0],
  uy=F[1]-R[1];
  const wb=Math.hypot(ux,uy)||1;
  ux/=wb,
  uy/=wb;
  const nx=t.nx,
  ny=t.ny,
  det=ux*ny-uy*nx||1,
  f=sp?wb/(Math.hypot(sp.rw[0]-sp.lw[0],sp.rw[1]-sp.lw[1])||1):.241,
  l=sp?7.9/sp.r:.263,
  lx=sp?sp.lw[0]:29.6,
  ly=sp?sp.lw[1]:73.8,
  L=(x,y)=>[(x-lx)*f,(ly-y)*l],
  W=p=>[R[0]+ux*p[0]+nx*p[1],R[1]+uy*p[0]+ny*p[1]],
  dx=t.Hd[0]-R[0],
  dy=t.Hd[1]-R[1],
  hd=[(dx*ny-dy*nx)/det,(ux*dy-uy*dx)/det],
  k=((t.lean==null?32768:t.lean)-32768)/32768,
  S=L(a[0],a[1]),
  P=L(a[2],a[3]),
  Gp=L(a[4],a[5]),
  hip=[S[0]-1.4+k*1.8,S[1]+1.3+Math.max(0,k)*1.5],
  head=[hd[0]-.3,hd[1]+2.3],
  ex=head[0]-hip[0],
  ey=head[1]-hip[1],
  el=Math.hypot(ex,ey)||1,
  mx=ex/el*.45,
  my=ey/el*.45+.62,
  ml=Math.hypot(mx,my)||1,
  sh=[head[0]-mx/ml*3.4,head[1]-my/ml*3.4],
  knee=ik2(hip,P,LIMB.th,LIMB.sh,1),
  elbow=ik2(sh,Gp,LIMB.ua,LIMB.fa,-1);
  return{hip:W(hip),knee:W(knee),foot:W(P),sh:W(sh),elbow:W(elbow),hand:W(Gp),head:W(head),fw:[ux,uy],up:[nx,ny]}
}
/* звено с контуром: сначала все контуры, потом заливки — без швов на суставах */
function limbs(t,e,n){
  const A=INK();
  for(const[s,o,a]of t)seg(s,o,A,a+1.2);
  for(const[s,o,a]of t)seg(s,o,e,a);
  n&&seg(t[0][0],t[0][0],e,t[0][2])
}
function drawRider(t,e){
  const n=INK(),
  A=e.col||"#e8412c",
  s=e.top!=null?wearImg("top",e.top):null,
  o=e.hat!=null&&e.hat>=0&&e.hat<HATS.length?e.hat:null,
  a=s?s.c:e.jacket||"#2f6fe0",
  {foot:i,knee:r,hip:u,sh:f,hand:l,head:c}=t,
  d=t.elbow||mid(f,l),
  p=e.dir||1,
  h=t.fw||[p,0];
  ctx.lineCap="round",
  ctx.lineJoin="round";
  /* нога: бедро и голень в штанах, ботинок носком вперёд */
  limbs([[u,r,3.3],[r,i,2.9]],"#3b3f4c");
  const g=[i[0]+h[0]*2.6,i[1]+h[1]*2.6],
  y=[i[0]-h[0]*.9,i[1]-h[1]*.9];
  seg(y,g,n,3.4),
  seg([i[0]-(t.up?t.up[0]:0)*1.2,i[1]-(t.up?t.up[1]:0)*1.2],i,n,2.6);
  /* корпус: толстая капсула от таза к плечу; кофта из гардероба — картинкой поверх */
  const w=f[0]-u[0],
  m=f[1]-u[1],
  b=Math.hypot(w,m)||1;
  if(limbs([[u,f,4.8]],a),seg(mid(u,f,.15),mid(u,f,.85),"rgba(255,255,255,.22)",1.1),s&&atlasReady(WEAR_AT)){
    const B=b*1.6+2,
    C=B*s.w/s.h*.7,
    x=mid(u,f,.56);
    ctx.save(),
    ctx.translate(sx(x[0]),sy(x[1])),
    ctx.rotate(-(Math.atan2(m,w)-Math.PI/2)),
    p<0&&ctx.scale(-1,1),
    ctx.drawImage(WEAR_AT,s.x,s.y,s.w,s.h,-C/2,-B/2,C,B),
    ctx.restore()
  }
  /* рука к рулю, перчатка */
  limbs([[f,d,2.5],[d,l,2.2]],a),
  ctx.fillStyle=n,
  ctx.beginPath(),
  ctx.arc(sx(l[0]),sy(l[1]),1.35,0,6.283),
  ctx.fill();
  /* шарф по ветру — когда нет ни кофты, ни шапки */
  const k=e.vx||0,
  P=e.vy||0,
  Q=Math.hypot(k,P);
  let v=-k/(Q||1),
  D=-P/(Q||1);
  Q<15&&(v=-p*.8,D=-.6);
  const I=mid(f,c,.3),
  E=5+Math.min(9,Q*.05),
  T=NOW/90;
  if(s==null&&o==null)for(const[L,Y]of[[0,1.5],[1.7,1.2]]){
    ctx.strokeStyle=A,
    ctx.lineWidth=Y,
    ctx.beginPath(),
    ctx.moveTo(sx(I[0]),sy(I[1]));
    for(let R=1;R<=5;R++){
      const X=R/5,
      O=Math.sin(T+R*1.3+L)*(.5+X*1.4);
      ctx.lineTo(sx(I[0]+v*E*X-D*O),sy(I[1]+D*E*X+v*O-X*.6))
    }
    ctx.stroke()
  }
  /* голова: шапка из гардероба или свой шлем (цвет гонщика, тёмное стекло) */
  const N=e.headAng!=null?e.headAng:Math.atan2(c[1]-f[1],c[0]-f[0])-Math.PI/2;
  if(seg(f,c,n,2.4),ctx.save(),ctx.translate(sx(c[0]),sy(c[1])),ctx.rotate(-N),p<0&&ctx.scale(-1,1),o!=null){
    drawHead(ctx,o,n,!!e.dead),
    ctx.restore();
    return
  }
  ctx.lineWidth=.8,
  ctx.strokeStyle=n,
  ctx.fillStyle=A,
  ctx.beginPath(),
  ctx.moveTo(-3.5,1.6),
  ctx.bezierCurveTo(-4.3,-4.6,3.9,-5.4,4.1,-.3),
  ctx.lineTo(4,2.3),
  ctx.quadraticCurveTo(1.6,3.9,-2.4,3.3),
  ctx.closePath(),
  ctx.fill(),
  ctx.stroke(),
  ctx.strokeStyle="rgba(255,255,255,.75)",
  ctx.lineWidth=.75,
  ctx.beginPath(),
  ctx.moveTo(-3.1,-1.6),
  ctx.quadraticCurveTo(-.6,-4.5,2.6,-3.6),
  ctx.stroke(),
  ctx.fillStyle="#1b1d26",
  ctx.strokeStyle=n,
  ctx.lineWidth=.5,
  ctx.beginPath(),
  ctx.moveTo(.5,-1.7),
  ctx.quadraticCurveTo(3.4,-2.2,4.15,-.5),
  ctx.lineTo(4.05,1.1),
  ctx.quadraticCurveTo(2,1.5,.5,.9),
  ctx.closePath(),
  ctx.fill(),
  ctx.stroke(),
  e.dead?(ctx.strokeStyle="#fff",ctx.lineWidth=.45,ctx.beginPath(),ctx.moveTo(1.6,-1.1),ctx.lineTo(2.8,.3),ctx.moveTo(2.8,-1.1),ctx.lineTo(1.6,.3),ctx.stroke()):(ctx.strokeStyle="rgba(190,230,255,.7)",ctx.lineWidth=.4,ctx.beginPath(),ctx.moveTo(1.2,-1.2),ctx.quadraticCurveTo(2.8,-1.6,3.6,-.7),ctx.stroke()),
  ctx.restore()
}
function riderFromGeo(t){return riderPose(t)}
function drawBikeAndRider(t,e){
  const n=bikeGeo(t,e.lean,e.bike);
  if(ctx.save(),e.alpha!=null&&(ctx.globalAlpha=e.alpha),ctx.lineCap="round",ctx.lineJoin="round",drawBikeSprite(n,Object.assign({ar:t[2].a/65536,af:t[1].a/65536},e))||drawBikeVec(n,Object.assign({ar:t[2].a/65536,af:t[1].a/65536},e)),e.noRider||drawRider(riderFromGeo(n),{
    col:e.col,
    jacket:e.jacket,
    hat:e.hat,
    top:e.top,
    vx:e.vx,
    vy:e.vy,
    dir:n.ux>=0?1:-1,
    headAng:Math.atan2(n.ny,n.nx)-Math.PI/2+(e.lean>32768?.3:e.lean<32768?-.2:0)
  }),ctx.restore(),e.name){
    const[A,s]=[t[5].x/PX,t[5].y/PX];
    ctx.save(),
    ctx.font="600 5px Tektur, sans-serif",
    ctx.textAlign="center",
    ctx.fillStyle=e.col;
    const o=ctx.measureText(e.name).width+5;
    ctx.globalAlpha=.9,
    ctx.fillRect(sx(A)-o/2,sy(s)-17,o,7),
    ctx.fillStyle="#140726",
    ctx.fillText(e.name,sx(A),sy(s)-11.6),
    ctx.restore()
  }
}
const GRAV=115;
function groundY(t,e){return trackY(t,e*8192)/8192+8}function groundN(t,e){
  const n=groundY(t,e-1),
  A=groundY(t,e+1),
  s=2,
  o=A-n,
  a=Math.hypot(s,o);
  return[-o/a,s/a]
}
class Wreck{
  constructor(e){
    this.T=e,
    this.pts=[],
    this.sticks=[],
    this.parts=[],
    this.t=0,
    this.sparks=[]
  }
  pt(e,n,A,s,o,a=.6,i=.25){
    const r={x:e,y:n,ox:e-A/120,oy:n-s/120,r:o,f:a,b:i};
    return this.pts.push(r),
    this.pts.length-1
  }
  stick(e,n,A=1){
    const s=this.pts[e],
    o=this.pts[n];
    this.sticks.push([e,n,Math.hypot(s.x-o.x,s.y-o.y),A])
  }
  step(e){
    this.t+=e;
    const n=Math.max(1,Math.round(e*120)),
    A=e/n;
    for(let s=0;s<n;s++){
      for(const o of this.pts){
        const a=(o.x-o.ox)*.999,
        i=(o.y-o.oy)*.999;
        o.ox=o.x,
        o.oy=o.y,
        o.x+=a,
        o.y+=i-GRAV*A*A
      }
      for(let o=0;o<4;o++){
        for(const[a,i,r,u]of this.sticks){
          const f=this.pts[a],
          l=this.pts[i],
          c=l.x-f.x,
          d=l.y-f.y,
          p=Math.hypot(c,d)||1e-6,
          h=(p-r)/p*.5*u;
          f.x+=c*h,
          f.y+=d*h,
          l.x-=c*h,
          l.y-=d*h
        }
        for(const a of this.pts){
          const i=groundY(this.T,a.x);
          if(a.y-a.r<i){
            const[r,u]=groundN(this.T,a.x),
            f=i-(a.y-a.r);
            a.x+=r*f*u,
            a.y+=f;
            const l=a.x-a.ox,
            c=a.y-a.oy,
            d=l*r+c*u,
            p=u,
            h=-r,
            g=l*p+c*h;
            if(d<0){
              const y=-d*a.b,
              w=g*(1-a.f*.35);
              if(a.ox=a.x-(y*r+w*p),a.oy=a.y-(y*u+w*h),-d>1.2&&this.sparks.length<60&&a.spark)for(let m=0;m<3;m++)this.sparks.push({
                x:a.x,
                y:a.y-a.r,
                vx:(Math.random()-.5)*60+g*60,
                vy:Math.random()*50,
                t:0
              })
            }
          }
        }
      }
    }
    for(let s=this.sparks.length-1;s>=0;s--){
      const o=this.sparks[s];
      o.t+=e,
      o.x+=o.vx*e,
      o.y+=o.vy*e,
      o.vy-=GRAV*e,
      o.t>.5&&this.sparks.splice(s,1)
    }
  }
  vel(e){
    const n=this.pts[e];
    return[(n.x-n.ox)*120,(n.y-n.oy)*120]
  }
  drawSparks(){
    for(const e of this.sparks)ctx.fillStyle=`rgba(255,${150+Math.random()*80|0},40,${1-e.t*2})`,
    ctx.fillRect(sx(e.x)-.5,sy(e.y)-.5,1,1)
  }
}
function makeRagdoll(t,e,n,A,s){
  const o=riderFromGeo(e),
  a=(c,d)=>[n+(c[1]-e.C[1])*-s*d,A+(c[0]-e.C[0])*s*d],
  i=40+Math.random()*40,
  r={};
  for(const[c,d,p]of[["head",o.head,3.2],["sh",o.sh,1.4],["hip",o.hip,1.4],["knee",o.knee,1],["foot",o.foot,1.1],["hand",o.hand,.9]]){
    const h=a(d,1);
    r[c]=t.pt(d[0],d[1],h[0]+e.nx*i*.5,h[1]+e.ny*i*.6+20,p,.7,.3)
  }
  const u=mid(o.sh,o.hand),
  f=a(u,1);
  r.elbow=t.pt(u[0]+e.nx,u[1]+e.ny,f[0],f[1]+20,.9,.7,.3);
  const l=(c,d,p)=>t.stick(r[c],r[d],p);
  return l("head","sh"),
  l("sh","hip"),
  l("hip","knee"),
  l("knee","foot"),
  l("sh","elbow"),
  l("elbow","hand"),
  l("head","hip",.25),
  l("sh","knee",.08),
  l("hip","foot",.05),
  t.pts[r.head].spark=!1,
  r
}
function drawRagdoll(t,e,n){
  const A=i=>[t.pts[e[i]].x,t.pts[e[i]].y],
  s=t.vel(e.head),
  o=A("head"),
  a=A("sh");
  drawRider({
    foot:A("foot"),
    knee:A("knee"),
    hip:A("hip"),
    sh:a,
    elbow:A("elbow"),
    hand:A("hand"),
    head:o
  },{
    col:n.col,
    jacket:n.jacket,
    hat:n.hat,
    top:n.top,
    vx:s[0],
    vy:s[1],
    dir:s[0]>=0?1:-1,
    dead:!0,
    headAng:Math.atan2(o[1]-a[1],o[0]-a[0])-Math.PI/2
  })
}
function makeBikeParts(t,e,n,A,s){
  const o=u=>[n+(u[1]-e.C[1])*-s+(Math.random()-.5)*30,A+(u[0]-e.C[0])*s+20+Math.random()*40],
  a=(u,f,l)=>[u[0]+e.ux*f+e.nx*l,u[1]+e.uy*f+e.ny*l],
  i={},
  r=(u,f,l,c=.5,d=.3)=>{
    const p=o(f);
    i[u]=t.pt(f[0],f[1],p[0],p[1],l,c,d),
    t.pts[i[u]].spark=!0
  };
  r("wr",e.R,6.6,.05,.45),
  r("wf",e.F,6.6,.05,.45),
  r("fa",a(e.A,-.5,1),1.2),
  r("fb",a(e.B,-2,1),1.2),
  r("ka",a(e.A,1,1.2),.8),
  r("kb",mid(a(e.A,1,1.2),e.F,.85),.8),
  r("ea",a(e.C,-3,-1),2),
  r("eb",a(e.C,3,-1),2),
  t.stick(i.fa,i.fb),
  t.stick(i.ka,i.kb),
  t.stick(i.ea,i.eb),
  i.bolts=[];
  for(let u=0;u<6;u++){
    const f=a(e.C,(Math.random()-.5)*10,Math.random()*4),
    l=o(f);
    i.bolts.push(t.pt(f[0],f[1],l[0]*1.3+(Math.random()-.5)*80,l[1]+Math.random()*90,.5,.4,.5))
  }
  return i.spinR=s*8+(Math.random()-.5)*6,
  i.spinF=s*8+(Math.random()-.5)*6,
  i.ar=0,
  i.af=0,
  i
}
function drawBikeParts(t,e,n,A){
  const s=theme(),
  o=INK(),
  a=(n.bike!=null&&typeof BIKES<"u"&&BIKES[n.bike]?BIKES[n.bike].c:n.col)||"#e8412c",
  i=v=>[t.pts[v].x,t.pts[v].y],
  r=t.vel(e.wr),
  u=t.vel(e.wf);
  e.ar-=r[0]/6.6*A,
  e.af-=u[0]/6.6*A,
  ctx.lineCap="round";
  const f=bikeSprite(n.bike);
  if(f){
    const v=i(e.fa),
    D=i(e.fb);
    let I=D[0]-v[0],
    E=D[1]-v[1];
    const T=Math.hypot(I,E)||1;
    I/=T,
    E/=T;
    const L=7.9/f.r,
    Y=(f.lw[0]+f.rw[0])/2,
    R=(f.lw[1]+f.rw[1])/2-4.2/L,
    X=mid(v,D);
    ctx.save(),
    n.alpha!=null&&(ctx.globalAlpha=n.alpha),
    ctx.translate(sx(X[0]),sy(X[1])),
    ctx.transform(I*L,-E*L,E*L,I*L,0,0),
    ctx.drawImage(BIKE_AT,f.x,f.y,f.w,f.h,-Y,-R,f.w,f.h),
    ctx.restore(),
    spriteWheel(i(e.wr),e.ar,(n.bike|0)===19),
    spriteWheel(i(e.wf),e.af,(n.bike|0)===19),
    ctx.fillStyle=o;
    for(const F of e.bolts){
      const O=t.pts[F];
      ctx.fillRect(sx(O.x)-.6,sy(O.y)-.6,1.2,1.2)
    }
    return
  }
  wheel(i(e.wr),e.ar,o,s.rim),
  wheel(i(e.wf),e.af,o,s.rim);
  const l=i(e.ka),
  c=i(e.kb);
  seg(l,c,o,1.5),
  seg(l,c,"#9a9aa5",.5);
  const d=i(e.ea),
  p=i(e.eb),
  h=p[0]-d[0],
  g=p[1]-d[1],
  y=Math.hypot(h,g)||1,
  w=-g/y,
  m=h/y;
  poly([[d[0]-w*2,d[1]-m*2],[p[0]-w*2,p[1]-m*2],[p[0]+w*2.5,p[1]+m*2.5],[d[0]+w*2.5,d[1]+m*2.5]],"#55555f",o,.7);
  const b=i(e.fa),
  B=i(e.fb),
  C=B[0]-b[0],
  x=B[1]-b[1],
  k=Math.hypot(C,x)||1,
  P=-x/k,
  Q=C/k;
  poly([b,[b[0]+P*2.4,b[1]+Q*2.4],[(b[0]+B[0])/2+P*2.8,(b[1]+B[1])/2+Q*2.8],[(b[0]+B[0])/2,(b[1]+B[1])/2]],a,o,.8),
  poly([[(b[0]+B[0])/2,(b[1]+B[1])/2],[(b[0]+B[0])/2+P*2.2,(b[1]+B[1])/2+Q*2.2],[B[0]+P*1.4,B[1]+Q*1.4],B],"#2a2a30",o,.7),
  ctx.fillStyle=o;
  for(const v of e.bolts){
    const D=t.pts[v];
    ctx.fillRect(sx(D.x)-.6,sy(D.y)-.6,1.2,1.2)
  }
}
function puff(t,e,n){
  t.smoke=[];
  for(let A=0;A<14;A++)t.smoke.push({
    x:e+(Math.random()-.5)*8,
    y:n+Math.random()*6,
    r:1+Math.random()*2,
    vx:(Math.random()-.5)*20,
    vy:10+Math.random()*20,
    t:0
  })
}
function drawSmoke(t,e){
  if(t.smoke)for(const n of t.smoke){
    n.t+=e,
    n.x+=n.vx*e,
    n.y+=n.vy*e,
    n.r=Math.min(7,n.r+e*3);
    const A=Math.max(0,.3-n.t*.3);
    A<=0||(ctx.fillStyle=SAVE.set.theme==="neon"?`rgba(200,180,255,${A})`:`rgba(80,80,90,${A})`,ctx.beginPath(),ctx.arc(sx(n.x),sy(n.y),n.r,0,6.283),ctx.fill())
  }
}
function startWreck(t,e,n,A,s){
  const o=bikeGeo(e,s.lean,s.bike),
  a=STEP_MS/1e3,
  i=(e[0].x-n[0].x)/PX/a,
  r=(e[0].y-n[0].y)/PX/a,
  u=Math.atan2(e[3].y-e[4].y,e[3].x-e[4].x),
  f=Math.atan2(n[3].y-n[4].y,n[3].x-n[4].x);
  let l=(u-f)/a;
  (!isFinite(l)||Math.abs(l)>20)&&(l=0);
  const c=new Wreck(t);
  return c.mode=A,
  c.rag=makeRagdoll(c,o,i,r,l*.6),
  A==="bike"&&(c.parts=makeBikeParts(c,o,i,r,l),puff(c,o.C[0],o.C[1])),
  c
}
function drawWreck(t,e,n,A){
  if(t.step(n),ctx.save(),e.alpha!=null&&(ctx.globalAlpha=e.alpha),ctx.lineCap="round",ctx.lineJoin="round",t.mode==="bike")drawBikeParts(t,t.parts,e,n);
  else if(A){
    const s=bikeGeo(A,32768,e.bike);
    drawBikeSprite(s,Object.assign({ar:A[2].a/65536,af:A[1].a/65536},e))||drawBikeVec(s,Object.assign({ar:A[2].a/65536,af:A[1].a/65536},e))
  }
  drawSmoke(t,n),
  drawRagdoll(t,t.rag,e),
  t.drawSparks(),
  ctx.restore()
}
const wreckHead=t=>{
  const e=t.pts[t.rag.head];
  return[e.x,e.y]
};
function drawCps(t,e,n){
  !G||!G.cps||!G.cps.length||G.T!==t||G.cps.forEach((A,s)=>{
    const o=A/8192,
    a=trackY(t,A)/8192+8;
    o<e-20||o>n+20||drawFlag(o,a,s<=G.cp?3:2)
  })
}
const WEAR={hat:[],top:[]};
function bikeSprite(t){
  const e=ASSETS.pack&&ASSETS.pack.bikes.it;
  return e&&t!=null&&e[t]&&atlasReady(BIKE_AT)?e[t]:null
}
function drawBikeSprite(t,e){
  const n=bikeSprite(e.bike==null?0:e.bike);
  if(!n)return!1;
  const A=t.R,
  s=t.F;
  let o=s[0]-A[0],
  a=s[1]-A[1];
  const i=Math.hypot(o,a)||1;
  o/=i,
  a/=i;
  const r=[t.nx,t.ny],
  u=Math.hypot(n.rw[0]-n.lw[0],n.rw[1]-n.lw[1])||1,
  f=i/u,
  l=7.9/n.r,
  c=t.ux<0?-1:1;
  ctx.save(),
  ctx.translate(sx(A[0]),sy(A[1])),
  ctx.transform(o*f,-a*f,-r[0]*l*c*(c<0?-1:1),r[1]*l,0,0),
  ctx.drawImage(BIKE_AT,n.x,n.y,n.w,n.h,-n.lw[0],-n.lw[1],n.w,n.h),
  ctx.restore();
  const d=SAVE.set.theme==="neon",
  p=(e.bike|0)===19;
  return spriteWheel(A,e.ar||0,p),
  spriteWheel(s,e.af||0,p),
  !0
}
const atlasImg=t=>{
  const e=new Image;
  return e.src="data:image/webp;base64,"+t,
  e
},
BIKE_AT=atlasImg(ASSETS.pack.bikes.img),
WEAR_AT=atlasImg(ASSETS.pack.wear.img),
atlasReady=t=>t.complete&&t.naturalWidth>0,
THUMBS={};
function thumbURL(t,e){
  const n=t+e;
  if(THUMBS[n])return THUMBS[n];
  const A=t==="bike"?ASSETS.pack.bikes.it[e]:ASSETS.pack.wear[t][e],
  s=t==="bike"?BIKE_AT:WEAR_AT;
  if(!A||!atlasReady(s))return"data:image/gif;base64,R0lGODlhAQABAAAAACw=";
  const o=document.createElement("canvas");
  o.width=A.w,
  o.height=A.h;
  const a=o.getContext("2d");
  if(a.drawImage(s,A.x,A.y,A.w,A.h,0,0,A.w,A.h),t==="bike")for(const i of[A.lw,A.rw])a.fillStyle=e===19?"#1b2230":"#5d636e",
  a.beginPath(),
  a.arc(i[0],i[1],A.r*.8,0,6.283),
  a.fill(),
  a.lineWidth=A.r*.32,
  a.strokeStyle="#17171c",
  a.beginPath(),
  a.arc(i[0],i[1],A.r*.84,0,6.283),
  a.stroke(),
  a.lineWidth=1.5,
  a.strokeStyle=e===19?"#38f0ff":"#dfe3ea",
  a.beginPath(),
  a.arc(i[0],i[1],A.r*.55,0,6.283),
  a.stroke(),
  a.fillStyle="#2a2a30",
  a.beginPath(),
  a.arc(i[0],i[1],A.r*.15,0,6.283),
  a.fill();
  return THUMBS[n]=o.toDataURL()
}
const HATS=[{t:"cap",c:"#e23b3b"},{t:"cap",c:"#2f6fe0",c2:"#fff"},{t:"cap",c:"#25252b",c2:"#25252b",logo:1},{t:"beanie",c:"#e23b3b",c2:"#fff"},{t:"beanie",c:"#2c2c33",c2:"#55555e"},{t:"rcap",c:"#c9cbd1"},{t:"cap",c:"#2fa84a",c2:"#fff"},{t:"beanie",c:"#f2b81b",c2:"#e0a400",pom:1},{t:"cap",c:"#7a3fd8"},{t:"helm",c:"#e23b3b"},{t:"helm",c:"#2f6fe0",s:"#bfe0ff"},{t:"helm",c:"#25252b",s:"#f2c21b"},{t:"helm",c:"#f4f4f6",s:"#e23b3b"},{t:"helm",c:"#2a2a30",s:"#c9cbd1"},{t:"mx",c:"#55d62f",s:"#1d1d22"},{t:"mx",c:"#f07a1c",s:"#fff"},{t:"mx",c:"#25252b",g:"#ff4fc3"},{t:"mx",c:"#f4f4f6",g:"#7a3fd8"},{t:"band",c:"#25252b"},{t:"band",c:"#e23b3b"},{t:"band",c:"#2f6fe0",dots:1},{t:"hood",c:"#25252b"},{t:"hood",c:"#c9cbd1"},{t:"bucket",c:"#25252b",gog:1},{t:"bucket",c:"#6b7444"},{t:"bucket",c:"#2c2c33"},{t:"ushanka",c:"#b9bcc4"}];
function drawHead(t,e,n,A){
  const s=HATS[e],
  o=s.c,
  a=3.3,
  i=l=>{t.lineWidth=l||.7,t.strokeStyle=n,t.stroke()},
  r=()=>{
    t.fillStyle="#fff",
    t.beginPath(),
    t.arc(0,0,a,0,6.283),
    t.fill(),
    i(.8),
    t.fillStyle=n,
    t.beginPath(),
    t.arc(1.4,.2,.45,0,6.283),
    t.fill(),
    A&&(t.lineWidth=.5,t.beginPath(),t.moveTo(.9,-.3),t.lineTo(1.9,.7),t.moveTo(1.9,-.3),t.lineTo(.9,.7),t.stroke())
  },
  u=l=>{
    t.fillStyle=o,
    t.beginPath(),
    t.moveTo(-3.45,-.2),
    t.bezierCurveTo(-3.6,-4.6,3.6,-4.6,3.45,-.2),
    t.closePath(),
    t.fill(),
    i(),
    s.c2&&(t.fillStyle=s.c2,t.beginPath(),t.moveTo(.4,-3.4),t.bezierCurveTo(2.6,-3.2,3.5,-1.8,3.45,-.2),t.lineTo(.6,-.2),t.closePath(),t.fill(),i(.5));
    const c=l?-1:1;
    t.fillStyle=(s.c2&&!l,o),
    t.beginPath(),
    t.moveTo(2.2*c,-.5),
    t.quadraticCurveTo(5.6*c,-.9,6.2*c,.1),
    t.lineTo(2.4*c,.25),
    t.closePath(),
    t.fill(),
    i(.6),
    t.fillStyle=n,
    t.beginPath(),
    t.arc(-.2,-3.75,.35,0,6.283),
    t.fill(),
    s.logo&&(t.fillStyle="#fff",t.beginPath(),t.moveTo(1.1,-2.6),t.lineTo(1.8,-1.2),t.lineTo(.4,-1.2),t.closePath(),t.fill())
  },
  f="#1b1b22";
  switch(s.t){
    case"cap":r(),
    u(!1);
    break;
    case"rcap":r(),
    u(!0);
    break;
    case"beanie":r(),
    t.fillStyle=o,
    t.beginPath(),
    t.moveTo(-3.5,-.4),
    t.bezierCurveTo(-3.7,-5.3,3.7,-5.3,3.5,-.4),
    t.closePath(),
    t.fill(),
    i(),
    t.fillStyle=s.c2,
    t.beginPath(),
    t.rect(-3.6,-1.2,7.2,1.3),
    t.fill(),
    i(.5),
    s.pom?(t.fillStyle=o,t.beginPath(),t.arc(-.3,-4.7,1.2,0,6.283),t.fill(),i(.5)):(t.fillStyle="#fff",t.fillRect(1.6,-.95,1.2,.8));
    break;
    case"helm":case"mx":{
      t.fillStyle=o,
      t.beginPath(),
      t.moveTo(-3.6,1.4),
      t.bezierCurveTo(-4.6,-4.6,3.8,-5.6,4.2,-.4),
      t.lineTo(4.1,2.2),
      t.quadraticCurveTo(1.5,3.8,-2.6,3.2),
      t.closePath(),
      t.fill(),
      i(.8),
      s.s&&(t.strokeStyle=s.s,t.lineWidth=.7,t.beginPath(),t.moveTo(-3.2,-1.5),t.quadraticCurveTo(-.5,-4.6,2.6,-3.6),t.stroke(),t.beginPath(),t.moveTo(-3.4,.2),t.quadraticCurveTo(-1,-2.6,1.8,-2.2),t.stroke()),
      s.t==="helm"?(t.fillStyle=f,t.beginPath(),t.moveTo(.4,-1.6),t.quadraticCurveTo(3.4,-2.2,4.2,-.6),t.lineTo(4.1,1.2),t.quadraticCurveTo(2,1.6,.4,1),t.closePath(),t.fill(),i(.5),t.strokeStyle="rgba(255,255,255,.55)",t.lineWidth=.35,t.beginPath(),t.moveTo(1.2,-1.2),t.quadraticCurveTo(2.8,-1.6,3.6,-.7),t.stroke()):(t.fillStyle=o,t.beginPath(),t.moveTo(2.4,1),t.lineTo(5,2),t.lineTo(3.6,3.4),t.lineTo(1.6,2.6),t.closePath(),t.fill(),i(.5),t.fillStyle=o,t.beginPath(),t.moveTo(1.2,-3.4),t.lineTo(6,-2.4),t.lineTo(5.6,-1.6),t.lineTo(1.6,-2),t.closePath(),t.fill(),i(.5),t.fillStyle="#fff",t.beginPath(),t.arc(1.6,.4,1.7,-1.2,1.4),t.fill(),t.fillStyle=s.g||f,t.beginPath(),t.rect(.6,-1.5,3.4,1.4),t.fill(),i(.5),t.strokeStyle=s.g||n,t.lineWidth=.5,t.beginPath(),t.moveTo(.6,-.8),t.lineTo(-3.4,-.6),t.stroke());
      break
    }
    case"band":if(r(),t.fillStyle=o,t.beginPath(),t.moveTo(-3.4,-.6),t.bezierCurveTo(-3.6,-4.4,3.6,-4.4,3.4,-.6),t.quadraticCurveTo(0,-1.4,-3.4,-.6),t.fill(),i(.6),t.beginPath(),t.moveTo(-3.2,-.9),t.lineTo(-5.4,.6),t.lineTo(-4.6,-1.2),t.lineTo(-5.6,-2.2),t.closePath(),t.fill(),i(.5),s.dots){
      t.fillStyle="#fff";
      for(const[l,c]of[[-1.6,-2.6],[.4,-3.1],[1.9,-2.2],[-.4,-1.6]])t.beginPath(),
      t.arc(l,c,.3,0,6.283),
      t.fill()
    }
    break;
    case"hood":t.fillStyle=o,
    t.beginPath(),
    t.moveTo(-4,3.6),
    t.bezierCurveTo(-5.4,-5.6,4.6,-6.2,4,.4),
    t.lineTo(3.6,3.6),
    t.closePath(),
    t.fill(),
    i(.8),
    r(),
    t.fillStyle=o,
    t.beginPath(),
    t.moveTo(-3.4,.4),
    t.bezierCurveTo(-3.6,-4.2,3.4,-4.4,3.4,-.6),
    t.lineTo(3.4,-1),
    t.quadraticCurveTo(0,-2.2,-2.6,-.6),
    t.closePath(),
    t.fill(),
    i(.5),
    t.fillStyle=o,
    t.beginPath(),
    t.moveTo(-1.6,1.6),
    t.quadraticCurveTo(1.6,2.8,3.6,1.4),
    t.lineTo(3.4,3.4),
    t.lineTo(-1.6,3.4),
    t.closePath(),
    t.fill(),
    i(.5);
    break;
    case"bucket":if(r(),t.fillStyle=o,t.beginPath(),t.moveTo(-2.9,-1),t.bezierCurveTo(-3,-4.8,3,-4.8,2.9,-1),t.closePath(),t.fill(),i(),t.beginPath(),t.moveTo(-4.8,-.2),t.quadraticCurveTo(0,-1.8,4.8,-.2),t.lineTo(4.4,.4),t.quadraticCurveTo(0,-.8,-4.4,.4),t.closePath(),t.fill(),i(.5),s.gog){
      t.fillStyle="#3a3a42";
      for(const l of[-.9,1.1])t.beginPath(),
      t.arc(l,-2.4,.85,0,6.283),
      t.fill(),
      i(.4);
      t.fillStyle="rgba(180,220,255,.7)";
      for(const l of[-.9,1.1])t.beginPath(),
      t.arc(l,-2.4,.45,0,6.283),
      t.fill()
    }
    break;
    case"ushanka":r(),
    t.fillStyle=o,
    t.beginPath(),
    t.moveTo(-3.5,-.6),
    t.bezierCurveTo(-3.7,-5,3.7,-5,3.5,-.6),
    t.closePath(),
    t.fill(),
    i(),
    t.fillStyle="#8e9199",
    t.beginPath(),
    t.rect(-3.7,-1.6,7.4,1.4),
    t.fill(),
    i(.5),
    t.fillStyle=o,
    t.beginPath(),
    t.moveTo(-3.4,-.4),
    t.lineTo(-1.2,-.4),
    t.lineTo(-1.4,3.2),
    t.lineTo(-3,2.8),
    t.closePath(),
    t.fill(),
    i(.5),
    t.fillStyle=n,
    t.beginPath(),
    t.moveTo(.2,-3.4),
    t.lineTo(1,-2.2),
    t.lineTo(-.6,-2.2),
    t.closePath(),
    t.fill();
    break
  }
}
const HAT_THUMB={};
function hatThumb(t){
  if(HAT_THUMB[t])return HAT_THUMB[t];
  const e=document.createElement("canvas");
  e.width=e.height=96;
  const n=e.getContext("2d");
  return n.translate(44,52),
  n.scale(7.2,7.2),
  n.lineJoin=n.lineCap="round",
  drawHead(n,t,"#1b1b1f",!1),
  HAT_THUMB[t]=e.toDataURL()
}
function wearImg(t,e){
  const n=ASSETS.pack&&ASSETS.pack.wear&&ASSETS.pack.wear[t];
  return n&&e!=null&&e>=0&&e<n.length?n[e]:null
}
function spriteWheel(t,e,n){
  const A=SAVE.set.theme==="neon";
  {
    const s=sx(t[0]),
    o=sy(t[1]),
    a=7.6;
    ctx.fillStyle=n?"#1b2230":"#5d636e",
    ctx.beginPath(),
    ctx.arc(s,o,a-1.5,0,6.283),
    ctx.fill(),
    ctx.lineWidth=2.6,
    ctx.strokeStyle="#17171c",
    ctx.beginPath(),
    ctx.arc(s,o,a-1.2,0,6.283),
    ctx.stroke(),
    ctx.lineWidth=.9,
    ctx.strokeStyle=n?"#38f0ff":"#dfe3ea",
    ctx.beginPath(),
    ctx.arc(s,o,a-3,0,6.283),
    ctx.stroke(),
    ctx.lineWidth=.6,
    ctx.beginPath();
    for(let i=0;i<6;i++){
      const r=-e+i*1.047;
      ctx.moveTo(s,o),
      ctx.lineTo(s+Math.cos(r)*(a-3),o+Math.sin(r)*(a-3))
    }
    ctx.stroke(),
    ctx.fillStyle="#2a2a30",
    ctx.beginPath(),
    ctx.arc(s,o,1.1,0,6.283),
    ctx.fill(),
    ctx.strokeStyle=A?"#55556a":"#3a3a42",
    ctx.lineWidth=.35,
    ctx.beginPath();
    for(let i=0;i<12;i++){
      const r=-e+i*.5236;
      ctx.moveTo(s+Math.cos(r)*(a-2.2),o+Math.sin(r)*(a-2.2)),
      ctx.lineTo(s+Math.cos(r)*(a-.2),o+Math.sin(r)*(a-.2))
    }
    ctx.stroke()
  }
}
function buildTrack(t){
  const n=[];
  let A=-1e9;
  for(const[r,u]of t.pts)r>A+.5&&(n.push([Math.round(r*8192),Math.round(u*8192)]),A=r);
  const s=r=>{
    for(let u=1;u<n.length;u++)if(n[u][0]>=r){
      const f=n[u-1],
      l=n[u],
      c=(r-f[0])/(l[0]-f[0]||1);
      return f[1]+(l[1]-f[1])*c
    }
    return n[n.length-1][1]
  },
  o=n[0][0]+40*8192,
  a=n[n.length-1][0]-30*8192,
  i=prepTrack({
    startX:o,
    startY:Math.round(s(o)+30*8192),
    finX:a,
    finY:Math.round(s(a)),
    pts:n
  });
  return i.biome=t.biome||"",
  i
}
function easyTrack(t,e,n){
  const A=[[0,0],[60,0]];
  for(let o=70;o<=e;o+=10)A.push([o,Math.round(n(o-70)*10)/10]);
  const s=A[A.length-1][1];
  return A.push([e+60,s],[e+140,s]),
  {name:t,pts:A,easy:1}
}
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
let MINE=[];
try{MINE=JSON.parse(lsG("gdMine")||"[]")||[]}catch{MINE=[]}const saveMine=()=>lsS("gdMine",JSON.stringify(MINE.map(t=>({name:t.name,pts:t.pts,from:t.from||""}))));
/* группа 4 — те же объекты, что MINE (его меняют на месте: unshift/splice) */
GROUPS[4]=MINE;
const G_MINE=4,
G_NET=5;
function course(t,e,n){
  const A=[[0,0],[90,0]],
  s=[];
  let o=90,
  a=0;
  const i=(l,c)=>{o=l,a=c,A.push([Math.round(o*10)/10,Math.round(a*10)/10])},
  r=(l,c)=>{
    const d=o,
    p=a;
    for(let h=1;h<=Math.max(2,Math.round(l/8));h++){
      const g=h/Math.max(2,Math.round(l/8));
      i(d+l*g,p+c(g))
    }
  },
  u=l=>l*l*(3-2*l),
  f={
    flat:l=>i(o+l,a),
    hill:(l,c)=>r(l,d=>c*Math.sin(Math.PI*d)),
    valley:(l,c)=>r(l,d=>-c*Math.sin(Math.PI*d)),
    bumps:(l,c,d)=>{
      for(let p=0;p<l;p++)f.hill(c,d)
    },
    up:(l,c)=>r(l,d=>c*u(d)),
    down:(l,c)=>r(l,d=>-c*u(d)),
    kicker:(l,c)=>{r(l,d=>c*d*d)},
    lip:l=>i(o+3,a-l),
    gap:(l,c)=>{i(o+2,a-c),i(o+l,a),i(o+2,a+c)},
    table:(l,c,d)=>{f.up(l,c),f.flat(d),f.down(l,c)},
    steps:(l,c,d)=>{
      for(let p=0;p<l;p++)f.up(Math.max(16,d*1.6),d),
      f.flat(c)
    },
    cp:()=>s.push(o),
    land:(l,c)=>r(l,d=>-c*Math.sin(d*Math.PI/2))
  };
  for(const[l,...c]of n)f[l](...c);
  return i(o+220,a),
  i(o+120,a),
  {name:t,pts:A,biome:e,easy:1}
}
/* Кампания: 4 мира по 8 уровней, открываются по порядку. id уровня не меняется никогда — по нему хранятся
   рекорды, звёзды и призраки; порядок в мире — от лёгкого к трудному (по доле доездов «живого» бота).
   st — время на 3 и 2 звезды (ниже, ST), c — монеты за первый финиш, hh — на уровне ждёт попутчик. */
const WORLDS=[{n:"Парк",b:"park",c:"#3fae49"},{n:"Лес",b:"forest",c:"#2f8f5a"},{n:"Пустыня",b:"desert",c:"#e0a43a"},{n:"Горы",b:"mount",c:"#5b7bd6"}],
LV=(t,e,n,A)=>Object.assign(A,{id:t,name:e,biome:n}),
CAMPAIGN=[
/* Парк */
LV("p1","Первый выезд","park",easyTrack("",1800,t=>Math.sin(t/60)*3)),
LV("p2","Холмики","park",easyTrack("",2400,t=>Math.sin(t/90)*14*smooth(t/200))),
LV("p3","Две горки","park",easyTrack("",2300,t=>70*smooth((t-200)/300)-70*smooth((t-650)/300)+90*smooth((t-1200)/320)-90*smooth((t-1750)/320))),
LV("p4","Ступеньки вниз","park",easyTrack("",2400,t=>{
  let e=0;
  for(let n=1;n<=10;n++)e-=22*smooth((t-n*200)/70);
  return e
})),
LV("p5","Трамплин","park",easyTrack("",2600,t=>{
  const e=n=>t>n&&t<n+90?(t-n)*.32:0;
  return e(300)+e(750)+e(1250)+e(1800)+e(2300)+Math.sin(t/140)*6
}),{hh:1}),
LV("p6","Первые прыжки","park",course("","park",[["flat",120],["kicker",70,16],["lip",16],["flat",160],["hill",160,24],["flat",80],["kicker",80,22],["lip",10],["land",90,12],["flat",120],["table",70,24,70],["flat",100],["bumps",4,60,8],["flat",80],["kicker",80,20],["lip",20],["flat",120],["hill",220,36],["flat",60],["table",80,30,90],["flat",120],["kicker",90,24],["lip",12],["land",100,14],["flat",100],["hill",160,30]])),
LV("p7","Волны","park",easyTrack("",3e3,t=>Math.sin(t/70)*18*smooth(t/300)+Math.sin(t/33)*3),{hh:1}),
LV("p8","Лестница","park",course("","park",[["flat",100],["steps",6,60,10],["flat",80],["down",160,60],["flat",60],["steps",8,50,12],["flat",60],["land",200,96],["flat",100],["steps",6,55,12],["flat",80],["land",220,72],["flat",80]])),
/* Лес */
LV("f1","Длинный спуск","forest",easyTrack("",2600,t=>-t*.12+Math.sin(t/50)*6)),
LV("f3","Подъём к флагу","forest",easyTrack("",2400,t=>t*.1+Math.sin(t/80)*8),{hh:1}),
LV("f5","Корни","forest",course("","forest",[["flat",80],["bumps",6,30,4],["flat",60],["bumps",5,45,8],["flat",60],["bumps",4,70,14],["flat",80],["bumps",8,28,5],["hill",160,30],["bumps",5,50,9],["flat",80],["valley",200,40],["bumps",6,40,7],["flat",100]])),
LV("f2","Ритм леса","forest",course("","forest",[["flat",80],["bumps",6,55,9],["flat",100],["bumps",5,80,16],["flat",80],["up",200,40],["down",220,50],["bumps",6,70,14],["flat",80],["bumps",10,40,6],["flat",80],["hill",240,46]])),
LV("f8","Лесная тропа","forest",course("","forest",[["flat",80],["bumps",4,50,8],["kicker",80,20],["lip",16],["flat",100],["up",220,50],["bumps",5,40,6],["down",200,60],["flat",60],["table",80,30,70],["flat",60],["valley",260,60],["kicker",90,24],["gap",50,90],["land",80,14],["bumps",6,45,8],["hill",200,40],["flat",80]])),
LV("f4","Горки","forest",course("","forest",[["flat",100],["valley",300,50],["hill",220,50],["valley",300,80],["hill",260,80],["valley",340,100],["flat",60],["hill",300,90],["valley",280,80],["hill",300,100],["valley",300,90],["flat",60]])),
LV("f6","Овраги","forest",course("","forest",[["flat",100],["valley",160,30],["flat",60],["kicker",70,14],["gap",40,60],["flat",80],["valley",220,50],["flat",50],["kicker",80,18],["gap",55,80],["land",70,10],["flat",80],["valley",260,60],["hill",120,20],["kicker",80,20],["gap",60,90],["flat",120]]),{hh:1}),
LV("f7","Двойные","forest",course("","forest",[["flat",120],["kicker",80,22],["lip",22],["flat",40],["kicker",80,22],["lip",22],["flat",120],["kicker",90,26],["gap",55,100],["land",60,10],["flat",60],["kicker",90,26],["gap",60,100],["land",90,20],["flat",100],["bumps",4,60,12],["flat",80],["kicker",80,22],["lip",22],["flat",40],["kicker",80,22],["lip",22],["flat",40],["kicker",80,22],["lip",22],["flat",120],["table",90,40,80],["flat",100]])),
/* Пустыня */
LV("d6","Высокий стол","desert",course("","desert",[["flat",120],["table",100,40,140],["flat",60],["up",160,60],["flat",80],["lip",30],["land",100,30],["flat",80],["table",120,60,160],["flat",80],["kicker",100,30],["gap",60,130],["land",90,20],["flat",120]])),
LV("d2","Столы","desert",course("","desert",[["flat",120],["table",80,30,90],["flat",70],["table",90,40,70],["flat",70],["table",100,50,60],["flat",70],["table",120,60,120],["flat",90],["bumps",4,70,10],["table",90,36,50],["flat",60],["table",110,54,80],["flat",70],["table",130,66,100],["flat",80]]),{hh:1}),
LV("d3","Дюны","desert",course("","desert",[["flat",100],["hill",320,60],["valley",200,30],["hill",360,80],["flat",60],["valley",300,60],["hill",300,70],["flat",50],["up",120,40],["down",120,40],["valley",340,90],["hill",380,100],["flat",100]])),
LV("d1","Каньон","desert",course("","desert",[["flat",140],["kicker",90,26],["gap",50,120],["land",80,18],["flat",160],["hill",200,30],["flat",100],["kicker",90,28],["gap",65,140],["land",90,20],["flat",180],["bumps",4,70,10],["flat",120],["kicker",100,32],["gap",70,160],["land",100,24],["flat",160],["valley",300,70],["flat",140],["kicker",100,30],["gap",60,150],["land",100,22],["flat",100]])),
LV("d4","Мостики","desert",course("","desert",[["flat",120],["kicker",80,20],["gap",45,90],["land",60,8],["flat",80],["kicker",80,22],["gap",55,100],["land",70,10],["flat",80],["kicker",90,26],["gap",65,110],["land",80,14],["flat",100],["kicker",90,28],["gap",75,120],["land",90,16],["flat",120]])),
LV("d5","Барханы","desert",course("","desert",[["flat",80],["bumps",5,120,22],["flat",60],["bumps",4,160,32],["flat",60],["bumps",6,90,16],["flat",80],["bumps",3,200,44],["flat",100]]),{hh:1}),
LV("d7","Ущелье","desert",course("","desert",[["flat",100],["up",200,70],["flat",60],["kicker",80,22],["gap",56,140],["land",100,40],["flat",80],["up",180,60],["flat",40],["down",100,20],["kicker",80,22],["gap",64,150],["land",120,50],["flat",100],["valley",280,70],["kicker",100,30],["gap",70,150],["land",100,24],["flat",120]])),
LV("d8","Мираж","desert",course("","desert",[["flat",100],["kicker",90,26],["gap",60,120],["land",90,20],["table",100,46,90],["flat",60],["bumps",4,100,18],["flat",60],["hill",300,70],["valley",260,60],["kicker",100,30],["gap",70,140],["land",100,26],["flat",80],["table",120,60,120],["flat",60],["bumps",3,160,30],["flat",100]])),
/* Горы */
LV("m3","Крутой склон","mount",course("","mount",[["flat",80],["up",160,60],["flat",40],["steps",4,40,14],["flat",40],["up",180,80],["flat",60],["lip",40],["land",160,50],["flat",60],["up",140,60],["steps",5,36,12],["flat",60],["lip",50],["land",200,70],["flat",100]])),
LV("m2","Перевал","mount",course("","mount",[["flat",80],["up",240,110],["bumps",4,50,8],["up",200,90],["flat",40],["lip",50],["land",120,40],["down",200,70],["kicker",80,24],["gap",56,120],["land",100,30],["up",260,120],["steps",4,40,14],["flat",60],["down",260,110],["valley",200,40],["flat",80]]),{hh:1}),
LV("m6","Пики","mount",course("","mount",[["flat",100],["up",80,30],["down",80,30],["flat",50],["up",90,40],["down",90,40],["flat",50],["up",100,50],["down",100,50],["flat",60],["valley",200,50],["up",110,55],["down",110,55],["flat",40],["lip",40],["land",100,30],["up",120,60],["down",120,60],["flat",60],["valley",240,60],["up",130,65],["down",130,65],["flat",100]]),{hh:1}),
LV("m4","Карниз","mount",course("","mount",[["flat",100],["up",300,140],["flat",60],["lip",30],["land",80,20],["flat",60],["lip",40],["land",90,24],["flat",60],["lip",50],["land",100,30],["flat",80],["lip",60],["land",120,40],["flat",120]])),
LV("m1","Обрывы","mount",course("","mount",[["flat",100],["up",200,80],["flat",60],["lip",55],["land",100,40],["flat",80],["up",180,70],["flat",40],["lip",65],["land",110,50],["flat",80],["kicker",80,22],["gap",50,120],["land",90,24],["flat",80],["up",260,100],["bumps",3,60,8],["lip",60],["land",110,50],["flat",80],["up",200,80],["flat",50],["lip",70],["land",120,60],["flat",80]])),
LV("m7","Ледник","mount",course("","mount",[["flat",80],["up",300,120],["bumps",5,40,6],["up",240,90],["flat",40],["lip",50],["land",120,40],["down",260,80],["bumps",6,35,5],["down",240,70],["flat",60],["kicker",100,30],["gap",70,150],["land",110,30],["flat",100]])),
LV("m5","Лавина","mount",course("","mount",[["flat",80],["up",300,160],["flat",40],["down",240,90],["kicker",70,20],["gap",50,100],["land",100,40],["down",200,70],["lip",40],["land",100,40],["kicker",80,24],["gap",56,120],["land",110,50],["down",240,80],["kicker",90,26],["gap",60,120],["land",120,50],["flat",120]])),
LV("m8","Финал","mount",course("","mount",[["flat",100],["bumps",4,60,10],["flat",60],["kicker",90,26],["gap",55,120],["land",90,20],["table",90,40,80],["flat",60],["steps",5,55,12],["flat",40],["lip",50],["land",120,40],["valley",300,80],["hill",200,50],["flat",80],["kicker",100,32],["gap",70,150],["land",110,26],["flat",80],["up",260,90],["bumps",4,60,8],["lip",45],["land",140,50],["flat",60],["table",110,50,70],["flat",100]]))
];
/* время на звёзды: [3★, 2★] в мс. Бот (поиск лучшей езды, стартовый мопед, лёгкая физика) проходит уровень за t;
   3★ — не дольше t×1.15 (с округлением вверх до 0.5 с), 2★ — t×1.5 (до 1 с). Поменял трассу — перемерь бота. */
const ST={p1:[27500,36000],p2:[38000,50000],p3:[37000,48000],p4:[35000,46000],p5:[41500,54000],p6:[49500,65000],p7:[48500,64000],p8:[51000,67000],f1:[40500,53000],f3:[37500,49000],f5:[43500,57000],f2:[52000,68000],f8:[47000,62000],f4:[55000,72000],f6:[32500,43000],f7:[42000,55000],d6:[32000,42000],d2:[50000,65000],d3:[50000,66000],d1:[51000,67000],d4:[28000,37000],d5:[54500,72000],d7:[38000,49000],d8:[56500,74000],m3:[36500,47000],m2:[47500,62000],m6:[44000,57000],m4:[22000,29000],m1:[42500,56000],m7:[41500,54000],m5:[37500,49000],m8:[65500,86000]};
CAMPAIGN.forEach((t,e)=>{
  t.w=e>>3,
  t.c=70+14*e,
  t.st=ST[t.id]||null
}),
GROUPS[0]=CAMPAIGN;
function packTrack(t){
  const e=[],
  n=t.pts;
  let A=0,
  s=0;
  for(const[a,i]of n){
    const r=Math.round(a),
    u=Math.round(i);
    e.push(r-A,u-s),
    A=r,
    s=u
  }
  const o=JSON.stringify({n:t.name||"",d:e});
  return"GD1"+btoa(unescape(encodeURIComponent(o)))
}
function unpackTrack(t){
  if(t=String(t||"").trim().replace(/\s+/g,""),!t.startsWith("GD1"))return null;
  try{
    const e=JSON.parse(decodeURIComponent(escape(atob(t.slice(3))))),
    n=[];
    let A=0,
    s=0;
    for(let o=0;o+1<e.d.length;o+=2)A+=e.d[o],
    s+=e.d[o+1],
    n.push([A,s]);
    return n.length<4?null:{name:String(e.n||"Трасса друга").slice(0,30),pts:n}
  }catch{return null}
}
function addMine(t,e){
  const n={name:t.name||"Трасса "+(MINE.length+1),pts:t.pts,from:e||""};
  return MINE.unshift(n),
  MINE.length>40&&(MINE.length=40),
  saveMine(),
  0
}
const ED={
  on:!1,
  pts:[],
  strokes:[],
  camX:0,
  camY:0,
  S:3,
  down:!1,
  pid:null,
  lastX:-1e9,
  name:""
};
function edOpen(t){
  ED.on=!0,
  ED.pts=t?t.pts.map(e=>e.slice()):[[0,0],[60,0]],
  ED.strokes=[],
  ED.name=t?t.name:"",
  ED.S=Math.max(1.4,Math.min(4,Math.min(W,H)/210)),
  ED.camX=ED.pts[ED.pts.length-1][0]+W*.2/ED.S,
  ED.camY=ED.pts[ED.pts.length-1][1]+10,
  ED.lastX=ED.pts[ED.pts.length-1][0],
  ED.cache=null,
  showScreen(null),
  hud(!1),
  document.body.classList.add("drawing"),
  G=null,
  edBar(!0)
}
function edClose(t){
  ED.on=!1,
  document.body.classList.remove("drawing"),
  edBar(!1),
  t!=="play"&&(showScreen("tracks"),tabG=G_MINE,renderTracks())
}
const edW2S=(t,e)=>[(t-ED.camX)*ED.S+W/2,(ED.camY-e)*ED.S+H*.52],
edS2W=(t,e)=>[ED.camX+(t-W/2)/ED.S,ED.camY-(e-H*.52)/ED.S];
function edTrack(){
  if(ED.cache&&ED.cache.n===ED.pts.length)return ED.cache.T;
  const t=ED.pts.length>=4?buildTrack({
    pts:ED.pts.concat([[ED.pts[ED.pts.length-1][0]+80,ED.pts[ED.pts.length-1][1]]])
  }):null;
  return ED.cache={n:ED.pts.length,T:t},
  t
}
function edPoint(t,e,n){
  let[A,s]=edS2W(t,e);
  const o=ED.pts[ED.pts.length-1];
  if(A<=o[0]+3)return;
  const a=A-o[0],
  i=a*2.7;
  if(s=Math.max(o[1]-i,Math.min(o[1]+i,s)),a>12){
    const r=Math.ceil(a/8);
    for(let u=1;u<r;u++)ED.pts.push([o[0]+a*u/r,o[1]+(s-o[1])*u/r])
  }
  ED.pts.push([A,s]),
  ED.lastX=A
}
function edFollow(){
  const t=ED.pts[ED.pts.length-1],
  [e,n]=edW2S(t[0],t[1]);
  e>W*.55&&(ED.tcamX=t[0]+W*.2/ED.S),
  (n<H*.2||n>H*.8)&&(ED.tcamY=t[1]+10)
}
function edRender(){
  ED.tcamX!=null&&!ED.down&&(ED.camX+=(ED.tcamX-ED.camX)*.15,Math.abs(ED.tcamX-ED.camX)<.5&&(ED.tcamX=null)),
  ED.tcamY!=null&&!ED.down&&(ED.camY+=(ED.tcamY-ED.camY)*.15,Math.abs(ED.tcamY-ED.camY)<.5&&(ED.tcamY=null)),
  ED.S=Math.max(1.4,Math.min(4,Math.min(W,H)/210)),
  S=ED.S,
  camX=ED.camX,
  camY=ED.camY,
  SAVE.set.theme!=="neon"?drawPaper():drawSky(),
  ctx.setTransform(S*DPR,0,0,S*DPR,W*DPR/2,H*DPR*.52);
  const t=edTrack();
  t?SAVE.set.theme!=="neon"?drawTrackPaper(t):drawTrack(t):(ctx.strokeStyle=INK(),ctx.lineWidth=2,ctx.beginPath(),ED.pts.forEach((A,s)=>s?ctx.lineTo(sx(A[0]),sy(A[1])):ctx.moveTo(sx(A[0]),sy(A[1]))),ctx.stroke());
  const e=ED.pts[ED.pts.length-1];
  ctx.fillStyle="#e8412c",
  ctx.beginPath(),
  ctx.arc(sx(e[0]),sy(e[1]),2.2+Math.sin(performance.now()/200)*.6,0,6.283),
  ctx.fill(),
  ctx.setTransform(DPR,0,0,DPR,0,0),
  ED.pts.length<6&&(ctx.font="600 15px Tektur, sans-serif",ctx.textAlign="center",ctx.fillStyle="rgba(27,27,31,.55)",ctx.fillText("Веди пальцем слева направо — рисуй дорогу",W/2,H*.3),ctx.font="13px system-ui, sans-serif",ctx.fillText("Красная точка — конец линии, продолжай от неё",W/2,H*.3+22));
  const n=Math.round(e[0]-ED.pts[0][0]);
  ctx.font="600 12px Tektur, sans-serif",
  ctx.textAlign="left",
  ctx.fillStyle="rgba(27,27,31,.6)",
  ctx.fillText("Длина: "+n+" м",12,H-12)
}
function edPointer(){
  cv.addEventListener("pointerdown",e=>{
    if(ED.on){
      e.preventDefault(),
      ED.down=!0,
      ED.pid=e.pointerId;
      try{cv.setPointerCapture(e.pointerId)}catch{}ED.strokes.push(ED.pts.length),
      ED.pan=!1,
      edPoint(e.clientX,e.clientY,!0)
    }
  }),
  cv.addEventListener("pointermove",e=>{
    if(!ED.on||!ED.down||e.pointerId!==ED.pid)return;
    if(ED.pan){
      ED.camX-=(e.clientX-ED.panX)/ED.S,
      ED.panX=e.clientX;
      return
    }
    const n=e.getCoalescedEvents?e.getCoalescedEvents():[e];
    for(const A of n)edPoint(A.clientX,A.clientY,!1)
  });
  const t=e=>{
    e.pointerId===ED.pid&&(ED.down=!1,edFollow(),ED.strokes.length&&ED.strokes[ED.strokes.length-1]===ED.pts.length&&ED.strokes.pop())
  };
  cv.addEventListener("pointerup",t),
  cv.addEventListener("pointercancel",t),
  cv.addEventListener("wheel",e=>{ED.on&&(ED.camX+=(e.deltaX||e.deltaY)/ED.S,e.preventDefault())},{passive:!1})
}
function edBar(t){
  let e=$("edbar");
  e||(e=document.createElement("div"),e.id="edbar",e.innerHTML='<button data-a="back">✕</button><button data-a="undo">↶ Отменить</button><button data-a="clear">'+IC.trash+'</button><button data-a="left">◀</button><button data-a="right">▶</button><button data-a="share">'+IC.share+' Поделиться</button><button class="go" data-a="play">'+IC.flag+' Проехать</button>',document.body.appendChild(e),e.addEventListener("pointerdown",n=>n.stopPropagation()),e.addEventListener("click",n=>{
    const A=n.target.closest("button");
    if(!A)return;
    const s=A.dataset.a;
    if(s==="back")edClose();
    else if(s==="undo"){
      const o=ED.strokes.pop();
      o!=null&&o>=2?ED.pts.length=o:ED.pts.length>2&&(ED.pts.length=Math.max(2,ED.pts.length-30)),
      ED.cache=null;
      const a=ED.pts[ED.pts.length-1];
      ED.camX=Math.min(ED.camX,a[0]+40)
    }else if(s==="clear")ED.pts=[[0,0],[60,0]],
    ED.strokes=[],
    ED.camX=60+W*.2/ED.S,
    ED.camY=10,
    ED.cache=null;
    else if(s==="left")ED.camX-=W/ED.S*.4;
    else if(s==="right")ED.camX+=W/ED.S*.4;
    else if(s==="share"||s==="play"){
      if(ED.pts[ED.pts.length-1][0]-ED.pts[0][0]<250){
        toast("Нарисуй трассу подлиннее");
        return
      }
      const o={
        name:ED.name||"Трасса "+(MINE.length+1),
        pts:ED.pts.map(a=>[Math.round(a[0]*10)/10,Math.round(a[1]*10)/10])
      };
      o.pts.push([o.pts[o.pts.length-1][0]+80,o.pts[o.pts.length-1][1]]),
      ED.saved?(MINE[0].pts=o.pts,saveMine()):(addMine(o),ED.saved=!0),
      s==="share"?shareTrack(0):(edClose("play"),play(G_MINE,0))
    }
  })),
  e.style.display=t?"flex":"none",
  ED.saved=!1
}
function shareTrack(t){
  const e=MINE[t];
  if(!e)return;
  NET.on&&(netSend({t:"trk",name:e.name,pts:e.pts,by:myName()}),toast("Трасса отправлена игрокам в комнате"));
  const n=packTrack(e);
  let A=$("trkcode");
  A||(A=document.createElement("div"),A.id="trkcode",A.innerHTML='<div class="tc-in"><b>Код трассы</b><small>Отправь его другу — он вставит код в «Мои трассы → Вставить код трассы»</small><textarea readonly></textarea><div class="rw"><button data-a="copy">Копировать</button><button data-a="close">Закрыть</button></div></div>',document.body.appendChild(A),A.addEventListener("pointerdown",s=>s.stopPropagation()),A.addEventListener("click",s=>{
    const o=s.target.closest("button");
    if(o)if(o.dataset.a==="copy"){
      const a=A.querySelector("textarea");
      a.select();
      try{navigator.clipboard.writeText(a.value)}catch{document.execCommand("copy")}toast("Код скопирован")
    }else A.style.display="none"
  })),
  A.querySelector("textarea").value=n,
  A.style.display="flex"
}
function importTrack(){
  const t=prompt("Вставь код трассы (начинается с GD1)");
  if(!t)return;
  const e=unpackTrack(t);
  if(!e){
    toast("Это не код трассы");
    return
  }
  addMine(e,"код"),
  toast("Трасса «"+e.name+"» добавлена"),
  renderTracks()
}
function gotTrack(t){
  !Array.isArray(t.pts)||t.pts.length<4||(addMine({name:String(t.name||"Трасса").slice(0,30),pts:t.pts},String(t.by||"друг").slice(0,16)),toast((t.by||"Друг")+" прислал трассу «"+t.name+"» — она в «Мои трассы»"),curScreen==="tracks"&&renderTracks())
}
edPointer();