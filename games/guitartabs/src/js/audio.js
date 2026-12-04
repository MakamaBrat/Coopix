"use strict";
/* Звук: щипковая струна по алгоритму Карплуса — Стронга (буферы считаются один раз и кэшируются),
 * тембры (сталь, нейлон, электро, перегруз), лёгкая реверберация, метроном. */
(function (GT) {
  let ctx = null, out = null, toneIn = null, cleanG = null, driveG = null, cleanF = null, master = null, metroG = null;
  const cache = new Map();
  const active = new Set();
  const voices = {};
  let tone = "steel";

  const TONES = {
    steel: { b: 0.93, t: 1.0, g: 0.8, lp: 7500, drive: false },
    nylon: { b: 0.42, t: 0.75, g: 0.95, lp: 3600, drive: false },
    electric: { b: 0.62, t: 1.35, g: 0.78, lp: 5200, drive: false },
    drive: { b: 0.78, t: 1.6, g: 0.5, lp: 3400, drive: true },
  };

  function curve(k) {
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      c[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
    }
    return c;
  }
  function impulse(sec, decay) {
    const sr = ctx.sampleRate, len = Math.floor(sr * sec);
    const b = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  function init() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: "interactive" });
    master = ctx.createGain();
    master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);

    out = ctx.createGain();
    const rev = ctx.createConvolver();
    rev.buffer = impulse(1.6, 3.2);
    const wet = ctx.createGain();
    wet.gain.value = 0.16;
    out.connect(master);
    out.connect(rev).connect(wet).connect(master);

    toneIn = ctx.createGain();
    cleanF = ctx.createBiquadFilter();
    cleanF.type = "lowpass";
    cleanF.Q.value = 0.5;
    const body = ctx.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = 180;
    body.gain.value = 3;
    body.Q.value = 1;
    cleanG = ctx.createGain();
    toneIn.connect(body).connect(cleanF).connect(cleanG).connect(out);

    const pre = ctx.createGain();
    pre.gain.value = 3.2;
    const sh = ctx.createWaveShaper();
    sh.curve = curve(28);
    sh.oversample = "4x";
    const cab = ctx.createBiquadFilter();
    cab.type = "lowpass";
    cab.frequency.value = 3400;
    cab.Q.value = 0.9;
    const cab2 = ctx.createBiquadFilter();
    cab2.type = "highpass";
    cab2.frequency.value = 90;
    driveG = ctx.createGain();
    toneIn.connect(pre).connect(sh).connect(cab).connect(cab2).connect(driveG).connect(out);

    metroG = ctx.createGain();
    metroG.gain.value = 0.6;
    metroG.connect(master);
    setTone(tone);
    return ctx;
  }

  function setTone(name) {
    tone = TONES[name] ? name : "steel";
    if (!ctx) return;
    const T = TONES[tone];
    cleanF.frequency.value = T.lp;
    cleanG.gain.value = T.drive ? 0 : 1;
    driveG.gain.value = T.drive ? 0.42 : 0;
  }
  function setVolume(v) {
    if (master) master.gain.value = GT.clamp(v, 0, 1.2);
  }
  function setMetroVolume(v) {
    if (metroG) metroG.gain.value = GT.clamp(v, 0, 1.2);
  }

  /* буфер струны: MIDI-нота + тембр */
  function buf(midi) {
    const key = tone + ":" + midi;
    if (cache.has(key)) return cache.get(key);
    const T = TONES[tone];
    const sr = ctx.sampleRate;
    const f = GT.th.freq(midi);
    const t60 = T.t * GT.clamp(5.6 - 1.55 * Math.log2(f / 82), 1.1, 5.6);
    const len = Math.floor(sr * Math.min(t60 * 0.85, 4.2));
    const P = sr / f, D = P - 0.5;
    const n0 = Math.max(2, Math.round(P));
    const y = new Float32Array(len);
    const ex = new Float32Array(n0);
    let lp = 0, mean = 0;
    for (let i = 0; i < n0; i++) {
      lp += T.b * (Math.random() * 2 - 1 - lp);
      ex[i] = lp;
      mean += lp;
    }
    mean /= n0;
    for (let i = 0; i < n0; i++) ex[i] -= mean;
    /* точка щипка: вычитание сдвинутой копии делает звук ближе к реальной струне */
    const pk = Math.max(1, Math.round(n0 * 0.13));
    for (let i = n0 - 1; i >= pk; i--) ex[i] = ex[i] - 0.5 * ex[i - pk];
    const rho = Math.pow(10, -3 / (f * t60));
    const at = (t) => {
      if (t < 0) return 0;
      const i = Math.floor(t), fr = t - i;
      return y[i] * (1 - fr) + (i + 1 < len ? y[i + 1] : 0) * fr;
    };
    let peak = 1e-6;
    for (let n = 0; n < len; n++) {
      let v = n < n0 ? ex[n] : 0;
      const t = n - D;
      if (t >= 1) v += rho * 0.5 * (at(t) + at(t - 1));
      y[n] = v;
      if (n < n0 * 6) peak = Math.max(peak, Math.abs(v));
    }
    const g = 0.55 / peak;
    const fade = Math.min(len, Math.floor(sr * 0.08));
    for (let n = 0; n < len; n++) {
      let a = g;
      if (n < 48) a *= n / 48;
      if (n > len - fade) a *= (len - n) / fade;
      y[n] *= a;
    }
    const b = ctx.createBuffer(1, len, sr);
    b.getChannelData(0).set(y);
    cache.set(key, b);
    return b;
  }

  let deadBuf = null, clickHi = null, clickLo = null;
  function noiseBuf(sec, f0) {
    const sr = ctx.sampleRate, len = Math.floor(sr * sec);
    const b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp += f0 * (Math.random() * 2 - 1 - lp);
      d[i] = lp * Math.pow(1 - i / len, 3) * 0.9;
    }
    return b;
  }
  function clickBuf(freq) {
    const sr = ctx.sampleRate, len = Math.floor(sr * 0.05);
    const b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.sin((2 * Math.PI * freq * i) / sr) * Math.exp(-i / (sr * 0.008)) * 0.8;
    return b;
  }

  function play(b, when, gain, dest) {
    const src = ctx.createBufferSource();
    src.buffer = b;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(dest || toneIn);
    src.start(Math.max(when, ctx.currentTime));
    src.stop(Math.max(when, ctx.currentTime) + b.duration + 0.05);
    const v = { src, g, when };
    active.add(v);
    src.onended = () => active.delete(v);
    return v;
  }

  /* нота на струне str (1–6): предыдущая нота на этой струне глушится */
  function pluck(midi, when, vel, str) {
    if (!ctx) return;
    const T = TONES[tone];
    const v = play(buf(midi), when, (vel == null ? 0.85 : vel) * T.g);
    if (str) {
      const p = voices[str];
      if (p && p.when < when && active.has(p)) {
        try {
          p.g.gain.setTargetAtTime(0, when, 0.012);
        } catch (e) {}
      }
      voices[str] = v;
    }
  }
  function dead(when, vel, str) {
    if (!ctx) return;
    deadBuf = deadBuf || noiseBuf(0.05, 0.35);
    play(deadBuf, when, (vel || 0.5) * 0.7);
    if (str && voices[str]) {
      try {
        voices[str].g.gain.setTargetAtTime(0, when, 0.008);
      } catch (e) {}
    }
  }
  function click(when, accent) {
    if (!ctx) return;
    clickHi = clickHi || clickBuf(1760);
    clickLo = clickLo || clickBuf(1180);
    play(accent ? clickHi : clickLo, when, accent ? 1 : 0.7, metroG);
  }
  function stopAll() {
    if (!ctx) return;
    const t = ctx.currentTime;
    active.forEach((v) => {
      try {
        v.g.gain.cancelScheduledValues(t);
        v.g.gain.setTargetAtTime(0, t, 0.015);
        v.src.stop(t + 0.12);
      } catch (e) {}
    });
    active.clear();
    for (const k in voices) delete voices[k];
  }
  /* прогрев кэша для набора нот (чтобы первое воспроизведение не подтормаживало). Ноты считаются порциями
   * не дольше ~6 мс между кадрами, в порядке появления в песне: раньше весь набор считался разом и на «пуск»
   * интерфейс замирал на 70–80 мс. Нота, до которой очередь не дошла, всё равно посчитается при первом звуке. */
  let warmQ = [], warmT = 0;
  function warm(midis) {
    if (!ctx) return;
    const t = tone;
    warmQ = midis.filter((m) => !cache.has(t + ":" + m));
    clearTimeout(warmT);
    const step = () => {
      const t0 = performance.now();
      while (warmQ.length && performance.now() - t0 < 6) buf(warmQ.shift());
      if (warmQ.length) warmT = setTimeout(step, 0);
    };
    warmT = setTimeout(step, 0);
  }

  GT.audio = {
    init, setTone, setVolume, setMetroVolume, pluck, dead, click, stopAll, warm,
    get ctx() { return ctx; },
    get tone() { return tone; },
    TONES,
  };
})(window.GT);
