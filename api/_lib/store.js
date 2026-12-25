import { createClient } from "@supabase/supabase-js";
import { SLOT_BUCKET } from "./slots.js";

const COLS = "id,author_id,author,tg,title,genre,description,version,contact,file_name,file_size,status,comment,created_at,updated_at";
const UCOLS = "tg_id,first_name,username,registered_at,last_seen_at,banned,ban_reason,banned_at,banned_by,via_market,via_game";
const PROF_COLS = "tg_id,name,color,photo,xp,medals,stats,synced,post_title,post_text,post_at,updated_at";
const REV_COLS = "id,game_id,author_id,rating,body,created_at,updated_at";
const GAME_COLS = "id,title,tags,description,changes,version,author_name,author_id,item,cover,tint,bg,bg_ref,link,access,sort,dl_off,play_kind,price,has_play,has_shot,has_iart,has_file,submission,created_at,updated_at";
const MOD_COLS = "id,game_id,author_id,author_name,title,description,version,file_name,file_size,status,comment,created_at,updated_at";
const EDIT_COLS = "id,game_id,author_id,patch,status,comment,created_at,updated_at";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function supabaseStore(url, serviceKey) {
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const T = "submissions";
  const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
  let slotReady = false;   // корзина слотов проверена (раз на холодный старт функции)

  return {
    async list(authorId) {
      let q = db.from(T).select(COLS).order("created_at", { ascending: false }).limit(500);
      if (authorId !== undefined) q = q.eq("author_id", authorId);
      return ok(await q) ?? [];
    },
    // Проверка лимита и вставка идут одной транзакцией в SQL-функции create_submission (нет гонки)
    async create(r) {
      return ok(await db.rpc("create_submission", {
        p_author_id: r.author_id, p_author: r.author, p_tg: r.tg, p_title: r.title, p_genre: r.genre,
        p_description: r.description, p_version: r.version, p_contact: r.contact,
        p_file_name: r.file_name, p_file_html: r.file_html,
      }));
    },
    async get(id) {
      if (!UUID.test(id)) return null;
      return ok(await db.from(T).select(COLS).eq("id", id).maybeSingle());
    },
    async getHtml(id) {
      if (!UUID.test(id)) return null;
      return ok(await db.from(T).select("author_id,file_name,file_size,file_html").eq("id", id).maybeSingle());
    },
    // ---------- игроки ----------
    /** Заход игрока: создаёт/обновляет строку, возвращает { banned, ban_reason, moderator }. */
    async touchUser(u) {
      // p_bot только для игровых ботов: так маркет продолжает работать, даже если SQL (supabase/game_bot.sql) ещё не выполнен
      const args = { p_id: u.id, p_first_name: u.first_name, p_username: u.username };
      if (u.bot && u.bot !== "market") args.p_bot = u.bot;
      return ok(await db.rpc("touch_user", args));
    },
    /** opts: { q, filter: all|active|banned, sort: seen|reg, limit, offset } -> { rows, total } */
    async listUsers({ q = "", filter = "all", sort = "seen", limit = 50, offset = 0, bot = "" } = {}) {
      // user_bots(bot_id): через каких игровых ботов заходил игрок; bot — только игроки этого бота
      let b = db.from("users").select(UCOLS + (bot ? ",user_bots!inner(bot_id)" : ",user_bots(bot_id)"), { count: "exact" });
      if (bot) b = b.eq("user_bots.bot_id", bot);
      const term = String(q).replace(/[,()%*\\:"']/g, " ").trim().slice(0, 40);
      if (term) {
        const like = `%${term}%`;
        let cond = `first_name.ilike.${like},username.ilike.${like}`;
        if (/^\d{1,15}$/.test(term)) cond += `,tg_id.eq.${term}`;
        b = b.or(cond);
      }
      if (filter === "banned") b = b.eq("banned", true);
      if (filter === "game") b = b.eq("via_game", true);
      if (filter === "active") b = b.gt("last_seen_at", new Date(Date.now() - 86400e3).toISOString());
      b = b.order(sort === "reg" ? "registered_at" : "last_seen_at", { ascending: false })
           .range(offset, offset + limit - 1);
      const r = await b;
      if (r.error) throw new Error(r.error.message);
      return { rows: r.data ?? [], total: r.count ?? 0 };
    },
    async userStats() {
      const c = async (f) => { const r = await f(db.from("users").select("tg_id", { count: "exact", head: true })); if (r.error) throw new Error(r.error.message); return r.count ?? 0; };
      const day = new Date(Date.now() - 86400e3).toISOString(), week = new Date(Date.now() - 7 * 86400e3).toISOString();
      const [total, banned, active24h, new7d, market, game] = await Promise.all([
        c((q) => q), c((q) => q.eq("banned", true)), c((q) => q.gt("last_seen_at", day)), c((q) => q.gt("registered_at", week)),
        c((q) => q.eq("banned", false).eq("via_market", true)), c((q) => q.eq("banned", false).eq("via_game", true)), // маркет-бот / все игровые боты
      ]);
      return { total, banned, active24h, new7d, market, game };
    },
    /** Рассылка: следующая пачка Telegram id (без забаненных) по возрастанию id после after; bot: "market" или username игрового бота — только его игроки */
    async userIdsAfter(after, limit, bot = "market") {
      let b = bot === "market" ? db.from("users").select("tg_id").eq("via_market", true)
        : db.from("users").select("tg_id,user_bots!inner(bot_id)").eq("user_bots.bot_id", bot);
      return (ok(await b.eq("banned", false).gt("tg_id", after).order("tg_id", { ascending: true }).limit(limit)) ?? []).map((r) => Number(r.tg_id));
    },

    // ---------- игровые боты (токены видит только сервер) ----------
    async listBots() { return ok(await db.from("game_bots").select("id,token,game_id,title,created_at").order("created_at")) ?? []; },
    async addBot(row) { return ok(await db.from("game_bots").insert(row).select("id,token,game_id,title,created_at").maybeSingle()); },
    async updateBot(id, patch) { return ok(await db.from("game_bots").update(patch).eq("id", id).select("id,token,game_id,title,created_at").maybeSingle()); },
    async deleteBot(id) { ok(await db.from("game_bots").delete().eq("id", id)); },
    /** сколько незабаненных игроков у каждого бота: { username: n } */
    async botCounts(ids) {
      const out = {};
      await Promise.all(ids.map(async (id) => {
        const r = await db.from("users").select("tg_id,user_bots!inner(bot_id)", { count: "exact", head: true }).eq("user_bots.bot_id", id).eq("banned", false);
        if (r.error) throw new Error(r.error.message);
        out[id] = r.count ?? 0;
      }));
      return out;
    },
    async usersByIds(ids) {
      if (!ids.length) return [];
      return ok(await db.from("users").select("tg_id,first_name,username").in("tg_id", ids)) ?? [];
    },
    async setBan(id, banned, reason, by) {
      return ok(await db.from("users").update(banned
        ? { banned: true, ban_reason: reason, banned_at: new Date().toISOString(), banned_by: by }
        : { banned: false, ban_reason: "", banned_at: null, banned_by: null }
      ).eq("tg_id", id).select(UCOLS).maybeSingle());
    },

    /** Полное удаление игрока из базы (не бан). Каскадом из users уходят профиль, отзывы, журнал, покупки, подписка.
        Его заявки, правки, моды, роль модератора и строка бота удаляются явно. Игры в каталоге остаются, но без автора.
        Платежи «Спасибо автору» (thanks) не трогаем: это учёт оплат. Если игрок зайдёт снова, он зарегистрируется заново. */
    async deleteUser(id) {
      const had = ok(await db.from("users").select("tg_id").eq("tg_id", id).maybeSingle());
      ok(await db.from("games").update({ author_id: null }).eq("author_id", id));
      for (const [t, col] of [["submissions", "author_id"], ["game_edits", "author_id"], ["game_mods", "author_id"], ["game_maps", "author_id"], ["game_stats", "user_id"], ["moderators", "tg_id"], ["bot_users", "tg_id"]]) {
        ok(await db.from(t).delete().eq(col, id));
      }
      ok(await db.from("users").delete().eq("tg_id", id));
      return !!had;
    },

    // ---------- модераторы ----------
    async listMods() { return ok(await db.from("moderators").select("tg_id,note,added_at").order("added_at")) ?? []; },
    async addMod(id, note, by) {
      return ok(await db.from("moderators").upsert({ tg_id: id, note, added_by: by }, { onConflict: "tg_id" }).select("tg_id,note,added_at").maybeSingle());
    },
    async removeMod(id) { ok(await db.from("moderators").delete().eq("tg_id", id)); },
    async staffIds() { return (await this.listMods()).map((m) => Number(m.tg_id)); },

    // ---------- настройки сайта ----------
    async getSetting(key) {
      return ok(await db.from("settings").select("value,updated_at,updated_by").eq("key", key).maybeSingle());
    },
    async setSetting(key, value, by) {
      ok(await db.from("settings").upsert({ key, value, updated_by: by, updated_at: new Date().toISOString() }, { onConflict: "key" }));
    },
    async update(id, patch) {
      if (!UUID.test(id)) return null;
      return ok(await db.from(T).update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id).select(COLS).maybeSingle());
    },

    // ---------- каталог игр и правки страниц ----------
    async listGames() { return ok(await db.from("games").select(GAME_COLS).order("sort").order("created_at")) ?? []; },
    async getGame(id) { return ok(await db.from("games").select(GAME_COLS).eq("id", id).maybeSingle()); },
    // ---- моды ----
    async listGameMods({ gameId, authorId, status } = {}) {
      let qb = db.from("game_mods").select(MOD_COLS).order("created_at", { ascending: false }).limit(200);
      if (gameId) qb = qb.eq("game_id", gameId);
      if (authorId !== undefined) qb = qb.eq("author_id", authorId);
      if (status) qb = qb.eq("status", status);
      return ok(await qb) ?? [];
    },
    async getGameMod(id) { return ok(await db.from("game_mods").select(MOD_COLS).eq("id", id).maybeSingle()); },
    async gameModHtml(id) { return ok(await db.from("game_mods").select("file_html").eq("id", id).maybeSingle()); },
    async createGameMod(row) { return ok(await db.from("game_mods").insert(row).select(MOD_COLS).maybeSingle()); },
    async updateGameMod(id, p) { return ok(await db.from("game_mods").update({ ...p, updated_at: new Date().toISOString() }).eq("id", id).select(MOD_COLS).maybeSingle()); },
    async deleteGameMod(id) { ok(await db.from("game_mods").delete().eq("id", id)); },
    // карты игроков (конструктор): облачные слоты и ссылка «поделиться»; код карты отдаём только getGameMap
    async listGameMaps({ authorId, gameId }) { return ok(await db.from("game_maps").select("id,game_id,author_id,name,pieces,created_at,updated_at").eq("author_id", authorId).eq("game_id", gameId).order("created_at", { ascending: true }).limit(20)) ?? []; },
    async getGameMap(id) { return ok(await db.from("game_maps").select("id,game_id,author_id,name,pieces,code,created_at,updated_at").eq("id", id).maybeSingle()); },
    async createGameMap(row) { return ok(await db.from("game_maps").insert(row).select("id,game_id,author_id,name,pieces,created_at,updated_at").maybeSingle()); },
    async updateGameMap(id, p) { return ok(await db.from("game_maps").update({ ...p, updated_at: new Date().toISOString() }).eq("id", id).select("id,game_id,author_id,name,pieces,created_at,updated_at").maybeSingle()); },
    async deleteGameMap(id) { ok(await db.from("game_maps").delete().eq("id", id)); },
    // ---------- облачные слоты сохранений (Storage, закрытая корзина; создаётся сама при первом обращении) ----------
    async slotBucket() {
      if (slotReady) return;
      const g = await db.storage.getBucket(SLOT_BUCKET);
      if (g.error) { const c = await db.storage.createBucket(SLOT_BUCKET, { public: false, fileSizeLimit: 4 * 1024 * 1024 }); if (c.error && !/exist/i.test(c.error.message || "")) throw new Error(c.error.message); }
      slotReady = true;
    },
    async slotIndex(uid, game) {
      await this.slotBucket();
      const r = await db.storage.from(SLOT_BUCKET).download(`${game}/${uid}/index.json`);
      if (r.error || !r.data) return {};
      try { const o = JSON.parse(await r.data.text()); return o && typeof o === "object" ? o : {}; } catch { return {}; }
    },
    async slotGet(uid, game, slot) {
      await this.slotBucket();
      const r = await db.storage.from(SLOT_BUCKET).download(`${game}/${uid}/${slot}.txt`);
      return r.error || !r.data ? null : await r.data.text();
    },
    async slotPut(uid, game, slot, data, meta) {
      await this.slotBucket();
      const S = db.storage.from(SLOT_BUCKET), up = await S.upload(`${game}/${uid}/${slot}.txt`, data, { upsert: true, contentType: "text/plain;charset=utf-8" });
      if (up.error) throw new Error(up.error.message);
      const idx = await this.slotIndex(uid, game); idx[slot] = meta;
      const w = await S.upload(`${game}/${uid}/index.json`, JSON.stringify(idx), { upsert: true, contentType: "application/json" });
      if (w.error) throw new Error(w.error.message);
      return idx;
    },
    async slotDel(uid, game, slot) {
      await this.slotBucket();
      const S = db.storage.from(SLOT_BUCKET);
      await S.remove([`${game}/${uid}/${slot}.txt`]);
      const idx = await this.slotIndex(uid, game); delete idx[slot];
      const w = await S.upload(`${game}/${uid}/index.json`, JSON.stringify(idx), { upsert: true, contentType: "application/json" });
      if (w.error) throw new Error(w.error.message);
      return idx;
    },
    // перехваты и рекорд серии игрока в игре (одна строка на пару игрок—игра)
    async getGameStats(uid, gid) { return ok(await db.from("game_stats").select("regrabs,best_streak,updated_at").eq("user_id", uid).eq("game_id", gid).maybeSingle()); },
    async putGameStats(row) { return ok(await db.from("game_stats").upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "user_id,game_id" }).select("regrabs,best_streak,updated_at").maybeSingle()); },
    /** Запись платежа «спасибо». charge_id уникален: повтор вебхука вернёт null. */
    async addThanks(row) {
      const { data, error } = await db.from("thanks").insert(row).select("id").maybeSingle();
      if (error) { if (error.code === "23505") return null; throw new Error(error.message); }
      return data;
    },
    // покупки игр: одна строка на платёж; повтор того же платежа (charge_id) не записывается
    async addPurchase(row) {
      const { data, error } = await db.from("purchases").insert(row).select("id").maybeSingle();
      if (error) { if (error.code === "23505") return null; throw new Error(error.message); }
      return data;
    },
    /** кто написал боту: ник, имя, язык, счётчик сообщений, первый и последний раз */
    async botSeen(u) { ok(await db.rpc("bot_seen", { p_id: u.id, p_username: String(u.username ?? "").slice(0, 64), p_first: String(u.first_name ?? "").slice(0, 128), p_last: String(u.last_name ?? "").slice(0, 128), p_lang: String(u.language_code ?? "").slice(0, 16) })); },
    /** получатели рассылки из бота (без забаненных), пачками по 1000.
     *  bot — кто писал боту маркета; all — они же и игроки, заходившие через маркет; g:<username> — игроки этого игрового бота */
    async broadcastIds(kind) {
      const all = async (q) => { const out = []; for (let from = 0; ; from += 1000) { const r = ok(await q().range(from, from + 999)) ?? []; out.push(...r.map((x) => Number(x.tg_id))); if (r.length < 1000) return out; } };
      if (String(kind).startsWith("g:")) return all(() => db.from("users").select("tg_id,user_bots!inner(bot_id)").eq("user_bots.bot_id", kind.slice(2)).eq("banned", false).order("tg_id"));
      const bot = await all(() => db.from("bot_users").select("tg_id").order("tg_id"));
      if (kind !== "all") return bot;
      const users = await all(() => db.from("users").select("tg_id").eq("banned", false).eq("via_market", true).order("tg_id"));
      return [...new Set([...bot, ...users])];
    },
    /** флаги игры из бота админа (access, dl_off) без смены updated_at: статичный файл игры (public/games) остаётся в силе */
    async patchGame(id, p) { return ok(await db.from("games").update(p).eq("id", id).select(GAME_COLS).maybeSingle()); },
    /** очередь «рандомной игры» игрока: оставшиеся игры круга и последняя присланная */
    /** имя из чата с ботом маркета (вход по ключу кнопки, когда игрок ещё не открывал маркет) */
    async botUserName(id) { return ok(await db.from("bot_users").select("first_name,username").eq("tg_id", id).maybeSingle()); },
    async getBotDeck(uid) { const r = ok(await db.from("bot_users").select("deck,last_game").eq("tg_id", uid).maybeSingle()); return r ? { deck: r.deck ?? [], last: r.last_game ?? "" } : null; },
    async setBotDeck(uid, deck, last) { ok(await db.from("bot_users").upsert({ tg_id: uid, deck, last_game: last, last_seen: new Date().toISOString() }, { onConflict: "tg_id" })); },
    async ownedGames(uid) { return (ok(await db.from("purchases").select("item_id").eq("user_id", uid).eq("kind", "game").eq("status", "paid")) ?? []).map((r) => r.item_id); },
    /** тестовые покупки главного админа (charge_id "admin-…") — удалить у него одну игру или все; настоящие платежи не трогаем */
    async resetAdminPurchases(uid, game = "") {
      let qy = db.from("purchases").delete().eq("user_id", uid).in("kind", ["game", "item"]).like("charge_id", "admin-%");
      if (game) qy = qy.or(`item_id.eq.${game},item_id.like.${game}:%`);
      return (ok(await qy.select("id")) ?? []).length;
    },
    /** предметы, купленные игроком внутри игры (за звёзды): id предметов без префикса игры */
    async ownedItems(uid, game) { return (ok(await db.from("purchases").select("item_id").eq("user_id", uid).eq("kind", "item").eq("status", "paid").like("item_id", game + ":%")) ?? []).map((r) => String(r.item_id).slice(game.length + 1)); },
    async thanksStats(ids) { return ids.length ? ok(await db.rpc("thanks_stats", { p_ids: ids })) ?? [] : []; },
    /** уменьшенная обложка для карточки бота (отдельно: если колонки ещё нет, обложки маркета не ломаются) */
    async gameThumb(id) { return ok(await db.from("games").select("thumb_img").eq("id", id).maybeSingle())?.thumb_img ?? null; },
    async gameCover(id) { return ok(await db.from("games").select("cover_img,bg_img,shot_img,item_img").eq("id", id).maybeSingle()); },
    async gamePlay(id) { return ok(await db.from("games").select("play_html").eq("id", id).maybeSingle()); },
    async gameHtml(id) { return ok(await db.from("games").select("file_html").eq("id", id).maybeSingle()); },
    /**
     * row — колонки таблицы games: update по id, а если строки нет — insert.
     * Не upsert: в Postgres INSERT … ON CONFLICT проверяет NOT NULL (title) до конфликта,
     * и частичная правка ({ id, access }) падала бы с not-null violation.
     */
    async saveGame({ id, ...rest }) {
      const at = new Date().toISOString();
      const upd = ok(await db.from("games").update({ ...rest, updated_at: at }).eq("id", id).select(GAME_COLS).maybeSingle());
      if (upd) return upd;
      return ok(await db.from("games").insert({ id, ...rest, updated_at: at }).select(GAME_COLS).maybeSingle());
    },
    async deleteGame(id) { ok(await db.from("games").delete().eq("id", id)); },
    /** У автора на игру одна заявка на правку «в очереди»: новая заменяет старую */
    async createEdit({ game_id, author_id, patch }) {
      ok(await db.from("game_edits").delete().eq("game_id", game_id).eq("author_id", author_id).eq("status", "new"));
      return ok(await db.from("game_edits").insert({ game_id, author_id, patch }).select(EDIT_COLS).maybeSingle());
    },
    async listEdits({ status, authorId } = {}) {
      let q = db.from("game_edits").select(EDIT_COLS).order("created_at", { ascending: false }).limit(200);
      if (status) q = q.eq("status", status);
      if (authorId !== undefined) q = q.eq("author_id", authorId);
      return ok(await q) ?? [];
    },
    async getEdit(id) { return ok(await db.from("game_edits").select(EDIT_COLS).eq("id", id).maybeSingle()); },
    async updateEdit(id, patch) {
      return ok(await db.from("game_edits").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id).select(EDIT_COLS).maybeSingle());
    },

    // ---------- профили и посты ----------
    async getUser(id) {
      return ok(await db.from("users").select("tg_id,first_name,username,registered_at,banned").eq("tg_id", id).maybeSingle());
    },
    async getProfile(id) {
      return ok(await db.from("profiles").select(PROF_COLS).eq("tg_id", id).maybeSingle());
    },
    /** Пишет только переданные поля (upsert по tg_id). Строка игрока в users уже есть: её создаёт touch_user при каждом запросе. */
    async saveProfile(id, fields) {
      ok(await db.from("profiles").upsert({ tg_id: id, ...fields, updated_at: new Date().toISOString() }, { onConflict: "tg_id" }));
      return this.getProfile(id);
    },
    /** post = { title, text } или null (удалить) */
    async setPost(id, post) {
      return this.saveProfile(id, post
        ? { post_title: post.title, post_text: post.text, post_at: new Date().toISOString() }
        : { post_title: "", post_text: "", post_at: null });
    },
    /** Имя/цвет/фото профиля + имя из Telegram как запасное: [{ tg_id, name, color, photo, first_name }] */
    async profilesByIds(ids) {
      if (!ids.length) return [];
      const [p, u] = await Promise.all([
        db.from("profiles").select("tg_id,name,color,photo").in("tg_id", ids),
        db.from("users").select("tg_id,first_name").in("tg_id", ids),
      ]);
      const prof = new Map((ok(p) ?? []).map((x) => [Number(x.tg_id), x]));
      return (ok(u) ?? []).map((x) => ({ first_name: x.first_name, ...(prof.get(Number(x.tg_id)) ?? { name: "", color: "", photo: "" }), tg_id: x.tg_id }));
    },

    // ---------- отзывы ----------
    async listReviews(game, limit) {
      return ok(await db.from("reviews").select(REV_COLS).eq("game_id", game).order("updated_at", { ascending: false }).limit(limit)) ?? [];
    },
    async getReview(id) {
      return ok(await db.from("reviews").select(REV_COLS).eq("id", id).maybeSingle());
    },
    async getUserReview(game, uid) {
      return ok(await db.from("reviews").select(REV_COLS).eq("game_id", game).eq("author_id", uid).maybeSingle());
    },
    /** Один отзыв на игрока и игру: есть id -> правка, нет -> новый (уникальный индекс закрывает гонку) */
    async saveReview({ id, game, uid, rating, body }) {
      const now = new Date().toISOString();
      if (id) return ok(await db.from("reviews").update({ rating, body, updated_at: now }).eq("id", id).select(REV_COLS).maybeSingle());
      return ok(await db.from("reviews").insert({ game_id: game, author_id: uid, rating, body }).select(REV_COLS).maybeSingle());
    },
    async deleteReview(id) { ok(await db.from("reviews").delete().eq("id", id)); },

    // ---------- журнал действий ----------
    async addEvents(rows) {
      if (!rows.length) return;
      ok(await db.from("events").insert(rows.map((r) => ({ ...r, ts: r.ts.toISOString() }))));
    },
    async countEvents(uid, sinceMs, type) {
      let q = db.from("events").select("id", { count: "exact", head: true }).eq("user_id", uid).gt("ts", new Date(sinceMs).toISOString());
      if (type) q = q.eq("type", type);
      const r = await q;
      if (r.error) throw new Error(r.error.message);
      return r.count ?? 0;
    },
    async lastEventTs(uid, type, game) {
      let q = db.from("events").select("ts").eq("user_id", uid).eq("type", type);
      q = game ? q.eq("game_id", game) : q.is("game_id", null);
      const r = ok(await q.order("ts", { ascending: false }).limit(1));
      return r?.[0] ? Date.parse(r[0].ts) : null;
    },
    /** key: только ключевые события (meta.k = 1, индекс events_key_idx) */
    async listEvents({ limit, before, key, publicFeed = false }) {
      let q = db.from("events").select("id,ts,user_id,type,game_id,meta").order("id", { ascending: false }).limit(limit);
      if (publicFeed) q = q.in("type", ["register", "buy"]);
      else if (key) q = q.eq("meta->>k", "1");
      if (before) q = q.lt("id", before);
      return ok(await q) ?? [];
    },
    async firstRegTs() {
      const r = ok(await db.from("users").select("registered_at").order("registered_at", { ascending: true }).limit(1));
      return r?.[0] ? Date.parse(r[0].registered_at) : null;
    },
    async firstEventTs() {
      const r = ok(await db.from("events").select("ts").order("ts", { ascending: true }).limit(1));
      return r?.[0] ? Date.parse(r[0].ts) : null;
    },

    // ---------- заходы в маркет (только для графика главного админа; без новых SQL-функций) ----------
    /** события type=visit начиная с startMs -> [{ ts (мс), uid }], не больше 50 000 */
    async visitEvents(startMs) {
      const out = [], since = new Date(startMs).toISOString();
      for (let from = 0; from < 50000; from += 1000) {
        const r = ok(await db.from("events").select("ts,user_id").eq("type", "visit").gte("ts", since).order("ts", { ascending: true }).range(from, from + 999)) ?? [];
        for (const x of r) out.push({ ts: Date.parse(x.ts), uid: Number(x.user_id) });
        if (r.length < 1000) break;
      }
      return out;
    },
    /** сколько заходов было до startMs */
    async visitCountBefore(startMs) {
      const r = await db.from("events").select("id", { count: "exact", head: true }).eq("type", "visit").lt("ts", new Date(startMs).toISOString());
      if (r.error) throw new Error(r.error.message);
      return r.count ?? 0;
    },
    /** время регистрации игроков: Map(uid -> мс) */
    async regTimes(ids) {
      const m = new Map();
      for (let i = 0; i < ids.length; i += 150) {
        const r = ok(await db.from("users").select("tg_id,registered_at").in("tg_id", ids.slice(i, i + 150))) ?? [];
        for (const x of r) m.set(Number(x.tg_id), Date.parse(x.registered_at));
      }
      return m;
    },
    /** сколько игроков зарегистрировалось до момента */
    async regCountBefore(ms) {
      const r = await db.from("users").select("tg_id", { count: "exact", head: true }).lt("registered_at", new Date(ms).toISOString());
      if (r.error) throw new Error(r.error.message);
      return r.count ?? 0;
    },

    // ---------- статистика (SQL-функции из schema.sql) ----------
    async gameStats(ids) {
      if (!ids.length) return [];
      return ok(await db.rpc("game_stats", { p_ids: ids })) ?? [];
    },
    /** -> { base, rows: [[действий, вес], …] }: base = вес всех событий до startMs */
    async activitySeries({ startMs, stepSec, n }) {
      const r = ok(await db.rpc("activity_series", { p_start: new Date(startMs).toISOString(), p_step_sec: stepSec, p_n: n }));
      // [действия, очки, звёзды]: раньше третье число терялось, и строка звёзд на сайте всегда была пустой
      return { base: Number(r?.base ?? 0), bases: (r?.bases ?? [0, 0, 0, 0]).map(Number), rows: (r?.rows ?? []).map((x) => x.map((v) => Number(v) || 0)) };
    },
  };
}
