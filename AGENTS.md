# AGENTS.md

Static RPN calculator for GitHub Pages (mvolkmann/rpn-calculator).
Plain HTML/CSS/JS — no build, no dependencies, no tests, no lint config.

## Files

- `index.html`, `app.js`, `styles.css` are the entire site.
- `app.js` is one IIFE: state (stack + currentEntry), render functions, click
  handlers. There is no framework or module system.

## Deployment

- Publish with `./deploy.sh` — never push to `gh-pages` or edit it by hand. The
  script builds a synthetic commit on `gh-pages` via `git commit-tree` and
  enables/verifies Pages through the `gh api`.
- `deploy.sh` only publishes the three files in its `files` array. **If you add
  a public asset (new JS/CSS/image), add it to that array** or it will 404 on
  the live site.
- `deploy.sh` requires `origin` to have exactly one fetch URL and one push URL,
  both pointing at `github.com:mvolkmann/rpn-calculator` (HTTPS or SSH); it
  fails otherwise.
- It needs an authenticated `gh` CLI. Inside the OpenCode sandbox
  `gh auth status` says "not logged in" but the proxy injects credentials —
  that's expected, don't try to log in.
- The script polls the live URL for up to ~150s to byte-compare published files
  before exiting 0.

## Verifying changes

- No test suite. Verify in a browser (chrome-devtools MCP is available): open
  `index.html` directly or serve the folder, then click through stack
  operations.
- Behavior worth checking after touching `app.js`: operators auto-push a pending
  entry; divide-by-zero and non-finite results restore operands and show a hint;
  entry editing enforces one decimal point, no leading zeros, 16-char max.

## Deliberate design constraints

- **Button-driven only — do not add keyboard input.** The file header comment
  states this is intentional.
- Theme: `localStorage` key `rpn-theme` (`"light"`/`"dark"`); falls back to
  `prefers-color-scheme`. An inline script in `index.html` `<head>` applies the
  theme before first paint — keep theme logic consistent between that script and
  `app.js`.
- All styling is CSS custom properties in `:root` (dark default) overridden by
  `[data-theme="light"]`.
