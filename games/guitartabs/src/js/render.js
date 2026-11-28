"use strict";
/* Отрисовка: табулатура (SVG по строкам), текст с аккордами, гриф */
(function (GT) {
  const esc = GT.esc;

  /* Табулатура одной секции. opts: {width, scale}. Возвращает HTML строк-SVG; события помечены data-i (индекс в tl.events). */
  function tabSection(tl, S, opts) {
    const sc = opts.scale || 1;
    const width = Math.max(240, opts.width || 360);
    const gap = 12.5 * sc, top = 16 * sc, padL = 24 * sc, pad = 11 * sc;
    const staffH = gap * 5;
    const stems = opts.stems !== false;
    const rowH = top + staffH + (stems ? 26 * sc : 12 * sc);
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

    let html = "";
    rows.forEach((r) => {
      const k = r.last && r.sum < avail * 0.6 ? 1 : avail / r.sum;
      const W = padL + r.sum * k + 2;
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

  /* Гриф 0–15 ладов. notes: [{s,f}], opts: {tun, capo, lefty, names} */
  function fretboard(notes, opts) {
    const FR = 15, W = 640, H = 120, x0 = 26, y0 = 14, gy = (H - 2 * y0) / 5;
    const fx = (f) => {
      const k = 1 - Math.pow(2, -f / 12) / 1;
      const kmax = 1 - Math.pow(2, -FR / 12);
      return x0 + (k / kmax) * (W - x0 - 8);
    };
    const X = (f) => (opts.lefty ? W - fx(f) + x0 - 8 : fx(f));
    let s = '<svg class="fb" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid meet">';
    s += '<rect x="' + Math.min(X(0), X(FR)) + '" y="' + (y0 - 6) + '" width="' + Math.abs(X(FR) - X(0)) + '" height="' + (gy * 5 + 12) + '" rx="4" class="fb-wood"/>';
    [3, 5, 7, 9, 15].forEach((f) => (s += '<circle cx="' + ((X(f) + X(f - 1)) / 2).toFixed(1) + '" cy="' + (y0 + gy * 2.5) + '" r="4" class="fb-in"/>'));
    s += '<circle cx="' + ((X(12) + X(11)) / 2).toFixed(1) + '" cy="' + (y0 + gy * 1.5) + '" r="4" class="fb-in"/><circle cx="' + ((X(12) + X(11)) / 2).toFixed(1) + '" cy="' + (y0 + gy * 3.5) + '" r="4" class="fb-in"/>';
    for (let f = 0; f <= FR; f++) s += '<line x1="' + X(f).toFixed(1) + '" x2="' + X(f).toFixed(1) + '" y1="' + (y0 - 6) + '" y2="' + (y0 + gy * 5 + 6) + '" class="' + (f === 0 ? "fb-nut" : "fb-fr") + '"/>';
    if (opts.capo > 0 && opts.capo <= FR) s += '<rect x="' + (X(opts.capo) - 3).toFixed(1) + '" y="' + (y0 - 8) + '" width="6" height="' + (gy * 5 + 16) + '" rx="3" class="fb-capo"/>';
    for (let i = 0; i < 6; i++) s += '<line x1="' + Math.min(X(0), X(FR)) + '" x2="' + Math.max(X(0), X(FR)) + '" y1="' + (y0 + i * gy).toFixed(1) + '" y2="' + (y0 + i * gy).toFixed(1) + '" class="fb-s" stroke-width="' + (0.8 + i * 0.28).toFixed(2) + '"/>';
    [1, 3, 5, 7, 9, 12, 15].forEach((f) => (s += '<text x="' + ((X(f) + X(f - 1)) / 2).toFixed(1) + '" y="' + (H - 1) + '" class="fb-num">' + f + "</text>"));
    (notes || []).forEach((n) => {
      if (n.f < 0) return;
      const f = n.f + (opts.capo || 0);
      if (f > FR) return;
      const cx = f === 0 ? X(0) - (opts.lefty ? -10 : 10) : (X(f) + X(f - 1)) / 2;
      const cy = y0 + (n.s - 1) * gy;
      const lab = opts.names ? GT.th.NICE[(opts.tun[6 - n.s] + f) % 12] : String(f);
      s += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="8.5" class="fb-dot"/><text x="' + cx.toFixed(1) + '" y="' + (cy + 3.6).toFixed(1) + '" class="fb-lab">' + esc(lab) + "</text>";
    });
    return s + "</svg>";
  }

  GT.draw = { tabSection, sheet, fretboard };
})(window.GT);
