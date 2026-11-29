import 'server-only'

// Attach/detach a shop's custom domain on the owner-site Vercel project.
// Pass projectId to target another project (the admin dashboard); default is the owner site.
// No-op (returns true) when the Vercel env is not configured, so manual setups keep working.
function config(projectId = process.env.VERCEL_PROJECT_ID) {
  const token = process.env.VERCEL_API_TOKEN, project = projectId
  if (!token || !project) return null
  const team = process.env.VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}` : ''
  return { token, base: `https://api.vercel.com`, project: encodeURIComponent(project), team }
}

export async function addVercelDomain(domain: string, projectId?: string): Promise<boolean> {
  const c = config(projectId); if (!c) return true
  const res = await fetch(`${c.base}/v10/projects/${c.project}/domains${c.team}`, {
    method: 'POST', headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: domain }), cache: 'no-store',
  }).catch(() => null)
  if (!res) return false
  if (res.ok) return true
  const body = await res.json().catch(() => null) as { error?: { code?: string } } | null
  return body?.error?.code === 'domain_already_in_use_by_project' || body?.error?.code === 'domain_already_exists'
}

export async function removeVercelDomain(domain: string, projectId?: string): Promise<void> {
  const c = config(projectId); if (!c) return
  await fetch(`${c.base}/v9/projects/${c.project}/domains/${encodeURIComponent(domain)}${c.team}`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${c.token}` }, cache: 'no-store',
  }).catch(() => null)
}

/** Root for free shop subdomains, e.g. "shop.joubknea.com"; null hides the option. */
export function shopSubdomainRoot(): string | null {
  return process.env.SHOP_SUBDOMAIN_ROOT?.trim().toLowerCase().replace(/^\.+|\.+$/g, '') || null
}
