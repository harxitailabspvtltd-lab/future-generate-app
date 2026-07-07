"use client"

import { Bell } from "lucide-react"
import { useNotifications } from "@/hooks/use-notifications"
import { useAuthStore } from "@/lib/store"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { formatDistanceToNow } from "date-fns"
import { useRouter } from "next/navigation"
import { useState } from "react"

const categories = [
  { label: 'All', value: 'all' },
  { label: 'Academic', value: 'academic' },
  { label: 'Attendance', value: 'attendance' },
  { label: 'Fees', value: 'fees' },
  { label: 'Documents', value: 'documents' },
  { label: 'Updates', value: 'updates' },
]

export function NotificationBell() {
  const user = useAuthStore((s) => s.user)
  const { notifications, unreadCount, isRealtime, markAsRead, markAllAsRead } = useNotifications(user?.id)
  const [filter, setFilter] = useState('all')
  const router = useRouter()

  const filteredNotifications = filter === 'all' 
    ? notifications 
    : notifications.filter(n => {
        if (filter === 'academic') return ['homework', 'copy_check', 'exam', 'test', 'result'].includes(n.type);
        if (filter === 'attendance') return ['student_attendance', 'staff_attendance'].includes(n.type);
        if (filter === 'fees') return ['fees', 'fee_verification'].includes(n.type);
        if (filter === 'documents') return ['certificate', 'marksheet'].includes(n.type);
        if (filter === 'updates') return ['notice', 'complaint', 'holiday', 'system_alert', 'greeting', 'festival'].includes(n.type);
        return n.type === filter;
      });

  const handleNotificationClick = (notification: any) => {
    if (!notification.is_read) {
      markAsRead(notification.id)
    }
    if (notification.link) {
      router.push(notification.link)
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'text-red-500 bg-red-500/10 border-red-500/20';
      case 'warning': return 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20';
      case 'info': return 'text-blue-500 bg-blue-500/10 border-blue-500/20';
      default: return 'text-primary bg-primary/10 border-primary/20';
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className="relative w-9 h-9 rounded-2xl bg-background border-primary/20 hover:bg-primary/5 transition-all">
          <Bell size={18} className="text-foreground/70" />
          <span className={`absolute bottom-0.5 left-0.5 h-2 w-2 rounded-full border border-background ${isRealtime ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          {unreadCount > 0 && (
            <Badge className="absolute -top-1 -right-1 px-1.5 py-0.5 min-w-[18px] h-[18px] flex items-center justify-center text-[10px] font-black bg-red-500 text-white border-2 border-background animate-in zoom-in duration-300">
              {unreadCount > 9 ? '9+' : unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0 rounded-2xl border-primary/20 shadow-2xl overflow-hidden bg-background/95 backdrop-blur-xl">
        <div className="p-4 bg-primary/5 border-b border-primary/10 space-y-3">
          <div className="flex items-center justify-between">
            <DropdownMenuLabel className="p-0 font-black text-xs uppercase tracking-widest text-primary">
              Notifications {unreadCount > 0 && `(${unreadCount})`}
            </DropdownMenuLabel>
            {unreadCount > 0 && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={(e) => { e.stopPropagation(); markAllAsRead(); }}
                className="h-7 px-2 text-[10px] font-bold uppercase tracking-tight hover:bg-primary/10 text-primary"
              >
                Mark all read
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {categories.map((cat) => (
              <button
                key={cat.value}
                onClick={(e) => { e.stopPropagation(); setFilter(cat.value); }}
                className={`px-2 py-1 rounded-md text-[9px] font-black uppercase tracking-tighter transition-all ${filter === cat.value ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary hover:bg-primary/20'}`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
        <ScrollArea className="h-[400px]">
          {filteredNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-center p-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/5 flex items-center justify-center mb-3">
                <Bell size={24} className="text-primary/20" />
              </div>
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">No notifications yet</p>
            </div>
          ) : (
            <div className="divide-y divide-primary/5">
              {filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleNotificationClick(n)}
                  className={`p-4 transition-all hover:bg-primary/5 cursor-pointer relative group ${!n.is_read ? 'bg-primary/[0.02]' : ''}`}
                >
                  <div className="flex gap-3">
                    <div className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${!n.is_read ? 'bg-primary animate-pulse' : 'bg-transparent'}`} />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-tighter border ${getPriorityColor(n.priority)}`}>
                          {n.type}
                        </span>
                        <span className="text-[9px] font-bold text-muted-foreground uppercase">
                          {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                        </span>
                      </div>
                      <h4 className={`text-xs font-black leading-none ${!n.is_read ? 'text-foreground' : 'text-foreground/70'}`}>
                        {n.title}
                      </h4>
                      <p className="text-[11px] font-medium text-muted-foreground line-clamp-2 leading-relaxed">
                        {n.message}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
        <DropdownMenuSeparator className="m-0 bg-primary/10" />
        <DropdownMenuItem className="p-3 focus:bg-primary/5 justify-center">
          <Button 
            variant="link" 
            onClick={() => router.push('/notifications')}
            className="h-auto p-0 text-[10px] font-black uppercase tracking-[0.2em] text-primary/60 hover:text-primary transition-colors"
          >
            View All Notifications
          </Button>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
