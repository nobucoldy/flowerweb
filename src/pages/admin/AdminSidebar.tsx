import React, { memo } from 'react'
import {
  LayoutDashboard,
  Flower2,
  Wallet,
  Sliders,
  Images,
  Mail,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X
} from 'lucide-react'
import type { AdminTab } from './types'

export interface SidebarCounts {
  products?: number
  banners?: number
  showcase?: number
  feedbackTotal?: number
  feedbackUnread?: number
  revenueCount?: number
}

interface AdminSidebarProps {
  activeTab: AdminTab
  setActiveTab: (tab: AdminTab) => void
  counts: SidebarCounts
  collapsed: boolean
  onToggleCollapse: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

interface NavItem {
  id: AdminTab
  label: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  badge?: string | number
  badgeVariant?: 'default' | 'alert'
}

interface NavGroup {
  title: string
  items: NavItem[]
}

export const AdminSidebar: React.FC<AdminSidebarProps> = memo(({
  activeTab,
  setActiveTab,
  counts,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile
}) => {
  const navGroups: NavGroup[] = [
    {
      title: 'Tổng quan',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          icon: LayoutDashboard
        }
      ]
    },
    {
      title: 'Kinh doanh',
      items: [
        {
          id: 'products',
          label: 'Sản phẩm',
          icon: Flower2,
          badge: counts.products
        },
        {
          id: 'revenue',
          label: 'Doanh thu & Thu chi',
          icon: Wallet
        }
      ]
    },
    {
      title: 'Nội dung & Khách hàng',
      items: [
        {
          id: 'banners',
          label: 'Banner trang chủ',
          icon: Sliders,
          badge: counts.banners
        },
        {
          id: 'showcase',
          label: 'Ảnh hoa thực tế',
          icon: Images,
          badge: counts.showcase
        },
        {
          id: 'feedback',
          label: 'Hòm thư ẩn danh',
          icon: Mail,
          badge:
            (counts.feedbackUnread ?? 0) > 0
              ? `${counts.feedbackUnread} mới`
              : counts.feedbackTotal,
          badgeVariant: (counts.feedbackUnread ?? 0) > 0 ? 'alert' : 'default'
        }
      ]
    },
    {
      title: 'Hệ thống',
      items: [
        {
          id: 'settings',
          label: 'Cài đặt cửa hàng',
          icon: Settings
        }
      ]
    }
  ]

  const handleSelect = (tab: AdminTab) => {
    setActiveTab(tab)
    onCloseMobile()
  }

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed

    return (
      <div className="flex flex-col h-full bg-white border-r border-stone-200 select-none">
        {/* Brand Header */}
        <div
          className={`h-16 px-4 border-b border-stone-200 flex items-center ${
            isCompact ? 'justify-center' : 'justify-between'
          }`}
        >
          {!isCompact && (
            <div className="min-w-0">
              <div className="font-serif text-lg font-medium tracking-wide text-stone-950 truncate">
                Que Anh Flower
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                  Admin Portal
                </span>
              </div>
            </div>
          )}

          {isMobileDrawer ? (
            <button
              onClick={onCloseMobile}
              className="p-1.5 rounded-md text-stone-400 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
              title="Đóng menu"
            >
              <X size={18} />
            </button>
          ) : (
            <button
              onClick={onToggleCollapse}
              className="p-1.5 rounded-md text-stone-400 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
              title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            >
              {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.title}>
              {!isCompact && (
                <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-stone-400">
                  {group.title}
                </p>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const isActive = activeTab === item.id

                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      title={isCompact ? item.label : undefined}
                      className={`w-full flex items-center ${
                        isCompact ? 'justify-center px-2' : 'justify-between px-3'
                      } py-2.5 rounded-md text-xs font-medium transition-all cursor-pointer relative group ${
                        isActive
                          ? 'bg-stone-950 text-stone-50 shadow-xs font-semibold'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          size={16}
                          className={
                            isActive
                              ? 'text-rose-300 shrink-0'
                              : 'text-stone-400 group-hover:text-stone-700 shrink-0'
                          }
                        />
                        {!isCompact && <span className="truncate">{item.label}</span>}
                      </span>

                      {!isCompact && item.badge !== undefined && (
                        <span
                          className={`ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            item.badgeVariant === 'alert'
                              ? 'bg-rose-600 text-white'
                              : isActive
                                ? 'bg-white/15 text-stone-100'
                                : 'bg-stone-100 text-stone-500'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}

                      {isCompact && item.badgeVariant === 'alert' && (
                        <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-600 ring-2 ring-white" />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>
    )
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 z-30 ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs animate-fade-in"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  )
})
