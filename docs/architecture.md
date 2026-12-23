# Architecture

StrandsDeck is a browser extension built with WXT, Svelte 5 and gridstack.js, from one codebase for all browsers. There is no server: everything lives in the browser.

| Path | What it is |
| --- | --- |
| [src/entrypoints](../src/entrypoints) | The new tab page, options page, toolbar popup ("Add to StrandsDeck") and the background script for the browser's right-click menu |
| [src/components](../src/components) | The page and everything around the widgets. [App.svelte](../src/components/App.svelte) puts together the action bar (`Rail`), page tabs (`PageTabs`), edit mode's bar (`EditBar`), the `Grid` and the dialogs. |
| [src/widgets](../src/widgets) | One folder per widget type |
| [src/lib](../src/lib) | Everything else: storage, layouts, colours, translations and shared helpers |
| [src/lib/schema](../src/lib/schema) | Zod schemas and types for stored data, with `createDefaultDashboard()`, `parseDashboard()`, `findPage()` and `findWidget()` |

## Data model

The whole dashboard is one JSON document, validated by `DashboardSchema` in [lib/schema/schema.ts](../src/lib/schema/schema.ts):

```ts
Dashboard {
  version: 1
  updatedAt: number          // ms timestamp of the last edit; open tabs follow the newest copy
  theme: Theme               // mode, accent, background, widgetOpacity, radius, columns, rowHeight, barPosition, pageNav
  search: SearchConfig       // shared search engines: { engines?, defaultEngine, shortcuts }
  pages: Page[]              // at least one
  startPage: string          // page new tabs open on; empty = the last one used
  saveIcons?: boolean        // keep site icons on this device; not set = on in Firefox, off elsewhere
  language: string           // "auto", "en", "hu", …
}
Page { id, name, icon?, widgets: WidgetInstance[], layouts?: { medium?, narrow? } }
WidgetInstance { id, type, title?, frameless?, x, y, w, h, settings: Record<string, unknown> }
```

- `x`, `y`, `w` and `h` are grid cells of the wide layout. `y` and `h` can be fractions, for widgets that are as tall as their content. `theme.columns` (default 24) sets the column count, and `theme.rowHeight` (default 48 px) sets the row height.
- `settings` is opaque to the dashboard schema. Each widget type validates its own settings with its own zod schema. Every field has a default, so old or partial settings still load.
- Schema fields have defaults, so a minimal document such as `{ "pages": [{ "id": "p", "name": "Home" }] }` is valid.

What is stored, and where:

| Key | Storage | Contents |
| --- | --- | --- |
| `dashboard` | `browser.storage.local` | The dashboard |
| `news-cache`, `news-read` | `browser.storage.local` | Recent news items, and which ones were read |
| `site-icons` | `browser.storage.local` | Saved site icons, as small images |
| `strandsdeck.activePage` | `localStorage` | Which page is open |
| `strandsdeck.modal.<id>` | `localStorage` | The size a dialog was resized to |

The chosen language is also mirrored to `localStorage`, so the page starts in the right one. Backups contain only the dashboard.

## Loading and saving

The logic lives in [lib/dashboard.svelte.ts](../src/lib/dashboard.svelte.ts).

1. **Startup:** the dashboard is read from `storage.local` and shown. If there is none, the default one is used.
2. **Edits:** every change goes through `store.update(fn)`. It copies the dashboard, applies `fn` and bumps `updatedAt`. Saves are batched, at most one every 300 ms, and flushed when the tab is hidden or closed.
3. **Other tabs:** each open tab listens to `storage.onChanged` and takes over any copy with a larger `updatedAt`.

This is whole-document last-write-wins: edits made in two tabs at the same moment can overwrite each other.

## Grid

[Grid.svelte](../src/components/Grid.svelte) wraps gridstack.js:

