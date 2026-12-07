# Production and login safety rules

These rules apply to every run against a live site. They exist so an audit can
never change customer data, lock an account, leak credentials or overload the site.

## Before starting

- Get explicit confirmation of the page list and that the site owner approves
  automated scanning of production. Some WAFs and bot protection flag headless
  Chrome; agree with the site owner whether to allow-list the scanning machine.
- Prefer a **dedicated test account** with realistic but fake data. If a real
  account must be used, say so in the report and redact everything personal.
- Know the session timeout and whether the account has MFA; MFA is fine because
  a person signs in.

## Credentials

- The agent **never** types, stores, logs, or asks for a password or MFA code
  in chat. A person signs in through a visible browser window.
- pa11y-ci uses a local Chrome profile folder (`.a11y-profile/`) created by
  `login-profile.js`. The folder holds session cookies:
  - keep it out of version control (`.gitignore` it) and out of shared drives;
  - never zip it into deliverables;
  - delete it at the end: `npm run login -- --targets ../targets.json --clear`.
- Session-only cookies are re-saved with a short expiry (8 hours by default,
  `--ttl-hours` to change). The site's own server-side session timeout still applies.
- Never put cookies, tokens or API keys in `targets.json`. The WAVE API key goes
  in the `WAVE_API_KEY` environment variable only.

## Read-only behaviour

Allowed:
- loading pages (GET), scrolling, pressing Tab/Shift+Tab/arrow keys/Escape;
- opening menus, accordions, tabs and dialogs;
- typing into a field and moving focus away to trigger inline validation, then
  clearing it;
- clicking a form's submit button **only** when the form is empty and the
  site validates client-side, to see error messages, and only on forms where an
  accidental submission is harmless (search, a sign-in form with an empty
  password). When unsure, don't.

Never:
- submit a completed form, place an order, pay, book, send a message, post a
  review or comment, upload a file;
- change account settings, passwords, addresses, notification preferences;
- delete, cancel, unsubscribe, deactivate, close an account;
- click sign-out/log-out (it ends the session the scan depends on);
- accept or decline legal terms on behalf of the account;
- run scans in parallel or crawl beyond the agreed page list.

`run-pa11y.js` enforces the URL/action part of this with a deny pattern
(logout, delete, cancel, checkout, submit, payment, reset password and similar).
Its `safety.allowList` is for genuine false positives only (e.g. a
"cancellation policy" content page), never to permit a destructive action.

## Data in deliverables

- `merge_findings.py` redacts emails, long numbers (phone, account, card),
  `value="..."` attributes and token-like query parameters in snippets and
  messages. It cannot see screenshots.
- Crop or blur names, emails, addresses, order numbers and balances in any
  screenshot before it goes into the report.
- Before handing over, search the report and issue log for the test account's
  name, email and any account identifiers.

## If something goes wrong

If an action changed data or the account (e.g. a form was submitted by
mistake), stop, tell the person immediately and exactly what happened, and
record it in the report's run notes. Don't try to "undo" it on the live site
without the person's go-ahead.
