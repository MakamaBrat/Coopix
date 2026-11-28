"use strict";
/* Аппликатуры аккордов: словарь открытых форм для стандартного строя + поиск для любого строя и любого аккорда */
(function (GT) {
  const th = GT.th;
  const STD = th.TUNINGS.standard.n;

  /* формы от 6-й струны к 1-й, x — заглушена */
  const DICT_SRC = {
    C: "x32010", Cmaj7: "x32000", C7: "x32310", Cadd9: "x32033", Csus2: "x30013", Csus4: "x33011", C6: "x32210", C5: "x355xx",
    Cm: "x35543", Cm7: "x35343", Cdim: "x3454x", "C/G": "332010", "C/E": "032010",
    D: "xx0232", Dm: "xx0231", D7: "xx0212", Dmaj7: "xx0222", Dm7: "xx0211", Dsus2: "xx0230", Dsus4: "xx0233", D6: "xx0202", D5: "xx023x",
    Dm6: "xx0201", "D/F#": "200232", "D/A": "x00232",
    E: "022100", Em: "022000", E7: "020100", Em7: "022030", Emaj7: "021100", Esus4: "022200", E5: "022xxx", Em6: "022020", E6: "022120",
    F: "133211", Fmaj7: "xx3210", Fm: "133111", F7: "131211", Fm7: "131111",
    G: "320003", G7: "320001", Gmaj7: "320002", Gsus4: "330013", G6: "320000", Gadd9: "320203", G5: "355xxx",
    Gm: "355333", Gm7: "353333", "G/B": "x20003",
    A: "x02220", Am: "x02210", A7: "x02020", Am7: "x02010", Amaj7: "x02120", Asus2: "x02200", Asus4: "x02230", A7sus4: "x02030",
    A6: "x02222", Am6: "x02212", A5: "x022xx", Aadd9: "x02420", "Am/G": "302210",
    B: "x24442", Bm: "x24432", B7: "x21202", Bm7: "x20202", Bsus4: "x24452", Bdim: "x2343x",
    Bb: "x13331", Bbmaj7: "x13231", Bbm: "x13321",
    "F#": "244322", "F#m": "244222", "F#7": "242322", "C#m": "x46654", "C#7": "x46464", "G#m": "466444",
    Eb: "x68886", Ebm: "x68766", Ab: "466544",
  };
  const parseShape = (s) => s.split("").map((c) => (c === "x" ? -1 : parseInt(c, 36)));
  const DICT = new Map();
  for (const name in DICT_SRC) {
    const c = th.parseChord(name);
    if (c) DICT.set(c.root + "|" + c.q + "|" + (c.bass == null ? "" : c.bass), parseShape(DICT_SRC[name]));
  }

  function fingers(fr) {
    const fretted = fr.filter((f) => f > 0);
    if (!fretted.length) return { n: 0, barre: null };
    const min = Math.min(...fretted);
    const at = [];
    fr.forEach((f, i) => f === min && at.push(i));
    let barre = null;
    if (at.length >= 2) {
      const a = at[0], b = at[at.length - 1];
      let ok = true;
      for (let i = a; i <= b; i++) if (fr[i] === 0) ok = false;
      for (let i = b + 1; i < 6; i++) if (fr[i] === 0) ok = false;
      if (ok) barre = { fret: min, from: a, to: b };
    }
    const n = barre ? 1 + fretted.filter((f) => f > min).length : fretted.length;
    return { n, barre };
  }

  function score(fr, ch, tones, opt) {
    const snd = [];
    fr.forEach((f, i) => f >= 0 && snd.push(i));
    if (snd.length < opt.minStrings) return null;
    const bassPc = ch.bass != null ? ch.bass : ch.root;
    if ((opt.tun[snd[0]] + fr[snd[0]]) % 12 !== bassPc) return null;
    const have = new Set(snd.map((i) => (opt.tun[i] + fr[i]) % 12));
    for (const t of opt.required) if (!have.has(t)) return null;
    for (const p of have) if (!tones.has(p)) return null;
    const fretted = fr.filter((f) => f > 0);
    const min = fretted.length ? Math.min(...fretted) : 0, max = fretted.length ? Math.max(...fretted) : 0;
    const span = fretted.length ? max - min : 0;
    if (span > 3) return null;
    const fg = fingers(fr);
    if (fg.n > 4) return null;
    let inner = 0;
    for (let i = snd[0]; i <= snd[snd.length - 1]; i++) if (fr[i] < 0) inner++;
    if (inner > 1) return null;
    const lowMuted = snd[0];
    const highMuted = 5 - snd[snd.length - 1];
    let s = span * 0.6 + (min > 0 ? min * 0.22 : 0) + inner * 3 + lowMuted * 0.35 + highMuted * 0.9 + (6 - snd.length) * 0.25;
    s += fg.n * 0.3 + (fg.barre ? 0.7 : 0);
    if (!have.has((ch.root + 7) % 12) && th.QUAL[ch.q].includes(7)) s += 0.5;
    if (max > 12) s += 2;
    return s;
  }

  function search(ch, tun, minStrings) {
    const ints = th.QUAL[ch.q];
    const tones = new Set(ints.map((i) => (ch.root + i) % 12));
    if (ch.bass != null) tones.add(ch.bass);
    const required = new Set(tones);
    if (ints.length >= 3 && ints.includes(7)) required.delete((ch.root + 7) % 12);
    const opt = { tun, required, minStrings };
    const found = new Map();
    const cur = [0, 0, 0, 0, 0, 0];
    for (let start = 0; start <= 12; start++) {
      const lo = Math.max(1, start), hi = start + 3;
      const opts = tun.map((open) => {
        const o = [-1];
        if (tones.has(open % 12)) o.push(0);
        for (let f = lo; f <= hi; f++) if (tones.has((open + f) % 12)) o.push(f);
        return o;
      });
      (function dfs(i) {
        if (i === 6) {
          const key = cur.join(",");
          if (found.has(key)) return;
          const sc = score(cur, ch, tones, opt);
          if (sc != null) found.set(key, { f: cur.slice(), s: sc });
          return;
        }
        for (const f of opts[i]) {
          cur[i] = f;
          dfs(i + 1);
        }
      })(0);
    }
    return Array.from(found.values()).sort((a, b) => a.s - b.s);
  }

  const vCache = new Map();
  /* список аппликатур (лучшая первая) для названия аккорда и строя (массив MIDI 6→1) */
  function voicings(name, tun) {
    tun = tun || STD;
    const key = name + "@" + tun.join(",");
    if (vCache.has(key)) return vCache.get(key);
    const ch = th.parseChord(name);
    let out = [];
    if (ch) {
      /* строй, сдвинутый целиком (на полтона/тон ниже) — те же формы */
      const d = tun[0] - STD[0];
      const uniform = tun.every((m, i) => m - STD[i] === d);
      if (uniform) {
        const sh = ((-d % 12) + 12) % 12;
        const k = (ch.root + sh) % 12 + "|" + ch.q + "|" + (ch.bass == null ? "" : (ch.bass + sh) % 12);
        if (DICT.has(k)) out.push({ f: DICT.get(k).slice(), s: -1 });
      }
      const minS = th.QUAL[ch.q].length <= 2 ? 2 : 4;
      let res = search(ch, tun, minS);
      if (!res.length) res = search(ch, tun, 3);
      if (!res.length && ch.bass != null) res = search({ root: ch.root, q: ch.q, bass: null }, tun, 3);
      for (const r of res) {
        if (out.length >= 6) break;
        if (out.some((o) => o.f.join() === r.f.join())) continue;
        /* разнообразие: не больше двух вариантов на одной позиции */
        const pos = Math.min(...r.f.filter((x) => x > 0).concat([99]));
        if (out.filter((o) => Math.min(...o.f.filter((x) => x > 0).concat([99])) === pos).length >= 2) continue;
        out.push(r);
      }
    }
    out = out.map((o) => ({ f: o.f }));
    vCache.set(key, out);
    return out;
  }

  /* SVG-схема аккорда. v.f — лады 6→1, -1 = заглушена. opts: {w, lefty} */
  function diagram(v, opts) {
    opts = opts || {};
    const W = opts.w || 64;
    const f = opts.lefty ? v.f.slice().reverse() : v.f;
    const fretted = f.filter((x) => x > 0);
    const max = fretted.length ? Math.max(...fretted) : 0;
    const min = fretted.length ? Math.min(...fretted) : 0;
    const base = max <= 5 ? 1 : min;
    const rows = 5;
    const padL = 12, padT = 13;
    const sx = (W - padL - 6) / 5, sy = sx * 1.12;
    const H = padT + rows * sy + 4;
    const X = (i) => padL + i * sx;
    let s = '<svg class="cd" viewBox="0 0 ' + W + " " + H.toFixed(1) + '" width="' + W + '" height="' + H.toFixed(0) + '">';
    for (let i = 0; i < 6; i++) s += '<line x1="' + X(i) + '" y1="' + padT + '" x2="' + X(i) + '" y2="' + (padT + rows * sy) + '" class="cd-s"/>';
    for (let r = 0; r <= rows; r++) {
      const y = padT + r * sy;
      s += '<line x1="' + X(0) + '" y1="' + y + '" x2="' + X(5) + '" y2="' + y + '" class="' + (r === 0 && base === 1 ? "cd-nut" : "cd-f") + '"/>';
    }
    if (base > 1) s += '<text x="' + (padL - 4) + '" y="' + (padT + sy * 0.68) + '" class="cd-b" text-anchor="end">' + base + "</text>";
    const fg = fingers(f);
    if (fg.barre && fg.barre.to - fg.barre.from >= 1) {
      const y = padT + (fg.barre.fret - base + 0.5) * sy;
      s += '<rect x="' + (X(fg.barre.from) - sx * 0.32) + '" y="' + (y - sx * 0.3) + '" width="' + (X(fg.barre.to) - X(fg.barre.from) + sx * 0.64) + '" height="' + sx * 0.6 + '" rx="' + sx * 0.3 + '" class="cd-d"/>';
    }
    f.forEach((x, i) => {
      if (x < 0) {
        s += '<text x="' + X(i) + '" y="' + (padT - 4) + '" class="cd-m" text-anchor="middle">×</text>';
      } else if (x === 0) {
        s += '<circle cx="' + X(i) + '" cy="' + (padT - 6.5) + '" r="' + sx * 0.24 + '" class="cd-o"/>';
      } else if (!(fg.barre && x === fg.barre.fret && i >= fg.barre.from && i <= fg.barre.to && fg.barre.to - fg.barre.from >= 1)) {
        s += '<circle cx="' + X(i) + '" cy="' + (padT + (x - base + 0.5) * sy) + '" r="' + sx * 0.33 + '" class="cd-d"/>';
      }
    });
    return s + "</svg>";
  }

  GT.chords = { voicings, diagram, fingers };
})(window.GT);
