import 'server-only'
import { createHash } from 'node:crypto'
import { BakongKHQR, IndividualInfo, MerchantInfo, khqrData } from 'bakong-khqr'
import { parseCheckResponse, readBakongConfig, tokenSecondsLeft, tokenStatus, type BakongCheck, type BakongConfig } from '@/lib/bakong/core'

/** The platform's Bakong settings, or null when they're missing or wrong (payments are then hidden). */
export function getBakongConfig(): BakongConfig | null {
  const result = readBakongConfig(process.env)
  if ('problems' in result) {
    // Names only, never values.
    if (process.env.BAKONG_ACCOUNT_ID || process.env.BAKONG_TOKEN) console.error('Bakong settings need fixing:', result.problems.join(', '))
    return null
  }
  return result.config
}

/**
 * Builds a dynamic USD KHQR for a plan payment with the official NBC SDK, then checks it
 * with the SDK's own verifier. Throws if anything is off: never show a doubtful QR.
 */
/** Days until the Bakong token expires, for the super admin warning. Never exposes the token. */
export function bakongTokenStatus() {
  const config = getBakongConfig()
  return config ? tokenStatus(tokenSecondsLeft(config.token, Date.now())) : null
}

export function createPlanQr(config: BakongConfig, input: { amount: string; billNumber: string; expiresAt: number }) {
  const amount = Number(input.amount)
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Invalid amount for KHQR')
  const optional = { currency: khqrData.currency.usd, amount, billNumber: input.billNumber, expirationTimestamp: input.expiresAt }
  const khqr = new BakongKHQR()
  const result = config.merchantId && config.acquiringBank
    ? khqr.generateMerchant(new MerchantInfo(config.accountId, config.merchantName, config.merchantCity, config.merchantId, config.acquiringBank, optional))
    : khqr.generateIndividual(new IndividualInfo(config.accountId, config.merchantName, config.merchantCity, optional))
  if (result.status.code !== 0 || !result.data) throw new Error(`KHQR not created (SDK error ${result.status.errorCode ?? 'unknown'})`)
  const { qr, md5 } = result.data
  if (!BakongKHQR.verify(qr).isValid) throw new Error('KHQR failed verification')
  // Bakong's API identifies a KHQR by the MD5 of its text; this is a lookup checksum, not security.
  // safe-anything:ignore code.weak-hash
  if (createHash('md5').update(qr).digest('hex') !== md5) throw new Error('KHQR md5 mismatch')
  return { qr, md5 }
}

/** POST /v1/check_transaction_by_md5. Never throws; network trouble comes back as an error state. */
export async function checkTransactionByMd5(config: BakongConfig, md5: string): Promise<BakongCheck> {
  try {
    const response = await fetch(`${config.apiUrl}/v1/check_transaction_by_md5`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ md5 }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
    })
    const body = await response.json().catch(() => null)
    return parseCheckResponse(response.status, body)
  } catch {
    return { state: 'error', reason: 'unavailable', httpStatus: 0, code: null }
  }
}
