'use client'

import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'

const TOKEN_STORAGE_KEY = 'fgs_android_fcm_token'
const REGISTERED_TOKEN_KEY = 'fgs_registered_fcm_token'

function readTokenFromUrl() {
  if (typeof window === 'undefined') return null
  const url = new URL(window.location.href)
  const token = url.searchParams.get('fcm_token')
  if (!token) return null

  window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
  url.searchParams.delete('fcm_token')
  url.searchParams.delete('fgs_app')
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
  return token
}

export function useAppPushToken(userId: string | undefined) {
  useEffect(() => {
    const tokenFromUrl = readTokenFromUrl()
    const storedToken = tokenFromUrl || window.localStorage.getItem(TOKEN_STORAGE_KEY)

    if (!userId || !storedToken) return

    const lastRegistered = window.localStorage.getItem(REGISTERED_TOKEN_KEY)
    if (lastRegistered === `${userId}:${storedToken}`) return

    async function registerToken() {
      const { data: sessionData } = await supabase.auth.getSession()
      const accessToken = sessionData.session?.access_token
      if (!accessToken) return

      const response = await fetch('/api/notifications/register-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          token: storedToken,
          deviceType: 'android',
          deviceName: 'F.G.S Android App',
        }),
      })

      if (response.ok) {
        window.localStorage.setItem(REGISTERED_TOKEN_KEY, `${userId}:${storedToken}`)
      }
    }

    const schedule = window.requestIdleCallback || ((callback) => window.setTimeout(callback, 1500))
    const cancel = window.cancelIdleCallback || window.clearTimeout
    const taskId = schedule(() => {
      registerToken().catch((error) => {
        console.error('Failed to register Android notification token:', error)
      })
    })

    return () => cancel(taskId as never)
  }, [userId])
}
