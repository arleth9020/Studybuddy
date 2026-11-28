// SECTION 4: Compete and connect.
// Add friend by @username, Inbox (accept / decline requests), friend profiles, search, leaderboard.
const Social = { period: "week", by: "xp", q: "" };

function seg(id, key, options) {
  $(id).innerHTML = options.map(([v, l]) => `
    <button onclick="Social.${key}='${v}';App.refresh()" class="px-2.5 py-1 rounded-md ${Social[key] === v ? "bg-white shadow text-ink" : "text-slate-500"}">${l}</button>`).join("");
}

async function follow(userId) {
  try {
    const r = await App.api("POST", "/api/follows", { userId });
    App.toast(r.status === "friends" ? `You and ${r.user.name} are friends 🎉` : "Friend request sent 👋");
    App.refresh();
    if ($("modal").dataset.user === userId) showUser(userId);
  } catch (e) { App.toast(e.message); }
}

async function answerRequest(id, action) {
  try {
    await App.api("PATCH", `/api/follows/${id}`, { action });
    if (action === "accept") { App.toast("New friend! You can now see each other's sessions 🎉"); App.confetti(); }
    else App.toast("Request declined");
    App.refresh();
  } catch (e) { App.toast(e.message); }
}

// ---------- "+ Add friend": type their username ----------
function openAddFriend() {
  App.openModal(`
    <form id="afForm" class="space-y-3">
      <div class="flex items-center justify-between"><h2 class="text-2xl font-black text-ink">Add a friend</h2>
        <button type="button" onclick="App.closeModal()" class="text-2xl text-slate-400">×</button></div>
      <p class="text-sm text-slate-500">Type your friend's username. They'll get a request in their Inbox.</p>
      <div class="flex items-center border-2 rounded-xl overflow-hidden focus-within:border-sky2">
        <span class="pl-4 pr-1 text-slate-400 font-extrabold text-lg">@</span>
        <input id="afUser" required maxlength="21" placeholder="alexng" autocapitalize="none" autocomplete="off" class="flex-1 py-3 pr-4 outline-none text-lg font-bold" />
      </div>
      <p id="afMsg" class="text-sm hidden"></p>
      <button class="btn3d w-full bg-bud-500 text-white font-extrabold rounded-xl py-3 uppercase">Send friend request</button>
      <p class="text-xs text-slate-400 text-center">Your username is <b>@${esc(App.me.user.username)}</b>. Share it with friends!</p>
    </form>`);
  $("afUser").focus();
  $("afForm").onsubmit = async (e) => {
    e.preventDefault();
    const msg = $("afMsg");
    try {
      const r = await App.api("POST", "/api/follows", { username: $("afUser").value });
      msg.className = "text-sm font-bold text-bud-700";
      msg.innerHTML = r.status === "friends" ? `You and ${esc(r.user.name)} are already friends ✓` : `Request sent to <b>${esc(r.user.name)}</b> (@${esc(r.user.username)}). They'll see it in their Inbox. 👋`;
      $("afUser").value = "";
      App.refresh();
    } catch (err) {
      msg.className = "text-sm font-bold text-red-600";
      msg.textContent = err.message;
    }
  };
}

