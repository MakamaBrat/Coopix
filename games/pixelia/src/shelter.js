'use strict';
/* ПИКСЕЛИЯ — режим «Убежище»: подземный бункер под пустошью. Цель — продержаться 700 лет, пока не уйдёт радиация.
   Время: год убежища = год жизни в игре (life.js: AGE_STEP) — 30 с; жители стареют, находят пару, рожают детей, умирают от старости.
   Наверху — пустошь (фон art/wasteland.webp): руины, остовы машин, бочки с отходами, мёртвые деревья, радиовышка; дальше от люка —
   аномалии («Воронка», «Пекло», «Разрядник»), у которых после выброса появляются находки, и тайники с припасами. Туда ходят только
   под управлением игрока (гайка разряжает аномалию) или в вылазку. Сами жители собирают железо лишь у люка.
   Беды: налёты старых бомбардировщиков-автоматов (arms.js: ABOMB; выдыхаются к шестому веку), радиационные выбросы (реже по мере
   спада радиации), мутанты по ночам, дикие роботы. Торговец приходит к люку (чаще, если починить радиовышку). События с выбором (cb.ask).
   Внизу игрок строит комнаты сразу, за детали (пол и свод — металл); жители работают, чинят и убирают завалы.
   Геометрия (клетки мира): колодец с лестницей — столбец wx от поверхности вниз, сверху люк (металл). Этажи — под толщей COVER,
   у каждого ряд комнат вправо от колодца (слот k): внутри RW×IH, пол и свод — металл, между комнатами проём в стене. */
