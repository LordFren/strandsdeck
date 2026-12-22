# Accessibility statement

*Last updated: 22 December 2026*

We want StrandsDeck to work for everyone, whatever they use to browse. Our target is the [Web Content Accessibility Guidelines](https://www.w3.org/TR/WCAG22/) (WCAG) 2.2, level AA. **We haven't had an independent audit, so we don't claim to meet it in full.**

## What works

- **Keyboard:** the page, menus and dialogs can be used without a mouse, with a visible focus frame.
  - Alt+1 to 9 switches pages.
  - When editing the layout, arrow keys move a widget and Shift + arrow keys resize it. The new position is announced to screen readers.
  - Favourites can be moved from their right-click menu, which also opens from the keyboard.
- **Dialogs:** focus moves into a dialog, stays there while it's open, and returns to where you were.
- **Contrast:** text and accent colours adjust to the theme and wallpaper, aiming for at least 4.5:1 for normal text and 3:1 for large text and focus frames.
- **Motion:** animations are reduced when your system asks for less motion.
- **Text:** at least 15px, except the labels under favourites, which are 13px.
- **Small windows:** the layout adapts without scrolling sideways.
- **Languages:** English, German, Spanish, French and Hungarian.

## Known limits

- We haven't tested with people who use assistive technology, or fully with screen readers such as NVDA, JAWS or VoiceOver.
- We haven't tested Windows high contrast mode.
- The settings window can only be resized with a mouse or touch, though its content can always be scrolled.
- Text over a very busy photo of your own may be harder to read. More dim or blur in Settings → Appearance helps.
- We can't control the accessibility of embedded pages and news content.

## How we check

We use automated checks for labels, contrast, focus order and spacing, plus keyboard runs in Chromium. Automated checks find only some problems.

## Tell us

If something doesn't work for you, please open an issue with what you were trying to do, your browser, and any assistive technology you use. This is a small volunteer project, so we can't promise a response time, but we do want to know.
