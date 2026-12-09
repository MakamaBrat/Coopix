'use strict';
/* ПИКСЕЛИЯ — общества человечков: глава, профессии, деньги, ресурсы и стройка домов.
   - Взрослые без общества, оказавшись рядом, основывают общество и выбирают главу (обаяние + возраст + симпатии).
     Новички вступают в ближайшее общество; дети — в общество родителя. Большое общество иногда раскалывается:
     тот, кто не ладит с главой, уводит своих друзей и становится главой новой группы.
   - Профессия у каждого взрослого. Работа приносит монеты (часть уходит в казну общества) и ресурсы:
     лесоруб — дерево, каменщик — камень, торговец закупает недостающее на деньги казны.
   - Когда в казне хватает, глава закладывает дом: сколько этажей и какие комнаты (жилые для бездомных семей,
     церковь, библиотека, таверна, мастерская) — по нуждам общества. Строят все взрослые, строители быстрее.
   - Готовый дом заселяется семьями, в общественные комнаты назначаются священник, учёный, трактирщик, ремесленник.
   - Всё важное пишется в летопись (Town.log). */
const Town = (function () {
  const NAMES = ['Дубрава', 'Ручейки', 'Ольховка', 'Светлый Бор', 'Каменка', 'Зарянка', 'Медовая', 'Лисья Падь', 'Тихая Заводь', 'Росинка', 'Сосновка', 'Ясный Луг', 'Вишнёвка', 'Кленовый Яр', 'Берёзовка', 'Вишнёвый Сад', 'Горный Ключ', 'Дальний Хутор', 'Еловая Горка', 'Жаворонки', 'Звёздный Яр', 'Ивушки', 'Калиновка', 'Луговая', 'Малиновка', 'Новый Причал', 'Озёрная', 'Полынь', 'Рябиновка', 'Солнечный Брод', 'Туманный Лог', 'Утёс', 'Ферма у Реки', 'Холмогорье', 'Цветочная', 'Черёмуха', 'Шиповник', 'Щегловка', 'Янтарная', 'Белый Камень', 'Ветряки', 'Гнёздышко', 'Добрый Край', 'Ежевичная', 'Земляничная', 'Ключевая', 'Лесная Опушка', 'Мельница', 'Нижний Брод', 'Овражки', 'Пчельник', 'Рассвет', 'Сенокос', 'Тёплый Ручей', 'Уголок', 'Хвойная', 'Чистый Пруд', 'Ясень', 'Осиновка', 'Кленовая', 'Гусиный Луг', 'Северный Мыс', 'Южный Склон', 'Серебряный Бор'];
  const COLORS = ['#f0a050', '#6ac0e8', '#9ad060', '#e078c8', '#f0d050', '#e85a5a', '#9a8af0', '#50c8a8'];
  const ROOFS = ['red', 'blue', 'green', 'purple'];
  const PROF = {
    lumber: { n: 'Лесоруб', d: 'Рубит деревья, приносит дерево на стройку' },
    mason: { n: 'Каменщик', d: 'Добывает камень' },
    builder: { n: 'Строитель', d: 'Строит дома быстрее всех' },
    fisher: { n: 'Рыбак', d: 'Ловит и продаёт рыбу' },
    doctor: { n: 'Врач', d: 'Спешит к пострадавшим и откачивает: иногда спасает того, кто только что погиб (не от старости)' },
    farmer: { n: 'Фермер', d: 'Сажает семена и растит урожай' },
    trader: { n: 'Торговец', d: 'Торгует и закупает дерево и камень для общества' },
    priest: { n: 'Священник', d: 'Служит в церкви, мирит людей' },
    scholar: { n: 'Учёный', d: 'Работает в библиотеке, учит детей' },
    barkeep: { n: 'Трактирщик', d: 'Держит таверну' },
    crafter: { n: 'Ремесленник', d: 'Мастерит в мастерской на продажу' },
    pirate: { n: 'Пират', d: 'Строит причалы, рыбачит с них и сторожит берег' },
    raider: { n: 'Налётчик', d: 'Варвар из банды: нападает на деревни и грабит их запасы' },
    none: { n: 'Без дела', d: '' }
  };
  const CIVIC_PROF = { church: 'priest', library: 'scholar', tavern: 'barkeep', workshop: 'crafter' };
  const socs = [], log = [];
  let S = null, nextId = 1, nameK = 0;
  /* название общества — случайное из списка, без повторов среди нынешних (раньше шли по порядку и первое всегда было «Дубрава») */
  const usedNames = new Set();
  function socName() {
    const busy = new Set(socs.map((s) => s.name)), free = NAMES.filter((n) => !busy.has(n) && !usedNames.has(n));
    const pool = free.length ? free : NAMES.filter((n) => !busy.has(n));
    const n = pool.length ? pool[(Math.random() * pool.length) | 0] : NAMES[(Math.random() * NAMES.length) | 0] + ' ' + (2 + nameK++);
    usedNames.add(n); if (usedNames.size > NAMES.length * .7) usedNames.clear();
    return n;
  }
  const rf = () => S.rnd(), rr = (n) => S.rn(n);
  const alive = (o) => o && !o.dying && !o.z && !o.npc;   /* робот и мутант (npc) — не жители: в общества не вступают */
  const byId = (id) => socs.find((s) => s.id === id) || null;
  const ent = (id) => Life.byId(id);
  const members = (s) => S.ents.filter((e) => alive(e) && e.soc === s.id);
  const center = (s) => { const m = members(s); return m.length ? m.reduce((a, e) => a + e.x, 0) / m.length : 0; };
  const dayStr = () => { const Y = (typeof Sky !== 'undefined' && Sky.Y) ? Sky.Y : null; return Y ? 'Год ' + Y.year + ', ' + ['весна', 'лето', 'осень', 'зима'][Y.season] + ', день ' + (Y.dos + 1) : ''; };
  /* big — крупное событие: ещё и всплывает подсказкой; мелкие (заселения, назначения) только в летописи */
  function note(txt, soc, big, at) {
    log.unshift({ t: dayStr(), txt, c: soc ? soc.color : null, big: !!big }); if (log.length > 80) log.pop(); if (onNote && big) onNote(txt, at);
    /* в личную летопись каждого, кто назван по имени (отдельным словом) */
    const words = new Set(txt.split(/[^А-Яа-яЁё]+/));   /* имена — отдельными словами */
    if (S && S.ents) for (const e of S.ents) { if (!e.name || e.z) continue; if (words.has(e.name)) { (e.plog || (e.plog = [])).unshift({ t: dayStr(), txt }); if (e.plog.length > 50) e.plog.length = 50; } }
  }
  let onNote = null;

  /* ---------- деньги ---------- */
  /* заработок: четверть в казну общества */
  function earn(e, coins, why) {
    if (!e || coins <= 0) return;
    const s = byId(e.soc), tax = s ? Math.max(coins >= 2 ? 1 : 0, Math.round(coins * .25)) : 0;
    e.money = (e.money || 0) + coins - tax; if (s) s.bank += tax;
    e.earned = (e.earned || 0) + coins;
  }
  function give(e, res, n) { const s = byId(e.soc); if (s) s[res] += n; }
  function pay(from, to, n) { n = Math.min(n, from.money || 0); if (n <= 0) return 0; from.money -= n; to.money = (to.money || 0) + n; return n; }

  /* ---------- общества ---------- */
  function score(e, list) { let r = 0; for (const o of list) if (o !== e) r += Math.max(-3, Math.min(5, e.rel[o.id] || 0)) + Math.max(-3, Math.min(5, o.rel[e.id] || 0)); return (e.cha || .5) * 3 + Math.min(1.5, (e.age - 18) / 30) + r * .15; }
  function elect(s) {
    const m = members(s).filter((e) => e.age >= 16); if (!m.length) return null;
    let best = m[0]; for (const e of m) if (score(e, m) > score(best, m)) best = e;
    if (s.leader !== best.id) { const was = s.leader; s.leader = best.id; if (was != null) note(best.name + ' — новый глава общества «' + s.name + '»', s, true); Life.emote(best, 'spark', 160); }
    return best;
  }
  /* дом для нового общества: брошенный целый дом рядом (b.soc == null) — или место под первый маленький дом */
  const eraT = (s) => typeof Era !== 'undefined' && Era.on ? Era.tier() : s && s.tier != null ? Math.max(1, s.tier) : 1;   /* песочница: сразу деревянные дома (шалаши и каменный век — только в прохождении), дальше по запасам — современные */
  function houseFor(group) {
    const cx = group.reduce((a, e) => a + e.x, 0) / group.length;
    let best = null, bd = 150;
    for (const b of Houses.list) { if (b.soc != null || b.ruin || !b.done) continue; const d = Math.abs(b.x0 + b.w / 2 - cx); if (d < bd) { bd = d; best = b; } }
    if (best) return { b: best };
    if (Houses.list.filter((b) => !b.ruin).length >= 9) return null;
    const site = Houses.findSite(cx, Houses.RW + 2, (Houses.FH + 4), 140);
    return site ? { site } : null;
  }
  /* банды варваров: свои названия и тёмные цвета знамён */
  const BNAMES = ['Чёрного Ворона', 'Рыжего Пса', 'Кровавого Топора', 'Волчьей Стаи', 'Ржавого Крюка', 'Сломанного Меча', 'Дикого Вепря', 'Серой Акулы', 'Костяного Черепа', 'Красной Бороды'];
  const BCOLORS = ['#3a3440', '#8a1e2a', '#4a5a2a', '#2a3a5a', '#6a3a1a'];
  let bandK = 0;
  function found(group, parent, hs, band) {
    const s = { id: nextId++, name: band ? (group.some((e) => e.form === 'pirate') ? 'Пиратская шайка ' : 'Орда ') + BNAMES[(bandK + ((Math.random() * BNAMES.length) | 0)) % BNAMES.length] : socName(), color: band ? BCOLORS[bandK++ % BCOLORS.length] : COLORS[(nextId - 2) % COLORS.length], roof: ROOFS[(nextId - 2) % ROOFS.length], barb: !!band, raidAt: 0,
      leader: null, tier: 1, bank: 0, wood: 0, stone: 0, food: 12, water: 12, plan: null, born: dayStr(), short: 0, ticks: 0, rel: {}, war: {}, warT: {}, lost: 0 };
    if (S && S.realism) {   /* реализм: запасы — только то, что люди принесли в мешках (из пустоты ничего) */
      s.food = s.water = 0; for (const e of group) { const st = e.stash; if (!st) continue; for (const k of ['food', 'water', 'wood', 'stone']) s[k] += st[k] || 0; e.stash = null; }
    }
    socs.push(s);
    for (const e of group) { e.soc = s.id; for (const o of group) if (o !== e) e.rel[o.id] = Math.max(e.rel[o.id] || 0, .5); const n = Math.min(e.money || 0, 6); e.money -= n; s.bank += n + 6; if (!(S && S.realism)) s.wood += 4; }
    const L = elect(s);
    if (parent) { s.rel[parent.id] = parent.rel[s.id] = -4; }
    if (band) { note('Пришли варвары! ' + '«' + s.name + '»: ' + group.map((e) => e.name).join(', ') + ' — идут грабить деревни', s, true); for (const e of group) { e.prof = 'raider'; if (!e.weapon) e.weapon = Math.random() < .5 ? 'sword' : Math.random() < .5 ? 'axe' : 'spear'; } }
    else if (parent) note('Раскол: ' + L.name + (L.fem ? ' увела ' : ' увёл ') + (group.length - 1) + ' чел. из «' + parent.name + '» и основал' + (L.fem ? 'а' : '') + ' «' + s.name + '»', s, true);
    else note('Основано общество «' + s.name + '». Глава — ' + (L ? L.name : '—'), s, true);
    if (hs && hs.b) { hs.b.soc = s.id; hs.b.announced = true; hs.b.ver++; for (const r of hs.b.rooms) r.owners = []; note('«' + s.name + '» заняло ' + hs.b.name.toLowerCase() + ' и подняло над ним свой флаг', s); }
    else if (hs && hs.site) { const b = Houses.create(s.id, hs.site, 1, ['home'], eraT(s) === 0 ? (rf() < .3 ? 'stone' : 'wood') : rf() < .5 ? 'wood' : 'plaster', s.roof); s.wood = Math.max(0, s.wood - 12); s.bank = Math.max(0, s.bank - 3); note((L ? L.name : 'Общество') + ' заложил' + (L && L.fem ? 'а' : '') + ' первый дом «' + s.name + '»', s); }
    for (const e of group) Life.emote(e, e === L ? 'spark' : 'note', 140);
    return s;
  }
  function join(e, s) { e.soc = s.id; const L = ent(s.leader); if (L) { e.rel[L.id] = Math.max(e.rel[L.id] || 0, .5); } Life.emote(e, 'up', 100); }
  /* раз в несколько секунд: вступления, основания, расколы, выборы, профессии, заселение, стройка */
  /* S.homes (старый список домов для свадеб, рождений и ночлега) собирается из жилых комнат готовых домов */
  function syncHomes() { S.homes.length = 0; for (const b of Houses.list) if (b.done && !b.ruin) b.rooms.forEach((r, ri) => { if (r.role === 'home') S.homes.push({ x: Houses.roomX(b, r.i) + Houses.RW / 2, y: Houses.standY(b, r.f), rx: b.x0, ry: Houses.floorRow(b, b.nf), b: b.id, ri }); }); }
  function tick() {
    syncHomes();
    for (const b of Houses.list) if (b.soc != null && !byId(b.soc)) { b.soc = null; b.ver++; }   /* хозяев нет — знамя снимается */
    diplomacy();
    const people = S.ents.filter(alive);
    /* дети — в общество родителя */
    for (const e of people) if (e.soc == null && e.age < 16) { const p = Life.byId(e.par); if (p && p.soc != null) e.soc = p.soc; }
    /* взрослые без общества */
    const free = people.filter((e) => e.soc == null && e.age >= 16);
    for (const e of free) {
      if (e.soc != null || e.caravan) continue;   /* купцы каравана ни к кому не вступают */
      if (e.barb) {   /* варвары: в ближайшую банду, иначе своя банда из пришлых рядом (дома не нужны) */
        let bb = null, bdd = 30; for (const o of people) { if (o === e || o.soc == null || Math.abs(o.y - e.y) > 20) continue; const s = byId(o.soc); if (!s || !s.barb) continue; const d = Math.abs(o.x - e.x); if (d < bdd) { bdd = d; bb = s; } }   /* в банду — только встретив её налётчика */
        if (bb) { join(e, bb); e.prof = 'raider'; continue; }
        found(free.filter((o) => o.soc == null && o.barb && Math.abs(o.x - e.x) < 80), null, null, true); continue;
      }
      /* вступить можно, только встретив кого-то из общества (рядом, на одной высоте): кто никого не встретил, о нём и не знает */
      let best = null, bd = 26;
      for (const o of people) { if (o === e || o.soc == null || Math.abs(o.y - e.y) > 20) continue; const s = byId(o.soc); if (!s || s.barb) continue; const L = ent(s.leader); if (L && (e.rel[L.id] || 0) < -1) continue; const d = Math.abs(o.x - e.x); if (d < bd) { bd = d; best = s; } }
      if (best) { join(e, best); continue; }
      const near = free.filter((o) => o.soc == null && !o.barb && Math.abs(o.x - e.x) < 70 && Math.abs(o.y - e.y) < 40);
      /* общество появляется только вместе с домом: свободный (брошенный) дом рядом занимают, иначе сразу закладывают свой */
      /* новое общество — когда собралось достаточно: иначе сначала ищут своих (Life: seek) и сбиваются в кучки */
      if (e.freeAt == null) e.freeAt = S.frame;
      const waited = S.frame - e.freeAt, noVillage = !socs.some((s) => !s.barb && members(s).length && Math.abs(center(s) - e.x) < 250);
      if (near.length >= 4 || (near.length >= 3 && waited > 1200) || (near.length >= 2 && waited > 2400 && noVillage)) {   /* вчетвером — сразу; втроём — через ~20 с; вдвоём — через ~40 с и если деревень рядом нет */ const hs = houseFor(near); if (hs) { found(near, null, hs); continue; } }
    }
    for (let k = socs.length - 1; k >= 0; k--) {
      const s = socs[k], m = members(s);
      if (!m.length) { if (!S.ents.some((e) => e.soc === s.id && alive(e)) && !(typeof Flight !== 'undefined' && Flight.aboard().some((e) => e.soc === s.id)) && !(typeof World !== 'undefined' && World.aboard().some((e) => e.soc === s.id))) { note('Общество «' + s.name + '» опустело', s, true); socs.splice(k, 1); for (const b of Houses.list) if (b.soc === s.id) { b.soc = null; b.ver++; } } continue; }
      if (!alive(ent(s.leader)) || ent(s.leader).soc !== s.id) { if (!(typeof Drama !== 'undefined' && Drama.succession(s))) elect(s); }   /* днём главу выбирает сход (drama.js) */
      /* развитое общество: людей много или уже несколько домов — жители начинают носить цвета своего знамени (People: socTint) */
      { const hs = Houses.list.filter((b) => b.soc === s.id && b.done && !b.ruin).length; if (!s.dev && (m.length >= 6 || (m.length >= 4 && hs >= 2))) { s.dev = true; note('«' + s.name + '» окрепло: жители начинают носить цвета своего знамени', s); } else if (s.dev && m.length < 3) s.dev = false; }
      if (s.barb) { bandTick(s, m); continue; }   /* банда не строит, не селится и не раскалывается — она грабит */
      /* раскол: в большом обществе тот, кто не ладит с главой и обаятелен, уводит друзей */
      const L = ent(s.leader);
      if (L && m.length >= 6 && ++s.ticks > 160 && rf() < .012) {
        const adults = m.filter((e) => e.age >= 18 && e !== L);
        const rebel = adults.filter((e) => (e.rel[L.id] || 0) < 1 && (e.cha || 0) > .45).sort((a, b) => (a.rel[L.id] || 0) - (b.rel[L.id] || 0))[0];
        if (rebel) {
          const group = [rebel].concat(m.filter((e) => e !== rebel && e !== L && (e.rel[rebel.id] || 0) > (e.rel[L.id] || 0) + .5 && rf() < .8));
          for (const kid of m) if (kid.age < 16 && group.some((g) => g.id === kid.par)) group.push(kid);
          const hs = group.length >= 2 && group.length <= m.length - 2 ? houseFor(group) : null;   /* уйти можно, только если есть куда: свой дом */
          if (hs) { for (const e of group) { e.home = null; e.rel[L.id] = (e.rel[L.id] || 0) - 1; } found(group, s, hs); }
        }
      }
      /* еда и вода понемногу тратятся (голодом не морит, но жители чаще идут за водой и едой) */
      if (!S.realism) s.food = Math.max(0, (s.food || 0) - m.length * .015);   /* в реализме едят по-настоящему (Life: eatNow) */
      s.water = Math.max(0, (s.water || 0) - m.length * .008);   /* ~0,3 в минуту на человека: один поход (9) поит 10 человек ~3 минуты */
      /* профессии */
      for (const e of m) if (e.age >= 16 && (!e.prof || e.prof === 'none')) e.prof = chooseProf(e, s);
      /* иногда кто-то решает сменить дело: податься в пираты или шахтёры (или к другому ремеслу) */
      for (const e of m) {
        if (e.age < 18 || e.age > 60 || e.id === s.leader || Object.values(CIVIC_PROF).indexOf(e.prof) >= 0 || rf() > .0025) continue;
        const pick = rf() < .4 ? 'pirate' : rf() < .6 ? 'mason' : chooseProf(e, s); if (pick === e.prof) continue;
        e.prof = pick; note(e.name + (e.fem ? ' решила' : ' решил') + ' стать: ' + PROF[pick].n.toLowerCase(), s); Life.emote(e, 'spark', 120);
      }
      if (rf() < .3) { const tr = m.filter((e) => e.prof === 'trader').length; if (!tr && m.length >= 4) { const c = m.find((e) => e.age >= 18 && e.prof !== 'builder' && !CIVIC_PROF[roleOfProf(e.prof)]); if (c) c.prof = 'trader'; } }
      /* пожертвования: у кого много монет, часть отдаёт в казну, когда идёт стройка */
      if (needBuild(s)) for (const e of m) if ((e.money || 0) > 8 && !(typeof Persona !== 'undefined' && Persona.has(e, 'greedy'))) { const n = Math.floor(e.money * .4); e.money -= n; s.bank += n; }
      /* закупка: если на стройку не хватает дерева или камня, а деньги в казне есть — покупают у соседей */
      if (s.want && S.realism) {   /* реализм: купить можно только у соседа, у которого есть лишнее (дерево и камень не берутся из пустоты) */
        for (const k of ['wood', 'stone']) { const need = s.want[k] - s[k]; if (need <= 0 || s.bank < 4) continue;
          const v = socs.find((o) => o !== s && !o.barb && !(s.war && s.war[o.id]) && (o[k] || 0) - ((o.want && o.want[k]) || 6) > 2); if (!v) continue;
          const n = Math.min(need, (v[k] || 0) - ((v.want && v.want[k]) || 6), Math.floor((s.bank - 2) / 2)); if (n <= 0) continue;
          v[k] -= n; s[k] += n; s.bank -= n * 2; v.bank += n * 2; note('«' + s.name + '» купило у «' + v.name + '» ' + (k === 'wood' ? 'дерево' : 'камень') + ': ' + n, s); }
      } else if (s.want) { const dw = s.want.wood - s.wood, ds = s.want.stone - s.stone; const keep = Math.min(s.want.bank, 4); if (dw > 0 && s.bank - keep >= 2) { const n = Math.min(dw, Math.floor((s.bank - keep) / 2)); s.wood += n; s.bank -= n * 2; } if (ds > 0 && s.bank - keep >= 2) { const n = Math.min(ds, Math.floor((s.bank - keep) / 2)); s.stone += n; s.bank -= n * 2; } }
      settle(s, m);
      planBuilding(s, m);
    }
  }
  /* банда: все взрослые — налётчики с оружием; кто стоит у домов врага во время налёта — тащит запасы */
  function bandTick(s, m) {
    s.food = Math.max(0, (s.food || 0) - m.length * .01);
    for (const e of m) if (e.age >= 16) { if (e.prof !== 'raider') e.prof = 'raider'; if (!e.weapon && (s.wood >= 3 || rf() < .2)) { e.weapon = rf() < .5 ? 'club' : 'spear'; s.wood = Math.max(0, s.wood - 3); } }
    for (const k in s.war) {
      if (!s.war[k]) continue; const v = byId(+k); if (!v) continue;
      let took = 0;
      for (const e of m) {
        if (e.age < 16 || e.fight || e.dying) continue;
        const b = Houses.list.find((h) => h.soc === v.id && !h.ruin && e.x > h.x0 - 3 && e.x < h.x0 + h.w + 3 && Math.abs(e.y - h.g) < 40); if (!b) continue;
        const f = Math.min(2, v.food || 0), w = Math.min(2, v.wood || 0), c = Math.min(2, v.bank || 0);
        v.food -= f; v.wood -= w; v.bank -= c; s.food += f; s.wood += w; s.bank += c; e.money = (e.money || 0) + (c ? 1 : 0); took += f + w + c;
        if (f + w + c) { e.txt = 'Грабит «' + v.name + '»'; if (rf() < .2) Life.emote(e, 'money', 60); }
      }
      if (took && !(s.robbed && s.robbed[v.id])) { (s.robbed || (s.robbed = {}))[v.id] = 1; note('«' + s.name + '» грабит «' + v.name + '»: тащат еду, дерево и монеты', v, true); }
    }
  }
  function roleOfProf(p) { for (const k in CIVIC_PROF) if (CIVIC_PROF[k] === p) return k; return null; }
  function chooseProf(e, s) {
    const m = members(s), cnt = (p) => m.filter((o) => o.prof === p).length;
    const opts = [['lumber', 3 - cnt('lumber')], ['builder', 2.5 - cnt('builder')], ['mason', 2 - cnt('mason')], ['fisher', 1.5 - cnt('fisher') * .5], ['farmer', 1.5 - cnt('farmer') * .5], ['trader', 1.2 - cnt('trader')], ['doctor', m.length >= 5 ? 1.4 - cnt('doctor') * 1.2 : 0]];
    if (e.form === 'pirate') opts.push(['pirate', 6]); opts.push(['pirate', .8 - cnt('pirate') * .4]); if (e.form === 'farmer') opts.push(['farmer', 5]); if (e.form === 'miner') opts.push(['mason', 5]); if (e.form === 'wizard') opts.push(['scholar', 3]); if (e.form === 'knight') opts.push(['builder', 3]);
    let tot = 0; for (const o of opts) { o[1] = Math.max(.2, o[1]); tot += o[1]; } let r = rf() * tot; for (const o of opts) { r -= o[1]; if (r <= 0) return o[0]; } return 'lumber';
  }
  /* семьи без жилья: пара или одинокий взрослый (дети живут с родителями) */
  function homeless(s, m) {
    const fam = [], seen = new Set();
    for (const e of m) {
      if (e.age < 16 || seen.has(e.id) || housed(e)) continue;
      const mate = Life.byId(e.mate); seen.add(e.id); const f = [e];
      if (mate && alive(mate) && mate.soc === s.id && !housed(mate)) { f.push(mate); seen.add(mate.id); }
      fam.push(f);
    }
    return fam;
  }
  function homeOf(e) { if (!e.home) return null; const b = Houses.byId(e.home.b); const r = b && !b.ruin && b.rooms[e.home.r]; if (r && !Houses.floorOK(b, r.f)) return null; if (!r || r.owners.indexOf(e.id) < 0) { e.home = null; return null; } return { b, r }; }
  const hasRole = (s, role) => Houses.list.some((b) => b.soc === s.id && !b.retire && b.rooms.some((r) => r.role === role));
  /* школа — жилая комната, где ещё и учат (отдельное здание не нужно) */
  const hasSchool = (s) => Houses.list.some((b) => b.soc === s.id && b.done && !b.ruin && !b.retire && b.rooms.some((r) => r.school));
  const schoolOK = () => typeof Era === 'undefined' || !Era.on || Era.idx >= 1;
  /* есть жильё, и не в доме, который перестраивают (кампания: старый дом прошлой эпохи) */
  const housed = (e) => { const h = homeOf(e); return !!(h && !h.b.retire); };
  function needBuild(s) { const m = members(s); return homeless(s, m).length > 0 || civicNeed(s, m).length > 0 || !!s.want; }
  function civicNeed(s, m) { const n = m.length, out = []; if (typeof Era !== 'undefined' && !Era.civicOK()) return out; if (n >= 5 && !hasRole(s, 'church')) out.push('church'); if (n >= 4 && !hasRole(s, 'workshop')) out.push('workshop'); if (n >= 6 && !hasRole(s, 'tavern')) out.push('tavern'); if (n >= 7 && !hasRole(s, 'library') && !hasSchool(s)) out.push('library'); return out; }
  function planBuilding(s, m) {
    if (Houses.list.some((b) => b.soc === s.id && !b.done && !b.ruin)) { s.want = null; return; }
    const T = eraT(s);
    /* кампания: дом прошлой эпохи перестраивают — по одному за раз: его жильцы считаются бездомными, новый дом строят для них */
    if (typeof Era !== 'undefined' && Era.on && !Houses.list.some((b) => b.soc === s.id && b.retire)) {
      const ob = Houses.list.find((b) => b.soc === s.id && b.done && !b.ruin && b.old && (b.tier == null || b.tier < T));
      if (ob) { ob.retire = true; note('«' + s.name + '» решило заменить ' + ob.name.toLowerCase() + ' домом новой эпохи', s); }
    }
    if (Houses.list.length >= 9) return;
    /* бездомных семей больше, чем свободных жилых комнат в своих домах */
    let vacant = 0; for (const b of Houses.list) if (b.soc === s.id && b.done && !b.ruin && !b.retire) for (const r of b.rooms) if (r.role === 'home' && !r.owners.length) vacant++;
    const fam = homeless(s, m).slice(vacant), civ = Houses.list.some((b) => b.soc === s.id && b.retire) ? [] : civicNeed(s, m);   /* перестройка: сперва жильё переселенцам, общественное — потом */ if (!fam.length && !civ.length) { s.want = null; return; }
    let nr = T !== 0 && S.W >= 170 && (fam.length + civ.length) > 1 ? 2 : 1;   /* в каменном веке — только маленькие шалаши на одну комнату */
    const roles = [];
    roles.push(...civ.slice(0, nr === 2 ? 2 : 1));
    const own = Houses.list.filter((b) => b.soc === s.id).length, cap = own ? nr * 3 : 2;   /* первый дом — небольшой, чтобы встал быстро */
    if (!own) roles.length = 0;
    for (let k = 0; k < fam.length && roles.length < cap; k++) roles.push('home');
    if (!own && !roles.length && civ.length) roles.push(civ[0]);
    if (!roles.length) return;
    if (T === 0) { const k = roles.indexOf('home'); roles.length = Math.min(roles.length, nr); if (k < 0 && !roles.length) return; }   /* хижина — один этаж */
    while (roles.length % nr) roles.push(fam.length || T === 0 ? 'home' : 'workshop');
    const stoneN = roles.filter((r) => r === 'church').length, cave = T === 0 && rf() < ((typeof Era !== 'undefined' && Era.idx === 0) ? .4 : .25);
    const want = T === 0 ? { wood: 6 * roles.length + 2, stone: cave ? 6 : 0, bank: 0 } : T === 2 ? { wood: 6 * roles.length + 4, stone: 4 * roles.length + 4 + 4 * stoneN, bank: 5 * roles.length } : { wood: 8 * roles.length + 4, stone: 2 * roles.length + 4 * stoneN, bank: 3 * roles.length };
    s.want = want; want.n = roles.length;
    if (s.wood < want.wood || s.stone < want.stone || s.bank < want.bank) {
      /* долго не хватает — глава строит поменьше: одну комнату */
      /* долго не хватает — строят на столько комнат, на сколько хватает (сначала жилые) */
      if (++s.short < 20 || roles.length === 1 || T !== 1) return;
      const can = Math.min(roles.length, Math.floor((s.wood - 4) / 8), Math.floor(s.stone / 2), Math.floor(s.bank / 3));
      if (can < 1) return;
      const keepR = roles.slice().sort((a, b) => (a !== 'home') - (b !== 'home')).slice(0, can);
      roles.length = 0; roles.push(...keepR); if (roles.length % nr) nr = 1;
    }
    const L = ent(s.leader) || m[0], sx = L ? L.x : center(s);
    let nf = Math.ceil(roles.length / nr), site = Houses.findSite(sx, nr * Houses.RW + 2, (nf * Houses.FH + 4), 140);
    /* широкий дом не встал (холмы, вода) — строят узкий, повыше: по комнате на этаж */
    if (!site && nr === 2) { nr = 1; roles.length = Math.min(roles.length, 3); nf = roles.length; site = Houses.findSite(sx, Houses.RW + 2, (nf * Houses.FH + 4), 160); }
    if (!site && roles.length > 1) { roles.length = 1; nf = 1; site = Houses.findSite(sx, Houses.RW + 2, (Houses.FH + 4), 180); }
    if (!site) { site = Houses.findSite(sx, Houses.RW + 2, (Houses.FH + 4), S.W); if (site) { roles.length = 1; nf = 1; nr = 1; } }   /* рядом места нет — где угодно на карте (дом в одну комнату) */
    if (!site) {   /* места под новый дом нет — сперва разбирают старый (жильцы пока ночуют где придётся), на его месте и построят */
      const ob = Houses.list.find((b) => b.soc === s.id && b.retire && !b.razb); if (ob) { ob.razb = true; note('Места под новый дом нет — «' + s.name + '» сначала разбирает ' + ob.name.toLowerCase(), s); }
      return;
    }
    const style = T === 0 ? (cave ? 'stone' : 'wood') : roles.indexOf('church') >= 0 && roles.length === 1 ? 'stone' : roles.indexOf('library') >= 0 ? 'plaster' : (rf() < .5 ? 'wood' : 'plaster');
    /* деревянный дом с подвалом: грунт под площадкой позволяет — роют этаж вниз, там ещё жилые комнаты (дом встаёт на этаж глубже, улица — на 1-м этаже) */
    let cel = false;
    if (T === 1 && style === 'wood' && Houses.cellarOK && Houses.cellarOK(site, nr * Houses.RW + 2) && rf() < .6) { cel = true; site = Object.assign({}, site, { g: site.g + Houses.FH, gs: null, cel: 1 }); }
    const rooms2 = roles.length, k2 = rooms2 / want.n;
    s.wood = Math.max(0, s.wood - Math.round((want.wood - 4) * k2 + 4)); s.stone = Math.max(0, s.stone - (T === 0 ? want.stone : 2 * rooms2)); s.bank = Math.max(0, s.bank - (T === 0 ? 0 : (T === 2 ? 5 : 3) * rooms2)); s.short = 0; s.want = null;
    /* роли по этажам: общественные — внизу, жилые — наверху */
    if (T === 0) roles.length = Math.min(roles.length, nr);   /* хижина — всегда в один этаж */
    const order = roles.slice().sort((a, b) => (a === 'home') - (b === 'home'));
    if (cel) for (let q = 0; q < nr; q++) order.unshift('home');
    const b = Houses.create(s.id, site, nr, order, style, roles.indexOf('church') >= 0 ? 'purple' : s.roof);
    if (cel) b.name = b.name + ' с подвалом';
    note((L ? L.name : 'Общество') + ' заложил' + (L && L.fem ? 'а' : '') + ' ' + b.name.toLowerCase() + ': ' + order.map((r) => Houses.ROLES[r].n.toLowerCase()).join(', ') + ' (' + nf + ' эт.)', s);
    if (L) Life.emote(L, 'alert', 120);
  }
  /* заселение готовых домов и назначение работников в общественные комнаты */
  function settle(s, m) {
    for (const b of Houses.list.slice()) {
      if (b.soc !== s.id || !b.done || b.ruin) continue;
      if (b.retire) { if (!b.razb && !b.rooms.some((r) => r.owners.some((id) => { const o = Life.byId(id); return alive(o) && o.home && o.home.b === b.id; }))) { b.razb = true; note('Жильцы переехали — «' + s.name + '» разбирает ' + b.name.toLowerCase() + ' на брёвна и камень', s); } continue; }   /* разбирают руками (Life: razb), по кускам сверху */
      if (!b.announced) { b.announced = true; if (typeof Era !== 'undefined') Era.add(12); note('Достроено: ' + b.name.toLowerCase() + ' («' + s.name + '»)', s); for (const e of m) if (Math.abs(e.x - (b.x0 + b.w / 2)) < 80) Life.emote(e, 'heart', 120); }
      b.rooms.forEach((r, ri) => {
        r.owners = r.owners.filter((id) => { const o = Life.byId(id); return alive(o) && o.home && o.home.b === b.id && o.home.r === ri; });
        if (r.role === 'home' && !r.owners.length && Houses.floorOK(b, r.f)) {   /* в комнату с пробитым полом не заселяют — сперва починят */
          let f = homeless(s, m)[0];
          /* бездомных нет — в свободную комнату переезжает взрослый ребёнок, живущий с родителями */
          if (!f) { const gk = m.find((p) => p.age >= 18 && p.mst !== 2 && p.home && p.par != null && (() => { const pa = Life.byId(p.par); return pa && pa.home && pa.home.b === p.home.b && pa.home.r === p.home.r; })()); if (gk) { const ob = Houses.byId(gk.home.b), orr = ob && ob.rooms[gk.home.r]; if (orr) orr.owners = orr.owners.filter((id) => id !== gk.id); gk.home = null; f = [gk]; } }
          if (!f) return;
          const kids = m.filter((k) => k.age < 16 && f.some((p) => p.id === k.par));
          for (const p of f.concat(kids)) { if (p.home) { const ob = Houses.byId(p.home.b), orr = ob && ob.rooms[p.home.r]; if (orr) orr.owners = orr.owners.filter((id) => id !== p.id); } p.home = { b: b.id, r: ri }; r.owners.push(p.id); }
          note(f.map((p) => p.name).join(' и ') + ' заселил' + (f.length > 1 ? 'ись' : (f[0].fem ? 'ась' : 'ся')) + ' в ' + b.name.toLowerCase(), s);
        }
        if (r.role !== 'home') {
          const prof = CIVIC_PROF[r.role];
          if (!m.some((e) => e.prof === prof)) { const civicP = Object.values(CIVIC_PROF), c = m.filter((e) => e.age >= 18 && e.prof !== 'builder' && e.id !== s.leader && civicP.indexOf(e.prof) < 0).sort((a, b2) => (b2.cha || 0) - (a.cha || 0))[0]; if (c) { c.prof = prof; note(c.name + ' теперь ' + PROF[prof].n.toLowerCase() + ' («' + s.name + '»)', s); } }
        }
      });
    }
    /* школа в жилом доме: с Древнего мира, когда в обществе 4+ человека и нет библиотеки — одна жилая комната становится и классом */
    if (schoolOK() && m.length >= 4 && !hasRole(s, 'library') && !hasSchool(s)) {
      let pick = null, pb = null;
      for (const b of Houses.list) { if (b.soc !== s.id || !b.done || b.ruin || b.retire) continue; b.rooms.forEach((r) => { if (r.role !== 'home' || !Houses.floorOK(b, r.f)) return; if (!pick || b.rooms.length > pb.rooms.length || (b.rooms.length === pb.rooms.length && r.f < pick.f)) { pick = r; pb = b; } }); }
      if (pick) { pick.school = 1; pb.ver = (pb.ver | 0) + 1; note('«' + s.name + '» открыло школу прямо в жилом доме: ' + pb.name.toLowerCase() + ' — днём там учат детей', s, true); }
    }
    if (hasSchool(s) && !m.some((e) => e.prof === 'scholar')) { const civicP = Object.values(CIVIC_PROF), c = m.filter((e) => e.age >= 18 && e.prof !== 'builder' && e.id !== s.leader && civicP.indexOf(e.prof) < 0).sort((a, b2) => (b2.smart || 0) - (a.smart || 0) || (b2.cha || 0) - (a.cha || 0))[0]; if (c) { c.prof = 'scholar'; note(c.name + ' теперь учитель в школе («' + s.name + '»)', s); } }
    /* родственники, переехавшие после свадьбы */
    for (const e of m) if (e.mate != null && e.mst === 2) { const p = Life.byId(e.mate); if (p && alive(p) && p.home && !homeOf(e)) { const b = Houses.byId(p.home.b), r = b && b.rooms[p.home.r]; if (r) { e.home = { b: b.id, r: p.home.r }; r.owners.push(e.id); } } }
  }
  /* дом рухнул или сгорел */
  function onCollapse(b) {
    const s = byId(b.soc);
    note((b.done ? b.name : 'Недостроенный дом') + (s ? ' («' + s.name + '»)' : '') + (b.done ? ' рушится' : ' разрушен'), s, true);
    for (const e of S.ents) if (e.home && e.home.b === b.id) { e.home = null; if (alive(e)) Life.emote(e, 'broken', 160); }
    syncHomes();
  }
  /* общественное место нужной роли в своём обществе (или любое) */
  function place(e, role) {
    let best = null, bd = 1e9;
    for (const b of Houses.list) { if (!b.done || b.ruin) continue; b.rooms.forEach((r, ri) => { if ((r.role !== role && !(role === 'library' && r.school && schoolOK())) || !Houses.floorOK(b, r.f)) return; const d = Math.abs(b.x0 + b.w / 2 - e.x) + (b.soc === e.soc ? 0 : 60); if (d < bd) { bd = d; best = { b, r, ri }; } }); }
    return bd < 220 ? best : null;
  }
  function site(e) { return Houses.list.find((b) => b.soc === e.soc && !b.done && !b.ruin) || null; }
  let festWas = 0;
  /* песочница: община растёт от добытого — шалаши → деревянные дома (дерево, камень, несколько шалашей) → каменные и современные (камень, казна, люди) */
  function tierUp(sc) {
    if (sc.tier == null || sc.dead) return;
    const built = Houses.list.filter((b) => b.soc === sc.id && b.done && !b.ruin).length, n = members(sc).length;
    if (sc.tier === 0 && built >= 3 && sc.wood >= 40 && sc.stone >= 15) { sc.tier = 1; note('«' + sc.name + '» научилось строить деревянные дома: теперь вместо шалашей — дома с окнами и печью', sc, true); }
    else if (sc.tier === 1 && sc.stone >= 120 && sc.bank >= 150 && n >= 20) { sc.tier = 2; note('«' + sc.name + '» вошло в новое время: строят современные каменные дома', sc, true); }
  }
  function step(sim) {
    S = sim;
    Houses.step(sim, onCollapse);
    if (S.frame % 60 === 0 && typeof People !== 'undefined' && People.festival) { const f = People.festival(); if (f !== festWas) { festWas = f; if (f && socs.length) { note(f === 1 ? 'Новый год! Жители вышли в праздничных костюмах' : 'Карнавал! Жители нарядились в костюмы', null, true); for (const e of S.ents) if (!e.dying && !e.z && !e.sleep) e.cheerT = 90; } } }
    if (S.frame % 90 === 0) tick();
    if (S.frame % 600 === 300 && !(typeof Era !== 'undefined' && Era.on)) for (const sc of socs) tierUp(sc);
    if (S.frame % 60 === 30) storyStep();
  }

  /* ---------- летописец: события по очереди. Раз в 1–2,5 игровых дня — событие; после трудного — непременно хорошее.
     Караван (приходит, торгует, уходит), странники (остаются жить), комета, засуха (летом), болезнь (с врачом — короче и без смертей).
     И летопись рекордов: первые свадьба и ребёнок, 20 и 50 жителей, три поколения вместе, долгожитель, 10 домов, годы мира ---------- */
  let story = { next: 0, bad: false, rec: {} };
  const dayF = () => ((typeof Sky !== 'undefined' && Sky.Y && Sky.Y.daySec) || 240) * 60;
  const groundY = (x) => { for (let y = 4; y < S.H - 2; y++) { const t = S.A.type[y * S.W + x]; if (t !== E.AIR && KIND[t] !== K.GAS && t !== E.LEAF) return y - 1; } return -1; };
  function edgeSpawn(n, opt) {
    const s = socs.filter((q) => !q.barb && members(q).length)[0]; const side = s && center(s) < S.W / 2 ? 1 : -1, x = side > 0 ? S.W - 6 : 5, gy = groundY(x); if (gy < 0) return [];
    const out = []; for (let k = 0; k < n; k++) { S.spawnEnt(x - side * k * 3, gy - 2, false, People.randomForm(), null, Object.assign({ age: 22 + Math.random() * 25 }, opt || {})); const e = S.ents[S.ents.length - 1]; if (e) out.push(e); }
    return out;
  }
  function record(key, txt, at) { if (story.rec[key]) return; story.rec[key] = dayStr(); note('Рекорд: ' + txt, null, true, at); }
  function records() {
    const live = S.ents.filter((e) => alive(e) && e.name), by = new Map(live.map((e) => [e.id, e]));
    if (live.length >= 20) record('pop20', 'в мире уже 20 жителей');
    if (live.length >= 50) record('pop50', 'в мире уже 50 жителей');
    { const w = live.find((e) => e.mst === 2); if (w) record('wed', 'первая свадьба — ' + w.name, { id: w.id }); }
    { const b = live.find((e) => e.par != null && e.age < 1); if (b) record('birth', 'первый ребёнок, родившийся в мире, — ' + b.name, { id: b.id }); }
    { const c = live.find((e) => { const p = by.get(e.par); return p && by.get(p.par); }); if (c) { const p = by.get(c.par), g = by.get(p.par); record('gen3', 'три поколения живут вместе: ' + g.name + ', ' + p.name + ', ' + c.name, { id: c.id }); } }
    { const o = live.find((e) => e.age >= 80); if (o) record('old80', o.name + ' исполнилось 80 лет', { id: o.id }); }
    if (Houses.list.filter((b) => b.done && !b.ruin).length >= 10) record('h10', 'в мире 10 домов');
    const yr = (S.frame - (S.frame0 || 0)) / 1800; for (const n of [50, 100]) if (yr >= n) record('y' + n, 'миру ' + n + ' лет');   /* год — 30 с: «2, 5, 10 лет» сыпались в первые минуты */
  }
  const EVENTS = {
    caravan: { good: true, w: () => 3, run() {
      const s = socs.filter((q) => !q.barb && members(q).length && Houses.list.some((b) => b.soc === q.id && b.done))[0]; if (!s) return false;
      const g = edgeSpawn(2 + ((Math.random() * 2) | 0)); if (!g.length) return false;
      const until = S.frame + dayF() * .6, edge = g[0].x;
      g.forEach((e, k) => { e.caravan = { soc: s.id, until, edge, off: (k - 1) * 3, lead: k === 0 }; e.soc = null; });
      note('К «' + s.name + '» идёт торговый караван: ' + g.map((e) => e.name).join(', '), s, true, { id: g[0].id }); return true; } },
    wanderers: { good: true, w: () => S.ents.filter(alive).length < 45 ? 2 : 0, run() {
      const g = edgeSpawn(1 + ((Math.random() * 2) | 0)); if (!g.length) return false;
      note('Пришли странники: ' + g.map((e) => e.name).join(' и ') + '. Ищут, где остаться', null, true, { id: g[0].id }); return true; } },
    comet: { good: false, w: () => 1, run() {
      let x = -1; for (let k = 0; k < 30 && x < 0; k++) { const c = 10 + ((Math.random() * (S.W - 20)) | 0); if (!Houses.list.some((b) => c > b.x0 - 40 && c < b.x0 + b.w + 40)) x = c; } if (x < 0) return false;
      S.meteor(x, x < S.W / 2 ? -1 : 1); for (const e of S.ents) if (alive(e) && !e.sleep) Life.emote(e, 'alert', 120);
      note('С неба упала комета', null, true, { x, y: groundY(x) }); return true; } },
    drought: { good: false, w: () => (typeof Sky !== 'undefined' && Sky.Y && Sky.Y.season === 1 && typeof Works !== 'undefined' && Works.gardens.length) ? 2 : 0, run() {
      S.drought = Sky.day + 1; note('Засуха: дождей не будет до завтра, огороды сохнут', null, true); return true; } },
    sickness: { good: false, w: () => S.ents.filter((e) => alive(e) && e.name).length >= 6 ? 1.3 : 0, run() {
      const c = S.ents.filter((e) => alive(e) && e.name && e.age >= 12 && !e.sick && !e.immune); if (!c.length) return false;
      const e = c[(Math.random() * c.length) | 0]; Life.infect(e); const s = byId(e.soc);
      note('Болезнь: заболел' + (e.fem ? 'а ' : ' ') + e.name + (s ? ' («' + s.name + '»)' : '') + '. Может перекинуться на других', s, true, { id: e.id }); return true; } }
  };
  /* ---------- байки: мелкие смешные случаи из жизни деревни, раз в полдня–день, отдельно от больших событий. У каждой — небольшое
     настоящее следствие (еда, дерево, знания эпохи, синяки, дружба, эмоция над головой); летопись сама пишет её в личные летописи
     всех, кто назван по имени. Многие зависят от характера и ремесла. Подряд одна и та же не повторяется (story.tl — последние 14) ---------- */
  const g = (e, m, f) => (e && e.fem ? f : m);
  const hasT = (e, t) => !!(e && e.tr && e.tr.indexOf(t) >= 0);
  const emo = (e, k, t) => { if (e && typeof Life !== 'undefined' && Life.emote) Life.emote(e, k, t || 140); };
  const bruise = (e, n) => { if (e) { e.hp = Math.max(5, (e.hp || 100) - n); e.hurt = 10; } };
  const cure = (e, n) => { if (e) e.hp = Math.min((e.ab && e.ab.hp) || 100, (e.hp || 0) + n); };
  const bond = (a, b, n) => { if (!a || !b || !a.rel || !b.rel) return; a.rel[b.id] = (a.rel[b.id] || 0) + n; b.rel[a.id] = (b.rel[a.id] || 0) + n; };
  const know = (n) => { if (typeof Era !== 'undefined' && Era.add) Era.add(n); };
  const eraI = () => (typeof Era !== 'undefined' && Era.on ? Era.idx : 3);
  const add = (s, k, n) => { s[k] = Math.max(0, (s[k] || 0) + n); };
  const pk = (L) => (L.length ? L[(Math.random() * L.length) | 0] : null);
  function taleCtx() {
    const up = (e) => e.name && !e.sleep && !e.away && !e.dying && !e.trek && e.carriedBy == null;
    const ss = socs.filter((s) => !s.barb && members(s).filter((e) => up(e) && e.age >= 14).length >= 2); if (!ss.length) return null;
    const s = pk(ss), all = members(s).filter(up), ad = all.filter((e) => e.age >= 14), used = new Set();
    const take = (L) => { const e = pk(L.filter((q) => !used.has(q.id))); if (e) used.add(e.id); return e; };
    return { s, all, one: () => take(ad), kid: () => take(all.filter((e) => e.age >= 4 && e.age < 14)), old: () => take(ad.filter((e) => e.age >= 58)),
      tr: (t) => take(ad.filter((e) => hasT(e, t))), pr: (p) => take(ad.filter((e) => e.prof === p)), lead: () => { const L = ent(s.leader); if (L && alive(L) && up(L)) { used.add(L.id); return L; } return null; } };
  }
  const TALES = [
    (c) => { const a = c.one(); if (!a) return null; emo(a, 'zzz'); return a.name + ' ' + g(a, 'храпел', 'храпела') + ' всю ночь так, что утром соседи спросили, не было ли грозы.'; },
    (c) => { const a = c.one(); if (!a) return null; emo(a, 'ask'); return a.name + ' полдня ' + g(a, 'искал', 'искала') + ' второй башмак. Башмак нашёлся на ноге.'; },
    (c) => { const a = c.one(), b = c.one(), j = c.one(); if (!j) return null; add(c.s, 'food', -1); cure(j, 6); emo(j, 'meat'); return a.name + ' и ' + b.name + ' поспорили, чья похлёбка вкуснее. Судья: ' + j.name + '. ' + g(j, 'Съел', 'съела') + ' обе миски и ничего не ' + g(j, 'сказал', 'сказала') + '.'; },
    (c) => { const k = c.kid(); if (!k) return null; know(2); emo(k, 'spark'); return g(k, 'Малыш ', 'Малышка ') + k.name + ' ' + g(k, 'разрисовал', 'разрисовала') + ' стену углём. Взрослые поворчали, но рисунок оставили: очень похоже на главу.'; },
    (c) => { const a = c.one(); if (!a) return null; add(c.s, 'food', 4); emo(a, 'meat'); return a.name + ' ' + g(a, 'нашёл', 'нашла') + ' поляну с ягодами и ' + g(a, 'принёс', 'принесла') + ' полную корзину. Почти полную: дорога была длинная.'; },
    (c) => { if ((c.s.food || 0) < 6) return null; const a = c.one(); if (!a) return null; add(c.s, 'food', -Math.min(5, Math.round(c.s.food / 6))); emo(a, 'angry'); return 'Мыши добрались до запасов. ' + a.name + ' ' + g(a, 'объявил', 'объявила') + ' им войну и теперь спит с палкой в обнимку.'; },
    (c) => { const a = c.one(); if (!a) return null; bruise(a, 6); add(c.s, 'wood', -1); emo(a, 'down'); return a.name + ' ' + g(a, 'вытащил', 'вытащила') + ' полено из самого низа поленницы. Поленница обиделась и рухнула. ' + a.name + ' ' + g(a, 'цел', 'цела') + ', но тоже обижен' + g(a, '', 'а') + '.'; },
    (c) => { const o = c.old(); if (!o) return null; know(3); emo(o, 'talk'); return o.name + ' весь вечер ' + g(o, 'рассказывал', 'рассказывала') + ', какой зелёной была трава в молодости. Дети уснули на третьей истории, а взрослые кое-что запомнили.'; },
    (c) => { const a = c.one(); if (!a) return null; emo(a, 'shake'); return a.name + ' ' + g(a, 'чихнул', 'чихнула') + ' так, что с крыши слетела ворона и до вечера не возвращалась.'; },
    (c) => { const a = c.one(), b = c.one(); if (!b) return null; bond(a, b, .5); emo(a, 'spark'); emo(b, 'angry'); return 'Устроили состязание, кто дальше бросит камень. Победа: ' + a.name + '. ' + b.name + ' требует переиграть, потому что «ветер был не тот».'; },
    (c) => { const a = c.pr('fisher') || c.one(); if (!a) return null; add(c.s, 'food', 1); emo(a, 'spark'); return a.name + ' ' + g(a, 'поймал', 'поймала') + ' рыбу вот такой длины. С каждым пересказом рыба становится длиннее, сейчас она уже с лодку.'; },
    (c) => { const a = c.one(), b = c.one(); if (!b) return null; bond(a, b, -.4); emo(a, 'cry'); return a.name + ' ' + g(a, 'попросил', 'попросила') + ' подстричь. Стригли: ' + b.name + '. Теперь ' + a.name + ' не снимает шапку даже дома.'; },
    (c) => { const k = c.kid(); if (!k) return null; know(3); emo(k, 'ask'); return g(k, 'Малыш ', 'Малышка ') + k.name + ' спросил' + g(k, '', 'а') + ', почему небо не падает. Взрослые думают до сих пор, а заодно придумали пару полезных вещей.'; },
    (c) => { const a = c.tr('brave') || c.one(); if (!a) return null; add(c.s, 'food', 3); bruise(a, 8); emo(a, 'shake'); return a.name + ' ' + g(a, 'полез', 'полезла') + ' за диким мёдом. Мёд добыт, лицо распухло, пчёлы довольны собой.'; },
    (c) => { if ((c.s.food || 0) < 3) return null; const a = c.one(); if (!a) return null; add(c.s, 'food', -2); cure(a, 10); emo(a, 'meat'); return 'Ночью ' + a.name + ' ' + g(a, 'ходил', 'ходила') + ' во сне и ' + g(a, 'дошёл', 'дошла') + ' до общего котла. Утром котёл был пуст, а ' + a.name + ' ничего не помнит, но очень ' + g(a, 'сыт', 'сыта') + '.'; },
    (c) => { const a = c.tr('lazy'); if (!a) return null; emo(a, 'zzz'); return a.name + ' так долго ' + g(a, 'отдыхал', 'отдыхала') + ' в тени, что тень ушла, а ' + a.name + ' остал' + g(a, 'ся', 'ась') + '.'; },
    (c) => { const a = c.tr('work'); if (!a || (c.s.wood || 0) < 2) return null; add(c.s, 'wood', -1); emo(a, 'spark'); return a.name + ' ' + g(a, 'сколотил', 'сколотила') + ' табурет, пока все обедали. Табурет кривой, но сидят на нём по очереди и с гордостью.'; },
    (c) => { const a = c.tr('jealous'); const m = a && ent(a.mate); if (!m || !alive(m)) return null; emo(a, 'angry'); emo(m, 'ask'); return a.name + ' ' + g(a, 'приревновал', 'приревновала') + ' ' + m.name + ' к пугалу на огороде. Пугало на всякий случай переодели.'; },
    (c) => { const a = c.tr('greedy'); if (!a) return null; emo(a, 'money'); return a.name + ' ' + g(a, 'нашёл', 'нашла') + ' блестящий камешек и никому его не показывает. Где он спрятан, знает уже вся деревня.'; },
    (c) => { const a = c.tr('caring'); if (!a) return null; for (const o of c.all) if (o !== a) bond(a, o, .3); emo(a, 'heart'); return a.name + ' ' + g(a, 'отдал', 'отдала') + ' свою порцию тому, кто был голоднее. Вечером соседи вернули вдвое и ещё пирог сверху.'; },
    (c) => { const a = c.tr('brave'); if (!a) return null; emo(a, 'spark'); return a.name + ' в одиночку ' + g(a, 'выгнал', 'выгнала') + ' из кладовой огромного жука. Жук ушёл медленно и с достоинством.'; },
    (c) => { const a = c.tr('timid'); if (!a) return null; emo(a, 'alert'); return a.name + ' ' + g(a, 'испугался', 'испугалась') + ' собственной тени и весь день ' + g(a, 'ходил', 'ходила') + ' так, чтобы солнце светило в лицо.'; },
    (c) => { const a = c.tr('curious'); if (!a) return null; bruise(a, 4); know(2); emo(a, 'ask'); return a.name + ' ' + g(a, 'попробовал', 'попробовала') + ' на вкус странный гриб и полдня ' + g(a, 'разговаривал', 'разговаривала') + ' с деревьями. Деревья молчали, но ' + a.name + ' уверяет, что одно подмигнуло.'; },
    (c) => { const a = c.tr('gloom'), k = c.kid(); if (!a || !k) return null; bond(a, k, 1); emo(a, 'heart'); return a.name + ' весь день ' + g(a, 'ворчал', 'ворчала') + ', пока ' + g(k, 'малыш ', 'малышка ') + k.name + ' не ' + g(k, 'показал', 'показала') + ' жука, похожего на главу. Ворчать дальше стало неловко.'; },
    (c) => { const a = c.tr('cheer'), b = c.one(); if (!a || !b) return null; for (const o of c.all) emo(o, 'heart', 90); return a.name + ' ' + g(a, 'рассказал', 'рассказала') + ' шутку, и смеялась вся деревня. Через час дошло и до ' + (b.fem ? 'неё' : 'него') + ': ' + b.name + ' смеётся до сих пор.'; },
    (c) => { const a = c.tr('romantic'); if (!a) return null; emo(a, 'heart'); return a.name + ' весь вечер ' + g(a, 'смотрел', 'смотрела') + ' на звёзды и ' + g(a, 'вздыхал', 'вздыхала') + '. Звёзды пока не ответили.'; },
    (c) => { const k = c.kid(); if (!k) return null; emo(k, 'spark'); return g(k, 'Малыш ', 'Малышка ') + k.name + ' пропал' + g(k, '', 'а') + ' на полдня. ' + g(k, 'Нашёлся', 'Нашлась') + ' на верхушке дерева: «Смотрел' + g(k, '', 'а') + ', где кончается мир». Мир кончается за холмом.'; },
    (c) => { const d = typeof Fauna !== 'undefined' && Fauna.list.find((q) => q.k === 'dog' && !q.dead && c.all.some((e) => Math.abs(e.x - q.x) < 60)); const a = c.one(); if (!d || !a || (c.s.food || 0) < 1) return null; add(c.s, 'food', -1); emo(a, 'angry'); return 'Пёс утащил обед. ' + a.name + ' ' + g(a, 'гонялся', 'гонялась') + ' за ним через всю деревню, а пёс решил, что это лучшая игра на свете.'; },
    (c) => { if (eraI() < 1) return null; const a = c.one(); if (!a) return null; emo(a, 'ask'); return a.name + ': ветер унёс сохнущую рубаху. Её видели над лесом, она выглядела счастливой.'; },
    (c) => { const a = c.pr('builder') || c.pr('mason'); if (!a) return null; emo(a, 'ask'); return a.name + ' ' + g(a, 'достроил', 'достроила') + ' стену и, кажется, ' + g(a, 'замуровал', 'замуровала') + ' в ней свой молоток. Стену решили не трогать: она теперь с характером.'; },
    (c) => { const d = c.pr('doctor'), a = c.one(); if (!d || !a) return null; cure(a, 8); bond(a, d, .6); emo(a, 'cry'); return d.name + ' ' + g(d, 'вытащил', 'вытащила') + ' занозу. ' + a.name + ' ' + g(a, 'кричал', 'кричала') + ' так, будто это было копьё, а потом ' + g(a, 'принёс', 'принесла') + ' лекарю гостинец.'; },
    (c) => { if (eraI() < 1) return null; const a = c.pr('farmer') || c.one(); if (!a) return null; add(c.s, 'food', 3); emo(a, 'spark'); return a.name + ' ' + g(a, 'вырастил', 'вырастила') + ' репу размером с голову. Её носили показывать по всем домам, а потом съели всей деревней.'; },
    (c) => { const a = c.one(); if (!a) return null; emo(a, 'down'); return a.name + ' весь день ' + g(a, 'выслеживал', 'выслеживала') + ' зайца. Заяц весь день выслеживал охотника. Разошлись ничьей.'; },
    (c) => { const a = c.one(); if (!a) return null; add(c.s, 'stone', 1); know(2); emo(a, 'spark'); return a.name + ' ' + g(a, 'откопал', 'откопала') + ' в земле старый кремнёвый нож. Нож лучше нового, и никто не знает, чей он.'; },
    (c) => { const a = c.one(); if (!a) return null; for (const o of c.all) if (o !== a) emo(o, 'alert', 100); emo(a, 'talk'); return 'У костра ' + a.name + ' ' + g(a, 'рассказал', 'рассказала') + ' страшную историю про Безголового Барсука. Ночью никто не спал, а утром все делали вид, что выспались.'; },
    (c) => { const o = socs.find((q) => q !== c.s && !q.barb && members(q).length); if (!o) return null; return '«' + c.s.name + '» и «' + o.name + '» поспорили, чей это куст малины. Пока спорили, малину съели птицы. Мир восстановлен: спорить больше не о чем.'; },
    (c) => { const k = c.kid(); if (!k) return null; const w = pk(['тюпка', 'бракозябра', 'шмуль', 'кукарямба', 'пыхтелка', 'жмяк', 'фуфлик']); know(1); emo(k, 'talk'); return g(k, 'Малыш ', 'Малышка ') + k.name + ' ' + g(k, 'придумал', 'придумала') + ' слово «' + w + '». Теперь так говорит вся деревня, хотя никто не знает, что оно значит.'; },
    (c) => { const L = c.lead(); if (!L) return null; emo(L, 'down'); return 'Глава ' + L.name + ' ' + g(L, 'споткнулся', 'споткнулась') + ' прямо на собрании. Решили, что это знак, и собрание перенесли на завтра.'; },
    (c) => { const a = c.tr('cheer') || c.one(); if (!a || (c.s.food || 0) < 2) return null; add(c.s, 'food', -1); for (const o of c.all) { emo(o, 'heart', 120); cure(o, 3); } return a.name + ' ' + g(a, 'объявил', 'объявила') + ' сегодня Днём Хорошего Настроения. Работали мало, смеялись много, и все отлично выспались.'; },
    (c) => { const a = c.one(); if (!a) return null; add(c.s, 'food', 2); emo(a, 'spark'); return 'Над деревней встала двойная радуга. ' + a.name + ' ' + g(a, 'пытался', 'пыталась') + ' дойти до её края. Не ' + g(a, 'дошёл', 'дошла') + ', зато ' + g(a, 'набрал', 'набрала') + ' грибов.'; },
    (c) => { const a = c.one(), b = c.one(); if (!b || (c.s.food || 0) < 3) return null; add(c.s, 'food', -2); emo(a, 'meat'); bond(a, b, .4); return a.name + ' ' + g(a, 'поспорил', 'поспорила') + ', что съест десять лепёшек. Свидетель спора: ' + b.name + '. Съедено семь, но вид у ' + (a.fem ? 'неё' : 'него') + ' победный.'; },
    (c) => { const a = c.one(); if (!a) return null; emo(a, 'talk'); return a.name + ' весь день ' + g(a, 'разговаривал', 'разговаривала') + ' с эхом в пещере. Говорит, лучший собеседник: ни разу не перебило и со всем согласилось.'; },
    (c) => { const a = c.one(), b = c.one(); if (!b) return null; bond(a, b, 1); emo(a, 'heart'); emo(b, 'heart'); return a.name + ' и ' + b.name + ' вместе тащили бревно и застряли в дверях. Пока выбирались, стали лучшими друзьями.'; },
    (c) => { const a = c.pr('lumber') || c.one(); if (!a) return null; add(c.s, 'wood', 3); emo(a, 'spark'); return a.name + ' ' + g(a, 'нашёл', 'нашла') + ' в лесу сухое дерево, поваленное бурей. Дров хватит надолго, а ещё там жила сова, и она очень недовольна.'; },
    (c) => { const a = c.one(); if (!a) return null; bruise(a, 3); emo(a, 'shake'); return a.name + ' ' + g(a, 'наступил', 'наступила') + ' на грабли. Потом ещё раз, «чтобы проверить». Грабли работают.'; },
    (c) => { const a = c.old(), k = c.kid(); if (!a || !k) return null; bond(a, k, 1); know(2); emo(a, 'heart'); emo(k, 'spark'); return a.name + ' ' + g(a, 'научил', 'научила') + ' ребёнка свистеть в травинку. Теперь ' + k.name + ' свистит с утра до ночи, а ' + a.name + ' делает вид, что ни при чём.'; },
    (c) => { const a = c.pr('scholar') || c.tr('curious'); if (!a) return null; know(4); emo(a, 'spark'); return a.name + ' всю ночь ' + g(a, 'считал', 'считала') + ' звёзды. Сбил' + g(a, 'ся', 'ась') + ' на тысяче, начал' + g(a, '', 'а') + ' заново и под утро ' + g(a, 'понял', 'поняла') + ', как по ним искать дорогу.'; },
    (c) => { const a = c.one(); if (!a || (c.s.stone || 0) < 1) return null; emo(a, 'angry'); return a.name + ' ' + g(a, 'уронил', 'уронила') + ' камень себе на ногу и ' + g(a, 'придумал', 'придумала') + ' три новых слова. Дети запомнили все три.'; },
    (c) => { const a = c.one(), b = c.one(); if (!b) return null; emo(a, 'ask'); emo(b, 'ask'); return a.name + ' и ' + b.name + ' весь день искали друг друга по деревне, ходя по одному и тому же кругу в разные стороны.'; },
    (c) => { if (!(typeof Sky !== 'undefined' && Sky.Y && Sky.Y.season === 3)) return null; const a = c.one(); if (!a) return null; emo(a, 'spark'); return a.name + ' ' + g(a, 'слепил', 'слепила') + ' снеговика, похожего на главу. Сходство заметили все, кроме самого главы.'; },
    (c) => { if (!(typeof Sky !== 'undefined' && Sky.Y && Sky.Y.season === 1)) return null; const a = c.one(); if (!a) return null; cure(a, 6); emo(a, 'heart'); return 'Жара. ' + a.name + ' весь день ' + g(a, 'просидел', 'просидела') + ' в ручье и ' + g(a, 'вышел', 'вышла') + ' только к ужину, сморщенн' + g(a, 'ый', 'ая') + ' и счастлив' + g(a, 'ый', 'ая') + '.'; },
  ];
  function taleStep() {
    if (!story.tale) { story.tale = S.frame + dayF() * (.35 + Math.random() * .3); return; }
    if (S.frame < story.tale) return;
    story.tale = S.frame + dayF() * (.5 + Math.random() * .6);
    const c = taleCtx(); if (!c) return;
    const tl = story.tl || (story.tl = []);
    for (let n = 0; n < 8; n++) {
      const i = (Math.random() * TALES.length) | 0; if (tl.includes(i)) continue;
      let t = null; try { t = TALES[i](c); } catch (er) { t = null; }
      if (!t) continue;
      tl.push(i); if (tl.length > 14) tl.shift();
      const who = c.all.find((e) => t.indexOf(e.name) >= 0);
      note(t, c.s, true, who ? { id: who.id } : null); return;
    }
  }
  function storyStep() {
    if (S.drought && typeof Sky !== 'undefined' && Sky.day >= S.drought) { S.drought = 0; note('Засуха кончилась', null); }
    if (S.drought && S.weather > 0) S.weather = 0;
    if (!socs.some((s) => !s.barb && members(s).length)) return;
    if (S.frame % 600 === 30) records();
    taleStep();
    if (!story.next) { story.next = S.frame + dayF() * .8; return; }
    if (S.frame < story.next) return;
    const pool = Object.entries(EVENTS).filter(([, ev]) => (!story.bad || ev.good) && ev.w() > 0); let tot = 0; for (const [, ev] of pool) tot += ev.w();
    let r = Math.random() * tot; for (const [, ev] of pool) { r -= ev.w(); if (r <= 0) { if (ev.run()) { story.bad = !ev.good; story.next = S.frame + dayF() * (1 + Math.random() * 1.5); } else story.next = S.frame + dayF() * .2; return; } }
    story.next = S.frame + dayF() * .3;
  }
  /* караван: дошёл и наторговал — уходит за край; ушедших убирает летописец */
  function caravanArrived(e) { const s = byId(e.caravan.soc); if (!s) return; s.food = (s.food || 0) + 12; s.wood = (s.wood || 0) + 6; s.stone = (s.stone || 0) + 4; note('Караван торгует в «' + s.name + '»: еда +12, дерево +6, камень +4', s, false, { id: e.id }); }

  /* раскол после проигранного схода (drama.js): группа уходит, если есть куда — свой дом */
  function secede(s, group) { const hs = houseFor(group); if (!hs) return false; found(group, s, hs); return true; }
  function clear() { socs.length = 0; log.length = 0; nameK = 0; story = { next: 0, bad: false, rec: {} }; if (typeof Drama !== 'undefined') Drama.clear(); Houses.clear(); if (typeof Works !== 'undefined') Works.clear(); }
  /* ---------- отношения между обществами и войны ----------
     Отношение (−10..10) тянется к средней симпатии их жителей друг к другу (×1,5), тесное соседство давит (−0,25 за проверку,
     иногда спор из-за земли), браки между обществами мирят. Ниже −6 — может начаться война; после потерь или со временем — мир. */
  const relOf = (a, b) => a.rel[b.id] || 0;
  function setRel(a, b, v) { v = Math.max(-10, Math.min(10, v)); a.rel[b.id] = v; b.rel[a.id] = v; }
  function incident(sa, sb, k) { const a = byId(sa), b = byId(sb); if (a && b && a !== b) setRel(a, b, relOf(a, b) - k); }
  function diplomacy() {
    for (let i = 0; i < socs.length; i++) for (let j = i + 1; j < socs.length; j++) {
      const a = socs[i], b = socs[j], ma = members(a), mb = members(b); if (!ma.length || !mb.length) continue;
      if (a.barb && b.barb) continue;   /* банды друг друга не трогают */
      if (a.barb || b.barb) { raid(a.barb ? a : b, a.barb ? b : a, a.barb ? ma : mb, a.barb ? mb : ma); continue; }
      let sum = 0, n = 0, wed = 0;
      for (const e of ma) for (const o of mb) { sum += e.rel[o.id] || 0; n++; if (e.mate === o.id) wed++; }
      const avg = n ? sum / n : 0, close = Math.abs(center(a) - center(b)) < 90 && ma.length >= 4 && mb.length >= 4;
      let r = relOf(a, b); r += (avg * 1.5 - r) * .05 + wed * .05 - (close && r < 4 ? .25 : 0);   /* друзьям теснота не мешает */
      if (close && r < 4 && rf() < .01) { r -= 1; note('Спор из-за земли между «' + a.name + '» и «' + b.name + '»', a); }
      setRel(a, b, r);
      /* долгая крепкая дружба соседей (отношение ≥ 6 около минуты, без войны) — общества сливаются в одно */
      if (!a.war[b.id] && r >= 6 && Math.abs(center(a) - center(b)) < 200) { const mt = a.mergeT || (a.mergeT = {}); mt[b.id] = (mt[b.id] || 0) + 1; if (mt[b.id] > 40 && rf() < .08) { merge(a, b, ma, mb); return; } }
      else if (a.mergeT) a.mergeT[b.id] = 0;
      /* редкий путь к объединению — переворот: жители недовольны своим главой (неприязнь или подавленность),
         а главу соседей уважают заметно больше — свергают своего и переходят к соседям */
      if (!a.war[b.id] && r >= 1 && Math.abs(center(a) - center(b)) < 260) for (const [x, y, mx] of [[a, b, ma], [b, a, mb]]) {
        const Lx = ent(x.leader), Ly = ent(y.leader); if (!Lx || !Ly || mx.length < 2) continue;
        const ad = mx.filter((e) => e.age >= 16 && e !== Lx); if (!ad.length) continue;
        const avg = (f) => ad.reduce((t, e) => t + f(e), 0) / ad.length, own = avg((e) => e.rel[Lx.id] || 0), other = avg((e) => e.rel[Ly.id] || 0), mood = avg((e) => e.mood || 0);
        if ((own < 0 || mood < -2) && other > own + 2 && rf() < .004) {
          note('Переворот! Жители «' + x.name + '» свергли главу ' + Lx.name + ' и присоединились к «' + y.name + '»', y, true);
          Life.emote(Lx, 'broken', 200); for (const e of ad) e.rel[Lx.id] = (e.rel[Lx.id] || 0) - 1;
          mergeInto(x, y, true); return;
        }
      }
      const adults = (m) => m.filter((e) => e.age >= 16 && e.age < 62).length;
      if (!a.war[b.id]) {
        if (r < -5 && adults(ma) >= 3 && adults(mb) >= 3 && rf() < .15) {
          a.war[b.id] = b.war[a.id] = true; a.warT[b.id] = b.warT[a.id] = 0; a.lost = b.lost = 0; a.lossSeen = 0; a.lossAt = 0;
          (a.warAt || (a.warAt = {}))[b.id] = (b.warAt || (b.warAt = {}))[a.id] = S.frame; (a.warN || (a.warN = {}))[b.id] = adults(ma); (b.warN || (b.warN = {}))[a.id] = adults(mb);   /* сбор войска и сколько было бойцов */
          const [agg, def] = rf() < .5 ? [a, b] : [b, a];
          note('Война! «' + agg.name + '» напало на «' + def.name + '»', agg, true);
          for (const e of ma.concat(mb)) Life.emote(e, 'alert', 160);
        }
      } else {
        a.warT[b.id]++; b.warT[a.id] = a.warT[b.id];
        const loss = a.lost + b.lost;
        const na = (a.warN && a.warN[b.id]) || 3, nb = (b.warN && b.warN[a.id]) || 3, beatA = a.lost >= Math.max(2, na * .35), beatB = b.lost >= Math.max(2, nb * .35);
        if (loss !== a.lossSeen) { a.lossSeen = loss; a.lossAt = a.warT[b.id]; }   /* затишье: давно никто не погиб — договариваются */
        const calm = a.warT[b.id] - (a.lossAt || 0) > 70;
        if (beatA || beatB || (calm && rf() < .15) || (a.warT[b.id] > 260 && rf() < .05) || !adults(ma) || !adults(mb)) {
          a.war[b.id] = b.war[a.id] = false; setRel(a, b, -2);
          const los = beatA && !beatB ? a : beatB && !beatA ? b : a.lost > b.lost ? a : b.lost > a.lost ? b : null, win = los === a ? b : los === b ? a : null;
          if (los && win) { const f = Math.round((los.food || 0) * .3), w = Math.round((los.wood || 0) * .3); los.food = (los.food || 0) - f; win.food = (win.food || 0) + f; los.wood = (los.wood || 0) - w; win.wood = (win.wood || 0) + w; note('«' + los.name + '» сдалось — мир. Дань «' + win.name + '»: еда ' + f + ', дерево ' + w + (loss ? '. Павших: ' + loss : ''), win, true); }
          else note('Мир между «' + a.name + '» и «' + b.name + '»' + (loss ? ' (павших: ' + loss + ')' : ''), a, true);
          for (const e of ma.concat(mb)) Life.emote(e, 'note', 140);
        }
      }
    }
  }
  /* слияние: меньшее общество вливается в большее — жители, дома (со знамёнами), шахты, причалы, громоотводы, огороды, все запасы */
  function merge(a, b, ma, mb) { const big = ma.length >= mb.length ? a : b; mergeInto(big === a ? b : a, big); }
  function mergeInto(small, big, coup) {
    for (const e of S.ents) if (e.soc === small.id) e.soc = big.id;
    for (const h of Houses.list) if (h.soc === small.id) { h.soc = big.id; h.ver++; }
    if (typeof Works !== 'undefined') for (const L of [Works.mines, Works.docks, Works.bridges, Works.rods, Works.gardens]) for (const o of L) if (o.soc === small.id) o.soc = big.id;
    for (const k of ['bank', 'wood', 'stone', 'food', 'water']) big[k] = (big[k] || 0) + (small[k] || 0);
    big.dev = big.dev || small.dev;
    socs.splice(socs.indexOf(small), 1);
    for (const o of socs) { for (const k of ['rel', 'war', 'warT', 'warAt', 'warN', 'mergeT']) if (o[k]) delete o[k][small.id]; }
    const L = elect(big);
    if (!coup) note('Союз! «' + small.name + '» и «' + big.name + '» объединились в одно общество «' + big.name + '»' + (L ? '. Глава — ' + L.name : ''), big, true);
    for (const e of members(big)) Life.emote(e, 'heart', 160);
  }
  /* защита от налёта: все просыпаются; если у защитников или у дружественных соседей (отношение ≥ 4, рядом) есть оружие —
     соседи приходят на помощь (вступают в войну с бандой). Раздавать всем подручное оружие пробовали — стало хуже:
     вооружённые бросаются на банду издалека поодиночке */
  function rally(band, v) {
    const friends = socs.filter((f) => f !== v && !f.barb && relOf(f, v) >= 4 && !f.war[band.id] && members(f).length && Math.abs(center(f) - center(v)) < 320);
    const armed = [v].concat(friends).some((s) => members(s).some((e) => e.weapon && e.age >= 16 && e.age < 62));
    const side = armed ? [v].concat(friends) : [v];   /* соседи приходят, только если у защитников есть настоящее оружие */
    for (const s of side) {
      for (const e of members(s)) {
        if (e.sleep) { e.sleep = 0; e.task = null; e.tt = 0; }
      }
      if (s !== v) { declareWar(band, s); note('«' + s.name + '» идёт на помощь «' + v.name + '» против «' + band.name + '»', s, true); }
    }
    note('«' + v.name + '» поднимается на защиту', v);
  }
  /* налёт: банда всегда враждебна; если сейчас ни с кем не воюет и передышка кончилась — нападает на ближайшую деревню.
     Мир — как в обычной войне (потери, затишье, долгий срок); сдавшаяся деревня отдаёт банде и часть казны */
  function raid(band, v, mb, mv) {
    setRel(band, v, -8);
    const fighters = mb.filter((e) => e.age >= 16 && e.age < 62 && !e.dying).length;
    if (!band.war[v.id]) {
      if (Object.values(band.war).some(Boolean) || !fighters || S.frame < (band.raidAt || 0)) return;
      const near = socs.filter((o) => !o.barb && members(o).length).sort((p, q) => Math.abs(center(p) - center(band)) - Math.abs(center(q) - center(band)))[0];
      if (near !== v || rf() > .35) return;
      band.war[v.id] = v.war[band.id] = true; band.warT[v.id] = v.warT[band.id] = 0; band.lost = v.lost = 0; band.lossSeen = 0; band.lossAt = 0; if (band.robbed) band.robbed[v.id] = 0;
      (band.warAt || (band.warAt = {}))[v.id] = (v.warAt || (v.warAt = {}))[band.id] = S.frame; (band.warN || (band.warN = {}))[v.id] = fighters; (v.warN || (v.warN = {}))[band.id] = Math.max(1, mv.filter((e) => e.age >= 16 && e.age < 62).length);
      note('Налёт! «' + band.name + '» напала на «' + v.name + '»', v, true);
      for (const e of mb.concat(mv)) Life.emote(e, 'alert', 160);
      rally(band, v);
      return;
    }
    band.warT[v.id]++; v.warT[band.id] = band.warT[v.id];
    const loss = band.lost + v.lost; if (loss !== band.lossSeen) { band.lossSeen = loss; band.lossAt = band.warT[v.id]; }
    const nb = (band.warN && band.warN[v.id]) || 2, nv = (v.warN && v.warN[band.id]) || 2;
    const bandBeat = band.lost >= Math.max(1, nb * .5) || !fighters, vBeat = v.lost >= Math.max(2, nv * .35) || !mv.some((e) => e.age >= 16 && e.age < 62);
    const calm = band.warT[v.id] - (band.lossAt || 0) > 90;
    if (!(bandBeat || vBeat || (calm && rf() < .12) || (band.warT[v.id] > 220 && rf() < .06))) return;
    band.war[v.id] = v.war[band.id] = false; band.raidAt = S.frame + 2400 + rr(2400);   /* передышка ~40–80 с, потом новый налёт */
    if (vBeat && !bandBeat) {
      const f = Math.round((v.food || 0) * .4), w = Math.round((v.wood || 0) * .4), c = Math.round((v.bank || 0) * .5);
      v.food -= f; v.wood -= w; v.bank -= c; band.food += f; band.wood += w; band.bank += c;
      note('«' + v.name + '» откупилось от налётчиков: «' + band.name + '» уносит еду ' + f + ', дерево ' + w + ', монеты ' + c, v, true);
    } else if (bandBeat) note('«' + v.name + '» отбилось от налёта: «' + band.name + '» отступает', v, true);
    else note('«' + band.name + '» ушла от «' + v.name + '» с награбленным', v, true);
    for (const e of mb.concat(mv)) Life.emote(e, 'note', 140);
  }
  /* отношения по воле игрока (кнопка в «Обществах»): союз, дружба, нейтралитет, напряжённость, война или мир.
     Жители двух обществ тоже меняют отношение друг к другу — иначе общее мнение быстро вернёт старое */
  function declareWar(a, b) {
    const adults = (m) => m.filter((e) => e.age >= 16 && e.age < 62).length;
    a.war[b.id] = b.war[a.id] = true; a.warT[b.id] = b.warT[a.id] = 0; a.lost = b.lost = 0; a.lossSeen = 0; a.lossAt = 0;
    (a.warAt || (a.warAt = {}))[b.id] = (b.warAt || (b.warAt = {}))[a.id] = S.frame; (a.warN || (a.warN = {}))[b.id] = Math.max(1, adults(members(a))); (b.warN || (b.warN = {}))[a.id] = Math.max(1, adults(members(b)));
    for (const e of members(a).concat(members(b))) Life.emote(e, 'alert', 160);
  }
  function setRelation(aId, bId, mode) {
    const a = byId(aId), b = byId(bId); if (!a || !b || a === b) return;
    const ma = members(a), mb = members(b), barb = a.barb || b.barb;
    const shift = { ally: 3, friend: 1.5, tense: -2 }[mode];
    if (!barb) for (const e of ma) for (const o of mb) { const f = (v) => mode === 'neutral' ? v * .5 : Math.max(-8, Math.min(8, v + shift)); if (shift != null || mode === 'neutral') { e.rel[o.id] = f(e.rel[o.id] || 0); o.rel[e.id] = f(o.rel[e.id] || 0); } }
    if (mode === 'war') { if (!a.war[b.id]) { declareWar(a, b); if (!barb) setRel(a, b, Math.min(relOf(a, b), -6)); note('Война! «' + a.name + '» и «' + b.name + '» — по воле небес', a, true); } return; }
    if (a.war[b.id]) { a.war[b.id] = b.war[a.id] = false; for (const e of ma.concat(mb)) Life.emote(e, 'note', 140); }
    if (barb) { const band = a.barb ? a : b; band.raidAt = S.frame + 3600; note('Мир с «' + band.name + '»: налётчики уходят', a.barb ? b : a, true); return; }
    const v = { ally: 8, friend: 4, neutral: 0, tense: -4, peace: -1 }[mode]; if (v == null) return;
    setRel(a, b, v); if (a.mergeT) a.mergeT[b.id] = 0; if (b.mergeT) b.mergeT[a.id] = 0;
    note('«' + a.name + '» и «' + b.name + '»: ' + ({ ally: 'теперь союзники', friend: 'теперь дружат', neutral: 'держат нейтралитет', tense: 'в напряжении', peace: 'заключили мир' })[mode], a, true);
  }
  /* кто-то пал в бою */
  function onSlain(k, v) {
    const sv = byId(v.soc), sk = byId(k.soc);
    if (sv) sv.lost++;
    if (sk && sv && sk !== sv) setRel(sk, sv, relOf(sk, sv) - 2);
    for (const { o } of Life.family(v)) if (o !== k && alive(o)) o.rel[k.id] = -8;   /* вдова тоже: её ссылку на супруга смерть уже стёрла */
    if (typeof Drama !== 'undefined') Drama.slain(k, v);   /* родня запомнит убийцу */
    note(v.name + (v.fem ? ' пала' : ' пал') + ' в бою — ' + k.name + (sk && sv && sk !== sv ? ' («' + sk.name + '»)' : ''), sv, true);
  }
  function relSocLabel(v, war) { if (war) return 'Война'; if (v >= 5) return 'Союзники'; if (v >= 2) return 'Дружат'; if (v > -3) return 'Нейтрально'; if (v > -6) return 'Напряжённо'; return 'Враждуют'; }
  /* как зовут отношения a к b */
  function relLabel(a, b) {
    const r = a.rel[b.id] || 0;
    if (a.mate === b.id) return a.mst === 2 ? (a.fem ? 'Муж' : 'Жена') : 'Пара';
    if (a.par === b.id) return b.fem ? 'Мама' : 'Папа';
    if (b.par === a.id) return b.fem ? 'Дочь' : 'Сын';
    if (a.par != null && a.par === b.par) return b.fem ? 'Сестра' : 'Брат';
    if (r <= -3) return 'Враг'; if (r < 0) return 'Неприязнь'; if (r >= 6) return 'Лучший друг'; if (r >= 2) return 'Друг'; if (r > 0) return 'Знакомый';
    return 'Не знакомы';
  }
  function exportState() { return { socs, log, nextId, nameK, bandK, festWas, story }; }
  function importState(d) { story = d.story || { next: 0, bad: false, rec: {} }; if (!story.rec) story.rec = {}; socs.length = 0; log.length = 0; for (const s of d.socs || []) socs.push(s); for (const l of d.log || []) log.push(l); nextId = d.nextId || 1; nameK = d.nameK || 0; bandK = d.bandK || 0; festWas = d.festWas || 0; }
  /* под землю (шахты) — не в каменном веке: в кампании с «Древнего мира», в песочнице — когда община выросла из шалашей */
  const deepOK = (sc) => typeof Era !== 'undefined' && Era.on ? Era.idx > 0 : eraT(sc) > 0;
  return { secede, declareWar, deepOK, caravanArrived, exportState, importState, setRelation, dayStr, step, clear, earn, give, pay, place, site, homeOf, members, byId, socs, log, PROF, relLabel, center, note, onSlain, incident, relSocLabel, set onNote(f) { onNote = f; } };
})();
