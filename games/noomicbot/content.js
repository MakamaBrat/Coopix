/* ---------- Noomic Bot: испытания — переделка 2 и 3 (их нельзя было пройти), новые 4–6, медали за время,
   призрак с лучшим прохождением и кнопка «Дальше» на финише ----------
   Вставляется скриптом scripts/build_noomic_plus.py после i18n.js (после props.js, где созданы первые испытания).
   Каждый прыжок проверен ботом-цепочкой: он проходит трассу целиком теми же кнопками, что и игрок (без турбин).
   Пределы прыжка с раскачкой: по горизонтали ~4.4 м при подъёме до +1.6 м, ~3.6 м при подъёме до +2 м; вниз — дальше.
   Медали: золото / серебро / бронза — время от первого отпускания до хвата финиша (как таймер испытания).
   Новые карты только дописываются в конец MAPS: SAVE.map хранит номер карты, а повторы ищут карту по имени.
   Поменял трассу — пересчитай ботом медали (MED) и призрака (GHD, GHT): старые нажатия на новой трассе сорвутся. */
{
const CT={
 ru:{"c.gold":"Золото","c.silver":"Серебро","c.bronze":"Бронза","c.none":"Без медали","c.to":"{0} — до {1}","c.got":"Медаль: {0}","c.next":"Следующая: {0} — {1}","c.all":"Все медали","c.medals":"Медали","c.ghost":"Призрак","c.ghostT":"Призрак: {0}","c.ghostSet":"Призрак в испытаниях","c.nextCh":"Дальше"},
 uk:{"c.gold":"Золото","c.silver":"Срібло","c.bronze":"Бронза","c.none":"Без медалі","c.to":"{0} — до {1}","c.got":"Медаль: {0}","c.next":"Наступна: {0} — {1}","c.all":"Усі медалі","c.medals":"Медалі","c.ghost":"Привид","c.ghostT":"Привид: {0}","c.ghostSet":"Привид у випробуваннях","c.nextCh":"Далі"},
 en:{"c.gold":"Gold","c.silver":"Silver","c.bronze":"Bronze","c.none":"No medal","c.to":"{0} under {1}","c.got":"Medal: {0}","c.next":"Next: {0} — {1}","c.all":"All medals","c.medals":"Medals","c.ghost":"Ghost","c.ghostT":"Ghost: {0}","c.ghostSet":"Ghost in challenges","c.nextCh":"Next"}};
for(const L in I18N)Object.assign(I18N[L],CT[L]||(L==="be"?CT.ru:CT.en));

/* ---------- построение трассы ---------- */
const cD=(x,y,w,h,o)=>Object.assign({c:[x,y],u:[w,0],v:[0,h],z:0,d:2.5,k:"r",n:"x",p:"Map"},o||{});
const cDC=(x,y,w,h,z,dd,col)=>({c:[x,y],u:[w,0],v:[0,h],z,d:dd,k:"r",n:"d",p:"ext",col});
const POLE=0x7a7f8a,GOAL=0x39d96a,START=0x22d3ee,RAIL=0x5b6170;
/* pts: [x, y, движение] — движение {dx,dy,s,wait}: перекладина ездит от места до места+(dx,dy) и обратно */
function course(n,names,lv,pts,medals,lavaY){
  lavaY=lavaY||0;
  const m={lv,name:"sp_chal"+n,names,tags:["bars","floor","moving"],solids:[],bars:[],spawns:[],deco:[],movers:[],gears:{},props:[],killY:-30,ext:true};
  let x0=1e9,x1=-1e9;
  for(const[x,,mv]of pts){const xe=x+(mv&&mv.dx||0);x0=Math.min(x0,x,xe);x1=Math.max(x1,x,xe)}   /* у лифта нет dx: без ||0 лава получала NaN и физика падала */
  /* пол — «лава»: коснулся = заново, таймер с нуля */
  m.solids.push(Object.assign(cD((x0+x1)/2,lavaY-1,x1-x0+44,2,{col:0xc03030,n:"lava"}),{reset:1}));
  m.solids.push(cD(x0-8,(lavaY+21)/2,1,22-lavaY,{col:0x9aa1ad,n:"startWall",d:.8}));   /* дальше и тоньше: у старта стена закрывала четверть экрана */
  pts.forEach(([x,y,mv],k)=>{
    const b={x,y,z:0},last=k===pts.length-1;
    if(mv){const id="mb"+k;m.movers.push({id,k:"path",dx:mv.dx||0,dy:mv.dy||0,s:mv.s||1.4,wait:mv.wait!=null?mv.wait:.5});b.mv=id;
      /* рельс за подвижной перекладиной: видно, куда она поедет */
      const ax=x+(mv.dx||0)/2,ay=y+(mv.dy||0)/2,len=Math.hypot(mv.dx||0,mv.dy||0)+.5;
      m.deco.push(cDC(ax,ay,mv.dy?.08:len,mv.dy?len:.08,-1.25,.05,RAIL));
      m.deco.push(cDC(x,y,.22,.22,-1.25,.06,RAIL),cDC(x+(mv.dx||0),y+(mv.dy||0),.22,.22,-1.25,.06,RAIL))}
    m.bars.push(b);
    if(!mv)for(const z of[-.95,.95])m.deco.push(cDC(x,(y+lavaY)/2,.1,y-lavaY,z,.05,last?GOAL:POLE))});
  const L=pts[pts.length-1],F=pts[0];
  m.deco.push(cDC(L[0]+1.4,L[1]-1.5,.1,3,-1.2,.05,GOAL),cDC(L[0]+2.1,L[1]-.4,1.4,.8,-1.2,.05,GOAL));     /* флаг финиша */
  m.deco.push(cDC(F[0]-1.6,F[1]-1.5,.1,3,-1.2,.05,START),cDC(F[0]-1,F[1]-.4,1.2,.8,-1.2,.05,START));     /* флаг старта */
  m.chal={finish:m.bars.length-1,medals};
  m.spawns.push({x:F[0],y:lavaY+.5});
  return m}

/* 2. Зигзаг: низ-верх через 3.8 м, подъём +1 м (раньше было 4.4 м и +3 м — не долететь) */
const zig=[];for(let k=0;k<11;k++)zig.push([k*3.8,k%2?8.6:7.6]);
/* 3. Бездна: длинные перелёты 4.2–4.6 м над лавой в 22 м внизу — каждый прыжок на полной раскачке.
   Ездящие вбок перекладины здесь пробовали: резкий старт и стоп раскручивают тело в «солнышко», и сойти с них почти нельзя. */
const abyss=[[0,8],[4.2,8],[8.6,7.6],[12.8,7.6],[17.4,7],[21.6,7.3],[25.8,7.3],[30.4,6.7],[34.6,7],[38.8,7],[43.4,6.4],[47.6,6.7]];
/* 4. Лифты: перекладины ездят вверх-вниз на 2.4 м и стоят у края 1.6 с — лови внизу, прыгай с верха (оттуда чуть вниз).
   Трасса поднимается с 6 до 12.4 м */
const LF={dy:2.4,s:1,wait:1.6};
const lifts=[[0,6],[3.8,5.6,LF],[7.6,7.6],[11.4,7.2,LF],[15.2,9.2],[19,8.8,LF],[22.8,10.8],[26.6,10.4,LF],[30.4,12.4]];
/* 5. Спуск: длинные перелёты вниз с высоты 14 м, внизу — подъём лесенкой */
const desc=[[0,14],[5,12.4],[10.4,10.6],[16,8.6],[21.8,6.6],[25.6,7.2],[29.4,7.8],[33.2,8.4]];
/* 6. Марафон: всё сразу — ровно, зигзаг, лифт, длинный спуск и подъём к финишу */
const mara=[[0,8],[3.6,8],[7.2,8],[11,8.7],[14.8,8],[18.6,8.7],[22.4,8.2],[26.2,8.2],[30,7.8,LF],[33.8,9.8],[38.8,8.2],[44.2,6.6],[48,7.2],[51.8,7.6]];

const NM={
 2:{ru:"Испытание 2: Зигзаг",uk:"Випробування 2: Зигзаг",en:"Challenge 2: Zigzag"},
 3:{ru:"Испытание 3: Бездна",uk:"Випробування 3: Безодня",en:"Challenge 3: Abyss"},
 4:{ru:"Испытание 4: Лифты",uk:"Випробування 4: Ліфти",en:"Challenge 4: Lifts"},
 5:{ru:"Испытание 5: Спуск",uk:"Випробування 5: Спуск",en:"Challenge 5: Descent"},
 6:{ru:"Испытание 6: Марафон",uk:"Випробування 6: Марафон",en:"Challenge 6: Marathon"}};
/* медали [золото, серебро, бронза] в секундах — от времени бота-цепочки (он проходит трассу теми же кнопками, без турбин):
   Лесенка 12.4 с, Зигзаг 10.7, Бездна 12.2, Лифты 26.3, Спуск 10.7, Марафон 21.0. Золото ≈ бот ×1.1, серебро ×1.6, бронза ×2.6 */
const MED={sp_chal1:[13.5,20,32],sp_chal2:[12,17,28],sp_chal3:[13.5,19.5,32],sp_chal4:[29,42,68],sp_chal5:[12,17,28],sp_chal6:[23,34,55]};
const swap=(name,m)=>{const i=MAPS.findIndex(x=>x.name===name);if(i>=0)MAPS[i]=m;else MAPS.push(m)};
swap("sp_chal2",course(2,NM[2],6,zig,MED.sp_chal2));
swap("sp_chal3",course(3,NM[3],7,abyss,MED.sp_chal3,-14));
MAPS.push(course(4,NM[4],7,lifts,MED.sp_chal4),course(5,NM[5],8,desc,MED.sp_chal5),course(6,NM[6],9,mara,MED.sp_chal6));
{const c1=MAPS.find(x=>x.name==="sp_chal1");if(c1&&c1.chal)c1.chal.medals=MED.sp_chal1}

/* ---------- медали: цель под таймером, медаль на экране финиша, медаль в списке карт ---------- */
const MK=["gold","silver","bronze"],MCOL={gold:"#ffd24a",silver:"#cfd6e2",bronze:"#d08a4e"};
const medalOf=(M,t)=>{const md=M&&M.chal&&M.chal.medals;if(!md||!(t>0))return -1;for(let k=0;k<3;k++)if(t<=md[k]+1e-6)return k;return -1};
const fmtT=t=>{t=Math.max(0,t);const m=Math.floor(t/60),s=t-m*60;return m+":"+(s<10?"0":"")+s.toFixed(1)};
const dot=k=>'<i class="cmd" style="background:'+MCOL[MK[k]]+'"></i>';
window.__ncMedal=medalOf;

{const st=document.createElement("style");st.textContent=
 "#chal #chM{display:flex;align-items:center;gap:.8vmin;font-size:max(11px,2.5vmin);color:#fff;font-weight:700}"+
 ".cmd{display:inline-block;width:1.15em;height:1.15em;border-radius:50%;flex:none;box-shadow:inset 0 -.12em 0 #0000004d,0 0 0 .1em #ffffff26;vertical-align:-.15em}"+
 "#chMed{display:flex;flex-direction:column;align-items:center;gap:1vmin;margin-top:.5vmin}"+
 "#chMed .big{width:max(54px,13vmin);height:max(54px,13vmin);border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:max(20px,5vmin);color:#00000099;box-shadow:inset 0 -.5vmin 0 #00000040,0 0 4vmin #ffd24a55;animation:cmPop .5s cubic-bezier(.2,1.6,.4,1)}"+
 "#chMed .nm{font-size:max(15px,3.6vmin);font-weight:900;letter-spacing:.02em}#chMed small{font-size:max(12px,2.8vmin);color:#c4c4d0}"+
 "#chMed .big .zi{width:58%;height:58%;color:#00000088}#game.cz #chal{visibility:hidden}"+
 "@keyframes cmPop{0%{transform:scale(.2);opacity:0}100%{transform:scale(1);opacity:1}}"+
 "#mList .it .chRec{margin-left:auto;margin-right:1.2vmin;display:flex;align-items:center;gap:.8vmin;font-size:.78em;font-weight:800;font-variant-numeric:tabular-nums;color:#ffd24a}#mList .it.on .chRec{color:#5a4200}"+
 "#mList .chSum{display:flex;align-items:center;justify-content:center;gap:1.6vmin;padding:1vmin 0 1.4vmin;font-size:max(12px,2.6vmin);font-weight:800;color:#c4c4d0}#mList .chSum span{display:flex;align-items:center;gap:.6vmin}"+
 "@media(orientation:portrait){#chal #chM{font-size:3.4vw}#chMed .big{width:20vw;height:20vw;font-size:8vw}#chMed .nm{font-size:5vw}#chMed small{font-size:3.8vw}#mList .chSum{font-size:3.4vw}}";
 document.head.appendChild(st)}

let endShown=false;
function medalLoop(){try{
  const box=document.getElementById("chal"),end=document.getElementById("chEnd");
  if(box&&end&&typeof W!=="undefined"&&W&&W.M){
    const M=W.M,md=M.chal&&M.chal.medals;
    let tg=document.getElementById("chM");
    if(md&&!tg){tg=document.createElement("small");tg.id="chM";box.appendChild(tg)}
    if(tg){tg.style.display=md?"flex":"none";
      if(md&&box.style.display!=="none"){const ch=W.ch,t=ch?(ch.done?ch.fin:ch.t):0;let k=0;while(k<3&&t>md[k])k++;
        const h=k<3?dot(k)+"<span>"+T("c.to",T("c."+MK[k]),fmtT(md[k]))+"</span>":"<span>"+T("c.none")+"</span>";
        if(tg.dataset.h!==h){tg.dataset.h=h;tg.innerHTML=h}}}
    const on=end.style.display==="flex";
    if(on&&!endShown&&md&&W.ch&&W.ch.done){endShown=true;
      /* «Дальше» — сразу следующее испытание */
      const nx=MAPS.findIndex(x=>x.name==="sp_chal"+(+M.name.replace("sp_chal","")+1));let nb=document.getElementById("chNext");
      if(!nb){const r=end.querySelector(".r");if(r){nb=document.createElement("button");nb.id="chNext";r.appendChild(nb);
        nb.onclick=()=>{const i=+nb.dataset.i;if(!(i>=0))return;end.style.display="none";document.getElementById("game").classList.remove("cz");mapIdx=i;si=0;startGame()}}}
      if(nb){nb.textContent=T("c.nextCh");nb.dataset.i=nx;nb.style.display=nx>=0?"":"none"}
      let el=document.getElementById("chMed");if(!el){el=document.createElement("div");el.id="chMed";end.insertBefore(el,end.querySelector(".r"))}
      const k=medalOf(M,W.ch.fin);
      el.innerHTML=k>=0?'<div class="big" style="background:'+MCOL[MK[k]]+'">'+((window.__ncIcons&&__ncIcons.trophy)||(k+1))+'</div><div class="nm" style="color:'+MCOL[MK[k]]+'">'+T("c.got",T("c."+MK[k]))+"</div>"+(k>0?"<small>"+T("c.next",T("c."+MK[k-1]),fmtT(md[k-1]))+"</small>":"")
        :'<div class="nm">'+T("c.none")+'</div><small>'+T("c.next",T("c.bronze"),fmtT(md[2]))+"</small>";
      if(k>=0&&window.__ncBuzz)window.__ncBuzz(k===0?[30,60,30,60,90]:[30,60,60]);
      try{if(k>=0&&typeof SFX!=="undefined"&&SFX.cheer)SFX.cheer()}catch(e){}}
    if(!on&&endShown){endShown=false;const el=document.getElementById("chMed");if(el)el.innerHTML=""}}
}catch(e){}requestAnimationFrame(medalLoop)}
addEventListener("DOMContentLoaded",()=>requestAnimationFrame(medalLoop));
if(document.readyState!=="loading")setTimeout(()=>requestAnimationFrame(medalLoop),0);

/* список карт: у испытания — лучшее время и медаль, сверху вкладки — сколько медалей собрано */
{const _rm=renderMaps;renderMaps=function(){_rm.apply(this,arguments);try{
  const items=[...document.querySelectorAll("#mList .it")],list=mapList();let any=false;const cnt=[0,0,0];let total=0;
  items.forEach((el,k)=>{const it=list[k];if(!it||!it.m.chal)return;any=true;total++;
    const b=(SAVE.chal||{})[it.m.name];if(!b||el.querySelector(".chRec"))return;const md=medalOf(it.m,b);if(md>=0)cnt[md]++;
    const s=document.createElement("span");s.className="chRec";s.innerHTML=(md>=0?dot(md):"")+"<span>"+fmtT(b)+"</span>";el.insertBefore(s,el.querySelector(".dots"))});
  const L=document.getElementById("mList");
  if(any&&L&&!L.querySelector(".chSum")){const d=document.createElement("div");d.className="chSum";
    d.innerHTML="<span>"+T("c.medals")+":</span>"+[0,1,2].map(k=>"<span>"+dot(k)+cnt[k]+"</span>").join("")+(cnt[0]===total&&total?"<span>· "+T("c.all")+"</span>":"");L.insertBefore(d,L.firstChild)}
}catch(e){}}}

/* ---------- призрак: прохождение бота-цепочки летит рядом полупрозрачным — видно маршрут и темп быстрее золота ----------
   Нажатия бота: шаг физики (1/120 с) + кнопка (a — Прогиб, l — Отпустить, t — Группировка, s — Прямое тело, p — Складка),
   заглавная буква — нажал, строчная — отпустил. Физика та же, что у игрока, поэтому призрак повторяет прохождение точь-в-точь.
   Появляется, когда игрок отпустил первую перекладину (там же стартует таймер), и летит в ногу с таймером. */
const GHD={
 sp_chal1:"0A,902a,902L,906l,912S,993s,1089L,1093l,1099S,1148s,1342L,1346l,1352T,1418t,1418A,1435a,1435L,1439l,1445T,1484t,1484A,1927a,1927L,1931l,1937T,2002t,2086L,2090l,2096T,2148t,2231L,2235l,2241T,2311t,2311A,2326a,2326L,2330l",
 sp_chal2:"0A,893a,893L,897l,903T,957t,1036L,1040l,1046T,1100t,1194L,1198l,1204T,1256t,1313L,1317l,1323T,1385t,1461L,1465l,1471T,1528t,1574L,1578l,1584T,1644t,1726L,1730l,1736T,1791t,1843L,1847l,1853T,1916t,1997L,2001l,2007T,2063t,2113L,2117l,2123T,2183t",
 sp_chal3:"0A,885a,885L,889l,895T,947t,1339L,1343l,1349T,1399t,1399A,1413a,1413L,1417l,1470A,1480a,1480L,1484l,1547L,1551l,1557T,1616t,1638L,1642l,1648T,1708t,1775L,1779l,1785T,1845t,1897L,1901l,1907T,1956t,2037L,2041l,2047T,2104t,2164L,2168l,2174T,2231t,2289L,2293l,2299T,2351t",
 sp_chal4:"0A,885a,885L,889l,895T,956t,956A,1457a,1457L,1461l,1467T,1514t,1608L,1612l,1618T,1665t,2129L,2133l,2139T,2166t,2946L,2950l,2956T,3011t,3011A,3502a,3502L,3506l,3512T,3573t,3629L,3633l,3639T,3697t,3998L,4002l,4008T,4044t",
 sp_chal5:"0A,871a,871L,875l,881T,939t,963L,967l,973T,1024t,1091L,1095l,1290L,1294l,1459L,1463l,1469T,1525t,1525A,1543a,1543L,1547l,1553T,1613t,1613A,2084a,2084L,2088l,2094T,2158t",
 sp_chal6:"0A,902a,902L,906l,912S,996s,1081L,1085l,1091T,1129t,1129A,1273a,1273L,1277l,1283T,1351t,1409L,1413l,1419T,1473t,1563L,1567l,1573T,1629t,1681L,1685l,1691T,1763t,1817L,1821l,1827T,1881t,1962L,1966l,1972T,2038t,2080L,2084l,2090T,2152t,2152A,2597a,2597L,2601l,2607T,2671t,2689L,2693l,2699T,2746t,2812L,2816l,2822T,2879t,2879A,3368a,3368L,3372l,3378T,3428t"};
const GHT={sp_chal1:12.38,sp_chal2:10.74,sp_chal3:12.21,sp_chal4:26.32,sp_chal5:10.72,sp_chal6:21.04};   /* время призрака на финише */
const GK={a:"arch",l:"letgo",t:"tuck",s:"straight",p:"pike"},GID=-3,GDT=1/120;
const parseTL=str=>str.split(",").map(x=>{const c=x.slice(-1);return[parseInt(x,10),GK[c.toLowerCase()],c!==c.toLowerCase()]});
const GH={g:null,ch:null,name:"",tl:null,ti:0,s:0,rel:0,end:0,dead:false};
const ghKey=(G,k,v)=>{const was=G.inp[k];G.inp[k]=v;if(v&&!was)G.press(k);if(!v&&was)G.releaseKey(k)};
function ghStep(n){const G=GH.g;for(let i=0;i<n&&!GH.dead;i++){
  while(GH.ti<GH.tl.length&&GH.tl[GH.ti][0]===GH.s){const e=GH.tl[GH.ti++];ghKey(G,e[1],e[2])}
  G.step(GDT);GH.s++;
  for(const e of G.drain())if(e.t==="spawn"||e.t==="fell"||e.t==="reset")GH.dead=true}}   /* сорвался (бывает на другом движке JS) — просто прячем */
function ghReset(){const G=new Game(MAPS);G.loadMap(W.mapIdx);G.spawnList=()=>[{t:"bar",i:0,f:1}];G.spawn(0);G.drain();
  Object.assign(GH,{g:G,ch:W.ch,name:W.M.name,tl:parseTL(GHD[W.M.name]),ti:0,s:0,dead:false});
  const r=GH.tl.find(e=>e[1]==="letgo"&&e[2]);GH.rel=r?r[0]:0;GH.end=Math.round((GH.rel*GDT+GHT[GH.name])/GDT)}
function ghPose(G){const B=G.B;if(!B||!G.st)return null;const c=G.com(),a=[];for(const p in PARTS){const q=B[p].getPosition();a.push(q.x,q.y,B[p].getAngle())}
  return{c:[c.x,c.y],ta:B.torso.getAngle(),tw:G.st.tw||0,f:G.f,a}}
function ghTick(){
  if(SAVE.set.ghost===false||screen!=="game"||RP||!W.M||!W.M.chal||!GHD[W.M.name]){GH.g=null;return null}
  const ch=W.ch;if(!ch)return null;
  if(!GH.g||GH.ch!==ch||GH.name!==W.M.name)ghReset();
  /* до отпускания игрока призрак невидим и раскачивается «за кадром» (по 120 шагов за кадр — без рывков на слабых телефонах) */
  if(GH.s<GH.rel){ghStep(Math.min(120,GH.rel-GH.s));return null}
  if(!ch.run)return null;
  const tgt=ch.done?GH.s+2:GH.rel+Math.round(ch.t/GDT);
  if(GH.s<tgt&&GH.s<GH.end+240)ghStep(Math.min(30,tgt-GH.s));
  if(GH.dead)return null;
  const p=ghPose(GH.g);return p&&{id:GID,cur:p,col:0xffd24a,name:T("c.ghost"),hide:false}}
{const _rn=View3D.prototype.render;View3D.prototype.render=function(t,i){
  if(i&&!i.noMap&&typeof W!=="undefined"&&t===W){let g=null;try{g=ghTick()}catch(e){GH.g=null;if(window.__errs)window.__errs.push("ghost:"+e.message)}
    if(g)i.ghosts=(i.ghosts||[]).concat([g])}
  const r=_rn.call(this,t,i);
  const e=this.ghostMap&&this.ghostMap[GID];
  if(e&&!e.nc){e.nc=1;e.rig.traverse(o=>{if(o.material){o.material.transparent=true;o.material.opacity=.38;o.material.depthWrite=false}});if(e.sp&&e.sp.material)e.sp.material.opacity=.75}
  return r}}
window.__ncGhost=GH;window.__ncGhostData={GHD,GHT};

/* время призрака на экране финиша и переключатель в настройках */
{const st=document.createElement("style");st.textContent="#chMed .gh{font-size:max(11px,2.5vmin);color:#c4c4d0}@media(orientation:portrait){#chMed .gh{font-size:3.4vw}}";document.head.appendChild(st)}
setInterval(()=>{try{const el=document.getElementById("chMed");if(!el||!el.innerHTML||el.querySelector(".gh")||SAVE.set.ghost===false)return;
  const n=W&&W.M&&W.M.name;if(!GHT[n])return;const d=document.createElement("small");d.className="gh";d.textContent=T("c.ghostT",fmtT(GHT[n]));el.appendChild(d)}catch(e){}},250);
{const _rs=renderSettings;renderSettings=function(){_rs.apply(this,arguments);const b=document.getElementById("stBody");if(!b)return;
  mkCtl(b,T("c.ghostSet"),()=>SAVE.set.ghost!==false?1:0,s=>{SAVE.set.ghost=!!s},2,onoff);
  const card=b.querySelector(".card");if(card)b.appendChild(card)}}
}
