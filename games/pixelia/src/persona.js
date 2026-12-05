'use strict';
/* ПИКСЕЛИЯ — характер и личная жизнь (persona.js).
   Черты характера (e.tr — 2–3 штуки) меняют всю жизнь человека:
     дела (Life: weigh — трудяга работает, лентяй отдыхает, любопытный исследует, заботливый нянчит и лечит),
     отношения (relK — добрый быстрее сходится, угрюмый медленнее; вспыльчивый чаще ссорится),
     любовь (флирт ветреного, верность верного, ревность ревнивого, свидания и серенады романтика),
     смелость (храбрый идёт на медведя и один, трусоватый бежит и с копьём), власть (честолюбивый бросает вызов главе),
     настроение (весельчак, угрюмый) и деньги (жадный не жертвует в казну).
   Взрослые из ниоткуда получают черты случайно. Дети до 14 лет копят детство (e.kl): ссоры и нежность родителей,
     игры, учёбу, голод, смерть родителя, измену в семье; в 14 характер складывается — часть черт от мамы и папы,
     часть от детства, с объяснением, откуда что (e.trWhy) — видно в карточке.
   Личная жизнь: признание (взаимно или отказ), свидание на закате (сидят рядом, сердечки), серенада под окном,
     ревность, разбитое сердце (тоскует, друзья приходят утешить). */
