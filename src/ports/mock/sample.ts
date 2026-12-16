// Deterministic sample shop for VITE_DATA_MODE=mock only. Relative to "now" so today always has activity.
// This is the mock *server's* data: it holds costs, which the mock ports hand out only the way the real database would.
import type { AuditEntry, Category, CustomerList, Device, LineKind, Pay, PayNow, PriceEdit, Role, Settings, Template } from '../../contracts'
import { addDays } from '../../lib/format'

export interface DbCode { code: string; label: string; price: number; qty: number | null; cost: number; min: number }
export interface DbItem { id: string; name: string; categoryId: string; fits: string[]; location: string; qty: number; lowAt: number; price: number; cost: number; min: number; codes: DbCode[] }
export interface DbRepair { code: string; name: string; cost: number; deleted: boolean }
export interface DbUser { id: string; name: string; username: string; role: Role; active: boolean; since: string }
export interface DbCustomer { id: string; name: string; phone: string; offersOk: boolean; createdAt: string }
export interface DbLine { kind: LineKind; itemId: string | null; code: string | null; name: string; qty: number; price: number; cost: number; min: number }
export interface DbSale { id: string; ts: string; workerId: string; customerId: string | null; pay: Pay; advance: number; lines: DbLine[]; voidedAt: string | null }
export interface DbPreorder {
  id: string; customerId: string; item: string; model: string; total: number; advance: number; cost: number | null
  status: 'advance' | 'bought' | 'delivered'; createdAt: string; due: string; byId: string; edits: PriceEdit[]; deletedAt: string | null; saleId: string | null
  boughtById: string | null; boughtAt: string | null
}
export interface DbUdhar {
  id: string; customerId: string; amount: number; original: number; note: string; byId: string; createdAt: string
  payments: { id: string; amount: number; method: PayNow; byId: string; ts: string }[]; edits: PriceEdit[]; saleId: string | null
}
export interface DbReorder { id: string; itemId: string | null; text: string; qty: number; byId: string; ts: string; status: 'pending' | 'done' | 'deleted' }
export interface DbExpense { id: string; ts: string; label: string; amount: number; byId: string }
/** A restock; `oldCost` is the cost it replaced (null = cost unchanged). */
export interface DbPurchase { id: string; itemId: string; code: string | null; qty: number; oldCost: number | null; byId: string; ts: string; undone: boolean }

export interface Db {
  users: DbUser[]; categories: Category[]; phoneModels: string[]; items: DbItem[]; repairs: DbRepair[]
  customers: DbCustomer[]; sales: DbSale[]; preorders: DbPreorder[]; udhar: DbUdhar[]; reorders: DbReorder[]
  expenses: DbExpense[]; purchases: DbPurchase[]; lists: CustomerList[]; audit: AuditEntry[]; devices: (Device & { userId: string })[]
  templates: Template[]; settings: Settings; pin: string
}

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const MODELS = [
  'Redmi Note 13', 'Redmi Note 12', 'Redmi 13C', 'iPhone 15', 'iPhone 14', 'iPhone 13', 'iPhone 12',
  'Samsung A15', 'Samsung A25', 'Samsung A35', 'Samsung A55', 'Samsung M14', 'Samsung S23',
  'Vivo Y28', 'Vivo V29', 'Oppo A78', 'Oppo Reno 11', 'Realme 12', 'Realme Narzo 70', 'OnePlus Nord CE4',
  'OnePlus 12', 'Poco X6', 'Moto G54', 'iQOO Z9', 'Nothing Phone 2a',
]

const CATEGORIES: Category[] = [
  ['glass', 'Glass'], ['covers', 'Covers'], ['cables', 'Cables'], ['chargers', 'Chargers'],
  ['audio', 'Audio'], ['memory', 'Memory'], ['power', 'Power banks'], ['repair', 'Repair parts'],
].map(([id, name]) => ({ id, name, hidden: false }))

