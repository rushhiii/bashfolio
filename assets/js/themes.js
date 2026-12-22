// The themes. Colours live in terminal.css under [data-theme]; this list
// names them for the menu and the `theme` command.
"use strict";

export const THEMES = [
  { id: "aurora", name: "Aurora" },
  { id: "original", name: "Original" },
  { id: "espresso", name: "Espresso" },
  { id: "matrix", name: "Matrix" },
  { id: "synthwave", name: "Synthwave" },
  { id: "bw", name: "B&W" },
  { id: "academia", name: "Academia" },
  { id: "paper", name: "Paper" },
];

export const DEFAULT_THEME = "aurora";
export const THEME_KEY = "bashfolio:theme";

// Theme files saved by the first version of the site, by their old names.
const LEGACY = {
  "aurora.css": "aurora",
  "default.css": "original",
  "espresso.css": "espresso",
  "green.css": "matrix",
  "pink.css": "synthwave",
  "b&w.css": "bw",
  "academia.css": "academia",
};

export function findTheme(query) {
  if (!query) return null;
  const q = query.toLowerCase().replace(/\s+/g, "");
  return THEMES.find((t) => t.id === q || t.name.toLowerCase().replace(/\s+/g, "") === q) ?? null;
}

export function savedTheme(storage) {
  try {
    const saved = storage.getItem(THEME_KEY);
    if (findTheme(saved)) return saved;
    const legacy = LEGACY[storage.getItem("selectedTheme")];
    if (legacy) return legacy;
  } catch {
    // Storage can be blocked (private mode, file://); fall back to the default.
  }
  return DEFAULT_THEME;
}
