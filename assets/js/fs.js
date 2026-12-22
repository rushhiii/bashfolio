// A small read-only filesystem built from the profile and the art, so `ls`,
// `cd`, `cat`, `tree` and path completion work on real content.
"use strict";

const dir = (children = {}) => ({ type: "dir", children });
const file = (kind, ref) => ({ type: "file", kind, ref });

export function buildFs(profile, art) {
  const projects = {};
  for (const p of profile.projects) projects[`${p.id}.md`] = file("project", p.id);
  const pieces = {};
  for (const name of Object.keys(art)) pieces[name] = file("art", name);

  const home = dir({
    "about.txt": file("about"),
    "contact.txt": file("contact"),
    projects: dir(projects),
    art: dir(pieces),
    ".secret": file("secret"),
  });
  const root = dir({ home: dir({ [profile.handle]: home }) });
  return { root, home: ["home", profile.handle] };
}

/** Resolve a path against the working directory into clean path parts. */
export function resolve(cwd, path, home) {
  let parts;
  if (!path || path === "~") return [...home];
  if (path.startsWith("~/")) parts = [...home, ...path.slice(2).split("/")];
  else if (path.startsWith("/")) parts = path.split("/");
  else parts = [...cwd, ...path.split("/")];
  const out = [];
  for (const p of parts) {
    if (!p || p === ".") continue;
    if (p === "..") out.pop();
    else out.push(p);
  }
  return out;
}

export function lookup(root, parts) {
  let node = root;
  for (const p of parts) {
    if (node.type !== "dir" || !Object.hasOwn(node.children, p)) return null;
    node = node.children[p];
  }
  return node;
}

/** `/home/rushhiii/projects` → `~/projects`. */
export function format(parts, home) {
  const inHome = home.every((p, i) => parts[i] === p);
  if (inHome) return "~" + (parts.length > home.length ? "/" + parts.slice(home.length).join("/") : "");
  return "/" + parts.join("/");
}

/** Sorted entries of a directory; dotfiles only with `all`. */
export function entries(node, all = false) {
  return Object.keys(node.children)
    .filter((n) => all || !n.startsWith("."))
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ name, node: node.children[name] }));
}

/**
 * Completion candidates for a partial path: `pro` → `projects/`,
 * `projects/b` → `projects/bashfolio.md`. Directories end in `/`.
 * `only` limits files to the given kinds (`cat` wants files, `cd` dirs).
 */
export function pathCandidates(fs, cwd, word, only = null) {
  const slash = word.lastIndexOf("/");
  const base = slash >= 0 ? word.slice(0, slash + 1) : "";
  const parent = lookup(fs.root, resolve(cwd, base || ".", fs.home));
  if (!parent || parent.type !== "dir") return [];
  const showHidden = word.slice(slash + 1).startsWith(".");
  return entries(parent, showHidden)
    .filter(({ node }) => node.type === "dir" || !only || only.includes("file"))
    .map(({ name, node }) => base + name + (node.type === "dir" ? "/" : ""));
}
