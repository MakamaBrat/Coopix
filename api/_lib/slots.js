/**
 * Облачные слоты сохранений игр. Данные лежат в Supabase Storage (корзина SLOT_BUCKET, закрытая — доступ только у сервера):
 * <игра>/<игрок>/<слот>.txt — само сохранение (строка от игры, обычно сжатый base64), <игра>/<игрок>/index.json — подписи слотов.
 * Слот — "<режим><номер>" (camp1, free3…). Первые `free` слотов каждого режима бесплатные, остальные открываются предметом
 * slot_<режим><номер> (цена — api/_lib/items.js). Таблиц в базе не нужно: SQL выполнять не надо.
 */

export const SLOT_BUCKET = "game-saves";
/** правила по играм: какие режимы, сколько слотов в режиме, сколько из них бесплатно */
export const SLOT_RULES = {
  pixelia: { modes: ["camp", "free", "shel"], max: 3, free: 3 },   // по три слота в режиме (shel — «Убежище»), все бесплатные
};
export const SLOT_DATA_MAX = 1500000;   // символов в одном сохранении (сжатый мир Пикселии ~100–400 КБ)
export const SLOT_PUTS_PER_MIN = 8;     // записей в минуту от одного игрока
export const slotItem = (mode, n) => `slot_${mode}${n}`;

/** "camp2" → { slot, mode, n, paid, item } или null */
export function parseSlot(game, slot) {
  const R = SLOT_RULES[game], m = /^([a-z]{2,8})([1-9])$/.exec(String(slot ?? ""));
  if (!R || !m || !R.modes.includes(m[1]) || Number(m[2]) > R.max) return null;
  const n = Number(m[2]);
  return { slot: m[1] + n, mode: m[1], n, paid: n > R.free, item: slotItem(m[1], n) };
}

const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
/** подпись слота от игры: название и строка-описание (эпоха, год, жители…) */
const THUMB = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/, THUMB_MAX = 20000;   // миниатюра мира для списка слотов
const thumb = (v) => typeof v === "string" && v.length <= THUMB_MAX && THUMB.test(v) ? v : "";
export const slotMeta = (b, size) => ({ name: txt(b?.name, 40), info: txt(b?.info, 200), thumb: thumb(b?.thumb), at: Date.now(), size });

/** список слотов для игры: все режимы, открыт ли слот (бесплатный или куплен), подпись, если в слоте что-то есть */
export function slotsWire(game, index, owned) {
  const R = SLOT_RULES[game]; if (!R) return [];
  const have = new Set(owned || []), out = [];
  for (const mode of R.modes) for (let n = 1; n <= R.max; n++) {
    const s = mode + n, m = index && typeof index === "object" ? index[s] : null, item = slotItem(mode, n);
    out.push({ slot: s, mode, n, open: n <= R.free || have.has(item), item: n <= R.free ? null : item,
      ...(m && typeof m === "object" ? { name: txt(m.name, 40), info: txt(m.info, 200), thumb: thumb(m.thumb), at: Number(m.at) || null, size: Number(m.size) || 0 } : {}) });
  }
  return out;
}
