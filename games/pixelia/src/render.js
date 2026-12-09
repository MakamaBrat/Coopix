'use strict';
/* ПИКСЕЛИЯ — отрисовка: пиксель-арт, мягкое свечение, небо со звёздами и облаками */
const Render = (function () {
  const { AIR, WALL, SKY, EARTH, SAND, SNOW, SALT, GUNP, ASH, WATER, BRINE, OIL, LAVA, ACID, MUD, FIRE, STEAM, SMOKE, GAS, STONE, METAL, GLASS,
    WOOD, ICE, LEAF, SEED, SPROUT, SPARK, BATT, LAMP, CLONE, VOID, FLY, LITTER, GRAVEL } = E;
  const R = { lens: false, relief: true, W: 0, H: 0 };
  let cv, ctx, img, u32, gcv, gctx, gimg, gu32, lw, lh, light, lit, ltmp, wid, bgcv, tick = 0, litKey = -1;
  const clamp = (v) => v < 0 ? 0 : v > 255 ? 255 : v | 0;
  const px = (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const PAL = new Uint32Array(NT * 256), GRASS = new Uint32Array(256), LAVAPAL = new Uint32Array(256), FIREPAL = new Uint32Array(32);
  const LENS = new Uint32Array(301);
  /* светотень деревьев: листва 1..5, трава 6..8, лепестки 9..16, сердцевина цветка 17; кора 1..5 */
  const LEAFPAL0 = [0, px(22, 70, 42, 255), px(36, 108, 56, 255), px(54, 148, 68, 255), px(92, 192, 86, 255), px(150, 228, 118, 255), px(62, 172, 72, 255), px(118, 216, 92, 255), px(38, 124, 58, 255),
    px(255, 140, 190, 255), px(255, 224, 80, 255), px(250, 250, 255, 255), px(176, 120, 255, 255), px(240, 70, 80, 255), px(255, 150, 50, 255), px(110, 170, 255, 255), px(255, 196, 220, 255), px(255, 205, 40, 255)];
  const SKINC = [[255, 208, 168], [240, 184, 140], [204, 146, 104], [150, 98, 64], [104, 68, 46]];
  const HAIRC = [[62, 40, 24], [28, 24, 22], [176, 112, 52], [224, 194, 92], [154, 62, 42], [112, 112, 116]];
  const PANTC = [[48, 66, 140], [60, 60, 72], [92, 72, 50], [40, 92, 72]];
  const WOODPAL0 = [0, px(46, 26, 20, 255), px(80, 46, 30, 255), px(116, 68, 40, 255), px(154, 96, 56, 255), px(192, 132, 82, 255)];
  const LEAFPAL = LEAFPAL0.slice(), WOODPAL = WOODPAL0.slice();
  const mix = (c, r, g, b, k) => {
    const cr = c & 255, cg = (c >> 8) & 255, cb = (c >> 16) & 255, ca = c >>> 24;
    return px(clamp(cr + (r - cr) * k), clamp(cg + (g - cg) * k), clamp(cb + (b - cb) * k), Math.max(ca, (255 * k) | 0));
  };
  (function buildPal() {
    for (let t = 0; t < ID_LIST.length; t++) {
      const c = COLOR[t]; if (!c) continue;
      for (let v = 0; v < 256; v++) {
        const s = (v - 128) / 128 * VARI[t];
        PAL[t * 256 + v] = px(clamp(c[0] + s), clamp(c[1] + s * .9), clamp(c[2] + s * .8), ALPHA[t]);
      }
    }
    for (let v = 0; v < 256; v++) {
      const s = (v - 128) / 128 * 20;
      GRASS[v] = px(clamp(70 + s), clamp(176 + s), clamp(58 + s * .6), 255);
      const n = v / 255;
      LAVAPAL[v] = px(255, clamp(60 + n * 170), clamp(8 + n * n * 90), 255);
    }
    for (let l = 0; l < 32; l++) {
      const n = l / 31;
      FIREPAL[l] = px(255, clamp(50 + n * 205), clamp(n * n * n * 170), clamp(110 + n * 140));
    }
    for (let k = 0; k <= 300; k++) {
      const T = k * 10 - 60;
      let r = 0, g = 0, b = 0, a = 0;
      if (T < -40) { r = 40; g = 80; b = 255; a = .7; } else if (T < 0) { r = 90; g = 170; b = 255; a = .5; }
      else if (T < 30) a = 0; else if (T < 100) { r = 255; g = 225; b = 70; a = .5; } else if (T < 400) { r = 255; g = 140; b = 30; a = .65; }
      else if (T < 900) { r = 255; g = 60; b = 50; a = .75; } else { r = 255; g = 255; b = 215; a = .85; }
      LENS[k] = px(r, g, b, (a * 255) | 0);
    }
  })();

  /* ---------- освещение мира по времени суток: палитры материалов умножаются на цвет окружающего света ---------- */
  const PAL0 = PAL.slice(), GRASS0 = GRASS.slice();
  const tintArr = (dst, src, r, g, b) => { for (let i = 0; i < src.length; i++) { const c = src[i]; dst[i] = ((c & 0xff000000) | (clamp(((c >> 16) & 255) * b) << 16) | (clamp(((c >> 8) & 255) * g) << 8) | clamp((c & 255) * r)) >>> 0; } };
  /* времена года: листва (оттенки 1..8) и трава меняют цвет. Весна — свежая, лето — как нарисовано, осень — жёлтая и красная, зима — в инее */
  const SEAS = [
    { leaf: [[30, 96, 52], [52, 140, 70], [84, 184, 84], [126, 222, 104], [184, 246, 140], [96, 206, 88], [156, 238, 110], [58, 150, 66]], grass: [96, 198, 70] },
    { leaf: [[22, 70, 42], [36, 108, 56], [54, 148, 68], [92, 192, 86], [150, 228, 118], [62, 172, 72], [118, 216, 92], [38, 124, 58]], grass: [70, 176, 58] },
    { leaf: [[112, 44, 22], [164, 70, 24], [206, 108, 30], [232, 150, 44], [250, 206, 86], [190, 98, 26], [240, 184, 64], [142, 62, 24]], grass: [172, 146, 54] },
    { leaf: [[96, 116, 128], [128, 150, 160], [166, 186, 196], [206, 222, 230], [238, 246, 250], [150, 172, 182], [222, 234, 240], [112, 134, 146]], grass: [224, 234, 246] }];
  let seasKey = '';
  function setSeason(si, t) {
    const key = si + ':' + Math.round(t * 20); if (key === seasKey) return; seasKey = key;
    const a = SEAS[si], b = SEAS[(si + 1) & 3], l = (u, v) => u + (v - u) * t;
    for (let i = 0; i < 8; i++) LEAFPAL0[i + 1] = px(clamp(l(a.leaf[i][0], b.leaf[i][0])), clamp(l(a.leaf[i][1], b.leaf[i][1])), clamp(l(a.leaf[i][2], b.leaf[i][2])), 255);
    const g0 = l(a.grass[0], b.grass[0]), g1 = l(a.grass[1], b.grass[1]), g2 = l(a.grass[2], b.grass[2]);
    for (let v = 0; v < 256; v++) { const s = (v - 128) / 128 * 20; GRASS0[v] = px(clamp(g0 + s), clamp(g1 + s), clamp(g2 + s * .6), 255); }
    litKey = -1;
  }
  function applyAmb(am) {
    const r = am.amb[0], g = am.amb[1], b = am.amb[2];
    tintArr(PAL, PAL0, r, g, b); tintArr(GRASS, GRASS0, r, g, b); tintArr(LEAFPAL, LEAFPAL0, r, g, b); tintArr(WOODPAL, WOODPAL0, r, g, b);
    litKey = am.ambKey;
  }

  function init(canvas, glowCanvas, bgCanvas, W, H) {
    cv = canvas; gcv = glowCanvas; bgcv = bgCanvas; R.W = W; R.H = H;
    cv.width = W; cv.height = H;
    ctx = cv.getContext('2d');
    img = ctx.createImageData(W, H); u32 = new Uint32Array(img.data.buffer);
    lw = Math.ceil(W / 2); lh = Math.ceil(H / 2);
    gcv.width = lw; gcv.height = lh; gctx = gcv.getContext('2d'); gimg = gctx.createImageData(lw, lh); gu32 = new Uint32Array(gimg.data.buffer);
    light = new Float32Array(lw * lh * 3); lit = new Float32Array(lw * lh * 3); ltmp = new Float32Array(lw * lh * 3); wid = new Float32Array(lw * lh * 3);
    const ec = document.getElementById('ents'); if (ec && typeof People !== 'undefined') People.init(ec, W, H);
    if (typeof Houses !== 'undefined') Houses.init(document.getElementById('bld'), W, H);
    Sky.init(bgcv, W, H); litKey = -1;
    if (typeof Flight !== 'undefined') Flight.init(document.getElementById('sky2'), W, H);
  }

  /* ---------- рельеф: объём и фактура земли (только отрисовка, на симуляцию не влияет) ----------
     Для каждой клетки грунта считаем расстояние до открытого места (воздух, вода, газ): у поверхности грунт светлый,
     в глубине темнеет — гора читается объёмом, а не плоской заливкой. Края: верх подсвечен, низ навесов в тени,
     свет чуть слева. Фактура: у камня — пласты, пятна, трещины и блёстки; у земли — комья и камешки; дёрн под травой;
     под водой грунт синеет. Над травой — редкие травинки. Пересчёт раз в 3 кадра */
  const TERR = new Uint8Array(NT); for (const t of [EARTH, SAND, SNOW, SALT, GUNP, ASH, MUD, STONE, METAL, WALL, GRAVEL]) TERR[t] = 1;
  let DEP = null, AOK = null, SHK = null, UW = null, WD = null, WF = null, TXS = null, TXE = null, TXW = null, TUFT = null, terrN = 0;
  const hash = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  function buildTex(W, H) {
    const N = W * H; DEP = new Uint8Array(N); AOK = new Uint8Array(N); SHK = new Uint8Array(N).fill(128); UW = new Uint8Array(N); WD = new Uint8Array(N); WF = new Uint8Array(N); TXS = new Float32Array(N); TXE = new Float32Array(N); TXW = new Uint8Array(N); TUFT = new Uint8Array(W); terrN = N;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, warp = Math.sin(x * .09) * 2.2 + vnoise(x * .05, 3.7) * 5, band = Math.floor((y + warp) / 4.5);
      const bh = hash(band, 77); let f = 1 + (bh - .5) * .16;   /* пласты */
      /* часть пластов тёплая (охра, как скалы на фоне), часть — холодная */
      TXW[i] = bh > .55 ? Math.round((40 + (bh - .55) * 160) * (.75 + vnoise(x / 11, y / 5 + 20) * .5)) : bh < .18 ? 1 : 0;
      f *= 1 + (vnoise(x / 6, y / 4) - .5) * .2;           /* пятна */
      if (Math.abs(vnoise(x / 9 + 40, y / 7 + 9) - .5) < .02 && vnoise(x / 16 + 5, y / 12 + 3) > .62) f *= .84;   /* редкие трещины */
      if (hash(x, y) < .018) f *= 1.16;                     /* блёстки */
      TXS[i] = f;
      TXE[i] = 1 + (vnoise(x / 5 + 70, y / 3.5) - .5) * .16;   /* комья земли */
    }
    for (let x = 0; x < W; x++) { const h = hash(x, 991); TUFT[x] = h < .3 ? 1 : h < .4 ? 2 : 0; }
  }
  const sstep = (v) => v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
  const DCAP = 72, AOT = new Uint8Array(DCAP + 1); for (let d = 0; d <= DCAP; d++) AOT[d] = (sstep((d / 3 - 1.2) / 19) * 158) | 0;   /* в глубине до ~62% тени */
  function terrain(type) {
    const W = R.W, H = R.H, N = W * H; if (terrN !== N) buildTex(W, H);
    /* расстояние до открытого места, фаска 3-4 (3 = одна клетка), не больше 24 клеток */
    for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) {
      if (!TERR[type[i]]) { DEP[i] = 0; continue; }
      let d = DCAP;
      if (y > 0) { const u = DEP[i - W] + 3; if (u < d) d = u; if (x > 0 && DEP[i - W - 1] + 4 < d) d = DEP[i - W - 1] + 4; if (x < W - 1 && DEP[i - W + 1] + 4 < d) d = DEP[i - W + 1] + 4; }
      if (x > 0 && DEP[i - 1] + 3 < d) d = DEP[i - 1] + 3;
      DEP[i] = d;
    }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1, i = y * W + x; x >= 0; x--, i--) {
      let d = DEP[i]; if (!d) continue;
      if (y < H - 1) { if (DEP[i + W] + 3 < d) d = DEP[i + W] + 3; if (x < W - 1 && DEP[i + W + 1] + 4 < d) d = DEP[i + W + 1] + 4; if (x > 0 && DEP[i + W - 1] + 4 < d) d = DEP[i + W - 1] + 4; }
      if (x < W - 1 && DEP[i + 1] + 3 < d) d = DEP[i + 1] + 3;
      DEP[i] = d;
    }
    /* множитель яркости и «под водой» (сверху по столбцу последней открытой была жидкость); у воды — глубина и пена у берега */
    for (let x = 0; x < W; x++) {
      let wet = 0, lq = 0;
      for (let y = 0, i = x; y < H; y++, i += W) {
        const t = type[i];
        if (!TERR[t]) {
          SHK[i] = 128; UW[i] = 0; AOK[i] = 0;
          if (KIND[t] === K.LIQUID) {
            WD[i] = lq < 255 ? lq : 255;
            WF[i] = lq === 0 && ((x > 1 && (TERR[type[i - 1]] || TERR[type[i - 2]])) || (x < W - 2 && (TERR[type[i + 1]] || TERR[type[i + 2]]))) ? 1 : 0;
            lq++; wet = 7;
          } else { lq = 0; wet = 0; }
          continue;
        }
        lq = 0;
        AOK[i] = AOT[DEP[i]];   /* глубина: тень с лиловым оттенком, как на нарисованном фоне */
        let f = 1;
        const up = y > 0 && !TERR[type[i - W]], dn = y < H - 1 && !TERR[type[i + W]];
        /* края — как контур у нарисованных игр: верх светлый, бока и низ темнее (свет слева сверху) */
        if (up) f *= t === EARTH ? 1.06 : 1.16; else if (dn) f *= .68;
        if (x > 0 && !TERR[type[i - 1]]) f *= up ? 1.04 : .94;
        if (x < W - 1 && !TERR[type[i + 1]]) f *= up ? .9 : .76;
        if (t === STONE) f *= TXS[i]; else if (t === GRAVEL) f *= .9 + (TXS[i] - 1) * .6; else if (t === EARTH || t === MUD) f *= TXE[i]; else if (t === SAND) f *= 1 + (TXE[i] - 1) * .5;
        const q = Math.round(f * 128); SHK[i] = q > 255 ? 255 : q; UW[i] = wet; if (wet) wet--;   /* под водой синеет только верхний слой грунта */
      }
    }
  }

  const LK = 7, LKW = 2.6;   /* сила света от источников: ближний свет и широкий ореол */
  const BED0 = px(46, 42, 58, 255), BED1 = px(38, 34, 50, 255);
  /* размытие карты света коробкой (по строкам и столбцам), дважды — мягкий круг радиусом ~12 клеток */
  function blurLight(src, dst, r) {
    const w = lw, h = lh, w3 = w * 3, n = 2 * r + 1;
    for (let y = 0; y < h; y++) { const o = y * w3; for (let c = 0; c < 3; c++) { let s = 0; for (let k = -r; k <= r; k++) s += src[o + Math.max(0, Math.min(w - 1, k)) * 3 + c]; for (let x = 0; x < w; x++) { ltmp[o + x * 3 + c] = s / n; s += src[o + Math.min(w - 1, x + r + 1) * 3 + c] - src[o + Math.max(0, x - r) * 3 + c]; } } }
    for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { const o = x * 3 + c; let s = 0; for (let k = -r; k <= r; k++) s += ltmp[Math.max(0, Math.min(h - 1, k)) * w3 + o]; for (let y = 0; y < h; y++) { dst[y * w3 + o] = s / n; s += ltmp[Math.min(h - 1, y + r + 1) * w3 + o] - ltmp[Math.max(0, y - r) * w3 + o]; } }
  }
  /* освещение: днём мир как есть; в сумерках и ночью он темнеет до цвета окружающего света, а огонь, лава, лампы, искры и молнии освещают всё вокруг */
  let shM = null;
  function shade(am) {
    const ar = am.amb[0], ag = am.amb[1], ab = am.amb[2];
    if (ar > .985 && ag > .985 && ab > .985) return;
    const W = R.W, H = R.H, K = LK, nl = lw * lh;
    /* оптимизация: карта света (4 размытия) и множители — раз в три кадра; свет меняется плавно, мерцание на глаз то же */
    const fresh = !shM || shM.length !== nl * 3 || tick % 3 === 0;
    if (fresh) {
    blurLight(light, lit, 4); blurLight(lit, lit, 4);
    /* широкий мягкий ореол: костёр, окна и лава кладут тёплое пятно на землю и людей далеко вокруг */
    blurLight(lit, wid, 10); blurLight(wid, wid, 6);
    for (let k = 0, n = lit.length; k < n; k++) lit[k] += wid[k] * LKW;
    /* множитель света — один раз на ячейку карты света (2x2 клетки), в клетке — целое умножение (>> 8) */
    if (!shM || shM.length !== nl * 3) shM = new Int32Array(nl * 3);
    for (let k = 0, li = 0; k < nl; k++, li += 3) { shM[li] = Math.min(1.18, ar + lit[li] * K) * 256 | 0; shM[li + 1] = Math.min(1.15, ag + lit[li + 1] * K) * 256 | 0; shM[li + 2] = Math.min(1.12, ab + lit[li + 2] * K) * 256 | 0; }
    }
    for (let y = 0; y < H; y++) {
      const lr = (y >> 1) * lw, row = y * W;
      for (let x = 0; x < W; x++) {
        const i = row + x, c = u32[i]; if (c === 0) continue;
        const li = (lr + (x >> 1)) * 3;
        let r = ((c & 255) * shM[li]) >> 8, g = (((c >> 8) & 255) * shM[li + 1]) >> 8, b = (((c >> 16) & 255) * shM[li + 2]) >> 8;
        if (r > 255) r = 255; if (g > 255) g = 255; if (b > 255) b = 255;
        u32[i] = ((c & 0xff000000) | (b << 16) | (g << 8) | r) >>> 0;
      }
    }
  }
  /* свет в точке мира (по прошлому кадру): окружающий + от источников */
  const LA = [1, 1, 1];
  function lightAt(x, y) {
    const am = Sky.Y.amb, xx = Math.max(0, Math.min(lw - 1, (x | 0) >> 1)), yy = Math.max(0, Math.min(lh - 1, (y | 0) >> 1)), li = (yy * lw + xx) * 3;
    LA[0] = am[0] + lit[li] * LK; LA[1] = am[1] + lit[li + 1] * LK; LA[2] = am[2] + lit[li + 2] * LK; return LA;
  }
  let glowBlank = false, glowQ = -1; const GLUT = new Uint8Array(1024);
  /* R.prof = {} (Render.prof в консоли) — время частей кадра в мс, для отладки производительности */
  function draw(S) {
    const P = R.prof; let t0 = P ? performance.now() : 0; const lap = P ? (k) => { const t = performance.now(); P[k] = (P[k] || 0) + t - t0; t0 = t; } : null; if (P) P.n = (P.n || 0) + 1;
    tick++;
    const am = Sky.ambient(); if (litKey !== 0) applyAmb({ amb: [1, 1, 1], ambKey: 0 });
    const A = S.A, type = A.type, Tm = A.Tm, life = A.life, aux = A.aux, vv = A.vv, burn = A.burn;
    const W = R.W, H = R.H, lens = R.lens, wave = tick >> 2;
    light.fill(0);
    const SRC = R._src || (R._src = []), DRN = R._drn || (R._drn = []); SRC.length = 0; DRN.length = 0;   /* источники и стоки этого кадра — для анимации после прохода по клеткам */
    const relief = R.relief; if (relief && (terrN !== W * H || tick % 6 === 0)) terrain(type);   /* оптимизация: тени рельефа раз в 6 кадров (3 прохода по всему миру) */
    const lw3 = lw * 3;
    const flash = S.bolts.length ? Math.max.apply(null, S.bolts.map(b => b.ttl)) / 8 : 0;
    for (let y = 0; y < H; y++) {
      const row = y * W, lrow = (y >> 1) * lw3;
      for (let x = 0; x < W; x++) {
        const i = row + x, t = type[i];
        let c = 0, er = 0, eg = 0, eb = 0;
        const T = Tm[i];
        if (t === AIR) {
          if (lens && (T > AMB + 2 || T < AMB - 2)) { c = LENS[Math.max(0, Math.min(300, ((T + 60) / 10) | 0))]; c = (c & 0xffffff) | (((c >>> 24) * .55 | 0) << 24); }
          else if (relief && !lens && y < H - 2) {   /* травинки над травой: в каждом третьем столбце — по одной, кое-где по две */
            const tf = TUFT[x];
            if (tf && type[i + W] === EARTH) c = GRASS[(vv[i + W] + 40) & 255];
            else if (tf === 2 && type[i + W] === AIR && type[i + W + W] === EARTH && ((x + (wave >> 4)) & 1)) c = GRASS[(vv[i + W + W] + 70) & 255];
          }
          u32[i] = c; continue;
        }
        if (t === SKY || (t === WALL && (x === 0 || x === W - 1))) { u32[i] = 0; continue; }
        if (t === WALL && y === H - 1) { u32[i] = ((x >> 1) & 1) ? BED0 : BED1; continue; }   /* дно мира видно: предметы на нём стоят, а не висят */
        const v = vv[i];
        c = PAL[t * 256 + v];
        switch (t) {
          case EARTH: {
            const ta = type[i - W]; if (ta === AIR || KIND[ta] === K.GAS) { c = GRASS[v]; break; }
            /* дёрн: под травой земля с зелёными корешками, ниже — рваным краем */
            if (ta === EARTH && y > 1) { const tb = type[i - W - W]; if (tb === AIR || KIND[tb] === K.GAS) { const g = GRASS[v]; c = mix(c, (g & 255) * .6, ((g >> 8) & 255) * .6, ((g >> 16) & 255) * .6, .5); }
              else if ((v & 3) === 0 && y > 2 && type[i - W - W] === EARTH) { const tc = type[i - 3 * W]; if (tc === AIR || KIND[tc] === K.GAS) { const g = GRASS[v]; c = mix(c, (g & 255) * .55, ((g >> 8) & 255) * .55, ((g >> 16) & 255) * .55, .3); } } }
            else if (v < 6) c = mix(c, 128, 126, 132, .55);   /* камешек в земле */
            break;
          }
          case SAND: if (life[i] > 0) c = mix(c, 96, 74, 40, .14 * life[i]); break;   /* мокрый песок темнее */
          case MUD: if (life[i] > 0) c = mix(c, 36, 24, 18, .07 * life[i]); break;      /* набухшая грязь темнее */
          case WATER: case BRINE: {
            const ta = type[i - W];
            if (KIND[ta] !== K.LIQUID) {
              c = mix(c, 190, 230, 255, .45); if (((x * 5 + wave + (y >> 1)) & 15) === 0) c = mix(c, 255, 255, 255, .6);
              if (relief && WF[i] && ((x + (wave >> 1)) % 3) !== 0) c = mix(c, 244, 252, 255, .75);   /* пена у берега */
            } else if (relief) {   /* вода темнеет с глубиной: у берега светлая и прозрачнее, в глубине — тёмно-синяя */
              const d = WD[i]; c = d === 1 ? mix(c, 150, 210, 250, .16) : mix(c, 8, 26, 76, d > 32 ? .52 : .03 + d * .0147);
            } else if (KIND[type[i - W - W]] === K.LIQUID) c = mix(c, 10, 30, 90, .18);
            const a = aux[i]; if (a === 1) { c = px(210, 250, 255, 255); er = .6; eg = .9; eb = 1; } else if (a === 2) c = mix(c, 160, 220, 255, .4);
            break;
          }
          case LAVA: c = LAVAPAL[(v + wave * 13 + x * 3) & 255]; er = 1; eg = .45; eb = .1; break;
          case FIRE: {
            const l = life[i]; c = FIREPAL[l > 31 ? 31 : l];
            if (l < 5) c = (c & 0xffffff) | ((l * 50 + 20) << 24);
            er = .85; eg = .4; eb = .08; break;
          }
          case STEAM: { const l = life[i]; if (l < 40) c = (c & 0xffffff) | (((ALPHA[STEAM] * l / 40) | 0) << 24); break; }
          case SMOKE: { if (aux[i] & 1) c = px(110, 205, 70, 150); const l = life[i]; if (l < 40) c = (c & 0xffffff) | (((150 * l / 40) | 0) << 24); break; }
          case GAS: if (((x + y + wave) & 7) === 0) c = (c & 0xffffff) | (150 << 24); break;
          case ICE: if (((x + y) & 7) === 0) c = mix(c, 255, 255, 255, .5); break;
          case GLASS: if (((x + y) % 9) === 0) c = px(235, 250, 255, 210); break;
          case METAL: {
            const a = aux[i]; if (a === 1) { c = px(190, 245, 255, 255); er = .5; eg = .85; eb = 1; } else if (a === 2) c = mix(c, 90, 130, 220, .5);
            else if (type[i - W] === AIR) c = mix(c, 255, 255, 255, .18);
            break;
          }
          case SNOW: case SALT: if (((x * 3 + y * 7 + wave) & 31) === 0) c = px(255, 255, 255, 255); break;
          case GUNP: if (aux[i] & 1) c = mix(c, 20, 22, 32, .45); break;
          case LEAF: { const a = aux[i]; if (a > 0 && a < LEAFPAL.length) c = LEAFPAL[a]; else if (type[i - W] === AIR) c = mix(c, 180, 255, 120, .22); const d = life[i]; if (d > 0) c = d < 13 ? mix(c, 214, 178, 60, d / 14) : mix(mix(c, 214, 178, 60, .93), 140, 86, 40, Math.min(.9, (d - 13) / 13)); break; }   /* сохнет: желтеет, потом буреет */
          case SPROUT: c = mix(c, 220, 255, 160, ((wave + x) & 7) < 3 ? .35 : 0); break;
          case WOOD: { const a = aux[i]; if (a > 0 && a < WOODPAL.length) c = WOODPAL[a]; else if ((x & 3) === 0) c = mix(c, 60, 34, 14, .22); if (a > 0 && life[i] !== 0) c = mix(c, 120, 108, 96, .3); break; }   /* бревно упавшего дерева — серее */
          case LITTER: { const d = life[i]; if (d > 0) c = mix(c, 112, 78, 40, Math.min(.85, d / 60)); break; }   /* опавшая листва буреет и истлевает */
          case LAMP: {
            const l = life[i];
            if (l > 0) { const k = Math.min(1, l / 10); c = px(clamp(220 + 35 * k), clamp(214 + 30 * k), clamp(190 - 40 * k + 100 * (1 - k)), 255); er = 1.3 * k; eg = 1.1 * k; eb = .6 * k; }
            break;
          }
          case BATT: {
            if (type[i - W] === AIR) c = px(190, 196, 210, 255);
            else if (((y + x) & 3) === 0) c = px(90, 230, 120, 255);
            if (life[i] < 2) { er = .1; eg = .5; eb = .2; }
            break;
          }
          case CLONE: {
            const tp = life[i]; if (tp !== 0 && SRC.length < 400 && (type[i + W] === tp || type[i + W] === AIR)) SRC.push(i); c = mix(c, 230, 170, 255, ((wave + x + y) & 7) < 2 ? .4 : 0);
            if (tp !== 0 && ((x + y) & 1) === 0) { const tc = PAL[tp * 256 + 128]; c = px(tc & 255, (tc >> 8) & 255, (tc >> 16) & 255, 255); }
            er = .15; eg = .05; eb = .3; break;
          }
          case VOID: c = ((x + y + wave) & 7) === 0 ? px(110, 40, 170, 255) : c; er = .08; eb = .2; if (DRN.length < 500 && (KIND[type[i - W]] === K.LIQUID ? (type[i - 1] !== VOID || x % 7 === 0) : ((x + y + (tick >> 3)) % 3) === 0) && (type[i - 1] !== VOID || type[i + 1] !== VOID || type[i - W] !== VOID || type[i + W] !== VOID)) DRN.push(i); break;
          case FLY: { const ph = life[i]; const k = ph < 32 ? ph / 32 : (63 - ph) / 32; c = px(clamp(150 + 80 * k), 255, clamp(80 + 40 * k), 255); er = .9 * (.4 + k); eg = 1 * (.4 + k); eb = .3; break; }
          case SPARK: c = px(220, 250, 255, 255); er = 1; eg = 1.1; eb = 1.3; break;
        }
        if (TERR[t] && relief && !lens) {   /* объём и фактура грунта */
          /* всё в целых числах: тёплый/холодный пласт → свет краёв и фактура → лиловая тень глубины → синева под водой */
          let r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
          if (t === STONE) { const w = TXW[i]; if (w > 1) { const q = 255 - w; r = (r * q + 168 * w) >> 8; g = (g * q + 124 * w) >> 8; b = (b * q + 96 * w) >> 8; } else if (w === 1) { r = (r * 199 + 5376) >> 8; g = (g * 199 + 6048) >> 8; b = (b * 199 + 7840) >> 8; } }
          const f = SHK[i]; if (f !== 128) { r = (r * f) >> 7; g = (g * f) >> 7; b = (b * f) >> 7; if (r > 255) r = 255; if (g > 255) g = 255; if (b > 255) b = 255; }
          const a = AOK[i]; if (a) { const q = 255 - a; r = (r * q + 54 * a) >> 8; g = (g * q + 40 * a) >> 8; b = (b * q + 70 * a) >> 8; }
          const uw = UW[i]; if (uw) { const a2 = uw * 10, q = 255 - a2; r = (r * q + 26 * a2) >> 8; g = (g * q + 70 * a2) >> 8; b = (b * q + 120 * a2) >> 8; }
          c = ((c & 0xff000000) | (b << 16) | (g << 8) | r) >>> 0;
        }
        const b = burn[i];
        if (b !== 0) {
          const n = (v + wave * 7) & 255, left = b / (FUEL[t] * 1.15 + 1);
          if (left < .3 && (t === WOOD || t === LEAF)) { c = n > 190 ? px(255, 120, 30, 255) : mix(c, 28, 20, 18, .72); er += .5 * left + .15; eg += .15; }
          else { c = n > 120 ? mix(c, 255, 190, 50, .6) : mix(c, 255, 100, 20, .6); er += .55; eg += .25; eb += .05; }
        }
        if (T > 380 && t !== FIRE && t !== LAVA) {
          const g = Math.min(1, (T - 380) / 700);
          c = mix(c, 255, clamp(50 + 190 * g), clamp(14 + 140 * g * g), .35 + .6 * g);
          er += g * .8; eg += g * .4 * g; eb += g * .1;
        } else if (T < -5 && t !== ICE && t !== SNOW && ALPHA[t] === 255) c = mix(c, 160, 210, 255, Math.min(.35, (-T - 5) / 120));
        if (lens) { const lc = LENS[Math.max(0, Math.min(300, ((T + 60) / 10) | 0))]; const la = (lc >>> 24); if (la) c = mix(((c & 0xffffff) | 0xff000000) >>> 0, lc & 255, (lc >> 8) & 255, (lc >> 16) & 255, la / 255 * .75); else c = mix(c, 120, 120, 130, .35); }
        u32[i] = c;
        if (er + eg + eb > .01) { const li = lrow + (x >> 1) * 3; light[li] += er; light[li + 1] += eg; light[li + 2] += eb; }
      }
    }
    for (let y = 0, j = 0; y < H; y++, j += W) { u32[j] = u32[j + 1]; u32[j + W - 1] = u32[j + W - 2]; }   /* края мира (граница) — как соседний столбец, а не прозрачная полоса пустоты */
    if (P) lap('клетки');
    /* человечки и зомби: спрайт 10x23 на слое с двойным разрешением (people.js); здесь только свет от горящих */
    for (const e of S.ents) if (e.ab && e.ab.light) {
      /* фонарь шахтёра и посох мага светятся */
      const lx = Math.floor(e.x) + (e.ab.light === 'staff' ? 2 * (e.dir < 0 ? -1 : 1) : 0), ly = Math.round(e.y) - 11;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = (ly >> 1) + dy, xx = (lx >> 1) + dx; if (yy < 0 || yy >= lh || xx < 0 || xx >= lw) continue; const li = yy * lw3 + xx * 3, k = dx || dy ? .45 : 1.1; if (e.ab.light === 'staff') { light[li] += .5 * k; light[li + 1] += .9 * k; light[li + 2] += 1.3 * k; } else { light[li] += 1.2 * k; light[li + 1] += 1.05 * k; light[li + 2] += .6 * k; } }
    }
    for (const e of S.ents) if (e.burn > 0) { const cx = Math.floor(e.x), fy = Math.round(e.y), li = (fy >> 1) * lw3 + (cx >> 1) * 3; if (li >= 0 && li < light.length - 2) { light[li] += 1.4; light[li + 1] += .6; light[li + 2] += .1; } }
    /* дома: окна, лампы и очаги светят ночью; задняя стена и мебель — на своём слое за миром */
    if (typeof Houses !== 'undefined') { const nt = Sky.Y.night || 0; Houses.lights((x, y, r, g, b) => { const yy = (y | 0) >> 1, xx = (x | 0) >> 1; if (yy < 0 || yy >= lh || xx < 0 || xx >= lw) return; const li = yy * lw3 + xx * 3; light[li] += r; light[li + 1] += g; light[li + 2] += b; }, nt); Houses.drawBg(am.amb, am.ambKey, nt); if (typeof Shelter !== 'undefined') Shelter.lights((x, y, r, g, b) => { const yy = (y | 0) >> 1, xx = (x | 0) >> 1; if (yy < 0 || yy >= lh || xx < 0 || xx >= lw) return; const li = yy * lw3 + xx * 3; light[li] += r; light[li + 1] += g; light[li + 2] += b; });   /* под землёй темно и днём */ if (typeof Flight !== 'undefined') Flight.lights((x, y, r, g, b) => { const yy = (y | 0) >> 1, xx = (x | 0) >> 1; if (yy < 0 || yy >= lh || xx < 0 || xx >= lw) return; const li = yy * lw3 + xx * 3; light[li] += r; light[li + 1] += g; light[li + 2] += b; }, nt); if (typeof Works !== 'undefined') Works.lights((x, y, r, g, b) => { const yy = (y | 0) >> 1, xx = (x | 0) >> 1; if (yy < 0 || yy >= lh || xx < 0 || xx >= lw) return; const li = yy * lw3 + xx * 3; light[li] += r; light[li + 1] += g; light[li + 2] += b; }, nt); }
    if (P) lap('свет построек');
    if (typeof People !== 'undefined') People.draw(S.ents, S.frame, am.amb, am.ambKey, lightAt);
    if (P) lap('люди, звери, дома');
    /* цельные глыбы в падении (sim.js: makeChunk): обратный поворот каждого пикселя рамки в сетку глыбы — без дыр при вращении;
       верхний край светлее, нижний темнее — видно объём */
    for (const ch of S.chunks || []) {
      const co = Math.cos(ch.a), si = Math.sin(ch.a), R = ch.R + 1, g = ch.g, bw = ch.bw, bh = ch.bh;
      const xa = Math.max(0, Math.floor(ch.x - R)), xb = Math.min(W - 1, Math.ceil(ch.x + R)), ya = Math.max(0, Math.floor(ch.y - R)), yb = Math.min(H - 1, Math.ceil(ch.y + R));
      for (let Y = ya; Y <= yb; Y++) for (let X = xa; X <= xb; X++) {
        const dx = X - ch.x, dy = Y - ch.y, q = Math.round(dx * co + dy * si + ch.cx), k = Math.round(-dx * si + dy * co + ch.cy);
        if (q < 0 || k < 0 || q >= bw || k >= bh) continue;
        const t = g[k * bw + q]; if (!t) continue;
        let c = PAL[(t - 1) * 256 + ch.gv[k * bw + q]];
        if (k === 0 || !g[(k - 1) * bw + q]) c = mix(c, 255, 250, 235, .22); else if (k === bh - 1 || !g[(k + 1) * bw + q]) c = mix(c, 30, 22, 40, .35);
        u32[Y * W + X] = c;
      }
    }
    /* молнии */
    for (const bolt of S.bolts) {
      const k = bolt.ttl / 8;
      for (const ci of bolt.cells) {
        u32[ci] = px(255, 255, 255, 255);
        const x = ci % W, y = (ci / W) | 0;
        if (x > 0 && type[ci - 1] === AIR) u32[ci - 1] = px(160, 200, 255, clamp(200 * k));
        if (x < W - 1 && type[ci + 1] === AIR) u32[ci + 1] = px(160, 200, 255, clamp(200 * k));
        const li = (y >> 1) * lw3 + (x >> 1) * 3; light[li] += .9 * k; light[li + 1] += 1.1 * k; light[li + 2] += 1.6 * k;
      }
    }
    /* метеориты */
    for (const m of S.meteors) {
      for (let k = 0; k < m.trail.length; k += 2) {
        const tx = Math.round(m.trail[k]), ty = Math.round(m.trail[k + 1]), f = k / m.trail.length;
        if (tx >= 0 && tx < W && ty >= 0 && ty < H) { u32[ty * W + tx] = px(255, clamp(80 + 150 * f), clamp(20 * f), clamp(40 + 215 * f)); const li = (ty >> 1) * lw3 + (tx >> 1) * 3; light[li] += .5 * f; light[li + 1] += .25 * f; }
      }
      const mx = Math.round(m.x), my = Math.round(m.y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = mx + dx, yy = my + dy; if (xx < 0 || xx >= W || yy < 0 || yy >= H) continue;
        u32[yy * W + xx] = (dx === 0 && dy === 0) ? px(255, 250, 200, 255) : px(255, 140, 40, 255);
      }
      if (mx >= 0 && mx < W && my >= 0 && my < H) { const li = (my >> 1) * lw3 + (mx >> 1) * 3; light[li] += 2.4; light[li + 1] += 1.4; light[li + 2] += .4; }
    }
    /* свет ракет (пламя сопла) и горящих запалов гранат */
    if (typeof Arms !== 'undefined') for (const o of Arms.list) {
      if (o.dead || (o.k !== 'ROCKET' && o.k !== 'GRENADE')) continue; const mx = Math.round(o.x), my = Math.round(o.y); if (mx < 0 || mx >= W || my < 0 || my >= H) continue;
      const li = (my >> 1) * lw3 + (mx >> 1) * 3, k = o.k === 'ROCKET' ? 1.5 : .3; light[li] += 1.6 * k; light[li + 1] += 1.0 * k; light[li + 2] += .3 * k;
    }
    /* источник жидкости — водопадик: от источника до места, куда бьёт, — сплошная струя цвета жидкости; по ней бегут блики двух скоростей,
       края дрожат; внизу — брызги дугами, облачко водяной пыли и круги по воде от места падения */
    for (const i of SRC) {
      const x = i % W, tpl = life[i], kd = KIND[tpl]; if (kd !== K.LIQUID && kd !== K.POWDER) continue;
      const y0 = (i / W) | 0, bc = PAL[tpl * 256 + 128], br = bc & 255, bgc = (bc >> 8) & 255, bb = (bc >> 16) & 255, liq = kd === K.LIQUID;
      let y = y0 + 1; while (y < H - 1 && y - y0 < 90) { const j = y * W + x, tj = type[j]; if (tj !== AIR && !(tj === tpl && (type[j - 1] === AIR || type[j + 1] === AIR))) break; y++; }
      for (let yy = y0 + 1; yy < y; yy++) {
        const j = yy * W + x, b1 = ((yy - tick) & 3) === 0, b2 = ((yy * 2 + tick * 3) % 7) === 0, tj = type[j];
        if (tj === AIR) u32[j] = b1 || b2 ? px(clamp(br + 100), clamp(bgc + 100), clamp(bb + 80), 240) : px(br, bgc, bb, 215);
        else if (b1 || b2) u32[j] = mix(u32[j], 235, 248, 255, .45);
        if (liq) for (const sx of [x - 1, x + 1]) { const q = yy * W + sx; if (type[q] !== AIR) continue; const w = (yy + (tick >> 1) + sx) % 4;
          u32[q] = w === 0 ? px(clamp(br + 120), clamp(bgc + 120), clamp(bb + 100), 170) : w === 2 ? 0 : px(br, bgc, bb, 85); }   /* края струи дрожат */
      }
      if (y - y0 < 4 || !liq) continue;
      const hitLiq = KIND[type[y * W + x]] === K.LIQUID;
      for (let k = 0; k < 9; k++) {   /* брызги дугами разной высоты */
        const T0 = 16 + (k % 3) * 5, ph = (tick * 2 + k * 11 + x * 7) % T0, side = k & 1 ? 1 : -1, reach = 1 + (k >> 1) % 4;
        const sx = x + side * Math.round(ph / T0 * (reach + 2)), sy = y - 1 - Math.round((ph * (T0 - ph)) / (T0 * T0 / (2 + (k % 3)))) ;
        if (sx > 0 && sx < W - 1 && sy > 0 && type[sy * W + sx] === AIR) u32[sy * W + sx] = px(225, 242, 255, clamp(240 - ph * 9));
      }
      for (let k = 0; k < 10; k++) {   /* облачко водяной пыли: клубится и тает */
        const ph = ((tick + k * 9) % 48) / 48, ang = k * 2.4 + tick * .02, r = 1 + ph * 5;
        const sx = Math.round(x + Math.cos(ang) * r * 1.4), sy = Math.round(y - 1 - ph * 4 - Math.abs(Math.sin(ang)) * 1.5);
        if (sx > 0 && sx < W - 1 && sy > 0 && type[sy * W + sx] === AIR) u32[sy * W + sx] = px(240, 248, 255, clamp(120 * (1 - ph)));
      }
      if (hitLiq) for (let k = 0; k < 3; k++) {   /* круги по воде от места падения */
        const r = ((tick * .35 + k * 6) % 18) | 0; if (r < 2) continue;
        for (const sx of [x - r, x + r]) { if (sx < 1 || sx >= W - 1) continue; let sy = y; while (sy > 1 && KIND[type[(sy - 1) * W + sx]] === K.LIQUID) sy--;
          const j = sy * W + sx; if (KIND[type[j]] === K.LIQUID && type[j - W] === AIR) { u32[j] = mix(u32[j], 240, 250, 255, .6 * (1 - r / 18)); if (type[j - 1] !== AIR) u32[j - 1] = mix(u32[j - 1], 240, 250, 255, .25 * (1 - r / 18)); } }
      }
    }
    /* сток: в воде — воронка, как в унитазе: над стоком крутится водоворот, сужаясь книзу (светлые и тёмные спирали бегут вниз),
       на поверхности — тёмная ямка и бегущая вокруг пена, пузырьки по спирали уходят в сток. На воздухе — тёмные искры по спирали */
    for (const i of DRN) {
      const x = i % W, y = (i / W) | 0, s = (i * 2654435761) >>> 0;
      if (KIND[type[i - W]] === K.LIQUID) {
        let top = y - 1; while (top > 1 && KIND[type[(top - 1) * W + x]] === K.LIQUID && y - top < 40) top--;
        const Hc = y - top;
        for (let yy = y - 1; yy >= top; yy--) {
          const h = y - yy, w = Math.min(7, 1 + h * .4);
          for (let dx = -Math.ceil(w); dx <= Math.ceil(w); dx++) {
            const xx = x + dx, u = dx / w; if (xx < 1 || xx >= W - 1 || Math.abs(u) > 1) continue; const j = yy * W + xx; if (KIND[type[j]] !== K.LIQUID) continue;
            const ph = Math.asin(u) * 2.2 + h * .6 + tick * .4, sv = Math.sin(ph), kk = 1 - Math.abs(u) * .5;
            if (sv > .84) u32[j] = mix(u32[j], 235, 248, 255, .26 * kk); else if (sv < -.72) u32[j] = mix(u32[j], 8, 18, 48, .2 * kk);   /* мягко: едва заметные завитки */
          }
        }
        for (let dx = -10; dx <= 10; dx++) {   /* поверхность: ямка и пена по кругу */
          const xx = x + dx; if (xx < 1 || xx >= W - 1) continue; const j = top * W + xx; if (KIND[type[j]] !== K.LIQUID || type[j - W] !== AIR) continue; const ad = Math.abs(dx);
          if (ad <= 1) u32[j] = mix(u32[j], 6, 14, 36, .38); else if (ad <= 3) u32[j] = mix(u32[j], 14, 30, 70, .18);
          else if (ad <= 7 && (((dx < 0 ? -dx : dx) * 3 + (dx < 0 ? tick : -tick)) % 8 + 8) % 8 < 1) u32[j] = mix(u32[j], 245, 252, 255, .4);
        }
        for (let b = 0; b < 3; b++) {   /* пузырьки по спирали вниз */
          const ph = ((tick + b * 23 + (s & 31)) % 70) / 70, h = (1 - ph) * Hc, w = Math.min(7, 1 + h * .4), a = ph * 14 + b * 1.3;
          const xx = Math.round(x + Math.sin(a) * w * .85), yy = Math.round(y - h), j = yy * W + xx;
          if (yy > top && yy < y && xx > 0 && xx < W - 1 && KIND[type[j]] === K.LIQUID) u32[j] = mix(u32[j], 225, 242, 255, .55);
        }
        continue;
      }
      for (let k = 0; k < 4; k++) {
        const ph = ((tick + ((s >>> (k * 7)) & 63)) % 36) / 36, r = 6 * (1 - ph) + .6, a = ph * 8 + (s & 63) * .1 + k * 1.6;
        const sx = Math.round(x + Math.cos(a) * r), sy = Math.round(y + Math.sin(a) * r * .7); if (sx < 1 || sx >= W - 1 || sy < 1 || sy >= H - 1) continue;
        const j = sy * W + sx; if (type[j] === AIR) u32[j] = ph > .7 ? px(30, 10, 50, 230) : px(120, 60, 190, clamp(60 + 170 * ph));
      }
    }
    if (P) lap('глыбы, молнии');
    shade(am); if (P) lap('затенение');
    ctx.putImageData(img, 0, 0); if (P) lap('вывод клеток');
    /* свечение: размытие 3x3 и вывод; ночью огонь и лава светят сильнее.
       Оптимизация: нет ни одного источника и вспышки — слой уже пустой с прошлого кадра, пересчитывать нечего */
    let lit0 = flash > 0; if (!lit0) for (let k = 0, n = lw * lh * 3; k < n; k++) if (light[k] !== 0) { lit0 = true; break; }
    if ((!lit0 && glowBlank) || (lit0 && !glowBlank && (tick & 1) && flash === 0)) { Sky.draw(S, tick); if (P) lap('небо'); return; }   /* свечение без вспышек — через кадр (холст хранит прошлое) */
    glowBlank = !lit0;
    const gain = 1.6 * (1 + .35 * am.night);
    /* оптимизация: (1 − e^(−v·gain))·255 — по таблице на 1024 шага (v до 8), пересчёт при смене силы */
    const gq = Math.round(gain * 50); if (gq !== glowQ) { glowQ = gq; for (let k = 0; k < 1024; k++) GLUT[k] = clamp((1 - Math.exp(-(k / 128) * gq / 50)) * 255); }
    const G = (v) => GLUT[v >= 7.99 ? 1023 : v <= 0 ? 0 : (v * 128) | 0];
    for (let y = 0; y < lh; y++) {
      for (let x = 0; x < lw; x++) {
        let r = 0, g = 0, b = 0, wsum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy; if (yy < 0 || yy >= lh) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx; if (xx < 0 || xx >= lw) continue;
            const w = (dx === 0 ? 2 : 1) * (dy === 0 ? 2 : 1), li = (yy * lw + xx) * 3;
            r += light[li] * w; g += light[li + 1] * w; b += light[li + 2] * w; wsum += w;
          }
        }
        r = r / 16 + flash * .22; g = g / 16 + flash * .26; b = b / 16 + flash * .4;
        gu32[y * lw + x] = px(G(r), G(g), G(b), 255);
      }
    }
    gctx.putImageData(gimg, 0, 0); if (P) lap('свечение');
    Sky.draw(S, tick); if (P) lap('небо');
  }
  function snapshot(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(bgcv, 0, 0, w, h); x.drawImage(cv, 0, 0, w, h); if (typeof People !== 'undefined' && People.canvas) x.drawImage(People.canvas, 0, 0, w, h); x.globalCompositeOperation = 'screen'; x.imageSmoothingEnabled = true; x.drawImage(gcv, 0, 0, w, h);
    return c;
  }
  Object.assign(R, { init, draw, snapshot, PAL, setSeason });
  return R;
})();
