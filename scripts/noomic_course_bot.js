/* Бот трасс испытаний Noomic Bot — инструмент разработки, в игру не входит (сборка его не берёт).
   Нужен, когда меняешь трассу в games/noomicbot/content.js: находит прохождение, по которому считаются медали (MED)
   и запись призрака (GHD, GHT). Физика в боте та же, что в игре (отдельный экземпляр Game, шаг 1/120 с).

   Как пользоваться:
   1) python scripts/build_noomic_plus.py --debug <папка>/nb_dbg.html, открыть файл через локальный сервер
      (python -m http.server <порт> --directory <папка>), вставить этот файл целиком в консоль страницы.
   2) const i=MAPS.findIndex(m=>m.name==="sp_chal3"); __go(i) — ищет цепочку прыжков. Один вызов работает ~25 с;
      если вернул "partial", вызвать __go(i) ещё раз (продолжит с того же места), пока не вернёт total.
      Не находит — смотреть why/near в ответе: обычно прыжок слишком длинный или высокий (вверх больше ~1 м — тяжело).
   3) __ghd(window["__s"+i]) → {GHD, GHT}: строка нажатий и время до хвата финиша — вставить в GHD и GHT в content.js.
      Медали (MED в content.js): золото ≈ GHT×1.1, серебро ×1.6, бронза ×2.6.
   4) Проверка в игре: mapIdx=i;si=0;startGame(); затем __play(window["__s"+i]) — таймер испытания покажет то же время.
   Если браузерная панель скрыта, кадры не идут: __capture() перехватывает requestAnimationFrame, __drive(n) прокручивает n кадров. */
window.__bot = (function () {
  const DT = 1 / 120;
  function mkGame(mi, fromBar, dir) {
    const G = new Game(MAPS);
    G.loadMap(mi);
    G.spawnList = () => [{ t: "bar", i: fromBar, f: dir }];
    G.spawn(0);
    G.drain();
    return G;
  }
  function key(G, k, v) {
    const was = G.inp[k];
    G.inp[k] = v;
    if (v && !was) G.press(k);
    if (!v && was) G.releaseKey(k);
  }
  // one trial: hold arch for pump seconds, then release when body angle from bottom (toward dir) crosses rel (moving toward dir)
  function trial(mi, a, b, pump, rel, pose, opts) {
    opts = opts || {};
    const G0 = new Game(MAPS); G0.loadMap(mi);
    const bx = G0.M.bars;
    const dir = Math.sign(bx[b].x - bx[a].x) || 1;
    const G = mkGame(mi, a, dir);
    const target = G.bars[b];
    let t = 0, released = -1, res = null, minD = 99, apex = -99;
    const maxT = pump + (opts.wait || 6) + 3;
    key(G, "arch", true);
    while (t < maxT) {
      if (released < 0) {
        if (t >= pump && G.st.mode === "bar") {
          const ang = G.barAngle() + Math.PI / 2; // 0 = прямо вниз
          const phi = Math.atan2(Math.sin(ang), Math.cos(ang)) * dir; // >0 = сторона цели
          const vx = G.com().vx * dir;
          if ((opts.anyDir ? (opts.back ? vx < 0 : true) : vx > 0) && phi >= rel && phi < rel + (opts.rs || 0.2) + 0.15) {
            key(G, "arch", false);
            key(G, "letgo", true);
            released = t;
          }
        }
        if (t > pump + (opts.wait || 6)) return { ok: false, why: "norelease" };
      } else {
        if (t - released > 0.03 && G.inp.letgo) key(G, "letgo", false);
        if (t - released > (opts.poseDelay || 0.08) && pose && !G.inp[pose]) key(G, pose, true);
        if (opts.poseOff && pose && t - released > opts.poseOff && G.inp[pose]) key(G, pose, false);
        if (G.B) { const tp = G.barPos(target); for (const h of ["armL", "armR"]) { const q = G.handPoint(h); const d = Math.hypot(q.x - tp.x, q.y - tp.y); if (d < minD) minD = d; } const c = G.com(); if (c.y > apex) apex = c.y; }
      }
      G.step(DT);
      t += DT;
      for (const e of G.drain()) {
        if (e.t === "regrab" && released >= 0) {
          if (G.st.bar === target) return { ok: true, t: +t.toFixed(2), flight: +(t - released).toFixed(2), flips: e.d.flips };
          return { ok: false, why: "otherbar", bar: G.bars.indexOf(G.st.bar), minD };
        }
        if (e.t === "spawn" || e.t === "fell" || e.t === "reset") return { ok: false, why: e.t, minD, apex };
      }
      if (released >= 0 && t - released > 3.2) return { ok: false, why: "timeout", mode: G.st.mode, minD, apex };
    }
    return { ok: false, why: "maxT" };
  }
  function search(mi, a, b, opts) {
    opts = opts || {};
    const pumps = opts.pumps || [1.5, 2.5, 3.5, 5, 7];
    const rels = [];
    for (let r = opts.r0 != null ? opts.r0 : -0.6; r <= (opts.r1 || 2.6); r += opts.rs || 0.2) rels.push(+r.toFixed(2));
    const poses = opts.poses || [null, "tuck", "straight", "pike"];
    const ok = [];
    let n = 0, near = null;
    for (const p of pumps) for (const r of rels) for (const ps of poses) {
      n++;
      const res = trial(mi, a, b, p, r, ps, opts);
      if (res.ok) ok.push(Object.assign({ pump: p, rel: r, pose: ps }, res));
      else if (res.minD != null && (!near || res.minD < near.minD)) near = Object.assign({ pump: p, rel: r, pose: ps }, res);
    }
    ok.sort((x, y) => x.t - y.t);
    return { tried: n, okN: ok.length, best: ok.slice(0, 3), near };
  }
  return { trial, search };
})();
"bot ready";

