/* ---------- Noomic Bot: управление на телефоне и значки вместо эмодзи ----------
   Вставляется скриптом scripts/build_noomic_plus.py после feel.js. Кнопки остаются теми же (id, data-k, клавиши, запись повторов),
   меняется только вид: полупрозрачные, со значком и подписью; настройка «Кнопки» (прозрачные / обычные / плотные).
   Эмодзи в меню, на плашках и в паузе заменены векторными значками (SVG, цвет — currentColor),
   а во всём остальном тексте интерфейса (магазин, гардероб, жесты, повторы, сеть, монеты) их меняет наблюдатель — см. EI. */
{
const CT={ru:{"c.btn":"Кнопки","c.btn0":"Прозрачные","c.btn1":"Обычные","c.btn2":"Плотные"},uk:{"c.btn":"Кнопки","c.btn0":"Прозорі","c.btn1":"Звичайні","c.btn2":"Щільні"},
 en:{"c.btn":"Buttons","c.btn0":"Transparent","c.btn1":"Normal","c.btn2":"Solid"}};
for(const L in I18N)Object.assign(I18N[L],CT[L]||CT.en);

/* ---- значки 24×24, линия 2 ---- */
const sv=(p,f)=>'<svg class="zi" viewBox="0 0 24 24" aria-hidden="true" fill="'+(f?"currentColor":"none")+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+"</svg>";
const IC={
 release:sv('<path d="M3 5h9"/><path d="M7 19L17 9"/><path d="M10.5 9H17v6.5"/>'),
 jump:sv('<path d="M4 20h16"/><path d="M12 16V5"/><path d="M7 10l5-5 5 5"/>'),
 twist:sv('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4.6h-4.6"/><path d="M9 12h6"/>'),
 stick:sv('<path d="M6 4v8a6 6 0 0 0 12 0V4"/><path d="M6 8.5h4M14 8.5h4"/>'),
 reset:sv('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4.6h4.6"/>'),
 arch:sv('<circle cx="16.5" cy="4.5" r="2"/><path d="M15 8c-3.5 2-5.5 6-5 12"/><path d="M15 8c1.5 2.5 1.5 5-1 7"/>'),
 tuck:sv('<circle cx="12" cy="13.5" r="6"/><circle cx="12" cy="4" r="1.9"/><path d="M9 13.5h6"/>'),
 straight:sv('<circle cx="12" cy="3.8" r="1.9"/><path d="M12 7v14"/><path d="M8 10.5h8"/>'),
 pike:sv('<circle cx="6" cy="5" r="1.9"/><path d="M7.5 8L12 20l6-15"/>'),
 twL:sv('<path d="M5 12a7 7 0 1 0 2-5"/><path d="M5 4v5h5"/>'),
 twR:sv('<path d="M19 12a7 7 0 1 1-2-5"/><path d="M19 4v5h-5"/>'),
 ragdoll:sv('<circle cx="12" cy="4" r="1.9"/><path d="M12 7v6l-4 7M12 13l5 6M12 9l-6-2M12 9l5 3"/>'),
 turbo:sv('<path d="M12 3c3 3.5 4.5 6.5 4.5 9.5a4.5 4.5 0 0 1-9 0C7.5 9.5 9 6.5 12 3z"/><path d="M12 12c1 1 1.5 2 1.5 3a1.5 1.5 0 0 1-3 0c0-1 .5-2 1.5-3z"/>'),
 play:sv('<path d="M7 4.5v15l12.5-7.5z"/>',1),
 tasks:sv('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8.5 15l2.2 2.2 4.8-4.7"/>'),
 games:sv('<path d="M6.5 8h11a4 4 0 0 1 3.9 4.9l-1 4.3a2.4 2.4 0 0 1-4 1.2L14 16h-4l-2.4 2.4a2.4 2.4 0 0 1-4-1.2l-1-4.3A4 4 0 0 1 6.5 8z"/><path d="M8 11v3M6.5 12.5h3"/><circle cx="16" cy="11.5" r=".6" fill="currentColor"/><circle cx="17.5" cy="13.5" r=".6" fill="currentColor"/>'),
 edit:sv('<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z"/><path d="M13.5 7l3.5 3.5"/>'),
 replay:sv('<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/>'),
 net:sv('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5M12 3.5C9.5 6 8.5 9 8.5 12s1 6 3.5 8.5"/>'),
 shop:sv('<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>'),
 learn:sv('<path d="M2.5 9L12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v4.5c1.5 1.5 3.5 2.2 5.5 2.2s4-.7 5.5-2.2V11"/><path d="M21.5 9v5"/>'),
 skins:sv('<path d="M8.5 4L4 6.5 5.5 11 7.5 10.2V20h9v-9.8l2 .8L20 6.5 15.5 4c-.5 1.5-1.8 2.5-3.5 2.5S9 5.5 8.5 4z"/>'),
 settings:sv('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.6M12 18.9v2.6M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12h2.6M18.9 12h2.6M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>'),
 globe:sv('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5M12 3.5C9.5 6 8.5 9 8.5 12s1 6 3.5 8.5"/>'),
 key:sv('<circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16.5 6l2.5 2.5M14.5 8l2 2"/>'),
 regrab:sv('<path d="M4 9a8 8 0 0 1 14-3.5"/><path d="M18.5 2v4h-4"/><path d="M20 15a8 8 0 0 1-14 3.5"/><path d="M5.5 22v-4h4"/>'),
 trophy:sv('<path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 6H4.5v1.5a3 3 0 0 0 3 3M16.5 6h3v1.5a3 3 0 0 1-3 3"/><path d="M12 13.5V17M8.5 20.5h7M9.5 17h5v3.5h-5z"/>'),
 camera:sv('<rect x="3" y="7" width="13" height="10.5" rx="2"/><path d="M16 10.5l5-3v9l-5-3"/>'),
 home:sv('<path d="M4 11l8-7 8 7"/><path d="M6.5 9.5V20h11V9.5"/>'),
 /* значки вместо эмодзи в строках интерфейса (см. «эмодзи → значки» ниже) */
 star:sv('<path d="M12 2.9l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.3 6.1-.8z" fill="currentColor" stroke="#a86f00" stroke-width="1.1"/>'),
 coin:sv('<circle cx="12" cy="12" r="8.6" fill="currentColor" stroke="#a86f00" stroke-width="1.2"/><circle cx="12" cy="12" r="5.3" stroke="#a86f00" stroke-width="1.4"/>'),
 bone:sv('<g fill="currentColor" stroke="none"><circle cx="5.9" cy="15.6" r="2.4"/><circle cx="8.4" cy="18.1" r="2.4"/><circle cx="15.6" cy="5.9" r="2.4"/><circle cx="18.1" cy="8.4" r="2.4"/><path d="M6.6 15.9L15.9 6.6l1.5 1.5-9.3 9.3z"/></g>'),
 link:sv('<path d="M10 14a4.2 4.2 0 0 0 6 0l2.8-2.8a4.2 4.2 0 0 0-6-6L11.6 6.4"/><path d="M14 10a4.2 4.2 0 0 0-6 0l-2.8 2.8a4.2 4.2 0 0 0 6 6l1.2-1.2"/>'),
 trash:sv('<path d="M4 6.5h16M9.5 6.5v-2h5v2M6.5 6.5l1 13.5h9l1-13.5M10 10.5v6M14 10.5v6"/>'),
 down:sv('<path d="M12 4v10.5M7.5 10l4.5 4.5 4.5-4.5M5 19.5h14"/>'),
 cloud:sv('<path d="M7.2 18.5a4.3 4.3 0 0 1-.5-8.6 5.6 5.6 0 0 1 10.8-1A4.6 4.6 0 0 1 17 18.5z"/>'),
 save:sv('<path d="M5 4h11l4 4v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M8 4v4.5h7V4M7.5 20v-5.5h9V20"/>'),
 folder:sv('<path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.3a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18z"/><path d="M3.5 10.5h17"/>'),
 users:sv('<circle cx="9" cy="8.5" r="3.3"/><path d="M3 19.5c.6-3.4 3-5.3 6-5.3s5.4 1.9 6 5.3M15.5 5.3a3.3 3.3 0 0 1 0 6.4M17.5 14.4c1.9.6 3.1 2.4 3.5 5.1"/>'),
 map:sv('<path d="M3.5 6.5L9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5-5.5 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>'),
 signal:sv('<circle cx="12" cy="12" r="1.8" fill="currentColor"/><path d="M8.4 8.4a5.1 5.1 0 0 0 0 7.2M15.6 8.4a5.1 5.1 0 0 1 0 7.2M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>'),
 ok:sv('<circle cx="12" cy="12" r="8.6"/><path d="M8 12.4l2.7 2.7 5.3-5.6"/>'),
 wait:sv('<path d="M6.5 3.5h11M6.5 20.5h11M8 3.5c0 4.3 4 5.3 4 8.5s-4 4.2-4 8.5M16 3.5c0 4.3-4 5.3-4 8.5s4 4.2 4 8.5"/>'),
 warn:sv('<path d="M10.3 4.4L2.9 17.5a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.4a2 2 0 0 0-3.4 0z"/><path d="M12 9.5V14M12 17.3v.2"/>'),
 bolt:sv('<path d="M13.5 2.5L5 13.5h6.5l-1 8 8.5-11h-6.5z"/>',1),
 hand:sv('<path d="M7.5 12.5V6.8a1.4 1.4 0 0 1 2.8 0V11M10.3 10.5V4.9a1.4 1.4 0 0 1 2.8 0v5.6M13.1 10.5V5.9a1.4 1.4 0 0 1 2.8 0V12"/><path d="M15.9 11.5V8.7a1.4 1.4 0 0 1 2.8 0V14c0 4-2.7 6.8-6.4 6.8-2.6 0-4.1-1-5.6-3l-2.6-3.6a1.4 1.4 0 0 1 2.2-1.7l1.2 1.5"/>'),
 glass:sv('<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M12 4v16M4 12h16"/>'),
 palette:sv('<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.5 0 2.2-1.1 1.7-2.3-.6-1.4.3-2.7 1.8-2.7h1.7a3.3 3.3 0 0 0 3.3-3.3C20.5 7.3 16.7 3.5 12 3.5z"/><g fill="currentColor" stroke="none"><circle cx="7.8" cy="11.2" r="1.2"/><circle cx="10.2" cy="7.4" r="1.2"/><circle cx="14.8" cy="7.6" r="1.2"/></g>'),
 hat:sv('<path d="M3 17.5c2.5 1.6 15.5 1.6 18 0M7 17.2V6c0-.9 2.2-1.7 5-1.7s5 .8 5 1.7v11.2M7 13.5c2.7 1 7.3 1 10 0"/>'),
 cape:sv('<path d="M8.5 4.5h7"/><path d="M8.5 4.5C7.8 9.6 6.2 15 4 20c2.7-1.3 5.3-1.3 8 0 2.7-1.3 5.3-1.3 8 0-2.2-5-3.8-10.4-4.5-15.5"/><path d="M10.5 4.5L12 8l1.5-3.5"/>'),
 sky:sv('<path d="M9 3v1.5M3.5 8.5H5M5 4.5l1 1M13 4.5l-1 1"/><path d="M5.6 11.3A3.9 3.9 0 1 1 12.4 8"/><path d="M9 19.5a3.3 3.3 0 0 1-.3-6.6 4.8 4.8 0 0 1 9.2 1 2.9 2.9 0 0 1-.3 5.6z"/>'),
 glasses:sv('<path d="M2.5 9.5h19"/><path d="M4 9.5h7.5c0 3.8-1.3 6-3.8 6S4 13.3 4 9.5zM12.5 9.5H20c0 3.8-1.3 6-3.8 6s-3.7-2.2-3.7-6z" fill="currentColor"/>'),
 shoe:sv('<path d="M3 17.5V9.5l4-1.2 2.2 2.6 3.6 1.4 5.6 1.3a2.7 2.7 0 0 1 2.1 2.6v1.3z"/><path d="M3 15h17.9M9.8 11.6l1.4-1.8M12.6 12.7l1.3-1.7"/>'),
 sparkle:sv('<path d="M10 3.5l1.6 4.6 4.6 1.6-4.6 1.6-1.6 4.6-1.6-4.6-4.6-1.6 4.6-1.6z"/><path d="M18 14v6M15 17h6"/>'),
 party:sv('<path d="M4 20.5l3.6-10.8 7.2 7.2z"/><path d="M13.6 4.2c-.9 1.6-.5 3 .9 3.8M19.8 10.4c-1.6-.9-3-.5-3.8.9M17 3.5v1.6M21 7.5h-1.6M19.4 4.6l-1 1"/>'),
 /* жесты */
 victory:sv('<circle cx="12" cy="5" r="2.1"/><path d="M12 8.6v6.6M12 10.6L6.8 5.2M12 10.6l5.2-5.4M12 15.2l-3.3 5.8M12 15.2l3.3 5.8"/>'),
 wave:sv('<circle cx="10" cy="5" r="2.1"/><path d="M10 8.3v6.9M10 10.3l-3.5 4M10 10.3l4.6-4.6M10 15.2l-3 5.8M10 15.2l3 5.8M17.5 2.8c1.3.7 2.2 1.7 2.7 3M16.8 6.2c.6.3 1 .8 1.3 1.4"/>'),
 bow:sv('<circle cx="18.3" cy="13" r="2.1"/><path d="M8.5 11.5c2.5-1.4 5-1.4 7.2-.2M14.4 11.1l.3 6.4M8.5 11.5L8 20.5M8.5 11.5l1.8 9"/>'),
 run:sv('<circle cx="15" cy="4.5" r="2.1"/><path d="M13.8 7.7L11 13.5M13.2 9l4.2 2.3 2.1-1.8M13.2 9l-4.3.3-2.2 2.6M11 13.5l4 2.5-1.2 4.8M11 13.5l-2.8 3.6H4.5"/>'),
 dance:sv('<circle cx="11" cy="4.5" r="2.1"/><path d="M11.5 7.6l-.8 6.9M11.3 9.3l4.5-4.3M11.3 9.6l-3.8 2.3 1.6 1.8M10.7 14.5l-2.8 6.3M10.7 14.5l5.3 3.3 2.5-1.3"/>'),
 breakd:sv('<circle cx="12" cy="18.6" r="2.1"/><path d="M12 15.4V8.5M12 8.5L7.5 3.5M12 8.5l5-3M12 13.4l-4.6 5.6M12 13.4l4.6 5.6"/>'),
 bird:sv('<path d="M2.5 9.5c2.8-2.6 6.2-2.4 9.5 1.6 3.3-4 6.7-4.2 9.5-1.6M8.5 15.5c1.6-1.4 3.6-1.3 5.5.9 1.4-1.6 2.8-1.8 4-1.2"/>'),
 mill:sv('<path d="M12 12V3.5l4.5 4zM12 12h8.5l-4 4.5zM12 12v8.5l-4.5-4zM12 12H3.5l4-4.5z"/>')};
window.__ncIcons=IC;
/* слабый телефон при первом запуске: сразу чуть меньше пикселей (QL 1 = 80%), дальше авто-качество подстроит само.
   Только Android/Chromium сообщает память; на iPhone ничего не меняем */
try{if(SAVE.set.q==null){const mem=navigator.deviceMemory,cores=navigator.hardwareConcurrency;if((mem&&mem<=3)||(cores&&cores<=2))QL=Math.max(QL,1)}}catch(e){}
const EMO=/^[\s←-⇿⌀-⏿①-➿⤀-⯿〰〽️‍\u{1F000}-\u{1FAFF}]+/u;
const strip=s=>String(s||"").replace(EMO,"").trim();
const $$=id=>document.getElementById(id);

/* ---- кнопки в игре: значок + подпись ---- */
const ZI={zStick:"stick",zReset:"reset",zArch:"arch",zTuck:"tuck",zStr:"straight",zPike:"pike",zTl:"twL",zTr:"twR",zRag:"ragdoll",zTurboL:"turbo",zTurboA:"turbo"};
function zoneSet(id,icon,label){const b=$$(id);if(!b)return;const lab=strip(label!=null?label:b.textContent);if(b.dataset.zl===icon+"|"+lab&&b.querySelector(".zi"))return;
  b.dataset.zl=icon+"|"+lab;b.innerHTML=IC[icon]+'<span class="zl">'+lab.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]))+"</span>"}
