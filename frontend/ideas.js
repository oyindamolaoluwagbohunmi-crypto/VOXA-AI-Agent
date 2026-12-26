/* Business Ideas page (design page 7). Sample data: nothing is saved. */
(() => {

    const grid = document.getElementById("ideaGrid");
    const savedList = document.getElementById("ideaSaved");
    const search = document.getElementById("ideaSearch");
    const level = document.getElementById("ideaLevel");

    const ideas = [
        {
            cat: "food", label: "Food & Drink", tone: "bad", icon: "🍲", score: 92, saved: true,
            title: "Smoky Party Jollof Meal Kits", short: "Smoky Jollof Meal Kits", place: "Food & Drink • Lagos",
            text: "Pre-portioned smoky jollof kits with spice mix and local peppers, delivered weekly to busy families in Lagos and Abuja.",
            cost: "₦150k - ₦300k", time: "2-3 weeks", tags: ["Lagos", "D2C", "Subscription"], link: true
        },
        {
            cat: "tech", label: "Tech & Digital", tone: "info", icon: "💻", score: 88, saved: true,
            title: "WhatsApp Storefront for Market Sellers", short: "WhatsApp Storefront", place: "Tech & Digital",
            text: "A simple tool that helps Alaba and Balogun traders turn WhatsApp chats into catalogues and payments.",
            cost: "₦200k - ₦500k", time: "4-6 weeks", tags: ["E-commerce", "SMB Tools", "WhatsApp"]
        },
        {
            cat: "fashion", label: "Beauty", tone: "bad", icon: "🧴", score: 85, saved: false,
            title: "Natural Shea & Hibiscus Skincare Brand", short: "Shea & Hibiscus Skincare", place: "Beauty • Lagos",
            text: "Affordable shea, hibiscus and baobab skincare made for melanin-rich skin, sold via TikTok Shop and pharmacies.",
            cost: "₦250k - ₦600k", time: "3-4 weeks", tags: ["D2C", "TikTok", "Lagos"]
        },
        {
            cat: "farming", label: "Farming & Agro", tone: "ok", icon: "🌱", score: 90, saved: true,
            title: "Mini Cold Storage for Farmers", short: "Cold Storage Hubs", place: "Farming & Agro",
            text: "Solar-powered shared cold boxes near markets to cut tomato and pepper spoilage for smallholder farmers.",
            cost: "₦800k - ₦1.5m", time: "6-8 weeks", tags: ["Solar", "B2B", "Kano"]
        }
    ];

    let category = "all";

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

        const bookmark = action(item.saved ? "★" : "☆",
            `${item.saved ? "Remove bookmark from" : "Bookmark"} ${item.title}`, () => {
                item.saved = !item.saved;
                render();
                grid.querySelector(`[data-idea="${index}"]`)?.focus();
            }, "bi-mark");

        bookmark.dataset.idea = index;
        bookmark.setAttribute("aria-pressed", String(item.saved));

        top.append(make("i", `rm-icon ${item.tone}`, item.icon),
            make("span", `tk-tag bi-label ${item.tone}`, item.label), bookmark);

        ring.style.setProperty("--score", `${item.score}%`);
        score.append(make("small", "", "Market Potential"), ring,
            make("b", "", item.score >= 90 ? "Very High" : "High"));

        facts.append(score, fact("Startup Cost", item.cost), fact("Time to Launch", item.time));

        item.tags.forEach(tag => foot.append(make("span", "bi-tag", tag)));
        if (item.link) foot.append(action("View Idea →", "Idea details are coming soon", null, "bi-view"));
        foot.append(action("ıılı", `Hear the idea: ${item.title}`,
            () => speakText(`${item.title}. ${item.text}`), "bi-hear"));

        node.append(top, make("h2", "", item.title), make("p", "", item.text), facts, foot);

        return node;

    }

    function render() {

        const query = search.value.trim().toLowerCase();

        const shown = ideas.filter(item =>
            (category === "all" || item.cat === category) &&
            item.score >= Number(level.value) &&
            `${item.title} ${item.text} ${item.tags.join(" ")}`.toLowerCase().includes(query));

        grid.replaceChildren(...shown.map(card));

        if (!shown.length) grid.append(make("p", "db-empty", "No sample ideas match."));

        const saved = ideas.filter(item => item.saved);

        savedList.replaceChildren(...saved.map(item => {
            const row = make("li");
            const words = make("span", "", item.short);
            words.append(make("small", "", item.place));
            row.append(make("i", "", item.icon), words,
                make("em", "bi-points", `${item.score} Score`));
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
        showToast("All sample ideas bookmarked until you refresh.");
    });

    search.addEventListener("input", render);
    level.addEventListener("change", render);
    render();

})();