/* Цепочка: проходит трассу испытания от перекладины к перекладине одним прогоном (повтор записанных нажатий + перебор следующего прыжка).
   Возвращает время каждого прыжка и общее время от первого отпускания до хвата финиша — как таймер испытания. */
window.__chain = (function () {
  const DT = 1 / 120;
  function key(G, k, v) { const was = G.inp[k]; G.inp[k] = v; if (v && !was) G.press(k); if (!v && was) G.releaseKey(k); }
  function run(mi, order, tl, tlEnd, st, maxT) {
    const G = new Game(MAPS); G.loadMap(mi);
    const dir0 = Math.sign(G.M.bars[order[1]].x - G.M.bars[order[0]].x) || 1;
    G.spawnList = () => [{ t: "bar", i: order[0], f: dir0 }]; G.spawn(0); G.drain();
    let s = 0, ti = 0, rec = [], released = -1, firstRel = -1, seen = 0, prevPhi = null, armed = false, minD = 99;
    const target = st ? G.bars[st.b] : null, from = st ? G.bars[st.a] : null;
    const dir = st ? (Math.sign(G.bars[st.b].x - G.bars[st.a].x) || 1) : 1;
    const lim = Math.round((maxT || 12) / DT) + tlEnd;
    while (s < lim) {
      while (ti < tl.length && tl[ti][0] === s) { key(G, tl[ti][1], tl[ti][2]); rec.push(tl[ti]); ti++; }
      if (st && s >= tlEnd) {
        const k = s - tlEnd;
        if (released < 0) {
          if (k === 0 && st.pump && !G.inp.arch) { key(G, "arch", true); rec.push([s, "arch", true]); }
          if (k * DT >= (st.wait || 0) && G.st.mode === "bar" && G.st.bar === from) {
            const ang = G.barAngle() + Math.PI / 2, phi = Math.atan2(Math.sin(ang), Math.cos(ang)) * dir, vx = G.com().vx * dir;
            let okGap = true;
            if (st.gapMax && (G.M.bars[st.a].mv || G.M.bars[st.b].mv)) { const p1 = G.barPos(from), p2 = G.barPos(target); okGap = Math.abs(p2.x - p1.x) <= st.gapMax && p2.y - p1.y <= (st.upMax || 1); }
            const inWin = okGap && vx > 0 && phi >= st.rel && phi < st.rel + 0.35;
            if (inWin && !armed) { armed = true; if (seen++ >= (st.skip || 0)) {
              if (G.inp.arch) { key(G, "arch", false); rec.push([s, "arch", false]); }
              key(G, "letgo", true); rec.push([s, "letgo", true]); released = s; } }
            if (!inWin) armed = false;
          }
          if (k * DT > (st.wait || 0) + (st.maxPump || 12)) return { ok: false, why: "norelease" };
        } else {
          const kk = s - released;
          if (kk === 4 && G.inp.letgo) { key(G, "letgo", false); rec.push([s, "letgo", false]); }
          if (kk === 10 && st.pose) { key(G, st.pose, true); rec.push([s, st.pose, true]); }
          if (st.poseOff && kk === Math.round(st.poseOff / DT) && st.pose && G.inp[st.pose]) { key(G, st.pose, false); rec.push([s, st.pose, false]); }
          if (G.B && kk % 3 === 0) { const tp = G.barPos(target); for (const hh of ["armL", "armR"]) { const q = G.handPoint(hh), d = Math.hypot(q.x - tp.x, q.y - tp.y); if (d < minD) minD = d; } }
          if (kk > 3.2 / DT) return { ok: false, why: "timeout", minD };
        }
      }
      G.step(DT); s++;
      for (const e of G.drain()) {
        if (e.t === "release" && firstRel < 0) firstRel = s;
        if (st && s > tlEnd && e.t === "regrab") {
          if (G.st.bar === target || G.bars.indexOf(G.st.bar) === st.b) {
            /* отпустить позу при хвате, чтобы цепочка шла дальше без «залипшей» кнопки */
            for (const p of ["tuck", "straight", "pike", "arch"]) if (G.inp[p]) { key(G, p, false); rec.push([s, p, false]); }
            return { ok: true, step: s, tl: rec, firstRel };
          }
          return { ok: false, why: "otherbar", bar: G.bars.indexOf(G.st.bar), minD };
        }
        if (e.t === "spawn" || e.t === "fell" || e.t === "reset") return { ok: false, why: e.t, minD: released >= 0 ? minD : null };
      }
      if (!st && ti >= tl.length) return { ok: true, step: s, tl: rec, firstRel };
    }
    return { ok: false, why: "maxT" };
  }
  function chain(mi, opts) {
    opts = opts || {};
    const G0 = new Game(MAPS); G0.loadMap(mi);
    const fin = G0.M.chal ? G0.M.chal.finish : G0.M.bars.length - 1;
    const order = opts.order || [...Array(fin + 1).keys()];
    const rels = opts.rels || [0.2, 0.5, 0.8, 1.1, 1.4, 1.7];
    const poses = opts.poses || [null, "tuck", "straight"];
    const pumps = opts.pumps || [0, 1];
    const skips = opts.skips || [0, 1, 2];
    const combos = [];
    for (const skip of skips) for (const pump of pumps) for (const rel of rels) for (const pose of poses) combos.push({ skip, pump, rel, pose });
    /* S.alts[h] — все удачные варианты прыжка h (по времени), S.pick[h] — какой взят; при тупике — откат на прыжок назад */
    const S = opts.state || { tl: [], tlEnd: 0, firstRel: -1, hops: [], h: 0, ci: 0, ok: [], alts: [], pick: [], start: [0], back: 0 };
    const T0 = performance.now(), budget = opts.budget || 20000, maxBack = opts.maxBack || 12;
    const take = (h, k) => { const c = S.alts[h][k]; S.pick[h] = k; if (h === 0) S.firstRel = c.firstRel;
      S.hops[h] = { a: order[h], b: order[h + 1], t: +((c.step - S.start[h]) / 120).toFixed(2), pump: c.pump, rel: c.rel, pose: c.pose, skip: c.skip, alt: k };
      S.hops.length = h + 1; S.tl = c.tl; S.tlEnd = c.step; S.h = h + 1; S.start[h + 1] = c.step; S.ci = 0; S.ok = []; S.why = null; S.near = null };
    while (S.h < order.length - 1) {
      if (performance.now() - T0 > budget) return { partial: true, state: S, hops: S.hops, h: S.h, ci: S.ci, back: S.back };
      const a = order[S.h], b = order[S.h + 1];
      const cs = (opts.plan && opts.plan[S.h]) ? [opts.plan[S.h]] : combos;
      const c = cs[S.ci];
      const r = run(mi, order, S.tl, S.tlEnd, { a, b, pump: c.pump, rel: c.rel, pose: c.pose, skip: c.skip, wait: S.h === 0 ? (opts.wait0 || 0) : 0, gapMax: opts.gapMax || 4, upMax: opts.upMax || 1 }, opts.maxT);
      if (r.ok) S.ok.push(Object.assign(r, c));
      else if (opts.why) { const w = r.why + (r.bar != null ? ":" + r.bar : ""); S.why = S.why || {}; S.why[w] = (S.why[w] || 0) + 1; if (r.minD != null && (!S.near || r.minD < S.near.minD)) S.near = Object.assign({ minD: r.minD }, c); }
      S.ci++;
      const endOfSkip = S.ci >= cs.length || cs[S.ci].skip !== c.skip;
      if (endOfSkip && S.ok.length) {
        /* разные по времени хваты: близкие (±0.05 с) считаем одним */
        const list = S.ok.sort((x, y) => x.step - y.step).filter((x, k, arr) => k === 0 || x.step - arr[k - 1].step > 6).slice(0, 4);
        S.alts[S.h] = list; take(S.h, 0);
      } else if (S.ci >= cs.length) {
        /* тупик: берём следующий вариант предыдущего прыжка */
        let h = S.h - 1;
        while (h >= 0 && !(S.alts[h] && S.pick[h] + 1 < S.alts[h].length)) h--;
        if (h < 0 || S.back >= maxBack) return { fail: true, hop: S.h, a, b, hops: S.hops, why: S.why, near: S.near, state: S, back: S.back };
        S.back++; S.tl = h === 0 ? [] : S.alts[h - 1][S.pick[h - 1]].tl; S.tlEnd = S.start[h];
        take(h, S.pick[h] + 1);
      }
    }
    return { total: +((S.tlEnd - S.firstRel) / 120).toFixed(2), hops: S.hops, back: S.back, tl: S.tl, tlEnd: S.tlEnd };
  }
  return { chain, run };
})();
"chain ready";

