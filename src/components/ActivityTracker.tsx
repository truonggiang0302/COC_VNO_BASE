'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

const STORAGE_KEY = 'vno_last_active_touch_at'
const THROTTLE_MS = 5 * 60 * 1000 // 5 phút

export default function ActivityTracker() {
  const pathname = usePathname()

  useEffect(() => {
    if (!pathname || pathname.startsWith('/auth/') || pathname === '/admin/login') {
      return
    }

    try {
      const last = Number(sessionStorage.getItem(STORAGE_KEY) || '0')
      if (Date.now() - last < THROTTLE_MS) return
    } catch {
      // Bỏ qua nếu sessionStorage bị chặn
    }

    let cancelled = false
    fetch('/api/auth/touch-login', { method: 'POST' })
      .then((res) => {
        if (!cancelled && res.ok) {
          try {
            sessionStorage.setItem(STORAGE_KEY, String(Date.now()))
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [pathname])

  return null
}
