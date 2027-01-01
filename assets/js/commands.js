// Every command the terminal understands. A command gets `{ args, io, sh }`:
// `io` prints and asks, `sh` is the shell's state (directory, history,
// theme). Commands never touch the DOM, so they run under node:test too.
"use strict";

import { h, cmd, link, withCommands } from "./html.js";
import { PROFILE } from "./profile.js";
import { ART } from "./art.js";
import { THEMES, findTheme } from "./themes.js";
import { resolve, lookup, format, entries, pathCandidates } from "./fs.js";
import { closest } from "./shell.js";

export const VERSION = "2.0";

const BANNER = [
  "██████╗ ██╗   ██╗███████╗██╗  ██╗██╗██████╗  █████╗ ████████╗███████╗██╗     ",
  "██╔══██╗██║   ██║██╔════╝██║  ██║██║██╔══██╗██╔══██╗╚══██╔══╝██╔════╝██║     ",
  "██████╔╝██║   ██║███████╗███████║██║██████╔╝███████║   ██║   █████╗  ██║     ",
  "██╔══██╗██║   ██║╚════██║██╔══██║██║██╔═══╝ ██╔══██║   ██║   ██╔══╝  ██║     ",
  "██║  ██║╚██████╔╝███████║██║  ██║██║██║     ██║  ██║   ██║   ███████╗███████╗",
  "╚═╝  ╚═╝ ╚═════╝ ╚══════╝╚═╝  ╚═╝╚═╝╚═╝     ╚═╝  ╚═╝   ╚═╝   ╚══════╝╚══════╝",
];

const usage = (io, text) => io.print(withCommands(text), "muted");
const fail = (io, text) => io.error(withCommands(text));

/** Profiles with a link; one with an empty url stays hidden until it gets one. */
// A new email to me, in Gmail.
const compose = `https://mail.google.com/mail/?view=cm&fs=1&to=${PROFILE.email}`;
const linked = () => PROFILE.socials.filter((s) => s.url);
const social = (id) => linked().find((s) => s.id === id || s.aliases?.includes(id));
const project = (id) => PROFILE.projects.find((p) => p.id === id || `${p.id}.md` === id);

// ---------------------------------------------------------------- output

function printBio(io) {
  io.blank();
  for (const line of PROFILE.bio) io.print(line);
  io.blank();
  usage(io, "See `projects` for what I've built, or `socials` to find me.");
}

function printSocials(io) {
  io.blank();
  io.rows(linked().map((s) => [h`<span class="key">${s.label}</span>`, link(s.url, s.handle)]));
  io.blank();
  usage(io, "Type a name, like `github`, to open it in a new tab.");
}

