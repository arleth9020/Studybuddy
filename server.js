// StudyBud: tiny Node.js server with no dependencies.
// Run: node server.js   (add --reset to wipe data.json and reload demo data)
const http = require("http");
const fs = require("fs");
const path = require("path");
const store = require("./api/db");
const { send } = require("./api/http");

store.load(process.argv.includes("--reset"));

const routes = [
  require("./api/auth"), // shared: sign-in
  require("./api/sessions"), // Section 1: sessions
  require("./api/focus"), // Section 2: focus timer, XP, streaks
  require("./api/profile"), // Section 3: profile
  require("./api/social"), // Section 4: friends, leaderboard
];

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) {
      try {
        for (const r of routes) if (res.writableEnded || (await r.handle(req, res, url))) return;
        if (!res.writableEnded) send(res, 404, { error: "Not found" });
      } catch (e) {
        console.error(e);
        if (!res.writableEnded) send(res, 500, { error: "Server error" });
      }
      return;
    }
    const file = path.normalize(path.join(PUBLIC, url.pathname === "/" ? "index.html" : url.pathname));
    if (!file.startsWith(PUBLIC)) return send(res, 403, { error: "Forbidden" });
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, { error: "Not found" });
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  })
  .listen(PORT, () => console.log(`StudyBud running at http://localhost:${PORT}`));
