// SHARED: helpers used by every API section.
const store = require("./db");

function send(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (c) => {
      body += c;
      if (body.length > 6e5) req.destroy(); // room for a small profile photo
    });
    req.on("end", () => {
      try { resolve(JSON.parse(body || "{}")); } catch { resolve({}); }
    });
  });
}

const clean = (s, max = 80) => String(s || "").trim().slice(0, max);

// Returns the signed-in user, or sends 401 and returns null.
function auth(req, res) {
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  const userId = store.db.tokens[token];
  const user = userId && store.db.users.find((u) => u.id === userId);
  if (!user) { send(res, 401, { error: "Please sign in." }); return null; }
  return user;
}

// Friends = an accepted follow in either direction.
function friendIds(userId) {
  const ids = new Set();
  for (const f of store.db.follows) {
    if (f.status !== "accepted") continue;
    if (f.from === userId) ids.add(f.to);
    if (f.to === userId) ids.add(f.from);
  }
  return ids;
}

const userById = (uid) => store.db.users.find((u) => u.id === uid);
const pub = (u) => u && { id: u.id, name: u.name, username: u.username || "", faculty: u.faculty, year: u.year, avatar: u.avatar || "capy", color: u.color || "green", bio: u.bio || "", photo: u.photo || "" };

module.exports = { send, readBody, clean, auth, friendIds, userById, pub };
