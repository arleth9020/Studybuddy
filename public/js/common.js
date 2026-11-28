// SHARED: helpers, sign-in, tabs, header and the refresh loop.
// Each section registers itself with App.section(name, { render }).
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtTime = (t) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const fmtDur = (min) => {
  min = Math.max(0, Math.round(min));
  return min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`;
};

// Avatar bubble: emoji on a coloured circle. Full class names so Tailwind picks them up.
const COLORS = {
  green: "bg-bud-100 ring-bud-400", purple: "bg-purple-100 ring-purple-400", sky: "bg-sky-100 ring-sky-400",
  orange: "bg-orange-100 ring-orange-400", pink: "bg-pink-100 ring-pink-400", teal: "bg-teal-100 ring-teal-400",
  rose: "bg-rose-100 ring-rose-400", amber: "bg-amber-100 ring-amber-400",
};
const SIZES = { sm: "w-7 h-7 text-base", md: "w-10 h-10 text-xl", lg: "w-20 h-20 text-5xl" };
const CAPY = (cls = "w-full h-full") => `<img src="capybara.svg" alt="" class="${cls}" />`;
// Shows the profile picture if there is one, else the emoji (or Capy) on the user's colour.
function avatar(u, size = "sm") {
  const ring = `inline-flex shrink-0 items-center justify-center rounded-full ring-2 overflow-hidden ${COLORS[u?.color] || COLORS.green} ${SIZES[size]}`;
  if (u?.photo) return `<span class="${ring}"><img src="${esc(u.photo)}" alt="" class="w-full h-full object-cover" /></span>`;
  const a = u?.avatar || "capy";
  return `<span class="${ring}">${a === "capy" ? CAPY("w-[85%] h-[85%]") : esc(a)}</span>`;
}
// A clickable name (and avatar) that opens that person's profile.
function userLink(u, { withAvatar = true, size = "sm", handle = false } = {}) {
  if (!u) return "";
  return `<button onclick="event.stopPropagation();showUser('${u.id}')" class="inline-flex items-center gap-1.5 font-bold hover:underline text-left">
    ${withAvatar ? avatar(u, size) : ""}<span>${esc(u.name)}${handle && u.username ? ` <span class="text-xs font-semibold text-slate-400">@${esc(u.username)}</span>` : ""}</span></button>`;
}

const TABS = [
  { id: "sessions", label: "Sessions", icon: "📚" },
  { id: "map", label: "Map", icon: "🗺️" },
  { id: "focus", label: "Focus", icon: "⏱️" },
  { id: "friends", label: "Friends", icon: "🏆" },
  { id: "inbox", label: "Inbox", icon: "📥" },
  { id: "profile", label: "Profile", icon: CAPY("inline-block w-6 h-6 align-[-5px]") },
];

const App = {
  token: localStorage.getItem("sb-token") || "",
  me: null, // { user, stats }
  meta: null, // { courses, places, modes }
  tab: localStorage.getItem("sb-tab") || "sessions",
  sections: {},

  section(name, impl) { this.sections[name] = impl; },

  async api(method, url, body) {
    const r = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 && this.token) { this.signOut(); throw new Error("Please sign in again."); }
    if (!r.ok) throw new Error(data.error || "Something went wrong");
    return data;
  },

  toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.style.opacity = 1;
    clearTimeout(t._h);
    t._h = setTimeout(() => (t.style.opacity = 0), 2600);
  },

  confetti() {
    if (window.confetti) window.confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 } });
  },

  openModal(html) {
    $("modal").dataset.user = "";
    $("modalBody").innerHTML = html;
    $("modal").classList.remove("hidden");
  },
  closeModal() { $("modal").classList.add("hidden"); $("modal").dataset.user = ""; },

  go(tab) {
    this.tab = tab;
    localStorage.setItem("sb-tab", tab);
    document.querySelectorAll(".tab").forEach((el) => el.classList.toggle("hidden", el.id !== `tab-${tab}`));
    renderNav();
    this.refresh();
  },

  async refreshHeader() {
    this.me = await this.api("GET", "/api/me");
    const s = this.me.stats;
    $("hdrStreak").textContent = `🔥 ${s.streak.current}`;
    $("hdrXp").textContent = `⚡ ${s.xp} XP`;
    $("hdrLevel").textContent = `Lv ${s.level}`;
    $("hdrAvatar").innerHTML = avatar(this.me.user, "sm");
    if (this.me.user.theme && this.me.user.theme !== window.currentTheme) applyTheme(this.me.user.theme);
    if (this.me.inbox !== this._inbox) { this._inbox = this.me.inbox; renderNav(); }
    // Toast notifications we haven't shown yet (e.g. "Maya joined your session").
    const latest = this.me.latest || [];
    if (!this._seen) this._seen = new Set(latest.map((n) => n.id)); // don't replay old ones on page load
    for (const n of latest) {
      if (this._seen.has(n.id)) continue;
      this._seen.add(n.id);
      this.toast(n.text);
      if (n.type === "joined") this.confetti();
    }
  },

  async refresh() {
    if (!this.token) return;
    try {
      await this.refreshHeader();
      const sec = this.sections[this.tab];
      if (sec && sec.render) await sec.render();
    } catch (e) { console.warn(e); }
  },

  signOut() {
    this.token = "";
    localStorage.removeItem("sb-token");
    showAuth("email");
  },
};

$("modal").addEventListener("click", (e) => { if (e.target.id === "modal") App.closeModal(); });

function renderNav() {
  const badge = (t) => t.id === "inbox" && App._inbox ? `<span class="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-flame text-white text-[11px] font-black">${App._inbox}</span>` : "";
  $("topNav").innerHTML = TABS.map((t) => `
    <button onclick="App.go('${t.id}')" class="px-3 py-2.5 font-extrabold border-b-4 whitespace-nowrap ${App.tab === t.id ? "border-bud-400 text-white" : "border-transparent text-white/70 hover:text-white"}">${t.icon} ${t.label}${badge(t)}</button>`).join("");
  $("bottomNav").innerHTML = TABS.map((t) => `
    <button onclick="App.go('${t.id}')" class="relative py-2 flex flex-col items-center text-[11px] font-extrabold ${App.tab === t.id ? "text-bud-600" : "text-slate-400"}">
      <span class="text-xl h-7 flex items-center">${t.icon}</span>${t.label}
      ${t.id === "inbox" && App._inbox ? `<span class="absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-flame text-white text-[10px] font-black">${App._inbox}</span>` : ""}</button>`).join("");
}

// ---------- Sign in (UBC email + one-time code) ----------
let pendingEmail = "";
function showAuth(step) {
  $("app").classList.add("hidden");
  $("authScreen").classList.remove("hidden");
  $("authError").classList.add("hidden");
  for (const f of ["emailForm", "codeForm", "setupForm"]) $(f).classList.toggle("hidden", f !== `${step}Form`);
}
function authError(msg) {
  $("authError").textContent = msg;
  $("authError").classList.remove("hidden");
}

$("emailForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    pendingEmail = $("emailInput").value.trim();
    const r = await App.api("POST", "/api/auth/request", { email: pendingEmail });
    $("codeEmail").textContent = pendingEmail;
    $("demoCode").innerHTML = `🧪 Demo mode: email isn't wired up yet, so here's your code: <b class="tracking-widest">${r.demoCode}</b>`;
    $("codeInput").value = "";
    showAuth("code");
    $("codeInput").focus();
  } catch (err) { authError(err.message); }
};
$("backToEmail").onclick = () => showAuth("email");

$("codeForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const r = await App.api("POST", "/api/auth/verify", { email: pendingEmail, code: $("codeInput").value.trim() });
    App.token = r.token;
    localStorage.setItem("sb-token", r.token);
    if (r.needsProfile) showSetup("", pendingEmail.split("@")[0].toLowerCase().replace(/[^a-z0-9_.]/g, ""));
    else enterApp();
  } catch (err) { authError(err.message); }
};

function showSetup(name = "", username = "") {
  $("setupName").value = name;
  $("setupUsername").value = username;
  $("setupCourses").innerHTML = App.meta.courses.map((c) => `
    <label class="cursor-pointer"><input type="checkbox" value="${c}" class="peer hidden" />
    <span class="inline-block px-3 py-1.5 rounded-full border-2 text-sm font-bold peer-checked:bg-bud-500 peer-checked:border-bud-500 peer-checked:text-white">${c}</span></label>`).join("");
  showAuth("setup");
}

$("setupForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await App.api("PUT", "/api/me", {
      name: $("setupName").value,
      username: $("setupUsername").value,
      faculty: $("setupFaculty").value,
      year: $("setupYear").value,
      courses: [...document.querySelectorAll("#setupCourses input:checked")].map((i) => i.value),
    });
    enterApp();
    App.confetti();
    App.toast("Welcome to StudyBud! Capy says hi 👋");
  } catch (err) { authError(err.message); }
};

function enterApp() {
  $("authScreen").classList.add("hidden");
  $("app").classList.remove("hidden");
  App.go(App.tab);
}
