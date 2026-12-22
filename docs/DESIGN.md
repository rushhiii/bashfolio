# Bashfolio design notes

A portfolio you explore by typing. Static HTML, one stylesheet, vanilla JS
modules, no build step. Deployed from the repo root on Netlify.

## Files

| File | What it holds |
|---|---|
| `assets/js/profile.js` | Bio, links, projects, the `secret` password. Edit this to change content. A social with an empty `url` stays hidden everywhere (socials, contact, open, completion) until it gets one. |
| `assets/js/commands.js` | Every command. Each gets `{ args, io, sh }` and never touches the DOM. |
| `assets/js/shell.js` | Parsing, history, Tab completion, typo suggestions. Pure. |
| `assets/js/fs.js` | The read-only filesystem behind `ls`, `cd`, `cat`, `tree`. |
| `assets/js/art.js` | The ASCII art, verbatim from the first version. |
| `assets/js/main.js` | The page: prompt, output, keys, the theme dot and its menu, first screen. |
| `assets/js/boot.js` | Applies the saved theme before first paint. |
| `assets/css/terminal.css` | Font, theme tokens, layout. |

## Tokens

Each theme sets the same tokens on `[data-theme]`: `--bg`, `--bg-2`,
`--text`, `--hl`, `--prompt`, `--out`, `--accent` (runnable commands),
`--link`, `--dir`, `--error`, `--caret`, `--sel-bg`/`--sel-fg`,
`--art-a`/`--art-b`. `--muted`, `--rule`, `--surface` and `--tint` are mixed
from them per theme. `[data-swatch]` reuses a theme's tokens, so a swatch
shows its own colours inside any other theme.

Every text token passes 4.5:1 against both background stops in all eight
themes (the lowest is Original's muted, 4.84).

## Decisions

- **The first version's voice is kept.** The prompt is
  `🗲@Browsercom$~SYSTEM~$rushhiii:~➤` (on narrow screens `rushhiii:~➤`), and
  the welcome is the original banner, system block and two green lines. `🗲`
  and `➤` come from a fallback font; JetBrains Mono has neither.
- **The original text shadows are back**, per theme, as `--glow-*` tokens:
  the glow on commands and folders, and the soft shadow over the art.
- **The font is a subset of the full JetBrains Mono release**
  (`scripts/build-font.py`), because the npm subsets leave out box drawing
  and block elements. Code ligatures are removed so `==` in art stays two
  characters.
- **Art fits the width by measurement.** `main.js` sizes each piece so it fits
  and each column is a whole number of device pixels. Block art (the banner)
  also overlaps its columns by one device pixel and is scaled back to width:
  Chromium antialiases every glyph edge, which otherwise draws hairline seams
  through solid letters at any size.
- **Output types itself out** as in the first version: each line sweeps in
  over 500ms, 80ms after the one before (faster for long output, never more
  than 1.2s in all). The prompt waits until it finishes; any key finishes it
  at once.
- **neofetch draws the Kali dragon** with the visitor's real details in its
  empty corner (`corner` in `art.js`), and below it when the dragon is
  too small to read them over.
- **Everything typed is escaped.** Output is built with the `h` tagged
  template in `html.js`, and the CSP in `_headers` allows no inline script or
  style.
- **Old habits still work.** Every command from the first version runs,
  and saved themes carry over from the old `selectedTheme` key.

## Checks

```sh
npm run check   # syntax and unit tests
npm run shots   # Chromium and WebKit at 1280×710 and 430×932: keys, overflow, CSP, screenshots in shots/
```
