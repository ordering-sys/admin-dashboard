export interface MenuItem {
  id: string
  name_km: string
  name_en: string
  description?: string
  price: number
  category: string
  image_url?: string
  sugar_levels?: number[]
  default_sugar_level?: number | null
  /** Khmer category name; English `category` is shown when empty. */
  category_km?: string | null
  available: boolean
}

export interface CartItem extends MenuItem {
  quantity: number
  notes?: string
  sugar_level?: number
}

export interface Table {
  id: string
  number: string
  token: string
  active: boolean
  latitude: number | null
  longitude: number | null
  radius_meters: number
  /** Active but over the plan's table allowance: guests can't order here. */
  locked?: boolean
}

/** Plan allowance shown on the Tables page. */
export type TableAllowance = { planName: string; limit: number; active: number }

export interface Order {
  id: string
  table_id: string
  items: CartItem[]
  total: number
  status: 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled'
  created_at: string
  updated_at: string
}

export const ORDER_STATUS_LABELS = {
  pending: { km: 'បានទទួល', en: 'Received', color: 'blue' },
  preparing: { km: 'កំពុងរៀបចំ', en: 'Preparing', color: 'yellow' },
  ready: { km: 'រួចរាល់', en: 'Ready', color: 'green' },
  completed: { km: 'បានបញ្ចប់', en: 'Completed', color: 'gray' },
  cancelled: { km: 'បានបោះបង់', en: 'Cancelled', color: 'red' }
} as const
