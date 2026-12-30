/* Phone notifications for reminders. The server sends them when VOXA is closed. */
(() => {

    const button = document.getElementById("remPush");
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    const iphone = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const installed = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

    let registration = null;
    let publicKey = "";
    let starting = null;
    let timer = 0;

    const signedIn = () => Boolean(localStorage.getItem("voxa-auth"));

    const post = (path, body) => fetch(`${API_URL}${path}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

    const current = () => registration?.pushManager.getSubscription();

    function show(on) {
        window.voxaPushOn = on;
        vxSet(button, on ? "[[check]] Phone notifications on" : "[[bell]] Turn on phone notifications");
    }

    // Gets the server's public key ready, so a tap can subscribe straight away.
    function start() {
        if (!supported || !signedIn()) return Promise.resolve();
        starting ||= (async () => {
            const response = await fetch(`${API_URL}/push/key`, { credentials: "include" });
            if (!response.ok) throw new Error("not set up");
            publicKey = (await response.json()).key;
            // One worker for both addresses, so a device is never notified twice.
            const worker = location.port === "5500" ? "sw.js" : "/app/sw.js";
            const found = await navigator.serviceWorker.register(worker);
            const starting = found.installing || found.waiting;
            if (!found.active && starting) {
                await new Promise(done => starting.addEventListener("statechange",
                    () => { if (starting.state === "activated") done(); }));
            }
            registration = found;
            await sync();
        })().catch(() => { starting = null; });
        return starting;
    }

    // Upcoming reminders, with repeating ones moved to their next time.
    function upcoming() {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const now = Date.now();

        return VoxaUI.load("voxa-reminders", []).flatMap(item => {
            if (!item.at || (item.fired && item.repeat === "Never")) return [];
            const when = new Date(`${item.due}T${item.at}`);

            while (when.getTime() <= now && item.repeat !== "Never") {
                if (item.repeat === "Monthly") when.setMonth(when.getMonth() + 1);
                else if (item.repeat === "Every year") when.setFullYear(when.getFullYear() + 1);
                else do { when.setDate(when.getDate() + 1); }
                while (item.repeat === "Weekdays" && [0, 6].includes(when.getDay()));
            }

            if (when.getTime() <= now) return [];

            return [{ id: String(item.id), title: item.title.slice(0, 200),
                at: Math.floor(when.getTime() / 1000), repeat: item.repeat, tz }];
        }).slice(0, 100);
    }

    async function sync() {
        const subscription = await current();
        const allowed = Boolean(subscription) && Notification.permission === "granted";
        if (!signedIn()) return show(false);

        // Wait until this browser has the account's latest reminders.
        if (VOXA_ONLINE && !window.voxaSynced) return show(allowed);

        // Sent even with notifications off here, so your other devices ring.
        const response = await post("/push/sync", {
            subscription: allowed ? subscription.toJSON() : null,
            reminders: upcoming(),
            muted: VoxaUI.load("voxa-notify", {}).reminders === false
        }).catch(() => null);
        show(allowed && Boolean(response?.ok));
    }

    function later() {
        clearTimeout(timer);
        timer = setTimeout(() => (registration ? sync() : start()), 800);
    }

    const keyBytes = text => Uint8Array.from(
        atob(text.replace(/-/g, "+").replace(/_/g, "/")), letter => letter.charCodeAt(0));

    async function enable() {
        if (iphone && !installed) {
            return VoxaUI.dialog("One step first on iPhone",
                "In Safari tap Share, then Add to Home Screen. Open VOXA from that new icon, sign in, and tap this button again.");
        }
        if (!supported) return showToast("This browser cannot show phone notifications.", "error");

        // The permission question has to come straight from the tap.
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
            return showToast("Notifications are blocked. Allow them in your settings.", "error");
        }

        await start();
        if (!registration) return showToast("Notifications are not set up on the server yet.", "error");

        try {
            await registration.pushManager.subscribe(
                { userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
            await sync();
        } catch {
            return showToast("Notifications could not be turned on.", "error");
        }

        showToast(window.voxaPushOn
            ? "Phone notifications are on for this device."
            : "Notifications could not be turned on.", window.voxaPushOn ? undefined : "error");
    }

    window.voxaPushEnable = enable;

    window.voxaPushForget = async () => {
        const subscription = await current();
        if (subscription) await post("/push/forget", { endpoint: subscription.endpoint }).catch(() => {});
        await subscription?.unsubscribe().catch(() => {});
        show(false);
    };

    button.addEventListener("click", enable);
    document.addEventListener("voxa:data", later);
    document.addEventListener("change", later);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) later(); });
    document.querySelector('.sidebar-link[data-view="reminders"]').addEventListener("click", () => start());

    show(false);
    start();

})();
