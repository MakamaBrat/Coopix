"use strict";
/* Тюнер: слушает микрофон и показывает ноту, отклонение в центах и подсказку «подтяните / ослабьте».
 * Струна выбирается сама (ближайшая в текущем строе) или вручную кнопкой — тогда звучит и её эталон.
 * Высота тона — нормированная автокорреляция (метод Маклауда, NSDF) по окну 2048 отсчётов, 65–1000 Гц,
 * ~12 замеров в секунду, сглаживание медианой. Без микрофона (не разрешён, нет устройства, магазин не дал
 * доступ) тюнер работает как эталонные звуки струн. */
(function (GT) {
  const { $, $$, esc, t, ic } = GT;
  const th = GT.th;
  const T = (GT.tuner = { on: false, lock: -1, hist: [], okSince: 0 });

  const tun = () => (th.TUNINGS[(GT.pl && GT.pl.tuning) || "standard"] || th.TUNINGS.standard).n;   /* MIDI струн 6…1 */
  const freqOf = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const centsOf = (f, m) => 1200 * Math.log2(f / freqOf(m));

  /* высота тона по окну: NSDF, первый «ключевой» максимум выше 0,9 от главного, уточнение параболой */
  function detect(x, sr) {
    const n = x.length;
    let rms = 0;
    for (let i = 0; i < n; i++) rms += x[i] * x[i];
    if (Math.sqrt(rms / n) < 0.008) return 0;   /* тишина */
    const minLag = Math.floor(sr / 1000), maxLag = Math.min(n - 1, Math.ceil(sr / 65));
    const nsdf = new Float32Array(maxLag + 2);
    for (let lag = minLag; lag <= maxLag + 1; lag++) {
      let ac = 0, m = 0;
      for (let i = 0, k = n - lag; i < k; i++) {
        ac += x[i] * x[i + lag];
        m += x[i] * x[i] + x[i + lag] * x[i + lag];
      }
      nsdf[lag] = m ? (2 * ac) / m : 0;
    }
    /* ключевые максимумы: по одному на каждом положительном участке */
    const peaks = [];
    let lag = minLag;
    while (lag < maxLag && nsdf[lag] > 0) lag++;   /* пропускаем начальный спад */
    while (lag <= maxLag) {
      while (lag <= maxLag && nsdf[lag] <= 0) lag++;
      let best = lag;
      while (lag <= maxLag && nsdf[lag] > 0) {
        if (nsdf[lag] > nsdf[best]) best = lag;
        lag++;
      }
      if (best <= maxLag) peaks.push(best);
    }
    if (!peaks.length) return 0;
    const top = Math.max(...peaks.map((p) => nsdf[p]));
    if (top < 0.6) return 0;   /* шум, а не нота */
    const p = peaks.find((q) => nsdf[q] >= 0.9 * top);
    const a = nsdf[p - 1], b = nsdf[p], c = nsdf[p + 1];
    const d = a - 2 * b + c, shift = d ? (0.5 * (a - c)) / d : 0;
    return sr / (p + GT.clamp(shift, -1, 1));
  }

  function meterHtml() {
    /* шкала −50…+50 центов: дуга, деления, зелёная зона ±5, стрелка */
    let ticks = "";
    for (let c = -50; c <= 50; c += 10) {
      const a = (c / 50) * 60 * (Math.PI / 180), r1 = c % 50 === 0 ? 78 : 84, r2 = 92;
      ticks += '<line x1="' + (100 + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (104 - r1 * Math.cos(a)).toFixed(1) + '" x2="' + (100 + r2 * Math.sin(a)).toFixed(1) + '" y2="' + (104 - r2 * Math.cos(a)).toFixed(1) + '" class="tu-tick"/>';
    }
    const arc = (c0, c1, r) => {
      const a0 = (c0 / 50) * 60 * (Math.PI / 180), a1 = (c1 / 50) * 60 * (Math.PI / 180);
      return "M" + (100 + r * Math.sin(a0)).toFixed(1) + " " + (104 - r * Math.cos(a0)).toFixed(1) + "A" + r + " " + r + " 0 0 1 " + (100 + r * Math.sin(a1)).toFixed(1) + " " + (104 - r * Math.cos(a1)).toFixed(1);
    };
    return '<svg class="tu-meter" viewBox="0 0 200 112"><path d="' + arc(-50, 50, 92) + '" class="tu-arc"/><path d="' + arc(-5, 5, 92) + '" class="tu-ok"/>' + ticks +
      '<g id="tuNeedle" class="tu-needle"><line x1="100" y1="104" x2="100" y2="20"/><circle cx="100" cy="104" r="5"/></g></svg>';
  }

  /* голова грифа 3+3, вид спереди: от порожка струны расходятся к колкам — 6, 5, 4 слева (снизу вверх),
   * 3, 2, 1 справа (сверху вниз). Струна, которую сейчас слышно или выбрали, и её колок подсвечены — видно, что крутить.
   * Колки нажимаются: выбор струны и её эталонный звук. */
  function headHtml() {
    const n = tun();
    const nutX = (i) => 43 + i * 6.8;   /* i = 0 (6-я) … 5 (1-я) */
    const post = (i) => (i < 3 ? [36, 132 - i * 38] : [84, 56 + (i - 3) * 38]);
    let s = '<svg class="tu-head" viewBox="0 0 120 190" aria-hidden="true">' +
      '<path d="M30 176 L26 30 Q26 10 46 8 L74 8 Q94 10 94 30 L90 176 Z" class="hs-wood"/>' +
      '<rect x="28" y="172" width="64" height="7" rx="2" class="hs-nut"/>';
    n.forEach((m, i) => {
      const [px, py] = post(i), left = i < 3, kx = left ? 8 : 112;
      s += '<g class="hs-k" id="hsK' + i + '" data-act="tu-str" data-i="' + i + '">' +
        '<line x1="' + px + '" y1="' + py + '" x2="' + kx + '" y2="' + py + '" class="hs-shaft"/>' +
        '<rect x="' + (kx - 7) + '" y="' + (py - 9) + '" width="14" height="18" rx="6" class="hs-knob"/>' +
        '<circle cx="' + px + '" cy="' + py + '" r="4.2" class="hs-post"/>' +
        '<line x1="' + nutX(i).toFixed(1) + '" y1="176" x2="' + px + '" y2="' + py + '" class="hs-str" stroke-width="' + (1.8 - i * 0.2).toFixed(2) + '"/>' +
        '<text x="' + kx + '" y="' + (py + (left ? 22 : 22)) + '" class="hs-lab">' + th.NICE[m % 12] + "</text></g>";
    });
    return s + "</svg>";
  }
  /* подсветить струну i на голове грифа (−1 — ничего); ok — настроена */
  function headMark(i, ok) {
    $$(".tu-head .hs-k").forEach((g, k) => {
      g.classList.toggle("on", k === i);
      g.classList.toggle("ok", k === i && !!ok);
    });
  }

  function strBtns() {
    const n = tun();
    return n.map((m, i) => '<button class="tu-s' + (T.lock === i ? " on" : "") + '" data-act="tu-str" data-i="' + i + '"><b>' + th.NICE[m % 12] + "</b><small>" + (6 - i) + "</small></button>").join("");
  }

  GT.openTuner = () => {
    if (GT.engine.playing) GT.engine.pause();
    T.lock = -1;
    T.hist = [];
    const sh = GT.sheet(
      '<div class="sh-pad tu"><h3 class="sh-t">' + t("Тюнер", "Tuner") + '</h3><p class="sh-p dim c" id="tuTun">' + esc(th.tuningLabel((GT.pl && GT.pl.tuning) || "standard")) + "</p>" +
      '<div class="tu-main">' + headHtml() + '<div class="tu-read"><div class="tu-note" id="tuNote">–</div><div class="tu-cents" id="tuCents">' + t("Сыграйте открытую струну", "Play an open string") + "</div>" + meterHtml() +
      '<div class="tu-hint" id="tuHint"></div></div></div>' +
      '<div class="tu-strs" id="tuStrs">' + strBtns() + "</div>" +
      '<div class="tu-foot"><button class="chip' + (T.lock < 0 ? " on" : "") + '" data-act="tu-auto" id="tuAuto">' + t("Струна — сама", "Auto string") + '</button><span class="dim" id="tuHz"></span></div>' +
      '<p class="sh-p dim c tu-note-mic" id="tuMic">' + t("Нужен доступ к микрофону — разрешите его, когда спросят.", "Microphone access is needed — allow it when asked.") + "</p></div>",
      { onClose: stop }
    );
    sh.classList.add("tuner-sh");
    start();
  };

  async function start() {
    const ctx = GT.audio.init();
    const mic = $("#tuMic");
    if (!ctx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return noMic(mic, "nosupport");
    try {
      T.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) {
      return noMic(mic, e && e.name);
    }
    if (!$("#tuNote")) return stop();   /* окно успели закрыть, пока спрашивали разрешение */
    T.src = ctx.createMediaStreamSource(T.stream);
    T.an = ctx.createAnalyser();
    T.an.fftSize = 2048;
    T.src.connect(T.an);
    T.buf = new Float32Array(T.an.fftSize);
    T.on = true;
    if (mic) mic.textContent = t("Сыграйте открытую струну — тюнер сам поймёт какую.", "Play an open string — the tuner finds which one.");
    T.timer = setInterval(tick, 80);
  }
  function noMic(el, why) {
    if (!el) return;
    el.classList.add("warn");
    const box = el.closest(".tu");
    if (box) box.classList.add("nomic");   /* без микрофона стрелке нечего показывать — остаются эталоны струн */
    el.textContent = why === "NotAllowedError" || why === "SecurityError"
      ? t("Микрофон не разрешён. Настройте по слуху: нажмите струну — прозвучит, как она должна звучать.", "Microphone isn’t allowed. Tune by ear: tap a string to hear its reference pitch.")
      : t("Микрофон недоступен. Настройте по слуху: нажмите струну — прозвучит, как она должна звучать.", "No microphone. Tune by ear: tap a string to hear its reference pitch.");
    const n = $("#tuNote");
    if (n) n.innerHTML = ic("note");
    const c = $("#tuCents");
    if (c) c.textContent = t("Эталонные звуки струн", "Reference pitches");
  }
  function stop() {
    clearInterval(T.timer);
    T.on = false;
    try { T.src && T.src.disconnect(); } catch (e) {}
    if (T.stream) T.stream.getTracks().forEach((tr) => tr.stop());
    T.stream = T.src = T.an = null;
  }

  function tick() {
    if (!T.an || !$("#tuNote")) return stop();
    T.an.getFloatTimeDomainData(T.buf);
    const f = detect(T.buf, GT.audio.ctx.sampleRate);
    if (!f) {
      T.silent = (T.silent || 0) + 1;
      if (T.silent > 12) show(null);   /* ~1 с тишины — сброс */
      return;
    }
    T.silent = 0;
    T.hist.push(f);
    if (T.hist.length > 5) T.hist.shift();
    const med = T.hist.slice().sort((a, b) => a - b)[T.hist.length >> 1];
    show(med);
  }

  function show(f) {
    const note = $("#tuNote"), cents = $("#tuCents"), hint = $("#tuHint"), needle = $("#tuNeedle"), hz = $("#tuHz");
    if (!note) return;
    const root = note.closest(".tu");
    if (!f) {
      note.textContent = "–";
      cents.textContent = t("Сыграйте открытую струну", "Play an open string");
      hint.textContent = "";
      hz.textContent = "";
      needle.style.transform = "rotate(0deg)";
      root.classList.remove("ok", "off");
      T.hist = [];
      headMark(T.lock, false);
      return;
    }
    const n = tun();
    /* струна: выбранная вручную или ближайшая по высоте */
    let i = T.lock;
    if (i < 0) {
      let best = 1e9;
      n.forEach((m, k) => {
        const c = Math.abs(centsOf(f, m));
        if (c < best) (best = c), (i = k);
      });
    }
    const c = centsOf(f, n[i]);
    const shown = GT.clamp(c, -50, 50);
    note.innerHTML = th.NICE[n[i] % 12] + "<small>" + (6 - i) + t(" струна", " string") + "</small>";
    cents.textContent = (c > 0 ? "+" : "") + Math.round(c) + t(" центов", " cents");
    hz.textContent = f.toFixed(1) + " Hz";
    needle.style.transform = "rotate(" + ((shown / 50) * 60).toFixed(1) + "deg)";
    const ok = Math.abs(c) < 5;
    if (ok && !T.okSince) T.okSince = Date.now();
    if (!ok) T.okSince = 0;
    root.classList.toggle("ok", ok);
    root.classList.toggle("off", !ok);
    hint.textContent = Math.abs(c) > 300 ? t("Далеко от струны — проверьте, та ли струна", "Far off — check the string")
      : ok ? (Date.now() - T.okSince > 400 ? t("Настроено", "In tune") : "")
      : c < 0 ? t("Подтяните струну", "Tighten the string") : t("Ослабьте струну", "Loosen the string");
    $$(".tu-s").forEach((b, k) => b.classList.toggle("hit", k === i && T.lock < 0));
    headMark(i, ok);
  }

  GT.acts["tu-str"] = (el) => {
    const i = +el.dataset.i;
    T.lock = T.lock === i ? -1 : i;
    $$(".tu-s").forEach((b, k) => b.classList.toggle("on", k === T.lock));
    const a = $("#tuAuto");
    if (a) a.classList.toggle("on", T.lock < 0);
    T.hist = [];
    headMark(T.lock, false);
    /* эталон выбранной струны — всегда, даже без микрофона */
    if (T.lock >= 0 && GT.audio.init()) {
      if (GT.audio.tone === "drive") GT.audio.setTone("steel");
      GT.audio.pluck(tun()[i], GT.audio.ctx.currentTime + 0.01, 1, 6 - i);
    }
  };
  GT.acts["tu-auto"] = () => {
    T.lock = -1;
    $$(".tu-s").forEach((b) => b.classList.remove("on"));
    const a = $("#tuAuto");
    if (a) a.classList.add("on");
    headMark(-1, false);
  };
  GT.acts["tuner"] = () => {
    GT.closeSheet(true);
    GT.openTuner();
  };
  GT.tunerDetect = detect;   /* для проверки */
})(window.GT);
