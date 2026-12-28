# Widgets

Open a widget's settings by right-clicking it → **Widget settings…**, or from its card in edit mode. Links and News also have a settings button in their title row. Every widget has these options:

- **Title:** shown as a small heading. Empty means no heading. News shows its own name until you change it.
- **Frameless:** no card background, so the widget sits straight on the wallpaper. Text colour adapts to how light or dark the wallpaper is.

Widgets are listed in the *Add widget* picker in this order. Settings below show their defaults.

## Links (`links`)
Shortcuts, with no limit on how many.

| Setting | Default | Notes |
| --- | --- | --- |
| `links[]` | `[]` | `{ id, title, url, icon? }`. `icon` is an emoji or an image URL; empty means the site's favicon. |
| `layout` | `tiles` | `tiles` or `list` |
| `iconSize` | `40` | 16–96 px |
| `newTab` | `false` | Open links in a new tab |
| `showAdd` | `true` | Show the **+** tile |

A link can also have a `bg`, the colour of its tile. Empty means automatic: white, or dark behind a light logo.

On the page itself you can:
- right-click a favourite to open it in a new tab, edit it, copy its link, move it left or right, or remove it (with Undo)
- drag favourites to reorder them, or into another Links widget; the tiles around the landing spot make room
- drop links or tabs from elsewhere onto the widget
- click the **+** tile to add one

The favourite operations live in [`lib/favourites.ts`](../src/lib/favourites.ts), shared with the toolbar popup and the browser context menu.

In the settings you can also reorder links (↑/↓) and import every link from a bookmarks folder, which asks for the optional `bookmarks` permission. Chromium browsers show favicons from their own cache; Firefox shows icons saved on the device (**Settings → General → Site icons**, available in every browser). If an icon fails to load, a coloured first letter is shown instead.

## Search (`search`)
A search bar with an **engine dropdown** on the left. Click it, or press Alt+↓ in the box, to pick the default engine. The list starts with **Browser default**, the engine set in the browser. It's used until you pick another. Firefox tells extensions that engine's name and icon, so they're shown there; the other browsers don't. The bottom of the dropdown has **Add custom engine…**.

Engines are **shared by every search box** and saved with the dashboard (`dashboard.search`). Manage them in **Settings → Search engines**, where you can:
- rename any engine, or change its URL (for example, point Wikipedia at another language)
- **rebind** any shortcut, or clear it
- reorder engines; the order is also the dropdown order
- add and remove engines, built-in ones included
- restore removed built-ins with one click, or use **Reset to built-ins**
- pick the default engine and turn typed shortcuts on or off

Duplicate shortcuts and URLs without `%s` are flagged as you edit.

**Typed shortcuts:** add `-key` before or after the query to use a different engine for that one search. `cats -g` and `-g cats` both search Google. While you type a shortcut, the engine button highlights and shows which engine will be used. Some details:
- A shortcut on its own opens that engine's homepage: `-yt` opens YouTube.
- Unknown keys are treated as part of the query: `rm -rf` is searched as written.
- A shortcut beats address detection: `github.com -g` searches Google instead of opening the site.
- Removing an engine also removes its shortcut.

Default built-in engines and shortcuts:

| Built-in | Shortcut | | Built-in | Shortcut |
| --- | --- | --- | --- | --- |
| Google | `-g` | | Ecosia | `-e` |
| DuckDuckGo | `-d` | | YouTube | `-yt` |
| Bing | `-b` | | Wikipedia (en) | `-w` |
| Brave Search | `-br` | | GitHub | `-gh` |
| Kagi | `-k` | | Google Maps | `-m` |
| Startpage | `-sp` | | | |

Shared config (`dashboard.search`):

| Field | Default | Notes |
| --- | --- | --- |
| `engines[]` | *(not set)* | `{ id, name, url, shortcut, icon?, home? }`. While it isn't set, the built-in list is used, so new built-ins from future versions show up automatically. It becomes an explicit list the first time you edit it. |
| `defaultEngine` | `""` | Empty or unknown means `browser`, the browser's own engine |
| `shortcuts` | `true` | Turns the `-key` shortcuts on or off |

Per-widget settings:

| Setting | Default | Notes |
| --- | --- | --- |
| `placeholder` | `""` | Empty shows "Search <engine>…" |
| `autofocus` | `true` | Chrome and Brave keep focus in the address bar anyway |
| `detectUrls` | `true` | Input like `nas.local:8080` or `10.0.0.5` opens directly (http for localhost and IPs) |
| `newTab` | `false` | |

- **Icons:** built-in engine icons are bundled in `public/engines/`, so they show up without network access or browsing history. To download them again, run `pnpm engine-icons`. Custom engines use the site's favicon, or an emoji or image URL you set.

## Clock (`clock`)
| Setting | Default | Notes |
| --- | --- | --- |
| `hour12` | `false` | |
| `showSeconds` | `false` | |
| `showDate` | `true` | |
| `greeting` | `false` | "Good morning, <name>" |
| `name` | `""` | |
| `timeZone` | `""` | IANA zone; empty means local time |
| `label` | `""` | Line shown above the time |

The text scales with the widget's size.

## Notes (`notes`)
Double-click the note to edit it. Ctrl/⌘+Enter or clicking away saves; Esc cancels. The text is rendered as GitHub-flavoured Markdown. HTML in it is cleaned: scripts, styles and form fields are removed. Links open in a new tab.