function decorZones(){for(const id in ZI)zoneSet(id,ZI[id]);goIcon(true)}
/* «Отпустить» меняет смысл: на перекладине — отпустить, стоя — прыжок, в воздухе — винт */
let goMode="";
function goIcon(force){const st=(typeof W!=="undefined"&&W&&W.st)||null,m=st?st.mode:"bar";if(!force&&m===goMode&&$$("zGo").querySelector(".zi"))return;goMode=m;
  zoneSet("zGo",m==="bar"?"release":m==="stuck"?"jump":"twist",T(m==="bar"?"b.letgo":m==="stuck"?"b.unstick":"b.twist"))}
{const _gl=goLabel;goLabel=function(){if(!W.st)return;goIcon(false)}; void _gl}
{const _al=applyLang;applyLang=function(){_al.apply(this,arguments);try{decorZones();decorMenu()}catch(e){console.warn("decor",e)}}}
{const _as=applySettings;applySettings=function(){_as.apply(this,arguments);try{for(const id of["zTurboL","zTurboA"]){const b=$$(id);if(b)zoneSet(id,"turbo",b.textContent)}btnLook()}catch(e){}}}

/* ---- вид кнопок ---- */
function btnLook(){const g=$$("game");if(!g)return;const v=SAVE.set.btn==null?1:SAVE.set.btn|0;g.dataset.zb=v}
{const st=document.createElement("style");st.textContent=
 "#game .zone{flex-direction:column;gap:.7vmin;padding:.4vmin!important;transition:background .08s,transform .08s;backdrop-filter:none!important}"+
 "#game .zone .zi{width:max(18px,4.6vmin);height:max(18px,4.6vmin);flex:none;filter:drop-shadow(0 1px 1px #0008)}#game .zone .zl{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:max(11px,2.7vmin);line-height:1.1}"+
 "#game[data-zb='0'] .zone{background:#0b0b1024!important;box-shadow:inset 0 0 0 1.5px #ffffff3d!important}"+
 "#game[data-zb='1'] .zone{background:#0b0b1052!important;box-shadow:inset 0 0 0 1.5px #ffffff47,0 .3vmin 1.2vmin #0003!important}"+
 "#game[data-zb='2'] .zone{background:#0b0b10c2!important;box-shadow:inset 0 0 0 1.5px #ffffff4d,0 .4vmin 1.6vmin #0006!important}"+
 "#game .zone.down{background:#ffffffe0!important;color:#0b0b0f!important;text-shadow:none!important;transform:scale(.97)}#game .zone.down .zi{filter:none}"+
 "#game #zMenu .zi,#game #zMenu2 .zi{width:60%;height:60%}"+
 /* камера в паузе: без размера SVG раздувался на весь экран */
 "#pCam{display:inline-flex!important;align-items:center;justify-content:center}#pCam .zi{width:1.5em;height:1.5em;flex:none}"+
 /* в горизонтали дубль кнопки паузы стоял поверх «Отпустить» — переносим вправо от левой колонки */
 "@media(orientation:landscape){#zMenu2{left:calc(env(safe-area-inset-left) + 1% + 15.6% + 1.6vmin)!important;top:2.4vmin!important}}"+
 "@media(orientation:portrait){#game .zone{gap:1vw}#game .zone .zi{width:6.2vw;height:6.2vw}#game .zone .zl{font-size:3.3vw}#adv .zone .zl{font-size:2.9vw}#adv .zone .zi{width:5vw;height:5vw}#zTurboL .zi,#zTurboA .zi{display:none}}"+
 /* значки в меню */
 ".ic .zi,.mi .zi{width:1em;height:1em;vertical-align:-.12em}#menu button .zi{flex:none}#menu .ic{display:inline-flex;align-items:center;justify-content:center}"+
 ".mi{display:inline-flex;align-items:center;justify-content:center;margin-right:.45em}.mi .zi{width:1.05em;height:1.05em}"+
 ".sbadge i .zi{width:1em;height:1em;vertical-align:-.14em}#flag .zi{width:1.05em;height:1.05em;margin-right:.35em;vertical-align:-.16em}"+
 /* значки, которыми заменены эмодзи в тексте: размер — от шрифта строки */
 /* !important: чужие правила вида «.skc span{font-size:…}» не должны задевать значок — он всегда в шрифт строки */
 ".ei{display:inline-block!important;font-size:inherit!important;width:1.12em!important;height:1.12em!important;vertical-align:-.2em;line-height:0!important;flex:none;margin:0!important;padding:0!important;position:static!important;background:none!important;border:0!important}"+
 ".ei .ez{width:100%;height:100%;display:block;overflow:visible}"+
 ".ei-star,.ei-coin{color:#ffd24a}.ei-ok{color:#4ade80}.ei-warn{color:#fbbf24}.ei-play{width:.82em!important;height:.82em!important;vertical-align:-.08em}"+
 ".eflag{font-weight:900;font-style:normal;letter-spacing:.02em}";
 document.head.appendChild(st)}

