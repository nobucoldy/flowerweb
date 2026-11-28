import React, { memo } from 'react'
import { LogOut, Menu, ExternalLink } from 'lucide-react'
import type { AdminTab } from './types'

interface AdminHeaderProps {
  userEmail?: string
  activeTab: AdminTab
  onOpenMobileMenu: () => void
  onSignOut: () => void
  onNavigateHome: () => void
}

const TAB_TITLES: Record<AdminTab, string> = {
  dashboard: 'Dashboard',
  products: 'Sản phẩm',
  revenue: 'Doanh thu & Thu chi',
  banners: 'Banner trang chủ',
  showcase: 'Ảnh hoa thực tế',
  feedback: 'Hòm thư ẩn danh',
  settings: 'Cài đặt cửa hàng'
}

export const AdminHeader: React.FC<AdminHeaderProps> = memo(({
  userEmail,
  activeTab,
  onOpenMobileMenu,
  onSignOut,
  onNavigateHome
}) => {
  return (
    <header className="bg-white/95 backdrop-blur-xs border-b border-stone-200 sticky top-0 z-20">
      <div className="px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 -ml-1 rounded-md border border-stone-200 text-stone-700 hover:bg-stone-50 cursor-pointer shrink-0"
            aria-label="Mở menu quản trị"
          >
            <Menu size={18} />
          </button>

          <h1 className="font-serif text-lg sm:text-xl font-medium text-stone-950 truncate">
            {TAB_TITLES[activeTab]}
          </h1>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            onClick={onNavigateHome}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-950 border border-stone-200 rounded-md hover:bg-stone-50 transition-colors cursor-pointer"
          >
            <ExternalLink size={13} />
            Xem cửa hàng
          </button>

          <span className="hidden xl:inline text-xs text-stone-500 px-2">
            {userEmail || 'admin@queanhflower.com'}
          </span>

          <button
            onClick={onSignOut}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-stone-200 rounded-md hover:bg-stone-50 text-xs font-semibold tracking-wide text-stone-700 transition-colors cursor-pointer"
          >
            <LogOut size={14} />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      </div>
    </header>
  )
})
