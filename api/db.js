// SHARED: the in-memory database, saved to data.json so a restart keeps data.
// Delete data.json (or run `node server.js --reset`) to start fresh with demo data.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const FILE = path.join(__dirname, "..", "data.json");
const TZ = "America/Vancouver";
const DAY = 86400000;
const id = () => crypto.randomUUID();
const dayKey = (t = Date.now()) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD

const COURSES = [
  "CPSC 110", "CPSC 121", "CPSC 210", "MATH 100", "MATH 101", "MATH 200", "MATH 221",
  "PHYS 117", "PHYS 118", "CHEM 121", "CHEM 123", "BIOL 112", "BIOL 121", "ECON 101",
  "ECON 102", "PSYC 101", "PSYC 102", "STAT 200", "COMM 101", "ENGL 110", "WRDS 150",
  "APSC 100", "EOSC 114", "ASTR 102", "SOCI 100", "POLI 100", "PHIL 120", "GEOG 121",
];

const PLACES = [
  { id: "ikb", name: "IKB Learning Centre", building: "Irving K. Barber", lat: 49.2677, lng: -123.2525 },
  { id: "koerner", name: "Koerner Library", building: "Koerner", lat: 49.2669, lng: -123.255 },
  { id: "nest", name: "AMS Nest", building: "The Nest", lat: 49.2665, lng: -123.2497 },
  { id: "woodward", name: "Woodward Library", building: "Woodward", lat: 49.2643, lng: -123.2474 },
  { id: "icics", name: "ICICS / CS Building", building: "ICICS", lat: 49.2612, lng: -123.2489 },
  { id: "life", name: "Life Building", building: "UBC Life", lat: 49.2675, lng: -123.2499 },
  { id: "buchanan", name: "Buchanan Tower", building: "Buchanan", lat: 49.2692, lng: -123.2545 },
  { id: "fsc", name: "Forestry Sciences Centre", building: "Forestry", lat: 49.2604, lng: -123.2489 },
  { id: "asian", name: "Asian Centre", building: "Asian Centre", lat: 49.268, lng: -123.2585 },
  { id: "chem", name: "Chemistry Building", building: "Chemistry", lat: 49.2661, lng: -123.2531 },
  { id: "other", name: "Other", building: "Other" }, // user types the building
];

// Where a session is: a listed spot, or the building the host typed for "Other".
function placeFor(s) {
  if (!s) return null;
  if (s.placeId === "other") return { id: "other", name: s.placeDetail || "Other building", other: true };
  return PLACES.find((p) => p.id === s.placeId) || null;
}

const MODES = {
  silent: "Silent study",
  collab: "Collaborative study",
  exam: "Exam preparation",
  assignment: "Assignment help",
  casual: "Casual study",
};

let db = null;

function empty() {
  return { users: [], tokens: {}, codes: {}, follows: [], sessions: [], timers: [], logs: [], notifications: [], demoSpeed: 1 };
}

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => fs.writeFile(FILE, JSON.stringify(db), () => {}), 300);
}

