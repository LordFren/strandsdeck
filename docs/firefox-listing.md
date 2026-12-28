# Firefox add-on listing

Text for the submission form on [addons.mozilla.org](https://addons.mozilla.org/developers/).

The Firefox listing: https://addons.mozilla.org/firefox/addon/strandsdeck/

## Listing

**Name:** StrandsDeck

**Summary:** taken from the extension.

**Description** (some Markdown works):

```markdown
Tired of a new tab page with a few pinned links on top of a huge picture? Build your own with StrandsDeck (also written Strands Deck). Favorites, search, news, and notes: drag them, resize them, and add as many pages as you like. No account, no tracking, no ads.

**What you can put on it**

- **Favorites:** as many as you want, as tiles or a list. Add the page you're on with one click, or import your bookmarks.
- **Search:** starts with your browser's own engine. Type `cats -yt` to search YouTube instead, or add your own engines and shortcuts.
- **News:** follow sites, blogs, YouTube channels and subreddits, and hide the topics you're sick of.
- **Notes, a clock and embedded pages**, such as a Grafana panel or a camera feed.

**Make it look the way you like**

Light or dark, any accent color, built-in wallpapers or your own image. Use separate pages for work and home.

**It's yours**

Your dashboard stays in your browser, and you can export it as a file whenever you want. It's free and open source.

**Why does Firefox mention search terms?**

The search box sends what you type to the search engine you use, like any search box, and Firefox asks add-ons to say so. Your searches are never sent to us.

Available in English, German, Spanish, French and Hungarian.
```

**Images**, taken in Firefox:

| Image | Caption |
| --- | --- |
| [screenshot-1-dashboard.jpg](store/firefox/screenshot-1-dashboard.jpg) | Favourites, search, news and notes on one page |
| [screenshot-2-light.jpg](store/firefox/screenshot-2-light.jpg) | Light mode, with news as cards and pages as tabs |
| [screenshot-3-simple.jpg](store/firefox/screenshot-3-simple.jpg) | Or keep it simple |
| [screenshot-4-widgets.jpg](store/firefox/screenshot-4-widgets.jpg) | The widgets you can add |
| [screenshot-5-settings.jpg](store/firefox/screenshot-5-settings.jpg) | Themes, colours and wallpapers |

**Icon:** [icon-128.png](store/icon-128.png)

**Support site:** https://github.com/LordFren/strandsdeck/issues

**Homepage:** https://github.com/LordFren/strandsdeck

**Licence:** MIT

**Privacy policy:** the text of [PRIVACY.md](../PRIVACY.md)

## Notes for reviewers

> No account or test login is needed. Open a new tab to see everything.
>
> **Building:** the source package has the full source and lockfile. We build on Ubuntu with Node 22 (22.22.2 or newer) and pnpm 10.34.10. Node 24 works from 24.15.0; 24.14.0 is too old for the project's "engines" setting.
>
>     npm install -g pnpm@10.34.10
>     pnpm install --frozen-lockfile
>     pnpm exec wxt zip -b firefox
>
> The result is in builds/firefox.
>
> **Permissions**
> - storage, unlimitedStorage: the dashboard, uploaded background images and saved site icons, all kept on the device.
> - contextMenus: "Add to StrandsDeck" on pages and links.
> - activeTab: the toolbar popup reads the address and title of the current tab when the user clicks the button.
> - search: searches with the user's default engine, and shows its name and icon.
> - bookmarks (optional): asked for when the user imports bookmarks.
> - http://*/* and https://*/* (optional): never asked for as a whole. The user is asked for single sites, when a news feed can't be read without it or when they save the icons of their own sites. Access for icons is given back afterwards.
>
> **Search terms:** they go only to the search engine the user searches with. We have no server.
>
> **Unencrypted addresses:** http:// is allowed because people add their own home servers, routers and older feeds, which often have no https. The extension only contacts http:// addresses the user entered, or ones that a page or feed they added points to.
>
> **Embedded pages:** the Embed widget shows a page the user chose in a sandboxed iframe. It can't replace the tab, and has no access to the extension.
>
> **Linter warnings:** the innerHTML warnings come from Svelte's {@html}. Notes are cleaned with DOMPurify first, and other text is escaped. The eval warnings come from the zod library, which can compile validators. We turn that off (src/lib/zod-setup.ts), and the content security policy blocks eval anyway.
>
> **Private windows:** nothing is saved automatically there.
