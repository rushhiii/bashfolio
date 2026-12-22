// The terminal in the page: prompt, output, keys, themes and the first
// screen. Commands and parsing live in their own modules.
"use strict";

import { tokenize, History, complete, closest } from "./shell.js";
import { COMMANDS, startup } from "./commands.js";
import { buildFs, format, lookup, resolve } from "./fs.js";
import { PROFILE } from "./profile.js";
import { ART } from "./art.js";
import { THEMES, findTheme, savedTheme, THEME_KEY } from "./themes.js";
import { h, toHtml, cmd } from "./html.js";
import { browserName, osName, since } from "./system.js";

const $ = (sel, root = document) => root.querySelector(sel);
const root = document.documentElement;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const coarse = matchMedia("(hover: none) and (pointer: coarse)");

const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage blocked: the session still works, it just isn't remembered.
    }
  },
};

const HISTORY_KEY = "bashfolio:history";

const el = {
  terminal: $("#terminal"),
  log: $("#log"),
  prompt: $("#prompt"),
  ps1: $("#ps1"),
  input: $("#cmd"),
  before: $(".m-before"),
  caret: $(".m-caret"),
  after: $(".m-after"),
  ghost: $(".m-ghost"),
  mirror: $(".mirror"),
  themeButton: $("#theme-button"),
  themeSwatch: $("#theme-button .swatch"),
  themeMenu: $("#theme-menu"),
  quick: $("#quick"),
  favicon: $("#favicon"),
  themeColor: $('meta[name="theme-color"]'),
};

// ---------------------------------------------------------------- state

const fs = buildFs(PROFILE, ART);
const history = new History(store.get(HISTORY_KEY, []));
const startedAt = Date.now();
let cwd = [...fs.home];
let prevCwd = null;
let theme = root.dataset.theme || savedTheme(localStorage);
let commandsRun = 0;
let busy = false;
let closed = false;
let asking = null; // { resolve, reject, mask }
let controller = null;
let typingTimer = 0;

const byName = new Map();
for (const c of COMMANDS) {
  byName.set(c.name, c);
  for (const a of c.aliases ?? []) byName.set(a, c);
}
const find = (name) => byName.get(String(name).toLowerCase()) ?? null;

// ---------------------------------------------------------------- output

const pending = [];
let flushQueued = false;

function node(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = toHtml(html);
  return n;
}

function queue(n) {
  pending.push(n);
  if (!flushQueued) {
    flushQueued = true;
    requestAnimationFrame(flush);
  }
}

/** Append queued lines in one frame, each fading in a few ms after the last. */
// Each line types out over TYPE_MS, LINE_MS after the one before, as in the
// first version; long output speeds up so it never takes more than MAX_MS.
const TYPE_MS = 500;
const LINE_MS = 80;
const MAX_MS = 1200;
let revealTimer = 0;

function flush() {
  flushQueued = false;
  const nodes = pending.splice(0);
  if (!nodes.length) return;
  const typed = nodes.filter((n) => !n.matches(".echo"));
  const step = reducedMotion.matches ? 0 : Math.min(LINE_MS, MAX_MS / typed.length);
  if (step) {
    typed.forEach((n, i) => {
      n.style.setProperty("--d", `${Math.round(i * step)}ms`);
      n.classList.add("in");
    });
    holdPrompt((typed.length - 1) * step + TYPE_MS);
  }
  const frag = document.createDocumentFragment();
  frag.append(...nodes);
  el.log.append(frag);
  for (const n of nodes) for (const pre of n.matches(".art") ? [n] : n.querySelectorAll(".art")) fitArt(pre);
  scrollToEnd();
}

/** Keep the prompt out of sight until the lines above it have typed out. */
function holdPrompt(ms) {
  el.prompt.classList.add("is-revealing");
  clearTimeout(revealTimer);
  revealTimer = setTimeout(() => {
    el.prompt.classList.remove("is-revealing");
    scrollToEnd();
  }, ms);
}

