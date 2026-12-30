/* Business Ideas page (design page 7). Ideas VOXA suggests, saved on this device. */
(() => {

    const grid = document.getElementById("ideaGrid");
    const savedList = document.getElementById("ideaSaved");
    const search = document.getElementById("ideaSearch");
    const level = document.getElementById("ideaLevel");

    // Samples saved by earlier versions are removed; suggested ideas stay.
    const oldSamples = ["Smoky Party Jollof Meal Kits", "WhatsApp Storefront for Market Sellers",
        "Natural Shea & Hibiscus Skincare Brand", "Mini Cold Storage for Farmers"];

    const ideas = VoxaUI.load("voxa-ideas", [])
        .filter(item => !oldSamples.includes(item.title));
    const store = () => VoxaUI.save("voxa-ideas", ideas);

    let category = "all";
    let savedOnly = false;

    function show(title, text) {
        VoxaUI.dialog(title, text, [["Listen", () => speakText(text)]]);
    }

    async function consult(button, request, done) {
        const label = [...button.childNodes];
        button.disabled = true;
        button.textContent = "VOXA is thinking…";
        try {
            const response = await fetch(`${API_URL}/ideas`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(request),
                signal: AbortSignal.timeout(60000)
            });
            if (!response.ok) throw new Error(`status ${response.status}`);
            done(await response.json());
        } catch {
            showToast("VOXA could not answer just now. Please try again.", "error");
        }
        button.disabled = false;
        button.replaceChildren(...label);
    }

    const plan = (button, item) => consult(button, { plan_for: item.title },
        data => show(item.title, data.plan));

    function make(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function action(text, label, onClick, className) {
        const node = make("button", className, text);
        node.type = "button";
        node.title = label;
        node.setAttribute("aria-label", label);
        if (onClick) node.addEventListener("click", onClick);
        else node.disabled = true;
        return node;
    }

    function fact(label, value) {
        const node = make("div");
        node.append(make("small", "", label), make("b", "", value));
        return node;
    }

    function card(item) {

        const node = make("article", "db-card bi-card");
        const top = make("div", "bi-top");
        const facts = make("div", "bi-facts");
        const foot = make("div", "bi-foot");
        const score = make("div", "bi-score");
        const ring = make("i", "", String(item.score));
        const index = ideas.indexOf(item);

        const bookmark = action("",
            `${item.saved ? "Remove bookmark from" : "Bookmark"} ${item.title}`, () => {
                item.saved = !item.saved;
                render();
                grid.querySelector(`[data-idea="${index}"]`)?.focus();
            }, "bi-mark");

        vxSet(bookmark, "[[star]]");
        bookmark.classList.toggle("is-saved", Boolean(item.saved));
        bookmark.dataset.idea = index;
        bookmark.setAttribute("aria-pressed", String(item.saved));

        top.append(vxSet(make("i", `rm-icon ${item.tone}`), "[[sparkles]]"),
            make("span", `tk-tag bi-label ${item.tone}`, item.label), bookmark);

        ring.style.setProperty("--score", `${item.score}%`);
        score.append(make("small", "", "Market Potential"), ring,
            make("b", "", item.score >= 90 ? "Very High" : "High"));

        if (item.score) facts.append(score, fact("Startup Cost", item.cost), fact("Time to Launch", item.time));

        item.tags.forEach(tag => foot.append(make("span", "bi-tag", tag)));
        if (item.link) {
            const view = action("View Idea", `View ${item.title}`, () => plan(view, item), "bi-view");
            vxSet(view, "View Idea [[arrow-right]]");
            foot.append(view);
        }
        foot.append(vxSet(action("", `Hear the idea: ${item.title}`,
            () => speakText(`${item.title}. ${item.text}`), "bi-hear"), "[[wave]]"));

        node.append(top, make("h2", "", item.title), make("p", "", item.text), facts, foot);

        return node;

    }

    function render() {

        const query = search.value.trim().toLowerCase();

        const shown = ideas.filter(item =>
            (category === "all" || item.cat === category) &&
            (!item.score || item.score >= Number(level.value)) &&
            (!savedOnly || item.saved) &&
            `${item.title} ${item.text} ${item.tags.join(" ")}`.toLowerCase().includes(query));

        grid.replaceChildren(...shown.map(card));

        if (!shown.length) grid.append(make("p", "db-empty", ideas.length ? "No ideas match." : "Nothing here yet. Tap Generate New Ideas."));

        store();

        const saved = ideas.filter(item => item.saved);

        savedList.replaceChildren(...saved.map(item => {
            const row = make("li");
            const words = make("span", "", item.short);
            words.append(make("small", "", item.place));
            row.append(vxSet(make("i"), "[[sparkles]]"), words,
                make("em", "bi-points", item.score ? `${item.score} Score` : "New"));
            return row;
        }));

        if (!saved.length) savedList.append(make("li", "", "No saved ideas yet."));

    }

    document.getElementById("ideaCats").addEventListener("click", event => {
        const picked = event.target.closest("[data-cat]");
        if (!picked) return;
        category = picked.dataset.cat;
        event.currentTarget.querySelectorAll("[data-cat]").forEach(item =>
            item.classList.toggle("on", item === picked));
        render();
    });

    document.getElementById("ideaSaveAll").addEventListener("click", () => {
        ideas.forEach(item => { item.saved = true; });
        render();
        showToast("All ideas bookmarked on this device.");
    });

    const page = document.querySelector('.dashboard-view[data-view="business-ideas"]');
    const generate = page.querySelector(".tk-add");

    function suggest(button, topic) {
        const picked = category;
        const kind = picked === "all" ? ""
            : page.querySelector(`[data-cat="${picked}"]`).textContent.trim();

        consult(button, { topic: topic || kind, avoid: ideas.slice(0, 40).map(item => item.title) }, data => {
            ideas.unshift(...data.ideas.map(idea => ({
                cat: picked === "all" ? "services" : picked, label: idea.tag || "VOXA idea",
                tone: "info", icon: "sparkles", title: idea.title, short: idea.title,
                place: "Suggested by VOXA", saved: false, link: true,
                text: idea.step ? `${idea.text} First step: ${idea.step}` : idea.text,
                tags: ["AI suggestion"]
            })));
            // New ideas show straight away, whatever was being searched.
            savedOnly = false;
            document.getElementById("ideaMore").classList.remove("on");
            search.value = "";
            render();
        });
    }

    // Saved ideas stay. Everything else goes.
    document.getElementById("ideaClear").addEventListener("click", () => {
        const unsaved = ideas.filter(item => !item.saved).length;
        if (!unsaved) return showToast("There are no unsaved ideas to clear.");

        VoxaUI.dialog("Clear unsaved ideas?",
            `This removes ${unsaved} idea${unsaved === 1 ? "" : "s"} you have not saved. Saved ideas stay.`,
            [["Clear", () => {
                ideas.splice(0, ideas.length, ...ideas.filter(item => item.saved));
                render();
                showToast("Unsaved ideas cleared.");
            }]]);
    });

    generate.addEventListener("click", () => suggest(generate));
    page.querySelectorAll("[data-suggest]").forEach(button => button.addEventListener("click",
        () => suggest(button, ` in ${button.dataset.suggest}`)));

    document.getElementById("ideaMore").addEventListener("click", event => {
        savedOnly = !savedOnly;
        event.currentTarget.classList.toggle("on", savedOnly);
        showToast(savedOnly ? "Showing bookmarked ideas only." : "Showing all ideas.");
        render();
    });

    document.getElementById("ideaViewAll").addEventListener("click", () =>
        VoxaUI.dialog("Your saved ideas",
            ideas.filter(item => item.saved).map(item => `• ${item.title}`).join("\n") || "No saved ideas yet."));

    const coach = document.getElementById("ideaPlan");

    coach.addEventListener("click", () => {
        const item = ideas.find(idea => idea.saved) || ideas[0];
        if (!item) return showToast("Generate an idea first.");
        plan(coach, item);
    });

    search.addEventListener("input", render);
    level.addEventListener("change", render);
    render();

})();
