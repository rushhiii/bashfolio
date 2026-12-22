// Runs before first paint: apply the saved theme so the page never flashes
// the default colours. Mirrors savedTheme() in themes.js, which modules use.
(function () {
  "use strict";
  var themes = ["aurora", "original", "espresso", "matrix", "synthwave", "bw", "academia", "paper"];
  var legacy = {
    "aurora.css": "aurora",
    "default.css": "original",
    "espresso.css": "espresso",
    "green.css": "matrix",
    "pink.css": "synthwave",
    "b&w.css": "bw",
    "academia.css": "academia",
  };
  var theme = "aurora";
  try {
    var saved = localStorage.getItem("bashfolio:theme");
    if (themes.indexOf(saved) >= 0) theme = saved;
    else if (legacy[localStorage.getItem("selectedTheme")]) theme = legacy[localStorage.getItem("selectedTheme")];
  } catch (e) {
    // Storage blocked: keep the default.
  }
  document.documentElement.setAttribute("data-theme", theme);
})();
