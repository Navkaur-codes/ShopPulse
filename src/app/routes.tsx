import type { ReactNode } from 'react'
import { BarChart3, Boxes, CalendarCheck, ClipboardList, Menu, Package, ReceiptText, Users, Wrench, type LucideIcon } from 'lucide-react'
import StockPage from '../features/worker/StockPage'
import BillPage from '../features/worker/BillPage'
import MyDayPage from '../features/worker/MyDayPage'
import OrdersPage from '../features/orders/OrdersPage'
import WorkerCustomersPage from '../features/customers/WorkerCustomersPage'
import OwnerCustomersPage from '../features/customers/OwnerCustomersPage'
import AnalyticsPage from '../features/owner/AnalyticsPage'
import OwnerStockPage from '../features/items/OwnerStockPage'
import RepairPage from '../features/items/RepairPage'
import More from './More'

export interface Tab { path: string; label: string; title: string; icon: LucideIcon; page: ReactNode }

export const WORKER_TABS: Tab[] = [
  { path: '/w/stock', label: 'Stock', title: 'Stock', icon: Package, page: <StockPage /> },
  { path: '/w/bill', label: 'Bill', title: 'New bill', icon: ReceiptText, page: <BillPage /> },
  { path: '/w/orders', label: 'Orders', title: 'Orders', icon: ClipboardList, page: <OrdersPage /> },
  { path: '/w/customers', label: 'Customers', title: 'Customers', icon: Users, page: <WorkerCustomersPage /> },
  { path: '/w/day', label: 'My Day', title: 'My day', icon: CalendarCheck, page: <MyDayPage /> },
]

export const OWNER_TABS: Tab[] = [
  { path: '/o/analytics', label: 'Analytics', title: 'Analytics', icon: BarChart3, page: <AnalyticsPage /> },
  { path: '/o/stock', label: 'Stock', title: 'Stock', icon: Boxes, page: <OwnerStockPage /> },
  { path: '/o/repair', label: 'Repair', title: 'Repair codes', icon: Wrench, page: <RepairPage /> },
  { path: '/o/customers', label: 'Customers', title: 'Customers', icon: Users, page: <OwnerCustomersPage /> },
  { path: '/o/more', label: 'More', title: 'More', icon: Menu, page: <More /> },
]
