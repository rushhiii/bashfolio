import { test } from "node:test";
import assert from "node:assert/strict";
import { COMMANDS, startup } from "../assets/js/commands.js";
import { buildFs } from "../assets/js/fs.js";
import { PROFILE } from "../assets/js/profile.js";
import { ART } from "../assets/js/art.js";
import { History } from "../assets/js/shell.js";
import { h, esc, withCommands } from "../assets/js/html.js";
import { browserName, osName, since } from "../assets/js/system.js";
import { findTheme, savedTheme, THEMES } from "../assets/js/themes.js";

/** A terminal that records what commands print instead of drawing it. */
function fakeShell({ answers = [] } = {}) {
  const out = [];
  const text = (v) => String(v?.html ?? v);
  const io = {
    print: (c, cls = "") => out.push({ kind: "print", text: text(c), cls }),
    blank: () => out.push({ kind: "blank" }),
    error: (c) => out.push({ kind: "error", text: text(c) }),
    rows: (rows) => out.push({ kind: "rows", text: rows.flat(Infinity).map(text).join(" | ") }),
    list: (items) => out.push({ kind: "list", text: items.map(text).join(" ") }),
    pre: (lines) => out.push({ kind: "pre", text: lines.map(text).join("\n") }),
    art: (lines, o) => out.push({ kind: "art", text: lines.join("\n"), label: o?.label }),
    fetch: (logo, info) => out.push({ kind: "fetch", text: info.map(text).join("\n") }),
    open: (url) => out.push({ kind: "open", text: url }),
    copy: async () => true,
    sleep: async () => {},
    ask: async (label) => {
      out.push({ kind: "ask", text: label });
      return answers.shift() ?? "";
    },
    clear: () => out.push({ kind: "clear" }),
  };
  const fs = buildFs(PROFILE, ART);
  let cwd = [...fs.home];
  let prevCwd = null;
  let theme = "aurora";
  const byName = new Map();
  for (const c of COMMANDS) for (const n of [c.name, ...(c.aliases ?? [])]) byName.set(n, c);
  const sh = {
    fs,
    get cwd() { return cwd; },
    get prevCwd() { return prevCwd; },
    setCwd(p) { prevCwd = cwd; cwd = p; },
    history: new History(["help"]),
    saveHistory() {},
    theme: () => theme,
    setTheme: (t) => { theme = t; },
    commands: COMMANDS,
    find: (n) => byName.get(n) ?? null,
    env: () => ({ days: 0, hours: 0, os: "Windows", browser: "Chrome 143", screen: "1280×800 at 1.5x", viewport: "1280×710", theme: "Aurora", locale: "en-CA", uptime: "4 secs", commands: 1 }),
    exit: () => out.push({ kind: "exit" }),
  };
  const run = async (line) => {
    const [name, ...args] = line.split(" ").filter(Boolean);
    await sh.find(name).run({ args, io, sh, line });
    return out.map((o) => o.text ?? "").join("\n");
  };
  return { run, out, sh };
}

test("command names and aliases are unique", () => {
  const seen = new Set();
  for (const c of COMMANDS) {
    for (const n of [c.name, ...(c.aliases ?? [])]) {
      assert.ok(!seen.has(n), `duplicate command name: ${n}`);
      seen.add(n);
    }
  }
});

test("every visible command has a group and a summary, and runs without throwing", async () => {
  for (const c of COMMANDS.filter((c) => !c.hidden)) {
    assert.ok(c.group && c.summary, `${c.name} needs a group and summary`);
    if (["exit", "secret", "sudo"].includes(c.name)) continue;
    const { run } = fakeShell();
    await run(c.name);
  }
});

test("every old command from the first version still runs", async () => {
  const old = ["help", "whois", "whoami", "neofetch", "socials", "projects", "history", "email", "clear", "banner", "pwd",
    "asciiart", "cls", "anime", "music", "notation", "beatles", "nature", "sky", "mythology", "dragon", "myth", "movies",
    "heaven", "religion", "computer", "computer1", "computer3", "computer4", "keyboard1", "keyboard2", "amiga", "rushhiii",
    "neovim", "pubg", "oops", "github", "linkedin", "twitter", "instagram", "youtube", "sudo_apt_update"];
  for (const name of old) {
    const { sh, run } = fakeShell();
    assert.ok(sh.find(name), `missing old command ${name}`);
    await run(name);
  }
});

test("help lists the visible commands in groups", async () => {
  const { run } = fakeShell();
  const text = await run("help");
  for (const c of COMMANDS.filter((c) => !c.hidden)) assert.ok(text.includes(`data-run="${c.name}"`), c.name);
  assert.ok(!text.includes('data-run="sudo_apt_update"'));
});

test("cd, pwd and ls move around the files", async () => {
  const { run, sh, out } = fakeShell();
  await run("cd projects");
  assert.equal(sh.cwd.at(-1), "projects");
  assert.match(await run("pwd"), /\/home\/rushhiii\/projects/);
  out.length = 0;
  await run("ls");
  assert.match(out[0].text, /bashfolio\.md/);
  await run("cd ..");
  assert.deepEqual(sh.cwd, sh.fs.home);
  await run("cd -");
  assert.equal(sh.cwd.at(-1), "projects");
  out.length = 0;
  await run("cd about.txt");
  out.length = 0;
  await run("cd nowhere");
  assert.match(out[0].text, /No such file or directory/);
});

