import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFs, resolve, lookup, format, entries, pathCandidates } from "../assets/js/fs.js";
import { PROFILE } from "../assets/js/profile.js";
import { ART } from "../assets/js/art.js";

const fs = buildFs(PROFILE, ART);
const home = fs.home;

test("resolve handles ~, .., absolute and relative paths", () => {
  assert.deepEqual(resolve(home, "~", home), home);
  assert.deepEqual(resolve(home, "projects", home), [...home, "projects"]);
  assert.deepEqual(resolve([...home, "projects"], "..", home), home);
  assert.deepEqual(resolve(home, "~/art/./dragon", home), [...home, "art", "dragon"]);
  assert.deepEqual(resolve(home, "/home", home), ["home"]);
  assert.deepEqual(resolve(["home"], "../../..", home), []);
});

test("lookup finds files and folders and nothing else", () => {
  assert.equal(lookup(fs.root, [...home, "projects"]).type, "dir");
  assert.equal(lookup(fs.root, [...home, "about.txt"]).kind, "about");
  assert.equal(lookup(fs.root, [...home, "nope"]), null);
  assert.equal(lookup(fs.root, [...home, "about.txt", "x"]), null);
  assert.equal(lookup(fs.root, [...home, "constructor"]), null);
});

test("every project and art piece has a file", () => {
  for (const p of PROFILE.projects) assert.ok(lookup(fs.root, [...home, "projects", `${p.id}.md`]));
  for (const a of Object.keys(ART)) assert.ok(lookup(fs.root, [...home, "art", a]));
});

test("format shows home as ~", () => {
  assert.equal(format(home, home), "~");
  assert.equal(format([...home, "projects"], home), "~/projects");
  assert.equal(format(["home"], home), "/home");
});

test("entries hide dotfiles unless asked", () => {
  const node = lookup(fs.root, home);
  assert.ok(!entries(node).some((e) => e.name === ".secret"));
  assert.ok(entries(node, true).some((e) => e.name === ".secret"));
});

test("path candidates complete folders with a slash", () => {
  assert.ok(pathCandidates(fs, home, "pro").includes("projects/"));
  assert.ok(pathCandidates(fs, home, "projects/b").includes("projects/bashfolio.md"));
  assert.ok(pathCandidates(fs, home, ".").includes(".secret"));
  assert.ok(!pathCandidates(fs, home, "", ["dir"]).includes("about.txt"));
  assert.deepEqual(pathCandidates(fs, home, "nope/x"), []);
});