const Persona = (function () {
  let S = null;
  const DAY = 14400, rf = Math.random;
  const T = {
    kind: ['добрый', 'добрая', 'тепло относится к людям, быстрее сходится, редко ссорится'],
    hot: ['вспыльчивый', 'вспыльчивая', 'легко ссорится, в паре скандалит чаще'],
    cheer: ['весельчак', 'хохотушка', 'всегда в духе, тянется к компании'],
    gloom: ['угрюмый', 'угрюмая', 'настроение хуже, сходится медленно, любит побыть один'],
    work: ['трудяга', 'трудяга', 'работает больше, отдыхает меньше'],
    lazy: ['лентяй', 'лентяйка', 'работает меньше, отдыхает больше'],
    romantic: ['романтик', 'романтичная', 'влюбляется быстрее, зовёт на свидания, поёт серенады'],
    faithful: ['верный', 'верная', 'не изменяет; расставание переживает тяжело'],
    fickle: ['ветреный', 'ветреная', 'легко увлекается — флиртует и изменяет чаще'],
    jealous: ['ревнивый', 'ревнивая', 'ревнует пару к каждому, с кем та болтает'],
    brave: ['храбрый', 'храбрая', 'идёт на зверя и в одиночку'],
    timid: ['трусоватый', 'трусоватая', 'от опасности бежит, даже с оружием'],
    ambit: ['честолюбивый', 'честолюбивая', 'метит в главы, чаще бросает вызов'],
    curious: ['любопытный', 'любопытная', 'больше исследует и учится'],
    caring: ['заботливый', 'заботливая', 'нянчит детей, лечит, утешает'],
    greedy: ['жадный', 'жадная', 'не жертвует в казну, любит торговать']
  };
  const KEYS = Object.keys(T);
  const OPP = { cheer: 'gloom', gloom: 'cheer', work: 'lazy', lazy: 'work', faithful: 'fickle', fickle: 'faithful', brave: 'timid', timid: 'brave', kind: 'greedy', greedy: 'kind', hot: 'kind' };
  const alive = (o) => o && !o.dying && !o.dead && !o.z && o.name;
  const has = (e, k) => !!(e && e.tr && e.tr.indexOf(k) >= 0);
  const nm = (e, k) => T[k] ? T[k][e && e.fem ? 1 : 0] : k;
  const ga = (e, m, f) => e && e.fem ? f : m;
  const note = (t, e, big) => { if (typeof Town !== 'undefined' && Town.note) Town.note(t, e && e.soc != null ? Town.byId(e.soc) : null, !!big); };
  const plog = (e, t) => { if (typeof Life !== 'undefined' && Life.plog) Life.plog(e, t); };
  const emote = (e, k, t) => { if (typeof Life !== 'undefined') Life.emote(e, k, t || 70); };
  function addTrait(e, k, why) {
    if (!e.tr) e.tr = []; if (e.tr.length >= 3 || has(e, k) || (OPP[k] && has(e, OPP[k]))) return false;
    e.tr.push(k); (e.trWhy || (e.trWhy = {}))[k] = why || ''; return true;
  }
  /* взрослый без характера (появился в мире уже взрослым) — 2–3 черты случайно */
  function randomTraits(e) { e.tr = []; e.trWhy = {}; const n = 2 + (rf() < .45 ? 1 : 0); for (let g = 0; g < 30 && e.tr.length < n; g++) addTrait(e, KEYS[(rf() * KEYS.length) | 0], ga(e, 'таким пришёл', 'такой пришла') + ' в мир'); }
  /* характер в 14 лет: от родителей (по 40% за черту) и от детства */
  function form(e) {
    e.tr = []; e.trWhy = {};
    const kl = e.kl || {}, cand = [];
    const pars = typeof Life !== 'undefined' && Life.parentsOf ? Life.parentsOf(e) : [];
    for (const p of pars) if (p.tr) for (const k of p.tr) if (rf() < .4) cand.push([k, 'от ' + (p.fem ? 'мамы' : 'папы') + ' (' + p.name + ')', rf()]);
    const env = (k, w, why) => cand.push([k, why, rf() + w]);
    if ((kl.q || 0) >= 8) env(rf() < .6 ? 'hot' : 'gloom', 1, 'родители часто ссорились');
    if ((kl.l || 0) >= 10) env(['kind', 'romantic', 'faithful'][(rf() * 3) | 0], 1, 'рос' + ga(e, '', 'ла') + ' в любящей семье');
    if (kl.loss) env(rf() < .5 ? 'brave' : 'gloom', 1.2, 'рано ' + ga(e, 'потерял', 'потеряла') + ' ' + kl.loss);
    if (kl.cheat) env(rf() < .5 ? 'jealous' : 'fickle', 1, 'видел' + ga(e, '', 'а') + ' измену в семье');
    if ((kl.h || 0) >= 5) env(rf() < .5 ? 'greedy' : 'work', .8, 'голодное детство');
    if ((kl.p || 0) >= 15) env('cheer', .6, 'много играл' + ga(e, '', 'а') + ' с другими детьми');
    if ((kl.r || 0) >= 4) env('curious', .8, 'учил' + ga(e, 'ся', 'ась') + ' в библиотеке');
    if ((kl.c || 0) >= 6) env('caring', .6, 'нянчил' + ga(e, '', 'а') + ' младших');
    cand.sort((a, b) => b[2] - a[2]);
    for (const [k, why] of cand) addTrait(e, k, why);
    for (let g = 0; g < 30 && e.tr.length < 2; g++) addTrait(e, KEYS[(rf() * KEYS.length) | 0], 'сам' + ga(e, '', 'а') + ' по себе');
    const list = e.tr.map((k) => nm(e, k)).join(', '), whyEnv = e.tr.map((k) => e.trWhy[k]).filter((w) => w && !/^от |сам/.test(w));
    plog(e, 'Сложился характер: ' + list);
    note(e.name + ': сложился характер — ' + list + (whyEnv.length ? ' (' + whyEnv[0] + ')' : ''), e);
  }
  /* ---------- влияние на дела: множители весов выбора (Life.pick) ---------- */
  const WORK = new Set(['chop', 'quarry', 'shaft', 'house', 'repair', 'build', 'garden', 'sow', 'dockwork', 'dock', 'rod', 'razb', 'unmine', 'job', 'arm', 'game', 'hunt', 'fish', 'trade']);
  const REST = new Set(['rest', 'stars', 'wander', 'swim', 'exercise']), SOC = new Set(['chat', 'together', 'rps', 'tag', 'visit', 'drink']);
  const CURIO = new Set(['explore', 'readwalk', 'read', 'learn', 'gawk', 'study']), CARE = new Set(['carrykid', 'heal', 'bury', 'giveflower']);
  function weigh(e, opts) {
    if (!e.tr && !(e.heart > 0) && !e.depr) return;
    for (const o of opts) {
      const t = o[0]; let k = 1;
      if (WORK.has(t)) k *= (has(e, 'work') ? 1.6 : has(e, 'lazy') ? .55 : has(e, 'ambit') ? 1.15 : 1) * (e.depr ? .35 : 1);   /* в депрессии работать не хочется */
      if (REST.has(t)) k *= (has(e, 'work') ? .6 : has(e, 'lazy') ? 1.8 : has(e, 'gloom') ? 1.3 : 1) * (e.depr ? 1.8 : 1);
      if (SOC.has(t)) k *= (has(e, 'cheer') ? 1.4 : 1) * (has(e, 'kind') ? 1.2 : 1) * (has(e, 'gloom') ? .6 : 1) * (e.heart > 0 ? .4 : 1);
      if (CURIO.has(t)) k *= has(e, 'curious') ? 1.8 : 1;
      if (CARE.has(t)) k *= (has(e, 'caring') ? 1.8 : 1) * (has(e, 'kind') ? 1.3 : 1);
      if (t === 'together' && has(e, 'romantic')) k *= 1.6;
      if (t === 'trade' && has(e, 'greedy')) k *= 1.5;
      if (t === 'stars' && e.heart > 0) k *= 2.5;
      o[1] *= k;
    }
  }
  /* сближение в разговоре */
  const relK = (e) => (has(e, 'kind') ? 1.3 : 1) * (has(e, 'cheer') ? 1.15 : 1) * (has(e, 'gloom') ? .75 : 1);
  /* флирт на стороне: ветреный вдвое чаще, верный — никогда; романтик чуть чаще */
  const flirtK = (e) => has(e, 'faithful') ? 0 : (has(e, 'fickle') ? 2 : 1) * (has(e, 'romantic') ? 1.2 : 1);
  /* ссора в паре: вспыльчивый чаще, добрый реже */
  const fightK = (e) => (has(e, 'hot') ? 2.5 : 1) * (has(e, 'kind') ? .4 : 1);
  /* настроение: фон от характера и разбитое сердце */
  function mood(e, add) {
    if (has(e, 'cheer')) add(1, ga(e, 'весельчак', 'хохотушка')); if (has(e, 'gloom')) add(-1, 'угрюм' + ga(e, 'ый', 'ая'));
    if (e.heart > 0) add(-2.5, 'разбито сердце'); if (e.dateF && S && S.frame - e.dateF < DAY * .5) add(1.5, 'было свидание');
  }
  /* смелость перед зверем: 1 — драться, -1 — бежать, 0 — как решит обычная логика */
  const braveK = (e) => has(e, 'brave') ? 1 : has(e, 'timid') ? -1 : 0;
  /* разбитое сердце: тоскует около суток (верный — дольше), друзья приходят утешить */
  function heartbreak(e, why) { if (!alive(e)) return; e.heart = DAY * (has(e, 'faithful') ? 1.4 : has(e, 'fickle') ? .4 : .9); e.heartWhy = why; emote(e, 'drop', 200); plog(e, 'Разбито сердце: ' + why); }
  /* признание: тот, кого любят, отвечает — взаимно, если сам тянется (романтик — охотнее); иначе отказ и разбитое сердце */
  function confess(e, p) {
    const rp = p.rel[e.id] || 0, yes = rp >= 1.5 || (has(p, 'romantic') && rp >= .5) || (rp >= .8 && rf() < .5);
    if (yes) {
      e.mate = p.id; p.mate = e.id; e.mst = p.mst = 1; emote(e, 'heart', 200); emote(p, 'heart', 200);
      plog(e, ga(e, 'Признался', 'Призналась') + ' в любви: ' + p.name + ' — взаимно'); plog(p, 'Признание в любви: ' + e.name);
      note('Признание: ' + e.name + ' и ' + p.name + ' теперь вместе', e);
    } else {
      e.rel[p.id] = (e.rel[p.id] || 0) - .8; p.crush = null; emote(p, 'shake', 120);
      heartbreak(e, 'отказ: ' + p.name); note('Признание без ответа: ' + e.name + ' — отказ от ' + Life.nm(p, 'r'), e);
    }
    return yes;
  }
  /* ---------- события детства и семьи ---------- */
  function onDeath(v) {
    if (!S || !v || v.z) return;
    for (const k of S.ents) if (alive(k) && k.age < 14 && (k.par === v.id || k.par2 === v.id)) (k.kl || (k.kl = {})).loss = v.fem ? 'маму' : 'папу';
  }
  function onCaught(who, other, m) {
    if (!S) return;
    for (const k of S.ents) if (alive(k) && k.age < 14 && [who, m].some((p) => p && (k.par === p.id || k.par2 === p.id))) (k.kl || (k.kl = {})).cheat = 1;
    if (m && alive(m)) heartbreak(m, 'измена: ' + who.name);
  }
  /* ---------- раз в 2 с: детство, сложение характера, ревность, свидания, серенады, тоска и утешение ---------- */
  const free = (e) => alive(e) && !e.sleep && !e.fight && !e.room && e.carriedBy == null && e.heldBy == null && e.rideOn == null && ['wander', 'rest', 'chat', 'together', 'exercise', 'stars', 'readwalk', 'explore', 'idle', null, undefined].indexOf(e.task) >= 0;
  function child(k) {
    const kl = k.kl || (k.kl = {}), pars = Life.parentsOf ? Life.parentsOf(k).filter(alive) : [];
    if (pars.some((p) => p.task === 'quarrel' || p.task === 'sulk')) kl.q = (kl.q || 0) + 1;
    if (pars.length === 2 && pars[0].mate === pars[1].id && pars.some((p) => p.task === 'together' || p.hugT > 0 || p.dateWith != null)) kl.l = (kl.l || 0) + 1;
    if (['tag', 'play', 'rps'].indexOf(k.task) >= 0) kl.p = (kl.p || 0) + 1;
    if (k.task === 'learn') kl.r = (kl.r || 0) + 1;
    if (k.starve) kl.h = (kl.h || 0) + 1;
    if (k.task === 'carrykid') kl.c = (kl.c || 0) + 1;
  }
  function think() {
    const ppl = S.ents.filter(alive), tod = typeof Sky !== 'undefined' ? Sky.time : S.tod === undefined ? .4 : S.tod;   /* время прямо с неба: S.tod обновляет интерфейс */
    for (const e of ppl) {
      if (e.age < 14) { child(e); continue; }
      if (!e.tr) { if (e.kl || Life.parentsOf(e).length) form(e); else randomTraits(e); }
      if (e.heart > 0) {   /* тоска: сидит один, иногда утешают */
        if (free(e) && rf() < .25) { Life.start(e, 'sulk', 'Тоскует: ' + (e.heartWhy || 'разбито сердце'), 300 + ((rf() * 200) | 0)); }
        const fr = ppl.find((o) => o !== e && o.age >= 14 && (o.rel[e.id] || 0) >= 3 && free(o) && Math.abs(o.x - e.x) < 70 && (has(o, 'kind') || has(o, 'caring') || rf() < .3));
        if (fr && rf() < .3) { Life.start(fr, 'console', 'Утешает: ' + e.name, 600, e.x + (fr.x < e.x ? -1.5 : 1.5)); fr.cons = e.id; }
      }
    }
    /* утешение: дошёл — обнимает, тоска уходит быстрее, дружба крепче */
    for (const f of ppl) if (f.task === 'console' && f.phase === 'do' && f.cons != null) {
      const e = ppl.find((o) => o.id === f.cons); f.cons = null; if (!e) continue;
      f.hugT = e.hugT = 90; f.hugWith = e.id; e.hugWith = f.id; e.heart = Math.max(0, (e.heart || 0) - DAY * .35); e.rel[f.id] = (e.rel[f.id] || 0) + 1.5; f.rel[e.id] = (f.rel[e.id] || 0) + 1;
      emote(e, 'heart', 90); plog(e, ga(f, 'Утешил ', 'Утешила ') + f.name); f.tt = Math.min(f.tt, 100);
    }
    /* ревность: пара болтает с другим (другой пол), ревнивый видит — злится и дуется */
    for (const e of ppl) if (has(e, 'jealous') && e.mate != null && free(e) && S.frame - (e.jealF || -1e9) > DAY * .5) {
      const m = ppl.find((o) => o.id === e.mate); if (!m || m.task !== 'chat') continue;
      const o = ppl.find((q) => q.id === m.chatWith); if (!o || o.fem === m.fem || o.mate === m.id || Math.abs(e.x - m.x) > 40) continue;
      e.jealF = S.frame; e.rel[m.id] = (e.rel[m.id] || 0) - .5; e.rel[o.id] = (e.rel[o.id] || 0) - 1; emote(e, 'angry', 120);
      Life.start(e, 'sulk', 'Ревнует: ' + m.name, 260); plog(e, ga(e, 'Приревновал ', 'Приревновала ') + m.name);
    }
    /* лентяй или в депрессии почти не работает — пара копит недовольство (idleN: +1 за 2 с без дела, −2 за 2 с работы).
       За сутки без дела — ругает при всех (ссора); на третий раз (добрая — на четвёртый, верная — на пятый) уходит */
    for (const e of ppl) {
      if (e.age < 18 || e.mate == null || !(has(e, 'lazy') || e.depr)) { if (e.idleN) e.idleN = Math.max(0, e.idleN - 2); continue; }
      const m = ppl.find((o) => o.id === e.mate); if (!m || m.age < 18) continue;
      e.idleN = Math.max(0, (e.idleN || 0) + (WORK.has(e.task) ? -2 : e.sleep ? 0 : 1));
      if (e.idleN < 120 || !free(m) || e.fight || e.room) continue;
      e.idleN = 40; m.nag = (m.nag || 0) + 1; m.rel[e.id] = (m.rel[e.id] || 0) - 1.5;
      const why = e.depr ? 'в тоске и не хочет работать' : 'лентяй и не хочет работать', lim = has(m, 'faithful') ? 5 : has(m, 'kind') ? 4 : 3;
      if (m.nag < lim) {
        Life.start(m, 'quarrel', 'Ругает за безделье: ' + e.name, 220); Life.start(e, 'quarrel', ga(e, 'Оправдывается', 'Оправдывается') + ': ' + m.name, 220); m.qw = e.id; e.qw = m.id;
        emote(m, 'angry', 140); emote(e, 'drop', 140); plog(m, 'Ругал' + ga(m, '', 'а') + ' ' + Life.nm(e, 'v') + ' за безделье'); plog(e, 'Пара недовольна: ' + why);
        if (m.nag === lim - 1) note(m.name + ' на пределе: ' + e.name + ' ' + why, m);
      } else {
        const wed = m.mst === 2; e.mate = m.mate = null; e.mst = m.mst = 0; e.engaged = m.engaged = false; m.nag = 0; e.idleN = 0; e.qw = m.qw = null;
        emote(m, 'shake', 160); heartbreak(e, ga(m, 'ушёл', 'ушла') + ' ' + m.name);
        Life.start(m, 'wander', ga(m, 'Ушёл', 'Ушла') + ' от пары', 400);
        plog(m, ga(m, 'Ушёл', 'Ушла') + ': ' + e.name + ' ' + why); plog(e, 'Бросил' + ga(m, '', 'а') + ' ' + Life.nm(m, 'v') + ': ' + why);
        note('Расставание: ' + m.name + ga(m, ' бросил ', ' бросила ') + (wed ? ga(e, 'мужа', 'жену') : ga(e, 'парня', 'девушку')) + ' — ' + e.name + ' ' + why, m, true);
      }
    }
    /* свидание на закате: пара уходит на возвышенность рядом и сидит бок о бок */
    if (tod > .63 && tod < .72) for (const e of ppl) {
      const m = e.mate != null && ppl.find((o) => o.id === e.mate); if (!m || e.id > m.id || e.age < 16 || !free(e) || !free(m) || Math.abs(e.x - m.x) > 90) continue;
      if (S.frame - (e.dateF || -1e9) < DAY * .8 || rf() > (has(e, 'romantic') || has(m, 'romantic') ? .5 : .2)) continue;
      const x = viewSpot((e.x + m.x) / 2);
      for (const [a, b, dx] of [[e, m, -1.3], [m, e, 1.3]]) { Life.start(a, 'rest', 'Свидание на закате: ' + b.name, 700, x + dx); a.restSit = true; a.dur = 520; a.dateWith = b.id; a.dateF = S.frame; }
      if (!e.dated || !e.dated[m.id]) { (e.dated || (e.dated = {}))[m.id] = 1; note('Первое свидание: ' + e.name + ' и ' + m.name + ' встретили закат вместе', e); }
      plog(e, 'Свидание на закате: ' + m.name); plog(m, 'Свидание на закате: ' + e.name);
    }
    for (const e of ppl) if (e.dateWith != null) {   /* на свидании: сердечки, сближение; кончилось — забыли */
      if (e.task !== 'rest') { e.dateWith = null; continue; }
      const m = ppl.find((o) => o.id === e.dateWith); if (!m) { e.dateWith = null; continue; }
      if (e.phase === 'do') { e.dir = m.x > e.x ? 1 : -1; if (rf() < .35) emote(e, 'heart', 60); e.rel[m.id] = (e.rel[m.id] || 0) + .12; }
    }
    /* серенада: в начале ночи романтик (или влюблённый без пары) поёт под окном любимого человека */
    if (tod > .78 && tod < .845) for (const e of ppl) {
      if (e.age < 16 || !free(e) || S.frame - (e.serF || -1e9) < DAY * 1.5) continue;
      const tg = ppl.find((o) => o.id === (e.mate != null && e.mst === 1 ? e.mate : e.crush != null && e.mate == null ? e.crush : -1));
      if (!tg || rf() > (has(e, 'romantic') ? .5 : .1)) continue;
      const hm = typeof Town !== 'undefined' && Town.homeOf(tg); if (!hm) continue;
      const hx = hm.b.x0 + hm.b.w / 2 + (rf() < .5 ? -1 : 1) * (hm.b.w / 2 + 3);
      Life.start(e, 'serenade', 'Поёт серенаду: ' + tg.name, 900, hx); e.dur = 360; e.serTo = tg.id; e.serF = S.frame;
    }
    for (const e of ppl) if (e.task === 'serenade' && e.phase === 'do' && e.serTo != null) {
      const tg = ppl.find((o) => o.id === e.serTo); if (!tg) { e.serTo = null; continue; }
      if (rf() < .6) emote(e, 'note', 50); if (S.sfx && rf() < .25) S.sfx('note', .25);
      if (e.tt < 40) { tg.rel[e.id] = (tg.rel[e.id] || 0) + (has(tg, 'romantic') ? 2 : 1); e.serTo = null; plog(e, ga(e, 'Пел', 'Пела') + ' серенаду: ' + tg.name); plog(tg, 'Под окном пели серенаду: ' + e.name); note('Серенада: ' + e.name + ' пел' + ga(e, '', 'а') + ' под окнами ' + (tg.fem ? 'возлюбленной' : 'возлюбленного') + ' — ' + tg.name, e); }
    }
  }
  /* место для свидания: самая высокая земля в 40 клетках (оттуда виден закат) */
  function viewSpot(x0) {
    const W = S.W, A = S.A; let best = x0, by = 1e9;
    for (let dx = -40; dx <= 40; dx += 2) { const x = Math.round(x0 + dx); if (x < 6 || x >= W - 6) continue; let g = 3; while (g < S.H - 2 && (A.type[g * W + x] === E.AIR || A.type[g * W + x] === E.LEAF)) g++; if (KIND[A.type[g * W + x]] === K.LIQUID) continue; const v = g + Math.abs(dx) * .08; if (v < by) { by = v; best = x + .5; } }
    return best;
  }
  function step(sim) { S = sim; if (typeof Life === 'undefined') return; if (S.frame % 120 === 77) think(); if (S.frame % 30 === 7) for (const e of S.ents) if (e.heart > 0) e.heart = Math.max(0, e.heart - 30); }
  /* для карточки: черты с пояснением и откуда они, сердце */
  function card(e) {
    const out = { traits: [], why: [], heart: null };
    if (e.tr) for (const k of e.tr) { out.traits.push(nm(e, k)); out.why.push(nm(e, k) + ' — ' + T[k][2] + (e.trWhy && e.trWhy[k] ? ' (' + e.trWhy[k] + ')' : '')); }
    else if (e.age < 14) out.traits.push('ещё складывается');
    if (e.heart > 0) out.heart = 'разбито сердце — ' + (e.heartWhy || '');
    else if (e.crush != null && typeof Life !== 'undefined') { const c = Life.byId(e.crush); if (c && alive(c)) out.heart = 'тайно ' + ga(e, 'влюблён', 'влюблена') + ': ' + c.name; }
    return out;
  }
  return { T, has, weigh, relK, flirtK, fightK, mood, braveK, heartbreak, confess, onDeath, onCaught, step, card, nm, set sim(v) { S = v; } };
})();
