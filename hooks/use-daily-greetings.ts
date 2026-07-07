'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { UserRole } from '@/lib/store'
import { useRouter } from 'next/navigation'

type GreetingUser = {
  id?: string
  name?: string
  role?: UserRole
}

const GREETING_SLOTS = [
  { key: 'morning', hour: 6, minute: 0, title: 'Good Morning', tone: 'A fresh school day is ready for you.' },
  { key: 'afternoon', hour: 12, minute: 0, title: 'Good Afternoon', tone: 'Hope your day is moving beautifully.' },
  { key: 'evening', hour: 18, minute: 0, title: 'Good Evening', tone: 'Thank you for staying connected with F.G.S.' },
  { key: 'night', hour: 21, minute: 0, title: 'Good Night', tone: 'Rest well and recharge for tomorrow.' },
]

function roleLine(role?: UserRole) {
  switch (role) {
    case 'principal':
      return 'Your school overview and important updates are waiting.'
    case 'teacher':
      return 'Your classes, homework, and academic updates are ready.'
    case 'assistant':
      return 'Your assigned class and duty updates are ready.'
    case 'accountant':
      return 'Your fee and collection updates are ready.'
    case 'parent':
      return 'Your child updates are ready in the portal.'
    default:
      return 'Your latest portal updates are ready.'
  }
}

function formatTime(date: Date) {
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date)
}

function activeGreeting(now: Date) {
  return GREETING_SLOTS.find((slot) => {
    const slotDate = new Date(now)
    slotDate.setHours(slot.hour, slot.minute, 0, 0)
    const diffMinutes = Math.abs(now.getTime() - slotDate.getTime()) / 60000
    return diffMinutes <= 5
  })
}

export function useDailyGreetings(user: GreetingUser | null | undefined) {
  const router = useRouter()
  useEffect(() => {
    if (!user?.id) return

    async function checkGreeting() {
      if (document.visibilityState !== 'visible' || !navigator.onLine || !user?.id) return

      const now = new Date()
      const greeting = activeGreeting(now)
      if (!greeting) return

      const dayKey = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(now)
      const storageKey = `fgs_greeting_${user.id}_${dayKey}_${greeting.key}`
      if (window.localStorage.getItem(storageKey)) return

      const displayName = user.name || 'there'
      const timeText = formatTime(now)
      const title = `${greeting.title}, ${displayName}`
      const message = `${greeting.tone} ${roleLine(user.role)} Time: ${timeText}.`

      window.localStorage.setItem(storageKey, 'shown')

      toast(title, {
        description: `From F.G.S • ${message}`,
        duration: 8000,
        action: {
          label: 'Open',
          onClick: () => {
            router.push('/notifications')
          },
        },
      })

      const audio = new Audio('/sounds/alert.mp3')
      audio.volume = 0.45
      audio.play().catch(() => undefined)

      await supabase.from('notifications').insert({
        user_id: user.id,
        role: user.role || 'parent',
        title,
        message,
        type: 'greeting',
        priority: 'info',
        link: '/notifications',
      })
    }

    const schedule = window.requestIdleCallback || ((callback) => window.setTimeout(callback, 2500))
    const cancel = window.cancelIdleCallback || window.clearTimeout
    const taskId = schedule(() => {
      checkGreeting()
    })
    const interval = window.setInterval(checkGreeting, 60000)
    return () => {
      cancel(taskId as never)
      window.clearInterval(interval)
    }
  }, [user?.id, user?.name, user?.role, router])
}