const REPAIRS: [string, string, number][] = [
  ['F1', 'Folder change · Note 13 (copy)', 950], ['F2', 'Folder change · Note 13 (original)', 1600],
  ['F3', 'Folder change · iPhone 13 (copy)', 2700], ['F4', 'Folder change · Samsung A15 (copy)', 1050],
  ['B1', 'Battery change · Note 12', 480], ['B2', 'Battery change · iPhone 12', 1150], ['C1', 'Charging port repair', 120],
  ['G1', 'Back glass change', 300], ['K1', 'Speaker / mic repair', 150], ['S1', 'Software / flashing', 50], ['W1', 'Water damage cleaning', 80],
]
const SPOT_ITEMS = ['Pixel 8a cover', 'Nokia keypad battery', 'Selfie stick', 'Ring holder', 'Car mobile stand', 'Jio phone charger']
const CUSTOMER_NAMES = [
  'Rahul Sharma', 'Priya Verma', 'Gurpreet Singh', 'Amit Kumar', 'Neha Gupta', 'Harjit Kaur', 'Vikas Yadav', 'Simran Kaur',
  'Rohit Mehta', 'Pooja Rani', 'Manpreet Gill', 'Sandeep Joshi', 'Anjali Arora', 'Deepak Chauhan', 'Kiran Bala', 'Arjun Malhotra',
  'Sukhwinder Singh', 'Ritu Bansal', 'Karan Sethi', 'Meena Devi', 'Jaspreet Dhillon', 'Nitin Saini', 'Sonia Kapoor', 'Ravinder Pal',
  'Tarun Khanna', 'Payal Jain', 'Inderjit Sandhu', 'Mohit Bhatia', 'Komal Thakur', 'Balwinder Brar',
]
const short = (m: string) => m.replace('Samsung ', '').replace('Realme Narzo', 'Narzo')

