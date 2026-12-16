// Shapes that cross the data layer. Money is whole rupees; times are ISO strings set by the server.
// Nothing here carries a cost or minimum price except the owner-only types marked below.

export type Role = 'owner' | 'worker'
export type Pay = 'cash' | 'upi' | 'udhar'
export type PayNow = 'cash' | 'upi'
export type LineKind = 'stock' | 'repair' | 'spot' | 'preorder'

export interface Session {
  userId: string
  name: string
  role: Role
  /** Owner only: this device passed the email code. Owner data stays locked until true. */
  verified: boolean
}

export interface Category { id: string; name: string; hidden: boolean }

export interface PriceCode { code: string; label: string; price: number; qty: number | null }

export interface Item {
  id: string
  name: string
  categoryId: string
  fits: string[]
  location: string
  qty: number
  lowAt: number
  /** Suggested selling price. */
  price: number
  /** Empty for a simple item; one per quality for a coded item. */
  codes: PriceCode[]
}

export interface RepairCode { code: string; name: string }

export interface Settings { shopName: string; supplierPhone: string; defaultLowAt: number; pinSeconds: 5 | 10 | 30 }

export type TemplateKey = 'order_ready' | 'udhar_reminder' | 'offer' | 'reorder'
export interface Template { key: TemplateKey; name: string; body: string }

export interface Customer {
  id: string
  name: string
  phone: string
  offersOk: boolean
  createdAt: string
  /** Open udhar balance. */
  udhar: number
}

export interface SaleLine { kind: LineKind; itemId: string | null; code: string | null; name: string; qty: number; price: number }

export interface Sale {
  id: string
  ts: string
  workerId: string
  workerName: string
  customerId: string | null
  customerName: string | null
  pay: Pay
  /** Part paid earlier as a pre-order advance; `pay` covers the rest. */
  advance: number
  lines: SaleLine[]
}

export interface PriceEdit { old: number; new: number; reason: string; by: string; ts: string }

export type PreorderStatus = 'advance' | 'bought' | 'delivered'
export interface Preorder {
  id: string
  customerId: string
  customerName: string
  customerPhone: string
  item: string
  model: string
  total: number
  advance: number
  status: PreorderStatus
  createdAt: string
  due: string
  by: string
  edits: PriceEdit[]
}

export interface UdharPayment { id: string; amount: number; method: PayNow; by: string; ts: string }
export interface Udhar {
  id: string
  customerId: string
  customerName: string
  customerPhone: string
  /** Current amount owed in total (after edits); balance = amount − payments. */
  amount: number
  original: number
  note: string
  by: string
  createdAt: string
  payments: UdharPayment[]
  edits: PriceEdit[]
}

export interface Reorder { id: string; itemId: string | null; text: string; qty: number; by: string; ts: string }

export interface Expense { id: string; ts: string; label: string; amount: number; by: string }

export interface MyDay { sales: Sale[]; expenses: Expense[] }

// ---------- Owner only (verified session) ----------

export interface OwnerLine extends SaleLine { cost: number; min: number }
export interface OwnerSale extends Omit<Sale, 'lines'> { lines: OwnerLine[] }

export interface PeriodData {
  sales: OwnerSale[]
  expenses: Expense[]
  udharPayments: { ts: string; amount: number; customerName: string; by: string }[]
  advances: { ts: string; amount: number; item: string; customerName: string }[]
}

export interface OwnerCustomer extends Customer {
  spent: number
  lastVisit: string | null
  categoryIds: string[]
  openPreorder: boolean
}

export interface CustomerList { id: string; name: string; memberIds: string[] }

export interface Worker { id: string; name: string; username: string; active: boolean; since: string }

export type AuditKind = 'login' | 'cost' | 'pin' | 'edit' | 'stock' | 'device' | 'worker'
export interface AuditEntry { id: string; ts: string; who: string; what: string; kind: AuditKind; bad: boolean }

export interface Device { id: string; who: string; name: string; lastSeen: string; current: boolean }

export type CostTarget = { kind: 'item'; id: string } | { kind: 'repair'; code: string }
export interface CostRow { code: string | null; cost: number; min: number | null }