- Svelte renders the items with `gs-*` attributes. A `use:gridItem` action registers widgets added later.
- `mode: "float"`: widgets stay exactly where they're placed; nothing gravitates upward.
- Edit mode makes the grid draggable and resizable. It also covers each widget with an overlay, so iframes and links can't swallow drags.
- [DotGrid.svelte](../src/components/DotGrid.svelte) draws the dots behind the widgets in edit mode, and shows where a dragged widget will land. Drags snap to the dots before gridstack looks for collisions.
- Links and News set their own height to fit their content (`fitContent`).

### Responsive layouts

The pure logic is in [lib/layouts.ts](../src/lib/layouts.ts). The grid's own width picks the size, not the window's:

| Size | Grid width | Columns |
| --- | --- | --- |
| Wide | from 960 px | `theme.columns` (24) |
| Medium | 560–959 px | half of that, at least 4 |
| Narrow | under 560 px | 4, one widget per row |

- Medium and narrow are worked out from the wide layout. Once the user arranges one by hand, that arrangement is stored in `page.layouts` and used instead, until they reset it.
- Only what the user does is saved. Resizing the window never changes stored data.
- A size change moves the existing widgets rather than re-creating the grid, so embeds and half-typed notes survive. The grid is re-created only when the page or `theme.columns` changes.

## New tab UI state and actions

- **UI state:** [lib/ui.svelte.ts](../src/lib/ui.svelte.ts) tracks which dialog, panel or menu is open (settings, add widget, widget settings, favourite and page editors, right-click menu), plus edit mode, the previewed window size and the active page. The bar, the context menu and widgets all open the same editors through it.
- **Right-click menus:** [lib/menus.ts](../src/lib/menus.ts) decides what the page's own menu offers for a favourite, an article, a widget or a page button.
- **Favourites:** [lib/favourites.ts](../src/lib/favourites.ts) has pure functions to find, add, update, remove and move favourites across links widgets. The new tab uses them through `store.update`. Removing goes through `removeFavouriteWithUndo` in [lib/actions.ts](../src/lib/actions.ts), which shows an Undo toast.
- **Popovers:** [lib/popover.ts](../src/lib/popover.ts) places every dropdown, menu and picker, and handles arrow keys in menus.
- **Outside the new tab:** the toolbar popup and the background script can't use the reactive store. They call `mutateDashboard(fn)` in [lib/dashboard-io.ts](../src/lib/dashboard-io.ts), which reads the stored copy, applies `fn` and saves it. Open new tabs pick that up. [lib/quick-add.ts](../src/lib/quick-add.ts) wraps this, and skips duplicates in the chosen list.
- **Browser right-click menu:** the background script builds it and rebuilds it whenever the set of links widgets changes.

## Widgets

A widget type is a `WidgetDefinition`, defined in [widgets/types.ts](../src/widgets/types.ts) and registered in [widgets/registry.ts](../src/widgets/registry.ts). [WidgetFrame.svelte](../src/components/WidgetFrame.svelte) draws the card, title and edit toolbar, and passes the parsed settings to the widget. [WidgetSettingsDialog.svelte](../src/components/WidgetSettingsDialog.svelte) edits a draft copy and saves it through the widget's schema. See [widgets.md](widgets.md).

## Colours and readability

- [lib/colour.ts](../src/lib/colour.ts) adjusts the accent just enough to stay readable on the current theme.
- [lib/backdrop.ts](../src/lib/backdrop.ts) samples the wallpaper behind each piece of text. It picks light or dark text, and adds a faint backing where neither would read.
- Interface text is in [lib/i18n/locales](../src/lib/i18n/locales), one file per language, with English as the source.

## News feeds

The News widget fetches feeds from the extension page. Cross-origin reads use **optional host permissions**, requested per site on click (`optional_host_permissions` on Chromium, `optional_permissions` on Firefox). Requests carry no cookies, time out after 10 s, and stop at 2 MB. Fetched items and read state stay out of the dashboard and its backups.

## Security model

