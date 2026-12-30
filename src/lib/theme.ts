export type ThemeChoice = "system" | "light" | "dark";

export const THEME_KEY = "theme";

/* Runs in <head> before the page paints. "system" (the default) follows the
   device setting, including live changes; a saved light/dark choice wins. */
export const themeScript = `(function () {
  var media = window.matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    var saved = null;
    try { saved = localStorage.getItem("${THEME_KEY}"); } catch (e) {}
    var dark = saved === "dark" || (saved !== "light" && media.matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }
  apply();
  media.addEventListener("change", apply);
  window.addEventListener("storage", apply);
  window.addEventListener("theme-change", apply);
})();`;
