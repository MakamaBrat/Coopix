'use strict';
/* ПИКСЕЛИЯ — животные (fauna.js).
   15 зверей с присланного листа (art/animals → faunaassets.js: FAUNA_IMG, FAUNA_RECT). Рисунок у каждого один, кадры
   анимации собираются из него при загрузке (frames):
     шаг — лапы слева и справа по очереди приподнимаются на пиксель, между ними тело чуть вытягивается (покачивание);
     вразвалку (пингвин) — верх тела качается влево-вправо; дыхание — то же вытягивание, редко;
     моргание — тёмные точки-глаза в верхней части закрываются цветом века; сидит и спит — тело ниже на ряд;
     прыжок (лягушка, кролик) — присел перед толчком, вытянулся в воздухе; полёт — лапы поджаты, взмахи вверх-вниз;
     мёртвый — лежит на боку, выцветший (тела остаются).
   Поведение (step): ходят, сидят, смотрят по сторонам, клюют, спят ночью (сова — днём), летают и садятся, прыгают,
   плавают (лягушка, черепаха, пингвин, медведь — по поверхности; остальные барахтаются и могут утонуть), бегут от огня и
   взрывов, гибнут от огня, лавы, кислоты, молнии, падения с большой высоты и от завала. Пёс иногда ходит за человеком.
   Клетка мира — 2 точки слоя людей; 1 точка рисунка = 1 точка слоя (кошка ростом 5 клеток), крупные звери — вдвое. */
