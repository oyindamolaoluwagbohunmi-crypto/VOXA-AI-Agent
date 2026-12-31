/* VOXA admin console: the 8 pages of the admin design.
   Every number comes from the server. What VOXA cannot do yet says so. */
(() => {

    const local = ["localhost", "127.0.0.1"].includes(location.hostname);
    const API = local && location.port !== "8000" ? "http://127.0.0.1:8000" : "";

    const $ = id => document.getElementById(id);
    const esc = value => String(value ?? "").replace(/[&<>"']/g,
        c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    const ICONS = {
        dashboard: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
        calls: "M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z",
        conversations: "M4 5h16v11H9l-5 4zM8 10h8",
        users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20a7 7 0 0 1 14 0M17 5a3 3 0 0 1 0 6M18 14a6 6 0 0 1 4 6",
        languages: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
        providers: "M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01",
        billing: "M3 6h18v12H3zM3 10h18",
        settings: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
        money: "M6 20V4l12 16V4M4 10h16M4 14h16",
        clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
        bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
        flag: "M5 21V4h13l-3 4 3 4H5",
        crown: "M3 18h18M4 16L3 7l5 4 4-7 4 7 5-4-1 9z",
        check: "M5 12l4 4 10-10",
        wave: "M3 12h2M7 8v8M11 4v16M15 8v8M19 11v2",
        eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
        edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
        more: "M5 12h.01M12 12h.01M19 12h.01",
        mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
        pause: "M8 5v14M16 5v14",
        play: "M7 4l13 8-13 8z",
        record: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
        transfer: "M4 8h15l-4-4M20 16H5l4 4",
        shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z",
        download: "M12 3v12M7 11l5 5 5-5M4 20h16",
        trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
        replay: "M4 12a8 8 0 1 0 3-6L4 9M4 4v5h5",
        feather: "M20 4c-8 0-13 5-13 13l-3 3M7 17h7c4-3 6-7 6-13",
        building: "M5 21V4h10v17M15 9h4v12M3 21h18M8 8h.01M11 8h.01M8 12h.01M11 12h.01M8 16h.01M11 16h.01",
        key: "M8 14a4 4 0 1 1 3.9-5H21v4h-3v3h-3v-3h-3.1A4 4 0 0 1 8 14z",
        wrench: "M14 7a5 5 0 0 0-6 6l-5 5 3 3 5-5a5 5 0 0 0 6-6l-3 3-3-3z",
        link: "M10 14l4-4M8 12l-3 3a3.5 3.5 0 0 0 5 5l3-3M16 12l3-3a3.5 3.5 0 0 0-5-5l-3 3",
        camera: "M3 8h4l2-3h6l2 3h4v11H3zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
        copy: "M9 9h11v11H9zM5 15H4V4h11v1",
        filter: "M3 5h18l-7 8v6l-4-2v-4z",
        close: "M6 6l12 12M18 6L6 18",
        expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
        calendar: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"
    };
    const icon = name => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

    const PAGES = {
        dashboard: ["Dashboard", "Admin Dashboard", "", "Search users, calls, providers…"],
        calls: ["Live Calls", "Live Calls", "Monitor, manage and control active VOXA voice calls in real time.", "Search calls, numbers, users…", "Live monitoring"],
        conversations: ["Conversations", "Conversations", "Admin: view, moderate and manage all user voice conversations.", "Search conversations, users, transcripts or IDs…"],
        users: ["Users", "Users", "Monitor, manage and configure VOXA users and access.", "Search calls, numbers, users…", "User management"],
        languages: ["Languages", "Languages", "Manage supported languages, voices and detection for VOXA voice calls.", "Search languages…", "Language settings"],
        providers: ["Providers", "Providers", "Manage voice, AI and infrastructure providers powering VOXA.", "Search providers…"],
        billing: ["Billing", "Billing", "Manage plans, subscriptions, revenue and payment history.", "Search users…"],
        settings: ["System Settings", "System Settings", "Configure providers, voices, languages and security for VOXA.", "Search settings…"]
    };

    let data = null;
    let page = "dashboard";
    const view = { conv: null, user: null, lang: "en-NG", provider: "twilio", time: "all", status: "all", chip: "all", userStatus: "all", days: 7, convQuery: "", userPage: 1, userClosed: false, chartDays: 20, rate: 1 };
    let langDraft = null;  // unsaved language page changes
    let player = { id: null, turn: 0, playing: false };
    let draft = null;     // unsaved system settings

    /* ---------- helpers ---------- */

    function toast(message, bad) {
        const box = document.createElement("div");
        box.textContent = message;
        if (bad) box.className = "bad";
        $("toastContainer").append(box);
        setTimeout(() => box.remove(), 5000);
    }

    function dialog(title, html) {
        document.querySelector(".ad-dialog")?.close();
        const box = document.createElement("dialog");
        box.className = "ad-dialog";
        box.innerHTML = `<h2>${esc(title)}</h2><div style="margin:12px 0">${html}</div><button class="ad-btn" value="close">Close</button>`;
        box.querySelector("button[value=close]").addEventListener("click", () => box.close());
        box.addEventListener("close", () => box.remove());
        document.body.append(box);
        box.showModal();
    }

    const LANGS = VoxaLang.all();
    const NATIVE = { "en-NG": "English", "pcm-NG": "Naijá", "es-ES": "Español", "hi-IN": "हिन्दी", "fr-FR": "Français",
        "pt-BR": "Português", "ar-SA": "العربية", "yo-NG": "Yorùbá", "ig-NG": "Igbo", "ha-NG": "Hausa" };
    const langName = value => !value || value === "auto" ? "English" : value;
    const langByName = name => LANGS.find(item => item.name === langName(name));
    const shortLang = name => name === "Nigerian Pidgin" ? "Pidgin" : name;

    const day = iso => String(iso || "").slice(0, 10);
    const today = () => day(data.now);
    const daysAgo = iso => Math.floor((new Date(data.now) - new Date(iso)) / 86400000);
    const date = iso => iso ? new Date(iso).toLocaleDateString("en-GB", { month: "short", day: "2-digit", year: "numeric" }) : "N/A";
    const when = iso => iso ? new Date(iso).toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "N/A";

    function ago(iso) {
        if (!iso) return "N/A";
        const s = Math.max(0, (new Date(data.now) - new Date(iso)) / 1000);
        if (s < 60) return "just now";
        if (s < 3600) return `${Math.floor(s / 60)} min ago`;
        if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
        return `${Math.floor(s / 86400)} d ago`;
    }

    const initials = name => String(name || "?").split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
    const avatar = (person, size = "") => `<span class="ad-avatar ${size}">${person?.picture
        ? `<img src="${esc(person.picture)}" alt="">` : esc(initials(person?.name))}</span>`;
    const userOf = sub => data.users.find(u => u.sub === sub);
    const nameOf = chat => userOf(chat.owner)?.name || (chat.source === "phone" ? "Phone caller" : "Unknown user");
    const title = chat => {
        const first = chat.transcript.find(m => m.role === "user")?.message || "Conversation";
        return first.length > 42 ? `${first.slice(0, 42)}…` : first;
    };
    const userId = sub => {
        let n = 0;
        for (const c of sub) n = (n * 31 + c.charCodeAt(0)) >>> 0;
        return `usr_${n.toString(36).slice(0, 6)}`;
    };

    const soon = '<span class="soon">Coming soon</span>';
    const plural = (n, word, many) => `${n} ${n === 1 ? word : many || `${word}s`}`;
    const upTime = () => {
        const up = data.health.uptime;
        return up < 3600 ? `${Math.floor(up / 60)}m` : up < 86400 ? `${Math.floor(up / 3600)}h` : `${Math.floor(up / 86400)}d`;
    };
    const overall = () => {
        const all = data.providers.map(p => providerStats(p.name));
        const ok = all.reduce((a, t) => a + t.ok, 0);
        return { ok, all: ok + all.reduce((a, t) => a + t.fail, 0), latency: ok ? Math.round(all.reduce((a, t) => a + (t.latency || 0) * t.ok, 0) / ok) : null };
    };
    const off = (label, cls = "") => `<button class="ad-btn ${cls}" disabled title="Coming soon">${label} ${soon}</button>`;
    const empty = text => `<p class="ad-empty">${text}</p>`;
    const bar = percent => `<div class="bar"><i style="width:${Math.min(100, Math.max(0, percent))}%"></i></div>`;
    const wave = seed => `<span class="wave" aria-hidden="true">${Array.from({ length: 22 }, (_, i) =>
        `<i style="height:${5 + ((seed.charCodeAt(i % seed.length) * (i + 3)) % 28)}px"></i>`).join("")}</span>`;

    function spark(values) {
        const top = Math.max(1, ...values);
        const points = values.map((v, i) => `${(i * 80 / (values.length - 1)).toFixed(1)},${(28 - v / top * 24).toFixed(1)}`);
        return `<svg class="spark" viewBox="0 0 80 30" aria-hidden="true"><polyline points="${points.join(" ")}" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;
    }

    // How many of the dates fall on each of the last n days, oldest first.
    function perDay(dates, n = 14) {
        const counts = Array(n).fill(0);
        dates.forEach(iso => { const back = daysAgo(iso); if (iso && back >= 0 && back < n) counts[n - 1 - back]++; });
        return counts;
    }

    function stat(iconName, label, value, note, series, bad) {
        return `<div class="ad-card stat ${bad ? "bad" : ""}"><div class="head"><span class="box">${icon(iconName)}</span>${label}</div>
            <strong>${value}</strong><small>${note}</small>${series ? spark(series) : ""}</div>`;
    }

    function languageCounts(days) {
        const counts = {};
        data.conversations.filter(c => !days || daysAgo(c.date) < days)
            .forEach(c => { const n = langName(c.language); counts[n] = (counts[n] || 0) + 1; });
        const total = Object.values(counts).reduce((a, b) => a + b, 0);
        return { counts, total, share: name => total ? Math.round((counts[name] || 0) * 100 / total) : 0 };
    }

    function providerStats(name) {
        const rows = data.usage.filter(r => r.provider === name);
        const ok = rows.reduce((a, r) => a + r.ok, 0);
        const fail = rows.reduce((a, r) => a + r.fail, 0);
        const ms = rows.reduce((a, r) => a + r.ms, 0);
        return { ok, fail, latency: ok ? Math.round(ms / ok) : null, success: ok + fail ? Math.round(ok * 100 / (ok + fail)) : null };
    }

    const NAMES = { gemini: "Gemini", groq: "Groq", openai: "OpenAI" };

    function providerState(p) {
        if (!p.key) return ["No key", "warn"];
        if (!p.on) return ["Switched off", "info"];
        const last = data.events.find(e => e.provider === p.name);
        if (last) return last.status === "Success" ? ["Operational", "ok"] : ["Failing", "bad"];
        return ["Ready", "ok"];
    }

    const ms = value => value === null ? "N/A" : `${value}ms`;

    function download(name, text, type) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([text], { type }));
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }

    // A leading = + - @ would be run as a formula by a spreadsheet.
    const cell = v => `"${String(v ?? "").replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
    const csv = (name, rows) => download(name, "\ufeff" + rows.map(r => r.map(cell).join(",")).join("\r\n"), "text/csv");

    const transcriptText = chat => `${title(chat)}\n${when(chat.date)} · ${nameOf(chat)} · ${langName(chat.language)}\n\n` +
        chat.transcript.map(m => `${m.role === "user" ? "User" : "VOXA"}: ${m.message}`).join("\n\n");

    let preview = null;

    // English and Pidgin samples use the same backend voices as the app.
    async function speak(text, code, deviceOnly) {
        preview?.pause();
        const chosen = draft?.voice || data.settings.voice;
        let slot = VOXA_VOICES[chosen?.pitch] || "en-female";
        if (code === "pcm-NG") slot = slot.replace("en-", "ng-");

        if (!deviceOnly && ["en-NG", "pcm-NG"].includes(code)) {
            const response = await fetch(`${API}/voice`, {
                method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ text, voice: slot })
            }).catch(() => null);
            if (response?.ok) {
                preview = new Audio(URL.createObjectURL(await response.blob()));
                preview.playbackRate = chosen?.rate || 1;
                return preview.play().catch(() => toast("Tap again to play.", true));
            }
            toast("That voice is unavailable. Using this device's voice.", true);
        }

        if (!("speechSynthesis" in window)) return toast("This browser cannot speak.", true);
        speechSynthesis.cancel();
        const speech = new SpeechSynthesisUtterance(text);
        speech.lang = code === "pcm-NG" ? "en-NG" : code || "en-NG";
        if (chosen) { speech.pitch = chosen.pitch; speech.rate = chosen.rate; }
        speechSynthesis.speak(speech);
    }

    const SAMPLES = { "yo-NG": "Báwo ni, èmi ni VOXA.", "fr-FR": "Bonjour, je suis VOXA.", "es-ES": "Hola, soy VOXA.",
        "pt-BR": "Olá, eu sou a VOXA.", "hi-IN": "नमस्ते, मैं वोक्सा हूँ।", "ar-SA": "مرحبا، أنا فوكسا.", "pcm-NG": "How far, na VOXA be this." };
    const sample = code => speak(SAMPLES[code] || "Hello, I am VOXA, the voice that works for you.", code);

    /* ---------- 1. Dashboard ---------- */

    function dashboard() {
        const users = data.users;
        const week = users.filter(u => u.joined && daysAgo(u.joined) < 7).length;
        const joined = perDay(users.map(u => u.joined));
        const chats = perDay(data.conversations.map(c => c.date));
        const callsToday = data.conversations.filter(c => c.source === "phone" && day(c.date) === today()).length;
        const lang = languageCounts(view.days);
        const main = ["English", "Nigerian Pidgin", "Yoruba", "Igbo", "Hausa"];
        const rows = [...new Set([...main, ...Object.keys(lang.counts)])]
            .sort((a, b) => lang.share(b) - lang.share(a)).slice(0, 5);
        const first = data.providers.find(p => p.on && p.key)?.name;
        const all = data.providers.reduce((t, p) => {
            const s = providerStats(p.name);
            return { ok: t.ok + s.ok, fail: t.fail + s.fail, ms: t.ms + (s.latency || 0) * s.ok };
        }, { ok: 0, fail: 0, ms: 0 });
        const success = all.ok + all.fail ? Math.round(all.ok * 100 / (all.ok + all.fail)) : null;
        const latency = all.ok ? Math.round(all.ms / all.ok) : null;
        const mb = data.health.database_bytes === null ? null : data.health.database_bytes / 1048576;
        const upText = upTime();
        const healthy = data.database && data.providers.some(p => p.on && p.key) && success !== 0;

        const meter = (label, value, percent) => `<li><div class="ad-between"><span>${label}</span><span>${value}</span></div>${bar(percent)}</li>`;

        return `<div class="ad-stack">
        <div class="stats">
            ${stat("users", "Total Users", users.length, `+${week} in the last 7 days`, joined)}
            ${stat("calls", "Calls Today", callsToday, `Phone calls ${soon}`, chats.map(() => 0))}
            ${stat("wave", "Active Calls", 0, `Live now · ${soon}`, chats.map(() => 0))}
            ${stat("money", "Revenue", "₦0", `This month · payments ${soon}`, chats.map(() => 0))}
        </div>
        <div class="dash-mid">
            <section class="ad-card"><header><h2>Provider Status</h2><a class="ad-link" href="#providers">Manage Providers ›</a></header>
                <div class="prov-mini">${data.providers.map(p => {
                    const [state, cls] = providerState(p);
                    return `<div><span class="brand">${NAMES[p.name][0]}</span><span><b>${NAMES[p.name]}</b><span class="tag ${cls}">${state}</span></span>
                        <span style="text-align:right">${ms(providerStats(p.name).latency)}${p.name === first ? '<br><span class="tag">Primary</span>' : ""}</span></div>`;
                }).join("")}
                <div><span class="brand">T</span><span><b>Twilio</b><span class="tag info">Coming soon</span></span><span class="tag">Voice</span></div></div>
            </section>
            <section class="ad-card"><header><h2>Language Usage</h2>
                <select class="ad-select" data-change="days" aria-label="Period"><option value="7" ${view.days === 7 ? "selected" : ""}>Last 7 days</option><option value="30" ${view.days === 30 ? "selected" : ""}>Last 30 days</option><option value="0" ${view.days === 0 ? "selected" : ""}>All time</option></select></header>
                ${rows.map(n => `<div class="lang-row"><span>${esc(shortLang(n))}</span>${bar(lang.share(n))}<span>${lang.share(n)}%</span></div>`).join("")}
                <p class="ad-muted">${plural(lang.total, "conversation")}</p>
            </section>
        </div>
        <div class="dash-low">
            <section class="ad-card"><header><h2>Live Calls <span class="ad-muted"><vx-i class=ico-dot aria-hidden=true></vx-i> 0 active</span></h2><a class="ad-link" href="#calls">View All ›</a></header>
                <div class="scroll"><table class="ad-table"><thead><tr><th>Caller</th><th>Language</th><th>Provider</th><th>Duration</th><th>Status</th><th>Action</th></tr></thead></table></div>
                ${empty(`No live calls. Phone calling is ${soon}`)}
            </section>
            <section class="ad-card"><header><h2>Recent Signups</h2><a class="ad-link" href="#users">View All ›</a></header>
                <ul class="list">${users.slice(0, 5).map(u => `<li><span class="who">${avatar(u, "small")}<span><b>${esc(u.name)}</b><small>Free</small></span></span>
                    <span class="ad-muted">${ago(u.joined)}</span><button class="ad-link" data-act="open-user" data-id="${esc(u.sub)}" aria-label="View ${esc(u.name)}">+</button></li>`).join("") || empty("No signups yet.")}</ul>
            </section>
            <section class="ad-card"><header><h2>System Health</h2><span class="tag ${healthy ? "ok" : "warn"}">${healthy ? "All Systems Normal" : "Needs attention"}</span></header>
                <div class="health"><div class="ring" style="--p:100%"><span>${upText}<br><small class="ad-muted">Uptime</small></span></div>
                <ul>${meter("API Response", ms(latency), latency ? 100 - latency / 80 : 0)}
                    ${meter("Voice Engine", success === null ? "N/A" : `${success}%`, success || 0)}
                    ${meter("Database", mb === null ? "N/A" : `${mb.toFixed(1)} MB of 1 GB`, mb === null ? 0 : mb / 10.24)}
                    ${meter("Storage", mb === null ? "N/A" : `${(mb / 10.24).toFixed(1)}% used`, mb === null ? 0 : mb / 10.24)}</ul></div>
                <div class="ad-row" style="margin-top:10px"><button class="ad-btn" data-act="logs">View Logs</button>${off("Restart Service")}</div>
            </section>
        </div>
        <section class="ad-card"><header><h2>User Feedback</h2><span class="ad-muted">Liked replies, newest first</span></header>
            <ul class="list">${(data.feedback || []).map(f => `<li style="display:block;overflow-wrap:anywhere"><div class="ad-between"><b>${esc(f.name || f.email || "Visitor")}</b><span class="ad-muted">${ago(f.at)}</span></div>
                <small class="ad-muted">${esc(f.email)}</small><p style="margin:4px 0">${esc(f.reply)}</p></li>`).join("") || `<li class="ad-muted">No feedback yet. It appears here when someone taps the thumbs-up under a reply.</li>`}</ul></section>
        </div>`;
    }

    /* ---------- 2. Live Calls ---------- */

    function calls() {
        const round = (glyph, label, cls = "") => `<button class="${cls}" disabled title="Coming soon"><span>${glyph}</span>${label}</button>`;
        const chip = (glyph, label, value) => `<div>${icon(glyph)}<small>${label}</small><b>${value}</b></div>`;
        const action = (glyph, label, cls = "") => `<button class="ad-btn ${cls}" disabled title="Coming soon">${icon(glyph)} ${label}</button>`;
        const latency = overall().latency;
        const connected = data.keys.twilio_sid && data.keys.twilio_token;

        return `<div class="calls">
        <section class="ad-card"><header><h2><vx-i class=ico-dot aria-hidden=true></vx-i> Active Calls <span class="tag">00</span></h2><span class="ad-muted">View All ›</span></header>
            ${empty("No active calls.<br>Calls will appear here when phone calling is ready.")}<p class="ad-muted">Load more calls ›</p></section>
        <div class="ad-stack">
            <div class="orb"><div class="ball" aria-hidden="true">${Array.from({ length: 58 }, (_, i) => `<i style="height:${3 + Math.round((1 - Math.abs(i - 28.5) / 29) * (6 + (i * 13) % 34))}px"></i>`).join("")}</div>
                <h2>0 Active Calls</h2><span class="soon">Phone calling coming soon</span>
                <div class="chips">${chip("clock", "Avg. Duration", "N/A")}${chip("languages", "Languages", "0")}${chip("providers", "Providers", "Twilio")}${chip("check", "Success Rate", "N/A")}</div></div>
            <div class="round">${round(icon("mic"), "Mute")}${round(icon("pause"), "Hold")}${round(icon("calls"), "End Call", "end")}${round(icon("record"), "Record")}<button disabled><span>00:00</span>Call duration</button></div>
            <section class="ad-card"><header><h2><vx-i class=ico-dot aria-hidden=true></vx-i> Live Transcript</h2><span class="ad-muted">Voice call only</span></header>
                ${empty("The transcript of a selected call will show here.")}
                <div class="ad-between ad-muted"><span>Voice agent: no typing needed</span><span>Listening by voice</span></div></section>
        </div>
        <div class="ad-stack">
            <section class="ad-card"><h2>Call Actions</h2><p class="ad-muted">No call selected · ${soon}</p>
                <div class="actions" style="margin-top:9px">${action("eye", "Monitor", "primary wide")}${action("pause", "Interrupt")}${action("calls", "End Call", "danger")}
                ${action("transfer", "Transfer")}${action("flag", "Flag")}${action("shield", "Block Number", "danger wide")}</div></section>
            <section class="ad-card"><h2>System Status</h2>
                <div class="set-row"><span class="brand">T</span><span><b>Twilio</b><small>Voice API</small></span><span class="tag ${connected ? "info" : "warn"}">${connected ? "Keys set" : "Not connected"}</span></div>
                <div class="set-row"><span class="brand">R</span><span><b>Public URL</b><small>${esc(location.origin)}</small></span><span class="ad-row"><button class="ad-icon" data-act="copy" data-id="${esc(location.origin)}" aria-label="Copy public URL">${icon("copy")}</button><span class="tag ok">Live</span></span></div>
                <div class="ad-between ad-muted" style="margin-top:8px"><span>Uptime ${upTime()}</span><span>AI latency ${ms(latency)}</span></div>
                <p class="ad-muted" style="margin-top:8px">Hosted on Render, so ngrok is not used.</p></section>
            <section class="ad-card"><h2>Call Details</h2><dl class="kv" style="margin-top:9px">${["Caller", "Language", "Provider", "Call SID", "Started", "Region", "Agent"]
                .map(k => `<dt>${k}</dt><dd>N/A</dd>`).join("")}</dl></section>
        </div></div>`;
    }

    /* ---------- 3. Conversations ---------- */

    function filteredChats() {
        const queries = [$("search").value, view.convQuery].map(q => q.trim().toLowerCase()).filter(Boolean);
        return data.conversations.filter(c =>
            (view.time === "all" || daysAgo(c.date) < Number(view.time)) &&
            (view.status === "all" || c.flagged === (view.status === "flagged")) &&
            (view.chip === "all" || langName(c.language) === view.chip) &&
            queries.every(query => [c.session_id, nameOf(c), userOf(c.owner)?.email, ...c.transcript.map(m => m.message)]
                .join(" ").toLowerCase().includes(query)));
    }

    function conversations() {
        const chats = filteredChats();
        const chat = chats.find(c => c.session_id === view.conv) || chats[0];
        view.conv = chat?.session_id || null;
        const option = (value, label, current) => `<option value="${value}" ${value === current ? "selected" : ""}>${label}</option>`;

        return `<div class="ad-row" style="justify-content:flex-end;margin-bottom:10px">
            <button class="ad-btn" data-act="export-json">Export</button><button class="ad-btn primary" data-act="export-csv">Export CSV</button></div>
        <div class="convs"><div class="ad-stack">
            <label class="ad-search wide"><span aria-hidden="true"><vx-i class=ico-search aria-hidden=true></vx-i></span><input id="convSearch" type="search" placeholder="Search conversations, users, transcripts or IDs…" value="${esc(view.convQuery)}" aria-label="Search conversations"></label>
            <div class="filters"><button class="pill" data-act="clear-filters">${icon("filter")} Filter</button>
                <select data-change="time" aria-label="Time">${option("all", "All time", view.time)}${option("1", "Last 24 hours", view.time)}${option("7", "Last 7 days", view.time)}${option("30", "Last 30 days", view.time)}</select>
                <select aria-label="Plan"><option>All Plans</option><option disabled>Pro (coming soon)</option></select>
                <select data-change="status" aria-label="Status">${option("all", "All Status", view.status)}${option("flagged", "Flagged", view.status)}${option("clear", "Not flagged", view.status)}</select></div>
            <div class="filters">${["all", "English", "Nigerian Pidgin", "Yoruba", "Igbo", "Hausa"].map(n =>
                `<button class="pill ${view.chip === n ? "on" : ""}" data-act="chip" data-id="${n}">${n === "all" ? "All" : shortLang(n)}</button>`).join("")}
                <span class="ad-muted" style="margin-left:auto;align-self:center">${plural(chats.length, "conversation")}</span></div>
            ${chats.slice(0, 60).map(c => `<div class="ad-card conv ${c === chat ? "on" : ""}" data-act="pick-conv" data-id="${esc(c.session_id)}" role="button" tabindex="0">
                <span class="play" aria-hidden="true">${icon("play")}</span><span class="body"><b>${esc(title(c))}</b>
                <span class="ad-muted">${when(c.date)} · <span class="tag">${esc(shortLang(langName(c.language)))}</span> · ${plural(c.transcript.length, "message")} ${c.flagged ? '<span class="tag warn"><vx-i class=ico-flag aria-hidden=true></vx-i> Flagged</span>' : ""}</span>
                <span>${esc(nameOf(c))} <span class="ad-muted">· ${esc(userOf(c.owner)?.email || "")}</span></span>
                <span class="ad-muted">VOXA: ${esc(c.transcript.find(m => m.role !== "user")?.message || "")}</span></span>
                <span class="end"><button class="ad-icon" data-act="conv-menu" data-id="${esc(c.session_id)}" aria-label="Conversation actions">${icon("more")}</button>${wave(c.session_id)}</span></div>`).join("") || `<div class="ad-card">${empty("No conversations match.")}</div>`}
        </div>${chat ? conversationDetail(chat) : `<div class="ad-card">${empty("Select a conversation.")}</div>`}</div>`;
    }

    function conversationDetail(chat) {
        const person = userOf(chat.owner);
        const id = esc(chat.session_id);
        const button = (act, label, glyph, cls = "") => `<button class="ad-btn block ${cls}" data-act="${act}" data-id="${id}">${icon(glyph)} ${label}</button>`;
        const at = player.id === chat.session_id ? player : { turn: 0, playing: false };
        const who = m => m.role === "user" ? avatar(person, "small") : `<span class="ad-avatar small">${icon("wave")}</span>`;

        return `<section class="ad-card"><header><div><h2>${esc(title(chat))}</h2>
            <p class="ad-muted"><span class="tag">${esc(langName(chat.language))}</span> · ${when(chat.date)}</p></div>
            <button class="ad-icon" data-act="conv-menu" data-id="${id}" aria-label="Conversation actions">${icon("more")}</button></header>
            <p class="meta ad-muted"><span>${icon("calendar")} ${date(chat.date)}</span><span>${icon("clock")} Duration N/A</span><span>${icon("conversations")} ${plural(chat.turn_count, "turn")}</span><span>${icon("wave")} Transcribed</span>
                <span>${icon("flag")} ${chat.flagged ? '<span class="tag warn">Flagged</span>' : "Not flagged"}</span></p>
            <div class="detail"><div class="ad-stack">
                <div class="bubbles">${chat.transcript.map(m => `<div class="turn ${m.role === "user" ? "user" : ""}">${who(m)}<div class="bubble ${m.role === "user" ? "user" : ""}"><small>${m.role === "user" ? esc(nameOf(chat)) : "VOXA"}</small>${esc(m.message)}</div></div>`).join("")}</div>
                <div class="player"><button class="round-play" data-act="play" data-id="${id}" aria-label="${at.playing ? "Pause" : "Play"}">${icon(at.playing ? "pause" : "play")}</button>
                    <span class="ad-muted" id="playAt">${at.turn} / ${chat.transcript.length}</span><div class="bar" id="playBar"><i style="width:${at.turn * 100 / chat.transcript.length}%"></i></div>${wave(chat.session_id)}
                    <button class="ad-icon" data-act="rate" aria-label="Playback speed">${view.rate}x</button><button class="ad-icon" data-act="expand" data-id="${id}" aria-label="Full transcript">${icon("expand")}</button></div>
                <div class="three">${button("replay", "Replay", "replay")}${button("export-one", "Download", "download")}${button("delete-conv", "Delete", "trash", "danger")}</div>
                <p class="ad-muted">Playback reads the transcript in this device's voice. Call audio is not saved.</p>
            </div>
            <div class="ad-stack">
                <div class="side-card" style="align-items:center;text-align:center"><h3>User Profile</h3>${avatar(person, "big")}<b>${esc(nameOf(chat))}</b><span class="ad-muted">${esc(person?.email || "")}</span>
                    <span class="tag">Free Plan</span>${person ? `<dl class="kv" style="width:100%;text-align:left">
                    <dt>User ID</dt><dd>${userId(person.sub)}</dd><dt>Joined</dt><dd>${date(person.joined)}</dd><dt>Country</dt><dd>N/A</dd>
                    <dt>Total Conversations</dt><dd>${person.chats}</dd><dt>Total Minutes</dt><dd>${person.minutes} / 30 min</dd><dt>Last active</dt><dd>${ago(person.last_seen)}</dd></dl>
                    <div style="width:100%">${bar(person.minutes / .3)}<small class="ad-muted">${Math.max(0, 30 - person.minutes)} min left this month</small></div>` : ""}</div>
                <div class="side-card"><h3>Manage User</h3>${off(`${icon("crown")} Change Plan`, "block")}
                    ${person?.method === "password" ? `<button class="ad-btn block" data-act="reset" data-id="${esc(person.sub)}">${icon("key")} Reset Password</button>` : `<button class="ad-btn block" disabled>${icon("key")} Signs in with Google</button>`}
                    ${button(chat.flagged ? "unflag-conv" : "flag-conv", chat.flagged ? "Remove Flag" : "Flag Conversation", "flag", "warn")}
                    ${person && !person.owner ? `<button class="ad-btn block danger" data-act="${person.suspended ? "activate" : "suspend"}" data-id="${esc(person.sub)}">${icon("shield")} ${person.suspended ? "Unban User" : "Ban User"}</button>` : ""}</div>
                <div class="side-card"><h3>Actions</h3>${button("export-one", "Export Transcript", "download")}<button class="ad-btn block" disabled>${icon("wave")} Download Audio (not saved)</button></div>
            </div></div></section>`;
    }

    // Reads the transcript one message at a time so the player can show where it is.
    function playFrom(chat, turn) {
        speechSynthesis.cancel();
        const message = chat.transcript[turn];
        const code = langByName(chat.language)?.code || "en-NG";
        if (!message) { player = { id: chat.session_id, turn: 0, playing: false }; return render(); }

        const speech = new SpeechSynthesisUtterance(message.message);
        speech.lang = code === "pcm-NG" ? "en-NG" : code;
        speech.rate = view.rate;
        const mine = player = { id: chat.session_id, turn: turn + 1, playing: true, speech };
        speech.onend = () => { if (player === mine && mine.playing) playFrom(chat, turn + 1); };
        speechSynthesis.speak(speech);
        render();
    }

    function stopPlayer() {
        player.playing = false;
        if ("speechSynthesis" in window) speechSynthesis.cancel();
    }

    /* ---------- 4. Users ---------- */

    function filteredUsers() {
        const query = $("search").value.trim().toLowerCase();
        const local = ($("userSearch")?.value || view.userQuery || "").trim().toLowerCase();
        const status = u => u.suspended ? "suspended" : u.flagged ? "flagged" : "active";
        return data.users.filter(u => (view.userStatus === "all" || status(u) === view.userStatus) &&
            [query, local].every(q => !q || `${u.name} ${u.email} ${userId(u.sub)}`.toLowerCase().includes(q)));
    }

    const statusTag = u => u.suspended ? '<span class="tag bad">Suspended</span>' : u.flagged ? '<span class="tag warn">Flagged</span>' : '<span class="tag ok">Active</span>';

    function userRows(list) {
        return list.map(u => `<tr data-act="pick-user" data-id="${esc(u.sub)}" class="${u.sub === view.user ? "on" : ""}">
            <td><span class="who">${avatar(u)}<span><b>${esc(u.name)}</b><small>${esc(u.email)}<br>${userId(u.sub)}</small></span></span></td>
            <td><span class="tag">Free</span></td><td>${esc(shortLang(langName(u.language)))}</td><td>0</td>
            <td>${u.minutes} / 30 min${bar(u.minutes / .3)}</td><td>${statusTag(u)}</td><td>${date(u.joined)}</td>
            <td style="white-space:nowrap"><button class="ad-icon" data-act="pick-user" data-id="${esc(u.sub)}" aria-label="View">${icon("eye")}</button><button class="ad-icon" disabled aria-label="Edit, coming soon">${icon("edit")}</button><button class="ad-icon" data-act="user-menu" data-id="${esc(u.sub)}" aria-label="More actions">${icon("more")}</button></td></tr>`).join("");
    }

    const PER_PAGE = 7;
    function userFoot(list) {
        const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
        const from = list.length ? (view.userPage - 1) * PER_PAGE + 1 : 0;
        const numbers = [...new Set([1, view.userPage - 1, view.userPage, view.userPage + 1, pages])].filter(n => n >= 1 && n <= pages);
        const go = (n, label, on) => `<button class="pill ${on ? "on" : ""}" data-act="user-page" data-id="${n}" ${n < 1 || n > pages ? "disabled" : ""}>${label}</button>`;
        return `<span class="ad-muted">Showing ${from} to ${Math.min(list.length, view.userPage * PER_PAGE)} of ${plural(list.length, "user")}</span>
            <span class="ad-row">${go(view.userPage - 1, "‹")}${numbers.map(n => go(n, n, n === view.userPage)).join("")}${go(view.userPage + 1, "›")}</span>`;
    }
    function userSlice(list) {
        view.userPage = Math.min(view.userPage, Math.max(1, Math.ceil(list.length / PER_PAGE)));
        return list.slice((view.userPage - 1) * PER_PAGE, view.userPage * PER_PAGE);
    }

    function users() {
        const list = filteredUsers();
        const shown = userSlice(list);
        const person = data.users.find(u => u.sub === view.user) || shown[0];
        view.user = person?.sub || null;
        const active = data.users.filter(u => u.last_seen && day(u.last_seen) === today()).length;
        const flagged = data.users.filter(u => u.flagged || u.suspended).length;
        const recent = person ? data.conversations.filter(c => c.owner === person.sub).slice(0, 3) : [];

        return `<div class="ad-row" style="justify-content:flex-end;margin-bottom:10px"><button class="ad-btn" data-act="export-users">Export</button>${off("+ Add User", "primary")}</div>
        <div class="users ${view.userClosed ? "closed" : ""}"><div class="ad-stack">
            <div class="stats">${stat("users", "Total Users", data.users.length, "All accounts")}${stat("clock", "Active Today", active, "Opened VOXA today")}
                ${stat("crown", "Pro Users", 0, `Plans ${soon}`)}${stat("flag", "Flagged Users", flagged, "Flagged or suspended", null, true)}</div>
            <section class="ad-card"><header><label class="ad-search"><span aria-hidden="true"><vx-i class=ico-search aria-hidden=true></vx-i></span><input id="userSearch" type="search" placeholder="Search users by name, email or ID…" value="${esc(view.userQuery || "")}" aria-label="Search users"></label>
                <div class="filters"><select aria-label="Plan"><option>All Plans</option></select><select data-change="userStatus" aria-label="Status">${["all", "active", "flagged", "suspended"].map(s =>
                    `<option value="${s}" ${view.userStatus === s ? "selected" : ""}>${s === "all" ? "All Status" : s[0].toUpperCase() + s.slice(1)}</option>`).join("")}</select><button class="ad-icon" data-act="clear-filters" aria-label="Clear filters">${icon("filter")}</button></div></header>
                <div class="scroll"><table class="ad-table"><thead><tr><th>User</th><th>Plan</th><th>Language</th><th>Calls</th><th>Minutes Used</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
                    <tbody id="userBody">${userRows(shown)}</tbody></table></div>
                <div class="ad-between" style="margin-top:8px;flex-wrap:wrap" id="userFoot">${userFoot(list)}</div></section>
        </div>
        ${view.userClosed ? "" : person ? `<section class="ad-card ad-stack"><div class="ad-between"><div><h2>User Details</h2><p class="ad-muted">Selected User</p></div><button class="ad-icon" data-act="close-user" aria-label="Close details">${icon("close")}</button></div>
            <div class="who">${avatar(person, "big")}<span><b>${esc(person.name)}</b><small>${esc(person.email)}<br>ID ${userId(person.sub)}</small><span class="tag">Free Plan</span> ${statusTag(person)}</span></div>
            <div class="side-card"><b>Monthly Usage</b><div class="ad-between"><span>${person.minutes} / 30 min</span><span>${Math.min(100, Math.round(person.minutes / .3))}%</span></div>${bar(person.minutes / .3)}
                <dl class="kv"><dt>Language</dt><dd>${esc(langName(person.language))}</dd><dt>Calls (30d)</dt><dd>0</dd><dt>Avg. Duration</dt><dd>N/A</dd><dt>Conversations</dt><dd>${person.chats}</dd><dt>Phone</dt><dd>${esc(person.phone || "Not added")}</dd>
                <dt>Signs in with</dt><dd>${person.method === "google" ? "Google" : "Password"}</dd><dt>Joined</dt><dd>${date(person.joined)}</dd><dt>Last active</dt><dd>${ago(person.last_seen)}</dd></dl></div>
            <div><h3>Recent Calls</h3><p class="ad-muted">No phone calls yet. Latest conversations:</p><ul class="list">${recent.map(c =>
                `<li><span>${esc(title(c))}<br><small class="ad-muted">${when(c.date)}</small></span><button class="ad-link" data-act="open-conv" data-id="${esc(c.session_id)}">View</button></li>`).join("") || "<li>None yet</li>"}</ul></div>
            ${off(`${icon("crown")} Upgrade Plan`, "primary block")}${off(`${icon("replay")} Reset Usage`, "block")}
            ${person.method === "password" ? `<button class="ad-btn block" data-act="reset" data-id="${esc(person.sub)}">Send Password Reset</button>` : ""}
            <button class="ad-btn block warn" data-act="${person.flagged ? "unflag-user" : "flag-user"}" data-id="${esc(person.sub)}">${person.flagged ? "Remove Flag" : "Flag User"}</button>
            ${person.owner ? '<p class="ad-muted">This is you. The owner cannot be suspended.</p>' : `<button class="ad-btn block danger" data-act="${person.suspended ? "activate" : "suspend"}" data-id="${esc(person.sub)}">${person.suspended ? "Restore User" : "Suspend User"}</button>`}
        </section>` : `<section class="ad-card">${empty("No users yet.")}</section>`}</div>`;
    }

    /* ---------- 5. Languages ---------- */

    const CARDS = ["en-NG", "pcm-NG", "es-ES", "hi-IN", "fr-FR", "pt-BR", "ar-SA", "yo-NG", "ig-NG", "ha-NG"];
    // Only what has been checked with VOXA; the rest is not claimed.
    const QUALITY = { "en-NG": ["Excellent", "ok"], "yo-NG": ["Good", "warn"], "pcm-NG": ["Beta", "info"], "ig-NG": ["Beta", "info"], "ha-NG": ["Beta", "info"] };
    const quality = code => QUALITY[code] || ["Not tested", ""];
    const disabled = () => langDraft?.disabled || data.settings.disabled_languages;
    const SEGMENTS = { Excellent: 4, Good: 3, Beta: 2 };
    const editLang = () => langDraft ||= { disabled: [...data.settings.disabled_languages], voice: null };

    function languages() {
        const query = $("search").value.trim().toLowerCase();
        const lang = languageCounts(0);
        const codes = query ? LANGS.filter(l => l.name.toLowerCase().includes(query)).map(l => l.code) : [...new Set([...CARDS, view.lang])];
        const chosen = LANGS.find(l => l.code === view.lang) || LANGS[0];
        const toggle = l => `<input type="checkbox" class="switch" data-change="lang-on" data-id="${l.code}" aria-label="${esc(l.name)} on or off"
            ${disabled().includes(l.code) ? "" : "checked"} ${l.code === "en-NG" ? "disabled" : ""}>`;
        const [level] = quality(chosen.code);
        const voicePitch = langDraft?.voice?.pitch ?? data.settings.voice?.pitch ?? VOICES[0][2];

        return `<div class="langs"><div class="ad-stack">
            <div class="stats">${stat("languages", "Supported Languages", LANGS.length, "In the language menu")}
                ${stat("check", "Active Languages", LANGS.length - data.settings.disabled_languages.length, `${data.settings.disabled_languages.length} switched off`)}
                ${stat("calls", "Total Chats by Language", lang.total, "Saved conversations")}
                ${stat("wave", "Detection Accuracy", "N/A", "Not measured")}</div>
            <div class="lang-grid">${codes.slice(0, 30).map(code => {
                const l = LANGS.find(x => x.code === code);
                const [label, cls] = quality(code);
                return `<div class="ad-card lang-card ${code === view.lang ? "on" : ""}">
                    <div class="ad-row" style="flex-wrap:nowrap"><button class="code" data-act="pick-lang" data-id="${code}" aria-label="Details for ${esc(l.name)}">${code.split("-")[0].toUpperCase()}</button>
                    <span class="name"><b>${esc(shortLang(l.name))}</b><small class="ad-muted">${code}</small></span><span class="native">${toggle(l)}<small class="ad-muted">${esc(NATIVE[code] || l.name)}</small></span></div>
                    <div style="margin:11px 0 6px">${bar(lang.share(l.name))}</div>
                    <div class="ad-between ad-muted"><span>${lang.share(l.name)}% of chats</span><span>${plural(lang.counts[l.name] || 0, "chat")}</span></div>
                    <div style="text-align:right;margin-top:7px"><span class="tag ${cls}">${label}</span></div></div>`;
            }).join("") || empty("No language matches.")}</div>
        </div>
        <section class="ad-card ad-stack"><div class="ad-between"><div><h2>Language Details</h2><p class="ad-muted">Selected Language</p></div><span class="brand">${icon("languages")}</span></div>
            <div class="set-row" style="margin:0"><span class="code">${chosen.code.split("-")[0].toUpperCase()}</span>
                <select class="ad-select" style="flex:1;min-width:0" data-change="lang" aria-label="Selected language">${LANGS.map(l => `<option value="${l.code}" ${l.code === chosen.code ? "selected" : ""}>${esc(l.name)} (${l.code})</option>`).join("")}</select></div>
            <div><p class="ad-muted" style="margin-bottom:4px">Default Voice (all languages)</p><div class="ad-row" style="flex-wrap:nowrap">
                <select class="ad-select" style="flex:1;min-width:0" data-change="lang-voice" aria-label="Default voice">${VOICES.map(([name, note, pitch]) =>
                    `<option value="${pitch}" ${pitch === voicePitch ? "selected" : ""}>${name} (${note})</option>`).join("")}</select>
                <button class="ad-icon" data-act="test-voice" data-id="${chosen.code}" aria-label="Hear it"><vx-i class=ico-volume aria-hidden=true></vx-i></button></div></div>
            <div><div class="ad-between"><span>Speech Recognition Accuracy</span><b>Not measured</b></div>${bar(0)}</div>
            <div><div class="ad-between"><span>Text to Speech Quality</span><span class="tag ${quality(chosen.code)[1]}">${level}</span></div>
                <div class="segments" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<i class="${i < (SEGMENTS[level] || 0) ? "on" : ""}"></i>`).join("")}</div></div>
            <button class="ad-btn block" data-act="test-voice" data-id="${chosen.code}"><vx-i class=ico-play aria-hidden=true></vx-i> Test Voice</button>
            <button class="ad-btn primary block" data-act="save-langs"><vx-i class=ico-check aria-hidden=true></vx-i> Save Changes</button>
            <p class="ad-muted" style="text-align:center">${langDraft ? "You have unsaved changes." : "Changes apply the next time someone opens VOXA. English stays on."}</p>
            <div class="ad-between" style="border-top:1px solid var(--line);padding-top:12px"><span><b>Auto-Detect Language</b><br><small class="ad-muted">VOXA follows a language switch when English is selected.</small></span>
                <input type="checkbox" class="switch" checked disabled aria-label="Auto-detect, always on"></div>
        </section></div>`;
    }

    /* ---------- 6. Providers ---------- */

    function providerList() {
        const connected = data.keys.twilio_sid && data.keys.twilio_token;
        const ai = data.providers.map(p => ({ id: p.name, name: NAMES[p.name], kind: `${p.model} · AI replies`, state: providerState(p), ai: p, ...providerStats(p.name) }));
        const find = name => ai.filter(p => p.id === name);
        return [
            { id: "twilio", name: "Twilio", kind: "Voice API", state: connected ? ["Keys set", "info"] : ["Coming soon", "warn"] },
            { id: "ngrok", name: "ngrok", kind: "Public URL", state: ["Not used", "info"] },
            ...find("openai"),
            { id: "elevenlabs", name: "ElevenLabs", kind: "Text-to-Speech · phone calls", state: ["Coming soon", "warn"] },
            { id: "deepgram", name: "Deepgram", kind: "Speech-to-Text · phone calls", state: ["Coming soon", "warn"] },
            ...find("groq"), ...find("gemini")
        ];
    }

    function usageChart() {
        const n = view.chartDays;
        const days = Array.from({ length: n }, (_, i) => new Date(new Date(data.now) - (n - 1 - i) * 86400000).toISOString().slice(0, 10));
        const series = data.providers.map((p, i) => ({ name: NAMES[p.name], dash: ["", "5 4", "1 3"][i], values: days.map(d =>
            data.usage.filter(r => r.day === d && r.provider === p.name).reduce((a, r) => a + r.ok, 0)) }));
        const top = Math.max(4, ...series.flatMap(s => s.values));
        const line = values => values.map((v, i) => `${(i * 600 / (n - 1)).toFixed(1)},${(140 - v * 130 / top).toFixed(1)}`).join(" ");
        const ticks = [0, 1, 2, 3, 4].map(i => Math.round(i * (n - 1) / 4));

        return `<div class="ad-row ad-muted">${series.map(s => `<span><svg width="22" height="6" aria-hidden="true"><line x1="0" y1="3" x2="22" y2="3" stroke="currentColor" stroke-width="2" stroke-dasharray="${s.dash}"/></svg> ${s.name}</span>`).join("")}</div>
            <div class="plot"><div class="y"><span>${top}</span><span>${Math.round(top / 2)}</span><span>0</span></div>
            <svg class="chart" viewBox="0 0 600 145" preserveAspectRatio="none" role="img" aria-label="AI replies per day over ${n} days">
                ${[10, 75, 140].map(y => `<line x1="0" y1="${y}" x2="600" y2="${y}" stroke="currentColor" opacity=".18" vector-effect="non-scaling-stroke"/>`).join("")}
                ${series.map(s => `<polygon points="0,140 ${line(s.values)} 600,140" fill="currentColor" opacity=".13"/><polyline points="${line(s.values)}" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="${s.dash}" vector-effect="non-scaling-stroke"/>`).join("")}</svg></div>
            <div class="axis" style="padding-left:30px">${ticks.map(i => `<span>${date(days[i]).slice(0, 6)}</span>`).join("")}</div>`;
    }

    function providers() {
        const query = $("search").value.trim().toLowerCase();
        const list = providerList();
        const chosen = list.find(p => p.id === view.provider) || list[0];
        const active = data.providers.filter(p => p.on && p.key).length;
        const totals = data.providers.map(p => providerStats(p.name));
        const ok = totals.reduce((a, t) => a + t.ok, 0);
        const latency = ok ? Math.round(totals.reduce((a, t) => a + (t.latency || 0) * t.ok, 0) / ok) : null;
        const all = ok + totals.reduce((a, t) => a + t.fail, 0);
        const events = data.events.slice(0, 6);
        const busiest = Math.max(1, ...totals.map(t => t.ok));

        return `<div class="ad-stack">
        <div class="stats">${stat("providers", "Active Providers", active, "AI providers switched on")}
            ${stat("clock", "Uptime", upTime(), "Since the last restart")}
            ${stat("bolt", "Avg Latency", ms(latency), "Time to get a reply")}${stat("money", "Monthly Cost", "N/A", "Check each provider's dashboard")}</div>
        <div class="prov-grid">${list.filter(p => !query || p.name.toLowerCase().includes(query)).map(p => `<div class="ad-card prov ${p.id === chosen.id ? "on" : ""}">
            <div class="ad-row" style="flex-wrap:nowrap"><span class="brand">${p.name[0].toUpperCase()}</span><span style="flex:1;min-width:0"><b>${p.name}</b><br><small class="ad-muted">${esc(p.kind)}</small></span><span class="tag ${p.state[1]}">${p.state[0]}</span></div>
            <div class="two"><div><small>Latency</small>${p.ai ? ms(p.latency) : "N/A"}</div><div><small>Success</small>${p.ai && p.success !== null ? `${p.success}%` : "N/A"}</div></div>
            <div class="ad-between ad-muted"><span>Usage</span><span>${p.ai ? plural(p.ok, "reply", "replies") : "N/A"}</span></div>${bar(p.ai ? p.ok * 100 / busiest : 0)}
            <div class="ad-row" style="margin-top:9px;flex-wrap:nowrap"><button class="ad-btn primary block" data-act="pick-provider" data-id="${p.id}">${icon("settings")} Configure</button><button class="ad-btn" data-act="provider-menu" data-id="${p.id}" aria-label="More for ${p.name}">${icon("more")}</button></div></div>`).join("")}</div>
        <div class="prov-low"><div class="ad-stack">
            <section class="ad-card"><header><div><h2>Provider Usage</h2><p class="ad-muted">AI replies per day</p></div><select class="ad-select" data-change="chartDays" aria-label="Chart period">${[20, 7].map(d => `<option value="${d}" ${view.chartDays === d ? "selected" : ""}>Last ${d} days</option>`).join("")}</select></header>${usageChart()}</section>
            <section class="ad-card"><header><h2>Recent Provider Events</h2><button class="ad-link" data-act="events">View All ›</button></header>
                ${events.length ? eventTable(events) : empty("No events since the server last started.")}</section></div>
        <section class="ad-card ad-stack"><div><h2>Provider Details</h2><p class="ad-muted">Selected Provider</p></div>
            <div class="ad-row" style="flex-wrap:nowrap"><span class="brand">${chosen.name[0].toUpperCase()}</span><span style="flex:1"><b>${chosen.name}</b><br><small class="ad-muted">${esc(chosen.kind)}</small></span><span class="tag ${chosen.state[1]}">${chosen.state[0]}</span></div>
            <dl class="kv"><dt>Connection Status</dt><dd>${chosen.state[0]}</dd>${chosen.ai ? `<dt>API Key</dt><dd>${chosen.ai.key ? "Set on Render (hidden)" : "Not set"}</dd><dt>Model</dt><dd>${esc(chosen.ai.model)}</dd><dt>Replies</dt><dd>${chosen.ok}</dd><dt>Failures</dt><dd>${chosen.fail}</dd>`
                : chosen.id === "twilio" ? `<dt>Account SID</dt><dd>${data.keys.twilio_sid ? "Set" : "Not set"}</dd><dt>Auth Token</dt><dd>${data.keys.twilio_token ? "Set (hidden)" : "Not set"}</dd><dt>Phone Number</dt><dd>${esc(data.keys.twilio_number || "Not set")}</dd><dt>Webhook URL</dt><dd>${esc(location.origin)}/twiml</dd>`
                : chosen.id === "ngrok" ? "<dt>Status</dt><dd>Render gives VOXA its public address</dd>" : "<dt>Status</dt><dd>Used through Twilio once phone calls are on</dd>"}</dl>
            <div><p class="ad-muted">Capabilities</p><span class="tag">${chosen.ai ? "Chat replies" : chosen.id === "ngrok" ? "Tunnel" : "Voice"}</span></div>
            ${chosen.ai ? `<button class="ad-btn primary block" data-act="test-provider" data-id="${chosen.id}" ${chosen.ai.key ? "" : "disabled"}><vx-i class=ico-bolt aria-hidden=true></vx-i> Test Connection</button>` : off("Test Connection", "block")}
            ${chosen.ai ? `<div class="ad-between"><span>Use this provider</span><input type="checkbox" class="switch" id="providerOn" ${chosen.ai.on ? "checked" : ""} aria-label="Use ${chosen.name}"></div>
                <button class="ad-btn block" data-act="save-provider" data-id="${chosen.id}">Save</button>` : off("Save", "block")}
            <a class="ad-link" href="#settings">Change priority in System Settings ›</a></section></div></div>`;
    }

    const eventTable = events => `<div class="scroll"><table class="ad-table"><thead><tr><th>Event</th><th>Provider</th><th>Time</th><th>Status</th></tr></thead><tbody>${events.map(e =>
        `<tr><td><span class="tag ${e.status === "Success" ? "ok" : "warn"} dot">${e.status === "Success" ? "<vx-i class=ico-check aria-hidden=true></vx-i>" : "!"}</span> ${esc(e.event)}</td><td>${NAMES[e.provider] || esc(e.provider)}</td><td>${ago(e.at)}</td><td><span class="tag ${e.status === "Success" ? "ok" : "warn"}">${e.status}</span></td></tr>`).join("")}</tbody></table></div>`;

    /* ---------- 7. Billing ---------- */

    const PLAN_ICONS = ["feather", "crown", "building"];
    const PLANS = [
        ["Free", "For personal use", "₦0", ["30 browser voice min / month", "5 phone min trial total", "Every available language", "Inbound calls only"]],
        ["Pro", "For growing teams", "₦7,500", ["300 browser voice min / month", "30 phone min / month", "Every available language", "Extra phone min ₦250"]],
        ["Business", "For scale & custom needs", "₦15,000", ["800 browser voice min / month", "75 phone min / month", "Every available language", "Extra phone min ₦250"]]
    ];

    function billing() {
        const count = data.users.length;
        const months = Array.from({ length: 6 }, (_, i) => {
            const d = new Date(data.now);
            d.setDate(1);
            d.setMonth(d.getMonth() - 5 + i);
            return d.toLocaleDateString("en-GB", { month: "short" });
        });

        return `<div class="ad-row" style="justify-content:flex-end;margin-bottom:10px"><select class="ad-select" aria-label="Period"><option>Last 30 Days</option></select><button class="ad-btn primary" data-act="export-users">Export</button></div>
        <div class="billing"><div class="ad-stack">
            <p class="ad-muted">Payments are not switched on. Nobody is charged, so revenue and subscriptions are zero.</p>
            <div class="stats">${stat("money", "Monthly Revenue", "₦0", soon)}${stat("users", "Active Subscriptions", 0, soon)}
                ${stat("users", "Free Users", count, "Everyone is on Free")}${stat("billing", "Failed Payments", 0, soon, null, true)}</div>
            <div class="plans">${PLANS.map(([name, who, price, points], i) => `<div class="ad-card plan ${i === 1 ? "pop" : ""}">
                <div class="ad-between"><span class="ad-row" style="flex-wrap:nowrap"><span class="brand">${icon(PLAN_ICONS[i])}</span><span><b style="font-size:15px">${name}</b><br><small class="ad-muted">${who}</small></span></span>${i === 1 ? '<span class="tag">Most Popular</span>' : ""}</div>
                <span><strong>${price}</strong> / month</span><ul>${points.map(p => `<li>${p}</li>`).join("")}</ul>
                <div class="ad-between ad-muted"><span>${i ? 0 : count} subscribers</span><span>₦0 revenue</span></div>${i ? bar(0) : '<span class="ad-btn">Current Plan Mix</span>'}</div>`).join("")}</div>
            <section class="ad-card"><header><div><h2>Revenue</h2><p class="ad-muted">Monthly revenue · last 6 months</p></div><span class="ad-row ad-muted"><vx-i class=ico-dot aria-hidden=true></vx-i> Revenue <select class="ad-select" aria-label="Currency"><option>₦</option></select></span></header>
                <div class="plot"><div class="y">${["₦5M", "₦4M", "₦3M", "₦2M", "₦1M", "₦0"].map(v => `<span>${v}</span>`).join("")}</div>
                <svg class="chart" viewBox="0 0 600 145" preserveAspectRatio="none" role="img" aria-label="No revenue yet">${[10, 36, 62, 88, 114].map(y => `<line x1="0" y1="${y}" x2="600" y2="${y}" stroke="currentColor" opacity=".18" vector-effect="non-scaling-stroke"/>`).join("")}<line x1="0" y1="140" x2="600" y2="140" stroke="currentColor" stroke-width="2"/></svg></div>
                <div class="axis" style="padding-left:30px">${months.map(m => `<span>${m}</span>`).join("")}</div></section>
            <section class="ad-card"><header><div><h2>Recent Transactions</h2><p class="ad-muted">Latest billing activity</p></div><span class="ad-muted">View All ›</span></header>
                <div class="scroll"><table class="ad-table"><thead><tr><th>User</th><th>Plan</th><th>Amount</th><th>Status</th><th>Date</th><th>Invoice</th></tr></thead></table></div>${empty("No transactions yet.")}</section>
        </div>
        <section class="ad-card ad-stack"><h2>Billing Details</h2>
            <div class="set-row" style="margin:0"><span class="ad-avatar">N/A</span><span><b>No paying customer yet</b><small>Details appear after the first payment</small></span></div>
            <dl class="kv">${["Plan", "Amount", "Status", "Invoice", "Date"].map(k => `<dt>${k}</dt><dd>N/A</dd>`).join("")}</dl>
            <h3>Payment Method</h3><div class="set-row" style="margin:0"><span class="brand">${icon("billing")}</span><span><b>No card</b><small>No payment provider connected</small></span><button class="ad-link" disabled>Change</button></div>
            <dl class="kv"><dt>Billing Cycle</dt><dd>Monthly</dd><dt>Next Renewal</dt><dd>N/A</dd></dl>
            ${off(`${icon("download")} Download Invoice`, "primary block")}${off(`${icon("transfer")} Refund`, "block")}${off("Cancel Subscription", "danger block")}
        </section></div>`;
    }

    /* ---------- 8. System Settings ---------- */

    const VOICES = [["Amara", "Female • General", 1.12], ["Emeka", "Male • General", .85], ["Zainab", "Female • Nigerian", 1.3], ["Tunde", "Male • Nigerian", .7]];
    const FLAGS = { "en-NG": "uk", "pcm-NG": "ng", "yo-NG": "ng", "ig-NG": "ng", "ha-NG": "ng" };
    const flag = code => FLAGS[code] === "uk"
        ? '<svg viewBox="0 0 30 20" width="30" height="20" aria-hidden="true"><path fill="#012169" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="4" d="M0 0l30 20M30 0L0 20"/><path stroke="#C8102E" stroke-width="1.5" d="M0 0l30 20M30 0L0 20"/><path stroke="#fff" stroke-width="6" d="M15 0v20M0 10h30"/><path stroke="#C8102E" stroke-width="3.5" d="M15 0v20M0 10h30"/></svg>'
        : '<svg viewBox="0 0 30 20" width="30" height="20" aria-hidden="true"><path fill="#008751" d="M0 0h30v20H0z"/><path fill="#fff" d="M10 0h10v20H10z"/></svg>';

    function newDraft() {
        const s = data.settings;
        draft = {
            providers: data.providers.map(p => ({ name: p.name, on: p.on })),
            disabled_languages: [...s.disabled_languages],
            voice: s.voice ? { ...s.voice } : { pitch: VOICES[0][2], rate: 1 },
            voiceChanged: false,
            maintenance: { ...s.maintenance }
        };
    }

    function settings() {
        if (!draft) newDraft();
        const me = data.users.find(u => u.owner);
        const k = data.keys;
        const row = (mark, name, note, end) => `<div class="set-row"><span class="brand">${mark}</span><span><b>${name}</b><small>${note}</small></span>${end}</div>`;
        const locked = (on, label) => `<input type="checkbox" class="switch" ${on ? "checked" : ""} disabled aria-label="${label}">`;
        const head = (title, note, glyph, end = "") => `<header><span class="ad-row" style="flex-wrap:nowrap;flex:1;min-width:0"><span class="brand">${icon(glyph)}</span><span style="min-width:0"><h2>${title}</h2><p class="ad-muted">${note}</p></span></span>${end}</header>`;

        return `<div class="settings">
        <div class="ad-stack">
            <section class="ad-card hero"><a class="photo" href="index.html" aria-label="Change photo in VOXA">${avatar(me || { name: "VOXA Admin" }, "big")}<span>${icon("camera")}</span></a><h2>${esc(me?.name || "VOXA Admin")}</h2><span class="ad-muted">${esc(data.me.email)}</span>
                <span class="ad-row" style="justify-content:center"><span class="tag"><vx-i class=ico-mail aria-hidden=true></vx-i> ${esc(data.me.email)}</span><span class="tag"><vx-i class=ico-phone aria-hidden=true></vx-i> ${esc(me?.phone || "No phone number")}</span></span>
                <a class="ad-btn primary block" href="index.html">${icon("edit")} Edit Profile in VOXA</a>
                <div class="pair"><span>${icon("calendar")}<span><small>Joined</small><b>${date(me?.joined)}</b></span></span><span>${icon("shield")}<span><small>Role</small><b>Super Admin · Full Access</b></span></span></div></section>
            <section class="ad-card">${head("AI Provider Settings", "Manage AI models and failover priority.", "link")}
                ${draft.providers.map((p, i) => {
                    const info = data.providers.find(x => x.name === p.name);
                    return `<div class="set-row" draggable="true" data-drag="${i}"><span class="brand">${NAMES[p.name][0]}</span><span><b>${NAMES[p.name]}</b><small>${esc(info.model)} · ${i ? "Fallback" : "Primary"}${info.key ? "" : " · no key"}</small></span>
                        <button class="tag" data-act="move-up" data-id="${i}" title="Move up">P${i + 1}${i ? " <vx-i class=ico-arrow-up aria-hidden=true></vx-i>" : ""}</button><input type="checkbox" class="switch" data-change="prov-on" data-id="${i}" ${p.on ? "checked" : ""} aria-label="Use ${NAMES[p.name]}"></div>`;
                }).join("")}
                <p class="ad-muted" style="margin-top:8px">Priority order: drag to reorder, or tap P2 or P3 to move up. </p><button class="ad-link" data-act="keys">Manage API Keys ›</button></section>
            <section class="ad-card">${head("Twilio Settings", "Configure calling & SMS integration.", "calls")}
                ${[["Account SID", k.twilio_sid ? "••••••••••••" : "Not set"], ["Auth Token", k.twilio_token ? "••••••••••••" : "Not set"], ["Phone Number", esc(k.twilio_number || "Not set")]]
                    .map(([label, value]) => `<div class="field"><span>${label}</span><span class="box-value">${value}</span><button class="ad-icon" disabled aria-label="${label} is hidden">${icon("eye")}</button></div>`).join("")}
                <div class="ad-between" style="margin-top:10px"><span class="tag warn">Calling coming soon</span>${off("<vx-i class=ico-play aria-hidden=true></vx-i> Test Connection")}</div></section>
        </div>
        <div class="ad-stack">
            <section class="ad-card">${head("Voice Settings", "Default voice for people who have not chosen one.", "wave", '<button class="ad-btn" data-act="default-voice"><vx-i class=ico-sparkle aria-hidden=true></vx-i> Default Voice</button>')}
                <p><b>Voice Type</b></p><div class="voices">${VOICES.map(([name, note, pitch]) => `<button class="${draft.voice.pitch === pitch ? "on" : ""}" data-act="voice" data-id="${pitch}">
                    <span class="ad-avatar">${name[0]}</span><b>${name}</b><small>${note}</small>${wave(name + note)}</button>`).join("")}</div>
                <div class="ad-between"><b>Voice Speed</b><span class="tag" id="rateText">${draft.voice.rate.toFixed(1)}x</span></div>
                <div class="speed"><span aria-hidden="true"><vx-i class=ico-turtle aria-hidden=true></vx-i></span><input type="range" id="rate" min="0.5" max="2" step="0.1" value="${draft.voice.rate}" aria-label="Voice speed"><span aria-hidden="true"><vx-i class=ico-rabbit aria-hidden=true></vx-i></span></div><div class="axis" style="padding:0 24px"><span>0.5x</span><span>1.0x</span><span>1.5x</span><span>2.0x</span></div>
                <div class="set-row"><button class="round-play" data-act="preview" aria-label="Play preview">${icon("play")}</button><span><small>Preview voice</small>${wave("previewvoice")}</span><button class="ad-btn" data-act="preview"><vx-i class=ico-play aria-hidden=true></vx-i> Test Voice</button></div></section>
            <section class="ad-card">${head("Language Settings", "Enable languages VOXA can speak and understand.", "languages")}
                ${Object.keys(FLAGS).map(code => {
                    const l = LANGS.find(x => x.code === code);
                    return row(flag(code), shortLang(l.name), `${code === "en-NG" ? "Primary · " : ""}${code}`,
                        `<input type="checkbox" class="switch" data-change="draft-lang" data-id="${code}" ${draft.disabled_languages.includes(code) ? "" : "checked"} ${code === "en-NG" ? "disabled" : ""} aria-label="${esc(l.name)}">`);
                }).join("")}<p style="margin-top:8px"><a class="ad-link" href="#languages">All languages ›</a></p></section>
        </div>
        <div class="ad-stack">
            <section class="ad-card">${head("Security Settings", "Protect API keys, sessions and access.", "shield")}
                ${row(icon("key"), "API Key", k.api_key ? "Primary API key: set (hidden)" : "Primary API key: not set", '<span class="soon">Change on Render</span>')}
                ${row(icon("settings"), "Session Protection", "Signed, secure cookies that expire in 7 days.", locked(true, "Session protection, always on"))}
                ${row("2F", "Two-Factor Authentication", "Turn on 2-Step Verification in your Google account.", locked(false, "Two-factor, managed by Google"))}
                ${row("IP", "IP Whitelist", "Restrict admin access by IP.", soon)}
                ${row(icon("conversations"), "Audit Logs", "All admin actions are logged.", locked(true, "Audit logs, always on"))}</section>
            <section class="ad-card">${head("Maintenance Mode", "Control system availability for users.", "wrench")}
                <div class="ad-between"><span><b>Maintenance Mode</b><br><small class="ad-muted">Shows a notice and pauses AI replies for everyone but you.</small></span>
                    <input type="checkbox" class="switch" data-change="maint" ${draft.maintenance.on ? "checked" : ""} aria-label="Maintenance mode"></div>
                <p class="ad-muted" style="margin:10px 0 4px">Maintenance Message</p><textarea id="message" maxlength="300" aria-label="Maintenance message">${esc(draft.maintenance.message)}</textarea>
                <div class="ad-between" style="margin-top:8px"><span class="tag ${data.settings.maintenance.on ? "warn" : "ok"}">Status: ${data.settings.maintenance.on ? "Maintenance" : "Live"}</span><a class="ad-link" href="${API}/health" target="_blank" rel="noopener">View Status Page ›</a></div></section>
        </div>
        <div class="ad-card savebar"><button class="ad-btn" data-act="defaults"><vx-i class=ico-refresh aria-hidden=true></vx-i> Reset to Defaults</button><button class="ad-btn" data-act="cancel">Cancel</button><button class="ad-btn primary" data-act="save"><vx-i class=ico-check aria-hidden=true></vx-i> Save Changes</button></div>
        </div>`;
    }

    /* ---------- the frame ---------- */

    const RENDER = { dashboard, calls, conversations, users, languages, providers, billing, settings };

    function sideCards() {
        const healthy = data.database && data.providers.some(p => p.on && p.key);
        const todayChats = data.conversations.filter(c => day(c.date) === today()).length;

        if (page === "dashboard") return `<div class="side-card"><b><vx-i class=ico-sparkle aria-hidden=true></vx-i> Admin Access</b><span class="ad-muted">Full control &amp; insights</span><button class="ad-btn primary" data-act="logs">View Activity <vx-i class=ico-arrow-right aria-hidden=true></vx-i></button></div>`;
        if (page === "settings") return `<div class="side-card"><b><vx-i class=ico-shield aria-hidden=true></vx-i> Admin Control</b><span class="ad-muted">Full system access. Manage VOXA for all users.</span><button class="ad-btn primary" data-act="logs">View Activity Log <vx-i class=ico-arrow-right aria-hidden=true></vx-i></button></div>`;

        const status = `<div class="side-card"><b><span class="tag ${healthy ? "ok" : "warn"}">${healthy ? "All systems operational" : "Needs attention"}</span></b><span class="ad-muted">VOXA AI · phone coming soon</span></div>`;

        const health = `<div class="side-card"><b>${icon("wave")} System Health</b><span class="ad-muted">${healthy ? "All systems operational" : "Needs attention"}</span>${bar(healthy ? 100 : 40)}
            <div class="ad-between ad-muted"><span>Up ${upTime()}</span><span>Latency ${ms(overall().latency)}</span></div></div>`;

        return page === "conversations"
            ? `${health}<div class="side-card"><span class="ad-muted">Total Usage Today</span><b style="font-size:19px">${plural(todayChats, "conversation")}</b><a class="ad-btn" href="#dashboard">View Reports <vx-i class=ico-arrow-right aria-hidden=true></vx-i></a></div>` : status;
    }

    function render() {
        const [, heading, note, placeholder, label] = PAGES[page];
        const me = data.users.find(u => u.owner) || { name: "Admin" };
        const focus = document.activeElement?.id;

        $("title").innerHTML = `${page === "billing" ? `${icon("billing")} ` : ""}${heading}`;
        $("subtitle").innerHTML = `${["calls", "providers"].includes(page) ? '<span class="live-dot"></span>' : ""}${esc(note || `Welcome back, ${me.name.split(" ")[0]}. Here's what's happening across VOXA today.`)}${label ? ` <span class="soon">${label}</span>` : ""}`;
        $("search").placeholder = placeholder;
        // This page has its own search box above the list, as in the design.
        $("search").parentElement.classList.toggle("hidden", page === "conversations");
        $("badge").innerHTML = page === "conversations" ? '<div class="ad-console"><vx-i class=ico-shield aria-hidden=true></vx-i> ADMIN CONSOLE</div>' : "";
        $("nav").innerHTML = Object.entries(PAGES).map(([id, [label]]) =>
            `<a href="#${id}" class="${id === page ? "on" : ""}" ${id === page ? 'aria-current="page"' : ""}>${icon(id)}${label}${id === "calls" ? '<span class="count">0</span>' : ""}</a>`).join("");
        $("sideCards").innerHTML = sideCards();
        document.querySelectorAll("[data-me]").forEach(box => {
            box.innerHTML = me.picture ? `<img src="${esc(me.picture)}" alt="">` : esc(initials(me.name));
        });
        document.querySelector("[data-me-name]").textContent = me.name;
        document.querySelector("[data-me-email]").textContent = data.me.email;
        $("page").innerHTML = RENDER[page]();

        if (["userSearch", "convSearch"].includes(focus) && $(focus)) {
            const box = $(focus);
            box.focus();
            box.setSelectionRange(box.value.length, box.value.length);
        }
    }

    function go() {
        stopPlayer();
        langDraft = null;
        view.userClosed = false;
        const next = location.hash.slice(1);
        page = PAGES[next] ? next : "dashboard";
        draft = null;
        $("search").value = "";
        $("shell").classList.remove("open");
        if (data) render();
        window.scrollTo(0, 0);
    }

    /* ---------- server ---------- */

    async function load() {
        const response = await fetch(`${API}/admin/data`, { credentials: "include" }).catch(() => null);

        if (!response?.ok) {
            $("gateText").textContent = response?.status === 403
                ? "This page is only for the VOXA owner. Open VOXA, choose Continue with Google with your owner email, then come back here."
                : "The admin data could not be loaded. Check your connection and refresh the page.";
            $("shell").classList.add("hidden");
            $("gate").classList.remove("hidden");
            return;
        }

        data = await response.json();
        $("gate").classList.add("hidden");
        $("shell").classList.remove("hidden");
        render();
    }

    async function act(action, target = "", value = {}) {
        const response = await fetch(`${API}/admin/action`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action, target, value })
        }).catch(() => null);
        const result = await response?.json().catch(() => null);

        if (!response?.ok) {
            toast(typeof result?.detail === "string" ? result.detail : "That did not work. Please try again.", true);
            return null;
        }

        return result;
    }

    async function change(action, target, value, message) {
        if (await act(action, target, value)) toast(message);
        await load();
    }

    const chatById = id => data.conversations.find(c => c.session_id === id);

    const CLICKS = {
        side: () => $("shell").classList.toggle("open"),
        menu: () => dialog("Account", `<p>${esc(data.me.email)}</p><p style="margin-top:12px"><a class="ad-btn" href="index.html">Back to VOXA</a></p>`),
        bell: () => CLICKS.logs(),
        logs: () => dialog("Activity log", data.audit.length ? `<ul class="list">${data.audit.map(a =>
            `<li><span>${esc(a.action)}<br><small class="ad-muted">${esc(userOf(a.detail)?.email || a.detail)}</small></span><span class="ad-muted">${ago(a.at)}</span></li>`).join("")}</ul>` : empty("No admin actions yet.")),
        events: () => dialog("Provider events", data.events.length ? eventTable(data.events) : empty("No events since the server last started.")),
        "open-user": id => { view.user = id; location.hash = "users"; },
        "open-conv": id => { view.conv = id; view.chip = view.time = view.status = "all"; location.hash = "conversations"; },
        "pick-conv": id => { stopPlayer(); view.conv = id; render(); },
        "pick-user": id => { view.user = id; view.userClosed = false; render(); },
        "close-user": () => { view.userClosed = true; render(); },
        "user-page": n => { view.userPage = Number(n); view.user = null; render(); },
        "clear-filters": () => { view.time = view.status = view.chip = view.userStatus = "all"; view.convQuery = view.userQuery = ""; view.userPage = 1; render(); },
        "conv-menu": id => {
            const chat = chatById(id);
            const item = (act, label) => `<button class="ad-btn block" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
            dialog(title(chat), `<div class="ad-stack">${item(chat.flagged ? "unflag-conv" : "flag-conv", chat.flagged ? "Remove Flag" : "Flag Conversation")}${item("export-one", "Export Transcript")}${item("delete-conv", "Delete")}</div>`);
        },
        "user-menu": id => {
            const u = userOf(id);
            const item = (act, label) => `<button class="ad-btn block" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
            dialog(u.name, `<div class="ad-stack">${item("pick-user", "View details")}${item(u.flagged ? "unflag-user" : "flag-user", u.flagged ? "Remove Flag" : "Flag User")}${u.owner ? "" : item(u.suspended ? "activate" : "suspend", u.suspended ? "Restore User" : "Suspend User")}</div>`);
        },
        "provider-menu": id => { view.provider = id; render(); CLICKS.events(); },
        "save-provider": id => change("save_settings", "", { providers: data.providers.map(p => ({ name: p.name, on: p.name === id ? $("providerOn").checked : p.on })) }, "Provider saved."),
        "save-langs": async () => {
            if (!langDraft) return toast("No changes to save.");
            const value = { disabled_languages: langDraft.disabled };
            if (langDraft.voice) value.voice = langDraft.voice;
            if (!await act("save_settings", "", value)) return;
            toast("Languages saved.");
            langDraft = null;
            load();
        },
        "default-voice": () => { draft.voice = { pitch: VOICES[0][2], rate: 1 }; draft.voiceChanged = true; render(); },
        keys: () => dialog("API keys", "<p>Keys are never shown here. Add or change them in Render, under Environment, then redeploy.</p>"),
        copy: text => navigator.clipboard?.writeText(text).then(() => toast("Copied.")).catch(() => toast("Could not copy.", true)),
        play: id => {
            if (!("speechSynthesis" in window)) return toast("This browser cannot speak.", true);
            const chat = chatById(id);
            if (player.id === id && player.playing) { stopPlayer(); return render(); }
            playFrom(chat, player.id === id && player.turn ? player.turn - 1 : 0);
        },
        rate: () => {
            view.rate = view.rate === 1 ? 1.25 : view.rate === 1.25 ? 1.5 : 1;
            if (player.playing) playFrom(chatById(player.id), player.turn - 1); else render();
        },
        expand: id => dialog(title(chatById(id)), `<pre class="full">${esc(transcriptText(chatById(id)))}</pre>`),
        "pick-lang": id => { view.lang = id; render(); },
        "pick-provider": id => { view.provider = id; render(); },
        chip: id => { view.chip = id; render(); },
        replay: id => "speechSynthesis" in window ? playFrom(chatById(id), 0) : toast("This browser cannot speak.", true),
        "export-one": id => download(`voxa-conversation-${id.slice(0, 8)}.txt`, transcriptText(chatById(id)), "text/plain"),
        "export-json": () => download("voxa-conversations.json", JSON.stringify(filteredChats(), null, 2), "application/json"),
        "export-csv": () => csv("voxa-conversations.csv", [["ID", "Date", "User", "Email", "Language", "Flagged", "Transcript"],
            ...filteredChats().map(c => [c.session_id, c.date, nameOf(c), userOf(c.owner)?.email, langName(c.language), c.flagged ? "yes" : "no",
                c.transcript.map(m => `${m.role}: ${m.message}`).join(" | ")])]),
        "export-users": () => csv("voxa-users.csv", [["Name", "Email", "Phone", "Plan", "Sign-in", "Minutes this month", "Conversations", "Joined", "Status"],
            ...data.users.map(u => [u.name, u.email, u.phone, "Free", u.method, u.minutes, u.chats, u.joined, u.suspended ? "Suspended" : u.flagged ? "Flagged" : "Active"])]),
        "flag-conv": id => change("flag_chat", id, {}, "Conversation flagged."),
        "unflag-conv": id => change("unflag_chat", id, {}, "Flag removed."),
        "delete-conv": id => confirm("Delete this conversation for good?") && change("delete_chat", id, {}, "Conversation deleted."),
        "flag-user": id => change("flag_user", id, {}, "User flagged."),
        "unflag-user": id => change("unflag_user", id, {}, "Flag removed."),
        suspend: id => confirm(`Suspend ${userOf(id)?.email}? They will not be able to use VOXA.`) && change("suspend", id, {}, "User suspended."),
        activate: id => change("activate", id, {}, "User restored."),
        reset: id => confirm(`Email a password reset link to ${userOf(id)?.email}?`) && change("reset_password", id, {}, "Reset link requested."),
        "test-provider": async id => {
            const result = await act("test_provider", id);
            if (result) toast(result.ok ? `${NAMES[id]} answered in ${result.ms}ms.` : `${NAMES[id]} did not answer. Check its key and credit.`, !result.ok);
            load();
        },
        "test-voice": id => sample(id),
        preview: () => sample("en-NG"),
        voice: pitch => { draft.voice.pitch = Number(pitch); draft.voiceChanged = true; render(); },
        "move-up": index => {
            const i = Number(index);
            if (i) [draft.providers[i - 1], draft.providers[i]] = [draft.providers[i], draft.providers[i - 1]];
            render();
        },
        cancel: () => { draft = null; render(); toast("Changes discarded."); },
        defaults: async () => {
            if (!confirm("Put all system settings back to their defaults?")) return;
            if (await act("reset_settings")) toast("Settings reset.");
            draft = null;
            load();
        },
        save: async () => {
            const value = { providers: draft.providers, disabled_languages: draft.disabled_languages, maintenance: draft.maintenance };
            if (draft.voiceChanged || data.settings.voice) value.voice = draft.voice;
            if (!await act("save_settings", "", value)) return;
            toast("Settings saved.");
            draft = null;
            load();
        }
    };

    document.addEventListener("click", event => {
        const theme = event.target.closest("[data-theme-toggle]");

        if (theme) {
            const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
            document.documentElement.dataset.theme = next;
            try { localStorage.setItem("voxa-theme-choice", next); } catch { /* not saved */ }
            return;
        }

        if (event.target.id === "shade") return $("shell").classList.remove("open");

        const target = event.target.closest("[data-act]");
        if (!target || !data) return;
        const menu = target.closest(".ad-dialog");
        CLICKS[target.dataset.act]?.(target.dataset.id);
        menu?.close();
    });

    document.addEventListener("keydown", event => {
        if ((event.key === "Enter" || event.key === " ") && event.target.matches?.('[role="button"][data-act]')) {
            event.preventDefault();
            event.target.click();
        }
    });

    document.addEventListener("change", event => {
        const box = event.target;
        const kind = box.dataset.change;

        if (kind === "days") { view.days = Number(box.value); render(); }
        else if (["time", "status", "userStatus", "lang"].includes(kind)) { view[kind] = box.value; view.userPage = 1; render(); }
        else if (kind === "chartDays") { view.chartDays = Number(box.value); render(); }
        else if (kind === "lang-voice") { editLang().voice = { pitch: Number(box.value), rate: data.settings.voice?.rate || 1 }; render(); }
        else if (kind === "lang-on") {
            const off = new Set(disabled());
            off[box.checked ? "delete" : "add"](box.dataset.id);
            editLang().disabled = [...off];
            render();
        } else if (kind === "prov-on") draft.providers[box.dataset.id].on = box.checked;
        else if (kind === "draft-lang") {
            const off = new Set(draft.disabled_languages);
            off[box.checked ? "delete" : "add"](box.dataset.id);
            draft.disabled_languages = [...off];
        } else if (kind === "maint") draft.maintenance.on = box.checked;
    });

    document.addEventListener("input", event => {
        if (event.target.id === "rate") {
            draft.voice.rate = Number(event.target.value);
            draft.voiceChanged = true;
            $("rateText").textContent = `${draft.voice.rate.toFixed(1)}x`;
        } else if (event.target.id === "message") draft.maintenance.message = event.target.value;
        else if (event.target.id === "userSearch") {
            view.userQuery = event.target.value;
            view.userPage = 1;
            const list = filteredUsers();
            $("userBody").innerHTML = userRows(userSlice(list));
            $("userFoot").innerHTML = userFoot(list);
        } else if (event.target.id === "convSearch") {
            view.convQuery = event.target.value;
            render();
        } else if (event.target.id === "search" && data) {
            if (page === "dashboard" && event.target.value) {
                const q = event.target.value.toLowerCase();
                document.querySelectorAll("#page .ad-card").forEach(card => card.classList.toggle("hidden", !card.textContent.toLowerCase().includes(q)));
            } else render();
        }
    });

    // Reorder the AI providers by dragging (the P buttons do the same on phones).
    let dragged = null;
    document.addEventListener("dragstart", event => { dragged = event.target.closest?.("[data-drag]")?.dataset.drag ?? null; });
    document.addEventListener("dragover", event => { if (dragged !== null && event.target.closest?.("[data-drag]")) event.preventDefault(); });
    document.addEventListener("drop", event => {
        const over = event.target.closest?.("[data-drag]")?.dataset.drag;
        if (dragged === null || over === undefined) return;
        event.preventDefault();
        const [item] = draft.providers.splice(Number(dragged), 1);
        draft.providers.splice(Number(over), 0, item);
        dragged = null;
        render();
    });

    window.addEventListener("hashchange", go);
    go();
    load();

})();
