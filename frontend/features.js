/* Buttons shared across pages: search, bell, home cards, profile, privacy,
   switches, billing and minute counting. */
(() => {

    const $id = id => document.getElementById(id);
    const on = (id, action) => $id(id).addEventListener("click", action);
    const each = (selector, action) => document.querySelectorAll(selector).forEach(action);

    // Page search boxes that have no list logic of their own.
    each(".db-search[data-filter]", box => box.addEventListener("input", () => {
        const query = box.value.trim().toLowerCase();
        box.closest(".dashboard-view").querySelectorAll(".db-card").forEach(card =>
            card.classList.toggle("hidden", !card.textContent.toLowerCase().includes(query)));
    }));

    const tasks = () => VoxaUI.load("voxa-tasks", []);
    const reminders = () => VoxaUI.load("voxa-reminders", []);

    each("[data-bell]", bell => bell.addEventListener("click", () => {
        const lines = [
            ...upcoming().filter(r => VoxaUI.daysFrom(r.due) === 0).map(r => `Reminder: ${r.time}  ${r.title}`),
            ...tasks().filter(t => !t.done && VoxaUI.daysFrom(t.due) === 0).map(t => `Task: ${t.title}`)
        ];
        VoxaUI.dialog("Today", lines.join("\n") || "Nothing due today.");
    }));

    // Home quick actions. Everything is said aloud; nothing is typed or pasted.
    each("[data-translate]", card => card.addEventListener("click", () => VoxaUI.dictate(
        "Say what to translate, and into which language",
        text => handleUserMessage(`Translate this: ${text}`))));

    each("[data-brainstorm]", card => card.addEventListener("click", () => VoxaUI.dictate(
        "What do you want ideas about?",
        text => handleUserMessage(`Brainstorm ideas with me about: ${text}`))));

    // Opens Tasks and listens, so the new task appears in front of you.
    each("[data-add-task]", card => card.addEventListener("click", () => {
        document.querySelector('.sidebar-link[data-view="tasks"]').click();
        document.querySelector('[data-view="tasks"] .tk-add').click();
    }));

    /* Profile */
    const profileChanged = () => {
        saveStoredObject(STORAGE_KEYS.profile, currentProfile);
        updateProfileDisplay();
    };

    function editName() {
        const name = prompt("Your name", currentProfile.name || "");
        if (name?.trim()) { currentProfile.name = name.trim().slice(0, 60); profileChanged(); }
    }

    function editPhone() {
        const phone = prompt("Your phone number", currentProfile.phone || "");
        if (phone === null) return;
        currentProfile.phone = phone.replace(/[^\d+ ]/g, "").slice(0, 20);
        profileChanged();
    }

    on("stEdit", () => { editName(); editPhone(); });
    on("stPhone", editPhone);
    on("stCamera", () => $id("stFile").click());

    $id("stFile").addEventListener("change", async event => {
        const file = event.target.files[0];
        if (!file) return;
        try {
            const image = await createImageBitmap(file);
            const side = Math.min(image.width, image.height);
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 160;
            canvas.getContext("2d").drawImage(image, (image.width - side) / 2,
                (image.height - side) / 2, side, side, 0, 0, 160, 160);
            currentProfile.picture = canvas.toDataURL("image/jpeg", 0.85);
            profileChanged();
        } catch {
            showToast("That picture could not be opened.", "error");
        }
    });

    const joined = VoxaUI.load("voxa-joined", VoxaUI.iso());
    VoxaUI.save("voxa-joined", joined);
    $id("stJoined").textContent =
        new Date(`${joined}T00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" });

    /* Privacy */
    on("stClear", async () => {
        if (!confirm("Delete all your saved conversations?")) return;
        const response = await fetch(`${API_URL}/conversations`, { method: "DELETE" }).catch(() => null);
        showToast(response?.ok ? "History cleared." : "Could not clear the history.",
            response?.ok ? "success" : "error");
        if (response?.ok) document.dispatchEvent(new Event("voxa:history"));
    });

    async function leaveDevice() {
        await voxaSignOut();
        localStorage.clear();
        location.reload();
    }

    async function deleteAccount(password) {
        window.voxaSyncOff = true;

        const response = await fetch(`${API_URL}/auth/delete`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password })
        }).catch(() => null);

        if (response?.ok) return leaveDevice();

        window.voxaSyncOff = false;
        const data = await response?.json().catch(() => null);
        showToast(typeof data?.detail === "string" ? data.detail
            : "Could not delete the account. Please try again.", "error");
    }

    on("stForget", () => {
        if (!VOXA_ONLINE) {
            if (confirm("Remove your profile, tasks, reminders and settings from this device and sign out?")) leaveDevice();
            return;
        }

        const warning = "This deletes your account, saved conversations and reminders. It cannot be undone.";

        if (localStorage.getItem("voxa-auth") !== "email") {
            if (confirm(warning)) deleteAccount("");
            return;
        }

        const body = document.createElement("div");
        const text = document.createElement("p");
        const input = document.createElement("input");
        text.textContent = `${warning} Enter your password to confirm.`;
        input.type = "password";
        input.autocomplete = "current-password";
        input.placeholder = "Your password";
        input.setAttribute("aria-label", "Your password");
        body.append(text, input);

        VoxaUI.dialog("Delete account", body, [["Delete account", () => deleteAccount(input.value)]]);
    });

    on("stSignOut", () => $id("logoutButton").click());

    each("[data-privacy]", link => link.addEventListener("click", () => VoxaUI.dialog("Privacy",
        "VOXA saves voice transcripts on its server. In the app you see only your own; whoever runs the server can access the saved files. Audio is not saved. Your profile, settings, tasks, reminders and ideas are saved in this browser and with your account on VOXA's server, so your other devices show them. VOXA's administrator can see your account details and conversation transcripts to run and protect the service. Speech and replies are processed by the AI providers VOXA uses. To speak English and Pidgin replies aloud, their text is sent to Microsoft's read-aloud voice service.")));

    on("callLearn", () => VoxaUI.dialog("Calling VOXA",
        "Phone calling is coming soon. When it is ready you will dial the VOXA number from any phone and talk. Until then, use Start Talking on Home."));

    /* Voice styles change the pitch of this device's voice. */
    const voices = document.querySelectorAll("[data-pitch]");
    const pickVoice = pitch => {
        currentPreferences.voicePitch = Number(pitch);
        saveStoredObject(STORAGE_KEYS.preferences, currentPreferences);
        voices.forEach(item => item.classList.toggle("on", item.dataset.pitch === String(pitch)));
    };
    voices.forEach(item => item.addEventListener("click", () => {
        pickVoice(item.dataset.pitch);
        speakText("This is how I will sound.");
    }));
    pickVoice(loadStoredObject(STORAGE_KEYS.preferences).voicePitch || voices[0].dataset.pitch);
    // Remember a choice made by hand, so the admin's default does not replace it.
    const chose = () => localStorage.setItem("voxa-voice-chosen", "1");
    voices.forEach(item => item.addEventListener("click", chose));
    $id("stSpeed").addEventListener("change", chose);
    on("stDefault", () => pickVoice(voices[0].dataset.pitch));

    /* Language switches choose what the picker features. */
    const hidden = new Set(VoxaUI.load("voxa-hidden-languages", []));
    each("[data-lang]", toggle => {
        toggle.checked = !hidden.has(toggle.dataset.lang);
        toggle.addEventListener("change", () => {
            hidden[toggle.checked ? "delete" : "add"](toggle.dataset.lang);
            VoxaUI.save("voxa-hidden-languages", [...hidden]);
        });
    });

    const notify = VoxaUI.load("voxa-notify", {});
    each("[data-notify]", toggle => {
        toggle.checked = notify[toggle.dataset.notify] !== false;
        toggle.addEventListener("change", () => {
            notify[toggle.dataset.notify] = toggle.checked;
            VoxaUI.save("voxa-notify", notify);
        });
    });

    /* Billing: no payment provider is connected, so say so plainly. */
    each("[data-pay]", button => button.addEventListener("click", () => VoxaUI.dialog(button.dataset.pay,
        "Payments are not switched on in this test version. Nothing is charged, and the card and invoices shown are samples.")));

    /* Minutes of listening and speaking this month, on this device. */
    const month = () => VoxaUI.iso().slice(0, 7);
    let usage = VoxaUI.load("voxa-minutes", {});

    function showUsage() {
        const used = usage.month === month() ? Math.floor(usage.seconds / 60) : 0;
        $id("blUsed").textContent = used;
        $id("blBar").value = used;
        $id("blLeft").textContent = `${used} used · ${Math.max(0, 30 - used)} remaining (counted on this device)`;
        $id("homeUsed").textContent = used;
    }

    setInterval(() => {
        if (!isListening && !isSpeaking) return;
        if (usage.month !== month()) usage = { month: month(), seconds: 0 };
        usage.seconds++;
        VoxaUI.save("voxa-minutes", usage);
        showUsage();
    }, 1000);

    showUsage();

    /* Home lists show the same tasks and reminders as their pages. */
    function row(tag, text, small) {
        const node = document.createElement(tag);
        node.textContent = text;
        if (small) {
            const extra = document.createElement("small");
            extra.textContent = small;
            node.append(extra);
        }
        return node;
    }

    // Reminders still to come, soonest first. A finished one is left out;
    // a repeating one shows its next date.
    function upcoming() {
        const now = Date.now() - 60000;
        return reminders().flatMap(r => {
            const repeats = r.repeat && r.repeat !== "Never";
            if (!repeats && r.fired) return [];
            const when = new Date(`${r.due}T${r.at || "23:59"}`);
            while (repeats && when < now) {
                if (r.repeat === "Monthly") when.setMonth(when.getMonth() + 1);
                else if (r.repeat === "Every year") when.setFullYear(when.getFullYear() + 1);
                else do { when.setDate(when.getDate() + 1); }
                while (r.repeat === "Weekdays" && [0, 6].includes(when.getDay()));
            }
            if (when < now) return [];
            const midnight = new Date(when).setHours(0, 0, 0, 0);
            const days = Math.round((midnight - new Date().setHours(0, 0, 0, 0)) / 86400000);
            return [{ ...r, when, due: VoxaUI.iso(days) }];
        }).sort((a, b) => a.when - b.when);
    }

    function home() {
        $id("homeTasks").replaceChildren(...tasks()
            .filter(t => !t.done && VoxaUI.daysFrom(t.due) === 0).slice(0, 4).map(t => {
                const item = document.createElement("li");
                const box = document.createElement("input");
                box.type = "checkbox";
                box.checked = t.done;
                box.disabled = true;
                box.setAttribute("aria-label", t.title);
                item.append(box, row("span", t.title), row("time", t.time));
                return item;
            }));
        $id("homeReminders").replaceChildren(...upcoming().slice(0, 3).map(r => {
                const item = document.createElement("li");
                const day = VoxaUI.daysFrom(r.due);
                item.append(vxSet(row("i", ""), "[[bell]]"), row("span", r.title,
                    `${day === 0 ? "Today" : day === 1 ? "Tomorrow" : r.due}, ${r.time}`));
                return item;
            }));
        [["homeTasks", "No tasks for today."], ["homeReminders", "No upcoming reminders."]].forEach(([id, text]) => {
            if ($id(id).children.length) return;
            const item = document.createElement("li");
            item.className = "db-empty";
            item.textContent = text;
            $id(id).append(item);
        });
    }

    document.addEventListener("voxa:data", home);
    document.querySelector('.sidebar-link[data-view="home"]')?.addEventListener("click", home);
    home();
    setInterval(home, 30000);     // times pass while the page stays open

})();
