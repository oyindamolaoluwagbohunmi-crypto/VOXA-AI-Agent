/* Yoruba only: the backend makes the voice, the browser plays it. */
const VoxaSpeaker = (() => {

    const cache = new Map();    // recent replies, so replaying costs nothing
    let token = 0;
    let audio = null;
    let noted = false;

    function note(message) {

        if (!message && !noted) return;

        noted = Boolean(message);

        document.querySelectorAll("[data-lang-notice]").forEach(box => {
            box.textContent = message;
            box.classList.toggle("hidden", !message);
        });

    }

    function stop() {

        token++;
        note("");

        if (audio) {
            audio.pause();
            audio = null;
            VoxaOrb.stopMic();
        }

    }

    function finish(message) {

        stop();
        setReadyState();

        if (message) {
            note(message);
            showToast(message, "error");
        }

    }

    async function fetchVoice(text) {

        if (cache.has(text)) return cache.get(text);

        const response = await fetch(`${API_URL}/speak`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
            signal: AbortSignal.timeout(60000)
        });

        if (!response.ok) throw new Error(`status ${response.status}`);

        const url = URL.createObjectURL(await response.blob());

        cache.set(text, url);

        if (cache.size > 5) {
            const [oldest, oldUrl] = cache.entries().next().value;
            cache.delete(oldest);
            URL.revokeObjectURL(oldUrl);
        }

        return url;

    }

    async function speak(text) {

        stop();

        const mine = token;

        isSpeaking = true;
        setVoxaState("speaking");
        note("Preparing the Yoruba voice…");

        try {

            const url = await fetchVoice(text);

            if (mine !== token) return;

            note("");
            audio = new Audio(url);
            audio.onended = () => finish();

            await VoxaOrb.follow(audio);

            if (mine !== token) return;

            await audio.play();

        } catch (error) {

            console.error("Yoruba voice failed:", error);

            if (mine !== token) return;

            finish("The Yoruba voice is unavailable right now. The reply is shown as text.");

        }

    }

    return { speak, stop };

})();
