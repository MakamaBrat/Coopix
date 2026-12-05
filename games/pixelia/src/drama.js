'use strict';
/* ПИКСЕЛИЯ — сцены из жизни обществ (drama.js): борьба за власть и громкие ссоры, которые видно глазами, а не только в летописи.
   Сход: претендент бросает вызов главе (или глава умер) — жители собираются у середины деревни, двое кандидатов
     по очереди говорят речи, потом каждый встаёт за того, кого поддерживает (две толпы по бокам), считают — победитель глава.
     Проигравший претендент с друзьями иногда уходит и основывает своё общество (раскол).
   Поединок (каменный век и Древний мир; в песочнице — иногда): вызов решают кулаками в кругу зрителей.
   Дань: сильное общество шлёт посла к слабому соседу; глава слабого выходит к послу и платит (еда, дерево, монеты)
     или отказывается — обида, а бывает и война.
   Соперники: двое влюблены в одного — ссорятся при всех, бывает драка; тот, из-за кого спор, выбирает.
   Месть: родня павшего в бою запоминает убийцу и при встрече вызывает его на бой (иногда насмерть).
   Участники сцены получают дело 'scene' (Life.start): идут на место, стоят, смотрят на говорящего; сцена держит им дело,
   пока идёт, и отпускает в конце. Только днём; ночью, при пожаре, нападении — люди уходят сами, сцена доигрывает без них. */
