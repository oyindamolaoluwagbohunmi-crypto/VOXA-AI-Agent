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

    // The tags at the top, with words that point to each one.
    const KINDS = {
        food: /food|drink|meal|kitchen|snack|cater|bak(e|ing)/i,
        fashion: /fashion|beauty|cloth|apparel|wear|skin|hair|cosmetic|jewel|tailor|wardrobe|outfit|shoe/i,
        farming: /farm|agri|crop|poultry|livestock|harvest/i,
        tech: /\btech|software|\bapps?\b|digital|automat|platform/i,
        retail: /retail|commerce|\bshops?\b|market ?place/i,
        services: /service/i
    };
    const guess = words => Object.keys(KINDS).find(kind => KINDS[kind].test(words)) || "services";

    // Ideas suggested earlier were all filed under Services: file them again, once.
    ideas.forEach(item => {
        if (item.sorted || item.cat !== "services" || !item.tags.includes("AI suggestion")) return;
        item.cat = guess(`${item.label} ${item.title}`);
        item.sorted = true;
    });

    let category = "all";
    let savedOnly = false;
    let selecting = false;
    const chosen = new Set();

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

    const spoken = item => [`${item.title}. ${item.text}`,
        ...(item.research || []).map(([label, value]) => `${label}: ${value}`)].join(" ");

    // The bar for choosing which ideas to save or clear.
    function selection() {
        document.getElementById("ideaSelectBar").classList.toggle("hidden", !selecting);
        document.getElementById("ideaCount").textContent = `${chosen.size} selected`;
        document.getElementById("ideaSaveSelected").disabled = !chosen.size;
        document.getElementById("ideaClearSelected").disabled = !chosen.size;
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

        if (selecting) {
            const tick = make("input", "bi-tick");
            tick.type = "checkbox";
            tick.checked = chosen.has(item);
            tick.setAttribute("aria-label", `Select ${item.title}`);
            tick.addEventListener("change", () => {
                if (tick.checked) chosen.add(item);
                else chosen.delete(item);
                selection();
            });
            top.append(tick);
        }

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
            () => speakText(spoken(item)), "bi-hear"), "[[wave]]"));

        node.append(top, make("h2", "", item.title), make("p", "", item.text));

        if (item.research) {
            const list = make("dl", "bi-research");
            item.research.forEach(([label, value]) => list.append(make("dt", "", label), make("dd", "", value)));
            node.append(list);
        }

        node.append(facts, foot);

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

        if (!shown.length) grid.append(make("p", "db-empty", ideas.length ? "No ideas match." : "Nothing here yet. Tap Speak Your Idea."));

        store();
        selection();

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

    const choose = on => {
        selecting = on;
        chosen.clear();
        render();
    };

    document.getElementById("ideaSelect").addEventListener("click", () => {
        if (!ideas.length) return showToast("There are no ideas to select yet.");
        choose(!selecting);
    });

    document.getElementById("ideaDone").addEventListener("click", () => choose(false));

    // "All" means the ones on screen, so a filter is respected.
    document.getElementById("ideaPickAll").addEventListener("click", () => {
        grid.querySelectorAll(".bi-tick:not(:checked)").forEach(tick => tick.click());
    });

    document.getElementById("ideaSaveSelected").addEventListener("click", () => {
        chosen.forEach(item => { item.saved = true; });
        choose(false);
        showToast("Selected ideas saved.");
    });

    document.getElementById("ideaClearSelected").addEventListener("click", () => {
        const count = chosen.size;
        const saved = [...chosen].filter(item => item.saved).length;

        VoxaUI.dialog("Clear selected ideas?",
            `This removes ${count} idea${count === 1 ? "" : "s"}` +
            (saved ? `, including ${saved} you saved.` : "."),
            [["Clear", () => {
                ideas.splice(0, ideas.length, ...ideas.filter(item => !chosen.has(item)));
                choose(false);
                showToast("Selected ideas cleared.");
            }]]);
    });

    const page = document.querySelector('.dashboard-view[data-view="business-ideas"]');
    const generate = page.querySelector(".tk-add");

    function suggest(button, topic) {
        const picked = category;
        const kind = picked === "all" ? ""
            : page.querySelector(`[data-cat="${picked}"]`).textContent.trim();

        consult(button, { topic: topic || kind, avoid: ideas.slice(0, 40).map(item => item.title) }, data => {
            // The area asked for decides the tag, then the open tag, then VOXA's own.
            const fresh = data.ideas.map(idea => ({
                cat: button.dataset.kind || (picked !== "all" ? picked
                    : KINDS[idea.category] ? idea.category : guess(`${idea.tag} ${idea.title}`)),
                sorted: true, label: idea.tag || "VOXA idea",
                tone: "info", icon: "sparkles", title: idea.title, short: idea.title,
                place: "Suggested by VOXA", saved: false, link: true,
                text: idea.step ? `${idea.text} First step: ${idea.step}` : idea.text,
                tags: ["AI suggestion"]
            }));
            ideas.unshift(...fresh);
            // If another tag is open, move to the one the new ideas are under.
            if (category !== "all" && fresh.some(idea => idea.cat !== category)) {
                const tab = fresh.every(idea => idea.cat === fresh[0].cat) ? fresh[0].cat : "all";
                page.querySelector(`#ideaCats [data-cat="${tab}"]`).click();
            }
            // New ideas show straight away, whatever was being searched.
            savedOnly = false;
            document.getElementById("ideaMore").classList.remove("on");
            search.value = "";
            render();
        });
    }

    function research(idea) {
        consult(generate, { idea: idea.slice(0, 600) }, data => {
            const found = data.research;
            const item = {
                cat: found.category || "services", label: "Your idea", tone: "info", icon: "sparkles",
                title: found.title, short: found.title, place: "Your idea", saved: false, link: true,
                text: found.text, tags: ["AI estimate, not market research"],
                research: [["Possible?", found.possible],
                    ["Chance of success", [found.chance, found.why].filter(Boolean).join(". ")],
                    ["Best places", found.cities], ["Cost", found.cost],
                    ["Biggest risk", found.risk], ["First step", found.step]].filter(([, value]) => value)
            };
            ideas.unshift(item);

            // Show it straight away, whatever was filtered or searched.
            savedOnly = false;
            document.getElementById("ideaMore").classList.remove("on");
            document.querySelector('#ideaCats [data-cat="all"]').click();
            search.value = "";
            render();
            speakText(`${found.title}. Chance of success: ${found.chance}. ${found.why} First step: ${found.step}`);
        });
    }

    generate.addEventListener("click", () => VoxaUI.dictate("Say your business idea", research));
    page.querySelectorAll("[data-suggest]").forEach(button => button.addEventListener("click",
        () => suggest(button, button.dataset.suggest)));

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
