'use client'

import { KitchenDisplay } from '@/components/KitchenDisplay'
import type { Role } from '@/lib/roles'

export default function KDSClient({
  role,
  receiptQrUrl,
}: Readonly<{ role: Role; receiptQrUrl: string | null }>) {
  return <KitchenDisplay variant="embedded" role={role} receiptQrUrl={receiptQrUrl} />
}
