# Claude Tiles

A userscript that gives [claude.ai/code](https://claude.ai/code) terminal-style split panes: several
live sessions side by side, dense monospaced text, and a Cylon-style orb under each one that shows
whether Claude is working or waiting for you.

It works with your existing sessions, Remote Control included. There is no server.

Unofficial: not made or endorsed by Anthropic. It depends on how claude.ai is built, so a site update
can break it. If that happens, turn the script off and the site is back to normal.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/). In Chrome or Edge, open the extension's
   details and turn on **Allow user scripts**.
2. Open [claude-tiles.user.js](https://raw.githubusercontent.com/michaelgtodd/claude-tiles/main/claude-tiles.user.js)
   and click **Install**.
3. Open or reload claude.ai/code and click **[tiles]** on the right edge.

On an iPad, use Safari with the [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) app
in place of Tampermonkey. Opening tiles there reloads the page once, at an address that keeps Safari
from offering the Claude app. When the on-screen keyboard is up, the pane you are typing in fills the
space above it and `[z]` lights up: tap it, or close the keyboard, to get your panes back. Tapping
another tab shows that one full size instead. `[?]` copies a layout report, for when something looks wrong.

Used in Chrome on Windows and Safari on iPad. Firefox on Android is untested.

## Use

| Action | Keys | Button |
|---|---|---|
| Open or exit tiles | `Alt+Shift+T` | `[tiles]` / `[exit]` |
| Split right / down | `Alt+Shift+=` / `Alt+Shift+-` | `[\|]` / `[-]` |
| Move between panes | `Alt+arrows` | the tabs |
| Zoom / close pane | `Alt+Shift+Z` / `Alt+Shift+W` | `[z]` / `[x]` |
| Reopen the last closed pane | `Alt+Shift+R` | `[undo]` |
| Text size | `Alt+Shift+,` / `Alt+Shift+.` | `[A-]` / `[A+]` |
| Copy a layout report | `Alt+Shift+D` | |

Drag the lines between panes to resize them. `claude.ai/code#tiles` opens straight into tiles.
The site's side panels stay hidden unless you open them.

## The orb

| Color | Meaning |
|---|---|
| Red, sweeping | Working, including subagents, shells and other background work |
| Cyan, breathing | Nothing running: your turn |
| Amber, pulsing | Asking for permission (not yet confirmed on a real prompt) |

The script reads this from what the page shows, and waits 5 seconds without any sign of work before
turning cyan.

## Settings

Edit the values at the top of the script: `FONT`, `SIZE`, `LINE`, `ACCENT`, `BLOCK_GAP`, `SIDE_PAD`,
`TABLE_LINES`, `PREVIEW`, `IDLE_AFTER` and `ORB`. An update from GitHub replaces your edits.

## Privacy

The script sends nothing anywhere. It keeps your pane layout, text size, on-screen keyboard
height and the addresses of the last 10 sessions you closed in the browser's localStorage. The only thing it clicks for you is the site's own button for hiding a side panel.

The layout report goes to your clipboard only. It holds element sizes and style names, the orb's
recent history and a few short status labels. Read it before you post it publicly.

## Develop

```sh
npm install
npm test
```

The tests run in headless Chrome, with a throwaway profile, against a stand-in page. They don't
touch claude.ai.

## Credits

The orb's motion and colors come from
[claude-cli-status-orb-mod](https://github.com/michaelgtodd/claude-cli-status-orb-mod).

## License

[MIT](LICENSE)
