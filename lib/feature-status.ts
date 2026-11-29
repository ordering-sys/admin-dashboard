import 'server-only'
import { cache } from 'react'
import { createAdminClient } from '@/lib/supabase/admin'
import { isFeatureStatus, type FeatureStatus } from '@/lib/feature-status-shared'

/**
 * Platform-wide feature statuses (platform_feature_status). Keys without a row are 'available'.
 * `ready: false` means FEATURE-STATUS-SETUP.sql is not applied yet: everything stays available.
 */
export type FeatureStatuses = { ready: boolean; get: (key: string) => FeatureStatus; all: Record<string, FeatureStatus> }

export const getFeatureStatuses = cache(async (): Promise<FeatureStatuses> => {
  const { data, error } = await createAdminClient().from('platform_feature_status').select('key, status').limit(500)
  const all: Record<string, FeatureStatus> = {}
  if (!error) for (const row of data ?? []) if (typeof row.key === 'string' && isFeatureStatus(row.status)) all[row.key] = row.status
  return { ready: !error, all, get: key => all[key] ?? 'available' }
})
