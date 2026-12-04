"use strict";
/* Экраны: библиотека, списки, избранное, мои песни, Premium, библиотека аккордов */
(function (GT) {
  const { $, $$, esc, t, ic, state: S } = GT;
  const C = GT.catalog;

  const colTitle = (c) => (GT.lang === "en" ? c.en : c.ru);
  const colSongs = (c) => {
    const l = GT.allSongs().filter(c.f);
    return c.sort === "plays" ? l.sort((a, b) => GT.popularity(b) - GT.popularity(a)) : l;
  };

  function searchSongs(q) {
    const n = q.trim().toLowerCase().replace(/ё/g, "е");
    if (!n) return [];
    const norm = (x) => String(x || "").toLowerCase().replace(/ё/g, "е");
    const res = [];
    GT.allSongs().forEach((s) => {
      const head = [s.title, s.titleRu, s.artist, s.artistRu].map(norm).join(" ");
      if (head.includes(n)) res.push({ s, w: 2 });
      else if (norm(s.sheet || (s.type === "chords" ? s.src : "")).includes(n)) res.push({ s, w: 1, lyr: true });
    });
    return res.sort((a, b) => b.w - a.w || GT.popularity(b.s) - GT.popularity(a.s));
  }

  /* ================= Библиотека ================= */
  function homeDyn(q) {
    if (q && q.trim()) {
      const r = searchSongs(q);
      if (!r.length) return '<div class="empty sm">' + ic("search") + "<p>" + t("Ничего не нашлось. Попробуйте другое название или добавьте свою песню во вкладке «Мои песни».", "Nothing found. Try another name or add your own song in My Songs.") + "</p></div>";
      return '<div class="sec-h"><h2>' + t("Результаты", "Results") + '</h2><span class="dim">' + r.length + "</span></div><div class=\"list\">" + r.map((x) => GT.songRow(x.s, { kind: true })).join("") + "</div>";
    }
    const pop = GT.allSongs().filter((s) => s.builtin).sort((a, b) => GT.popularity(b) - GT.popularity(a)).slice(0, 6);   /* на телефоне видно 4 (CSS .list.pop) */
    let h = "";
    const rec = S.recent.map(GT.getSong).filter(Boolean);
    if (rec.length) {
      h += '<div class="sec-h"><h2>' + GT.art.ui("play") + t("Продолжить", "Continue") + "</h2></div><div class=\"hscroll recent\">" +
        rec.map((s) => '<button class="rc" data-act="open" data-id="' + esc(s.id) + '"><div class="cover">' + GT.art.cover(s) + '</div><div class="rc-t">' + esc(GT.title(s)) + "</div></button>").join("") + "</div>";
    }
    /* избранное — раздел главной (отдельной вкладки нет); пока пусто, раздела нет совсем */
    const fav = S.fav.map(GT.getSong).filter(Boolean);
    if (fav.length) {
      h += '<div class="sec-h"><h2>' + GT.art.ui("heart", ic("heart")) + t("Избранное", "Favorites") + "</h2>" + (fav.length > 3 ? '<button class="link" data-act="favs">' + t("Все", "See all") + " · " + fav.length + "</button>" : "") + "</div>";
      h += '<div class="list">' + fav.slice(0, 3).map((s) => GT.songRow(s)).join("") + "</div>";
    }
    h += '<div class="sec-h"><h2>' + GT.art.ui("bars") + t("Популярное", "Popular") + '</h2><button class="link" data-act="see-all">' + t("Все", "See all") + "</button></div>";
    h += '<div class="list pop">' + pop.map((s) => GT.songRow(s)).join("") + "</div>";
    h += '<div class="sec-h"><h2>' + GT.art.ui("playlist") + t("Подборки", "Collections") + '</h2></div><div class="hscroll cols">';
    h += C.COLLECTIONS.filter((c) => colSongs(c).length).map((c) => {   /* пустые подборки (каталог сейчас урезан) не показываем */
      const n = colSongs(c).length;
      return '<button class="col" data-act="col" data-col="' + c.id + '">' + GT.art.collection(c.art, c.color) + '<div class="col-tx"><div class="col-t">' + esc(colTitle(c)) + '</div><div class="col-n" style="color:' + c.color + '">' + GT.songsN(n) + "</div></div></button>";
    }).join("");
    h += "</div>";
    /* все песни — только на широком экране (CSS .home-all): там главная иначе кончается пустотой */
    const all = GT.allSongs().filter((s) => s.builtin).sort((a, b) => GT.title(a).localeCompare(GT.title(b)));
    h += '<div class="sec-h home-all"><h2>' + GT.art.ui("guitar") + t("Все песни", "All songs") + '</h2><span class="dim">' + all.length + "</span></div>";
    h += '<div class="list home-all">' + all.map((s) => GT.songRow(s, { kind: true })).join("") + "</div>";
    return h;
  }

  GT.screens.home = {
    /* без шапки и поиска (просьба владельца 29.11): сразу баннер; меню «⋯» — стеклянная кнопка в углу баннера */
    html() {
      return (
        '<div class="pad home-pad">' +
        '<div class="hero">' + GT.art.hero() + '<button class="hero-menu" data-act="menu" aria-label="Menu">' + ic("more") + "</button>" +
        '<div class="hero-tx"><h1>' + t("Играй.", "Play.") + "<br>" + t("Учись.", "Learn.") + "<br><em>" + t("Зажигай.", "Rock.") + "</em></h1><p>" +
        t("Любимые песни по табам и аккордам — со звуком и подсветкой", "Play your favorite songs using guitar tabs") + "</p></div></div>" +
        homeDyn("") + "</div>"
      );
    },
  };
  GT.acts["see-all"] = () => GT.go("list", { kind: "all" });
  GT.acts.favs = () => {
    GT.closeSheet(true);
    GT.tab("favorites");
  };
  GT.acts.col = (el) => GT.go("list", { kind: "col", col: el.dataset.col });
  GT.acts.chordlib = () => GT.go("chordlib", {});

  /* ================= Список (все песни / подборка) ================= */
  GT.screens.list = {
    html(tp) {
      const c = tp.kind === "col" ? C.COLLECTIONS.find((x) => x.id === tp.col) : null;
      let songs = c ? colSongs(c) : GT.allSongs().filter((s) => s.builtin);
      tp.sort = tp.sort || (c && c.sort === "plays" ? "pop" : c ? "az" : "pop");
      tp.filter = tp.filter || "all";
      if (tp.filter === "tab") songs = songs.filter((s) => s.type === "tab");
      if (tp.filter === "chords") songs = songs.filter((s) => s.type === "chords");
      if (tp.filter === "free") songs = songs.filter((s) => !s.premium);
      const by = { pop: (a, b) => GT.popularity(b) - GT.popularity(a), rate: (a, b) => GT.rating(b) - GT.rating(a), az: (a, b) => GT.title(a).localeCompare(GT.title(b)) };
      songs = songs.slice().sort(by[tp.sort]);
      const chip = (k, v, label) => '<button class="chip' + (tp[k] === v ? " on" : "") + '" data-act="lst" data-k="' + k + '" data-v="' + v + '">' + label + "</button>";
      return (
        GT.hdr({ left: GT.backBtn(), title: esc(c ? colTitle(c) : t("Все песни", "All songs")), sub: GT.songsN(songs.length) }) +
        '<div class="pad"><div class="chips">' + chip("sort", "pop", t("Популярные", "Popular")) + chip("sort", "rate", t("По рейтингу", "Top rated")) + chip("sort", "az", t("А–Я", "A–Z")) + "</div>" +
        '<div class="chips">' + chip("filter", "all", t("Все", "All")) + chip("filter", "tab", t("Табы", "Tabs")) + chip("filter", "chords", t("Аккорды", "Chords")) + chip("filter", "free", t("Бесплатные", "Free")) + "</div>" +
        (songs.length ? '<div class="list">' + songs.map((s) => GT.songRow(s, { kind: true })).join("") + "</div>" : '<div class="empty sm"><p>' + t("Здесь пока пусто", "Nothing here yet") + "</p></div>") +
        "</div>"
      );
    },
  };
  GT.acts.lst = (el) => {
    GT.top()[el.dataset.k] = el.dataset.v;
    GT.refresh();
  };

  /* ================= Избранное ================= */
  GT.screens.favorites = {
    html() {
      const songs = S.fav.map(GT.getSong).filter(Boolean);
      return (
        GT.hdr({ left: GT.backBtn(), title: t("Избранное", "Favorites"), sub: songs.length ? GT.songsN(songs.length) : "" }) +
        '<div class="pad">' +
        (songs.length
          ? '<div class="list">' + songs.map((s) => GT.songRow(s, { kind: true })).join("") + "</div>"
          : '<div class="empty">' + (GT.art.icon("i_phones") || ic("heart")) + "<h3>" + t("Пока пусто", "No favorites yet") + "</h3><p>" + t("Нажмите на звёздочку у песни, и она появится здесь.", "Tap the star next to a song and it will show up here.") + '</p><button class="btn primary" data-act="tab" data-tab="library">' + t("В библиотеку", "Browse library") + "</button></div>") +
        "</div>"
      );
    },
  };

  /* ================= Мои песни ================= */
  GT.screens.mysongs = {
    html() {
      const l = S.mine;
      const lim = GT.isPremium() ? "" : '<div class="quota">' + t("Бесплатно: ", "Free: ") + Math.min(l.length, GT.FREE_MINE) + " / " + GT.FREE_MINE + ' · <button class="link" data-act="tab" data-tab="premium">' + t("Без ограничений с Premium", "Unlimited with Premium") + "</button></div>";
      const rows = l
        .map((s) =>
          '<div class="row" data-act="open" data-id="' + esc(s.id) + '"><div class="cover">' + GT.art.cover(s) + '</div><div class="meta"><div class="tt"><span class="tt-x">' + esc(GT.title(s)) + '</span></div><div class="ar">' + esc(s.artist || t("Без исполнителя", "No artist")) + ' <span class="kind">· ' + (s.type === "chords" ? t("аккорды", "chords") : t("табы", "tabs")) + "</span></div></div>" +
          '<button class="ibtn" data-act="edit-song" data-id="' + esc(s.id) + '" aria-label="Edit">' + ic("edit") + "</button></div>"
        )
        .join("");
      return (
        GT.hdr({ left: GT.backBtn(), title: t("Мои песни", "My Songs"), sub: l.length ? GT.songsN(l.length) : "", right: '<button class="ibtn o" data-act="my-menu" aria-label="Menu">' + ic("more") + "</button>" }) +
        '<div class="pad">' +
        '<div class="new-row"><button class="btn primary grow" data-act="new-song" data-type="chords">' + ic("plus") + t("Аккорды и текст", "Lyrics & chords") + '</button><button class="btn grow" data-act="new-song" data-type="tab">' + GT.art.ui("guitar", ic("plus")) + t("Табулатура", "Tablature") + "</button></div>" +
        lim +
        (l.length
          ? '<div class="list">' + rows + "</div>"
          : '<div class="empty">' + (GT.art.icon("i_note") || ic("mysongs")) + "<h3>" + t("Добавьте свою песню", "Add your own song") + "</h3><p>" +
            t("Вставьте текст с аккордами (над строками или в квадратных скобках) или табулатуру из любого сайта — приложение покажет аккорды, сыграет бой и подсветит текст.", "Paste lyrics with chords (above lines or in [brackets]) or an ASCII tab from any site — the app will draw chords, play it and highlight along.") +
            '</p><button class="btn" data-act="import-file">' + GT.art.ui("download", ic("upload")) + t("Загрузить файл", "Load a file") + "</button></div>") +
        '<input type="file" id="fileIn" accept=".txt,.pro,.cho,.chopro,.crd,.json,.tab,text/plain,application/json" hidden></div>'
      );
    },
    mount() {
      const fi = $("#fileIn");
      if (fi) fi.addEventListener("change", () => {
        const f = fi.files && fi.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => GT.importText(String(rd.result || ""), f.name);
        rd.readAsText(f);
        fi.value = "";
      });
    },
  };
  GT.canAddMine = () => GT.isPremium() || S.mine.length < GT.FREE_MINE;
  GT.acts["new-song"] = (el) => {
    if (!GT.canAddMine()) return GT.paywall(t("Бесплатно можно хранить " + GT.FREE_MINE + " свои песни.", "Free plan keeps up to " + GT.FREE_MINE + " own songs."));
    GT.go("editor", { type: el.dataset.type });
  };
  GT.acts["edit-song"] = (el) => GT.go("editor", { id: el.dataset.id });
  GT.acts["import-file"] = () => {
    GT.closeSheet(true);
    if (GT.nav.tab !== "mysongs") GT.tab("mysongs");
    const fi = $("#fileIn");
    if (fi) fi.click();
  };
  GT.acts["my-menu"] = () =>
    GT.sheet(
      '<div class="menu">' +
      '<button data-act="import-file">' + ic("upload") + t("Загрузить из файла", "Import from file") + "</button>" +
      '<button data-act="export-mine"' + (S.mine.length ? "" : " disabled") + ">" + ic("download") + t("Сохранить все мои песни", "Export all my songs") + "</button>" +
      '<button data-act="sheet-close" class="dim">' + t("Закрыть", "Close") + "</button></div>"
    );
  GT.acts["export-mine"] = async () => {
    GT.closeSheet();
    const data = JSON.stringify({ app: "guitartabs", v: 1, songs: S.mine }, null, 1);
    const r = await GT.saveFile("guitar-tabs-songs.json", data);
    if (r.ok) GT.toast(r.via === "bot" ? t("Файл отправлен в чат с ботом", "File sent to your bot chat") : t("Файл сохранён", "File saved"));
    else if (r.err === "open_bot") GT.toast(t("Сначала откройте бота магазина, чтобы он мог прислать файл", "Open the market bot first so it can send you the file"), 3200);
    else GT.toast(t("Не удалось сохранить файл", "Could not save the file"));
  };
  GT.importText = (text, name) => {
    const tx = text.trim();
    if (/^\{/.test(tx)) {
      try {
        const j = JSON.parse(tx);
        const list = Array.isArray(j.songs) ? j.songs : j.id ? [j] : [];
        let n = 0, skipped = 0;
        list.forEach((s) => {
          if (!s || !s.src || (s.type !== "chords" && s.type !== "tab")) return;
          if (!GT.canAddMine() && !S.mine.some((m) => m.id === s.id)) return skipped++;
          GT.saveMine({ id: String(s.id || "u" + GT.uid()).slice(0, 40), user: true, type: s.type, title: String(s.title || "").slice(0, 80), artist: String(s.artist || "").slice(0, 80), bpm: +s.bpm || 90, time: Array.isArray(s.time) ? s.time : [4, 4], strum: s.strum || "", src: String(s.src), key: s.key || "" });
          n++;
        });
        GT.toast(t("Загружено песен: ", "Songs imported: ") + n + (skipped ? t(" (не влезло: ", " (skipped: ") + skipped + ")" : ""), 2600);
        GT.tab("mysongs", false);
        GT.refresh();
        return;
      } catch (e) {}
    }
    const isTab = tx.split(/\r?\n/).filter((l) => GT.music.isTabLine(l)).length >= 6;
    if (!GT.canAddMine()) return GT.paywall(t("Бесплатно можно хранить " + GT.FREE_MINE + " свои песни.", "Free plan keeps up to " + GT.FREE_MINE + " own songs."));
    GT.tab("mysongs", false);
    GT.go("editor", { type: isTab ? "tab" : "chords", draft: { src: tx, title: String(name || "").replace(/\.[a-z0-9]+$/i, "") } });
  };

  /* ================= Меню библиотеки ================= */
  GT.acts.menu = () => {
    const l = S.set.lang;
    const opt = (v, label) => '<button class="seg-b' + (l === v ? " on" : "") + '" data-act="set-lang" data-v="' + v + '">' + label + "</button>";
    GT.sheet(
      '<div class="sh-pad"><h3 class="sh-t">Guitar Tabs</h3>' +
      '<div class="set-row"><span>' + ic("globe") + t("Язык", "Language") + '</span><div class="seg">' + opt("auto", t("Авто", "Auto")) + opt("ru", "RU") + opt("en", "EN") + "</div></div></div>" +
      '<div class="menu">' +
      '<button data-act="prem-m">' + GT.art.gi("crown", "", ic("crown")) + (GT.isPremium() ? "Premium · " + t("активен", "active") : t("Guitar Tabs Premium", "Guitar Tabs Premium")) + "</button>" +
      (S.fav.length ? '<button data-act="favs">' + GT.art.gi("heart", "", ic("heart")) + t("Избранное", "Favorites") + " · " + S.fav.length + "</button>" : "") +
      '<button data-act="tab" data-tab="mysongs">' + GT.art.gi("note", "", ic("mysongs")) + t("Мои песни", "My Songs") + "</button>" +
      '<button data-act="tuner">' + GT.art.gi("wave", "", ic("tune")) + t("Тюнер", "Tuner") + "</button>" +
      '<button data-act="chordlib-m">' + GT.art.gi("clef", "", ic("fret")) + t("Библиотека аккордов", "Chords Library") + "</button>" +
      (GT.store.market ? '<button data-act="market">' + GT.art.gi("disc", "", ic("store")) + t("Другие игры и приложения", "More games & apps") + "</button>" : "") +
      '<button data-act="onb-open">' + GT.art.gi("guitar", "", ic("guitar")) + t("Как пользоваться", "How it works") + "</button>" +
      '<button data-act="about">' + GT.art.gi("radio", "", ic("info")) + t("О приложении", "About") + "</button>" +
      '<button data-act="sheet-close" class="dim">' + t("Закрыть", "Close") + "</button></div>"
    );
  };
  GT.acts["prem-m"] = () => {
    GT.closeSheet(true);
    GT.tab("premium");
  };
  GT.acts["chordlib-m"] = () => {
    GT.closeSheet();
    GT.tab("library", false);
    GT.go("chordlib", {});
  };
  GT.acts.market = () => {
    GT.closeSheet();
    GT.openMarket();
  };
  GT.acts["set-lang"] = (el) => {
    S.set.lang = el.dataset.v;
    GT.saveSet();
    GT.applyLang();
    GT.closeSheet(true);
    GT.refresh();
  };
  /* ================= Подсказки первого запуска =================
   * Три карточки с картинками (GT.IMG "o:1"…"o:3", art/onb1–3.png): как читать таб, рука и смена позиции, медленно и по кругу.
   * Листаются пальцем (scroll-snap) или «Далее»; показываются один раз (ключ onb), потом — из меню «Как пользоваться». */
  const ONB = () => [
    [t("Таб — это гриф", "A tab is the fretboard"), t("Шесть линий — шесть струн, тонкая сверху. Цифра — лад, который нужно прижать, 0 — открытая струна. Нажмите на ноту — услышите её.", "Six lines are six strings, the thin one on top. A number is the fret to press, 0 is an open string. Tap a note to hear it.")],
    [t("Рука подскажет, где играть", "The hand shows where to play"), t("Кнопка «Гриф» в плеере показывает руку: какой палец на какую струну. Метка «5 лад» в табе — пора сдвинуть руку.", "The Fretboard button in the player shows a hand: which finger goes where. A “fret 5” mark in the tab means it’s time to shift.")],
    [t("Медленно — значит быстро", "Slow is fast"), t("Снизьте темп до 50–70% и зациклите трудную часть. Ускоряйтесь, когда пойдёт чисто.", "Drop the speed to 50–70% and loop the hard part. Speed up once it’s clean.")],
  ];
  let onbEl = null;
  GT.onboarding = () => {
    if (onbEl) return;
    const cards = ONB();
    const d = document.createElement("div");
    d.className = "onb";
    d.setAttribute("role", "dialog");
    d.innerHTML = '<div class="onb-box"><button class="onb-skip" data-act="onb-close">' + t("Пропустить", "Skip") + '</button><div class="onb-track">' +
      cards.map(([h, p], i) => '<section class="onb-card">' + (GT.IMG["o:" + (i + 1)] ? '<img class="onb-ph" src="' + GT.IMG["o:" + (i + 1)] + '" alt="" draggable="false">' : "") +
        '<div class="onb-tx"><span class="onb-k">' + (i + 1) + " / " + cards.length + "</span><h2>" + esc(h) + "</h2><p>" + esc(p) + "</p></div></section>").join("") +
      '</div><div class="onb-foot"><div class="onb-dots">' + cards.map((_, i) => "<i" + (i ? "" : ' class="on"') + "></i>").join("") +
      '</div><button class="btn primary onb-next" data-act="onb-next">' + t("Далее", "Next") + "</button></div></div>";
    document.body.appendChild(d);
    onbEl = d;
    const track = d.querySelector(".onb-track");
    const idx = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    track.addEventListener("scroll", () => {
      const i = idx();
      d.querySelectorAll(".onb-dots i").forEach((x, k) => x.classList.toggle("on", k === i));
      d.querySelector(".onb-next").textContent = i >= cards.length - 1 ? t("Начать", "Let’s play") : t("Далее", "Next");
    }, { passive: true });
    d._key = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();   /* иначе общий обработчик ещё и вернул бы экран назад */
        GT.acts["onb-close"]();
      }
      if (e.key === "ArrowRight") GT.acts["onb-next"]();
      if (e.key === "ArrowLeft") track.scrollTo({ left: (idx() - 1) * track.clientWidth, behavior: "smooth" });
    };
    document.addEventListener("keydown", d._key, true);
    requestAnimationFrame(() => d.classList.add("in"));
  };
  GT.acts["onb-next"] = () => {
    if (!onbEl) return;
    const track = onbEl.querySelector(".onb-track"), i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    if (i >= track.children.length - 1) return GT.acts["onb-close"]();
    track.scrollTo({ left: (i + 1) * track.clientWidth, behavior: "smooth" });
  };
  GT.acts["onb-close"] = () => {
    if (!onbEl) return;
    const d = onbEl;
    onbEl = null;
    GT.store.set("onb", 1);
    document.removeEventListener("keydown", d._key, true);
    d.classList.remove("in");
    setTimeout(() => d.remove(), 300);
  };
  GT.acts["onb-open"] = () => {
    GT.closeSheet(true);
    GT.onboarding();
  };

  GT.acts.about = () =>
    GT.sheet(
      '<div class="sh-pad"><h3 class="sh-t">' + GT.art.gi("guitar", "about-ic") + 'Guitar Tabs</h3><p class="sh-p">' +
      t("Табы и аккорды со звуком: живой синтез гитары, подсветка нот и текста, скорость, повтор, каподастр, строи и метроном.", "Tabs and chords with sound: a synthesized guitar, note and lyric highlighting, speed, loop, capo, tunings and a metronome.") +
      "</p><p class=\"sh-p dim\">" +
      t("Встроенные песни — классика и народные песни в общественном достоянии. Свои песни, избранное и оценки хранятся в вашем профиле ", "Built-in songs are classical and folk works in the public domain. Your songs, favorites and ratings are stored in your ") +
      (GT.store.market ? "Coopix Market." : t("этом браузере.", "browser.")) +
      '</p><div class="sh-btns"><button class="btn primary" data-act="sheet-close">OK</button></div></div>'
    );

  /* ================= Premium ================= */
  /* сравнение «Бесплатно / Premium»: значок атласа, что даёт, сколько бесплатно, сколько с Premium */
  const PLAN = () => {
    const all = GT.catalog.SONGS.length, free = GT.catalog.SONGS.filter((x) => !x.premium).length;
    return [
      ["disc", t("Песни каталога", "Catalog songs"), String(free), String(all)],
      ["playlist", t("Свои песни", "Own songs"), String(GT.FREE_MINE), "∞"],
      ["next", t("Скорость", "Speed"), "50–150%", "25–200%"],
      ["repeat", t("Повтор A–B", "A–B loop"), "—", ic("check", "pc-ok")],
    ];
  };
  const planTable = (cls) =>
    '<div class="pcmp' + (cls ? " " + cls : "") + '"><div class="pcmp-h"><span></span><span></span><span>' + t("Бесплатно", "Free") + '</span><span class="pr">Premium</span></div>' +
    PLAN().map((r) => '<div class="pcmp-r"><span class="pcmp-ic">' + GT.art.ui(r[0]) + "</span><b>" + r[1] + '</b><span class="fr">' + r[2] + '</span><span class="pr">' + r[3] + "</span></div>").join("") + "</div>";
  const buyBtn = (label, id) =>
    '<button class="btn primary big buy" data-act="buy"' + (id ? ' id="' + id + '"' : "") + "><span>" + label + '</span><span class="buy-p">' + GT.art.ui("star") + "<b>" + price() + "</b></span></button>";
  const crown = () => '<span class="crown-t">' + ic("crown", "crown-ic") + "</span>";
  const price = () => (GT.PRICES && GT.PRICES.premium) || 0;
  GT.screens.premium = {
    html() {
      const on = GT.isPremium();
      const local = !GT.store.market;
      const testOn = local && GT.store.get("test_premium", false);
      return (
        GT.hdr({ left: GT.backBtn(), title: "Premium" }) +
        '<div class="pad"><div class="ptop' + (GT.art.isHQ("prem") ? " hq" : "") + '">' + GT.art.photo("prem", "ptop-ph") +
        '<div class="ptop-tx">' + crown() + '<div class="ptop-k">Guitar Tabs</div><h2 class="ptop-t">Premium</h2><p>' +
        t("Одна покупка — навсегда. Привязана к вашему аккаунту Telegram в Coopix Market.", "One purchase, forever. Linked to your Telegram account in Coopix Market.") + "</p></div></div>" +
        '<h3 class="pcmp-title">' + t("Что открывается", "What you get") + "</h3>" + planTable() +
        (on && !testOn
          ? '<div class="prem-on">' + ic("check") + t("Premium активен. Спасибо!", "Premium is active. Thank you!") + "</div>"
          : buyBtn(t("Купить Premium", "Get Premium"), "buyBtn") +
            '<p class="fine">' + t("Оплата звёздами Telegram через магазин. Покупка сразу появится на всех ваших устройствах.", "Paid with Telegram Stars through the market. Shows up on all your devices right away.") + "</p>") +
        (local
          ? '<div class="card dev"><b>' + t("Вне магазина", "Outside the market") + "</b><p>" +
            t("Приложение открыто не из Coopix Market, поэтому настоящая оплата недоступна. Для проверки можно включить Premium локально.", "The app is not running inside Coopix Market, so real payment is unavailable. You can toggle Premium locally for testing.") +
            '</p><button class="btn" data-act="test-prem">' + (testOn ? t("Выключить тестовый Premium", "Disable test Premium") : t("Включить тестовый Premium", "Enable test Premium")) + "</button></div>"
          : "") +
        "</div>"
      );
    },
  };
  GT.acts["test-prem"] = () => {
    GT.shop.setTest("premium", !GT.store.get("test_premium", false));
    GT.refresh();
  };
  GT.buyPremium = async () => {
    if (GT.isPremium()) return GT.toast(t("Premium уже активен", "Premium is already active"));
    if (!GT.store.market) {
      GT.toast(t("Покупка доступна, когда приложение открыто в Coopix Market", "Purchases work when the app is opened in Coopix Market"), 3200);
      GT.closeSheet();
      if (GT.nav.tab !== "premium") GT.tab("premium");
      return;
    }
    const btns = $$('[data-act="buy"]');
    btns.forEach((b) => ((b.disabled = true), b.classList.add("busy")));
    const r = await GT.shop.buy("premium", "Guitar Tabs Premium");
    btns.forEach((b) => ((b.disabled = false), b.classList.remove("busy")));
    if (r.ok) {
      GT.closeSheet(true);
      GT.toast(t("Premium активирован!", "Premium unlocked!"), 3000);
      GT.emit("premium");
      GT.refresh();
      return;
    }
    const msg = {
      cancel: "",
      pay: t("Оплата не прошла", "Payment failed"),
      tg: t("Оплата работает только в Telegram", "Payment works only inside Telegram"),
      timeout: t("Магазин не ответил. Если оплата прошла, Premium появится после перезапуска.", "The market did not answer. If you paid, Premium will appear after a restart."),
    }[r.fail];
    if (msg !== "") GT.toast(msg || t("Не удалось открыть оплату, попробуйте ещё раз", "Could not open the payment, please try again"), 3200);
  };
  GT.acts.buy = () => GT.buyPremium();
  GT.on("items", () => {
    if (["premium", "home", "list", "favorites", "mysongs"].includes(GT.top().s)) GT.refresh();
  });

  GT.paywall = (reason) =>
    GT.sheet(
      '<div class="sh-pad pw">' + crown() + '<h3 class="sh-t">Guitar Tabs <em>Premium</em></h3>' + (reason ? '<p class="sh-p">' + esc(reason) + "</p>" : "") +
      planTable("sm") +
      buyBtn(t("Открыть Premium", "Unlock Premium")) +
      '<button class="btn ghost" data-act="sheet-close">' + t("Не сейчас", "Not now") + "</button></div>"
    );

  /* ================= Библиотека аккордов ================= */
  const ROOTS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  const QUALS = [["", "maj"], ["m", "m"], ["7", "7"], ["m7", "m7"], ["maj7", "maj7"], ["sus2", "sus2"], ["sus4", "sus4"], ["add9", "add9"], ["6", "6"], ["9", "9"], ["dim", "dim"], ["aug", "aug"], ["7sus4", "7sus4"], ["m6", "m6"], ["5", "5"]];
  const KEYS = ["C", "G", "D", "A", "E", "F", "Bb", "Eb"];
  const ROMAN = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
  function degChord(deg, key) {
    const m = /^(b?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$/.exec(deg);
    if (!m) return deg;
    const minor = m[2] === m[2].toLowerCase();
    let semi = ROMAN[m[2].toUpperCase()] - (m[1] ? 1 : 0);
    let suf = m[3];
    if (minor && suf === "7") suf = "m7";
    else if (minor && !/dim|m7b5/.test(suf)) suf = "m" + suf;
    return GT.th.pcName(GT.th.notePc(key) + semi, "") + suf;
  }
  GT.degChord = degChord;

  GT.screens.chordlib = {
    html(tp) {
      tp.root = tp.root || "C";
      tp.q = tp.q == null ? "" : tp.q;
      tp.key = tp.key || "C";
      const name = tp.root + tp.q;
      const vs = GT.chords.voicings(name);
      const ch = GT.th.parseChord(name);
      const notes = ch ? GT.th.QUAL[ch.q].map((i) => GT.th.pcName(ch.root + i, "")).join(" · ") : "";
      const lefty = S.set.lefty;
      return (
        GT.hdr({ left: GT.backBtn(), title: t("Аккорды", "Chords") }) +
        '<div class="pad">' +
        '<div class="chips wrap">' + ROOTS.map((r) => '<button class="chip' + (tp.root === r ? " on" : "") + '" data-act="cl" data-k="root" data-v="' + r + '">' + r + "</button>").join("") + "</div>" +
        '<div class="chips">' + QUALS.map((q) => '<button class="chip sm' + (tp.q === q[0] ? " on" : "") + '" data-act="cl" data-k="q" data-v="' + q[0] + '">' + q[1] + "</button>").join("") + "</div>" +
        '<div class="cl-head"><h2>' + esc(name) + '</h2><span class="dim">' + notes + "</span></div>" +
        '<div class="vgrid">' + (vs.length ? vs.slice(0, 6).map((v, i) => '<button class="vcard" data-act="strum" data-ch="' + esc(name) + '" data-v="' + i + '">' + GT.chords.diagram(v, { w: 96, lefty }) + '<span class="vplay">' + ic("play") + "</span></button>").join("") : '<p class="dim">' + t("Аппликатура не найдена", "No shape found") + "</p>") + "</div>" +
        '<div class="sec-h"><h2>' + t("Последовательности", "Progressions") + "</h2></div>" +
        '<div class="chips">' + KEYS.map((k) => '<button class="chip' + (tp.key === k ? " on" : "") + '" data-act="cl" data-k="key" data-v="' + k + '">' + t("в ", "in ") + k + "</button>").join("") + "</div>" +
        '<div class="progs">' +
        C.PROGRESSIONS.map((p) => {
          const chords = p.deg.split(" ").map((d) => degChord(d, tp.key));
          return '<div class="prog card" data-p="' + p.id + '"><div class="prog-h"><b>' + esc(GT.lang === "en" ? p.en : p.ru) + '</b><button class="ibtn play-s" data-act="prog" data-p="' + p.id + '" aria-label="Play">' + ic("play") + "</button></div>" +
            '<div class="prog-c">' + chords.map((c, i) => '<button class="pch" data-act="strum" data-ch="' + esc(c) + '" data-i="' + i + '">' + esc(c) + "</button>").join("") + '</div><div class="prog-d dim">' + esc(p.deg) + "</div></div>";
        }).join("") +
        "</div></div>"
      );
    },
    unmount() {
      stopProg();
    },
  };
  GT.acts.cl = (el) => {
    stopProg();
    GT.top()[el.dataset.k] = el.dataset.v;
    GT.refresh();
  };

  /* звук аккорда (тап по схеме) */
  GT.strumChord = (name, vi) => {
    const A = GT.audio;
    if (!A.init()) return;
    if (GT.engine.playing) GT.engine.pause();
    if (A.tone === "drive") A.setTone("steel");
    const v = GT.chords.voicings(name)[vi || 0];
    if (!v) return;
    const tun = GT.th.TUNINGS.standard.n;
    const now = A.ctx.currentTime + 0.02;
    let k = 0;
    v.f.forEach((f, i) => {
      if (f >= 0) A.pluck(tun[i] + f, now + k++ * 0.028, 0.85, 6 - i);
    });
  };
  GT.acts.strum = (el) => GT.strumChord(el.dataset.ch, +el.dataset.v || 0);

  /* проигрывание последовательности: собираем мини-лист и планируем бой напрямую */
  let progTimers = [];
  function stopProg() {
    progTimers.forEach(clearTimeout);
    progTimers = [];
    GT.audio.stopAll();
    $$(".prog.on").forEach((p) => p.classList.remove("on"));
    $$(".pch.on").forEach((p) => p.classList.remove("on"));
  }
  GT.acts.prog = (el) => {
    const card = el.closest(".prog");
    const was = card.classList.contains("on");
    stopProg();
    if (was) return;
    const A = GT.audio;
    if (!A.init()) return;
    if (GT.engine.playing) GT.engine.pause();
    if (A.tone === "drive") A.setTone("steel");
    const p = C.PROGRESSIONS.find((x) => x.id === card.dataset.p);
    const key = GT.top().key || "C";
    const chords = p.deg.split(" ").map((d) => degChord(d, key));
    const sheet = { sections: [{ name: "", lines: [{ segs: chords.map((c) => ({ c, m: 1, text: "" })) }] }] };
    const bpm = p.id === "blues" ? 120 : 96;
    const tl = GT.music.buildChords(sheet, { barBeats: 4, pattern: p.id === "blues" ? "B-b-B-b-" : "D-DU-UDU", shift: 0, tun: GT.th.TUNINGS.standard.n });
    const t0 = A.ctx.currentTime + 0.08, spb = 60 / bpm;
    const eng = { tun: GT.th.TUNINGS.standard.n, capo: 0 };
    tl.events.forEach((e) => GT.engine.fire.call(eng, e, t0 + e.beat * spb));
    card.classList.add("on");
    const chips = $$(".pch", card);
    tl.crefs.forEach((c, i) => {
      progTimers.push(setTimeout(() => {
        chips.forEach((x) => x.classList.remove("on"));
        if (chips[i]) chips[i].classList.add("on");
      }, c.start * spb * 1000 + 80));
    });
    progTimers.push(setTimeout(() => {
      card.classList.remove("on");
      chips.forEach((x) => x.classList.remove("on"));
    }, tl.total * spb * 1000 + 600));
  };
})(window.GT);
