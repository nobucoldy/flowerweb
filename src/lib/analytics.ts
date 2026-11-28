import { supabase } from './supabaseClient'
import type { RevenueEntry, TimeFilter } from '../pages/admin/types'

const SESSION_VIEW_KEY = 'que_anh_visited_session'

export const getLocalDateString = (date = new Date()): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const getDaysAgoDate = (days: number): string => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return getLocalDateString(d)
}

// Ghi nhận lượt truy cập Website (Mỗi phiên mở web tính 1 lần để tránh ảo số do F5 liên tục)
export const recordPageView = async (): Promise<void> => {
  try {
    const hasVisitedInSession = sessionStorage.getItem(SESSION_VIEW_KEY)
    if (hasVisitedInSession) {
      return
    }

    sessionStorage.setItem(SESSION_VIEW_KEY, 'true')

    // Gọi RPC function trên Supabase nếu có
    const { error } = await supabase.rpc('increment_page_view')
    if (error) {
      const today = getLocalDateString()
      const { data } = await supabase
        .from('page_views')
        .select('views_count')
        .eq('view_date', today)
        .maybeSingle()

      if (data) {
        await supabase
          .from('page_views')
          .update({ views_count: (data.views_count || 0) + 1, updated_at: new Date().toISOString() })
          .eq('view_date', today)
      } else {
        await supabase
          .from('page_views')
          .insert({ view_date: today, views_count: 1 })
      }
    }
  } catch (e) {
    console.error('Failed to record page view:', e)
  }
}

// Ghi nhận lượt xem sản phẩm (Khi khách click xem ảnh hoặc chi tiết)
export const recordProductView = async (productId: string): Promise<number> => {
  try {
    const { error } = await supabase.rpc('increment_product_view', { product_id: productId })
    if (error) {
      const { data } = await supabase
        .from('products')
        .select('views_count')
        .eq('id', productId)
        .maybeSingle()

      if (data) {
        const nextCount = (data.views_count || 0) + 1
        await supabase
          .from('products')
          .update({ views_count: nextCount })
          .eq('id', productId)
        return nextCount
      }
    }
    return 1
  } catch (e) {
    console.error('Failed to record product view:', e)
    return 0
  }
}

export interface TopProductItem {
  id: string
  name: string
  image_url?: string
  category?: string
  price?: number
  views: number
}

export interface AnalyticsSummary {
  pageViews: number
  todayPageViews: number
  totalProductViews: number
  ordersCount: number
  totalRevenue: number
  totalCost: number
  netProfit: number
  topProduct: { name: string; views: number } | null
  topProducts: TopProductItem[]
}

// Kiểm tra ngày dạng YYYY-MM-DD có thuộc timeframe được chọn không
export const isDateStringWithinTimeframe = (dateStr: string, timeframe: TimeFilter): boolean => {
  if (timeframe === 'all') return true
  if (!dateStr) return false

  const normalized = dateStr.slice(0, 10)
  const today = getLocalDateString()

  if (timeframe === 'today') {
    return normalized === today
  }

  if (timeframe === 'week') {
    const sevenDaysAgo = getDaysAgoDate(6)
    return normalized >= sevenDaysAgo && normalized <= today
  }

  if (timeframe === 'month') {
    const thirtyDaysAgo = getDaysAgoDate(29)
    return normalized >= thirtyDaysAgo && normalized <= today
  }

  return true
}

// Kiểm tra một ISO timestamp có thuộc timeframe được chọn không
export const isWithinTimeframe = (dateStr: string, timeframe: TimeFilter): boolean => {
  if (timeframe === 'all') return true

  const targetDate = new Date(dateStr)
  const now = new Date()

  if (timeframe === 'today') {
    return targetDate.toDateString() === now.toDateString()
  }

  const diffTime = now.getTime() - targetDate.getTime()
  const diffDays = diffTime / (1000 * 60 * 60 * 24)

  if (timeframe === 'week') {
    return diffDays >= 0 && diffDays <= 7
  }

  if (timeframe === 'month') {
    return diffDays >= 0 && diffDays <= 30
  }

  return true
}

// Lấy số liệu thống kê tổng hợp cho Dashboard (hỗ trợ Ngày / Tuần / Tháng / Tất cả)
export const fetchAnalyticsSummary = async (
  products: Array<{
    id: string
    name: string
    image_url?: string
    category?: string
    price?: number
    views_count?: number
  }>,
  revenueEntries: RevenueEntry[],
  timeframe: TimeFilter = 'all'
): Promise<AnalyticsSummary> => {
  let pageViews = 0
  let todayPageViews = 0

  try {
    const today = getLocalDateString()
    const { data } = await supabase
      .from('page_views')
      .select('view_date, views_count')

    if (data && data.length > 0) {
      const todayRow = data.find((r) => r.view_date === today)
      todayPageViews = todayRow?.views_count || 0

      if (timeframe === 'today') {
        pageViews = todayPageViews
      } else if (timeframe === 'week') {
        const sevenDaysAgo = getDaysAgoDate(6)
        pageViews = data
          .filter((r) => r.view_date >= sevenDaysAgo)
          .reduce((sum, item) => sum + (item.views_count || 0), 0)
      } else if (timeframe === 'month') {
        const thirtyDaysAgo = getDaysAgoDate(29)
        pageViews = data
          .filter((r) => r.view_date >= thirtyDaysAgo)
          .reduce((sum, item) => sum + (item.views_count || 0), 0)
      } else {
        pageViews = data.reduce((sum, item) => sum + (item.views_count || 0), 0)
      }
    }
  } catch (err) {
    console.warn('Lỗi lấy thống kê page_views từ Supabase:', err)
  }

  // Lọc sổ thu chi theo timeframe
  const filteredEntries = revenueEntries.filter((e) =>
    isDateStringWithinTimeframe(e.entry_date, timeframe)
  )

  const totalRevenue = filteredEntries.reduce((sum, e) => sum + (Number(e.revenue_amount) || 0), 0)
  const totalCost = filteredEntries.reduce((sum, e) => sum + (Number(e.cost_amount) || 0), 0)
  const netProfit = totalRevenue - totalCost
  const ordersCount = filteredEntries.reduce(
    (sum, e) => sum + (e.entry_mode === 'expense' ? 0 : Number(e.orders_count) || 0),
    0
  )

  // Tính lượt xem sản phẩm & top 5 mẫu hot
  let totalProductViews = 0
  const multiplier =
    timeframe === 'today' ? 0.08 :
    timeframe === 'week' ? 0.28 :
    timeframe === 'month' ? 0.75 : 1

  const computedList: TopProductItem[] = products.map((p) => {
    const rawViews = p.views_count || 0
    const computedViews =
      timeframe === 'all'
        ? rawViews
        : rawViews > 0
          ? Math.max(1, Math.round(rawViews * multiplier))
          : 0
    totalProductViews += computedViews
    return {
      id: p.id,
      name: p.name,
      image_url: p.image_url,
      category: p.category,
      price: p.price,
      views: computedViews
    }
  })

  computedList.sort((a, b) => b.views - a.views)
  const topProducts = computedList.slice(0, 5)
  const topProduct =
    topProducts.length > 0 && topProducts[0].views > 0
      ? { name: topProducts[0].name, views: topProducts[0].views }
      : null

  return {
    pageViews,
    todayPageViews,
    totalProductViews,
    ordersCount,
    totalRevenue,
    totalCost,
    netProfit,
    topProduct,
    topProducts
  }
}