const Shelter = (function () {
  const RW = 28, IH = 14, FH = 18, COVER = 16, CLIMB = .3, YEAR = 1800, WIN = 700;
  const TYPES = {
    dorm: { n: 'Жилой отсек', cost: 15, ic: 'i_dorm', hint: 'Четыре кровати: место для новых жителей и детей. Ночью здесь спят.' },
    power: { n: 'Генератор', cost: 20, ic: 'i_power', res: 'power', out: .55, hint: 'Даёт энергию. Без неё комнаты работают вполсилы и гаснет свет.' },
    water: { n: 'Водоочистка', cost: 20, ic: 'i_water', res: 'water', out: .5, hint: 'Чистит воду. Без воды жители слабеют.' },
    food: { n: 'Теплица', cost: 20, ic: 'i_food', res: 'food', out: .45, hint: 'Растит еду под лампами. Без еды жители слабеют.' },
    shop: { n: 'Мастерская', cost: 30, ic: 'i_shop', res: 'parts', out: .1, hint: 'Делает детали из хлама. Здесь куют оружие и броню жителям и собирают роботов.' },
    med: { n: 'Лазарет', cost: 30, ic: 'i_med', hint: 'Раненые лечатся здесь быстро. Работник-врач лечит ещё быстрее.' },
    store: { n: 'Склад', cost: 15, ic: 'i_store', hint: 'Больше места для запасов: +60 каждого.' }
  };
  const RES = { power: 'Энергия', water: 'Вода', food: 'Еда', parts: 'Детали' };
  const UP_COST = [0, 25, 50], ARM_COST = 15, WELL_COST = 10, ROBOT_COST = 40, TOWER_COST = 25;
  /* материалы кисти «Строить»: цена за клетку, прочность (sim: HARD — сколько волны держит клетка). Грунт — из вырытого, сыплется */
  const MATS = {
    earth: { n: 'Грунт', el: 'EARTH', cost: 0, soil: 1, str: 1, hint: 'из вырытого; сыплется, гасит взрыв толщей' },
    wood: { n: 'Дерево', el: 'WOOD', cost: .05, str: 2, hint: 'дёшево, но горит' },
    stone: { n: 'Камень', el: 'STONE', cost: .1, str: 3, hint: 'крепко и недорого' },
    metal: { n: 'Металл', el: 'METAL', cost: .25, str: 4, hint: 'держит бомбы и снаряды' },
    armor: { n: 'Броня', el: 'WALL', cost: 1, str: 5, hint: 'почти не пробить' }
  };
  const SOIL_CAP = 3000, GUN_COST = 30, GUN_MAX = 3, GUN_R = 150, GUN_GR = 75;   /* GUN_GR — по земле: мутанты и роботы у люка */   /* самолёты летят у верха неба — до них ~100 клеток */
  const GEAR = { w: ['Кулаки', 'Труба', 'Самострел', 'Винтовка'], a: ['Тряпьё', 'Кожанка', 'Бронежилет', 'Защитный костюм'] }, GEAR_COST = [0, 15, 30, 50];
  /* находки у аномалий: что дают, если пустить в дело, и почём их берёт торговец */
  const ART = {
    ember: { n: 'Уголёк', c: '#ff8a30', hint: 'Тёплый камень из «Пекла»: +50 энергии', sell: 35 },
    dew: { n: 'Росинка', c: '#60d8ff', hint: 'Холодная капля из «Воронки»: +50 воды', sell: 35 },
    core: { n: 'Ядрышко', c: '#c890ff', hint: 'Тяжёлый шарик из «Разрядника»: +25 деталей', sell: 40 },
    sap: { n: 'Живица', c: '#7aff7a', hint: 'Редкая смола: лечит всех жителей', sell: 60 }
  };
  /* спрайты (shelterassets.js): картинка грузится один раз; пока не готова — рисуется по-старому */
  const SPR = {}; function spr(k) { let i = SPR[k]; if (!i && typeof SHA !== 'undefined' && SHA[k]) { i = SPR[k] = new Image(); i.src = SHA[k]; } return i && i.complete && i.naturalWidth ? i : null; }
  /* клады в породе: слабый силуэт виден сквозь землю — добурись до него своими ходами, и он твой */
  const LOOT = { crate: { n: 'Ящик со старого склада', s: 'cache' }, art: { n: 'Артефакт в породе', s: 'art2' }, bot: { n: 'Старый робот', s: 'bot_ally' }, cell: { n: 'Батарея', s: 'loot_bat' }, plate: { n: 'Броневая плита', s: 'loot_plate' } };
  /* улучшения бура: мощность (быстрее, на пределе берёт и самое твёрдое), размер головки, охлаждение */
  const DRL = { pow: { n: 'Мощность бура', h: ['быстрее грызёт породу', 'ещё быстрее', 'берёт даже самое твёрдое'] }, size: { n: 'Размер головки', h: ['дыра шире на клетку', 'ещё шире', 'огромная головка'] }, cool: { n: 'Охлаждение', h: ['греется меньше', 'ещё меньше', 'почти не греется, меньше энергии'] } }, DRL_COST = [35, 70, 120];
  function drillUp(k) { const D = st.drl, lv = D[k] | 0; if (lv >= 3 || !spend(DRL_COST[lv])) return false; D[k] = lv + 1; note(DRL[k].n + ': уровень ' + (lv + 1) + ' — ' + DRL[k].h[lv], false); return true; }
  const ANOM = { vortex: { n: 'Воронка', art: 'dew', r: 6, d: 'тянет к себе и рвёт; может оторвать руку' }, heat: { n: 'Пекло', art: 'ember', r: 3, d: 'вспыхивает огнём, оставляет ожоги' }, spark: { n: 'Разрядник', art: 'core', r: 4, d: 'бьёт током; выжившие светятся в темноте' },
    blink: { n: 'Прокол', art: 'core', r: 3, d: 'переносит куда попало, иногда выпускает Тень' }, flesh: { n: 'Плоть', art: 'sap', r: 4, d: 'уродует; кто весь в уродствах — перерождается в мутанта' }, whisper: { n: 'Шёпот', art: 'dew', r: 2, lure: 16, d: 'манит издалека; в центре — безумие, седина или исчезновение' }, time: { n: 'Безвременье', art: 'ember', r: 3, d: 'старит за миг; старики рассыпаются в прах' } };   /* blink — переносит, flesh — уродует и перерождает, whisper — манит и сводит с ума, time — старит */
  let S = null, on = false, ver = 0;
  const st = {};
  const inp = { l: 0, r: 0, u: 0, d: 0, a: 0 };
  const cb = { note: null, over: null, ask: null, win: null };
  const rnd = () => Math.random();

  /* ---------- геометрия ---------- */
  const yT = (f) => st.top0 + f * FH, standY = (f) => yT(f) + IH - 1, slabY = (f) => yT(f) + IH, ceilY = (f) => yT(f) - 1;
  const slotX0 = (k) => st.wx + 1 + k * (RW + 2);
  const roomAt = (f, k) => st.rooms.find((r) => r.f === f && r.k === k) || null;
  const byId = (id) => st.rooms.find((r) => r.id === id) || null;
  const done = (r) => r && r.state === 'done';
  const vault = (t) => t === E.METAL || t === E.WALL;   /* пол и свод целы: металл или броня, которой игрок залатал */
  const idx = (x, y) => y * S.W + x;
  const T = (x, y) => S.A.type[idx(x, y)];
  /* на каком этаже стоит: −1 — наверху, на пустоши */
  function floorOf(e) { if (e.y < st.top0 - 1) return -1; return Math.max(0, Math.min(st.NF - 1, Math.round((e.y - standY(0)) / FH))); }
  const inside = (e) => floorOf(e) >= 0;
  /* до какого этажа дошёл колодец и есть ли выход на этаж (комната в слоте 0 вырыта) */
  const reach = (f) => f === -1 || (f <= st.deep && done(roomAt(f, 0)));
  const isWild = (o) => !!(o.ab && o.ab.wild);
  /* враги и роботы — картинками из листов (people.js спрашивает entImg) и с именами (иначе в карточке «undefined») */
  /* виды мутантов (mk): 0 упырь, 1 громила, 2 тощий, 3 тварь — зверь из «Плоти», 4 перерождённый житель, 5 тень из «Прокола».
     inf — шанс заразить гнилью укусом, run — ударил и отскочил, lid — во сколько раз сильнее ломает люк */
  /* 6 грибник — укус и споры заражают гнилью, лопается облаком спор; 7 глазастый — взглядом сковывает людей издали. f — образ из people.js */
  const MK = [{ n: 'Упырь', f: 'mutant', hp: 100, dmg: 18, sp: 1, inf: .25 }, { n: 'Громила', f: 'mbrute', hp: 180, dmg: 30, sp: .7, inf: 0, lid: 2 }, { n: 'Тощий', f: 'mskull', hp: 60, dmg: 12, sp: 1.6, inf: .1, run: 1 }, { n: 'Тварь', f: 'mutant', hp: 70, dmg: 16, sp: 1.4, inf: .15 },
    { n: 'Перерождённый', f: 'mreborn', hp: 120, dmg: 20, sp: 1, inf: .3 }, { n: 'Тень', f: 'mshadow', hp: 50, dmg: 22, sp: 1.2, inf: 0 }, { n: 'Грибник', f: 'mshroom', hp: 90, dmg: 10, sp: .8, inf: .6, spore: 1 }, { n: 'Глазастый', f: 'meyes', hp: 80, dmg: 16, sp: 1.1, inf: .1, gaze: 1 }];
  const mkOf = (e) => e.mk != null ? e.mk : e.id % 3;
  function mutInit(e) {
    if (e.mki) { if (!e.form || e.form === 'mutant') { const f = MK[mkOf(e)].f; if (mkOf(e) !== 3) e.form = f; } return; } e.mki = 1;   /* старые сохранения: вид — по роду */
    if (e.mk == null) { const P = [0, 0, 0, 1, 2, 2, 6].concat(year() > 40 ? [7, 7, 6] : []); e.mk = P[(rnd() * P.length) | 0]; }   /* на ночной пустоши: чаще упыри, позже — глазастые */
    const K = MK[mkOf(e)], F = People.FORMS[K.f]; if (mkOf(e) !== 3) e.form = K.f; e.hp = K.hp; e.ab = Object.assign({}, e.ab || {}, { speed: K.sp, tough: (F && F.abil.tough) || 1.3 });
  }
  function npcName(e) {
    if (e.npc === 'mutant') { const k = mkOf(e); return k === 4 ? (e.was ? (e.wasF ? 'Бывшая ' : 'Бывший ') + e.was : 'Перерождённый') : k === 5 ? 'Тень' + (e.was ? ' (' + e.was + ')' : '') : MK[k].n; }
    return e.npc === 'robot' ? ((People.FORMS[e.form] || {}).name || (isWild(e) ? 'Дикий робот' : 'Робот')) : null; }
  /* роботы разных видов: свои — робот, телик, мозг в банке; дикие — дикий, пильщик, громобой */
  const botF = (w) => { const L = w ? ['wildbot', 'wildbot', 'wild_saw', 'wild_heavy'] : ['robot', 'robot_tv', 'robot_dome'], f = L[(rnd() * L.length) | 0]; return [f, People.FORMS[f].abil]; };
  const flipC = {};
  function entImg(e, flip) {
    if (!on) return null; if (!e.name && e.npc) e.name = npcName(e) || undefined;
    let k = null, im = null;   /* роботы и мутанты — живые пиксельные человечки из people.js; картинка только у твари (зверь) и торговца */
    if (e.npc === 'mutant' && mkOf(e) === 3) { k = 'beast_' + (e.bk || 'dog'); im = beastC(e.bk || 'dog'); }
    else if (st.trader && st.trader.id === e.id) { k = 'trader'; im = spr(k); }
    if (!im) return null; if (!flip) return im;
    let c = flipC[k]; if (!c) { c = flipC[k] = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.translate(im.width, 0); g.scale(-1, 1); g.drawImage(im, 0, 0); }
    return c;
  }
  const tintC = {};
  /* тварь: зверь из fauna.js вдвое крупнее, позеленевший, с красными глазами */
  function beastC(bk) {
    const key = 'beast_' + bk; if (tintC[key]) return tintC[key]; const f = typeof Fauna !== 'undefined' && Fauna.FR[bk]; if (!f || !f.idle) return null;
    const s0 = f.idle, c = document.createElement('canvas'); c.width = s0.width * 2; c.height = s0.height * 2; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(s0, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .5; g.fillStyle = '#4a7a2a'; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; g.fillStyle = '#ff2a1a'; g.fillRect(c.width - 6, Math.round(c.height * .3), 2, 2); return (tintC[key] = c);
  }
  /* ---------- уродства: от аномалий и укусов; с ними живут. w — работа, sp — шаг, fight — удар ---------- */
  const MUTS = { arm3: { n: 'третья рука', w: 1.3 }, noarm: { n: 'нет руки', w: .7, fight: .6 }, eye: { n: 'глаз на лбу' }, scale: { n: 'чешуя' }, hump: { n: 'горб', sp: .8 }, burn: { n: 'ожоги' },
    glow: { n: 'светится в темноте' }, gray: { n: 'седина' }, wax: { n: 'восковая кожа' }, mouth: { n: 'второй рот на шее' }, rot: { n: 'гниль от укуса' } };
  const FLESH = ['arm3', 'eye', 'scale', 'hump', 'wax', 'mouth'];
  function mutK(e, p) { let k = 1; if (e.mut) for (const m in e.mut) { const M = MUTS[m]; if (M && M[p]) k *= M[p]; } return k; }
  const mutCount = (e) => e.mut ? Object.keys(e.mut).filter((m) => m !== 'gray' && m !== 'rot').length : 0;
  const mutText = (e) => e && e.mut ? Object.keys(e.mut).map((m) => MUTS[m] ? MUTS[m].n : m).join(', ') : '';
  const hdmg = (e) => (9 * (e.gw | 0) + 12) * mutK(e, 'fight');
  function addMut(e, m, quiet) {
    if (!e || e.npc || e.dying) return false; e.mut = e.mut || {}; if (e.mut[m]) return false; e.mut[m] = 1; if (m === 'rot') e.rot = 0; gearApply(e);
    if (!quiet) { note(e.name + ': ' + MUTS[m].n + (m === 'rot' ? ' — нужна аптечка или лазарет, иначе переродится' : ''), true); emo(e, 'alert', 90); }
    if (mutCount(e) >= 4 && rnd() < .5) reborn(e, 'плоть взяла своё');
    return true;
  }
  /* перерождение: житель становится мутантом — тела не остаётся, в летописи «переродился» */
  function reborn(e, why) {
    if (e.dying) return; const x = e.x, y = e.y, nm = e.name, fem = e.fem;
    S.die(e, 'slain', gn(e, 'переродился', 'переродилась') + ' в мутанта: ' + why); e.gone = 1;
    S.spawnEnt(x, y, false, 'mutant', People.FORMS.mutant.abil); const m = S.ents[S.ents.length - 1]; m.mk = 4; m.was = nm; m.wasF = fem; m.name = undefined; afx('reborn', x, y - 8, 0, 0, 70);
    note(nm + ' ' + (fem ? 'переродилась' : 'переродился') + ': теперь это мутант. ' + (fem ? 'Она' : 'Он') + ' ещё помнит дорогу домой', true); if (S.sfx) S.sfx('crack', .8);
  }
  const MADT = ['Бормочет чужим голосом', 'Смеётся в пустоту', 'Считает тех, кого нет', 'Шепчет: «оно зовёт»', 'Смотрит в стену', 'Разговаривает с тенью'];
  /* гниль от укуса: за три года переродит; лазарет и аптечка лечат (аптечку колют сами, если есть) */
  function plague() {
    if (S.frame % 60) return;
    for (const e of S.ents) {
      if (e.dying || e.npc) continue;
      if (e.mad > 0) e.mad -= 60;
      if (!(e.mut && e.mut.rot)) continue;
      const med = st.rooms.some((q) => done(q) && q.type === 'med' && floorOf(e) === q.f && e.x > q.x0 && e.x < q.x0 + RW);
      e.rot = (e.rot || 0) + (med ? -3 : 1);
      if (e.rot > 45 && st.items.med > 0) { st.items.med--; delete e.mut.rot; e.rot = 0; note(e.name + ': ' + gn(e, 'ему', 'ей') + ' вкололи аптечку — гниль остановлена', false); }
      else if (e.rot <= -20) { delete e.mut.rot; e.rot = 0; note(e.name + ': гниль отступила — вылечили в лазарете', false); }
      else if (e.rot > 90) reborn(e, 'гниль от укуса');
      else if (e.rot > 60 && S.frame % 900 === 0) note(e.name + ': кожа сереет от гнили — срочно в лазарет', true);
    }
  }
  const hostile = (o) => !o.dying && (o.npc === 'mutant' || o.z || isWild(o));
  const dwellers = () => S.ents.filter((e) => e.bunk && !e.dying && !e.npc);
  const robots = () => S.ents.filter((e) => e.bunk && !e.dying && e.npc === 'robot');
  const mutants = () => S.ents.filter((e) => !e.dying && e.npc === 'mutant');
  const wilds = () => S.ents.filter((e) => !e.dying && isWild(e));
  const adult = (e) => (e.age == null ? 20 : e.age) >= 16;
  const days = () => Math.max(1, Math.floor(Sky.day - st.day0) + 1);
  const year = () => (S ? Math.max(0, (S.frame - st.f0) / YEAR) : 0);
  const radLvl = () => (st.won ? 0 : Math.max(0, 1 - year() / WIN));
  /* война: бомбардировщики-автоматы летают первые века и выдыхаются */
  const war = () => { const y = year(); return st.won ? 0 : y < 250 ? Math.min(1, .05 + y / 120) : Math.max(.1, 1 - (y - 250) / 400); };   /* война разгорается постепенно: первые годы налёты редкие и маленькие */
  const note = (t, big) => { if (cb.note) cb.note(t, big); else if (typeof Town !== 'undefined') Town.note(t, null, big); };
  const cap = (k) => (k === 'parts' ? 100 : 80) + 60 * st.rooms.filter((r) => done(r) && r.type === 'store').reduce((a, r) => a + r.lvl, 0);
  const beds = () => st.rooms.filter((r) => done(r) && r.type === 'dorm').length * 4;
  const slots = (r) => r.type === 'dorm' || r.type === 'store' ? 0 : 1 + r.lvl;
  const staff = (r) => S.ents.filter((e) => e.bunk && !e.dying && e.post === r.id && !e.ctl && !e.out);
  const spend = (n) => { if (st.res.parts < n) return false; st.res.parts -= n; return true; };
  const addRes = (k, n) => { st.res[k] = Math.max(0, Math.min(cap(k), st.res[k] + n)); };
  const hasShop = () => st.rooms.some((r) => done(r) && r.type === 'shop');
  const lvlName = (e) => GEAR.w[e.gw | 0] + ', ' + GEAR.a[e.ga | 0].toLowerCase();
  const gn = (e, m, f) => (e.fem ? f : m);   /* ушёл — ушла */

  /* ---------- мир ---------- */
  function terrain() {
    const W = S.W, H = S.H, A = S.A, p1 = rnd() * 6.28, p2 = rnd() * 6.28;
    /* над бункером — ровная площадка без построек (под зенитки); бугры и руины пустоши начинаются за ней, с плавным переходом */
    st.safeR = Math.round(Math.min(W * .5, Math.max(st.wx + 46, slotX0(Math.min(st.K, 4)))));
    for (let x = 1; x < W - 1; x++) {
      const k = Math.max(0, Math.min(1, (x - st.safeR) / 12)), top = st.surf + Math.round(k * (Math.sin(x * .045 + p1) * 1.6 + Math.sin(x * .13 + p2) * .8));
      for (let y = top; y < H - 1; y++) {
        const i = idx(x, y), d = y - top;
        if (y >= H - 4) S.put(i, E.WALL);
        else if (d < 1) S.put(i, rnd() < .55 ? E.SAND : rnd() < .5 ? E.ASH : E.EARTH);
        else if (d < 6) S.put(i, rnd() < .12 ? E.GRAVEL : E.EARTH);
        else { S.put(i, E.STONE); A.vv[i] = ((((y + Math.round(Math.sin(x * .13 + p1) * 2)) / 7) | 0) % 2 ? 70 : 120) + ((rnd() * 75) | 0); }
      }
    }
    /* хлам у люка: ржавое железо кучками — его жители собирают на детали */
    for (let n = 0; n < 3; n++) pile(st.safeR + 10 + n * 7 + ((rnd() * 3) | 0), 5);
    st.gtop = []; for (let x = 0; x < W; x++) st.gtop[x] = groundY(x);   /* родная линия земли: от неё вниз — скальный фон */
    wastes(); pockets();
  }
  /* карманы в скале: нефть (бур качает её — это энергия) и подземная вода. Видны в породе тёмными и синими пятнами;
     вскроешь неосторожно — польётся в ходы. Не у колодца и не там, где уже стоят комнаты */
  function pockets() {
    st.pk = 1; const W = S.W, H = S.H; let made = 0;
    for (let q = 0; q < 200 && made < 9; q++) {
      const liq = made % 3 === 2 ? E.WATER : E.OIL, rx = 3 + rnd() * 5, ry = 2 + rnd() * 2.2, cx = 8 + rnd() * (W - 16), cy = st.top0 + FH * .6 + rnd() * (H - st.top0 - FH * .6 - 12);
      if (Math.abs(cx - st.wx) < rx + 4) continue;
      if (st.rooms.some((r) => cx + rx + 3 > r.x0 - 2 && cx - rx - 3 < r.x0 + RW + 2 && cy + ry + 3 > yT(r.f) - 2 && cy - ry - 3 < yT(r.f) + IH + 2)) continue;
      let n = 0;
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const u = (x - cx) / rx, v = (y - cy) / ry; if (u * u + v * v > 1 - rnd() * .15) continue;
        const i = idx(x, y); if (S.A.type[i] !== E.STONE || st.own[i] || prot.has(i)) continue; S.put(i, liq); n++;
      }
      if (n > 8) made++;
    }
  }
  /* при стройке комнаты карманы рядом не разливаются, а уходят в запасы: вся связная нефть или вода */
  function harvest(x0, y0, x1, y1) {
    const seen = new Set(), Q = []; let oil = 0, wat = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (x < 1 || x > S.W - 2 || y < 1 || y > S.H - 2) continue; const i = idx(x, y), t = S.A.type[i]; if ((t === E.OIL || t === E.WATER) && !seen.has(i)) { seen.add(i); Q.push(i); } }
    while (Q.length && seen.size < 3000) { const i = Q.pop(), t = S.A.type[i]; if (t === E.OIL) oil++; else wat++; S.put(i, E.AIR);
      for (const j of [i - 1, i + 1, i - S.W, i + S.W]) { const u = S.A.type[j]; if ((u === E.OIL || u === E.WATER) && !seen.has(j)) { seen.add(j); Q.push(j); } } }
    if (oil) addRes('power', oil * .6); if (wat) addRes('water', wat * .3);
    if (oil + wat > 6) note('Вскрыли карман: ' + (oil ? 'нефть, энергия +' + Math.round(oil * .6) : '') + (oil && wat ? ', ' : '') + (wat ? 'вода +' + Math.round(wat * .3) : ''), true);
  }
  function groundY(x) { x = Math.max(1, Math.min(S.W - 2, Math.round(x))); let y = st.surf - 16; while (y < S.H - 2 && (T(x, y) === E.AIR || KIND[T(x, y)] === K.GAS)) y++; return y; }   /* верхняя твёрдая клетка */
  function pile(cx, n) { const top = groundY(cx); for (let k = 0; k < n; k++) { const x = cx + ((rnd() * 5) | 0) - 2, y = top - 1 - ((rnd() * 2) | 0); if (x > 1 && x < S.W - 2 && T(x, y) === E.AIR) S.put(idx(x, y), E.METAL); } }
  /* пустошь за люком: у люка — безопасная полоса (вышка, хлам), дальше — руины, машины, бочки с отходами, деревья вперемешку с аномалиями */
  function wastes() {
    const W = S.W; st.sites = []; st.anoms = []; st.caches = []; st.hot = []; st.arts = [];
    if (!st.safeR) st.safeR = Math.min(W - 30, st.wx + 46);
    st.tower = { x: st.safeR + 3, fixed: false }; st.sites.push({ k: 'tower', x: st.tower.x, gy: groundY(st.tower.x) });
    const bag = [], kinds = () => { if (!bag.length) bag.push(...['ruin', 'car', 'barrels', 'tree', 'ruin'].sort(() => rnd() - .5)); return bag.pop(); }, an = ['heat', 'vortex', 'spark'].sort(() => rnd() - .5);   /* всего понемногу */
    let x = st.safeR + 14, n = 0, ai = 0;
    while (x < W - 14) {
      if (n % 2 === 1 && ai < 3) { const a = { k: an[ai++], x: x + 4, cd: 0 }; a.gy = groundY(a.x); st.anoms.push(a); x += 14 + rnd() * 8; n++; continue; }
      const k = kinds(), w = k === 'ruin' ? 22 : k === 'car' ? 14 : k === 'barrels' ? 11 : 7;
      if (x + w > W - 8) break;
      const s = { k, x, w, gy: groundY(x + w / 2), h: k === 'ruin' ? 16 + ((rnd() * 9) | 0) : 0, seed: (rnd() * 1e4) | 0 }; st.sites.push(s);
      if (k === 'ruin') { for (let c = 0; c < w; c += 1) if (rnd() < .45) { const y = groundY(x + c) - 1; if (T(x + c, y) === E.AIR) S.put(idx(x + c, y), E.GRAVEL); } st.caches.push({ x: x + w * .55, open: false }); }
      if (k === 'car') { for (let c = 1; c < w - 1; c++) { const y = groundY(x + c) - 1; if (T(x + c, y) === E.AIR) S.put(idx(x + c, y), E.METAL); } if (rnd() < .6) st.caches.push({ x: x + w + 1.5, open: false }); }
      if (k === 'barrels') st.hot.push({ x: x + w / 2, r: 7 });
      x += w + 8 + rnd() * 12; n++;
    }
    for (const c of st.caches) c.gy = groundY(c.x);
  }
  /* колодец: от поверхности до пола этажа f, с лестницей; сверху люк с металлической окантовкой */
  function carveWell(f) {
    for (let y = st.surf + 2; y <= standY(f); y++) S.put(idx(st.wx, y), E.AIR);
    S.put(idx(st.wx, slabY(f)), E.METAL);
  }
  function lidCells() { return [idx(st.wx, st.surf), idx(st.wx, st.surf + 1)]; }
  function hatch() {
    for (let y = st.surf; y <= st.surf + 8; y++) { S.put(idx(st.wx - 1, y), E.METAL); S.put(idx(st.wx + 1, y), E.METAL); }
    for (const i of lidCells()) S.put(i, E.METAL);
    st.lid = { hp: 100, open: 0, broken: false };
  }
  /* клетки комнаты: что вырыть (проём в стене к соседу слева и сама комната) и где поставить металл (пол и свод) */
  function digList(r) {
    const L = [], x0 = r.x0, x1 = r.x0 + RW - 1, t = yT(r.f);
    if (r.k > 0) for (const x of [x0 - 2, x0 - 1]) for (let y = t + 1; y <= t + IH - 1; y++) L.push(idx(x, y));
    for (let x = x0; x <= x1; x++) for (let y = t; y <= t + IH - 1; y++) L.push(idx(x, y));
    return L;
  }
  function fitList(r) {
    const L = [], xa = r.k > 0 ? r.x0 - 2 : r.x0, x1 = r.x0 + RW - 1;
    for (let x = xa; x <= x1; x++) { L.push(idx(x, slabY(r.f))); L.push(idx(x, ceilY(r.f))); }
    for (let a = 1; a <= r.arm; a++) for (let x = xa - 1; x <= x1 + 1; x++) L.push(idx(x, ceilY(r.f) - a));
    return L;
  }
  function newRoom(f, k, type) {
    const r = { id: st.nid++, f, k, type, lvl: 1, arm: 0, x0: slotX0(k), state: 'done', robot: 0 };
    st.rooms.push(r); ver++;
    newRoomCells(r); protect(); return r;
  }
  function newRoomCells(r) { for (const i of digList(r)) S.put(i, E.AIR); r.state = 'done'; for (const i of fitList(r)) S.put(i, E.METAL); }
  /* металл убежища (пол, своды, люк, окантовка) нельзя растащить на детали своими руками */
  let prot = new Set();
  function protect() { prot = new Set(); for (const r of st.rooms) if (done(r)) for (const i of fitList(r)) prot.add(i); for (let y = st.surf; y <= st.surf + 8; y++) { prot.add(idx(st.wx - 1, y)); prot.add(idx(st.wx + 1, y)); } for (const i of lidCells()) prot.add(i); prot.add(idx(st.wx, slabY(st.deep))); for (const k in st.own) prot.add(+k); }

  function hooks() {
    if (!S.blast0) { S.blast0 = S.blast; S.blast = function (cx, cy, R, p, o) { const r = S.blast0(cx, cy, R, p, o); if (on) siteHit(cx, cy, R, p); return r; }; }   /* взрывы рушат постройки пустоши */
    S.shOn = true; S.shThink = think; S.npcThink = npc;
    S.onNpcDeath = (e) => { if (e.npc === 'mutant') { st.killed++; if (mkOf(e) === 5) e.gone = 1; if (MK[mkOf(e)].spore) spores(e); } if (isWild(e)) { st.bots++; scrap(e.x, e.y - 3, 7); } if (st.trader && st.trader.id === e.id) { st.trader = null; note('Торговца убили у самого люка', true); } };
    if (Sky.Y) { Sky.Y.shel = 1; Sky.Y.waste = st.rad && st.rad.on ? 2 : 1; if (st.won || year() >= 650) clearSky(); }
  }
  function start(sim) {
    S = sim; on = true; ver++;
    const W = S.W, H = S.H;
    for (const k in st) delete st[k];
    Object.assign(st, { wx: 10, surf: Math.max(30, Math.round(H * .4)), rooms: [], nid: 1, res: { power: 40, water: 40, food: 40, parts: 30 }, raidT: 150 * 60, raid: null,
      radT: 200 * 60, rad: null, arriveT: 50 * 60, mutT: 40 * 60, botT: 0, over: false, ctl: null, bombs: [], lowWarn: {}, built: 0, raids: 0, killed: 0, bots: 0,
      f0: S.frame, items: { med: 2, art: { ember: 0, dew: 0, core: 0, sap: 0 } }, radio: 0, trader: null, traderT: 160 * 60, away: [], evT: 10 * YEAR, born: 0, eraN: 0, won: false, calmT: 0, ally: 0, own: {}, ownV: 1, soil: 200, guns: [], downed: 0, quake: null, quakeT: 6 * YEAR });
    fx(); st.top0 = st.surf + COVER; st.NF = Math.max(2, Math.floor((H - 5 - st.top0) / FH)); st.K = Math.max(2, Math.floor((W - 3 - st.wx) / (RW + 2)));
    S.clear(); terrain();
    st.deep = Math.min(1, st.NF - 1); carveWell(st.deep); hatch(); st.drl = { pow: 0, size: 0, cool: 0 };
    newRoom(0, 0, 'dorm'); newRoom(0, 1, 'power'); newRoom(0, 2, 'food'); if (st.deep >= 1) newRoom(1, 0, 'water');
    protect(); buried(); aquifers(); springs();
    st.day0 = Sky.day;
    hooks();
    const F = People.FORMS, sy = standY(0), forms = ['ref', 'red', 'blond', 'dress'];
    for (let n = 0; n < 4; n++) { S.spawnEnt(slotX0(0) + 6 + n * 5, sy, false, (People.randomForm && n > 0) ? People.randomForm() : forms[n], null); const e = S.ents[S.ents.length - 1]; e.bunk = 1; e.post = null; e.age = 20 + rnd() * 14; }
    S.spawnEnt(slotX0(1) + 8, sy, false, 'robot', F.robot.abil); const rb = S.ents[S.ents.length - 1]; rb.bunk = 1; rb.post = 'build';
    autoAssign();
  }
  /* сохранение (saves.js): всё состояние режима — простые данные; ушедшие в вылазку жители лежат в st.away целиком */
  const FX = ['bombs', 'planes', 'shells', 'puffs', 'far', 'sparks', 'tracers', 'afx', 'debris', 'beams'];
  function fx() { for (const k of FX) st[k] = []; st.farT = 600; }   /* летящее и дым — не сохраняются */
  function exportState() { return JSON.parse(JSON.stringify(st, (k, v) => (FX.indexOf(k) >= 0 || k.charCodeAt(0) === 95 ? undefined : v))); }
  function resume(sim, d) {
    S = sim; on = true; ver++;
    for (const k in st) delete st[k];
    Object.assign(st, { own: {}, soil: 200, guns: [], downed: 0, quake: null, quakeT: 6 * YEAR, drl: { pow: 0, size: 0, cool: 0 } }, d); if (!st.loot) buried(); if (!st.aq) aquifers(); if (!st.springs) springs(); st.bombs = []; st.ctl = null; S.ctl = null; st.ufo = null; fx();
    for (const e of S.ents.concat(st.away.map((a) => a.e))) if (e.bunk) { e.job = null; e.lad = null; e.clm = 0; e.ctl = 0; e.goal = null; }
    jobCache = []; jobF = -99; finishOld(); protect(); hooks();
  }
  /* старые сохранения: недостроенное, отложенные улучшения и план кисти — доделать сразу */
  function finishOld() {
    for (const r of st.rooms) {
      if (!done(r)) { newRoomCells(r); r.q = null; }
      if (r.upTo > r.lvl) r.lvl = r.upTo; if (r.armTo > r.arm) { r.arm = r.armTo; for (const i of fitList(r)) S.put(i, E.METAL); }
      delete r.upTo; delete r.armTo; delete r.up; delete r.armP;
    }
    if (st.wellTo > st.deep) { st.deep = st.wellTo; carveWell(st.deep); }
    if (!st.pk) pockets();
    delete st.wellTo; delete st.plan;
    if (!st.ownV) { for (const k in st.own) st.own[k] = E.METAL; st.ownV = 1; }   /* раньше в own лежала 1 — только металл */
  }
  function stop() { on = false; if (S) { S.shOn = false; S.shThink = null; S.npcThink = null; S.ctl = null; S.onNpcDeath = null; } st.ctl = null; if (typeof Sky !== 'undefined' && Sky.Y) { Sky.Y.waste = 0; Sky.Y.shel = 0; } ver++; }

  /* ---------- распределение работы ---------- */
  function autoAssign() {
    const D = dwellers().filter((e) => adult(e) && !e.out); let nb = D.filter((e) => e.post === 'build').length;
    for (const e of D) {
      if (e.post === 'build' || e.post === 'scout' || (e.post != null && byId(e.post) && staff(byId(e.post)).length <= slots(byId(e.post)))) continue;
      e.post = null;
      if (nb < 1) { e.post = 'build'; nb++; continue; }
      const need = (k) => st.res[k] / cap(k);
      const sc = (r) => (TYPES[r.type].res ? need(TYPES[r.type].res) : .7) + staff(r).length * .4;   /* где нужнее и где меньше народу */
      const R = st.rooms.filter((r) => done(r) && slots(r) > staff(r).length).sort((a, b) => sc(a) - sc(b));
      if (R.length) e.post = R[0].id; else e.post = 'build';
    }
  }
  function setPost(e, post) { e.post = post; e.goal = null; e.job = null; }

  /* ---------- работы: ремонт, уборка, люк, железо ---------- */
  /* что сейчас нужно сделать руками, по важности; у каждой работы — этаж и где встать */
  function jobs() {
    const L = [], A = S.A;
    if (st.lid.broken && !S.ents.some((m) => hostile(m) && floorOf(m) === -1 && Math.abs(m.x - st.wx) < 40) && st.res.parts >= 2 && !(st.rad && st.rad.on) && !(st.raid)) L.push({ k: 'lid', f: -1, x: st.wx + 2.5, pr: 10 });
    for (const r of st.rooms) {
      if (done(r)) {
        const miss = fitList(r).find((i) => !vault(A.type[i]));
        if (miss != null && st.res.parts >= .5) L.push({ k: 'fix', r, f: r.f, x: Math.max(st.wx + 1, Math.min(r.x0 + RW - 1, miss % S.W)) + .5, c: miss, pr: 8 });
        const dirt = digList(r).find((i) => { const t = A.type[i]; return t !== E.AIR && (KIND[t] === K.POWDER || KIND[t] === K.SOLID) && !S.A.fl[i] && !st.own[i]; });
        if (dirt != null) L.push({ k: 'clean', r, f: r.f, x: Math.max(st.wx + 1, Math.min(r.x0 + RW - 1, dirt % S.W)) + .5, c: dirt, pr: 7 });
        const wet = digList(r).find((i) => { const t = A.type[i]; return t === E.WATER || t === E.OIL; });   /* лужа от течи или нефть из бура — собрать в запасы */
        if (wet != null) L.push({ k: 'mop', r, f: r.f, x: Math.max(st.wx + 1, Math.min(r.x0 + RW - 1, wet % S.W)) + .5, c: wet, pr: 6 });
      }
    }
    /* наверх сами не ходят: пустошь — только разведчики, которых выбрал игрок (scout) */
    for (const r of st.rooms) if (done(r) && r.broken && st.res.parts >= 2) L.push({ k: 'repair', r, f: r.f, x: r.x0 + 12.5, pr: 9 });
    if (st.leak) { const r = byId(st.leak.r); if (r) L.push({ k: 'leak', r, f: r.f, x: st.leak.x + .5, pr: 11 }); }
    /* похороны — только по возможности: тело в убежище выносят, а на пустоши хоронят редко и лишь рядом с люком, когда вокруг тихо.
       Остальных растаскивают мутанты и звери (eatBodies) */
    if (!st.raid && !(st.rad && st.rad.on) && !(st.quake) && !S.ents.some((m) => hostile(m) && floorOf(m) === -1 && Math.abs(m.x - st.wx) < 70))
      for (const o of S.ents) if (buryable(o) && S.frame - (o.deadAt || o.diedF || 0) > 600 && !S.ents.some((q) => q.job && q.job.k === 'bury' && q.job.o === o && !q.dying)) L.push({ k: 'bury', o, f: Math.max(-1, floorOf(o)), x: o.x, pr: inside(o) ? 6 : 2 });
    return L.sort((a, b) => b.pr - a.pr);
  }
  /* кисть (ui.js): игрок сам копает и строит — сразу. «Копать» даёт грунт (из земли и камня); «Строить» кладёт выбранный материал,
     на людей не кладёт. Свои клетки (st.own: клетка → вещество) жители не растаскивают и не убирают; вырытая своя — половина цены назад */
  let sndF = -99;
  const soft = (t) => t === E.AIR || KIND[t] === K.GAS || KIND[t] === K.LIQUID;
  const onBody = (x, y) => S.ents.some((e) => !e.dying && Math.abs(e.x - x - .5) < 1.5 && y <= e.y + .5 && y > e.y - 12);
  function matOf(el) { for (const k in MATS) if (E[MATS[k].el] === el) return MATS[k]; return null; }
  function mark(cx, cy, r, tool, mk) {
    if (!on) return 0; let n = 0;
    const M = tool === 'dig' ? null : MATS[mk] || MATS.metal, el = M ? E[M.el] : 0;
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (x < 2 || x > S.W - 3 || y < st.surf - 30 || y > S.H - 6 || (x - cx) * (x - cx) + (y - cy) * (y - cy) > r * r + r) continue;
      const i = idx(x, y), t = S.A.type[i], own = st.own[i];
      if (x === st.wx && y >= st.surf - 1) continue;   /* колодец с лестницей */
      const hole = prot.has(i) && !own && !vault(t);   /* пробоина в своде или полу: залатать можно металлом или бронёй */
      if (prot.has(i) && !own && !(hole && M && (M.el === 'METAL' || M.el === 'WALL'))) continue;
      if (!M) {
        if (soft(t) || (t === E.WALL && !own)) continue;
        if (own) { const m0 = matOf(own); if (m0) gainParts(m0.cost * .5); delete st.own[i]; prot.delete(i); }
        else if (t === E.METAL) gainParts(.25);
        if (KIND[t] === K.POWDER || t === E.STONE) st.soil = Math.min(SOIL_CAP, st.soil + 1);
        S.put(i, E.AIR); n++; continue;
      }
      if (t === el || (t === E.WALL && !own) || (M.soil && !soft(t)) || onBody(x, y)) continue;
      if (M.soil ? st.soil < 1 : st.res.parts < M.cost) { st._short = mk; continue; }
      if (M.soil) st.soil--; else st.res.parts -= M.cost;
      if (own) { delete st.own[i]; prot.delete(i); }
      S.put(i, el); if (!M.soil && !hole) { st.own[i] = el; prot.add(i); }
      n++;
    }
    if (n) { jobF = -99; if (S.sfx && S.frame - sndF > 9) { sndF = S.frame; S.sfx(M ? 'tap' : 'crack', .25); } }
    return n;
  }
  let jobCache = [], jobF = -99;
  function jobFor(e) {
    if (S.frame - jobF > 20) { jobCache = jobs(); jobF = S.frame; }
    if (!jobCache.length) return null;
    const ef = floorOf(e);
    let best = null, bs = -1e9; const busy = new Map();   /* кто уже взял ту же клетку — один проход, а не на каждую работу */
    for (const o of S.ents) if (o !== e && o.job && o.job.c != null) { const q = o.job.k + o.job.c; busy.set(q, (busy.get(q) | 0) + 1); }
    for (const j of jobCache) { const sc = j.pr * 100 - Math.abs(j.f - ef) * 40 - Math.abs(j.x - e.x) * .5 - (j.c != null ? busy.get(j.k + j.c) | 0 : 0) * 300; if (sc > bs) { bs = sc; best = j; } }
    return best;
  }
  /* одно действие работы (раз в несколько тактов): починить, убрать завал, собрать железо, починить люк */
  function work(e, j) {
    const A = S.A, bot = e.npc === 'robot', rate = bot ? 5 : 8;
    e.act = 'dig'; e.at = 10; e.idle = 1;
    if (j.c != null) e.dir = (j.c % S.W) + .5 > e.x ? 1 : -1;
    e.wt = (e.wt | 0) + 1; if (e.wt < rate) return; e.wt = 0;
    switch (j.k) {
      case 'mop': { for (let q = 0; q < 6; q++) { const i = j.c + (q - 3), t = A.type[i]; if (t === E.WATER) { S.put(i, E.AIR); addRes('water', .3); } else if (t === E.OIL) { S.put(i, E.AIR); addRes('power', .6); } } e.job = null; break; }
      case 'repair': if (j.r.broken && (j.r.fixW = (j.r.fixW | 0) + 1) >= 6) { if (spend(2)) { j.r.broken = 0; j.r.fixW = 0; note(e.name + ' ' + gn(e, 'починил', 'починила') + ': ' + TYPES[j.r.type].n, false); emo(e, 'up'); } } e.job = null; break;
      case 'leak': if (st.leak) { st.leak.hp -= 1; if (st.leak.hp <= 0) { st.leak = null; note(e.name + ' ' + gn(e, 'перекрыл', 'перекрыла') + ' течь', false); emo(e, 'up'); } } e.job = null; break;
      case 'scav': if (S.A.type[j.c] === E.METAL && !prot.has(j.c) && Math.abs(Math.floor(j.c / S.W) - e.y) < 9) { S.put(j.c, E.AIR); gainParts(1); } e.job = null; break;
      case 'fix': if (!vault(A.type[j.c]) && spend(.5)) { S.put(j.c, E.METAL); } e.job = null; break;
      case 'clean': { const t = A.type[j.c]; if (t === E.METAL) gainParts(1); if (t !== E.AIR) S.put(j.c, E.AIR); e.job = null; break; }
      case 'lid': e.lw = (e.lw | 0) + 1; if (e.lw >= 8 && spend(2)) { for (const i of lidCells()) if (A.type[i] !== E.METAL) S.put(i, E.METAL); st.lid = { hp: 100, open: 0, broken: false }; e.lw = 0; e.job = null; note('Люк починен', false); } break;
    }
  }
  /* похороны: дойти до тела, взять (тащит за собой), подняться наверх, вырыть могилу у люка — холмик и крест (Works рисует S.graves) */
  /* хоронить ли это тело: своё, не робот; в убежище — всегда (выносят), на пустоши — только у люка и если так выпало при смерти (≈ каждый четвёртый) */
  function buryable(o) {
    if (!o || !o.bunk || !o.dying || o.npc === 'robot' || o.out || S.ents.indexOf(o) < 0 || (o.eaten | 0) > 0) return false;
    if (inside(o) || o.dragBy != null) return true;
    if (o.bur == null) o.bur = rnd() < .25 ? 1 : 0;
    return !!o.bur && Math.abs(o.x - st.wx) < Math.min(st.safeR || 60, 70);
  }
  function bury(e, j) {
    const o = j.o; if (!o || S.ents.indexOf(o) < 0 || (o.eaten | 0) > 0) { if (o && o.dragBy === e.id) o.dragBy = null; e.job = null; return; }
    e.jobF = S.frame;   /* не бросать на полпути (doJobs меняет работу раз в 4 с) */
    if (o.dragBy !== e.id) { if (goTo(e, Math.max(-1, floorOf(o)), o.x)) { o.dragBy = e.id; note(e.name + ' ' + gn(e, 'понёс', 'понесла') + ' хоронить ' + o.name, false); emo(e, 'down', 120); } else e.txt = 'Идёт за телом: ' + o.name; return; }
    const G = S.graves || (S.graves = []), n = G.filter((g) => g.sh).length, x = Math.min(S.W - 6, st.wx + 8 + (n % 10) * 4);   /* кладбище справа от люка */
    if (!goTo(e, -1, x + 2)) { e.txt = 'Несёт ' + o.name + ' на кладбище'; return; }
    e.txt = 'Хоронит ' + o.name; e.act = 'dig'; e.at = 10; e.idle = 1; e.dir = -1;
    if ((e.bw = (e.bw | 0) + 1) < 150) return; e.bw = 0;
    S.ents.splice(S.ents.indexOf(o), 1); o.dragBy = null;
    G.push({ x, y: groundY(x) - 1, name: o.name, names: [o.name], n: 1, v: 1, sh: 1, d: Sky.day + Sky.time });
    note(o.name + ' похоронен' + (o.fem ? 'а' : '') + ' у люка', false); emo(e, 'down', 160); e.job = null;
    for (const q of dwellers()) if (q !== e && (q.mate === o.id || q.par === o.id || o.par === q.id || o.par2 === q.id)) { q.grief = 1800; emo(q, 'down', 200); }
  }
  /* тело за носильщиком — позади по ходу, и по лестнице тоже */
  function carryBodies() { for (const o of S.ents) if (o.dying && o.dragBy != null) { const c = Life.byId(o.dragBy); if (!c || c.dying || !(c.job && c.job.k === 'bury')) { o.dragBy = null; continue; } o.x += (c.x - (c.dir || 1) * 2.2 - o.x) * .25; o.y = c.y; o.ry = c.y; o.vy = 0; o.vx = 0; } }
  /* видно, что работа идёт: пыль от кирки, искры от сварки */
  function dust(i) { if (st.puffs.length < 160 && rnd() < .5) st.puffs.push({ x: i % S.W + .5, y: ((i / S.W) | 0) + .5, t: 60, d: 1 }); }
  function spark(i) { if (st.sparks.length < 60) st.sparks.push({ x: i % S.W + .5, y: ((i / S.W) | 0) + .5, t: 0, s: (rnd() * 100) | 0 }); }
  function gainParts(n) { st.res.parts = Math.min(cap('parts'), st.res.parts + n); }

  /* ---------- ходьба: по этажу и по лестнице в колодце ---------- */
  /* дойти до (этаж f, x); true — на месте */
  function goTo(e, f, x) {
    if (e.lad) { climb(e); return false; }
    const cf = floorOf(e);
    if (cf === f) {
      const dx = x - e.x; if (Math.abs(dx) < 1) { e.idle = 1; e.goal = null; e.gst = 0; return true; }
      e.dir = dx > 0 ? 1 : -1; e.idle = 0; e.goal = x;
      /* упёрся в завал (земля, грязь, камни после обвала) — разгребает руками: проход в рост перед собой */
      if (Math.abs(e.x - (e.gpx == null ? -99 : e.gpx)) < .03) { if ((e.gst = (e.gst | 0) + 1) > 40) { e.gst = 25; unstick(e); } } else e.gst = 0;
      e.gpx = e.x; return false;
    }
    /* к лестнице: внизу — первая клетка у колодца, наверху — у люка */
    const sx = cf === -1 ? st.wx + 2.5 : st.wx + 1.5;
    if (Math.abs(e.x - sx) > 1.2 && !(cf === -1 && Math.abs(e.x - st.wx - .5) < 1.2)) { e.dir = sx > e.x ? 1 : -1; e.idle = 0; e.goal = sx; if (Math.abs(e.x - (e.gpx == null ? -99 : e.gpx)) < .03) { if ((e.gst = (e.gst | 0) + 1) > 40) { e.gst = 25; unstick(e); } } else e.gst = 0; e.gpx = e.x; return false; }
    if (!reach(f)) { e.idle = 1; return false; }
    e.lad = { to: f, y: Math.round(e.y), t: 0 }; e.x = st.wx + .5; e.idle = 1; e.goal = null; e.txt = e.txt || 'Лезет по лестнице';
    return false;
  }
  /* застрял: впереди стенка — разгребает; впереди обрыв (воронка от бомбы) — спрыгивает, а не топчется на краю */
  function unstick(e) {
    const x = Math.floor(e.x + e.dir * 1.3), y = Math.round(e.y), free = (yy) => { const t = S.A.type[idx(x, yy)]; return t === E.AIR || KIND[t] === K.GAS || KIND[t] === K.LIQUID; };
    if (x > 2 && x < S.W - 3 && free(y) && free(y - 6) && free(y + 1)) { e.x += e.dir * 1.2; e.vy = 0; e.txt = 'Спрыгивает вниз'; return; }
    dig(e);
  }
  function dig(e) {
    const x = Math.floor(e.x + e.dir * 1.3), y0 = Math.round(e.y); let n = 0;
    for (let y = y0; y > y0 - 12 && n < 3; y--) {
      if (x < 2 || x > S.W - 3) break; const i = idx(x, y), t = S.A.type[i];
      if (t === E.AIR || KIND[t] === K.GAS || t === E.WATER || prot.has(i) || st.own[i] || t === E.WALL) continue;
      if (t === E.METAL) gainParts(.5); else if (t === E.OIL) addRes('power', .6); else st.soil = Math.min(SOIL_CAP, st.soil + 1);
      S.put(i, E.AIR); n++;
    }
    if (n) { e.act = 'dig'; e.at = 10; e.txt = 'Разгребает завал'; if (S.sfx && rnd() < .3) S.sfx('crack', .15); }
  }
  function climb(e) {
    const L = e.lad, ty = L.to === -1 ? st.surf - 1 : standY(L.to), fy = Math.round(e.y);
    e.x = st.wx + .5; e.idle = 1;
    if (fy - 13 < st.surf + 2 || L.to === -1) lidOpen();
    if (fy === ty) { e.clm = 0; e.lad = null; e.vy = 0; e.x = L.to === -1 ? st.wx + 2.5 : st.wx + 1.5; return; }
    e.clm = fy > ty ? -CLIMB : CLIMB;
    /* застрял: что-то упало в колодец — долбит завал */
    if (fy === L.y) { if (++L.t > 30) { const yy = fy > ty ? fy - 12 : fy + 1, i = idx(st.wx, yy), t = S.A.type[i]; if (t !== E.AIR && !prot.has(i) && (KIND[t] === K.POWDER || KIND[t] === K.SOLID)) { S.put(i, E.AIR); e.act = 'dig'; e.at = 10; } else if (prot.has(i) && lidCells().includes(i)) lidOpen(); L.t = 20; } }
    else { L.y = fy; L.t = 0; }
  }
  function leaveLadder(e) { e.lad = null; e.clm = 0; }
  /* люк: открывается, когда кто-то лезет; закрывается сам, если в горловине пусто */
  function lidOpen() { for (const i of lidCells()) if (S.A.type[i] !== E.AIR) S.put(i, E.AIR); if (!st.lid.broken) st.lid.open = 50; }   /* и сорванный: что нападало в проём — долой */
  function lidStep() {
    const A = S.A, L = lidCells();
    if (st.lid.open > 0) { if (--st.lid.open === 0) { const busy = S.ents.some((e) => !e.dying && Math.floor(e.x) === st.wx && e.y >= st.surf - 1 && e.y - 12 <= st.surf + 2); if (busy) st.lid.open = 10; else for (const i of L) if (A.type[i] !== E.METAL) S.put(i, E.METAL); } return; }   /* нападавший в проём песок — под крышку */
    if (!st.lid.broken && L.some((i) => A.type[i] !== E.METAL)) { st.lid.broken = true; st.lid.hp = 0; note('Люк сорван! Нужно починить, пока не пришли мутанты', true); }
  }

  /* ---------- житель ---------- */
  function think(e) {
    if (!on) return;
    if (e.beam) { e.idle = 1; e.goal = null; e.sleep = 0; e.txt = 'Висит в луче тарелки'; if (!st.ufo) e.beam = 0; return; }
    if (e.ctl && st.ctl === e.id) { control(e); return; }
    if (e.lad) { climb(e); return; }
    /* вылазка: дойти до края пустоши и уйти (возвращение — в step) */
    if (e.out) { e.txt = 'Уходит в вылазку'; e.safe = 1; if (goTo(e, -1, S.W - 5) || (floorOf(e) === -1 && e.x > S.W - 7)) e.gone = 1; return; }
    if (e.mut) e.spdk = (e.spdk || 1) * mutK(e, 'sp');
    /* «Шёпот» зовёт: идёт к нему, не слыша ничего */
    if (e.trance > 0 && floorOf(e) === -1) { e.trance--; const a = st.anoms.find((q) => q.k === 'whisper' && q.life > 600); if (a) { e.job = null; e.sleep = 0; e.txt = 'Идёт на шёпот'; goTo(e, -1, a.x); return; } e.trance = 0; }
    /* безумие после «Шёпота»: бродит и бормочет, не работает */
    if (e.mad > 0 && floorOf(e) >= 0 && (S.frame + e.id * 31) % 5400 === 0) { const o = S.ents.find((q) => q !== e && !q.dying && !q.npc && q.bunk && floorOf(q) === floorOf(e) && Math.abs(q.x - e.x) < 20); if (o) { emo(o, 'alert', 50); note(o.name + ' не может уснуть: ' + e.name + ' всю ночь шепчет чужим голосом', false); } }
    if (e.mad > 0) { e.job = null; e.sleep = 0; if ((S.frame + e.id) % 120 === 0) { e.dir = rnd() < .5 ? -1 : 1; e.idle = rnd() < .4 ? 1 : 0; if (rnd() < .3) emo(e, 'alert', 40); } e.goal = null; e.txt = MADT[(e.id + ((S.frame / 600) | 0)) % MADT.length]; return; }
    /* враг внутри: здоровые взрослые бьются все вместе, раненые и дети бегут на другой этаж */
    const mu = inside(e) ? S.ents.find((o) => hostile(o) && !o.z && inside(o) && Math.abs(o.y - e.y) < 30 && Math.abs(o.x - e.x) < 45) : null;
    if (mu) {   /* враг внутри: взрослые бьются до конца (никто не бегает по лестнице туда-сюда), дети прячутся там, где стоят */
      e.job = null; e.sleep = 0;
      if (adult(e)) { fightTo(e, mu, hdmg(e)); e.txt = e.txt === 'Дерётся' ? (isWild(mu) ? 'Дерётся с диким роботом' : 'Дерётся с мутантом') : 'Бежит на врага'; return; }
      if (e.lad) { climb(e); return; }
      e.idle = 1; e.goal = null; e.dir = mu.x > e.x ? -1 : 1; e.txt = 'Прячется'; if ((S.frame + e.id * 13) % 90 === 0) emo(e, 'alert', 50); return;
    }
    const night = Sky.Y.night > .55;
    if (e.wait) { e.idle = 1; e.goal = null; e.txt = 'Зовёт на помощь'; if ((S.frame + e.id * 7) % 90 === 0) emo(e, 'alert'); return; }
    /* пришлый или вернувшийся из вылазки: идёт к люку и спускается */
    if (e.arr) { e.sleep = 0; e.txt = e.loot ? 'Возвращается из вылазки' : 'Идёт к убежищу'; e.safe = 1; if (goTo(e, 0, st.wx + 4)) { e.arr = 0; e.safe = 0; if (e.loot) homecoming(e); else note(e.name + ' ' + gn(e, 'спустился', 'спустилась') + ' в убежище', false); autoAssign(); } return; }
    /* победа: все наверх, под чистое небо */
    if (st.won) { e.sleep = 0; const x = st.wx + 8 + (e.id % 14) * 4; if (goTo(e, -1, x)) { e.idle = 1; e.txt = 'Смотрит на чистое небо'; e.dir = e.id & 1 ? 1 : -1; } else e.txt = 'Выходит наверх'; return; }
    /* разведчик: на пустошь и обратно (только кого выбрал игрок) */
    if (e.post === 'scout' && adult(e) && scout(e)) return;
    /* пожар на этаже — все взрослые тушат */
    if (adult(e) && inside(e)) { const fr = st.rooms.find((r) => r.fire > 0 && r.f === floorOf(e) && reach(r.f)); if (fr) { e.sleep = 0; e.soc = null; if (goTo(e, fr.f, fr.x0 + 5 + (e.id % 6) * 3.5)) { e.txt = 'Тушит пожар'; e.act = 'dig'; e.at = 10; fr.fire = Math.max(0, fr.fire - 3); if (fr.fire <= 0) { fr.fa = 0; note('Пожар потушен: ' + TYPES[fr.type].n, false); emo(e, 'up'); } } else e.txt = 'Бежит тушить пожар'; return; } }
    /* выброс: с верхних этажей — вниз, глубже второго этажа радиация не достаёт */
    if (st.rad && st.rad.on && inside(e) && st.deep >= 1 && floorOf(e) < Math.min(2, st.deep) && !e.lad) { const to = Math.min(2, st.deep); if (reach(to)) { e.sleep = 0; e.soc = null; e.txt = 'Прячется от выброса глубже'; goTo(e, to, st.wx + 4 + (e.id % 8) * 3); return; } }
    /* наверху без дела (после пульта) — домой */
    if (floorOf(e) === -1 && !(e.job && (e.job.f === -1 || e.job.k === 'bury'))) { e.txt = 'Возвращается в убежище'; goTo(e, 0, st.wx + 4); return; }
    e.act = e.at > 0 ? e.act : null;
    /* раненый — в лазарет */
    const med = st.rooms.find((r) => done(r) && r.type === 'med');
    if (e.hp < 45 && med && reach(med.f)) { e.txt = 'Идёт лечиться'; if (goTo(e, med.f, med.x0 + 4 + (e.id % 5) * 2.5)) { e.txt = 'Лечится'; e.sitT = 1; } return; }
    /* ночью — спать в жилом отсеке */
    const dorms = st.rooms.filter((r) => done(r) && r.type === 'dorm' && reach(r.f));
    if (night && dorms.length && (e.post !== 'build' || !adult(e))) {
      const D = dwellers(), n = D.indexOf(e), r = dorms[Math.floor(n / 4) % dorms.length], bx = r.x0 + 4 + (n % 4) * 6.5;
      if (goTo(e, r.f, bx)) { e.sleep = 1; e.txt = 'Спит'; } else e.sleep = 0;
      return;
    }
    e.sleep = 0;
    if (e.grief > 0) e.grief--;
    if (e.soc && social(e)) return;
    /* вечер: работа кончилась — взрослые собираются в жилом отсеке: болтают, пьют чай, поют (пары — socials) */
    if (eve() && adult(e) && e.post !== 'scout' && dorms.length && !st.leak && !(e.job && e.job.k === 'bury')) {
      const r = dorms[e.id % dorms.length];
      if (goTo(e, r.f, r.x0 + 4 + ((e.id * 7) % 20))) { e.idle = 1; e.txt = e.grief > 0 ? 'Горюет' : 'Отдыхает вечером'; if ((S.frame + e.id * 23) % 160 === 0) emo(e, e.grief > 0 ? 'down' : rnd() < .5 ? 'coffee' : 'talk', 60); }
      else e.txt = 'Идёт отдыхать';
      return;
    }
    /* дети играют у жилого отсека, к 16 годам начинают работать */
    if (!adult(e)) { const r = dorms[0] || roomAt(0, 0); if (r) { const x = r.x0 + 4 + ((((S.frame / 700) | 0) + e.id * 7) % 20); if (goTo(e, r.f, x)) { e.txt = e.age < 3 ? 'Ползает' : 'Играет'; if ((S.frame + e.id * 31) % 200 < 6) e.jump = e.age >= 4; } else e.txt = e.age < 3 ? 'Ползает' : 'Бегает'; } return; }
    /* похороны — дело любого взрослого, не только без работы: кто ближе и свободен, берёт тело */
    if (e.job && e.job.k === 'bury') { if (st.raid || (st.rad && st.rad.on) || !buryable(e.job.o)) e.job = null; else { bury(e, e.job); return; } }
    if (e.post === 'scout') { e.txt = 'Отдыхает после пустоши'; const r = roomAt(Math.max(0, floorOf(e)), 0) || roomAt(0, 0); if (r && goTo(e, r.f, r.x0 + 12 + (e.id % 4) * 3)) e.idle = 1; return; }   /* разведчик дома: работу не сбрасывать */
    if (e.post === 'build' || e.post == null) { doJobs(e); return; }
    const r = byId(e.post);
    if (!r || !done(r)) { e.post = null; return; }
    if (!reach(r.f)) { doJobs(e); return; }
    const k = staff(r).indexOf(e), wx = r.x0 + 6 + k * 7 + .5;
    if (goTo(e, r.f, Math.min(r.x0 + RW - 3, wx))) {
      e.txt = 'Работает: ' + TYPES[r.type].n; e.dir = (k & 1) ? -1 : 1;
      if ((S.frame + e.id * 37) % 500 === 0 && staff(r).length > 1) { e.dir = k & 1 ? 1 : -1; emo(e, rnd() < .6 ? 'talk' : 'up', 50); }   /* перекидываются словом за работой */
      if ((S.frame + e.id * 13) % 240 < 60) { e.act = 'dig'; e.at = 10; }
    } else e.txt = 'Идёт на работу';
  }
  function doJobs(e) {
    if (!e.job || S.frame - (e.jobF | 0) > 240) { e.job = jobFor(e); e.jobF = S.frame; }
    const j = e.job;
    if (!j) { e.txt = 'Отдыхает'; const r = roomAt(Math.max(0, floorOf(e)), 0) || roomAt(0, 0); if (r && goTo(e, r.f, r.x0 + 10 + (e.id % 4) * 3)) e.idle = 1; return; }
    if ((j.k === 'lid' && (st.raid || (st.rad && st.rad.on))) || (j.k === 'scav' && (st.raid || st.rad || st.quake || (Sky.Y.night || 0) > .5))) { e.job = null; return; }
    if (j.k === 'bury') { bury(e, j); return; }
    const nm = { mop: 'Собирает лужу', repair: 'Чинит поломку', leak: 'Перекрывает течь', fix: 'Чинит свод', clean: 'Разбирает завал', armor: 'Укрепляет свод', up: 'Модернизирует', well: 'Углубляет колодец', scav: 'Собирает железо наверху', lid: 'Чинит люк' }[j.k];
    if (goTo(e, j.f, j.x)) { e.txt = nm; work(e, j); } else e.txt = nm + ' — идёт';
  }

  const emo = (e, k, t) => { e.emo = { k, t: t || 90 }; };
  const eve = () => { const n = Sky.Y.night || 0; return n > .12 && n <= .55 && !st.raid && !(st.rad && st.rad.on); };   /* сумерки — свободное время */
  /* ---------- разведка: на пустошь ходят только те, кого послал игрок ---------- */
  const bagHas = (b) => b && (b.parts || b.food || b.water || b.med || b.stone || b.wood || b.art.length);
  function scoutTargets(e) {
    const L = [];
    for (const o of S.ents) if (o.wait && !o.dying) L.push({ k: 'help', o, x: o.x, pr: 3 });
    for (const c of st.caches) if (!c.open) L.push({ k: 'cache', c, x: c.x, pr: 1.5 });
    for (const a of st.arts) L.push({ k: 'art', a, x: a.x, pr: 1.6 });
    for (const w of st.wrecks || []) if (w.parts > 0 && w.fire <= 0) L.push({ k: 'wreck', w, x: w.x - w.d * 4, pr: 2 });   /* догоревшие обломки — на детали */
    for (const w of st.springs || []) if (w.w >= 1 && !(e.bag && e.bag.water >= 6 + 3 * (e.ga | 0))) L.push({ k: 'spring', w, x: w.x, pr: st.res.water < 25 ? 3 : 1.3 });
    if (typeof Fauna !== 'undefined' && !(e.bag && e.bag.food >= 8 + 4 * (e.ga | 0))) for (const b of Fauna.list) if (!b.baby && (Fauna.KINDS[b.k] || {}).meat && !Fauna.KINDS[b.k].beast) L.push({ k: 'hunt', b, x: b.x, pr: st.res.food < 25 ? 2.5 : 1.2 });   /* дичь на пустоши — в еду убежища */
    /* железо и обломки поверх родной земли (развалины, вышки, машины, воронки): собрать на стройку — земля станет чистой */
    const full2 = e.bag && ((e.bag.stone | 0) + (e.bag.wood | 0)) >= 16 + 6 * (e.ga | 0);
    for (let x = 3; x < S.W - 3; x++) { if (Math.abs(x - st.wx) < 3) continue; const g0 = st.gtop && st.gtop[x] != null ? st.gtop[x] : st.surf; for (let y = st.surf - 20; y < st.top0 - 2; y++) { const i = idx(x, y), t = S.A.type[i]; if (t === E.AIR || KIND[t] === K.GAS) continue; if (prot.has(i) || st.own[i] || S.A.fl[i]) break; if (t === E.METAL) { L.push({ k: 'metal', c: i, x: x + .5, pr: 1.1 }); break; } if (!full2 && y < g0 && RUB[t]) { L.push({ k: 'rub', c: i, x: x + .5, pr: .9 }); break; } break; } }
    let best = null, bs = 1e9; for (const t of L) { const d = Math.abs(t.x - e.x) / t.pr + (t.x > st.safeR ? 10 : 0); if (d < bs) { bs = d; best = t; } }
    return best;
  }
  const RUB = {}; RUB[E.STONE] = 'stone'; RUB[E.GRAVEL] = 'stone'; RUB[E.WOOD] = 'wood';
  function scout(e) {
    const bag = e.bag || (e.bag = { parts: 0, food: 0, water: 0, med: 0, art: [] }), f = floorOf(e), nt = Sky.Y.night || 0;
    const full = bag.parts >= 10 + 5 * (e.ga | 0) || bag.water >= 6 + 3 * (e.ga | 0) || (bag.stone | 0) + (bag.wood | 0) >= 16 + 6 * (e.ga | 0), hurt = e.hp < 45, late = nt > .3, danger = !!(st.raid || (st.rad && st.rad.on) || st.quake);
    if (f === -1 && !e.lad) { const foe0 = S.ents.find((o) => hostile(o) && floorOf(o) === -1 && Math.abs(o.x - e.x) < 14 && Math.abs(o.y - e.y) < 9); if (foe0) { fightTo(e, foe0, hdmg(e)); e.txt = isWild(foe0) ? 'Бьётся с диким роботом до конца' : 'Бьётся с мутантом до конца'; return true; } }   /* враг вплотную — не бежит, бьётся */
    if (full || hurt || late || danger || st.won) {
      if (f === -1) { e.sct = null; e.scWait = S.frame + 600; e.txt = hurt ? 'Ранен — ковыляет к люку' : danger ? 'Бежит в укрытие' : full ? 'Несёт добычу домой' : 'Темнеет — идёт домой'; goTo(e, 0, st.wx + 4); return true; }
      if (bagHas(bag)) unload(e);
      return false;   /* дома — обычный распорядок: сон, лазарет */
    }
    /* дома после бегства — отдышаться; у люка враг — не выходить (иначе вверх-вниз по лестнице без конца) */
    if (f !== -1 && (S.frame < (e.scWait | 0) || S.ents.some((o) => hostile(o) && floorOf(o) === -1 && Math.abs(o.x - st.wx) < 45))) { if (bagHas(bag)) unload(e); return false; }
    if (f !== -1) { e.txt = 'Собирается на пустошь'; goTo(e, -1, st.wx + 6); return true; }
    /* застрял у ступеньки или обломков: подпрыгнуть, а если долго — бросить цель */
    if (!e.idle && Math.abs(e.x - (e.stX || 0)) < .15) { e.stN = (e.stN | 0) + 1; if (e.stN % 40 === 0) e.jump = true; if (e.stN > 200) { e.stN = 0; e.sct = null; e.sctF = S.frame + 600; } } else { e.stN = 0; e.stX = e.x; }
    /* враг рядом: вооружённый и здоровый — бьёт, иначе бежит к люку */
    const foe = S.ents.filter((o) => hostile(o) && floorOf(o) === -1 && Math.abs(o.x - e.x) < 34).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0];
    if (foe) {
      const close = Math.abs(foe.x - e.x) < 4;
      if (true) { fightTo(e, foe, hdmg(e)); e.txt = isWild(foe) ? 'Бьётся с диким роботом' : 'Бьётся с мутантом'; if (!e.foeSeen) { e.foeSeen = 1; emo(e, 'alert', 60); } return true; }
      e.txt = isWild(foe) ? 'Убегает от дикого робота' : 'Убегает от мутанта'; emo(e, 'alert', 30); e.scWait = S.frame + 1800; goTo(e, 0, st.wx + 4); return true;
    }
    e.foeSeen = 0;
    if (!e.sct || S.frame - (e.sctF | 0) > 150) { e.sct = scoutTargets(e); e.sctF = S.frame; }
    const t = e.sct;
    const tx = t ? t.x : Math.min(S.W - 8, st.safeR + 40 + (e.id * 37) % 80);
    /* аномалия на пути: встать на краю, бросить гайку, ждать, пока разрядится */
    const an = st.anoms.find((a) => a.cd <= 0 && Math.abs(a.x - e.x) < ANOM[a.k].r + 5 && Math.sign(a.x - e.x) === Math.sign(tx - e.x) && Math.abs(tx - e.x) > Math.abs(a.x - e.x) - 2);
    if (an) { e.idle = 1; e.goal = null; e.dir = an.x > e.x ? 1 : -1; e.txt = 'Бросает гайку в «' + ANOM[an.k].n + '»'; if ((e.nutT = (e.nutT | 0) - 1) <= 0) { e.nutT = 50; nut(an); e.act = 'dig'; e.at = 10; } return true; }
    if (!t) { e.txt = 'Обходит пустошь'; goTo(e, -1, tx); return true; }
    if (t.k === 'hunt') { if (Fauna.list.indexOf(t.b) < 0) e.sct = null; else hunt(e, t.b, bag); return true; }
    e.txt = { help: 'Бежит на помощь', cache: 'Идёт к тайнику', art: 'Идёт за находкой', metal: 'Собирает железо', rub: 'Разбирает обломки на стройку', spring: 'Идёт к роднику за водой', wreck: 'Разбирает обломки самолёта' }[t.k];
    if (!goTo(e, -1, t.x)) return true;
    e.act = 'dig'; e.at = 10; e.wt = (e.wt | 0) + 1; if (e.wt < (t.k === 'metal' ? 10 : 20)) return true; e.wt = 0; e.sct = null;
    if (t.k === 'help') { const o = t.o; o.wait = 0; o.arr = 1; o.safe = 1; emo(o, 'heart'); emo(e, 'up'); note(e.name + ' ' + gn(e, 'спас', 'спасла') + ' выжившего: ' + o.name + ' идёт в убежище', true); }
    else if (t.k === 'cache') { if (!t.c.open) openCache(e, t.c); }
    else if (t.k === 'wreck') { const w = t.w, n = Math.min(w.parts, 3); if (n > 0) { w.parts -= n; bag.parts += n; spark(idx(Math.round(e.x + e.dir), Math.round(e.y) - 3)); if (w.parts <= 0) { if (w.k === 'ufo') bag.art.push('core', 'core'); note(e.name + ' ' + gn(e, 'разобрал', 'разобрала') + ' обломки ' + (w.k === 'ufo' ? 'тарелки: странные детали и два ядрышка' : 'самолёта до последнего винта'), false); } } }
    else if (t.k === 'spring') { const n = Math.floor(Math.min(t.w.w, 6 + 3 * (e.ga | 0) - bag.water)); if (n > 0) { t.w.w -= n; bag.water += n; emo(e, 'up', 40); } }
    else if (t.k === 'art') { const k = st.arts.indexOf(t.a); if (k >= 0) { st.arts.splice(k, 1); bag.art.push(t.a.k); emo(e, 'spark'); note(e.name + ' ' + gn(e, 'нашёл', 'нашла') + ' на пустоши: ' + ART[t.a.k].n, false); } }
    else if (t.k === 'rub' || t.k === 'metal') {   /* берёт кусок и соседние такие же (до 4 клеток за раз) */
      const cx = t.c % S.W, cy = (t.c / S.W) | 0; let n = 0;
      for (let dy = -2; dy <= 1 && n < 4; dy++) for (let dx = -1; dx <= 1 && n < 4; dx++) { const x = cx + dx, y = cy + dy; if (x < 2 || x > S.W - 3) continue; const i = idx(x, y), u = S.A.type[i]; if (prot.has(i) || st.own[i] || S.A.fl[i]) continue;
        if (u === E.METAL) { S.put(i, E.AIR); bag.parts++; n++; } else if (RUB[u] && y < (st.gtop ? st.gtop[x] : st.surf)) { S.put(i, E.AIR); bag[RUB[u]] = (bag[RUB[u]] | 0) + 1; n++; } }
      if (n && rnd() < .5) dust(t.c);
    }
    return true;
  }
  /* охота: догнать и забить (с ружьём — издали), тушу разделать — мясо в сумку, дома станет едой */
  function hunt(e, b, bag) {
    if (b.dead) { const n = Fauna.butcher(b) * 4; bag.food += n; e.sct = null; emo(e, 'up', 40); note(e.name + ' ' + gn(e, 'добыл', 'добыла') + ' ' + Fauna.KINDS[b.k].va + ': +' + n + ' еды в сумке', false); return; }
    const d = Math.abs(b.x - e.x), rg = [3, 3, 16, 26][e.gw | 0]; e.txt = 'Охотится на ' + Fauna.KINDS[b.k].va;
    if (d > rg - 1 || Math.abs(b.y - e.y) > 8) { goTo(e, -1, b.x); return; }
    e.idle = 1; e.goal = null; e.dir = b.x > e.x ? 1 : -1;
    if ((e.hnt = (e.hnt | 0) - 1) > 0) return; e.hnt = rg > 3 ? 60 : 24;
    if (rg > 3) { const hit = rnd() < .65; st.tracers.push({ x0: e.x + e.dir * 2, y0: e.y - 5, x1: b.x + (hit ? 0 : (rnd() - .5) * 8), y1: b.y - 2, t: 0 }); if (S.sfx) S.sfx('pop', .4); if (hit) Fauna.hurt(b, 40, e.id); }
    else { e.act = 'dig'; e.at = 10; Fauna.hurt(b, hdmg(e), e.id); }
  }
  function unload(e) {
    const b = e.bag, g = []; e.bag = null; st.trips = (st.trips | 0) + 1;
    if (b.parts) { gainParts(b.parts); g.push('детали +' + b.parts); }
    if (b.water) { addRes('water', b.water * 2); g.push('вода +' + b.water * 2); }
    if (b.food) { addRes('food', b.food); g.push('еда +' + b.food); }
    if (b.med) { st.items.med += b.med; g.push('аптечки +' + b.med); }
    if (b.stone) { st.soil = Math.min(SOIL_CAP, st.soil + b.stone * 2); const p = Math.round(b.stone * .25); if (p) gainParts(p); g.push('камень и щебень: грунт +' + b.stone * 2 + (p ? ', детали +' + p : '')); }
    if (b.wood) { const p = Math.max(1, Math.round(b.wood * .2)); gainParts(p); g.push('дерево: детали +' + p); }
    for (const k of b.art) { st.items.art[k]++; g.push(ART[k].n.toLowerCase()); }
    emo(e, 'money', 70); note(e.name + ' ' + gn(e, 'вернулся', 'вернулась') + ' с пустоши: ' + g.join(', '), false);
  }
  /* пока на пустоши разведчики — там что-то происходит: засада, сброс груза на парашюте, выживший в беде, падает самолёт */
  function wasteEvents() {
    const sc = S.ents.filter((e) => e.bunk && !e.dying && e.post === 'scout' && floorOf(e) === -1 && !e.lad);
    if (!sc.length || st.won) { st.wxT = Math.max(st.wxT | 0, 600); return; }
    if ((st.wxT = (st.wxT | 0) - 1) > 0) return;
    const y = year(), gr = Math.min(1, y / 120);   /* засады чаще с годами */
    st.wxT = Math.round((34 - 12 * gr + rnd() * 20) * 60);
    const e = sc[(rnd() * sc.length) | 0], side = e.x < S.W / 2 ? 1 : (rnd() < .5 ? 1 : -1), at = (d) => Math.max(4, Math.min(S.W - 5, Math.round(e.x + side * d))), r = rnd(), amb = .2 + .18 * gr;
    if (r < amb) {
      const bot = y >= 25 && rnd() < .35, n = bot ? 1 : 1 + (rnd() < .4 + y / 600 ? 1 : 0);
      for (let k = 0; k < n; k++) { const x = at(40 + k * 6); if (bot) S.spawnEnt(x, groundY(x) - 1, false, ...botF(true)); else S.spawnEnt(x, groundY(x) - 1, false, 'mutant', People.FORMS.mutant.abil); }
      emo(e, 'alert', 90); note('Засада на пустоши: ' + (bot ? 'дикий робот' : n > 1 ? 'мутанты' : 'мутант') + ' рядом с ' + e.name, true);
    } else if (r < amb + .24) {
      const x = at(25 + rnd() * 40); st.drops = st.drops || []; st.drops.push({ x, y: st.surf - 70, sw: rnd() * 6 }); note('С неба на парашюте спускается ящик — старый автоматический сброс', true);
    } else if (r < amb + .46) {
      const x = at(55 + rnd() * 25); S.spawnEnt(x, groundY(x) - 1, false, People.randomForm(), null); const o = S.ents[S.ents.length - 1]; o.bunk = 1; o.wait = 1; o.post = null;
      const mx = Math.max(4, Math.min(S.W - 5, x + side * 14)); S.spawnEnt(mx, groundY(mx) - 1, false, 'mutant', People.FORMS.mutant.abil);
      note('На пустоши кто-то зовёт на помощь: за ' + gn(o, 'ним', 'ней') + ' гонится мутант', true);
    } else {
      const x = at(30 + rnd() * 30); for (let k = 0; k < 4; k++) pile(x + k * 3 - 4, 5); S.blast(x, groundY(x) - 2, 5, 1, { br: .9, fire: 1.1 }); if (S.sfx) S.sfx('boom', .7);
      note('Совсем рядом рухнул старый самолёт: в обломках железо', true);
    }
  }
  function drops() {
    for (let k = (st.drops || []).length - 1; k >= 0; k--) { const d = st.drops[k]; d.y += .12; d.sw += .03; const gy = groundY(d.x); if (d.y >= gy - 1) { st.drops.splice(k, 1); st.caches.push({ x: d.x, open: false, gy }); } }
  }
  /* ---------- жизнь внутри: разговоры, шутки, ссоры и драки, песни; пожары, поломки, течи ---------- */
  const TOPIC = ['кто съел последнюю банку тушёнки', 'чья очередь чистить фильтры', 'стоит ли вообще выходить наверх', 'чья смена у генератора', 'кто храпит в жилом отсеке', 'старую карту города', 'громкую музыку ночью'];
  function socials() {
    const D = dwellers().filter((e) => inside(e) && !e.sleep && !e.soc && !e.lad && !e.wait && !e.arr && !e.ctl && e.hp > 40);
    if (D.length < 2 || st.raid) return;
    const a = D[(rnd() * D.length) | 0], N = D.filter((o) => o !== a && floorOf(o) === floorOf(a) && Math.abs(o.x - a.x) < 50), b = N[(rnd() * N.length) | 0];
    if (!b) return;
    const kids = !adult(a) && !adult(b), pair = a.mate === b.id, r = rnd();
    const k = kids ? 'chase' : pair && r < .5 ? 'love' : r < .38 ? 'chat' : r < .56 ? 'joke' : r < .74 ? 'argue' : r < .86 && adult(a) ? 'song' : 'chat';
    const t = 200 + rnd() * 200, mx = (a.x + b.x) / 2;
    a.soc = { k, w: b.id, t, x: mx - 1.6, lead: 1 }; b.soc = { k: k === 'song' ? 'listen' : k, w: a.id, t, x: mx + 1.6 };
    if (k === 'argue') a.soc.topic = TOPIC[(rnd() * TOPIC.length) | 0];
    if (k === 'song') for (const o of D) if (o !== a && o !== b && floorOf(o) === floorOf(a) && Math.abs(o.x - a.x) < 40 && rnd() < .6) o.soc = { k: 'listen', w: a.id, t, x: a.x + (o.x > a.x ? 2 : -2) * (1 + rnd() * 2) };
  }
  function social(e) {
    const s = e.soc, o = Life.byId(s.w);
    if (--s.t <= 0 || !o || o.dying || (Sky.Y.night || 0) > .55 && adult(e)) { e.soc = null; return false; }
    const TX = { chat: 'Болтает', joke: 'Смеётся', argue: 'Спорит', love: 'Обнимается', song: 'Поёт под гитару', listen: 'Слушает песню', chase: 'Играет в догонялки', brawl: 'Дерётся', part: 'Разнимает драку' };
    if (s.k === 'chase') { const x = o.x + (e.id < o.id ? 3 : -3) * Math.sin(S.frame / 40 + e.id); goTo(e, floorOf(o), Math.max(st.wx + 2, x)); e.txt = TX.chase; if ((S.frame + e.id * 11) % 70 === 0) e.jump = true; return true; }
    if (!goTo(e, floorOf(o), s.k === 'listen' ? s.x : s.x)) { e.txt = 'Идёт к ' + (o.name || ''); return true; }
    e.dir = o.x > e.x ? 1 : -1; e.txt = TX[s.k] + (s.k === 'argue' && s.topic ? ': ' + s.topic : s.k === 'chat' || s.k === 'love' ? ' с ' + o.name : '');
    const tick = (S.frame + e.id * 17) % 80 === 0;
    if (s.k === 'chat' && tick) emo(e, rnd() < .7 ? 'talk' : 'coffee', 50);
    else if (s.k === 'joke' && tick) emo(e, s.lead ? 'talk' : 'up', 50);
    else if (s.k === 'love' && tick) emo(e, 'heart', 60);
    else if (s.k === 'song' && (S.frame + e.id) % 50 === 0) { emo(e, 'note', 45); if (S.sfx && rnd() < .3) S.sfx('pop', .2); }
    else if (s.k === 'listen' && tick && rnd() < .4) emo(e, 'up', 40);
    else if (s.k === 'argue') {
      if (tick) emo(e, rnd() < .5 ? 'shake' : 'down', 50);
      if (s.lead && s.t < 80 && !s.esc && (s.esc = 1) && rnd() < .3 && adult(o)) {   /* ссора переходит в драку; рядом кто-то разнимает */
        s.k = 'brawl'; s.t = 240; if (o.soc) { o.soc.k = 'brawl'; o.soc.t = 240; }
        note('Драка: ' + e.name + ' и ' + o.name + ' не поделили ' + (s.topic || 'что-то'), true);
        const p = dwellers().find((q) => q !== e && q !== o && adult(q) && floorOf(q) === floorOf(e) && !q.sleep && Math.abs(q.x - e.x) < 40); if (p) p.soc = { k: 'part', w: e.id, t: 240, x: e.x + 1 };
      }
    } else if (s.k === 'brawl') {
      e.act = 'dig'; e.at = 10; if (tick) emo(e, 'shake', 40);
      if (Math.abs(o.x - e.x) < 3.2 && rnd() < .03 && o.hp > 25) { o.hp -= 4; o.hurt = 6; if (S.sfx) S.sfx('crack', .3); }
      if (S.ents.some((q) => q.soc && q.soc.k === 'part' && q.soc.w === e.id && Math.abs(q.x - e.x) < 3) && s.t > 60) s.t = 60;
    } else if (s.k === 'part' && tick) emo(e, 'alert', 40);
    if (s.k !== 'chase' && s.k !== 'brawl') e.idle = 1;
    return true;
  }
  /* происшествия: раз в пару минут — пожар, поломка машины или течь с потолка */
  function incidents() {
    if (st.leak) { const r = byId(st.leak.r); if (!r) st.leak = null; else if ((st.leak.t = (st.leak.t | 0) + 1) % 7 === 0) { const i = idx(st.leak.x, yT(r.f) + 1); if (S.A.type[i] === E.AIR) S.put(i, E.WATER); } }
    for (const r of st.rooms) if (r.fire > 0) {
      r.fa = (r.fa | 0) + 1; r.fire = r.fa < 1500 ? Math.min(900, r.fire + .6) : r.fire - 2;   /* сам выгорает примерно за минуту; машина после — сломана */
      if (r.fire <= 0) { r.fire = 0; r.fa = 0; r.broken = 1; note('Пожар выгорел сам: ' + TYPES[r.type].n + ' сломан' + (r.type === 'food' ? 'а' : '') + ', нужен ремонт', true); continue; }
      if (S.frame % 30 === 0) for (const e of S.ents) if (!e.dying && floorOf(e) === r.f && e.x > r.x0 && e.x < r.x0 + RW) { e.hp -= r.fire / 300; e.hurt = 4; if (e.hp <= 0) S.die(e, 'fire', 'сгорел при пожаре'); }
    }
    if ((st.incT = (st.incT == null ? 70 * 60 : st.incT) - 1) > 0 || st.raid || st.won) return;
    st.incT = Math.round((70 + rnd() * 80) * 60);
    const R = st.rooms.filter((r) => done(r) && !r.fire && !r.broken); if (!R.length) return;
    const r0 = R[(rnd() * R.length) | 0], q = rnd();
    if (q < .35) { const r = R.find((x) => x.type === 'power' || x.type === 'shop') || r0; r.fire = 200; note('Пожар: ' + TYPES[r.type].n + ' (этаж ' + (r.f + 1) + ')! Все на тушение', true); if (S.sfx) S.sfx('crack', .7); }
    else if (q < .7) { const M = R.filter((x) => TYPES[x.type].res); if (!M.length) return; const r = M[(rnd() * M.length) | 0]; r.broken = 1; note('Поломка: ' + TYPES[r.type].n + ' встал' + (r.type === 'food' ? 'а' : '') + '. Нужен ремонт (2 детали)', true); }
    else if (!st.leak) { st.leak = { r: r0.id, x: r0.x0 + 4 + ((rnd() * (RW - 8)) | 0), hp: 10, t: 0 }; note('Течь с потолка: ' + TYPES[r0.type].n + '. Кто-то должен перекрыть', true); }
  }
  /* ---------- роботы, мутанты, торговец (sim.js: npcThink → сюда) ---------- */
  function npc(e) {
    if (!on) return false;
    if (e.npc === 'trader') { traderThink(e); return true; }
    if (e.npc === 'robot' && !isWild(e)) {
      if (!e.bunk) return false;
      if (e.lad) { climb(e); return true; }
      /* враг внутри или у люка — в бой */
      const foe = S.ents.filter((o) => hostile(o) && (inside(o) || Math.abs(o.x - st.wx) < 25)).sort((a, b) => Math.abs(a.x - e.x) + Math.abs(a.y - e.y) - Math.abs(b.x - e.x) - Math.abs(b.y - e.y))[0];
      if (foe) { e.job = null; fightTo(e, foe, 26); return true; }
      if (st.won) { goTo(e, -1, st.wx + 4 + (e.id % 6) * 3); e.txt = 'Стоит у люка'; return true; }
      if (floorOf(e) === -1 && !(e.job && e.job.f === -1)) { e.txt = 'Возвращается'; goTo(e, 0, st.wx + 4); return true; }
      doJobs(e); return true;
    }
    if (e.npc === 'mutant') { mutInit(e); if (mkOf(e) === 5 && Sky.Y.night < .3 && floorOf(e) === -1) { e.gone = 1; return true; } }   /* тень тает с рассветом */
    if (e.npc === 'mutant' || isWild(e)) return hunter(e);
    return false;
  }
  /* мутант и дикий робот: бьют людей и их роботов; если все внизу — ломают люк и лезут */
  function hunter(e) {
    if (e.lad) { climb(e); return true; }
    if (e.back > 0) { e.back--; e.idle = 0; e.goal = null; e.txt = 'Отскакивает'; return true; }   /* тощий: ударил — отскочил */
    if (e.npc === 'mutant' && MK[mkOf(e)].gaze && (e.gz = (e.gz | 0) - 1) <= 0) {   /* глазастый: взгляд издали — человек цепенеет */
      const v = S.ents.find((o) => !o.dying && !o.npc && !o.lad && floorOf(o) === floorOf(e) && Math.abs(o.x - e.x) < 18 && Math.abs(o.x - e.x) > 3);
      if (v) { e.gz = 240; v.stun = Math.max(v.stun || 0, 60); v.txt = 'Оцепенел под взглядом'; emo(v, 'alert', 60); afx('gaze', e.x, e.y - 9, v.x, v.y - 9, 40); } else e.gz = 30;
    }
    const prey = S.ents.filter((o) => !o.dying && !o.z && o.npc !== 'mutant' && !isWild(o) && !o.out).sort((a, b) => Math.abs(a.x - e.x) + Math.abs(a.y - e.y) * 2 - Math.abs(b.x - e.x) - Math.abs(b.y - e.y) * 2);
    const mf = floorOf(e), same = prey.find((o) => floorOf(o) === mf && Math.abs(o.x - e.x) < 120), dmg = isWild(e) ? ({ wild_saw: 28, wild_heavy: 24 }[e.form] || 20) : MK[mkOf(e)].dmg;
    if (same) { fightTo(e, same, dmg); return true; }
    /* живых рядом нет — жрёт тело, если оно недалеко на том же уровне */
    if (e.npc === 'mutant') {
      const b = e.meal != null && S.ents.find((o) => o.id === e.meal && isBody(o)) || S.ents.filter((o) => isBody(o) && floorOf(o) === mf && Math.abs(o.x - e.x) < 45).sort((p, q) => Math.abs(p.x - e.x) - Math.abs(q.x - e.x))[0];
      if (b && floorOf(b) === mf) {
        e.meal = b.id;
        if (Math.abs(b.x - e.x) > 1.6) { e.dir = b.x > e.x ? 1 : -1; e.idle = 0; e.goal = b.x; e.txt = 'Идёт к телу'; return true; }
        e.idle = 1; e.goal = null; e.dir = b.x > e.x ? 1 : -1; e.txt = 'Жрёт тело'; e.act = 'dig'; e.at = 10; chew(b, 2.2, e); return true;
      }
      e.meal = null;
    }
    if (mf === -1 && prey.some((o) => inside(o)) && !st.won) {
      /* к люку: закрыт — ломает, открыт или сорван — лезет вниз */
      const hx = st.wx + 2.5;
      if (Math.abs(e.x - hx) > 1.5) { e.dir = hx > e.x ? 1 : -1; e.idle = 0; e.goal = hx; e.txt = 'Идёт к люку'; return true; }
      if (!st.lid.broken && st.lid.open <= 0) { e.idle = 1; e.dir = -1; e.txt = 'Ломает люк'; if (e.atk <= 0 && rnd() < .04) { e.atk = 16; st.lid.hp -= isWild(e) ? 11 : 8 * (MK[mkOf(e)].lid || 1); if (S.sfx) S.sfx('crack', .5); if (st.lid.hp <= 0) { for (const i of lidCells()) S.put(i, E.AIR); st.lid.broken = true; note((isWild(e) ? 'Дикий робот сорвал' : 'Мутанты сорвали') + ' люк!', true); } } return true; }
      const tgt = prey.find((o) => inside(o)); goTo(e, Math.min(floorOf(tgt), st.deep), tgt.x); e.txt = 'Лезет в убежище'; return true;
    }
    if (mf >= 0 && prey.length) { const t = prey.find((o) => inside(o)) || prey[0]; goTo(e, floorOf(t), t.x); e.txt = 'Охотится'; return true; }
    return false;   /* людей нет — бродит, как в песочнице */
  }
  /* тела едят мутанты и звери: быстро, за полминуты-минуту. Съеденное — пятно крови и кости (клетки мира не трогаем) */
  const EAT_FULL = 1500;
  const isBody = (o) => o && o.dying && !o.npc && !o.z && o.dragBy == null && !o.gone && S.ents.indexOf(o) >= 0;
  function chew(b, n, who) {
    b.eaten = (b.eaten || 0) + n; if (S.frame % 20 === 0) st.puffs.push({ x: b.x + (rnd() - .5) * 2, y: b.y - 1, t: 70, d: 1 });
    if (b.eaten < EAT_FULL) return;
    b.gone = 1; (st.bones || (st.bones = [])).push({ x: b.x, y: b.y, f: S.frame }); if (st.bones.length > 30) st.bones.shift();
    if (b.bunk) note((who && who.npc === 'mutant' ? 'Мутанты сожрали тело' : 'Звери растащили тело') + (floorOf(b) === -1 ? ' на пустоши' : '') + ': ' + (b.name || 'житель'), false);
  }
  function eatBodies() {
    if (typeof Fauna === 'undefined' || !Fauna.ready) return;
    const B = S.ents.filter((o) => isBody(o) && floorOf(o) === -1);
    const CARN = { dog: 1, fox: 1, cat: 1, lion: 1, bear: 1 };
    for (const a of Fauna.list) {
      if (a.st !== 'scav') continue;
      const b = B.find((o) => Math.abs(o.x - a.sx) < 3);
      if (!b || a.dead || a.flee > 0) { Fauna.scav(a, null); continue; }
      if (a.chew && Math.abs(b.x - a.x) < 3) chew(b, (Fauna.KINDS[a.k].beast ? 2.5 : 1.2), a);
    }
    if (S.frame % 30 || !B.length) return;
    for (const b of B) {
      if (Fauna.list.filter((a) => a.st === 'scav' && Math.abs(a.sx - b.x) < 3).length >= 2) { for (const a of Fauna.list) if (a.st === 'scav' && Math.abs(a.sx - b.x) < 3) Fauna.scav(a, b.x); continue; }
      let best = null, bd = 90;
      for (const a of Fauna.list) { if (a.dead || a.baby || !CARN[a.k] || a.st === 'scav' || a.st === 'stalk' || a.st === 'eat' || a.st === 'swim' || a.flee > 0) continue; const d = Math.abs(a.x - b.x); if (d < bd && Math.abs(a.y - b.y) < 20) { bd = d; best = a; } }
      if (best) Fauna.scav(best, b.x);
      for (const a of Fauna.list) if (a.st === 'scav' && Math.abs(a.sx - b.x) < 3) Fauna.scav(a, b.x);   /* освежить таймер */
    }
  }
  function fightTo(e, t, dmg) {
    const tf = floorOf(t), how = e.npc === 'robot' ? (isWild(e) ? (t.npc ? 'разбит диким роботом' : 'убит диким роботом') : t.npc === 'robot' ? 'сломан роботом' : 'убит роботом') : e.npc === 'mutant' ? 'убит мутантом' : 'погиб в драке';
    if (floorOf(e) !== tf || e.lad) { goTo(e, Math.max(-1, Math.min(tf, st.deep)), t.x); e.txt = e.npc === 'mutant' ? 'Охотится' : 'Бежит на врага'; return; }
    const dx = t.x - e.x; e.dir = dx > 0 ? 1 : -1;
    /* самострел и винтовка бьют издали: встал, прицелился, выстрел (видна трасса); промах — мимо */
    const rng = e.npc ? 0 : [0, 0, 16, 26][e.gw | 0];
    if (rng && Math.abs(dx) > 3 && Math.abs(dx) < rng && Math.abs(t.y - e.y) < 9) {
      e.idle = 1; e.goal = null; e.txt = (e.gw | 0) === 3 ? 'Стреляет из винтовки' : 'Стреляет из самострела';
      if ((e.sht = (e.sht | 0) - 1) <= 0) { e.sht = (e.gw | 0) === 3 ? 50 : 75; const hit = rnd() < .7 + (e.mut && e.mut.eye ? .15 : 0); st.tracers.push({ x0: e.x + e.dir * 2, y0: e.y - 5, x1: t.x + (hit ? 0 : (rnd() - .5) * 8), y1: t.y - 4 + (hit ? 0 : (rnd() - .5) * 6), t: 0 }); if (S.sfx) S.sfx('crack', .45); if (hit) { S.hitEnt(e, t, dmg * .8, how); killNote(e, t); } }
      return;
    }
    if (Math.abs(dx) < 3.2 && Math.abs(t.y - e.y) < 9) { e.idle = 1; e.goal = null; e.txt = e.npc === 'mutant' ? 'Нападает' : 'Дерётся'; if (e.atk <= 0 && rnd() < .06) { S.hitEnt(e, t, dmg, how); afterHit(e, t); } }
    else { e.idle = 0; e.goal = t.x; }
  }

  /* грибник лопается облаком спор: кто рядом — может подхватить гниль */
  function spores(e) {
    afx('spore', e.x, e.y - 6, 0, 0, 90); let n = 0;
    for (const o of S.ents) if (!o.dying && !o.npc && Math.abs(o.x - e.x) < 7 && Math.abs(o.y - e.y) < 9 && rnd() < .35 * (1 - .2 * (o.ga | 0))) { if (addMut(o, 'rot', true)) n++; }
    note('Грибник лопнул облаком спор' + (n ? ': гниль подхватили ' + n : ''), n > 0);
  }
  function afterHit(e, t) {
    if (e.npc === 'mutant') { const K = MK[mkOf(e)]; if (K.run) e.back = 40; if (!t.npc && !t.dying && K.inf && rnd() < K.inf * (1 - .2 * (t.ga | 0))) addMut(t, 'rot'); }
    killNote(e, t);
  }
  function killNote(e, t) { if (!e.npc && t.dying && t.npc === 'mutant' && !t.kn) { t.kn = 1; note(e.name + ' ' + gn(e, 'убил', 'убила') + ': ' + (t.name || 'мутант'), false); emo(e, 'up', 60); } }
  /* ---------- пульт: житель под управлением игрока ---------- */
  function take(e) {
    const o = st.ctl != null ? Life.byId(st.ctl) : null; if (o) { o.ctl = 0; o.clm = 0; o.lad = null; }
    if (!e) { st.ctl = null; S.ctl = null; return; }
    st.ctl = e.id; S.ctl = e.id; e.ctl = 1; e.job = null; e.sleep = 0; e.goal = null; e.out = null; e.txt = 'Под управлением';
  }
  function control(e) {
    e.txt = 'Под управлением'; e.goal = null; e.sleep = 0;
    if (bagHas(e.bag) && floorOf(e) >= 0 && !e.lad) unload(e);
    const atWell = Math.abs(e.x - (st.wx + .5)) < 2.2, fy = Math.round(e.y), cf = floorOf(e);
    if (e.lad) {
      e.x = st.wx + .5; e.idle = 1;
      if (fy - 13 < st.surf + 2) lidOpen();
      e.clm = inp.u ? -CLIMB : inp.d ? CLIMB : 1e-3;
      if (fy <= st.surf - 1 && inp.u) { leaveLadder(e); e.x = st.wx + 2.5; e.y = st.surf - 1; return; }   /* долез до верха — выходит на поверхность */
      if (inp.l || inp.r) {
        if (fy <= st.surf - 1) { leaveLadder(e); e.x = st.wx + (inp.r ? 2.5 : -1.5); e.y = st.surf - 1; }
        else for (let f = 0; f <= st.deep; f++) if (Math.abs(fy - standY(f)) <= 1 && done(roomAt(f, 0)) && inp.r) { leaveLadder(e); e.y = standY(f); e.x = st.wx + 1.5; break; }
      }
      if (fy >= standY(st.deep) && inp.d) e.clm = 1e-3;
      return;
    }
    e.idle = inp.l || inp.r ? 0 : 1; if (inp.l) e.dir = -1; else if (inp.r) e.dir = 1;
    if ((inp.u || inp.d) && atWell && (cf >= 0 || Math.abs(fy - (st.surf - 1)) <= 2)) {
      if (inp.d && cf === -1 && !st.lid.broken) lidOpen();
      e.lad = { to: -2, y: fy, t: 0 }; e.x = st.wx + .5; e.clm = inp.u ? -CLIMB : CLIMB; return;
    }
    if (inp.u) { e.jump = true; inp.u = 0; }
    /* находка под ногами — подбирает сам */
    if (cf === -1) for (let k = st.arts.length - 1; k >= 0; k--) { const a = st.arts[k]; if (Math.abs(a.x - e.x) < 1.6 && Math.abs(a.gy - 1 - e.y) < 8) { st.arts.splice(k, 1); st.items.art[a.k]++; note(e.name + ' ' + gn(e, 'подобрал', 'подобрала') + ' находку: ' + ART[a.k].n, true); if (S.sfx) S.sfx('pop', .8); } }
    if (inp.a && !(e.atk > 0)) { e.atk = 14; act(e, fy); }
  }
  /* разговор со своими (кнопка «Говорить» на пульте): дружба и вражда, признание, свадьба, ребёнок. Каждый разговор с тем же человеком — не чаще раза в ~10 с */
  const relOf = (e, o) => (e.rel && e.rel[o.id]) || 0;
  function relAdd(e, o, v) { (e.rel || (e.rel = {}))[o.id] = relOf(e, o) + v; (o.rel || (o.rel = {}))[e.id] = relOf(o, e) + v * .8; }
  const freeMate = (e) => e.mate == null || !dwellers().some((o) => o.id === e.mate);
  function talkActs(e, o) {
    const r = relOf(o, e), mate = e.mate === o.id, grown = adult(e) && adult(o) && e.age >= 18 && o.age >= 18, w = e.fem ? e : o, kin = e.par === o.id || o.par === e.id || (e.par != null && e.par === o.par);
    return [
      ['chat', 'Поболтать', 'о жизни под землёй · дружба растёт понемногу', true],
      ['joke', 'Пошутить', 'смешно — сблизит, неудачно — обидит', true],
      ['hug', 'Обнять, поддержать', r >= 1 ? 'снимает тоску и страх' : 'сначала подружитесь', r >= 1],
      ['love', 'Признаться в чувствах', mate ? 'вы уже пара' : !grown || e.fem === o.fem || kin ? 'не для этого человека' : !freeMate(e) || !freeMate(o) ? 'у кого-то из вас уже есть пара' : r < 2.5 ? 'пока рано: сначала сблизьтесь (' + Math.max(0, r).toFixed(1) + ' из 2.5)' : 'может ответить взаимностью', grown && e.fem !== o.fem && !kin && freeMate(e) && freeMate(o) && r >= 2.5],
      ['wed', 'Сделать предложение', !mate ? 'сначала станьте парой' : e.mst >= 2 ? 'вы уже женаты' : r < 4 ? 'нужно больше любви (' + r.toFixed(1) + ' из 4)' : 'свадьба в убежище', mate && e.mst < 2 && r >= 4],
      ['baby', 'Завести ребёнка', !mate ? 'нужна пара' : w.preg != null ? 'уже ждёте ребёнка' : w.age > 44 ? 'поздно' : dwellers().length >= beds() ? 'нет свободной кровати — нужен жилой отсек' : st.res.food < 20 || st.res.water < 20 ? 'мало еды и воды' : r < 3 ? 'нужно больше любви' : 'появится через полгода', mate && w.preg == null && w.age <= 44 && dwellers().length < beds() && st.res.food >= 20 && st.res.water >= 20 && r >= 3],
      ['rude', 'Нагрубить', 'испортит отношения', true],
    ];
  }
  function talk(e, o, k) {
    const a = talkActs(e, o).find((q) => q[0] === k); if (!a || !a[3] || o.dying || e.dying) return '';
    const tk = e.tk || (e.tk = {}), soon = S.frame - (tk[o.id] || -1e9) < 600; tk[o.id] = S.frame;
    e.dir = o.x > e.x ? 1 : -1; o.dir = -e.dir; o.idle = 1; o.goal = null; o.tt = Math.max(o.tt | 0, 60);
    let t = '';
    if (k === 'chat') { relAdd(e, o, soon ? .1 : .6); emo(e, 'talk', 60); emo(o, 'talk', 60); t = soon ? o.name + ' уже наговорил' + gn(o, 'ся', 'ась') + ' с тобой' : e.name + ' и ' + o.name + ' поболтали'; }
    else if (k === 'joke') { const ok = rnd() < .6 + .08 * relOf(o, e); relAdd(e, o, ok ? (soon ? .2 : .9) : -.7); emo(o, ok ? 'note' : 'angry', 70); t = ok ? o.name + ' смеётся' : o.name + ' не оценил' + gn(o, '', 'а') + ' шутку'; }
    else if (k === 'hug') { relAdd(e, o, soon ? .1 : .5); emo(e, 'heart', 70); emo(o, 'heart', 70); if (o.mad > 0) o.mad = Math.max(0, o.mad - 600); t = e.name + ' обнимает ' + o.name; }
    else if (k === 'love') { if (rnd() < .45 + .12 * (relOf(o, e) - 2.5)) { e.mate = o.id; o.mate = e.id; e.mst = o.mst = 1; relAdd(e, o, 1); emo(e, 'heart', 170); emo(o, 'heart', 170); note(e.name + ' и ' + o.name + ' теперь пара', true); t = o.name + ': «Я тоже»'; } else { relAdd(e, o, -.6); emo(e, 'broken', 150); t = o.name + ' пока не готов' + gn(o, '', 'а') + ' — нужно больше тепла'; } }
    else if (k === 'wed') { e.mst = o.mst = 2; relAdd(e, o, 1); emo(e, 'heart', 280); emo(o, 'heart', 280); for (const q of dwellers()) if (q !== e && q !== o && Math.abs(floorOf(q) - floorOf(e)) < 1) emo(q, 'note', 150); note(e.name + ' и ' + o.name + ' поженились — праздник в убежище', true); t = 'Свадьба!'; }
    else if (k === 'baby') { const w = e.fem ? e : o; w.preg = Math.round(.75 * YEAR / 60); emo(e, 'heart', 120); emo(o, 'heart', 120); note(w.name + ' ждёт ребёнка', true); t = 'Скоро в убежище будет ребёнок'; }
    else if (k === 'rude') { relAdd(e, o, -1.2); emo(o, 'angry', 90); t = o.name + ' ' + gn(o, 'обиделся', 'обиделась'); if (e.mate === o.id && relOf(o, e) < 0) { e.mate = o.mate = null; e.mst = o.mst = 0; emo(o, 'broken', 200); note(e.name + ' и ' + o.name + ' расстались', true); } }
    return t;
  }
  const talkNear = (e) => dwellers().filter((o) => o !== e && !o.out && floorOf(o) === floorOf(e) && Math.abs(o.x - e.x) < 10).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x));
  /* «Действие» (E): драка, тайник, радиовышка, гайка в аномалию, иначе — копать и собирать железо перед собой */
  function act(e, fy) {
    e.act = 'dig'; e.at = 10;
    const foe = S.ents.find((o) => hostile(o) && Math.abs(o.x - e.x) < 3.6 && Math.abs(o.y - e.y) < 9);
    if (foe) { S.hitEnt(e, foe, (22 + 12 * (e.gw | 0)) * mutK(e, 'fight'), 'убит в драке'); killNote(e, foe); return; }
    const lost = S.ents.find((o) => o !== e && !o.dying && !o.npc && (o.trance > 0 || o.mad > 0) && Math.abs(o.x - e.x) < 4 && Math.abs(o.y - e.y) < 9);
    if (lost) { const tr = lost.trance > 0; lost.trance = 0; lost.mad = tr ? 0 : Math.max(0, lost.mad - 1800); lost.stun = 30; emo(lost, 'heart', 60); note(e.name + ' ' + gn(e, 'встряхнул', 'встряхнула') + ' ' + lost.name + (tr ? ': шёпот отпустил' : lost.mad > 0 ? ': немного пришёл в себя' : ': снова в своём уме'), false); return; }
    if (floorOf(e) === -1) {
      const sp = (st.springs || []).find((q) => Math.abs(q.x - e.x) < 3);
      if (sp) { const b = e.bag || (e.bag = { parts: 0, food: 0, water: 0, med: 0, art: [] }), n = Math.floor(Math.min(sp.w, 6 + 3 * (e.ga | 0) - b.water)); if (n > 0) { sp.w -= n; b.water += n; note(e.name + ' ' + gn(e, 'набрал', 'набрала') + ' воды: ' + b.water + ' фляг — неси вниз', false); if (S.sfx) S.sfx('pop', .6); } else note(b.water ? 'Фляги полны — неси вниз' : 'Родник пересох, наполнится через минуту', false); return; }
      const bst = typeof Fauna !== 'undefined' && Fauna.list.find((b) => (Fauna.KINDS[b.k] || {}).meat && !Fauna.KINDS[b.k].beast && Math.abs(b.x - e.x) < 4 && Math.abs(b.y - e.y) < 8);
      if (bst) { const b = e.bag || (e.bag = { parts: 0, food: 0, water: 0, med: 0, art: [] }); if (bst.dead) hunt(e, bst, b); else { Fauna.hurt(bst, hdmg(e), e.id); if (bst.dead) hunt(e, bst, b); } return; }
      const c = st.caches.find((q) => !q.open && Math.abs(q.x - e.x) < 2.8);
      if (c) { openCache(e, c); return; }
      if (!st.tower.fixed && !st.tower.down && Math.abs(st.tower.x + 1.5 - e.x) < 3.5) { if (spend(TOWER_COST)) { st.tower.fixed = true; st.radio = 1; ver++; note('Радиовышка работает: торговцы и выжившие найдут убежище чаще, ловятся сигналы', true); if (S.sfx) S.sfx('ok', .8); } else note('Чтобы починить вышку, нужно ' + TOWER_COST + ' деталей', false); return; }
      const a = st.anoms.filter((q) => Math.abs(q.x - e.x) < 12 && Math.abs(q.x - e.x) > 1).sort((p, q) => Math.abs(p.x - e.x) - Math.abs(q.x - e.x))[0];
      if (a && a.cd <= 0) { nut(a); note('Гайка: «' + ANOM[a.k].n + '» разрядилась — можно пройти', false); return; }
    }
    /* перед собой: железо — в детали, остальное — копает (металл убежища не трогает) */
    const cx = Math.floor(e.x) + e.dir;
    for (let k = 1; k <= 11; k++) {
      const i = idx(cx, fy - k + 1), t = S.A.type[i]; if (t === E.AIR || KIND[t] === K.LIQUID || KIND[t] === K.GAS || prot.has(i) || t === E.WALL || t === E.SKY) continue;
      if (t === E.METAL) { S.put(i, E.AIR); gainParts(1); note('+1 деталь', false); if (S.sfx) S.sfx('pop', .5); break; }
      if (KIND[t] === K.POWDER || t === E.STONE || t === E.WOOD || t === E.GLASS || t === E.ICE) { S.put(i, E.AIR); break; }
    }
  }

  /* ---------- пустошь: аномалии, находки, тайники, радиация на поверхности ---------- */
  /* вспышки воздействий (щупальца, перенос, циферблат, дуга тока…): живут d кадров, не сохраняются */
  function afx(k, x, y, x2, y2, d) { if (st.afx && st.afx.length < 40) st.afx.push({ k, x, y, x2, y2, t: 0, d }); }
  function nut(a) { a.cd = a.k === 'vortex' ? 260 : 220; a.zap = a.k === 'spark' ? 14 : 0; if (a.k === 'heat') flames(a, 8); if (S.sfx) S.sfx(a.k === 'spark' ? 'zap' : 'crack', .6); }
  function flames(a, n) { for (let k = 0; k < n; k++) { const xx = Math.round(a.x + (rnd() - .5) * 5), yy = a.gy - 1 - ((rnd() * 7) | 0); if (xx > 1 && xx < S.W - 2 && T(xx, yy) === E.AIR) S.put(idx(xx, yy), E.FIRE); } }
  /* пустошь обновляется сама: аномалия живёт 2–4 минуты, гаснет (последние 10 с не бьёт) и через минуту-полторы возникает в другом месте;
     вскрытые тайники через 3 минуты пропадают (новые приносят сбросы и выброс) */
  function wasteRenew() {
    const dd = Math.floor(Sky.day); if (st.anDay == null) st.anDay = dd;
    if (dd !== st.anDay) {   /* каждый новый день аномалии рассеиваются; иногда выпадает тихий день-два без них */
      st.anDay = dd; const n = st.anoms.length; st.anoms.length = 0; st.anomT = 300 + rnd() * 900;
      if (st.calm > 0) st.calm--; else if (rnd() < .22) st.calm = 1 + ((rnd() * 2) | 0);
      if (st.calm) note('Тихий день: аномалий на пустоши нет', true); else if (n) note('Новый день: аномалии рассеялись, к вечеру возникнут новые', false);
    }
    for (let k = st.anoms.length - 1; k >= 0; k--) { const a = st.anoms[k]; if (a.life == null) a.life = 7200 + rnd() * 7200; a.life -= 60; if (a.life <= 0) { st.anoms.splice(k, 1); note('Аномалия «' + ANOM[a.k].n + '» рассеялась', false); } }
    st.anomT = (st.anomT == null ? 3600 : st.anomT) - 60;
    if (!st.calm && st.anoms.length < 4 && st.anomT <= 0) {
      st.anomT = 3600 + rnd() * 2400; const ks = Object.keys(ANOM);
      for (let g = 0; g < 30; g++) {
        const x = Math.round(30 + rnd() * (S.W - 40)); if (x < Math.max(st.wx + 30, (st.safeR | 0) + 6) || st.anoms.some((q) => Math.abs(q.x - x) < 20)) continue;
        const a = { k: ks.find((q) => !st.anoms.some((o) => o.k === q)) || ks[(rnd() * ks.length) | 0], x, cd: 0, life: 7200 + rnd() * 7200 }; a.gy = groundY(x); st.anoms.push(a);
        note('На пустоши возникла аномалия «' + ANOM[a.k].n + '»', false); break;
      }
    }
    for (let k = st.caches.length - 1; k >= 0; k--) { const q = st.caches[k]; if (!q.open) continue; q.ot = (q.ot | 0) + 60; if (q.ot > 10800) st.caches.splice(k, 1); }
    for (const w of st.springs || []) w.w = Math.min(8, w.w + .1);
    /* по пустоши бродят звери — им тоже достаётся от аномалий */
    if (typeof Fauna !== 'undefined' && Fauna.ready && Fauna.list.filter((b) => !b.dead).length < 4 && rnd() < .2) { const x = Math.round(8 + rnd() * (S.W - 16)); if (Math.abs(x - st.wx) > 30) Fauna.spawn(['dog', 'fox', 'rabbit', 'rabbit', 'cat', 'chick', 'chick'][(rnd() * 7) | 0], x, groundY(x) - 1); }
  }
  function anomalies() {
    for (let k = (st.afx || []).length - 1; k >= 0; k--) if (++st.afx[k].t >= st.afx[k].d) st.afx.splice(k, 1);
    if (S.frame % 60 === 0) wasteRenew();
    for (const a of st.anoms) {
      if (a.cd > 0) a.cd--; if (a.zap > 0) a.zap--;
      if (a.cd > 0 || a.life < 600) continue;
      const R = ANOM[a.k].r;
      if (typeof Fauna !== 'undefined') for (const b of Fauna.list) { if (b.dead || Math.abs(b.y - (a.gy - 1)) > 8) continue; const bd = Math.abs(b.x - a.x); if (a.k === 'whisper' ? bd < ANOM.whisper.lure : bd < R) { faunaHit(a, b); if (a.cd > 0) break; } }
      if (a.cd > 0) continue;
      for (const e of S.ents) {
        if (e.dying || e.safe || e.lad || e.z) continue;
        const dx = a.x - e.x, ad = Math.abs(dx);
        if (a.k === 'whisper' && !e.npc && floorOf(e) === -1) { if (ad < ANOM.whisper.lure && !e.ctl && !(e.trance > 0) && !(e.mad > 0) && rnd() < .006) { e.trance = 900; note(e.name + ' ' + gn(e, 'услышал', 'услышала') + ' шёпот и идёт к нему', true); emo(e, 'alert', 60); } if (ad < 1.6) { a.cd = 600; afx('whisperIn', e.x, e.y - 9, 0, 0, 80); whisper(e); break; } continue; }
        if (ad > R + 1 || Math.abs(e.y - (a.gy - 1)) > 9) continue;
        if (a.k === 'blink' && ad < R) { a.cd = 300; a.zap = 12; blink(a, e); break; }
        if (a.k === 'flesh' && ad < R) afx('flesh', a.x, a.gy - 3, e.x, e.y - 8, 50);
        if (a.k === 'time' && ad < R) afx('time', e.x, e.y - 8, 0, 0, 70);
        if (a.k === 'flesh' && ad < R) { a.cd = 400; e.hurt = 10; if (S.sfx) S.sfx('crack', .5); if (e.npc === 'mutant') { e.hp = Math.max(e.hp, MK[mkOf(e)].hp); emo(e, 'alert', 40); } else if (e.npc) { e.hp -= 15; if (e.hp <= 0) S.die(e, 'slain', 'оплавлен «Плотью»'); } else flesh(e); break; }
        if (a.k === 'time' && ad < R) { a.cd = 500; timeHit(e); break; }
        if (a.k === 'vortex' && ad < 1.5 && !e.npc && rnd() < .004 && !(e.mut && e.mut.noarm)) { a.cd = 260; e.hp -= 30; e.hurt = 14; e.vy = -2; e.kx = (e.kx || 0) + (rnd() < .5 ? -1.5 : 1.5); afx('blood', e.x, e.y - 10, 0, 0, 34); if (e.hp > 0) { addMut(e, 'noarm', true); note('«Воронка» оторвала руку: ' + e.name + ' ' + gn(e, 'выжил', 'выжила'), true); } else S.die(e, 'slain', 'разорван «Воронкой»'); break; }
        if (a.k === 'vortex') { e.kx = (e.kx || 0) + Math.sign(dx) * .045; if (ad < 1.5) { e.hp -= e.npc === 'robot' ? .7 : 1.4; e.hurt = 6; e.vy = Math.min(e.vy, -.2); if (e.hp <= 0) S.die(e, 'slain', 'разорван «Воронкой»'); } }
        else if (a.k === 'heat' && ad < R) { a.cd = 220; flames(a, 12); afx('heat', e.x, e.y - 4, 0, 0, 40); e.hp -= e.npc === 'robot' ? 10 : 24; e.hurt = 12; if (S.sfx) S.sfx('crack', .6); if (e.hp <= 0) S.die(e, 'fire', 'сгорел в «Пекле»'); else if (!e.npc && rnd() < .4) addMut(e, 'burn'); break; }
        else if (a.k === 'spark' && ad < R) { a.cd = 160; a.zap = 14; afx('arc', a.x, a.gy - 14, e.x, e.y - 8, 18); e.hp -= e.npc === 'robot' ? 14 : 30; e.hurt = 12; e.stun = Math.max(e.stun || 0, 20); if (S.sfx) S.sfx('zap', .9); if (e.hp <= 0) S.die(e, 'slain', 'убит разрядом «Разрядника»'); else if (!e.npc && rnd() < .25) addMut(e, 'glow'); break; }
      }
    }
  }
  /* «Прокол»: переносит куда попало; изредка смыкается на полпути, изредка за человеком выходит его Тень */
  function blink(a, e) {
    if (S.sfx) S.sfx('zap', .7); const r = rnd(), nm = e.name || npcName(e) || 'Кто-то';
    if (!e.npc && r < .08) { S.die(e, 'slain', 'разорван «Проколом» пополам'); return; }
    if (!e.npc && r < .18) { S.spawnEnt(a.x, a.gy - 1, false, 'mutant', People.FORMS.mutant.abil); const m = S.ents[S.ents.length - 1]; m.mk = 5; m.was = e.name; note('Из «Прокола» за ' + (e.fem ? 'ней' : 'ним') + ' вышла Тень: ' + e.name + ', только чёрная', true); }
    afx('blinkOut', e.x, e.y - 8, a.x, a.gy - 14, 40);
    const rooms = st.rooms.filter((q) => done(q)), q = rnd() < .35 && rooms.length ? rooms[(rnd() * rooms.length) | 0] : null; let where;
    if (q) { e.x = q.x0 + 3 + rnd() * (RW - 6); e.y = standY(q.f); where = 'дома, прямо в комнате «' + TYPES[q.type].n + '»'; }
    else if (rnd() < .75) { const x = 8 + rnd() * (S.W - 16); e.x = x; e.y = groundY(x) - 1; where = 'в другом конце пустоши'; }
    else { const x = Math.max(8, Math.min(S.W - 8, e.x + (rnd() - .5) * 40)); e.x = x; e.y = Math.max(8, groundY(x) - 26); e.vy = 0; where = 'высоко в воздухе — и ' + (e.fem ? 'упала' : 'упал'); }
    e.lad = null; e.goal = null; e.job = null; e.sct = null; e.stun = Math.max(e.stun || 0, 40); afx('blinkIn', e.x, e.y - 8, 0, 0, 50);
    note(nm + ': «Прокол» — и ' + (e.npc ? '' : gn(e, 'очутился ', 'очутилась ')) + where, !e.npc);
  }
  /* «Плоть»: новое уродство; кто уже весь в них — перерождается */
  function flesh(e) {
    e.hp -= 10; const free = FLESH.filter((m) => !(e.mut && e.mut[m]));
    if (!free.length || (mutCount(e) >= 3 && rnd() < .5)) { reborn(e, '«Плоть»'); return; }
    const m = free[(rnd() * free.length) | 0]; addMut(e, m, true);
    if (!e.dying) note(e.name + ' ' + gn(e, 'вышел', 'вышла') + ' из «Плоти» ' + gn(e, 'не таким, как был', 'не такой, как была') + ': ' + MUTS[m].n, true);
  }
  /* «Шёпот»: безумие, седина и годы, забытое имя, перенос — или человек исчезает совсем */
  function whisper(e) {
    e.trance = 0; if (S.sfx) S.sfx('zap', .4); const r = rnd(), nm = e.name;
    if (r < .35) { e.mad = 3600 + rnd() * 3600; note(nm + ' ' + gn(e, 'вернулся', 'вернулась') + ' из шёпота ' + gn(e, 'другим', 'другой') + ': бормочет чужим голосом', true); }
    else if (r < .55) { addMut(e, 'gray', true); e.age = (e.age || 20) + 10 + rnd() * 15; note(nm + ' ' + gn(e, 'поседел', 'поседела') + ' за секунду: шёпот забрал годы', true); }
    else if (r < .7) { e.name = e.fem ? 'Безымянная' : 'Безымянный'; note(nm + ' ' + gn(e, 'забыл', 'забыла') + ' своё имя. Теперь — «' + e.name + '»', true); e.mad = 900; }
    else if (r < .85) blink({ x: e.x, gy: groundY(e.x) }, e);
    else { note(nm + ' ' + gn(e, 'шагнул', 'шагнула') + ' в шёпот — и ' + gn(e, 'исчез', 'исчезла') + '. Больше ' + (e.fem ? 'её' : 'его') + ' никто не видел', true); S.die(e, 'slain', gn(e, 'исчез', 'исчезла') + ' в «Шёпоте»'); e.gone = 1; }
  }
  /* «Безвременье»: годы проходят за миг; редко — наоборот; старик рассыпается в прах (тела нет) */
  function timeHit(e) {
    if (S.sfx) S.sfx('zap', .5);
    if (e.npc) { e.hp -= 35; e.hurt = 10; if (e.hp <= 0) { S.die(e, 'old', 'истлел в «Безвременье»'); e.gone = 1; } return; }
    if (rnd() < .15 && e.age > 12) { const d = 5 + ((rnd() * 10) | 0); e.age = Math.max(6, e.age - d); note(e.name + ' ' + gn(e, 'помолодел', 'помолодела') + ' на ' + d + ' лет — «Безвременье» отдало чужие годы', true); return; }
    const d = 8 + ((rnd() * 20) | 0); e.age = (e.age || 20) + d; if (e.age > 50) addMut(e, 'gray', true);
    if (e.age > 88) { note(e.name + ' ' + gn(e, 'постарел', 'постарела') + ' на ' + d + ' лет за миг — и ' + gn(e, 'рассыпался', 'рассыпалась') + ' в прах', true); S.die(e, 'old', gn(e, 'рассыпался', 'рассыпалась') + ' в прах в «Безвременье»'); e.gone = 1; }
    else note(e.name + ' ' + gn(e, 'постарел', 'постарела') + ' на ' + d + ' лет за миг', true);
  }
  const anomAt = (x, y) => y < st.top0 ? st.anoms.find((a) => Math.abs(a.x - x) < ANOM[a.k].r + 3) || null : null;
  /* звери в аномалиях: «Плоть» делает из них тварей */
  function faunaHit(a, b) {
    if (a.k === 'whisper') { b.flee = 200; b.dir = b.x > a.x ? 1 : -1; return; }
    if (a.k === 'blink') { a.cd = 300; a.zap = 12; const x = 8 + rnd() * (S.W - 16); b.x = x; b.y = groundY(x) - 1; return; }
    if (a.k === 'flesh') { a.cd = 400; afx('flesh', a.x, a.gy - 3, b.x, b.y - 3, 50); afx('reborn', b.x, b.y - 6, 0, 0, 60); const i = Fauna.list.indexOf(b); if (i >= 0) Fauna.list.splice(i, 1); S.spawnEnt(b.x, b.y, false, 'mutant', People.FORMS.mutant.abil); const m = S.ents[S.ents.length - 1]; m.mk = 3; m.bk = b.k; note('Зверь забрёл в «Плоть» и вышел тварью', true); if (S.sfx) S.sfx('crack', .6); return; }
    if (a.k === 'time') { a.cd = 500; if (b.baby) b.baby = 0; else Fauna.hurt(b, 999); return; }
    if (a.k === 'vortex' && Math.abs(b.x - a.x) > 1.5) return;
    a.cd = a.k === 'heat' ? 220 : a.k === 'spark' ? 160 : 0; if (a.k === 'heat') flames(a, 8); if (a.k === 'spark') a.zap = 14; Fauna.hurt(b, a.k === 'vortex' ? 2 : 40);
  }
  /* после выброса у аномалий появляются находки, часть тайников наполняется снова (выброс перетряхивает пустошь) */
  function afterEmission() {
    let n = 0;
    for (const a of st.anoms) if (st.arts.length < 6 && rnd() < .7) { const R = ANOM[a.k].r, k = rnd() < .12 ? 'sap' : ANOM[a.k].art, x = a.x + (rnd() < .5 ? -1 : 1) * (1 + rnd() * (R - 1)); st.arts.push({ k, x, gy: groundY(x) }); n++; }
    let c = 0; for (const q of st.caches) if (q.open && rnd() < .35) { q.open = false; c++; }
    if (n || c) note('После выброса: ' + (n ? 'у аномалий что-то светится' : '') + (n && c ? ', ' : '') + (c ? 'в руинах снова есть чем поживиться' : ''), true);
  }
  function pickArt() { const r = rnd(); return r < .3 ? 'ember' : r < .6 ? 'dew' : r < .9 ? 'core' : 'sap'; }
  function openCache(e, c) {
    c.open = true; const g = []; const p = 6 + ((rnd() * 13) | 0); gainParts(p); g.push('детали +' + p);
    if (rnd() < .5) { const n = 10 + ((rnd() * 11) | 0); addRes('food', n); g.push('еда +' + n); }
    if (rnd() < .5) { const n = 10 + ((rnd() * 11) | 0); addRes('water', n); g.push('вода +' + n); }
    if (rnd() < .35) { st.items.med++; g.push('аптечка'); }
    if (rnd() < .2) { const k = rnd() < .5 ? 'gw' : 'ga'; if ((e[k] | 0) < 3) { e[k] = (e[k] | 0) + 1; gearApply(e); g.push((k === 'gw' ? GEAR.w : GEAR.a)[e[k]].toLowerCase()); } }
    if (rnd() < .1) { const k = pickArt(); st.items.art[k]++; g.push(ART[k].n.toLowerCase()); }
    if (c.alien) { gainParts(25); st.items.art.core++; st.items.med += 2; g.push('чужие детали +25', 'ядрышко', 'две аптечки неземного вида'); }
    note(e.name + ' ' + gn(e, 'открыл', 'открыла') + (c.alien ? ' подарок пришельцев: ' : ' тайник: ') + g.join(', '), true); if (S.sfx) S.sfx('ok', .6);
  }
  /* фон радиации наверху (слабеет с годами) и лужи отходов у бочек; костюм защищает */
  function surfaceRad() {
    if (S.frame % 30) return; const lv = radLvl(); if (lv <= 0) return;
    for (const e of S.ents) {
      if (e.dying || e.npc || e.z || e.safe || floorOf(e) !== -1) continue;
      let d = .2 * lv; for (const h of st.hot) if (Math.abs(e.x - h.x) < h.r) d += 1.2 * lv;
      d *= 1 - .22 * (e.ga | 0); e.hp -= d; if (d > .5) e.hurt = 4;
      if (e.hp <= 0) S.die(e, 'gas', 'облучён на пустоши');
    }
  }

  /* клады в породе: раскладываются при начале игры по свободной земле (не в комнатах и не у колодца) */
  /* водоносные линзы: вода в каменной скорлупе; бур или насос качают её в запас, а вскрытая неосторожно — заливает ходы */
  function aquifers() {
    st.aq = 1; let n = 0;
    for (let g = 0; g < 500 && n < 7; g++) {
      const cx = 6 + Math.floor(rnd() * (S.W - 12)), cy = st.top0 + 4 + Math.floor(rnd() * Math.max(1, S.H - 12 - st.top0)), rx = 3 + ((rnd() * 4) | 0), ry = 2 + ((rnd() * 2) | 0);
      if (Math.abs(cx - st.wx) < rx + 6 || st.rooms.some((r) => cx > r.x0 - rx - 3 && cx < r.x0 + RW + rx + 3 && cy > yT(r.f) - ry - 3 && cy < yT(r.f) + IH + ry + 3)) continue;
      if ((st.loot || []).some((q) => Math.abs(q.x - cx) < rx + 3 && Math.abs(q.y - cy) < ry + 3)) continue;
      let ok = true; const L = [];
      for (let y = cy - ry - 2; y <= cy + ry + 2 && ok; y++) for (let x = cx - rx - 2; x <= cx + rx + 2; x++) { if (x < 2 || x > S.W - 3 || y > S.H - 3) { ok = false; break; } const i = idx(x, y); if (soft(S.A.type[i]) || prot.has(i)) { ok = false; break; } if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) L.push(i); }
      if (!ok || !L.length) continue;
      for (let y = cy - ry - 1; y <= cy + ry + 1; y++) for (let x = cx - rx - 1; x <= cx + rx + 1; x++) { const i = idx(x, y); if (S.A.type[i] !== E.STONE && ((x - cx) / (rx + 1)) ** 2 + ((y - cy) / (ry + 1)) ** 2 <= 1) S.put(i, E.STONE); }
      for (const i of L) S.put(i, E.WATER); n++;
    }
  }
  /* родники на пустоши: разведчики набирают воду и несут вниз; родник наполняется сам */
  function springs() { st.springs = []; for (const d of [30 + rnd() * 30, 90 + rnd() * 60]) { const x = Math.round(Math.min(S.W - 8, st.wx + d)); st.springs.push({ x, w: 8 }); } }
  function buried() {
    st.loot = []; const ks = ['crate', 'cell', 'art', 'crate', 'plate', 'art', 'cell', 'crate', 'bot', 'art', 'plate', 'crate'];
    for (let n = 0, g = 0; n < ks.length && g < 600; g++) {
      const x = 6 + Math.floor(rnd() * (S.W - 12)), y = st.top0 + 3 + Math.floor(rnd() * Math.max(1, S.H - 9 - st.top0 - 3));
      if (Math.abs(x - st.wx) < 5 || soft(T(x, y)) || st.rooms.some((r) => x > r.x0 - 4 && x < r.x0 + RW + 3 && y > yT(r.f) - 4 && y < yT(r.f) + IH + 4)) continue;
      if (st.loot.some((q) => Math.abs(q.x - x) + Math.abs(q.y - y) < 20)) continue;
      st.loot.push({ x, y, k: ks[n], d: 0 }); n++;
    }
  }
  function lootStep() {
    if (S.frame % 20 || !st.loot) return;
    for (const q of st.loot) {
      if (q.d || !soft(T(q.x, q.y))) continue; q.d = 1; const R0 = st.res; let g = '';
      if (q.k === 'crate') { const p = 30 + Math.round(rnd() * 25); R0.parts += p; R0.food += 25; R0.water += 15; st.items.med++; g = p + ' деталей, еда, вода и аптечка'; }
      else if (q.k === 'cell') { R0.power += 60; g = '+60 энергии'; }
      else if (q.k === 'plate') { R0.parts += 60; g = '60 деталей'; }
      else if (q.k === 'art') { const k = pickArt(); st.items.art[k]++; g = ART[k].n; }
      else if (q.k === 'bot') { S.spawnEnt(q.x, q.y, false, ...botF(false)); const b = S.ents[S.ents.length - 1]; b.bunk = 1; b.post = 'build'; g = 'он ожил и идёт работать'; }
      note('Бур добрался до клада: ' + LOOT[q.k].n.toLowerCase() + ' — ' + g, true); if (S.sfx) S.sfx('ok', .7); ver++;
    }
  }
  /* наверху смертельно опасно не только радиацией: мины, шальные пули, провалы в старые подвалы, обвалы руин.
     Раз в секунду на каждого, кто ушёл от люка дальше 12 клеток; броня спасает отчасти */
  function hazards() {
    if (S.frame % 60 || st.won) return;
    for (const e of S.ents) {
      if (e.dying || e.npc || e.z || floorOf(e) !== -1 || Math.abs(e.x - st.wx) < 12) continue;
      const r = rnd(); let d = 0, how = '', t = '';
      if (r < .004) { d = 80 + rnd() * 50; how = 'подорвался на мине'; t = 'мина'; st.far.push({ x: e.x, y: e.y, t: 0, s: .4, d: 1 }); S.blast(Math.round(e.x), Math.round(e.y), 2, .6, { br: .6 }); }
      else if (r < .007) { d = 45 + rnd() * 35; how = 'убит шальной пулей'; t = 'шальная пуля'; if (S.sfx) S.sfx('crack', .8); }
      else if (r < .009) { d = 35 + rnd() * 40; how = 'разбился, провалившись в старый подвал'; t = 'провалился в подвал'; }
      else if (r < .011 && (st.sites || []).some((q) => q.k === 'ruin' && e.x > q.x - 2 && e.x < q.x + q.w + 2)) { d = 55 + rnd() * 40; how = 'завален обломками руин'; t = 'обвал руин'; if (S.sfx) S.sfx('crack', .7); }
      if (!d || e.dying) continue;
      e.hp -= d * (1 - .2 * (e.ga | 0)); e.hurt = 12; emo(e, 'alert', 90);
      if (e.hp <= 0) S.die(e, 'slain', how); else note(e.name + ' на пустоши: ' + t + ' — ' + gn(e, 'ранен', 'ранена') + ', здоровье ' + Math.round(e.hp), false);
    }
  }

  /* ---------- снаряжение, вылазки, торговец, события ---------- */
  function gearApply(e) { e.ab = Object.assign({}, e.ab || {}, { tough: 1 + .3 * (e.ga | 0) + (e.mut && e.mut.scale ? .4 : 0) }); }   /* броня: держит удар (sim.js: hitEnt делит урон на tough) */
  function craft(e, k) { const lv = (e[k] | 0) + 1; if (!e || e.npc || lv > 3 || !hasShop() || !spend(GEAR_COST[lv])) return false; e[k] = lv; gearApply(e); note('Мастерская: ' + e.name + ' получает ' + (k === 'gw' ? GEAR.w : GEAR.a)[lv].toLowerCase(), false); return true; }
  function sendOut(e) {
    if (!e || e.npc || !adult(e) || e.hp < 50 || e.out || e.arr || st.won || st.res.food < 8 || st.res.water < 8) return false;
    if (st.ctl === e.id) take(null);
    addRes('food', -8); addRes('water', -8); e.out = { dur: Math.round((2 + rnd() * 3) * YEAR) }; e.post = null; e.job = null; e.sleep = 0;
    note(e.name + ' ' + gn(e, 'ушёл', 'ушла') + ' в вылазку: вернётся через ' + Math.round(e.out.dur / YEAR) + ' г.', false); autoAssign(); return true;
  }
  const STORY = ['затопленный склад', 'драка с диким роботом', 'обход «Воронки» по краю', 'выброс, пережитый в подвале', 'встреча с караваном', 'разбитый грузовик', 'мёртвый город', 'вой мутантов совсем рядом', 'старая аптека'];
  function away() {
    for (let k = st.away.length - 1; k >= 0; k--) {
      const a = st.away[k]; if (S.frame < a.back) continue;
      st.away.splice(k, 1); const e = a.e;
      if (a.ufo) {   /* вернули пришельцы: у люка, среди ночи, ничего не помнит; что-то с собой */
        e.out = null; e.arr = 1; e.safe = 1; e.job = null; e.lad = null; e.dying = null; e.beam = 0; e.ufo = 0; e.hp = 100;
        const x = st.wx + 6 + rnd() * 10; e.x = x; e.y = groundY(x) - 1; e.vy = 0; S.ents.push(e);
        const r = rnd(); let what;
        if (r < .35) { addMut(e, 'glow', true); what = gn(e, 'светится', 'светится') + ' в темноте'; }
        else if (r < .6) { e.age = Math.max(16, (e.age || 30) - 5 - rnd() * 10); what = 'выглядит моложе, чем был' + (e.fem ? 'а' : ''); }
        else if (r < .8) { st.items.art.core += 2; what = 'в руке — два ядрышка'; }
        else { addMut(e, 'gray', true); what = e.fem ? 'совсем седая' : 'совсем седой'; }
        note(e.name + ' ' + gn(e, 'вернулся', 'вернулась') + '! Стоит у люка и ничего не помнит. ' + what[0].toUpperCase() + what.slice(1), true);
        continue;
      }
      const gw = e.gw | 0, ga = e.ga | 0, risk = Math.max(.04, .12 + .2 * radLvl() + .05 * Math.min(3, wilds().length) - .05 * (gw + ga) - (st.radio ? .03 : 0));
      if (rnd() < risk * .6) { note(e.name + ' не ' + gn(e, 'вернулся', 'вернулась') + ' из вылазки', true); st.lost = (st.lost | 0) + 1; continue; }
      e.hp = Math.max(15, Math.min(100, e.hp) - Math.round((10 + rnd() * 40) * risk * 3));
      const L = { parts: Math.round(10 + rnd() * 25 * (1 + .3 * gw)), food: rnd() < .6 ? 8 + ((rnd() * 20) | 0) : 0, water: rnd() < .6 ? 8 + ((rnd() * 20) | 0) : 0, med: rnd() < .35 ? 1 : 0,
        art: rnd() < .18 + .05 * gw ? pickArt() : null, gear: rnd() < .15 ? (rnd() < .5 ? 'gw' : 'ga') : null, friend: rnd() < .12, story: STORY[(rnd() * STORY.length) | 0] };
      e.loot = L; e.out = null; e.arr = 1; e.safe = 1; e.job = null; e.lad = null; e.dying = null;
      e.x = S.W - 6.5; e.y = groundY(S.W - 6) - 1; e.vy = 0; S.ents.push(e);
      if (L.friend && dwellers().length + 1 < beds()) { S.spawnEnt(S.W - 9, e.y, false, People.randomForm(), null); const f = S.ents[S.ents.length - 1]; f.bunk = 1; f.arr = 1; f.post = null; f.safe = 1; L.friendName = f.name; }
      note(e.name + ' возвращается из вылазки', false);
    }
  }
  function homecoming(e) {
    const L = e.loot, g = []; e.loot = null;
    gainParts(L.parts); g.push('детали +' + L.parts);
    if (L.food) { addRes('food', L.food); g.push('еда +' + L.food); }
    if (L.water) { addRes('water', L.water); g.push('вода +' + L.water); }
    if (L.med) { st.items.med++; g.push('аптечка'); }
    if (L.art) { st.items.art[L.art]++; g.push(ART[L.art].n.toLowerCase()); }
    if (L.gear && (e[L.gear] | 0) < 3) { e[L.gear] = (e[L.gear] | 0) + 1; gearApply(e); g.push((L.gear === 'gw' ? GEAR.w : GEAR.a)[e[L.gear]].toLowerCase()); }
    note(e.name + ' ' + gn(e, 'вернулся', 'вернулась') + ' из вылазки. По дороге: ' + L.story + '. ' + gn(e, 'Принёс', 'Принесла') + ': ' + g.join(', ') + (L.friendName ? '. С ' + (e.fem ? 'ней' : 'ним') + ' — ' + L.friendName : ''), true);
  }
  /* торговец: приходит с края пустоши, стоит у люка, потом уходит */
  const DEALS = [
    { id: 'food', n: 'Еда +25', cost: 12, ok: () => st.res.food < cap('food') - 5, f: () => addRes('food', 25) },
    { id: 'water', n: 'Вода +25', cost: 12, ok: () => st.res.water < cap('water') - 5, f: () => addRes('water', 25) },
    { id: 'med', n: 'Аптечка', cost: 15, ok: () => true, f: () => { st.items.med++; } },
    { id: 'sellf', n: 'Продать 20 еды', cost: -10, ok: () => st.res.food >= 25, f: () => addRes('food', -20) },
    { id: 'sellw', n: 'Продать 20 воды', cost: -10, ok: () => st.res.water >= 25, f: () => addRes('water', -20) }
  ];
  function trade(id) { const t = traderHere(), d = DEALS.find((q) => q.id === id); if (!t || !d || !d.ok() || (d.cost > 0 && !spend(d.cost))) return false; if (d.cost < 0) gainParts(-d.cost); d.f(); return true; }
  function sellArt(k) { if (!traderHere() || !(st.items.art[k] > 0)) return false; st.items.art[k]--; gainParts(ART[k].sell); return true; }
  function traderHere() { const T0 = st.trader; return T0 && T0.here && !T0.leave ? T0 : null; }
  function traders() {
    if (st.trader) { if (!S.ents.some((e) => e.id === st.trader.id && !e.dying)) st.trader = null; return; }
    if (--st.traderT > 0) return;
    st.traderT = Math.round((st.radio ? 140 : 280) * 60 * (.7 + rnd() * .6));
    if (st.raid || st.rad) { st.traderT = 1200; return; }
    const x = S.W - 6; S.spawnEnt(x, groundY(x) - 1, false, rnd() < .5 ? 'ref' : 'red', { npc: 'trader', tough: 1.6, hp: 130, speed: .9 });
    const e = S.ents[S.ents.length - 1]; e.safe = 1; e.txt = 'Идёт к люку'; st.trader = { id: e.id, t: 0, here: 0, leave: 0 };
    note('К люку идёт торговец: можно обменяться в окне убежища', true);
  }
  function traderThink(e) {
    const T0 = st.trader;
    if (!T0 || T0.id !== e.id || T0.leave || st.raid || (st.rad && st.rad.t > 300)) {
      if (T0 && T0.id === e.id && !T0.leave) { T0.leave = 1; T0.here = 0; note('Торговец уходит', false); }
      e.dir = 1; e.idle = 0; e.goal = S.W; e.txt = 'Уходит'; if (e.x > S.W - 7) { e.gone = 1; if (T0 && T0.id === e.id) st.trader = null; } return;
    }
    const hx = st.wx + 7;
    if (Math.abs(e.x - hx) > 1) { e.dir = hx > e.x ? 1 : -1; e.idle = 0; e.goal = hx; e.txt = 'Идёт к люку'; return; }
    e.idle = 1; e.dir = -1; e.goal = null; e.txt = 'Торгует у люка'; T0.here = 1;
    if (++T0.t > 3000) T0.leave = 1;
  }
  /* события с выбором (ui.js: cb.ask показывает окно); f — что будет, если выбрать */
  function events() {
    if (--st.evT > 0 || st.won || st.raid || st.rad || !cb.ask) return;
    st.evT = Math.round((7 + rnd() * 8) * YEAR);
    const D = dwellers().filter(adult), y = year(), L = [];
    L.push(() => ({ t: 'Стук в люк', text: 'У люка стоит путник в лохмотьях и просит впустить: говорит, идёт с востока уже месяц.', opts: [
      { t: 'Впустить', f: () => { lidOpen(); if (rnd() < .75 || y < 40) { S.spawnEnt(st.wx + 4, st.surf - 1, false, People.randomForm(), null); const e = S.ents[S.ents.length - 1]; e.bunk = 1; e.arr = 1; e.post = null; note('Путник — ' + e.name + ': теперь живёт в убежище' + (dwellers().length > beds() ? '. Кроватей не хватает' : ''), true); } else { S.spawnEnt(st.wx + 4, st.surf - 1, false, 'mutant', People.FORMS.mutant.abil); note('Под лохмотьями — мутант! Он уже в люке', true); } } },
      { t: 'Дать еды и отправить дальше', dis: st.res.food < 10, f: () => { addRes('food', -10); if (rnd() < .5) { gainParts(12); note('Путник оставил в благодарность 12 деталей', false); } else note('Путник поблагодарил и ушёл', false); } },
      { t: 'Не открывать', f: () => note('Путник постоял и ушёл на запад', false) }] }));
    if (D.length) { const e = D[(rnd() * D.length) | 0]; L.push(() => ({ t: 'Лихорадка', text: 'У ' + e.name + ' сильный жар. Болезнь может перекинуться на соседей.', opts: [
      { t: 'Дать аптечку', dis: st.items.med < 1, f: () => { st.items.med--; e.hp = 100; note(e.name + ' ' + gn(e, 'поправился', 'поправилась'), false); } },
      { t: 'Переждать', f: () => { e.hp -= 40; if (rnd() < .35) { const o = D.find((q) => q !== e); if (o) { o.hp -= 30; note('Жар перекинулся на ' + o.name, true); } } if (e.hp <= 0) S.die(e, 'old', 'от лихорадки'); } }] })); }
    if (st.radio) L.push(() => ({ t: 'Сигнал другого убежища', text: 'По радио просят помощи: в соседнем бункере встал генератор, нужно 20 деталей. Обещают вернуть с лихвой.', opts: [
      { t: 'Отправить 20 деталей', dis: st.res.parts < 20, f: () => { spend(20); st.ally = S.frame + Math.round((3 + rnd() * 4) * YEAR); note('Детали ушли по старой трубе связи', false); } },
      { t: 'Отказать', f: () => note('Радио замолчало', false) }] }));
    if (y >= 50) L.push(() => ({ t: 'Мутант у люка', text: 'Старый мутант сидит у люка и не нападает. Знаками просит еды и показывает на своих в темноте.', opts: [
      { t: 'Дать 15 еды', dis: st.res.food < 15, f: () => { addRes('food', -15); st.calmT = S.frame + Math.round(1.5 * YEAR); note('Мутант ушёл и увёл своих: какое-то время ночью тихо', true); } },
      { t: 'Прогнать', f: () => { const x = st.wx + 5; S.spawnEnt(x, groundY(x) - 1, false, 'mutant', People.FORMS.mutant.abil); note('Мутант рассвирепел', true); } }] }));
    if (y < 450) L.push(() => ({ t: 'Упал бомбардировщик', text: 'Один из старых бомбардировщиков рухнул на пустоши справа. В обломках много железа, но место опасное.', opts: [
      { t: 'Ясно', f: () => { const x = st.safeR + 10 + rnd() * (S.W - st.safeR - 30); for (let k = 0; k < 5; k++) pile(Math.round(x) + k * 3, 6); S.blast(Math.round(x) + 6, groundY(x) - 2, 6, 1, { br: .9, fire: 1.2 }); note('Обломки лежат на пустоши: за ними можно сходить самому', false); } }] }));
    const ev = L[(rnd() * L.length) | 0](); cb.ask(ev);
  }
  /* вехи: что меняется на пустоши за века */
  const ERAS = [[50, 'Полвека под землёй. Наверху всё так же: бомбы, выбросы, мутанты'], [100, 'Прошёл век. Старые бомбардировщики летают по-прежнему: заводы-автоматы ещё работают'],
    [200, 'Два века. На пустоши всё больше диких роботов — машины чинят сами себя'], [300, 'Три века. Бомбардировщики стали прилетать реже: заводы выдыхаются'],
    [400, 'Четыре века. Радиация заметно слабее, выбросы реже'], [500, 'Пять веков. Мутантов меньше: им тоже нужна радиация'],
    [600, 'Шесть веков. Последние бомбардировщики падают сами'], [650, 'Небо над пустошью прояснилось. Осталось недолго']];
  function eras() {
    const y = year();
    while (st.eraN < ERAS.length && y >= ERAS[st.eraN][0]) { const [yy, t] = ERAS[st.eraN++]; note('Год ' + yy + '. ' + t, true); if (yy === 650) clearSky(); }
    if (y >= WIN && !st.won) win();
  }
  function win() {
    st.won = true; st.raid = null; st.rad = null; clearSky();
    if (st.ctl != null) take(null);
    for (const e of S.ents) if (e.out) e.out = null;   /* кто шёл в вылазку — остаётся с остальными */
    note('Семьсот лет. Радиация ушла: люди выходят наверх', true);
    if (cb.win) cb.win({ years: Math.floor(year()), people: dwellers().length, born: st.born, rooms: st.rooms.filter(done).length, raids: st.raids, killed: st.killed + st.bots });
  }

  /* задачи: по одной, по кругу; выполнил — детали. Каждый новый круг — вдвое… нет, в полтора раза больше и щедрее */
  const GOALS = [
    { n: 'Поставь зенитку', need: 1, v: () => st.guns.length, rw: 15 },
    { n: 'Сбей бомбардировщики', need: 2, v: () => st.downed | 0, rel: 1, rw: 25 },
    { n: 'Переживи налёт без пробоин в сводах', need: 1, v: () => st.clean | 0, rel: 1, rw: 25 },
    { n: 'Накопи грунт', need: 800, v: () => st.soil | 0, rw: 15 },
    { n: 'Сбей ракету или снаряд в воздухе', need: 2, v: () => st.shotAir | 0, rel: 1, rw: 25 },
    { n: 'Положи броню, клеток', need: 40, v: () => { let n = 0; for (const k in st.own) if (st.own[k] === E.WALL) n++; return n; }, rw: 30 },
    { n: 'Построй новую комнату', need: 1, v: () => st.built | 0, rel: 1, rw: 20 },
    { n: 'Сбей разведчика', need: 1, v: () => st.spotDown | 0, rel: 1, rw: 30 }
  ];
  function goalNow() {
    const gi = st.gi | 0, G0 = GOALS[gi % GOALS.length], k = 1 + Math.floor(gi / GOALS.length) * .5, need = Math.ceil(G0.need * k);
    return { n: G0.n, need, have: Math.max(0, Math.min(need, G0.v() - (G0.rel ? st.gb | 0 : 0))), rw: Math.round(G0.rw * k) };
  }
  function goals() {
    if (st.won) return;
    if (st.gb == null) { st.gi = 0; st.gb = GOALS[0].rel ? GOALS[0].v() : 0; }
    const g = goalNow(); if (g.have < g.need) return;
    gainParts(g.rw); note('Задача выполнена: ' + g.n.toLowerCase() + '. +' + g.rw + ' деталей', true); if (S.sfx) S.sfx('chime', .6);
    st.gi = (st.gi | 0) + 1; const N = GOALS[st.gi % GOALS.length]; st.gb = N.rel ? N.v() : 0;
  }
  /* небо прояснилось: вместо пустоши — живая равнина (сцена «лес») */
  function clearSky() { if (!Sky.Y) return; Sky.Y.waste = 0; if (Sky.set) Sky.set({ lock: 'forest' }); }
  /* ---------- такт режима (life.js: Life.step → Shelter.step) ---------- */
  function step(sim) {
    if (!on || st.over) return; S = sim;
    { const now = Sky.day + Sky.time; for (const e of S.ents) if (e.dying && e.npc === 'mutant' && !e.gone) { if (e.deadAt == null) e.deadAt = now; else if (now - e.deadAt > .5) { e.gone = 1; st.puffs.push({ x: e.x, y: e.y - 2, t: 60, d: 1 }); } } }   /* туша мутанта истлевает за полдня */
    for (let k = S.ents.length - 1; k >= 0; k--) { const e = S.ents[k]; if (!e.gone) continue; S.ents.splice(k, 1); e.gone = 0; if (e.out && e.bunk) { e.safe = 0; st.away.push({ e, back: S.frame + e.out.dur }); } }
    lidStep(); drillStep(); lootStep(); hazards(); carryBodies(); eatBodies(); debrisStep(); wrecksStep(); ufoStep(); wasteEvents(); drops(); incidents();
    if (S.frame % (eve() ? 12 : 40) === 0) socials();
    if (S.frame % 60 === 0) { economy(); life(); goals(); }
    if (!st.won) { raids(); radiation(); visitors(); events(); quakes(); }
    attacks(); if (S.frame % 90 === 0) settle();
    anomalies(); plague(); surfaceRad(); away(); traders(); eras();
    if (st.ally && S.frame >= st.ally) { st.ally = 0; addRes('food', 40); addRes('water', 40); gainParts(30); note('Соседи вернули долг: еда +40, вода +40, детали +30', true); }
    /* бомбы налёта: где упала — разлетаются куски корпуса (железо, его можно собрать) */
    for (let k = st.bombs.length - 1; k >= 0; k--) { const o = st.bombs[k]; if (Arms.list.indexOf(o) >= 0) continue; st.bombs.splice(k, 1); scrap(o.x, o.y, 4); }
    /* все жители погибли (и никто не в пути) — конец */
    if (S.frame % 30 === 0 && !dwellers().length && !st.away.length && !S.ents.some((e) => e.bunk && e.arr && !e.dying)) { st.over = true; if (cb.over) cb.over({ years: Math.floor(year()), days: days(), rooms: st.rooms.filter(done).length, raids: st.raids, killed: st.killed + st.bots, born: st.born }); }
  }
  function scrap(x, y, n) { const cx = Math.round(x), cy = Math.round(y) - 2; for (let k = 0; k < n; k++) { const xx = cx + ((rnd() * 5) | 0) - 2, yy = cy - ((rnd() * 3) | 0); if (xx < 2 || xx > S.W - 3 || yy < 2 || yy > S.H - 3) continue; const i = idx(xx, yy); if (S.A.type[i] === E.AIR) { S.put(i, E.METAL); S.launch(i, (rnd() - .5) * 2, -1 - rnd() * 1.5); } } }
  function economy() {
    const D = dwellers(), R = robots(), res = st.res, dark = res.power <= 0;
    for (const r of st.rooms) {
      if (!done(r)) continue; const T0 = TYPES[r.type];
      const intact = fitList(r).filter((i) => vault(S.A.type[i])).length / fitList(r).length, k = (r.fire > 0 || r.broken ? 0 : 1) * (dark && r.type !== 'power' ? .5 : 1) * (intact < .7 ? .5 : 1) * (1 + .5 * (r.lvl - 1));
      const here = staff(r).filter((e) => floorOf(e) === r.f && e.x > r.x0 - 1 && e.x < r.x0 + RW + 1 && !e.lad && !e.sleep);
      if (T0.res) res[T0.res] = Math.min(cap(T0.res), res[T0.res] + T0.out * here.reduce((a, q) => a + (q.npc ? 1 : mutK(q, 'w')), 0) * k);
      if (r.type !== 'power') res.power -= .05 * r.lvl;
      if (r.type === 'med') for (const e of S.ents) if (e.bunk && !e.dying && !e.npc && floorOf(e) === r.f && e.x > r.x0 && e.x < r.x0 + RW && e.hp < 100) e.hp = Math.min(100, e.hp + (2 + here.length * 1.5) * k);
      if (r.type === 'shop' && r.robot) { r.robotP += .012 * here.length * k; if (r.robotP >= 1) { r.robot = 0; r.robotP = 0; S.spawnEnt(r.x0 + 10, standY(r.f), false, ...botF(false)); const b = S.ents[S.ents.length - 1]; b.bunk = 1; b.post = 'build'; note('В мастерской собран робот', true); } }
    }
    res.power -= .03 * R.length;
    const eat = D.reduce((a, e) => a + (adult(e) ? 1 : .5), 0);
    res.food -= .045 * eat; res.water -= .05 * eat;
    for (const k in res) { if (res[k] < 0) res[k] = 0; if (k !== 'parts' && res[k] < 8 && !st.lowWarn[k]) { st.lowWarn[k] = 1; note('Кончается: ' + RES[k].toLowerCase(), true); } else if (res[k] > 20) st.lowWarn[k] = 0; }
    /* голод и жажда: силы уходят, раны не заживают */
    for (const e of D) { if (res.food <= 0) e.hp -= .5; if (res.water <= 0) e.hp -= .7; if ((res.food <= 0 || res.water <= 0) && e.hp <= 0 && !e.dying) S.die(e, 'old', res.water <= 0 ? 'от жажды' : 'от голода'); }
  }
  /* жизнь поколений: старость, пары, беременность (9 месяцев), дети растут и к 16 годам выходят на работу */
  function life() {
    const D = dwellers(), dy = 60 / YEAR, free = beds() - D.length;   /* пришлые (arr) уже в dwellers() */
    for (const e of D) {
      const a0 = e.age == null ? 25 : e.age; e.age = a0 + dy;
      if (a0 < 16 && e.age >= 16) { note(e.name + ' ' + gn(e, 'вырос', 'выросла') + ': теперь работает', false); e.post = null; autoAssign(); }
      if (e.age > 50) { const hz = .0152 * Math.exp(.085 * (e.age - 50)) * dy; if (rnd() < hz || e.age > 95) { S.die(e, 'old'); continue; } }
      if (e.preg != null && --e.preg <= 0) { e.preg = null; birth(e); }
    }
    /* пары: свободные взрослые мужчина и женщина сходятся; ребёнок — если есть кровать и еда с водой */
    const single = (e) => adult(e) && e.age < 50 && (e.mate == null || !D.some((o) => o.id === e.mate));
    for (const w of D) {
      if (!w.fem || !single(w)) continue; const m = D.filter((o) => !o.fem && o !== w && single(o) && relOf(w, o) >= 0).sort((a, b) => relOf(w, b) - relOf(w, a))[0];
      if (m) { w.mate = m.id; m.mate = w.id; note(w.name + ' и ' + m.name + ' теперь пара', false); }
    }
    if (free <= 0 && !st.bedWarn && D.some((w) => w.fem && w.mate != null && w.age < 44)) { st.bedWarn = 1; note('Паре негде растить ребёнка: нужен ещё жилой отсек', true); }
    if (free > 0) st.bedWarn = 0;
    if (free > 0 && st.res.food > 20 && st.res.water > 20 && !st.won) for (const w of D) {
      if (!w.fem || w.preg != null || w.age < 18 || w.age > 44 || w.mate == null) continue; const m = D.find((o) => o.id === w.mate); if (!m) continue;
      if (rnd() < 1 / 60) { w.preg = Math.round(.75 * YEAR / 60); note(w.name + ' ждёт ребёнка', false); }
    }
  }
  function birth(w) {
    const f = ['ref', 'red', 'blond', 'dress'][(rnd() * 4) | 0];
    S.spawnEnt(w.x + (rnd() - .5) * 2, Math.round(w.y), false, f, null, { kid: true });
    const k = S.ents[S.ents.length - 1]; k.bunk = 1; k.age = .1; k.post = null; k.par = w.id; k.par2 = w.mate; st.born++;
    note('В убежище родил' + (k.fem ? 'ась' : 'ся') + ' ' + k.name + ' (мать — ' + w.name + ')', true);
  }
  /* ---------- обстрелы: самолёты-бомбардировщики, артиллерия из-за горизонта, ракеты; далёкие взрывы; землетрясения ---------- */
  const span = () => st.wx + Math.max(1, ...st.rooms.map((r) => r.k + 1)) * (RW + 2);   /* правый край убежища */
  const aimX = () => (rnd() < .6 ? st.wx - 4 + rnd() * (span() - st.wx + 10) : st.wx + rnd() * (S.W - st.wx - 10));
  const RAID = { spot: ['Над пустошью разведчик: уйдёт живым — следующий обстрел будет точным', ''], bomb: ['Сирена: налёт! Всем вниз', 'Налёт кончился: бомб — '], art: ['Сирена: артобстрел! Всем вниз', 'Обстрел кончился: снарядов — '], rocket: ['Сирена: ракета! Всем вниз', 'Ракетный удар позади: ракет — '] };
  function raids() {
    if (st.raid) {
      const R = st.raid, k = R.k || 'bomb'; R.t++;
      if (R.tx == null) Object.assign(R, { d: 1, tx: aimAt(), sc: 26, h0: holesNow(), down: 0, shot: 0 });   /* налёт из старого сохранения */
      if (R.t === 1) note(RAID[k][0] + (R.b === 'inc' ? '. Зажигательные: дерево загорится' : R.b === 'pen' ? '. Бетонобойные: прошивают грунт, камень и тонкий металл — держат толстые слои металла и брони' : ''), true);
      if (R.t > 300 && R.left > 0 && R.t >= R.next) {
        if (k === 'bomb') { plane(R); R.next = R.t + 100 + ((rnd() * 140) | 0); }
        else if (k === 'spot') { R.left = 0; st.planes.push({ x: R.d > 0 ? -16 : S.W + 16, y: 10 + rnd() * 4, vx: R.d * .32, T: [], hp: 2, spot: 1 }); if (S.sfx) S.sfx('whoosh', .3); }
        else if (k === 'art') { R.left--; shell(R); if (R.left % 4) R.next = R.t + 18 + ((rnd() * 25) | 0); else { R.next = R.t + 120 + ((rnd() * 90) | 0); if (rnd() < .35) { R.tx = aimAt(); R.sc = 24; } } }   /* залпами по четыре; после залпа батарея может перенести огонь */
        else { R.left--; rocket(R); R.next = R.t + 240; R.tx = aimAt(); }
      }
      if (R.left <= 0 && !st.planes.length && !st.shells.length && R.t > R.next + 240) { st.raid = null; st.raids++; const holes = holesNow() - R.h0; if (k !== 'spot' && holes <= 0) st.clean = (st.clean | 0) + 1; if (k !== 'spot') note(RAID[k][1] + R.n + (R.down ? ', сбито самолётов — ' + R.down : '') + (R.shot ? ', сбито в воздухе — ' + R.shot : '') + (holes > 0 ? ', пробоин в сводах — ' + holes : ', своды целы') + '. Наверху в воронках — железо', holes > 0); st.raidT = Math.round((210 - 150 * war()) * 60 * (.8 + rnd() * .4)); }
      return;
    }
    if (--st.raidT <= 0) {
      const w = war(), y = year(); if (w < .15 && rnd() < .5) { st.raidT = 120 * 60; return; }
      const k = st.spotted ? 'art' : y < 12 ? 'bomb' : y >= 20 && rnd() < .14 ? 'spot' : y >= 40 && rnd() < .15 ? 'rocket' : rnd() < .45 ? 'art' : 'bomb';
      const n = k === 'spot' ? 1 : k === 'rocket' ? 1 + (rnd() < .35 ? 1 : 0) : Math.max(2, Math.min(26, Math.round(1 + 21 * w)));
      const b = k !== 'bomb' ? null : y >= 60 && rnd() < .25 ? 'pen' : y >= 25 && rnd() < .3 ? 'inc' : 'he';   /* бомбы: фугасные; с 25 года — зажигательные, с 60 — бетонобойные */
      st.raid = { k, b, t: 0, n, left: n, next: 300, d: rnd() < .5 ? 1 : -1, tx: aimAt(), sc: st.spotted ? 6 : 26, h0: holesNow(), down: 0, shot: 0 };
      if (st.spotted) { st.spotted = 0; note('Наводят по данным разведчика: первые снаряды лягут близко', true); }
    }
  }
  /* цель наводки: комната (над её серединой), люк или зенитка — по ним и пристреливаются */
  function aimAt() {
    const R0 = st.rooms.filter(done), q = rnd();
    if (st.guns.length && q < .25) return st.guns[(rnd() * st.guns.length) | 0].x;
    if (!R0.length || q < .4) return st.wx + 1;
    const r = R0[(rnd() * R0.length) | 0]; return r.x0 + RW / 2;
  }
  /* пробоины: сколько клеток пола и свода готовых комнат выбито (для итога налёта) */
  function holesNow() { let n = 0; for (const r of st.rooms) if (done(r)) for (const i of fitList(r)) if (!vault(S.A.type[i])) n++; return n; }
  /* бомбардировщик-автомат пролетает над пустошью и сбрасывает бомбы над целями */
  function plane(R) {
    const d = R.d || 1, n = Math.min(R.left, 3 + ((rnd() * 4) | 0)), T0 = []; R.left -= n;
    for (let k = 0; k < n; k++) T0.push(Math.max(4, Math.min(S.W - 5, aimX())));
    T0.sort((a, b) => (a - b) * d);
    st.planes.push({ x: d > 0 ? -16 : S.W + 16, y: 4 + rnd() * 6, vx: d * (.45 + rnd() * .2), T: T0, hp: 3 });
    if (S.sfx) S.sfx('whoosh', .5);
  }
  /* снаряд: навесом из-за правого края. Пристрелка: первый — с большим разбросом, каждый следующий ближе к метке цели */
  function shell(R) {
    const tx = Math.max(4, Math.min(S.W - 5, R.tx + (rnd() * 2 - 1) * R.sc)), ty = groundY(tx); R.sc = Math.max(2.5, R.sc * .72);
    const x0 = S.W - 2, y0 = st.surf - 22 - rnd() * 10, T0 = 100 + rnd() * 60, g = .012;
    st.shells.push({ k: 'art', x: x0, y: y0, vx: (tx - x0) / T0, vy: (ty - y0 - .5 * g * T0 * T0) / T0, g, R: 4 + rnd() * 1.5, p: 1, tr: [] });
    st.far.push({ x: S.W - 1, y: y0 + 4, t: 0, s: .35, d: 999, gun: 1 });   /* вспышка выстрела у горизонта */
    if (S.sfx) S.sfx('boom', .12);
  }
  /* ракета: сверху наискось, быстро, с дымным следом; рвёт сильно */
  function rocket(R) {
    const tx = R.tx + (rnd() - .5) * 6, ty = groundY(tx), x0 = rnd() < .5 ? 6 : S.W - 6, y0 = 2, d = Math.hypot(tx - x0, ty - y0), sp = 1.5;
    st.shells.push({ k: 'rocket', x: x0, y: y0, vx: (tx - x0) / d * sp, vy: (ty - y0) / d * sp, g: 0, R: 10, p: 1.4, tr: [], tx });
    if (S.sfx) S.sfx('whoosh', 1);
  }
  /* ---------- обломки сбитых машин: падение с креном, куски на лету, место крушения со следом, огнём и дымом ---------- */
  const FRAG = ['wing', 'tail', 'eng', 'wheel', 'plate', 'plate'];
  function shed(p) { if (st.debris.length < 40) st.debris.push({ x: p.x - p.vx * 3, y: p.y, vx: p.vx * .5 + (rnd() - .5) * .3, vy: p.vy * .5 - rnd() * .3, k: FRAG[(rnd() * FRAG.length) | 0], r: rnd() * 6, ufo: !!p.ufo }); }
  function debrisStep() {
    for (let k = st.debris.length - 1; k >= 0; k--) {
      const d = st.debris[k]; d.vy += .03; d.x += d.vx; d.y += d.vy; d.r += d.vx * .3;
      if (d.x < 2 || d.x > S.W - 3) { st.debris.splice(k, 1); continue; }
      const gy = groundY(d.x); if (d.y < gy - 1) continue;
      st.debris.splice(k, 1); const F = st.frags || (st.frags = []); F.push({ x: d.x, k: d.k, a: d.r, gy, ufo: d.ufo ? 1 : 0, f: S.frame }); if (F.length > 80) F.shift();
      st.puffs.push({ x: d.x, y: gy - 1, t: 50, d: 1 });
    }
  }
  /* крушение: на месте — корпус носом в землю, позади борозда, вокруг куски; горит минуту, дымит ещё две. Разведчики разбирают на детали */
  function crash(p, x) {
    const d = p.vx > 0 ? 1 : -1, k = p.ufo ? 'ufo' : p.spot ? 'scout' : 'bomber', gy = groundY(x);
    const w = { x, gy, d, k, a: Math.max(.25, Math.min(.9, Math.atan2(p.vy || .5, Math.abs(p.vx) + .05))), skid: 5 + Math.round(Math.abs(p.vx) * 18), fire: 3600, f: S.frame, parts: k === 'ufo' ? 45 : k === 'scout' ? 8 : 16, seed: (rnd() * 1e4) | 0 };
    (st.wrecks || (st.wrecks = [])).push(w); if (st.wrecks.length > 8) st.wrecks.shift();
    for (let q = 0; q < 4 + (k === 'bomber' ? 3 : 0); q++) { const F = st.frags || (st.frags = []), fx = x - d * (2 + rnd() * w.skid) + (rnd() - .5) * 10; F.push({ x: fx, k: FRAG[(rnd() * FRAG.length) | 0], a: rnd() * 6, gy: groundY(fx), ufo: k === 'ufo' ? 1 : 0, f: S.frame }); }
    const dist = Math.round(x - st.wx), side = dist > 0 ? 'справа' : 'слева';
    note((k === 'ufo' ? 'Летающая тарелка рухнула' : k === 'scout' ? 'Сбитый разведчик рухнул' : 'Сбитый бомбардировщик рухнул') + ' ' + (Math.abs(dist) < 8 ? 'прямо у люка' : 'в ' + Math.abs(dist) + ' клетках ' + side + ' от люка') + '. Обломки разберут разведчики: детали +' + w.parts, true);
    S.shake = Math.max(S.shake, 4);
  }
  function wrecksStep() {
    for (let k = (st.wrecks || []).length - 1; k >= 0; k--) {
      const w = st.wrecks[k]; if (w.fire > 0) w.fire--;
      const age = S.frame - w.f; if (age < 0) w.f = S.frame;
      if (w.fire > 0 && S.frame % 9 === 0) st.puffs.push({ x: w.x - w.d * 8 + (rnd() - .5) * 3, y: w.gy - 16, t: 0 });   /* столб чёрного дыма — видно издалека */
      else if (w.fire <= 0 && age < 3600 * 3 && S.frame % 30 === 0) st.puffs.push({ x: w.x - w.d * 3, y: w.gy - 3, t: 20 });
      if (w.fire > 0 && S.frame % 4 === 0 && st.sparks.length < 60 && rnd() < .3) st.sparks.push({ x: w.x - w.d * (2 + rnd() * 6), y: w.gy - 3, t: 0, s: (rnd() * 100) | 0 });
      if (w.fire > 0) for (const e of S.ents) if (!e.dying && Math.abs(e.x - (w.x - w.d * 3)) < 3 && floorOf(e) === -1 && S.frame % 30 === 0) { e.hp -= 3; e.hurt = 6; if (e.hp <= 0) S.die(e, 'fire', 'сгорел у обломков самолёта'); }
      if (w.parts <= 0 || age > 3600 * 20) { st.wrecks.splice(k, 1); if (st.frags) st.frags = st.frags.filter((f) => Math.abs(f.x - w.x) > w.skid + 8); }
    }
    if (st.frags && S.frame % 600 === 0) { for (const f of st.frags) if (f.f > S.frame) f.f = S.frame; st.frags = st.frags.filter((f) => S.frame - f.f < 3600 * 20); }
    if (S.frame % 90 === 45) { for (const w of st.wrecks || []) w.gy = groundY(w.x); for (const f of st.frags || []) f.gy = groundY(f.x); }
  }
  /* корпус на земле: 1 клетка = 2 точки. Нос в земле под углом падения, хвост торчит, крыло отломано; борозда позади */
  function drawWreck(c, w, T0, px) {
    const X = Math.round(w.x * 2), G = Math.round(w.gy * 2), d = w.d, hsh = (q) => { let v = (w.seed * 374761393 + q * 668265263) | 0; v = (v ^ (v >>> 13)) * 1274126177; return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
    for (let q = 0; q < w.skid * 2; q++) { const x = X - d * q, gy = Math.round(groundYc(x / 2) * 2); px(x, gy, 1, 2, q % 3 ? '#2a221c' : '#3a2e24'); if (hsh(q) < .25) px(x, gy - 1, 1, 1, '#4a3c30'); }   /* борозда */
    c.save(); c.translate(X, G + 1); if (d < 0) c.scale(-1, 1); c.rotate(w.a);
    const R = (x, y, ww, h, col) => { c.fillStyle = col; c.fillRect(x, y, ww, h); };
    if (w.k === 'ufo') {
      R(-20, -5, 26, 5, '#8a94a0'); R(-20, -5, 26, 1, '#c8d0da'); R(-16, -8, 10, 3, '#5ac8d8'); R(-15, -8, 3, 1, '#c0f8ff'); R(-20, -1, 26, 1, '#4a525c');
      for (let q = 0; q < 4; q++) R(-18 + q * 6, -3, 2, 1, (T0 >> 4) % 4 === q && w.fire > 0 ? '#7aff9a' : '#2a3a34');
      R(4, -6, 4, 2, '#2a2a30'); R(-6, -4, 3, 3, '#1a1a20');   /* пробоина */
    } else {
      const L = w.k === 'scout' ? 18 : 28;
      R(-L - 1, -6, L + 1, 7, '#1a1c22'); R(-L, -5, L, 5, '#56606c'); R(-L, -5, L, 1, '#8a94a2'); R(-L, -1, L, 1, '#363c46');
      R(-L - 3, -12, 7, 9, '#1a1c22'); R(-L - 2, -11, 5, 7, '#56606c'); R(-L - 2, -11, 5, 1, '#8a94a2'); R(-L - 1, -10, 1, 1, '#a83a2a');   /* хвост с красной меткой */
      R(-L + 8, -7, 10, 2, '#6a7480'); R(-L + 17, -8, 3, 2, '#2a2a30');   /* обломанное крыло */
      for (let q = 0; q < 5; q++) R(-L + 3 + q * 5, -4, 2, 1, '#6a4a30');   /* ржавые заклёпки */
      R(-6, -5, 3, 4, '#1a1a20'); R(-3, -4, 2, 3, '#2a2a30');   /* рваный край у носа */
    }
    if (w.fire > 0) for (let q = 0; q < 7; q++) { const fx = -8 - q * 3 + ((T0 + q * 5) % 3), h = 3 + ((T0 * 3 + q * 7) % 5); R(fx, -5 - h, 2, h, (T0 + q) & 2 ? '#ffb030' : '#ff6020'); if (q & 1) R(fx, -6 - h, 1, 1, '#fff0a0'); }
    c.restore();
  }
  function drawFrag(c, f, px) {
    const X = Math.round(f.x * 2), G = Math.round(f.gy * 2), m = f.ufo ? '#8a94a0' : '#3a3e48', hi = f.ufo ? '#c8d0da' : '#5a5e6a', fl = Math.cos(f.a) > 0 ? 1 : -1;
    switch (f.k) {
      case 'wing': px(X - 5, G - 2, 10, 2, m); px(X - 5, G - 2, 10, 1, hi); px(X + (fl > 0 ? 4 : -6), G - 3, 2, 1, m); break;
      case 'tail': px(X - 1, G - 6, 4, 6, m); px(X - 1, G - 6, 4, 1, hi); px(X, G - 5, 1, 1, f.ufo ? '#7aff9a' : '#a83a2a'); break;
      case 'eng': px(X - 3, G - 4, 6, 4, '#2e3038'); px(X - 3, G - 4, 6, 1, '#4a4c56'); px(X + 3 * fl, G - 5, 1, 5, '#6a6a72'); break;
      case 'wheel': px(X - 1, G - 4, 3, 1, '#1e1c1e'); px(X - 2, G - 3, 5, 2, '#1e1c1e'); px(X - 1, G - 1, 3, 1, '#1e1c1e'); px(X, G - 3, 1, 1, '#6a6670'); break;
      default: px(X - 2, G - 1, 4, 1, m); px(X - 1, G - 2, 2, 1, hi);
    }
  }
  /* ---------- пришельцы: редко (раз в 35–90 лет), ночью прилетает тарелка и делает одно дело:
     забирает разведчика (вернётся через 1–3 года — другим), зверя или тело, оставляет «подарок», выжигает знак над убежищем
     или просвечивает комнату лучом (кто там — исцелён или начинает светиться). Зенитки по ней бьют; она отвечает лучом по зенитке;
     сбитая — падает, обломки дают много деталей и ядрышки ---------- */
  const UFO_ACT = { take: 'Пришельцы забрали', animal: 'зверь', body: 'тело', gift: 'подарок', sign: 'знак', probe: 'луч в убежище' };
  function ufoPick() {
    const L = [], add = (k, w, tg, x) => L.push({ k, w, tg, x });
    for (const e of S.ents) if (e.bunk && !e.dying && !e.npc && e.post === 'scout' && floorOf(e) === -1 && !e.lad) add('take', 3, e, e.x);
    for (const o of S.ents) if (o.dying && !o.npc && floorOf(o) === -1 && o.dragBy == null) add('body', 2, o, o.x);
    for (const w of st.wrecks || []) add('body', 1.5, w, w.x);
    if (typeof Fauna !== 'undefined') for (const a of Fauna.list) if (!a.dead && a.st !== 'fly') { add('animal', .5, a, a.x); }
    add('gift', 2, null, (st.safeR || 60) + 10 + rnd() * Math.max(10, S.W - (st.safeR || 60) - 30));
    add('sign', 1.5, null, st.wx + 14 + rnd() * Math.max(6, (st.safeR || 60) - st.wx - 24));
    const R0 = st.rooms.filter((r) => done(r)); if (R0.length) { const r = R0[(rnd() * R0.length) | 0]; add('probe', 1.5, r, r.x0 + RW / 2); }
    let t = rnd() * L.reduce((a, q) => a + q.w, 0); for (const q of L) { t -= q.w; if (t <= 0) return q; } return L[L.length - 1];
  }
  function ufoStep() {
    if (st.won) { st.ufo = null; return; }
    if (st.ufoT == null) st.ufoT = Math.round((20 + rnd() * 40) * YEAR);
    const U = st.ufo;
    if (!U) {
      if (--st.ufoT > 0) return;
      if ((Sky.Y.night || 0) < .6 || st.raid || (st.rad && st.rad.on)) { st.ufoT = 600; return; }
      st.ufoT = Math.round((35 + rnd() * 55) * YEAR);
      const P = ufoPick(), from = rnd() < .5 ? -24 : S.W + 24;
      st.ufo = { x: from, y: 6, vx: 0, vy: 0, ph: 'in', t: 0, hp: 6, zapT: 0, act: P.k, tg: P.tg, tx: P.x, at: 0 };
      st.ufoN = (st.ufoN | 0) + 1;
      note(st.ufoN === 1 ? 'Над пустошью странный огонь. Бесшумный, круглый — такого здесь ещё не видели' : 'Снова странный огонь в небе: тарелка вернулась', true); if (S.sfx) S.sfx('zap', .5);
      for (const e of dwellers()) if (!e.sleep && rnd() < .5) emo(e, 'alert', 90);
      return;
    }
    U.t++; if (U.zapT > 0) U.zapT--;
    const tgX = () => { const t = U.tg; return t && t.x != null ? t.x : U.tx; };
    if (U.ph === 'fall') {
      U.vy += .03; U.x += U.vx; U.y += U.vy; if (S.frame % 3 === 0) st.puffs.push({ x: U.x, y: U.y, t: 0 }); if (S.frame % 10 === 0) shed({ x: U.x, y: U.y, vx: U.vx, vy: U.vy, ufo: 1 });
      const x = Math.round(U.x), y = Math.round(U.y + 2);
      if (x < 2 || x > S.W - 3) { st.ufo = null; return; }
      if (y >= S.H - 3 || (y > 1 && !soft(S.A.type[idx(x, y)]))) { st.ufo = null; S.blast(x, y, 6, 1.1, { fire: 1 }); crash({ vx: U.vx, vy: U.vy, ufo: 1 }, x); }
      return;
    }
    if (U.ph === 'out') { U.vy = Math.max(-1.4, U.vy - .03); U.y += U.vy; U.x += U.vx; if (U.y < -24 || U.x < -40 || U.x > S.W + 40) st.ufo = null; return; }
    const ty = U.act === 'probe' ? st.surf - 26 : st.surf - 30, tx = tgX();
    if (U.ph === 'in') {
      const dx = tx - U.x, dy = ty - U.y, d = Math.hypot(dx, dy), sp = Math.min(1.1, .08 + d * .02);
      U.x += dx / (d || 1) * sp; U.y += dy / (d || 1) * sp;
      if (d < 1.5) { U.ph = 'act'; U.at = 0; if (S.sfx) S.sfx('zap', .3); }
      if (U.t > 3600) { U.ph = 'out'; U.vx = rnd() < .5 ? -.6 : .6; }
      return;
    }
    /* луч */
    U.at++; U.x += (tx - U.x) * .05; U.y = ty + Math.sin(U.t * .05) * .6;
    const lift = (o) => { if (o.k != null) { o.y -= .35; o.vy = 0; } else { o.pop = -.42; o.stun = Math.max(o.stun || 0, 10); o.x += (U.x - o.x) * .05; } return o.y <= U.y + 7; };   /* люди — толчком вверх (sim.js: pop), звери — напрямую */
    const done0 = () => { U.ph = 'out'; U.vx = (rnd() < .5 ? -1 : 1) * (.4 + rnd() * .4); U.vy = 0; };
    const t = U.tg;
    switch (U.act) {
      case 'take': {
        if (!t || t.dying || S.ents.indexOf(t) < 0 || floorOf(t) !== -1 || (t.lad && !t.beam) || Math.abs(t.x - U.x) > 6) { if (t) t.beam = 0; done0(); break; }   /* успел в люк или убежал из луча — не достать */
        if (U.at < 60) { emo(t, 'alert', 60); t.stun = Math.max(t.stun || 0, 30); t.beam = 1; break; }
        t.beam = 1; t.lad = null; if (st.ctl === t.id) take(null);
        if (lift(t) || U.at > 600) {
          S.ents.splice(S.ents.indexOf(t), 1); t.beam = 0; t.job = null; t.lad = null; t.post = null; t.ufo = 1;
          st.away.push({ e: t, back: S.frame + Math.round((1 + rnd() * 2) * YEAR), ufo: 1 });
          note('Пришельцы забрали ' + t.name + ' прямо с пустоши! Луч поднял ' + gn(t, 'его', 'её') + ' в тарелку', true); for (const o of dwellers()) if (relOf(o, t) > 1) { o.grief = 900; emo(o, 'down', 150); }
          autoAssign(); done0();
        }
        break;
      }
      case 'animal': {
        if (!t || t.dead || Fauna.list.indexOf(t) < 0) { done0(); break; }
        t.flee = 0; if (lift(t) || U.at > 500) { Fauna.list.splice(Fauna.list.indexOf(t), 1); note('Тарелка подняла лучом ' + (Fauna.KINDS[t.k].va || 'зверя') + ' и улетела', false); done0(); }
        break;
      }
      case 'body': {
        if (t && t.skid != null) {   /* обломки самолёта: тают в луче */
          if (U.at === 1) note('Тарелка зависла над обломками самолёта', false);
          if (S.frame % 8 === 0) st.puffs.push({ x: t.x + (rnd() - .5) * 8, y: t.gy - 2 - rnd() * 6, t: 40 });
          if (U.at > 360) { const k = (st.wrecks || []).indexOf(t); if (k >= 0) st.wrecks.splice(k, 1); if (st.frags) st.frags = st.frags.filter((f) => Math.abs(f.x - t.x) > t.skid + 8); note('Пришельцы забрали обломки самолёта: на земле — ни винтика', false); done0(); }
          break;
        }
        if (!t || S.ents.indexOf(t) < 0) { done0(); break; }
        if (lift(t) || U.at > 600) { S.ents.splice(S.ents.indexOf(t), 1); note('Пришельцы забрали тело' + (t.name ? ' ' + t.name : ''), false); done0(); }
        break;
      }
      case 'gift': if (U.at > 240) { const x = Math.round(U.x); st.caches.push({ x, open: false, gy: groundY(x), alien: 1 }); note('Тарелка опустила на землю что-то блестящее и улетела. Разведчики могут забрать', true); done0(); } break;
      case 'sign': if (U.at > 300) { (st.signs || (st.signs = [])).push({ x: U.x, f: S.frame, r: 9 + rnd() * 5 }); for (const e of dwellers()) { e.sleep = 0; emo(e, 'alert', 120); } note('Тарелка выжгла над убежищем светящийся круг. Внизу никто не спал', true); done0(); } break;
      case 'probe': {
        if (!t || !done(t)) { done0(); break; }
        if (U.at > 300) {
          const D = dwellers().filter((e) => floorOf(e) === t.f && e.x > t.x0 - 2 && e.x < t.x0 + RW + 2), e = D[(rnd() * D.length) | 0];
          if (!e) note('Луч тарелки прошёл сквозь землю в ' + TYPES[t.type].n.toLowerCase() + ': там было пусто. Лампы мигнули', false);
          else if (rnd() < .55) { e.hp = 100; if (e.mut && e.mut.rot) { delete e.mut.rot; e.rot = 0; } emo(e, 'heart', 150); note('Луч прошёл сквозь землю прямо в ' + TYPES[t.type].n.toLowerCase() + '. ' + e.name + ' ' + gn(e, 'проснулся', 'проснулась') + ' здоровым — даже старые раны затянулись', true); }
          else { addMut(e, 'glow', true); emo(e, 'alert', 150); note('Луч прошёл сквозь землю в ' + TYPES[t.type].n.toLowerCase() + '. ' + e.name + ' теперь светится в темноте', true); }
          if (st.res.power > 5) addRes('power', -5); done0();
        }
        break;
      }
      default: done0();
    }
  }
  /* зенитка попала в тарелку: та отвечает лучом по стрелявшей (раз в 2,5 с), бросает дело и уходит; сбитая падает */
  function ufoHit(g) {
    const U = st.ufo; U.hp--; st.puffs.push({ x: U.x, y: U.y, t: 10 });
    if (U.tg && U.tg.beam) U.tg.beam = 0;
    if (U.hp <= 0) { U.ph = 'fall'; U.vx = (rnd() - .5) * .8; U.vy = 0; note('Зенитки сбили летающую тарелку!', true); return; }
    if (U.ph !== 'out') { U.ph = 'out'; U.vx = (U.x > g.x ? 1 : -1) * .5; U.vy = 0; }
    if (U.zapT <= 0) {
      U.zapT = 150; (st.beams || (st.beams = [])).push({ x0: U.x, y0: U.y + 2, x1: g.x, y1: g.y - 2, t: 0 });
      S.blast(g.x, g.y, 3, 1.3, { fire: .4 }); for (let dx = -1; dx <= 1; dx++) { const i = idx(g.x + dx, g.y); if (S.A.type[i] === E.METAL) S.put(i, E.AIR); }
      note('Тарелка ударила лучом по зенитке', true); if (S.sfx) S.sfx('zap', 1);
    }
  }
  function attacks() {
    guns();
    for (let k = st.planes.length - 1; k >= 0; k--) {
      const p = st.planes[k]; p.x += p.vx;
      if (p.down) {   /* сбит: падает с дымом; где упал — взрыв (с несброшенными бомбами — сильнее) */
        p.vy = (p.vy || 0) + .025; p.y += p.vy; p.vx *= .995; if (S.frame % 3 === 0) st.puffs.push({ x: p.x - p.vx * 8, y: p.y, t: 0 });
        if (S.frame % 2 === 0 && st.sparks.length < 60) st.sparks.push({ x: p.x - p.vx * 4, y: p.y - 1, t: 0, s: (rnd() * 100) | 0 });
        if (S.frame % 12 === 0 && rnd() < .5) shed(p);   /* на лету отваливаются куски: видно, где он разваливался */
        const x = Math.round(p.x), y = Math.round(p.y + 2);
        if (x > 1 && x < S.W - 2 && y > 1 && (y >= S.H - 3 || !soft(S.A.type[idx(x, y)]))) { st.planes.splice(k, 1); S.blast(x, y, 6 + p.T.length, 1.1 + .1 * p.T.length, { fire: 1.2 }); scrap(x, y, 6); for (let q = 0; q < 8; q++) st.puffs.push({ x: x + (rnd() - .5) * 8, y: y - rnd() * 5, t: rnd() * 20 }); crash(p, x); }
        continue;
      }
      if (p.T.length && (p.vx > 0 ? p.x >= p.T[0] : p.x <= p.T[0])) { p.T.shift(); const b = st.raid && st.raid.b; if (b === 'inc' || b === 'pen') st.shells.push({ k: b, x: p.x, y: p.y + 3, vx: p.vx * .4, vy: 0, g: .03, R: b === 'pen' ? 6 : 3, p: b === 'pen' ? 1.3 : .6, tr: [], dep: 0 }); else { Arms.spawn('ABOMB', Math.max(4, Math.min(S.W - 5, p.x)), Math.round(p.y + 3), p.vx * .4); st.bombs.push(Arms.list[Arms.list.length - 1]); } }
      if (p.x < -24 || p.x > S.W + 24) { st.planes.splice(k, 1); if (p.spot && !p.down) { st.spotted = 1; st.raidT = Math.min(st.raidT, 45 * 60); note('Разведчик ушёл и засёк убежище: жди точного обстрела', true); } }
    }
    for (let k = st.shells.length - 1; k >= 0; k--) {
      const s = st.shells[k]; let hit = false;
      for (let q = 0; q < 3 && !hit; q++) {   /* по трети шага: тонкий свод не пролететь насквозь */
        s.vy += s.g / 3; s.x += s.vx / 3; s.y += s.vy / 3;
        const x = Math.round(s.x), y = Math.round(s.y);
        if (x < 1 || x > S.W - 2 || y > S.H - 2) { hit = 'out'; break; }
        if (y >= 1) { const t = T(x, y); if (t !== E.AIR && KIND[t] !== K.GAS) hit = true;
          if (hit && s.k === 'pen') { const i = idx(x, y), cost = soft(t) ? 0 : t === E.WALL ? 13 : t === E.METAL ? 6 : t === E.STONE ? 2 : 1; if (s.dep + cost <= 26) { if (cost) { S.put(i, E.AIR); s.dep += cost; if (rnd() < .4) dust(i); } hit = false; s.vy = Math.min(s.vy, 1.2); } }   /* бетонобойная: запас пробития 26 — грунт 1, камень 2, металл 6, броня 13; кончился — взрыв */
        }
        if (!hit) for (const e of S.ents) if (!e.dying && Math.abs(e.x - s.x) < 1 && s.y > e.y - 12 && s.y < e.y + .5) { hit = true; break; }
      }
      s.tr.push(s.x, s.y); if (s.tr.length > 18) s.tr.splice(0, 2);
      if (s.k === 'rocket') st.puffs.push({ x: s.x - s.vx, y: s.y - s.vy, t: 0 });
      if (!hit) continue;
      st.shells.splice(k, 1); if (hit === 'out') continue;
      S.blast(Math.round(s.x), Math.round(s.y), s.R, s.p, s.k === 'rocket' ? { fire: 1.3 } : s.k === 'inc' ? { fire: 2 } : null); scrap(s.x, s.y, s.k === 'rocket' ? 5 : 2);
      if (s.k === 'inc') for (let q = 0; q < 30; q++) { const xx = Math.round(s.x + (rnd() - .5) * 16), yy = Math.round(s.y - rnd() * 7); if (xx > 1 && xx < S.W - 2 && yy > 1) { const i = idx(xx, yy), t = S.A.type[i]; if (t === E.AIR) S.put(i, E.FIRE); else if (t === E.WOOD) S.A.Tm[i] = Math.max(S.A.Tm[i], 600); } }   /* зажигательная: огонь вокруг, дерево вспыхивает */
      for (let q = 0; q < (s.k === 'rocket' ? 10 : 4); q++) st.puffs.push({ x: s.x + (rnd() - .5) * s.R, y: s.y - rnd() * s.R * .6, t: rnd() * 20 });
    }
    for (let k = st.sparks.length - 1; k >= 0; k--) if (++st.sparks[k].t > 14) st.sparks.splice(k, 1);
    for (let k = st.tracers.length - 1; k >= 0; k--) if (++st.tracers[k].t > 6) st.tracers.splice(k, 1);
    for (let k = st.puffs.length - 1; k >= 0; k--) { const f = st.puffs[k]; f.t++; f.y -= .04; if (f.t > 110) st.puffs.splice(k, 1); }
    if (st.puffs.length > 160) st.puffs.splice(0, st.puffs.length - 160);
    /* далёкие взрывы на горизонте: идёт война — где-то бьют по другим; звук приходит позже вспышки */
    if (!st.won && --st.farT <= 0) { const w = war(); st.farT = Math.round((st.raid ? 70 : 240 + 900 * (1 - w)) * (.5 + rnd())); if (w > .12 || st.raid) st.far.push({ x: 8 + rnd() * (S.W - 16), y: st.surf - 1 - rnd() * 3, t: 0, s: .5 + rnd() * (rnd() < .1 ? 1.6 : .8), d: 40 + ((rnd() * 90) | 0) }); }
    for (let k = st.far.length - 1; k >= 0; k--) { const f = st.far[k]; f.t++; if (f.t === f.d) { if (S.sfx) S.sfx('boom', .06 + .08 * f.s); S.shake = Math.max(S.shake, .7 * f.s); } if (f.t > (f.gun ? 14 : f.air ? 70 : 320)) st.far.splice(k, 1); }
  }
  /* зенитки (кисть «Зенитка», ui.js): стоят на трёх клетках металла на земле; выбило основание — разбита. Бьют очередями по самолётам,
     ракетам и снарядам в небе (ракеты — первыми), каждая очередь — немного энергии; без энергии молчат */
  function gunWhy(x, y) {
    x = Math.round(x); if (!on) return 'нет';
    const gy = groundY(x) - 1;
    if (x < 4 || x > S.W - 5 || Math.abs(x - st.wx) < 3 || Math.abs(y - gy) > 14) return 'место';
    if (st.guns.length >= GUN_MAX) return 'много';
    if (st.guns.some((g) => Math.abs(g.x - x) < 8)) return 'тесно';
    return st.res.parts < GUN_COST ? 'детали' : '';
  }
  function placeGun(x, y) {
    const why = gunWhy(x, y); if (why) return why;
    x = Math.round(x); const gy = groundY(x) - 1;
    if (!spend(GUN_COST)) return 'детали';
    for (let dx = -1; dx <= 1; dx++) { const i = idx(x + dx, gy); S.put(i, E.METAL); st.own[i] = E.METAL; prot.add(i); }
    st.guns.push({ x, y: gy, cd: 30, a: -1.3, fl: 0 }); note('Зенитка на позиции', false); if (S.sfx) S.sfx('tap', .6); return '';
  }
  let gunSnd = -99;
  function guns() {
    for (let k = st.guns.length - 1; k >= 0; k--) {
      const g = st.guns[k];
      if ((S.frame + k * 3) % 10 === 0) { let n = 0; for (let dx = -1; dx <= 1; dx++) if (S.A.type[idx(g.x + dx, g.y)] === E.METAL) n++; if (n < 2) { st.guns.splice(k, 1); scrap(g.x, g.y, 4); note('Зенитку разбило', true); continue; } }
      if (g.fl > 0) g.fl--;
      if (--g.cd > 0) continue;
      let best = null, bs = 1e9;
      for (const p of st.planes) if (!p.down) { const d = Math.hypot(p.x - g.x, p.y - g.y); if (d < GUN_R && d < bs) { bs = d; best = p; } }
      const U0 = st.ufo; if (U0 && U0.ph !== 'fall' && U0.x > 0 && U0.x < S.W) { const d = Math.hypot(U0.x - g.x, U0.y - g.y); if (d < GUN_R && d * .8 < bs) { bs = d * .8; best = U0; } }
      for (const q of st.shells) { const d = Math.hypot(q.x - g.x, q.y - g.y), sc = d * (q.k === 'rocket' ? .4 : 1.6); if (d < (q.k === 'rocket' ? 64 : 44) && q.y < g.y - 8 && sc < bs) { bs = sc; best = q; } }
      /* в небе пусто — бьют по земле: мутанты и дикие роботы на пустоши, кто ближе к люку — первым; своих рядом с целью — не стреляют */
      let foe = null;
      if (!best || (best.T && bs > 60)) {
        let fs = 1e9;
        for (const m of S.ents) {
          if (!hostile(m) || m.z || floorOf(m) !== -1) continue;
          const d = Math.hypot(m.x - g.x, m.y - g.y), dh = Math.abs(m.x - st.wx); if (d > GUN_GR || d < 4) continue;
          if (S.ents.some((o) => !o.dying && !hostile(o) && Math.abs(o.x - m.x) < 3 && Math.abs(o.y - m.y) < 8)) continue;
          const sc = d * .6 + dh * .8; if (sc < fs) { fs = sc; foe = m; }
        }
        if (foe) best = null;
      }
      if (foe) {
        g.a = Math.atan2(foe.y - 5 - (g.y - 3), foe.x - g.x);
        if (st.res.power < .5) { g.cd = 6; continue; }
        g.cd = 14; g.fl = 3; st.res.power -= .04;
        const hit = rnd() < .55 - .25 * Math.min(1, Math.abs(foe.x - g.x) / GUN_GR);
        st.tracers.push({ x0: g.x + Math.cos(g.a) * 6, y0: g.y - 3 + Math.sin(g.a) * 6, x1: foe.x + (hit ? 0 : (rnd() - .5) * 6), y1: foe.y - 5 + (hit ? 0 : (rnd() - .5) * 5), t: 0 });
        if (S.sfx && S.frame - gunSnd > 5) { gunSnd = S.frame; S.sfx('tap', .4); }
        if (hit) { S.hitEnt({ x: g.x, atk: 0 }, foe, isWild(foe) ? 16 : 22, isWild(foe) ? 'разбит зениткой' : 'сражён зениткой'); st.puffs.push({ x: foe.x, y: foe.y - 5, t: 40 }); if (foe.dying && !foe.kn) { foe.kn = 1; st.gunKills = (st.gunKills | 0) + 1; if (st.gunKills === 1 || st.gunKills % 10 === 0) note('Зенитки бьют по земле: у люка ' + (isWild(foe) ? 'разбит дикий робот' : 'убит мутант') + (st.gunKills > 1 ? ' (всего ' + st.gunKills + ')' : ''), false); } }
        else if (rnd() < .5) { const x = Math.round(foe.x + (rnd() - .5) * 6); st.puffs.push({ x, y: groundY(x) - 1, t: 50, d: 1 }); }
        continue;
      }
      if (!best) { g.a += (-1.3 - g.a) * .05; g.cd = 4; continue; }
      const tx = best.x + best.vx * 5, ty = best.y + (best.vy || 0) * 5;
      g.a = Math.atan2(ty - (g.y - 3), tx - g.x);
      if (g.a > -.2 || g.a < -Math.PI + .2 || st.res.power < .5) { g.cd = 6; continue; }
      g.cd = 9; g.fl = 3; st.res.power -= .05;
      if (best === st.ufo) { const hit = rnd() < .12; st.tracers.push({ x0: g.x + Math.cos(g.a) * 6, y0: g.y - 3 + Math.sin(g.a) * 6, x1: tx + (hit ? 0 : (rnd() - .5) * 10), y1: ty + (hit ? 0 : (rnd() - .5) * 8), t: 0 }); if (S.sfx && S.frame - gunSnd > 5) { gunSnd = S.frame; S.sfx('tap', .4); } if (hit) ufoHit(g); continue; }
      const pl = !!best.T, dd = Math.hypot(best.x - g.x, best.y - g.y), hit = rnd() < (pl ? .08 : best.k === 'rocket' ? .22 : .07) * (1.2 - .6 * dd / GUN_R);   /* дальше — реже попадает */
      st.tracers.push({ x0: g.x + Math.cos(g.a) * 6, y0: g.y - 3 + Math.sin(g.a) * 6, x1: tx + (hit ? 0 : (rnd() - .5) * 10), y1: ty + (hit ? 0 : (rnd() - .5) * 10), t: 0 });
      if (S.sfx && S.frame - gunSnd > 5) { gunSnd = S.frame; S.sfx('tap', .4); }
      if (!hit) { if (rnd() < .4) st.puffs.push({ x: tx + (rnd() - .5) * 10, y: ty + (rnd() - .5) * 8, t: 30 }); continue; }
      if (pl) { best.hp--; st.puffs.push({ x: best.x, y: best.y, t: 10 }); if (best.hp <= 0) { best.down = 1; if (best.spot) { st.spotDown = (st.spotDown | 0) + 1; note('Разведчик сбит: точного обстрела не будет', true); } else { st.downed++; if (st.raid) st.raid.down++; note('Зенитка сбила бомбардировщик', true); } } }
      else { st.shells.splice(st.shells.indexOf(best), 1); st.far.push({ x: best.x, y: best.y, t: 0, s: best.k === 'rocket' ? .7 : .35, d: 2, air: 1 }); if (st.raid) st.raid.shot++; st.shotAir = (st.shotAir | 0) + 1; }
    }
  }
  /* землетрясение: трясёт; голые грани камня осыпаются, из сводов выпадают куски металла, люди спотыкаются. Потом жители чинят */
  function quakes() {
    if (st.quake) {
      const Q = st.quake; Q.t++;
      S.shake = Math.max(S.shake, 1.5 + Q.p * 1.6 * Math.sin(Math.PI * Q.t / Q.dur));
      if (Q.t % 5 === 0) {
        const x0 = Math.max(2, st.wx - 3), x1 = Math.min(S.W - 3, span() + 14);
        for (let n = 0; n < Q.p * 5; n++) {
          const x = (x0 + rnd() * (x1 - x0)) | 0, y = (st.surf + rnd() * (S.H - 8 - st.surf)) | 0, i = idx(x, y), t = S.A.type[i];
          if ((t === E.STONE || t === E.EARTH) && !st.own[i] && (T(x, y + 1) === E.AIR || T(x - 1, y) === E.AIR || T(x + 1, y) === E.AIR)) S.put(i, t === E.STONE ? E.GRAVEL : E.SAND);
        }
        const R0 = st.rooms.filter(done); if (R0.length && rnd() < .25 * Q.p) { const r = R0[(rnd() * R0.length) | 0], L = fitList(r), i = L[(rnd() * L.length) | 0]; if (S.A.type[i] === E.METAL) S.launch(i, (rnd() - .5) * .6, .2); }
        const own = Object.keys(st.own); if (own.length && rnd() < .3 * Q.p) { const i = +own[(rnd() * own.length) | 0]; if (S.A.type[i] === E.METAL) S.launch(i, (rnd() - .5) * .6, .2); }
        for (const e of S.ents) if (!e.dying && !e.lad && rnd() < .015 * Q.p) e.stun = Math.max(e.stun || 0, 16);
        if (Q.t % 30 === 0 && S.sfx) S.sfx('crack', .25 + .1 * Q.p);
      }
      if (Q.t >= Q.dur) { st.quake = null; st.quakeT = Math.round((4 + rnd() * 6) * YEAR); note('Толчки стихли. Жители чинят, что выбило', false); }
      return;
    }
    if (--st.quakeT <= 0 && !st.raid) { const p = rnd() < .2 ? 3 : rnd() < .5 ? 2 : 1; st.quake = { t: 0, dur: 300 + p * 180, p }; note(['Земля дрожит', 'Землетрясение!', 'Сильное землетрясение!'][p - 1], true); if (S.sfx) S.sfx('boom', .3 + .2 * p); }
  }
  /* всё на пустоши стоит на земле: подмыло воронкой — оседает (постройки — до нижней точки под собой, лишнее прячется за землёй) */
  function settle() {
    let ch = false;
    for (const s of st.sites) { const a = s.k === 'tower' ? s.x - 1 : s.x, b = s.k === 'tower' ? s.x + 6 : s.x + s.w; let g = 0; for (let x = Math.floor(a); x <= Math.floor(b); x++) g = Math.max(g, groundY(x)); if (g !== s.gy) { s.gy = g; ch = true; } }
    if (ch) ver++;
    for (const q of st.caches) q.gy = Math.max(groundY(q.x - 2), groundY(q.x), groundY(q.x + 2));
    for (const a of st.arts) a.gy = groundY(a.x);
    for (const a of st.anoms) a.gy = groundY(a.x);
    for (const k in st.own) if (S.A.type[+k] !== st.own[k]) { delete st.own[k]; prot.delete(+k); }   /* выбитое — уже не своё */
  }
  /* радиационный выброс: предупреждение, потом 40 с зелёного неба — кто наверху, облучается; мутантам нипочём; к концу века выбросы реже */
  function radiation() {
    if (st.rad) {
      const R = st.rad; R.t++;
      if (R.t === 1) note('Скоро выброс! Всем в убежище', true);
      if (R.t === 600) { R.on = true; if (Sky.Y) Sky.Y.waste = 2; note('Радиационный выброс!', true); if (S.sfx) S.sfx('zap', 1); }
      if (R.on && S.frame % 30 === 0) for (const e of S.ents) { if (e.dying || e.npc === 'mutant' || floorOf(e) !== -1) continue; e.hp -= (e.npc === 'robot' ? 1 : 4) * (.3 + .7 * radLvl()) * (1 - .2 * (e.ga | 0)); e.hurt = 6; if (e.hp <= 0) S.die(e, 'gas', e.npc === 'robot' ? 'выгорел в выбросе' : 'облучён в выбросе'); }
      if (R.on && S.frame % 30 === 0) for (const e of S.ents) {   /* внутри тоже: верхние этажи облучаются, слабее под укреплённым сводом; ниже второго — безопасно */
        if (e.dying || e.npc || !e.bunk || !inside(e)) continue; const f = floorOf(e); if (f > 1) continue;
        const r = st.rooms.find((q) => q.f === f && e.x > q.x0 - 1 && e.x < q.x0 + RW + 1), d = (f === 0 ? .9 : .4) * (1 - .35 * ((r && r.arm) | 0)) * (1 - .2 * (e.ga | 0));
        e.hp -= d; e.hurt = 3; if ((S.frame + e.id * 30) % 150 === 0) emo(e, 'alert', 60); if (e.hp <= 0) S.die(e, 'gas', 'облучён в выбросе');
      }
      if (R.on && S.frame % 90 === 0) S.shake = Math.max(S.shake, 3);
      if (R.t >= 600 + 2400) { st.rad = null; if (year() >= 650) clearSky(); else if (Sky.Y) Sky.Y.waste = 1; st.radT = Math.round((160 + rnd() * 120) * 60 / (.35 + .65 * radLvl())); note('Выброс кончился', false); afterEmission(); }
      return;
    }
    if (--st.radT <= 0 && !st.raid && radLvl() > .07) st.rad = { t: 0, on: false };
  }
  /* выжившие приходят к люку, пока есть свободные кровати; ночью приходят мутанты; дикие роботы — в любое время */
  function visitors() {
    const W = S.W, y = year(), edge = () => { const x = W - 6; return [x, groundY(x) - 1]; };
    if (--st.arriveT <= 0) {
      st.arriveT = Math.round((st.radio ? 55 : 90) * 60 * (.8 + rnd() * .5));
      const pend = S.ents.filter((e) => e.bunk && e.arr && !e.dying).length;
      if (dwellers().length + pend < beds() && !(st.rad && st.rad.on) && rnd() < .7) {
        const [x, yy] = edge(); S.spawnEnt(x, yy, false, People.randomForm(), null); const e = S.ents[S.ents.length - 1]; e.bunk = 1; e.arr = 1; e.post = null; e.safe = 1;
        note('К убежищу идёт выживший: ' + e.name, true);
      }
    }
    const night = Sky.Y.night > .55, lim = y < 20 || S.frame < st.calmT ? 0 : Math.max(1, Math.round(Math.min(7, .6 + y / 60) * (.35 + .65 * radLvl())));   /* первые годы и после сделки с мутантом — тихо */
    if (st.mutT > 0) st.mutT--;   /* отсчёт идёт и днём, выходят только ночью */
    if (night && st.mutT <= 0) {
      st.mutT = (30 - 14 * Math.min(1, y / 150) + rnd() * 12) * 60;
      if (mutants().length < lim) { const [x, yy] = edge(); S.spawnEnt(rnd() < .7 ? x : st.safeR + 10, yy, false, 'mutant', People.FORMS.mutant.abil); if (mutants().length === 1) note('Ночью на пустоши мутанты: идут к люку', true); }
    }
    const blim = y < 40 ? 0 : Math.min(4, 1 + Math.floor(y / 120));
    if (--st.botT <= 0) {
      st.botT = Math.round((50 + rnd() * 50) * 60);
      if (wilds().length < blim && rnd() < .6) { const [x, yy] = edge(); S.spawnEnt(x, yy, false, ...botF(true)); if (!st.botSeen) { st.botSeen = 1; note('На пустоши дикий робот — ржавая машина старой войны. Наши роботы с ним дерутся', true); } }
    }
  }

  /* ---------- действия игрока (ui.js) ---------- */
  /* где можно строить: этаж, до которого дошёл колодец; слот 0 или справа от готовой комнаты */
  /* что под пальцем (ui.js, «Рука»): готовая комната, свободное место под комнату или место для колодца на следующем этаже */
  function hitAt(x, y) {
    for (let f = 0; f < st.NF; f++) {
      const t = yT(f); if (y < t - 2 || y > t + IH + 1) continue;
      for (let k = 0; k < st.K; k++) {
        const x0 = slotX0(k); if (x < x0 - 2 || x > x0 + RW) continue;
        const r = roomAt(f, k); if (r) return { room: r };
        if (canBuild(f, k)) return { slot: [f, k] };
        if (placeable(f, k)) return { dig: [f, k], frac: dugFrac(f, k) };
        if (f === st.deep + 1 && k === 0) return { well: f };
        return null;
      }
    }
    return null;
  }
  /* бур: головка едет за пальцем, но сквозь породу — только выгрызая её: земля летит быстро, камень медленно, металл и броня — совсем.
     Тратит энергию; в твёрдом греется, перегретый крутит слабее. Нефть рядом с головкой высасывает в энергию, воду — в запас воды */
  const dr = { on: 0, x: 0, y: 0, tx: 0, ty: 0, a: 0, heat: 0, r: 2, grind: 0, fade: 0, dmg: new Map(), chips: [], snd: -99 };
  const CHIP = { [E.STONE]: '#8c8f9a', [E.EARTH]: '#7a5a3c', [E.METAL]: '#c4cfdc', [E.WOOD]: '#9a683a', [E.WALL]: '#6a6e78', [E.GRAVEL]: '#7c8090', [E.SAND]: '#c8b080', [E.OIL]: '#3a2618', [E.WATER]: '#5ab4ff' };
  /* бур начинает только из своих ходов: пустота, связанная с колодцем (не с любой точки земли) */
  let reachM = null, reachF = -99;
  function reachMap() {
    if (reachM && S.frame - reachF < 30) return reachM; reachF = S.frame; const W = S.W, H = S.H, q = []; const reach = reachM = new Uint8Array(W * H);
    for (let y = st.surf + 1; y <= standY(st.deep); y++) { const i = idx(st.wx, y); if (soft(S.A.type[i])) { reach[i] = 1; q.push(i); } }
    while (q.length) { const i = q.pop(), x = i % W; for (const j of [x > 1 ? i - 1 : -1, x < W - 2 ? i + 1 : -1, i - W, i + W]) { if (j < 0 || reach[j] || ((j / W) | 0) <= st.surf || j >= W * (H - 1)) continue; if (soft(S.A.type[j])) { reach[j] = 1; q.push(j); } } }
    return reach;
  }
  function canDrill(x, y) { const m = reachMap(); for (let yy = y - 3; yy <= y + 3; yy++) for (let xx = x - 3; xx <= x + 3; xx++) if (xx > 0 && xx < S.W - 1 && yy > st.surf && yy < S.H - 1 && m[idx(xx, yy)]) return true; return false; }
  function drill(x, y, r, pump) { if (!on) return false; dr.pump = !!pump; if (!dr.on) { if (!canDrill(Math.round(x), Math.round(y))) return false; dr.x = x; dr.y = y; dr.dmg.clear(); } dr.on = 1; dr.fade = 40; dr.tx = x; dr.ty = y; dr.r = (r || 2) + (st.drl ? st.drl.size | 0 : 0); return true; }
  function drillOff() { dr.on = 0; }
  const drOk = (x, y) => x >= 2 && x <= S.W - 3 && y >= st.surf - 30 && y <= S.H - 6;
  const drHard = (i, x, y, t) => (x === st.wx && y >= st.surf - 1) || (prot.has(i) && !st.own[i]) || (t === E.WALL && !st.own[i]) || HARD[t] >= (st.drl && st.drl.pow >= 3 ? 9 : 2);
  function drBreak(i, t, x, y) {
    const own = st.own[i], h = HARD[t] || .1;
    if (own) { const m0 = matOf(own); if (m0) gainParts(m0.cost * .5); delete st.own[i]; prot.delete(i); }
    else if (t === E.METAL) gainParts(.25);
    if (KIND[t] === K.POWDER || t === E.STONE) st.soil = Math.min(SOIL_CAP, st.soil + 1);
    dr.dmg.delete(i); S.put(i, !own && t === E.STONE && rnd() < .07 ? E.GRAVEL : E.AIR);
    st.res.power = Math.max(0, st.res.power - (.01 + h * .03));
    if (dr.chips.length < 140) for (let q = 0; q < 2; q++) { const a = dr.a + Math.PI + (rnd() - .5) * 2.2, v = .35 + rnd() * .5; dr.chips.push({ x: x + .5, y: y + .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .35, t: 22 + rnd() * 18, c: CHIP[t] || '#888' }); }
    if (h >= .5 && rnd() < .5) spark(i);
  }
  /* насос: стены не трогает — тянет воду вокруг головки и гонит по шлангу в запас (затопленные комнаты, вскрытые линзы) */
  function pumpStep(r) {
    const R2 = r + 4; let got = 0;
    for (let y = Math.floor(dr.y - R2); y <= dr.y + R2 && got < 8; y++) for (let x = Math.floor(dr.x - R2); x <= dr.x + R2 && got < 8; x++) {
      if (!drOk(x, y) || (x + .5 - dr.x) * (x + .5 - dr.x) + (y + .5 - dr.y) * (y + .5 - dr.y) > R2 * R2) continue; const i = idx(x, y); if (S.A.type[i] !== E.WATER) continue;
      S.put(i, E.AIR); addRes('water', .3); got++; if (dr.chips.length < 140 && rnd() < .5) dr.chips.push({ x: x + .5, y: y + .5, vx: (dr.x - x) * .12, vy: (dr.y - y) * .12, t: 8, c: '#5ab4ff' });
    }
    if (got) { st.res.power = Math.max(0, st.res.power - .008 * got); if (S.sfx && S.frame - dr.snd > 12) { dr.snd = S.frame; S.sfx('pop', .12); } }
    dr.grind = 0; dr.suck = got;
  }
  /* затопленные комнаты: больше 12 клеток воды внутри */
  const flC = { t: -99, v: [] };
  function flooded() { if (S.frame - flC.t < 60) return flC.v; flC.t = S.frame; flC.v = st.rooms.filter((r) => { if (!done(r)) return false; let n = 0; for (let y = yT(r.f); y <= standY(r.f); y++) for (let x = r.x0; x < r.x0 + RW; x++) if (S.A.type[idx(x, y)] === E.WATER) n++; return n > 12; }); return flC.v; }
  function drillStep() {
    for (let k = dr.chips.length - 1; k >= 0; k--) { const c = dr.chips[k]; c.x += c.vx; c.y += c.vy; c.vy += .05; c.vx *= .98; if (--c.t <= 0 || c.x < 1 || c.x > S.W - 2 || c.y < 1 || c.y > S.H - 2 || !soft(T(c.x | 0, c.y | 0))) dr.chips.splice(k, 1); }
    if (dr.fade > 0 && !dr.on) dr.fade--;
    const D = st.drl || {}; dr.heat = Math.max(0, dr.heat - (dr.grind ? .002 : .012) * (1 + .5 * (D.cool | 0)));
    if (!dr.on) { dr.grind = 0; return; }
    if (st.res.power < .3) { st._noPow = 1; dr.grind = 0; return; }
    const r = dr.r, hot = dr.heat > 1, dx = dr.tx - dr.x, dy = dr.ty - dr.y, d = Math.hypot(dx, dy);
    if (d > .4) dr.a = Math.atan2(dy, dx);
    const fx = dr.x + (d > .4 ? Math.cos(dr.a) : 0), fy = dr.y + (d > .4 ? Math.sin(dr.a) : 0);
    if (dr.pump) pumpStep(r); else {
    let hard = 0, n = 0;
    for (let y = Math.floor(fy - r - 1); y <= fy + r + 1; y++) for (let x = Math.floor(fx - r - 1); x <= fx + r + 1; x++) {
      if (!drOk(x, y)) continue; const q = (x + .5 - fx) * (x + .5 - fx) + (y + .5 - fy) * (y + .5 - fy), i = idx(x, y), t = S.A.type[i];
      if (t === E.OIL || t === E.WATER) { if (q <= (r + 1.5) * (r + 1.5)) { S.put(i, E.AIR); if (t === E.OIL) { addRes('power', .6); if (!st.oilSeen) { st.oilSeen = 1; note('Нефть! Бур качает её в генераторы — это энергия', true); } } else { addRes('water', .3); if (!st.aqSeen) { st.aqSeen = 1; note('Вода в породе! Бур качает её в запас. Остальное выкачает насос: ещё раз нажми на «Бур» → «Насос»', true); } } if (dr.chips.length < 140 && rnd() < .3) dr.chips.push({ x: x + .5, y: y + .5, vx: (dr.x - x) * .08, vy: (dr.y - y) * .08, t: 12, c: CHIP[t] }); } continue; }
      if (q > r * r + .5 || soft(t) || drHard(i, x, y, t)) continue;
      const h = HARD[t] || .1, v = (dr.dmg.get(i) || 0) + .022 / (h + .035) * (hot ? .35 : 1) * (1 + .6 * (D.pow | 0)); hard = Math.max(hard, h); n++;
      if (v >= 1) drBreak(i, t, x, y); else dr.dmg.set(i, v);
    }
    dr.grind = n ? hard : 0;
    if (n) { st.res.power = Math.max(0, st.res.power - (.004 + hard * .008)); dr.heat = Math.min(1.6, dr.heat + hard * .006 * (1 - .25 * (D.cool | 0))); if (S.sfx && S.frame - dr.snd > (hard > .4 ? 5 : 9)) { dr.snd = S.frame; S.sfx('crack', .12 + hard * .2); } }
    }
    if (d > .4) {   /* вперёд — если сердцевина головки уже в пустоте */
      const s = Math.min(d, .55), nx = dr.x + dx / d * s, ny = dr.y + dy / d * s, rc = Math.max(.6, r - 1); let free = true;
      for (let y = Math.floor(ny - rc); y <= ny + rc && free; y++) for (let x = Math.floor(nx - rc); x <= nx + rc; x++) { if ((x + .5 - nx) * (x + .5 - nx) + (y + .5 - ny) * (y + .5 - ny) > rc * rc) continue; if (!drOk(x, y)) { free = false; break; } const t = T(x, y); if (!soft(t)) { free = false; break; } }
      if (free) { dr.x = nx; dr.y = ny; }
    }
    if (dr.dmg.size > 600) dr.dmg.clear();
  }
  function drawDrill(c, T0) {
    for (const q of dr.chips) { c.fillStyle = q.c; c.fillRect(Math.round(q.x * 2) - 1, Math.round(q.y * 2) - 1, 2, 2); }
    if (!dr.on && dr.fade <= 0) return;
    const al = dr.on ? 1 : dr.fade / 40, r = dr.r, sh = dr.grind ? (T0 & 1 ? 1 : -1) * (dr.grind > .4 ? 1 : .5) : 0, X = dr.x * 2 + sh, Y = dr.y * 2 - sh * .5, ca = Math.cos(dr.a), sa = Math.sin(dr.a);
    c.globalAlpha = al;
    c.save(); c.translate(X, Y); c.rotate(dr.a);
    if (dr.pump) {   /* насос: шланг к колодцу и раструб; когда тянет — раструб дрожит */
      c.restore(); const hx = st.wx * 2 + 1, sy = st.surf * 2, Yh = Math.round(Y);
      c.fillStyle = '#2f5a3a'; c.fillRect(Math.min(X, hx), Yh - 1, Math.abs(X - hx), 2); c.fillRect(hx - 1, sy, 2, Math.max(0, Yh - sy));
      c.save(); c.translate(X, Y); c.rotate(dr.a); const v = dr.suck ? (T0 & 1) : 0;
      c.fillStyle = '#2a2228'; c.fillRect(-9, -5, 14, 10); c.fillStyle = '#4a8ab8'; c.fillRect(-8, -4, 12, 8); c.fillStyle = '#7ac0e8'; c.fillRect(-8, -4, 12, 2);
      c.fillStyle = '#3a4048'; c.fillRect(4 + v, -7, 4, 14); c.fillStyle = '#1a1e24'; c.fillRect(6 + v, -5, 2, 10);
      if (dr.suck) { c.fillStyle = '#8ad0ff'; for (let k = 0; k < 3; k++) c.fillRect(10 + ((T0 * 2 + k * 5) % 12), -4 + k * 3, 2, 1); }
      c.restore(); c.globalAlpha = 1; return;
    }
    const u = r * 2 + 1;   /* единица — радиус головки в точках: чуть больше дырки */
    c.fillStyle = '#2a2228'; c.fillRect(-u * 2.6, -u * .85, u * 1.9, u * 1.7);
    c.fillStyle = '#d8a43a'; c.fillRect(-u * 2.5, -u * .75, u * 1.7, u * 1.5);
    c.fillStyle = '#8a6420'; for (let k = 0; k < 3; k++) c.fillRect(-u * 2.3 + k * u * .5, -u * .75, u * .18, u * 1.5);
    c.fillStyle = '#5a5e68'; c.fillRect(-u * .85, -u * .55, u * .5, u * 1.1);
    /* сверло: ступенчатый конус, полосы бегут — крутится; горячее краснеет */
    const ht = Math.min(1, dr.heat), cr = Math.round(150 + 105 * ht), cg = Math.round(156 - 80 * ht), cb = Math.round(170 - 120 * ht), ph = dr.on && dr.grind !== undefined ? (T0 % 4) : 0;
    for (let k = 0; k < 8; k++) {
      const x0 = -u * .35 + k * u * .2, hh = u * (1 - k / 8.5);
      c.fillStyle = (k + ph) % 4 < 2 ? 'rgb(' + cr + ',' + cg + ',' + cb + ')' : 'rgb(' + Math.round(cr * .6) + ',' + Math.round(cg * .6) + ',' + Math.round(cb * .6) + ')';
      c.fillRect(x0, -hh, u * .2 + .5, hh * 2);
    }
    if (dr.grind && (T0 & 2)) { c.fillStyle = dr.grind > .4 ? '#ffe080' : '#c8a070'; c.fillRect(u * 1.3, -1 - ((T0 * 7) % 5) + 2, 2, 2); c.fillRect(u * 1.1, 1 + ((T0 * 3) % 4) - 2, 1, 1); }
    c.restore(); c.globalAlpha = 1;
  }
  let slotsOn = null;   /* «+» пробуренных мест — с «Рукой»; с «Буром» — где бурить и сколько осталось (ui.js) */
  function showSlots(v) { slotsOn = v === 'drill' ? 'drill' : v ? 'hand' : null; }
  /* место под комнату: по порядку от колодца (placeable) и пробурено буром хотя бы наполовину (canBuild) */
  function placeable(f, k) { if (f > st.deep || k >= st.K || roomAt(f, k)) return false; return k === 0 || done(roomAt(f, k - 1)); }
  const DUG_OK = .5, dugC = {};   /* комнату можно ставить, когда пробурена половина места: остальное доделают при стройке */
  function dugFrac(f, k) {
    const key = f + ':' + k, c = dugC[key]; if (c && S.frame - c.t < 15) return c.v;
    const L = digList(r0(f, k)); let n = 0; for (const i of L) { const t = S.A.type[i]; if (t === E.AIR || KIND[t] === K.GAS || KIND[t] === K.LIQUID) n++; }
    const v = L.length ? n / L.length : 0; dugC[key] = { t: S.frame, v }; return v;
  }
  function canBuild(f, k) { return placeable(f, k) && dugFrac(f, k) >= DUG_OK; }
  function build(f, k, type) {
    const T0 = TYPES[type]; if (!T0 || !canBuild(f, k) || !spend(T0.cost)) return null;
    { const x0 = slotX0(k); harvest(x0 - 4, yT(f) - 4, x0 + RW + 3, yT(f) + IH + 3); }
    const L = digList(r0(f, k));
    st.soil = Math.min(SOIL_CAP, st.soil + L.filter((i) => !soft(S.A.type[i])).length);   /* вынутая земля — в запас грунта */
    const r = newRoom(f, k, type); sealRoom(r);
    st.built++; note('Построено: ' + T0.n + ' (этаж ' + (f + 1) + ')', true); if (S.sfx) S.sfx('crack', .5); autoAssign(); return r;
  }
  /* после стройки бур мог выгрызть лишнее вокруг: пустоты над сводом, под полом и у правой стены сами закладываются железом
     (свод — два слоя), чтобы земля не сыпалась в комнату. Проход в соседнюю пробуренную комнату не трогаем — он её */
  function sealRoom(r) {
    const xa = r.k > 0 ? r.x0 - 2 : r.x0, x1 = r.x0 + RW - 1, top = ceilY(r.f), bot = slabY(r.f); let n = 0;
    const fill = (x, y) => { if (x < 1 || x > S.W - 2 || y <= st.surf + 1 || y > S.H - 5 || x === st.wx) return; const i = idx(x, y); if (soft(S.A.type[i]) && !onBody(x, y)) { S.put(i, E.METAL); n++; } };
    for (let x = xa - 1; x <= x1 + 1; x++) { fill(x, top - 1); fill(x, top - 2); fill(x, bot + 1); fill(x, top); fill(x, bot); }
    if (!(r.k + 1 < st.K && dugFrac(r.f, r.k + 1) >= .25)) for (let y = top; y <= bot; y++) fill(x1 + 1, y);   /* правая стена — если дальше не начата новая комната */
    if (n) { protect(); note('Перекрытия поставлены сами: железа уложено ' + n + ' клеток', false); }
  }
  function r0(f, k) { return { f, k, x0: slotX0(k), arm: 0 }; }
  function upgrade(r) { if (!done(r) || r.lvl >= 3 || !spend(UP_COST[r.lvl])) return false; r.lvl++; ver++; note('Модернизация: ' + TYPES[r.type].n + ' — уровень ' + r.lvl, true); return true; }
  function armor(r) { if (!done(r) || r.arm >= 2 || !spend(ARM_COST)) return false; r.arm++; for (const i of fitList(r)) if (!vault(S.A.type[i])) { S.put(i, E.METAL); if (rnd() < .3) spark(i); } protect(); ver++; note('Свод укреплён: ' + TYPES[r.type].n + ', слой ' + (r.arm + 1), false); return true; }
  function deepen() { if (st.deep >= st.NF - 1 || !spend(WELL_COST)) return false; st.deep++; carveWell(st.deep); protect(); ver++; note('Колодец углублён до этажа ' + (st.deep + 1), false); return true; }
  function robot(r) { if (!done(r) || r.type !== 'shop' || r.robot) return false; if (!spend(ROBOT_COST)) return false; r.robot = 1; r.robotP = 0; return true; }
  function raidNow() { if (!st.raid) st.raidT = 1; }
  function useMed(e) { const rot = !!(e && e.mut && e.mut.rot); if (!e || st.items.med < 1 || (e.hp >= 100 && !rot)) return false; st.items.med--; e.hp = Math.min(100, e.hp + 60); if (rot) { delete e.mut.rot; e.rot = 0; } return true; }
  function useArt(k) {
    if (!(st.items.art[k] > 0)) return false; st.items.art[k]--;
    if (k === 'ember') addRes('power', 50); else if (k === 'dew') addRes('water', 50); else if (k === 'core') gainParts(25);
    else for (const e of dwellers()) e.hp = 100;
    note('Пущено в дело: ' + ART[k].n.toLowerCase(), false); return true;
  }

  /* ---------- рисование ---------- */
  /* фон за миром (слой #bld, houses.js: drawBg): стены комнат, лестница, обстановка; на поверхности — руины, машины, бочки, деревья, вышка; 1 клетка = 2 точки */
  function drawBg(c) {
    if (!on) return;
    const px = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const hsh = (a, b) => { let v = (a * 374761393 + b * 668265263) | 0; v = (v ^ (v >>> 13)) * 1274126177; return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
    rockBack(c, hsh);
    for (const s of st.sites || []) drawSite(px, hsh, s, c);
    /* колодец: тёмная шахта и лестница */
    const wy0 = (st.surf + 2) * 2, wy1 = (standY(st.deep) + 1) * 2, X = st.wx * 2;
    px(X, wy0, 2, wy1 - wy0, '#1c1a22'); for (let y = wy0; y < wy1; y += 4) px(X, y, 2, 1, '#7a6a50');
    for (const r of st.rooms) {
      const x0 = (r.k > 0 ? r.x0 - 2 : r.x0) * 2, w = (r.x0 + RW - x0 / 2) * 2, y0 = yT(r.f) * 2, h = IH * 2, dn = done(r);
      if (!dn) { px(x0, y0, w, h, '#2a2620'); continue; }
      /* стена: бетонные панели, полоса цвета комнаты, лампы под сводом */
      const COL = { dorm: '#5a7a9a', power: '#c8a040', water: '#4a9ac8', food: '#6aa84a', shop: '#a87a4a', med: '#c85a5a', store: '#8a8a7a' }[r.type];
      px(x0, y0, w, h, '#4a4c56'); for (let x = x0; x < x0 + w; x += 12) px(x, y0, 1, h, '#3e4048'); px(x0, y0 + h - 8, w, 2, COL); px(x0, y0 + 6, w, 1, '#3a3c44');
      for (let x = r.x0 * 2 + 8; x < (r.x0 + RW) * 2 - 4; x += 16) { px(x, y0, 4, 2, '#2a2a30'); px(x, y0 + 2, 4, 1, '#fff0b0'); }
    }
  }
  /* интерьеры комнат — картинками на своём слое #shl (4 точки на клетку, в 2 раза чётче мира); перерисовка при изменениях и раз в 20 тактов.
     Пробуренное место под комнату — выкопанная пещера за пустыми клетками */
  let shl = null, shg = null, shV = -1, shF = 0;
  function drawRooms() {
    if (!shl) { shl = document.getElementById('shl'); if (!shl) return; shg = shl.getContext('2d'); }
    if (!on) { if (shV !== -2) { shV = -2; shl.width = 1; shl.height = 1; } return; }
    if (shl.width !== S.W * 4 || shl.height !== S.H * 4) { shl.width = S.W * 4; shl.height = S.H * 4; shV = -1; }
    if (shV === ver && S.frame - shF < 20 && S.frame >= shF) return; shV = ver; shF = S.frame;
    const g = shg; g.imageSmoothingEnabled = false; g.clearRect(0, 0, shl.width, shl.height);
    const dug = spr('r_dug'), ruin = spr('r_ruin');
    if (dug) for (let f = 0; f <= st.deep; f++) for (let k = 0; k < st.K; k++) { if (!placeable(f, k)) continue; const fr = dugFrac(f, k); if (fr < .25) continue; g.globalAlpha = Math.min(1, fr * 1.15); g.drawImage(dug, slotX0(k) * 4, yT(f) * 4, RW * 4, IH * 4); }
    g.globalAlpha = 1;
    for (const r of st.rooms) {
      if (!done(r)) continue; const im = (r.lvl >= 2 && spr('r2_' + r.type)) || spr('r1_' + r.type); if (!im) continue;
      const X = r.x0 * 4, Y = yT(r.f) * 4; if (r.k > 0) { g.fillStyle = '#3c3a44'; g.fillRect(X - 8, Y, 8, IH * 4); g.fillStyle = '#2a2830'; g.fillRect(X - 8, Y + IH * 4 - 3, 8, 3); }
      g.drawImage(im, X, Y, RW * 4, IH * 4);
      if (r.broken && ruin) { g.globalAlpha = .6; g.drawImage(ruin, X, Y, RW * 4, IH * 4); g.globalAlpha = 1; }
    }
  }
  /* под землёй за вырытым — тёмная скальная стена до самого дна мира (картинка пустоши кончается на полпути — там просвечивало небо).
     Рисуется один раз на холст и кэшируется по размеру мира */
  let rockC = null, rockK = '';
  function rockBack(c, hsh) {
    const W = S.W, H = S.H, y0 = st.surf - 6, key = W + 'x' + H + ':' + y0;
    if (!st.gtop || st.gtop.length !== W) { st.gtop = []; for (let x = 0; x < W; x++) st.gtop[x] = groundY(x); }
    if (rockK !== key) {
      rockK = key; const w = W * 2, h = (H - y0) * 2; rockC = document.createElement('canvas'); rockC.width = w; rockC.height = h;
      const g = rockC.getContext('2d'), im = g.createImageData(w, h), d = im.data;
      for (let cy = 0; cy < H - y0; cy++) for (let cx = 0; cx < W; cx++) {
        const Y = cy + y0; if (Y <= st.gtop[cx]) continue;   /* выше родной земли — небо и горы картинки */
        const band = Math.sin(Y * .21 + Math.sin(cx * .045) * 2.2) * .5 + .5, blk = hsh(cx >> 2, (Y / 3) | 0), n = hsh(cx, Y);
        const sh = 1 - .3 * cy / (H - y0), crack = ((cx + (Y >> 2)) % 23 === 0 && blk > .5) ? -14 : 0;
        const v = (40 + band * 14 + blk * 10 + n * 6 + crack + (n > .985 ? 16 : 0)) * sh;
        for (let q = 0; q < 4; q++) { const o = ((cy * 2 + (q >> 1)) * w + cx * 2 + (q & 1)) * 4; d[o] = v * 1.05; d[o + 1] = v * .9; d[o + 2] = v * .92; d[o + 3] = 255; }
      }
      g.putImageData(im, 0, 0);
      
    }
    c.drawImage(rockC, 0, y0 * 2);
  }
  /* постройки пустоши рушатся от взрывов: каждое попадание отбивает куски (настоящие клетки — камень, щебень, железо, дерево летят
     и ложатся на землю), картинка проседает сверху; прочность кончилась — обрушилась целиком. Куски собирают разведчики на стройку */
  const SITE_HP = { ruin: 160, tower: 90, car: 70, barrels: 40, tree: 50 };
  function siteBox(s) { const im = spr(s.k === 'tower' ? 's_tower' : SITE[s.k]), h = im ? im.height / 2 : s.k === 'ruin' ? s.h : s.k === 'tower' ? 32 : s.k === 'tree' ? 18 : 6, w = s.k === 'tower' ? 6 : s.w || 8, x0 = s.k === 'tower' ? s.x - 1 : s.x; return { x0, x1: x0 + w, y0: s.gy - h, y1: s.gy, h }; }
  function siteMat(k) { const r = rnd(); return k === 'ruin' ? (r < .55 ? E.STONE : r < .88 ? E.GRAVEL : E.METAL) : k === 'tree' ? E.WOOD : E.METAL; }
  function chunks(s, B, n, cx, burst) {
    const fr = (s.hp == null ? 1 : Math.max(0, s.hp / SITE_HP[s.k]));
    for (let q = 0; q < n; q++) {
      const x = Math.round(B.x0 + rnd() * (B.x1 - B.x0)), y = Math.round(B.y1 - 1 - rnd() * B.h * (burst ? .9 : Math.max(.2, fr)));
      if (x < 2 || x > S.W - 3 || y < 2 || y >= groundY(x)) continue; const i = idx(x, y); if (S.A.type[i] !== E.AIR) continue;
      S.put(i, siteMat(s.k)); S.launch(i, burst ? (rnd() - .5) * .8 : Math.sign(x - cx || 1) * (.3 + rnd() * .9), burst ? -rnd() * .5 : -.6 - rnd() * 1.4);
    }
  }
  function siteHit(cx, cy, R, p) {
    if (!st.sites || st.won) return;
    for (let k = st.sites.length - 1; k >= 0; k--) {
      const s = st.sites[k]; if (!SITE_HP[s.k]) continue;
      const B = siteBox(s), dx = Math.max(B.x0 - cx, 0, cx - B.x1), dy = Math.max(B.y0 - cy, 0, cy - B.y1), d = Math.hypot(dx, dy), reach = R * 1.6 + 2;
      if (d > reach) continue;
      const dmg = (p || 1) * R * 6 * (1 - d / reach); if (s.hp == null) s.hp = SITE_HP[s.k];
      s.hp -= dmg; ver++;
      chunks(s, B, Math.min(40, Math.round(dmg * .5)), cx, false);
      if (s.hp > 0) continue;
      chunks(s, B, Math.min(90, Math.round((B.x1 - B.x0) * B.h * .18)), cx, true);
      st.sites.splice(k, 1); for (let q = 0; q < 10; q++) st.puffs.push({ x: B.x0 + rnd() * (B.x1 - B.x0), y: B.y1 - rnd() * B.h, t: rnd() * 30, d: 1 });
      if (s.k === 'tower' && st.tower) { st.tower.down = 1; st.tower.fixed = false; st.radio = 0; }
      note({ ruin: 'Взрыв обрушил руины', tower: 'Взрыв повалил радиовышку', car: 'Взрыв разметал остов машины', barrels: 'Взрыв разметал бочки', tree: 'Взрыв свалил мёртвое дерево' }[s.k] + ': ' + (s.k === 'tree' ? 'дерево' : s.k === 'ruin' ? 'камень, щебень и арматура' : 'железо') + ' на земле — разведчики соберут на стройку', false);
    }
  }
  /* пиксельные постройки пустоши (за миром): основание — на земле при создании; воронки потом могут подмыть, это фон */
  const SITE = { ruin: 's_ruin', car: 's_car', barrels: 's_junk1', tree: 's_tree' };
  function drawSite(px, hsh, s, c) {
    const X = s.x * 2, G = s.gy * 2, im = spr(s.k === 'tower' ? (st.tower && st.tower.fixed ? 's_tower' : 's_tower_broken') : SITE[s.k]);
    if (im && c) { const cx = s.k === 'tower' ? X + 3 : X + (s.w ? s.w : im.width / 2), fr = s.hp == null || !SITE_HP[s.k] ? 1 : Math.max(.3, .3 + .7 * s.hp / SITE_HP[s.k]), sh = Math.max(1, Math.round(im.height * fr));
      c.drawImage(im, 0, im.height - sh, im.width, sh, Math.round(cx - im.width / 2), G - sh + 2, im.width, sh); return; }   /* побитая — осела сверху */
    switch (s.k) {
      case 'ruin': {
        const w = s.w * 2, h = s.h * 2;
        for (let c = 0; c < w; c += 2) { const top = Math.round(hsh(s.seed, c >> 2) * 14 + (c < 6 || c > w - 8 ? 0 : hsh(s.seed + 1, c >> 3) * 10)); px(X + c, G - h + top, 2, h - top, ((c >> 1) % 7 === 0) ? '#5a5450' : '#6a6460'); }
        for (let r = 0; r < 2; r++) for (let q = 0; q < 3; q++) { const wx = X + 6 + q * Math.round((w - 16) / 3), wy = G - h + 14 + r * 14; if (hsh(s.seed + 7, r * 3 + q) < .8) { px(wx, wy, 6, 7, '#2a2628'); px(wx, wy + 7, 6, 1, '#7a7470'); } }
        for (let q = 0; q < 4; q++) { const rx = X + 4 + Math.round(hsh(s.seed + 3, q) * (w - 8)); px(rx, G - h - 3 + Math.round(hsh(s.seed + 4, q) * 8), 1, 6, '#8a5a3a'); }
        px(X - 2, G - 3, w + 4, 3, '#4a4440'); break;
      }
      case 'car': {
        const w = s.w * 2; px(X + 2, G - 10, w - 4, 7, '#7a4a32'); px(X + 2, G - 10, w - 4, 1, '#9a6a4a'); px(X + 10, G - 17, w - 22, 7, '#6a3e2c'); px(X + 12, G - 15, 7, 4, '#2a3038'); px(X + 21, G - 15, Math.max(2, w - 36), 4, '#2a3038');
        for (const wx of [X + 6, X + w - 12]) { px(wx, G - 5, 6, 5, '#1e1c1e'); px(wx + 2, G - 3, 2, 2, '#4a4648'); }
        for (let q = 0; q < 5; q++) px(X + 4 + Math.round(hsh(s.seed, q) * (w - 8)), G - 9 + Math.round(hsh(s.seed + 2, q) * 5), 2, 1, '#5a2e1e'); break;
      }
      case 'barrels': {
        for (let q = 0; q < 3; q++) { const bx = X + 2 + q * 7, tip = q === 2; if (tip) { px(bx, G - 6, 10, 6, '#8a7a2a'); px(bx + 3, G - 6, 1, 6, '#2a2a20'); px(bx + 6, G - 6, 1, 6, '#2a2a20'); } else { px(bx, G - 11, 6, 11, '#8a7a2a'); px(bx, G - 8, 6, 1, '#2a2a20'); px(bx, G - 4, 6, 1, '#2a2a20'); px(bx + 2, G - 11, 2, 1, '#c8b84a'); } }
        break;
      }
      case 'tree': {
        const h = 30 + Math.round(hsh(s.seed, 1) * 14), tx = X + 6; px(tx, G - h, 3, h, '#4a3a30'); px(tx + 1, G - h, 1, h, '#5a4a3e');
        for (let q = 0; q < 4; q++) { const by = G - h + 4 + q * 7, d = q & 1 ? 1 : -1, l = 6 + Math.round(hsh(s.seed + 2, q) * 6); for (let k = 0; k < l; k++) px(tx + (d > 0 ? 3 + k : -k), by - (k >> 1), 1, 1, '#4a3a30'); }
        break;
      }
      case 'tower': {
        const h = 64; px(X, G - h, 1, h, '#5a5a62'); px(X + 5, G - h, 1, h, '#5a5a62');
        for (let y = G - h; y < G; y += 6) { px(X, y, 6, 1, '#6a6a72'); for (let k = 0; k < 6; k++) px(X + k, y + k, 1, 1, '#4a4a52'); }
        px(X - 3, G - h - 2, 12, 2, '#6a6a72'); px(X + 2, G - h - 10, 1, 8, '#7a7a82'); px(X + 7, G - h + 4, 5, 6, '#7a7a82'); px(X + 8, G - h + 5, 3, 4, st.tower && st.tower.fixed ? '#9aa0a8' : '#4a4448');
        break;
      }
    }
  }
  /* поверх мира, за людьми (people.js): огни комнат, аномалии, находки, тайники, лужи отходов; 1 клетка = 2 точки */
  function drawFg(c, T0) {
    if (!on) return;
    const px = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); }, dark = st.res.power <= 0;
    drawFar(c); drawRooms();
    for (const r of st.rooms) {
      const bx = r.x0 * 2, fy = (yT(r.f) + IH) * 2;
      if (!done(r)) continue;
      if (r.lvl > 2) for (let n = 0; n < r.lvl; n++) px(bx + RW * 2 - 8 - n * 4, yT(r.f) * 2 + 3, 2, 2, '#ffd040');   /* уровень — звёздочки-огоньки */
      if (r.robot) { const p = r.robotP; px(bx + 4, yT(r.f) * 2 + 3, 30, 3, '#1a1218'); px(bx + 5, yT(r.f) * 2 + 4, Math.round(28 * p), 1, '#7ad860'); }
      if (dark) px(bx, yT(r.f) * 2, RW * 2, IH * 2, 'rgba(0,0,0,.35)');
    }
    /* клады в породе: слабый силуэт сквозь землю и искорка — есть куда бурить */
    for (const q of st.loot || []) { if (q.d) continue; const im = spr(LOOT[q.k].s); if (im) { c.globalAlpha = .5; c.drawImage(im, Math.round(q.x * 2 - im.width / 2), Math.round(q.y * 2 - im.height / 2)); c.globalAlpha = 1; } if (((T0 + q.x * 7) >> 4) % 5 === 0) px(q.x * 2 + 2, q.y * 2 - 4, 1, 1, '#fff6c0'); }
    drawHatch(c, T0, px);
    for (const g of st.signs || []) { const age = S.frame - g.f; if (age < 0) g.f = S.frame; const a = Math.max(0, 1 - age / (3600 * 8)); if (a <= 0) continue; const X = g.x * 2, G = groundYc(g.x) * 2, R = g.r * 2;
      for (let q = 0; q < 48; q++) { const t = q / 48 * 6.283; c.fillStyle = 'rgba(' + (q % 4 ? '120,255,180,' : '230,255,240,') + (a * (.55 + .3 * Math.sin(T0 * .05 + q))).toFixed(2) + ')'; c.fillRect(Math.round(X + Math.cos(t) * R), Math.round(G - 1 + Math.sin(t) * 2), 1, 1); }
      for (let q = 0; q < 3; q++) { c.fillStyle = 'rgba(120,255,180,' + (a * .5).toFixed(2) + ')'; c.fillRect(Math.round(X - R * .5 + q * R * .5) - 1, G - 2, 2, 1); } }
    if (st.signs && S.frame % 600 === 0) st.signs = st.signs.filter((g) => S.frame - g.f < 3600 * 8);
    for (const f of st.frags || []) drawFrag(c, f, px);
    for (const w of st.wrecks || []) drawWreck(c, w, T0, px);
    /* где съели тело — бурое пятно и белые кости; через пару дней пропадают */
    if (st.bones) for (let k = st.bones.length - 1; k >= 0; k--) { const b = st.bones[k], age = S.frame - b.f; if (age > 28800 || age < 0) { st.bones.splice(k, 1); continue; } const X = Math.round(b.x * 2), Y = Math.round(b.y * 2) + 1;
      px(X - 4, Y, 9, 1, 'rgba(90,20,18,.7)'); px(X - 3, Y - 1, 2, 1, '#e8e0cc'); px(X - 1, Y - 1, 4, 1, '#d8d0bc'); px(X - 1, Y - 2, 1, 1, '#e8e0cc'); px(X + 3, Y - 2, 2, 2, '#efe6d2'); px(X + 4, Y - 1, 1, 1, '#2a2420'); }
    /* зенитки: тумба на металлическом основании, ствол смотрит на цель, вспышка у дула */
    const gB = spr('gun_base'), gT = spr('gun_barrel');
    for (const g of st.guns || []) {
      const X = g.x * 2 + 1, Y = g.y * 2, ca = Math.cos(g.a), sa = Math.sin(g.a);
      if (gB && gT) {
        c.drawImage(gB, Math.round(X - gB.width / 2), Y - gB.height + 1);
        c.save(); c.translate(X, Y - gB.height + 3); c.rotate(g.a); if (ca < 0) c.scale(1, -1); c.drawImage(gT, -3, -Math.round(gT.height / 2)); c.restore();
        if (g.fl > 0) { c.fillStyle = g.fl > 1 ? '#fff4c0' : '#ffb040'; c.fillRect(Math.round(X + ca * 13) - 2, Math.round(Y - gB.height + 3 + sa * 13) - 2, 4, 4); }
        continue;
      }
      px(X - 5, Y - 4, 11, 4, '#4a4e58'); px(X - 5, Y - 4, 11, 1, '#7a808c'); px(X - 3, Y - 7, 7, 3, '#5a5f6a');
      c.fillStyle = '#2e3038'; for (let t = 0; t < 13; t++) c.fillRect(Math.round(X + ca * t) - 1, Math.round(Y - 6 + sa * t) - 1, 2, 2);
      if (g.fl > 0) { c.fillStyle = g.fl > 1 ? '#fff4c0' : '#ffb040'; c.fillRect(Math.round(X + ca * 14) - 2, Math.round(Y - 6 + sa * 14) - 2, 4, 4); }
    }
    if (st.tower && st.tower.fixed && (T0 >> 5) & 1) px(st.tower.x * 2 + 2, (st.sites[0].gy - 33) * 2 - 10, 2, 2, '#ff3020');
    const lv = radLvl();
    for (const h of st.hot || []) { const X = Math.round((h.x - 4) * 2), G = groundYc(h.x) * 2, a = .35 + .25 * Math.sin(T0 / 20) * lv; c.fillStyle = 'rgba(90,220,60,' + (.4 + .4 * lv).toFixed(2) + ')'; c.fillRect(X, G - 2, 16, 2); c.fillRect(X + 2, G - 3, 12, 1); c.fillStyle = 'rgba(140,255,90,' + Math.max(0, a).toFixed(2) + ')'; for (let k = 0; k < 3; k++) c.fillRect(X + 3 + k * 5, G - 6 - ((T0 / 6 + k * 7) % 10), 1, 1); }
    for (const w of st.springs || []) { const X = Math.round(w.x * 2), G = groundYc(w.x) * 2; px(X - 7, G - 2, 14, 2, '#3a5a7a'); if (w.w >= 1) px(X - 6, G - 2, Math.max(1, Math.round(12 * Math.min(1, w.w / 8))), 1, '#6ac0ff'); px(X + 4, G - 14, 3, 12, '#6a6e78'); px(X + 1, G - 14, 4, 2, '#6a6e78'); if (w.w >= 1 && (T0 % 40) < 24) px(X + 1, G - 11 + ((T0 >> 2) % 9), 1, 1, '#8ad0ff'); }   /* родник: лужа и колонка, вода капает */
    for (const q of st.caches || []) if (q.alien && !q.open) { const X = Math.round(q.x * 2), G = q.gy * 2, a = .5 + .5 * Math.sin(T0 * .08); c.fillStyle = 'rgba(120,255,200,' + (.25 * a).toFixed(2) + ')'; c.fillRect(X - 9, G - 16, 18, 16); px(X - 5, G - 7, 10, 7, '#9aa4b0'); px(X - 5, G - 7, 10, 1, '#e0e8f0'); px(X - 3, G - 5, 6, 2, a > .5 ? '#7aff9a' : '#3ac870'); px(X - 1, G - 9, 2, 2, '#c0f8ff'); }
    for (const q of st.caches || []) { if (q.alien && !q.open) continue; const im = spr(q.open ? 'cache_open' : 'cache'); if (im) { c.drawImage(im, Math.round(q.x * 2 - im.width / 2), q.gy * 2 - im.height + 1); continue; } const X = Math.round(q.x * 2) - 4, G = q.gy * 2; px(X, G - 6, 9, 6, q.open ? '#4a3a2a' : '#7a5a3a'); px(X, G - 6, 9, 1, q.open ? '#2a1e16' : '#a07a4a'); px(X + 3, G - 5, 1, 5, '#5a3e26'); px(X + 6, G - 5, 1, 5, '#5a3e26'); if (!q.open && ((T0 >> 5) & 3) === 0) px(X + 4, G - 8, 1, 1, '#ffe08a'); }
    const AK = Object.keys(ART); for (const a of st.arts || []) { const X = Math.round(a.x * 2), G = a.gy * 2, b = (T0 >> 3) & 1, im = spr('art' + AK.indexOf(a.k)); if (im) { c.drawImage(im, X - (im.width >> 1), G - im.height - 1 - ((T0 >> 4) & 1)); continue; } px(X - 1, G - 5, 3, 3, ART[a.k].c); px(X - 2 - b, G - 4, 1, 1, ART[a.k].c); px(X + 2 + b, G - 4, 1, 1, ART[a.k].c); px(X, G - 7 - b, 1, 1, '#ffffff'); }
    for (const a of st.anoms || []) {
      const X = a.x * 2, G = a.gy * 2, live = a.cd <= 0, R = ANOM[a.k].r * 2, im = spr('an_' + a.k);
      if (im) { c.globalAlpha = (live ? 1 : .45) * (a.life != null ? Math.min(1, a.life / 600) : 1); c.drawImage(im, Math.round(X - im.width / 2), G - im.height + 2); c.globalAlpha = 1; }
      if (a.k === 'vortex') for (let k = 0; k < 16; k++) { const ang = T0 * (live ? .09 : .02) + k * .39, rr = 2 + (k % 5) * (R / 5); c.fillStyle = live ? 'rgba(180,170,220,.55)' : 'rgba(180,170,220,.18)'; c.fillRect(Math.round(X + Math.cos(ang) * rr), Math.round(G - 10 + Math.sin(ang) * rr * .45), 1, 1); }
      if (a.k === 'heat') for (let k = 0; k < 10; k++) { const yy = G - 2 - ((T0 * (live ? .6 : .2) + k * 9) % 22); c.fillStyle = live ? 'rgba(255,140,50,.6)' : 'rgba(255,140,50,.15)'; c.fillRect(Math.round(X - R + ((k * 7 + (T0 >> 4)) % (R * 2))), Math.round(yy), 1, 1); }
      if (a.k === 'spark') { c.fillStyle = live ? 'rgba(140,216,255,.7)' : 'rgba(140,216,255,.2)'; for (let k = 0; k < 6; k++) if (((T0 + k * 13) % 17) < 5) c.fillRect(Math.round(X - R + ((k * 11 + T0) % (R * 2))), G - 4 - (k % 4) * 3, 1, 2); if (a.zap > 0) { c.fillStyle = '#e8f8ff'; let x = X, y = G - 30; while (y < G) { const nx = x + ((Math.random() * 5) | 0) - 2; c.fillRect(Math.min(x, nx), y, Math.abs(nx - x) + 1, 3); x = nx; y += 3; } } }
      const al = (live ? 1 : .35) * (a.life != null ? Math.min(1, a.life / 600) : 1);
      if (a.k === 'vortex') for (let k = 0; k < 5; k++) { const ang = -T0 * (live ? .07 : .015) + k * 1.26, rr = R * (.4 + .12 * ((T0 * .02 + k) % 4)); px(Math.round(X + Math.cos(ang) * rr), Math.round(G - 12 - k * 3 + Math.sin(ang) * rr * .4), 2, 2, 'rgba(120,110,100,' + al.toFixed(2) + ')'); }   /* камешки по спирали вверх */
      if (a.k === 'heat') for (let k = 0; k < 4; k++) { const yy = G - 16 - k * 6, sh = Math.sin(T0 * .15 + k) * 3; c.fillStyle = 'rgba(255,220,180,' + (.12 * al).toFixed(2) + ')'; c.fillRect(Math.round(X - R + sh), yy, R * 2, 1); }   /* марево */
      if (a.k === 'blink' && live && (T0 + a.x) % 300 < 50) { const o = Math.min(1, ((T0 + a.x) % 300) / 8, (50 - (T0 + a.x) % 300) / 8); px(X - 2, G - 16, 4, Math.max(1, Math.round(3 * o)), '#f4eaff'); px(X - 1 + Math.round(Math.sin(T0 * .05)), G - 15, 2, Math.max(1, Math.round(2 * o)), '#5a10a0'); }   /* в разрыве открывается глаз */
      if (a.k === 'flesh') for (let k = 0; k < 3; k++) { const bx = X - R * .5 + k * R * .5; for (let u = 0; u < 6; u++) px(Math.round(bx + Math.sin(T0 * .06 + k * 2 + u * .7) * u * .6), G - 5 - u * 2, 2, 2, 'rgba(170,50,80,' + (al * (1 - u / 7)).toFixed(2) + ')'); }   /* щупальца лениво колышутся */
      if (a.k === 'whisper') for (const e of S.ents) { if (!(e.trance > 0) || e.dying) continue; const ex = e.x * 2, ey = e.y * 2 - 20; for (let u = 0; u <= 1; u += .03) { const xx = X + (ex - X) * u, yy = G - 10 + (ey - G + 10) * u + Math.sin(u * 14 - T0 * .2) * 3; if (((u * 33 + T0 * .5) | 0) % 3 === 0) px(Math.round(xx), Math.round(yy), 1, 1, 'rgba(220,220,255,.55)'); } }   /* шёпот тянет нить к зачарованному */
      if (a.k === 'time') { const ang = T0 * (live ? .03 : .005); for (let u = 2; u < R * 2 + 2; u += 2) px(Math.round(X + Math.cos(ang) * u), Math.round(G - 9 + Math.sin(ang) * u * .6), 1, 1, 'rgba(255,215,120,' + (.6 * al).toFixed(2) + ')'); }   /* стрелка */
      if (a.k === 'blink') { const h = 24 + Math.round(Math.sin(T0 * .07) * 3); c.fillStyle = 'rgba(170,110,255,' + (.55 * al).toFixed(2) + ')'; c.fillRect(X - 3, G - 2 - h, 6, h); c.fillStyle = 'rgba(8,0,18,' + (.95 * al).toFixed(2) + ')'; c.fillRect(X - 1, G - h, 2, h - 3); for (let k = 0; k < 6; k++) { c.fillStyle = 'rgba(220,190,255,' + (.7 * al).toFixed(2) + ')'; c.fillRect(Math.round(X + Math.sin(T0 * .2 + k) * 5), Math.round(G - 2 - ((T0 * .8 + k * 11) % h)), 1, 1); } if (a.zap > 0) { c.fillStyle = 'rgba(255,255,255,' + (a.zap / 14).toFixed(2) + ')'; c.fillRect(X - 6, G - h - 4, 12, h + 4); } }
      if (a.k === 'flesh') { const p = 1 + .12 * Math.sin(T0 * .09); c.fillStyle = 'rgba(120,30,50,' + (.8 * al).toFixed(2) + ')'; disc(c, X, G - 3, R * .55 * p); c.fillStyle = 'rgba(190,80,100,' + (.8 * al).toFixed(2) + ')'; disc(c, X, G - 4, R * .32 * p); c.fillStyle = 'rgba(90,10,30,' + al.toFixed(2) + ')'; for (let k = 0; k < 5; k++) c.fillRect(Math.round(X - R * .5 + k * R * .25), G - 2 - (k & 1), 1, 1); if (((T0 + a.x) % 90) < 10) { c.fillStyle = 'rgba(230,140,150,' + al.toFixed(2) + ')'; c.fillRect(X + 2, G - 8, 2, 2); } }
      if (a.k === 'whisper') { c.fillStyle = 'rgba(20,14,34,' + (.35 * al).toFixed(2) + ')'; disc(c, X, G - 10, 9 + Math.sin(T0 * .05) * 2); for (let k = 0; k < 8; k++) { const ang = T0 * .03 + k * .8, rr = 3 + ((T0 * .2 + k * 5) % 14); c.fillStyle = 'rgba(215,215,255,' + (.5 * al * (1 - rr / 17)).toFixed(2) + ')'; c.fillRect(Math.round(X + Math.cos(ang) * rr), Math.round(G - 10 - Math.abs(Math.sin(ang)) * rr), 1, 1); } if (live && (T0 % 140) < 20) { c.fillStyle = 'rgba(235,235,255,' + (.4 * al).toFixed(2) + ')'; c.fillRect(X - 3, G - 16, 2, 2); c.fillRect(X + 1, G - 16, 2, 2); c.fillRect(X - 1, G - 12, 2, 1); } }   /* изредка в тумане проступает лицо */
      if (a.k === 'time') { for (let k = 0; k < 12; k++) { const ang = T0 * (live ? .02 : .005) * (k & 1 ? 1 : -1) + k * .52, rr = R + 2 + (k % 3) * 2; c.fillStyle = k % 3 ? 'rgba(200,190,160,' + (.5 * al).toFixed(2) + ')' : 'rgba(255,215,120,' + (.7 * al).toFixed(2) + ')'; c.fillRect(Math.round(X + Math.cos(ang) * rr), Math.round(G - 9 + Math.sin(ang) * rr * .6), 1, 1); } c.fillStyle = 'rgba(180,170,150,' + (.4 * al).toFixed(2) + ')'; for (let k = 0; k < 4; k++) c.fillRect(Math.round(X - 3 + k * 2), Math.round(G - 2 - ((T0 * .3 + k * 7) % 16)), 1, 1); }   /* песок течёт вверх */
    }
  }
  /* люк: бетонная площадка с жёлто-чёрной каймой, стальной обод на заклёпках, крышка со штурвалом (открыта — стоит торчком на петле,
     сорвана — валяется рядом, проём чёрный), вентиляционная труба и сигнальный фонарь (красный — тревога). 1 клетка = 2 точки */
  function drawHatch(c, T0, px) {
    const X = st.wx * 2 + 1, G = st.surf * 2, L = st.lid || {}, solid = (x) => { const cx = Math.floor(x / 2); return cx === st.wx || (cx > 0 && cx < S.W - 1 && !soft(T(cx, st.surf))); };
    /* площадка: только там, где под ней ещё есть земля (воронка — бетон обломан) */
    for (let x = X - 22; x <= X + 22; x++) {
      if (!solid(x)) continue; const d = Math.abs(x - X), e = d > 20;
      px(x, G, 1, 3, e ? '#58544f' : '#76716a'); px(x, G, 1, 1, e ? '#6a655f' : '#9a948a'); if (!e && (x * 7) % 11 === 0) px(x, G + 2, 1, 1, '#5e5a54');
      if (!e && d > 12) px(x, G + 1, 1, 1, ((x + 64) >> 1) % 2 ? '#d8b030' : '#2a2420');   /* жёлто-чёрная кайма */
    }
    const alarm = !!(st.raid || (st.rad && st.rad.on) || L.broken || S.ents.some((m) => hostile(m) && floorOf(m) === -1 && Math.abs(m.x - st.wx) < 40));
    /* вентиляция слева: труба с колпаком, изредка пар */
    px(X - 17, G - 13, 3, 13, '#5a5c64'); px(X - 17, G - 13, 1, 13, '#7c7e88'); px(X - 15, G - 13, 1, 13, '#44464e');
    px(X - 20, G - 16, 9, 2, '#6a6c76'); px(X - 20, G - 16, 9, 1, '#8e909a'); px(X - 19, G - 14, 7, 1, '#2a2a30'); px(X - 17, G - 6, 3, 1, '#44464e');
    { const k = (T0 >> 3) % 30; if (k < 8) { c.fillStyle = 'rgba(220,220,210,' + (.55 - k * .065).toFixed(2) + ')'; c.fillRect(X - 17 - (k >> 1), G - 18 - k * 1.5, 3 + (k >> 1), 2); } }
    /* фонарь справа на столбике: зелёный — тихо, красный мигает — тревога */
    px(X + 15, G - 15, 1, 15, '#4a4a52'); px(X + 16, G - 15, 1, 15, '#36363c'); px(X + 13, G - 19, 5, 4, '#3a3a40'); px(X + 13, G - 20, 5, 1, '#5a5a62');
    const lc = alarm ? ((T0 >> 3) & 1 ? '#ff4030' : '#7a2018') : ((T0 >> 5) % 6 ? '#3a8a3a' : '#8aff8a'); px(X + 14, G - 18, 3, 2, lc);
    if (alarm && (T0 >> 3) & 1) { c.fillStyle = 'rgba(255,60,40,.22)'; c.fillRect(X + 9, G - 24, 13, 12); }
    /* бетонный оголовок: трапеция, полоса-предупреждение спереди */
    for (let r = 0; r < 6; r++) { const hw = 9 + r, y = G - 6 + r; px(X - hw, y, hw * 2 + 1, 1, r === 0 ? '#a8a298' : '#7e786f'); px(X - hw, y, 1, 1, '#6a655e'); px(X + hw, y, 1, 1, '#5a5650'); }
    for (let x = X - 11; x <= X + 11; x++) px(x, G - 3, 1, 1, ((x + 64) >> 1) % 2 ? '#d8b030' : '#2a2420');
    for (const dx of [-8, -4, 4, 8]) px(X + dx, G - 5, 1, 1, '#c8c2b6');   /* заклёпки обода */
    const hole = () => { px(X - 6, G - 7, 13, 2, '#0e0c12'); px(X - 5, G - 6, 11, 1, '#1a1820'); px(X - 1, G - 7, 3, 1, '#7a6a50'); };
    if (L.broken) {   /* сорван: чёрный проём, крышка валяется справа, вспышки красным */
      hole(); px(X + 18, G - 3, 12, 3, '#5a5c64'); px(X + 18, G - 3, 12, 1, '#868892'); px(X + 21, G - 5, 5, 2, '#3a3a40'); px(X + 22, G - 4, 3, 1, '#b8a040');
      if ((T0 >> 4) & 1) px(X - 6, G - 8, 13, 1, '#ff4030');
      return;
    }
    if (L.open > 0) {   /* открыт: крышка стоит торчком на левой петле */
      hole(); px(X - 11, G - 24, 4, 17, '#5a5c64'); px(X - 11, G - 24, 1, 17, '#8e909a'); px(X - 8, G - 24, 1, 17, '#3a3c44');
      px(X - 12, G - 18, 1, 5, '#b8a040'); px(X - 10, G - 8, 4, 2, '#2a2a30');
      return;
    }
    /* закрыт: выпуклая стальная крышка, петля слева, штурвал */
    px(X - 8, G - 9, 17, 3, '#5e6068'); px(X - 7, G - 10, 15, 1, '#9a9ca6'); px(X - 8, G - 9, 17, 1, '#7a7c86'); px(X - 8, G - 7, 17, 1, '#44464e');
    px(X - 10, G - 9, 2, 3, '#3a3c44');
    if ((L.hp == null ? 100 : L.hp) < 60) { px(X - 4, G - 9, 2, 1, '#2a1a18'); px(X + 4, G - 8, 1, 2, '#2a1a18'); px(X + 1, G - 9, 1, 1, '#2a1a18'); }   /* вмятины от ударов */
    const W0 = '#c8a840', W1 = '#7a6a28';
    px(X - 1, G - 17, 3, 1, W0); px(X - 3, G - 16, 2, 1, W0); px(X + 2, G - 16, 2, 1, W0); px(X - 4, G - 15, 1, 3, W0); px(X + 4, G - 15, 1, 3, W1);
    px(X - 3, G - 12, 2, 1, W1); px(X + 2, G - 12, 2, 1, W1); px(X - 1, G - 11, 3, 1, W1); px(X, G - 10, 1, 1, '#6a6a72');
    px(X, G - 16, 1, 5, W1); px(X - 3, G - 14, 7, 1, W1);
    px(X, G - 14, 1, 1, '#f0d880');
  }
  function ring(c, x, y, r, n) { for (let k = 0; k < n; k++) { const a = k / n * 6.283; c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * .8), 2, 2); } }
  /* вспышки воздействий аномалий и мутантов */
  function drawAfx(c, T0) {
    const px = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
    for (const f of st.afx || []) {
      const p = f.t / f.d, X = f.x * 2, Y = f.y * 2, X2 = f.x2 * 2, Y2 = f.y2 * 2, al = Math.max(0, 1 - p), A = al.toFixed(2);
      if (f.k === 'blinkOut') { c.fillStyle = 'rgba(190,130,255,' + A + ')'; ring(c, X, Y, 18 * (1 - p), 16); for (let k = 0; k < 8; k++) { const q = (p * 1.4 + k / 8) % 1; px(X + (X2 - X) * q + Math.sin(k * 2 + f.t * .3) * 4, Y + (Y2 - Y) * q, 2, 2, 'rgba(230,200,255,' + A + ')'); } if (f.t < 4) px(X - 10, Y - 18, 20, 34, 'rgba(255,255,255,.85)'); }   /* схлопывается: кольцо в точку, искры летят в разрыв */
      else if (f.k === 'blinkIn') { c.fillStyle = 'rgba(190,130,255,' + A + ')'; ring(c, X, Y, 4 + 22 * p, 20); c.fillStyle = 'rgba(120,60,200,' + (al * .35).toFixed(2) + ')'; disc(c, X, Y, 10 * al); if (f.t < 5) px(X - 8, Y - 16, 16, 30, 'rgba(240,220,255,.8)'); }   /* выпал из воздуха: кольцо расходится */
      else if (f.k === 'flesh') { const reach = p < .5 ? p * 2 : (1 - p) * 2; for (let k = 0; k < 3; k++) for (let u = 0; u <= reach; u += .035) px(X + (X2 - X) * u + Math.sin(u * 9 + f.t * .25 + k * 2) * (5 - k) * (1 - u * .5), Y + (Y2 - Y) * u + Math.cos(u * 7 + k) * 3, 2, 2, k ? 'rgba(168,48,80,' + A + ')' : 'rgba(214,100,124,' + A + ')'); }   /* щупальца хватают и втягиваются */
      else if (f.k === 'whisperIn') for (let k = 0; k < 7; k++) { const ang = f.t * .12 + k * .9, rr = 24 * (1 - p) + 2, xx = X + Math.cos(ang) * rr, yy = Y + Math.sin(ang) * rr * .7, col = 'rgba(230,230,255,' + A + ')'; px(xx - 1, yy, 1, 1, col); px(xx + 1, yy, 1, 1, col); px(xx, yy + 2, 1, 1, col); }   /* бледные лица кружат и входят в голову */
      else if (f.k === 'time') { c.fillStyle = 'rgba(255,215,120,' + A + ')'; for (let k = 0; k < 12; k++) { const a = k * .5236; c.fillRect(Math.round(X + Math.cos(a) * 15), Math.round(Y + Math.sin(a) * 12), k % 3 ? 1 : 2, k % 3 ? 1 : 2); } const h = f.t * .6; for (let u = 0; u < 12; u++) px(X + Math.cos(h) * u, Y + Math.sin(h) * u * .8, 1, 1, 'rgba(255,240,200,' + A + ')'); for (let k = 0; k < 10; k++) px(X - 8 + k * 2, Y + 8 - ((f.t * 1.3 + k * 7) % 34), 1, 1, 'rgba(190,180,160,' + A + ')'); }   /* циферблат, стрелка бешено крутится, вверх сыплется песок лет */
      else if (f.k === 'arc') { let x = X, y = Y; c.fillStyle = 'rgba(232,248,255,' + A + ')'; for (let u = 1; u <= 10; u++) { const nx = X + (X2 - X) * u / 10 + (u < 10 ? (Math.random() - .5) * 8 : 0), ny = Y + (Y2 - Y) * u / 10 + (u < 10 ? (Math.random() - .5) * 6 : 0), n = Math.max(Math.abs(nx - x), Math.abs(ny - y)); for (let q = 0; q < n; q++) c.fillRect(Math.round(x + (nx - x) * q / n), Math.round(y + (ny - y) * q / n), 1, 1); x = nx; y = ny; } }   /* дуга тока до жертвы */
      else if (f.k === 'heat') for (let k = 0; k < 10; k++) { const hh = (6 + (k * 7) % 10) * al; px(X - 10 + k * 2, Y - hh, 2, hh, k & 1 ? 'rgba(255,200,60,' + A + ')' : 'rgba(255,110,30,' + A + ')'); }
      else if (f.k === 'blood') for (let k = 0; k < 12; k++) { const a = k * .52 + .3, v = .8 + (k % 3) * .4; px(X + Math.cos(a) * v * f.t, Y - Math.abs(Math.sin(a)) * v * f.t + .06 * f.t * f.t, 2, 2, 'rgba(170,20,24,' + A + ')'); }
      else if (f.k === 'gaze') { for (let u = 0; u <= 1; u += .04) if (((u * 25 + f.t) | 0) % 2 === 0) px(X + (X2 - X) * u, Y + (Y2 - Y) * u + Math.sin(u * 12 + f.t * .4) * 2, 1, 1, 'rgba(255,40,40,' + (al * .8).toFixed(2) + ')'); px(X2 - 2, Y2 - 6, 5, 3, 'rgba(255,240,220,' + A + ')'); px(X2, Y2 - 6, 1, 3, 'rgba(200,20,20,' + A + ')'); }   /* красный взгляд и глаз над жертвой */
      else if (f.k === 'spore') for (let k = 0; k < 24; k++) { const a = k * .7, rr = 3 + p * (10 + (k % 5) * 3); px(X + Math.cos(a) * rr, Y + Math.sin(a) * rr * .6 - p * 14, 2, 2, 'rgba(210,220,120,' + (al * .8).toFixed(2) + ')'); }
      else if (f.k === 'reborn') { for (let k = 0; k < 14; k++) { const a = f.t * .1 + k * .45, rr = 14 * (1 - p * .5); px(X + Math.cos(a) * rr, Y + Math.sin(a) * rr * .8 - p * 6, 2, 2, 'rgba(120,200,90,' + (al * .7).toFixed(2) + ')'); } c.fillStyle = 'rgba(20,40,10,' + (al * .4).toFixed(2) + ')'; disc(c, X, Y, 8 * al); }
    }
  }
  /* живые мелочи у роботов и мутантов (точки слоя людей): лампа антенны, экран телика, мозг в банке, пила, дым; слюна, пар, споры, моргающие глаза */
  function markNpc(c, e, T0) {
    const X = Math.round(e.x * 2), Y = Math.round(((e.ry != null ? e.ry : e.y) + 1) * 2) - 27, d = e.dir < 0 ? -1 : 1, gx = (k) => d < 0 ? X + 6 - k : X - 7 + k, f = e.form, t = T0 + e.id * 37;
    const px = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
    if ((f === 'robot' || f === 'wildbot' || f === 'robot_tv' || f === 'wild_heavy') && t % 50 < 22) { const col = f === 'wild_heavy' ? '255,204,51' : isWild(e) ? '255,60,40' : '120,232,255'; px(X - 1, Y - 1, 3, 3, 'rgba(' + col + ',.35)'); px(X, Y, 1, 1, 'rgb(' + col + ')'); }   /* мигает лампа антенны */
    if (f === 'robot_tv') { if (t % 240 < 8) px(X - 2, Y + 7, 4, 1, '#96ffbe'); else if (t % 600 < 60) { px(X - 1, Y + 8, 2, 1, '#96ffbe'); px(X - 2, Y + 7, 1, 1, '#28a064'); px(X + 1, Y + 7, 1, 1, '#28a064'); } px(X - 2, Y + 6 + ((t >> 2) % 3), 4, 1, 'rgba(255,255,255,.22)'); }   /* моргает, улыбается, бежит строка развёртки */
    if (f === 'robot_dome') { px(X - 3, Y + 5, 6, 4, 'rgba(255,170,200,' + (.15 + .15 * Math.sin(t * .12)).toFixed(2) + ')'); px(X - 2 + ((t >> 5) % 4), Y + 8 - ((t >> 3) % 5), 1, 1, 'rgba(220,250,255,.8)'); }   /* мозг пульсирует, пузырьки */
    if (f === 'wild_saw') { const sx = X + d * 7, sy = Y + 17, sp = e.txt === 'Нападает' || e.txt === 'Дерётся' ? .6 : .2; for (let k = 0; k < 8; k++) { const a = t * sp + k * .785; px(sx + Math.cos(a) * 3, sy + Math.sin(a) * 3, 1, 1, '#c8ccd4'); } px(sx, sy, 1, 1, '#5a5e68'); if (sp > .3 && t % 4 < 2) px(sx + d * (3 + (t % 3)), sy - 1 - (t % 2), 1, 1, '#ffe080'); }   /* пила крутится, в бою — искры */
    if (f === 'wild_heavy') for (let k = 0; k < 3; k++) { const q = ((t * .6 + k * 13) % 40) / 40; px(X - d * (5 + q * 3), Y + 12 - q * 14, 2, 2, 'rgba(90,90,90,' + (.55 * (1 - q)).toFixed(2) + ')'); }   /* дым из-за спины */
    if (e.npc !== 'mutant') return;
    if ((f === 'mutant' || f === 'mreborn') && t % 120 < 40) px(X, Y + 11 + ((t % 120) / 5), 1, 2, 'rgba(150,200,90,.8)');   /* слюна */
    if (f === 'mbrute') { if (t % 90 < 30) { const q = (t % 90) / 30; px(gx(5), Y + 9 - q * 4, 1, 1, 'rgba(220,220,220,' + (.6 * (1 - q)).toFixed(2) + ')'); px(gx(8), Y + 9 - q * 4, 1, 1, 'rgba(220,220,220,' + (.6 * (1 - q)).toFixed(2) + ')'); } if (!e.idle && t % 16 < 3) { px(X - 5, Y + 26, 2, 1, 'rgba(140,120,90,.7)'); px(X + 4, Y + 26, 2, 1, 'rgba(140,120,90,.7)'); } }   /* пар из ноздрей, пыль от шагов */
    if (f === 'mskull' && (Sky.Y.night || 0) > .3) { px(gx(5) - 1, Y + 5, 3, 2, 'rgba(255,60,40,.35)'); px(gx(8) - 1, Y + 5, 3, 2, 'rgba(255,60,40,.35)'); }   /* глазницы тлеют ночью */
    if (f === 'mshroom') for (let k = 0; k < 4; k++) px(X + Math.sin(t * .05 + k * 1.6) * 6, Y - ((t * .4 + k * 9) % 16), 1, 1, 'rgba(220,230,140,.7)');   /* споры над шляпкой */
    if (f === 'meyes') { const E2 = [[1, 3], [1, 6], [2, 5], [3, 1], [3, 8], [4, 3], [4, 5], [6, 1], [6, 8]], q = E2[(((t / 18) | 0)) % E2.length]; px(gx(q[1] + 2), Y + 3 + q[0], 2, 1, '#966eaa'); }   /* глаза моргают по очереди */
    if (f === 'mshadow' && t % 200 > 6) { px(gx(6), Y + 8, 1, 2, '#ebebff'); px(gx(9), Y + 8, 1, 2, '#ebebff'); }   /* белые глаза на чёрном */
    if (f === 'mshadow') for (let k = 0; k < 5; k++) px(X - 5 + k * 2.5 + Math.sin(t * .07 + k) * 2, Y + 24 - ((t * .5 + k * 11) % 30), 1, 2, 'rgba(10,6,20,.55)');   /* дымные клочья */
  }
  /* уродства поверх жителя (точки слоя людей: клетка = 2): глаз на лбу, третья рука, чешуя, ожоги, свечение, гниль */
  function markMut(c, e, T0) {
    const X = Math.round(e.x * 2), Y = Math.round(e.y * 2), H = (e.age || 20) < 14 ? 18 : 26, d = e.dir < 0 ? -1 : 1, M = e.mut;
    if (M.glow && Sky.Y.night > .3) { c.fillStyle = 'rgba(150,255,130,' + (.12 + .05 * Math.sin(T0 * .1)).toFixed(2) + ')'; disc(c, X, Y - H / 2, 12); }
    if (M.gray) { c.fillStyle = 'rgba(232,232,232,.85)'; c.fillRect(X - 2, Y - H, 5, 1); }
    if (M.wax) { c.fillStyle = 'rgba(240,235,220,.45)'; c.fillRect(X - 2, Y - H + 2, 5, 6); }
    if (M.eye) { c.fillStyle = '#f4f0e0'; c.fillRect(X - 1, Y - H + 2, 3, 2); c.fillStyle = (T0 + e.id * 13) % 200 < 6 ? '#d8a080' : '#c02020'; c.fillRect(X, Y - H + 2, 1, 2); }
    if (M.arm3) { c.fillStyle = '#c89070'; c.fillRect(X - d * 5, Y - H + 11 + ((T0 >> 4) & 1), 2, 7); }
    if (M.scale) { c.fillStyle = 'rgba(90,150,80,.85)'; c.fillRect(X - 2, Y - H + 12, 1, 1); c.fillRect(X + 1, Y - H + 14, 1, 1); c.fillRect(X - 1, Y - H + 16, 1, 1); }
    if (M.burn) { c.fillStyle = 'rgba(110,30,20,.8)'; c.fillRect(X - 2, Y - H + 5, 2, 1); c.fillRect(X + 1, Y - H + 13, 2, 2); }
    if (M.mouth) { c.fillStyle = '#5a1018'; c.fillRect(X - 1, Y - H + 9, 3, 1); }
    if (M.rot) { c.fillStyle = 'rgba(120,160,90,' + (.4 + .3 * Math.min(1, (e.rot || 0) / 90)).toFixed(2) + ')'; c.fillRect(X - 2, Y - H + 4, 1, 2); c.fillRect(X + 2, Y - H + 15, 1, 2); }
  }
  /* пиксельный круг: полосами по 2 точки */
  function disc(c, x, y, r) { r = Math.max(1, Math.round(r)); for (let dy = -r; dy <= r; dy += 2) { const w = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy))); c.fillRect(Math.round(x - w), Math.round(y + dy), w * 2, 2); } }
  /* далёкие взрывы: вспышка, огненный шар, столб дыма с шапкой; у больших — гриб */
  function drawFar(c) {
    for (const f of st.far || []) {
      const X = f.x * 2, G = f.y * 2, t = f.t, s = f.s;
      if (f.gun) { c.fillStyle = 'rgba(255,230,160,' + (1 - t / 14).toFixed(2) + ')'; disc(c, X, G, 3 + t * .4); continue; }
      if (t > 6 && !f.air) { const a = Math.max(0, .5 - t / 640), h = Math.min(70, t * .45) * s; c.fillStyle = 'rgba(78,70,66,' + a.toFixed(3) + ')'; c.fillRect(Math.round(X - 2 * s), Math.round(G - h), Math.max(2, Math.round(4 * s)), Math.round(h)); disc(c, X, G - h - 3 * s, (5 + Math.min(26, t * .11)) * s); c.fillStyle = 'rgba(110,98,90,' + (a * .8).toFixed(3) + ')'; disc(c, X - 3 * s, G - h - 6 * s, (3 + Math.min(16, t * .07)) * s); }
      const bf = t < 4 ? 0 : t < 10 ? 1 : t < 22 ? 2 : t < 40 ? 3 : t < 70 ? 4 : t < 110 ? 5 : -1, bi = bf >= 0 && spr('boom' + bf);
      if (bi) { const w = Math.round(bi.width * s * 1.4), h = Math.round(bi.height * s * 1.4); c.globalAlpha = bf === 5 ? Math.max(0, 1 - (t - 70) / 40) : 1; c.drawImage(bi, Math.round(X - w / 2), Math.round(G - h * .8), w, h); c.globalAlpha = 1; continue; }
      if (t < 70) { c.fillStyle = 'rgba(255,' + Math.max(60, 170 - t * 2) + ',50,' + (.85 - t / 82).toFixed(2) + ')'; disc(c, X, G - 4 * s - t * .2 * s, (4 + t * .1) * s); }
      if (t < 10) { c.fillStyle = 'rgba(255,246,220,' + (.9 - t * .09).toFixed(2) + ')'; disc(c, X, G - 3 * s, (5 + t * 2) * s); }
    }
  }
  /* поверх всего: пыль и искры кисти, самолёты, снаряды с трассой, ракеты с дымом */
  function drawFx(c, T0) {
    if (!on) return;
    drawDrill(c, T0);
    for (const e of S.ents) { if (e.dying || e.lad) continue; if (e.npc) markNpc(c, e, T0); else if (e.mut) markMut(c, e, T0); }
    drawAfx(c, T0);
    for (const r of st.rooms) {
      const bx = r.x0 * 2, fy = (yT(r.f) + IH) * 2, top = yT(r.f) * 2;
      if (r.fire > 0) {   /* языки пламени по полу и дым под потолком; чем дольше горит — тем выше */
        const hgt = 4 + r.fire / 45;
        for (let x = bx + 2; x < bx + RW * 2 - 2; x += 3) { const h = hgt * (.5 + .5 * Math.abs(Math.sin(x * .7 + T0 * .31))); c.fillStyle = (x + T0) % 7 < 3 ? '#ffd050' : '#ff7a28'; c.fillRect(x, fy - h, 2, h); c.fillStyle = '#ff4020'; c.fillRect(x, fy - 2, 2, 2); }
        c.fillStyle = 'rgba(40,34,38,' + Math.min(.7, .2 + r.fire / 1500).toFixed(2) + ')'; c.fillRect(bx, top, RW * 2, Math.min(IH * 2 - 4, 6 + r.fire / 60));
      }
      if (r.broken) { if ((T0 >> 3) & 1) { c.fillStyle = '#ff3a30'; c.fillRect(bx + RW * 2 - 10, top + 4, 3, 3); } if (T0 % 23 < 3) { c.fillStyle = '#fff0a0'; c.fillRect(bx + 20 + (T0 % 5), fy - 14 + (T0 % 4), 2, 2); c.fillRect(bx + 24, fy - 18, 1, 1); } }
    }
    if (st.leak) { const r = byId(st.leak.r); if (r) { const X = st.leak.x * 2, Y = yT(r.f) * 2; c.fillStyle = '#5ab4ff'; c.fillRect(X, Y, 2, 2); if ((T0 >> 2) & 1) c.fillRect(X, Y + 3 + (T0 % 6), 1, 2); } }
    for (const d of st.drops || []) {   /* ящик на парашюте, покачивается */
      const X = d.x * 2 + Math.sin(d.sw) * 3, Y = d.y * 2;
      c.fillStyle = '#e8e0d0'; c.fillRect(X - 9, Y - 22, 18, 3); c.fillRect(X - 11, Y - 19, 4, 2); c.fillRect(X + 7, Y - 19, 4, 2); c.fillStyle = '#c84a3a'; c.fillRect(X - 3, Y - 22, 6, 3);
      c.fillStyle = '#5a5048'; c.fillRect(X - 9, Y - 19, 1, 13); c.fillRect(X + 8, Y - 19, 1, 13); c.fillRect(X - 1, Y - 19, 1, 13);
      c.fillStyle = '#6a7a4a'; c.fillRect(X - 5, Y - 6, 10, 7); c.fillStyle = '#4a5a32'; c.fillRect(X - 5, Y - 3, 10, 1);
    }
    if (slotsOn === 'drill' && st.guns.length < GUN_MAX && !st.won) {   /* с «Буром»: где можно поставить зенитку — призрак на земле, стрелка и «+»; не хватает деталей — красный */
      const spots = []; for (let x = st.wx + 8; x < S.W - 6 && spots.length < 3; x += 2) { const why = gunWhy(x, groundYc(x) - 1); if ((!why || why === 'детали') && !spots.some((q) => Math.abs(q - x) < 14)) spots.push(x); }
      const col = st.res.parts < GUN_COST ? '255,110,90,' : '140,255,160,', pl = .7 + .3 * Math.sin(T0 * .12), bob = Math.round(Math.sin(T0 * .1) * 3);
      for (const x of spots) {
        const X = x * 2, G = groundYc(x) * 2;
        c.fillStyle = 'rgba(' + col + (pl * .45).toFixed(2) + ')'; c.fillRect(X - 8, G - 8, 16, 8); c.fillRect(X - 2, G - 22, 4, 14); c.fillRect(X - 4, G - 12, 9, 4);   /* силуэт зенитки */
        c.fillStyle = 'rgba(' + col + pl.toFixed(2) + ')'; c.fillRect(X - 10, G - 1, 20, 2); c.fillRect(X - 10, G - 10, 2, 9); c.fillRect(X + 8, G - 10, 2, 9); c.fillRect(X - 10, G - 10, 4, 2); c.fillRect(X + 6, G - 10, 4, 2);   /* уголки рамки */
        const Y = G - 44 + bob; c.fillRect(X - 1, Y, 3, 9); c.fillRect(X - 4, Y + 3, 9, 3); c.fillRect(X - 5, Y + 13, 11, 2); c.fillRect(X - 3, Y + 15, 7, 2); c.fillRect(X - 1, Y + 17, 3, 2);   /* «+» и стрелка вниз */
      }
    }
    /* свободные места под комнаты — мигающий контур и «+»; под нижним этажом — место колодца со стрелкой вниз */
    if (!st.won && slotsOn) for (let f = 0; f <= Math.min(st.NF - 1, st.deep + 1); f++) for (let k = 0; k < st.K; k++) {
      const pl = placeable(f, k), fr = pl ? dugFrac(f, k) : 0, can = pl && fr >= DUG_OK, well = f === st.deep + 1 && k === 0;
      const x0 = slotX0(k) * 2, y0 = yT(f) * 2, w = RW * 2, hh = IH * 2, a = .5 + .3 * Math.sin(T0 / 14), cx = x0 + w / 2, cy = y0 + hh / 2, ph = (T0 >> 2) % 6;
      if (pl && !can) {   /* контур места, которое можно пробурить под комнату, и сколько уже вынуто */
        const b = .35 + .45 * Math.abs(Math.sin(T0 / 10)), col = can ? '120,255,150' : '255,214,120';
        c.fillStyle = 'rgba(' + col + ',' + b.toFixed(2) + ')';
        for (let x = x0 + ph; x < x0 + w - 2; x += 6) { c.fillRect(x, y0, 3, 1); c.fillRect(x, y0 + hh - 1, 3, 1); }
        for (let y = y0 + ph; y < y0 + hh - 2; y += 6) { c.fillRect(x0, y, 1, 3); c.fillRect(x0 + w - 1, y, 1, 3); }
        c.fillStyle = 'rgba(20,12,24,.75)'; c.fillRect(cx - 16, cy - 2, 32, 5); c.fillStyle = 'rgba(' + col + ',.95)'; c.fillRect(cx - 15, cy - 1, Math.round(30 * Math.min(1, fr / DUG_OK)), 3);
        continue;
      }
      if (!can && !well) continue;
      c.fillStyle = 'rgba(255,214,120,' + (a * .12).toFixed(3) + ')'; c.fillRect(x0, y0, w, hh);
      c.fillStyle = 'rgba(255,214,120,' + a.toFixed(2) + ')';
      for (let x = x0 + ph; x < x0 + w - 2; x += 6) { c.fillRect(x, y0, 3, 1); c.fillRect(x, y0 + hh - 1, 3, 1); }
      for (let y = y0 + ph; y < y0 + hh - 2; y += 6) { c.fillRect(x0, y, 1, 3); c.fillRect(x0 + w - 1, y, 1, 3); }
      if (can) { c.fillRect(cx - 6, cy - 1, 12, 3); c.fillRect(cx - 1, cy - 6, 3, 12); }
      else { c.fillRect(cx - 1, cy - 7, 3, 9); for (let q = 0; q < 5; q++) c.fillRect(cx - 5 + q, cy + q - 2, 11 - q * 2, 1); }
    }
    for (const q of st.tracers || []) { const k0 = q.t / 6, k1 = Math.min(1, k0 + .35); c.fillStyle = 'rgba(255,230,140,' + (1 - k0 * .6).toFixed(2) + ')'; for (let u = k0; u <= k1; u += .04) c.fillRect(Math.round((q.x0 + (q.x1 - q.x0) * u) * 2), Math.round((q.y0 + (q.y1 - q.y0) * u) * 2), 1, 1); }
    const R = st.raid;
    if (R && R.tx != null && (R.k === 'art' || R.k === 'rocket') && R.t > 60) {   /* метка наводки: где ляжет; скобки — разброс, сходятся при пристрелке */
      const X = Math.round(R.tx * 2), G = groundYc(R.tx) * 2, w = Math.max(6, Math.round((R.k === 'art' ? R.sc : 3) * 2)), on1 = (T0 >> 3) & 1;
      c.fillStyle = on1 ? 'rgba(255,70,50,.95)' : 'rgba(255,70,50,.55)';
      c.fillRect(X - w, G - 14, 2, 8); c.fillRect(X - w, G - 14, 4, 2); c.fillRect(X + w - 2, G - 14, 2, 8); c.fillRect(X + w - 4, G - 14, 4, 2);
      c.fillRect(X - 1, G - 22, 2, 5); c.fillRect(X - 3, G - 19, 6, 1);
    }
    if (R && R.k === 'bomb' && R.t < 330 && (T0 >> 4) & 1) {   /* откуда летят бомбардировщики */
      const X = R.d > 0 ? 6 : S.W * 2 - 6, Y = (st.surf - 30) * 2; c.fillStyle = 'rgba(255,70,50,.9)';
      for (let q = 0; q < 6; q++) c.fillRect(X - (R.d > 0 ? q : -q) - (R.d > 0 ? 0 : 1), Y - 6 + q, 1, 12 - q * 2);
    }
    for (const f of st.puffs || []) { const a = Math.max(0, .55 - f.t / 200); c.fillStyle = (f.d ? 'rgba(160,130,96,' : 'rgba(150,144,138,') + a.toFixed(3) + ')'; disc(c, f.x * 2, f.y * 2, 2 + f.t * .07); }
    for (const p of st.sparks || []) { const X = p.x * 2, Y = p.y * 2; c.fillStyle = p.t < 5 ? '#fff8d0' : '#ffb040'; for (let q = 0; q < 4; q++) { const a = p.s + q * 1.9; c.fillRect(Math.round(X + Math.cos(a) * p.t * .9), Math.round(Y - 1 + Math.sin(a) * p.t * .6 + p.t * p.t * .03), 1, 1); } }
    for (const s of st.shells || []) {
      const tr = s.tr; for (let q = 0; q + 1 < tr.length; q += 2) { c.fillStyle = s.k === 'rocket' ? 'rgba(255,170,80,' + (q / tr.length).toFixed(2) + ')' : 'rgba(255,220,140,' + (q / tr.length * .8).toFixed(2) + ')'; c.fillRect(Math.round(tr[q] * 2), Math.round(tr[q + 1] * 2), 1, 1); }
      const X = Math.round(s.x * 2), Y = Math.round(s.y * 2), si = spr(s.k === 'rocket' ? 'rocket' : s.k === 'pen' ? 'bomb2' : s.k === 'inc' ? 'bomb' : 'shell');
      if (si && s.vx != null) { c.save(); c.translate(X, Y); c.rotate(Math.atan2(s.vy || 0, s.vx || .01)); c.drawImage(si, -si.width + 2, -(si.height >> 1)); c.restore(); continue; }
      if (s.k === 'inc' || s.k === 'pen') { c.fillStyle = s.k === 'inc' ? '#8a3a2a' : '#5a5e66'; c.fillRect(X - 1, Y - (s.k === 'pen' ? 4 : 3), 3, s.k === 'pen' ? 7 : 5); if (s.k === 'inc' && (T0 >> 2) & 1) { c.fillStyle = '#ff9030'; c.fillRect(X, Y - 5, 1, 1); } continue; }
      if (s.k === 'rocket') { c.fillStyle = '#6a6e78'; c.fillRect(X - 2, Y - 2, 4, 4); c.fillStyle = (T0 >> 1) & 1 ? '#fff0a0' : '#ff8a30'; c.fillRect(Math.round(X - s.vx * 3) - 1, Math.round(Y - s.vy * 3) - 1, 3, 3); }
      else { c.fillStyle = '#fff4c0'; c.fillRect(X - 1, Y - 1, 2, 2); }
    }
    /* тарелка: диск с куполом, бегущие огни, свечение снизу; луч — светлый конус до земли с бегущими полосами */
    const U = st.ufo;
    if (U) {
      const X = Math.round(U.x * 2), Y = Math.round(U.y * 2);
      if (U.ph === 'act') { const gy = (U.act === 'probe' && U.tg && U.tg.f != null ? yT(U.tg.f) + 2 : groundYc(U.x)) * 2, top = Y + 4, w0 = 4, w1 = 14 + Math.sin(T0 * .1) * 2;
        for (let y = top; y < gy; y += 2) { const k = (y - top) / Math.max(1, gy - top), hw = w0 + (w1 - w0) * k; c.fillStyle = 'rgba(150,255,200,' + (((y + T0) >> 2) % 3 === 0 ? .26 : .14).toFixed(2) + ')'; c.fillRect(Math.round(X - hw), y, Math.round(hw * 2), 2); } }
      c.fillStyle = 'rgba(150,255,200,.18)'; c.fillRect(X - 16, Y + 2, 32, 4);
      c.fillStyle = '#5a6270'; c.fillRect(X - 14, Y, 28, 3); c.fillStyle = '#9aa4b0'; c.fillRect(X - 12, Y - 2, 24, 3); c.fillStyle = '#d0d8e2'; c.fillRect(X - 10, Y - 2, 20, 1);
      c.fillStyle = 'rgba(110,220,240,.85)'; c.fillRect(X - 5, Y - 6, 10, 4); c.fillStyle = '#d8fcff'; c.fillRect(X - 3, Y - 6, 3, 1);
      for (let q = 0; q < 6; q++) { c.fillStyle = ((T0 >> 3) + q) % 6 === 0 ? '#ffffff' : ['#7aff9a', '#ff7aa0', '#7ac8ff'][q % 3]; c.fillRect(X - 12 + q * 5, Y + 1, 2, 1); }
      if (U.ph === 'fall' && (T0 >> 1) & 1) { c.fillStyle = '#ff8030'; c.fillRect(X - 6, Y - 3, 3, 2); }
    }
    for (const b of st.beams || []) { b.t++; const a = Math.max(0, 1 - b.t / 20); c.strokeStyle = 'rgba(160,255,200,' + a.toFixed(2) + ')'; c.lineWidth = 2; c.beginPath(); c.moveTo(b.x0 * 2, b.y0 * 2); c.lineTo(b.x1 * 2, b.y1 * 2); c.stroke(); }
    if (st.beams) st.beams = st.beams.filter((b) => b.t < 20);
    for (const d of st.debris || []) { const X = Math.round(d.x * 2), Y = Math.round(d.y * 2), h = Math.abs(Math.sin(d.r)) > .5; c.fillStyle = d.ufo ? '#9aa4b0' : '#3a3e48'; c.fillRect(X - (h ? 1 : 3), Y - (h ? 3 : 1), h ? 2 : 6, h ? 6 : 2); if ((T0 >> 1) & 1) { c.fillStyle = '#ff8030'; c.fillRect(X, Y - 1, 1, 1); } }
    for (const p of st.planes || []) {
      const X = Math.round(p.x * 2), Y = Math.round(p.y * 2), d = p.vx > 0 ? 1 : -1, R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(d > 0 ? X + x : X - x - w, Y + y, w, h); };
      const pi = spr(p.down ? 'downed' : p.spot ? 'scout' : 'bomber');
      if (pi) { c.save(); c.translate(X, Y + 2); if (d < 0) c.scale(-1, 1); if (p.down) c.rotate(Math.min(1, .2 + Math.atan2(p.vy || 0, Math.abs(p.vx) + .05))); c.drawImage(pi, -(pi.width >> 1), -(pi.height >> 1)); c.restore(); continue; }
      R(-16, 0, 30, 5, '#3a3e48'); R(14, 1, 4, 3, '#3a3e48'); R(18, 2, 1, 1, '#2a2e36'); R(-4, -1, 12, 1, '#4a4e58'); R(-6, 3, 18, 1, '#23262e');
      R(-18, -6, 5, 6, '#3a3e48'); R(-19, 2, 7, 1, '#2a2e36'); R(6, 1, 3, 2, '#6a7a8a');
      if ((T0 >> 4) & 1) R(-18, -7, 1, 1, '#ff4030');
      R(-20, 1, 2, 2, (T0 >> 1) & 1 ? '#ffb060' : '#ff7030');
      if (p.down) { R(-8, -3, 6, 4, (T0 >> 1) & 1 ? '#ffd060' : '#ff6020'); R(2, -2, 4, 3, (T0 >> 2) & 1 ? '#ff9030' : '#ff5020'); }
      for (let q = 0; q < p.T.length && q < 4; q++) R(-2 + q * 4, 5, 2, 1, '#55493a');   /* бомбы под брюхом */
    }
  }
  const gyc = {}; function groundYc(x) { const k = Math.round(x); if (!(S.frame - (gyc[k + 'f'] | 0) < 120)) { gyc[k] = groundY(k); gyc[k + 'f'] = S.frame; } return gyc[k]; }
  /* свет ламп в комнатах (render.js) */
  function lights(fn) {
    if (!on || st.res.power <= 0) return;
    for (const r of st.rooms) if (done(r)) for (let x = r.x0 + 4; x < r.x0 + RW; x += 8) fn(x, yT(r.f) + 4, .9, .85, .7);
  }

  return {
    get on() { return on; }, get ver() { return ver; }, st, TYPES, RES, ART, ANOM, GEAR, GEAR_COST, DEALS, UP_COST, ARM_COST, WELL_COST, ROBOT_COST, TOWER_COST, RW, WIN, inp, cb,
    start, stop, resume, exportState, step, think, npc, take, build, upgrade, armor, deepen, robot, raidNow, canBuild, autoAssign, setPost, dwellers, robots, mutants, wilds, staff, slots, cap, beds, days, year, radLvl, adult, floorOf, done, byId, roomAt,
    craft, sendOut, trade, sellArt, traderHere, useMed, useArt, hasShop, lvlName,
    drawBg, drawFg, drawFx, entImg, talkActs, talk, talkNear, relOf, mutText, MUTS, flooded, anomAt, lights, mark, placeGun, goalNow, hitAt, drill, drillOff, drillUp, DRL, DRL_COST, showSlots, gunWhy, MATS, GUN_COST, GUN_MAX
  };
})();
