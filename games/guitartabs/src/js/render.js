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
    const markH = 13 * sc;

    let html = "";
    rows.forEach((r) => {
      const k = r.last && r.sum < avail * 0.6 ? 1 : avail / r.sum;
      const W = padL + r.sum * k + 2;
      const marked = hand && r.bars.some(({ B }) => B.ev.some(posAt));
      const top = top0 + (marked ? markH : 0), rowH = rowH0 + (marked ? markH : 0);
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
          if (pm) s += posMark(pm, cx - hw - 1.5 * sc, top, staffH, sc);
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
  function posMark(pm, x, top, staffH, sc) {
    const g = pm.g, dir = pm.prev ? Math.sign(g.pos - pm.prev.pos) : 0;
    const y = top - 6 * sc, fs = 10.5 * sc;
    const label = GT.t(g.pos + " лад", "fret " + g.pos);
    let s = '<g class="pm' + (pm.prev ? "" : " start") + '"><line class="pm-l" x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (y + 2 * sc).toFixed(1) + '" y2="' + (top + staffH).toFixed(1) + '"/>';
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
    let F0 = 0, F1 = 15;
    if (hand) {
      let a = hand.pos + capo, b = a + 3;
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
    const press = hand ? GT.music.fingering(notes.filter((n) => n.f + capo <= F1), hand.pos) : null;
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
      const pos = hand.pos + capo, fw = (f) => Math.abs(X(f - 1) - X(f));
      /* снимок с баррэ — только для настоящего баррэ (от 4 струн); мини-баррэ на 2–3 тонких струнах — обычная постановка */
      const ph = IMG ? GT.HAND[press.some((x) => x.barre && x.ss.length >= 4) ? "barre" : "pos"] : null;
      let nail = null;
      if (ph) {
        /* фото: гриф на снимке совмещается с нарисованным грифом по высоте, по горизонтали кончики пальцев
         * встают над ладами позиции (указательный — на ладу pos); масштаб один, рука не искажается */
        const k = (yb + 6 - (y0 - 6)) / (ph.neck[1] - ph.neck[0]);
        const tgt = [0, 1, 2, 3].map((i) => atFret(GT.clamp(pos + i, F0 + 1, F1)));
        const tx = ph.tips.map((t) => (opts.lefty ? ph.w - t[0] : t[0]) * k);
        const x = tgt.reduce((a, b) => a + b, 0) / 4 - tx.reduce((a, b) => a + b, 0) / 4;
        const y = y0 - 6 - ph.neck[0] * k;
        s += '<g class="fb-hand" mask="url(#gth-fade)">' + sprite(ph === GT.HAND.pos ? "pos" : "barre", x, y, k, k, opts.lefty, false) + "</g>";
        nail = ph.tips.map((t, i) => [x + tx[i], y + t[1] * k - fw(GT.clamp(pos + i, F0 + 1, F1)) * 0.22]);
      }
      /* номера пальцев на ногтях: янтарный — палец сейчас жмёт, серый — свободен */
      if (nail) nail.forEach(([nx, ny], i) => {
        const mine = press.filter((x) => x.n === i + 1), on = mine.length > 0;
        /* метка нажатой ноты оказалась прямо под ногтем — второй номер рядом не нужен */
        if (mine.some((x) => x.ss.some((st) => Math.hypot(atFret(x.f + capo) - nx, SY(st) - ny) < 24))) return;
        s += '<circle cx="' + nx.toFixed(1) + '" cy="' + ny.toFixed(1) + '" r="8" class="fb-tip' + (on ? " on" : "") + '"/><text x="' + nx.toFixed(1) + '" y="' + (ny + 4).toFixed(1) + '" class="fb-tn' + (on ? " on" : "") + '">' + (i + 1) + "</text>";
      });
      /* нажатые ноты: метка на струне у ладовой пластины с номером пальца; баррэ — полоса поперёк струн */
      press.forEach((x) => {
        const cx = atFret(x.f + capo);
        if (x.barre) {
          const t = SY(Math.min(...x.ss)) - 9, b = SY(Math.max(...x.ss)) + 9;
          s += '<rect x="' + (cx - 9).toFixed(1) + '" y="' + t.toFixed(1) + '" width="18" height="' + (b - t).toFixed(1) + '" rx="9" class="fb-mk"/>';
          s += '<text x="' + cx.toFixed(1) + '" y="' + (b - 5).toFixed(1) + '" class="fb-tn on">' + x.n + "</text>";
          return;
        }
        x.ss.forEach((st) => {
          s += '<circle cx="' + cx.toFixed(1) + '" cy="' + SY(st).toFixed(1) + '" r="9.5" class="fb-mk"/><text x="' + cx.toFixed(1) + '" y="' + (SY(st) + 4.5).toFixed(1) + '" class="fb-tn on">' + x.n + "</text>";
        });
      });
      if (opts.names) press.forEach((x) => x.ss.forEach((st) => (s += '<text x="' + (atFret(x.f + capo) + 12).toFixed(1) + '" y="' + (SY(st) - 6).toFixed(1) + '" class="fb-nn">' + esc(nm(st, x.f + capo)) + "</text>")));
    }
    /* номера ладов: приближенный гриф — под каждым ладом */
    for (let f = F0 + 1; f <= F1; f++) if (hand || [1, 3, 5, 7, 9, 12, 15].includes(f)) s += '<text x="' + mid(f).toFixed(1) + '" y="' + (H - 2) + '" class="fb-num' + (hand ? " big" : "") + '">' + f + "</text>";
    return s + "</svg>";
  }

  /* Картинки руки (GT.HAND из build_guitartabs_hand.py) кладутся один раз в скрытый <svg><defs>, на грифе — ссылки <use>:
   * панель перерисовывается на каждой ноте, и таскать ≈90 КБ картинок в каждой перерисовке незачем. */
  let defsReady = false;
  function spriteDefs() {
    if (defsReady) return true;
    if (!document.body) return false;
    const H = GT.HAND;
    const d = document.createElement("div");
    d.innerHTML = '<svg width="0" height="0" style="position:absolute;width:0;height:0" aria-hidden="true"><defs>' +
      Object.keys(H).map((k) => '<image id="gth-' + k + '" href="' + H[k].u + '" width="' + H[k].w + '" height="' + H[k].h + '" preserveAspectRatio="none"/>').join("") +
      /* кисть уходит за верхний край панели — там она плавно растворяется, а не обрезается линией */
      '<linearGradient id="gth-fg" gradientUnits="userSpaceOnUse" x1="0" y1="2" x2="0" y2="40"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>' +
      '<mask id="gth-fade" maskUnits="userSpaceOnUse" x="-200" y="-200" width="1100" height="800"><rect x="-200" y="-200" width="1100" height="800" fill="url(#gth-fg)"/></mask>' +
      "</defs></svg>";
    document.body.appendChild(d.firstChild);
    return (defsReady = true);
  }
  /* картинка руки в прямоугольнике с левым верхним углом (x, y) и масштабами sx, sy (от пикселей картинки); flipX/flipY — зеркально */
  function sprite(k, x, y, sx, sy, flipX, flipY) {
    const P = GT.HAND[k], w = P.w * sx, h = P.h * sy;
    return '<use href="#gth-' + k + '" transform="translate(' + (x + (flipX ? w : 0)).toFixed(1) + " " + (y + (flipY ? h : 0)).toFixed(1) + ") scale(" + (flipX ? -sx : sx).toFixed(4) + " " + (flipY ? -sy : sy).toFixed(4) + ')"/>';
  }

  GT.draw = { tabSection, sheet, fretboard };
})(window.GT);
