# Professional polish — what changed and what to do next

This package is a drop-in replacement for the static site, built without changing the
existing architecture: plain HTML/CSS/JS, Firebase, and GitHub Pages.

## What changed

### Visible improvements

- One brand name: **Steivy Hub** everywhere in the app and metadata.
- Cleaner `<head>`: the unused 24 KB `qw-theme` block is gone.
- Proper social preview, canonical link, favicon fallback, and matching theme colours.
- Public **Privacy**, **Terms**, **Support**, and **404** pages, linked from the sign-in
  screen and the app footer.
- A quiet app footer with the version number and legal links.
- Readable type scale (15 px base, stronger table text) while keeping the Forest Ledger
  look.
- Emoji controls replaced with the existing SVG icon set (locks, warning, announcement,
  copy password, shift status).
- Logo switched from `logo.jpg` (54 KB) to `logo.svg` in the app, login, sidebar, and
  payslip.
- Fonts trimmed to DM Sans, Instrument Serif, and JetBrains Mono.
- Friendly error messages: users no longer see “Firestore rules”, “publish”, or quota
  reset times.

### Behaviour changes

- **Payslip month defaults to the current month** on Reports.
- “All approved shifts” is still available as an explicit choice.
- Report totals, the worker table, and CSV export follow the selected payslip month.
- The monthly net-pay chart still follows the date range.
- Month grouping now uses the shift date first, so a shift that ends after midnight
  stays in the month it was worked.

### Performance

- `training.js` no longer blocks boot. It loads when Training opens, or during idle time
  after the first paint.
- `training.js` and `training-data.json` are no longer precached by the service worker.
- Cache version is now `steivy-hub-v59`.
- The admin `accountStats` realtime listener became a one-shot read refreshed by the
  existing stats sync. This reduces free-tier reads/listeners.

### Project hygiene

- `README.md`, `LICENSE`, `.gitignore`, `CHANGELOG.md`, `package.json`, `.nojekyll`.
- `npm run dev` starts a dependency-free local server.
- `npm run check` parses the JS, validates the manifest, and checks required files.
- `docs/FIREBASE.md` explains rules, indexes, App Check, and quota safety.

## What you must do after uploading

1. **App Check / local preview.** The console still shows `403` on
   `exchangeDebugToken` when previewing locally with the debug token. Register that
   localhost debug token in **Firebase console → App Check → Apps → Manage debug
   tokens**, or remove the debug token for production. This is not a code issue.
2. **Support email.** `support@steivyhub.com` is used on the Support page. Create that
   mailbox, forward it, or change the address in `support.html` and `docs/`.
3. **Rules and indexes.** The live Firestore rules were **not** copied or invented here.
   Export them from the Firebase console, store them privately, and publish only after
   emulator tests. See `docs/FIREBASE.md`.
4. **GitHub Pages.** Ensure the publishing root contains these files (not the old
   `steivy-receipt-hub-web/` folder), `CNAME` still says `steivyhub.com`, and HTTPS is
   enforced. The new `.nojekyll` file is included.
5. **Bump versions on future deploys.** Change `VERSION` in `sw.js`, `APP_VERSION` in
   `app.js`, and the footer version on the four legal pages.
6. **Test with a real account.** Sign in, start/end a shift, approve it, print the
   current-month payslip, export CSV, and open each legal page on a phone.

## Files you can safely publish

Everything at the root of this folder. `docs/`, `README.md`, `LICENSE`, `CHANGELOG.md`,
`package.json`, and `scripts/` are not needed by the browser and do not affect the app.
You can keep them for repository hygiene or exclude them from the upload if you prefer a
minimal deploy.

## Files that must not be published

- `docs/` does not contain secrets, but rules copies (if you add them later) should stay
  in a private repository, not on the public site.
- Never commit a service-account JSON, Admin SDK key, or `.env` file.