// ---------- A friend's profile ----------
async function showUser(id) {
  if (App.me && id === App.me.user.id) { App.closeModal(); return App.go("profile"); }
  try {
    const u = await App.api("GET", `/api/users/${id}`);
    const tile = (v, l, cls = "text-ink") => `<div class="bg-slate-50 rounded-2xl p-3 text-center"><div class="text-xl font-black ${cls}">${v}</div><div class="text-[11px] font-bold text-slate-500">${l}</div></div>`;
    const action = u.relation === "friend" ? `<span class="px-3 py-1.5 rounded-xl bg-bud-50 text-bud-700 text-sm font-extrabold">Friends ✓</span>`
      : u.relation === "sent" ? `<span class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-500 text-sm font-extrabold">Request sent</span>`
      : `<button onclick="follow('${u.id}')" class="btn3d px-4 py-2 rounded-xl bg-sky2 text-white text-sm font-extrabold">${u.relation === "incoming" ? "Accept request" : "+ Add friend"}</button>`;
    App.openModal(`
      <div class="-m-6 mb-0 h-20 rounded-t-3xl ${BANNER[u.color] || BANNER.green}"></div>
      <div class="-mt-10 flex items-end justify-between gap-3">
        <div class="bg-white rounded-full p-1">${avatar(u, "lg")}</div>
        <div class="flex items-center gap-2">${action}<button onclick="App.closeModal()" class="text-2xl text-slate-400 px-1">×</button></div>
      </div>
      <h2 class="mt-2 text-2xl font-black text-ink">${esc(u.name)} ${u.live ? '<span class="align-middle text-xs font-extrabold text-flame">● studying now</span>' : ""}</h2>
      <p class="text-sm font-bold text-slate-400">@${esc(u.username)}</p>
      <p class="mt-1 text-sm font-semibold text-slate-600">🎓 ${esc(u.faculty || "UBC")} · Year ${u.year || "?"} · ${u.friendsCount} friend${u.friendsCount === 1 ? "" : "s"}</p>
      ${u.bio ? `<p class="mt-2 text-slate-700">${esc(u.bio)}</p>` : ""}
      ${u.stats ? `
        <div class="mt-4 grid grid-cols-3 gap-2">
          ${tile(`⚡ ${u.stats.xp}`, "XP", "text-sky2")}
          ${tile(`Lv ${u.stats.level}`, "level", "text-bud-700")}
          ${tile(`🔥 ${u.stats.streak}`, `day streak (best ${u.stats.longest})`, "text-flame")}
        </div>
        <div class="mt-2 grid grid-cols-2 gap-2">${tile(`${u.stats.hoursWeek} h`, "last 7 days")}${tile(`${u.stats.hoursAll} h`, "all time")}</div>
        <p class="mt-4 text-sm font-bold">Courses</p>
        <div class="mt-1 flex flex-wrap gap-1.5">${u.courses.map((c) => `<span class="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-extrabold">${esc(c)}</span>`).join("") || '<span class="text-sm text-slate-400">None listed</span>'}</div>`
      : `<p class="mt-4 text-sm text-slate-500 bg-slate-50 rounded-2xl p-3">🔒 Become friends to see ${esc(u.name.split(" ")[0])}'s XP, streak and courses.</p>`}
    `);
    $("modal").dataset.user = id;
  } catch (e) { App.toast(e.message); }
}

async function searchUsers() {
  const list = await App.api("GET", `/api/users?q=${encodeURIComponent(Social.q)}`);
  $("userResults").innerHTML = list.map((u) => `
    <li class="py-2 flex items-center justify-between gap-2">
      <span class="flex items-center gap-2 min-w-0">${userLink(u, { handle: true })} <span class="hidden sm:inline text-xs font-semibold text-slate-400">${esc(u.faculty)} · Y${u.year}</span></span>
      ${u.relation === "friend" ? '<span class="text-sm font-bold text-bud-600">Friends ✓</span>'
        : u.relation === "sent" ? '<span class="text-sm font-bold text-slate-400">Requested</span>'
        : `<button onclick="follow('${u.id}')" class="btn3d shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg bg-sky2 text-white text-sm font-extrabold">${u.relation === "incoming" ? "Accept" : "+ Add"}</button>`}
    </li>`).join("") || '<li class="py-2 text-sm text-slate-400">No one found.</li>';
}
$("userSearch").oninput = (e) => { Social.q = e.target.value; searchUsers(); };

App.section("friends", {
  async render() {
    const [f, lb] = await Promise.all([
      App.api("GET", "/api/follows"),
      App.api("GET", `/api/leaderboard?period=${Social.period}&by=${Social.by}`),
    ]);
    seg("lbPeriod", "period", [["week", "This week"], ["all", "All time"]]);
    seg("lbBy", "by", [["xp", "XP"], ["hours", "Hours"]]);
    const medal = ["🥇", "🥈", "🥉"];
    $("leaderboard").innerHTML = lb.rows.map((r, i) => `
      <li class="flex items-center gap-3 rounded-xl px-3 py-2 ${r.me ? "bg-bud-50 border-2 border-bud-400" : "bg-slate-50"}">
        <span class="w-7 text-center font-black text-lg">${medal[i] || i + 1}</span>
        <span class="flex-1 flex items-center gap-2 flex-wrap">${userLink(r.user, { size: "md" })}${r.me ? '<span class="text-xs font-bold">(you)</span>' : ""}
          <span class="text-xs font-bold text-slate-400">Lv ${r.level} · 🔥 ${r.streak}</span></span>
        <span class="font-black ${Social.by === "xp" ? "text-sky2" : "text-ink"}">${Social.by === "xp" ? `⚡ ${r.value}` : `${r.value} h`}</span>
      </li>`).join("");
    if (lb.rows.length === 1) $("leaderboard").innerHTML += '<li class="text-sm text-slate-400 px-3">Add friends to compete with them!</li>';

    $("friendList").innerHTML = f.friends.map((u) => `
      <li class="py-2 flex items-center justify-between gap-2">
        <span class="flex flex-col">${userLink(u, { size: "md", handle: true })}${u.bio ? `<span class="ml-12 text-xs font-semibold text-slate-500">${esc(u.bio)}</span>` : ""}</span>
        ${u.live ? '<span class="text-xs font-extrabold text-flame whitespace-nowrap">● studying now</span>' : ""}
      </li>`).join("") || '<li class="py-2 text-sm text-slate-400">No friends yet. Tap “+ Add friend” or check your Inbox.</li>';

    if (document.activeElement !== $("userSearch")) searchUsers();
  },
});

const NOTE_ICON = { joined: "🎉", maybe: "🤔", left: "👋", checkin: "⏱️" };
const ago = (t) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

App.section("inbox", {
  async render() {
    const [f, notes] = await Promise.all([App.api("GET", "/api/follows"), App.api("GET", "/api/notifications")]);
    $("notifList").innerHTML = `
      <div class="bg-white border-2 rounded-2xl p-4">
        <h3 class="font-black text-ink">🔔 Your sessions</h3>
        <ul class="mt-2 space-y-2">${notes.map((n) => `
          <li class="flex items-start gap-3 rounded-xl px-3 py-2 ${n.read ? "bg-slate-50" : "bg-bud-50 border-2 border-bud-400"}">
            ${avatar(n.actor, "md")}
            <div class="flex-1 min-w-0">
              <p class="text-sm font-bold text-slate-700">${esc(n.text)}</p>
              <p class="text-xs text-slate-400">${ago(n.createdAt)}${n.read ? "" : ' · <b class="text-bud-700">new</b>'}</p>
            </div>
            ${n.actor ? `<button onclick="showUser('${n.actor.id}')" class="text-xs font-extrabold text-sky2 whitespace-nowrap">View</button>` : ""}
          </li>`).join("") || '<li class="text-sm text-slate-400 py-2">When friends join or check in to a session you host, you\'ll see it here.</li>'}</ul>
      </div>`;
    if (notes.some((n) => !n.read)) {
      // Opening the Inbox marks them read; the "new" highlight stays until the next refresh.
      setTimeout(() => App.api("POST", "/api/notifications/read").catch(() => {}), 2500);
    }
    $("friendRequests").innerHTML = `
      <div class="bg-white border-2 rounded-2xl p-4">
        <h3 class="font-black text-ink">👋 Friend requests</h3>
        <ul class="mt-2 space-y-2">${f.incoming.map((r) => `
          <li class="flex items-center justify-between gap-2 bg-slate-50 rounded-xl px-3 py-2">
            <span class="flex flex-col">${userLink(r.user, { size: "md", handle: true })}<span class="ml-12 text-xs text-slate-400">wants to be your friend</span></span>
            <span class="flex gap-2">
              <button onclick="answerRequest('${r.id}','accept')" class="btn3d px-3 py-1.5 rounded-lg bg-bud-500 text-white text-sm font-extrabold">Accept</button>
              <button onclick="answerRequest('${r.id}','reject')" class="px-3 py-1.5 rounded-lg border-2 text-sm font-bold text-slate-500">Decline</button>
            </span></li>`).join("") || `
          <li class="text-center py-6"><img src="capybara.svg" alt="" class="w-16 h-16 mx-auto opacity-80" />
            <p class="mt-2 text-sm font-bold text-slate-400">No new requests. Capy is chilling.</p></li>`}</ul>
      </div>`;
    $("sentRequests").innerHTML = f.sent.length ? `
      <div class="bg-white border-2 rounded-2xl p-4">
        <h3 class="font-black text-ink">📤 Waiting for them to accept</h3>
        <ul class="mt-2 space-y-2">${f.sent.map((r) => `<li class="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
          ${userLink(r.user, { handle: true })}<span class="text-xs font-bold text-slate-400">Pending</span></li>`).join("")}</ul>
      </div>` : "";
  },
});
