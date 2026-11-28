import React, { useState, useEffect, useCallback } from 'react'
import { useAuthStore } from '../store/useAuthStore'
import { supabase } from '../lib/supabaseClient'
import { fetchAnalyticsSummary } from '../lib/analytics'
import { AdminSidebar, type SidebarCounts } from './admin/AdminSidebar'
import { AdminHeader } from './admin/AdminHeader'
import { DashboardTab } from './admin/tabs/DashboardTab'
import { ProductsTab } from './admin/tabs/ProductsTab'
import { RevenueTab } from './admin/tabs/RevenueTab'
import { BannersTab } from './admin/tabs/BannersTab'
import { ShowcaseTab } from './admin/tabs/ShowcaseTab'
import { FeedbackTab } from './admin/tabs/FeedbackTab'
import { SettingsTab } from './admin/tabs/SettingsTab'
import type {
  AdminTab,
  TimeFilter,
  AnalyticsSummary,
  AdminProduct,
  RevenueEntry
} from './admin/types'

interface AdminDashboardProps {
  navigate: (path: string) => void
}

const VALID_TABS: AdminTab[] = [
  'dashboard',
  'products',
  'revenue',
  'banners',
  'showcase',
  'feedback',
  'settings'
]

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ navigate }) => {
  const { signOut, user } = useAuthStore()

  // Xác định tab mặc định từ hash hoặc query param (mặc định là dashboard)
  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace('#', '')
      if (VALID_TABS.includes(hash as AdminTab)) {
        return hash as AdminTab
      }
      const searchParams = new URLSearchParams(window.location.search)
      const tabParam = searchParams.get('tab')
      if (tabParam && VALID_TABS.includes(tabParam as AdminTab)) {
        return tabParam as AdminTab
      }
    }
    return 'dashboard'
  })

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Đồng bộ tab lên Hash URL để reload không bị mất vị trí
  const handleSelectTab = useCallback((tab: AdminTab) => {
    setActiveTab(tab)
    if (typeof window !== 'undefined') {
      window.location.hash = tab
    }
  }, [])

  // Quản lý bộ lọc thời gian & dữ liệu thống kê
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('week')
  const [cachedProducts, setCachedProducts] = useState<AdminProduct[]>([])
  const [cachedRevenueEntries, setCachedRevenueEntries] = useState<RevenueEntry[]>([])
  const [revenueTableMissing, setRevenueTableMissing] = useState(false)
  const [isRefreshingDashboard, setIsRefreshingDashboard] = useState(false)
  const [counts, setCounts] = useState<SidebarCounts>({})

  const [analytics, setAnalytics] = useState<AnalyticsSummary>({
    pageViews: 0,
    todayPageViews: 0,
    totalProductViews: 0,
    ordersCount: 0,
    totalRevenue: 0,
    totalCost: 0,
    netProfit: 0,
    topProduct: null,
    topProducts: []
  })

  // Nạp dữ liệu tổng hợp cho Dashboard & badges Sidebar
  const loadInitialOverview = useCallback(async () => {
    setIsRefreshingDashboard(true)
    try {
      const [
        productsRes,
        revenueRes,
        bannersCountRes,
        showcaseCountRes,
        feedbackRes
      ] = await Promise.all([
        supabase
          .from('products')
          .select('id, name, price, image_url, status, views_count, category, created_at')
          .order('created_at', { ascending: false }),
        supabase
          .from('revenue_entries')
          .select('*')
          .order('entry_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase.from('shop_banners').select('id', { count: 'exact', head: true }),
        supabase.from('shop_showcase').select('id', { count: 'exact', head: true }),
        supabase.from('anonymous_feedback').select('id, is_read')
      ])

      if (!productsRes.error && productsRes.data) {
        const prods = productsRes.data as AdminProduct[]
        setCachedProducts(prods)
        setCounts((prev) => ({ ...prev, products: prods.length }))
      }

      if (revenueRes.error) {
        const msg = (revenueRes.error.message || '').toLowerCase()
        const code = revenueRes.error.code || ''
        if (
          code === '42P01' ||
          code === 'PGRST205' ||
          msg.includes('does not exist') ||
          msg.includes('could not find the table')
        ) {
          setRevenueTableMissing(true)
        }
        setCachedRevenueEntries([])
      } else {
        setRevenueTableMissing(false)
        setCachedRevenueEntries((revenueRes.data || []) as RevenueEntry[])
      }

      setCounts((prev) => ({
        ...prev,
        banners: bannersCountRes.count ?? prev.banners,
        showcase: showcaseCountRes.count ?? prev.showcase,
        feedbackTotal: feedbackRes.data ? feedbackRes.data.length : prev.feedbackTotal,
        feedbackUnread: feedbackRes.data
          ? feedbackRes.data.filter((f) => !f.is_read).length
          : prev.feedbackUnread
      }))
    } catch (err) {
      console.warn('Lỗi tải tổng quan quản trị:', err)
    } finally {
      setIsRefreshingDashboard(false)
    }
  }, [])

  useEffect(() => {
    loadInitialOverview()
  }, [loadInitialOverview])

  // Tính lại số liệu KPI khi dữ liệu hoặc mốc thời gian thay đổi
  useEffect(() => {
    let isMounted = true
    fetchAnalyticsSummary(cachedProducts, cachedRevenueEntries, timeFilter).then((summary) => {
      if (isMounted) setAnalytics(summary)
    })
    return () => {
      isMounted = false
    }
  }, [cachedProducts, cachedRevenueEntries, timeFilter])

  // Callbacks đồng bộ dữ liệu từ các sub-tabs
  const handleProductsLoaded = useCallback((prods: AdminProduct[]) => {
    setCachedProducts(prods)
    setCounts((prev) => ({ ...prev, products: prods.length }))
  }, [])

  const handleRevenueLoaded = useCallback((entries: RevenueEntry[]) => {
    setCachedRevenueEntries(entries)
  }, [])

  const handleBannersCountChange = useCallback((count: number) => {
    setCounts((prev) => ({ ...prev, banners: count }))
  }, [])

  const handleShowcaseCountChange = useCallback((count: number) => {
    setCounts((prev) => ({ ...prev, showcase: count }))
  }, [])

  const handleFeedbackCountsChange = useCallback((total: number, unread: number) => {
    setCounts((prev) => ({ ...prev, feedbackTotal: total, feedbackUnread: unread }))
  }, [])

  const handleSignOut = async () => {
    try {
      await signOut()
      navigate('/admin/login')
    } catch (err) {
      console.error('Lỗi khi đăng xuất:', err)
      navigate('/admin/login')
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 flex font-sans text-stone-900">
      {/* Sidebar bên trái */}
      <AdminSidebar
        activeTab={activeTab}
        setActiveTab={handleSelectTab}
        counts={counts}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Khu vực nội dung chính bên phải */}
      <div className="flex-1 min-w-0 flex flex-col">
        <AdminHeader
          userEmail={user?.email}
          activeTab={activeTab}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSignOut={handleSignOut}
          onNavigateHome={() => navigate('/')}
        />

        <main className="flex-grow w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {activeTab === 'dashboard' && (
            <DashboardTab
              analytics={analytics}
              timeFilter={timeFilter}
              setTimeFilter={setTimeFilter}
              revenueEntries={cachedRevenueEntries}
              counts={counts}
              onNavigateTab={handleSelectTab}
              onRefresh={loadInitialOverview}
              isRefreshing={isRefreshingDashboard}
              revenueTableMissing={revenueTableMissing}
            />
          )}

          {activeTab === 'products' && (
            <ProductsTab onProductsLoaded={handleProductsLoaded} />
          )}

          {activeTab === 'revenue' && (
            <RevenueTab
              onEntriesLoaded={handleRevenueLoaded}
              onTableStatusChange={setRevenueTableMissing}
            />
          )}

          {activeTab === 'banners' && (
            <BannersTab onBannersCountChange={handleBannersCountChange} />
          )}

          {activeTab === 'showcase' && (
            <ShowcaseTab onShowcaseCountChange={handleShowcaseCountChange} />
          )}

          {activeTab === 'feedback' && (
            <FeedbackTab onFeedbackCountsChange={handleFeedbackCountsChange} />
          )}

          {activeTab === 'settings' && <SettingsTab />}
        </main>
      </div>
    </div>
  )
}
