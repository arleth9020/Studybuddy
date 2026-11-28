// SHARED: app themes. Each palette sets CSS variables that Tailwind colours point to
// (bud-* = main buttons, sky2 = second colour, flame = highlights, brand = header, page = background).
const THEMES = {
  classic: { label: "StudyBud", colors: ["#6b21a8", "#4cb51d", "#1cb0f6", "#ff7a1a"], brand: "#6b21a8", primary: "#4cb51d", secondary: "#1cb0f6", accent: "#ff7a1a", bg: "#f1f5f9" },
  blossom: { label: "Blossom", colors: ["#E8AAB0", "#F7D0CC", "#DE8B8B", "#C6B8D0"], brand: "#DE8B8B", primary: "#DE8B8B", secondary: "#9d8bb0", accent: "#d0707c", bg: "#F7D0CC" },
  cactus: { label: "Cactus", colors: ["#3F4A3C", "#8F9A88", "#F2EDDC", "#B9A996"], brand: "#3F4A3C", primary: "#6f7c68", secondary: "#9a8a76", accent: "#3F4A3C", bg: "#F2EDDC" },
  fruity: { label: "Fruity", colors: ["#B03C7C", "#EE7A45", "#F8D547", "#7E8529"], brand: "#B03C7C", primary: "#7E8529", secondary: "#EE7A45", accent: "#B03C7C", bg: "#F8D547" },
  autumn: { label: "Autumn", colors: ["#8E2419", "#C7712E", "#EEAD5A", "#625326"], brand: "#8E2419", primary: "#C7712E", secondary: "#625326", accent: "#8E2419", bg: "#EEAD5A" },
  rust: { label: "Rust", colors: ["#CE6A27", "#F2A541", "#727690", "#6A1E10"], brand: "#6A1E10", primary: "#CE6A27", secondary: "#727690", accent: "#CE6A27", bg: "#F2A541" },
  mermade: { label: "Mermade", colors: ["#4096C8", "#8269AC", "#E7A7C8", "#93CCC6"], brand: "#8269AC", primary: "#4096C8", secondary: "#8269AC", accent: "#c46f9c", bg: "#93CCC6" },
  evening: { label: "Evening", colors: ["#6680D2", "#3F3D78", "#A8658F", "#F09E92"], brand: "#3F3D78", primary: "#6680D2", secondary: "#A8658F", accent: "#e07a6c", bg: "#F09E92" },
  bruised: { label: "Bruised", colors: ["#6E5A70", "#8A8B9A", "#D48C8E", "#CFBFB6"], brand: "#6E5A70", primary: "#c27578", secondary: "#8A8B9A", accent: "#6E5A70", bg: "#CFBFB6" },
};

function applyTheme(name) {
  const t = THEMES[name] || THEMES.classic;
  const mix = (c, pct, other) => `color-mix(in srgb, ${c} ${pct}%, ${other})`;
  const vars = {
    "--brand": t.brand,
    "--bud-50": mix(t.primary, 10, "white"),
    "--bud-100": mix(t.primary, 22, "white"),
    "--bud-400": mix(t.primary, 75, "white"),
    "--bud-500": mix(t.primary, 90, "black"),
    "--bud-600": mix(t.primary, 75, "black"),
    "--bud-700": mix(t.primary, 60, "black"),
    "--sky2": mix(t.secondary, 90, "black"),
    "--flame": mix(t.accent, 85, "black"),
    "--page": mix(t.bg, 22, "white"),
  };
  for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(k, v);
  try { localStorage.setItem("sb-theme", name); } catch {}
  window.currentTheme = THEMES[name] ? name : "classic";
}

// Read a theme colour for places that need a real value (e.g. map pins).
const themeColor = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || "#6b21a8";

try { applyTheme(localStorage.getItem("sb-theme") || "classic"); } catch { applyTheme("classic"); }
