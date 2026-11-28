// SECTION 1: Find or host a study session.
// Post, list (friends + your own), RSVP Going / Maybe, leave, cancel.
const store = require("./db");
const { send, readBody, clean, auth, friendIds, userById, pub } = require("./http");

function view(s, me) {
  const now = Date.now();
  const going = Object.keys(s.rsvps).filter((u) => s.rsvps[u] === "going");
  const maybe = Object.keys(s.rsvps).filter((u) => s.rsvps[u] === "maybe");
  const status = s.status === "cancelled" ? "cancelled" : now >= s.endsAt ? "ended" : now >= s.startsAt ? "live" : "scheduled";
  const count = going.length + 1; // host counts
  const studyingNow = store.db.timers.filter((t) => t.sessionId === s.id).map((t) => t.userId);
  return {
    ...s,
    status,
    place: store.placeFor(s),
    modeLabel: store.MODES[s.mode],
    host: pub(userById(s.hostId)),
    going: going.map((u) => pub(userById(u))),
    maybe: maybe.map((u) => pub(userById(u))),
    count,
    full: count >= s.maxSize,
    myRsvp: s.hostId === me.id ? "host" : s.rsvps[me.id] || null,
    studyingNow,
  };
}

function visibleTo(s, me, friends) {
  if (s.hostId === me.id) return true;
  return s.visibility === "friends" && friends.has(s.hostId);
}

async function handle(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean); // ["api","sessions",id?,action?]
  if (parts[1] !== "sessions") return false;
  const me = auth(req, res);
  if (!me) return true;
  const db = store.db;

  if (req.method === "GET" && parts.length === 2) {
    const friends = friendIds(me.id);
    const now = Date.now();
    const list = db.sessions
      .filter((s) => s.status !== "cancelled" && s.endsAt + 30 * 60000 > now && visibleTo(s, me, friends))
      .sort((a, b) => a.startsAt - b.startsAt)
      .map((s) => view(s, me));
    return send(res, 200, list), true;
  }

  if (req.method === "POST" && parts.length === 2) {
    const b = await readBody(req);
    const startsAt = Number(b.startsAt), endsAt = Number(b.endsAt);
    const minSize = Math.round(Number(b.minSize)), maxSize = Math.round(Number(b.maxSize));
    const err = (m) => (send(res, 400, { error: m }), true);
    if (!store.COURSES.includes(b.course)) return err("Pick a course from the list.");
    if (!store.PLACES.some((p) => p.id === b.placeId)) return err("Pick a study spot.");
    if (b.placeId === "other" && !clean(b.placeDetail, 80)) return err("Type the building you're in.");
    if (!store.MODES[b.mode]) return err("Pick a study mode.");
    if (!(endsAt > startsAt) || endsAt - startsAt > 12 * 3600000) return err("End time must be after start (max 12 h).");
    if (endsAt < Date.now()) return err("That time has already passed.");
    if (!(minSize >= 1 && maxSize >= minSize && maxSize <= 20)) return err("Group size: min 1, max 20, and min ≤ max.");
    const s = {
      id: store.id(), hostId: me.id, course: b.course, topic: clean(b.topic, 80), placeId: b.placeId,
      placeDetail: clean(b.placeDetail, 80), startsAt, endsAt, minSize, maxSize, mode: b.mode,
      visibility: b.visibility === "only_me" ? "only_me" : "friends", notes: clean(b.notes, 200),
      status: "scheduled", rsvps: {}, createdAt: Date.now(),
    };
    db.sessions.push(s);
    store.save();
    // Demo: a seeded friend (Maya, Leo, Jordan or Priya) joins your new session after ~8 seconds,
    // so you can see the "someone joined" notification on stage.
    const bot = db.users.find((u) => u.seeded && friendIds(me.id).has(u.id));
    if (bot && s.visibility === "friends" && maxSize > 1) {
      setTimeout(() => {
        if (s.status === "cancelled" || s.rsvps[bot.id] || view(s, me).full) return;
        s.rsvps[bot.id] = "going";
        store.notify(s.hostId, bot.id, "joined", `${bot.name} joined your session: ${s.course} at ${store.placeFor(s).name} 🎉 (${view(s, me).count}/${s.maxSize} going)`, s.id);
      }, 8000);
    }
    return send(res, 201, view(s, me)), true;
  }

  const s = db.sessions.find((x) => x.id === parts[2]);
  if (!s || !visibleTo(s, me, friendIds(me.id))) return send(res, 404, { error: "Session not found." }), true;

  if (req.method === "POST" && parts[3] === "rsvp") {
    const status = (await readBody(req)).status;
    if (s.hostId === me.id) return send(res, 400, { error: "You're hosting this one!" }), true;
    const before = s.rsvps[me.id];
    const where = `${s.course} at ${store.placeFor(s).name}`;
    if (status === "left") {
      delete s.rsvps[me.id];
      if (before === "going") store.notify(s.hostId, me.id, "left", `${me.name} can't make it to your ${where} session anymore`, s.id);
    } else if (status === "going") {
      const v = view(s, me);
      if (before !== "going" && v.full) return send(res, 409, { error: "This session is full." }), true;
      s.rsvps[me.id] = "going";
      if (before !== "going") {
        const v2 = view(s, me);
        store.notify(s.hostId, me.id, "joined", `${me.name} joined your session: ${where} 🎉${v2.full ? " It's full now!" : ` (${v2.count}/${s.maxSize} going)`}`, s.id);
      }
    } else if (status === "maybe") {
      s.rsvps[me.id] = "maybe";
      if (before !== "maybe") store.notify(s.hostId, me.id, "maybe", `${me.name} might join your session: ${where} 🤔`, s.id);
    } else return send(res, 400, { error: "Status must be going, maybe or left." }), true;
    store.save();
    return send(res, 200, view(s, me)), true;
  }

  if (req.method === "DELETE" && !parts[3]) {
    if (s.hostId !== me.id) return send(res, 403, { error: "Only the host can cancel." }), true;
    s.status = "cancelled";
    store.save();
    return send(res, 200, { ok: true }), true;
  }
  return false;
}

module.exports = { handle, view };
