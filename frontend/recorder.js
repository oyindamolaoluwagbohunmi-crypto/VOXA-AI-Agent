/* Yoruba only: record the voice and let the backend turn it into text. */
const VoxaRecorder = (() => {

    const MAX_SECONDS = 30;
    let job = null;

    function note(message) {

        document.querySelectorAll("[data-lang-notice]").forEach(box => {
            box.textContent = message;
            box.classList.toggle("hidden", !message);
        });

    }

    function release(finished) {

        clearTimeout(finished.timer);
        finished.stream?.getTracks().forEach(track => track.stop());
        VoxaOrb.stopMic();

    }

    function fail(message) {

        job = null;
        setReadyState();
        note(message);
        showToast(message, "error");

    }

    async function send(current, audio) {

        isListening = false;
        isThinking = true;
        setVoxaState("thinking");
        note("Turning your Yoruba into text…");

        try {

            const response = await fetch(`${API_URL}/transcribe`, {
                method: "POST",
                headers: { "Content-Type": audio.type || "audio/webm" },
                body: audio,
                signal: AbortSignal.timeout(40000)
            });

            const data = await response.json().catch(() => ({}));

            if (job !== current) return;

            if (!response.ok) {
                return fail(typeof data.detail === "string"
                    ? data.detail
                    : "Yoruba transcription failed. Please try again.");
            }

            if (!data.text) return fail("No words were heard. Please try again.");

            job = null;
            note("");
            handleUserMessage(data.text);

        } catch (error) {

            console.error("Yoruba transcription failed:", error.name);

            if (job !== current) return;

            fail(error.name === "TimeoutError"
                ? "Yoruba transcription took too long. Please try again."
                : "Could not reach the VOXA backend. Check that it is running.");

        }

    }

    async function start() {

        if (job) return;

        const current = job = {};

        isListening = true;
        setVoxaState("listening");
        note(`Recording Yoruba. Tap "Stop listening" when you finish (${MAX_SECONDS} seconds at most).`);

        try {

            current.stream = await navigator.mediaDevices.getUserMedia({ audio: true });

            // Stopped while the browser was still asking for permission.
            if (job !== current) return current.stream.getTracks().forEach(track => track.stop());

            const chunks = [];

            current.recorder = new MediaRecorder(current.stream);
            current.recorder.ondataavailable = event => chunks.push(event.data);
            current.recorder.onstop = () => {
                release(current);
                if (job === current) {
                    send(current, new Blob(chunks, { type: current.recorder.mimeType }));
                }
            };
            current.recorder.start();
            current.timer = setTimeout(stop, MAX_SECONDS * 1000);

            VoxaOrb.startMic();

        } catch (error) {

            console.error("Could not record:", error.name);

            if (job !== current) return;

            release(current);
            fail("Could not use the microphone. Allow microphone access and try again.");

        }

    }

    function cancel() {

        if (!job) return;

        const current = job;

        job = null;
        if (current.recorder?.state === "recording") current.recorder.stop();
        release(current);
        note("");

    }

    // Finish recording and send it.
    function stop() {

        if (!job) return;

        if (!job.recorder) {
            cancel();
            setReadyState();
        } else if (job.recorder.state === "recording") {
            job.recorder.stop();
        }

    }

    return { start, stop, cancel, active: () => job !== null };

})();
