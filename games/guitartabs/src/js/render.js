"use strict";
/* Отрисовка: табулатура (SVG по строкам), текст с аккордами, гриф */
(function (GT) {
  const esc = GT.esc;

  /* Табулатура одной секции. opts: {width, scale}. Возвращает HTML строк-SVG; события помечены data-i (индекс в tl.events). */
  function tabSection(tl, S, opts) {
    const sc = opts.scale || 1;
    const width = Math.max(240, opts.width || 360);
    const gap = 12.5 * sc, top0 = 16 * sc, padL = 24 * sc, pad = 11 * sc;
    const staffH = gap * 5;
    const stems = opts.stems !== false;
    const rowH0 = top0 + staffH + (stems ? 26 * sc : 12 * sc);
    const avail = width - padL - 2;
    const minW = (B) => Math.max(56 * sc, B.ev.length * 19 * sc + 2 * pad, B.beats * 15 * sc);
    const rows = [];
    let row = [], sum = 0;
    S.bars.forEach((B) => {
      const w = minW(B);
      if (row.length && sum + w > avail) {
        rows.push({ bars: row, sum });
        row = [];
        sum = 0;
      }
      row.push({ B, w });
      sum += w;
    });
    if (row.length) rows.push({ bars: row, sum, last: true });

    /* позиции руки (opts.hand = GT.music.handPositions): метка над нотой, с которой начинается новая позиция */
    const hand = opts.hand;
    const posAt = (ix) => {
      if (!hand) return null;
      const k = hand.of[ix], g = k >= 0 ? hand.segs[k] : null;
      return g && g.first === ix ? { g, prev: k > 0 ? hand.segs[k - 1] : null } : null;
    };
    const markH = 15 * sc;   /* высота ряда подписей позиций (ряды не касаются друг друга) */

    let html = "";
    rows.forEach((r) => {
      const k = r.last && r.sum < avail * 0.6 ? 1 : avail / r.sum;
      const W = padL + r.sum * k + 2;
      /* подписи позиций: если подпись не помещается правее предыдущей (смены идут через ноту), она уходит рядом выше —
       * подписи не налезают друг на друга; у строки таба сверху столько места, сколько рядов понадобилось */
      const fsM = 10.5 * sc, level = {};
      let levels = 0;
      if (hand) {
        const right = [];
        let xx = padL;
        r.bars.forEach(({ B, w }) => {
          const bw = w * k, inner = bw - 2 * pad;
          B.ev.forEach((ix) => {
            const pm = posAt(ix);
            if (!pm) return;
            const mx = xx + pad + ((tl.events[ix].beat - B.start) / B.beats) * inner - 9 * sc - 1.5 * sc;
            const label = GT.t(pm.g.pos + " лад", "fret " + pm.g.pos) + (pm.g.stretch ? " " + GT.t("растяжка", "stretch") : "");
            const wd = (pm.prev ? 8.2 * sc : 0) + 3 * sc + label.length * fsM * 0.66;
            /* у правого края подпись встаёт слева от своей линии, а не обрезается */
            const flip = mx + wd > width - 2 * sc, a0 = flip ? mx - wd : mx, a1 = flip ? mx : mx + wd;
            let L = 0;
            while ((right[L] || []).some(([b0, b1]) => a0 < b1 + 6 * sc && b0 < a1 + 6 * sc)) L++;
            (right[L] = right[L] || []).push([a0, a1]);
            level[ix] = { L, flip };
            levels = Math.max(levels, L + 1);
          });
          xx += bw;
        });
      }
      const top = top0 + levels * markH, rowH = rowH0 + levels * markH;
      let s = '<svg class="tabrow" viewBox="0 0 ' + width + " " + rowH.toFixed(1) + '" width="100%" style="max-width:' + width + 'px">';
      for (let i = 0; i < 6; i++) s += '<line class="tl" x1="1" x2="' + W.toFixed(1) + '" y1="' + (top + i * gap).toFixed(1) + '" y2="' + (top + i * gap).toFixed(1) + '"/>';
      s += '<line class="tb" x1="1" x2="1" y1="' + top + '" y2="' + (top + staffH).toFixed(1) + '"/>';
      const fsT = 13.5 * sc;
      ["T", "A", "B"].forEach((ch, i) => (s += '<text class="tabl" x="' + 7 * sc + '" y="' + (top + gap * (0.95 + i * 1.6)).toFixed(1) + '" font-size="' + fsT.toFixed(1) + '">' + ch + "</text>"));
      let x = padL;
      r.bars.forEach(({ B, w }) => {
        const bw = w * k;
        const inner = bw - 2 * pad;
        B.ev.forEach((ix) => {
          const e = tl.events[ix];
          const cx = x + pad + ((e.beat - B.start) / B.beats) * inner;
          const hw = 9 * sc;
          const pm = posAt(ix);
          if (pm) s += posMark(pm, cx - hw - 1.5 * sc, top, staffH, sc, level[ix] ? level[ix].L * markH : 0, level[ix] && level[ix].flip);
          s += '<g class="ev" data-i="' + ix + '"><rect class="hl" x="' + (cx - hw).toFixed(1) + '" y="2" width="' + (2 * hw).toFixed(1) + '" height="' + (rowH - 4).toFixed(1) + '" rx="' + 3 * sc + '"/>';
          s += '<rect class="hit" x="' + (cx - hw).toFixed(1) + '" y="0" width="' + (2 * hw).toFixed(1) + '" height="' + rowH.toFixed(1) + '"/>';
          const fs = 12.5 * sc;
          e.notes.forEach((n) => {
            const y = top + (n.s - 1) * gap;
            const t = n.f < 0 ? "x" : String(n.f);
            const tw = (t.length > 1 ? 14 : 8) * sc;
            s += '<rect class="nb" x="' + (cx - tw / 2 - 1).toFixed(1) + '" y="' + (y - gap * 0.42).toFixed(1) + '" width="' + (tw + 2).toFixed(1) + '" height="' + (gap * 0.84).toFixed(1) + '"/>';
            s += '<text class="nt" x="' + cx.toFixed(1) + '" y="' + (y + fs * 0.36).toFixed(1) + '" font-size="' + fs.toFixed(1) + '">' + t + "</text>";
          });
          if (stems) s += stem(e, cx, top + staffH + 5 * sc, sc);
          s += "</g>";
        });
        x += bw;
        s += '<line class="tb" x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + top + '" y2="' + (top + staffH).toFixed(1) + '"/>';
      });
      html += s + "</svg>";
    });
    return html;
  }

  /* метка смены позиции: пунктир через нотный стан и подпись «5 лад» со стрелкой (вверх по грифу — вправо, к порожку — влево).
   * Первая позиция песни — подпись без стрелки (откуда начинать) */
  function posMark(pm, x, top, staffH, sc, lift, flip) {
    const g = pm.g, dir = pm.prev ? Math.sign(g.pos - pm.prev.pos) : 0;
    const y = top - 6 * sc - (lift || 0), fs = 10.5 * sc;   /* lift — подпись поднята на ряд выше, чтобы не налезать на соседнюю */
    const label = GT.t(g.pos + " лад", "fret " + g.pos);
    let s = '<g class="pm' + (pm.prev ? "" : " start") + '"><line class="pm-l" x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (y + 2 * sc).toFixed(1) + '" y2="' + (top + staffH).toFixed(1) + '"/>';
    if (flip) {   /* у правого края: текст слева от линии (по правому краю), стрелка — справа от линии */
      let f = '<text class="pm-t" x="' + (x - 3 * sc).toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + fs.toFixed(1) + '" text-anchor="end">' + esc(label) + (g.stretch ? '<tspan class="pm-s"> ' + GT.t("растяжка", "stretch") + "</tspan>" : "") + "</text>";
      if (dir) {
        const a = 4 * sc, cy = y - fs * 0.32, ax = x + 3 * sc;
        f += '<path class="pm-a" d="' + (dir > 0
          ? "M" + ax.toFixed(1) + " " + (cy - a).toFixed(1) + "l" + (a * 1.3).toFixed(1) + " " + a.toFixed(1) + "l" + (-a * 1.3).toFixed(1) + " " + a.toFixed(1)
          : "M" + (ax + a * 1.3).toFixed(1) + " " + (cy - a).toFixed(1) + "l" + (-a * 1.3).toFixed(1) + " " + a.toFixed(1) + "l" + (a * 1.3).toFixed(1) + " " + a.toFixed(1)) + 'z"/>';
      }
      return s + f + "</g>";
    }
    let tx = x + 3 * sc;
    if (dir) {
      const a = 4 * sc, cy = y - fs * 0.32;
      s += '<path class="pm-a" d="' + (dir > 0
        ? "M" + tx.toFixed(1) + " " + (cy - a).toFixed(1) + "l" + (a * 1.3).toFixed(1) + " " + a.toFixed(1) + "l" + (-a * 1.3).toFixed(1) + " " + a.toFixed(1)
        : "M" + (tx + a * 1.3).toFixed(1) + " " + (cy - a).toFixed(1) + "l" + (-a * 1.3).toFixed(1) + " " + a.toFixed(1) + "l" + (a * 1.3).toFixed(1) + " " + a.toFixed(1)) + 'z"/>';
      tx += a * 1.3 + 3 * sc;
    }
    return s + '<text class="pm-t" x="' + tx.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + fs.toFixed(1) + '">' + esc(label) + (g.stretch ? '<tspan class="pm-s"> ' + GT.t("растяжка", "stretch") + "</tspan>" : "") + "</text></g>";
  }

  /* метка ритма под нотой: штиль, флажки, точка; для боя — стрелка вниз/вверх */
  function stem(e, x, y0, sc) {
    const len = 15 * sc;
    if (e.dir) {
      const up = e.dir < 0;
      const a = up ? y0 + len : y0, b = up ? y0 : y0 + len;
      return '<path class="st' + (e.vel < 0.6 ? " soft" : "") + '" d="M' + x.toFixed(1) + " " + a.toFixed(1) + "V" + b.toFixed(1) + "m-" + 3.2 * sc + " " + (up ? 4 : -4) * sc + "l" + 3.2 * sc + " " + (up ? -4 : 4) * sc + " " + 3.2 * sc + " " + (up ? 4 : -4) * sc + '"/>';
    }
    const d = e.dur;
    if (d >= 1.99) return d >= 3.9 ? "" : '<path class="st" d="M' + x.toFixed(1) + " " + y0.toFixed(1) + "v" + (len * 0.55).toFixed(1) + '"/>';
    let s = '<path class="st" d="M' + x.toFixed(1) + " " + y0.toFixed(1) + "v" + len.toFixed(1);
    const base = [1, 0.5, 0.25].find((v) => Math.abs(d - v) < 1e-3 || Math.abs(d - v * 1.5) < 1e-3) || (d < 0.4 ? 0.25 : d < 0.9 ? 0.5 : 1);
    const flags = base === 0.5 ? 1 : base === 0.25 ? 2 : 0;
    for (let i = 0; i < flags; i++) s += "M" + x.toFixed(1) + " " + (y0 + len - i * 4 * sc).toFixed(1) + "l" + 5 * sc + " " + -3.5 * sc;
    s += '"/>';
    if (Math.abs(d - base * 1.5) < 1e-3 && d !== base) s += '<circle class="sd" cx="' + (x + 4 * sc).toFixed(1) + '" cy="' + (y0 + len - 2 * sc).toFixed(1) + '" r="' + 1.3 * sc + '"/>';
    return s;
  }

  /* Текст с аккордами. shapeOf(name) → название аккорда для показа. Каждому аккорду присваивается порядковый ci (как в buildChords). */
  function sheet(sh, shapeOf, opts) {
    opts = opts || {};
    let ci = 0, html = "";
    sh.sections.forEach((sec, si) => {
      html += '<section class="ss" data-si="' + si + '">' + (sec.name ? '<h4 class="ss-n">' + esc(sec.name) + "</h4>" : "");
      sec.lines.forEach((ln, li) => {
        if (ln.blank) {
          html += '<div class="ln-gap"></div>';
          return;
        }
        if (opts.lyricsOnly) {
          const txt = ln.segs.map((g) => g.text).join("").trim();
          const ids = [];
          ln.segs.forEach((g) => g.c && ids.push(ci++));
          if (txt) html += '<div class="ln ly-only" data-l="' + si + "-" + li + '" data-c="' + ids.join(",") + '">' + esc(txt) + "</div>";
          return;
        }
        if (!ln.hasChords) {
          html += '<div class="ln nochord" data-l="' + si + "-" + li + '">' + esc(ln.segs.map((g) => g.text).join("")) + "</div>";
          return;
        }
        let row = "";
        ln.segs.forEach((g) => {
          const words = g.text.length ? g.text.match(/\S+\s*|\s+/g) : [""];
          words.forEach((w, wi) => {
            if (wi === 0 && g.c) {
              const name = shapeOf(g.c);
              row += '<span class="w c" style="--cl:' + (name.length + 1) + '"><b class="ch" data-ci="' + ci + '" data-ch="' + esc(g.c) + '">' + esc(name) + "</b><span>" + (w ? esc(w) : "&nbsp;") + "</span></span>";
            } else row += '<span class="w"><b class="ch">&nbsp;</b><span>' + esc(w) + "</span></span>";
          });
          if (g.c) ci++;
        });
        html += '<div class="ln" data-l="' + si + "-" + li + '">' + row + "</div>";
      });
      html += "</section>";
    });
    return html;
  }

  /* Гриф. notes: [{s,f}], opts: {tun, capo, lefty, names, hand: {pos}, next: [a, b]}.
   * Без hand — весь гриф 0–15. С hand — гриф приближен к руке (≈8 ладов вокруг позиции и следующей позиции),
   * поверх лежит фото руки в позиции «палец на лад» (GT.HAND), а нажатые ноты — янтарные метки с номером пальца. */
  function fretboard(notes, opts) {
    const hand = opts.hand, capo = opts.capo || 0;
    notes = notes || [];
    /* позиция для рисования: из подсказки (позиция участка песни), но если ноты в неё не помещаются
     * (аккорд выше по грифу посреди участка) — по самим нотам, иначе пальцы не достанут */
    let hpos = hand ? hand.pos : 0;
    if (hand) {
      const fr = notes.filter((n) => n.f > 0).map((n) => n.f);
      if (fr.length && (Math.min(...fr) < hpos || Math.max(...fr) > hpos + 4)) hpos = GT.music.posOfNotes(notes);
    }
    let F0 = 0, F1 = 15;
    if (hand) {
      let a = hpos + capo, b = a + 3;
      notes.forEach((n) => n.f > 0 && (b = Math.max(b, n.f + capo)));
      if (opts.next) {
        a = Math.min(a, opts.next[0]);
        b = Math.max(b, opts.next[1]);
      }
      F0 = Math.max(0, a - 2);
      F1 = Math.max(F0 + 7, b + 1);
      if (F1 > 20) {
        F1 = 20;
        F0 = Math.max(0, Math.min(F0, F1 - 7));
      }
    }
    const IMG = hand && GT.HAND && spriteDefs();   /* фото руки (снимки владельца) */
    const HT = hand ? (IMG ? 102 : 10) : 0, HB = hand ? (IMG ? 34 : 4) : 0;   /* место сверху под кисть и снизу под большой палец */
    const W = 640, gy = hand ? 20 : 18.4, y0 = 14 + HT, yb = y0 + gy * 5, H = yb + 14 + HB, x0 = F0 ? 30 : 26;
    const kk = (f) => 1 - Math.pow(2, -f / 12);
    const fx = (f) => x0 + ((kk(f) - kk(F0)) / (kk(F1) - kk(F0))) * (W - x0 - 8);
    const X = (f) => (opts.lefty ? W - fx(f) + x0 - 8 : fx(f));
    const XL = Math.min(X(F0), X(F1)), XR = Math.max(X(F0), X(F1));
    const mid = (f) => (X(f) + X(f - 1)) / 2;
    const atFret = (f) => X(f) + (X(f - 1) - X(f)) * 0.35;   /* палец прижимает у самой ладовой пластины */
    const SY = (st) => y0 + (st - 1) * gy;
    const nm = (n, f) => GT.th.NICE[(opts.tun[6 - n] + f) % 12];
    let s = '<svg class="fb' + (hand ? " fb-h" : "") + '" viewBox="0 0 ' + W + " " + H.toFixed(1) + '" preserveAspectRatio="xMidYMid meet">';
    /* какой палец что жмёт: [{n, f, ss, barre}] */
    const press = hand ? GT.music.fingering(notes.filter((n) => n.f + capo <= F1), hpos) : null;
    s += '<rect x="' + XL.toFixed(1) + '" y="' + (y0 - 6) + '" width="' + (XR - XL).toFixed(1) + '" height="' + (gy * 5 + 12) + '" rx="4" class="fb-wood"/>';
    /* opts.next = [a, b] — лады, куда рука пойдёт дальше (уже со сдвигом на каподастр) */
    if (opts.next) {
      const a = GT.clamp(opts.next[0], F0 + 1, F1), b = GT.clamp(opts.next[1], a, F1), xa = X(a - 1), xb = X(b);
      s += '<rect x="' + Math.min(xa, xb).toFixed(1) + '" y="' + (y0 - 6) + '" width="' + Math.abs(xb - xa).toFixed(1) + '" height="' + (gy * 5 + 12) + '" rx="4" class="fb-next"/>';
    }
    const inl = (f, k) => f > F0 && f <= F1 && (s += '<circle cx="' + mid(f).toFixed(1) + '" cy="' + (y0 + gy * k) + '" r="4" class="fb-in"/>');
    [3, 5, 7, 9, 15, 17, 19].forEach((f) => inl(f, 2.5));
    inl(12, 1.5);
    inl(12, 3.5);
    for (let f = F0; f <= F1; f++) s += '<line x1="' + X(f).toFixed(1) + '" x2="' + X(f).toFixed(1) + '" y1="' + (y0 - 6) + '" y2="' + (yb + 6) + '" class="' + (f === 0 ? "fb-nut" : "fb-fr") + '"/>';
    if (capo > F0 && capo <= F1) s += '<rect x="' + (X(capo) - 3).toFixed(1) + '" y="' + (y0 - 8) + '" width="6" height="' + (gy * 5 + 16) + '" rx="3" class="fb-capo"/>';
    for (let i = 0; i < 6; i++) s += '<line x1="' + XL.toFixed(1) + '" x2="' + XR.toFixed(1) + '" y1="' + SY(i + 1).toFixed(1) + '" y2="' + SY(i + 1).toFixed(1) + '" class="fb-s" stroke-width="' + (0.8 + i * 0.28).toFixed(2) + '"/>';
    notes.forEach((n) => {
      if (n.f < 0) return;
      const f = n.f + capo;
      if (f > F1 || (press && n.f > 0)) return;   /* прижатые ноты показывают метки с номером пальца */
      const cx = f === 0 || f <= F0 ? X(F0) - (opts.lefty ? -11 : 11) : mid(f);
      const cy = SY(n.s);
      const lab = opts.names ? nm(n.s, f) : String(f);
      s += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="8.5" class="fb-dot"/><text x="' + cx.toFixed(1) + '" y="' + (cy + 3.6).toFixed(1) + '" class="fb-lab">' + esc(lab) + "</text>";
    });
    if (press) {
      const pos = hpos + capo;
      /* где палец жмёт ноту: у ладовой пластины; несколько пальцев на одном ладу — рядом, младший дальше от пластины
       * (как средний и безымянный в A7 или Am), иначе они налезают друг на друга */
      const noteX = (x) => {
        const f = x.f + capo, same = press.filter((y) => !y.barre && y.f === x.f).map((y) => y.n).sort((a, b) => a - b);
        if (x.barre || same.length < 2) return atFret(f);
        return X(f) + (X(f - 1) - X(f)) * (0.72 - (0.5 * same.indexOf(x.n)) / (same.length - 1));
      };
      let nail = null;
      if (IMG) {
        /* Рука из фото. Кисть общая; каждый палец — из того кадра, где его кончик ближе всего к нужной струне
         * (кадры без баррэ s*, с баррэ b*), и кончик подгоняется точно на струну и лад: палец чуть тянется или поджимается
         * от основания и наклоняется (матрица с опорой на верх полосы пальца). Свободный палец — из кадра с поднятыми
         * пальцами (free / bfree), а если такого нет — из кадра 1-й струны, чуть приподнят. Снимок с баррэ (своя кисть
         * и указательный) — при баррэ от 4 струн. */
        const HD = GT.HAND, k = (yb + 6 - (y0 - 6)) / (HD.neck[1] - HD.neck[0]);
        /* снимок с баррэ — только если баррэ кладёт указательный (баррэ безымянным и т. п. — обычная рука, палец до нижней струны баррэ) */
        const barreImg = press.some((x) => x.barre && x.ss.length >= 4 && x.n === 1);
        const tgt = [0, 1, 2, 3].map((i) => atFret(GT.clamp(pos + i, F0 + 1, F1)));
        const mx = (px) => (opts.lefty ? HD.w - px : px) * k;
        let hx = tgt.reduce((a, b) => a + b, 0) / 4 - HD.tips.reduce((a, t) => a + mx(t[0]), 0) / 4;
        const hy = y0 - 6 - HD.neck[0] * k, By = hy + HD.top * k;
        const at = (P) => [hx + (opts.lefty ? HD.w - P.x - P.w : P.x) * k, hy + P.y * k];
        const tipY = (P) => hy + P.tip[1] * k;
        const pressing = (f) => f !== "barre" && !/free$/.test(f) && f[0] === (barreImg ? "b" : "s");
        let set = Object.keys(HD.fingers).filter(pressing);
        if (!set.length) set = Object.keys(HD.fingers).filter((f) => f[0] === "s");
        /* кадр, где кончик пальца j ближе всего к высоте y */
        const pick = (j, y) => set.map((f) => HD.fingers[f][j]).filter(Boolean).reduce((a, b) => (Math.abs(tipY(b) - y) < Math.abs(tipY(a) - y) ? b : a));
        const free = HD.fingers[barreImg ? "bfree" : "free"];
        let fs = "";
        nail = [];
        /* что рисуем каждым пальцем и куда он должен попасть (у баррэ — только лад, высота как в кадре) */
        const plan = [0, 1, 2, 3].map((j) => {
          const mine = press.filter((x) => x.n === j + 1);
          let P, T1 = null;
          if (barreImg && j === 0) {
            P = HD.fingers.barre[0];
            T1 = [noteX(mine[0]), null];
          } else if (mine.length) {
            const t = Math.max(...mine.map((x) => Math.max(...x.ss)));
            T1 = [noteX(mine[0]), SY(t) + 2];
            P = pick(j, T1[1]);
          } else P = free && free[j] ? free[j] : pick(j, SY(1));
          return { j, mine, P, T1 };
        });
        /* рука целиком сдвигается под работающие пальцы (не больше чем на полторы ширины лада): у гитариста кисть
         * встаёт так, чтобы пальцам было удобно, а не стоит жёстко «палец на лад» — иначе пальцы гнутся вбок */
        const work = plan.filter((q) => q.T1);
        if (work.length) {
          const d = work.reduce((a, q) => a + (q.T1[0] - (hx + mx(q.P.tip[0]))), 0) / work.length;
          const fp = GT.clamp(pos, F0 + 1, F1), fwid = Math.abs(X(fp - 1) - X(fp));
          hx += GT.clamp(d, -1.5 * fwid, 1.5 * fwid);
        }
        for (const { j, mine, P, T1: t1 } of plan) {
          const T0 = [hx + mx(P.tip[0]), tipY(P)];
          let T1 = t1 ? [t1[0], t1[1] == null ? T0[1] : t1[1]] : null;
          if (!T1) T1 = (barreImg && j === 0) || (free && free[j]) ? T0 : [T0[0], T0[1] - 8];   /* свободный — как в кадре или чуть над грифом */
          const d0 = T0[1] - By, sy = GT.clamp((T1[1] - By) / d0, 0.7, 1.35), kx = GT.clamp((T1[0] - T0[0]) / d0, -0.95, 0.95);
          /* проверка руки по всем песням (в консоли: GT.handAudit = [] и прогнать ноты) */
          if (GT.handAudit) GT.handAudit.push({ j, frame: P.id, sy: (T1[1] - By) / d0, kx: (T1[0] - T0[0]) / d0, x: T1[0], on: mine.length > 0, W });
          const [px, py] = at(P);
          fs += '<g transform="matrix(1 0 ' + kx.toFixed(4) + " " + sy.toFixed(4) + " " + (-kx * By).toFixed(2) + " " + (By - sy * By).toFixed(2) + ')">' +
            sprite("gth-f-" + P.id, P, px, py, k, k, opts.lefty) + "</g>";
          nail.push([T1[0], By + sy * (T0[1] - By) - (yb - y0) * 0.13]);
        }
        const PP = HD.palm[barreImg ? "barre" : "pos"], [ppx, ppy] = at(PP);
        /* сначала кисть, поверх — пальцы слева направо (каждый плавно ложится на соседа и на кисть у костяшек) */
        /* пальцы не заходят ниже грифа (растянутый палец иначе показал бы из-под грифа край своей полосы) — там только большой */
        s += '<clipPath id="gth-neck"><rect x="-50" y="-400" width="' + (W + 100) + '" height="' + (yb + 6 + 400).toFixed(1) + '"/></clipPath>';
        s += '<g class="fb-hand" mask="url(#gth-fade)">' + sprite("gth-palm-" + (barreImg ? "barre" : "pos"), PP, ppx, ppy, k, k, opts.lefty) + '<g clip-path="url(#gth-neck)">' + fs + "</g></g>";
      }
      /* номера пальцев на ногтях: янтарный — палец сейчас жмёт, серый — свободен */
      if (nail) nail.forEach(([nx, ny], i) => {
        const mine = press.filter((x) => x.n === i + 1), on = mine.length > 0;
        /* метка нажатой ноты оказалась прямо под ногтем — второй номер рядом не нужен */
        if (mine.some((x) => x.ss.some((st) => Math.hypot(noteX(x) - nx, SY(st) - ny) < 24))) return;
        s += '<circle cx="' + nx.toFixed(1) + '" cy="' + ny.toFixed(1) + '" r="8" class="fb-tip' + (on ? " on" : "") + '"/><text x="' + nx.toFixed(1) + '" y="' + (ny + 4).toFixed(1) + '" class="fb-tn' + (on ? " on" : "") + '">' + (i + 1) + "</text>";
      });
      /* нажатые ноты: метка на струне у ладовой пластины с номером пальца; баррэ — полоса поперёк струн */
      press.forEach((x) => {
        const cx = noteX(x);
        if (x.barre) {
          const t = SY(Math.min(...x.ss)) - 9, b = SY(Math.max(...x.ss)) + 9;
          s += '<rect x="' + (cx - 9).toFixed(1) + '" y="' + t.toFixed(1) + '" width="18" height="' + (b - t).toFixed(1) + '" rx="9" class="fb-mk"/>';
          s += '<text x="' + cx.toFixed(1) + '" y="' + (b - 5).toFixed(1) + '" class="fb-tn on">' + x.n + "</text>";
          return;
        }
        x.ss.forEach((st) => {
          /* прижато, но струна сейчас не звучит (палец держит аккорд при переборе) — метка тусклая */
          const held = opts.active && !opts.active.has(st + "/" + x.f);
          s += '<circle cx="' + cx.toFixed(1) + '" cy="' + SY(st).toFixed(1) + '" r="9.5" class="fb-mk' + (held ? " held" : "") + '"/><text x="' + cx.toFixed(1) + '" y="' + (SY(st) + 4.5).toFixed(1) + '" class="fb-tn on">' + x.n + "</text>";
        });
      });
      if (opts.names) press.forEach((x) => x.ss.forEach((st) => (s += '<text x="' + (noteX(x) + 12).toFixed(1) + '" y="' + (SY(st) - 6).toFixed(1) + '" class="fb-nn">' + esc(nm(st, x.f + capo)) + "</text>")));
    }
    /* номера ладов: приближенный гриф — под каждым ладом */
    for (let f = F0 + 1; f <= F1; f++) if (hand || [1, 3, 5, 7, 9, 12, 15].includes(f)) s += '<text x="' + mid(f).toFixed(1) + '" y="' + (H - 2) + '" class="fb-num' + (hand ? " big" : "") + '">' + f + "</text>";
    return s + "</svg>";
  }

  /* Картинки руки (GT.HAND из build_guitartabs_hand.py) кладутся один раз в скрытый <svg><defs>, на грифе — ссылки <use>:
   * панель перерисовывается на каждой ноте, и таскать ≈300 КБ картинок в каждой перерисовке незачем. */
  let defsReady = false;
  function spriteDefs() {
    if (defsReady) return true;
    if (!document.body) return false;
    const H = GT.HAND;
    const img = (id, P) => '<image id="' + id + '" href="' + P.u + '" width="' + P.w + '" height="' + P.h + '" preserveAspectRatio="none"/>';
    const d = document.createElement("div");
    d.innerHTML = '<svg width="0" height="0" style="position:absolute;width:0;height:0" aria-hidden="true"><defs>' +
      Object.keys(H.palm).map((k) => img("gth-palm-" + k, H.palm[k])).join("") +
      Object.keys(H.fingers).map((f) => H.fingers[f].map((P, j) => (P ? img("gth-f-" + (P.id = f + "-" + j), P) : "")).join("")).join("") +
      /* кисть уходит за верхний край панели — там она плавно растворяется, а не обрезается линией */
      '<linearGradient id="gth-fg" gradientUnits="userSpaceOnUse" x1="0" y1="2" x2="0" y2="40"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>' +
      '<mask id="gth-fade" maskUnits="userSpaceOnUse" x="-200" y="-200" width="1100" height="800"><rect x="-200" y="-200" width="1100" height="800" fill="url(#gth-fg)"/></mask>' +
      "</defs></svg>";
    document.body.appendChild(d.firstChild);
    return (defsReady = true);
  }
  /* картинка руки P (из <defs>, id) с левым верхним углом в (x, y), масштаб sx, sy от её точек; flipX — зеркально (левша) */
  function sprite(id, P, x, y, sx, sy, flipX) {
    const w = P.w * sx;
    return '<use href="#' + id + '" transform="translate(' + (x + (flipX ? w : 0)).toFixed(1) + " " + y.toFixed(1) + ") scale(" + (flipX ? -sx : sx).toFixed(4) + " " + sy.toFixed(4) + ')"/>';
  }

  GT.draw = { tabSection, sheet, fretboard };
})(window.GT);
