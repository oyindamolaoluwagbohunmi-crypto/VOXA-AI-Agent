/* Continue with Google (Google Identity Services) and password show/hide.
   Online, the backend verifies Google's token before anything opens.
   The details read here are for display only. */
/* Opens the dashboard for whoever just signed in. */
function voxaEnter(user, method) {

    // A different person on this device must not see the last one's data.
    const last = localStorage.getItem("voxa-owner");
    const changed = last && last !== user.email;
    localStorage.setItem("voxa-owner", user.email);

    if (changed) {
        ["voxa-synced", "voxa-preferences", "voxa-tasks", "voxa-reminders", "voxa-ideas", "voxa-feedback",
            "voxa-minutes", "voxa-joined", "voxa-session-id"]
            .forEach(key => localStorage.removeItem(key));
        currentProfile.phone = "";
    }

    // Signing in again must not undo your own name or picture.
    const same = currentProfile.email === user.email;

    Object.assign(currentProfile, {
        name: (same && currentProfile.name) || user.name || user.email,
        email: user.email,
        picture: same && currentProfile.picture?.startsWith("data:")
            ? currentProfile.picture : user.picture || ""
    });

    saveStoredObject(STORAGE_KEYS.profile, currentProfile);
    localStorage.setItem("voxa-auth", method);
    updateProfileDisplay();

    // Reload so no page keeps the previous person's lists in memory.
    if (changed) return location.reload();

    showDashboard();
    window.voxaSync?.();

}

(() => {

    document.querySelectorAll("[data-show-password]").forEach(button => {
        button.addEventListener("click", () => {
            const input = document.getElementById(button.dataset.showPassword);
            const show = input.type === "password";
            input.type = show ? "text" : "password";
            button.textContent = show ? "Hide" : "Show";
        });
    });

    const box = document.getElementById("googleButton");
    const clientId = window.VOXA_CONFIG?.googleClientId?.trim();

    if (!clientId) {
        box.classList.add("hidden");
        document.querySelector(".au-or")?.classList.add("hidden");
        console.warn("Google sign-in is not configured.");
        return;
    }

    async function signedIn({ credential }) {

        if (VOXA_ONLINE) {
            const response = await fetch(`${API_URL}/auth/google`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ credential })
            }).catch(() => null);

            if (!response?.ok) {
                return showToast("Google sign-in did not work. Please try again.", "error");
            }
        }

        const part = credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        const bytes = Uint8Array.from(atob(part), c => c.charCodeAt(0));
        const user = JSON.parse(new TextDecoder().decode(bytes));

        voxaEnter(user, "google");

    }

    function draw() {

        box.replaceChildren();

        google.accounts.id.renderButton(box, {
            type: "standard",
            text: "continue_with",
            size: "large",
            width: Math.min(320, window.innerWidth - 80),
            theme: document.documentElement.dataset.theme === "dark" ? "filled_black" : "outline"
        });

    }

    const script = document.createElement("script");

    script.src = "https://accounts.google.com/gsi/client";

    script.onload = () => {
        google.accounts.id.initialize({ client_id: clientId, callback: signedIn });
        draw();
        new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ["data-theme"] });
    };

    script.onerror = () => {
        box.textContent = "Google sign-in is unavailable right now. Please try again.";
    };

    document.head.append(script);

})();
