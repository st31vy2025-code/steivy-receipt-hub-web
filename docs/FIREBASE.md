# Firebase notes

The app relies on Cloud Firestore and Firebase Authentication. The web config lives in
`firebase-config.js`; that file is safe to publish (it is not a secret), but it must
point to the correct project.

## Rules

Security rules are **deliberately not fabricated in this repository**. The live rules
are part of the deployed project and must be reviewed and tested before any change.

Do this instead of guessing:

1. In the Firebase console, open **Firestore Database → Rules** and copy the current
   rules into a private repository (not this public one).
2. Do the same for **Storage → Rules** if Storage is used.
3. Run the Firebase Emulator Suite and exercise the main flows:
   - worker reads only their own submissions;
   - worker cannot read another worker’s private thread;
   - admin can read and approve submissions;
   - a signed-out user can read nothing;
   - a disabled account is denied.
4. Publish only after the emulator tests pass.
5. Keep a dated copy of every published ruleset.

Never loosen rules simply to silence a client error. Fix the client or the rule.

## Composite indexes

The app queries submissions by worker, status, and date, and reads leaderboard and
account-stat documents by month. When Firestore reports a missing index, it prints a
direct creation link in the browser console; open that link from the account that owns
the project.

Indexes used by the current code include:

- `submissions`: `workerId` + `status` + `shiftDate` (and equivalent admin queries)
- `submissions`: `month` / date range queries used by reports
- `leaderboard`: `month` range
- `accountStats`: `month` range
- `auditLogs`: `createdAt` descending (with the configured limit)
- `conversations/company_group/messages`: `createdAt` descending
- `privateThreads/{id}/messages`: `createdAt` ascending

Firestore may suggest slightly different field orders depending on the exact code path.
Always use the console’s generated link rather than hand-editing an index file.

## App Check

- Production: reCAPTCHA Enterprise, enforced for Firestore and Authentication.
- Local development: register a debug token in **App Check → Apps → Manage debug
  tokens**. A debug token is for development only; never commit or deploy it.
- If the console shows `403` on `exchangeDebugToken`, the localhost domain or debug
  token is not registered.

## Auth domains

Add every origin that signs users in:

- `steivyhub.com`
- `www.steivyhub.com`
- `localhost` (development only)

## Quota safety

The free Firestore tier counts reads, writes, and deletes. The app now:

- lazy-loads the training module;
- uses a one-shot read for admin account stats instead of a permanent listener;
- keeps the message, presence, and notification listeners separate so they can be
  reviewed individually.

If the daily limit banner appears, check **Usage and billing** in the Firebase console
before changing code. Avoid adding a new `onSnapshot` for data that only needs to be
loaded once.
