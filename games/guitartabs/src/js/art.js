"use strict";
/* Векторные обложки, баннер и картинки подборок (никаких внешних картинок: приложение работает офлайн в песочнице) */
(function (GT) {
  const hsl = (h, s, l, a) => "hsla(" + h + "," + s + "%," + l + "%," + (a == null ? 1 : a) + ")";

  const MOTIF = {
    crown: (c) => '<path d="M24 66 30 38l13 14 7-20 7 20 13-14 6 28z" fill="' + c + '" opacity=".92"/><rect x="24" y="68" width="52" height="7" rx="2" fill="' + c + '" opacity=".75"/><circle cx="50" cy="29" r="3.5" fill="#fff" opacity=".8"/>',
    blocks: (c) => {
      const sq = (x, y, col) => '<rect x="' + x + '" y="' + y + '" width="13" height="13" rx="2" fill="' + col + '"/>';
      return sq(24, 56, c) + sq(38, 56, c) + sq(52, 56, c) + sq(38, 42, c) + sq(52, 28, "#ffd36b") + sq(66, 28, "#ffd36b") + sq(66, 42, "#ffd36b") + sq(66, 56, "#ff7a7a") + sq(24, 70, "#ff7a7a") + sq(38, 70, "#7ad1ff") + sq(52, 70, "#7ad1ff") + sq(66, 70, "#7ad1ff");
    },
    sun: (c) => {
      let r = "";
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i * Math.PI) / 8;
        r += '<line x1="' + (50 + Math.cos(a) * 24) + '" y1="' + (66 + Math.sin(a) * 24) + '" x2="' + (50 + Math.cos(a) * 36) + '" y2="' + (66 + Math.sin(a) * 36) + '" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/>';
      }
      return r + '<path d="M30 66a20 20 0 0 1 40 0z" fill="' + c + '"/><rect x="14" y="66" width="72" height="3" fill="' + c + '" opacity=".6"/><rect x="22" y="73" width="56" height="2" fill="' + c + '" opacity=".35"/>';
    },
    leaf: (c) => '<path d="M28 74C30 44 52 26 76 24c-2 26-20 48-48 50z" fill="' + c + '" opacity=".9"/><path d="M28 74 66 34" stroke="#0008" stroke-width="2"/><path d="M40 60l-2-10M48 52l-1-11M56 44l0-9M44 56l10 1M52 48l10 0" stroke="#0006" stroke-width="1.5"/>',
    notes: (c) => '<path d="M38 70V34l30-7v36" stroke="' + c + '" stroke-width="4" fill="none" stroke-linejoin="round"/><ellipse cx="32" cy="70" rx="8" ry="6" fill="' + c + '"/><ellipse cx="62" cy="63" rx="8" ry="6" fill="' + c + '"/><path d="M38 40l30-7" stroke="' + c + '" stroke-width="6"/>',
    flower: (c) => {
      let p = "";
      for (let i = 0; i < 6; i++) p += '<ellipse cx="50" cy="34" rx="8" ry="15" fill="' + c + '" opacity=".85" transform="rotate(' + i * 60 + ' 50 50)"/>';
      return p + '<circle cx="50" cy="50" r="7" fill="#ffd36b"/>';
    },
    bolt: (c) => '<path d="M56 18 30 56h17l-6 28 28-40H51z" fill="' + c + '"/>',
    rays: (c) => {
      let r = "";
      for (let i = 0; i < 12; i++) r += '<path d="M50 50 ' + (50 + Math.cos(i * 0.5236) * 60) + " " + (50 + Math.sin(i * 0.5236) * 60) + " " + (50 + Math.cos(i * 0.5236 + 0.13) * 60) + " " + (50 + Math.sin(i * 0.5236 + 0.13) * 60) + 'z" fill="' + c + '" opacity=".22"/>';
      return r + '<circle cx="50" cy="50" r="13" fill="' + c + '"/><circle cx="50" cy="50" r="20" fill="none" stroke="' + c + '" stroke-width="1.5" opacity=".6"/>';
    },
    banjo: (c) => '<rect x="47" y="12" width="6" height="44" rx="2" fill="' + c + '" opacity=".85"/><circle cx="50" cy="66" r="20" fill="#f5ecd8"/><circle cx="50" cy="66" r="20" fill="none" stroke="' + c + '" stroke-width="4"/><path d="M49 30v52M51 30v52" stroke="#5a4a3a" stroke-width=".8"/>',
    herb: (c) => '<path d="M50 84V28" stroke="' + c + '" stroke-width="3"/>' + [34, 44, 54, 64].map((y, i) => '<ellipse cx="' + (i % 2 ? 60 : 40) + '" cy="' + y + '" rx="10" ry="5" fill="' + c + '" transform="rotate(' + (i % 2 ? -30 : 30) + " " + (i % 2 ? 60 : 40) + " " + y + ')"/>').join(""),
    river: (c) => [44, 56, 68].map((y, i) => '<path d="M14 ' + y + "q12-9 24 0t24 0 24 0 24 0" + '" fill="none" stroke="' + c + '" stroke-width="' + (4 - i) + '" opacity="' + (1 - i * 0.25) + '"/>').join("") + '<path d="M18 36 34 18l10 12 8-8 14 14" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="2"/>',
    glass: (c) => '<path d="M30 30h16l-2 22a6 6 0 0 1-12 0z" fill="' + c + '" opacity=".9"/><path d="M38 58v14M32 72h12" stroke="' + c + '" stroke-width="3"/><path d="M56 30h16l-2 22a6 6 0 0 1-12 0z" fill="' + c + '" opacity=".9"/><path d="M64 58v14M58 72h12" stroke="' + c + '" stroke-width="3"/><circle cx="50" cy="22" r="2" fill="#fff"/><circle cx="44" cy="16" r="1.4" fill="#fff"/><circle cx="57" cy="15" r="1.2" fill="#fff"/>',
    star: (c) => '<path d="m50 20 7 20 21 1-17 12 6 21-17-12-17 12 6-21-17-12 21-1z" fill="' + c + '"/>' + [[22, 24], [78, 30], [26, 74], [80, 76], [66, 16]].map((p) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.6" fill="#fff" opacity=".8"/>').join(""),
    hills: (c) => '<path d="M0 74 26 50l18 14 22-26 34 36v26H0z" fill="' + c + '" opacity=".85"/><path d="M0 84 30 66l24 12 22-10 24 12v20H0z" fill="' + c + '"/>',
    ship: (c) => '<path d="M24 62h52l-8 14H32z" fill="' + c + '"/><path d="M50 20v40" stroke="' + c + '" stroke-width="3"/><path d="M52 24 72 56H52z" fill="#f2eee4"/><path d="M48 30 32 56h16z" fill="#f2eee4" opacity=".8"/><path d="M12 82q10-7 19 0t19 0 19 0 19 0" fill="none" stroke="' + c + '" stroke-width="3"/>',
    eye: (c) => '<path d="M16 50q34-34 68 0-34 34-68 0z" fill="none" stroke="' + c + '" stroke-width="4"/><circle cx="50" cy="50" r="12" fill="' + c + '"/><circle cx="50" cy="50" r="5" fill="#000"/><circle cx="54" cy="46" r="2.4" fill="#fff"/>',
    moon: (c) => '<path d="M60 18a30 30 0 1 0 22 46 24 24 0 1 1-22-46z" fill="' + c + '"/><circle cx="28" cy="26" r="1.5" fill="#fff"/><circle cx="20" cy="50" r="1.2" fill="#fff"/><circle cx="76" cy="22" r="1.3" fill="#fff"/>',
    raven: (c) => '<path d="M18 52q16-18 32-6 16-12 32 6-16-6-32 6-16-12-32-6z" fill="' + c + '"/><path d="M48 46q2-8 8-8l4 3-5 2" fill="' + c + '"/><path d="M30 76q10-8 20-2 10-6 20 2" fill="none" stroke="' + c + '" stroke-width="2" opacity=".5"/>',
    bell: (c) => '<path d="M50 18a4 4 0 0 1 4 4v3c10 3 15 12 15 24v12l7 9H24l7-9V49c0-12 5-21 15-24v-3a4 4 0 0 1 4-4z" fill="' + c + '"/><circle cx="50" cy="76" r="5" fill="' + c + '"/><path d="M14 40q-4 10 0 20M86 40q4 10 0 20" stroke="' + c + '" stroke-width="2.5" fill="none" opacity=".6"/>',
    heart: (c) => '<path d="M50 80C30 64 18 52 18 38c0-10 8-18 18-18 6 0 11 3 14 8 3-5 8-8 14-8 10 0 18 8 18 18 0 14-12 26-32 42z" fill="' + c + '"/><path d="M30 34a8 8 0 0 1 8-6" stroke="#fff" stroke-opacity=".55" stroke-width="3" fill="none" stroke-linecap="round"/>',
    pick: (c) => '<path d="M50 84C34 70 22 50 24 34c1-10 12-16 26-16s25 6 26 16c2 16-10 36-26 50z" fill="' + c + '"/>',
  };

  /* фото из GT.IMG (нарезаны из присланных листов, scripts/build_guitartabs_art.py) */
  const IMG = GT.IMG || {}, MAP = GT.IMG_MAP || { cover: {}, col: {} };
  const photo = (key, cls) => (IMG[key] ? '<img class="ph' + (cls ? " " + cls : "") + '" src="' + IMG[key] + '" alt="" decoding="async" draggable="false">' : "");
  const coverUrl = (song) => (song && MAP.cover[song.id] ? IMG["c:" + MAP.cover[song.id]] || null : null);
  const icon = (name) => photo("e:" + name, "empty-img");
  /* картинки из качественных оригиналов (art/hq). Крупно показываем только их — плитки листа (~270 px) на большом месте дают пиксели */
  const HQ = new Set(GT.IMG_HQ || []);
  const isHQ = (key) => HQ.has(key);
  const coverHQ = (song) => !!(song && MAP.cover[song.id] && HQ.has("c:" + MAP.cover[song.id]));
  /* значок атласа для подборки без качественного постера */
  const COL_IC = { acoustic: "guitar", paper: "playlist", crowd: "bars", balalaika: "mic", amp: "guitar", staff: "piano", pick: "star" };
  /* глянцевая плитка-иконка (лист 1) и светящийся значок интерфейса (лист 2, прозрачный фон); fb — запасной SVG-значок */
  const gi = (name, cls, fb) => (IMG["g:" + name] ? '<img class="gi' + (cls ? " " + cls : "") + '" src="' + IMG["g:" + name] + '" alt="" draggable="false">' : fb || "");
  /* значок атласа в фирменном янтарном градиенте (вектор: чёткий на любом экране) */
  const ui = (name, fb) => {
    const g = GT.UIC && GT.UIC[name];
    if (!g) return fb || "";
    return '<svg class="ic uic" viewBox="0 0 24 24" fill="none" stroke="url(#gt-amber)" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + g.replace(/url\(#amber\)/g, "url(#gt-amber)") + "</svg>";
  };

  /* обложка песни: фото для каталога, нарисованная — для своих песен */
  function cover(song) {
    if (coverUrl(song)) return photo("c:" + MAP.cover[song.id]);
    const cv = song.cover || { hue: (hash(song.id) % 360), motif: "pick" };
    const h = cv.hue;
    const id = "cv" + String(song.id).replace(/[^a-z0-9]/gi, "");
    const mot = MOTIF[cv.motif] || MOTIF.pick;
    let inner = mot(hsl(h, 85, 66));
    if (cv.motif === "pick" || !song.cover) {
      const ini = (song.title || "?").trim().slice(0, 1).toUpperCase();
      inner += '<text x="50" y="58" text-anchor="middle" font-size="26" font-weight="800" fill="#111" font-family="system-ui,-apple-system,Segoe UI,sans-serif">' + GT.esc(ini) + "</text>";
    }
    return (
      '<svg viewBox="0 0 100 100" class="cover-svg" aria-hidden="true"><defs><radialGradient id="' + id + '" cx="35%" cy="30%" r="90%"><stop offset="0" stop-color="' + hsl(h, 70, 32) + '"/><stop offset=".6" stop-color="' + hsl(h, 60, 14) + '"/><stop offset="1" stop-color="' + hsl(h, 50, 7) + '"/></radialGradient></defs>' +
      '<rect width="100" height="100" fill="url(#' + id + ')"/>' + inner + "</svg>"
    );
  }
  function hash(s) {
    let h = 7;
    for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return h;
  }

  /* баннер «Play. Learn. Rock.»: сцена с огнями и гриф электрогитары */
  function hero() {
    /* фото в родном размере справа (не растягивается), под ним — его же размытая копия на всю ширину баннера */
    if (IMG.hero && HQ.has("hero")) return '<div class="hero-art hero-ph hq">' + photo("hero", "ph-full") + "</div>";   /* оригинал ~1000 px: на всю ширину */
    if (IMG.hero) return '<div class="hero-art hero-ph">' + photo("hero", "ph-amb") + photo("hero", "ph-main") + "</div>";
    let frets = "", strings = "", dots = "";
    let x = 0;
    for (let i = 0; i < 16; i++) {
      x += 30 - i * 0.9;
      frets += '<rect x="' + x.toFixed(1) + '" y="-15" width="2.2" height="30" fill="url(#hfr)"/>';
      if ([3, 5, 7, 9, 15].includes(i + 1)) dots += '<circle cx="' + (x - (30 - i * 0.9) / 2).toFixed(1) + '" cy="0" r="2.6" fill="#efe6d2" opacity=".85"/>';
      if (i + 1 === 12) dots += '<circle cx="' + (x - 12).toFixed(1) + '" cy="-7" r="2.4" fill="#efe6d2" opacity=".85"/><circle cx="' + (x - 12).toFixed(1) + '" cy="7" r="2.4" fill="#efe6d2" opacity=".85"/>';
    }
    for (let i = 0; i < 6; i++) strings += '<line x1="-70" y1="' + (-11 + i * 4.4) + '" x2="470" y2="' + (-11 + i * 4.4) + '" stroke="#d9d4c8" stroke-opacity=".75" stroke-width="' + (1.4 - i * 0.12) + '"/>';
    const bokeh = [[300, 40, 9, "#ff6a2a"], [338, 120, 7, "#4aa8ff"], [372, 92, 5, "#56b6ff"], [262, 22, 5, "#ffb35a"], [388, 30, 4, "#ff8b3d"], [230, 70, 3, "#7cc4ff"], [356, 160, 4, "#3e8ef0"]]
      .map((b, i) => '<g class="bk" style="--i:' + i + '"><circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] * 2.2 + '" fill="' + b[3] + '" opacity=".16"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="' + b[3] + '" opacity=".85" filter="url(#hblur)"/></g>')
      .join("");
    return (
      '<svg class="hero-art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' +
      '<radialGradient id="hbg" cx="75%" cy="25%" r="80%"><stop offset="0" stop-color="#2a1a12"/><stop offset=".55" stop-color="#120d0d"/><stop offset="1" stop-color="#07080b"/></radialGradient>' +
      '<linearGradient id="hneck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d79a4c"/><stop offset=".5" stop-color="#b8792f"/><stop offset="1" stop-color="#7c4c1c"/></linearGradient>' +
      '<linearGradient id="hfr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3efe6"/><stop offset="1" stop-color="#8e8a82"/></linearGradient>' +
      '<linearGradient id="hbody" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c2f36"/><stop offset="1" stop-color="#0c0d10"/></linearGradient>' +
      '<linearGradient id="hfade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#07080b" stop-opacity=".92"/><stop offset=".55" stop-color="#07080b" stop-opacity=".25"/><stop offset="1" stop-color="#07080b" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="hbot" x1="0" y1="0" x2="0" y2="1"><stop offset=".6" stop-color="#07080b" stop-opacity="0"/><stop offset="1" stop-color="#07080b" stop-opacity=".9"/></linearGradient>' +
      '<filter id="hblur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter></defs>' +
      '<rect width="400" height="300" fill="url(#hbg)"/>' + bokeh +
      '<g transform="translate(170 300) rotate(-38)">' +
      '<path d="M-150 -70c40-20 90-18 120 6 22 18 40 22 60 18v92c-20-4-38 0-60 18-30 24-80 26-120 6-40-20-48-120 0-140z" fill="url(#hbody)" stroke="#c89b4a" stroke-width="2.5"/>' +
      '<rect x="-112" y="-30" width="30" height="60" rx="5" fill="#16171b" stroke="#3a3c42"/><rect x="-66" y="-30" width="30" height="60" rx="5" fill="#16171b" stroke="#3a3c42"/>' +
      '<g fill="#9aa0a8">' + [-22, -11, 0, 11, 22].map((y) => '<circle cx="-97" cy="' + y + '" r="2"/><circle cx="-51" cy="' + y + '" r="2"/>').join("") + "</g>" +
      '<rect x="10" y="-15" width="440" height="30" fill="url(#hneck)"/>' + '<g transform="translate(10 0)">' + frets + dots + "</g>" + strings +
      '<path d="M450 -17h50l12 8v26l-12 8h-50z" fill="#14151a" stroke="#c89b4a" stroke-width="1.5"/>' +
      '</g><path d="M60 150q50 30 52 90" stroke="#3b2a22" stroke-width="30" stroke-linecap="round" opacity=".55"/>' +
      '<rect width="400" height="300" fill="url(#hfade)"/><rect width="400" height="300" fill="url(#hbot)"/></svg>'
    );
  }

  /* картинки подборок */
  function collection(kind, color) {
    const pk = MAP.col[kind] && "p:" + MAP.col[kind];
    if (pk && IMG[pk] && HQ.has(pk)) return photo(pk, "col-art");
    /* постер есть только в низком разрешении: он идёт размытым фоном (без пикселей), поверх — чёткий векторный значок */
    if (pk && IMG[pk]) return '<div class="col-art col-soft">' + photo(pk, "col-blur") + '<span class="col-ic">' + ui(COL_IC[kind] || "disc") + "</span></div>";
    const bg = (a, b) => '<defs><linearGradient id="cg' + kind + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><rect width="160" height="200" fill="url(#cg' + kind + ')"/>';
    let s = "";
    switch (kind) {
      case "acoustic":
        s = bg("#3a2414", "#0e0a08") +
          '<g transform="rotate(-24 90 120)"><ellipse cx="92" cy="150" rx="62" ry="56" fill="#a8642a"/><ellipse cx="92" cy="96" rx="46" ry="42" fill="#b8733a"/><ellipse cx="92" cy="120" rx="58" ry="70" fill="none"/>' +
          '<circle cx="92" cy="118" r="17" fill="#1a0f08"/><circle cx="92" cy="118" r="21" fill="none" stroke="#e7c79a" stroke-width="2"/><rect x="84" y="-40" width="16" height="140" fill="#3b2514"/>' +
          [0, 1, 2, 3, 4, 5].map((i) => '<line x1="' + (86 + i * 2.4) + '" y1="-40" x2="' + (86 + i * 2.4) + '" y2="176" stroke="#efe6d2" stroke-width=".7" opacity=".8"/>').join("") +
          '<rect x="76" y="168" width="32" height="7" rx="2" fill="#2a1a0e"/></g>';
        break;
      case "paper":
        s = bg("#2c241a", "#0e0c0a") +
          '<g transform="rotate(-8 80 100)"><rect x="26" y="18" width="104" height="150" rx="4" fill="#ece3d1"/>' +
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => '<path d="M38 ' + (40 + i * 12) + "q8-4 16 0t16 0 16 0 16 0 14 0" + '" fill="none" stroke="#5b4f42" stroke-width="1.2" opacity="' + (i % 3 === 0 ? 0.9 : 0.55) + '"/>').join("") +
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => '<circle cx="31" cy="' + (26 + i * 12) + '" r="2.4" fill="#2c241a"/>').join("") +
          '</g><g transform="rotate(28 120 100)"><rect x="112" y="30" width="10" height="120" rx="5" fill="#15151a"/><path d="M112 150h10l-5 16z" fill="#15151a"/></g>';
        break;
      case "crowd":
        s = bg("#3a1630", "#0c0810") +
          [[30, "#ff5a8a"], [80, "#ffb347"], [130, "#7a7aff"]].map((b) => '<path d="M' + b[0] + ' 0 ' + (b[0] - 30) + " 150h60z" + '" fill="' + b[1] + '" opacity=".22"/><circle cx="' + b[0] + '" cy="8" r="5" fill="' + b[1] + '"/>').join("") +
          '<g fill="#07060a">' + [10, 30, 52, 72, 96, 118, 140, 156].map((x, i) => '<circle cx="' + x + '" cy="' + (150 + (i % 2) * 6) + '" r="12"/><rect x="' + (x - 14) + '" y="' + (158 + (i % 2) * 6) + '" width="28" height="60" rx="12"/>').join("") +
          '<path d="M44 130l-6-26M120 128l8-28" stroke="#07060a" stroke-width="7" stroke-linecap="round"/></g>';
        break;
      case "balalaika":
        s = bg("#3a1430", "#0c0810") + '<g transform="rotate(-18 80 110)"><path d="M80 70 34 168h92z" fill="#d9883a"/><path d="M80 70 34 168h92z" fill="none" stroke="#5a2e10" stroke-width="2"/><circle cx="80" cy="132" r="9" fill="#2a160a"/>' +
          '<rect x="75" y="-10" width="10" height="84" fill="#4a2a12"/>' + [0, 1, 2].map((i) => '<line x1="' + (77 + i * 3) + '" y1="-10" x2="' + (70 + i * 10) + '" y2="160" stroke="#f0e6d0" stroke-width=".8"/>').join("") +
          '</g><g fill="#ffd36b" opacity=".9"><circle cx="128" cy="30" r="3"/><circle cx="140" cy="48" r="2"/><circle cx="26" cy="40" r="2"/></g>';
        break;
      case "amp":
        s = bg("#3a1c0c", "#0c0908") + '<rect x="18" y="70" width="124" height="104" rx="8" fill="#16161a" stroke="#3a3a42" stroke-width="2"/><rect x="28" y="96" width="104" height="68" rx="4" fill="#24242a"/>' +
          Array.from({ length: 7 }, (_, i) => '<line x1="30" y1="' + (102 + i * 9) + '" x2="130" y2="' + (102 + i * 9) + '" stroke="#34343c" stroke-width="3"/>').join("") +
          [40, 60, 80, 100, 120].map((x) => '<circle cx="' + x + '" cy="83" r="4" fill="#c9a24a"/>').join("") +
          '<path d="M92 4 62 52h20l-8 30 34-46H86z" fill="' + color + '"/>';
        break;
      case "staff":
        s = bg("#14203a", "#080a10") + Array.from({ length: 5 }, (_, i) => '<line x1="0" y1="' + (70 + i * 12) + '" x2="160" y2="' + (70 + i * 12) + '" stroke="#c8d4ff" stroke-opacity=".5" stroke-width="1.4"/>').join("") +
          [[40, 106], [70, 94], [100, 82], [130, 100]].map((n) => '<ellipse cx="' + n[0] + '" cy="' + n[1] + '" rx="7.5" ry="5.5" fill="#e8eeff" transform="rotate(-20 ' + n[0] + " " + n[1] + ')"/><line x1="' + (n[0] + 7) + '" y1="' + n[1] + '" x2="' + (n[0] + 7) + '" y2="' + (n[1] - 38) + '" stroke="#e8eeff" stroke-width="2"/>').join("") +
          '<path d="M47 68h90" stroke="#e8eeff" stroke-width="5"/>';
        break;
      default:
        s = bg("#0f2c2a", "#070b0b") + '<g transform="translate(30 30) scale(1)"><path d="M50 150C26 128 6 94 10 66c2-18 20-30 40-30s38 12 40 30c4 28-16 62-40 84z" fill="' + color + '"/><text x="50" y="104" text-anchor="middle" font-size="44" font-weight="800" fill="#08201e" font-family="system-ui,sans-serif">1</text></g>';
    }
    return '<svg class="col-art" viewBox="0 0 160 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + s + "</svg>";
  }

  GT.art = { cover, hero, collection, coverUrl, coverHQ, isHQ, icon, photo, gi, ui };
})(window.GT);
