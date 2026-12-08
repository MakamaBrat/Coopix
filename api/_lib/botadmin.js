// Команды главного админа в личке с ботом маркета (только ADMIN_IDS, остальным бот отвечает как обычно).
// /admin — меню кнопками: статистика, новости маркета, игры (видимость и скачивание), боты игр («игра отдельно»), скачивание у всех.
// /post — рассылка: админ присылает сообщение (текст, фото, видео, гиф, файл — с форматированием), выбирает, через какого бота
//   (маркет, любой игровой или все сразу) и кому, бот показывает его так, как увидят игроки, и спрашивает подтверждение. Рассылка идёт пачками в отдельных вызовах /api/bot?bc=1 (вебхук Telegram
//   ждать не должен), прогресс и кнопка «Остановить» — в сообщении у админа.
// Что админ сейчас вводит и черновик рассылки — settings.botadm (по админу); идущая рассылка — settings.bcast.
import { ACCESS } from "./games.js";

const ACC_T = { public: "Все", staff: "Только админы", link: "По ссылке", off: "Скрыта" };
const NEWS_MAX = 10;
const SEND_BUDGET = 9000;   // мс на одну пачку рассылки: функция Vercel живёт до 15 с
// встроенные черновики (пока админ не изменил список)
const DEFAULT_DRAFTS = [{
  id: "pixelia", name: "Вышла Пикселия", at: 0,
  raw: { k: "text", html: [
    "<b>Пикселия вышла!</b>",
    "",
    "Пиксельная песочница, в которой мир живёт сам. Жители строят дома, рубят лес, охотятся, заводят семьи и объединяются в общества, а потом спорят, воюют и мирятся. Вы можете просто смотреть — или вмешаться.",
    "",
    "<b>Что внутри</b>",
    "• <b>«От пещеры до города»</b> — десять человек каменного века за четыре поколения доходят до Нового времени и поднимают в небо первые летательные аппараты",
    "• <b>Свободная игра</b> — вода, огонь, лава, взрывчатка, молнии и метеориты: меняйте мир как хотите",
    "• Смена дня и ночи, времена года, звери и птицы, деревенские истории",
    "• Сохранения на сервере — по три слота на прохождение и на свободную игру",
    "",
    "Бесплатно, прямо в Telegram.",
    "",
    "Играть в Пикселию: @pixxeliabot",
    "Все игры Coopix: @coopixbot",
  ].join("\n") },
}];
const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const btn = (text, data) => ({ text: String(text).slice(0, 64), callback_data: data });
const quiet = (p) => Promise.resolve(p).catch(() => null);
const CMD = (name, t) => new RegExp(`^/${name}(@\\w+)?$`, "i").test(t);

