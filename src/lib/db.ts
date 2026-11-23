/**
 * Data layer. In the prototype everything lives in the browser's localStorage.
 * For the final product only this file needs to change (e.g. to talk to a database).
 */
import { useSyncExternalStore } from 'react'
import type { DB, LedgerEntry, PaymentMode, PhoneModel, PreOrder, PreOrderStatus, Product } from '../types'
import { makeSeed } from '../data/seed'
import { uid } from './format'

const KEY = 'mobile-shop-manager:v2'

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as DB
  } catch {
    /* ignore and reseed */
  }
  const seed = makeSeed()
  save(seed)
  return seed
}

function save(db: DB) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    /* storage full / blocked: keep working in memory */
  }
}

let state: DB = load()
const listeners = new Set<() => void>()

function set(next: DB) {
  state = next
  save(state)
  listeners.forEach((l) => l())
}

export function useDB(): DB {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export const getDB = () => state

// ---------- Products ----------
export function saveProduct(p: Product) {
  const exists = state.products.some((x) => x.id === p.id)
  set({ ...state, products: exists ? state.products.map((x) => (x.id === p.id ? p : x)) : [p, ...state.products] })
}

export function deleteProduct(id: string) {
  set({ ...state, products: state.products.filter((p) => p.id !== id) })
}

export function adjustQty(id: string, delta: number) {
  set({ ...state, products: state.products.map((p) => (p.id === id ? { ...p, qty: Math.max(0, p.qty + delta) } : p)) })
}

/** Add stock bought from the market and record the purchase in the ledger. */
export function restock(id: string, qty: number, unitCost: number, payment: PaymentMode) {
  const p = state.products.find((x) => x.id === id)
  if (!p || qty <= 0) return
  const entry: LedgerEntry = {
    id: uid('e'),
    date: new Date().toISOString(),
    type: 'purchase',
    payment,
    items: [{ productId: id, name: `Restock – ${p.name}`, category: 'Expense', qty, price: unitCost, cost: 0 }],
  }
  set({
    ...state,
    products: state.products.map((x) => (x.id === id ? { ...x, qty: x.qty + qty, cost: unitCost } : x)),
    ledger: [entry, ...state.ledger],
  })
}

// ---------- Ledger ----------
export function addEntry(entry: Omit<LedgerEntry, 'id'>) {
  const full: LedgerEntry = { ...entry, id: uid('e') }
  let products = state.products
  if (entry.type === 'sale') {
    products = products.map((p) => {
      const sold = entry.items.filter((i) => i.productId === p.id).reduce((s, i) => s + i.qty, 0)
      return sold ? { ...p, qty: Math.max(0, p.qty - sold) } : p
    })
  }
  set({ ...state, products, ledger: [full, ...state.ledger].sort((a, b) => b.date.localeCompare(a.date)) })
}

export function deleteEntry(id: string) {
  set({ ...state, ledger: state.ledger.filter((e) => e.id !== id) })
}

// ---------- Pre-orders ----------
export function addPreOrder(p: Omit<PreOrder, 'id' | 'createdAt' | 'status'>, payment: PaymentMode) {
  const order: PreOrder = { ...p, id: uid('po'), createdAt: new Date().toISOString(), status: 'advance' }
  const entry: LedgerEntry = {
    id: uid('e'),
    date: order.createdAt,
    type: 'advance',
    preOrderId: order.id,
    customer: order.customer,
    payment,
    items: [{ name: `Advance – ${order.itemName}`, category: 'Pre-order', qty: 1, price: order.advance, cost: 0 }],
  }
  set({ ...state, preorders: [order, ...state.preorders], ledger: [entry, ...state.ledger] })
}

export function setPreOrderStatus(id: string, status: PreOrderStatus, payment: PaymentMode = 'cash', refund = false) {
  const order = state.preorders.find((p) => p.id === id)
  if (!order) return
  const now = new Date().toISOString()
  const preorders = state.preorders.map((p) =>
    p.id === id ? { ...p, status, deliveredAt: status === 'delivered' ? now : p.deliveredAt } : p,
  )
  const ledger = [...state.ledger]
  if (status === 'delivered') {
    ledger.unshift({
      id: uid('e'),
      date: now,
      type: 'sale',
      preOrderId: id,
      customer: order.customer,
      payment,
      note: `Pre-order delivered. Advance ₹${order.advance} adjusted, balance ₹${order.total - order.advance} collected.`,
      items: [{ name: order.itemName, category: order.category, qty: 1, price: order.total, cost: order.cost }],
    })
  }
  if (status === 'cancelled' && refund) {
    ledger.unshift({
      id: uid('e'),
      date: now,
      type: 'expense',
      preOrderId: id,
      customer: order.customer,
      payment,
      items: [{ name: `Advance refunded – ${order.itemName}`, category: 'Expense', qty: 1, price: order.advance, cost: 0 }],
    })
  }
  set({ ...state, preorders, ledger })
}

export function resetDemo() {
  set(makeSeed())
}

// ---------- Helpers ----------
export function fitsModel(p: Product, m: PhoneModel) {
  if (p.compat.kind === 'universal') return true
  if (p.compat.kind === 'connector') return p.compat.connector === m.connector
  return p.compat.models.includes(m.id)
}

export function stockStatus(p: Product): 'out' | 'low' | 'ok' {
  if (p.qty <= 0) return 'out'
  if (p.qty <= p.lowAt) return 'low'
  return 'ok'
}

export function compatLabel(p: Product, models: PhoneModel[]) {
  if (p.compat.kind === 'universal') return 'All phones'
  if (p.compat.kind === 'connector') return `${p.compat.connector} phones`
  const ids = p.compat.models
  return ids.map((id) => {
    const m = models.find((x) => x.id === id)
    return m ? `${m.brand} ${m.name}` : id
  }).join(', ')
}

/** Money totals for one ledger entry. */
export function entryTotals(e: LedgerEntry) {
  const amount = e.items.reduce((s, i) => s + i.price * i.qty, 0)
  const cost = e.items.reduce((s, i) => s + i.cost * i.qty, 0)
  const isIncome = e.type === 'sale' || e.type === 'repair'
  return {
    amount,
    revenue: isIncome ? amount : 0,
    cost: isIncome ? cost : 0,
    profit: isIncome ? amount - cost : 0,
    expense: e.type === 'expense' ? amount : 0,
    purchase: e.type === 'purchase' ? amount : 0,
    advance: e.type === 'advance' ? amount : 0,
  }
}

export function summarize(entries: LedgerEntry[]) {
  const t = { revenue: 0, cost: 0, profit: 0, expense: 0, purchase: 0, advance: 0, count: 0, cash: 0, upi: 0 }
  for (const e of entries) {
    const x = entryTotals(e)
    t.revenue += x.revenue
    t.cost += x.cost
    t.profit += x.profit
    t.expense += x.expense
    t.purchase += x.purchase
    t.advance += x.advance
    if (x.revenue) {
      t.count++
      t[e.payment] += x.revenue
    }
  }
  return { ...t, net: t.profit - t.expense }
}
