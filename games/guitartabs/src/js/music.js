"use strict";
/* Разбор табулатур и текстов с аккордами, построение временной шкалы (события в долях-четвертях) */
(function (GT) {
  const th = GT.th;
  const DUR = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25, t: 1 / 3, x: 1 / 6 };
  const R6 = (x) => Math.round(x * 1e6) / 1e6;

  /* Такт во внутреннем формате: "e 6/0 6/2 q 5/0+4/2 r". Длительность (w h q e s t x, с точкой — пунктир) действует до следующей. */
  function parseBar(str) {
    let d = 1, b = 0;
    const ev = [];
    for (const tok of str.trim().split(/\s+/)) {
      if (!tok) continue;
      const m = /^([whqestx])(\.?)$/.exec(tok);
      if (m) {
        d = DUR[m[1]] * (m[2] ? 1.5 : 1);
        continue;
      }
      if (tok === "r") {
        b = R6(b + d);
        continue;
      }
      const notes = tok.split("+").map((n) => {
        const mm = /^([1-6])\/(\d{1,2}|x)$/.exec(n);
        if (!mm) throw new Error("bad note " + n + " in " + str);
        return { s: +mm[1], f: mm[2] === "x" ? -1 : +mm[2] };
      });
      ev.push({ beat: b, dur: d, notes });
      b = R6(b + d);
    }
    return { beats: b, ev };
  }

  /* ---------- ASCII-табы (как на сайтах с табами) ---------- */
  const TAB_BODY = /^[-\d|xX~hpbrs\/\\()<>^*.=v ]+$/;
  function stripRow(l) {
    const m = /^\s*(?:[A-Ga-g][#b]?)?\s*[|:]/.exec(l);
    if (m) return l.slice(m[0].length);
    return l.replace(/^\s*[A-Ga-g][#b]?\s+/, "");
  }
  function isTabLine(l) {
    const body = stripRow(l).replace(/\s+$/, "");
    return body.length >= 4 && (body.match(/-/g) || []).length >= 3 && TAB_BODY.test(body);
  }
  function cleanName(l) {
    return l.trim().replace(/^\[|\]$/g, "").replace(/^\{|\}$/g, "").replace(/:$/, "").trim();
  }

  function parseAscii(text, beatsPerBar) {
    beatsPerBar = beatsPerBar || 4;
    const L = String(text || "").replace(/\t/g, "    ").split(/\r?\n/);
    const sections = [];
    let cur = null, pendingName = null;
    const section = () => {
      if (!cur || pendingName != null) {
        cur = { name: pendingName != null ? pendingName : GT.t("Часть", "Part") + " " + (sections.length + 1), bars: [] };
        sections.push(cur);
        pendingName = null;
      }
      return cur;
    };
    for (let i = 0; i < L.length; i++) {
      if (isTabLine(L[i])) {
        let j = i;
        while (j < L.length && isTabLine(L[j])) j++;
        if (j - i >= 6) {
          const bars = block(L.slice(i, i + 6).map(stripRow), beatsPerBar);
          if (bars.length) section().bars.push(...bars);
        }
        i = j - 1;
        continue;
      }
      const t = L[i].trim();
      if (t && t.length <= 40 && !th.isChordLine(t) && !/^[-=_*]+$/.test(t)) pendingName = cleanName(t) || null;
    }
    return sections.filter((s) => s.bars.length);
  }

  function block(rows, beats) {
    const W = Math.max(...rows.map((r) => r.length));
    const barCols = [];
    for (let c = 0; c < W; c++) if (rows.filter((r) => r[c] === "|").length >= 4) barCols.push(c);
    const segs = [];
    let a = 0;
    for (const c of barCols) {
      if (c - a >= 2) segs.push([a, c]);
      a = c + 1;
    }
    if (W - a >= 3) {
      if (!barCols.length && W - a > 24) for (let s = a; s < W; s += 16) segs.push([s, Math.min(W, s + 16)]);
      else segs.push([a, W]);
    }
    const bars = [];
    for (const [s, e] of segs) {
      const at = new Map();
      const raw = [];
      rows.forEach((r, ri) => {
        const str = ri + 1;
        for (let c = s; c < e && c < r.length; c++) {
          const ch = r[c];
          let note = null, w = 1;
          if (ch >= "0" && ch <= "9") {
            let num = ch;
            const nx = r[c + 1];
            if (c + 1 < e && nx >= "0" && nx <= "9" && +(ch + nx) <= 24) {
              num += nx;
              w = 2;
            }
            note = { s: str, f: +num };
          } else if (ch === "x" || ch === "X") note = { s: str, f: -1 };
          if (note) {
            raw.push({ c, note });
            c += w - 1;
          }
        }
      });
      /* обычно такт начинается с 1–2 чёрточек: отсчитываем позиции от них; сетка — 1/12 доли (шестнадцатые и триоли) */
      const lead = raw.length ? Math.min(2, Math.min(...raw.map((x) => x.c)) - s) : 0;
      const span = Math.max(1, e - s - lead);
      raw.forEach(({ c, note }) => {
        const q = Math.min(beats - 1 / 12, Math.round(((c - s - lead) / span) * beats * 12) / 12);
        const arr = at.get(q) || [];
        if (!arr.some((n) => n.s === note.s)) arr.push(note);
        at.set(q, arr);
      });
      const keys = Array.from(at.keys()).sort((x, y) => x - y);
      const ev = keys.map((k, i) => ({ beat: k, dur: (i + 1 < keys.length ? keys[i + 1] : beats) - k, notes: at.get(k) }));
      bars.push({ beats, ev });
    }
    while (bars.length && !bars[bars.length - 1].ev.length) bars.pop();
    return bars;
  }

  /* таймлайн → ASCII (для «копии в Мои песни») */
  function toAscii(tl) {
    const names = ["e", "B", "G", "D", "A", "E"];
    let out = "";
    tl.sections.forEach((S) => {
      out += "[" + S.name + "]\n";
      for (let i = 0; i < S.bars.length; i += 4) {
        const rows = names.map((n) => n + "|");
        S.bars.slice(i, i + 4).forEach((B) => {
          const slots = Math.max(1, Math.round(B.beats * 4));
          const cells = names.map(() => new Array(slots).fill("--"));
          B.ev.forEach((ix) => {
            const e = tl.events[ix];
            const k = Math.min(slots - 1, Math.round((e.beat - B.start) * 4));
            e.notes.forEach((n) => {
              const v = n.f < 0 ? "x" : String(n.f);
              cells[n.s - 1][k] = v.length > 1 ? v : v + "-";
            });
          });
          for (let r = 0; r < 6; r++) rows[r] += "-" + cells[r].join("") + "|";
        });
        out += rows.join("\n") + "\n\n";
      }
    });
    return out.trim() + "\n";
  }

  /* ---------- текст с аккордами ---------- */
  /* «аккорды над текстом» → ChordPro ([Am]текст) */
  function convertOverLyrics(text) {
    const L = String(text || "").replace(/\t/g, "    ").split(/\r?\n/);
    const out = [];
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      if (!/\[[^\]]+\]/.test(l) && th.isChordLine(l)) {
        const toks = [];
        l.replace(/\S+/g, (m, idx) => {
          const t = m.replace(/^\(|\)$/g, "");
          if (th.parseChord(m)) toks.push([idx, m]);
          else if (th.parseChord(t)) toks.push([idx, t]);
        });
        const nx = L[i + 1];
        const lyric = nx != null && nx.trim() && !th.isChordLine(nx) && !/^\s*[[{]/.test(nx) && !/:\s*$/.test(nx.trim()) && !isTabLine(nx);
        if (lyric) {
          let s = nx;
          for (let k = toks.length - 1; k >= 0; k--) {
            const [idx, c] = toks[k];
            if (s.length < idx) s = s + " ".repeat(idx - s.length);
            s = s.slice(0, idx) + "[" + c + "]" + s.slice(idx);
          }
          out.push(s.replace(/\s+$/, ""));
          i++;
        } else out.push(toks.map((t) => "[" + t[1] + "]").join(" "));
      } else out.push(l);
    }
    return out.join("\n");
  }

  const SEC_WORDS = /^(intro|verse|chorus|pre-?chorus|bridge|outro|solo|interlude|refrain|ending|coda|instrumental|вступление|куплет|припев|бридж|проигрыш|соло|кода|концовка|финал)\b/i;
  function parseSheet(text) {
    const src = convertOverLyrics(text);
    const meta = {};
    const sections = [];
    let cur = null;
    const sec = (name) => {
      cur = { name: name || "", lines: [] };
      sections.push(cur);
      return cur;
    };
    for (const raw of src.split(/\r?\n/)) {
      const l = raw.replace(/\s+$/, "");
      const t = l.trim();
      let m;
      if ((m = /^\{\s*([a-z_]+)\s*:\s*(.*?)\s*\}$/i.exec(t))) {
        const k = m[1].toLowerCase(), v = m[2];
        if (k === "c" || k === "comment" || k === "section") sec(v);
        else meta[k === "t" ? "title" : k === "st" ? "artist" : k] = v;
        continue;
      }
      if ((m = /^\{\s*(soc|start_of_chorus|sov|start_of_verse|sob|start_of_bridge)\s*\}$/i.exec(t))) {
        const k = m[1].toLowerCase();
        sec(k.indexOf("c") >= 0 && k !== "sob" ? GT.t("Припев", "Chorus") : k.indexOf("b") >= 0 ? GT.t("Бридж", "Bridge") : GT.t("Куплет", "Verse"));
        continue;
      }
      if (/^\{\s*(eoc|end_of_\w+|eov|eob)\s*\}$/i.test(t)) continue;
      if ((m = /^\{([^:{}]+)\}$/.exec(t)) || ((m = /^\[([^\]]+)\]$/.exec(t)) && !th.parseChord(m[1].split(/[:*]/)[0]))) {
        sec(m[1].trim());
        continue;
      }
      if (t.length <= 30 && /:$/.test(t) && !/\[/.test(t) && SEC_WORDS.test(t)) {
        sec(t.replace(/:$/, ""));
        continue;
      }
      if (!cur) sec("");
      if (!t) {
        if (cur.lines.length && !cur.lines[cur.lines.length - 1].blank) cur.lines.push({ blank: true, segs: [] });
        continue;
      }
      const segs = [];
      let last = 0, seg = { c: null, m: 1, text: "" };
      const re = /\[([^\]]+)\]/g;
      while ((m = re.exec(l))) {
        const inner = m[1].trim();
        const mm = /^(.+?)(?:[:*]([\d.]+))?$/.exec(inner);
        const name = mm ? mm[1] : inner;
        if (!th.parseChord(name)) continue;
        seg.text += l.slice(last, m.index);
        if (seg.c || seg.text) segs.push(seg);
        seg = { c: name, m: mm && mm[2] ? Math.max(0.25, +mm[2]) : 1, text: "" };
        last = m.index + m[0].length;
      }
      seg.text += l.slice(last);
      if (seg.c || seg.text) segs.push(seg);
      cur.lines.push({ segs, hasChords: segs.some((s) => s.c) });
    }
    sections.forEach((s) => {
      while (s.lines.length && s.lines[s.lines.length - 1].blank) s.lines.pop();
    });
    return { meta, sections: sections.filter((s) => s.lines.length) };
  }

  /* все аккорды песни по порядку появления (без повторов) */
  function sheetChords(sheet) {
    const seen = [];
    sheet.sections.forEach((s) => s.lines.forEach((l) => l.segs.forEach((g) => g.c && seen.indexOf(g.c) < 0 && seen.push(g.c))));
    return seen;
  }

  /* ---------- таймлайны ---------- */
  function buildTab(secs, barBeats) {
    const tl = { kind: "tab", events: [], sections: [], barBeats };
    let pos = 0;
    secs.forEach((sec, si) => {
      const S = { name: sec.name, start: pos, bars: [], si };
      for (const src of sec.bars) {
        const bar = typeof src === "string" ? parseBar(src) : src;
        if (typeof src === "string" && Math.abs(bar.beats - barBeats) > 1e-3 && window.GT_DEBUG) console.warn("bar length", sec.name, src, bar.beats);
        const B = { start: pos, beats: Math.max(0.25, bar.beats || barBeats), ev: [] };
        for (const e of bar.ev) {
          B.ev.push(tl.events.length);
          tl.events.push({ beat: R6(pos + e.beat), dur: e.dur, notes: e.notes, si: tl.sections.length });
        }
        S.bars.push(B);
        pos = R6(pos + B.beats);
      }
      S.end = pos;
      tl.sections.push(S);
    });
    tl.total = pos;
    return tl;
  }

  /* узор боя/перебора: символ = доля такта (длина узора делит такт поровну).
   * D/d — удар вниз (d тише), U/u — вверх, B — бас (тоника), b — второй бас, 1–6 — n-я звучащая струна от баса, X — глушение, P — бас + верхняя */
  function patternNotes(ch, f) {
    const snd = [];
    f.forEach((x, i) => x >= 0 && snd.push(i));
    if (!snd.length) return { notes: [], vel: 0 };
    const N = (idxs) => idxs.map((i) => ({ s: 6 - i, f: f[i] }));
    switch (ch) {
      case "D": return { notes: N(snd), vel: 0.9, dir: 1 };
      case "d": return { notes: N(snd.slice(-4)), vel: 0.55, dir: 1 };
      case "U": return { notes: N(snd.slice(-4)), vel: 0.62, dir: -1 };
      case "u": return { notes: N(snd.slice(-3)), vel: 0.45, dir: -1 };
      case "B": return { notes: N([snd[0]]), vel: 0.95 };
      case "b": return { notes: N([snd[Math.min(1, snd.length - 1)]]), vel: 0.85 };
      case "P": return { notes: N([snd[0], snd[snd.length - 1]]), vel: 0.85 };
      case "X": return { notes: [1, 2, 3, 4, 5, 6].map((s) => ({ s, f: -1 })), vel: 0.5, dir: 1 };
      default:
        if (ch >= "1" && ch <= "6") {
          const k = Math.min(snd.length - 1, +ch - 1);
          return { notes: N([snd[k]]), vel: k === 0 ? 0.9 : 0.72 };
        }
    }
    return null;
  }

  /* o: {barBeats, pattern, shift (транспонирование − каподастр), tun, pick(name)→индекс аппликатуры} */
  function buildChords(sheet, o) {
    const tl = { kind: "chords", events: [], sections: [], barBeats: o.barBeats, crefs: [] };
    const pat = (o.pattern || "D-DU-UDU").replace(/\s/g, "");
    const unit = o.barBeats / pat.length;
    let pos = 0;
    sheet.sections.forEach((sec, si) => {
      const S = { name: sec.name, start: pos, bars: [], si };
      sec.lines.forEach((ln, li) => {
        ln.segs.forEach((sg, gi) => {
          if (!sg.c) return;
          const beats = R6(sg.m * o.barBeats);
          const shape = th.transposeChord(sg.c, o.shift);
          const vs = GT.chords.voicings(shape, o.tun);
          const v = vs[Math.min(vs.length - 1, (o.pick && o.pick(shape)) || 0)];
          const ci = tl.crefs.length;
          tl.crefs.push({ si, li, gi, start: pos, beats, shape, name: sg.c });
          for (let b = 0; b < beats - 1e-6; b = R6(b + o.barBeats)) {
            const len = Math.min(o.barBeats, beats - b);
            const B = { start: R6(pos + b), beats: len, ev: [], ci };
            if (v) {
              for (let k = 0; k < pat.length; k++) {
                const at = k * unit;
                if (at >= len - 1e-6) break;
                const pn = patternNotes(pat[k], v.f);
                if (!pn || !pn.notes.length) continue;
                let d = unit;
                for (let j = k + 1; j < pat.length && pat[j] === "-" && (j * unit) < len - 1e-6; j++) d += unit;
                B.ev.push(tl.events.length);
                tl.events.push({ beat: R6(B.start + at), dur: Math.min(d, len - at), notes: pn.notes, vel: pn.vel, dir: pn.dir || 0, kind: pat[k], ci, si: tl.sections.length });
              }
            }
            S.bars.push(B);
          }
          pos = R6(pos + beats);
        });
      });
      S.end = pos;
      if (S.bars.length) tl.sections.push(S);
    });
    tl.total = pos;
    return tl;
  }

  /* Позиции левой руки. Рука без сдвига достаёт 4 лада подряд (палец на лад: указательный на ладу pos).
   * Открытые струны и глушение руку не держат. Идём по нотам и расширяем окно, пока все прижатые лады
   * помещаются в 4 лада; первая нота, которая не помещается, — смена позиции. Жадный проход даёт наименьшее число смен.
   * Возвращает {segs: [{pos, lo, hi, first, last, from}], of: Int32Array(событие → номер отрезка, −1 до первой прижатой ноты)}.
   * from — доля, после которой рука свободна (конец последней прижатой ноты прошлой позиции): между from и началом
   * отрезка звучат только открытые струны или паузы — удобное время для сдвига. */
  const SPAN = 3;
  function handPositions(tl) {
    const segs = [], of = new Int32Array(tl.events.length).fill(-1);
    let cur = null, lastEnd = 0;
    tl.events.forEach((e, i) => {
      let a = 99, b = 0;
      e.notes.forEach((n) => {
        if (n.f > 0) {
          a = Math.min(a, n.f);
          b = Math.max(b, n.f);
        }
      });
      if (b) {
        const lo = cur ? Math.min(cur.lo, a) : a, span = cur ? Math.max(cur.hi, b) - lo : 0;
        /* растяжка: указательный остаётся на месте (не у порожка), мизинец тянется на лад дальше — рука не сдвигается */
        const stretch = cur && span === SPAN + 1 && lo === cur.lo && lo >= 2;
        if (!cur || (span > SPAN && !stretch)) {
          cur = { lo: a, hi: b, first: i, last: i, from: cur ? lastEnd : 0 };
          segs.push(cur);
        } else {
          cur.lo = Math.min(cur.lo, a);
          cur.hi = Math.max(cur.hi, b);
          cur.last = i;
        }
        lastEnd = e.beat + e.dur;
      }
      of[i] = segs.length - 1;
    });
    /* у порожка (всё в пределах 1–4 лада) — первая позиция; иначе указательный на самом нижнем ладу */
    const posOf = (g) => (g.hi <= SPAN + 1 ? 1 : g.lo);
    segs.forEach((g) => (g.pos = posOf(g)));
    /* соседние отрезки с одной позицией — одна позиция (рука на месте) */
    for (let k = segs.length - 1; k > 0; k--) {
      const p = segs[k - 1], g = segs[k];
      if (p.pos !== g.pos || Math.max(p.hi, g.hi) - Math.min(p.lo, g.lo) > SPAN + 1) continue;
      p.lo = Math.min(p.lo, g.lo);
      p.hi = Math.max(p.hi, g.hi);
      p.last = g.last;
      p.pos = posOf(p);
      segs.splice(k, 1);
    }
    segs.forEach((g) => (g.stretch = g.hi - g.lo > SPAN));
    of.fill(-1);
    segs.forEach((g, k) => {
      const end = k + 1 < segs.length ? segs[k + 1].first : of.length;
      for (let i = g.first; i < end; i++) of[i] = k;
    });
    return { segs, of };
  }

  /* Какой палец жмёт какую ноту, если указательный стоит на ладу pos (1 — указательный … 4 — мизинец).
   * Лады по возрастанию; на одном ладу несколько струн — соседние пальцы, бас — младшим пальцем (как в Am, E, F);
   * не хватает пальцев — баррэ одним пальцем. → [{n, f, ss: [струны], barre}] */
  function fingering(notes, pos) {
    const by = {};
    notes.forEach((x) => x.f > 0 && (by[x.f] = by[x.f] || []).push(x.s));
    const frets = Object.keys(by).map(Number).sort((a, b) => a - b);
    const out = [];
    let next = 1;
    frets.forEach((f, gi) => {
      const ss = by[f].sort((a, b) => b - a), k = ss.length, room = 4 - (frets.length - gi - 1);
      const base = Math.max(1, Math.min(4, f - pos + 1));
      const start = Math.max(next, Math.min(base, room - k + 1));
      /* одним пальцем (баррэ): не хватает пальцев; несколько струн на ладу указательного, а дальше ещё ноты (как в F);
       * самый нижний лад — подряд идущие струны: три и больше, или две на ладу указательного (гитарист кладёт один палец) */
      const row = ss[0] - ss[k - 1] === k - 1;
      if (k > 1 && (start + k - 1 > room || (base === 1 && next === 1 && gi < frets.length - 1) || (gi === 0 && row && (k >= 3 || base === 1)))) {
        const n = Math.min(4, Math.max(next, Math.min(base, room)));
        out.push({ n, f, ss, barre: true });
        next = n + 1;
        return;
      }
      ss.forEach((s, j) => out.push({ n: Math.min(4, start + j), f, ss: [s] }));
      next = Math.min(4, start + k - 1) + 1;
    });
    return out;
  }
  /* позиция руки по самой аппликатуре (аккорд или нота таба): указательный — на самом нижнем прижатом ладу
   * (в D, G указательный на 2-м ладу, иначе остальные пальцы тянулись бы назад) */
  function posOfNotes(notes) {
    const fr = notes.filter((x) => x.f > 0).map((x) => x.f);
    return fr.length ? Math.min(...fr) : 1;
  }

  GT.music = { parseBar, parseAscii, isTabLine, toAscii, convertOverLyrics, parseSheet, sheetChords, buildTab, buildChords, handPositions, fingering, posOfNotes, DUR };
})(window.GT);
