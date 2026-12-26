/* Reminders page (design page 6). Saved on this device; alerts while open. */
(() => {

    const list = document.getElementById("remList");
    const search = document.getElementById("remSearch");

    function date(offset) {
        const value = new Date();
        value.setDate(value.getDate() + offset);
        return value;
    }

    const short = offset => date(offset).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

    const reminder = (group, icon, tone, title, offset, time, repeat, voice) =>
        ({ group, icon, tone, title, offset, time, repeat, voice });

    const samples = [
        reminder("Today", "🛒", "accent", "Buy suya for family dinner", 0, "6:30 PM", "Never", true),
        reminder("Today", "📱", "info", "Call Mama to wish her happy birthday", 0, "7:00 PM", "Every year", true),
        reminder("Today", "🏦", "warn", "Transfer rent to landlord", 0, "8:00 PM", "Monthly", false),
        reminder("Tomorrow", "💼", "ok", "Submit proposal to Chidi at 10:00 AM", 1, "10:00 AM", "Never", true),
        reminder("Tomorrow", "🏋", "bad", "Gym session with Tunde", 1, "6:00 AM", "Weekdays", true),
        reminder("This Week", "✈", "info", "Book flight to Abuja for conference", 3, "9:00 AM", "Never"),
        reminder("This Week", "💊", "accent", "Take malaria medication after food", 4, "8:00 PM", "Daily"),
        reminder("This Week", "👥", "warn", "NEPA bill payment — Ikeja office", 6, "12:00 PM", "Never")
    ];

    // Samples never alert. Reminders you add do, while VOXA is open.
    const reminders = VoxaUI.load("voxa-reminders", samples.map((item, id) =>
        ({ ...item, id, sample: true, due: VoxaUI.iso(item.offset) })));

    const store = () => VoxaUI.save("voxa-reminders", reminders);

    const ranges = {
        "Today": () => short(0),
        "Tomorrow": () => short(1),
        "This Week": () => `${short(2)} – ${short(8)}`,
        "Later": () => "More than a week away",
        "Earlier": () => "Already past"
    };

    const groupOf = days => days < 0 ? "Earlier" : days === 0 ? "Today"
        : days === 1 ? "Tomorrow" : days <= 8 ? "This Week" : "Later";

    const clockText = time => new Date(`2000-01-01T${time}`)
        .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

    let onDay = "";

    function make(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function row(item) {

        const node = make("div", "rm-row");
        const words = make("div", "tk-words");
        const when = item.group === "Today" || item.group === "Tomorrow" ? item.group : short(item.offset);
        const voice = make("button", "db-pill", "ıılı Voice");
        const more = make("button", "tk-more", "⋯");

        words.append(make("b", "", item.title),
            make("small", "", `${when} • ${item.time} • Repeat: ${item.repeat}`));

        voice.type = "button";
        voice.setAttribute("aria-label", `Hear "${item.title}"`);
        voice.title = "Hear this reminder";
        voice.addEventListener("click", () => speakText(item.title));

        node.append(make("i", `rm-icon ${item.tone}`, item.icon), words, voice);

        const toggle = make("input", "rm-switch");

        toggle.type = "checkbox";
        toggle.checked = Boolean(item.voice);
        toggle.setAttribute("aria-label", `Voice reminder for "${item.title}"`);
        toggle.addEventListener("change", () => { item.voice = toggle.checked; render(); });

        more.type = "button";
        more.title = "More options";
        more.setAttribute("aria-label", `More options for "${item.title}"`);
        more.addEventListener("click", () => VoxaUI.dialog(item.title, "Change this reminder.", [
            ["Move to tomorrow", () => { item.due = VoxaUI.iso(1); item.fired = false; render(); }],
            ["Delete", () => { reminders.splice(reminders.indexOf(item), 1); render(); }]
        ]));

        node.append(toggle, more);

        return node;

    }

    function render() {

        const query = search.value.trim().toLowerCase();

        reminders.forEach(item => {
            item.offset = VoxaUI.daysFrom(item.due);
            item.group = groupOf(item.offset);
        });
        store();

        const counts = [reminders.length,
            reminders.filter(item => item.offset === 0).length,
            reminders.filter(item => item.offset >= 0 && item.offset <= 6).length,
            reminders.filter(item => item.voice).length];

        document.querySelectorAll(".rm-stats strong").forEach((node, i) => { node.textContent = counts[i]; });

        list.replaceChildren();

        Object.entries(ranges).forEach(([group, range]) => {

            const items = reminders.filter(item =>
                item.group === group && (!onDay || item.due === onDay) &&
                item.title.toLowerCase().includes(query));

            if (!items.length) return;

            const head = make("div", "db-head rm-group");

            head.append(make("h2", "", group),
                make("small", "", `${range()} · ${items.length} reminder${items.length === 1 ? "" : "s"}`));

            list.append(head, ...items.map(row));

        });

        if (!list.children.length) list.append(make("p", "db-empty", "No reminders match."));

        document.dispatchEvent(new Event("voxa:data"));

    }

    /* Quick Add: the words come by voice; date, time and repeat are picked. */
    const words = document.getElementById("remWords");
    const day = document.getElementById("remDay");
    const time = document.getElementById("remTime");
    const repeat = document.getElementById("remRepeat");

    day.value = VoxaUI.iso();
    time.value = "15:00";

    function heard(text) {

        words.value = text;

        // Pick up "tomorrow" and "at 3 pm" from the sentence.
        if (/\btomorrow\b/i.test(text)) day.value = VoxaUI.iso(1);

        const at = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s?m\b/i);

        if (at) {
            const hour = Number(at[1]) % 12 + (at[3].toLowerCase() === "p" ? 12 : 0);
            time.value = `${String(hour).padStart(2, "0")}:${at[2] || "00"}`;
        }

    }

    const listen = () => VoxaUI.dictate("Say your reminder", heard);

    words.addEventListener("click", listen);
    document.querySelector('[data-view="reminders"] .tk-add').addEventListener("click", listen);

    document.getElementById("remAdd").addEventListener("click", () => {

        if (!words.value) return listen();
        if (!day.value || !time.value) return showToast("Choose a date and time.", "error");

        reminders.push({
            id: Date.now(), title: words.value, due: day.value, time: clockText(time.value), at: time.value,
            repeat: repeat.value, voice: document.getElementById("remSpeak").checked,
            icon: "🔔", tone: "accent"
        });
        words.value = "";
        window.Notification?.requestPermission?.();
        render();
        showToast("Reminder added. VOXA alerts you while the app is open.");

    });

    document.getElementById("remPick").addEventListener("change", event => {
        onDay = event.target.value;
        render();
    });

    const steps = { "Daily": 1, "Weekdays": 1, "Monthly": 30, "Every year": 365 };

    setInterval(() => {

        if (VoxaUI.load("voxa-notify", {}).reminders === false) return;

        const now = new Date().toTimeString().slice(0, 5);

        reminders.filter(item => !item.sample && !item.fired &&
            item.due === VoxaUI.iso() && item.at <= now).forEach(item => {

            VoxaUI.dialog("Reminder", item.title);
            if (window.Notification?.permission === "granted") {
                try { new Notification("VOXA reminder", { body: item.title }); } catch { /* phones may refuse */ }
            }
            if (item.voice) speakText(item.title);

            if (item.repeat === "Never") item.fired = true;
            else {
                const next = new Date(`${item.due}T00:00`);
                do {
                    if (item.repeat === "Monthly") next.setMonth(next.getMonth() + 1);
                    else if (item.repeat === "Every year") next.setFullYear(next.getFullYear() + 1);
                    else next.setDate(next.getDate() + steps[item.repeat]);
                } while (item.repeat === "Weekdays" && [0, 6].includes(next.getDay()));
                item.due = VoxaUI.iso(Math.round((next - new Date(`${VoxaUI.iso()}T00:00`)) / 86400000));
            }

            render();

        });

    }, 5000);

    document.getElementById("remPlay").addEventListener("click", () =>
        speakText("This is a VOXA reminder: drink water at three p m."));

    search.addEventListener("input", render);
    render();

})();
