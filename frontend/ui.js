/* Small shared helpers: saved data, dialogs, voice capture and asking VOXA. */
const VoxaUI = (() => {

    function load(key, fallback) {
        try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
        catch { return fallback; }
    }

    function save(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); }
        catch { showToast("This browser could not save that.", "error"); }
    }

    // A date as YYYY-MM-DD in local time, counted from today.
    function iso(offset = 0) {
        const d = new Date();
        d.setDate(d.getDate() + offset);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }

    const daysFrom = date => Math.round((new Date(`${date}T00:00`) - new Date(`${iso()}T00:00`)) / 86400000);

    // buttons: [label, action]. Returns a function that closes the dialog.
    function dialog(title, body, buttons = [], onClose) {

        const box = document.createElement("dialog");
        const head = document.createElement("h2");
        const text = document.createElement("div");
        const row = document.createElement("div");

        box.className = "vx-dialog";
        head.textContent = title;
        text.className = "vx-dialog-body";
        text.append(body);
        row.className = "vx-dialog-row";

        [...buttons, ["Close"]].forEach(([label, action]) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = label;
            button.addEventListener("click", () => { box.close(); action?.(); });
            row.append(button);
        });

        box.append(head, text, row);
        box.addEventListener("close", () => { box.remove(); onClose?.(); });
        document.body.append(box);
        box.showModal();

        return () => box.open && box.close();

    }

    // Listen for one sentence and hand it to "done". Voice only.
    function dictate(title, done) {

        if (VoxaLang.current().code === "yo-NG") return dictateYoruba(title, done);

        const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!Recognition) return dialog(title, "This browser cannot listen. Try Chrome, Edge or Safari.");

        const listener = new Recognition();
        let heard = "";

        listener.lang = VoxaLang.recognitionCode();

        const close = dialog(title, "Listening… say it in one sentence.", [], () => listener.abort());

        listener.onresult = event => { heard = event.results[0][0].transcript.trim(); };
        listener.onerror = event => {
            if (event.error === "not-allowed") showToast("Please allow microphone access.", "error");
        };
        listener.onend = () => {
            close();
            if (heard) done(heard);
        };
        listener.start();

    }

    async function dictateYoruba(title, done) {

        let stream;

        try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
        catch { return showToast("Please allow microphone access.", "error"); }

        const recorder = new MediaRecorder(stream);
        const chunks = [];
        let send = false;

        const timer = setTimeout(() => finish(), 20000);
        const close = dialog(title, "Recording Yoruba. Tap Done when you finish.",
            [["Done", () => { send = true; }]], () => finish());

        function finish() {
            clearTimeout(timer);
            close();
            // The dialog closes before the button's action runs.
            setTimeout(() => recorder.state === "recording" && recorder.stop(), 0);
        }

        recorder.ondataavailable = event => chunks.push(event.data);
        recorder.onstop = async () => {
            stream.getTracks().forEach(track => track.stop());
            if (!send) return;
            try {
                const audio = new Blob(chunks, { type: recorder.mimeType });
                const response = await fetch(`${API_URL}/transcribe`, {
                    method: "POST", headers: { "Content-Type": audio.type }, body: audio
                });
                const data = await response.json();
                if (!response.ok || !data.text) throw new Error("no text");
                done(data.text);
            } catch {
                showToast("Could not turn that into text. Please try again.", "error");
            }
        };
        recorder.start();

    }

    // One question to VOXA in its own session, apart from the live chat.
    async function ask(question) {

        const post = (path, body) => fetch(`${API_URL}${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: body && JSON.stringify(body),
            signal: AbortSignal.timeout(60000)
        }).then(response => {
            if (!response.ok) throw new Error(`status ${response.status}`);
            return response.json();
        });

        const { session_id } = await post("/sessions");
        const data = await post(`/sessions/${session_id}/chat`, { message: question });

        return data.response || data.message;

    }

    return { load, save, iso, daysFrom, dialog, dictate, ask };

})();
