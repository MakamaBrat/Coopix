"use strict";
/* Общие помощники: DOM, экранирование, язык, события, иконки */
(function () {
  const GT = (window.GT = {});

  GT.$ = (s, r) => (r || document).querySelector(s);
  GT.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  GT.esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  GT.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  GT.fmtTime = (s) => {
    s = Math.max(0, Math.round(s || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  };
  GT.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  GT.debounce = (fn, ms) => {
    let t = 0;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  };

  /* события */
  const L = {};
  GT.on = (e, f) => (L[e] = L[e] || []).push(f);
  GT.emit = (e, d) =>
    (L[e] || []).forEach((f) => {
      try {
        f(d);
      } catch (x) {
        console.error(x);
      }
    });

  /* язык: ru | en. Тексты пишутся парой GT.t("по-русски", "in English") */
  GT.lang = "ru";
  GT.t = (ru, en) => (GT.lang === "en" && en != null ? en : ru);
  GT.plural = (n, ru1, ru2, ru5, en1, enN) => {
    if (GT.lang === "en") return n === 1 ? en1 : enN;
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return ru5;
    if (b === 1) return ru1;
    if (b >= 2 && b <= 4) return ru2;
    return ru5;
  };
  GT.songsN = (n) => n + " " + GT.plural(n, "песня", "песни", "песен", "song", "songs");

  /* иконки: 24×24, обводка currentColor */
  const NUM = (x) =>
    '<text x="12" y="15.2" font-size="7" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="system-ui,-apple-system,Segoe UI,sans-serif">' + x + "</text>";
  const IC = {
    lib: '<path d="M4 8.5h16V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M6.5 8.5v-3A1.5 1.5 0 0 1 8 4h8a1.5 1.5 0 0 1 1.5 1.5v3"/><path d="M9.5 12.5a2.5 2.5 0 0 0 5 0"/>',
    heart: '<path d="M12 20.3s-8.3-5-8.3-10.6c0-2.9 2.1-4.9 4.6-4.9 1.6 0 3 .8 3.7 2.1.7-1.3 2.1-2.1 3.7-2.1 2.5 0 4.6 2 4.6 4.9 0 5.6-8.3 10.6-8.3 10.6z"/>',
    guitar: '<path d="M14.6 9.4 20 4"/><path d="m18.5 2.5 3 3"/><path d="M13.5 10.5c-1.3-1.3-3.4-1.2-4.4.3-.5.7-.6 1.6-1.4 2-1 .5-2.3.2-3.2 1.1-1.5 1.5-.9 4.2.8 5.8 1.6 1.7 4.3 2.3 5.8.8.9-.9.6-2.2 1.1-3.2.4-.8 1.3-.9 2-1.4 1.5-1 1.6-3.1.3-4.4z"/><circle cx="9.7" cy="14.3" r="1.2"/>',
    mysongs: '<path d="M4 6h10M4 11h10M4 16h6"/><path d="M19 4.5v11"/><circle cx="16.8" cy="16" r="2.2"/><path d="m19 4.5 2.5 1.2"/>',
    crown: '<path d="M3.5 8.5 8 12.5l4-6.5 4 6.5 4.5-4-1.8 10H5.3z"/><path d="M5.5 21h13"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    back: '<path d="M20 12H5"/><path d="m11 5-7 7 7 7"/>',
    more: '<circle cx="12" cy="12" r="9.5"/><circle cx="8" cy="12" r=".9" fill="currentColor"/><circle cx="12" cy="12" r=".9" fill="currentColor"/><circle cx="16" cy="12" r=".9" fill="currentColor"/>',
    morev: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="8" r=".9" fill="currentColor"/><circle cx="12" cy="12" r=".9" fill="currentColor"/><circle cx="12" cy="16" r=".9" fill="currentColor"/>',
    play: '<path d="M8 5.2v13.6L19.5 12z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6.5" y="5" width="3.8" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.7" y="5" width="3.8" height="14" rx="1" fill="currentColor" stroke="none"/>',
    prev: '<path d="M17.5 5.5v13L8.5 12z"/><path d="M6 5.5v13"/>',
    next: '<path d="M6.5 5.5v13l9-6.5z"/><path d="M18 5.5v13"/>',
    rw: '<path d="M5 12a7 7 0 1 0 2.1-5"/><path d="M6.6 3.3 7 7l3.7-.4"/>' + NUM(15),
    ff: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M17.4 3.3 17 7l-3.7-.4"/>' + NUM(15),
    loop: '<path d="m17 2.5 3 3-3 3"/><path d="M4 11.5v-1a5 5 0 0 1 5-5h11"/><path d="m7 21.5-3-3 3-3"/><path d="M20 12.5v1a5 5 0 0 1-5 5H4"/>',
    speed: '<path d="M4.3 17.5a8.5 8.5 0 1 1 15.4 0"/><path d="m12 13.5 4-4.5"/><circle cx="12" cy="13.5" r="1.3" fill="currentColor"/>',
    capo: '<path d="M7 3.5h10M7 20.5h10"/><path d="M8.5 3.5v2.2L12 12l-3.5 6.3v2.2M15.5 3.5v2.2L12 12l3.5 6.3v2.2"/>',
    tune: '<path d="M9 3v7a3 3 0 0 0 6 0V3"/><path d="M12 13v8"/>',
    metro: '<path d="M9.2 3.5h5.6l3.7 17h-13z"/><path d="m12 15 5-8.5"/><path d="M7.2 16.5h9.6"/>',
    expand: '<path d="M14 4h6v6"/><path d="m20 4-6.5 6.5"/><path d="M10 20H4v-6"/><path d="m4 20 6.5-6.5"/>',
    fret: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9.3h18M3 14.7h18M9 4v16M15 4v16"/>',
    sliders: '<path d="M6 3v5M6 12v9M12 3v9M12 16v5M18 3v3M18 10v11"/><circle cx="6" cy="10" r="2"/><circle cx="12" cy="14" r="2"/><circle cx="18" cy="8" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    chev: '<path d="m9 5 7 7-7 7"/>',
    chevd: '<path d="m6 9 6 6 6-6"/>',
    trash: '<path d="M4.5 6.5h15"/><path d="M9.5 6.5v-2h5v2"/><path d="m6.5 6.5 1 13a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5v-3a4 4 0 0 1 8 0v3"/>',
    upload: '<path d="M12 15V4"/><path d="M7.5 8.5 12 4l4.5 4.5"/><path d="M4.5 15v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15"/>',
    download: '<path d="M12 4v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 15v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    note: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>',
    store: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5h16v1a3 3 0 0 1-5.3 1.9 3 3 0 0 1-5.4 0A3 3 0 0 1 4 10.5z"/><path d="M5.5 13v7.5h13V13"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".9" fill="currentColor"/>',
    sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>',
    sections: '<path d="M4 6h16M4 12h10M4 18h13"/>',
    text: '<path d="M5 6V4.5h14V6"/><path d="M12 4.5v15"/><path d="M9 19.5h6"/>',
    hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5"/><path d="M14 10.5V5.5a1.5 1.5 0 0 1 3 0V13"/><path d="M17 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.6-2.8L3.8 15a1.6 1.6 0 0 1 2.4-2.1L8 14.5"/>',
    folder: '<path d="M3.5 6.5a2 2 0 0 1 2-2H10l2 2.5h6.5a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  };
  /* значок из атласа владельца (GT.UIC, генерируется в img.js) вместо своего: имя у нас -> имя в атласе; prev = зеркальный next */
  const UMAP = { heart: "heart", star: "star", play: "play", pause: "pause", next: "next", prev: "next", loop: "repeat", guitar: "guitar", mysongs: "playlist", download: "download" };
  const fromAtlas = (name, cls, filled) => {
    const g = GT.UIC && UMAP[name] && GT.UIC[UMAP[name]];
    if (!g) return null;
    let body = g.replace(/fill="url\(#amber\)"/g, 'class="f"').replace(/url\(#amber\)|#ffbe72/g, "currentColor");
    if (name === "prev") body = '<g transform="matrix(-1 0 0 1 24 0)">' + body + "</g>";
    return '<svg class="ic ' + (cls || "") + '" viewBox="0 0 24 24" fill="' + (filled ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + "</svg>";
  };
  GT.ic = (name, cls, filled) =>
    fromAtlas(name, cls, filled) ||
    '<svg class="ic ' + (cls || "") + '" viewBox="0 0 24 24" fill="' + (filled ? "currentColor" : "none") +
    '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[name] || "") + "</svg>";
})();
