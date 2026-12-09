'use strict';
/* ПИКСЕЛИЯ — сохранение всей игры (слоты).
   snapshot() собирает мир целиком: клетки (Sim.pack), время и погоду, всех людей (живых, умерших для родословной, экипаж в полёте),
   костры, могилы, общества и летопись, дома (с выбитыми кусками), шахты, причалы, огороды, кампанию, летательные аппараты.
   Строка для слота: JSON → gzip (CompressionStream) → base64 с меткой «PXG1:» (без gzip — «PXJ1:»).
   restore() возвращает всё назад; если мир другого размера (другой экран), клетки пересэмплируются, остальное масштабируется.
   Текущие дела людей не сохраняются: после загрузки каждый выбирает новое (кто спал — ляжет снова).
   Слот 1 в каждом режиме — автосохранение последней игры (ui.js: autoSlot), слоты 2 и 3 — ручные.
   Слоты: в магазине — облако (сообщения маркету {coopix:"slots"}; по три слота в режиме, все
   бесплатные); вне магазина — память браузера, все слоты открыты. */
const SaveKit = (function () {
  const V = 1, MODES = ['camp', 'free', 'shel'], MAXN = 3;   /* shel — «Убежище» (режим выживания) */
  /* поля человека, где лежат ссылки на объекты или текущее дело — не сохраняются */
  const PDROP = new Set(['flj', 'fin', 'fl', 'site', 'sh', 'nav', 'goal', 'fight', 'trick', 'rps', 'greet', 'emo', 'job', 'bc', 'gaze', 'gazeX', 'carry', 'carriedBy', 'heldBy', 'rideOn', 'kidId',
    'hugWith', 'chatWith', 'lover', 'grave', 'bt', 'bird', 'tellTo', 'pid', 'gf', 'aimAt', 'badGraves', 'hitBy', 'ry', 'hold', 'tgt', 'foe']);
  const RESET = { task: null, tt: 0, phase: null, room: null, act: null, at: 0, idle: 0, walk: false, sleep: 0, vy: 0, fy: 0, kx: 0, stun: 0, fear: 0, cheerT: 0, waveT: 0, doorT: 0, dur: 0, done: false, hurt: 0, para: 0, gaze: 0, hugT: 0, sitT: 0, restSit: false, dockSit: false, hurry: false, flEnd: 0, noDebris: 0 };
  const isImg = (v) => (typeof HTMLCanvasElement !== 'undefined' && v instanceof HTMLCanvasElement) || (typeof HTMLImageElement !== 'undefined' && v instanceof HTMLImageElement);
  /* копия данных: без функций, картинок, типизированных массивов, ключей на «_»; чужие объекты (люди, дома, корабли) и циклы — выкидываются */
  function plain(v, foreign, path) {
    if (v === null || typeof v !== 'object') return typeof v === 'function' || typeof v === 'symbol' || v === undefined ? undefined : (typeof v === 'number' && !isFinite(v) ? 0 : v);
    if (isImg(v) || ArrayBuffer.isView(v) || v instanceof Map || v instanceof Set || (foreign && foreign.has(v)) || path.indexOf(v) >= 0) return undefined;
    path.push(v); let out;
    if (Array.isArray(v)) { out = []; for (const x of v) { const y = plain(x, foreign, path); out.push(y === undefined ? null : y); } }
    else { out = {}; for (const k in v) { if (k.charCodeAt(0) === 95) continue; const y = plain(v[k], foreign, path); if (y !== undefined) out[k] = y; } }
    path.pop(); return out;
  }
  const mode = () => (typeof Shelter !== 'undefined' && Shelter.on) ? 'shel' : (typeof Era !== 'undefined' && Era.on) ? 'camp' : 'free';

  function snapshot() {
    if (Sim.settleChunks) Sim.settleChunks();   /* глыбы в полёте ложатся, чтобы не пропасть из сохранения */
    const S = Sim, L = Life.exportState(), all = new Set(L.reg);
    for (const e of S.ents) all.add(e);
    for (const c of Flight.crafts) for (const e of c.crew) all.add(e);
    if (typeof World !== 'undefined') for (const x of World.st.exps) for (const e of x.on) all.add(e);
    const foreign = new Set([...all, ...Houses.list, ...Flight.crafts, ...Town.socs, ...Flight.guests]), foreignT = new Set([...all, ...Houses.list, ...Flight.crafts]);
    const people = [];
    for (const p of all) { if (p.id == null) continue; const o = {}; for (const k in p) { if (k.charCodeAt(0) === 95 || PDROP.has(k)) continue; const y = plain(p[k], foreign, [p]); if (y !== undefined) o[k] = y; } people.push(o); }
    const live = S.ents.filter((e) => !e.dying && !e.z && e.name).length;
    return {
      v: V, mode: mode(), W: S.W, H: S.H, frame: S.frame, frame0: S.frame0 | 0, real: !!S.realism, weather: S.weather | 0, wind: S.wind | 0, day: Sky.day, time: Sky.time,
      sim: S.pack(), ents: S.ents.filter((e) => e.id != null && !e.barbDead).map((e) => e.id), people, life: { nextId: L.nextId },
      camps: plain(S.camps, null, []), homes: plain(S.homes, null, []), graves: plain(S.graves, null, []),
      town: plain(Town.exportState(), foreignT, []), houses: plain(Houses.exportState(), null, []), works: plain(Works.exportState(), null, []),
      era: plain(Era.exportState(), null, []), flight: plain(Flight.exportState(), null, []), world: typeof World !== 'undefined' ? plain(World.exportState(), null, []) : null, fauna: typeof Fauna !== 'undefined' ? Fauna.exportState() : null, live,
      shelter: typeof Shelter !== 'undefined' && Shelter.on ? Shelter.exportState() : null
    };
  }
  function restore(d) {
    if (!d || d.v !== V || !d.sim) throw new Error('bad_save');
    const S = Sim;
    if (typeof Arms !== 'undefined') Arms.list.length = 0;
    Flight.clear(); Town.clear(); Houses.clear(); Works.clear(); if (typeof World !== 'undefined') World.clear(); if (typeof Era !== 'undefined') Era.stop();
    S.unpack(d.sim, d.shelter ? d.W : S.W, d.shelter ? d.H : S.H);   /* клетки; заодно очищает людей, костры, могилы. «Убежище» построено по клеткам — его размер не меняем */
    const kx = S.W / (d.W || S.W), ky = S.H / (d.H || S.H), sx = (v) => v * kx, sy = (v) => Math.round(v * ky);
    S.frame = d.frame | 0; S.frame0 = d.frame0 != null ? d.frame0 | 0 : (typeof Era !== 'undefined' && d.era && d.era.t0 != null ? d.era.t0 | 0 : 0); S.realism = !!d.real; S.weather = d.weather | 0; S.wind = d.wind | 0;
    if (typeof Sky !== 'undefined' && Sky.set) Sky.set({ day: d.day | 0, time: +d.time || .3 });
    const people = d.people || [], byId = new Map();
    for (const p of people) {
      byId.set(p.id, p);
      if (typeof p.x === 'number') p.x = sx(p.x); if (typeof p.y === 'number') p.y = sy(p.y);
      Object.assign(p, RESET); p.goal = null; p.nav = null;
      if (!p.rel || typeof p.rel !== 'object') p.rel = {};
    }
    Life.importState(d.life || {}, people);
    for (const id of d.ents || []) { const e = byId.get(id); if (e && !e.away) S.ents.push(e); }
    for (const [k, fs] of [['camps', ['x', 'y']], ['homes', ['x', 'y', 'rx', 'ry']], ['graves', ['x', 'y']]]) for (const o of d[k] || []) { if (!o) continue; for (const f of fs) if (typeof o[f] === 'number') o[f] = f === 'x' || f === 'rx' ? Math.round(o[f] * kx) : Math.round(o[f] * ky); S[k].push(o); }
    Town.importState(d.town || {});
    Houses.importState(d.houses || {}); if (kx !== 1 || ky !== 1) Houses.rescale(kx, ky);
    Works.importState(d.works || {});
    if (typeof Era !== 'undefined' && d.era) Era.importState(d.era);
    Flight.importState(d.flight || {}, (id) => byId.get(id) || null); if (kx !== 1 || ky !== 1) Flight.rescale(kx, ky);
    if (typeof World !== 'undefined') World.importState(d.world || null, (id) => byId.get(id) || null);   /* старые сохранения — без походов */
    if (typeof Fauna !== 'undefined') Fauna.importState(d.fauna || null, kx, ky);   /* старые сохранения — без зверей */
    return d;
  }

  /* ---------- строка ↔ сохранение ---------- */
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
  const unb64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  async function pipe(u8, Stream) { const r = new Blob([u8]).stream().pipeThrough(new Stream('gzip')); return new Uint8Array(await new Response(r).arrayBuffer()); }
  async function encode(obj) {
    const u = new TextEncoder().encode(JSON.stringify(obj));
    if (typeof CompressionStream !== 'undefined') { try { return 'PXG1:' + b64(await pipe(u, CompressionStream)); } catch (e) { /* без сжатия */ } }
    return 'PXJ1:' + b64(u);
  }
  async function decode(str) {
    const s = String(str || '');
    if (s.startsWith('PXG1:')) { if (typeof DecompressionStream === 'undefined') throw new Error('no_gzip'); return JSON.parse(new TextDecoder().decode(await pipe(unb64(s.slice(5)), DecompressionStream))); }
    if (s.startsWith('PXJ1:')) return JSON.parse(new TextDecoder().decode(unb64(s.slice(5))));
    throw new Error('bad_save');
  }

  /* ---------- слоты: облако магазина или память браузера ---------- */
  const cloud = typeof window !== 'undefined' && typeof window.__CPX_SAVE !== 'undefined' && window.parent && window.parent !== window;
  const waits = new Map(); let rid = 0, buyWait = null;
  if (cloud) addEventListener('message', (ev) => {
    const d = ev.data; if (!d || ev.source !== window.parent) return;
    if (d.coopix === 'slots' && waits.has(d.rid)) { const f = waits.get(d.rid); waits.delete(d.rid); f(d); }
    if (d.coopix === 'items' && buyWait) { const f = buyWait; if (d.bought || d.fail) { buyWait = null; f(d); } }
  });
  function ask(op, o) {
    return new Promise((res) => {
      const id = 'p' + (++rid); waits.set(id, res);
      try { window.parent.postMessage(Object.assign({ coopix: 'slots', op, rid: id }, o || {}), '*'); } catch (e) { waits.delete(id); res({ ok: false, err: 'post' }); return; }
      setTimeout(() => { if (waits.has(id)) { waits.delete(id); res({ ok: false, err: 'timeout' }); } }, op === 'put' || op === 'get' ? 45000 : 20000);
    });
  }
  const LK = 'pixelia.slot.', ls = { get(k) { try { return localStorage.getItem(LK + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(LK + k, v); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(LK + k); } catch (e) { /* нет памяти */ } } };
  function localIndex() { try { return JSON.parse(ls.get('index') || '{}') || {}; } catch (e) { return {}; } }
  /* список: [{slot, mode, n, open, item, name, info, at, thumb}] */
  async function list() {
    if (cloud) { const r = await ask('list'); if (!r.ok) throw new Error(r.err || 'err'); return r.slots || []; }
    const idx = localIndex(), out = [];
    for (const m of MODES) for (let n = 1; n <= MAXN; n++) { const s = m + n, x = idx[s]; out.push(Object.assign({ slot: s, mode: m, n, open: true, item: null }, x || {})); }
    return out;
  }
  async function put(slot, meta) {
    const data = await encode(snapshot());
    if (cloud) { const r = await ask('put', { slot, data, name: meta.name, info: meta.info, thumb: meta.thumb }); if (!r.ok) throw new Error(r.err || 'err'); return r.meta; }
    if (!ls.set(slot, data)) throw new Error('no_space');
    const idx = localIndex(); idx[slot] = { name: meta.name, info: meta.info, thumb: meta.thumb, at: Date.now(), size: data.length };
    if (!ls.set('index', JSON.stringify(idx))) { ls.del(slot); throw new Error('no_space'); }
    return idx[slot];
  }
  async function get(slot) {
    let data;
    if (cloud) { const r = await ask('get', { slot }); if (!r.ok) throw new Error(r.err || 'err'); data = r.data; }
    else data = ls.get(slot);
    if (!data) throw new Error('empty');
    return decode(data);
  }
  /* перенос сохранения из слота в слот как есть (без распаковки): старое ручное сохранение из слота 1 уезжает в свободный, слот 1 — под автосохранение */
  async function copy(from, to, meta) {
    if (cloud) { const r = await ask('get', { slot: from }); if (!r.ok || !r.data) throw new Error(r.err || 'empty'); const w = await ask('put', { slot: to, data: r.data, name: meta.name, info: meta.info, thumb: meta.thumb }); if (!w.ok) throw new Error(w.err || 'err'); return; }
    const d = ls.get(from); if (!d) throw new Error('empty'); if (!ls.set(to, d)) throw new Error('no_space');
    const idx = localIndex(); idx[to] = Object.assign({}, idx[from]); ls.set('index', JSON.stringify(idx));
  }
  async function del(slot) {
    if (cloud) { const r = await ask('del', { slot }); if (!r.ok) throw new Error(r.err || 'err'); return; }
    ls.del(slot); const idx = localIndex(); delete idx[slot]; ls.set('index', JSON.stringify(idx));
  }
  /* купить слот (только в магазине): счёт в звёздах Telegram; ответ — когда маркет пришлёт список купленного */
  /* «Убежище»: одно своё сохранение в памяти браузера, отдельно от слотов */
  async function keepShelter() { const s = await encode(snapshot()); if (!ls.set('shelter', s)) throw new Error('no_space'); ls.set('shelter.meta', JSON.stringify({ year: Math.floor(Shelter.year()), at: Date.now() })); }
  function shelterMeta() { try { return JSON.parse(ls.get('shelter.meta') || 'null'); } catch (e) { return null; } }
  async function loadShelter() { const s = ls.get('shelter'); if (!s) throw new Error('empty'); return decode(s); }
  function dropShelter() { ls.del('shelter'); ls.del('shelter.meta'); }
  function buy(item, label) {
    return new Promise((res) => {
      if (!cloud) { res({ ok: false, err: 'offline' }); return; }
      buyWait = (d) => res(d.fail ? { ok: false, err: d.fail } : { ok: true, list: d.list || [] });
      try { window.parent.postMessage({ coopix: 'buy', item, name: label || 'Слот сохранения' }, '*'); } catch (e) { buyWait = null; res({ ok: false, err: 'post' }); }
      setTimeout(() => { if (buyWait) { buyWait = null; res({ ok: false, err: 'timeout' }); } }, 180000);
    });
  }
  return { AUTO: 'Автосохранение', keepShelter, shelterMeta, loadShelter, dropShelter, snapshot, restore, encode, decode, list, put, get, copy, del, buy, mode, cloud, MODES, MAXN, PRICE: 10 };
})();
