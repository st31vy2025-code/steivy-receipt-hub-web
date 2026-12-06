# Steivy Hub

Shift and receipt management for a small team: log shifts, record receipt and error
counts, approve submissions, review reports, and print a monthly payslip.

The app is a **static site** — plain HTML, CSS, and JavaScript modules — backed by
Firebase Authentication and Cloud Firestore. It deploys to GitHub Pages (or any static
host) with no build step. A service worker makes it installable and keeps the shell
available offline.

- **Live site:** https://steivyhub.com
- **App entry:** `index.html`
- **Version:** v59 (see `CHANGELOG.md`)

---

## What is in this repository

| Path | Purpose |
| --- | --- |
| `index.html` | App shell, metadata, fonts, service-worker registration |
| `app.js` | Application logic (auth, submissions, reports, chat, admin, training) |
| `training.js` + `training-data.json` | Optional training module, lazy-loaded on first use |
| `styles.css` | Forest Ledger theme + professional polish layer |
| `firebase-config.js` | Firebase web config and App Check site key |
| `sw.js` | Service worker cache and update handling |
| `manifest.json` | PWA name, colours, icons, shortcuts |
| `assets/` | Logo, icons, social preview image |
| `privacy.html`, `terms.html`, `support.html`, `404.html` | Public pages |
| `legal.css` | Styles for the public pages (kept separate from the app shell) |
| `robots.txt`, `sitemap.xml` | Crawler hints |
| `scripts/serve.js` | Dependency-free local static server |

---

## Run it locally

Requirements: Node.js 18+ and a modern browser.

```bash
npm run dev
```

Then open <http://localhost:4173>. The server reads `PORT` if you want a different port.

You can also use any static server you already have:

```bash
npx serve .
# or
python -m http.server 4173
```

> Do not open `index.html` with `file://`. ES modules, the service worker, and Firebase
> authentication all require an HTTP origin.

---

## Firebase setup

1. Create (or open) a Firebase project and add a **Web** app.
2. Enable **Authentication → Sign-in method → Email/Password**.
3. Create a **Cloud Firestore** database.
4. Copy the web app config into `firebase-config.js`.
5. Keep **App Check** enabled with reCAPTCHA Enterprise for production. For local
   development, register a debug token and add it in the Firebase console; never ship a
   debug token to production.
6. Create the first admin user in Authentication, then add a matching document in
   `users/{uid}` with `role: "admin"`, `status: "approved"`, and `isActive: true`.

The app shows a demo mode only when `firebase-config.js` has no real project values.
Demo mode is for previewing the interface and must never contain real worker or pay data.

### Security rules and indexes

Security rules are **not** included in this repository, because the deployed rules
depend on the live data model and must be reviewed, tested, and maintained in Firebase.
Export the current rules from **Firestore → Rules** and keep a copy in a private
repository. Changes should be tested with the Firebase Emulator Suite before publishing.
See `docs/FIREBASE.md` for a checklist and a list of the composite indexes the app
expects.

Never paste a service-account JSON or Admin SDK key into this project. Only the public
web config belongs in `firebase-config.js`.

---

## Deploy to GitHub Pages

1. Put the contents of this folder at the root of the publishing branch (or `/docs`).
2. In **Settings → Pages**, choose the branch and folder.
3. Add the custom domain (`CNAME` already contains `steivyhub.com`).
4. Confirm HTTPS is enforced.
5. After deploying, bump the service-worker `VERSION` in `sw.js` and the footer version
   in `app.js` (`APP_VERSION`) so clients drop old caches.

A deployment checklist:

- [ ] `firebase-config.js` points at the production project.
- [ ] App Check is enforced for Firestore and Authentication.
- [ ] Authorized domains include `steivyhub.com`, `www.steivyhub.com`, and localhost
      (development only).
- [ ] `sw.js` `VERSION` and `APP_VERSION` are current.
- [ ] `privacy.html`, `terms.html`, and `support.html` are reachable without signing in.
- [ ] `assets/og-image.jpg` is 1200×630 and loads over HTTPS.
- [ ] `404.html` is served for unknown paths.
- [ ] Test sign-in, a shift submit, an approval, a payslip print, and CSV export.

---

## Printing a payslip

1. Open **Reports**.
2. Pick the month (it defaults to the current month).
3. Select **Print payslip**, or use the print button on a worker row.

Only **approved** submissions are included. The figures use the rate and deduction
settings currently saved in **Pay settings**. The payslip is an operational summary,
not an official payroll document.

---

## Project conventions

- No frameworks or bundlers; keep the site static.
- Keep `app.js` behaviour-compatible; changes should be easy to review.
- Use `npm run check` before committing. It parses the JavaScript files and validates
  the manifest.
- Keep the brand name **Steivy Hub** everywhere.
- Do not show internal Firestore or rules messages to users; log details to the console
  and show a short friendly message.
- Avoid new Firestore listeners on the free tier. Prefer one-shot reads for data that
  does not need live updates.

---

## License

Copyright © 2026 Steivy Hub. All rights reserved. See `LICENSE`.