/* ---- меню, плашки, пауза: эмодзи → значки ---- */
function setIc(id,icon,label){const b=$$(id);if(!b)return;const lab=strip(label!=null?label:b.textContent);b.innerHTML='<span class="mi">'+IC[icon]+"</span><span>"+lab+"</span>"}
function decorMenu(){
  const p=$$("mPlay");if(p&&!p.querySelector(".zi"))p.innerHTML='<span class="mi" style="font-size:.7em">'+IC.play+"</span><span>"+T("menu.play")+"</span>";
  const tk=$$("mTasks");if(tk&&!tk.querySelector(".zi")){const pb=$$("mPb");const s=tk.querySelector("span");if(s)s.innerHTML='<span class="mi">'+IC.tasks+"</span>"+strip(s.textContent);if(pb&&pb.parentNode!==tk)tk.appendChild(pb)}
  const mo=$$("mMore");if(mo){const ic=mo.querySelector(".ic");if(ic&&!ic.querySelector(".zi"))ic.innerHTML=IC.games}
  const mk=$$("mMk");if(mk&&!mk.querySelector(".zi")){const s=mk.querySelector("span");mk.innerHTML='<span class="mi">'+IC.edit+"</span>";if(s)mk.appendChild(s)}
  setIc("mRp","replay");setIc("mNet","net");
  for(const[id,ic]of[["mShop","shop"],["mLearn","learn"],["mSkins","skins"],["mSet","settings"]]){const b=$$(id),i=b&&b.querySelector(".ic");if(i&&!i.querySelector(".zi"))i.innerHTML=IC[ic]}
  const f=$$("flag");if(f&&!f.querySelector(".zi"))f.innerHTML=IC.globe+String(LANG||"ru").toUpperCase();
  const cd=$$("mCode");if(cd&&!cd.querySelector(".zi"))setIc("mCode","key");
  for(const el of document.querySelectorAll(".sbadge i")){if(el.querySelector(".zi"))continue;const gold=el.parentNode.classList.contains("gold");el.innerHTML=gold?IC.trophy:IC.regrab}}
{const _rm=renderMenu;renderMenu=function(){_rm.apply(this,arguments);try{decorMenu()}catch(e){}}}
{const _uc=updCnt;updCnt=function(){_uc.apply(this,arguments);try{for(const el of document.querySelectorAll("#cstat .sbadge i"))if(!el.querySelector(".zi"))el.innerHTML=el.parentNode.classList.contains("gold")?IC.trophy:IC.regrab}catch(e){}}}
{const _sh=show;show=function(t){_sh.apply(this,arguments);try{if(t==="pause"){const c=$$("pCam");if(c&&!c.querySelector(".zi"))c.innerHTML=IC.camera;const h=$$("pHome");if(h&&!h.querySelector(".zi"))h.innerHTML='<span class="mi">'+IC.home+"</span>"+strip(h.textContent).replace(/^⌂\s*/,"")}if(t==="menu")decorMenu()}catch(e){}}}