/** Finish all typing at once: the reader is typing, so stop making them wait. */
function settle() {
  if (pending.length) flush();
  for (const n of el.log.querySelectorAll(".in")) n.classList.remove("in");
  clearTimeout(revealTimer);
  el.prompt.classList.remove("is-revealing");
}

function scrollToEnd() {
  const s = document.scrollingElement;
  s.scrollTop = s.scrollHeight;
}

/** Art lines mark highlighted runs with \u0001 … \u0002; balance them per block. */
function artHtml(lines) {
  let open = false;
  const out = lines.map((line) => {
    let s = "";
    for (const part of line.split(/([\u0001\u0002])/)) {
      if (part === "\u0001") {
        if (!open) s += '<b class="hl">';
        open = true;
      } else if (part === "\u0002") {
        if (open) s += "</b>";
        open = false;
      } else s += toHtml(part);
    }
    return s;
  });
  return out.join("\n") + (open ? "</b>" : "");
}

const width = (line) => [...line.replace(/[\u0001\u0002]/g, "")].length;

/**
 * Size art so it fits the log, with each column (0.6em) a whole number of
 * device pixels. Chromium still antialiases the edge of every block glyph,
 * which draws hairline seams through solid letters, so block art overlaps
 * its columns by one device pixel and is scaled back to its true width.
 */
const BLOCKS = /[█▓▒▀▄▌▐]/;
const MIN_ART = 4.5;

function fitArt(pre) {
  const base = parseFloat(getComputedStyle(document.body).fontSize);
  const cols = Number(pre.style.getPropertyValue("--cols")) || 8;
  const dpr = devicePixelRatio || 1;
  const fit = Math.min(base, el.log.clientWidth / (cols * 0.6));
  const size = Math.max(MIN_ART, Math.floor(fit * 0.6 * dpr) / (0.6 * dpr));
  pre.style.setProperty("--art-fs", `${size}px`);
  // neofetch: write the details over the logo only while it is big enough to read.
  const fetch = pre.closest(".fetch");
  if (fetch) {
    fetch.style.setProperty("--fetch-fs", `${size}px`);
    fetch.classList.toggle("stacked", size < 10);
  }
  const overlap = 1 / dpr;
  const column = size * 0.6;
  if (BLOCKS.test(pre.textContent) && fit >= MIN_ART && column > overlap * 3) {
    pre.style.setProperty("--art-ls", `${-overlap}px`);
    pre.style.setProperty("--art-sx", String(column / (column - overlap)));
  } else {
    pre.style.removeProperty("--art-ls");
    pre.style.removeProperty("--art-sx");
  }
}

new ResizeObserver(() => {
  for (const pre of el.log.querySelectorAll(".art")) fitArt(pre);
}).observe(el.log);

