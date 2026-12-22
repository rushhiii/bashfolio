<!-- [![Bashfolio banner](https://raw.githubusercontent.com/rushhiii/bashfolio/refs/heads/main/assets/repo_banner_1.png)](https://rushi-bashfolio.netlify.app) -->

<h1 align="center">Bashfolio</h1>

<p align="center">
  A portfolio you explore by typing. A terminal in the browser, built with plain HTML, CSS and JavaScript modules.
</p>

<p align="center">
  <a href="https://rushi-bashfolio.netlify.app"><img src="https://img.shields.io/badge/live-rushi--bashfolio.netlify.app-2f7a4f?style=for-the-badge&amp;labelColor=1e2030&amp;logo=gnubash&amp;logoColor=50fa7b" alt="Live site: rushi-bashfolio.netlify.app"></a>
  <a href="https://app.netlify.com/projects/rushii-portfolio/deploys"><img src="https://img.shields.io/netlify/365f64ea-82f2-476a-8b3b-0b2067105c22?style=for-the-badge&amp;labelColor=1e2030&amp;label=deploy&amp;logo=netlify&amp;logoColor=00c7b7&amp;color=2a2e45" alt="Netlify deploy status"></a>
  <br>
  <img src="https://img.shields.io/badge/HTML5-2a2e45?style=for-the-badge&amp;logo=html5&amp;logoColor=e34f26" alt="HTML5">
  <img src="https://img.shields.io/badge/CSS-2a2e45?style=for-the-badge&amp;logo=css&amp;logoColor=1572b6" alt="CSS">
  <img src="https://img.shields.io/badge/JavaScript-ES_modules-2a2e45?style=for-the-badge&amp;labelColor=1e2030&amp;logo=javascript&amp;logoColor=f7df1e" alt="JavaScript ES modules">
  <img src="https://img.shields.io/badge/dependencies-0-2a2e45?style=for-the-badge&amp;labelColor=1e2030" alt="Zero runtime dependencies">
  <img src="https://img.shields.io/badge/build_step-none-2a2e45?style=for-the-badge&amp;labelColor=1e2030" alt="No build step">
  <br>
  <img src="https://img.shields.io/badge/tests-node:test-2a2e45?style=for-the-badge&amp;labelColor=1e2030&amp;logo=nodedotjs&amp;logoColor=5fa04e" alt="Tests with node:test">
  <img src="https://img.shields.io/badge/browser_checks-Playwright-2a2e45?style=for-the-badge&amp;labelColor=1e2030" alt="Browser checks with Playwright">
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/rushhiii/bashfolio?style=for-the-badge&amp;labelColor=1e2030&amp;logo=opensourceinitiative&amp;logoColor=3da639&amp;color=2a2e45" alt="MIT license"></a>
  <a href="https://github.com/rushhiii/bashfolio/commits/main"><img src="https://img.shields.io/github/last-commit/rushhiii/bashfolio?style=for-the-badge&amp;labelColor=1e2030&amp;logo=git&amp;logoColor=f05032&amp;color=2a2e45" alt="Last commit"></a>
  <a href="https://github.com/rushhiii/bashfolio/stargazers"><img src="https://img.shields.io/github/stars/rushhiii/bashfolio?style=for-the-badge&amp;labelColor=1e2030&amp;logo=github&amp;logoColor=white&amp;color=2a2e45" alt="GitHub stars"></a>
</p>

<p align="center">
  <a href="https://rushi-bashfolio.netlify.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/hero-dark.png">
      <img src="./.github/assets/hero-light.png" alt="Bashfolio: the welcome banner, then the whois command" width="100%">
    </picture>
  </a>
</p>

## Contents

- [Contents](#contents)
- [Overview](#overview)
- [Commands](#commands)
  - [Keyboard](#keyboard)
- [Features](#features)
- [Screenshots](#screenshots)
- [Run it locally](#run-it-locally)
- [Make it yours](#make-it-yours)
- [Deploy](#deploy)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [License](#license)
- [Contact](#contact)

## Overview

Bashfolio is my personal portfolio, written as a Unix shell. The page opens on a welcome banner and a prompt. Type `help` to see what you can run, or click any command in the output to run it.

Version 2.0 is a full rebuild of the first version. It keeps the original banner, prompt, themes and typing effect, and adds a real shell underneath: Tab completion, history, suggestions, a small filesystem and a test suite. Nothing runs on a server. Every command is JavaScript in your browser.

## Commands

| Group | Command | What it does |
|---|---|---|
| About | `whois` | Who I am, in a few lines |
| | `whoami` | Who's logged in |
| | `neofetch` | Your session, neofetch-style, with the Kali dragon |
| Work | `projects` | What I've built, with links |
| | `ls`, `cd`, `cat` | Browse the portfolio as folders and files |
| | `open <name>` | Open a project or profile in a new tab |
| Contact | `socials` | Where to find me |
| | `email [open \| copy]` | My email address, to open or copy |
| Shell | `help [command]` | The command list, or details on one command |
| | `history [-c]` | The commands you've run |
| | `theme [name]` | Change the colours |
| | `clear`, `banner`, `exit` | Clear the screen, show the banner again, close the session |
| Fun | `art [name \| group \| random]` | ASCII art to browse |
| | `sudo`, `secret` | Try them |

There are a few more that `help` doesn't list, such as `tree`, `pwd`, `date`, `uname` and `echo`.

### Keyboard

| Key | Action |
|---|---|
| <kbd>Tab</kbd> | Complete a command, path or argument |
| <kbd>→</kbd> or <kbd>End</kbd> | Accept the grey suggestion |
| <kbd>↑</kbd> <kbd>↓</kbd> | Walk your history; what you've typed filters it |
| <kbd>Ctrl</kbd>+<kbd>L</kbd> | Clear the screen |
| <kbd>Ctrl</kbd>+<kbd>C</kbd> | Cancel the current line |
| <kbd>Ctrl</kbd>+<kbd>U</kbd> | Delete back to the start of the line |
| `!!`, `!n` | Run the last command again, or command number *n* |

## Features

**The shell**
- Tab completion for commands, paths, project names and theme names.
- Suggestions as you type: your history appears in grey ahead of the cursor.
- Typos get a "Did you mean" with the right command one click away.
- A read-only filesystem behind `ls`, `cd`, `cat` and `tree`.
- `neofetch` reads your real browser, OS, screen size, theme and uptime.

**The interface**
- Each command in the output is a button, so you can explore without typing.
- On phones, a row of chips under the prompt runs the common commands.
- Eight themes: Aurora, Original, Espresso, Matrix, Synthwave, B&W, Academia and Paper. Your choice is saved.
- Output types itself in line by line, as in the first version. Any key skips the animation, and it's off when your system asks for reduced motion.
- The ASCII art scales to the width of the screen, so the banner never wraps.

**The build**
- No framework, no bundler, no runtime dependencies. The site is the files in this repo.
- JetBrains Mono is self-hosted and subset to the characters the art needs.
- A strict Content Security Policy in [`_headers`](./_headers): only this site's own scripts, styles and fonts load.
- Unit tests with `node:test`, plus Playwright checks in Chromium and WebKit at laptop and phone sizes.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="./.github/assets/neofetch.png" alt="The neofetch command with the Kali dragon"></td>
    <td width="50%"><img src="./.github/assets/help.png" alt="The help command in the Espresso theme"></td>
  </tr>
  <tr>
    <td align="center"><code>neofetch</code></td>
    <td align="center"><code>help</code></td>
  </tr>
</table>

**Eight themes**, switched with the dot in the corner or `theme <name>`:

<img src="./.github/assets/themes.png" alt="The eight themes: Aurora, Original, Espresso, Matrix, Synthwave, B&W, Academia and Paper" width="100%">

**On a phone**, with touch chips under the prompt:

<img src="./.github/assets/phone.png" alt="Bashfolio on a phone in three themes" width="100%">

## Run it locally

Any static file server works. The repo's own server also applies the security headers from `_headers`, so the page behaves as it does on Netlify.

```bash
git clone https://github.com/rushhiii/bashfolio.git
cd bashfolio
npm run dev        # http://127.0.0.1:8000
```

`npm run dev` needs only Node.js. To run the checks, install the dev dependency (Playwright) first:

```bash
npm install
npx playwright install chromium webkit

npm run check          # syntax check and unit tests
npm run shots          # browser checks in Chromium and WebKit, screenshots in shots/
npm run readme-shots   # regenerate the images in .github/assets/
```

## Make it yours

Everything personal lives in one file, [`assets/js/profile.js`](./assets/js/profile.js): your name, the prompt, bio lines, email, socials and projects. The commands read from it, so you rarely need to edit anything else.

```js
socials: [
  { id: "github", label: "GitHub", handle: "github/you", url: "https://github.com/you" },
  // An empty url keeps a profile hidden until you add one.
  { id: "linkedin", label: "LinkedIn", handle: "", url: "" },
],
```

| To change | Edit |
|---|---|
| Name, bio, email, socials, projects | [`assets/js/profile.js`](./assets/js/profile.js) |
| Colours and theme glows | [`assets/css/terminal.css`](./assets/css/terminal.css), one block per `[data-theme]` |
| Theme names in the menu | [`assets/js/themes.js`](./assets/js/themes.js) |
| ASCII art | [`assets/js/art.js`](./assets/js/art.js) |
| Commands | [`assets/js/commands.js`](./assets/js/commands.js) |

A command is one object in the `COMMANDS` list. It gets `io` to print and never touches the page directly, so it can be unit tested:

```js
{
  name: "resume",
  group: "work",
  summary: "Open my résumé.",
  run: ({ io }) => io.open("./assets/resume.pdf"),
},
```

[`docs/DESIGN.md`](./docs/DESIGN.md) explains how the pieces fit together: the files, the theme tokens, the typing effect and how the art is fitted to the screen.

## Deploy

The site is static, with no build command. The publish directory is the repo root.

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/rushhiii/bashfolio)

- **Netlify** (what this site uses): leave the build command empty and publish the root. `_headers` is applied automatically.
- **Vercel** or **GitHub Pages**: these work as is, but they ignore `_headers`. To keep the security policy, move its headers into `vercel.json` or a `<meta>` tag.

## Project structure

```
bashfolio/
├── index.html              the page: prompt, log and theme menu
├── _headers                security and cache headers (Netlify)
├── assets/
│   ├── css/terminal.css    fonts, eight theme token sets, layout
│   ├── fonts/              JetBrains Mono subset and its licence
│   └── js/
│       ├── boot.js         applies the saved theme before first paint
│       ├── main.js         the page: input, output, typing effect, art fitting
│       ├── commands.js     every command
│       ├── profile.js      all personal content
│       ├── shell.js        parsing, history, completion, suggestions
│       ├── fs.js           the read-only filesystem
│       ├── html.js         escaped HTML templates
│       ├── themes.js       theme list and saved choice
│       ├── system.js       browser and OS detection
│       └── art.js          the ASCII art
├── docs/DESIGN.md          how it works
├── scripts/                local server, browser checks, font build
├── tests/                  unit tests
└── Tutorial/               a walkthrough of the first version
```

The [Tutorial](./Tutorial/) folder explains how version 1 was built. The ideas still apply, but the code has since been split into the modules above.

## Contributing

Issues and pull requests are welcome: new themes, art, commands or fixes. Please run `npm run check` and `npm run shots` before opening a pull request. The issue templates cover bug reports and feature requests.

## License

[MIT](./LICENSE). The JetBrains Mono font is under the [SIL Open Font License](./assets/fonts/OFL.txt).

## Contact

- Email: [rushiofficial1205@gmail.com](mailto:rushiofficial1205@gmail.com)
- GitHub: [@rushhiii](https://github.com/rushhiii)
- LinkedIn: [in/rushhiii](https://www.linkedin.com/in/rushhiii/)
- Instagram: [@the.tirth12](https://www.instagram.com/the.tirth12)
- My other portfolio: [rushhiii/portfolio](https://github.com/rushhiii/portfolio)
