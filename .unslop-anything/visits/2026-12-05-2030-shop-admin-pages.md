Dr. Unslopovich's diagnosis
Verdict: A careful, honest shop admin that rarely lies about its data; what's left is polish and one slow page waiting to happen, not rescue work.
Stack: Next.js 16 + React 19 + Tailwind (admin-dashboard), web app, shop owners and staff, English + Khmer
Reviewed: every shop admin page in app/(admin) (Overview, Menu, Tables & QR, Orders/KDS, Staff, Reports, Guest website, Profile/receipt, Telegram, Help) and their components. Tasks: take and finish orders; manage menu and tables; see how the shop is doing. Code only: not run signed in (no test shop account in the test browser).
Score: 19/24 Outpatient  Task path ~3 · Truth 4 · Native fit ~3 · States 4 · Access ~3 · Specificity ~2
Performance: Not profiled. Static lead below (#2).

Noticeable
1. components/Toast.tsx:22 Every error toast is headed "Something went wrong" in bold, with the useful message small and grey underneath. -> Make the real message the bold line; drop the generic title (keep the icon and colour).
2. app/(admin)/dashboard/page.tsx:29 and reports/page.tsx:50 Overview and Reports read every order of the last 30 days, 1,000 rows per request, on every visit, then add them up in Node. Fine today; a shop with ~200 orders a day makes 6 round trips per Overview load. -> A database summary function (one query) before busy shops arrive.
3. components/PlanNotice.tsx (Change plan dialog) "You're on Pro: 64 tables" doesn't say 4 are extra, while the plan list shows Pro as 60. -> "64 tables (incl. 4 extra)".

Minor
4. components/ContactDialog.tsx:14 Renew/Upgrade dialog uses a Sparkles icon by default. -> CreditCard or MessageCircle, like the card.
5. Tracked-caps table headers and labels in 12 places (e.g. PlatformAudit.tsx:212, admin-eyebrow). -> Sentence case, no letter spacing; a shared fix in one class.
6. components/TelegramSetup.tsx:184 Connected dot pulses forever. -> Static dot; it's a state, not an event.
7. components/platform/LegalEditor.tsx:79,118 uses window.confirm while every other page uses the styled confirm. -> useConfirm.
8. components/Plans/PlatformPlans.module.css:77 removes the focus outline on the price input. -> Verify a focus-within ring exists on the wrapper; add one if not.

Fixed by hand on request (not via treat), 2026-12-05: 1, 3, 4, 6, 7; then 2 (Overview uses database/ORDER-SUMMARY-SETUP.sql, falls back until it is run; Reports still loads orders for its list and export). #8 verified fine (.money:focus-within ring). Then 5: shared table headers, sidebar group labels, eyebrows (sentence case, 12px, no tracking), audit and client list headers. Page-level overlines (Help, Staff, Tables, SettingsCard, Kitchen, Reports) left as is.

Checked and fine (detector hits that were not problems)
- Receipt and Telegram "placeholder-label" hits: every input has a real label via Field.
- Staff search "focus-removed": the wrapper shows focus with focus-within.
- Sidebar and date-picker scrims: clicks on a backdrop, with a real close control.
- Map "clickable-div": keyboard users get latitude/longitude fields.

Worth keeping
- Failed loads say so (Overview, Reports, Staff, Tables, Help, Profile) instead of showing zeros or empty lists.
- Kitchen screen: offline banner, polling slows when the tab is hidden, styled confirms on destructive actions.
- English and Khmer everywhere; the only English-only text is example values (kopihouse.com).

Not checked
- Rendered pages at 375/768/1280/1920, dark mode, 200% zoom, largest text: not run (needs a test shop login).
- Keyboard walk-through and screen reader pass: not run.
- Performance: not profiled.
- Detector: node scripts/detect.js on app/(admin) and components: 60 hits in 97 files; triaged above (most were false positives or minor).