const io = {
  print(content, cls = "") {
    queue(node("div", `line ${cls}`.trim(), content));
  },
  blank() {
    queue(node("div", "line blank", ""));
  },
  error(content) {
    queue(node("div", "line error", content));
  },
  rows(rows, cls = "") {
    const cols = Math.max(...rows.map((r) => r.length));
    const grid = node("div", `rows c${cols} ${cls}`.trim());
    for (const r of rows) {
      for (let i = 0; i < cols; i++) grid.append(node("div", "cell", r[i] ?? ""));
    }
    queue(grid);
  },
  list(items) {
    const n = node("div", "list");
    for (const item of items) n.append(node("span", "", item));
    queue(n);
  },
  pre(lines) {
    queue(node("pre", "plain", h`${lines.map((l, i) => [i ? "\n" : "", l])}`));
  },
  art(lines, { label = "ASCII art", cls = "" } = {}) {
    const pre = node("pre", `art ${cls}`.trim());
    pre.innerHTML = artHtml(lines);
    pre.setAttribute("role", "img");
    pre.setAttribute("aria-label", label);
    pre.style.setProperty("--cols", Math.max(...lines.map(width)));
    queue(pre);
  },
  /** neofetch: the logo, with the details written into its empty corner. */
  fetch(logo, info) {
    const wrap = node("div", "fetch");
    wrap.style.setProperty("--row", logo.corner.row);
    wrap.style.setProperty("--col", logo.corner.col);
    const pre = node("pre", "art logo");
    pre.innerHTML = artHtml(logo.lines);
    pre.style.setProperty("--cols", Math.max(...logo.lines.map(width)));
    pre.setAttribute("aria-hidden", "true");
    const list = node("div", "fetch-info");
    for (const i of info) list.append(node("div", "line", i));
    wrap.append(pre, list);
    queue(wrap);
  },
  open(url, { sameTab = false } = {}) {
    if (sameTab) {
      window.location.href = url;
      return;
    }
    const tab = window.open(url, "_blank", "noopener");
    if (tab === null && !/^mailto:/.test(url)) {
      io.print(h`Your browser kept the new tab from opening. <a href="${url}" target="_blank" rel="noopener noreferrer">Open it here</a>.`);
    }
  },
  async copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  },
  sleep(ms) {
    const signal = controller?.signal;
    return new Promise((resolveSleep, reject) => {
      const t = setTimeout(resolveSleep, reducedMotion.matches ? Math.min(ms, 30) : ms);
      signal?.addEventListener("abort", () => {
        clearTimeout(t);
        reject(new DOMException("Interrupted", "AbortError"));
      });
    });
  },
  ask(label, { mask = false } = {}) {
    return new Promise((resolveAsk, reject) => {
      asking = { resolve: resolveAsk, reject, mask, label };
      el.ps1.textContent = label;
      el.prompt.classList.add("is-asking");
      el.prompt.classList.remove("is-busy");
      el.input.value = "";
      render();
      flush();
    });
  },
  clear() {
    pending.length = 0;
    el.log.replaceChildren();
  },
};

// ---------------------------------------------------------------- prompt

function ps1Html() {
  const { lead, user, end } = PROFILE.prompt;
  return h`<span class="ps1-text"><span class="ps-lead">${lead}</span>${user}:${format(cwd, fs.home)}${end} </span>`;
}

function updatePs1() {
  if (!asking) el.ps1.innerHTML = toHtml(ps1Html());
}

function ghostFor(value) {
  if (!value || asking) return "";
  const fromHistory = history.hint(value);
  if (fromHistory) return fromHistory;
  if (/\s/.test(value)) return "";
  const matches = COMMANDS.filter((c) => !c.hidden && c.name.startsWith(value.toLowerCase()));
  return matches.length === 1 ? matches[0].name.slice(value.length) : "";
}

/** Draw the typed text, the block caret and the ghost suggestion. */
function render() {
  const { value, selectionStart: s = value.length, selectionEnd: e = s } = el.input;
  const shown = asking?.mask ? "*".repeat(value.length) : value;
  const at = s ?? shown.length;
  el.before.textContent = shown.slice(0, at);
  el.caret.textContent = shown.slice(at, at + 1) || " ";
  el.after.textContent = shown.slice(at + 1);
  el.prompt.classList.toggle("has-selection", s !== e);
  el.ghost.textContent = at === shown.length && s === e ? ghostFor(value) : "";
  el.mirror.style.transform = el.input.scrollLeft ? `translateX(${-el.input.scrollLeft}px)` : "";
}

function setLine(value, caret = value.length) {
  el.input.value = value;
  el.input.setSelectionRange(caret, caret);
  render();
}

function typing() {
  el.prompt.classList.add("is-typing");
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => el.prompt.classList.remove("is-typing"), 600);
}

function echo(line, label = null) {
  const n = node("div", "echo");
  n.innerHTML = toHtml(label === null ? ps1Html() : h`<span class="ps-ask">${label}</span>`);
  n.append(node("span", "typed", line));
  queue(n);
}

// ---------------------------------------------------------------- running

