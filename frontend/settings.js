/* Settings (design page 9) and Billing (design page 10). */
(() => {

    const view = document.querySelector('.dashboard-view[data-view="settings"]');
    const speed = document.getElementById("stSpeed");
    const sidebarEmail = document.getElementById("sidebarUserEmail");

    // Show who is really signed in.
    function account() {

        const profile = loadStoredObject(STORAGE_KEYS.profile);
        const email = String(profile.email || "");
        const google = localStorage.getItem("voxa-auth") === "google";

        document.getElementById("stPhoneChip").textContent = profile.phone || "No phone number";
        document.getElementById("stPhoneDetail").textContent = profile.phone || "Not added";
        document.getElementById("stName").textContent = profile.name || "VOXA User";
        document.getElementById("stEmail").textContent = email || "No email added";
        document.getElementById("stEmailChip").textContent = email || "No email";
        document.getElementById("stVerified").classList.toggle("hidden", !google);
        document.getElementById("stGoogle").textContent = google ? "• Connected" : "Not connected";
        document.getElementById("stGoogle").classList.toggle("on", google);
        document.getElementById("stGoogleDetail").textContent =
            google ? email : "Not connected";

    }

    new MutationObserver(account).observe(sidebarEmail, { childList: true });
    document.querySelector('.sidebar-link[data-view="settings"]').addEventListener("click", account);
    account();

    // Voice speed applies to the browser voice and to the Yoruba voice.
    function showSpeed(value) {
        speed.value = value;
        document.getElementById("stSpeedValue").textContent = `${Number(value).toFixed(1)}x`;
    }

    function saveSpeed(value) {
        currentPreferences.voiceRate = Number(value);
        saveStoredObject(STORAGE_KEYS.preferences, currentPreferences);
        showSpeed(value);
    }

    showSpeed(Number(loadStoredObject(STORAGE_KEYS.preferences).voiceRate) || 1);
    speed.addEventListener("input", () => saveSpeed(speed.value));
    document.getElementById("stDefault").addEventListener("click", () => saveSpeed(1));

    ["stPlay", "stTest"].forEach(id =>
        document.getElementById(id).addEventListener("click", () =>
            speakText("Hello, I am VOXA, the voice that works for you.")));

    // Search shows only the cards that mention the words.
    document.getElementById("stSearch").addEventListener("input", event => {
        const query = event.target.value.trim().toLowerCase();
        view.querySelectorAll("[data-find]").forEach(card =>
            card.classList.toggle("hidden", !card.textContent.toLowerCase().includes(query)));
    });

    document.getElementById("blManage").addEventListener("click", () =>
        document.getElementById("blPlans").scrollIntoView({ behavior: "smooth" }));

})();
