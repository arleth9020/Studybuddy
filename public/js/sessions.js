// SECTION 1: Find or host a study session.
// Feed with study-mode tabs, + New session form, RSVP Going / Maybe, check in.
const Sessions = { mode: "all", list: [] };

const MODE_STYLE = {
  silent: "bg-indigo-100 text-indigo-700",
  collab: "bg-sky-100 text-sky-700",
  exam: "bg-rose-100 text-rose-700",
  assignment: "bg-amber-100 text-amber-800",
  casual: "bg-bud-100 text-bud-700",
};
const MODE_ICON = { silent: "🤫", collab: "🤝", exam: "📝", assignment: "💡", casual: "☕" };

function renderModeTabs() {
  const tabs = [["all", "All"], ...Object.entries(App.meta.modes)];
  $("modeTabs").innerHTML = tabs.map(([k, label]) => `
    <button onclick="Sessions.mode='${k}';renderSessionList()" class="shrink-0 px-3.5 py-1.5 rounded-full text-sm font-extrabold border-2 ${Sessions.mode === k ? "bg-ink border-ink text-white" : "bg-white text-slate-600"}">
      ${MODE_ICON[k] || "✨"} ${esc(label)}</button>`).join("");
}

function sessionCard(s) {
  const now = Date.now();
  const canCheckIn = (s.myRsvp === "host" || s.myRsvp === "going") && now >= s.startsAt - 15 * 60000 && now < s.endsAt;
  const studying = s.studyingNow.length;
  const status = s.status === "live"
    ? `<span class="text-xs font-extrabold px-2 py-0.5 rounded-full bg-bud-100 text-bud-700">● LIVE · ends ${fmtTime(s.endsAt)}</span>`
    : s.status === "ended"
    ? `<span class="text-xs font-extrabold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">Ended</span>`
    : `<span class="text-xs font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Starts in ${fmtDur((s.startsAt - now) / 60000)}</span>`;

  const b = (label, onclick, cls) => `<button onclick="${onclick}" class="btn3d px-4 py-2 rounded-xl text-sm font-extrabold ${cls}">${label}</button>`;
  const btns = [];
  if (canCheckIn) btns.push(b("⏱️ Check in &amp; focus", `checkIn('${s.id}')`, "bg-bud-500 text-white"));
  if (s.myRsvp === "host") btns.push(b("Cancel", `cancelSession('${s.id}')`, "bg-white border-2 text-slate-600"));
  else if (s.status !== "ended") {
    if (s.myRsvp !== "going") btns.push(s.full ? `<span class="px-4 py-2 rounded-xl text-sm font-extrabold bg-slate-100 text-slate-400">Full</span>` : b("Going", `rsvp('${s.id}','going')`, "bg-sky2 text-white"));
    if (!s.myRsvp) btns.push(b("Maybe", `rsvp('${s.id}','maybe')`, "bg-white border-2 text-slate-600"));
    if (s.myRsvp) btns.push(b(s.myRsvp === "going" ? "Leave" : "Not going", `rsvp('${s.id}','left')`, "bg-white border-2 text-slate-500"));
  }

  const dots = Array.from({ length: s.maxSize }, (_, i) => `<span class="w-3 h-3 rounded-full ${i < s.count ? "bg-sky2" : "bg-slate-200"}"></span>`).join("");
  const people = [`${userLink(s.host)} <span class="text-slate-400">(host)</span>`, ...s.going.map((u) => userLink(u))].join(" ");

  return `
  <article class="bg-white rounded-2xl border-2 ${s.myRsvp ? "border-sky2" : "border-slate-100"} p-4 pop">
    <div class="flex flex-wrap items-center gap-2">
      ${status}
      <span class="text-xs font-extrabold px-2 py-0.5 rounded-full ${MODE_STYLE[s.mode]}">${MODE_ICON[s.mode]} ${esc(s.modeLabel)}</span>
      ${s.visibility === "only_me" ? '<span class="text-xs font-bold text-slate-400">🔒 Only me</span>' : ""}
      ${studying ? `<span class="text-xs font-bold text-flame">🔥 ${studying} studying now</span>` : ""}
    </div>
    <h3 class="mt-2 text-xl font-black text-ink">${esc(s.course)}${s.topic ? ` · <span class="font-extrabold text-slate-600">${esc(s.topic)}</span>` : ""}</h3>
    <p class="mt-1 text-sm text-slate-600">📍 <b>${esc(s.place.name)}</b>${s.placeDetail && !s.place.other ? `, ${esc(s.placeDetail)}` : ""}</p>
    <p class="text-sm text-slate-600">🕒 ${fmtTime(s.startsAt)} – ${fmtTime(s.endsAt)} <span class="text-slate-400">(${fmtDur((s.endsAt - s.startsAt) / 60000)})</span></p>
    ${s.notes ? `<p class="mt-1 text-sm italic text-slate-500">“${esc(s.notes)}”</p>` : ""}
    <div class="mt-3 flex items-center gap-2 text-sm">
      <span class="flex gap-1">${dots}</span>
      <span class="font-bold">${s.count}/${s.maxSize} going</span>
      ${s.count < s.minSize ? `<span class="text-slate-400">· needs ${s.minSize - s.count} more</span>` : ""}
      ${s.maybe.length ? `<span class="text-slate-400">· ${s.maybe.length} maybe</span>` : ""}
    </div>
    <p class="mt-2 text-xs text-slate-600 flex flex-wrap items-center gap-1.5">${people}</p>
    ${btns.length ? `<div class="mt-3 flex flex-wrap gap-2">${btns.join("")}</div>` : ""}
  </article>`;
}

