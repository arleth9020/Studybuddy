// SECTION 3: Profile — your private study record.
// Level, XP, hours, streak, hours by course, recent sessions, edit courses.
const BANNER = {
  green: "bg-gradient-to-r from-bud-400 to-bud-600", purple: "bg-gradient-to-r from-purple-500 to-purple-800",
  sky: "bg-gradient-to-r from-sky-400 to-sky-600", orange: "bg-gradient-to-r from-orange-400 to-orange-600",
  pink: "bg-gradient-to-r from-pink-400 to-pink-600", teal: "bg-gradient-to-r from-teal-400 to-teal-600",
  rose: "bg-gradient-to-r from-rose-400 to-rose-600", amber: "bg-gradient-to-r from-amber-300 to-amber-500",
};
const SWATCH = {
  green: "bg-bud-500", purple: "bg-purple-600", sky: "bg-sky-500", orange: "bg-orange-500",
  pink: "bg-pink-500", teal: "bg-teal-500", rose: "bg-rose-500", amber: "bg-amber-400",
};
const AVATARS = ["capy", "🦉", "🦊", "🐼", "🐨", "🐸", "🐯", "🦄", "🐙", "🤖", "👾", "🌸", "🌻", "🍀", "🔥", "⚡", "📚", "🎧", "☕", "🧠", "🚀", "🎨", "⚽", "🎸", "🐶"];
const FEEL = { super_productive: "🚀", productive: "🙂", not_much: "😴" };

function renderProfile(p) {
  const u = p.user, s = p.stats;
  const courseRows = Object.entries(p.byCourse).sort((a, b) => b[1] - a[1]);
  const maxMin = Math.max(1, ...courseRows.map(([, m]) => m));
  const tile = (value, label, cls = "text-ink") => `
    <div class="bg-white border-2 rounded-2xl p-3 text-center"><div class="text-2xl font-black ${cls}">${value}</div><div class="text-xs font-bold text-slate-500">${label}</div></div>`;

  $("profileMain").innerHTML = `
    <div class="bg-white border-2 rounded-3xl overflow-hidden">
      <div class="h-20 ${BANNER[u.color] || BANNER.green}"></div>
      <div class="px-5 pb-5 -mt-10">
        <div class="flex items-end justify-between gap-3">
          <div class="bg-white rounded-full p-1">${avatar(u, "lg")}</div>
          <button onclick="editProfile()" class="btn3d px-4 py-2 rounded-xl bg-brand text-white text-sm font-extrabold">✏️ Edit profile</button>
        </div>
        <h2 class="mt-2 text-2xl font-black text-ink">${esc(u.name)}</h2>
        <p class="text-sm font-extrabold text-slate-400">@${esc(u.username)}</p>
        <p class="text-sm font-semibold text-slate-500">${esc(u.faculty)} · Year ${u.year} · ${esc(u.email)}</p>
        ${u.bio ? `<p class="mt-2 text-slate-700">${esc(u.bio)}</p>` : `<button onclick="editProfile()" class="mt-2 text-sm font-bold text-sky2">+ Add a bio</button>`}
        <div class="mt-4">
          <div class="flex justify-between text-sm font-extrabold"><span class="text-bud-700">Level ${s.level}</span><span class="text-slate-400">${s.into} / ${s.needed} XP to Level ${s.level + 1}</span></div>
          <div class="mt-1 h-4 bg-slate-100 rounded-full overflow-hidden"><div class="h-full bg-bud-500 rounded-full" style="width:${(s.into / s.needed) * 100}%"></div></div>
        </div>
        <div class="mt-3 flex flex-wrap gap-1.5">${u.courses.map((c) => `<span class="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-extrabold">${esc(c)}</span>`).join("") || '<span class="text-sm text-slate-400">No courses yet</span>'}</div>
      </div>
    </div>

    <div class="bg-white border-2 rounded-3xl p-5">
      <h3 class="text-lg font-black text-ink">🎨 App theme</h3>
      <div class="mt-3 grid grid-cols-3 gap-2">
        ${Object.entries(THEMES).map(([k, t]) => `
          <button onclick="pickTheme('${k}')" class="rounded-2xl border-2 p-2 text-left ${window.currentTheme === k ? "border-ink ring-2 ring-ink" : ""}">
            <div class="flex h-8 rounded-lg overflow-hidden">${t.colors.map((c) => `<span class="flex-1" style="background:${c}"></span>`).join("")}</div>
            <div class="mt-1 text-xs font-extrabold">${t.label}${window.currentTheme === k ? " ✓" : ""}</div>
          </button>`).join("")}
      </div>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
      ${tile(`⚡ ${s.xp}`, "total XP", "text-sky2")}
      ${tile(`🔥 ${s.streak.current}`, "day streak", "text-flame")}
      ${tile(`${s.hoursWeek} h`, "last 7 days")}
      ${tile(`${s.hoursAll} h`, "all time")}
    </div>

    <div class="bg-white border-2 rounded-3xl p-5">
      <h3 class="text-lg font-black text-ink">Hours by course</h3>
      <div class="mt-3 space-y-2">
        ${courseRows.map(([c, m]) => `
          <div><div class="flex justify-between text-sm font-bold"><span>${esc(c)}</span><span class="text-slate-500">${fmtDur(m)}</span></div>
          <div class="h-2.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full bg-sky2 rounded-full" style="width:${(m / maxMin) * 100}%"></div></div></div>`).join("")
          || '<p class="text-sm text-slate-400">Finish a focus session to see your hours here.</p>'}
      </div>
    </div>

    <div class="bg-white border-2 rounded-3xl p-5">
      <h3 class="text-lg font-black text-ink">Recent sessions</h3>
      <ul class="mt-2 divide-y">
        ${p.recent.map((l) => `
          <li class="py-2 flex items-center justify-between text-sm">
            <span><b>${esc(l.course)}</b>${l.topic ? ` · ${esc(l.topic)}` : ""} <span class="text-slate-400">· ${new Date(l.endedAt).toLocaleDateString([], { month: "short", day: "numeric" })}</span>
              ${l.verified ? '<span class="text-xs font-bold text-sky2">✅ verified</span>' : ""}</span>
            <span class="font-bold">${FEEL[l.feeling] || ""} ${fmtDur(l.focusMin)} · <span class="text-sky2">+${l.xp}</span></span>
          </li>`).join("") || '<li class="py-2 text-sm text-slate-400">Nothing yet. Go to Focus and start a timer!</li>'}
      </ul>
    </div>
    <p class="text-center text-xs text-slate-400">🔒 Your stats are only visible to you.</p>
    <button onclick="App.signOut()" class="w-full text-sm font-bold text-slate-400 underline">Sign out</button>`;
}

