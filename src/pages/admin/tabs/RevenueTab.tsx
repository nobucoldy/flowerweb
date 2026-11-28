import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  Plus,
  Edit,
  Trash2,
  Loader2,
  Save,
  X,
  Search,
  TrendingUp,
  TrendingDown,
  Wallet,
  PackagePlus,
  Download,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Copy,
  Check
} from 'lucide-react'
import { supabase } from '../../../lib/supabaseClient'
import { withDbRetry } from '../../../lib/supabaseHelper'
import { getLocalDateString, isDateStringWithinTimeframe } from '../../../lib/analytics'
import { parsePriceInput } from '../../../lib/priceUtils'
import type { RevenueEntry, RevenueEntryMode, TimeFilter } from '../types'

interface RevenueTabProps {
  onEntriesLoaded?: (entries: RevenueEntry[]) => void
  onTableStatusChange?: (missing: boolean) => void
}

const ITEMS_PER_PAGE = 10

const SETUP_SQL = `CREATE TABLE IF NOT EXISTS public.revenue_entries (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  entry_mode TEXT NOT NULL CHECK (entry_mode IN ('order', 'daily', 'expense')),
  title TEXT NOT NULL,
  revenue_amount NUMERIC NOT NULL DEFAULT 0 CHECK (revenue_amount >= 0),
  cost_amount NUMERIC NOT NULL DEFAULT 0 CHECK (cost_amount >= 0),
  orders_count INTEGER NOT NULL DEFAULT 1 CHECK (orders_count >= 0),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_revenue_entries_date
  ON public.revenue_entries(entry_date DESC, created_at DESC);

ALTER TABLE public.revenue_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin manage revenue_entries" ON public.revenue_entries;
CREATE POLICY "Admin manage revenue_entries" ON public.revenue_entries
  FOR ALL TO authenticated USING (true) WITH CHECK (true);`

const formatDisplayDate = (dateStr: string): string => {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.slice(0, 10).split('-')
  if (!y || !m || !d) return dateStr
  return `${d}/${m}/${y}`
}

