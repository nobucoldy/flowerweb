import React, { useState, useEffect, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import {
  Plus,
  Edit,
  Trash2,
  Upload,
  X,
  Loader2,
  Save,
  Images,
  Pin,
  PinOff,
  RefreshCw,
  ExternalLink,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'
import { supabase, supabaseAdmin, uploadStorageImage } from '../../../lib/supabaseClient'
import type { ShopShowcase } from '../types'
import { compressImage, validateImageFile } from '../../../lib/imageUtils'

interface ShowcaseTabProps {
  onShowcaseCountChange?: (count: number) => void
}

const ITEMS_PER_PAGE = 8

export const ShowcaseTab: React.FC<ShowcaseTabProps> = ({ onShowcaseCountChange }) => {
  const [showcases, setShowcases] = useState<ShopShowcase[]>([])
  const [loadingShowcases, setLoadingShowcases] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)

  const [isShowcaseModalOpen, setIsShowcaseModalOpen] = useState(false)
  const [editingShowcase, setEditingShowcase] = useState<ShopShowcase | null>(null)
  const [scTitle, setScTitle] = useState('')
  const [scIsPinned, setScIsPinned] = useState(false)
  const [scImagePreview, setScImagePreview] = useState<string | null>(null)
  const [scSelectedFile, setScSelectedFile] = useState<File | null>(null)
  const [isSavingShowcase, setIsSavingShowcase] = useState(false)
  const [pinningShowcaseId, setPinningShowcaseId] = useState<string | null>(null)
  const scFileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchShowcases()
  }, [])

  const fetchShowcases = async () => {
    setLoadingShowcases(true)
    try {
      const { data, error } = await supabase
        .from('shop_showcase')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
      if (error) throw error
      if (data) {
        const list = data as ShopShowcase[]
        setShowcases(list)
        onShowcaseCountChange?.(list.length)
      }
    } catch (err) {
      console.warn('Lỗi lấy danh sách ảnh thực tế từ Supabase:', err)
      setShowcases([])
      onShowcaseCountChange?.(0)
    } finally {
      setLoadingShowcases(false)
    }
  }

  const totalPages = Math.ceil(showcases.length / ITEMS_PER_PAGE) || 1
  const paginatedShowcases = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    return showcases.slice(start, start + ITEMS_PER_PAGE)
  }, [showcases, currentPage])

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

  const handleOpenShowcaseModal = (item?: ShopShowcase) => {
    if (item) {
      setEditingShowcase(item)
      setScTitle(item.title)
      setScIsPinned(item.is_pinned || false)
      setScImagePreview(item.image_url)
      setScSelectedFile(null)
    } else {
      setEditingShowcase(null)
      setScTitle('')
      setScIsPinned(false)
      setScImagePreview(null)
      setScSelectedFile(null)
    }
    setIsShowcaseModalOpen(true)
  }

  const handleShowcaseImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      const validation = validateImageFile(file)
      if (!validation.valid) {
        alert(validation.error)
        e.target.value = ''
        return
      }
      setScSelectedFile(file)
      try {
        const compressed = await compressImage(file, 1400, 1400, 0.8)
        setScImagePreview(compressed)
      } catch {
        const reader = new FileReader()
        reader.onloadend = () => setScImagePreview(reader.result as string)
        reader.readAsDataURL(file)
      }
    }
  }

  const handleSaveShowcase = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!scImagePreview) {
      alert('Vui lòng chọn ảnh hoa thực tế.')
      return
    }

    setIsSavingShowcase(true)
    try {
      let finalImageUrl = scImagePreview

      if (scSelectedFile) {
        const upUrl = await uploadStorageImage(scSelectedFile, 'showcase')
        if (upUrl) {
          finalImageUrl = upUrl
        } else {
          finalImageUrl = await compressImage(scSelectedFile, 1200, 1200, 0.8)
        }
      }

      const showcasePayload = {
        title: scTitle.trim(),
        customer_name: '',
        review_text: '',
        rating: 5,
        is_pinned: scIsPinned,
        image_url: finalImageUrl
      }

      let savedItem: ShopShowcase

      if (editingShowcase) {
        const { data, error } = await supabaseAdmin
          .from('shop_showcase')
          .upsert({ ...showcasePayload, id: editingShowcase.id }, { onConflict: 'id' })
          .select()

        if (error) {
          console.error('Lỗi Supabase khi cập nhật ảnh thực tế:', error)
          throw new Error(error.message)
        }

        savedItem = data && data[0] ? (data[0] as ShopShowcase) : { ...editingShowcase, ...showcasePayload }
      } else {
        const { data, error } = await supabaseAdmin
          .from('shop_showcase')
          .insert([showcasePayload])
          .select()

        if (error) {
          console.error('Lỗi Supabase khi đăng ảnh thực tế:', error)
          throw new Error(error.message)
        }

        if (data && data[0]) {
          savedItem = data[0] as ShopShowcase
        } else {
          throw new Error('Không nhận được dữ liệu phản hồi từ Database.')
        }
      }

      setShowcases((prev) => {
        let next: ShopShowcase[]
        if (editingShowcase) {
          next = prev.map((s) => (s.id === editingShowcase.id ? { ...s, ...savedItem } : s))
        } else {
          next = [savedItem, ...prev]
        }
        onShowcaseCountChange?.(next.length)
        return next
      })

      setIsShowcaseModalOpen(false)
      alert(editingShowcase ? 'Đã cập nhật ảnh hoa thực tế thành công!' : 'Đã đăng ảnh hoa thực tế thành công!')
    } catch (err: any) {
      alert(`Lỗi khi lưu ảnh & review: ${err.message || 'Vui lòng thử lại'}`)
    } finally {
      setIsSavingShowcase(false)
    }
  }

  const handleTogglePinShowcase = async (id: string, currentPinStatus?: boolean) => {
    setPinningShowcaseId(id)

    setShowcases((prev) => {
      const updated = prev.map((s) => (s.id === id ? { ...s, is_pinned: !currentPinStatus } : s))
      return updated.sort((a, b) => (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0))
    })

    try {
      const { error } = await supabaseAdmin
        .from('shop_showcase')
        .update({ is_pinned: !currentPinStatus })
        .eq('id', id)

      if (error) {
        console.error('Lỗi ghim showcase:', error)
        alert(`Không thể lưu trạng thái ghim: ${error.message}`)
      }
    } catch (err: any) {
      console.warn('Lỗi ghim showcase:', err)
      alert(`Lỗi: ${err.message || 'Không thể cập nhật'}`)
    } finally {
      setPinningShowcaseId(null)
    }
  }

  const handleDeleteShowcase = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa ảnh hoa này?')) return

    setShowcases((prev) => {
      const next = prev.filter((sc) => sc.id !== id)
      onShowcaseCountChange?.(next.length)
      return next
    })

    try {
      const { error } = await supabaseAdmin.from('shop_showcase').delete().eq('id', id)
      if (error) {
        console.error('Lỗi khi xóa showcase:', error)
        alert(`Không thể xóa khỏi Database: ${error.message}`)
      } else {
        alert('Đã xóa ảnh hoa thực tế thành công!')
      }
    } catch (err) {
      console.error('Lỗi xóa showcase:', err)
    }
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Thanh công cụ gọn */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-md border border-stone-200 shadow-xs">
        <div className="flex items-center gap-2.5 flex-wrap text-xs text-stone-500">
          <span>
            Tổng cộng <strong className="text-stone-900">{showcases.length}</strong> ảnh thực tế
          </span>
          <span className="text-stone-300">•</span>
          <a
            href="/showcase"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-rose-700 hover:underline"
          >
            Xem trang khách <ExternalLink size={11} />
          </a>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={fetchShowcases}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-stone-200 hover:bg-stone-50 text-stone-600 hover:text-stone-950 rounded-md text-xs font-medium cursor-pointer transition-colors"
          >
            <RefreshCw size={13} />
            Tải lại
          </button>
          <button
            onClick={() => handleOpenShowcaseModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-stone-950 hover:bg-stone-800 text-stone-50 rounded-md text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus size={14} /> Thêm ảnh
          </button>
        </div>
      </div>

      {loadingShowcases ? (
        <div className="py-16 flex flex-col items-center justify-center text-stone-400 text-xs gap-2 bg-white border border-stone-200 rounded-md">
          <Loader2 className="animate-spin text-stone-800" size={22} />
          Đang tải danh sách ảnh...
        </div>
      ) : showcases.length === 0 ? (
        <div className="text-center py-14 bg-white border border-stone-200 rounded-md p-6">
          <Images size={28} className="mx-auto text-stone-300 mb-2" />
          <p className="text-stone-400 text-xs font-serif italic mb-3">
            Chưa có ảnh hoa thực tế nào được tải lên.
          </p>
          <button
            onClick={() => handleOpenShowcaseModal()}
            className="px-3.5 py-2 bg-stone-950 text-stone-50 rounded-md text-xs font-semibold cursor-pointer"
          >
            + Thêm ảnh đầu tiên
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {paginatedShowcases.map((sc) => (
              <div
                key={sc.id}
                className="bg-white border border-stone-200 rounded-md overflow-hidden shadow-xs flex flex-col"
              >
                <div className="relative aspect-[4/5] bg-stone-100 overflow-hidden">
                  <img
                    src={sc.image_url}
                    alt={sc.title || 'Ảnh hoa thực tế'}
                    className="w-full h-full object-cover object-center"
                    loading="lazy"
                  />
                  {sc.is_pinned && (
                    <span className="absolute top-2 left-2 bg-rose-600 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-xs shadow-xs flex items-center gap-1">
                      <Pin size={10} /> Ghim
                    </span>
                  )}
                </div>

                <div className="p-2.5 flex-grow flex flex-col justify-between">
                  <p className="font-medium text-xs text-stone-800 truncate" title={sc.title}>
                    {sc.title || <span className="text-stone-400 italic font-normal">(Chưa có mô tả)</span>}
                  </p>

                  <div className="pt-2 border-t border-stone-100 flex items-center justify-between mt-2 text-xs">
                    <button
                      disabled={pinningShowcaseId === sc.id}
                      onClick={() => handleTogglePinShowcase(sc.id, sc.is_pinned)}
                      className={`flex items-center gap-1 px-2 py-1 rounded-sm text-[11px] font-medium cursor-pointer transition-colors disabled:opacity-60 ${
                        sc.is_pinned
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {pinningShowcaseId === sc.id ? (
                        <Loader2 size={11} className="animate-spin text-stone-600" />
                      ) : sc.is_pinned ? (
                        <PinOff size={11} />
                      ) : (
                        <Pin size={11} />
                      )}
                      {sc.is_pinned ? 'Bỏ ghim' : 'Ghim'}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenShowcaseModal(sc)}
                        className="p-1 text-stone-500 hover:text-stone-950 border border-stone-100 hover:border-stone-300 rounded-sm cursor-pointer transition-colors"
                        title="Sửa ảnh / mô tả"
                      >
                        <Edit size={13} />
                      </button>
                      <button
                        onClick={() => handleDeleteShowcase(sc.id)}
                        className="p-1 text-stone-400 hover:text-rose-600 border border-stone-100 hover:border-rose-200 rounded-sm cursor-pointer transition-colors"
                        title="Xóa ảnh"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="px-4 py-3 bg-white border border-stone-200 rounded-md flex items-center justify-between text-xs text-stone-600 shadow-xs">
              <span>
                Hiển thị {(currentPage - 1) * ITEMS_PER_PAGE + 1} -{' '}
                {Math.min(currentPage * ITEMS_PER_PAGE, showcases.length)} / {showcases.length} ảnh
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1 border border-stone-200 rounded bg-white hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="px-2 font-medium">
                  Trang {currentPage} / {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1 border border-stone-200 rounded bg-white hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL THÊM / SỬA ẢNH HOA THỰC TẾ */}
      {isShowcaseModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/50 backdrop-blur-xs p-4 sm:p-6 flex justify-center items-start sm:items-center">
            <div className="bg-white rounded-md w-full max-w-lg max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-3rem)] shadow-2xl flex flex-col overflow-hidden my-auto">
              <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between shrink-0 bg-white">
                <h3 className="text-base font-medium font-serif tracking-wide text-stone-950">
                  {editingShowcase ? 'Chỉnh sửa ảnh hoa thực tế' : 'Thêm ảnh hoa thực tế mới'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsShowcaseModalOpen(false)}
                  className="p-1 rounded-full text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveShowcase} className="flex flex-col flex-1 min-h-0">
                <div className="p-6 space-y-4 overflow-y-auto flex-1">
                  <div>
                    <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                      Ảnh hoa thực tế <span className="text-rose-600">*</span>
                    </label>
                    <div
                      onClick={() => scFileInputRef.current?.click()}
                      className="border-2 border-dashed border-stone-200 hover:border-stone-400 rounded-md p-4 text-center cursor-pointer transition-colors bg-stone-50"
                    >
                      {scImagePreview ? (
                        <div className="relative max-h-52 mx-auto overflow-hidden rounded">
                          <img
                            src={scImagePreview}
                            alt="Preview"
                            className="w-full h-auto max-h-52 object-contain mx-auto"
                          />
                          <span className="absolute bottom-2 right-2 bg-stone-900/80 text-white text-[10px] px-2 py-0.5 rounded">
                            Bấm để chọn ảnh khác
                          </span>
                        </div>
                      ) : (
                        <div className="py-5 flex flex-col items-center text-stone-400">
                          <Upload size={22} className="mb-1.5" />
                          <p className="text-xs font-medium text-stone-600">Bấm để tải ảnh từ máy tính</p>
                          <p className="text-[10px] text-stone-400">JPG, PNG, WEBP</p>
                        </div>
                      )}
                      <input
                        ref={scFileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleShowcaseImageChange}
                        onClick={(e) => {
                          e.stopPropagation()
                          ;(e.target as HTMLInputElement).value = ''
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wider mb-1">
                      Hoặc dán URL ảnh trực tiếp
                    </label>
                    <input
                      type="url"
                      placeholder="https://images.unsplash.com/..."
                      value={scImagePreview && !scImagePreview.startsWith('data:') ? scImagePreview : ''}
                      onChange={(e) => {
                        setScImagePreview(e.target.value)
                        setScSelectedFile(null)
                      }}
                      className="w-full text-sm px-3.5 py-2 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wider mb-1">
                      Đoạn mô tả nhỏ phía trên ảnh{' '}
                      <span className="text-stone-400 font-normal lowercase">(không bắt buộc)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Ví dụ: Bó hoa hồng lụa Rosy Ohara sang trọng"
                      value={scTitle}
                      onChange={(e) => setScTitle(e.target.value)}
                      className="w-full text-sm px-3.5 py-2 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden"
                    />
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={scIsPinned}
                      onChange={(e) => setScIsPinned(e.target.checked)}
                      className="rounded text-stone-900 focus:ring-0"
                    />
                    <span className="text-xs font-semibold text-stone-700">Ghim ảnh này lên vị trí đầu trang</span>
                  </label>
                </div>

                <div className="px-6 py-4 border-t border-stone-100 flex justify-end gap-3 shrink-0 bg-stone-50/60">
                  <button
                    type="button"
                    onClick={() => setIsShowcaseModalOpen(false)}
                    className="py-2 px-4 bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 rounded-sm text-xs font-semibold cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingShowcase}
                    className="flex items-center gap-1.5 py-2 px-5 bg-stone-950 hover:bg-stone-800 text-stone-50 rounded-sm text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                  >
                    {isSavingShowcase ? (
                      <>
                        <Loader2 size={12} className="animate-spin" /> Đang lưu...
                      </>
                    ) : (
                      <>
                        <Save size={12} /> {editingShowcase ? 'Cập nhật' : 'Đăng ảnh'}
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
