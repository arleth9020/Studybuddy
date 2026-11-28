// SHARED: boot the app once every section has registered.
(async function start() {
  App.meta = await fetch("/api/meta").then((r) => r.json());
  renderNav();
  setInterval(() => App.refresh(), 3000); // live updates (does nothing until signed in)
  if (!App.token) return showAuth("email");
  try {
    const me = await App.api("GET", "/api/me");
    if (!me.user.name || !me.user.username) return showSetup(me.user.name, me.user.username);
    enterApp();
  } catch { showAuth("email"); }
})();
