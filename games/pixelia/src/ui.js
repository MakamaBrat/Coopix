'use strict';
/* ПИКСЕЛИЯ — интерфейс: верхняя панель, кисти, панели, цели Мудреца, галерея, заставка */
(function () {
  const $ = (s) => document.querySelector(s);
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  /* в кириллической части шрифта у заглавной «К» лишний акцент — подменяем её латинской K, глифы одинаковые */
  const fixK = (n) => { if (n.nodeType === 3) { if (n.data.indexOf('К') >= 0) n.data = n.data.replace(/К/g, 'K'); } else if (n.childNodes) n.childNodes.forEach(fixK); };
  new MutationObserver((ms) => ms.forEach((m) => { m.addedNodes.forEach(fixK); if (m.type === 'characterData') fixK(m.target); })).observe(document.getElementById('app'), { childList: true, subtree: true, characterData: true });
  const mem = {};
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pixelia.' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } },
    set(k, v) { try { localStorage.setItem('pixelia.' + k, JSON.stringify(v)); return true; } catch (e) { mem[k] = v; return false; } }
  };
  const G = Object.assign({ sel: 'WATER', size: 3, shape: 'round', mode: 'brush', replace: false, paused: false, speed: 1, lens: false, cs: 0, sound: true, time: .3, tcycle: true, biome: 'auto', sday: 12, dsec: 240, slen: 2, wauto: true, hot: [], lastEl: {}, weather: 0, wind: 0, cat: 1 }, store.get('set', {}));
  if (!G.cal3) { G.slen = 3; G.cal3 = 1; }   /* календарь: по умолчанию сезон — 3 дня */
  if (!G.lastEl || typeof G.lastEl !== 'object') G.lastEl = {};
  /* старые сохранения хранили тему неба: переводим в время суток */
  { const sv = store.get('set', {}); if (sv.time === undefined && sv.theme) { G.time = { night: .02, day: .5, dusk: .74, cave: .3 }[sv.theme] || .3; if (sv.theme === 'cave') G.biome = 'cave'; } }
  /* человечек всегда под рукой на нижней полке */
  G.sel = 'EARTH'; G.paused = false; G.menuPause = false; G.lens = false; G.weather = 0; G.wind = 0; G.camp = false; G.mode = 'brush';   /* настройки кисти убраны: всегда обычная кисть, размер — в окне выбора */
  let prog = store.get('prog', null) || { day: 1, unlocked: ['EARTH', 'WATER', 'STONE', 't:HUMAN'], done: {}, finished: false };
  const saveSet = () => store.set('set', { sel: G.sel, size: G.size, shape: G.shape, mode: G.mode, replace: G.replace, speed: 1, cs: G.cs, sound: G.sound, time: Sky.time, tcycle: G.tcycle, biome: G.biome, sday: Sky.day, dsec: Sky.Y.daySec, slen: Sky.Y.slen, cal3: 1, cal2: 1, wauto: G.wauto, lastEl: G.lastEl, recent: G.recent, real: !!G.real, cat: G.cat, big: G.big, calm: G.calm, quiet: G.quiet });
  if (prog.unlocked && prog.unlocked.indexOf('t:HUMAN') < 0) prog.unlocked.push('t:HUMAN');
  const saveProg = () => store.set('prog', prog);
  /* доступность: крупный интерфейс и меньше анимаций (настройки) */
  function applyA11y() { document.documentElement.classList.toggle('big-ui', !!G.big); document.documentElement.classList.toggle('calm-ui', !!G.calm); }
  applyA11y();

  /* ---------- названия и иконки ---------- */
  const TOOL_ICON = { ERASE: 'eraser', LIGHTNING: 'bolt', METEOR: 'meteor', BLAST: 'bomb', WIND: 'wind', HEAT: 'flame', COLD: 'snow', HUMAN: 'human', ZOMBIE: 'zombie' };
  const isTool = (k) => k.charAt(0) === 't' && k.charAt(1) === ':';
  const exists = (k) => isTool(k) ? !!TOOLS[k.slice(2)] : E[k] !== undefined;
  const nameOf = (k) => isTool(k) ? TOOLS[k.slice(2)].name : NAME[E[k]];
  const hintOf = (k) => isTool(k) ? TOOLS[k.slice(2)].hint : HINT[E[k]];
  const formOf = (k) => isTool(k) && TOOLS[k.slice(2)] && TOOLS[k.slice(2)].form;
  const faunaOf = (k) => isTool(k) && TOOLS[k.slice(2)] && TOOLS[k.slice(2)].fauna;
  const iconOf = (k) => faunaOf(k) && typeof Fauna !== 'undefined' && Fauna.icon(faunaOf(k)) ? Fauna.icon(faunaOf(k)) : k === 't:HUMAN' || k === 't:ZOMBIE' || k === 't:CHILD' ? People.icon('ref', k === 't:ZOMBIE') : formOf(k) ? People.icon(formOf(k)) : isTool(k) ? (UIA.icon[k] || (typeof Arms !== 'undefined' && Arms.icon(k.slice(2))) || Icons.ui(TOOL_ICON[k.slice(2)])) : Icons.el(k);
  const img = (src, cls) => Icons.img(src, cls);
  const catIcon = (c) => UIA.icon['cat:' + c.icon] || ({ pile: Icons.el('SAND'), drop: Icons.el('WATER'), puff: Icons.el('STEAM'), block: Icons.el('STONE'), seed: Icons.el('SEED'), bulb: Icons.el('LAMP'), bolt: Icons.ui('bolt'), paw: (typeof Fauna !== 'undefined' && Fauna.icon('cat')) || Icons.el('SEED'), people: People.icon('ref'), costumes: People.icon('king') })[c.icon];

  /* ---------- кампания ---------- */
  const DAYS = [
    { say: 'Здравствуй, творец! Начнём с простого: смешай землю с водой и подожди — а течение воды крошит камень в щебень.', goals: [{ t: 'Сделай грязь', h: 'Полей землю водой', ok: (c) => c[E.MUD] >= 8 }, { t: 'Получи песок', h: 'Пусти воду течь по камню', ok: (c) => c[E.SAND] >= 4 }], unl: ['SEED', 'FIRE', 'SAND'] },
    { say: 'Семя на влажной земле даст дерево. А огонь… огонь всё превращает в пепел.', goals: [{ t: 'Вырасти дерево', h: 'Семя на земле рядом с водой', ok: (c) => c[E.WOOD] >= 14 && c[E.LEAF] >= 10 }, { t: 'Сожги что-нибудь дотла', h: 'Нужен пепел', ok: (c) => c[E.ASH] >= 3 }], unl: ['OIL', 'LAVA', 'WOOD', 'LEAF', 'ASH', 'CONE', 'FSEED'] },
    { say: 'Лава плавит песок в стекло, а вода от жара превращается в пар. Вот и Жар с Холодом — береги их!', goals: [{ t: 'Сделай стекло', h: 'Песок + лава', ok: (c) => c[E.GLASS] >= 4 }, { t: 'Получи пар', h: 'Лава и вода', ok: (c) => c[E.STEAM] >= 8 }], unl: ['SALT', 'SNOW', 'GLASS', 'STEAM', 'SMOKE', 't:HEAT', 't:COLD'] },
    { say: 'Холод превращает воду в лёд, а соль делает воду тяжёлой и солёной.', goals: [{ t: 'Заморозь воду', h: 'Инструмент «Холод»', ok: (c) => c[E.ICE] >= 8 }, { t: 'Сделай рассол', h: 'Соль + вода', ok: (c) => c[E.BRINE] >= 6 }], unl: ['ICE', 'BRINE', 'METAL', 'BATT', 'LAMP', 'SPARK', 'GUNP', 't:BLAST'] },
    { say: 'Ток бежит по металлу и воде. А порох… порох любит шумные праздники.', goals: [{ t: 'Зажги лампу', h: 'Батарея → металл → лампа', ok: (c, x) => x.lit >= 1 }, { t: 'Устрой взрыв', h: 'Порох, газ или инструмент', ok: () => Sim.stats.blasts >= 1 }], unl: ['t:LIGHTNING', 't:WIND', 'ACID', 'GAS', 'WALL', 'MUD'] },
    { say: 'Небо — твоё. Позови грозу и ударь молнией!', goals: [{ t: 'Ударь молнией', h: 'Сила «Молния» или гроза', ok: () => Sim.stats.lightning >= 1 }, { t: 'Выпусти светляков', h: 'Пять светляков в небе', ok: (c) => c[E.FLY] >= 5 }], unl: ['t:METEOR', 'FLY', 'CLONE', 'VOID', 't:HUMAN', 't:ZOMBIE'] }
  ];
  const RECIPE = { MUD: 'Полей землю водой.', SAND: 'Пусти воду течь по камню — он крошится.', GLASS: 'Расплавь песок лавой или ударь молнией.', STEAM: 'Нагрей воду или полей её лавой.', ICE: 'Охлади воду «Холодом».', BRINE: 'Растворить соль в воде.', ASH: 'Сожги дерево.', SMOKE: 'Что-нибудь подожги.', WOOD: 'Вырасти дерево из семени.', LEAF: 'Вырасти дерево из семени.' };
  function isUnlocked(k) { if (formOf(k)) k = 't:HUMAN'; return !G.camp || prog.unlocked.indexOf(k) >= 0 || k === 't:ERASE'; }
  function unlockKeys(list) { let n = 0; for (const k of list) if (prog.unlocked.indexOf(k) < 0) { prog.unlocked.push(k); n++; } return n; }
  function lockHint(k) {
    if (RECIPE[k]) return 'Закрыто. ' + RECIPE[k];
    for (let d = 0; d < DAYS.length; d++) if (DAYS[d].unl.indexOf(k) >= 0) return 'Закрыто. Откроется после дня ' + (d + 1) + '.';
    return 'Закрыто.';
  }
  let goalTick = 0;
  function checkGoals() {
    if (!G.camp) return;
    const c = Sim.census(), A = Sim.A; let lit = 0;
    if (c[E.LAMP]) for (let i = 0; i < A.type.length; i++) if (A.type[i] === E.LAMP && A.life[i] > 0) lit++;
    let found = [];
    for (let t = 1; t < ID_LIST.length; t++) { const k = ID_LIST[t]; if (c[t] > 0 && NAME[t] && t !== E.SPROUT && t !== E.SKY && t !== E.WALL && prog.unlocked.indexOf(k) < 0) { prog.unlocked.push(k); found.push(NAME[t]); } }
    if (found.length) { toast('Открыто: ' + found.join(', '), true); Snd.sfx('ok'); saveProg(); renderBar(); }
    const d = DAYS[Math.min(prog.day, DAYS.length) - 1]; if (!d || prog.finished) return;
    let all = true;
    d.goals.forEach((g, i) => {
      const key = prog.day + ':' + i;
      if (!prog.done[key]) { if (g.ok(c, { lit })) { prog.done[key] = 1; toast('Цель выполнена: ' + g.t, true); Snd.sfx('ok'); saveProg(); updateHud(); if (openedPanel === 'goals') openPanel('goals', true); } else all = false; }
    });
    if (all) finishDay(d);
  }
  function finishDay(d) {
    const n = unlockKeys(d.unl);
    toast('День ' + prog.day + ' пройден!' + (n ? ' Новые элементы: ' + n : ''), true);
    if (prog.day >= DAYS.length) { prog.finished = true; prog.unlocked = ID_LIST.filter((k) => NAME[E[k]]).concat(Object.keys(TOOLS).map((t) => 't:' + t)); } else prog.day++;
    saveProg(); updateHud(); renderBar();
    setTimeout(() => openPanel('goals', true), 1200);
  }

  /* ---------- мир ---------- */
  const field = $('#field'), stage = $('#stage'), ring = $('#ring'), fx = $('#fx'), fxc = fx.getContext('2d');
  let W = 0, H = 0, cs = 4;
  /* Размер мира не зависит от устройства: всегда ~42 000 клеток, меняется только форма (под экран). Клетка = целое число физических пикселей, поэтому без размытия и одинаково на телефоне и ПК. */
  const CELLS = 42000, GROW = 1.2, WIDER = 1.21;   /* WIDER: мир на 21% шире экрана (дважды по 10%) — края за экраном, видна середина, к краям — «Рукой» */   /* GROW: мир крупнее на 20% по ширине и высоте — клетка дробная (pixelated) */
  function gridFor() {
    /* поле всегда закрывает сцену целиком (без пустых полос): клетка — прежний целый размер, делённый на GROW (дробная),
       клеток примерно CELLS (не больше 1,6×), край обрезается меньше чем на клетку.
       На вертикальном телефоне мир шире экрана (как альбомный), по нему водят пальцем «Рукой» или двумя пальцами. */
    const dpr = window.devicePixelRatio || 1, sw = Math.max(120, stage.clientWidth), sh = Math.max(120, gapBox().h);   /* clientWidth — без учёта трансформаций; по высоте — просвет между полосами кнопок */
    const wide = sw < sh * .9, vw = wide ? sh * 1.35 : sw;
    let sc = Math.max(1, Math.round(Math.sqrt(vw * sh * dpr * dpr / CELLS)));
    while (Math.ceil(vw * dpr / sc) * Math.ceil(sh * dpr / sc) > CELLS * 1.6) sc++;
    sc /= GROW;   /* ровно +20% клеток по каждой стороне: клетка — дробное число пикселей, пиксели местами чуть разной толщины */
    return { c: sc / dpr, w: Math.max(60, Math.ceil(vw * dpr / sc * WIDER)), h: Math.max(40, Math.ceil(sh * dpr / sc)), wide };
  }
  /* ---------- зум и сдвиг поля: колесо, щипок двумя пальцами, правая кнопка, кнопки в панели «Мир» ---------- */
  const view = { z: 1, x: 0, y: 0 }; let shakeT = '', gapOY = 0;
  /* просвет между верхней и нижней полосой кнопок (сами полосы лежат поверх сцены). Весь мир (масштаб 1) помещается ровно в просвет,
     и тогда полосы видны; приблизили — мир уходит под прозрачные кнопки, полоса появляется, только если под ней край мира */
  function gapBox() {
    const st = stage.getBoundingClientRect(), hr = hud.getBoundingClientRect(), br = bar.getBoundingClientRect();
    const top = Math.max(0, Math.min(st.height / 3, hr.bottom - st.top)), bot = bar.offsetHeight ? Math.max(0, Math.min(st.height / 3, st.bottom - br.top)) : 0;
    return { top, bot, h: Math.max(80, st.height - top - bot) };
  }
  /* наименьшее приближение, при котором мир закрывает всю сцену (и место под полосами) */
  const zCover = () => Math.max(1, (stage.clientHeight || 0) / Math.max(1, H * cs));
  function clampView() {
    const hw = W * cs / 2, hh = H * cs / 2, sw = stage.clientWidth || 0, sh = stage.clientHeight || 0, g = gapBox();
    view.z = Math.max(1, Math.min(8, view.z));
    const full = view.z > 1.001; if (full) view.z = Math.max(view.z, zCover()); else view.z = 1;
    /* весь мир — в просвете между полосами (полосы видны); приближен — на весь экран под прозрачными кнопками. Край мира не заходит внутрь */
    gapOY = full ? 0 : (g.top - g.bot) / 2;
    const mx = Math.max(0, hw * view.z - sw / 2), my = Math.max(0, hh * view.z - (full ? sh : g.h) / 2); view.x = Math.max(-mx, Math.min(mx, view.x)); view.y = Math.max(-my, Math.min(my, view.y));
    const ap = document.getElementById('app'); ap.classList.toggle('bar-top', !full); ap.classList.toggle('bar-bot', !full);
  }
  /* полоса прокрутки внизу экрана (на телефоне): бегунок — видимая часть мира; тянешь бегунок или касаешься полосы — мир едет. Видна, только когда мир шире экрана */
  const panBar = h('div', 'panbar'), panThumb = h('div', 'pb-thumb'); panThumb.innerHTML = '<i></i><i></i><i></i>'; panBar.appendChild(panThumb);
  panBar.setAttribute('role', 'scrollbar'); panBar.setAttribute('aria-label', 'Сдвинуть мир влево-вправо'); stage.appendChild(panBar);
  let panMx = 0, panGrab = null;
  const panGeo = () => { const r = panBar.getBoundingClientRect(), tw = panThumb.offsetWidth || 40; return { r, tw, run: Math.max(1, r.width - tw - 6) }; };
  function panTo(clientX) { const g = panGeo(), f = Math.max(0, Math.min(1, (clientX - g.r.left - 3 - panGrab) / g.run)); if (followId != null) setFollow(null); view.x = panMx * (1 - 2 * f); applyView(); }
  panBar.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); const tr = panThumb.getBoundingClientRect(); panGrab = e.target === panThumb || panThumb.contains(e.target) ? e.clientX - tr.left : tr.width / 2; panBar.classList.add('drag'); try { panBar.setPointerCapture(e.pointerId); } catch (er) { } panTo(e.clientX); });
  panBar.addEventListener('pointermove', (e) => { if (panGrab != null) panTo(e.clientX); });
  const panEnd = () => { panGrab = null; panBar.classList.remove('drag'); }; panBar.addEventListener('pointerup', panEnd); panBar.addEventListener('pointercancel', panEnd);
  function syncPanBar() {
    const sw = stage.clientWidth || 0, ww = W * cs * view.z; panMx = Math.max(0, ww / 2 - sw / 2); panBar.classList.toggle('show', panMx > 4); if (panMx <= 4) return;
    const bw = panBar.clientWidth || 300, tw = Math.max(36, Math.min(bw - 6, bw * sw / ww)); panThumb.style.width = tw + 'px';
    panThumb.style.transform = 'translateX(' + ((1 - view.x / panMx) / 2 * Math.max(0, bw - tw - 6)).toFixed(1) + 'px)';
  }
  function applyView() { clampView(); field.style.transform = (view.z === 1 && !view.x && !view.y && !gapOY ? '' : 'translate(' + view.x.toFixed(1) + 'px,' + (view.y + gapOY).toFixed(1) + 'px) scale(' + view.z.toFixed(3) + ') ') + shakeT; field.style.transformOrigin = 'center'; syncPanBar(); }
  function zoomAt(cx, cy, k, smooth) {
    const st = stage.getBoundingClientRect(), z0 = view.z, zc = zCover();
    let z2 = Math.max(1, Math.min(8, z0 * k)); if (!smooth && z2 > 1.001 && z2 < zc) z2 = k > 1 ? zc : 1;   /* щипок (smooth) — плавно, без перескока */   /* между «весь мир» и «на весь экран» не останавливаемся */
    const ty = gapOY + view.y, ux = cx - (st.left + st.width / 2) - view.x, uy = cy - (st.top + st.height / 2) - ty;   /* сдвиг поля целиком (с учётом просвета) */
    const g = gapBox(), oy2 = z2 > 1.001 ? 0 : (g.top - g.bot) / 2;
    view.x += ux * (1 - z2 / z0); view.y = ty + uy * (1 - z2 / z0) - oy2; view.z = z2; applyView(); showRing(null, true);
  }
  function zoomBtn(k) { const st = stage.getBoundingClientRect(); zoomAt(st.left + st.width / 2, st.top + st.height / 2, k); }
  stage.addEventListener('wheel', (e) => {
    e.preventDefault(); if (followId != null) setFollow(null);
    const pad = !e.ctrlKey && e.deltaMode === 0 && (Math.abs(e.deltaX) > .5 || (Math.abs(e.deltaY) < 40 && e.deltaY % 1 !== 0));
    if (pad) { view.x -= e.deltaX; view.y -= e.deltaY; applyView(); return; }   /* тачпад: два пальца двигают мир */
    const k = e.ctrlKey ? Math.exp(-e.deltaY * .01) : (e.deltaY < 0 ? 1.18 : 1 / 1.18); zoomAt(e.clientX, e.clientY, k, e.ctrlKey);   /* щипок тачпада — плавно */
  }, { passive: false });
  /* ---------- карточка человечка: имя, возраст, занятие ---------- */
  const TASK_BADGE = { sleep: 'zzz', camp: 'fire', fire: 'fire', build: 'home', chat: 'group', together: 'group', rest: 'book', mourn: 'scroll', bury: 'scales', wed: 'beers', quarrel: 'scales', sulk: 'scroll' };
  const card = h('div', 'pb'); card.id = 'pcard'; stage.appendChild(card); let cardEnt = null;
  function cardText() {
    const e = cardEnt, L = Life.describe(e), form = (People.FORMS[e.form] || {}).name || '', bd = !e.dying && UIA.badge[TASK_BADGE[e.task]];
    card.innerHTML = '<div class="ch"><img class="pt" src="' + People.icon(e.form, e.z) + '"><b>' + (e.name || form) + '</b><button class="cx">×</button></div><div class="cr">' + (bd ? '<img class="tb" src="' + bd + '">' : '') + (form ? form + '<br>' : '') + L.join('<br>') + '</div>';
    card.querySelector('.cx').onclick = closeCard; fixK(card);
  }
  function openCard(e) { cardEnt = e; People.setSel(e.dead ? null : e.id); card.style.display = 'block'; cardText(); placeCard(); }
  function closeCard() { cardEnt = null; People.setSel(null); card.style.display = 'none'; }
  /* карточка висит над головой человечка и едет за ним (и при зуме тоже) */
  function placeCard() {
    if (!cardEnt) return;
    const fr = field.getBoundingClientRect(), sr = stage.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight;
    const px = fr.left + cardEnt.x / W * fr.width - sr.left, py = fr.top + (cardEnt.y - 19) / H * fr.height - sr.top;
    const x = Math.max(6, Math.min(sr.width - cw - 6, px - cw / 2));
    let y = py - ch; if (y < 6) y = Math.min(sr.height - ch - 6, py + 34 * view.z);
    card.style.left = Math.round(x) + 'px'; card.style.top = Math.round(y) + 'px';
  }
  /* нажатие на человечка (или на тело) инструментом из вкладки «Люди»: открыть карточку */
  const personTool = () => { const k = G.sel; return isTool(k) && (k === 't:HUMAN' || k === 't:ZOMBIE' || k === 't:CHILD' || !!formOf(k)); };
  /* кто стоит под пальцем (узко: чтобы ставить людей рядом с другими не мешало) */
  function personAt(e, wide) {
    const [x, y] = cellOf(e); let best = null, bd = 1e9; const tol = wide ? Math.max(4, 22 / (cs * view.z)) : 2.5;
    for (const o of Sim.ents) { if (o.z) continue; const dx = Math.abs(o.x - x), dy = y - o.y; if (dx > tol || dy > (wide ? 4 : 1) || dy < (o.dead ? -4 : -13)) continue; const d = dx + Math.abs(dy + (o.dead ? 2 : 6)) * .3; if (d < bd) { bd = d; best = o; } }
    return best;
  }
  const tp = new Map(); let pinch = null, panning = null, lpT = 0, lp = null;
  function pinchState() { const a = [...tp.values()]; return { cx: (a[0].x + a[1].x) / 2, cy: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1 }; }
  function layout(first) {
    const g = gridFor(), shFix = !first && typeof Shelter !== 'undefined' && Shelter.on;   /* убежище построено по клеткам: сетку не растягиваем, только масштаб */
    if (shFix) { g.w = W; g.h = H; }
    if (first) Sim.alloc(g.w, g.h); else if (g.w !== W || g.h !== H) {
      /* мир пересобирается под новый размер окна: человечки, дома и костры переезжают вместе с ним */
      const keep = { ents: Sim.ents.slice(), camps: Sim.camps.slice(), homes: Sim.homes.slice(), graves: Sim.graves.slice() }, kx = g.w / W, ky = g.h / H, d = Sim.pack();
      Sim.unpack(d, g.w, g.h);
      keep.ents.forEach((e) => { e.x *= kx; e.y = Math.round(e.y * ky); Sim.ents.push(e); });
      if (typeof Houses !== 'undefined') { Houses.sim = Sim; Houses.rescale(kx, ky); }
      if (typeof Flight !== 'undefined') Flight.rescale(kx, ky);
      [['camps', ['x', 'y']], ['homes', ['x', 'y', 'rx', 'ry']], ['graves', ['x', 'y']]].forEach(([k, fs]) => keep[k].forEach((o) => { fs.forEach((f) => { o[f] = Math.round(o[f] * (f === 'x' || f === 'rx' ? kx : ky)); }); Sim[k].push(o); }));
    }
    W = g.w; H = g.h; cs = g.c;
    Render.init($('#sim'), $('#glow'), $('#bg'), W, H);
    fx.width = W; fx.height = H;
    { const ds = document.documentElement.style; ds.setProperty('--hudh', (hud.offsetTop + hud.offsetHeight) + 'px'); ds.setProperty('--barh', (bar.offsetHeight ? Math.max(0, window.innerHeight - bar.offsetTop) : 0) + 'px'); }
    if (g.wide && first && !G.wideTip) { G.wideTip = 1; const tip = () => { if ($('#title').classList.contains('hide')) toast('Мир шире экрана: двигай его «Рукой» сверху или двумя пальцами'); else setTimeout(tip, 1000); }; setTimeout(tip, 1600); }   /* не в главном меню — когда игрок уже в мире */   /* целиком в сцене, даже если она уменьшилась */
    field.style.width = (W * cs) + 'px'; field.style.height = (H * cs) + 'px';
    view.z = 1; view.x = 0; view.y = 0; applyView();
  }
  function rockTile() {
    const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d');
    let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let j = 0; j < 48; j++) for (let i = 0; i < 48; i++) { const n = r(); const b = 50 + ((i * 7 + j * 3) % 9) + (n < .15 ? 10 : n > .9 ? -12 : 0); x.fillStyle = 'rgb(' + (b + 4) + ',' + (b - 14) + ',' + (b + 6) + ')'; x.fillRect(i, j, 1, 1); }
    x.fillStyle = '#24152a'; for (let k = 0; k < 7; k++) { let px = (r() * 48) | 0, py = (r() * 48) | 0; for (let t = 0; t < 12; t++) { x.fillRect(px, py, 1, 1); px += (r() < .5 ? 1 : 0); py += (r() < .6 ? 1 : (r() < .5 ? -1 : 0)); } }
    x.fillStyle = '#6a4a64'; for (let k = 0; k < 30; k++) x.fillRect((r() * 48) | 0, (r() * 48) | 0, 2, 1);
    return c.toDataURL();
  }
  function newWorld(kind) {
    if (typeof Shelter !== 'undefined' && Shelter.on) shStop();
    if (typeof Era !== 'undefined' && Era.on) { Era.stop(); Sim.realism = !!G.real; }
    if (typeof Arms !== 'undefined') Arms.list.length = 0;
    if (typeof Town !== 'undefined') Town.clear();
    if (typeof Flight !== 'undefined') Flight.clear();
    if (typeof World !== 'undefined') World.clear();
    Sim.generate(kind, { plain: G.camp && prog.day === 1 && !prog.finished }); Sim.frame0 = Sim.frame;   /* часы игры — с нуля */
    if (typeof Fauna !== 'undefined') { if (G.camp) Fauna.clear(); else Fauna.populate(kind); }   /* новый мир — свои звери (у Мудреца мир пустой) */
    Sim.stats.blasts = Sim.stats.lightning = Sim.stats.meteors = 0;
    G.weather = Sim.weather = 0; Sim.wind = G.wind = 0; undoStack.length = 0;
  }

  /* ---------- вкладки интерфейса ---------- */
  const hud = $('#hud'), bar = $('#bar'), panel = $('#panel');
  const slotDefs = [
    { id: 'it', tip: 'Предмет: выбрать из всех групп', icon: () => iconOf(spawnSel()), act: () => { if (pkDrag.moved) { pkDrag.moved = false; return; } if (pkHold.openedNow) { pkHold.openedNow = false; return; } toSpawn(); togglePicker(); } },   /* нажал на ячейку предмета — рука выключается, материал сразу в руке */
    { id: 'mv', tip: 'Рука: двигать и приближать мир', icon: () => Icons.ui('hand'), act: () => { if (typeof Shelter !== 'undefined' && Shelter.on) { shMatOpen(false); Shelter.drillOff(); shTb.tool = null; setTimeout(shToolsDraw, 0); G.panMode = true; zoomCtl.style.display = 'flex'; shToolsDraw(); updateHud(); return; } G.panMode = !G.panMode; zoomCtl.style.display = G.panMode ? 'flex' : 'none'; if (openedPanel) closePanel(); closePicker(); updateHud(); toast(G.panMode ? 'Рука: двигай мир пальцем, щипок или колесо — приблизить' : 'Рука выключена — снова рисуешь'); } },
    { id: 'er', tip: 'Ластик', icon: () => Icons.ui('eraser'), act: toggleErase },
    { id: 'we', tip: 'Небо и погода', icon: () => Icons.ui('cloud'), act: () => openPanel('weather') },
    { id: 'pe', tip: 'Жители и общества', icon: () => UIA.icon['cat:people'] || (UIA.pi && UIA.pi.crowd) || People.icon('ref'), act: () => { pv.sel = null; openPanel('people'); } },
    { id: 'lg', tip: 'Летопись', icon: () => (typeof MNA_PI !== 'undefined' && MNA['pi' + MNA_PI.scroll]) || (UIA.pi && UIA.pi.scroll) || Icons.ui('lens'), act: () => openPanel('chron') },   /* летопись — своей кнопкой, правее «Жителей» */
    { id: 'un', tip: 'Отменить', icon: () => Icons.ui('undo'), act: () => undo() },
    { id: 'sp', tip: 'Скорость', icon: () => Icons.ui('speed'), act: () => { spIdx = (spIdx + 1) % speeds.length; G.speed = speeds[spIdx]; updateHud(); } },
    { id: 'pl', tip: 'Пауза: мир, галерея, настройки', icon: () => Icons.ui(G.paused ? 'play' : 'pause'), act: () => { if (openedPanel === 'world') { closePanel(); return; } G.paused = true; G.menuPause = true; openPanel('world'); } }   /* пауза = меню мира; закрыл меню — игра идёт дальше */
  ];
  const slotEls = {};
  slotDefs.forEach((s) => { const b = h('button', 'slot pb' + (s.id === 'it' ? ' itemslot' : '')); b.title = s.tip; b.setAttribute('aria-label', s.tip); b.appendChild(img(s.icon())); b.onclick = () => { Snd.init(); Snd.resume(); Snd.sfx('tap'); s.act(); }; hud.appendChild(b); slotEls[s.id] = b; });
  function updateHud() {
    slotDefs.forEach((s) => { const b = slotEls[s.id]; b.firstChild.src = s.icon(); });
    { const t = 'Предмет: ' + nameOf(spawnSel()) + ' — нажми, чтобы выбрать другой'; slotEls.it.title = t; slotEls.it.setAttribute('aria-label', t); slotEls.it.setAttribute('aria-expanded', picker.classList.contains('open') ? 'true' : 'false'); if (!slotEls.it.querySelector('.caret')) slotEls.it.appendChild(h('span', 'caret')); slotEls.it.classList.toggle('open', picker.classList.contains('open')); }
    slotEls.er.classList.toggle('on', G.sel === 't:ERASE' && !G.panMode); slotEls.mv.classList.toggle('on', !!G.panMode); slotEls.it.classList.toggle('dim', !!G.panMode || G.sel === 't:ERASE');   /* активно что-то одно: рука, ластик или предмет */
    slotEls.pl.classList.toggle('on', G.paused); slotEls.sp.classList.toggle('on', G.speed !== 1);
    { let rb = slotEls.pl.querySelector('.badge'); if (G.real) { if (!rb) { rb = h('span', 'badge rbadge'); slotEls.pl.appendChild(rb); } rb.textContent = 'Р'; } else if (rb) rb.remove(); }
    slotEls.we.classList.toggle('on', openedPanel === 'weather' || G.weather > 0); slotEls.pe.classList.toggle('on', openedPanel === 'people'); slotEls.lg.classList.toggle('on', openedPanel === 'chron');
    let sb = slotEls.sp.querySelector('.badge'); if (!sb) { sb = h('span', 'badge'); slotEls.sp.appendChild(sb); } sb.textContent = '×' + G.speed;
    { const t = G.speed > 1 ? 'Скорость ×' + G.speed + ' — нажми для обычной' : 'Скорость ×1 — нажми, чтобы ускорить'; slotEls.sp.title = t; slotEls.sp.setAttribute('aria-label', t); const p = G.paused ? 'Продолжить' : 'Пауза: мир, галерея, настройки'; slotEls.pl.title = p; slotEls.pl.setAttribute('aria-label', p); slotEls.pl.setAttribute('aria-pressed', G.paused ? 'true' : 'false'); }
    { let wb = slotEls.we.querySelector('.badge'); if (!wb) { wb = h('span', 'badge'); slotEls.we.appendChild(wb); } const q = SEASON[Sky.Y.season]; wb.textContent = ''; wb.className = 'badge sdot'; wb.style.background = q.c; slotEls.we.title = 'Небо и погода · ' + q.n; slotEls.we.setAttribute('aria-label', slotEls.we.title); }
    $('#paused').style.display = G.paused ? 'block' : 'none'; $('#stepbtn').style.display = G.paused ? 'flex' : 'none';
    const ac = catIdx(G.sel); bar.querySelectorAll('.hot').forEach((b) => b.classList.toggle('on', +b.dataset.i === ac));
  }
  const stepBtn = $('#stepbtn'); stepBtn.className = 'pb'; stepBtn.title = 'Один шаг мира'; stepBtn.setAttribute('aria-label', stepBtn.title); stepBtn.appendChild(img(Icons.ui('step'))); stepBtn.onclick = () => Sim.step();
  /* ячейка предмета всегда показывает материал спавна; ластик — отдельный режим и ячейку не подменяет */
  function spawnSel() { return G.sel !== 't:ERASE' ? G.sel : G.last && G.last !== 't:ERASE' && exists(G.last) ? G.last : 'EARTH'; }
  function toSpawn() { if (G.panMode) { G.panMode = false; zoomCtl.style.display = 'none'; updateHud(); } if (G.sel === 't:ERASE') select(spawnSel(), true); }   /* рука и ластик выключаются — в руке материал спавна */
  function toggleErase() { closePicker(); if (G.sel === 't:ERASE' && !G.panMode) select(spawnSel(), true); else { if (G.sel !== 't:ERASE') G.last = G.sel; select('t:ERASE', true); } }
  function select(k, quiet) {
    if (!exists(k)) return; if (!isUnlocked(k)) { toast(lockHint(k)); Snd.sfx('nope'); return; }
    if (G.panMode) { G.panMode = false; const z = document.querySelector('.zoomctl'); if (z) z.style.display = 'none'; }   /* выбрал материал — рука выключается */
    G.sel = k; const ci = catIdx(k); if (ci >= 0) { G.lastEl[CATS[ci].id] = k; G.cat = ci; }
    if (k !== 't:ERASE') G.recent = [k].concat((G.recent || []).filter((q) => q !== k && exists(q))).slice(0, 8);
    saveSet(); renderBar(); updateHud(); if (!quiet) Snd.sfx('pop');
  }
  /* отмена и скорость */
  const undoStack = []; let speeds = [1, 5], spIdx = 0;   /* два режима времени: обычный и ускоренный ×5 */
  /* группы предметов: у каждой запоминается последний выбранный */
  const catIdx = (k) => CATS.findIndex((c) => c.els.indexOf(k) >= 0);
  /* ---------- выбор предмета: ячейка слева от «Руки» открывает меню со всеми группами (нижнего меню больше нет) ----------
     Слева группы (на ПК достаточно навести), справа предметы группы, сверху недавние, внизу подсказка о том, на что навели.
     Выбрал — меню закрывается. Закрыть: снова на ячейку, мимо меню или Esc */
  const picker = h('div', 'picker'); picker.setAttribute('role', 'dialog'); picker.setAttribute('aria-label', 'Выбор предмета'); $('#app').appendChild(picker);
  let pickCat = -1;
  const hoverOK = () => window.matchMedia && matchMedia('(hover: hover)').matches;
  function pkItem(k, hint) {
    const lock = !isUnlocked(k), b = h('button', 'pk-item' + (k === G.sel ? ' on' : '') + (lock ? ' lock' : ''));
    b.title = nameOf(k) + (lock ? ' (закрыто)' : ''); b.setAttribute('aria-label', b.title);
    b.appendChild(img(iconOf(k), 'el')); b.appendChild(h('span', '', nameOf(k))); if (lock) b.appendChild(img(Icons.ui('lock'), 'lk'));
    const say = () => { hint.textContent = nameOf(k) + ': ' + (lock ? lockHint(k) : (hintOf(k) || '')); };
    b.onmouseenter = say; b.onfocus = say; b._say = say;
    b._pick = () => { Snd.init(); Snd.resume(); if (lock) { say(); Snd.sfx('nope'); return; } select(k); closePicker(); };
    b.onclick = () => { if (pkDrag.moved) return; b._pick(); };   /* палец водили по меню — это не выбор */
    return b;
  }
  function fillPicker() {
    picker.innerHTML = '';
    const cats = h('div', 'pk-cats'), main = h('div', 'pk-main'), hint = h('div', 'pk-hint'), grid = h('div', 'pk-grid');
    const ci = pickCat >= 0 ? pickCat : Math.max(0, catIdx(G.sel));
    const showCat = (i) => {
      pickCat = i; cats.querySelectorAll('.pk-cat').forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
      grid.innerHTML = ''; CATS[i].els.filter(exists).forEach((k) => grid.appendChild(pkItem(k, hint)));
      hint.textContent = CATS[i].name + ': ' + CATS[i].els.filter(exists).map(nameOf).join(', ');
    };
    CATS.forEach((c, i) => {
      const b = h('button', 'pk-cat'); b.title = c.name; b.appendChild(img(catIcon(c))); b.appendChild(h('span', '', c.name));
      b.onclick = () => { Snd.sfx('tap'); showCat(i); }; b._show = () => { if (pickCat !== i) { Snd.sfx('tap'); showCat(i); } }; b.onmouseenter = () => { if (hoverOK() && pickCat !== i) showCat(i); };
      cats.appendChild(b);
    });
    { const row = h('div', 'pk-sizes'); row.appendChild(h('span', 'pk-sub', 'Кисть'));
      for (const v of [1, 2, 3, 5, 8, 12]) { const b = h('button', 'pk-size' + (G.size === v ? ' on' : '')); b.title = 'Размер кисти ' + v; b.setAttribute('aria-label', b.title); const d = h('i'); d.style.width = d.style.height = (4 + Math.round(Math.sqrt(v) * 5)) + 'px'; b.appendChild(d);
        b.onclick = () => { G.size = v; saveSet(); Snd.sfx('tap'); row.querySelectorAll('.pk-size').forEach((q) => q.classList.toggle('on', q === b)); showRing(null, true); }; row.appendChild(b); }
      main.appendChild(row); }
    const rec = (G.recent || []).filter((k) => exists(k)).slice(0, 8);
    if (rec.length) { main.appendChild(h('div', 'pk-sub', 'Недавние')); const r = h('div', 'pk-recent'); rec.forEach((k) => r.appendChild(pkItem(k, hint))); main.appendChild(r); main.appendChild(h('div', 'pk-sub', 'Все')); }
    main.appendChild(grid); picker.append(cats, main, hint); showCat(ci);
    requestAnimationFrame(() => { const on = cats.querySelector('.pk-cat.on'); if (on && cats.scrollWidth > cats.clientWidth + 1) cats.scrollLeft = on.offsetLeft - (cats.clientWidth - on.offsetWidth) / 2; });   /* на телефоне лента групп — к выбранной */
  }
  function openPicker() {
    if (openedPanel) closePanel();
    pickCat = -1; fillPicker(); picker.classList.add('open');
    const r = slotEls.it.getBoundingClientRect(), ar = $('#app').getBoundingClientRect();
    picker.style.top = (r.bottom - ar.top + 8) + 'px'; picker.style.left = Math.max(8, Math.min(r.left - ar.left, ar.width - picker.offsetWidth - 8)) + 'px';
    updateHud();
  }
  function closePicker() { if (!picker.classList.contains('open')) return; picker.classList.remove('open'); updateHud(); }
  const pkDrag = { x: 0, y: 0, moved: false };   /* касание в меню выбора: сдвинул палец больше чем на 10 px — плитка не нажимается */
  for (const el of [slotEls.it]) { el.addEventListener('pointerdown', (ev) => { pkDrag.x = ev.clientX; pkDrag.y = ev.clientY; pkDrag.moved = false; }); el.addEventListener('pointermove', (ev) => { if ((ev.buttons || ev.pointerType === 'touch') && Math.hypot(ev.clientX - pkDrag.x, ev.clientY - pkDrag.y) > 10) pkDrag.moved = true; }); }
  const pkHold = { id: null, openedNow: false, hov: null };
  const pkUnder = (ev) => { const t = document.elementFromPoint(ev.clientX, ev.clientY); return t && picker.contains(t) ? t : null; };
  const pkHov = (b) => { if (pkHold.hov === b) return; if (pkHold.hov) pkHold.hov.classList.remove('hov'); pkHold.hov = b; if (b) { b.classList.add('hov'); if (b._say) b._say(); } };
  slotEls.it.addEventListener('pointerdown', (ev) => {
    if (ev.button > 0) return;
    pkHold.id = ev.pointerId; pkHold.openedNow = false;
    if (!picker.classList.contains('open')) { toSpawn(); openPicker(); pkHold.openedNow = true; }
    try { slotEls.it.setPointerCapture(ev.pointerId); } catch (er) { /* старые браузеры */ }
  });
  slotEls.it.addEventListener('pointermove', (ev) => {
    if (pkHold.id !== ev.pointerId || !pkDrag.moved) return;
    const t = pkUnder(ev), cat = t && t.closest('.pk-cat'), it = t && t.closest('.pk-item');
    if (cat && cat._show) cat._show();
    pkHov(it && it._pick ? it : null);
  });
  const pkRelease = (ev) => {
    if (pkHold.id !== ev.pointerId) return; pkHold.id = null;
    const it = pkHold.hov; pkHov(null);
    if (!pkDrag.moved) return;   /* просто нажал — меню остаётся открытым */
    pkHold.openedNow = false;
    const t = ev.type === 'pointerup' ? pkUnder(ev) : null, under = t && t.closest('.pk-item');
    if (under && under._pick) under._pick(); else if (it && ev.type === 'pointerup' && it === under) it._pick();
  };
  slotEls.it.addEventListener('pointerup', pkRelease); slotEls.it.addEventListener('pointercancel', pkRelease);
  picker.addEventListener('pointerdown', (ev) => { pkDrag.x = ev.clientX; pkDrag.y = ev.clientY; pkDrag.moved = false; }, true);
  picker.addEventListener('pointermove', (ev) => { if (ev.buttons || ev.pointerType === 'touch') if (Math.hypot(ev.clientX - pkDrag.x, ev.clientY - pkDrag.y) > 10) pkDrag.moved = true; }, true);
  function togglePicker() { if (picker.classList.contains('open')) closePicker(); else openPicker(); }
  document.addEventListener('pointerdown', (ev) => { if (!picker.classList.contains('open')) return; if (picker.contains(ev.target) || slotEls.it.contains(ev.target)) return; closePicker(); if (ev.target.closest && ev.target.closest('#stage')) { ev.stopPropagation(); ev.preventDefault(); } }, true);   /* нажатие мимо меню по миру только закрывает меню — не рисует */
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && picker.classList.contains('open')) { closePicker(); ev.stopPropagation(); } }, true);
  function renderBar() { updateHud(); if (picker.classList.contains('open')) fillPicker(); }
  /* отмена возвращает мир целиком: клетки и жителей (кто погиб после этого действия — снова жив, стоит там же) */
  const entSnap = () => Sim.ents.map((e) => ({ ref: e, data: JSON.stringify(e, (k, v) => (k && k[0] === '_') || typeof v === 'function' ? undefined : v) }));
  function undo() {
    if (!undoStack.length) { toast('Отменять нечего'); return; }
    const d = undoStack.pop(), cur = Sim.ents.slice();
    const back = d.ents ? d.ents.filter((it) => (it.ref.dying || it.ref.dead || cur.indexOf(it.ref) < 0) && !JSON.parse(it.data).dying).length : 0;
    loadPack(d.cells || d);   /* (загрузка клеток очищает список жителей — ниже он восстанавливается) */
    if (d.fauna && typeof Fauna !== 'undefined') Fauna.importState(JSON.parse(d.fauna));   /* звери — как были до действия */
    if (d.ents) {
      Sim.ents.length = 0;
      for (const it of d.ents) { const e = it.ref, data = JSON.parse(it.data); for (const k of Object.keys(e)) if (!(k in data) && k[0] !== '_') delete e[k]; Object.assign(e, data); e.ry = e.y; Sim.ents.push(e); }
      if (back) toast(back === 1 ? 'Отменено: житель снова жив' : 'Отменено: ' + back + (back % 10 >= 2 && back % 10 <= 4 && (back % 100 < 12 || back % 100 > 14) ? ' жителя' : ' жителей') + ' снова живы');
    }
    Snd.sfx('tap');
  }
  function pushUndo() { undoStack.push({ cells: Sim.pack(), ents: entSnap(), fauna: typeof Fauna !== 'undefined' ? JSON.stringify(Fauna.exportState()) : null }); if (undoStack.length > 8) undoStack.shift(); }
  function loadPack(d) { Sim.unpack(d, W, H); if (typeof Flight !== 'undefined') Flight.clear(); if (typeof Fauna !== 'undefined') Fauna.clear(); }

  /* ---------- жители: список с фильтрами, карточка жителя (обзор и отношения), общества, летопись ----------
     Значки — из листа people_icons.png (UIA.pi). Панель не пересобирается сама: раз в полсекунды обновляются только
     числа, полоски и значки занятий (pvLive). Перерисовка целиком — при смене состава и не раньше 1,5 с после касания.
     «Следить»: камера приближает и ведёт выбранного человечка (follow), сверху стоит плашка с его именем. */
  const pv = { tab: 'list', sel: null, sub: 'info', rf: 'all', strangers: false, flt: 'all', fold: {}, sopen: {} };
  let pvLive = [], pvSig = '', pvTouch = 0, pvOrder = [], followId = null;
  const PI = (k) => (typeof MNA_PI !== 'undefined' && MNA_PI[k] != null && MNA['pi' + MNA_PI[k]]) || (UIA.pi && UIA.pi[k]) || '';   /* значки «Жителей» из нового набора (menu_people_icons.png), остальные — из атласа */
  const icon = (k, cls) => { const i = img(PI(k), 'pi ' + (cls || '')); return i; };
  const PROF_ICON = { pirate: 'a_fish', lumber: 'p_lumber', mason: 'p_mason', builder: 'p_builder', fisher: 'p_fisher', farmer: 'p_farmer', trader: 'p_bow', priest: 'p_priest', scholar: 'p_scholar', barkeep: 'p_barkeep', crafter: 'p_crafter', none: 'p_none' };
  const TASK_ICON = { sleep: 'a_sleep', camp: 'a_fire', fire: 'a_fire', house: 'build', build: 'build', chat: 'a_talk', together: 'a_love', wed: 'a_love', rest: 'smile', wander: 'a_run', play: 'a_run', follow: 'a_run', mourn: 'm_sad', bury: 'm_sad', quarrel: 'm_angry', sulk: 'm_sad',
    preach: 'p_priest', pray: 'p_priest', study: 'a_read', read: 'a_read', learn: 'a_read', drink: 'a_music', serve: 'a_music', craft: 'a_craft', trade: 'a_talk', work: 'build', quarry: 'a_quarry', shaft: 'a_quarry', climb: 'a_run', dockwork: 'build', exercise: 'health', eat: 'a_eat', visit: 'a_talk', dance: 'a_music', stars: 'star', fl: 'star', tag: 'a_run', explore: 'search', water: 'drop', forage: 'food', repair: 'build', gawk: 'search', shelter: 'house', chop: 'a_chop', fish: 'a_fish', sow: 'a_sow', swim: 'drop', arm: 'sword', fight: 'sword', hearth: 'a_fire' };
  const taskIcon = (e) => e.dying ? 'm_sad' : e.burn > 0 ? 'a_fire' : e.fear > 0 ? 'a_run' : TASK_ICON[e.task] || 'smile';
  /* лицо-настроение по тому, что сейчас происходит */
  function moodOf(e) {
    if (e.dying) return ['m_sad', 'погиб' + (e.fem ? 'ла' : '')];
    if (e.sleep) return ['m_sleep', 'спит'];
    if (e.fight || e.task === 'quarrel' || e.task === 'sulk') return ['m_angry', 'злится'];
    if (e.task === 'mourn' || e.hp < 40) return ['m_sad', e.hp < 40 ? 'ранен' + (e.fem ? 'а' : '') : 'горюет'];
    if (e.fear > 0 || e.burn > 0) return ['m_surprise', 'напуган' + (e.fem ? 'а' : '')];
    if (e.depr) return ['m_sad', 'в депрессии — много потерь близких'];
    /* дальше — настоящее настроение (Life: moodTick) и его главная причина */
    const v = e.mood || 0, a = e.fem ? 'а' : '', w = e.moodWhy ? ' — ' + e.moodWhy : '';
    if (v >= 5) return ['m_joy', 'счастлив' + a + w];
    if (v >= 1.5) return ['m_happy', 'в духе' + w];
    if (v > -1.5) return ['m_think', 'спокоен' + (e.fem ? 'а' : '')];
    if (v > -5) return ['m_sad', 'грустит' + w];
    return ['m_sad', 'подавлен' + a + w];
  }
  const coin = () => PI('coin');
  const live = (o) => o && !o.dying && !o.z;
  const onLive = (f) => { pvLive.push(f); f(); };
  const socIndex = (s) => s ? Math.max(0, Town.socs.indexOf(s)) % 4 : 0;
  /* имя для карточек: у мутантов и роботов своего имени может не быть */
  const pName = (e) => e.name || ((People.FORMS[e.form] || {}).name) || (e.npc === 'robot' ? 'Робот' : 'Житель');
  function openPerson(e) { pv.tab = 'list'; pv.sel = e.id; pv.sub = 'info'; People.setSel(e.dead ? null : e.id); openPanel('people', true); }
  function goPerson(id, sub) { pv.tab = 'list'; pv.sel = id; if (sub) pv.sub = sub; const o = Life.byId(id); People.setSel(o && !o.dying ? id : null); Snd.sfx('tap'); openPanel('people', true); const pb = panel.querySelector('.pbody'); if (pb) pb.scrollTop = 0; }
  const sibling = (a, b) => (a.par != null && a.par === b.par) || (a.par2 != null && a.par2 === b.par2);
  function relGroup(e, o) {
    if (e.mate === o.id || e.par === o.id || o.par === e.id || e.par2 === o.id || o.par2 === e.id || sibling(e, o)) return 'fam';
    const r = e.rel[o.id] || 0; if (r < 0) return 'foe'; if (r >= 2) return 'friend'; if (r > 0) return 'known'; return 'none';
  }
  /* для значков над людьми: супруг, влюблённость, семья, друг (≥2), недруг (<0) */
  if (People.setRelFn) People.setRelFn((a, b) => { if (a.mate === b.id) return 'mate'; if (a.crush === b.id || b.crush === a.id) return 'crush'; const g = relGroup(a, b); return g === 'fam' || g === 'friend' || g === 'foe' ? g : null; });
  const GROUPS = [['fam', 'Семья', 'pair'], ['friend', 'Друзья', 'heart'], ['known', 'Знакомые', 'a_talk'], ['foe', 'Недруги', 'm_angry'], ['none', 'Не знакомы', 'search']];
  function hearts(v) { const n = Math.max(0, Math.min(5, Math.round(v))), bad = Math.max(0, Math.min(5, Math.round(-v))); return bad ? '<i class="hb">' + '✕'.repeat(bad) + '</i>' : '<i class="hf">' + '♥'.repeat(n) + '</i><i class="he">' + '♥'.repeat(5 - n) + '</i>'; }
  function mutual(e, o) {
    const a = e.rel[o.id] || 0, b = o.rel[e.id] || 0;
    if (a >= 2 && b >= 2) return ['взаимно', 'mu'];
    if (a < 0 && b < 0) return ['взаимная неприязнь', 'bad'];
    if (a >= 2 && b < 1) return ['без взаимности', 'one'];
    if (b >= 2 && a < 1) return [(o.fem ? 'она' : 'он') + ' тянется к ' + (e.fem ? 'ней' : 'нему'), 'one'];
    if (b < 0 && a >= 0) return [(o.fem ? 'она' : 'он') + ' не любит ' + (e.fem ? 'её' : 'его'), 'bad'];
    return null;
  }
  function pPeople(body) {
    if (pv.tab === 'log') pv.tab = 'list';   /* летопись теперь своей кнопкой */
    pvLive = []; pvSig = sigOf();
    const tabs = h('div', 'ptabs');
    [['list', 'Жители', 'pair'], ['soc', 'Общества', 'flag'], ['rod', 'Род', 'crown']].forEach(([k, t, ic]) => {
      const b = h('button', 'ptab' + (pv.tab === k ? ' on' : '') + (k === 'rod' ? ' ptab-ico' : '')); b.appendChild(icon(ic)); if (k === 'rod') { b.title = 'Родословная: все, кто продолжил род'; b.setAttribute('aria-label', 'Родословная'); } else b.appendChild(h('span', '', t));   /* «Род» — неприметная вкладка-значок */
      b.onclick = k === 'rod' ? () => { Snd.sfx('tap'); openTree(); } : () => { pv.tab = k; pv.sel = null; Snd.sfx('tap'); openPanel('people', true); }; tabs.appendChild(b);
    });
    body.appendChild(tabs);
    const box = h('div', 'pbox'); body.appendChild(box);
    if (pv.tab === 'list' && pv.sel != null) personView(box);
    else if (pv.tab === 'list') peopleList(box);
    else if (pv.tab === 'soc') socView(box);
    else logView(box);
  }
  function sigOf() {
    const ids = Sim.ents.filter((e) => !e.z && !e.dying).map((e) => e.id + (e.dying ? 'd' : '') + ':' + (e.soc || 0) + (e.prof || '') + (e.home ? 'h' : '')).join(',');
    return pv.tab + '|' + pv.flt + '|' + (pv.tab === 'soc' ? Town.socs.map((s) => s.id + ':' + s.leader + JSON.stringify(s.war || {})).join(',') + '|' + Houses.list.map((b) => b.id + (b.done ? 'd' : '')).join(',') : pv.tab === 'log' ? Town.log.length + (Town.log[0] || {}).txt : ids + '|' + Town.socs.map((s) => s.leader).join(','));
  }
  /* бегущая строка летописи: новые записи по одной выплывают внизу под ползунком (~4 с) и тают. Крупные события и так
     всплывают сверху — здесь их нет. После загрузки или нового мира старое не проигрывается */
  const ticker = h('div', 'ticker'); ticker.setAttribute('aria-live', 'polite'); $('#app').appendChild(ticker);
  let tkSeen = null, tkQ = [], tkBusy = 0;
  function tickerTick() {
    if (!title.classList.contains('hide') || typeof Town === 'undefined') return;
    if (G.quiet) { tkQ = []; tkSeen = Town.log[0] || null; return; }   /* уведомления выключены в настройках */
    const L = Town.log; if (!L.length) { tkSeen = null; return; }
    if (tkSeen === null || L.indexOf(tkSeen) < 0) { tkSeen = L[0]; return; }
    const fresh = []; for (const it of L) { if (it === tkSeen) break; if (!it.big) fresh.push(it); }
    tkSeen = L[0]; if (fresh.length) tkQ = tkQ.concat(fresh.reverse()).slice(-4);
    if (performance.now() < tkBusy || !tkQ.length || openedPanel) return;
    const it = tkQ.shift(); ticker.innerHTML = '';
    const dot = h('i'); if (it.c) dot.style.background = it.c; ticker.append(dot, h('span', '', it.txt));
    ticker.classList.remove('show'); void ticker.offsetWidth; ticker.classList.add('show'); tkBusy = performance.now() + 4300;
  }
  let chronN = 0;
  function pChron(body) { const box = h('div', 'pbox'); body.appendChild(box); logView(box); chronN = Town.log.length; }
  function pvTick() {
    if (openedPanel === 'chron' && Town.log.length !== chronN) { const pb = panel.querySelector('.pbody'), st = pb ? pb.scrollTop : 0; openPanel('chron', true); const nb = panel.querySelector('.pbody'); if (nb) nb.scrollTop = st; return; }   /* новая запись — окно обновляется */
    if (openedPanel !== 'people') return;
    const s = sigOf();
    if (s !== pvSig && performance.now() - pvTouch > 1500) { const pb = panel.querySelector('.pbody'), st = pb ? pb.scrollTop : 0; openPanel('people', true); const nb = panel.querySelector('.pbody'); if (nb) nb.scrollTop = st; return; }
    for (const f of pvLive) { try { f(); } catch (er) { /* строка устарела */ } }
  }
  panel.addEventListener('pointerdown', () => { pvTouch = performance.now(); }, true);
  panel.addEventListener('wheel', () => { pvTouch = performance.now(); }, { capture: true, passive: true });
  panel.addEventListener('scroll', () => { pvTouch = performance.now(); }, true);
  function face(e, cls) { const i = img(People.iconFor(e), cls || 'pf'); i.classList.remove('smooth'); return i; }
  function socTag(s) { const t = h('span', 'stag'); if (s) { t.appendChild(img(Houses.bannerIcon(s.color), 'pi ban')); t.style.setProperty('--sc', s.color); } t.appendChild(document.createTextNode(s ? s.name : 'Без общества')); return t; }
  function money(e) { const m = h('span', 'pm'); m.appendChild(img(coin(), 'ci')); const t = document.createTextNode(''); m.appendChild(t); onLive(() => { t.data = String(e.money | 0); }); return m; }
  function hpBar(e, cls) { const b = h('span', 'hpb ' + (cls || '')), f = h('i'); b.appendChild(f); onLive(() => { const v = Math.max(0, Math.min(1, (e.hp || 0) / ((e.ab && e.ab.hp) || 100))); f.style.width = Math.round(v * 100) + '%'; b.classList.toggle('low', v < .4); }); return b; }
  /* ---------- список ---------- */
  const FILTERS = [['all', 'Все', 'crowd'], ['adult', 'Взрослые', 'pair'], ['kid', 'Дети', 'grad'], ['homeless', 'Без дома', 'tent'], ['fight', 'В бою', 'sword']];
  const passF = (e) => pv.flt === 'all' || (pv.flt === 'adult' && e.age >= 16) || (pv.flt === 'kid' && e.age < 16) || (pv.flt === 'homeless' && !e.dying && !Town.homeOf(e)) || (pv.flt === 'fight' && (e.fight || e.task === 'arm'));
  function peopleList(box) {
    const all = Sim.ents.filter((e) => !e.z && !e.dying);
    if (!all.length) { box.appendChild(h('div', 'pempty', 'Пока никого нет. Поставь человечков инструментами из вкладки «Люди» — встретившись, они выберут главу и заживут обществом.')); return; }
    const fl = h('div', 'pflt');
    FILTERS.forEach(([k, t, ic]) => { const n = all.filter((e) => { const o = pv.flt; pv.flt = k; const r = passF(e); pv.flt = o; return r; }).length; const b = h('button', 'chip2' + (pv.flt === k ? ' on' : '')); b.appendChild(icon(ic)); b.appendChild(h('span', '', t + ' ' + n)); b.onclick = () => { pv.flt = k; Snd.sfx('tap'); openPanel('people', true); }; fl.appendChild(b); });
    box.appendChild(fl);
    const ents = all.filter(passF);
    const groups = Town.socs.map((s) => ({ s, m: ents.filter((e) => e.soc === s.id) })).concat([{ s: null, m: ents.filter((e) => e.soc == null || !Town.byId(e.soc)) }]).filter((g) => g.m.length);
    pvOrder = [];
    for (const g of groups) {
      const key = g.s ? g.s.id : 0, hd = h('button', 'pgrp'); hd.appendChild(socTag(g.s));
      const sm = h('small'); hd.appendChild(sm); hd.appendChild(h('em', '', pv.fold[key] ? '▸' : '▾'));
      onLive(() => { sm.textContent = g.m.filter(live).length + ' чел.' + (g.s && g.s.war && Object.values(g.s.war).some(Boolean) ? ' · ⚔ война' : ''); });
      hd.onclick = () => { pv.fold[key] = !pv.fold[key]; Snd.sfx('tap'); openPanel('people', true); };
      box.appendChild(hd);
      if (pv.fold[key]) continue;
      const list = h('div', 'plist'); box.appendChild(list);
      g.m.sort((a, b) => (b.id === (g.s && g.s.leader)) - (a.id === (g.s && g.s.leader)) || a.id - b.id);
      for (const e of g.m) {
        pvOrder.push(e.id);
        const r = h('button', 'prow pb' + (e.dying ? ' dead' : '')), lead = g.s && g.s.leader === e.id;
        const fw = h('span', 'pfw'); fw.appendChild(face(e)); if (lead) fw.appendChild(icon('crown', 'crn')); r.appendChild(fw);
        const t = h('div', 'pt'), nm = h('b'); nm.appendChild(icon(e.fem ? 'female' : 'male', 'sx')); nm.appendChild(document.createTextNode(pName(e))); t.appendChild(nm);
        const sub = h('small'); t.appendChild(sub); r.appendChild(t);
        const side = h('div', 'pside');
        if (!e.dying) { const ti = icon('smile', 'ti'); side.appendChild(ti); onLive(() => { const k = taskIcon(e); if (ti.dataset.k !== k) { ti.dataset.k = k; ti.src = PI(k); } ti.title = e.txt || ''; }); side.appendChild(hpBar(e, 'mini')); }
        r.appendChild(side);
        onLive(() => { sub.innerHTML = ''; if (e.dying) { sub.textContent = 'погиб' + (e.fem ? 'ла' : ''); return; } if (e.prof && e.age >= 16) sub.appendChild(icon(PROF_ICON[e.prof] || 'p_none', 'pi16')); sub.appendChild(document.createTextNode(Math.floor(e.age) + ' · ' + ((Town.PROF[e.prof] || {}).n || Life.stageOf(e.age)) + ' · ' + (e.money | 0) + ' мон.')); });
        r.onclick = () => goPerson(e.id, 'info');
        list.appendChild(r);
      }
    }
    if (!ents.length) box.appendChild(h('div', 'pempty', 'Под этот фильтр никто не подходит.'));
  }
  /* ---------- карточка ---------- */
  function personView(box) {
    const e = Life.byId(pv.sel) || (Life.anyById ? Life.anyById(pv.sel) : null);
    const nav = h('div', 'pnav');
    const back = h('button', 'pbtn'); back.textContent = '← Все'; back.onclick = () => { pv.sel = null; Snd.sfx('tap'); openPanel('people', true); }; nav.appendChild(back);
    const ord = pvOrder.length ? pvOrder : Sim.ents.filter((o) => !o.z && !o.dying).map((o) => o.id), k = ord.indexOf(pv.sel);
    const prev = h('button', 'pbtn sq', '‹'), next = h('button', 'pbtn sq', '›'); prev.title = 'Предыдущий житель'; next.title = 'Следующий житель'; prev.setAttribute('aria-label', prev.title); next.setAttribute('aria-label', next.title);
    prev.disabled = k <= 0; next.disabled = k < 0 || k >= ord.length - 1;
    prev.onclick = () => { if (k > 0) goPerson(ord[k - 1]); }; next.onclick = () => { if (k >= 0 && k < ord.length - 1) goPerson(ord[k + 1]); };
    nav.append(prev, h('span', 'pcnt', k >= 0 ? (k + 1) + ' / ' + ord.length : ''), next);
    if (e && !e.dying) { const mb = h('button', 'pbtn mark' + (markId === e.id ? ' on' : '')); mb.appendChild(h('i', 'mk')); mb.appendChild(document.createTextNode(markId === e.id ? 'Снять метку' : 'Метка')); mb.title = markId === e.id ? 'Убрать значок над этим жителем' : 'Значок над жителем, чтобы всегда видеть, где он'; mb.onclick = () => { setMark(markId === e.id ? null : e.id); Snd.sfx('tap'); openPanel('people', true); }; nav.appendChild(mb); }
    if (e && !e.dying && !e.npc && !e.z && e.age >= 4 && typeof Pilot !== 'undefined' && !(typeof Shelter !== 'undefined' && Shelter.on)) { const me = Pilot.on() && Pilot.who() === e, cb = h('button', 'pbtn' + (me ? ' on' : ''), me ? 'Отпустить' : 'Управлять'); cb.title = me ? 'Вернуть жителя в обычную жизнь' : 'Ходить за этого жителя: стрелки, прыжок, копать; нажми на человека — поговорить, подружиться, пара, дети, ссора, общество'; cb.onclick = () => { Snd.sfx('tap'); pilotTake(me ? null : e); }; nav.appendChild(cb); }
    box.appendChild(nav);
    if (!e) { box.appendChild(h('div', 'pempty', 'Этого человечка больше нет.')); return; }
    const s = Town.byId(e.soc), top = h('div', 'phero');
    const fr = h('div', 'pframe'); fr.appendChild(face(e, 'pbig')); if (s && s.leader === e.id) fr.appendChild(icon('crown', 'crn big')); top.appendChild(fr);
    const info = h('div', 'pinfo');
    const nm = h('div', 'pname'); nm.appendChild(icon(e.fem ? 'female' : 'male', 'sx')); nm.appendChild(document.createTextNode(pName(e))); info.appendChild(nm);
    const l0 = h('div', 'pline'); info.appendChild(l0); onLive(() => { l0.textContent = Life.describe(e)[0].replace(/, (он|она)$/, ''); });
    const st = h('div', 'pline'); st.appendChild(socTag(s)); if (s && s.leader === e.id) st.appendChild(h('span', 'prole', 'Глава')); info.appendChild(st);
    top.appendChild(info);
    const md = h('div', 'pmood'), mi = icon('m_happy', 'mood'), mt = h('small'); md.append(mi, mt); top.appendChild(md);
    onLive(() => { const [k2, t] = moodOf(e); if (mi.dataset.k !== k2) { mi.dataset.k = k2; mi.src = PI(k2); } mt.textContent = t; });
    box.appendChild(top);
    /* сейчас */
    if (!e.dying) { const now = h('div', 'pnow'), ni = icon('smile'), nt = h('span'); now.append(ni, nt); onLive(() => { const k2 = taskIcon(e); if (ni.dataset.k !== k2) { ni.dataset.k = k2; ni.src = PI(k2); } nt.textContent = e.burn > 0 ? 'Горит!' : e.txt || '—'; }); box.appendChild(now); }
    const others = Sim.ents.filter((o) => o !== e && live(o));
    const seg = h('div', 'pseg');
    [['info', 'Обзор', 'star'], ['rel', 'Связи', 'heart', others.filter((o) => relGroup(e, o) !== 'none').length], ['log', 'Летопись', 'scroll', (e.plog || []).length]].forEach(([kk, t, ic, cnt]) => { const b = h('button', 'ptab' + (pv.sub === kk ? ' on' : '')); b.title = kk === 'rel' ? 'Семья, друзья и недруги' : t; b.appendChild(icon(ic)); b.appendChild(h('span', '', t)); if (cnt) b.appendChild(h('em', 'cnt', String(cnt))); b.onclick = () => { pv.sub = kk; Snd.sfx('tap'); openPanel('people', true); }; seg.appendChild(b); });
    box.appendChild(seg);
    if (pv.sub === 'rel') { relView(box, e, others); return; }
    if (pv.sub === 'log') { personLog(box, e); return; }
    if (e.dying) { const d = h('div', 'pfacts'); Life.describe(e).slice(1).forEach((l) => d.appendChild(h('div', 'pfact', l))); box.appendChild(d); famBlock(box, e, others); return; }
    /* плитки */
    const tiles = h('div', 'ptiles');
    const tile = (ic, label, fill) => { const t = h('div', 'ptile'); t.appendChild(icon(ic, 'tic')); const c = h('div', 'tc'); c.appendChild(h('small', '', label)); const v = h('b'); c.appendChild(v); t.appendChild(c); tiles.appendChild(t); onLive(() => fill(v, c)); };
    tile('health', 'Здоровье', (v, c) => { v.textContent = Math.max(0, e.hp | 0) + ' / ' + ((e.ab && e.ab.hp) || 100); if (!c.querySelector('.hpb')) c.appendChild(hpBar(e)); });
    tile('coin', 'Деньги', (v) => { v.textContent = (e.money | 0) + ' мон. · всего ' + (e.earned | 0); });
    tile(e.weapon ? 'sword' : 'shield', 'Оружие', (v) => { v.textContent = (e.weapon ? Combat.WEAP[e.weapon].n : 'нет') + (e.kills ? ' · побед ' + e.kills : ''); });
    tile('house', 'Дом', (v) => { const hm = Town.homeOf(e); v.textContent = hm ? hm.b.name + ', ' + (hm.r.f + 1) + ' эт.' : 'нет — живёт под небом'; });
    box.appendChild(tiles);
    { const P = Town.PROF[e.prof], pr = h('div', 'pprof'); pr.appendChild(icon(PROF_ICON[e.prof] || 'p_none', 'pbadge')); const c = h('div'); c.appendChild(h('b', '', P ? P.n : (e.age < 16 ? 'Ещё ребёнок' : 'Выбирает дело'))); c.appendChild(h('small', '', P && P.d ? P.d : (e.age < 16 ? 'Играет, учится, ходит за родителями' : ''))); pr.appendChild(c); box.appendChild(pr); }
    /* подробно: характер, учёба, дети, родители, заработок */
    {
      const fx2 = h('div', 'pfacts2'); box.appendChild(h('div', 'lbl', 'Подробно')); box.appendChild(fx2);
      onLive(() => {
        const fam = Life.family ? Life.family(e) : [], kids = fam.filter((x) => x.rel === 'сын' || x.rel === 'дочь').map((x) => x.o), pars = Life.parentsOf ? Life.parentsOf(e) : [], mate = Life.byId(e.mate), cha = e.cha || 0;
        const rows = [
          ['m_happy', 'Характер', (typeof Persona !== 'undefined' ? Persona.card(e).traits.join(', ') + '; ' : '') + (cha > .66 ? 'общител' + (e.fem ? 'ьная' : 'ьный') : cha > .33 ? 'спокойн' + (e.fem ? 'ая' : 'ый') : 'замкнут' + (e.fem ? 'ая' : 'ый'))],
          ...(typeof Persona !== 'undefined' ? Persona.card(e).why.map((w) => ['m_happy', 'Черта', w]) : []),
          ...(typeof Persona !== 'undefined' && Persona.card(e).heart ? [['a_love', 'Сердце', Persona.card(e).heart]] : []),
          ['book', 'Учёность', (e.smart || 0) >= 4 ? 'образован' + (e.fem ? 'а' : '') : (e.smart || 0) >= 1 ? 'немного учил' + (e.fem ? 'ась' : 'ся') : 'не учил' + (e.fem ? 'ась' : 'ся')],
          ['a_love', 'Пара', mate ? mate.name + (e.mst === 2 ? (e.fem ? ' — муж' : ' — жена') : ' — встречаются') : 'нет'],
          ['pair', 'Дети', kids.length ? kids.map((o) => o.name + (o.dying ? ' †' : '')).join(', ') : 'нет'],
          ['crowd', 'Родители', pars.length ? pars.map((o) => o.name + (o.dying ? ' †' : '')).join(', ') : '—'],
          ['coin', 'Заработал' + (e.fem ? 'а' : ''), (e.earned | 0) + ' мон. за жизнь'],
          ['sword', 'Победы', String(e.kills | 0)]
        ];
        fx2.innerHTML = ''; for (const [ic, k, v] of rows) { const q = h('div', 'pf2'); q.appendChild(icon(ic, 'pi16')); q.appendChild(h('small', '', k)); q.appendChild(h('span', '', v)); fx2.appendChild(q); }
      });
    }
    famBlock(box, e, others);
  }
  /* родные (живые и умершие) и лучшие друзья — кнопками с лицами */
  function famBlock(box, e, others) {
    const fam = Life.family ? Life.family(e) : [], famIds = new Set(fam.map((x) => x.o.id));
    const fr2 = others.filter((o) => !famIds.has(o.id) && relGroup(e, o) === 'friend').sort((a, b) => (e.rel[b.id] || 0) - (e.rel[a.id] || 0)).slice(0, 4);
    if (fam.length) {
      const cl = h('div', 'pclose');
      for (const { o, rel } of fam) { const dead = !!o.dying || !Sim.ents.includes(o), c = h('button', 'pchip' + (dead ? ' dead' : '')); c.appendChild(face(o, 'rf')); c.appendChild(icon('pair', 'pi16')); c.appendChild(h('span', '', o.name + ' · ' + rel + (dead ? ' †' : ''))); c.onclick = () => goPerson(o.id, 'info'); cl.appendChild(c); }
      box.appendChild(h('div', 'lbl', 'Семья')); box.appendChild(cl);
    }
    if (fr2.length) {
      const cl = h('div', 'pclose');
      for (const o of fr2) { const c = h('button', 'pchip'); c.appendChild(face(o, 'rf')); c.appendChild(icon('heart', 'pi16')); c.appendChild(h('span', '', o.name + ' · ' + Town.relLabel(e, o).toLowerCase())); c.onclick = () => goPerson(o.id, 'info'); cl.appendChild(c); }
      box.appendChild(h('div', 'lbl', 'Близкие друзья')); box.appendChild(cl);
    }
  }
  /* личная летопись: всё, что случилось с человеком */
  function personLog(box, e) {
    const L = e.plog || [];
    if (!L.length) { box.appendChild(h('div', 'pempty', 'Пока ничего заметного не случилось.')); return; }
    const l = h('div', 'llist');
    for (const it of L) { const r = h('div', 'lrow'); const ic = (LOG_ICON.find(([re]) => re.test(it.txt)) || [0, 'scroll'])[1]; r.appendChild(icon(ic, 'lic')); const c = h('div'); c.appendChild(h('small', '', it.t)); c.appendChild(h('span', '', it.txt)); r.appendChild(c); l.appendChild(r); }
    box.appendChild(l);
  }
  function relView(box, e, others) {
    if (!others.length) { box.appendChild(h('div', 'pempty', 'В мире больше никого.')); return; }
    const flt = h('div', 'pflt');
    [['all', 'Все', 'crowd'], ['fam', 'Семья', 'pair'], ['friend', 'Друзья', 'heart'], ['foe', 'Недруги', 'm_angry'], ['soc', 'Своё общество', 'flag']].forEach(([k, t, ic]) => { const b = h('button', 'chip2' + (pv.rf === k ? ' on' : '')); b.appendChild(icon(ic)); b.appendChild(h('span', '', t)); b.onclick = () => { pv.rf = k; Snd.sfx('tap'); openPanel('people', true); }; flt.appendChild(b); });
    box.appendChild(flt);
    const pass = (o) => pv.rf === 'all' || pv.rf === relGroup(e, o) || (pv.rf === 'soc' && o.soc === e.soc && e.soc != null);
    let shown = 0;
    const famAll = Life.family ? Life.family(e).map((x) => x.o) : [], famSet = new Set(famAll.map((o) => o.id));
    for (const [g, title, ic] of GROUPS) {
      const L = (g === 'fam' ? famAll.filter((o) => pass(o) || pv.rf === 'fam') : others.filter((o) => !famSet.has(o.id) && relGroup(e, o) === g && pass(o))).sort((a, b) => (g === 'foe' ? (e.rel[a.id] || 0) - (e.rel[b.id] || 0) : (e.rel[b.id] || 0) - (e.rel[a.id] || 0)));
      if (!L.length) continue;
      const hd = h('button', 'rgh'); hd.appendChild(icon(ic)); hd.appendChild(h('span', '', title)); hd.appendChild(h('small', '', String(L.length))); if (g === 'none') hd.appendChild(h('em', '', pv.strangers ? 'скрыть' : 'показать'));
      if (g === 'none') hd.onclick = () => { pv.strangers = !pv.strangers; Snd.sfx('tap'); openPanel('people', true); };
      box.appendChild(hd);
      if (g === 'none' && !pv.strangers) continue;
      const rl = h('div', 'rlist'); box.appendChild(rl);
      for (const o of L) {
        shown++;
        const r = h('button', 'rrow g-' + g);
        r.appendChild(face(o, 'rf'));
        const t = h('div', 'rt'), nm = h('b'); nm.appendChild(icon(o.fem ? 'female' : 'male', 'sx')); nm.appendChild(document.createTextNode(pName(o) + (o.dying || !Sim.ents.includes(o) ? ' †' : ''))); t.appendChild(nm);
        const sub = h('small'); t.appendChild(sub); r.appendChild(t);
        const hs = h('span', 'rh'); r.appendChild(hs);
        onLive(() => {
          const mu = mutual(e, o), os = o.soc !== e.soc ? ' · ' + ((Town.byId(o.soc) || { name: 'без общества' }).name) : '';
          sub.innerHTML = '<span class="rl">' + Town.relLabel(e, o) + '</span>' + (mu ? ' <span class="mu ' + mu[1] + '">' + mu[0] + '</span>' : '') + os;
          hs.innerHTML = hearts(e.rel[o.id] || 0);
        });
        r.onclick = () => goPerson(o.id, 'rel');
        rl.appendChild(r);
      }
    }
    if (!shown && !others.some((o) => relGroup(e, o) === 'none' && pass(o))) box.appendChild(h('div', 'pempty', 'Здесь пока никого.'));
    box.appendChild(h('div', 'hint', 'Сердечки — как ' + e.name + ' относится к человеку; пометка — отвечает ли тот взаимностью. Симпатия растёт от разговоров, работы и праздников вместе, падает от ссор, драк и измен.'));
  }
  /* ---------- общества: коротко, по раскрытию — подробно ---------- */
  function socView(box) {
    if (typeof World !== 'undefined' && World.unlocked()) {   /* мир за краем карты: посольства и завоевания */
      const L = World.status(), b = btn('Мир за краем карты: посольства и завоевания' + (L.length ? ' · ' + L.length + (L.length === 1 ? ' поход' : ' похода') : ''), false, 'wide gold', 'globe'); b.onclick = () => { Snd.sfx('tap'); closePanel(); openWorld(); }; box.appendChild(b);
    }
    if (!Town.socs.length) { box.appendChild(h('div', 'pempty', 'Обществ пока нет. Двое взрослых рядом основывают общество и выбирают главу.')); return; }
    /* отношения между обществами — одной табличкой сверху */
    if (Town.socs.length > 1) {
      const rb = h('div', 'sdip'); rb.appendChild(h('div', 'lbl', 'Отношения обществ'));
      for (let i = 0; i < Town.socs.length; i++) for (let j = i + 1; j < Town.socs.length; j++) {
        const a = Town.socs[i], b = Town.socs[j], v = a.rel[b.id] || 0, war = a.war && a.war[b.id];
        const r = h('button', 'sdrow ' + (war ? 'war' : v >= 2 ? 'ok' : v <= -3 ? 'bad' : '')); r.title = 'Изменить отношения'; r.onclick = () => { Snd.sfx('tap'); relModal(a, b); };
        const na = h('span', 'sdn'); na.style.setProperty('--sc', a.color); na.textContent = a.name;
        const nb = h('span', 'sdn'); nb.style.setProperty('--sc', b.color); nb.textContent = b.name;
        const mid = h('span', 'sdm'); mid.appendChild(icon(war ? 'sword' : v >= 2 ? 'a_talk' : v <= -3 ? 'm_angry' : 'flag', 'pi16')); mid.appendChild(h('small', '', Town.relSocLabel(v, war)));
        r.append(na, mid, nb); rb.appendChild(r);
      }
      box.appendChild(rb);
    }
    for (const s of Town.socs) {
      const m = Town.members(s), L = Life.byId(s.leader), open = pv.sopen[s.id] != null ? pv.sopen[s.id] : Town.socs.length === 1;
      const war = s.war && Object.keys(s.war).some((k) => s.war[k]);
      const c = h('div', 'scard2' + (open ? ' open' : '')); c.style.setProperty('--sc', s.color);
      const hd = h('button', 'sh2'); hd.appendChild(img(Houses.bannerIcon(s.color), 'pi sban'));
      const ht = h('div', 'sht'); ht.appendChild(h('b', '', s.name)); const hs = h('small'); ht.appendChild(hs); hd.appendChild(ht);
      onLive(() => { hs.textContent = Town.members(s).length + ' чел.' + (L ? ' · глава ' + L.name : ''); });
      if (war) hd.appendChild(h('span', 'swar', '⚔ война'));
      hd.appendChild(h('em', '', open ? '▾' : '▸'));
      hd.onclick = () => { pv.sopen[s.id] = !open; Snd.sfx('tap'); openPanel('people', true); };
      c.appendChild(hd);
      if (!open) { box.appendChild(c); continue; }
      { const rn = h('button', 'pbtn srn', 'Переименовать'); rn.title = 'Дать обществу своё название'; rn.onclick = () => { Snd.sfx('tap'); renameSoc(s); }; c.appendChild(rn); }
      /* запасы — одной строкой */
      const res = h('div', 'sres'); c.appendChild(res);
      onLive(() => {
        res.innerHTML = '';
        const t = (ic, v, need, title) => { const q = h('span', 'sr' + (need && v < need ? ' low' : '')); q.title = title + (need && v < need ? ' — не хватает (нужно ' + need + ')' : ''); q.setAttribute('aria-label', title + ': ' + v); q.appendChild(icon(ic, 'pi16')); const tc = h('span', 'src'); tc.appendChild(h('b', '', String(v))); tc.appendChild(h('small', '', title)); q.appendChild(tc); res.appendChild(q); };
        const n = Town.members(s).length;
        t('coin', s.bank | 0, s.want && s.want.bank, 'казна'); t('wood', s.wood | 0, s.want && s.want.wood, 'дерево'); t('stone', s.stone | 0, s.want && s.want.stone, 'камень');
        t('food', Math.floor(s.food || 0), n, 'еда'); t('drop', Math.floor(s.water || 0), n, 'вода'); t('sword', Town.members(s).filter((e) => e.weapon).length, 0, 'оружие');
      });
      /* жители — лицами, нажми на лицо */
      c.appendChild(h('div', 'lbl', 'Жители'));
      const fg = h('div', 'sfaces');
      m.slice().sort((a, b) => (b.id === s.leader) - (a.id === s.leader) || b.age - a.age).forEach((e) => {
        const q = h('button', 'sface'); const fw = h('span', 'pfw'); fw.appendChild(face(e)); if (e.id === s.leader) fw.appendChild(icon('crown', 'crn')); q.appendChild(fw);
        q.appendChild(h('small', '', e.name)); const pi = icon(PROF_ICON[e.prof] || 'p_none', 'spi'); if (e.age >= 16 && e.prof) q.appendChild(pi);
        q.onclick = () => goPerson(e.id, 'info'); fg.appendChild(q);
      });
      c.appendChild(fg);
      /* пары и ссоры */
      const pairs = [], feuds = [];
      for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) { const a = m[i], b = m[j]; if (a.mate === b.id) pairs.push([a, b, a.mst === 2 ? 'женаты' : 'вместе']); else if ((a.rel[b.id] || 0) < 0 && (b.rel[a.id] || 0) < 0) feuds.push([a, b]); }
      if (pairs.length || feuds.length) {
        const rel = h('div', 'srel');
        for (const [a, b, t] of pairs) { const q = h('button', 'pchip love'); q.appendChild(icon('a_love', 'pi16')); q.appendChild(h('span', '', a.name + ' и ' + b.name + ' · ' + t)); q.onclick = () => goPerson(a.id, 'rel'); rel.appendChild(q); }
        for (const [a, b] of feuds) { const q = h('button', 'pchip feud'); q.appendChild(icon('m_angry', 'pi16')); q.appendChild(h('span', '', a.name + ' и ' + b.name + ' · ссора')); q.onclick = () => goPerson(a.id, 'rel'); rel.appendChild(q); }
        c.appendChild(rel);
      }
      /* постройки — строчками; комнаты по нажатию */
      const bs = Houses.list.filter((b) => b.soc === s.id), mn = Works.mines.filter((o) => o.soc === s.id).length, dk = Works.docks.filter((o) => o.soc === s.id).length, rd = Works.rods.filter((o) => o.soc === s.id).length;
      if (bs.length || mn || dk || rd) {
        c.appendChild(h('div', 'lbl', 'Постройки'));
        for (const b of bs) {
          const key = 'b' + b.id, r = h('button', 'sb2'); r.appendChild(icon(b.done ? 'house' : 'build', 'pi16'));
          const bt = h('span'); r.appendChild(bt); const bm = h('small'); r.appendChild(bm);
          onLive(() => { bt.textContent = b.name; bm.textContent = b.ruin ? 'рушится' : Houses.hurt(b) ? 'нужен ремонт' : b.done ? b.rooms.length + ' комн.' + (b.rooms.some((r) => r.school) ? ' · школа' : '') : 'строится ' + Math.round(b.prog * 100) + '%'; });
          r.onclick = () => { pv.fold[key] = !pv.fold[key]; Snd.sfx('tap'); openPanel('people', true); };
          c.appendChild(r);
          if (pv.fold[key]) {
            const rooms = h('div', 'srooms');
            b.rooms.slice().sort((a, c2) => c2.f - a.f || a.i - c2.i).forEach((rm) => {
              const q = h('span', 'room'), bd = UIA.badge[Houses.ROLES[rm.role].badge]; if (bd) { const i = img(bd, 'ri'); i.classList.remove('smooth'); q.appendChild(i); }
              const who = rm.owners.map((id) => (Life.byId(id) || {}).name).filter(Boolean);
              q.appendChild(document.createTextNode((rm.f + 1) + ' эт. · ' + Houses.ROLES[rm.role].n + (who.length ? ' · ' + who.join(', ') : '')));
              rooms.appendChild(q);
            });
            c.appendChild(rooms);
          }
        }
        const extra = [[mn, 'шахт'], [dk, 'причал'], [rd, 'громоотвод']].filter(([n]) => n).map(([n, t]) => t + ': ' + n).join(' · ');
        if (extra) c.appendChild(h('div', 'hint', extra));
      }
      if (s.want) c.appendChild(h('div', 'hint', 'Копят на новый дом.'));
      box.appendChild(c);
    }
  }
  /* ---------- летопись ---------- */
  const LOG_ICON = [[/[Цц]ел[ьи] эпохи/, 'crown'], [/застал/, 'm_angry'], [/предложение/, 'a_love'], [/ждёт ребёнка|Родил|родила/, 'heart'], [/Тайно/, 'a_love'], [/цветок/, 'heart'], [/Война/, 'sword'], [/Мир /, 'a_talk'], [/пал[а]? в бою|погиб/, 'm_sad'], [/поженил/, 'a_love'], [/заселил/, 'house'], [/заложил|Достроено/, 'build'], [/рушится|разрушен/, 'stone'], [/Основано|Раскол|опустело/, 'flag'], [/глава/, 'crown'], [/сделал/, 'sword'], [/подрались/, 'm_angry'], [/теперь/, 'p_none'], [/Спор/, 'm_angry']];
  /* ---------- родословная: все, кто за эту игру продолжил род (Life.lineage); можно сохранить и смотреть потом ---------- */
  function treeData(L) {   /* в JSON для сохранения: имя, пол, умер ли, иконка, пары и дети */
    const P = (o) => ({ id: o.id, n: o.name, f: o.fem ? 1 : 0, d: (o.dying || Sim.ents.indexOf(o) < 0) ? 1 : 0, a: Math.floor(o.age || 0), i: People.iconFor(o), c: (Town.byId(o.soc) || {}).color || null });
    const N = (n) => Object.assign(P(n.o), { k: n.pairs.map((q) => ({ p: q.p ? P(q.p) : null, c: q.kids.map(N) })) });
    return L.roots.map(N);
  }
  /* полноэкранная родословная — как карта: поколения рядами, пары рядом, линии к детям; двигается и масштабируется.
     Живые и умершие (†, серые); нажать на живого — его карточка. Сохраняется в память браузера (до 8), сохранённые можно открыть и удалить */
  let treeEl = null;
  function openTree(savedIdx) {
    if (treeEl) treeEl.remove();
    const saved = store.get('trees', []) || [];
    const T = savedIdx != null && saved[savedIdx] ? saved[savedIdx] : null;
    let roots, L = null;
    if (T) roots = T.roots; else { L = Life.lineage(); roots = treeData(L); }
    const el = treeEl = h('div', 'ftree'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Родословная');
    const bar = h('div', 'ft-bar');
    const ttl = h('div', 'ft-title'); ttl.appendChild(h('span', '', 'Родословная'));
    const info = h('small', '', T ? T.name + ' · сохранено: ' + T.when : roots.length ? 'Родов: ' + roots.length + ' · людей: ' + L.people + ' · поколений: ' + L.gens : 'Пока никто не продолжил род');
    ttl.appendChild(info); bar.appendChild(ttl);
    const btns = h('div', 'ft-btns');
    const mk = (txt, ic, f, cls) => { const b = h('button', 'pbtn ' + (cls || '')); if (ic) b.appendChild(icon(ic)); if (txt) b.appendChild(document.createTextNode(txt)); b.onclick = () => { Snd.sfx('tap'); f(); }; btns.appendChild(b); return b; };
    if (T) mk('К нынешнему роду', 'crown', () => openTree());
    else if (roots.length) mk('Сохранить', 'scroll', () => {
      const list = store.get('trees', []) || [], r0 = roots[0]; list.unshift({ name: 'Род ' + r0.n + (roots.length > 1 ? ' и ещё ' + (roots.length - 1) : ''), when: Town.dayStr() || new Date().toLocaleDateString(), roots }); if (list.length > 8) list.length = 8;
      if (store.set('trees', list)) { toast('Родословная сохранена', true); Snd.sfx('ok'); } else toast('Не хватило места в памяти'); openTree();
    }, 'gold');
    if (saved.length) { const sb = mk('Сохранённые · ' + saved.length, 'medal', () => { menu.style.display = menu.style.display === 'flex' ? 'none' : 'flex'; }); sb.setAttribute('aria-haspopup', 'true'); }
    mk('', 'search', () => fit(), 'sq').title = 'Показать всё';
    const x = mk('', null, () => closeTree(), 'sq ft-x'); x.title = 'Закрыть'; x.setAttribute('aria-label', 'Закрыть родословную');
    bar.appendChild(btns); el.appendChild(bar);
    /* список сохранённых */
    const menu = h('div', 'ft-menu'); menu.style.display = 'none';
    saved.forEach((S0, i) => { const r = h('div', 'ft-mi'); const o = h('button', 'pbtn' + (savedIdx === i ? ' on' : ''), S0.name + ' · ' + S0.when); o.onclick = () => { Snd.sfx('tap'); openTree(i); }; const del = h('button', 'pbtn sq', '✕'); del.title = 'Удалить'; del.setAttribute('aria-label', 'Удалить родословную ' + S0.name);
      del.onclick = () => confirmBox('Удалить сохранённую родословную «' + S0.name + '»?', () => { const l = store.get('trees', []) || []; l.splice(i, 1); store.set('trees', l); openTree(savedIdx === i ? null : savedIdx != null && savedIdx > i ? savedIdx - 1 : savedIdx); }); r.append(o, del); menu.appendChild(r); });
    el.appendChild(menu);
    /* поле-карта */
    const vp = h('div', 'ft-view'), world = h('div', 'ft-world'); vp.appendChild(world); el.appendChild(vp);
    if (!roots.length) vp.appendChild(h('div', 'ft-empty', 'Когда у пары родится ребёнок, здесь начнётся родословная: основатели рода, их дети, внуки — все, кто продолжил род за эту игру.'));
    /* раскладка: ширина узла = max(пара, дети); дети каждой пары — под серединой между родителями */
    const BW = 136, BH = 58, GX = 18, GG = 34, ROW = 116, boxes = [], lines = [];
    const lay = (n) => {
      const ps = (n.k || []).filter((q) => q.p).map((q) => q.p), unitW = BW * (1 + ps.length) + GX * ps.length;
      const groups = (n.k || []).map((q) => { const ks = q.c.map(lay); return { q, ks, w: ks.reduce((t, k) => t + k.w, 0) + GX * Math.max(0, ks.length - 1) }; }).filter((g) => g.ks.length);
      const kidsW = groups.reduce((t, g) => t + g.w, 0) + GG * Math.max(0, groups.length - 1);
      return { n, ps, groups, unitW, kidsW, w: Math.max(unitW, kidsW) };
    };
    const place = (L0, x0, y) => {
      const ux = x0 + (L0.w - L0.unitW) / 2, me = { x: ux, y, p: L0.n }; boxes.push(me);
      const pos = new Map(); pos.set(null, ux + BW / 2);
      L0.ps.forEach((p, j) => { const px = ux + (BW + GX) * (j + 1); boxes.push({ x: px, y, p, mate: 1 }); lines.push(['h', ux + BW + (BW + GX) * j, px, y + BH / 2]); pos.set(p, (ux + BW / 2 + px + BW / 2) / 2); });
      let cx = x0 + (L0.w - L0.kidsW) / 2;
      for (const g of L0.groups) {
        const from = g.q.p ? pos.get(L0.ps.find((p) => p === g.q.p) || null) : ux + BW / 2, tops = [];
        for (const k of g.ks) { place(k, cx, y + ROW); tops.push(cx + (k.w - k.unitW) / 2 + BW / 2); cx += k.w + GX; }
        cx += GG - GX;
        lines.push(['fork', from, y + (g.q.p ? BH / 2 : BH), tops, y + ROW, y + BH + (ROW - BH) / 2]);
      }
    };
    let X = 0; for (const r of roots) { const L1 = lay(r); place(L1, X, 0); X += L1.w + 80; }
    const totW = Math.max(BW, X - 80), totH = boxes.reduce((m, b) => Math.max(m, b.y + BH), BH);
    world.style.width = totW + 'px'; world.style.height = totH + 'px';
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', totW); svg.setAttribute('height', totH); svg.setAttribute('class', 'ft-lines');
    const path = (d, cls) => { const q = document.createElementNS(NS, 'path'); q.setAttribute('d', d); q.setAttribute('class', cls || ''); svg.appendChild(q); };
    for (const l of lines) {
      if (l[0] === 'h') path('M' + l[1] + ' ' + l[3] + 'H' + l[2], 'mate');
      else { const [, fx, fy, tops, ty, my] = l; let d = 'M' + fx + ' ' + fy + 'V' + my; const lo = Math.min(fx, ...tops), hi = Math.max(fx, ...tops); d += 'M' + lo + ' ' + my + 'H' + hi; for (const t of tops) d += 'M' + t + ' ' + my + 'V' + ty; path(d); }
    }
    world.appendChild(svg);
    for (const b of boxes) {
      const q = b.p, c = h('button', 'ft-node' + (q.d ? ' dead' : '') + (b.mate ? ' mate' : '')); c.style.left = b.x + 'px'; c.style.top = b.y + 'px'; if (q.c) c.style.setProperty('--sc', q.c);
      const im = img(q.i, 'ft-face'); im.classList.remove('smooth'); c.appendChild(im);
      const t = h('div', 'ft-t'); const nm = h('b'); nm.appendChild(icon(q.f ? 'female' : 'male', 'sx')); nm.appendChild(document.createTextNode(q.n)); t.appendChild(nm); t.appendChild(h('small', '', q.d ? '† ' + q.a + ' л.' : q.a + ' л.')); c.appendChild(t);
      c.title = q.n + (q.d ? ' — умер' + (q.f ? 'ла' : '') : '') + ', ' + q.a + ' л.';
      if (!T && !q.d && q.id != null) c.onclick = () => { if (moved) return; closeTree(); goPerson(q.id, 'info'); };
      world.appendChild(c);
    }
    /* перемещение и масштаб — как у карты */
    let z = 1, ox = 0, oy = 0, moved = false;
    const apply = () => { world.style.transform = 'translate(' + ox + 'px,' + oy + 'px) scale(' + z + ')'; };
    const fit = () => { const r = vp.getBoundingClientRect(); z = Math.max(r.width < 600 ? .5 : .15, Math.min(1.2, Math.min((r.width - 40) / totW, (r.height - 40) / totH))); ox = totW * z > r.width - 40 ? 20 : (r.width - totW * z) / 2; oy = Math.max(20, (r.height - totH * z) / 2); apply(); };   /* на телефоне не мельче половины — дальше двигать пальцем */
    const zoomAt = (k, cx, cy) => { const nz = Math.max(.15, Math.min(3, z * k)); ox = cx - (cx - ox) * nz / z; oy = cy - (cy - oy) * nz / z; z = nz; apply(); };
    vp.addEventListener('wheel', (ev) => { ev.preventDefault(); const r = vp.getBoundingClientRect(); zoomAt(ev.deltaY < 0 ? 1.15 : 1 / 1.15, ev.clientX - r.left, ev.clientY - r.top); }, { passive: false });
    const pts = new Map(); let pinch = 0, last = null;
    vp.addEventListener('pointerdown', (ev) => { pts.set(ev.pointerId, [ev.clientX, ev.clientY]); moved = false; last = [ev.clientX, ev.clientY]; if (pts.size === 2) { const [a, b2] = [...pts.values()]; pinch = Math.hypot(a[0] - b2[0], a[1] - b2[1]); } });
    vp.addEventListener('pointermove', (ev) => {
      if (!pts.has(ev.pointerId)) return; pts.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (pts.size === 2) { const [a, b2] = [...pts.values()], d = Math.hypot(a[0] - b2[0], a[1] - b2[1]), r = vp.getBoundingClientRect(); if (pinch) zoomAt(d / pinch, (a[0] + b2[0]) / 2 - r.left, (a[1] + b2[1]) / 2 - r.top); pinch = d; moved = true; return; }
      const dx = ev.clientX - last[0], dy = ev.clientY - last[1]; if (Math.abs(dx) + Math.abs(dy) > 2) moved = true; ox += dx; oy += dy; last = [ev.clientX, ev.clientY]; apply();
    });
    const up = (ev) => { pts.delete(ev.pointerId); if (pts.size < 2) pinch = 0; if (pts.size === 1) last = [...pts.values()][0]; };
    vp.addEventListener('pointerup', up); vp.addEventListener('pointercancel', up); vp.addEventListener('pointerleave', up);
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeTree(); });
    document.getElementById('app').appendChild(el); requestAnimationFrame(fit); x.focus();
  }
  function closeTree() { if (treeEl) { treeEl.remove(); treeEl = null; } }
  function logView(box) {
    if (!Town.log.length) { box.appendChild(h('div', 'pempty', 'Летопись пуста.')); return; }
    const l = h('div', 'llist');
    for (const it of Town.log) {
      const r = h('div', 'lrow' + (it.big ? ' big' : '')); if (it.c) r.style.setProperty('--sc', it.c);
      const ic = (LOG_ICON.find(([re]) => re.test(it.txt)) || [0, 'scroll'])[1]; r.appendChild(icon(ic, 'lic'));
      const c = h('div'); c.appendChild(h('small', '', it.t)); c.appendChild(h('span', '', it.txt)); r.appendChild(c); l.appendChild(r);
    }
    box.appendChild(l);
  }
  /* ---------- слежка камерой ---------- */
  const followChip = h('button', 'follow'); followChip.style.display = 'none'; stage.appendChild(followChip);
  followChip.onclick = () => setFollow(null);
  let followFl = false, flLost = 0;
  function followFlight() { setFollow(null); followFl = true; flLost = 0; followChip.innerHTML = ''; followChip.appendChild(img(Icons.ui('star'))); followChip.appendChild(h('span', '', 'Слежу за полётом')); followChip.appendChild(h('em', '', '✕')); followChip.style.display = 'flex'; }
  function setFollow(id) {
    followFl = false; followId = id; const e = id != null ? Life.byId(id) : null;
    if (e) { People.setSel(e.id); followChip.innerHTML = ''; followChip.appendChild(face(e, 'rf')); followChip.appendChild(h('span', '', 'Слежу: ' + e.name)); followChip.appendChild(h('em', '', '✕')); followChip.style.display = 'flex'; }
    else { followChip.style.display = 'none'; }
  }
  /* метка на жителе (кнопка в его карточке): над ним всегда золотой ромб (people.js); ушёл за край экрана — у края плашка
     с лицом, именем и стрелкой к нему, по нажатию — его карточка. Метка одна: новая снимает прошлую */
  let markId = null, markName = ''; const markEdge = h('button', 'markedge'); markEdge.style.display = 'none'; stage.appendChild(markEdge);
  markEdge.onclick = () => { if (markId != null) goPerson(markId); };
  function setMark(id) { markId = id; const o = id != null ? Life.byId(id) : null; markName = o ? o.name : ''; People.setMark(id); markEdge.style.display = 'none'; markEdge.dataset.k = ''; }
  function markStep() {
    if (markId == null) return;
    const e = Life.byId(markId); if (!e || e.dying || e.name !== markName) { setMark(null); return; }   /* умер или новый мир (номера жителей начались заново) */
    const st = stage.getBoundingClientRect(), fr = field.getBoundingClientRect(), sx = fr.left + (e.x / W) * fr.width, sy = fr.top + ((e.y - 8) / H) * fr.height;
    if (sx > st.left + 4 && sx < st.right - 4 && sy > st.top + 4 && sy < st.bottom - 4) { if (markEdge.style.display !== 'none') markEdge.style.display = 'none'; return; }
    if (markEdge.dataset.k !== String(e.id)) { markEdge.dataset.k = String(e.id); markEdge.innerHTML = ''; markEdge.appendChild(face(e, 'rf')); markEdge.appendChild(h('span', '', e.name)); markEdge.appendChild(h('i', 'ar')); }
    const x = Math.max(70, Math.min(st.width - 70, sx - st.left)), y = Math.max(60, Math.min(st.height - 40, sy - st.top));
    markEdge.style.left = x + 'px'; markEdge.style.top = y + 'px'; markEdge.style.display = 'flex';
    markEdge.lastChild.style.transform = 'rotate(' + Math.atan2(sy - st.top - y, sx - st.left - x).toFixed(2) + 'rad)';
  }
  /* жители за краем экрана (мир шире экрана): у края — «‹ 3» / «2 ›», нажатие сдвигает камеру к ним */
  const offL = h('button', 'offedge l'), offR = h('button', 'offedge r'); offL.style.display = offR.style.display = 'none'; stage.append(offL, offR);
  const panToX = (wx) => { const px = (wx / W - .5) * W * cs; view.x = -px * view.z; applyView(); };
  let offLX = null, offRX = null; offL.onclick = () => { if (offLX != null) { if (followId != null) setFollow(null); panToX(offLX); Snd.sfx('tap'); } }; offR.onclick = () => { if (offRX != null) { if (followId != null) setFollow(null); panToX(offRX); Snd.sfx('tap'); } };
  function offStep() {
    const on = title.classList.contains('hide'); if (!on) { offL.style.display = offR.style.display = 'none'; return; }
    const st = stage.getBoundingClientRect(), fr = field.getBoundingClientRect(); let nl = 0, nr = 0, sl = 0, sr = 0;
    for (const e of Sim.ents) { if (!e.name || e.z || e.dying || e.dead) continue; const sx = fr.left + (e.x / W) * fr.width; if (sx < st.left) { nl++; sl += e.x; } else if (sx > st.right) { nr++; sr += e.x; } }
    offLX = nl ? sl / nl : null; offRX = nr ? sr / nr : null;
    offL.style.display = nl ? '' : 'none'; offR.style.display = nr ? '' : 'none';
    if (nl) { offL.textContent = '‹ ' + nl; offL.title = 'За краем экрана слева: ' + nl + ' — показать'; } if (nr) { offR.textContent = nr + ' ›'; offR.title = 'За краем экрана справа: ' + nr + ' — показать'; }
  }
  /* камера плавно держит выбранного в середине видимой части сцены (над открытой панелью) */
  function followStep() {
    if (followFl) {   /* камера за летательным аппаратом: держит его в середине, пока он в воздухе или на старте */
      const f = typeof Flight !== 'undefined' ? Flight.focus() : null; if (!f) { if (++flLost > 240) setFollow(null); return; } flLost = 0;
      const z = Math.max(view.z, 1.8), px = (f.x / W - .5) * W * cs, py = (f.y / H - .5) * H * cs;
      view.z += (z - view.z) * .08; view.x += (-px * view.z - view.x) * .08; view.y += (-py * view.z - gapOY - view.y) * .08; applyView(); return;
    }
    if (followId == null) return;
    const e = Life.byId(followId); if (!e || e.dying) { setFollow(null); return; }
    const st = stage.getBoundingClientRect(), pr = panel.classList.contains('open') ? panel.getBoundingClientRect() : null;
    const visBottom = pr ? Math.min(st.bottom, pr.top) : st.bottom, cyScreen = (st.top + visBottom) / 2 - (st.top + st.height / 2);
    const z = Math.max(view.z, 2.4), px = (e.x / W - .5) * W * cs, py = ((e.y - 6) / H - .5) * H * cs;
    view.z += (z - view.z) * .12; view.x += (-px * view.z - view.x) * .12; view.y += (-py * view.z + cyScreen - gapOY - view.y) * .12; applyView();
  }

  /* ---------- панели ---------- */
  let openedPanel = '';
  function closePanel() { if (G.menuPause && openedPanel === 'world') { G.menuPause = false; G.paused = false; } if (openedPanel === 'people' && !cardEnt) People.setSel(null); openedPanel = '';   /* стрелка выбора — только пока открыт житель, иначе её путают с меткой */ panel.classList.remove('open'); if (People.setSocMark) People.setSocMark(false); updateHud(); }
  function openPanel(name, force) {
    if (!force && openedPanel === name) { closePanel(); return; }
    if (G.menuPause && name !== 'world') { G.menuPause = false; G.paused = false; }
    if (openedPanel === 'people' && name !== 'people' && !cardEnt) People.setSel(null);
    const keep = openedPanel === name ? [panel.scrollTop, (panel.querySelector('.pbody') || {}).scrollTop | 0] : null;   /* перерисовка того же окна (сменил работу, купил) — прокрутка остаётся на месте */
    closePicker(); openedPanel = name; panel.innerHTML = ''; panel.dataset.kind = name;
    const titles = { fly: 'Небо и полёты', era: 'Прохождение', elements: 'Элементы', brush: 'Кисть', weather: 'Небо и погода', world: 'Мир', goals: G.camp ? 'Цели дня' : 'Мудрец', settings: 'Настройки', people: 'Жители', chron: 'Летопись', shelter: 'Убежище' };
    const hd = h('div', 'phead'); hd.appendChild(h('span', '', titles[name])); const x = h('button', 'x'); x.title = 'Закрыть'; x.setAttribute('aria-label', 'Закрыть'); x.appendChild(img(Icons.ui('close'))); x.onclick = closePanel; hd.appendChild(x);
    const body = h('div', 'pbody'); panel.append(hd, body);
    /* ручка шторки: потянуть вниз — закрыть (удобно на телефоне) */
    const grip = h('div', 'pgrip'); panel.prepend(grip);
    let sy = null; const down = (ev) => { sy = ev.clientY; }, upf = (ev) => { if (sy != null && ev.clientY - sy > 50) closePanel(); sy = null; };
    for (const el of [grip, hd]) { el.addEventListener('pointerdown', down); el.addEventListener('pointerup', upf); }
    ({ fly: pFly, era: pEra, elements: pElements, weather: pWeather, world: pWorld, goals: pGoals, settings: pSettings, people: pPeople, chron: pChron, shelter: pShelter })[name](body);
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', titles[name] || '');
    tidyRows(panel);
    if (People.setSocMark) People.setSocMark(name === 'people' && pv.tab === 'soc');   /* метки обществ над людьми — пока смотрим «Общества» */
    panel.classList.add('open'); updateHud();
    if (keep) { panel.scrollTop = keep[0]; body.scrollTop = keep[1]; }
  }
  /* ряды выбора: число кнопок в data-n — CSS раскладывает их ровно (2 — пополам, 4 — 2×2, 5 — 3+2), без одиноких хвостов */
  function tidyRows(root) { root.querySelectorAll('.row').forEach((r) => { const n = r.querySelectorAll(':scope > .btn:not(.wide)').length; if (n) r.dataset.n = n; }); root.querySelectorAll('.btn.on').forEach((b) => b.setAttribute('aria-pressed', 'true')); }
  function btn(txt, on, cls, ic) { const b = h('button', 'btn pb ' + (cls || '') + (on ? ' on' : '')); if (ic) b.appendChild(img(Icons.ui(ic))); b.appendChild(document.createTextNode(txt)); return b; }
  function pElements(body) {
    const cats = h('div', 'cats'), grid = h('div', 'grid'), hint = h('div', 'hint', 'Выбери элемент и води пальцем по миру.');
    const fill = () => {
      cats.innerHTML = ''; grid.innerHTML = '';
      CATS.forEach((c, i) => { const b = h('button', 'cat pb' + (i === G.cat ? ' on' : '')); b.title = c.name; b.setAttribute('aria-label', c.name); b.appendChild(img(catIcon(c))); b.onclick = () => { G.cat = i; saveSet(); fill(); Snd.sfx('tap'); }; cats.appendChild(b); });
      CATS[G.cat].els.filter(exists).forEach((k) => {
        const lock = !isUnlocked(k); const t = h('button', 'tile pb' + (k === G.sel ? ' on' : '') + (lock ? ' lock' : ''));
        t.appendChild(img(iconOf(k), 'el')); t.appendChild(h('span', '', nameOf(k))); if (lock) t.appendChild(img(Icons.ui('lock'), 'lk'));
        t.onclick = () => { if (lock) { hint.textContent = lockHint(k); Snd.sfx('nope'); return; } select(k); closePanel(); };
        t.onmouseenter = () => { hint.textContent = lock ? lockHint(k) : (hintOf(k) || ''); }; t.onfocus = t.onmouseenter;
        grid.appendChild(t);
      });
      hint.textContent = CATS[G.cat].name + ': ' + CATS[G.cat].els.filter(exists).map(nameOf).join(', ');
    };
    fill(); body.append(cats, grid, hint);
  }
  let timeUI = null;   /* ползунок времени в окне «Небо и погода» (обновляется из главного цикла) */
  function pWeather(body) {
    const mk = (title, opts, cur, set) => { const r = h('div', 'row'); r.appendChild(h('div', 'lbl', title)); opts.forEach((o) => { const b = btn(o[1], cur() === o[0], '', o[2]); b.onclick = () => { set(o[0]); Snd.sfx('tap'); openPanel('weather', true); updateHud(); }; r.appendChild(b); }); body.appendChild(r); };
    { const dr = btn(dateText(), false, 'wide calbtn', 'sun'); dr.title = 'Открыть календарь'; dr.appendChild(h('em', '', 'Календарь ›')); dr.onclick = () => { closePanel(); calendarModal(); }; const r0 = h('div', 'row'); r0.appendChild(dr); body.appendChild(r0); }
    /* время суток: ползунок и подпись, которая показывает час и часть суток */
    const lab = h('div', 'lbl', ''), sl = h('div', 'sl'), rg = h('input'), val = h('b', '', ''), tr = h('div', 'row');
    rg.type = 'range'; rg.min = 0; rg.max = 1439;
    const showT = () => { const p = Sky.label().split(' · '); lab.textContent = 'Время суток: ' + p[1]; val.textContent = p[0]; };
    rg.oninput = () => { timeUI.drag = true; Sky.set({ time: rg.value / 1440 }); showT(); };
    rg.onchange = () => { timeUI.drag = false; saveSet(); };
    timeUI = { rg, showT: () => { rg.value = Math.round(Sky.time * 1440) % 1440; showT(); }, drag: false }; timeUI.showT();
    sl.append(rg, val); tr.append(lab, sl); body.appendChild(tr);
    mk('Ход времени', SPEEDS, () => G.tcycle ? Sky.Y.daySec : 0, (v) => { if (!v) { G.tcycle = false; Sky.set({ auto: false }); } else { G.tcycle = true; G.dsec = v; Sky.set({ auto: true, dsec: v }); } saveSet(); });
    mk('Длина сезона', SEASON_LEN, () => Sky.Y.slen, (v) => { G.slen = v; Sky.set({ slen: v }); seasonTick(); saveSet(); });
    mk('Погода', [['a', 'Авто', 'sun'], [0, 'Ясно'], [1, 'Дождь', 'cloud'], [2, 'Снег', 'snow'], [3, 'Гроза', 'bolt']], () => G.wauto ? 'a' : G.weather, (v) => { if (v === 'a') { G.wauto = true; wLeft = 0; } else { G.wauto = false; G.weather = Sim.weather = v; if (v === 3) G.stormed = true; } saveSet(); });
    mk('Ветер', [[-1, '← Влево'], [0, 'Штиль'], [1, 'Вправо →']], () => G.wind, (v) => { G.wind = Sim.wind = v; });
    mk('Фон по местности', [['auto', 'Авто'], ['forest', 'Равнины'], ['desert', 'Пустыня'], ['snow', 'Снег'], ['rock', 'Скалы'], ['volcano', 'Вулкан'], ['sea', 'Море'], ['beach', 'Пляж'], ['cave', 'Пещера']], () => G.biome, (v) => { G.biome = v; Sky.set({ lock: v }); saveSet(); });
    body.appendChild(h('div', 'hint', 'Авто: горы и холмы за миром подстраиваются под то, что лежит на земле.'));
  }
  /* ---------- времена года ---------- */
  const SEASON = [
    { n: 'Весна', c: '#6cc86a', t: 14, txt: 'Тает снег, зеленеют деревья, цветут цветы. Частые дожди. Люди сажают семена.' },
    { n: 'Лето', c: '#f6c84e', t: 26, txt: 'Тепло и ясно, изредка грозы. Люди купаются и рыбачат, ходят в лёгкой одежде.' },
    { n: 'Осень', c: '#e0782a', t: 10, txt: 'Листва желтеет и краснеет, моросят дожди. Люди заготавливают дрова и надевают шарфы.' },
    { n: 'Зима', c: '#8ac8f0', t: -1, txt: 'Снегопады, деревья в инее. Люди в шапках, греются у костров и сидят по домам.' }];
  const SEASON_LEN = [[2, '2 дня'], [3, '3 дня'], [6, '6 дней'], [12, '12 дней'], [24, '24 дня']];   /* сколько суток длится каждое время года */
  const SPEEDS = [[0, 'Стоит'], [240, 'Обычный'], [80, 'Быстрый'], [24, 'Очень быстрый'], [6, 'Вихрь']];
  const dateText = () => { const Y = Sky.Y; return SEASON[Y.season].n + ' · день ' + (Y.dos + 1) + ' · год ' + Y.year + ' · ' + Math.round(Sky.seasonTemp()) + '°'; };
  const WSEAS = [[.66, .28, 0, .06], [.8, .1, 0, .1], [.62, .32, 0, .06], [.68, 0, .32, 0]];   /* вес: ясно, дождь, снег, гроза — по сезонам; ясно чаще, чтобы мир не заливало водой и снегом */
  let wLeft = .5, seasKey = '';
  function autoWeather(dtMs) {
    if (!G.wauto || G.paused || !Sky.auto) return;
    wLeft -= dtMs * G.speed / (Sky.Y.daySec * 1000);
    if (wLeft > 0) return;
    const w = WSEAS[Sky.Y.season]; let r = Math.random(), k = 0; while (k < 3 && (r -= w[k]) > 0) k++;
    G.weather = Sim.weather = k; if (k === 3) G.stormed = true; wLeft = k === 0 ? .4 + Math.random() * .7 : .06 + Math.random() * .12;
    updateHud();
  }
  /* сезон меняет краски мира, температуру воздуха и значок на кнопке погоды */
  function seasonTick() {
    const Y = Sky.Y, t = Sky.seasonT(), key = Y.season + ':' + Math.round(t * 20);
    if (key !== seasKey) { const prev = seasKey.split(':')[0]; seasKey = key; Render.setSeason(Y.season, t); if (prev !== String(Y.season)) { updateHud(); if (prev !== '' && calEl) calendarModal(true); } }
    const tp = Math.round(Sky.seasonTemp()); if (tp !== AMB) AMB = tp;
  }
  let calEl = false;
  function calendarModal(keep) {
    const Y = Sky.Y; let view = Y.season;
    const w = h('div'); w.className = 'cal'; const hd = h('div', 'phead'); hd.appendChild(h('span', '', 'Календарь · год ' + Y.year)); const x = h('button', 'x'); x.appendChild(img(Icons.ui('close'))); x.onclick = () => { calEl = false; hideModal(); }; hd.appendChild(x); w.appendChild(hd);
    const tabs = h('div', 'row'), grid = h('div', 'dgrid'), info = h('div', 'hint'), sp = h('div', 'row');
    const fill = () => {
      tabs.innerHTML = ''; grid.innerHTML = '';
      SEASON.forEach((q, i) => { const b = btn(q.n, i === view, 'stab'); b.style.setProperty('--sc', q.c); b.onclick = () => { view = i; Snd.sfx('tap'); fill(); }; tabs.appendChild(b); });
      for (let i = 0; i < Y.slen; i++) {
        const cur = view === Y.season && i === Y.dos, past = view < Y.season || (view === Y.season && i < Y.dos), d = h('button', 'day pb' + (cur ? ' cur' : past ? ' past' : ''), String(i + 1));
        d.style.setProperty('--sc', SEASON[view].c);
        d.onclick = () => { Sky.set({ day: (Y.year - 1) * 4 * Y.slen + view * Y.slen + i, time: .3 }); G.time = .3; wLeft = 0; saveSet(); Snd.sfx('tap'); seasonTick(); fill(); };
        grid.appendChild(d);
      }
      info.innerHTML = '<b>' + SEASON[view].n + '</b> · около ' + SEASON[view].t + '°<br>' + SEASON[view].txt;
    };
    SPEEDS.forEach((o) => { const b = btn(o[1], (G.tcycle ? Y.daySec : 0) === o[0], ''); b.onclick = () => { if (!o[0]) { G.tcycle = false; Sky.set({ auto: false }); } else { G.tcycle = true; G.dsec = o[0]; Sky.set({ auto: true, dsec: o[0] }); } saveSet(); Snd.sfx('tap'); calendarModal(true); }; sp.appendChild(b); });
    fill(); w.append(tabs, grid, info, h('div', 'lbl', 'Ход времени'), sp);
    calEl = true; showModal(w);
  }
  function pWorld(body) {
    flyRow(body, false);
    /* режим мира: «Аркада» (как было) или «Реализм» — ничего из пустоты, голод и холод ранят, выживать приходится вместе */
    if (typeof Era !== 'undefined' && Era.on) { const r = h('div', 'row'); r.appendChild(h('div', 'lbl', 'Прохождение')); const b = btn('Эпоха: ' + Era.LIST[Era.idx].n, false, 'wide gold', Era.LIST[Era.idx].ic); b.onclick = () => openPanel('era', true); r.appendChild(b); body.appendChild(r); body.appendChild(h('div', 'hint', 'В прохождении мир всегда в режиме «Реализм»: ничего из пустоты, голод и холод убивают. Если умрут все — игра окончена.')); }
    else { const r = h('div', 'row'); r.appendChild(h('div', 'lbl', 'Режим мира'));
      [[false, 'Аркада', 'star'], [true, 'Реализм', 'flame']].forEach(([v, t, ic]) => { const b = btn(t, !!G.real === v, '', ic); b.onclick = () => { setReal(v); Snd.sfx('tap'); openPanel('world', true); }; r.appendChild(b); });
      body.appendChild(r);
      body.appendChild(h('div', 'hint', G.real ? 'Реализм: дерево, камень и еду добывают только из мира (рубят деревья, бьют камень, охотятся, рыбачат, собирают травы, растят огороды). Голод и холод ранят и убивают — греться у очага или костра, запасы общие.' : 'Аркада: жители получают ресурсы с запасом, голод и холод только портят настроение.')); }
    const col = h('div', 'row'); body.appendChild(col);
    const add = (t, ic, f, cls) => { const b = btn(t, false, 'wide ' + (cls || ''), ic); b.onclick = f; col.appendChild(b); };
    if (typeof Shelter !== 'undefined' && Shelter.on) add('Новая игра', 'undo', () => confirmBox('Начать убежище заново? Текущее пропадёт.', () => { closePanel(); shStop(); shDrop(); startShelter(true); }));
    else if (typeof Era !== 'undefined' && Era.on) add('Новая игра', 'undo', () => confirmBox('Начать прохождение заново? Текущее пропадёт.', () => { closePanel(); startCampaign(); }));
    else add('Новый мир', 'globe', () => confirmBox((typeof Era !== 'undefined' && Era.on ? 'Прохождение закончится. ' : '') + 'Начать новый пустой мир? Текущий пропадёт (его можно сохранить в галерею).', () => { pushUndo(); newWorld('void'); closePanel(); }));
    if (typeof World !== 'undefined' && World.unlocked() && !(typeof Shelter !== 'undefined' && Shelter.on)) add('Мир за краем карты', 'globe', () => { closePanel(); openWorld(); });
    add('Сохранения', 'save', () => { closePanel(); slotsModal(true); });   /* одно окно: сохранить и загрузить игру целиком (старая галерея снимков мира убрана) */
    add('Настройки', 'gear', () => openPanel('settings', true));
    add('Главное меню', 'home', () => { closePanel(); showTitle(); });
  }
  /* ---------- кампания «От пещеры до города» (era.js) ---------- */
  /* цели эпохи: галочка, название, что нужно и сколько есть, полоска, награда */
  function goalsBox(body) {
    const G = Era.goals(); if (!G.length) return;
    body.appendChild(h('div', 'lbl', 'Цели эпохи · ' + G.filter((q) => q.done).length + ' из ' + G.length));
    const box = h('div', 'eragoals');
    for (const q of G) {
      const r = h('div', 'eragoal' + (q.done ? ' done' : '')); r.appendChild(img(Icons.ui('check')));
      r.appendChild(h('b', '', q.t));
      r.appendChild(h('small', '', q.h + (q.done ? '' : ' · ' + q.cur + ' из ' + q.need + (q.wait ? ' — запас есть, ждём зимы' : ''))));
      const bar = h('i'), f = h('em'); f.style.width = Math.round(Math.min(1, q.cur / q.need) * 100) + '%'; bar.appendChild(f); r.appendChild(bar);
      r.appendChild(h('small', 'rw', (q.done ? 'Получено: ' : 'Награда: ') + q.rw)); box.appendChild(r);
    }
    body.appendChild(box);
    body.appendChild(h('div', 'hint', 'Цели не обязательны: эпоху меняют знания и новое поколение, а цели ускоряют путь и пополняют сундук рода.'));
  }
  function pEra(body) {
    if (typeof Era === 'undefined' || !Era.on) { body.appendChild(h('div', 'hint', 'Прохождение не идёт. Начать его можно в главном меню.')); return; }
    const L = Era.LIST[Era.idx], g = Era.goal();
    const top = h('div', 'erahead'); top.appendChild(img(Icons.ui(L.ic))); top.appendChild(h('div', '', '<b>' + L.n + '</b><small>Эпоха ' + (Era.idx + 1) + ' из 4</small>')); body.appendChild(top);
    body.appendChild(h('div', 'hint', L.d));
    if (g) {
      body.appendChild(h('div', 'lbl', 'До эпохи «' + g.next.n + '»'));
      const bar = (t, v, ok) => { const r = h('div', 'erabar' + (ok ? ' ok' : '')); r.appendChild(h('span', '', t)); const q = h('i'); const f = h('em'); f.style.width = Math.round(v * 100) + '%'; q.appendChild(f); r.appendChild(q); body.appendChild(r); };
      bar('Знания: ' + g.knowN + ' из ' + g.needN, g.know, g.know >= 1);
      bar('Поколение: нужны взрослые ' + g.genNeed + '-го, сейчас старшее взрослое — ' + g.gen + '-е', Math.min(1, g.gen / g.genNeed), g.gen >= g.genNeed);
      { const t = Era.eta(), yr = (n) => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'год' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'года' : 'лет');
        if (t) {   /* сколько ждать: поколение и знания, и когда примерно следующий этап */
          const gl = t.genY <= 0 ? 'Нужное поколение уже выросло.' : t.kid ? 'До смены поколения — около ' + yr(t.genY) + ': старшему из ' + t.need + '-го поколения (' + t.kid.name + ') сейчас ' + yr(t.kid.age) + ', взрослым станет в 16.' : 'Детей ' + t.need + '-го поколения ещё нет: сначала у взрослых ' + (t.need - 1) + '-го должен родиться ребёнок и вырасти — около ' + yr(t.genY) + '.';
          const kl = t.knowY == null ? 'Знания сейчас не копятся.' : t.knowY <= 0 ? 'Знаний уже хватает.' : 'Знаний при нынешнем темпе хватит примерно через ' + yr(t.knowY) + '.';
          body.appendChild(h('div', 'hint', gl + ' ' + kl + (t.knowY != null ? ' <b>Следующий этап — примерно через ' + yr(Math.max(t.genY, t.knowY, 0)) + '</b> (год — 30 секунд игры, на ускорении быстрее).' : '')));
        } }
      body.appendChild(h('div', 'hint', 'Знания копят взрослые, дома, рождения и находки в шахтах. Цели ускоряют путь.'));
      goalsBox(body);
      const ul = h('ul', 'eralist'); for (const t of g.next.open) ul.appendChild(h('li', '', t)); body.appendChild(h('div', 'lbl', 'Откроется')); body.appendChild(ul);
    } else { body.appendChild(h('div', 'hint', 'Род дошёл до Нового времени. Прохождение завершено — мир живёт дальше.')); goalsBox(body); flyRow(body, true); }
    const live = Sim.ents.filter((e) => !e.z && !e.dying && !e.dead && e.name).length;
    body.appendChild(h('div', 'hint', 'Жителей: ' + live + ' · прошло лет: ' + Era.years() + ' · старшее поколение: ' + Era.gen));
    const lad = h('div', 'eraladder'); Era.LIST.forEach((q, i) => { const r = h('div', 'erastep' + (i < Era.idx ? ' done' : i === Era.idx ? ' now' : '')); r.appendChild(img(Icons.ui(i < Era.idx ? 'check' : q.ic))); r.appendChild(h('span', '', q.n + (i <= Era.idx ? ' · цели ' + Era.goalsDone(i) + '/4' : ''))); lad.appendChild(r); }); body.appendChild(lad);
    const rr = h('div', 'row'); const b = btn('Начать прохождение заново', false, 'wide', 'undo'); b.onclick = () => confirmBox('Начать прохождение сначала? Текущий род пропадёт.', () => startCampaign()); rr.appendChild(b); body.appendChild(rr);
  }
  const eraChip = h('button', 'erachip pb'); eraChip.title = 'Прохождение: эпоха и что нужно до следующей'; eraChip.onclick = () => { Snd.sfx('tap'); openPanel('era'); };
  $('#app').appendChild(eraChip);
  /* в правом верхнем углу: сколько игровых лет прошло с начала этой игры (год — как у возраста жителей: 1800 шагов мира, 30 с) */
  const clockChip = h('div', 'playclock'); clockChip.title = 'Сколько игровых лет прошло с начала игры'; $('#app').appendChild(clockChip); let clockS = -1;
  function clockUpdate() {
    const on = title.classList.contains('hide'); clockChip.style.display = on ? '' : 'none'; if (!on) return;
    const y = Math.max(0, Math.floor((Sim.frame - (Sim.frame0 || 0)) / 1800)); if (y === clockS) return; clockS = y;
    clockChip.textContent = y + ' ' + (y % 10 === 1 && y % 100 !== 11 ? 'год' : y % 10 >= 2 && y % 10 <= 4 && (y % 100 < 10 || y % 100 >= 20) ? 'года' : 'лет');
  }
  function eraChipUpdate() {
    const on = typeof Era !== 'undefined' && Era.on && title.classList.contains('hide'); eraChip.style.display = on ? '' : 'none'; if (!on) return;
    const L = Era.LIST[Era.idx], g = Era.goal(), p = g ? Math.min(g.know, g.gen / g.genNeed) : 1;
    eraChip.innerHTML = ''; eraChip.appendChild(img(Icons.ui(L.ic)));
    const t = h('div', '', '<b>' + L.n + '</b><small>' + (g ? 'поколение ' + Era.gen + ' · ' + Math.round(p * 100) + '%' : 'прохождение завершено') + ' · цели ' + Era.goalsDone(Era.idx) + '/4' + '</small>'); eraChip.appendChild(t);
    const q = h('i'); const f = h('em'); f.style.width = Math.round(p * 100) + '%'; q.appendChild(f); eraChip.appendChild(q);
  }
  setInterval(() => { eraChipUpdate(); if (openedPanel === 'era' && !G.paused) { const sc = panel.querySelector('.pbody'), st = sc ? sc.scrollTop : 0; openPanel('era', true); const sc2 = panel.querySelector('.pbody'); if (sc2) sc2.scrollTop = st; } }, 1000);
  function startCampaign() {
    G.camp = false; lastMode = 'era'; title.classList.add('hide'); $('#app').classList.remove('intitle'); hideModal(); closePanel();
    pushUndo(); newWorld('camp'); undoStack.length = 0;
    Sky.set({ day: Sky.Y.year * 4 * Sky.Y.slen, time: .28 }); G.time = .28; seasonTick();   /* начало — весеннее утро */
    Era.start(Sim); view.z = 1; view.x = 0; view.y = 0; applyView();
    updateHud(); renderBar(); eraChipUpdate();
    const w = h('div'); w.appendChild(h('div', 'phead', '<span>От пещеры до города</span>'));
    w.appendChild(h('div', 'hint', 'Десять человек каменного века. Им предстоит пережить зимы и голод, завести семьи и через четыре поколения дойти до Нового времени: от хижин из шкур — к домам с черепицей и современным домам с большими окнами.'));
    w.appendChild(h('div', 'hint', 'Мир всегда в режиме «Реализм»: еду, дерево и камень добывают только из мира, холод и голод убивают. Новых людей ставить нельзя — только рождаются. Если умрут все — игра окончена.'));
    w.appendChild(h('div', 'hint', 'В каждой эпохе — четыре цели: пережить зиму, сыграть свадьбу, вырастить урожай… Выполненная цель даёт знания и припасы. Цели — в окне эпохи (плашка слева вверху).'));
    const r = h('div', 'row'); const a = btn('Начать', false, 'gold wide', 'play'); a.onclick = hideModal; r.appendChild(a); w.appendChild(r); showModal(w);
  }
  if (typeof Era !== 'undefined') {
    Era.cb.change = (L, i) => {
      eraChipUpdate(); Snd.sfx('ok');
      const w = h('div'); w.appendChild(h('div', 'phead', '<span>Новая эпоха: ' + L.n + '</span>')); w.appendChild(h('div', 'hint', L.d));
      const ul = h('ul', 'eralist'); for (const t of L.open) ul.appendChild(h('li', '', t)); w.appendChild(ul);
      { const G = Era.goals(i); if (G.length) { w.appendChild(h('div', 'lbl', 'Новые цели')); const ul2 = h('ul', 'eralist'); for (const q of G) ul2.appendChild(h('li', '', '<b>' + q.t + '</b> — ' + q.h.charAt(0).toLowerCase() + q.h.slice(1))); w.appendChild(ul2); } }
      if (i >= 3) w.appendChild(h('div', 'hint', '<b>Прохождение завершено!</b> Род дошёл до Нового времени за ' + Era.gen + ' поколений. Мир живёт дальше.'));
      const r = h('div', 'row'); const a = btn('Дальше', false, 'gold wide', 'play'); a.onclick = hideModal; r.appendChild(a); w.appendChild(r); showModal(w);
    };
    Era.cb.goal = (g, rw) => { toast('Цель эпохи: ' + g.t + ' — ' + rw, true); eraChipUpdate(); };
    Era.cb.over = (sm) => {
      eraChipUpdate();
      const w = h('div'); w.appendChild(h('div', 'phead', '<span>Род угас</span>'));
      w.appendChild(h('div', 'hint', 'Не осталось ни одного человека. Игра окончена.'));
      w.appendChild(h('div', 'hint', 'Эпоха: ' + sm.era + ' · поколений: ' + sm.gen + ' · прожито лет: ' + sm.years + ' · больше всего жителей: ' + sm.peak + ' · родилось: ' + sm.born));
      const r = h('div', 'row');
      const a = btn('Новый мир', false, 'gold', 'undo'); a.onclick = () => startCampaign();
      const c = btn('Заново в этом мире', false, '', 'play'); c.onclick = () => {   /* тот же рельеф и следы прошлого рода (ямы, тела), новые десять человек каменного века */
        hideModal(); closePanel(); Era.stop(); if (typeof Arms !== 'undefined') Arms.list.length = 0; Town.clear(); if (typeof Flight !== 'undefined') Flight.clear(); if (typeof World !== 'undefined') World.clear(); undoStack.length = 0;
        Era.start(Sim); updateHud(); renderBar(); eraChipUpdate();
      };
      const b = btn('Главное меню', false, '', 'home'); b.onclick = () => { hideModal(); if (typeof Era !== 'undefined') { Era.stop(); Sim.realism = !!G.real; } showTitle(); };
      r.append(a, c, b); w.appendChild(r); showModal(w);
    };
  }
  /* ---------- режим «Убежище» (shelter.js): плашка запасов, окно убежища, пульт жителя ---------- */
  const SH_IC = { power: 'i_r_power', water: 'i_r_water', food: 'i_r_food', parts: 'i_r_parts' };
  /* плашки убежища больше нет: всё в ячейке «Убежище» на месте «Жителей и обществ» */
  let shLock = null;
  /* кисти убежища: игрок сам копает и строит — сразу. «Строить» — выбранным материалом (окошко под ячейкой), «Зенитка» — на землю наверху */
  const shTb = { tool: null, r: 1, paint: null, mat: 'metal', dw: false, pump: false };
  const drR = () => shTb.dw ? 4 : 2;
  /* кисти — ячейками в верхней панели, справа от «Руки» (обычные ячейки предмета, ластика и погоды в убежище скрыты) */
  const SH_TOOLS = [['dig', 'Бур: держи и веди от своих ходов — головка вгрызается в породу и едет за пальцем. Короткое нажатие — стройка: комнаты на пробуренном, улучшения, колодец, зенитка наверху. Ещё раз на ячейку — улучшения бура', () => Icons.ui('drill')],
    ['build', 'Строить: выбрать материал и класть кистью — грунт, дерево, камень, металл, броня', () => Icons.ui('i_m_' + shTb.mat)]];
  const shSlots = {}, shRef = slotEls.mv.nextSibling;   /* «Рука» — первой слева, кисти — за ней */
  for (const [k, tip, ic] of SH_TOOLS) {
    const b = h('button', 'slot pb'); b.title = tip; b.setAttribute('aria-label', tip); b._ic = ic; b.style.display = 'none';
    b.onclick = () => { Snd.init(); Snd.resume(); Snd.sfx('tap'); closePicker(); if (openedPanel) closePanel();
      shPopClose();
      if (k === 'build') { if (shTb.tool !== 'build') { shTb.tool = 'build'; G.panMode = false; shMatOpen(true); } else shMatOpen(!shMat.classList.contains('open')); }
      else { shMatOpen(false); if (shTb.tool === k && k === 'dig') shDrillMenu(b); else { shTb.tool = k; G.panMode = false; toast(tip.split('.')[0].split(' — ')[0]); } }
      shToolsDraw(); updateHud(); };
    hud.insertBefore(b, shRef); shSlots[k] = b;
  }
  /* «Работа» — ячейка в верхней панели: кто чем занят; нажатие на жителя — подменю, куда его поставить (комнаты, ремонт, пустошь) */
  { const tip = 'Работа: кто чем занят — поставить в комнату, на ремонт или послать на пустошь', b = h('button', 'slot pb'); b.title = tip; b.setAttribute('aria-label', tip); b._ic = () => Icons.ui('human'); b.style.display = 'none';
    b.onclick = () => { Snd.init(); Snd.resume(); Snd.sfx('tap'); closePicker(); if (openedPanel) closePanel(); shMatOpen(false); if (shPop.classList.contains('open') && shPop._work) { shPopClose(); return; } shWork(); };
    hud.insertBefore(b, shRef); shSlots.work = b; }
  /* окошко материалов: у каждого — цена за клетку и прочность (пять делений); внизу — толщина кисти */
  const shMat = h('div', 'shmat'); shMat.setAttribute('role', 'dialog'); shMat.setAttribute('aria-label', 'Материал'); $('#app').appendChild(shMat);
  function shMatFill() {
    shMat.innerHTML = ''; const M = Shelter.MATS; shMat._mh = h('div', 'mh'); shMat.appendChild(shMat._mh); shMat._bt = {};
    for (const k in M) {
      const m = M[k], b = h('button', 'mt pb' + (shTb.mat === k ? ' on' : '')); b.appendChild(img(Icons.ui('i_m_' + k)));
      const tx = h('div'); tx.appendChild(h('b', '', m.n)); tx.appendChild(h('small', '', m.hint)); b.appendChild(tx);
      const pr = h('div', 'pr', m.soil ? '1 грунт' : String(m.cost).replace('.', ',').replace(/^0,/, '0,') + ' дет.'); const pp = h('div', 'pips'); for (let q = 1; q <= 5; q++) pp.appendChild(h('i', q <= m.str ? 'f' : '')); pr.appendChild(pp); b.appendChild(pr);
      shMat._bt[k] = b;
      b.onclick = () => { shTb.mat = k; shTb.tool = 'build'; Snd.sfx('tap'); shSlotIcons(); shMatOpen(false); toast(m.n + ': кисть готова'); shToolsDraw(); };
      shMat.appendChild(b);
    }
    const sz = h('div', 'sz'); sz.appendChild(h('span', '', 'Кисть'));
    for (const [r, n] of [[1, 'тонкая'], [2, 'средняя'], [4, 'широкая']]) { const b = h('button', 'pb' + (shTb.r === r ? ' on' : ''), n); b.onclick = () => { shTb.r = r; Snd.sfx('tap'); shMatFill(); }; sz.appendChild(b); }
    shMat.appendChild(sz); shMatLive();
  }
  /* раз в секунду — только цифры и доступность, без пересборки (иначе нажатие может пропасть) */
  function shMatLive() { const S0 = Shelter.st, M = Shelter.MATS; if (!shMat._mh) return; shMat._mh.textContent = 'Материал · деталей ' + Math.floor(S0.res.parts) + ' · грунта ' + Math.floor(S0.soil || 0); for (const k in shMat._bt) shMat._bt[k].disabled = M[k].soil ? (S0.soil || 0) < 1 : S0.res.parts < M[k].cost; }
  function shMatOpen(v) {
    if (!v) { shMat.classList.remove('open'); return; }
    shMatFill(); shMat.classList.add('open');
    const r = shSlots.build.getBoundingClientRect(), ar = $('#app').getBoundingClientRect();
    shMat.style.top = (r.bottom - ar.top + 8) + 'px'; shMat.style.left = Math.max(8, Math.min(r.left - ar.left, ar.width - shMat.offsetWidth - 8)) + 'px';
  }
  function shSlotIcons() { for (const k in shSlots) { const b = shSlots[k], o = b.querySelector('img,canvas'); if (o) o.remove(); b.insertBefore(img(b._ic()), b.firstChild); } }
  /* повторное нажатие на «Бур»: ширина головки и улучшения за детали */
  function shDrillMenu(b) {
    const rc = b.getBoundingClientRect(), S0 = Shelter.st, D = S0.drl || {}, P = S0.res.parts, rows = [];
    rows.push(shRow(Icons.ui('i_r_water'), shTb.pump ? 'Насос включён — назад к буру' : 'Насос: выкачать воду', shTb.pump ? 'бур снова грызёт породу' : 'веди по затопленной комнате или водяной линзе: вода — в запас, стены целы', '', false, () => { shTb.pump = !shTb.pump; shPopClose(); toast(shTb.pump ? 'Насос: веди по воде — она уходит в запас' : 'Бур: снова грызёт породу'); }));
    rows.push(shRow(Icons.ui('drill'), shTb.dw ? 'Головка: широкая' : 'Головка: узкая', shTb.dw ? 'нажми — узкая: быстрее и дешевле' : 'нажми — широкая: проход сразу в рост', '', false, () => { shTb.dw = !shTb.dw; toast(shTb.dw ? 'Бур широкий: проход сразу в рост' : 'Бур узкий: быстрее и дешевле'); }));
    for (const k in Shelter.DRL) { const lv = D[k] | 0, T0 = Shelter.DRL[k], top = lv >= 3; rows.push(shRow(Icons.ui(k === 'pow' ? 'star' : k === 'size' ? 'lens' : 'gear'), T0.n + ': ур. ' + lv + (top ? ' — предел' : ' → ' + (lv + 1)), top ? 'улучшено полностью' : T0.h[lv], top ? '' : Shelter.DRL_COST[lv] + ' дет.', top || P < Shelter.DRL_COST[lv], () => { if (Shelter.drillUp(k)) toast(T0.n + ': уровень ' + (lv + 1)); })); }
    shPopShow({ clientX: rc.left + rc.width / 2, clientY: rc.bottom }, 'Бур · деталей ' + Math.floor(P) + ' · бурит только от своих ходов', rows);
  }
  /* бур: короткое нажатие — стройка (shTap), держишь или ведёшь — бурит */
  function shDrillGo(p, x, y) { if (!p.go) return; if (Shelter.drill(x, y, drR(), shTb.pump) === false && !p.warn) { p.warn = 1; toast('Бур начинает только от своих ходов: веди от колодца, комнаты или пробуренного'); } }
  function shToolsDraw() { if (typeof Shelter !== 'undefined') Shelter.showSlots(shTb.tool === 'dig' ? 'drill' : null); for (const k in shSlots) shSlots[k].classList.toggle('on', shTb.tool === k); if (shMat.classList.contains('open')) shMatLive(); }
  /* «Зенитка»: проект ездит за пальцем, отпустил — поставлена (если зелёный). Комнаты ставятся «Рукой» через «+» */
  const GUN_WHY = { место: 'Зенитку — на землю наверху, не у самого люка', много: 'Зениток уже три', тесно: 'Слишком близко к другой зенитке', детали: 'Не хватает деталей' };
  function shMark(x, y) {
    const S0 = Shelter.st; S0._short = null; Shelter.mark(x, y, shTb.r, shTb.tool === 'dig' ? 'dig' : 'build', shTb.mat);
    if (S0._short && !shTb.poor) { shTb.poor = 1; toast(S0._short === 'earth' ? 'Нет грунта: копай — вырытое идёт в запас' : 'Не хватает деталей на ' + Shelter.MATS[S0._short].n.toLowerCase()); }
  }
  /* строка-подсказка под панелью: что сейчас можно сделать (рука, кисть, управление жителем) */

  /* нажатие «Рукой» в мире: место под комнату — что построить, комната — улучшить, житель — управлять или сменить работу */
  const shPop = h('div', 'shmat shpop'); shPop.setAttribute('role', 'dialog'); $('#app').appendChild(shPop);
  function shPopClose() { shPop.classList.remove('open'); shPop._plan = 0; shPop._info = 0; shPop._work = 0; }
  function shPopShow(ev, head, rows, grid) {
    shPop.classList.toggle('grid', !!grid); shPop.innerHTML = ''; shPop.appendChild(h('div', 'mh', head)); for (const r of rows) shPop.appendChild(r); shPop.classList.add('open');
    const ar = $('#app').getBoundingClientRect(); shPop.style.left = Math.max(8, Math.min(ev.clientX - ar.left - shPop.offsetWidth / 2, ar.width - shPop.offsetWidth - 8)) + 'px';
    let top = ev.clientY - ar.top + 14; if (top + shPop.offsetHeight > ar.height - 8) top = Math.max(8, ev.clientY - ar.top - shPop.offsetHeight - 14); shPop.style.top = top + 'px';
  }
  function shRow(icon, name, hint, price, dis, fn) { const b = h('button', 'mt pb'); if (icon) b.appendChild(img(icon)); const tx = h('div'); tx.appendChild(h('b', '', name)); if (hint) { tx.appendChild(h('small', '', hint)); b.title = hint; } b.appendChild(tx); if (price) b.appendChild(h('div', 'pr', price)); b.disabled = !!dis; b.onclick = () => { Snd.sfx('ok'); shPopClose(); fn(); }; return b; }
  const shPostName = (p) => p === 'scout' ? 'Разведка на пустоши' : p === 'build' ? 'Ремонт и уборка' : p == null ? 'Без дела' : (Shelter.TYPES[(Shelter.byId(p) || {}).type] || { n: '?' }).n + ' (эт. ' + ((Shelter.byId(p) || { f: 0 }).f + 1) + ')';
  function shNextPost(e, out) {   /* out — в круг дел входит и пустошь (кнопка «Убежище») */
    const P = ['build'].concat(Shelter.st.rooms.filter((q) => Shelter.done(q) && Shelter.slots(q)).map((q) => q.id), out && !e.npc ? ['scout'] : []); let n = P.indexOf(e.post);
    for (let g = 0; g < P.length; g++) { n = (n + 1) % P.length; const r = Shelter.byId(P[n]); if (P[n] === 'build' || P[n] === 'scout' || Shelter.staff(r).length < Shelter.slots(r)) break; }
    Shelter.setPost(e, P[n]);
  }
  /* закреплённые запасы: маленькая строка слева под панелью (включается в меню люка) */
  const shPinEl = h('div', 'shpin'); $('#app').appendChild(shPinEl);
  function shPinDraw() {
    const sh = typeof Shelter !== 'undefined' && Shelter.on && $('#title').classList.contains('hide'), on = sh; shInfoB.classList.toggle('on', !!sh); if (sh && !Shelter.st.over) { const a = shAdvice(); shInfoB.classList.toggle('alert', !!(a && a.urg)); } shPinEl.classList.toggle('on', !!on); if (!on) return;
    const S0 = Shelter.st, R0 = S0.res; shPinEl.innerHTML = '';
    for (const k in SH_IC) { const sp = h('span', R0[k] < 10 ? 'bad' : ''); sp.title = Shelter.RES[k]; sp.appendChild(img(Icons.ui(SH_IC[k]))); sp.appendChild(document.createTextNode(Math.floor(R0[k]))); shPinEl.appendChild(sp); }
    shPinEl.appendChild(h('span', S0.raid || (S0.rad && S0.rad.on) ? 'bad' : '', S0.won ? 'тихо' : S0.raid ? 'налёт!' : S0.rad && S0.rad.on ? 'выброс!' : 'налёт ' + Math.ceil(S0.raidT / 60) + ' с'));
  }
  setInterval(shPinDraw, 500);
  /* кнопка «Убежище» слева вверху: запасы, налёт, кто чем занят — нажатие на жителя переключает его дело по кругу (последнее — пустошь) */
  const shInfoB = h('button', 'pbtn shinfo'); shInfoB.title = 'Убежище: запасы, жители, кто чем занят'; shInfoB.setAttribute('aria-label', shInfoB.title); shInfoB.appendChild(img(Icons.ui('i_dorm'))); $('#app').appendChild(shInfoB);
  shInfoB.onclick = () => { Snd.sfx('tap'); if (shPop.classList.contains('open') && shPop._info) { shPopClose(); return; } shInfo(); };
  /* что делать дальше: самое срочное первым (налёт без зениток, кончаются запасы, нет кроватей, некуда строить), иначе — текущая задача */
  function shAdvice() {
    const S0 = Shelter.st, R0 = S0.res, P = R0.parts, TY = Shelter.TYPES, has = (t) => S0.rooms.some((r) => Shelter.done(r) && r.type === t), D = Shelter.dwellers();
    if (S0.won) return null;
    if (!S0.raid && !S0.guns.length && S0.raidT < 45 * 60) return { t: 'Налёт через ' + Math.ceil(S0.raidT / 60) + ' с, зениток нет. ' + (P >= Shelter.GUN_COST ? '«Бур» → коротко нажми на землю наверху: зенитка за ' + Shelter.GUN_COST + ' дет.' : 'Деталей мало — укрепи свод комнат или уведи людей на нижний этаж'), urg: 1, tool: 'dig' };
    for (const [k, t] of [['water', 'water'], ['food', 'food'], ['power', 'power']]) if (R0[k] < 12) return { t: 'Кончается: ' + Shelter.RES[k].toLowerCase() + '. ' + (has(t) ? 'Поставь туда работников («Работа» в верхней панели) или улучши комнату «Буром»' : 'Построй «' + TY[t].n + '»: «Бур» → пробури место → «+»'), urg: 1, tool: has(t) ? null : 'dig' };
    const tr = D.find((e) => e.trance > 0); if (tr) return { t: tr.name + ' идёт на «Шёпот»! Возьми другого жителя «Управлять» и «Действием» рядом встряхни', urg: 1 };
    const rt = D.find((e) => e.mut && e.mut.rot && !S0.items.med); if (rt) return { t: rt.name + ': гниль от укуса. Аптечек нет — веди в лазарет (комната «' + TY.med.n + '»), иначе переродится', urg: 1, tool: has('med') ? null : 'dig' };
    const fl = Shelter.flooded(); if (fl.length) return { t: 'Затопило: ' + TY[fl[0].type].n + '. «Бур» → ещё раз на ячейку → «Насос», и веди по воде', urg: 1, tool: 'dig' };
    if (D.length >= Shelter.beds()) return { t: 'Все кровати заняты — дети и новые жители не появятся. Построй ещё «' + TY.dorm.n + '»', urg: 0, tool: 'dig' };
    let can = false; for (let f = 0; f <= S0.deep; f++) for (let k = 0; k < S0.K; k++) { if (Shelter.canBuild(f, k)) can = true; }
    if (!can && P >= 15) return { t: 'Пробури место под новую комнату: «Бур», мигающие контуры показывают где и сколько осталось', urg: 0, tool: 'dig' };
    if (P < 15) return { t: 'Мало деталей: пошли разведчика на пустошь («Работа» → житель → «На пустошь»), бури к кладам в породе, построй мастерскую', urg: 0, tool: 'work' };
    const g = Shelter.goalNow(); return { t: 'Задача: ' + g.n + ' ' + g.have + '/' + g.need + ' · награда +' + g.rw + ' дет.', urg: 0 };
  }
  function shInfo() {
    const S0 = Shelter.st, rc = shInfoB.getBoundingClientRect(), ev = { clientX: rc.left + 150, clientY: rc.bottom - 8 }, again = () => setTimeout(shInfo, 0);
    const adv = shAdvice(), rows = adv ? [shRow(Icons.ui(adv.urg ? 'bolt' : 'star'), 'Что дальше', adv.t, '', false, () => { if (adv.tool && shSlots[adv.tool] && shTb.tool !== adv.tool) shSlots[adv.tool].click(); })] : [];
    rows.push(shRow(Icons.ui('home'), 'Жители', 'кто есть кто: здоровье, пары и семьи, отношения, летопись', '', false, () => dwWin()),
      shRow(Icons.ui('lens'), 'Комнаты и снаряжение', 'комнаты, снаряжение, торговец, дальняя вылазка', '', false, () => openPanel('shelter')));
    rows.push(shRow(Icons.ui('human'), 'Работа', 'кто чем занят: поставить в комнату, на ремонт или послать на пустошь', '', false, () => shWork()));
    shPopShow(ev, 'Убежище · жителей ' + Shelter.dwellers().length + ' из ' + Shelter.beds() + ' кроватей' + (S0.calm ? ' · на пустоши тихий день' : '') + '. Пустошь: железо и тайники, но мутанты, аномалии, мины и радиация — разведчики ходят днём', rows); shPop._info = 1;
  }
  /* «Работа»: список взрослых и роботов с их делом; нажатие — подменю этого жителя */
  function shWorkAnchor() { const b = shSlots.work, rc = (b && b.offsetParent ? b : shInfoB).getBoundingClientRect(); return { clientX: rc.left + rc.width / 2, clientY: rc.bottom - 8 }; }
  function shWorkers() { return [...new Set(Shelter.dwellers().concat(Shelter.robots()))].filter((e) => !e.dying && !e.out && !e.wait && !e.arr && (e.npc === 'robot' || Shelter.adult(e))); }
  function shWork() {
    const L = shWorkers(), rows = [], sc = L.filter((e) => e.post === 'scout').length;
    if (!L.length) rows.push(shRow(Icons.ui('human'), 'Некому работать', 'взрослых жителей и роботов нет', '', true, () => {}));
    for (const e of L) { const out = e.post === 'scout'; rows.push(shRow(Icons.ui(out ? 'globe' : e.npc ? 'gear' : 'hand'), (e.name || 'Робот') + ': ' + shPostName(e.post), (out ? (e.txt || 'на пустоши') + ' · ' : '') + 'здоровье ' + Math.max(0, Math.round(e.hp)) + (e.npc ? '' : ' · ' + Shelter.lvlName(e)), '', false, () => setTimeout(() => shWorkOf(e), 0))); }
    shPopShow(shWorkAnchor(), 'Работа · работников ' + L.length + (sc ? ' · на пустоши ' + sc : '') + '. Нажми на жителя — выбрать дело', rows); shPop._work = 1;
  }
  function shWorkOf(e) {
    if (!e || e.dying || e.out) { shWork(); return; }
    const S0 = Shelter.st, rows = [], back = () => setTimeout(shWork, 0), set = (p, msg) => { const was = e.post; Shelter.setPost(e, p); if (was === 'scout' && p !== 'scout' && p == null) Shelter.autoAssign(); toast((e.name || 'Робот') + ': ' + (msg || shPostName(e.post))); back(); };
    const cur = (p) => e.post === p;
    rows.push(shRow(Icons.ui(cur('build') ? 'check' : 'gear'), 'Ремонт и уборка', 'чинит своды и люк, убирает завалы, выносит тела', '', cur('build'), () => set('build')));
    for (const r of S0.rooms) { if (!Shelter.done(r) || !Shelter.slots(r)) continue; const n = Shelter.staff(r).length, full = n >= Shelter.slots(r) && !cur(r.id), T0 = Shelter.TYPES[r.type];
      rows.push(shRow(Icons.ui(cur(r.id) ? 'check' : T0.ic), T0.n + ' (эт. ' + (r.f + 1) + ')', 'работников ' + n + ' из ' + Shelter.slots(r) + (full ? ' — мест нет' : ''), '', full || cur(r.id), () => set(r.id))); }
    if (!e.npc) rows.push(shRow(Icons.ui(cur('scout') ? 'check' : 'globe'), cur('scout') ? 'Вернуть с пустоши' : 'На пустошь — разведка', cur('scout') ? 'доделает дело и придёт домой, потом — на свободное место' : 'железо, тайники, находки; опасно: мутанты, аномалии, радиация. Здоровье ' + Math.round(e.hp) + ', ' + Shelter.lvlName(e), '', false,
      () => cur('scout') ? set(null, 'возвращается с пустоши') : set('scout', 'идёт на пустошь')));
    rows.push(shRow(Icons.ui('undo'), 'Назад к списку', '', '', false, back));
    shPopShow(shWorkAnchor(), (e.name || 'Робот') + ' · сейчас: ' + shPostName(e.post) + (e.txt ? ' · ' + e.txt : ''), rows); shPop._work = 1;
  }
  /* окно «Жители»: карточки, по нажатию — подробно: здоровье, дело, уродства, семья и отношения, личная летопись; вкладка — летопись убежища */
  let dwEl = null, dwSel = null, dwTab = 'ppl';
  function dwClose() { if (dwEl) { dwEl.remove(); dwEl = null; } }
  const relWord = (r) => r >= 4 ? 'любит' : r >= 2 ? 'дружит' : r >= .5 ? 'приятели' : r <= -2 ? 'враждует' : r < 0 ? 'недолюбливает' : 'знакомы';
  function dwWin() {
    dwClose(); shPopClose(); const D = Shelter.dwellers(), byId = (id) => D.find((o) => o.id === id);
    const w = h('div', 'shdw'); w.tabIndex = -1; dwEl = w; $('#app').appendChild(w);
    w.addEventListener('pointerdown', (ev) => { if (ev.target === w) dwClose(); }); w.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') dwClose(); });
    const card = h('div', 'dwc'); w.appendChild(card);
    const hd = h('div', 'dwh'); hd.appendChild(h('b', '', 'Жители убежища')); hd.appendChild(h('small', '', D.length + ' из ' + Shelter.beds() + ' кроватей · пар ' + D.filter((e) => e.fem && e.mate != null && byId(e.mate)).length));
    const x = h('button', 'dwx', '×'); x.title = 'Закрыть'; x.setAttribute('aria-label', 'Закрыть'); x.onclick = dwClose; hd.appendChild(x); card.appendChild(hd);
    const tabs = h('div', 'dwt'); for (const [k, t] of [['ppl', 'Жители'], ['log', 'Летопись']]) { const b = h('button', dwTab === k ? 'on' : '', t); b.onclick = () => { dwTab = k; dwSel = null; Snd.sfx('tap'); dwWin(); }; tabs.appendChild(b); } card.appendChild(tabs);
    const body = h('div', 'dwb'); card.appendChild(body);
    const bar = (v, cls) => { const b = h('i', 'dwbar ' + (cls || '')); b.style.setProperty('--v', Math.max(0, Math.min(100, v)) + '%'); return b; };
    if (dwTab === 'log') {
      const L = (Town.log || []).slice(0, 80); if (!L.length) body.appendChild(h('div', 'dwe', 'Пока ничего не случилось.'));
      for (const it of L) { const r = h('div', 'dwl' + (it.big ? ' big' : '')); r.appendChild(h('small', '', it.t || '')); r.appendChild(h('span', '', it.txt)); body.appendChild(r); }
      w.focus(); return;
    }
    const e = dwSel != null ? byId(dwSel) : null;
    if (!e) {
      if (!D.length) body.appendChild(h('div', 'dwe', 'В убежище никого.'));
      const grid = h('div', 'dwg'); body.appendChild(grid);
      for (const o of D.slice().sort((a, b) => (b.age || 0) - (a.age || 0))) {
        const c = h('button', 'dwp' + (o.hp < 40 ? ' hurt' : '')); c.appendChild(face(o, 'dwf'));
        const tx = h('div'); tx.appendChild(h('b', '', o.name)); tx.appendChild(h('small', '', Math.floor(o.age || 0) + ' · ' + (Shelter.adult(o) ? shPostName(o.post) : 'ребёнок')));
        const tg = h('div', 'dwtags'); const mt = byId(o.mate); if (mt) tg.appendChild(h('em', 'love', (o.mst >= 2 ? (o.fem ? 'жена ' : 'муж ') : 'пара: ') + mt.name)); if (o.preg != null) tg.appendChild(h('em', 'love', 'ждёт ребёнка')); if (o.mut && Object.keys(o.mut).length) tg.appendChild(h('em', 'bad', Shelter.mutText(o))); if (o.trance > 0 || o.mad > 0) tg.appendChild(h('em', 'bad', o.trance > 0 ? 'зачарован' + (o.fem ? 'а' : '') : 'не в себе'));
        tx.appendChild(tg); tx.appendChild(bar(o.hp, o.hp < 40 ? 'bad' : '')); c.appendChild(tx);
        c.onclick = () => { dwSel = o.id; Snd.sfx('tap'); dwWin(); }; grid.appendChild(c);
      }
      w.focus(); return;
    }
    const back = h('button', 'dwback', '← Все жители'); back.onclick = () => { dwSel = null; Snd.sfx('tap'); dwWin(); }; body.appendChild(back);
    const hero = h('div', 'dwhero'); hero.appendChild(face(e, 'dwbig')); const hi = h('div'); hi.appendChild(h('b', '', e.name)); hi.appendChild(h('small', '', (e.fem ? 'женщина' : 'мужчина') + ', ' + Math.floor(e.age || 0) + ' · ' + (e.txt || '')));
    hi.appendChild(bar(e.hp, e.hp < 40 ? 'bad' : '')); hi.appendChild(h('small', '', 'здоровье ' + Math.round(e.hp))); hero.appendChild(hi); body.appendChild(hero);
    const st = h('div', 'dwst'), kv = (k, v) => { const r = h('div'); r.appendChild(h('small', '', k)); r.appendChild(h('span', '', v)); st.appendChild(r); };
    kv('Дело', Shelter.adult(e) ? shPostName(e.post) : 'ребёнок'); if (Shelter.adult(e)) kv('Снаряжение', Shelter.lvlName(e)); kv('Уродства', Shelter.mutText(e) || 'нет'); if (e.preg != null) kv('Ждёт ребёнка', 'скоро роды');
    body.appendChild(st);
    body.appendChild(h('div', 'dwlbl', 'Семья и отношения'));
    const R = []; for (const o of D) { if (o === e) continue; const fam = e.mate === o.id ? (e.mst >= 2 ? (o.fem ? 'жена' : 'муж') : 'пара') : o.id === e.par || o.id === e.par2 ? (o.fem ? 'мать' : 'отец') : o.par === e.id || o.par2 === e.id ? (o.fem ? 'дочь' : 'сын') : e.par != null && o.par === e.par ? (o.fem ? 'сестра' : 'брат') : '', r = Shelter.relOf(e, o); if (fam || Math.abs(r) >= .5) R.push([o, fam, r]); }
    R.sort((a, b) => (b[1] ? 10 : 0) - (a[1] ? 10 : 0) || b[2] - a[2]);
    if (!R.length) body.appendChild(h('div', 'dwe', 'Ни с кем не сблизил' + (e.fem ? 'ась' : 'ся') + '. Возьми под управление и поговори — кнопка «Говорить».'));
    for (const [o, fam, r] of R) { const row = h('button', 'dwr'); row.appendChild(face(o, 'dwf')); const t = h('div'); t.appendChild(h('b', '', o.name)); t.appendChild(h('small', '', fam && Math.abs(r) < .5 ? fam : (fam ? fam + ' · ' : '') + relWord(r))); row.appendChild(t); row.appendChild(bar(50 + r * 10, r < 0 ? 'bad' : 'love')); row.onclick = () => { dwSel = o.id; Snd.sfx('tap'); dwWin(); }; body.appendChild(row); }
    body.appendChild(h('div', 'dwlbl', 'Летопись'));
    const L = (e.plog || []).map((q) => ({ t: q.t, txt: q.txt })).concat((Town.log || []).filter((q) => q.txt && q.txt.indexOf(e.name) >= 0)).filter((q, i, A) => A.findIndex((z) => z.txt === q.txt && z.t === q.t) === i).slice(0, 30);
    if (!L.length) body.appendChild(h('div', 'dwe', 'Пока ничего примечательного.'));
    for (const it of L) { const r = h('div', 'dwl' + (it.big ? ' big' : '')); r.appendChild(h('small', '', it.t || '')); r.appendChild(h('span', '', it.txt)); body.appendChild(r); }
    w.focus();
  }
  function shTap(ev, who, mode) {
    const S0 = Shelter.st, TY = Shelter.TYPES, P = S0.res.parts;
    if (who && who.bunk && !who.dying) {
      const ad = !who.npc && Shelter.adult(who), rows = [];
      if (ad) rows.push(shRow(Icons.ui('hand'), S0.ctl === who.id ? 'Отпустить' : 'Управлять', 'стрелки или WASD — идти и лезть, E — действие', '', false, () => shTake(S0.ctl === who.id ? null : who)));
      if (ad && !who.out && !who.wait && !who.arr) rows.push(shRow(Icons.ui('globe'), who.post === 'scout' ? 'Вернуть с пустоши' : 'На пустошь — разведка', who.post === 'scout' ? 'доделает дело и придёт домой' : 'железо, тайники, находки; опасно: мутанты, аномалии, радиация. Здоровье ' + Math.round(who.hp) + ', ' + Shelter.lvlName(who), '', false, () => { Shelter.setPost(who, who.post === 'scout' ? null : 'scout'); if (who.post !== 'scout') Shelter.autoAssign(); toast(who.name + (who.post === 'scout' ? ' идёт на пустошь' : ': возвращается к работе')); }));
      if (ad || who.npc === 'robot') rows.push(shRow(Icons.ui('gear'), 'Работа: ' + shPostName(who.post), 'нажми — следующая работа', '', false, () => { shNextPost(who); toast((who.name || 'Робот') + ': ' + shPostName(who.post)); }));
      if (!who.npc) rows.push(shRow(Icons.ui('lens'), 'Подробнее', 'снаряжение, аптечка, вылазка', '', false, () => { shv.who = who.id; openPanel('shelter'); }));
      shPopShow(ev, (who.name || 'Робот') + ' · ' + (who.txt || '') + ' · здоровье ' + Math.max(0, Math.round(who.hp)), rows); return true;
    }
    if (who) return false;
    const [x, y] = cellOf(ev), hit = Shelter.hitAt(x, y);
    const an = Shelter.anomAt(x, y); if (an && mode !== 'drill') { const A = Shelter.ANOM[an.k]; toast('«' + A.n + '»: ' + A.d + (an.cd > 0 ? '. Сейчас разряжена' : '') + '. Разведчики бросают гайку и ждут'); return true; }
    if (mode !== 'drill') {   /* «Рука» — только смотреть: жители; стройка — с буром */
      if ((hit && (hit.slot || hit.room || hit.well != null || hit.dig)) && !shTb.hint) { shTb.hint = 1; toast('Строить, улучшать и ставить зенитку — «Буром» (ячейка справа от руки): короткое нажатие'); return true; }
      return false;
    }
    if (!hit && y < S0.top0 - 2) {   /* земля наверху: поставить зенитку здесь */
      const why = Shelter.gunWhy(x, y); if (why === 'место') return false;
      shPopShow(ev, 'Наверху · деталей ' + Math.floor(P), [shRow(Icons.ui('i_flak'), 'Зенитка здесь', why ? GUN_WHY[why] : 'сбивает самолёты и ракеты, тратит энергию · стоит ' + S0.guns.length + ' из ' + Shelter.GUN_MAX, Shelter.GUN_COST + ' дет.', !!why, () => { const r = Shelter.placeGun(x, y); if (r) { Snd.sfx('nope'); toast(GUN_WHY[r] || 'Сюда нельзя'); } })]); return true;
    }
    if (!hit) return false;
    if (hit.dig) { toast('Сначала пробури здесь место буром: вынуто ' + Math.round(hit.frac * 100) + '% из 50%. С выбранным буром видно, где бурить'); return true; }
    if (hit.slot) { const [f, k] = hit.slot, rows = []; for (const t in TY) { const T0 = TY[t]; rows.push(shRow(Icons.ui(T0.ic), T0.n, T0.hint, T0.cost + ' дет.', P < T0.cost, () => Shelter.build(f, k, t))); } shPopShow(ev, 'Построить на этаже ' + (f + 1) + ' · деталей ' + Math.floor(P), rows, true); return true; }
    if (hit.well != null) { shPopShow(ev, 'Колодец · деталей ' + Math.floor(P), [shRow(Icons.ui('gear'), 'Углубить колодец до этажа ' + (hit.well + 1), 'на новом этаже можно строить комнаты', Shelter.WELL_COST + ' дет.', P < Shelter.WELL_COST, () => Shelter.deepen())]); return true; }
    const r = hit.room, T0 = TY[r.type], stf = Shelter.staff(r), rows = [];
    rows.push(shRow(Icons.ui('star'), r.lvl >= 3 ? 'Уровень 3 — предел' : 'Улучшить до уровня ' + (r.lvl + 1), 'даёт больше и берёт больше работников', r.lvl >= 3 ? '' : Shelter.UP_COST[r.lvl] + ' дет.', r.lvl >= 3 || P < Shelter.UP_COST[r.lvl], () => Shelter.upgrade(r)));
    rows.push(shRow(Icons.ui('lock'), r.arm >= 2 ? 'Свод: 3 слоя — предел' : 'Укрепить свод: слой ' + (r.arm + 2), 'ещё слой металла над комнатой', r.arm >= 2 ? '' : Shelter.ARM_COST + ' дет.', r.arm >= 2 || P < Shelter.ARM_COST, () => Shelter.armor(r)));
    rows.push(shRow(Icons.ui('lens'), 'Подробнее', 'работники, робот в мастерской', '', false, () => { shv.sel = r.id; shv.slot = null; openPanel('shelter'); }));
    shPopShow(ev, T0.n + ' · этаж ' + (r.f + 1) + ' · ур. ' + r.lvl + (Shelter.slots(r) ? ' · работают: ' + (stf.map((q) => q.name || 'робот').join(', ') || 'никто') : ''), rows); return true;
  }
  function shRing(e) { showRing(e); const d = (shTb.r * 2 + 1) * cs; ring.style.width = ring.style.height = d + 'px'; ring.style.display = 'block'; }
  function shHud(onIt) {
    for (const id of ['it', 'er', 'un', 'we', 'pe']) slotEls[id].style.display = onIt ? 'none' : '';
    if (onIt) { G.panMode = true; zoomCtl.style.display = 'flex'; closePicker(); }
    for (const k in shSlots) shSlots[k].style.display = onIt ? '' : 'none'; if (onIt) shSlotIcons(); shMatOpen(false); shPopClose(); shTb.tool = null; shTb.paint = null; shToolsDraw(); if (!onIt) { padEl.style.display = 'none'; document.documentElement.classList.remove('sh-rad'); }
    updateHud();
  }
  function shStop() { if (typeof Shelter === 'undefined' || !Shelter.on) return; Shelter.take(null); Shelter.stop(); if (shLock != null) { Sky.set({ lock: shLock }); shLock = null; } shHud(false); setFollow(null); }
  /* сохранение убежища: раз в минуту, при сворачивании и выходе в меню; продолжить — из главного меню */
  let shBusy = false;
  async function shSave() { if (typeof SaveKit === 'undefined' || shBusy || typeof Shelter === 'undefined' || !Shelter.on || Shelter.st.over || Shelter.st.won) return; shBusy = true; try { await SaveKit.keepShelter(); } catch (e) { /* нет места — попробуем позже */ } finally { shBusy = false; } }
  function shDrop() { if (typeof SaveKit !== 'undefined') SaveKit.dropShelter(); }
  setInterval(() => { if (!document.hidden) shSave(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) shSave(); });
  function shMenu() {
    const m = typeof SaveKit !== 'undefined' && !(Shelter.on && !Shelter.st.over) ? SaveKit.shelterMeta() : null;
    if (!m) { startShelter(false); return; }
    const w = h('div'); w.appendChild(h('div', 'phead', '<span>Убежище</span>')); w.appendChild(h('div', 'hint', 'Есть сохранённое убежище: год ' + m.year + '.'));
    const r = h('div', 'row'), a = btn('Продолжить: год ' + m.year, false, 'gold', 'play'), b = btn('Новое', false, '', 'undo');
    a.onclick = () => { hideModal(); shLoad(); }; b.onclick = () => { hideModal(); shDrop(); startShelter(true); }; r.append(a, b); w.appendChild(r); showModal(w);
  }
  async function shLoad() {
    let d; try { d = await SaveKit.loadShelter(); } catch (e) { toast('Сохранение убежища не читается'); shDrop(); startShelter(true); return; }
    if (!d.shelter) { startShelter(true); return; }
    shApply(d);
  }
  /* загрузка убежища — из быстрого сохранения («Продолжить») или из слота «Убежище» */
  function shApply(d) {
    if (typeof Era !== 'undefined' && Era.on) Era.stop();
    hideModal(); closePanel(); shStop();
    try { SaveKit.restore(d); } catch (e) { toast('Не удалось загрузить: ' + slotErr(e)); return; }
    title.classList.add('hide'); $('#app').classList.remove('intitle');
    G.camp = false; lastMode = 'shelter'; G.weather = Sim.weather = 0; Sim.realism = false; undoStack.length = 0; G.paused = false;
    if (shLock == null) shLock = Sky.lock; Sky.set({ lock: 'rock' });
    Shelter.resume(Sim, d.shelter);
    W = Sim.W; H = Sim.H; layout();
    view.z = 1; view.x = 1e5; view.y = 0; applyView(); shHud(true); renderBar(); toast('Убежище: год ' + Math.floor(Shelter.year()), true); Snd.sfx('ok');
  }
  function startShelter(fresh) {
    if (typeof Era !== 'undefined' && Era.on) { Era.stop(); Sim.realism = !!G.real; }
    title.classList.add('hide'); $('#app').classList.remove('intitle'); hideModal(); closePanel();
    if (Shelter.on && !Shelter.st.over && !fresh) { lastMode = 'shelter'; shHud(true); return; }   /* вернулись из главного меню — играем дальше */
    G.camp = false; lastMode = 'shelter';
    newWorld('void'); undoStack.length = 0; if (typeof Fauna !== 'undefined') Fauna.clear();
    G.weather = Sim.weather = 0; Sim.realism = false;
    if (shLock == null) shLock = Sky.lock; Sky.set({ lock: 'rock', time: .3 }); G.time = .3;
    Shelter.start(Sim); Sim.frame0 = Sim.frame;
    view.z = 1; view.x = 1e5; view.y = 0; applyView(); shHud(true); renderBar();   /* узкий экран: мир шире — к левому краю, где люк и комнаты */
    const w = h('div'); w.appendChild(h('div', 'phead', '<span>Убежище</span>'));
    w.appendChild(h('div', 'hint', 'Наверху пустошь после войны. Продержись ' + Shelter.WIN + ' лет под землёй (год — полминуты): люди стареют, находят пару, рожают детей.'));
    w.appendChild(h('div', 'hint', '«Рука» — смотреть и двигать мир. Кнопка слева вверху — запасы, что делать дальше и кто чем занят: нажми на жителя — сменит дело, последнее — пустошь.'));
    w.appendChild(h('div', 'hint', '«Бур» — копать и строить: веди его от своих ходов под новую комнату, где пробурено — коротко нажми на «+». Буром же — улучшить комнату, углубить колодец, зенитка на земле наверху. В породе видны клады и линзы воды; ещё раз на «Бур» — насос: выкачать воду в запас.'));
    w.appendChild(h('div', 'hint', 'Наверху опасно: налёты, выбросы, мутанты, мины. Разведчики приносят железо, находки и воду из родников — но не все возвращаются. Аномалии не только убивают: переносят, уродуют, старят, сводят с ума.'));
    const r = h('div', 'row'); const a = btn('Вниз', false, 'gold wide', 'play'); a.onclick = hideModal; r.appendChild(a); w.appendChild(r); showModal(w);
  }
  if (typeof Shelter !== 'undefined') {
    Shelter.cb.over = (o) => {
      Shelter.take(null); setFollow(null); padEl.style.display = 'none';
      prog.shYears = Math.max(prog.shYears || 0, o.years); saveProg(); shDrop();
      const w = h('div'); w.appendChild(h('div', 'phead', '<span>Убежище пало</span>'));
      w.appendChild(h('div', 'hint', 'Никого не осталось. Продержались лет: ' + o.years + ' из ' + Shelter.WIN + ' (лучший итог: ' + prog.shYears + '). Родилось: ' + o.born + ', комнат: ' + o.rooms + ', налётов: ' + o.raids + ', врагов убито: ' + o.killed + '.'));
      const r = h('div', 'row'); const a = btn('Заново', false, 'gold', 'undo'); a.onclick = () => startShelter(true);
      const b = btn('Главное меню', false, '', 'home'); b.onclick = () => { hideModal(); shStop(); showTitle(); }; r.append(a, b); w.appendChild(r); showModal(w);
    };
    Shelter.cb.win = (o) => {
      setFollow(null); padEl.style.display = 'none'; prog.shWin = (prog.shWin | 0) + 1; prog.shYears = Math.max(prog.shYears || 0, o.years); saveProg(); shDrop();
      const w = h('div'); w.appendChild(h('div', 'phead', '<span>Люди вышли наверх</span>'));
      w.appendChild(h('div', 'hint', 'Семьсот лет под землёй. Радиация ушла, небо чистое: жители поднимаются на пустошь, где снова можно жить. Наверх вышли: ' + o.people + '. Родилось в убежище: ' + o.born + ', комнат: ' + o.rooms + ', налётов пережито: ' + o.raids + ', врагов убито: ' + o.killed + '.'));
      const r = h('div', 'row'); const a = btn('Смотреть', false, 'gold', 'play'); a.onclick = hideModal;
      const b = btn('Главное меню', false, '', 'home'); b.onclick = () => { hideModal(); shStop(); showTitle(); }; r.append(a, b); w.appendChild(r); showModal(w);
    };
    /* событие с выбором: кнопки — варианты; закрыть окно — значит ничего не делать */
    Shelter.cb.ask = (ev) => {
      Snd.sfx('tap'); const w = h('div'); w.appendChild(h('div', 'phead', '<span>' + ev.t + '</span>')); w.appendChild(h('div', 'hint', ev.text));
      for (const o of ev.opts) { const r = h('div', 'row'), b = btn(o.t, false, 'wide', null); b.disabled = !!o.dis; b.onclick = () => { hideModal(); o.f(); if (openedPanel === 'shelter') openPanel('shelter', true); }; r.appendChild(b); w.appendChild(r); }
      showModal(w);
    };
  }
  function shChipUpdate() { if (typeof Shelter !== 'undefined' && Shelter.on) document.documentElement.classList.toggle('sh-rad', !!(Shelter.st.rad && Shelter.st.rad.on)); }
  const shv = { sel: null, slot: null };
  function pShelter(body) {
    if (typeof Shelter === 'undefined' || !Shelter.on) { body.appendChild(h('div', 'hint', 'Убежище не идёт. Начать его можно в главном меню.')); return; }
    const S0 = Shelter.st, TY = Shelter.TYPES;
    /* запасы */
    const rb = h('div', 'shbars'); for (const k in SH_IC) { const r = h('div', 'erabar' + (S0.res[k] < 10 ? ' bad' : '')); const sp = h('span'); sp.appendChild(img(Icons.ui(SH_IC[k]))); sp.appendChild(document.createTextNode(Shelter.RES[k] + ': ' + Math.floor(S0.res[k]) + ' / ' + Shelter.cap(k))); r.appendChild(sp); const q = h('i'); const f = h('em'); f.style.width = Math.round(Math.min(1, S0.res[k] / Shelter.cap(k)) * 100) + '%'; q.appendChild(f); r.appendChild(q); rb.appendChild(r); } body.appendChild(rb);
    const D = Shelter.dwellers(), R = Shelter.robots();
    { const yr = Shelter.year(), r0 = h('div', 'erabar'); r0.appendChild(h('span', '', S0.won ? 'Радиация ушла: люди наверху' : 'Год ' + Math.floor(yr) + ' из ' + Shelter.WIN + ' · радиация ' + Math.round(Shelter.radLvl() * 100) + '%')); const q = h('i'), f = h('em'); f.style.width = Math.min(100, yr / Shelter.WIN * 100).toFixed(1) + '%'; q.appendChild(f); r0.appendChild(q); body.appendChild(r0); }
    body.appendChild(h('div', 'hint', 'Жителей ' + D.length + ' (кроватей ' + Shelter.beds() + ') · роботов ' + R.length + ' · ' + (S0.raid ? '<b>идёт налёт</b>' : 'налёт через ' + Math.ceil(S0.raidT / 60) + ' с') + (S0.rad ? (S0.rad.on ? ' · <b>выброс</b>' : ' · скоро выброс') : '') + (S0.lid.broken ? ' · <b>люк сорван</b>' : '')));
    if (!S0.won) { const g = Shelter.goalNow(); body.appendChild(h('div', 'hint shgoal', 'Задача: ' + g.n + ' ' + g.have + '/' + g.need + ' · награда +' + g.rw + ' дет.')); }
    /* разрез: этажи и комнаты */
    body.appendChild(h('div', 'lbl', 'Комнаты'));
    const map = h('div', 'shmap');
    for (let f = 0; f <= Math.min(S0.NF - 1, S0.deep + 1); f++) {
      const row = h('div', 'shrow'); row.appendChild(h('span', 'shf', String(f + 1)));
      for (let k = 0; k < S0.K; k++) {
        const r = Shelter.roomAt(f, k);
        if (r) { const c = h('button', 'shcell pb t-' + r.type + (shv.sel === r.id ? ' on' : '')); c.appendChild(img(Icons.ui(TY[r.type].ic))); c.appendChild(h('small', '', r.lvl > 1 ? 'ур.' + r.lvl : '')); c.title = TY[r.type].n; c.onclick = () => { shv.sel = r.id; shv.slot = null; Snd.sfx('tap'); openPanel('shelter', true); }; row.appendChild(c); }
        else if (Shelter.canBuild(f, k)) { const c = h('button', 'shcell pb add' + (shv.slot && shv.slot[0] === f && shv.slot[1] === k ? ' on' : ''), '+'); c.title = 'Построить здесь'; c.onclick = () => { shv.slot = [f, k]; shv.sel = null; Snd.sfx('tap'); openPanel('shelter', true); }; row.appendChild(c); }
        else row.appendChild(h('span', 'shcell rock' + (f > S0.deep ? ' deep' : '')));
      }
      map.appendChild(row);
    }
    body.appendChild(map);
    if (S0.deep < S0.NF - 1) { const r = h('div', 'row'), b = btn('Углубить колодец до этажа ' + (S0.deep + 2) + ' — ' + Shelter.WELL_COST + ' дет.', false, 'wide', 'gear'); b.disabled = S0.res.parts < Shelter.WELL_COST; b.onclick = () => { if (Shelter.deepen()) { Snd.sfx('ok'); openPanel('shelter', true); } }; r.appendChild(b); body.appendChild(r); }
    /* выбранное место: что построить */
    if (shv.slot && Shelter.canBuild(shv.slot[0], shv.slot[1])) {
      body.appendChild(h('div', 'lbl', 'Построить на этаже ' + (shv.slot[0] + 1)));
      for (const t in TY) { const T0 = TY[t], b = h('button', 'goal pb shbuild'); b.appendChild(img(Icons.ui(T0.ic))); const tx = h('div'); tx.appendChild(h('b', '', T0.n + ' — ' + T0.cost + ' дет.')); tx.appendChild(h('div', '', T0.hint)); b.appendChild(tx); b.disabled = S0.res.parts < T0.cost; b.onclick = () => { if (Shelter.build(shv.slot[0], shv.slot[1], t)) { Snd.sfx('ok'); shv.slot = null; openPanel('shelter', true); } }; body.appendChild(b); }
    }
    /* выбранная комната */
    const r = shv.sel != null ? Shelter.byId(shv.sel) : null;
    if (r) {
      const T0 = TY[r.type], dn = Shelter.done(r), stf = Shelter.staff(r);
      body.appendChild(h('div', 'lbl', T0.n + ' · этаж ' + (r.f + 1) + ' · уровень ' + r.lvl + ' · свод ' + (r.arm + 1) + ' слоя'));
      body.appendChild(h('div', 'hint', T0.hint + (Shelter.slots(r) ? ' Работают: ' + (stf.map((e) => e.name || 'робот').join(', ') || 'никого') + ' (мест ' + Shelter.slots(r) + ').' : '')));
      if (dn) {
        const row = h('div', 'row');
        const up = btn(r.lvl >= 3 ? 'Уровень 3 — предел' : 'Улучшить — ' + Shelter.UP_COST[r.lvl] + ' дет.', false, '', 'star'); up.disabled = r.lvl >= 3 || S0.res.parts < (Shelter.UP_COST[r.lvl] || 0); up.onclick = () => { if (Shelter.upgrade(r)) { Snd.sfx('ok'); openPanel('shelter', true); } };
        const ar = btn(r.arm >= 2 ? 'Свод: 3 слоя' : 'Укрепить свод — ' + Shelter.ARM_COST + ' дет.', false, '', 'lock'); ar.disabled = r.arm >= 2 || S0.res.parts < Shelter.ARM_COST; ar.onclick = () => { if (Shelter.armor(r)) { Snd.sfx('ok'); openPanel('shelter', true); } };
        row.append(up, ar); body.appendChild(row);
        if (r.type === 'shop') { const rr = h('div', 'row'), b = btn(r.robot ? 'Собирают робота: ' + Math.round(r.robotP * 100) + '%' : 'Собрать робота — ' + Shelter.ROBOT_COST + ' дет.', false, 'wide gold', 'gear'); b.disabled = !!r.robot || S0.res.parts < Shelter.ROBOT_COST; b.onclick = () => { if (Shelter.robot(r)) { Snd.sfx('ok'); openPanel('shelter', true); } }; rr.appendChild(b); body.appendChild(rr); }
      }
    }
    /* жители: пост и пульт */
    body.appendChild(h('div', 'lbl', 'Жители'));
    const posts = () => ['build'].concat(Shelter.st.rooms.filter((q) => Shelter.done(q) && Shelter.slots(q)).map((q) => q.id));
    const pname = (p) => p === 'scout' ? 'Разведка на пустоши' : p === 'build' ? 'Ремонт и уборка' : p == null ? 'Без дела' : (TY[(Shelter.byId(p) || {}).type] || { n: '?' }).n + ' (эт. ' + ((Shelter.byId(p) || { f: 0 }).f + 1) + ')';
    for (const e of D.concat(R)) {
      const row = h('div', 'shppl'); row.appendChild(face(e, 'rf'));
      const t = h('div', e.npc ? '' : 'pick' + (shv.who === e.id ? ' on' : '')); t.appendChild(h('b', '', e.name || 'Робот')); t.appendChild(h('small', '', (e.txt || '') + ' · здоровье ' + Math.max(0, Math.round(e.hp)) + (e.npc ? '' : ' · ' + Math.floor(e.age || 0) + ' л.'))); row.appendChild(t);
      if (!e.npc) t.onclick = () => { shv.who = shv.who === e.id ? null : e.id; Snd.sfx('tap'); openPanel('shelter', true); };
      if (!e.npc && !Shelter.adult(e)) { row.appendChild(h('small', 'shkid', 'ребёнок')); body.appendChild(row); continue; }
      if (e.out) { row.appendChild(h('small', 'shkid', 'уходит в вылазку')); body.appendChild(row); continue; }
      const pb = btn(pname(e.post), false, 'shsm'); pb.title = 'Сменить работу'; pb.onclick = () => { const P = posts(), i = P.indexOf(e.post); let n = (i + 1) % P.length, guard = 0; while (guard++ < P.length && P[n] !== 'build' && Shelter.staff(Shelter.byId(P[n])).length >= Shelter.slots(Shelter.byId(P[n]))) n = (n + 1) % P.length; Shelter.setPost(e, P[n]); Snd.sfx('tap'); openPanel('shelter', true); };
      row.appendChild(pb);
      if (!e.npc) { const cb2 = btn(Shelter.st.ctl === e.id ? 'Отпустить' : 'Управлять', Shelter.st.ctl === e.id, 'shsm gold'); cb2.onclick = () => { shTake(Shelter.st.ctl === e.id ? null : e); }; row.appendChild(cb2); }
      body.appendChild(row);
    }
    const ar = h('div', 'row'), b2 = btn('Распределить работу', false, 'wide', 'check'); b2.onclick = () => { for (const e of D) if (e.post !== 'build') e.post = null; Shelter.autoAssign(); Snd.sfx('ok'); openPanel('shelter', true); }; ar.appendChild(b2); body.appendChild(ar);
    shExtra(body, D);
    if (prog.shYears) body.appendChild(h('div', 'hint', 'Лучший итог: ' + prog.shYears + ' лет' + (prog.shWin ? ' · дожили до чистого неба: ' + prog.shWin : '')));
  }
  /* окно убежища, вторая половина: выбранный житель, находки, торговец, вылазки, вышка */
  function shExtra(body, D) {
    const S0 = Shelter.st, re = () => openPanel('shelter', true), ok = () => { Snd.sfx('ok'); re(); };
    const e = shv.who != null ? D.find((q) => q.id === shv.who) : null;
    if (e) {
      const ad = Shelter.adult(e), mate = e.mate != null ? D.find((q) => q.id === e.mate) : null;
      body.appendChild(h('div', 'lbl', e.name + ' · ' + Math.floor(e.age || 0) + ' лет'));
      body.appendChild(h('div', 'hint', 'Здоровье ' + Math.max(0, Math.round(e.hp)) + '. ' + (ad ? 'Снаряжение: ' + Shelter.lvlName(e) + '.' : 'Ребёнок: работать начнёт с 16 лет.') + (Shelter.mutText(e) ? ' Уродства: ' + Shelter.mutText(e) + '.' : '') + (e.mad > 0 ? ' Не в себе после «Шёпота».' : '') + (mate ? ' Пара: ' + mate.name + '.' : '') + (e.preg != null ? ' Ждёт ребёнка.' : '')));
      if (ad) {
        const r = h('div', 'row'), shop = Shelter.hasShop();
        for (const [k, nm] of [['gw', 'Оружие'], ['ga', 'Броня']]) { const lv = (e[k] | 0) + 1, L = Shelter.GEAR[k[1]], b = btn(lv > 3 ? nm + ': лучшее' : nm + ': ' + L[lv].toLowerCase() + ' — ' + Shelter.GEAR_COST[lv] + ' дет.', false, '', 'i_' + k + Math.min(3, lv)); b.disabled = lv > 3 || !shop || S0.res.parts < (Shelter.GEAR_COST[lv] || 0); b.onclick = () => { if (Shelter.craft(e, k)) ok(); }; r.appendChild(b); }
        body.appendChild(r); if (!shop) body.appendChild(h('div', 'hint', 'Оружие и броню делают в мастерской.'));
        const r2 = h('div', 'row'), m = btn('Аптечка (' + S0.items.med + ')', false, '', 'i_med'); m.disabled = !S0.items.med || (e.hp >= 100 && !(e.mut && e.mut.rot)); m.onclick = () => { if (Shelter.useMed(e)) ok(); };
        const sc = btn(e.post === 'scout' ? 'Вернуть с пустоши' : 'На пустошь — разведка', e.post === 'scout', 'gold', 'globe'); sc.title = 'Днём ходит по пустоши у убежища: железо, тайники, находки, спасает выживших. Опасно: мутанты, дикие роботы, аномалии, радиация'; sc.onclick = () => { Shelter.setPost(e, e.post === 'scout' ? null : 'scout'); if (e.post !== 'scout') Shelter.autoAssign(); ok(); }; r2.appendChild(sc);
        const o = btn('В дальнюю вылазку — 8 еды и 8 воды', false, '', 'globe'); o.disabled = e.hp < 50 || !!e.out || S0.won || S0.res.food < 8 || S0.res.water < 8; o.title = 'Уйдёт за край пустоши на 2–5 лет и принесёт что найдёт. Может не вернуться: оружие, броня и починенная вышка помогают.';
        o.onclick = () => { if (Shelter.sendOut(e)) { shv.who = null; ok(); } }; r2.append(m, o); body.appendChild(r2);
      }
    }
    /* находки */
    const A = S0.items.art, has = Object.keys(A).filter((k) => A[k] > 0), tr = Shelter.traderHere();
    body.appendChild(h('div', 'lbl', 'Находки и припасы'));
    body.appendChild(h('div', 'hint', 'Аптечек: ' + S0.items.med + (has.length ? '' : '. Находок нет: они появляются у аномалий после выброса, попадаются в тайниках и вылазках.')));
    for (const k of has) {
      const T0 = Shelter.ART[k], r = h('div', 'shppl'), dot = h('span', 'shart'); dot.style.background = T0.c; r.appendChild(dot);
      const t = h('div', ''); t.appendChild(h('b', '', T0.n + ' × ' + A[k])); t.appendChild(h('small', '', T0.hint)); r.appendChild(t);
      const u = btn('В дело', false, 'shsm'); u.onclick = () => { if (Shelter.useArt(k)) ok(); }; r.appendChild(u);
      if (tr) { const sb = btn('Продать: +' + T0.sell, false, 'shsm gold'); sb.onclick = () => { if (Shelter.sellArt(k)) ok(); }; r.appendChild(sb); }
      body.appendChild(r);
    }
    if (tr) {
      body.appendChild(h('div', 'lbl', 'Торговец у люка'));
      const r = h('div', 'row'); for (const d of Shelter.DEALS) { const b = btn(d.n + (d.cost > 0 ? ' — ' + d.cost + ' дет.' : ': +' + (-d.cost) + ' дет.'), false, 'shsm'); b.disabled = !d.ok() || (d.cost > 0 && S0.res.parts < d.cost); b.onclick = () => { if (Shelter.trade(d.id)) ok(); }; r.appendChild(b); } body.appendChild(r);
    }
    if (S0.away.length) { body.appendChild(h('div', 'lbl', 'В вылазке')); for (const a of S0.away) body.appendChild(h('div', 'hint', a.e.name + ': вернётся примерно через ' + Math.max(1, Math.ceil((a.back - Sim.frame) / 1800)) + ' г.')); }
    body.appendChild(h('div', 'hint', S0.tower.down ? 'Радиовышку повалило взрывом: её железо лежит на пустоши.' : S0.tower.fixed ? 'Радиовышка работает: торговцы и выжившие приходят чаще.' : 'Радиовышка у люка сломана: подведи жителя и нажми «Действие» (' + Shelter.TOWER_COST + ' дет.). Торговцы и выжившие будут приходить чаще.'));
  }
  /* пульт: стрелки, удар, отпустить; клавиатура — стрелки/WASD, пробел — прыжок, E или F — удар/копать */
  const padEl = h('div', 'shpad'); padEl.style.display = 'none'; $('#app').appendChild(padEl);
  { const tri = (r) => '<svg viewBox="0 0 10 10" width="22" height="22"><polygon points="2,1 9,5 2,9" fill="currentColor" transform="rotate(' + r + ' 5 5)"/></svg>';
    const mk = (k, html, cls) => { const b = h('button', 'pb shk ' + (cls || ''), html); const dn = (ev) => { ev.preventDefault(); if (k === 'a' && pilotOn()) { pilotMenu(ev); return; } padInp()[k] = 1; b.classList.add('on'); }, up = () => { padInp()[k] = 0; b.classList.remove('on'); };
      b.addEventListener('pointerdown', dn); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, up); return b; };
    const L = h('div', 'shpl'); L.append(mk('l', tri(180)), mk('r', tri(0)));
    const Rr = h('div', 'shpr'); Rr.append(mk('u', tri(-90)), mk('d', tri(90)), mk('a', 'Действие', 'act'));
    const x = h('button', 'pb shk off', 'Отпустить'); x.onclick = () => { if (pilotOn()) pilotTake(null); else shTake(null); };
    const tk = h('button', 'pb shk talk', 'Говорить'); tk.title = 'Поговорить с жителем рядом: дружба, любовь, свадьба, дети'; tk.onclick = (ev) => { Snd.sfx('tap'); shTalk(ev); }; padEl._talk = tk;
    padEl.append(L, x, tk, Rr); }
  /* «Говорить»: кто рядом — выбрать, потом — что сказать */
  function shTalk(ev, o) {
    const me = Shelter.byId && Shelter.st.ctl != null ? Sim.ents.find((q) => q.id === Shelter.st.ctl) : null; if (!me) return;
    if (!o) { const N = Shelter.talkNear(me); if (!N.length) { toast('Рядом никого — подойди к жителю на том же этаже'); return; } if (N.length > 1) { shPopShow(ev, 'С кем поговорить?', N.slice(0, 5).map((q) => shRow(null, q.name, relWord(Shelter.relOf(q, me)) + (me.mate === q.id ? ' · твоя пара' : ''), '', false, () => setTimeout(() => shTalk(ev, q), 0)))); return; } o = N[0]; }
    const r = Shelter.relOf(o, me);
    shPopShow(ev, o.name + ' · ' + Math.floor(o.age || 0) + ' · к тебе: ' + relWord(r) + ' (' + r.toFixed(1) + ')' + (me.mate === o.id ? ' · твоя пара' : ''), Shelter.talkActs(me, o).map(([k, n, hint, ok]) => shRow(null, n, hint, '', !ok, () => { const t = Shelter.talk(me, o, k); if (t) toast(t); setTimeout(() => shTalk(ev, o), 0); })));
  }
  /* пульт «Прохождения» и песочницы (pilot.js): те же кнопки на экране, «Действие» — меню дел */
  const pilotOn = () => typeof Pilot !== 'undefined' && Pilot.on();
  const padInp = () => pilotOn() ? Pilot.inp : Shelter.inp;
  function pilotTake(e) {
    Pilot.take(e, Sim); padEl.style.display = e ? '' : 'none'; padEl._talk.style.display = 'none'; shPopClose();
    if (e) { G.panMode = true; zoomCtl.style.display = 'flex'; closePicker(); setFollow(e.id); closePanel(); updateHud(); toast('Ты — ' + e.name + '. Стрелки — идти, вверх — прыжок, вниз — копать. Нажми на человека — что с ним сделать; «Действие» (E) — свои дела'); }
    else { setFollow(null); if (openedPanel === 'people') openPanel('people', true); }
  }
  function pilotTap(ev, p) {
    const e = Pilot.who(); if (!e) return;
    if (p === e) { pilotMenu(ev); return; }
    if (p.dying || p.npc || p.z) return;
    const r = Math.round(((p.rel && p.rel[e.id]) || 0) * 10) / 10, rows = Pilot.acts(e, p).map(([k, n, hint, ok]) => shRow(null, n, hint, '', !ok, () => Pilot.ask(k, p)));
    shPopShow(ev, p.name + ' · ' + Math.floor(p.age) + ' л. · к тебе: ' + (r >= 3 ? 'любит' : r >= 1 ? 'дружит' : r <= -3 ? 'враждует' : r < 0 ? 'недолюбливает' : 'ровно') + (e.mate === p.id ? ' · твоя пара' : ''), rows, true);
  }
  function pilotMenu(ev) {
    const e = Pilot.who(); if (!e) return;
    const near = Sim.ents.filter((o) => o !== e && !o.dying && !o.npc && !o.z && Math.abs(o.x - e.x) < 45 && Math.abs(o.y - e.y) < 25).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x)).slice(0, 4);
    const rows = near.map((o) => shRow(null, o.name, 'рядом · что с ним сделать', '', false, () => setTimeout(() => pilotTap(ev, o), 0)));
    const s = e.soc != null ? Town.byId(e.soc) : null;
    rows.push(shRow(Icons.ui('home'), s && s.leader === e.id ? 'Ты глава «' + s.name + '»' : 'Основать своё общество', 'с тобой уйдут друзья рядом; нужен свободный дом или место', '', !!(s && s.leader === e.id) || e.age < 16, () => toast(Pilot.self('found'))));
    rows.push(shRow(null, 'Лечь спать', 'двинься — проснётся', '', false, () => toast(Pilot.self('sleep'))));
    rows.push(shRow(Icons.ui('hand'), 'Отпустить', 'житель вернётся к своей жизни', '', false, () => pilotTake(null)));
    shPopShow(ev, e.name + ' · ' + (s ? '«' + s.name + '»' : 'без общества') + ' · монет ' + (e.money | 0), rows, true);
  }
  function shTake(e) {
    if (typeof Shelter === 'undefined') return; for (const k in Shelter.inp) Shelter.inp[k] = 0;
    Shelter.take(e); padEl.style.display = e ? '' : 'none'; padEl._talk.style.display = ''; if (!e) shPopClose();
    if (e) { setFollow(e.id); closePanel(); toast('Управляешь: ' + e.name + '. Стрелки — идти и лезть, «Действие» (E) — драка, охота, тайник, гайка в аномалию, железо; «Говорить» — с жителем рядом'); } else setFollow(null);
    if (openedPanel === 'shelter') openPanel('shelter', true);
  }
  const SHK = { ArrowLeft: 'l', a: 'l', 'ф': 'l', ArrowRight: 'r', d: 'r', 'в': 'r', ArrowUp: 'u', w: 'u', 'ц': 'u', ' ': 'u', ArrowDown: 'd', s: 'd', 'ы': 'd', e: 'a', f: 'a', 'у': 'a', 'а': 'a' };
  const shKey = (v) => (ev) => {
    if (pilotOn() && !(ev.target && ev.target.tagName === 'INPUT')) { const k = SHK[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key]; if (!k) return; if (k === 'a') { if (v && !ev.repeat) { const r = field.getBoundingClientRect(); pilotMenu({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); } } else Pilot.inp[k] = v; ev.preventDefault(); ev.stopImmediatePropagation(); return; }
    if (typeof Shelter === 'undefined' || !Shelter.on || Shelter.st.ctl == null || (ev.target && ev.target.tagName === 'INPUT')) return; const k = SHK[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key]; if (!k) return; Shelter.inp[k] = v; ev.preventDefault(); ev.stopImmediatePropagation(); };
  window.addEventListener('keydown', shKey(1), true); window.addEventListener('keyup', shKey(0), true);
  setInterval(() => { if (pilotOn()) { const e = Pilot.who(); if (!e || e.dying || (typeof Shelter !== 'undefined' && Shelter.on)) { if (e && e.dying) toast(e.name + ' погиб' + (e.fem ? 'ла' : '')); pilotTake(null); } } }, 500);
  if (typeof Shelter !== 'undefined') setInterval(() => { if (Shelter.on) { if (Shelter.st._noPow) { Shelter.st._noPow = 0; if (!shTb.np) { shTb.np = 1; toast('Нет энергии — бур стоит. Энергию даёт генератор и нефть из породы'); } } else if (!shTb.paint) shTb.np = 0; } if (Shelter.on && Shelter.st.ctl != null) { const e = Life.byId(Shelter.st.ctl); if (!e || e.dying) { toast(e ? e.name + ' погиб' + (e.fem ? 'ла' : '') : 'Связь потеряна'); shTake(null); } } }, 500);
  function setReal(v) { G.real = !!v; Sim.realism = G.real; saveSet(); updateHud(); toast(G.real ? 'Реализм: ничего из пустоты, голод и холод опасны' : 'Аркада: ресурсы с запасом, без голода и холода'); }
  function pSettings(body) {
    const mk = (title, opts, cur, set) => { const r = h('div', 'row'); r.appendChild(h('div', 'lbl', title)); opts.forEach((o) => { const b = btn(o[1], cur() === o[0], '', o[2]); b.onclick = () => { set(o[0]); Snd.sfx('tap'); openPanel('settings', true); }; r.appendChild(b); }); body.appendChild(r); };
    mk('Звук', [[true, 'Вкл', 'sound'], [false, 'Выкл', 'mute']], () => G.sound, (v) => { G.sound = v; Snd.on = v; saveSet(); });
    mk('Размер текста и кнопок', [[0, 'Обычный'], [1, 'Крупный']], () => G.big ? 1 : 0, (v) => { G.big = v; applyA11y(); saveSet(); });
    mk('Всплывающие события', [[0, 'Вкл'], [1, 'Выкл']], () => G.quiet ? 1 : 0, (v) => { G.quiet = v; if (v) { $('#toast').innerHTML = ''; ticker.classList.remove('show'); } saveSet(); });
    body.appendChild(h('div', 'hint', 'Выкл: события мира не всплывают сверху и не бегут строкой внизу. Всё по-прежнему пишется в «Летопись».'));
    mk('Анимации интерфейса', [[0, 'Все'], [1, 'Поменьше']], () => G.calm ? 1 : 0, (v) => { G.calm = v; applyA11y(); saveSet(); });
    body.appendChild(h('div', 'hint', 'Pixxelia — песочница миров. Элементы реагируют друг с другом: пробуй смешивать!'));
  }
  function pGoals(body) {
    const wrap = h('div', 'sage'); const face = h('div', 'face pb'); face.appendChild(img(Icons.ui('sage')));
    const bub = h('div', 'bubble'); wrap.append(face, bub); body.appendChild(wrap);
    if (!G.camp) {
      bub.textContent = 'Сейчас у тебя свободный режим: все элементы открыты. Хочешь цели, награды и открытия — начни Прохождение!';
      const b = btn('Начать прохождение', false, 'gold wide cta', 'star'); const r = h('div', 'row'); r.appendChild(b); body.appendChild(r); b.onclick = () => { closePanel(); startGame(true); };
      return;
    }
    if (prog.finished) { bub.textContent = 'Ты прошёл все дни, мастер! Теперь весь мир открыт — творить можно без границ.'; return; }
    const d = DAYS[prog.day - 1]; bub.textContent = d.say;
    body.appendChild(h('div', 'today', 'ЦЕЛИ ДНЯ ' + prog.day));
    d.goals.forEach((g, i) => { const done = prog.done[prog.day + ':' + i]; const el = h('div', 'goal pb' + (done ? ' done' : '')); const cb = h('div', 'cb'); cb.appendChild(img(Icons.ui('check'))); const tx = h('div', '', '<b>' + g.t + '</b><small>' + g.h + '</small>'); el.append(cb, tx); body.appendChild(el); });
    body.appendChild(h('div', 'hint', 'Награда: ' + d.unl.filter(exists).map(nameOf).join(', ')));
  }

  /* ---------- окна ---------- */
  const modal = $('#modal');
  function showModal(node) { modal.innerHTML = ''; const box = h('div', 'box pb gold'); box.appendChild(node); modal.appendChild(box); modal.classList.add('on'); }
  /* ---------- небо: летательные аппараты, открытки из полётов (flight.js) ---------- */
  function flyRow(body, always) {
    if (typeof Flight === 'undefined' || (!always && !Flight.crafts.length && !Flight.st.trips.length)) return;
    const r = h('div', 'row'); r.appendChild(h('div', 'lbl', 'Небо'));
    const L = Flight.status(), b = btn(L.length ? L.map((q) => q.kind + ' «' + q.name + '» — ' + q.st).join('; ') : 'Летательных аппаратов пока нет', false, 'wide', 'star');
    b.onclick = () => openPanel('fly', true); r.appendChild(b); body.appendChild(r);
  }
  function cardImg(k, cls) { const im = h('img', 'flpic' + (cls ? ' ' + cls : '')); if (typeof FLA !== 'undefined' && FLA[k]) im.src = FLA[k]; im.alt = ''; return im; }
  function tripView(t, big) {
    const w = h('div', 'fltrip' + (big ? ' big' : ''));
    if (t.card) w.appendChild(cardImg(t.card, big ? 'big' : ''));
    const tx = h('div', 'fltx'); tx.appendChild(h('b', '', t.kind + ' «' + t.ship + '» — ' + t.dest)); tx.appendChild(h('small', '', (t.day ? t.day + ' · ' : '') + 'экипаж: ' + (t.crew.join(', ') || '—')));
    tx.appendChild(h('div', 'hint', t.story)); for (const g of t.gifts) tx.appendChild(h('div', 'flgift', g));
    if (t.next) tx.appendChild(h('div', 'flgift', 'Удачный полёт: учёные взялись за новый аппарат — ' + t.next.toLowerCase() + '.'));
    w.appendChild(tx); return w;
  }
  function pFly(body) {
    if (typeof Flight === 'undefined') return;
    const L = Flight.status();
    body.appendChild(h('div', 'hint', 'Когда люди станут достаточно развиты' + (typeof Era !== 'undefined' && Era.on ? ' (Новое время)' : ' (своё общество, дом с библиотекой или мастерской, четверо взрослых)') + ', изобретатель задумает летательный аппарат: махолёт, потом дирижабль, потом звездолёт. Испытания бывают неудачными: глохнет мотор, бьют птицы, молнии и метеориты. Улетевший возвращается через день-два — с открыткой и гостинцами.'));
    if (L.length) { body.appendChild(h('div', 'lbl', 'Аппараты')); const ul = h('ul', 'eralist'); for (const q of L) ul.appendChild(h('li', '', '<b>' + q.kind + ' «' + q.name + '»</b> — ' + q.st + (q.prog != null ? ' ' + Math.round(q.prog * 100) + '%' + (q.stall ? ', ждут стройматериалы' : '') : '') + (q.fix ? ', нужен ремонт' : '') + (q.burn ? ', горит!' : '') + (q.crew.length ? ' · на борту: ' + q.crew.join(', ') : '') + (q.trips ? ' · полётов: ' + q.trips : ''))); body.appendChild(ul); }
    if (Flight.focus()) { const r = h('div', 'row'); const b = btn('Смотреть полёт', false, 'gold wide', 'lens'); b.onclick = () => { closePanel(); followFlight(); }; r.appendChild(b); body.appendChild(r); }
    body.appendChild(h('div', 'lbl', 'Альбом полётов'));
    if (!Flight.st.trips.length) body.appendChild(h('div', 'hint', 'Пока никто не возвращался из полёта.'));
    for (const t of Flight.st.trips) body.appendChild(tripView(t, false));
  }
  /* приглашение посмотреть: испытание началось или корабль возвращается */
  let flCall = null;
  function flyCall(c, msg) {
    if (!title.classList.contains('hide')) return;
    if (flCall) flCall.remove();
    const el = h('div', 'flcall pb'); el.appendChild(img(Icons.ui('star'))); el.appendChild(h('span', '', msg));
    const b = btn('Смотреть', false, 'gold', 'lens'); b.onclick = () => { Snd.sfx('tap'); followFlight(); el.remove(); flCall = null; }; el.appendChild(b);
    const x = h('button', 'flx', '✕'); x.onclick = () => { el.remove(); flCall = null; }; el.appendChild(x);
    $('#app').appendChild(el); flCall = el; setTimeout(() => { if (flCall === el) { el.remove(); flCall = null; } }, 12000);
  }
  /* открытка: вернулись из полёта — карточка в углу, по нажатию открывается целиком */
  let flCard = null;
  function flyTrip(t) {
    if (!title.classList.contains('hide')) return;
    if (flCard) flCard.remove();
    const el = h('button', 'flcard pb'); if (t.card) el.appendChild(cardImg(t.card)); const tx = h('div', ''); tx.appendChild(h('b', '', t.kind + ' «' + t.ship + '» вернулся')); tx.appendChild(h('small', '', t.dest + ' · открыть открытку')); el.appendChild(tx);
    el.onclick = () => { Snd.sfx('tap'); el.remove(); flCard = null; const w = h('div'); w.appendChild(h('div', 'phead', '<span>Открытка из полёта</span>')); w.appendChild(tripView(t, true)); const r = h('div', 'row'); const a = btn('Альбом полётов', false, '', 'star'); a.onclick = () => { hideModal(); openPanel('fly'); }; const ok2 = btn('Закрыть', false, 'gold', 'check'); ok2.onclick = hideModal; r.append(a, ok2); w.appendChild(r); showModal(w); };
    $('#app').appendChild(el); flCard = el; setTimeout(() => { if (flCard === el) { el.remove(); flCard = null; } }, 25000);
  }
  if (typeof Flight !== 'undefined') { Flight.cb.watch = flyCall; Flight.cb.trip = flyTrip; }
  /* ---------- мир за краем карты: глобус, посольства и походы (world.js) ---------- */
  const worldChip = h('button', 'worldchip pb'); worldChip.title = 'Мир: посольства и походы в дальние земли'; worldChip.style.display = 'none'; $('#app').appendChild(worldChip);
  worldChip.onclick = () => { Snd.sfx('tap'); openWorld(); };
  let wmEl = null, wm = null;
  function mainSoc() { return Town.socs.slice().sort((a, b) => Town.members(b).length - Town.members(a).length)[0] || null; }
  function worldChipUpdate() {
    const on = typeof World !== 'undefined' && title.classList.contains('hide') && World.unlocked(); worldChip.style.display = 'none'; document.documentElement.classList.toggle('wc-on', false); if (!on) return;   /* глобус не висит на экране: вход — в «Обществах» и в меню паузы */
    if (!World.st.open) { World.st.open = true; toast('Открыт мир за краем карты: посольства и завоевания — в «Жители и общества» → «Общества» и в меню паузы', true); }
    return;
    const L = World.status(); worldChip.innerHTML = '';
    if (typeof WORLDA !== 'undefined') { const g = h('img', 'wcg'); g.src = WORLDA.globe; g.alt = ''; worldChip.appendChild(g); }
    const t = h('div', '', '<b>Мир</b><small>' + (L.length ? L.length + (L.length === 1 ? ' поход' : ' похода') : 'дальние земли') + '</small>'); worldChip.appendChild(t);
    for (const q of L.slice(0, 3)) { const b = h('i', q.mode === 'war' ? 'war' : ''); const f = h('em'); f.style.width = Math.round(q.prog * 100) + '%'; b.appendChild(f); t.appendChild(b); }
  }
  setInterval(worldChipUpdate, 1000);
  const PH = { out: 'собираются у края карты', go: 'в пути', act: 'у цели', back: 'возвращаются' };
  function openWorld() {
    if (typeof World === 'undefined') return; closeWorld(); closePanel();
    wm = { mode: 'talk', sel: null, T: 0, spots: [], was: G.paused }; G.paused = true; updateHud();
    wmEl = h('div', 'worldmap'); const cv = h('canvas', 'wmcv'); wmEl.appendChild(cv);
    const top = h('div', 'wmtop pb'); top.appendChild(h('b', '', 'Мир за краем карты'));
    const mt = btn('Дипломатия', true, '', 'sage'), mw = btn('Завоевание', false, '', 'bolt');
    mt.onclick = () => { wm.mode = 'talk'; mt.classList.add('on'); mw.classList.remove('on'); Snd.sfx('tap'); side(); }; mw.onclick = () => { wm.mode = 'war'; mw.classList.add('on'); mt.classList.remove('on'); Snd.sfx('tap'); side(); };
    const hb = btn('Летопись походов', false, '', 'folder'); hb.onclick = () => { Snd.sfx('tap'); histModal(); };
    const x = btn('Закрыть', false, '', 'close'); x.onclick = closeWorld;
    top.append(mt, mw, hb, x); wmEl.appendChild(top);
    const sd = h('div', 'wmside pb'); wmEl.appendChild(sd); wm.side = sd;
    const ex = h('div', 'wmexp'); wmEl.appendChild(ex); wm.ex = ex;
    $('#app').appendChild(wmEl);
    cv.addEventListener('pointerdown', (ev) => { const r = cv.getBoundingClientRect(), px = (ev.clientX - r.left) * cv.width / r.width, py = (ev.clientY - r.top) * cv.height / r.height; const s = wm.spots.find((q) => Math.hypot(q.x - px, q.y - py + 8) < q.r + 6); if (s) { wm.sel = s.id; Snd.sfx('tap'); side(); } });
    side(); expList();
    const loop = () => { if (!wmEl) return; const r = cv.getBoundingClientRect(), w = Math.max(320, Math.round(r.width)), hh = Math.max(240, Math.round(r.height)); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; } wm.T++; wm.spots = World.drawMap(cv.getContext('2d'), w, hh, wm.T, wm.mode, wm.sel); if (wm.T % 30 === 0) expList(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  function closeWorld() { if (!wmEl) return; wmEl.remove(); wmEl = null; if (wm && !wm.was) G.paused = false; wm = null; updateHud(); }
  function side() {
    const sd = wm.side; sd.innerHTML = '';
    if (wm.sel == null) { sd.appendChild(h('div', 'hint', wm.mode === 'war' ? 'Выбери землю на глобусе, чтобы отправить туда войско. Победа приносит добычу и дань, поражение — врагов.' : 'Выбери землю на глобусе, чтобы отправить туда посольство с дарами. Дружба приносит караваны, союз — ещё и защиту.')); return; }
    const I = World.info(wm.sel); sd.appendChild(h('div', 'phead', '<span>' + I.n + '</span>'));
    sd.appendChild(h('div', 'hint', I.d));
    const ul = h('ul', 'eralist'); ul.appendChild(h('li', '', 'Сейчас: <b>' + I.stN + '</b>')); ul.appendChild(h('li', '', 'Отношение к нам: ' + (I.mood > 0 ? '+' : '') + I.mood)); ul.appendChild(h('li', '', 'Сила войска: ' + '|'.repeat(I.pw) + ' · богатство: ' + '|'.repeat(I.wl))); ul.appendChild(h('li', '', 'Дорога: около ' + I.days + ' г. в одну сторону')); sd.appendChild(ul);
    if (I.busy) { sd.appendChild(h('div', 'hint', 'Туда уже идёт наш отряд.')); return; }
    if (I.st === 'conquered' && wm.mode === 'war') { sd.appendChild(h('div', 'hint', 'Эта земля уже платит нам дань.')); return; }
    const r = h('div', 'row'), b = btn(wm.mode === 'war' ? 'Собрать войско' : 'Собрать посольство', false, 'gold wide', wm.mode === 'war' ? 'bolt' : 'sage'); b.onclick = () => { Snd.sfx('tap'); partyModal(I.id, wm.mode); }; r.appendChild(b); sd.appendChild(r);
  }
  function expList() {
    if (!wm) return; const L = World.status(); wm.ex.innerHTML = '';
    for (const q of L) { const c = h('button', 'wmrow pb' + (q.mode === 'war' ? ' war' : '')); c.appendChild(h('b', '', (q.mode === 'war' ? 'Войско → ' : 'Посольство → ') + q.land)); c.appendChild(h('small', '', PH[q.ph] + ' · ' + q.n + ' чел.')); const bar = h('i'); const f = h('em'); f.style.width = Math.round(q.prog * 100) + '%'; bar.appendChild(f); c.appendChild(bar); c.onclick = () => { Snd.sfx('tap'); expModal(q.id); }; wm.ex.appendChild(c); }
  }
  /* сбор отряда: галочки по людям, дары (для посольства), шанс успеха */
  function partyModal(landId, mode) {
    const s = mainSoc(); if (!s) { toast('Нет общества, из которого можно собрать отряд'); return; }
    const all = Town.members(s).filter((e) => World.canGo(e)), pickd = new Set(), gifts = { food: 0, wood: 0, stone: 0, bank: 0 };
    const w = h('div', 'wparty'); w.appendChild(h('div', 'phead', '<span>' + (mode === 'war' ? 'Войско' : 'Посольство') + ': ' + World.info(landId).n + '</span>'));
    w.appendChild(h('div', 'hint', mode === 'war' ? 'Сильнее те, у кого есть оружие и кто цел и смел. Можно взять до 8 человек.' : 'Лучше говорят добрые, весёлые, торговцы, священники и учёные. Дары помогают. До 6 человек.'));
    const max = mode === 'war' ? 8 : 6, list = h('div', 'wplist'); w.appendChild(list);
    if (!all.length) list.appendChild(h('div', 'pempty', 'Сейчас некого отправить: все заняты, больны или ещё малы.'));
    const sum = h('div', 'wpsum');
    const upd = () => { const L = [...pickd].map((id) => Life.byId(id)).filter(Boolean), p = World.chance(landId, mode, L, gifts); sum.innerHTML = 'В отряде: <b>' + L.length + '</b> · ' + (mode === 'war' ? 'шанс победы' : 'шанс договориться') + ': <b>' + Math.round(p * 100) + '%</b>'; go.disabled = !L.length; };
    for (const e of all) {
      const r = h('button', 'wpp'); r.appendChild(face(e, 'rf')); const t = h('div', ''); t.appendChild(h('b', '', e.name)); t.appendChild(h('small', '', (Town.PROF[e.prof] ? Town.PROF[e.prof].n : '') + ' · ' + Math.floor(e.age) + ' л.' + (e.weapon ? ' · с оружием' : '') + ' · ' + (mode === 'war' ? 'сила ' + World.power(e).toFixed(1) : 'речь ' + World.charm(e).toFixed(1)))); r.appendChild(t);
      r.onclick = () => { if (pickd.has(e.id)) pickd.delete(e.id); else if (pickd.size < max) pickd.add(e.id); else { toast('Больше не взять'); return; } r.classList.toggle('on', pickd.has(e.id)); Snd.sfx('tap'); upd(); };
      list.appendChild(r);
    }
    if (mode === 'talk') {
      w.appendChild(h('div', 'lbl', 'Дары из запасов «' + s.name + '»'));
      const gr = h('div', 'wgifts'); w.appendChild(gr);
      for (const [k, n, st] of [['food', 'еда', 4], ['wood', 'дерево', 4], ['stone', 'камень', 2], ['bank', 'монеты', 5]]) {
        const c = h('div', 'wg'); const v = h('b', '', '0'); const mi = h('button', 'pbtn', '−'), pl = h('button', 'pbtn', '+');
        mi.onclick = () => { gifts[k] = Math.max(0, gifts[k] - st); v.textContent = gifts[k]; upd(); }; pl.onclick = () => { gifts[k] = Math.min(Math.floor(s[k] || 0), gifts[k] + st); v.textContent = gifts[k]; upd(); };
        c.append(h('span', '', n + ' (есть ' + Math.floor(s[k] || 0) + ')'), mi, v, pl); gr.appendChild(c);
      }
    }
    w.appendChild(sum);
    const r = h('div', 'row'), go = btn(mode === 'war' ? 'В поход!' : 'В путь!', false, 'gold'), no = btn('Отмена');
    go.onclick = () => { const x = World.send(s.id, landId, mode, [...pickd], gifts); hideModal(); if (x) { Snd.sfx('chime'); toast((mode === 'war' ? 'Войско выступает' : 'Посольство отправляется') + ': идут к краю карты', true); side(); expList(); } };
    no.onclick = hideModal; r.append(go, no); w.appendChild(r); showModal(w); upd();
  }
  function expModal(id) {
    const x = World.st.exps.find((q) => q.id === id); if (!x) return;
    const w = h('div', 'wexp'), L = World.defOf(World.landOf(x.land)); w.appendChild(h('div', 'phead', '<span>' + (x.mode === 'war' ? 'Войско' : 'Посольство') + ': ' + L.n + '</span>'));
    const pp = h('div', 'wplist'); for (const e of x.on) { const r = h('div', 'wpp' + (x.dead.indexOf(e) >= 0 ? ' dead' : '')); r.appendChild(face(e, 'rf')); const t = h('div', ''); t.appendChild(h('b', '', e.name)); t.appendChild(h('small', '', x.dead.indexOf(e) >= 0 ? 'погиб' + (e.fem ? 'ла' : '') : x.abroad.indexOf(e) >= 0 ? 'остал' + (e.fem ? 'ась' : 'ся') + ' там' : x.ph === 'out' && e.trek ? 'идёт к краю карты' : '')); r.appendChild(t); r.appendChild(hpBar(e)); pp.appendChild(r); } w.appendChild(pp);
    w.appendChild(h('div', 'lbl', 'Что было в пути'));
    const ul = h('ul', 'eralist wlog'); for (const l of x.log) ul.appendChild(h('li', '', l.txt)); w.appendChild(ul);
    const r = h('div', 'row');
    if (x.ph === 'act' && !x.res) { const a = btn('Смотреть', false, 'gold', 'lens'), b = btn('Быстро', false, '', 'speed'); a.onclick = () => { hideModal(); sceneModal(x); }; b.onclick = () => { hideModal(); World.resolve(x); }; r.append(a, b); }
    const c = btn('Закрыть'); c.onclick = hideModal; r.appendChild(c); w.appendChild(r); showModal(w);
  }
  function histModal() {
    const w = h('div', 'wexp'); w.appendChild(h('div', 'phead', '<span>Летопись походов</span>'));
    if (!World.st.hist.length) w.appendChild(h('div', 'hint', 'Пока никто не возвращался из дальних земель.'));
    for (const q of World.st.hist) { const d = h('div', 'whist'); d.appendChild(h('b', '', (q.mode === 'war' ? 'Поход: ' : 'Посольство: ') + q.land + ' — ' + (q.ok ? 'удача' : 'неудача'))); d.appendChild(h('small', '', (q.day ? q.day + ' · ' : '') + q.names.join(', ') + (q.dead.length ? ' · погибли: ' + q.dead.join(', ') : '') + (q.abroad.length ? ' · остались там: ' + q.abroad.join(', ') : ''))); const ul = h('ul', 'eralist wlog'); for (const l of q.log.slice().reverse()) ul.appendChild(h('li', '', l.txt)); d.appendChild(ul); w.appendChild(d); }
    const r = h('div', 'row'), c = btn('Закрыть'); c.onclick = hideModal; r.appendChild(c); w.appendChild(r); showModal(w);
  }
  /* сценка у цели: бой или переговоры, можно досмотреть или промотать */
  function sceneModal(x) {
    if (x.res) return; x.watch = true; const was = G.paused; G.paused = true; updateHud();
    const sc = World.scene(x), w = h('div', 'wscene'); w.appendChild(h('div', 'phead', '<span>' + (x.mode === 'war' ? 'Бой' : 'Переговоры') + ': ' + World.defOf(World.landOf(x.land)).n + '</span>'));
    const cv = h('canvas', 'wscv'); cv.width = 560; cv.height = 280; w.appendChild(cv); const say = h('div', 'wsay', ''); w.appendChild(say);
    const r = h('div', 'row'), fast = btn('Быстро', false, '', 'speed'), ok = btn('Готово', false, 'gold'); ok.style.display = 'none'; r.append(fast, ok); w.appendChild(r);
    let live = true; const fin = () => { if (!live) return; live = false; sc.finish(); hideModal(); if (!was) G.paused = false; updateHud(); if (wm) { side(); expList(); } };
    fast.onclick = fin; ok.onclick = fin; showModal(w);
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    const loop = () => { if (!live || !modal.contains(cv)) { if (live) fin(); return; } const o = sc.draw(c, cv.width, cv.height); say.textContent = o.txt || ''; if (o.done) { ok.style.display = ''; fast.style.display = 'none'; } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  /* отряд дошёл — приглашение посмотреть */
  if (typeof World !== 'undefined') {
    World.cb.arrive = (x) => {
      if (!title.classList.contains('hide')) return;
      const L = World.defOf(World.landOf(x.land)), el = h('div', 'flcall pb'); if (typeof WORLDA !== 'undefined') { const g = h('img', 'wcg'); g.src = WORLDA.globe; el.appendChild(g); }
      el.appendChild(h('span', '', (x.mode === 'war' ? 'Войско дошло: ' : 'Посольство дошло: ') + L.n));
      const a = btn('Смотреть', false, 'gold', 'lens'), b = btn('Быстро', false, '', 'speed'); a.onclick = () => { el.remove(); Snd.sfx('tap'); sceneModal(x); }; b.onclick = () => { el.remove(); World.resolve(x); };
      el.append(a, b); $('#app').appendChild(el); setTimeout(() => el.remove(), 20000); Snd.sfx('chime', .6);
    };
    World.cb.done = (x) => { const ok = x.mode === 'war' ? x.res.win : x.res.ok; toast((x.mode === 'war' ? (ok ? 'Победа! ' : 'Поражение: ') : (ok ? 'Договорились: ' : 'Не договорились: ')) + World.defOf(World.landOf(x.land)).n, ok); };
  }
  function hideModal() { modal.classList.remove('on'); modal.innerHTML = ''; }
  modal.addEventListener('pointerdown', (e) => { if (e.target === modal) hideModal(); });
  /* выбор отношений двух обществ */
  function relModal(a, b) {
    const war = a.war && a.war[b.id], v = a.rel[b.id] || 0, barb = a.barb || b.barb;
    const w = h('div', 'relpick'); const hd = h('div', 'phead'); hd.appendChild(h('span', '', 'Отношения')); const x = h('button', 'x'); x.setAttribute('aria-label', 'Закрыть'); x.appendChild(img(Icons.ui('close'))); x.onclick = hideModal; hd.appendChild(x); w.appendChild(hd);
    const nm = h('div', 'relnames'); for (const s of [a, b]) { const t = h('span', 'sdn'); t.style.setProperty('--sc', s.color); t.appendChild(img(Houses.bannerIcon(s.color), 'pi16')); t.appendChild(document.createTextNode(s.name)); nm.appendChild(t); } nm.insertBefore(h('em', '', '⇄'), nm.lastChild); w.appendChild(nm);
    w.appendChild(h('div', 'hint', 'Сейчас: ' + Town.relSocLabel(v, war) + (barb ? '. С бандой можно только воевать или заключить мир — налётчики на время уйдут.' : '. Жители двух обществ тоже изменят отношение друг к другу; союзники со временем могут слиться в одно общество.')));
    const opts = barb ? [war ? ['peace', 'Заключить мир', 'ok'] : ['war', 'Напасть на банду', 'sword']] :
      [['ally', 'Союзники', 'heart'], ['friend', 'Дружат', 'a_talk'], ['neutral', 'Нейтрально', 'flag'], ['tense', 'Напряжённо', 'm_angry'], war ? ['peace', 'Заключить мир', 'ok'] : ['war', 'Объявить войну', 'sword']];
    const cur = war ? 'war' : v >= 5 ? 'ally' : v >= 2 ? 'friend' : v > -3 ? 'neutral' : 'tense';
    const col = h('div', 'relopts');
    for (const [k, t, ic] of opts) { const bt = h('button', 'btn pb wide' + (k === cur ? ' on' : '') + (k === 'war' ? ' red' : '')); bt.appendChild(icon(ic)); bt.appendChild(document.createTextNode(t)); bt.onclick = () => { Town.setRelation(a.id, b.id, k); hideModal(); Snd.sfx(k === 'war' ? 'nope' : 'ok'); openPanel('people', true); }; col.appendChild(bt); }
    w.appendChild(col); showModal(w);
  }
  /* своё название общества: стартовое даётся само, игрок может сменить */
  function renameSoc(s) {
    const w = h('div'); w.appendChild(h('div', 'phead', '<span>Название общества</span>'));
    const inp = h('input', 'tin'); inp.type = 'text'; inp.maxLength = 24; inp.value = s.name; inp.setAttribute('aria-label', 'Название общества'); w.appendChild(inp);
    const r = h('div', 'row'), a = btn('Сохранить', false, 'gold'), b = btn('Отмена');
    const ok = () => { const v = inp.value.replace(/\s+/g, ' ').trim().slice(0, 24); hideModal(); if (!v || v === s.name) return; const old = s.name; s.name = v; Town.note('Общество «' + old + '» теперь зовётся «' + v + '»', s); openPanel('people', true); };
    a.onclick = ok; b.onclick = hideModal; inp.onkeydown = (ev) => { if (ev.key === 'Enter') ok(); else if (ev.key === 'Escape') hideModal(); };
    r.append(a, b); w.appendChild(r); showModal(w); setTimeout(() => { inp.focus(); inp.select(); }, 30);
  }
  function confirmBox(text, yes) {
    const w = h('div'); w.appendChild(h('div', 'hint', text)); const r = h('div', 'row'); const a = btn('Да', false, 'gold'), b = btn('Отмена');
    a.onclick = () => { hideModal(); yes(); }; b.onclick = hideModal; r.append(a, b); w.appendChild(r); showModal(w);
  }
  /* уведомления — сразу под панелями эпохи и «Мир» слева: их высота меняется (текст переносится), поэтому по факту, а не числом в CSS */
  function toastTop() { const tb = $('#toast'); let y = 0; for (const el of [$('.erachip'), worldChip]) if (el && el.offsetParent !== null) y = Math.max(y, el.offsetTop + el.offsetHeight); tb.style.top = y ? (y + 8) + 'px' : ''; }
  function toast(msg, good, at) { toastTop(); const t = h('div', 'toast pb' + (good ? ' good' : ''), msg); $('#toast').appendChild(t);
    if (at) { const b = h('button', 'tshow', 'Показать'); b.onclick = (ev) => { ev.stopPropagation(); showAt(at); t.remove(); }; t.appendChild(b); }   /* событие: камера к месту */
    setTimeout(() => t.remove(), at ? 5500 : 2900); while ($('#toast').children.length > 3) $('#toast').firstChild.remove(); }
  function galleryModal(saving) {
    const w = h('div'); const hd = h('div', 'phead'); hd.appendChild(h('span', '', saving ? 'Сохранить мир' : 'Галерея')); const x = h('button', 'x'); x.appendChild(img(Icons.ui('close'))); x.onclick = hideModal; hd.appendChild(x); w.appendChild(hd);
    const grid = h('div', 'gal pbody'); w.appendChild(grid);
    const fill = () => {
      grid.innerHTML = ''; const slots = store.get('gal', []);
      for (let i = 0; i < 6; i++) {
        const s = slots[i]; const el = h('div', 'gslot pb');
        if (s) { const im = new Image(); im.src = s.thumb; el.appendChild(im); el.appendChild(h('div', 'nm', s.name)); } else { el.appendChild(h('div', 'empty', 'Пусто')); el.appendChild(h('div', 'nm', 'Слот ' + (i + 1))); }
        const acts = h('div', 'acts');
        if (saving) { const b = btn('Сюда', false, 'gold'); b.onclick = () => { saveSlot(i); fill(); }; acts.appendChild(b); }
        else if (s) { const b = btn('Открыть', false, 'gold'); b.onclick = () => { try { pushUndo(); loadPack(s.data); Sim.weather = G.weather = 0; hideModal(); startGame(G.camp, true); toast('Мир загружен', true); } catch (e) { toast('Не удалось открыть'); } }; acts.appendChild(b); }
        if (s) { const d = btn('✕', false, 'red'); d.onclick = () => { const a = store.get('gal', []); a[i] = null; store.set('gal', a); fill(); }; acts.appendChild(d); }
        el.appendChild(acts); grid.appendChild(el);
      }
    };
    fill(); showModal(w);
  }
  /* ---------- сохранения игры целиком: слоты кампании и свободной игры (saves.js) ----------
     В магазине — облако: по три слота в каждом режиме, все бесплатные; вне магазина — память браузера */
  let slotTab = null;
  const SLOT_ERR = { locked: 'Слот закрыт — его нужно открыть', too_big: 'Сохранение слишком большое', rate_limit: 'Слишком часто — подожди минуту', timeout: 'Сервер не ответил, попробуй ещё раз',
    no_space: 'В браузере не хватает места', not_found: 'Сохранения на сервере пока недоступны', empty: 'Слот пуст', bad_save: 'Сохранение повреждено', no_gzip: 'Это устройство не умеет открыть сохранение', offline: 'Покупка работает только в магазине',
    cancel: 'Оплата отменена', pay: 'Оплата не прошла', tg: 'Оплата недоступна' };
  const slotErr = (e) => SLOT_ERR[(e && e.message) || e] || 'Не получилось';
  const whenStr = (t) => { const d = new Date(t), z = (n) => (n < 10 ? '0' : '') + n; return z(d.getDate()) + '.' + z(d.getMonth() + 1) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); };
  function slotMetaNow() {
    const md = SaveKit.mode(), cm = md === 'camp', live = Sim.ents.filter((e) => !e.dying && !e.z && e.name).length, sc = typeof Town !== 'undefined' && Town.socs.find((s) => !s.barb);
    const name = md === 'shel' ? 'Убежище' : cm ? 'Прохождение: ' + Era.LIST[Era.idx].n : sc ? '«' + sc.name + '»' : 'Мой мир';
    const info = md === 'shel' ? 'Год ' + Math.floor(Shelter.year()) + ' · жителей ' + Shelter.dwellers().length + ' · комнат ' + Shelter.st.rooms.length + ' · этажей ' + (Shelter.st.deep + 1) : 'Год ' + Sky.Y.year + ' · жителей ' + live + (cm ? ' · поколение ' + Era.gen : '');
    let thumb = ''; try { thumb = Render.snapshot(96, Math.max(32, Math.round(96 * H / W))).toDataURL('image/jpeg', .72); if (thumb.length > 19000) thumb = ''; } catch (e) { /* без картинки */ }
    return { name, info, thumb };
  }
  function slotsModal(saving) {
    if (typeof SaveKit === 'undefined') return;
    const inGame = title.classList.contains('hide'), cur = SaveKit.mode();
    if (!inGame) saving = false;
    let tab = saving ? cur : (slotTab || cur), L = null, busy = false;
    const w = h('div', 'slotsm'); const hd = h('div', 'phead'); hd.appendChild(h('span', '', 'Сохранения')); const x = h('button', 'x'); x.appendChild(img(Icons.ui('close'))); x.onclick = hideModal; hd.appendChild(x); w.appendChild(hd);
    const tabs = h('div', 'row svtabs'), body = h('div', 'svlist pbody'), note = h('div', 'hint'); w.append(tabs, body, note);
    const say = (t) => { note.textContent = t; };
    const sure = (b, label, f) => () => { if (busy) return; if (!b.dataset.sure) { b.dataset.sure = '1'; b.lastChild.textContent = label; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.lastChild.textContent = b.dataset.t; } }, 3000); return; } f(); };
    function draw() {
      tabs.innerHTML = '';
      for (const m of SaveKit.MODES) { const b = btn(m === 'camp' ? 'Прохождение' : m === 'shel' ? 'Убежище' : 'Свободная игра', tab === m, '', m === 'camp' ? 'flame' : m === 'shel' ? 'home' : 'pencil'); b.onclick = () => { tab = slotTab = m; draw(); }; tabs.appendChild(b); }
      body.innerHTML = '';
      if (!L) { body.appendChild(h('div', 'hint', 'Загружаем список…')); return; }
      for (const s of L.filter((q) => q.mode === tab)) {
        const el = h('div', 'svslot pb' + (s.open ? '' : ' locked'));
        if (s.thumb) { const im = new Image(); im.src = s.thumb; im.className = 'svth'; im.alt = ''; el.appendChild(im); }
        else { const e2 = h('div', 'svth empty'); e2.appendChild(img(Icons.ui(s.open ? 'folder' : 'lock'))); el.appendChild(e2); }
        const auto = s.n === 1, tx = h('div', 'svtx'); tx.appendChild(h('b', '', auto ? SaveKit.AUTO : s.at ? (s.name || 'Слот ' + s.n) : 'Слот ' + s.n));
        tx.appendChild(h('small', '', s.at ? (s.info ? s.info + ' · ' : '') + whenStr(s.at) : auto ? 'Игра сохраняется сюда сама' : s.open ? 'Пусто' : 'Закрыт'));
        el.appendChild(tx);
        const acts = h('div', 'svacts');
        if (!s.open) { const b = btn('Открыть: ' + SaveKit.PRICE, false, 'gold', 'star'); b.title = 'Открыть слот за ' + SaveKit.PRICE + ' звёзд Telegram'; b.onclick = () => buySlot(s); acts.appendChild(b); }
        else {
          if (saving && tab === cur && !auto) { const t = s.at ? 'Заменить' : 'Сохранить', b = btn(t, false, 'gold', 'save'); b.dataset.t = t; b.onclick = s.at ? sure(b, 'Точно?', () => doSave(s)) : () => doSave(s); acts.appendChild(b); }
          if (s.at) {
            const b = btn('Загрузить', false, saving ? '' : 'gold', 'folder'); b.dataset.t = 'Загрузить'; b.onclick = inGame ? sure(b, 'Точно?', () => doLoad(s)) : () => doLoad(s); acts.appendChild(b);
            const d = btn('Удалить', false, 'red', 'trash'); d.dataset.t = 'Удалить'; d.onclick = sure(d, 'Точно?', () => doDel(s)); acts.appendChild(d);
          }
        }
        el.appendChild(acts); body.appendChild(el);
      }
      say((SaveKit.cloud ? 'Сохранения хранятся на сервере магазина — их видно с любого устройства.' : 'Сохранения хранятся в этом браузере.') +
        (saving && tab !== cur ? ' Сюда можно сохранить только ' + (tab === 'camp' ? 'прохождение' : tab === 'shel' ? 'убежище' : 'свободную игру') + '.' : ''));
    }
    function refresh() { SaveKit.list().then((r) => { L = r; busy = false; draw(); }, (e) => { L = []; busy = false; draw(); say('Не удалось получить сохранения: ' + slotErr(e)); }); }
    function doSave(s) {
      if (busy) return; busy = true; say('Сохраняем…');
      SaveKit.put(s.slot, slotMetaNow()).then(() => { toast('Игра сохранена', true); Snd.sfx('ok'); refresh(); }, (e) => { busy = false; say('Не сохранилось: ' + slotErr(e)); Snd.sfx('nope'); });
    }
    function doLoad(s) {
      if (busy) return; busy = true; say('Загружаем…');
      SaveKit.get(s.slot).then((d) => { busy = false; applySave(d); }, (e) => { busy = false; say('Не загрузилось: ' + slotErr(e)); Snd.sfx('nope'); });
    }
    function doDel(s) {
      if (busy) return; busy = true; say('Удаляем…');
      SaveKit.del(s.slot).then(() => { toast('Сохранение удалено'); refresh(); }, (e) => { busy = false; say('Не удалилось: ' + slotErr(e)); });
    }
    function buySlot(s) {
      if (busy) return; busy = true; say('Открываем оплату в Telegram…');
      SaveKit.buy(s.item, 'Слот сохранения ' + (s.mode === 'camp' ? 'прохождения' : s.mode === 'shel' ? 'убежища' : 'свободной игры') + ' №' + s.n).then((r) => {
        busy = false; if (r.ok) { toast('Слот открыт', true); Snd.sfx('ok'); L = null; draw(); refresh(); } else say(slotErr(r.err));
      });
    }
    draw(); showModal(w); refresh();
  }
  /* загрузить сохранённую игру: мир, люди, общества, кампания; режим берётся из сохранения */
  function applySave(d) {
    if (d.shelter && typeof Shelter !== 'undefined') { shApply(d); return; }   /* слот «Убежища» */
    hideModal(); closePanel(); shStop();
    try { SaveKit.restore(d); } catch (e) { toast('Не удалось загрузить: ' + slotErr(e)); return; }
    title.classList.add('hide'); $('#app').classList.remove('intitle');
    G.camp = false; lastMode = d.mode === 'camp' ? 'era' : false;
    if (d.mode !== 'camp') G.real = !!d.real;
    G.weather = Sim.weather; G.wind = Sim.wind | 0; G.wauto = true; undoStack.length = 0; G.paused = false;
    view.z = 1; view.x = 0; view.y = 0; applyView();
    updateHud(); renderBar(); eraChipUpdate(); toast('Игра загружена', true); Snd.sfx('ok');
  }
  function saveSlot(i) {
    try {
      const c = Render.snapshot(192, Math.round(192 * H / W)); const slots = store.get('gal', []);
      const d = new Date(); slots[i] = { name: 'Мир ' + d.getDate() + '.' + (d.getMonth() + 1 < 10 ? '0' : '') + (d.getMonth() + 1) + ' ' + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(), thumb: c.toDataURL('image/png'), data: Sim.pack() };
      for (let k = 0; k < 6; k++) if (!slots[k]) slots[k] = null;
      if (!store.set('gal', slots)) toast('Не хватило места в памяти'); else { toast('Сохранено в галерею', true); Snd.sfx('ok'); }
    } catch (e) { toast('Не удалось сохранить'); }
  }

  /* ---------- ввод и рисование ---------- */
  const ptr = { down: false, x: 0, y: 0, lx: 0, ly: 0, sx: 0, sy: 0, held: 0, type: 'mouse', inside: false };
  function cellOf(e) { const r = field.getBoundingClientRect(); return [Math.max(0, Math.min(W - 1, ((e.clientX - r.left) / r.width * W) | 0)), Math.max(0, Math.min(H - 1, ((e.clientY - r.top) / r.height * H) | 0))]; }
  function showRing(e, keep) {
    if (e) { const r = field.getBoundingClientRect(); ring.style.left = ((e.clientX - r.left) / view.z) + 'px'; ring.style.top = ((e.clientY - r.top) / view.z) + 'px'; }
    const d = ((SEEDS.indexOf(E[G.sel]) >= 0 ? 0 : G.size) * 2 + 1) * cs; ring.style.width = d + 'px'; ring.style.height = d + 'px'; ring.classList.toggle('sq', G.shape === 'sq');
    const show = !isTool(G.sel) || ['ERASE', 'HEAT', 'COLD', 'WIND'].indexOf(G.sel.slice(2)) >= 0;
    ring.style.display = (keep && !ptr.inside) ? 'none' : (show ? 'block' : 'none');
  }
  /* семена всегда ложатся по одному, какой бы ни была кисть: тап — одно семечко, мазок — семечко через каждые несколько клеток, удержание — по семечку в секунду */
  const SEEDS = [E.SEED, E.CONE, E.FSEED]; let sowAt = null;
  function sow(x, y, id, first) {
    if (first) sowAt = null;
    if (sowAt) { if (Math.hypot(x - sowAt.x, y - sowAt.y) < 4 && !(ptr.held > 0 && ptr.held % 30 === 0)) return; }
    const i = y * W + x, t = Sim.A.type[i];
    if (t === AIR || (G.replace && t !== WALL && t !== SKY)) { Sim.put(i, id); sowAt = { x, y }; }
  }
  let noticeAcc = null, aim = null;
  function stamp(x, y, first) {
    const k = G.sel, sq = G.shape === 'sq';
    if (isTool(k)) {
      const t = k.slice(2);
      if (t === 'ERASE') { Sim.paint(x, y, G.size, 0, sq, true, 1); if (typeof Fauna !== 'undefined') Fauna.erase(x, y, G.size); }
      else if (TOOLS[t] && TOOLS[t].fauna) { if (first || ptr.held % 30 === 0) { if (Fauna.spawn(TOOLS[t].fauna, x, y)) { if (first) Snd.sfx('pop'); } else if (first) toast('Зверей в мире уже много'); } }
      else if ((t === 'CHILD' || t === 'HUMAN' || (TOOLS[t] && TOOLS[t].form)) && typeof Era !== 'undefined' && Era.on) { if (first) toast('В прохождении новые люди только рождаются'); }
      else if (t === 'CHILD') { if (first || ptr.held % 36 === 0) Sim.spawnEnt(x, y, false, People.randomForm(), null, { kid: true }); }
      else if (t === 'LIGHTNING') { if (first || ptr.held % 28 === 0) Sim.lightning(x); }
      else if (t === 'METEOR') { if (first || ptr.held % 40 === 0) { const vx = (Math.random() < .5 ? -1 : 1) * (1 + Math.random() * .6), vy = 2; const x0 = x - vx * (y / vy); Sim.meteor(Math.max(3, Math.min(W - 4, x0)), vx > 0 ? 1 : -1, vx); } }
      else if (t === 'BLAST') { if (first || ptr.held % 22 === 0) Sim.blast(x, y, 3 + G.size, .9); }
      else if (t === 'HUMAN' || t === 'ZOMBIE' || TOOLS[t].form) { if (first || ptr.held % 36 === 0) { const f = TOOLS[t].form || People.randomForm(), F = People.FORMS[f]; Sim.spawnEnt(x, y, t === 'ZOMBIE', f, F && F.abil, (f === 'pirate' || f === 'fighter') ? { barb: 1 } : undefined); }   /* пираты и бойцы, поставленные игроком, — пришлые варвары */ }
      else if (t === 'HEAT') Sim.heatArea(x, y, G.size, 90);
      else if (t === 'COLD') Sim.heatArea(x, y, G.size, -90);
      else if (t === 'WIND') { Sim.pushArea(x, y, G.size + 2, ptr.x - ptr.lx, ptr.y - ptr.ly); }
      else if (typeof Arms !== 'undefined' && Arms.KINDS[t]) {
        /* взрывчатка: что бросают и на что целятся — тянут пальцем (aim), остальное ставится нажатием */
        if (Arms.KINDS[t].aim) { if (first) aim = { k: t, x, y }; }
        else if (first || ptr.held % 30 === 0) Arms.spawn(t, x, y);
      }
      return;
    }
    const id = E[k];
    if (SEEDS.indexOf(id) >= 0) { sow(x, y, id, first); return; }
    const solid = KIND[id] === K.SOLID || KIND[id] === K.SPEC;
    const dens = (solid || G.size <= 1) ? 1 : .55;
    Sim.paint(x, y, G.size, id, sq, G.replace, dens);
    /* жители замечают, что рядом вдруг появилось много чего-то */
    if (!noticeAcc || noticeAcc.id !== id || Math.abs(noticeAcc.x - x) > 40) noticeAcc = { x, y, id, n: 0 };
    noticeAcc.n += Math.max(1, Math.round(G.size * G.size * dens)); noticeAcc.x = (noticeAcc.x * 3 + x) / 4; noticeAcc.y = (noticeAcc.y * 3 + y) / 4;
  }
  function strokeLine(x0, y0, x1, y1, fn) {
    const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy)), stepSz = Math.max(1, Math.floor(G.size * .8));
    for (let s = 0; s <= n; s += stepSz) { const t = n ? s / n : 0; fn(Math.round(x0 + dx * t), Math.round(y0 + dy * t)); }
    fn(x1, y1);
  }
  function floodFill(x, y) {
    const A = Sim.A, t = A.type, st = y * W + x; if (t[st] !== AIR) { toast('Заливка работает в пустоте'); return; }
    const id = E[G.sel]; if (id === undefined) return; const q = [st], seen = new Set([st]); let n = 0;
    while (q.length && n < 14000) { const c = q.pop(); if (t[c] !== AIR) continue; Sim.put(c, id); n++; for (const d of [-1, 1, -W, W]) { const m = c + d; if (!seen.has(m) && m > W && m < W * (H - 1) && t[m] === AIR) { seen.add(m); q.push(m); } } }
  }
  function previewShape(x0, y0, x1, y1) {
    fxc.clearRect(0, 0, W, H); fxc.fillStyle = 'rgba(255,255,255,.55)';
    if (G.mode === 'line') strokeLine(x0, y0, x1, y1, (x, y) => fxc.fillRect(x - G.size, y - G.size, G.size * 2 + 1, G.size * 2 + 1));
    else fxc.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + 1, Math.abs(y1 - y0) + 1);
  }
  function commitShape(x0, y0, x1, y1) {
    fxc.clearRect(0, 0, W, H);
    if (G.mode === 'line') strokeLine(x0, y0, x1, y1, (x, y) => stamp(x, y, true));
    else { const id = isTool(G.sel) ? 0 : E[G.sel]; for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) { if (x < 1 || x >= W - 1 || y < 1 || y >= H - 1) continue; const i = y * W + x, cur = Sim.A.type[i]; if (G.sel === 't:ERASE') { if (cur !== SKY) Sim.put(i, 0); } else if (id && (cur === AIR || G.replace)) Sim.put(i, id); } }
  }
  const { AIR, WALL, SKY } = E;
  /* кнопки приближения для режима «Рука» */
  const zoomCtl = h('div', 'zoomctl'); zoomCtl.style.display = 'none'; stage.appendChild(zoomCtl);
  G.panMode = true; zoomCtl.style.display = 'flex';   /* на старте в руке «Рука», а не материал */
  [['+', 1.4], ['−', 1 / 1.4], ['⟲', 0]].forEach(([t, k]) => { const b = h('button', 'pbtn sq', t); b.onclick = () => { if (followId != null) setFollow(null); if (k) zoomBtn(k); else { view.z = 1; view.x = 0; view.y = 0; applyView(); } Snd.sfx('tap'); }; zoomCtl.appendChild(b); });
  field.addEventListener('pointerdown', (e) => {
    if (title.classList.contains('hide') === false) return;
    if (e.pointerType === 'touch') { tp.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (tp.size === 2) { ptr.down = false; panning = null; if (lp) { clearTimeout(lpT); lp = null; } fxc.clearRect(0, 0, W, H); if (followId != null) setFollow(null); pinch = pinchState(); try { field.setPointerCapture(e.pointerId); } catch (er) { }; e.preventDefault(); return; } }
    if (typeof Shelter !== 'undefined' && Shelter.on) shPopClose();
    if (shTb.tool && e.button !== 2 && typeof Shelter !== 'undefined' && Shelter.on) { const [x, y] = cellOf(e); shMatOpen(false); if (G.paused && shTb.tool === 'dig') toast('Пауза: бур стоит, пока мир на паузе'); const p0 = shTb.paint = { x, y, id: e.pointerId, sx: e.clientX, sy: e.clientY, go: shTb.tool !== 'dig' }; shTb.poor = 0; if (shTb.tool === 'dig') p0.tm = setTimeout(() => { if (shTb.paint === p0 && !p0.go) { p0.go = 1; shDrillGo(p0, p0.x, p0.y); } }, 170); else shMark(x, y); try { field.setPointerCapture(e.pointerId); } catch (er) { }; shRing(e); e.preventDefault(); return; }   /* кисть убежища */
    /* «Рука»: только сдвиг и приближение; короткое нажатие на человечка — его карточка, ничего не ставится */
    if (G.panMode && e.button !== 2) { if (followId != null) setFollow(null); panning = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, who: personAt(e, true) }; try { field.setPointerCapture(e.pointerId); } catch (er) { }; e.preventDefault(); return; }
    /* инструмент «Люди» и нажали прямо на человечка: короткое нажатие ставит нового, долгое (полсекунды) открывает карточку */
    if (e.button !== 2 && personTool()) { const who = personAt(e); if (who) { const [cx0, cy0] = cellOf(e); lp = { x: cx0, y: cy0, cx: e.clientX, cy: e.clientY, who }; clearTimeout(lpT); lpT = setTimeout(() => { if (lp) { const o = lp.who; lp = null; Snd.sfx('pop'); openPerson(o); } }, 480); e.preventDefault(); return; } }
    if (e.button === 2 || e.button === 1 || G.panMode) { if (followId != null) setFollow(null); panning = { x: e.clientX, y: e.clientY }; try { field.setPointerCapture(e.pointerId); } catch (er) { }; e.preventDefault(); return; }
    Snd.init(); Snd.resume(); try { field.setPointerCapture(e.pointerId); } catch (er) { }; const [x, y] = cellOf(e);
    ptr.down = true; ptr.type = e.pointerType; ptr.x = ptr.lx = ptr.sx = x; ptr.y = ptr.ly = ptr.sy = y; ptr.held = 0; ptr.inside = true;
    if (openedPanel) closePanel();
    pushUndo();
    const shape = (G.mode === 'line' || G.mode === 'rect') && !isTool(G.sel) || (G.mode === 'line' || G.mode === 'rect') && G.sel === 't:ERASE';
    if (G.mode === 'fill' && !isTool(G.sel)) floodFill(x, y); else if (!shape) stamp(x, y, true);
    showRing(e); e.preventDefault();
  });
  field.addEventListener('pointermove', (e) => {
    if (tp.has(e.pointerId)) { tp.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch && tp.size >= 2) { const n = pinchState(); view.x += n.cx - pinch.cx; view.y += n.cy - pinch.cy; zoomAt(n.cx, n.cy, n.d / pinch.d, true); applyView(); pinch = n; return; } if (tp.size >= 2) return; }   /* два пальца: только щипок */
    if (shTb.paint && shTb.paint.id === e.pointerId) { const [x, y] = cellOf(e), p = shTb.paint; if (shTb.tool === 'dig') { if (!p.go && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 6) p.go = 1; p.x = x; p.y = y; shDrillGo(p, x, y); } else strokeLine(p.x, p.y, x, y, shMark); p.x = x; p.y = y; shRing(e); return; }
    if (panning) { if (panning.id != null && panning.id !== e.pointerId) return; view.x += e.clientX - panning.x; view.y += e.clientY - panning.y; panning.x = e.clientX; panning.y = e.clientY; applyView(); return; }
    const [x, y] = cellOf(e); ptr.inside = true; ptr.lx = ptr.x; ptr.ly = ptr.y; ptr.x = x; ptr.y = y;
    if (e.pointerType === 'mouse' || ptr.down) showRing(e);
    if (ptr.down && aim) { fxc.clearRect(0, 0, W, H); Arms.preview(fxc, aim.k, aim.x, aim.y, x, y); return; }
    if (ptr.down) {
      if (G.mode === 'line' || G.mode === 'rect') { if (!isTool(G.sel) || G.sel === 't:ERASE') previewShape(ptr.sx, ptr.sy, x, y); }
      else if (G.mode === 'brush' || isTool(G.sel)) { if (!isTool(G.sel) || ['ERASE', 'HEAT', 'COLD'].indexOf(G.sel.slice(2)) >= 0) strokeLine(ptr.lx, ptr.ly, x, y, (a, b) => stamp(a, b, false)); }
    }
  });
  const endStroke = (e) => {
    const wasPinch = !!pinch && tp.has(e.pointerId); tp.delete(e.pointerId); if (tp.size < 2) pinch = null;
    if (shTb.paint) { const p = shTb.paint; clearTimeout(p.tm); if (shTb.tool === 'dig' && !p.go && typeof Shelter !== 'undefined' && Shelter.on) { shTb.paint = null; if (shTap(e, personAt(e, true), 'drill')) Snd.sfx('pop'); return; } if (typeof Shelter !== 'undefined') Shelter.drillOff(); shTb.paint = null; shToolsDraw(); if (e.pointerType !== 'mouse') ring.style.display = 'none'; return; }
    if (wasPinch) { if (tp.size === 1) { const [id, p] = [...tp.entries()][0]; panning = { x: p.x, y: p.y, id }; } return; }   /* конец щипка: ничего не рисуем и не открываем */
    if (panning && e.button !== undefined) { const p = panning; panning = null; const tap = p.sx != null && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 8; if (tap && typeof Shelter !== 'undefined' && Shelter.on && shTap(e, p.who, 'hand')) { Snd.sfx('pop'); return; } if (tap && p.who && typeof Pilot !== 'undefined' && Pilot.on()) { Snd.sfx('pop'); pilotTap(e, p.who); return; } if (p.who && tap) { Snd.sfx('pop'); openPerson(p.who); } if (G.panMode) return; }
    /* короткое нажатие на человечка инструментом «Люди» — просто ставим нового */
    if (lp) { clearTimeout(lpT); const q = lp; lp = null; if (openedPanel) closePanel(); pushUndo(); stamp(q.x, q.y, true); return; }
    if (!ptr.down) return; ptr.down = false;
    if (aim) {   /* бросок или пуск по протянутому отрезку */
      const [x, y] = cellOf(e), a = aim; aim = null; fxc.clearRect(0, 0, W, H);
      if (a.k === 'ROCKET') { if (Math.hypot(x - a.x, y - a.y) < 3) Arms.spawn('ROCKET', x, y); else Arms.spawn('ROCKET', a.x, a.y, 0, 0, x, y); }
      else { const [vx, vy] = Arms.throwVel(a.x, a.y, x, y); Arms.spawn(a.k, a.x, a.y, vx, vy); }
      if (e.pointerType !== 'mouse') ring.style.display = 'none';
      return;
    }
    if ((G.mode === 'line' || G.mode === 'rect') && (!isTool(G.sel) || G.sel === 't:ERASE')) { const [x, y] = cellOf(e); commitShape(ptr.sx, ptr.sy, x, y); }
    if (e.pointerType !== 'mouse') ring.style.display = 'none';
  };
  field.addEventListener('pointerup', endStroke); field.addEventListener('pointercancel', endStroke);
  field.addEventListener('pointerleave', () => { ptr.inside = false; if (!ptr.down) ring.style.display = 'none'; });
  field.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- заставка ---------- */
  const title = $('#title');
  const TIPS = ['Хочешь построить мир? Начни с песка и воды, а потом посади семя у берега — вырастет дерево.', 'Земля и вода дают грязь, а там, где грязь и солнце, скоро зазеленеет жизнь.', 'Поджигай осторожно: огонь любит деревья и сухую траву, а ветер разносит искры.', 'Молния плавит песок в стекло. Устрой грозу над пляжем и посмотри, что выйдет!', 'Поставь пару жителей: они сами построят дома, заведут семьи и напишут летопись.', 'Соль топит лёд, а лава превращает воду в камень. Пробуй смешивать всё подряд!'];
  /* заставка по присланному макету: фон-пейзаж (свой для телефона и для широкого экрана), логотип, волшебник с советом,
     окно в золотой рамке с кнопками. Без MNA (не собран menuassets.js) — старый вид из атласа */
  /* надпись на кнопке заставки не влезает (длинное слово на узком телефоне) — шрифт уменьшается ровно настолько, чтобы влезла между значком и краем */
  function fitTitleBtns() {
    for (const b of title.querySelectorAll('.mbtn')) {
      const sp = b.querySelector('span'), im = b.querySelector('img'); if (!sp || !sp.firstChild) continue;
      b.style.fontSize = ''; const rg = document.createRange(); rg.selectNodeContents(sp.firstChild);
      const tw = rg.getBoundingClientRect().width, br = b.getBoundingClientRect(), bw = parseFloat(getComputedStyle(b).borderRightWidth) || 0;
      const room = br.right - bw - (im ? im.getBoundingClientRect().right : br.left) - 22;
      if (tw > room && room > 20) b.style.fontSize = (parseFloat(getComputedStyle(b).fontSize) * room / tw).toFixed(1) + 'px';
    }
  }
  window.addEventListener('resize', () => { if (!title.classList.contains('hide')) fitTitleBtns(); });
  function buildTitle() {
    title.innerHTML = '';
    const M = typeof MNA !== 'undefined' ? MNA : null;
    title.classList.toggle('mnew', !!M);
    if (!M) { const art = (typeof BGA !== 'undefined') && (BGA[['plains_spring', 'plains', 'plains_autumn', 'plains_winter'][Sky.Y.season]] || BGA.plains); if (art) title.style.setProperty('--tbg', 'url(' + art + ')'); }
    const mimg = (k, cls) => { const i = document.createElement('img'); i.src = M[k]; i.alt = ''; i.draggable = false; if (cls) i.className = cls; return i; };
    const bgl = h('div', 'tbg'); for (let q = 0; q < 9; q++) { const l = h('i', 'leaf'); l.style.left = (5 + q * 11 + Math.random() * 6) + '%'; l.style.animationDelay = (-Math.random() * 14).toFixed(1) + 's'; l.style.animationDuration = (10 + Math.random() * 8).toFixed(1) + 's'; bgl.appendChild(l); }
    const top = h('div', 'tlogo');
    if (M) top.appendChild(mimg('logo'));
    else { const logo = h('div', 'logo'); logo.innerHTML = '<span class="o">PIXXELIA</span><span class="f">PIXXELIA</span>'; top.append(logo, h('div', 'sub', 'песочница миров')); top.style.textAlign = 'center'; }
    const hero = h('div'); hero.id = 'hero'; const bub = h('div', 'bubble'); bub.id = 'tbubble';
    if (M) { bub.appendChild(h('b', '', 'Совет:')); bub.appendChild(document.createTextNode(TIPS[(Math.random() * TIPS.length) | 0])); hero.append(bub, mimg('wizard', 'wiz')); }
    else {
      bub.textContent = TIPS[(Math.random() * TIPS.length) | 0];
      const cv = document.createElement('canvas'); cv.width = 32; cv.height = 24; const c = cv.getContext('2d');
      const cloud = ['...........wwww...........', '.....wwww.wWWWWw.wwww.....', '...wwWWWWwwWWWWWWwWWWWww..', '.wwWWWWWWWWWWWWWWWWWWWWWw.', 'wWWWWWWWWWWWWWWWWWWWWWWWWw', '.wwwwwwwwwwwwwwwwwwwwwwww.'];
      for (let y = 0; y < cloud.length; y++) for (let x = 0; x < cloud[y].length; x++) { const ch = cloud[y][x]; if (ch === '.') continue; c.fillStyle = ch === 'w' ? '#ffffff' : '#c4d6ff'; c.fillRect(x + 3, y + 14, 1, 1); }
      const sg = new Image(); sg.onload = () => { c.imageSmoothingEnabled = false; c.drawImage(sg, 10, 1, 12, 12); }; sg.src = Icons.ui('sage');
      hero.append(bub, cv);
    }
    const menu = h('div', M ? 'tmenu mframe' : 'menu');
    const mb = (txt, ic, mic, sm, f, cls) => {
      const b = h('button', M ? 'mbtn ' + (cls === 'gold' ? 'go' : '') : 'btn pb ' + (cls || ''));
      if (M && mic && mic.startsWith('el:')) { const i = img(iconOf(mic.slice(3))); i.style.imageRendering = 'pixelated'; b.appendChild(i); } else b.appendChild(M && mic ? mimg(mic) : img(Icons.ui(ic)));   /* el: — значок материала игры */
      const t = h('span', '', txt); if (sm) t.appendChild(h('small', '', sm)); b.appendChild(t);
      b.onclick = () => { Snd.init(); Snd.resume(); Snd.sfx('tap'); f(); }; menu.appendChild(b);
    };
    mb('Прохождение', 'flame', 'i_sword', M ? '' : 'от пещеры до города', () => startCampaign(), 'gold');
    if (typeof Shelter !== 'undefined') mb('Убежище', 'home', 'el:METAL', M ? '' : 'бункер под пустошью', () => shMenu());
    mb(M ? 'Песочница' : 'Свободный режим', 'pencil', 'el:EARTH', '', () => startGame(false));
    if (typeof SaveKit !== 'undefined') mb(M ? 'Загрузить' : 'Сохранения', 'folder', 'i_chest', M ? '' : 'продолжить игру', () => slotsModal(false));
    if (M) { mb('Настройки', 'gear', 'i_gear', '', () => titleModal('Настройки', pSettings)); mb('Обучение', 'book', 'i_book', '', () => titleModal('Обучение', pHelp)); }
    const tb = h('div', 'tbar'); const snd = h('button', 'mini pb'); const sIc = img(Icons.ui(G.sound ? 'sound' : 'mute')); snd.appendChild(sIc);
    snd.title = 'Звук'; snd.setAttribute('aria-label', 'Звук');
    snd.onclick = () => { G.sound = !G.sound; Snd.on = G.sound; sIc.src = Icons.ui(G.sound ? 'sound' : 'mute'); saveSet(); Snd.init(); };
    tb.appendChild(snd);
    if (M) { menu.appendChild(tb); title.append(bgl, top, hero, menu); }
    if (M) { setTimeout(fitTitleBtns, 0); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitleBtns); }
    else { const bottom = h('div'); bottom.style.cssText = 'display:flex;flex-direction:column;align-items:center'; bottom.append(menu, tb); title.append(top, hero, bottom); }
  }
  /* окно поверх заставки: заголовок с крестиком и содержимое */
  function titleModal(name, fill) {
    const w = h('div'); const hd = h('div', 'phead'); hd.appendChild(h('span', '', name)); const x = h('button', 'x'); x.appendChild(img(Icons.ui('close'))); x.onclick = hideModal; hd.appendChild(x);
    const body = h('div', 'pbody'); fill(body); w.append(hd, body); showModal(w);
  }
  /* обучение: коротко, как играть, со значками интерфейса */
  function pHelp(body) {
    const L = [['hand', 'Рука', 'Двигай мир пальцем, щипком или колесом мыши приближай. На старте включена она.'],
      ['pencil', 'Предмет', 'Нажми на ячейку слева вверху: выбери материал, растение, животное или жителя и рисуй прямо в мире.'],
      ['eraser', 'Ластик', 'Стирает всё под кистью. Нажми на ячейку предмета — и снова рисуешь.'],
      ['pause', 'Пауза', 'Останавливает мир и открывает меню: новый мир, сохранения, настройки.'],
      ['sage', 'Жители', 'Люди живут сами: строят дома, женятся, ссорятся. Их летопись — в окне «Жители».'],
      ['flame', 'Прохождение', 'От пещеры до города: цели дня, открытия, новые эпохи. В песочнице всё открыто сразу.']];
    for (const [ic, t, d] of L) { const r = h('div', 'goal pb'); r.appendChild(img(Icons.ui(ic))); const tx = h('div'); tx.appendChild(h('b', '', t)); tx.appendChild(h('div', '', d)); r.appendChild(tx); body.appendChild(r); }
  }
  let titleTimer = 0;
  function showTitle() { shSave(); autoSlot(true); buildTitle(); title.classList.remove('hide'); $('#app').classList.add('intitle'); autosave(); }
  /* игра всегда начинается с пустой карты; из главного меню в тот же режим возвращаемся в тот же мир, смена режима начинает с пустоты */
  let lastMode = null;
  function startGame(camp, keepWorld) {
    if (typeof Era !== 'undefined' && Era.on) { Era.stop(); Sim.realism = !!G.real; }
    G.camp = !!camp; title.classList.add('hide'); $('#app').classList.remove('intitle'); hideModal();
    if (!keepWorld && lastMode !== !!camp) { newWorld('void'); undoStack.length = 0; }
    lastMode = !!camp;
    if (camp && !prog.unlocked) prog.unlocked = ['EARTH', 'WATER', 'STONE'];
    if (camp && prog.unlocked.indexOf(G.sel) < 0 && !isTool(G.sel)) select(prog.unlocked[1] || 'WATER', true);
    updateHud(); renderBar(); closePanel();
    if (camp && !prog.finished) setTimeout(() => openPanel('goals', true), 500);
  }
  function autosave() {
    if (title && !title.classList.contains('hide') && !G.dirty) { /* заставка: сохраняем как есть */ }
    try { saveSet(); } catch (e) { }
  }
  /* автосохранение последней игры в слот 1 своего режима: раз в 1,5 мин, при сворачивании и при выходе в главное меню.
     Если в слоте 1 лежит старое ручное сохранение — сначала переносится в свободный слот 2–3 (нет свободного — не трогаем) */
  let autoBusy = false, autoLast = 0; const autoChecked = {};
  async function autoSlot(force) {
    if (typeof SaveKit === 'undefined' || autoBusy || !title.classList.contains('hide') || (typeof Shelter !== 'undefined' && Shelter.on && (Shelter.st.over || Shelter.st.won))) return;   /* «Убежище» — в свои слоты shel1–3 */
    if (!force && performance.now() - autoLast < 90000) return;
    autoBusy = true; autoLast = performance.now();
    try {
      const m = SaveKit.mode(), slot = m + '1';
      if (!autoChecked[m]) {
        const L = await SaveKit.list(), s1 = L.find((q) => q.slot === slot);
        if (s1 && !s1.open) return;
        if (s1 && s1.at && s1.name !== SaveKit.AUTO) { const free = L.find((q) => q.mode === m && q.n > 1 && q.open && !q.at); if (!free) return; await SaveKit.copy(slot, free.slot, s1); }
        autoChecked[m] = true;
      }
      const meta = slotMetaNow(); meta.info = meta.name + ' · ' + meta.info; meta.name = SaveKit.AUTO;
      await SaveKit.put(slot, meta);
    } catch (e) { /* не вышло — попробуем в следующий раз */ } finally { autoBusy = false; }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { autosave(); autoSlot(true); } });
  setInterval(() => { if (!document.hidden && title.classList.contains('hide')) { autosave(); autoSlot(false); } }, 20000);

  /* ---------- главный цикл ---------- */
  let last = performance.now(), acc = 0, frameN = 0, dtS = 1000 / 60;
  Sim.sfx = (n, v) => Snd.sfx(n, v);
  function loop(now) {
    requestAnimationFrame(loop);
    const raw = now - last, dt = Math.min(100, raw); last = now; clockUpdate();
    /* ровный шаг: время кадра сглаживается (иначе на ×5 за кадр выходит то 4, то 6 шагов — рывки); шаги мира — пока укладываются в 12 мс,
       небо идёт ровно столько, сколько прошёл мир (на слабом устройстве ускорение мягко проседает, но не дёргается) */
    dtS += (dt - dtS) * .12; const stepMs = 1000 / 60; let n = 0;
    if (!G.paused) { acc += dtS * G.speed; const t0 = performance.now(), maxN = G.speed > 1 ? 7 : 3;
      while (acc >= stepMs && n < maxN && (n === 0 || performance.now() - t0 < 12)) { Sim.step(); acc -= stepMs; n++; }
      if (acc > stepMs * 2) acc = stepMs * .5; Sky.advance(n * stepMs); autoWeather(dt); }
    if (ptr.down && !G.paused || (ptr.down && G.paused)) { ptr.held++; if (G.mode === 'brush' || isTool(G.sel)) { if (G.sel !== 't:WIND' && !(isTool(G.sel) && G.sel.slice(2) === 'METEOR' && ptr.held % 40)) stamp(ptr.x, ptr.y, false); } }
    followStep(); if (frameN % 3 === 0) markStep(); if (frameN % 20 === 7) offStep();
    Render.draw(Sim);
    const sh = Sim.shake; { const t = sh > .3 ? 'translate(' + ((Math.random() - .5) * sh * cs * .5).toFixed(1) + 'px,' + ((Math.random() - .5) * sh * cs * .5).toFixed(1) + 'px)' : ''; if (t !== shakeT) { shakeT = t; applyView(); } }
    $('#flash').style.opacity = Math.max(Sim.bolts.length ? Math.max.apply(null, Sim.bolts.map((b) => b.ttl)) / 8 * .22 : 0, typeof Arms !== 'undefined' ? Math.min(.95, Arms.flash / 40 * 1.1) : 0).toFixed(2);
    frameN++;
    if (frameN % 30 === 0) Snd.music(title.classList.contains('hide') ? 'any' : null);   /* в игре — все треки вперемешку, днём и ночью; на заставке тихо */
    if (frameN % 6 === 0) { Snd.update(Sim.act, Sim.weather); Sim.act.p = Sim.act.l = Sim.act.f = 0; }
    Sim.tod = Sky.time;
    if (cardEnt) { if (Sim.ents.indexOf(cardEnt) < 0) closeCard(); else { if (frameN % 6 === 0) cardText(); placeCard(); } }
    if (frameN % 45 === 0) checkGoals();
    if (frameN % 30 === 0) { pvTick(); tickerTick(); }
    if (frameN % 20 === 0 && noticeAcc && !ptr.down) { if (noticeAcc.n > 24 && Life.notice) Life.notice(noticeAcc.x, noticeAcc.y, noticeAcc.n, noticeAcc.id); noticeAcc = null; }
    if (frameN % 20 === 0) seasonTick();
    if (frameN % 20 === 0 && openedPanel === 'weather' && timeUI && !timeUI.drag) timeUI.showT();
    if (!title.classList.contains('hide')) { titleTimer++; if (titleTimer % 420 === 200) Sim.lightning(Math.floor(W * (.15 + Math.random() * .7))); }
  }
  let rzT = 0; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => layout(false), 220); });
  /* сцена поменяла размер (полки заполнились, повернули телефон, появилась адресная строка) — мир пересчитывается, чтобы целиком помещаться */
  if (window.ResizeObserver) { let lastSz = ''; new ResizeObserver(() => { const k = stage.clientWidth + 'x' + stage.clientHeight; if (k === lastSz) return; lastSz = k; clearTimeout(rzT); rzT = setTimeout(() => layout(false), 150); }).observe(stage); }
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') { G.paused = !G.paused; updateHud(); e.preventDefault(); }
    else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) undo();
    else if (e.key === '[') { G.size = Math.max(1, G.size - 1); showRing(null); }
    else if (e.key === ']') { G.size = Math.min(14, G.size + 1); showRing(null); }
    else if (e.key === 'e') toggleErase();
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's', 'ф', 'в', 'ц', 'ы'].includes(e.key) && !e.ctrlKey && !e.metaKey) {
      const st = 60, k = e.key; if (followId != null) setFollow(null);
      if (k === 'ArrowLeft' || k === 'a' || k === 'ф') view.x += st; else if (k === 'ArrowRight' || k === 'd' || k === 'в') view.x -= st; else if (k === 'ArrowUp' || k === 'w' || k === 'ц') view.y += st; else view.y -= st;
      applyView(); e.preventDefault();
    }
    else if (e.key === '+' || e.key === '=') zoomBtn(1.25);
    else if (e.key === '-' || e.key === '_') zoomBtn(1 / 1.25);
    else if (e.key === '0') { view.z = 1; view.x = 0; view.y = 0; applyView(); }
  });

  /* ---------- старт ---------- */
  /* ветка с осенними листьями для углов панелей (раньше — зелёная лоза из Icons.vine) */
  document.documentElement.style.setProperty('--vine', 'url(' + ((UIA.deco && UIA.deco.branch) || Icons.vine()) + ')');
  /* детали из атласа интерфейса (scripts/build_pixelia_ui.py: ui_parts): лента заголовка, уголки, крестик, стрелки, ромб ползунка */
  { const ds = document.documentElement.style, P = UIA.part || {}; for (const k in P) ds.setProperty('--p-' + k, 'url(' + P[k] + ')'); }
  if (typeof MNA !== 'undefined') { const ds = document.documentElement.style; for (const k in MNA) ds.setProperty('--m-' + k, 'url(' + MNA[k] + ')'); document.documentElement.classList.add('mui'); }   /* рамки и кнопки нового дизайна (menuassets.js) */
  stage.style.backgroundImage = 'url(' + rockTile() + ')'; stage.style.backgroundSize = '144px 144px'; stage.style.imageRendering = 'pixelated';
  Snd.on = G.sound;
  /* звук события по настроению: радость, горе, тревога или просто новость */
  /* звук заметки: мелодия — только у больших событий (радость, смерть, опасность), драма — тихие тона вниз, остальное — мягкий звон;
     мелодии не чаще раза в 45 с, короткие звуки — не чаще раза в 6 с (иначе в людном мире звенит без конца) */
  const JOY = /поженил|[Рр]одил|близнец|Рекорд|Новый год|Карнавал|спас|Цель эпохи|цели эпохи/, SAD = /погиб|пал[а]? в бою|Не стало|умер|умерл|убит|случайно убил/,
    DANGER = /Война|напал|варвар|Пожар|комет|переворот/, DRAMA = /ушёл от|ушла от|застал|рушится|Засуха:|Болезнь:|ссор/;
  let lastJingle = -1e9, lastBlip = -1e9;
  const noteSound = (t) => {
    const mood = JOY.test(t) ? 'joy' : SAD.test(t) ? 'sad' : DANGER.test(t) ? 'alarm' : null, now = performance.now();
    if (mood && now - lastJingle > 45000) { lastJingle = now; lastBlip = now; Snd.jingle(mood); return; }
    if (now - lastBlip < 6000) return; lastBlip = now;
    Snd.sfx(mood === 'joy' ? 'chime' : mood || DRAMA.test(t) ? 'hmm' : 'note');
  };
  if (typeof Town !== 'undefined') Town.onNote = (t, at) => { if (title.classList.contains('hide') && !G.quiet) { toast(t, false, at); noteSound(t); } };
  /* «Показать»: следить за человеком из события, а если его нет — приблизить место */
  function showAt(at) { if (at.id != null && Life.byId(at.id) && !Life.byId(at.id).dying) { setFollow(at.id); return; } if (at.x == null) return; setFollow(null); view.z = Math.max(view.z, 2.2); view.x = -((at.x / W - .5) * W * cs) * view.z; view.y = -(((at.y || H / 2) / H - .5) * H * cs) * view.z; applyView(); }
  Sky.set({ time: G.time, auto: G.tcycle, lock: G.biome, slen: G.slen, day: G.sday, dsec: G.dsec });
  layout(true); newWorld('void'); seasonTick();
  if (!exists(G.sel)) G.sel = 'WATER';
  Sim.realism = !!G.real;   /* режим мира из настроек */
  renderBar(); updateHud(); buildTitle(); $('#app').classList.add('intitle'); fixK(document.body);
  if (window.Telegram && Telegram.WebApp) { try { Telegram.WebApp.ready(); Telegram.WebApp.expand(); } catch (e) { } }
  requestAnimationFrame(loop);
  window.Pixelia = { G, Sim, Render, Sky, People, select, openPanel, startGame, toast, prog, checkGoals, layout, DAYS };
})();
