import test from "node:test";
import assert from "node:assert/strict";
import { setup, init } from "./mem.js";
import { parseSlot, slotsWire, SLOT_DATA_MAX } from "../api/_lib/slots.js";

const MAIN = 1, ANN = 42, BOB = 43;

async function world() {
  const w = setup();
  for (const id of [MAIN, ANN, BOB]) await w.call("me", "GET", init(id));
  await w.store.saveGame({ id: "pixelia", title: "Пикселия", tags: ["Sandbox"], access: "link", sort: 10 });
  await w.store.saveGame({ id: "noomicbot", title: "Noomic Bot", tags: ["Sport"], access: "public", sort: 20 });
  const hub = (r, method, who, o = {}) => w.call("hub", method, init(who), { query: { r, ...(o.query ?? {}) }, body: o.body });
  return { ...w, hub };
}

test("слоты: разбор имени и список", () => {
  assert.deepEqual(parseSlot("pixelia", "camp1"), { slot: "camp1", mode: "camp", n: 1, paid: false, item: "slot_camp1" });
  assert.equal(parseSlot("pixelia", "free3").paid, false, "все слоты бесплатные");
  for (const bad of ["camp4", "free5", "camp0", "zzz1", "camp", "", "camp1x", "CAMP1"]) assert.equal(parseSlot("pixelia", bad), null, bad);
  assert.equal(parseSlot("noomicbot", "camp1"), null, "у игры без правил слотов нет");
  const L = slotsWire("pixelia", { camp1: { name: "Мой род", info: "Новое время", at: 5, size: 10 } }, []);
  assert.equal(L.length, 9);
  assert.equal(parseSlot("pixelia", "shel1").mode, "shel", "слоты «Убежища»");
  assert.equal(L.find((s) => s.slot === "camp1").name, "Мой род");
  assert.ok(L.every((s) => s.open && s.item === null), "открыты все, без покупки");
});

test("слоты: все три пишутся без покупки, лишний — ошибка, чужие не видны", async () => {
  const w = await world();
  const put = (who, slot, data = "x".repeat(100)) => w.hub("slotput", "POST", who, { body: { game: "pixelia", slot, data, name: "Мир", info: "год 3" } });
  assert.equal((await put(ANN, "camp1")).status, 200);
  assert.equal((await put(ANN, "camp3")).status, 200, "третий слот — бесплатно");
  assert.equal((await put(ANN, "camp4")).status, 400, "четвёртого нет");
  assert.equal((await put(ANN, "camp9")).status, 400);
  assert.equal((await put(ANN, "free1", "x".repeat(SLOT_DATA_MAX + 1))).status, 413);
  const list = (await w.hub("slots", "GET", ANN, { query: { game: "pixelia" } })).body.slots;
  assert.equal(list.find((s) => s.slot === "camp1").name, "Мир");
  const got = await w.hub("slotget", "GET", ANN, { query: { game: "pixelia", slot: "camp1" } });
  assert.equal(got.status, 200); assert.equal(got.body.data.length, 100);
  assert.equal((await w.hub("slotget", "GET", BOB, { query: { game: "pixelia", slot: "camp1" } })).status, 404, "у другого игрока своё");
  assert.equal((await w.hub("slotdel", "DELETE", ANN, { query: { game: "pixelia", slot: "camp1" } })).status, 200);
  assert.equal((await w.hub("slotget", "GET", ANN, { query: { game: "pixelia", slot: "camp1" } })).status, 404);
  assert.equal((await w.hub("slots", "GET", ANN, { query: { game: "noomicbot" } })).status, 404, "у игры без слотов маршрута нет");
});