/* ---- настройка «Кнопки» ---- */
{const _rs=renderSettings;renderSettings=function(){_rs();const b=$$("stBody");if(!b)return;
  const r=mkCtl(b,T("c.btn"),()=>SAVE.set.btn==null?1:SAVE.set.btn|0,s=>{SAVE.set.btn=s;btnLook()},3,s=>T("c.btn"+s));b.insertBefore(r,b.children[1]||null)}}
{const _rp=renderPause;renderPause=function(){_rp.apply(this,arguments);try{const i=$$("pR");if(i)mkCtl(i,T("c.btn"),()=>SAVE.set.btn==null?1:SAVE.set.btn|0,s=>{SAVE.set.btn=s;btnLook()},3,s=>T("c.btn"+s))}catch(e){}}}

/* ---- эмодзи → значки во всём остальном тексте ----
   Строки игры (13 языков: магазин, гардероб, жесты, повторы, облако карт, сеть, подсказки, монеты, травмы) по-прежнему
   пишутся с эмодзи. Наблюдатель меняет их на SVG сразу, как текст попал на страницу (до отрисовки, без мигания).
   Поля ввода, <select>, холсты и сами SVG не трогаем; новый эмодзи — добавить пару в EI и значок в IC. */
const EI={"⭐":"star","🌟":"star","🪙":"coin","🦴":"bone","🔗":"link","🔑":"key","🗑":"trash","⬇":"down","☁":"cloud","💾":"save","📂":"folder","📁":"folder",
 "🌐":"globe","👕":"skins","🎮":"games","👥":"users","🗺":"map","📡":"signal","✅":"ok","⏳":"wait","⌛":"wait","⚠":"warn","⚡":"bolt","🚀":"turbo","🔄":"regrab",
 "🏆":"trophy","🎬":"replay","📅":"tasks","🛍":"shop","🎓":"learn","⚙":"settings","🎥":"camera","✋":"hand","🪟":"glass","🎨":"palette","🎩":"hat","🦸":"cape",
 "🌤":"sky","🕶":"glasses","👟":"shoe","✨":"sparkle","🎉":"party","🙌":"victory","👋":"wave","🙇":"bow","🕊":"bird","🏃":"run","💃":"dance","🕺":"breakd","🌀":"mill","▶":"play"};
