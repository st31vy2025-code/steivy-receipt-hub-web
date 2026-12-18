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

## Payout accounts (v61)

Worker payout details (up to 2 accounts: GCash, Maya, GoTyme, or bank — text only, no QR or
image uploads) are stored on the worker's existing document at `users/{uid}.payout.methods`.
Admin verification is stored separately in `payoutReviews/{uid}` (document id = worker's
Firebase Auth uid) so a worker cannot mark their own account as verified.

### Rules (added in the live rules)

The full live rules are not in this repository. The payout feature was merged into them
as three pieces inside the existing `match /databases/{database}/documents { ... }`
block:

1. **Helpers** `payoutMethodOk(m)` and `payoutFieldOk()` (validate one payout account and
   the worker's `payout` map).
2. **A new `allow update` on `users/{userId}`** so a worker can save their own payout
   details. Only `payout` and `updatedAt` may change, both timestamps must be the server
   time, and the methods list is validated (max 2 accounts, slots 0/1, allowed types,
   field sizes, third-party reason required when `thirdParty` is true).
3. **A new `payoutReviews/{uid}` match block**:

```
match /payoutReviews/{uid} {
  allow get: if isAdmin() || (activeUser() && request.auth.uid == uid);
  allow list: if isAdmin();

  allow create, update: if isAdmin()
    && request.resource.data.keys().hasOnly([
         'workerId', 'workerName', 'status', 'snapshot', 'thirdPartyApproved',
         'reviewedBy', 'reviewedByName', 'reason', 'reviewedAt'])
    && request.resource.data.workerId == uid
    && request.resource.data.workerName is string
    && request.resource.data.workerName.size() <= 200
    && request.resource.data.status in ['verified', 'rejected']
    && request.resource.data.snapshot is list
    && request.resource.data.snapshot.size() <= 2
    && request.resource.data.thirdPartyApproved is bool
    && request.resource.data.reviewedBy == request.auth.uid
    && request.resource.data.reviewedByName is string
    && request.resource.data.reviewedByName.size() <= 200
    && request.resource.data.reason is string
    && request.resource.data.reason.size() <= 300
    && (request.resource.data.status == 'verified'
        ? request.resource.data.reason == ''
        : request.resource.data.reason.size() >= 3)
    && request.resource.data.reviewedAt == request.time;

  allow delete: if false;
}
```

Notes:

- The existing `users/{userId}` rules only allow a worker to update `agreement` or
  `bonusOffer`; without the new `payout` update rule, saving payout details fails with
  `permission-denied`. Do not widen the other update rules.
- Workers can never write `payoutReviews`: `create`/`update` require `isAdmin()`, and
  `delete` is always false. A worker reads only their own document (`get`), while the
  admin may `list` the collection once on the Payout accounts page.
- **No Storage rules are needed.** No image, QR, or file is uploaded for payouts.
- **No new composite indexes are needed.** Admin reads the whole `payoutReviews`
  collection once; a worker reads a single document by uid.
- Rules `get()` calls are billed as Firestore reads. The new `payoutReviews` checks use
  the same `isAdmin()` / `activeUser()` helpers as the rest of the rules, so they add no
  new pattern of lookups.

### Read and listener cost

- **Zero new realtime listeners.** Payout details ride on the `users` listener that
  already runs (admin) or the worker's own user flow. The app does not add `onSnapshot`
  for `payoutReviews`.
- `payoutReviews` is fetched **one-shot** only when the Payout accounts page is opened:
  - admin: `getDocs(collection(db, "payoutReviews"))` — 1 read per reviewed worker per
    page open (and again only if the admin taps Refresh or reloads);
  - worker: `getDoc(payoutReviews/{uid})` — 1 read per page open (0 if no review exists
    yet).
- The admin page's status summary, filters, search, copy buttons, and net-pay column are
  computed locally from data already loaded. The **Refresh** button re-reads
  `payoutReviews` on demand.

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
