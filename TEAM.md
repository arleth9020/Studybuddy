# Who owns what

StudyBud is split into the spec's 4 things a user can do. Each section has its own files, so teammates don't hit merge conflicts. Write your name next to yours.

| # | Section | Owner | Backend | Front end |
| --- | --- | --- | --- | --- |
| 1 | Find or host a session | _____ | `api/sessions.js` | `public/js/sessions.js`, `public/js/map.js` |
| 2 | Focus and track (timer, XP, streaks) | _____ | `api/focus.js` | `public/js/focus.js` |
| 3 | Profile (your study record) | _____ | `api/profile.js` | `public/js/profile.js` |
| 4 | Compete and connect (friends, leaderboard) | _____ | `api/social.js` | `public/js/social.js` (Friends, Inbox, friend profiles) |

Shared (tell the team before changing): `server.js`, `api/db.js`, `api/http.js`, `api/auth.js`, `public/js/common.js`, `public/js/theme.js`, `public/js/start.js`. In `public/index.html`, edit only inside your `<!-- SECTION n -->` block.

## How the pieces connect

- Front end: each section calls `App.section("name", { render })`. `render()` runs when the tab opens and every 3 seconds. Use `App.api(method, url, body)`, `App.toast()`, `App.confetti()`, `App.openModal(html)`, `App.me`, `App.meta` (courses, places, modes).
- Back end: each `api/*.js` exports `handle(req, res, url)` and returns `true` if it answered. `auth(req, res)` gives the signed-in user.
- XP and level rules live in `api/db.js` (`xpFor`, `level`). The timer plan lives in `api/focus.js` (`PLANS`). `public/js/focus.js` has a copy so the screen matches.

## Next ideas per section (from the spec, if you have time)

1. Host can edit a session; "needs N more" nudges; a course filter.
2. Challenges with 2x/3x multipliers ("Study 2 hours straight"); badges at 7-day streak and 100 hours.
3. Study goals checklist; exam countdown.
4. Kudos on finished sessions; Study SOS ("I'm stuck on Taylor polynomials").

## Demo script (about 4 minutes)

Before: `node server.js --reset`. Open http://localhost:3000.

1. **Sign up (30 s).** Type `sam@student.ubc.ca`. Show that a Gmail address is refused. Enter the code, then your full name, @username and courses. Capy says hi.
2. **Friends (45 s).** Inbox tab (badge 2): accept Maya and Leo. Friends tab: **+ Add friend** → `@jordank`. A few seconds later Jordan accepts. Tap Maya's name to see her profile: XP, streak, courses, bio.
3. **Sessions (60 s).** Sessions tab: "Live now" shows Leo studying at IKB. Tap the Exam preparation tab. Tap **Going** on Maya's MATH 100 session: "3/4 going". Tap **+ New session** and post one. About 8 seconds later a toast pops up: "Maya joined your session 🎉", and it lands in your Inbox.
4. **Focus (60 s).** Focus tab: turn on **Demo speed**. Go back and tap **Check in & focus** on Maya's session. The Pomodoro runs, and XP ticks up. After about 30 seconds, tap **Finish**, then "Super productive". Show the summary: XP with the +20% group bonus, "Streak extended 0 → 1", "Studied with Maya, Leo", confetti.
5. **Map, profile and leaderboard (45 s).** Map tab: tap the 🔥 pin at IKB to see Leo studying and Maya's session. Profile: ✏️ Edit profile, pick an avatar, colour and bio. Switch the app theme (try Evening). Then show your rank on the leaderboard.
6. **Wrap up (30 s).** The XP rule (10, 30, 60, 100: longer blocks earn more), privacy by design (stats only for you, friends-only visibility), and the roadmap: Study SOS, friends map, recaps.

To show two people live, open a second browser (or incognito) and sign in as another `@student.ubc.ca` email.
