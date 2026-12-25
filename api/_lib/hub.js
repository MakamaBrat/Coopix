import { cleverym } from "./cleverym.js";
import { pidCodec } from "./pid.js";
import { cleanGame, gameWire, isListed, isVisible, toPatch, AUTHOR_FIELDS, IMG_REF } from "./games.js";
import { STAR_OPTIONS, makePayload, makeBuyPayload, makeItemPayload } from "./thanks.js";
import { itemPrice } from "./items.js";
import { cleanMod, modWire, MOD_ID, MODS_PENDING_MAX } from "./mods.js";
import { cleanMapCode, mapWire, MAP_ID, MAPS_PER_GAME, MAP_PUTS_PER_MIN } from "./maps.js";
import { mergeGameStats, statsWire, STATS_PUTS_PER_MIN } from "./stats.js";
import { SLOT_RULES, SLOT_DATA_MAX, SLOT_PUTS_PER_MIN, parseSlot, slotMeta, slotsWire } from "./slots.js";
import { randomBytes, createHash } from "node:crypto";
import STATIC from "./static_games.js";

/**
 * Данные сообщества: отзывы и рейтинг, профили с постом, счётчики игр, журнал действий и график активности.
 * Маршруты: /api/hub?r=stats|reviews|avatars|profile|post|track|activity|feed (личность и бан проверяет core.js).
 */

/** Вес действия в «ресурсе COOP» (график активности). Типы, которых здесь нет, весят 0. */
export const WEIGHTS = {
  register: 10, // только для графика (в SQL activity_series то же число): регистрация = первый заход
  visit: 2, play: 5, download: 5, fav: 2,
  review: 20, post: 10, card: 25, submit: 25, thank: 40, mod: 25,
};

/** Типы, которые клиент может прислать сам (/track). Остальные пишет только сервер в момент действия. */
export const CLIENT_EVENTS = ["visit", "open", "play", "download", "fav", "unfav", "card"];
const NEEDS_GAME = new Set(["open", "play", "download", "fav", "unfav"]);
/** Не чаще раза в N мс на игрока (и на игру): защита от накрутки нажатием в цикле. */
const COOLDOWN = { visit: 30 * 60e3, open: 3e3, play: 3e3, download: 3e3, fav: 1e3, unfav: 1e3, card: 3e3 };
const RETURN_GAP = 4 * 3600e3; // «вернулся»: прошлый заход был больше 4 часов назад (график заходов для главного админа)
export const HOURLY_EVENTS = 300;  // любых действий в час от одного игрока
export const REVIEWS_PER_DAY = 30;  // записей отзыва (новых и правок) в сутки
export const POSTS_PER_HOUR = 10;   // сохранений поста в час
export const REVIEWS_MAX = 300;     // сколько последних отзывов игры отдаём
export const FEED_MAX = 50;

const GAME_ID = /^[a-z0-9_-]{1,32}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const PHOTO_MAX = 40000;
const MEDAL_ID = /^[a-z0-9]{2,16}$/;
const STAT_KEYS = ["plays", "ids", "best", "reviews", "favs", "made", "custom", "days"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const clip = (v, n) => String(v ?? "").trim().slice(0, n);
const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? Math.trunc(+v) : lo));
const lvOf = (xp) => Math.min(10, Math.floor(Math.sqrt(xp / 50)) + 1);
const ts = (v) => (v ? Date.parse(v) : null);

/* Файл своей бесплатной игры лежит статикой на CDN Vercel (public/games, scripts/static_games.py): маркету отдаём ссылку, а не файл из базы.
   Только игры проекта (без автора-игрока) и бесплатные; если игру после выкладки меняли в базе (updated_at новее), берём файл из базы. */
function staticOf(g, any = false) {
  const s = g && STATIC[g.id];
  if (!s || +g.price > 0 || g.author_id != null) return null;
  return !any && Date.parse(g.updated_at) > s.at + 1 ? null : { url: "/games/" + s.f, h: s.h };
}
/* ответ функции Vercel — не больше 4,5 МБ: файл из базы крупнее не пролезет (так бывает минуты между публикацией и деплоем),
   тогда лучше отдать прежний файл с CDN, чем ошибку «Не удалось загрузить игру» */
const tooBig = (t) => Buffer.byteLength(t) > 3.8e6;

function parseBody(body) {
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { return null; } }
  return body && typeof body === "object" ? body : null;
}

/**
 * store (кроме методов core.js): getUser, getProfile, saveProfile, setPost, profilesByIds,
 * listReviews, getReview, getUserReview, saveReview, deleteReview,
 * addEvents, countEvents, lastEventTs, listEvents, firstEventTs, gameStats, activitySeries.
 */
/** Ник игрока = имя из Telegram (проверенный initData, обновляется при каждом заходе). Сменить его в приложении нельзя. */
const tgName = (u) => clip(u?.first_name || u?.username || "", 16) || "Игрок";

