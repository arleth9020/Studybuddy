# StudyBud 🦉

Strava for studying, with game energy, for UBC students. Mascot: Capy the capybara (`public/capybara.svg`). Post where and when you're studying, friends join you, every focus hour earns XP, and your streak and leaderboard keep you coming back.

Built for the WiCS Vibe-Code-a-Thon ("Hack to the Future", Useful stream). See [TEAM.md](TEAM.md) for the 4 sections and who owns what.

## Run it

Needs Node.js 18+. No packages to install.

```
node server.js          # http://localhost:3000
node server.js --reset  # wipe data.json and reload the demo data
```

Sign in with any `name@student.ubc.ca` email, then pick your full name and @username. Demo students: @mayap, @leo.chen, @jordank, @priya.s (they accept friend requests after about 5 seconds). Email sending isn't wired up yet, so the 6-digit code shows on screen.

ACCES IT HERE:
https://studybud-ecru.vercel.app

## What works (spec MVP)

- UBC-only sign-in with a one-time code, profile setup (name, faculty, year, courses)
- Usernames (@alexng) and full names. **+ Add friend** by username; the friend accepts in their **Inbox** tab (badge shows new requests). Search by name or @username.
- Host notifications: when someone RSVPs Going / Maybe, leaves, or checks in to your session, you get a toast and an entry in your Inbox (with badge). Demo: a seeded friend joins your new session about 8 seconds after you post it.
- Tap any name to open their profile: friends see XP, level, streak, hours, faculty, year, courses and bio
- Post a session: course, topic, UBC study spot + detail (pick **Other** to type any building), start/end, min/max group size, study mode, visibility (Friends / Only me), notes
- Feed with study-mode tabs, RSVP Going / Maybe, live attendance ("3/4 going", "Full"), "Live now" strip of friends studying
- Focus timer: Pomodoro (25/5, long break after 4), Active (45 study / 5 walk), Free. Check in to a session to get verified hours.
- XP from the spec: hour k of a block earns 10 × k (10, 30, 60, 100…), partial hours pro rata, +20% group bonus
- Streaks: a day counts with 25+ focus minutes (Vancouver time)
- Levels, "How did you feel?", summary card with confetti
- Friends leaderboard: this week / all time, by XP or verified hours
- Profile: level progress, XP, streak, hours (7 days / all time), hours by course, recent sessions
- Customize: profile picture upload, avatar emoji (or Capy), colour, bio, courses (✏️ Edit profile), and 9 app themes (StudyBud, Blossom, Cactus, Fruity, Autumn, Rust, Mermade, Evening, Bruised)
- Campus map (Leaflet + OpenStreetMap): a pin per UBC study spot with session counts and friends studying now; tap to RSVP or check in
- **Demo speed** toggle on the Focus tab: timers run 60x faster so you can show XP and streaks live

## Differences from the spec (hackathon shortcuts)

| Spec | Here |
| --- | --- |
| Next.js + Supabase on Vercel | Plain Node.js server, data in `data.json` |
| Email OTP via Supabase Auth | Code shown on screen (demo) |
| Supabase Realtime | The page refreshes every 3 seconds |
| Check-in within 150 m by GPS | Check-in button, no location check |
| Heartbeat every 5 min, pauses | Not yet |
| Friends map with live GPS-free pins | Map shows spots with sessions and friends checked in there |
| Synced group timers, challenges, SOS, recaps (v2+) | Not yet |
| Friends = accepted follows | An accepted request in either direction makes you friends |

## Code layout

```
server.js            routes /api/* to the sections below and serves public/
api/db.js            data store, demo data, XP and level rules     (shared)
api/http.js          helpers: auth, friends, JSON                 (shared)
api/auth.js          UBC email + code sign-in                     (shared)
api/sessions.js      Section 1  Sessions
api/focus.js         Section 2  Focus timer, XP, streaks
api/profile.js       Section 3  Profile
api/social.js        Section 4  Friends and leaderboard
public/index.html    all screens, marked <!-- SECTION n -->
public/js/common.js  helpers, sign-in, tabs, avatars (shared)
public/js/theme.js   the 9 colour themes (shared)
public/js/map.js     campus map (Section 1)
public/js/<section>.js   one file per section
```
