Dr. Unslopovich's diagnosis
Verdict: The number on the owner's card finally explains itself; an ending extra now warns a week ahead instead of locking tables in silence.
Stack: Next.js 16 + React 19 + Tailwind (admin-dashboard), web app, shop owner
Reviewed: Owner dashboard and Help page, "My plan" card meters (components/PlanNotice.tsx MyPlanCard, Meter; lib/plan-summary.ts). Task: understand how many tables and staff I can use, and until when. Code only, not run signed in as an owner.
Score: 21/24 Outpatient  Task path 4 · Truth 4 · Native fit ~3 · States ~3 · Access ~3 · Specificity 4
Performance: Not profiled. One small extra query per owner page load (the plan summary already runs five in parallel).

Fixes the Noticeable item from 2026-12-05-1750-restaurant-extras.md (owner not told about extras or their end).

Minor
- PlanNotice.tsx MyPlanCard: the Change-plan dialog text still says "You're on Pro: 64 tables" and the plan comparison lists each plan's own allowance (60), so an owner may read Pro as smaller than what they have. -> Optional: "64 tables (incl. 4 extra)" in that sentence.
- The top banner (PlanBanner) doesn't mention extras ending; only the card does, a week ahead. -> Fine while extras are rare.

Worth keeping
- Note sits under the meter it explains, in secondary text; turns brand colour and bold only in the last 7 days.
- Days left are worked out on the server in Cambodia time, so the server and browser show the same thing.
- A failed or missing extras table shows no note; the limits shown are still the enforced ones.

Not checked
- Rendered layout, dark mode, 200% zoom, screen reader: not run (no owner session in the test browser).
- Performance: not profiled.
- Detector: node scripts/detect.js on PlanNotice.tsx, 0 findings, 1 file scanned.
