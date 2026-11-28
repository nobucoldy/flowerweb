import React, { memo } from 'react'
import { Calendar, Globe, Eye, TrendingUp, Wallet, RefreshCw } from 'lucide-react'
import type { AnalyticsSummary, TimeFilter } from './types'

interface AdminStatsBarProps {
  analytics: AnalyticsSummary
  timeFilter: TimeFilter
  setTimeFilter: (filter: TimeFilter) => void
  onRefresh?: () => void
  isRefreshing?: boolean
}

export const AdminStatsBar: React.FC<AdminStatsBarProps> = memo(({
  analytics,
  timeFilter,
  setTimeFilter,
  onRefresh,
  isRefreshing
}) => {
  const getTimeFilterLabel = () => {
    switch (timeFilter) {
      case 'today': return 'Hôm nay'
      case 'week': return '7 ngày qua'
      case 'month': return '30 ngày qua'
      case 'all': return 'Toàn thời gian'
    }
  }

  const isProfitPositive = analytics.netProfit >= 0

  return (
    <>
      {/* Bộ lọc thời gian */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6 bg-white p-4 rounded-md border border-stone-200 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Calendar size={17} />
          </div>
          <div>
            <p className="text-xs font-bold text-stone-900">Khoảng thời gian thống kê</p>
            <p className="text-[11px] text-stone-400">
              Đang hiển thị số liệu: <span className="font-semibold text-rose-600">{getTimeFilterLabel()}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md p-1 bg-stone-100 text-xs border border-stone-200/60 overflow-x-auto">
            <button
              onClick={() => setTimeFilter('today')}
              className={`px-3 py-1.5 rounded-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                timeFilter === 'today'
                  ? 'bg-white text-stone-950 font-bold shadow-xs'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              Hôm nay
            </button>
            <button
              onClick={() => setTimeFilter('week')}
              className={`px-3 py-1.5 rounded-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                timeFilter === 'week'
                  ? 'bg-white text-stone-950 font-bold shadow-xs'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              7 ngày qua
            </button>
            <button
              onClick={() => setTimeFilter('month')}
              className={`px-3 py-1.5 rounded-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                timeFilter === 'month'
                  ? 'bg-white text-stone-950 font-bold shadow-xs'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              30 ngày qua
            </button>
            <button
              onClick={() => setTimeFilter('all')}
              className={`px-3 py-1.5 rounded-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                timeFilter === 'all'
                  ? 'bg-white text-stone-950 font-bold shadow-xs'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              Tất cả
            </button>
          </div>

          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-stone-200 bg-white hover:bg-stone-50 text-xs font-medium text-stone-600 hover:text-stone-950 transition-colors cursor-pointer disabled:opacity-50"
              title="Làm mới dữ liệu thống kê"
            >
              <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Thẻ KPI chính */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        {/* Card 1: Doanh thu thực tế */}
        <div className="bg-white p-5 rounded-md border border-stone-200 shadow-xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider truncate">
              Doanh thu
            </p>
            <h3 className="text-2xl font-bold text-stone-900 mt-1 truncate">
              {analytics.totalRevenue.toLocaleString('vi-VN')}đ
            </h3>
            
          </div>
          <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp size={20} />
          </div>
        </div>

        {/* Card 2: Lợi nhuận (Thu - Chi) */}
        <div className="bg-white p-5 rounded-md border border-stone-200 shadow-xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider truncate">
              Lợi nhuận 
            </p>
            <h3
              className={`text-2xl font-bold mt-1 truncate ${
                isProfitPositive ? 'text-stone-900' : 'text-rose-600'
              }`}
            >
              {isProfitPositive ? '' : '-'}
              {Math.abs(analytics.netProfit).toLocaleString('vi-VN')}đ
            </h3>
            
          </div>
          <div className="w-11 h-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Wallet size={20} />
          </div>
        </div>

        {/* Card 3: Lượt truy cập web */}
        <div className="bg-white p-5 rounded-md border border-stone-200 shadow-xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider truncate">
              Lượt xem Web 
            </p>
            <h3 className="text-2xl font-bold text-stone-900 mt-1">
              {analytics.pageViews.toLocaleString()}
            </h3>
            <p className="text-[11px] text-blue-600 mt-1 font-medium">
              +{analytics.todayPageViews.toLocaleString()} hôm nay
            </p>
          </div>
          <div className="w-11 h-11 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Globe size={20} />
          </div>
        </div>

        {/* Card 4: Lượt xem sản phẩm */}
        <div className="bg-white p-5 rounded-md border border-stone-200 shadow-xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider truncate">
              Lượt xem Hoa 
            </p>
            <h3 className="text-2xl font-bold text-stone-900 mt-1">
              {analytics.totalProductViews.toLocaleString()}
            </h3>
            <p
              className="text-[11px] text-rose-600 mt-1 font-medium truncate"
              title={analytics.topProduct?.name || 'Chưa có'}
            >
              Hot: {analytics.topProduct?.name || 'Chưa có'}
            </p>
          </div>
          <div className="w-11 h-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Eye size={20} />
          </div>
        </div>
      </section>
    </>
  )
})
