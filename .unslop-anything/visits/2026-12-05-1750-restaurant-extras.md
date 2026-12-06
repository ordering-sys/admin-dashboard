Dr. Unslopovich's diagnosis
Verdict: A sensible, quiet card that does its job for the super admin, and then lets the shop owner find out about an ended extra the hard way.
Stack: Next.js 16 + React 19 + Tailwind (admin-dashboard), web app, super admin only
Reviewed: Clients → Usage dialog, new "Extra allowance" card (components/platform/RestaurantUsage.tsx, ExtrasCard; meters; plan-change maths). Task: give one shop more tables or staff, or take them away. Code only, the page was not run signed in.
Score: 20/24 Outpatient  Task path 4 · Truth 3 · Native fit ~3 · States ~3 · Access ~3 · Specificity 4
Performance: Not profiled. One extra query on the Clients page (all extras rows for listed shops, in parallel with the existing ones).

Noticeable
- Owner side (lib/plan-summary.ts, not this file): the owner sees the total (e.g. 25 tables) with no hint that 5 are extras or when they end. When an end date passes, their newest tables lock with no warning. -> Show "includes 5 extra until 31 Dec" on the owner's plan card, or leave end dates empty until that exists.

Minor
- RestaurantUsage.tsx ExtrasCard reason line: `truncate` + `title` hides a long reason on touch screens. -> line-clamp-2 instead of one truncated line.
- RestaurantUsage.tsx ExtrasCard form: "Change" on ended extras opens with an empty last day, so Save quietly makes them permanent. -> Fine as a default; the hint under the field says empty = no end date.
- RestaurantUsage.tsx ExtrasCard form: a server error shows at the bottom of the form and focus stays on Save; the field is not marked. -> Acceptable for a four-field form; mark the field if errors become common.
- The card sits between Current plan and the meters, so the dialog grows by one row. -> Fine; it belongs next to the plan.

Waived
- Icon in a tinted square on the card header: the shared platform system (PlanChange uses the same).

Worth keeping
- Meters say "20 plan + 5 extra" so the number on screen matches what is enforced.
- Plan-change warning counts extras, so a downgrade doesn't threaten to lock tables the extras still cover.
- Remove asks first and says plainly what locks and that nothing is deleted.
- Setup-missing and couldn't-load are separate states; nothing pretends the shop has no extras when the load failed.
- Every change has a reason and is audited; bilingual throughout.

Not checked
- Rendered layout at 375/768/1280/1920, dark mode, 200% zoom: not run (no super admin session in the test browser).
- Screen reader pass and keyboard walk-through: not run.
- Performance: not profiled.
- Detector: node scripts/detect.js on RestaurantUsage.tsx, 0 findings, 1 file scanned.