- **Stored data is not trusted.** A dashboard can be imported from someone else's file. It is validated by the schema, and what it contains is checked where it is used:
  - links open only through `safeLink`, which blocks `javascript:`, `data:`, `vbscript:` and `blob:` addresses
  - search engines and embeds must be `http(s)` (`webUrl`)
  - notes are rendered with `marked` and cleaned with DOMPurify, which also removes styles, class names and form fields, so a note can't pass for part of the app ([widgets/notes/markdown.ts](../src/widgets/notes/markdown.ts))
- **Embedded pages are sandboxed.** They can run scripts and open pop-ups, but not replace the whole tab. They get no referrer. Without the widget's `cookies` setting, Chromium loads them `credentialless` (no cookies, throwaway storage). Firefox has no equivalent, so there the frame loses `allow-same-origin`: scripts have no cookies or storage, but the site still receives cookies.
- **Feeds are reduced to text.** HTML is parsed without running it, and only `http(s)` links and images are kept.
- **Content security policy:** extension pages run only their own scripts. `eval` is forbidden, so zod runs in `jitless` mode. Each entry point imports [lib/zod-setup.ts](../src/lib/zod-setup.ts) first, because zod tries `eval` as soon as a schema is created.
- **Site icons** come from the browser's saved icons, or from copies kept in `storage.local` (`lib/icon-cache.ts`, on by default in Firefox). Copies are fetched only on a click, with access to those sites that is given back afterwards. They are not part of backups. With saving off, Firefox asks the site itself (`/favicon.ico`). They never go through a third party, which would reveal the user's favourites.
- **Permissions:** the extension asks only for:
  - `storage` and `unlimitedStorage`
  - `contextMenus`, for "Add to StrandsDeck" on pages and links
  - `activeTab`, so the toolbar popup can read the current tab's address and title, only when you click the button
  - `favicon`, on Chromium browsers only
  - `search`, to search with the browser's own engine

  None of these trigger an install warning. Firefox does show a notice about search terms, from `data_collection_permissions` in [wxt.config.ts](../wxt.config.ts). `bookmarks` is optional and requested only when you click *Import from bookmarks*. Access to a site is optional too, and requested on a click: per site for news sources that need it, and for all the sites involved when saving icons.

- **Private windows:** nothing is saved automatically there: no read articles, news cache or last opened page ([lib/private.ts](../src/lib/private.ts)). Changes the user makes to the dashboard are saved.

## Builds

WXT writes one folder per browser into `builds/` (see [builds/README.md](../builds/README.md)):

| Folder | Target |
| --- | --- |
| `chrome`, `brave`, `edge` | Manifest V3, minimum version 125; includes the `favicon` permission |
| `firefox` | Manifest V2; gecko id `strandsdeck@strands`, minimum Firefox 147 |

Each build is about 3.8 MB. Most of that is the bundled wallpapers in `public/wallpapers/`, about 2.6 MB. Bundled wallpapers are stored as ordinary image backgrounds (`{ type: "image", value: "/wallpapers/<slug>.jpg" }`). `wallpaperFor()` in `lib/wallpapers.ts` finds the matching credit for a background.

`public/THIRD_PARTY_NOTICES.txt` ships in every build. Run `pnpm notices` after changing a bundled dependency.

`pnpm dev` writes to `chrome-dev` and `firefox-dev`.

## Checks

`pnpm typecheck`, `pnpm test` and `pnpm format:check` run on every push and pull request that changes more than documents, along with a build for every browser, a check for known vulnerabilities in dependencies, and Mozilla's add-on linter on the Firefox build ([.github/workflows/ci.yml](../.github/workflows/ci.yml)). Unit tests sit next to the code they cover, as `*.test.ts`.

`pnpm test:browser` builds the Chromium extension and tries it in a real browser with [Playwright](https://playwright.dev), with made-up data and no internet ([e2e](../e2e)). It is for what would be costly or easy to miss: saved data, security, dragging, focus, and the shine trail. A fix that is only about looks needs no test there. Check that a new test fails without the fix. Playwright can't load extensions in Firefox, so that stays a manual check.
