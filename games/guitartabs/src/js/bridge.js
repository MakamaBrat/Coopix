"use strict";
/* Мост к магазину Coopix Market и хранилище.
 * В магазине приложение живёт в iframe-песочнице без allow-same-origin: localStorage бросает исключение.
 * Тогда данные приходят в window.__CPX_SAVE, а изменения уходят родителю {coopix:"save", data:{ключ: строка|null}}.
 * Купленное: window.__CPX_ITEMS при запуске, покупка {coopix:"buy", item, name} → ответ {coopix:"items", list, bought|fail}.
 * Вне магазина (просто открыт HTML) работает обычный localStorage. */
(function (GT) {
  const W = window;
  const PFX = "gt.";
  let ls = null;
  try {
    W.localStorage.setItem("__gt", "1");
    W.localStorage.removeItem("__gt");
    ls = W.localStorage;
  } catch (e) {}

  const inFrame = W.parent !== W;
  const market = inFrame && ("__CPX_SAVE" in W || "__CPX_ITEMS" in W || "__CPX_LANG" in W);
  const D = W.__CPX_SAVE && typeof W.__CPX_SAVE === "object" ? W.__CPX_SAVE : {};
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  let dirty = {}, tm = 0;
  function flush() {
    clearTimeout(tm);
    const o = {};
    let any = false;
    for (const k in dirty) {
      o[k] = has(D, k) ? D[k] : null;
      any = true;
    }
    dirty = {};
    if (any) {
      try {
        W.parent.postMessage({ coopix: "save", data: o }, "*");
      } catch (e) {}
    }
  }
  addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flush();
  });

  const store = {
    market,
    inFrame,
    persistent: !!ls || market,
    get(k, def) {
      let raw = null;
      if (ls) raw = ls.getItem(PFX + k);
      else if (has(D, k)) raw = D[k];
      if (raw == null) return def;
      try {
        return JSON.parse(raw);
      } catch (e) {
        return def;
      }
    },
    set(k, v) {
      const raw = v == null ? null : JSON.stringify(v);
      if (ls) {
        try {
          if (raw == null) ls.removeItem(PFX + k);
          else ls.setItem(PFX + k, raw);
        } catch (e) {
          GT.emit("storefull");
        }
        return;
      }
      if (raw == null) delete D[k];
      else D[k] = raw;
      if (market) {
        dirty[k] = 1;
        clearTimeout(tm);
        tm = setTimeout(flush, 160);
      }
    },
    keys() {
      if (ls) {
        const out = [];
        for (let i = 0; i < ls.length; i++) {
          const k = ls.key(i);
          if (k && k.startsWith(PFX)) out.push(k.slice(PFX.length));
        }
        return out;
      }
      return Object.keys(D);
    },
  };
  GT.store = store;

  /* ---------- покупки ---------- */
  const norm = (l) => (Array.isArray(l) ? l.map((x) => (x && typeof x === "object" ? String(x.id || x.item || "") : String(x))).filter(Boolean) : []);
  const owned = new Set(norm(W.__CPX_ITEMS));
  let pending = null;

  GT.shop = {
    owned: (id) => owned.has(id) || (!market && !!store.get("test_" + id, false)),
    /* покупка через магазин; вне магазина — понятная ошибка */
    buy(item, name) {
      if (owned.has(item)) return Promise.resolve({ ok: true });
      if (!market) return Promise.resolve({ ok: false, fail: "nomarket" });
      return new Promise((res) => {
        if (pending) pending.res({ ok: false, fail: "replaced" });
        const to = setTimeout(() => {
          if (pending && pending.item === item) {
            pending = null;
            res({ ok: false, fail: "timeout" });
          }
        }, 180000);
        pending = { item, res: (r) => { clearTimeout(to); res(r); } };
        try {
          W.parent.postMessage({ coopix: "buy", item, name: name || item }, "*");
        } catch (e) {
          pending = null;
          clearTimeout(to);
          res({ ok: false, fail: "err" });
        }
      });
    },
    /* тестовое включение вне магазина (локальная проверка) */
    setTest(item, on) {
      store.set("test_" + item, on ? true : null);
      GT.emit("items");
    },
  };

  /* ---------- файлы: в магазине файл уходит в чат с ботом, иначе — обычное скачивание ---------- */
  let fileWait = null;
  GT.saveFile = (name, data) =>
    new Promise((res) => {
      if (market) {
        fileWait = res;
        setTimeout(() => {
          if (fileWait === res) {
            fileWait = null;
            res({ ok: false, err: "timeout" });
          }
        }, 20000);
        try {
          W.parent.postMessage({ coopix: "file", name, data }, "*");
        } catch (e) {
          fileWait = null;
          res({ ok: false, err: "fail" });
        }
        return;
      }
      try {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 1000);
        res({ ok: true, via: "download" });
      } catch (e) {
        res({ ok: false, err: "fail" });
      }
    });

  GT.openMarket = () => {
    try {
      W.parent.postMessage({ coopix: "market" }, "*");
    } catch (e) {}
  };

  W.addEventListener("message", (e) => {
    const d = e.data;
    if (!d || typeof d !== "object" || !d.coopix) return;
    if (d.coopix === "items") {
      const list = norm(d.list);
      list.forEach((x) => owned.add(x));
      if (pending) {
        const p = pending;
        if (d.fail) {
          pending = null;
          p.res({ ok: false, fail: d.fail });
        } else if (owned.has(p.item)) {
          pending = null;
          p.res({ ok: true });
        }
        /* иначе ждём второго ответа: магазин переспрашивает сервер через 1,2 и 4,5 с после оплаты */
      }
      GT.emit("items");
    } else if (d.coopix === "filedone" && fileWait) {
      const f = fileWait;
      fileWait = null;
      f({ ok: !!d.ok, via: d.via, err: d.err });
    }
  });

  /* отступы интерфейса Telegram (полноэкранный режим): маркет присылает их числами */
  const r = document.documentElement.style;
  if (typeof W.__CPX_TOP === "number") r.setProperty("--top", Math.max(0, Math.round(W.__CPX_TOP)) + "px");
  if (typeof W.__CPX_BOT === "number") r.setProperty("--bot", Math.max(0, Math.round(W.__CPX_BOT)) + "px");
})(window.GT);
