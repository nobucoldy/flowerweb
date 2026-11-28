import type { AnalyticsSummary } from '../../lib/analytics'

export type TimeFilter = 'today' | 'week' | 'month' | 'all'

export interface AnonymousFeedback {
  id: string
  content: string
  sender_tag?: string
  rating?: number
  is_read: boolean
  created_at: string
}

export interface ShopShowcase {
  id: string
  image_url: string
  title: string
  customer_name?: string
  review_text?: string
  rating: number
  is_pinned?: boolean
  created_at: string
}

export interface ShopBanner {
  id: string
  image_url: string
  title?: string
  sub_title?: string
  link_url?: string
  is_active: boolean
  order_index: number
  created_at: string
}

export type { AnalyticsSummary }

export interface AdminProduct {
  id: string
  name: string
  price: number
  image_url: string
  status?: 'active' | 'inactive'
  views_count?: number
  category?: string
  created_at?: string
}

export type RevenueEntryMode = 'order' | 'daily' | 'expense'

export interface RevenueEntry {
  id: string
  entry_date: string
  entry_mode: RevenueEntryMode
  title: string
  revenue_amount: number
  cost_amount: number
  orders_count: number
  note?: string
  created_at: string
}

export type AdminTab =
  | 'dashboard'
  | 'products'
  | 'revenue'
  | 'banners'
  | 'showcase'
  | 'feedback'
  | 'settings'
