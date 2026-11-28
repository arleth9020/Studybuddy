// SECTION 1 (part 2): Campus map.
// One pin per UBC study spot: how many sessions are there and which friends are studying there now.
// Uses Leaflet + OpenStreetMap tiles (free, no API key).
const CampusMap = { map: null, markers: {} };

function pinHtml(n, live) {
  const color = live ? themeColor("--flame") : n ? themeColor("--brand") : "#94a3b8";
  const size = n || live ? 38 : 22;
  return `<div style="width:${size}px;height:${size}px;background:${color};border:3px solid white;border-radius:9999px;
    box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:white;
    font-weight:900;font-size:15px;font-family:Nunito,sans-serif">${n || live ? (live ? "🔥" : n) : ""}</div>`;
}

function popupHtml(place, sessions, live) {
  const sess = sessions.map((s) => {
    const btn = s.myRsvp === "host" || s.myRsvp === "going"
      ? (Date.now() >= s.startsAt - 15 * 60000 ? `<button onclick="checkIn('${s.id}')" class="mt-1 px-2 py-1 rounded-lg bg-bud-500 text-white text-xs font-extrabold">Check in</button>` : `<span class="text-xs font-bold text-bud-600">You're going ✓</span>`)
      : s.full ? `<span class="text-xs font-bold text-slate-400">Full</span>`
      : `<button onclick="rsvp('${s.id}','going')" class="mt-1 px-2 py-1 rounded-lg bg-sky2 text-white text-xs font-extrabold">Going</button>`;
    return `<div class="py-1.5 border-t">
      <div class="font-extrabold">${MODE_ICON[s.mode]} ${esc(s.course)}${s.topic ? ` · ${esc(s.topic)}` : ""}</div>
      <div class="text-xs text-slate-500">${s.status === "live" ? "● Live" : fmtTime(s.startsAt)} – ${fmtTime(s.endsAt)} · ${s.count}/${s.maxSize} · host ${esc(s.host.name)}</div>
      ${btn}</div>`;
  }).join("");
  const people = live.map((l) => `<div class="text-xs">${userLink(l.user)} · ${esc(l.course)}</div>`).join("");
  return `<div style="min-width:200px;font-family:Nunito,sans-serif">
    <div class="text-base font-black text-ink">📍 ${esc(place.name)}</div>
    ${people ? `<div class="mt-1 space-y-1"><div class="text-[11px] font-extrabold text-flame uppercase">Studying now</div>${people}</div>` : ""}
    ${sess || (people ? "" : '<div class="text-xs text-slate-400 mt-1">No sessions here yet.</div>')}
  </div>`;
}

App.section("map", {
  async render() {
    if (!window.L) {
      $("campusMap").innerHTML = '<div class="p-6 text-center text-slate-500">The map needs internet to load.</div>';
      return;
    }
    if (!CampusMap.map) {
      CampusMap.map = L.map("campusMap", { scrollWheelZoom: false }).setView([49.2652, -123.2525], 15);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: "&copy; OpenStreetMap contributors",
      }).addTo(CampusMap.map);
      $("mapLegend").innerHTML = `
        <span><span class="inline-block w-3 h-3 rounded-full align-middle" style="background:var(--brand)"></span> sessions (number)</span>
        <span><span class="inline-block w-3 h-3 rounded-full align-middle" style="background:var(--flame)"></span> friend studying now</span>
        <span><span class="inline-block w-3 h-3 rounded-full align-middle" style="background:#94a3b8"></span> study spot</span>`;
    }
    setTimeout(() => CampusMap.map.invalidateSize(), 50); // the tab was hidden until now

    const [sessions, live] = await Promise.all([App.api("GET", "/api/sessions"), App.api("GET", "/api/focus/live")]);
    for (const place of App.meta.places.filter((p) => p.lat)) { // "Other" buildings have no pin
      const here = sessions.filter((s) => s.placeId === place.id && s.status !== "ended");
      const liveHere = live.filter((l) => l.place && l.place.id === place.id);
      const icon = L.divIcon({ html: pinHtml(here.length, liveHere.length), className: "", iconSize: [38, 38], iconAnchor: [19, 19] });
      let m = CampusMap.markers[place.id];
      if (!m) {
        m = CampusMap.markers[place.id] = L.marker([place.lat, place.lng], { icon }).addTo(CampusMap.map);
        m.bindTooltip(place.name, { direction: "top", offset: [0, -16] });
        m.bindPopup("");
      } else m.setIcon(icon);
      m.setPopupContent(popupHtml(place, here, liveHere));
    }
  },
});
