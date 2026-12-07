// Команды главного админа в личке с ботом маркета (только ADMIN_IDS, остальным бот отвечает как обычно).
// /admin — меню кнопками: статистика, новости маркета, игры (видимость и скачивание), боты игр («игра отдельно»), скачивание у всех.
// /post — рассылка: админ присылает сообщение (текст, фото, видео, гиф, файл — с форматированием), бот показывает его так,
//   как увидят игроки, и спрашивает подтверждение. Рассылка идёт пачками в отдельных вызовах /api/bot?bc=1 (вебхук Telegram
//   ждать не должен), прогресс и кнопка «Остановить» — в сообщении у админа.
// Что админ сейчас вводит и черновик рассылки — settings.botadm (по админу); идущая рассылка — settings.bcast.
import { ACCESS } from "./games.js";

const ACC_T = { public: "Все", staff: "Только админы", link: "По ссылке", off: "Скрыта" };
const NEWS_MAX = 10;
const SEND_BUDGET = 9000;   // мс на одну пачку рассылки: функция Vercel живёт до 15 с
const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const btn = (text, data) => ({ text: String(text).slice(0, 64), callback_data: data });
const quiet = (p) => Promise.resolve(p).catch(() => null);
const CMD = (name, t) => new RegExp(`^/${name}(@\\w+)?$`, "i").test(t);

