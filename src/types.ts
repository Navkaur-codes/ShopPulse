export type Connector = 'Type-C' | 'Lightning' | 'Micro-USB'

export interface PhoneModel {
  id: string
  brand: string
  name: string
  connector: Connector
}

export type Category =
  | 'Tempered Glass'
  | 'Cover'
  | 'Charger'
  | 'Cable'
  | 'Earbuds'
  | 'Neckband'
  | 'Speaker'
  | 'Memory Card'
  | 'Power Bank'
  | 'Battery'
  | 'Display'

export const CATEGORIES: Category[] = [
  'Tempered Glass', 'Cover', 'Charger', 'Cable', 'Earbuds', 'Neckband',
  'Speaker', 'Memory Card', 'Power Bank', 'Battery', 'Display',
]

/** Which phones a product fits. */
export type Compat =
  | { kind: 'models'; models: string[] }
  | { kind: 'connector'; connector: Connector }
  | { kind: 'universal' }

export interface Product {
  id: string
  name: string
  category: Category
  compat: Compat
  cost: number
  price: number
  qty: number
  lowAt: number
  location: string
}

export type PreOrderStatus = 'advance' | 'bought' | 'delivered' | 'cancelled'

export interface PreOrder {
  id: string
  customer: string
  phone: string
  itemName: string
  category: Category
  modelId?: string
  total: number
  cost: number
  advance: number
  status: PreOrderStatus
  createdAt: string
  expectedDate: string
  deliveredAt?: string
}

export type EntryType = 'sale' | 'repair' | 'advance' | 'expense' | 'purchase'
export type PaymentMode = 'cash' | 'upi'

export interface LineItem {
  productId?: string
  name: string
  category: Category | 'Repair' | 'Expense' | 'Pre-order'
  qty: number
  price: number // per unit selling price (or expense amount)
  cost: number // per unit cost
}

export interface LedgerEntry {
  id: string
  date: string // ISO datetime
  type: EntryType
  items: LineItem[]
  payment: PaymentMode
  note?: string
  preOrderId?: string
  customer?: string
}

export interface DB {
  models: PhoneModel[]
  products: Product[]
  preorders: PreOrder[]
  ledger: LedgerEntry[]
}
