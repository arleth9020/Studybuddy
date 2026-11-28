// SECTION 2: Focus and track.
// Pomodoro / Active / Free timer, finish + "How did you feel?", XP summary, streak card.
const Focus = { data: null, offset: 0, shownTimerId: undefined, kind: "pomodoro", tick: null };

const PHASE = {
  focus: { label: "Focus", color: "var(--bud-500)", emoji: "🧠" },
  short_break: { label: "Short break", color: "var(--sky2)", emoji: "☕" },
  long_break: { label: "Long break", color: "var(--sky2)", emoji: "🛋️" },
  walk: { label: "Walk", color: "var(--flame)", emoji: "🚶" },
};
const KINDS = {
  pomodoro: { label: "Pomodoro", sub: "25 min focus · 5 min break" },
  active: { label: "Active", sub: "45 min study · 5 min walk" },
  free: { label: "Free", sub: "Just focus, no breaks" },
};

// Same rules as the server (api/focus.js and api/db.js) so the display matches.
function xpFor(focusMin) {
  const n = focusMin / 60, k = Math.floor(n);
  return Math.round(10 * (k * (k + 1)) / 2 + (n - k) * 10 * (k + 1));
}
function timerState(kind, min) {
  const plan = Focus.data.plans[kind] || Focus.data.plans.free;
  const cycle = plan.reduce((a, [, m]) => a + m, 0);
  const cycleFocus = plan.reduce((a, [p, m]) => a + (p === "focus" ? m : 0), 0);
  const full = Math.floor(min / cycle);
  let rest = min - full * cycle, focusMin = full * cycleFocus, round = full * plan.filter(([p]) => p === "focus").length;
  for (const [phase, m] of plan) {
    if (phase === "focus") round++;
    if (rest < m) {
      if (phase === "focus") focusMin += rest;
      return { focusMin, phase, phaseLeftMin: m - rest, phaseMin: m, round };
    }
    if (phase === "focus") focusMin += m;
    rest -= m;
  }
}
const mmss = (min) => {
  const s = Math.max(0, Math.round(min * 60));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

function renderStart() {
  const my = App.me?.user.courses || [];
  const courses = [...my, ...App.meta.courses.filter((c) => !my.includes(c))];
  $("focusMain").innerHTML = `
    <div class="bg-white border-2 rounded-3xl p-5 text-center">
      <img src="capybara.svg" alt="" class="w-24 h-24 mx-auto bob" />
      <h2 class="mt-2 text-2xl font-black text-ink">Ready to focus?</h2>
      <p class="text-sm text-slate-500 font-semibold">Every focus hour earns more XP than the last: 10, 20, 30…</p>
      <div class="mt-4 grid grid-cols-3 gap-2">
        ${Object.entries(KINDS).map(([k, v]) => `
          <button onclick="Focus.kind='${k}';renderStart()" class="rounded-2xl border-2 p-3 text-left ${Focus.kind === k ? "border-bud-500 bg-bud-50" : ""}">
            <div class="font-black text-ink">${v.label}</div><div class="text-xs text-slate-500">${v.sub}</div></button>`).join("")}
      </div>
      <div class="mt-3 grid grid-cols-2 gap-2 text-left">
        <select id="fCourse" class="border-2 rounded-xl px-3 py-2.5 font-bold">${courses.map((c) => `<option>${c}</option>`).join("")}</select>
        <input id="fTopic" maxlength="80" placeholder="Topic (optional)" class="border-2 rounded-xl px-3 py-2.5" />
      </div>
      <button onclick="startSolo()" class="btn3d mt-4 w-full bg-bud-500 text-white font-extrabold rounded-2xl py-4 text-lg uppercase tracking-wide">▶ Start focusing</button>
      <p class="mt-2 text-xs text-slate-400">Solo time counts for your streak. Check in to a session on the Sessions tab to get verified hours and a +20% group bonus.</p>
    </div>`;
}

function renderRunning(t) {
  $("focusMain").innerHTML = `
    <div class="bg-white border-2 rounded-3xl p-5 text-center">
      <p class="text-sm font-extrabold text-slate-500">${esc(KINDS[t.kind].label)} · ${esc(t.course)}${t.topic ? ` · ${esc(t.topic)}` : ""}</p>
      ${t.place ? `<p class="text-xs font-bold text-sky2">✅ Checked in at ${esc(t.place.name)}</p>` : `<p class="text-xs text-slate-400">Solo session</p>`}
      <div class="relative mx-auto mt-4 w-60 h-60">
        <svg viewBox="0 0 120 120" class="w-full h-full -rotate-90">
          <circle cx="60" cy="60" r="52" fill="none" stroke="#eef2f7" stroke-width="10" />
          <circle id="ring" cx="60" cy="60" r="52" fill="none" stroke="var(--bud-500)" stroke-width="10" stroke-linecap="round" stroke-dasharray="326.7" stroke-dashoffset="0" />
        </svg>
        <div class="absolute inset-0 flex flex-col items-center justify-center">
          <div id="tPhase" class="text-sm font-extrabold"></div>
          <div id="tLeft" class="text-5xl font-black text-ink tabular-nums"></div>
          <div id="tRound" class="text-xs font-bold text-slate-400"></div>
        </div>
      </div>
      <div class="mt-4 grid grid-cols-2 gap-2">
        <div class="bg-slate-50 rounded-2xl p-3"><div id="tFocus" class="text-2xl font-black text-ink"></div><div class="text-xs font-bold text-slate-500">focus time</div></div>
        <div class="bg-sky-50 rounded-2xl p-3"><div id="tXp" class="text-2xl font-black text-sky2"></div><div class="text-xs font-bold text-slate-500">XP so far</div></div>
      </div>
      <button onclick="askFeeling()" class="btn3d mt-4 w-full bg-ink text-white font-extrabold rounded-2xl py-3.5 uppercase tracking-wide">■ Finish session</button>
    </div>`;
}

function tick() {
  const t = Focus.data?.timer;
  if (!t || !$("tLeft")) return;
  const min = ((Date.now() + Focus.offset - t.startedAt) / 60000) * (t.speed || 1);
  const st = timerState(t.kind, min);
  const p = PHASE[st.phase];
  $("tPhase").innerHTML = `<span style="color:${p.color}">${p.emoji} ${p.label}</span>`;
  $("tLeft").textContent = t.kind === "free" ? mmss(min % 60) : mmss(st.phaseLeftMin);
  $("tRound").textContent = t.kind === "free" ? `hour ${Math.floor(min / 60) + 1}` : `round ${st.round}`;
  $("ring").setAttribute("stroke", p.color);
  $("ring").setAttribute("stroke-dashoffset", String(326.7 * (1 - (st.phaseMin - st.phaseLeftMin) / st.phaseMin)));
  $("tFocus").textContent = fmtDur(st.focusMin);
  $("tXp").textContent = `⚡ ${xpFor(st.focusMin)}`;
}

function renderStreak(s) {
  const st = s.streak;
  const todayPct = Math.min(100, (st.todayMin / 25) * 100);
  $("streakCard").innerHTML = `
    <div class="bg-white border-2 rounded-3xl p-5">
      <div class="flex items-center gap-4">
        <div class="text-5xl ${st.current ? "bob" : "grayscale opacity-40"}">🔥</div>
        <div class="flex-1">
          <div class="text-3xl font-black text-flame">${st.current} day streak</div>
          <div class="text-sm font-bold text-slate-500">Longest: ${st.longest} days</div>
        </div>
      </div>
      <div class="mt-4">
        <div class="flex justify-between text-xs font-bold text-slate-500"><span>Today</span><span>${st.todayMin} / 25 min</span></div>
        <div class="mt-1 h-3 bg-slate-100 rounded-full overflow-hidden"><div class="h-full bg-flame rounded-full transition-all" style="width:${todayPct}%"></div></div>
        <p class="mt-1 text-xs text-slate-500">${st.studiedToday ? "Streak safe for today! ✅" : "Study 25 focus minutes today to keep your streak."}</p>
      </div>
      <div class="mt-4 flex justify-between">
        ${st.last7.map((d) => `<div class="flex flex-col items-center gap-1">
          <span class="w-9 h-9 rounded-full flex items-center justify-center ${d.counted ? "bg-flame text-white" : "bg-slate-100 text-slate-300"}">${d.counted ? "🔥" : "·"}</span>
          <span class="text-[11px] font-bold text-slate-400">${new Date(d.day + "T12:00").toLocaleDateString([], { weekday: "narrow" })}</span></div>`).join("")}
      </div>
    </div>`;
}

function renderSpeed() {
  const fast = Focus.data.demoSpeed === 60;
  $("speedBtn").textContent = fast ? "⚡ 60x ON" : "1x (real time)";
  $("speedBtn").className = `px-3 py-1.5 rounded-lg font-extrabold border-2 ${fast ? "bg-amber-400 border-amber-400 text-ink" : "text-slate-600"}`;
}
$("speedBtn").onclick = async () => {
  const data = await App.api("POST", "/api/focus/demo-speed", { speed: Focus.data.demoSpeed === 60 ? 1 : 60 });
  Focus.data.demoSpeed = data.demoSpeed;
  renderSpeed();
  App.toast(data.demoSpeed === 60 ? "Demo speed on: new timers run 60x faster" : "Back to real time");
};

async function startSolo() {
  try {
    await App.api("POST", "/api/focus/start", { kind: Focus.kind, course: $("fCourse").value, topic: $("fTopic").value });
    App.toast("Timer started. You've got this! 💪");
    App.refresh();
  } catch (e) { App.toast(e.message); }
}

function askFeeling() {
  App.openModal(`
    <div class="text-center">
      <img src="capybara.svg" alt="" class="w-20 h-20 mx-auto" />
      <h2 class="mt-2 text-2xl font-black text-ink">How did you feel?</h2>
      <p class="text-sm text-slate-500">Only you can see this.</p>
      <div class="mt-4 grid gap-2">
        ${[["super_productive", "🚀 Super productive"], ["productive", "🙂 Productive"], ["not_much", "😴 I didn't do much"]]
          .map(([k, l]) => `<button onclick="finish('${k}')" class="btn3d border-2 rounded-2xl py-3 font-extrabold bg-white hover:bg-slate-50">${l}</button>`).join("")}
      </div>
    </div>`);
}

async function finish(feeling) {
  try {
    const r = await App.api("POST", "/api/focus/stop", { feeling });
    const xp = r.log.xp;
    App.openModal(`
      <div class="text-center">
        <div class="text-6xl bob">${r.levelUp ? "🏆" : "🎉"}</div>
        <h2 class="mt-2 text-3xl font-black text-ink">${r.levelUp ? `Level up! Level ${r.stats.level}` : "Session complete!"}</h2>
        <div class="mt-5 grid grid-cols-3 gap-2">
          <div class="bg-slate-50 rounded-2xl p-3"><div class="text-xl font-black">${fmtDur(r.log.focusMin)}</div><div class="text-xs font-bold text-slate-500">focus</div></div>
          <div class="bg-sky-50 rounded-2xl p-3"><div class="text-xl font-black text-sky2">+${xp}</div><div class="text-xs font-bold text-slate-500">XP${r.groupBonus ? " (+20% group)" : ""}</div></div>
          <div class="bg-orange-50 rounded-2xl p-3"><div class="text-xl font-black text-flame">🔥 ${r.streakAfter}</div><div class="text-xs font-bold text-slate-500">day streak</div></div>
        </div>
        ${r.streakAfter > r.streakBefore ? `<p class="mt-3 font-extrabold text-flame">Streak extended! ${r.streakBefore} → ${r.streakAfter} 🔥</p>` : ""}
        ${r.log.focusMin === 0 ? `<p class="mt-3 text-sm text-slate-500">No focus time yet, so nothing was saved. Try a longer round!</p>` : ""}
        ${r.with.length ? `<p class="mt-3 text-sm text-slate-600">Studied with <b>${r.with.map((u) => esc(u.name)).join(", ")}</b></p>` : ""}
        <button onclick="App.closeModal()" class="btn3d mt-5 w-full bg-bud-500 text-white font-extrabold rounded-2xl py-3 uppercase">Continue</button>
      </div>`);
    if (xp > 0) App.confetti();
    if (r.levelUp) setTimeout(() => App.confetti(), 600);
    App.refresh();
  } catch (e) { App.toast(e.message); }
}

App.section("focus", {
  async render() {
    const before = Date.now();
    Focus.data = await App.api("GET", "/api/focus");
    if (Focus.data.timer) Focus.offset = Focus.data.timer.serverNow - (before + Date.now()) / 2;
    const tid = Focus.data.timer ? Focus.data.timer.id : null;
    if (tid !== Focus.shownTimerId || !$("focusMain").innerHTML) {
      Focus.shownTimerId = tid;
      tid ? renderRunning(Focus.data.timer) : renderStart();
    }
    renderStreak(Focus.data.stats);
    renderSpeed();
    tick();
    if (!Focus.tick) Focus.tick = setInterval(tick, 250);
  },
});
