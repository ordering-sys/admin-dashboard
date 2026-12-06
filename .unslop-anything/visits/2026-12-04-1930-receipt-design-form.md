# Review: Profile → Receipt (receipt-design-form.tsx), 2026-12-04

Mode: review (no edits). Reviewed from code plus headless renders of the receipt output; the settings screen itself was not run (needs a signed-in owner).

## Findings
1. Noticeable — On phones and tablets (<1024px) the live preview sits below the whole form, so the owner changes a setting and can't see the effect without scrolling to the end.
2. Minor — Group headings (Look / Header / Items / Footer) use 11px tracked capitals, the generic eyebrow pattern. Matches the app's sidebar labels, so it's consistent with the product; optional.
3. Minor — Hint text is 11px; it's on the small side for owners reading on phones.

## Detector
7 hits. 6 × placeholder-label are false positives: every input sits inside `Field`, which wraps it in a `<label>`. 1 × tracked-caps-label is real (finding 2).

## Receipt output (rendered)
Classic/Modern/Minimal at 80mm and 58mm, English and bilingual: clean. Narrow-paper bilingual meta wrapping was found and fixed during the build.

## Not checked
Running screen in light/dark, 200% zoom, keyboard pass, screen reader. Performance not profiled.

Score: 8/10 — clear task flow, honest preview, nothing in the way of saving.
