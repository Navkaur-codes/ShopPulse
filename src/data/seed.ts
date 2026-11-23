import type { Category, Connector, DB, LedgerEntry, LineItem, PhoneModel, PreOrder, Product } from '../types'
import { addDays, startOfDay } from '../lib/format'

/** Small deterministic random generator so demo data looks the same every reset. */
function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const MODELS: [string, string, Connector][] = [
  ['Samsung', 'Galaxy A15', 'Type-C'],
  ['Samsung', 'Galaxy A35', 'Type-C'],
  ['Samsung', 'Galaxy M34', 'Type-C'],
  ['Samsung', 'Galaxy S24', 'Type-C'],
  ['Samsung', 'Galaxy F15', 'Type-C'],
  ['Apple', 'iPhone 11', 'Lightning'],
  ['Apple', 'iPhone 13', 'Lightning'],
  ['Apple', 'iPhone 14', 'Lightning'],
  ['Apple', 'iPhone 15', 'Type-C'],
  ['Apple', 'iPhone 16', 'Type-C'],
  ['Redmi', 'Note 12', 'Type-C'],
  ['Redmi', 'Note 13', 'Type-C'],
  ['Redmi', 'Note 13 Pro', 'Type-C'],
  ['Redmi', '13C', 'Type-C'],
  ['Redmi', 'A3', 'Micro-USB'],
  ['Vivo', 'Y28', 'Type-C'],
  ['Vivo', 'T3', 'Type-C'],
  ['Vivo', 'V30', 'Type-C'],
  ['Oppo', 'A79', 'Type-C'],
  ['Oppo', 'Reno 11', 'Type-C'],
  ['Realme', 'Narzo 70', 'Type-C'],
  ['Realme', '12 Pro', 'Type-C'],
  ['Realme', 'C53', 'Type-C'],
  ['OnePlus', 'Nord CE 4', 'Type-C'],
  ['OnePlus', '12R', 'Type-C'],
]

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

