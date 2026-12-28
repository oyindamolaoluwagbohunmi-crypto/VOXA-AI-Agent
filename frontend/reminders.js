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

    // Samples saved by earlier versions are removed; your own reminders stay.
    const reminders = VoxaUI.load("voxa-reminders", []).filter(item => !item.sample);

    // Repeating reminders missed while VOXA was closed move on to today or later.
    reminders.forEach(item => {
        if (!item.repeat || item.repeat === "Never" || item.due >= VoxaUI.iso()) return;
        const next = new Date(`${item.due}T00:00`);
        const today = new Date(`${VoxaUI.iso()}T00:00`);
        while (next < today || (item.repeat === "Weekdays" && [0, 6].includes(next.getDay()))) {
            if (item.repeat === "Monthly") next.setMonth(next.getMonth() + 1);
            else if (item.repeat === "Every year") next.setFullYear(next.getFullYear() + 1);
            else next.setDate(next.getDate() + 1);
        }
        item.due = VoxaUI.iso(Math.round((next - today) / 86400000));
    });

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

        if (!list.children.length) list.append(make("p", "db-empty", reminders.length ? "No reminders match." : "Nothing here yet. Tap Create Reminder and say your first one."));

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

        // "in 2 minutes", "in an hour": count from now.
        const small = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
            eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };
        const after = text.replace(/half an hour/i, "30 minutes")
            .match(/\bin (\d+|[a-z]+) (minute|min|hour)s?\b/i);
        const amount = after && (Number(after[1]) || small[after[1].toLowerCase()]);

        if (amount) {
            const minutes = amount * (after[2].toLowerCase() === "hour" ? 60 : 1);
            // Round up to the next whole minute, so it is never early.
            const when = new Date(Math.ceil((Date.now() + minutes * 60000) / 60000) * 60000);
            const midnight = new Date(when).setHours(0, 0, 0, 0);
            day.value = VoxaUI.iso(Math.round((midnight - new Date().setHours(0, 0, 0, 0)) / 86400000));
            time.value = when.toTimeString().slice(0, 5);
            return;
        }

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

    // Home "Book Appointment": saves a reminder only. Nothing is booked.
    document.querySelector("[data-appointment]").addEventListener("click", () => VoxaUI.dialog(
        "Appointment reminder",
        "VOXA will only remind you. It does not book the appointment or contact anyone.",
        [["Continue", () => {
            document.querySelector('.sidebar-link[data-view="reminders"]').click();
            VoxaUI.dictate("Say what the appointment is", text => {
                heard(text);
                words.value = `Appointment: ${text}`;
                showToast("Now check the date and time, then add the reminder.");
            });
        }]]));

    document.getElementById("remAdd").addEventListener("click", () => {

        if (!words.value) return listen();
        if (!day.value || !time.value) return showToast("Choose a date and time.", "error");

        reminders.push({
            id: Date.now(), title: words.value, due: day.value, time: clockText(time.value), at: time.value,
            repeat: repeat.value, voice: document.getElementById("remSpeak").checked,
            icon: "🔔", tone: "accent"
        });
        const appointment = words.value.startsWith("Appointment: ");
        words.value = "";
        if (!window.voxaPushOn) window.voxaPushEnable?.();
        render();
        showToast(appointment
            ? "Reminder saved. This is not a booking, so contact them yourself."
            : "Reminder added.");

    });

    document.getElementById("remPick").addEventListener("change", event => {
        onDay = event.target.value;
        render();
    });

    const steps = { "Daily": 1, "Weekdays": 1, "Monthly": 30, "Every year": 365 };

    setInterval(() => {

        if (VoxaUI.load("voxa-notify", {}).reminders === false) return;

        const now = new Date().toTimeString().slice(0, 5);

        reminders.filter(item => !item.fired &&
            item.due === VoxaUI.iso() && item.at <= now).forEach(item => {

            VoxaUI.dialog("Reminder", item.title);
            if (!window.voxaPushOn && window.Notification?.permission === "granted") {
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