export function createBotAdmin({ store, tgApi, botToken = "", adminIds = [], secret, botUser = async () => "coopixbot" }) {
  // свой вызов Bot API (от имени любого бота по токену): для рассылки нужны код ошибки и retry_after (429); FormData — загрузка файла
  const callWith = (token) => async (method, params) => {
    const form = typeof FormData !== "undefined" && params instanceof FormData;
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", ...(form ? { body: params } : { headers: { "content-type": "application/json" }, body: JSON.stringify(params) }) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) { const e = new Error(j.description || "telegram " + r.status); e.code = j.error_code; e.retry = j.parameters?.retry_after; throw e; }
    return j.result;
  };
  const call = botToken ? callWith(botToken) : tgApi;
  const isAdmin = (id) => adminIds.includes(Number(id));

  // ---------- состояние админа: что он сейчас вводит ----------
  async function getMe(uid) { return ((await store.getSetting("botadm"))?.value ?? {})[uid] ?? {}; }
  async function putMe(uid, me) {
    const all = (await store.getSetting("botadm"))?.value ?? {};
    if (me) all[uid] = me; else if (all[uid]) delete all[uid]; else return;
    await store.setSetting("botadm", all, uid);
  }

  // вебхук бота мог быть подключён без кнопок (callback_query) — включаем их; команды админа — в меню «/» только у админа
  let hooked = false;
  async function ensureHook(chat) {
    if (hooked) return;
    hooked = true;
    try {
      const info = await call("getWebhookInfo", {}), a = info?.allowed_updates;
      if (info?.url && Array.isArray(a) && a.length && !a.includes("callback_query"))
        await call("setWebhook", { url: info.url, secret_token: secret, allowed_updates: [...new Set([...a, "callback_query"])] });
    } catch { hooked = false; }
    await quiet(call("setMyCommands", { scope: { type: "chat", chat_id: chat }, commands: [
      { command: "admin", description: "Админ-меню" }, { command: "post", description: "Рассылка" },
      { command: "drafts", description: "Черновики постов" }, { command: "cancel", description: "Отменить ввод" }, { command: "random", description: "Случайная игра" }] }));
  }

  async function show(chat, v, mid) {
    const p = { chat_id: chat, text: v.text, parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: v.kb ?? [] } };
    if (mid) { try { await call("editMessageText", { ...p, message_id: mid }); return; } catch (e) { if (/not modified/i.test(e.message)) return; } }
    await call("sendMessage", p);
  }
  const say = (chat, text) => call("sendMessage", { chat_id: chat, text, parse_mode: "HTML", link_preview_options: { is_disabled: true } });

  // ---------- экраны меню ----------
  async function menuView() {
    const site = (await store.getSetting("site"))?.value ?? {}, bc = (await store.getSetting("bcast"))?.value;
    return {
      text: "<b>Админ-меню Coopix</b>\nВсё, что поменяете здесь, сразу видно в маркете." + (bc?.status === "run" ? "\n\nСейчас идёт рассылка — «Рассылка», чтобы посмотреть." : ""),
      kb: [[btn("Статистика", "a:st"), btn("Новости", "a:nw")], [btn("Игры", "a:gm"), btn("Боты игр", "a:bt")],
        [btn(site.dlOff ? "Скачивание игр: выключено у всех" : "Скачивание игр: включено", "a:dl")], [btn("Рассылка", "a:po"), btn("Черновики", "b:dr")]],
    };
  }
  async function statsView() {
    const [s, bot] = await Promise.all([store.userStats(), store.broadcastIds("bot").catch(() => [])]);
    return {
      text: `<b>Статистика</b>\nИгроков всего: ${s.total}\nЗаходили за сутки: ${s.active24h}\nНовых за неделю: ${s.new7d}\n`
        + `Пришли через бота маркета: ${s.market}\nЧерез ботов игр: ${s.game}\nЗаблокированы: ${s.banned}\nПисали боту маркета: ${bot.length}`,
      kb: [[btn("Обновить", "a:st"), btn("Назад", "a:m")]],
    };
  }
  async function newsView() {
    const items = (await store.getSetting("news"))?.value ?? [];
    const lines = items.map((n, i) => `${i + 1}. <b>${esc(n.title)}</b>${n.date ? " · " + esc(n.date) : ""}${n.text ? "\n" + esc(n.text) : ""}${n.link ? "\n" + esc(n.link) : ""}`);
    const kb = items.map((n, i) => [btn(`Удалить ${i + 1}: ${n.title}`, "a:nd:" + String(n.id).slice(0, 20))]);
    if (items.length < NEWS_MAX) kb.push([btn("Добавить новость", "a:na")]);
    kb.push([btn("Назад", "a:m")]);
    return { text: `<b>Новости маркета</b> (${items.length} из ${NEWS_MAX})\n\n${lines.join("\n\n") || "Новостей пока нет."}`, kb };
  }
  async function gamesView() {
    const list = await store.listGames();
    const kb = list.map((g) => [btn(`${g.title} · ${ACC_T[g.access] ?? g.access}${g.dl_off ? " · без скачивания" : ""}`, "a:g:" + g.id)]);
    kb.push([btn("Назад", "a:m")]);
    return { text: `<b>Игры</b> (${list.length})\nНажмите на игру, чтобы поменять, кому она видна и можно ли её скачать.`, kb };
  }
  async function gameView(id) {
    const g = await store.getGame(id);
    if (!g) return gamesView();
    const a = (k) => btn((g.access === k ? "• " : "") + ACC_T[k], `a:ga:${g.id}:${k}`);
    return {
      text: `<b>${esc(g.title)}</b>\nКому видна: ${ACC_T[g.access] ?? g.access}\nСкачивание файла: ${g.dl_off ? "выключено" : "включено"}${+g.price > 0 ? `\nЦена: ${+g.price} звёзд` : ""}`
        + "\n\n«По ссылке» — в каталоге не видна, открывается только R-ссылкой.",
      kb: [[a("public"), a("staff")], [a("link"), a("off")], [btn(g.dl_off ? "Включить скачивание" : "Выключить скачивание", "a:gd:" + g.id)], [btn("К списку игр", "a:gm")]],
    };
  }
  async function botsView() {
    const [bots, games, solo] = await Promise.all([store.listBots().catch(() => []), store.listGames(), store.getSetting("solo")]);
    const on = new Set((solo?.value?.ids ?? []).map((x) => String(x).toLowerCase())), title = new Map(games.map((g) => [g.id, g.title]));
    const kb = bots.map((b) => [btn(`@${b.id} · ${title.get(b.game_id) ?? "без игры"} · ${on.has(String(b.id).toLowerCase()) ? "игра отдельно" : "через маркет"}`, "a:bs:" + b.id)]);
    kb.push([btn("Назад", "a:m")]);
    return { text: "<b>Боты игр</b>\n«Игра отдельно» — мини-приложение бота сразу открывает игру, маркет не грузится. Нажмите на бота, чтобы переключить.", kb };
  }

  // ---------- рассылка ----------
  // Через кого (dest): "market" — бот маркета (aud: all — его игроки и кто писал боту, bot — только писавшие боту);
  // username игрового бота — от него его игрокам (user_bots); "*" — все боты сразу: каждому одно сообщение, от маркета, если он
  // игрок маркета, иначе от первого игрового бота, через которого заходил. Бот может написать только тем, кто его запускал.
  // Игровой бот не видит сообщений маркет-бота, поэтому для него сообщение собирается заново (текст с форматированием или файл,
  // скачанный через маркет-бота и загруженный через игровой) в чат админа с этим ботом, и дальше рассылается копиями оттуда.
  const KINDS = ["text", "photo", "video", "animation", "document", "audio", "voice"];
  const SEND = { photo: "sendPhoto", video: "sendVideo", animation: "sendAnimation", document: "sendDocument", audio: "sendAudio", voice: "sendVoice" };
  const FNAME = { photo: "photo.jpg", video: "video.mp4", animation: "animation.mp4", voice: "voice.ogg", audio: "audio.mp3", document: "file" };
  function rawOf(msg) {
    const k = KINDS.find((x) => msg[x] != null);
    if (!k) return null;
    const f = k === "text" ? null : k === "photo" ? msg.photo[msg.photo.length - 1] : msg[k];
    return { k, text: msg.text ?? msg.caption ?? "", ent: msg.entities ?? msg.caption_entities ?? [], file: f?.file_id ?? "", name: f?.file_name ?? "", size: f?.file_size ?? 0,
      spoiler: !!msg.has_media_spoiler, above: !!msg.show_caption_above_media, lp: msg.link_preview_options ?? null };
  }
  const tokens = async () => new Map((await store.listBots()).map((b) => [String(b.id).toLowerCase(), b]));
  const apiOf = (d, toks) => { if (d === "market") return call; const b = toks.get(String(d).toLowerCase()); return b ? callWith(b.token) : null; };
  const who = (d) => d === "market" ? "бот маркета" : d === "*" ? "все боты сразу" : "@" + d;
  async function kbFor(d, site) {
    if (d === "market") return marketKb(site);
    return { inline_keyboard: [[{ text: "Играть", url: `https://t.me/${d}?startapp` }]] };
  }
  // собрать сообщение заново от имени другого бота в чате chat
  async function rebuild(raw, api, chat, markup) {
    const extra = { chat_id: chat, ...(markup ? { reply_markup: markup } : {}) };
    if (raw.html) return api("sendMessage", { ...extra, text: raw.html, parse_mode: "HTML", link_preview_options: { is_disabled: true } });   // встроенный черновик
    if (raw.k === "text") return api("sendMessage", { ...extra, text: raw.text, entities: raw.ent, link_preview_options: raw.lp ?? { is_disabled: true } });
    if (api === call) {   // свой бот: файл уже у него, хватает file_id
      const f = { ...extra, [raw.k]: raw.file, caption: raw.text, ...(raw.ent.length ? { caption_entities: raw.ent } : {}), ...(raw.spoiler ? { has_spoiler: true } : {}), ...(raw.above ? { show_caption_above_media: true } : {}) };
      return api(SEND[raw.k], f);
    }
    if (raw.size > 20e6) throw new Error("файл больше 20 МБ — через другого бота его не переслать");
    const path = (await call("getFile", { file_id: raw.file })).file_path;
    const r = await fetch(`https://api.telegram.org/file/bot${botToken}/${path}`);
    if (!r.ok) throw new Error("не удалось скачать файл");
    const fd = new FormData();
    const f = { ...extra, caption: raw.text, caption_entities: raw.ent.length ? raw.ent : "", has_spoiler: raw.spoiler || "", show_caption_above_media: raw.above || "" };
    for (const [k, v] of Object.entries(f)) if (v !== "" && v != null) fd.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
    fd.append(raw.k, new Blob([await r.arrayBuffer()]), raw.name || FNAME[raw.k]);
    return api(SEND[raw.k], fd);
  }
  async function marketKb(site) {
    const t = "Открыть Coopix Market";
    return { inline_keyboard: [[site ? { text: t, web_app: { url: site } } : { text: t, url: `https://t.me/${await botUser()}?startapp` }]] };
  }
  // кому: [[tg_id, бот]], без самого админа (у него уже есть предпросмотр)
  async function audience(dest, aud, by) {
    let out;
    if (dest === "market") out = (await store.broadcastIds(aud === "bot" ? "bot" : "all")).map((id) => [id, "market"]);
    else if (dest !== "*") out = (await store.broadcastIds("g:" + dest)).map((id) => [id, dest]);
    else {
      const seen = new Set(); out = [];
      for (const d of ["market", ...(await store.listBots()).map((b) => b.id)])
        for (const id of await store.broadcastIds(d === "market" ? "all" : "g:" + d)) if (!seen.has(id)) { seen.add(id); out.push([id, d]); }
    }
    return out.filter(([id]) => id !== Number(by));
  }
  async function counts(by) {
    const bots = (await store.listBots()).map((b) => b.id);
    const lists = (await Promise.all([store.broadcastIds("all"), store.broadcastIds("bot"), ...bots.map((b) => store.broadcastIds("g:" + b))]))
      .map((l) => l.filter((id) => id !== Number(by)));   // сам админ рассылку не получает
    const c = { market: lists[0].length, "market:bot": lists[1].length, "*": new Set(lists.flat()).size };
    bots.forEach((b, i) => { c[b] = lists[i + 2].length; });
    return { cnt: c, bots };
  }
  const nOf = (me) => me.cnt?.[me.dest === "market" && me.aud === "bot" ? "market:bot" : me.dest] ?? 0;
  function draftView(me) {
    const where = me.dest === "market" ? (me.aud === "bot" ? "бот маркета → кто писал боту" : "бот маркета → все его игроки")
      : me.dest === "*" ? "все боты сразу (каждому одно сообщение)" : `@${me.dest} → его игроки`;
    const pv = me.pv?.d && me.pv.d !== "market" ? `Предпросмотр — в чате с @${me.pv.d}.` : "<b>Предпросмотр выше</b> — так сообщение увидят игроки.";
    const kb = [[btn("Через кого: " + who(me.dest), "b:dst")]];
    if (me.dest === "market") kb.push([btn(me.aud === "bot" ? "Кому: всем игрокам маркета" : "Кому: только писавшим боту", "b:aud")]);
    kb.push([btn(me.btn ? "Убрать кнопку" : "Добавить кнопку", "b:btn"), btn("Сохранить в черновики", "b:save")], [btn(`Отправить (${nOf(me)})`, "b:send")], [btn("Другое сообщение", "b:new"), btn("Отмена", "b:no")]);
    return {
      text: `${pv}\nЧерез кого: ${where}\nПолучателей: ${nOf(me)}\nКнопка: ${me.btn ? (me.dest === "market" ? "«Открыть Coopix Market»" : me.dest === "*" ? "у маркета «Открыть Coopix Market», у игровых ботов «Играть»" : "«Играть»") : "нет"}`
        + (me.dest === "*" ? "\nИгровые боты соберут сообщение заново и перед рассылкой пришлют его вам в свои чаты." : ""),
      kb,
    };
  }
  function destView(me) {
    const c = me.cnt ?? {};
    const kb = [[btn(`Бот маркета — ${c.market ?? 0}`, "b:d:market")], ...(me.bots ?? []).map((b) => [btn(`@${b} — ${c[b] ?? 0}`, "b:d:" + b)]),
      [btn(`Все боты сразу — ${c["*"] ?? 0}`, "b:d:*")], [btn("Назад", "b:back")]];
    return { text: "<b>Через какого бота отправить?</b>\nЧисло — сколько игроков у бота (бот может написать только тем, кто его запускал).\n«Все боты сразу» — каждому одно сообщение, без повторов.", kb };
  }
  // показать предпросмотр от бота d в его чате с админом (для игрового бота он же — источник копий при рассылке)
  async function preview(me, uid, site) {
    const d = me.dest === "*" ? "market" : me.dest, toks = await tokens(), api = apiOf(d, toks);
    if (!api) throw new Error("бот не найден");
    const markup = me.btn ? await kbFor(d, me.site || site) : undefined;
    if (me.pv?.m && me.pv.m !== me.src?.[me.pv.d]) await quiet(apiOf(me.pv.d, toks)?.("deleteMessage", { chat_id: uid, message_id: me.pv.m })); // старый предпросмотр (не источник копий)
    const r = me.src?.[d]
      ? await api("copyMessage", { chat_id: uid, from_chat_id: uid, message_id: me.src[d], ...(markup ? { reply_markup: markup } : {}) })
      : await rebuild(me.raw, api, uid, markup);
    me.src = { ...me.src, [d]: me.src?.[d] ?? r.message_id };
    me.pv = { d, m: r.message_id };
  }
  // почему не доставлено: по ответу Telegram
  function why(e) {
    const m = String(e?.message ?? "");
    if (/blocked by the user/i.test(m)) return "blocked";
    if (/deactivated/i.test(m)) return "deleted";
    if (/chat not found|can't initiate|initiate conversation|PEER_ID_INVALID/i.test(m)) return "never";
    return "other";
  }
  function progView(s) {
    const head = s.status === "done" ? "<b>Рассылка завершена</b>" : s.status === "stop" ? "<b>Рассылка остановлена</b>" : "<b>Рассылка идёт…</b>";
    const f = s.fails ?? {}, total = s.ids.length, left = total - s.i, pct = (n) => total ? ` (${Math.round(n * 100 / total)}%)` : "";
    const lines = [
      head, `Через кого: ${who(s.dest ?? "market")}`, `Всего получателей: ${total}`, "",
      `Доставлено: <b>${s.ok}</b>${pct(s.ok)}`,
      `Не доставлено: <b>${s.fail}</b>${pct(s.fail)}`,
      ...(f.blocked ? [`  — заблокировали бота: ${f.blocked}`] : []),
      ...(f.never ? [`  — ни разу не запускали бота: ${f.never}`] : []),
      ...(f.deleted ? [`  — удалили аккаунт: ${f.deleted}`] : []),
      ...(f.bot ? [`  — бот не смог отправить: ${f.bot}`] : []),
      ...(f.other ? [`  — другие ошибки: ${f.other}`] : []),
      ...(left > 0 ? [s.status === "run" ? `Осталось: ${left}` : `Не отправляли (остановлено): ${left}`] : []),
      ...Object.entries(s.errs ?? {}).map(([d, e]) => `@${d}: ${esc(e)}`),
    ];
    if (s.status !== "run" && s.t0) { const sec = Math.round(((s.t1 ?? Date.now()) - s.t0) / 1000); lines.push("", `Время: ${sec >= 60 ? Math.floor(sec / 60) + " мин " : ""}${sec % 60} с`); }
    return { text: lines.join("\n"), kb: s.status === "run" ? [[btn("Обновить", "b:ref"), btn("Остановить", "b:stop")]] : [[btn("В меню", "a:m")]] };
  }
  const progress = (s) => s.pc && s.pm ? show(s.pc, progView(s), s.pm) : null;
  // следующая пачка — отдельным вызовом функции: запрос отправляем, ответа не ждём (пачка живёт в своём вызове)
  async function kick(site) {
    if (!site) return;
    try { await fetch(`${site}/api/bot?bc=1`, { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: "{}", signal: AbortSignal.timeout(2000) }); }
    catch { /* таймаут ожидаем */ }
  }
  // ---------- черновики постов: settings.postdrafts = [{ id, name, raw, at }] ----------
  // raw — как у рассылки (текст с entities или файл по file_id маркет-бота); у встроенных черновиков вместо entities — html.
  // Пока админ не сохранил и не удалил ни одного, в списке встроенные (DEFAULT_DRAFTS).
  const DRAFTS_MAX = 20;
  const plain = (s) => String(s ?? "").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  async function getDrafts() { const v = (await store.getSetting("postdrafts"))?.value; return Array.isArray(v) ? v : DEFAULT_DRAFTS; }
  function draftsView(list) {
    const KIND = { text: "текст", photo: "фото", video: "видео", animation: "гиф", document: "файл", audio: "аудио", voice: "голосовое" };
    return {
      text: `<b>Черновики постов</b> (${list.length} из ${DRAFTS_MAX})\n` + (list.length ? "Нажмите на черновик, чтобы посмотреть, взять в рассылку или удалить."
        : "Пока пусто. Пришлите сообщение в /post и нажмите «Сохранить в черновики»."),
      kb: [...list.map((d) => [btn(`${d.name} · ${KIND[d.raw?.k] ?? "пост"}`, "b:dv:" + d.id)]), [btn("Новая рассылка", "b:new"), btn("В меню", "a:m")]],
    };
  }
  function draftCard(d) {
    const body = plain(d.raw?.html ?? d.raw?.text ?? "");
    return {
      text: `<b>Черновик: ${esc(d.name)}</b>\n\n${esc(body.length > 700 ? body.slice(0, 700) + "…" : body) || "(без текста)"}`,
      kb: [[btn("Взять в рассылку", "b:du:" + d.id)], [btn("Удалить", "b:dx:" + d.id), btn("К черновикам", "b:dr")]],
    };
  }
  async function useDraft(d, uid, chat, mid, site) {
    const me = { mode: "draft", raw: d.raw, btn: true, dest: "market", aud: "all", site, src: {}, ...(await counts(uid)) };
    await preview(me, uid, site);   // маркет-бот присылает пост заново — он же источник копий
    await putMe(uid, me);
    await show(chat, { text: `Черновик «${esc(d.name)}» взят в рассылку — предпросмотр ниже.`, kb: [] }, mid);
    await show(chat, draftView(me));
  }

  async function startPost(chat, uid, mid) {
    const s = (await store.getSetting("bcast"))?.value;
    if (s?.status === "run") { await show(chat, progView(s), mid); return; }
    await putMe(uid, { mode: "post" });
    await show(chat, { text: "<b>Рассылка</b>\nПришлите сообщение: текст, фото, видео, гиф, файл, аудио или голосовое — с подписью и форматированием.\nПотом выберете, через какого бота и кому отправить, и посмотрите, как его увидят игроки.\n\n/cancel — отмена.", kb: [[btn(`Черновики (${(await getDrafts()).length})`, "b:dr")], [btn("Отмена", "b:no")]] }, mid);
  }
  async function takeDraft(msg, uid, site) {
    const chat = msg.chat.id, raw = rawOf(msg);
    if (!raw) { await say(chat, "Такое сообщение не разослать. Пришлите текст, фото, видео, гиф, файл, аудио или голосовое. /cancel — отмена."); return; }
    const me = { mode: "draft", c: chat, m: msg.message_id, raw, btn: true, dest: "market", aud: "all", site, src: { market: msg.message_id }, ...(await counts(uid)) };
    try { await preview(me, uid, site); }
    catch { await say(chat, "Это сообщение нельзя разослать. Пришлите текст, фото, видео или файл. /cancel — отмена."); return; }
    await putMe(uid, me);
    await show(chat, draftView(me));
  }
  async function worker(site) {
    let s = (await store.getSetting("bcast"))?.value;
    if (!s || s.status !== "run" || (s.lock ?? 0) > Date.now()) return;
    const t0 = Date.now();
    s.lock = t0 + SEND_BUDGET + 4000;
    await store.setSetting("bcast", s, s.by);
    const toks = await tokens(), kbs = {};
    s.src ??= { market: s.m }; s.errs ??= {}; s.fails ??= {}; s.t0 ??= t0;
    let n = 0;
    while (s.i < s.ids.length && Date.now() - t0 < SEND_BUDGET) {
      const [to, d] = Array.isArray(s.ids[s.i]) ? s.ids[s.i] : [s.ids[s.i], "market"], api = apiOf(d, toks);
      if (!api && !s.errs[d]) s.errs[d] = "бота больше нет";
      if (api && !s.src[d] && !s.errs[d]) { // игровой бот ещё не собрал сообщение: собираем в его чате с админом
        try { s.src[d] = (await rebuild(s.raw, api, s.by, null)).message_id; }
        catch (e) { s.errs[d] = /chat not found|blocked|initiate|403/i.test(e.message) ? `сначала откройте @${d} и нажмите «Запустить»` : String(e.message).slice(0, 120); }
      }
      if (s.errs[d]) { s.fail++; s.fails.bot = (s.fails.bot ?? 0) + 1; s.i++; continue; }
      if (s.btn && !(d in kbs)) kbs[d] = await kbFor(d, s.site || site);
      try { await api("copyMessage", { chat_id: to, from_chat_id: s.by, message_id: s.src[d], reply_markup: s.btn ? kbs[d] : { inline_keyboard: [] } }); s.ok++; s.i++; }
      catch (e) { if (e.code === 429) { await sleep(Math.min(+e.retry || 1, 5) * 1000 + 100); continue; } s.fail++; const k = why(e); s.fails[k] = (s.fails[k] ?? 0) + 1; s.i++; }
      if (++n % 20 === 0) { // раз в 20 сообщений: не нажали ли «Остановить», и сохраняем, сколько отправлено
        const cur = (await store.getSetting("bcast"))?.value;
        if (cur?.id !== s.id || cur.status !== "run") { s.status = "stop"; break; }
        await store.setSetting("bcast", s, s.by);
        await quiet(progress(s));
      }
      await sleep(35); // не больше ~25 сообщений в секунду на бота (лимит Telegram — 30)
    }
    const cur = (await store.getSetting("bcast"))?.value;
    if (cur?.id === s.id && cur.status === "stop") s.status = "stop";
    if (s.status === "run" && s.i >= s.ids.length) s.status = "done";
    s.lock = 0;
    if (s.status !== "run") s.t1 = Date.now();
    await store.setSetting("bcast", s, s.by);
    await quiet(progress(s));
    if (s.status === "run") await kick(s.site || site);
    else if (s.pc) await quiet(show(s.pc, progView(s)));   // итог — отдельным сообщением, чтобы пришло уведомление
  }

  // ---------- нажатия на кнопки ----------
  async function route(d, uid, chat, mid, site) {
    const [k, a, b, c] = d.split(":");
    if (k === "a") {
      if (a === "m") return show(chat, await menuView(), mid);
      if (a === "st") return show(chat, await statsView(), mid);
      if (a === "nw") return show(chat, await newsView(), mid);
      if (a === "na") { await putMe(uid, { mode: "news" }); return show(chat, { text: "<b>Новая новость</b>\nПришлите одним сообщением:\nпервая строка — заголовок (до 60 знаков),\nдальше — текст (до 200),\nпоследней строкой можно ссылку https://…\n\n/cancel — отмена.", kb: [[btn("Отмена", "a:nw")]] }, mid); }
      if (a === "nd") {
        const items = (await store.getSetting("news"))?.value ?? [];
        await store.setSetting("news", items.filter((n) => String(n.id).slice(0, 20) !== b), uid);
        await show(chat, await newsView(), mid);
        return "Новость удалена";
      }
      if (a === "gm") return show(chat, await gamesView(), mid);
      if (a === "g") return show(chat, await gameView(b), mid);
      if (a === "ga" && ACCESS.includes(c)) { await store.patchGame(b, { access: c }); await show(chat, await gameView(b), mid); return "Видимость: " + ACC_T[c]; }
      if (a === "gd") { const g = await store.getGame(b), was = !!g?.dl_off; if (g) await store.patchGame(b, { dl_off: !was }); await show(chat, await gameView(b), mid); return was ? "Скачивание включено" : "Скачивание выключено"; }
      if (a === "bt") return show(chat, await botsView(), mid);
      if (a === "bs") {
        const ids = (await store.getSetting("solo"))?.value?.ids ?? [], low = String(b).toLowerCase(), had = ids.some((x) => String(x).toLowerCase() === low);
        await store.setSetting("solo", { ids: had ? ids.filter((x) => String(x).toLowerCase() !== low) : [...ids, b] }, uid);
        await show(chat, await botsView(), mid);
        return had ? `@${b} открывает маркет` : `@${b} открывает игру отдельно`;
      }
      if (a === "dl") {
        const cur = (await store.getSetting("site"))?.value ?? {};
        await store.setSetting("site", { ...cur, dlOff: !cur.dlOff }, uid);
        await show(chat, await menuView(), mid);
        return cur.dlOff ? "Скачивание включено" : "Скачивание выключено у всех игр";
      }
      if (a === "po") return startPost(chat, uid, mid);
      return;
    }
    if (k !== "b") return;
    if (a === "stop" || a === "ref") {
      const s = (await store.getSetting("bcast"))?.value;
      if (!s) return show(chat, await menuView(), mid);
      if (a === "stop" && s.status === "run") { s.status = "stop"; await store.setSetting("bcast", s, uid); }
      else if (s.status === "run" && (s.lock ?? 0) < Date.now()) await kick(s.site || site); // пачка не продолжилась сама — продолжаем
      await show(chat, progView(s), mid);
      return a === "stop" ? "Рассылка остановлена" : "";
    }
    if (a === "dr") return show(chat, draftsView(await getDrafts()), mid);
    if (a === "dv" || a === "du" || a === "dx") {
      const list = await getDrafts(), d = list.find((x) => x.id === b);
      if (!d) return show(chat, draftsView(list), mid);
      if (a === "dv") return show(chat, draftCard(d), mid);
      if (a === "dx") { const rest = list.filter((x) => x.id !== b); await store.setSetting("postdrafts", rest, uid); await show(chat, draftsView(rest), mid); return "Черновик удалён"; }
      const run = (await store.getSetting("bcast"))?.value;
      if (run?.status === "run") return show(chat, progView(run), mid);
      await useDraft(d, uid, chat, mid, site);
      return;
    }
    const me = await getMe(uid);
    if (a === "no") { await putMe(uid, null); await show(chat, { text: "Рассылка отменена.", kb: [[btn("В меню", "a:m")]] }, mid); return; }
    if (a === "new") return startPost(chat, uid, mid);
    if (me.mode !== "draft") return show(chat, { text: "Черновик рассылки не найден. Начните заново: /post", kb: [] }, mid);
    if (a === "dst") { Object.assign(me, await counts(uid)); await putMe(uid, me); return show(chat, destView(me), mid); }
    if (a === "d") {
      const d = b === "market" || b === "*" ? b : (me.bots ?? []).find((x) => x.toLowerCase() === String(b).toLowerCase());
      if (!d) return show(chat, destView(me), mid);
      const prev = me.dest;
      me.dest = d;
      try { if ((me.pv?.d ?? "market") !== (d === "*" ? "market" : d)) await preview(me, uid, site); }
      catch (e) {
        me.dest = prev;
        const why = /chat not found|blocked|initiate|403/i.test(e.message) ? `Сначала откройте @${d}, нажмите «Запустить» и выберите его снова.` : esc(String(e.message).slice(0, 150));
        return show(chat, { text: `Не получилось показать предпросмотр через @${esc(d)}.\n${why}`, kb: [[btn("Выбрать бота", "b:dst")], [btn("Назад", "b:back")]] }, mid);
      }
      await putMe(uid, me);
      await show(chat, draftView(me), mid);
      return d === "market" || d === "*" ? "" : `Предпросмотр — в чате с @${d}`;
    }
    if (a === "btn") {
      me.btn = !me.btn;
      if (me.pv?.m) {
        const api = apiOf(me.pv.d, await tokens());
        await quiet(api?.("editMessageReplyMarkup", { chat_id: uid, message_id: me.pv.m, reply_markup: me.btn ? await kbFor(me.pv.d, me.site || site) : { inline_keyboard: [] } }));
      }
      await putMe(uid, me);
      return show(chat, draftView(me), mid);
    }
    if (a === "aud") { me.aud = me.aud === "bot" ? "all" : "bot"; await putMe(uid, me); return show(chat, draftView(me), mid); }
    if (a === "back") return show(chat, draftView(me), mid);
    if (a === "save") {
      const list = await getDrafts();
      if (list.length >= DRAFTS_MAX) return "Черновиков уже " + DRAFTS_MAX + " — удалите лишние";
      const name = plain(me.raw.html ?? me.raw.text).split("\n").map((x) => x.trim()).find(Boolean)?.slice(0, 40) || "Пост без текста";
      await store.setSetting("postdrafts", [{ id: "d" + Date.now().toString(36), name, raw: me.raw, at: Date.now() }, ...list], uid);
      return "Сохранено в черновики: " + name;
    }
    if (a === "send") {
      const ids = await audience(me.dest, me.aud, uid);
      return show(chat, { text: `Отправить сообщение <b>${ids.length}</b> получателям?\nЧерез кого: ${esc(who(me.dest))}\nОстановить можно в любой момент, но уже отправленное останется.`, kb: [[btn("Да, отправить", "b:go")], [btn("Назад", "b:back")]] }, mid);
    }
    if (a === "go") {
      const run = (await store.getSetting("bcast"))?.value;
      if (run?.status === "run") return show(chat, progView(run), mid);
      const ids = await audience(me.dest, me.aud, uid);
      const s = { id: Date.now(), by: uid, dest: me.dest, raw: me.raw, src: me.src ?? { market: me.m }, errs: {}, btn: !!me.btn, site: me.site || site, ids, i: 0, ok: 0, fail: 0, status: "run", lock: 0, pc: chat, pm: mid };
      await store.setSetting("bcast", s, uid);
      await putMe(uid, null);
      await show(chat, progView(s), mid);
      await kick(s.site);
      return "Рассылка началась";
    }
  }

  return {
    isAdmin,
    worker,
    /** кнопки под сообщениями бота: только у админа, остальным просто гасим «часики» */
    async onCallback(cq, site) {
      const uid = Number(cq.from?.id), chat = cq.message?.chat?.id, mid = cq.message?.message_id;
      let note = "";
      if (isAdmin(uid) && chat) {
        try { note = (await route(String(cq.data ?? ""), uid, chat, mid, site)) || ""; }
        catch (e) { console.error("[botadm]", e?.message); note = "Не получилось: " + String(e?.message ?? "").slice(0, 150); }
      }
      await quiet(call("answerCallbackQuery", { callback_query_id: cq.id, ...(typeof note === "string" && note ? { text: note } : {}) }));
    },
    /** сообщение в личке: команда админа или то, что он сейчас вводит. true — обработано, обычный ответ бота не нужен */
    async onMessage(msg, site) {
      const uid = Number(msg.from?.id);
      if (!isAdmin(uid) || msg.chat?.type !== "private" || msg.successful_payment) return false;
      const chat = msg.chat.id, t = String(msg.text ?? "").trim();
      if (CMD("admin", t) || CMD("menu", t)) { await ensureHook(chat); await putMe(uid, null); await show(chat, await menuView()); return true; }
      if (CMD("post", t)) { await ensureHook(chat); await startPost(chat, uid); return true; }
      if (CMD("drafts", t)) { await show(chat, draftsView(await getDrafts())); return true; }
      if (CMD("cancel", t)) { await putMe(uid, null); await say(chat, "Отменено. /admin — меню, /post — рассылка."); return true; }
      if (/^\/start(\s|$)/.test(t)) { await quiet(say(chat, "Вы главный админ: /admin — меню, /post — рассылка.")); return false; }
      if (t.startsWith("/")) return false;
      const me = await getMe(uid);
      if (me.mode === "post") { await takeDraft(msg, uid, site); return true; }
      if (me.mode === "news") {
        if (!t) { await say(chat, "Пришлите новость текстом. /cancel — отмена."); return true; }
        const lines = t.split("\n").map((x) => x.trim()).filter(Boolean);
        const link = /^https:\/\/[^\s"'<>]{3,300}$/.test(lines[lines.length - 1] ?? "") && lines.length > 1 ? lines.pop() : "";
        const title = (lines.shift() ?? "").slice(0, 60), text = lines.join(" ").slice(0, 200);
        let date = "";
        try { date = new Date().toLocaleDateString("ru-RU", { timeZone: "Europe/Kyiv", day: "2-digit", month: "2-digit" }); } catch { /* без даты */ }
        const items = (await store.getSetting("news"))?.value ?? [];
        const n = { id: "n" + Date.now().toString(36), tag: "Новое", c: "#ff5ec4", date, title, text, link };
        await store.setSetting("news", [n, ...items].slice(0, NEWS_MAX), uid);
        await putMe(uid, null);
        await say(chat, "Новость добавлена — она уже в маркете.");
        await show(chat, await newsView());
        return true;
      }
      return false;
    },
  };
}
