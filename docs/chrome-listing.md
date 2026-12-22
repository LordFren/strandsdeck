# Chrome and Edge listing

Text for the forms in the [Chrome Web Store dashboard](https://chrome.google.com/webstore/devconsole) and [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge) (Edge). Brave uses the Chrome Web Store, so it needs no form of its own. The Firefox text is in [firefox-listing.md](firefox-listing.md).

Upload `strandsdeck-<version>-chrome.zip` to Chrome and `strandsdeck-<version>-edge.zip` to Edge.

## Store listing

**Name and summary:** taken from the extension.

**Category:** Functionality & UI in Chrome, Productivity in Edge, or the closest one offered.

**Description:**

> StrandsDeck replaces your new tab page with one you set up yourself.
>
> The page is made of widgets that you drag, resize and set up: favourites, search, a clock, news, notes and embedded pages. Add as many as you want, on as many pages as you want.
>
> - Search starts with the search engine set in your browser
> - Follow sites, blogs and channels in the news widget
> - Light and dark mode, built-in wallpapers or your own image
> - Add the page you're on to your favourites from the toolbar or the right-click menu
> - Export and import your dashboard as a file
> - English, German, Spanish, French and Hungarian
>
> Your data: your dashboard is stored in your browser and never sent to us. There is no account, no tracking and no ads. What you search for goes to the search engine you use. News, embedded pages and images from the web are loaded from the sites you choose.

**Screenshots:** Chrome wants exactly 1280×800. [screenshot.jpg](screenshot.jpg) has the right shape but is 1440×900, so scale it down first.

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
