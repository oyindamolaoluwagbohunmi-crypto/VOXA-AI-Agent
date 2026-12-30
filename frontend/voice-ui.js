/* Language picker and voice orb, shared by all pages. */

// Phones give the microphone to one user at a time: speech recognition OR the
// waveform's level meter, not both.
const VOXA_PHONE = /Android|iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

const VOXA_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// The four voices in Settings are stored by pitch (also used by device voices).
const VOXA_VOICES = { "1.12": "en-female", "0.85": "en-male", "1.3": "ng-female", "0.7": "ng-male" };

const VoxaLang = (() => {

    const FEATURED = [
        { code: "en-NG", name: "English" },
        { code: "pcm-NG", name: "Nigerian Pidgin" },
        { code: "yo-NG", name: "Yoruba" }
    ];

    const OTHERS = ("af-ZA am-ET ar-SA az-AZ be-BY bg-BG bn-BD bs-BA ca-ES cs-CZ cy-GB da-DK de-DE el-GR ha-NG ig-NG " +
        "es-ES et-EE eu-ES fa-IR ff-SN fi-FI fil-PH fr-FR ga-IE gl-ES gu-IN he-IL hi-IN hr-HR hu-HU hy-AM " +
        "id-ID is-IS it-IT ja-JP jv-ID ka-GE kk-KZ km-KH kn-IN ko-KR ku-TR ky-KG lb-LU lg-UG ln-CD lo-LA " +
        "lt-LT lv-LV mg-MG mi-NZ mk-MK ml-IN mn-MN mr-IN ms-MY mt-MT my-MM ne-NP nl-NL no-NO ny-MW om-ET " +
        "pa-IN pl-PL ps-AF pt-BR ro-RO ru-RU rw-RW sd-PK si-LK sk-SK sl-SI sm-WS sn-ZW so-SO sq-AL sr-RS " +
        "st-ZA su-ID sv-SE sw-KE ta-IN te-IN tg-TJ th-TH ti-ET tk-TM tn-BW tr-TR uk-UA ur-PK uz-UZ vi-VN " +
        "wo-SN xh-ZA zh-CN zu-ZA").split(" ");

    const names = new Intl.DisplayNames(["en"], { type: "language" });

    const all = OTHERS
        .map(code => ({ code, name: names.of(code.split("-")[0]) }))
        .sort((a, b) => a.name.localeCompare(b.name));

    let chosen = localStorage.getItem("voxa-language") || "en-NG";
    let pidginFallback = false;

    function current() {

        const item = [...FEATURED, ...all].find(x => x.code === chosen) || FEATURED[0];

        // Pidgin has no browser voice, so a Nigerian English voice reads it.
        // Plain English gets a general voice; VOXA still listens with en-NG.
        const speech = { "pcm-NG": "en-NG", "en-NG": "en-US" }[item.code] || item.code;

        return { ...item, speech };

    }

    function notice(message, buttonText, action) {

        document.querySelectorAll("[data-lang-notice]").forEach(box => {

            box.textContent = message;
            box.classList.toggle("hidden", !message);

            if (buttonText) {

                const button = document.createElement("button");

                button.type = "button";
                button.textContent = buttonText;
                button.addEventListener("click", action);

                box.append(document.createElement("br"), button);

            }

        });

    }

    function choose(code) {

        chosen = code;
        pidginFallback = false;
        localStorage.setItem("voxa-language", code);
        notice("");
        render();

    }

    function ready() {

        if (chosen !== "pcm-NG" || pidginFallback) return true;

        notice(
            "Browsers have no Pidgin speech recognition. VOXA can listen with Nigerian English and reply in Pidgin, but it may mishear some words.",
            "Use Nigerian English listening",
            () => { pidginFallback = true; notice(""); }
        );

        return false;

    }

    function unsupported() {

        notice(
            `This browser cannot listen in ${current().name}.`,
            "Switch to English",
            () => choose("en-NG")
        );

    }

    function canSpeak() {

        const prefix = current().speech.split("-")[0];
        const voices = speechSynthesis.getVoices();

        if (!voices.length || prefix === "en" ||
            voices.some(v => v.lang.toLowerCase().startsWith(prefix))) {
            return true;
        }

        notice(`This device has no ${current().name} voice, so the reply is shown as text only.`);

        return false;

    }

    function render() {

        document.querySelectorAll("[data-lang-picker]").forEach(box => {

            box.innerHTML =
                '<button type="button" class="vx-lang-button" aria-haspopup="listbox" aria-expanded="false"></button>' +
                '<div class="vx-lang-panel hidden"><input type="search" placeholder="Search languages" aria-label="Search languages">' +
                '<div class="vx-lang-list" role="listbox"></div></div>';

            const [toggle, panel] = box.children;
            const search = panel.querySelector("input");
            const list = panel.querySelector(".vx-lang-list");

            vxSet(toggle, `Language: ${current().name} [[chevron-down]]`);

            function fill() {

                const query = search.value.trim().toLowerCase();

                list.replaceChildren();

                const off = JSON.parse(localStorage.getItem("voxa-hidden-languages") || "[]");
                const featured = FEATURED.filter(x => x.code === chosen || !off.includes(x.code));

                // Languages the admin switched off are not offered.
                const disabled = JSON.parse(localStorage.getItem("voxa-disabled-languages") || "[]");

                [["Featured", featured], ["All languages", all.concat(FEATURED.filter(x => !featured.includes(x)))]].forEach(([title, group]) => {

                    const matches = group.filter(x => !disabled.includes(x.code) && x.name.toLowerCase().includes(query));

                    if (!matches.length) return;

                    const heading = document.createElement("small");
                    heading.textContent = title;
                    list.append(heading);

                    matches.forEach(item => {

                        const option = document.createElement("button");

                        option.type = "button";
                        option.setAttribute("role", "option");
                        option.setAttribute("aria-selected", String(item.code === chosen));
                        option.textContent = item.name;
                        option.addEventListener("click", () => choose(item.code));
                        list.append(option);

                    });

                });

                if (!list.children.length) list.textContent = "No match.";

            }

            function open(show) {

                panel.classList.toggle("hidden", !show);
                toggle.setAttribute("aria-expanded", String(show));

                if (show) { search.value = ""; fill(); search.focus(); }

            }

            toggle.addEventListener("click", () => open(panel.classList.contains("hidden")));
            search.addEventListener("input", fill);
            box.onkeydown = event => { if (event.key === "Escape") open(false); };
            box.onfocusout = event => {
                if (event.relatedTarget && !box.contains(event.relatedTarget)) open(false);
            };

        });

    }

    render();

    if ("speechSynthesis" in window) speechSynthesis.getVoices();

    return {
        current,
        all: () => [...FEATURED, ...all],
        choose,
        ready,
        unsupported,
        canSpeak,
        recognitionCode: () => (chosen === "pcm-NG" ? "en-NG" : chosen),
        // English stays "auto" so VOXA can follow a language switch.
        backendValue: () => (chosen === "en-NG" ? "auto" : current().name)
    };

})();


