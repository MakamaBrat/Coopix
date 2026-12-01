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
    ['shaft', 'rod', 'readwalk', 'read', 'pray', 'drink', 'learn'],
    ['rod'],
    []
  ];
  const st = { on: false, idx: 3, know: 0, over: false, won: false, t0: 0, gen: 1, peak: 0, born: 0 };
  let S = null;
  const cb = { change: null, over: null };
  const human = (e) => e && !e.z && !e.dying && !e.dead && e.name;
  const genOf = (e) => (e && e.gen) || 1;

  /* новая кампания: остров, 10 человек каменного века (пять пар разного возраста) */
  function start(sim) {
    S = sim || Sim;
    st.on = true; st.idx = 0; st.know = 0; st.over = false; st.won = false; st.t0 = S.frame || 0; st.gen = 1; st.peak = 10; st.born = 0;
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
    note('Начало прохождения: десять человек каменного века. Выжить вместе и дойти до Нового времени', true);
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
    const live = S.ents.filter(human).concat(typeof Flight !== 'undefined' ? Flight.aboard() : []);   /* экипаж в полёте жив */
    if (!live.length) { st.over = true; note('Род угас: не осталось ни одного человека', true); if (cb.over) cb.over(summary()); return; }
    if (live.length > st.peak) st.peak = live.length;
    let ad = 0, kids = 0, g = 1; for (const e of live) { if (e.age >= 16) { ad++; g = Math.max(g, genOf(e)); } else kids++; }
    st.gen = g;
    if (st.idx >= 3) return;
    let rate = .055 * ad + .015 * kids;
    if (typeof Houses !== 'undefined') for (const b of Houses.list) { if (!b.done || b.ruin) continue; rate += .35; for (const r of b.rooms) if (r.role === 'library') rate += .8; else if (r.role !== 'home') rate += .25; }
    st.know += rate;
    const L = LIST[st.idx];
    if (st.know >= L.need && g >= GEN_NEED[st.idx]) advance();
  }
  function advance() {
    st.idx++; st.know = 0;
    const L = LIST[st.idx];
    if (typeof Houses !== 'undefined') for (const b of Houses.list) if (b.tier != null && b.tier < L.tier) b.old = true;   /* старые дома постепенно перестраивают */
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
  function born(kid, mom, dad) { kid.gen = Math.max(genOf(mom), genOf(dad)) + 1; if (st.on) { st.born++; add(6); } }
  return {
    exportState: () => Object.assign({}, st), importState: (d) => { Object.assign(st, d || {}); S = Sim; },
    LIST, start, stop, tick, tier, ok, civicOK, swords, guns, add, goal, born, summary, years, genOf, cb,
    get on() { return st.on; }, get idx() { return st.idx; }, get over() { return st.over; }, get won() { return st.won; }, get gen() { return st.gen; }
  };
})();
