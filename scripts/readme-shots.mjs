// README images: shoot the real build in Chromium and save framed PNGs to
// .github/assets/. Run after a visual change so the README stays true.
//   npm run readme-shots
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const PORT = 8000;
const URL = `http://127.0.0.1:${PORT}/`;
const OUT = ".github/assets";
mkdirSync(OUT, { recursive: true });

const running = await fetch(URL).then((r) => r.ok, () => false);
const server = running ? null : spawn(process.execPath, ["scripts/serve.mjs"], { env: { ...process.env, PORT: String(PORT) }, stdio: "pipe" });
if (server) await new Promise((r) => server.stdout.once("data", r));

const laptop = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const hero = { viewport: { width: 1280, height: 600 }, deviceScaleFactor: 2 };
const tile = { viewport: { width: 640, height: 300 }, deviceScaleFactor: 2 };
const phone = { viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const browser = await chromium.launch();

/** A fresh session in one theme, after running each command in turn. */
async function capture(size, theme, commands = []) {
  const context = await browser.newContext({ ...size, reducedMotion: "reduce" });
  await context.addInitScript((t) => {
    localStorage.clear();
    localStorage.setItem("bashfolio:theme", t);
  }, theme);
  const page = await context.newPage();
  await page.goto(URL);
  await page.waitForFunction(() => document.body.classList.contains("is-ready"));
  await page.evaluate(() => document.fonts.ready);
  for (const line of commands) {
    await page.locator("#cmd").focus();
    await page.keyboard.type(line);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => !document.querySelector("#prompt.is-busy"));
  }
  await page.locator("#cmd").focus();
  await page.waitForTimeout(400);
  const png = await page.screenshot({ caret: "initial" });
  const colors = await page.evaluate(() => {
    const css = getComputedStyle(document.documentElement);
    return { bg: css.getPropertyValue("--bg").trim(), fg: css.getPropertyValue("--prompt").trim() };
  });
  await context.close();
  return { png, ...colors };
}

/** Lay shots out on a transparent sheet with rounded corners and a hairline edge. */
async function frame(name, tiles, { columns = tiles.length, width, radius = 14, gap = 24, labels = false } = {}) {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const cells = tiles
    .map(
      (t) => `<figure><img src="data:image/png;base64,${t.png.toString("base64")}">${
        labels ? `<figcaption style="background:${t.bg};color:${t.fg}">${t.label}</figcaption>` : ""
      }</figure>`,
    )
    .join("");
  await page.setContent(`<!doctype html><style>
    body{margin:0;background:transparent}
    main{display:grid;grid-template-columns:repeat(${columns},1fr);gap:${gap}px;width:${width}px;padding:2px}
    figure{margin:0;position:relative;border-radius:${radius}px;overflow:hidden;box-shadow:0 0 0 1px #8885}
    img{display:block;width:100%}
    figcaption{position:absolute;left:12px;bottom:12px;padding:4px 10px;border-radius:6px;
      font:600 22px/1.3 ui-monospace,Consolas,monospace;box-shadow:0 0 0 1px #8886}
  </style><main>${cells}</main>`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  const png = await page.locator("main").screenshot({ omitBackground: true });
  writeFileSync(`${OUT}/${name}.png`, png);
  console.log(`saved ${OUT}/${name}.png`);
  await page.close();
}

const [dark, light] = await Promise.all([capture(hero, "aurora", ["whois"]), capture(hero, "paper", ["whois"])]);
await frame("hero-dark", [dark], { width: 2560, radius: 24 });
await frame("hero-light", [light], { width: 2560, radius: 24 });

await frame("neofetch", [await capture(laptop, "aurora", ["clear", "neofetch"])], { width: 2560, radius: 24 });
await frame("help", [await capture(laptop, "espresso", ["clear", "help"])], { width: 2560, radius: 24 });

const ids = ["aurora", "original", "espresso", "matrix", "synthwave", "bw", "academia", "paper"];
const names = { bw: "B&W" };
const themed = await Promise.all(ids.map((id) => capture(tile, id, ["clear", "whois"])));
await frame(
  "themes",
  themed.map((t, i) => ({ ...t, label: names[ids[i]] ?? ids[i][0].toUpperCase() + ids[i].slice(1) })),
  { columns: 4, width: 2560, radius: 12, gap: 20, labels: true },
);

const phones = await Promise.all([capture(phone, "aurora"), capture(phone, "academia", ["clear", "projects"]), capture(phone, "paper", ["clear", "socials"])]);
await frame("phone", phones, { width: 1800, radius: 36, gap: 40 });

await browser.close();
server?.kill();
