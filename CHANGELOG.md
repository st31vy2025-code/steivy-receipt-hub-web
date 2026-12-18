# Changelog

All notable changes to this project are recorded here. The app version is shown in
the footer, on the sign-in screen, and in `APP_VERSION` in `app.js`.

## v62 — December 2026

### Last month first (payouts and bonus)

- **Bonus tracker** now opens on **Last month** (the completed period) by default. Tap **This month** to see the ongoing month. When viewing last month, a small line shows this month's bonus receipts so far.
- **Payout accounts → Net pay** now defaults to **last month's approved net pay** (the completed pay period). This month so far is shown as a small note under it. The pay period labels now say “(this month, ongoing)” and “(last month, for payday)”.
- **8:00 AM month boundary:** the work month now rolls over at **8:00 AM on the 1st**, matching the Abukai reset. A session dated the 1st that ended before 8:00 AM is counted to the **previous** month (bonus tracker, net pay, reports, worker stats, leaderboards). Sessions that cross the reset (ending after 8:00 AM) still count to the new month, as before.
- Service worker cache bumped to `steivy-hub-v62`.

## v61 — December 2026

### Payout accounts

- Workers can register up to **2 payout accounts** (primary + backup) under **Payout details**: GCash, Maya, GoTyme, or a bank account. Text details only — no QR codes, no Firebase Storage.
- Account numbers are validated and normalised (PH mobile numbers to `09XXXXXXXXX`; bank/GoTyme account numbers as digits) and duplicates are blocked.
- Third-party accounts (someone else's GCash, Maya, GoTyme, or bank account) are allowed only after the admin approves them; the worker must enter the account owner's relationship/reason.
- **Admin verification is required.** Details are saved in the worker's existing user record, so there are **no new realtime listeners**. Verification records live in `payoutReviews/{uid}` and only admins can write them.
- Any edit, removal, primary/backup swap of a verified account resets the payout status to **Needs re-verification** and blocks payout until an admin verifies the details again.
- New admin **Payout accounts** page: status summary, search, filter tabs, masked account numbers, one-click Copy, View, Verify & approve (with third-party confirmation), Reject/Revoke with a reason for the worker, and a payday checklist. Pay period selector shows each worker's approved net pay for this month or last month.
- Admin verify/reject actions are recorded in the audit log (masked account numbers only).
- `payoutReviews` is read with a one-shot query only when the Payout accounts page opens (one read per worker for admin; one read for a worker's own status). Demo mode works without Firebase.
- Legal and docs: privacy policy now covers payout account details; `docs/FIREBASE.md` includes the `payoutReviews` rule snippet and read-cost notes. Service worker cache bumped to `steivy-hub-v61`.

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