export const RevenueTab: React.FC<RevenueTabProps> = ({
  onEntriesLoaded,
  onTableStatusChange
}) => {
  const [entries, setEntries] = useState<RevenueEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [tableMissing, setTableMissing] = useState(false)
  const [copiedSql, setCopiedSql] = useState(false)

  // Bộ lọc & tìm kiếm
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('month')
  const [selectedMonth, setSelectedMonth] = useState('')
  const [modeFilter, setModeFilter] = useState<'all' | 'income' | 'expense'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  // Modal Form tách riêng Thu và Chi
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false)
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<RevenueEntry | null>(null)
  const [formDate, setFormDate] = useState(getLocalDateString())
  const [formTitle, setFormTitle] = useState('')
  const [formRevenue, setFormRevenue] = useState('')
  const [formCost, setFormCost] = useState('')
  const [formOrdersCount, setFormOrdersCount] = useState('1')
  const [formNote, setFormNote] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const onEntriesLoadedRef = useRef(onEntriesLoaded)
  const onTableStatusChangeRef = useRef(onTableStatusChange)
  onEntriesLoadedRef.current = onEntriesLoaded
  onTableStatusChangeRef.current = onTableStatusChange

  const isTableMissingError = (err: any): boolean => {
    const msg = (err?.message || '').toLowerCase()
    const code = err?.code || ''
    return (
      code === '42P01' ||
      code === 'PGRST205' ||
      msg.includes('does not exist') ||
      msg.includes('could not find the table')
    )
  }

  const fetchEntries = useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await withDbRetry<RevenueEntry[]>(() =>
        supabase
          .from('revenue_entries')
          .select('*')
          .order('entry_date', { ascending: false })
          .order('created_at', { ascending: false })
      )

      if (error) {
        if (isTableMissingError(error)) {
          setTableMissing(true)
          onTableStatusChangeRef.current?.(true)
          setEntries([])
          onEntriesLoadedRef.current?.([])
          return
        }
        throw error
      }

      setTableMissing(false)
      onTableStatusChangeRef.current?.(false)
      const list = (data || []) as RevenueEntry[]
      setEntries(list)
      onEntriesLoadedRef.current?.(list)
    } catch (err) {
      console.warn('Lỗi khi tải dữ liệu thu chi:', err)
      setEntries([])
      onEntriesLoadedRef.current?.([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchEntries()
  }, [fetchEntries])

  const handleOpenIncomeModal = () => {
    const today = getLocalDateString()
    setEditingEntry(null)
    setFormDate(today)
    setFormTitle('')
    setFormRevenue('')
    setFormCost('')
    setFormOrdersCount('1')
    setFormNote('')
    setIsExpenseModalOpen(false)
    setIsIncomeModalOpen(true)
  }

  const handleOpenExpenseModal = () => {
    const today = getLocalDateString()
    setEditingEntry(null)
    setFormDate(today)
    setFormTitle('')
    setFormRevenue('')
    setFormCost('')
    setFormOrdersCount('0')
    setFormNote('')
    setIsIncomeModalOpen(false)
    setIsExpenseModalOpen(true)
  }

  const handleOpenEditModal = (entry: RevenueEntry) => {
    setEditingEntry(entry)
    setFormDate(entry.entry_date?.slice(0, 10) || getLocalDateString())
    setFormTitle(entry.title || '')
    setFormRevenue(entry.revenue_amount ? String(entry.revenue_amount) : '')
    setFormCost(entry.cost_amount ? String(entry.cost_amount) : '')
    setFormOrdersCount(String(entry.orders_count ?? (entry.entry_mode === 'expense' ? 0 : 1)))
    setFormNote(entry.note || '')

    if (entry.entry_mode === 'expense') {
      setIsIncomeModalOpen(false)
      setIsExpenseModalOpen(true)
    } else {
      setIsExpenseModalOpen(false)
      setIsIncomeModalOpen(true)
    }
  }

  const hasLegacyCostOnIncome = Boolean(
    editingEntry && editingEntry.entry_mode !== 'expense' && Number(editingEntry.cost_amount) > 0
  )

  const persistEntry = async (
    payload: {
      entry_date: string
      entry_mode: RevenueEntryMode
      title: string
      revenue_amount: number
      cost_amount: number
      orders_count: number
      note: string | null
    },
    onSuccess: () => void
  ) => {
    setIsSaving(true)
    try {
      let saved: RevenueEntry

      if (editingEntry) {
        const { data, error } = await withDbRetry<RevenueEntry[]>(() =>
          supabase
            .from('revenue_entries')
            .update(payload)
            .eq('id', editingEntry.id)
            .select()
        )
        if (error) throw error
        saved = data && data[0] ? data[0] : { ...editingEntry, ...payload, note: payload.note || undefined }
      } else {
        const { data, error } = await withDbRetry<RevenueEntry[]>(() =>
          supabase
            .from('revenue_entries')
            .insert(payload)
            .select()
        )
        if (error) throw error
        if (!data || !data[0]) throw new Error('Không nhận được phản hồi từ Database.')
        saved = data[0]
      }

      setEntries((prev) => {
        const next = editingEntry
          ? prev.map((item) => (item.id === editingEntry.id ? saved : item))
          : [saved, ...prev]
        next.sort((a, b) => {
          const dDiff = (b.entry_date || '').localeCompare(a.entry_date || '')
          if (dDiff !== 0) return dDiff
          return (b.created_at || '').localeCompare(a.created_at || '')
        })
        onEntriesLoaded?.(next)
        return next
      })

      onSuccess()
    } catch (err: any) {
      console.error('Lỗi lưu bản ghi thu chi:', err)
      if (isTableMissingError(err)) {
        setTableMissing(true)
        onTableStatusChange?.(true)
        alert('Bảng revenue_entries chưa được tạo trên Supabase. Vui lòng chạy đoạn SQL hướng dẫn.')
      } else {
        alert(`Không thể lưu dữ liệu: ${err.message || 'Lỗi kết nối'}`)
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault()

    const revenueNum = parsePriceInput(formRevenue)
    const costNum = hasLegacyCostOnIncome ? parsePriceInput(formCost) : 0
    const ordersNum = Math.max(0, parseInt(formOrdersCount, 10) || 0)
    const resolvedTitle = formTitle.trim()

    if (!resolvedTitle) {
      alert('Vui lòng nhập nội dung doanh thu.')
      return
    }
    if (revenueNum <= 0) {
      alert('Vui lòng nhập số tiền thu về lớn hơn 0.')
      return
    }

    await persistEntry(
      {
        entry_date: formDate || getLocalDateString(),
        entry_mode: editingEntry?.entry_mode === 'daily' ? 'daily' : 'order',
        title: resolvedTitle,
        revenue_amount: revenueNum,
        cost_amount: costNum,
        orders_count: ordersNum,
        note: formNote.trim() || null
      },
      () => setIsIncomeModalOpen(false)
    )
  }

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault()

    const costNum = parsePriceInput(formCost)
    const resolvedTitle = formTitle.trim()

    if (!resolvedTitle) {
      alert('Vui lòng nhập nội dung chi nhập hàng.')
      return
    }
    if (costNum <= 0) {
      alert('Vui lòng nhập số tiền vốn chi ra lớn hơn 0.')
      return
    }

    await persistEntry(
      {
        entry_date: formDate || getLocalDateString(),
        entry_mode: 'expense',
        title: resolvedTitle,
        revenue_amount: 0,
        cost_amount: costNum,
        orders_count: 0,
        note: formNote.trim() || null
      },
      () => setIsExpenseModalOpen(false)
    )
  }

  const handleDeleteEntry = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa khoản thu/chi này?')) return

    const snapshot = entries
    setEntries((prev) => {
      const next = prev.filter((item) => item.id !== id)
      onEntriesLoaded?.(next)
      return next
    })

    try {
      const { error } = await supabase.from('revenue_entries').delete().eq('id', id)
      if (error) throw error
    } catch (err: any) {
      console.error('Lỗi khi xóa bản ghi thu chi:', err)
      setEntries(snapshot)
      onEntriesLoaded?.(snapshot)
      alert(`Không thể xóa: ${err.message || 'Lỗi kết nối'}`)
    }
  }

  // Lọc danh sách
  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (selectedMonth) {
        if (!entry.entry_date?.startsWith(selectedMonth)) return false
      } else if (!isDateStringWithinTimeframe(entry.entry_date, timeFilter)) {
        return false
      }

      if (modeFilter === 'income' && entry.entry_mode === 'expense') {
        return false
      }
      if (modeFilter === 'expense' && entry.entry_mode !== 'expense') {
        return false
      }

      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase()
        const matchTitle = (entry.title || '').toLowerCase().includes(q)
        const matchNote = (entry.note || '').toLowerCase().includes(q)
        if (!matchTitle && !matchNote) return false
      }

      return true
    })
  }, [entries, selectedMonth, timeFilter, modeFilter, searchTerm])

  // Thống kê theo bộ lọc hiện tại
  const summary = useMemo(() => {
    const totalRevenue = filteredEntries.reduce((s, e) => s + (Number(e.revenue_amount) || 0), 0)
    const totalCost = filteredEntries.reduce((s, e) => s + (Number(e.cost_amount) || 0), 0)
    const netProfit = totalRevenue - totalCost
    const totalOrders = filteredEntries.reduce(
      (s, e) => s + (e.entry_mode === 'expense' ? 0 : Number(e.orders_count) || 0),
      0
    )
    const profitMargin = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0

    return { totalRevenue, totalCost, netProfit, totalOrders, profitMargin }
  }, [filteredEntries])

  // Phân trang 10 dòng/trang
  const totalPages = Math.ceil(filteredEntries.length / ITEMS_PER_PAGE) || 1
  const paginatedEntries = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    return filteredEntries.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredEntries, currentPage])

  useEffect(() => {
    setCurrentPage(1)
  }, [selectedMonth, timeFilter, modeFilter, searchTerm])

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

  const handleExportCsv = () => {
    if (filteredEntries.length === 0) return

    const modeLabelMap: Record<RevenueEntryMode, string> = {
      order: 'Khoản Thu',
      daily: 'Khoản Thu',
      expense: 'Khoản Chi'
    }

    const escapeCsv = (val: string | number) => {
      const str = String(val ?? '')
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`
      }
      return str
    }

    const headers = ['Ngày', 'Loại', 'Nội dung', 'Số đơn', 'Doanh thu (VND)', 'Tiền vốn (VND)', 'Lợi nhuận (VND)', 'Ghi chú']
    const rows = filteredEntries.map((e) => {
      const rev = Number(e.revenue_amount) || 0
      const cost = Number(e.cost_amount) || 0
      return [
        formatDisplayDate(e.entry_date),
        modeLabelMap[e.entry_mode] || e.entry_mode,
        e.title,
        e.entry_mode === 'expense' ? 0 : e.orders_count,
        rev,
        cost,
        rev - cost,
        e.note || ''
      ]
        .map(escapeCsv)
        .join(',')
    })

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `so-thu-chi-${selectedMonth || getLocalDateString()}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SETUP_SQL)
      setCopiedSql(true)
      setTimeout(() => setCopiedSql(false), 2500)
    } catch {
      alert('Không thể sao chép tự động, vui lòng bôi đen và copy đoạn SQL bên dưới.')
    }
  }

  const previewRevenue = parsePriceInput(formRevenue)
  const previewCost = parsePriceInput(formCost)

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hướng dẫn tạo bảng nếu Supabase chưa có revenue_entries */}
      {tableMissing && (
        <div className="bg-amber-50 border border-amber-200 rounded-md p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-amber-950">
                  Cần tạo bảng <code className="bg-amber-100 px-1.5 py-0.5 rounded">revenue_entries</code> trên Supabase
                </h3>
                <p className="text-xs text-amber-800 mt-1">
                  Mở <strong>Supabase Dashboard → SQL Editor</strong>, dán đoạn SQL dưới đây rồi bấm <strong>Run</strong>, sau đó tải lại trang.
                </p>
              </div>
            </div>
            <button
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-md cursor-pointer shrink-0"
            >
              {copiedSql ? <Check size={13} /> : <Copy size={13} />}
              {copiedSql ? 'Đã copy SQL' : 'Copy SQL'}
            </button>
          </div>
          <pre className="bg-stone-950 text-stone-100 text-[11px] p-3.5 rounded-md overflow-x-auto leading-relaxed">
            {SETUP_SQL}
          </pre>
        </div>
      )}

      {/* Thanh hành động rút gọn còn 2 nút: Thu và Chi */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-md border border-stone-200 shadow-xs">
        <div>
          <h2 className="text-sm font-bold text-stone-900">Ghi nhận Doanh thu & Tiền vốn</h2>
          
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleOpenIncomeModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            <Plus size={14} />
            Thu
          </button>

          <button
            onClick={handleOpenExpenseModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-md text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            <PackagePlus size={14} />
            Chi
          </button>
        </div>
      </div>

      {/* 3 Thẻ tổng hợp Thu - Chi - Lợi nhuận */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-md border border-stone-200 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
              Tổng Doanh thu (Thu)
            </p>
            <h3 className="text-2xl font-bold text-emerald-700 mt-1">
              +{summary.totalRevenue.toLocaleString('vi-VN')}đ
            </h3>
            <p className="text-[11px] text-stone-500 mt-1">
              Tổng số đơn: <strong className="text-stone-800">{summary.totalOrders}</strong>
            </p>
          </div>
          <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp size={20} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-md border border-stone-200 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
              Tổng Tiền vốn (Chi)
            </p>
            <h3 className="text-2xl font-bold text-amber-700 mt-1">
              -{summary.totalCost.toLocaleString('vi-VN')}đ
            </h3>
            
          </div>
          <div className="w-11 h-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <TrendingDown size={20} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-md border border-stone-200 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
              Lợi nhuận (Thu - Chi)
            </p>
            <h3
              className={`text-2xl font-bold mt-1 ${
                summary.netProfit >= 0 ? 'text-stone-950' : 'text-rose-600'
              }`}
            >
              {summary.netProfit >= 0 ? '' : '-'}
              {Math.abs(summary.netProfit).toLocaleString('vi-VN')}đ
            </h3>
            <p className="text-[11px] text-stone-500 mt-1">
              {summary.totalRevenue > 0
                ? `Biên lợi nhuận: ${summary.profitMargin}%`
                : 'Chưa phát sinh doanh thu trong kỳ'}
            </p>
          </div>
          <div className="w-11 h-11 rounded-full bg-stone-100 text-stone-800 flex items-center justify-center shrink-0">
            <Wallet size={20} />
          </div>
        </div>
      </section>

      {/* Bộ lọc chi tiết */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Tìm kiếm */}
          <div className="relative w-full sm:w-60">
            <input
              type="text"
              placeholder="Tìm tên đơn, ghi chú..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs pl-8 pr-3 py-2 bg-white border border-stone-200 focus:border-stone-900 rounded-md focus:outline-hidden"
            />
            <Search size={14} className="absolute left-2.5 top-2.5 text-stone-400" />
          </div>

          {/* Mốc nhanh */}
          <div className="inline-flex rounded-md p-0.5 bg-stone-200/70 text-xs">
            {(
              [
                { id: 'today', label: 'Hôm nay' },
                { id: 'week', label: '7 ngày' },
                { id: 'month', label: '30 ngày' },
                { id: 'all', label: 'Tất cả' }
              ] as Array<{ id: TimeFilter; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setSelectedMonth('')
                  setTimeFilter(item.id)
                }}
                className={`px-2.5 py-1.5 rounded-sm font-medium transition-all cursor-pointer ${
                  !selectedMonth && timeFilter === item.id
                    ? 'bg-white text-stone-950 font-bold shadow-xs'
                    : 'text-stone-600 hover:text-stone-950'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Lọc theo tháng cụ thể */}
          <div className="flex items-center gap-1.5">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              title="Lọc theo tháng cụ thể"
              className="text-xs px-2.5 py-1.5 bg-white border border-stone-200 rounded-md text-stone-700 focus:outline-hidden cursor-pointer"
            />
            {selectedMonth && (
              <button
                onClick={() => setSelectedMonth('')}
                className="text-[11px] text-rose-600 hover:underline cursor-pointer"
              >
                Bỏ tháng
              </button>
            )}
          </div>

          {/* Lọc theo loại */}
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as 'all' | 'income' | 'expense')}
            className="text-xs px-2.5 py-2 bg-white border border-stone-200 rounded-md text-stone-800 focus:outline-hidden cursor-pointer"
          >
            <option value="all">Tất cả (Thu & Chi)</option>
            <option value="income">Khoản Thu</option>
            <option value="expense">Khoản Chi</option>
          </select>
        </div>

        <button
          onClick={handleExportCsv}
          disabled={filteredEntries.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 rounded-md text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 self-start xl:self-auto"
        >
          <Download size={14} />
          Xuất CSV
        </button>
      </div>

      {/* Bảng dữ liệu Thu - Chi */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-stone-400 text-sm gap-2 bg-white border border-stone-200 rounded-md">
          <Loader2 className="animate-spin text-stone-800" size={24} />
          Đang tải sổ thu chi...
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="text-center py-16 bg-white border border-stone-200 rounded-md px-4">
          <Wallet size={28} className="mx-auto text-stone-300 mb-2" />
          <p className="text-stone-500 text-sm font-serif italic">
            Chưa có khoản thu chi nào phù hợp với bộ lọc hiện tại
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              onClick={handleOpenIncomeModal}
              className="px-3.5 py-2 bg-emerald-600 text-white rounded-md text-xs font-semibold cursor-pointer"
            >
              + Ghi nhận Thu
            </button>
            <button
              onClick={handleOpenExpenseModal}
              className="px-3.5 py-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-md text-xs font-semibold cursor-pointer"
            >
              + Ghi nhận Chi
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-md overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 font-bold uppercase tracking-wider">
                  <th className="px-5 py-3.5 w-28">Ngày</th>
                  <th className="px-4 py-3.5 w-32">Loại</th>
                  <th className="px-4 py-3.5">Nội dung / Ghi chú</th>
                  <th className="px-4 py-3.5 w-20 text-center">Đơn</th>
                  <th className="px-4 py-3.5 w-32 text-right">Thu (VND)</th>
                  <th className="px-4 py-3.5 w-32 text-right">Chi (VND)</th>
                  <th className="px-4 py-3.5 w-32 text-right">Thu - Chi</th>
                  <th className="px-5 py-3.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {paginatedEntries.map((entry) => {
                  const rev = Number(entry.revenue_amount) || 0
                  const cost = Number(entry.cost_amount) || 0
                  const diff = rev - cost

                  return (
                    <tr key={entry.id} className="hover:bg-stone-50/60 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-stone-700 whitespace-nowrap">
                        {formatDisplayDate(entry.entry_date)}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {entry.entry_mode === 'expense' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/70">
                            <PackagePlus size={10} />
                            Khoản Chi
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                            <TrendingUp size={10} />
                            Khoản Thu
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-stone-900">{entry.title}</p>
                        {entry.note && (
                          <p className="text-[11px] text-stone-400 mt-0.5 line-clamp-1" title={entry.note}>
                            {entry.note}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-center text-stone-600 font-medium">
                        {entry.entry_mode === 'expense' ? '—' : entry.orders_count}
                      </td>

                      <td className="px-4 py-3.5 text-right font-semibold text-emerald-700 whitespace-nowrap">
                        {rev > 0 ? `+${rev.toLocaleString('vi-VN')}đ` : '—'}
                      </td>

                      <td className="px-4 py-3.5 text-right font-semibold text-amber-700 whitespace-nowrap">
                        {cost > 0 ? `-${cost.toLocaleString('vi-VN')}đ` : '—'}
                      </td>

                      <td
                        className={`px-4 py-3.5 text-right font-bold whitespace-nowrap ${
                          diff > 0
                            ? 'text-stone-950'
                            : diff < 0
                              ? 'text-rose-600'
                              : 'text-stone-400'
                        }`}
                      >
                        {diff > 0
                          ? `+${diff.toLocaleString('vi-VN')}đ`
                          : diff < 0
                            ? `-${Math.abs(diff).toLocaleString('vi-VN')}đ`
                            : '0đ'}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenEditModal(entry)}
                            className="p-1.5 text-stone-500 hover:text-stone-950 border border-stone-100 hover:border-stone-300 rounded-md bg-white transition-all cursor-pointer"
                            title="Sửa"
                          >
                            <Edit size={13} />
                          </button>
                          <button
                            onClick={() => handleDeleteEntry(entry.id)}
                            className="p-1.5 text-stone-400 hover:text-red-600 border border-stone-100 hover:border-red-200 rounded-md bg-white transition-all cursor-pointer"
                            title="Xóa"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-5 py-3.5 border-t border-stone-200 bg-stone-50 flex items-center justify-between text-xs text-stone-600">
              <span>
                Hiển thị {(currentPage - 1) * ITEMS_PER_PAGE + 1} -{' '}
                {Math.min(currentPage * ITEMS_PER_PAGE, filteredEntries.length)} trên{' '}
                {filteredEntries.length} bản ghi
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 border border-stone-200 rounded bg-white hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="px-2 font-medium">
                  Trang {currentPage} / {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 border border-stone-200 rounded bg-white hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* POPUP 1: GHI NHẬN / SỬA KHOẢN THU */}
      {isIncomeModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/50 backdrop-blur-xs p-4 sm:p-6 flex justify-center items-start sm:items-center">
            <div className="bg-white rounded-md w-full max-w-lg max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-3rem)] shadow-2xl flex flex-col overflow-hidden my-auto">
              <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between shrink-0 bg-white">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <h3 className="text-base font-medium font-serif tracking-wide text-stone-950">
                    {editingEntry ? 'Chỉnh sửa khoản Thu' : 'Ghi nhận khoản Thu'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsIncomeModalOpen(false)}
                  className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveIncome} className="flex flex-col flex-1 min-h-0">
                <div className="p-6 space-y-4 overflow-y-auto flex-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                        Ngày ghi nhận
                      </label>
                      <input
                        type="date"
                        required
                        value={formDate}
                        onChange={(e) => setFormDate(e.target.value)}
                        className="w-full text-sm px-3.5 py-2.5 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                        Số lượng đơn
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formOrdersCount}
                        onChange={(e) => setFormOrdersCount(e.target.value)}
                        className="w-full text-sm px-3.5 py-2.5 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                      Nội dung doanh thu
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ví dụ: Chị Lan - Bình tulip lụa hoặc Doanh thu ngày 28/11"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      className="w-full text-sm px-3.5 py-2.5 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                      Số tiền thu về (VND)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ví dụ: 550000 hoặc 550k"
                      value={formRevenue}
                      onChange={(e) => setFormRevenue(e.target.value)}
                      className="w-full text-sm px-3.5 py-2.5 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden"
                    />
                    {formRevenue && (
                      <span className="text-[10px] text-emerald-700 mt-1 block font-semibold">
                        = +{previewRevenue.toLocaleString('vi-VN')}đ
                      </span>
                    )}
                  </div>

                  {hasLegacyCostOnIncome && (
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                        Tiền vốn đã gắn kèm (dữ liệu cũ)
                      </label>
                      <input
                        type="text"
                        value={formCost}
                        onChange={(e) => setFormCost(e.target.value)}
                        className="w-full text-sm px-3.5 py-2.5 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                      Ghi chú thêm (Không bắt buộc)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Ví dụ: Khách chuyển khoản, giao ship nội thành..."
                      value={formNote}
                      onChange={(e) => setFormNote(e.target.value)}
                      className="w-full text-sm px-3.5 py-2 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden resize-none"
                    />
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-stone-100 flex justify-end gap-3 shrink-0 bg-stone-50/60">
                  <button
                    type="button"
                    onClick={() => setIsIncomeModalOpen(false)}
                    className="py-2 px-4 bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 rounded-sm text-xs font-semibold cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 py-2 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        Đang lưu...
                      </>
                    ) : (
                      <>
                        <Save size={13} />
                        {editingEntry ? 'Cập nhật Thu' : 'Lưu khoản Thu'}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* POPUP 2: GHI NHẬN / SỬA KHOẢN CHI (TIỀN VỐN) */}
      {isExpenseModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/50 backdrop-blur-xs p-4 sm:p-6 flex justify-center items-start sm:items-center">
            <div className="bg-white rounded-md w-full max-w-lg max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-3rem)] shadow-2xl flex flex-col overflow-hidden my-auto">
              <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between shrink-0 bg-white">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <h3 className="text-base font-medium font-serif tracking-wide text-stone-950">
                    {editingEntry ? 'Chỉnh sửa khoản Chi' : 'Ghi nhận khoản Chi (Tiền vốn)'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveExpense} className="flex flex-col flex-1 min-h-0">
                <div className="p-6 space-y-4 overflow-y-auto flex-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                      Ngày chi tiền
                    </label>
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full text-sm px-3.5 py-2.5 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                      Nội dung chi nhập hàng
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ví dụ: Nhập lô hoa lụa + bình gốm tháng 11"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      className="w-full text-sm px-3.5 py-2.5 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                      Số tiền vốn chi ra (VND)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ví dụ: 3500000 hoặc 3500k"
                      value={formCost}
                      onChange={(e) => setFormCost(e.target.value)}
                      className="w-full text-sm px-3.5 py-2.5 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden"
                    />
                    {formCost && (
                      <span className="text-[10px] text-amber-700 mt-1 block font-semibold">
                        = -{previewCost.toLocaleString('vi-VN')}đ
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                      Ghi chú thêm (Không bắt buộc)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Ví dụ: Nguồn nhập sỉ, phụ kiện giấy gói, phí vận chuyển lô hàng..."
                      value={formNote}
                      onChange={(e) => setFormNote(e.target.value)}
                      className="w-full text-sm px-3.5 py-2 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden resize-none"
                    />
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-stone-100 flex justify-end gap-3 shrink-0 bg-stone-50/60">
                  <button
                    type="button"
                    onClick={() => setIsExpenseModalOpen(false)}
                    className="py-2 px-4 bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 rounded-sm text-xs font-semibold cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 py-2 px-5 bg-amber-600 hover:bg-amber-700 text-white rounded-sm text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        Đang lưu...
                      </>
                    ) : (
                      <>
                        <Save size={13} />
                        {editingEntry ? 'Cập nhật Chi' : 'Lưu khoản Chi'}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
