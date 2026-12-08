/* Тестовый бот: проверяет, можно ли перелететь с перекладины A на перекладину B (отдельный экземпляр Game, без интерфейса).
   Перебирает время раскачки, угол отпускания и позу в полёте. Возвращает лучшие попытки (время от старта до хвата). */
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
          if (vx > 0 && phi >= rel && phi < rel + 0.35) {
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