async function pickTheme(name) {
  applyTheme(name);
  renderProfile(App.me);
  try { await App.api("PUT", "/api/me", { ...App.me.user, theme: name }); App.me.user.theme = name; } catch {}
  App.toast(`Theme: ${THEMES[name].label} 🎨`);
}

// Crop a photo to a small square JPEG so it stays light (about 10–20 KB).
function squarePhoto(file, size) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const c = document.createElement("canvas");
      c.width = c.height = size;
      c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function editProfile() {
  const u = App.me.user;
  const draft = { avatar: u.avatar, color: u.color, photo: u.photo || "" };
  const field = "mt-1 w-full border-2 rounded-xl px-3 py-2";
  App.openModal(`
    <form id="epForm" class="space-y-4">
      <div class="flex items-center justify-between"><h2 class="text-2xl font-black text-ink">Edit profile</h2>
        <button type="button" onclick="App.closeModal()" class="text-2xl text-slate-400">×</button></div>
      <div class="flex items-center gap-4">
        <span id="epPreview"></span>
        <div class="space-y-2">
          <label class="btn3d inline-block cursor-pointer px-4 py-2 rounded-xl bg-sky2 text-white text-sm font-extrabold">📷 Upload photo
            <input id="epPhoto" type="file" accept="image/*" class="hidden" /></label>
          <button type="button" id="epRemovePhoto" class="block text-xs font-bold text-slate-400 underline">Remove photo</button>
        </div>
      </div>
      <p class="text-sm font-bold">No photo? Pick an avatar <span class="text-slate-400 font-semibold">and a colour</span></p>
      <div class="grid grid-cols-8 gap-1.5 -mt-2" id="epAvatars">
        ${AVATARS.map((a) => `<button type="button" data-a="${a}" class="ep-av text-2xl rounded-xl py-1.5 border-2 flex items-center justify-center">${a === "capy" ? CAPY("w-8 h-8") : a}</button>`).join("")}
      </div>
      <div class="flex flex-wrap gap-2" id="epColors">
        ${Object.keys(SWATCH).map((c) => `<button type="button" data-c="${c}" title="${c}" class="ep-col w-9 h-9 rounded-full ${SWATCH[c]} ring-offset-2"></button>`).join("")}
      </div>
      <div class="grid grid-cols-2 gap-2">
        <label class="text-sm font-bold">Full name<input id="epName" maxlength="40" value="${esc(u.name)}" class="${field}" /></label>
        <label class="text-sm font-bold">Username
          <div class="mt-1 flex items-center border-2 rounded-xl overflow-hidden"><span class="pl-3 text-slate-400 font-extrabold">@</span>
          <input id="epUsername" maxlength="20" value="${esc(u.username)}" autocapitalize="none" class="flex-1 min-w-0 py-2 pr-3 pl-0.5 outline-none" /></div></label>
      </div>
      <label class="block text-sm font-bold">Bio <span class="text-slate-400 font-semibold">(140 characters)</span>
        <textarea id="epBio" maxlength="140" rows="2" placeholder="CS student, coffee addict, IKB regular" class="${field}">${esc(u.bio)}</textarea></label>
      <div class="grid grid-cols-2 gap-2">
        <label class="text-sm font-bold">Faculty<input id="epFaculty" maxlength="40" value="${esc(u.faculty)}" class="${field}" /></label>
        <label class="text-sm font-bold">Year<input id="epYear" type="number" min="1" max="6" value="${u.year}" class="${field}" /></label>
      </div>
      <div><p class="text-sm font-bold">Courses this term</p>
      <div class="mt-1 flex flex-wrap gap-2 max-h-40 overflow-y-auto">
        ${App.meta.courses.map((c) => `<label class="cursor-pointer"><input type="checkbox" value="${c}" ${u.courses.includes(c) ? "checked" : ""} class="peer hidden ep" />
          <span class="inline-block px-3 py-1.5 rounded-full border-2 text-sm font-bold peer-checked:bg-bud-500 peer-checked:border-bud-500 peer-checked:text-white">${c}</span></label>`).join("")}
      </div></div>
      <button class="btn3d w-full bg-brand text-white font-extrabold rounded-xl py-3 uppercase">Save profile</button>
    </form>`);

  const paint = () => {
    $("epPreview").innerHTML = avatar({ ...draft }, "lg");
    $("epRemovePhoto").classList.toggle("hidden", !draft.photo);
    document.querySelectorAll(".ep-av").forEach((b) => b.classList.toggle("border-purple-600", b.dataset.a === draft.avatar));
    document.querySelectorAll(".ep-av").forEach((b) => b.classList.toggle("bg-purple-50", b.dataset.a === draft.avatar));
    document.querySelectorAll(".ep-col").forEach((b) => b.classList.toggle("ring-4", b.dataset.c === draft.color));
    document.querySelectorAll(".ep-col").forEach((b) => b.classList.toggle("ring-purple-300", b.dataset.c === draft.color));
  };
  document.querySelectorAll(".ep-av").forEach((b) => (b.onclick = () => { draft.avatar = b.dataset.a; draft.photo = ""; paint(); }));
  $("epRemovePhoto").onclick = () => { draft.photo = ""; paint(); };
  $("epPhoto").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try { draft.photo = await squarePhoto(file, 192); paint(); }
    catch { App.toast("Couldn't read that image. Try a JPG or PNG."); }
  };
  document.querySelectorAll(".ep-col").forEach((b) => (b.onclick = () => { draft.color = b.dataset.c; paint(); }));
  paint();

  $("epForm").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await App.api("PUT", "/api/me", { name: $("epName").value, username: $("epUsername").value, faculty: $("epFaculty").value, year: $("epYear").value,
        bio: $("epBio").value, avatar: draft.avatar, color: draft.color, photo: draft.photo,
        courses: [...document.querySelectorAll("input.ep:checked")].map((i) => i.value) });
      App.closeModal();
      App.toast("Profile saved ✨");
      App.confetti();
      App.refresh();
    } catch (err) { App.toast(err.message); }
  };
}

App.section("profile", {
  async render() { renderProfile(App.me); }, // App.me is refreshed by the header each tick
});
