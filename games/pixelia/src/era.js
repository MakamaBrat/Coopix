'use strict';
/* ПИКСЕЛИЯ — кампания «От пещеры до города».
   Дают 10 человек каменного века; за 4 поколения их потомки доходят до Нового времени. Режим всегда «Реализм»
   (ничего из пустоты, голод и холод убивают); если умерли все — игра окончена.
   Эпоха меняется, когда набраны знания (их копят взрослые, дома, рождения, находки) И выросло новое поколение:
   во Древний мир ведут взрослые 2-го поколения, в Средневековье — 3-го, в Новое время — 4-го.
   Эпоха решает: какие дома строят (хижины → дома с черепицей → современные), во что одеваются (people.js),
   какое оружие делают (combat.js) и какими делами заняты (Life: Era.ok). В свободной игре Era.on = false и всё как было. */
const Era = (function () {
  const LIST = [
    { n: 'Каменный век', ic: 'flame', tier: 0, need: 260,
      d: 'Шкуры, дубины и копья, луки. Хижины из шкур и костей, жилища в камне, костры. Еду добывают охотой, рыбалкой с берега и сбором трав.',
      open: ['Хижины из шкур и пещеры', 'Охота, рыбалка, сбор трав', 'Копья, дубины, луки'] },
    { n: 'Древний мир', ic: 'sun', tier: 0, need: 520,
      d: 'Льняные туники, соломенные хижины. Появляются огороды, причалы и мечи.',
      open: ['Соломенные хижины', 'Огороды и посадка деревьев', 'Причалы и рыбалка с них', 'Мечи'] },
    { n: 'Средневековье', ic: 'home', tier: 1, need: 900,
      d: 'Дома в несколько этажей с черепицей, церкви, мастерские, таверны и библиотеки. Шахты к руде, крашеная одежда, латы на войне.',
      open: ['Дома с черепицей в 1–3 этажа', 'Церковь, мастерская, таверна, библиотека', 'Шахты к железу и нефти', 'Книги и учёба'] },
    { n: 'Новое время', ic: 'bolt', tier: 2, need: 0,
      d: 'Современные дома с большими окнами и солнечными панелями, ружья, громоотводы, современная одежда и праздники. Учёные строят летательные аппараты.',
      open: ['Современные дома', 'Ружья', 'Громоотводы', 'Современная одежда, школа, праздники', 'Махолёт, дирижабль, звездолёт'] }
  ];
  const GEN_NEED = [2, 3, 4];   /* чтобы перейти из эпохи i, нужен взрослый (16+) этого поколения */
  /* чего ещё нет в эпохе (дела Life.pick) */
  const BAN = [
    ['dock', 'dockwork', 'dockfish', 'garden', 'sow', 'planttree', 'shaft', 'rod', 'readwalk', 'read', 'pray', 'drink', 'trade', 'learn'],
    ['shaft', 'rod', 'readwalk', 'read', 'pray', 'drink'],   /* учиться (learn) можно уже в Древнем мире — в школе при доме */
    ['rod'],
    []
  ];
  const st = { on: false, idx: 3, know: 0, over: false, won: false, t0: 0, gen: 1, peak: 0, born: 0, done: {}, c: {}, calmD0: 0, ws: null, inW: false, wD: 0 };

  /* ---------- цели эпохи ----------
     По четыре на эпоху. p(c) — [сколько есть, сколько нужно] по снимку мира c (snap). Выполненная цель запоминается
     навсегда (st.done['эпоха:id'] = кадр), даже если потом условие пропадёт. Награда r: k — доля знаний до следующей
     эпохи, остальное — припасы в сундук самого большого общества. Все четыре — ещё +10% знаний.
     Цели не обязательны: эпоху по-прежнему меняют знания и поколение, цели только ускоряют путь и кормят род. */
  const yearDays = () => (typeof Sky !== 'undefined' && Sky.Y ? Sky.Y.slen * 4 : 12);
  const GOALS = [
    [ { id: 'roof', t: 'Крыша над головой', h: 'Все взрослые живут в своих жилищах', p: (c) => [c.housedAd, Math.max(1, c.adults)], r: { k: .15, wood: 8 } },
      { id: 'chest', t: 'Запас на зиму', h: 'Встретить зиму, когда в сундуке по 6 еды на каждого', when: (c) => c.winter, p: (c) => [Math.floor(c.food), c.n * 6], r: { k: .1, stone: 6 } },
      { id: 'winter', t: 'Пережить зиму', h: 'За всю зиму никто не умер от голода и холода', p: (c) => [c.winters, 1], r: { k: .2, food: 15 } },
      { id: 'wed', t: 'Первая свадьба', h: 'Двое поженятся', p: (c) => [c.wed ? 1 : 0, 1], r: { k: .1, food: 6 } } ],
    [ { id: 'harvest', t: 'Первые урожаи', h: 'Собрать 5 урожаев с огородов', p: (c) => [c.harvest, 5], r: { k: .15, food: 12 } },
      { id: 'dock', t: 'Свой причал', h: 'Достроить причал', p: (c) => [c.docks, 1], r: { k: .1, wood: 10 } },
      { id: 'gen3', t: 'Три поколения', h: 'Одновременно живут люди трёх поколений', p: (c) => [c.gens, 3], r: { k: .15, food: 8 } },
      { id: 'calm', t: 'Год без голода', h: 'Целый год подряд (в днях) никто не умер от голода и холода', p: (c) => [Math.min(c.calm, yearDays()), yearDays()], r: { k: .2, wood: 10, stone: 6 } } ],
    [ { id: 'temple', t: 'Храм и мастерская', h: 'Построить церковь и мастерскую', p: (c) => [(c.church ? 1 : 0) + (c.workshop ? 1 : 0), 2], r: { k: .15, bank: 20 } },
      { id: 'ore', t: 'До руды', h: 'Шахта дошла до залежи', p: (c) => [c.ore ? 1 : 0, 1], r: { k: .15, stone: 10 } },
      { id: 'nohuts', t: 'Прощайте, хижины', h: 'Разобрать все жилища прошлых эпох (домов не меньше двух)', p: (c) => c.houses >= 2 ? [c.houses - c.oldH, c.houses] : [0, 2], r: { k: .15, wood: 15 } },
      { id: 'town', t: 'Город', h: 'В роду 25 человек', p: (c) => [c.n, 25], r: { k: .15, food: 15 } } ],
    [ { id: 'rod', t: 'Громоотвод', h: 'Поставить громоотвод', p: (c) => [c.rods, 1], r: { bank: 20 } },
      { id: 'modern', t: 'Новый город', h: 'Все дома — нового времени (домов не меньше трёх)', p: (c) => c.houses >= 3 ? [c.modern, c.houses] : [0, 3], r: { bank: 30 } },
      { id: 'fly', t: 'В небо', h: 'Построить летательный аппарат', p: (c) => [c.fly ? 1 : 0, 1], r: { wood: 20, stone: 10 } },
      { id: 'big', t: 'Большой род', h: 'В роду 40 человек', p: (c) => [c.n, 40], r: { food: 30 } } ]
  ];
  const RW_RU = { wood: 'дерева', stone: 'камня', food: 'еды', bank: 'монет' };
  function rwText(r, idx) {
    const out = []; if (r.k && idx < 3) out.push('+' + Math.round(LIST[idx].need * r.k) + ' знаний');
    for (const k of ['food', 'wood', 'stone', 'bank']) if (r[k]) out.push('+' + r[k] + ' ' + RW_RU[k]);
    return out.join(', ');
  }
  function snap() {
    const live = S.ents.filter(human), ad = live.filter((e) => e.age >= 16), T = LIST[Math.min(st.idx, 3)].tier;
    const socs = typeof Town !== 'undefined' ? Town.socs.filter((s) => !s.barb) : [];
    let food = 0; for (const s of socs) food += s.food || 0;
    const HL = typeof Houses !== 'undefined' ? Houses.list.filter((b) => b.done && !b.ruin) : [], roles = new Set();
    for (const b of HL) if (!b.razb) for (const r of b.rooms) roles.add(r.role);
    const W = typeof Works !== 'undefined' ? Works : null;
    return {
      n: live.length, adults: ad.length, housedAd: typeof Town !== 'undefined' ? ad.filter((e) => Town.homeOf(e)).length : 0, food,
      gens: new Set(live.map(genOf)).size, wed: live.some((e) => e.mst === 2),
      docks: W ? W.docks.filter((o) => o.done).length : 0, ore: !!(W && W.mines.some((m) => m.found)), rods: W ? W.rods.length : 0,
      church: roles.has('church'), workshop: roles.has('workshop'),
      houses: HL.length, oldH: HL.filter((b) => b.tier != null && b.tier < T).length, modern: HL.filter((b) => b.tier === 2).length,
      fly: typeof Flight !== 'undefined' && Flight.crafts.some((c) => c.st !== 'build'),
      winter: typeof Sky !== 'undefined' && Sky.Y && Sky.Y.season === 3, harvest: st.c.harvest || 0, winters: st.c.winters || 0, calm: (typeof Sky !== 'undefined' ? Sky.day : 0) - st.calmD0
    };
  }
  function giveReward(r, idx) {
    if (r.k && idx < 3) st.know += LIST[idx].need * r.k;
    if (typeof Town === 'undefined') return;
    const sc = Town.socs.filter((s) => !s.barb).sort((a, b) => Town.members(b).length - Town.members(a).length)[0]; if (!sc) return;
    for (const k of ['food', 'wood', 'stone', 'bank']) if (r[k]) sc[k] = (sc[k] || 0) + r[k];
  }
  function goalsTick() {
    const G = GOALS[st.idx]; if (!G) return;
    let c = null, fresh = false;
    for (const g of G) {
      const key = st.idx + ':' + g.id; if (st.done[key]) continue;
      c = c || snap(); const [a, b] = g.p(c); if (a < b || (g.when && !g.when(c))) continue;
      st.done[key] = S.frame; giveReward(g.r, st.idx); fresh = true;
      note('Цель эпохи выполнена — «' + g.t + '». Награда: ' + rwText(g.r, st.idx), true);
      if (cb.goal) cb.goal(g, rwText(g.r, st.idx));
    }
    if (fresh && !st.done[st.idx + ':all'] && G.every((g) => st.done[st.idx + ':' + g.id])) {
      st.done[st.idx + ':all'] = S.frame; if (st.idx < 3) st.know += LIST[st.idx].need * .1;
      note('Все цели эпохи «' + LIST[st.idx].n + '» выполнены' + (st.idx < 3 ? ': ещё +' + Math.round(LIST[st.idx].need * .1) + ' знаний' : ''), true);
    }
  }
  /* для окна прохождения: цели эпохи i (по умолчанию — текущей) с прогрессом */
  function goals(i) {
    const idx = i == null ? st.idx : i, G = GOALS[idx]; if (!G || !st.on) return [];
    const c = idx === st.idx ? snap() : null;
    return G.map((g) => { const done = !!st.done[idx + ':' + g.id], pr = c ? g.p(c) : [0, 1]; return { t: g.t, h: g.h, done, cur: done ? pr[1] : Math.min(pr[0], pr[1]), need: pr[1], wait: !done && c && pr[0] >= pr[1] && g.when && !g.when(c), rw: rwText(g.r, idx) }; });
  }
  const goalsDone = (i) => (GOALS[i] || []).filter((g) => st.done[i + ':' + g.id]).length;
  /* события для целей: урожай (works.js), смерть (sim.js dieEnt) */
  function ev(k) { if (st.on && !st.over) st.c[k] = (st.c[k] || 0) + 1; }
  function died(e) {
    if (!st.on || !e || e.z || !e.name) return;
    if (e.dying === 'freeze' || /голод/.test(e.why || '')) { st.wD++; st.calmD0 = typeof Sky !== 'undefined' ? Sky.day : 0; }   /* голод и холод сбивают «год без голода» и «пережить зиму» */
  }
  /* зима: началась — счёт смертей с нуля; кончилась без смертей от голода и холода — +1 пережитая зима */
  function seasonTick() {
    if (typeof Sky === 'undefined' || !Sky.Y) return;
    const sea = Sky.Y.season;
    if (sea === 3 && st.ws !== 3) { st.wD = 0; st.inW = true; }
    if (sea !== 3 && st.ws === 3 && st.inW) { if (!st.wD) st.c.winters = (st.c.winters || 0) + 1; st.inW = false; }
    st.ws = sea;
  }
  let S = null;
  const cb = { change: null, over: null, goal: null };
  const human = (e) => e && !e.z && !e.dying && !e.dead && e.name;
  const genOf = (e) => (e && e.gen) || 1;

  /* новая кампания: остров, 10 человек каменного века (пять пар разного возраста) */
  function start(sim) {
    S = sim || Sim;
    st.on = true; st.idx = 0; st.know = 0; st.over = false; st.won = false; st.t0 = S.frame || 0; st.gen = 1; st.peak = 10; st.born = 0;
    st.done = {}; st.c = {}; st.calmD0 = typeof Sky !== 'undefined' ? Sky.day : 0; st.ws = null; st.inW = false; st.wD = 0;
    S.realism = true;
    const W = S.W, cx = W >> 1, ground = (x) => { for (let y = 6; y < S.H - 2; y++) { const t = S.A.type[y * W + x]; if (t !== E.AIR && KIND[t] !== K.GAS && !(t === E.LEAF || t === E.WOOD && S.A.aux[y * W + x] !== 0)) return KIND[t] === K.LIQUID ? -1 : y; } return -1; };
    let placed = 0;
    for (let k = 0; k < 40 && placed < 10; k++) {
      const x = Math.round(cx + (placed - 4.5) * 6 + (Math.random() - .5) * 4 + (k >= 10 ? (Math.random() - .5) * 60 : 0)), g = ground(x);
      if (g < 0) continue;
      S.spawnEnt(x, g - 1, false, People.randomForm(), null, { fem: placed % 2 === 1, age: 17 + Math.random() * 14 });
      const e = S.ents[S.ents.length - 1]; if (e) { e.gen = 1; e.stash = { food: 3, water: 3, wood: 2, stone: 0 }; }
      placed++;
    }
    note('Начало прохождения: десять человек каменного века. Выжить вместе и дойти до Нового времени');   /* только в летопись: окно кампании и так это говорит */
  }
  function stop() { st.on = false; st.idx = 3; st.over = false; }
  const tier = () => st.on ? LIST[st.idx].tier : 1;
  const ok = (task) => !st.on || BAN[st.idx].indexOf(task) < 0;
  const civicOK = () => !st.on || st.idx >= 2;
  const swords = () => !st.on || st.idx >= 1;
  const guns = () => !st.on || st.idx >= 3;
  function add(n) { if (st.on && !st.over) st.know += n; }
  function note(t, big) { if (typeof Town !== 'undefined' && Town.note) Town.note(t, null, !!big); }
  /* раз в секунду: знания, поколения, смена эпохи, конец игры */
  function tick(sim) {
    S = sim; if (!st.on || st.over || S.frame % 60) return;
    const live = S.ents.filter(human).concat(typeof Flight !== 'undefined' ? Flight.aboard() : [], typeof World !== 'undefined' ? World.aboard() : []);   /* экипаж в полёте жив */
    if (!live.length) { st.over = true; note('Род угас: не осталось ни одного человека', true); if (cb.over) cb.over(summary()); return; }
    if (live.length > st.peak) st.peak = live.length;
    let ad = 0, kids = 0, g = 1; for (const e of live) { if (e.age >= 16) { ad++; g = Math.max(g, genOf(e)); } else kids++; }
    st.gen = g;
    seasonTick(); goalsTick();
    if (st.idx >= 3) return;
    let rate = .055 * ad + .015 * kids;
    if (typeof Houses !== 'undefined') for (const b of Houses.list) { if (!b.done || b.ruin) continue; rate += .35; for (const r of b.rooms) if (r.role === 'library') rate += .8; else if (r.role !== 'home') rate += .25; }
    st.know += rate; st.rate = rate;
    const L = LIST[st.idx];
    if (st.know >= L.need && g >= GEN_NEED[st.idx]) advance();
  }
  function advance() {
    st.idx++; st.know = 0; st.calmD0 = typeof Sky !== 'undefined' ? Sky.day : 0;   /* «год без голода» считается в новой эпохе заново */
    const L = LIST[st.idx];
    /* старые постройки прошлой эпохи рушатся (брёвна — в сундук общины): люди строят дома нового времени */
    if (typeof Houses !== 'undefined') { let n = 0; for (const b of Houses.list.slice()) if (b.tier != null && b.tier < L.tier && !b.ruin) { const sc = typeof Town !== 'undefined' && Town.byId(b.soc), w = Houses.dismantle(b); if (sc) sc.wood = (sc.wood || 0) + w; n++; }
      if (n) note('Старые жилища рушатся (' + n + '): пора строить дома нового времени — брёвна от них сложены в сундук', true); }
    note('Наступила новая эпоха — ' + L.n + '. ' + L.d, true);
    if (st.idx >= 3) { st.won = true; note('Род дошёл до Нового времени за ' + st.gen + ' поколени' + (st.gen < 5 ? 'я' : 'й'), true); }
    if (cb.change) cb.change(L, st.idx);
  }
  function years() { return Math.floor(((S || Sim).frame - st.t0) / 1800); }
  function summary() { return { era: LIST[Math.min(st.idx, 3)].n, idx: st.idx, gen: st.gen, years: years(), peak: st.peak, born: st.born }; }
  /* что нужно до следующей эпохи (для окна кампании) */
  function goal() {
    if (st.idx >= 3) return null;
    const L = LIST[st.idx];
    return { know: Math.min(1, st.know / L.need), knowN: Math.floor(st.know), needN: L.need, gen: st.gen, genNeed: GEN_NEED[st.idx], next: LIST[st.idx + 1] };
  }
  /* сколько лет ждать (для окна кампании): возраст и годы идут одинаково (год = 30 с). Поколение — старший ребёнок нужного
     поколения дорастёт до 16; таких нет — сначала кто-то из прошлого поколения дорастёт до 18 и у него родится ребёнок (~1 год), потом тот вырастет.
     Знания — при нынешнем темпе (st.rate в секунду, год — 30 таких секунд) */
  function eta() {
    if (st.idx >= 3 || !S) return null;
    const need = GEN_NEED[st.idx], live = S.ents.filter(human), L = LIST[st.idx];
    let genY = 0, kid = null, par = null;
    if (st.gen < need) {
      for (const e of live) if (genOf(e) >= need && (!kid || e.age > kid.age)) kid = e;
      if (kid) genY = Math.max(0, 16 - kid.age);
      else { for (const e of live) if (genOf(e) >= need - 1 && (!par || e.age > par.age)) par = e; genY = (par ? Math.max(0, 18 - par.age) : 18) + 1 + 16; }
    }
    const knowY = st.know >= L.need ? 0 : st.rate > 0 ? (L.need - st.know) / st.rate / 30 : null;
    return { genY: Math.ceil(genY), knowY: knowY == null ? null : Math.ceil(knowY), kid: kid && { name: kid.name, age: Math.floor(kid.age) }, waitKid: st.gen < need && !kid, need };
  }
  function born(kid, mom, dad) { kid.gen = Math.max(genOf(mom), genOf(dad)) + 1; if (st.on) { st.born++; add(6); } }
  return {
    exportState: () => JSON.parse(JSON.stringify(st)),   /* глубокая копия: отмена не должна делить с миром отметки целей */
    importState: (d) => { Object.assign(st, d || {}); if (!st.done) st.done = {}; if (!st.c) st.c = {}; if (st.calmD0 == null) st.calmD0 = typeof Sky !== 'undefined' ? Sky.day : 0; S = Sim; },   /* старые сохранения — без целей */
    goals, goalsDone, ev, died,
    LIST, start, stop, tick, tier, ok, civicOK, swords, guns, add, goal, eta, born, summary, years, genOf, cb,
    get on() { return st.on; }, get idx() { return st.idx; }, get over() { return st.over; }, get won() { return st.won; }, get gen() { return st.gen; }
  };
})();
