import type { ReactNode } from 'react'
import { BookOpen, KeyRound, MessageSquareText, MonitorSmartphone, ScrollText, Settings2, Shapes, Users, type LucideIcon } from 'lucide-react'
import TemplatesPage from '../features/customers/TemplatesPage'
import WorkersPage from '../features/owner/WorkersPage'
import LedgerPage from '../features/owner/LedgerPage'
import PinPage from '../features/owner/PinPage'
import ActivityPage from '../features/owner/ActivityPage'
import DevicesPage from '../features/owner/DevicesPage'
import CategoriesPage from '../features/admin/CategoriesPage'
import ShopPage from '../features/admin/ShopPage'

/** Owner More → sub-pages at /o/more/<slug>. */
export const MORE_PAGES: { slug: string; label: string; sub: string; icon: LucideIcon; page: ReactNode }[] = [
  { slug: 'workers', label: 'Workers', sub: 'Profiles, add, reset password, disable', icon: Users, page: <WorkersPage /> },
  { slug: 'ledger', label: 'Ledger & expenses', sub: 'Every sale, expense, udhar and advance', icon: BookOpen, page: <LedgerPage /> },
  { slug: 'categories', label: 'Categories', sub: 'Add, hide or show categories', icon: Shapes, page: <CategoriesPage /> },
  { slug: 'templates', label: 'Message templates', sub: 'Order ready, udhar, offer, reorder', icon: MessageSquareText, page: <TemplatesPage /> },
  { slug: 'pin', label: 'Cost PIN', sub: 'Change, forgot, how long it shows', icon: KeyRound, page: <PinPage /> },
  { slug: 'activity', label: 'Activity log', sub: 'Logins, cost reveals, wrong PINs, udhar edits', icon: ScrollText, page: <ActivityPage /> },
  { slug: 'devices', label: 'Devices', sub: 'Log out one or all', icon: MonitorSmartphone, page: <DevicesPage /> },
  { slug: 'shop', label: 'Shop settings', sub: 'Name, supplier number, low-stock default', icon: Settings2, page: <ShopPage /> },
]
