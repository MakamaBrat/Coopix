'use strict';
/* ПИКСЕЛИЯ — шахты и причалы.
   Шахта: наклонный ход-лестница, который копают каменщики (Life: shaft). Здесь — запись хода (ступени) и украшение:
   рама входа с фонарями, ворот, вагонетка с рудой на поверхности; крепёжные балки и фонари вдоль хода (на слое домов, за миром,
   поэтому видны в выкопанной пустоте). Шахту общества продолжают вглубь.
   Причал: настил из настоящих клеток дерева над водой (по нему ходят), строится пиратом по частям; сваи в воду, перила,
   якорь, бочки, буёк. На краю причала рыбачат. Картинки — из houseassets.js (HSA: mine_*, dock_*, cart*, anchor, buoy, barrels). */
const Works = (function () {
  const mines = [], docks = [], rods = [];
  /* лестницы из пещер и ям: x — колонна, y1 — низ (ноги внизу), top — до куда поднята, exitY/exitD — где и куда сходят наверху */
  /* двери-лифты из пещер, ям и шахт: пара дверей «в задней стене» мира, как между этажами домов. Внизу — x, y (где ноги),
     наверху — x2, y2. b — готовность нижней двери (0..1, пока строят), open — сколько кадров ещё открыты */
  const lifts = [];
  function newLift(x, y, x2, y2, soc) { if (lifts.length >= 16) lifts.shift(); const l = { id: nextId++, x, y, x2, y2, soc, b: 0, open: 0 }; lifts.push(l); ver++; return l; }   /* больше 16 — самая старая разбирается */
  const liftById = (id) => lifts.find((l) => l.id === id) || null;
  function removeLift(id) { const k = lifts.findIndex((l) => l.id === id); if (k >= 0) { lifts.splice(k, 1); ver++; } }
  function useLift(l) { l.open = 26; ver++; }
  /* дверь ломается: земля под ней ушла (взрыв, обвал, подкоп), её засыпало, залило водой или лавой, она горит. Раз в полсекунды */
  function liftBroken(x, y) {
    const W = S.W, A = S.A; if (x < 1 || x >= W - 1 || y < 13 || y >= S.H - 2) return 'край';
    if (!solid((y + 1) * W + x)) return 'земля ушла из-под неё';
    let fill = 0; for (let k = 0; k < 12; k++) { const i = (y - k) * W + x, t = A.type[i]; if (t === E.FIRE || A.burn[i] !== 0 || t === E.LAVA) return 'сгорела'; if (KIND[t] === K.LIQUID && k < 6) return 'её залило'; if (solid(i)) fill++; }
    return fill >= 6 ? 'её завалило' : null;
  }
  /* где двери ломались: 2 минуты там новые не ставят (не в сохранении) */
  const scars = [];
  function scar(x, y) { scars.push({ x, y, f: S.frame }); if (scars.length > 30) scars.shift(); }
  const scarNear = (x, y) => scars.some((c) => S.frame - c.f < 7200 && Math.abs(c.x - x) < 14 && Math.abs(c.y - y) < 14);
  function breakLift(l, why) {
    scar(l.x, l.y); removeLift(l.id); const W = S.W;
    for (const [x, y] of [[l.x, l.y], [l.x2, l.y2]]) { const i = y * W + x; if (x > 0 && x < W - 1 && S.A.type[i] === E.AIR && solid((y + 1) * W + x)) S.put(i, why === 'сгорела' ? E.ASH : E.WOOD); }   /* обломки двери */
    if (typeof Town !== 'undefined' && Town.note && l.b >= 1) Town.note('Дверь из подземелья сломана: ' + why, Town.byId ? Town.byId(l.soc) : null);
  }
  /* общий сундук деревни: стоит на ровной земле у середины деревни (не у стен домов). open — сколько кадров ещё открыт */
  const chests = [];
  const grnd = (i) => solid(i) && S.A.type[i] !== E.LEAF && !(S.A.type[i] === E.WOOD && S.A.aux[i] !== 0);   /* грунт, а не листва и не ствол дерева */
  const chestOK = (x, y) => x > 3 && x < S.W - 4 && grnd((y + 1) * S.W + x) && !solid(y * S.W + x) && KIND[S.A.type[y * S.W + x]] !== K.LIQUID;
  function chestSpot(cx, loose) {
    const W = S.W, hs = typeof Houses !== 'undefined' ? Houses.list : [];
    const open = (x, y) => { for (let dx = -4; dx <= 4; dx++) for (let dy = 0; dy <= 6; dy++) if (S.A.type[(y - dy) * W + x + dx] !== E.AIR) return false; return true; };   /* перед сундуком ни куста, ни травы — его видно */
    for (let k = 0; k <= 50; k++) for (const d of k ? [1, -1] : [1]) {
      const x = Math.round(cx) + d * k; if (x < 6 || x > W - 7 || hs.some((b) => x >= b.x0 - 3 && x <= b.x0 + b.w + 2)) continue;
      let g = 3; while (g < S.H - 2 && !grnd(g * W + x)) g++; const y = g - 1;
      if (y < 4 || !grnd(g * W + x - 1) || !grnd(g * W + x + 1) || solid(y * W + x - 1) || solid(y * W + x + 1) || KIND[S.A.type[y * W + x]] === K.LIQUID || (!loose && !open(x, y))) continue;
      return { x, y };
    }
    return loose ? null : chestSpot(cx, true);
  }
  function chestFor(soc, cx) {
    let c = chests.find((o) => o.soc === soc); if (c && chestOK(c.x, c.y)) return c;
    const sp = cx != null && isFinite(cx) ? chestSpot(cx) : null; if (!sp) return c && chestOK(c.x, c.y) ? c : null;
    if (c) { c.x = sp.x; c.y = sp.y; } else { c = { soc, x: sp.x, y: sp.y, open: 0 }; chests.push(c); }
    ver++; return c;
  }
  function openChest(c, side) { if (!(c.open > 0) || c.side !== side) ver++; c.open = 70; c.side = side; }
  let S = null, nextId = 1, ver = 0;
  const img = (k) => (typeof Houses !== 'undefined' && Houses.img) ? Houses.img(k) : null;
  /* ---------- шахты ---------- */
  /* опора рамы входа: у пологой штольни — над первыми ступенями, у крутой шахты — на целой земле позади входа (впереди сразу спуск) */
  const gateX = (m) => (m.per || 6) <= 1 ? m.x0 - m.dir * 3 : m.x0 + m.dir * 3;
  function mineNear(soc, x) { return mines.find((m) => m.soc === soc && !m.dry && Math.abs(m.x0 - x) < 40) || null; }
  function newMine(soc, x0, g, dir) { const m = { id: nextId++, soc, x0, g, dir, steps: [] }; mines.push(m); ver++; return m; }
  function addStep(m, x, y) { m.steps.push([x, y]); if (m.steps.length % 5 === 0 || m.steps.length === 1) ver++; }
  /* шахта держится на земле: рама входа без почвы под ней рушится (доски падают), балки и фонари хода без пола под ними
     выпадают по одной; шахта без входа исчезает (Life: копатель бросает её) */
  function dropWood(x, y, vx, vy) { if (x < 2 || x >= S.W - 2 || y < 2 || y >= S.H - 2) return; const i = y * S.W + x; if (S.A.type[i] !== E.AIR) return; S.put(i, E.WOOD); S.A.aux[i] = 0; if (S.launch) S.launch(i, vx, vy); }
  /* разборка брошенной шахты: балки и фонари хода (с самого дальнего), потом рама входа */
  function beamsLeft(m) { const out = []; m.steps.forEach((st, q) => { if ((q % 5 === 2 || q % 7 === 5) && !(m.brk && m.brk[q])) out.push(q); }); return out; }
  function takeBeam(m, q) { (m.brk || (m.brk = {}))[q] = 1; ver++; }
  function removeMine(m) { const k = mines.indexOf(m); if (k >= 0) { mines.splice(k, 1); ver++; } }
  function minesStep() {
    const W = S.W;
    for (let k = mines.length - 1; k >= 0; k--) {
      const m = mines[k], gx = gateX(m); let gn = 0;
      for (let x = gx - 3; x <= gx + 3; x++) if (x > 0 && x < W - 1 && (solid(m.g * W + x) || solid((m.g + 1) * W + x))) gn++;
      if (gn < 3) {
        for (let n = 0; n < 7; n++) dropWood(gx - 3 + n, m.g - 2 - ((n * 5) % 9), (Math.random() - .5) * .8, -Math.random() * .4);
        m.steps.forEach(([x, y], q) => { if (q % 5 === 2) dropWood(x, y - 1, (Math.random() - .5) * .4, 0); });
        mines.splice(k, 1); ver++; if (S.sfx) S.sfx('tap', .5); continue;
      }
      if (!m.brk) m.brk = {};
      m.steps.forEach(([x, y], q) => {
        if (m.brk[q] || (q % 5 !== 2 && q % 7 !== 5)) return;
        if (solid(y * W + x) || solid((y + 1) * W + x)) return;
        m.brk[q] = 1; ver++; dropWood(x, y - (q % 5 === 2 ? 2 : 10), (Math.random() - .5) * .4, 0);
      });
    }
  }
  /* вода в шахте: стоит у рамы входа или льётся через неё (накопительно) — вход рушится, шахта пропадает, доски всплывают;
     к балке или фонарю хода (3+ клетки) — их срывает. Раз в полсекунды */
  function minesFlood() {
    const W = S.W, wetN = (x0, x1, y0, y1) => { let n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (x < 1 || x >= W - 1 || y < 1 || y >= S.H - 1) continue; if (KIND[S.A.type[y * W + x]] === K.LIQUID) n++; } return n; };
    for (let k = mines.length - 1; k >= 0; k--) {
      const m = mines[k], gx = gateX(m);
      m.wet = (m.wet || 0) * .7 + wetN(gx - 3, gx + 3, m.g - 12, m.g - 1);   /* вода стоит у входа или течёт в шахту через него — копится */
      if (m.wet >= 10) {
        for (let n = 0; n < 7; n++) dropWood(gx - 3 + n, m.g - 2 - ((n * 5) % 9), (Math.random() - .5) * .8, -Math.random() * .4);
        m.steps.forEach(([x, y], q) => { if ((q % 5 === 2 || q % 7 === 5) && !(m.brk && m.brk[q])) dropWood(x, y - 2, (Math.random() - .5) * .4, -.2); });
        mines.splice(k, 1); ver++; if (typeof Town !== 'undefined' && Town.note) Town.note('Шахту затопило: крепь обрушилась', Town.byId(m.soc)); continue;
      }
      if (!m.brk) m.brk = {};
      m.steps.forEach(([x, y], q) => {
        if (m.brk[q] || (q % 5 !== 2 && q % 7 !== 5)) return;
        if (wetN(x - 1, x + 1, y - 12, y) < 3) return;
        m.brk[q] = 1; ver++; dropWood(x, y - (q % 5 === 2 ? 2 : 10), (Math.random() - .5) * .4, -.2);
      });
    }
  }
  /* огонь у деревянного: горит ли рядом (пламя, лава, горящая клетка) и мокро ли (вода гасит) */
  function heatAt(x0, x1, y0, y1) { let hot = false, wet = false; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (x < 1 || x >= S.W - 1 || y < 1 || y >= S.H - 1) continue; const i = y * S.W + x, t = S.A.type[i]; if (t === E.FIRE || t === E.LAVA || S.A.burn[i] !== 0) hot = true; else if (t === E.WATER || t === E.BRINE) wet = true; } return { hot, wet }; }
  function flameIn(x0, x1, y0, y1) { const x = x0 + ((Math.random() * (x1 - x0 + 1)) | 0), y = y0 + ((Math.random() * (y1 - y0 + 1)) | 0); if (x < 1 || x >= S.W - 1 || y < 1 || y >= S.H - 1) return; const i = y * S.W + x; if (S.A.type[i] === E.AIR) S.put(i, E.FIRE); }
  /* деревянные кресты горят: от огня или лавы рядом крест загорается и горит сам (~6 с), остаётся обугленный обломок;
     у каменного надгробия сгорает только крест наверху. Вода гасит */
  function gravesFire() {
    for (const g of S.graves || []) {
      if (g.burnt) continue;
      const n = g.n || 1, top = n >= 5 ? 25 : n >= 3 ? 17 : n >= 2 ? 9 : 7, x = g.x | 0, h = heatAt(x - 2, x + 2, g.y - top, g.y + 1);
      if (g.fire > 0) {
        if (h.wet) { g.fire = 0; ver++; continue; }
        g.fire++; if (Math.random() < .4) flameIn(x - 1, x + 1, g.y - top, g.y - top + 6);
        if (g.fire > 60) { g.fire = 0; g.burnt = 1; ver++; for (let q = -1; q <= 1; q++) { const i = g.y * S.W + x + q; if (S.A.type[i] === E.AIR && Math.random() < .7) S.put(i, E.ASH); } }
      } else if (h.hot) { g.fire = 1; ver++; }
    }
  }
  /* крепь шахт горит: рама входа загорается от огня и сгорает (~4 с) — шахта обрушивается; балки хода прогорают по одной */
  function minesFire() {
    for (let k = mines.length - 1; k >= 0; k--) {
      const m = mines[k], gx = gateX(m), h = heatAt(gx - 3, gx + 3, m.g - 12, m.g);
      if (m.gfire > 0) {
        if (h.wet) { m.gfire = 0; continue; }
        m.gfire++; if (Math.random() < .5) flameIn(gx - 3, gx + 3, m.g - 12, m.g - 1);
        if (m.gfire > 40) { for (let q = 0; q < 6; q++) { const x = gx - 3 + q, i = (m.g - 1) * S.W + x; if (S.A.type[i] === E.AIR) S.put(i, Math.random() < .5 ? E.ASH : E.FIRE); } mines.splice(k, 1); ver++; if (typeof Town !== 'undefined' && Town.note) Town.note('Сгорела шахта', Town.byId(m.soc)); continue; }
      } else if (h.hot) m.gfire = 1;
      if (!m.brk) m.brk = {};
      m.steps.forEach(([x, y], q) => {
        if (m.brk[q] || (q % 5 !== 2 && q % 7 !== 5)) return;
        if (!heatAt(x - 1, x + 1, y - 13, y).hot) return;
        m.brk[q] = 1; ver++; const i = (y - 1) * S.W + x; if (S.A.type[i] === E.AIR) S.put(i, E.ASH); flameIn(x - 1, x + 1, y - 12, y - 2);
      });
    }
  }
  /* могилы — фоновые картинки на слое домов: холмик, крест, надгробие, обелиск с оградой. Земля под ними ушла — оседают ниже */
  let graveSig = '';
  function gravesStep() {
    const W = S.W, G = S.graves || []; let sig = '';
    /* время: могила ветшает и примерно за полгода (2 сезона) после последнего погребения исчезает — крест кренится и темнеет,
       потом остаётся обломок и плоский холмик, затем ничего */
    const now = typeof Sky !== 'undefined' ? Sky.day + Sky.time : 0, year = typeof Sky !== 'undefined' && Sky.Y ? 4 * (Sky.Y.slen || 3) : 12;
    for (let k = G.length - 1; k >= 0; k--) { const g = G[k]; if (g.d == null) g.d = now; const a = (now - g.d) / (year / 2);   /* за полгода */ g.st = a < .5 ? 0 : a < .8 ? 1 : 2; if (a >= 1) G.splice(k, 1); }
    for (const g of G) {
      const x = Math.max(1, Math.min(W - 2, g.x | 0));
      if (!solid((g.y + 1) * W + x)) { let y = g.y + 1; while (y < S.H - 2 && !solid((y + 1) * W + x)) { const t = S.A.type[(y + 1) * W + x]; if (KIND[t] === K.LIQUID) break; y++; } g.y = Math.min(S.H - 3, y); }
      sig += g.x + ':' + g.y + ':' + (g.n || 1) + ':' + (g.st | 0) + (g.burnt ? 'b' : g.fire > 0 ? 'f' : '') + ',';
    }
    if (sig !== graveSig) { graveSig = sig; ver++; }
  }
  function drawGraves(c) {
    for (const g of (S && S.graves) || []) {
      const n = g.n || 1, X = g.x * 2 + 1, Y = (g.y + 1) * 2, mw = n >= 5 ? 7 : n >= 2 ? 5 : 3, st = g.st | 0;
      const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
      if (g.burnt && st < 2) {   /* сгоревший крест: холмик, обугленный обломок (каменное надгробие остаётся, без креста) */
        R(X - mw - 1, Y - 2, mw * 2 + 3, 2, '#2a1a12'); R(X - mw + 1, Y - 4, mw * 2 - 1, 2, '#2a1a12'); R(X - mw, Y - 2, mw * 2 + 1, 1, '#4a3424');
        if (n >= 3) { const hh = n >= 5 ? 18 : 10, ww = n >= 5 ? 5 : 4; R(X - ww / 2 - 1, Y - 3 - hh - 1, ww + 2, hh + 2, '#26222a'); R(X - ww / 2, Y - 3 - hh, ww, hh, '#6c6a70'); R(X - ww / 2, Y - 3 - hh, ww, 2, '#3a3436'); }
        else { R(X - 1, Y - 8, 3, 6, '#140c0a'); R(X, Y - 7, 1, 4, '#2a1a14'); R(X - 1, Y - 9, 1, 1, '#140c0a'); }
        continue;
      }
      if (st === 2) {   /* почти стёрлась: плоский холмик и обломок */
        R(X - mw, Y - 2, mw * 2 + 1, 2, '#3a2416'); R(X - mw + 1, Y - 2, mw * 2 - 1, 1, '#5a3e26');
        if (n >= 3) { R(X - 2, Y - 7, 5, 5, '#26222a'); R(X - 1, Y - 6, 3, 4, '#6c6a74'); } else { R(X - 1, Y - 6, 3, 4, '#2a1810'); R(X, Y - 5, 1, 3, '#5a4028'); R(X + 2, Y - 3, 4, 2, '#2a1810'); }
        continue;
      }
      if (st === 1) { c.save(); c.translate(X, Y); c.rotate(.18 * ((g.x & 1) ? 1 : -1)); c.translate(-X, -Y); c.globalAlpha = .82; }   /* крест накренился, потемнел */
      const burning = g.fire > 0; if (burning) { c.save(); c.filter = 'brightness(.45) sepia(.6)'; }   /* горит — обугливается */
      /* холмик */
      R(X - mw - 1, Y - 2, mw * 2 + 3, 2, '#3a2416'); R(X - mw + 1, Y - 4, mw * 2 - 1, 2, '#3a2416'); R(X - mw, Y - 2, mw * 2 + 1, 1, '#6a4a2e'); R(X - mw + 2, Y - 3, mw * 2 - 3, 1, '#7a5636');
      if (n >= 3) {
        const hh = n >= 5 ? 18 : 10, ww = n >= 5 ? 5 : 4;
        R(X - ww / 2 - 1, Y - 3 - hh - 1, ww + 2, hh + 2, '#26222a'); R(X - ww / 2, Y - 3 - hh, ww, hh, '#8c8a94'); R(X - ww / 2, Y - 3 - hh, 1, hh, '#b4b2bc');
        if (n >= 5) { R(X - 1, Y - 3 - hh - 3, 3, 3, '#8c8a94'); for (const fx of [X - 12, X + 11]) { R(fx, Y - 7, 2, 7, '#2a2a32'); R(fx, Y - 7, 1, 7, '#5a5a66'); } R(X - 12, Y - 6, 25, 1, '#3a3a44'); for (let fx = X - 10; fx < X + 11; fx += 3) R(fx, Y - 6, 1, 5, '#3a3a44'); }
        const cy = Y - 3 - hh - (n >= 5 ? 3 : 0); R(X - 1, cy - 7, 3, 7, '#2a1810'); R(X, cy - 6, 1, 6, '#9a6a3a'); R(X - 3, cy - 5, 7, 3, '#2a1810'); R(X - 2, cy - 4, 5, 1, '#9a6a3a');
      } else {
        const ch = n >= 2 ? 14 : 10, aw = n >= 2 ? 5 : 3;
        R(X - 1, Y - 3 - ch, 3, ch, '#2a1810'); R(X, Y - 2 - ch, 1, ch - 1, '#9a6a3a');
        R(X - aw - 1, Y - ch, aw * 2 + 3, 3, '#2a1810'); R(X - aw, Y - ch + 1, aw * 2 + 1, 1, '#9a6a3a');
      }
      if (burning) c.restore();
      if (st === 1) c.restore();
    }
  }
  /* ---------- причалы ---------- */
  const solid = (i) => { const t = S.A.type[i]; return t !== E.AIR && (KIND[t] === K.SOLID || KIND[t] === K.POWDER); };
  const water = (i) => { const t = S.A.type[i]; return t === E.WATER || t === E.BRINE; };
  /* берег: суша, рядом глубокая вода; настил на 2 клетки выше воды, не ниже/выше берега больше чем на 3 */
  /* место под причал: берег вровень с водой (не обрыв — с него настил висит, не пляж далеко от глубины).
     Настил идёт на уровне земли берега (на клетку над водой, если берег ниже), над мелководьем до глубины ≥ 4 клеток
     и ещё 6–9 клеток над глубиной — там рыбачат. Из подходящих — ближайший к деревне и покороче */
  function findShore(x, maxD) {
    const W = S.W, H = S.H, R = maxD || 150;
    const top = (cx) => { for (let y = 6; y < H - 1; y++) { const i = y * W + cx; if (S.A.type[i] !== E.AIR && KIND[S.A.type[i]] !== K.GAS) return y; } return -1; };
    let best = null, bs = 1e9;
    for (let cx = Math.max(6, Math.round(x - R)); cx <= Math.min(W - 7, Math.round(x + R)); cx++) {
      const g = top(cx); if (g < 0 || !solid(g * W + cx)) continue;
      for (const dir of [1, -1]) {
        const nx = cx + dir, wy = top(nx); if (wy < 0 || !water(wy * W + nx) || Math.abs(g - wy) > 3) continue;
        let len = 0, deepAt = -1;
        for (let k = 1; k < 44; k++) {
          const xx = cx + dir * k; if (xx < 4 || xx >= W - 4 || top(xx) !== wy || !water(wy * W + xx)) break;
          let dep = 0; while (dep < 8 && water((wy + dep) * W + xx)) dep++;
          if (deepAt < 0 && dep >= 4) deepAt = k; len = k;
        }
        if (deepAt < 0 || len < deepAt + 6) continue;
        { const q = [wy * W + nx], seen = new Set(q); while (q.length && seen.size < 260) { const i = q.pop(); for (const j of [i - 1, i + 1, i - W, i + W]) if (!seen.has(j) && water(j)) { seen.add(j); q.push(j); } } if (seen.size < 250) continue; }   /* озеро или море, а не пруд */
        { let fl = 0; for (let k = 1; k <= 4; k++) { const gx = top(cx - dir * k); if (gx >= 0 && Math.abs(gx - g) <= 3) fl++; } if (fl < 3) continue; }   /* с ровного берега — сойти на настил */
        if (docks.some((o) => Math.abs(o.x0 - cx) < 30)) continue;
        if (typeof Houses !== 'undefined' && Houses.list.some((b) => cx >= b.x0 - 3 && cx <= b.x0 + b.w + 3)) continue;
        const L = Math.min(len - 2, Math.max(11, deepAt + 6 + ((Math.random() * 4) | 0)), 28), sc = Math.abs(cx - x) + L * 2;
        if (sc < bs) { bs = sc; best = { x0: cx, dir, y: Math.min(g, wy - 1), len: L }; }
      }
    }
    return best;
  }
  function newDock(soc, sh) { const o = { id: nextId++, soc, x0: sh.x0, dir: sh.dir, y: sh.y, len: sh.len, placed: 0, done: false }; docks.push(o); ver++; return o; }
  const deckX = (o, k) => o.x0 + o.dir * (k + 1);
  /* стройка причала: кладёт n клеток настила (по 1 дереву на 2 клетки берёт общество) */
  function buildDock(o, n) {
    for (let q = 0; q < n && o.placed < o.len; q++) { const x = deckX(o, o.placed), i = o.y * S.W + x; if (!solid(i)) { S.put(i, E.WOOD); S.A.aux[i] = 0; } o.placed++; }
    if (o.placed >= o.len && !o.done) { o.done = true; }
    ver++; return o.done;
  }
  /* ---------- мостики через небольшие ямы: житель второй раз свалился в одну и ту же яму (ширина 2–14, глубина от 4, края почти вровень) —
     община кладёт через неё настил из настоящих клеток дерева, как причал: по клетке, 1 дерево на 2 клетки. Строят с ближнего к деревне края.
     pits — где падали (не сохраняется), bridges — мостики (в сохранении) ---------- */
  const bridges = [], pits = [];
  const surfAt = (x, y0) => { for (let y = Math.max(2, y0); y < Math.min(S.H - 1, y0 + 48); y++) { const i = y * S.W + x, t = S.A.type[i]; if (t === E.AIR || KIND[t] === K.GAS || isPlantCell(i)) continue; return y; } return S.H; };
  const plankX = (o, k) => o.dir > 0 ? o.xL + 1 + k : o.xR - 1 - k;
  const bridgeStand = (o) => plankX(o, o.placed) - o.dir + .5;   /* стоит на краю или на последней доске и кладёт следующую */
  function fell(e, x, top, fh) {
    if (!S || fh < 4 || fh > 40 || e.soc == null || typeof Town === 'undefined') return;
    const sc = Town.byId(e.soc); if (!sc || sc.barb) return;
    const W = S.W, rim = top + 1; let xL = -1, xR = -1, gL = 0, gR = 0;
    for (let k = 0; k <= 16 && xL < 0; k++) { const xx = x - k; if (xx < 4) return; const g = surfAt(xx, rim - 4); if (g <= rim + 3) { xL = xx; gL = g; } }
    for (let k = 0; k <= 16 && xR < 0; k++) { const xx = x + k; if (xx > W - 5) return; const g = surfAt(xx, rim - 4); if (g <= rim + 3) { xR = xx; gR = g; } }
    if (xL < 0 || xR < 0) return;   /* обрыв, а не яма */
    const w = xR - xL - 1, y = Math.max(gL, gR); if (w < 2 || w > 14 || Math.abs(gL - gR) > 3) return;
    let deep = 0;
    for (let xx = xL + 1; xx < xR; xx++) {
      deep = Math.max(deep, surfAt(xx, Math.min(gL, gR)) - y);
      for (let yy = y - 4; yy <= y + 3; yy++) { const t = S.A.type[yy * W + xx]; if (t === E.LAVA || t === E.FIRE || (yy < y && solid(yy * W + xx))) return; }   /* над настилом — свободно, рядом нет огня */
    }
    if (deep < 4) return;
    const mid = (xL + xR) / 2;
    if (bridges.some((o) => o.xR >= xL - 3 && o.xL <= xR + 3) || mines.some((m) => Math.abs(m.x0 - mid) < 14) || lifts.some((l) => Math.abs(l.x - mid) < 10)) return;
    if ((S.graves || []).some((g) => Math.abs(g.x - mid) < 10) || (typeof Houses !== 'undefined' && Houses.list.some((b) => xR >= b.x0 - 2 && xL <= b.x0 + b.w + 2))) return;
    let p = pits.find((q) => Math.abs(q.xL - xL) <= 2 && Math.abs(q.xR - xR) <= 2);
    if (!p) { p = { xL, xR, who: [] }; pits.push(p); if (pits.length > 24) pits.shift(); }
    if (!p.who.includes(e.name)) p.who.push(e.name); p.n = (p.n || 0) + 1;
    if (typeof Life !== 'undefined' && Life.plog) Life.plog(e, (e.fem ? 'Свалилась' : 'Свалился') + ' в яму' + (p.n > 1 ? ' — в ту же самую, ' + (p.n === 2 ? 'второй' : 'уже не первый') + ' раз' : ''));
    if (p.n < 2) return;
    pits.splice(pits.indexOf(p), 1);
    const c = Town.center(sc), o = { id: nextId++, soc: sc.id, xL, xR, y, dir: c == null || c <= mid ? 1 : -1, len: w, placed: 0, done: false, who: p.who.slice(0, 4) };
    bridges.push(o); ver++;
    const names = o.who.join(' и ');
    Town.note('«' + sc.name + '» строит мостик через яму: ' + (o.who.length > 1 ? 'туда уже падали ' + names : names + ' ' + (e.fem ? 'свалилась' : 'свалился') + ' туда дважды'), sc, true, { x: Math.round(mid), y });
  }
  function buildBridge(o) {
    const x = plankX(o, o.placed), i = o.y * S.W + x;
    if (!solid(i)) { S.put(i, E.WOOD); S.A.aux[i] = 0; }
    o.placed++; if (o.placed >= o.len) o.done = true; ver++; return o.done;
  }
  function bridgesStep() {
    for (let k = bridges.length - 1; k >= 0; k--) {
      const o = bridges[k], own = typeof Town !== 'undefined' && Town.byId(o.soc);
      if (!o.done && !own) { bridges.splice(k, 1); ver++; continue; }   /* общества больше нет — стройку бросили */
      if (!o.placed && surfAt(o.dir > 0 ? o.xL : o.xR, o.y - 3) > o.y + 2) { bridges.splice(k, 1); ver++; continue; }   /* край, с которого строили, срыли или обвалился */
      if (!o.placed) continue; let ok = 0; for (let q = 0; q < o.placed; q++) if (S.A.type[o.y * S.W + plankX(o, q)] === E.WOOD) ok++;
      if (ok < o.placed * .4) { bridges.splice(k, 1); ver++; }   /* сгорел или разрушен */
    }
  }
  /* ---------- лавочки у домов: по одной у готового дома, на ровной земле сбоку ---------- */
  /* место выбирается один раз и запоминается у дома (b.bench); заново — только если под лавкой пропала земля или рядом встал другой дом.
     Земля ищется без травы, листвы, семян и снега — иначе место «прыгало» каждый кадр, пока росла трава */
  const isPlantCell = (i) => { const t = S.A.type[i]; return t === E.LEAF || t === E.LITTER || t === E.SEED || t === E.CONE || t === E.FSEED || t === E.SPROUT || t === E.SNOW || (t === E.WOOD && S.A.aux[i] !== 0); };
  function groundOf(x, y0) {
    for (let y = Math.max(4, y0 - 12); y < Math.min(S.H - 1, y0 + 16); y++) { const i = y * S.W + x, t = S.A.type[i]; if (t === E.AIR || KIND[t] === K.GAS || isPlantCell(i)) continue; return solid(i) ? y : -1; }
    return -1;
  }
  function benchOK(b, s) {
    if (s.x < 6 || s.x > S.W - 7) return false;
    if (Houses.list.some((o) => s.x > o.x0 - 11 && s.x < o.x0 + o.w + 11)) return false;   /* лавка не залезает на дом (свой или соседний) */
    if (gardens.some((g) => g.beds.some((q) => Math.abs(q.x - s.x) < 12) || (g.wx != null && Math.abs(g.wx - s.x) < 14))) return false;   /* не на огороде и поленнице */
    const g = groundOf(Math.floor(s.x), s.g); return g >= 0 && Math.abs(g - s.g) <= 1;
  }
  function findBench(b) {
    for (const side of (b.id & 1 ? [-1, 1] : [1, -1])) for (const off of [10, 13, 16, 19]) {   /* лавка ~11 клеток шириной: от стены дома не ближе 3 клеток */
      const x = side < 0 ? b.x0 - off : b.x0 + b.w + off - 1; if (x < 6 || x > S.W - 7) continue;
      if (Houses.list.some((o) => x > o.x0 - 11 && x < o.x0 + o.w + 11)) continue;
      if (docks.some((o) => Math.abs(o.x0 - x) < 8) || mines.some((m) => Math.abs(m.x0 - x) < 6) || rods.some((r) => Math.abs(r.x - x) < 5)) continue;
      if (gardens.some((g) => g.beds.some((q) => Math.abs(q.x - x) < 12) || (g.wx != null && Math.abs(g.wx - x) < 14))) continue;
      if (Houses.list.some((o) => o !== b && o.bench && Math.abs(o.bench.x - x) < 30)) continue;   /* две лавки рядом не ставят */
      const g = groundOf(x, b.g); if (g < 0) continue;
      let flat = true; for (const dx of [-5, -2, 2, 5]) { const gg = groundOf(x + dx, g); if (gg < 0 || Math.abs(gg - g) > 1) { flat = false; break; } } if (!flat) continue;
      return { x: x + .5, g, b: b.id };
    }
    return null;
  }
  function benches() {
    S = S || Sim; const out = []; if (typeof Houses === 'undefined') return out;
    for (const b of Houses.list) {
      if (!b.done || b.ruin) { b.bench = null; continue; }
      if (b.bench && !benchOK(b, b.bench)) { b.benchBad = (b.benchBad || 0) + 1; if (b.benchBad > 90) { b.bench = null; b.benchBad = 0; } } else if (b.bench) b.benchBad = 0;   /* земля пропала надолго — ищем новое место */
      if (!b.bench && ((b.seed | 0) % 9) >= 4 && (S.frame + b.id * 13) % 60 === 0) b.bench = findBench(b);   /* лавка — примерно у половины домов */
      if (b.bench) out.push(b.bench);
    }
    return out;
  }
  function benchNear(x, maxD) { let best = null, bd = maxD || 90; for (const s of benches()) { const d = Math.abs(s.x - x); if (d < bd) { bd = d; best = s; } } return best; }
  /* ---------- громоотводы ---------- */
  /* место: за деревней (28–70 клеток от середины), не ближе 14 к домам, на ровной твёрдой земле не у воды, чем выше — тем лучше */
  const ROD_H = 15, ROD_R = 80;   /* молния в радиусе 80 клеток уходит в громоотвод */
  function groundAt(x) { for (let y = 6; y < S.H - 1; y++) { const t = S.A.type[y * S.W + x]; if (t === E.AIR || KIND[t] === K.GAS) continue; return solid(y * S.W + x) ? y : -1; } return -1; }
  function rodSite(soc, cx) {
    S = S || Sim;
    let best = null;
    for (let d = 28; d <= 70; d += 3) for (const sg of [1, -1]) {
      const x = Math.round(cx + sg * d); if (x < 6 || x > S.W - 7) continue;
      if (typeof Houses !== 'undefined' && Houses.list.some((b) => x > b.x0 - 14 && x < b.x0 + b.w + 14)) continue;
      if (mines.some((m) => Math.abs(m.x0 - x) < 8) || docks.some((o) => Math.abs(o.x0 - x) < 10) || rods.some((r) => Math.abs(r.x - x) < 30)) continue;
      const g = groundAt(x); if (g < ROD_H + 8) continue;
      if (Math.abs(groundAt(x - 2) - g) > 2 || Math.abs(groundAt(x + 2) - g) > 2) continue;
      let clear = true; for (let y = g - ROD_H - 2; y < g && clear; y++) if (S.A.type[y * S.W + x] !== E.AIR) clear = false; if (!clear) continue;
      if (!best || g < best.g) best = { x, g };
    }
    return best;
  }
  /* шест из металла на землю; громоотвод жив, пока цела верхушка */
  function buildRod(soc, x) {
    S = S || Sim;
    const g = groundAt(x); if (g < ROD_H + 4) return null;
    for (let y = g - 1; y >= g - ROD_H; y--) { const i = y * S.W + x; if (S.A.type[i] !== E.AIR) return null; }
    for (let y = g - 1; y >= g - ROD_H; y--) { const i = y * S.W + x; S.put(i, E.METAL); S.A.aux[i] = 0; }
    const r = { id: nextId++, soc, x, g, hit: 0 }; rods.push(r); ver++; return r;
  }
  /* молния рядом с громоотводом уходит в него */
  function rodFor(x) { S = S || Sim; let best = null, bd = ROD_R; for (const r of rods) { const d = Math.abs(r.x - x); if (d < bd && S.A.type[(r.g - ROD_H) * S.W + r.x] === E.METAL) { bd = d; best = r; } } return best; }
  /* причал жив, пока настил в основном цел */
  function step(sim) {
    S = sim; for (const r of rods) if (r.hit > 0) r.hit--; for (const l of lifts) if (l.open > 0 && --l.open === 0) ver++; for (const c of chests) if (c.open > 0 && --c.open === 0) ver++;
    if (S.frame % 6 === 2) for (let k = chests.length - 1; k >= 0; k--) {   /* сундук стоит на земле: ушла из-под него — падает вниз (по клетке), упёрся в воду или край — переносят к деревне; деревни больше нет — убирают */
      const c = chests[k], sc = typeof Town !== 'undefined' ? Town.byId(c.soc) : null;
      if (!sc || !Town.members(sc).length) { chests.splice(k, 1); ver++; continue; }
      if (chestOK(c.x, c.y)) continue;
      const W = S.W, below = (c.y + 1) * W + c.x;
      if (c.y < S.H - 4 && !solid(below) && KIND[S.A.type[below]] !== K.LIQUID) { c.y++; ver++; continue; }
      const sp = chestSpot(Town.center(sc)); if (sp) { c.x = sp.x; c.y = sp.y; } else chests.splice(k, 1); ver++;
    }
    if (S.frame % 30 === 7) for (let k = lifts.length - 1; k >= 0; k--) { const l = lifts[k]; if (l.b < 1) continue; const hb = l.house != null && typeof Houses !== 'undefined' ? Houses.byId(l.house) : null; const w = liftBroken(l.x, l.y) || (l.house != null && (!hb || hb.ruin || hb.razb) ? 'дом, куда она вела, разрушен' : liftBroken(l.x2, l.y2)); if (w) breakLift(l, w); }   /* недостроенную (на ней работают) не проверяем */
    /* громоотвод держится, пока под ним земля и шест цел: иначе всё, что выше разрыва, падает и заваливается вбок */
    if (S.frame % 6 === 3) { gravesFire(); minesFire(); }
    if (S.frame % 30 === 19) minesFlood();
    if (S.frame % 6 === 0) for (let k = rods.length - 1; k >= 0; k--) {
      const r = rods[k], W = S.W; let gn = 0; for (let dx = -1; dx <= 1; dx++) for (let dy = 0; dy <= 1; dy++) if (solid((r.g + dy) * W + r.x + dx)) gn++;
      const grounded = solid(r.g * W + r.x) && gn >= 3;   /* как у домов: держится только на настоящей почве, а не на одной клетке в воздухе */
      let brk = grounded ? -1 : r.g;
      if (brk < 0) for (let y = r.g - 1; y >= r.g - ROD_H; y--) if (S.A.type[y * W + r.x] !== E.METAL) { brk = y; break; }
      if (brk < 0) continue;
      const side = r.tip || (Math.random() < .5 ? -1 : 1); let n = 0;
      for (let y = brk - 1; y >= r.g - ROD_H; y--) { const i = y * W + r.x; if (S.A.type[i] !== E.METAL) continue; const h = brk - y; if (S.launch) S.launch(i, side * (.15 + h * .06) + (Math.random() - .5) * .1, -.1); n++; }
      if (!grounded || n) { rods.splice(k, 1); ver++; if (S.sfx && n) S.sfx('tap', .5); }
    }
    birdsStep();
    if (S.frame % 60) return;
    gardensStep();
    for (let k = rods.length - 1; k >= 0; k--) { const r = rods[k]; if (S.A.type[(r.g - ROD_H) * S.W + r.x] !== E.METAL && S.A.type[(r.g - ROD_H + 1) * S.W + r.x] !== E.METAL) { const side = Math.random() < .5 ? -1 : 1; for (let y = r.g - 1; y >= r.g - ROD_H; y--) { const i = y * S.W + r.x; if (S.A.type[i] === E.METAL && S.launch) S.launch(i, side * (.1 + (r.g - y) * .05), -.1); } rods.splice(k, 1); ver++; } }   /* сломанный шест не остаётся висеть: остаток валится */
    minesStep(); gravesStep();
    if (S.frame % 30 === 0) bridgesStep();
    for (let k = docks.length - 1; k >= 0; k--) { const o = docks[k]; if (!o.placed) continue; let ok = 0; for (let q = 0; q < o.placed; q++) if (S.A.type[o.y * S.W + deckX(o, q)] === E.WOOD) ok++; if (ok < o.placed * .4) { docks.splice(k, 1); ver++; } }
  }

  /* ---------- огороды у домов: грядки (картинки из farm_res.png по стадиям), растут только политые и не зимой ----------
     стадии: 0 — нетронутая земля, 1 — вскопано, 2 — посажено, 3 — росток, 4–5 — растёт, 6 — созрело (собирают) */
  const gardens = [];
  const CROPS = ['wheat', 'corn', 'tomato', 'pumpkin'], CROP_RU = { wheat: 'пшеницу', corn: 'кукурузу', tomato: 'помидоры', pumpkin: 'тыквы' };
  const STG = (c) => ['bed_soil', 'bed_furrow', 'bed_seed', 'bed_sprout', c === 'corn' ? 'bed_young' : c + '1', c === 'corn' ? 'corn1' : c + '2', c === 'corn' ? 'corn2' : c + '3'];
  const GROW = 2400;   /* тактов на стадию (политая грядка), ~4 стадии до урожая */
  function gardenOK(b, xs) {
    for (const x of xs) {
      if (x < 4 || x > S.W - 5) return false;
      if (Houses.list.some((o) => x > o.x0 - 3 && x < o.x0 + o.w + 3)) return false;
      if (docks.some((o) => Math.abs(o.x0 - x) < 10) || mines.some((m) => Math.abs(m.x0 - x) < 12) || rods.some((r) => Math.abs(r.x - x) < 4)) return false;
      if (Houses.list.some((o) => o.bench && Math.abs(o.bench.x - x) < 11)) return false;
      if (S.camps && S.camps.some((c) => Math.abs(c.x - x) < 12)) return false;
      if (gardens.some((g) => g.b !== b.id && g.beds.some((q) => Math.abs(q.x - x) < 7))) return false;
      for (const dx of [-2, 0, 2]) { const g = groundOf(x + dx, b.g); if (g < 0 || Math.abs(g - b.g) > 1) return false; }
    }
    return true;
  }
  function findGarden(b) {
    const bs = b.bench ? (b.bench.x < b.x0 ? -1 : 1) : 0;
    for (const n of [3, 2]) for (const side of bs ? [-bs, bs] : [1, -1]) for (let off = 6; off <= 46; off += 3) {
      const x0 = side > 0 ? b.x0 + b.w + off : b.x0 - off, xs = Array.from({ length: n }, (_, k) => x0 + side * k * 7);
      if (!gardenOK(b, xs)) continue;
      let wood = null; for (const dx of [n * 7 + 3, n * 7 + 7, n * 7 + 11, -9, -13]) { const wx = x0 + side * dx; if (Math.abs(wx - x0) > 3 && !xs.some((q) => Math.abs(q - wx) < 9) && gardenOK(b, [wx - 3, wx + 3])) { wood = wx; break; } }
      return { id: nextId++, b: b.id, soc: b.soc, side, wx: wood, beds: xs.map((x, k) => ({ x, g: groundOf(x, b.g), crop: CROPS[(b.id + k) % CROPS.length], st: 0, t: 0, wet: 0 })) };
    }
    return null;
  }
  function gardensStep() {
    if (typeof Houses === 'undefined') return;
    const sea = (typeof Sky !== 'undefined' && Sky.Y) ? Sky.Y.season : 1, rain = (S.weather || 0) > 0 && !S.drought;
    for (let k = gardens.length - 1; k >= 0; k--) { const g = gardens[k], b = Houses.byId ? Houses.byId(g.b) : Houses.list.find((o) => o.id === g.b); if (!b || b.ruin || !g.beds.length) { gardens.splice(k, 1); continue; } if (g.wx != null && Houses.list.some((o) => g.wx > o.x0 - 8 && g.wx < o.x0 + o.w + 8)) g.wx = null; }
    for (const b of Houses.list) if (b.done && !b.ruin && !gardens.some((g) => g.b === b.id) && ((S.frame / 60 | 0) + b.id) % 4 === 0 && (b.bench || (b.gTry = (b.gTry || 0) + 1) > 6)) { const g = findGarden(b); if (g) gardens.push(g); }
    for (const g of gardens) for (let k = g.beds.length - 1; k >= 0; k--) {
      const q = g.beds[k], gr = groundOf(q.x, q.g); if (gr < 0 || Math.abs(gr - q.g) > 1 || Houses.list.some((o) => q.x > o.x0 - 3 && q.x < o.x0 + o.w + 3)) { g.beds.splice(k, 1); continue; }   /* землю размыло или засыпало — грядки нет */
      if (rain) q.wet = 3000; else if (q.wet > 0) q.wet -= S.drought ? 180 : 60;   /* в засуху земля сохнет втрое быстрее */
      if (sea === 3) { if (q.st >= 2 && q.st < 6) { q.st = 0; q.t = 0; } continue; }   /* мороз: недозревшее погибло */
      if (q.st >= 2 && q.st < 6 && q.wet > 0 && (q.t += 60) >= GROW) { q.st++; q.t = 0; }
    }
  }
  /* что сейчас нужно на ближайшем огороде своего общества: собрать, вскопать, посадить, полить */
  function gardenJob(e) {
    let best = null, bs = -1e9;
    for (const g of gardens) {
      if (e.soc != null && g.soc !== e.soc) continue;
      g.beds.forEach((q, i) => {
        if (S.ents.some((o) => o !== e && o.task === 'garden' && o.job && o.job.g === g.id && o.job.i === i)) return;
        const sea = (typeof Sky !== 'undefined' && Sky.Y) ? Sky.Y.season : 1;
        const act = q.st === 6 ? 'harvest' : sea === 3 ? null : q.st === 0 ? 'hoe' : q.st === 1 ? 'plant' : q.wet <= 600 ? 'water' : null;
        if (!act) return;
        const sc = { harvest: 40, plant: 25, hoe: 20, water: 15 }[act] - Math.abs(q.x - e.x) * .1;
        if (Math.abs(q.x - e.x) < 140 && sc > bs) { bs = sc; best = { g: g.id, i, act, x: q.x, crop: q.crop }; }
      });
    }
    return best;
  }
  function bedOf(job) { const g = job && gardens.find((o) => o.id === job.g); return g ? g.beds[job.i] || null : null; }
  /* сделать дело на грядке; для сбора — что собрали */
  function bedDo(job) {
    const q = bedOf(job); if (!q) return null;
    if (job.act === 'hoe' && q.st === 0) q.st = 1;
    else if (job.act === 'plant' && q.st === 1) { q.st = 2; q.t = 0; q.wet = Math.max(q.wet, 600); }
    else if (job.act === 'water') q.wet = 3600;
    else if (job.act === 'harvest' && q.st === 6) { if (typeof Era !== 'undefined') Era.ev('harvest'); q.st = 0; q.t = 0; const c = q.crop; q.crop = CROPS[(CROPS.indexOf(c) + 1 + ((Math.random() * 3) | 0)) % CROPS.length]; return c; }
    return null;
  }

  /* ---------- птицы в небе и стрелы охотников ---------- */
  const birds = [], arrows = [];
  let birdId = 1;
  function skyTop(x) { for (let y = 3; y < S.H - 1; y++) { const t = S.A.type[y * S.W + x]; if (t !== E.AIR && KIND[t] !== K.GAS) return y; } return S.H - 1; }
  function birdsStep() {
    const tod = S.tod === undefined ? .4 : S.tod, sea = (typeof Sky !== 'undefined' && Sky.Y) ? Sky.Y.season : 1;
    if (tod > .27 && tod < .72 && sea !== 3 && birds.filter((b) => !b.dead).length < 4 && Math.random() < 1 / 700) {
      const dir = Math.random() < .5 ? 1 : -1, x = dir > 0 ? 1 : S.W - 2, top = Math.min(skyTop(x), skyTop(Math.floor(S.W / 2))), n = 1 + ((Math.random() * 3) | 0), y0 = Math.max(4, top - 22 - Math.random() * 18), sp = .22 + Math.random() * .14;
      for (let k = 0; k < n; k++) birds.push({ id: birdId++, x: x - dir * k * 4, y: y0 + (k & 1) * 2, vx: dir * sp, ph: Math.random() * 6, dead: false, ground: false, t: 0 });
    }
    for (let k = birds.length - 1; k >= 0; k--) {
      const b = birds[k];
      if (!b.dead) {
        b.x += b.vx; b.ph += .35; b.y += Math.sin(b.ph * .18) * .04;
        const cx = Math.floor(b.x), cy = Math.floor(b.y); if (cx > 0 && cx < S.W - 1 && cy > 1) { const t = S.A.type[cy * S.W + cx]; if (t !== E.AIR && KIND[t] !== K.GAS) b.y -= 1.5; }   /* облетает препятствие сверху */
        if (b.x < -6 || b.x > S.W + 6) birds.splice(k, 1);
        continue;
      }
      if (!b.ground) {   /* подбитая птица падает, кувыркаясь */
        b.vy = Math.min(1.4, (b.vy || 0) + .06); b.x += b.vx; b.vx *= .97; b.y += b.vy;
        const cx = Math.max(1, Math.min(S.W - 2, Math.floor(b.x))), cy = Math.floor(b.y + 1);
        if (cy >= S.H - 2) { birds.splice(k, 1); continue; }
        const t = S.A.type[cy * S.W + cx]; if (t !== E.AIR && KIND[t] !== K.GAS) { if (KIND[t] === K.LIQUID) { birds.splice(k, 1); continue; } b.ground = true; b.y = cy - .2; }
      } else if (++b.t > 4000) birds.splice(k, 1);
    }
    for (let k = arrows.length - 1; k >= 0; k--) {
      const a = arrows[k];
      if (a.stuck) { if (++a.stuck > 240 || !blocks(a.sx, a.sy)) arrows.splice(k, 1); continue; }   /* воткнутая стрела держится в клетке, пропала клетка — пропала и стрела */
      { const n = Math.max(1, Math.ceil(Math.hypot(a.vx, a.vy))); let hitS = false;
        for (let q = 0; q < n; q++) { const nx = a.x + a.vx / n, ny = a.y + a.vy / n; if (ny > 1 && blocks(nx, ny)) { a.sx = nx; a.sy = ny; a.x += a.vx / n * .5; a.y += a.vy / n * .5; hitS = true; break; } a.x = nx; a.y = ny; }
        if (hitS) { a.stuck = 1; continue; } }
      a.vy += a.g != null ? a.g : .03;
      if (a.foe && S.ents) for (const o of S.ents) {   /* стрела или пуля по людям: только по чужим, своих не задевает */
        if (o.dying || o.z || o.id === a.by || (a.soc != null && o.soc === a.soc) || Math.abs(o.x - a.x) > 1.3 || a.y < o.y - 13 || a.y > o.y + .5) continue;
        const sh = byIdEnt(a.by), dmg = a.gun ? 32 + Math.random() * 18 : 18 + Math.random() * 14;
        o.hp -= dmg; o.hurt = 20; o.stun = Math.max(o.stun || 0, 10); o.kx = (o.kx || 0) + Math.sign(a.vx) * (a.gun ? .8 : .4); a.hit = 1;
        if (o.hp <= 0) { S.die(o, 'slain', (a.gun ? 'застрелен: ' : 'убит стрелой: ') + (sh ? sh.name : '—')); if (sh) { sh.kills = (sh.kills || 0) + 1; if (typeof Town !== 'undefined' && Town.onSlain) Town.onSlain(sh, o); } }
        else if (typeof Life !== 'undefined') Life.emote(o, 'alert', 60);
        break;
      }
      for (const b of birds) if (!b.dead && Math.abs(b.x - a.x) < 1.6 && Math.abs(b.y - a.y) < 1.4) { b.dead = true; b.vx *= .4; b.vy = -.2; a.hit = b.id; const sh = byIdEnt(a.by); if (sh) sh.birdHit = b.id; }
      if (!a.hit && typeof Fauna !== 'undefined' && Fauna.hitAt(a.x, a.y, a.by)) a.hit = 1;   /* стрела в зверя */
      if (a.hit) { arrows.splice(k, 1); continue; }
      const cx = Math.floor(a.x), cy = Math.floor(a.y);
      if (cx < 1 || cx >= S.W - 1 || cy >= S.H - 1 || a.y < -40) { arrows.splice(k, 1); continue; }
    }
  }
  const byIdEnt = (id) => S.ents.find((o) => o.id === id) || null;
  function birdNear(x, maxD) { let best = null, bd = maxD || 70; for (const b of birds) { if (b.dead) continue; const d = Math.abs(b.x - x); if (d < bd) { bd = d; best = b; } } return best; }
  const birdById = (id) => birds.find((b) => b.id === id) || null;
  function takeBird(b) { const k = birds.indexOf(b); if (k >= 0) birds.splice(k, 1); }
  /* выстрел: стрела летит к упреждённой точке, с разбросом — попадает примерно через раз */
  /* баллистика: скорость v, тяга вниз g (y вниз). Низкий угол, который довозит до цели; null — не долетит */
  function aim(sx, sy, tx, ty, v, g) {
    const dx = tx - sx, up = sy - ty, ax = Math.abs(dx) || .01, v2 = v * v, disc = v2 * v2 - g * (g * ax * ax + 2 * up * v2);
    if (disc < 0) return null;
    const th = Math.atan((v2 - Math.sqrt(disc)) / (g * ax));
    return { vx: Math.sign(dx || 1) * v * Math.cos(th), vy: -v * Math.sin(th), t: ax / (v * Math.cos(th)) };
  }
  /* путь стрелы свободен до цели (земля, камень, стены, потолок над головой — нет выстрела; листва не мешает) */
  const blocks = (x, y) => { const cx = Math.floor(x), cy = Math.floor(y); if (cx < 1 || cx >= S.W - 1 || cy >= S.H - 1) return true; if (cy < 1) return false; const t = S.A.type[cy * S.W + cx]; return t !== E.AIR && KIND[t] !== K.GAS && t !== E.LEAF && KIND[t] !== K.LIQUID; };
  function clearPath(sx, sy, s, tx, g) {
    let x = sx, y = sy, vx = s.vx, vy = s.vy;
    for (let k = 0; k < 400; k++) { const n = Math.ceil(Math.hypot(vx, vy)); for (let q = 0; q < n; q++) { x += vx / n; y += vy / n; if ((vx > 0 ? x >= tx : x <= tx)) return true; if (blocks(x, y)) return false; } vy += g; }
    return false;
  }
  /* выстрел в птицу: сильная стрела по дуге с упреждением, небольшой разброс; false — не выстрелить (не долетит или мешает земля) */
  function shoot(e, b) {
    const sx = e.x + (b.x > e.x ? 1.5 : -1.5), sy = e.y - 9, v = 3.1, g = .03;
    if (blocks(sx, sy) || blocks(sx, sy - 2)) return false;   /* над головой потолок — из-под земли не стреляют */
    let s = aim(sx, sy, b.x, b.y, v, g); if (!s) return false;
    s = aim(sx, sy, b.x + b.vx * s.t, b.y, v, g) || s;   /* упреждение: туда, где птица будет */
    const err = (Math.random() - .5) * .07, c = Math.cos(err), sn = Math.sin(err), vx = s.vx * c - s.vy * sn, vy = s.vx * sn + s.vy * c;
    if (!clearPath(sx, sy, { vx, vy }, b.x + b.vx * s.t, g)) return false;
    arrows.push({ x: sx, y: sy, vx, vy, g, by: e.id });
    if (S.sfx) S.sfx('tap', .25);
    return true;
  }
  /* выстрел по врагу (война): стрела из лука или пуля из ружья; та же баллистика и проверка пути */
  function shootAt(e, t, gun) {
    const sx = e.x + (e.dir < 0 ? -2 : 2), sy = e.y - 9, v = gun ? 4.4 : 3.1, g = gun ? .004 : .03, ty = t.y - 6;
    if (blocks(sx, sy) || blocks(sx, sy - 2)) return false;
    let s = aim(sx, sy, t.x, ty, v, g); if (!s) return false;
    const lead = t.walk && !t.idle ? (t.dir || 0) * .3 * s.t : 0; s = aim(sx, sy, t.x + lead, ty, v, g) || s;
    const err = (Math.random() - .5) * (gun ? .05 : .09), c = Math.cos(err), sn = Math.sin(err), vx = s.vx * c - s.vy * sn, vy = s.vx * sn + s.vy * c;
    if (!clearPath(sx, sy, { vx, vy }, t.x + lead, g)) return false;
    arrows.push({ x: sx, y: sy, vx, vy, by: e.id, soc: e.soc, foe: 1, gun: !!gun, g });
    if (S.sfx) S.sfx(gun ? 'crack' : 'tap', gun ? .35 : .25);
    return true;
  }
  /* где рыбачить: край готового причала поближе */
  function fishSpot(e) {
    let best = null, bd = 150;
    for (const o of docks) { if (!o.done) continue; const k = (Math.random() * 4) | 0, x = deckX(o, o.len - 2 - k), d = Math.abs(x - e.x); if (d < bd) { bd = d; best = { x: x + .5, wx: deckX(o, o.len + 2), dock: o, edge: k === 0 }; } }
    return best;
  }
  function clear() { chests.length = 0; lifts.length = 0; mines.length = 0; docks.length = 0; bridges.length = 0; pits.length = 0; rods.length = 0; gardens.length = 0; birds.length = 0; arrows.length = 0; ver++; }
  /* ---------- рисование ---------- */
  const draw1 = (c, k, x, y, flip) => { const im = img(k); if (!im || !im.complete || !im.width) return null; if (flip) { c.save(); c.translate(Math.round(x) + im.width, Math.round(y)); c.scale(-1, 1); c.drawImage(im, 0, 0); c.restore(); } else c.drawImage(im, Math.round(x), Math.round(y)); return im; };
  /* за миром (слой домов): балки и фонари в шахте, сваи причала, рама входа, ворот, вагонетка */
  function drawBg(c, T) {
    drawGraves(c);
    /* общий сундук: открыт — тёмное нутро и поднятая крышка */
    { const im = img('chest'); if (im && im.complete && im.width) for (const ch of chests) { const dx = Math.round(ch.x * 2 + 1 - im.width / 2), dy = (ch.y + 1) * 2 - im.height; c.drawImage(im, dx, dy);
      if (ch.open > 0) {   /* открыт (вид спереди): над ящиком — откинутая крышка изнанкой к нам на всю ширину (чуть сужается — перспектива),
           между ними — тёмное нутро, в нём запасы: камень, дерево, еда */
        const w = im.width;
        c.fillStyle = '#1c0f08'; c.fillRect(dx + 1, dy - 1, w - 2, 3);
        const G = ['#8a8a92', '#8a5a30', '#d86a3a', '#a2a0a8', '#e8b040', '#6e4424']; for (let k = 0; k < w - 4; k += 2) { c.fillStyle = G[(k * 7 + ch.x) % G.length]; c.fillRect(dx + 2 + k, dy, 2, 1); }
        c.fillStyle = '#2a1608'; c.fillRect(dx, dy - 8, w, 7);   /* кромка крышки */
        c.fillStyle = '#6a4024'; c.fillRect(dx + 1, dy - 7, w - 2, 5); c.fillStyle = '#7e4e2c'; c.fillRect(dx + 2, dy - 6, w - 4, 3);   /* изнанка крышки */
        c.fillStyle = '#9a9aa4'; c.fillRect(dx + 3, dy - 7, 1, 5); c.fillRect(dx + w - 4, dy - 7, 1, 5);   /* железные полосы */
        c.fillStyle = '#e0b848'; c.fillRect(dx + (w >> 1) - 1, dy - 3, 2, 2);   /* замок */
      } } }
    /* двери-лифты: та же дверь, что между этажами домов; недостроенная проступает, открытая — тёмный проём */
    { const ek = typeof Era !== 'undefined' && Era.on ? Era.idx : 2, k = ek <= 1 ? 'door_stone' : ek >= 3 ? 'm_door' : 'door';   /* по эпохе: каменная арка, деревянная, городская */
      const wi = img(ek <= 1 ? 'wall_stone' : ek >= 3 ? 'wall_plaster' : 'wall_wood'), pat = wi && wi.complete && wi.width ? c.createPattern(wi, 'repeat') : null, A = S.A, W = S.W;
      const door = (key, dx, dy, sc, a, open) => { const op = open && key !== 'm_door', di = img(op ? key + '_open' : key) || img(key); if (!di || !di.complete || !di.width) return;
        const dw = Math.round(di.width * sc), dh = Math.round(di.height * sc), X = Math.round(dx - dw / 2), Y = Math.round(dy - dh); c.globalAlpha = a; c.drawImage(di, X, Y, dw, dh); c.globalAlpha = 1;
        if (open && !op) { c.fillStyle = '#1c1620'; c.fillRect(X + 2, Y + 2, dw - 4, dh - 3); } };
      for (const l of lifts) {
        const a = l.b < 1 ? .3 + .5 * l.b : 1;
        /* внизу: задняя стена только там, где сама пещера (по клеткам воздуха вокруг двери), у породы темнее — как помещение, но по форме пещеры */
        if (pat) { c.globalAlpha = a; for (let yy = l.y - 13; yy <= l.y; yy++) for (let xx = l.x - 7; xx <= l.x + 7; xx++) { if (xx < 1 || xx >= W - 1 || yy < 1) continue; const t = A.type[yy * W + xx]; if (t !== E.AIR && KIND[t] !== K.GAS) continue;
            const edge = solid(yy * W + xx - 1) || solid(yy * W + xx + 1) || solid((yy - 1) * W + xx) || Math.abs(xx - l.x) === 7 || yy === l.y - 13;
            c.fillStyle = pat; c.fillRect(xx * 2, yy * 2, 2, 2); c.fillStyle = edge ? 'rgba(16,8,6,.55)' : 'rgba(20,10,8,.25)'; c.fillRect(xx * 2, yy * 2, 2, 2); } c.globalAlpha = 1; }
        door(k, l.x * 2 + 1, (l.y + 1) * 2, .8, a, l.open > 0);
        if (l.b < 1) continue;
        /* наверху: в доме — та же дверь, что между этажами (у многоэтажного она уже есть); в шалаше — его собственный вход; без дома — дверь на земле */
        const hb = l.house != null && typeof Houses !== 'undefined' ? Houses.byId(l.house) : null;
        if (hb) { if (hb.kind === 'hut' || hb.nf > 1) continue; door(hb.kind === 'modern' ? 'm_door' : hb.style === 'stone' ? 'door_stone' : 'door', hb.x0 * 2 + 5 + 8, (Houses.floorRow(hb, 0)) * 2, 1, 1, l.open > 0); continue; }
        door(k, l.x2 * 2 + 1, (l.y2 + 1) * 2, .8, 1, l.open > 0);
      } }
    for (const m of mines) {
      m.steps.forEach(([x, y], k) => {
        if (m.brk && m.brk[k]) return;
        if (k % 5 === 2) { const im = img('mine_beam'); if (im && im.width) draw1(c, 'mine_beam', x * 2 + 1 - im.width / 2, (y + 1) * 2 - im.height); }
        if (k % 7 === 5) { const im = img('mine_lamp'); if (im && im.width) draw1(c, 'mine_lamp', x * 2 - 3, (y - 12) * 2); }
      });
      const gx = m.x0 * 2, gy = m.g * 2;
      const gi = img('mine_gate'); if (gi && gi.width) draw1(c, 'mine_gate', gx - gi.width / 2 + m.dir * 6, gy - gi.height + 2);
      /* ворот и вагонетка — только на твёрдой земле у входа (не над водой и не в воздухе) */
      const ground = (px) => { const cx = Math.max(0, Math.min(S.W - 1, Math.round(px / 2))); for (let y = Math.max(2, m.g - 8); y < Math.min(S.H - 1, m.g + 8); y++) { const t = S.A.type[y * S.W + cx]; if (t === E.AIR || KIND[t] === K.GAS) continue; return solid(y * S.W + cx) ? y * 2 : -1; } return -1; };
      const cr = img('mine_crane'), crx = gx - m.dir * 26, cry = cr && cr.width ? ground(crx) : -1; if (cry > 0) draw1(c, 'mine_crane', crx - cr.width / 2, cry - cr.height + 1, m.dir < 0);
      const ck = m.steps.length > 20 ? 'cart_gold' : 'cart', ct = img(ck), ctx = gx - m.dir * 44, cty = ct && ct.width ? ground(ctx) : -1; if (cty > 0) draw1(c, ck, ctx - ct.width / 2, cty - ct.height + 1);
    }
    for (const o of docks) {
      /* сваи до дна */
      for (let q = 0; q < o.placed; q += 6) {
        const x = deckX(o, q) * 2; let yb = o.y + 1; while (yb < S.H - 1 && !solid(yb * S.W + Math.floor(x / 2))) yb++;
        c.fillStyle = '#2a170e'; c.fillRect(x - 2, o.y * 2 + 2, 4, (yb - o.y) * 2 - 2); c.fillStyle = '#6a4226'; c.fillRect(x - 1, o.y * 2 + 2, 2, (yb - o.y) * 2 - 2);
      }
    }
  }
  /* перед людьми не нужно, но настил и перила — поверх клеток (слой людей до человечков) */
  function drawFg(c, T, amb, lightAt) {
    const br = amb ? (amb[0] + amb[1] + amb[2]) / 3 : 1; if (br < .97) c.filter = 'brightness(' + br.toFixed(2) + ')';
    /* огороды: грядки по стадиям; поленница общества у огорода (растёт с запасом дров) */
    for (const g of gardens) {
      for (const q of g.beds) { const k = STG(q.crop)[q.st], im = img(k); if (im && im.width) { if (q.wet > 0 && q.st >= 1 && q.st < 6) c.filter = (c.filter && c.filter !== 'none' ? c.filter + ' ' : '') + 'saturate(1.15)'; draw1(c, k, q.x * 2 + 1 - im.width / 2, q.g * 2 + 2 - im.height); if (q.wet > 0) c.filter = br < .97 ? 'brightness(' + br.toFixed(2) + ')' : 'none'; } }
      if (g.wx != null && typeof Town !== 'undefined') {
        const s = Town.byId(g.soc), w = s ? s.wood || 0 : 0, k = w >= 30 ? 'woodshed' : w >= 3 ? 'woodpile' : null, im = k && img(k);
        if (im && im.width) { const gy = groundOf(g.wx, g.beds[0] ? g.beds[0].g : 0); if (gy > 0) draw1(c, k, g.wx * 2 - im.width / 2, gy * 2 + 2 - im.height, g.side < 0); }
      }
    }
    /* птицы: тёмный силуэт, крылья вверх-вниз; подбитая падает и лежит */
    for (const b of birds) {
      const x = Math.round(b.x * 2), y = Math.round(b.y * 2), d = b.vx < 0 ? -1 : 1, up = !b.dead && Math.sin(b.ph) > 0;
      c.fillStyle = '#2a2026';
      if (b.dead) { c.fillRect(x - 2, y, 5, 2); c.fillStyle = '#7a5a44'; c.fillRect(x - 1, y, 3, 1); c.fillStyle = '#c8a070'; c.fillRect(x + d * 2, y + 1, 1, 1); continue; }
      c.fillRect(x - 1, y, 4, 2); c.fillRect(x + (d > 0 ? 3 : -2), y, 1, 1);   /* тело, голова */
      if (up) { c.fillRect(x - 2, y - 2, 2, 2); c.fillRect(x + 1, y - 2, 2, 2); } else { c.fillRect(x - 3, y + 1, 2, 1); c.fillRect(x + 2, y + 1, 2, 1); }
      c.fillStyle = '#e0a040'; c.fillRect(x + (d > 0 ? 4 : -3), y, 1, 1);   /* клюв */
    }
    /* стрелы: древко, наконечник, оперение */
    for (const a of arrows) {
      if (a.gun) { if (a.stuck) continue; const L = Math.hypot(a.vx, a.vy) || 1, ux = a.vx / L, uy = a.vy / L; c.fillStyle = 'rgba(255,240,190,.55)'; for (let k = 1; k < 5; k++) c.fillRect(Math.round(a.x * 2 - ux * k * 2), Math.round(a.y * 2 - uy * k * 2), 1, 1); c.fillStyle = '#fff6d0'; c.fillRect(Math.round(a.x * 2), Math.round(a.y * 2), 2, 1); continue; }   /* пуля: яркая точка со следом */
      const L = Math.hypot(a.vx, a.vy) || 1, ux = a.vx / L, uy = a.vy / L, x = a.x * 2, y = a.y * 2;
      c.fillStyle = '#7a5030'; for (let k = 0; k < 6; k++) c.fillRect(Math.round(x - ux * k), Math.round(y - uy * k), 1, 1);
      c.fillStyle = '#c8ccd4'; c.fillRect(Math.round(x + ux), Math.round(y + uy), 1, 1); c.fillStyle = '#f0f0f0'; c.fillRect(Math.round(x - ux * 6), Math.round(y - uy * 6), 1, 1);
    }
    /* лавочки: спинка из двух реек на стойках, сиденье из досок, чугунные ножки и подлокотники (позади сидящих) */
    for (const s of benches()) {
      const X = Math.round(s.x * 2), fy = s.g * 2, o = '#2a1810', w = '#9a6a3a', hi = '#c8925a', sh = '#6a4426', ir = '#3a3038', irh = '#5a4e58';
      const rect = (x, y, ww, hh, c) => { c2.fillStyle = c; c2.fillRect(x, y, ww, hh); };
      const c2 = c, L = X - 11, R = X + 10;   /* небольшая: 22 точки (~11 клеток) */
      /* стойки спинки */
      rect(L + 1, fy - 13, 2, 8, o); rect(R - 2, fy - 13, 2, 8, o); rect(L + 1, fy - 12, 1, 6, ir); rect(R - 2, fy - 12, 1, 6, ir);
      /* рейки спинки */
      for (const y of [fy - 12, fy - 9]) { rect(L + 1, y - 1, R - L - 1, 3, o); rect(L + 2, y, R - L - 3, 1, w); }
      /* сиденье */
      rect(L, fy - 6, R - L + 1, 4, o); rect(L + 1, fy - 5, R - L - 1, 1, hi); rect(L + 1, fy - 4, R - L - 1, 1, sh);
      for (let x = L + 4; x < R - 2; x += 5) rect(x, fy - 5, 1, 2, sh);   /* стыки досок */
      /* подлокотники */
      rect(L - 1, fy - 8, 3, 2, o); rect(R - 1, fy - 8, 3, 2, o); rect(L, fy - 8, 1, 1, irh); rect(R, fy - 8, 1, 1, irh);
      /* ножки */
      rect(L + 1, fy - 3, 2, 3, o); rect(R - 2, fy - 3, 2, 3, o); rect(L + 1, fy - 3, 1, 2, irh); rect(R - 2, fy - 3, 1, 2, irh);
    }
    for (const r of rods) {
      const x = r.x * 2, yt = (r.g - ROD_H) * 2;
      for (let y = r.g - ROD_H; y < r.g; y++) if (S.A.type[y * S.W + r.x] === E.METAL) { c.fillStyle = '#20161e'; c.fillRect(x - 1, y * 2, 4, 2); c.fillStyle = (y & 1) ? '#8a9098' : '#a8b0b8'; c.fillRect(x, y * 2, 2, 2); c.fillStyle = '#d8dee4'; c.fillRect(x, y * 2, 1, 2); }
      c.fillStyle = '#20161e'; c.fillRect(x - 1, yt - 7, 4, 8); c.fillStyle = r.hit > 0 ? '#fff6c8' : '#e8c060'; c.fillRect(x, yt - 6, 2, 6); c.fillRect(x - 2, yt - 2, 6, 1);
      c.fillStyle = '#5a4a40'; for (let k = 1; k < 10; k++) { c.fillRect(x - k * 1.4 | 0, yt + 8 + k * 2, 1, 1); c.fillRect(x + 1 + k * 1.4 | 0, yt + 8 + k * 2, 1, 1); }
      c.fillStyle = '#7a5a2a'; c.fillRect(x - 4, r.g * 2 - 1, 10, 2);
    }
    for (const o of docks) {
      { const mx = deckX(o, Math.floor(o.len / 2)), L = lightAt ? lightAt(mx, o.y - 2) : amb, v = L ? Math.max(.25, Math.min(1.1, (L[0] + L[1] + L[2]) / 3)) : 1; c.filter = v < .97 || v > 1.03 ? 'brightness(' + v.toFixed(2) + ')' : 'none'; }   /* свет на месте причала: в тени и ночью темнеет вместе с миром, у огня светлее */
      /* сваи до дна: настил стоит на них, а не висит над водой (под водой их притеняет сама вода) */
      const yd = o.y * 2, bot = (x) => { let y = o.y + 1; while (y < S.H - 1 && y < o.y + 40 && !solid(y * S.W + x)) y++; return y * 2; };
      for (let q = 0; q < o.placed; q += 3) {
        const x = deckX(o, q), px = x * 2 + (o.dir > 0 ? 0 : 1), b = bot(x);
        const wt = water((o.y + 1) * S.W + x); c.fillStyle = wt ? '#1c2438' : '#2a170e'; c.fillRect(px - 1, yd + 2, 3, b - yd - 2); c.fillStyle = wt ? '#506a80' : '#7a5030'; c.fillRect(px, yd + 2, 1, b - yd - 2);   /* под водой — мокрые, в синеву */
        if (q + 3 < o.placed) { const px2 = deckX(o, q + 3) * 2 + (o.dir > 0 ? 0 : 1), h = Math.min(8, b - yd - 3); c.fillStyle = wt ? '#34465e' : '#4a2c18'; for (let k = 0; k <= 6; k++) { const xx = Math.round(px + (px2 - px) * k / 6); c.fillRect(xx, yd + 3 + Math.round(h * k / 6), 1, 1); c.fillRect(xx, yd + 3 + h - Math.round(h * k / 6), 1, 1); } }   /* распорки крестом */
      }
      for (let q = 0; q < o.placed; q++) {
        const x = deckX(o, q), i = o.y * S.W + x; if (S.A.type[i] !== E.WOOD) continue;
        for (let s = 0; s < 2; s++) { const px = x * 2 + s, seam = ((px + o.id) % 5) === 0;
          c.fillStyle = '#2a170e'; c.fillRect(px, yd - 2, 1, 1); c.fillRect(px, yd + 2, 1, 1);
          c.fillStyle = seam ? '#5a3820' : '#d8a868'; c.fillRect(px, yd - 1, 1, 1);
          c.fillStyle = seam ? '#4a2c18' : (px & 1 ? '#a8743e' : '#b07c44'); c.fillRect(px, yd, 1, 1);
          c.fillStyle = '#6a4224'; c.fillRect(px, yd + 1, 1, 1); }
      }
      if (!o.done) continue;
      /* перила: столбики и провисающая верёвка */
      const xa = deckX(o, 0) * 2, xb = deckX(o, o.len - 1) * 2, y0 = o.y * 2 - 10;
      for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x += 12) { c.fillStyle = '#2a170e'; c.fillRect(x - 1, y0, 3, 10); c.fillStyle = '#8a5a32'; c.fillRect(x, y0 + 1, 1, 8); }
      c.fillStyle = '#c8a46a'; for (let x = Math.min(xa, xb); x < Math.max(xa, xb); x++) { const ph = ((x - Math.min(xa, xb)) % 12) / 12; c.fillRect(x, y0 + 2 + Math.round(Math.sin(ph * Math.PI) * 2), 1, 1); }
      const endX = deckX(o, o.len - 1) * 2;
      /* кнехт на краю и буёк на воде, привязанный верёвкой */
      const kx = endX - o.dir * 3; c.fillStyle = '#1e1410'; c.fillRect(kx - 2, yd - 6, 5, 4); c.fillStyle = '#5a5050'; c.fillRect(kx - 1, yd - 5, 3, 3); c.fillStyle = '#8a8080'; c.fillRect(kx - 1, yd - 5, 1, 1);
      const by = img('buoy'), sy = (o.y + 1) * 2, bob = Math.round(Math.sin(T / 20 + o.id) * 1);
      if (by && by.width && water((o.y + 1) * S.W + deckX(o, o.len - 1) + o.dir * 7)) {
        const bx = endX + o.dir * 14, bt = sy - Math.round(by.height * .6) + bob;
        c.fillStyle = '#c8a46a'; for (let k = 1; k < 12; k++) { const t = k / 12; c.fillRect(Math.round(kx + (bx - kx) * t), Math.round(yd - 4 + (bt + 2 - yd + 4) * t + Math.sin(t * Math.PI) * 3), 1, 1); }
        draw1(c, 'buoy', bx - (by.width >> 1), bt);
      }
    }
    for (const o of bridges) {
      if (!o.placed) continue;
      { const L = lightAt ? lightAt(Math.round((o.xL + o.xR) / 2), o.y - 2) : amb, v = L ? Math.max(.25, Math.min(1.1, (L[0] + L[1] + L[2]) / 3)) : 1; c.filter = v < .97 || v > 1.03 ? 'brightness(' + v.toFixed(2) + ')' : 'none'; }
      const yd = o.y * 2;
      for (let q = 0; q < o.placed; q++) {
        const x = plankX(o, q); if (S.A.type[o.y * S.W + x] !== E.WOOD) continue;
        for (let s = 0; s < 2; s++) { const px = x * 2 + s, seam = ((px + o.id) % 4) === 0;
          c.fillStyle = '#2a170e'; c.fillRect(px, yd - 2, 1, 1); c.fillRect(px, yd + 2, 1, 1);
          c.fillStyle = seam ? '#5a3820' : '#d8a868'; c.fillRect(px, yd - 1, 1, 1);
          c.fillStyle = seam ? '#4a2c18' : (px & 1 ? '#a8743e' : '#b07c44'); c.fillRect(px, yd, 1, 1);
          c.fillStyle = '#6a4224'; c.fillRect(px, yd + 1, 1, 1); }
      }
      if (!o.done) continue;
      /* столбики на краях и две провисающие верёвки-перила; под настилом — подкосы в стенки ямы */
      const xa = o.xL * 2 + 1, xb = o.xR * 2, top = yd - 11, span = xb - xa;
      for (const x of [xa, xb]) { c.fillStyle = '#2a170e'; c.fillRect(x - 1, top - 1, 3, yd - top + 1); c.fillStyle = '#8a5a32'; c.fillRect(x, top, 1, yd - top - 1); c.fillStyle = '#c8a46a'; c.fillRect(x - 1, top - 1, 3, 1); }
      const sag = Math.min(5, 1 + span / 10);
      c.fillStyle = '#c8a46a';
      for (let x = xa + 1; x < xb; x++) { const t = (x - xa) / span, d = Math.sin(t * Math.PI); c.fillRect(x, top + 1 + Math.round(d * sag), 1, 1); c.fillRect(x, top + 6 + Math.round(d * sag * .6), 1, 1); }
      c.fillStyle = '#8a6a3e'; for (let x = xa + 6; x < xb - 3; x += 6) { const t = (x - xa) / span, d = Math.sin(t * Math.PI); for (let y = top + 2 + Math.round(d * sag); y < yd - 2; y++) c.fillRect(x, y, 1, 1); }   /* вертикальные стропы до настила */
      c.fillStyle = '#4a2c18'; for (let k = 0; k < 7; k++) { c.fillRect(xa + 1 + k, yd + 3 + k, 1, 1); c.fillRect(xb - 1 - k, yd + 3 + k, 1, 1); }
    }
    { const br2 = amb ? (amb[0] + amb[1] + amb[2]) / 3 : 1; c.filter = br2 < .97 ? 'brightness(' + br2.toFixed(2) + ')' : 'none'; }
    c.filter = 'none';
  }
  /* свет фонарей в шахтах ночью */
  function lights(fn, night) { for (const r of rods) if (r.hit > 0) fn(r.x, r.g - ROD_H, 1.6 * r.hit / 30, 1.5 * r.hit / 30, 1 * r.hit / 30); if (night < .05) return; for (const m of mines) m.steps.forEach(([x, y], k) => { if (k % 7 === 5) fn(x, y - 10, .8 * night, .6 * night, .3 * night); }); for (const m of mines) fn(m.x0 + m.dir * 3, m.g - 10, .6 * night, .45 * night, .2 * night); }
  function exportState() { return { mines, docks, bridges, rods, gardens, lifts, chests, nextId, birdId }; }
  function importState(d) { for (const [L, k] of [[mines, 'mines'], [docks, 'docks'], [bridges, 'bridges'], [rods, 'rods'], [gardens, 'gardens'], [lifts, 'lifts'], [chests, 'chests']]) { L.length = 0; for (const o of d[k] || []) L.push(o); } birds.length = 0; arrows.length = 0; nextId = d.nextId || 1; birdId = d.birdId || 1; ver++; graveSig = ''; }
  return { scar, scarNear, blastLifts: (cx, cy, R) => { for (const l of lifts.slice()) for (const [x, y] of [[l.x, l.y], [l.x2, l.y2]]) if (Math.hypot(x - cx, y - 6 - cy) < R + 4) { breakLift(l, 'взрыв'); break; } }, chests, chestFor, openChest, lifts, newLift, liftById, removeLift, useLift, touch: () => { ver++; }, beamsLeft, takeBeam, removeMine, gateX, aim, exportState, importState, gardens, gardenJob, bedOf, bedDo, CROP_RU, birds, birdNear, birdById, takeBird, shoot, mines, docks, rods, benches, benchNear, rodSite, buildRod, rodFor, mineNear, newMine, addStep, findShore, newDock, buildDock, bridges, fell, buildBridge, bridgeStand, fishSpot, shootAt, step, clear, drawBg, drawFg, lights, get ver() { return ver; } };
})();
