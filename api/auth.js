// SHARED: UBC-only sign-in with a 6-digit one-time code.
// Hackathon shortcut: we don't send real email. The code is returned to the
// page (shown in a "demo" banner) and printed in the server console.
const crypto = require("crypto");
const store = require("./db");
const { send, readBody, clean } = require("./http");

const UBC = /^[a-z0-9._%+-]+@student\.ubc\.ca$/i;

async function handle(req, res, url) {
  const db = store.db;
  if (req.method === "POST" && url.pathname === "/api/auth/request") {
    const email = clean((await readBody(req)).email, 100).toLowerCase();
    if (!UBC.test(email)) return send(res, 400, { error: "Use your @student.ubc.ca email." }), true;
    const code = String(crypto.randomInt(100000, 1000000));
    db.codes[email] = { code, expires: Date.now() + 10 * 60000 };
    console.log(`[sign-in] code for ${email}: ${code}`);
    return send(res, 200, { ok: true, demoCode: code }), true;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/verify") {
    const b = await readBody(req);
    const email = clean(b.email, 100).toLowerCase();
    const c = db.codes[email];
    if (!c || c.expires < Date.now() || c.code !== clean(b.code, 6)) return send(res, 400, { error: "That code didn't match. Try again." }), true;
    delete db.codes[email];
    let user = db.users.find((u) => u.email === email);
    if (!user) {
      user = { id: store.id(), email, name: "", username: "", faculty: "", year: null, courses: [], createdAt: Date.now() };
      db.users.push(user);
      // Demo: two seeded students send you friend requests so you can try accepting.
      for (const name of ["Maya", "Leo"]) {
        const s = db.users.find((u) => u.seeded && u.name.startsWith(name));
        if (s) db.follows.push({ id: store.id(), from: s.id, to: user.id, status: "pending", createdAt: Date.now() });
      }
    }
    const token = crypto.randomBytes(24).toString("hex");
    db.tokens[token] = user.id;
    store.save();
    return send(res, 200, { token, needsProfile: !user.name || !user.username }), true;
  }
  return false;
}

module.exports = { handle };
