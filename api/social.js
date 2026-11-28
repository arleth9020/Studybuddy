// SECTION 4: Compete and connect — follow requests, friends, leaderboard.
const store = require("./db");
const { send, readBody, auth, friendIds, userById, pub } = require("./http");
const { statsFor } = require("./focus");

async function handle(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean);
  if (!["follows", "users", "leaderboard", "notifications"].includes(parts[1])) return false;
  const me = auth(req, res);
  if (!me) return true;
  const db = store.db;

  // Notifications (someone joined / might join / checked in to your session).
  if (req.method === "GET" && parts[1] === "notifications") {
    const list = db.notifications.filter((n) => n.userId === me.id).slice(-30).reverse()
      .map((n) => ({ ...n, actor: pub(userById(n.actorId)) }));
    return send(res, 200, list), true;
  }
  if (req.method === "POST" && parts[1] === "notifications" && parts[2] === "read") {
    for (const n of db.notifications) if (n.userId === me.id) n.read = true;
    store.save();
    return send(res, 200, { ok: true }), true;
  }

  // Friends, incoming requests, sent requests.
  if (req.method === "GET" && parts[1] === "follows") {
    const friends = [...friendIds(me.id)].map((uid) => ({ ...pub(userById(uid)), live: db.timers.some((t) => t.userId === uid) }));
    const incoming = db.follows.filter((f) => f.to === me.id && f.status === "pending").map((f) => ({ id: f.id, user: pub(userById(f.from)) }));
    const sent = db.follows.filter((f) => f.from === me.id && f.status === "pending").map((f) => ({ id: f.id, user: pub(userById(f.to)) }));
    return send(res, 200, { friends, incoming, sent }), true;
  }

  // A friend's profile. Friends see stats; others see the basics and an Add button.
  if (req.method === "GET" && parts[1] === "users" && parts[2]) {
    const u = userById(parts[2]);
    if (!u || !u.name) return send(res, 404, { error: "User not found." }), true;
    const friends = friendIds(me.id);
    const isFriend = friends.has(u.id) || u.id === me.id;
    const relation = u.id === me.id ? "me" : friends.has(u.id) ? "friend"
      : db.follows.some((f) => f.status === "pending" && f.from === me.id && f.to === u.id) ? "sent"
      : db.follows.some((f) => f.status === "pending" && f.to === me.id && f.from === u.id) ? "incoming" : "none";
    const out = { ...pub(u), bio: u.bio || "", relation, courses: isFriend ? u.courses : [], friendsCount: friendIds(u.id).size };
    if (isFriend) {
      const s = statsFor(u.id);
      out.stats = { xp: s.xp, level: s.level, streak: s.streak.current, longest: s.streak.longest, hoursWeek: s.hoursWeek, hoursAll: s.hoursAll };
      out.live = db.timers.some((t) => t.userId === u.id);
    }
    return send(res, 200, out), true;
  }

  // Search students by name or @username.
  if (req.method === "GET" && parts[1] === "users") {
    const q = (url.searchParams.get("q") || "").toLowerCase().trim();
    const friends = friendIds(me.id);
    const list = db.users
      .filter((u) => u.id !== me.id && u.name && (!q || u.name.toLowerCase().includes(q.replace(/^@/, "")) || (u.username || "").includes(q.replace(/^@/, ""))))
      .slice(0, 20)
      .map((u) => ({
        ...pub(u),
        relation: friends.has(u.id) ? "friend"
          : db.follows.some((f) => f.status === "pending" && f.from === me.id && f.to === u.id) ? "sent"
          : db.follows.some((f) => f.status === "pending" && f.to === me.id && f.from === u.id) ? "incoming" : "none",
      }));
    return send(res, 200, list), true;
  }

  if (req.method === "POST" && parts[1] === "follows" && parts.length === 2) {
    const b = await readBody(req);
    let to = b.userId;
    if (b.username) {
      const uname = String(b.username).trim().replace(/^@/, "").toLowerCase();
      const found = db.users.find((u) => u.username === uname);
      if (!found) return send(res, 404, { error: `No one with the username @${uname}.` }), true;
      to = found.id;
    }
    if (to === me.id) return send(res, 400, { error: "That's you! 😄" }), true;
    if (!userById(to)) return send(res, 400, { error: "User not found." }), true;
    if (friendIds(me.id).has(to)) return send(res, 200, { ok: true, status: "friends", user: pub(userById(to)) }), true;
    const exists = db.follows.find((f) => (f.from === me.id && f.to === to) || (f.from === to && f.to === me.id));
    if (exists) {
      if (exists.status === "pending" && exists.to === me.id) exists.status = "accepted"; // they asked you already
    } else {
      const f = { id: store.id(), from: me.id, to, status: "pending", createdAt: Date.now() };
      db.follows.push(f);
      // Demo: the seeded students (Maya, Leo, Jordan, Priya) accept from their Inbox after a few seconds.
      if (userById(to).seeded) setTimeout(() => { if (f.status === "pending") { f.status = "accepted"; store.save(); } }, 5000);
    }
    store.save();
    const f = db.follows.find((x) => (x.from === me.id && x.to === to) || (x.from === to && x.to === me.id));
    return send(res, 200, { ok: true, status: f.status === "accepted" ? "friends" : "sent", user: pub(userById(to)) }), true;
  }

  if (req.method === "PATCH" && parts[1] === "follows" && parts[2]) {
    const f = db.follows.find((x) => x.id === parts[2] && x.to === me.id && x.status === "pending");
    if (!f) return send(res, 404, { error: "Request not found." }), true;
    const action = (await readBody(req)).action;
    if (action === "accept") f.status = "accepted";
    else db.follows = db.follows.filter((x) => x !== f);
    store.save();
    return send(res, 200, { ok: true }), true;
  }

  // Leaderboard: you + friends, weekly or all-time, by XP or verified hours.
  if (req.method === "GET" && parts[1] === "leaderboard") {
    const period = url.searchParams.get("period") === "all" ? "all" : "week";
    const by = url.searchParams.get("by") === "hours" ? "hours" : "xp";
    const ids = [me.id, ...friendIds(me.id)];
    const rows = ids.map((uid) => {
      const s = statsFor(uid);
      const value = by === "xp" ? (period === "week" ? s.weekXp : s.xp) : period === "week" ? s.verifiedHoursWeek : s.verifiedHoursAll;
      return { user: pub(userById(uid)), value, level: s.level, streak: s.streak.current, me: uid === me.id };
    });
    rows.sort((a, b) => b.value - a.value);
    return send(res, 200, { period, by, rows }), true;
  }
  return false;
}

module.exports = { handle };