const Fauna = (function () {
  let S = null, nextId = 1, img = null, ready = false;
  const list = [], FR = {}, FRB = {}, ICON = {}, low = {};
  /* mv: walk — ходит, hop — прыгает, fly — летает. sp — скорость (клеток за кадр), sc — масштаб рисунка,
     face — куда смотрит рисунок (-1 — влево), swim — плавает, night — ночной (сова), peck — клюёт, waddle — вразвалку */
  const KINDS = {
    cat: { n: 'Кошка', va: 'кошку', h: 'Гуляет, сидит и умывается. Воды боится.', mv: 'walk', sp: .2, sc: 1, dry: true, fd: 7 },
    dog: { n: 'Пёс', va: 'пса', h: 'Бегает и ходит за людьми.', mv: 'walk', sp: .3, sc: 1, follow: true },
    fox: { n: 'Лиса', va: 'лису', h: 'Быстрая и осторожная.', mv: 'walk', sp: .32, sc: 1, fd: 16, meat: 3 },
    frog: { n: 'Лягушка', va: 'лягушку', h: 'Прыгает и плавает.', mv: 'hop', sp: .5, sc: 1, swim: true, fd: 8, meat: 1 },
    panda: { n: 'Панда', va: 'панду', h: 'Неспешная, много сидит.', mv: 'walk', sp: .11, sc: 2, lazy: true , meat: 6 },
    turtle: { n: 'Черепаха', va: 'черепаху', h: 'Медленная, хорошо плавает.', mv: 'walk', sp: .05, sc: 1, face: -1, swim: true, fd: 6, hide: true, meat: 4 },
    rabbit: { n: 'Кролик', va: 'кролика', h: 'Прыгает, пугливый.', mv: 'hop', sp: .6, sc: 1, shy: true, fd: 22, meat: 3 },
    chick: { n: 'Цыплёнок', va: 'цыплёнка', h: 'Семенит и клюёт.', mv: 'walk', sp: .16, sc: 1, face: -1, peck: true, fd: 6, meat: 2 },
    lion: { n: 'Лев', va: 'льва', h: 'Царь зверей: гуляет и подолгу лежит.', mv: 'walk', sp: .24, sc: 2, lazy: true, meat: 10, beast: { hp: 100, bite: 20, n: 'лев' } },
    bear: { n: 'Медведь', va: 'медведя', h: 'Большой и сильный, плавает.', mv: 'walk', sp: .16, sc: 2, swim: true, meat: 12, beast: { hp: 120, bite: 24, n: 'медведь' } },
    penguin: { n: 'Пингвин', va: 'пингвина', h: 'Ходит вразвалку и отлично плавает.', mv: 'walk', sp: .09, sc: 1, swim: true, waddle: true, fd: 5 , meat: 3 },
    elephant: { n: 'Слон', va: 'слона', h: 'Огромный и спокойный.', mv: 'walk', sp: .12, sc: 2, hp: 150 , meat: 20 },
  };
  const MAX = 150, MAX_DEAD = 60, DAY = 14400;   /* DAY — кадров в игровых сутках (примерно) */
  /* fd — с какого расстояния зверь замечает человека и убегает (подкрадывающийся охотник — вдвое ближе), hide — прячется на месте;
     meat — сколько еды даёт туша; beast — хищник: здоровье и укус */
  const rf = Math.random, sgn = (v) => v > 0 ? 1 : v < 0 ? -1 : 0;

  /* ---------- кадры из рисунка ---------- */
  /* рисунок — массив строк из [r,g,b] или null; кадры одной высоты h+1 (сверху ряд запаса), выровнены по низу */
  function grid(k) {
    const [sx, sy, w, h] = FAUNA_RECT[k], c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.drawImage(img, sx, sy, w, h, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, g = [];
    for (let j = 0; j < h; j++) { const r = []; for (let i = 0; i < w; i++) { const o = (j * w + i) * 4; r.push(d[o + 3] > 100 ? [d[o], d[o + 1], d[o + 2]] : null); } g.push(r); }
    return g;
  }
  const cp = (g) => g.map((r) => r.map((p) => p && p.slice()));
  const lum = (p) => p ? p[0] * .3 + p[1] * .59 + p[2] * .11 : 999;
  function pad(g, H) { const w = g[0].length, out = []; for (let k = g.length; k < H; k++) out.push(new Array(w).fill(null)); return out.concat(g); }
  function toCanvas(g) { const h = g.length, w = g[0].length, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = g[j][i]; if (!p) continue; const o = (j * w + i) * 4; d.data[o] = p[0]; d.data[o + 1] = p[1]; d.data[o + 2] = p[2]; d.data[o + 3] = 255; }
    x.putImageData(d, 0, 0); return c; }
  /* глаза: маленькие (1–2 точки) тёмные пятна в верхних 60% — у панды тёмные круги большие, их не трогаем */
  function eyes(g) {
    const h = g.length, w = g[0].length, dark = (i, j) => j >= 0 && i >= 0 && j < h && i < w && lum(g[j][i]) < 80, out = [];
    for (let j = 0; j < Math.ceil(h * .6); j++) for (let i = 0; i < w; i++) {
      if (!dark(i, j)) continue; let n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (dark(i + a, j + b)) n++;
      if (n <= 1) out.push([i, j]);
    }
    return out;
  }
  function blink(g, E) { const o = cp(g); for (const [i, j] of E) { const up = j > 0 && g[j - 1][i] && lum(g[j - 1][i]) >= 80 ? g[j - 1][i] : (g[j][i - 1] && lum(g[j][i - 1]) >= 80 ? g[j][i - 1] : g[j][i + 1]); if (up) o[j][i] = up.slice(); } return o; }
  /* вытянуть на ряд (повторить ряд r) / сжать на ряд (убрать ряд r) */
  const stretch = (g, r) => g.slice(0, r + 1).concat([g[r].map((p) => p && p.slice())], g.slice(r + 1));
  const squash = (g, r) => g.slice(0, r).concat(g.slice(r + 1));
  /* приподнять лапы одной половины (side -1 — левой) на точку */
  function paw(g, side, fr) {
    const o = cp(g), h = g.length, w = g[0].length, mid = w / 2;
    for (let i = 0; i < w; i++) { if (side < 0 ? i >= mid : i < mid) continue;
      for (let j = h - fr; j < h; j++) if (g[j][i]) o[j - 1][i] = g[j][i].slice(); o[h - 1][i] = null; }
    return o;
  }
  /* сдвинуть верх тела (до ряда r) на d точек вбок — покачивание вразвалку */
  function sway(g, r, d) { const o = cp(g), w = g[0].length; for (let j = 0; j < r; j++) for (let i = 0; i < w; i++) { const s = i - d; o[j][i] = s >= 0 && s < w && g[j][s] ? g[j][s].slice() : null; } return o; }
  const noFeet = (g) => [new Array(g[0].length).fill(null)].concat(g.slice(0, -1));   /* лапы поджаты: нижний ряд убран, рисунок поднят */
  function deadOf(g) {   /* лежит на боку: поворот на 90°, выцветший */
    const h = g.length, w = g[0].length, o = [];
    for (let i = 0; i < w; i++) { const r = []; for (let j = h - 1; j >= 0; j--) { const p = g[j][i]; if (!p) { r.push(null); continue; } const m = (p[0] + p[1] + p[2]) / 3; r.push([p[0] * .55 + m * .25, p[1] * .55 + m * .25, p[2] * .55 + m * .25].map(Math.round)); } o.push(r); }
    return o;
  }
  /* уменьшить рисунок (детёныш мелкого зверя): ближайшая точка, ~2/3 размера */
  function shrink(g, f) { const h = g.length, w = g[0].length, H2 = Math.max(4, Math.round(h * f)), W2 = Math.max(4, Math.round(w * f)), o = [];
    for (let j = 0; j < H2; j++) { const row = []; for (let i = 0; i < W2; i++) { const p = g[Math.min(h - 1, Math.floor((j + .5) / f))][Math.min(w - 1, Math.floor((i + .5) / f))]; row.push(p && p.slice()); } o.push(row); }
    return o; }
  /* раскрытые крылья по бокам (летит): ph -1 — взмах вверх, 0 — в стороны, 1 — вниз. Цвет — бок самой птицы, кончики темнее.
     Рисунок шире на размах и выше на подъём крыла; тело — внизу по центру (выравнивание по низу, как у остальных кадров) */
  function wings(g, ph) {
    const h = g.length, w = g[0].length, L = Math.max(4, Math.round(w * .7)), U = Math.ceil(L * .9) + 2, s = Math.floor(h * .3);
    const side = (j) => { for (let i = 0; i < w; i++) if (g[j][i]) return g[j][i]; return [120, 90, 60]; };
    const c0 = side(Math.min(h - 1, s + 2)), dk = (p, k) => p.map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
    const o = []; for (let j = 0; j < h + U; j++) o.push(new Array(w + 2 * L).fill(null));
    for (let k = 1; k <= L; k++) {   /* крыло: у плеча толщиной 4, к кончику 1; верхний край светлее, снизу — тёмная бахрома перьев */
      const f = (k - 1) / Math.max(1, L - 1), th = Math.max(1, Math.round(4 - 3 * f)), dy = ph < 0 ? -Math.round(k * .7) : ph > 0 ? Math.round(k * .6) : Math.round(f * f * 1.5);
      const y0 = U + s + dy;
      for (let t = 0; t < th; t++) { const yy = y0 + t; if (yy < 0 || yy >= h + U) continue;
        const col = t === 0 ? dk(c0, 1.12) : t === th - 1 && th > 1 ? dk(c0, k % 2 ? .62 : .78) : k > L - 2 ? dk(c0, .8) : c0;
        o[yy][L - k] = col.slice(); o[yy][L + w - 1 + k] = col.slice(); }
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (g[j][i]) o[j + U][i + L] = g[j][i].slice();   /* тело поверх корней крыльев */
    return o;
  }
  function frames(k, g0) {
    const K = KINDS[k], h = g0.length, H = h + 2, fr = h >= 8 ? 2 : 1, E = eyes(g0), mid = Math.floor(h * .45);
    const P = (g) => toCanvas(pad(g, H)), f = {};
    f.idle = P(g0); f.blink = P(blink(g0, E)); f.breath = P(stretch(g0, mid));
    f.sit = P(squash(g0, mid)); f.sleep = P(blink(squash(g0, mid), E.map(([i, j]) => [i, j > mid ? j - 1 : j])));
    if (K.waddle) f.walk = [P(sway(g0, mid, 1)), f.idle, P(sway(g0, mid, -1)), f.idle];
    else { const b = stretch(g0, mid); f.walk = [P(paw(g0, -1, fr)), P(b), P(paw(g0, 1, fr)), P(b)]; }
    f.crouch = f.sit; f.air = P(noFeet(stretch(g0, mid)));
    f.fly = K.mv === 'fly' ? [-1, 0, 1, 0].map((ph) => toCanvas(wings(noFeet(g0), ph)))   /* птицы — машут крыльями */
      : [P(noFeet(stretch(g0, Math.floor(h * .35)))), P(noFeet(g0)), P(noFeet(squash(g0, Math.floor(h * .35)))), P(noFeet(g0))];
    f.peck = P(squash(squash(g0, mid), Math.max(1, mid - 2)));
    f.dead = toCanvas(pad(deadOf(g0), Math.max(H, g0[0].length + 1)));
    f.w = g0[0].length; f.H = H; f.h = h;
    return f;
  }
  function init() {
    if (img || typeof FAUNA_IMG === 'undefined') return;
    img = new Image(); img.onload = () => { for (const k in KINDS) { const g = grid(k); FR[k] = frames(k, g); FRB[k] = KINDS[k].sc > 1 ? FR[k] : frames(k, shrink(g, .65)); } ready = true; }; img.src = FAUNA_IMG;
  }
  /* значок для окна выбора: обычный рисунок, крупно */
  function icon(k) {
    if (ICON[k]) return ICON[k]; if (!ready || !FR[k]) return '';
    const f = FR[k], s = 4, c = document.createElement('canvas'); c.width = (f.w + 2) * s; c.height = f.H * s; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(f.idle, s, 0, f.w * s, f.H * s); return (ICON[k] = c.toDataURL());
  }

  /* ---------- мир вокруг ---------- */
  const typ = (x, y) => (x < 1 || x >= S.W - 1 || y < 1 || y >= S.H - 1) ? E.WALL : S.A.type[y * S.W + x];
  /* твёрдое для тела: листва и стволы деревьев не мешают (звери проходят перед деревом) */
  function hard(x, y) { const t = typ(x, y); if (t === E.AIR || t === E.LEAF) return false; if (t === E.WOOD && S.A.aux[y * S.W + x] !== 0) return false; return KIND[t] === K.SOLID || KIND[t] === K.POWDER; }
  /* на что можно встать: твёрдое, а птицам ещё листва и ветки */
  const floor = (a, x, y) => hard(x, y) || (KINDS[a.k].mv === 'fly' && (typ(x, y) === E.LEAF || (typ(x, y) === E.WOOD)));
  const liquid = (x, y) => { const t = typ(x, y); return t !== E.WALL && KIND[t] === K.LIQUID; };
  const setOf = (a) => a.baby ? FRB[a.k] : FR[a.k], scl = (a) => a.baby && KINDS[a.k].sc > 1 ? 1 : KINDS[a.k].sc;   /* детёныш крупного — обычный рисунок в одинарном размере */
  const dims = (a) => { const f = setOf(a), sc = scl(a); return f ? { bh: Math.ceil(f.h * sc / 2), bw: Math.max(2, Math.ceil(f.w * sc / 2)) } : { bh: 5, bw: 4 }; };
  function bodyFree(a, x, y) { const { bh } = dims(a); const cx = Math.floor(x); for (let k = 0; k < bh; k++) if (hard(cx, y - k)) return false; return true; }
  function grounded(a) { const { bw } = dims(a), y = Math.round(a.y) + 1, x = a.x; return floor(a, Math.floor(x), y) || floor(a, Math.floor(x - bw / 2), y) || floor(a, Math.floor(x + bw / 2), y); }   /* опора — под любым краем тела, как и шаг на ступеньку (передним краем): иначе на ступеньке зверь подскакивает и падает назад каждый кадр */
  const night = () => { const t = typeof Sky !== 'undefined' ? Sky.time : .4; return t > .85 || t < .2; };
  function danger(a, R) {   /* огонь или лава рядом: куда бежать (знак), иначе 0 */
    const cx = Math.floor(a.x), cy = Math.round(a.y); let sx = 0;
    for (let dy = -R; dy <= 4; dy += 2) for (let dx = -R; dx <= R; dx += 2) { const t = typ(cx + dx, cy + dy); if (t === E.FIRE || t === E.LAVA) sx += dx === 0 ? (rf() < .5 ? 1 : -1) : -sgn(dx); }
    return sgn(sx);
  }
  /* в какую сторону ближе берег от (x, ряд воды y) */
  function shore(x, y) { for (let d = 1; d < 120; d++) { if (!liquid(x + d, y)) return 1; if (!liquid(x - d, y)) return -1; } return rf() < .5 ? -1 : 1; }
  function surfaceAbove(x, y) { let yy = y; while (yy > 2 && liquid(x, yy - 1)) yy--; return yy; }   /* верхняя клетка воды над (x, y) */

  /* ---------- жизнь ---------- */
  function spawn(k, x, y, opt) {
    if (!KINDS[k]) return null; S = S || Sim;
    if (list.filter((a) => !a.dead).length >= MAX) return null;
    const a = { id: nextId++, k, x: x + .5, y: Math.round(y), vx: 0, vy: 0, dir: rf() < .5 ? -1 : 1, st: 'idle', t: 30 + (rf() * 60 | 0), fall: 0, ft: 0, sub: 0, bur: 0, drown: 0, flee: 0, land: 0, crouch: 0, soft: 1, seed: (rf() * 1000) | 0, dead: false, born: S ? S.frame : 0 };
    if (opt) Object.assign(a, opt);
    a.hp = hpOf(a); if (KINDS[k].beast) { a.hmax = DAY * (1 + rf() * .5); a.hunger = rf() * DAY * .5; }
    /* в толще — поднимаем до свободного места */
    for (let n = 0; n < 40 && S && hard(Math.floor(a.x), a.y); n++) a.y--;
    if (KINDS[k].mv === 'fly' && S && !grounded(a)) { a.st = 'fly'; pickSky(a); }
    list.push(a); return a;
  }
  /* где сесть: ближайшая суша (или ветка) не под водой, в пределах 80 клеток */
  function landSpot(a) {
    for (let d = 0; d < 80; d += 3) for (const s of [1, -1]) {
      const x = Math.floor(a.x + s * d); if (x < 4 || x >= S.W - 4) continue;
      let g = Math.max(3, Math.round(a.y)); while (g < S.H - 2 && !floor(a, x, g) && !liquid(x, g)) g++;
      if (g < S.H - 2 && !liquid(x, g)) return { x: x + .5, y: g - 1 };
    }
    return null;
  }
  function pickSky(a) {
    const x = Math.max(6, Math.min(S.W - 7, a.x + (rf() < .5 ? -1 : 1) * (20 + rf() * 70)));
    let g = 4; while (g < S.H - 2 && !hard(Math.floor(x), g) && !liquid(Math.floor(x), g)) g++;
    a.tx = x; a.ty = Math.max(6, g - 14 - rf() * 30); a.t = 200 + (rf() * 400 | 0);
  }
  const hpOf = (a) => { const K = KINDS[a.k]; return (K.beast ? K.beast.hp : K.hp || (K.sc > 1 ? 80 : 14)) * (a.baby ? .4 : 1); };
  const byId = (id) => list.find((a) => a.id === id) || null;
  const alivePerson = (o) => o && !o.dying && !o.dead && !o.z && o.name;
  /* человек рядом, которого зверь заметил: подкрадывающийся охотник (идёт к добыче) — вдвое ближе, бегущий — дальше */
  function scare(a, R) {
    let best = null, bd = 1e9;
    for (const p of S.ents) { if (p.dying || p.room || (p.carriedBy != null) || (p.task === 'pet' && p.petA === a.id)) continue; const sneak = p.task === 'hunt' && p.phase === 'go' && p.prey === a.id, k = sneak ? .45 : p.fear > 0 || p.task === 'tag' ? 1.4 : 1;
      const d = Math.abs(p.x - a.x); if (d < R * k && Math.abs(p.y - a.y) < 14 && d < bd) { bd = d; best = p; } }
    return best;
  }
  /* выбили вид: осталось одно животное, а было хотя бы три — запись в летописи (один раз, пока снова не расплодятся) */
  function lowCheck(k) {
    const n = list.filter((q) => q.k === k && !q.dead).length;
    if (n >= 3) low[k] = 0; else if (n <= 1 && low[k] === 0 && typeof Town !== 'undefined' && Town.note) { low[k] = 1; Town.note(KINDS[k].n + ': ' + (n ? 'остался один зверь' : 'больше не осталось') + ' — охотники почти всех выбили', null, true); }
  }
  function die(a, why) {
    if (a.dead) return; a.dead = true; a.why = why; a.st = 'dead'; a.dt = 0; a.vx = 0;
    const dead = list.filter((q) => q.dead); if (dead.length > MAX_DEAD) { const o = dead[0]; list.splice(list.indexOf(o), 1); }
  }
  function choose(a) {   /* новое дело на земле */
    const K = KINDS[a.k], r = rf(), sleepy = K.night ? !night() : night();
    if (sleepy) { a.st = 'sleep'; a.t = 400 + (rf() * 400 | 0); return; }
    if (a.baby && a.mom != null && byId(a.mom) && !byId(a.mom).dead && r < .75) { a.st = 'tail'; a.t = 200 + (rf() * 200 | 0); return; }
    if (K.mv === 'fly' && r < .25) { a.st = 'fly'; pickSky(a); a.vy = -.6; return; }
    if (K.follow && r < (a.owner != null ? .7 : .45)) {   /* пёс: к хозяину (кто его гладил), иначе к любому рядом */
      const near = (e) => alivePerson(e) && !e.room && Math.abs(e.x - a.x) < 120 && Math.abs(e.y - a.y) < 30;
      const p = S.ents.find((e) => e.id === a.owner && near(e)) || S.ents.find((e) => near(e) && Math.abs(e.x - a.x) < 70 && Math.abs(e.y - a.y) < 20);
      if (p) { a.st = 'follow'; a.who = p.id; a.rest = false; a.t = 400 + (rf() * 400 | 0); return; }
    }
    if (K.peck && r < .55) { a.st = 'peck'; a.t = 60 + (rf() * 90 | 0); return; }
    if (r < (K.lazy ? .5 : .3)) { a.st = rf() < .5 ? 'sit' : 'idle'; a.t = 120 + (rf() * (K.lazy ? 500 : 240) | 0); if (rf() < .4) a.dir = -a.dir; return; }
    a.st = K.mv === 'hop' ? 'hop' : 'walk'; a.dir = a.scF != null && S.frame - a.scF < 900 ? (sgn(a.x - a.scX) || 1) : rf() < .5 ? -1 : 1; a.t = 90 + (rf() * 240 | 0);   /* недавно пугнули — гуляет в другую сторону */
  }
  function stepOne(a) {
    if (S.frame % 30 === a.seed % 30 && leaving(a)) return;
    const K = KINDS[a.k], { bh } = dims(a), cx = Math.floor(a.x), fy = Math.round(a.y);
    a.ft++;
    /* гибель: огонь, лава, кислота в теле */
    for (let k = 0; k < bh; k += 2) { const t = typ(cx, fy - k); if (t === E.LAVA || t === E.ACID || t === E.FIRE || (t !== E.WALL && S.A.burn[(fy - k) * S.W + cx] !== 0)) { if (!a.dead) die(a, t === E.ACID ? 'acid' : 'burn'); a.char = 1; break; } }
    if (a.dead) {   /* тело: падает и лежит; в огне сгорает дотла */
      a.dt++; if (a.char && a.dt > 90 && typ(cx, fy) === E.FIRE) { list.splice(list.indexOf(a), 1); return; }
      /* неразделанная туша через полдня облеплена мухами, через полтора дня истлела */
      if (a.dt > DAY * .5 && a.dt % 240 === 0 && rf() < .6) { const x = cx + ((rf() * 5) | 0) - 2, y = fy - 2 - ((rf() * 3) | 0), t = typ(x, y); if (t === E.AIR) S.put(y * S.W + x, E.FLY); }
      if (a.dt > DAY * 1.5 && a.butcher == null) { list.splice(list.indexOf(a), 1); return; }
      if (!grounded(a) && !liquid(cx, fy)) { a.vy = Math.min(3, a.vy + .2); a.y += a.vy; } else if (liquid(cx, fy)) { a.y -= .1; a.vy = 0; } else a.vy = 0;
      if (a.y > S.H - 3) a.y = S.H - 3; return;
    }
    /* завалило: тело в твёрдом — выбирается вверх, голова тоже в твёрдом долго — задавило */
    if (hard(cx, fy)) { if (!hard(cx, fy - bh)) { a.y -= 1; a.vy = 0; } if (hard(cx, fy - bh + 1)) { if (++a.bur > 40) return die(a, 'crush'); } return; } a.bur = 0;
    /* вода: пловцы держатся у поверхности, остальные барахтаются; голова под водой долго — тонет */
    const wet = liquid(cx, fy) || liquid(cx, fy - 1);
    if (wet && K.mv !== 'fly') {
      const top = surfaceAbove(cx, fy), want = top + Math.max(1, Math.round(bh * .5));
      a.vy += (want - a.y) * .04; a.vy *= .8; a.y += a.vy; a.sub = Math.max(0, Math.round(a.y) - top + 1);
      if (liquid(cx, Math.round(a.y) - bh + 1)) { if (++a.drown > (K.swim ? 2400 : 900)) return die(a, 'drown'); } else a.drown = 0;
      if (a.st !== 'swim') { a.st = 'swim'; a.t = 200; if (!K.swim) a.dir = shore(cx, top); }
      const nx = a.x + a.dir * K.sp * (K.swim ? .8 : .45), ncx = Math.floor(nx + a.dir * dims(a).bw / 2);
      if (bodyFree(a, ncx, Math.round(a.y) - 2)) a.x = nx;
      else { let up = 0; for (let u = 3; u <= 6 && !up; u++) if (bodyFree(a, ncx, Math.round(a.y) - u)) up = u; if (up) { a.x = nx; a.y -= up; } else a.dir = -a.dir; }   /* выкарабкивается на берег до 6 клеток, выше — ищет другой */
      if (--a.t <= 0) { a.t = 200; if (K.swim && rf() < .3) a.dir = -a.dir; }
      return;
    }
    a.sub = 0; a.drown = 0;
    if (a.st === 'swim') { a.st = 'idle'; a.t = 40; }
    /* полёт */
    if (a.st === 'fly') { fly(a); return; }
    /* падение */
    if (!grounded(a)) {
      if (K.mv === 'fly') { a.st = 'fly'; pickSky(a); a.vy = 0; return; }
      if (!a.air) { a.air = true; a.fall = fy; }
      a.vy = Math.min(3, a.vy + .2); const ny = a.y + a.vy;
      if (a.vx) { const nx = a.x + a.vx; if (bodyFree(a, Math.floor(nx + sgn(a.vx) * dims(a).bw / 2), Math.round(a.y))) a.x = nx; else a.vx = 0; }
      let y = Math.round(a.y); const y2 = Math.round(ny); while (y < y2 && !floor(a, cx, y + 1) && !liquid(cx, y + 1)) y++;
      a.y = y < y2 ? y : ny; return;
    }
    if (a.air) { a.air = false; const h = Math.round(a.y) - a.fall; a.vy = 0; a.vx = 0; a.land = K.mv === 'hop' || h >= 3 ? 8 : 0; if (h > (K.mv === 'hop' ? 30 : 24) && !a.soft) return die(a, 'fall');   /* сошёл со ступеньки — идёт дальше, не приседая */ a.soft = 0; }   /* поставленный рукой зверь первое падение переживает */
    a.y = Math.round(a.y);
    /* испуг: огонь рядом — бежит прочь */
    if (S.frame % 15 === a.seed % 15) { const d = danger(a, K.shy ? 14 : 10); if (d) { a.flee = 90; a.dir = d; if (a.st === 'sleep' || a.st === 'sit') a.st = K.mv === 'hop' ? 'hop' : 'walk'; if (K.mv === 'fly') { a.st = 'fly'; pickSky(a); a.vy = -1; return; } } }
    /* заметил человека — убегает (черепаха прячется в панцирь); птицы взлетают */
    if (K.fd && !K.beast && S.frame % 12 === a.seed % 12 && !(a.flee > 0)) { const p = scare(a, K.fd * (a.baby ? 1.3 : 1)); if (p) {
      if (K.hide) { a.st = 'sit'; a.t = 150; }
      else { a.flee = 100; a.dir = sgn(a.x - p.x) || 1; a.scX = p.x; a.scF = S.frame; if (a.st !== 'walk' && a.st !== 'hop') a.st = K.mv === 'hop' ? 'hop' : 'walk'; if (K.mv === 'fly') { a.st = 'fly'; pickSky(a); a.vy = -1; return; } } } }
    if (a.flee > 0) a.flee--; if (a.hurtT > 0) a.hurtT--; if (a.bite > 0) a.bite--;
    if (a.hp < hpOf(a)) a.hp = Math.min(hpOf(a), a.hp + .004);   /* раны затягиваются */
    if (a.baby && --a.baby <= 0) a.baby = 0;   /* вырос */
    if (a.petT > 0) a.petT--;
    /* пёс лает на хищника: поворачивается к нему, люди рядом настораживаются */
    if (K.follow && !a.baby && S.frame % 20 === a.seed % 20) {
      const b = list.find((o) => !o.dead && KINDS[o.k].beast && Math.abs(o.x - a.x) < 45 && Math.abs(o.y - a.y) < 20);
      if (b) { if (!(a.bark > 0) && typeof Life !== 'undefined') for (const p of S.ents) if (alivePerson(p) && Math.abs(p.x - a.x) < 40 && Math.abs(p.y - a.y) < 20) Life.emote(p, 'alert', 70); a.bark = 50; a.dir = sgn(b.x - a.x) || a.dir; if (a.st !== 'follow') { a.st = 'idle'; a.t = 50; } }
    }
    if (a.bark > 0 && --a.bark % 12 === 0) a.bite = 5;
    if (K.beast && beastStep(a, K)) return;
    if (--a.t <= 0 && !(a.flee > 0)) choose(a);
    if (a.land > 0) { a.land--; return; }
    switch (a.st) {
      case 'walk': case 'follow': {
        let sp = K.sp * (a.flee > 0 ? 2.2 : 1);
        if (a.st === 'follow') {   /* идёт рядом, чуть позади; догнал — стоит (потом садится), пока человек не отойдёт на 9 клеток */
          const p = S.ents.find((e) => e.id === a.who && !e.dying); if (!p) { a.t = 0; break; }
          const dx = p.x - (p.dir || 1) * 3 - a.x;
          if (a.rest) {
            if (Math.abs(dx) > 9) { a.rest = false; a.restT = 0; }
            else { a.restT = (a.restT || 0) + 1; a.ft = 0; a.spd = 0; const fd = sgn(p.x - a.x); if (Math.abs(p.x - a.x) > 2.5 && fd !== a.dir && S.frame - (a.turnF || -999) > 40) { a.dir = fd; a.turnF = S.frame; } break; }
          } else if (Math.abs(dx) < 1.5) { a.rest = true; a.restT = 0; a.ft = 0; a.spd = 0; break; }
          a.dir = sgn(dx) || a.dir; if (Math.abs(dx) > 24) sp *= 1.7;   /* отстал — бежит вдогонку */
        }
        walk(a, sp, 2); break;
      }
      case 'hop': {
        if (a.hopT == null || a.hopT <= 0) a.hopT = 20 + (rf() * 30 | 0);
        if (--a.hopT === 6) a.crouch = 6;
        if (a.crouch > 0 && --a.crouch === 0) { a.vy = -(1.1 + rf() * .5) * (a.flee > 0 ? 1.3 : 1); a.vx = a.dir * K.sp * (a.flee > 0 ? 1.6 : 1); a.y -= 1; a.air = true; a.fall = Math.round(a.y); a.hopT = 0; if (!bodyFree(a, Math.floor(a.x + a.dir * 3), Math.round(a.y) - 2)) a.dir = -a.dir; }
        break;
      }
      case 'tail': {   /* детёныш за мамой */
        const m = byId(a.mom); if (!m || m.dead) { a.st = 'idle'; a.t = 60; break; }
        const far = Math.abs(m.x - a.x); if (a.rest ? far > 7 : far > 2.5) { a.rest = false; a.dir = sgn(m.x - a.x); walk(a, Math.max(K.sp, .12) * (m.flee > 0 ? 2.2 : 1.1), 2); a.ft = 1; } else { a.rest = true; a.ft = 0; a.spd = 0; }   /* догнал маму — стоит, пока она не отойдёт */
        break;
      }
      case 'scav': {   /* падальщик («Убежище»): идёт к телу и ест его (сколько съел — считает shelter.js) */
        const dx = a.sx - a.x; if (Math.abs(dx) > 1.8) { a.chew = 0; a.dir = sgn(dx) || a.dir; walk(a, K.sp * 1.4, 2); a.ft = 1; } else { a.chew = 1; a.ft = 0; a.spd = 0; a.dir = sgn(dx) || a.dir; }
        break;
      }
      case 'idle': if (rf() < .0025 && S.frame - (a.turnF || -999) > 120) { a.dir = -a.dir; a.turnF = S.frame; } break;
    }
  }
  /* ---------- хищник (медведь, лев): голоден — выслеживает дичь (чаще) или человека (одиночку, ночью — любого рядом),
     подкрадывается, в двадцати клетках бросается бегом, кусает раз в ~0,8 с. Поймал зверя — ест; загрыз человека —
     остаётся у тела и ест. Ранили — отвечает обидчику, а слабым (меньше трети здоровья) убегает ---------- */
  function findMeal(a) {
    if (a.angry > 0 && a.tg) return a.tg;
    let best = null, bd = 1e9;
    if (rf() < .7) for (const o of list) { const K2 = KINDS[o.k]; if (o === a || o.dead || K2.beast || K2.mv === 'fly' && o.st === 'fly' || K2.sc > 1 && !o.baby) continue; const d = Math.abs(o.x - a.x); if (d < 70 && d < bd && Math.abs(o.y - a.y) < 20) { bd = d; best = { a: o.id }; } }
    if (best) return best;
    const nt = night();
    for (const p of S.ents) {
      if (!alivePerson(p) || p.room || p.swim || (typeof Houses !== 'undefined' && Houses.where(p))) continue;
      const d = Math.abs(p.x - a.x); if (d > 60 || d >= bd || Math.abs(p.y - a.y) > 20) continue;
      const alone = !S.ents.some((o) => o !== p && alivePerson(o) && o.age >= 16 && Math.abs(o.x - p.x) < 14);
      if (alone || nt) { bd = d; best = { p: p.id }; }
    }
    return best;
  }
  function tgOf(a) { if (!a.tg) return null; if (a.tg.a != null) { const o = byId(a.tg.a); return o && !o.dead ? { o, x: o.x, y: o.y, animal: true } : null; } const p = S.ents.find((q) => q.id === a.tg.p); return alivePerson(p) ? { o: p, x: p.x, y: p.y } : null; }
  function beastStep(a, K) {
    a.hunger = (a.hunger || 0) + 1; if (a.angry > 0) a.angry--;
    if (a.st === 'eat') { a.ft = 0; if (--a.t <= 0) { const m = byId(a.meal); if (m && m.dead) list.splice(list.indexOf(m), 1); a.meal = null; a.st = 'sit'; a.t = 600; } return true; }
    if (a.st !== 'stalk' && !(a.flee > 0) && (a.hunger > a.hmax || a.angry > 0) && S.frame % 30 === a.seed % 30 && !(night() && a.st === 'sleep' && !(a.angry > 0) && a.hunger < a.hmax * 1.5)) {
      const tg = findMeal(a); if (tg) { a.st = 'stalk'; a.tg = tg; a.t = 1500; }
    }
    if (a.st !== 'stalk') return false;
    const t = tgOf(a);
    if (!t || --a.t <= 0 || a.flee > 0) { a.st = 'idle'; a.t = 120; a.tg = null; return false; }
    const dx = t.x - a.x, reach = dims(a).bw / 2 + 2;
    if (Math.abs(dx) > reach || Math.abs(t.y - a.y) > 8) { a.dir = sgn(dx) || a.dir; walk(a, K.sp * (Math.abs(dx) < 22 ? 2.4 : 1.2), 2); a.ft = 1; return true; }
    a.dir = sgn(dx) || a.dir; a.ft = 0;
    if ((a.biteT = (a.biteT || 0) - 1) > 0) return true;
    a.biteT = 48; a.bite = 10;
    if (t.animal) { die(t.o, 'beast'); t.o.killer = -a.id; a.meal = t.o.id; a.st = 'eat'; a.t = 700; a.hunger = 0; a.hmax = DAY * (1 + rf() * .5); return true; }
    const p = t.o, dmg = K.beast.bite * (.8 + rf() * .4) / ((p.ab && p.ab.tough) || 1);
    p.hp -= dmg; p.hurt = 20; p.stun = Math.max(p.stun || 0, 12); p.kx = (p.kx || 0) + a.dir * .8; p.fear = Math.max(p.fear || 0, 90);
    if (typeof Life !== 'undefined') Life.emote(p, 'alert', 60);
    if (p.hp <= 0) {
      S.die(p, 'slain', 'загрыз ' + K.beast.n); a.st = 'eat'; a.t = 900; a.hunger = 0; a.hmax = DAY * (1 + rf() * .5); a.angry = 0;
      if (typeof Town !== 'undefined' && Town.note) Town.note((p.name || 'Человек') + (p.fem ? ' погибла' : ' погиб') + ' — загрыз ' + K.beast.n, p.soc != null ? Town.byId(p.soc) : null, true);
    }
    return true;
  }
  /* ---------- охота: для Life и стрел ---------- */
  /* ближайшая дичь (не детёныш, не в полёте и не в воде, не занята другим охотником) */
  function prey(x, y, R, taken) {
    let best = null, bd = R;
    for (const a of list) { const K = KINDS[a.k]; if (a.dead || a.baby || !K.meat || K.beast || a.st === 'fly' || a.sub > 0 || (taken && taken.has(a.id))) continue;
      const d = Math.abs(a.x - x); if (d < bd && Math.abs(a.y - y) < 40) { bd = d; best = a; } }
    return best;
  }
  /* рана: стрела, удар. Убит — запоминаем, кто убил (by — id человека); хищник отвечает обидчику, слабый убегает */
  function hurt(a, dmg, by) {
    if (a.dead) return false;
    const K = KINDS[a.k], p = S.ents.find((o) => o.id === by && !o.dying);
    a.hp -= dmg; a.hurtT = 14;
    if (a.hp <= 0) { die(a, 'hunt'); a.killer = by; lowCheck(a.k); return true; }
    if (K.beast && a.hp > hpOf(a) * .35 && p) { a.st = 'stalk'; a.tg = { p: by }; a.t = 900; a.angry = 600; }
    else { a.flee = K.beast ? 400 : 140; a.st = K.mv === 'hop' ? 'hop' : 'walk'; if (p) a.dir = sgn(a.x - p.x) || 1; a.tg = null; if (K.mv === 'fly') { a.st = 'fly'; pickSky(a); } }
    return false;
  }
  /* стрела в точке (x, y): в кого попала */
  function hitAt(x, y, by) {
    for (const a of list) { if (a.dead) continue; const { bh, bw } = dims(a); if (Math.abs(a.x - x) > bw / 2 + .4 || y < a.y - bh - .5 || y > a.y + .8) continue;
      hurt(a, 22 + rf() * 10, by); return a; }
    return null;
  }
  /* разделать тушу: еда (детёныш — половина), туша исчезает */
  function butcher(a) { const k = list.indexOf(a); if (k >= 0) list.splice(k, 1); return Math.max(1, Math.round((KINDS[a.k].meat || 1) * (a.baby ? .5 : 1))); }
  /* хищники, от которых людям стоит бежать или отбиваться */
  function threats() {
    const out = [];
    for (const a of list) { const K = KINDS[a.k]; if (!K.beast || a.dead || a.flee > 0) continue;
      if (a.st === 'stalk' && a.tg && a.tg.p != null || a.angry > 0 || (a.st === 'eat' && a.meal == null)) out.push({ id: a.id, x: a.x, y: a.y, tgP: a.tg && a.tg.p, name: K.beast.n }); }
    return out;
  }
  /* размножение: днём, раз в 10 с, у пары одного вида рядом изредка появляется детёныш; у каждого вида свой предел */
  function breed() {
    if (night()) return;
    const live = list.filter((a) => !a.dead); if (live.length >= MAX) return;
    const byK = {}; for (const a of live) (byK[a.k] = byK[a.k] || []).push(a);
    for (const k in byK) if (byK[k].length >= 3) low[k] = 0;
    for (const k in byK) {
      const L = byK[k], ad = L.filter((a) => !a.baby && a.st !== 'fly' && !a.wild), cap = KINDS[k].sc > 1 ? 5 : 10;
      if (L.length >= cap || ad.length < 2 || rf() > .08) continue;
      const a = ad[(rf() * ad.length) | 0], b = ad.find((o) => o !== a && Math.abs(o.x - a.x) < 40 && Math.abs(o.y - a.y) < 15); if (!b) continue;
      const kid = spawn(k, Math.floor(a.x), Math.round(a.y), { baby: DAY * 2, mom: a.id, st: 'tail', t: 400 }); if (kid) { kid.dir = a.dir; if (typeof Life !== 'undefined' && rf() < .3) for (const p of S.ents) if (alivePerson(p) && p.age < 14 && Math.abs(p.x - a.x) < 30) Life.emote(p, 'heart', 90); }
    }
  }
  /* шаг по земле: ступенька до up клеток, обрыв выше 6 — разворот (бегущий прыгает и с 10) */
  /* упёрся: разворот, но не чаще раза в ~0,7 с — иначе у стенки дёргается туда-сюда; второй раз подряд — постоит и подумает */
  function turn(a) {
    a.spd = 0;
    if (S.frame - (a.turnF || -999) < 45) { if (!(a.flee > 0) && a.st !== 'follow' && a.st !== 'tail') { a.st = 'idle'; a.t = 40 + (rf() * 80 | 0); } a.ft = 0; return; }
    a.dir = -a.dir; a.turnF = S.frame;
  }
  function walk(a, sp, up) {
    a.spd = (a.spd || 0) + (sp - (a.spd || 0)) * .12; sp = a.spd;   /* разгоняется и тормозит плавно, а не рывком */
    const { bw } = dims(a), nx = a.x + a.dir * sp, lead = Math.floor(nx + a.dir * bw / 2), fy = Math.round(a.y);
    if (!KINDS[a.k].swim && !(a.flee > 0) && (liquid(lead, fy + 1) || liquid(lead, fy) || liquid(lead, fy + 3))) { turn(a); return; }   /* неплавающие к воде не идут */
    let ny = null; for (let u = 0; u <= up; u++) if (bodyFree(a, lead, fy - u) && bodyFree(a, Math.floor(nx), fy - u)) { ny = fy - u; break; }
    if (ny == null) { turn(a); return; }
    let drop = 0; while (drop < 12 && !floor(a, lead, ny + 1 + drop) && !liquid(lead, ny + 1 + drop)) drop++;
    if (drop > (a.flee > 0 ? 10 : 6) && !liquid(lead, ny + 1 + drop)) { turn(a); return; }
    a.x = nx; a.y = ny;
  }
  function fly(a) {
    const K = KINDS[a.k], { bh } = dims(a), sleepy = K.night ? !night() : night();
    const dx = a.tx - a.x, dy = a.ty - a.y;
    a.vx += sgn(dx) * .03; a.vx = Math.max(-K.sp, Math.min(K.sp, a.vx)); a.vy += sgn(dy) * .02 + Math.sin((S.frame + a.seed) * .08) * .01; a.vy = Math.max(-.5, Math.min(.5, a.vy));
    if (Math.abs(a.vx) > .05) a.dir = sgn(a.vx);
    const nx = a.x + a.vx, ny = a.y + a.vy, cx = Math.floor(nx);
    if (!bodyFree(a, cx, Math.round(ny)) || liquid(cx, Math.round(ny))) { if (a.landing && a.vy > 0 && !liquid(cx, Math.round(ny))) { a.vy = 0; a.y = Math.round(a.y); } else { a.vy = -.4; a.vx = -a.vx * .5; if (!a.landing) a.ty = Math.max(5, a.y - 15); } }   /* садится — касается земли, иначе отлетает от препятствия */
    else { a.x = Math.max(3, Math.min(S.W - 4, nx)); a.y = Math.max(3 + bh, ny); }
    /* садится: пора спать, надоело летать или долетел */
    if (--a.t <= 0 || sleepy || (Math.abs(dx) < 3 && Math.abs(dy) < 3 && rf() < .3)) {
      if (!sleepy && a.t > 0) { pickSky(a); return; }
      if (!a.landing) { const L = landSpot(a); if (L) { a.tx = L.x; a.ty = L.y; a.landing = true; a.t = 900; } else pickSky(a); }
    }
    if (a.landing && Math.abs(a.tx - a.x) < 2) { a.vx *= .8; a.vy = Math.max(a.vy, .35); }   /* над местом — снижается */
    if (a.landing && grounded(a) && Math.abs(a.tx - a.x) < 4) { a.landing = false; a.st = sleepy ? 'sleep' : 'idle'; a.t = sleepy ? 600 : 60 + (rf() * 120 | 0); a.vx = 0; a.vy = 0; a.y = Math.round(a.y); }
  }

  /* ---------- люди и звери: житель подходит погладить (цыплёнка — покормить). Зверь ждёт и смотрит на него, рядом — садится;
     над ним сердечко. Пса, которого гладили, считают хозяином: он ходит за ним чаще ---------- */
  const TAME = new Set(['cat', 'dog', 'chick', 'panda', 'penguin', 'turtle', 'rabbit', 'elephant']);
  function petPick(e) {
    let best = null, bd = 46;
    for (const a of list) {
      if (a.dead || !TAME.has(a.k) || a.flee > 0 || a.st === 'fly' || a.st === 'swim' || a.air || Math.abs(a.y - e.y) > 10) continue;
      const d = Math.abs(a.x - e.x); if (d >= bd) continue;
      if (S.ents.some((o) => o !== e && !o.dying && ((o.task === 'pet' && o.petA === a.id) || (o.task === 'hunt' && o.prey === a.id)))) continue;
      bd = d; best = a;
    }
    return best;
  }
  function pet(a, e, close) {
    if (a.dead || KINDS[a.k].beast || a.st === 'fly' || a.st === 'swim' || a.air) return;
    const d = Math.abs(e.x - a.x); a.flee = 0; if (d > 30) return;
    if (a.st !== 'sleep') {
      if (KINDS[a.k].peck) a.st = 'peck'; else if (a.st !== 'sit') a.st = close && d < 5 ? 'sit' : 'idle';
      a.t = Math.max(a.t, 40); a.ft = 0; a.spd = 0;
      const fd = sgn(e.x - a.x); if (d > 1.5 && fd !== a.dir && S.frame - (a.turnF || -999) > 30) { a.dir = fd; a.turnF = S.frame; }
    }
    if (close && d < 5) { a.petT = 40; if (KINDS[a.k].follow) a.owner = e.id; }
  }
  /* ---------- внешние силы ---------- */
  function blast(cx, cy, R, power) {
    for (const a of list) {
      const d = Math.hypot(a.x - cx, a.y - 3 - cy); if (d > R * 1.6 + 2) continue;
      if (!a.dead && d < R * .7 && power > .5) { die(a, 'blast'); a.char = 1; }
      const k = (1 - d / (R * 1.6 + 2)) * (1 + power), n = d || 1; a.vx = (a.x - cx) / n * k * 1.2; a.vy = -Math.abs((a.y - cy) / n) * k - .8; a.y -= 1; a.air = true; a.fall = Math.round(a.y);
      if (KINDS[a.k].mv === 'fly' && !a.dead) { a.st = 'fly'; pickSky(a); }
      a.flee = 120; a.dir = sgn(a.x - cx) || 1;
    }
  }
  function shock(cx, cy, R) { for (const a of list) if (!a.dead && Math.abs(a.x - cx) <= R && cy >= a.y - dims(a).bh - 1 && cy <= a.y + 3) { die(a, 'shock'); a.char = 1; } }
  function erase(x, y, r) { for (let i = list.length - 1; i >= 0; i--) { const a = list[i]; if (Math.abs(a.x - x) <= r + 2 && y >= a.y - dims(a).bh - r && y <= a.y + r + 1) list.splice(i, 1); } }

  /* ---------- новый мир: несколько зверей по суше и птицы в небе ---------- */
  function populate(kind) {
    list.length = 0; if (!S) S = Sim;
    return;   /* в начале игры зверей нет: они изредка прибегают из-за края карты (wander) и уходят обратно */
    const land = ['cat', 'dog', 'fox', 'rabbit', 'chick', 'turtle', 'frog', 'panda', 'bear', 'lion', 'elephant', 'penguin'], n = Math.round(S.W / 30) + (rf() * 4 | 0);
    for (let k = 0, tries = 0; k < n && tries < 200; tries++) {
      const x = 8 + (rf() * (S.W - 16) | 0); let g = 3; while (g < S.H - 2 && !hard(x, g) && !liquid(x, g)) g++;
      if (g >= S.H - 2 || liquid(x, g) || g < 12) continue;
      if (typeof Houses !== 'undefined' && Houses.list.some((b) => x > b.x0 - 4 && x < b.x0 + b.w + 4)) continue;
      const nearWater = [-14, 14].some((d) => { let gg = 3; const xx = x + d; while (gg < S.H - 2 && !hard(xx, gg) && !liquid(xx, gg)) gg++; return liquid(xx, gg); });
      const k2 = nearWater && rf() < .5 ? (rf() < .5 ? 'frog' : 'turtle') : land[(rf() * land.length) | 0];
      const m = KINDS[k2].sc > 1 ? 2 : 2 + (rf() < .4 ? 1 : 0); for (let q = 0; q < m; q++) { const xx = Math.max(6, Math.min(S.W - 7, x + (q ? (rf() < .5 ? -1 : 1) * (3 + rf() * 6) : 0))); let gg = 3; while (gg < S.H - 2 && !hard(Math.floor(xx), gg) && !liquid(Math.floor(xx), gg)) gg++; if (!liquid(Math.floor(xx), gg) && spawn(k2, Math.floor(xx), gg - 1)) k++; }
    }
  }

  /* ---------- рисование (слой людей, за людьми) ---------- */
  function draw(c, T, amb) {
    if (!ready || !list.length) return;
    const br = amb ? (amb[0] + amb[1] + amb[2]) / 3 : 1; if (br < .97) c.filter = 'brightness(' + Math.max(.25, br).toFixed(2) + ')';
    for (const a of list) {
      const K = KINDS[a.k], f = setOf(a); if (!f) continue;
      const sc = scl(a), t = T + a.seed; let im = f.idle, oy = 0;
      if (a.dead) im = f.dead;
      else if (a.st === 'fly') im = f.fly[((t / (a.vy < -.1 ? 3 : 5)) | 0) % 4];
      else if (a.air) im = f.air;
      else if (a.crouch > 0 || a.land > 0) im = f.crouch;
      else if (a.st === 'sleep') im = f.sleep;
      else if (a.st === 'swim') im = f.walk[((t / 10) | 0) % 4];
      else if (a.st === 'eat' || (a.st === 'scav' && a.chew)) im = (t % 40) < 20 ? f.peck : f.sit;
      else if (a.st === 'scav' && a.ft > 0) im = f.walk[((t / Math.max(3, Math.round(1.2 / K.sp))) | 0) % 4];
      else if ((a.st === 'walk' || a.st === 'follow' || a.st === 'tail' || a.st === 'stalk') && a.ft > 0) im = f.walk[((t / Math.max(3, Math.round(1.6 / (K.sp * (a.flee > 0 ? 2.2 : 1))))) | 0) % 4];
      else if (a.st === 'peck') im = (t % 50) < 12 ? f.peck : (t % 200 < 6 ? f.blink : f.idle);
      else if (a.st === 'sit') im = (t % 240) < 8 ? f.sleep : f.sit;
      else im = (t % 170) < 7 ? f.blink : (t % 130) < 40 ? f.breath : f.idle;
      if (a.st === 'follow' && a.rest && a.restT > 90 && !a.dead) im = (t % 240) < 8 ? f.sleep : f.sit;   /* пёс у ног хозяина садится */
      /* высота на экране догоняет настоящую плавно: по кочкам и ступенькам идёт, а не скачет по клетке */
      if (a.ry == null || a.dead || a.air || a.st === 'fly' || a.st === 'swim' || Math.abs(a.y - a.ry) > 4) a.ry = a.y; else a.ry += (a.y - a.ry) * .25;
      const dw = im.width * sc, dh = im.height * sc, X = Math.round(a.x * 2 - dw / 2) + (a.bite > 0 ? a.dir * 2 : 0), Y = Math.round((a.ry + 1) * 2 - dh) + oy;
      const flip = (a.dir * (K.face || 1)) < 0 && !a.dead;
      c.save(); if (a.hurtT > 0 && (a.hurtT >> 1) & 1) c.globalAlpha = .45;   /* ранен — мигает */
      if (a.sub > 0) { const top = Math.round((a.y + 1 - a.sub) * 2) + 1; c.beginPath(); c.rect(X - 2, 0, dw + 4, top); c.clip(); }   /* в воде видна только верхняя часть */
      if (flip) { c.translate(X + dw, Y); c.scale(-1, 1); c.drawImage(im, 0, 0, dw, dh); } else c.drawImage(im, X, Y, dw, dh);
      c.restore();
      if (a.petT > 0 && !a.dead) {   /* сердечко над зверем, которого гладят */
        const p = ((t % 60) / 60), hx = X + (dw >> 1) - 2, hy = Y - 3 - Math.round(p * 6); c.globalAlpha = 1 - p * .7; c.fillStyle = '#ff5a7a';
        c.fillRect(hx, hy, 2, 1); c.fillRect(hx + 3, hy, 2, 1); c.fillRect(hx, hy + 1, 5, 1); c.fillRect(hx + 1, hy + 2, 3, 1); c.fillRect(hx + 2, hy + 3, 1, 1); c.globalAlpha = 1;
      }
      if (a.bark > 0 && (a.bark % 12) > 5 && !a.dead) {   /* лай: дуги у морды */
        const mx = flip ? X - 2 : X + dw + 1, my = Y + 2, s2 = flip ? -1 : 1; c.fillStyle = '#ffffff';
        c.fillRect(mx, my, 1, 1); c.fillRect(mx + s2, my + 1, 1, 2); c.fillRect(mx, my + 3, 1, 1); c.fillRect(mx + 2 * s2, my - 1, 1, 1); c.fillRect(mx + 3 * s2, my, 1, 4); c.fillRect(mx + 2 * s2, my + 4, 1, 1);
      }
      if (a.st === 'sleep' && !a.dead) {   /* «з-з-з» над спящим */
        const p = (t % 90) / 90, zx = X + (flip ? 1 : dw - 3) + Math.round(p * 4), zy = Y - 2 - Math.round(p * 8); c.globalAlpha = 1 - p; c.fillStyle = '#ffffff';
        c.fillRect(zx, zy, 3, 1); c.fillRect(zx + 1, zy + 1, 1, 1); c.fillRect(zx, zy + 2, 3, 1); c.globalAlpha = 1;
      }
    }
    c.filter = 'none';
  }

  /* раз в ~полсуток с шансом 60% из-за края карты выбегают 1–2 зверя (чаще дичь, иногда хищник, редко диковинка);
     гуляют день-два и уходят за край. Диких одновременно не больше шести */
  const VISIT = [['rabbit', 4], ['chick', 2], ['fox', 2], ['turtle', 1], ['frog', 1], ['bear', .6], ['lion', .4], ['panda', .3], ['elephant', .25], ['penguin', .25], ['dog', .3], ['cat', .3]];
  const VSUM = VISIT.reduce((t, v) => t + v[1], 0);
  function wander() {
    if (rf() > .6 || list.filter((a) => a.wild && !a.dead).length >= 6) return;
    let r = rf() * VSUM, k = 'rabbit'; for (const [kk, w] of VISIT) { if ((r -= w) < 0) { k = kk; break; } }
    const side = rf() < .5, n = KINDS[k].beast || KINDS[k].sc > 1 ? 1 : 1 + (rf() < .5 ? 1 : 0);
    for (let d = 4; d < 60; d += 2) { const x = side ? d : S.W - 1 - d; let g = 3; while (g < S.H - 2 && !hard(x, g) && !liquid(x, g)) g++; if (g >= S.H - 2 || liquid(x, g)) continue;
      for (let q = 0; q < n; q++) { const a = spawn(k, x + q * (side ? 3 : -3), KINDS[k].mv === 'fly' ? Math.max(8, g - 20) : g - 1); if (a) { a.wild = true; a.leaveF = S.frame + DAY * (1 + rf()); a.dir = side ? 1 : -1; if (KINDS[k].mv !== 'fly') { a.st = KINDS[k].mv === 'hop' ? 'hop' : 'walk'; a.t = 300; } } }
      if (typeof Town !== 'undefined' && Town.note && (KINDS[k].beast || rf() < .3)) Town.note((KINDS[k].beast ? 'Опасность: ' : 'В округе видели: ') + KINDS[k].n.toLowerCase() + (n > 1 ? ' (двое)' : ''), null, !!KINDS[k].beast);
      return; }
  }
  /* дикий зверь нагулялся — идёт (летит) к ближнему краю и уходит за него */
  function leaving(a) {
    if (!a.wild || a.dead || S.frame < (a.leaveF || 1e18) || a.st === 'stalk' || a.st === 'eat') return false;
    const d = a.x < S.W / 2 ? -1 : 1;
    if (a.x < 4 || a.x > S.W - 5) { list.splice(list.indexOf(a), 1); return true; }
    if (KINDS[a.k].mv === 'fly') { if (a.st !== 'fly') { a.st = 'fly'; a.vy = -.5; } a.tx = d < 0 ? -10 : S.W + 10; a.ty = Math.max(6, a.y - 10); a.t = 999; a.landing = false; return false; }
    if (a.st !== 'swim') { a.dir = d; a.st = KINDS[a.k].mv === 'hop' ? 'hop' : 'walk'; a.t = 60; }
    return false;
  }
  function step(sim) { S = sim; if (!ready) return; if (S.frame % 600 === 301) breed(); if (S.frame % (DAY / 2) === 777) wander(); for (let i = list.length - 1; i >= 0; i--) if (list[i]) stepOne(list[i]); }
  function clear() { list.length = 0; }
  const SAVE = ['id', 'k', 'x', 'y', 'dir', 'st', 't', 'dead', 'why', 'char', 'tx', 'ty', 'seed', 'hp', 'baby', 'mom', 'hunger', 'hmax', 'dt', 'wild', 'leaveF', 'owner'];
  function exportState() { return { nextId, list: list.map((a) => { const o = {}; for (const k of SAVE) if (a[k] !== undefined) o[k] = a[k]; return o; }) }; }
  function importState(d, kx, ky) {
    list.length = 0; if (!d) return; nextId = d.nextId || 1;
    for (const o of d.list || []) { if (!KINDS[o.k]) continue; const a = Object.assign({ vx: 0, vy: 0, ft: 0, sub: 0, fall: 0, bur: 0, drown: 0, flee: 0, land: 0, crouch: 0 }, o); if (kx) { a.x *= kx; a.y = Math.round(a.y * ky); if (a.tx != null) a.tx *= kx; if (a.ty != null) a.ty *= ky; } if (!a.t) a.t = 30; if (a.hp == null) a.hp = hpOf(a); if (KINDS[a.k].beast && a.hmax == null) { a.hmax = DAY; a.hunger = 0; } if (a.st === 'stalk' || a.st === 'eat') a.st = 'idle'; list.push(a); }
  }
  init();
  /* «Убежище»: послать зверя к телу (x) — падальщик; null — отпустить */
  function scav(a, x) { if (x == null) { if (a.st === 'scav') { a.st = 'idle'; a.t = 60; a.chew = 0; } return; } if (a.st !== 'scav') a.chew = 0; a.st = 'scav'; a.sx = x; a.t = 400; }
  return { KINDS, FR, list, byId, scav, prey, hurt, hitAt, butcher, threats, size: dims, spawn, step, draw, clear, populate, blast, shock, erase, icon, petPick, pet, exportState, importState, get ready() { return ready; }, set sim(v) { S = v; } };
})();
