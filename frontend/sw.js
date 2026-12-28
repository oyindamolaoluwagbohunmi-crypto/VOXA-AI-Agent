/* Shows reminder notifications, even when VOXA is closed. Nothing is cached. */
self.addEventListener("push", event => {
    let data = {};
    try { data = event.data.json(); } catch { /* show the default text */ }
    event.waitUntil(self.registration.showNotification(data.title || "VOXA reminder", {
        body: data.body || "You have a reminder.",
        icon: "assets/icon-192.png",
        tag: data.tag
    }));
});

self.addEventListener("notificationclick", event => {
    event.notification.close();
    event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true })
        .then(open => open.length ? open[0].focus() : self.clients.openWindow(self.registration.scope)));
});
