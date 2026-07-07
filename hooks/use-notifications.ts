import { useEffect, useId, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'

export interface Notification {
  id: string
  user_id: string
  role: string
  title: string
  message: string
  type: string
  priority: 'critical' | 'warning' | 'normal' | 'info'
  is_read: boolean
  link?: string
  school_id?: string
  actor_id?: string
  entity_type?: string
  entity_id?: string
  metadata?: Record<string, unknown>
  read_at?: string
  created_at: string
}

export function useNotifications(userId: string | undefined, options: { showToasts?: boolean } = {}) {
  const router = useRouter()
  const subscriptionId = useId().replace(/:/g, '')
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRealtime, setIsRealtime] = useState(false)
  const showToasts = options.showToasts !== false
  const unreadCount = useMemo(
    () => notifications.reduce((count, item) => count + (item.is_read ? 0 : 1), 0),
    [notifications]
  )

  useEffect(() => {
    if (!userId) {
      setNotifications([])
      setIsLoading(false)
      setIsRealtime(false)
      return
    }

    async function fetchNotifications() {
      setIsLoading(true)
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(100)

      if (error) console.error('Notification fetch failed:', error.message)
      else setNotifications((data || []) as Notification[])
      setIsLoading(false)
    }

    void fetchNotifications()

    const channel = supabase
      .channel(`notifications:${userId}:${subscriptionId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}`,
      }, (payload) => {
        const incoming = payload.new as Notification
        if (incoming.user_id !== userId) return
        setNotifications((current) => current.some((item) => item.id === incoming.id)
          ? current
          : [incoming, ...current].slice(0, 100))

        if (showToasts) {
          toast(incoming.title, {
            description: `From F.G.S • ${incoming.message}`,
            duration: incoming.priority === 'critical' ? 9000 : 6000,
            action: incoming.link ? { label: 'Open', onClick: () => router.push(incoming.link || '/notifications') } : undefined,
          })
          const audio = new Audio('/sounds/alert.mp3')
          audio.volume = incoming.priority === 'critical' ? 0.8 : 0.45
          audio.play().catch(() => undefined)
        }
      })
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}`,
      }, (payload) => {
        const updated = payload.new as Notification
        if (updated.user_id !== userId) return
        setNotifications((current) => current.map((item) => item.id === updated.id ? updated : item))
      })
      .on('postgres_changes', {
        event: 'DELETE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}`,
      }, (payload) => {
        const deleted = payload.old as Notification
        setNotifications((current) => current.filter((item) => item.id !== deleted.id))
      })
      .subscribe((status) => setIsRealtime(status === 'SUBSCRIBED'))

    return () => {
      setIsRealtime(false)
      void supabase.removeChannel(channel)
    }
  }, [userId, router, showToasts, subscriptionId])

  const markAsRead = async (notificationId: string) => {
    if (!userId) return
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .eq('user_id', userId)
    if (!error) setNotifications((current) => current.map((item) => item.id === notificationId ? { ...item, is_read: true } : item))
  }

  const markAllAsRead = async () => {
    if (!userId) return
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('is_read', false)
    if (!error) setNotifications((current) => current.map((item) => ({ ...item, is_read: true })))
  }

  const clearAll = async () => {
    if (!userId) return
    const { error } = await supabase.from('notifications').delete().eq('user_id', userId)
    if (!error) setNotifications([])
  }

  const deleteNotification = async (id: string) => {
    if (!userId) return
    const { error } = await supabase.from('notifications').delete().eq('id', id).eq('user_id', userId)
    if (!error) setNotifications((current) => current.filter((item) => item.id !== id))
  }

  return {
    notifications,
    unreadCount,
    isLoading,
    isRealtime,
    markAsRead,
    markAllAsRead,
    clearAll,
    deleteNotification,
  }
}
