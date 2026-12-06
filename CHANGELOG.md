# Changelog

All notable changes to this project are recorded here. The app version is shown in
the footer, on the sign-in screen, and in `APP_VERSION` in `app.js`.

## v60 — December 2026

- v60.1: fixed login brand text (was white on cream), dark-mode email/password autofill, garland missing in light mode, richer wreath, brighter dark greys. Checked 13 admin pages in light + dark with an automated contrast scan (no text under 4.5:1).

- Light theme: darker text for muted/grey letters (labels, nav, table headers, placeholders, footer, notices), stronger input borders, fixed the unreadable season tag.
- Christmas look (auto Dec 1 – Jan 6): string-light garland, Santa hat on the logo, festive top-bar line, wreath on the sign-in page, "Merry Christmas" tag. Light and dark modes. Removes itself after Jan 6.

## v59 — December 2026

### Trust and first impression

- Removed the unused 24 KB `qw-theme` style block from `index.html`.
- Added canonical URL, Open Graph and Twitter card metadata, plus a 1200×630
  `assets/og-image.jpg` preview.
- Added a root `favicon.ico` fallback and kept the SVG/PNG icons.
- Added public **Privacy**, **Terms**, **Support**, and **404** pages with their own
  lightweight `legal.css`, linked from the sign-in footer and the app footer.
- Replaced internal Firestore/rules copy with friendly user-facing messages.
- Matched `manifest.json` colours to the page theme colours and aligned the app theme
  switcher with the same values.
- Added `robots.txt` and `sitemap.xml`.

### Design polish

- Raised base and table text sizes for readability while keeping the Forest Ledger look.
- Consolidated the footer with legal and support links.
- Replaced emoji used as controls or icons (lock, shield, announcement, copy password,
  warning, schedule status) with the existing inline SVG icon set.
- Switched the app, login, sidebar, and payslip logos from `logo.jpg` to `logo.svg`.
- Trimmed the Google Fonts request (dropped Bricolage Grotesque and unused weights).
- Added accessible skip links and focus styles to the public pages.

### Performance

- `training.js` is now lazy-loaded when the Training page opens (or after first paint
  during idle time) instead of blocking boot.
- Removed `training.js` and `training-data.json` from the service-worker precache and
  bumped the cache to `steivy-hub-v59`.
- Replaced the admin `accountStats` realtime listener with a one-shot read that is
  refreshed by the existing stats sync.

### Payslips and reports

- The payslip month now defaults to the **current Philippine month**.
- “All approved shifts” remains available as an explicit option.
- Reports totals, the worker table, and CSV export follow the selected payslip month.
- The monthly net-pay chart still uses the selected date range.
- Month grouping now prefers the shift date over the end timestamp so late-night shifts
  stay in the month they were worked.

### Project hygiene

- Added `README.md`, `LICENSE`, `.gitignore`, `CHANGELOG.md`, and `package.json`.
- Added a dependency-free local dev server (`npm run dev`) and a `npm run check` script.
- Added `docs/FIREBASE.md` with rules/index guidance. Rules are intentionally **not**
  fabricated here; export and test the live rules before publishing changes.

## Earlier changes

The project previously shipped as an internal “Web edition”. From v59 onward it uses
the single brand name **Steivy Hub**.
