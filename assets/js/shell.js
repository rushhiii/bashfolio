// The shell's pure parts: parsing a line, history, completion and
// suggestions. Nothing here touches the DOM, so it runs under node:test.
"use strict";

/** Split a command line into words, honouring '…', "…" and backslash escapes. */
export function tokenize(line) {
  const words = [];
  let word = "";
  let quote = null;
  let started = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === "\\" && quote === '"' && i + 1 < line.length) word += line[++i];
      else word += c;
    } else if (c === "'" || c === '"') {
      quote = c;
      started = true;
    } else if (c === "\\" && i + 1 < line.length) {
      word += line[++i];
      started = true;
    } else if (/\s/.test(c)) {
      if (started) words.push(word);
      word = "";
      started = false;
    } else {
      word += c;
      started = true;
    }
  }
  if (started) words.push(word);
  return words;
}

/** Edit distance, used to suggest a command for a typo. */
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** The closest candidate to a mistyped word, or null when nothing is close. */
export function closest(word, candidates) {
  const w = word.toLowerCase();
  let best = null;
  let bestScore = Infinity;
  for (const c of candidates) {
    const d = distance(w, c);
    const limit = c.length <= 4 ? 1 : 2;
    if (d <= limit && d < bestScore) {
      best = c;
      bestScore = d;
    }
  }
  return best;
}

/** Longest prefix shared by every string. */
export function commonPrefix(list) {
  if (!list.length) return "";
  let p = list[0];
  for (const s of list) while (!s.startsWith(p)) p = p.slice(0, -1);
  return p;
}

/**
 * Command history with prefix search, like fish and zsh: with text typed,
 * ↑ walks only the entries that start with it.
 */
export class History {
  constructor(entries = [], limit = 200) {
    this.entries = entries.slice(-limit);
    this.limit = limit;
    this.reset();
  }

  reset() {
    this.index = this.entries.length;
    this.draft = null;
  }

  push(line) {
    const value = line.trim();
    if (!value || line.startsWith(" ")) return this.reset();
    if (this.entries.at(-1) !== value) this.entries.push(value);
    if (this.entries.length > this.limit) this.entries.shift();
    this.reset();
  }

  /** Older entry matching what was typed before browsing began. */
  prev(current) {
    if (this.draft === null) this.draft = current;
    for (let i = this.index - 1; i >= 0; i--) {
      if (this.entries[i].startsWith(this.draft) && this.entries[i] !== current) {
        this.index = i;
        return this.entries[i];
      }
    }
    return null;
  }

  /** Newer entry, or the original draft once past the newest. */
  next() {
    if (this.draft === null) return null;
    for (let i = this.index + 1; i < this.entries.length; i++) {
      if (this.entries[i].startsWith(this.draft)) {
        this.index = i;
        return this.entries[i];
      }
    }
    const draft = this.draft;
    this.reset();
    return draft;
  }

  /** The rest of the newest entry that starts with the line, for ghost text. */
  hint(line) {
    if (!line.trim()) return "";
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const e = this.entries[i];
      if (e.startsWith(line) && e !== line) return e.slice(line.length);
    }
    return "";
  }

  /** `!!` and `!n` expansion. Returns null when the event is not found. */
  expand(line) {
    if (!line.includes("!")) return line;
    let missing = false;
    const out = line.replace(/!(!|-?\d+)/g, (_, ref) => {
      let e;
      if (ref === "!") e = this.entries.at(-1);
      else {
        const n = Number(ref);
        e = n < 0 ? this.entries.at(n) : this.entries[n - 1];
      }
      if (e === undefined) missing = true;
      return e ?? "";
    });
    return missing ? null : out;
  }
}

/** Where the word under the caret starts, and the words before it. */
export function wordAt(line, caret) {
  const head = line.slice(0, caret);
  const start = head.search(/\S*$/);
  return { start, word: head.slice(start), before: tokenize(head.slice(0, start)) };
}

/**
 * Tab completion. `sources.commands` lists command names; `sources.args(cmd,
 * words)` returns the candidates for an argument (paths, themes, art).
 * Returns the new line and caret, plus every candidate when more than one
 * matches, so the caller can print them like bash does on a second Tab.
 */
export function complete(line, caret, sources) {
  const { start, word, before } = wordAt(line, caret);
  const pool = before.length === 0 ? sources.commands : sources.args(before[0], before.slice(1), word);
  const lower = word.toLowerCase();
  const matches = [...new Set(pool)].filter((c) => c.toLowerCase().startsWith(lower)).sort();
  if (!matches.length) return { line, caret, matches };
  let insert;
  if (matches.length === 1) {
    const m = matches[0];
    insert = m.endsWith("/") ? m : m + " ";
  } else {
    insert = commonPrefix(matches);
    if (insert.length < word.length) insert = word;
  }
  const next = line.slice(0, start) + insert + line.slice(caret);
  return { line: next, caret: start + insert.length, matches: matches.length > 1 ? matches : [] };
}