export function createHub({ store, botToken, notify = () => {}, adminIds = [], tgApi = null, tgFile = null, tgDoc = null }) {
  const sentAt = new Map(); // uid -> время последней отправки файла ботом (не чаще раза в 15 с)
  const fileAt = new Map(); // uid -> время последнего файла из игры (повтор и т.п., не чаще раза в 3 с)
  // платная игра: полный файл только у купивших, автора и персонала
  const locked = async (g, uid, staff, isMain = false) => +g.price > 0 && (!staff || isMain) && !(g.author_id != null && Number(g.author_id) === uid) && !(await store.ownedGames(uid)).includes(g.id);
  let botUser = ""; // @username бота (getMe, один раз) — для ссылки в подписи к файлу
  const pid = pidCodec(botToken);
  const json = (status, body) => ({ status, body });

  /**
   * Фото профиля Telegram через бота (браузер не может обработать картинку с t.me на canvas).
   * Наименьший размер от 128 px, только JPEG до 200 КБ. tgFile(path) -> Buffer.
   */
  const statPutAt = new Map(); // записи перехватов за последнюю минуту по игрокам
  const slotPutAt = new Map(); // записи слотов сохранений за минуту по игрокам
  const mapPutAt = new Map();// записи карт за последнюю минуту по игрокам (защита от цикла запросов, в пределах экземпляра функции)
  const tgPhotoAt = new Map(); // не чаще раза в 10 с на игрока в пределах одного экземпляра функции
  async function tgPhoto(uid) {
    if (!tgApi || !tgFile) return json(200, { photo: "" });
    const now = Date.now();
    if ((tgPhotoAt.get(uid) ?? 0) > now - 10_000) return json(429, { error: "rate_limit" });
    if (tgPhotoAt.size > 5000) tgPhotoAt.clear();
    tgPhotoAt.set(uid, now);
    try {
      const sizes = (await tgApi("getUserProfilePhotos", { user_id: uid, limit: 1 }))?.photos?.[0];
      if (!Array.isArray(sizes) || !sizes.length) return json(200, { photo: "" }); // фото нет или скрыто настройками приватности
      const s = [...sizes].sort((a, b) => a.width - b.width).find((x) => x.width >= 128) ?? sizes[sizes.length - 1];
      const f = await tgApi("getFile", { file_id: s.file_id });
      if (!f?.file_path) return json(200, { photo: "" });
      const buf = await tgFile(f.file_path);
      if (!buf || buf.length > 200_000 || buf[0] !== 0xff || buf[1] !== 0xd8) return json(200, { photo: "" });
      return json(200, { photo: "data:image/jpeg;base64," + Buffer.from(buf).toString("base64") });
    } catch {
      return json(502, { error: "telegram_unavailable" }); // без деталей: в URL файла токен бота
    }
  }

  // «Играли» и «Скачали» = разные игроки: один игрок никогда не считается дважды (повторные запуски видны только в журнале)
  const statWire = (s = {}) => ({
    plays: +s.play_players || 0, playPlayers: +s.play_players || 0,
    downloads: +s.dl_players || 0, dlPlayers: +s.dl_players || 0,
    reviews: +s.reviews || 0, rated: +s.rated || 0, avg: +s.rating || 0, favs: +s.favs || 0,
    // рейтинг = отзывы + избранное: каждый, кто держит игру в избранном, считается половиной оценки «5»
    rating: (+s.rated || 0) + (+s.favs || 0) ? Math.round((((+s.rating || 0) * (+s.rated || 0) + 2.5 * (+s.favs || 0)) / ((+s.rated || 0) + 0.5 * (+s.favs || 0))) * 100) / 100 : 0,
    stars: +s.stars || 0, backers: +s.backers || 0,
  });
  async function statsFor(ids) {
    const [rows, th] = await Promise.all([store.gameStats(ids), store.thanksStats(ids)]);
    return Object.fromEntries(ids.map((id) => [id, statWire({ ...rows.find((x) => x.game_id === id), ...th.find((x) => x.game_id === id) })]));
  }
  const gameIds = (v) => [...new Set(String(v ?? "").split(",").map((s) => s.trim()).filter((s) => GAME_ID.test(s)))].slice(0, 50);

  /** Имя и цвет автора. Фото отдельно (/avatars), чтобы список отзывов не тянул десятки килобайт. */
  /* ник: у всех из Telegram; только главный админ (ADMIN_IDS) может поставить свой */
  const nameOf = (u, p) => (adminIds.includes(Number(u?.tg_id)) && p?.name ? clip(p.name, 16) : tgName(u));
  const authorWire = (p) => ({ n: nameOf(p, p), c: COLOR.test(p?.color || "") ? p.color : "#a56bff", hp: !!p?.photo });
  async function authors(ids) {
    const rows = ids.length ? await store.profilesByIds(ids) : [];
    const by = new Map(rows.map((r) => [Number(r.tg_id), r]));
    return { by, wire: Object.fromEntries(ids.map((id) => [pid.encode(id), authorWire(by.get(id))])) };
  }

  const reviewWire = (r, uid) => ({
    id: r.id, pid: pid.encode(r.author_id), r: r.rating, t: r.body,
    d: Date.parse(r.updated_at ?? r.created_at), me: Number(r.author_id) === uid,
  });

  const postWire = (p, hide) => (p && p.post_text && !hide ? { title: p.post_title, text: p.post_text, at: ts(p.post_at) } : null);
  const profileWire = (u, p, me) => ({
    id: pid.encode(u.tg_id), me, has: !!p, synced: !!p?.synced,
    name: nameOf(u, p),
    color: COLOR.test(p?.color || "") ? p.color : "#a56bff",
    photo: p?.photo || "",
    xp: p?.xp || 0, medals: p?.medals || {}, stats: p?.stats || {},
    reg: ts(u.registered_at), post: postWire(p, u.banned),
  });

  async function track(uid, req) {
    const b = parseBody(req.body);
    if (!b) return json(400, { error: "bad_json" });
    const list = Array.isArray(b.events) ? b.events.slice(0, 20) : [b];
    const now = Date.now();
    if ((await store.countEvents(uid, now - 3600e3)) >= HOURLY_EVENTS) return json(429, { error: "rate_limit" });

    const rows = [], games = new Set();
    for (const e of list) {
      const type = String(e?.type ?? "");
      if (!CLIENT_EVENTS.includes(type)) return json(400, { error: "bad_type" });
      const game = NEEDS_GAME.has(type) ? String(e.game ?? "") : null;
      if (NEEDS_GAME.has(type) && !GAME_ID.test(game)) return json(400, { error: "bad_game" });
      // время с клиента принимаем только если событие из очереди «нет связи»: не в будущем и не старше суток
      const t = Number(e.t);
      const at = Number.isFinite(t) && t <= now + 5000 && t >= now - 86400e3 ? Math.min(t, now) : now;
      const last = await store.lastEventTs(uid, type, game);
      const pend = rows.filter((r) => r.type === type && r.game_id === game).map((r) => r.ts.getTime());
      if (Math.max(last ?? 0, ...pend) + COOLDOWN[type] > at) continue; // слишком часто: пропускаем без ошибки
      // k = ключевое событие для журнала админа: первый запуск и первая загрузка этой игры этим игроком
      const first = game && (type === "play" || type === "download") && last == null && !pend.length;
      rows.push({ user_id: uid, type, game_id: game, weight: WEIGHTS[type] ?? 0, meta: first ? { k: 1 } : {}, ts: new Date(at) });
      if (game && (type === "play" || type === "download")) games.add(game);
    }
    if (rows.length) await store.addEvents(rows);
    return json(200, { ok: true, accepted: rows.length, stats: games.size ? await statsFor([...games]) : undefined });
  }

  /** Столбцы и линия графика: 4 периода, с учётом часового пояса игрока (границы ведр по его местному времени). */
  async function activity(q, isMain = false) {
    const nowS = Math.floor(Date.now() / 1000);
    const off = -int(q.tz, -840, 840) * 60; // JS getTimezoneOffset() = UTC − местное, в минутах
    // «Всё»: окно начинается с самого раннего из событий и регистраций (игроки могли зайти до начала журнала событий)
    const f1 = await store.firstEventTs(), f2 = store.firstRegTs ? await store.firstRegTs() : null;
    const first = [f1, f2].filter((v) => v != null).sort((a, b) => a - b)[0] ?? null;
    // 40 вёдер; правая граница округляется вверх до «круглого» времени, поэтому шаг считаем с запасом в одно ведро (span / 39),
    // иначе окно начиналось позже первой регистрации и «за всё время» показывало меньше, чем «за месяц»
    const allStep = Math.max(3600, Math.ceil(Math.max(nowS - Math.floor((first ?? Date.now()) / 1000), 1) / 39 / 3600) * 3600);
    const plan = [[24, 3600], [28, 6 * 3600], [30, 86400], [40, allStep]];
    const series = await Promise.all(plan.map(async ([n, step]) => {
      const end = Math.ceil((nowS + off) / step) * step - off; // правая граница последнего ведра: на «круглом» местном времени
      const start = end - n * step;
      const s = await store.activitySeries({ startMs: start * 1000, stepSec: step, n });
      return { step, t0: start * 1000, base: s.base, bases: s.bases ?? [0, 0, 0, 0], rows: s.rows };
    }));
    if (isMain && store.visitEvents) { try { await addVisits(series); } catch { /* график остальных событий важнее: без заходов он всё равно рисуется */ } }
    return json(200, { weights: WEIGHTS, series });
  }

  /**
   * Заходы в маркет (только главному админу): в каждом отрезке [вернувшиеся, новые].
   * Заход = событие visit (не чаще раза в 30 минут на игрока). Новый = зашёл в первые 15 минут после регистрации.
   * base = сколько было до окна (для линии «всего»): новые считаем по числу регистраций до окна.
   */
  async function addVisits(series) {
    const from = Math.min(...series.map((s) => s.t0));
    // запас в 4 часа назад: для «вернулся» нужно знать, был ли заход в предыдущие 4 часа
    const ev = (await store.visitEvents(from - RETURN_GAP)).sort((a, b) => a.ts - b.ts);
    const reg = await store.regTimes([...new Set(ev.map((e) => e.uid))]);
    const isNew = (e) => { const r = reg.get(e.uid); return r != null && e.ts - r < 15 * 60e3; };
    // вернувшийся = не новый и прошлый заход был больше 4 часов назад (или его нет в журнале: игрок давно не появлялся)
    const prev = new Map(), isRet = new Set();
    for (const e of ev) { const p = prev.get(e.uid); if (!isNew(e) && (p == null || e.ts - p > RETURN_GAP)) isRet.add(e); prev.set(e.uid, e.ts); }
    for (const s of series) {
      const rows = Array.from({ length: s.rows.length }, () => [0, 0]), ret = Array(s.rows.length).fill(0), ms = s.step * 1000;
      for (const e of ev) {
        const i = Math.floor((e.ts - s.t0) / ms);
        if (i >= 0 && i < rows.length) { rows[i][isNew(e) ? 1 : 0]++; if (isRet.has(e)) ret[i]++; }
      }
      const total = await store.visitCountBefore(s.t0), nw = Math.min(total, await store.regCountBefore(s.t0));
      s.visits = { base: [Math.max(0, total - nw), nw], rows, ret };
    }
  }

  /** Событие, которое сервер пишет сам в момент действия (отзыв, пост, заявка): подделать его через /track нельзя. */
  const log = (uid, type, game = null, meta = {}, weight = WEIGHTS[type] ?? 0) =>
    store.addEvents([{ user_id: uid, type, game_id: game, weight, meta, ts: new Date() }]);

  return {
    pid,
    log,

    async handle(req, { uid, staff, isMain = false, via = "market", botGame = null }) {
      const q = req.query ?? {}, r = String(q.r ?? ""), m = req.method;
      const bad = () => json(405, { error: "method_not_allowed" });

      // ---------- каталог игр: что видит игрок ----------
      if (r === "cleverym") {
        if (m !== "POST") return bad();
        if (via !== "market" && botGame !== "cleverym") return json(403, {error:"forbidden"});
        return cleverym(uid, parseBody(req.body), json);
      }
      if (r === "games") {
        if (m !== "GET") return bad();
        // apid: непрозрачный id автора-игрока (как в отзывах): по нажатию на автора открывается его профиль со списком игр
        const list = (await store.listGames()).filter((g) => isListed(g, staff));
        const own = list.some((g) => +g.price > 0) ? new Set(await store.ownedGames(uid)) : new Set();
        // owned: платная игра куплена этим игроком (или он автор) — её можно запускать и скачивать
        return json(200, { games: list.map((g) => ({ ...gameWire(g, uid), owned: own.has(g.id) || (g.author_id != null && Number(g.author_id) === uid), apid: g.author_id != null ? pid.encode(Number(g.author_id)) : "" })) });
      }
      if (r === "gamefile") {
        if (m !== "GET") return bad();
        const id = String(q.id ?? "");
        const g = GAME_ID.test(id) ? await store.getGame(id) : null;
        if (!g || !g.has_file || !isVisible(g, staff)) return json(404, { error: "not_found" });
        if (await locked(g, uid, staff, isMain)) return json(402, { error: "not_owned", price: +g.price });
        // клиент кэширует файл игры и присылает хэш (h): не изменился — файл не отправляем.
        // s=1 — клиент умеет брать статичный файл: для своих бесплатных игр отдаём ссылку на CDN, базу не трогаем
        const sf = q.s === "1" ? staticOf(g) : null;
        if (sf) return json(200, q.h && String(q.h) === sf.h ? { same: true, h: sf.h } : sf);
        const text = (await store.gameHtml(id))?.file_html ?? "", h = createHash("sha1").update(text).digest("hex").slice(0, 16);
        const old = q.s === "1" && tooBig(text) ? staticOf(g, true) : null;
        if (old) return json(200, q.h && String(q.h) === old.h ? { same: true, h: old.h } : old);
        if (q.h && String(q.h) === h) return json(200, { same: true, h });
        return json(200, { text, h });
      }
      // «Скачать» в Telegram: бот присылает файл игры в личку, в подписи — ссылки на канал, чат и бота
      if (r === "sendgame") {
        if (m !== "POST") return bad();
        if (!tgDoc) return json(503, { error: "bot_off" });
        const id = String(q.id ?? "");
        const g = GAME_ID.test(id) ? await store.getGame(id) : null;
        if (!g || !g.has_file || !isVisible(g, staff)) return json(404, { error: "not_found" });
        const site = (await store.getSetting("site"))?.value ?? {};
        if (!staff && (g.dl_off || site.dlOff === true)) return json(403, { error: "dl_off" });
        if (await locked(g, uid, staff, isMain)) return json(402, { error: "not_owned", price: +g.price });
        const now = Date.now();
        if (now - (sentAt.get(uid) ?? 0) < 15e3) return json(429, { error: "too_fast" });
        sentAt.set(uid, now);
        const html = (await store.gameHtml(id))?.file_html ?? "";
        if (!html) return json(404, { error: "not_found" });
        if (!botUser && tgApi) { try { botUser = (await tgApi("getMe", {}))?.username || ""; } catch { /* без ссылки на бота */ } }
        const link = (v, d) => (/^https:\/\/[^\s"'<>]+$/i.test(v || "") ? v : d);
        const caption = [
          `🎮 ${g.title}${g.author_name ? " · автор " + g.author_name : ""}`,
          `📦 Версия ${g.version || "1.0"} · оригинальная игра (не мод)`,
          "Откройте файл в браузере, чтобы играть.",
          "",
          `📢 Канал: ${link(site.channel, "https://t.me/coopixmarket")}`,
          `💬 Чат: ${link(site.chat, "https://t.me/coopixchat")}`,
          botUser ? `🤖 Coopix Market: https://t.me/${botUser}` : "",
        ].filter((s, i, a) => s || a[i + 1]).join("\n").slice(0, 1000);
        const name = (String(g.title).replace(/[^\wа-яё -]+/gi, "").trim().replace(/\s+/g, "-") || "game") + ".html";
        try { await tgDoc(uid, name, html, caption); }
        catch (e) { sentAt.delete(uid); return json(e.code === 403 || e.code === 400 ? 409 : 502, { error: e.code === 403 || e.code === 400 ? "open_bot" : "send_failed", bot: botUser || "" }); }
        return json(200, { ok: true, bot: botUser || "" });
      }
      // быстрый запуск по ссылке из бота: если игра отмечена в админке как «запускать отдельно», отдаём её файл сразу одним запросом
      // (игрок при этом уже зарегистрирован этим запросом; «заход» клиент засчитывает отдельно)
      if (r === "launch") {
        if (m !== "GET") return bad();
        const slug = (v) => String(v ?? "").toLowerCase().replace(/ё/g, "е").replace(/[^a-z0-9а-я]+/g, "-").replace(/^-+|-+$/g, "");
        const raw = String(q.g ?? "");
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(raw)) return json(200, { solo: false });
        const ids = (await store.getSetting("solo"))?.value?.ids ?? [];
        // бот отмечен в админке «запускать отдельно»; имена ботов в Telegram без учёта регистра (noomicbot = Noomicbot)
        const allowed = via !== "market" && Array.isArray(ids) && ids.some((x) => String(x).toLowerCase() === String(via).toLowerCase());
        const maybeLink = /r$/i.test(raw) && raw.length > 1;                         // R на конце — может быть игра «только по ссылке»
        if (!allowed && !maybeLink) return json(200, { solo: false });              // обычное открытие маркета: без лишнего запроса каталога
        const all = await store.listGames();
        const find = (s) => all.find((x) => slug(x.id) === s) || all.find((x) => slug(x.title) === s) || all.find((x) => slug(x.title).replace(/-/g, "") === s.replace(/-/g, ""));
        // игра «только по ссылке» (access link): R-ссылка запускает её сразу из любого бота, в том числе из бота маркета
        const rg = maybeLink ? find(slug(raw.slice(0, -1))) : null;
        const linkOnly = !!rg && rg.access === "link";
        if (!allowed && !linkOnly) return json(200, { solo: false });
        const g = linkOnly ? rg : find(slug(raw)) || rg || all.find((x) => x.id === botGame);
        if (!g || !g.has_file || !isVisible(g, staff) || (await locked(g, uid, staff, isMain))) return json(200, { solo: false });
        // одним запросом: файл игры, купленные предметы, рекорды игрока и бот маркета; заход и запуск записываем параллельно с ними
        const tracked = track(uid, { body: { events: [{ type: "visit" }, { type: "play", game: g.id }] } }).catch(() => null); // запуск важнее счётчика
        let sf = q.s === "1" ? staticOf(g) : null; // своя бесплатная игра: клиент возьмёт файл с CDN по ссылке
        let [html, items, st, bot] = await Promise.all([
          sf ? "" : store.gameHtml(g.id).then((x) => x?.file_html ?? ""),
          store.ownedItems(uid, g.id).catch(() => []),
          store.getGameStats(uid, g.id).catch(() => null),
          (async () => { if (!botUser && tgApi) { try { botUser = (await tgApi("getMe", {}))?.username || ""; } catch { /* без ссылки */ } } return botUser; })(),
        ]);
        await tracked;
        if (!sf && q.s === "1" && tooBig(html)) { sf = staticOf(g, true); if (sf) html = ""; }
        if (!sf && !html) return json(200, { solo: false });
        const h = sf ? sf.h : createHash("sha1").update(html).digest("hex").slice(0, 16), same = !!q.h && String(q.h) === h;
        const file = sf ? { url: sf.url } : same ? { same: true } : { html };
        return json(200, { solo: true, id: g.id, title: g.title, h, ...file, items, stats: statsWire(st), bot: bot || "" });
      }
      // файл из игры (например, повтор Noomic Bot): окно игры скачивать не умеет, поэтому бот присылает файл в личку
      if (r === "savefile") {
        if (m !== "POST") return bad();
        if (!tgDoc) return json(503, { error: "bot_off" });
        const b = parseBody(req.body);
        const game = String(b?.game ?? ""), data = typeof b?.data === "string" ? b.data : "";
        let name = clip(b?.name, 80).replace(/[^\wА-Яа-яЁёІіЇїЄє.\- ]+/g, "_").replace(/^[._ -]+/, "");
        if (!name) name = "file";
        if (!/\.(json|txt)$/i.test(name)) name += ".json";
        if (!GAME_ID.test(game) || !data || data.length > 400000) return json(400, { error: "bad_file" });
        const g = await store.getGame(game);
        if (!g || !isVisible(g, staff)) return json(404, { error: "not_found" });
        const now = Date.now();
        if (now - (fileAt.get(uid) ?? 0) < 3e3) return json(429, { error: "too_fast" });
        fileAt.set(uid, now);
        if (!botUser && tgApi) { try { botUser = (await tgApi("getMe", {}))?.username || ""; } catch { /* без ссылки на бота */ } }
        const caption = [`💾 ${g.title}: ${name}`, "Файл сохранён из игры. Его можно переслать другу или открыть в игре через «Загрузить».", botUser ? `🤖 https://t.me/${botUser}` : ""].filter(Boolean).join("\n").slice(0, 1000);
        try { await tgDoc(uid, name, data, caption); }
        catch (e) { fileAt.delete(uid); return json(e.code === 403 || e.code === 400 ? 409 : 502, { error: e.code === 403 || e.code === 400 ? "open_bot" : "send_failed", bot: botUser || "" }); }
        return json(200, { ok: true, bot: botUser || "" });
      }
      // плейабл (маленький HTML для «телевизора» на странице игры): только если игра видна этому игроку
      if (r === "playable") {
        if (m !== "GET") return bad();
        const id = String(q.id ?? "");
        const g = GAME_ID.test(id) ? await store.getGame(id) : null;
        if (!g || !(g.has_play ?? g.play_html) || !isVisible(g, staff)) return json(404, { error: "not_found" });
        return json(200, { text: (await store.gamePlay(id))?.play_html ?? "" });
      }
      // обложка-картинка отдельно от списка (список лёгкий, картинки клиент кэширует по хэшу)
      if (r === "cover") {
        if (m !== "GET") return bad();
        const id = String(q.id ?? "");
        const g = GAME_ID.test(id) ? await store.getGame(id) : null;
        // kind=shot: скриншот игры, который «телевизор» на странице игры показывает, пока игра не запущена
        // kind=item: своя картинка для предмета «Карты» (две настоящие карты игры рядом: левая — задняя карта, правая — передняя)
        const shot = q.kind === "shot" || q.kind === "item", bg = q.kind === "bg", ref = g && (q.kind === "item" ? ((g.has_iart ?? g.item_img) ? "item" : "") : shot ? ((g.has_shot ?? g.shot_img) ? "shot" : "") : bg ? g.bg_ref : g.cover);
        if (!g || !(shot ? ref : IMG_REF.test(ref ?? "")) || !isVisible(g, staff) && !(g.author_id != null && Number(g.author_id) === uid)) return json(404, { error: "not_found" });
        const row = await store.gameCover(id);
        const img = q.kind === "item" ? row?.item_img : shot ? row?.shot_img : bg ? row?.bg_img : row?.cover_img;
        return img ? json(200, { ref, img }) : json(404, { error: "not_found" });
      }
      // ---------- моды: список одобренных, файл, предложить свой ----------
      if (r === "mods") {
        if (m !== "GET") return bad();
        const id = String(q.game ?? "");
        const g = GAME_ID.test(id) ? await store.getGame(id) : null;
        if (!g || !isVisible(g, staff)) return json(404, { error: "not_found" });
        const W = { uid, pid: (a) => pid.encode(Number(a)) };
        const all = await store.listGameMods({ gameId: id });
        return json(200, { items: all.filter((x) => x.status === "approved").map((x) => modWire(x, W)), mine: all.filter((x) => Number(x.author_id) === uid && x.status !== "approved").map((x) => modWire(x, W)) });
      }
      // мод через бота в Telegram: файл мода в личку, в подписи — что это мод, для какой игры, версия и ссылки
      if (r === "sendmod") {
        if (m !== "POST") return bad();
        if (!tgDoc) return json(503, { error: "bot_off" });
        const id = String(q.id ?? "");
        const md = MOD_ID.test(id) ? await store.getGameMod(id) : null;
        const g = md ? await store.getGame(md.game_id) : null;
        if (!md || !(staff || Number(md.author_id) === uid || (md.status === "approved" && g && isVisible(g, false)))) return json(404, { error: "not_found" });
        const now = Date.now();
        if (now - (sentAt.get(uid) ?? 0) < 15e3) return json(429, { error: "too_fast" });
        sentAt.set(uid, now);
        const html = (await store.gameModHtml(id))?.file_html ?? "";
        if (!html) return json(404, { error: "not_found" });
        const site = (await store.getSetting("site"))?.value ?? {};
        if (!botUser && tgApi) { try { botUser = (await tgApi("getMe", {}))?.username || ""; } catch { /* без ссылки */ } }
        const link = (v, d) => (/^https:\/\/[^\s"'<>]+$/i.test(v || "") ? v : d);
        const caption = [
          `🧩 Мод «${md.title}»${g ? " для игры " + g.title : ""}`,
          `📦 Версия мода ${md.version || "1.0"} · это мод, нужна оригинальная игра`,
          "Откройте файл в браузере, чтобы играть.",
          "",
          `📢 Канал: ${link(site.channel, "https://t.me/coopixmarket")}`,
          `💬 Чат: ${link(site.chat, "https://t.me/coopixchat")}`,
          botUser ? `🤖 Coopix Market: https://t.me/${botUser}` : "",
        ].filter(Boolean).join("\n").slice(0, 1000);
        const name = md.file_name || ((String(md.title).replace(/[^\wа-яё -]+/gi, "").trim().replace(/\s+/g, "-") || "mod") + ".html");
        try { await tgDoc(uid, name, html, caption); }
        catch (e) { sentAt.delete(uid); return json(e.code === 403 || e.code === 400 ? 409 : 502, { error: e.code === 403 || e.code === 400 ? "open_bot" : "send_failed" }); }
        return json(200, { ok: true });
      }
      if (r === "modfile") {
        if (m !== "GET") return bad();
        const id = String(q.id ?? "");
        const md = MOD_ID.test(id) ? await store.getGameMod(id) : null;
        const g = md ? await store.getGame(md.game_id) : null;
        const can = md && (staff || Number(md.author_id) === uid || (md.status === "approved" && g && isVisible(g, false)));
        if (!can) return json(404, { error: "not_found" });
        return json(200, { name: md.file_name, text: (await store.gameModHtml(id))?.file_html ?? "" });
      }
      if (r === "mod" && m === "POST") {
        const b = parseBody(req.body);
        const id = String(b?.game ?? "");
        const g = GAME_ID.test(id) ? await store.getGame(id) : null;
        if (!g || !isVisible(g, staff)) return json(404, { error: "not_found" });
        const { f, error, status } = cleanMod(b);
        if (error) return json(status, { error });
        const mine = await store.listGameMods({ authorId: uid });
        if (mine.filter((x) => x.status === "new").length >= MODS_PENDING_MAX) return json(429, { error: "too_many_pending" });
        const u = await store.getUser(uid);
        const row = await store.createGameMod({ ...f, game_id: g.id, author_id: uid, author_name: String(u?.first_name || "Игрок").slice(0, 40) });
        await log(uid, "mod", g.id, { k: 1 }, WEIGHTS.mod).catch(() => {});
        const staffIds = new Set([...adminIds, ...(await store.staffIds().catch(() => []))]);
        for (const a of staffIds) notify(a, `Новый мод «${row.title}» для игры «${g.title}». Админ-панель → Моды.`);
        return json(201, modWire(row, { uid, pid: (a) => pid.encode(Number(a)) }));
      }
      if (r === "mod" && m === "DELETE") {
        const id = String(q.id ?? "");
        const md = MOD_ID.test(id) ? await store.getGameMod(id) : null;
        if (!md || Number(md.author_id) !== uid) return json(404, { error: "not_found" });
        await store.deleteGameMod(id);
        return json(200, { ok: true });
      }
      if (r === "mymods") {
        if (m !== "GET") return bad();
        return json(200, { items: (await store.listGameMods({ authorId: uid })).slice(0, 30).map((x) => modWire(x, { uid, pid: (a) => pid.encode(Number(a)) })) });
      }

      // ---------- карты игроков (конструктор): 3 облачных слота на игру и ссылка «поделиться» ----------
      if (r === "mymaps") {
        if (m !== "GET") return bad();
        const gid = String(q.game ?? "");
        if (!GAME_ID.test(gid)) return json(404, { error: "not_found" });
        return json(200, { items: (await store.listGameMaps({ authorId: uid, gameId: gid })).map(mapWire), max: MAPS_PER_GAME });
      }
      if (r === "mapget") {
        if (m !== "GET") return bad();
        const id = String(q.id ?? "");
        const row = MAP_ID.test(id) ? await store.getGameMap(id) : null;
        const g = row ? await store.getGame(row.game_id) : null;
        if (!row || !g || !isVisible(g, staff)) return json(404, { error: "not_found" });
        const u = await store.getUser(row.author_id).catch(() => null);
        return json(200, { ...mapWire(row), game: row.game_id, code: row.code, mine: Number(row.author_id) === uid, by: tgName(u) });
      }
      if (r === "mapput" && m === "POST") {
        const b = parseBody(req.body), gid = String(b?.game ?? "");
        const g = GAME_ID.test(gid) ? await store.getGame(gid) : null;
        if (!g || !isVisible(g, staff)) return json(404, { error: "not_found" });
        const now = Date.now(), hist = (mapPutAt.get(uid) ?? []).filter((t) => t > now - 60e3);
        if (hist.length >= MAP_PUTS_PER_MIN) return json(429, { error: "rate_limit" });
        const c = cleanMapCode(b?.code);
        if (c.error) return json(c.error === "too_big" ? 413 : 400, { error: c.error });
        hist.push(now); mapPutAt.set(uid, hist);
        const id = b?.id == null ? "" : String(b.id);
        if (id) { // правка своей карты
          const row = MAP_ID.test(id) ? await store.getGameMap(id) : null;
          if (!row || Number(row.author_id) !== uid || row.game_id !== gid) return json(404, { error: "not_found" });
          return json(200, mapWire(await store.updateGameMap(id, { name: c.name, code: c.code, pieces: c.pieces })));
        }
        if ((await store.listGameMaps({ authorId: uid, gameId: gid })).length >= MAPS_PER_GAME) return json(409, { error: "limit" });
        const row = await store.createGameMap({ id: randomBytes(6).toString("hex"), game_id: gid, author_id: uid, name: c.name, code: c.code, pieces: c.pieces });
        return json(201, mapWire(row));
      }
      // облачные слоты сохранений (сейчас — Пикселия): первые слоты режима бесплатные, остальные — предметы slot_<режим><номер> за звёзды
      if (r === "slots" || r === "slotget" || r === "slotput" || r === "slotdel") {
        const b = m === "POST" ? parseBody(req.body) : null, gid = String((b ? b.game : q.game) ?? "");
        const g = GAME_ID.test(gid) && SLOT_RULES[gid] ? await store.getGame(gid) : null;
        if (!g || !isVisible(g, staff)) return json(404, { error: "not_found" });
        if (r === "slots") {
          if (m !== "GET") return bad();
          const [idx, owned] = await Promise.all([store.slotIndex(uid, gid), store.ownedItems(uid, gid)]);
          return json(200, { slots: slotsWire(gid, idx, owned), max: SLOT_DATA_MAX });
        }
        const s = parseSlot(gid, b ? b.slot : q.slot);
        if (!s) return json(400, { error: "bad_slot" });
        if (r === "slotget") {
          if (m !== "GET") return bad();
          const data = await store.slotGet(uid, gid, s.slot);
          return data == null ? json(404, { error: "empty" }) : json(200, { slot: s.slot, data });
        }
        if (r === "slotdel") {
          if (m !== "DELETE") return bad();
          await store.slotDel(uid, gid, s.slot);
          return json(200, { ok: true, slot: s.slot });
        }
        if (m !== "POST") return bad();
        if (s.paid && !(await store.ownedItems(uid, gid)).includes(s.item)) return json(402, { error: "locked", item: s.item });
        const data = typeof b?.data === "string" ? b.data : "";
        if (!data) return json(400, { error: "empty" });
        if (data.length > SLOT_DATA_MAX) return json(413, { error: "too_big" });
        const now = Date.now(), hist = (slotPutAt.get(uid) ?? []).filter((t) => t > now - 60e3);
        if (hist.length >= SLOT_PUTS_PER_MIN) return json(429, { error: "rate_limit" });
        hist.push(now); slotPutAt.set(uid, hist);
        const meta = slotMeta(b, data.length);
        await store.slotPut(uid, gid, s.slot, data, meta);
        return json(200, { ok: true, slot: s.slot, meta });
      }
      if (r === "mapdel" && m === "DELETE") {
        const id = String(q.id ?? "");
        const row = MAP_ID.test(id) ? await store.getGameMap(id) : null;
        if (!row || Number(row.author_id) !== uid) return json(404, { error: "not_found" });
        await store.deleteGameMap(id);
        return json(200, { ok: true });
      }

      // ---------- перехваты и рекорд серии игрока в игре (хранятся на сервере, пишутся только при росте) ----------
      if (r === "mystats") {
        if (m !== "GET") return bad();
        const gid = String(q.game ?? "");
        if (!GAME_ID.test(gid)) return json(404, { error: "not_found" });
        return json(200, statsWire(await store.getGameStats(uid, gid)));
      }
      if (r === "statput" && m === "POST") {
        const b = parseBody(req.body), gid = String(b?.game ?? "");
        const g = GAME_ID.test(gid) ? await store.getGame(gid) : null;
        if (!g || !isVisible(g, staff)) return json(404, { error: "not_found" });
        const now = Date.now(), hist = (statPutAt.get(uid) ?? []).filter((t) => t > now - 60e3);
        if (hist.length >= STATS_PUTS_PER_MIN) return json(429, { error: "rate_limit" });
        hist.push(now); statPutAt.set(uid, hist);
        if (statPutAt.size > 5000) statPutAt.clear();
        const cur = await store.getGameStats(uid, gid), next = mergeGameStats(cur, { regrabs: b?.regrabs, best: b?.best }, now);
        if (!cur && !next.regrabs && !next.best_streak) return json(200, statsWire(null)); // нечего хранить
        if (cur && next.regrabs === Number(cur.regrabs) && next.best_streak === Number(cur.best_streak)) return json(200, statsWire(cur)); // не выросло — в базу не пишем
        return json(200, statsWire(await store.putGameStats({ user_id: uid, game_id: gid, ...next })));
      }

      // ---------- «Спасибо автору»: счёт в звёздах Telegram ----------
      // покупка платной игры: счёт в звёздах Telegram; после оплаты вебхук бота записывает покупку (thanks.js)
      // предметы внутри игры (например, скины Noomic Bot) за звёзды Telegram: цена берётся из таблицы ITEM_PRICES, не от клиента
      if (r === "myitems") {
        if (m !== "GET") return bad();
        const gid = String(q.game ?? "");
        if (!GAME_ID.test(gid)) return json(404, { error: "not_found" });
        return json(200, { items: await store.ownedItems(uid, gid) });
      }
      if (r === "itembuy") {
        if (m !== "POST") return bad();
        const b = parseBody(req.body), gid = String(b?.game ?? ""), item = String(b?.item ?? "");
        const g = GAME_ID.test(gid) ? await store.getGame(gid) : null, price = itemPrice(gid, item);
        if (!g || !isVisible(g, staff) || !price) return json(404, { error: "not_found" });
        if ((await store.ownedItems(uid, gid)).includes(item)) return json(409, { error: "owned" });
        // главный админ «покупает» бесплатно (для тестов), как и игры; сбросить можно в админке
        if (isMain) {
          await store.addPurchase({ user_id: uid, kind: "item", item_id: `${gid}:${item}`, currency: "XTR", amount: 0, charge_id: `admin-${uid}-${gid}-${item}-${Date.now()}`, meta: { free: "admin", game: gid, item } });
          return json(200, { free: true, price });
        }
        if (!tgApi) return json(503, { error: "payments_off" });
        if ((await store.countEvents(uid, Date.now() - 3600e3, "invoice")) >= 60) return json(429, { error: "rate_limited" });
        await log(uid, "invoice", gid, { s: price, i: item }, 0);
        const label = clip(String(b?.name ?? item), 28) || item;
        try {
          const link = await tgApi("createInvoiceLink", {
            title: `${label}`.slice(0, 32), description: `Предмет «${label}» в игре «${g.title}»: ⭐ ${price}. Появится в игре сразу после оплаты.`.slice(0, 255),
            payload: makeItemPayload(gid, uid, item, price), currency: "XTR", prices: [{ label: label.slice(0, 32), amount: price }],
          });
          return json(200, { link, price });
        } catch (e) { console.error("[itembuy]", e?.message); return json(502, { error: "telegram_error" }); }
      }
      if (r === "buy") {
        if (m !== "POST") return bad();
        const b = parseBody(req.body), id = String(b?.game ?? "");
        const g = GAME_ID.test(id) ? await store.getGame(id) : null;
        if (!g || !isVisible(g, staff) || !(+g.price > 0)) return json(404, { error: "not_found" });
        if ((await store.ownedGames(uid)).includes(g.id)) return json(409, { error: "owned" });
        // главный админ «покупает» бесплатно (для тестов): строка с суммой 0 и charge_id "admin-…"; сбросить можно в админке («Сбросить покупки»)
        if (isMain) {
          await store.addPurchase({ user_id: uid, kind: "game", item_id: g.id, currency: "XTR", amount: 0, charge_id: `admin-${uid}-${g.id}-${Date.now()}`, meta: { free: "admin" } });
          return json(200, { free: true, price: +g.price });
        }
        if (!tgApi) return json(503, { error: "payments_off" });
        if ((await store.countEvents(uid, Date.now() - 3600e3, "invoice")) >= 30) return json(429, { error: "rate_limited" });
        await log(uid, "invoice", g.id, { s: +g.price, b: 1 }, 0);
        try {
          const link = await tgApi("createInvoiceLink", {
            title: g.title.slice(0, 32), description: `Покупка игры «${g.title}» в Coopix Market: ⭐ ${+g.price}. Игра появится в избранном.`,
            payload: makeBuyPayload(g.id, uid, +g.price), currency: "XTR", prices: [{ label: g.title.slice(0, 32), amount: +g.price }],
          });
          return json(200, { link, price: +g.price });
        } catch (e) { console.error("[buy]", e?.message); return json(502, { error: "telegram_error" }); }
      }
      if (r === "thank") {
        if (m !== "POST") return bad();
        const b = parseBody(req.body);
        const stars = Number(b?.stars), id = String(b?.game ?? "");
        if (typeof b?.stars !== "number" || !STAR_OPTIONS.includes(stars)) return json(400, { error: "bad_stars" });
        const g = GAME_ID.test(id) ? await store.getGame(id) : null;
        if (!g || !isVisible(g, staff)) return json(404, { error: "not_found" });
        if (!tgApi) return json(503, { error: "payments_off" });
        if ((await store.countEvents(uid, Date.now() - 3600e3, "invoice")) >= 30) return json(429, { error: "rate_limited" });
        await log(uid, "invoice", g.id, { s: stars }, 0);
        try {
          const link = await tgApi("createInvoiceLink", {
            title: "Спасибо автору", description: `Поддержка игры «${g.title}» в Coopix Market: ⭐ ${stars}`,
            payload: makePayload(g.id, uid, stars), currency: "XTR", prices: [{ label: "Спасибо автору", amount: stars }],
          });
          return json(200, { link });
        } catch (e) { console.error("[thank]", e?.message); return json(502, { error: "telegram_error" }); }
      }
      // ---------- автор предлагает изменить страницу своей игры: попадает админу на одобрение ----------
      if (r === "myedit") {
        if (m !== "POST") return bad();
        const b = parseBody(req.body);
        if (!b) return json(400, { error: "bad_json" });
        const g = GAME_ID.test(String(b.game)) ? await store.getGame(String(b.game)) : null;
        if (!g) return json(404, { error: "not_found" });
        if (g.author_id == null || Number(g.author_id) !== uid) return json(403, { error: "forbidden" });
        const { f, error } = cleanGame(b.patch, AUTHOR_FIELDS);
        if (error) return json(400, { error });
        if (!Object.keys(f).length) return json(400, { error: "empty_patch" });
        const e = await store.createEdit({ game_id: g.id, author_id: uid, patch: toPatch(f) });
        const staffIds = new Set([...adminIds, ...(await store.staffIds().catch(() => []))]);
        for (const a of staffIds) notify(a, `Автор предложил правки страницы игры «${g.title}». Откройте админ-панель → Правки.`);
        return json(201, { id: e.id, status: e.status });
      }
      if (r === "myedits") {
        if (m !== "GET") return bad();
        return json(200, { items: (await store.listEdits({ authorId: uid })).slice(0, 20).map((e) => ({ id: e.id, game: e.game_id, patch: e.patch, status: e.status, comment: e.comment, at: Date.parse(e.created_at) })) });
      }

      // ---------- счётчики и рейтинг игр ----------
      if (r === "stats") {
        if (m !== "GET") return bad();
        return json(200, { games: await statsFor(gameIds(q.ids)) });
      }

      // ---------- отзывы ----------
      if (r === "reviews") {
        if (m === "GET") {
          const game = String(q.game ?? "");
          if (!GAME_ID.test(game)) return json(400, { error: "bad_game" });
          const rows = await store.listReviews(game, REVIEWS_MAX);
          const au = await authors([...new Set(rows.map((x) => Number(x.author_id)))]);
          return json(200, { items: rows.map((x) => reviewWire(x, uid)), authors: au.wire, stats: (await statsFor([game]))[game] });
        }
        if (m === "POST") {
          const b = parseBody(req.body);
          if (!b) return json(400, { error: "bad_json" });
          const game = String(b.game ?? "");
          if (!GAME_ID.test(game)) return json(400, { error: "bad_game" });
          const rating = int(b.rating, 0, 5), body = clip(b.text, 240);
          if (body.length < 2) return json(400, { error: "text_short" });
          if ((await store.countEvents(uid, Date.now() - 86400e3, "review")) >= REVIEWS_PER_DAY) return json(429, { error: "rate_limit" });
          const prev = await store.getUserReview(game, uid);
          const row = await store.saveReview({ id: prev?.id, game, uid, rating, body });
          // за первый отзыв на игру начисляем ресурс, правки бесплатные: отзыв нельзя «накручивать» перезаписью
          await log(uid, "review", game, prev ? { r: rating, e: 1 } : { r: rating, k: 1 }, prev ? 0 : WEIGHTS.review);
          return json(prev ? 200 : 201, { created: !prev, item: reviewWire(row, uid), stats: (await statsFor([game]))[game] });
        }
        if (m === "DELETE") {
          const id = String(q.id ?? "");
          if (!UUID.test(id)) return json(404, { error: "not_found" });
          const row = await store.getReview(id);
          if (!row) return json(404, { error: "not_found" });
          if (Number(row.author_id) !== uid && !staff) return json(403, { error: "forbidden" });
          await store.deleteReview(id);
          await log(uid, "review_del", row.game_id);
          return json(200, { ok: true, stats: (await statsFor([row.game_id]))[row.game_id] });
        }
        return bad();
      }

      // ---------- фото профилей пачкой (лениво, только для видимых отзывов) ----------
      if (r === "avatars") {
        if (m !== "GET") return bad();
        const ids = String(q.ids ?? "").split(",").map((s) => pid.decode(s.trim())).filter(Boolean).slice(0, 30);
        const rows = ids.length ? await store.profilesByIds(ids) : [];
        return json(200, Object.fromEntries(rows.map((p) => [pid.encode(p.tg_id), { p: PHOTO.test(p.photo || "") ? p.photo : "", c: authorWire(p).c }])));
      }

      // ---------- фото из Telegram (только своё) ----------
      if (r === "tgphoto") {
        if (m !== "GET") return bad();
        return tgPhoto(uid);
      }

      // ---------- профиль ----------
      if (r === "profile") {
        if (m === "GET") {
          const target = !q.id || q.id === "me" ? uid : pid.decode(String(q.id));
          if (!target) return json(404, { error: "not_found" });
          const u = await store.getUser(target);
          if (!u) return json(404, { error: "not_found" });
          // опубликованные игры игрока (только те, что видны смотрящему): внизу профиля
          const games = (await store.listGames()).filter((g) => g.author_id != null && Number(g.author_id) === target && isVisible(g, staff))
            .map((g) => ({ id: g.id, title: g.title, tags: g.tags, ver: g.version }));
          return json(200, { ...profileWire(u, await store.getProfile(target), target === uid), games });
        }
        if (m === "PUT") {
          const b = parseBody(req.body);
          if (!b) return json(400, { error: "bad_json" });
          const prev = await store.getProfile(uid);
          const f = {};
          // ник из Telegram; свой ник может поставить только главный админ (пустой = снова из Telegram)
          const me = await store.getUser(uid);
          f.name = !isMain ? tgName(me) : b.name !== undefined ? clip(b.name, 16) || tgName(me) : prev?.name || tgName(me);
          if (b.color !== undefined) { if (!COLOR.test(b.color)) return json(400, { error: "bad_color" }); f.color = b.color.toLowerCase(); }
          if (b.photo !== undefined) {
            if (b.photo !== "" && !(typeof b.photo === "string" && b.photo.length <= PHOTO_MAX && PHOTO.test(b.photo))) return json(400, { error: "bad_photo" });
            f.photo = b.photo;
          }
          // опыт и медали только растут: старое устройство не может «откатить» профиль
          f.xp = Math.max(prev?.xp ?? 0, int(b.xp, 0, 1_000_000));
          const medals = { ...(prev?.medals ?? {}) };
          if (b.medals && typeof b.medals === "object" && !Array.isArray(b.medals)) {
            for (const [k, v] of Object.entries(b.medals).slice(0, 40)) {
              if (MEDAL_ID.test(k) && Number.isFinite(+v) && +v > 0 && !medals[k]) medals[k] = Math.min(Math.trunc(+v), Date.now());
            }
          }
          f.medals = medals;
          const stats = { ...(prev?.stats ?? {}) };
          if (b.stats && typeof b.stats === "object") for (const k of STAT_KEYS) if (b.stats[k] !== undefined) stats[k] = Math.max(stats[k] ?? 0, int(b.stats[k], 0, 10_000_000));
          f.stats = stats;
          f.synced = true;
          await store.saveProfile(uid, f);

          // Журнал: смена имени/аватара, новые медали, новый уровень. Первую синхронизацию не считаем действиями (иначе всё накопленное попадёт в журнал разом).
          if (prev?.synced) {
            const ev = [];
            const base = { user_id: uid, game_id: null, weight: 0, ts: new Date() };
            if ((f.color !== undefined && f.color !== prev.color) || (f.photo !== undefined && f.photo !== prev.photo)) ev.push({ ...base, type: "profile", meta: {} });
            for (const k of Object.keys(medals)) if (!prev.medals?.[k]) ev.push({ ...base, type: "medal", meta: { m: k } });
            if (lvOf(f.xp) > lvOf(prev.xp ?? 0)) ev.push({ ...base, type: "level", meta: { lv: lvOf(f.xp) } });
            if (ev.length) await store.addEvents(ev);
          }
          const u = await store.getUser(uid);
          return json(200, profileWire(u, await store.getProfile(uid), true));
        }
        return bad();
      }

      // ---------- пост: один на игрока, с описанием ----------
      if (r === "post") {
        if (m === "PUT") {
          const b = parseBody(req.body);
          if (!b) return json(400, { error: "bad_json" });
          const title = clip(b.title, 60), text = clip(b.text, 600);
          if (!text) return json(400, { error: "text_required" });
          if ((await store.countEvents(uid, Date.now() - 3600e3, "post")) >= POSTS_PER_HOUR) return json(429, { error: "rate_limit" });
          const prev = await store.getProfile(uid);
          const row = await store.setPost(uid, { title, text });
          await log(uid, "post", null, prev?.post_text ? { e: 1 } : {}, prev?.post_text ? 0 : WEIGHTS.post);
          return json(200, { post: postWire(row, false) });
        }
        if (m === "DELETE") {
          const target = q.id ? pid.decode(String(q.id)) : uid;
          if (!target) return json(404, { error: "not_found" });
          if (target !== uid && !staff) return json(403, { error: "forbidden" });
          await store.setPost(target, null);
          await log(uid, "post_del", null, {});
          return json(200, { ok: true });
        }
        return bad();
      }

      // ---------- действия клиента ----------
      if (r === "track") {
        if (m !== "POST") return bad();
        return track(uid, req);
      }

      // ---------- график и журнал ----------
      if (r === "activity") {
        if (m !== "GET") return bad();
        return activity(q, isMain);
      }
      if (r === "feed") {
        if (m !== "GET") return bad();
        
        const limit = int(q.limit ?? 30, 1, FEED_MAX);
        const before = q.before ? int(q.before, 0, Number.MAX_SAFE_INTEGER) : undefined;
        // по умолчанию только ключевые: регистрация, новый отзыв, первый запуск и загрузка игры, звёзды, заявка, мод; all=1 — всё подряд
        const events = await store.listEvents({ limit, before, key: !!staff && q.all !== "1", publicFeed: !staff });
        const rows = staff ? events : events.filter(x => x.type === "register" || (x.type === "buy" && Number.isSafeInteger(x.meta?.s) && x.meta.s > 0));
        const named = staff ? rows : rows.filter(x => x.type === "register");
        const au = await authors([...new Set(named.map(x => Number(x.user_id)))]);
        return json(200, {
          items: rows.map(x => !staff && x.type === "buy" ? {
            t: Date.parse(x.ts), type: "buy", game: x.game_id, meta: { s: x.meta.s, item: !!x.meta.i }
          } : ({
            id: x.id, t: Date.parse(x.ts), pid: pid.encode(x.user_id), me: Number(x.user_id) === uid,
            type: x.type, ...(staff ? { game: x.game_id, meta: x.meta ?? {} } : {}),
          })),
          authors: au.wire,
          next: events.length === limit ? events[events.length - 1].id : null,
        });
      }

      return json(404, { error: "not_found" });
    },
  };
}
