export function PlatformSetupNotice() {
  return <div role="alert" className="rounded-xl border border-[var(--danger)] bg-[var(--bg-card)] p-5 text-sm">
    <p className="font-semibold">Platform data is unavailable</p>
    <p className="mt-2 text-[var(--text-secondary)]">Apply database/PLATFORM-SETUP.sql in Supabase and verify the server database configuration. Existing restaurant operations are unchanged.</p>
  </div>
}
