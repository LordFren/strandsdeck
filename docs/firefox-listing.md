# Firefox add-on listing

Text for the submission form on [addons.mozilla.org](https://addons.mozilla.org/developers/).

## Listing

**Name:** StrandsDeck

**Summary:**

> A new tab page you set up yourself, with favourites, search, news and notes. Drag and resize all of it. No account, no tracking.

**Description:**

> StrandsDeck replaces the new tab page with one you set up yourself.
>
> - Favourites, search, clock, news, notes and embedded pages
> - Drag and resize everything, on as many pages as you want
> - Follow sites, blogs, YouTube channels and subreddits
> - Light and dark mode, built-in wallpapers or your own image
> - Export and import your dashboard as a file
> - English, German, Spanish, French and Hungarian
>
> Your dashboard stays in your browser. There is no account, no tracking and no ads.
>
> Why does Firefox mention search terms? The search box sends what you type to the search engine you use, like any search box. Firefox asks add-ons to say so. Your searches are never sent to us.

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
