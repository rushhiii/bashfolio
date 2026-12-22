// `node --check` over every script the site and tools ship.
import { readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const dirs = ["assets/js", "scripts", "tests"];
let count = 0;
for (const dir of dirs) {
  for (const name of readdirSync(dir)) {
    if (!/\.(m?js)$/.test(name)) continue;
    execFileSync(process.execPath, ["--check", join(dir, name)], { stdio: "inherit" });
    count++;
  }
}
console.log(`Syntax ok in ${count} files.`);
