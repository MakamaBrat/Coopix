"use strict";
/* Запуск */
(function (GT) {
  GT.applyLang = () => {
    const l = GT.state.set.lang;
    const src = l === "auto" ? String(window.__CPX_LANG || navigator.language || "ru") : l;
    GT.lang = /^(ru|uk|be|kk)/i.test(src) ? "ru" : "en";
    document.documentElement.lang = GT.lang;
  };
  GT.applyLang();
  GT.render();
  if (!GT.store.get("onb", 0)) setTimeout(GT.onboarding, 250);   /* подсказки — только при первом запуске */
  /* звук на iOS/Telegram разрешается только после касания */
  const unlock = () => {
    GT.audio.init();
    document.removeEventListener("pointerdown", unlock, true);
  };
  document.addEventListener("pointerdown", unlock, true);
  GT.on("storefull", () => GT.toast(GT.t("Хранилище переполнено — удалите лишние песни", "Storage is full — delete some songs")));
})(window.GT);
