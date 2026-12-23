# Contributing

Bug reports, ideas, translations and code are all welcome.

## Reporting a problem

Open an issue with what you did, what you expected, what happened, and your browser and version. Screenshots help. Please don't attach a dashboard export: it contains your notes and links.

Found a security problem? Please report it privately: see [SECURITY.md](SECURITY.md).

## Working on the code

You need Node 22.22 or newer and pnpm.

```sh
pnpm install
pnpm dev                    # Chrome with hot reload
pnpm dev:firefox
```

Before opening a pull request, run:

```sh
pnpm format
pnpm typecheck
pnpm test
pnpm build
```

Changed how the page behaves? Also run the browser tests, which take a few seconds. They need Playwright's Chromium once:

```sh
pnpm exec playwright install --no-shell chromium
pnpm test:browser
```

They can't run in Firefox, so try the change there by hand (`pnpm dev:firefox`). GitHub runs everything else, including the zips, unless only documents changed.

Start with [docs/architecture.md](docs/architecture.md) for how things fit together, and [docs/widgets.md](docs/widgets.md#writing-a-new-widget) to add a widget.

## Releasing

For maintainers. Every pull request that people will notice adds a line under `## Unreleased` at the top of `CHANGELOG.md`. To release that, from an up-to-date `main`:

```sh
pnpm version patch          # or minor, or major
git push                    # GitHub runs the checks
git push --follow-tags      # once they have passed: makes the release
```

The first command raises the version, dates the changelog section, commits and tags. The pushed tag then makes GitHub publish the zips from those checks as a [release](https://github.com/LordFren/strandsdeck/releases). If you push the tag before the checks have passed, they run a second time. A version is never replaced: to fix a release, make a new one.

Upload the same zips to the stores: `chrome` to the Chrome Web Store, `edge` to Edge Add-ons, and `firefox` together with `sources` to Firefox Add-ons.

The text for the store forms is in [docs/firefox-listing.md](docs/firefox-listing.md) and [docs/chrome-listing.md](docs/chrome-listing.md) (also for Edge). If a permission or a connection changes, update them too.

To try it without releasing: `pnpm zip && pnpm zip:verify`, then `pnpm lint:firefox` for the check Mozilla runs on uploads. GitHub runs that one too, and an error stops the release. Its version is set in `package.json`; raise it now and then, as Mozilla's rules change. Every run of the checks on GitHub also keeps its zips for 14 days, under **Artifacts**.

## Things to keep in mind

- **Privacy:** StrandsDeck must not contact any service the user didn't choose. If you add a connection of any kind, update [PRIVACY.md](PRIVACY.md) in the same change.
- **Security:** anything in a dashboard may come from someone else's backup. Open addresses through `safeLink` or `webUrl` (`src/lib/util.ts`), and never put stored text into `{@html}` without cleaning it.
- **Accessibility:** everything must work with a keyboard, and text must stay readable on any wallpaper.
- **Text:** all interface text lives in `src/lib/i18n/locales/`. English is the source, and every language needs every key.
- **Icons:** add Phosphor icons to `scripts/gen-icons.mjs`, then run `pnpm icons`.
- **Dependencies:** use permissive licences only (MIT, ISC, BSD, Apache 2.0). If a package ends up in the extension, add it to `scripts/gen-notices.mjs` and run `pnpm notices`.
- **Test data:** make it up. Don't copy real articles or feeds.
- **AI tools** are fine; see [AI.md](AI.md#contributing-with-ai).

By contributing, you agree that your work is released under the project's [MIT License](LICENSE).