const sh = {
  fs,
  get cwd() {
    return cwd;
  },
  get prevCwd() {
    return prevCwd;
  },
  setCwd(parts) {
    prevCwd = cwd;
    cwd = parts;
    updatePs1();
  },
  history,
  saveHistory: () => store.set(HISTORY_KEY, history.entries),
  theme: () => theme,
  setTheme: applyTheme,
  commands: COMMANDS,
  find,
  env: () => ({
    os: osName(navigator.userAgent),
    browser: browserName(navigator.userAgent),
    screen: `${screen.width}×${screen.height} at ${Math.round(devicePixelRatio * 100) / 100}x`,
    viewport: `${innerWidth}×${innerHeight}`,
    theme: findTheme(theme)?.name ?? theme,
    locale: navigator.language,
    uptime: since(Date.now() - startedAt),
    days: Math.floor((Date.now() - startedAt) / 86400000),
    hours: Math.floor(((Date.now() - startedAt) % 86400000) / 3600000),
    commands: commandsRun,
  }),
  exit: closeSession,
};

function notFound(word) {
  const path = lookup(fs.root, resolve(cwd, word, fs.home));
  if (path) {
    const verb = path.type === "dir" ? "cd" : "cat";
    return io.error(h`bash: ${word}: is a ${path.type === "dir" ? "folder" : "file"}. Try ${cmd(`${verb} ${word}`)}.`);
  }
  const visible = COMMANDS.filter((c) => !c.hidden).map((c) => c.name);
  const near = closest(word, visible) ?? closest(word, [...byName.keys()]);
  io.error(
    near
      ? h`bash: ${word}: command not found. Did you mean ${cmd(near)}?`
      : h`bash: ${word}: command not found. Type ${cmd("help")} to see what you can run.`,
  );
}

async function submit(raw) {
  if (busy || closed) return;
  const line = raw.replace(/\s+$/, "");
  echo(line);
  setLine("");
  const expanded = history.expand(line);
  if (expanded === null) {
    io.error(`bash: ${line.match(/!\S*/)[0]}: event not found`);
    return flush();
  }
  if (expanded !== line) io.print(expanded, "muted");
  history.push(expanded);
  sh.saveHistory();

  const words = tokenize(expanded);
  if (!words.length) return flush();
  const command = find(words[0]);
  if (!command) {
    notFound(words[0]);
    return flush();
  }

  commandsRun++;
  busy = true;
  controller = new AbortController();
  el.prompt.classList.add("is-busy");
  try {
    await command.run({ args: words.slice(1), io, sh, line: expanded });
  } catch (err) {
    if (err?.name === "AbortError") io.print("^C", "muted");
    else {
      console.error(err);
      io.error(`${command.name}: something went wrong (${err?.message ?? err}).`);
    }
  } finally {
    busy = false;
    controller = null;
    endAsk();
    el.prompt.classList.remove("is-busy");
    flush();
  }
}

function endAsk() {
  asking = null;
  el.prompt.classList.remove("is-asking");
  updatePs1();
  render();
}

function answer() {
  const { resolve: done, mask, label } = asking;
  const value = el.input.value;
  echo(mask ? "" : value, label);
  asking = null;
  el.prompt.classList.remove("is-asking");
  el.prompt.classList.add("is-busy");
  setLine("");
  updatePs1();
  done(value);
}

function interrupt() {
  if (asking) {
    const { reject, label } = asking;
    echo(`${el.input.value}^C`, label);
    asking = null;
    setLine("");
    reject(new DOMException("Interrupted", "AbortError"));
    return;
  }
  if (busy) return controller?.abort();
  echo(`${el.input.value}^C`);
  history.reset();
  setLine("");
  flush();
}

function tab() {
  if (asking) return;
  const { value, selectionStart } = el.input;
  const result = complete(value, selectionStart, {
    commands: COMMANDS.filter((c) => !c.hidden).map((c) => c.name),
    args: (name, words, word) => find(name)?.complete?.(sh, word, words) ?? [],
  });
  if (result.line !== value) setLine(result.line, result.caret);
  else if (result.matches.length > 1) {
    echo(value);
    io.list(result.matches.map((m) => h`<span class="${m.endsWith("/") ? "dir" : ""}">${m}</span>`));
    flush();
  }
}

