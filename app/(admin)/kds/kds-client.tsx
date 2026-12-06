'use client'

import { KitchenDisplay, type ReceiptDesign } from '@/components/KitchenDisplay'
import type { Role } from '@/lib/roles'

export default function KDSClient({
  role,
  receiptQrUrl,
  receipt,
}: Readonly<{ role: Role; receiptQrUrl: string | null; receipt: ReceiptDesign }>) {
  return <KitchenDisplay variant="embedded" role={role} receiptQrUrl={receiptQrUrl} receipt={receipt} />
}
