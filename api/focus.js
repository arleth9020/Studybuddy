// SECTION 2: Focus and track.
// Pomodoro / Active / Free timer, study logs, XP (spec section 8), streaks, live status.
const store = require("./db");
const { send, readBody, clean, auth, friendIds, userById, pub } = require("./http");

// Timer plans, in minutes. Breaks don't earn XP but don't break the block.
const PLANS = {
  pomodoro: [["focus", 25], ["short_break", 5], ["focus", 25], ["short_break", 5], ["focus", 25], ["short_break", 5], ["focus", 25], ["long_break", 15]],
  active: [["focus", 45], ["walk", 5]],
  free: [["focus", 60]],
};

// Where is a timer after `min` minutes? Returns focus minutes so far and the current phase.
function timerState(kind, min) {
  const plan = PLANS[kind] || PLANS.free;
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

const elapsedMin = (t, now = Date.now()) => ((now - t.startedAt) / 60000) * (t.speed || 1);

function logsOf(userId) { return store.db.logs.filter((l) => l.userId === userId); }

// Streak: a day counts with at least 25 focus minutes (Vancouver time).
function streakFor(userId) {
  const perDay = {};
  for (const l of logsOf(userId)) perDay[l.day] = (perDay[l.day] || 0) + l.focusMin;
  const counted = (t) => (perDay[store.dayKey(t)] || 0) >= 25;
  let t = Date.now();
  const studiedToday = counted(t);
  if (!studiedToday) t -= store.DAY; // today isn't over yet
  let current = 0;
  while (counted(t)) { current++; t -= store.DAY; }
  const days = Object.keys(perDay).filter((d) => perDay[d] >= 25).sort();
  let longest = 0, run = 0, prev = null;
  for (const d of days) {
    const ms = Date.parse(d + "T12:00:00Z");
    run = prev !== null && Math.round((ms - prev) / store.DAY) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = ms;
  }
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const k = store.dayKey(Date.now() - (6 - i) * store.DAY);
    return { day: k, minutes: Math.round(perDay[k] || 0), counted: (perDay[k] || 0) >= 25 };
  });
  return { current, longest, studiedToday, todayMin: Math.round(perDay[store.dayKey()] || 0), last7 };
}

function statsFor(userId) {
  const logs = logsOf(userId);
  const weekAgo = Date.now() - 7 * store.DAY;
  const sum = (arr, f) => arr.reduce((a, l) => a + f(l), 0);
  const xp = sum(logs, (l) => l.xp);
  return {
    xp,
    ...store.level(xp),
    weekXp: sum(logs.filter((l) => l.endedAt > weekAgo), (l) => l.xp),
    hoursAll: +(sum(logs, (l) => l.focusMin) / 60).toFixed(1),
    hoursWeek: +(sum(logs.filter((l) => l.endedAt > weekAgo), (l) => l.focusMin) / 60).toFixed(1),
    verifiedHoursAll: +(sum(logs.filter((l) => l.verified), (l) => l.focusMin) / 60).toFixed(1),
    verifiedHoursWeek: +(sum(logs.filter((l) => l.verified && l.endedAt > weekAgo), (l) => l.focusMin) / 60).toFixed(1),
    streak: streakFor(userId),
  };
}

function timerView(t) {
  if (!t) return null;
  const s = t.sessionId && store.db.sessions.find((x) => x.id === t.sessionId);
  return { ...t, serverNow: Date.now(), state: timerState(t.kind, elapsedMin(t)),
    place: store.placeFor(s) };
}

async function handle(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[1] !== "focus") return false;
  const me = auth(req, res);
  if (!me) return true;
  const db = store.db;
  const myTimer = () => db.timers.find((t) => t.userId === me.id);

  if (req.method === "GET" && parts.length === 2) {
    return send(res, 200, { timer: timerView(myTimer()), demoSpeed: db.demoSpeed, plans: PLANS, stats: statsFor(me.id) }), true;
  }

  if (req.method === "POST" && parts[2] === "demo-speed") {
    const sp = Number((await readBody(req)).speed);
    db.demoSpeed = [1, 60].includes(sp) ? sp : 1;
    store.save();
    return send(res, 200, { demoSpeed: db.demoSpeed }), true;
  }

  if (req.method === "POST" && parts[2] === "start") {
    if (myTimer()) return send(res, 409, { error: "You already have a timer running." }), true;
    const b = await readBody(req);
    const kind = PLANS[b.kind] ? b.kind : "pomodoro";
    let course = b.course, topic = clean(b.topic, 80), sessionId = null;
    if (b.sessionId) {
      // "Check in" to a session you host or are going to.
      const s = db.sessions.find((x) => x.id === b.sessionId);
      if (!s || (s.hostId !== me.id && s.rsvps[me.id] !== "going")) return send(res, 400, { error: "RSVP Going before you check in." }), true;
      if (Date.now() < s.startsAt - 15 * 60000 || Date.now() > s.endsAt) return send(res, 400, { error: "Check-in opens 15 min before the session starts." }), true;
      sessionId = s.id; course = s.course; topic = s.topic;
    }
    if (!store.COURSES.includes(course)) return send(res, 400, { error: "Pick a course." }), true;
    const t = { id: store.id(), userId: me.id, sessionId, course, topic, kind, startedAt: Date.now(), speed: db.demoSpeed };
    db.timers.push(t);
    if (sessionId) {
      const s = db.sessions.find((x) => x.id === sessionId);
      store.notify(s.hostId, me.id, "checkin", `${me.name} checked in at ${store.placeFor(s).name} and started focusing ⏱️`, s.id);
    }
    store.save();
    return send(res, 201, { timer: timerView(t) }), true;
  }

  if (req.method === "POST" && parts[2] === "stop") {
    const t = myTimer();
    if (!t) return send(res, 400, { error: "No timer running." }), true;
    const b = await readBody(req);
    const before = statsFor(me.id);
    const focusMin = Math.round(timerState(t.kind, elapsedMin(t)).focusMin);
    const s = t.sessionId && db.sessions.find((x) => x.id === t.sessionId);
    const people = s ? [s.hostId, ...Object.keys(s.rsvps).filter((u) => s.rsvps[u] === "going")] : [];
    const withIds = people.filter((u) => u !== me.id);
    const verified = !!s;
    const groupBonus = verified && withIds.length >= 1;
    const baseXp = store.xpFor(focusMin);
    const xp = Math.round(baseXp * (groupBonus ? 1.2 : 1));
    const feeling = ["super_productive", "productive", "not_much"].includes(b.feeling) ? b.feeling : null;
    const log = { id: store.id(), userId: me.id, sessionId: t.sessionId, course: t.course, topic: t.topic, kind: t.kind,
      startedAt: t.startedAt, endedAt: Date.now(), focusMin, xp, verified, feeling, day: store.dayKey(), with: withIds };
    if (focusMin > 0) db.logs.push(log);
    db.timers = db.timers.filter((x) => x !== t);
    store.save();
    const after = statsFor(me.id);
    return send(res, 200, {
      log, baseXp, groupBonus, with: withIds.map((u) => pub(userById(u))),
      streakBefore: before.streak.current, streakAfter: after.streak.current,
      levelUp: after.level > before.level, stats: after,
    }), true;
  }

  // Friends studying right now ("Live now").
  if (req.method === "GET" && parts[2] === "live") {
    const friends = friendIds(me.id);
    const live = db.timers.filter((t) => friends.has(t.userId)).map((t) => ({ user: pub(userById(t.userId)), ...timerView(t) }));
    return send(res, 200, live), true;
  }
  return false;
}

module.exports = { handle, statsFor, timerState };
