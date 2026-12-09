'use strict';
/* ПИКСЕЛИЯ — жизнь человечков: имена, возраст, дети, занятия и отношения.
   Работает поверх ядра: вызывается из stepEnts для людей (не зомби). Человечек сам выбирает занятие по времени суток, возрасту и окружению:
   гуляет, отдыхает, спит (ночью, лучше дома), разжигает костёр и греется у него, рубит деревья (дерево падает само), рыбачит, строит дом,
   болтает с другими, влюбляется, заводит детей; дети играют и ходят за родителями, пожилые медленнее. Текущее занятие видно в карточке. */
const Life = (function () {
  const MN = ['Иван', 'Пётр', 'Алёша', 'Миша', 'Саша', 'Дима', 'Гена', 'Лёва', 'Костя', 'Тимур', 'Фёдор', 'Борис', 'Макс', 'Рома', 'Егор', 'Стёпа', 'Вова', 'Коля', 'Артём', 'Денис', 'Глеб', 'Илья', 'Кирилл', 'Матвей', 'Никита', 'Олег', 'Паша', 'Савва', 'Тихон', 'Ярослав', 'Арсений', 'Богдан', 'Вадим', 'Гоша', 'Данила', 'Ефим', 'Захар', 'Игнат', 'Лука', 'Марк', 'Назар', 'Остап', 'Платон', 'Родион', 'Семён', 'Тарас', 'Устин', 'Филипп', 'Харитон', 'Эмиль', 'Юра', 'Яша', 'Антон', 'Веня', 'Гриша', 'Добрыня', 'Елисей', 'Женя', 'Кузьма', 'Мирон'];
  const FN = ['Маша', 'Аня', 'Катя', 'Лена', 'Оля', 'Даша', 'Соня', 'Вера', 'Нина', 'Юля', 'Ира', 'Зоя', 'Рита', 'Лиза', 'Надя', 'Мила', 'Алиса', 'Таня', 'Варя', 'Галя', 'Дуня', 'Ева', 'Злата', 'Инна', 'Кира', 'Лада', 'Майя', 'Ника', 'Полина', 'Рая', 'Света', 'Тоня', 'Ульяна', 'Фрося', 'Христина', 'Эля', 'Яна', 'Агата', 'Божена', 'Василиса', 'Глаша', 'Дарина', 'Есения', 'Жанна', 'Ксюша', 'Люба', 'Марфа', 'Настя', 'Олеся', 'Поля', 'Роза', 'Стеша', 'Тая', 'Уля', 'Фая', 'Юна', 'Ася', 'Вика', 'Лера', 'Мирра'];
  /* склонение имени: r — кого (от Олега), d — кому (к Еве), v — кого (ждёт Еву), t — кем (с Тимуром), p — о ком (женат на Еве). Незнакомое (с пробелом, латиница, на о/е/и/у) — как есть */
  const NM_ST = { 'Пётр': 'Петр' };
  function nm(e, c) {
    const n = e && e.name; if (!n || !/^[А-ЯЁ][а-яё]+$/.test(n)) return n || '';
    const l = n.slice(-1), st = n.slice(0, -1), p = st.slice(-1);
    if (n.endsWith('ия')) return st + { r: 'и', d: 'и', v: 'ю', t: 'ей', p: 'и' }[c];
    if (l === 'я') return st + { r: 'и', d: 'е', v: 'ю', t: st.endsWith('ь') ? 'ёй' : 'ей', p: 'е' }[c];
    if (l === 'а') return st + { r: 'гкхжшчщ'.includes(p) ? 'и' : 'ы', d: 'е', v: 'у', t: 'жшчщц'.includes(p) ? 'ей' : 'ой', p: 'е' }[c];
    if (e.fem) return n;
    if (l === 'й' || l === 'ь') return st + { r: 'я', d: 'ю', v: 'я', t: 'ем', p: n.endsWith('ий') ? 'и' : 'е' }[c];
    if ('оеиуюэы'.includes(l)) return n;
    const b = NM_ST[n] || n; return b + { r: 'а', d: 'у', v: 'а', t: 'жшчщц'.includes(l) ? 'ем' : 'ом', p: 'е' }[c];
  }
  /* «с Тимуром», но «со Стёпой», «со Светой» */
  const snm = (e) => (/^[СЗШЖЩ][^аеёиоуыэюяй]/.test((e && e.name) || '') ? 'со ' : 'с ') + nm(e, 't');
  const FEMFORM = { dress: 1, tail: 1, granny: 1, belle: 1 };
  const AGE_STEP = 1 / 1800;   /* год жизни = 30 секунд */
  let nextId = 1, S = null;
  const rr = (n) => S.rn(n), rf = () => S.rnd();
  const ageScale = (a) => a >= 16 ? 1 : Math.max(.58, .58 + .42 * (a - 2) / 14);
  const stageOf = (a) => a < 4 ? 'малыш' : a < 14 ? 'ребёнок' : a < 20 ? 'подросток' : a < 62 ? 'взрослый' : 'пожилой';
  const yearsWord = (n) => { const m = n % 100, d = n % 10; return (m > 10 && m < 15) ? 'лет' : d === 1 ? 'год' : (d >= 2 && d <= 4) ? 'года' : 'лет'; };
  const sgn = (v) => v < 0 ? -1 : 1;
  /* повернуться к цели, только если она дальше полклетки: иначе крошечные сдвиги разворачивают туда-сюда каждый кадр (дёрганье на месте) */
  const face = (e, dx) => { if (dx > .5) e.dir = 1; else if (dx < -.5) e.dir = -1; };
  const byId = (id) => { if (id == null) return null; const L = S.ents; for (let i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return (typeof Flight !== 'undefined' && Flight.crewById(id)) || (typeof World !== 'undefined' ? World.byId(id) : null); };   /* экипаж в полёте — не в мире, но жив: дом и семья за ним */
  const alive = (o) => o && !o.dying && !o.z && !o.npc;
  const CAUSE = { gas: 'отравлен газом', slain: 'убит в бою', burn: 'сгорел', drown: 'утонул', fall: 'разбился при падении', crush: 'раздавлен', blast: 'погиб от взрыва', shock: 'убит током', melt: 'растворился в кислоте', freeze: 'замёрз', hunger: 'умер от голода', old: 'умер от старости' };
  /* фоновые значки (болтовня, нотки, сон, искорки, монетки) не дублируются у соседей — иначе над толпой сплошные пузыри; сердце, тревога, слёзы и еда — всегда */
  const QUIET_EMO = new Set(['talk', 'note', 'zzz', 'spark', 'money']);
  const emote = (e, k, t) => { if (QUIET_EMO.has(k) && S && S.ents.some((o) => o !== e && o.emo && o.emo.k === k && o.emo.t > 20 && Math.abs(o.x - e.x) < 9 && Math.abs(o.y - e.y) < 8)) return; e.emo = { k, t: t || 90 }; };
  /* причина смерти в женском роде: сгорел → сгорела, разбился → разбилась, убит → убита */
  const femWhy = (e, w) => !e.fem ? w : w.replace(/погиб(?=\s|$)/g, 'погибла').replace(/ился(?=\s|$)/g, 'илась').replace(/(ел|ул|ер|ёрз)(?=\s|$)/g, (m) => m === 'ёрз' ? 'ёрзла' : m === 'ер' ? 'ерла' : m + 'а').replace(/(ен|ит)(?=\s|$)/g, '$1а');

  /* ---------- создание ---------- */
  /* имя, которого нет у живых (если все заняты — любое) */
  function freeName(fem) { const L = fem ? FN : MN, used = new Set(S.ents.filter((o) => alive(o) && o.name).map((o) => o.name)), free = L.filter((n) => !used.has(n)); return (free.length ? free : L)[rr(free.length ? free.length : L.length)]; }
  function init(e, x) {
    S = S || Sim; x = x || {};
    e.id = nextId++;
    const form = e.form || 'ref';
    { const PF = (typeof People !== 'undefined' && People.FORMS[form]) || {}; e.fem = x.fem !== undefined ? !!x.fem : (FEMFORM[form] || PF.femOnly ? true : PF.maleOnly ? false : rf() < .5); }
    e.name = x.name || freeName(e.fem);
    if (x.barb) e.barb = 1;   /* варвар-налётчик (Town: банды) */
    e.age = x.age !== undefined ? x.age : (form === 'elder' || form === 'granny' ? 66 + rf() * 16 : x.kid ? 4 + rf() * 7 : (rf() < .88 ? 18 + 24 * Math.pow(rf(), 1.5) : 42 + rf() * 22));   /* взрослые: в основном молодые (18–30 чаще всего), пожилые — редко */
    REG.set(e.id, e);
    e.rel = {}; e.mate = null; e.mst = 0; e.par = x.par == null ? null : x.par; e.par2 = x.par2 == null ? null : x.par2; e.task = null; e.txt = 'Осматривается'; e.tt = 0; e.goal = null; e.sleep = 0; e.t2 = 0; e.chatWith = null; e.emo = null;
    e.spdk = 1; e.cha = rf(); e.money = rr(6); e.prof = null; e.soc = null; e.home = null; e.fin = null; e.nav = null; e.doorT = 0;
  }
  function describe(e) {
    if (e.npc) return [e.dying ? (e.npc === 'robot' ? 'Сломан' : 'Мёртв') : (e.txt || ''), 'Прочность: ' + Math.max(0, Math.round(e.hp)) + ' из ' + Math.round((e.ab && e.ab.hp) || 100)];
    const a = Math.floor(e.age || 0), mate = byId(e.mate), par = byId(e.par);
    if (e.dying && !e.z) {
      const l = [a + ' ' + yearsWord(a) + (e.fem ? ', она' : ', он'), (e.fem ? 'Погибла: ' : 'Погиб: ') + femWhy(e, e.why || CAUSE[e.dying] || '—')];
      if (e.dead) { const c = byId(e.claim); l.push(c && alive(c) && c.bt === e.id ? 'Его хоронит ' + c.name : (e.dying === 'drown' || e.sub > 2) ? 'Тело в воде' : 'Тело ждёт похорон'); }
      return l;
    }
    let st = e.txt; if (e.burn > 0) st = 'Горит!'; else if (e.swim) st = 'Плывёт'; else if (e.stun > 0 && !e.sleep) st = 'Ошеломлён';
    const lines = [a + ' ' + yearsWord(a) + ' · ' + stageOf(e.age) + (e.fem ? ', она' : ', он')];
    lines.push('Занятие: ' + (e.dying ? 'умирает' : e.z ? 'Зомби: ищет живых' : st || '—'));
    if (typeof Town !== 'undefined' && e.prof) lines.push((Town.PROF[e.prof] || Town.PROF.none).n + ' · ' + (e.money | 0) + ' мон.');
    if (mate) lines.push((e.mst === 2 ? (e.fem ? 'Замужем за ' + nm(mate, 't') : 'Женат на ' + nm(mate, 'p')) : 'Встречается ' + snm(mate)));
    { const ps = parentsOf(e); if (ps.length) lines.push('Родители: ' + ps.map((p) => p.name + (p.dying ? ' †' : '')).join(', ')); }
    let fr = 0; for (const k in e.rel) if (e.rel[k] >= 2) fr++; if (fr) lines.push('Друзей: ' + fr);
    return lines;
  }

  /* ---------- мир вокруг ---------- */
  const solidAt = (i) => { const t = S.A.type[i]; return t !== E.AIR && (KIND[t] === K.SOLID || KIND[t] === K.POWDER); };
  function nearTree(e) {
    const A = S.A, W = S.W, fy = Math.round(e.y); let best = null, bd = 1e9;
    for (let dx = -60; dx <= 60; dx++) {
      const x = Math.floor(e.x) + dx; if (x < 2 || x >= W - 2 || Math.abs(dx) < 3 || Math.abs(dx) >= bd) continue;
      for (let y = fy - 3; y <= fy + 2; y++) {
        const i = y * W + x;
        if (A.type[i] === E.WOOD && A.aux[i] !== 0 && A.burn[i] === 0 && solidAt(i + W) && !(A.type[i + W] === E.WOOD && A.aux[i + W] !== 0)) { if (fireAround(x, y)[0] + fireAround(x, y)[1] > 2) break; best = { x, y }; bd = Math.abs(dx); break; }
      }
    }
    return best;
  }
  /* водоём: сколько клеток воды связано с этой (до 200) и какая глубина (рыбу ловят только там, где воды много) */
  function pond(i0) {
    const A = S.A, W = S.W, q = [i0], seen = new Set([i0]); let top = 1e9, bot = 0;
    while (q.length && seen.size < 200) { const i = q.pop(), y = (i / W) | 0; if (y < top) top = y; if (y > bot) bot = y; for (const j of [i - 1, i + 1, i - W, i + W]) if (!seen.has(j) && (A.type[j] === E.WATER || A.type[j] === E.BRINE)) { seen.add(j); q.push(j); } }
    return { n: seen.size, deep: bot - top + 1 };
  }
  /* ближайшая вода, к которой можно подойти: в 50 клетках, от 3 выше ног до 12 ниже (у берега и в низинке); прямо у ног — тоже.
     minN — сколько клеток воды нужно (для рыбалки — пруд, а не лужа) */
  function nearWater(e, minN, minDeep, R) {
    const A = S.A, W = S.W, fy = Math.round(e.y), cx = Math.floor(e.x); let best = null, bd = 1e9; R = R || 50;
    for (let dx = -R; dx <= R; dx++) {
      const x = cx + dx; if (x < 4 || x >= W - 4 || Math.abs(dx) >= bd) continue;
      for (let y = Math.max(2, fy - (R > 60 ? 25 : 3)); y <= Math.min(S.H - 2, fy + (R > 60 ? 45 : 12)); y++) { const i = y * W + x; if (A.type[i] === E.WATER && A.type[i - W] === E.AIR) {   /* далёкий поиск — и в низине под горой */
        { let open = true; for (let yy = y - 1; yy > 1; yy--) if (roofCell(yy * W + x)) { open = false; break; } if (!open) break; }   /* вода под открытым небом (не подземное озеро под ногами) */
        if (minN) { const p = pond(i); if (p.n < minN || p.deep < (minDeep || 1)) break; }
        best = { x: Math.abs(dx) <= 2 ? e.x : x - sgn(dx) * 2, wx: x }; bd = Math.abs(dx); break; } }
    }
    return best;
  }
  function flatSite(e) {
    const A = S.A, W = S.W, fy = Math.round(e.y);
    for (const off of [14, -23, 22, -31, 30]) {
      const x0 = Math.floor(e.x) + off; if (x0 < 3 || x0 + 9 >= W - 3) continue;
      let g = -1, ok = true;
      for (let k = 0; k < 9 && ok; k++) {
        let gy = -1; for (let y = fy - 4; y <= fy + 5; y++) if (solidAt(y * W + x0 + k)) { gy = y; break; }
        if (gy < 0 || (g >= 0 && gy !== g)) ok = false; else g = gy;
        for (let y = g - 15; y < g && ok; y++) { if (y < 2 || A.type[y * W + x0 + k] !== E.AIR) ok = false; }
      }
      if (ok) return { x0, g };
    }
    return null;
  }
  const homeNear = (e) => S.homes.find((h) => Math.abs(h.x - e.x) < 90);
  const campNear = (e) => S.camps.find((c) => Math.abs(c.x - e.x) < 70 && !c.out);
  /* ---------- режим «Реализм» (Sim.realism; в «Аркаде» всё как раньше) ----------
     Ничего из пустоты: дерево — сколько древесины в срубленном дереве, камень — сколько выбили, еда — птицы, рыба
     (только в большом водоёме), огород, съедобные травы и цветы (срываются), вода убывает из водоёма, костру нужны дрова.
     Голод и холод ранят и убивают; голодный бросает дела ради еды, замёрзший ищет тепло; запасы общества — общие */
  const REAL = () => !!(S && S.realism);
  const nowDay = () => (typeof Sky !== 'undefined' ? Sky.day + Sky.time : 0);
  const hungerOf = (e) => { const n = nowDay(); if (e.meal == null) e.meal = n; return n - e.meal; };
  /* добыча: в общество, а у одиночки — в свой мешок */
  /* добыча из рук — в запасы общества: камень, железо (в казну, как раньше) */
  /* где дом: своя комната, иначе середина своей деревни */
  const homeX = (e) => { if (!HAS()) return null; const hh = Town.homeOf(e); if (hh) return hh.b.x0 + hh.b.w / 2; const sc = Town.byId(e.soc), c = sc && Town.center(sc); return c != null && isFinite(c) ? c : null; };
  const loadN = (e) => { let n = 0; if (e.load) for (const k in e.load) n += e.load[k] || 0; return n; };
  function depositLoad(e) {
    const ld = e.load; if (!ld) return; e.load = null; e.haulTry = 0; if (e.hold && e.hold.k === 'ore') e.hold = null;
    const sc = HAS() && Town.byId(e.soc), NM = { stone: 'камня', metal: 'железа', wood: 'дерева', food: 'еды' }, got = [];
    for (const k in ld) { const n = ld[k]; if (!n) continue; got.push(n + ' ' + (NM[k] || k)); if (!sc) { e.stash = e.stash || {}; e.stash[k] = (e.stash[k] || 0) + n; } else if (k === 'metal') sc.bank += n; else Town.give(e, k, n); }
    if (got.length) { emote(e, 'money', 70); if (S.sfx) S.sfx('pop', .5); plog(e, 'Сложил' + (e.fem ? 'а' : '') + ' в сундук общины: ' + got.join(', ')); }
  }
  function gain(e, res, n) { if (n <= 0) return; if (HAS() && e.soc != null && Town.byId(e.soc)) { const ld = e.load || (e.load = {}); ld[res] = (ld[res] || 0) + n; }   /* добыча — в руки, запасом станет в сундуке общины (depositLoad) */ else { e.stash = e.stash || {}; e.stash[res] = (e.stash[res] || 0) + n; } }
  function foodFor(e) { const sc = HAS() && e.soc != null ? Town.byId(e.soc) : null; return (sc ? sc.food || 0 : 0) + ((e.stash && e.stash.food) || 0); }
  /* что у человека в руке, когда он ест (people.js рисует и обкусывает): у своих домов — хлеб, пирог, сыр; в диком краю — мясо на кости, рыба, ягоды */
  const MEAL_WILD = ['leg', 'fish', 'apple', 'berries', 'leg', 'carrot'], MEAL_TOWN = ['bread', 'apple', 'pie', 'cheese', 'leg', 'carrot', 'bread'], MEAL_TABLE = ['bowl', 'plate', 'bowl', 'plate'];
  function mealKind(e, table) {
    const v = (e.id * 7 + Math.floor(nowDay() * 3)) >>> 0;
    if (table) return MEAL_TABLE[v % MEAL_TABLE.length];
    const town = HAS() && e.soc != null && Houses.list.some((q) => q.soc === e.soc && q.done && !q.ruin);
    const L = town ? MEAL_TOWN : MEAL_WILD; return L[v % L.length];
  }
  function eatNow(e) {
    const sc = HAS() && e.soc != null ? Town.byId(e.soc) : null;
    if (e.stash && e.stash.food >= 1) e.stash.food -= 1; else if (sc && (sc.food || 0) >= .6) sc.food -= .6; else return false;
    if (e.task === 'eat' && e.phase === 'do') e.fullT = 80;   /* доел за столом — сыт, гладит живот */
    else if (!e.sleep && !e.dying) e.snack = { k: mealKind(e, false), t: 0, n: 170 };   /* ест на ходу (ребёнка кормят взрослые) — видно, как жуёт */
    e.meal = nowDay(); e.hp = Math.min((e.ab && e.ab.hp) || 100, e.hp + 6); emote(e, 'meat', 60); return true;
  }
  /* температура у тела: воздух вокруг (костёр греет воздух), в своём доме теплее */
  function bodyT(e) {
    const W = S.W, x = Math.floor(e.x), y = Math.round(e.y) - 6; if (x < 1 || x >= W - 1 || y < 1 || y >= S.H - 1) return AMB;
    let t = S.A.Tm[y * W + x]; if (e.room || (HAS() && Houses.where && (() => { const w = Houses.where(e); return w && w.b && w.b.done && !w.b.ruin; })())) t += 12;
    return t;
  }
  /* раз в полсекунды: голод (после ~1,2 дня без еды) и холод (тело ниже +4°) ранят; дети и старики мёрзнут сильнее */
  function survive(e) {
    const h = hungerOf(e), T = bodyT(e), frail = e.age < 12 || e.age >= 62 ? 1.35 : 1;
    if (h > .7 && (e.age < 14 || e.sleep || e.fight || h > 1.4) && foodFor(e) >= .6) eatNow(e);   /* детей кормят взрослые; сильно голодный ест на ходу */   /* детей кормят взрослые; спящего будят поесть утром — пусть ест */
    else if (h > .7 && e.stash && e.stash.food >= 1 && e.task !== 'eat') eatNow(e);
    const hd = h > 1.2 ? (.2 + (h - 1.2) * .3) : 0, cd = T < 4 ? (4 - T) * .03 * frail : 0;   /* мороз −1° без тепла: ~0,3 здоровья в секунду (полтора дня без огня) */
    e.cold = cd > 0 ? Math.min(10, (e.cold || 0) + 1) : Math.max(0, (e.cold || 0) - 2); e.starve = hd > 0;
    if (!hd && !cd) return;
    e.hp -= hd + cd; if ((S.frame + e.id) % 600 === 0) emote(e, cd > hd ? 'down' : 'meat', 60);
    if (e.hp <= 0 && !e.dying) { if (cd >= hd) S.die(e, 'freeze', 'замёрз'); else S.die(e, 'old', 'умер от голода'); }
  }
  /* место для костра: ровная безопасная площадка в 6–24 клетках (раньше — только ровно в 6, на склонах почти никогда) */
  function firePlace(e) { const hx = Math.floor(e.x), y = Math.round(e.y), lax = REAL() && (e.cold | 0) > 0; for (let d = 6; d <= (lax ? 40 : 24); d += 2) for (const sg of [1, -1]) { const x = hx + sg * d; if (x > 6 && x < S.W - 7 && safeFire(x, y, lax)) return x; } return null; }
  /* топливо для костра: дрова общества (2) или валежник рядом (опавшие листья и ветки) */
  function fuelFor(e, take) {
    const sc = HAS() && e.soc != null ? Town.byId(e.soc) : null;
    if (sc && (sc.wood || 0) >= 2) { if (take) sc.wood -= 2; return true; }
    if (e.stash && (e.stash.wood || 0) >= 2) { if (take) e.stash.wood -= 2; return true; }
    const A = S.A, W = S.W, fy = Math.round(e.y), got = [];
    for (let dx = -16; dx <= 16 && got.length < 4; dx++) for (let y = fy - 4; y <= fy + 1 && got.length < 4; y++) { const x = Math.floor(e.x) + dx; if (x < 1 || x >= W - 1) continue; const i = y * W + x; if (A.type[i] === E.LITTER || (A.type[i] === E.WOOD && A.aux[i] === 0 && !(HAS() && Houses.blocks && Houses.blocks(x, y)))) got.push(i); }
    if (got.length < 3) return false;
    if (take) for (const i of got) S.put(i, E.AIR);
    return true;
  }
  /* съедобное рядом: травы и цветы у земли (листва 6..17) — в 60 клетках */
  function nearForage(e) {
    const A = S.A, W = S.W, fy = Math.round(e.y); let best = null, bd = 61;
    for (let dx = -60; dx <= 60; dx++) { const x = Math.floor(e.x) + dx; if (x < 2 || x >= W - 2 || Math.abs(dx) >= bd) continue;
      for (let y = fy - 5; y <= fy + 1; y++) { const i = y * W + x; if (A.type[i] === E.LEAF && A.aux[i] >= 6 && A.aux[i] <= 17) { best = { x, y }; bd = Math.abs(dx); break; } } }
    return best;
  }
  /* связная вода у точки (для рыбалки в реализме: рыба живёт только в большом водоёме) */
  function waterBody(x, y, cap) {
    const A = S.A, W = S.W, i0 = y * W + x; if (A.type[i0] !== E.WATER && A.type[i0] !== E.BRINE) return 0;
    const seen = new Set([i0]), q = [i0]; while (q.length && seen.size < cap) { const i = q.pop(); for (const j of [i - 1, i + 1, i - W, i + W]) if (!seen.has(j) && (A.type[j] === E.WATER || A.type[j] === E.BRINE)) { seen.add(j); q.push(j); } }
    return seen.size;
  }
  /* горит ли костёр на самом деле: пламя или тлеющие поленья рядом с местом */
  function campLit(c) {
    const A = S.A, W = S.W, cx = Math.floor(c.x);
    for (let y = c.y - 5; y <= c.y + 1; y++) for (let x = cx - 3; x <= cx + 3; x++) { if (x < 1 || x >= W - 1 || y < 1 || y >= S.H - 1) continue; const i = y * W + x; if (A.type[i] === E.FIRE || A.burn[i] !== 0) return true; }
    return false;
  }
  /* сухая земля в столбце x около высоты y0: поверхность (твёрдое или сыпучее под воздухом), не под водой; null — нет */
  function dryGround(x, y0) {
    const A = S.A, W = S.W; x = Math.floor(x); if (x < 5 || x > W - 6) return null;
    for (let y = Math.max(2, Math.round(y0) - 16); y < Math.min(S.H - 2, Math.round(y0) + 16); y++) {
      const t = A.type[y * W + x], up = A.type[(y - 1) * W + x];
      if ((KIND[t] === K.SOLID || KIND[t] === K.POWDER) && (up === E.AIR || KIND[up] === K.GAS)) return y;
      if (KIND[t] === K.LIQUID) return null;
    }
    return null;
  }
  /* ночлег без своей комнаты. Раньше все бездомные шли «домой» к двери ближайшего дома (даже чужого) и каждую ночь
     толпились в одной точке. Теперь у каждого своё место (разнос по id): у горящего костра — кругом, в шалаше — не больше
     трёх, у своей деревни — по краю; только на сухой земле и не туда, куда в прошлые ночи не смог дойти (помнит ~3 дня) */
  /* суша в столбце x: сверху первым идёт твёрдое или сыпучее (не вода) */
  function dryTop(x) {
    const A = S.A, W = S.W; x = Math.floor(x); if (x < 5 || x > W - 6) return null;
    for (let y = 2; y < S.H - 2; y++) { const t = A.type[y * W + x]; if (t === E.AIR || KIND[t] === K.GAS) continue; return KIND[t] === K.LIQUID ? null : y; }
    return null;
  }
  /* ближайший берег: столбец с сушей, на 3 клетки вглубь суши */
  /* Раньше берег искался «сверху» (dryTop): в подземном озере берегом считалась каменная крыша пещеры — люди всю ночь
     упирались в стену. Теперь идём от человека в обе стороны по его уровню: столбец за столбцом, где можно встать
     (тело проходит, под ногами твёрдое; подъём до 11 клеток, спуск до 12) — до трёх сухих столбцов подряд; стена — конец пути */
  function shoreOf(e) {
    const A = S.A, W = S.W, fx = Math.floor(e.x), solid = (t) => KIND[t] === K.SOLID || KIND[t] === K.POWDER;
    const body = (x, y) => { for (let k = 0; k < 12; k++) if (solid(A.type[(y - k) * W + x])) return false; return true; };
    let best = null;
    for (const sd of [-1, 1]) {
      let y = Math.round(e.y), run = 0;
      for (let d = 1; d < 160; d++) {
        const x = fx + sd * d; if (x < 5 || x > W - 6) break;
        let ny = null;
        for (let q = 0; q <= 12 && ny == null; q++) for (const yy of q ? [y - q, y + q] : [y]) { if (yy < 14 || yy > S.H - 3 || (yy < y - 11)) continue; if (solid(A.type[(yy + 1) * W + x]) && body(x, yy)) { ny = yy; break; } }
        if (ny == null) break;
        y = ny; run = KIND[A.type[y * W + x]] === K.LIQUID || KIND[A.type[(y - 1) * W + x]] === K.LIQUID ? 0 : run + 1;
        if (run >= 3) { if (!best || d < best.d) best = { x: x + .5, d }; break; }
      }
    }
    return best ? best.x : null;
  }
  const inWater = (e) => { const i = Math.round(e.y - 3) * S.W + Math.floor(e.x); return KIND[S.A.type[i]] === K.LIQUID || KIND[S.A.type[i + S.W * 2]] === K.LIQUID; };
  function sleepSpot(e) {
    /* в воде спать нельзя — сначала к берегу (иначе всю ночь плавает «устраиваясь спать») */
    if (inWater(e) || dryTop(e.x) == null) { const sx = shoreOf(e); if (sx != null) return { x: sx, why: 'Плывёт к берегу на ночлег' }; }
    const bad = (x) => (e.badSleep || []).some((b) => Math.abs(b.x - x) < 7 && S.frame - b.f < 38000);
    const slot = (((e.id * 7) % 9) - 4) * 2.4, ok = (x) => !bad(x) && dryGround(x, e.y) != null;
    const c = S.camps.find((q) => !q.out && Math.abs(q.x - e.x) < 70);
    if (c) { const x = c.x + (slot >= 0 ? 1 : -1) * (7 + Math.abs(slot) * .8); if (ok(x)) return { x, why: 'Ложится спать у костра' }; }
    const h = S.homes.find((q) => q.b == null && Math.abs(q.x - e.x) < 90 && !bad(q.x) && S.ents.filter((o) => o !== e && o.task === 'sleep' && o.sleepAt != null && Math.abs(o.sleepAt - q.x) < 4).length < 3);
    if (h) return { x: h.x + slot * .3, why: 'Идёт спать в шалаш' };
    if (e.soc != null && typeof Town !== 'undefined' && Town.byId) { const s = Town.byId(e.soc); if (s && Town.members(s).length > 1) { const hs = HAS() ? Houses.list.filter((q) => q.soc === s.id && !q.ruin) : [], cx = hs.length ? hs.reduce((t, q) => t + q.x0 + q.w / 2, 0) / hs.length : Town.center(s);   /* у своих домов (середина жителей на войне уезжает к фронту) */ if (Math.abs(cx - e.x) < 120) { const x = cx + slot * 1.7; if (ok(x)) return { x, why: s.barb ? 'Устраивается на ночлег у своих' : 'Идёт спать к своим' }; } } }
    return null;
  }
  /* место у костра: 7–9 клеток от огня, на той стороне, где меньше людей, и не вплотную к соседу */
  function campSeat(e, c) {
    let best = null, bs = 1e9;
    for (const side of [-1, 1]) for (const d of [8, 9, 10, 11]) {
      const x = c.x + side * d; if (x < 3 || x > S.W - 4) continue;
      const crowd = S.ents.filter((o) => o !== e && alive(o) && (o.task === 'camp' || o.task === 'dance') && Math.abs((o.goal != null ? o.goal : o.x) - x) < 3).length;
      const sc = crowd * 10 + (d - 8) + Math.random();
      if (sc < bs) { bs = sc; best = x; }
    }
    return best == null ? c.x + 8 : best;
  }
  /* огонь рядом, кроме самого кострища (оно в ямке, обложено камнями): трава загорелась, пламя сползло — человек уходит */
  function fireNear(e) {
    const A = S.A, W = S.W, x0 = Math.floor(e.x), y0 = Math.round(e.y);
    for (let y = y0 - 5; y <= y0 + 1; y++) for (let x = x0 - 6; x <= x0 + 6; x++) {
      if (x < 1 || x >= W - 1 || y < 1 || y >= S.H - 1) continue; const i = y * W + x;
      if (!(A.type[i] === E.FIRE || A.burn[i] !== 0)) continue;
      if (S.camps.some((c) => Math.abs(x - c.x) < 2.6 && y >= c.y - 6 && y <= c.y + 1) && Math.abs(x - e.x) > 4) continue;
      return x;
    }
    return null;
  }
  /* впереди огонь (пламя, горящее или раскалённое) — в 2–4 клетках по ходу, на высоте тела */
  /* костёр на пути к цели (цель за ним): прыгает через огонь, а не разворачивается */
  function passCamp(e, c) { if (e.goal == null || e.phase !== 'go' || sgn(e.goal - e.x) !== sgn(c.x - e.x) || Math.abs(e.goal - c.x) < 4) return false; e.dir = sgn(c.x - e.x) || e.dir; e.idle = 0; if (Math.abs(c.x - e.x) < 4.5 && !e.air) e.jump = true; return true; }
  function fireAhead(e) {
    const A = S.A, W = S.W, y0 = Math.round(e.y), d = e.dir < 0 ? -1 : 1;
    for (let k = 2; k <= 6; k++) { const x = Math.floor(e.x) + d * k; if (x < 1 || x >= W - 1) continue; for (let y = y0 - 5; y <= y0; y++) { if (y < 1) continue; const i = y * W + x; if (A.type[i] === E.FIRE || A.burn[i] !== 0 || A.Tm[i] > 150) return true; } }
    return false;
  }
  /* первая помощь: погибшего только что (не от старости, не сгоревшего дотла, не растворённого) можно откачать — врач чаще, другие реже */
  const REVIVE_OK = { fall: 1, slain: 1, blast: 1, shock: 1, crush: 1, drown: 1, freeze: 1, burn: 1 };
  function rescuable(o) { return !!(o && o.dead && !o.z && !o.barbDead && REVIVE_OK[o.dying] && !o.charred && !o.acid && !o.revived && S.frame - (o.deadAt || 0) < 700 && !(o.sub > 2)); }
  function victimNear(e, r) {
    let best = null, bd = r;
    for (const o of S.ents) { if (!rescuable(o) || (e.cantReach && e.cantReach === o.id)) continue; const h = byId(o.healBy); if (h && h !== e && alive(h) && h.task === 'heal' && (h.prof === 'doctor' || e.prof !== 'doctor')) continue;   /* врач подменяет случайного помощника */ const d = Math.abs(o.x - e.x) + Math.abs(o.y - e.y); if (d < bd) { bd = d; best = o; } }
    return best;
  }
  /* место для нового дерева: ровная земля, вдали от домов, огородов, лавочек, костров, шахт и других деревьев */
  function treeSpot(e) {
    const W = S.W, A = S.A;
    for (let d = 8; d < 90; d += 3) for (const sg of rf() < .5 ? [1, -1] : [-1, 1]) {
      const x = Math.round(e.x + sg * d); if (x < 8 || x > W - 9) continue;
      const g = graveGround(x, Math.round(e.y)); if (g < 0 || Math.abs(g - Math.round(e.y)) > 3) continue;
      if (A.type[(g + 1) * W + x] !== E.EARTH && A.type[(g + 1) * W + x] !== E.MUD) continue;
      if (typeof Houses !== 'undefined' && Houses.list.some((h) => x > h.x0 - 12 && x < h.x0 + h.w + 12)) continue;
      if (typeof Works !== 'undefined' && (Works.gardens.some((q) => q.beds.some((b) => Math.abs(b.x - x) < 10) || (q.wx != null && Math.abs(q.wx - x) < 12)) || Works.benches().some((b) => Math.abs(b.x - x) < 12) || Works.mines.some((m) => Math.abs(m.x0 - x) < 14) || Works.docks.some((o) => Math.abs(o.x0 - x) < 12))) continue;
      if (S.camps.some((c) => Math.abs(c.x - x) < 16) || S.graves.some((q) => Math.abs(q.x - x) < 4)) continue;
      let tree = false; for (let yy = g - 30; yy <= g && !tree; yy++) for (let xx = x - 9; xx <= x + 9; xx++) { if (yy < 1 || xx < 1 || xx >= W - 1) continue; const i = yy * W + xx, t = A.type[i]; if ((t === E.WOOD && A.aux[i] !== 0) || t === E.SPROUT || t === E.LEAF) { tree = true; break; } }
      if (!tree) return { x, g };
    }
    return null;
  }
  /* ---------- настроение: число от −10 до 10 из того, что с человеком на самом деле: еда, вода, дом, любовь, друзья, горе, раны,
     страх, война, ссоры, погода и холод, недавние радости. Меняется плавно; главная причина показывается в карточке ---------- */
  function moodTick(e) {
    if (e.z || e.dying) return;
    const s = HAS() ? Town.byId(e.soc) : null, m = s ? Town.members(s).length : 0, sea = (typeof Sky !== 'undefined' && Sky.Y) ? Sky.Y.season : 1;
    let v = (((e.seed | 0) % 5) - 2) * .4; const why = [];
    const add = (k, t) => { v += k; why.push([k, t]); };
    if (s && m) {
      { const now = typeof Sky !== 'undefined' ? Sky.day + Sky.time : 0; if (e.meal == null) e.meal = now; const h = now - e.meal;   /* голод — по тому, когда сам последний раз ел */
        if (h > 2) add(-4, 'голодает'); else if (h > 1) add(-2, 'давно не ел' + (e.fem ? 'а' : '')); else if (h < .4) add(.8, 'сыт' + (e.fem ? 'а' : '')); }
      if ((s.food || 0) < m * .3) add(-.8, 'в деревне мало еды');
      if ((s.water || 0) < m * .2) add(-1, 'мало воды');
      if (s.war && Object.values(s.war).some(Boolean)) add(-2.5, 'война');
    }
    if (e.age >= 18 && HAS()) { if (!Town.homeOf(e)) add(-1.5, 'нет своего дома'); else add(.6, 'свой дом'); }
    /* жизнь на улице старит: без своего дома копятся годы износа, зимой под открытым небом — втрое быстрее (у костра вдвое меньше);
       зимой подолгу на морозе и с домом — понемногу. Добавляются к возрасту в риске умереть от старости (think) */
    if (e.age >= 16 && HAS()) {
      const out = !e.room && e.task !== 'hearth', warm = e.task === 'camp' || e.task === 'fire' || e.task === 'dance', home = !!Town.homeOf(e);
      const k = !home ? (sea === 3 && out ? (warm ? .5 : 1) : .25) : (sea === 3 && out && !warm ? .1 : 0);
      if (k) e.rough = (e.rough || 0) + 60 * AGE_STEP * k;
    }
    const mt = byId(e.mate); if (mt && alive(mt)) add((e.rel[mt.id] || 0) >= 4 ? 2 : .5, 'любовь'); else if (e.age >= 22 && e.mate == null && (e.exes || []).length) add(-.8, 'одиночество');
    let fr = 0; for (const k in e.rel) if (e.rel[k] >= 3) { const o = byId(+k); if (o && alive(o)) fr++; } if (fr >= 2) add(1, 'друзья'); else if (fr === 0 && e.age >= 14) add(-1, 'нет друзей');
    if (e.griefT > S.frame) add(-1.5 - 4 * (e.griefT - S.frame) / 9000, 'горе');
    lossTick(e); if (e.depr) add(-3.5, 'депрессия');
    if (e.joyT > S.frame) add(1 + 3 * (e.joyT - S.frame) / 4000, e.joyWhy || 'радость');
    if (e.hp < 60) add(e.hp < 35 ? -4 : -2, 'ранен' + (e.fem ? 'а' : ''));
    if (e.fear > 0) add(-3, 'страх');
    if ((e.cold || 0) > 3) add(-3, 'мёрзнет');
    if (e.task === 'sulk' || e.task === 'quarrel') add(-3, 'ссора');
    if (typeof Persona !== 'undefined') Persona.mood(e, add);   /* весельчак, угрюмый, разбитое сердце, свидание */
    if (S.weather > 0 && !e.room && e.task !== 'shelter' && e.task !== 'shelterH') add(-.8, 'мокнет под дождём');
    if (sea === 3 && !e.room && e.task !== 'camp') add(-.7, 'мёрзнет');
    if (e.preg > 0) add(.8, 'ждёт ребёнка');
    if (e.sick) add(-3, 'болеет');
    if (S.drought) add(-1, 'засуха');
    v = Math.max(-10, Math.min(10, v));
    e.mood = e.mood == null ? v : e.mood + (v - e.mood) * .3;
    let best = null; for (const w of why) if (Math.sign(w[0]) === Math.sign(e.mood) && (!best || Math.abs(w[0]) > Math.abs(best[0]))) best = w;
    e.moodWhy = best ? best[1] : '';
  }
  const joy = (e, why, t) => { if (!e) return; e.joyT = S.frame + (t || 4000); e.joyWhy = why; };
  /* купец каравана: идёт к центру деревни, торгует до срока, потом уходит за край мира и пропадает */
  /* поход: идёт к краю карты и уходит из мира; на обратном пути — от края домой */
  function trekTick(e) {
    const t = e.trek; e.task = 'trek'; e.tt = 999; e.sleep = 0; e.phase = 'go'; e.room = null; e.nav = null;
    if (t.out) { e.txt = 'Уходит в поход: ' + t.to; e.goal = t.edge; if (Math.abs(e.x - t.edge) < 2 || S.frame > t.until) { if (typeof World !== 'undefined') World.board(e); else e.trek = null; } return; }
    e.txt = 'Возвращается домой'; e.goal = t.home; if (Math.abs(e.x - t.home) < 3 || S.frame > t.until) { e.trek = null; e.task = null; e.tt = 0; e.goal = null; e.phase = null; }
  }
  function caravanTick(e) {
    const c = e.caravan, s = HAS() ? Town.byId(c.soc) : null; e.task = 'caravan'; e.tt = 999; e.sleep = 0;
    if (S.frame > c.until || !s) { e.txt = 'Караван уходит'; e.phase = 'go'; e.goal = c.edge; if (Math.abs(e.x - c.edge) < 2) { const k = S.ents.indexOf(e); if (k >= 0) S.ents.splice(k, 1); } return; }
    const cx = Math.max(4, Math.min(S.W - 5, Town.center(s) + c.off));
    if (!c.arrived) { e.txt = 'Караван идёт в «' + s.name + '»'; e.phase = 'go'; e.goal = cx; if (Math.abs(e.x - cx) < 2) { c.arrived = true; if (c.lead) Town.caravanArrived(e); } return; }
    e.txt = 'Торгует'; e.phase = 'do'; e.goal = null; e.idle = 1; if (rf() < .006) emote(e, 'money', 60);
  }
  /* болезнь: держится день (с врачом в обществе — вдвое меньше), передаётся тем, кто рядом; переболевший больше не болеет.
     Без врача пожилой (60+) может не выздороветь */
  function infect(e) { const s = HAS() ? Town.byId(e.soc) : null, doc = s && Town.members(s).some((o) => o.prof === 'doctor' && alive(o)); const d = ((typeof Sky !== 'undefined' && Sky.Y && Sky.Y.daySec) || 240) * 60; e.sick = S.frame + (doc ? d * .5 : d); e.sickDoc = !!doc; emote(e, 'down', 120); plog(e, 'Заболел' + (e.fem ? 'а' : '')); }
  function sickTick(e) {
    e.spdk = (e.spdk || 1) * .7;
    if ((S.frame + e.id) % 60) return;
    if (S.frame > e.sick) {
      e.sick = 0; e.immune = true;
      if (!e.sickDoc && e.age >= 60 && rf() < .25) { S.die(e, 'old', 'умер' + (e.fem ? 'ла' : '') + ' от болезни'); return; }
      emote(e, 'heart', 90); plog(e, 'Выздоровел' + (e.fem ? 'а' : ''));
      if (HAS() && !S.ents.some((o) => o.sick && alive(o))) Town.note('Болезнь отступила', Town.byId(e.soc), true);
      return;
    }
    if (rf() < .15) emote(e, 'down', 60);
    for (const o of S.ents) if (o !== e && alive(o) && !o.sick && !o.immune && !o.z && o.name && Math.abs(o.x - e.x) < 5 && Math.abs(o.y - e.y) < 6 && rf() < .04) infect(o);
  }
  function startHeal(e, v) { const h = byId(v.healBy); if (h && h !== e && h.task === 'heal' && h.healT === v.id) { h.tt = 0; h.act = null; h.txt = 'Уступил врачу'; }
    start(e, 'heal', 'Бежит на помощь к ' + nm(v, 'd'), 800, v.x + (e.x < v.x ? -2.5 : 2.5)); e.dur = 240; e.healT = v.id; v.healBy = e.id; e.hurry = true; emote(e, 'alert', 60); }
  function revive(o, by) {
    o.dying = null; o.dead = false; o.dt = 0; o.deadAt = null; o.why = null; o.burn = 0; o.drown = 0; o.hp = 30; o.revived = true; o.task = null; o.tt = 0; o.fight = null;
    o.ko = 120; o.stun = Math.max(o.stun || 0, 120); o.claim = null; o.healBy = null; o.txt = 'Приходит в себя';
    emote(o, 'heart', 150); emote(by, 'spark', 150); joy(o, 'спасли от смерти', 6000); joy(by, 'спас' + (by.fem ? 'ла' : '') + ' человека', 5000);
    for (const w of S.ents) if (w !== o && w !== by && alive(w) && Math.abs(w.x - o.x) < 40 && !w.sleep) { emote(w, 'note', 100); if (!w.fight) w.cheerT = 50; }
    if (HAS()) Town.note((by.prof === 'doctor' ? 'Врач ' : '') + by.name + (by.fem ? ' спасла ' : ' спас ') + o.name + ': ' + (by.prof === 'doctor' ? 'откачал' + (by.fem ? 'а' : '') : 'оказал' + (by.fem ? 'а' : '') + ' первую помощь'), Town.byId(o.soc), true);
    plog(o, 'Вернули к жизни: спас' + (by.fem ? 'ла ' : ' ') + by.name); plog(by, (by.fem ? 'Спасла ' : 'Спас ') + o.name);
    for (const { o: k } of family(o)) if (k !== by && alive(k)) plog(k, o.name + ' снова жив' + (o.fem ? 'а' : '') + ' — ' + by.name + ' откачал' + (by.fem ? 'а' : ''));
  }
  /* ближайшее непогребённое тело, за которое ещё никто не взялся */
  function corpseNear(e) {
    let best = null, bd = 110;
    for (const o of S.ents) {
      if (!o.dead || o.z || o.barbDead || o.sub > 2 || (rescuable(o) && S.frame - (o.deadAt || 0) < 900)) continue;   /* варваров не хоронят — их тела исчезают сами (sim.js) */
      const c = byId(o.claim); if (c && alive(c) && c.task === 'bury' && c.bt === o.id) continue;
      const d = Math.abs(o.x - e.x) + Math.abs(o.y - e.y); if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  /* место для могилы: в стороне от домов (не ближе 8 клеток), не у причалов и шахт, на ровной сухой земле без деревьев;
     если кладбище уже есть — рядом с прежними могилами */
  function graveGround(x, y0) {
    const A = S.A, W = S.W;
    for (let y = Math.max(3, y0 - 30); y < Math.min(S.H - 2, y0 + 30); y++) {
      const i = y * W + x, t = A.type[i];
      if (t === E.AIR || KIND[t] === K.GAS || t === E.LEAF || t === E.SEED || t === E.SPROUT || t === E.SNOW || t === E.LITTER || t === E.FSEED || t === E.CONE) continue;
      if (KIND[t] === K.LIQUID || (t === E.WOOD && A.aux[i] !== 0)) return -1;
      return y - 1;
    }
    return -1;
  }
  function graveSpot(b, from, bad, blockSide) {
    const W = S.W, y0 = Math.round(b.y);
    const ok = (x) => {
      if (x < 5 || x > W - 6) return false;
      if (bad && bad.some((q) => Math.abs(q - x) < 6)) return false;
      if (blockSide && from != null && (x - from) * blockSide > 3) return false;   /* туда не пройти — ищет по эту сторону */
      if (typeof Houses !== 'undefined' && Houses.list.some((h) => x > h.x0 - 8 && x < h.x0 + h.w + 8)) return false;
      if (typeof Works !== 'undefined' && (Works.docks.some((d) => Math.abs(d.x0 - x) < 10) || Works.mines.some((m) => Math.abs(m.x0 - x) < 8))) return false;
      if (S.graves.some((g) => Math.abs(g.x - x) < 3) || S.ents.some((o) => o.task === 'bury' && o.grave != null && Math.abs(o.grave - x) < 3) || S.camps.some((c) => Math.abs(c.x - x) < 8)) return false;
      const g = graveGround(x, y0); if (g < 0 || Math.abs(g - y0) > 4) return false;   /* на уровне земли, не в яме и не в шахте */
      return Math.abs(graveGround(x - 1, g) - g) <= 1 && Math.abs(graveGround(x + 1, g) - g) <= 1;
    };
    for (const g of S.graves.slice().sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))) {   /* часто — в уже готовую могилу: так растёт семейная/общая */
      if (Math.abs(g.x - b.x) > 80 || (g.n || 1) >= 8 || rf() > .6 || (bad && bad.some((q) => Math.abs(q - g.x) < 3)) || (blockSide && from != null && (g.x - from) * blockSide > 3)) continue;
      if (Houses && Houses.list && Houses.list.some((h) => g.x > h.x0 - 4 && g.x < h.x0 + h.w + 4)) continue;
      return g.x;
    }
    const c = [];
    for (const g of S.graves) for (const dx of [3, -3, 6, -6, 9, -9]) c.push(g.x + dx);
    const cx = Math.round(from != null ? from : b.x);
    for (let d = from != null ? 4 : 10; d < 140; d += 2) c.push(cx + d, cx - d);
    for (const x of c) if (Math.abs(x - cx) < 150 && ok(x)) return x;
    return null;
  }
  /* к выбранному месту не пройти: другое место по эту сторону; нет — хоронит тут, если можно; иначе оставляет тело (заберёт другой) */
  function rerouteGrave(e) {
    const b = byId(e.bt); if (!b || !b.dead) { e.tt = 0; return; }
    const side = sgn(e.grave - e.x) || 1; (e.badGraves || (e.badGraves = [])).push(e.grave);
    let g = e.badGraves.length <= 3 ? graveSpot(b, e.x, e.badGraves, side) : null;
    if (g == null) { const here = Math.round(e.x + side * 2); const gg = graveGround(here, Math.round(e.y)); if (gg >= 0 && !(typeof Houses !== 'undefined' && Houses.list.some((h) => here > h.x0 - 4 && here < h.x0 + h.w + 4))) g = here; }
    if (g == null) { b.dragBy = null; e.grave = null; e.badGraves = null; e.tt = 0; e.txt = 'Не смог' + (e.fem ? 'ла' : '') + ' донести тело'; return; }
    e.grave = g; e.goal = Math.abs(g - e.x) < 3 ? null : g + (g > e.x ? -2.5 : 2.5); e.phase = e.goal == null ? 'do' : 'go'; e.gt = 0; e.gx = null; e.tt = Math.max(e.tt, e.goal == null ? e.dur || 160 : 1200);
    e.txt = 'Несёт ' + nm(b, 'v') + ' к другому месту';
  }
  /* могила: холмик земли и деревянный крест; тело убирается */
  function bury(e, c, gx0) {
    const W = S.W, A = S.A, gx = gx0 != null ? gx0 : Math.floor(c.x); let gy = Math.round(c.y);
    if (gx0 != null) { const g = graveGround(gx, Math.round(e.y)); if (g >= 0) gy = g; }
    S.ents.splice(S.ents.indexOf(c), 1);
    const at = (x, y, t) => { if (x < 2 || x >= W - 2 || y < 2) return; const i = y * W + x; if (A.type[i] === E.AIR) S.put(i, t); };
    /* одна могила на несколько человек: чем больше похоронено, тем она больше и богаче — холм шире, крест выше, потом каменное надгробие,
       потом обелиск с оградой */
    let gr = S.graves.find((q) => Math.abs(q.x - gx) <= 1);
    if (gr) { gr.n = (gr.n || 1) + 1; gr.names = (gr.names || [gr.name]).concat(c.name); gy = gr.y; } else { gr = { x: gx, y: gy, name: c.name, names: [c.name], n: 1 }; S.graves.push(gr); }
    gr.v = (gr.v || 0) + 1; if (typeof Sky !== 'undefined') gr.d = Sky.day + Sky.time;   /* день последнего погребения: от него могила ветшает (Works.gravesStep) */   /* сама могила — фоновый рисунок (Works.drawBg): ходить и строить не мешает */
    if (S.sfx) S.sfx('pop', .6);
    emote(e, 'cry', 160); e.txt = 'Похоронил ' + nm(c, 'v');
    for (const o of S.ents) if (o !== e && alive(o) && Math.abs(o.x - gx) < 20) { emote(o, 'cry', 120); if (o.fear > 0) o.fear = 0; }
  }
  /* депрессия: потери близких копятся (e.lossN, со временем забываются — полураспад ~6 лет); три-четыре смерти родных подряд —
     человек впадает в депрессию: грустит, меньше радуется и живёт меньше (Life.think — риск старости выше) */
  function loss(o, k) {
    if (!o || o.z || o.dying) return;
    o.lossN = (o.lossN || 0) + k;
    if (!o.depr && o.lossN >= 2.6 && o.age >= 10) { o.depr = 1; plog(o, 'Впал' + (o.fem ? 'а' : '') + ' в депрессию: слишком много смертей близких'); if (HAS()) Town.note(o.name + (o.fem ? ' впала' : ' впал') + ' в депрессию — слишком много потерь', Town.byId(o.soc)); }
  }
  function lossTick(e) {
    if (!e.lossN) return;
    e.lossN *= .9962; if (e.lossN < .05) e.lossN = 0;
    if (e.depr && e.lossN < .9 && !(e.joyT > S.frame && rf() < .5)) { e.depr = 0; plog(e, 'Выбрал' + (e.fem ? 'ась' : 'ся') + ' из депрессии'); }
  }
  /* смерть рядом: родные горюют, остальные пугаются */
  function onDeath(e, sim) {
    if (typeof Persona !== 'undefined') Persona.onDeath(e);   /* дети запомнят потерю */
    S = sim; if (e.z) return;
    if (e.barb || (HAS() && e.soc != null && (Town.byId(e.soc) || {}).barb)) e.barbDead = 1;   /* погибший налётчик: хоронить не будут */
    if (typeof Sky !== 'undefined') S.lastDeathDay = Sky.day;   /* после смерти несколько дней праздников нет */
    e.txt = ''; e.task = null; e.chatWith = null;
    if (e.name) for (const { o, rel } of family(e)) if (!o.dying) { plog(o, 'Не стало: ' + e.name); o.griefT = S.frame + 9000; loss(o, 1); }
    for (const o of S.ents) if (o !== e && !o.dying && (o.rel[e.id] || 0) >= 3) { if (!(o.griefT > S.frame)) o.griefT = S.frame + 4000; if (!family(e).some((f) => f.o === o)) loss(o, (o.rel[e.id] || 0) >= 6 ? .7 : .4); }   /* друзья тоже горюют, меньше */   /* родным — в личную летопись */
    if (typeof Town !== 'undefined' && e.name) Town.note(e.name + (e.fem ? ' погибла: ' : ' погиб: ') + femWhy(e, e.why || CAUSE[e.dying] || '—'), Town.byId(e.soc));
    for (const o of S.ents) {
      if (o === e || !alive(o)) continue;
      const d = Math.abs(o.x - e.x) + Math.abs(o.y - e.y) * .5; if (d > 70) continue;
      const kin = o.mate === e.id || o.par === e.id || e.par === o.id || (o.rel[e.id] || 0) >= 2;
      if (o.mate === e.id) { o.mate = null; o.mst = 0; }
      if (kin) { start(o, 'mourn', 'Горюет по ' + nm(e, 'd'), 380 + rr(220), e.x + (o.x < e.x ? -3 : 3)); o.mourn = e.id; o.sleep = 0; emote(o, 'cry', 220); }
      else if (!o.sleep) { emote(o, 'alert', 90); o.fear = Math.max(o.fear || 0, 16); }
    }
  }
  /* разбудить: облили водой, огонь, удар, шум */
  function wake(e, why) {
    if (!e.sleep) return false;
    e.sleep = 0; e.task = null; e.tt = 0; e.goal = null; e.phase = null; e.txt = why; e.stun = Math.max(e.stun || 0, 26); e.hurt = Math.max(e.hurt || 0, 12); e.act = null;
    emote(e, 'alert', 110); return true;
  }
  /* любовь: пары складываются, только когда в мире есть дом. Встречаются -> ссорятся, мирятся, изменяют -> женятся -> появляются дети */
  function romance(e, p) {
    if (e.age < 18 || p.age < 18 || e.fem === p.fem || !S.homes.length) return;
    const r = e.rel[p.id] || 0;
    if (!e.mate && !p.mate) {
      if (r >= ((typeof Persona !== 'undefined' && Persona.has(e, 'romantic')) ? 2 : 2.5) && rf() < .75) { if (typeof Persona !== 'undefined') Persona.confess(e, p); else { e.mate = p.id; p.mate = e.id; e.mst = p.mst = 1; emote(e, 'heart', 170); emote(p, 'heart', 170); } }   /* признание: взаимно или отказ (persona.js) */
      else if (r >= 1.5 && rf() < .45) { emote(e, 'heart', 70); emote(p, 'heart', 70); }
    } else if (e.mate !== p.id && r >= 2 && rf() < .25 * (typeof Persona !== 'undefined' ? Math.min(Persona.flirtK(e), Persona.flirtK(p)) : 1)) { e.crush = p.id; p.crush = e.id; emote(e, 'heart', 50); }   /* флирт: тайная симпатия, дальше — свидания украдкой */
  }
  function quarrel(e) {
    const p = byId(e.mate); if (!alive(p)) return;
    emote(e, 'angry', 130); emote(p, 'angry', 130);
    e.rel[p.id] = (e.rel[p.id] || 0) - 2; p.rel[e.id] = (p.rel[e.id] || 0) - 2;
    start(e, 'quarrel', 'Ссорится ' + snm(p), 150); start(p, 'quarrel', 'Ссорится ' + snm(e), 150); e.qw = p.id; p.qw = e.id;
    if ((e.rel[p.id] || 0) < 0) { e.mate = p.mate = null; e.mst = p.mst = 0; e.qw = null; p.qw = null; emote(e, 'broken', 220); emote(p, 'broken', 220); if (typeof Persona !== 'undefined') { Persona.heartbreak(e, 'расставание: ' + p.name); Persona.heartbreak(p, 'расставание: ' + e.name); } }
  }
  function marry(e, p) {
    e.mst = p.mst = 2; e.txt = 'Женится'; emote(e, 'heart', 280); emote(p, 'heart', 280);
    if (typeof Sky !== 'undefined') e.wedDay = p.wedDay = Sky.day;   /* до конца дня — в свадебном */
    joy(e, 'свадьба', 8000); joy(p, 'свадьба', 8000);
    e.hugT = p.hugT = 150; e.hugWith = p.id; p.hugWith = e.id; e.kiss = p.kiss = true; e.tt = p.tt = 160;   /* поцелуй молодых */
    if (typeof Town !== 'undefined') Town.note(e.name + ' и ' + p.name + ' поженились', Town.byId(e.soc));
    if (S.sfx) S.sfx('ok', .6);
    for (const o of S.ents) if (o !== e && o !== p && alive(o) && Math.abs(o.x - e.x) < 40) { emote(o, 'note', 150); if (!o.sleep && !o.fight && o.carriedBy == null && o.heldBy == null) o.cheerT = 60 + rr(50); }   /* гости радуются */
  }
  function someoneNear(e, r) {
    let best = null, bd = r;
    for (const o of S.ents) { if (o === e || !alive(o) || o.sleep || o.task === 'chat' || o.task === 'fl' || o.fear > 0) continue; const d = Math.abs(o.x - e.x) + Math.abs(o.y - e.y) * .5; if (d < bd) { bd = d; best = o; } }
    return best;
  }

  /* ---------- дома и общества: маршрут через двери, комнаты, работа (houses.js, town.js) ---------- */
  const HAS = () => typeof Houses !== 'undefined' && typeof Town !== 'undefined';
  function freeAt(x, y) { const W = S.W; for (let k = 0; k < 12; k++) { const t = S.A.type[(y - k) * W + x]; if (t !== E.AIR && (KIND[t] === K.SOLID || KIND[t] === K.POWDER)) return false; } return true; }
  function navTo(e, b, f, x) { e.nav = { b: b.id, f, x }; e.goal = x; e.phase = 'go'; }
  /* где встать в комнате: в первой комнате многоэтажного дома слева дверь */
  function roomSpot(b, r, bed) { const x0 = Houses.roomX(b, r.i), door = b.nf > 1 && r.i === 0; if (bed) return x0 + (door ? 17 : 7); return x0 + (door ? 12 : 4) + rf() * (Houses.RW - (door ? 15 : 8)); }
  function goRoom(e, pl, id, txt, tt, dur, bed) { start(e, id, txt, tt); navTo(e, pl.b, pl.r.f, roomSpot(pl.b, pl.r, bed)); e.dur = dur; e.room = { b: pl.b.id, ri: pl.ri }; }
  /* шаг по маршруту: если нужный этаж другой — идёт к двери в задней стене и выходит из двери на нужном этаже.
     true — движение на этот такт уже задано */
  function navStep(e) {
    if (!HAS()) return false;
    if (!e.nav && e.goal != null) { const w = Houses.where(e), ef = w && w.b.cel ? 1 : 0; if (w && w.f !== ef && (e.goal < w.b.x0 || e.goal > w.b.x0 + w.b.w)) e.nav = { b: w.b.id, f: ef, x: e.goal }; }   /* выйти на улицу: у дома с подвалом улица — на 1-м этаже */
    if (!e.nav) return false;
    const b = Houses.byId(e.nav.b); if (!b || !b.done || b.ruin) { e.nav = null; return false; }
    const cf = Houses.floorOf(b, e), cur = cf < 0 ? (b.cel ? 1 : 0) : cf;
    if (cur === e.nav.f) { e.goal = e.nav.x; return false; }
    if (!Houses.floorOK(b, e.nav.f) || !Houses.floorOK(b, cur)) { e.nav = null; e.goal = null; e.tt = Math.min(e.tt, 2); e.txt = 'Этаж разрушен'; emote(e, 'ask', 70); return true; }   /* нужный этаж разрушен — туда не пройти */
    const dx = Houses.doorX(b) + .5;
    if (Math.abs(dx - e.x) < .9) {
      const ty = Houses.standY(b, e.nav.f);
      if (!freeAt(Math.floor(dx), ty)) { e.nav = null; e.goal = null; e.tt = 0; return true; }
      Houses.useDoor(b, cur, e.nav.f); e.x = dx; e.y = ty; e.vy = 0; e.fy = 0; e.doorT = 16; e.goal = e.nav.x; e.idle = 1;
      return true;
    }
    face(e, dx - e.x); e.idle = 0; return true;
  }
  /* ---------- под землёй: провалился в ход, шахту или пещеру ----------
     Пути люди не ищут — идут прямо к цели. Под землёй цель наверху не даётся: упирается, бросает, берёт новое дело — и так
     по кругу («тупит»). Поэтому сначала выбираются: пешком по ходу, если он выводит наружу, иначе прокапывают лаз наверх */
  const roofCell = (i) => { const t = S.A.type[i]; return t !== E.AIR && (KIND[t] === K.SOLID || KIND[t] === K.POWDER) && t !== E.LEAF && !(t === E.WOOD && S.A.aux[i] !== 0); };
  const skyAbove = (x, fy) => { for (let y = fy - 12; y > 1; y--) if (roofCell(y * S.W + x)) return false; return true; };
  function underground(e) {
    if (e.swim || e.room || e.z || inWater(e) || (HAS() && Houses.where(e))) return false;
    const W = S.W, fy = Math.round(e.y), cx = Math.floor(e.x);
    for (const dx of [-4, 0, 4]) { const x = cx + dx; if (x < 2 || x >= W - 2) return false; let n = 0; for (let y = fy - 13; y > 1 && n < 4; y--) if (roofCell(y * W + x)) n++; if (n < 4) return false; }
    return true;
  }
  const freeB = (x, y) => { for (let k = 0; k < 12; k++) if (roofCell((y - k) * S.W + x)) return false; return true; };
  /* дойдёт ли пешком до x (дом, середина деревни) */
  const reach = (e, tx) => { const n = Math.min(160, Math.abs(tx - e.x) | 0); return walk(e, sgn(tx - e.x) || 1, n).n >= n - 2; };
  /* пройти пешком в сторону d, как ходит sim.js (ступень до 3 клеток, с прыжком до 5, спуск до 12): сколько колонн прошёл и где впервые открытое небо */
  function walk(e, d, lim) {
    const W = S.W; let x = Math.floor(e.x), y = Math.round(e.y), sky = null, k = 0;
    for (; k < lim; k++) {
      const nx = x + d; if (nx < 3 || nx >= W - 3) break;
      let ny = null; for (let up = 0; up <= 5; up++) if (freeB(nx, y - up)) { ny = y - up; break; }   /* ступень до 3, выше — перепрыгивают (прыжок ~5 клеток, sim.js) */
      if (ny == null) break;
      let g = 0; while (g < 14 && ny < S.H - 3 && !roofCell((ny + 1) * W + nx) && KIND[S.A.type[(ny + 1) * W + nx]] !== K.LIQUID) { ny++; g++; }
      if (g > 12) break;
      x = nx; y = ny; if (sky == null && skyAbove(x, y)) sky = x + .5;
    }
    return { n: k, sky, y };
  }
  const walkY = (e, d) => { const w = walk(e, d, 40); return w.y; };   /* на какой высоте упёрся, идя в сторону d */
  /* в яме: под открытым небом, но стены выше роста ступени с обеих сторон — шагов десять, и всё */
  const pitted = (e) => !e.swim && !e.room && !e.z && !inWater(e) && !(HAS() && Houses.where(e)) && walk(e, -1, 12).n + walk(e, 1, 12).n < 12;   /* у стены с открытой другой стороной — не яма */
  /* куда копать лаз: лаз поднимается на клетку за шаг (с запасом над головой — по нему потом ходят, как по шахте: шаг через ступень).
     Где выйдет на поверхность раньше — туда; не выходит нигде (холм, дома) — туда, где разрыв до поверхности меньше */
  function digDir(e, pref) {
    const fy = Math.round(e.y), cx = Math.floor(e.x); let best = pref, bk = 1e9, bg = 1e9, bgd = pref;
    for (const d of [pref, -pref]) for (let k = 1; k < 90; k++) {
      const x = cx + d * k; if (x < 4 || x >= S.W - 4 || (HAS() && Houses.list.some((b) => x >= b.x0 - 3 && x <= b.x0 + b.w + 3))) break;
      let t = 2; while (t < S.H - 1 && !roofCell(t * S.W + x) && KIND[S.A.type[t * S.W + x]] !== K.LIQUID) t++; if (KIND[S.A.type[t * S.W + x]] === K.LIQUID) continue;   /* под водой не выходят */
      const gap = (fy - k) - (t - 1); if (gap < bg) { bg = gap; bgd = d; }
      if (gap <= 0) { if (k < bk) { bk = k; best = d; } break; }
    }
    return bk < 1e9 ? best : bgd;
  }
  function digDirHome(e, pref) { const fy = Math.round(e.y), cx = Math.floor(e.x);
    for (let k = 1; k < 90; k++) { const x = cx + pref * k; if (x < 4 || x >= S.W - 4 || (HAS() && Houses.list.some((b) => x >= b.x0 - 3 && x <= b.x0 + b.w + 3))) break; let t = 2; while (t < S.H - 1 && !roofCell(t * S.W + x) && KIND[S.A.type[t * S.W + x]] !== K.LIQUID) t++; if (KIND[S.A.type[t * S.W + x]] === K.LIQUID) continue; if ((fy - k) - (t - 1) <= 0) return pref; }
    return digDir(e, pref); }
  /* шаг лаза: колонна впереди выкапывается на рост человека с запасом и на клетку выше пола; сыпучее над ходом и впереди — подпирают досками */
  /* где поставить верхнюю дверь лифта: на поверхности (над ней только небо) выше ног хотя бы на 6 клеток, в 30 колонках
     в сторону дома или в другую; не в воде, не у домов и не у края, и чтобы оттуда можно было уйти (не дно соседней ямы) */
  function liftSpot(e, pref) {
    { const hh = HAS() && Town.homeOf(e), b = hh && hh.b; if (b && b.done && !b.ruin && !b.razb) { const x = b.kind === 'hut' ? Math.round(b.x0 + b.w / 2) : Houses.doorX(b), y = Houses.standY(b, 0); if (freeAt(x, y)) return { x, y, house: b.id }; } }   /* дома: шалаш — из его входа посередине; дом — из двери у левой стены первой комнаты (там же, где дверь между этажами) */
    const hx = homeX(e); if (hx != null) return liftSpotAt(e, Math.floor(hx), 1, Math.round(e.y));   /* наверху — только у дома: вошёл внизу, вышел у себя (нет места у дома — двери нет) */
    return liftSpotAt(e, Math.floor(e.x), pref, Math.round(e.y));   /* без дома и деревни — прямо над собой */
  }
  function liftSpotAt(e, cx, pref, fy) {
    const W = S.W, ox = e.x, oy = e.y;
    for (let k = 0; k <= 30; k++) for (const d of k ? [pref, -pref] : [1]) {
      const x = cx + d * k; if (x < 6 || x > W - 7 || (HAS() && Houses.list.some((b) => x >= b.x0 - 2 && x <= b.x0 + b.w + 2))) continue;
      let t = 2; while (t < S.H - 2 && !roofCell(t * W + x)) t++; const y = t - 1;
      if (y > fy - 6 || y < 14 || !freeB(x, y) || KIND[S.A.type[y * W + x]] === K.LIQUID) continue;
      e.x = x + .5; e.y = y; const ok = !pitted(e); e.x = ox; e.y = oy; if (ok) return { x, y };
    }
    return null;
  }
  function digOutStep(e) {
    const W = S.W, A = S.A, fy = Math.round(e.y), cx = Math.floor(e.x);
    const tx = e.dg.tx;
    if (tx != null ? !underground(e) && (Math.abs(tx - e.x) <= 10 || reach(e, tx)) : skyAbove(cx, fy) && !pitted(e)) return 'done';
    if (++e.dg.n > 160) { e.dg.why = 1; return 'fail'; }
    if (e.dg.flat) {   /* дорогу перегородил завал (обломки дерева, ветки, земля) — разобрать перед собой на рост человека и шагнуть */
      const col = cx + e.dg.d; if (col < 4 || col >= W - 4 || (HAS() && Houses.list.some((b) => col >= b.x0 - 1 && col <= b.x0 + b.w + 1))) { e.dg.why = 6; return 'fail'; }
      let wood = 0;
      for (let y = fy - 11; y <= fy; y++) { const i = y * W + col, t = A.type[i]; if (t === E.AIR || KIND[t] === K.GAS) continue; if (KIND[t] === K.LIQUID) { e.dg.why = 7; return 'fail'; }
        if (t === E.WOOD) wood++; else if (!soft(t)) { e.dg.why = 8; return 'fail'; } S.put(i, E.AIR); }
      if (wood >= 3) gain(e, 'wood', Math.floor(wood / 3));
      e.x = col + .5; e.dir = e.dg.d; e.txt = 'Расчищает дорогу'; return 'ok';
    }
    if (e.dg.up) {   /* вбок нельзя (дом, вода, край) — прямо вверх: копает над головой, под ноги кладёт доску (лесенка-столб) */
      { const x = cx + e.dg.d; if (x > 2 && x < W - 2 && freeB(x, fy)) return roofCell((fy + 1) * W + x) || roofCell((fy + 2) * W + x) || roofCell((fy + 3) * W + x) ? 'done' : (e.dg.why = 99, 'fail'); }
      if ((e.dg.pl = (e.dg.pl || 0) + 1) > 40) { e.dg.why = 2; return 'fail'; }   /* не выше 40 досок за раз */
      const i = (fy - 12) * W + cx, t = A.type[i];
      if (fy - 14 < 2 || KIND[A.type[(fy - 13) * W + cx]] === K.LIQUID || KIND[t] === K.LIQUID) { e.dg.why = 3; return 'fail'; }
      if (t !== E.AIR && KIND[t] !== K.GAS) { if (!(soft(t) || t === E.METAL || (t === E.WOOD && A.aux[i] !== 0))) { e.dg.why = 4; return 'fail'; } if (t === E.STONE && rf() < .35) gain(e, 'stone', 1); S.put(i, E.AIR); }
      const fi = fy * W + cx, ft = A.type[fi]; if (ft === E.AIR || KIND[ft] === K.LIQUID || KIND[ft] === K.GAS) { S.put(fi, E.WOOD); A.aux[fi] = 0; }   /* стоит в воде или нефти — доска ложится и туда */
      e.y = fy - 1; e.vy = 0; e.txt = 'Лезет наверх по доскам'; return 'ok';
    }
    for (let tries = 0; tries < 2; tries++) {
      const d = e.dg.d, col = cx + d, powder = (t) => KIND[t] === K.POWDER;
      let dirt = false; for (let y = fy - 14; y <= fy - 1 && !dirt; y++) { const t = A.type[y * W + col]; if (t !== E.AIR && KIND[t] !== K.GAS) dirt = true; }
      const wall = (col < 4 && d < 0) || (col >= W - 4 && d > 0) || col < 1 || col >= W - 1 || fy - 17 < 2 || (dirt && HAS() && Houses.list.some((b) => col >= b.x0 - 3 && col <= b.x0 + b.w + 3)) || (dirt && typeof Flight !== 'undefined' && Flight.blocks(col - 2, col + 2));   /* у дома грунт не трогают, по пустому — проходят */
      if (wall) { e.dg.up = true; return 'ok'; }   /* дом или край — не в обход (уведёт от дома), а вверх по доскам у стены */
      let bad = false;
      if (!bad && KIND[A.type[(fy - 15) * W + col]] === K.LIQUID) bad = true;   /* над ходом вода — туда не копают, затопит */
      if (!bad) for (let y = fy - 14; y <= fy - 1; y++) { const i = y * W + col, t = A.type[i]; if (t === E.AIR || KIND[t] === K.GAS) continue; if (KIND[t] === K.LIQUID) { bad = true; break; } if (soft(t) || t === E.METAL || (t === E.WOOD && (A.aux[i] !== 0 || e.dg.shore === col))) continue; bad = true; break; }
      if (bad) { if (e.dg.flip) { e.dg.up = true; return 'ok'; } e.dg.flip = true; e.dg.d = -d; e.dg.shore = null; continue; }
      let stone = 0, metal = 0;
      for (let y = fy - 14; y <= fy - 1; y++) { const i = y * W + col, t = A.type[i]; if (t === E.AIR || KIND[t] === K.GAS) continue; if (t === E.STONE) stone++; else if (t === E.METAL) metal++; S.put(i, E.AIR); }
      { const ci = (fy - 15) * W + col; if (powder(A.type[ci])) { S.put(ci, E.WOOD); A.aux[ci] = 0; } }
      const nx = col + d; let sh = false; for (let y = fy - 14; y <= fy - 1; y++) { const i = y * W + nx; if (nx > 1 && nx < W - 1 && powder(A.type[i])) { S.put(i, E.WOOD); A.aux[i] = 0; sh = true; } }
      e.dg.shore = sh ? nx : null;
      e.x = col + .5; e.y = fy - 1; e.vy = 0; e.dir = d;
      if (stone) gain(e, 'stone', Math.ceil(stone / 3)); if (metal) gain(e, 'metal', metal);
      return 'ok';
    }
    { e.dg.why = 5; return 'fail'; }
  }
  /* разборка брошенной шахты: следующий кусок — самая дальняя целая балка, после балок — рама входа */
  function unmineNext(e, m) {
    const q = Works.beamsLeft(m), last = q.length ? q[q.length - 1] : -1;
    if (last >= 0) { const st = m.steps[last]; start(e, 'unmine', 'Разбирает крепь старой шахты', 1500, st[0] + .5); e.bq = last; }
    else { start(e, 'unmine', 'Разбирает вход старой шахты', 1500, Works.gateX(m) + .5); e.bq = -1; }
    e.mid = m.id; e.dur = 70;
  }
  const WORKS = new Set(['chop', 'quarry', 'shaft', 'house', 'repair', 'build', 'garden', 'fish', 'dockfish', 'hunt', 'game', 'forage', 'water', 'dockwork', 'dock', 'bridge', 'razb', 'unmine', 'rod', 'job', 'trade', 'planttree']);
  const LEISURE = new Set(['wander', 'rest', 'explore', 'readwalk', 'chat', 'rps', 'flower', 'bench', 'visit', 'exercise', 'swim', 'stars', 'dance', 'drink', 'read', 'together']);
  const STARVE_SKIP = new Set(['chop', 'quarry', 'shaft', 'house', 'repair', 'build', 'dockwork', 'dock', 'bridge', 'rod', 'arm', 'razb', 'unmine', 'explore', 'wander', 'rest', 'chat', 'together', 'rps', 'pet']);
  const FOOD_TASKS = new Set(['hunt', 'game', 'fish', 'dockfish', 'forage', 'garden']);
  const JITTER_OK = new Set(['tag', 'play', 'rps', 'fight', 'beast', 'flee', 'dance', 'trick', 'hunt']);   /* здесь развороты — часть дела */
  function unstick(e) {
    const p = byId(e.chatWith != null ? e.chatWith : e.rpsWith);
    if (p && alive(p)) { p.noPair = { id: e.id, f: S.frame }; if (p.chatWith === e.id) { p.chatWith = null; p.tt = Math.min(p.tt, 1); } }
    if (p) e.noPair = { id: p.id, f: S.frame };
    e.chatWith = null; e.goal = null; e.nav = null; e.fin = null; e.stuckN = (e.stuckN || 0) + 1; if (S.stats) S.stats.unstick = (S.stats.unstick || 0) + 1;
    const l = walk(e, -1, 40).n, rr2 = walk(e, 1, 40).n, d = l === rr2 ? (rf() < .5 ? -1 : 1) : l > rr2 ? -1 : 1;
    start(e, 'wander', 'Ищет, чем заняться', 240); e.wdir = d; e.dir = d; e.wgo = e.x + d * Math.max(4, Math.min(30, d < 0 ? l : rr2)); e.t2 = 240; emote(e, 'ask', 60);
  }
  /* пройти через дверь-лифт наверх: выходит из верхней двери (проявляется, как у дверей домов). Наверху завалило — дверь бросают */
  function liftThrough(e, l) {
    if (!freeAt(l.x2, l.y2) || KIND[S.A.type[l.y2 * S.W + l.x2]] === K.LIQUID) { Works.removeLift(l.id); e.tt = 0; e.dgFail = S.frame; emote(e, 'ask', 60); return false; }
    Works.useLift(l); e.x = l.x2 + .5; e.y = l.y2; e.vy = 0; e.fy = 0; e.fallTop = null; e.doorT = 16; e.goal = null; e.nav = null; e.tt = 0; e.idle = 1; e.txt = 'Вышел' + (e.fem ? 'а' : '') + ' наверх через дверь';
    return true;
  }
  /* ---------- охота на зверей и хищники (fauna.js) ---------- */
  /* дичь где угодно на карте (звери-гости выходят с краёв, далеко от деревни), за которой ещё никто не охотится */
  function gamePrey(e) {
    if (typeof Fauna === 'undefined') return null;
    const taken = new Set(); for (const o of S.ents) if (o !== e && o.task === 'hunt' && o.prey != null) taken.add(o.prey);
    return Fauna.prey(e.x, e.y, S.W, taken);
  }
  /* выследить, подкрасться (вдвое медленнее, зверь замечает вдвое ближе), в 12–22 клетках остановиться и стрелять из лука
     с упреждением; не видно цели — подойти ближе; пять промахов или зверь ушёл далеко — бросить. Попал — подойти,
     разделать тушу (2 с) и нести мясо в сундук */
  function gameHunt(e) {
    const a = Fauna.byId(e.prey); if (!a) { e.tt = 0; e.aimAt = null; return; }
    const nm = Fauna.KINDS[a.k].n.toLowerCase();
    if (a.dead) {
      e.aimAt = null;
      if (a.butcher != null && a.butcher !== e.id) { e.tt = 0; return; }
      a.butcher = e.id;
      if (Math.abs(a.x - e.x) > 1.6) { e.goal = a.x; e.phase = 'go'; e.txt = 'Идёт к добыче'; if (e.tt < 400) e.tt = 400; return; }
      e.goal = null; e.nav = null; e.phase = 'do'; e.idle = 1; e.act = 'dig'; e.at = 3; e.dir = sgn(a.x - e.x) || e.dir; e.txt = 'Разделывает добычу: ' + nm; if (e.tt < 60) e.tt = 60;
      if (++e.pickT >= 120) {
        let food = Fauna.butcher(a); if (e.age < 16) { e.meal = nowDay(); e.hp = Math.min(100, e.hp + 8); emote(e, 'meat', 90); food = Math.max(0, food - 1); plog(e, 'Сам' + (e.fem ? 'а' : '') + ' добыл' + (e.fem ? 'а' : '') + ' еду и поел' + (e.fem ? 'а' : '')); } gain(e, 'food', food);   /* ребёнок сразу ест сам, остальное — в сундук */ e.hold = { k: 'meat' }; e.holdT = 900; emote(e, 'meat', 90); if (HAS()) Town.earn(e, 1);
        plog(e, (e.fem ? 'Добыла' : 'Добыл') + ': ' + nm);
        const sc = HAS() && Town.byId(e.soc); if (sc && !sc.hunted) { sc.hunted = 1; Town.note('Первая добыча «' + sc.name + '»: ' + e.name + (e.fem ? ' принесла ' : ' принёс ') + Fauna.KINDS[a.k].va + ' — мяса на ' + food, sc, true); }
        e.prey = null; e.tt = 1;
      }
      return;
    }
    const dx = a.x - e.x, d = Math.abs(dx);
    if ((d > 130 && a.flee > 0) || Math.abs(a.y - e.y) > 45 || (a.leaveF && S.frame > a.leaveF && (a.x < 8 || a.x > S.W - 9))) { e.tt = 0; e.aimAt = null; emote(e, 'down', 50); return; }   /* спугнутый удрал далеко или зверь уходит за край */
    if (d > 22 || (e.phase === 'go' && d > 13)) {
      e.phase = 'go'; e.goal = a.x - sgn(dx) * 11; e.spdk *= a.flee > 0 ? 1.2 : .5; e.aimAt = null; if (e.tt < 300) e.tt = 300;
      e.txt = (a.flee > 0 ? 'Гонится за добычей: ' : 'Подкрадывается: ') + nm; return;
    }
    e.goal = null; e.nav = null; e.phase = 'do'; e.idle = 1; e.dir = sgn(dx) || e.dir; e.aimAt = a.id; e.txt = 'Целится: ' + nm; if (e.tt < 60) e.tt = 60;
    if (e.drawT > 0) e.drawT--;
    if (--e.t2 > 0) return;
    e.t2 = 80 + rr(50);
    if (e.shots >= 5) { e.tt = 0; e.aimAt = null; emote(e, 'down', 50); return; }
    const K = Fauna.KINDS[a.k], bh = Fauna.size(a).bh, moving = a.st === 'walk' || a.st === 'hop' || a.flee > 0;
    if (e.age < 16 && rf() < .45) { e.shots++; emote(e, 'drop', 40); return; }   /* ребёнок мажет почти через раз */
    if (Works.shoot(e, { x: a.x, y: a.y - bh * .5, vx: moving ? a.dir * K.sp * (a.flee > 0 ? 2 : 1) : 0 })) { e.shots++; e.drawT = 10; }
    else { e.phase = 'go'; e.goal = a.x - sgn(dx) * 5; }   /* мешает склон или ветка — подойти ближе */
  }
  /* хищник рядом (в 46 клетках): взрослый с оружием, или когда рядом ещё двое взрослых, идёт отбиваться; остальные бегут,
     дети плачут; спящий на улице просыпается. Проверка раз в четверть секунды */
  function beastThink(e) {
    if (e.task === 'beast' || typeof Fauna === 'undefined' || (S.frame + e.id) % 15 !== 0 || e.room || e.swim || e.carriedBy != null || e.heldBy != null || e.rideOn != null) return false;
    const th = Fauna.threats(); if (!th.length) return false;
    let a = null, bd = 46; for (const t of th) { const d = Math.abs(t.x - e.x); if (d < bd && Math.abs(t.y - e.y) < 24) { bd = d; a = t; } }
    if (!a) return false;
    if (e.sleep) wake(e, 'Проснулся: рядом ' + a.name + '!');
    const strong = e.age >= 16 && e.age < 62 && !e.preg && e.hp > 40;
    const allies = S.ents.filter((o) => o !== e && alive(o) && !o.z && o.age >= 16 && o.age < 62 && Math.abs(o.x - e.x) < 40).length;
    const bk = typeof Persona !== 'undefined' ? Persona.braveK(e) : 0;   /* храбрый дерётся и один, трусоватый бежит и с оружием */
    if (strong && bk >= 0 && (bk > 0 || e.weapon || allies >= 2 || (a.tgP === e.id && allies >= 1))) {
      if (e.task !== 'beast') { start(e, 'beast', 'Отбивается: ' + a.name, 900); e.bst = a.id; e.bcd = 10; emote(e, 'alert', 80); }
      return false;
    }
    e.dir = sgn(e.x - a.x) || 1; e.idle = 0; e.fear = Math.max(e.fear || 0, 80); e.goal = null; e.nav = null;
    if (e.task !== 'flee') { e.task = 'flee'; e.phase = 'do'; e.txt = 'Убегает: ' + a.name; if (!e.emo) emote(e, e.age < 14 ? 'cry' : 'alert', 80); }
    e.tt = 90; return true;
  }
  /* бой со зверем: подбежать на длину руки (копьё — дальше), бить раз в ~0,7 с (урон — как у оружия в combat.js);
     ранен сильно — отступает. Добил — разделывает тушу сам */
  function beastFight(e) {
    const a = Fauna.byId(e.bst);
    if (!a || (a.flee > 0 && Math.abs(a.x - e.x) > 30)) { e.tt = 0; return; }
    if (a.dead) { if (a.killer === e.id) { const id = a.id; start(e, 'hunt', 'Разделывает добычу', 900); e.prey = id; e.pickT = 0; } else e.tt = 0; return; }
    if (e.hp < 30) { e.fear = 90; e.dir = sgn(e.x - a.x) || 1; e.tt = 0; emote(e, 'broken', 80); return; }
    const dx = a.x - e.x, reach = Fauna.size(a).bw / 2 + (e.weapon === 'spear' ? 3.5 : 2.2);
    e.dir = sgn(dx) || e.dir; e.face = e.dir; e.goal = null; e.nav = null; e.phase = 'do'; if (e.tt < 60) e.tt = 60;
    if (Math.abs(dx) > reach) { e.idle = 0; e.spdk *= 1.25; return; }
    e.idle = 1;
    if ((e.bcd = (e.bcd || 0) - 1) > 0) return;
    e.bcd = 38 + rr(12); e.atk = e.weapon ? 16 : 22; e.pside = !e.pside;
    const dmg = (({ club: 13, spear: 15, axe: 16, sword: 22 })[e.weapon] || 6) * (.75 + rf() * .5);
    if (Fauna.hurt(a, dmg, e.id)) {
      const sc = HAS() && Town.byId(e.soc), K = Fauna.KINDS[a.k];
      if (HAS()) Town.note((sc ? '«' + sc.name + '»' : 'Люди') + ' одолели ' + K.va + '. Последний удар — ' + e.name, sc, true);
      plog(e, (e.fem ? 'Одолела' : 'Одолел') + ': ' + K.n.toLowerCase()); emote(e, 'spark', 100);
      for (const o of S.ents) if (o !== e && o.task === 'beast' && o.bst === a.id) { o.tt = 0; emote(o, 'heart', 80); }
    }
  }
  /* камень у поверхности для каменщика */
  function nearStone(e) {
    const A = S.A, W = S.W, fy = Math.round(e.y); let best = null, bd = 1e9;
    for (let dx = -60; dx <= 60; dx++) {
      const x = Math.floor(e.x) + dx; if (x < 3 || x >= W - 3 || Math.abs(dx) < 2 || Math.abs(dx) >= bd) continue;
      if (S.camps.some((c) => Math.abs(c.x - x) < 4) || S.ents.some((o) => o !== e && o.task === 'quarry' && Math.abs((o.tx || 0) - x) < 5)) continue;   /* не кострище и не тот камень, что уже рубит другой */
      for (let y = fy - 4; y <= fy + 2; y++) { const i = y * W + x; if (A.type[i] === E.STONE && A.type[i - W] === E.AIR) { best = { x, y }; bd = Math.abs(dx); break; } }
    }
    return best;
  }
  const ROOM_EMO = { preach: 'note', study: 'ask', craft: 'spark', serve: 'meat', pray: 'spark', read: 'ask', drink: 'note', learn: 'ask', shelter: 'talk' };
  const sameRoom = (a, o) => a.room && o.room && a.room.b === o.room.b && a.room.ri === o.room.ri;

  /* ---------- добыча, исследование, шахты, ремонт, реакция на то, что строит игрок ---------- */
  /* листва у земли (куст, нижние ветки): там собирают ягоды */
  function nearLeaf(e) {
    const A = S.A, W = S.W, fy = Math.round(e.y); let best = null, bd = 1e9;
    for (let dx = -70; dx <= 70; dx += 2) { const x = Math.floor(e.x) + dx; if (x < 3 || x >= W - 3 || Math.abs(dx) >= bd) continue; for (let y = fy - 14; y <= fy; y++) { const i = y * W + x; if (A.type[i] === E.LEAF && A.burn[i] === 0) { best = { x }; bd = Math.abs(dx); break; } } }
    return best;
  }
  /* что можно прокопать в шахте: почва, камень, лёд и любые растения; постройки, металл, стекло, стены — нельзя */
  const soft = (t) => t === E.EARTH || t === E.SAND || t === E.GRAVEL || t === E.MUD || t === E.SNOW || t === E.ASH || t === E.SALT || t === E.STONE || t === E.LITTER || t === E.ICE || t === E.SEED || t === E.FSEED || t === E.CONE || t === E.SPROUT || t === E.LEAF || t === E.GUNP;
  /* шаг шахты: выкопать столбец впереди на рост и одну клетку ниже — человечек проходит вперёд и спускается на ступень */
  /* ---------- залежи: железо, нефть, порох, соль под землёй (над ними есть грунт) ----------
     Карта просматривается через столбец раз в ~15 с. Шахтёр ведёт к залежи крутой ход (на каждом шаге ступенька вниз):
     вход ставится так, чтобы ход длиной k пришёл к залежи на её глубине (ход высотой 13 клеток — ступни на дне) */
  const ORE = new Set([E.METAL, E.OIL, E.GUNP, E.SALT]), ORE_RU = { [E.METAL]: 'железо', [E.OIL]: 'нефть', [E.GUNP]: 'порох', [E.SALT]: 'соль' };
  let oreF = -1e9, oreList = [];
  function ores() {
    if (S.frame - oreF < 900 && S.frame >= oreF) return oreList; oreF = S.frame; oreList = [];
    const A = S.A, W = S.W, H = S.H;
    for (let x = 8; x < W - 8 && oreList.length < 300; x += 2) { let cov = 0; for (let y = 3; y < H - 3; y++) { const t = A.type[y * W + x]; if (t === E.AIR || KIND[t] === K.GAS) { cov = 0; continue; } if (ORE.has(t) && cov >= 3) { oreList.push({ x, y, t }); y += 4; continue; } if (KIND[t] === K.SOLID || KIND[t] === K.POWDER) cov++; } }
    return oreList;
  }
  /* поверхность земли в столбце: первое твёрдое или сыпучее сверху (листва и живые деревья не в счёт) */
  function surfTop(x) { for (let y = 4; y < S.H - 1; y++) { const t = S.A.type[y * S.W + x]; if (t !== E.AIR && (KIND[t] === K.SOLID || KIND[t] === K.POWDER) && t !== E.LEAF && !(t === E.WOOD && S.A.aux[y * S.W + x] !== 0)) return y; } return S.H; }
  function oreMine(e, top) {
    if (typeof Works === 'undefined') return null;
    let best = null, bs = 1e9;
    for (const o of ores()) {
      if (Math.abs(o.x - e.x) > 170 || Works.mines.some((m) => m.ore && Math.abs(m.x0 + m.dir * m.steps.length - o.x) < 12)) continue;
      for (const d of [1, -1]) for (let k = 6; k <= 62; k++) {
        const x0 = o.x - d * k; if (x0 < 8 || x0 > S.W - 9) break;
        const g = top(x0); if (g >= S.H - 16) continue;
        if (o.y < g - 13 + k || o.y > g - 1 + k) continue;   /* на этой длине ход проходит мимо залежи */
        const sc = Math.abs(x0 - e.x) + k * 1.5; if (sc >= bs) break;
        if (Houses.list.some((b) => Math.min(x0, o.x) < b.x0 + b.w + 4 && Math.max(x0, o.x) > b.x0 - 4)) break;
        if (Works.mines.some((m) => Math.abs(m.x0 - x0) < 20)) continue;
        let wet = false; for (let q = 1; q <= 3; q++) if (KIND[S.A.type[(g - q) * S.W + x0]] === K.LIQUID) wet = true; if (wet) continue;
        best = { x0, dir: d, k, t: o.t, ox: o.x, oy: o.y }; bs = sc; break;
      }
    }
    return best;
  }
  function oreFound(e, t) {
    const m = Works.mines.find((q) => q.id === e.sh.mine); if (!m || m.found) return; m.found = true;
    emote(e, 'spark', 120); Town.note(e.name + (e.fem ? ' нашла ' : ' нашёл ') + (ORE_RU[t] || 'залежь') + ' в шахте', Town.byId(e.soc)); if (typeof Era !== 'undefined') Era.add(15);
  }
  /* нефть: связная залежь откачивается (до 80 клеток) — в казну общества */
  function pumpOil(e, i0) {
    const A = S.A, W = S.W, q = [i0], seen = new Set([i0]); let n = 0;
    while (q.length && n < 80) { const i = q.shift(); if (A.type[i] !== E.OIL) continue; S.put(i, E.AIR); n++; for (const j of [i - 1, i + 1, i - W, i + W]) if (!seen.has(j) && A.type[j] === E.OIL) { seen.add(j); q.push(j); } }
    const sc = Town.byId(e.soc); if (sc) sc.bank += Math.round(n * .6); Town.earn(e, Math.round(n / 4));
    const m = Works.mines.find((r) => r.id === e.sh.mine); if (m) m.done = true;
    emote(e, 'spark', 120); Town.note('Шахта дошла до нефти: ' + e.name + (e.fem ? ' откачала ' : ' откачал ') + n + ' меры нефти в казну', sc, true);
  }
  function shaftStep(e) {
    const W = S.W, A = S.A, cx = Math.floor(e.x), fy = Math.round(e.y), col = cx + e.sh.dir;
    if (col < 3 || col + e.sh.dir < 2 || col + e.sh.dir >= W - 2 || fy + 3 >= S.H - 2 || fy - 14 < 2) { e.sh.why = 'edge'; return false; }
    if (Houses.list.some((b) => col >= b.x0 - 3 && col <= b.x0 + b.w + 3) || (typeof Flight !== 'undefined' && Flight.blocks(col - 4, col + 4))) { e.sh.why = 'house'; return false; }   /* под домами и площадкой летательных аппаратов не копают */
    const powder = (t) => KIND[t] === K.POWDER;
    let stone = 0;
    const mm = Works.mines.find((q) => q.id === e.sh.mine), total = mm ? mm.steps.length : e.sh.steps;
    /* вход — короткая выемка в склоне, дальше над ходом должна остаться толща: иначе это не штольня, а канава */
    const per = e.sh.per || 6;
    if (total >= (per <= 1 ? 18 : 12)) { let roof = 0; for (let y = fy - 16; y <= fy - 13; y++) { const t = A.type[y * W + col]; if (t !== E.AIR && (KIND[t] === K.SOLID || KIND[t] === K.POWDER)) roof++; } if (roof < 2) { e.sh.why = 'open'; return false; } }
    /* к залежи — крутой ход: вниз на каждом шаге, пока ноги выше залежи, дальше прямо в неё; в холм — пологий */
    const down = e.sh.ty != null ? (fy + 1 < e.sh.ty + 4 ? 1 : 0) : per <= 1 ? 1 : (total % per === per - 1 ? 1 : 0);
    let metal = 0, misc = 0;
    /* немного воды в ходе (дождь натёк) — вычерпывает и копает дальше; много — опасно, бросает */
    { let wn = 0; for (let y = fy - 12; y <= fy + down; y++) { const t = A.type[y * W + col]; if (t === E.WATER || t === E.BRINE) wn++; }
      if (wn > 0 && wn <= 8) for (let y = fy - 12; y <= fy + down; y++) { const i = y * W + col, t = A.type[i]; if (t === E.WATER || t === E.BRINE) S.put(i, E.AIR); } }
    for (let y = fy - 12; y <= fy + down; y++) {
      const i = y * W + col, t = A.type[i];
      if (t === E.AIR) continue;
      if (t === E.OIL) { pumpOil(e, i); e.sh.why = 'oil'; return false; }   /* дошли до нефти — откачивают, дальше не копают */
      if (KIND[t] === K.LIQUID) { e.sh.why = 'liquid'; return false; }   /* вода или лава — копать дальше опасно */
      if (t === E.METAL) { S.put(i, E.AIR); metal++; continue; }   /* железо добывают */
      if (t === E.GUNP || t === E.SALT) misc++;
      if (t === E.WOOD && (A.aux[i] !== 0 || e.sh.shore === col || (e.sh.mine && A.aux[i] === 0))) { S.put(i, E.AIR); continue; }   /* корни деревьев и своя крепь (и в продолжении шахты после перерыва) */
      if (!soft(t) && KIND[t] !== K.GAS) { e.sh.why = t; if (y > fy - 12) return false; continue; }
      if (t === E.STONE) stone++;
      S.put(i, E.AIR);
    }
    /* крепь: потолок над ступенью — балка, сыпучая стенка впереди подпирается досками (их выкопают следующим шагом) */
    { const ci = (fy - 13) * W + col; if (powder(A.type[ci]) || A.type[ci] === E.AIR && (powder(A.type[ci - W]) || per <= 1)) { S.put(ci, E.WOOD); A.aux[ci] = 0; } }   /* крутой ход сверху открыт — кроют досками (иначе дождь заливает) */
    const nx = col + e.sh.dir; let shored = false;
    for (let y = fy - 12; y <= fy + 1; y++) { const i = y * W + nx; if (powder(A.type[i])) { S.put(i, E.WOOD); A.aux[i] = 0; shored = true; } }
    { const ci = (fy - 13) * W + nx; if (powder(A.type[ci])) { S.put(ci, E.WOOD); A.aux[ci] = 0; } }
    e.sh.shore = shored ? nx : null;
    e.x = col + .5; e.sh.steps++;
    let f = 1;
    if (typeof Works !== 'undefined') {
      let m = Works.mines.find((q) => q.id === e.sh.mine);
      if (!m && e.sh.mine) { e.sh.why = 'gone'; return false; }   /* вход шахты обрушился — дальше не копают */
      if (!m) { m = Works.newMine(e.soc, e.sh.x0, e.sh.g || fy + 1, e.sh.dir); m.per = per; m.ore = e.sh.ore || null; m.tx = e.sh.tx; m.ty = e.sh.ty; e.sh.mine = m.id; Town.note(e.name + (e.fem ? ' заложила' : ' заложил') + ' шахту', Town.byId(e.soc)); }
      Works.addStep(m, col, fy + 1);
      /* шахта истощается: чем больше из неё взяли, тем меньше отдаёт; выработанную бросают и закладывают новую в другом месте */
      m.out = (m.out || 0) + stone + metal * 3 + misc; f = Math.max(0, 1 - m.out / 60);
      if (f <= .12 && !m.dry) { m.dry = true; m.done = true; e.sh.why = 'dry'; Town.note('Шахта выработана — ' + (Town.byId(e.soc) || {}).name + ' будут искать новое место', Town.byId(e.soc)); }
    }
    const gs = Math.round(stone * f), gm = Math.round(metal * f), gx = Math.round(misc * f);
    if (gs || gm) { gain(e, 'stone', gs); gain(e, 'metal', gm); if (gs) Town.earn(e, 1); }   /* добытое копится в руках — домой в сундук его несут сами */
    if (gm || gx) { Town.earn(e, gm * 2 + Math.ceil(gx / 3)); oreFound(e, gm ? E.METAL : E.GUNP); }
    if (loadN(e) >= 10) { e.sh.why = 'full'; return false; }   /* руки полны — несёт домой, шахту не бросает */
    return f > .12;
  }
  /* игрок что-то насыпал или налил рядом: опасное пугает, остальное вызывает любопытство */
  const SCARY = new Set([E.FIRE, E.LAVA, E.ACID, E.GUNP, E.GAS, E.OIL]);
  function notice(x, y, n, id) {
    S = S || Sim;
    const scary = SCARY.has(id), name = (typeof ID_NAME !== 'undefined' && ID_NAME[id]) || '';
    let gawk = 0;
    for (const e of S.ents) {
      if (!alive(e) || e.sleep || e.fight) continue;
      const d = Math.abs(e.x - x), dy = Math.abs(e.y - y); if (d > 80 || dy > 60) continue;
      face(e, x - e.x);
      if (scary && d < 45) { e.dir = -sgn(x - e.x); e.fear = Math.max(e.fear || 0, 70); e.task = null; e.tt = 0; e.txt = 'Испугался'; emote(e, 'alert', 110); continue; }
      if (scary) { emote(e, 'alert', 80); continue; }
      if (n > 50 && gawk < 3 && rf() < (e.age < 14 ? .9 : .5) && e.task !== 'house' && e.task !== 'repair') {
        gawk++; start(e, 'gawk', e.age < 14 ? 'Бежит посмотреть!' : 'Разглядывает, что появилось', 600, Math.max(4, Math.min(S.W - 5, x + (e.x < x ? -7 : 7)))); e.dur = 150 + rr(120);
        emote(e, e.age < 14 ? 'spark' : 'ask', 100);
      } else emote(e, n > 120 ? 'alert' : 'ask', 80);
    }
  }

  /* ---------- занятия ---------- */


  /* ---------- все, кто когда-либо жил (для семьи и летописи — даже после смерти) ---------- */
  const REG = new Map();
  const anyById = (id) => id == null ? null : (byId(id) || REG.get(id) || null);
  function parentsOf(e) { const a = anyById(e.par), b = anyById(e.par2 != null ? e.par2 : (a && a.mateAtBirth && a.mateAtBirth[e.id])); return [a, b].filter(Boolean); }
  /* родные: родители, дети, братья/сёстры, супруг — живые и умершие */
  /* родословная за всю игру (REG помнит всех, и умерших): роды — от тех, у кого нет известных родителей, но есть дети.
     Узел: человек, его пары (второй родитель детей) и дети от каждой пары, рекурсивно. Каждый человек входит в дерево один раз */
  function lineage() {
    const all = [...REG.values()].filter((o) => !o.z && o.name), kids = new Map();
    for (const o of all) for (const p of [o.par, o.par2]) if (p != null && REG.has(p)) { if (!kids.has(p)) kids.set(p, []); if (kids.get(p).indexOf(o) < 0) kids.get(p).push(o); }
    const known = (id) => id != null && REG.has(id), used = new Set();
    const node = (o, depth) => {
      used.add(o.id);
      const ks = (kids.get(o.id) || []).slice().sort((a, b) => a.id - b.id), groups = new Map();
      for (const k of ks) { const other = k.par === o.id ? k.par2 : k.par; const key = other != null ? other : -1; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(k); }
      const pairs = [];
      for (const [pid, ch] of groups) { const p = pid >= 0 ? REG.get(pid) : null; if (p) used.add(p.id); pairs.push({ p, kids: depth > 12 ? [] : ch.filter((k) => !used.has(k.id)).map((k) => node(k, depth + 1)) }); }
      return { o, pairs };
    };
    const roots = [];
    for (const o of all.sort((a, b) => a.id - b.id)) { if (used.has(o.id) || !kids.has(o.id) || known(o.par) || known(o.par2)) continue; roots.push(node(o, 0)); }
    const count = (n) => 1 + n.pairs.reduce((s, q) => s + (q.p ? 1 : 0) + q.kids.reduce((t, k) => t + count(k), 0), 0);
    const gens = (n) => 1 + Math.max(0, ...n.pairs.map((q) => Math.max(0, ...q.kids.map(gens))));
    return { roots, people: roots.reduce((s, r) => s + count(r), 0), gens: roots.reduce((m, r) => Math.max(m, gens(r)), 0), sig: REG.size + ':' + all.filter((o) => o.dying || !S || S.ents.indexOf(o) < 0).length };
  }
  function family(e) {
    const out = [], seen = new Set([e.id]), add = (o, rel) => { if (o && !seen.has(o.id)) { seen.add(o.id); out.push({ o, rel }); } };
    for (const p of parentsOf(e)) add(p, p.fem ? 'мама' : 'папа');
    add(anyById(e.mate), e.mst === 2 ? (e.fem ? 'муж' : 'жена') : (e.fem ? 'парень' : 'девушка'));
    for (const o of REG.values()) {
      if (o === e) continue;
      if (o.par === e.id || o.par2 === e.id) add(o, o.fem ? 'дочь' : 'сын');
      else if (e.par != null && (o.par === e.par || (e.par2 != null && o.par2 === e.par2))) add(o, o.fem ? 'сестра' : 'брат');
    }
    for (const id of (e.exes || [])) add(anyById(id), e.fem ? 'бывший' : 'бывшая');
    return out;
  }
  /* личная летопись */
  function plog(e, txt) { if (!e) return; (e.plog || (e.plog = [])).unshift({ t: (typeof Town !== 'undefined' && Town.dayStr) ? Town.dayStr() : '', txt }); if (e.plog.length > 50) e.plog.length = 50; }
  /* где спать в комнате: пара — на общей кровати, остальные — каждый на своём месте */
  function bedSpot(e, b, r) {
    const x0 = Houses.roomX(b, r.i), door = b.nf > 1 && r.i === 0, base = x0 + (door ? 17 : 7);
    const own = r.owners.map(byId).filter((o) => o && alive(o)), groups = [];
    for (const o of own) { if (groups.some((g) => g.includes(o.id))) continue; const m = o.mst === 2 && own.find((q) => q.id === o.mate); groups.push(m ? [o.id, m.id] : [o.id]); }
    groups.sort((a, c) => c.length - a.length || (byId(c[0]).age - byId(a[0]).age));
    const gi = Math.max(0, groups.findIndex((g) => g.includes(e.id))), offs = [0, -6, 5, -11, 9, -3, 3];
    const lo = x0 + (door ? 12 : 2), hi = x0 + Houses.RW - 2;
    return Math.max(lo, Math.min(hi, base + offs[gi % offs.length]));
  }
  /* измена — понятная история: флирт → тайные свидания в стороне от дома (оглядываются, обнимаются) →
     свидетели пересказывают партнёру → сцена: застал или узнал от других; если давно в браке и любит — может простить,
     иначе разрыв; любовники часто сходятся. Если не поймали три раза — изменщик сам уходит к любовнику */
  const ga = (e, m, f) => e.fem ? f : m;
  function split(who, m) {
    who.exes = (who.exes || []).concat(m.id); m.exes = (m.exes || []).concat(who.id);
    who.mate = null; m.mate = null; who.mst = m.mst = 0; who.engaged = m.engaged = false;
  }
  function endAffair(who) {
    if (who.lover != null) { const l = byId(who.lover); if (l) { l.lover = null; if (l.task === 'affair') l.tt = 1; l.hugT = 0; } who.lover = null; }
    if (who.task === 'affair') who.tt = 1; who.hugT = 0;
  }
  /* m узнаёт, что who изменяет с other: how — 'caught' (застал сам) или 'told' (рассказал teller) */
  function caught(who, other, m, how, teller) {
    if (!alive(m) || !alive(who) || who.mate !== m.id) return;
    if (typeof Persona !== 'undefined') Persona.onCaught(who, other, m);   /* разбитое сердце, дети видели измену */
    endAffair(who);
    const T0 = HAS() ? Town.byId(m.soc) : null, married = m.mst === 2;
    emote(m, 'broken', 240); emote(who, 'alert', 130); if (how === 'caught') emote(other, 'alert', 130);
    const forgive = married && (m.rel[who.id] || 0) >= 5 && rf() < .35;
    const head = how === 'caught' ? m.name + ga(m, ' застал ', ' застала ') + nm(who, 'v') + ' ' + snm(other) : teller.name + ga(teller, ' рассказал ', ' рассказала ') + m.name + ', что ' + who.name + ' тайно встречается ' + snm(other);
    m.rel[who.id] = (m.rel[who.id] || 0) - (forgive ? 3 : 6); m.rel[other.id] = (m.rel[other.id] || 0) - 5; who.rel[m.id] = (who.rel[m.id] || 0) - 1;
    /* сцена: стоят друг против друга и ругаются */
    start(m, 'quarrel', 'Выясняет отношения ' + snm(who), 200); start(who, 'quarrel', 'Оправдывается перед ' + nm(m, 't'), 200); m.qw = who.id; who.qw = m.id; who.dir = sgn(m.x - who.x) || 1; m.dir = -who.dir;
    if (forgive) {
      if (HAS()) Town.note(head + '. ' + m.name + ga(m, ' простил', ' простила') + ', но обида осталась', T0, true);
      plog(m, ga(m, 'Простил измену: ', 'Простила измену: ') + who.name + ' и ' + other.name); plog(who, ga(who, 'Прощён после измены ', 'Прощена после измены ') + snm(other));
      who.crush = null; who.rel[other.id] = Math.min(who.rel[other.id] || 0, 1); who.affN = 0;
      return;
    }
    split(who, m);
    let tog = false;
    if (other.mate == null && alive(other) && rf() < .55) { who.mate = other.id; other.mate = who.id; who.mst = other.mst = 1; tog = true; }
    if (HAS()) Town.note(head + '. Расстались' + (tog ? '; ' + who.name + ' и ' + other.name + ' теперь вместе' : ''), T0, true);
    plog(m, ga(m, 'Узнал об измене и расстался ', 'Узнала об измене и рассталась ') + snm(who));
    plog(who, ga(who, 'Разоблачён, расстался ', 'Разоблачена, рассталась ') + snm(m) + (tog ? '; теперь вместе ' + snm(other) : ''));
    if (how === 'caught' && typeof Combat !== 'undefined' && Combat.start && m.age >= 16 && other.age >= 16 && m.hp > 40 && rf() < .35) { m.qw = null; who.qw = null; Combat.start(m, other, false); Combat.start(other, m, false); }
    else m.sulk = who.id;
  }
  /* свидетель свидания: если это партнёр — сцена сразу; иначе запоминает и пойдёт рассказать */
  function witness(w, who, other) {
    if (who.mate === w.id) { caught(who, other, w, 'caught'); return true; }
    if (who.mate != null && !w.gossip && w.age >= 12 && rf() < .5) { w.gossip = { who: who.id, other: other.id, to: who.mate, t: S.frame }; emote(w, 'alert', 80); plog(w, ga(w, 'Видел', 'Видела') + ', как ' + who.name + ' тайком встречается ' + snm(other)); }
    return false;
  }
  /* ---------- пары и переноска ---------- */
  function dropCarry(e) { const p = byId(e.carry); e.carry = null; if (p && p.carriedBy === e.id) { p.carriedBy = null; p.task = null; p.tt = 0; emote(p, 'heart', 60); } }
  function dropKid(e) { const k = byId(e.kidId); e.kidId = null; if (k && (k.heldBy === e.id || k.rideOn === e.id)) { k.heldBy = null; k.rideOn = null; k.task = null; k.tt = 0; } }
  /* кого несут — стоит там же, где несущий; несущий пропал или занялся другим — опускает */
  function attached(e) {
    const id = e.carriedBy != null ? e.carriedBy : e.heldBy != null ? e.heldBy : e.rideOn, c = byId(id);
    const ok = c && alive(c) && !c.sleep && !c.fight && (e.carriedBy != null ? c.carry === e.id : (c.task === 'carrykid' && c.kidId === e.id));
    if (!ok) { e.carriedBy = null; e.heldBy = null; e.rideOn = null; if (e.task === 'carried' || e.task === 'held') { e.task = null; e.tt = 0; } return false; }
    e.x = c.x; e.y = c.y; e.vy = 0; e.dir = c.dir; e.idle = 1; e.goal = null; e.sleep = 0;
    return true;
  }
  /* поставить двоих лицом друг к другу на расстоянии ~6 клеток (рукопожатие, игра) */
  function pairUp(e, o, task, txt, tt) {
    if ((e.noPair && e.noPair.id === o.id && S.frame - e.noPair.f < 3600) || (o.noPair && o.noPair.id === e.id && S.frame - o.noPair.f < 3600)) { start(e, 'rest', 'Отдыхает', 120); return; }   /* недавно не смогли сойтись — не пытаются снова */
    const m = (e.x + o.x) / 2, side = e.x < o.x ? -1 : 1;
    start(e, task, txt.replace(/с $/, '') + snm(o), 700, m + side * 2.9); start(o, task, txt.replace(/с $/, '') + snm(e), 700, m - side * 2.9); e.dur = tt; o.dur = tt;
  }
  function pairRps(e, o) {
    pairUp(e, o, 'rps', 'Играет в камень-ножницы-бумагу с ', 500);
    e.rps = { t0: null, k: [rr(3), rr(3), rr(3)] }; o.rps = { t0: null, k: [rr(3), rr(3), rr(3)] }; e.rpsWith = o.id; o.rpsWith = e.id;
  }
  /* помахать знакомому издалека (одной рукой или двумя); тот машет в ответ чуть позже */
  const WAVE_OK = new Set(['wander', 'together', 'explore', 'rest', 'bench', 'follow', 'play', 'camp', 'stars']);
  function waveCheck(e) {
    if (e.waveT > 0) { e.waveT--; if (e.waveDelay > 0) e.waveDelay--; return; }
    if ((S.frame + e.id * 7) % 90 || e.sleep || e.fight || e.carriedBy != null || e.heldBy != null || e.age < 4 || !WAVE_OK.has(e.task)) return;
    for (const o of S.ents) {
      if (o === e || !alive(o) || o.sleep || o.fight || o.waveT > 0 || o.carriedBy != null) continue;
      const dx = o.x - e.x; if (Math.abs(dx) < 10 || Math.abs(dx) > 45 || Math.abs(o.y - e.y) > 8) continue;
      if ((e.rel[o.id] || 0) < 1.5 && o.par !== e.id && e.par !== o.id) continue;
      if (rf() > .3) continue;
      e.waveT = 70; e.waveDelay = 0; e.waveTwo = rf() < .35; if (e.idle || e.task === 'wander') face(e, dx);
      o.waveT = 90; o.waveDelay = 14 + rr(10); o.waveTwo = rf() < .35; if (o.idle || o.task === 'wander') o.dir = -sgn(dx);
      break;
    }
  }
  /* редкие трюки: сальто, кувырок, ползком, пробежка */
  function trick(e) {
    const r = rf(), k = r < .2 ? 'flip' : r < .45 ? 'roll' : r < .62 ? 'crawl' : 'sprint';
    e.trick = { k, t: 0, n: { flip: 30, roll: 36, crawl: 150, sprint: 130 }[k] }; if (k === 'flip') e.jump = true;
  }
  /* цветок рядом: лепестки (листва с цветом 9..16) у самой земли */
  function nearFlower(e) {
    const A = S.A, W = S.W, fy = Math.round(e.y); let best = null, bd = 61;
    for (let dx = -60; dx <= 60; dx += 1) { const x = Math.floor(e.x) + dx; if (x < 2 || x >= W - 2 || Math.abs(dx) >= bd) continue;
      for (let y = fy - 6; y <= fy + 1; y++) { const i = y * W + x; if (A.type[i] === E.LEAF && A.aux[i] >= 9 && A.aux[i] <= 16) { best = { x, y, c: A.aux[i] }; bd = Math.abs(dx); break; } } }
    return best;
  }
  function pickFlower(e) {
    const f = e.fl; if (!f) return; let got = false;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const i = (f.y + dy) * S.W + f.x + dx; if (S.A.type[i] === E.LEAF && S.A.aux[i] >= 9 && S.A.aux[i] <= 17) { S.put(i, E.AIR); got = true; } }
    e.hold = { k: 'flower', c: f.c - 9 }; e.holdT = null; e.txt = 'Нюхает цветок'; if (got) emote(e, 'heart', 50);
  }
  function start(e, id, txt, tt, goal) { if (e.carry != null) dropCarry(e); if (e.kidId != null) dropKid(e); e.sitT = 0; e.restSit = false; e.greet = null; e.greetWait = false; e.rps = null; e.hugT = 0; e.hugWith = null; e.kiss = false; e.dockSit = false; e.aimAt = null; e.prey = null; e.bst = null; e.job = null; e.hurry = false; e.badGraves = null; if (e.grave != null) { const b = byId(e.bt); if (b && b.dragBy === e.id) b.dragBy = null; e.grave = null; } e.fin = null; e.nav = null; e.dur = 0; e.bc = null; e.done = false; e.task = id; e.txt = txt; e.tt = tt; e.goal = goal == null ? null : goal; e.phase = goal == null ? 'do' : 'go'; e.sleep = 0; e.idle = 0; }
  function pick(e) {
    const tod = S.tod === undefined ? .4 : S.tod, night = tod > .85 || tod < .2, dusk = tod > .7 && tod <= .85, kid = e.age < 14, elder = e.age >= 62;
    const hx = Math.floor(e.x);
    if (e.fireWait != null && S.frame - e.fireWait < 360) { start(e, 'rest', 'Ждёт, пока прогорит огонь', 200 + rr(120)); return; }   /* путь к цели перекрыл огонь */
    if (e.noWay && S.frame - e.noWay.f < 30 && Math.abs(e.noWay.x - e.x) < 3 && !night) { start(e, 'gawk', 'Не пройти — думает, как быть', 300 + rr(120)); e.phase = 'do'; return; }   /* только что не смог дойти — не хватается тут же за то же самое (иначе дёргается на месте) */
    /* под землёй, в яме или в провале, откуда пешком до дома не дойти — сначала выбраться (иначе мечется у стены и «тупит») */
    if (!(e.dgFail != null && S.frame - e.dgFail < 900) && e.age >= 6 && roofCell((Math.round(e.y) + 1) * S.W + Math.floor(e.x)) && !e.swim && !e.room && !e.z && !inWater(e) && e.heldBy == null) {
      const hh = HAS() && Town.homeOf(e), sc0 = HAS() && Town.byId(e.soc), tx0 = hh ? hh.b.x0 + hh.b.w / 2 : sc0 ? Town.center(sc0) : null, tx = tx0 != null && isFinite(tx0) ? tx0 : null, ug = underground(e);
      if (ug || pitted(e) || (tx != null && Math.abs(tx - e.x) > 10 && !(HAS() && Houses.where(e)) && !reach(e, tx))) {
        let pref = tx != null ? (sgn(tx - e.x) || 1) : (rf() < .5 ? -1 : 1);
        const fy0 = Math.round(e.y);
        if (typeof Works !== 'undefined') {   /* готовая дверь, до которой можно дойти пешком, — к ней и наверх */
          let best = null, bd = 90;
          for (const l of Works.lifts) { if (l.b < 1 || Math.abs(l.y - fy0) > 8) continue; const d = Math.abs(l.x + .5 - e.x); if (d < bd && (d < 2 || walk(e, sgn(l.x + .5 - e.x), Math.ceil(d)).n >= Math.floor(d) - 1)) { bd = d; best = l; } }
          if (best) { start(e, 'tolift', 'Идёт к двери наверх', 900, best.x + .5); e.dur = 2; e.liftUse = best.id; return; }
        }
        if (e.task !== 'exit' && ug) for (const d of [pref, -pref]) { const w = walk(e, d, 90); if (w.sky != null) { start(e, 'exit', 'Выбирается наверх', 1500, w.sky); e.dur = 2; return; } }
        const homeY = tx != null ? (() => { const x = Math.floor(tx); let t = 2; while (t < S.H - 2 && !roofCell(t * S.W + x)) t++; return t - 1; })() : null, low = homeY != null && fy0 - homeY >= 8;   /* заметно ниже земли у дома — это яма или провал */
        const flat = !ug && !low && !pitted(e) && tx != null && Math.abs(walkY(e, pref) - e.y) < 3;   /* не яма и не провал — просто завал на пути */
        if (flat) { start(e, 'digout', 'Расчищает дорогу', 4000); e.dg = { d: pref, flip: false, shore: null, tx, n: 0, flat }; emote(e, 'alert', 80); return; }
        /* застрял по-настоящему — только если и через 10 с он там же: свежая яма в рыхлой земле оползает, и выйти можно пешком.
           Первый раз — стоит, ищет глазами, как выбраться */
        const ta = e.trapAt, again = ta && S.frame - ta.f >= 600 && S.frame - ta.f < 4000 && Math.abs(ta.x - e.x) < 8 && Math.abs(ta.y - e.y) < 6;
        if (!again) { if (!ta || S.frame - ta.f >= 4000 || Math.abs(ta.x - e.x) >= 8 || Math.abs(ta.y - e.y) >= 6) e.trapAt = { f: S.frame, x: e.x, y: e.y }; start(e, 'gawk', 'Ищет, как выбраться', 240 + rr(180)); e.phase = 'do'; return; }
        /* дверь — последнее средство: внизу — здесь; наверху — у дома, и выше хотя бы на 10 клеток (с холма вниз двери не ставят — спускаются);
           у деревни не больше 4 дверей; там, где дверь недавно сломалась или не достроилась, новую не ставят */
        if (S.ents.some((o) => o !== e && o.task === 'mklift' && Math.abs(o.x - e.x) < 24 && Math.abs(o.y - e.y) < 10)) { start(e, 'gawk', 'Ждёт, пока соседи поставят дверь', 300 + rr(120)); e.phase = 'do'; e.trapAt = { f: S.frame - 600, x: e.x, y: e.y }; return; }   /* рядом уже ставят — подождать и пройти через неё */
        const sp = typeof Works !== 'undefined' && !(HAS() && Houses.where(e)) && Works.lifts.filter((l) => l.soc === e.soc).length < 4 && !Works.scarNear(e.x, fy0) && liftSpot(e, pref);
        if (sp && fy0 - sp.y >= 10) {   /* под землёй — здесь (вокруг порода); в яме — у её стены, а не посреди открытого места */
          let gx = null; if (!ug) { const wn = walk(e, pref, 90).n, g1 = e.x + pref * wn; gx = g1 >= 5 && g1 <= S.W - 6 ? g1 : e.x - pref * walk(e, -pref, 90).n; if (Math.abs(gx - e.x) < 1.5) gx = null; }
          start(e, 'mklift', 'Ставит дверь наверх', 1400, gx); e.liftUse = null; e.lsp = sp; e.dur = 900; e.liftWhy = ug ? 'ug' : pitted(e) ? 'pit' : 'reach'; e.trapAt = null; emote(e, 'alert', 80); return; }
        e.trapAt = null;
        start(e, 'digout', ug ? 'Прокапывает лаз наверх' : 'Прокапывает подъём из провала', 4000); e.dg = { d: tx != null ? digDirHome(e, pref) : digDir(e, pref), flip: false, shore: null, tx, n: 0 }; emote(e, 'alert', 80); return;
      }
    }
    if (loadN(e) > 0 && !inWater(e)) {   /* с добычей — сначала домой, сложить в сундук */
      if (e.task === 'haul' && e.tt > 0) return;   /* уже несёт — не перезапускать (иначе каждый кадр новый путь — мечется на месте) */
      const sc = HAS() && Town.byId(e.soc), tx = sc && Town.center(sc), ch = sc && typeof Works !== 'undefined' ? Works.chestFor(sc.id, tx) : null;
      if (!e.hold || e.holdT == null || e.holdT <= 0) { e.hold = { k: 'ore' }; e.holdT = null; }
      e.haulTry = (e.haulTry || 0) + 1;
      if (e.haulTry > 2 || !ch) { depositLoad(e); e.haulTry = 0; }   /* дважды не дошёл (застрял) или сундука нет — складывает, где стоит, а не мечется */
      else { start(e, 'haul', 'Несёт добычу в общий сундук', 2400, ch.x + .5 + (e.x < ch.x ? -5.5 : 5.5)); e.dur = 100; return; }   /* встаёт сбоку от сундука (он шириной 8 клеток) */
    }
    if (inWater(e) && !night) { const sx = shoreOf(e); if (sx != null) { start(e, 'shore', 'Плывёт к берегу', 1400, sx); e.dur = 2; return; } }   /* оказался в воде без дела (не купается) — сначала на берег */
    if (night && tod > .86 && tod < .93 && !kid && rf() < .08) { start(e, 'stars', 'Смотрит на звёзды', 300 + rr(200)); return; }
    if (night && HAS() && !(e.homeBad != null && S.frame - e.homeBad < 20000)) { const hh = Town.homeOf(e); if (hh) { goRoom(e, { b: hh.b, r: hh.r, ri: e.home.r }, 'sleep', 'Идёт домой спать', 99999, 99999, true); { const bx = bedSpot(e, hh.b, hh.r); if (e.nav) e.nav.x = bx; e.goal = bx; } return; } }
    if (night) { const sp = sleepSpot(e); start(e, 'sleep', sp ? sp.why : 'Устраивается спать', 99999, sp ? sp.x : null); e.sleepAt = sp ? sp.x : null; return; }
    if (kid) {
      const par = byId(e.par), r = rf();
      /* очень голодный ребёнок (от 8 лет) увидел дичь рядом — пробует добыть сам (мажет чаще взрослых) */
      if (REAL() && e.age >= 8 && hungerOf(e) > 1 && foodFor(e) < .6 && r < .6) { const pr = gamePrey(e); if (pr && Math.abs(pr.x - e.x) < 70) { start(e, 'hunt', 'Голодный — выслеживает: ' + Fauna.KINDS[pr.k].n.toLowerCase(), 1600, pr.x - sgn(pr.x - e.x) * 12); e.prey = pr.id; e.shots = 0; e.t2 = 20; e.pickT = 0; return; } }
      if (HAS() && e.age >= 6 && tod < .65 && r < .3) { const pl = Town.place(e, 'library'); if (pl) { goRoom(e, pl, 'learn', pl.r.role === 'library' ? 'Учится в библиотеке' : 'Учится в школе', 1200, 360 + rr(200)); e.fin = () => { e.smart = (e.smart || 0) + 1; }; return; } }
      if (par && alive(par) && r < .45) { start(e, 'follow', 'Идёт за ' + nm(par, 't'), 200 + rr(200)); return; }
      { const k2 = S.ents.find((o) => o !== e && alive(o) && o.age < 14 && o.age >= 4 && Math.abs(o.x - e.x) < 40 && !o.sleep && o.heldBy == null && o.rideOn == null && o.task !== 'held'); if (k2 && e.age >= 4 && r < .14) { pairRps(e, k2); return; } }
      { const k2 = S.ents.find((o) => o !== e && alive(o) && o.age < 14 && Math.abs(o.x - e.x) < 40 && !o.sleep); if (k2 && r < .65) { start(e, 'tag', 'Играет в догонялки ' + snm(k2), 260 + rr(160)); e.chase = k2.id; if (k2.task !== 'tag') { start(k2, 'tag', 'Убегает от ' + nm(e, 'r'), e.tt); k2.flee = e.id; k2.chase = null; } return; } }
      if (r < .85) { start(e, 'play', 'Играет', 160 + rr(200)); return; }
      start(e, 'rest', 'Отдыхает', 120 + rr(120)); return;
    }
    const mate = byId(e.mate), opts = [['wander', 1.2], ['rest', elder ? 3 : 1.2]];
    /* без общества — идёт искать своих: к ближайшей деревне (её жителю), а если деревень нет — к другому одиночке */
    if (HAS() && e.soc == null && e.age >= 16 && !e.barb) {
      let t = null, td = 400; for (const o of S.ents) { if (o === e || !alive(o) || o.z || o.soc == null) continue; const so = Town.byId(o.soc); if (!so || so.barb) continue; const d = Math.abs(o.x - e.x); if (d < td) { td = d; t = o; } }
      if (!t) { let best = -1; const fr2 = S.ents.filter((o) => o !== e && alive(o) && !o.z && o.soc == null && !o.barb && o.age >= 16 && Math.abs(o.x - e.x) < 350);   /* к самой большой кучке одиночек (ближе — лучше) */
        for (const o of fr2) { if (Math.abs(o.x - e.x) < 20) continue; const k = fr2.filter((q) => Math.abs(q.x - o.x) < 50).length - Math.abs(o.x - e.x) / 200; if (k > best) { best = k; t = o; } } }
      if (t) opts.push(['seek', 8, t]);
    }
    if (e.age >= 10 && S.tod > .25 && S.tod < .76 && S.weather === 0) opts.push(['readwalk', ((e.seed | 0) % 4 === 0 ? 1.6 : .5) + (e.prof === 'scholar' ? 1.5 : 0) + (elder ? .6 : 0)]);   /* почитать на прогулке: книжники по характеру — чаще */
    const friend = someoneNear(e, 14); if (friend) { opts.push(['chat', 2.4]); if (friend.age >= 14 && !friend.preg) opts.push(['rps', .6, friend]); }
    { const bs = HAS() && typeof Works !== 'undefined' && Works.benchNear ? Works.benchNear(e.x, 90) : null; if (bs) opts.push(['bench', elder ? 3 : e.preg ? 2.5 : 1, bs]); }
    if (!dusk) { const fl = nearFlower(e); if (fl) opts.push(['flower', .8 + (mate && alive(mate) ? .9 : 0), fl]); }
    if (!dusk) { const kd = S.ents.find((o) => alive(o) && o.age < 8 && (o.par === e.id || (e.mate != null && o.par === e.mate)) && o.heldBy == null && o.rideOn == null && !o.sleep && Math.abs(o.x - e.x) < 40); if (kd && !e.preg) opts.push(['carrykid', kd.age < 4 ? 3 : 1.6, kd]); }
    { const b = corpseNear(e); if (b && rf() < .6) opts.push(['bury', 12, b]); }
    if (e.age >= 14) { const v = victimNear(e, e.prof === 'doctor' ? 150 : 45); if (v) opts.push(['heal', e.prof === 'doctor' ? 40 : 9, v]); }
    if (e.prof === 'farmer' && !dusk && !elder && (S.plants || []).length < 18 && rf() < .12) { const sea = (typeof Sky !== 'undefined' && Sky.Y) ? Sky.Y.season : 1; if (sea === 0 || sea === 1) { const ts = treeSpot(e); if (ts) opts.push(['planttree', 1.5, ts]); } }
    if (e.gossip) { const g = e.gossip, to = byId(g.to), who = byId(g.who); if (!to || !who || !alive(to) || !alive(who) || who.mate !== to.id || S.frame - g.t > 6000) e.gossip = null; else opts.push(['tell', 8, to]); }
    if (mate && alive(mate) && e.age >= 18 && !dusk && Math.abs(mate.x - e.x) > 25) { const lv = S.ents.find((o) => o !== e && o !== mate && alive(o) && o.age >= 18 && o.fem !== e.fem && (e.rel[o.id] || 0) >= 3 && (o.rel[e.id] || 0) >= 2 && Math.abs(o.x - e.x) < 80 && !o.sleep && !o.fight && o.carriedBy == null); if (lv) opts.push(['affair', .35 + ((e.rel[mate.id] || 0) < 2 ? .9 : 0), lv]); }
    if (mate && alive(mate)) { opts.push(['together', 2]); if (e.mst === 1 && (e.rel[mate.id] || 0) >= 4 && rf() < .7) { if (!e.engaged) { if (!e.fem || mate.fem) opts.push(['propose', 12]); }   /* предложение делает парень (в паре парень+девушка девушка ждёт) */ else if (S.homes.length) opts.push(['wed', 9]); } }
    if (dusk) {
      const c = campNear(e), hh = hearth(e); if (hh) opts.push(['hearth', 6, hh]); if (c) { opts.push(['camp', 5]); opts.push(['dance', 2.5]); } else if (!elder && firePlace(e) != null) opts.push(['fire', hh ? 1 : 4]);
    } else {
      if (!elder) { const tr = nearTree(e); if (tr) { const sc = HAS() && Town.byId(e.soc), need = sc && ((sc.want && sc.wood < sc.want.wood) || sc.wood < 20); opts.push(['chop', 2.4 + (need ? 3 : 0), tr]); } }
      const wt = nearWater(e, 60, 3); if (wt) opts.push(['fish', e.form === 'pirate' ? 4 : 1, wt]);
      if (typeof Works !== 'undefined') { const ds = Works.fishSpot(e); if (ds) opts.push(['dockfish', e.prof === 'fisher' || e.prof === 'pirate' ? 6 : 1.8, ds]); }
      if (typeof Works !== 'undefined' && HAS() && e.prof === 'pirate' && !elder) {
        const sc = Town.byId(e.soc), mine = Works.docks.find((o) => o.soc === e.soc);
        if (mine && !mine.done) opts.push(['dockwork', 9, mine]);
        else if (!mine && sc && sc.wood >= 6) { const sh = Works.findShore(Town.center(sc) || e.x, 150); if (sh) opts.push(['dock', 8, sh]); }
      }
      if (typeof Works !== 'undefined' && HAS() && !elder && !kid) {   /* мостик через яму: один строитель на мостик, пока есть дерево */
        const br = Works.bridges.find((o) => o.soc === e.soc && !o.done), sc = br && Town.byId(e.soc);
        if (br && sc && sc.wood > 0 && !S.ents.some((o) => o !== e && o.task === 'bridge' && o.did === br.id)) opts.push(['bridge', e.prof === 'builder' ? 10 : 6, br]);
      }
      /* распорядок: утром зарядка, днём обед, в гости к друзьям */
      if (tod > .26 && tod < .36 && !elder) opts.push(['exercise', 1.4]);
      if (typeof Fauna !== 'undefined' && !e.sick) { const pa = Fauna.petPick(e); if (pa) opts.push(['pet', kid ? 2.6 : pa.owner === e.id ? 2 : .8, pa]); }   /* погладить зверя (дети — особенно), цыплёнка — покормить */
      if (HAS() && ((tod > .46 && tod < .56) || (tod > .68 && tod < .76))) opts.push(['eat', 3]);
      if (HAS()) { const fr = S.ents.filter((o) => o !== e && alive(o) && (e.rel[o.id] || 0) >= 2 && Town.homeOf(o)); if (fr.length && rf() < .5) opts.push(['visit', 1.2, fr[rr(fr.length)]]); }
      if (!HAS() && !elder && !homeNear(e) && S.homes.length < Math.max(1, Math.floor(S.ents.filter(alive).length / 3))) opts.push(['build', 1.1]);
    }
    const sea0 = (typeof Sky !== 'undefined' && Sky.Y) ? Sky.Y.season : 1;
    /* оружие: в опасности (зомби рядом, общество воюет) — срочно, иначе изредка; из дерева и камня общества */
    if (HAS() && typeof Combat !== 'undefined' && e.age >= 16 && !e.weapon && !elder) { const sc = Town.byId(e.soc); if (sc && sc.wood >= 3) { const dg = Combat.danger(e); if (dg || rf() < .12) opts.push(['arm', dg ? 8 : .6]); } }
    if (HAS() && e.age >= 16) {
      const sc = Town.byId(e.soc), nm = sc ? Town.members(sc).length : 1;
      { let db = null, bd = 1e9; for (const b of Houses.list) if (b.soc === e.soc && Houses.fixable(b)) { const d = Math.abs(b.x0 + b.w / 2 - e.x); if (d < bd) { bd = d; db = b; } } if (db && !elder) opts.push(['repair', e.prof === 'builder' ? 12 : 3, db]); }   /* ближайший повреждённый дом, а не первый по списку (иначе бегает через всю деревню) */
      if (!dusk) {
        opts.push(['explore', .6 + (e.cha || 0) * .8]);
        if (sc && sc.water < nm * 3) { const w3 = nearWater(e, 4, 1, sc.water < nm * 1.5 ? S.W : 80); if (w3) opts.push(['water', sc.water < nm ? 14 : sc.water < nm * 2 ? 6 : 2.5, w3]); }
        if (typeof Works !== 'undefined' && !elder) { const gj = Works.gardenJob(e); if (gj) opts.push(['garden', (e.prof === 'farmer' ? 7 : 0) + (sc && sc.food < nm * 3 ? (sc.food < nm ? 4 : 2) : .5), gj]); }
        if (typeof Works !== 'undefined' && !elder && e.age >= 16 && ((e.seed | 0) % 3 === 0 || e.prof === 'farmer') && !dusk) { const bd = Works.birdNear(e.x, 90); if (bd && !S.ents.some((o) => o.task === 'hunt' && o.bird === bd.id) && (bd.vx > 0 ? bd.x < e.x + 30 : bd.x > e.x - 30)) opts.push(['hunt', sc && sc.food < nm * 3 ? 9 : 5, bd]); }   /* птица ещё не пролетела мимо */
        if (REAL() && !elder && e.age >= 16 && !opts.some((o) => o[0] === 'game')) { const pr = gamePrey(e); if (pr) opts.push(['game', (sc && sc.food < nm * 3 ? 10 : 6) * (typeof Era !== 'undefined' && Era.on && Era.idx === 0 ? 1.5 : 1), pr]); }   /* зверь на карте — редкость: охотник находится почти сразу (в каменном веке — главная еда) */
        const myM = typeof Works !== 'undefined' ? Works.mines.filter((m) => m.soc === e.soc) : [], openM = myM.find((m) => !m.done && !m.dry), stoneRich = sc && (sc.stone || 0) >= 25;
        if (stoneRich) for (const m of myM) if (!m.done && !S.ents.some((o) => alive(o) && o.sh && o.sh.mine === m.id && (o.task === 'shaft' || o.task === 'climb'))) m.done = true;   /* камня вдоволь — простаивающую шахту бросают (её разберут на брёвна) */
        if (openM || myM.length < 2) {   /* новую шахту — только если своих меньше двух (иначе копают свою недокопанную) */
          if (e.prof === 'mason' && !elder && (!HAS() || Town.deepOK(Town.byId(e.soc)))) opts.push(['shaft', ores().some((o) => Math.abs(o.x - e.x) < 170) && !Works.mines.some((m) => m.soc === e.soc && m.ore && !m.done) ? 7 : nearStone(e) ? 1.2 : 4]);   /* есть залежь — шахтёр идёт к ней охотно */
          if (stoneRich) { const o = opts[opts.length - 1]; if (o && o[0] === 'shaft') o[1] *= .15; }
        }
        /* громоотвод за деревней: когда у общества есть дом и уже бывали грозы (иногда и просто так) */
        if (typeof Works !== 'undefined' && sc && !elder && nm >= 2 && rf() < .25 && !Works.rods.some((r) => r.soc === sc.id) && (sc.stone >= 3 || sc.bank >= 6) && Houses.list.some((b) => b.soc === sc.id && b.done)) { const rs = Works.rodSite(sc.id, Town.center(sc) || e.x); if (rs) opts.push(['rod', S.stats.lightning ? 6 : .8, rs]); }
      }
      const pr = e.prof || 'none', st = Town.site(e);
      if (st && !elder) opts.push(['house', pr === 'builder' ? 10 : 2.2, st]);
      if (!elder && !dusk) {   /* новая эпоха: старый дом без жильцов разбирают по кускам, брошенную шахту — на балки */
        const ob = Houses.list.find((b) => b.soc === e.soc && b.razb && b.done && !b.ruin); if (ob) opts.push(['razb', pr === 'builder' ? 10 : 3, ob]);
        if (typeof Works !== 'undefined') { const dm = Works.mines.find((m) => (m.soc === e.soc || !Town.byId(m.soc)) && m.done && Math.abs(m.x0 - e.x) < 260 && !S.ents.some((o) => o !== e && alive(o) && ((o.task === 'unmine' && o.mid === m.id) || (o.sh && o.sh.mine === m.id && (o.task === 'shaft' || o.task === 'climb'))))); const sc2 = Town.byId(e.soc);
          if (dm) opts.push(['unmine', (pr === 'mason' || pr === 'builder' ? 6 : 3) * (sc2 && (sc2.stone || 0) >= 25 ? 2.5 : 1) * (sc2 && (sc2.wood || 0) < 10 ? 2 : 1), dm]); }   /* брошенную шахту разбирает любой взрослый — брёвна крепи в сундук; камня много или дров мало — охотнее */
      }
      if (typeof Flight !== 'undefined') Flight.opts(e, opts, dusk, elder);   /* летательный аппарат: стройка, ремонт, обломки */
      if (!dusk) {
        if (pr === 'mason') { const sn = nearStone(e); if (sn) opts.push(['quarry', 5, sn]); }
        if (pr === 'trader') opts.push(['trade', 4]);
        const civ = { priest: 'church', scholar: 'library', crafter: 'workshop' }[pr]; if (civ) { const pl = Town.place(e, civ); if (pl) opts.push(['job', 7, pl, civ]); }
        if (tod > .26 && tod < .45 && pr !== 'priest') { const pl = Town.place(e, 'church'); if (pl) opts.push(['pray', 2.2, pl]); }
        { const pl = Town.place(e, 'library'); if (pl) opts.push(['read', pr === 'scholar' ? 0 : .8, pl]); }
      } else { const pl = Town.place(e, 'tavern'); if (pl) opts.push(pr === 'barkeep' ? ['job', 9, pl, 'tavern'] : ['drink', 4, pl]); }
    }
    /* время года и погода меняют привычки: зимой — костры, летом — купание, весной — посадки, в дождь — под крышу */
    { const sea = (typeof Sky !== 'undefined' && Sky.Y) ? Sky.Y.season : 1, wet = S.weather > 0;
      if (sea === 3 && !dusk) { const c = campNear(e), hh = hearth(e); if (hh) opts.push(['hearth', 4, hh]); if (c) opts.push(['camp', 3.5]); else if (!elder && firePlace(e) != null) opts.push(['fire', hh ? .6 : 2.2]); }
      if (sea === 1 && !dusk && !wet) { const w2 = nearWater(e, 60, 3); if (w2) opts.push(['swim', 3.2, w2]); }
      if (wet) { const hh = HAS() && Town.homeOf(e); if (hh) opts.push(['shelterH', 6, hh]); else { const hm = homeNear(e); if (hm) opts.push(['shelter', 6, hm]); } }
      for (const o of opts) { if (o[0] === 'chop' && sea === 2) o[1] *= 2.4; if (o[0] === 'fish' && sea === 3) o[1] *= .25; if (o[0] === 'chop' && e.prof === 'lumber') o[1] *= 3.5; if (o[0] === 'fish' && e.prof === 'fisher') o[1] *= 3.5; } }
    if (REAL()) {   /* реализм: сначала выжить. Голоден и есть еда — ест; еды нет — все добывают; замёрз — к теплу */
      const h = hungerOf(e), food = foodFor(e), T = bodyT(e);
      if (h > .7 && food >= .6) opts.length = 0, opts.push(['eat', 50]);
      else {
        if (h > .7 || (HAS() && e.soc != null && Town.byId(e.soc) && (Town.byId(e.soc).food || 0) < Town.members(Town.byId(e.soc)).length * 1.5)) {
          const k = h > 1 ? 6 : 2.5;
          if (!kid && !elder && !opts.some((o) => o[0] === 'game')) { const pr = gamePrey(e); if (pr) opts.push(['game', 3, pr]); }
          for (const o of opts) if (['hunt', 'game', 'fish', 'dockfish', 'garden', 'forage'].includes(o[0])) o[1] *= k;
          if (!kid && !elder && !opts.some((o) => o[0] === 'hunt') && typeof Works !== 'undefined') { const bd = Works.birdNear(e.x, 90); if (bd && !S.ents.some((o) => o.task === 'hunt' && o.bird === bd.id)) opts.push(['hunt', 4 * k, bd]); }   /* голод: охотится каждый взрослый */
          const fg = nearForage(e); if (fg && !opts.some((o) => o[0] === 'forage')) opts.push(['forage', 2 * k, fg]);
          if (!opts.some((o) => o[0] === 'fish')) { const wt = nearWater(e, 60, 3); if (wt) opts.push(['fish', 1.5 * k, wt]); }
          /* голод уже ранит: работа подождёт; добыть еду рядом нечем — идёт искать её подальше (не рубит дрова до смерти) */
          if (h > 1.2) {
            for (const o of opts) if (STARVE_SKIP.has(o[0])) o[1] *= .1;
            if (!kid && !opts.some((o) => FOOD_TASKS.has(o[0]))) opts.push(['seekfood', 40]);
          }
        }
        if (T < 6) {   /* холодно: к своему очагу, к костру или развести огонь (если есть дрова или валежник) */
          const c = campNear(e), hh = hearth(e), k = T < 2 ? 3 : 1; if (hh) opts.push(['hearth', 25 * k, hh]); if (c) opts.push(['camp', 25 * k]);
          else if (!elder && fuelFor(e, false) && firePlace(e) != null) opts.push(['fire', 30 * k]);
          for (const o of opts) if (['swim', 'readwalk', 'exercise', 'stars', 'flower', 'wander', 'chat', 'rps', 'explore', 'rest', 'together'].includes(o[0])) o[1] *= .1;
        }
      }
    }
    if (typeof Era !== 'undefined' && Era.on) for (let k = opts.length - 1; k >= 0; k--) if (!Era.ok(opts[k][0])) opts.splice(k, 1);   /* кампания: чего ещё не придумали в эту эпоху */
    if (!opts.length) opts.push(['wander', 1]);
    if (e.preg) for (const o of opts) if (['chop', 'quarry', 'shaft', 'house', 'repair', 'dockwork', 'dock', 'bridge', 'arm', 'explore', 'build', 'rod', 'game'].includes(o[0])) o[1] *= .15;
    /* рабочая смена: начатое дело держится 45–90 с (то же дело — в 6 раз охотнее, прогулки и посиделки — в 5 раз реже),
       а не «рубит — гуляет — болтает — рыбачит» каждые 10 с. Нужды (еда, холод, сон, помощь) стоят выше и смену прерывают */
    { const sc1 = HAS() && e.soc != null && Town.byId(e.soc), nm1 = sc1 ? Town.members(sc1).length : 1, dry = sc1 && (sc1.water || 0) < nm1 * 1.5, hungry = sc1 && (sc1.food || 0) < nm1 * 1.5;
      if (dry || hungry) {   /* в деревне кончаются вода или еда — смену бросают, сначала нужды */
        if (e.shift && !(dry && e.shift.k === 'water') && !(hungry && FOOD_TASKS.has(e.shift.k))) e.shift = null;
        for (const o of opts) { if (dry && o[0] === 'water') o[1] *= 2.5; if (hungry && FOOD_TASKS.has(o[0])) o[1] *= 2; }
      }
      if (e.shift && S.frame < e.shift.until && !dusk) for (const o of opts) { if (o[0] === e.shift.k) o[1] *= 6; else if (LEISURE.has(o[0])) o[1] *= .2; } }
    if (e.noWay && S.frame - e.noWay.f < 3600) for (const o of opts) if (o[0] === e.noWay.k) o[1] *= .08;   /* минуту назад не смог дойти до этого дела — пока за него не берётся (не ходит кругами) */
    if (typeof Persona !== 'undefined') Persona.weigh(e, opts);   /* характер: трудяга, лентяй, любопытный, заботливый… */
    let tot = 0; for (const o of opts) tot += o[1]; let r = rf() * tot, ch = opts[0];
    for (const o of opts) { r -= o[1]; if (r <= 0) { ch = o; break; } }
    if (WORKS.has(ch[0]) && !(e.shift && e.shift.k === ch[0] && S.frame < e.shift.until)) e.shift = { k: ch[0], until: S.frame + 2700 + rr(2700) };
    switch (ch[0]) {
      case 'wander': { start(e, 'wander', elder ? 'Гуляет с тростью' : 'Гуляет', 400 + rr(500)); let l = 0, r = 0; for (const o of S.ents) if (o !== e && alive(o) && Math.abs(o.x - e.x) < 50) { if (o.x < e.x) l++; else r++; } e.wdir = rf() < .3 ? (rf() < .5 ? -1 : 1) : l === r ? (rf() < .5 ? -1 : 1) : l > r ? 1 : -1; { const hx = homeX(e); if (hx != null && Math.abs(hx - e.x) > 50) e.wdir = sgn(hx - e.x); }   /* далеко от дома — гуляет в его сторону */ e.wgo = e.x + e.wdir * (elder ? 18 + rr(25) : 30 + rr(60)); e.dir = e.wdir; e.t2 = 60 + rr(120); break; }   /* гуляет — уходит в одну сторону (чаще туда, где меньше народу), а не топчется взад-вперёд */
      case 'seek': { const t = ch[2]; start(e, 'seek', t.soc != null ? 'Идёт к людям «' + ((Town.byId(t.soc) || {}).name || '') + '»' : 'Ищет, к кому прибиться', 1200, t.x + (e.x < t.x ? -6 : 6)); break; }
      case 'readwalk': start(e, 'readwalk', 'Гуляет и читает книгу', 350 + rr(450)); e.rdSit = rf() < .35; if (e.rdSit) e.txt = 'Сел' + (e.fem ? 'а' : '') + ' почитать книгу'; e.t2 = 0; e.page = 0; e.fin = () => { e.smart = (e.smart || 0) + .15; }; e.phase = 'do'; break;
      case 'rest': start(e, 'rest', 'Отдыхает', 150 + rr(200)); e.restSit = rf() < .6; if (e.restSit) e.txt = 'Сидит на земле, отдыхает'; break;
      case 'rps': { const o = ch[2]; if (!alive(o) || o.sleep || o.fight) { start(e, 'rest', 'Отдыхает', 150); break; } pairRps(e, o); break; }
      case 'propose': { const m = mate; if (!alive(m) || m.sleep || m.fight) { start(e, 'wander', 'Гуляет', 200); break; }
        start(e, 'propose', 'Идёт делать предложение ' + nm(m, 'd'), 900, m.x + (e.x < m.x ? -5 : 5)); e.dur = 230; e.pid = m.id; start(m, 'proposed', 'Ждёт ' + nm(e, 'v'), 1400); m.pid = e.id;
        e.fin = () => { const q = byId(e.pid); if (!q || !alive(q)) return;
          if (rf() < .9) { e.engaged = q.engaged = true; e.rel[q.id] = (e.rel[q.id] || 0) + 2; q.rel[e.id] = (q.rel[e.id] || 0) + 2; emote(e, 'heart', 150); emote(q, 'heart', 150); if (HAS()) Town.note('Помолвка: ' + e.name + ' и ' + q.name + '. ' + (q.fem ? 'Она согласилась' : 'Он согласился') + '!', Town.byId(e.soc)); }
          else { emote(e, 'broken', 120); emote(q, 'ask', 80); e.rel[q.id] = (e.rel[q.id] || 0) - 1; }
          q.tt = Math.min(q.tt, 40); };
        break; }
      case 'tell': { const to = ch[2]; start(e, 'tell', 'Идёт рассказать ' + nm(to, 'd') + ' новость', 900, to.x + (e.x < to.x ? -3 : 3)); e.dur = 120; e.tellTo = to.id; break; }
      case 'affair': { const o = ch[2]; if (!alive(o) || o.sleep || o.fight) { start(e, 'wander', 'Гуляет', 200); break; }
        let m0 = (e.x + o.x) / 2; const mt = byId(e.mate); if (mt && Math.abs(mt.x - m0) < 45) m0 = Math.max(8, Math.min(S.W - 9, m0 + (m0 >= mt.x ? 1 : -1) * 35));   /* подальше от партнёра */
        const sd = e.x < o.x ? -1 : 1; start(e, 'affair', 'Украдкой идёт к ' + nm(o, 'd'), 900, m0 + sd * 2); start(o, 'affair', 'Украдкой идёт к ' + nm(e, 'd'), 900, m0 - sd * 2);
        e.dur = o.dur = 260 + rr(160); e.lover = o.id; o.lover = e.id; e.sneak = o.sneak = 70; break; }
      case 'bench': { const bs = ch[2], seats = [bs.x - 3.4, bs.x + 3.4], free = seats.filter((x) => !S.ents.some((o) => o !== e && alive(o) && o.task === 'bench' && Math.abs((o.goal != null ? o.goal : o.x) - x) < 1));
        if (!free.length) { start(e, 'rest', 'Отдыхает', 200); e.restSit = true; break; }
        start(e, 'bench', 'Идёт посидеть на лавочке', 800, free[rr(free.length)]); e.dur = 300 + rr(400); e.bdir = rf() < .5 ? -1 : 1; break; }
      case 'flower': { const f = ch[2]; start(e, 'flower', 'Идёт за цветком', 900, f.x + (e.x < f.x ? -2 : 2)); e.dur = 200; e.fl = f; e.hold = null; break; }
      case 'carrykid': { const kd = ch[2]; start(e, 'carrykid', 'Идёт к ' + nm(kd, 'd'), 600, kd.x + (e.x < kd.x ? -1.2 : 1.2)); e.dur = 300 + rr(260); e.kidId = kd.id; break; }
      case 'chat': { const o = friend; pairUp(e, o, 'chat', 'Болтает с ', 200 + rr(120)); e.chatWith = o.id; o.chatWith = e.id; emote(e, 'talk', 60); if (e.age >= 14 && o.age >= 14 && (e.rel[o.id] || 0) < 2 && e.mate !== o.id) { e.greetWait = true; o.greetWait = true; } break; }
      case 'together': start(e, 'together', 'Гуляет ' + snm(mate), 260 + rr(200)); e.rel[mate.id] = (e.rel[mate.id] || 0) + .5; break;
      case 'wed': {
        const hm = S.homes.reduce((a, b) => (!a || Math.abs(b.x - e.x) < Math.abs(a.x - e.x)) ? b : a, null);
        start(e, 'wed', 'Идёт жениться', 900, hm.x + (e.fem ? -2 : 2)); e.dur = 190;
        if (mate.task !== 'wed' && alive(mate)) { start(mate, 'wed', 'Идёт жениться', 900, hm.x + (mate.fem ? -2 : 2)); mate.dur = 190; }
        break;
      }
      case 'camp': { const c = campNear(e); start(e, 'camp', 'Греется у костра', 500 + rr(400), campSeat(e, c)); break; }
      case 'fire': { if (REAL() && !fuelFor(e, false)) { start(e, 'rest', 'Нет дров на костёр', 120); emote(e, 'down', 60); break; } const fx = firePlace(e); if (fx == null) { start(e, 'rest', 'Негде развести костёр', 120); break; } const sd = fx > e.x ? 1 : -1; start(e, 'fire', REAL() ? 'Несёт дрова и разжигает костёр' : 'Разжигает костёр', 400, fx - sd * 5); e.fireX = fx; e.dur = 90; break; }   /* реализм: дрова из запасов или валежник */
      case 'hearth': goRoom(e, ch[2], 'camp', 'Греется у очага', 1200, 500 + rr(400)); break;
      case 'chop': { const tr = ch[2]; start(e, 'chop', 'Идёт рубить дерево', 700, tr.x + (e.x < tr.x ? -2 : 2)); e.tx = tr.x; e.dur = 200; break; }
      case 'fish': { const w = ch[2]; start(e, 'fish', 'Идёт на рыбалку', 900, w.x); e.dur = 420; e.wx = w.wx; break; }
      case 'swim': { const w = ch[2]; start(e, 'swim', 'Идёт купаться', 700, w.wx); e.dur = 360; break; }
      case 'sow': start(e, 'sow', 'Сажает семена', 420); break;
      case 'shelter': { const hm = ch[2]; start(e, 'shelter', 'Прячется от дождя', 600, hm.x + (rf() < .5 ? -2 : 2)); e.dur = 500; break; }
      case 'bury': { const b = ch[2]; start(e, 'bury', 'Идёт хоронить ' + nm(b, 'v'), 900, b.x + (e.x < b.x ? -2.5 : 2.5)); e.bt = b.id; e.grave = null; e.dur = 160; b.claim = e.id; break; }
      case 'fl': Flight.begin(e, ch[2]); break;
      case 'house': { const b = ch[2]; start(e, 'house', 'Идёт на стройку', 900, b.x0 + 3 + rf() * (b.w - 6)); e.dur = 420 + rr(200); e.bid = b.id; break; }
      case 'razb': { const b = ch[2]; start(e, 'razb', 'Идёт разбирать ' + b.name.toLowerCase(), 900, b.x0 + 2 + rf() * (b.w - 4)); e.dur = 500 + rr(200); e.bid = b.id; break; }
      case 'unmine': unmineNext(e, ch[2]); break;
      case 'quarry': { const sn = ch[2]; start(e, 'quarry', 'Идёт добывать камень', 800, sn.x + (e.x < sn.x ? -2 : 2)); e.dur = 180; e.tx = sn.x; e.ty = sn.y; break; }
      case 'trade': {
        const sc = Town.byId(e.soc), m = sc ? Town.members(sc).filter((o) => o !== e) : [], o = m.length ? m[rr(m.length)] : null;
        start(e, 'trade', o ? 'Торгует ' + snm(o) : 'Торгует', 700, o ? o.x + (e.x < o.x ? -3 : 3) : null); e.dur = 200;
        e.fin = () => { Town.earn(e, 5); emote(e, 'money', 90); if (o) e.rel[o.id] = (e.rel[o.id] || 0) + .3; }; break;
      }
      case 'arm': start(e, 'arm', 'Мастерит оружие', 240 + rr(120)); e.fin = () => { const w = Combat.craft(e, Town.byId(e.soc)); if (w) { emote(e, 'spark', 110); Town.note(e.name + ' сделал' + (e.fem ? 'а' : '') + ' себе ' + Combat.WEAP[w].n.toLowerCase(), Town.byId(e.soc)); } }; break;
      case 'repair': { const b = ch[2]; start(e, 'repair', 'Идёт чинить ' + b.name.toLowerCase(), 900, b.x0 + 3 + rf() * (b.w - 6)); e.dur = 360 + rr(200); e.bid = b.id; break; }
      case 'explore': {
        const d = rf() < .5 ? -1 : 1, tx = Math.max(5, Math.min(S.W - 6, e.x + d * (60 + rr(110))));
        start(e, 'explore', 'Исследует мир', 1600, tx); e.dur = 90 + rr(90);
        e.fin = () => { if (rf() < .35) { const f = nearWater(e) ? 'воду' : nearStone(e) ? 'камень' : nearTree(e) ? 'лес' : null; if (f) { emote(e, 'spark', 100); Town.note(e.name + (e.fem ? ' нашла ' : ' нашёл ') + f + ' в походе', Town.byId(e.soc)); } } }; break;
      }
      case 'rod': { const rs = ch[2]; start(e, 'rod', 'Идёт ставить громоотвод', 1500, rs.x + (e.x < rs.x ? -1.5 : 1.5)); e.dur = 260;
        e.fin = () => { const sc = Town.byId(e.soc); if (!sc || Works.rods.some((r) => r.soc === sc.id)) return; if (Works.buildRod(sc.id, rs.x)) { if (sc.stone >= 3) sc.stone -= 3; else sc.bank = Math.max(0, sc.bank - 6); Town.note(e.name + (e.fem ? ' поставила' : ' поставил') + ' громоотвод за деревней', sc); emote(e, 'spark', 100); } }; break; }
      case 'water': { const w = ch[2]; start(e, 'water', 'Идёт за водой', 900, w.x); e.dur = 140; e.fin = () => { let n = 3; if (REAL()) { n = 0; const W2 = S.W; for (let dx = -7; dx <= 7 && n < 3; dx++) for (let y = Math.round(e.y) - 6; y <= Math.round(e.y) + 14 && n < 3; y++) { const i = y * W2 + Math.floor(e.x) + dx; if (S.A.type[i] === E.WATER) { S.put(i, E.AIR); n++; } } if (!n) { emote(e, 'down', 50); e.noWay = { f: S.frame, x: e.x, k: 'water' }; return; } } gain(e, 'water', REAL() ? n * 3 : 9); emote(e, 'note', 60); }; break; }   /* реализм: воду черпают из водоёма */
      case 'forage': { const l = ch[2]; start(e, 'forage', 'Собирает съедобные травы', 900, l.x + (e.x < l.x ? -1 : 1)); e.dur = 220;
        e.fin = () => { if (!REAL()) { gain(e, 'food', 4); emote(e, 'meat', 70); return; }   /* реализм: срывает настоящие растения рядом — еда по числу сорванного */
          const A = S.A, W2 = S.W; let n = 0; for (let dx = -4; dx <= 4 && n < 8; dx++) for (let y = l.y - 4; y <= l.y + 2 && n < 8; y++) { const i = y * W2 + l.x + dx; if (A.type[i] === E.LEAF && A.aux[i] >= 6 && A.aux[i] <= 17) { S.put(i, E.AIR); n++; } }
          if (n) { gain(e, 'food', Math.ceil(n / 3)); emote(e, 'meat', 70); } else emote(e, 'down', 50); }; break; }
      case 'shaft': {
        let mine = null; if (typeof Works !== 'undefined') { let bd = 1e9; for (const m of Works.mines) if (m.soc === e.soc && !m.done && !m.dry && m.steps.length && m.steps.length < 70) { const d = Math.abs(m.x0 - e.x); if (d < bd) { bd = d; mine = m; } } }   /* своя недокопанная — где бы ни была, а не новая рядом */
        if (mine && !mine.done && mine.steps.length && mine.steps.length < 70) { const end = mine.steps[mine.steps.length - 1]; start(e, 'shaft', 'Спускается в шахту', 1600, end[0] + .5); e.dur = 3000; e.sh = { x0: mine.x0, dir: mine.dir, steps: 0, max: 8 + rr(16), mine: mine.id, per: mine.per || 6, ore: mine.ore, tx: mine.tx, ty: mine.ty }; }
        else {
          /* место под шахту — только у подножия склона: склон поднимается на 6+ за 6 клеток и на 16+ за 12, ход идёт в холм, не под домами */
          const top = surfTop;
          const face = (x, d) => { if (x < 8 || x > S.W - 9 || x + d * 26 < 4 || x + d * 26 > S.W - 5) return false; if (Houses.list.some((b) => Math.min(x, x + d * 26) < b.x0 + b.w + 4 && Math.max(x, x + d * 26) > b.x0 - 4)) return false; if (Works.mines.some((m) => Math.abs(m.x0 - x) < 24)) return false; { const g = top(x); for (let k = 1; k <= 3; k++) { const t = S.A.type[(g - k) * S.W + x]; if (KIND[t] === K.LIQUID) return false; } }   /* вход не под водой */ return top(x) - top(x + d * 6) >= 6 && top(x) - top(x + d * 12) >= 16; };
          const om = oreMine(e, top);
          if (om) { start(e, 'shaft', 'Идёт закладывать шахту к залежи: ' + ORE_RU[om.t], 1400, om.x0 + .5); e.dur = 3000; e.sh = { x0: om.x0, dir: om.dir, steps: 0, max: Math.min(70, om.k + 10), mine: null, per: 1, ore: om.t, tx: om.ox, ty: om.oy }; break; }
          let spot = null; for (let off = 0; off < 140 && !spot; off += 3) for (const sg of [1, -1]) { const x = Math.round(e.x + sg * off); for (const d of [1, -1]) if (face(x, d)) { spot = [x, d]; break; } if (spot) break; }
          if (!spot) { const sn = nearStone(e); if (sn) start(e, 'quarry', 'Идёт добывать камень', 800, sn.x + (e.x < sn.x ? -2 : 2)), e.dur = 180, e.tx = sn.x, e.ty = sn.y; else start(e, 'wander', 'Гуляет', 200); break; }
          start(e, 'shaft', 'Идёт копать штольню', 1200, spot[0]); e.dur = 3000; e.sh = { x0: spot[0], dir: spot[1], steps: 0, max: 10 + rr(14), mine: null };
        }
        break;
      }
      case 'dock': { const o = Works.newDock(e.soc, ch[2]); Town.note(e.name + (e.fem ? ' начала' : ' начал') + ' строить причал', Town.byId(e.soc)); start(e, 'dockwork', 'Строит причал', 900, o.x0 + .5); e.dur = 700; e.did = o.id; break; }
      case 'dockwork': { const o = ch[2]; start(e, 'dockwork', 'Строит причал', 900, o.x0 + .5); e.dur = 700; e.did = o.id; break; }
      case 'bridge': { const o = ch[2]; start(e, 'bridge', 'Строит мостик через яму', 900, Works.bridgeStand(o)); e.dur = 700; e.did = o.id; break; }
      case 'dockfish': { const ds = ch[2]; start(e, 'fish', 'Идёт рыбачить на причал', 1200, ds.x); e.dur = 480; e.wx = ds.wx; e.dockSit = !!ds.edge; break; }
      case 'exercise': start(e, 'exercise', 'Делает зарядку', 200 + rr(80)); break;
      case 'pet': { const a = ch[2], K = Fauna.KINDS[a.k]; start(e, 'pet', (K.peck ? 'Идёт покормить ' : 'Идёт погладить ') + K.va, 700, a.x - (sgn(a.x - e.x) || 1) * 2.5); e.petA = a.id; e.petDone = 0; e.dur = 160 + rr(140); break; }
      case 'eat': { const far = e.noWay && e.noWay.k === 'eat' && S.frame - e.noWay.f < 3600, hh = !far && HAS() && Town.homeOf(e), hr = !far && hearth(e); if (hr) goRoom(e, hr, 'eat', 'Обедает', 900, 260); else if (hh) goRoom(e, { b: hh.b, r: hh.r, ri: e.home.r }, 'eat', 'Ест дома', 900, 260); else { start(e, 'eat', 'Перекусывает', 240); e.dur = 240; } e.food = mealKind(e, !!(hr || hh)); e.fin = () => { if (!eatNow(e)) { emote(e, 'down', 70); e.txt = 'Нечего есть'; } }; break; }
      case 'visit': { const o = ch[2], hh = Town.homeOf(o); goRoom(e, { b: hh.b, r: hh.r, ri: o.home.r }, 'visit', 'В гостях у ' + nm(o, 'r'), 1200, 300 + rr(200)); e.fin = () => { e.rel[o.id] = (e.rel[o.id] || 0) + .7; o.rel[e.id] = (o.rel[e.id] || 0) + .4; emote(e, 'heart', 70); }; break; }
      case 'dance': { const c = campNear(e); start(e, 'dance', 'Танцует у костра', 600, campSeat(e, c)); e.dspot = e.goal; e.dur = 260 + rr(160); e.fin = () => { for (const o of S.ents) if (o !== e && alive(o) && o.task === 'dance' && Math.abs(o.x - e.x) < 20) e.rel[o.id] = (e.rel[o.id] || 0) + .4; }; break; }
      case 'stars': start(e, 'stars', 'Смотрит на звёзды', 300 + rr(200)); break;
      case 'tag': { const o = ch[2]; start(e, 'tag', 'Играет в догонялки ' + snm(o), 260 + rr(160)); e.chase = o.id; if (o.task !== 'tag') { start(o, 'tag', 'Убегает от ' + nm(e, 'r'), e.tt); o.flee = e.id; } break; }
      case 'heal': startHeal(e, ch[2]); break;
      case 'planttree': { const ts = ch[2]; start(e, 'planttree', 'Идёт сажать дерево', 900, ts.x + (e.x < ts.x ? -2.5 : 2.5)); e.dur = 220; e.tspot = ts; e.tkind = rf() < .35 ? E.CONE : E.SEED; break; }
      case 'garden': { const j = ch[2], q = Works.bedOf(j); if (!q) { start(e, 'wander', 'Гуляет', 200); break; }
        const txt = { hoe: 'Вскапывает грядку', plant: 'Сажает ' + Works.CROP_RU[q.crop], water: 'Поливает огород', harvest: 'Собирает урожай' }[j.act];
        start(e, 'garden', txt, 900, q.x + (e.x < q.x ? -3 : 3)); e.dur = { hoe: 200, plant: 150, water: 130, harvest: 120 }[j.act]; e.job = j; break; }
      case 'seekfood': {   /* туда, где меньше людей (там больше трав и дичи), на 60–120 клеток */
        let l = 0, rr3 = 0; for (const o of S.ents) if (o !== e && alive(o) && Math.abs(o.x - e.x) < 120) { if (o.x < e.x) l++; else rr3++; }
        const d = l === rr3 ? (rf() < .5 ? -1 : 1) : l < rr3 ? -1 : 1, tx = Math.max(6, Math.min(S.W - 7, e.x + d * (60 + rr(60))));
        start(e, 'explore', 'Ищет еду', 1500, tx); e.dur = 60; emote(e, 'meat', 70); break;
      }
      case 'game': { const a = ch[2]; start(e, 'hunt', 'Выслеживает: ' + Fauna.KINDS[a.k].n.toLowerCase(), 1600, a.x - sgn(a.x - e.x) * 14); e.prey = a.id; e.shots = 0; e.t2 = 20; e.pickT = 0; break; }
      case 'hunt': { const bd = ch[2], far = Math.abs(bd.x - e.x) > 34; start(e, 'hunt', 'Высматривает птицу с луком', 1400, far ? Math.max(4, Math.min(S.W - 5, e.x + Math.sign(bd.x - e.x) * 12)) : null); e.dur = 0; e.bird = bd.id; e.shots = 0; e.t2 = 14; e.pickT = 0; break; }   /* стреляет с места, где стоит (раньше шёл на перехват и не успевал) */
      case 'job': {
        const civ = ch[3], T = { church: ['preach', 'Служит в церкви'], library: ['study', 'Работает в библиотеке'], workshop: ['craft', 'Мастерит в мастерской'], tavern: ['serve', 'Работает в таверне'] }[civ];
        goRoom(e, ch[2], T[0], civ === 'library' && ch[2].r.role !== 'library' ? 'Учит детей в школе' : T[1], 1200, 500 + rr(300)); e.fin = () => { Town.earn(e, civ === 'workshop' ? 5 : 3); emote(e, 'money', 80); }; break;
      }
      case 'pray': goRoom(e, ch[2], 'pray', 'Молится в церкви', 1200, 300 + rr(150)); e.fin = () => { for (const o of S.ents) if (o !== e && alive(o) && sameRoom(e, o) && (o.task === 'pray' || o.task === 'preach')) { e.rel[o.id] = (e.rel[o.id] || 0) + .4; if (o.task === 'preach') Town.pay(e, o, 1); } }; break;
      case 'read': goRoom(e, ch[2], 'read', ch[2].r.role === 'library' ? 'Читает в библиотеке' : 'Читает в школе', 1200, 300 + rr(200)); e.fin = () => { e.smart = (e.smart || 0) + .5; }; break;
      case 'drink': goRoom(e, ch[2], 'drink', 'Отдыхает в таверне', 1200, 360 + rr(200)); e.fin = () => {
        const bk = S.ents.find((o) => alive(o) && o.task === 'serve' && sameRoom(e, o)); if (bk) Town.pay(e, bk, 2); else { const sc = Town.byId(e.soc); if (sc && (e.money || 0) >= 2) { e.money -= 2; sc.bank += 2; } }
        for (const o of S.ents) if (o !== e && alive(o) && sameRoom(e, o) && o.task === 'drink') e.rel[o.id] = (e.rel[o.id] || 0) + .6; }; break;
      case 'shelterH': { const hh = ch[2]; goRoom(e, { b: hh.b, r: hh.r, ri: e.home.r }, 'shelter', 'Пережидает дождь дома', 900, 500); break; }
      case 'build': { const s = flatSite(e); if (!s) { start(e, 'wander', 'Гуляет', 200); break; } start(e, 'build', 'Идёт строить дом', 1500, s.x0 - 2); e.site = s; e.dur = 0; break; }
    }
  }
  /* где можно развести костёр: не ближе 8 клеток к домам и без горючего рядом (дерево, листва, порох, масло, газ) */
  const FLAM = new Set([E.WOOD, E.LEAF, E.GUNP, E.OIL, E.GAS]);
  const GRASS = new Set([E.LITTER, E.SEED, E.CONE, E.FSEED, E.SPROUT, E.LEAF]);
  /* место для костра: возвращает ряд, где лягут брёвна (воздух над землёй), или false. На склоне ряд берётся по настоящей
     земле под кострищем, а не по ногам разжигающего: под обоими брёвнами земля на одной высоте, камни по бокам не ниже их */
  function safeFire(x, y0, lax) {   /* lax — замерзают (реализм): можно ближе к людям и деревьям */
    if (x < 4 || x >= S.W - 4) return false;
    const y = graveGround(x, y0); if (y < 0 || Math.abs(y - y0) > (lax ? 8 : 4)) return false; { const g2 = graveGround(x + 1, y); if (lax ? (g2 < 0 || Math.abs(g2 - y) > 1) : g2 !== y) return false; }
    for (const sx of [x - 1, x + 2]) { const gs = graveGround(sx, y); if (gs < 0 || gs > y + (lax ? 1 : 0) || gs < y - (lax ? 3 : 2)) return false; }
    if (S.ents.filter((o) => alive(o) && Math.abs(o.x - x) < (lax ? 4 : 7) && Math.abs(o.y - y) < 8).length > (lax ? 2 : 1)) return false;   /* рядом стоит кто-то кроме разжигающего — не разводит */
    if (HAS() && Houses.list.some((b) => x > b.x0 - 9 && x < b.x0 + b.w + 9)) return false;
    for (let dy = -6; dy <= 1; dy++) for (let dx = -3; dx <= 3; dx++) { const i = (y + dy) * S.W + x + dx; const ft = S.A.type[i]; if (FLAM.has(ft) && !(dy === 1) && !(lax && (ft === E.LEAF || ft === E.LITTER || ft === E.SEED || ft === E.SPROUT || ft === E.FSEED))) return false; }   /* замерзающие разводят и в траве — её вокруг вырывают */
    /* над костром жар и искры поднимаются высоко: в 10 клетках вбок и 35 вверх не должно быть крон и стволов, иначе загорится лес */
    for (let dy = lax ? -22 : -40; dy <= 1; dy += 2) { if (y + dy < 1) break; for (let dx = lax ? -9 : -16; dx <= (lax ? 9 : 16); dx += 2) { const xx = x + dx; if (xx < 1 || xx >= S.W - 1) continue; const t = S.A.type[(y + dy) * S.W + xx]; if ((t === E.LEAF && !(lax && dy >= -3)) || t === E.WOOD) return false; } }
    return y;
  }
  /* очаг в своём доме (жилая комната на первом этаже, над которой есть ещё жильё) */
  function hearth(e) {
    if (!HAS()) return null;
    for (const b of Houses.list) { if (!b.done || b.ruin || (b.soc !== e.soc && !(e.home && e.home.b === b.id))) continue; const k = b.rooms.findIndex((r) => r.role === 'home' && r.f === 0 && b.rooms.some((q) => q.role === 'home' && q.f > 0)); if (k >= 0) return { b, r: b.rooms[k], ri: k }; }
    return null;
  }
  function placeLog(x, y) { const i = y * S.W + x; if (S.A.type[i] === E.AIR) { S.put(i, E.WOOD); return true; } return false; }
  function run(e) {
    const W = S.W, fy = Math.round(e.y);
    if (e.task === 'bury' && e.grave != null && e.phase === 'go' && e.goal == null) { rerouteGrave(e); return; }
    if (e.task === 'heal' && e.phase === 'go' && e.goal == null) { e.cantReach = e.healT; e.hurry = false; e.tt = 0; emote(e, 'ask', 60); return; }   /* к пострадавшему не пройти — больше не рвётся */   /* путь закрыт (стена, постройка, обрыв) */
    if (e.task === 'bury' && e.grave != null && e.phase === 'go') { const b = byId(e.bt); if (b && b.dead && b.dragBy === e.id) { const tx = e.x - (sgn(e.grave - e.x) || 1) * 2.5; b.x += (tx - b.x) * .2; b.y = e.y; b.ry = e.y; b.vy = 0; } }   /* тащит тело за собой — плавно, позади по ходу */
    /* движение к цели */
    /* цель не даётся (10 с почти не двигается) — бросает затею; ночью ложится спать где стоит */
    if (e.goal != null && e.phase === 'go') {
      if (e.blockF != null && S.frame - e.blockF < 3 && sgn(e.goal - e.x) === e.blockD) { e.blockF = null; e.gx = e.x; e.gy = e.y; e.gt = 400; if (e.task === 'sleep' && e.room) e.homeBad = S.frame; }   /* путь к цели закрыт постройкой — сразу как «не дойти» */
      if (e.gx == null || Math.abs(e.x - e.gx) > 2 || Math.abs(e.y - e.gy) > 2) { e.gx = e.x; e.gy = e.y; e.gt = 0; }
      else if (++e.gt % 80 === 0 && e.gt < 400 && !e.air) e.jump = true;   /* упёрся — пробует перепрыгнуть */
      else if (e.gt > 400) { e.gx = null; e.goal = null; e.nav = null; emote(e, 'ask', 70); e.noWay = { f: S.frame, x: e.x, k: e.task }; e.shift = null; if (e.task === 'bury' && e.grave != null) { rerouteGrave(e); return; } if (e.task === 'heal') { e.cantReach = e.healT; e.hurry = false; } if (e.task === 'sleep') { if (e.sleepAt != null) { (e.badSleep = (e.badSleep || []).filter((b) => S.frame - b.f < 38000)).push({ x: e.sleepAt, f: S.frame }); e.sleepAt = null; } e.phase = 'do'; e.sleep = 1; e.txt = 'Спит где пришлось'; } else e.tt = 0; return; }   /* до ночлега не дойти — запомнил и в другие ночи туда не идёт */
    } else e.gx = null;
    if (e.task === 'shore' && e.phase === 'go' && e.goal != null && !e.swim && !inWater(e) && Math.abs(e.goal - e.x) < 6) e.goal = e.x;   /* уже на суше у берега — дальше не протискивается */
    if (e.goal != null && e.phase === 'go' && navStep(e)) return;
    if (e.goal != null && e.phase === 'go') {
      if (Math.abs(e.goal - e.x) < 1.4) { e.phase = 'do'; e.idle = 1; e.tt = e.dur || e.tt; e.goal = null; if (e.task === 'chop') e.txt = 'Рубит дерево'; else if (e.task === 'fish') e.txt = 'Рыбачит'; else if (e.task === 'build') { e.txt = 'Строит дом'; e.bi = 0; e.bc = []; const s = e.site, g = s.g; for (let y = g - 1; y >= g - 13; y--) e.bc.push([s.x0, y]); e.bc.push([s.x0 + 8, g - 13], [s.x0 + 8, g - 14]); for (let x = s.x0; x < s.x0 + 8; x++) e.bc.push([x, g - 14]); e.tt = e.bc.length * 14 + 60; } else if (e.task === 'wed') e.txt = 'Свадьба!'; else if (e.task === 'house') { const b = HAS() && Houses.byId(e.bid); e.txt = 'Строит ' + (b ? b.name.toLowerCase() : 'дом'); } else if (e.task === 'quarry') e.txt = 'Добывает камень'; else if (e.task === 'repair') e.txt = 'Чинит дом'; else if (e.task === 'water') e.txt = 'Набирает воду'; else if (e.task === 'explore') e.txt = 'Осматривается'; else if (e.task === 'shaft') { e.txt = 'Копает шахту'; if (!e.sh.mine) { e.sh.x0 = Math.floor(e.x); e.sh.g = Math.round(e.y) + 1; } } else if (e.task === 'rod') e.txt = 'Ставит громоотвод'; else if (e.task === 'climb') e.tt = 2; else if (e.task === 'swim') e.txt = 'Купается'; else if (e.task === 'shelter') e.txt = 'Пережидает дождь'; else if (e.task === 'bury') { const b = byId(e.bt); e.txt = 'Хоронит ' + (b ? b.name : ''); } else if (e.task === 'fire') e.txt = 'Разжигает костёр'; else if (e.task === 'camp') e.txt = 'Греется у костра'; else if (e.task === 'sleep') { if (e.room) { e.sitT = 80 + rr(80); e.txt = 'Сидит на кровати'; } else { e.sleep = 1; e.txt = 'Спит'; } } }
      else { face(e, e.goal - e.x); e.idle = 0; return; }
    }
    switch (e.task) {
      case 'wander': if (e.wdir == null) { e.wdir = e.dir || 1; e.wgo = e.x + e.wdir * 40; }
        if (--e.t2 <= 0) { e.t2 = 90 + rr(170); e.idle = rf() < .25 ? 1 : 0; e.dir = e.wdir; }   /* иногда постоит — и дальше в ту же сторону, без разворотов на ходу */
        if (e.wgo != null && sgn(e.wgo - e.x) !== e.wdir) { e.wgo = null; e.idle = 1; e.t2 = 9999; e.tt = Math.min(e.tt, 150 + rr(150)); e.txt = 'Остановил' + (e.fem ? 'ась' : 'ся') + ', смотрит вокруг'; }   /* дошёл куда хотел — стоит, смотрит, потом новое дело (а не обратно) */
        if ((e.cliffF != null && S.frame - e.cliffF < 2) || (e.blockF != null && S.frame - e.blockF < 2) || e.x < 8 && e.dir < 0 || e.x > S.W - 9 && e.dir > 0 || (e.bump | 0) > 40) {   /* обрыв, постройка, край мира — останавливается и потом берёт другое дело, а не ходит маятником между двумя преградами */
          e.cliffF = e.blockF = null; e.bump = 0; e.wgo = null; e.idle = 1; e.t2 = 9999; e.tt = Math.min(e.tt, 60 + rr(90)); e.txt = 'Дальше не пройти — стоит, думает'; } if (!e.trick && !e.preg && e.age >= 5 && e.age < 45 && rf() < .002) trick(e); break;
      case 'readwalk': if (e.page > 0) e.page--; if (e.rdSit) { e.idle = 1; if (rf() < .006) e.page = 18; break; }
        if (--e.t2 <= 0) { e.t2 = 80 + rr(160); e.idle = rf() < .35 ? 1 : 0; if (!e.idle && rf() < .4) e.dir = -e.dir; if (e.idle) e.page = 18; }
        e.spdk *= .5; break;   /* бредёт медленно, иногда останавливается и перелистывает */
      case 'rest': e.idle = 1; break;
      case 'play': if (--e.t2 <= 0) { e.t2 = 70 + rr(130); e.dir = rf() < .35 ? -e.dir : e.dir; e.idle = rf() < .25 ? 1 : 0; if (rf() < .25) e.jump = true; if (rf() < .25) emote(e, 'note', 70); } if (!e.trick && e.age >= 4 && rf() < .005) trick(e); break;
      case 'follow': { const p = byId(e.par); if (!alive(p)) { e.tt = 0; break; } const d = p.x - e.x; if (Math.abs(d) > 4) { face(e, d); e.idle = 0; } else e.idle = 1; break; }
      case 'together': { const p = byId(e.mate); if (!alive(p)) { e.tt = 0; break; }
        if (e.hugT > 0) { e.idle = 1; e.dir = sgn(p.x - e.x) || e.dir; break; }   /* обнимаются — стоят на месте лицом друг к другу */
        if (e.carry == null && p.carriedBy == null && p.carry == null && p.task === 'together' && e.age >= 16 && e.age < 60 && !e.preg && !p.preg && Math.abs(p.x - e.x) < 5 && rf() < .0012) { e.carry = p.id; e.carryT = 220 + rr(200); start(p, 'carried', 'На руках у ' + nm(e, 'r'), 9999); p.carriedBy = e.id; emote(p, 'heart', 100); e.txt = 'Несёт ' + nm(p, 'v') + ' на руках'; }
        if (e.carry != null) { if (--e.carryT <= 0) { dropCarry(e); e.txt = 'Гуляет ' + snm(p); } else if (--e.t2 <= 0) { e.t2 = 60 + rr(60); e.dir = rf() < .5 ? -1 : 1; e.idle = rf() < .3 ? 1 : 0; } break; }
        const d = p.x - e.x; if (Math.abs(d) > 3.5) { face(e, d); e.idle = 0; } else { e.idle = 1; if (rf() < .002) emote(e, 'heart', 80);
          if (p.task === 'together' && p.idle && !(p.hugT > 0) && e.carry == null && p.carriedBy == null && e.age >= 14 && rf() < .004) {   /* обнять (иногда поцеловать) */
            const kiss = e.age >= 16 && p.age >= 16 && (e.mst >= 1 || rf() < .3) && rf() < .5; e.hugT = p.hugT = 100 + rr(60); e.hugWith = p.id; p.hugWith = e.id; e.kiss = p.kiss = kiss;
            e.dir = sgn(p.x - e.x) || 1; p.dir = -e.dir; emote(e, 'heart', 90); if (kiss) emote(p, 'heart', 90);
          } } if (e.mst >= 1 && rf() < .0006 * (typeof Persona !== 'undefined' ? Persona.fightK(e) : 1)) quarrel(e); break; }
      case 'chat': {
        const p = byId(e.chatWith); if (!alive(p) || p.chatWith !== e.id) { e.tt = 0; break; }
        const d = p.x - e.x; face(e, d);
        if (Math.abs(d) > 6.8) { e.idle = 0; } else { e.idle = 1; if (e.greetWait) { e.greetWait = false; e.greet = { t: 70 }; } if (rf() < .006) emote(e, rf() < .5 ? 'talk' : 'note', 60); }
        if (e.tt === 1) { const rk = typeof Persona !== 'undefined' ? Persona.relK(e) : 1, rk2 = typeof Persona !== 'undefined' ? Persona.relK(p) : 1; e.rel[p.id] = (e.rel[p.id] || 0) + 1.5 * rk; p.rel[e.id] = (p.rel[e.id] || 0) + 1.5 * rk2; romance(e, p); e.chatWith = null; }   /* отношения строятся быстрее */
        break; }
      case 'sleep': if (e.goal == null && !e.sleep && !(e.sitT > 0) && (S.frame + e.id) % 60 === 0 && inWater(e)) { const sx = shoreOf(e); if (sx != null) { e.goal = sx; e.phase = 'go'; e.txt = 'Плывёт к берегу на ночлег'; } }   /* оказался в воде — к берегу */
        if (e.sitT > 0) { e.idle = 1; if (--e.sitT === 0) { e.sleep = 1; e.txt = 'Спит'; } } else if (e.sleep) { e.idle = 1; if (rf() < .004) emote(e, 'zzz', 100); } else if (e.goal == null) { if (--e.t2 <= 0) { e.t2 = 60 + rr(100); e.dir = rf() < .5 ? -1 : 1; e.idle = rf() < .5 ? 1 : 0; } if (S.tod !== undefined && rf() < .004) { e.sleep = 1; e.txt = 'Спит'; } } break;
      case 'camp': if (e.phase === 'do' || !e.room) { e.idle = 1; if (rf() < .002) emote(e, 'heart', 60); if (!e.room) { const c = campNear(e); if (!c) { e.tt = 0; e.txt = 'Костёр погас'; break; } face(e, c.x - e.x); } } break;
      case 'fire': if (e.phase === 'do') { e.idle = 1; e.act = 'dig'; e.at = 3; if (e.tt === 40) { const x = e.fireX != null ? e.fireX : Math.floor(e.x) + e.dir * 5, sg = safeFire(x, fy, REAL() && (e.cold | 0) > 0); e.fireX = null; e.dir = sgn(x - e.x) || e.dir; if (!sg || (REAL() && !fuelFor(e, true))) { emote(e, 'ask', 80); e.tt = 1; break; } let g = sg;   /* дрова тратятся, только когда костёр правда разводят */
          /* кострище: трава вокруг вырывается, в земле выкапывается ямка — костёр горит в ней и не расползается */
          for (let dy = -3; dy <= 0; dy++) for (let dx = -13; dx <= 13; dx++) { const j = (g + dy) * W + x + dx; if (GRASS.has(S.A.type[j])) S.put(j, E.AIR); }   /* трава вокруг вырвана шире: огонь не уползёт к людям */
          const soft = (j) => { const t = S.A.type[j]; return t === E.EARTH || t === E.SAND || t === E.GRAVEL || t === E.MUD || t === E.ASH || t === E.SNOW; };
          if (soft((g + 1) * W + x) && soft((g + 1) * W + x + 1) && soft((g + 2) * W + x) && soft((g + 2) * W + x + 1)) { S.put((g + 1) * W + x, E.AIR); S.put((g + 1) * W + x + 1, E.AIR); g++; }
          placeLog(x, g); placeLog(x + 1, g); placeLog(x, g - 1); for (const sx of [x - 1, x + 2]) { const j = g * W + sx; if (S.A.type[j] === E.AIR) S.put(j, E.STONE); }   /* кострище обложено камнями */ for (let k = 0; k < 3; k++) { const j = (k === 2 ? g - 1 : g) * W + x + (k === 1 ? 1 : 0); S.ignite(j); } S.camps.push({ x: x + .5, y: g, t: 3600 }); emote(e, 'fire', 90); e.dir = -e.dir; e.tt = 2; e.fear = Math.max(e.fear || 0, 20); }   /* разжёг — сразу отходит */ } break;
      case 'chop': if (e.phase === 'do') {
        e.idle = 1; face(e, e.tx - e.x); e.act = 'dig'; e.at = 3;
        if (e.tt === 1) {   /* спиливаем ствол у земли: дальше дерево падает само */
          const A = S.A; let n = 0; for (let dx = -1; dx <= 1; dx++) for (let y = fy - 3; y <= fy + 2; y++) { const i = y * W + e.tx + dx; if (A.type[i] === E.WOOD && A.aux[i] !== 0 && solidAt(i + W)) { S.put(i, E.AIR); n++; } }
          emote(e, n ? 'alert' : 'talk', 70);
          if (n && REAL()) {   /* реализм: дерево разделывают целиком — сколько в нём древесины, столько дров (половина клеток); листва осыпается */
            const q = []; for (let dx = -2; dx <= 2; dx++) for (let y = fy - 4; y >= 2 && y >= fy - 60; y--) { const i = y * W + e.tx + dx; if (A.type[i] === E.WOOD && A.aux[i] !== 0) { q.push(i); break; } }
            const seen = new Set(q); let nw = 0;
            while (q.length && seen.size < 700) { const i = q.pop(); const t = A.type[i]; if (t === E.WOOD && A.aux[i] !== 0) { S.put(i, E.AIR); nw++; } else if (t === E.LEAF) { S.put(i, rf() < .3 ? E.LITTER : E.AIR); continue; }   /* крона срубленного: часть опадает, остальное — труха */ else continue;
              for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (!seen.has(j) && ((A.type[j] === E.WOOD && A.aux[j] !== 0) || A.type[j] === E.LEAF)) { seen.add(j); q.push(j); } }
            gain(e, 'wood', Math.max(1, Math.round((n + nw) * .5))); if (HAS()) Town.earn(e, e.prof === 'lumber' ? 3 : 1);
          } else if (n && HAS()) { gain(e, 'wood', n + 4); Town.earn(e, e.prof === 'lumber' ? 3 : 1); }
        }
      } break;
      case 'bury': if (e.phase === 'do') {
        const b = byId(e.bt); if (!b || !b.dead) { e.tt = 0; break; }
        if (e.grave == null) {   /* дошёл до тела: относит его в сторону от домов, к кладбищу */
          const g = graveSpot(b);
          if (g == null) { e.tt = 0; e.txt = 'Не нашёл места для могилы'; emote(e, 'ask', 80); break; }
          e.grave = g; b.dragBy = e.id; e.goal = g + (g > e.x ? -2.5 : 2.5); e.phase = 'go'; e.gt = 0; e.tt = 1500; e.txt = 'Несёт ' + nm(b, 'v') + ' на кладбище'; break;
        }
        e.idle = 1; e.dir = sgn(e.grave - e.x) || e.dir; e.act = 'dig'; e.at = 3; b.dragBy = null; b.x += (e.grave + .5 - b.x) * .2; b.y = e.y;
        if (e.tt === 1) bury(e, b, e.grave);
      }
      break;
      case 'mourn': { const c = byId(e.mourn); if (c) face(e, c.x - e.x); e.idle = 1; if (rf() < .006) emote(e, 'cry', 90); break; }
      case 'wed': if (e.phase === 'do') { const p = byId(e.mate); if (!alive(p)) { e.tt = 0; break; } e.idle = 1; face(e, p.x - e.x); if (rf() < .02) emote(e, 'heart', 60); if (e.tt === 1 && e.mst === 1 && Math.abs(p.x - e.x) < 14) marry(e, p); } break;
      case 'tell': { const to = byId(e.tellTo), g = e.gossip; if (!to || !g || !alive(to)) { e.tt = 0; e.gossip = null; break; }
        if (e.phase !== 'do') break;
        e.idle = 1; e.dir = sgn(to.x - e.x) || e.dir; if (rf() < .05) emote(e, 'talk', 40); if (Math.abs(to.x - e.x) > 8) { e.goal = to.x + (e.x < to.x ? -3 : 3); e.phase = 'go'; break; }
        if (e.tt === 1) { const who = byId(g.who), oth = byId(g.other); e.gossip = null; if (who && oth && who.mate === to.id) caught(who, oth, to, 'told', e); }
        break; }
      case 'heal': { const v = byId(e.healT); if (!v || !v.dead) { e.tt = 0; e.hurry = false; break; }
        if (e.phase !== 'do') break;
        e.hurry = false; e.idle = 1; e.dir = sgn(v.x - e.x) || e.dir; e.act = 'cpr'; e.at = 3; e.txt = (e.prof === 'doctor' ? 'Откачивает ' : 'Оказывает первую помощь: ') + v.name;
        if (e.tt === 1) {
          const ch = (e.prof === 'doctor' ? .5 : .12) * (v.dying === 'burn' ? .5 : 1) * (v.dying === 'drown' ? 1.2 : 1);
          if (rescuable(v) && rf() < ch) revive(v, e);
          else { v.revived = true; v.healBy = null; emote(e, 'cry', 160); e.txt = 'Не смог' + (e.fem ? 'ла' : '') + ' спасти ' + nm(v, 'v'); plog(e, (e.fem ? 'Пыталась спасти ' : 'Пытался спасти ') + v.name + ' — не вышло'); }
        }
        break; }
      case 'planttree': if (e.phase === 'do') {
        const ts = e.tspot; if (!ts) { e.tt = 0; break; } e.idle = 1; e.dir = sgn(ts.x - e.x) || e.dir;
        if (e.tt > 90) { e.act = 'seed'; e.at = 3; e.txt = 'Сажает ' + (e.tkind === E.CONE ? 'ёлочку' : 'дерево'); e.plantWater = false; }
        else { e.plantWater = true; e.txt = 'Поливает саженец'; }
        if (e.tt === 90) { const i = ts.g * S.W + ts.x; if (S.A.type[i] === E.AIR) S.put(i, e.tkind); }
        if (e.tt === 2) { for (const dx of [-1, 1]) { const j = ts.g * S.W + ts.x + dx; if (S.A.type[j] === E.AIR) S.put(j, E.WATER); } plog(e, (e.fem ? 'Посадила ' : 'Посадил ') + (e.tkind === E.CONE ? 'ёлочку' : 'дерево')); emote(e, 'spark', 80); e.plantWater = false; }
      } break;
      case 'garden': if (e.phase === 'do') {
        const q = Works.bedOf(e.job); if (!q) { e.tt = 0; break; }
        e.idle = 1; e.dir = sgn(q.x - e.x) || e.dir; const a = e.job.act;
        if (a === 'hoe') { e.act = 'dig'; e.at = 3; } else if (a === 'plant' || a === 'harvest') { e.act = 'seed'; e.at = 3; }
        if (e.tt === 1) { const got = Works.bedDo(e.job); if (got) { e.hold = { k: 'veg', c: got }; e.holdT = 500; if (HAS()) { gain(e, 'food', 5); Town.earn(e, e.prof === 'farmer' ? 2 : 1); } emote(e, 'meat', 80); } }
      } break;
      case 'flee': e.idle = 0; break;
      case 'tolift': if (e.phase === 'do') { const l = Works.liftById(e.liftUse); if (l && l.b >= 1 && Math.abs(l.x + .5 - e.x) < 2) liftThrough(e, l); else e.tt = 0; } break;
      case 'mklift': if (e.phase === 'do') {   /* ставит дверь: стучит, дверь проступает; готова — проходит первым */
        if (e.liftUse == null) { if (!e.lsp || Math.round(e.y) - 6 < e.lsp.y) { e.tt = 0; break; } { const nl = Works.newLift(Math.floor(e.x), Math.round(e.y), e.lsp.x, e.lsp.y, e.soc); if (e.lsp.house != null) nl.house = e.lsp.house; e.liftUse = nl.id; } }   /* пришёл к стене — ставит */
        const l = Works.liftById(e.liftUse); if (!l) { Works.scar(e.x, Math.round(e.y)); e.dgFail = S.frame; e.tt = 0; break; }   /* дверь сломалась на стройке — это место пока обходят */
        e.idle = 1; e.act = 'dig'; e.at = 3; e.x = l.x + .5; l.b = Math.min(1, l.b + 1 / 360); if (S.frame % 20 === 0) Works.touch();
        if (l.b >= 1 && liftThrough(e, l)) { emote(e, 'spark', 80); plog(e, (e.fem ? 'Поставила' : 'Поставил') + ' дверь из подземелья к дому');
          const sc = HAS() && Town.byId(e.soc); if (sc && !sc.lifted) { sc.lifted = 1; Town.note('Первая дверь из подземелья у «' + sc.name + '»: вошёл внизу — вышел у дома. Поставил' + (e.fem ? 'а' : '') + ': ' + e.name, sc, true); } }
      } break;   /* убегает от зверя (направление задано в beastThink) */
      case 'beast': beastFight(e); break;
      case 'hunt': {
        if (e.prey != null) { gameHunt(e); break; }   /* охота на зверя (fauna.js) */
        const bd = Works.birdById(e.bird); if (!bd) { e.tt = 0; break; }
        if (bd.dead) {   /* попал: ждёт, пока упадёт, идёт и подбирает */
          e.aimAt = null; if (!bd.ground) { e.idle = 1; e.dir = sgn(bd.x - e.x) || e.dir; if (e.tt < 60) e.tt = 60; break; }
          if (Math.abs(bd.x - e.x) > 1.6) { e.goal = bd.x; e.phase = 'go'; e.txt = 'Идёт за подбитой птицей'; if (e.tt < 300) e.tt = 300; break; }
          e.idle = 1; e.act = 'seed'; e.at = 3; if (e.tt < 60) e.tt = 60;
          if (++e.pickT >= 30) { Works.takeBird(bd); e.hold = { k: 'bird' }; e.holdT = 700; gain(e, 'food', 3); if (HAS()) Town.earn(e, 1); emote(e, 'meat', 90); plog(e, (e.fem ? 'Подстрелила' : 'Подстрелил') + ' птицу'); e.tt = 1; }
          break;
        }
        if (e.phase === 'go' && Math.abs(bd.x - e.x) < 34) { e.goal = null; e.nav = null; e.phase = 'do'; e.t2 = 10; }   /* птица в досягаемости — останавливается и целится */
        if (e.phase !== 'do') break;
        e.idle = 1; e.dir = sgn(bd.x - e.x) || e.dir; e.aimAt = bd.id; if (e.drawT > 0) e.drawT--;
        if (--e.t2 <= 0) {
          e.t2 = 150 + rr(60);   /* натянуть, прицелиться, выстрелить — раз в 2,5–3,5 с, а не очередью */
          const away = Math.sign(bd.vx) === Math.sign(bd.x - e.x), dist = Math.abs(bd.x - e.x);
          if (!away && dist > 45 && dist < 95) { e.t2 = 12; e.txt = 'Ждёт птицу с луком наготове'; if (e.tt < 40) e.tt = 40; break; }   /* ещё летит к нему — ждёт, пока подлетит */
          if (e.shots >= 4 || dist > 55) { e.aimAt = null; e.tt = 0; emote(e, 'down', 50); break; }   /* четыре промаха или улетела — бросает */
          if (Works.shoot(e, bd)) { e.shots++; e.drawT = 14; e.txt = 'Стреляет из лука в птицу'; }
          else { e.t2 = 30; e.noShot = (e.noShot || 0) + 1; e.txt = 'Не может прицелиться'; if (e.noShot >= 4) { e.aimAt = null; e.tt = 0; e.noShot = 0; emote(e, 'ask', 50); break; } }   /* мешает земля над головой или не долетит */
        }
        if (e.tt < 40) e.tt = 40;
        break; }
      case 'quarrel': { const p = byId(e.qw); if (!alive(p) || p.qw !== e.id) { e.tt = 0; break; } face(e, p.x - e.x); e.idle = 1; if (rf() < .03) emote(e, 'angry', 50); if (e.tt === 1 && e.mate === p.id && rf() < .75) { e.rel[p.id] = (e.rel[p.id] || 0) + 2; emote(e, 'heart', 90); } break; }
      case 'sulk': e.idle = 1; if (rf() < .012) emote(e, 'broken', 70); break;
      case 'swim': if (e.phase === 'do') { if (--e.t2 <= 0) { e.t2 = 40 + rr(80); e.dir = rf() < .5 ? -1 : 1; e.idle = rf() < .2 ? 1 : 0; } if (rf() < .004) emote(e, 'note', 70); } break;
      case 'sow': { if (--e.t2 <= 0) { if (e.sowW) { e.sowW = false; const x = Math.floor(e.x) - e.dir, i = fy * W + x, A = S.A; if (x > 2 && x < W - 2 && A.type[i] === E.AIR && A.type[i + W] === E.EARTH) { S.put(i, rf() < .2 ? E.FSEED : E.SEED); if (HAS() && e.prof === 'farmer' && rf() < .5) Town.earn(e, 1); } e.t2 = 20 + rr(14); e.idle = 0; if (rf() < .15) e.dir = -e.dir; } else { e.sowW = true; e.t2 = 60 + rr(40); } }
        if (e.sowW) { e.idle = 1; e.act = 'dig'; e.at = 3; } else e.idle = 0; break; }   /* огород: рыхлит мотыгой, сажает позади и делает шаг */
      case 'shelter': if (e.phase === 'do') { e.idle = 1; if (S.weather === 0) e.tt = Math.min(e.tt, 40); } break;
      case 'fish': if (e.phase === 'do') {
        /* рыбалка по шагам: заброс → ждёт (поплавок качается) → поклёвка → подсечка (рыба летит на леске) → показывает улов; иногда срывается */
        e.idle = 1; e.dir = sgn(e.wx - e.x) || e.dir; e.act = 'rod'; e.at = 3;
        let f = e.fsh; if (!f) f = e.fsh = { ph: 'cast', t: 0, n: 0 };
        f.t++;
        if (f.ph === 'cast' && f.t === 1) {
          /* куда забросить: только столбцы, где сверху открытая вода (не земля, не настил), в 2–14 клетках от рыбака в сторону воды */
          const spots = []; for (let k = 2; k <= 14; k++) {
            const x = Math.round(e.x + e.dir * k); if (x < 2 || x >= S.W - 2) break;
            let y = Math.max(2, Math.round(e.y) - 12); while (y < S.H - 2 && (S.A.type[y * S.W + x] === E.AIR || KIND[S.A.type[y * S.W + x]] === K.GAS)) y++;
            const t = S.A.type[y * S.W + x]; if ((t === E.WATER || t === E.BRINE) && y <= Math.round(e.y) + 8) spots.push([x, y]);
          }
          if (!spots.length) { e.fsh = null; e.tt = 1; e.act = null; break; }   /* воды перед ним нет — бросает рыбалку */
          const sp = spots[Math.min(spots.length - 1, 2 + rr(Math.max(1, spots.length - 2)))]; f.bx = sp[0]; f.by = sp[1]; f.wait = 140 + rr(260);
        }
        if (f.ph === 'cast' && f.t >= 34) { f.ph = 'wait'; f.t = 0; }
        else if (f.ph === 'wait' && f.t >= f.wait) { f.ph = 'bite'; f.t = 0; emote(e, 'alert', 40); }
        else if (f.ph === 'bite' && f.t >= 26) { f.ph = 'pull'; f.t = 0; f.got = rf() < (e.prof === 'fisher' || e.prof === 'pirate' ? .8 : .6) * (REAL() ? (waterBody(f.bx, f.by, 200) >= 200 ? .7 : 0) : 1); f.big = rf() < .2; }   /* реализм: в луже рыбы нет, в большом водоёме клюёт реже */
        else if (f.ph === 'pull' && f.t >= 24) {
          f.ph = 'show'; f.t = 0;
          if (f.got) { f.n++; emote(e, f.big ? 'spark' : 'meat', 60); const k = (e.prof === 'fisher' ? 2 : 1) * (f.big ? 2 : 1); if (HAS()) Town.earn(e, k); if (HAS() || REAL()) gain(e, 'food', k); }
          else emote(e, 'down', 50);
        }
        else if (f.ph === 'show' && f.t >= (f.got ? 70 : 30)) { f.ph = 'cast'; f.t = 0; }
        if (e.tt === 1) { e.fsh = null; if (f.n && HAS()) emote(e, 'money', 70); }
      } else e.fsh = null; break;
      case 'fl': if (typeof Flight !== 'undefined') Flight.work(e); break;
      case 'house': if (e.phase === 'do') {
        const b = Houses.byId(e.bid); if (!b || b.done) { e.tt = Math.min(e.tt, 2); break; }
        e.idle = 1; e.act = 'dig'; e.at = 3; if (rf() < .01) e.dir = -e.dir;
        if (Houses.build(b, (e.prof === 'builder' ? 2 : 1) / (b.rooms.length * 1000 + 600))) { emote(e, 'heart', 120); e.tt = 2; }
        if (e.tt % 150 === 0) Town.earn(e, 1);
      } break;
      case 'razb': if (e.phase === 'do') {
        const b = Houses.byId(e.bid); if (!b || !b.razb) { e.tt = Math.min(e.tt, 2); break; }
        e.idle = 1; e.act = 'dig'; e.at = 3; e.txt = 'Разбирает ' + b.name.toLowerCase(); if (rf() < .01) e.dir = -e.dir;
        if (e.tt % (e.prof === 'builder' ? 30 : 45) === 0) {
          const [w, st, fin] = Houses.takeApart(b); gain(e, 'wood', w); gain(e, 'stone', st); if (S.sfx && rf() < .4) S.sfx('tap', .35);
          if (fin) { const sc = Town.byId(b.soc); Town.note('Старое жильё' + (sc ? ' «' + sc.name + '»' : '') + ' разобрали: ' + b.name.toLowerCase(), sc); emote(e, 'heart', 100); e.tt = 2; }
        }
      } break;
      case 'unmine': if (e.phase === 'do') {
        e.idle = 1; e.act = 'dig'; e.at = 3;
        if (e.tt === 1) {
          const m = Works.mines.find((q) => q.id === e.mid); if (!m) break;
          if (e.bq >= 0) { Works.takeBeam(m, e.bq); gain(e, 'wood', 1); if (S.sfx) S.sfx('tap', .3); }
          else { Works.removeMine(m); gain(e, 'wood', 3); Town.note('Разобрали брошенную шахту: брёвна крепи — в сундук', Town.byId(m.soc)); emote(e, 'heart', 90); break; }
          if (loadN(e) < 10) unmineNext(e, m);   /* руки полны — несёт в сундук, остальное разберут потом */
        }
      } break;
      case 'digout': if (e.phase === 'do') {
        e.idle = 1; e.act = 'dig'; e.at = 3; if (e.dg) e.dir = e.dg.d;
        if (e.tt % 16 === 0 && e.dg) { const q = digOutStep(e); if (q === 'done') { e.tt = 1; e.dg = null; emote(e, 'spark', 80); } else if (q === 'fail') { e.tt = 1; e.dgWhy = e.dg.why; e.dg = null; e.dgFail = S.frame; emote(e, 'ask', 80); } }
      } break;
      case 'haul': if (e.phase === 'do') {   /* у сундука: открывает крышку, наклоняется, кладёт ношу, крышка закрывается */
        e.idle = 1; const ch = typeof Works !== 'undefined' && Works.chests.find((c) => c.soc === e.soc);
        if (ch) { e.dir = sgn(ch.x + .5 - e.x) || e.dir; if (e.load && !(ch.open > 0 && ch.side === sgn(e.x - ch.x - .5))) Works.openChest(ch, sgn(e.x - ch.x - .5) || 1); else if (e.load && ch.open < 30) ch.open = 30; }
        if (e.load) { e.act = 'seed'; e.at = 2; e.txt = ch ? 'Открыл' + (e.fem ? 'а' : '') + ' сундук — складывает' : 'Складывает добычу'; if (e.tt <= 30) { depositLoad(e); e.txt = 'Закрывает сундук'; } }
      } break;   /* у дома: складывает в сундук */
      case 'quarry': if (e.phase === 'do') {
        e.idle = 1; face(e, e.tx - e.x); e.act = 'dig'; e.at = 3;
        if (e.tt === 1) { const A = S.A; let n = 0; for (let dx = -1; dx <= 1; dx++) for (let y = e.ty; y <= e.ty + 2; y++) { const i = y * W + e.tx + dx; if (A.type[i] === E.STONE && n < 5) { S.put(i, E.AIR); n++; } } if (n) { gain(e, 'stone', REAL() ? n : n + 2); if (HAS()) Town.earn(e, 2); emote(e, 'money', 70); } }   /* в реализме — ровно сколько выбили */
      } break;
      case 'arm': if (e.phase === 'do') { e.idle = 1; e.act = 'dig'; e.at = 3; } break;
      case 'repair': if (e.phase === 'do') {
        const b = Houses.byId(e.bid); if (!b || !Houses.fixable(b)) { e.tt = Math.min(e.tt, 2); break; }
        e.idle = 1; e.act = 'dig'; e.at = 3; if (rf() < .01) e.dir = -e.dir;
        if (e.tt % 40 === 0) { const sc = Town.byId(e.soc); if (sc && (sc.wood > 0 || sc.bank >= 2)) { if (Houses.repair(b, e.prof === 'builder' ? 2 : 1)) { if (sc.wood > 0) sc.wood--; else sc.bank -= 2; } } else { e.txt = 'Нет дерева на ремонт'; e.tt = Math.min(e.tt, 2); } }
      } break;
      case 'water': case 'forage': if (e.phase === 'do') { e.idle = 1; e.act = e.task === 'water' ? 'fish' : 'dig'; e.at = 3; } break;
      case 'explore': case 'gawk': if (e.phase === 'do') { e.idle = 1; if (rf() < .005) e.dir = -e.dir; if (rf() < .006) emote(e, e.task === 'gawk' ? 'ask' : 'spark', 70); } break;
      case 'shaft': if (e.phase === 'do') {
        e.idle = 1; e.act = 'dig'; e.at = 3; e.dir = e.sh.dir;
        if (e.tt % 18 === 0) { const ok = e.sh.steps < e.sh.max && shaftStep(e); if (!ok) { if (e.load) e.hold = { k: 'ore' }; if (e.sh.why != null && e.sh.why !== 'full' && e.sh.mine) { const mm = Works.mines.find((q) => q.id === e.sh.mine); if (mm) mm.done = true; } const x0 = e.sh.x0; start(e, 'climb', 'Выбирается из шахты', 1200, x0); e.dur = 2; emote(e, 'note', 80); } }
      } break;
      case 'dockwork': if (e.phase === 'do') {
        const o = Works.docks.find((q) => q.id === e.did); if (!o || o.done) { e.tt = Math.min(e.tt, 2); break; }
        const tx = o.x0 + o.dir * o.placed + .5; if (Math.abs(tx - e.x) > 1.5) { face(e, tx - e.x); e.idle = 0; break; }
        e.idle = 1; e.dir = o.dir; e.act = 'dig'; e.at = 3;
        if (e.tt % 30 === 0) { const sc = Town.byId(e.soc); if (sc && sc.wood > 0) { if (Works.buildDock(o, 1)) { Town.note('Причал достроен (' + (sc ? sc.name : '') + ')', sc, true); emote(e, 'heart', 120); e.tt = 2; } if (o.placed % 2 === 0) sc.wood--; } else { e.txt = 'Нет дерева на причал'; e.tt = Math.min(e.tt, 2); } }
      } break;
      case 'bridge': if (e.phase === 'do') {
        const o = Works.bridges.find((q) => q.id === e.did); if (!o || o.done) { e.tt = Math.min(e.tt, 2); break; }
        const tx = Works.bridgeStand(o); if (e.y > o.y + 1) { e.txt = 'Не достать до мостика снизу'; e.tt = Math.min(e.tt, 2); break; }   /* упал в яму — сначала выбраться */
        if (Math.abs(tx - e.x) > 1.2) { face(e, tx - e.x); e.idle = 0; break; }
        e.idle = 1; e.dir = o.dir; e.act = 'dig'; e.at = 3;
        if (e.tt % 30 === 0) { const sc = Town.byId(e.soc); if (sc && sc.wood > 0) { if (o.placed % 2 === 0) sc.wood--; if (Works.buildBridge(o)) {
          Town.note(e.name + ' ' + (e.fem ? 'достроила' : 'достроил') + ' мостик через яму' + (o.who && o.who.length ? '. Теперь ' + o.who.join(' и ') + ' ' + (o.who.length > 1 ? 'ходят' : 'ходит') + ' по нему с гордым видом' : ''), sc, true, { id: e.id });
          plog(e, (e.fem ? 'Построила' : 'Построил') + ' мостик через яму'); emote(e, 'heart', 120); e.tt = 2; } } else { e.txt = 'Нет дерева на мостик'; e.tt = Math.min(e.tt, 2); } }
      } break;
      case 'exercise': e.idle = 1; if (rf() < .004) emote(e, 'spark', 60); break;
      case 'pet': {
        const a = Fauna.byId(e.petA); if (!a || a.dead || Math.abs(a.x - e.x) > 50) { e.tt = Math.min(e.tt, 2); break; }
        Fauna.pet(a, e, e.phase === 'do'); if (e.phase !== 'do') break;
        const dx = a.x - e.x; if (Math.abs(dx) > 4) { face(e, dx); e.idle = 0; break; }
        e.idle = 1; face(e, dx);
        if (!e.petDone) { e.petDone = 1; const K = Fauna.KINDS[a.k]; emote(e, 'heart', 120); e.txt = (K.peck ? 'Кормит ' : 'Гладит ') + K.va; if (rf() < .35) plog(e, (K.peck ? 'Покормил' : 'Погладил') + (e.fem ? 'а ' : ' ') + K.va); }
        else if (rf() < .008) emote(e, 'heart', 80);
      } break;
      case 'eat': case 'visit': if (e.phase === 'do') { e.idle = 1; if (rf() < .005) emote(e, e.task === 'eat' ? 'meat' : 'talk', 60); } break;
      case 'dance': if (e.phase === 'do') { const c = campNear(e); if (!c) { e.tt = 0; break; }
        if (--e.t2 <= 0) { e.t2 = 70 + rr(90); e.idle = rf() < .3 ? 0 : 1; if (rf() < .5) e.dir = -e.dir; }
        const near = Math.abs(e.x - c.x) < 7.5, far = e.dspot != null && Math.abs(e.x - e.dspot) > 3;
        if (!e.idle && (near || far)) e.dir = near ? sgn(e.x - c.x) || 1 : sgn(e.dspot - e.x);   /* к огню не подходит, от своего места далеко не уходит */
        if (rf() < .006) emote(e, 'note', 60); } break;
      case 'stars': e.idle = 1; if (rf() < .004) emote(e, 'spark', 70); break;
      case 'tag': {
        const o = byId(e.chase || e.flee); if (!alive(o)) { e.tt = 0; break; }
        const d = o.x - e.x; e.idle = 0; e.spdk = 1.35;
        if (e.chase) { face(e, d); if (Math.abs(d) < 2.5) { emote(e, 'note', 60); e.flee = e.chase; e.chase = null; o.chase = o.flee; o.flee = null; o.txt = 'Водит!'; e.txt = 'Убегает от ' + nm(o, 'r'); } }
        else { e.dir = -sgn(d) || 1; if (rf() < .02) e.jump = true; }
        break;
      }
      case 'rps': if (e.phase === 'do') {
        const o = byId(e.rpsWith); if (!alive(o) || o.rpsWith !== e.id || o.task !== 'rps') { e.tt = 0; break; }
        e.idle = 1; e.dir = sgn(o.x - e.x) || e.dir; if (o.phase !== 'do' || !e.rps || !o.rps) break;
        if (e.rps.t0 == null || o.rps.t0 == null) { const t0 = S.frame + 10; e.rps.t0 = t0; o.rps.t0 = t0; }
        const loc = (S.frame - e.rps.t0) % 100, rnd = Math.floor((S.frame - e.rps.t0) / 100);
        if (loc === 99 && e.id < o.id && rnd < 3) { const a = e.rps.k[rnd], b = o.rps.k[rnd], w = (a - b + 3) % 3; if (w === 0) { emote(e, 'ask', 40); emote(o, 'ask', 40); } else { const win = w === 1 ? e : o, los = w === 1 ? o : e; emote(win, 'spark', 50); emote(los, 'down', 50); win.cheerT = 36; } }
        if (rnd >= 3 && e.id < o.id) { e.tt = 1; o.tt = 1; e.rel[o.id] = (e.rel[o.id] || 0) + .5; o.rel[e.id] = (o.rel[e.id] || 0) + .5; }
        e.txt = 'Играет в камень-ножницы-бумагу'; break; }
        break;
      case 'affair': if (e.phase === 'do') {
        const o = byId(e.lover); if (!alive(o) || o.lover !== e.id) { e.tt = 0; break; } e.idle = 1; e.txt = 'Тайно встречается ' + snm(o);
        if (e.sneak > 0) { e.sneak--; if ((e.sneak & 31) === 0) e.dir = -e.dir; }   /* сначала оглядываются: нет ли кого */
        else { e.dir = sgn(o.x - e.x) || e.dir; if (o.phase === 'do' && !(o.sneak > 0) && !(e.hugT > 0) && e.id < o.id && Math.abs(o.x - e.x) < 6) { e.hugT = o.hugT = Math.max(60, e.tt - 10); e.hugWith = o.id; o.hugWith = e.id; e.kiss = o.kiss = true; emote(e, 'heart', 90); } }
        if (S.frame % 30 === 0 && e.id < o.id) { let done = false; for (const w of S.ents) { if (done) break; if (w === e || w === o || !alive(w) || w.sleep || w.z || Math.abs(w.x - e.x) > 24 || Math.abs(w.y - e.y) > 8) continue; for (const [who, oth] of [[e, o], [o, e]]) if (who.mate != null && rf() < .35 && witness(w, who, oth)) { done = true; break; } } }
        /* (старая проверка «партнёр рядом» заменена свидетелями) */
        if (e.tt === 1 && e.id < o.id && e.lover === o.id) { e.rel[o.id] = (e.rel[o.id] || 0) + 1; o.rel[e.id] = (o.rel[e.id] || 0) + 1;
          for (const [a, b] of [[e, o], [o, e]]) { a.affN = (a.affN || 0) + 1; const m = byId(a.mate); if (m && alive(m) && a.affN >= 3 && (a.rel[b.id] || 0) > (a.rel[m.id] || 0) + 1) {   /* не поймали — сам уходит к любовнику */
            split(a, m); emote(m, 'broken', 240); plog(m, ga(a, 'Ушёл ', 'Ушла ') + a.name + ' — к ' + nm(b, 'd')); if (HAS()) Town.note(a.name + ga(a, ' ушёл от ', ' ушла от ') + nm(m, 'r') + ' к ' + nm(b, 'd'), Town.byId(a.soc), true); m.sulk = a.id;
            if (b.mate == null) { a.mate = b.id; b.mate = a.id; a.mst = b.mst = 1; } a.affN = 0; } } plog(e, 'Тайно встречался ' + snm(o)); plog(o, 'Тайно встречалась ' + snm(e)); }
      } break;
      case 'propose': if (e.phase === 'do') { const p = byId(e.pid); if (!alive(p)) { e.tt = 0; break; } e.idle = 1; e.dir = sgn(p.x - e.x) || e.dir; e.txt = 'Делает предложение ' + nm(p, 'd'); } break;
      case 'proposed': { const p = byId(e.pid); if (!alive(p) || p.task !== 'propose') { e.tt = Math.min(e.tt, 2); break; } e.idle = 1; e.dir = sgn(p.x - e.x) || e.dir; if (p.phase === 'do' && rf() < .01) emote(e, 'heart', 60); break; }
      case 'bench': if (e.phase === 'do') { e.idle = 1; const nb = S.ents.find((o) => o !== e && alive(o) && o.task === 'bench' && o.phase === 'do' && Math.abs(o.x - e.x) < 6); e.dir = nb ? sgn(nb.x - e.x) || e.bdir : e.bdir; e.txt = nb ? 'Сидит на лавочке ' + snm(nb) : 'Сидит на лавочке'; if (nb && rf() < .004) { e.rel[nb.id] = (e.rel[nb.id] || 0) + .2; emote(e, 'talk', 50); } } break;
      case 'flower': if (e.phase === 'do') {
        e.idle = 1; if (e.fl) e.dir = sgn(e.fl.x - e.x) || e.dir;
        if (!e.hold && e.tt < e.dur - 50) pickFlower(e);
        if (e.hold && e.tt === 1) { const m = byId(e.mate); if (m && alive(m) && !m.sleep && !m.fight && Math.abs(m.x - e.x) < 80 && e.age >= 16) { start(e, 'giveflower', 'Несёт цветок ' + nm(m, 'd'), 900, m.x + (e.x < m.x ? -4.5 : 4.5)); e.dur = 90; e.gf = m.id; } else e.holdT = 600; }
      } break;
      case 'giveflower': if (e.phase === 'do') { const m = byId(e.gf); e.idle = 1; if (!m || !alive(m)) { e.tt = 0; break; } e.dir = sgn(m.x - e.x) || e.dir;
        if (e.tt === 40 && e.hold) { m.hold = e.hold; m.holdT = 900; e.hold = null; m.dir = -e.dir; e.rel[m.id] = (e.rel[m.id] || 0) + 1; m.rel[e.id] = (m.rel[e.id] || 0) + 1.5; emote(m, 'heart', 120); emote(e, 'heart', 80); if (HAS() && rf() < .5) Town.note(e.name + (e.fem ? ' подарила ' : ' подарил ') + m.name + ' цветок', Town.byId(e.soc)); } } break;
      case 'carrykid': if (e.phase === 'do') {
        const k = byId(e.kidId); if (!k || !alive(k)) { e.tt = 0; break; }
        if (k.heldBy !== e.id && k.rideOn !== e.id) {
          if (k.heldBy != null || k.rideOn != null || k.sleep || k.fight) { e.tt = 0; break; }
          if (Math.abs(k.x - e.x) < 3) { if (k.age < 4) k.heldBy = e.id; else k.rideOn = e.id; start(k, 'held', (k.age < 4 ? 'На руках у ' : 'Сидит на плечах у ') + nm(e, 'r'), 9999); e.txt = k.age < 4 ? 'Носит ' + nm(k, 'v') + ' на руках' : 'Катает ' + nm(k, 'v') + ' на плечах'; emote(k, 'heart', 80); }
          else { face(e, k.x - e.x); e.idle = 0; break; }
        }
        if (--e.t2 <= 0) { e.t2 = 50 + rr(90); e.dir = rf() < .5 ? -1 : 1; e.idle = rf() < .4 ? 1 : 0; }
      } break;
      case 'trade': case 'work': if (e.phase === 'do') { e.idle = 1; if (e.task === 'work') { e.act = 'dig'; e.at = 3; } else if (rf() < .01) emote(e, 'talk', 50); } break;
      case 'preach': case 'study': case 'craft': case 'serve': case 'pray': case 'read': case 'drink': case 'learn':
        if (e.phase === 'do') { e.idle = 1; if (rf() < .004) e.dir = -e.dir; if (e.task === 'craft') { e.act = 'dig'; e.at = 3; } if (rf() < .005) emote(e, ROOM_EMO[e.task], 80); }
        break;
      case 'build': if (e.phase === 'do' && e.bc) {
        e.idle = 1; e.act = 'dig'; e.at = 3;
        if (e.tt % 14 === 0 && e.bi < e.bc.length) { const c = e.bc[e.bi++]; placeLog(c[0], c[1]); }
        if (e.bi >= e.bc.length && !e.done) { e.done = true; const s = e.site; S.homes.push({ x: s.x0 + 4, y: s.g - 1, rx: s.x0 + 4, ry: s.g - 14 }); emote(e, 'heart', 120); e.tt = 2; }
      } break;
    }
  }
  /* огонь рядом: не лезть в пламя (своё же костровище тоже), а если огонь вплотную — отойти */
  function hotCol(x, fy) { if (x < 1 || x >= S.W - 1) return false; const A = S.A, W = S.W; for (let y = Math.max(1, fy - 12); y <= fy; y++) { const i = y * W + x; if (A.type[i] === E.FIRE || A.type[i] === E.LAVA || A.burn[i] !== 0) return true; } return false; }
  /* пожар рядом (в том числе горящие кроны над головой): сколько огня слева и справа в 15 клетках */
  function fireAround(cx, fy) {
    const A = S.A, W = S.W; let l = 0, r = 0;
    for (let dx = -15; dx <= 15; dx++) { const x = cx + dx; if (x < 1 || x >= W - 1) continue; for (let y = Math.max(1, fy - 26); y <= fy + 1; y += 2) { const i = y * W + x; if (A.type[i] === E.FIRE || A.burn[i] !== 0) { if (dx < 0) l++; else r++; } } }
    return [l, r];
  }
  function avoidFire(e) {
    if (e.burn > 0) return;
    const cx = Math.floor(e.x), fy = Math.round(e.y);
    /* большой огонь рядом — бросить всё и уйти; спящий просыпается (у своего костра огонь маленький и он в стороне) */
    if (((S.frame + e.id) % 5) === 0 && e.task !== 'camp' && e.task !== 'fire') {
      const [l, r] = fireAround(cx, fy);
      if (l + r > 6) {
        if (e.sleep) wake(e, 'Проснулся: пожар!');
        e.dir = l > r ? 1 : -1; e.idle = 0; e.fear = Math.max(e.fear || 0, 60); e.goal = null; e.nav = null; e.tt = Math.min(e.tt, 40); e.txt = 'Бежит от пожара';
        if (!e.emo) emote(e, 'alert', 80);
        return;
      }
    }
    if (e.sleep) return;
    { const c = S.camps.find((q) => Math.abs(q.x - e.x) < 9 && Math.abs(q.y - e.y) < 6); if (c && passCamp(e, c)) return; }   /* идёт мимо костра к цели — прыгает через него */
    const near = hotCol(cx - 1, fy) ? -1 : hotCol(cx + 1, fy) ? 1 : 0;
    if (near) { e.dir = -near; e.idle = 0; e.fear = Math.max(e.fear || 0, 4); return; }
    if (e.idle) return;
    if (hotCol(cx + e.dir * 2, fy) || hotCol(cx + e.dir * 3, fy)) {
      if (e.goal != null && sgn(e.goal - e.x) === e.dir && Math.abs(e.goal - e.x) > 3) { e.tt = Math.min(e.tt, 30); e.goal = null; e.nav = null; e.fireWait = S.frame; }   /* цель за огнём — передумал, ждёт, пока прогорит */
      if (e.task === 'camp') e.idle = 1; else e.dir = -e.dir;
    }
  }
  /* общий шаг для всех человечков: вызывается из stepEnts для живых людей */
  function think(e, sim) {
    S = sim;
    if (e.id === undefined) init(e);
    e.age += AGE_STEP;
    const kid = e.age < 14, elder = e.age >= 62;
    e.spdk = kid ? 1.12 : elder ? .6 : 1;
    if (e.emo && --e.emo.t <= 0) e.emo = null;
    if (e.caravan && !e.dying) { caravanTick(e); run(e); return; }
    if (e.trek && !e.dying) { trekTick(e); run(e); return; }   /* поход за край карты (world.js) */
    if (e.sick) sickTick(e);
    /* старость: риск растёт с возрастом (Гомпертц) — до 70 доживает меньше половины, до 80 — примерно каждый девятый;
       депрессия старит: тот, кто пережил много смертей близких, живёт меньше */
    { const da = e.age + (e.depr ? 6 : 0) + (e.deprY || 0) * 1.5 + (e.rough || 0);   /* rough — годы износа от жизни на улице (moodTick) */
      if (da > 48) { const h = .0152 * Math.exp(.085 * (da - 50)) * (e.depr ? 1.8 : 1) * AGE_STEP; if (rf() < h || da > 95) { S.die(e, 'old'); return; } } }
    if (e.depr) e.deprY = (e.deprY || 0) + AGE_STEP;
    /* охотник между делом (гуляет, отдыхает, бродит, болтает не всерьёз) замечает подлетающую птицу — откладывает дела и берёт лук */
    if ((S.frame + e.id) % 40 === 0 && typeof Works !== 'undefined' && !e.sleep && !e.fight && !e.swim && e.age >= 16 && e.age < 62 && ((e.seed | 0) % 3 === 0 || e.prof === 'farmer') &&
      (e.task === 'wander' || e.task === 'rest' || e.task === 'readwalk' || e.task === 'explore' || e.task === 'stroll' || e.task === 'idle') && S.tod > .27 && S.tod < .7) {
      const bd = Works.birdNear(e.x, 70); if (bd && (bd.vx > 0 ? bd.x < e.x + 10 : bd.x > e.x - 10) && !S.ents.some((o) => o.task === 'hunt' && o.bird === bd.id)) { start(e, 'hunt', 'Заметил птицу — берёт лук', 1400, null); e.bird = bd.id; e.shots = 0; e.t2 = 16; e.pickT = 0; }
    }
    if (REAL() && !e.dying && (S.frame + e.id) % 30 === 0) { survive(e); if (e.dying) return; }
    if (e.carriedBy != null || e.heldBy != null || e.rideOn != null) { if (attached(e)) { if (e.doorT > 0) e.doorT--; return; } }
    if (e.age < 1.5) e.spdk = .35;
    if (e.preg) e.spdk *= .8;
    if (e.carry != null || (e.task === 'carrykid' && e.kidId != null)) e.spdk *= .75;
    if (e.trick) e.spdk *= ({ crawl: .35, roll: .9, sprint: 1.7, flip: 1 })[e.trick.k] || 1;
    if (e.greet && e.greet.t > 0) e.greet.t--;
    if (e.hold && e.holdT != null && --e.holdT <= 0) { e.hold = null; e.holdT = null; }
    if (e.cheerT > 0) e.cheerT--;
    if (e.hugT > 0) { e.hugT--; const h = byId(e.hugWith); if (!h || !alive(h) || h.hugWith !== e.id || !(h.hugT > 0)) e.hugT = 0; if (!(e.hugT > 0)) { e.hugWith = null; e.kiss = false; } }
    if ((S.frame + e.id * 7) % 60 === 0) moodTick(e);
    waveCheck(e);
    /* сторож дёрганья: за 2 с больше 10 разворотов, а сдвинулся меньше чем на 2 клетки — цель недостижима (за обрывом, за стеной,
       в яме): бросает дело, напарник по паре тоже, и 4 с идёт туда, где больше места; с этим напарником пару не затевает минуту */
    if (e.dir !== e.ldir) { e.ldir = e.dir; e.flips = (e.flips || 0) + 1; }
    if ((S.frame + e.id) % 120 === 0) {
      if ((e.flips || 0) > 10 && e.flX != null && Math.abs(e.x - e.flX) < 2 && !e.fight && !e.sleep && !e.ctl && !JITTER_OK.has(e.task)) unstick(e);
      e.flips = 0; e.flX = e.x;
    }
    if (typeof Combat !== 'undefined' && Combat.think(e, S)) { if (e.doorT > 0) e.doorT--; return; }   /* бой важнее любых дел */
    if (beastThink(e)) return;   /* медведь или лев рядом: отбиваться или бежать */
    /* пара: рождение ребёнка */
    /* беременность: живот растёт ~40 с, потом рождается ребёнок рядом с мамой */
    if (e.preg) {
      if (++e.preg >= 1400) { e.preg = 0; const m = byId(e.mate); S.spawnEnt(Math.round(e.x), e.y, false, People.randomForm(), null, { age: 0, par: e.id, par2: e.mate, kid: true });
        if (rf() < .08) { const k1 = S.ents[S.ents.length - 1]; S.spawnEnt(Math.round(e.x) + 1, e.y, false, People.randomForm(), null, { age: 0, par: e.id, par2: e.mate, kid: true }); const k2 = S.ents[S.ents.length - 1]; if (HAS() && k1 && k2) Town.note('Родились близнецы: ' + k1.name + ' и ' + k2.name + ' (мама — ' + e.name + ')', Town.byId(e.soc), true, { id: e.id }); } { const kid = S.ents[S.ents.length - 1]; if (kid && typeof Era !== 'undefined') Era.born(kid, e, m); joy(e, 'родился ребёнок', 9000); joy(m, 'родился ребёнок', 9000); plog(e, 'Родился ребёнок: ' + (kid && kid.name || '')); if (m) plog(m, 'Родился ребёнок: ' + (kid && kid.name || '')); if (kid) plog(kid, 'Родился. Мама — ' + e.name + (m ? ', папа — ' + m.name : '')); } emote(e, 'heart', 200); if (m && alive(m)) emote(m, 'heart', 200); if (HAS()) Town.note(e.name + ' родила ребёнка', Town.byId(e.soc)); }
    } else if (e.fem && e.mate != null && e.mst >= 1 && e.age >= 18 && e.age <= 48 && S.tod > .25 && S.tod < .7 && S.ents.length < 90 && rf() < (e.mst === 2 ? 1 / 850 : 1 / 1700)) {   /* мама 18–48 лет; супруги ~вдвое чаще прежнего, пара до свадьбы — вдвое реже супругов; беременность ~23 с */   /* рождаемость выше: зачатие ~вдвое чаще, беременность 30 с */
      const m = byId(e.mate); if (alive(m) && Math.abs(m.x - e.x) < 30) { e.preg = 1; emote(e, 'heart', 120); emote(m, 'heart', 120); if (HAS()) Town.note(e.name + ' ждёт ребёнка', Town.byId(e.soc)); }
    }
    if (e.ctl && typeof Pilot !== 'undefined' && Pilot.think(e, S)) { if (e.doorT > 0) e.doorT--; return; }   /* под управлением игрока (pilot.js): после боя и беременности */
    { const tod = S.tod === undefined ? .4 : S.tod; if ((tod > .85 || tod < .2) && e.task !== 'sleep' && e.task !== 'camp' && e.task !== 'fire' && e.task !== 'chat' && e.task !== 'serenade') e.tt = 0; }
    if (e.doorT > 0) e.doorT--;
    if (e.snack && ++e.snack.t >= e.snack.n) { e.snack = null; e.fullT = 50; }   /* дожевал */
    if (e.fullT > 0) e.fullT--;
    /* срочно: кто-то только что погиб рядом — врач (и иногда любой взрослый поблизости) бросает дело и бежит на помощь */
    if ((S.frame + e.id) % 15 === 0 && e.age >= 14 && !e.sleep && !e.fight && e.task !== 'heal' && e.carriedBy == null && e.heldBy == null && !(e.stun > 0)) { const doc = e.prof === 'doctor', v = victimNear(e, doc ? 150 : 30); if (v && (doc || (!byId(v.healBy) && rf() < .35))) startHeal(e, v); }
    if (e.task === null || e.task === undefined || --e.tt <= 0) { if (e.fin && e.phase === 'do' && e.task) { const f = e.fin; e.fin = null; try { f(); } catch (er) { /* награда не должна ломать жизнь */ } } if (e.task === 'chat') { e.chatWith = null; } e.room = null; pick(e); }
    if (e.sleep && S.tod > .2 && S.tod < .85) { e.sleep = 0; e.task = null; e.tt = 0; }
    if ((S.frame + e.id) % 10 === 0 && !(e.fear > 0) && !e.sleep && e.carriedBy == null && e.heldBy == null) { const fx = fireNear(e); if (fx != null) { e.fear = 70; e.dir = e.x >= fx ? 1 : -1; e.tt = Math.min(e.tt, 1); e.sitT = 0; if (rf() < .5) emote(e, 'alert', 60); e.txt = 'Убегает от огня'; } }
    run(e);
    if (e.task !== 'fire' && !e.room && !e.air && e.carriedBy == null && e.heldBy == null && !e.sleep) for (const c of S.camps) {   /* к горящему костру ближе 5,5 клетки не подходят — отходят */
      if (Math.abs(e.x - c.x) < 6.5 && Math.abs(e.y - c.y) < 6) { if (passCamp(e, c)) break; e.dir = sgn(e.x - c.x) || 1; e.idle = 0; if (e.goal != null && Math.abs(e.goal - c.x) < 6.5) { e.goal = null; e.nav = null; e.tt = Math.min(e.tt, 1); } break; }
    }
    if (!e.idle && !e.air && !e.swim && !(e.burn > 0) && !(e.fear > 0) && fireAhead(e)) {   /* огонь впереди: в пламя не идёт */
      const c = S.camps.find((q) => Math.abs(q.x - e.x) < 9 && Math.abs(q.y - e.y) < 6);
      if (!(c && passCamp(e, c))) {   /* костёр по пути — перепрыгивает; настоящий пожар — ждёт, пока прогорит (не перевыбирает дело каждый кадр) */
        if (e.goal != null && e.phase === 'go') { e.tt = 0; e.goal = null; e.nav = null; e.fireWait = S.frame; emote(e, 'alert', 50); } else e.dir = -e.dir;
        e.idle = 1;
      }
    }
    if (e.trick) { if (++e.trick.t >= e.trick.n || e.fight || e.sleep) e.trick = null; else if (e.trick.k !== 'flip') e.idle = 0; }
    avoidFire(e);
    if (e.task === 'chop' || e.task === 'fish' || e.task === 'build' || e.task === 'fire') { /* закончили: сбрасываем поле дела */ if (e.tt <= 1) { e.phase = null; e.done = false; e.bc = null; } }
  }
  /* отношения на виду (раз в 10 с, по парам): взаимная крепкая дружба — «стали лучшими друзьями», взаимная вражда —
     «стали заклятыми врагами» (в летопись по разу на пару); недруги рядом иногда мирятся — сходятся, жмут руки, обнимаются */
  const BUSY = new Set(['fight', 'heal', 'bury', 'sleep', 'shaft', 'haul', 'wed', 'fl', 'arm', 'carrykid', 'quarrel', 'affair', 'propose']);
  function bondScan() {
    const L = S.ents.filter((e) => alive(e) && !e.z && e.rel && e.name && e.age >= 6 && !e.room);
    let made = 0;
    for (let i = 0; i < L.length && made < 2; i++) for (let j = i + 1; j < L.length && made < 2; j++) {
      const a = L[i], b = L[j], ra = a.rel[b.id] || 0, rb = b.rel[a.id] || 0;
      if (a.mate === b.id || a.par === b.id || b.par === a.id || a.par2 === b.id || b.par2 === a.id || (a.par != null && a.par === b.par)) continue;
      const ba = a.bond || (a.bond = {}), bb = b.bond || (b.bond = {}), sc = Town.byId(a.soc);
      if (ra >= 6 && rb >= 6 && ba[b.id] !== 'bff') { ba[b.id] = bb[a.id] = 'bff'; emote(a, 'heart', 120); emote(b, 'heart', 120); Town.note(a.name + ' и ' + b.name + ' стали лучшими друзьями', sc); plog(a, 'Лучший друг — ' + b.name); plog(b, 'Лучший друг — ' + a.name); made++; }
      else if (ra <= -4 && rb <= -4 && ba[b.id] !== 'foe') { ba[b.id] = bb[a.id] = 'foe'; emote(a, 'angry', 120); emote(b, 'angry', 120); Town.note(a.name + ' и ' + b.name + ' стали заклятыми врагами', sc); made++; }
      else if (ra < 0 && rb < 0 && ra > -4 && rb > -4 && ba[b.id] !== 'foe' && !a.fight && !b.fight && !a.sleep && !b.sleep && !BUSY.has(a.task) && !BUSY.has(b.task) && Math.abs(a.x - b.x) < 25 && Math.abs(a.y - b.y) < 6 && rf() < .08) {
        pairUp(a, b, 'chat', 'Мирится с ', 260); a.greetWait = b.greetWait = true;   /* сошлись — жмут руки */
        a.rel[b.id] = Math.max(1, ra + 4); b.rel[a.id] = Math.max(1, rb + 4); delete ba[b.id]; delete bb[a.id];
        a.hugT = b.hugT = 80; a.hugWith = b.id; b.hugWith = a.id; emote(a, 'heart', 140); emote(b, 'heart', 140);
        Town.note(a.name + ' и ' + b.name + ' помирились', sc); plog(a, 'Помирил' + (a.fem ? 'ась' : 'ся') + ' ' + snm(b)); plog(b, 'Помирил' + (b.fem ? 'ась' : 'ся') + ' ' + snm(a)); made++;
      }
    }
  }
  let lastNow = null;
  function step(sim) {
    S = sim;
    /* календарь сдвинули (день в окне «Небо», длина сезона): сытость считается от прожитого, а не от скачка — иначе все разом «не ели несколько дней» и умирают */
    { const now = nowDay(); if (lastNow != null) { const d = now - lastNow; if (d > .02 || d < 0) for (const o of S.ents) if (o.meal != null) o.meal += d; } lastNow = now; }
    /* память долгой игры: у ушедших из мира (похоронены, исчезли) стирается таблица отношений ко всем — она растёт как квадрат населения;
       имя, родители, пары, личная летопись и портрет для родословной и карточки остаются */
    if (S.frame % 600 === 37 && REG.size > 40) { const here = new Set(S.ents); for (const o of REG.values()) if (!here.has(o) && o.rel && !o._relGone && !o.away) { o.rel = {}; o._relGone = 1; o._pal = null; o._spr = null; } }
    if (S.frame % 600 === 211 && HAS()) bondScan();
    if (typeof Arms !== 'undefined') Arms.step(S);
    if (S.shOn && typeof Shelter !== 'undefined') Shelter.step(S);   /* режим «Убежище»: своя жизнь; общества, сцены, полёты и звери не идут */
    if (typeof Works !== 'undefined') Works.step(S);
    if (typeof Flight !== 'undefined' && !S.shOn) Flight.step(S);
    if (typeof World !== 'undefined' && !S.shOn) World.step(S);   /* походы за край карты */
    if (typeof Fauna !== 'undefined') Fauna.step(S);   /* животные */
    if (S.frame % 600 === 123 && typeof Works !== 'undefined' && Works.lifts.length) for (const l of Works.lifts.slice()) if (l.b < 1 && !S.ents.some((o) => o.task === 'mklift' && o.liftUse === l.id)) Works.removeLift(l.id);   /* брошенная недостроенная дверь */
    if (typeof Drama !== 'undefined' && !S.shOn) Drama.step(S);
    if (typeof Persona !== 'undefined' && !S.shOn) Persona.step(S);   /* характер, детство, свидания, серенады, тоска */   /* сцены: сход, поединок, дань, соперники, месть */
    if (S.frame % 120 === 11) for (const c of S.camps) { const cx = Math.floor(c.x); for (let dy = -3; dy <= 0; dy++) for (let dx = -11; dx <= 11; dx++) { if (Math.abs(dx) < 2) continue; const j = (c.y + dy) * S.W + cx + dx; if (GRASS.has(S.A.type[j])) S.put(j, E.AIR); } }   /* у костра траву вытоптали */
    for (let i = S.camps.length - 1; i >= 0; i--) { const c = S.camps[i]; c.age = (c.age || 0) + 1; if (--c.t <= 0 || (c.age > 60 && (S.frame + i) % 30 === 0 && !campLit(c))) S.camps.splice(i, 1); }
    if (typeof Era !== 'undefined') Era.tick(S);
    if (HAS() && !S.shOn) Town.step(S);
    else if ((S.frame & 255) === 0) for (let i = S.homes.length - 1; i >= 0; i--) { const h = S.homes[i]; if (S.A.type[h.ry * S.W + h.rx] !== E.WOOD) S.homes.splice(i, 1); }
  }
  /* сохранение игры (saves.js): все люди, когда-либо жившие (REG), и счётчик номеров */
  function exportState() { return { nextId, reg: [...REG.values()] }; }
  function importState(d, people) { REG.clear(); for (const p of people) REG.set(p.id, p); nextId = Math.max(d && d.nextId || 1, ...people.map((p) => (p.id | 0) + 1), 1); oreF = -1e9; }
  return { marry, nm, snm, infect, exportState, importState, start, lineage, anyById, family, parentsOf, plog, init, think, step, describe, notice, ageScale, stageOf, byId, emote, onDeath, wake, CAUSE, safeFire: (x, y) => { S = S || Sim; return safeFire(x, y); } };
})();
