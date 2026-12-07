Dr. Unslopovich's diagnosis
Verdict: Sound dialogs and an honest receipt, let down by a password form that vanishes on a stray click and a name you can't read in full.
Stack: Next.js (React) web app, admin dashboard; light and dark, Khmer and English
Reviewed: Plan payment dialog (PlanPicker.tsx), staff Reset password dialog, KHQR payment receipt page. Tasks: pay for a plan, reset a staff password, print a receipt. Code only, no running app.
Score: 18/24 Outpatient  Task path 3 · Truth 4 · Native fit ~3 · States ~3 · Access ~2 · Specificity 3
Performance: Not profiled. No static leads in these files.

Critical
- components/User/ResetPasswordDialog.tsx:40 The staff name or email is `truncate`d with no title or other way to read it in full, so an owner with two similar long emails can't confirm whose password they are resetting. -> Let it wrap (`[overflow-wrap:anywhere]` instead of `truncate`), as the receipt page already does.

Noticeable
- components/User/ResetPasswordDialog.tsx:33 Clicking the backdrop closes the dialog and discards both typed passwords. Escape also closes it while a reset is being sent. -> Don't close on a backdrop click (keep the Close button and Escape), and ignore Close/Escape while `busy`.
- components/PlanPicker.tsx:169 The payment `<dialog>` has no accessible name (no aria-labelledby or aria-label), so a screen reader announces just "dialog". -> Point aria-labelledby at the plan heading inside PlanPayment.
- components/User/ResetPasswordDialog.tsx:42 The Close button is 36 px (`size-9`), while every other control here is 44 px (`min-h-11`). -> Use `size-11`.

Minor
- components/User/ResetPasswordDialog.tsx:52 The error message isn't linked to the inputs, so a screen reader only hears it once and moving focus doesn't repeat it. -> Add aria-describedby on the inputs when there is an error.
- app/receipt/[id]/page.tsx:72 The Khmer aria-label ("ចេញវិក្កយបត្រជូន") and the visible Khmer label ("ចេញជូន") differ. -> Use one wording.

Worth keeping
- Native `<dialog>` with showModal: focus trap, Escape and top layer for free.
- The receipt shows only money actually received, explains a hand-applied payment honestly, and wraps long hashes instead of cutting them.
- Every string is bilingual; reduced motion is respected on the spinner.
- The viewport-unit change (var(--vw), var(--dvh)) keeps these dialogs inside the screen while respecting the page zoom above 1440 px.

Not checked
- No screenshots: the app needs a signed-in session and database. Light/dark, 375–1920 widths, 200% zoom and the largest text size were not looked at.
- Whether the zoom-aware --vw/--dvh sizes render correctly inside the dialog top layer at widths above 1440 px (needs a browser).
- Performance: not profiled.
- Detector: ran on the three files with --platform web, 0 findings (exit 0).

## Treatment (2026-12-07, light case)

Reset password dialog
- Name/email wraps instead of truncating.
- Backdrop click no longer closes it; Escape, Close and Cancel wait while a reset is being sent.
- Close button 44 px (size-11).
- Error linked to both password inputs (aria-describedby, aria-invalid).

Plan payment dialog
- Named for screen readers: "Pay for <plan>" / "បង់ប្រាក់សម្រាប់ <plan>".

Receipt
- Khmer aria-label matches the visible label.

Score after (code only, estimated): Task path 3 -> 4 · Truth 4 -> 4 · Native fit ~3 -> ~3 · States ~3 -> ~4 · Access ~2 -> ~3 · Specificity 3 -> 3 = 21/24 Discharged

Verified: tsc, eslint, 62/62 tests, next build, detector 0 findings.
Not verified: no before/after screenshots (needs a signed-in session); keyboard and screen reader passes not run in a browser.
