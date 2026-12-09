'use strict';
/* ПИКСЕЛИЯ — мир за краем карты (world.js).
   С Средневековья (в свободной игре — когда в обществе 6+ человек) можно отправить своих жителей в дальние земли:
   посольством (дипломатия: дары, речи, дружба, союз и караваны) или войском (завоевание: бой, добыча, дань).
   Отряд уходит пешком за край карты, в дороге с ним случаются происшествия (пишутся в личные летописи участников),
   у цели — переговоры или бой (можно смотреть сценкой или «быстро»), потом дорога назад. Пока люди в походе,
   их нет на карте (как экипаж в полёте): они в st.exps[].on, у человека e.away = номер похода.
   Год — 1800 кадров (30 с), дорога в одну сторону — от полугода до полутора лет. */
const World = (function () {
  const YEAR = 1800;
  let S = null;
  const rf = Math.random, pick = (a) => a[(rf() * a.length) | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* земли на глобусе (координаты в рисунке 768×512); дом — остров посреди океана */
  const HOME = { x: 322, y: 262 };
  const LANDS = [
    { k: 'maple', n: 'Кленовая Держава', x: 228, y: 168, pw: 6, wl: 5, tm: 'proud', d: 'Леса, озёра и очень вежливые лесорубы. Гордятся сиропом и не терпят спешки.' },
    { k: 'ice', n: 'Ледяной Предел', x: 330, y: 92, pw: 3, wl: 2, tm: 'calm', d: 'Снег, тюлени и люди в восьми шубах. Говорят медленно, чтобы не замёрзли слова.' },
    { k: 'feather', n: 'Пернатые Холмы', x: 262, y: 322, pw: 5, wl: 6, tm: 'war', d: 'Ступенчатые храмы и воины в перьях. Любят золото, барабаны и громкие клятвы.' },
    { k: 'tower', n: 'Башенное Королевство', x: 410, y: 152, pw: 8, wl: 7, tm: 'proud', d: 'Замки на каждом холме и король, у которого есть отдельная корона для понедельника.' },
    { k: 'sand', n: 'Песчаное Царство', x: 404, y: 222, pw: 6, wl: 8, tm: 'trade', d: 'Караваны, базары и купцы, способные продать песок самому песку.' },
    { k: 'drum', n: 'Саванна Барабанов', x: 430, y: 318, pw: 5, wl: 4, tm: 'calm', d: 'Бескрайние травы, слоны и праздники под барабаны. Гостей встречают песней.' },
    { k: 'peak', n: 'Горная Империя', x: 520, y: 158, pw: 9, wl: 8, tm: 'war', d: 'Великая стена, строгие чиновники и армия, которая маршировала с рождения.' },
    { k: 'spice', n: 'Пряные Острова', x: 562, y: 262, pw: 4, wl: 7, tm: 'trade', d: 'Перец, корица и мореходы. Здесь даже ветер пахнет пирогом.' },
    { k: 'hop', n: 'Земля Прыгунов', x: 546, y: 340, pw: 3, wl: 3, tm: 'calm', d: 'Странные звери скачут на задних лапах, а люди загорают круглый год.' },
    { k: 'peng', n: 'Пингвинья Республика', x: 384, y: 430, pw: 2, wl: 2, tm: 'calm', d: 'Самая холодная республика в мире. Президент — самый толстый пингвин.' }
  ];
  const STATE = { unknown: 'не изведана', neutral: 'нейтральна', friend: 'дружит с нами', ally: 'союзник', enemy: 'враждует', conquered: 'платит нам дань' };
  const st = { lands: [], exps: [], hist: [], next: 1, open: false };
  const cb = { arrive: null, done: null, note: null };
  function fresh() {
    st.lands = LANDS.map((L, i) => ({ id: i + 1, k: L.k, mood: L.tm === 'war' ? -1 : L.tm === 'trade' ? 1 : 0, st: 'unknown', trib: 0, visits: 0 }));
    st.exps = []; st.hist = []; st.next = 1; st.open = false;
  }
  fresh();
  const landOf = (id) => st.lands.find((l) => l.id === id) || null;
  const defOf = (l) => LANDS.find((L) => L.k === l.k) || LANDS[0];
  const alive = (e) => e && !e.dying && !e.z && !e.dead && !e.npc;
  const g = (e, m, f) => (e && e.fem ? f : m);
  const has = (e, t) => !!(e && e.tr && e.tr.indexOf(t) >= 0);
  const soc = (exp) => (typeof Town !== 'undefined' ? Town.byId(exp.soc) : null);
  const note = (t, s, big) => { if (typeof Town !== 'undefined' && Town.note) Town.note(t, s || null, !!big); };
  const plog = (e, t) => { if (typeof Life !== 'undefined' && Life.plog) Life.plog(e, t); };

  /* ---------- открыто ли ---------- */
  function unlocked() {
    if (typeof Era !== 'undefined' && Era.on) return Era.idx >= 2;
    return typeof Town !== 'undefined' && Town.socs.some((s) => Town.members(s).length >= 6);
  }
  /* кого можно взять: взрослые 16–60 своего общества, здоровые, не в пути */
  function canGo(e) { return alive(e) && e.name && e.age >= 16 && e.age < 61 && !e.away && !e.trek && !e.caravan && !e.sick && (e.hp == null || e.hp > 40) && e.carriedBy == null && e.heldBy == null; }
  function power(e) {
    let p = (.55 + (e.hp == null ? 100 : e.hp) / 220) * (e.weapon ? (e.weapon === 'gun' || e.weapon === 'rifle' ? 2.4 : e.weapon === 'sword' ? 1.8 : 1.45) : 1);
    if (has(e, 'brave')) p *= 1.2; if (has(e, 'timid')) p *= .8; if (e.prof === 'raider' || e.prof === 'pirate') p *= 1.3; if (e.age > 52) p *= .8;
    return p;
  }
  function charm(e) {
    let c = 1; if (has(e, 'kind')) c += .8; if (has(e, 'cheer')) c += .8; if (has(e, 'caring')) c += .4; if (has(e, 'hot')) c -= .8; if (has(e, 'greedy')) c -= .4; if (has(e, 'gloom')) c -= .3;
    if (e.prof === 'trader') c += 1.4; if (e.prof === 'priest' || e.prof === 'scholar') c += .9; if (e.cha) c += e.cha * .3;
    return Math.max(.2, c);
  }
  const giftVal = (gf) => (gf.food || 0) * .15 + (gf.wood || 0) * .1 + (gf.stone || 0) * .15 + (gf.bank || 0) * .3;
  /* шансы для окна сбора отряда (0..1) */
  function chance(landId, mode, list, gifts) {
    const l = landOf(landId), L = defOf(l); if (!l || !list.length) return 0;
    if (mode === 'war') { const us = list.reduce((a, e) => a + power(e), 0) * 10, them = L.pw * (l.st === 'enemy' ? 7 : 6); return clamp(.5 + (us - them) / (us + them) * 1.6, .03, .97); }
    const sc = list.reduce((a, e) => a + charm(e), 0) * .9 + giftVal(gifts || {}) / Math.max(1, L.wl) * 1.6 + l.mood * 1.4, need = 2 + L.pw * .3 + (L.tm === 'proud' ? 1.2 : 0) - (L.tm === 'trade' ? 1 : 0) + (l.st === 'enemy' ? 2 : 0);
    return clamp(.5 + (sc - need) * .16, .04, .96);
  }
  const travel = (l) => { const L = defOf(l), d = Math.hypot(L.x - HOME.x, L.y - HOME.y); return Math.round(YEAR * clamp(.45 + d / 300, .5, 1.5)); };

  /* ---------- отправка ---------- */
  function send(socId, landId, mode, ids, gifts) {
    S = S || Sim; const s = Town.byId(socId), l = landOf(landId); if (!s || !l) return null;
    const list = ids.map((id) => Life.byId(id)).filter((e) => e && canGo(e) && e.soc === socId);
    if (!list.length) return null;
    gifts = gifts || {}; for (const k of ['food', 'wood', 'stone', 'bank']) { const n = Math.max(0, Math.min(gifts[k] | 0, Math.floor(s[k] || 0))); gifts[k] = n; s[k] = (s[k] || 0) - n; }
    const L = defOf(l), edge = L.x < HOME.x ? 2 : S.W - 3, exp = { id: st.next++, soc: socId, land: landId, mode, ids: list.map((e) => e.id), gifts, ph: 'out', t: 0, T: travel(l), nextEv: 0, on: [], dead: [], abroad: [], log: [], bonus: 0, loot: null, res: null, edge, t0: S.frame };
    st.exps.push(exp);
    for (const e of list) { e.trek = { out: true, edge, to: L.n, until: S.frame + Math.round(YEAR * .6), exp: exp.id }; e.task = null; e.tt = 0; e.sleep = 0; e.goal = null; e.nav = null; e.room = null; plog(e, (mode === 'war' ? 'Ушёл в поход на ' : 'Ушёл с посольством в ').replace('Ушёл', g(e, 'Ушёл', 'Ушла')) + 'землю: ' + L.n); }
    note((mode === 'war' ? 'Войско «' + s.name + '» выступило в поход' : 'Посольство «' + s.name + '» отправилось в путь') + ': ' + L.n + ' (' + list.map((e) => e.name).join(', ') + ')', s, true);
    log(exp, mode === 'war' ? 'Отряд собрался и выступил. Впереди — ' + L.n + '.' : 'Посольство собрало дары и отправилось в путь. Впереди — ' + L.n + '.');
    if (l.st === 'unknown') l.st = 'neutral';
    return exp;
  }
  function log(exp, txt, who) {
    exp.log.unshift({ t: typeof Town !== 'undefined' && Town.dayStr ? Town.dayStr() : '', txt }); if (exp.log.length > 40) exp.log.length = 40;
    for (const e of exp.on) if (alive(e) || exp.dead.indexOf(e) < 0) plog(e, txt);
    if (who) for (const e of who) if (exp.on.indexOf(e) < 0) plog(e, txt);
  }
  /* человек дошёл до края карты — уходит из мира (Life: trekTick) */
  function board(e) {
    const exp = st.exps.find((x) => e.trek && x.id === e.trek.exp); S = S || Sim;
    const k = S.ents.indexOf(e); if (k >= 0) S.ents.splice(k, 1);
    e.trek = null; e.task = null; e.goal = null; e.nav = null; e.act = null;
    if (!exp) { return; }
    e.away = exp.id; if (exp.on.indexOf(e) < 0) exp.on.push(e);
  }
  const aboard = () => { const L = []; for (const x of st.exps) for (const e of x.on) if (exp_alive(x, e)) L.push(e); return L; };
  const exp_alive = (x, e) => x.dead.indexOf(e) < 0 && x.abroad.indexOf(e) < 0;
  function byId(id) { for (const x of st.exps) for (const e of x.on) if (e.id === id) return e; return null; }

  /* ---------- происшествия в дороге: всё с юмором, имена — в именительном ---------- */
  const two = (exp) => { const a = exp.on.filter((e) => exp_alive(exp, e)); if (a.length < 2) return null; const x = pick(a); let y = pick(a); let n = 0; while (y === x && n++ < 9) y = pick(a); return y === x ? null : [x, y]; };
  const one = (exp) => { const a = exp.on.filter((e) => exp_alive(exp, e)); return a.length ? pick(a) : null; };
  const hurt = (e, n) => { if (e) e.hp = Math.max(8, (e.hp == null ? 100 : e.hp) - n); };
  const heal = (e, n) => { if (e) e.hp = Math.min(100, (e.hp == null ? 100 : e.hp) + n); };
  const all = (exp) => exp.on.filter((e) => exp_alive(exp, e));
  const delay = (exp, k) => { exp.T = Math.round(exp.T * (1 + k)); };
  const EV = [
    { w: 3, f: (x) => { delay(x, .06); return 'Дорогу перегородило стадо упрямых коз. Отряд ждал полдня, пока козы закончат совещание.'; } },
    { w: 2, f: (x) => { const a = one(x); return a && a.name + ' нашёл на обочине сапог. Один. Всю дорогу '.replace('нашёл', g(a, 'нашёл', 'нашла')) + a.name + ' гадает, где второй.'; } },
    { w: 2, f: (x) => { all(x).forEach((e) => hurt(e, 4)); return 'Ночью в лагерь пробрался енот и съел половину припасов. Енота единогласно назвали Генералом.'; } },
    { w: 2, f: (x) => { const a = one(x); if (!a) return null; delay(x, .14); return a.name + ': «Я знаю короткую дорогу!» Отряд заблудился на три дня.'; } },
    { w: 2, f: (x) => { const p = two(x); return p && p[0].name + ' и ' + p[1].name + ' всю ночь спорили, какая звезда самая яркая. Помирились, когда выяснилось, что это был костёр соседей.'; } },
    { w: 2, f: (x) => { const a = one(x); if (!a) return null; hurt(a, 8); return 'Переправа через бурную реку: ' + a.name + ' ' + g(a, 'упал', 'упала') + ' в воду, но ' + g(a, 'выплыл', 'выплыла') + ' — да ещё с огромной рыбой в руках.'; } },
    { w: 2, f: (x) => { if (x.gifts.bank > 2) x.gifts.bank -= 2; return 'Странствующий торговец продал отряду карту «самого короткого пути». Карта оказалась рецептом пирога. Пирог, правда, вышел отличный.'; } },
    { w: 2, f: (x) => { all(x).forEach((e) => hurt(e, 3)); const a = one(x); return a && 'Весь день лил дождь. Отряд промок до нитки, а ' + a.name + ' уверяет, что промокли даже мысли.'; } },
    { w: 2, f: (x) => { const a = one(x); if (!a) return null; x.bonus += x.mode === 'war' ? .4 : .2; x.dog = 1; return a.name + ' ' + g(a, 'подружился', 'подружилась') + ' с бродячей собакой. Пёс идёт с отрядом и по ночам сторожит лагерь.'; }, ok: (x) => !x.dog },
    { w: 2, f: (x) => { if (typeof Era !== 'undefined') Era.add(3); return 'В лесу встретили отшельника. Он говорил одними загадками и ушёл, не дождавшись ни одного ответа.'; } },
    { w: 2, f: (x) => { const a = one(x); if (!a) return null; if (has(a, 'brave') || power(a) > 1.5) return 'На отряд напали разбойники! ' + a.name + ' грозно ' + g(a, 'рявкнул', 'рявкнула') + ' — разбойники извинились и убежали.'; for (const k in x.gifts) x.gifts[k] = Math.floor(x.gifts[k] * .7); all(x).forEach((e) => hurt(e, 6)); return 'На отряд напали разбойники и отняли часть поклажи. Уходя, они вежливо пожелали доброго пути.'; } },
    { w: 2, f: (x) => { const p = two(x); if (!p) return null; hurt(p[0], 6); return p[0].name + ' ' + g(p[0], 'подвернул', 'подвернула') + ' ногу. Дальше ' + p[1].name + ' ' + g(p[1], 'нёс', 'несла') + ' товарища на спине и ворчал'.replace('ворчал', g(p[1], 'ворчал', 'ворчала')) + ' только первые три версты.'; } },
    { w: 2, f: (x) => { const a = one(x); return a && 'Над лагерем пролетела падающая звезда. ' + a.name + ' ' + g(a, 'загадал', 'загадала') + ' желание и никому не говорит, какое.'; } },
    { w: 1, f: (x) => { x.lootRoad = (x.lootRoad || 0) + 8 + ((rf() * 8) | 0); return 'В заброшенном храме у дороги нашёлся горшок старых монет. Его несут, как самое дорогое на свете.'; } },
    { w: 1, f: (x) => { all(x).forEach((e) => hurt(e, 3)); x.T = Math.round(x.T * .9); return 'Дикие пчёлы! Все бежали быстрее, чем когда-либо в жизни. Зато срезали полдороги.'; } },
    { w: 2, f: (x) => { const a = one(x); return a && a.name + ' всю ночь рассказывал'.replace('рассказывал', g(a, 'рассказывал', 'рассказывала')) + ' страшные истории. Утром никто не выспался, зато все бодры от ужаса.'; } },
    { w: 2, f: (x) => { all(x).forEach((e) => heal(e, 6)); const a = one(x); return a && 'В деревушке у дороги отряд угостили кашей. ' + a.name + ' ' + g(a, 'попросил', 'попросила') + ' добавки трижды.'; } },
    { w: 1, f: () => 'Мост был из трёх досок и одной надежды. Перешли по одному, затаив дыхание.' },
    { w: 2, f: () => 'В кустах заметили медведя. Медведь заметил отряд. Все сделали вид, что никого не заметили, и разошлись.' },
    { w: 2, f: (x) => { const p = two(x); return p && 'Туман был такой густой, что ' + p[0].name + ' полдня ' + g(p[0], 'разговаривал', 'разговаривала') + ' с деревом, думая, что рядом идёт ' + p[1].name + '.'; } },
    { w: 1, f: (x) => { const a = one(x); if (!a) return null; a.wedTrip = 1; return 'Отряд попал на чужую свадьбу. Сплясали, поели, а ' + a.name + ' ' + g(a, 'поймал', 'поймала') + ' букет.'; } },
    { w: 1, f: (x) => { if (!(x.gifts.wood || x.gifts.food)) return null; const a = one(x); return a && 'У телеги с дарами отвалилось колесо. ' + a.name + ' ' + g(a, 'починил', 'починила') + ' его ремнём от штанов и теперь держит штаны руками.'; } },
    { w: 1, f: (x) => { const a = one(x); return a && 'Ночью до рассвета выли волки. ' + a.name + ' ' + g(a, 'выл', 'выла') + ' в ответ — к утру волки, похоже, обиделись и ушли.'; } },
    { w: 1, f: (x) => { delay(x, .1); return 'Река разлилась. Пришлось три дня ждать на берегу и учить лягушек считать.'; } },
    { w: 2, f: (x) => { const a = all(x).find((e) => e.prof === 'doctor' || has(e, 'caring')); if (!a) return null; all(x).forEach((e) => heal(e, 14)); return a.name + ' ' + g(a, 'нашёл', 'нашла') + ' целебные травы и ' + g(a, 'подлечил', 'подлечила') + ' весь отряд.'; } },
    { w: 1, f: () => 'Встретили другой отряд — такой же заблудившийся. Обменялись картами. Обе оказались неправильными.' },
    { w: 2, f: (x) => { const a = one(x); return a && a.name + ' ' + g(a, 'научил', 'научила') + ' всех новой песне. К вечеру пел весь лагерь, к утру все охрипли.'; } },
    { w: 1, f: (x) => { const a = one(x); return a && 'Дорогу перебежала чёрная кошка. ' + a.name + ' трижды ' + g(a, 'плюнул', 'плюнула') + ' через плечо и ' + g(a, 'попал', 'попала') + ' прямо в соседа.'; } },
    { w: 1, f: () => 'На поле нашли огромную тыкву и несли её по очереди. Зачем — не помнит уже никто.' },
    { w: 1, f: (x) => { const a = one(x); if (!a) return null; hurt(a, 3); return 'На привале ' + a.name + ' ' + g(a, 'уснул', 'уснула') + ' на муравейнике. ' + g(a, 'Проснулся', 'Проснулась') + ' очень быстро.'; } },
    { w: 1, f: (x) => { x.bonus += .2; return 'Буря сорвала шатры. Ночевали, прижавшись друг к другу, — теперь в отряде крепкая дружба.'; } },
    { w: 2, f: (x) => { if (x.mode !== 'talk') return null; x.bonus += 1; return 'Бродячий мудрец подсказал, как держаться с хозяевами той земли и чего у них не говорить за столом.'; } },
    { w: 2, f: (x) => { if (x.mode !== 'war') return null; x.bonus += .7; return 'Отставной воин у дороги показал пару хитрых приёмов. Теперь весь отряд гордо машет руками по утрам.'; } },
    { w: 1, f: (x) => { const a = one(x); return a && 'Сорока утащила блестящую пуговицу. ' + a.name + ' гонялся'.replace('гонялся', g(a, 'гонялся', 'гонялась')) + ' за ней час. Сорока победила.'; } },
    { w: 1, f: (x) => { const a = one(x); return a && a.name + ' ' + g(a, 'попробовал', 'попробовала') + ' местный перец — и полчаса дышал'.replace('дышал', g(a, 'дышал', 'дышала')) + ' огнём, как дракон.'; } },
    { w: 1, f: () => 'Ночью небо загорелось северным сиянием. Даже самые ворчливые молчали до утра.' },
    { w: 1, f: () => 'На отряд упало дерево. Никто не пострадал, кроме дерева.' },
    { w: 1, f: (x) => { x.bonus += .3; return 'Прошёл дождь из лягушек. Местные говорят — это к большой удаче.'; } },
    { w: 1, f: (x) => { if (x.gifts.bank > 3) x.gifts.bank -= 3; return 'Сбежала лошадь с поклажей. Нашлась через день на чужом огороде. Хозяин огорода требует за капусту три монеты.'; } },
    { w: 1, f: (x) => { const a = one(x); return a && a.name + ' ' + g(a, 'увидел', 'увидела') + ' во сне дорогу домой и теперь всем её рассказывает. Дорога во сне была короче.'; } },
    { w: 1, f: (x) => { const p = two(x); return p && p[0].name + ' ' + g(p[0], 'проспорил', 'проспорила') + ' желание. ' + p[1].name + ' ' + g(p[1], 'пожелал', 'пожелала') + ', чтобы проигравший неделю носил поклажу. Неделя тянется очень долго.'; } },
    { w: 1, f: (x) => { all(x).forEach((e) => heal(e, 4)); return 'Нашли горячий источник. Купались до сморщенных пальцев.'; } },
    { w: 2, f: (x) => { const a = one(x); if (!a) return null; return a.name + ' ' + g(a, 'забыл', 'забыла') + ', зачем вообще ' + g(a, 'пошёл', 'пошла') + ' в поход. Напомнили. ' + g(a, 'Удивился', 'Удивилась') + ' и ' + g(a, 'пошёл', 'пошла') + ' дальше с ещё большим воодушевлением.'; } },
    { w: 2, f: (x) => { const p = two(x); if (!p) return null; hurt(p[0], 3); hurt(p[1], 3); return p[0].name + ' и ' + p[1].name + ' всю ночь делили одно одеяло. К утру одеяло порвалось пополам, и спор разрешился сам собой.'; } },
    { w: 2, f: (x) => { const a = one(x); if (!a) return null; x.bonus += .2; return 'Попугай в чужом лесу выучил имя: ' + a.name + '. Теперь кричит его на весь лес, и отряд идёт как знаменитость.'; } },
    { w: 1, f: (x) => { all(x).forEach((e) => hurt(e, 5)); delay(x, .05); return 'Ночью ударил град размером с орех. Спрятались под телегу. Телега гудела, как барабан.'; } },
    { w: 2, f: (x) => { const a = one(x); if (!a) return null; x.lootRoad = (x.lootRoad || 0) + 4; return a.name + ' ' + g(a, 'выменял', 'выменяла') + ' у пастуха старую ложку на новую. Пастух уверен, что обхитрил отряд. Отряд уверен в обратном.'; } },
    { w: 2, f: (x) => { const a = one(x); if (!a) return null; return a.name + ' ' + g(a, 'учился', 'училась') + ' ездить на осле. Осёл ездить на ' + (a.fem ? 'ней' : 'нём') + ' отказался.'; } },
    { w: 2, f: () => 'Ночевали у старой мельницы. Мельник храпел так, что крутились жернова.' },
    { w: 1, f: (x) => { const a = one(x); if (!a) return null; hurt(a, 6); return a.name + ' ' + g(a, 'решил', 'решила') + ' погладить ежа. Ёж решил иначе.'; } },
    { w: 2, f: (x) => { if (x.mode !== 'talk') return null; const a = one(x); if (!a) return null; x.bonus += .6; return a.name + ' всю дорогу ' + g(a, 'учил', 'учила') + ' вежливые слова на чужом языке. Выучено три: «здравствуйте», «спасибо» и, кажется, «коза».'; } },
    { w: 2, f: (x) => { if (x.mode !== 'war') return null; const a = one(x); if (!a) return null; x.bonus += .3; return a.name + ' ' + g(a, 'точил', 'точила') + ' оружие так усердно, что затупил' + g(a, '', 'а') + ' точильный камень. Враги, говорят, уже наслышаны.'; } },
    { w: 1, f: (x) => { const p = two(x); if (!p) return null; heal(p[0], 6); heal(p[1], 6); return 'На привале ' + p[0].name + ' и ' + p[1].name + ' устроили соревнование, кто быстрее уснёт. Победили оба, проиграл костёр: его никто не потушил, но он сам догорел.'; } },
    { w: 1, f: (x) => { if (!x.gifts || !x.gifts.food) return null; x.gifts.food = Math.max(0, x.gifts.food - 2); return 'Козы снова. Те же самые. Они шли за отрядом три дня и съели часть даров. Видимо, совещание закончилось решением идти с нами.'; } },
    { w: 2, f: (x) => { const a = one(x); if (!a) return null; return 'В придорожном трактире ' + a.name + ' ' + g(a, 'спел', 'спела') + ' песню. Хозяин подарил ' + (a.fem ? 'ей' : 'ему') + ' пирог, чтобы пение прекратилось.'; } },
    { w: 1, f: (x) => { all(x).forEach((e) => heal(e, 8)); return 'Целый день шли под тёплым солнцем по ровной дороге. Ничего не случилось. Это было прекрасно.'; } },
    { w: 1, f: (x) => { const a = one(x); if (!a) return null; delay(x, .04); return a.name + ' ' + g(a, 'увидел', 'увидела') + ' в кустах глаза и ' + g(a, 'поднял', 'подняла') + ' тревогу. Глаза оказались двумя светлячками. Светлячки тоже испугались.'; } },
    { w: 1, f: (x) => { const a = one(x); if (!a) return null; x.lootRoad = (x.lootRoad || 0) + 3; return a.name + ' ' + g(a, 'нашёл', 'нашла') + ' на дороге кошелёк. Хозяина искали полдня, не нашли. Кошелёк едет с отрядом и ведёт себя прилично.'; } },
    { w: 2, f: (x) => { const p = two(x); if (!p) return null; return p[0].name + ' ' + g(p[0], 'рассказал', 'рассказала') + ', что умеет разговаривать с птицами. ' + p[1].name + ' ' + g(p[1], 'попросил', 'попросила') + ' доказать. Птицы улетели, вопрос остался открытым.'; } },
    { w: 1, f: (x) => { delay(x, -.05); return 'Попутный ветер дул в спину весь день. Отряд шёл так бодро, что обогнал собственную тень.'; } },
    { w: 1, f: (x) => { const a = one(x); if (!a) return null; hurt(a, 4); return a.name + ' ' + g(a, 'упал', 'упала') + ' в овраг и ' + g(a, 'нашёл', 'нашла') + ' там другую дорогу. Дорога вела обратно в овраг.'; } },
    { w: 2, f: (x) => { const a = one(x); if (!a) return null; return 'Ночью ' + a.name + ' ' + g(a, 'стоял', 'стояла') + ' на страже и ' + g(a, 'видел', 'видела') + ', как по небу пролетел огонёк. Утром ' + g(a, 'рассказывал', 'рассказывала') + ' об этом так, что огонёк стал драконом.'; } },
    { w: 1, f: (x) => { const a = one(x); return a && 'Местный мальчишка принял отряд за бродячий цирк. ' + a.name + ' не стал'.replace('не стал', g(a, 'не стал', 'не стала')) + ' его разочаровывать и показал фокус с исчезающей монетой. Монета исчезла насовсем.'; } }
  ];
  /* влюбился и остался жить в той земле — бывает на обратной дороге и у цели */
  function stayAbroad(x) {
    const L = defOf(landOf(x.land)), c = all(x).filter((e) => e.mst !== 2 && e.age < 40 && (has(e, 'romantic') || has(e, 'fickle') || e.wedTrip));
    if (all(x).length < 2 || !c.length) return null;
    const a = pick(c); x.abroad.push(a); a.away = 'abroad'; a.abroadLand = L.n;
    return a.name + ' ' + g(a, 'влюбился', 'влюбилась') + ' в здешнюю душу и ' + g(a, 'решил', 'решила') + ' остаться жить в этих краях: ' + L.n + '. Обещает писать.';
  }
  function roadEvent(x) {
    const pool = EV.filter((v) => !v.ok || v.ok(x)); let sum = 0; for (const v of pool) sum += v.w;
    for (let n = 0; n < 4; n++) {
      let r = rf() * sum, ev = pool[0]; for (const v of pool) { r -= v.w; if (r <= 0) { ev = v; break; } }
      let t = null; try { t = ev.f(x); } catch (err) { t = null; }
      if (t) { log(x, t); return t; }
    }
    return null;
  }

  /* ---------- у цели: переговоры и бой (план считается сразу, сценка его только проигрывает) ---------- */
  const TALK = {
    hello: ['Хозяева встретили посольство хлебом, солью и подозрительными взглядами.', 'У ворот посольство встретил оркестр. Играл он, кажется, что-то своё.', 'Правитель принял гостей на троне, который был ему явно велик.'],
    speech: [(a) => a.name + ' ' + g(a, 'начал', 'начала') + ' речь, на середине ' + g(a, 'забыл', 'забыла') + ', о чём ' + g(a, 'говорил', 'говорила') + ', но ' + g(a, 'закончил', 'закончила') + ' очень уверенно.', (a) => a.name + ' ' + g(a, 'рассказал', 'рассказала') + ' анекдот. Засмеялись все, кроме правителя. Потом засмеялся и он.', (a) => 'Переводчик перепутал слова «мир» и «пир». ' + a.name + ' решил'.replace('решил', g(a, 'решил', 'решила')) + ' не поправлять — вышло даже лучше.', (a) => a.name + ' ' + g(a, 'поклонился', 'поклонилась') + ' так низко, что ' + g(a, 'стукнулся', 'стукнулась') + ' лбом о ковёр. Хозяевам понравилось усердие.'],
    gift: ['Подарки понравились: правитель долго нюхал бревно и одобрительно кивал.', 'Дары разглядывали всем двором. Казначей пересчитал монеты дважды и улыбнулся.', 'Дары приняли. Правда, придворный кот сразу улёгся на самый дорогой.'],
    good: ['Правитель поднял кубок: «Отныне ваши люди — наши друзья!»', 'Ударили по рукам и устроили пир на три дня. Посольство до сих пор сыто.', 'Хозяева подарили карту своих земель и пообещали прислать караван.'],
    bad: ['Правитель зевнул и ушёл обедать. Ответа так и не дождались.', (a) => a.name + ' случайно ' + g(a, 'сел', 'села') + ' на трон. Переговоры закончились очень быстро.', 'Хозяева выслушали, поблагодарили и выставили посольство за ворота. Вежливо, но решительно.']
  };
  const tx = (v, a) => (typeof v === 'function' ? v(a) : v);
  function planTalk(x) {
    const l = landOf(x.land), L = defOf(l), list = all(x), p = chance(x.land, 'talk', list, x.gifts), ok = rf() < clamp(p + x.bonus * .05, .03, .97);
    const lines = [{ t: pick(TALK.hello), m: 0 }];
    const sp = TALK.speech.slice().sort(() => rf() - .5);
    for (let k = 0; k < Math.min(3, list.length); k++) { const a = list[k]; lines.push({ t: tx(sp[k % sp.length], a), who: a.id, m: ok ? 1 : (k === 0 ? 0 : -1) }); }
    if (giftVal(x.gifts) > 0) lines.push({ t: x.gifts.wood ? TALK.gift[0] : x.gifts.bank ? TALK.gift[1] : TALK.gift[2], gift: 1, m: 1 });
    lines.push({ t: tx(pick(ok ? TALK.good : TALK.bad), pick(list)), m: ok ? 2 : -2, end: 1 });
    return { kind: 'talk', ok, lines, land: L.n };
  }
  function foeCount(l) { const L = defOf(l); return clamp(Math.round(L.pw * (.55 + rf() * .45)), 2, 8); }
  function planWar(x) {
    const l = landOf(x.land), L = defOf(l), us = all(x).map((e) => ({ e, id: e.id, hp: e.hp == null ? 100 : e.hp, pw: power(e) * (1 + x.bonus * .12), out: false }));
    const nf = foeCount(l), foes = []; for (let k = 0; k < nf; k++) foes.push({ id: -(k + 1), hp: 55 + rf() * 45, pw: .7 + L.pw * .09 + rf() * .4, out: false, seed: (rf() * 1e6) | 0, fem: rf() < .3 });
    const rounds = [];
    for (let r = 0; r < 14; r++) {
      const A = us.filter((u) => !u.out), B = foes.filter((u) => !u.out); if (!A.length || !B.length) break;
      const hits = [];
      for (const a of A) { const b = pick(B.filter((u) => !u.out)); if (!b) break; const d = Math.round(8 + a.pw * 9 * (.5 + rf())); b.hp -= d; hits.push({ s: 'us', a: a.id, b: b.id, d, k: b.hp <= 0 }); if (b.hp <= 0) b.out = true; }
      for (const b of foes.filter((u) => !u.out)) { const live = us.filter((u) => !u.out); if (!live.length) break; const a = pick(live); const d = Math.round(5 + b.pw * 8 * (.5 + rf())); a.hp -= d; hits.push({ s: 'them', a: b.id, b: a.id, d, k: false }); if (a.hp <= 12) { a.out = true; a.down = true; hits[hits.length - 1].k = true; } }
      rounds.push(hits);
      if (us.filter((u) => !u.out).length <= Math.max(0, Math.floor(us.length * .3)) && foes.some((u) => !u.out)) break;   /* отряд дрогнул и отступает */
    }
    const win = !foes.some((u) => !u.out);
    /* упавшие: кто-то только ранен, кто-то погиб (при поражении — чаще) */
    for (const u of us) if (u.down) u.dead = rf() < (win ? .4 : .6);
    return { kind: 'war', win, us: us.map((u) => ({ id: u.id, hp: Math.max(0, Math.round(u.hp)), dead: !!u.dead, down: !!u.down })), foes, rounds, land: L.n };
  }
  /* применить итог: люди, отношения, добыча */
  function resolve(x) {
    if (x.res || x.ph !== 'act') return x.res;
    const l = landOf(x.land), L = defOf(l), s = soc(x); l.visits++;
    if (x.mode === 'war') {
      const R = x.plan || planWar(x); x.res = R;
      for (const u of R.us) { const e = all(x).find((q) => q.id === u.id); if (!e) continue; if (u.dead) { x.dead.push(e); e.hp = 0; } else e.hp = Math.max(10, u.hp); }
      if (R.win) {
        l.st = 'conquered'; l.mood = -2; l.trib = 0; const loot = { bank: L.wl * (5 + ((rf() * 5) | 0)), food: L.wl * 3, stone: L.wl * 2 }; x.loot = loot;
        log(x, 'Победа! ' + L.n + ' покорена и будет платить дань. Добыча: монеты ' + loot.bank + ', еда ' + loot.food + ', камень ' + loot.stone + '.');
      } else { l.st = 'enemy'; l.mood = Math.max(-5, l.mood - 2); log(x, 'Поражение. Отряд отступил: ' + L.n + ' отбилась и теперь враждует с нами.'); }
      for (const e of x.dead) log(x, e.name + ' ' + g(e, 'пал', 'пала') + ' в бою: ' + L.n + '.', [e]);
      if (typeof Era !== 'undefined') Era.add(R.win ? 30 : 8);
    } else {
      const R = x.plan || planTalk(x); x.res = R;
      for (const ln of R.lines) log(x, ln.t);
      if (R.ok) {
        l.mood = Math.min(5, l.mood + 2 + (giftVal(x.gifts) > 6 ? 1 : 0)); l.st = l.mood >= 4 ? 'ally' : 'friend'; l.trib = 0;
        const back = { food: 4 + L.wl * 2, wood: L.wl * 2, bank: L.wl * 2 }; x.loot = back;
        log(x, 'Посольство удалось: ' + L.n + ' — ' + (l.st === 'ally' ? 'теперь наш союзник' : 'теперь дружит с нами') + '. Ответные дары: еда ' + back.food + ', дерево ' + back.wood + ', монеты ' + back.bank + '.');
      } else { l.mood = Math.max(-5, l.mood - 1); if (l.st === 'unknown') l.st = 'neutral'; log(x, 'Посольство ни о чём не договорилось. Дары остались у хозяев.'); }
      if (typeof Era !== 'undefined') Era.add(R.ok ? 22 : 6);
      if (rf() < .2) { const t = stayAbroad(x); if (t) log(x, t); }
    }
    x.ph = 'back'; x.t = 0; x.nextEv = 200 + ((rf() * 400) | 0);
    const ok = x.mode === 'war' ? x.res.win : x.res.ok;
    note((x.mode === 'war' ? (ok ? 'Победа в походе: ' : 'Поражение в походе: ') : (ok ? 'Посольство удалось: ' : 'Посольство не удалось: ')) + L.n + (x.dead.length ? ' (погибли: ' + x.dead.map((e) => e.name).join(', ') + ')' : ''), s, true);
    if (cb.done) cb.done(x);
    return x.res;
  }
  /* вернулись домой: живые выходят из-за края карты и идут в деревню, тела погибших несут с собой */
  function comeHome(x) {
    const s = soc(x), L = defOf(landOf(x.land)), W = S.W, cx = s ? Town.center(s) || W / 2 : W / 2;
    const gy = (xx) => { for (let y = 6; y < S.H - 2; y++) { const t = S.A.type[y * W + xx]; if (t !== E.AIR && KIND[t] !== K.GAS) return y - 1; } return S.H - 4; };
    x.on.forEach((e, q) => {
      if (x.abroad.indexOf(e) >= 0) return;
      const ex = clamp(x.edge + (x.edge < W / 2 ? q : -q), 2, W - 3);
      e.away = null; e.x = ex + .5; e.y = gy(ex); e.vy = 0; e.task = null; e.tt = 0; e.goal = null; e.nav = null; e.act = null; e.sleep = 0; e.room = null;
      S.ents.push(e);
      if (x.dead.indexOf(e) >= 0) { e.hp = 1; S.die(e, 'slain', g(e, 'погиб', 'погибла') + ' в походе: ' + L.n); return; }
      e.trek = { out: false, home: clamp(Math.round(cx + (q - x.on.length / 2) * 3), 4, W - 5), until: S.frame + YEAR };
      if (typeof Life !== 'undefined') Life.emote(e, 'heart', 120);
    });
    if (s) {
      const get = {}; if (x.loot) for (const k in x.loot) get[k] = x.loot[k]; if (x.lootRoad) get.bank = (get.bank || 0) + x.lootRoad;
      for (const k in get) s[k] = (s[k] || 0) + get[k];
      const parts = Object.keys(get).filter((k) => get[k] > 0).map((k) => ({ food: 'еда', wood: 'дерево', stone: 'камень', bank: 'монеты' })[k] + ' +' + get[k]);
      note('Отряд вернулся домой: ' + L.n + (parts.length ? '. Привезли: ' + parts.join(', ') : '') + (x.abroad.length ? '. Остались там: ' + x.abroad.map((e) => e.name).join(', ') : ''), s, true);
    }
    log(x, 'Отряд вернулся домой.');
    st.hist.unshift({ land: L.n, mode: x.mode, ok: x.mode === 'war' ? !!(x.res && x.res.win) : !!(x.res && x.res.ok), names: x.on.map((e) => e.name), dead: x.dead.map((e) => e.name), abroad: x.abroad.map((e) => e.name), log: x.log.slice(0, 14), day: Town.dayStr ? Town.dayStr() : '' });
    if (st.hist.length > 20) st.hist.length = 20;
    st.exps.splice(st.exps.indexOf(x), 1);
  }

  /* ---------- шаг ---------- */
  function step(sim) {
    S = sim; if (!st.exps.length && S.frame % 600) return;
    for (const x of st.exps.slice()) {
      if (x.ph === 'out') {
        /* ждём, пока все дойдут до края; умершие по дороге выбывают */
        x.ids = x.ids.filter((id) => { const e = Life.byId(id); return e && !e.dying && (e.trek || e.away === x.id); });
        if (!x.ids.length) { st.exps.splice(st.exps.indexOf(x), 1); continue; }
        if (x.on.length >= x.ids.length) { x.ph = 'go'; x.t = 0; x.nextEv = 250 + ((rf() * 300) | 0); }
        continue;
      }
      if (x.ph === 'go' || x.ph === 'back') {
        x.t++;
        if (x.t >= x.nextEv) { x.nextEv = x.t + 300 + ((rf() * 380) | 0); if (rf() < .8) roadEvent(x); if (x.ph === 'back' && rf() < .06) { const t = stayAbroad(x); if (t) log(x, t); } }
        if (x.t >= x.T) {
          if (x.ph === 'go') { x.ph = 'act'; x.t = 0; x.plan = x.mode === 'war' ? planWar(x) : planTalk(x); log(x, 'Отряд добрался до цели: ' + defOf(landOf(x.land)).n + '.'); if (cb.arrive) cb.arrive(x); }
          else comeHome(x);
        }
        continue;
      }
      if (x.ph === 'act') { x.t++; if (!x.watch && x.t > 900) resolve(x); }   /* никто не смотрит полгода — итог «быстро» */
    }
    /* дань и караваны союзников — раз в два года */
    if (S.frame % 600 === 300) for (const l of st.lands) {
      if (l.st !== 'conquered' && l.st !== 'ally' && l.st !== 'friend') continue;
      l.trib += 600; if (l.trib < YEAR * 2) continue; l.trib = 0;
      const s = typeof Town !== 'undefined' && Town.socs.length ? Town.socs.slice().sort((a, b) => Town.members(b).length - Town.members(a).length)[0] : null; if (!s) continue;
      const L = defOf(l);
      if (l.st === 'conquered') {
        if (rf() < .15) { l.st = 'enemy'; l.mood = -3; note('Восстание! ' + L.n + ' сбросила нашу власть и больше не платит дань', s, true); continue; }
        const b = L.wl * 3, f = L.wl * 2; s.bank = (s.bank || 0) + b; s.food = (s.food || 0) + f; note('Пришла дань: ' + L.n + ' — монеты +' + b + ', еда +' + f, s);
      } else if (l.st === 'ally' || rf() < .5) {
        const f = 6 + L.wl, w = 3 + L.wl, b = L.wl; s.food = (s.food || 0) + f; s.wood = (s.wood || 0) + w; s.bank = (s.bank || 0) + b; note('Караван друзей: ' + L.n + ' — еда +' + f + ', дерево +' + w + ', монеты +' + b, s);
      }
    }
  }

  /* ---------- картинки и карта ---------- */
  const IM = {};
  function im(k) { if (!IM[k] && typeof WORLDA !== 'undefined' && WORLDA[k]) { IM[k] = new Image(); IM[k].src = WORLDA[k]; } return IM[k]; }
  let clouds = null, stars = null;
  const GC = { x: 384, y: 256, r: 236 };
  function cloudImgs() { if (!clouds && typeof WORLDA !== 'undefined') clouds = WORLDA.clouds.map((c) => { const i = new Image(); i.src = c.src; return { c, i, th: Math.asin(clamp((c.x + c.w / 2 - GC.x) / GC.r, -.98, .98)), sp: .018 + rf() * .012 }; }); return clouds || []; }
  /* карта: космос, глобус, обводка по режиму, облака плывут вместе с вращением, метки земель и походов. Возвращает места меток (для нажатий) */
  function drawMap(c, w, h, T, mode, sel) {
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#070512'; c.fillRect(0, 0, w, h);
    if (!stars || stars.w !== w || stars.h !== h) { stars = { w, h, a: [] }; for (let k = 0; k < Math.round(w * h / 1400); k++) stars.a.push([rf() * w, rf() * h, rf(), rf() < .12 ? 2 : 1]); }
    for (const [x, y, p, z] of stars.a) { const a = .35 + .65 * Math.abs(Math.sin(T / 40 + p * 9)); c.fillStyle = 'rgba(255,248,230,' + a.toFixed(2) + ')'; c.fillRect(x | 0, y | 0, z, z); }
    const k = Math.min(w / 768, h / 512) * .96, ox = (w - 768 * k) / 2, oy = (h - 512 * k) / 2, X = (v) => ox + v * k, Y = (v) => oy + v * k;
    /* сияние атмосферы */
    const gr = c.createRadialGradient(X(GC.x), Y(GC.y), GC.r * k * .9, X(GC.x), Y(GC.y), GC.r * k * 1.12); gr.addColorStop(0, 'rgba(90,170,255,.35)'); gr.addColorStop(1, 'rgba(90,170,255,0)'); c.fillStyle = gr; c.beginPath(); c.arc(X(GC.x), Y(GC.y), GC.r * k * 1.12, 0, 7); c.fill();
    const gl = im('globe'); if (gl && gl.complete) c.drawImage(gl, ox, oy, 768 * k, 512 * k);
    const ov = im(mode === 'war' ? 'blue' : 'gold'); if (ov && ov.complete) { c.globalAlpha = mode === 'war' ? .55 + Math.sin(T / 18) * .15 : .9; c.drawImage(ov, ox, oy, 768 * k, 512 * k); c.globalAlpha = 1; }
    /* облака: идут по кругу вокруг глобуса — у края сжимаются и тают */
    c.save(); c.beginPath(); c.arc(X(GC.x), Y(GC.y), GC.r * k * 1.02, 0, 7); c.clip();
    for (const q of cloudImgs()) {
      if (!q.i.complete) continue; let th = q.th + T * q.sp * .01; th = ((th + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      const cs = Math.cos(th); if (cs <= .05) continue;
      const cx = GC.x + Math.sin(th) * GC.r * .97, cw = q.c.w * (.35 + .65 * cs);
      c.globalAlpha = Math.min(1, cs * 1.6) * .92; c.drawImage(q.i, X(cx - cw / 2), Y(q.c.y), cw * k, q.c.h * k);
    }
    c.globalAlpha = 1; c.restore();
    /* пути походов */
    const spots = [];
    for (const x of st.exps) {
      const L = defOf(landOf(x.land)), p = x.ph === 'out' ? 0 : x.ph === 'go' ? x.t / x.T : x.ph === 'act' ? 1 : 1 - x.t / x.T;
      const mx = (HOME.x + L.x) / 2, my = Math.min(HOME.y, L.y) - 40, at = (u) => [(1 - u) * (1 - u) * HOME.x + 2 * (1 - u) * u * mx + u * u * L.x, (1 - u) * (1 - u) * HOME.y + 2 * (1 - u) * u * my + u * u * L.y];
      c.fillStyle = x.mode === 'war' ? 'rgba(255,110,90,.85)' : 'rgba(255,230,140,.85)';
      for (let u = 0; u <= 1; u += .04) { const [px, py] = at(u); c.fillRect(Math.round(X(px)) - 1, Math.round(Y(py)) - 1, 2, 2); }
      const [px, py] = at(clamp(p, 0, 1)), bob = Math.sin(T / 6) * 2;
      c.fillStyle = '#1a0f1c'; c.fillRect(X(px) - 6, Y(py) - 14 + bob, 12, 12); c.fillStyle = x.mode === 'war' ? '#e84a3a' : '#ffd23c'; c.fillRect(X(px) - 5, Y(py) - 13 + bob, 10, 10);
      c.fillStyle = '#fff6c8'; c.fillRect(X(px) - 1, Y(py) - 11 + bob, 2, 6); c.fillRect(X(px) - 3, Y(py) - 9 + bob, 6, 2);
    }
    /* дом */
    pin(c, X(HOME.x), Y(HOME.y), '#7ad8ff', 'Наш край', T, false, 1);
    for (const l of st.lands) {
      const L = defOf(l), col = { unknown: '#a8a090', neutral: '#f0e6d0', friend: '#7ad860', ally: '#ffd23c', enemy: '#ff5a46', conquered: '#c890ff' }[l.st];
      pin(c, X(L.x), Y(L.y), col, l.st === 'unknown' ? '?' : L.n, T, sel === l.id);
      spots.push({ id: l.id, x: X(L.x), y: Y(L.y), r: 16 });
    }
    return spots;
  }
  function pin(c, x, y, col, label, T, on, home) {
    x = Math.round(x); y = Math.round(y); const b = on ? Math.round(Math.sin(T / 5) * 2) : 0, s = home ? 5 : on ? 7 : 5;
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x - 4, y + 2, 9, 3);
    c.fillStyle = '#140a14'; for (let i = -s - 1; i <= s + 1; i++) { const ww = s + 1 - Math.abs(i); c.fillRect(x - ww, y - s - 4 + i + b, ww * 2 + 1, 1); }
    c.fillStyle = col; for (let i = -s; i <= s; i++) { const ww = s - Math.abs(i); c.fillRect(x - ww, y - s - 4 + i + b, ww * 2 + 1, 1); }
    c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x - 1, y - s - 6 + b, 2, 2);
    c.font = 'bold ' + (on ? 14 : 12) + 'px sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(10,6,16,.9)'; c.strokeText(label, x, y - s * 2 - 9 + b); c.fillStyle = on ? '#fff6c8' : '#f4ead8'; c.fillText(label, x, y - s * 2 - 9 + b);
  }

  /* ---------- сценка: переговоры или бой (рисует план, итог уже известен) ---------- */
  function scene(x) {
    const P0 = typeof People !== 'undefined' ? People.NEUTRAL : null, us = all(x).slice(0, 8), R = x.plan || (x.plan = x.mode === 'war' ? planWar(x) : planTalk(x));
    const foes = x.mode === 'war' ? R.foes.map((f, k) => ({ id: f.id, seed: f.seed, fem: f.fem, age: 30, form: typeof People !== 'undefined' ? People.randomForm() : 'man', fake: 1, _hp: f.hp })) : [0, 1, 2].map((k) => ({ id: -(k + 1), seed: (rf() * 1e6) | 0, fem: k === 1, age: k === 0 ? 50 : 30, form: typeof People !== 'undefined' ? People.randomForm() : 'man', fake: 1 }));
    const hp = {}; for (const e of us) hp[e.id] = e.hp == null ? 100 : e.hp; for (const f of foes) hp[f.id] = 100;
    const st2 = { T: 0, step: 0, txt: x.mode === 'war' ? 'Отряды сходятся…' : (R.lines[0] && R.lines[0].t), done: false, mood: 0, fx: [] };
    const steps = x.mode === 'war' ? R.rounds : R.lines;
    function sprite(e, flip, P) { try { return People.sprite(e, P, 0, flip, 0, null, 'd', 0, 0, -1); } catch (err) { return null; } }
    function draw(c, w, h) {
      st2.T++; const T = st2.T, ground = Math.round(h * .78);
      /* небо и земля той земли */
      const sky = c.createLinearGradient(0, 0, 0, ground); sky.addColorStop(0, x.mode === 'war' ? '#4a2a3a' : '#6aa8e8'); sky.addColorStop(1, x.mode === 'war' ? '#c86a4a' : '#f4d8a0'); c.fillStyle = sky; c.fillRect(0, 0, w, ground);
      c.fillStyle = '#4a6a2a'; c.fillRect(0, ground, w, h - ground); c.fillStyle = '#6a8a3a'; c.fillRect(0, ground, w, 4);
      c.fillStyle = 'rgba(40,24,40,.35)'; for (let i = 0; i < 6; i++) { const mx = (i * 173 + 40) % w, mh = 30 + (i * 37) % 50; c.beginPath(); c.moveTo(mx - 90, ground); c.lineTo(mx, ground - mh); c.lineTo(mx + 90, ground); c.fill(); }
      const sc = Math.max(2, Math.floor(h / 90)), adv = x.mode === 'war' ? Math.min(1, T / 90) : 0;
      /* проигрыш шагов: раз в 50 кадров (бой) / 110 (переговоры) */
      const per = x.mode === 'war' ? 46 : 110;
      if (!st2.done && T > (x.mode === 'war' ? 90 : 40) && (T % per) === 0) {
        const s0 = steps[st2.step];
        if (s0) {
          if (x.mode === 'war') { for (const hh of s0) { hp[hh.b] = Math.max(0, (hp[hh.b] || 100) - hh.d); st2.fx.push({ id: hh.b, d: hh.d, t: 30, k: hh.k }); } const kills = s0.filter((q) => q.k).length; st2.txt = 'Схватка ' + (st2.step + 1) + (kills ? ' — падают ' + kills : ''); }
          else { st2.txt = s0.t; st2.mood += s0.m || 0; st2.speaker = s0.who; if (s0.gift) st2.gift = 40; }
          st2.step++;
        } else { st2.done = true; st2.txt = x.mode === 'war' ? (R.win ? 'Победа! ' + R.land + ' покорена.' : 'Поражение. Отряд отступает.') : (R.ok ? 'Договорились! ' + R.land + ' — наши друзья.' : 'Не договорились.'); }
      }
      const drawSide = (list, left) => list.forEach((e, k) => {
        const n = list.length, gap = Math.min(16 * sc, (w * .36) / Math.max(1, n)), down = (hp[e.id] || 0) <= 0 || (x.mode === 'war' && R.us && !left ? false : false);
        const base = left ? w * .08 + k * gap : w * .92 - k * gap, cx = Math.round(base + (left ? 1 : -1) * adv * w * .14);
        const P = Object.assign({}, P0, { al: [.2, 4], ar: [.2, 4] });
        const dead = x.mode === 'war' && (hp[e.id] || 0) <= 0;
        const ph = (T + k * 7) % 24 < 12 ? 1 : 0;
        if (x.mode === 'war' && !dead && !st2.done && T > 90) { P.ar = ph ? [3.2, -2.6] : [2.6, 1.2]; P.mouth = 1; }
        else if (x.mode === 'talk' && st2.speaker === e.id) { P.ar = [2.8, -2.4 + Math.sin(T / 6)]; P.mouth = (T >> 3) & 1 ? 1 : 0; }
        else if (adv < 1 && x.mode === 'war') { P.ll = ph; P.lr = 1 - ph; }
        if (st2.done && (x.mode === 'war' ? (left ? R.win : !R.win) : R.ok)) { P.al = [1.2, -3.4]; P.ar = [1.2, -3.4]; P.mouth = 3; }
        const spr = sprite(e, !left, P); if (!spr) return;
        const dw = 14 * sc, dh = 27 * sc, yy = ground - dh + (dead ? dh - 6 * sc : 0);
        if (dead) { c.save(); c.translate(cx, ground - 3 * sc); c.rotate(left ? -1.45 : 1.45); c.drawImage(spr, -dw / 2, -dh, dw, dh); c.restore(); }
        else c.drawImage(spr, cx - dw / 2, yy, dw, dh);
        if (x.mode === 'war' && !dead) { const v = Math.max(0, Math.min(1, (hp[e.id] || 0) / 100)); c.fillStyle = '#1a0f1c'; c.fillRect(cx - 7 * sc / 2, yy - 6, 7 * sc, 4); c.fillStyle = v > .5 ? '#7ad860' : v > .25 ? '#ffd23c' : '#ff5a46'; c.fillRect(cx - 7 * sc / 2 + 1, yy - 5, Math.round((7 * sc - 2) * v), 2); }
        for (const f of st2.fx) if (f.id === e.id && f.t > 0) { c.font = 'bold ' + (5 * sc) + 'px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#1a0f1c'; c.fillText('-' + f.d, cx + 1, yy - 8 - (30 - f.t) + 1); c.fillStyle = '#ff6a50'; c.fillText('-' + f.d, cx, yy - 8 - (30 - f.t)); }
      });
      drawSide(us, true); drawSide(foes, false);
      for (const f of st2.fx) f.t--; st2.fx = st2.fx.filter((f) => f.t > 0);
      if (st2.gift > 0) { st2.gift--; const t = 1 - st2.gift / 40, gx = w * .3 + t * w * .4, gy = ground - 40 * sc * .5 - Math.sin(t * Math.PI) * 40; c.fillStyle = '#1a0f1c'; c.fillRect(gx - 7, gy - 7, 14, 14); c.fillStyle = '#e8b04a'; c.fillRect(gx - 6, gy - 6, 12, 12); c.fillStyle = '#c83a3a'; c.fillRect(gx - 1, gy - 6, 2, 12); c.fillRect(gx - 6, gy - 1, 12, 2); }
      /* шкала настроения переговоров */
      if (x.mode === 'talk') { const v = clamp(.5 + st2.mood / 12, 0, 1); c.fillStyle = 'rgba(20,10,20,.7)'; c.fillRect(w * .3, 12, w * .4, 10); c.fillStyle = v >= .5 ? '#7ad860' : '#ff5a46'; c.fillRect(w * .3 + 2, 14, (w * .4 - 4) * v, 6); }
      return { txt: st2.txt, done: st2.done && st2.step >= steps.length };
    }
    return { draw, finish: () => { x.watch = false; return resolve(x); } };
  }

  /* ---------- сохранение ---------- */
  function exportState() { return { lands: st.lands, hist: st.hist, next: st.next, open: st.open, exps: st.exps.map((x) => { const o = Object.assign({}, x); o.on = x.on.map((e) => e.id); o.dead = x.dead.map((e) => e.id); o.abroad = x.abroad.map((e) => e.id); delete o.plan; o.watch = false; return o; }) }; }
  function importState(d, person) {
    fresh(); if (!d) return; S = S || Sim;
    if (d.lands) for (const l of d.lands) { const q = st.lands.find((z) => z.k === l.k); if (q) Object.assign(q, l); }
    st.hist = d.hist || []; st.next = d.next || 1; st.open = !!d.open;
    for (const x of d.exps || []) { x.on = (x.on || []).map(person).filter(Boolean); x.dead = (x.dead || []).map(person).filter(Boolean); x.abroad = (x.abroad || []).map(person).filter(Boolean); for (const e of x.on) if (x.abroad.indexOf(e) < 0) e.away = x.id; if (x.ph === 'act') x.plan = null; st.exps.push(x); }
  }
  function clear() { fresh(); }
  function status() { return st.exps.map((x) => { const L = defOf(landOf(x.land)); return { id: x.id, land: L.n, mode: x.mode, ph: x.ph, prog: x.ph === 'out' ? 0 : x.ph === 'go' ? x.t / x.T : x.ph === 'act' ? 1 : 1 - x.t / x.T, n: all(x).length }; }); }
  function info(id) { const l = landOf(id); if (!l) return null; const L = defOf(l); return { id, n: L.n, d: L.d, st: l.st, stN: STATE[l.st], mood: l.mood, pw: L.pw, wl: L.wl, tm: L.tm, days: Math.round(travel(l) / YEAR * 10) / 10, busy: st.exps.some((x) => x.land === id) }; }
  return { st, cb, LANDS, STATE, HOME, unlocked, canGo, power, charm, chance, send, board, aboard, byId, step, resolve, scene, drawMap, exportState, importState, clear, status, info, landOf, defOf, all, YEAR };
})();
