# Review: Platform -> My account (components/PlatformAccount.tsx), 2026-12-06
Static review from code; page not run in a browser.
Score: 18/24 (estimated)  Task path 3 · Truth 4 · Native fit 3 · States 3 · Access 3 · Specificity 2
1. Current-password fields use autocomplete="new-password" (PlatformForm), so password managers won't fill them. Every action here asks for it.
2. Network-failure fallback "An error occurred. Please try again." (6 places): no cause. Server errors are specific.
3. Copy buttons fail silently when the clipboard is blocked (non-HTTPS / denied).
4. Tinted-square icon on every section header: generated-look tell, but it matches the existing platform pattern (keep).
Not checked: screenshots, dark mode, 200% zoom, screen reader, performance (not profiled).
