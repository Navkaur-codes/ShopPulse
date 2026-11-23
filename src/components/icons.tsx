import {
  BatteryCharging, Cable, Headphones, HardDrive, Layers, Plug, Radio, Shield, Smartphone,
  Speaker, Wrench, Receipt, HandCoins, Package, type LucideIcon,
} from 'lucide-react'

export const categoryIcon: Record<string, LucideIcon> = {
  'Tempered Glass': Shield,
  Cover: Layers,
  Charger: Plug,
  Cable: Cable,
  Earbuds: Headphones,
  Neckband: Radio,
  Speaker: Speaker,
  'Memory Card': HardDrive,
  'Power Bank': BatteryCharging,
  Battery: BatteryCharging,
  Display: Smartphone,
  Repair: Wrench,
  Expense: Receipt,
  'Pre-order': HandCoins,
}

export const iconFor = (c: string): LucideIcon => categoryIcon[c] ?? Package

/** Chart palette — fixed order, works on light and dark backgrounds. */
export const PALETTE = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948']
export const PALETTE_DARK = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767']

/** Gradient tile per category — used for item icons across the app. */
export const categoryTile: Record<string, string> = {
  'Tempered Glass': 'from-cyan-400 to-sky-600 shadow-sky-500/30',
  Cover: 'from-violet-500 to-fuchsia-600 shadow-fuchsia-500/30',
  Charger: 'from-amber-400 to-orange-600 shadow-orange-500/30',
  Cable: 'from-lime-400 to-emerald-600 shadow-emerald-500/30',
  Earbuds: 'from-pink-400 to-rose-600 shadow-rose-500/30',
  Neckband: 'from-rose-400 to-red-600 shadow-red-500/30',
  Speaker: 'from-indigo-400 to-blue-700 shadow-blue-600/30',
  'Memory Card': 'from-teal-400 to-cyan-700 shadow-cyan-600/30',
  'Power Bank': 'from-yellow-400 to-amber-600 shadow-amber-500/30',
  Battery: 'from-green-400 to-emerald-700 shadow-emerald-600/30',
  Display: 'from-slate-600 to-slate-900 shadow-slate-700/30',
  Repair: 'from-sky-400 to-indigo-600 shadow-indigo-500/30',
  Expense: 'from-rose-400 to-pink-600 shadow-pink-500/30',
  'Pre-order': 'from-purple-400 to-violet-700 shadow-violet-600/30',
}
export const tileFor = (c: string) => categoryTile[c] ?? 'from-brand-500 to-violet-600 shadow-brand-500/30'

/** Brand avatar colours for phone makers. */
export const brandStyle: Record<string, string> = {
  Samsung: 'from-blue-600 to-indigo-800',
  Apple: 'from-zinc-700 to-black',
  Redmi: 'from-orange-500 to-red-600',
  Vivo: 'from-sky-500 to-blue-700',
  Oppo: 'from-emerald-500 to-teal-700',
  Realme: 'from-yellow-400 to-amber-600',
  OnePlus: 'from-red-500 to-rose-700',
}
export const brandFor = (b: string) => brandStyle[b] ?? 'from-brand-500 to-violet-700'
