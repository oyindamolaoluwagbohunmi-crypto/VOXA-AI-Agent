/* Keeps your profile, settings, tasks, reminders and ideas with your account,
   so they are the same on every browser and device. Online only. */
(() => {

    if (!VOXA_ONLINE) return;

    const KEYS = ["voxa-profile", "voxa-preferences", "voxa-tasks",
        "voxa-reminders", "voxa-ideas", "voxa-joined", "voxa-minutes"];
    const BASE = "voxa-synced";   // what this device and the server last agreed on

    let ready = false;            // nothing is sent before the server has been read
    let running = null;

    const signedIn = () => ["google", "email"].includes(localStorage.getItem("voxa-auth"));
    const base = () => VoxaUI.load(BASE, {});

    // First sync on a device that already has something: keep both.
    function merge(key, local, remote) {
        try {
            const mine = JSON.parse(local), theirs = JSON.parse(remote);

            if (key === "voxa-joined") return mine < theirs ? local : remote;

            if (Array.isArray(theirs)) {
                const name = item => String(item.id ?? `${item.title}|${item.due ?? ""}`);
                const known = new Set(theirs.map(name));
                return JSON.stringify([...theirs, ...mine.filter(item => !known.has(name(item)))]);
            }

            const filled = Object.entries(theirs).filter(([, value]) => value !== "" && value !== null);
            return JSON.stringify({ ...theirs, ...mine, ...Object.fromEntries(filled) });
        } catch {
            return remote;
        }
    }

    async function pull() {
        const response = await fetch(`${API_URL}/data`).catch(() => null);
        if (!response?.ok) return false;

        const server = (await response.json()).data;
        const agreed = base();
        let changed = false;

        KEYS.forEach(key => {
            const remote = server[key];
            const local = localStorage.getItem(key);

            if (remote === undefined) return delete agreed[key];

            let value = local;
            if (local === null || local === agreed[key]) value = remote;
            else if (agreed[key] === undefined) value = merge(key, local, remote);

            if (value !== local) {
                localStorage.setItem(key, value);
                changed = true;
            }

            agreed[key] = remote;
        });

        VoxaUI.save(BASE, agreed);
        ready = true;

        return changed;
    }

    async function push() {
        if (!ready) return;

        const agreed = base();
        const data = Object.fromEntries(KEYS
            .map(key => [key, localStorage.getItem(key)])
            .filter(([key, value]) => value !== null && value !== agreed[key]));

        if (!Object.keys(data).length) return;

        const response = await fetch(`${API_URL}/data`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data })
        }).catch(() => null);

        if (response?.ok) VoxaUI.save(BASE, { ...base(), ...data });
    }

    // One job at a time.
    function sync(read) {
        if (!signedIn() || window.voxaSyncOff) return Promise.resolve();

        if (read) window.voxaSynced = false;

        const job = async () => {
            const changed = read || !ready ? await pull() : false;
            await push();

            // The pages keep their lists in memory, so load them again.
            if (changed) return location.reload();

            if (read && ready) {
                window.voxaSynced = true;
                document.dispatchEvent(new Event("voxa:data"));
            }
        };

        running = (running || Promise.resolve()).then(job).catch(() => {});
        return running;
    }

    window.voxaSync = () => sync(true);
    window.voxaSyncNow = () => sync(false);

    setInterval(() => { if (!document.hidden) sync(false); }, 5000);
    document.addEventListener("visibilitychange", () => sync(!document.hidden));

    // On a computer, coming back to the window does not always count as
    // becoming visible, so read again on focus too.
    window.addEventListener("focus", () => sync(true));

    sync(true);

})();