function renderSessionList() {
  renderModeTabs();
  const list = Sessions.list.filter((s) => Sessions.mode === "all" || s.mode === Sessions.mode);
  $("sessionList").innerHTML = list.length
    ? list.map(sessionCard).join("")
    : `<div class="text-center bg-white border-2 border-dashed rounded-2xl p-10">
         <img src="capybara.svg" alt="" class="w-20 h-20 mx-auto bob" />
         <p class="mt-2 font-bold text-slate-500">No sessions here yet. Host one, or add friends to see theirs!</p></div>`;
}

function renderLiveNow(live) {
  $("liveNow").innerHTML = live.length ? `
    <div class="bg-gradient-to-r from-orange-50 to-amber-50 border-2 border-orange-100 rounded-2xl p-3">
      <p class="text-xs font-extrabold text-flame uppercase tracking-wide">🔴 Live now</p>
      <div class="mt-2 flex gap-2 overflow-x-auto">
        ${live.map((l) => `<div class="shrink-0 bg-white rounded-xl px-3 py-2 text-sm border">
          ${userLink(l.user)} · ${esc(l.course)} · ${fmtDur((l.serverNow - l.startedAt) / 60000 * (l.speed || 1))}
          ${l.place ? `<span class="text-slate-400">@ ${esc(l.place.name)}</span>` : ""}</div>`).join("")}
      </div></div>` : "";
}

async function rsvp(id, status) {
  try {
    await App.api("POST", `/api/sessions/${id}/rsvp`, { status });
    App.toast(status === "going" ? "You're going! 🎉" : status === "maybe" ? "Marked as maybe" : "RSVP removed");
    App.refresh();
  } catch (e) { App.toast(e.message); }
}

async function cancelSession(id) {
  try {
    await App.api("DELETE", `/api/sessions/${id}`);
    App.toast("Session cancelled");
    App.refresh();
  } catch (e) { App.toast(e.message); }
}

async function checkIn(id) {
  try {
    await App.api("POST", "/api/focus/start", { sessionId: id, kind: "pomodoro" });
    App.toast("Checked in! Timer started ⏱️");
    App.go("focus");
  } catch (e) { App.toast(e.message); }
}

