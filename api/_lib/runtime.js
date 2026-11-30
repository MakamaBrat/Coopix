import { waitUntil } from "@vercel/functions";
import { createCore } from "./core.js";
import { supabaseStore } from "./store.js";
import { verifyTelegramInitData } from "./telegramAuth.js";

export const REQUIRED_ENV = ["BOT_TOKEN", "SUPABASE_URL", "SUPABASE_SERVICE_KEY", "ADMIN_IDS"];

let core;
export function getCore() {
  if (core) return core;
  const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
  if (missing.length) throw new Error("Missing env: " + missing.join(", "));

  const botToken = process.env.BOT_TOKEN;
  const notify = (chatId, text) => {
    // Без parse_mode: пользовательский текст не интерпретируется. waitUntil: Vercel не усыпит функцию до отправки.
    const p = fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
    }).catch((e) => console.error("[notify]", e.message));
    try { waitUntil(p); } catch { /* вне Vercel */ }
  };

  // вызов Bot API: результат или ошибка с описанием Telegram
  const apiFor = (token) => async (method, params) => {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(params) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) throw new Error(j.description || "telegram " + r.status);
    return j.result;
  };
  const tgApi = apiFor(botToken);
  // игровые боты (у каждой игры свой): токены в таблице game_bots, Bot API для них строится по токену (рассылка, проверка getMe)

  // файл с серверов Telegram (фото профиля): путь из getFile -> Buffer
  const tgFile = async (path) => {
    const r = await fetch(`https://api.telegram.org/file/bot${botToken}/${path}`);
    if (!r.ok) throw new Error("telegram file " + r.status);
    return Buffer.from(await r.arrayBuffer());
  };

  // отправить файл в личку от бота (кнопка «Скачать» в Telegram: файл игры приходит сообщением)
  const tgDoc = async (chatId, name, text, caption) => {
    const fd = new FormData();
    fd.append("chat_id", String(chatId));
    if (caption) fd.append("caption", caption);
    fd.append("document", new Blob([text], { type: "text/html" }), name);
    const r = await fetch(`https://api.telegram.org/bot${botToken}/sendDocument`, { method: "POST", body: fd });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) { const e = new Error(j.description || "telegram " + r.status); e.code = j.error_code; throw e; }
    return j.result;
  };

  // отправить фото (JPEG-байты) с подписью и кнопками: карточка игры от «Рандомной игры»
  const photoFor = (token) => async (params, jpeg) => {   // фото с подписью и кнопками от любого бота (игровые боты: карточка игры на /start)
    const fd = new FormData();
    for (const [k, v] of Object.entries(params)) if (v != null) fd.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
    fd.append("photo", new Blob([jpeg], { type: "image/jpeg" }), "cover.jpg");
    const r = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, { method: "POST", body: fd });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) throw new Error(j.description || "telegram " + r.status);
    return j.result;
  };
  const tgPhoto = async (params, jpeg) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(params)) if (v != null) fd.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
    fd.append("photo", new Blob([jpeg], { type: "image/jpeg" }), "cover.jpg");
    const r = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, { method: "POST", body: fd });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) throw new Error(j.description || "telegram " + r.status);
    return j.result;
  };

  core = createCore({
    store: supabaseStore(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY),
    verify: verifyTelegramInitData,
    botToken,
    tgApiFor: apiFor,
    tgPhotoFor: photoFor,
    adminIds: process.env.ADMIN_IDS.split(",").map((s) => Number(s.trim())).filter(Number.isSafeInteger),
    maxAgeSec: Number(process.env.INITDATA_MAX_AGE) || 86400,
    notify,
    tgApi,
    tgFile,
    tgDoc,
    tgPhoto,
  });
  return core;
}
