# Security policy

## Reporting a vulnerability

Please report security problems **privately**, not in a public issue: open the repository's **Security** tab and choose **Report a vulnerability**.

Useful to include: what an attacker could do, the steps to reproduce it, and your browser and StrandsDeck version. Please leave out personal data; a small made-up dashboard is better than your own export.

StrandsDeck is a hobby project maintained by one person, so there is no guaranteed response time and no bounty. Reports are taken seriously, and you'll be credited in the changelog if you'd like.

## Supported versions

Only the latest version gets fixes.

## What counts

Especially interesting:

- an imported dashboard, a news feed or an embedded page that runs code in the extension, reads stored data, or takes over the tab
- anything that sends data to a site the user didn't choose

How StrandsDeck protects against these is described in [docs/architecture.md](docs/architecture.md#security-model).