const VoxaOrb = (() => {

    let stream = null;
    let context = null;
    let frame = 0;
    let wanted = false;
    let timer = 0;

    const bars = () => [...document.querySelectorAll(".vx-orb")]
        .map(orb => [...orb.querySelectorAll(".vx-bar")]);

    function draw(level) {

        bars().forEach(group => group.forEach((bar, index) => {
            bar.style.transform = level
                ? `scaleY(${0.35 + level(index, group.length) * 1.3})`
                : "";
        }));

    }

    function stopMic() {

        wanted = false;
        clearInterval(timer);
        cancelAnimationFrame(frame);
        stream?.getTracks().forEach(track => track.stop());
        context?.close();
        stream = context = null;
        draw();

    }

    // Move the bars with whatever sound the source carries.
    function animate(source) {

        const analyser = context.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);

        (function update() {

            analyser.getByteFrequencyData(data);

            // Low voice frequencies go in the middle bars.
            draw((i, n) => data[1 + (Math.abs(i - (n - 1) / 2) / n * 48 | 0)] / 255);

            frame = requestAnimationFrame(update);

        })();

        return analyser;

    }

    // Follow audio that VOXA plays.
    async function follow(audio) {

        stopMic();

        const output = context = new AudioContext();

        await Promise.race([output.resume(), new Promise(done => setTimeout(done, 300))]);

        // If the browser blocks audio processing, play without the moving bars.
        if (output !== context || output.state !== "running") return;

        animate(output.createMediaElementSource(audio)).connect(output.destination);

    }

    // iPhone: read the loudness from the .wav file itself, because routing
    // the sound through an AudioContext can leave it silent there.
    async function followWav(audio, url) {

        stopMic();
        wanted = true;

        const file = await (await fetch(url)).arrayBuffer();
        const rate = new DataView(file).getUint32(24, true);
        const samples = new Int16Array(file, 44, Math.floor((file.byteLength - 44) / 2));

        if (!wanted) return;

        (function update() {

            const start = Math.floor(audio.currentTime * rate);
            const part = samples.subarray(start, start + 1024);
            const loud = Math.sqrt(part.reduce((sum, x) => sum + x * x, 0) / (part.length || 1));
            const level = audio.paused ? 0 : Math.min(1, loud / 6000);

            draw((i, n) => level * (1 - Math.abs(i - (n - 1) / 2) / n));

            frame = requestAnimationFrame(update);

        })();

    }

    async function startMic() {

        stopMic();
        wanted = true;

        try {

            const media = await navigator.mediaDevices.getUserMedia({ audio: true });

            // Listening may have ended while permission was pending.
            if (!wanted) return media.getTracks().forEach(track => track.stop());

            stream = media;
            context = new AudioContext();

            animate(context.createMediaStreamSource(stream));

        } catch (error) {

            console.warn("Microphone level meter unavailable:", error);

        }

    }

    // One beat for each word VOXA speaks.
    function pulse() {

        draw((i, n) => 1 - Math.abs(i - (n - 1) / 2) / n);
        setTimeout(() => draw(), 140);

    }

    // Phones: move the bars while the recogniser says it can hear speech.
    function hearing(on) {

        clearInterval(timer);
        draw();

        if (on) {
            timer = setInterval(() => draw((i, n) =>
                Math.random() * (1 - Math.abs(i - (n - 1) / 2) / n)), 120);
        }

    }

    return { startMic, stopMic, pulse, hearing, follow, followWav };

})();