| Setting | Default |
| --- | --- |
| `text` | `""` |
| `fontSize` | `15` |

## Embed (`embed`)
| Setting | Default | Notes |
| --- | --- | --- |
| `url` | `""` | Sites that send `X-Frame-Options` or `frame-ancestors` headers refuse to load in a frame |
| `refreshMinutes` | `0` | Reloads the iframe every N minutes |
| `cookies` | `false` | Lets the page use its cookies and storage, so it can stay signed in. Turn it on for pages that need a login or don't work without it, such as some Grafana setups |
| `zoom` | `1` | 0.25–2 |
| `background` | `"theme"` | What shows behind a page without a background of its own: `theme` (the card colour, light or dark), `transparent` (the card, or the wallpaper with **Frameless** on), or a colour such as `#ffffff` |

The page runs in a sandbox. Scripts and forms work, but it can't replace your whole new tab. To sign in, turn on **Allow cookies and sign-in**; if the login insists on taking over the tab, sign in once in an ordinary tab first.

StrandsDeck can't change the page itself. A page with its own background keeps it, and its text keeps its colours. If a simple page with black text is hard to read in dark mode, choose white as a custom colour. A page that declares itself dark gets the browser's dark background instead of being transparent.

## News (`news`)
Headlines from any site that publishes RSS, Atom or JSON Feed: news sites, blogs, YouTube channels, subreddits, GitHub releases.

**Adding a source:** click **+** in the widget, or **+ Add source** in its settings, and type a site or feed address. For example a news site, a blog, a YouTube channel page, `reddit.com/r/selfhosted`, or `github.com/owner/repo`. StrandsDeck looks for feeds in this order:
1. the address itself, if it is already a feed
2. the page's `<link rel="alternate">` feed tags
3. known shapes: Reddit → `/.rss`, a GitHub repo → `/releases.atom`
4. common paths: `/rss`, `/feed`, `/rss.xml`, `/atom.xml`, `/feed.xml`, `/index.xml`

It lists what it found, with item and category counts and the latest headline, so you can tick the ones to add. There are also one-click suggestions by interest: world news, technology, science, anime, games, sports, cars, crypto, film and music, food, and curiosities. They are in `SUGGESTED_FEEDS` in `src/widgets/news/schema.ts`.

**Permissions:** most sites don't let other pages read their feeds (CORS). Those sources show an **Allow access to <site>** button. Clicking it asks the browser for permission to read *that one site*. The permission is optional, shows no install warning, and can be revoked in the browser's extension settings.

| Source setting | Notes |
| --- | --- |
| `url`, `title`, `color`, `enabled` | Rename, recolour, or switch off without removing |
| `categories` | Only show these categories; empty = all. Click the chips in settings. Chips come from the categories seen in the feed. |

| Widget setting | Default | Notes |
| --- | --- | --- |
| `layout` | `list` | `list` (thumbnails), `cards`, `compact` (one-line headlines). A button in the widget switches between list and cards. |
| `maxAgeHours` | `0` | 0 = any time; 24 = "Today". Undated items are hidden while a limit is set. |
| `muted` | `[]` | Hide items whose title or summary contains any of these words |
| `perSource` | `20` | Newest articles taken from each source, so one busy feed can't crowd out the rest |
| `limit` | `30` | Items shown |
| `groupBySource` | `false` | A tab per source plus "All" |
| `showImages` / `showSummary` | `true` / `false` | |
| `refreshMinutes` | `15` | Feeds refresh while the tab is visible. Conditional requests (ETag / Last-Modified) keep this cheap. |
| `newTab` | `false` | |

**Reading:**
- Newest items come first, merged across sources and de-duplicated.
- Opening an article marks it read (dimmed). ✓ marks everything shown as read.
- Right-click an article for: Open in new tab, Copy link, Mark read/unread, Add the site to favourites, Hide the source.

**Storage:**
- **In the dashboard:** only the source list and display settings.
- **Outside it, so not in backups:** fetched items and read state, in `browser.storage.local` under the keys from `lib/local-keys.ts`.
- Feeds are fetched by the extension page itself (see [architecture](architecture.md#news-feeds)).

**Code** (in `widgets/news/`, unit-tested with jsdom):
- `parse.ts`: RSS 2.0, RDF, Atom and JSON Feed parsing. HTML is stripped to text, and only http(s) links are kept.
- `discover.ts`: feed discovery.
- `items.ts`: merging, filtering and sorting.
- `fetcher.ts`: timeouts, size cap, and telling permission problems apart from network errors.

## Writing a new widget

```
src/widgets/foo/
  schema.ts          zod schema; give every field a .default()
  Foo.svelte         props: { instance, settings, editing, update }
  FooSettings.svelte optional; props: { settings = $bindable() }
  index.ts           export default defineWidget({ type: "foo", … })
```

Then add it to the array in `widgets/registry.ts`.

- To save settings from inside the widget (as the notes widget does), call `update(newSettings)`.
- To open or embed an address from settings, check it first with `safeLink` or `webUrl` from `lib/util.ts`: settings can come from someone else's backup.
- Keep the schema in its own `schema.ts` file. Otherwise the components and `index.ts` import each other.
- `type` is stored in saved dashboards, so never rename it. If a saved type is no longer registered, the widget shows "Unknown widget type" rather than breaking the page.
