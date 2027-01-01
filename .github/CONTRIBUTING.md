# Contributing

New themes, ASCII art, commands and fixes are welcome. For a larger change, open an issue first.

## Set up

```bash
git clone https://github.com/rushhiii/bashfolio.git
cd bashfolio
npm install
npx playwright install chromium webkit
npm run dev        # http://127.0.0.1:8000
```

## Where to make a change

| To add | Edit |
|---|---|
| A command | [`assets/js/commands.js`](../assets/js/commands.js): one object in `COMMANDS`. It prints through `io` and never touches the page directly. |
| A theme | [`assets/css/terminal.css`](../assets/css/terminal.css), one block per `[data-theme]`, and its name in [`assets/js/themes.js`](../assets/js/themes.js) |
| Art | [`assets/js/art.js`](../assets/js/art.js) |

[`docs/DESIGN.md`](../docs/DESIGN.md) explains how the pieces fit together.

## Before you open a pull request

```bash
npm run check      # syntax check and unit tests
npm run shots      # browser checks in Chromium and WebKit
```

- Keep it plain HTML, CSS and JavaScript: no runtime dependencies and no build step.
- Add a unit test for a new command.
- Leave the personal details in `assets/js/profile.js` as they are.

The repository is [all rights reserved](../LICENSE). By opening a pull request you agree that your change may be used and published as part of it.
