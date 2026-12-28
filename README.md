<img src="docs/icon.svg" alt="" width="72" />

# StrandsDeck

StrandsDeck (also written Strands Deck) is a new tab page for Chrome, Brave, Edge and Firefox that you set up yourself. It has favourites, search, news and notes, and you can drag and resize all of it.

**Get it for [Chrome, Brave and Edge](https://chromewebstore.google.com/detail/strandsdeck/pjklfeldjjigecijlibknkkdfkijhffd) or [Firefox](https://addons.mozilla.org/firefox/addon/strandsdeck/)**

![A StrandsDeck page with a clock, a search box, favourites, news and a note](docs/screenshot.jpg)

- As many links, widgets and pages as you want
- No account, tracking or ads. Your dashboard stays in your browser.
- Fonts, icons and wallpapers are included, so nothing has to download before the page shows
- English, German, Spanish, French and Hungarian

## Why I made this

The default new tab pages frustrated me. You get a few pinned links on top of a huge background picture, plus whatever limits the company behind the browser came up with. That's supposed to be minimalism, but to me it just feels artificial.

I wanted control over my own new tab again, and actual options. So this has a lot of them.

## Install

**Chrome, Brave, Edge and other Chromium browsers:** [Chrome Web Store](https://chromewebstore.google.com/detail/strandsdeck/pjklfeldjjigecijlibknkkdfkijhffd)

**Firefox 147 or newer:** [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/strandsdeck/)

Installed from a store, it updates itself. New versions can take a few days to get there.

### By hand

To get a new version before the stores have it:

1. Download the zip for your browser from the [latest release](https://github.com/LordFren/strandsdeck/releases/latest).
2. **Chrome, Brave, Edge, Vivaldi, Opera and Arc:** extract the zip into a folder you'll keep. Open `chrome://extensions` (`brave://extensions`, `edge://extensions`…), turn on **Developer mode**, click **Load unpacked** and pick the folder.
3. **Firefox 147 or newer:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick the zip. Firefox removes it when it restarts; only the version from Firefox Add-ons stays.

**To update** a version installed by hand, export a backup first (**Settings → Backup**). In Chrome and the others, replace the files in the *same* folder and click reload on the extension's card: in a different folder the browser sees a new extension, with an empty dashboard. In Firefox, load the new zip.

**To switch to the store version**, export a backup, install it from the store, import the backup there, and then remove the old one. Chrome and the others see them as two extensions, each with its own dashboard.

To build it yourself, see [Development](#development).

## Using it

A new tab starts with a clock, a search box and a few favourites. Most things are in the right-click menu (Shift + right-click opens the browser's own). The bar at the side has your pages, **Add widget**, **Edit layout** and **Settings**.

### Favourites

| To… | Do this |
| --- | --- |
| Add one | Click the **+** tile in a Links widget, or drop a link onto the widget |
| Add the site you're on | Click the StrandsDeck button in the browser's toolbar (it may be behind the puzzle-piece button), or right-click the page → **Add page to StrandsDeck** |
| Add a link from a page | Right-click the link → **Add link to StrandsDeck** |
| Edit or remove one | Right-click it |
| Reorder them | Drag them, also into another Links widget, or right-click → **Move left** / **Move right** |
| Import bookmarks | Right-click the widget → **Widget settings…** → **Import from bookmarks…** |

### Widgets and layout

1. Click **Add widget** in the bar and pick one. This also turns on edit mode.
2. Drag widgets to move them, and drag their edges to resize them. Links and News set their own height.
3. Click **Done** or press Esc.

Smaller windows get a fitting layout by themselves. To arrange one yourself, switch between **Wide**, **Medium** and **Narrow** in edit mode; **Back to automatic** undoes that. You can only pick sizes that fit in your window.

To change what a widget shows, right-click it → **Widget settings…**

### Pages

Click **+** in the bar to add a page, for example one for work and one for home. Right-click a page to rename it, change its icon, duplicate or delete it, or to make new tabs open on it. In **Settings → General** you can show pages as tabs across the top instead, or turn page navigation off; Alt+1 to 9 still switches pages then.

### Search

Type and press Enter. It searches with the engine set in your browser until you pick another. The button on the left of the box changes the engine. To use another engine just once, add its shortcut before or after your words:

| You type | What happens |
| --- | --- |
| `cats -yt` | searches YouTube for cats |
| `-w Budapest` | searches Wikipedia for Budapest |
| `-gh` | opens GitHub |
| `nas.local:8080` | opens that address |

Add your own engines and change shortcuts in **Settings → Search engines**. All built-in shortcuts are [listed here](docs/widgets.md#search-search).

### News

Click **+** in the News widget and enter a site, blog, YouTube channel, subreddit or GitHub repository, or pick a suggestion. StrandsDeck finds the feed for you. If a site can't be read without your permission, you'll see an **Allow** button, which gives access to that site only.

In the widget's settings you can filter by category, hide articles containing certain words, and choose between a list, cards and compact headlines.

### Notes and embedded pages

Double-click a note to write in it. [Markdown](https://www.markdownguide.org/basic-syntax/) works, and clicking away saves.

For an embed, paste the page's address in the widget's settings. Some sites refuse to be embedded. If a page needs you to be signed in, turn on **Allow cookies and sign-in**.

### Look

Right-click → **Change background…** for gradients, plain colours, the built-in wallpapers or your own image. **Settings → Appearance** also has light and dark mode, the accent colour, and how see-through and rounded the widgets are.

### Keyboard

| Keys | What they do |
| --- | --- |
| Alt+1 to 9 | Switch pages |
| Alt+↓ in the search box | Choose the search engine |
| Arrow keys, in edit mode | Move the focused widget |
| Shift + arrow keys, in edit mode | Resize it |
| Esc | Leave edit mode |
| Ctrl/⌘+Enter, in a note | Save it (Esc cancels) |

### Backup

Your dashboard lives in one browser and isn't synced. **Settings → Backup** saves it as a file, and imports it here or in another browser. Export one before you remove the extension or change browsers. The file includes your notes, so be careful who you share it with.

## Widgets

| Widget | What it does |
| --- | --- |
| Links | Favourites as tiles or a list; can import a bookmarks folder |
| Search | 11 built-in engines, your own engines, and shortcuts such as `cats -yt` |
| Clock | Time, date and greeting, in any time zone |
| News | Headlines from sites, blogs, YouTube channels and subreddits, as a list, cards or compact |
| Notes | A Markdown scratchpad |
| Embed | Any page that allows it, such as a Grafana panel or camera feed |

Every setting is described in [docs/widgets.md](docs/widgets.md).

## Troubleshooting

| Problem | What to do |
| --- | --- |
| The search box isn't focused in a new tab | Chrome and Brave keep the focus in the address bar. Click the page or press Tab. |
| Favourites show a globe or a letter instead of an icon | In **Settings → General**, turn on **Keep site icons on this device** and click **Save icons**. You can also give any favourite an emoji or image. |
| An embedded page stays empty | The site probably doesn't allow embedding. If it's your own server, check its `X-Frame-Options` or `frame-ancestors` setting. |
| A news source shows **Allow** | The site can't be read without your permission. Click it to allow that one site. |
| The dashboard is empty after an update | The browser probably loaded it from a different folder, as a new extension. Import your backup, or load it from the old folder again. |
| StrandsDeck is gone after restarting Firefox | That's how add-ons loaded by hand work. Install it from [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/strandsdeck/), and import your backup if needed. |

For anything else, [open an issue](https://github.com/LordFren/strandsdeck/issues).

## Development

You need [Node](https://nodejs.org) 22.22 or newer and [pnpm](https://pnpm.io).

```sh
git clone https://github.com/LordFren/strandsdeck.git
cd strandsdeck
pnpm install
pnpm dev
```

| Command | What it does |
| --- | --- |
| `pnpm dev`, `pnpm dev:firefox` | Opens a browser with the extension, and updates it as you edit |
| `pnpm build` | Makes a ready-to-load folder for each browser in [`builds/`](builds/README.md) |
| `pnpm test` | Runs the unit tests |
| `pnpm test:browser` | Builds the extension and tries it in a real Chromium ([needs a one-time setup](CONTRIBUTING.md#working-on-the-code)) |
| `pnpm typecheck`, `pnpm format` | Checks the types, tidies the code |
| `pnpm zip` | Makes the zips for releases and stores |

### Building the Firefox version from source

This makes the same extension as the one in the release. Our releases are built on Ubuntu with Node 22 (22.22.2 or newer) and pnpm 10.34.10:

```sh
npm install -g pnpm@10.34.10
pnpm install --frozen-lockfile
pnpm exec wxt zip -b firefox
```

The extension is in `builds/firefox`, and its zip is in `builds`.

### Where things are

```
src/entrypoints   new tab, toolbar popup, options page, background script
src/components    the page, grid, bars, dialogs and settings
src/widgets       one folder per widget
src/lib           storage, layouts, colours, translations and shared helpers
```

Built with [WXT](https://wxt.dev), [Svelte 5](https://svelte.dev) and [gridstack](https://gridstackjs.com).

- [CONTRIBUTING.md](CONTRIBUTING.md): how to help
- [docs/architecture.md](docs/architecture.md): how it works
- [docs/widgets.md](docs/widgets.md): widget settings, and writing your own
- [CHANGELOG.md](CHANGELOG.md): what changed
- [SECURITY.md](SECURITY.md): how to report a vulnerability

## Policies

- [Privacy policy](PRIVACY.md)
- [Terms of use](TERMS.md)
- [Accessibility statement](ACCESSIBILITY.md)
- [AI declaration](AI.md)

## Licence and credits

The code is released under the [MIT License](LICENSE). You may use, change and share it, also commercially, as long as you **keep the copyright and licence notice** in every copy. A visible credit or a link back isn't required, but is appreciated.

The **StrandsDeck name and icon** and the **Strands logo** aren't covered by the MIT License. If you publish your own version, give it another name and icon.

These parts belong to others and aren't covered by it either:

- **Wallpapers:** photos from [Unsplash](https://unsplash.com/?utm_source=strandsdeck&utm_medium=referral), under the [Unsplash License](https://unsplash.com/license).
- **Search engine logos:** trademarks of their owners, used only to identify each engine.
- **Font, icons and libraries:** [Lexend](https://github.com/googlefonts/lexend) (OFL 1.1), [Phosphor](https://phosphoricons.com) (MIT) and others. Their licences ship with the extension in [THIRD_PARTY_NOTICES.txt](public/THIRD_PARTY_NOTICES.txt).

Thanks to the photographers:

| Wallpaper | Photographer |
| --- | --- |
| [Abstract metallic curves with colorful reflections on a dark background](https://unsplash.com/photos/eWH3JWOBzIo) | [Veli Batuhan Aytaç](https://unsplash.com/@onesegsub) |
| [Abstract dark background with iridescent light reflections](https://unsplash.com/photos/Fhst2cXwQXQ) | [wesfly](https://unsplash.com/@blender_person) |
| [A blurry image of a blue and yellow object](https://unsplash.com/photos/ZNSUJ-JQP-c) | [Planet Volumes](https://unsplash.com/@planetvolumes) |
| [A close up of a CD disc on a black background](https://unsplash.com/photos/j2rYlCTZZ4g) | [Milad Fakurian](https://unsplash.com/@fakurian) |
| [Purple, yellow and orange color](https://unsplash.com/photos/DKDFBtmZSz8) | [Codioful (Formerly Gradienta)](https://unsplash.com/@codioful) |
| [A close up of a white and blue object](https://unsplash.com/photos/EJhtDSR-ghc) | [Noam Cohen](https://unsplash.com/@semineural) |
| [A black background with four curved objects](https://unsplash.com/photos/mRY6jbGTjYg) | [Andrew Kliatskyi](https://unsplash.com/@kirp) |
