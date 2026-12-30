/* Runs before the page draws, so there is no flash of the wrong theme. */
(function () {
    // Show the short address. An installed app stays where it was installed.
    if (/^\/app\/(index\.html)?$/.test(location.pathname) && !navigator.standalone &&
        !window.matchMedia("(display-mode: standalone)").matches) {
        location.replace("/" + location.search + location.hash);
    }

    var saved = null;
    try { saved = localStorage.getItem("voxa-theme-choice"); } catch (e) {}
    var light = window.matchMedia("(prefers-color-scheme: light)").matches;
    document.documentElement.dataset.theme = saved || (light ? "light" : "dark");
})();