/* флаги (пара букв-указателей 🇷🇺) — в список языков: вместо картинки-эмодзи код страны буквами, как на кнопке языка */
const EIX=new RegExp("(?:"+Object.keys(EI).join("|")+")️?|[\\u{1F1E6}-\\u{1F1FF}]{2}","gu"),EIT=new RegExp(EIX.source,"u");
const eiRep=m=>{const a=m.codePointAt(0);if(a>=0x1F1E6&&a<=0x1F1FF){const b=m.codePointAt(2);return '<b class="eflag">'+String.fromCharCode(65+a-0x1F1E6,65+b-0x1F1E6)+"</b>"}return eiHtml(EI[m.replace("️","")])};
const ESKIP=/^(SCRIPT|STYLE|TEXTAREA|OPTION|SELECT|INPUT|CANVAS|TITLE|NOSCRIPT|svg)$/;
const eiHtml=k=>'<span class="ei ei-'+k+'">'+IC[k].replace('class="zi"','class="ez"')+"</span>";
const escT=s=>s.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
function eiText(t){const s=t.nodeValue,p=t.parentNode;
  if(!s||!p||p.nodeType!==1||!EIT.test(s)||ESKIP.test(p.nodeName)||p.closest("svg,select,textarea,[contenteditable],[data-noei]"))return;
  const tmp=document.createElement("span");tmp.innerHTML=escT(s).replace(EIX,eiRep);
  const f=document.createDocumentFragment();while(tmp.firstChild)f.appendChild(tmp.firstChild);p.replaceChild(f,t)}
/* обход: скрипты, стили и SVG пропускаем целиком (2 = REJECT), текст с эмодзи берём (1), остальное — смотрим внутрь (3) */
const eiF={acceptNode:x=>x.nodeType===1?(ESKIP.test(x.nodeName)?2:3):(EIT.test(x.nodeValue)?1:3)};
function eiTree(n){if(!n||!n.isConnected)return;if(n.nodeType===3){eiText(n);return}if(n.nodeType!==1||ESKIP.test(n.nodeName))return;
  const w=document.createTreeWalker(n,5,eiF),a=[];let t;while((t=w.nextNode()))a.push(t);for(const x of a)eiText(x)}
try{new MutationObserver(rs=>{for(const r of rs){if(r.type==="characterData")eiText(r.target);else for(const n of r.addedNodes)eiTree(n)}})
  .observe(document.body||document.documentElement,{childList:true,subtree:true,characterData:true});eiTree(document.body)}catch(e){}
window.__ncEmoji=eiTree;

addEventListener("DOMContentLoaded",()=>{try{decorZones();decorMenu();btnLook();eiTree(document.body)}catch(e){}});
addEventListener("load",()=>{try{decorZones();decorMenu()}catch(e){}});
}
