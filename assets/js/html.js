// Safe HTML building: values interpolated into h`` are escaped unless they
// are themselves h`` results, so typed input can never become markup.
"use strict";

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ENTITIES[c]);

export class Safe {
  constructor(html) {
    this.html = html;
  }
  toString() {
    return this.html;
  }
}

const piece = (v) => {
  if (v instanceof Safe) return v.html;
  if (Array.isArray(v)) return v.map(piece).join("");
  if (v === null || v === undefined || v === false) return "";
  return esc(v);
};

export function h(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => {
    out += piece(v) + strings[i + 1];
  });
  return new Safe(out);
}

export const toHtml = (v) => piece(v);

/** A command the reader can click to run. */
export const cmd = (line, label = line) =>
  h`<button type="button" class="cmd" data-run="${line}">${label}</button>`;

export const link = (url, label = url) =>
  h`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;

/** Turn `name` in plain text into clickable commands. */
export const withCommands = (text) =>
  new Safe(
    String(text)
      .split(/`([^`]+)`/)
      .map((part, i) => (i % 2 ? cmd(part).html : esc(part)))
      .join(""),
  );
