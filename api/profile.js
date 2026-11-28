// SECTION 3: Profile — your study record (only you see it).
const store = require("./db");
const { send, readBody, clean, auth } = require("./http");
const { statsFor } = require("./focus");

async function handle(req, res, url) {
  const db = store.db;
  if (req.method === "GET" && url.pathname === "/api/meta") {
    return send(res, 200, { courses: store.COURSES, places: store.PLACES, modes: store.MODES }), true;
  }
  if (url.pathname !== "/api/me") return false;
  const me = auth(req, res);
  if (!me) return true;

  if (req.method === "PUT") {
    const b = await readBody(req);
    const name = clean(b.name, 40);
    if (!name) return send(res, 400, { error: "Add your name." }), true;
    const username = clean(b.username, 21).replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_.]{3,20}$/.test(username)) return send(res, 400, { error: "Username: 3–20 letters, numbers, _ or ." }), true;
    if (db.users.some((u) => u !== me && u.username === username)) return send(res, 409, { error: `@${username} is taken. Try another.` }), true;
    me.name = name;
    me.username = username;
    if (b.photo === null || b.photo === "") me.photo = "";
    else if (typeof b.photo === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(b.photo) && b.photo.length < 400000) me.photo = b.photo;
    me.faculty = clean(b.faculty, 40);
    me.year = Math.min(6, Math.max(1, Math.round(Number(b.year) || 1)));
    if (typeof b.avatar === "string" && b.avatar.length <= 8) me.avatar = b.avatar;
    if (["green", "purple", "sky", "orange", "pink", "teal", "rose", "amber"].includes(b.color)) me.color = b.color;
    if (/^[a-z]{3,12}$/.test(b.theme || "")) me.theme = b.theme;
    if (b.bio !== undefined) me.bio = clean(b.bio, 140);
    me.courses = (Array.isArray(b.courses) ? b.courses : []).filter((c) => store.COURSES.includes(c)).slice(0, 8);
    store.save();
  }
  if (req.method === "GET" || req.method === "PUT") {
    const logs = db.logs.filter((l) => l.userId === me.id).sort((a, b) => b.endedAt - a.endedAt);
    const byCourse = {};
    for (const l of logs) byCourse[l.course] = (byCourse[l.course] || 0) + l.focusMin;
    return send(res, 200, {
      inbox: db.follows.filter((f) => f.to === me.id && f.status === "pending").length
        + db.notifications.filter((n) => n.userId === me.id && !n.read).length,
      // The newest few notifications, so the page can toast new ones.
      latest: db.notifications.filter((n) => n.userId === me.id).slice(-5).map((n) => ({ id: n.id, text: n.text, type: n.type })),
      user: { id: me.id, email: me.email, name: me.name, username: me.username || "", photo: me.photo || "", faculty: me.faculty, year: me.year, courses: me.courses, avatar: me.avatar || "capy", color: me.color || "green", bio: me.bio || "", theme: me.theme || "classic" },
      stats: statsFor(me.id),
      byCourse,
      recent: logs.slice(0, 8),
    }), true;
  }
  return false;
}

module.exports = { handle };
