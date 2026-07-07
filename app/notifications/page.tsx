"use client"

import { useState } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Bell, CheckCircle2, Clock, Trash2, Search, ArrowRight } from "lucide-react"
import { useNotifications } from "@/hooks/use-notifications"
import { useAuthStore } from "@/lib/store"
import { format, isToday, isYesterday } from "date-fns"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useRouter } from "next/navigation"

export default function NotificationsPage() {
  const user = useAuthStore((s) => s.user)
  const { notifications, unreadCount, isLoading, isRealtime, markAsRead, markAllAsRead, clearAll, deleteNotification } = useNotifications(user?.id, { showToasts: false })
  const [search, setSearch] = useState("")
  const [activeTab, setActiveTab] = useState("all")
  const router = useRouter()

  const filteredNotifications = notifications.filter(n => {
    const matchesSearch = n.title.toLowerCase().includes(search.toLowerCase()) || 
                         n.message.toLowerCase().includes(search.toLowerCase());
    const matchesTab = activeTab === "all" ? true : 
                      activeTab === "unread" ? !n.is_read : 
                      activeTab === "read" ? n.is_read : true;
    return matchesSearch && matchesTab;
  });

  const groupedNotifications = filteredNotifications.reduce<Record<string, typeof filteredNotifications>>((groups, notification) => {
    const date = new Date(notification.created_at);
    const key = isToday(date) ? 'Today' : isYesterday(date) ? 'Yesterday' : format(date, 'dd MMM yyyy');
    groups[key] = groups[key] || [];
    groups[key].push(notification);
    return groups;
  }, {});

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'bg-red-500/10 text-red-600 border-red-500/20';
      case 'warning': return 'bg-amber-500/10 text-amber-600 border-amber-500/20';
      case 'info': return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
      default: return 'bg-primary/5 text-primary border-primary/10';
    }
  }

  const handleNotificationClick = (n: any) => {
    if (!n.is_read) markAsRead(n.id);
    if (n.link) router.push(n.link);
  }

  const handleClearAll = () => {
    if (window.confirm("Are you sure you want to delete all notifications? This action cannot be undone.")) {
      clearAll();
    }
  }

  return (
    <DashboardLayout role={user?.role || 'parent'}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-foreground uppercase">Notification History</h1>
            <p className="text-sm text-muted-foreground font-medium">Profile-targeted alerts for {user?.name || 'your account'}</p>
            <div className="mt-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
              <span className={`h-2 w-2 rounded-full ${isRealtime ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {isRealtime ? 'Live updates connected' : 'Connecting live updates'}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {notifications.length > 0 && (
              <Button onClick={handleClearAll} variant="outline" className="rounded-xl font-bold uppercase text-[10px] tracking-widest gap-2 text-destructive border-destructive/20 hover:bg-destructive/10">
                <Trash2 size={16} /> Clear All
              </Button>
            )}
            {unreadCount > 0 && (
              <Button onClick={() => markAllAsRead()} className="rounded-xl font-bold uppercase text-[10px] tracking-widest gap-2">
                <CheckCircle2 size={16} /> Mark All Read
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <Card className="lg:col-span-1 border-none bg-primary/5 shadow-none">
            <CardHeader>
              <CardTitle className="text-xs font-black uppercase tracking-widest text-primary">Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-2xl bg-background border border-primary/10 shadow-sm">
                <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-1">Total</p>
                <p className="text-2xl font-black text-foreground">{notifications.length}</p>
              </div>
              <div className="p-4 rounded-2xl bg-background border border-primary/10 shadow-sm">
                <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-1">Unread</p>
                <p className="text-2xl font-black text-primary">{unreadCount}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-3 border-none bg-card shadow-xl rounded-3xl overflow-hidden">
            <CardHeader className="border-b bg-muted/30">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full md:w-auto">
                  <TabsList className="bg-background/50 p-1 rounded-xl">
                    <TabsTrigger value="all" className="rounded-lg text-[10px] font-black uppercase tracking-widest px-4">All</TabsTrigger>
                    <TabsTrigger value="unread" className="rounded-lg text-[10px] font-black uppercase tracking-widest px-4">Unread</TabsTrigger>
                    <TabsTrigger value="read" className="rounded-lg text-[10px] font-black uppercase tracking-widest px-4">Read</TabsTrigger>
                  </TabsList>
                </Tabs>
                <div className="relative w-full md:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                  <Input 
                    placeholder="Search notifications..." 
                    className="pl-10 rounded-xl bg-background/50"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[600px]">
                {isLoading ? (
                  <div className="space-y-3 p-6 animate-pulse">
                    {Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-24 rounded-2xl bg-muted/60" />)}
                  </div>
                ) : filteredNotifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-24 text-center">
                    <div className="w-20 h-20 rounded-3xl bg-primary/5 flex items-center justify-center mb-4">
                      <Bell size={40} className="text-primary/20" />
                    </div>
                    <h3 className="text-lg font-black uppercase tracking-tight text-foreground">No notifications found</h3>
                    <p className="text-sm text-muted-foreground max-w-xs mx-auto mt-2">Try adjusting your search or filters to see more results.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-border/50">
                    {Object.entries(groupedNotifications).map(([dateLabel, dayNotifications]) => (
                      <div key={dateLabel}>
                        <div className="sticky top-0 z-10 bg-background/90 backdrop-blur-xl px-6 py-2 border-b border-border/50">
                          <p className="text-[10px] font-black uppercase tracking-[0.25em] text-primary">{dateLabel}</p>
                        </div>
                        {dayNotifications.map((n) => (
                      <div 
                        key={n.id}
                        className={`p-6 transition-all hover:bg-primary/5 cursor-pointer relative group ${!n.is_read ? 'bg-primary/[0.02]' : ''}`}
                      >
                        <div className="flex gap-4">
                          <div className={`mt-1.5 w-3 h-3 rounded-full flex-shrink-0 ${!n.is_read ? 'bg-primary animate-pulse shadow-sm shadow-primary/50' : 'bg-transparent border border-muted-foreground/30'}`} />
                          <div className="flex-1 space-y-2" onClick={() => handleNotificationClick(n)}>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg uppercase tracking-tighter border ${getPriorityColor(n.priority)}`}>
                                  {n.type}
                                </span>
                                {n.priority === 'critical' && (
                                  <Badge className="bg-red-500 hover:bg-red-600 text-white border-none text-[8px] font-black uppercase px-1.5 h-4">Urgent</Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <Clock size={12} />
                                <span className="text-[10px] font-bold uppercase">
                                  {format(new Date(n.created_at), 'PPP • p')}
                                </span>
                              </div>
                            </div>
                            <h4 className={`text-base font-black tracking-tight ${!n.is_read ? 'text-foreground' : 'text-foreground/70'}`}>
                              {n.title}
                            </h4>
                            <p className="text-sm font-medium text-muted-foreground leading-relaxed">
                              {n.message}
                            </p>
                            {n.link && (
                              <div className="pt-2 flex items-center gap-2 text-[10px] font-black uppercase text-primary tracking-widest opacity-0 group-hover:opacity-100 transition-all">
                                View Details <ArrowRight size={12} />
                              </div>
                            )}
                          </div>
                          <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-all">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              onClick={(e) => { e.stopPropagation(); deleteNotification(n.id); }}
                              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 size={14} />
                            </Button>
                          </div>
                        </div>
                      </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  )
}
