/* Voices made by the backend (Yoruba and natural English), played by the browser. */
const VoxaSpeaker = (() => {

    const cache = new Map();    // recent replies, so replaying costs nothing
    let token = 0;
    let audio = null;
    let noted = false;

    // iPhone only plays sound that starts from a tap. The Yoruba reply arrives
    // seconds later, so unlock one audio player on the first tap and reuse it.
    let player = null;

    function unlock() {

        document.removeEventListener("click", unlock, true);

        const silence = new Uint8Array(46);
        const header = new DataView(silence.buffer);
        const word = (at, text) => [...text].forEach((c, i) => silence[at + i] = c.charCodeAt(0));

        word(0, "RIFF"); header.setUint32(4, 38, true); word(8, "WAVEfmt ");
        header.setUint32(16, 16, true); header.setUint16(20, 1, true);
        header.setUint16(22, 1, true); header.setUint32(24, 8000, true);
        header.setUint32(28, 16000, true); header.setUint16(32, 2, true);
        header.setUint16(34, 16, true); word(36, "data"); header.setUint32(40, 2, true);

        player = new Audio(URL.createObjectURL(new Blob([silence], { type: "audio/wav" })));
        player.play().catch(() => {});

        // The phone's own voice needs the same first tap.
        window.speechSynthesis?.speak(new SpeechSynthesisUtterance(""));

    }

    if (VOXA_IOS) document.addEventListener("click", unlock, true);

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

    async function fetchVoice(path, body, wait) {

        const key = path + JSON.stringify(body);

        if (cache.has(key)) return cache.get(key);

        const response = await fetch(`${API_URL}${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(wait)
        });

        if (!response.ok) throw new Error(`status ${response.status}`);

        const url = URL.createObjectURL(await response.blob());

        cache.set(key, url);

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

            const slot = VOXA_VOICES[loadStoredObject(STORAGE_KEYS.preferences).voicePitch] || "";
            const url = await fetchVoice("/speak", { text, male: slot.endsWith("-male") }, 60000);

            if (mine !== token) return;

            note("");
            audio = player || new Audio();
            audio.src = url;
            audio.playbackRate = Number(loadStoredObject(STORAGE_KEYS.preferences).voiceRate) || 1;
            audio.onended = () => finish();

            if (player) VoxaOrb.followWav(audio, url).catch(() => {});
            else await VoxaOrb.follow(audio);

            if (mine !== token) return;

            await audio.play();

        } catch (error) {

            console.error("Yoruba voice failed:", error);

            if (mine !== token) return;

            finish("The Yoruba voice is unavailable right now. The reply is shown as text.");

        }

    }

    // English and Pidgin. "fallback" uses the device voice if this one fails.
    async function natural(text, voice, fallback) {

        stop();

        const mine = token;

        isSpeaking = true;
        setVoxaState("speaking");

        const failed = error => {
            console.warn("Natural voice unavailable:", error);
            if (mine !== token) return;
            stop();
            fallback();
        };

        try {

            const url = await fetchVoice("/voice", { text, voice }, 15000);

            if (mine !== token) return;

            audio = player || new Audio();
            audio.src = url;
            audio.playbackRate = Number(loadStoredObject(STORAGE_KEYS.preferences).voiceRate) || 1;
            audio.onended = () => finish();

            // iPhone cannot read the loudness of this format, so the bars just move.
            if (player) VoxaOrb.hearing(true);
            else await VoxaOrb.follow(audio);

            if (mine !== token) return;

            await audio.play();

        } catch (error) {

            failed(error);

        }

    }

    return { speak, natural, stop };

})();