test("cat prints files and refuses folders and the secret", async () => {
  const { run, out } = fakeShell();
  assert.match(await run("cat about.txt"), /CS student at TMU/);
  out.length = 0;
  await run("cat projects");
  assert.match(out[0].text, /Is a directory/);
  out.length = 0;
  await run("cat .secret");
  assert.match(out[0].text, /Permission denied/);
  out.length = 0;
  await run("cat art/dragon");
  assert.equal(out[0].kind, "art");
});

test("open finds projects and profiles by name", async () => {
  const { run, out } = fakeShell();
  await run("open bashfolio");
  assert.equal(out.find((o) => o.kind === "open").text, "https://github.com/rushhiii/bashfolio");
  out.length = 0;
  await run("open instagram");
  assert.equal(out.find((o) => o.kind === "open").text, "https://www.instagram.com/the.tirth12");
  out.length = 0;
  await run("open x");
  assert.match(out[0].text, /isn(&#39;|')t linked yet/);
  assert.ok(!out.some((o) => o.kind === "open"));
  out.length = 0;
  await run("youtube");
  assert.match(out[0].text, /isn(&#39;|')t linked yet/);
  out.length = 0;
  await run("open linkedin");
  assert.equal(out.find((o) => o.kind === "open").text, "https://www.linkedin.com/in/rushhiii/");
  out.length = 0;
  await run("socials");
  assert.doesNotMatch(out.map((o) => o.text ?? "").join(" "), /YouTube|Twitter/);
  assert.match(out.map((o) => o.text ?? "").join(" "), /LinkedIn/);
  out.length = 0;
  await run("open nope");
  assert.equal(out[0].kind, "error");
});

test("theme changes and rejects unknown names", async () => {
  const { run, sh, out } = fakeShell();
  await run("theme paper");
  assert.equal(sh.theme(), "paper");
  await run("theme B&W");
  assert.equal(sh.theme(), "bw");
  out.length = 0;
  await run("theme neon");
  assert.equal(out[0].kind, "error");
});

test("secret checks the password", async () => {
  const wrong = fakeShell({ answers: ["guess"] });
  await wrong.run("secret");
  assert.ok(wrong.out.some((o) => o.kind === "error"));
  const right = fakeShell({ answers: [PROFILE.secret] });
  await right.run("secret");
  assert.ok(right.out.some((o) => o.kind === "art"));
});

test("sudo apt upgrade asks before installing, and other sudo is refused", async () => {
  const no = fakeShell({ answers: ["n"] });
  assert.match(await no.run("sudo apt upgrade"), /Abort\./);
  const yes = fakeShell({ answers: [""] });
  assert.match(await yes.run("sudo apt upgrade"), /up to date/);
  const other = fakeShell({ answers: ["hunter2"] });
  assert.match(await other.run("sudo rm -rf /"), /not in the sudoers file/);
});

test("echo expands variables and never returns markup", async () => {
  const { run, out } = fakeShell();
  await run("echo $USER in $PWD");
  assert.equal(out[0].text, "rushhiii in /home/rushhiii");
});

test("art finds pieces, groups and near misses", async () => {
  const { run, out } = fakeShell();
  await run("art dragn");
  assert.match(out[0].text, /Did you mean/);
  out.length = 0;
  await run("art music");
  assert.match(out.map((o) => o.text ?? "").join(" "), /beatles/);
});

test("h escapes values, keeps nested h, and withCommands makes buttons", () => {
  const evil = '<img src=x onerror="alert(1)">';
  assert.equal(h`<b>${evil}</b>`.html, `<b>${esc(evil)}</b>`);
  assert.equal(h`<i>${h`<b>x</b>`}</i>`.html, "<i><b>x</b></i>");
  assert.match(withCommands("Type `help` <now>").html, /<button[^>]+data-run="help">help<\/button> &lt;now&gt;/);
});

test("art pieces are rectangular enough to measure", () => {
  for (const [name, piece] of Object.entries(ART)) {
    assert.ok(piece.lines.length > 0, `${name} is empty`);
    assert.ok(piece.title && piece.group, `${name} needs a title and group`);
  }
});

test("browser and system names", () => {
  const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
  const edge = chrome + " Edg/143.0.0.0";
  const safari = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
  const firefox = "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0";
  assert.equal(browserName(chrome), "Chrome 143");
  assert.equal(browserName(edge), "Edge 143");
  assert.equal(browserName(safari), "Safari 18");
  assert.equal(browserName(firefox), "Firefox 133");
  assert.equal(osName(chrome), "Windows");
  assert.equal(osName(safari), "iOS");
  assert.equal(osName(firefox), "Linux");
  assert.equal(since(4000), "4 secs");
  assert.equal(since(61000), "1 min");
  assert.equal(since(3_720_000), "1 hour, 2 mins");
});

test("themes: lookup by id or name, and old saved names carry over", () => {
  assert.equal(findTheme("Matrix").id, "matrix");
  assert.equal(findTheme("b&w").id, "bw");
  assert.equal(findTheme("nope"), null);
  const storage = (data) => ({ getItem: (k) => data[k] ?? null });
  assert.equal(savedTheme(storage({ "bashfolio:theme": "paper" })), "paper");
  assert.equal(savedTheme(storage({ selectedTheme: "green.css" })), "matrix");
  assert.equal(savedTheme(storage({})), "aurora");
  assert.equal(THEMES.length, 8);
});

test("date prints like the date command", () => {
  assert.match(startup.formatDate(new Date(2026, 11, 22, 9, 5, 7)), /^Tue Dec 22 09:05:07 \S+ 2026$/);
});
