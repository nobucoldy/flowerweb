import React, { useState, useEffect } from 'react'
import { Save, Loader2 } from 'lucide-react'
import { useSettingsStore } from '../../../store/useSettingsStore'

export const SettingsTab: React.FC = () => {
  const { settings, fetchSettings, updateSetting } = useSettingsStore()

  const [zaloPhone, setZaloPhone] = useState('')
  const [hotline, setHotline] = useState('')
  const [shopName, setShopName] = useState('')
  const [shopAddress, setShopAddress] = useState('')
  const [messageTemplate, setMessageTemplate] = useState('')
  const [isSavingSettings, setIsSavingSettings] = useState(false)
  const [settingsSuccess, setSettingsSuccess] = useState(false)

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  useEffect(() => {
    const rawZalo = settings.zalo_phone
    const finalZalo = (!rawZalo || rawZalo === '0900000000') ? '0363645261' : rawZalo
    const rawHotline = settings.hotline
    const finalHotline = (!rawHotline || rawHotline === '0900000000') ? '0363645261' : rawHotline

    setZaloPhone(finalZalo)
    setHotline(finalHotline)
    setShopName(settings.shop_name || 'Que Anh Flower')
    setShopAddress(
      settings.shop_address && !settings.shop_address.includes('Doãn Kế Thiện') && settings.shop_address !== 'Địa chỉ shop'
        ? settings.shop_address 
        : 'Đình So, Hưng Đạo, Hà Nội'
    )
    setMessageTemplate(settings.message_template || '')
  }, [settings])

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSavingSettings(true)
    setSettingsSuccess(false)

    try {
      await Promise.all([
        updateSetting('zalo_phone', zaloPhone.trim()),
        updateSetting('hotline', hotline.trim()),
        updateSetting('shop_name', shopName.trim()),
        updateSetting('shop_address', shopAddress.trim()),
        updateSetting('message_template', messageTemplate.trim())
      ])
      setSettingsSuccess(true)
      setTimeout(() => setSettingsSuccess(false), 4000)
    } catch (err) {
      console.error('Lỗi khi lưu cài đặt:', err)
      alert('Có lỗi xảy ra khi lưu cài đặt. Vui lòng thử lại.')
    } finally {
      setIsSavingSettings(false)
    }
  }

  return (
    <div className="max-w-3xl bg-white border border-stone-200 rounded-md shadow-xs overflow-hidden animate-fade-in">
      <div className="px-5 py-3.5 border-b border-stone-100 flex items-center justify-between">
        <h2 className="text-sm font-bold text-stone-900">
          Thông tin liên hệ &amp; Cấu hình đặt hàng
        </h2>
        {settingsSuccess && (
          <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-sm text-emerald-700 text-[11px] font-semibold">
            Đã lưu cấu hình thành công!
          </span>
        )}
      </div>

      <form onSubmit={handleSaveSettings}>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1">
                Tên cửa hàng
              </label>
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden transition-all"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1">
                Địa chỉ cửa hàng
              </label>
              <input
                type="text"
                required
                value={shopAddress}
                onChange={(e) => setShopAddress(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1">
                Số Zalo nhận đơn
              </label>
              <input
                type="text"
                required
                placeholder="Ví dụ: 0363645261"
                value={zaloPhone}
                onChange={(e) => setZaloPhone(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden transition-all"
              />
              <p className="mt-1 text-[10px] text-stone-400">
                Link mở: <span className="font-mono">zalo.me/{zaloPhone}</span>
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1">
                Số Hotline gọi trực tiếp
              </label>
              <input
                type="text"
                required
                placeholder="Ví dụ: 0363645261"
                value={hotline}
                onChange={(e) => setHotline(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden transition-all"
              />
              <p className="mt-1 text-[10px] text-stone-400">
                Hiển thị ở nút gọi nổi &amp; đầu trang
              </p>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1">
              Mẫu lời chào đầu đơn hàng
            </label>
            <textarea
              required
              rows={2}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              className="w-full text-xs sm:text-sm px-3 py-2 bg-stone-50 border border-stone-200 focus:border-stone-900 rounded-sm focus:outline-hidden transition-all resize-none"
            />
            <p className="mt-1 text-[10px] text-stone-400">
              Dòng đầu tiên trong tin nhắn copy đơn hàng khi khách gửi qua Zalo.
            </p>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-stone-100 bg-stone-50/60 flex justify-end">
          <button
            type="submit"
            disabled={isSavingSettings}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-5 bg-stone-950 hover:bg-stone-800 text-stone-50 rounded-sm text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
          >
            {isSavingSettings ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                Đang lưu...
              </>
            ) : (
              <>
                <Save size={13} />
                Lưu cấu hình
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
