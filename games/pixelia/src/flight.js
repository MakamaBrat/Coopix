'use strict';
/* ПИКСЕЛИЯ — небо: летательные аппараты, полёты и что из них привозят.
   Когда общество достаточно развито (Новое время в кампании; в свободной игре — свой дом с библиотекой или мастерской,
   четверо взрослых), изобретатель задумывает летательный аппарат: сначала махолёт, после первого удачного полёта —
   дирижабль, потом звездолёт. Под него ровняют площадку; жители строят его по частям (стройматериалы общества).
   Готовый аппарат ждёт ясного дня; экипаж садится по лестнице, жители сходятся смотреть. Мотор может чихнуть и заглохнуть,
   может взорваться; в воздухе отказывает мотор, рвётся крыло, бьют птицы, молния, метеорит, взрывы — всё по-настоящему:
   аварии рвут корабль на обломки (они падают и становятся клетками), разбитый корпус лежит и горит, пока его не разберут.
   Улетевший пропадает на день-два и возвращается: с открыткой, пришельцем, переселенцами, зверьком, яйцом, кристаллом…
   Экипаж в полёте убран из мира (Sim.ents) и лежит в craft.crew; Life.byId находит его через Flight.crewById, поэтому дома и
   семьи за ними сохраняются. Рисование — на слое людей перед человечками (People.draw → Flight.draw), небесный кит — на своём
   слое #sky2 за миром. 1 клетка = 2 точки слоя. Картинки — flightassets.js (FLA). */
