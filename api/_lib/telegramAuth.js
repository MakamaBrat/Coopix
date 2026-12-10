import crypto from "crypto";

/// Ключ входа для кнопки клавиатуры маркет-бота. Мини-приложение, открытое кнопкой клавиатуры, Telegram запускает без initData,
/// поэтому бот кладёт в адрес кнопки (…/?k=) подписанный ключ этого игрока: "<id>.<действует до, с>.<подпись 32 hex>".
const kbSecret = (botToken) => crypto.createHash("sha256").update("coopix-kb:" + botToken).digest();
export function signKbKey(userId, botToken, days = 180) {
  const body = `${Number(userId)}.${Math.floor(Date.now() / 1000) + days * 86400}`;
  return body + "." + crypto.createHmac("sha256", kbSecret(botToken)).update(body).digest("hex").slice(0, 32);
}
/// -> id игрока или null (подделка, чужой бот, срок вышел)
export function verifyKbKey(key, botToken) {
  const m = /^(\d{1,15})\.(\d{1,12})\.([a-f0-9]{32})$/.exec(String(key ?? ""));
  if (!m || !botToken) return null;
  const sig = crypto.createHmac("sha256", kbSecret(botToken)).update(`${m[1]}.${m[2]}`).digest("hex").slice(0, 32);
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(m[3]))) return null;
  if (Number(m[2]) < Date.now() / 1000) return null;
  const id = Number(m[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/// Проверка подписи Telegram WebApp initData (HMAC-SHA256 по документации Telegram).
/// Возвращает { ok:true, userId, user, startParam } либо { ok:false, reason }.
export function verifyTelegramInitData(initData, botToken, maxAgeSeconds = 24 * 60 * 60) {
  if (!botToken) return { ok: false, reason: "server_misconfigured" };
  if (!initData || typeof initData !== "string" || initData.length > 4096) {
    return { ok: false, reason: "empty_init_data" };
  }

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) return { ok: false, reason: "missing_hash" };
  params.delete("hash");

  const dataCheckString = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const computed = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest();

  // сравнение за постоянное время; длины равны (32 байта) благодаря проверке формата hash
  if (!crypto.timingSafeEqual(computed, Buffer.from(hash, "hex"))) {
    return { ok: false, reason: "bad_signature" };
  }

  // auth_date обязателен: без него подпись жила бы вечно
  const authDate = parseInt(params.get("auth_date") || "", 10);
  if (!Number.isFinite(authDate) || authDate <= 0) return { ok: false, reason: "missing_auth_date" };
  const age = Date.now() / 1000 - authDate;
  if (age > maxAgeSeconds || age < -300) return { ok: false, reason: "expired" };

  let user = null;
  try { user = JSON.parse(params.get("user") || "null"); } catch { /* отсекаем ниже */ }
  if (!user || !Number.isSafeInteger(user.id)) return { ok: false, reason: "missing_user" };

  return { ok: true, userId: String(user.id), user, startParam: params.get("start_param") || null };
}
