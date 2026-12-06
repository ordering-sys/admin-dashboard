Dr. Unslopovich's diagnosis
Verdict: A destructive action that says exactly what it will and won't do before you press it. Rare and welcome.
Stack: Next.js 16 + React 19 + Tailwind (admin-dashboard), super admin only
Reviewed: Clients -> row menu -> Suspend / Reactivate restaurant (components/PlatformClients.tsx SuspendPanel); owner sign-in message. Code only, not run signed in.
Score: 21/24 Outpatient  Task path 4 · Truth 4 · Native fit ~3 · States 4 · Access ~3 · Specificity 3

Minor
- Lives in the "⋯" menu, not on the row. -> Right for a rare, destructive action; the row badge already shows Suspended.
- Bullets use a text "•" rather than list styling. -> Fine; screen readers read a list.

Worth keeping
- Consequences listed before the button, both directions; "nothing is deleted" said plainly.
- Reason required, capped at 200, shown to the owner at sign-in; confirm step only on suspend.

Not checked
- Rendered dialog at 375/1280, dark mode, keyboard pass: not run.
