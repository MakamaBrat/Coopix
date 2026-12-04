"use strict";
/* Оболочка: состояние пользователя, навигация по вкладкам со стеком экранов, листы снизу, тосты, общие элементы */
(function (GT) {
  const { $, esc, t, ic, store } = GT;

  /* ---------- состояние ---------- */
  const DEF_SET = { font: 1, autoscroll: true, countIn: false, metroVol: 0.6, vol: 0.9, sound: "auto", lefty: false, names: false, lang: "auto", stems: true, hand: true, posMarks: false };
  const S = (GT.state = {
    set: Object.assign({}, DEF_SET, store.get("set", {})),
    fav: store.get("fav", []),
    rate: store.get("rate", {}),
    plays: store.get("plays", {}),
    recent: store.get("recent", []),
    mine: [],
  });
  function loadMine() {
    const ids = store.get("my", []);
    S.mine = ids.map((id) => store.get("my_" + id, null)).filter((s) => s && s.id);
  }
  loadMine();

  GT.saveSet = () => store.set("set", S.set);
  GT.isPremium = () => GT.shop.owned("premium");
  GT.locked = (song) => !!(song && song.premium && !GT.isPremium());
  GT.allSongs = () => GT.catalog.SONGS.concat(S.mine);
  GT.getSong = (id) => GT.allSongs().find((s) => s.id === id) || null;
  GT.title = (s) => (GT.lang === "ru" && s.titleRu ? s.titleRu : s.title) || t("Без названия", "Untitled");
  GT.artist = (s) => (GT.lang === "ru" && s.artistRu ? s.artistRu : s.artist) || "";
  GT.isFav = (id) => S.fav.includes(id);
  GT.toggleFav = (id) => {
    const i = S.fav.indexOf(id);
    if (i >= 0) S.fav.splice(i, 1);
    else S.fav.unshift(id);
    store.set("fav", S.fav);
    GT.emit("fav", id);
    return i < 0;
  };
  GT.rating = (s) => {
    const my = S.rate[s.id];
    if (s.rating == null) return my || 0;
    if (!my) return s.rating;
    const v = s.votes || 1;
    return (s.rating * v + my) / (v + 1);
  };
  GT.setRate = (id, r) => {
    if (r) S.rate[id] = r;
    else delete S.rate[id];
    store.set("rate", S.rate);
  };
  GT.countPlay = (id) => {
    S.plays[id] = (S.plays[id] || 0) + 1;
    store.set("plays", S.plays);
    S.recent = [id].concat(S.recent.filter((x) => x !== id)).slice(0, 8);
    store.set("recent", S.recent);
  };
  GT.popularity = (s) => (s.plays || 0) + (S.plays[s.id] || 0) * 50;

  /* мои песни */
  GT.saveMine = (song) => {
    song.updated = Date.now();
    const ids = store.get("my", []);
    if (!ids.includes(song.id)) ids.unshift(song.id);
    store.set("my", ids);
    store.set("my_" + song.id, song);
    loadMine();
  };
  GT.deleteMine = (id) => {
    store.set("my", store.get("my", []).filter((x) => x !== id));
    store.set("my_" + id, null);
    S.fav = S.fav.filter((x) => x !== id);
    store.set("fav", S.fav);
    loadMine();
  };
  GT.FREE_MINE = 3;

  /* ---------- навигация ----------
   * Нижней панели вкладок нет (просьба владельца 04.12: пустые «Избранное» и «Плеер», лишний «Premium»).
   * Главный экран — библиотека; плеер, Premium и «Мои песни» — отдельные стеки, куда переходят из библиотеки,
   * а «назад» с их первого экрана возвращает туда, откуда пришли. Избранное — раздел главной и экран в стеке библиотеки.
   * Пока песня загружена, внизу висит полоса «Сейчас играет» (обложка, название, пуск) — по ней возвращаются в плеер. */
  const TABS = ["library", "player", "mysongs", "premium"];
  const nav = (GT.nav = {
    tab: "library",
    back: {},   /* вкладка → откуда в неё пришли */
    stacks: { library: [{ s: "home" }], player: [{ s: "player" }], mysongs: [{ s: "mysongs" }], premium: [{ s: "premium" }] },
  });
  GT.screens = {};
  GT.acts = {};
  const top = () => nav.stacks[nav.tab][nav.stacks[nav.tab].length - 1];
  GT.top = top;

  function saveScroll() {
    const tp = top(), sc = GT.screens[tp.s];
    const el = sc && sc.scroller ? sc.scroller() : $("#view");
    if (el) tp.scroll = el.scrollTop;
  }
  /* анимация смены экрана: push — вперёд по стеку, pop — назад, tab — другая вкладка; refresh без анимации */
  let motion = "";
  const RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)");
  function render() {
    const tp = top();
    const sc = GT.screens[tp.s];
    if (GT.curScreen && GT.curScreen.unmount) GT.curScreen.unmount();
    const view = $("#view");
    const mv = RM && RM.matches ? "" : motion;
    motion = "";
    view.className = "view v-" + tp.s + (mv ? " mv-" + mv : "");
    /* класс снимается по окончании анимации (или через 0,7 с, если анимации не шли — например, вкладка в фоне) */
    if (mv) setTimeout(() => view.classList.remove("mv-" + mv), 700);
    view.innerHTML = sc.html(tp);
    GT.curScreen = sc;
    if (sc.mount) sc.mount(view, tp);
    const el = sc.scroller ? sc.scroller() : view;
    if (el) el.scrollTop = tp.scroll || 0;
    renderTabs();
  }
  GT.render = render;
  GT.refresh = () => {
    saveScroll();
    render();
  };
  GT.go = (s, params) => {
    saveScroll();
    nav.stacks[nav.tab].push(Object.assign({ s }, params || {}));
    motion = "push";
    render();
  };
  GT.back = () => {
    const st = nav.stacks[nav.tab];
    if (st.length > 1) {
      st.pop();
      motion = "pop";
      render();
      return true;
    }
    if (nav.tab !== "library") {
      const to = nav.back[nav.tab];
      switchTab(to && to !== nav.tab ? to : "library", true);
      return true;
    }
    return false;
  };
  /* viaBack — возврат «назад»: не перезаписываем, откуда пришли, иначе две вкладки отсылали бы друг к другу */
  function switchTab(name, viaBack) {
    saveScroll();
    if (name !== nav.tab && !viaBack) nav.back[name] = nav.tab;
    if (name === "player" && nav.tab !== "player" && !viaBack) nav.from = nav.tab;
    motion = name === nav.tab ? "" : viaBack ? "pop" : "tab";
    nav.tab = name;
    render();
  }
  GT.tab = (name, reset) => {
    if (name === "favorites") {   /* старые ссылки на вкладку «Избранное» — теперь экран в библиотеке */
      if (nav.tab !== "library") switchTab("library");
      if (top().s !== "favorites") GT.go("favorites");
      return;
    }
    if (!TABS.includes(name)) return;
    if (name === nav.tab && nav.stacks[name].length > 1 && reset !== false) nav.stacks[name].length = 1, (nav.stacks[name][0].scroll = 0);
    switchTab(name);
  };

  /* полоса «Сейчас играет» на месте прежних вкладок: видна, пока песня загружена и мы не в плеере */
  function renderTabs() {
    const bar = $("#tabs"), P = GT.pl, s = P && P.song;
    const show = !!s && nav.tab !== "player";
    document.body.classList.toggle("has-np", show);
    if (!show) {
      bar.innerHTML = "";
      return;
    }
    const playing = !!GT.engine.playing;
    bar.innerHTML =
      '<button class="np" data-act="tab" data-tab="player" aria-label="' + t("Открыть плеер", "Open player") + '"><span class="np-cv cover">' + GT.art.cover(s) + "</span>" +
      '<span class="np-tx"><b>' + esc(GT.title(s)) + "</b><span>" + esc(GT.artist(s)) + "</span></span></button>" +
      '<button class="np-pp' + (playing ? " on" : "") + '" data-act="np-play" aria-label="' + (playing ? t("Пауза", "Pause") : t("Играть", "Play")) + '">' + ic(playing ? "pause" : "play") + "</button>";
  }
  GT.renderTabs = renderTabs;
  GT.on("engine", renderTabs);
  GT.acts["np-play"] = () => {
    GT.acts["pl-play"] && GT.acts["pl-play"]();
    renderTabs();
  };

  /* ---------- общие куски разметки ---------- */
  GT.hdr = (o) =>
    '<header class="hdr">' +
    '<div class="hdr-l">' + (o.left || "") + "</div>" +
    '<div class="hdr-c"><div class="hdr-t">' + (o.title || "") + "</div>" + (o.sub ? '<div class="hdr-s">' + o.sub + "</div>" : "") + "</div>" +
    '<div class="hdr-r">' + (o.right || "") + "</div></header>";
  GT.backBtn = () => '<button class="hbtn back" data-act="back">' + ic("back") + "<span>" + t("Назад", "Back") + "</span></button>";

  GT.songRow = (s, opts) => {
    opts = opts || {};
    const lock = GT.locked(s) ? '<span class="lockb" title="Premium">' + ic("crown") + "</span>" : "";
    const kind = s.type === "chords" ? t("аккорды", "chords") : t("табы", "tabs");
    const r = GT.rating(s);
    return (
      '<div class="row" data-act="open" data-id="' + esc(s.id) + '">' +
      '<div class="cover">' + GT.art.cover(s) + "</div>" +
      '<div class="meta"><div class="tt"><span class="tt-x">' + esc(GT.title(s)) + "</span>" + lock + '</div><div class="ar">' + esc(GT.artist(s)) + (opts.kind ? ' <span class="kind">· ' + kind + "</span>" : "") + "</div></div>" +
      '<button class="ibtn star' + (GT.isFav(s.id) ? " on" : "") + '" data-act="fav" data-id="' + esc(s.id) + '" aria-label="' + t("В избранное", "Favorite") + '">' + ic("star", "", GT.isFav(s.id)) + "</button>" +
      (r ? '<div class="pill">' + GT.art.ui("star") + r.toFixed(1) + "</div>" : "") +
      "</div>"
    );
  };

  /* ---------- листы снизу ---------- */
  let sheetEl = null;
  GT.sheet = (html, o) => {
    o = o || {};
    GT.closeSheet(true);
    const w = document.createElement("div");
    w.className = "sheet-wrap" + (o.full ? " full" : "") + (o.cls ? " " + o.cls : "");
    w.innerHTML = '<div class="sheet-bg" data-act="sheet-close"></div><div class="sheet" role="dialog"><div class="sheet-grab"></div>' + html + "</div>";
    $("#layer").appendChild(w);
    requestAnimationFrame(() => w.classList.add("in"));
    sheetEl = w;
    w._onClose = o.onClose;
    return w;
  };
  GT.closeSheet = (instant) => {
    const w = sheetEl;
    if (!w) return;
    sheetEl = null;
    if (w._onClose) w._onClose();
    if (instant) {
      w.remove();
      return;
    }
    w.classList.remove("in");
    setTimeout(() => w.remove(), 220);
  };
  GT.sheetOpen = () => sheetEl;

  let toastT = 0;
  GT.toast = (msg, ms) => {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("in");
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove("in"), ms || 2200);
  };

  /* подтверждение в листе: resolve(true/false) */
  GT.confirm = (title, text, okLabel, danger) =>
    new Promise((res) => {
      let done = false;
      const fin = (v) => {
        if (done) return;
        done = true;
        res(v);
      };
      GT.sheet(
        '<div class="sh-pad"><h3 class="sh-t">' + esc(title) + "</h3>" + (text ? '<p class="sh-p">' + esc(text) + "</p>" : "") +
        '<div class="sh-btns"><button class="btn ghost" data-act="sheet-close">' + t("Отмена", "Cancel") + '</button><button class="btn ' + (danger ? "danger" : "primary") + '" data-act="confirm-ok">' + esc(okLabel || "OK") + "</button></div></div>",
        { onClose: () => fin(false) }
      );
      GT.acts["confirm-ok"] = () => {
        fin(true);
        GT.closeSheet();
      };
    });

  /* ---------- обработка нажатий ---------- */
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const f = GT.acts[el.dataset.act];
    if (f) {
      e.preventDefault();
      f(el, e);
    }
  });
  GT.acts.tab = (el) => GT.tab(el.dataset.tab);
  GT.acts.back = () => GT.back();
  GT.acts["sheet-close"] = () => GT.closeSheet();
  GT.acts.fav = (el) => {
    const on = GT.toggleFav(el.dataset.id);
    GT.$$('[data-act="fav"][data-id="' + CSS.escape(el.dataset.id) + '"]').forEach((b) => {
      b.classList.toggle("on", on);
      b.innerHTML = ic("star", "", on);
      if (on) { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); }
    });
    GT.toast(on ? t("Добавлено в избранное", "Added to favorites") : t("Убрано из избранного", "Removed from favorites"), 1400);
    if (top().s === "favorites" || top().s === "home") GT.refresh();   /* на главной есть раздел «Избранное» */
  };
  GT.acts.open = (el) => GT.openSong(el.dataset.id);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (sheetEl) GT.closeSheet();
      else GT.back();
    }
    if (e.key === " " && top().s === "player" && !/input|textarea|select/i.test(document.activeElement.tagName)) {
      e.preventDefault();
      GT.acts["pl-play"] && GT.acts["pl-play"]();
    }
  });
})(window.GT);
