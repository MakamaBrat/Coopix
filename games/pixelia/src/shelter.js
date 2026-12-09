'use strict';
/* ПИКСЕЛИЯ — режим «Убежище»: подземный бункер под пустошью. Цель — продержаться 700 лет, пока не уйдёт радиация.
   Время: год убежища = год жизни в игре (life.js: AGE_STEP) — 30 с; жители стареют, находят пару, рожают детей, умирают от старости.
   Наверху — пустошь (фон art/wasteland.webp): руины, остовы машин, бочки с отходами, мёртвые деревья, радиовышка; дальше от люка —
   аномалии («Воронка», «Пекло», «Разрядник»), у которых после выброса появляются находки, и тайники с припасами. Туда ходят только
   под управлением игрока (гайка разряжает аномалию) или в вылазку. Сами жители собирают железо лишь у люка.
   Беды: налёты старых бомбардировщиков-автоматов (arms.js: ABOMB; выдыхаются к шестому веку), радиационные выбросы (реже по мере
   спада радиации), мутанты по ночам, дикие роботы. Торговец приходит к люку (чаще, если починить радиовышку). События с выбором (cb.ask).
   Внизу жители сами копают комнаты (по клетке), ставят металлические пол и свод, работают, чинят, укрепляют, углубляют колодец.
   Геометрия (клетки мира): колодец с лестницей — столбец wx от поверхности вниз, сверху люк (металл). Этажи — под толщей COVER,
   у каждого ряд комнат вправо от колодца (слот k): внутри RW×IH, пол и свод — металл, между комнатами проём в стене. */