export function generate(now = new Date()): Db {
  const r = rng(20261113)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1))
  const round = (n: number, to = 10) => Math.round(n / to) * to

  // ---- items ----
  const items: DbItem[] = []
  const add = (name: string, categoryId: string, fits: string[], location: string, cost: number, price: number, codes: DbCode[] = []) => {
    const it: DbItem = { id: `i${items.length + 1}`, name, categoryId, fits, location, qty: int(4, 25), lowAt: 3, price, cost, min: round(cost * 1.45), codes }
    if (codes.length) { it.qty = codes.reduce((s, c) => s + (c.qty ?? 0), 0); it.cost = 0; it.min = 0 }
    items.push(it)
  }
  MODELS.slice(0, 18).forEach((m, i) => add(`${short(m)} 9D glass`, 'glass', [m], `Rack G${1 + (i % 6)}`, 25, 149))
  MODELS.filter((_, i) => i % 4 === 0).forEach((m, i) => add(`${short(m)} privacy glass`, 'glass', [m], `Rack G${7 + (i % 2)}`, 60, 299))
  ;['iPhone 15', 'iPhone 14', 'iPhone 13', 'Samsung S23', 'OnePlus 12', 'Samsung A55'].forEach((m) => add(`${short(m)} camera lens guard`, 'glass', [m], 'Box L1', 40, 199))
  MODELS.slice(0, 10).forEach((m, i) => add(`${short(m)} silicone cover`, 'covers', [m], `Box C${1 + i}`, 70, 249))
  ;['Redmi Note 13', 'Samsung A15', 'Vivo Y28', 'Oppo A78', 'Realme 12'].forEach((m, i) => add(`${short(m)} flip cover`, 'covers', [m], `Box F${1 + i}`, 120, 399))
  ;['iPhone 15', 'iPhone 13', 'Samsung S23', 'Poco X6', 'OnePlus Nord CE4'].forEach((m, i) => add(`${short(m)} armor cover`, 'covers', [m], `Box A${1 + i}`, 110, 349))
  ;['iPhone 14', 'Samsung A25', 'Vivo V29'].forEach((m, i) => add(`${short(m)} glitter cover`, 'covers', [m], `Box C${11 + i}`, 90, 299))
  ;['iPhone 15', 'iPhone 12', 'Redmi 13C', 'Moto G54'].forEach((m, i) => add(`${short(m)} transparent cover`, 'covers', [m], `Box T${1 + i}`, 35, 149))
  const typeC = ['All Type-C'], old = ['Old Android'], iph = ['iPhone 14', 'iPhone 13', 'iPhone 12']
  ;([
    ['Type-C to Type-C 1m (60W)', 'cables', typeC, 'Drawer 1', 55, 249], ['Type-C to Type-C 2m braided', 'cables', typeC, 'Drawer 1', 90, 349],
    ['USB to Type-C 1m', 'cables', typeC, 'Drawer 1', 45, 199], ['USB to Type-C 3A fast', 'cables', typeC, 'Drawer 1', 70, 249],
    ['Lightning cable 1m', 'cables', iph, 'Drawer 2', 80, 349], ['Type-C to Lightning (PD)', 'cables', iph, 'Drawer 2', 120, 449],
    ['Micro-USB cable 1m', 'cables', old, 'Drawer 2', 30, 129], ['Micro-USB cable 2m', 'cables', old, 'Drawer 2', 45, 169],
    ['AUX 3.5mm cable', 'cables', ['All'], 'Drawer 3', 30, 129], ['AUX spring cable', 'cables', ['All'], 'Drawer 3', 40, 149],
    ['OTG Type-C adapter', 'cables', typeC, 'Drawer 3', 25, 99], ['OTG Micro-USB adapter', 'cables', old, 'Drawer 3', 20, 79],
    ['20W PD adapter', 'chargers', ['iPhone 15', 'iPhone 14', 'iPhone 13'], 'Rack H1', 260, 699], ['33W fast charger Type-C', 'chargers', typeC, 'Rack H1', 220, 549],
    ['65W GaN charger', 'chargers', typeC, 'Rack H1', 520, 1199], ['18W charger Micro-USB', 'chargers', old, 'Rack H2', 120, 299],
    ['Dual USB car charger', 'chargers', ['All'], 'Rack H2', 110, 299], ['PD car charger 38W', 'chargers', ['All'], 'Rack H2', 210, 549],
    ['15W wireless pad', 'chargers', ['iPhone 15', 'Samsung S23'], 'Rack H3', 340, 899],
    ['Wired earphones 3.5mm', 'audio', ['All'], 'Rack E1', 60, 199], ['Type-C earphones', 'audio', typeC, 'Rack E1', 110, 349],
    ['Boat neckband 255', 'audio', ['All'], 'Rack E2', 650, 1199], ['Generic neckband', 'audio', ['All'], 'Rack E2', 280, 699],
    ['TWS earbuds basic', 'audio', ['All'], 'Rack E3', 420, 999], ['TWS earbuds ANC', 'audio', ['All'], 'Rack E3', 980, 1999],
    ['Mini Bluetooth speaker', 'audio', ['All'], 'Rack E4', 380, 899], ['Party speaker 20W', 'audio', ['All'], 'Rack E4', 1100, 2299],
    ['Earphones for iPhone (Lightning)', 'audio', ['iPhone 14', 'iPhone 13'], 'Rack E1', 260, 699],
    ['32 GB memory card', 'memory', ['All'], 'Counter box', 210, 399], ['64 GB memory card', 'memory', ['All'], 'Counter box', 330, 599],
    ['128 GB memory card', 'memory', ['All'], 'Counter box', 620, 999], ['32 GB pendrive', 'memory', ['All'], 'Counter box', 220, 449],
    ['64 GB OTG pendrive', 'memory', ['All'], 'Counter box', 420, 799],
    ['Power bank 10000 slim', 'power', ['All'], 'Rack P1', 520, 1099], ['Power bank 10000 PD', 'power', ['All'], 'Rack P1', 680, 1399],
    ['Power bank 20000', 'power', ['All'], 'Rack P2', 900, 1799], ['Power bank 20000 PD 22W', 'power', ['All'], 'Rack P2', 1150, 2199],
  ] as [string, string, string[], string, number, number][]).forEach((a) => add(...a))

  // Repair parts sold by quality code (each item its own letter; A/B/C = quality).
  const code = (c: string, label: string, cost: number, min: number, qty: number): DbCode => ({ code: c, label, cost, min, price: round(min * 1.15), qty })
  ;['Redmi Note 13', 'iPhone 13', 'Redmi Note 12', 'Samsung A15', 'Vivo Y28', 'Oppo A78', 'Realme 12', 'Samsung M14'].forEach((m, i) => {
    const L = 'OIRSVPMN'[i], base = m.startsWith('iPhone') ? 2600 : 900 + i * 60
    const q = (s: string, label: string, mult: number) => code(L + s, `Folder – ${label}`, round(base * mult), round(base * mult * 1.25, 50), int(0, 4))
    add(`${short(m)} folder (display)`, 'repair', [m], `Repair drawer ${1 + (i % 3)}`, 0, round(base * 1.6, 50), [q('A', 'Quality A', 1), q('B', 'Quality B', 1.15), q('C', 'Original', 1.6)])
  })
  ;['Redmi Note 12', 'iPhone 12', 'Samsung A15', 'Vivo Y28', 'Redmi 13C', 'iPhone 13'].forEach((m, i) => {
    const L = 'BKWXYZ'[i], base = m.startsWith('iPhone') ? 1100 : 450
    if (i < 3) add(`${short(m)} battery`, 'repair', [m], 'Repair drawer 4', 0, round(base * 1.8, 50), [
      code(L + 'A', 'Battery – Copy', base, round(base * 1.4, 50), int(1, 5)), code(L + 'B', 'Battery – Original', round(base * 1.5), round(base * 2, 50), int(0, 3)),
    ])
    else add(`${short(m)} battery`, 'repair', [m], 'Repair drawer 4', base, round(base * 1.8, 50))
  })
  ;['Redmi Note 12', 'Samsung A15', 'Vivo Y28', 'Realme 12'].forEach((m) => add(`${short(m)} charging port`, 'repair', [m], 'Repair drawer 5', 90, 349))
  ;['iPhone 13', 'Samsung A35', 'Redmi Note 13'].forEach((m) => add(`${short(m)} back panel`, 'repair', [m], 'Repair drawer 5', 250, 699))
  items.forEach((it, i) => {
    if (it.codes.length) return
    if (i % 11 === 3) it.qty = 0
    else if (i % 7 === 2) it.qty = int(1, 3)
  })

  // ---- people ----
  const users: DbUser[] = [
    { id: 'u-owner', name: 'Owner', username: 'owner', role: 'owner', active: true, since: addDays(now, -500).toISOString() },
    { id: 'u-aman', name: 'Aman', username: 'aman', role: 'worker', active: true, since: addDays(now, -400).toISOString() },
    { id: 'u-ravi', name: 'Ravi', username: 'ravi', role: 'worker', active: true, since: addDays(now, -150).toISOString() },
  ]
  const workerIds = ['u-aman', 'u-ravi']
  const customers: DbCustomer[] = CUSTOMER_NAMES.map((name, i) => ({
    id: `c${i + 1}`, name, phone: `9${String(800000000 + Math.floor(r() * 199999999)).padStart(9, '0')}`,
    offersOk: r() < 0.6, createdAt: addDays(now, -int(5, 200)).toISOString(),
  }))

  // ---- bills over 90 days ----
  const sales: DbSale[] = []
  const sellable = items.filter((i) => i.categoryId !== 'repair'), parts = items.filter((i) => i.categoryId === 'repair')
  const stockLine = (it: DbItem): DbLine => {
    const c = it.codes.length ? pick(it.codes) : null
    const cost = c?.cost ?? it.cost, min = c?.min ?? it.min
    let price = round((c?.price ?? it.price) * (0.85 + r() * 0.25))
    if (r() < 0.05) price = round(min * 0.92) // occasionally below minimum
    return { kind: 'stock', itemId: it.id, code: c?.code ?? null, name: it.name, qty: it.categoryId === 'repair' ? 1 : r() < 0.12 ? 2 : 1, price, cost, min }
  }
  const repairLine = (): DbLine => {
    const [rc, name, cost] = pick(REPAIRS)
    return { kind: 'repair', itemId: null, code: rc, name, qty: 1, price: round(cost + Math.max(250, cost * (0.4 + r() * 0.5)), 50), cost, min: 0 }
  }
  const spotLine = (): DbLine => {
    const cost = int(4, 30) * 10
    return { kind: 'spot', itemId: null, code: null, name: pick(SPOT_ITEMS), qty: 1, price: round(cost * (1.5 + r() * 0.6)), cost, min: 0 }
  }
  const mkSale = (ts: Date, force?: DbItem): DbSale => {
    const k = r()
    const lines = [force ? stockLine(force) : k < 0.14 ? repairLine() : k < 0.18 ? spotLine() : k < 0.26 ? stockLine(pick(parts)) : stockLine(pick(sellable))]
    if (!force && r() < 0.22) lines.push(stockLine(pick(sellable)))
    const p = r()
    const pay: Pay = p < 0.55 ? 'upi' : p < 0.92 ? 'cash' : 'udhar'
    const customerId = pay === 'udhar' || r() < 0.55 ? pick(customers).id : null
    return { id: `s${sales.length + 1}`, ts: ts.toISOString(), workerId: pick(workerIds), customerId, pay, advance: 0, lines, voidedAt: null }
  }
  const startToday = new Date(now); startToday.setHours(0, 0, 0, 0)
  for (let d = 90; d >= 1; d--) {
    const day = addDays(startToday, -d), wk = day.getDay()
    if (wk === 2 && r() < 0.5) continue // some Tuesdays closed
    const count = int(9, 17) + (wk === 0 || wk === 6 ? 5 : 0)
    Array.from({ length: count }, () => 10 * 60 + int(0, 10 * 60 + 30)).sort((a, b) => a - b)
      .forEach((m) => { const t = new Date(day); t.setMinutes(m); sales.push(mkSale(t)) })
  }
  // Today: spread over shop hours up to now; three bills sell out an item.
  const outToday = sellable.filter((i) => i.qty === 0).slice(0, 3)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const endMin = nowMin > 11 * 60 ? Math.min(nowMin - 5, 21 * 60) : 17 * 60
  for (let k = 14; k >= 1; k--) {
    const t = new Date(startToday)
    t.setMinutes(Math.round(10 * 60 + ((endMin - 10 * 60) * (14 - k)) / 13))
    if (t > now) t.setTime(now.getTime() - k * 60000)
    sales.push(mkSale(t, k === 11 ? outToday[0] : k === 7 ? outToday[1] : k === 3 ? outToday[2] : undefined))
  }

  // ---- expenses ----
  const expenses: DbExpense[] = []
  for (let d = 90; d >= 0; d--) {
    const day = addDays(startToday, -d); day.setHours(12)
    if (day > now) day.setTime(now.getTime() - 60000)
    const e = (label: string, amount: number, byId: string) => expenses.push({ id: `e${expenses.length + 1}`, ts: day.toISOString(), label, amount, byId })
    if (day.getDate() === 1) e('Shop rent', 15000, 'u-owner')
    if (day.getDate() === 5) e('Electricity bill', int(1800, 2600), 'u-owner')
    if (r() < 0.6) e(pick(['Tea & snacks', 'Courier', 'Packing bags', 'Auto fare', 'Cleaning']), int(3, 25) * 10, pick([...workerIds, 'u-owner']))
  }

  // ---- pre-orders, udhar, reorders ----
  const iso = (d: number, h: number, m = 0) => { const t = addDays(startToday, d); t.setHours(h, m); return (t > now ? new Date(now.getTime() - (h * 60 + m) * 1000) : t).toISOString() }
  const pre = (i: number, item: string, model: string, total: number, advance: number, status: DbPreorder['status'], daysAgo: number, cost: number | null = null): DbPreorder => ({
    id: `p${i}`, customerId: customers[i * 3].id, item, model, total, advance, cost, status, deletedAt: null, saleId: null,
    boughtById: status === 'advance' ? null : workerIds[i % 2], boughtAt: status === 'advance' ? null : addDays(now, 1 - daysAgo).toISOString(),
    createdAt: addDays(now, -daysAgo).toISOString(), due: addDays(now, 3 - daysAgo).toISOString(), byId: workerIds[i % 2], edits: [],
  })
  const preorders = [
    pre(1, 'Folder – Original', 'Samsung A55', 4200, 1000, 'advance', 1),
    pre(2, 'Armor cover', 'Pixel 8a', 449, 100, 'advance', 0),
    pre(3, 'Battery – Original', 'iPhone 11', 2200, 500, 'bought', 2, 1450),
    pre(4, 'Back panel (blue)', 'OnePlus 11R', 1500, 500, 'bought', 4, 900),
    pre(5, 'TWS earbuds ANC', 'Any', 1999, 500, 'bought', 3, 1100),
    pre(6, 'Flip cover', 'Vivo T3', 399, 399, 'delivered', 6, 160),
  ]
  preorders[0].edits.push({ old: 4400, new: 4200, reason: 'Bargain', by: 'Ravi', ts: iso(-1, 13, 20) })
  const p6 = preorders[5]
  p6.saleId = `s${sales.length + 1}`
  sales.push({ id: p6.saleId, ts: iso(-4, 15, 10), workerId: p6.byId, customerId: p6.customerId, pay: 'cash', advance: p6.advance, voidedAt: null,
    lines: [{ kind: 'preorder', itemId: null, code: null, name: `${p6.item} (${p6.model})`, qty: 1, price: p6.total, cost: p6.cost!, min: 0 }] })

  const ud = (i: number, cust: number, amount: number, daysAgo: number, note: string, paid: number[] = []): DbUdhar => ({
    id: `ud${i}`, customerId: customers[cust].id, amount, original: amount, createdAt: addDays(now, -daysAgo).toISOString(), byId: workerIds[i % 2], note, saleId: null,
    payments: paid.map((amt, k) => ({ id: `py${i}-${k}`, amount: amt, method: 'cash', ts: addDays(now, -daysAgo + k + 1).toISOString(), byId: 'u-aman' })), edits: [],
  })
  const udhar = [
    ud(1, 1, 5000, 9, 'Redmi Note 12 folder + glass', [1000]), ud(2, 4, 1200, 3, 'Neckband'), ud(3, 7, 650, 15, 'Cover + glass', [200]),
    ud(4, 10, 2400, 22, 'Power bank 20000 PD'), ud(5, 13, 400, 1, 'Type-C cable + OTG'),
  ]
  udhar[0].edits.push({ old: 4200, new: 4000, reason: 'Bargain', by: 'Aman', ts: iso(-1, 17, 15) })
  udhar[0].original = 5200

  const low = items.find((i) => i.qty > 0 && i.qty <= 3)
  const reorders: DbReorder[] = [
    { id: 'r1', itemId: outToday[0]?.id ?? null, text: outToday[0]?.name ?? 'Cable', qty: 10, byId: 'u-aman', ts: iso(0, 10, 30), status: 'pending' },
    { id: 'r2', itemId: null, text: 'Pixel 8a armor covers', qty: 5, byId: 'u-ravi', ts: iso(-1, 16), status: 'pending' },
    { id: 'r3', itemId: low?.id ?? null, text: low?.name ?? 'Glass', qty: 20, byId: 'u-aman', ts: iso(-1, 18), status: 'pending' },
  ]

  const audit: AuditEntry[] = [
    ['a1', iso(0, 9, 52), 'Aman', 'Logged in · Redmi Note 12 (Chrome)', 'login'],
    ['a2', iso(0, 10, 4), 'Ravi', 'Logged in · Samsung A15 (Chrome)', 'login'],
    ['a3', iso(0, 11, 18), 'Owner', 'Revealed cost · Note 13 folder (display)', 'cost'],
    ['a4', iso(-1, 18, 40), 'Owner', 'Wrong cost PIN (1 of 5)', 'pin', true],
    ['a5', iso(-1, 17, 15), 'Aman', 'Edited udhar · Priya Verma ₹4,200 → ₹4,000 · Bargain', 'edit'],
    ['a6', iso(-2, 12, 5), 'Owner', 'Restocked 20W PD adapter +10', 'stock'],
    ['a7', iso(-3, 20, 11), 'Owner', 'Logged out device · Old Lenovo tablet', 'device'],
    ['a8', iso(-5, 9, 30), 'Owner', 'Logged in with email code · new device (iPhone 13)', 'login'],
  ].map(([id, ts, who, what, kind, bad]) => ({ id, ts, who, what, kind, bad: !!bad }) as AuditEntry)

  return {
    users, categories: CATEGORIES, phoneModels: MODELS, items, repairs: REPAIRS.map(([c, name, cost]) => ({ code: c, name, cost, deleted: false })),
    customers, sales, preorders, udhar, reorders, expenses,
    purchases: [],
    lists: [{ id: 'l1', name: 'Cover buyers', memberIds: customers.slice(0, 6).map((c) => c.id) }],
    audit,
    devices: [
      { id: 'd1', userId: 'u-owner', who: 'Owner', name: 'iPhone 13 · Safari', lastSeen: now.toISOString(), current: true },
      { id: 'd2', userId: 'u-owner', who: 'Owner', name: 'Windows PC · Chrome', lastSeen: iso(-1, 21, 2), current: false },
      { id: 'd3', userId: 'u-aman', who: 'Aman', name: 'Redmi Note 12 · Chrome', lastSeen: iso(0, 9, 52), current: false },
      { id: 'd4', userId: 'u-ravi', who: 'Ravi', name: 'Samsung A15 · Chrome', lastSeen: iso(0, 10, 4), current: false },
    ],
    templates: [
      { key: 'order_ready', name: 'Order ready', body: 'Hi {name}, your {item} is ready at {shop}. Balance ₹{balance}. Please collect it between 10 am and 9 pm.' },
      { key: 'udhar_reminder', name: 'Udhar reminder', body: 'Hi {name}, a gentle reminder from {shop}: ₹{balance} is pending. You can pay by UPI or cash. Thank you!' },
      { key: 'offer', name: 'Offer', body: 'Hi {name}! {shop} offer this week: 20% off on all covers and glass. Reply STOP to opt out.' },
      { key: 'reorder', name: 'Reorder list', body: 'Order from {shop}:\n{items}' },
    ],
    settings: { shopName: 'Mobile Point', supplierPhone: '9876501234', defaultLowAt: 3, pinSeconds: 10 },
    pin: '1234',
  }
}
