"use strict";
/* Редактор своих песен: текст с аккордами (ChordPro или «аккорды над строкой») либо ASCII-табулатура */
(function (GT) {
  const { $, $$, esc, t, ic } = GT;
  const M = GT.music;

  const STRUMS = () => [
    ["", t("Авто (по размеру)", "Auto (by time signature)")],
    ["D-DU-UDU", t("Поп-бой", "Pop strum")],
    ["D-D-D-D-", t("Четыре вниз", "Four downs")],
    ["D-DUXUDU", t("Восьмёрка с глушением", "Eighths with chuck")],
    ["B-DUb-DU", t("Бас-аккорд", "Bass + strum")],
    ["B-DUDU", t("Вальс 3/4", "Waltz 3/4")],
    ["12343234", t("Перебор «восьмёрка»", "Fingerpicking 8")],
    ["123432", t("Перебор 3/4", "Fingerpicking 3/4")],
    ["1-2-3-4-", t("Простой перебор", "Simple picking")],
  ];
  const TIMES = ["4/4", "3/4", "6/8", "2/4"];

  const SAMPLE_CH = () =>
    t(
      "{Куплет}\n[Am]Тихо гитара [Dm]поёт у окна,\n[G]Вечер приходит, и [C]всё как всегда.\n[Am]Пальцы находят [Dm]знакомый узор —\n[E:2]Так начинается песня\n\n{Припев}\n[F]Играй, [G]не спеши,\n[C]Каждый аккорд — [Am]от души.",
      "{Verse}\n[Am]Quiet guitar [Dm]sings by the door,\n[G]Evening comes in [C]like before.\n[Am]Fingers find a [Dm]familiar shape —\n[E:2]That's how a song begins\n\n{Chorus}\n[F]Play it, [G]take it slow,\n[C]Every chord [Am]from the soul."
    );
  const SAMPLE_TAB =
    "[Intro]\ne|-----0-----0-----|-----0-----0-----|\nB|---1---1-----1---|---1---1-----1---|\nG|-2-------2-------|-0-------0-------|\nD|-----------------|-----------------|\nA|-3---------------|-----------------|\nE|-----------------|-3---------------|";

  GT.screens.editor = {
    html(tp) {
      if (!tp.form) {
        const s = tp.id ? GT.getSong(tp.id) : null;
        const d = tp.draft || {};
        tp.form = s
          ? { type: s.type, title: s.title || "", artist: s.artist || "", bpm: s.bpm || 90, time: (s.time || [4, 4]).join("/"), strum: s.strum || "", src: s.src || "" }
          : { type: tp.type || "chords", title: d.title || "", artist: "", bpm: 90, time: "4/4", strum: "", src: d.src || "" };
      }
      const f = tp.form, ch = f.type === "chords";
      const seg = (v, label) => '<button class="seg-b' + (f.type === v ? " on" : "") + '" data-act="ed-type" data-v="' + v + '">' + label + "</button>";
      return (
        GT.hdr({ left: GT.backBtn(), title: tp.id ? t("Редактирование", "Edit song") : t("Новая песня", "New song"), right: '<button class="hbtn save" data-act="ed-save">' + t("Готово", "Done") + "</button>" }) +
        '<div class="pad ed">' +
        '<label class="fld"><span>' + t("Название", "Title") + '</span><input id="edTitle" maxlength="80" value="' + esc(f.title) + '" placeholder="' + t("Например, «Моя песня»", "e.g. My song") + '"></label>' +
        '<label class="fld"><span>' + t("Исполнитель", "Artist") + '</span><input id="edArtist" maxlength="80" value="' + esc(f.artist) + '" placeholder="' + t("Необязательно", "Optional") + '"></label>' +
        '<div class="seg wide">' + seg("chords", t("Аккорды и текст", "Lyrics & chords")) + seg("tab", t("Табулатура", "Tablature")) + "</div>" +
        '<div class="fld-row"><label class="fld"><span>' + t("Темп, BPM", "Tempo, BPM") + '</span><input id="edBpm" type="number" inputmode="numeric" min="30" max="260" value="' + esc(f.bpm) + '"></label>' +
        '<label class="fld"><span>' + t("Размер", "Time") + '</span><select id="edTime">' + TIMES.map((x) => "<option" + (x === f.time ? " selected" : "") + ">" + x + "</option>").join("") + "</select></label></div>" +
        (ch ? '<label class="fld"><span>' + t("Бой / перебор", "Strum / picking") + '</span><select id="edStrum">' + STRUMS().map((s) => '<option value="' + s[0] + '"' + (s[0] === f.strum ? " selected" : "") + ">" + esc(s[1]) + (s[0] ? " · " + s[0] : "") + "</option>").join("") + "</select></label>" : "") +
        '<label class="fld"><span>' + (ch ? t("Текст с аккордами", "Lyrics with chords") : t("Табулатура", "Tablature")) + '</span><textarea id="edSrc" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="' + esc(ch ? SAMPLE_CH() : SAMPLE_TAB) + '">' + esc(f.src) + "</textarea></label>" +
        '<div class="hint" id="edHint"></div>' +
        '<details class="help"><summary>' + ic("info") + t("Как оформлять", "Formatting help") + "</summary>" +
        (ch
          ? "<p>" + t("Аккорд в квадратных скобках ставится перед слогом: <code>[Am]Тихо гитара [Dm]поёт</code>. Каждый аккорд звучит один такт, <code>[Am:2]</code> — два такта, <code>[Am:.5]</code> — полтакта.", "Put a chord in square brackets before a syllable: <code>[Am]Quiet guitar [Dm]sings</code>. Each chord lasts one bar, <code>[Am:2]</code> two bars, <code>[Am:.5]</code> half a bar.") + "</p><p>" +
            t("Заголовок части — в фигурных скобках: <code>{Припев}</code>. Можно просто вставить песню в формате «аккорды над строкой» с любого сайта: она преобразуется сама.", "Section titles go in curly braces: <code>{Chorus}</code>. You can also paste a song in the “chords above lyrics” format from any site — it converts automatically.") + "</p><p>" +
            t("Бой: D — вниз, U — вверх, B — бас, 1–6 — струны перебора от баса, X — глушение, «-» — пауза.", "Strum: D — down, U — up, B — bass, 1–6 — picked strings from the bass, X — chuck, “-” — rest.") + "</p>"
          : "<p>" + t("Вставьте ASCII-табулатуру: 6 строк от первой (тонкой) струны к шестой, такты разделены <code>|</code>. Названия частей пишите строкой над табом: <code>[Припев]</code>.", "Paste an ASCII tab: 6 lines from the 1st (thin) string to the 6th, bars split by <code>|</code>. Put section names on a line above: <code>[Chorus]</code>.") + "</p><p>" +
            t("Ритм берётся из расстояний между нотами внутри такта; размер и темп задайте выше.", "Rhythm is taken from note spacing inside each bar; set time signature and tempo above.") + "</p>") +
        "</details>" +
        '<div class="ed-btns"><button class="btn primary grow" data-act="ed-save" data-play="1">' + ic("play") + t("Сохранить и играть", "Save & play") + '</button><button class="btn" data-act="ed-file">' + ic("upload") + t("Файл", "File") + "</button></div>" +
        (tp.id ? '<button class="btn danger ghost wide" data-act="ed-del">' + ic("trash") + t("Удалить песню", "Delete song") + "</button>" : "") +
        '<input type="file" id="edFile" accept=".txt,.pro,.cho,.chopro,.crd,.tab,text/plain" hidden></div>'
      );
    },
    mount(el, tp) {
      const f = tp.form;
      const bind = (id, k, num) => {
        const n = $(id);
        if (n) n.addEventListener("input", () => {
          f[k] = num ? +n.value : n.value;
          if (k === "src") hint(f);
        });
      };
      bind("#edTitle", "title");
      bind("#edArtist", "artist");
      bind("#edBpm", "bpm", true);
      bind("#edSrc", "src");
      const tm = $("#edTime"), st = $("#edStrum");
      if (tm) tm.addEventListener("change", () => (f.time = tm.value));
      if (st) st.addEventListener("change", () => (f.strum = st.value));
      const fi = $("#edFile");
      fi.addEventListener("change", () => {
        const file = fi.files && fi.files[0];
        if (!file) return;
        const rd = new FileReader();
        rd.onload = () => {
          f.src = String(rd.result || "");
          if (!f.title) f.title = file.name.replace(/\.[a-z0-9]+$/i, "");
          if (f.src.split(/\r?\n/).filter((l) => M.isTabLine(l)).length >= 6) f.type = "tab";
          GT.refresh();
        };
        rd.readAsText(file);
        fi.value = "";
      });
      hint(f);
    },
  };

  function hint(f) {
    const el = $("#edHint");
    if (!el) return;
    const tabLines = f.src.split(/\r?\n/).filter((l) => M.isTabLine(l)).length;
    let h = "";
    if (f.type === "chords" && tabLines >= 6) h = t("Похоже на табулатуру. ", "This looks like a tab. ") + '<button class="link" data-act="ed-type" data-v="tab">' + t("Переключить на «Табулатура»", "Switch to Tablature") + "</button>";
    else if (f.type === "chords" && f.src.trim()) {
      const sh = M.parseSheet(f.src);
      const n = M.sheetChords(sh).length;
      h = n ? t("Аккордов: ", "Chords: ") + n + " · " + M.sheetChords(sh).slice(0, 8).join(" ") : t("Аккорды пока не найдены", "No chords found yet");
    } else if (f.type === "tab" && f.src.trim()) {
      const bb = barBeats(f.time);
      const secs = M.parseAscii(f.src, bb);
      const bars = secs.reduce((a, s) => a + s.bars.length, 0);
      h = bars ? t("Частей: ", "Sections: ") + secs.length + t(", тактов: ", ", bars: ") + bars : t("Табулатура не распознана: нужно 6 строк вида e|---0---|", "Tab not recognized: need 6 lines like e|---0---|");
    }
    el.innerHTML = h;
  }
  const barBeats = (time) => {
    const [a, b] = String(time || "4/4").split("/").map(Number);
    return ((a || 4) * 4) / (b || 4);
  };

  GT.acts["ed-type"] = (el) => {
    GT.top().form.type = el.dataset.v;
    GT.refresh();
  };
  GT.acts["ed-file"] = () => $("#edFile").click();
  GT.acts["ed-save"] = (el) => {
    const tp = GT.top(), f = tp.form;
    const src = f.src.replace(/\r\n/g, "\n").replace(/\s+$/, "");
    if (!src.trim()) return GT.toast(t("Добавьте текст песни или табулатуру", "Add lyrics or a tab first"));
    if (src.length > 20000) return GT.toast(t("Слишком длинный текст (больше 20 000 знаков)", "Text is too long (over 20,000 chars)"));
    const time = f.time.split("/").map(Number);
    if (f.type === "tab") {
      const secs = M.parseAscii(src, barBeats(f.time));
      if (!secs.length) return GT.toast(t("Табулатура не распознана: нужно 6 строк вида e|---0---|", "Tab not recognized: need 6 lines like e|---0---|"), 3200);
    }
    if (!tp.id && !GT.canAddMine()) return GT.paywall(t("Бесплатно можно хранить " + GT.FREE_MINE + " свои песни.", "Free plan keeps up to " + GT.FREE_MINE + " own songs."));
    const old = tp.id ? GT.getSong(tp.id) : null;
    const song = {
      id: tp.id || "u" + GT.uid(), user: true, type: f.type,
      title: (f.title || "").trim().slice(0, 80) || t("Без названия", "Untitled"), artist: (f.artist || "").trim().slice(0, 80),
      bpm: GT.clamp(Math.round(+f.bpm || 90), 30, 260), time, strum: f.type === "chords" ? f.strum || "" : "", src,
      tone: old && old.tone, created: (old && old.created) || Date.now(),
    };
    GT.saveMine(song);
    GT.plSongChanged(song.id);
    GT.toast(t("Сохранено", "Saved"), 1400);
    GT.nav.stacks.mysongs = [{ s: "mysongs" }];
    if (el.dataset.play) GT.openSong(song.id, { reload: true });
    else if (GT.nav.tab === "mysongs") GT.render();
    else GT.back();
  };
  GT.acts["ed-del"] = async () => {
    const tp = GT.top();
    const s = GT.getSong(tp.id);
    if (!s) return;
    const ok = await GT.confirm(t("Удалить песню?", "Delete this song?"), "«" + GT.title(s) + "» " + t("будет удалена без возможности восстановления.", "will be deleted permanently."), t("Удалить", "Delete"), true);
    if (!ok) return;
    GT.deleteMine(s.id);
    GT.plSongChanged(s.id);
    GT.toast(t("Песня удалена", "Song deleted"));
    GT.nav.stacks.mysongs = [{ s: "mysongs" }];
    if (GT.nav.tab === "mysongs") GT.render();
    else GT.back();
  };
})(window.GT);