// ---------- New session form ----------
function hhmm(d) { return d.toTimeString().slice(0, 5); }
function openNewSession() {
  const my = App.me?.user.courses || [];
  const courses = [...my, ...App.meta.courses.filter((c) => !my.includes(c))];
  const start = new Date(Math.ceil(Date.now() / (15 * 60000)) * 15 * 60000);
  const end = new Date(start.getTime() + 2 * 3600000);
  const field = "mt-1 w-full border-2 rounded-xl px-3 py-2";
  App.openModal(`
    <form id="nsForm" class="space-y-3">
      <div class="flex items-center justify-between"><h2 class="text-2xl font-black text-ink">New session</h2>
        <button type="button" onclick="App.closeModal()" class="text-2xl text-slate-400">×</button></div>
      <div class="grid grid-cols-2 gap-3">
        <label class="text-sm font-bold">Course<select id="nsCourse" class="${field}">${courses.map((c) => `<option>${c}</option>`).join("")}</select></label>
        <label class="text-sm font-bold">Topic<input id="nsTopic" maxlength="80" placeholder="Taylor polynomials" class="${field}" /></label>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <label class="text-sm font-bold">Location<select id="nsPlace" class="${field}">${App.meta.places.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}</select></label>
        <label class="text-sm font-bold"><span id="nsDetailLabel">Spot detail</span><input id="nsDetail" maxlength="80" placeholder="Level 3" class="${field}" /></label>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <label class="text-sm font-bold">Start<input id="nsStart" type="time" value="${hhmm(start)}" class="${field}" /></label>
        <label class="text-sm font-bold">End<input id="nsEnd" type="time" value="${hhmm(end)}" class="${field}" /></label>
      </div>
      <p id="nsDur" class="text-xs text-slate-500 -mt-1"></p>
      <div class="grid grid-cols-2 gap-3">
        <label class="text-sm font-bold">Min people<input id="nsMin" type="number" min="1" max="20" value="2" class="${field}" /></label>
        <label class="text-sm font-bold">Max people<input id="nsMax" type="number" min="1" max="20" value="4" class="${field}" /></label>
      </div>
      <div><p class="text-sm font-bold">Study mode</p><div class="mt-1 flex flex-wrap gap-2">
        ${Object.entries(App.meta.modes).map(([k, l], i) => `<label class="cursor-pointer"><input type="radio" name="nsMode" value="${k}" ${i === 2 ? "checked" : ""} class="peer hidden" />
          <span class="inline-block px-3 py-1.5 rounded-full border-2 text-sm font-bold peer-checked:bg-ink peer-checked:border-ink peer-checked:text-white">${MODE_ICON[k]} ${l}</span></label>`).join("")}
      </div></div>
      <div><p class="text-sm font-bold">Who can see it</p><div class="mt-1 flex gap-2">
        <label class="cursor-pointer"><input type="radio" name="nsVis" value="friends" checked class="peer hidden" /><span class="inline-block px-3 py-1.5 rounded-full border-2 text-sm font-bold peer-checked:bg-ink peer-checked:text-white">👥 Friends</span></label>
        <label class="cursor-pointer"><input type="radio" name="nsVis" value="only_me" class="peer hidden" /><span class="inline-block px-3 py-1.5 rounded-full border-2 text-sm font-bold peer-checked:bg-ink peer-checked:text-white">🔒 Only me</span></label>
      </div></div>
      <label class="block text-sm font-bold">Notes <span class="text-slate-400 font-semibold">(optional)</span><input id="nsNotes" maxlength="200" placeholder="Doing practice midterm 2" class="${field}" /></label>
      <p id="nsError" class="text-sm text-red-600 hidden"></p>
      <button class="btn3d w-full bg-bud-500 text-white font-extrabold rounded-xl py-3 uppercase tracking-wide">Post session</button>
    </form>`);

  const times = () => {
    const [sh, sm] = $("nsStart").value.split(":").map(Number);
    const [eh, em] = $("nsEnd").value.split(":").map(Number);
    const s = new Date(); s.setHours(sh, sm, 0, 0);
    const e = new Date(); e.setHours(eh, em, 0, 0);
    if (e <= s) e.setDate(e.getDate() + 1); // ends after midnight
    if (s.getTime() < Date.now() - 12 * 3600000) { s.setDate(s.getDate() + 1); e.setDate(e.getDate() + 1); }
    return { startsAt: s.getTime(), endsAt: e.getTime() };
  };
  const showDur = () => { const t = times(); $("nsDur").textContent = `Duration: ${fmtDur((t.endsAt - t.startsAt) / 60000)}`; };
  $("nsStart").oninput = $("nsEnd").oninput = showDur;
  // "Other": the detail box becomes a required "Which building?" field.
  $("nsPlace").onchange = () => {
    const other = $("nsPlace").value === "other";
    $("nsDetailLabel").innerHTML = other ? 'Which building? <span class="text-red-500">*</span>' : "Spot detail";
    $("nsDetail").placeholder = other ? "e.g. Hebb Building, room 100" : "Level 3";
    $("nsDetail").required = other;
    if (other) $("nsDetail").focus();
  };
  showDur();

  $("nsForm").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await App.api("POST", "/api/sessions", {
        course: $("nsCourse").value, topic: $("nsTopic").value, placeId: $("nsPlace").value, placeDetail: $("nsDetail").value,
        ...times(), minSize: $("nsMin").value, maxSize: $("nsMax").value,
        mode: document.querySelector("input[name=nsMode]:checked").value,
        visibility: document.querySelector("input[name=nsVis]:checked").value, notes: $("nsNotes").value,
      });
      App.closeModal();
      App.toast("Session posted! Friends can see it now 🎉");
      App.refresh();
    } catch (err) {
      $("nsError").textContent = err.message;
      $("nsError").classList.remove("hidden");
    }
  };
}
$("newSessionBtn").onclick = openNewSession;

App.section("sessions", {
  async render() {
    const [list, live] = await Promise.all([App.api("GET", "/api/sessions"), App.api("GET", "/api/focus/live")]);
    Sessions.list = list;
    renderSessionList();
    renderLiveNow(live);
  },
});
