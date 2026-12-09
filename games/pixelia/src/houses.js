'use strict';
/* ПИКСЕЛИЯ — дома человечков.
   Дом — разрез, как кукольный домик: 1–3 этажа по 1–2 комнаты. У каждой комнаты своя роль (жилая, церковь, библиотека,
   таверна, мастерская) и своя обстановка из нарезанных деталей (houseassets.js, HSA).
   Что где лежит:
   - перекрытия этажей — настоящие клетки дерева в мире (по ним ходят, они горят и ломаются; когда их остаётся меньше половины, дом рушится);
   - задняя стена, окна, двери, мебель — на слое #bld между фоном и миром, поэтому вода и песок внутри дома видны;
   - доски перекрытий, столбы, крыша, труба с дымом — на слое людей перед человечками (drawFg).
   Между этажами ходят через дверь в задней стене: человечек подходит к двери и выходит из такой же двери на нужном этаже.
   Размеры в клетках мира; на слоях людей и домов 1 клетка = 2 точки. */
const Houses = (function () {
  const RW = 24, FH = 17;   /* ширина комнаты и высота этажа, клеток */
  const ROLES = {
    home: { n: 'Жилая', badge: 'home', ins: 'жильём' }, church: { n: 'Церковь', badge: 'scales', ins: 'церковью' }, library: { n: 'Библиотека', badge: 'book', ins: 'библиотекой' },
    tavern: { n: 'Таверна', badge: 'beers', ins: 'таверной' }, workshop: { n: 'Мастерская', badge: 'bag', ins: 'мастерской' }
  };
  const list = [];
  let S = null, cv = null, cx = null, LW = 0, LH = 0, nextId = 1, bgDirty = true, bgKey = '', ready = false;
  const img = {}, tex = {};

  /* ---------- картинки ---------- */
  function load() {
    if (typeof HSA === 'undefined' || Object.keys(img).length) return;
    const keys = Object.keys(HSA); let n = 0;
    for (const k of keys) {
      const im = new Image();
      im.onload = () => {
        if (k.startsWith('roof_')) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); tex[k] = { d: x.getImageData(0, 0, im.width, im.height).data, w: im.width, h: im.height }; }
        if (++n === keys.length) { ready = true; for (const b of list) b.ver++; bgDirty = true; }
      };
      im.src = HSA[k]; img[k] = im;
    }
  }
  const pat = {};
  function pattern(c, k) { const key = k; if (!pat[key] && img[k]) pat[key] = c.createPattern(img[k], 'repeat'); return pat[key]; }

  /* ---------- геометрия ---------- */
  const floorRow = (b, f) => b.g - f * FH;           /* ряд клеток пола этажа f (0 — земля, 1.. — перекрытия) */
  const standY = (b, f) => floorRow(b, f) - 1;        /* где стоят ноги человечка на этаже f */
  const doorX = (b) => b.x0 + 6;                      /* дверь в задней стене первой комнаты, клетка по x */
  const roomX = (b, i) => b.x0 + 1 + i * RW;          /* левый край комнаты, клетка */
  const byId = (id) => list.find((b) => b.id === id) || null;
  /* на каком этаже стоит человечек внутри дома (или -1) */
  function floorOf(b, e) {
    if (e.x < b.x0 - .5 || e.x > b.x0 + b.w + .5) return -1;
    const y = Math.round(e.y);
    for (let f = 0; f <= b.nf; f++) if (Math.abs(y - standY(b, f)) <= 2) return f < b.nf ? f : -1;
    return -1;
  }
  function where(e) { for (const b of list) { const f = floorOf(b, e); if (f >= 0) return { b, f }; } return null; }
  /* место под дом шириной w и высотой h клеток недалеко от x (ищет вправо и влево). Земля может гулять на ±3 клетки —
     площадку потом выровняют; растения на месте стройки не мешают (их расчистят), вода и чужие дома — мешают */
  const plant = (i) => { const t = S.A.type[i]; return t === E.LEAF || t === E.SEED || t === E.CONE || t === E.FSEED || t === E.SPROUT || t === E.LITTER || t === E.SNOW || (t === E.WOOD && S.A.aux[i] !== 0); };
  function groundAt(x) {
    const A = S.A, W = S.W, H = S.H;
    for (let y = 8; y < H - 1; y++) {
      const i = y * W + x, t = A.type[i]; if (t === E.AIR || plant(i)) continue;
      if (KIND[t] === K.LIQUID || KIND[t] === K.GAS) return KIND[t] === K.GAS ? -2 : -1;
      return (KIND[t] === K.SOLID || KIND[t] === K.POWDER) ? y : -1;
    }
    return -1;
  }
  function findSite(x, w, h, maxD) {
    const A = S.A, W = S.W;
    for (let d = 0; d <= (maxD || 120); d += 3) for (const sg of [1, -1]) {
      if (!d && sg < 0) continue;
      const x0 = Math.round(x - w / 2 + sg * d); if (x0 < 4 || x0 + w > W - 4) continue;
      if (list.some((b) => x0 < b.x0 + b.w + 2 && x0 + w + 2 > b.x0)) continue;   /* дома — плотнее, как улица (раньше зазор 5: со временем деревне некуда было строить) */
      if (typeof Flight !== 'undefined' && Flight.blocks(x0, x0 + w)) continue;   /* на площадке летательных аппаратов не строят */
      if (S.camps && S.camps.some((c) => c.x > x0 - 12 && c.x < x0 + w + 12)) continue;
      if (typeof Works !== 'undefined' && Works.gardens && Works.gardens.some((g) => g.beds.some((q) => q.x > x0 - 5 && q.x < x0 + w + 5) || (g.wx != null && g.wx > x0 - 8 && g.wx < x0 + w + 8))) continue;   /* огород и поленницу не застраивают */   /* у горящего костра дом не строят: загорится */
      const gs = []; let ok = true;
      for (let k = 0; k < w && ok; k++) { const gk = groundAt(x0 + k); if (gk < 0) ok = false; else gs.push(gk); }
      if (!ok) continue;
      const srt = gs.slice().sort((a, b) => a - b), g = srt[srt.length >> 1];
      if (srt[srt.length - 1] - g > 3 || g - srt[0] > 3 || g - h < 6) continue;
      for (let k = 0; k < w && ok; k++) for (let y = g - h; y < Math.min(g, gs[k]); y++) { const i = y * W + x0 + k; if (A.type[i] !== E.AIR && !plant(i)) { ok = false; break; } }
      if (ok) return { x0, g, gs };
    }
    return null;
  }
  /* можно ли вырыть подвал под площадкой: на этаж вниз (и ещё 5 клеток под ним) сплошной грунт — без воды, пустот, шахт и чужих домов */
  function cellarOK(site, w) {
    const W = S.W, g = site.g; if (g + FH + 6 >= S.H - 2) return false;
    for (let x = site.x0; x < site.x0 + w; x++) for (let y = g + 2; y <= g + FH + 5; y++) {   /* верхние 2 ряда — неровная земля, их и так выровняют */ const t = S.A.type[y * W + x]; if (t === E.AIR || plant(y * W + x) || !(KIND[t] === K.SOLID || KIND[t] === K.POWDER) || t === E.WALL) return false; }
    if (typeof Works !== 'undefined' && Works.mines && Works.mines.some((m) => Math.abs(m.x0 - site.x0 - w / 2) < w + 10)) return false;
    return true;
  }
  /* выровнять площадку: ямы засыпать землёй, бугры срезать, растения убрать */
  function level(b, gs, h) {
    const W = S.W;
    for (let k = 0; k < b.w; k++) {
      const x = b.x0 + k, gk = gs ? gs[k] : b.g;
      for (let y = b.g; y < gk; y++) S.put(y * W + x, E.EARTH);
      for (let y = b.g - h; y < b.g; y++) { const i = y * W + x; if (S.A.type[i] !== E.AIR) S.put(i, E.AIR); }
    }
  }
  /* новый дом (пока стройплощадка): rooms — роли по порядку, снизу вверх и слева направо */
  function create(soc, site, nr, roles, style, roof) {
    const nf = Math.ceil(roles.length / nr), w = nr * RW + 2;
    const b = { id: nextId++, soc, x0: site.x0, g: site.g, nr, nf, w, style, roof, prog: 0, done: false, placed: 0, ver: 0, doors: {}, mask: '', name: '', cache: null, seed: (Math.random() * 1e6) | 0,
      rooms: roles.map((role, k) => ({ f: (k / nr) | 0, i: k % nr, role, owners: [] })) };
    /* эпоха (кампания): 0 — хижина каменного века (одна картинка, один этаж), 1 — дом с черепицей, 2 — современный дом */
    b.tier = typeof Era !== 'undefined' && Era.on ? Era.tier() : (() => { const sc = typeof Town !== 'undefined' && Town.byId(soc); return sc && sc.tier != null ? Math.max(1, sc.tier) : 1; })();   /* песочница — от деревянных домов */ b.kind = b.tier === 0 && nr === 1 ? 'hut' : b.tier === 2 ? 'modern' : null;   /* каменный век: маленький шалаш на одну комнату; огромная хижина-картинка (на несколько комнат) убрана — вместо неё обычный одноэтажный дом */
    if (b.kind === 'hut') b.hv = style === 'stone' ? 'cave' : (typeof Era !== 'undefined' && Era.idx === 0 ? 'hide' : 'straw');
    b.name = nameOf(b);
    level(b, site.gs, b.kind === 'hut' ? 38 : nf * FH + 2);
    if (site.cel && b.kind !== 'hut') {   /* подвал: стенки ямы обложены камнем, иначе земля осыпается внутрь */
      b.cel = 1; for (let y = b.g - FH; y <= b.g; y++) for (const x of [b.x0 - 1, b.x0 + b.w]) if (x > 1 && x < S.W - 2) { S.put(y * S.W + x, E.STONE); S.A.aux[y * S.W + x] = 0; }
      for (let x = b.x0; x < b.x0 + b.w; x++) { const i = b.g * S.W + x; if (KIND[S.A.type[i]] !== K.SOLID) S.put(i, E.STONE); }   /* и пол подвала */
    }
    list.push(b); bgDirty = true; return b;
  }
  function nameOf(b) {
    if (b.kind === 'hut') return b.hv === 'cave' ? 'Каменное жилище' : b.hv === 'straw' ? 'Соломенный дом' : 'Жилище из шкур';   /* в винительном так же: «заселился в жилище из шкур» */
    const rs = b.rooms.map((r) => r.role), uniq = [...new Set(rs)];
    if (uniq.length === 1) return uniq[0] === 'home' ? (b.rooms.length > 1 ? 'Большой дом' : 'Домик') : ROLES[uniq[0]].n;
    const civ = uniq.filter((r) => r !== 'home');
    if (civ.length === 1) return ROLES[civ[0]].n + ' с жильём';
    return 'Дом с ' + civ.map((r) => ROLES[r].ins).join(' и ');
  }
  /* клетки перекрытий по порядку укладки: этаж за этажом, слева направо */
  function slabCells(b) { const out = []; if (b.kind === 'hut') return out; for (let f = 1; f <= b.nf; f++) { const y = floorRow(b, f); for (let x = b.x0; x < b.x0 + b.w; x++) out.push(y * S.W + x); } return out; }
  /* стройка: prog 0..1; перекрытия кладутся по мере готовности, крыша и обстановка — в конце */
  function build(b, dp) {
    if (b.done) return true;
    b.prog = Math.min(1, b.prog + dp);
    const cells = slabCells(b), need = Math.min(cells.length, Math.floor(cells.length * Math.min(1, b.prog / .75)));
    while (b.placed < need) { const i = cells[b.placed++]; if (S.A.type[i] !== E.WOOD) S.put(i, E.WOOD); S.A.aux[i] = 0; }
    const stage = Math.floor(b.prog * 10); if (stage !== b.stage) { b.stage = stage; b.ver++; bgDirty = true; }
    if (b.prog >= 1) { b.done = true; b.ver++; bgDirty = true; return true; }
    return false;
  }
  function remove(b) { const k = list.indexOf(b); if (k >= 0) list.splice(k, 1); bgDirty = true; }
  /* разобрать дом (кампания: старое жильё прошлой эпохи) — перекрытия убираются, пыль; возвращает дерево (четверть досок) */
  function dismantle(b) {
    let n = 0; const W = S.W;
    for (const i of slabCells(b).slice(0, b.placed)) if (S.A.type[i] === E.WOOD && S.A.aux[i] === 0) { S.put(i, E.AIR); n++; }
    if (typeof Arms !== 'undefined' && Arms.puffs) for (let q = 0; q < 14; q++) Arms.puffs.push({ x: b.x0 + Math.random() * b.w, y: b.g - 2 - Math.random() * 14, vx: (Math.random() - .5) * .3, vy: -.05 - Math.random() * .1, r: 1 + Math.random() * 1.5, l: 50 + ((Math.random() * 30) | 0), L: 80, dust: 1 });
    remove(b); return Math.round(n / 4) + (b.kind === 'hut' ? 3 : 0);
  }
  /* разборка старого дома по кускам сверху вниз (кампания: дом прошлой эпохи) — за вызов один кусок.
     Возвращает [дерево, камень, разобран]; когда остаётся меньше трети — остаток разбирают целиком (dismantle) */
  function takeApart(b) {
    const C = b.ch;
    if (!C || !b.cache || C.left <= C.total * .3) { const w = dismantle(b); return [w, 0, true]; }
    let top = -1; for (let k = 0; k < C.has.length; k++) if (C.has[k] && C.alive[k]) { top = (k / C.nx) | 0; break; }
    if (top < 0) { const w = dismantle(b); return [w, 0, true]; }
    const row = []; for (let i = 0; i < C.nx; i++) { const k = top * C.nx + i; if (C.has[k] && C.alive[k]) row.push(k); }
    const k = row[(Math.random() * row.length) | 0], stone = C.mat[k] === 1, i = k % C.nx, cx = (b.cache.x + i * CH + 4) / 2, cy = (b.cache.y + top * CH + 4) / 2;
    killChunk(b, k, null);
    if (typeof Arms !== 'undefined' && Arms.puffs) for (let q = 0; q < 3; q++) Arms.puffs.push({ x: cx + (Math.random() - .5) * 3, y: cy + (Math.random() - .5) * 3, vx: (Math.random() - .5) * .3, vy: -.05 - Math.random() * .1, r: 1 + Math.random(), l: 40 + ((Math.random() * 30) | 0), L: 70, dust: 1 });
    return [!stone && Math.random() < .4 ? 1 : 0, stone && Math.random() < .4 ? 1 : 0, false];
  }
  /* шаг: двери закрываются, обломки летят; у готовых домов — огонь (раз в 6 тактов) и опора (раз в 12); у недостроенных —
     целы ли уложенные перекрытия. Перекрытия сверяются раз в полсекунды, чтобы доски рисовались только над целыми клетками */
  /* силуэт дома: стены и скат крыши (скат — 1 клетка вверх на 1 вбок, свес 4 клетки). Деревья не растут внутрь силуэта,
     а запас вокруг него неровный (0–2 клетки пятнами), поэтому крона у дома обрывается естественно — по стене и по скату, без ровного среза */
  function zone(b) {
    const roofCells = Math.ceil((b.w + 8) / 2) + 6;
    return { x0: b.x0 - 6, x1: b.x0 + b.w + 6, y0: floorRow(b, b.nf) - roofCells, y1: b.g };
  }
  const ragged = (x, y) => { let h = ((x >> 1) * 73856093) ^ ((y >> 1) * 19349663); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) % 3; };
  function inHouse(b, x, y, pad) {
    if (y > b.g) return false;
    const yT = floorRow(b, b.nf);
    if (y >= yT) return x >= b.x0 - pad && x <= b.x0 + b.w - 1 + pad;          /* стены */
    const Lc = b.x0 - 4, Rc = b.x0 + b.w + 3, u = Math.min(x - Lc, Rc - x);   /* под скатом крыши */
    return u >= -pad && y >= yT - u - 1 - pad;
  }
  function blocks(x, y) {
    for (const b of list) { if (!(b.prog > 0 || b.done)) continue; if (inHouse(b, x, y, ragged(x, y))) return true; }
    return false;
  }
  /* листва, ветки, ростки и семена, оказавшиеся внутри силуэта дома, убираются (стены дома — дерево без метки роста, их не трогаем) */
  function clearPlants(b) {
    const A = S.A, W = S.W, z = zone(b);
    for (let y = Math.max(1, z.y0); y <= Math.min(S.H - 2, z.y1 - 1); y++) for (let x = Math.max(1, z.x0); x <= Math.min(W - 2, z.x1); x++) {
      if (!inHouse(b, x, y, 0)) continue;
      const i = y * W + x, t = A.type[i];
      if (t === E.LEAF || t === E.SPROUT || t === E.SEED || t === E.CONE || t === E.FSEED || (t === E.WOOD && A.aux[i] !== 0)) S.put(i, E.AIR);
    }
  }
  /* стоит ли дом на земле: колонка держит, если сразу под фундаментом грунт и в нём хотя бы 3 клетки из 5 (тонкая корка над пустотой
     не держит). Держащих колонок — не меньше 60% ширины, и есть и у левого края, и у правого (не на одном столбике посередине или с краю).
     Земля ссыпалась — дом рушится вместе с ней: деревянный — кусками, как развалины; шалаш — падает деревянной глыбой; фундамент тоже падает */
  function grounded(b) {
    let cols = 0, ok = 0, L = false, R = false; const q = Math.max(2, b.w / 4);
    for (let x = b.x0 + 1; x < b.x0 + b.w - 1; x += 2) { cols++; if (!solidCell(x, b.g + 2)) continue; let n = 0; for (let y = b.g + 2; y <= b.g + 6; y++) if (solidCell(x, y)) n++;
      if (n >= 3) { ok++; if (x < b.x0 + q + 1) L = true; if (x > b.x0 + b.w - q - 2) R = true; } }
    return ok >= cols * .6 && L && R;
  }
  function sink(b, onCollapse) {
    for (let x = b.x0 - 1; x <= b.x0 + b.w; x++) for (let y = b.g - 1; y <= b.g + 2; y++) { const i = y * S.W + x, t = S.A.type[i]; if (x > 1 && x < S.W - 2 && t !== E.AIR && t !== E.WALL && (KIND[t] === K.SOLID || KIND[t] === K.POWDER)) S.launch(i, (Math.random() - .5) * .3, 0); }
    if (b.kind === 'hut') {   /* шалаш: каркас из жердей падает одной глыбой */
      remove(b); const cells = [], top = b.g - 10, cx = b.x0 + b.w / 2;
      for (let y = top; y < b.g - 1; y++) { const hw = Math.round((y - top + 2) * b.w / 26); for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) { const i = y * S.W + x; if (x > 1 && x < S.W - 2 && y > 1 && S.A.type[i] === E.AIR) { S.put(i, E.WOOD); cells.push(i); } } }
      if (cells.length && S.dropChunk) S.dropChunk(cells);
    } else b.ruin = true;
    if (onCollapse) onCollapse(b);
  }
  function step(sim, onCollapse) {
    S = sim;
    if (S.frame % 120 === 7) for (const b of list) if (b.prog > 0 || b.done) clearPlants(b);
    for (const b of list) for (const f in b.doors) if (b.doors[f] > 0 && --b.doors[f] === 0) { b.ver++; bgDirty = true; }
    debrisStep();
    for (let k = list.length - 1; k >= 0; k--) {
      const b = list[k];
      if (S.frame % 60 === 41 && (b.done || b.prog > .3) && !b.ruin && !grounded(b)) { sink(b, onCollapse); if (list[k] !== b) continue; }
      if (b.ch && b.cache) {
        if (S.frame % 6 === 0) fireStep(b);
        if (S.frame % 30 === 11) floodStep(b);
        if (S.frame % 20 === 13) loadStep(b);
        if (S.frame % 18 === 3) supportStep(b);
        if (S.frame % 240 === 117 && b.done && !b.ruin) wearStep(b);
        if (!b.ruin && b.ch.left < b.ch.total * .25) { b.ruin = true; if (onCollapse) onCollapse(b); }
        if (b.ch.left <= 0) { list.splice(k, 1); bgDirty = true; continue; }
      }
      if (S.frame % 30) continue;
      const cells = slabCells(b).slice(0, b.placed); if (!cells.length) continue;
      let ok = 0, mask = ''; for (let q = 0; q < cells.length; q++) { const w = S.A.type[cells[q]] === E.WOOD; if (w) ok++; if ((q & 3) === 0) mask += w ? 1 : 0; }
      if (mask !== b.mask) { b.mask = mask; b.ver++; }
      if (!b.done && ok < cells.length * .5) { list.splice(k, 1); bgDirty = true; if (onCollapse) onCollapse(b); }
    }
  }
  /* ---------- разрушение: дом поделён на куски 8x8 точек (4x4 клетки) ----------
     Куски горят (греются от огня рядом, обугливаются, сами поджигают соседей, осыпаются пеплом), отрываются, когда
     под ними и сбоку нет опоры, вылетают от взрывов. Оторванный кусок — летящий обломок с картинкой дома; упав, он
     становится клетками мира (дерево, камень, пепел). Когда целого остаётся меньше трети, дом считается разрушенным:
     жильцы теряют жильё, остальное осыпается. */
  const CH = 8, debris = [];
  function initChunks(b, bgc, fgc) {
    const nx = Math.ceil(bgc.width / CH), ny = Math.ceil(bgc.height / CH), A = bgc.getContext('2d').getImageData(0, 0, bgc.width, bgc.height).data, F = fgc.getContext('2d').getImageData(0, 0, fgc.width, fgc.height).data;
    const has = new Uint8Array(nx * ny), mat = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let n = 0;
      for (let y = j * CH; y < Math.min(bgc.height, j * CH + CH); y++) for (let x = i * CH; x < Math.min(bgc.width, i * CH + CH); x++) { const o = (y * bgc.width + x) * 4 + 3; if (A[o] > 40 || F[o] > 40) n++; }
      if (n < 10) continue;
      has[j * nx + i] = 1;
      /* из чего кусок: камень — фундамент и каменные комнаты, остальное — дерево */
      const lx = b.cache.x + i * CH + 4, ly = b.cache.y + j * CH + 4, f = Math.floor((b.g * 2 - ly) / (FH * 2)), ri = Math.floor((lx - b.x0 * 2 - 2) / (RW * 2));
      const r = b.rooms.find((q) => q.f === f && q.i === ri);
      /* камень: фундамент и цоколь (нижние 8 точек над землёй), каменные комнаты; угловые столбы — дерево, но горят втрое медленнее (2) */
      const post = lx < b.x0 * 2 + 5 || lx > (b.x0 + b.w) * 2 - 5;
      mat[j * nx + i] = ly >= b.g * 2 - 9 || (b.kind === 'hut' && b.hv === 'cave') || (r && (r.role === 'church' || b.style === 'stone')) ? 1 : post ? 2 : 0;
    }
    let total = 0; for (const v of has) total += v;
    b.ch = { nx, ny, has, mat, alive: has.slice(), heat: new Float32Array(nx * ny), char: new Uint8Array(nx * ny), total, left: total };
    const sv = b.chSave; b.chSave = null;   /* загруженная игра: какие куски уже выбиты и обуглены */
    if (sv && sv.nx === nx && sv.ny === ny) { let left = 0; for (let k = 0; k < nx * ny; k++) { b.ch.alive[k] = has[k] && sv.alive[k] ? 1 : 0; b.ch.char[k] = sv.char[k] | 0; left += b.ch.alive[k]; } b.ch.left = left; b.chDirty = true; }
  }
  /* разрушение рисуется от нетронутой копии (bg0/fg0): дыра — не квадрат куска, а рваный пролом. Поле «разрушенности»
     плавно тянется между соседними кусками (билинейно по сетке кусков) + шум по клеткам мира (2×2 точки): выше порога —
     пусто, полосой у края — тёмная обломанная кайма (сажа, сломанные доски). Обугленные целые куски затемняются. */
  const hash2 = (x, y, s0) => { let h = (x * 374761393 + y * 668265263 + s0 * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function applyChunks(b) {
    const C = b.ch, K = b.cache; if (!C || !K) return;
    const nx = C.nx, ny = C.ny; let anyDead = false, i0d = nx, i1d = -1, j0d = ny, j1d = -1;
    for (let k = 0; k < C.has.length; k++) if (C.has[k] && !C.alive[k]) { anyDead = true; const i = k % nx, j = (k / nx) | 0; if (i < i0d) i0d = i; if (i > i1d) i1d = i; if (j < j0d) j0d = j; if (j > j1d) j1d = j; }
    const dv = (i, j) => { if (i < 0 || j < 0 || i >= nx || j >= ny) return -1; const k = j * nx + i; return C.has[k] ? (C.alive[k] ? 0 : 1) : -1; };
    for (const [c, c0, back] of [[K.bg, K.bg0, true], [K.fg, K.fg0, false]]) {   /* back — задняя стена: держится дольше, в проломе видна тёмная разбитая стенка, а не небо */
      const x = c.getContext('2d');
      if (c0) { x.clearRect(0, 0, c.width, c.height); x.drawImage(c0, 0, 0); }
      if (anyDead) {
        /* только участок вокруг разрушенных кусков (поле разрушенности дальше одного куска от них — ноль) */
        const X0 = Math.max(0, (i0d - 1) * CH), Y0 = Math.max(0, (j0d - 1) * CH), Wr = Math.min(c.width, (i1d + 2) * CH) - X0, Hr = Math.min(c.height, (j1d + 2) * CH) - Y0;
        const id = x.getImageData(X0, Y0, Wr, Hr), d = id.data;
        for (let qy = 0; qy < Hr; qy++) {
          const py = qy + Y0, gy = (py + .5) / CH - .5, j0 = Math.floor(gy), fy = gy - j0;
          for (let qx = 0; qx < Wr; qx++) {
            const px = qx + X0, o = (qy * Wr + qx) * 4; if (!d[o + 3]) continue;
            const gx = (px + .5) / CH - .5, i0 = Math.floor(gx), fx = gx - i0;
            let s0 = 0, w = 0;
            const add = (i, j, ww) => { const v = dv(i, j); if (v >= 0 && ww > 0) { s0 += v * ww; w += ww; } };
            add(i0, j0, (1 - fx) * (1 - fy)); add(i0 + 1, j0, fx * (1 - fy)); add(i0, j0 + 1, (1 - fx) * fy); add(i0 + 1, j0 + 1, fx * fy);
            if (!w) continue; const v = s0 / w; if (v < .04) continue;
            const n = back ? hash2(px >> 2, py >> 3, (b.seed | 0) + 3) * .6 + hash2(px >> 3, py >> 2, (b.seed | 0) + 9) * .4 : hash2(px >> 1, py >> 1, b.seed | 0) * .6 + hash2(px >> 2, py >> 2, (b.seed | 0) + 7) * .4, val = v + (n - .5) * (back ? .5 : .6);   /* у задней стены пятна крупнее — обломки досок, а не крапинки */
            const cut = back ? .97 : .56;
            if (val > cut) d[o + 3] = 0;
            else if (val > .38) { const k = back ? Math.max(.18, .55 - (val - .38) * .9) : (val > .48 ? .32 : .55); d[o] = d[o] * k + 14; d[o + 1] = d[o + 1] * k + 8; d[o + 2] = d[o + 2] * k + 8; }   /* обломанная кромка; задняя стенка в проломе — тёмная, обугленная */
          }
        }
        x.putImageData(id, X0, Y0);
      }
      for (let k = 0; k < C.has.length; k++) {
        if (!C.has[k] || !C.alive[k] || !C.char[k]) continue; const i = k % nx, j = (k / nx) | 0;
        x.globalCompositeOperation = 'source-atop'; x.fillStyle = C.char[k] > 1 ? 'rgba(22,10,8,.78)' : 'rgba(40,18,10,.5)'; x.fillRect(i * CH, j * CH, CH, CH); x.globalCompositeOperation = 'source-over';
      }
    }
    K.glows = K.glowsAll.filter(([gx, gy, w, h]) => { const i = ((gx + w / 2) / CH) | 0, j = ((gy + h / 2) / CH) | 0, k = j * nx + i; return !C.has[k] || (C.alive[k] && !C.char[k]); });
  }
  /* картинка куска для обломка (до того, как он вырезан из кэша) */
  function chunkImg(b, k) {
    const C = b.ch, i = k % C.nx, j = (k / C.nx) | 0, c = document.createElement('canvas'); c.width = c.height = CH; const x = c.getContext('2d');
    x.drawImage(b.cache.bg0 || b.cache.bg, i * CH, j * CH, CH, CH, 0, 0, CH, CH); x.drawImage(b.cache.fg0 || b.cache.fg, i * CH, j * CH, CH, CH, 0, 0, CH, CH);
    { const id = x.getImageData(0, 0, CH, CH), d = id.data, sd = (b.seed | 0) + k * 31;   /* обломок неровной формы: рваный край по клеткам 2×2, тёмная кромка */
      for (let py = 0; py < CH; py++) for (let px = 0; px < CH; px++) { const o = (py * CH + px) * 4, dx = (px >> 1) - 1.5, dy = (py >> 1) - 1.5, r = Math.hypot(dx, dy), lim = 1.4 + hash2(px >> 1, py >> 1, sd) * 1.4;
        if (r > lim) d[o + 3] = 0; else if (r > lim - .8) { d[o] *= .5; d[o + 1] *= .5; d[o + 2] *= .5; } }
      x.putImageData(id, 0, 0); }
    if (C.char[k]) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(30,14,10,.6)'; x.fillRect(0, 0, CH, CH); }
    return c;
  }
  const chunkCells = (b, k) => { const C = b.ch, i = k % C.nx, j = (k / C.nx) | 0; return { x0: Math.floor((b.cache.x + i * CH) / 2), y0: Math.floor((b.cache.y + j * CH) / 2) }; };
  /* кусок погиб: убрать из кэша, доски перекрытий в нём — тоже; fly — улетает обломком с такой скоростью */
  function killChunk(b, k, fly, burnt) {
    const C = b.ch; if (!C.alive[k]) return;
    const img2 = fly && debris.length < 500 ? chunkImg(b, k) : null;
    C.alive[k] = 0; C.left--;
    const { x0, y0 } = chunkCells(b, k), W = S.W;
    for (let y = y0; y < y0 + 4; y++) for (let x = x0; x < x0 + 4; x++) { if (x < 1 || x >= W - 1 || y < 1 || y >= S.H - 1) continue; const i = y * W + x; if (S.A.type[i] === E.WOOD && S.A.aux[i] === 0 && isSlab(b, x, y)) S.put(i, E.AIR); }
    if (burnt && Math.random() < .6) { for (let q = 0; q < 1; q++) { const x = x0 + ((Math.random() * 4) | 0), y = y0 + 3; const i = y * W + x; if (x > 0 && x < W - 1 && S.A.type[i] === E.AIR) S.put(i, E.ASH); } }
    if (fly && typeof Arms !== 'undefined' && Arms.puffs) { const i = k % C.nx, j = (k / C.nx) | 0, cx = (b.cache.x + i * CH + 4) / 2, cy = (b.cache.y + j * CH + 4) / 2; for (let q = 0; q < 3; q++) Arms.puffs.push({ x: cx + (Math.random() - .5) * 3, y: cy + (Math.random() - .5) * 3, vx: (Math.random() - .5) * .3, vy: -.05 - Math.random() * .1, r: 1 + Math.random(), l: 40 + ((Math.random() * 30) | 0), L: 70, dust: 1 }); }   /* пыль от пролома */
    if (img2) { const i = k % C.nx, j = (k / C.nx) | 0; debris.push({ cv: img2, x: b.cache.x + i * CH, y: b.cache.y + j * CH, vx: fly[0], vy: fly[1], r: 0, vr: (Math.random() - .5) * .2, mat: burnt || C.char[k] ? 3 : C.mat[k] === 1 ? 1 : 0, t: 0 }); }
    b.chDirty = true; b.cache.tint = {}; bgDirty = true;   /* перерисовка разрушения — один раз за кадр (drawFg/drawBg) */
  }
  const isSlab = (b, x, y) => b.kind !== 'hut' && x >= b.x0 && x < b.x0 + b.w && (b.g - y) % FH === 0 && y < b.g && y >= b.g - b.nf * FH;
  const hotAt = (x, y) => { if (x < 1 || x >= S.W - 1 || y < 1 || y >= S.H - 1) return false; const i = y * S.W + x, t = S.A.type[i]; return t === E.FIRE || t === E.LAVA || S.A.burn[i] !== 0; };   /* горячий воздух не считаем: иначе пламя перескакивает через всю комнату */
  const solidCell = (x, y) => { if (x < 1 || x >= S.W - 1 || y < 1) return true; if (y >= S.H - 1) return true; const t = S.A.type[y * S.W + x]; return t !== E.AIR && (KIND[t] === K.SOLID || KIND[t] === K.POWDER); };
  /* огонь: раз в 6 тактов */
  function fireStep(b) {
    const C = b.ch, W = S.W;
    for (let k = 0; k < C.has.length; k++) {
      if (!C.alive[k]) continue;
      const { x0, y0 } = chunkCells(b, k);
      let hot = false; for (let y = y0 - 1; y <= y0 + 4 && !hot; y++) for (let x = x0 - 1; x <= x0 + 4; x++) if (hotAt(x, y)) { hot = true; break; }
      const wood = C.mat[k] !== 1, slow = C.mat[k] === 2 ? .35 : 1;
      if (hot) C.heat[k] += (wood ? .22 : .03) * slow; else if (!C.char[k] && C.heat[k] > 0) C.heat[k] = Math.max(0, C.heat[k] - .03);
      if (C.char[k]) {
        C.heat[k] += (wood ? .13 : .03) * slow;   /* горит сам: кусок прогорает секунд за 15 */
        if (C.char[k] === 1 && Math.random() < .07) { const x = x0 + ((Math.random() * 4) | 0), y = y0 + ((Math.random() * 4) | 0), i = y * W + x; if (x > 0 && x < W - 1 && S.A.type[i] === E.AIR) S.put(i, E.FIRE); }
        const i = k % C.nx, j = (k / C.nx) | 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= C.nx || jj >= C.ny) continue; const q = jj * C.nx + ii; if (C.alive[q]) C.heat[q] += (dj === -1 ? .09 : .035) * (C.mat[q] === 1 ? .2 : C.mat[q] === 2 ? .35 : 1); }   /* огонь ползёт по дереву, вверх быстрее */
        if (C.heat[k] > 12 && C.char[k] === 1) { C.char[k] = 2; b.chDirty = true; b.cache.tint = {}; bgDirty = true; }
        if (C.heat[k] >= 22) killChunk(b, k, Math.random() < .35 ? [(Math.random() - .5) * .4, 0] : null, true);
      } else if (C.heat[k] >= 5) { C.char[k] = 1; b.chDirty = true; b.cache.tint = {}; bgDirty = true; }
    }
  }
  /* износ: со временем дом понемногу ветшает — изредка отваливается кусок с края (крыша и стены, не фундамент);
     заброшенный дом ветшает втрое быстрее. Строители чинят повреждённые дома (Life: repair) */
  function wearStep(b) {
    const C = b.ch, live = lived(b), p = live ? .028 : .085; if (Math.random() > p) return;
    if (live && C.left < C.total * .92) return;   /* жилой дом ветшает лишь слегка — дальше его чинят, а не ждут развалин */
    const edge = [];
    for (let k = 0; k < C.has.length; k++) {
      if (!C.alive[k]) continue; const i = k % C.nx, j = (k / C.nx) | 0; if (j >= C.ny - 2) continue;
      { const { x0, y0 } = chunkCells(b, k); let sl = false; for (let y = y0; y < y0 + 4 && !sl; y++) for (let x = x0; x < x0 + 4; x++) if (isSlab(b, x, y)) { sl = true; break; } if (sl) continue; }   /* перекрытия от времени не выпадают — иначе этаж «разрушен» и жильцы на улице */
      if ([[1, 0], [-1, 0], [0, -1], [0, 1]].some(([di, dj]) => { const ii = i + di, jj = j + dj; return ii < 0 || jj < 0 || ii >= C.nx || jj >= C.ny || !C.alive[jj * C.nx + ii]; })) edge.push(k);
    }
    if (!edge.length) return;
    const k = edge[(Math.random() * edge.length) | 0];
    killChunk(b, k, [(Math.random() - .5) * .3, .1]);
  }
  /* вес воды: куски дома глубоко под водой (10+ клеток над ними) выламывает — чем глубже, тем чаще; первый раз — в летопись */
  function floodStep(b) {
    const C = b.ch, W = S.W; let hit = 0;
    for (let k = 0; k < C.has.length; k++) {
      if (!C.alive[k]) continue;
      const { x0, y0 } = chunkCells(b, k), x = x0 + 2; let y = y0 + 3, d = 0;
      if (x < 1 || x >= W - 1 || y < 1 || y >= S.H - 1) continue;
      const wt = (yy) => { const t = S.A.type[yy * W + x]; return t === E.WATER || t === E.BRINE; };
      if (!wt(y) && !wt(y0 - 1)) continue;
      for (let yy = y; yy > 1 && d < 60; yy--) { if (wt(yy)) d++; else if (yy < y0) break; }
      if (d < 10 || Math.random() > .012 * (d / 10)) continue;
      killChunk(b, k, [(Math.random() - .5) * .4, .05]); hit++;
    }
    if (hit && !b.flooded) { b.flooded = true; if (typeof Town !== 'undefined' && Town.note) Town.note((b.done ? b.name : 'Стройку') + ' затопило — вода ломает стены', Town.byId(b.soc), true); }
  }
  /* вес сверху: над куском стены лежит толща сыпучего или камня (не сам дом, не живое дерево) — перекрытие трещит.
     Вес = сумма плотностей клеток столбом над куском (песок 1,6, земля 1,5, камень 3, вода — вполовину).
     От ~14 (метр песка в 9 клеток) кусок может выломиться, чем тяжелее — тем быстрее; завал проваливается внутрь
     и давит следующий этаж */
  function loadStep(b) {
    const C = b.ch, W = S.W, T = S.A.type; let hit = 0;
    for (let k = 0; k < C.has.length; k++) {
      if (!C.alive[k]) continue;
      const { x0, y0 } = chunkCells(b, k); let L = 0;
      for (const x of [x0 + 1, x0 + 2]) {
        if (x < 1 || x >= W - 1) continue; let l = 0;
        for (let y = y0 + 3, n = 0; y > 1 && n < 90; y--, n++) {
          const t = T[y * W + x];
          if (t === E.AIR || KIND[t] === K.GAS) { if (y < y0) break; continue; }
          if (isSlab(b, x, y) || t === E.LEAF || (t === E.WOOD && S.A.aux[y * W + x] !== 0)) { if (y < y0 && t !== E.WOOD) break; continue; }
          l += KIND[t] === K.LIQUID ? DENS[t] * .5 : DENS[t];
        }
        if (l > L) L = l;
      }
      if (L < 14 || Math.random() > .02 * Math.pow(L / 14, 1.6)) continue;
      killChunk(b, k, [(Math.random() - .5) * .6, .3]); hit++;
    }
    if (hit && !b.crushed) { b.crushed = true; if (typeof Town !== 'undefined' && Town.note) Town.note((b.done ? b.name : 'Стройку') + ' придавило — завал ломает перекрытия', Town.byId(b.soc), true); }
  }
  /* опора: от кусков, что стоят на земле, по соседям; всё, до чего не дойти, понемногу отрывается и падает (сначала нижнее) */
  function supportStep(b) {
    const C = b.ch, seen = new Uint8Array(C.has.length), q = [];
    for (let k = 0; k < C.has.length; k++) {
      if (!C.alive[k]) continue; const j = (k / C.nx) | 0, bot = b.cache.y + (j + 1) * CH;
      if (bot < b.g * 2 - 2) continue;
      const { x0 } = chunkCells(b, k); let g = false; for (let x = x0; x < x0 + 4; x++) if (solidCell(x, b.g) || solidCell(x, b.g + 1)) { g = true; break; }
      if (g) { seen[k] = 1; q.push(k); }
    }
    while (q.length) { const k = q.pop(), i = k % C.nx, j = (k / C.nx) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= C.nx || jj >= C.ny) continue; const n = jj * C.nx + ii; if (C.alive[n] && !seen[n]) { seen[n] = 1; q.push(n); } } }
    const loose = []; for (let k = 0; k < C.has.length; k++) if (C.alive[k] && !seen[k]) loose.push(k);
    loose.sort((a, c) => ((c / C.nx) | 0) - ((a / C.nx) | 0));
    const n = b.ruin ? 6 : 3; for (let t = 0; t < Math.min(n, loose.length); t++) killChunk(b, loose[t], [(Math.random() - .5) * .5, Math.random() * .4]);
    /* развалины: остальное осыпается тоже */
    if (b.ruin && !loose.length) { const al = []; for (let k = 0; k < C.has.length; k++) if (C.alive[k]) al.push(k); al.sort((a, c) => ((a / C.nx) | 0) - ((c / C.nx) | 0)); for (let t = 0; t < Math.min(4, al.length); t++) killChunk(b, al[t], [(Math.random() - .5) * .8, -Math.random() * .5]); }
  }
  /* взрыв, молния, метеорит (вызывается из Sim.blast): куски в радиусе вылетают, рядом — загораются */
  function blast(cx, cy, R, power) {
    for (const b of list) {
      const C = b.ch; if (!C || !b.cache) continue;
      if (cx < b.x0 - R - 6 || cx > b.x0 + b.w + R + 6) continue;
      for (let k = 0; k < C.has.length; k++) {
        if (!C.alive[k]) continue; const { x0, y0 } = chunkCells(b, k), dx = x0 + 2 - cx, dy = y0 + 2 - cy, d = Math.hypot(dx, dy);
        if (d < R * 1.25 + 2) { const s = (1.6 + power * 2.2) * (1 - d / (R * 1.25 + 3)) + .4, n = d || 1; killChunk(b, k, [dx / n * s * 2 + (Math.random() - .5), dy / n * s * 2 - 1.2 * s]); }
        else if (d < R + 4 && !C.mat[k]) C.heat[k] += 2.5 * power;
      }
    }
  }
  /* обломки: летят, крутятся, отскакивают, падая на людей — ранят; упав, становятся клетками */
  function debrisStep() {
    for (let n = debris.length - 1; n >= 0; n--) {
      const d = debris[n]; d.t++;
      d.vy = Math.min(5, d.vy + .14); d.vx *= .995; d.r += d.vr;
      const nx = d.x + d.vx, ny = d.y + d.vy, cx = Math.floor((nx + 4) / 2), by = Math.floor((ny + 8) / 2);
      if (solidCell(Math.floor((nx + (d.vx > 0 ? 8 : 0)) / 2), Math.floor((d.y + 4) / 2))) d.vx = -d.vx * .3;
      if (d.vy > 0 && (solidCell(cx, by) || d.t > 900)) {
        if (d.vy > 2.4 && Math.random() < .6) { d.vy = -d.vy * .28; d.vx *= .55; d.vr *= .5; continue; }
        settle(d, cx, by - 1); debris.splice(n, 1); continue;
      }
      d.x += d.vx; d.y = ny;
      /* по людям */
      const sp = Math.hypot(d.vx, d.vy);
      if (sp > 1.6 && S.ents) for (const e of S.ents) { if (e.dying || e.hitBy === d || e.para || e.noDebris > S.frame) continue; if (Math.abs(e.x - cx) < 2 && by > e.y - 13 && by <= e.y + 1) { e.hitBy = d; e.hp -= 9 * sp; e.hurt = 12; e.stun = Math.max(e.stun || 0, 10); e.kx = (e.kx || 0) + d.vx * .3; if (e.hp <= 0 && S.die) S.die(e, 'crush', 'завалило обломками'); } }
      if (d.y > S.H * 2 + 20) debris.splice(n, 1);
    }
  }
  function settle(d, x, y) {
    const W = S.W, t = d.mat === 1 ? E.STONE : d.mat === 2 ? E.METAL : d.mat === 3 ? E.ASH : E.WOOD;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, -1]]) {
      const xx = x + dx, yy = y + dy; if (xx < 1 || xx >= W - 1 || yy < 1 || yy >= S.H - 1) continue;
      const i = yy * W + xx; if (S.A.type[i] === E.AIR && (dy === 0 || Math.random() < .5)) { S.put(i, t); if (t === E.WOOD) S.A.aux[i] = 0; }
    }
  }
  function drawDebris(c, amb) {
    if (!debris.length) return;
    const br = (amb[0] + amb[1] + amb[2]) / 3; if (br < .97) c.filter = 'brightness(' + br.toFixed(2) + ')';
    for (const d of debris) { c.save(); c.translate(Math.round(d.x + 4), Math.round(d.y + 4)); c.rotate(d.r); c.drawImage(d.cv, -4, -4); c.restore(); }
    c.filter = 'none';
  }
  function useDoor(b, f0, f1) { b.doors[f0] = 26; b.doors[f1] = 26; b.ver++; bgDirty = true; }
  /* цел ли этаж: пол под дверью и бóльшая часть перекрытия на месте (первый этаж — земля) */
  function floorOK(b, f) {
    if (!b || b.ruin) return false; if (f === 0) return true;
    const row = floorRow(b, f), W = S.W, dx = doorX(b);
    for (let x = dx - 1; x <= dx + 2; x++) if (S.A.type[row * W + x] !== E.WOOD) return false;
    let n = 0; for (let x = b.x0; x < b.x0 + b.w; x++) if (S.A.type[row * W + x] === E.WOOD) n++;
    return n > b.w * .6;
  }
  /* повреждён ли дом (выбиты или сгорели куски, но ещё не развалины) */
  const damaged = (b) => !!(b && b.done && !b.ruin && b.ch && b.ch.left < b.ch.total);
  /* для вывески: заметно повреждён — пробит этаж или выбито больше десятой части */
  /* есть ли что чинить на самом деле: выбитый кусок, засыпанный землёй, не починить — к такому дому не ходят */
  const fixable = (b) => damaged(b) && repair(b, 1, true) > 0;
  const hurt = (b) => damaged(b) && (b.ch.left < b.ch.total * .9 || Array.from({ length: b.nf || 1 }, (_, f) => f).some((f) => !floorOK(b, f)));
  /* ремонт: возвращает n кусков, примыкающих к целым и не занятых чужими клетками; перекрытия в них кладутся заново */
  function repair(b, n, dry) {
    const C = b.ch; if (!C) return 0; let done = 0;
    for (let k = 0; k < C.has.length && done < n; k++) {
      if (!C.has[k] || C.alive[k]) continue;
      const i = k % C.nx, j = (k / C.nx) | 0;
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([di, dj]) => { const ii = i + di, jj = j + dj; return ii >= 0 && jj >= 0 && ii < C.nx && jj < C.ny && C.alive[jj * C.nx + ii]; })) continue;
      const { x0, y0 } = chunkCells(b, k);
      let blocked = false; for (let y = y0; y < y0 + 4 && !blocked; y++) for (let x = x0; x < x0 + 4; x++) { const t = S.A.type[y * S.W + x]; if (t !== E.AIR && !isSlab(b, x, y) && (KIND[t] === K.SOLID || KIND[t] === K.POWDER) && t !== E.ASH) { blocked = true; break; } }
      if (blocked) continue;
      if (dry) { done++; continue; }
      for (let y = y0; y < y0 + 4; y++) for (let x = x0; x < x0 + 4; x++) { const q = y * S.W + x; if (isSlab(b, x, y) && S.A.type[q] !== E.WOOD) { S.put(q, E.WOOD); S.A.aux[q] = 0; } else if (S.A.type[q] === E.ASH) S.put(q, E.AIR); }
      C.alive[k] = 1; C.char[k] = 0; C.heat[k] = 0; C.left++; done++;
    }
    if (done && !dry) { b.ver++; bgDirty = true; }
    return done;
  }
  function clear() { list.length = 0; debris.length = 0; bgDirty = true; }
  /* после смены размера окна мир пересэмплирован: дома переезжают и перекрытия кладутся заново */
  function rescale(kx, ky) {
    debris.length = 0;
    for (const b of list) {
      b.x0 = Math.max(4, Math.min(S.W - b.w - 4, Math.round(b.x0 * kx))); b.g = Math.round(b.g * ky);
      /* старые перекрытия при пересэмплировании мира съехали в масштабе — внутри дома остаются только настоящие */
      for (let y = Math.max(1, b.g - b.nf * FH - 4); y < b.g; y++) for (let x = b.x0 - 1; x <= b.x0 + b.w; x++) { const i = y * S.W + x; if (S.A.type[i] === E.WOOD && S.A.aux[i] === 0 && !isSlab(b, x, y)) S.put(i, E.AIR); }
      const cells = slabCells(b).slice(0, b.placed); for (const i of cells) if (S.A.type[i] !== E.WOOD) { S.put(i, E.WOOD); S.A.aux[i] = 0; }
      b.ver++;
    }
    bgDirty = true;
  }

  /* ---------- обстановка комнат: детали и где они стоят (x — точек от левого края комнаты, y — от потолка; fl — стоит на полу) ---------- */
  const LAYOUT = {
    bed: { full: [['win_shut', 9, 4], ['picture', 30, 6], ['bed', 3, 0, 1], ['chest', 30, 0, 1], ['lantern', 22, 0], ['plant_hang', 42, 0]],
      door: [['win_shut', 26, 4], ['bed', 22, 0, 1], ['lantern', 38, 0]] },
    living: { full: [['fireplace', 2, 0, 1], ['pans', 31, 5], ['stool', 32, 0, 1], ['plant', 44 - 14, 0, 1, 'skip'], ['lantern', 22, 0]],
      door: [['fireplace', 20, 0, 1], ['lantern', 37, 0]] },
    library: { full: [['shelf_books', 2, 4], ['shelf_books2', 4, 15], ['shelf_books', 22, 4], ['table', 18, 0, 1], ['lamp', 26, -11, 1], ['stool2', 6, 0, 1], ['plant', 34, 0, 1, 'skip']],
      door: [['shelf_books', 22, 3], ['shelf_books2', 26, 14], ['table', 21, 0, 1], ['lamp', 30, -11, 1]] },
    church: { full: [['banner', 2, 2], ['win_stained', 16, 3], ['candles2', 36, 9], ['bench', 4, 0, 1], ['stool', 33, 0, 1], ['crystal', 34.5, -16, 1]],
      door: [['win_stained', 24, 2], ['bench', 21, 0, 1], ['candles2', 37, 8]] },
    tavern: { full: [['lantern', 9, 0], ['shelf_jars', 17, 5], ['barrel', 2, 0, 1], ['barrel2', 2, -13, 1], ['table2', 16, 0, 1], ['jug', 19, -11, 1], ['apples', 30, -11, 1], ['stool2', 37, 0, 1], ['flag_red', 41, 3, 0, 'skip']],
      door: [['shelf_jars', 22, 5], ['table2', 21, 0, 1], ['jug', 24, -11, 1], ['apples', 34, -11, 1], ['lantern', 40, 0]] },
    workshop: { full: [['pans', 4, 5], ['lantern_wall', 34, 4], ['chest', 2, 0, 1], ['table', 18, 0, 1], ['apples', 22, -11, 1], ['barrel2', 33, 0, 1], ['sack', 22 + 8, -11, 1, 'skip']],
      door: [['pans', 26, 5], ['barrel2', 21, 0, 1], ['sack', 35, 0, 1]] }
  };
  const BLANKET = ['#c8444e', '#4a78c8', '#5aa85a', '#c878c8', '#e0a040', '#6a5ac8'];
  function bed(c, x, y, col) {   /* кровать 24x9 рисуется кодом: на листах её нет отдельной деталью */
    const R = (xx, yy, w, h, s) => { c.fillStyle = s; c.fillRect(x + xx, y + yy, w, h); };
    R(0, 0, 3, 9, '#3a2010'); R(1, 1, 1, 7, '#8a5430');                  /* изголовье */
    R(21, 3, 3, 6, '#3a2010'); R(22, 4, 1, 4, '#8a5430');                /* изножье */
    R(2, 4, 20, 3, '#3a2010'); R(2, 4, 19, 2, '#f2e8d4');                /* матрас */
    R(3, 2, 6, 3, '#3a2010'); R(3, 2, 5, 2, '#fffaf0');                  /* подушка */
    R(9, 3, 12, 4, '#3a2010'); R(9, 3, 12, 3, col); R(9, 3, 12, 1, 'rgba(255,255,255,.35)');   /* одеяло */
    R(2, 7, 20, 1, '#5a3218'); R(3, 8, 2, 1, '#3a2010'); R(19, 8, 2, 1, '#3a2010');
  }
  function put(c, k, x, y) { const im = img[k]; if (im && im.complete) c.drawImage(im, Math.round(x), Math.round(y)); return im; }
  /* обстановка одной комнаты; rx, ceil, floor — точки на холсте дома */
  function furnish(c, b, r, rx, ceil, floor, hasDoor, glows) {
    const cel = b.cel && r.f === 0;   /* подвал: спальня без окон */
    const kind = r.role === 'home' ? (!cel && r.f === (b.cel ? 1 : 0) && b.rooms.some((q) => q.role === 'home' && q.f > r.f) ? 'living' : 'bed') : r.role;
    const L = LAYOUT[kind][hasDoor ? 'door' : 'full'];
    for (const [k, x, y, fl, opt] of L) {
      if (opt === 'skip' || (cel && k.startsWith('win'))) continue;
      if (k === 'bed') { const o = S && Life.byId ? null : null; bed(c, rx + x, floor - 9, BLANKET[(b.seed + r.i + r.f * 2) % BLANKET.length]); continue; }
      const im = img[k]; if (!im || !im.complete) continue;
      const px = rx + x, py = fl ? floor - im.height + y : ceil + y;
      c.drawImage(im, Math.round(px), Math.round(py));
      if (k.startsWith('win')) glows.push([px + 2, py + 2, im.width - 4, im.height - 4, 1]);
      if (k === 'lantern' || k === 'lamp' || k === 'lantern_wall' || k === 'candles2' || k === 'fireplace') glows.push([px, py, im.width, im.height, k === 'fireplace' ? 2 : 3]);
    }
    if (kind === 'living') r.chim = rx + (hasDoor ? 20 : 2) + 6;
    if (r.school) {   /* школа при доме: грифельная доска на стене с мелом */
      const bx = Math.round(rx + (hasDoor ? 30 : 27)), by = Math.round(ceil + 5), R = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(bx + x, by + y, w, h); };
      R(-1, -1, 15, 10, '#1a0f0c'); R(0, 0, 13, 8, '#6a4424'); R(1, 1, 11, 6, '#24402e'); R(2, 2, 4, 1, '#d8e0d0'); R(7, 2, 3, 1, '#b8c4b0'); R(2, 4, 2, 1, '#b8c4b0'); R(5, 4, 5, 1, '#d8e0d0'); R(3, 8, 7, 1, '#4a2c18');
    }
  }

  /* ---------- отрисовка одного дома в два кэша: фон (стены, окна, мебель) и передний план (перекрытия, столбы, крыша) ---------- */
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; };
  /* знамя: кованая перекладина с навершиями, полотнище с каймой, золотая полоса и ромб-герб, низ «ласточкин хвост» */
  function banner(c, cx, y, col) {
    const R = (x, yy, w, h, f) => { c.fillStyle = f; c.fillRect(x, yy, w, h); };
    const ink = '#1a0f1c', gold = '#e8b04a', L = cx - 3, Wd = 7, H = 11;   /* 7×11 точек */
    R(cx - 5, y, 11, 2, ink); R(cx - 4, y, 9, 1, gold);   /* перекладина */
    for (let r = 0; r < H; r++) {
      const yy = y + 2 + r, n = r >= H - 3 ? r - (H - 3) + 1 : 0;   /* вырез «ласточкин хвост» */
      const seg = (x0, x1) => { if (x1 <= x0) return; R(x0 - 1, yy, x1 - x0 + 2, 1, ink); R(x0, yy, x1 - x0, 1, col); };
      if (!n) seg(L, L + Wd); else { seg(L, cx - n + 1); seg(cx + n, L + Wd); }
      R(L, yy, 1, 1, shade(col, .3)); R(L + Wd - 1, yy, 1, 1, shade(col, -.35));
    }
    R(L, y + 3, Wd, 1, gold);   /* золотая полоса */
    R(cx, y + 5, 1, 1, gold); R(cx - 1, y + 6, 3, 1, gold); R(cx, y + 7, 1, 1, gold);   /* ромб-герб */
  }
  /* то же знамя картинкой для меню (Жители, Общества): цвет — цвет общества, как на домах */
  const banIcons = {};
  function bannerIcon(col) { if (banIcons[col]) return banIcons[col]; const c = document.createElement('canvas'); c.width = 12; c.height = 15; banner(c.getContext('2d'), 6, 1, col); return banIcons[col] = c.toDataURL(); }
  function roofBox(b) { const L = b.x0 * 2 - 8, R = (b.x0 + b.w) * 2 + 8, half = (R - L) >> 1; return { L, R, half, h: Math.round(half * RS) + 10 }; }
  /* ---------- хижина каменного века: целая картинка с листа (huts_stone.webp), людям видно нутро — очаг, лежанку, шкуры ---------- */
  const HUT_FIRE = { hide: [.35, .82], straw: [.30, .84], cave: [.32, .83] };
  function renderHut(b) {
    const im = img['hut_' + b.hv + '_s'] || img['hut_' + b.hv], ok   /* всегда обычный шалаш: большая картинка была у многокомнатных шалашей из старых сохранений */ = im && im.complete && im.width;
    const iw = ok ? im.width : b.w * 2 + 16, ih = ok ? im.height : 60, cxp = (b.x0 + b.w / 2) * 2, bot = b.g * 2 + 5;
    const left = Math.round(cxp - iw / 2) - 4, top = bot - ih - 8, W2 = iw + 8, H2 = ih + 12;
    const mk = () => { const c = document.createElement('canvas'); c.width = W2; c.height = H2; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
    const [bgc, bg] = mk(), [fgc] = mk(), glows = [], x0 = 4, y0 = 8;
    if (ok) {
      if (b.done) bg.drawImage(im, x0, y0);
      else {   /* стройка: бледный контур будущей хижины, собирается снизу вверх, поверх — жерди */
        bg.globalAlpha = .2; bg.drawImage(im, x0, y0); bg.globalAlpha = 1;
        const hh = Math.round(ih * Math.min(1, b.prog / .9)); if (hh > 0) bg.drawImage(im, 0, ih - hh, iw, hh, x0, y0 + ih - hh, iw, hh);
        bg.fillStyle = 'rgba(150,104,60,.9)'; for (let k = 0; k < 5; k++) { const x = Math.round(x0 + iw * (.14 + k * .18)); bg.fillRect(x, y0 + Math.round(ih * .2), 1, Math.round(ih * .8)); }
      }
    }
    if (b.done) { const f = HUT_FIRE[b.hv] || HUT_FIRE.hide; glows.push([Math.round(x0 + iw * f[0]) - 4, Math.round(y0 + ih * f[1]) - 6, 8, 8, 2]); }
    b.smoke = b.done && b.hv !== 'cave' ? [left + x0 + Math.round(iw / 2), top + y0 + 4] : null;
    const cl = (cv) => { const q = document.createElement('canvas'); q.width = cv.width; q.height = cv.height; q.getContext('2d').drawImage(cv, 0, 0); return q; };
    b.cache = { bg: bgc, fg: fgc, bg0: cl(bgc), fg0: cl(fgc), x: left, y: top, glows, glowsAll: glows, ver: b.ver, tint: {} };
    if (b.done && ready) { if (!b.ch) initChunks(b, bgc, fgc); applyChunks(b); b.chDirty = false; }
  }
  /* ---------- современный дом: комнаты — интерьеры с листа (houses_modern.webp), бетонные перекрытия, деревянная обшивка по краям ---------- */
  function panelOf(b, r) {
    if (r.role === 'library') return 'p_books'; if (r.role === 'church') return 'p_cry'; if (r.role === 'tavern') return 'p_kit'; if (r.role === 'workshop') return 'p_din';
    const living = r.f === 0 && b.rooms.some((q) => q.role === 'home' && q.f > 0);
    if (living) return r.i === 0 ? 'p_liv' : 'p_din';
    return ['p_bed0', 'p_bed1', 'p_bed2'][(b.seed + r.i + r.f) % 3];
  }
  function mcol(c, x, y0, y1, w) {   /* колонна с деревянной обшивкой */
    const h = y1 - y0; if (h <= 0) return;
    c.fillStyle = '#2a1c16'; c.fillRect(x - 1, y0, w + 2, h);
    for (let k = 0; k < w; k++) { c.fillStyle = k === 0 ? '#d29a62' : k === w - 1 ? '#7c4a2a' : (k & 1) ? '#a86c3e' : '#b87c48'; c.fillRect(x + k, y0, 1, h); }
  }
  function mslab(c, x, y, w) {   /* бетонная плита перекрытия */
    c.fillStyle = '#2a2430'; c.fillRect(x, y - 1, w, 6);
    c.fillStyle = '#f0eadf'; c.fillRect(x, y, w, 1); c.fillStyle = '#ddd5c8'; c.fillRect(x, y + 1, w, 2); c.fillStyle = '#b4aa9c'; c.fillRect(x, y + 3, w, 1);
  }
  /* крыша нового времени: плоская плита с солнечной панелью и цветником или односкатная из тёмного сланца над обшитым деревом фронтоном */
  function roofModern(c, b, L, R, baseY, chimX) {
    const w = R - L, flat = (b.seed % 2) === 0, put = (k, x, y) => { const im = img[k]; if (im && im.complete) c.drawImage(im, Math.round(x), Math.round(y - im.height)); return im; };
    if (flat) {
      if (chimX != null) put('m_chimney', Math.max(L + 4, Math.min(R - 20, chimX)), baseY - 6);
      const sp = img.m_solar; if (sp && sp.complete && w > 70) put('m_solar', L + Math.round(w * .56), baseY - 5);
      const pl = img.m_planter; if (pl && pl.complete) put('m_planter', L + 6, baseY - 5);
      c.fillStyle = '#1e1a24'; c.fillRect(L, baseY - 8, w, 9);
      c.fillStyle = '#4a4656'; c.fillRect(L + 1, baseY - 7, w - 2, 1);
      c.fillStyle = '#f2ece2'; c.fillRect(L + 1, baseY - 6, w - 2, 1); c.fillStyle = '#e0d8cc'; c.fillRect(L + 1, baseY - 5, w - 2, 3); c.fillStyle = '#c4baad'; c.fillRect(L + 1, baseY - 2, w - 2, 1); c.fillStyle = '#9a9083'; c.fillRect(L + 1, baseY - 1, w - 2, 1);
      return;
    }
    const rise = Math.round(w * .3), topY = (x) => baseY - 6 - Math.round(x / w * rise);
    for (let x = 0; x < w; x++) {
      const yT = topY(x);
      for (let y = yT + 4; y < baseY; y++) { c.fillStyle = y >= baseY - 2 ? '#e8e0d4' : (x % 4) === 0 ? '#6e4226' : (x % 4) === 1 ? '#c08450' : '#a96f40'; c.fillRect(L + x, y, 1, 1); }
      c.fillStyle = '#1e1c26'; c.fillRect(L + x, yT - 1, 1, 1);
      c.fillStyle = (x % 5) === 0 ? '#2a2834' : '#44424f'; c.fillRect(L + x, yT, 1, 3); c.fillStyle = '#5c5a6a'; c.fillRect(L + x, yT, 1, 1);
      c.fillStyle = '#1e1c26'; c.fillRect(L + x, yT + 3, 1, 1);
    }
    for (const x of [0, w - 1]) { c.fillStyle = '#1e1c26'; c.fillRect(L + x, topY(x) - 1, 1, baseY - topY(x) + 1); }
    if (chimX != null) { const cx2 = Math.max(L + 4, Math.min(R - 20, chimX)); put('m_chimney', cx2, topY(cx2 - L + 8) + 3); }
  }
  function render(b) {
    if (b.kind === 'hut') return renderHut(b);
    const MOD = b.kind === 'modern';
    const rb = roofBox(b), top = floorRow(b, b.nf) * 2 - rb.h - 30, left = rb.L - 4, W2 = rb.R - rb.L + 8, bot = b.g * 2 + 8, H2 = bot - top;
    const mk = () => { const c = document.createElement('canvas'); c.width = W2; c.height = H2; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
    const [bgc, bg] = mk(), [fgc, fg] = mk(), glows = [];
    const ox = -left, oy = -top, X0 = b.x0 * 2 + ox, Wp = b.w * 2, room = RW * 2;
    const builtF = b.done ? b.nf : Math.min(b.nf, Math.floor(b.prog / .75 * b.nf + .001));
    /* задняя стена и обстановка по комнатам */
    for (const r of b.rooms) {
      const floor = floorRow(b, r.f) * 2 + oy, ceil = floor - FH * 2 + 2, rx = X0 + 2 + r.i * room;
      const wallA = b.done ? 1 : Math.max(0, Math.min(1, (b.prog - .2) / .5)); if (wallA <= 0) continue;
      bg.globalAlpha = wallA;
      if (MOD) {
        const pk = panelOf(b, r), pi = img[pk]; if (pi && pi.complete) bg.drawImage(pi, rx, ceil);
        bg.fillStyle = 'rgba(20,8,14,.3)'; bg.fillRect(rx, ceil, room, 2); bg.globalAlpha = 1;
        if (!b.done) continue;
        if (b.nf > 1 && r.i === 0) { const di = img.m_door; if (di && di.complete) { const dx = rx + 3, dy = floor - di.height; bg.drawImage(di, dx, dy); if (b.doors[r.f] > 0) { bg.fillStyle = '#1c1620'; bg.fillRect(dx + 3, dy + 3, di.width - 6, di.height - 4); } } }
        glows.push([rx + 4, ceil + 4, room - 8, 20, 1]); glows.push([rx + 20, ceil + 2, 8, 6, 3]);
        if (pk === 'p_liv') { glows.push([rx + 6, ceil + 18, 12, 10, 2]); r.chim = rx + 6; }
        continue;
      }
      const st = r.role === 'church' ? 'wall_stone' : 'wall_' + b.style, p = pattern(bg, st);
      if (p) { bg.save(); bg.translate(rx, ceil); bg.fillStyle = p; bg.fillRect(0, 0, room, FH * 2 - 2); bg.restore(); }
      bg.fillStyle = 'rgba(28,14,20,.2)'; bg.fillRect(rx, ceil, room, FH * 2 - 2);
      bg.fillStyle = 'rgba(20,8,14,.28)'; bg.fillRect(rx, ceil, room, 3);   /* тень от потолка */
      bg.fillStyle = 'rgba(20,8,14,.16)'; bg.fillRect(rx, floor - 2, room, 2);
      if (b.cel && r.f === 0) { bg.fillStyle = 'rgba(26,16,22,.32)'; bg.fillRect(rx, ceil, room, floor - ceil); bg.fillStyle = 'rgba(0,0,0,.18)'; for (let yy = ceil + 4; yy < floor - 2; yy += 6) bg.fillRect(rx, yy, room, 1); }   /* подвал: темнее, по стене — кладка */
      bg.globalAlpha = 1;
      if (!b.done) continue;
      const hasDoor = b.nf > 1 && r.i === 0;
      if (hasDoor) {
        const open = b.doors[r.f] > 0, k = r.role === 'church' || b.style === 'stone' ? (open ? 'door_stone_open' : 'door_stone') : (open ? 'door_open' : 'door');
        const im = img[k]; if (im && im.complete) bg.drawImage(im, rx + 3, floor - im.height);
      }
      furnish(bg, b, r, rx, ceil, floor, hasDoor, glows);
    }
    /* столбы между комнатами (на фоне) */
    for (let f = 0; f < builtF || (f === 0 && b.prog > .05 && f < b.nf); f++) for (let i = 1; i < b.nr; i++) if (MOD) mcol(bg, X0 + i * room - 1, floorRow(b, f + 1) * 2 + oy + 2, floorRow(b, f) * 2 + oy, 2); else tileV(bg, 'post', X0 + i * room - 1, floorRow(b, f + 1) * 2 + oy + 2, floorRow(b, f) * 2 + oy);
    /* фундамент и пол первого этажа */
    if (MOD) { fg.fillStyle = '#2a2430'; fg.fillRect(X0 - 3, b.g * 2 + oy - 1, Wp + 6, 6); fg.fillStyle = '#cfc6b8'; fg.fillRect(X0 - 2, b.g * 2 + oy, Wp + 4, 4); fg.fillStyle = '#e6dfd3'; fg.fillRect(X0 - 2, b.g * 2 + oy, Wp + 4, 1); }
    else { const p = pattern(fg, 'wall_stone'); if (p) { fg.save(); fg.translate(X0 - 2, b.g * 2 + oy); fg.fillStyle = p; fg.fillRect(0, 0, Wp + 4, 5); fg.restore(); fg.fillStyle = 'rgba(0,0,0,.25)'; fg.fillRect(X0 - 2, b.g * 2 + oy, Wp + 4, 1); } }
    if (!MOD) tileH(fg, 'floor', X0, b.g * 2 + oy - 2, Wp, 3);
    /* перекрытия: доски там, где клетки дерева ещё целы */
    for (let f = 1; f <= b.nf; f++) {
      const row = floorRow(b, f);
      for (let x = 0; x < b.w; x += 2) {
        const i = row * S.W + b.x0 + x, ok = S.A.type[i] === E.WOOD || S.A.type[i + 1] === E.WOOD; if (!ok) continue;
        if (MOD) { mslab(fg, X0 + x * 2, row * 2 + oy - 1, 4); continue; }
        const im = img.floor; if (im && im.complete) fg.drawImage(im, (x * 2) % (im.width - 4), 0, 4, im.height, X0 + x * 2, row * 2 + oy - 1, 4, im.height);
      }
    }
    /* наружные столбы */
    const hTop = floorRow(b, Math.max(builtF, b.prog > .05 ? 1 : 0)) * 2 + oy;
    if (b.prog > .05) { if (MOD) { mcol(fg, X0 - 2, hTop, b.g * 2 + oy, 4); mcol(fg, X0 + Wp - 3, hTop, b.g * 2 + oy, 4); } else { tileV(fg, 'post', X0 - 2, hTop, b.g * 2 + oy); tileV(fg, 'post', X0 + Wp - 4, hTop, b.g * 2 + oy); } }
    /* леса, пока строится: тонкие жерди до будущей крыши */
    if (!b.done) {
      fg.fillStyle = 'rgba(214,170,110,.85)'; const yT = floorRow(b, b.nf) * 2 + oy;
      for (let x = X0 - 6; x <= X0 + Wp + 4; x += room / 2) fg.fillRect(Math.round(x), yT, 1, b.g * 2 + oy - yT);
      for (let y = b.g * 2 + oy - 12; y > yT; y -= 14) fg.fillRect(X0 - 6, y, Wp + 11, 1);
    }
    /* труба и крыша */
    if (b.done || b.prog > .82) {
      const baseY = floorRow(b, b.nf) * 2 + oy + 1, L = rb.L + ox, R = rb.R + ox;
      const ch = b.rooms.find((r) => r.chim != null);
      if (MOD) { roofModern(fg, b, L, R, baseY, ch ? ch.chim : null); b.smoke = ch ? [Math.max(L + 4, Math.min(R - 20, ch.chim)) + 7 - ox, baseY - 30 - oy] : null; }
      else if (ch) { const im = img.chimney; if (im && im.complete) { const x = ch.chim + ox * 0, cxp = Math.max(L + 14, Math.min(R - 26, x)), d = rb.half - Math.abs(cxp + 7 - (L + R) / 2), yr = baseY - d * RS; fg.drawImage(im, cxp, Math.round(yr - im.height + 10)); b.smoke = [cxp + 7 - ox, Math.round(yr - im.height + 10) - oy]; } }
      if (!MOD) roof(fg, b, L, R, baseY);
    }
    if (b.done && !MOD && b.rooms.some((r) => r.role === 'church')) { const im = img.crystal; if (im && im.complete) { const apex = floorRow(b, b.nf) * 2 + oy + 1 - Math.round((rb.half - 1) * RS) - 2; fg.drawImage(im, Math.round((rb.L + rb.R) / 2 + ox - im.width / 2), apex - im.height + 3); } }
    /* знамя общества: полотнище цвета хозяев висит на правом угловом столбе под карнизом (часть рисунка дома — ломается и темнеет вместе с ним) */
    /* знамя: на фронтоне под крышей рядом с круглым окном (или под коньком, если окна нет), а если фронтон мал —
       на стене верхнего этажа у правого угла, под самым карнизом и не выступая за край дома */
    if (b.done && b.soc != null && typeof Town !== 'undefined') { const so = Town.byId(b.soc); if (so) {
      const L = rb.L + ox, w = rb.R - rb.L, half = w >> 1, baseY = floorRow(b, b.nf) * 2 + oy + 1, Tr = 10, wi = img.win_round;
      const wr = wi && wi.complete && half * RS - Tr > 22 ? Math.ceil(wi.width / 2) : -4;
      const under = (px) => { const x = px - L; return baseY - Math.floor(Math.min(x, w - 1 - x) * RS) + Tr; };
      const gx = L + half + wr + 7, gy = under(gx + 3) + 1;
      if (!MOD && baseY - 4 - gy >= 14) banner(fg, gx, gy, so.color);
      else banner(fg, X0 + Wp - 10, floorRow(b, b.nf) * 2 + oy + 3, so.color);
    } }
    if (b.done && MOD) {   /* фонарь у входа и кусты у углов */
      const lm = img.m_lamp_wall; if (lm && lm.complete) { const lx = X0 - lm.width + 3, ly = b.g * 2 + oy - 24; fg.drawImage(lm, lx, ly); glows.push([lx + lm.width - 8, ly + 2, 6, lm.height - 4, 3]); }
      for (const [k, x] of [['m_bush', X0 - 12], ['m_bush2', X0 + Wp - 6]]) { const bi = img[k]; if (bi && bi.complete) fg.drawImage(bi, x, b.g * 2 + oy - bi.height + 2); }
    }
    if (b.done && !MOD) { const im = img.lantern_wall; if (im && im.complete) { const lx = X0 - im.width + 2, ly = b.g * 2 + oy - 26; fg.save(); fg.translate(lx + im.width, ly); fg.scale(-1, 1); fg.drawImage(im, 0, 0); fg.restore(); glows.push([lx, ly, im.width, im.height, 3]); } }
    const cl = (cv) => { const q = document.createElement('canvas'); q.width = cv.width; q.height = cv.height; q.getContext('2d').drawImage(cv, 0, 0); return q; };
    b.cache = { bg: bgc, fg: fgc, bg0: cl(bgc), fg0: cl(fgc), x: left, y: top, glows, glowsAll: glows, ver: b.ver, tint: {} };
    if (b.done && ready) { if (!b.ch) initChunks(b, bgc, fgc); applyChunks(b); b.chDirty = false; }
  }
  function tileV(c, k, x, y0, y1) { const im = img[k]; if (!im || !im.complete) return; for (let y = y0; y < y1; y += im.height - 2) { const h = Math.min(im.height, y1 - y); c.drawImage(im, 0, 0, im.width, h, Math.round(x), Math.round(y), im.width, h); } }
  function tileH(c, k, x0, y, w, h) { const im = img[k]; if (!im || !im.complete) return; const sw = im.width - 6; for (let x = 0; x < w; x += sw) { const ww = Math.min(sw, w - x); c.drawImage(im, 3, 0, ww, Math.min(h, im.height), x0 + x, y, ww, Math.min(h, im.height)); } }
  /* двускатная крыша, нарисованная кодом в пиксель-арте: скаты 45°, черепица рядами (блик сверху, тень снизу, швы вразбежку),
     замкнутый тёмный контур по всему краю (и на концах скатов), дощатый фронтон с балкой, конёк. Цвета — с листа домиков */
  const ROOF_PAL = {
    red: { ol: [58, 20, 22], dk: [128, 44, 34], md: [176, 70, 48], lt: [214, 104, 70], hi: [240, 150, 104] },
    blue: { ol: [24, 26, 48], dk: [54, 66, 112], md: [74, 92, 148], lt: [104, 126, 184], hi: [150, 170, 220] },
    green: { ol: [24, 40, 20], dk: [52, 92, 40], md: [74, 124, 52], lt: [104, 158, 70], hi: [150, 196, 104] },
    purple: { ol: [48, 22, 40], dk: [100, 50, 86], md: [138, 74, 118], lt: [176, 104, 150], hi: [214, 148, 186] }
  };
  const RS = 1;   /* наклон ската: 1 точка вверх на 1 вбок */
  function roof(c, b, L, R, baseY) {
    const P = ROOF_PAL[b.roof] || ROOF_PAL.red, w = R - L, half = w >> 1, Hc = c.canvas.height, T = 10;
    const id = c.getImageData(L, 0, w, Hc), d = id.data;
    const set = (x, y, col, k) => { if (x < 0 || x >= w || y < 0 || y >= Hc) return; const o = (y * w + x) * 4; k = k || 1; d[o] = Math.min(255, col[0] * k); d[o + 1] = Math.min(255, col[1] * k); d[o + 2] = Math.min(255, col[2] * k); d[o + 3] = 255; };
    const top = (x) => baseY - Math.floor((x < half ? x : w - 1 - x) * RS);
    for (let x = 0; x < w; x++) {
      const right = x >= half, u = right ? w - 1 - x : x, sh = right ? .84 : 1, yT = top(x);
      /* фронтон: доски и тень под черепицей */
      for (let y = yT + T; y < baseY; y++) { const seam = (x - half + 64) % 5 === 0, k = y < yT + T + 2 ? .62 : 1; set(x, y, seam ? [64, 38, 24] : ((x >> 2) & 1) ? [112, 70, 42] : [100, 62, 38], k); }
      /* черепица */
      for (let v = 0; v < T; v++) {
        const y = yT + v, cr = (v / 3) | 0, vv = v % 3;
        let col = vv === 0 ? P.lt : vv === 1 ? P.md : P.dk;
        if (vv === 1 && (u + cr * 2) % 5 === 0) col = P.dk;
        if (v === 0) col = right ? P.lt : P.hi;
        if (v === T - 1) col = P.ol;
        set(x, y, col, v === T - 1 ? 1 : sh);
      }
      set(x, yT - 1, P.ol);
    }
    /* концы скатов: замкнутый контур */
    for (const x of [0, w - 1]) for (let y = top(x) - 1; y <= top(x) + T - 1; y++) set(x, y, P.ol);
    for (const x of [1, w - 2]) set(x, top(x) + T - 1, P.ol);
    /* балка под фронтоном */
    for (let x = 0; x < w; x++) { if (top(x) + T >= baseY - 1) continue; set(x, baseY - 3, [150, 98, 58]); set(x, baseY - 2, [118, 74, 42]); set(x, baseY - 1, [64, 36, 22]); }
    /* конёк */
    const ay = top(half - 1);
    for (let x = half - 4; x <= half + 3; x++) set(x, ay - 1, x === half - 4 || x === half + 3 ? P.ol : P.dk);
    for (let x = half - 3; x <= half + 2; x++) set(x, ay - 2, P.ol);
    c.putImageData(id, L, 0);
    const im = img.win_round, gh = half * RS - T; if (im && im.complete && gh > 22) c.drawImage(im, Math.round(L + half - im.width / 2), Math.round(baseY - gh * .45 - im.height / 2));
  }
  /* окраска кэша под освещение: умножение на цвет и возврат прозрачности */
  function tinted(b, which, col, key) {
    const C = b.cache, k = which + key; if (C.tint[k]) return C.tint[k];
    const src = C[which], c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d');
    x.drawImage(src, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgb(' + col.map((v) => Math.round(Math.min(1, v) * 255)).join(',') + ')'; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0);
    const keys = Object.keys(C.tint); if (keys.length > 6) delete C.tint[keys[0]];
    return C.tint[k] = c;
  }
  const lived = (b) => !b.ruin && (b.rooms.some((r) => r.owners.length) || b.rooms.some((r) => r.role !== 'home'));
  /* фон домов на своём слое: перерисовывается, когда дом изменился или сменилось освещение */
  function drawBg(amb, ambKey, night) {
    if (!cx) return;
    const key = ambKey + '|' + list.map((b) => b.id + ':' + b.ver).join(',') + '|w' + (typeof Works !== 'undefined' ? Works.ver : 0) + '|s' + (typeof Shelter !== 'undefined' ? Shelter.ver + (Shelter.on ? 's' : '') : 0) + (ready ? 'r' : '');
    if (!bgDirty && key === bgKey) return;
    bgDirty = false; bgKey = key;
    cx.clearRect(0, 0, LW, LH);
    for (const b of list) {
      if (!b.cache || b.cache.ver !== b.ver) render(b);
      if (b.chDirty) { b.chDirty = false; applyChunks(b); }
      const warm = lived(b) && b.done ? Math.min(1, night * 1.2) : 0, col = [0, 1, 2].map((i) => amb[i] + (([1, .86, .66][i]) - amb[i]) * warm * .62);
      cx.drawImage(night > .02 ? tinted(b, 'bg', col, ambKey + (warm ? 'w' : '')) : b.cache.bg, b.cache.x, b.cache.y);
      if (night > .05 && warm) for (const [x, y, w, h, kind] of b.cache.glows) if (kind === 1) { cx.fillStyle = 'rgba(255,196,96,' + (.42 * night).toFixed(2) + ')'; cx.fillRect(b.cache.x + x, b.cache.y + y, w, h); }
    }
    /* шахты и причалы за миром */
    if (typeof Works !== 'undefined') { const br = (amb[0] + amb[1] + amb[2]) / 3; if (br < .97) cx.filter = 'brightness(' + Math.max(.35, br).toFixed(2) + ')'; Works.drawBg(cx, 0); if (typeof Shelter !== 'undefined') Shelter.drawBg(cx); cx.filter = 'none'; }
  }
  /* передний план на слое людей (перед человечками) */
  function drawFg(c, amb, ambKey, T, night) {
    for (const b of list) {
      if (!b.cache || b.cache.ver !== b.ver) { render(b); bgDirty = true; }
      if (b.chDirty) { b.chDirty = false; applyChunks(b); bgDirty = true; }
      c.drawImage(night > .02 ? tinted(b, 'fg', amb, ambKey) : b.cache.fg, b.cache.x, b.cache.y);
      /* дым из трубы, когда в доме живут и прохладно или вечер */
      if (b.done && !b.ruin && b.smoke && b.rooms.some((r) => r.owners.length)) {
        const sea = (typeof Sky !== 'undefined' && Sky.Y) ? Sky.Y.season : 1; if (sea === 1 && night < .2) continue;
        for (let k = 0; k < 5; k++) {
          const ph = ((T * .35 + k * 20 + b.seed) % 100), y = b.smoke[1] - 2 - ph * .45, x = b.smoke[0] + Math.sin(ph / 14 + k + b.seed) * 3 + ph * .08, r = 1 + Math.floor(ph / 28), a = (1 - ph / 100) * .7;
          const v = Math.round(200 * (.55 + .45 * (1 - night)));
          c.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 8) + ',' + a.toFixed(2) + ')'; c.fillRect(Math.round(x - r), Math.round(y - r), r * 2 + 1, r * 2 + 1);
        }
      }
      if (night > .05 && b.done && !b.ruin) for (const [x, y, w, h, kind] of b.cache.glows) if (kind === 3) { c.fillStyle = 'rgba(255,200,110,' + (.5 * night).toFixed(2) + ')'; c.fillRect(b.cache.x + x + (w >> 1) - 1, b.cache.y + y + h - 6, 3, 3); }
    }
    drawDebris(c, amb);
  }
  /* свет от окон, ламп и очагов ночью (у развалин свет гаснет): fn(клетка x, клетка y, r, g, b) */
  function lights(fn, night) {
    if (night < .05) return;
    for (const b of list) {
      if (!b.done || b.ruin || !b.cache || !lived(b)) continue;
      for (const [x, y, w, h, kind] of b.cache.glows) { if (kind === 1) continue; const k = kind === 2 ? .9 : .55; fn((b.cache.x + x + w / 2) / 2, (b.cache.y + y + h / 2) / 2, 1.2 * k * night, .85 * k * night, .45 * k * night); }
      /* свет из дома ложится на землю у стен и порога — тёплое пятно вокруг жилья */
      const n = night * .5; fn(b.x0 + b.w * .5, b.g - 3, .8 * n, .55 * n, .22 * n); fn(b.x0 - 2, b.g - 2, .45 * n, .3 * n, .12 * n); fn(b.x0 + b.w + 2, b.g - 2, .45 * n, .3 * n, .12 * n);
    }
  }
  /* тёплый свет для человечка внутри обжитого дома ночью */
  function lightFor(e, night) { if (night < .05) return null; const w = where(e); if (!w || !w.b.done || w.b.ruin || !lived(w.b)) return null; return [.95, .82, .66]; }
  function init(canvas, W, H) {
    cv = canvas; LW = W * 2; LH = H * 2; if (cv) { cv.width = LW; cv.height = LH; cx = cv.getContext('2d'); cx.imageSmoothingEnabled = false; }
    S = S || Sim; load(); for (const b of list) b.ver++; bgDirty = true;
  }
  function exportState() { return { nextId, list: list.map((b) => { const o = Object.assign({}, b); delete o.cache; delete o.ch; delete o.chDirty; if (b.ch) o.chSave = { alive: Array.from(b.ch.alive), char: Array.from(b.ch.char), nx: b.ch.nx, ny: b.ch.ny }; return o; }) }; }
  function importState(d) { list.length = 0; debris.length = 0; for (const b of d.list || []) { b.cache = null; b.ch = null; b.chDirty = false; b.ver = (b.ver | 0) + 1; list.push(b); } nextId = d.nextId || 1; bgDirty = true; }
  return { fixable, slabAt: (x, y) => list.some((b) => !b.ruin && isSlab(b, x, y)), exportState, importState, dismantle, takeApart, bannerIcon, blocks, zone, init, img: (k) => img[k], list, byId, create, build, remove, step, clear, blast, debris, rescale, findSite, floorOf, hurt, cellarOK, where, standY, floorRow, doorX, roomX, useDoor, drawBg, drawFg, lights, lightFor, nameOf, floorOK, damaged, repair, ROLES, RW, FH, get ready() { return ready; }, set sim(v) { S = v; } };
})();
