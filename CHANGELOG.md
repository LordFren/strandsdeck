# Changelog

## 1.0.3 — 2026-12-28

- The page no longer jumps while you rearrange widgets. It keeps its height until you click Done.

## 1.0.2 — 2026-12-28

- Embedded pages without a background of their own now follow light and dark mode instead of always being white. In the widget's settings you can also make them transparent or pick a colour.
- Dialogs no longer close when you click beside them or select text past their edge, so what you typed isn't lost. Close them with the X, Cancel or Esc.
- Fixed: in Firefox, favourites with an emoji had a dark tile even in light mode.

## 1.0.1 — 2026-12-24

- Fixed: widgets that fit their content could keep jumping between two heights after resizing the window, with display scaling or browser zoom.
- Fixed: the hover line around news cards was hidden behind the picture.

## 1.0.0 — first public version

### The page
- Replaces the new tab page in Chrome, Brave, Edge and Firefox.
- **Dot grid:** drag and resize widgets in edit mode, or use the arrow keys. The dots near a widget light up, and an outline shows where it will land.
- **Responsive layouts:** wide, medium and narrow windows each get a fitting layout. The smaller ones follow the wide one until you arrange them yourself.
- **Pages** with icons, in a bar on any side of the screen, in tabs on top, or hidden. Alt+1 to 9 switches between them.
- **Right-click menu** for favourites, articles, widgets and pages.
- **Appearance:** light, dark or system mode, accent colour, gradients, 7 bundled wallpapers or your own image. Text adapts to what is behind it.
- Available in English, German, Spanish, French and Hungarian.

### Widgets
- **Links:** favourites as tiles or a list, with drag and drop, undo and bookmark import. Tiles wobble aside to show where a dragged one will land.
- **Search:** 11 built-in engines, your own engines, and shortcuts such as `cats -yt`. It starts with the search engine set in your browser.
- **News:** RSS, Atom and JSON Feed from sites, blogs, YouTube channels and subreddits, as a list, cards or compact. Suggestions cover many interests, from world news to anime and cars.
- **Clock**, **Notes** (Markdown) and **Embed**.

### Adding from anywhere
- A toolbar button and a right-click menu add the current page or a link to your favourites.

### Privacy and security
- No account, no tracking, no server. Everything stays in your browser, and can be exported and imported as a file.
- Imported dashboards are treated as untrusted: unsafe links are blocked, notes are cleaned, and embedded pages can't replace the tab.
- Site icons can be kept on your device, so a new tab doesn't contact your favourites' sites. On by default in Firefox.
- In private windows, nothing is saved unless you change the dashboard yourself.
- Embedded pages don't get your cookies unless you allow it (in Firefox only their scripts are kept from them).

### Known limitations
- Chrome, Brave and Edge can only show icons of sites you've visited; others get a globe until you save their icons.
- Chrome and Brave keep the keyboard focus in the address bar on a new tab. Click the page or press Tab to reach the search box.
- Firefox forgets the extension on restart unless it is signed. See [builds/README.md](builds/README.md).
