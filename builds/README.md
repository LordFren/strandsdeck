# Browser builds

Run `pnpm build` from the project folder. Each folder below is then a ready-to-load extension:

| Folder | Load it in |
| --- | --- |
| `chrome/` | Chrome: `chrome://extensions` → Developer mode → **Load unpacked** |
| `brave/` | Brave: `brave://extensions` → Developer mode → **Load unpacked** |
| `edge/` | Edge: `edge://extensions` → Developer mode → **Load unpacked** (also works for Vivaldi, Opera and Arc) |
| `firefox/` | Firefox 147 or newer: `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → pick `firefox/manifest.json` |

After a rebuild, click the reload ↻ button on the extension card; you don't need to load it again.
Firefox forgets temporary add-ons when it restarts. For a permanent install, Mozilla has to sign it: submit the zip from `pnpm zip` as an unlisted add-on on addons.mozilla.org.

`pnpm dev` (hot reload) writes to `chrome-dev/` and `firefox-dev/` and opens its own browser window.