/* ручные кадры (панель скрыта — rAF стоит; включить: __capture()) и пошаговый прогон цепочки с продолжением */
window.__capture = function () { if (!window.__q) { window.__q = new Set(); window.__R = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => { window.__q.add(cb); return 1 }; } return "rAF captured" };
window.__drive = function (n, dt) { dt = dt || 1000 / 60; let t = Math.max(window.__t || 0, performance.now()); for (let k = 0; k < n; k++) { t += dt; const cs = [...__q]; __q.clear(); if (!cs.includes(frame)) cs.push(frame); for (const c of cs) { try { c(t) } catch (e) { (window.__errs || (window.__errs = [])).push("drive:" + (e && e.stack || e)) } } } window.__t = t; return __q.size };
window.__go = function (mi, o) { const prev = window['__s' + mi]; const r = __chain.chain(mi, Object.assign({ wait0: 3.5, budget: 25000, skips: [0, 1, 2, 3, 4], why: true, maxT: 16 }, o || {}, prev && prev.partial ? { state: prev.state } : {})); window['__s' + mi] = r; const v = Object.assign({}, r); delete v.state; return JSON.stringify(v).slice(0, 2400) };
"helpers ready";

/* проиграть найденную цепочку в живой игре W (с таймером испытания, событиями и звуком) */
window.__play = function (res, upto) {
  const DT = 1 / 120, key = (G, k, v) => { const was = G.inp[k]; G.inp[k] = v; if (v && !was) G.press(k); if (!v && was) G.releaseKey(k); };
  const tl = res.tl, end = upto || res.tlEnd; let ti = 0;
  for (let s = 0; s < end; s++) { while (ti < tl.length && tl[ti][0] === s) { key(W, tl[ti][1], tl[ti][2]); ti++; } W.step(DT); handleEvents(); }
  return { mode: W.st.mode, ch: W.ch && { t: +W.ch.t.toFixed(2), done: W.ch.done, fin: W.ch.fin } };
};

/* цепочка → данные призрака для content.js: «шаг+буква», заглавная — нажал, строчная — отпустил */
window.__ghd = function (res) {
  const L = { arch: "a", letgo: "l", tuck: "t", straight: "s", pike: "p" };
  if (!res || !res.tl) return "нет цепочки: сначала __go(номер карты) до ответа с total";
  return { GHD: res.tl.map(([s, k, v]) => s + (v ? L[k].toUpperCase() : L[k])).join(","), GHT: res.total };
};
