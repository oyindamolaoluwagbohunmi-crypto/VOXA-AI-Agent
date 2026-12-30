/* Call page (design page 8). The call itself happens on your phone. */
(() => {

    // Optional: add phoneNumber to window.VOXA_CONFIG in config.js.
    const number = String(window.VOXA_CONFIG?.phoneNumber || "").trim();
    const call = document.getElementById("callStart");
    const copy = document.getElementById("callCopy");
    const list = document.getElementById("callList");

    if (number) {

        document.getElementById("callNumber").textContent = number;
        document.getElementById("callDial").textContent = `Dial ${number}`;
        document.getElementById("callStatus").textContent = "Ready to call";

        call.href = `tel:${number.replace(/[^+\d]/g, "")}`;
        call.removeAttribute("aria-disabled");

        copy.disabled = false;
        copy.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(number);
                showToast("Number copied.");
            } catch {
                showToast("Could not copy the number.", "error");
            }
        });

    }

    function row(title, detail) {
        const node = document.createElement("li");
        const icon = document.createElement("i");
        const words = document.createElement("span");
        const small = document.createElement("small");
        vxSet(icon, "[[phone]]");
        small.textContent = detail;
        words.append(title, small);
        node.append(icon, words);
        return node;
    }

    function when(item) {

        const date = new Date(item.date);
        const day = date.toDateString() === new Date().toDateString()
            ? "Today"
            : date.toLocaleDateString([], { month: "short", day: "numeric" });
        const time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        const two = n => String(n).padStart(2, "0");
        const seconds = item.duration_seconds;

        return seconds == null
            ? `${day}, ${time}`
            : `${day}, ${time} • ${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`;

    }

    // Real phone calls if there are any; otherwise the design's samples, marked Demo.
    async function load() {

        let calls = [];

        try {
            const response = await fetch(`${API_URL}/conversations`);
            if (response.ok) {
                calls = (await response.json()).conversations
                    .filter(item => item.source === "phone")
                    .slice(0, 3);
            }
        } catch (error) {
            console.warn("Could not load recent calls:", error);
        }

        document.getElementById("callDemo").classList.toggle("hidden", calls.length > 0);

        list.replaceChildren(...(calls.length
            ? calls.map(item => row("VOXA Call", when(item)))
            : [
                row("VOXA Call", "Today, 10:24 PM • 02:37"),
                row("VOXA Call", "Today, 9:12 AM • 01:18"),
                row("VOXA Call", "Yesterday, 4:05 PM • 03:42")
            ]));

    }

    const sidebar = view => document.querySelector(`.sidebar-link[data-view="${view}"]`);

    sidebar("call").addEventListener("click", load);
    document.getElementById("callAll").addEventListener("click", () => sidebar("conversations").click());

    load();

})();
