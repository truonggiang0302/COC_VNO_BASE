'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import {
  ChevronDown,
  Dices,
  Home,
  Info,
  KeyRound,
  Loader2,
  LogOut,
  Menu,
  Settings,
  Swords,
  X,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import type { UserRole } from '@/types'
import { cn } from '@/lib/cn'

export interface HeaderUser {
  email: string
  displayName: string
  role: UserRole
}

const NAV_ITEMS = [
  { href: '/', label: 'Trang chủ', icon: Home },
  { href: '/about', label: 'Giới thiệu', icon: Info },
  { href: '/lucky-number', label: 'Giải đấu CWL', icon: Dices },
  { href: '/team-battle', label: 'Đấu tổ đội', icon: Swords },
] as const

export default function HeaderClient({ user }: { user: HeaderUser | null }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [showChangePw, setShowChangePw] = useState(false)
  const [changingPw, setChangingPw] = useState(false)
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)

  const handleChangePassword = async () => {
    if (newPw.length < 6) {
      toast.error('Mật khẩu phải có ít nhất 6 ký tự')
      return
    }
    if (newPw !== confirmPw) {
      toast.error('Mật khẩu nhập lại không khớp')
      return
    }
    setChangingPw(true)
    const { error } = await supabase.auth.updateUser({ password: newPw })
    if (error) {
      toast.error('Đổi mật khẩu thất bại: ' + error.message)
    } else {
      toast.success('Đã đổi mật khẩu thành công!')
      setShowChangePw(false)
      setNewPw('')
      setConfirmPw('')
      setMenuOpen(false)
    }
    setChangingPw(false)
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    setMobileNavOpen(false)
  }, [pathname])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    toast.success('Đã đăng xuất')
    router.push('/auth/login')
    router.refresh()
  }

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname.startsWith(href)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-stone-750 bg-[#171310]/95 shadow-lg shadow-black/40 backdrop-blur-md">
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-gold-500 to-transparent" />

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        {/* Trái: Logo */}
        <Link href="/" className="group flex shrink-0 items-center gap-2.5">
          <div className="relative h-10 w-10 transition-transform group-hover:scale-105 sm:h-11 sm:w-11">
            <Image
              src="/logo_vno.png"
              alt="CoC VNO Logo"
              fill
              sizes="44px"
              className="object-contain"
              priority
            />
          </div>
          <div className="flex flex-col leading-none">
            <span className="gold-shimmer text-lg font-bold tracking-wide sm:text-xl">
              VietNamOnline
            </span>
            <span className="text-[10px] tracking-widest text-stone-400 uppercase sm:text-xs">
              Clash of Clans
            </span>
          </div>
        </Link>

        {/* Giữa: Thanh menu ngang (desktop) */}
        <nav className="hidden items-center gap-1 rounded-xl border border-stone-750 bg-stone-900/70 p-1 md:flex">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(href)
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-all',
                  active
                    ? 'bg-gradient-to-b from-gold-600/25 to-gold-800/20 text-gold-400 border border-gold-700/60 shadow-sm'
                    : 'border border-transparent text-stone-400 hover:bg-stone-800/80 hover:text-stone-100',
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Phải: Mobile menu + Dropdown tài khoản */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="Mở menu điều hướng"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-stone-750 bg-stone-850 text-stone-300 transition-colors hover:border-gold-700 hover:text-gold-400 md:hidden"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>

          {user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-md border border-stone-750 bg-stone-850 px-2.5 py-1.5 text-sm text-stone-300 transition-colors hover:border-gold-700 hover:text-gold-400 sm:px-3"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold-600 text-xs font-bold text-stone-950">
                  {(user.displayName[0] || '?').toUpperCase()}
                </span>
                <span className="hidden max-w-[120px] truncate lg:inline">{user.displayName}</span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 text-stone-500 transition-transform',
                    menuOpen && 'rotate-180',
                  )}
                />
              </button>

              {menuOpen && (
                <div className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border border-stone-750 bg-stone-900 shadow-2xl shadow-black/60">
                  <div className="border-b border-stone-750 px-4 py-3">
                    <p className="truncate text-sm font-semibold text-stone-100">{user.displayName}</p>
                    <p className="truncate text-xs text-stone-500">
                      {user.role === 'super_admin'
                        ? 'Super Admin'
                        : user.role === 'admin'
                          ? 'Admin'
                          : 'Thành viên'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      setShowChangePw(true)
                      setNewPw('')
                      setConfirmPw('')
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-stone-300 transition-colors hover:bg-stone-800 hover:text-gold-400"
                  >
                    <KeyRound className="h-4 w-4" />
                    Đổi mật khẩu
                  </button>

                  {(user.role === 'admin' || user.role === 'super_admin') && (
                    <Link
                      href="/admin/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 border-t border-stone-800 px-4 py-2.5 text-sm text-stone-300 transition-colors hover:bg-stone-800 hover:text-gold-400"
                    >
                      <Settings className="h-4 w-4" />
                      Quản trị
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      handleLogout()
                    }}
                    className="flex w-full items-center gap-2.5 border-t border-stone-800 px-4 py-2.5 text-left text-sm text-red-400 transition-colors hover:bg-red-950/40"
                  >
                    <LogOut className="h-4 w-4" />
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Menu ngang thu gọn cho mobile */}
      {mobileNavOpen && (
        <nav className="border-t border-stone-800 bg-[#14110e] px-4 py-2.5 md:hidden">
          <div className="grid grid-cols-2 gap-2">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = isActive(href)
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileNavOpen(false)}
                  className={cn(
                    'flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors',
                    active
                      ? 'border-gold-700/70 bg-gold-950/50 text-gold-400'
                      : 'border-stone-800 bg-stone-900/60 text-stone-300 hover:border-stone-700',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </Link>
              )
            })}
          </div>
        </nav>
      )}

      {/* Modal đổi mật khẩu */}
      {showChangePw && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowChangePw(false)}
        >
          <div
            className="stone-card w-full max-w-sm rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold-800 bg-gold-950">
                <KeyRound className="h-5 w-5 text-gold-400" />
              </div>
              <div>
                <h3 className="font-semibold text-stone-100">Đổi mật khẩu</h3>
                <p className="mt-1 text-sm text-stone-400">
                  Nhập mật khẩu mới cho tài khoản của bạn
                </p>
              </div>
            </div>
            <div className="space-y-3">
              <input
                type="password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                className="coc-input w-full rounded-md px-3 py-2 text-sm"
                autoFocus
              />
              <input
                type="password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                className="coc-input w-full rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowChangePw(false)}
                className="rounded-md border border-stone-750 px-4 py-2 text-sm text-stone-400 transition-colors hover:text-stone-200"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleChangePassword}
                disabled={changingPw || newPw.length < 6 || newPw !== confirmPw}
                className="btn-gold flex items-center gap-2 rounded-md px-4 py-2 text-sm disabled:opacity-50"
              >
                {changingPw && <Loader2 className="h-4 w-4 animate-spin" />}
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
