'use strict';
/* ПИКСЕЛИЯ — звук: без постоянного фона (он давал шипение). Только короткие эффекты: нажатия, появление, взрыв, гром, всплеск, треск дерева и редкий треск большого огня */
const Snd = (function () {
  let ctx = null, master = null, fx = null, nb = null; const ch = {}; let on = true, ready = false;
  function init() {
    if (ctx || !on) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = .42; master.connect(ctx.destination);
      fx = ctx.createGain(); fx.gain.value = .55; fx.connect(master);   /* эффекты и джинглы тише музыки */
      nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ready = true;
    } catch (e) { ctx = null; }
  }
  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }
  /* телефон приостанавливает звук, когда сворачивают Telegram: любое касание и возврат на страницу его возобновляют (иначе музыка «пропадает») */
  if (typeof document !== 'undefined') { document.addEventListener('pointerdown', () => { if (ctx) resume(); }, true); document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx) resume(); }); }
  let lastCrackle = 0, lastSplash = 0;
  function update(a, weather) {   /* большой огонь изредка потрескивает; остального фона нет */
    if (!ready || !on) return;
    const now = performance.now();
    if (a.f > 14 && now - lastCrackle > 420 && Math.random() < .5) { lastCrackle = now; burst(1800 + Math.random() * 1400, 'bandpass', .05, .05 + Math.min(.07, a.f / 600), 900); }
  }
  function burst(freq, type, dur, vol, sweepTo) {
    if (!ready || !on) return;
    const s = ctx.createBufferSource(); s.buffer = nb; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, ctx.currentTime + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + dur);
    s.connect(f); f.connect(g); g.connect(fx); s.start(ctx.currentTime, Math.random()); s.stop(ctx.currentTime + dur + .05);
  }
  function tone(freq, dur, vol, type, to) {
    if (!ready || !on) return;
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq; if (to) o.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + dur);
    o.connect(g); g.connect(fx); o.start(); o.stop(ctx.currentTime + dur + .05);
  }
  /* мотивы событий (полутоны от основы): обычная новость — звон, драма — тихо вниз, радость — вверх; основа случайная, так что подряд не повторяются */
  const MEL = { note: [[0, 5], [0, 7], [0, 4, 7], [7, 0], [0, 12]], hmm: [[0, -5], [0, -3, -7], [3, 0, -4], [0, -2]], chime: [[0, 4, 7, 12], [0, 7, 12], [0, 2, 4, 7], [12, 7, 4, 12], [0, 5, 9, 12]] };
  const MWAVE = { note: 'sine', hmm: 'triangle', chime: 'sine' }, MBASE = { note: [698, 784, 880], hmm: [392, 440, 523], chime: [784, 880, 988] };
  let melLast = '';
  function melody(kind, v) {
    let m, b, key; do { m = MEL[kind][(Math.random() * MEL[kind].length) | 0]; b = MBASE[kind][(Math.random() * 3) | 0]; key = m + b; } while (key === melLast && MEL[kind].length > 1);
    melLast = key; const step = kind === 'chime' ? 85 : 120, vol = (kind === 'chime' ? .04 : .035) * v;
    m.forEach((st, i) => setTimeout(() => tone(b * Math.pow(2, st / 12), kind === 'hmm' ? .28 : .22, vol, MWAVE[kind]), i * step));
  }
  let lastBoom = 0; const lastBy = {};
  function sfx(name, v) {
    if (!ready || !on) return; v = v == null ? 1 : v;
    const now = performance.now();
    /* одинаковые короткие звуки не чаще раза в ~70 мс (crack — 50 мс): толпа в одной точке не даёт пулемётной очереди */
    { const gap = { tap: 70, pop: 70, crack: 50, whoosh: 120, zap: 80 }[name]; if (gap) { if (now - (lastBy[name] || 0) < gap) return; lastBy[name] = now; } }
    switch (name) {
      case 'boom': if (now - lastBoom < 90) return; lastBoom = now; burst(380, 'lowpass', .9, .7 * v, 60); tone(90, .6, .6 * v, 'sine', 38); break;
      case 'zap': burst(5000, 'highpass', .18, .5, 1200); burst(260, 'lowpass', 1.3, .5, 70); break;
      case 'hiss': if (now - lastSplash < 350) return; lastSplash = now; burst(1500, 'lowpass', .3, .14 * v, 500); break;   /* всплеск и пар: мягкий, не чаще раза в треть секунды */
      case 'crack': burst(6000, 'highpass', .08, .3); tone(2400, .06, .12, 'square', 900); break;
      case 'whoosh': burst(300, 'bandpass', 1.1, .28, 1800); break;
      case 'tap': tone(660, .05, .06, 'square', 880); break;
      case 'ok': tone(660, .08, .08, 'square'); setTimeout(() => tone(990, .12, .08, 'square'), 80); break;
      case 'nope': tone(180, .14, .08, 'square', 120); break;
      case 'pop': tone(520, .07, .07, 'triangle', 780); break;
      case 'engine': burst(160, 'lowpass', .5, .16 * v, 90); tone(55, .4, .07 * v, 'sawtooth', 48); break;   /* гул мотора */
      case 'sputter': [0, 110, 260, 330, 520].forEach((d) => setTimeout(() => burst(500, 'bandpass', .07, .2, 200), d)); break;   /* мотор чихает */
      case 'note': case 'hmm': case 'chime': melody(name, v); break;   /* звуки событий: каждый раз другой мотив и высота */
      case 'ufo': tone(420, .6, .05 * v, 'sine', 640); setTimeout(() => tone(640, .5, .04 * v, 'sine', 380), 300); break;
    }
  }
  /* джингл события (SFXA: joy, sad, alarm, news): раскодируется один раз; пока играет один — новый не перебивает */
  const jb = {}; let jEnd = 0;
  function jingle(kind) {
    if (!on || !ctx || typeof SFXA === 'undefined' || !SFXA[kind] || ctx.currentTime < jEnd) return;
    const play = (buf) => { if (ctx.currentTime < jEnd) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = .8; s.playbackRate.value = [1, .94, 1.06][(Math.random() * 3) | 0]; s.connect(g); g.connect(fx); s.start(); jEnd = ctx.currentTime + buf.duration / s.playbackRate.value; };
    if (jb[kind]) { play(jb[kind]); return; }
    jEnd = ctx.currentTime + .4;   /* пока раскодируется — другие ждут */
    fetch(SFXA[kind]).then((r) => r.arrayBuffer()).then((a) => new Promise((res, rej) => ctx.decodeAudioData(a, res, rej))).then((buf) => { jb[kind] = buf; jEnd = 0; play(buf); }).catch(() => { jEnd = 0; });
  }
  /* музыка: ночью (и днём, когда будут дневные треки) — случайный трек своей группы, плавно входит; кончился — через 8–20 с
     следующий; группа сменилась (рассвет) — текущий плавно гаснет за 4 с. Громкость музыки ниже джинглов */
  const mb = {}; let mGroup = null, mSrc = null, mGain = null, mNext = 0, mLast = null, mLoading = false;
  const MVOL = .5;
  function mStop(fade) {
    if (!mSrc) return; const L = mSrc, g = mGain, t = ctx.currentTime; mSrc = null; mGain = null;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade);
    for (const s of L) { try { s.stop(t + fade + .05); } catch (er) { /* уже остановлен или ещё не начался */ } }
  }
  /* куски трека с повтором (SFXL — точки повтора из build_pixelia_sfx.py): до конца куска, потом кусок ещё раз, пока трек
     не станет вдвое длиннее, потом концовка. Склейки мягкие: следующий кусок входит на XF раньше и с тем же смещением назад,
     так что в точке склейки обе части звучат с одного и того же места музыки */
  function mSegs(key, dur) {
    const L = typeof SFXL !== 'undefined' && SFXL[key];
    if (!L || !(L[1] > L[0] + 3 && L[1] < dur)) return [[0, dur]];
    const [ls, le] = L, out = [[0, le]]; let total = le;
    while (total + (le - ls) < dur * 2 - (dur - le)) { out.push([ls, le - ls]); total += le - ls; }
    out.push([ls, dur - ls]); return out;
  }
  function mPlay(key) {
    const go = (buf) => {
      if (mGroup === null || (mGroup !== 'any' && !key.replace(/^sh/, '').startsWith(mGroup))) return;   /* shday — бонусный дневной трек «Убежища» */
      const g = ctx.createGain(), t0 = ctx.currentTime + .05, XF = .06, segs = mSegs(key, buf.duration), list = [];
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(MVOL, t0 + 3); g.connect(master);
      let tEnd = t0, s = null;
      segs.forEach(([off, len], k) => {
        const first = k === 0, last = k === segs.length - 1, st = first ? t0 : tEnd - XF, so = first ? off : Math.max(0, off - XF), sl = first ? len : len + XF;
        s = ctx.createBufferSource(); const sg = ctx.createGain(); s.buffer = buf; s.connect(sg); sg.connect(g);
        sg.gain.setValueAtTime(first ? 1 : 0, st); if (!first) sg.gain.linearRampToValueAtTime(1, st + XF);
        if (!last) { sg.gain.setValueAtTime(1, st + sl - XF); sg.gain.linearRampToValueAtTime(0, st + sl); }
        s.start(st, so, sl); list.push(s); tEnd = st + sl;
      });
      mSrc = list; mGain = g; mLast = key;
      s.onended = () => { if (mSrc === list) { mSrc = null; mGain = null; mNext = performance.now() + (mGroup === 'day' ? 6000 + Math.random() * 8000 : 4000 + Math.random() * 6000); } };   /* короткая пауза между треками */
    };
    if (mb[key]) { go(mb[key]); return; }
    mLoading = performance.now();   /* зависшая загрузка сбрасывается через 10 с */
    fetch(SFXA[key]).then((r) => r.arrayBuffer()).then((a) => new Promise((res, rej) => ctx.decodeAudioData(a, res, rej))).then((buf) => { mb[key] = buf; mLoading = false; go(buf); }).catch(() => { mLoading = false; });
  }
  function music(group) {
    if (!ctx || !ready || typeof SFXA === 'undefined') return;
    if (!on) group = null;
    if (group && typeof Shelter !== 'undefined' && Shelter.on) group = 'day';   /* в «Убежище» ночных треков нет: под землёй всегда свои, дневные */
    if (group !== mGroup) { mGroup = group; mStop(4); mNext = performance.now() + (group === 'day' ? 3000 : 2000); }   /* рассвет: ночная гаснет, дневная входит чуть погодя */
    if (mLoading && performance.now() - mLoading > 10000) mLoading = false;
    if (!group || mSrc || mLoading || performance.now() < mNext) return;
    const L = Object.keys(SFXA).filter((k) => ((group === 'any' ? /^(day|night)/.test(k) : k.startsWith(group)) || (group === 'day' && k.startsWith('shday') && typeof Shelter !== 'undefined' && Shelter.on)) && /\d$/.test(k));   /* в «Убежище» днём к обычным трекам добавляется свой */ if (!L.length) return;
    const pick = L.length > 1 ? L.filter((k) => k !== mLast) : L;
    mPlay(pick[(Math.random() * pick.length) | 0]);
  }
  return { init, resume, update, sfx, jingle, music, get track() { return mSrc ? mLast : null; }, get trackLen() { return mSrc && mb[mLast] ? mSegs(mLast, mb[mLast].duration).reduce((a, q) => a + q[1], 0) : 0; }, set on(v) { on = !!v; }, get on() { return on; } };
})();
