/* A short first-visit tour. A spotlight moves over each part with a note beside
   it. Skip or finish once and it stays away; the account menu replays it. */
(() => {

    const DONE = "voxa-tour-done";
    const app = document.getElementById("appArea");
    const home = () => app.querySelector('.dashboard-view[data-view="home"]');
    const link = view => app.querySelector(`.sidebar-link[data-view="${view}"]`);

    // On a phone the sidebar is closed, so the menu button is lit instead.
    const onScreen = node => {
        const box = node?.getBoundingClientRect();
        return Boolean(box && box.width && box.right > 0 && box.left < innerWidth);
    };
    const nav = view => onScreen(link(view)) ? link(view) : home().querySelector("[data-menu]");

    const STEPS = [
        [() => null, "Welcome to VOXA", "Here is a quick look around. It takes under a minute."],
        [() => home().querySelector(".db-talk"), "Tap and talk", "Tap here, say what you need, and VOXA answers out loud. There is nothing to type."],
        [() => home().querySelector("[data-lang-picker]"), "Your language", "Choose the language you want to speak with VOXA."],
        [() => home().querySelector(".db-quick"), "Quick actions", "Translate, brainstorm ideas, add a task or ask a question, all by voice."],
        [() => nav("reminders"), "Reminders", "Say a reminder. Turn on phone notifications there so it reaches your phone."],
        [() => nav("settings"), "Make it yours", "Pick the voice and speed you like in Settings."]
    ];

    const make = (tag, className, text) => {
        const node = document.createElement(tag);
        node.className = className;
        if (text) node.textContent = text;
        if (tag === "button") node.type = "button";
        return node;
    };

    let box, spot, card, title, words, count, back, next, step = 0;

    function place() {
        const target = STEPS[step][0]();
        const rect = target?.getBoundingClientRect();
        const gap = 8;

        box.classList.toggle("vx-tour-plain", !rect);

        if (!rect) {
            spot.style.cssText = `left:${innerWidth / 2}px;top:${innerHeight / 2}px;width:0;height:0`;
            card.style.left = `${(innerWidth - card.offsetWidth) / 2}px`;
            card.style.top = `${(innerHeight - card.offsetHeight) / 2}px`;
            return;
        }

        spot.style.cssText = `left:${rect.left - gap}px;top:${rect.top - gap}px;` +
            `width:${rect.width + gap * 2}px;height:${rect.height + gap * 2}px`;

        const width = card.offsetWidth, height = card.offsetHeight;
        const below = rect.bottom + gap + 12, above = rect.top - gap - 12 - height;
        let left = rect.left + rect.width / 2 - width / 2;
        let top = below + height <= innerHeight ? below : above;

        // Neither above nor below: sit beside it.
        if (top < 8) {
            top = rect.top + rect.height / 2 - height / 2;
            left = rect.right + gap + 12 + width <= innerWidth ? rect.right + gap + 12 : rect.left - width - gap - 12;
        }

        card.style.left = `${Math.max(8, Math.min(left, innerWidth - width - 8))}px`;
        card.style.top = `${Math.max(8, Math.min(top, innerHeight - height - 8))}px`;
    }

    function show(index) {
        step = index;
        const [find, heading, text] = STEPS[step];
        title.textContent = heading;
        words.textContent = text;
        count.textContent = `${step + 1} of ${STEPS.length}`;
        back.hidden = step === 0;
        next.textContent = step === STEPS.length - 1 ? "Finish" : "Next";
        const target = find();
        if (target?.hasAttribute("data-menu")) words.textContent = `Open this menu to find it. ${text}`;
        target?.scrollIntoView({ block: "nearest", behavior: "instant" });
        place();
        next.focus();
    }

    function end() {
        try { localStorage.setItem(DONE, "1"); } catch { /* it will show again */ }
        removeEventListener("resize", place);
        removeEventListener("scroll", place, true);
        box.close();
        box.remove();
        box = null;
        window.scrollTo(0, 0);
    }

    function start() {
        if (box) return;
        link("home").click();

        box = make("dialog", "vx-tour");
        spot = make("div", "vx-tour-spot");
        card = make("div", "vx-tour-card");
        title = make("h2", "");
        words = make("p", "");
        count = make("small", "");
        back = make("button", "", "Back");
        next = make("button", "vx-tour-next");
        const skip = make("button", "", "Skip");
        const row = make("div", "vx-tour-row");

        title.id = "vxTourTitle";
        box.setAttribute("aria-labelledby", title.id);
        row.append(count, skip, back, next);
        card.append(title, words, row);
        box.append(spot, card);
        document.body.append(box);

        skip.addEventListener("click", end);
        back.addEventListener("click", () => show(step - 1));
        next.addEventListener("click", () => step === STEPS.length - 1 ? end() : show(step + 1));
        box.addEventListener("cancel", event => { event.preventDefault(); end(); });
        addEventListener("resize", place);
        addEventListener("scroll", place, true);

        box.showModal();
        show(0);
    }

    // First visit only, once the app is on screen and nothing else is asking.
    function firstVisit() {
        let done = true;
        try { done = Boolean(localStorage.getItem(DONE)); } catch { /* no storage, no tour */ }
        if (done || app.classList.contains("hidden") || document.querySelector("dialog[open]")) return;
        start();
    }

    let timer = 0;
    const later = () => { clearTimeout(timer); timer = setTimeout(firstVisit, 1200); };

    new MutationObserver(later).observe(app, { attributes: true, attributeFilter: ["class"] });
    later();

    const replay = make("button", "", "Take the tour");
    replay.addEventListener("click", () => {
        document.getElementById("userMenu").classList.add("hidden");
        document.getElementById("userMore").setAttribute("aria-expanded", "false");
        app.querySelector(".db-close")?.click();
        start();
    });
    document.getElementById("logoutButton").before(replay);

})();
