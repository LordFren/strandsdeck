# Chrome and Edge listing

Text for the forms in the [Chrome Web Store dashboard](https://chrome.google.com/webstore/devconsole) and [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge) (Edge). Brave uses the Chrome Web Store, so it needs no form of its own. The Firefox text is in [firefox-listing.md](firefox-listing.md).

Upload `strandsdeck-<version>-chrome.zip` to Chrome and `strandsdeck-<version>-edge.zip` to Edge.

The Chrome listing: https://chromewebstore.google.com/detail/strandsdeck/pjklfeldjjigecijlibknkkdfkijhffd

## Store listing

**Name and summary:** taken from the extension.

**Category:** Functionality & UI in Chrome, Productivity in Edge, or the closest one offered.

**Language:** English (United Kingdom), or English if that isn't offered

**Description** (Chrome shows plain text, no Markdown):

```text
Tired of a new tab page with a few pinned links on top of a huge picture? Build your own with StrandsDeck (also written Strands Deck). Favourites, search, news and notes: drag them, resize them, and add as many pages as you like. No account, no tracking, no ads.

WHAT YOU CAN PUT ON IT

• Favourites: as many as you want, as tiles or a list. Add the page you're on with one click, or import your bookmarks.
• Search: starts with your browser's own engine. Type "cats -yt" to search YouTube instead, or add your own engines and shortcuts.
• News: follow sites, blogs, YouTube channels and subreddits, and hide the topics you're sick of.
• Notes, a clock and embedded pages, such as a Grafana panel or a camera feed.

MAKE IT LOOK THE WAY YOU LIKE

Light or dark, any accent colour, built-in wallpapers or your own image. Use separate pages for work and home.

IT'S YOURS

Your dashboard stays in your browser and is never sent to us. You can export it as a file whenever you want. What you search for goes to the search engine you use. News, embedded pages and images from the web are loaded from the sites you choose.

StrandsDeck is free and open source.

Available in English, German, Spanish, French and Hungarian.
```

**Images**, in the sizes Chrome asks for. The screenshots are in [store/chrome/](store/chrome/); Brave and Edge look the same, so Edge can use them too:

| Field | File |
| --- | --- |
| Store icon | [icon-128.png](store/icon-128.png) |
| Screenshots, in this order | [1](store/chrome/screenshot-1-dashboard.jpg), [2](store/chrome/screenshot-2-light.jpg), [3](store/chrome/screenshot-3-simple.jpg), [4](store/chrome/screenshot-4-widgets.jpg), [5](store/chrome/screenshot-5-settings.jpg) |
| Small promo tile | [promo-small-440x280.jpg](store/chrome/promo-small-440x280.jpg) |
| Marquee promo tile | [promo-marquee-1400x560.jpg](store/chrome/promo-marquee-1400x560.jpg) |

Leave the promo video empty.

**Homepage:** https://github.com/LordFren/strandsdeck

**Support:** https://github.com/LordFren/strandsdeck/issues

## Privacy form

### Single purpose

> StrandsDeck replaces the browser's new tab page with one the user arranges. The widgets (favourites, search, clock, news, notes, embedded pages) are the contents of that page. The toolbar button and the right-click menu only add links to it. StrandsDeck changes nothing else in the browser and doesn't alter websites.

### Permissions

| Permission | Reason |
| --- | --- |
| `storage` | Saves the user's new tab page on the device: its layout, favourites, notes and settings. |
| `unlimitedStorage` | The page can hold the user's own background images and many saved site icons, which can go over the normal limit. |
| `contextMenus` | Adds "Add to StrandsDeck" to the right-click menu, to put the current page or a link on the new tab page. |
| `activeTab` | When the user clicks the toolbar button, fills in the address and title of the current tab so it can be added to the new tab page. |
| `favicon` | Shows the icons the browser already has for the user's favourites. |
| `search` | Searches from the new tab page with the user's default search engine. |
| `bookmarks` (optional) | Asked for only when the user clicks "Import from bookmarks", to copy bookmarks to the new tab page. |

**Site access** (`http://*/*` and `https://*/*`, optional):

> Nothing is granted at install, and all sites are never requested at once. The user is asked for a single site when a news feed they add can't be read without it, or for the sites of their own favourites, news sources and search engines when they click to save those icons. Access for icons is given back when that is done. The addresses can't be listed in advance because the user chooses them. http:// is included for home servers and older feeds without https.

### Remote code

**No.** All scripts are in the package. Embedded pages are ordinary websites in a sandboxed iframe, without access to the extension.

### Data use

Chrome wants data listed even when it stays on the device. Tick:

| Type | Because |
| --- | --- |
| Personally identifiable information | the name the user can give the clock's greeting |
| Web history | the address and title of the current tab, when the user adds it, and which news articles were read |
| Website content | favourites, news items and site icons |

Leave the others empty. Search words have no type of their own; the description and the privacy policy cover them.

Then tick all three statements: data isn't sold, isn't used for anything other than the single purpose, and isn't used for credit or lending. All are true.

**Privacy policy:** https://github.com/LordFren/strandsdeck/blob/main/PRIVACY.md

## Notes for testers

Edge asks for these. Chrome may have a field for them too.

> No account or test login is needed. Open a new tab to see everything.
>
> Search: type in the box and press Enter. It uses the browser's search API, so it goes to the default search engine. The button on the left of the box offers other engines; the browser's own stays the default until the user picks another.
>
> News: click + in a News widget and pick a suggestion.
>
> Toolbar button: open any website, then click the StrandsDeck button to add that page to the favourites.
