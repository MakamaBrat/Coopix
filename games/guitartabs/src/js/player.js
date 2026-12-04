"use strict";
/* Экран плеера: табы / аккорды / текст, транспорт, настройки звучания, подсветка и автопрокрутка */
(function (GT) {
  const { $, $$, esc, t, ic, state: S } = GT;
  const E = GT.engine, M = GT.music, th = GT.th;

  const P = (GT.pl = {
    song: null, tl: null, sheet: null, secs: null, view: "chords", capo: 0, transpose: 0, tuning: "standard", speed: 1,
    loopMode: "off", ab: [null, null], cur: -1, curCi: -1, curSec: -1,
    fret: !!(window.matchMedia && matchMedia("(min-width: 1100px) and (min-height: 640px)").matches),   /* на широком экране рука видна сразу — места хватает */ variants: {}, userAt: 0, progAt: 0, raf: 0, counted: false, lastPlaying: null,
  });

  const SPEED = () => (GT.isPremium() ? [0.25, 2] : [0.5, 1.5]);
  const SP_MIN = 0.25, SP_MAX = 2;   /* весь диапазон (с Premium); шкала точек и ползунок — по нему */
  const barBeats = (s) => {
    const tm = s.time || [4, 4];
    return (tm[0] * 4) / tm[1];
  };
  const defStrum = (s) => {
    const tm = (s.time || [4, 4]).join("/");
    return tm === "3/4" ? "B-DUDU" : tm === "6/8" ? "123432" : tm === "2/4" ? "D-DU" : "D-DU-UDU";
  };
  const tunN = () => (th.TUNINGS[P.tuning] || th.TUNINGS.standard).n;
  const shapeOf = (name) => th.transposeChord(name, P.transpose - P.capo);
  const isCh = () => P.song && P.song.type === "chords";

  function prefs(id) {
    return GT.store.get("sp", {})[id] || {};
  }
  function savePrefs() {
    if (!P.song) return;
    const all = GT.store.get("sp", {});
    delete all[P.song.id];
    all[P.song.id] = { c: P.capo, tr: P.transpose, tu: P.tuning, sp: P.speed, vw: P.view, v: P.variants };
    const ks = Object.keys(all);
    while (ks.length > 25) delete all[ks.shift()];
    GT.store.set("sp", all);
  }

  /* ---------- загрузка песни ---------- */
  GT.openSong = (id, o) => {
    const s = GT.getSong(id);
    if (!s) return GT.toast(t("Песня не найдена", "Song not found"));
    if (GT.locked(s)) return GT.paywall(t("«" + GT.title(s) + "» входит в Premium.", "“" + GT.title(s) + "” is part of Premium."));
    if (!P.song || P.song.id !== id || (o && o.reload)) {
      try {
        load(s);
      } catch (e) {
        console.error(e);
        return GT.toast(t("Не удалось открыть песню: ", "Could not open the song: ") + e.message, 3500);
      }
    }
    GT.tab("player", false);
  };
  GT.previewSong = (s) => {
    load(s);
    GT.tab("player", false);
  };
  /* песня изменилась в редакторе: перечитать, если она открыта в плеере */
  GT.plSongChanged = (id) => {
    if (!P.song || P.song.id !== id) return;
    const s = GT.getSong(id);
    if (s) {
      try {
        load(s);
      } catch (e) {
        P.song = null;
      }
    } else {
      E.halt();
      P.song = null;
      P.tl = null;
    }
  };

  function load(s) {
    E.halt();
    P.song = s;
    const pr = prefs(s.id);
    P.capo = pr.c != null ? pr.c : s.capo || 0;
    P.transpose = pr.tr || 0;
    P.tuning = pr.tu || s.tuning || "standard";
    P.speed = pr.sp || 1;
    P.view = pr.vw || (s.type === "chords" ? "chords" : "tabs");
    P.variants = pr.v || {};
    const [lo, hi] = SPEED();
    P.speed = GT.clamp(P.speed, lo, hi);
    P.loopMode = "off";
    P.ab = [null, null];
    P.cur = -1;
    P.curCi = -1;
    P.curSec = -1;
    P.counted = false;
    if (s.type === "chords") {
      P.sheet = M.parseSheet(s.sheet || s.src || "");
      P.secs = null;
    } else {
      P.sheet = null;
      P.secs = s.sections || M.parseAscii(s.src || "", barBeats(s));
    }
    build();
    E.load(P.tl, { bpm: s.bpm || 90, swing: s.swing });
    E.speed = P.speed;
    applyEngine();
  }
  function build() {
    const s = P.song;
    if (s.type === "chords") P.tl = M.buildChords(P.sheet, { barBeats: barBeats(s), pattern: s.strum || defStrum(s), shift: P.transpose - P.capo, tun: tunN(), pick: (n) => P.variants[n] || 0 });
    else P.tl = M.buildTab(P.secs, barBeats(s));
    P.hand = M.handPositions(P.tl);
    /* такт каждой ноты — чтобы рука держала аккорд такта целиком (см. heldNotes) */
    P.bars = [];
    P.barOf = new Int32Array(P.tl.events.length).fill(-1);
    P.tl.sections.forEach((S2) => S2.bars.forEach((B) => {
      B.ev.forEach((ix) => (P.barOf[ix] = P.bars.length));
      P.bars.push(B.ev);
    }));
  }
  /* Что рука держит на ноте i таба: при переборе гитарист ставит весь аккорд такта сразу и держит его, даже если
   * струна сейчас не звучит. Берём ноты такта (в пределах той же позиции руки): уже сыгранные — последняя нота
   * на каждой струне (открытая струна снимает палец), ещё не сыгранные — если на этой струне до них ничего не было.
   * → { notes, active: Set("струна/лад" того, что звучит сейчас) } */
  function heldNotes(i) {
    const e = P.tl.events[i], active = new Set(e.notes.map((n) => n.s + "/" + n.f));
    const bar = P.bars && P.barOf[i] >= 0 ? P.bars[P.barOf[i]] : null;
    if (!bar) return { notes: e.notes, active };
    /* до первой прижатой ноты песни позиции ещё нет (−1) — это та же первая позиция */
    const segOf = (ix) => (P.hand ? Math.max(0, P.hand.of[ix]) : 0), seg = segOf(i), byS = {};
    bar.forEach((ix) => {
      if (segOf(ix) !== seg && ix !== i) return;
      P.tl.events[ix].notes.forEach((n) => {
        if (ix <= i) byS[n.s] = n;
        else if (!byS[n.s]) byS[n.s] = n;
      });
    });
    /* открытые и заглушённые струны показываем, только если они звучат сейчас */
    const notes = Object.values(byS).filter((n) => n.f > 0 || active.has(n.s + "/" + n.f));
    return { notes, active };
  }
  const handOn = () => S.set.hand !== false && P.hand && P.hand.segs.length;
  /* метки «5 лад» в табе — по желанию (настройка posMarks, по умолчанию выключена — просьба владельца 04.12) */
  const tabOpts = (o) => Object.assign(o, { stems: S.set.stems, hand: handOn() && S.set.posMarks ? P.hand : null });
  function rebuild() {
    build();
    E.tl = P.tl;
    E.restart();
  }
  function applyEngine() {
    E.tun = tunN();
    E.capo = P.capo;
    E.countIn = S.set.countIn;
    const snd = S.set.sound === "auto" ? (P.song && P.song.tone) || "steel" : S.set.sound;
    GT.audio.setTone(snd);
    GT.audio.setVolume(S.set.vol);
    GT.audio.setMetroVolume(S.set.metroVol);
  }
  GT.applyEngine = applyEngine;
  const sectionAt = (b) => {
    const ss = P.tl.sections;
    for (let i = ss.length - 1; i >= 0; i--) if (b >= ss[i].start - 1e-6) return i;
    return 0;
  };

  /* ---------- разметка ---------- */
  const ctlItem = (icon, top, val, act, extra) =>
    '<button class="ci" data-act="' + act + '">' + ic(icon) + '<span class="ci-tx"><span class="ci-t">' + top + '</span><span class="ci-v" id="' + act + '-v">' + val + (extra || "") + "</span></span></button>";
  const loopLabel = () => ({ off: t("Выкл", "Off"), section: t("Часть", "Section"), song: t("Вся", "Song"), ab: "A–B" })[P.loopMode];
  const tunName = () => {
    const tu = th.TUNINGS[P.tuning] || th.TUNINGS.standard;
    return GT.lang === "en" ? tu.en : tu.ru;
  };

  function html() {
    if (!P.song) {
      return GT.hdr({ title: t("Плеер", "Player") }) +
        '<div class="pad"><div class="empty">' + (GT.art.icon("i_head") || ic("guitar")) + "<h3>" + t("Ничего не играет", "Nothing playing") + "</h3><p>" + t("Выберите песню в библиотеке — здесь появятся табы, аккорды и управление.", "Pick a song in the library — tabs, chords and controls will show up here.") +
        '</p><button class="btn primary" data-act="tab" data-tab="library">' + t("В библиотеку", "Browse library") + "</button></div></div>";
    }
    const s = P.song, ch = isCh();
    const fav = GT.isFav(s.id);
    let h = '<div class="pl ' + (ch ? "pl-ch v-" + P.view : "pl-tab") + (S.set.mini || P.autoMini ? " mini" : "") + (P.fret ? " fret-on" : "") + '" id="plRoot">';
    const bgUrl = GT.art.coverUrl(s);
    if (bgUrl) h += '<div class="pl-bg" style="background-image:url(' + bgUrl + ')"></div>';
    if (bgUrl) h += '<div class="pl-art' + (GT.art.coverHQ(s) ? " hq" : "") + '"><img class="ph" src="' + bgUrl + '" alt="" draggable="false"></div>';   /* большая обложка — только в горизонтальном виде (левая колонка) */   /* атмосфера песни: размытая обложка за шапкой */
    h += GT.hdr({
      left: GT.nav.from && GT.nav.from !== "player" ? GT.backBtn() : "",
      title: esc(GT.title(s)),
      sub: esc(GT.artist(s)),
      right: '<button class="ibtn star' + (fav ? " on" : "") + '" data-act="fav" data-id="' + esc(s.id) + '">' + ic("star", "", fav) + '</button><button class="ibtn o" data-act="pl-menu" aria-label="Menu">' + ic("morev") + "</button>",
    });
    h += '<div class="ctl card"><div class="ctl-row">' +
      ctlItem("tune", th.tuningLabel(P.tuning), esc(tunName()), "pl-tuning", ic("chevd", "tiny")) +
      ctlItem("capo", t("Капо", "Capo"), P.capo, "pl-capo") +
      ctlItem("speed", t("Темп", "Speed"), Math.round(P.speed * 100) + "%", "pl-speed") +
      ctlItem("loop", t("Повтор", "Loop"), loopLabel(), "pl-loop") +
      '</div><div class="tr-row">' +
      '<button class="tbtn" data-act="pl-prev" aria-label="Previous section">' + ic("prev") + "</button>" +
      '<button class="tbtn" data-act="pl-rw" aria-label="Back 15 s">' + ic("rw") + "</button>" +
      '<button class="pbtn' + (E.playing ? " playing" : "") + '" data-act="pl-play" id="plPlay" aria-label="Play">' + ic(E.playing ? "pause" : "play") + "</button>" +
      '<button class="tbtn" data-act="pl-ff" aria-label="Forward 15 s">' + ic("ff") + "</button>" +
      '<button class="tbtn" data-act="pl-next" aria-label="Next section">' + ic("next") + "</button>" +
      '</div><div class="prog-row"><span id="plT">0:00</span><div class="bar" id="plBar"><div class="bar-loop" id="plLoop"></div><div class="bar-f" id="plFill"></div><div class="bar-k" id="plKnob"></div></div><span id="plD">' + GT.fmtTime(E.secs(P.tl.total)) + "</span>" +
      /* темп прямо в строке мини-плеера (в полном виде он на нижней панели) */
      '<span class="msp"><button class="rbtn sp" data-act="pl-sp" data-d="-1" aria-label="' + t("Медленнее", "Slower") + '">' + ic("minus") + '</button><b id="miniSp" data-act="pl-speed">' + Math.round(P.speed * 100) + '%</b><button class="rbtn sp" data-act="pl-sp" data-d="1" aria-label="' + t("Быстрее", "Faster") + '">' + ic("plus") + "</button></span>" +
      '<button class="ibtn pl-tg" data-act="pl-mini" aria-label="' + t("Свернуть или развернуть плеер", "Collapse or expand player") + '">' + ic("chevd") + "</button></div></div>";
    if (ch) {
      const vt = (v, label) => '<button class="vt' + (P.view === v ? " on" : "") + '" data-act="pl-view" data-v="' + v + '">' + label + "</button>";
      h += '<div class="vtabs">' + vt("chords", t("Аккорды", "Chords")) + vt("tabs", t("Табы", "Tabs")) + vt("lyrics", t("Текст", "Lyrics")) +
        '<button class="ibtn metro' + (E.metro ? " on" : "") + '" data-act="pl-metro" aria-label="Metronome">' + ic("metro") + "</button></div>";
    } else {
      h += '<div class="vtabs secs"><div class="sec-chips">' + P.tl.sections.map((x, i) => '<button class="chip sm" data-act="pl-sec" data-si="' + i + '">' + esc(x.name) + "</button>").join("") +
        '</div><button class="ibtn metro' + (E.metro ? " on" : "") + '" data-act="pl-metro" aria-label="Metronome">' + ic("metro") + "</button></div>";
    }
    h += '<div class="pl-mid"><div class="pl-body" id="plBody"></div>';
    h += '<div class="side">' +
      (ch ? '<button class="sbtn" data-act="pl-chords">' + ic("guitar") + "<span>" + t("Аккорды", "Chords") + "</span></button>" : "") +
      '<button class="sbtn' + (P.fret ? " on" : "") + '" data-act="pl-fret">' + ic("fret") + "<span>" + t("Гриф", "Fretboard") + "</span></button>" +
      '<button class="sbtn" data-act="pl-settings">' + ic("sliders") + "<span>" + t("Настройки", "Settings") + "</span></button></div></div>";
    h += '<div class="fretp' + (P.fret ? " on" : "") + '" id="plFret"></div>';
    /* панель темпа внизу — и у табов, и у песен с аккордами; нажатие на число открывает выбор темпа, на точки — сброс на 100% */
    h += '<div class="bbar"><div class="bb sp"><div class="bb-v" data-act="pl-speed"><b id="bbSp">' + Math.round(P.speed * 100) + '%</b><span>' + t("Темп", "Speed") + "</span></div>" +
      '<button class="rbtn sp" data-act="pl-sp" data-d="-1" aria-label="' + t("Медленнее", "Slower") + '">' + ic("minus") + '</button><div class="dots" id="bbDots" data-act="pl-sp-reset">' + dots() + '</div><button class="rbtn sp" data-act="pl-sp" data-d="1" aria-label="' + t("Быстрее", "Faster") + '">' + ic("plus") + "</button></div>";
    if (ch) {
      h += '<div class="bb cp"><button class="rbtn" data-act="pl-cp" data-d="-1">' + ic("minus") + '</button><div class="bb-v c"><b id="bbCp">' + P.capo + "</b><span>" + t("Капо", "Capo") + '</span></div><button class="rbtn" data-act="pl-cp" data-d="1">' + ic("plus") + "</button></div>";
    }
    return h + "</div></div>";
  }
  function dots() {
    const n = 10, k = Math.round(((P.speed - SP_MIN) / (SP_MAX - SP_MIN)) * n);
    let s = "";
    for (let i = 0; i < n; i++) s += "<i" + (i < k ? ' class="on"' : "") + "></i>";
    return s;
  }

  function bodyHtml() {
    const body = $("#plBody");
    const w = Math.max(240, body.clientWidth - 32);
    /* на широкой колонке (компьютер) табы и текст крупнее: телефонный размер там читается мелко */
    const wide = body.clientWidth >= 760;
    const sc = S.set.font * (wide ? 1.25 : 1);
    const s = P.song;
    if (isCh() && P.view !== "tabs") {
      if (P.view === "lyrics") return '<div class="sheet-v lyr" style="--fs:' + sc + '">' + GT.draw.sheet(P.sheet, shapeOf, { lyricsOnly: true }) + "</div>";
      const chords = [];
      M.sheetChords(P.sheet).forEach((c) => {
        const sh = shapeOf(c);
        if (!chords.includes(sh)) chords.push(sh);
      });
      const tun = tunN();
      const strip = '<div class="cstrip">' + chords.map((c) => {
        const vs = GT.chords.voicings(c, tun);
        const v = vs[Math.min(vs.length - 1, P.variants[c] || 0)];
        return '<button class="cs" data-act="pl-chord" data-ch="' + esc(c) + '"><b>' + esc(c) + "</b>" + (v ? GT.chords.diagram(v, { w: wide ? 72 : 58, lefty: S.set.lefty }) : '<span class="dim">?</span>') + "</button>";
      }).join("") + "</div>";
      const capoNote = P.capo ? '<div class="note-capo">' + ic("capo") + t("Каподастр на " + P.capo + " ладу — аккорды показаны относительно него", "Capo on fret " + P.capo + " — chord shapes are relative to it") + "</div>" : "";
      return strip + capoNote + '<div class="sheet-v" style="--fs:' + sc + '">' + GT.draw.sheet(P.sheet, shapeOf) + "</div>";
    }
    let h = "";
    if (s.type === "tab" && P.capo) h += '<div class="note-capo">' + ic("capo") + t("Каподастр на " + P.capo + " ладу: лады в табе считаются от него", "Capo on fret " + P.capo + ": tab frets count from it") + "</div>";
    P.tl.sections.forEach((x, i) => {
      h += '<section class="tsec" data-si="' + i + '"><div class="tsec-h"><h4>' + esc(x.name) + '</h4><button class="ibtn sm" data-act="pl-expand" data-si="' + i + '" aria-label="Expand">' + ic("expand") + "</button></div>" +
        GT.draw.tabSection(P.tl, x, tabOpts({ width: w, scale: sc })) + "</section>";
    });
    return h || '<div class="empty sm"><p>' + t("В табулатуре нет нот", "The tab has no notes") + "</p></div>";
  }
  function renderBody() {
    const body = $("#plBody");
    if (!body || !P.song) return;
    const st = body.scrollTop;
    body.innerHTML = bodyHtml();
    body.scrollTop = st;
    P.cur = -1;
    P.curCi = -1;
    P.curSec = -1;
    paint(true);
  }
  GT.plRenderBody = renderBody;

  /* ---------- кадр: прогресс, подсветка, прокрутка ---------- */
  function paint(force) {
    if (!P.song || !P.tl) return;
    const b = E.now();
    const tot = E.secs(P.tl.total);
    const frac = P.tl.total ? GT.clamp(b / P.tl.total, 0, 1) : 0;
    const fill = $("#plFill"), knob = $("#plKnob"), tt = $("#plT");
    if (fill) {
      fill.style.width = frac * 100 + "%";
      knob.style.left = frac * 100 + "%";
      tt.textContent = GT.fmtTime(Math.min(tot, E.secs(b)));
    }
    if (E.playing !== P.lastPlaying || force) {
      P.lastPlaying = E.playing;
      const pb = $("#plPlay");
      if (pb) {
        pb.innerHTML = ic(E.playing ? "pause" : "play");
        pb.classList.toggle("playing", !!E.playing);
      }
    }
    const i = E.playing || force || P.cur >= 0 ? E.at(b) : -1;
    if (i !== P.cur || force) setCur(i, force);
  }
  function setCur(i, force) {
    P.cur = i;
    const body = $("#plBody");
    if (!body) return;
    $$(".ev.on", body).forEach((x) => x.classList.remove("on"));
    const e = i >= 0 ? P.tl.events[i] : null;
    let focus = null;
    if (e) {
      const g = body.querySelector('.ev[data-i="' + i + '"]');
      if (g) {
        g.classList.add("on");
        focus = g.ownerSVGElement || g;
      }
    }
    const ch = isCh();
    if (ch && (!e || e.ci !== P.curCi || force)) {
      P.curCi = e ? e.ci : -1;
      $$(".ch.on, .ln.on", body).forEach((x) => x.classList.remove("on"));
      if (e && P.view === "chords") {
        const c = body.querySelector('.ch[data-ci="' + e.ci + '"]');
        if (c) {
          c.classList.add("on");
          const ln = c.closest(".ln");
          if (ln) ln.classList.add("on");
        }
      } else if (e && P.view === "lyrics") {
        const ln = $$(".ln.ly-only", body).find((x) => x.dataset.c.split(",").includes(String(e.ci)));
        if (ln) ln.classList.add("on");
      }
    }
    if (ch && P.view !== "tabs") {
      const ln = body.querySelector(".ln.on");
      if (ln) focus = ln;
    }
    const si = e ? (ch && P.view !== "tabs" ? P.tl.crefs[e.ci].si : e.si) : -1;
    if (si !== P.curSec || force) {
      P.curSec = si;
      $$("[data-si].cur", body).forEach((x) => x.classList.remove("cur"));
      const sec = body.querySelector('section[data-si="' + si + '"]');
      if (sec) sec.classList.add("cur");
      $$(".sec-chips .chip").forEach((c) => {
        const on = +c.dataset.si === (e ? e.si : -1);
        c.classList.toggle("on", on);
        if (on && c.parentElement) {
          const p = c.parentElement, l = c.offsetLeft - p.offsetLeft;
          if (l < p.scrollLeft || l + c.offsetWidth > p.scrollLeft + p.clientWidth) p.scrollTo({ left: l - 12, behavior: "smooth" });
        }
      });
    }
    if (P.fret) paintFret(e, i);
    if (focus && E.playing && S.set.autoscroll && Date.now() - P.userAt > 2500) follow(body, focus);
  }
  function follow(body, el) {
    const br = body.getBoundingClientRect(), er = el.getBoundingClientRect();
    if (er.top < br.top + br.height * 0.12 || er.bottom > br.top + br.height * 0.72) {
      P.progAt = Date.now();
      body.scrollTo({ top: body.scrollTop + (er.top - br.top) - br.height * 0.28, behavior: "smooth" });
    }
  }
  /* подсказка «где рука»: текущая позиция, следующая смена и через сколько; i — индекс события (−1 — ещё не начали) */
  function handHint(i) {
    if (!handOn()) return null;
    const segs = P.hand.segs, k = i >= 0 ? P.hand.of[i] : -1;
    const g = k >= 0 ? segs[k] : null, n = segs[k + 1] || null;
    const win = (x) => [x.pos + P.capo, Math.max(x.pos + 3, x.hi) + P.capo];
    const lad = (x) => t(x.pos + " лад", "fret " + x.pos);
    const now = i >= 0 ? P.tl.events[i].beat : 0;
    let cur, next = "", soon = false;
    if (g) cur = t("Рука: ", "Hand: ") + "<b>" + lad(g) + "</b>" + (g.stretch ? ' <span class="dim">· ' + t("растяжка мизинцем", "pinky stretch") + "</span>" : "");
    else cur = t("Начало: ", "Start: ") + "<b>" + lad(n) + "</b>";
    if (g && n) {
      const at = P.tl.events[n.first].beat, left = at - now, bb = P.tl.barBeats;
      const dir = n.pos > g.pos ? t("вверх", "up") : t("вниз", "down");
      if (left <= bb + 1e-6) {
        soon = true;
        next = t("Сдвиг ", "Shift ") + dir + ": <b>" + lad(n) + "</b>" + (at - n.from > 0.2 ? " · " + t("пока звучат открытые струны", "while open strings ring") : "");
      } else {
        const bars = Math.round(left / bb);
        next = t("Дальше ", "Next ") + dir + ": " + lad(n) + t(", через ", " in ") + bars + " " + GT.plural(bars, "такт", "такта", "тактов", "bar", "bars");
      }
    } else if (g) next = t("до конца без сдвига", "no more shifts");
    return { html: '<div class="hand' + (soon ? " soon" : "") + '"><span>' + cur + "</span><span class=\"hand-n\">" + next + "</span></div>", pos: (g || n).pos, next: soon ? win(n) : null };
  }
  function paintFret(e, i) {
    const el = $("#plFret");
    if (!el) return;
    if (i == null) i = e ? P.tl.events.indexOf(e) : -1;
    let notes = e ? e.notes : [], label = "", active = null;
    if (e && !isCh() && S.set.hand !== false) {
      const h = heldNotes(i);
      notes = h.notes;
      active = h.active;
    }
    if (isCh() && e) {
      const cr = P.tl.crefs[e.ci];
      const vs = GT.chords.voicings(cr.shape, tunN());
      const v = vs[Math.min(vs.length - 1, P.variants[cr.shape] || 0)];
      notes = v ? v.f.map((f, i) => ({ s: 6 - i, f })).filter((n) => n.f >= 0) : [];
      label = cr.shape;
    }
    /* в аккордах позиция показывается только во вкладке «Табы» — в остальных видах важнее сама аппликатура */
    const h = !isCh() || P.view === "tabs" ? handHint(i) : null;
    /* рука на грифе: в табах — позиция из разметки песни, у аккордов — по самой аппликатуре */
    const pos = h ? h.pos : S.set.hand !== false && isCh() && notes.length ? M.posOfNotes(notes) : 0;
    el.innerHTML = (label ? '<div class="fretp-l">' + esc(label) + "</div>" : "") + (h ? h.html : "") +
      GT.draw.fretboard(notes, { tun: tunN(), capo: P.capo, lefty: S.set.lefty, names: S.set.names, hand: pos ? { pos } : null, next: h && h.next, active });
  }
  function loopBar() {
    const el = $("#plLoop");
    if (!el || !P.tl) return;
    const r = E.loop;
    if (!r) {
      el.style.display = "none";
      return;
    }
    el.style.display = "block";
    el.style.left = (r[0] / P.tl.total) * 100 + "%";
    el.style.width = ((r[1] - r[0]) / P.tl.total) * 100 + "%";
  }
  function frame() {
    P.raf = requestAnimationFrame(frame);
    paint(false);
  }

  GT.screens.player = {
    html,
    scroller: () => $("#plBody"),
    mount() {
      if (!P.song) return;
      const body = $("#plBody");
      renderBody();
      loopBar();
      const user = () => (P.userAt = Date.now());
      body.addEventListener("wheel", user, { passive: true });
      body.addEventListener("touchmove", user, { passive: true });
      body.addEventListener("scroll", () => {
        if (Date.now() - P.progAt > 900) user();
      }, { passive: true });
      body.addEventListener("click", onBodyClick);
      const bar = $("#plBar");
      let drag = false;
      const seekTo = (ev) => {
        const r = bar.getBoundingClientRect();
        const f = GT.clamp((ev.clientX - r.left) / r.width, 0, 1);
        seek(E.beatAtSecs(f * E.secs(P.tl.total)));
        paint(true);
      };
      bar.addEventListener("pointerdown", (ev) => {
        drag = true;
        try { bar.setPointerCapture(ev.pointerId); } catch (x) {}
        seekTo(ev);
      });
      bar.addEventListener("pointermove", (ev) => drag && seekTo(ev));
      bar.addEventListener("pointerup", () => (drag = false));
      bar.addEventListener("pointercancel", () => (drag = false));
      cancelAnimationFrame(P.raf);
      frame();
      if (P.fret) paintFret(P.cur >= 0 ? P.tl.events[P.cur] : null);
    },
    unmount() {
      cancelAnimationFrame(P.raf);
    },
  };

  function onBodyClick(ev) {
    if (ev.target.closest("[data-act]")) return;
    const g = ev.target.closest(".ev");
    if (g) {
      const i = +g.dataset.i, e = P.tl.events[i];
      seek(e.beat);
      if (!E.playing) E.preview(e);
      setCur(i, true);
      return;
    }
    const chEl = ev.target.closest(".ch[data-ci]");
    if (chEl) return chordSheet(shapeOf(chEl.dataset.ch), +chEl.dataset.ci);
    const ln = ev.target.closest(".ln");
    if (ln && isCh()) {
      const [si, li] = ln.dataset.l.split("-").map(Number);
      const cr = P.tl.crefs.find((c) => c.si === si && c.li === li);
      if (cr) {
        seek(cr.start);
        paint(true);
      }
    }
  }

  /* перемотка: при повторе «текущей части» повтор переезжает вместе с позицией */
  function seek(b) {
    if (P.loopMode === "section" && E.loop) {
      E.loop = null;
      E.seek(b);
      applyLoop();
    } else E.seek(b);
  }

  /* ---------- действия ---------- */
  const A = GT.acts;
  function startPlay() {
    if (!GT.audio.init()) return GT.toast(t("Звук недоступен в этом браузере", "Audio is not available in this browser"));
    if (!P.counted) {
      P.counted = true;
      GT.countPlay(P.song.id);
      const set = new Set();
      const tun = tunN();
      P.tl.events.forEach((e) => e.notes.forEach((n) => n.f >= 0 && set.add(tun[6 - n.s] + n.f + P.capo)));
      GT.audio.warm(Array.from(set).slice(0, 60));
    }
    applyEngine();
    E.play();
  }
  A["pl-play"] = () => {
    if (!P.song) return;
    if (E.playing) E.pause();
    else startPlay();
    paint(true);
  };
  A["pl-rw"] = () => {
    seek(E.beatAtSecs(Math.max(0, E.secs(E.now()) - 15)));
    paint(true);
  };
  A["pl-ff"] = () => {
    seek(Math.min(P.tl.total - 1e-3, E.beatAtSecs(E.secs(E.now()) + 15)));
    paint(true);
  };
  A["pl-prev"] = () => {
    const b = E.now(), i = sectionAt(b), s = P.tl.sections[i];
    seek(b - s.start > 1.5 || i === 0 ? s.start : P.tl.sections[i - 1].start);
    paint(true);
  };
  A["pl-next"] = () => {
    const i = sectionAt(E.now());
    if (i + 1 < P.tl.sections.length) seek(P.tl.sections[i + 1].start);
    paint(true);
  };
  A["pl-sec"] = (el) => {
    const s = P.tl.sections[+el.dataset.si];
    if (s) {
      seek(s.start);
      P.userAt = 0;
      const sec = $('#plBody section[data-si="' + el.dataset.si + '"]');
      if (sec) sec.scrollIntoView({ block: "start", behavior: "smooth" });
      paint(true);
    }
  };
  A["pl-metro"] = (el) => {
    E.setMetro(!E.metro);
    el.classList.toggle("on", E.metro);
    GT.audio.init();
    GT.toast(E.metro ? t("Метроном включён", "Metronome on") : t("Метроном выключен", "Metronome off"), 1200);
  };
  A["pl-view"] = (el) => {
    P.view = el.dataset.v;
    $$(".vt").forEach((x) => x.classList.toggle("on", x.dataset.v === P.view));
    const pl = $(".pl");
    if (pl) pl.className = "pl pl-ch v-" + P.view;
    savePrefs();
    renderBody();
  };
  A["pl-fret"] = (el) => {
    P.fret = !P.fret;
    el.classList.toggle("on", P.fret);
    $("#plFret").classList.toggle("on", P.fret);
    const root = $("#plRoot");
    if (root) root.classList.toggle("fret-on", P.fret);
    /* телефон вертикально: с рукой пульт сам сворачивается в одну строку (иначе табам остаётся треть экрана),
     * без руки — разворачивается обратно; настройку «свёрнутый плеер» (S.set.mini) это не меняет */
    const narrow = !(window.matchMedia && matchMedia("(orientation: landscape) and (min-width: 620px)").matches);
    if (root && narrow) {
      if (P.fret && !S.set.mini && !P.autoMini) P.autoMini = true;
      else if (!P.fret && P.autoMini) P.autoMini = false;
      root.classList.toggle("mini", !!(S.set.mini || P.autoMini));
    }
    if (P.fret) paintFret(P.cur >= 0 ? P.tl.events[P.cur] : P.tl.events[0]);
  };

  /* строй */
  A["pl-tuning"] = () => {
    const tun = tunN();
    const rows = Object.keys(th.TUNINGS).map((k) => {
      const tu = th.TUNINGS[k];
      return '<button class="opt' + (P.tuning === k ? " on" : "") + '" data-act="pl-set-tun" data-k="' + k + '"><span><b>' + esc(GT.lang === "en" ? tu.en : tu.ru) + "</b><small>" + th.tuningLabel(k) + "</small></span>" + (P.tuning === k ? ic("check") : "") + "</button>";
    }).join("");
    GT.sheet(
      '<div class="sh-pad"><h3 class="sh-t">' + t("Строй", "Tuning") + "</h3>" +
      '<button class="btn primary tu-open" data-act="tuner">' + ic("tune") + t("Настроить гитару тюнером", "Tune with the tuner") + "</button>" +
      '<p class="sh-p dim">' + t("Или по слуху — эталонные звуки открытых струн:", "Or by ear — reference pitches of open strings:") + "</p>" +
      '<div class="refs">' + tun.map((m, i) => '<button class="refb" data-act="pl-ref" data-m="' + m + '" data-s="' + (6 - i) + '"><b>' + th.NICE[m % 12] + "</b><small>" + (6 - i) + "</small></button>").join("") + "</div></div>" +
      '<div class="opts">' + rows + "</div>"
    );
  };
  A["pl-ref"] = (el) => {
    if (!GT.audio.init()) return;
    if (GT.audio.tone === "drive") GT.audio.setTone("steel");
    GT.audio.pluck(+el.dataset.m, GT.audio.ctx.currentTime + 0.01, 1, +el.dataset.s);
    el.classList.add("on");
    setTimeout(() => el.classList.remove("on"), 600);
  };
  A["pl-set-tun"] = (el) => {
    P.tuning = el.dataset.k;
    applyEngine();
    if (isCh()) {
      rebuild();
      renderBody();
    } else E.restart();
    savePrefs();
    const v = $("#pl-tuning-v");
    if (v) v.innerHTML = esc(tunName()) + ic("chevd", "tiny");
    const tt = $('[data-act="pl-tuning"] .ci-t');
    if (tt) tt.textContent = th.tuningLabel(P.tuning);
    GT.closeSheet();
  };

  /* каподастр */
  function setCapo(c) {
    c = GT.clamp(c, 0, 9);
    if (c === P.capo) return;
    P.capo = c;
    applyEngine();
    if (isCh()) rebuild();
    else E.restart();
    renderBody();
    savePrefs();
    const v = $("#pl-capo-v");
    if (v) v.textContent = c;
    const b = $("#bbCp");
    if (b) b.textContent = c;
    const sv = $("#shCapo");
    if (sv) sv.textContent = c;
  }
  A["pl-capo"] = () =>
    GT.sheet(
      '<div class="sh-pad"><h3 class="sh-t">' + t("Каподастр", "Capo") + "</h3>" +
      '<div class="stepper big"><button class="rbtn" data-act="pl-cp" data-d="-1">' + ic("minus") + '</button><b id="shCapo">' + P.capo + '</b><button class="rbtn" data-act="pl-cp" data-d="1">' + ic("plus") + "</button></div>" +
      '<p class="sh-p dim">' + (isCh()
        ? t("Тональность песни сохраняется: аккорды пересчитываются под каподастр. Удобно, чтобы уйти от баррэ.", "The key stays the same: chord shapes are recalculated for the capo. Handy to avoid barre chords.")
        : t("Лады в табе считаются от каподастра, звучание становится выше.", "Tab frets count from the capo, so everything sounds higher.")) + "</p></div>"
    );
  A["pl-cp"] = (el) => setCapo(P.capo + +el.dataset.d);

  /* темп */
  /* quiet — только интерфейс (пока кнопку держат), звук перестраивается при отпускании */
  function setSpeed(v, quiet) {
    const [lo, hi] = SPEED();
    v = Math.round(v * 20) / 20;
    if (v < lo - 1e-6 || v > hi + 1e-6) {
      if (!GT.isPremium() && v >= SP_MIN - 1e-6 && v <= SP_MAX + 1e-6) { spHoldStop(); GT.paywall(t("Бесплатно темп меняется от 50% до 150%.", "Free speed range is 50% to 150%.")); }
      return false;
    }
    if (Math.abs(v - P.speed) < 1e-6) return false;
    P.speed = v;
    if (!quiet) E.setSpeed(v);
    savePrefs();
    const pct = Math.round(v * 100) + "%";
    [["#pl-speed-v", pct], ["#bbSp", pct], ["#shSp", pct], ["#miniSp", pct]].forEach(([s, x]) => {
      const el = $(s);
      if (el) el.textContent = x;
    });
    const d = $("#bbDots");
    if (d) d.innerHTML = dots();
    const r = $("#spRange");
    if (r) r.value = Math.round(v * 100);
    return true;
  }
  /* шаг 10% с округлением до круглых значений: 95% → 100% → 110% */
  const spStep = (d) => (d > 0 ? Math.floor(P.speed * 10 + 1e-6) + 1 : Math.ceil(P.speed * 10 - 1e-6) - 1) / 10;
  /* удержание «+»/«−»: через 0,35 с темп меняется сам, всё быстрее; после удержания щелчок не считается */
  let spHold = null;
  function spHoldStop() {
    if (!spHold || spHold.done) return;
    clearTimeout(spHold.tm);
    spHold.done = true;
    if (spHold.moved) E.setSpeed(P.speed);
  }
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest('[data-act="pl-sp"]');
    if (!b || e.button > 0) return;
    spHoldStop();
    const d = +b.dataset.d, h = (spHold = { moved: false, done: false, n: 0, tm: 0 });
    const tick = () => {
      if (h.done) return;
      if (setSpeed(spStep(d), true)) h.moved = true;
      h.n++;
      h.tm = setTimeout(tick, Math.max(70, 170 - h.n * 15));
    };
    h.tm = setTimeout(tick, 350);
  });
  ["pointerup", "pointercancel"].forEach((ev) => document.addEventListener(ev, spHoldStop));
  A["pl-sp"] = (el) => {
    const h = spHold;
    spHold = null;
    if (h && h.moved) return;   /* это был долгий нажим: темп уже менялся, пока держали */
    setSpeed(spStep(+el.dataset.d));
  };
  A["pl-sp-reset"] = () => setSpeed(1);
  A["pl-speed"] = () => {
    const [lo, hi] = SPEED();
    GT.sheet(
      '<div class="sh-pad"><h3 class="sh-t">' + t("Темп", "Speed") + '</h3><div class="stepper big"><button class="rbtn" data-act="pl-sp" data-d="-1">' + ic("minus") + '</button><b id="shSp">' + Math.round(P.speed * 100) + '%</b><button class="rbtn" data-act="pl-sp" data-d="1">' + ic("plus") + "</button></div>" +
      '<input type="range" class="range" id="spRange" min="' + SP_MIN * 100 + '" max="' + SP_MAX * 100 + '" step="5" value="' + Math.round(P.speed * 100) + '">' +
      '<div class="chips c">' + [50, 75, 100, 125, 150, 200].map((v) => '<button class="chip' + (Math.round(P.speed * 100) === v ? " on" : "") + '" data-act="pl-sp-set" data-v="' + v + '">' + v + "%</button>").join("") + "</div>" +
      '<p class="sh-p dim">' + t("Оригинальный темп: ", "Original tempo: ") + (P.song.bpm || 90) + " BPM" + (GT.isPremium() ? "" : " · " + t("бесплатно ", "free ") + Math.round(lo * 100) + "–" + Math.round(hi * 100) + "%") + "</p></div>"
    );
    const r = $("#spRange");
    r.addEventListener("change", () => {
      setSpeed(+r.value / 100);
      r.value = Math.round(P.speed * 100);
    });
    r.addEventListener("input", () => ($("#shSp").textContent = r.value + "%"));
  };
  A["pl-sp-set"] = (el) => {
    setSpeed(+el.dataset.v / 100);
    $$('[data-act="pl-sp-set"]').forEach((c) => c.classList.toggle("on", +c.dataset.v === Math.round(P.speed * 100)));
  };

  /* повтор */
  function applyLoop() {
    let r = null;
    const b = E.now();
    if (P.loopMode === "section") {
      const s = P.tl.sections[sectionAt(b)];
      r = [s.start, s.end];
    } else if (P.loopMode === "song") r = [0, P.tl.total];
    else if (P.loopMode === "ab" && P.ab[0] != null && P.ab[1] != null) r = [Math.min(P.ab[0], P.ab[1]), Math.max(P.ab[0], P.ab[1])];
    E.setLoop(r);
    loopBar();
    const v = $("#pl-loop-v");
    if (v) v.textContent = loopLabel();
    const btn = $('[data-act="pl-loop"]');
    if (btn) btn.classList.toggle("on", !!E.loop);
  }
  A["pl-loop"] = () => {
    const o = (m, label, sub, lock) => '<button class="opt' + (P.loopMode === m ? " on" : "") + '" data-act="pl-set-loop" data-m="' + m + '"><span><b>' + label + (lock ? ' <span class="lockb">' + ic("crown") + "</span>" : "") + "</b><small>" + sub + "</small></span>" + (P.loopMode === m ? ic("check") : "") + "</button>";
    const fmt = (x) => (x == null ? "—" : GT.fmtTime(E.secs(x)));
    GT.sheet(
      '<div class="sh-pad"><h3 class="sh-t">' + t("Повтор", "Loop") + "</h3></div><div class=\"opts\">" +
      o("off", t("Выключен", "Off"), t("Играть до конца", "Play to the end")) +
      o("section", t("Текущая часть", "Current section"), esc(P.tl.sections[sectionAt(E.now())].name || "")) +
      o("song", t("Вся песня", "Whole song"), t("По кругу", "Over and over")) +
      o("ab", t("Фрагмент A–B", "A–B fragment"), "A " + fmt(P.ab[0]) + " · B " + fmt(P.ab[1]), !GT.isPremium()) +
      "</div>" +
      (GT.isPremium() ? '<div class="sh-pad"><div class="sh-btns"><button class="btn" data-act="pl-ab" data-k="0">' + t("Поставить A здесь", "Set A here") + '</button><button class="btn" data-act="pl-ab" data-k="1">' + t("Поставить B здесь", "Set B here") + "</button></div></div>" : "")
    );
  };
  A["pl-set-loop"] = (el) => {
    const m = el.dataset.m;
    if (m === "ab" && !GT.isPremium()) return GT.paywall(t("Повтор фрагмента A–B входит в Premium.", "A–B loop is part of Premium."));
    if (m === "ab" && (P.ab[0] == null || P.ab[1] == null)) {
      const b = E.now();
      const s = P.tl.sections[sectionAt(b)];
      if (P.ab[0] == null) P.ab[0] = b;
      if (P.ab[1] == null) P.ab[1] = Math.min(P.tl.total, Math.max(b + P.tl.barBeats * 2, s.end));
    }
    P.loopMode = m;
    applyLoop();
    GT.closeSheet();
  };
  A["pl-ab"] = (el) => {
    P.ab[+el.dataset.k] = E.now();
    P.loopMode = "ab";
    applyLoop();
    GT.toast((+el.dataset.k ? "B" : "A") + " = " + GT.fmtTime(E.secs(E.now())), 1200);
    A["pl-loop"]();
  };

  /* аккорды */
  function chordSheet(shape, ci) {
    const vs = GT.chords.voicings(shape, tunN());
    const cur = Math.min(vs.length - 1, P.variants[shape] || 0);
    const cr = ci != null ? P.tl.crefs[ci] : null;
    GT.sheet(
      '<div class="sh-pad"><h3 class="sh-t">' + esc(shape) + "</h3>" +
      (P.capo ? '<p class="sh-p dim">' + t("Звучит как ", "Sounds as ") + esc(th.transposeChord(shape, P.capo)) + t(" (каподастр " + P.capo + ")", " (capo " + P.capo + ")") + "</p>" : "") +
      '<div class="vgrid">' + (vs.length ? vs.map((v, i) => '<button class="vcard' + (i === cur ? " on" : "") + '" data-act="pl-pick" data-ch="' + esc(shape) + '" data-v="' + i + '">' + GT.chords.diagram(v, { w: 92, lefty: S.set.lefty }) + "</button>").join("") : '<p class="dim">' + t("Аппликатура не найдена", "No shape found") + "</p>") + "</div>" +
      '<p class="sh-p dim">' + t("Нажмите на схему, чтобы услышать её и выбрать для песни.", "Tap a diagram to hear it and use it in the song.") + "</p>" +
      (cr ? '<div class="sh-btns"><button class="btn primary" data-act="pl-from" data-b="' + cr.start + '">' + ic("play") + t("Играть отсюда", "Play from here") + "</button></div>" : "") + "</div>"
    );
  }
  A["pl-chord"] = (el) => chordSheet(el.dataset.ch);
  A["pl-pick"] = (el) => {
    const shape = el.dataset.ch, v = +el.dataset.v;
    const vs = GT.chords.voicings(shape, tunN());
    if (!GT.audio.init()) return;
    if (E.playing) E.pause();
    const tun = tunN(), t0 = GT.audio.ctx.currentTime + 0.02;
    let k = 0;
    vs[v].f.forEach((f, i) => f >= 0 && GT.audio.pluck(tun[i] + f + P.capo, t0 + k++ * 0.03, 0.85, 6 - i));
    $$(".vcard", el.parentNode).forEach((x) => x.classList.toggle("on", x === el));
    if ((P.variants[shape] || 0) !== v) {
      if (v) P.variants[shape] = v;
      else delete P.variants[shape];
      savePrefs();
      rebuild();
      renderBody();
    }
  };
  A["pl-from"] = (el) => {
    GT.closeSheet();
    seek(+el.dataset.b);
    if (!E.playing) startPlay();
    P.userAt = 0;
    paint(true);
  };
  A["pl-chords"] = () => {
    const tun = tunN();
    const chords = [];
    M.sheetChords(P.sheet).forEach((c) => {
      const sh = shapeOf(c);
      if (!chords.includes(sh)) chords.push(sh);
    });
    GT.sheet(
      '<div class="sh-pad"><h3 class="sh-t">' + t("Аккорды песни", "Song chords") + '</h3><div class="vgrid">' +
      chords.map((c) => {
        const vs = GT.chords.voicings(c, tun);
        const v = vs[Math.min(vs.length - 1, P.variants[c] || 0)];
        return '<button class="vcard named" data-act="pl-chord" data-ch="' + esc(c) + '"><b>' + esc(c) + "</b>" + (v ? GT.chords.diagram(v, { w: 84, lefty: S.set.lefty }) : "?") + "</button>";
      }).join("") +
      "</div>" + (P.transpose ? '<p class="sh-p dim">' + t("Транспонировано на ", "Transposed by ") + (P.transpose > 0 ? "+" : "") + P.transpose + "</p>" : "") + "</div>"
    );
  };

  /* развернуть часть таба */
  A["pl-expand"] = (el) => {
    const i = +el.dataset.si, s = P.tl.sections[i];
    const w = Math.min(window.innerWidth, 900) - 40;
    const sh = GT.sheet(
      '<div class="sh-pad"><h3 class="sh-t">' + esc(s.name) + '</h3></div><div class="xsec" id="xsec">' + GT.draw.tabSection(P.tl, s, tabOpts({ width: w, scale: Math.max(1.35, S.set.font * 1.3) })) + "</div>" +
      '<div class="sh-pad"><div class="sh-btns"><button class="btn" data-act="pl-xloop" data-si="' + i + '">' + ic("loop") + t("Повторять часть", "Loop section") + '</button><button class="btn primary" data-act="pl-from" data-b="' + s.start + '">' + ic("play") + t("Играть отсюда", "Play from here") + "</button></div></div>",
      { full: true }
    );
    sh.querySelector("#xsec").addEventListener("click", (ev) => {
      const g = ev.target.closest(".ev");
      if (g) E.preview(P.tl.events[+g.dataset.i]);
    });
  };
  A["pl-xloop"] = (el) => {
    const s = P.tl.sections[+el.dataset.si];
    seek(s.start);
    P.loopMode = "section";
    applyLoop();
    GT.closeSheet();
    if (!E.playing) startPlay();
  };

  /* настройки */
  const tog = (k, label, icon) => '<button class="set-row tg' + (S.set[k] ? " on" : "") + '" data-act="set-tog" data-k="' + k + '"><span>' + ic(icon) + label + '</span><i class="sw"></i></button>';
  function settingsHtml() {
    const sndOpt = (v, label) => '<button class="seg-b' + (S.set.sound === v ? " on" : "") + '" data-act="set-snd" data-v="' + v + '">' + label + "</button>";
    return (
      '<div class="sh-pad"><h3 class="sh-t">' + t("Настройки", "Settings") + "</h3>" +
      '<div class="set-row"><span>' + ic("text") + t("Размер", "Text size") + '</span><div class="stepper"><button class="rbtn" data-act="set-font" data-d="-1">' + ic("minus") + "</button><b>" + Math.round(S.set.font * 100) + '%</b><button class="rbtn" data-act="set-font" data-d="1">' + ic("plus") + "</button></div></div>" +
      (isCh() ? '<div class="set-row"><span>' + ic("note") + t("Транспонировать", "Transpose") + '</span><div class="stepper"><button class="rbtn" data-act="set-tr" data-d="-1">' + ic("minus") + "</button><b>" + (P.transpose > 0 ? "+" : "") + P.transpose + '</b><button class="rbtn" data-act="set-tr" data-d="1">' + ic("plus") + "</button></div></div>" : "") +
      '<div class="set-col"><span>' + ic("sound") + t("Звук гитары", "Guitar sound") + '</span><div class="seg wide">' + sndOpt("auto", t("Авто", "Auto")) + sndOpt("steel", t("Сталь", "Steel")) + sndOpt("nylon", t("Нейлон", "Nylon")) + sndOpt("electric", t("Электро", "Electric")) + sndOpt("drive", t("Перегруз", "Drive")) + "</div></div>" +
      '<div class="set-col"><span>' + ic("sound") + t("Громкость", "Volume") + '</span><input type="range" class="range" data-rng="vol" min="0" max="120" value="' + Math.round(S.set.vol * 100) + '"></div>' +
      '<div class="set-col"><span>' + ic("metro") + t("Громкость метронома", "Metronome volume") + '</span><input type="range" class="range" data-rng="metroVol" min="0" max="120" value="' + Math.round(S.set.metroVol * 100) + '"></div>' +
      "</div>" +
      tog("autoscroll", t("Автопрокрутка", "Auto-scroll"), "sections") + tog("countIn", t("Отсчёт перед стартом", "Count-in before start"), "metro") +
      tog("stems", t("Ритм под табами", "Rhythm under tabs"), "note") + tog("hand", t("Смена позиции руки", "Hand position shifts"), "hand") + tog("posMarks", t("Метки позиции в табе", "Position marks in tabs"), "sections") + tog("names", t("Названия нот на грифе", "Note names on fretboard"), "fret") +
      tog("lefty", t("Для левши", "Left-handed"), "hand") + '<div class="sh-gap"></div>'
    );
  }
  GT.openSettings = () => {
    const sh = GT.sheet(settingsHtml());
    bindRanges(sh);
  };
  function bindRanges(sh) {
    $$("[data-rng]", sh).forEach((r) =>
      r.addEventListener("input", () => {
        S.set[r.dataset.rng] = +r.value / 100;
        GT.saveSet();
        applyEngine();
      })
    );
  }
  function reSettings() {
    const sh = GT.sheetOpen();
    if (!sh) return;
    const box = sh.querySelector(".sheet");
    const st = box.scrollTop;
    box.innerHTML = '<div class="sheet-grab"></div>' + settingsHtml();
    box.scrollTop = st;
    bindRanges(box);
  }
  A["pl-settings"] = () => GT.openSettings();
  /* мини-плеер: одна строка (пуск, полоса, темп), остальное место — табам; запоминается для всех песен */
  A["pl-mini"] = () => {
    if (P.autoMini) P.autoMini = false;   /* свернулся сам из-за руки — просто разворачиваем, настройку не трогаем */
    else {
      S.set.mini = !S.set.mini;
      GT.saveSet();
    }
    const r = $("#plRoot");
    if (!r) return;
    r.classList.toggle("mini", !!(S.set.mini || P.autoMini));
    /* карточка плеера «перестраивается» с короткой анимацией (класс снимается, чтобы сработать и в следующий раз) */
    const c = r.querySelector(".ctl");
    if (c) {
      c.classList.remove("morph");
      void c.offsetWidth;
      c.classList.add("morph");
    }
  };
  A["set-tog"] = (el) => {
    const k = el.dataset.k;
    S.set[k] = !S.set[k];
    GT.saveSet();
    el.classList.toggle("on", S.set[k]);
    applyEngine();
    if (k === "stems" || k === "lefty" || k === "hand" || k === "posMarks") renderBody();
    if ((k === "names" || k === "lefty") && P.fret) paintFret(P.cur >= 0 ? P.tl.events[P.cur] : null);
  };
  A["set-snd"] = (el) => {
    S.set.sound = el.dataset.v;
    GT.saveSet();
    applyEngine();
    E.restart();
    reSettings();
  };
  A["set-font"] = (el) => {
    S.set.font = GT.clamp(Math.round((S.set.font + 0.1 * +el.dataset.d) * 10) / 10, 0.8, 1.6);
    GT.saveSet();
    renderBody();
    reSettings();
  };
  A["set-tr"] = (el) => {
    P.transpose = GT.clamp(P.transpose + +el.dataset.d, -11, 11);
    rebuild();
    renderBody();
    savePrefs();
    reSettings();
  };

  /* меню песни */
  A["pl-menu"] = () => {
    const s = P.song;
    const my = S.rate[s.id] || 0;
    GT.sheet(
      '<div class="sh-pad"><h3 class="sh-t">' + esc(GT.title(s)) + '</h3><div class="rate">' +
      [1, 2, 3, 4, 5].map((v) => '<button class="ibtn rs' + (v <= my ? " on" : "") + '" data-act="pl-rate" data-v="' + v + '" aria-label="' + v + '">' + ic("star", "", v <= my) + "</button>").join("") +
      '</div><p class="sh-p dim c">' + (my ? t("Ваша оценка: ", "Your rating: ") + my : t("Оцените песню", "Rate this song")) + "</p></div>" +
      '<div class="menu">' +
      (s.user ? '<button data-act="pl-edit">' + ic("edit") + t("Редактировать", "Edit") + "</button>" : '<button data-act="pl-copy">' + GT.art.ui("playlist", ic("copy")) + t("Копия в «Мои песни»", "Copy to My Songs") + "</button>") +
      '<button data-act="pl-reset">' + GT.art.ui("repeat", ic("sliders")) + t("Сбросить капо, темп и строй", "Reset capo, speed and tuning") + "</button>" +
      (s.user ? '<button data-act="pl-del" class="danger">' + ic("trash") + t("Удалить песню", "Delete song") + "</button>" : "") +
      '<button data-act="sheet-close" class="dim">' + t("Закрыть", "Close") + "</button></div>"
    );
  };
  A["pl-rate"] = (el) => {
    const v = +el.dataset.v;
    GT.setRate(P.song.id, S.rate[P.song.id] === v ? 0 : v);
    GT.closeSheet();
    GT.toast(t("Спасибо за оценку!", "Thanks for rating!"), 1400);
  };
  A["pl-copy"] = () => {
    GT.closeSheet(true);
    if (!GT.canAddMine()) return GT.paywall(t("Бесплатно можно хранить " + GT.FREE_MINE + " свои песни.", "Free plan keeps up to " + GT.FREE_MINE + " own songs."));
    const s = P.song;
    const copy = { id: "u" + GT.uid(), user: true, type: s.type, title: GT.title(s), artist: GT.artist(s), bpm: s.bpm, time: s.time, strum: s.strum || "", key: s.key || "", tone: s.tone, src: s.type === "chords" ? s.sheet : M.toAscii(M.buildTab(s.sections, barBeats(s))) };
    GT.saveMine(copy);
    GT.toast(t("Копия сохранена в «Мои песни»", "Copy saved to My Songs"), 2000);
  };
  A["pl-edit"] = () => {
    GT.closeSheet(true);
    const id = P.song.id;
    GT.tab("mysongs", false);
    GT.go("editor", { id });
  };
  A["pl-del"] = async () => {
    const s = P.song;
    const ok = await GT.confirm(t("Удалить песню?", "Delete this song?"), "«" + GT.title(s) + "» " + t("будет удалена без возможности восстановления.", "will be deleted permanently."), t("Удалить", "Delete"), true);
    if (!ok) return;
    E.halt();
    GT.deleteMine(s.id);
    P.song = null;
    P.tl = null;
    GT.toast(t("Песня удалена", "Song deleted"));
    GT.refresh();
  };
  A["pl-reset"] = () => {
    GT.closeSheet(true);
    const s = P.song;
    const all = GT.store.get("sp", {});
    delete all[s.id];
    GT.store.set("sp", all);
    load(s);
    GT.refresh();
  };

  GT.on("engine", (ev) => {
    if (ev === "end") {
      paint(true);
      const b = $("#plPlay");
      if (b) b.innerHTML = ic("play");
    }
  });
  GT.on("premium", () => {
    if (P.song) {
      const [lo, hi] = SPEED();
      P.speed = GT.clamp(P.speed, lo, hi);
    }
  });
  window.addEventListener("resize", GT.debounce(() => {
    if (GT.top().s === "player") renderBody();
  }, 200));
})(window.GT);
