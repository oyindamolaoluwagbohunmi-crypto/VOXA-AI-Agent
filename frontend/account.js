/* Online accounts: keep the page in step with the server's sign-in. */
const VOXA_ONLINE = !["localhost", "127.0.0.1"].includes(location.hostname);

(() => {

    if (!VOXA_ONLINE) return;

    const send = window.fetch.bind(window);

    function leave(message) {
        localStorage.removeItem("voxa-auth");
        showAuthentication();
        showAuthScreen("signin");
        showToast(message, "error");
    }

    // The landing page voice demo needs an account: say so before anything starts.
    document.addEventListener("click", event => {
        if (!event.target.closest?.("#startTalking") || localStorage.getItem("voxa-auth")) return;
        event.stopImmediatePropagation();
        showAuthentication();
        showAuthScreen("signin");
        showToast("Sign in with Google to try VOXA.");
    }, true);

    // One place to notice an expired sign-in or the daily limit.
    window.fetch = async (url, options) => {
        const response = await send(url, options);
        const mine = String(url).startsWith(API_URL) && !String(url).includes("/auth/");
        if (mine && response.status === 401) leave("Please sign in with Google again.");
        if (mine && response.status === 403) response.clone().json()
            .then(data => showToast(data.detail, "error")).catch(() => {});
        if (mine && response.status === 429) showToast("You have reached today's VOXA limit. Try again tomorrow.", "error");
        return response;
    };

    if (localStorage.getItem("voxa-auth")) {
        send(`${API_URL}/auth/me`).then(response => {
            if (response.status === 401) leave("Please sign in with Google to continue.");
        }).catch(() => {});
    }

})();

// Notifications stop first, while the sign-in still works.
const voxaSignOut = async () => {
    await window.voxaSyncNow?.();
    await window.voxaPushForget?.().catch(() => {});
    if (VOXA_ONLINE) await fetch(`${API_URL}/auth/logout`, { method: "POST" }).catch(() => {});
};
