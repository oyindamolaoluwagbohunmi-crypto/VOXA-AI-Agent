/* Online: email and password accounts. On localhost the demo sign-in stays. */
(() => {

    if (!VOXA_ONLINE) return;

    document.querySelector(".au-demo").textContent =
        "Keep your password safe. Never share it.";

    let resetToken = "";

    async function post(path, body) {
        const response = await fetch(`${API_URL}/auth/${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        }).catch(() => null);

        const data = await response?.json().catch(() => null);

        if (!response?.ok) {
            showToast(typeof data?.detail === "string" ? data.detail
                : "That did not work. Please check your details and try again.", "error");
            return null;
        }

        return data;
    }

    const value = id => document.getElementById(id).value;

    const forms = {
        signinForm: () => ["login", { email: value("signinEmail"), password: value("signinPassword") }],
        signupForm: () => ["signup", { name: value("signupName"), email: value("signupEmail"), password: value("signupPassword") }],
        forgotForm: () => ["forgot", { email: value("forgotEmail") }],
        resetForm: () => ["reset", { token: resetToken, password: value("resetPassword") }]
    };

    async function send(form) {
        const button = form.querySelector(".au-submit");
        const [path, body] = forms[form.id]();

        button.disabled = true;
        const data = await post(path, body);
        button.disabled = false;

        if (!data) return;

        form.reset();

        if (path === "forgot") {
            showAuthScreen("signin");
            return showToast(data.message);
        }

        voxaEnter(data, "email");

        if (data.verify_sent) showToast("Check your email to confirm your address.", "info");
        if (path === "reset") showToast("Your new password is saved.");
    }

    // Runs before the demo handler in script.js and replaces it.
    document.addEventListener("submit", event => {
        if (!forms[event.target.id]) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.target.reportValidity()) send(event.target);
    }, true);

    // Opening a link from an email. The token leaves the address bar at once.
    async function openLink() {
        const [, kind, token] = location.hash.match(/^#(verify|reset)=(.+)$/) || [];

        if (!kind) return;

        history.replaceState(null, "", location.pathname + location.search);

        if (kind === "reset") {
            resetToken = token;
            return showAuthScreen("resetView");
        }

        if (await post("verify", { token })) showToast("Your email is confirmed.");
    }

    window.addEventListener("load", openLink);
    window.addEventListener("hashchange", openLink);

})();
