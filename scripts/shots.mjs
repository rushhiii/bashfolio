// Browser checks: start the local server, then in Chromium and WebKit at the
// laptop (1280×710) and phone (430×932) sizes, type real commands, measure
// overflow, collect console and CSP errors, and save screenshots to shots/.
//   npm run shots            all checks
//   npm run shots -- quick   one theme per size
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium, webkit } from "playwright";

const PORT = 8000;
const URL = `http://127.0.0.1:${PORT}/`;
const quick = process.argv.includes("quick");
mkdirSync("shots", { recursive: true });

// Reuse a preview server that is already running (npm run dev), else start one.
const running = await fetch(URL).then((r) => r.ok, () => false);
const server = running ? null : spawn(process.execPath, ["scripts/serve.mjs"], { env: { ...process.env, PORT: String(PORT) }, stdio: "pipe" });
if (server) await new Promise((r) => server.stdout.once("data", r));

const failures = [];
const check = (ok, message) => {
  if (!ok) failures.push(message);
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`);
};

const sizes = [
  { name: "laptop", viewport: { width: 1280, height: 710 }, deviceScaleFactor: 1.5 },
  { name: "phone", viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
];
const themes = quick ? ["aurora"] : ["aurora", "paper", "matrix", "original"];

async function open(browser, size, theme, { fresh = true } = {}) {
  const context = await browser.newContext({ ...size, reducedMotion: "reduce" });
  await context.addInitScript(
    ([t, fresh]) => {
      if (fresh && !sessionStorage.getItem("seeded")) {
        localStorage.clear();
        sessionStorage.setItem("seeded", "1");
      }
      localStorage.setItem("bashfolio:theme", t);
    },
    [theme, fresh],
  );
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL);
  await page.waitForFunction(() => document.body.classList.contains("is-ready"));
  await page.evaluate(() => document.fonts.ready);
  return { context, page, errors };
}

async function type(page, line, size) {
  if (size.hasTouch) await page.tap("#cmd");
  else await page.click("#cmd");
  await page.keyboard.type(line);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(80);
}

/** Screenshot without counting the CSP notice WebKit logs for Playwright's own injected style. */
async function shot(page, errors, path, opts = {}) {
  const before = errors.length;
  await page.screenshot({ path, caret: "initial", ...opts });
  await page.waitForTimeout(20);
  errors.splice(before);
}

/** Elements that hold text and stick out past the window. */
const overflow = (page) =>
  page.evaluate(() => {
    const doc = document.documentElement;
    const wide = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > innerWidth + 1 && !el.closest(".art, .plain, .quick")) {
        wide.push(`${el.tagName.toLowerCase()}.${el.className}`.slice(0, 60) + ` right=${Math.round(r.right)}`);
      }
    }
    return { page: doc.scrollWidth - doc.clientWidth, wide: wide.slice(0, 5) };
  });

for (const [browserName, type_] of [["chromium", chromium], ["webkit", webkit]]) {
  const browser = await type_.launch();
  for (const size of sizes) {
    for (const theme of themes) {
      const tag = `${browserName} ${size.name} ${theme}`;
      const { context, page, errors } = await open(browser, size, theme);

      check((await page.getAttribute("html", "data-theme")) === theme, `${tag}: theme applied before paint`);
      await shot(page, errors, `shots/${browserName}-${size.name}-${theme}-home.png`);

      const banner = await page.$eval(".art.banner", (el) => ({ w: el.scrollWidth, c: el.clientWidth, fs: parseFloat(getComputedStyle(el).fontSize) }));
      check(banner.w <= banner.c + 1, `${tag}: banner fits (${banner.w} in ${banner.c} at ${banner.fs.toFixed(1)}px)`);

      for (const line of ["help", "projects", "neofetch", "ls", "art beatles", "tree"]) await type(page, line, size);
      const o = await overflow(page);
      check(o.page <= 0 && !o.wide.length, `${tag}: nothing past the window (${o.page}px${o.wide.length ? "; " + o.wide.join(", ") : ""})`);
      await shot(page, errors, `shots/${browserName}-${size.name}-${theme}-commands.png`);
      await shot(page, errors, `shots/${browserName}-${size.name}-${theme}-full.png`, { fullPage: true });
      check(!errors.length, `${tag}: no console or CSP errors${errors.length ? " — " + errors.join(" | ") : ""}`);
      await context.close();
    }

    // Keyboard behaviour, once per size.
    const tag = `${browserName} ${size.name}`;
    const { context, page, errors } = await open(browser, size, "aurora");
    const input = page.locator("#cmd");
    if (size.hasTouch) await page.tap("#cmd");
    else await page.click("#cmd");

    await page.keyboard.type("pro");
    await page.keyboard.press("Tab");
    check((await input.inputValue()) === "projects ", `${tag}: Tab completes a command`);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(60);
    check(await page.locator("#log").getByText("Bashfolio", { exact: true }).count() > 0, `${tag}: projects lists Bashfolio`);

    await page.keyboard.type("cd pr");
    await page.keyboard.press("Tab");
    check((await input.inputValue()) === "cd projects/", `${tag}: Tab completes a folder`);
    await page.keyboard.press("Enter");
    check((await page.textContent("#ps1")).includes("~/projects"), `${tag}: prompt shows the folder`);

    await page.keyboard.press("ArrowUp");
    check((await input.inputValue()) === "cd projects/", `${tag}: ↑ recalls the last command`);
    await page.keyboard.press("ArrowDown");
    check((await input.inputValue()) === "", `${tag}: ↓ returns to an empty line`);

    await page.keyboard.type("hlep");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(60);
    check(await page.locator("#log .error").last().textContent().then((t) => t.includes("Did you mean help")), `${tag}: typo suggests a command`);

    await page.keyboard.type('echo <img src=x onerror="document.body.dataset.pwned=1">');
    await page.keyboard.press("Enter");
    await page.waitForTimeout(60);
    check((await page.getAttribute("body", "data-pwned")) === null && (await page.locator("#log img").count()) === 0, `${tag}: typed HTML stays text`);

    await page.keyboard.type("theme paper");
    await page.keyboard.press("Enter");
    check((await page.getAttribute("html", "data-theme")) === "paper", `${tag}: theme command switches theme`);
    await page.keyboard.type("the");
    check((await page.textContent(".m-ghost")) === "me paper", `${tag}: history suggestion appears as ghost text`);
    await page.keyboard.press("ArrowRight");
    check((await input.inputValue()) === "theme paper", `${tag}: → accepts the suggestion`);
    await page.keyboard.press("Control+u");

    await page.keyboard.type("sudo apt upgrade");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#prompt.is-asking");
    check((await page.textContent("#ps1")).includes("[Y/n]"), `${tag}: sudo asks to continue`);
    await page.keyboard.type("n");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => !document.querySelector("#prompt.is-busy"));
    check(await page.locator("#log").getByText("Abort.").count() === 1, `${tag}: answering n aborts`);

    await page.keyboard.type("secret");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#prompt.is-asking");
    await page.keyboard.type("nope");
    check((await page.textContent(".m-before")) === "****", `${tag}: password is masked`);
    await page.keyboard.press("Control+c");
    await page.waitForFunction(() => !document.querySelector("#prompt.is-asking"));
    check(true, `${tag}: Ctrl+C cancels the question`);

    await page.click('#log .cmd[data-run="help"]', { timeout: 2000 }).catch(() => {});
    await page.keyboard.press("Control+l");
    check((await page.locator("#log > *").count()) === 0, `${tag}: Ctrl+L clears`);

    if (size.hasTouch) {
      await page.tap('#quick [data-run="whois"]');
      await page.waitForTimeout(80);
      check(await page.locator("#log").getByText("CS student at TMU", { exact: false }).count() > 0, `${tag}: quick command runs on tap`);
    } else {
      await page.click("#theme-button");
      await page.waitForSelector("#theme-menu:popover-open");
      await page.waitForFunction(() => document.activeElement?.closest("#theme-menu"));
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      check((await page.getAttribute("html", "data-theme")) !== "paper", `${tag}: theme menu works by keyboard`);
      await shot(page, errors, `shots/${browserName}-${size.name}-menu.png`);
    }

    await page.keyboard.type("exit");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(60);
    check(await page.locator("#terminal.is-closed").count() === 1, `${tag}: exit closes the session`);
    await page.keyboard.press("a");
    check(await page.locator("#terminal.is-closed").count() === 0, `${tag}: a key starts a new session`);

    check(!errors.length, `${tag}: no errors while typing${errors.length ? " — " + errors.join(" | ") : ""}`);
    await context.close();

  }
  await browser.close();
}

server?.kill();
console.log(failures.length ? `\n${failures.length} check(s) failed.` : "\nAll browser checks passed.");
process.exit(failures.length ? 1 : 0);
