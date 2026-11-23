'use client'

import { useEffect } from 'react'
import { installPageScale } from '@/lib/page-scale'

/** Makes sure the wide-screen page scale is installed once the app runs (see lib/page-scale.ts). */
export function PageScaleSync() {
  useEffect(() => { installPageScale() }, [])
  return null
}
