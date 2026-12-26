/* Tasks page (design page 5). Starts with sample rows; saved on this device. */
(() => {

    const list = document.getElementById("taskList");
    const search = document.getElementById("taskSearch");
    const sort = document.getElementById("taskSort");

    // A day relative to today, written the way the design shows it.
    function day(offset) {
        if (offset === 0) return "Today";
        if (offset === 1) return "Tomorrow";
        const date = new Date();
        date.setDate(date.getDate() + offset);
        return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    }

    const task = (title, note, priority, offset, time, done = false) =>
        ({ title, note, priority, offset, time, done });

    // The first seven are the rows in the design; the rest complete its totals.
    const samples = [
        task("Send invoice to Chidi for website project", "Client • via WhatsApp", "", 0, "9:00 AM", true),
        task("Follow up with Mrs. Adeyemi on catering order", "Business • Call at 11:00 AM", "High", 0, "2:00 PM"),
        task("Pay electricity bill (IKEDC)", "Personal • ₦22,500 via bank transfer", "Medium", 0, "5:00 PM"),
        task("Record voice note for new blog post", "Content • “How to grow small business in Lagos”", "Low", 1, "10:00 AM"),
        task("Call Mama to confirm weekend visit", "Family • +234 803 123 4567", "High", 1, "4:00 PM"),
        task("Upload NEPA meter photo for landlord", "Home • Rent document", "Medium", 4, "12:00 PM"),
        task("Submit market research for jollof business idea", "Business Ideas • Draft due", "High", -4, "5:00 PM"),
        task("Renew shop signboard permit", "Business • Local council", "Medium", -2, "12:00 PM"),
        task("Buy data bundle for the office router", "Home • Monthly", "Low", 5, "9:00 AM"),
        ...["Confirm supplier delivery", "Update price list", "Reply to client email",
            "Book generator service", "Post weekend offer", "Review sales notes",
            "Send thank-you message"].map((title, i) =>
                task(title, "Business", "", -1 - (i % 3), "3:00 PM", true))
    ];

    // Saved with real dates, so "Today" stays correct tomorrow.
    const tasks = VoxaUI.load("voxa-tasks",
        samples.map(item => ({ ...item, due: VoxaUI.iso(item.offset) })));

    const store = () => VoxaUI.save("voxa-tasks", tasks);

    const status = item => item.done ? "completed" : item.offset < 0 ? "overdue" : "pending";
    const rank = { High: 0, Medium: 1, Low: 2, "": 3 };
    let tab = "all";

    function make(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function add(title) {
        tasks.unshift({ title, note: "Added by voice", priority: "", due: VoxaUI.iso(), time: "Any time", done: false });
        render();
        showToast("Task added.");
    }

    function menu(item) {
        const priority = level => [`${level} priority`, () => { item.priority = level; render(); }];
        VoxaUI.dialog(item.title, "Change this task.", [
            priority("High"), priority("Medium"), priority("Low"),
            ["Due tomorrow", () => { item.due = VoxaUI.iso(1); render(); }],
            ["Delete", () => { tasks.splice(tasks.indexOf(item), 1); render(); }]
        ]);
    }

    function render() {

        tasks.forEach(item => { item.offset = VoxaUI.daysFrom(item.due); });
        store();

        document.querySelectorAll('[data-view="tasks"] [data-count]').forEach(node => {
            node.textContent = tasks.filter(item => status(item) === node.dataset.count).length;
        });

        const query = search.value.trim().toLowerCase();

        const shown = tasks.filter(item =>
            (tab === "all" || status(item) === tab) &&
            `${item.title} ${item.note}`.toLowerCase().includes(query));

        // "Due date" keeps the order of the design.
        if (sort.value === "priority") shown.sort((a, b) => rank[a.priority] - rank[b.priority]);

        list.replaceChildren();

        if (!shown.length) list.append(make("p", "db-empty", "No tasks match."));

        shown.forEach(item => {

            const state = status(item);
            const row = make("div", `tk-row ${state}`);
            const box = make("input");
            const words = make("div", "tk-words");
            const tags = make("div", "tk-tags");
            const more = make("button", "tk-more", "⋯");

            box.type = "checkbox";
            box.checked = item.done;
            box.setAttribute("aria-label", `Mark "${item.title}" complete`);
            box.addEventListener("change", () => {
                item.done = box.checked;
                render();
                list.querySelector(`[data-id="${tasks.indexOf(item)}"]`)?.focus();
            });
            box.dataset.id = tasks.indexOf(item);

            words.append(make("b", "", item.title), make("small", "", item.note));

            if (item.done) tags.append(make("span", "tk-tag done", "✓ Completed"));
            else if (item.priority) tags.append(make("span", `tk-tag ${item.priority.toLowerCase()}`, `• ${item.priority}`));

            tags.append(make("span", `tk-tag when ${state}`,
                state === "overdue" ? `⚠ Overdue • ${day(item.offset)}` : `${day(item.offset)} • ${item.time}`));

            more.type = "button";
            more.title = "More options";
            more.setAttribute("aria-label", `More options for "${item.title}"`);
            more.addEventListener("click", () => menu(item));

            row.append(box, words, tags, more);
            list.append(row);

        });

    }

    document.getElementById("taskTabs").addEventListener("click", event => {
        const picked = event.target.closest("[data-tab]");
        if (!picked) return;
        tab = picked.dataset.tab;
        event.currentTarget.querySelectorAll("[data-tab]").forEach(item =>
            item.classList.toggle("on", item === picked));
        render();
    });

    document.querySelector('[data-view="tasks"] .tk-add').addEventListener("click", () =>
        VoxaUI.dictate("New task", add));

    search.addEventListener("input", render);
    sort.addEventListener("change", render);
    render();

})();
