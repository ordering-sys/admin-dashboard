// Types for the parts of the official NBC KHQR SDK (bakong-khqr 1.0.20) we use.
declare module 'bakong-khqr' {
  export type KHQRStatus = { code: 0 | 1; errorCode: number | null; message: string | null }
  export type KHQRResponse<T> = { status: KHQRStatus; data: T | null }
  export type KHQROptional = {
    currency?: number
    amount?: number
    billNumber?: string
    storeLabel?: string
    terminalLabel?: string
    mobileNumber?: string
    purposeOfTransaction?: string
    merchantCategoryCode?: string
    /** Milliseconds since epoch, 13 digits. Required when amount is set. */
    expirationTimestamp?: number
    accountInformation?: string
    acquiringBank?: string
  }
  export class IndividualInfo {
    constructor(bakongAccountID: string, merchantName: string, merchantCity: string, optional?: KHQROptional)
  }
  export class MerchantInfo extends IndividualInfo {
    constructor(bakongAccountID: string, merchantName: string, merchantCity: string, merchantID: string, acquiringBank: string, optional?: KHQROptional)
  }
  export class BakongKHQR {
    generateIndividual(info: IndividualInfo): KHQRResponse<{ qr: string; md5: string }>
    generateMerchant(info: MerchantInfo): KHQRResponse<{ qr: string; md5: string }>
    static verify(qr: string): { isValid: boolean }
    static decode(qr: string): KHQRResponse<Record<string, string | null>>
  }
  export const khqrData: { currency: { usd: 840; khr: 116 } }
}