// ---------------------------------------------------------------- session

function closeSession() {
  io.print("logout");
  io.blank();
  io.print("[Process completed]", "muted");
  io.print(coarse.matches ? "Tap anywhere to start a new session." : "Press any key to start a new session.", "muted");
  closed = true;
  el.terminal.classList.add("is-closed");
}

function reopen() {
  closed = false;
  el.terminal.classList.remove("is-closed");
  io.clear();
  cwd = [...fs.home];
  updatePs1();
  startup.banner(io, sh);
  flush();
}

function boot() {
  startup.banner(io, sh);
}

// ---------------------------------------------------------------- themes

function cssVar(name) {
  return getComputedStyle(root).getPropertyValue(name).trim();
}

function applyTheme(id) {
  const t = findTheme(id) ?? THEMES[0];
  theme = t.id;
  root.dataset.theme = t.id;
  try {
    localStorage.setItem(THEME_KEY, t.id);
  } catch {
    // Not remembered, still applied.
  }
  el.themeButton.setAttribute("aria-label", `Theme: ${t.name}`);
  el.themeButton.title = `Theme: ${t.name}`;
  el.themeSwatch.dataset.swatch = t.id;
  for (const b of el.themeMenu.querySelectorAll("[data-theme-id]")) {
    b.setAttribute("aria-checked", String(b.dataset.themeId === t.id));
  }
  const bg = cssVar("--bg");
  const fg = cssVar("--prompt");
  el.themeColor?.setAttribute("content", bg);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/><path d="M17 21l12 11-12 11" fill="none" stroke="${fg}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M33 45h14" stroke="${fg}" stroke-width="6" stroke-linecap="round"/></svg>`;
  el.favicon.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function buildThemeMenu() {
  for (const t of THEMES) {
    const b = node("button", "theme-item", h`<span class="swatch" data-swatch="${t.id}" aria-hidden="true"></span><span>${t.name}</span>`);
    b.type = "button";
    b.dataset.themeId = t.id;
    b.setAttribute("role", "menuitemradio");
    el.themeMenu.append(b);
  }
  const items = () => [...el.themeMenu.querySelectorAll(".theme-item")];
  el.themeMenu.addEventListener("click", (e) => {
    const b = e.target.closest("[data-theme-id]");
    if (!b) return;
    applyTheme(b.dataset.themeId);
    el.themeMenu.hidePopover?.();
    focusInput();
  });
  el.themeMenu.addEventListener("keydown", (e) => {
    const list = items();
    const i = list.indexOf(document.activeElement);
    const go = { ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity }[e.key];
    if (go === undefined) return;
    e.preventDefault();
    const next = go === -Infinity ? 0 : go === Infinity ? list.length - 1 : (i + go + list.length) % list.length;
    list[next].focus();
  });
  el.themeMenu.addEventListener("toggle", (e) => {
    const open = e.newState === "open";
    el.themeButton.setAttribute("aria-expanded", String(open));
    if (open) (el.themeMenu.querySelector('[aria-checked="true"]') ?? items()[0]).focus();
  });
  if (!("popover" in HTMLElement.prototype)) {
    el.themeButton.addEventListener("click", () => submit("theme"));
  }
}

// ---------------------------------------------------------------- events

function focusInput() {
  if (coarse.matches) return;
  el.input.focus({ preventScroll: true });
}

el.input.addEventListener("keydown", (e) => {
  settle();
  if (closed) {
    e.preventDefault();
    return reopen();
  }
  const ctrl = e.ctrlKey && !e.altKey && !e.metaKey;
  const key = e.key;
  if (key === "Enter") {
    e.preventDefault();
    if (asking) return answer();
    return submit(el.input.value);
  }
  if (ctrl && (key === "c" || key === "C")) {
    const { selectionStart: s, selectionEnd: end } = el.input;
    if (s !== end || String(getSelection())) return; // copying, not interrupting
    e.preventDefault();
    return interrupt();
  }
  if (ctrl && (key === "l" || key === "L")) {
    e.preventDefault();
    return io.clear();
  }
  if (ctrl && (key === "u" || key === "U")) {
    e.preventDefault();
    const s = el.input.selectionStart;
    return setLine(el.input.value.slice(s), 0);
  }
  if (asking) return typing();
  if (key === "Tab" && !e.shiftKey) {
    e.preventDefault();
    return tab();
  }
  if (key === "ArrowUp") {
    e.preventDefault();
    const v = history.prev(el.input.value);
    if (v !== null) setLine(v);
    return;
  }
  if (key === "ArrowDown") {
    e.preventDefault();
    const v = history.next();
    if (v !== null) setLine(v);
    return;
  }
  const atEnd = el.input.selectionStart === el.input.value.length;
  if ((key === "ArrowRight" || key === "End" || (ctrl && key === "f")) && atEnd && el.ghost.textContent) {
    e.preventDefault();
    return setLine(el.input.value + el.ghost.textContent);
  }
  typing();
  requestAnimationFrame(render);
});

el.input.addEventListener("input", () => {
  history.reset();
  render();
});
for (const type of ["keyup", "click", "select", "scroll", "focus"]) el.input.addEventListener(type, render);
document.addEventListener("selectionchange", () => {
  if (document.activeElement === el.input) render();
});
el.input.addEventListener("focus", () => el.prompt.classList.add("is-focused"));
el.input.addEventListener("blur", () => el.prompt.classList.remove("is-focused"));

// Type anywhere: a printable key outside the prompt goes to the prompt.
window.addEventListener("keydown", (e) => {
  if (e.target === el.input || e.defaultPrevented) return;
  if (e.target.closest?.("#theme-menu, input, textarea, select, [contenteditable]")) return;
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && (e.key === "l" || e.key === "L")) {
    e.preventDefault();
    return io.clear();
  }
  if (closed && !ctrl && !e.altKey && e.key.length === 1) {
    e.preventDefault();
    return reopen();
  }
  const printable = e.key.length === 1 && !ctrl && !e.altKey;
  if (printable || e.key === "Backspace" || (e.key === "Enter" && !e.target.closest("button, a"))) {
    el.input.focus({ preventScroll: true });
  }
});

// Clicking a command runs it; clicking empty space focuses the prompt.
document.addEventListener("click", (e) => {
  const run = e.target.closest("[data-run]");
  if (run) {
    e.preventDefault();
    if (closed) reopen();
    if (asking) return;
    submit(run.dataset.run);
    return focusInput();
  }
  if (closed && e.target.closest("#terminal")) return reopen();
  if (e.target.closest("a, button, input, #theme-menu")) return;
  if (!String(getSelection()) && e.target.closest("#terminal")) el.input.focus({ preventScroll: true });
});

// iOS: keep two-finger pinch from zooming by accident while typing in the prompt.
document.addEventListener("gesturestart", (e) => {
  if (document.activeElement === el.input) e.preventDefault();
});

// ---------------------------------------------------------------- start

let started = false;

/** Once the font is in, type the banner out (the prompt follows it). */
function ready() {
  if (started) return;
  started = true;
  document.body.classList.add("is-ready");
  boot();
  flush();
  if (reducedMotion.matches) el.prompt.classList.remove("is-revealing");
}

buildThemeMenu();
applyTheme(theme);
updatePs1();
render();

const fontsReady = document.fonts?.ready ?? Promise.resolve();
Promise.race([fontsReady, new Promise((r) => setTimeout(r, 700))]).then(() => requestAnimationFrame(ready));
setTimeout(ready, 3000);
focusInput();

console.log("%cYou hacked my password! What did you think it was?", "color: #04ff00; font-weight: bold; font-size: 20px;");
console.log(`%cPassword: '${PROFILE.secret}' - Congratulations, bruh! Type \`secret\` in the terminal.`, "color: grey");
