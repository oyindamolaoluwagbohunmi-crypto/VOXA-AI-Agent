/* Dashboard: Home extras and the Conversations page. */
(() => {

    const app = document.getElementById("appArea");
    const transcript = document.getElementById("dashboardTranscript");

    function make(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) vxSet(node, text);
        return node;
    }

    function button(text, label, action, className) {
        const node = make("button", className, text);
        node.type = "button";
        node.title = label;
        node.setAttribute("aria-label", label);
        if (action) node.addEventListener("click", action);
        else node.disabled = true;
        return node;
    }

    const clock = date => date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

    /* Greeting follows the time of day and the signed-in name. */
    const userName = app.querySelector(".topbar-user-name");

    function greet() {
        const hour = new Date().getHours();
        const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
        const first = userName.textContent.trim().split(" ")[0];
        app.querySelector("[data-greeting]").textContent =
            /^(VOXA|My)$/.test(first) ? `Good ${part}` : `Good ${part}, ${first}`;
    }

    new MutationObserver(greet).observe(userName, { childList: true });
    greet();

    app.querySelectorAll("[data-menu]").forEach(item =>
        item.addEventListener("click", openMobileSidebar));

    const more = document.getElementById("userMore");

    more.addEventListener("click", () => {
        const hidden = document.getElementById("userMenu").classList.toggle("hidden");
        more.setAttribute("aria-expanded", String(!hidden));
    });

    document.getElementById("muteVoice").addEventListener("click", event => {
        const muted = window.voxaMuted = !window.voxaMuted;
        const mute = event.currentTarget;
        const label = muted ? "Unmute VOXA's voice" : "Mute VOXA's voice";
        mute.setAttribute("aria-pressed", String(muted));
        mute.setAttribute("aria-label", label);
        mute.title = label;
        // Speaker with sound waves, or with a cross when muted.
        mute.querySelector("path").setAttribute("d", "M4 9h4l5-4v14l-5-4H4z " +
            (muted ? "M16 9l6 6 M22 9l-6 6" : "M16 9a4 4 0 0 1 0 6 M19 6a8 8 0 0 1 0 12"));
        if (muted && (isSpeaking || window.speechSynthesis?.speaking)) stopSpeech();
        showToast(muted ? "VOXA is muted." : "VOXA's voice is on.");
    });

    document.getElementById("fullStage").addEventListener("click", () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else app.querySelector(".db-center").requestFullscreen?.();
    });

    document.getElementById("askQuestion").addEventListener("click", () =>
        document.getElementById("dashboardStartTalking").click());

    // A like goes to the people who run VOXA. "Sent" only once it has arrived.
    async function like(control, reply) {
        control.disabled = true;
        try {
            const response = await fetch(`${API_URL}/feedback`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ reply: reply.slice(0, 2000) })
            });
            if (!response.ok) throw new Error(`status ${response.status}`);
            vxSet(control, "[[thumbs-up]] Sent");
            showToast("Thanks! Your feedback was sent to the VOXA team.");
        } catch {
            control.disabled = false;
            showToast("Feedback could not be sent. Please try again.", "error");
        }
    }

    /* Add time and actions to each live transcript message. */
    let startedAt = null;

    new MutationObserver(changes => {

        changes.flatMap(change => [...change.addedNodes])
            .filter(node => node.classList?.contains("transcript-message"))
            .forEach(node => {

                startedAt ??= Date.now();

                node.querySelector(".transcript-speaker")
                    .append(` · ${clock(new Date())}`);

                if (node.classList.contains("assistant-message")) {

                    const text = node.querySelector("p").textContent;
                    const row = make("div", "db-msg-actions");

                    row.append(
                        button("Copy", "Copy reply", () => navigator.clipboard.writeText(text)),
                        button("[[thumbs-up]]", "Like: send this reply to the VOXA team",
                            event => like(event.currentTarget, text)),
                        button("[[volume]]", "Play this reply again", () => {
                            if (window.voxaMuted) showToast("VOXA is muted. Tap the speaker button to unmute.");
                            else speakText(text);
                        })
                    );

                    node.append(row);

                }

                transcript.scrollTop = transcript.scrollHeight;

            });

    }).observe(transcript, { childList: true });

    setInterval(() => {
        if (!transcript.querySelector(".transcript-message")) startedAt = null;
        const seconds = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0;
        const two = n => String(n).padStart(2, "0");
        document.getElementById("liveTimer").textContent =
            `${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`;
    }, 1000);

    const readAloud = item => speakText(item.transcript.map(m =>
        `${m.role === "user" ? "You said" : "VOXA said"}: ${m.message}`).join(". "));

    function download(item) {
        const link = document.createElement("a");
        const text = item.transcript.map(m => `${m.role === "user" ? "You" : "VOXA"}: ${m.message}`).join("\n");
        link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
        link.download = `voxa-conversation-${item.date.slice(0, 10)}.txt`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }

    async function remove(item) {
        if (!confirm("Delete this conversation?")) return;
        const response = await fetch(`${API_URL}/conversations/${encodeURIComponent(item.session_id)}`,
            { method: "DELETE" }).catch(() => null);
        if (!response?.ok) return showToast("Could not delete that conversation.", "error");
        load();
    }

    const options = item => VoxaUI.dialog(title(item), "This conversation:", [
        ["Read aloud", () => readAloud(item)],
        ["Download", () => download(item)],
        ["Delete", () => remove(item)]
    ]);

    /* Conversations page: read-only, from the local backend. */
    const list = document.getElementById("convList");
    const detail = document.getElementById("convDetail");
    const search = document.getElementById("convSearch");
    const range = document.getElementById("convTime");

    let conversations = [];
    let chip = "all";
    let selected = null;
    let source = "";

    const languageNames = new Intl.DisplayNames(["en"], { type: "language" });

    function language(item) {
        const code = item.language.split("-")[0];
        if (code === "auto") return "English (auto)";
        if (code === "pcm") return "Nigerian Pidgin";
        // Saved values are usually names ("Yoruba"); only codes need translating.
        if (!/^[a-z]{2,3}$/.test(code)) return item.language;
        try { return languageNames.of(code); } catch { return item.language; }
    }

    const title = item => {
        const first = item.transcript.find(m => m.role === "user")?.message || "Conversation";
        return first.length > 48 ? `${first.slice(0, 48)}…` : first;
    };

    const day = date => date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });

    function inRange(item, value) {
        const date = new Date(item.date);
        if (value === "today") return date.toDateString() === new Date().toDateString();
        if (value === "week") return Date.now() - date < 7 * 86400000;
        return true;
    }

    function matches(item) {
        const query = search.value.trim().toLowerCase();
        const words = item.transcript.map(m => m.message).join(" ").toLowerCase();
        const name = item.language.toLowerCase();

        if (!inRange(item, range.value)) return false;
        if (chip === "english" && !(name === "auto" || name.startsWith("en"))) return false;
        if (chip === "pidgin" && !(name.includes("pidgin") || name.startsWith("pcm"))) return false;
        if (!inRange(item, chip)) return false;
        if (source && item.source !== source) return false;

        return !query || words.includes(query);
    }

    function wave() {
        const node = make("span", "db-mini-wave");
        node.title = "No audio is recorded";
        for (let i = 0; i < 24; i++) node.append(make("i"));
        return node;
    }

    function showDetail(item) {

        selected = item?.session_id;
        detail.replaceChildren();
        detail.classList.toggle("hidden", !item);

        if (!item) return;

        const date = new Date(item.date);
        const head = make("div", "db-head");
        head.append(make("h2", "", title(item)), button("[[more]]", "More options", () => options(item)));

        const info = make("p", "db-meta",
            `${language(item)} · ${item.source === "phone" ? "Phone" : "Browser"} · ${clock(date)}`);

        const meta = make("p", "db-meta",
            `${day(date)} · Duration not recorded · ${item.turn_count} turns · Transcribed`);

        const chat = make("div", "db-chat");

        item.transcript.forEach(message => {
            const bubble = make("div", message.role === "user" ? "you" : "voxa");
            bubble.append(make("small", "", message.role === "user" ? "You" : "VOXA"),
                make("p", "", message.message));
            chat.append(bubble);
        });

        const player = make("div", "db-player");
        player.append(button("[[play]]", "Read aloud", () => readAloud(item)), wave(),
            make("small", "", "Read aloud by VOXA. Audio is not recorded."));

        const actions = make("div", "db-detail-actions");
        actions.append(
            button("[[refresh]] Replay", "Read aloud again", () => readAloud(item)),
            button("[[download]] Download", "Download the transcript", () => download(item)),
            button("[[trash]] Delete", "Delete this conversation", () => remove(item), "danger")
        );

        detail.append(head, info, meta, chat, player, actions);

    }

    function render() {

        const shown = conversations.filter(matches);

        list.replaceChildren();

        document.getElementById("convCount").textContent =
            `${shown.length} conversation${shown.length === 1 ? "" : "s"}`;

        const current = shown.find(item => item.session_id === selected) || shown[0];

        if (!shown.length) {
            list.append(make("p", "db-empty", conversations.length
                ? "No conversations match your search or filter."
                : "No conversations yet. Talk to VOXA on Home and they will appear here."));
        }

        shown.forEach(item => {

            const date = new Date(item.date);
            const card = make("div", "db-item" + (item === current ? " on" : ""));
            const open = make("button", "db-open");
            const reply = item.transcript.find(m => m.role === "assistant")?.message || "";

            open.type = "button";
            open.append(
                make("b", "", title(item)),
                make("small", "", `${day(date)}, ${clock(date)} · ${language(item)}`),
                make("small", "", `${item.transcript.length} messages`),
                make("span", "", `VOXA: ${reply}`)
            );
            open.addEventListener("click", () => {
                selected = item.session_id;
                render();
                if (innerWidth < 1000) detail.scrollIntoView({ behavior: "smooth" });
            });

            card.append(button("[[play]]", "Read aloud", () => readAloud(item)), open, wave(),
                button("[[more]]", "More options", () => options(item)));
            list.append(card);

        });

        showDetail(current);

    }

    async function load() {

        list.replaceChildren(make("p", "db-empty", "Loading conversations…"));
        detail.classList.add("hidden");

        try {

            const response = await fetch(`${API_URL}/conversations`);
            if (!response.ok) throw new Error(`status ${response.status}`);

            conversations = (await response.json()).conversations;
            render();

        } catch (error) {

            console.error("Could not load conversations:", error);
            document.getElementById("convCount").textContent = "";
            list.replaceChildren(make("p", "db-empty",
                "Could not load conversations. Check that the backend is running."));

        }

    }

    app.querySelectorAll('.sidebar-link[data-view="conversations"]').forEach(item =>
        item.addEventListener("click", load));

    const filter = document.getElementById("convFilter");

    filter.addEventListener("click", () => {
        source = { "": "browser", browser: "phone", phone: "" }[source];
        filter.textContent = source ? `Filter: ${source}` : "Filter";
        render();
    });

    document.addEventListener("voxa:history", load);

    search.addEventListener("input", render);
    range.addEventListener("change", render);

    document.getElementById("convChips").addEventListener("click", event => {
        const picked = event.target.dataset.chip;
        if (!picked) return;
        chip = picked;
        event.currentTarget.querySelectorAll("button").forEach(item =>
            item.classList.toggle("on", item.dataset.chip === chip));
        render();
    });

})();