const Flight = (function () {
  const KINDS = [
    { k: 'plane', n: 'Махолёт', a: 'махолёт', g: 'махолёта', p: 'махолёте', d: 'махолёту', im: 'ship_plane', pad: 'pad_wood', tr: 'trestle', cost: { wood: 24, stone: 4, bank: 8 }, work: 15000, crew: 2,
      ok: .42, dud: .2, boom: .03, lost: .05, para: false, prop: { k: 'prop_plane', x: .0575, y: .722, edge: true }, lamps: [[.481, .465], [.691, .465]], mat: 0, seats: [[.5, .73], [.64, .73], [.77, .73]],
      cards: ['card_valley', 'card_sakura', 'card_forest'] },
    { k: 'air', n: 'Дирижабль', a: 'дирижабль', g: 'дирижабля', p: 'дирижабле', d: 'дирижаблю', im: 'ship_air', pad: 'pad_grate', tr: 'trestle_m', cost: { wood: 30, stone: 8, bank: 16 }, work: 19000, crew: 3,
      ok: .5, dud: .14, boom: .03, lost: .05, para: true, prop: { k: 'prop4', x: .967, y: .494 }, lamps: [[.05, .547], [.984, .27]], mat: 0, seats: [[.34, .76], [.48, .76], [.62, .76]],
      cards: ['card_peaks', 'card_jungle', 'card_mushroom', 'card_crystal'] },
    { k: 'star', n: 'Звездолёт', a: 'звездолёт', g: 'звездолёта', p: 'звездолёте', d: 'звездолёту', im: 'ship_star', pad: 'pad_star', tr: 'trestle_m', cost: { wood: 14, stone: 26, bank: 30 }, work: 23000, crew: 3,
      ok: .46, dud: .16, boom: .06, lost: .07, para: true, flame: { x: .927, y: .626 }, jets: [[.3, .95], [.62, .95]], lamps: [[.654, .408], [.746, .377]], mat: 2, seats: [[.38, .78], [.55, .78], [.7, .78]],
      cards: ['card_moon', 'card_snowplanet', 'card_galaxy', 'card_bunnies', 'card_ice'] }
  ];
  const NAMES = ['Ласточка', 'Чайка', 'Стриж', 'Заря', 'Мечта', 'Сокол', 'Комета', 'Надежда', 'Восход', 'Буревестник', 'Звёздочка', 'Пионер', 'Ветерок', 'Альбатрос'];
  /* куда долетели: открытка, название, рассказ экипажа, что привезли наверняка */
  const DEST = {
    card_valley: ['Долина замков', 'Долетели до долины с замком на горе. Тамошний король угостил пирогами и вежливо попросил больше не садиться на его башню.', 'fruit'],
    card_sakura: ['Вишнёвые сады', 'Сели посреди цветущих вишен. Вернулись все в лепестках и до сих пор чихают.', 'story'],
    card_forest: ['Светящийся лес', 'Заночевали в лесу, где по ночам светятся деревья. Звёздная лисичка проводила их до опушки — и дальше.', 'pet:pet_fox'],
    card_peaks: ['Ледяные пики', 'Перелетели через снежные горы. Штурман клянётся, что снежный человек помахал им рукой.', 'settlers'],
    card_jungle: ['Джунгли у водопада', 'Над джунглями дирижабль запутался в лианах, зато трюм набили фруктами.', 'fruit'],
    card_mushroom: ['Грибная долина', 'Там грибы ростом с дом и светятся по ночам. Один, кажется, им улыбнулся.', 'mushroom'],
    card_crystal: ['Хрустальные пещеры', 'Залетели в пещеру из живых кристаллов. Эхо до сих пор звенит у них в ушах.', 'crystal'],
    card_moon: ['Луна', 'Облетели Луну! На обратной стороне нашли следы чьих-то маленьких ботинок. Хозяин ботинок нашёлся сам.', 'alien'],
    card_snowplanet: ['Снежная планета', 'Сели на снежной планете, слепили снеговика и оставили ему шарф. Кто-то постучал в иллюминатор.', 'alien'],
    card_galaxy: ['Туманность дракона', 'Видели звёздного дракона: он спал, свернувшись вокруг туманности. Рядом лежало тёплое яйцо.', 'egg'],
    card_bunnies: ['Лунные кролики', 'На Луне живут кролики. Они очень удивились гостям, угостили морковкой, а один запрыгнул в корабль.', 'pet:pet_bunny'],
    card_ice: ['Ледяные острова', 'Над ледяными островами плыли небесные киты. Один увязался за кораблём…', 'whale']
  };
  /* что ещё может оказаться на борту (вдобавок к главному) */
  const EXTRA = {
    plane: [['fruit', 3], ['settlers', 2.5], ['pet', 2], ['fossil', 1.2], ['story', 3]],
    air: [['settlers', 3], ['pet', 2.5], ['crystal', 1.5], ['egg', 1.2], ['fruit', 2], ['story', 2]],
    star: [['alien', 2], ['egg', 2], ['crystal', 2], ['pet', 2], ['ufo', 2], ['whale', 1.2], ['story', 1.5]]
  };
  const PETS = { pet_bunny: 'лунный кролик', pet_cat: 'звёздный котёнок', pet_dragon: 'дракончик', pet_dragon2: 'огненный дракончик', pet_fox: 'звёздная лисичка', pet_axo: 'аксолотль', pet_sheep: 'облачная овечка', pet_bot: 'робот-зайчик' };
  const FLYPET = { pet_dragon: 1, pet_dragon2: 1, pet_sheep: 1 };
  const ALIENS = ['green', 'green', 'al_grey', 'al_purple', 'al_astro', 'al_sci', 'al_pink', 'al_wizard'];
  const ANAMES = ['Зиг-Зо', 'Блип', 'Квиксель', 'Оо-Ла', 'Тринн', 'Глорб', 'Пиу', 'Зорблик', 'Мимзи', 'Ксандр-7'];
  const FUNNY = [
    (e) => e && !e.fem ? e.name + ' вернулся с бородой до пояса и уверяет, что там прошёл целый год.' : (e ? e.name : 'Штурман') + ' вернулась с косой до пят и уверяет, что там прошёл целый год.',
    () => 'Экипаж выучил песни облаков и теперь поёт их по утрам. Соседи просят перестать.',
    () => 'Вернулись загорелыми с одной стороны — с той, что была у окна.',
    () => 'Привезли сувенир — камень. Обычный. Но очень красивый, говорят.',
    () => 'Забыли, куда летали, но очень довольны.',
    () => 'Всю дорогу назад спорили, кто первым увидел дом. Спорят до сих пор.'
  ];
  const st = { tier: 0, tries: [0, 0, 0], wins: [0, 0, 0], cool: 0, trips: [], used: {}, names: 0 };
  const crafts = [], pads = [], guests = [], items = [], parts = [];
  let S = null, nextId = 1, ufo = null, whale = null, inBlast = false, cv2 = null, cx2 = null, LW = 0, LH = 0, sky2Dirty = false;
  const cb = { watch: null, trip: null };
  const rf = Math.random, rr = (n) => (rf() * n) | 0, sgn = (v) => v > 0 ? 1 : v < 0 ? -1 : 0;
  const pickW = (L) => { let t = 0; for (const o of L) t += o[1]; let r = rf() * t; for (const o of L) { r -= o[1]; if (r <= 0) return o[0]; } return L[0][0]; };
  const dayF = () => ((typeof Sky !== 'undefined' && Sky.Y && Sky.Y.daySec) || 240) * 60;
  const alive = (o) => o && !o.dying && !o.z && !o.npc;
  const human = (o) => alive(o) && o.name;
  const tod = () => S.tod === undefined ? .4 : S.tod;
  const isNight = () => { const t = tod(); return t > .84 || t < .2; };

  /* ---------- картинки ---------- */
  const img = {}, cache = new Map();
  function load() { if (typeof FLA === 'undefined' || img.ship_plane) return; for (const k in FLA) { const im = new Image(); im.src = FLA[k]; img[k] = im; } }
  const ok = (k) => img[k] && img[k].complete && img[k].naturalWidth > 0;
  const sizeOf = (K) => ok(K.im) ? [img[K.im].naturalWidth, img[K.im].naturalHeight] : [{ plane: 84, air: 86, star: 72 }[K.k], { plane: 52, air: 61, star: 60 }[K.k]];
  /* картинка с освещением (умножение на цвет окружающего света) и отражением; кэш по ключу */
  function sprite(k, amb, key, flip) {
    const ck = k + (flip ? '<' : '>') + key; let c = cache.get(ck); if (c) return c;
    const im = img[k]; c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d');
    const put = () => { if (flip) { x.translate(c.width, 0); x.scale(-1, 1); } x.drawImage(im, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0); };
    put();
    if (amb) { x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgb(' + amb.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255)).join(',') + ')'; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-in'; put(); x.globalCompositeOperation = 'source-over'; }
    if (cache.size > 260) cache.delete(cache.keys().next().value);
    cache.set(ck, c); return c;
  }

  /* ---------- мир ---------- */
  const plant = (i) => { const t = S.A.type[i]; return t === E.LEAF || t === E.SEED || t === E.CONE || t === E.FSEED || t === E.SPROUT || t === E.LITTER || (t === E.WOOD && S.A.aux[i] !== 0); };
  function groundAt(x, from) {
    x = Math.max(1, Math.min(S.W - 2, Math.round(x)));
    for (let y = Math.max(2, from || 3); y < S.H - 1; y++) { const i = y * S.W + x, t = S.A.type[i]; if (t === E.AIR || KIND[t] === K.GAS || plant(i)) continue; return KIND[t] === K.LIQUID ? -1 : (KIND[t] === K.SOLID || KIND[t] === K.POWDER) ? y : -1; }
    return S.H - 1;
  }
  const hard = (x, y) => { if (x < 1 || x >= S.W - 1 || y >= S.H - 1) return true; if (y < 1) return false; const i = y * S.W + x, t = S.A.type[i]; return t !== E.AIR && (KIND[t] === K.SOLID || KIND[t] === K.POWDER) && !plant(i); };
  const socOf = (c) => typeof Town !== 'undefined' ? Town.byId(c.soc) : null;
  function note(txt, c, big) { if (typeof Town !== 'undefined' && Town.note) Town.note(txt, c ? socOf(c) : null, !!big); }
  const plog = (e, t) => { if (typeof Life !== 'undefined' && Life.plog) Life.plog(e, t); };
  const emote = (e, k, t) => { if (typeof Life !== 'undefined') Life.emote(e, k, t); };
  const sfx = (n, v) => { if (S && S.sfx) S.sfx(n, v); };
  const puff = (x, y, vx, vy, r, l, fire, dark) => { if (typeof Arms === 'undefined' || !Arms.puffs || Arms.puffs.length > 600) return; Arms.puffs.push({ x, y, vx, vy, r, l, L: l, fire: !!fire, dust: !!dark }); };
  const part = (o) => { if (parts.length < 500) parts.push(Object.assign({ vx: 0, vy: 0, g: .02, l: 60, L: 60, col: '#fff2a0', sz: 1 }, o)); };
  const geo = (c) => { const [w, h] = sizeOf(c.K); c.pw = w; c.ph = h; c.wc = w / 2; c.hc = h / 2; };
  const busy = () => crafts.some((c) => c.st === 'board' || c.st === 'start' || c.st === 'fly' || c.st === 'back' || c.st === 'unload' || c.st === 'fall' || c.st === 'dud');
  const padOf = (c) => pads.find((p) => p.id === c.pad) || null;
  const restY = (p) => p.g - 7;   /* низ корабля на козлах: площадка на 1 клетку над землёй, козлы — 6 клеток */

  /* площадка: ровно, сухо, над ней открытое небо, не на домах, огородах, шахтах и у костров */
  function findPad(x, K) {
    const [w, h] = sizeOf(K), pw = Math.ceil(w / 2) + 2, hh = Math.ceil(h / 2) + 10, W = S.W; let best = null;
    for (let d = 0; d <= 200; d += 4) for (const sg of [1, -1]) {
      if (!d && sg < 0) continue;
      const x0 = Math.round(x - pw / 2 + sg * d); if (x0 < 6 || x0 + pw > W - 6) continue;
      if (typeof Houses !== 'undefined' && Houses.list.some((b) => x0 < b.x0 + b.w + 4 && x0 + pw + 4 > b.x0)) continue;
      if (pads.some((p) => x0 < p.x0 + p.w + 3 && x0 + pw + 3 > p.x0)) continue;
      if (crafts.some((c) => c.st !== 'away' && Math.abs(c.x - (x0 + pw / 2)) < (pw + c.wc) / 2 + 3)) continue;
      if (S.camps && S.camps.some((c) => c.x > x0 - 10 && c.x < x0 + pw + 10)) continue;
      if (typeof Works !== 'undefined' && (Works.mines.some((m) => m.x0 > x0 - 7 && m.x0 < x0 + pw + 7) || Works.rods.some((r) => r.x > x0 - 3 && r.x < x0 + pw + 3) || (Works.gardens && Works.gardens.some((g) => g.beds.some((q) => q.x > x0 - 5 && q.x < x0 + pw + 5) || (g.wx != null && g.wx > x0 - 8 && g.wx < x0 + pw + 8))))) continue;
      const gs = []; let okk = true;
      for (let k = 0; k < pw && okk; k++) { const g = groundAt(x0 + k); if (g < 0 || g >= S.H - 2) okk = false; else gs.push(g); }
      if (!okk) continue;
      const srt = gs.slice().sort((a, b) => a - b), g = srt[srt.length >> 1];
      const spread = Math.max(srt[srt.length - 1] - g, g - srt[0]);
      if (spread > 22 || g - hh < 4) continue;   /* площадку ровняют: ямы засыпают, бугры срезают */
      /* над площадкой до самого неба — ничего твёрдого (деревья можно срубить) */
      let blocked = false;
      for (let k = 0; k < pw && !blocked; k += 2) for (let y = 2; y < Math.min(g, gs[k]); y++) { const i = y * W + x0 + k, t = S.A.type[i]; if (t !== E.AIR && KIND[t] !== K.GAS && !plant(i)) { blocked = true; break; } }
      if (blocked) continue;
      if (spread <= 10) return { x0, w: pw, g, gs };
      if (!best || spread < best.spread) best = { x0, w: pw, g, gs, spread };   /* ровного места нет — самое ровное из возможных, земли перекопают больше */
    }
    return best;
  }
  /* выровнять: ямы засыпать, бугры срезать, деревья над площадкой срубить (дрова — обществу) */
  function levelPad(p, s) {
    const W = S.W; let wood = 0;
    for (let k = 0; k < p.w; k++) {
      const x = p.x0 + k, gk = p.gs ? p.gs[k] : p.g;
      for (let y = p.g; y < gk; y++) S.put(y * W + x, E.EARTH);
      for (let y = 2; y < p.g; y++) { const i = y * W + x, t = S.A.type[i]; if (t === E.AIR || KIND[t] === K.GAS) continue; if (plant(i)) { if (t === E.WOOD) wood++; S.put(i, E.AIR); } else if (y >= p.g - 24 && KIND[t] !== K.LIQUID) S.put(i, E.AIR); }
    }
    if (s && wood) s.wood = (s.wood || 0) + Math.round(wood / 6);
    p.gs = null;
  }
  function newPad(site, soc, K) { const p = { id: nextId++, x0: site.x0, w: site.w, g: site.g, gs: site.gs, soc, im: K.pad, tr: K.tr }; levelPad(p, typeof Town !== 'undefined' ? Town.byId(soc) : null); pads.push(p); return p; }
  /* не строить дома на площадке (Houses.findSite) */
  const blocks = (x0, x1) => pads.some((p) => x0 < p.x0 + p.w + 3 && x1 > p.x0 - 3) || crafts.some((c) => (c.st === 'down' || c.st === 'wreck') && x0 < c.x + c.wc / 2 + 3 && x1 > c.x - c.wc / 2 - 3);

  /* ---------- замысел: кто, что и где ---------- */
  function canFly() { return typeof Town !== 'undefined' && typeof Houses !== 'undefined' && typeof Life !== 'undefined' && Life.start && (typeof Era === 'undefined' || !Era.on || Era.idx >= 3); }
  function tickProjects() {
    if (S.frame % 300 !== 17 || !canFly() || S.frame < st.cool) return;
    if (crafts.some((c) => c.st === 'build')) return;
    const t = Math.min(2, st.tier);
    if (crafts.some((c) => c.t === t && c.st !== 'wreck')) return;   /* этот уже есть — летает сам, новый не строят */
    if (crafts.filter((c) => c.st !== 'wreck').length >= 3) return;
    const K = KINDS[t];
    for (const s of Town.socs) {
      const m = Town.members(s), ad = m.filter((e) => human(e) && e.age >= 18 && e.age < 60);
      if (ad.length < 4 || m.length < 5) continue;
      const hs = Houses.list.filter((b) => b.soc === s.id && b.done && !b.ruin);
      if (!hs.length || !hs.some((b) => b.rooms.some((r) => r.role === 'library' || r.role === 'workshop')) && hs.length < 3) continue;
      if ((s.wood || 0) < K.cost.wood * .3) continue;
      const inv = ad.slice().sort((a, b) => ((b.prof === 'scholar' || b.prof === 'crafter') - (a.prof === 'scholar' || a.prof === 'crafter')) || ((b.smart || 0) - (a.smart || 0)) || (rf() - .5))[0];
      const cx = Town.center(s) || inv.x;
      let p = pads.find((q) => q.soc === s.id && !crafts.some((c) => c.pad === q.id && c.st !== 'away'));
      if (p) { const [w] = sizeOf(K); if (p.w < Math.ceil(w / 2) + 2) p = null; else { p.im = K.pad; p.tr = K.tr; } }
      if (!p) {
        const site = findPad(cx + (rf() < .5 ? -1 : 1) * 40, K);
        if (!site) {   /* места нет: старый аппарат своё отлетал — его разбирают, площадка достанется новому */
          const old = crafts.find((o) => o.soc === s.id && o.t < t && (o.st === 'home' || o.st === 'ready') && !o.crew.length && !(o.fix > 0) && !o.burn);
          if (old) { old.st = 'scrap'; old.T = 0; old.salv = 700 + rr(300); note(K_(old) + ' «' + old.name + '» своё отлетал: его разбирают, на площадке будут строить ' + K.a, old, true); }
          continue;
        }
        p = newPad(site, s.id, K);
      }
      const c = makeCraft(s, inv, p, t); st.cool = S.frame + dayF() * .4;
      note(inv.name + (inv.fem ? ' придумала' : ' придумал') + ' ' + K.a + ' «' + c.name + '». Жители «' + s.name + '» взялись его строить', c, true);
      plog(inv, 'Задумал' + (inv.fem ? 'а' : '') + ' ' + K.a + ' «' + c.name + '»'); emote(inv, 'spark', 160);
      return;
    }
  }

  function makeCraft(s, inv, p, t) {
    const K = KINDS[t], c = { id: nextId++, t, K, soc: s ? s.id : null, name: NAMES[st.names++ % NAMES.length], pad: p.id, x: p.x0 + p.w / 2, y: restY(p), g: p.g, g0: p.g, st: 'build', T: 0, prog: 0, paid: 0, hp: 100, burn: 0, char: 0, eng: 0, spin: 0, vx: 0, vy: 0, ang: 0, va: 0, crew: [], wait: [], inv: inv ? inv.id : null, fix: 0, trips: 0, next: 0, dir: (p.x0 + p.w / 2) < S.W / 2 ? 1 : -1 };
    geo(c); crafts.push(c); return c;
  }
  /* ---------- дела жителей (Life) ---------- */
  function opts(e, o, dusk, elder) {
    if (!S || e.soc == null || e.age < 16 || elder || dusk || e.preg) return;
    for (const c of crafts) {
      if (c.soc !== e.soc && c.st !== 'wreck') continue;
      if (Math.abs(c.x - e.x) > 240) continue;
      if (c.st === 'build' && !c.stall) o.push(['fl', (e.prof === 'builder' ? 7 : e.prof === 'crafter' || e.prof === 'scholar' ? 5 : 2.4) * (c.inv === e.id ? 3 : 1), { k: 'build', c }]);
      else if (c.fix > 0 && !c.burn && (c.st === 'ready' || c.st === 'home' || c.st === 'down')) o.push(['fl', e.prof === 'builder' ? 7 : 3, { k: 'fix', c }]);
      else if ((c.st === 'wreck' || c.st === 'scrap') && !c.burn && c.salv > 0 && !c.wet) o.push(['fl', e.prof === 'builder' ? 4 : c.st === 'scrap' ? 3 : 1.2, { k: 'salv', c }]);
    }
  }
  function begin(e, j) {
    const c = j.c, K = c.K;
    const txt = j.k === 'build' ? 'Строит ' + K.a + ' «' + c.name + '»' : j.k === 'fix' ? 'Чинит ' + K.a + ' «' + c.name + '»' : c.st === 'scrap' ? 'Разбирает старый ' + K.a + ' «' + c.name + '»' : 'Разбирает обломки ' + K.g;
    const gx = j.k === 'salv' ? c.x + (sgn(e.x - c.x) || 1) * c.wc * (.25 + rf() * .2) : c.x + (rf() - .5) * c.wc * .8;
    Life.start(e, 'fl', 'Идёт: ' + txt.charAt(0).toLowerCase() + txt.slice(1), 900, Math.max(3, Math.min(S.W - 4, gx)));
    e.flj = j; e.flTxt = txt; e.dur = 420 + rr(300);
  }
  function work(e) {
    const j = e.flj; if (!j) { e.tt = Math.min(e.tt, 2); return; }
    const c = j.c;
    if (crafts.indexOf(c) < 0) { e.flj = null; e.tt = Math.min(e.tt, 2); return; }
    if (j.k === 'watch' || j.k === 'greet') { watchStep(e, j); return; }
    if (j.k === 'board') { if (c.st !== 'board') { e.flj = null; e.tt = Math.min(e.tt, 2); return; } if (Math.abs(e.x - c.x) < 2.4) boardIn(e, c); return; }
    if (j.k === 'home') return;
    if (e.phase === 'go' && Math.abs(e.x - c.x) < c.wc * .5 + 6) { e.phase = 'do'; e.goal = null; e.nav = null; e.idle = 1; e.tt = Math.max(e.tt, e.dur || 300); }   /* дошёл до корабля (хоть с краю: вокруг обломки) — за работу */
    if (e.phase !== 'do') return;
    if (e.flTxt) e.txt = e.flTxt;
    e.idle = 1; e.act = 'dig'; e.at = 3; if (Math.abs(c.x - e.x) > c.wc * .5) e.dir = sgn(c.x - e.x) || 1; else if (rf() < .008) e.dir = -e.dir;
    const k = e.prof === 'builder' ? 2 : 1;
    if (j.k === 'build') {
      if (c.st !== 'build') { e.tt = Math.min(e.tt, 2); return; }
      if (c.stall) { e.txt = 'Ждёт стройматериалы для ' + c.K.g + ' «' + c.name + '»'; e.act = null; e.tt = Math.min(e.tt, 60); return; }
      c.prog = Math.min(c.paid / 10, c.prog + k / c.K.work);
      if (rf() < .025) spark(e.x + (e.dir || 1) * 2.6, e.y - 7, 3);
      if (e.tt % 150 === 0 && Town.earn) Town.earn(e, 1);
    } else if (j.k === 'fix') {
      if (!(c.fix > 0)) { e.tt = Math.min(e.tt, 2); return; }
      c.fix -= k; if (rf() < .025) spark(e.x + (e.dir || 1) * 2.6, e.y - 7, 3);
      if (c.fix <= 0) { c.fix = 0; c.hp = 100; c.char = Math.max(0, c.char - .6); c.cv = null; note(K_(c) + ' «' + c.name + '» снова цел', c); }
    } else if (j.k === 'salv') {
      if ((c.st !== 'wreck' && c.st !== 'scrap') || !(c.salv > 0)) { e.tt = Math.min(e.tt, 2); return; }
      const before = c.salv; c.salv -= k;
      if (Math.floor(before / 90) !== Math.floor(c.salv / 90)) salvChunk(c);
      if (c.salv <= 0) { removeCraft(c); note(c.st === 'scrap' ? K_(c) + ' «' + c.name + '» разобрали на части — площадка свободна' : 'Обломки ' + c.K.g + ' «' + c.name + '» разобрали', c); }
    }
  }
  const K_ = (c) => c.K.n;
  function spark(x, y, n) { for (let q = 0; q < n; q++) part({ x, y, vx: (rf() - .5) * .6, vy: -.2 - rf() * .5, g: .04, l: 12 + rr(10), col: rf() < .5 ? '#fff2a0' : '#ffb040' }); }

  /* ---------- зрители и встречающие ---------- */
  function gather(c, why) {
    for (const e of S.ents) {
      if (!human(e) || e.sleep || e.fight || e.age < 3 || e.carriedBy != null || e.heldBy != null || e.swim || e.room) continue;
      if (e.flj && (e.flj.k === 'board' || e.task === 'fl')) continue;
      if (e.task === 'heal' || e.task === 'bury' || e.task === 'fight' || e.task === 'arm' || e.task === 'wed' || e.preg > 1150) continue;
      if (Math.abs(e.x - c.x) > 180 || rf() < .12) continue;
      const sd = e.x < c.x ? -1 : 1, d = c.wc / 2 + 5 + rf() * 22, tx = Math.max(4, Math.min(S.W - 5, c.x + sd * d));
      Life.start(e, 'fl', why === 'greet' ? 'Бежит встречать ' + c.K.a + ' «' + c.name + '»' : 'Смотрит на испытание ' + c.K.g + ' «' + c.name + '»', 2600, tx);
      e.flj = { k: why, c }; e.hurry = why === 'greet';
    }
  }
  function watchStep(e, j) {
    const c = j.c;
    if (e.phase !== 'do') return;
    e.idle = 1; e.dir = sgn(c.x - e.x) || e.dir;
    const up = c.st === 'fly' || c.st === 'back' || c.st === 'fall';
    if (up && c.g0 - c.y > 6) { e.gaze = 6; e.gazeX = c.x; }
    if (c.st === 'start' && rf() < .004) emote(e, rf() < .5 ? 'ask' : 'note', 70);
    if (c.st === 'away' || c.st === 'home' || c.st === 'ready' || c.st === 'wreck' || c.st === 'down') { if (!e.flEnd) { e.flEnd = 1; e.tt = Math.min(e.tt, 90 + rr(160)); } }
  }
  /* что зрители делают, когда всё решилось: радуются, огорчаются, пугаются */
  function release(c, mood) {
    for (const e of S.ents) {
      if (!e.flj || e.flj.c !== c || (e.flj.k !== 'watch' && e.flj.k !== 'greet')) continue;
      e.flEnd = 1;
      if (mood === 'joy') { e.cheerT = 90 + rr(90); if (rf() < .5) emote(e, 'heart', 110); e.tt = Math.min(e.tt, 150 + rr(150)); }
      else if (mood === 'sad') { emote(e, 'down', 120); e.tt = Math.min(e.tt, 100 + rr(100)); }
      else if (mood === 'fear') { emote(e, 'alert', 110); e.fear = 50 + rr(40); e.tt = Math.min(e.tt, 40 + rr(80)); }
      else e.tt = Math.min(e.tt, 60 + rr(80));
    }
  }

  /* ---------- экипаж ---------- */
  function chooseCrew(c) {
    const s = socOf(c); if (!s) return [];
    const skip = c.skip || {}, can = (e) => !(skip[e.id] > S.frame) && human(e) && e.soc === s.id && e.age >= 18 && e.age < 58 && !e.preg && !e.sleep && !e.fight && e.hp > 70 && !e.room && e.carriedBy == null && Math.abs(e.x - c.x) < 220 && e.task !== 'heal' && e.task !== 'bury';
    const out = [], inv = S.ents.find((e) => e.id === c.inv);
    if (inv && can(inv)) out.push(inv);
    const first = st.wins[c.t] === 0 && st.tries[c.t] === 0, n = Math.max(1, (first ? 1 : 1 + rr(c.K.crew)) + (out.length ? 0 : 1));
    const pool = S.ents.filter((e) => can(e) && out.indexOf(e) < 0 && e.mate !== (out[0] && out[0].id)).sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x) + (rf() - .5) * 60);   /* охотнее — кто ближе к площадке */
    while (out.length < n && pool.length) out.push(pool.shift());
    return out;
  }
  function boardIn(e, c) {
    const k = S.ents.indexOf(e); if (k < 0) return;
    S.ents.splice(k, 1); e.away = c.id; e.task = null; e.flj = null; e.act = null; e.goal = null; e.nav = null; e.gaze = 0;
    c.crew.push(e); c.wait = c.wait.filter((id) => id !== e.id);
    plog(e, 'Сел' + (e.fem ? 'а' : '') + ' в ' + c.K.a + ' «' + c.name + '»'); sfx('tap', .5);
  }
  /* высадить экипаж: ok — спокойно по лестнице; rough — ушибы; crash — удар, многие гибнут; para — с парашютом с высоты */
  function exitCrew(c, mode, power) {
    const list = c.crew.splice(0);
    list.forEach((e, q) => {
      e.away = null; e.task = null; e.tt = 0; e.goal = null; e.nav = null; e.phase = null; e.idle = 0; e.sleep = 0; e.room = null; e.act = null; e.at = 0; e.flj = null; e.fear = 0; e.vy = 0; e.fy = 0; e.kx = 0;
      const gx = Math.max(4, Math.min(S.W - 5, c.x + (mode === 'ok' ? (q - (list.length - 1) / 2) * 3 : (rf() - .5) * c.wc * .6)));
      if (mode === 'para') { e.x = gx; e.y = Math.max(HB0 + 2, Math.round(c.y - c.hc * .5)); e.para = 1; e.paraT = 0; e.stun = 9999; S.ents.push(e); plog(e, 'Выпрыгнул' + (e.fem ? 'а' : '') + ' с парашютом из ' + c.K.g); return; }
      const g = groundAt(gx); e.x = gx + .5; e.y = (g > 0 ? g : Math.round(c.y)) - 1;
      S.ents.push(e); e.noDebris = S.frame + 120;   /* свои же обломки только что выбравшихся не добивают */
      if (mode === 'rough') { e.hp -= 8 + rf() * 28; e.hurt = 14; e.stun = 30; emote(e, 'shake', 90); }
      else if (mode === 'crash') {
        e.hp -= (35 + rf() * 95) * (power || 1) * (e.age > 55 ? 1.3 : 1); e.kx = (rf() - .5) * 2.4; e.vy = -.5 - rf(); e.tumble = 30; e.stun = 40; e.hurt = 20;
        if (c.burn && rf() < .35) e.burn = 70;
        if (e.hp <= 0) { S.die(e, 'fall', 'разбился при крушении ' + c.K.g + ' «' + c.name + '»'); return; }
        plog(e, 'Выжил' + (e.fem ? 'а' : '') + ' при крушении ' + c.K.g + ' «' + c.name + '»'); emote(e, 'shake', 120);
      } else if (mode === 'fallen') { e.hp = 0; e.tumble = 30; S.die(e, 'fall', 'разбился, упав с высоты на ' + c.K.p + ' «' + c.name + '»'); return;   /* высота убивает: с неба без парашюта не выживают */
      } else if (mode === 'fire') { e.hp -= 10 + rf() * 30; e.burn = rf() < .4 ? 60 : 0; e.fear = 80; e.dir = rf() < .5 ? -1 : 1; emote(e, 'alert', 90); }
    });
    return list;
  }
  const HB0 = 14;

  /* ---------- корабль: состояние ---------- */
  function stepCraft(c) {
    c.T++;
    if ((c.st === 'start' || c.st === 'fly') && S.frame % 20 === 0) for (const e of S.ents) if (human(e) && !e.sleep && !e.room && !e.fight && e.carriedBy == null && Math.abs(e.x - c.x) < 200) {   /* весь народ оборачивается и смотрит вслед */
      e.gaze = 40; e.gazeX = c.x; if (!e.walk) e.dir = sgn(c.x - e.x) || e.dir;
      if (rf() < .03) emote(e, rf() < .6 ? 'note' : rf() < .5 ? 'heart' : 'alert', 90);
    }
    if (c.burn > 0) burnStep(c);
    if (c.spinV == null) c.spinV = 0;
    c.spinV += ((c.eng || 0) * .9 - c.spinV) * .04; c.spin += c.spinV;
    switch (c.st) {
      case 'build': {
        if (c.prog >= c.paid / 10 - 1e-9 && c.paid < 10 && S.frame % 60 === 0) { if (pay(c)) { c.paid++; c.stall = false; } else c.stall = true; }
        if (c.prog >= 1) { c.st = 'ready'; c.T = 0; c.stall = false; note(K_(c) + ' «' + c.name + '» построен. Ждут ясного дня для испытания', c, true); }
        break;
      }
      case 'ready': case 'home': readyStep(c); break;
      case 'board': {
        c.wait = c.wait.filter((id) => { const ok2 = S.ents.some((e) => e.id === id && human(e) && e.task === 'fl' && e.flj && e.flj.c === c); if (!ok2) (c.skip || (c.skip = {}))[id] = S.frame + dayF(); return ok2; });   /* не дошёл (путь закрыт, отвлекли) — сегодня его больше не зовут */
        if (!c.wait.length || c.T > 1500) {
          if (!c.crew.length) { c.st = c.trips ? 'home' : 'ready'; c.T = 0; release(c); for (const e of S.ents) if (e.flj && e.flj.c === c && e.flj.k === 'board') { e.flj = null; e.tt = Math.min(e.tt, 2); } break; }
          for (const e of S.ents) if (e.flj && e.flj.c === c && e.flj.k === 'board') { e.flj = null; e.tt = Math.min(e.tt, 2); }
          c.st = 'start'; c.T = 0; sfx('engine', 1);
        }
        break;
      }
      case 'start': startStep(c); break;
      case 'dud': if (c.T === 100) { exitCrew(c, 'ok'); c.st = c.trips ? 'home' : 'ready'; c.T = 0; c.next = S.frame + 1200; release(c, 'sad'); } else if (c.T < 70 && c.T % 6 === 0) { const [ex, ey] = enginePt(c); puff(ex, ey, (rf() - .5) * .3, -.25, 1.4, 90, false, true); } break;
      case 'fly': case 'back': case 'fall': flyStep(c); break;
      case 'away': awayStep(c); break;
      case 'unload': unloadStep(c); break;
      case 'down': if (!(c.fix > 0) && !c.burn) { c.st = 'ready'; c.T = 0; c.g = Math.round(c.y); } break;
      case 'sink': sinkStep(c); break;
      case 'wreck': if (c.wet && S.frame % 30 === 0) bubbles(c); break;
    }
    if (c.eng > 0 && c.st !== 'start' && c.st !== 'fly' && c.st !== 'back') c.eng = Math.max(0, c.eng - .01);
    if ((c.st === 'build' || c.st === 'ready' || c.st === 'home' || c.st === 'down' || c.st === 'wreck') && (S.frame + c.id) % 30 === 0) supportCheck(c);
    if (c.st !== 'away' && (S.frame + c.id) % 20 === 0 && !c.burn) fireCheck(c);
  }
  function pay(c) {
    const s = socOf(c); if (!s) return false;
    const K = c.K, w = Math.ceil(K.cost.wood / 10), sn = Math.ceil(K.cost.stone / 10), b = Math.ceil(K.cost.bank / 10);
    let dw = Math.max(0, w - (s.wood || 0)), ds = Math.max(0, sn - (s.stone || 0));
    if ((dw || ds) && S.realism) return false;
    if ((s.bank || 0) < b + (dw + ds) * 2) return false;
    s.wood = Math.max(0, (s.wood || 0) - w); s.stone = Math.max(0, (s.stone || 0) - sn); s.bank -= b + (dw + ds) * 2;
    return true;
  }
  function readyStep(c) {
    if (c.fix > 0 || c.burn || busy() || S.frame < (c.next || 0) || S.frame % 60) return;
    if (c.st === 'ready' && c.T < 900) return;
    const t = tod(); if (t < .28 || t > .58 || (S.weather | 0) === 3 || (S.weather | 0) === 2) return;
    const crew = chooseCrew(c); if (!crew.length) return;
    { const L = topOf(c.x - c.wc / 2 - 110, c.x - c.wc / 2 - 4), R = topOf(c.x + c.wc / 2 + 4, c.x + c.wc / 2 + 110), d = L > R + 4 ? -1 : R > L + 4 ? 1 : (c.x < S.W / 2 ? 1 : -1); if (c.K.k !== 'star') c.dir = d; }   /* взлетают в сторону, где ниже дома и горы */
    c.st = 'board'; c.T = 0; c.crew = []; c.lastCrew = []; c.out = []; c.bailed = 0; c.exploded = 0; c.wait = crew.map((e) => e.id); { const gg = groundAt(Math.round(c.x), Math.max(2, Math.floor(c.y) - 2)); c.g0 = gg > 0 && gg - c.y < 12 ? gg : Math.round(c.y + 7); } c.topY = null; c.failed = false; c.lost = false; c.ang = 0; c.vx = c.vy = 0;
    for (const e of crew) { Life.start(e, 'fl', 'Идёт к ' + c.K.d + ' «' + c.name + '» — полетит в небо', 1500, c.x + (rf() - .5) * 2); e.flj = { k: 'board', c }; e.hurry = true; emote(e, 'spark', 100); }
    gather(c, 'watch');
    const names = crew.map((e) => e.name).join(', ');
    const msg = (c.trips ? 'Новый полёт ' + c.K.g + ' «' + c.name + '»: ' : 'Испытание ' + c.K.g + ' «' + c.name + '»: ') + names + (crew.length > 1 ? ' садятся' : (crew[0].fem ? ' садится' : ' садится')) + ' на борт';
    note(msg, c, true); if (cb.watch) cb.watch(c, msg);
  }
  /* точка мотора на корабле (клетки мира): у махолёта — нос, у дирижабля — винт, у звездолёта — сопло */
  function anchor(c, fx, fy) {
    const w = c.pw, h = c.ph, flip = c.dir > 0, ax = (flip ? 1 - fx : fx) * w - w / 2, ay = fy * h - h / 2, ca = Math.cos(c.ang || 0), sa = Math.sin(c.ang || 0);
    return [c.x + (ax * ca - ay * sa) / 2, c.y - c.hc + (ax * sa + ay * ca) / 2];
  }
  function enginePt(c) { const K = c.K; return K.flame ? anchor(c, K.flame.x, K.flame.y) : K.prop ? anchor(c, K.prop.x, K.prop.y) : [c.x, c.y - c.hc / 2]; }
  function startStep(c) {
    const K = c.K, D = K.k === 'star' ? 300 : 220;
    c.eng = Math.min(1, c.T / (D * .8));
    if (c.T % 20 === 0) sfx('engine', .5 + c.eng * .6);
    if (c.T % 5 === 0) { const [ex, ey] = enginePt(c); puff(ex, ey, -c.dir * .2 * (K.k === 'air' ? -1 : 1) + (rf() - .5) * .2, -.1 - rf() * .1, .9 + rf() * .6, 60 + rr(30)); }
    if (K.k === 'star') { c.cd = c.T < 240 ? 3 - Math.floor(c.T / 80) : 0; if (c.T > 200 && c.T % 3 === 0) for (const [jx, jy] of K.jets) { const [x, y] = anchor(c, jx, jy); puff(x, y + 1, (rf() - .5) * .8, .1, 1.2, 50, rf() < .4); } }
    if (c.T >= D) ignite(c);
  }
  function failP(c, tr) { return 1 - Math.min(.9, c.K.ok + .12 * tr + .1 * st.wins[c.t] + (c.trips ? .1 : 0)); }
  function ignite(c) {
    const K = c.K, t = c.t, tr = st.tries[t]; st.tries[t]++;
    const boomP = K.boom * Math.pow(.75, tr) * (c.hp < 60 ? 2 : 1), dudP = K.dud * Math.pow(.72, tr), r = rf();
    c.cd = 0;
    if (r < boomP) { engineBoom(c); return; }
    if (r < boomP + dudP) { c.st = 'dud'; c.T = 0; c.eng = 0; c.fix = 500 + rr(700); sfx('sputter', 1); note('Мотор ' + K.g + ' «' + c.name + '» чихнул и заглох. Экипаж вылезает, будут чинить', c, true); return; }
    c.st = 'fly'; c.T = 0; c.vx = 0; c.vy = 0; c.failed = false; c.lift = 0; c.pass = 0; c.passT = 0;
    c.failAt = rf() < failP(c, tr) ? 16 + rf() * 100 : -1;   /* высота отказа (от земли площадки; корабль на козлах уже на 7 клетках) */ c.failK = K.k === 'plane' ? (rf() < .3 ? 'wing' : 'engine') : K.k === 'air' ? (rf() < .3 ? 'fire' : 'engine') : (rf() < .25 ? 'fire' : 'engine');
    c.lost = rf() < K.lost; sfx('whoosh', .8);
    for (const e of c.crew) plog(e, 'Взлетел' + (e.fem ? 'а' : '') + ' на ' + K.p + ' «' + c.name + '»');
    if (K.k === 'star') for (let q = 0; q < 16; q++) puff(c.x + (rf() - .5) * c.wc * .8, c.y + 1, (rf() - .5) * 1.2, -.1 - rf() * .2, 1.5 + rf(), 80 + rr(40), q < 6);
  }
  function engineBoom(c) {
    const [ex, ey] = enginePt(c);
    if (typeof Arms !== 'undefined') Arms.fx(ex, ey, 4.5, 1);
    inBlast = true; S.blast(Math.round(ex), Math.round(ey), 3, .55); inBlast = false;
    c.hp -= 45 + rr(20); c.char = Math.min(1, c.char + .35); c.burn = 300 + rr(300); c.eng = 0; c.cd = 0;
    exitCrew(c, 'fire'); release(c, 'fear'); sfx('boom', .8);
    note('Взрыв в моторе ' + c.K.g + ' «' + c.name + '»! Экипаж выбрался, корабль горит', c, true);
    if (c.hp <= 0) wreck(c, .8, ex, ey); else { c.st = c.trips ? 'home' : 'ready'; c.T = 0; c.fix = 1600 + rr(800); }
  }

  /* ---------- полёт ---------- */
  function fail(c, k) {
    if (c.failed) return; c.failed = true; c.failK = k || c.failK; c.topY = c.y;
    const [ex, ey] = enginePt(c);
    if (c.failK === 'fire') { c.burn = 400; note('Пожар на борту ' + c.K.g + ' «' + c.name + '»!', c, true); }
    else if (c.failK === 'wing') { c.va = c.dir * (.01 + rf() * .02); for (let q = 0; q < 6; q++) part({ x: c.x, y: c.y - c.hc * .8, vx: (rf() - .5) * .8, vy: -rf() * .4, g: .01, l: 120, col: '#e8d8b0', sz: 2, sway: 1 }); note('У ' + c.K.g + ' «' + c.name + '» порвалось крыло!', c, true); }
    else { note('Мотор ' + c.K.g + ' «' + c.name + '» заглох в воздухе!', c, true); }
    c.eng = 0; sfx('sputter', 1); for (let q = 0; q < 8; q++) puff(ex, ey, (rf() - .5) * .3, -.1, 1.2, 100, false, true);
  }
  /* впереди по ходу (до 44 клеток) гора, дерево-великан или дом на высоте корабля — пилот тянет вверх */
  function ahead(c) {
    const d = sgn(c.vx) || c.dir;
    for (let k = 2; k < 46; k += 4) { const x = Math.round(c.x + d * (c.wc * .5 + k)); if (x < 1 || x >= S.W - 1) break; for (let y = Math.max(1, Math.round(c.y - c.hc * .6)); y <= Math.round(c.y + 8); y += 3) if (hard(x, y) || (typeof Houses !== 'undefined' && Houses.blocks(x, y))) return true; }
    return false;
  }
  /* верх препятствий на полосе x0..x1: самая высокая крыша, гора, крона */
  function topOf(x0, x1) { let top = S.H; for (let x = Math.max(1, Math.round(Math.min(x0, x1))); x <= Math.min(S.W - 2, Math.round(Math.max(x0, x1))); x += 3) for (let y = 2; y < top; y++) { const i = y * S.W + x, t = S.A.type[i]; if ((t !== E.AIR && KIND[t] !== K.GAS && KIND[t] !== K.LIQUID) || (typeof Houses !== 'undefined' && Houses.blocks(x, y))) { top = y; break; } } return top; }
  function flyStep(c) {
    const K = c.K, alt = c.g0 - c.y, T = c.T;
    if ((c.failed || c.st === 'fall') && c.st !== 'back') c.topY = Math.min(c.topY == null ? c.y : c.topY, c.y);   /* верх падения: с какой высоты рухнул */
    if (T % 6 === 0) c.blk = (c.st === 'fly' || c.st === 'back') && ahead(c);
    if (c.st === 'fly') {
      if (!c.failed && c.failAt >= 0 && alt > c.failAt) fail(c);
      if (!c.failed && c.hp < 30 && rf() < .004) fail(c, 'engine');
      const on = !c.failed || c.failK === 'fire';
      if (c.failed && c.failK === 'fire' && c.hp < 50) c.eng = Math.max(0, c.eng - .01);
      else if (on) c.eng = Math.min(1, c.eng + .02);
      if (K.k === 'plane') {
        if (c.eng > .3 && !c.lift && !c.blk && T < 240 && !c.failed) {   /* долгий разбег по земле: колёса пылят, скорость набирается понемногу */
          c.vx += (c.dir * .34 - c.vx) * .008; c.vy = 0; c.ang += (0 - c.ang) * .1;
          if (T % 3 === 0) puff(c.x - c.dir * c.wc * .3, c.y, -c.dir * .2 + (rf() - .5) * .2, -.08 - rf() * .1, .8 + rf() * .5, 40 + rr(20));
        } else if (c.eng > .3) {
          if (!c.lift) { c.lift = 1; c.pass = 0; c.passT = 0; }
          const out = c.pass >= 2 && c.passT > 120, top = c.hc + 18;   /* два круга над деревней, потом в облака */
          if (!out && c.passT > 200 && ((c.dir > 0 && c.x > S.W - c.wc - 30) || (c.dir < 0 && c.x < c.wc + 30))) { c.dir = -c.dir; c.pass++; c.passT = 0; }
          c.passT++;
          const wantY = c.blk ? -.32 : out ? -.2 : c.y < top + 10 ? 0 : alt < 30 ? -.06 : -.1;
          c.vx += (c.dir * (c.blk ? .1 : .3) - c.vx) * .015; c.vy += (wantY - c.vy) * .02;
          c.ang += (-c.dir * (c.vy < -.05 ? .12 : .03) + Math.sin(T * .05) * .02 - c.ang) * .04;
        }
        else if (c.failK === 'wing') { c.ang += c.va; c.vy = Math.min(1.6, c.vy + .02); c.vx *= .99; }
        else { c.vy = Math.min(.36, c.vy + .005); c.vx *= .998; c.ang += (c.dir * .14 - c.ang) * .03; }
      } else if (K.k === 'air') {
        if (c.eng > .3 && !c.failed) { c.vx += ((c.blk ? 0 : c.dir * .05 + (S.wind || 0) * .06) - c.vx) * .02; c.vy += ((c.blk ? -.16 : -.075) - c.vy) * .02; c.ang = Math.sin(T * .03) * .03; }
        else { c.vy = Math.min(c.burn ? .5 : .12, c.vy + (c.burn ? .004 : .0015)); c.vx += ((S.wind || 0) * .05 - c.vx) * .01; c.ang = Math.sin(T * .05) * .05; }
      } else {
        if (c.eng > .3) {
          if (alt < 34) { c.vy = Math.max(-.55, c.vy - .006); c.ang += (0 - c.ang) * .05; c.vx *= .95; }
          else if (c.blk) { c.vx *= .95; c.vy = Math.max(-.7, c.vy - .01); c.ang += (0 - c.ang) * .05; } else { c.ang += (-c.dir * .45 - c.ang) * .02; c.vx = Math.max(-1.3, Math.min(1.3, c.vx + c.dir * .012)); c.vy = Math.max(-1.0, c.vy - .006); }
        } else { c.vy = Math.min(2, c.vy + .02); c.ang += c.dir * .006; c.vx *= .995; }
      }
      if (K.para && c.failed && c.crew.length && alt > 25 && c.vy > .15 && !c.bailed) { c.bailed = 1; exitCrew(c, 'para'); note('Экипаж ' + c.K.g + ' «' + c.name + '» выпрыгнул с парашютами!', c, true); }
    } else if (c.st === 'back') backStep(c);
    else { c.vy = Math.min(3, c.vy + .05); c.ang += c.va || 0; c.vx *= .995; }   /* fall: падает без мотора */
    hazards(c);
    /* движение по шагам с проверкой касаний */
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(c.vx), Math.abs(c.vy)) / .5));
    for (let q = 0; q < n; q++) {
      c.x += c.vx / n; c.y += c.vy / n;
      if (c.st === 'back' && c.y >= c.ty && Math.abs(c.tx - c.x) < 2.5) { c.y = c.ty; touchDown(c, 'ground'); return; }
      const h = contact(c); if (h) { touchDown(c, h); return; }
      if (crafts.indexOf(c) < 0 || (c.st !== 'fly' && c.st !== 'back' && c.st !== 'fall')) return;
    }
    if (c.st === 'fly' && (c.y < -3 || c.x < -c.wc / 2 - 6 || c.x > S.W + c.wc / 2 + 6)) { goAway(c); return; }
    if (c.y > S.H + c.hc) { removeCraft(c); return; }
    trail(c);
  }
  function trail(c) {
    const K = c.K;
    if (K.k === 'star' && c.eng > .2) {
      const [fx, fy] = anchor(c, K.flame.x, K.flame.y), a = c.ang, bx = Math.cos(a) * -c.dir, by = Math.sin(a) * -c.dir;
      puff(fx + bx * 2, fy + by * 2, bx * .3 + (rf() - .5) * .2, by * .3 + (rf() - .5) * .2, .7, 10, true);
      if (c.T % 2 === 0) puff(fx + bx * 3, fy + by * 3, (rf() - .5) * .15, (rf() - .5) * .15, 1 + rf() * .6, 70 + rr(40));
      if (c.g0 - c.y < 40 || c.st === 'back') for (const [jx, jy] of K.jets) if (rf() < .5) { const [x, y] = anchor(c, jx, jy); puff(x, y + 1, (rf() - .5) * .3, .3 + rf() * .2, .7, 12, true); }
    } else if (K.k === 'plane' && c.eng > .2 && c.T % 7 === 0) { const [x, y] = enginePt(c); puff(x - c.dir * 2, y, -c.dir * .1, -.05, .7, 40); }
    if (c.burn && c.T % 3 === 0) { puff(c.x + (rf() - .5) * c.wc * .6, c.y - c.hc * (.3 + rf() * .6), (rf() - .5) * .2, -.2, 1, 22, true); puff(c.x + (rf() - .5) * c.wc * .5, c.y - c.hc * .9, (rf() - .5) * .1, -.25, 1.6, 120, false, true); }
    if ((c.failed && !c.burn) || c.hp < 40) if (c.T % 5 === 0) { const [x, y] = enginePt(c); puff(x, y, (rf() - .5) * .15, -.15, 1.2, 100, false, true); }
  }
  /* касание земли, воды, дерева, дома: снизу и спереди */
  function contact(c) {
    const W = S.W, yb = Math.floor(c.y), x0 = Math.floor(c.x - c.wc * .3), x1 = Math.floor(c.x + c.wc * .3);
    if (yb >= S.H - 1) return 'ground';
    let wet = false;
    if (yb >= 1) for (let x = x0; x <= x1; x += 2) {
      if (x < 1 || x >= W - 1) continue;
      const i = yb * W + x, t = S.A.type[i];
      if (t === E.AIR || KIND[t] === K.GAS) continue;
      if (plant(i)) { brush(c, i); continue; }
      if (KIND[t] === K.LIQUID) { wet = true; continue; }
      if (KIND[t] === K.SOLID || KIND[t] === K.POWDER) return 'ground';
    }
    const mv = sgn(c.vx), sx = Math.floor(c.x + mv * c.wc * .44);
    if (mv && sx > 0 && sx < W - 1) for (let y = Math.max(1, Math.floor(c.y - c.hc * .75)); y < yb; y += 2) {
      const i = y * W + sx, t = S.A.type[i]; if (t === E.AIR || KIND[t] === K.GAS) continue;
      if (plant(i)) { brush(c, i); continue; }
      if (KIND[t] === K.SOLID || KIND[t] === K.POWDER) return 'wall';
    }
    if (typeof Houses !== 'undefined' && yb > 2) for (let x = x0; x <= x1; x += 4) if (Houses.blocks(x, yb)) return 'house';
    return wet ? 'water' : null;
  }
  function brush(c, i) {
    const t = S.A.type[i]; S.put(i, E.AIR);
    if (rf() < .3) part({ x: i % S.W, y: (i / S.W) | 0, vx: (rf() - .5) * .5 + c.vx * .3, vy: -rf() * .3, g: .02, l: 60 + rr(40), col: t === E.WOOD ? '#6a4a2a' : rf() < .5 ? '#4e8a3a' : '#3a6e2c', sz: 1, sway: 1 });
    c.vx *= .985; c.vy *= .985; c.hp -= .25;
  }
  function touchDown(c, kind) {
    const v = Math.hypot(c.vx, c.vy), W = S.W;
    if (c.fallFrom === 'wreck' || (c.st === 'fall' && c.hp <= 0 && c.cv && c.wrecked)) {   /* остов съехал и лёг: без нового взрыва */
      let g = S.H - 1; for (let x = Math.floor(c.x - c.wc * .3); x <= c.x + c.wc * .3; x += 2) { const gk = groundAt(x, Math.max(2, Math.floor(c.y - 4))); if (gk > 0 && gk < g) g = gk; }
      c.st = 'wreck'; c.fallFrom = null; c.y = Math.min(c.y, g + 1); c.vx = c.vy = 0; c.va = 0; dust(c, 8); if (v > 1) knock(c, 2 + rr(3), .5, c.pw / 2, c.ph); return;
    }
    if (c.fallFrom === 'build') {   /* под стройкой подкопали землю — недостроенный корпус осел, стройку продолжают на новом месте */
      let g = S.H - 1; for (let x = Math.floor(c.x - c.wc * .3); x <= c.x + c.wc * .3; x += 2) { const gk = groundAt(x, Math.max(2, Math.floor(c.y - 4))); if (gk > 0 && gk < g) g = gk; }
      c.fallFrom = null; c.st = 'build'; c.y = Math.min(c.y, g); c.vx = c.vy = 0; c.va = 0; c.ang = 0; c.prog = Math.max(0, c.prog - (v > .6 ? .2 : .05)); c.paid = Math.min(c.paid, Math.ceil(c.prog * 10)); dust(c, 12); sfx('tap', .8);
      note('Под стройкой ' + c.K.g + ' «' + c.name + '» осела земля — корпус съехал, часть работы пропала', c, true); return;
    }
    if (c.fallFrom && v < 1.1) {   /* подкопали землю — съехал вниз: помят, но цел */
      let g = S.H - 1; for (let x = Math.floor(c.x - c.wc * .3); x <= c.x + c.wc * .3; x += 2) { const gk = groundAt(x, Math.max(2, Math.floor(c.y - 4))); if (gk > 0 && gk < g) g = gk; }
      c.fallFrom = null; c.st = 'down'; c.y = Math.min(c.y, g); c.vx = c.vy = 0; c.va = 0; c.ang = Math.max(-.15, Math.min(.15, c.ang)); c.hp -= 15 + v * 25; c.fix = Math.max(c.fix || 0, 900); dust(c, 10); sfx('tap', .8); if (c.hp <= 0) wreck(c, .5); return;
    }
    c.fallFrom = null;
    if (kind === 'water') { c.st = 'sink'; c.T = 0; c.vx *= .3; c.vy = 0; c.eng = 0; splash(c); note(K_(c) + ' «' + c.name + '» сел на воду и тонет! Экипаж плывёт к берегу', c, true); exitCrew(c, 'ok'); release(c, 'fear'); return; }
    /* где земля под кораблём */
    let g = S.H - 1; for (let x = Math.floor(c.x - c.wc * .3); x <= c.x + c.wc * .3; x += 2) { const gk = groundAt(x, Math.max(2, Math.floor(c.y - 4))); if (gk > 0 && gk < g) g = gk; }
    if (c.st === 'back' && v < .6 && Math.abs(c.ang) < .3 && kind !== 'house') { landHome(c); return; }
    if (c.st !== 'fall' && kind === 'ground' && v < .45 && Math.abs(c.ang) < .35) { c.y = Math.min(c.y, g); c.vx = c.vy = 0; c.ang *= .3; c.st = 'down'; c.T = 0; c.eng = 0; c.hp -= 10; c.fix = 900 + rr(600); dust(c, 10); exitCrew(c, 'ok'); release(c, 'sad'); note(K_(c) + ' «' + c.name + '» сел' + ' на вынужденную посадку. Будут чинить', c, true); return; }
    if (c.st !== 'fall' && kind === 'ground' && v < 1.05 && Math.abs(c.ang) < .6) {
      c.y = Math.min(c.y, g); c.ang = Math.max(-.15, Math.min(.15, c.ang)); c.st = 'down'; c.T = 0; c.eng = 0; c.hp -= 45; c.fix = 2200 + rr(800);
      knock(c, 4 + rr(5), .7, c.pw / 2, c.ph); dust(c, 22); sfx('boom', .4); S.shake = Math.max(S.shake || 0, 4);
      exitCrew(c, 'rough'); release(c, 'fear'); note('Жёсткая посадка ' + c.K.g + ' «' + c.name + '»: корабль помят, экипаж в синяках', c, true);
      if (c.hp <= 0) wreck(c, .6);
      return;
    }
    c.y = Math.min(c.y, g + 2); crash(c, v, kind);
  }
  function crash(c, v, kind) {
    const power = Math.min(1.7, .55 + v * .55) * (c.K.k === 'star' ? 1.25 : 1);
    if (kind === 'house' && typeof Houses !== 'undefined') Houses.blast(Math.round(c.x), Math.round(c.y - 2), 6, power);
    const names = c.crew.map((e) => e.name), drop = c.topY != null ? c.y - c.topY : 0;
    wreck(c, power);
    const left = exitCrew(c, drop > 26 ? 'fallen' : 'crash', power), dead = left.filter((e) => e.dying).map((e) => e.name);
    release(c, 'fear');
    note(K_(c) + ' «' + c.name + '» разбился' + (names.length ? (dead.length ? '. Погиб' + (dead.length > 1 ? 'ли' : (left.find((e) => e.dying).fem ? 'ла' : '')) + ': ' + dead.join(', ') : '. Экипаж чудом выжил') : ''), c, true);
  }
  /* обломки: корабль рвётся на куски 8×8 точек, часть улетает (Houses.debris — падают и становятся клетками), остаток лежит и горит */
  function makeCv(c) {
    if (c.cv) return c.cv;
    const src = sprite(c.K.im, null, 'd', c.dir > 0), cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; const x = cv.getContext('2d'); x.drawImage(src, 0, 0);
    if (c.char > 0) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(26,14,10,' + Math.min(.75, c.char * .75).toFixed(2) + ')'; x.fillRect(0, 0, cv.width, cv.height); x.globalCompositeOperation = 'source-over'; }
    return c.cv = cv;
  }
  function knock(c, n, power, ox, oy) {
    const cv = makeCv(c), w = cv.width, h = cv.height, x = cv.getContext('2d'), d = x.getImageData(0, 0, w, h).data, CH = 8, cand = [];
    for (let j = 0; j < Math.ceil(h / CH); j++) for (let i = 0; i < Math.ceil(w / CH); i++) { const px = Math.min(w - 1, i * CH + 4), py = Math.min(h - 1, j * CH + 4); if (d[(py * w + px) * 4 + 3] > 0) cand.push([i, j, Math.hypot(i * CH + 4 - ox, j * CH + 4 - oy) + rf() * 30]); }
    cand.sort((a, b) => a[2] - b[2]);
    const ca = Math.cos(c.ang || 0), sa = Math.sin(c.ang || 0), cxp = c.x * 2, cyp = (c.y - c.hc) * 2;
    for (const [i, j] of cand.slice(0, n)) {
      const pc = document.createElement('canvas'); pc.width = pc.height = CH; const px2 = pc.getContext('2d'); px2.drawImage(cv, i * CH, j * CH, CH, CH, 0, 0, CH, CH);
      const id = px2.getImageData(0, 0, CH, CH), dd = id.data; for (let py = 0; py < CH; py++) for (let px = 0; px < CH; px++) { const o = (py * CH + px) * 4, r = Math.hypot((px >> 1) - 1.5, (py >> 1) - 1.5); if (r > 1.6 + rf() * 1.2) dd[o + 3] = 0; } px2.putImageData(id, 0, 0);
      x.clearRect(i * CH + 1, j * CH + 1, CH - 2, CH - 2);
      const lx = i * CH + 4 - w / 2, ly = j * CH + 4 - h / 2, wx = cxp + lx * ca - ly * sa, wy = cyp + lx * sa + ly * ca, dx = lx - (ox - w / 2), dy = ly - (oy - h / 2), dl = Math.hypot(dx, dy) || 1, pw2 = Math.min(1.2, power), sp = (.8 + rf() * 1.6) * pw2;   /* куски летят на 10–30 клеток, не в небо */
      if (typeof Houses !== 'undefined' && Houses.debris && Houses.debris.length < 520) Houses.debris.push({ cv: pc, x: wx - 4, y: wy - 4, vx: dx / dl * sp + c.vx * 2, vy: dy / dl * sp * .5 - (.8 + rf()) * pw2, r: 0, vr: (rf() - .5) * .3, mat: c.burn || c.char > .5 ? (rf() < .5 ? 3 : c.K.mat) : c.K.mat, t: 0 });
    }
  }
  function wreck(c, power, bx, by) {
    const K = c.K, W = S.W, cx = bx != null ? bx : c.x, cy = by != null ? by : c.y - 2;
    c.char = Math.min(1, c.char + .45); c.cv = null; makeCv(c);
    knock(c, Math.round((K.k === 'star' ? 26 : 18) * Math.min(1.4, power)), power, (cx - c.x) * 2 + c.pw / 2, (cy - c.y + c.hc) * 2 + c.ph / 2);
    if (typeof Arms !== 'undefined') Arms.fx(cx, cy, K.k === 'star' ? 9 : K.k === 'air' ? 8 : 5, power);
    inBlast = true; S.blast(Math.round(cx), Math.round(cy), K.k === 'star' ? 7 : K.k === 'air' ? 5 : 4, Math.min(1.3, power * (K.k === 'star' ? 1 : .75))); inBlast = false;
    /* горящие клочья: оболочка дирижабля и топливо звездолёта */
    const nf = K.k === 'air' ? 26 : K.k === 'star' ? 18 : 8;
    for (let q = 0; q < nf; q++) { const xx = Math.round(c.x + (rf() - .5) * c.wc * .8), yy = Math.round(c.y - 2 - rf() * c.hc * .6); if (xx < 2 || xx >= W - 2 || yy < 2 || yy >= S.H - 2) continue; const i = yy * W + xx; if (S.A.type[i] === E.AIR) { S.put(i, E.FIRE); if (S.launch && rf() < .6) S.launch(i, (rf() - .5) * 2.4, -1 - rf() * 2); } }
    c.st = 'wreck'; c.T = 0; c.vx = c.vy = 0; c.eng = 0; c.va = 0; c.ang = Math.max(-.22, Math.min(.22, c.ang * .3 + (rf() - .5) * .25)); c.burn = 500 + rr(700); c.salv = 1400 + rr(600); c.hp = 0;
    let g = S.H - 1; for (let x = Math.floor(c.x - c.wc * .3); x <= c.x + c.wc * .3; x += 2) { const gk = groundAt(x, Math.max(2, Math.floor(c.y - 6))); if (gk > 0 && gk < g) g = gk; }
    c.y = Math.min(S.H - 2, Math.min(c.y, g + 1)); c.wrecked = 1;
    sfx('boom', 1); S.shake = Math.max(S.shake || 0, 8);
  }
  function removeCraft(c) { const k = crafts.indexOf(c); if (k >= 0) crafts.splice(k, 1); }
  /* разбирают обломки: кусок с картинки уходит в запасы общества */
  function salvChunk(c) {
    const s = socOf(c) || (typeof Town !== 'undefined' && Town.socs.find((q) => Math.abs((Town.center(q) || 0) - c.x) < 200));
    if (s) { if (c.K.mat === 2) s.stone = (s.stone || 0) + 1; else s.wood = (s.wood || 0) + 1; }
    const cv = makeCv(c), x = cv.getContext('2d'), CH = 8, w = cv.width, h = cv.height, d = x.getImageData(0, 0, w, h).data;
    for (let j = 0; j < Math.ceil(h / CH); j++) for (let i = 0; i < Math.ceil(w / CH); i++) { let any = false; for (let py = j * CH; py < Math.min(h, j * CH + CH) && !any; py += 2) for (let px = i * CH; px < Math.min(w, i * CH + CH); px += 2) if (d[(py * w + px) * 4 + 3]) { any = true; break; } if (any) { x.clearRect(i * CH, j * CH, CH, CH); for (let q = 0; q < 2; q++) puff(c.x + (i * CH - w / 2) / 2, c.y - c.hc + j * CH / 2, (rf() - .5) * .2, -.05, 1, 40, false, true); return; } }
  }
  function splash(c) { for (let q = 0; q < 20; q++) part({ x: c.x + (rf() - .5) * c.wc * .7, y: c.y - 1, vx: (rf() - .5) * 1.2, vy: -.6 - rf() * .9, g: .06, l: 30 + rr(20), col: rf() < .5 ? '#bfe4ff' : '#7ab8e8', sz: 1 }); sfx('hiss', 1); }
  function bubbles(c) { part({ x: c.x + (rf() - .5) * c.wc * .5, y: c.y - c.hc * .5, vx: 0, vy: -.25, g: -.002, l: 50, col: '#bfe4ff', sz: 1 }); }
  function dust(c, n) { for (let q = 0; q < n; q++) puff(c.x + (rf() - .5) * c.wc, c.y - .5, (rf() - .5) * .8, -.05 - rf() * .1, 1.2 + rf(), 50 + rr(40), false, true); }
  function sinkStep(c) {
    c.y += .025; c.ang += (c.dir * .2 - c.ang) * .01; if (c.T % 12 === 0) bubbles(c);
    const g = groundAt(Math.round(c.x));
    if (c.T > 400 || (g > 0 && c.y >= g)) { c.st = 'wreck'; c.wet = 1; c.burn = 0; c.salv = 0; c.char = Math.min(1, c.char + .2); c.cv = null; makeCv(c); note(K_(c) + ' «' + c.name + '» ушёл на дно', c); }
  }
  /* опасности в небе и на земле */
  function hazards(c) {
    const W = S.W, x0 = c.x - c.wc * .45, x1 = c.x + c.wc * .45, y0 = c.y - c.hc * .9, y1 = c.y;
    if (typeof Works !== 'undefined' && Works.birds) for (const b of Works.birds) {
      if (b.dead || b.x < x0 || b.x > x1 || b.y < y0 || b.y > y1) continue;
      b.dead = true; b.vx *= .3; b.vy = -.3; c.hp -= 5 + rf() * 8;
      for (let q = 0; q < 8; q++) part({ x: b.x, y: b.y, vx: (rf() - .5) * .7, vy: -rf() * .5, g: .006, l: 90 + rr(60), col: rf() < .5 ? '#f4f0e6' : '#9a8a78', sz: 1, sway: 1 });
      sfx('tap', .6);
      if (c.st === 'fly' && c.K.k === 'plane' && !c.failed && rf() < .3) { note('Птица попала в винт ' + c.K.g + ' «' + c.name + '»!', c, true); fail(c, 'engine'); }
    }
    if (S.meteors) for (let k = S.meteors.length - 1; k >= 0; k--) { const m = S.meteors[k]; if (m.x < x0 || m.x > x1 || m.y < y0 || m.y > y1) continue; S.meteors.splice(k, 1); note('Метеорит попал в ' + c.K.a + ' «' + c.name + '»!', c, true); if (typeof Arms !== 'undefined') Arms.fx(m.x, m.y, 6, 1.1); S.blast(Math.round(m.x), Math.round(m.y), 6, 1.05); }
    if (crafts.indexOf(c) < 0 || (c.st !== 'fly' && c.st !== 'back' && c.st !== 'fall')) return;
    /* гроза: в летящий корабль бьёт молния */
    if ((S.weather | 0) === 3 && c.y < S.H * .7 && rf() < .0035) bolt(c, Math.round(c.x + (rf() - .5) * c.wc * .5), Math.round(c.y - c.hc * .9));
    /* звездопад на большой высоте ночью (звездолёт) */
    if (c.K.k === 'star' && isNight() && c.y < 30 && rf() < .0012 && S.meteor) S.meteor(Math.max(3, Math.min(W - 4, c.x + (rf() - .5) * 60)), rf() < .5 ? -1 : 1);
    if (c.hp <= 0 && c.st !== 'fall') breakup(c);
    if (c.st === 'fly' && c.burn && c.K.k === 'air' && c.hp < 40 && !c.exploded) { c.exploded = 1; breakup(c); }
  }
  /* развалился в воздухе: взрыв, куски, остаток падает */
  function breakup(c) {
    if (typeof Arms !== 'undefined') Arms.fx(c.x, c.y - c.hc * .6, c.K.k === 'plane' ? 5 : 9, 1.2);
    knock(c, c.K.k === 'plane' ? 12 : 20, 1.1, c.pw / 2, c.ph * .4); sfx('boom', 1);
    c.topY = c.y;
    if (c.K.para && c.crew.length && c.g0 - c.y > 25) { exitCrew(c, 'para'); note('Экипаж ' + c.K.g + ' «' + c.name + '» успел выпрыгнуть с парашютами', c, true); }
    c.st = 'fall'; c.eng = 0; c.va = (rf() - .5) * .04; c.burn = Math.max(c.burn, 200); note(K_(c) + ' «' + c.name + '» развалился в воздухе!', c, true);
  }
  /* молния бьёт в корабль: путь сверху до точки удара */
  function bolt(c, x, y) {
    const cells = []; let bx = x + rr(9) - 4; for (let yy = 1; yy < y; yy++) { if (rf() < .4) bx += rf() < .5 ? -1 : 1; bx += sgn(x - bx) * (rf() < (yy / y) ? 1 : 0); bx = Math.max(1, Math.min(S.W - 2, bx)); cells.push(yy * S.W + bx); }
    if (S.bolts) S.bolts.push({ cells, ttl: 8 }); if (S.stats) S.stats.lightning++; S.shake = Math.max(S.shake || 0, 4); sfx('zap', 1);
    zap(c, x, y);
  }
  function zap(c, x, y) {
    if (c.st === 'build') { c.prog = Math.max(0, c.prog - .12); c.paid = Math.min(c.paid, Math.ceil(c.prog * 10)); c.char = Math.min(1, c.char + .2); c.burn = Math.max(c.burn, 300); spark(x, y, 14); note('Молния ударила в стройку ' + c.K.g + ' «' + c.name + '»', c, true); return; }
    c.hp -= 30 + rf() * 20; c.char = Math.min(1, c.char + .2); c.cv = c.st === 'wreck' ? c.cv : null; spark(x, y, 14);
    if (c.K.k === 'air' || rf() < .5) c.burn = Math.max(c.burn, 400);
    if ((c.st === 'fly' || c.st === 'back') && !c.failed && rf() < .6) { note('Молния ударила в ' + c.K.a + ' «' + c.name + '»!', c, true); fail(c, c.K.k === 'air' ? 'fire' : 'engine'); }
    else note('Молния ударила в ' + c.K.a + ' «' + c.name + '»', c);
    if (c.hp <= 0 && (c.st === 'ready' || c.st === 'home' || c.st === 'down' || c.st === 'build')) wreck(c, .7);
  }
  /* пожар на корабле: горит, чернеет, поджигает вокруг; дождь и вода гасят */
  function burnStep(c) {
    if (c.wet) { c.burn = 0; return; }
    c.burn--; const air = c.st === 'fly' || c.st === 'fall' || c.st === 'back';
    if ((S.weather | 0) === 1 || (S.weather | 0) === 3) c.burn -= 2;
    c.char = Math.min(1, c.char + .0009 * (c.K.k === 'air' ? 2 : 1));
    if (c.st === 'build') { c.prog = Math.max(0, c.prog - .0004); c.paid = Math.min(c.paid, Math.ceil(c.prog * 10)); if (c.prog <= 0) { removeCraft(c); note('Стройка ' + c.K.g + ' «' + c.name + '» сгорела дотла', c, true); return; } }
    else if (c.st !== 'wreck') c.hp -= c.K.k === 'air' ? .2 : .05;
    if (S.frame % 6 === 0) { const x = Math.round(c.x + (rf() - .5) * c.wc * .7), y = Math.round(c.y - 1 - rf() * c.hc * (air ? .8 : .5)); if (x > 1 && x < S.W - 2 && y > 1 && y < S.H - 2) { const i = y * S.W + x; if (S.A.type[i] === E.AIR) S.put(i, E.FIRE); } }
    if (c.T % 3 === 0) puff(c.x + (rf() - .5) * c.wc * .6, c.y - c.hc * (.2 + rf() * .6), (rf() - .5) * .2, -.2, 1, 22, true);
    if (c.T % 5 === 0) puff(c.x + (rf() - .5) * c.wc * .5, c.y - c.hc * .9, (rf() - .5) * .1, -.25, 1.6, 130, false, true);
    if (c.st === 'wreck' && c.cv && S.frame % 40 === 0) { const x = c.cv.getContext('2d'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(26,14,10,.06)'; x.fillRect(0, 0, c.cv.width, c.cv.height); x.globalCompositeOperation = 'source-over'; }
    if (c.hp <= 0 && (c.st === 'ready' || c.st === 'home' || c.st === 'down' || c.st === 'build')) { note(K_(c) + ' «' + c.name + '» сгорел', c, true); wreck(c, .6); }
    if (c.burn <= 0) c.burn = 0;
  }
  function fireCheck(c) {
    const W = S.W; let hot = 0;
    for (let k = 0; k < 14; k++) { const x = Math.round(c.x + (rf() - .5) * c.wc * .9), y = Math.round(c.y - rf() * c.hc - 1); if (x < 1 || x >= W - 1 || y < 1 || y >= S.H - 1) continue; const i = y * W + x, t = S.A.type[i]; if (t === E.FIRE || t === E.LAVA || S.A.burn[i] !== 0) hot++; }
    if (hot >= (c.K.k === 'air' ? 1 : 2) && rf() < .5) { c.burn = 300 + rr(400); c.char = Math.min(1, c.char + .1); if (c.st !== 'wreck') note('Загорелся ' + c.K.a + ' «' + c.name + '»!', c, true); }
  }
  /* опора: подкопали землю — корабль падает */
  function supportCheck(c) {
    const pd = padOf(c), base = pd && Math.abs(c.x - (pd.x0 + pd.w / 2)) < 2 && Math.abs(c.y - restY(pd)) < 1.5 ? pd.g : Math.round(c.y);   /* на козлах — земля площадки, иначе — под самим корпусом */
    let n = 0, m = 0; for (let x = Math.floor(c.x - c.wc * .3); x <= c.x + c.wc * .3; x += 3) { m++; for (let y = base - 1; y <= base + 3; y++) if (hard(x, y) || (typeof Houses !== 'undefined' && Houses.blocks(x, y))) { n++; break; } }
    if (n < m * .25) { c.fallFrom = c.st; c.st = 'fall'; c.vy = 0; c.va = (rf() - .5) * .02; c.g0 = base; if (c.crew.length) exitCrew(c, 'ok'); }
  }

  /* ---------- улетел и вернулся ---------- */
  function goAway(c) {
    c.st = 'away'; c.T = 0; c.dur = dayF() * (.9 + rf() * 1.1); c.side = c.y < 0 ? 0 : sgn(c.x - S.W / 2);
    const used = st.used[c.t] || (st.used[c.t] = []); let L = c.K.cards.filter((k) => used.indexOf(k) < 0); if (!L.length) { used.length = 0; L = c.K.cards.slice(); } c.card = L[rr(L.length)]; used.push(c.card);
    release(c, 'joy'); sfx('ok', 1);
    note(K_(c) + ' «' + c.name + '» скрылся за облаками! Ждём назад через день-два', c, true);
  }
  function awayStep(c) {
    if (c.lost) { if (c.T > c.dur * 2.3) walkBack(c); return; }
    if (c.T < c.dur || busy() || S.frame % 30) return;
    const t = tod(); if (t < .3 || t > .68 || (S.weather | 0) === 3) return;
    comeBack(c);
  }
  function comeBack(c) {
    let p = padOf(c);
    if (p && (crafts.some((o) => o !== c && o.pad === p.id && o.st !== 'away') || (typeof Houses !== 'undefined' && Houses.list.some((b) => p.x0 < b.x0 + b.w && p.x0 + p.w > b.x0)))) p = null;
    if (p && p.g !== groundAt(p.x0 + p.w / 2) && Math.abs(groundAt(p.x0 + p.w / 2) - p.g) > 2) p = null;
    if (!p) { const s = socOf(c), site = findPad(s && Town.center(s) || S.W / 2, c.K); if (site) { p = newPad(site, c.soc, c.K); c.pad = p.id; } }
    if (!p) { c.T = Math.floor(c.dur * .8); return; }
    c.tx = p.x0 + p.w / 2; c.ty = restY(p); c.g = p.g; c.g0 = p.g;
    if (c.K.k === 'star' || c.side === 0) { c.x = Math.max(c.wc / 2, Math.min(S.W - c.wc / 2, c.tx + (rf() - .5) * 60)); c.y = -2; }
    else { c.x = c.side < 0 ? -c.wc / 2 - 2 : S.W + c.wc / 2 + 2; c.y = Math.max(c.hc + 4, c.ty - 50); }
    c.hy = Math.min(c.ty - 24, topOf(c.x, c.tx) - 14);
    c.dir = sgn(c.tx - c.x) || c.dir; c.st = 'back'; c.T = 0; c.eng = 1; c.vx = 0; c.vy = c.K.k === 'star' ? .4 : 0; c.ang = 0; c.failed = false; c.rough = rf() < .12; c.hp = Math.max(c.hp, 60);
    gather(c, 'greet');
    const msg = 'Возвращается ' + c.K.a + ' «' + c.name + '»! Все бегут встречать'; note(msg, c, true); if (cb.watch) cb.watch(c, msg);
  }
  function backStep(c) {
    const K = c.K, dx = c.tx - c.x, dy = c.ty - c.y, far = Math.abs(dx) > 2;
    if (far) {
      const hy = c.hy != null ? c.hy : c.ty - 24, sp = K.k === 'air' ? .14 : K.k === 'star' ? .5 : .26;
      c.vx += (sgn(dx) * Math.min(sp, Math.abs(dx) * .025 + .03) - c.vx) * .05;
      c.vy += (Math.max(-.25, Math.min(K.k === 'star' ? .5 : .22, (hy - c.y) * .03)) - c.vy) * .06;
      c.ang += ((K.k === 'plane' ? c.dir * .05 : 0) - c.ang) * .05;
    } else {
      c.vx *= .85; c.x += dx * .06;
      const want = c.rough ? Math.min(.95, .12 + (24 - Math.min(24, dy)) * .04) : Math.min(K.k === 'air' ? .1 : .14, Math.max(.03, dy * .02));
      c.vy += (want - c.vy) * .08; c.ang += (0 - c.ang) * .08;
    }
  }
  function landHome(c) {
    if (Math.abs(c.x - c.tx) > 3) { let g = S.H - 1; for (let x = Math.floor(c.x - c.wc * .3); x <= c.x + c.wc * .3; x += 2) { const gk = groundAt(x, Math.max(2, Math.floor(c.y - 4))); if (gk > 0 && gk < g) g = gk; } c.tx = c.x; c.ty = Math.min(c.y, g); }   /* сел не на площадку — выгружаются там, где сел */
    c.st = 'unload'; c.T = 0; c.x = c.tx; c.y = c.ty; c.vx = c.vy = 0; c.ang = 0; c.eng = .6; dust(c, 14); sfx('tap', 1);
    c.cargo = gifts(c);
  }
  /* выгрузка: экипаж по одному, за ним гости и находки; потом открытка */
  function unloadStep(c) {
    const n = c.crew.length + (c.cargo ? c.cargo.ppl.length : 0);
    if (c.T >= 50 && c.T % 34 === 16 && c.crew.length) {
      const e = c.crew[0], keep = c.crew.slice(1); c.crew = [e]; exitCrew(c, 'ok'); c.crew = keep; c.lastCrew = (c.lastCrew || []).concat(e);
      e.x = c.x + (rf() - .5) * 3; e.cheerT = 60; emote(e, 'heart', 120); plog(e, 'Вернул' + (e.fem ? 'ась' : 'ся') + ' из полёта: ' + DEST[c.card][0]);
      c.out = (c.out || []).concat(e.name);
      return;
    }
    if (!c.crew.length && c.cargo && !c.cargo.done && c.T > 60) { c.cargo.done = true; unpack(c, c.cargo); return; }
    if (!c.crew.length && c.cargo && c.cargo.done && c.T > 60 + n * 34 + 80) finishTrip(c);
  }
  function gifts(c) {
    const D = DEST[c.card], main = D[2], L = [main];
    if (rf() < .55) { let x = pickW(EXTRA[c.K.k]); if (x !== main && !(x === 'alien' && main === 'alien')) L.push(x); }
    return { list: L, ppl: [], done: false, text: [] };
  }
  function unpack(c, cg) {
    const s = socOf(c), pilot = c.lastCrew && c.lastCrew[0];
    for (const g of cg.list) {
      const [k, arg] = g.split(':');
      if (k === 'fruit') { const n = 16 + rr(14); if (s) s.food = (s.food || 0) + n; cg.text.push('Трюм полон заморских фруктов и рыбы: еды прибавилось на ' + n + '.'); }
      else if (k === 'settlers' && S.ents.length > 62) { const n = 16 + rr(14); if (s) s.food = (s.food || 0) + n; cg.text.push('Хотели привезти переселенцев, но в городе тесно — привезли еды: ' + n + '.'); }
      else if (k === 'settlers') {
        const n = Math.min(2 + rr(3), 66 - S.ents.length), got = [];
        for (let q = 0; q < n; q++) {
          const kid = q === n - 1 && n > 2 && rf() < .5, x = c.x + (q - n / 2) * 3, g0 = groundAt(x);
          S.spawnEnt(Math.round(x), (g0 > 0 ? g0 : c.g) - 1, false, typeof People !== 'undefined' ? People.randomForm() : null, null, { fem: q % 2 === 1, age: kid ? 4 + rf() * 8 : 18 + rf() * 22 });
          const e = S.ents[S.ents.length - 1]; if (!e) continue; e.gen = typeof Era !== 'undefined' && Era.on ? Era.gen : 1; if (s) { e.soc = s.id; e.stash = null; } emote(e, 'ask', 120); plog(e, 'Прилетел' + (e.fem ? 'а' : '') + ' на ' + c.K.p + ' «' + c.name + '» из далёких краёв'); got.push(e.name);
        }
        cg.text.push('С ними прилетели переселенцы из далёких краёв: ' + got.join(', ') + '.');
      } else if (k === 'pet') {
        const im = arg || ['pet_bunny', 'pet_cat', 'pet_dragon', 'pet_fox', 'pet_axo', 'pet_sheep', 'pet_bot', 'pet_dragon2'][rr(c.K.k === 'plane' ? 4 : 8)];
        const own = pilot || null; addPet(im, c.x + 4, own);
        cg.text.push('Привезли зверька — ' + PETS[im] + (own ? '. Хозяин' + (own.fem ? 'ка' : '') + ' — ' + own.name + ', от не' + (own.fem ? 'ё' : 'го') + ' зверёк ни на шаг.' : '.'));
      } else if (k === 'egg') { addItem('egg', c.x + c.wc / 2 + 4, { hatch: S.frame + dayF() * (1 + rf()), pet: rf() < .6 ? 'pet_dragon' : 'pet_dragon2' }); cg.text.push('Привезли странное тёплое яйцо. Иногда оно шевелится…'); }
      else if (k === 'crystal') { const x = libX(s) || c.x - c.wc / 2 - 5; addItem('crystal', x, { glow: [.7, .45, 1] }); cg.text.push('Привезли светящийся кристалл — его поставили ' + (libX(s) ? 'у библиотеки' : 'у площадки') + '.'); }
      else if (k === 'mushroom') { addItem('mushroom', c.x - c.wc / 2 - 7, { glow: [1, .55, .9], grow: 1 }); cg.text.push('Посадили светящийся гриб из Грибной долины. Он растёт!'); }
      else if (k === 'fossil') { const x = libX(s) || c.x - c.wc / 2 - 6; addItem('fossil', x, {}); cg.text.push('Привезли череп дракона. Поставили на видном месте и всем показывают.'); }
      else if (k === 'alien') { const a = addAlien(c.x + 2, s); cg.text.push('С ними прилетел пришелец! Зовёт себя ' + a.name + ' и обещает немного погостить.'); }
      else if (k === 'whale') { whaleSoon = S.frame + 600; cg.text.push('Экипаж уверяет, что за кораблём летел небесный кит. Ночью посмотрите на небо.'); }
      else if (k === 'ufo') { ufoSoon = { at: S.frame + dayF() * (.4 + rf() * .5), x: c.x }; cg.text.push('Всю дорогу назад за кораблём держался странный огонёк…'); }
      else if (k === 'story') cg.text.push(FUNNY[rr(FUNNY.length)](pilot));
    }
  }
  let whaleSoon = 0, ufoSoon = null;
  function libX(s) { if (!s || typeof Houses === 'undefined') return null; const b = Houses.list.find((q) => q.soc === s.id && q.done && !q.ruin && q.rooms.some((r) => r.role === 'library')); return b ? b.x0 - 5 : null; }
  function finishTrip(c) {
    const t = c.t; st.wins[t]++; st.tier = Math.max(st.tier, Math.min(2, t + 1)); c.trips++;
    c.st = 'home'; c.T = 0; c.eng = 0; c.next = S.frame + dayF() * (1.4 + rf() * 1.2); c.fix = c.hp < 70 ? 600 : 0;
    const D = DEST[c.card], trip = { id: st.trips.length + 1, ship: c.name, kind: c.K.n, card: c.card, dest: D[0], story: D[1], gifts: c.cargo.text.slice(), crew: c.out || [], day: typeof Town !== 'undefined' && Town.dayStr ? Town.dayStr() : '', next: st.wins[t] === 1 && t < 2 ? KINDS[t + 1].n : null };
    st.trips.unshift(trip); if (st.trips.length > 40) st.trips.pop();
    c.out = []; c.cargo = null; release(c, 'joy'); sfx('chime', 1);
    note(K_(c) + ' «' + c.name + '» вернулся из полёта: ' + D[0] + '. ' + trip.gifts.join(' '), c, true);
    if (trip.next) note('Учёные взялись за новое: ' + trip.next.toLowerCase(), c, true);
    if (cb.trip) cb.trip(trip);
  }
  function walkBack(c) {
    const side = c.side || (rf() < .5 ? -1 : 1), x = side < 0 ? 6 : S.W - 7, names = c.crew.map((e) => e.name);
    const list = c.crew.splice(0);
    list.forEach((e, q) => { e.away = null; e.task = null; e.tt = 0; e.flj = null; e.goal = null; e.nav = null; e.phase = null; const gx = x - side * q * 3, g = groundAt(gx); e.x = gx + .5; e.y = (g > 0 ? g : S.H - 3) - 1; e.vy = 0; e.hp = Math.max(30, e.hp - 25); S.ents.push(e); emote(e, 'shake', 160); plog(e, 'Вернул' + (e.fem ? 'ась' : 'ся') + ' пешком: ' + c.K.n.toLowerCase() + ' «' + c.name + '» разбился в дальних краях'); });
    removeCraft(c);
    note('Экипаж ' + c.K.g + ' «' + c.name + '» вернулся пешком, оборванный, но живой: ' + names.join(', ') + '. Корабль остался где-то в горах', c, true);
    st.trips.unshift({ id: st.trips.length + 1, ship: c.name, kind: c.K.n, card: null, dest: 'Пропал без вести', story: 'Корабль не вернулся. Через несколько дней экипаж пришёл пешком и рассказывает, что видел полмира.', gifts: [], crew: names, day: Town.dayStr ? Town.dayStr() : '' });
  }

  /* ---------- гости, зверьки, находки ---------- */
  function addPet(im, x, own) { const g = groundAt(x); guests.push({ k: 'pet', im, x, y: (g > 0 ? g : S.H - 3), dir: 1, own: own ? own.id : null, st: 'idle', T: 0, hp: 40, fly: !!FLYPET[im], ph: rf() * 6 }); }
  function addAlien(x, s) {
    const look = ALIENS[rr(ALIENS.length)], g = groundAt(x);
    const a = { k: 'alien', look, name: ANAMES[rr(ANAMES.length)], x, y: g > 0 ? g : S.H - 3, dir: rf() < .5 ? -1 : 1, st: 'idle', T: 0, hp: 60, until: S.frame + dayF() * (2 + rf() * 2), soc: s ? s.id : null, ph: rf() * 6, met: {} };
    guests.push(a); return a;
  }
  function addItem(im, x, o) { x = Math.max(4, Math.min(S.W - 5, x)); const g = groundAt(x); items.push(Object.assign({ im, x, g: g > 0 ? g : S.H - 3, T: 0, sc: o && o.grow ? .55 : 1 }, o || {})); }
  const ALF = { green: { idle: 'al_idle', walk: ['al_w1', 'al_w2', 'al_w3', 'al_w4'], wave: 'al_wave', cheer: 'al_cheer', sit: 'al_sit', sleep: 'al_sleep', love: 'al_love', scared: 'al_scared' } };
  function walkTo(o, tx, sp) {
    const d = tx - o.x; if (Math.abs(d) < .6) return true;
    const nx = o.x + sgn(d) * sp, g = groundAt(nx, Math.max(2, Math.round(o.y) - 12));
    if (o.fly) { o.x = nx; o.dir = sgn(d); o.walking = true; return false; }   /* летучий зверёк перелетает обрывы и воду */
    if (g < 0 || Math.abs(g - o.y) > 6) { o.tx = null; return true; }   /* вода или обрыв — не идёт */
    o.x = nx; o.y = g; o.dir = sgn(d); o.walking = true; return false;
  }
  function stepGuests() {
    const t = tod(), night = t > .84 || t < .2;
    for (let k = guests.length - 1; k >= 0; k--) {
      const o = guests[k]; o.T++; o.walking = false;
      if (o.dead) { if (o.burnt) guests.splice(k, 1); continue; }
      const g = groundAt(o.x, Math.max(2, Math.round(o.y) - 10)); if (g > 0 && g > o.y + .5 && o.st !== 'beam') o.y = Math.min(g, o.y + .6); else if (g > 0 && o.st !== 'beam') o.y = g; else if (g < 0 && o.fly) { let y = Math.max(2, Math.round(o.y) - 10); while (y < S.H - 2 && S.A.type[y * S.W + Math.round(o.x)] === E.AIR) y++; o.y = y; }
      if (S.frame % 10 === k % 10) { const i = Math.round(o.y - 2) * S.W + Math.round(o.x); if (i > 0 && i < S.A.type.length) { const ty = S.A.type[i]; if (ty === E.FIRE || ty === E.LAVA) { o.hp -= 12; if (o.hp <= 0) kill(o, 'сгорел'); else { o.tx = o.x + (rf() < .5 ? -14 : 14); o.st = o.k === 'alien' ? 'scared' : 'idle'; } } } }
      if (o.dead) continue;
      if (o.k === 'pet') petStep(o, night); else alienStep(o, night);
    }
  }
  function petStep(o, night) {
    const own = o.own != null && typeof Life !== 'undefined' ? Life.byId(o.own) : null, here = own && S.ents.indexOf(own) >= 0 && human(own);
    o.ph += .2;
    if (here && own.sleep) { o.st = 'sleep'; if (Math.abs(own.x - o.x) > 4) walkTo(o, own.x + 3, .25); return; }
    if (here) { o.st = 'idle'; const d = own.x - o.x; if (Math.abs(d) > 7) walkTo(o, own.x - sgn(d) * 4, Math.abs(d) > 20 ? .5 : .3); else if (rf() < .01) o.dir = sgn(d) || o.dir; return; }
    if (night) { o.st = 'sleep'; return; }
    o.st = 'idle'; if (o.tx == null || rf() < .003) o.tx = o.x + (rf() - .5) * 40; if (o.tx != null && walkTo(o, o.tx, .22)) o.tx = null;
  }
  function alienStep(o, night) {
    if (o.st === 'beam' || o.st === 'gone') return;
    o.ph += .15;
    if (o.st === 'wait') { o.dir = ufo ? sgn(ufo.x - o.x) || o.dir : o.dir; return; }
    if (S.frame > o.until && night && !ufo) { o.st = 'wait'; ufo = { x: o.x - 140, y: -16, st: 'in', T: 0, guest: o, hp: 100 }; return; }
    if (o.act > 0) { o.act--; if (!o.act) o.st = 'idle'; return; }
    if (night) { if (o.st !== 'sleep') { o.st = 'sleep'; } return; }
    if (o.st === 'sleep') o.st = 'idle';
    /* знакомится с людьми: машет, люди удивляются */
    if (S.frame % 30 === 0) for (const e of S.ents) {
      if (!human(e) || e.sleep || Math.abs(e.x - o.x) > 10 || Math.abs(e.y - o.y) > 6) continue;
      if (!o.met[e.id]) { o.met[e.id] = 1; emote(e, e.age < 12 ? 'heart' : rf() < .5 ? 'alert' : 'ask', 120); plog(e, 'Познакомил' + (e.fem ? 'ась' : 'ся') + ' с пришельцем ' + o.name); e.dir = sgn(o.x - e.x) || e.dir; e.waveT = 50; o.st = rf() < .5 ? 'wave' : 'love'; o.act = 70; o.dir = sgn(e.x - o.x) || o.dir; break; }
      if (rf() < .06) { o.st = rf() < .5 ? 'wave' : 'cheer'; o.act = 60; o.dir = sgn(e.x - o.x) || o.dir; e.waveT = 40; break; }
    }
    if (o.tx == null || rf() < .004) { const s = o.soc != null && typeof Town !== 'undefined' ? Town.byId(o.soc) : null, cx = s && Town.center(s) || o.x; o.tx = Math.max(6, Math.min(S.W - 7, cx + (rf() - .5) * 120)); }
    if (rf() < .002) { o.st = 'sit'; o.act = 240 + rr(200); return; }
    o.st = 'idle'; if (walkTo(o, o.tx, o.look === 'green' ? .32 : .26)) { o.tx = null; o.act = 60 + rr(120); }
  }
  function kill(o, why) { o.dead = true; o.st = 'dead'; if (o.k === 'alien') note('Погиб пришелец ' + o.name + ' (' + why + ')', null, true); }
  function stepItems() {
    for (let k = items.length - 1; k >= 0; k--) {
      const it = items[k]; it.T++;
      if (it.grow && it.sc < 1) it.sc = Math.min(1, it.sc + 1 / dayF() * .9);
      if ((S.frame + k) % 30 === 0) { const g = groundAt(it.x, Math.max(2, it.g - 8)); if (g > 0) it.g = g; }
      if (it.im === 'egg' && it.hatch && S.frame >= it.hatch) {
        const s = typeof Town !== 'undefined' && Town.socs.length ? Town.socs.reduce((a, q) => (!a || Math.abs((Town.center(q) || 0) - it.x) < Math.abs((Town.center(a) || 0) - it.x)) ? q : a, null) : null;
        const kids = S.ents.filter((e) => human(e) && Math.abs(e.x - it.x) < 120).sort((a, b) => a.age - b.age), own = kids[0] || null;
        addPet(it.pet || 'pet_dragon', it.x, own); for (let q = 0; q < 14; q++) part({ x: it.x, y: it.g - 3, vx: (rf() - .5) * .9, vy: -.3 - rf() * .5, g: .02, l: 50, col: q % 3 ? '#fff2a0' : '#e8d0ff', sz: 1, tw: 1 });
        for (let q = 0; q < 3; q++) part({ x: it.x + (q - 1), y: it.g - 2, vx: (q - 1) * .3, vy: -.4, g: .05, l: 80, col: '#c8b0e0', sz: 2 });
        items.splice(k, 1); sfx('chime', 1); note('Из яйца вылупился ' + PETS[it.pet || 'pet_dragon'] + '!' + (own ? ' Он сразу выбрал хозяина: ' + own.name : ''), null, true);
        void s;
      }
    }
  }
  /* ---------- летающая тарелка: забирает гостя (или прилетает сама) ---------- */
  function stepUfo() {
    if (!ufo && ufoSoon && S.frame > ufoSoon.at && isNight()) { ufo = { x: ufoSoon.x - 150, y: -16, st: 'in', T: 0, guest: null, hp: 100, tx0: ufoSoon.x }; ufoSoon = null; note('Над городом зависла летающая тарелка!', null, true); }
    if (!ufo) return;
    const u = ufo, a = u.guest; u.T++;
    const tx = a ? a.x : u.tx0, ty = (a ? a.y : groundAt(tx)) - 34;
    if (u.st === 'in') { u.x += (tx - u.x) * .02; u.y += (ty - u.y) * .02; if (u.T % 40 === 0) sfx('ufo', .6); if (Math.abs(tx - u.x) < 2 && Math.abs(ty - u.y) < 2) { u.st = 'beam'; u.T = 0; if (a) note('За ' + a.name + ' прилетела летающая тарелка', null, true); } }
    else if (u.st === 'beam') {
      u.x += Math.sin(u.T * .05) * .05; if (u.T % 50 === 0) sfx('ufo', .5);
      if (a) { if (u.T > 60) { a.st = 'beam'; a.y -= .1; if (rf() < .3) part({ x: a.x + (rf() - .5) * 4, y: a.y - rf() * 12, vx: 0, vy: -.1, g: 0, l: 30, col: '#b8ffb0', sz: 1, tw: 1 }); if (a.y < u.y + 4) { a.st = 'gone'; guests.splice(guests.indexOf(a), 1); u.st = 'out'; u.T = 0; } } }
      else { u.x = u.tx0 + Math.sin(u.T * .02) * 20; if (u.T > 420) { addItem('rock_glow', u.x, { glow: [1, .6, .25] }); u.st = 'out'; u.T = 0; note('Тарелка улетела, а на земле остался светящийся камень', null, true); } }
      if (S.frame % 30 === 0) for (const e of S.ents) if (human(e) && !e.sleep && Math.abs(e.x - u.x) < 90) { e.gaze = 40; e.gazeX = u.x; if (rf() < .05) emote(e, 'alert', 80); }
    } else { u.vx = (u.vx || 0) + .02; u.vy = (u.vy || 0) - .02; u.x += u.vx; u.y += u.vy; if (u.y < -30 || u.x > S.W + 40) ufo = null; }
  }
  /* ---------- небесный кит: ночью проплывает по небу (слой #sky2 за миром) ---------- */
  function stepWhale() {
    if (!whale && whaleSoon && S.frame > whaleSoon && isNight()) { const d = rf() < .5 ? 1 : -1; whale = { x: d > 0 ? -100 : S.W + 100, y: 18 + rf() * 16, dir: d, T: 0 }; whaleSoon = 0; note('Ночью по небу проплыл небесный кит!', null, true); }
    if (!whale) return;
    const w = whale; w.T++; w.x += w.dir * .1; w.y += Math.sin(w.T * .01) * .02; sky2Dirty = true;
    w.a = Math.max(0, Math.min(1, (w.a || 0) + (isNight() ? .006 : -.004))); if (!isNight() && w.a <= 0 && w.T > 60) { whale = null; return; }
    if (S.frame % 40 === 0) for (const e of S.ents) if (human(e) && !e.sleep && !e.room && Math.abs(e.x - w.x) < 70) { e.gaze = 60; e.gazeX = w.x; if (rf() < .1) emote(e, rf() < .5 ? 'heart' : 'alert', 90); }
    if ((w.dir > 0 && w.x > S.W + 110) || (w.dir < 0 && w.x < -110)) { whale = null; }
  }
  /* ---------- частицы и парашюты ---------- */
  function stepParts() {
    for (let k = parts.length - 1; k >= 0; k--) { const p = parts[k]; p.vy += p.g; if (p.sway) { p.vx = p.vx * .96 + Math.sin(S.frame * .1 + k) * .02; p.vy = Math.min(p.vy, .25); } p.x += p.vx; p.y += p.vy; if (--p.l <= 0) parts.splice(k, 1); }
    for (const e of S.ents) {
      if (e.gaze > 0) e.gaze--;
      if (!e.para) continue;
      e.paraT = (e.paraT || 0) + 1;
      if (e.air) { e.x = Math.max(3, Math.min(S.W - 4, e.x + (S.wind || 0) * .04 + Math.sin((S.frame + e.id * 13) * .03) * .03)); }
      else if (e.paraT > 8) { e.para = 0; e.stun = 20; emote(e, 'heart', 90); }
      if (e.dying) e.para = 0;
    }
  }

  /* ---------- шаг ---------- */
  function step(sim) {
    S = sim; load(); if (!S.ents) return;
    tickProjects();
    for (const c of crafts.slice()) stepCraft(c);
    stepGuests(); stepItems(); stepUfo(); stepWhale(); stepParts();
  }
  /* взрыв рядом (Sim.blast): корабль трясёт, мнёт, может поджечь и сбить; гости и находки — тоже */
  function blast(cx, cy, R, power) {
    if (inBlast || !S) return;
    for (const c of crafts.slice()) {
      if (c.st === 'away' || c.st === 'wreck' && c.wet) continue;
      const dx = Math.max(0, Math.abs(cx - c.x) - c.wc * .4), dy = cy > c.y ? cy - c.y : cy < c.y - c.hc ? c.y - c.hc - cy : 0, d = Math.hypot(dx, dy);
      if (d > R + 3) continue;
      const k = 1 - d / (R + 3), dmg = (15 + 55 * power) * k;
      if (c.st === 'build') { c.prog = Math.max(0, c.prog - k * .25); c.paid = Math.min(c.paid, Math.ceil(c.prog * 10)); continue; }
      c.hp -= dmg; c.char = Math.min(1, c.char + k * .25); if (c.st !== 'wreck') c.cv = null;
      if (c.K.k === 'air' || rf() < .45 * k) c.burn = Math.max(c.burn, 250);
      if (c.st === 'fly' || c.st === 'back') { c.vx += sgn(c.x - cx) * k * .4; c.vy -= k * .3; if (dmg > 18) fail(c, c.K.k === 'air' ? 'fire' : 'engine'); }
      if (c.st === 'wreck') { if (rf() < k) knock(c, 2 + rr(4), power, (cx - c.x) * 2 + c.pw / 2, (cy - c.y + c.hc) * 2 + c.ph / 2); continue; }
      if (dmg > 12 && c.st !== 'fly' && c.st !== 'back' && c.st !== 'fall') knock(c, 1 + rr(3), power * .8, (cx - c.x) * 2 + c.pw / 2, (cy - c.y + c.hc) * 2 + c.ph / 2);
      if (c.hp <= 0) { if (c.st === 'fly' || c.st === 'back') breakup(c); else if (c.st !== 'fall') { if (c.crew.length) exitCrew(c, 'crash', .8); wreck(c, power); note(K_(c) + ' «' + c.name + '» разнесло взрывом', c, true); } }
    }
    for (const o of guests) { if (o.dead) { if (Math.hypot(o.x - cx, o.y - cy) < R) o.burnt = 1; continue; } const d = Math.hypot(o.x - cx, o.y - 4 - cy); if (d < R + 4) { o.hp -= (20 + 60 * power) * (1 - d / (R + 4)); if (o.hp <= 0) kill(o, 'погиб от взрыва'); else { o.st = o.k === 'alien' ? 'scared' : o.st; o.act = 90; o.tx = o.x + sgn(o.x - cx) * 20; } } }
    for (let k = items.length - 1; k >= 0; k--) { const it = items[k]; if (Math.hypot(it.x - cx, it.g - 3 - cy) > R + 2) continue; items.splice(k, 1); breakItem(it); }
    if (ufo && Math.hypot(ufo.x - cx, ufo.y - cy) < R + 8) { ufo.st = 'out'; ufo.T = 0; if (ufo.guest && ufo.guest.st === 'beam') { ufo.guest.st = 'idle'; } }
  }
  function breakItem(it) {
    if (it.im === 'egg') { addPet(it.pet || 'pet_dragon', it.x, null); note('Яйцо треснуло от взрыва — из него выскочил испуганный дракончик!', null, true); return; }
    const t = it.im === 'mushroom' ? E.LEAF : it.im === 'crystal' ? (E.GLASS != null ? E.GLASS : E.STONE) : E.STONE;
    for (let q = 0; q < 5; q++) { const x = Math.round(it.x + (rf() - .5) * 4), y = it.g - 1 - rr(3); if (x < 1 || x >= S.W - 1 || y < 1) continue; const i = y * S.W + x; if (S.A.type[i] === E.AIR) { S.put(i, t); if (S.launch) S.launch(i, (rf() - .5) * 2, -1 - rf()); } }
  }
  /* молния по пути вниз: не задела ли корабль (Sim.lightning) */
  function hit(x, y) { if (!S) return false; for (const c of crafts) { if (c.st === 'away' || c.wet) continue; if (x > c.x - c.wc * .38 && x < c.x + c.wc * .38 && y > c.y - c.hc * .85 && y < c.y) { zapAt = c; return true; } } return false; }
  let zapAt = null;
  function zapHit(x, y) { if (zapAt) zap(zapAt, x, y); zapAt = null; }

  /* ---------- рисование ---------- */
  const px = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
  function drawPads(c, amb, key, night) {
    const tint = night > .02 ? amb : null, kk = night > .02 ? key : 'd';
    for (const p of pads) {
      if (!ok(p.im)) continue;
      const im = sprite(p.im, tint, kk, false), y = (p.g - 1) * 2, x0 = p.x0 * 2, x1 = (p.x0 + p.w) * 2, tw = im.width - 2;
      for (let x = x0; x < x1; x += tw) { const ww = Math.min(im.width, x1 - x); c.drawImage(im, 0, 0, ww, im.height, x, y, ww, im.height); }
      /* ветроуказатель на шесте: по ветру, в штиль — повис */
      const wx = x1 + 3, wy = y - 26, wd = S.wind || 0;
      px(c, wx, wy, 2, 26, '#4a4a52'); px(c, wx, wy, 1, 26, '#8a8a96');
      if (ok('windsock')) { const ws = sprite('windsock', tint, kk, wd < 0); c.save(); c.translate(wx + 1, wy + 2); if (!wd) c.rotate(1.1); c.drawImage(ws, wd < 0 ? -ws.width + 2 : -1, -3); c.restore(); }
    }
  }
  function drawCraft(ctx, c, T, amb, key, night) {
    const K = c.K; if (!ok(K.im)) return;
    const flip = c.dir > 0, tint = night > .02 ? amb : null, kk = night > .02 ? key : 'd', w = c.pw, h = c.ph;
    const p = padOf(c), atPad = p && Math.abs(c.x - (p.x0 + p.w / 2)) < 2 && Math.abs(c.y - restY(p)) < 1.5, onPad = atPad && (c.st === 'build' || c.st === 'ready' || c.st === 'home' || c.st === 'board' || c.st === 'start' || c.st === 'dud' || c.st === 'unload' || c.st === 'scrap');
    /* козлы под корпусом */
    if (onPad && ok(K.tr)) { const tr = sprite(K.tr, tint, kk, false), ty = (p.g - 1) * 2 - tr.height; for (const f of [-.22, .22]) ctx.drawImage(tr, Math.round(c.x * 2 + f * w - tr.width / 2), ty); }
    /* стройка: материалы, леса */
    if (c.st === 'build' && p) {
      const L = ['crate', 'barrel', 'rope', 'sack', 'crate', 'tank'], n = Math.ceil((1 - c.prog) * L.length), y = (p.g - 1) * 2;
      for (let q = 0; q < n; q++) { const k = L[q]; if (!ok(k)) continue; const im = sprite(k, tint, kk, q % 2 === 1); const xx = q < 3 ? p.x0 * 2 + 4 + q * 11 : (p.x0 + p.w) * 2 - 16 - (q - 3) * 11; ctx.drawImage(im, Math.round(xx), y - im.height); }
    }
    let sx = 0, sy = 0; if (c.st === 'start') { sx = Math.round((rf() - .5) * 2 * c.eng); sy = Math.round((rf() - .5) * c.eng); }
    const X = Math.round(c.x * 2) + sx, Yc = Math.round(c.y * 2 - h / 2) + sy;
    ctx.save(); ctx.translate(X, Yc); if (c.ang) ctx.rotate(c.ang);
    const src = c.cv || sprite(K.im, tint, kk, flip);
    if (c.cv && night > .02) ctx.filter = 'brightness(' + Math.max(.3, (amb[0] + amb[1] + amb[2]) / 3).toFixed(2) + ')';
    if (c.st === 'build') {
      ctx.globalAlpha = .18; ctx.drawImage(src, -w / 2, -h / 2); ctx.globalAlpha = 1;
      const hb = Math.round(h * c.prog); if (hb > 0) ctx.drawImage(src, 0, h - hb, w, hb, -w / 2, h / 2 - hb, w, hb);
    } else ctx.drawImage(src, -w / 2, -h / 2);
    ctx.filter = 'none';
    if (!c.cv && c.char > .02) { ctx.globalAlpha = Math.min(.75, c.char * .75); ctx.drawImage(sprite(K.im, [.12, .07, .05], 'char', flip), -w / 2, -h / 2); ctx.globalAlpha = 1; }
    if (c.st !== 'build' && c.st !== 'wreck' && c.st !== 'scrap') {
      /* винт: у махолёта — ребром (лопасть то длиннее, то короче), у дирижабля — лицом (вращается) */
      if (K.prop && ok(K.prop.k)) {
        const pi = sprite(K.prop.k, tint, kk, flip), ax = (flip ? 1 - K.prop.x : K.prop.x) * w - w / 2, ay = K.prop.y * h - h / 2;
        ctx.save(); ctx.translate(Math.round(ax), Math.round(ay));
        if (K.prop.edge) { const s = Math.cos(c.spin); if (c.spinV > .25) { ctx.fillStyle = 'rgba(230,214,170,.22)'; ctx.fillRect(-2, -pi.height / 2, 4, pi.height); } ctx.scale(1, Math.abs(s) < .08 ? .08 : s); ctx.drawImage(pi, -pi.width / 2, -pi.height / 2); }
        else { if (c.spinV > .25) { ctx.fillStyle = 'rgba(230,214,170,.18)'; ctx.beginPath(); ctx.arc(0, 0, pi.width / 2, 0, 6.283); ctx.fill(); } ctx.rotate(c.spin); ctx.drawImage(pi, -pi.width / 2, -pi.height / 2); }
        ctx.restore();
      }
      /* пламя сопла и посадочные струи звездолёта */
      if (K.flame && c.eng > .05) {
        const ax = (flip ? 1 - K.flame.x : K.flame.x) * w - w / 2, ay = K.flame.y * h - h / 2, d = flip ? -1 : 1, L = Math.round(3 + c.eng * 9 + ((T >> 1) & 1) * 2 + rf() * 2);
        for (let q = 0; q < L; q++) { const f = q / L, hh = Math.max(1, Math.round((1 - f) * 6)), col = f < .25 ? '#fffbe0' : f < .5 ? '#ffd860' : f < .8 ? '#ff8a24' : '#c83a20'; px(ctx, ax + d * q, ay - hh / 2, 1, hh, col); }
        const lift = (c.st === 'start' && c.T > 200) || (c.st === 'fly' && c.g0 - c.y < 40) || c.st === 'back';
        if (lift && K.jets) for (const [jx, jy] of K.jets) { const jxx = (flip ? 1 - jx : jx) * w - w / 2, jyy = jy * h - h / 2, LL = Math.round(3 + c.eng * 6 + rf() * 3); for (let q = 0; q < LL; q++) { const f = q / LL, ww = Math.max(1, Math.round((1 - f) * 4)), col = f < .3 ? '#fffbe0' : f < .6 ? '#ffd860' : '#ff7a24'; px(ctx, jxx - ww / 2, jyy + q, ww, 1, col); } }
      }
      if (c.crew.length && K.seats && typeof People !== 'undefined' && People.sprite) drawCrew(ctx, c, flip, w, h, amb, key);
      /* фонари ночью */
      if (night > .05 && c.st !== 'fall') for (const [lx, ly] of K.lamps) { const ax = (flip ? 1 - lx : lx) * w - w / 2, ay = ly * h - h / 2; ctx.fillStyle = 'rgba(255,214,120,' + (.75 * night).toFixed(2) + ')'; ctx.fillRect(Math.round(ax) - 1, Math.round(ay) - 1, 3, 3); }
    }
    ctx.restore();
    /* лестница: посадка и высадка */
    if ((c.st === 'board' || c.st === 'unload') && (atPad || !p)) { const lx = X - 2, top = Math.round(c.y * 2 - 4), bot = atPad ? (p.g - 1) * 2 : Math.round(c.y * 2); px(ctx, lx, top, 1, bot - top, '#5a3a22'); px(ctx, lx + 4, top, 1, bot - top, '#5a3a22'); for (let y = top + 2; y < bot; y += 4) px(ctx, lx, y, 5, 1, '#8a6038'); }
    /* обратный отсчёт над звездолётом */
    if (c.st === 'start' && c.cd > 0) digit(ctx, c.cd, X, Math.round((c.y - c.hc) * 2) - 14, (T >> 3) & 1 ? '#ffffff' : '#ffd860');
    /* стройка: леса по краям и настил на уровне готовой части */
    if (c.st === 'build') {
      const yb = Math.round(c.y * 2), yt = Math.round(c.y * 2 - h * Math.max(.08, c.prog)) - 2, L0 = X - w / 2 - 3, R0 = X + w / 2 + 1;
      for (const xx of [L0, R0]) { px(ctx, xx, yt - 4, 2, yb - yt + 4 + 12, '#6a4628'); px(ctx, xx, yt - 4, 1, yb - yt + 16, '#8a6038'); }
      px(ctx, L0, yt, R0 - L0 + 2, 2, '#7a5230'); px(ctx, L0, yt, R0 - L0 + 2, 1, '#a07448');
    }
  }
  /* экипаж в кабине: пилот держит штурвал, остальные сидят, смотрят в окна, машут; при падении — руки вверх */
  function drawCrew(ctx, c, flip, w, h, amb, key) {
    const T = People.T || S.frame, nose = flip ? 1 : -1, up = c.st === 'fly' || c.st === 'back', panic = c.st === 'fall' || c.failed, low = up && c.g0 - c.y < 30;
    c.crew.slice(0, c.K.seats.length).forEach((e, q) => {
      const [fx, fy] = c.K.seats[q], P = Object.assign({}, People.NEUTRAL, { al: [.4, 3.6], ar: [.4, 3.6] }), ph = T + e.id * 37;
      let face = nose;
      if (panic) { const j = Math.sin(T / 3 + q); P.al = [1.2 + j * .4, -3.4]; P.ar = [1.2 - j * .4, -3.4]; P.mouth = 1; P.look = -1; }
      else if (q === 0 && (up || c.st === 'start')) { P.sit = 1; P.dy = 2; P.al = [3.0, .8]; P.ar = [3.2, .5 + Math.sin(T / 11) * .3]; P.look = 0; P.mouth = c.st === 'start' ? 1 : 0; }   /* за штурвалом */
      else if (up || c.st === 'start') {
        P.sit = 1; P.dy = 2; P.al = [1.6, 1.8]; P.ar = [1.8, 1.6]; P.look = (ph >> 7) & 1 ? 1 : 0;
        if (low && ((ph % 300) < 70)) { P.ar = [2.6 + Math.sin(T / 6) * .7, -2.8]; P.mouth = 3; }   /* машет оставшимся внизу */
        if (((ph >> 8) & 3) === 2) face = -nose;   /* оглядывается назад */
        if (c.st === 'start') { P.mouth = 1; P.look = 0; }
      } else { P.look = 1; if ((ph % 200) < 30) P.blink = 1; }   /* посадка и высадка: стоит в кабине */
      if (!panic && (ph % 260) < 6) P.blink = 1;
      const spr = People.sprite(e, P, 0, face < 0, 0, amb, key, 0, 0, -1), sc = .62 * (typeof Life !== 'undefined' && e.age !== undefined ? Life.ageScale(e.age) : 1), dw = Math.round(14 * sc), dh = Math.round(27 * sc);
      const ax = Math.round((flip ? 1 - fx : fx) * w - w / 2), ay = Math.round(fy * h - h / 2) + (panic ? Math.round(Math.sin(T / 2 + q) * 1) : 0);
      ctx.drawImage(spr, ax - (dw >> 1), ay - dh, dw, dh);
    });
  }
  const DIG = { 1: ['.x.', 'xx.', '.x.', '.x.', 'xxx'], 2: ['xx.', '..x', '.x.', 'x..', 'xxx'], 3: ['xx.', '..x', '.x.', '..x', 'xx.'] };
  function digit(c, n, X, Y, col) { const g = DIG[n]; if (!g) return; g.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === 'x') { px(c, X - 6 + i * 4 - 1, Y + j * 4 - 1, 6, 6, '#1a1218'); } }); g.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === 'x') px(c, X - 6 + i * 4, Y + j * 4, 4, 4, col); }); }
  function drawItems(c, T, amb, key, night) {
    const tint = night > .02 ? amb : null, kk = night > .02 ? key : 'd';
    for (const it of items) {
      if (!ok(it.im)) continue;
      const im = sprite(it.im, it.glow && night > .1 ? null : tint, it.glow && night > .1 ? 'd' : kk, false), w = Math.round(im.width * it.sc), h = Math.round(im.height * it.sc);
      let ox = 0; if (it.im === 'egg' && it.hatch && it.hatch - S.frame < 1800) ox = Math.round(Math.sin(T * .6) * ((T >> 4) & 1));
      if (it.glow && night > .05) { c.fillStyle = 'rgba(' + it.glow.map((v) => Math.round(v * 255)).join(',') + ',' + (.18 * night).toFixed(2) + ')'; c.beginPath(); c.arc(Math.round(it.x * 2), it.g * 2 - h / 2, w * .8, 0, 6.283); c.fill(); }
      c.drawImage(im, Math.round(it.x * 2 - w / 2) + ox, it.g * 2 - h + 1, w, h);
    }
  }
  /* гости живые, как люди: шаг с подскоком и покачиванием, приземление с приседанием, дыхание, оглядывание,
     взмахи крыльев в полёте, радость — прыжки, испуг — дрожь, сидя — присел; всё рисуется из одной картинки */
  function drawGuests(c, T, amb, key, night) {
    const tint = night > .02 ? amb : null, kk = night > .02 ? key : 'd';
    for (const o of guests) {
      if (o.st === 'gone') continue;
      const green = o.k !== 'pet' && o.look === 'green', ph = o.ph || 0, t = T + (o.sd == null ? (o.sd = rr(1000)) : o.sd), pet = o.k === 'pet';
      let k, dir = o.dir;
      if (pet) k = o.im;
      else if (green) { const A = ALF.green; k = o.dead ? A.sleep : o.st === 'sleep' ? A.sleep : o.st === 'wave' ? A.wave : o.st === 'cheer' ? A.cheer : o.st === 'sit' ? A.sit : o.st === 'love' ? A.love : o.st === 'scared' ? A.scared : o.walking ? A.walk[((T >> 3) + (ph | 0)) & 3] : A.idle; }
      else k = o.look;
      if (!ok(k)) continue;
      let sx = 1, sy = 1, rot = 0, ox = 0, oy = 0;
      const still = !o.walking && !o.dead && o.st !== 'sleep' && o.st !== 'beam';
      if (still && (o.st === 'idle' || o.st === 'wait') && ((t >> 6) % 7) === 3) dir = -dir;   /* иногда оглядывается */
      const im = sprite(k, tint, kk, dir < 0), X = Math.round(o.x * 2), Y = Math.round(o.y * 2) + 1;
      if (o.dead || o.st === 'sleep') { /* ниже */ }
      else if (pet && o.fly) { const f = Math.sin(ph * 1.6); oy = -9 + Math.round(f * 2.5); sy = 1 + f * .07; sx = 1 - f * .04; rot = o.walking ? o.dir * .14 : Math.sin(t * .05) * .05; }   /* взмахи: вверх-вниз, тело тянется */
      else if (o.walking) { const s1 = Math.abs(Math.sin(ph)), land = 1 - s1; oy = -Math.round(s1 * (pet ? 3 : 2)); sy = 1 - land * .08 + s1 * .03; sx = 1 + land * .06; rot = Math.sin(ph) * (pet ? .06 : .09); }   /* шаг: подскок, присед на приземлении, раскачка */
      else if (!green && o.st === 'cheer') { const j = Math.abs(Math.sin(t * .22)); oy = -Math.round(j * 6); sy = j < .2 ? .88 : 1.05; sx = j < .2 ? 1.08 : .97; }
      else if (!green && o.st === 'wave') { rot = Math.sin(t * .18) * .14; sy = 1 + Math.sin(t * .36) * .03; }
      else if (o.st === 'love') { oy = -Math.round(Math.abs(Math.sin(t * .12)) * 3); rot = Math.sin(t * .06) * .08; }
      else if (o.st === 'scared') { ox = ((t >> 1) & 1) ? 1 : -1; sy = .94; sx = 1.04; }
      else if (!green && o.st === 'sit') { sy = .84 + Math.sin(t * .05) * .015; sx = 1.07; }
      else { const b = Math.sin(t * .055); sy = 1 + b * .03; sx = 1 - b * .015; rot = pet ? 0 : Math.sin(t * .021) * .04; if (o.st === 'wait') { rot = Math.sin(t * .09) * .07; } }   /* дышит, переминается */
      c.save();
      if (o.st === 'beam') { c.globalAlpha = .85; oy = Math.round(Math.sin(t * .2) * 1.5); rot = Math.sin(t * .1) * .2; }
      if (o.dead && !(green || pet)) { c.translate(X, Y - 2); c.rotate(o.dir < 0 ? -1.57 : 1.57); c.filter = 'brightness(.6)'; c.drawImage(im, -im.width / 2, -im.height); }
      else if (o.dead && pet) { c.translate(X, Y); c.scale(1, .6); c.filter = 'brightness(.6)'; c.drawImage(im, -im.width / 2, -im.height); }
      else if (o.dead) { c.filter = 'brightness(.6)'; c.drawImage(im, X - (im.width >> 1), Y - im.height); }
      else if (o.st === 'sleep') { const b = Math.sin(t * .035); c.translate(X, Y); if (pet) c.scale(1.1 + b * .02, .8 + b * .03); else c.scale(1, 1 + b * .02); c.drawImage(im, -im.width / 2, -im.height); }   /* спит и дышит */
      else { c.translate(X + ox, Y + oy); if (rot) c.rotate(rot); c.scale(sx, sy); c.drawImage(im, -im.width / 2, -im.height); }
      c.restore();
      if (!o.dead && o.walking && !o.fly && (o.ph | 0) % 3 === 0 && rf() < .3) part({ x: o.x - o.dir * 1.5, y: o.y - .3, vx: -o.dir * .1, vy: -.08, g: .01, l: 14, col: 'rgba(200,180,140,.6)', sz: 1 });   /* пыль из-под ног */
      if (!o.dead && o.st === 'love' && ((t >> 4) % 3) === 0) { const hy = Y - im.height - 4 - ((t >> 1) & 7); px(c, X - 2, hy, 2, 2, '#ff6a9a'); px(c, X + 1, hy, 2, 2, '#ff6a9a'); px(c, X - 1, hy + 2, 3, 1, '#ff6a9a'); px(c, X, hy + 3, 1, 1, '#ff6a9a'); }
      if (!o.dead && o.st === 'sleep' && ((T >> 5) & 1)) px(c, X + 4, Y - (pet ? 14 : 20) - ((T >> 3) & 3), 2, 2, '#e8f0ff');
    }
  }
  function drawUfo(c, T) {
    const u = ufo; if (!u) return; const k = u.guest ? 'ufo' : 'ufo2'; if (!ok(k)) return;
    const im = img[k], X = Math.round(u.x * 2), Y = Math.round(u.y * 2 + Math.sin(T * .06) * 2);
    if (u.st === 'beam') {
      const g0 = (u.guest ? u.guest.y : groundAt(u.x)) * 2, top = Y + im.height / 2 - 2, hw0 = im.width * .18, hw1 = im.width * .42;
      for (let y = top; y < g0; y += 2) { const f = (y - top) / Math.max(1, g0 - top), hw = hw0 + (hw1 - hw0) * f, a = .26 + .1 * Math.sin(T * .2 + y * .1); c.fillStyle = 'rgba(160,255,170,' + a.toFixed(2) + ')'; c.fillRect(Math.round(X - hw), y, Math.round(hw * 2), 2); c.fillStyle = 'rgba(230,255,230,' + (a * .9).toFixed(2) + ')'; c.fillRect(Math.round(X - hw * .35), y, Math.max(1, Math.round(hw * .7)), 2); c.fillStyle = 'rgba(200,255,200,.55)'; c.fillRect(Math.round(X - hw), y, 1, 2); c.fillRect(Math.round(X + hw) - 1, y, 1, 2); }
    }
    { const tl = Math.sin(T * .045) * .07 + (u.px != null ? Math.max(-.2, Math.min(.2, (u.x - u.px) * .4)) : 0); u.px = u.x; c.save(); c.translate(X, Y); c.rotate(tl); c.drawImage(im, -(im.width >> 1), -(im.height >> 1)); c.restore(); }   /* качается, кренится по ходу */
    for (let q = 0; q < 5; q++) if (((T >> 3) + q) % 5 < 2) px(c, X - im.width * .32 + q * im.width * .16, Y + im.height * .18, 2, 2, q % 2 ? '#ffe060' : '#80ff90');
  }
  function drawParts(c, T) {
    for (const p of parts) { const a = Math.min(1, p.l / Math.min(20, p.L)); if (p.tw && ((T + (p.x | 0)) & 4)) continue; c.globalAlpha = a; px(c, p.x * 2, p.y * 2, p.sz, p.sz, p.col); }
    c.globalAlpha = 1;
  }
  function drawChutes(c, T) {
    for (const e of S.ents) {
      if (!e.para || !e.air) continue;
      const X = Math.round(e.x * 2), fy = Math.round((e.y + 1) * 2), cy = fy - (e.emo ? 52 : 42), R = 10;
      for (let dy = 0; dy < 8; dy++) { const hw = Math.round(R * Math.sqrt(1 - Math.pow((7 - dy) / 8, 2))); for (let x = -hw; x <= hw; x++) px(c, X + x, cy + dy, 1, 1, ((x + 20) >> 2) & 1 ? '#f4f0e6' : '#d8403a'); }
      px(c, X - R, cy + 8, R * 2 + 1, 1, '#8a2a24');
      c.strokeStyle = 'rgba(60,50,50,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X - R + .5, cy + 8.5); c.lineTo(X - 2.5, fy - 19.5); c.moveTo(X + R + .5, cy + 8.5); c.lineTo(X + 2.5, fy - 19.5); c.stroke();
    }
  }
  function draw(c, T, amb, key, night) {
    if (!S) return;
    drawPads(c, amb, key, night);
    drawItems(c, T, amb, key, night);
    for (const cr of crafts) if (cr.st !== 'away') drawCraft(c, cr, T, amb, key, night);
    drawGuests(c, T, amb, key, night);
    drawUfo(c, T); drawParts(c, T); drawChutes(c, T);
    drawSky(T, night);
  }
  /* слой за миром: небесный кит */
  function drawSky(T, night) {
    if (!cx2) return;
    if (!whale) { if (sky2Dirty) { cx2.clearRect(0, 0, LW, LH); sky2Dirty = false; } return; }
    cx2.clearRect(0, 0, LW, LH); if (!ok('whale')) return;
    const w = whale, im = sprite('whale', null, 'd', w.dir > 0), a = (w.a || 0) * .92;
    cx2.globalAlpha = a; { const x0 = Math.round(w.x * 2 - im.width / 2), y0 = Math.round(w.y * 2 - im.height / 2 + Math.sin(T * .02) * 3); for (let sx = 0; sx < im.width; sx += 3) { const f = w.dir > 0 ? 1 - sx / im.width : sx / im.width, dy = Math.round(Math.sin(T * .04 - f * 3.2) * (1 + 7 * f * f)); cx2.drawImage(im, sx, 0, 3, im.height, x0 + sx, y0 + dy, 3, im.height); } } cx2.globalAlpha = 1;
    for (let q = 0; q < 6; q++) { const sx = w.x * 2 - w.dir * (im.width * .4 + q * 10) + Math.sin(T * .05 + q) * 4, sy = w.y * 2 + Math.cos(T * .04 + q * 2) * 10; if (((T >> 2) + q) & 2) { cx2.fillStyle = 'rgba(255,240,200,' + (a * .8).toFixed(2) + ')'; cx2.fillRect(Math.round(sx), Math.round(sy), 2, 2); } }
  }
  /* свет ночью: фонари кораблей, пламя, кристаллы, тарелка */
  function lights(fn, night) {
    for (const c of crafts) {
      if (c.st === 'away') continue;
      if (c.K.flame && c.eng > .1) { const [x, y] = anchor(c, c.K.flame.x, c.K.flame.y); fn(x + c.dir * -3, y, 2 * c.eng, 1.4 * c.eng, .5 * c.eng); }
      if (night < .05 || c.st === 'build' || c.st === 'wreck' || c.st === 'fall') continue;
      for (const [lx, ly] of c.K.lamps) { const [x, y] = anchor(c, lx, ly); fn(x, y, .9 * night, .7 * night, .35 * night); }
    }
    if (night < .05) return;
    for (const it of items) if (it.glow) fn(it.x, it.g - 4, it.glow[0] * .9 * night, it.glow[1] * .9 * night, it.glow[2] * .9 * night);
    if (ufo) fn(ufo.x, ufo.y + 6, .5, 1.1, .6);
  }
  function init(canvas, W, H) { cv2 = canvas; LW = W * 2; LH = H * 2; if (cv2) { cv2.width = LW; cv2.height = LH; cx2 = cv2.getContext('2d'); cx2.imageSmoothingEnabled = false; } S = S || (typeof Sim !== 'undefined' ? Sim : null); load(); }
  function clear() {
    crafts.length = 0; pads.length = 0; guests.length = 0; items.length = 0; parts.length = 0; ufo = null; whale = null; whaleSoon = 0; ufoSoon = null; sky2Dirty = true;
    st.tier = 0; st.tries = [0, 0, 0]; st.wins = [0, 0, 0]; st.cool = 0; st.trips = []; st.used = {}; st.names = 0;
  }
  function rescale(kx, ky) {
    for (const p of pads) { p.x0 = Math.round(p.x0 * kx); p.g = Math.round(p.g * ky); }
    for (const c of crafts) { c.x *= kx; c.y *= ky; c.g = Math.round(c.g * ky); c.g0 = Math.round(c.g0 * ky); if (c.tx != null) { c.tx *= kx; c.ty *= ky; } }
    for (const o of guests) { o.x *= kx; o.y *= ky; } for (const it of items) { it.x *= kx; it.g = Math.round(it.g * ky); }
  }
  const aboard = () => { const L = []; for (const c of crafts) for (const e of c.crew) L.push(e); return L; };
  function crewById(id) { for (const c of crafts) for (const e of c.crew) if (e.id === id) return e; return null; }
  /* за чем следить камере: летящий или садящийся корабль */
  function focus() { const c = crafts.find((q) => q.st === 'fly' || q.st === 'back' || q.st === 'fall' || q.st === 'start' || q.st === 'board' || q.st === 'unload'); return c ? { x: c.x, y: c.y - c.hc / 2, st: c.st } : null; }
  function status() {
    const ST = { build: 'строится', ready: 'готов к испытанию', home: 'на площадке', board: 'посадка экипажа', start: 'запускают мотор', dud: 'мотор заглох', fly: 'в полёте', back: 'возвращается', unload: 'выгрузка', away: 'улетел', down: 'после аварийной посадки', sink: 'тонет', wreck: 'разбит', fall: 'падает', scrap: 'разбирают на части' };
    return crafts.map((c) => ({ name: c.name, kind: c.K.n, st: ST[c.st] || c.st, prog: c.st === 'build' ? c.prog : null, stall: !!c.stall, fix: c.fix > 0, burn: c.burn > 0, crew: c.crew.map((e) => e.name), trips: c.trips }));
  }
  /* сохранение игры: экипаж в полёте — номера людей (сами люди лежат в реестре Life), картинки разбитых корпусов не сохраняются */
  function exportState() {
    return { nextId, whaleSoon, ufoSoon, st, pads, guests: guests.filter((g) => g.st !== 'beam' && g.st !== 'gone'), items,
      crafts: crafts.map((c) => { const o = Object.assign({}, c); delete o.K; delete o.cv; o.crew = c.crew.map((e) => e.id); o.lastCrew = (c.lastCrew || []).map((e) => e.id); return o; }) };
  }
  function importState(d, person) {
    clear(); S = S || Sim; load();
    Object.assign(st, d.st || {}); nextId = d.nextId || 1; whaleSoon = d.whaleSoon || 0; ufoSoon = d.ufoSoon || null;
    for (const p of d.pads || []) pads.push(p);
    for (const g of d.guests || []) { if (g.st === 'wait') g.st = 'idle'; guests.push(g); }
    for (const it of d.items || []) items.push(it);
    for (const c of d.crafts || []) {
      c.K = KINDS[c.t] || KINDS[0]; c.cv = null; geo(c);
      c.crew = (c.crew || []).map(person).filter(Boolean); for (const e of c.crew) e.away = c.id;
      c.lastCrew = (c.lastCrew || []).map(person).filter(Boolean);
      crafts.push(c);
      if (c.st === 'board' || c.st === 'start' || c.st === 'dud') { exitCrew(c, 'ok'); c.st = c.trips ? 'home' : 'ready'; c.T = 0; c.eng = 0; c.cd = 0; }   /* посадку и запуск начнут заново: экипаж выходит */
    }
    sky2Dirty = true;
  }
  return { exportState, importState, KINDS, step, opts, begin, work, blast, hit, zap: zapHit, draw, lights, init, clear, rescale, blocks, aboard, crewById, focus, status, cb, st, crafts, pads, guests, items, parts,
    get ufo() { return ufo; }, get whale() { return whale; },
    /* для проверок из консоли */
    test: { craft: (t, x, prog, force) => { S = S || Sim; const K = KINDS[t], s = Town.socs[0] || null, pw = Math.ceil(sizeOf(K)[0] / 2) + 2, site = force ? { x0: Math.round(x - pw / 2), w: pw, g: groundAt(Math.round(x)), gs: Array.from({ length: pw }, (_, k) => groundAt(Math.round(x - pw / 2) + k)) } : findPad(x, K); if (!site) return null; const p = newPad(site, s ? s.id : null, K), inv = S.ents.find((e) => human(e) && (!s || e.soc === s.id)); const c = makeCraft(s, inv, p, t); if (prog != null) { c.prog = prog; c.paid = Math.ceil(prog * 10); if (prog >= 1) { c.st = 'ready'; c.T = 900; } } return c; },
      addAlien: (x) => addAlien(x, Town.socs[0]), addPet: (im, x) => addPet(im, x, S.ents.find(human)), addItem, whale: () => { whaleSoon = 1; }, ufo: (x) => { ufoSoon = { at: 0, x }; }, gifts: (c) => { c.cargo = gifts(c); unpack(c, c.cargo); return c.cargo; } } };
})();