const Shelter = (function () {
  const RW = 28, IH = 14, FH = 18, COVER = 16, CLIMB = .3, YEAR = 1800, WIN = 700;
  const TYPES = {
    dorm: { n: 'Жилой отсек', cost: 15, ic: 'home', hint: 'Четыре кровати: место для новых жителей и детей. Ночью здесь спят.' },
    power: { n: 'Генератор', cost: 20, ic: 'bolt', res: 'power', out: .55, hint: 'Даёт энергию. Без неё комнаты работают вполсилы и гаснет свет.' },
    water: { n: 'Водоочистка', cost: 20, ic: 'drop', res: 'water', out: .5, hint: 'Чистит воду. Без воды жители слабеют.' },
    food: { n: 'Теплица', cost: 20, ic: 'sun', res: 'food', out: .45, hint: 'Растит еду под лампами. Без еды жители слабеют.' },
    shop: { n: 'Мастерская', cost: 30, ic: 'gear', res: 'parts', out: .1, hint: 'Делает детали из хлама. Здесь куют оружие и броню жителям и собирают роботов.' },
    med: { n: 'Лазарет', cost: 30, ic: 'star', hint: 'Раненые лечатся здесь быстро. Работник-врач лечит ещё быстрее.' },
    store: { n: 'Склад', cost: 15, ic: 'folder', hint: 'Больше места для запасов: +60 каждого.' }
  };
  const RES = { power: 'Энергия', water: 'Вода', food: 'Еда', parts: 'Детали' };
  const UP_COST = [0, 25, 50], ARM_COST = 15, WELL_COST = 10, ROBOT_COST = 40, TOWER_COST = 25;
  const GEAR = { w: ['Кулаки', 'Труба', 'Самострел', 'Винтовка'], a: ['Тряпьё', 'Кожанка', 'Бронежилет', 'Защитный костюм'] }, GEAR_COST = [0, 15, 30, 50];
  /* находки у аномалий: что дают, если пустить в дело, и почём их берёт торговец */
  const ART = {
    ember: { n: 'Уголёк', c: '#ff8a30', hint: 'Тёплый камень из «Пекла»: +50 энергии', sell: 35 },
    dew: { n: 'Росинка', c: '#60d8ff', hint: 'Холодная капля из «Воронки»: +50 воды', sell: 35 },
    core: { n: 'Ядрышко', c: '#c890ff', hint: 'Тяжёлый шарик из «Разрядника»: +25 деталей', sell: 40 },
    sap: { n: 'Живица', c: '#7aff7a', hint: 'Редкая смола: лечит всех жителей', sell: 60 }
  };
  const ANOM = { vortex: { n: 'Воронка', art: 'dew', r: 6 }, heat: { n: 'Пекло', art: 'ember', r: 3 }, spark: { n: 'Разрядник', art: 'core', r: 4 } };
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
  const idx = (x, y) => y * S.W + x;
  const T = (x, y) => S.A.type[idx(x, y)];
  /* на каком этаже стоит: −1 — наверху, на пустоши */
  function floorOf(e) { if (e.y < st.top0 - 1) return -1; return Math.max(0, Math.min(st.NF - 1, Math.round((e.y - standY(0)) / FH))); }
  const inside = (e) => floorOf(e) >= 0;
  /* до какого этажа дошёл колодец и есть ли выход на этаж (комната в слоте 0 вырыта) */
  const reach = (f) => f === -1 || (f <= st.deep && done(roomAt(f, 0)));
  const isWild = (o) => !!(o.ab && o.ab.wild);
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
  const war = () => { const y = year(); return st.won ? 0 : y < 250 ? Math.min(1, .25 + y / 80) : Math.max(.1, 1 - (y - 250) / 400); };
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
    for (let x = 1; x < W - 1; x++) {
      const near = Math.abs(x - st.wx) < 9, top = near ? st.surf : st.surf + Math.round(Math.sin(x * .045 + p1) * 1.6 + Math.sin(x * .13 + p2) * .8);
      for (let y = top; y < H - 1; y++) {
        const i = idx(x, y), d = y - top;
        if (y >= H - 4) S.put(i, E.WALL);
        else if (d < 1) S.put(i, rnd() < .55 ? E.SAND : rnd() < .5 ? E.ASH : E.EARTH);
        else if (d < 6) S.put(i, rnd() < .12 ? E.GRAVEL : E.EARTH);
        else { S.put(i, E.STONE); A.vv[i] = ((((y + Math.round(Math.sin(x * .13 + p1) * 2)) / 7) | 0) % 2 ? 70 : 120) + ((rnd() * 75) | 0); }
      }
    }
    /* хлам у люка: ржавое железо кучками — его жители собирают на детали */
    for (let n = 0; n < 3; n++) pile(st.wx + 14 + n * 9 + ((rnd() * 4) | 0), 5);
    wastes();
  }
  function groundY(x) { x = Math.max(1, Math.min(S.W - 2, Math.round(x))); let y = st.surf - 16; while (y < S.H - 2 && (T(x, y) === E.AIR || KIND[T(x, y)] === K.GAS)) y++; return y; }   /* верхняя твёрдая клетка */
  function pile(cx, n) { const top = groundY(cx); for (let k = 0; k < n; k++) { const x = cx + ((rnd() * 5) | 0) - 2, y = top - 1 - ((rnd() * 2) | 0); if (x > 1 && x < S.W - 2 && T(x, y) === E.AIR) S.put(idx(x, y), E.METAL); } }
  /* пустошь за люком: у люка — безопасная полоса (вышка, хлам), дальше — руины, машины, бочки с отходами, деревья вперемешку с аномалиями */
  function wastes() {
    const W = S.W; st.sites = []; st.anoms = []; st.caches = []; st.hot = []; st.arts = [];
    st.safeR = Math.min(W - 30, st.wx + 46);
    st.tower = { x: st.wx + 30, fixed: false }; st.sites.push({ k: 'tower', x: st.tower.x, gy: groundY(st.tower.x) });
    const bag = [], kinds = () => { if (!bag.length) bag.push(...['ruin', 'car', 'barrels', 'tree', 'ruin'].sort(() => rnd() - .5)); return bag.pop(); }, an = ['heat', 'vortex', 'spark'].sort(() => rnd() - .5);   /* всего понемногу */
    let x = st.safeR + 4, n = 0, ai = 0;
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
  function newRoom(f, k, type, instant) {
    const r = { id: st.nid++, f, k, type, lvl: 1, arm: 0, x0: slotX0(k), state: 'dig', prog: 0, up: 0, armP: 0, robot: 0 };
    st.rooms.push(r); ver++;
    if (instant) { for (const i of digList(r)) S.put(i, E.AIR); r.state = 'done'; for (const i of fitList(r)) S.put(i, E.METAL); }
    protect(); return r;
  }
  /* металл убежища (пол, своды, люк, окантовка) нельзя растащить на детали своими руками */
  let prot = new Set();
  function protect() { prot = new Set(); for (const r of st.rooms) if (r.state === 'done' || r.state === 'fit') for (const i of fitList(r)) prot.add(i); for (let y = st.surf; y <= st.surf + 8; y++) { prot.add(idx(st.wx - 1, y)); prot.add(idx(st.wx + 1, y)); } for (const i of lidCells()) prot.add(i); prot.add(idx(st.wx, slabY(st.deep))); for (const k in st.own) prot.add(+k); }

  function hooks() {
    S.shOn = true; S.shThink = think; S.npcThink = npc;
    S.onNpcDeath = (e) => { if (e.npc === 'mutant') st.killed++; if (isWild(e)) { st.bots++; scrap(e.x, e.y - 3, 7); } if (st.trader && st.trader.id === e.id) { st.trader = null; note('Торговца убили у самого люка', true); } };
    if (Sky.Y) { Sky.Y.shel = 1; Sky.Y.waste = st.rad && st.rad.on ? 2 : 1; if (st.won || year() >= 650) clearSky(); }
  }
  function start(sim) {
    S = sim; on = true; ver++;
    const W = S.W, H = S.H;
    for (const k in st) delete st[k];
    Object.assign(st, { wx: 10, surf: Math.max(30, Math.round(H * .4)), rooms: [], nid: 1, res: { power: 40, water: 40, food: 40, parts: 30 }, raidT: 75 * 60, raid: null,
      radT: 200 * 60, rad: null, arriveT: 50 * 60, mutT: 40 * 60, botT: 0, over: false, ctl: null, bombs: [], lowWarn: {}, built: 0, raids: 0, killed: 0, bots: 0,
      f0: S.frame, items: { med: 2, art: { ember: 0, dew: 0, core: 0, sap: 0 } }, radio: 0, trader: null, traderT: 160 * 60, away: [], evT: 10 * YEAR, born: 0, eraN: 0, won: false, calmT: 0, ally: 0, plan: {}, own: {}, quake: null, quakeT: 6 * YEAR });
    fx(); st.top0 = st.surf + COVER; st.NF = Math.max(2, Math.floor((H - 5 - st.top0) / FH)); st.K = Math.max(2, Math.floor((W - 3 - st.wx) / (RW + 2)));
    S.clear(); terrain();
    st.deep = Math.min(1, st.NF - 1); carveWell(st.deep); hatch();
    newRoom(0, 0, 'dorm', true); newRoom(0, 1, 'power', true); newRoom(0, 2, 'food', true); if (st.deep >= 1) newRoom(1, 0, 'water', true);
    protect();
    st.day0 = Sky.day;
    hooks();
    const F = People.FORMS, sy = standY(0), forms = ['ref', 'red', 'blond', 'dress'];
    for (let n = 0; n < 4; n++) { S.spawnEnt(slotX0(0) + 6 + n * 5, sy, false, (People.randomForm && n > 0) ? People.randomForm() : forms[n], null); const e = S.ents[S.ents.length - 1]; e.bunk = 1; e.post = null; e.age = 20 + rnd() * 14; }
    S.spawnEnt(slotX0(1) + 8, sy, false, 'robot', F.robot.abil); const rb = S.ents[S.ents.length - 1]; rb.bunk = 1; rb.post = 'build';
    autoAssign();
  }
  /* сохранение (saves.js): всё состояние режима — простые данные; ушедшие в вылазку жители лежат в st.away целиком */
  const FX = ['bombs', 'planes', 'shells', 'puffs', 'far', 'sparks'];
  function fx() { for (const k of FX) st[k] = []; st.farT = 600; }   /* летящее и дым — не сохраняются */
  function exportState() { return JSON.parse(JSON.stringify(st, (k, v) => (FX.indexOf(k) >= 0 || k.charCodeAt(0) === 95 ? undefined : v))); }
  function resume(sim, d) {
    S = sim; on = true; ver++;
    for (const k in st) delete st[k];
    Object.assign(st, { plan: {}, own: {}, quake: null, quakeT: 6 * YEAR }, d); st.bombs = []; st.ctl = null; S.ctl = null; fx();
    for (const e of S.ents.concat(st.away.map((a) => a.e))) if (e.bunk) { e.job = null; e.lad = null; e.clm = 0; e.ctl = 0; e.goal = null; }
    jobCache = []; jobF = -99; protect(); hooks();
  }
  function stop() { on = false; if (S) { S.shOn = false; S.shThink = null; S.npcThink = null; S.ctl = null; S.onNpcDeath = null; } st.ctl = null; if (typeof Sky !== 'undefined' && Sky.Y) { Sky.Y.waste = 0; Sky.Y.shel = 0; } ver++; }

  /* ---------- распределение работы ---------- */
  function autoAssign() {
    const D = dwellers().filter((e) => adult(e) && !e.out); let nb = D.filter((e) => e.post === 'build').length;
    for (const e of D) {
      if (e.post === 'build' || (e.post != null && byId(e.post) && staff(byId(e.post)).length <= slots(byId(e.post)))) continue;
      e.post = null;
      if (nb < 1) { e.post = 'build'; nb++; continue; }
      const need = (k) => st.res[k] / cap(k);
      const sc = (r) => (TYPES[r.type].res ? need(TYPES[r.type].res) : .7) + staff(r).length * .4;   /* где нужнее и где меньше народу */
      const R = st.rooms.filter((r) => done(r) && slots(r) > staff(r).length).sort((a, b) => sc(a) - sc(b));
      if (R.length) e.post = R[0].id; else e.post = 'build';
    }
  }
  function setPost(e, post) { e.post = post; e.goal = null; e.job = null; }

  /* ---------- работы: стройка, ремонт, уборка, люк ---------- */
  /* что сейчас нужно сделать руками, по важности; у каждой работы — этаж и где встать */
  function jobs() {
    const L = [], A = S.A;
    if (st.lid.broken && !S.ents.some((m) => hostile(m) && floorOf(m) === -1 && Math.abs(m.x - st.wx) < 40) && st.res.parts >= 2 && !(st.rad && st.rad.on) && !(st.raid)) L.push({ k: 'lid', f: -1, x: st.wx + 2.5, pr: 10 });
    for (const r of st.rooms) {
      if (r.state === 'dig') { const c = r.q.find((i) => A.type[i] !== E.AIR && KIND[A.type[i]] !== K.LIQUID && KIND[A.type[i]] !== K.GAS); if (c != null) { const x = c % S.W; L.push({ k: 'dig', r, f: r.f, x: Math.max(r.k > 0 ? r.x0 - 3 : st.wx + 1, x - 1) + .5, c, pr: 5 }); } else { r.state = 'fit'; r.q = fitList(r); protect(); } }
      else if (r.state === 'fit') { const c = r.q.find((i) => A.type[i] !== E.METAL); if (c != null) L.push({ k: 'fit', r, f: r.f, x: Math.max(st.wx + 1, Math.min(r.x0 + RW - 1, c % S.W)) + .5, c, pr: 5 }); else { r.state = 'done'; r.q = null; ver++; st.built++; protect(); note('Достроено: ' + TYPES[r.type].n + ' (этаж ' + (r.f + 1) + ')', true); autoAssign(); } }
      else if (done(r)) {
        const miss = fitList(r).find((i) => A.type[i] !== E.METAL);
        if (miss != null && st.res.parts >= .5) L.push({ k: 'fix', r, f: r.f, x: Math.max(st.wx + 1, Math.min(r.x0 + RW - 1, miss % S.W)) + .5, c: miss, pr: 8 });
        const dirt = digList(r).find((i) => { const t = A.type[i]; return t !== E.AIR && (KIND[t] === K.POWDER || KIND[t] === K.SOLID) && !S.A.fl[i] && !st.own[i] && !st.plan[i]; });
        if (dirt != null) L.push({ k: 'clean', r, f: r.f, x: Math.max(st.wx + 1, Math.min(r.x0 + RW - 1, dirt % S.W)) + .5, c: dirt, pr: 7 });
        if (r.armTo > r.arm) L.push({ k: 'armor', r, f: r.f, x: r.x0 + 3 + ((r.id * 7) % (RW - 6)) + .5, pr: 4 });
        if (r.upTo > r.lvl) L.push({ k: 'up', r, f: r.f, x: r.x0 + 6 + ((r.id * 5) % (RW - 12)) + .5, pr: 4 });
      }
    }
    if (st.wellTo > st.deep) L.push({ k: 'well', f: st.deep, x: st.wx + 1.5, pr: 6 });
    planJobs(L);
    /* днём, без налёта и выброса — наверх за железом, но только у люка: дальше аномалии, туда сами не ходят */
    if (!st.raid && !st.rad && (Sky.Y.night || 0) < .4 && st.res.parts < cap('parts') - 1 && !S.ents.some((m) => hostile(m) && floorOf(m) === -1 && m.x < st.safeR + 30)) {
      let n = 0;
      for (let x = st.wx + 4; x < st.safeR && n < 6; x += 1) for (let y = st.surf - 10; y < st.top0 - 2; y++) { const i = idx(x, y); if (A.type[i] === E.METAL && !prot.has(i)) { L.push({ k: 'scav', f: -1, x: x + .5, c: i, pr: 3 }); n++; x += 3; break; } }
    }
    return L.sort((a, b) => b.pr - a.pr);
  }
  /* где на этаже можно ходить: от колодца вправо, пока есть пол и проход */
  function walkEnd(f) { const y = standY(f); let x = st.wx + 1; while (x < S.W - 3) { const n = x + 1, fl = T(n, y + 1); if (fl === E.AIR || KIND[fl] === K.GAS || KIND[fl] === K.LIQUID) break; let ok = true; for (let k = 0; k < 12; k++) { const t = T(n, y - k); if (t !== E.AIR && KIND[t] !== K.GAS && KIND[t] !== K.LIQUID) { ok = false; break; } } if (!ok) break; x = n; } return x; }
  /* план игрока (кисти «Копать» и «Металл»): с этажа рука достаёт на 12 клеток вверх и на 3 в стороны; наверху — только у люка, днём и без беды */
  function planJobs(L) {
    const A = S.A, spans = [];
    for (let f = 0; f <= st.deep; f++) if (done(roomAt(f, 0))) spans.push([f, standY(f), st.wx + 1, walkEnd(f)]);
    const up = !st.raid && !st.rad && !st.quake && (Sky.Y.night || 0) < .4 && !S.ents.some((m) => hostile(m) && floorOf(m) === -1 && m.x < st.safeR + 30);
    let n = 0; const far = new Set();
    for (const k in st.plan) {
      const i = +k, x = i % S.W, y = (i / S.W) | 0, tp = st.plan[k], t = A.type[i], dig = tp === 'd';
      if (dig ? t === E.AIR || KIND[t] === K.GAS || KIND[t] === K.LIQUID : t === E.METAL) { delete st.plan[k]; if (!dig) { st.own[k] = 1; prot.add(i); } continue; }   /* уже так */
      if (!dig && st.res.parts < .25) continue;
      const stand = (xa, xb) => { let sx = Math.max(xa, Math.min(xb, x)); if (!dig && Math.abs(sx - x) < 2) sx = x - 2 >= xa ? x - 2 : x + 2; return Math.max(xa, Math.min(xb, sx)) + .5; };   /* металл — не себе под ноги */
      let j = null;
      for (const [f, sy, xa, xb] of spans) if (y >= sy - REACH && y <= sy + 1 && x >= xa - 3 && x <= xb + 3) { j = { k: dig ? 'pd' : 'pm', f, x: stand(xa, xb), c: i, pr: 4.5 }; break; }
      if (!j && x > st.wx + 3 && x < st.safeR) { const gy = groundY(x); if (y >= gy - 13 && y <= gy + 10) j = up ? { k: dig ? 'pd' : 'pm', f: -1, x: stand(st.wx + 3, st.safeR), c: i, pr: 4 } : 0; }
      if (j === null) far.add(i); else if (j && n < 14) { L.push(j); n++; }
    }
    st._far = far;
  }
  const REACH = 18;   /* с этажа — до двух слоёв над сводом: так укрепляют толщу над комнатой */
  /* кисть (ui.js): отметить круг клеток; «стереть» снимает отметки */
  function mark(cx, cy, r, tool) {
    if (!on) return 0; let n = 0;
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (x < 2 || x > S.W - 3 || y < st.surf - 30 || y > S.H - 6 || (x - cx) * (x - cx) + (y - cy) * (y - cy) > r * r + r) continue;
      const i = idx(x, y), t = S.A.type[i];
      if (tool === 'erase') { if (st.plan[i]) { delete st.plan[i]; n++; } if (st.own[i] && t !== E.METAL) { delete st.own[i]; prot.delete(i); } continue; }
      if (x === st.wx && y >= st.surf - 1) continue;   /* колодец с лестницей */
      if (prot.has(i) && !st.own[i]) continue;   /* пол, своды, люк */
      if (tool === 'dig') { if (t === E.AIR || t === E.WALL || KIND[t] === K.GAS || KIND[t] === K.LIQUID) continue; st.plan[i] = 'd'; n++; }
      else if (tool === 'metal') { if (t === E.METAL) continue; st.plan[i] = 'm'; n++; }
    }
    if (n) jobF = -99;
    return n;
  }
  function planCount() { let d = 0, m = 0; for (const k in st.plan) if (st.plan[k] === 'd') d++; else m++; return { d, m, far: st._far ? st._far.size : 0 }; }
  let jobCache = [], jobF = -99;
  function jobFor(e) {
    if (S.frame - jobF > 20) { jobCache = jobs(); jobF = S.frame; }
    if (!jobCache.length) return null;
    const ef = floorOf(e);
    let best = null, bs = -1e9;
    for (const j of jobCache) { const sc = j.pr * 100 - Math.abs(j.f - ef) * 40 - Math.abs(j.x - e.x) * .5 - S.ents.filter((o) => o !== e && o.job && o.job.k === j.k && o.job.c === j.c && j.c != null).length * 300; if (sc > bs) { bs = sc; best = j; } }
    return best;
  }
  /* одно действие работы (раз в несколько тактов): вырыть клетку, поставить металл, починить, убрать, укрепить, модернизировать */
  function work(e, j) {
    const A = S.A, bot = e.npc === 'robot', rate = j.k === 'pd' || j.k === 'pm' ? 4 : bot ? 5 : 8;
    e.act = 'dig'; e.at = 10; e.idle = 1;
    if (j.c != null) e.dir = (j.c % S.W) + .5 > e.x ? 1 : -1;
    e.wt = (e.wt | 0) + 1; if (e.wt < rate) return; e.wt = 0;
    const r = j.r;
    if ((j.k === 'dig' || j.k === 'fit') && (r.state !== j.k || !r.q)) { e.job = null; return; }   /* список работ кэшируется: комната уже перешла дальше */
    switch (j.k) {
      case 'dig': { let n = 0; for (const i of r.q) { const t = A.type[i]; if (t === E.AIR || KIND[t] === K.LIQUID || KIND[t] === K.GAS) continue; if (Math.abs((i % S.W) + .5 - e.x) > 3.5) break; S.put(i, rnd() < .08 ? E.SMOKE : E.AIR); dust(i); if (++n >= 2) break; } if (!n) e.job = null; if (rnd() < .05) S.sfx && S.sfx('crack', .2); break; }
      case 'fit': { let n = 0; for (const i of r.q) { if (A.type[i] === E.METAL) continue; if (Math.abs((i % S.W) + .5 - e.x) > 3.5) break; S.put(i, E.METAL); spark(i); if (++n >= 2) break; } if (!n) e.job = null; break; }
      case 'pd': case 'pm': {
        /* за раз — до трёх отмеченных клеток того же рода в досягаемости */
        const cs = [j.c], fy = Math.round(e.y), ex = Math.round(e.x), want = j.k === 'pd' ? 'd' : 'm';
        for (let y = fy - REACH; y <= fy + 1 && cs.length < 3; y++) for (let x = ex - 3; x <= ex + 3 && cs.length < 3; x++) { const i = idx(x, y); if (i !== j.c && st.plan[i] === want) cs.push(i); }
        for (const c of cs) planCell(c, want);
        e.job = null; break;
      }
      case 'scav': if (S.A.type[j.c] === E.METAL && !prot.has(j.c) && Math.abs(Math.floor(j.c / S.W) - e.y) < 9) { S.put(j.c, E.AIR); gainParts(1); } e.job = null; break;
      case 'fix': if (A.type[j.c] !== E.METAL && spend(.5)) { S.put(j.c, E.METAL); } e.job = null; break;
      case 'clean': { const t = A.type[j.c]; if (t === E.METAL) gainParts(1); if (t !== E.AIR) S.put(j.c, E.AIR); e.job = null; break; }
      case 'armor': r.armP += bot ? .03 : .02; if (r.armP >= 1) { r.armP = 0; r.arm++; for (const i of fitList(r)) if (A.type[i] !== E.METAL) S.put(i, E.METAL); protect(); ver++; note('Свод укреплён: ' + TYPES[r.type].n + ', слой ' + (r.arm + 1), false); } break;
      case 'up': r.up += bot ? .025 : .016; if (r.up >= 1) { r.up = 0; r.lvl++; ver++; note('Модернизация: ' + TYPES[r.type].n + ' — уровень ' + r.lvl, true); } break;
      case 'well': { const f = st.deep + 1, x = st.wx; let y = slabY(st.deep); while (y <= standY(f) && A.type[idx(x, y)] === E.AIR) y++; if (y <= standY(f)) S.put(idx(x, y), E.AIR); else { st.deep = f; S.put(idx(x, slabY(f)), E.METAL); protect(); ver++; note('Колодец углублён до этажа ' + (f + 1), false); } break; }
      case 'lid': e.lw = (e.lw | 0) + 1; if (e.lw >= 8 && spend(2)) { for (const i of lidCells()) if (A.type[i] !== E.METAL) S.put(i, E.METAL); st.lid = { hp: 100, open: 0, broken: false }; e.lw = 0; e.job = null; note('Люк починен', false); } break;
    }
  }
  function planCell(c, want) {
    const t = S.A.type[c];
    if (want === 'd') { if (t !== E.AIR && t !== E.WALL && !(prot.has(c) && !st.own[c])) { if (t === E.METAL) gainParts(.25); S.put(c, E.AIR); dust(c); if (st.own[c]) { delete st.own[c]; prot.delete(c); } if (rnd() < .06 && S.sfx) S.sfx('crack', .15); } delete st.plan[c]; }
    else if (t === E.METAL) { delete st.plan[c]; st.own[c] = 1; prot.add(c); }
    else if (spend(.25)) { S.put(c, E.METAL); spark(c); st.own[c] = 1; prot.add(c); delete st.plan[c]; }
  }
  /* видно, что работа идёт: пыль от кирки, искры от сварки */
  function dust(i) { if (st.puffs.length < 160 && rnd() < .5) st.puffs.push({ x: i % S.W + .5, y: ((i / S.W) | 0) + .5, t: 60, d: 1 }); }
  function spark(i) { if (st.sparks.length < 60) st.sparks.push({ x: i % S.W + .5, y: ((i / S.W) | 0) + .5, t: 0, s: (rnd() * 100) | 0 }); if (rnd() < .3 && S.sfx) S.sfx('tap', .25); }
  /* ход стройки комнаты: рытьё — первые 60 %, пол и свод — остальное */
  function prog(r) {
    if (done(r)) return 1; if (!r.q) return 0;
    if (r._pf !== S.frame >> 3) { r._pf = S.frame >> 3; const A = S.A.type; let left = 0; for (const i of r.q) if (r.state === 'dig' ? A[i] !== E.AIR && KIND[A[i]] !== K.GAS && KIND[A[i]] !== K.LIQUID : A[i] !== E.METAL) left++; r._p = r.state === 'dig' ? .6 * (1 - left / r.q.length) : .6 + .4 * (1 - left / r.q.length); }
    return r._p || 0;
  }
  function gainParts(n) { st.res.parts = Math.min(cap('parts'), st.res.parts + n); }

  /* ---------- ходьба: по этажу и по лестнице в колодце ---------- */
  /* дойти до (этаж f, x); true — на месте */
  function goTo(e, f, x) {
    if (e.lad) { climb(e); return false; }
    const cf = floorOf(e);
    if (cf === f) {
      const dx = x - e.x; if (Math.abs(dx) < 1) { e.idle = 1; e.goal = null; return true; }
      e.dir = dx > 0 ? 1 : -1; e.idle = 0; e.goal = x; return false;
    }
    /* к лестнице: внизу — первая клетка у колодца, наверху — у люка */
    const sx = cf === -1 ? st.wx + 2.5 : st.wx + 1.5;
    if (Math.abs(e.x - sx) > 1.2 && !(cf === -1 && Math.abs(e.x - st.wx - .5) < 1.2)) { e.dir = sx > e.x ? 1 : -1; e.idle = 0; e.goal = sx; return false; }
    if (!reach(f)) { e.idle = 1; return false; }
    e.lad = { to: f, y: Math.round(e.y), t: 0 }; e.x = st.wx + .5; e.idle = 1; e.goal = null; e.txt = e.txt || 'Лезет по лестнице';
    return false;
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
    if (e.ctl && st.ctl === e.id) { control(e); return; }
    if (e.lad) { climb(e); return; }
    /* вылазка: дойти до края пустоши и уйти (возвращение — в step) */
    if (e.out) { e.txt = 'Уходит в вылазку'; e.safe = 1; if (goTo(e, -1, S.W - 5) || (floorOf(e) === -1 && e.x > S.W - 7)) e.gone = 1; return; }
    /* враг внутри: здоровые взрослые бьются все вместе, раненые и дети бегут на другой этаж */
    const mu = inside(e) ? S.ents.find((o) => hostile(o) && !o.z && inside(o) && Math.abs(o.y - e.y) < 30 && Math.abs(o.x - e.x) < 45) : null;
    if (mu) {
      e.job = null; e.sleep = 0;
      if (e.hp > 35 && adult(e)) { fightTo(e, mu, 12 + 9 * (e.gw | 0)); e.txt = e.txt === 'Дерётся' ? (isWild(mu) ? 'Дерётся с диким роботом' : 'Дерётся с мутантом') : 'Бежит на врага'; return; }
      const f = floorOf(e), to = f > 0 ? f - 1 : Math.min(st.deep, 1); e.txt = isWild(mu) ? 'Убегает от дикого робота' : 'Убегает от мутанта'; goTo(e, to, st.wx + 4 + (e.id % 5) * 3); return;
    }
    const night = Sky.Y.night > .55;
    /* пришлый или вернувшийся из вылазки: идёт к люку и спускается */
    if (e.arr) { e.sleep = 0; e.txt = e.loot ? 'Возвращается из вылазки' : 'Идёт к убежищу'; e.safe = 1; if (goTo(e, 0, st.wx + 4)) { e.arr = 0; e.safe = 0; if (e.loot) homecoming(e); else note(e.name + ' ' + gn(e, 'спустился', 'спустилась') + ' в убежище', false); autoAssign(); } return; }
    /* победа: все наверх, под чистое небо */
    if (st.won) { e.sleep = 0; const x = st.wx + 8 + (e.id % 14) * 4; if (goTo(e, -1, x)) { e.idle = 1; e.txt = 'Смотрит на чистое небо'; e.dir = e.id & 1 ? 1 : -1; } else e.txt = 'Выходит наверх'; return; }
    /* наверху без дела (после пульта) — домой */
    if (floorOf(e) === -1 && !(e.job && e.job.f === -1)) { e.txt = 'Возвращается в убежище'; goTo(e, 0, st.wx + 4); return; }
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
    /* дети играют у жилого отсека, к 16 годам начинают работать */
    if (!adult(e)) { const r = dorms[0] || roomAt(0, 0); if (r) { const x = r.x0 + 4 + ((((S.frame / 700) | 0) + e.id * 7) % 20); if (goTo(e, r.f, x)) { e.txt = e.age < 3 ? 'Ползает' : 'Играет'; if ((S.frame + e.id * 31) % 200 < 6) e.jump = e.age >= 4; } else e.txt = e.age < 3 ? 'Ползает' : 'Бегает'; } return; }
    if (e.post === 'build' || e.post == null) { doJobs(e); return; }
    const r = byId(e.post);
    if (!r || !done(r)) { e.post = null; return; }
    if (!reach(r.f)) { doJobs(e); return; }
    const k = staff(r).indexOf(e), wx = r.x0 + 6 + k * 7 + .5;
    if (goTo(e, r.f, Math.min(r.x0 + RW - 3, wx))) {
      e.txt = 'Работает: ' + TYPES[r.type].n; e.dir = (k & 1) ? -1 : 1;
      if ((S.frame + e.id * 13) % 240 < 60) { e.act = 'dig'; e.at = 10; }
    } else e.txt = 'Идёт на работу';
  }
  function doJobs(e) {
    if (!e.job || S.frame - (e.jobF | 0) > 240) { e.job = jobFor(e); e.jobF = S.frame; }
    const j = e.job;
    if (!j) { e.txt = 'Отдыхает'; const r = roomAt(Math.max(0, floorOf(e)), 0) || roomAt(0, 0); if (r && goTo(e, r.f, r.x0 + 10 + (e.id % 4) * 3)) e.idle = 1; return; }
    if ((j.k === 'lid' && (st.raid || (st.rad && st.rad.on))) || ((j.k === 'scav' || j.f === -1 && (j.k === 'pd' || j.k === 'pm')) && (st.raid || st.rad || st.quake || (Sky.Y.night || 0) > .5))) { e.job = null; return; }
    const nm = { pd: 'Копает по плану', pm: 'Ставит металл по плану', dig: 'Копает комнату', fit: 'Ставит пол и свод', fix: 'Чинит свод', clean: 'Разбирает завал', armor: 'Укрепляет свод', up: 'Модернизирует', well: 'Углубляет колодец', scav: 'Собирает железо наверху', lid: 'Чинит люк' }[j.k];
    if (goTo(e, j.f, j.x)) { e.txt = nm; work(e, j); } else e.txt = nm + ' — идёт';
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
    if (e.npc === 'mutant' || isWild(e)) return hunter(e);
    return false;
  }
  /* мутант и дикий робот: бьют людей и их роботов; если все внизу — ломают люк и лезут */
  function hunter(e) {
    if (e.lad) { climb(e); return true; }
    const prey = S.ents.filter((o) => !o.dying && !o.z && o.npc !== 'mutant' && !isWild(o) && !o.out).sort((a, b) => Math.abs(a.x - e.x) + Math.abs(a.y - e.y) * 2 - Math.abs(b.x - e.x) - Math.abs(b.y - e.y) * 2);
    const mf = floorOf(e), same = prey.find((o) => floorOf(o) === mf && Math.abs(o.x - e.x) < 120), dmg = isWild(e) ? 20 : 18;
    if (same) { fightTo(e, same, dmg); return true; }
    if (mf === -1 && prey.some((o) => inside(o)) && !st.won) {
      /* к люку: закрыт — ломает, открыт или сорван — лезет вниз */
      const hx = st.wx + 2.5;
      if (Math.abs(e.x - hx) > 1.5) { e.dir = hx > e.x ? 1 : -1; e.idle = 0; e.goal = hx; e.txt = 'Идёт к люку'; return true; }
      if (!st.lid.broken && st.lid.open <= 0) { e.idle = 1; e.dir = -1; e.txt = 'Ломает люк'; if (e.atk <= 0 && rnd() < .04) { e.atk = 16; st.lid.hp -= isWild(e) ? 11 : 8; if (S.sfx) S.sfx('crack', .5); if (st.lid.hp <= 0) { for (const i of lidCells()) S.put(i, E.AIR); st.lid.broken = true; note((isWild(e) ? 'Дикий робот сорвал' : 'Мутанты сорвали') + ' люк!', true); } } return true; }
      const tgt = prey.find((o) => inside(o)); goTo(e, Math.min(floorOf(tgt), st.deep), tgt.x); e.txt = 'Лезет в убежище'; return true;
    }
    if (mf >= 0 && prey.length) { const t = prey.find((o) => inside(o)) || prey[0]; goTo(e, floorOf(t), t.x); e.txt = 'Охотится'; return true; }
    return false;   /* людей нет — бродит, как в песочнице */
  }
  function fightTo(e, t, dmg) {
    const tf = floorOf(t), how = e.npc === 'robot' ? (isWild(e) ? (t.npc ? 'разбит диким роботом' : 'убит диким роботом') : t.npc === 'robot' ? 'сломан роботом' : 'убит роботом') : e.npc === 'mutant' ? 'убит мутантом' : 'погиб в драке';
    if (floorOf(e) !== tf || e.lad) { goTo(e, Math.max(-1, Math.min(tf, st.deep)), t.x); e.txt = e.npc === 'mutant' ? 'Охотится' : 'Бежит на врага'; return; }
    const dx = t.x - e.x; e.dir = dx > 0 ? 1 : -1;
    if (Math.abs(dx) < 3.2 && Math.abs(t.y - e.y) < 9) { e.idle = 1; e.goal = null; e.txt = e.npc === 'mutant' ? 'Нападает' : 'Дерётся'; if (e.atk <= 0 && rnd() < .06) S.hitEnt(e, t, dmg, how); }
    else { e.idle = 0; e.goal = t.x; }
  }

  /* ---------- пульт: житель под управлением игрока ---------- */
  function take(e) {
    const o = st.ctl != null ? Life.byId(st.ctl) : null; if (o) { o.ctl = 0; o.clm = 0; o.lad = null; }
    if (!e) { st.ctl = null; S.ctl = null; return; }
    st.ctl = e.id; S.ctl = e.id; e.ctl = 1; e.job = null; e.sleep = 0; e.goal = null; e.out = null; e.txt = 'Под управлением';
  }
  function control(e) {
    e.txt = 'Под управлением'; e.goal = null; e.sleep = 0;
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
  /* «Действие» (E): драка, тайник, радиовышка, гайка в аномалию, иначе — копать и собирать железо перед собой */
  function act(e, fy) {
    e.act = 'dig'; e.at = 10;
    const foe = S.ents.find((o) => hostile(o) && Math.abs(o.x - e.x) < 3.6 && Math.abs(o.y - e.y) < 9);
    if (foe) { S.hitEnt(e, foe, 22 + 12 * (e.gw | 0), 'убит в драке'); return; }
    if (floorOf(e) === -1) {
      const c = st.caches.find((q) => !q.open && Math.abs(q.x - e.x) < 2.8);
      if (c) { openCache(e, c); return; }
      if (!st.tower.fixed && Math.abs(st.tower.x + 1.5 - e.x) < 3.5) { if (spend(TOWER_COST)) { st.tower.fixed = true; st.radio = 1; ver++; note('Радиовышка работает: торговцы и выжившие найдут убежище чаще, ловятся сигналы', true); if (S.sfx) S.sfx('ok', .8); } else note('Чтобы починить вышку, нужно ' + TOWER_COST + ' деталей', false); return; }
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
  function nut(a) { a.cd = a.k === 'vortex' ? 260 : 220; a.zap = a.k === 'spark' ? 14 : 0; if (a.k === 'heat') flames(a, 8); if (S.sfx) S.sfx(a.k === 'spark' ? 'zap' : 'crack', .6); }
  function flames(a, n) { for (let k = 0; k < n; k++) { const xx = Math.round(a.x + (rnd() - .5) * 5), yy = a.gy - 1 - ((rnd() * 7) | 0); if (xx > 1 && xx < S.W - 2 && T(xx, yy) === E.AIR) S.put(idx(xx, yy), E.FIRE); } }
  function anomalies() {
    for (const a of st.anoms) {
      if (a.cd > 0) a.cd--; if (a.zap > 0) a.zap--;
      if (a.cd > 0) continue;
      const R = ANOM[a.k].r;
      for (const e of S.ents) {
        if (e.dying || e.safe || e.lad || e.z) continue;
        const dx = a.x - e.x, ad = Math.abs(dx); if (ad > R + 1 || Math.abs(e.y - (a.gy - 1)) > 9) continue;
        if (a.k === 'vortex') { e.kx = (e.kx || 0) + Math.sign(dx) * .045; if (ad < 1.5) { e.hp -= e.npc === 'robot' ? .7 : 1.4; e.hurt = 6; e.vy = Math.min(e.vy, -.2); if (e.hp <= 0) S.die(e, 'slain', 'разорван «Воронкой»'); } }
        else if (a.k === 'heat' && ad < R) { a.cd = 220; flames(a, 12); e.hp -= e.npc === 'robot' ? 10 : 24; e.hurt = 12; if (S.sfx) S.sfx('crack', .6); if (e.hp <= 0) S.die(e, 'fire', 'сгорел в «Пекле»'); break; }
        else if (a.k === 'spark' && ad < R) { a.cd = 160; a.zap = 14; e.hp -= e.npc === 'robot' ? 14 : 30; e.hurt = 12; e.stun = Math.max(e.stun || 0, 20); if (S.sfx) S.sfx('zap', .9); if (e.hp <= 0) S.die(e, 'slain', 'убит разрядом «Разрядника»'); break; }
      }
    }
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
    note(e.name + ' ' + gn(e, 'открыл', 'открыла') + ' тайник: ' + g.join(', '), true); if (S.sfx) S.sfx('ok', .6);
  }
  /* фон радиации наверху (слабеет с годами) и лужи отходов у бочек; костюм защищает */
  function surfaceRad() {
    if (S.frame % 30) return; const lv = radLvl(); if (lv <= 0) return;
    for (const e of S.ents) {
      if (e.dying || e.npc || e.z || e.safe || floorOf(e) !== -1) continue;
      let d = .12 * lv; for (const h of st.hot) if (Math.abs(e.x - h.x) < h.r) d += 1.2 * lv;
      d *= 1 - .22 * (e.ga | 0); e.hp -= d; if (d > .5) e.hurt = 4;
      if (e.hp <= 0) S.die(e, 'gas', 'облучён на пустоши');
    }
  }

  /* ---------- снаряжение, вылазки, торговец, события ---------- */
  function gearApply(e) { e.ab = Object.assign({}, e.ab || {}, { tough: 1 + .3 * (e.ga | 0) }); }   /* броня: держит удар (sim.js: hitEnt делит урон на tough) */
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

  /* небо прояснилось: вместо пустоши — живая равнина (сцена «лес») */
  function clearSky() { if (!Sky.Y) return; Sky.Y.waste = 0; if (Sky.set) Sky.set({ lock: 'forest' }); }
  /* ---------- такт режима (life.js: Life.step → Shelter.step) ---------- */
  function step(sim) {
    if (!on || st.over) return; S = sim;
    for (let k = S.ents.length - 1; k >= 0; k--) { const e = S.ents[k]; if (!e.gone) continue; S.ents.splice(k, 1); e.gone = 0; if (e.out && e.bunk) { e.safe = 0; st.away.push({ e, back: S.frame + e.out.dur }); } }
    lidStep();
    if (S.frame % 60 === 0) { economy(); life(); }
    if (!st.won) { raids(); radiation(); visitors(); events(); quakes(); }
    attacks(); if (S.frame % 90 === 0) settle();
    anomalies(); surfaceRad(); away(); traders(); eras();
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
      const intact = fitList(r).filter((i) => S.A.type[i] === E.METAL).length / fitList(r).length, k = (dark && r.type !== 'power' ? .5 : 1) * (intact < .7 ? .5 : 1) * (1 + .5 * (r.lvl - 1));
      const here = staff(r).filter((e) => floorOf(e) === r.f && e.x > r.x0 - 1 && e.x < r.x0 + RW + 1 && !e.lad && !e.sleep);
      if (T0.res) res[T0.res] = Math.min(cap(T0.res), res[T0.res] + T0.out * here.length * k);
      if (r.type !== 'power') res.power -= .05 * r.lvl;
      if (r.type === 'med') for (const e of S.ents) if (e.bunk && !e.dying && !e.npc && floorOf(e) === r.f && e.x > r.x0 && e.x < r.x0 + RW && e.hp < 100) e.hp = Math.min(100, e.hp + (2 + here.length * 1.5) * k);
      if (r.type === 'shop' && r.robot) { r.robotP += .012 * here.length * k; if (r.robotP >= 1) { r.robot = 0; r.robotP = 0; S.spawnEnt(r.x0 + 10, standY(r.f), false, 'robot', People.FORMS.robot.abil); const b = S.ents[S.ents.length - 1]; b.bunk = 1; b.post = 'build'; note('В мастерской собран робот', true); } }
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
    const D = dwellers(), dy = 60 / YEAR, free = beds() - D.length - S.ents.filter((e) => e.bunk && e.arr && !e.loot && !e.dying).length;
    for (const e of D) {
      const a0 = e.age == null ? 25 : e.age; e.age = a0 + dy;
      if (a0 < 16 && e.age >= 16) { note(e.name + ' ' + gn(e, 'вырос', 'выросла') + ': теперь работает', false); e.post = null; autoAssign(); }
      if (e.age > 50) { const hz = .0152 * Math.exp(.085 * (e.age - 50)) * dy; if (rnd() < hz || e.age > 95) { S.die(e, 'old'); continue; } }
      if (e.preg != null && --e.preg <= 0) { e.preg = null; birth(e); }
    }
    /* пары: свободные взрослые мужчина и женщина сходятся; ребёнок — если есть кровать и еда с водой */
    const single = (e) => adult(e) && e.age < 50 && (e.mate == null || !D.some((o) => o.id === e.mate));
    for (const w of D) {
      if (!w.fem || !single(w)) continue; const m = D.find((o) => !o.fem && o !== w && single(o));
      if (m) { w.mate = m.id; m.mate = w.id; note(w.name + ' и ' + m.name + ' теперь пара', false); }
    }
    if (free <= 0 && !st.bedWarn && D.some((w) => w.fem && w.mate != null && w.age < 44)) { st.bedWarn = 1; note('Паре негде растить ребёнка: нужен ещё жилой отсек', true); }
    if (free > 0) st.bedWarn = 0;
    if (free > 0 && st.res.food > 20 && st.res.water > 20 && !st.won) for (const w of D) {
      if (!w.fem || w.preg != null || w.age < 18 || w.age > 44 || w.mate == null) continue; const m = D.find((o) => o.id === w.mate); if (!m) continue;
      if (rnd() < 1 / 200) { w.preg = Math.round(.75 * YEAR / 60); note(w.name + ' ждёт ребёнка', false); }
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
  const RAID = { bomb: ['Сирена: налёт! Всем вниз', 'Налёт кончился: бомб — '], art: ['Сирена: артобстрел! Всем вниз', 'Обстрел кончился: снарядов — '], rocket: ['Сирена: ракета! Всем вниз', 'Ракетный удар позади: ракет — '] };
  function raids() {
    if (st.raid) {
      const R = st.raid, k = R.k || 'bomb'; R.t++;
      if (R.t === 1) note(RAID[k][0], true);
      if (R.t > 300 && R.left > 0 && R.t >= R.next) {
        if (k === 'bomb') { plane(R); R.next = R.t + 100 + ((rnd() * 140) | 0); }
        else if (k === 'art') { R.left--; shell(); R.next = R.t + (R.left % 4 ? 18 + ((rnd() * 25) | 0) : 120 + ((rnd() * 90) | 0)); }   /* залпами по четыре */
        else { R.left--; rocket(); R.next = R.t + 240; }
      }
      if (R.left <= 0 && !st.planes.length && !st.shells.length && R.t > R.next + 240) { st.raid = null; st.raids++; note(RAID[k][1] + R.n + '. Наверху в воронках — железо', false); st.raidT = Math.round((100 - 50 * war()) * 60 * (.8 + rnd() * .4)); }
      return;
    }
    if (--st.raidT <= 0) {
      const w = war(), y = year(); if (w < .15 && rnd() < .5) { st.raidT = 120 * 60; return; }
      const k = y < 12 ? 'bomb' : y >= 40 && rnd() < .15 ? 'rocket' : rnd() < .45 ? 'art' : 'bomb';
      const n = k === 'rocket' ? 1 + (rnd() < .35 ? 1 : 0) : Math.max(2, Math.min(26, Math.round(3 + 17 * w)));
      st.raid = { k, t: 0, n, left: n, next: 300 };
    }
  }
  /* бомбардировщик-автомат пролетает над пустошью и сбрасывает бомбы над целями */
  function plane(R) {
    const d = rnd() < .5 ? 1 : -1, n = Math.min(R.left, 3 + ((rnd() * 4) | 0)), T0 = []; R.left -= n;
    for (let k = 0; k < n; k++) T0.push(Math.max(4, Math.min(S.W - 5, aimX())));
    T0.sort((a, b) => (a - b) * d);
    st.planes.push({ x: d > 0 ? -16 : S.W + 16, y: 4 + rnd() * 6, vx: d * (.45 + rnd() * .2), T: T0 });
    if (S.sfx) S.sfx('whoosh', .5);
  }
  /* снаряд: навесом из-за правого края; цель — с разбросом, ближе к убежищу */
  function shell() {
    const tx = aimX(), ty = groundY(tx), x0 = S.W - 2, y0 = st.surf - 22 - rnd() * 10, T0 = 100 + rnd() * 60, g = .012;
    st.shells.push({ k: 'art', x: x0, y: y0, vx: (tx - x0) / T0, vy: (ty - y0 - .5 * g * T0 * T0) / T0, g, R: 4 + rnd() * 1.5, p: 1, tr: [] });
    st.far.push({ x: S.W - 1, y: y0 + 4, t: 0, s: .35, d: 999, gun: 1 });   /* вспышка выстрела у горизонта */
    if (S.sfx) S.sfx('boom', .12);
  }
  /* ракета: сверху наискось, быстро, с дымным следом; рвёт сильно */
  function rocket() {
    const tx = st.wx + 4 + rnd() * (span() - st.wx), ty = groundY(tx), x0 = rnd() < .5 ? 6 : S.W - 6, y0 = 2, d = Math.hypot(tx - x0, ty - y0), sp = 1.5;
    st.shells.push({ k: 'rocket', x: x0, y: y0, vx: (tx - x0) / d * sp, vy: (ty - y0) / d * sp, g: 0, R: 10, p: 1.4, tr: [] });
    if (S.sfx) S.sfx('whoosh', 1);
  }
  function attacks() {
    for (let k = st.planes.length - 1; k >= 0; k--) {
      const p = st.planes[k]; p.x += p.vx;
      if (p.T.length && (p.vx > 0 ? p.x >= p.T[0] : p.x <= p.T[0])) { p.T.shift(); Arms.spawn('ABOMB', Math.max(4, Math.min(S.W - 5, p.x)), Math.round(p.y + 3), p.vx * .4); st.bombs.push(Arms.list[Arms.list.length - 1]); }
      if (p.x < -24 || p.x > S.W + 24) st.planes.splice(k, 1);
    }
    for (let k = st.shells.length - 1; k >= 0; k--) {
      const s = st.shells[k]; let hit = false;
      for (let q = 0; q < 3 && !hit; q++) {   /* по трети шага: тонкий свод не пролететь насквозь */
        s.vy += s.g / 3; s.x += s.vx / 3; s.y += s.vy / 3;
        const x = Math.round(s.x), y = Math.round(s.y);
        if (x < 1 || x > S.W - 2 || y > S.H - 2) { hit = 'out'; break; }
        if (y >= 1) { const t = T(x, y); if (t !== E.AIR && KIND[t] !== K.GAS) hit = true; }
        if (!hit) for (const e of S.ents) if (!e.dying && Math.abs(e.x - s.x) < 1 && s.y > e.y - 12 && s.y < e.y + .5) { hit = true; break; }
      }
      s.tr.push(s.x, s.y); if (s.tr.length > 18) s.tr.splice(0, 2);
      if (s.k === 'rocket') st.puffs.push({ x: s.x - s.vx, y: s.y - s.vy, t: 0 });
      if (!hit) continue;
      st.shells.splice(k, 1); if (hit === 'out') continue;
      S.blast(Math.round(s.x), Math.round(s.y), s.R, s.p, s.k === 'rocket' ? { fire: 1.3 } : null); scrap(s.x, s.y, s.k === 'rocket' ? 5 : 2);
      for (let q = 0; q < (s.k === 'rocket' ? 10 : 4); q++) st.puffs.push({ x: s.x + (rnd() - .5) * s.R, y: s.y - rnd() * s.R * .6, t: rnd() * 20 });
    }
    for (let k = st.sparks.length - 1; k >= 0; k--) if (++st.sparks[k].t > 14) st.sparks.splice(k, 1);
    for (let k = st.puffs.length - 1; k >= 0; k--) { const f = st.puffs[k]; f.t++; f.y -= .04; if (f.t > 110) st.puffs.splice(k, 1); }
    if (st.puffs.length > 160) st.puffs.splice(0, st.puffs.length - 160);
    /* далёкие взрывы на горизонте: идёт война — где-то бьют по другим; звук приходит позже вспышки */
    if (!st.won && --st.farT <= 0) { const w = war(); st.farT = Math.round((st.raid ? 70 : 240 + 900 * (1 - w)) * (.5 + rnd())); if (w > .12 || st.raid) st.far.push({ x: 8 + rnd() * (S.W - 16), y: st.surf - 1 - rnd() * 3, t: 0, s: .5 + rnd() * (rnd() < .1 ? 1.6 : .8), d: 40 + ((rnd() * 90) | 0) }); }
    for (let k = st.far.length - 1; k >= 0; k--) { const f = st.far[k]; f.t++; if (f.t === f.d) { if (S.sfx) S.sfx('boom', .06 + .08 * f.s); S.shake = Math.max(S.shake, .7 * f.s); } if (f.t > (f.gun ? 14 : 320)) st.far.splice(k, 1); }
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
          if ((t === E.STONE || t === E.EARTH) && (T(x, y + 1) === E.AIR || T(x - 1, y) === E.AIR || T(x + 1, y) === E.AIR)) S.put(i, t === E.STONE ? E.GRAVEL : E.SAND);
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
    /* выбитый металл по плану игрока — снова в план: жители поставят заново */
    for (const k in st.own) if (S.A.type[+k] !== E.METAL && !st.plan[k]) st.plan[k] = 'm';
  }
  /* радиационный выброс: предупреждение, потом 40 с зелёного неба — кто наверху, облучается; мутантам нипочём; к концу века выбросы реже */
  function radiation() {
    if (st.rad) {
      const R = st.rad; R.t++;
      if (R.t === 1) note('Скоро выброс! Всем в убежище', true);
      if (R.t === 600) { R.on = true; if (Sky.Y) Sky.Y.waste = 2; note('Радиационный выброс!', true); if (S.sfx) S.sfx('zap', 1); }
      if (R.on && S.frame % 30 === 0) for (const e of S.ents) { if (e.dying || e.npc === 'mutant' || floorOf(e) !== -1) continue; e.hp -= (e.npc === 'robot' ? 1 : 4) * (.3 + .7 * radLvl()) * (1 - .2 * (e.ga | 0)); e.hurt = 6; if (e.hp <= 0) S.die(e, 'gas', e.npc === 'robot' ? 'выгорел в выбросе' : 'облучён в выбросе'); }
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
    const night = Sky.Y.night > .55, lim = y < 16 || S.frame < st.calmT ? 0 : Math.max(1, Math.round(Math.min(7, 1 + y / 45) * (.35 + .65 * radLvl())));   /* первые годы и после сделки с мутантом — тихо */
    if (st.mutT > 0) st.mutT--;   /* отсчёт идёт и днём, выходят только ночью */
    if (night && st.mutT <= 0) {
      st.mutT = (14 + rnd() * 12) * 60;
      if (mutants().length < lim) { const [x, yy] = edge(); S.spawnEnt(rnd() < .7 ? x : st.safeR + 10, yy, false, 'mutant', People.FORMS.mutant.abil); if (mutants().length === 1) note('Ночью на пустоши мутанты: идут к люку', true); }
    }
    const blim = y < 30 ? 0 : Math.min(4, 1 + Math.floor(y / 120));
    if (--st.botT <= 0) {
      st.botT = Math.round((50 + rnd() * 50) * 60);
      if (wilds().length < blim && rnd() < .6) { const [x, yy] = edge(); S.spawnEnt(x, yy, false, 'wildbot', People.FORMS.wildbot.abil); if (!st.botSeen) { st.botSeen = 1; note('На пустоши дикий робот — ржавая машина старой войны. Наши роботы с ним дерутся', true); } }
    }
  }

  /* ---------- действия игрока (ui.js) ---------- */
  /* где можно строить: этаж, до которого дошёл колодец; слот 0 или справа от готовой комнаты */
  function canBuild(f, k) { if (f > st.deep || k >= st.K || roomAt(f, k)) return false; return k === 0 || done(roomAt(f, k - 1)); }
  function build(f, k, type) { const T0 = TYPES[type]; if (!T0 || !canBuild(f, k) || !spend(T0.cost)) return null; const r = newRoom(f, k, type, false); r.q = digList(r); note('Стройка: ' + T0.n + ' (этаж ' + (f + 1) + ')', false); return r; }
  function upgrade(r) { if (!done(r) || r.lvl >= 3 || (r.upTo || r.lvl) > r.lvl) return false; if (!spend(UP_COST[r.lvl])) return false; r.upTo = r.lvl + 1; return true; }
  function armor(r) { if (!done(r) || r.arm >= 2 || (r.armTo || r.arm) > r.arm) return false; if (!spend(ARM_COST)) return false; r.armTo = r.arm + 1; return true; }
  function deepen() { if (st.deep >= st.NF - 1 || (st.wellTo || st.deep) > st.deep) return false; if (!spend(WELL_COST)) return false; st.wellTo = st.deep + 1; return true; }
  function robot(r) { if (!done(r) || r.type !== 'shop' || r.robot) return false; if (!spend(ROBOT_COST)) return false; r.robot = 1; r.robotP = 0; return true; }
  function raidNow() { if (!st.raid) st.raidT = 1; }
  function useMed(e) { if (!e || st.items.med < 1 || e.hp >= 100) return false; st.items.med--; e.hp = Math.min(100, e.hp + 60); return true; }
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
    for (const s of st.sites || []) drawSite(px, hsh, s);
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
      const bx = r.x0 * 2, fy = (yT(r.f) + IH) * 2;
      switch (r.type) {
        case 'dorm': for (let n = 0; n < 4; n++) { const x = bx + 4 + n * 13; px(x, fy - 6, 12, 4, '#6a4a3a'); px(x + 1, fy - 7, 10, 2, '#d8d8e0'); px(x + 1, fy - 7, 3, 2, '#f0f0f4'); px(x, fy - 2, 1, 2, '#3a2a22'); px(x + 11, fy - 2, 1, 2, '#3a2a22'); } break;
        case 'power': px(bx + 10, fy - 18, 16, 18, '#2a2a30'); px(bx + 11, fy - 17, 14, 16, '#7a7a82'); px(bx + 14, fy - 14, 8, 8, '#2a2a30'); px(bx + 16, fy - 12, 4, 4, '#ffd040'); px(bx + 32, fy - 12, 10, 12, '#5a5a62'); px(bx + 33, fy - 10, 8, 2, '#c8a040'); break;
        case 'water': px(bx + 8, fy - 20, 12, 20, '#2a2a30'); px(bx + 9, fy - 19, 10, 18, '#5a8aa8'); px(bx + 9, fy - 10, 10, 9, '#3a8ad8'); px(bx + 24, fy - 16, 14, 2, '#7a7a82'); px(bx + 36, fy - 16, 2, 16, '#7a7a82'); break;
        case 'food': for (let n = 0; n < 3; n++) { const x = bx + 6 + n * 16; px(x, fy - 6, 12, 6, '#5a4030'); px(x + 1, fy - 6, 10, 2, '#3a2a20'); px(x, fy - 26, 12, 1, '#d0c8ff'); } break;
        case 'shop': px(bx + 6, fy - 8, 22, 2, '#7a5a3a'); px(bx + 7, fy - 6, 2, 6, '#5a3a2a'); px(bx + 25, fy - 6, 2, 6, '#5a3a2a'); px(bx + 34, fy - 18, 12, 18, '#5a5a62'); px(bx + 36, fy - 16, 8, 3, '#8a8a92'); break;
        case 'med': px(bx + 8, fy - 6, 16, 4, '#e8e8ee'); px(bx + 8, fy - 2, 1, 2, '#7a7a82'); px(bx + 23, fy - 2, 1, 2, '#7a7a82'); px(bx + 34, fy - 22, 8, 8, '#e8e8ee'); px(bx + 37, fy - 21, 2, 6, '#d84040'); px(bx + 35, fy - 19, 6, 2, '#d84040'); break;
        case 'store': for (let n = 0; n < 4; n++) { const x = bx + 6 + n * 12; px(x, fy - 10, 10, 10, '#8a6a3a'); px(x, fy - 10, 10, 1, '#a88a5a'); px(x + 4, fy - 8, 2, 6, '#6a4a2a'); } break;
      }
    }
  }
  /* пиксельные постройки пустоши (за миром): основание — на земле при создании; воронки потом могут подмыть, это фон */
  function drawSite(px, hsh, s) {
    const X = s.x * 2, G = s.gy * 2;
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
    drawFar(c);
    for (const r of st.rooms) {
      const bx = r.x0 * 2, fy = (yT(r.f) + IH) * 2;
      if (!done(r)) continue;
      if (r.type === 'power' && !dark) { const b = (T0 >> 3) & 1; px(bx + 16, fy - 12, 4, 4, b ? '#fff8a0' : '#ffd040'); }
      if (r.type === 'food') for (let n = 0; n < 3; n++) { const x = bx + 7 + n * 16; for (let q = 0; q < 5; q++) { const hgt = 2 + ((q * 3 + n * 5 + (T0 >> 7)) % 4); px(x + q * 2, fy - 6 - hgt, 1, hgt, '#4ac84a'); } }
      if (r.type === 'water' && !dark) { const lv = 6 + ((T0 >> 4) % 4); px(bx + 9, fy - 1 - lv, 10, 1, '#9ad8ff'); }
      if (r.lvl > 1) for (let n = 0; n < r.lvl; n++) px(bx + RW * 2 - 8 - n * 4, yT(r.f) * 2 + 3, 2, 2, '#ffd040');   /* уровень — звёздочки-огоньки */
      if (r.upTo > r.lvl || r.armTo > r.arm || r.robot) { const p = r.robot ? r.robotP : r.upTo > r.lvl ? r.up : r.armP; px(bx + 4, yT(r.f) * 2 + 3, 30, 3, '#1a1218'); px(bx + 5, yT(r.f) * 2 + 4, Math.round(28 * p), 1, '#7ad860'); }
      if (dark) px(bx, yT(r.f) * 2, RW * 2, IH * 2, 'rgba(0,0,0,.35)');
    }
    /* люк: сорван — мигает красным */
    if (st.lid.broken && (T0 >> 4) & 1) px(st.wx * 2 - 2, st.surf * 2 - 2, 6, 2, '#ff4030');
    if (st.tower && st.tower.fixed && (T0 >> 5) & 1) px(st.tower.x * 2 + 2, (st.sites[0].gy - 33) * 2 - 10, 2, 2, '#ff3020');
    const lv = radLvl();
    for (const h of st.hot || []) { const X = Math.round((h.x - 4) * 2), G = groundYc(h.x) * 2, a = .35 + .25 * Math.sin(T0 / 20) * lv; c.fillStyle = 'rgba(90,220,60,' + (.4 + .4 * lv).toFixed(2) + ')'; c.fillRect(X, G - 2, 16, 2); c.fillRect(X + 2, G - 3, 12, 1); c.fillStyle = 'rgba(140,255,90,' + Math.max(0, a).toFixed(2) + ')'; for (let k = 0; k < 3; k++) c.fillRect(X + 3 + k * 5, G - 6 - ((T0 / 6 + k * 7) % 10), 1, 1); }
    for (const q of st.caches || []) { const X = Math.round(q.x * 2) - 4, G = q.gy * 2; px(X, G - 6, 9, 6, q.open ? '#4a3a2a' : '#7a5a3a'); px(X, G - 6, 9, 1, q.open ? '#2a1e16' : '#a07a4a'); px(X + 3, G - 5, 1, 5, '#5a3e26'); px(X + 6, G - 5, 1, 5, '#5a3e26'); if (!q.open && ((T0 >> 5) & 3) === 0) px(X + 4, G - 8, 1, 1, '#ffe08a'); }
    for (const a of st.arts || []) { const X = Math.round(a.x * 2), G = a.gy * 2, b = (T0 >> 3) & 1; px(X - 1, G - 5, 3, 3, ART[a.k].c); px(X - 2 - b, G - 4, 1, 1, ART[a.k].c); px(X + 2 + b, G - 4, 1, 1, ART[a.k].c); px(X, G - 7 - b, 1, 1, '#ffffff'); }
    for (const a of st.anoms || []) {
      const X = a.x * 2, G = a.gy * 2, live = a.cd <= 0, R = ANOM[a.k].r * 2;
      if (a.k === 'vortex') for (let k = 0; k < 16; k++) { const ang = T0 * (live ? .09 : .02) + k * .39, rr = 2 + (k % 5) * (R / 5); c.fillStyle = live ? 'rgba(180,170,220,.55)' : 'rgba(180,170,220,.18)'; c.fillRect(Math.round(X + Math.cos(ang) * rr), Math.round(G - 10 + Math.sin(ang) * rr * .45), 1, 1); }
      if (a.k === 'heat') for (let k = 0; k < 10; k++) { const yy = G - 2 - ((T0 * (live ? .6 : .2) + k * 9) % 22); c.fillStyle = live ? 'rgba(255,140,50,.6)' : 'rgba(255,140,50,.15)'; c.fillRect(Math.round(X - R + ((k * 7 + (T0 >> 4)) % (R * 2))), Math.round(yy), 1, 1); }
      if (a.k === 'spark') { c.fillStyle = live ? 'rgba(140,216,255,.7)' : 'rgba(140,216,255,.2)'; for (let k = 0; k < 6; k++) if (((T0 + k * 13) % 17) < 5) c.fillRect(Math.round(X - R + ((k * 11 + T0) % (R * 2))), G - 4 - (k % 4) * 3, 1, 2); if (a.zap > 0) { c.fillStyle = '#e8f8ff'; let x = X, y = G - 30; while (y < G) { const nx = x + ((Math.random() * 5) | 0) - 2; c.fillRect(Math.min(x, nx), y, Math.abs(nx - x) + 1, 3); x = nx; y += 3; } } }
    }
  }
  /* пиксельный круг: полосами по 2 точки */
  function disc(c, x, y, r) { r = Math.max(1, Math.round(r)); for (let dy = -r; dy <= r; dy += 2) { const w = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy))); c.fillRect(Math.round(x - w), Math.round(y + dy), w * 2, 2); } }
  /* далёкие взрывы: вспышка, огненный шар, столб дыма с шапкой; у больших — гриб */
  function drawFar(c) {
    for (const f of st.far || []) {
      const X = f.x * 2, G = f.y * 2, t = f.t, s = f.s;
      if (f.gun) { c.fillStyle = 'rgba(255,230,160,' + (1 - t / 14).toFixed(2) + ')'; disc(c, X, G, 3 + t * .4); continue; }
      if (t > 6) { const a = Math.max(0, .5 - t / 640), h = Math.min(70, t * .45) * s; c.fillStyle = 'rgba(78,70,66,' + a.toFixed(3) + ')'; c.fillRect(Math.round(X - 2 * s), Math.round(G - h), Math.max(2, Math.round(4 * s)), Math.round(h)); disc(c, X, G - h - 3 * s, (5 + Math.min(26, t * .11)) * s); c.fillStyle = 'rgba(110,98,90,' + (a * .8).toFixed(3) + ')'; disc(c, X - 3 * s, G - h - 6 * s, (3 + Math.min(16, t * .07)) * s); }
      if (t < 70) { c.fillStyle = 'rgba(255,' + Math.max(60, 170 - t * 2) + ',50,' + (.85 - t / 82).toFixed(2) + ')'; disc(c, X, G - 4 * s - t * .2 * s, (4 + t * .1) * s); }
      if (t < 10) { c.fillStyle = 'rgba(255,246,220,' + (.9 - t * .09).toFixed(2) + ')'; disc(c, X, G - 3 * s, (5 + t * 2) * s); }
    }
  }
  /* поверх всего: самолёты, снаряды с трассой, ракеты с дымом, план игрока */
  function drawFx(c, T0) {
    if (!on) return;
    const far = st._far, blink = (T0 >> 4) & 1;   /* недосягаемые отметки — красноватые, мигают */
    /* отметки: «копать» — жёлтая штриховка, «металл» — голубая заливка, недосягаемые — красные, мигают */
    for (const k in st.plan) {
      const i = +k, x = i % S.W, y = (i / S.W) | 0, X = x * 2, Y = y * 2, dig = st.plan[k] === 'd';
      if (far && far.has(i)) { c.fillStyle = blink ? 'rgba(255,90,70,.55)' : 'rgba(255,90,70,.22)'; c.fillRect(X, Y, 2, 2); continue; }
      if (dig) { c.fillStyle = 'rgba(255,200,80,.75)'; if (((x + y + (T0 >> 4)) & 3) === 0) c.fillRect(X, Y, 2, 2); else { c.fillStyle = 'rgba(255,200,80,.18)'; c.fillRect(X, Y, 2, 2); } }
      else { c.fillStyle = 'rgba(120,196,255,.5)'; c.fillRect(X, Y, 2, 2); c.fillStyle = 'rgba(220,240,255,.7)'; if (!st.plan[i - S.W]) c.fillRect(X, Y, 2, 1); }
    }
    for (const f of st.puffs || []) { const a = Math.max(0, .55 - f.t / 200); c.fillStyle = (f.d ? 'rgba(160,130,96,' : 'rgba(150,144,138,') + a.toFixed(3) + ')'; disc(c, f.x * 2, f.y * 2, 2 + f.t * .07); }
    for (const p of st.sparks || []) { const X = p.x * 2, Y = p.y * 2; c.fillStyle = p.t < 5 ? '#fff8d0' : '#ffb040'; for (let q = 0; q < 4; q++) { const a = p.s + q * 1.9; c.fillRect(Math.round(X + Math.cos(a) * p.t * .9), Math.round(Y - 1 + Math.sin(a) * p.t * .6 + p.t * p.t * .03), 1, 1); } }
    /* строящиеся комнаты: пунктир чертежа и полоска хода работ над ним */
    for (const r of st.rooms) {
      if (done(r)) continue;
      const x0 = (r.k > 0 ? r.x0 - 2 : r.x0) * 2, x1 = (r.x0 + RW) * 2, y0 = ceilY(r.f) * 2, y1 = (slabY(r.f) + 1) * 2, ph = (T0 >> 2) % 6, fit = r.state === 'fit';
      c.fillStyle = fit ? 'rgba(150,210,255,.07)' : 'rgba(255,214,120,.07)'; c.fillRect(x0, y0, x1 - x0, y1 - y0);   /* будущая комната — чуть подсвечена */
      c.fillStyle = fit ? 'rgba(150,210,255,.85)' : 'rgba(255,214,120,.8)';
      for (let x = x0 + ph; x < x1 - 2; x += 6) { c.fillRect(x, y0, 3, 1); c.fillRect(x, y1 - 1, 3, 1); }
      for (let y = y0 + ph; y < y1 - 2; y += 6) { c.fillRect(x0, y, 1, 3); c.fillRect(x1 - 1, y, 1, 3); }
      const p = prog(r), bw = 44, bx = Math.round((x0 + x1) / 2 - bw / 2), by = y0 + 4;
      c.fillStyle = 'rgba(20,14,24,.85)'; c.fillRect(bx - 1, by - 1, bw + 2, 5); c.fillStyle = fit ? '#7ac8ff' : '#e0b050'; c.fillRect(bx, by, Math.round(bw * p), 3);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(bx + Math.round(bw * .6), by, 1, 3);   /* граница: рытьё | пол и свод */
    }
    for (const s of st.shells || []) {
      const tr = s.tr; for (let q = 0; q + 1 < tr.length; q += 2) { c.fillStyle = s.k === 'rocket' ? 'rgba(255,170,80,' + (q / tr.length).toFixed(2) + ')' : 'rgba(255,220,140,' + (q / tr.length * .8).toFixed(2) + ')'; c.fillRect(Math.round(tr[q] * 2), Math.round(tr[q + 1] * 2), 1, 1); }
      const X = Math.round(s.x * 2), Y = Math.round(s.y * 2);
      if (s.k === 'rocket') { c.fillStyle = '#6a6e78'; c.fillRect(X - 2, Y - 2, 4, 4); c.fillStyle = (T0 >> 1) & 1 ? '#fff0a0' : '#ff8a30'; c.fillRect(Math.round(X - s.vx * 3) - 1, Math.round(Y - s.vy * 3) - 1, 3, 3); }
      else { c.fillStyle = '#fff4c0'; c.fillRect(X - 1, Y - 1, 2, 2); }
    }
    for (const p of st.planes || []) {
      const X = Math.round(p.x * 2), Y = Math.round(p.y * 2), d = p.vx > 0 ? 1 : -1, R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(d > 0 ? X + x : X - x - w, Y + y, w, h); };
      R(-16, 0, 30, 5, '#3a3e48'); R(14, 1, 4, 3, '#3a3e48'); R(18, 2, 1, 1, '#2a2e36'); R(-4, -1, 12, 1, '#4a4e58'); R(-6, 3, 18, 1, '#23262e');
      R(-18, -6, 5, 6, '#3a3e48'); R(-19, 2, 7, 1, '#2a2e36'); R(6, 1, 3, 2, '#6a7a8a');
      if ((T0 >> 4) & 1) R(-18, -7, 1, 1, '#ff4030');
      R(-20, 1, 2, 2, (T0 >> 1) & 1 ? '#ffb060' : '#ff7030');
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
    get on() { return on; }, get ver() { return ver; }, st, prog, TYPES, RES, ART, ANOM, GEAR, GEAR_COST, DEALS, UP_COST, ARM_COST, WELL_COST, ROBOT_COST, TOWER_COST, RW, WIN, inp, cb,
    start, stop, resume, exportState, step, think, npc, take, build, upgrade, armor, deepen, robot, raidNow, canBuild, autoAssign, setPost, dwellers, robots, mutants, wilds, staff, slots, cap, beds, days, year, radLvl, adult, floorOf, done, byId, roomAt,
    craft, sendOut, trade, sellArt, traderHere, useMed, useArt, hasShop, lvlName,
    drawBg, drawFg, drawFx, lights, mark, planCount
  };
})();
