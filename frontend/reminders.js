/* Reminders page (design page 6). Sample data: nothing is saved or scheduled. */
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

    const reminders = [
        reminder("Today", "🛒", "accent", "Buy suya for family dinner", 0, "6:30 PM", "Never", true),
        reminder("Today", "📱", "info", "Call Mama to wish her happy birthday", 0, "7:00 PM", "Every year", true),
        reminder("Today", "🏦", "warn", "Transfer rent to landlord", 0, "8:00 PM", "Monthly", false),
        reminder("Tomorrow", "💼", "ok", "Submit proposal to Chidi at 10:00 AM", 1, "10:00 AM", "Never", true),
        reminder("Tomorrow", "🏋", "bad", "Gym session with Tunde", 1, "6:00 AM", "Weekdays", true),
        reminder("This Week", "✈", "info", "Book flight to Abuja for conference", 3, "9:00 AM", "Never"),
        reminder("This Week", "💊", "accent", "Take malaria medication after food", 4, "8:00 PM", "Daily"),
        reminder("This Week", "👥", "warn", "NEPA bill payment — Ikeja office", 6, "12:00 PM", "Never")
    ];

    const ranges = {
        "Today": () => short(0),
        "Tomorrow": () => short(1),
        "This Week": () => `${short(2)} – ${short(8)}`
    };

    function make(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function row(item) {

        const node = make("div", "rm-row");
        const words = make("div", "tk-words");
        const when = item.group === "This Week" ? short(item.offset) : item.group;
        const voice = make("button", "db-pill", "ıılı Voice");
        const more = make("button", "tk-more", "⋯");

        words.append(make("b", "", item.title),
            make("small", "", `${when} • ${item.time} • Repeat: ${item.repeat}`));

        voice.type = "button";
        voice.setAttribute("aria-label", `Hear "${item.title}"`);
        voice.title = "Hear this reminder";
        voice.addEventListener("click", () => speakText(item.title));

        node.append(make("i", `rm-icon ${item.tone}`, item.icon), words, voice);

        // The design has on/off switches for today and tomorrow only.
        if (item.voice !== undefined) {

            const toggle = make("input", "rm-switch");

            toggle.type = "checkbox";
            toggle.checked = item.voice;
            toggle.setAttribute("aria-label", `Voice reminder for "${item.title}"`);
            toggle.addEventListener("change", () => {
                item.voice = toggle.checked;
                const counter = document.getElementById("remVoice");
                counter.textContent = Number(counter.textContent) + (toggle.checked ? 1 : -1);
            });

            node.append(toggle);

        }

        more.type = "button";
        more.disabled = true;
        more.title = "More options are coming soon";
        more.setAttribute("aria-label", "More options (coming soon)");
        node.append(more);

        return node;

    }

    function render() {

        const query = search.value.trim().toLowerCase();

        list.replaceChildren();

        Object.entries(ranges).forEach(([group, range]) => {

            const items = reminders.filter(item =>
                item.group === group && item.title.toLowerCase().includes(query));

            if (!items.length) return;

            const head = make("div", "db-head rm-group");

            head.append(make("h2", "", group),
                make("small", "", `${range()} · ${items.length} reminder${items.length === 1 ? "" : "s"}`));

            list.append(head, ...items.map(row));

        });

        if (!list.children.length) list.append(make("p", "db-empty", "No reminders match."));

    }

    document.getElementById("remPlay").addEventListener("click", () =>
        speakText("This is a VOXA reminder: drink water at three p m."));

    search.addEventListener("input", render);
    render();

})();
