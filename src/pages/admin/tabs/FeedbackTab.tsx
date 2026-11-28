import React, { useState, useEffect, useMemo } from 'react'
import { Mail, Star, Trash2, Loader2, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react'
import { supabase, supabaseAdmin } from '../../../lib/supabaseClient'
import type { AnonymousFeedback } from '../types'

interface FeedbackTabProps {
  onFeedbackCountsChange?: (total: number, unread: number) => void
}

export const FeedbackTab: React.FC<FeedbackTabProps> = ({ onFeedbackCountsChange }) => {
  const [feedbacks, setFeedbacks] = useState<AnonymousFeedback[]>([])
  const [loadingFeedbacks, setLoadingFeedbacks] = useState(false)
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [currentPage, setCurrentPage] = useState(1)
  const ITEMS_PER_PAGE = 8

  useEffect(() => {
    fetchFeedbacks()
  }, [])

  const updateCounts = (list: AnonymousFeedback[]) => {
    const unread = list.filter(f => !f.is_read).length
    onFeedbackCountsChange?.(list.length, unread)
  }

  const fetchFeedbacks = async () => {
    setLoadingFeedbacks(true)
    try {
      const { data, error } = await supabase
        .from('anonymous_feedback')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      if (data) {
        const list = data as AnonymousFeedback[]
        setFeedbacks(list)
        updateCounts(list)
      }
    } catch (err) {
      console.warn('Lỗi lấy danh sách góp ý từ Supabase:', err)
      setFeedbacks([])
      updateCounts([])
    } finally {
      setLoadingFeedbacks(false)
    }
  }

  const handleToggleFeedbackRead = async (id: string, currentStatus: boolean) => {
    // Optimistic UI update
    setFeedbacks(prev => {
      const next = prev.map(f => f.id === id ? { ...f, is_read: !currentStatus } : f)
      updateCounts(next)
      return next
    })

    try {
      const { error } = await supabaseAdmin
        .from('anonymous_feedback')
        .update({ is_read: !currentStatus })
        .eq('id', id)

      if (error) {
        console.error('Lỗi Supabase khi cập nhật trạng thái đọc feedback:', error)
        alert(`Không thể lưu trạng thái vào Database: ${error.message}`)
      }
    } catch (err: any) {
      console.warn('Lỗi cập nhật trạng thái đọc feedback:', err)
      alert(`Lỗi: ${err.message || 'Không thể cập nhật'}`)
    }
  }

  const handleDeleteFeedback = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa tin nhắn góp ý này?')) return

    // Optimistic UI update
    setFeedbacks(prev => {
      const next = prev.filter(f => f.id !== id)
      updateCounts(next)
      return next
    })

    try {
      const { error } = await supabaseAdmin.from('anonymous_feedback').delete().eq('id', id)
      if (error) {
        console.error('Lỗi khi xóa feedback khỏi Database:', error)
        alert(`Không thể xóa khỏi Database: ${error.message}`)
      }
    } catch (err) {
      console.error('Lỗi xóa feedback:', err)
    }
  }

  const unreadFeedbackCount = feedbacks.filter(f => !f.is_read).length
  const filteredFeedbacks = useMemo(
    () =>
      feedbacks.filter(f => {
        if (feedbackFilter === 'unread') return !f.is_read
        if (feedbackFilter === 'read') return f.is_read
        return true
      }),
    [feedbacks, feedbackFilter]
  )

  const totalPages = Math.ceil(filteredFeedbacks.length / ITEMS_PER_PAGE) || 1
  const paginatedFeedbacks = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    return filteredFeedbacks.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredFeedbacks, currentPage])

  useEffect(() => {
    setCurrentPage(1)
  }, [feedbackFilter])

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Thanh lọc & Tải lại gọn */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-md border border-stone-200 shadow-xs">
        <div className="inline-flex rounded-md p-0.5 bg-stone-100 text-xs self-start">
          <button
            onClick={() => setFeedbackFilter('all')}
            className={`px-3 py-1.5 rounded-sm font-medium transition-all cursor-pointer ${
              feedbackFilter === 'all' ? 'bg-white text-stone-900 font-bold shadow-xs' : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            Tất cả ({feedbacks.length})
          </button>
          <button
            onClick={() => setFeedbackFilter('unread')}
            className={`px-3 py-1.5 rounded-sm font-medium transition-all cursor-pointer ${
              feedbackFilter === 'unread' ? 'bg-white text-rose-700 font-bold shadow-xs' : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            Chưa đọc ({unreadFeedbackCount})
          </button>
          <button
            onClick={() => setFeedbackFilter('read')}
            className={`px-3 py-1.5 rounded-sm font-medium transition-all cursor-pointer ${
              feedbackFilter === 'read' ? 'bg-white text-stone-900 font-bold shadow-xs' : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            Đã đọc ({feedbacks.length - unreadFeedbackCount})
          </button>
        </div>

        <button
          onClick={fetchFeedbacks}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-stone-200 hover:bg-stone-50 text-stone-600 hover:text-stone-950 rounded-md text-xs font-medium cursor-pointer transition-colors self-start sm:self-auto"
        >
          <RefreshCw size={13} />
          Tải lại
        </button>
      </div>

      {loadingFeedbacks ? (
        <div className="py-16 flex flex-col items-center justify-center text-stone-400 text-xs gap-2 bg-white border border-stone-200 rounded-md">
          <Loader2 className="animate-spin text-stone-800" size={22} />
          Đang tải hòm thư...
        </div>
      ) : filteredFeedbacks.length === 0 ? (
        <div className="text-center py-14 bg-white border border-stone-200 rounded-md">
          <Mail size={28} className="mx-auto text-stone-300 mb-2" />
          <p className="text-stone-400 text-xs font-serif italic">
            Không có tin nhắn góp ý nào {feedbackFilter !== 'all' ? 'phù hợp bộ lọc' : 'trong hòm thư'}.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-md shadow-xs overflow-hidden">
          <div className="divide-y divide-stone-100">
            {paginatedFeedbacks.map((fb) => (
              <div
                key={fb.id}
                className={`px-4 py-3.5 transition-colors ${
                  !fb.is_read ? 'bg-rose-50/35' : 'hover:bg-stone-50/60'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {!fb.is_read && (
                      <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" title="Tin nhắn chưa đọc" />
                    )}
                    <span className="font-semibold text-[11px] text-stone-800 bg-stone-100 px-2 py-0.5 rounded-sm">
                      {fb.sender_tag || 'Khách ẩn danh'}
                    </span>
                    {fb.rating && (
                      <div className="flex items-center text-amber-400">
                        {[...Array(fb.rating)].map((_, i) => (
                          <Star key={i} size={11} className="fill-current" />
                        ))}
                      </div>
                    )}
                    <span className="text-[11px] text-stone-400">
                      {new Date(fb.created_at).toLocaleString('vi-VN')}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleToggleFeedbackRead(fb.id, fb.is_read)}
                      className={`px-2.5 py-1 rounded-sm text-[11px] font-medium cursor-pointer transition-colors ${
                        fb.is_read
                          ? 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                          : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                      }`}
                    >
                      {fb.is_read ? 'Đánh dấu chưa đọc' : '✓ Đã đọc'}
                    </button>
                    <button
                      onClick={() => handleDeleteFeedback(fb.id)}
                      className="p-1.5 text-stone-400 hover:text-rose-600 border border-transparent hover:border-rose-200 rounded-sm transition-colors cursor-pointer"
                      title="Xóa tin nhắn"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <p className="text-xs sm:text-[13px] text-stone-700 leading-relaxed mt-2 whitespace-pre-line">
                  {fb.content}
                </p>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-stone-200 bg-stone-50 flex items-center justify-between text-xs text-stone-600">
              <span>
                Hiển thị {(currentPage - 1) * ITEMS_PER_PAGE + 1} -{' '}
                {Math.min(currentPage * ITEMS_PER_PAGE, filteredFeedbacks.length)} / {filteredFeedbacks.length} tin nhắn
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  className="p-1 border border-stone-200 rounded bg-white hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="px-2 font-medium">
                  Trang {currentPage} / {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  className="p-1 border border-stone-200 rounded bg-white hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