function seed() {
  db = empty();
  const mk = (name, username, faculty, year, courses, avatar, color, bio) => {
    const u = { id: id(), email: `${username.replace(".", "")}@student.ubc.ca`, name, username, faculty, year, courses, avatar, color, bio, createdAt: Date.now() - 30 * DAY, seeded: true };
    db.users.push(u);
    return u;
  };
  const maya = mk("Maya Patel", "mayap", "Science", 1, ["MATH 100", "CPSC 110", "CHEM 121"], "🦊", "orange", "Math nerd. Always at IKB L3.");
  const leo = mk("Leo Chen", "leo.chen", "Science", 1, ["MATH 100", "PHYS 117"], "🐼", "sky", "Physics + coffee");
  const jordan = mk("Jordan Kim", "jordank", "Applied Science", 2, ["CPSC 110", "APSC 100"], "🤖", "purple", "Future engineer");
  const priya = mk("Priya Singh", "priya.s", "Arts", 1, ["PSYC 101", "ECON 101"], "🌸", "pink", "Silent study fan");
  const all = [maya, leo, jordan, priya];
  for (const a of all) for (const b of all) if (a.id < b.id) db.follows.push({ id: id(), from: a.id, to: b.id, status: "accepted", createdAt: Date.now() });

  // Past study logs so streaks and leaderboards have data.
  const pastLog = (u, daysAgo, hours, course, verified = true) => {
    const end = Date.now() - daysAgo * DAY - 2 * 3600000;
    db.logs.push({ id: id(), userId: u.id, sessionId: null, course, topic: "", kind: "pomodoro",
      startedAt: end - hours * 3600000 * 1.15, endedAt: end, focusMin: Math.round(hours * 60),
      xp: xpFor(hours * 60), verified, feeling: "productive", day: dayKey(end), with: [] });
  };
  [1, 2, 3, 4, 5, 6].forEach((d, i) => pastLog(maya, d, 1.5 + (i % 3) * 0.5, "MATH 100"));
  [1, 2, 4, 5].forEach((d) => pastLog(leo, d, 2, "PHYS 117"));
  [1, 2].forEach((d) => pastLog(jordan, d, 1, "CPSC 110"));
  [1, 3].forEach((d) => pastLog(priya, d, 3, "PSYC 101"));

  const now = Date.now();
  const s = (host, o) => db.sessions.push({ id: id(), hostId: host.id, createdAt: now, status: "scheduled", rsvps: {}, ...o });
  s(maya, { course: "MATH 100", topic: "Taylor polynomials", placeId: "ikb", placeDetail: "Level 3, by the windows",
    startsAt: now - 20 * 60000, endsAt: now + 100 * 60000, minSize: 2, maxSize: 4, mode: "exam", visibility: "friends",
    notes: "Doing practice midterm 2", rsvps: { [leo.id]: "going" } });
  s(jordan, { course: "CPSC 110", topic: "Recursion and trees", placeId: "icics", placeDetail: "Room X150",
    startsAt: now + 40 * 60000, endsAt: now + 160 * 60000, minSize: 2, maxSize: 3, mode: "collab", visibility: "friends",
    notes: "", rsvps: {} });
  s(priya, { course: "PSYC 101", topic: "Chapter 6 memory", placeId: "koerner", placeDetail: "Silent floor",
    startsAt: now + 90 * 60000, endsAt: now + 210 * 60000, minSize: 1, maxSize: 5, mode: "silent", visibility: "friends",
    notes: "Bring headphones", rsvps: {} });

  // Leo is studying right now (shows in "Live now").
  db.timers.push({ id: id(), userId: leo.id, sessionId: db.sessions[0].id, course: "MATH 100", topic: "Taylor polynomials",
    kind: "pomodoro", startedAt: now - 80 * 60000, speed: 1 });
  save();
}

function load(reset) {
  if (!reset && fs.existsSync(FILE)) {
    try {
      db = { ...empty(), ...JSON.parse(fs.readFileSync(FILE, "utf8")) };
      return;
    } catch {}
  }
  seed();
}

// ---- Notifications (shown in the Inbox and as a toast) ----
function notify(userId, actorId, type, text, sessionId = null) {
  if (!userId || userId === actorId) return;
  db.notifications.push({ id: id(), userId, actorId, type, text, sessionId, read: false, createdAt: Date.now() });
  if (db.notifications.length > 500) db.notifications.splice(0, db.notifications.length - 500);
  save();
}

// ---- XP rules (spec section 8) ----
// Hour k of an unbroken block earns 10*k XP; partial hours count pro rata.
function xpFor(focusMin) {
  const n = focusMin / 60;
  const k = Math.floor(n);
  return Math.round(10 * (k * (k + 1)) / 2 + (n - k) * 10 * (k + 1));
}

const level = (xp) => {
  // Level L needs 50 * L * (L - 1) XP: 0, 100, 300, 600, 1000...
  let L = 1;
  while (xp >= 50 * (L + 1) * L) L++;
  const cur = 50 * L * (L - 1), next = 50 * (L + 1) * L;
  return { level: L, into: xp - cur, needed: next - cur };
};

module.exports = {
  get db() { return db; }, save, placeFor, notify, load, id, dayKey, DAY, TZ, COURSES, PLACES, MODES, xpFor, level,
};
