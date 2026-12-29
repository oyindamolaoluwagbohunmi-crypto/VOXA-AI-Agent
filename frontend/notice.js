/* Applies what the admin set: maintenance notice, languages and default voice. */
(async () => {

    if (!VOXA_ONLINE) return;

    const response = await fetch(`${API_URL}/config`).catch(() => null);
    if (!response?.ok) return;

    const config = await response.json();
    const off = config.disabled_languages || [];

    localStorage.setItem("voxa-disabled-languages", JSON.stringify(off));
    if (off.includes(localStorage.getItem("voxa-language"))) VoxaLang.choose("en-NG");

    if (config.voice && !localStorage.getItem("voxa-voice-chosen")) {
        currentPreferences.voicePitch = config.voice.pitch;
        currentPreferences.voiceRate = config.voice.rate;
        saveStoredObject(STORAGE_KEYS.preferences, currentPreferences);
    }

    if (config.maintenance?.on) {
        const banner = document.createElement("div");
        banner.className = "vx-maintenance";
        banner.setAttribute("role", "alert");
        banner.textContent = config.maintenance.message;
        document.body.prepend(banner);
    }

})();