export function createBotAdmin({ store, tgApi, botToken = "", adminIds = [], secret, botUser = async () => "coopixbot" }) {
  // свой вызов Bot API: для рассылки нужны код ошибки и retry_after (429)
  const call = botToken ? async (method, params) => {
    const r = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(params) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) { const e = new Error(j.description || "telegram " + r.status); e.code = j.error_code; e.retry = j.parameters?.retry_after; throw e; }
    return j.result;
  } : tgApi;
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
      { command: "cancel", description: "Отменить ввод" }, { command: "random", description: "Случайная игра" }] }));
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
        [btn(site.dlOff ? "Скачивание игр: выключено у всех" : "Скачивание игр: включено", "a:dl")], [btn("Рассылка", "a:po")]],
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
  async function marketKb(site) {
    const t = "Открыть Coopix Market";
    return { inline_keyboard: [[site ? { text: t, web_app: { url: site } } : { text: t, url: `https://t.me/${await botUser()}?startapp` }]] };
  }
  function draftView(me) {
    const who = me.aud === "bot" ? `писали боту маркета — ${me.nb}` : `все игроки — ${me.na}`;
    return {
      text: `<b>Предпросмотр выше</b> — так сообщение увидят игроки.\nКому: ${who}\nКнопка «Открыть Coopix Market»: ${me.btn ? "есть" : "нет"}`,
      kb: [[btn(me.btn ? "Убрать кнопку" : "Добавить кнопку", "b:btn"), btn(me.aud === "bot" ? "Кому: всем игрокам" : "Кому: писавшим боту", "b:aud")],
        [btn("Отправить", "b:send")], [btn("Другое сообщение", "b:new"), btn("Отмена", "b:no")]],
    };
  }
  function progView(s) {
    const head = s.status === "done" ? "<b>Рассылка завершена</b>" : s.status === "stop" ? "<b>Рассылка остановлена</b>" : "<b>Рассылка идёт…</b>";
    return {
      text: `${head}\nОтправлено: ${s.ok} из ${s.ids.length}\nНе доставлено: ${s.fail}${s.fail ? " (заблокировали бота или ни разу его не запускали)" : ""}`,
      kb: s.status === "run" ? [[btn("Обновить", "b:ref"), btn("Остановить", "b:stop")]] : [],
    };
  }
  const progress = (s) => s.pc && s.pm ? show(s.pc, progView(s), s.pm) : null;
  // следующая пачка — отдельным вызовом функции: запрос отправляем, ответа не ждём (пачка живёт в своём вызове)
  async function kick(site) {
    if (!site) return;
    try { await fetch(`${site}/api/bot?bc=1`, { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: "{}", signal: AbortSignal.timeout(2000) }); }
    catch { /* таймаут ожидаем */ }
  }
  async function startPost(chat, uid, mid) {
    const s = (await store.getSetting("bcast"))?.value;
    if (s?.status === "run") { await show(chat, progView(s), mid); return; }
    await putMe(uid, { mode: "post" });
    await show(chat, { text: "<b>Рассылка</b>\nПришлите сообщение: текст, фото, видео, гиф или файл с подписью. Форматирование, ссылки и эмодзи сохранятся.\nПеред отправкой покажу, как его увидят игроки.\n\n/cancel — отмена.", kb: [[btn("Отмена", "b:no")]] }, mid);
  }
  async function takeDraft(msg, uid, site) {
    const chat = msg.chat.id;
    const [all, bot] = await Promise.all([store.broadcastIds("all"), store.broadcastIds("bot")]);
    const me = { mode: "draft", c: chat, m: msg.message_id, btn: true, aud: "all", na: all.length, nb: bot.length, site };
    let p;
    try { p = await call("copyMessage", { chat_id: chat, from_chat_id: chat, message_id: msg.message_id, reply_markup: await marketKb(site) }); }
    catch { await say(chat, "Это сообщение нельзя разослать. Пришлите текст, фото, видео или файл. /cancel — отмена."); return; }
    me.p = p.message_id;
    await putMe(uid, me);
    await show(chat, draftView(me));
  }
  async function worker(site) {
    let s = (await store.getSetting("bcast"))?.value;
    if (!s || s.status !== "run" || (s.lock ?? 0) > Date.now()) return;
    const t0 = Date.now();
    s.lock = t0 + SEND_BUDGET + 4000;
    await store.setSetting("bcast", s, s.by);
    const markup = s.btn ? await marketKb(s.site || site) : null;
    let n = 0;
    while (s.i < s.ids.length && Date.now() - t0 < SEND_BUDGET) {
      try { await call("copyMessage", { chat_id: s.ids[s.i], from_chat_id: s.c, message_id: s.m, ...(markup ? { reply_markup: markup } : {}) }); s.ok++; s.i++; }
      catch (e) { if (e.code === 429) { await sleep(Math.min(+e.retry || 1, 5) * 1000 + 100); continue; } s.fail++; s.i++; }
      if (++n % 20 === 0) { // раз в 20 сообщений: не нажали ли «Остановить», и сохраняем, сколько отправлено
        const cur = (await store.getSetting("bcast"))?.value;
        if (cur?.id !== s.id || cur.status !== "run") { s.status = "stop"; break; }
        await store.setSetting("bcast", s, s.by);
        await quiet(progress(s));
      }
      await sleep(35); // не больше ~25 сообщений в секунду (лимит Telegram — 30)
    }
    const cur = (await store.getSetting("bcast"))?.value;
    if (cur?.id === s.id && cur.status === "stop") s.status = "stop";
    if (s.status === "run" && s.i >= s.ids.length) s.status = "done";
    s.lock = 0;
    await store.setSetting("bcast", s, s.by);
    await quiet(progress(s));
    if (s.status === "run") await kick(s.site || site);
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
    const me = await getMe(uid);
    if (a === "no") { await putMe(uid, null); await show(chat, { text: "Рассылка отменена.", kb: [[btn("В меню", "a:m")]] }, mid); return; }
    if (a === "new") return startPost(chat, uid, mid);
    if (me.mode !== "draft") return show(chat, { text: "Черновик рассылки не найден. Начните заново: /post", kb: [] }, mid);
    if (a === "btn") {
      me.btn = !me.btn;
      await quiet(call("editMessageReplyMarkup", { chat_id: me.c, message_id: me.p, reply_markup: me.btn ? await marketKb(me.site || site) : { inline_keyboard: [] } }));
      await putMe(uid, me);
      return show(chat, draftView(me), mid);
    }
    if (a === "aud") { me.aud = me.aud === "bot" ? "all" : "bot"; await putMe(uid, me); return show(chat, draftView(me), mid); }
    if (a === "back") return show(chat, draftView(me), mid);
    if (a === "send") {
      const n = me.aud === "bot" ? me.nb : me.na;
      return show(chat, { text: `Отправить сообщение <b>${n}</b> ${me.aud === "bot" ? "людям, которые писали боту" : "игрокам"}?\nОстановить можно в любой момент, но уже отправленное останется.`, kb: [[btn("Да, отправить", "b:go")], [btn("Назад", "b:back")]] }, mid);
    }
    if (a === "go") {
      const run = (await store.getSetting("bcast"))?.value;
      if (run?.status === "run") return show(chat, progView(run), mid);
      const ids = await store.broadcastIds(me.aud === "bot" ? "bot" : "all");
      const s = { id: Date.now(), by: uid, c: me.c, m: me.m, btn: !!me.btn, site: me.site || site, ids, i: 0, ok: 0, fail: 0, status: "run", lock: 0, pc: chat, pm: mid };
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