function printProject(io, p) {
  io.blank();
  io.print(h`<span class="key">${p.name}</span>`);
  io.print(p.summary);
  io.print(link(p.url, p.url.replace(/^https:\/\//, "")));
  io.blank();
  usage(io, `Open it with \`open ${p.id}\`.`);
}

function printArt(io, name) {
  const piece = ART[name];
  io.art(piece.lines, { label: piece.title });
}

function printArtIndex(io, group = null) {
  const groups = {};
  for (const [name, piece] of Object.entries(ART)) (groups[piece.group] ??= []).push(name);
  const shown = group ? { [group]: groups[group] } : groups;
  io.blank();
  io.rows(
    Object.entries(shown).map(([g, names]) => [
      h`<span class="key">${g}</span>`,
      names.map((n, i) => [i ? " " : "", cmd(n)]),
    ]),
  );
  io.blank();
  usage(io, "Run a name, or `art random` for a surprise.");
}

/** The first version's welcome: the name, then the system block in rules. */
function banner(io, sh) {
  const env = sh.env();
  const system = `System Information: Kernel: ${env.browser}; Uptime: ${env.days} day; ${env.hours} hour; Shell: Bash 5.0`;
  const rights = "WSL2 system v.19.04.2005 * All rights reserved!";
  // The rules and the © span the widest line, so the text always sits inside them.
  const width = Math.max(...BANNER.map((l) => l.trimEnd().length), system.length, rights.length);
  const rule = "=".repeat(width);
  const plain = (text) => `\u0001${text}\u0002`;
  io.art(
    [
      ...BANNER,
      plain(`© ${new Date().getFullYear()}`.padStart(width)),
      plain(rule),
      plain(system),
      plain(rule),
      plain(rights),
      plain(rule),
    ],
    { label: "Rushi Patel", cls: "banner" },
  );
  io.print("Welcome to my Bashfolio with an interactive terminal-style website.", "out");
  io.print(h`<span class="out">To get a list of system commands, type </span>${cmd("help", "'help'")}<span class="out">.</span>`);
  io.blank();
}

// ---------------------------------------------------------------- files

function cat(io, sh, path) {
  const parts = resolve(sh.cwd, path, sh.fs.home);
  const node = lookup(sh.fs.root, parts);
  if (!node) return fail(io, `cat: ${path}: No such file or directory`);
  if (node.type === "dir") return fail(io, `cat: ${path}: Is a directory. Try \`ls ${path}\`.`);
  switch (node.kind) {
    case "about":
      return printBio(io);
    case "contact":
      io.blank();
      io.rows([
        [h`<span class="key">Email</span>`, link(compose, PROFILE.email)],
        ...linked().map((s) => [h`<span class="key">${s.label}</span>`, link(s.url, s.handle)]),
      ]);
      return io.blank();
    case "project":
      return printProject(io, project(node.ref));
    case "art":
      return printArt(io, node.ref);
    case "secret":
      return fail(io, `cat: ${path}: Permission denied. The \`secret\` command asks for the password.`);
  }
}

function ls(io, sh, args) {
  const all = args.some((a) => /^-\w*a/.test(a));
  const targets = args.filter((a) => !a.startsWith("-"));
  const path = targets[0] ?? ".";
  const parts = resolve(sh.cwd, path, sh.fs.home);
  const node = lookup(sh.fs.root, parts);
  if (!node) return fail(io, `ls: cannot access '${path}': No such file or directory`);
  if (node.type === "file") return io.print(path);
  const prefix = path === "." ? "" : path.replace(/\/?$/, "/");
  const items = entries(node, all).map(({ name, node: child }) =>
    child.type === "dir"
      ? cmd(`cd ${prefix}${name}`, h`<span class="dir">${name}/</span>`)
      : cmd(`cat ${prefix}${name}`, h`<span class="file">${name}</span>`),
  );
  if (all) items.unshift(h`<span class="dir">./</span>`, h`<span class="dir">../</span>`);
  io.list(items);
}

function tree(io, sh, path = ".") {
  const parts = resolve(sh.cwd, path, sh.fs.home);
  const node = lookup(sh.fs.root, parts);
  if (!node || node.type !== "dir") return fail(io, `tree: ${path}: No such directory`);
  const lines = [h`<span class="dir">${path === "." ? format(sh.cwd, sh.fs.home) : path}</span>`];
  let dirs = 0;
  let files = 0;
  const walk = (n, indent) => {
    const list = entries(n);
    list.forEach(({ name, node: child }, i) => {
      const last = i === list.length - 1;
      const branch = indent + (last ? "└── " : "├── ");
      if (child.type === "dir") {
        dirs++;
        lines.push(h`<span class="muted">${branch}</span><span class="dir">${name}/</span>`);
        walk(child, indent + (last ? "    " : "│   "));
      } else {
        files++;
        lines.push(h`<span class="muted">${branch}</span>${name}`);
      }
    });
  };
  walk(node, "");
  io.pre(lines);
  io.print(h`<span class="muted">${dirs} directories, ${files} files</span>`);
}

// ---------------------------------------------------------------- system

function neofetch(io, sh) {
  const env = sh.env();
  const title = `${PROFILE.user}@${PROFILE.host}`;
  const info = [
    h`<span class="key">${title}</span>`,
    h`<span class="muted">${"-".repeat(title.length)}</span>`,
    ...[
      ["OS", env.os],
      ["Browser", env.browser],
      ["Shell", `bashfolio ${VERSION}`],
      ["Resolution", env.screen],
      ["Window", env.viewport],
      ["Theme", env.theme],
      ["Font", "JetBrains Mono"],
      ["Locale", env.locale],
      ["Uptime", env.uptime],
      ["Commands", `${env.commands} this visit`],
    ].map(([k, v]) => h`<span class="key">${k}</span>: ${v}`),
    h`<span class="swatches" aria-hidden="true">${["text", "prompt", "out", "accent", "link", "dir", "error", "muted"].map(
      (t) => h`<i data-c="${t}"></i>`,
    )}</span>`,
  ];
  io.fetch(ART.kali, info);
}

function formatDate(d = new Date()) {
  const part = (opts) => d.toLocaleString("en-US", opts);
  const time = [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
  const tz = part({ timeZoneName: "short" }).split(" ").pop();
  return `${part({ weekday: "short" })} ${part({ month: "short" })} ${String(d.getDate()).padStart(2, " ")} ${time} ${tz} ${d.getFullYear()}`;
}

async function sudo(io, sh, args) {
  const line = args.join(" ");
  if (!args.length) {
    for (const l of [
      "usage: sudo -h | -K | -k | -V",
      "usage: sudo -v [-ABkNnS] [-g group] [-h host] [-p prompt] [-u user]",
      "usage: sudo -l [-ABkNnS] [-g group] [-h host] [-p prompt] [-U user] [-u user] [command [arg ...]]",
      "usage: sudo [-ABbEHkNnPS] [-r role] [-t type] [-C num] [-D directory] [-g group] [-h host] [-p prompt] [-R directory] [-T timeout] [-u user] [VAR=value] [-i | -s] [command [arg ...]]",
    ])
      io.print(l, "muted");
    io.blank();
    return usage(io, "Try `sudo apt update` or `sudo apt upgrade`.");
  }
  if (line === "apt update" || line === "apt-get update") {
    const steps = [
      "Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease",
      "Hit:2 http://security.ubuntu.com/ubuntu noble-security InRelease",
      "Hit:3 http://archive.ubuntu.com/ubuntu noble-updates InRelease",
      "Hit:4 http://archive.ubuntu.com/ubuntu noble-backports InRelease",
      "Reading package lists... Done",
      "Building dependency tree... Done",
      "Reading state information... Done",
    ];
    for (const s of steps) {
      io.print(s);
      await io.sleep(90);
    }
    return io.print(withCommands("51 packages can be upgraded. Run `sudo apt upgrade` to install them."), "out");
  }
  if (line === "apt upgrade" || line === "apt-get upgrade") {
    for (const s of [
      "Reading package lists... Done",
      "Building dependency tree... Done",
      "Reading state information... Done",
      "Calculating upgrade... Done",
      "The following packages will be upgraded:",
      "  curiosity patience coffee ...",
      "51 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.",
      "Need to get 150 MB of archives.",
      "After this operation, 10 MB of additional disk space will be used.",
    ]) {
      io.print(s);
      await io.sleep(60);
    }
    const answer = (await io.ask("Do you want to continue? [Y/n] ")).trim().toLowerCase();
    if (answer && answer !== "y" && answer !== "yes") return io.print("Abort.");
    for (const s of [
      "Get:1 http://archive.ubuntu.com/ubuntu noble-updates/main curiosity amd64 2.0 [500 kB]",
      "Get:2 http://security.ubuntu.com/ubuntu noble-security/main patience amd64 1.9 [1.2 MB]",
      "Fetched 150 MB in 5s (30 MB/s)",
      "Preparing to unpack .../curiosity_2.0_amd64.deb ...",
      "Unpacking curiosity (2.0) over (1.9) ...",
      "Setting up curiosity (2.0) ...",
      "Processing triggers for man-db (2.12.0) ...",
    ]) {
      io.print(s);
      await io.sleep(110);
    }
    return io.print("Done. Everything is up to date.", "out");
  }
  await io.ask(`[sudo] password for ${PROFILE.user}: `, { mask: true });
  await io.sleep(400);
  io.error(`${PROFILE.user} is not in the sudoers file. This incident will be reported.`);
}

// ---------------------------------------------------------------- registry

/** Arguments that complete to a path; `kinds` limits which entries match. */
const paths = (kinds) => (sh, word) => pathCandidates(sh.fs, sh.cwd, word, kinds);

export const COMMANDS = [
  // About
  { name: "whois", group: "about", aliases: ["about"], summary: "Who I am, in a few lines.", run: ({ io }) => printBio(io) },
  {
    name: "whoami",
    group: "about",
    summary: "Who's logged in.",
    run: ({ io }) => io.print("User/Client/."),
  },
  { name: "neofetch", group: "about", summary: "This session, neofetch-style.", run: ({ io, sh }) => neofetch(io, sh) },

  // Work
  {
    name: "projects",
    group: "work",
    summary: "What I've built, with links.",
    run: ({ io }) => {
      io.blank();
      for (const note of PROFILE.projectsNote) io.print(note, "muted");
      io.blank();
      io.rows(PROFILE.projects.map((p) => [cmd(`open ${p.id}`, p.name), h`${p.summary} ${link(p.url, "Repo")}`]));
      io.blank();
      usage(io, "Click a name to open it, or browse the files with `ls projects`.");
    },
  },
  {
    name: "ls",
    group: "work",
    usage: "ls [-a] [path]",
    summary: "List the files in a folder.",
    complete: paths(["dir"]),
    run: ({ io, sh, args }) => ls(io, sh, args),
  },
  {
    name: "cd",
    group: "work",
    usage: "cd [path]",
    summary: "Move into a folder.",
    complete: paths(["dir"]),
    run: ({ io, sh, args }) => {
      const path = args[0] ?? "~";
      if (path === "-") {
        if (!sh.prevCwd) return fail(io, "cd: OLDPWD not set");
        return sh.setCwd(sh.prevCwd);
      }
      const parts = resolve(sh.cwd, path, sh.fs.home);
      const node = lookup(sh.fs.root, parts);
      if (!node) return fail(io, `cd: ${path}: No such file or directory`);
      if (node.type !== "dir") return fail(io, `cd: ${path}: Not a directory. Try \`cat ${path}\`.`);
      sh.setCwd(parts);
    },
  },
  {
    name: "cat",
    group: "work",
    usage: "cat <file>",
    summary: "Print a file.",
    complete: paths(["file"]),
    run: ({ io, sh, args }) => {
      if (!args.length) return usage(io, "usage: cat <file>. Try `cat about.txt`.");
      for (const a of args) cat(io, sh, a);
    },
  },
  {
    name: "open",
    group: "work",
    usage: "open <project | profile>",
    summary: "Open a project or profile in a new tab.",
    complete: () => [...PROFILE.projects.map((p) => p.id), ...linked().map((s) => s.id)],
    run: ({ io, args }) => {
      const target = args[0]?.replace(/^.*\//, "");
      if (!target) return usage(io, "usage: open <name>. The names are in `projects` and `socials`.");
      const unlinked = PROFILE.socials.find((p) => !p.url && (p.id === target || p.aliases?.includes(target)));
      if (unlinked) return usage(io, `${unlinked.label} isn't linked yet. \`socials\` lists where to find me.`);
      const found = project(target) ?? social(target);
      if (!found) return fail(io, `open: ${target}: nothing by that name. See \`projects\` or \`socials\`.`);
      io.print(h`Opening ${found.name ?? found.label} in a new tab…`, "muted");
      io.open(found.url);
    },
  },
  { name: "tree", group: "work", hidden: true, summary: "Show folders as a tree.", complete: paths(["dir"]), run: ({ io, sh, args }) => tree(io, sh, args[0]) },
  { name: "pwd", group: "work", hidden: true, summary: "Print the current folder.", run: ({ io, sh }) => io.print("/" + sh.cwd.join("/")) },

  // Contact
  { name: "socials", group: "contact", summary: "Where to find me.", run: ({ io }) => printSocials(io) },
  {
    name: "email",
    group: "contact",
    usage: "email [open | copy]",
    summary: "My email address, to open or copy.",
    complete: () => ["open", "copy"],
    run: async ({ io, args }) => {
      const action = args[0];
      if (action === "open") {
        io.print("Opening a new email in Gmail…", "muted");
        return io.open(compose);
      }
      if (action === "copy") {
        const ok = await io.copy(PROFILE.email);
        return ok ? io.print("Copied the address.", "out") : fail(io, "Couldn't reach the clipboard here. Select the address and copy it instead.");
      }
      io.blank();
      io.print(link(compose, PROFILE.email));
      io.print(h`${cmd("email open", "Write an email")}   ${cmd("email copy", "Copy the address")}`);
      io.blank();
    },
  },

  // Shell
  {
    name: "help",
    group: "shell",
    aliases: ["man"],
    usage: "help [command]",
    summary: "This list. `help <command>` for one.",
    complete: (sh) => sh.commands.filter((c) => !c.hidden).map((c) => c.name),
    run: ({ io, sh, args }) => {
      if (args[0]) {
        const c = sh.find(args[0]);
        if (!c) return fail(io, `help: no help topics match '${args[0]}'. Type \`help\` for the list.`);
        io.blank();
        io.print(h`<span class="key">${c.usage ?? c.name}</span>`);
        io.print(withCommands(c.summary));
        if (c.aliases?.length) io.print(`Also: ${c.aliases.join(", ")}`, "muted");
        return io.blank();
      }
      io.blank();
      io.print(`bashfolio, version ${VERSION} (x86_64-browser)`, "muted");
      io.blank();
      const order = ["about", "work", "contact", "shell", "fun"];
      const rows = [];
      for (const g of order) {
        sh.commands
          .filter((c) => c.group === g && !c.hidden)
          .forEach((c, i) => rows.push([i ? "" : h`<span class="key">${g}</span>`, cmd(c.name), withCommands(c.summary)]));
      }
      io.rows(rows, "help");
      io.blank();
      usage(io, "Tab finishes what you type, ↑ and ↓ walk your history, and Ctrl+L clears the screen.");
    },
  },
  {
    name: "history",
    group: "shell",
    usage: "history [-c]",
    summary: "The commands you've run.",
    run: ({ io, sh, args }) => {
      if (args[0] === "-c") {
        sh.history.entries.length = 0;
        sh.history.reset();
        sh.saveHistory();
        return io.print("History cleared.", "muted");
      }
      const list = sh.history.entries;
      if (!list.length) return usage(io, "Nothing yet. Commands you run show up here.");
      io.rows(list.map((e, i) => [h`<span class="muted">${String(i + 1).padStart(4)}</span>`, cmd(e)]));
    },
  },
  {
    name: "theme",
    group: "shell",
    usage: "theme [name]",
    summary: "Change the colours.",
    complete: () => THEMES.map((t) => t.id),
    run: ({ io, sh, args }) => {
      if (args[0]) {
        const t = findTheme(args.join(""));
        if (!t) return fail(io, `theme: ${args.join(" ")}: no such theme. Type \`theme\` for the list.`);
        sh.setTheme(t.id);
        return io.print(`Theme set to ${t.name}.`, "out");
      }
      io.blank();
      io.rows(
        THEMES.map((t) => [
          h`<span class="swatch" data-swatch="${t.id}" aria-hidden="true"></span>`,
          cmd(`theme ${t.id}`, t.name),
          t.id === sh.theme() ? h`<span class="muted">current</span>` : "",
        ]),
      );
      io.blank();
    },
  },
  { name: "clear", group: "shell", aliases: ["cls"], summary: "Clear the screen.", run: ({ io }) => io.clear() },
  { name: "banner", group: "shell", summary: "Show the welcome banner again.", run: ({ io, sh }) => banner(io, sh) },
  {
    name: "echo",
    group: "shell",
    hidden: true,
    summary: "Print some text.",
    run: ({ io, sh, args }) => {
      const vars = { USER: PROFILE.user, HOME: "/" + sh.fs.home.join("/"), PWD: "/" + sh.cwd.join("/"), SHELL: "/bin/bashfolio", THEME: sh.theme() };
      io.print(args.join(" ").replace(/\$(\w+)|\$\{(\w+)\}/g, (_, a, b) => vars[a ?? b] ?? ""));
    },
  },
  { name: "date", group: "shell", hidden: true, summary: "Print the date and time.", run: ({ io }) => io.print(formatDate()) },
  {
    name: "uname",
    group: "shell",
    hidden: true,
    summary: "Name the system.",
    run: ({ io, sh, args }) => {
      const env = sh.env();
      io.print(args.includes("-a") ? `bashfolio ${PROFILE.host} ${VERSION} ${env.browser} ${env.os}` : "bashfolio");
    },
  },
  { name: "exit", group: "shell", aliases: ["logout"], summary: "Close the session.", run: ({ sh }) => sh.exit() },

  // Fun
  {
    name: "art",
    group: "fun",
    aliases: ["asciiart"],
    usage: "art [name | group | random]",
    summary: "ASCII art to browse.",
    complete: () => ["random", ...Object.keys(ART), ...new Set(Object.values(ART).map((a) => a.group))],
    run: ({ io, args }) => {
      const q = args[0]?.toLowerCase();
      if (!q) return printArtIndex(io);
      if (q === "random") {
        const names = Object.keys(ART);
        return printArt(io, names[Math.floor(Math.random() * names.length)]);
      }
      if (ART[q]) return printArt(io, q);
      if (Object.values(ART).some((a) => a.group === q)) return printArtIndex(io, q);
      const near = closest(q, Object.keys(ART));
      fail(io, `art: ${q}: no such piece.${near ? ` Did you mean \`art ${near}\`?` : " Type `art` for the list."}`);
    },
  },
  { name: "sudo", group: "fun", summary: "Try it.", run: ({ io, sh, args }) => sudo(io, sh, args) },
  {
    name: "secret",
    group: "fun",
    summary: "Needs a password.",
    run: async ({ io }) => {
      const answer = await io.ask("Password: ", { mask: true });
      if (answer !== PROFILE.secret) return io.error("Wrong password.");
      io.print("You found the back room.", "out");
      printArt(io, "rushhiii");
    },
  },

  // Kept from the first version, so old habits still work.
  { name: "sudo_apt_update", hidden: true, summary: "", run: (ctx) => sudo(ctx.io, ctx.sh, ["apt", "update"]) },
  { name: "sudo_apt_upgrade", hidden: true, summary: "", run: (ctx) => sudo(ctx.io, ctx.sh, ["apt", "upgrade"]) },
  ...PROFILE.socials.map((s) => ({
    name: s.id,
    aliases: s.aliases ?? [],
    hidden: true,
    summary: `Open my ${s.label}.`,
    run: ({ io }) => {
      if (!s.url) return usage(io, `${s.label} isn't linked yet. \`socials\` lists where to find me.`);
      io.print(`Opening ${s.label} in a new tab…`, "muted");
      io.open(s.url);
    },
  })),
  ...Object.keys(ART).map((name) => ({ name, hidden: true, summary: ART[name].title, run: ({ io }) => printArt(io, name) })),
  ...[...new Set(Object.values(ART).map((a) => a.group))]
    .filter((g) => !ART[g] && !["me", "type", "games"].includes(g))
    .map((g) => ({ name: g, aliases: g === "computers" ? ["computer"] : [], hidden: true, summary: `ASCII art: ${g}.`, run: ({ io }) => printArtIndex(io, g) })),
];

export const startup = { banner, formatDate };