export function makeSeed(): DB {
  const r = rng(42)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const between = (a: number, b: number) => Math.round(a + r() * (b - a))
  const round10 = (n: number) => Math.round(n / 10) * 10

  const models: PhoneModel[] = MODELS.map(([brand, name, connector]) => ({
    id: slug(`${brand} ${name}`),
    brand,
    name,
    connector,
  }))
  const label = (m: PhoneModel) => `${m.brand} ${m.name}`

  // Stock quantity: ~12% out of stock, ~15% low, rest healthy.
  const stockQty = (lowAt: number, high: number) => {
    const x = r()
    if (x < 0.12) return 0
    if (x < 0.27) return between(1, lowAt)
    return between(lowAt + 1, high)
  }

  const products: Product[] = []
  let n = 0
  const add = (p: Omit<Product, 'id'>) => products.push({ ...p, id: `p${++n}` })

  models.forEach((m, i) => {
    const premium = ['Apple', 'OnePlus'].includes(m.brand) || /S24|V30|Reno|Pro/.test(m.name)
    add({
      name: `9D Tempered Glass – ${label(m)}`,
      category: 'Tempered Glass',
      compat: { kind: 'models', models: [m.id] },
      cost: premium ? 45 : 25,
      price: premium ? 199 : 149,
      qty: stockQty(4, 30),
      lowAt: 4,
      location: `Glass drawer G${(i % 4) + 1}`,
    })
    if (r() > 0.35)
      add({
        name: `Privacy Glass – ${label(m)}`,
        category: 'Tempered Glass',
        compat: { kind: 'models', models: [m.id] },
        cost: premium ? 90 : 60,
        price: premium ? 349 : 249,
        qty: stockQty(2, 12),
        lowAt: 2,
        location: `Glass drawer G${(i % 4) + 1}`,
      })
    add({
      name: `Silicone Back Cover – ${label(m)}`,
      category: 'Cover',
      compat: { kind: 'models', models: [m.id] },
      cost: premium ? 90 : 55,
      price: premium ? 299 : 199,
      qty: stockQty(3, 18),
      lowAt: 3,
      location: `Cover wall C${(i % 6) + 1}`,
    })
    if (r() > 0.4)
      add({
        name: `Flip Cover (Leather) – ${label(m)}`,
        category: 'Cover',
        compat: { kind: 'models', models: [m.id] },
        cost: premium ? 180 : 120,
        price: premium ? 549 : 399,
        qty: stockQty(2, 8),
        lowAt: 2,
        location: `Cover wall C${(i % 6) + 1}`,
      })
    if (r() > 0.55)
      add({
        name: `Battery – ${label(m)}`,
        category: 'Battery',
        compat: { kind: 'models', models: [m.id] },
        cost: premium ? 900 : 450,
        price: premium ? 1999 : 999,
        qty: stockQty(1, 4),
        lowAt: 1,
        location: 'Repair cabinet R1',
      })
    if (r() > 0.6)
      add({
        name: `Display Combo – ${label(m)}`,
        category: 'Display',
        compat: { kind: 'models', models: [m.id] },
        cost: premium ? 4200 : 1400,
        price: premium ? 6999 : 2499,
        qty: stockQty(1, 3),
        lowAt: 1,
        location: 'Repair cabinet R2',
      })
  })

  // Connector-based items
  const conn: [string, Category, Connector, number, number, number, string][] = [
    ['20W Fast Charger', 'Charger', 'Type-C', 180, 449, 4, 'Rack A / Box 1'],
    ['33W Dart Charger', 'Charger', 'Type-C', 260, 649, 3, 'Rack A / Box 1'],
    ['65W SuperVOOC Charger', 'Charger', 'Type-C', 480, 1199, 2, 'Rack A / Box 2'],
    ['20W PD Adapter (iPhone)', 'Charger', 'Lightning', 220, 599, 3, 'Rack A / Box 3'],
    ['10W Charger Micro-USB', 'Charger', 'Micro-USB', 90, 249, 3, 'Rack A / Box 3'],
    ['Type-C to Type-C Cable 1m', 'Cable', 'Type-C', 60, 199, 6, 'Rack A / Box 4'],
    ['USB to Type-C Cable 1m', 'Cable', 'Type-C', 45, 149, 6, 'Rack A / Box 4'],
    ['Braided Type-C Cable 2m', 'Cable', 'Type-C', 90, 299, 4, 'Rack A / Box 4'],
    ['Lightning Cable 1m', 'Cable', 'Lightning', 80, 299, 5, 'Rack A / Box 5'],
    ['Type-C to Lightning Cable', 'Cable', 'Lightning', 120, 399, 3, 'Rack A / Box 5'],
    ['Micro-USB Cable 1m', 'Cable', 'Micro-USB', 30, 99, 5, 'Rack A / Box 5'],
    ['Type-C Wired Earphones', 'Earbuds', 'Type-C', 120, 349, 3, 'Rack B / Box 2'],
    ['Lightning Wired Earphones', 'Earbuds', 'Lightning', 250, 699, 2, 'Rack B / Box 2'],
  ]
  conn.forEach(([name, category, connector, cost, price, lowAt, location]) =>
    add({ name, category, compat: { kind: 'connector', connector }, cost, price, qty: stockQty(lowAt, lowAt * 6), lowAt, location }),
  )

  // Universal items
  const uni: [string, Category, number, number, number, string][] = [
    ['boAt Airdopes 141', 'Earbuds', 850, 1299, 3, 'Display counter D1'],
    ['Noise Buds VS102', 'Earbuds', 700, 1099, 3, 'Display counter D1'],
    ['boAt Airdopes 91', 'Earbuds', 650, 999, 3, 'Display counter D1'],
    ['Realme Buds T110', 'Earbuds', 900, 1399, 2, 'Display counter D1'],
    ['Basic 3.5mm Earphones', 'Earbuds', 40, 149, 8, 'Rack B / Box 1'],
    ['boAt Rockerz 255 Pro+', 'Neckband', 700, 1199, 3, 'Display counter D2'],
    ['OnePlus Bullets Z2', 'Neckband', 1300, 1799, 2, 'Display counter D2'],
    ['Realme Buds Wireless 3', 'Neckband', 1000, 1499, 2, 'Display counter D2'],
    ['Generic Sports Neckband', 'Neckband', 220, 599, 4, 'Rack B / Box 3'],
    ['boAt Stone 352 Speaker', 'Speaker', 1050, 1499, 2, 'Display counter D3'],
    ['JBL Go 3 Speaker', 'Speaker', 2400, 2999, 1, 'Display counter D3'],
    ['Mini Bluetooth Speaker', 'Speaker', 280, 699, 3, 'Rack B / Box 4'],
    ['Zebronics Party Speaker', 'Speaker', 1600, 2299, 1, 'Display counter D3'],
    ['SanDisk 32GB microSD', 'Memory Card', 220, 399, 4, 'Glass counter top'],
    ['SanDisk 64GB microSD', 'Memory Card', 330, 549, 4, 'Glass counter top'],
    ['SanDisk 128GB microSD', 'Memory Card', 520, 849, 3, 'Glass counter top'],
    ['Samsung EVO 256GB microSD', 'Memory Card', 1300, 1899, 1, 'Glass counter top'],
    ['Pendrive 32GB', 'Memory Card', 210, 399, 3, 'Glass counter top'],
    ['MI 10000mAh Power Bank', 'Power Bank', 900, 1299, 2, 'Rack C / Box 1'],
    ['Ambrane 20000mAh Power Bank', 'Power Bank', 1100, 1599, 2, 'Rack C / Box 1'],
    ['Mini 5000mAh Power Bank', 'Power Bank', 400, 799, 2, 'Rack C / Box 1'],
    ['Universal Car Charger', 'Charger', 150, 399, 2, 'Rack A / Box 2'],
    ['OTG Adapter Type-C', 'Cable', 25, 99, 5, 'Rack A / Box 4'],
    ['Phone Stand (Foldable)', 'Cover', 50, 199, 4, 'Rack C / Box 3'],
    ['Pop Socket Grip', 'Cover', 20, 99, 6, 'Rack C / Box 3'],
  ]
  uni.forEach(([name, category, cost, price, lowAt, location]) =>
    add({ name, category, compat: { kind: 'universal' }, cost, price, qty: stockQty(lowAt, lowAt * 5), lowAt, location }),
  )

  // ---------- Ledger: last 12 months ----------
  const today = startOfDay()
  const ledger: LedgerEntry[] = []
  let e = 0
  const catWeight: Partial<Record<Category, number>> = {
    'Tempered Glass': 10, Cover: 8, Cable: 5, Charger: 4, Earbuds: 3, Neckband: 2,
    'Memory Card': 2, Speaker: 1, 'Power Bank': 1, Battery: 1, Display: 0.5,
  }
  const weighted: Product[] = []
  products.forEach((p) => {
    const w = Math.round((catWeight[p.category] ?? 1) * 2)
    for (let k = 0; k < w; k++) weighted.push(p)
  })
  const at = (d: Date, h: number, m: number) => {
    const isToday = d.getTime() === today.getTime()
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), isToday ? Math.min(h, Math.max(9, nowH)) : h, m).toISOString()
  }
  const customers = ['Gurpreet', 'Aman', 'Simran', 'Rohit', 'Harjot', 'Neha', 'Karan', 'Manpreet', 'Jaspreet', 'Vikram', 'Pooja', 'Arjun', 'Ravneet', 'Sahil', 'Tanya']
  const repairs: [string, number, number][] = [
    ['Screen replacement', 1800, 0.55],
    ['Battery replacement', 900, 0.5],
    ['Charging port repair', 400, 0.3],
    ['Speaker / mic repair', 350, 0.3],
    ['Software flashing', 300, 0.05],
    ['Back glass replacement', 700, 0.45],
    ['Water damage cleaning', 500, 0.15],
  ]

  const DAYS = 365
  const nowH = new Date().getHours()
  for (let back = DAYS; back >= 0; back--) {
    const d = addDays(today, -back)
    const dow = d.getDay()
    const boost = dow === 0 || dow === 6 ? 1.4 : 1
    // gentle growth over time so the trend chart looks healthy
    const growth = 0.75 + ((DAYS - back) / DAYS) * 0.45 + (d.getMonth() === 9 || d.getMonth() === 10 ? 0.15 : 0) // Diwali season bump
    const sales = Math.round(between(5, 12) * boost * growth)
    for (let s = 0; s < sales; s++) {
      const count = r() < 0.25 ? 2 : 1
      const items: LineItem[] = []
      for (let c = 0; c < count; c++) {
        const p = pick(weighted)
        const disc = r() < 0.3 ? round10(p.price * 0.1) : 0
        items.push({ productId: p.id, name: p.name, category: p.category, qty: 1, price: p.price - disc, cost: p.cost })
      }
      ledger.push({
        id: `e${++e}`,
        date: at(d, between(10, 20), between(0, 59)),
        type: 'sale',
        items,
        payment: r() < 0.62 ? 'upi' : 'cash',
        customer: r() < 0.3 ? pick(customers) : undefined,
      })
    }
    const nRep = between(0, 3)
    for (let k = 0; k < nRep; k++) {
      const [name, base, costPct] = pick(repairs)
      const m = pick(models)
      const price = round10(base * (0.8 + r() * 0.8))
      ledger.push({
        id: `e${++e}`,
        date: at(d, between(10, 20), between(0, 59)),
        type: 'repair',
        items: [{ name: `${name} – ${label(m)}`, category: 'Repair', qty: 1, price, cost: round10(price * costPct) }],
        payment: r() < 0.55 ? 'upi' : 'cash',
        customer: pick(customers),
      })
    }
    // Expenses
    const exp = (name: string, amt: number, payment: 'cash' | 'upi' = 'cash') =>
      ledger.push({
        id: `e${++e}`,
        date: at(d, 9, 30),
        type: 'expense',
        items: [{ name, category: 'Expense', qty: 1, price: amt, cost: 0 }],
        payment,
      })
    if (d.getDate() === 1) exp('Shop rent', 12000, 'upi')
    if (d.getDate() === 5) exp('Electricity bill', between(1800, 2600), 'upi')
    if (d.getDate() === 7) exp('Helper salary', 8000, 'cash')
    if (r() < 0.6) exp('Tea & snacks', between(40, 120))
    if (r() < 0.2) exp('Market transport', between(60, 200))
    // Stock purchase from market (doesn't affect profit — cost is counted at sale)
    if (dow === 2 || dow === 5) {
      ledger.push({
        id: `e${++e}`,
        date: at(d, 11, 0),
        type: 'purchase',
        items: [{ name: 'Market stock purchase (glass, covers, cables)', category: 'Expense', qty: 1, price: round10(between(2500, 6500)), cost: 0 }],
        payment: 'cash',
      })
    }
  }

  // ---------- Pre-orders ----------
  const findModel = (id: string) => models.find((m) => m.id === id)!
  const po = (
    customer: string, phone: string, itemName: string, category: Category, modelId: string,
    total: number, cost: number, advance: number, status: PreOrder['status'], createdDaysAgo: number, dueInDays: number,
  ): PreOrder => ({
    id: `po${customer.slice(0, 3).toLowerCase()}${createdDaysAgo}`,
    customer, phone, itemName: `${itemName} – ${label(findModel(modelId))}`, category, modelId,
    total, cost, advance, status,
    createdAt: addDays(today, -createdDaysAgo).toISOString(),
    expectedDate: addDays(today, dueInDays).toISOString(),
    deliveredAt: status === 'delivered' ? addDays(today, -createdDaysAgo + 2).toISOString() : undefined,
  })
  const preorders: PreOrder[] = [
    po('Gurpreet Singh', '9876543210', 'Transparent Armor Cover', 'Cover', 'samsung-galaxy-s24', 449, 160, 100, 'advance', 1, 1),
    po('Neha Sharma', '9815012345', 'Matte Privacy Glass', 'Tempered Glass', 'apple-iphone-16', 399, 110, 100, 'bought', 2, 0),
    po('Rohit Kumar', '9779011122', 'Original Display Combo', 'Display', 'redmi-note-13-pro', 3299, 2100, 1000, 'advance', 0, 2),
    po('Simran Kaur', '9872233445', 'Glitter Back Cover', 'Cover', 'vivo-v30', 299, 110, 50, 'bought', 3, 0),
    po('Aman Gill', '9988776655', 'Battery', 'Battery', 'oneplus-12r', 2299, 1300, 500, 'advance', 1, 3),
    po('Karan Mehta', '9814567890', 'Camera Lens Protector', 'Tempered Glass', 'apple-iphone-15', 249, 70, 50, 'delivered', 6, -3),
    po('Harjot Sandhu', '9855123456', 'Flip Cover (Leather)', 'Cover', 'realme-12-pro', 449, 150, 100, 'delivered', 9, -6),
    po('Pooja Verma', '9878001122', 'Kids Silicone Cover', 'Cover', 'oppo-a79', 249, 90, 50, 'cancelled', 12, -9),
  ]
  // Ledger entries for pre-order advances and deliveries
  preorders.forEach((p) => {
    ledger.push({
      id: `e${++e}`, date: new Date(new Date(p.createdAt).getTime() + 13 * 3600e3).toISOString(),
      type: 'advance', preOrderId: p.id, customer: p.customer, payment: 'upi',
      items: [{ name: `Advance – ${p.itemName}`, category: 'Pre-order', qty: 1, price: p.advance, cost: 0 }],
    })
    if (p.status === 'delivered' && p.deliveredAt)
      ledger.push({
        id: `e${++e}`, date: new Date(new Date(p.deliveredAt).getTime() + 15 * 3600e3).toISOString(),
        type: 'sale', preOrderId: p.id, customer: p.customer, payment: 'cash',
        note: `Pre-order delivered. Advance ₹${p.advance} adjusted, balance ₹${p.total - p.advance} collected.`,
        items: [{ name: p.itemName, category: p.category, qty: 1, price: p.total, cost: p.cost }],
      })
  })

  ledger.sort((a, b) => b.date.localeCompare(a.date))
  return { models, products, preorders, ledger }
}
