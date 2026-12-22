import { test } from "node:test";
import assert from "node:assert/strict";
import { tokenize, distance, closest, commonPrefix, History, complete } from "../assets/js/shell.js";

test("tokenize splits words and honours quotes and escapes", () => {
  assert.deepEqual(tokenize("  ls   -a  projects "), ["ls", "-a", "projects"]);
  assert.deepEqual(tokenize(`echo "hello world" 'it''s' a\\ b`), ["echo", "hello world", "its", "a b"]);
  assert.deepEqual(tokenize(`echo ""`), ["echo", ""]);
  assert.deepEqual(tokenize(""), []);
});

test("distance counts edits, with a swap as one", () => {
  assert.equal(distance("help", "help"), 0);
  assert.equal(distance("hlep", "help"), 1);
  assert.equal(distance("projcts", "projects"), 1);
  assert.equal(distance("abc", ""), 3);
});

test("closest suggests near commands and nothing for noise", () => {
  const names = ["help", "projects", "socials", "whois", "ls", "cd"];
  assert.equal(closest("projcts", names), "projects");
  assert.equal(closest("Hepl", names), "help");
  assert.equal(closest("xyzzy", names), null);
  assert.equal(closest("sl", names), "ls");
});

test("commonPrefix", () => {
  assert.equal(commonPrefix(["computer1", "computer3", "computer4"]), "computer");
  assert.equal(commonPrefix([]), "");
});

test("history walks back, filters by what was typed, and restores the draft", () => {
  const h = new History(["help", "projects", "theme matrix", "help"]);
  assert.equal(h.prev(""), "help");
  assert.equal(h.prev("help"), "theme matrix");
  assert.equal(h.next(), "help");
  assert.equal(h.next(), "");

  const f = new History(["theme paper", "ls", "theme matrix"]);
  assert.equal(f.prev("the"), "theme matrix");
  assert.equal(f.prev("theme matrix"), "theme paper");
  assert.equal(f.prev("theme paper"), null);
  assert.equal(f.next(), "theme matrix");
  assert.equal(f.next(), "the");
});

test("history skips repeats, blanks and lines starting with a space", () => {
  const h = new History();
  h.push("ls");
  h.push("ls");
  h.push("   ");
  h.push(" secret");
  assert.deepEqual(h.entries, ["ls"]);
});

test("history hint and !! expansion", () => {
  const h = new History(["theme paper", "help"]);
  assert.equal(h.hint("the"), "me paper");
  assert.equal(h.hint("help"), "");
  assert.equal(h.expand("sudo !!"), "sudo help");
  assert.equal(h.expand("!1"), "theme paper");
  assert.equal(h.expand("!9"), null);
  assert.equal(h.expand("echo hi"), "echo hi");
});

test("complete finishes a unique command and lists ambiguous ones", () => {
  const sources = { commands: ["help", "history", "projects"], args: () => [] };
  assert.deepEqual(complete("pro", 3, sources), { line: "projects ", caret: 9, matches: [] });
  const amb = complete("h", 1, sources);
  assert.equal(amb.line, "h");
  assert.deepEqual(amb.matches, ["help", "history"]);
  assert.equal(complete("hi", 2, sources).line, "history ");
});

test("complete hands arguments to the command and keeps folders open", () => {
  const sources = {
    commands: ["cd"],
    args: (cmd, words, word) => (cmd === "cd" ? ["projects/", "art/"] : []),
  };
  assert.equal(complete("cd pr", 5, sources).line, "cd projects/");
  assert.equal(complete("cd pr && x", 5, sources).line, "cd projects/ && x");
});
