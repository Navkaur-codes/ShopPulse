import type {
  AuditEntry, Category, CostRow, CostTarget, Customer, CustomerList, Device, Item, MyDay, OwnerCustomer, OwnerSale, Pay,
  PayNow, PeriodData, Preorder, Reorder, RepairCode, Session, Settings, Template, Udhar, Worker,
} from './models'

// The one data layer. Every call is checked again on the server; the screens never send ids, times or costs
// they could fake (the server takes the user and time from the login).

export type BillLineInput =
  | { kind: 'stock'; itemId: string; code: string | null; qty: number; price: number }
  | { kind: 'repair'; code: string; qty: number; price: number }
  /** On-spot: an item bought and sold right away; the worker types its cost. */
  | { kind: 'spot'; name: string; cost: number; qty: number; price: number }

export interface BillInput { lines: BillLineInput[]; customerId: string | null; pay: Pay }
/** `left`: stock left for the first stock line, for the toast. */
export interface BillResult { saleId: string; total: number; left: number | null }

export interface NewCustomer { name: string; phone: string; offersOk: boolean }
export interface NewPreorder { customerId: string; item: string; model: string; total: number; advance: number }
export interface NewReorder { itemId: string | null; text: string; qty: number }

export interface CodeInput { code: string; label: string; price: number; qty: number | null; cost: number; min: number }
export interface ItemInput {
  name: string
  categoryId: string
  fits: string[]
  location: string
  lowAt: number
  price: number
  /** Simple item: qty + cost + min. Coded item: `codes` (qty is the sum of the codes' qty). */
  simple: { qty: number; cost: number; min: number } | null
  codes: CodeInput[]
}
export interface ImportRow { name: string; category: string; fits: string; location: string; qty: number; price: number; cost: number; min: number; code: string }

export type CodePurpose = 'login' | 'pin' | 'worker'

export interface Ports {
  auth: {
    current(): Promise<Session | null>
    signIn(username: string, password: string): Promise<Session>
    signOut(): Promise<void>
    signOutEverywhere(): Promise<void>
    /** Emails a 9-character code to the owner; returns the masked address. */
    sendCode(purpose: CodePurpose): Promise<{ sentTo: string }>
    /** Checks the login code and marks this device verified. (PIN and worker codes are checked by the call that uses them.) */
    verifyLogin(code: string): Promise<void>
  }
  catalog: {
    categories(): Promise<Category[]>
    items(): Promise<Item[]>
    repairs(): Promise<RepairCode[]>
    phoneModels(): Promise<string[]>
    settings(): Promise<Settings>
    templates(): Promise<Template[]>
  }
  bills: {
    record(input: BillInput): Promise<BillResult>
    /** Undo: the same worker within 10 minutes, or the owner. */
    void(saleId: string): Promise<void>
    myDay(): Promise<MyDay>
  }
  customers: {
    search(q: string): Promise<Customer[]>
    create(input: NewCustomer): Promise<Customer>
    list(): Promise<OwnerCustomer[]>
    history(customerId: string): Promise<OwnerSale[]>
  }
  lists: {
    list(): Promise<CustomerList[]>
    /** Adds to an existing list (`listId`) or creates one named `newName`. */
    addTo(target: { listId: string } | { newName: string }, customerIds: string[]): Promise<void>
  }
  messages: { log(customerId: string, kind: Template['key']): Promise<void> }
  preorders: {
    list(): Promise<Preorder[]>
    create(input: NewPreorder): Promise<Preorder>
    markBought(id: string, cost: number): Promise<void>
    /** Undo "Mark bought": the same worker within 10 minutes, or the owner. */
    undoBought(id: string): Promise<void>
    /** Records a pre-order sale at `finalPrice` (advance ≤ final ≤ total). */
    deliver(id: string, finalPrice: number, pay: Pay): Promise<void>
    /** Undo "Delivered": cancels the pre-order sale (and its udhar); the same worker within 10 minutes, or the owner. */
    undoDeliver(id: string): Promise<void>
    editPrice(id: string, newTotal: number, reason: string): Promise<void>
    remove(id: string): Promise<void>
    restore(id: string): Promise<void>
  }
  udhar: {
    list(): Promise<Udhar[]>
    pay(id: string, amount: number, method: PayNow): Promise<{ paymentId: string }>
    /** Undo a payment: the same worker within 10 minutes, or the owner. */
    undoPayment(paymentId: string): Promise<void>
    /** Lowers the open balance to `newBalance` (never below 0), with a reason. */
    editAmount(id: string, newBalance: number, reason: string): Promise<void>
  }
  reorders: {
    list(): Promise<Reorder[]>
    add(input: NewReorder): Promise<void>
    done(id: string, qty: number, cost: number | null): Promise<void>
    remove(id: string): Promise<void>
    restore(id: string): Promise<void>
  }
  expenses: { add(label: string, amount: number): Promise<void> }
  owner: { period(from: string, to: string): Promise<PeriodData> }
  workers: {
    list(): Promise<Worker[]>
    create(name: string, password: string, code: string): Promise<void>
    resetPassword(id: string, password: string): Promise<void>
    setActive(id: string, active: boolean): Promise<void>
  }
  cost: {
    reveal(target: CostTarget, pin: string): Promise<CostRow[]>
    /** Length of the PIN (0 = not set yet), so the keypad shows the right number of dots. */
    pinLength(): Promise<number>
    setPin(pin: string, code: string): Promise<void>
    changePin(oldPin: string, newPin: string, code: string): Promise<void>
    resetPin(password: string, newPin: string, code: string): Promise<void>
  }
  stock: {
    addItem(input: ItemInput): Promise<Item>
    setLowAt(target: { itemId: string } | { categoryId: string }, lowAt: number): Promise<void>
    restock(itemId: string, code: string | null, qty: number, cost: number | null): Promise<{ purchaseId: string }>
    /** Undo a restock within 10 minutes (qty back off, old cost back); refused if that stock was already sold. */
    undoRestock(purchaseId: string): Promise<void>
    importItems(rows: ImportRow[]): Promise<{ imported: number }>
  }
  repairs: {
    /** `cost` null keeps the old cost when editing (the screen never loads it); a new code needs a cost. */
    save(input: { code: string; name: string; cost: number | null }, original?: string): Promise<void>
    remove(code: string): Promise<void>
    restore(code: string): Promise<void>
  }
  shop: {
    addCategory(name: string): Promise<void>
    setCategoryHidden(id: string, hidden: boolean): Promise<void>
    saveSettings(s: Settings): Promise<void>
    saveTemplates(t: Template[]): Promise<void>
  }
  audit: { list(): Promise<AuditEntry[]> }
  devices: {
    list(): Promise<Device[]>
    logout(id: string): Promise<void>
    logoutOthers(): Promise<void>
  }
  /** Called after any change to shop data (here or on another phone). Returns an unsubscribe. */
  live: { subscribe(onChange: () => void): () => void }
}

/** A refusal the user can read ("Only 2 of OA left"). */
export class AppError extends Error {}
