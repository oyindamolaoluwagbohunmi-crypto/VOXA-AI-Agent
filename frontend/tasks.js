/* Tasks page (design page 5). Starts empty; saved on this device. */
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

    // Samples saved by earlier versions are removed; your own tasks stay.
    const oldSamples = [
        "Send invoice to Chidi for website project",
        "Follow up with Mrs. Adeyemi on catering order",
        "Pay electricity bill (IKEDC)",
        "Record voice note for new blog post",
        "Call Mama to confirm weekend visit",
        "Upload NEPA meter photo for landlord",
        "Submit market research for jollof business idea",
        "Renew shop signboard permit",
        "Buy data bundle for the office router",
        "Confirm supplier delivery",
        "Update price list",
        "Reply to client email",
        "Book generator service",
        "Post weekend offer",
        "Review sales notes",
        "Send thank-you message",
    ];

    const tasks = VoxaUI.load("voxa-tasks", [])
        .filter(item => item.note === "Added by voice" || !oldSamples.includes(item.title));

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

        if (!shown.length) list.append(make("p", "db-empty", tasks.length ? "No tasks match." : "Nothing here yet. Tap Add Task and say your first one."));

        shown.forEach(item => {

            const state = status(item);
            const row = make("div", `tk-row ${state}`);
            const box = make("input");
            const words = make("div", "tk-words");
            const tags = make("div", "tk-tags");
            const more = vxSet(make("button", "tk-more"), "[[more]]");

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

            if (item.done) tags.append(vxSet(make("span", "tk-tag done"), "[[check]] Completed"));
            else if (item.priority) tags.append(make("span", `tk-tag ${item.priority.toLowerCase()}`, `• ${item.priority}`));

            tags.append(make("span", `tk-tag when ${state}`,
                state === "overdue" ? `Overdue • ${day(item.offset)}` : `${day(item.offset)} • ${item.time}`));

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
