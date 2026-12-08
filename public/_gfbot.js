/* Бот для проверки уровней: лучевой поиск (beam search) по копиям мотоцикла.
   Каждые CH тиков пробует несколько вариантов ввода, оставляет W лучших по продвижению,
   с разнообразием по корзинам (положение, угол, в воздухе). Возвращает время как в игре. */
window.BOT = (function () {
  const PXu = 16384;
  function cv(v) {
    if (Array.isArray(v)) { const a = new Array(v.length); for (let i = 0; i < v.length; i++) a[i] = cv(v[i]); return a; }
    if (v && typeof v === "object") { const o = {}; for (const k in v) o[k] = cv(v[k]); return o; }
    return v;
  }
  const SHARE = { T: 1, B: 1, R1: 1, R2: 1, view: 1 };
  function clone(b) {
    const c = Object.create(Bike.prototype);
    for (const k of Object.keys(b)) c[k] = SHARE[k] ? b[k] : cv(b[k]);
    return c;
  }
  function solve(L, o) {
    o = o || {};
    const T = trackOf(L), spec = bikeSpec(o.bike || 0), soft = o.soft !== false;
    const ACT = o.act || [1, 5, 9, 0, 4, 8, 2], CH = o.ch || 6, W = o.w || 24, MAXT = o.max || 9000;
    const root = new Bike(T, spec, soft);
    const fx = T.pts[T.finI][0] / 8192, sx0 = T.pts[T.startI][0] / 8192;
    let beam = [{ b: root, run: false, time: 0, p: null, a: -1, x: 0 }], best = null, it = 0, far = 0, tot = 0, ded = 0, minAlive = 1, hard = 0;
    for (; it * CH < MAXT; it++) {
      const next = [];
      for (const s of beam) for (const a of ACT) {
        const b = clone(s.b);
        let run = s.run, time = s.time, dead = false, fin = 0;
        for (let k = 0; k < CH; k++) {
          b.input(!!(a & 1), !!(a & 2), !!(a & 4), !!(a & 8));
          if (run) time += 20;
          const r = b.step();
          if (r === 4) { time = 0; run = false; continue; }
          run = true;
          if (r === 3 || r === 5) { dead = true; break; }
          if (r === 1 || r === 2) { fin = r; if (r === 2) time -= 10; break; }
        }
        tot++;
        if (dead) { ded++; continue; }
        b.snap();
        const n = { b, run, time, p: s, a };
        if (fin) { if (!best || time < best.time) best = n; continue; }
        const v = b.view, x = Math.max(v[1].x, v[2].x) / 2 / 8192;
        n.x = x;
        n.ang = Math.atan2(v[1].y - v[2].y, v[1].x - v[2].x);
        n.sc = x + (v[0].vx / PXu) * 0.06;
        next.push(n);
      }
      if (best) break;
      if (!next.length) break;
      if (it > 10) { const al = next.length / (beam.length * ACT.length); minAlive = Math.min(minAlive, al); if (al < 0.5) hard++; }
      next.sort((p, q) => q.sc - p.sc);
      const seen = new Set(), nb = [];
      for (const n of next) {
        const key = Math.round(n.x / 3) + ":" + Math.round(n.ang / 0.35) + ":" + (n.b.air > 3 ? 1 : 0);
        if (seen.has(key)) continue;
        seen.add(key); nb.push(n);
        if (nb.length >= W) break;
      }
      beam = nb;
      far = Math.max(far, beam[0].x);
    }
    const st = { crash: +(ded / Math.max(1, tot)).toFixed(3), minAlive: +minAlive.toFixed(2), hard };
    if (!best) return Object.assign({ ok: false, far: Math.round(far - sx0), len: Math.round(fx - sx0), ticks: it * CH }, st);
    const acts = [];
    for (let n = best; n && n.a >= 0; n = n.p) acts.push(n.a);
    acts.reverse();
    return Object.assign({ ok: true, time: best.time, len: Math.round(fx - sx0), acts, ch: CH }, st);
  }
  /* фоновый прогон по списку уровней, результаты в BOT.res */
  const res = {};
  let busy = false;
  async function runAll(ids, o) {
    busy = true;
    for (const id of ids) {
      const L = CAMPAIGN.find(l => l.id === id);
      if (!L) continue;
      const t0 = performance.now();
      const r = solve(L, o);
      r.ms = Math.round(performance.now() - t0);
      delete r.acts;
      res[id + (o && o.tag ? "@" + o.tag : "")] = r;
      await new Promise(f => setTimeout(f, 30));
    }
    busy = false;
  }
  return { solve, clone, runAll, res, get busy() { return busy; } };
})();
"bot ready";
