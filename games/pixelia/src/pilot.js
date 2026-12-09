/* Пульт: игрок управляет одним жителем в «Прохождении» и песочнице (в «Убежище» — свой пульт в shelter.js).
   Ходит стрелками, прыгает, копает и рубит перед собой; с другими людьми — разговор, шутка, подарок, объятия,
   признание, предложение, ребёнок, ссора, драка, позвать в своё общество; сам — основать общество, лечь спать.
   Всё через те же механизмы, что у остальных жителей: отношения e.rel, пары e.mate/e.mst, беременность e.preg (life.js),
   бой Combat.start, общества Town.secede. Life.think отдаёт сюда ход жителя под управлением (после боя и беременности). */
const Pilot = (() => {
  let S = null, id = null, nm = '', pend = null;   /* nm: в новом мире номера жителей начинаются заново — сверяем и имя */
  const inp = { l: 0, r: 0, u: 0, d: 0, a: 0 };
  const alive = (o) => o && !o.dying && !o.z && !o.npc;
  const gn = (e, m, f) => (e.fem ? f : m);
  const relOf = (a, b) => (a.rel && a.rel[b.id]) || 0;
  const rel = (a, b, d) => { a.rel = a.rel || {}; b.rel = b.rel || {}; a.rel[b.id] = Math.max(-8, Math.min(8, relOf(a, b) + d)); b.rel[a.id] = Math.max(-8, Math.min(8, relOf(b, a) + d)); };
  const note = (t, e, big) => { if (typeof Town !== 'undefined') Town.note(t, Town.byId(e.soc), big); };
  const leader = (o) => { const s = o.soc != null && typeof Town !== 'undefined' ? Town.byId(o.soc) : null; return !!(s && s.leader === o.id); };
  /* второй участник отвлекается: встаёт лицом к игроку, на время — то же дело */
  function hold(p, e, txt, t) { p.task = null; p.tt = 0; p.goal = null; p.phase = null; p.fin = null; p.sleep = 0; p.idle = 1; p.dir = e.x > p.x ? 1 : -1; p.stun = Math.max(p.stun || 0, t || 60); p.txt = txt; }

  function on() { return id != null; }
  function take(e, sim) {
    if (sim) S = sim; const o = id != null && Life.byId(id); if (o) { o.ctl = 0; o.txt = 'Осматривается'; }
    id = e ? e.id : null; nm = e ? e.name : ''; pend = null; for (const k in inp) inp[k] = 0; if (S) S.ctl = id;
    if (e) { e.ctl = 1; e.task = null; e.tt = 0; e.goal = null; e.phase = null; e.fin = null; e.sleep = 0; e.txt = 'Под управлением'; }
  }
  function who() { const e = id != null ? Life.byId(id) : null; return e && e.name === nm ? e : null; }

  /* ход жителя под управлением (Life.think); false — отпустить в обычную жизнь */
  function think(e, sim) {
    S = sim; if (e.id !== id || e.name !== nm) { e.ctl = 0; return false; }
    e.task = null; e.tt = 9; e.phase = null; e.fin = null; e.nav = null;
    if (inp.l || inp.r || inp.u) { e.sleep = 0; pend = null; }
    if (e.sleep) { e.idle = 1; e.goal = null; e.txt = 'Спит'; return true; }
    if (pend) {
      const p = Life.byId(pend.id);
      if (!alive(p)) pend = null;
      else {
        const dx = p.x - e.x;
        if (Math.abs(dx) < 3.2 && Math.abs(p.y - e.y) < 10) { const k = pend.k; pend = null; e.idle = 1; e.goal = null; e.dir = dx > 0 ? 1 : -1; run(k, e, p); }
        else { e.goal = p.x; e.dir = dx > 0 ? 1 : -1; e.idle = 0; e.txt = 'Идёт к ' + Life.snm(p); }
        return true;
      }
    }
    e.goal = null; e.idle = inp.l || inp.r ? 0 : 1; if (inp.l) e.dir = -1; else if (inp.r) e.dir = 1;
    if (inp.u) { e.jump = true; inp.u = 0; }
    if (inp.d && (S.frame + e.id) % 8 === 0) dig(e);
    if (!(e.saidT > 0)) e.txt = 'Под управлением'; else e.saidT--;
    return true;
  }
  const say = (e, t) => { e.txt = t; e.saidT = 150; };

  /* копает и рубит перед собой: дерево — в запас общества, камень тоже; землю просто вынимает */
  function dig(e) {
    const A = S.A, W = S.W, x = Math.floor(e.x + e.dir * 1.4), y0 = Math.round(e.y); let n = 0;
    for (let y = y0 + 1; y > y0 - 12 && n < 2; y--) {
      if (x < 2 || x > W - 3 || y < 2 || y > S.H - 3) break; const i = y * W + x, t = A.type[i];
      if (t === E.AIR || KIND[t] === K.GAS || KIND[t] === K.LIQUID || t === E.WALL || t === E.SKY) continue;
      if (y === y0 + 1 && !(inp.d && Math.abs(e.x - x - .5) < 1)) continue;   /* под ногами — только если копает прямо вниз */
      const s = e.soc != null && typeof Town !== 'undefined' ? Town.byId(e.soc) : null;
      if (s) { if (t === E.WOOD) s.wood = (s.wood || 0) + .25; else if (t === E.STONE) s.stone = (s.stone || 0) + .25; }
      S.put(i, E.AIR); n++;
    }
    if (n) { e.act = 'dig'; e.at = 10; if (S.sfx && Math.random() < .3) S.sfx('crack', .2); }
  }

  /* что можно сделать с человеком p: [ключ, название, пояснение, можно ли] */
  function acts(e, p) {
    const ad = (o) => o.age >= 16, wed = (o) => o.age >= 18, mates = e.mate === p.id, r = relOf(p, e);
    const mom = e.fem ? e : p, free = (o) => o.mate == null || !alive(Life.byId(o.mate));
    const L = [
      ['talk', 'Поговорить', 'отношения теплеют', true],
      ['joke', 'Пошутить', r < 0 ? 'может обидеться' : 'вместе смеются', true],
      ['gift', 'Подарить монету', 'монет: ' + (e.money | 0), (e.money | 0) > 0],
      ['hug', 'Обнять', r >= 1 ? 'друзья обнимаются' : 'нужно сначала подружиться', r >= 1],
    ];
    if (wed(e) && wed(p) && e.fem !== p.fem && !mates) L.push(['love', 'Признаться в любви', !free(e) || !free(p) ? 'кто-то из вас уже в паре' : r >= 2 ? 'похоже, взаимно' : 'может отказать — сначала подружитесь', free(e) && free(p)]);
    if (mates && e.mst === 1) L.push(['wed', 'Сделать предложение', 'свадьба', true]);
    if (mates) L.push(['baby', 'Завести ребёнка', mom.preg ? 'уже ждёт ребёнка' : mom.age > 48 ? 'поздно' : 'через время родится малыш', !mom.preg && mom.age >= 18 && mom.age <= 48]);
    L.push(['argue', 'Поссориться', mates ? 'пара может расстаться' : 'отношения портятся', true]);
    if (ad(e) && ad(p)) L.push(['fight', 'Подраться', 'на кулаках, до первой крови', true]);
    if (e.soc != null && p.soc !== e.soc && ad(p) && !leader(p)) L.push(['invite', 'Позвать в своё общество', r >= 1 ? 'скорее согласится' : 'друг согласится охотнее', true]);
    return L;
  }
  function ask(k, p) { const e = who(); if (!e || !alive(p)) return; e.sleep = 0; pend = { k, id: p.id }; }

  function run(k, e, p) {
    const E2 = Life.emote, r = relOf(p, e);
    switch (k) {
      case 'talk': rel(e, p, .6); E2(e, 'talk', 90); E2(p, 'talk', 90); hold(p, e, 'Болтает с ' + Life.snm(e), 90); say(e, 'Болтает с ' + Life.snm(p)); break;
      case 'joke': if (r < 0 && Math.random() < .5) { rel(e, p, -.4); E2(p, 'angry', 90); hold(p, e, 'Обиделся на шутку', 60); say(e, 'Шутка не зашла'); } else { rel(e, p, .5); E2(e, 'note', 90); E2(p, 'note', 90); hold(p, e, 'Смеётся', 70); say(e, 'Шутит с ' + Life.snm(p)); } break;
      case 'gift': if ((e.money | 0) > 0) { e.money--; p.money = (p.money | 0) + 1; rel(e, p, 1); E2(p, 'money', 90); E2(p, 'heart', 60); hold(p, e, 'Получил подарок', 60); say(e, 'Дарит монету'); } break;
      case 'hug': if (r >= 1) { rel(e, p, .5); e.hugT = p.hugT = 120; e.hugWith = p.id; p.hugWith = e.id; E2(e, 'heart', 100); E2(p, 'heart', 100); hold(p, e, 'Обнимается', 120); } else { E2(p, 'ask', 80); say(e, Life.snm(p) + ' отстраняется'); } break;
      case 'love': {
        const yes = Math.random() < Math.max(.08, Math.min(.92, (r + .5) / 3));
        if (yes) { e.mate = p.id; p.mate = e.id; e.mst = p.mst = 1; E2(e, 'heart', 170); E2(p, 'heart', 170); hold(p, e, 'Влюблён' + (p.fem ? 'а' : ''), 120); note(e.name + ' и ' + p.name + ' теперь вместе', e, true); }
        else { rel(e, p, -.5); E2(e, 'broken', 160); E2(p, 'ask', 80); say(e, Life.snm(p) + ' отказал' + gn(p, '', 'а')); }
        break;
      }
      case 'wed': if (e.mate === p.id) { if (Life.marry) Life.marry(e, p); else { e.mst = p.mst = 2; E2(e, 'heart', 280); E2(p, 'heart', 280); } hold(p, e, 'Женится', 160); } break;
      case 'baby': { const mom = e.fem ? e : p; if (e.mate === p.id && !mom.preg && mom.age >= 18 && mom.age <= 48) { mom.preg = 1; E2(e, 'heart', 150); E2(p, 'heart', 150); hold(p, e, 'Счастлив' + (p.fem ? 'а' : ''), 100); note(mom.name + ' ждёт ребёнка', e, false); } break; }
      case 'argue': {
        rel(e, p, -2); E2(e, 'angry', 120); E2(p, 'angry', 120); hold(p, e, 'Ссорится с ' + Life.snm(e), 120); say(e, 'Ссорится с ' + Life.snm(p));
        if (e.mate === p.id && relOf(p, e) < 0) { e.mate = p.mate = null; e.mst = p.mst = 0; E2(e, 'broken', 220); E2(p, 'broken', 220); note(e.name + ' и ' + p.name + ' расстались', e, true); }
        else if (relOf(p, e) < -4 && p.age >= 16 && Math.random() < .35 && typeof Combat !== 'undefined') { Combat.start(p, e, false); Combat.start(e, p, false); }   /* слово за слово — драка */
        break;
      }
      case 'fight': if (typeof Combat !== 'undefined') { rel(e, p, -3); Combat.start(e, p, false); Combat.start(p, e, false); } break;
      case 'invite': {
        const s = Town.byId(e.soc); if (!s) break;
        if (Math.random() < Math.max(.1, Math.min(.9, (r + .5) / 3))) { p.soc = s.id; p.home = null; rel(e, p, .5); E2(p, 'heart', 90); hold(p, e, 'Вступает в «' + s.name + '»', 80); note(p.name + ' вступил' + gn(p, '', 'а') + ' в «' + s.name + '» — позвал' + gn(e, '', 'а') + ' ' + e.name, e, true); }
        else { E2(p, 'ask', 90); say(e, Life.snm(p) + ' не хочет уходить'); }
        break;
      }
    }
  }

  /* дела без собеседника */
  function self(k) {
    const e = who(); if (!e) return '';
    if (k === 'sleep') { e.sleep = 1; e.goal = null; pend = null; return 'Ложится спать. Двинься — проснётся'; }
    if (k === 'found') {
      if (e.age < 16) return 'Рано: общество основывают взрослые';
      if (leader(e)) return 'Ты и так глава общества';
      const fr = S.ents.filter((o) => alive(o) && o !== e && o.age >= 16 && !leader(o) && Math.abs(o.x - e.x) < 70 && relOf(o, e) >= 1).sort((a, b) => relOf(b, e) - relOf(a, e)).slice(0, 5);
      const old = e.soc != null ? Town.byId(e.soc) : null;
      if (!Town.secede(old, [e].concat(fr))) return 'Негде поставить дом для общества — отойди на свободное место';
      Life.emote(e, 'spark', 160); return fr.length ? 'С тобой ушли: ' + fr.map((o) => o.name).join(', ') : 'Основал' + gn(e, '', 'а') + ' общество один' + gn(e, '', 'а') + '. Зови людей: «Позвать в своё общество»';
    }
    return '';
  }
  return { on, take, who, think, acts, ask, self, inp };
})();
