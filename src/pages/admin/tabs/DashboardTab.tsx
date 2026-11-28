import React, { memo, useMemo } from 'react'
import {
  ArrowRight,
  Flower2,
  Mail,
  Plus,
  Wallet,
  TrendingUp,
  AlertTriangle,
  BarChart3,
  Eye
} from 'lucide-react'
import { AdminStatsBar } from '../AdminStatsBar'
import type { AdminTab, AnalyticsSummary, RevenueEntry, TimeFilter } from '../types'
import type { SidebarCounts } from '../AdminSidebar'

interface DashboardTabProps {
  analytics: AnalyticsSummary
  timeFilter: TimeFilter
  setTimeFilter: (filter: TimeFilter) => void
  revenueEntries: RevenueEntry[]
  counts: SidebarCounts
  onNavigateTab: (tab: AdminTab) => void
  onRefresh: () => void
  isRefreshing: boolean
  revenueTableMissing: boolean
}

export const DashboardTab: React.FC<DashboardTabProps> = memo(({
  analytics,
  timeFilter,
  setTimeFilter,
  revenueEntries,
  counts,
  onNavigateTab,
  onRefresh,
  isRefreshing,
  revenueTableMissing
}) => {
  // Tổng hợp dữ liệu biểu đồ Thu - Chi theo 6 tháng gần nhất (phù hợp nhập vốn hoa lụa theo lô)
  const monthlyChart = useMemo(() => {
    const now = new Date()
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

    const months: Array<{
      monthKey: string
      label: string
      revenue: number
      cost: number
    }> = []

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const year = d.getFullYear()
      const monthNum = d.getMonth() + 1
      const monthStr = String(monthNum).padStart(2, '0')
      const monthKey = `${year}-${monthStr}`

      const monthEntries = revenueEntries.filter((e) => e.entry_date?.slice(0, 7) === monthKey)
      const revenue = monthEntries.reduce((sum, e) => sum + (Number(e.revenue_amount) || 0), 0)
      const cost = monthEntries.reduce((sum, e) => sum + (Number(e.cost_amount) || 0), 0)

      months.push({
        monthKey,
        label: monthKey === currentMonthKey ? `Tháng ${monthNum} (Nay)` : `T${monthNum}/${String(year).slice(2)}`,
        revenue,
        cost
      })
    }

    const maxVal = Math.max(
      1,
      ...months.map((m) => Math.max(m.revenue, m.cost))
    )

    const currentMonth = months[months.length - 1]
    const total6Revenue = months.reduce((s, m) => s + m.revenue, 0)
    const total6Cost = months.reduce((s, m) => s + m.cost, 0)

    return {
      months,
      maxVal,
      currentMonthRevenue: currentMonth?.revenue || 0,
      currentMonthCost: currentMonth?.cost || 0,
      total6Revenue,
      total6Cost
    }
  }, [revenueEntries])

  const maxTopViews = Math.max(1, ...(analytics.topProducts.map((p) => p.views)))
  const unreadFeedback = counts.feedbackUnread ?? 0
  const currentMonthNet = monthlyChart.currentMonthRevenue - monthlyChart.currentMonthCost
  const sixMonthNet = monthlyChart.total6Revenue - monthlyChart.total6Cost

  return (
    <div className="space-y-6 animate-fade-in">
      {revenueTableMissing && (
        <div className="bg-amber-50 border border-amber-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900">
              <p className="font-bold">Chưa khởi tạo bảng Doanh thu & Thu chi (revenue_entries) trên Supabase</p>
              <p className="text-amber-700 mt-0.5">
                Vui lòng vào mục <strong>Doanh thu & Thu chi</strong> để xem hướng dẫn hoặc chạy phần SQL mới trong <code className="bg-amber-100 px-1 rounded">supabase/schema.sql</code>.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateTab('revenue')}
            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer shrink-0 self-start sm:self-center"
          >
            Xem hướng dẫn
          </button>
        </div>
      )}

      {/* Khối lọc thời gian + 4 KPI chính */}
      <AdminStatsBar
        analytics={analytics}
        timeFilter={timeFilter}
        setTimeFilter={setTimeFilter}
        onRefresh={onRefresh}
        isRefreshing={isRefreshing}
      />

      {/* Biểu đồ 6 tháng & Top mẫu hoa */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Biểu đồ Thu - Chi theo tháng (6 tháng gần nhất) */}
        <section className="lg:col-span-7 bg-white border border-stone-200 rounded-md p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <BarChart3 size={16} className="text-emerald-600" />
                  Thu - Chi theo tháng (6 tháng gần nhất)
                </h2>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Tháng này — Thu:{' '}
                  <span className="font-semibold text-emerald-700">
                    {monthlyChart.currentMonthRevenue.toLocaleString('vi-VN')}đ
                  </span>{' '}
                  • Vốn:{' '}
                  <span className="font-semibold text-amber-700">
                    {monthlyChart.currentMonthCost.toLocaleString('vi-VN')}đ
                  </span>{' '}
                  • Lãi:{' '}
                  <span className={`font-semibold ${currentMonthNet >= 0 ? 'text-stone-900' : 'text-rose-600'}`}>
                    {currentMonthNet.toLocaleString('vi-VN')}đ
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-stone-500 shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                  Doanh thu
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" />
                  Tiền vốn
                </span>
              </div>
            </div>

            {monthlyChart.total6Revenue === 0 && monthlyChart.total6Cost === 0 ? (
              <div className="h-52 border border-dashed border-stone-200 rounded-md bg-stone-50/70 flex flex-col items-center justify-center text-center px-4">
                <Wallet size={28} className="text-stone-300 mb-2" />
                <p className="text-xs font-medium text-stone-600">
                  Chưa có dữ liệu doanh thu hoặc tiền vốn trong 6 tháng gần đây
                </p>
                <p className="text-[11px] text-stone-400 mt-1 mb-3">
                  Ghi nhận các khoản Thu - Chi để theo dõi tiến độ hoàn vốn và lợi nhuận từng tháng
                </p>
                <button
                  onClick={() => onNavigateTab('revenue')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-stone-950 hover:bg-stone-800 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  <Plus size={13} />
                  Ghi nhận Thu - Chi ngay
                </button>
              </div>
            ) : (
              <div className="h-52 flex items-end gap-2 sm:gap-5 pt-6 pb-2 px-1 border-b border-stone-100">
                {monthlyChart.months.map((m) => {
                  const revHeight =
                    m.revenue > 0 ? Math.max(8, Math.round((m.revenue / monthlyChart.maxVal) * 100)) : 2
                  const costHeight =
                    m.cost > 0 ? Math.max(8, Math.round((m.cost / monthlyChart.maxVal) * 100)) : 2

                  return (
                    <div key={m.monthKey} className="flex-1 flex flex-col items-center h-full justify-end group">
                      <div className="w-full flex items-end justify-center gap-1.5 h-full">
                        <div
                          className="w-3.5 sm:w-5 bg-emerald-500 hover:bg-emerald-600 rounded-t-xs transition-all"
                          style={{ height: `${revHeight}%` }}
                          title={`${m.label} • Thu: ${m.revenue.toLocaleString('vi-VN')}đ`}
                        />
                        <div
                          className="w-3.5 sm:w-5 bg-amber-400 hover:bg-amber-500 rounded-t-xs transition-all"
                          style={{ height: `${costHeight}%` }}
                          title={`${m.label} • Chi vốn: ${m.cost.toLocaleString('vi-VN')}đ`}
                        />
                      </div>
                      <span className="text-[10px] font-medium text-stone-500 mt-2 truncate max-w-full">
                        {m.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
            <span className="text-[11px] text-stone-400">
              Lợi nhuận 6 tháng:{' '}
              <strong className={sixMonthNet >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                {sixMonthNet.toLocaleString('vi-VN')}đ
              </strong>
            </span>
            <button
              onClick={() => onNavigateTab('revenue')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 hover:text-stone-950 cursor-pointer"
            >
              Mở sổ Thu - Chi
              <ArrowRight size={13} />
            </button>
          </div>
        </section>

        {/* Top 5 mẫu hoa xem nhiều nhất */}
        <section className="lg:col-span-5 bg-white border border-stone-200 rounded-md p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <Eye size={16} className="text-rose-600" />
                  Top mẫu hoa được quan tâm
                </h2>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Xếp hạng theo lượt khách xem chi tiết
                </p>
              </div>
              <button
                onClick={() => onNavigateTab('products')}
                className="text-xs font-semibold text-stone-600 hover:text-stone-950 inline-flex items-center gap-1 cursor-pointer"
              >
                Tất cả
                <ArrowRight size={13} />
              </button>
            </div>

            {analytics.topProducts.length === 0 ? (
              <div className="py-12 text-center text-xs text-stone-400">
                Chưa có dữ liệu sản phẩm
              </div>
            ) : (
              <div className="space-y-3">
                {analytics.topProducts.map((prod, idx) => {
                  const pct = Math.max(6, Math.round((prod.views / maxTopViews) * 100))
                  return (
                    <div key={prod.id} className="flex items-center gap-3">
                      <span
                        className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-rose-600 text-white'
                            : idx === 1
                              ? 'bg-stone-800 text-white'
                              : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        {idx + 1}
                      </span>

                      {prod.image_url ? (
                        <img
                          src={prod.image_url}
                          alt={prod.name}
                          className="w-9 h-10 object-cover rounded-xs border border-stone-200 shrink-0 bg-stone-100"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-9 h-10 rounded-xs bg-stone-100 border border-stone-200 shrink-0" />
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-stone-900 truncate" title={prod.name}>
                            {prod.name}
                          </p>
                          <span className="text-[11px] font-bold text-stone-700 shrink-0">
                            {prod.views.toLocaleString()} lượt
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full bg-stone-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-rose-500 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Hàng lối tắt nhanh */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          onClick={() => onNavigateTab('revenue')}
          className="text-left bg-white hover:border-stone-400 border border-stone-200 rounded-md p-4 shadow-xs transition-all cursor-pointer group flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <TrendingUp size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-stone-900">Ghi nhận Thu & Chi vốn</p>
            </div>
          </div>
          <ArrowRight size={15} className="text-stone-300 group-hover:text-stone-700 shrink-0" />
        </button>

        <button
          onClick={() => onNavigateTab('products')}
          className="text-left bg-white hover:border-stone-400 border border-stone-200 rounded-md p-4 shadow-xs transition-all cursor-pointer group flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-md bg-stone-100 text-stone-800 flex items-center justify-center shrink-0">
              <Flower2 size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-stone-900">
                Danh mục hoa ({counts.products ?? 0} mẫu)
              </p>
            </div>
          </div>
          <ArrowRight size={15} className="text-stone-300 group-hover:text-stone-700 shrink-0" />
        </button>

        <button
          onClick={() => onNavigateTab('feedback')}
          className={`text-left border rounded-md p-4 shadow-xs transition-all cursor-pointer group flex items-center justify-between gap-3 ${
            unreadFeedback > 0
              ? 'bg-rose-50/70 border-rose-200 hover:border-rose-400'
              : 'bg-white border-stone-200 hover:border-rose-400'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${
                unreadFeedback > 0 ? 'bg-rose-600 text-white' : 'bg-stone-100 text-stone-700'
              }`}
            >
              <Mail size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-stone-900">
                Hòm thư ẩn danh
                {unreadFeedback > 0 && (
                  <span className="ml-2 inline-block px-1.5 py-0.5 text-[10px] bg-rose-600 text-white rounded-full">
                    {unreadFeedback} mới
                  </span>
                )}
              </p>
              <p className="text-[11px] text-stone-500 truncate">
                {unreadFeedback > 0
                  ? 'Có góp ý mới chưa đọc từ khách'
                  : `${counts.feedbackTotal ?? 0} tin nhắn góp ý`}
              </p>
            </div>
          </div>
          <ArrowRight size={15} className="text-stone-300 group-hover:text-stone-700 shrink-0" />
        </button>
      </section>
    </div>
  )
})