const Drama = (function () {
  let S = null, nextId = 1;
  const list = [], DAY = 14400, rf = Math.random, sgn = (v) => v < 0 ? -1 : 1;
  const alive = (o) => o && !o.dying && !o.dead && !o.z && o.name;
  const daytime = () => { const t = typeof Sky !== 'undefined' ? Sky.time : .4; return t > .27 && t < .66; };
  const busy = (e) => list.some((sc) => sc.ppl.indexOf(e.id) >= 0);
  const free = (e) => alive(e) && !e.sleep && !e.fight && !e.preg && e.task !== 'beast' && e.task !== 'flee' && e.carriedBy == null && e.heldBy == null && e.rideOn == null && !e.room && !busy(e);
  const ga = (e, m, f) => e && e.fem ? f : m;
  const note = (t, s) => { if (typeof Town !== 'undefined' && Town.note) Town.note(t, s || null, true); };
  const emote = (e, k, t) => { if (typeof Life !== 'undefined') Life.emote(e, k, t || 70); };
  function take(sc, e, txt, x, tt) { if (!alive(e)) return; Life.start(e, 'scene', txt, tt || 900, Math.max(4, Math.min(S.W - 5, x))); e.dur = 99999; if (sc.ppl.indexOf(e.id) < 0) sc.ppl.push(e.id); }
  function hold(e, txt, face) { if (!alive(e) || e.task !== 'scene') return false; e.tt = Math.max(e.tt, 30); if (txt) e.txt = txt; if (face != null && e.phase === 'do') { const d = face - e.x; if (Math.abs(d) > .5) e.dir = sgn(d); } return true; }
  function release(sc) { for (const id of sc.ppl) { const e = Life.byId(id); if (e && e.task === 'scene') e.tt = 1; } sc.ppl.length = 0; }
  const P = (id) => { const e = Life.byId(id); return alive(e) ? e : null; };
  const adults = (s) => Town.members(s).filter((e) => e.age >= 16);

  /* ---------- сход и поединок за власть ---------- */
  /* сколько человек поддерживает кандидата: симпатия, обаяние, немного случая; действующему главе — привычка (+0,5) */
  const pull = (v, c, s) => (v.rel[c.id] || 0) + (c.cha || .5) * 2 + (s.leader === c.id ? .5 : 0) + (rf() - .5) * 1.5;
  function startPower(s, A, B, why) {
    const duel = why === 'challenge' && ((typeof Era !== 'undefined' && Era.on) ? Era.idx <= 1 : rf() < .35);
    const sc = { id: nextId++, k: duel ? 'duel' : 'vote', why, soc: s.id, A: A.id, B: B.id, x0: Town.center(s), ph: 'gather', t: 0, ppl: [], votes: {} };
    if (!isFinite(sc.x0)) sc.x0 = (A.x + B.x) / 2;
    s.dramaF = S.frame; list.push(sc);
    take(sc, A, duel ? 'Вышел на поединок' : 'Идёт на сход', sc.x0 - (duel ? 3 : 5)); take(sc, B, duel ? 'Принял вызов' : 'Идёт на сход', sc.x0 + (duel ? 3 : 5));
    for (const e of Town.members(s)) if (e !== A && e !== B && e.age >= 12 && free(e) && Math.abs(e.x - sc.x0) < 160) { const side = rf() < .5 ? -1 : 1; take(sc, e, duel ? 'Бежит смотреть поединок' : 'Идёт на сход', sc.x0 + side * (8 + rf() * 9)); }
    if (why === 'challenge') note(duel ? 'Поединок за власть в «' + s.name + '»: ' + A.name + ga(A, ' вызвал ', ' вызвала ') + 'главу ' + Life.nm(B, 'v') : 'Сход в «' + s.name + '»: ' + A.name + ga(A, ' бросил ', ' бросила ') + 'вызов главе ' + Life.nm(B, 'd'), s);
    else note('Не стало главы «' + s.name + '» — сход выбирает нового: ' + A.name + ' или ' + B.name, s);
    return sc;
  }
  function powerStep(sc, s) {
    const A = P(sc.A), B = P(sc.B); sc.t++;
    if (!A || !B) return finish(sc);   /* кандидат погиб или пропал — сход расходится */
    if (sc.ph === 'gather') {
      for (const id of sc.ppl) { const e = P(id); if (e) hold(e, null, e === A ? B.x : e === B ? A.x : sc.x0); }
      const here = sc.ppl.filter((id) => { const e = P(id); return e && e.task === 'scene' && e.phase === 'do'; }).length;
      if ((here >= sc.ppl.length * .7 && A.phase === 'do' && B.phase === 'do') || sc.t > 700) { sc.ph = sc.k === 'duel' ? 'fight' : 'speech'; sc.t = 0;
        if (sc.k === 'duel' && typeof Combat !== 'undefined') { Combat.start(A, B, false); Combat.start(B, A, false); A.fight.t = B.id; B.fight.t = A.id; } }
      return;
    }
    if (sc.ph === 'speech') {   /* по очереди говорят, остальные смотрят на говорящего */
      const sp = sc.t < 200 ? A : B, other = sp === A ? B : A;
      hold(sp, 'Говорит речь', sc.x0); hold(other, 'Слушает соперника', sp.x); if (sc.t % 55 === 1) emote(sp, sc.t % 110 === 1 ? 'note' : 'talk', 50);
      for (const id of sc.ppl) { const e = P(id); if (e && e !== A && e !== B) { hold(e, 'Слушает речь: ' + sp.name, sp.x); if (rf() < .002) emote(e, rf() < .5 ? 'note' : 'angry', 50); } }
      if (sc.t > 400) { sc.ph = 'vote'; sc.t = 0; let na = 0, nb = 0;
        for (const id of sc.ppl) { const e = P(id); if (!e || e === A || e === B || e.task !== 'scene' || e.age < 16) continue;
          const toA = pull(e, A, s) >= pull(e, B, s); sc.votes[e.id] = toA ? 'A' : 'B'; const k = toA ? na++ : nb++, side = toA ? -1 : 1;
          e.goal = sc.x0 + side * (9 + (k % 5) * 1.8 + Math.floor(k / 5) * .9); e.phase = 'go'; e.txt = 'Встаёт за: ' + (toA ? A.name : B.name); } }
      return;
    }
    if (sc.ph === 'vote') {   /* расходятся по сторонам — видно, за кем больше */
      for (const id of sc.ppl) { const e = P(id); if (!e) continue; if (e === A || e === B) { hold(e, 'Ждёт, кто за кого', sc.x0); continue; } if (e.task !== 'scene') continue; e.tt = Math.max(e.tt, 30); if (e.phase === 'do') { const d = sc.x0 - e.x; if (Math.abs(d) > .5) e.dir = sgn(d); } if (sc.t === 120 && sc.votes[e.id]) emote(e, 'heart', 40); }
      if (sc.t > 260) { const na = Object.values(sc.votes).filter((v) => v === 'A').length, nb = Object.values(sc.votes).filter((v) => v === 'B').length; result(sc, s, na > nb ? A : nb > na ? B : (s.leader === B.id ? B : A), na > nb ? B : nb > na ? A : (s.leader === B.id ? A : B), na + ' — ' + nb); }
      return;
    }
    if (sc.ph === 'fight') {   /* кулачный бой в кругу; кто первый выдохся (Combat снимает бой при здоровье < 40) — проиграл */
      for (const id of sc.ppl) { const e = P(id); if (e && e !== A && e !== B) { hold(e, 'Смотрит поединок', (A.x + B.x) / 2); if (rf() < .004) emote(e, rf() < .5 ? 'alert' : 'note', 40); } }
      const outA = !A.fight || A.hp < 42, outB = !B.fight || B.hp < 42;
      if (outA || outB || sc.t > 1200) { if (A.fight) A.fight = null; if (B.fight) B.fight = null; if (A.task === 'fight') A.tt = 1; if (B.task === 'fight') B.tt = 1; const win = A.ko > 0 && !(B.ko > 0) ? B : B.ko > 0 && !(A.ko > 0) ? A : outA && !outB ? B : outB && !outA ? A : A.hp >= B.hp ? A : B;   /* нокдаун решает */ result(sc, s, win, win === A ? B : A, null); }
      return;
    }
    if (sc.ph === 'done') { for (const id of sc.ppl) { const e = P(id); if (e) hold(e); } if (sc.t > 160) finish(sc); }
  }
  function result(sc, s, win, lose, count) {
    sc.ph = 'done'; sc.t = 0;
    const was = s.leader; s.leader = win.id;
    emote(win, 'stars', 160); emote(lose, 'drop', 160);
    for (const id of sc.ppl) { const e = P(id); if (e && e !== win && e !== lose) emote(e, sc.votes[e.id] && ((sc.votes[e.id] === 'A') === (win.id === sc.A)) ? 'heart' : 'note', 80); }
    lose.rel[win.id] = (lose.rel[win.id] || 0) - 2; win.rel[lose.id] = (win.rel[lose.id] || 0) - .5;
    const head = sc.k === 'duel' ? 'Поединок в «' + s.name + '»: победа за ' + Life.nm(win, 't') + ', ' + lose.name + ga(lose, ' повержен', ' повержена') : 'Сход в «' + s.name + '» (' + count + '): ';
    if (sc.k === 'duel') note(head + '. ' + win.name + (was === win.id ? ga(win, ' остаётся главой', ' остаётся главой') : ga(win, ' — новый глава', ' — новый глава')), s);
    else note(head + (was === win.id ? 'глава ' + win.name + ga(win, ' остался', ' осталась') : 'новый глава — ' + win.name), s);
    /* проигравший претендент с теми, кто был за него, иногда уходит основать своё общество */
    if (lose.id === sc.A && sc.why === 'challenge') {
      const fans = Town.members(s).filter((e) => e !== lose && e !== win && (sc.votes[e.id] === 'A' || (sc.k === 'duel' && (e.rel[lose.id] || 0) > (e.rel[win.id] || 0) + 1)));
      if (fans.length >= 2 && fans.length <= Town.members(s).length - 3 && (lose.rel[win.id] || 0) < -1 && rf() < .4 && Town.secede) {
        const group = [lose].concat(fans); for (const kid of Town.members(s)) if (kid.age < 16 && group.some((g) => g.id === kid.par)) group.push(kid);
        release(sc); Town.secede(s, group);
      }
    }
  }
  function finish(sc) { release(sc); const k = list.indexOf(sc); if (k >= 0) list.splice(k, 1); }
  /* смерть главы: если взрослых хватает и сейчас день — выбирают на сходе (Town спрашивает, пока сход идёт) */
  function succession(s) {
    S = S || Sim;
    if (list.some((sc) => sc.soc === s.id && (sc.k === 'vote' || sc.k === 'duel'))) return true;
    const ad = adults(s).filter((e) => e.age >= 18 && free(e)); if (ad.length < 4 || !daytime()) return false;
    const score = (e) => (e.cha || .5) * 3 + Math.min(1.5, (e.age - 18) / 30) + ad.reduce((t, o) => t + (o === e ? 0 : Math.max(-3, Math.min(5, o.rel[e.id] || 0))), 0) * .15;
    ad.sort((a, b) => score(b) - score(a));
    startPower(s, ad[0], ad[1], 'death'); return true;
  }

  /* ---------- дань ---------- */
  const power = (s) => { const m = adults(s).filter((e) => e.age < 62); return m.length + m.filter((e) => e.weapon).length * .5; };
  function tributeStart(a, b) {
    const env = adults(a).filter((e) => e.age < 55 && e.id !== a.leader && free(e)).sort((x, y) => (y.cha || 0) - (x.cha || 0))[0]; if (!env) return;
    const sc = { id: nextId++, k: 'tribute', soc: a.id, soc2: b.id, env: env.id, ph: 'go', t: 0, ppl: [] };
    list.push(sc); a.dramaF = S.frame; (a.tribT || (a.tribT = {}))[b.id] = S.frame;
    take(sc, env, 'Идёт послом в «' + b.name + '» — требовать дань', Town.center(b), 3000); env.hold = { k: 'flag' }; env.holdT = 3000;
    note('«' + a.name + '» отправило ' + env.name + ' послом в «' + b.name + '»: требует дань', a);
  }
  function tributeStep(sc) {
    const a = Town.byId(sc.soc), b = Town.byId(sc.soc2), env = P(sc.env); sc.t++;
    if (!a || !b || !env || (a.war && a.war[b.id])) return finish(sc);
    if (sc.ph === 'go') { hold(env); if (env.phase === 'do' || Math.abs(env.x - Town.center(b)) < 4) { sc.ph = 'meet'; sc.t = 0; const L = P(b.leader); if (L && free(L)) { take(sc, L, 'Принимает посла «' + a.name + '»', env.x + (L.x < env.x ? -3 : 3)); sc.L = L.id; } } else if (sc.t > 3000) finish(sc); return; }
    const L = P(sc.L);
    if (sc.ph === 'meet') {
      hold(env, 'Требует дань для «' + a.name + '»', L ? L.x : env.x); if (L) hold(L, 'Слушает посла', env.x);
      if (sc.t % 60 === 1) emote(sc.t % 120 === 1 || !L ? env : L, 'talk', 50);
      if (sc.t > 300 || (!L && sc.t > 120)) {
        const ratio = power(a) / Math.max(1, power(b)), rel = a.rel[b.id] || 0, pay = rf() < Math.max(.1, Math.min(.85, .3 + (ratio - 1.6) * .3 + rel * .05));
        if (pay) {
          const g = {}; for (const k of ['food', 'wood', 'bank']) { const n = Math.floor((b[k] || 0) * .25); if (n > 0) { b[k] -= n; a[k] = (a[k] || 0) + n; g[k] = n; } }
          a.rel[b.id] = b.rel[a.id] = rel - 1;
          note('«' + b.name + '» платит дань «' + a.name + '»: ' + (Object.entries(g).map(([k, n]) => ({ food: 'еда ', wood: 'дерево ', bank: 'монеты ' })[k] + n).join(', ') || 'нечем, только поклон'), b);
          emote(env, 'stars', 100); if (L) emote(L, 'drop', 100);
        } else {
          const nr = rel - 2.5; a.rel[b.id] = b.rel[a.id] = nr;
          if (L) emote(L, 'angry', 100); emote(env, 'angry', 80);
          if ((nr < -4 || rf() < .35) && Town.declareWar) { Town.declareWar(a, b); note('«' + b.name + '» отказалось платить дань — «' + a.name + '» идёт брать её силой. Война!', a); }
          else note('«' + b.name + '» отказалось платить дань «' + a.name + '». Посол ушёл ни с чем', b);
        }
        sc.ph = 'back'; sc.t = 0; if (L && L.task === 'scene') L.tt = 1;
        env.goal = Town.center(a); env.phase = 'go'; env.txt = 'Возвращается домой в «' + a.name + '»'; env.tt = 3000;
      }
      return;
    }
    if (sc.ph === 'back') { hold(env); if (env.phase === 'do' || sc.t > 3000) { env.hold = null; finish(sc); } }
  }

  /* ---------- соперники в любви ---------- */
  function rivalStart(X, A, B) {
    const mx = (A.x + B.x) / 2, sc = { id: nextId++, k: 'rival', X: X.id, A: A.id, B: B.id, ph: 'meet', t: 0, ppl: [], x0: mx };
    list.push(sc); X.rivalF = S.frame;
    take(sc, A, 'Идёт выяснять отношения: ' + B.name, mx - 3); take(sc, B, 'Идёт выяснять отношения: ' + A.name, mx + 3); take(sc, X, 'Спешит к соперникам', mx + (rf() < .5 ? -7 : 7));
  }
  function rivalStep(sc) {
    const X = P(sc.X), A = P(sc.A), B = P(sc.B); sc.t++;
    if (!X || !A || !B) return finish(sc);
    if (sc.ph === 'meet') { hold(A, null, B.x); hold(B, null, A.x); hold(X, null, sc.x0); if ((A.phase === 'do' && B.phase === 'do') || sc.t > 900) { sc.ph = 'argue'; sc.t = 0; } return; }
    if (sc.ph === 'argue') {
      hold(A, 'Ссорится с соперником: ' + B.name, B.x); hold(B, 'Ссорится с соперником: ' + A.name, A.x); hold(X, 'Смотрит, как ссорятся из-за ' + ga(X, 'него', 'неё'), sc.x0);
      if (sc.t % 45 === 1) emote(sc.t % 90 === 1 ? A : B, 'angry', 45);
      if (sc.t > 270) { sc.t = 0; if (rf() < .5 && typeof Combat !== 'undefined' && A.age >= 16 && B.age >= 16) { sc.ph = 'fight'; Combat.start(A, B, false); Combat.start(B, A, false); A.fight.t = B.id; B.fight.t = A.id; } else sc.ph = 'choose'; }
      return;
    }
    if (sc.ph === 'fight') { hold(X, 'Смотрит на драку', (A.x + B.x) / 2); const oA = !A.fight || A.hp < 45, oB = !B.fight || B.hp < 45; if (oA || oB || sc.t > 900) { if (A.fight) A.fight = null; if (B.fight) B.fight = null; sc.won = oB && !oA ? A.id : oA && !oB ? B.id : null; sc.ph = 'choose'; sc.t = 0; } return; }
    if (sc.ph === 'choose') {
      const sa = (X.rel[A.id] || 0) + (X.mate === A.id ? 1.5 : 0) + (sc.won === A.id ? .8 : 0) + rf(), sb = (X.rel[B.id] || 0) + (X.mate === B.id ? 1.5 : 0) + (sc.won === B.id ? .8 : 0) + rf();
      const pick = sa >= sb ? A : B, lose = pick === A ? B : A;
      emote(X, 'heart', 140); emote(pick, 'heart', 140); emote(lose, 'drop', 140);
      X.rel[pick.id] = (X.rel[pick.id] || 0) + 1; X.rel[lose.id] = (X.rel[lose.id] || 0) - 1.5; lose.rel[pick.id] = (lose.rel[pick.id] || 0) - 3; pick.rel[lose.id] = (pick.rel[lose.id] || 0) - 2;
      if (lose.crush === X.id) lose.crush = null; if (X.crush === lose.id) X.crush = null;
      note('Любовное соперничество: ' + A.name + ' и ' + B.name + (sc.won ? ' подрались' : ' поссорились') + ' при всех. Предмет спора — ' + X.name + ', ' + ga(X, 'его', 'её') + ' выбор — ' + pick.name, X.soc != null ? Town.byId(X.soc) : null);
      sc.ph = 'done'; sc.t = 0; return;
    }
    if (sc.ph === 'done') { if (sc.t === 1 && X.task === 'scene') { const pick = (X.rel[A.id] || 0) >= (X.rel[B.id] || 0) ? A : B; X.goal = pick.x + (X.x < pick.x ? -2 : 2); X.phase = 'go'; } hold(X); if (sc.t > 120) finish(sc); }
  }

  /* ---------- месть ---------- */
  function slain(k, v) {
    if (!alive(k)) return;
    /* родня по Life.family: супруга берёт из записи погибшего — смерть уже стёрла ссылку у вдовы */
    for (const { o } of Life.family(v)) if (o !== k && alive(o) && o.age >= 16) { o.foeId = k.id; o.foeFor = v.name; o.foeF = S.frame; }
  }
  function revengeStart(av, k) {
    const sc = { id: nextId++, k: 'revenge', av: av.id, kl: k.id, ph: 'go', t: 0, ppl: [], lethal: rf() < .4 };
    list.push(sc); av.foeId = null;
    take(sc, av, 'Идёт мстить: ' + k.name, k.x + (av.x < k.x ? -3 : 3), 1500);
  }
  function revengeStep(sc) {
    const av = P(sc.av), k = P(sc.kl); sc.t++;
    if (!av || !k) return finish(sc);
    if (sc.ph === 'go') { if (av.task !== 'scene') return finish(sc); av.goal = k.x + (av.x < k.x ? -3 : 3); av.phase = 'go'; av.tt = Math.max(av.tt, 30);
      if (Math.abs(av.x - k.x) < 4.5 || sc.t > 1500) { if (sc.t > 1500) return finish(sc); sc.ph = 'face'; sc.t = 0; emote(av, 'angry', 90); emote(k, 'alert', 90); } return; }
    if (sc.ph === 'face') { hold(av, 'Месть: ' + k.name, k.x);
      if (sc.t > 100) { const sv = av.soc != null ? Town.byId(av.soc) : null; note('Месть: ' + av.name + ' против ' + Life.nm(k, 'r') + ' — за гибель родного человека' + (av.foeFor ? ' (' + av.foeFor + ')' : '') + (sc.lethal ? '. Бой насмерть' : ''), sv);
        if (typeof Combat !== 'undefined') { Combat.start(av, k, sc.lethal); Combat.start(k, av, sc.lethal); av.fight.t = k.id; k.fight.t = av.id; } finish(sc); } }
  }

  /* ---------- кто что затевает (раз в 2 с) ---------- */
  function think() {
    if (typeof Town === 'undefined' || !daytime() || list.length >= 4) return;
    const socs = Town.socs.filter((s) => !s.barb);
    /* вызов главе: в обществе от пяти взрослых, раз в 1,5 суток не чаще; претендент недоволен главой, обаятелен, за ним хотя бы двое */
    for (const s of socs) {
      if (list.some((sc) => sc.soc === s.id) || S.frame - (s.dramaF || -1e9) < DAY * 1.5 || (s.war && Object.values(s.war).some(Boolean))) continue;
      const L = P(s.leader), ad = adults(s); if (!L || ad.length < 5 || rf() > .06) continue;
      const amb = (e) => typeof Persona !== 'undefined' && Persona.has(e, 'ambit');   /* честолюбивый метит в главы и без обиды */
      const cands = ad.filter((e) => e !== L && e.age >= 18 && e.age < 60 && free(e) && (e.rel[L.id] || 0) < (amb(e) ? 2.5 : 1) && ((e.cha || .5) > .45 || amb(e)));
      for (const C of cands) { const fans = ad.filter((e) => e !== C && e !== L && (e.rel[C.id] || 0) > (e.rel[L.id] || 0) + .5).length; if (fans >= 2 && free(L)) { startPower(s, C, L, 'challenge'); return; } }
    }
    /* дань: сильный сосед давит слабого (в 260 клетках, не друзья, не на войне), раз в двое суток на пару */
    if (socs.length >= 2 && rf() < .08) for (const a of socs) for (const b of socs) {
      if (a === b || (a.war && a.war[b.id]) || (a.rel[b.id] || 0) >= 2 || Math.abs(Town.center(a) - Town.center(b)) > 260 || S.frame - ((a.tribT && a.tribT[b.id]) || -1e9) < DAY * 2) continue;
      if (power(a) >= 1.6 * Math.max(1, power(b)) && (b.food || 0) + (b.wood || 0) + (b.bank || 0) >= 6 && !list.some((sc) => sc.k === 'tribute' && sc.soc === a.id)) { tributeStart(a, b); return; }
    }
    /* соперники: двое (влюблены или в паре) тянутся к одному, все рядом */
    if (rf() < .25) for (const X of S.ents) {
      if (!alive(X) || X.age < 18 || !free(X) || S.frame - (X.rivalF || -1e9) < DAY) continue;
      const adm = S.ents.filter((o) => o !== X && alive(o) && o.age >= 18 && o.fem !== X.fem && (o.crush === X.id || o.mate === X.id) && free(o) && Math.abs(o.x - X.x) < 60 && Math.abs(o.y - X.y) < 15);
      if (adm.length >= 2) { rivalStart(X, adm[0], adm[1]); return; }
    }
    /* месть: родня павшего встретила убийцу (в 80 клетках) */
    for (const av of S.ents) { if (!alive(av) || av.foeId == null || !free(av)) continue; const k = P(av.foeId); if (!k) { av.foeId = null; continue; } if (Math.abs(k.x - av.x) < 80 && Math.abs(k.y - av.y) < 20 && free(k)) { revengeStart(av, k); return; } }
  }

  function step(sim) {
    S = sim; if (typeof Life === 'undefined' || typeof Town === 'undefined') return;
    if (S.frame % 120 === 45) think();
    for (let i = list.length - 1; i >= 0; i--) {
      const sc = list[i]; if (!sc) continue;
      if (!daytime() && sc.k !== 'revenge' && sc.k !== 'tribute') { finish(sc); continue; }   /* стемнело — расходятся */
      if (sc.k === 'vote' || sc.k === 'duel') { const s = Town.byId(sc.soc); if (!s) { finish(sc); continue; } powerStep(sc, s); }
      else if (sc.k === 'tribute') tributeStep(sc);
      else if (sc.k === 'rival') rivalStep(sc);
      else if (sc.k === 'revenge') revengeStep(sc);
    }
  }
  function clear() { list.length = 0; }
  return { step, clear, succession, slain, list, set sim(v) { S = v; } };
})();
