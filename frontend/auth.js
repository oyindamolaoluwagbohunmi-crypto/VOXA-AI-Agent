/* Continue with Google (Google Identity Services) and password show/hide.
   The Google details are read in the browser for display only.
   TODO: verify the ID token on the backend before trusting it. */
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

    function signedIn({ credential }) {

        const part = credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        const bytes = Uint8Array.from(atob(part), c => c.charCodeAt(0));
        const user = JSON.parse(new TextDecoder().decode(bytes));

        Object.assign(currentProfile, {
            name: user.name || user.email,
            email: user.email,
            picture: user.picture || ""
        });

        saveStoredObject(STORAGE_KEYS.profile, currentProfile);
        localStorage.setItem("voxa-auth", "google");
        updateProfileDisplay();
        showDashboard();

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
