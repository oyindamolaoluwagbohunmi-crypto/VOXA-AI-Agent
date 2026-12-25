/* Runs before the page draws, so there is no flash of the wrong theme. */
(function () {
    var saved = null;
    try { saved = localStorage.getItem("voxa-theme-choice"); } catch (e) {}
    var light = window.matchMedia("(prefers-color-scheme: light)").matches;
    document.documentElement.dataset.theme = saved || (light ? "light" : "dark");
})();
