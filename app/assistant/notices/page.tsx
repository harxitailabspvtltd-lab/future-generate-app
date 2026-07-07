"use client"

import { useEffect, useState } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Bell, Calendar, Megaphone, Info, Clock, Loader2, ChevronRight, Inbox } from "lucide-react"
import { useCommunicationStore, useAuthStore, useAssignmentStore } from "@/lib/store"

export default function AssistantNoticesPage() {
  const { user } = useAuthStore()
  const { notices, announcements, isLoading, fetchNotices, fetchAnnouncements, subscribe } = useCommunicationStore()
  const { classes, fetchClasses } = useAssignmentStore()

  useEffect(() => {
    if (user?.schoolId) {
      fetchNotices(user.schoolId)
      fetchAnnouncements(user.schoolId)
      fetchClasses(user.schoolId)
      const unsub = subscribe(user.schoolId)
      return () => unsub()
    }
  }, [user?.schoolId])

  const assignedClassId = user?.assignments?.find(a => a.role_type === 'assistant')?.target_id

  // Filter notices: either "All", staff-targeted, or specific to assigned class
  const filteredNotices = notices.filter(n => 
    n.target_audience === 'All' || 
    n.target_audience === 'Staff' || 
    n.target_audience === 'Teachers' || 
    (n.target_class_id && n.target_class_id === assignedClassId)
  )

  return (
    <DashboardLayout role="assistant">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Notice Board</h1>
          <p className="text-sm text-muted-foreground font-medium italic">Official staff circulars and class-specific updates</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
           {/* Left: Important Notices */}
           <div className="lg:col-span-8 space-y-4">
              <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                 <Bell size={16} className="text-primary" /> Recent Notices
              </h3>
              
              {isLoading ? (
                 <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-primary" size={32} /></div>
              ) : filteredNotices.length === 0 ? (
                 <Card className="border-dashed py-20 text-center rounded-3xl">
                    <Inbox size={48} className="mx-auto text-muted-foreground opacity-20 mb-4" />
                    <p className="font-bold text-muted-foreground uppercase tracking-widest text-sm">No active notices for your role</p>
                 </Card>
              ) : (
                 <div className="space-y-4">
                    {filteredNotices.map((notice) => (
                       <Card key={notice.id} className={`group hover:border-primary/50 transition-all border-2 shadow-none overflow-hidden rounded-3xl ${notice.priority === 'Urgent' ? 'border-red-100' : 'border-border/40'}`}>
                          <div className={`h-1 w-full ${notice.priority === 'Urgent' ? 'bg-red-500' : notice.priority === 'High' ? 'bg-amber-500' : 'bg-primary'}`} />
                          <CardContent className="p-6">
                             <div className="flex justify-between items-start mb-3">
                                <div className="flex items-center gap-2">
                                   <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                                      notice.priority === 'Urgent' ? 'bg-red-100 text-red-700' : 
                                      notice.priority === 'High' ? 'bg-amber-100 text-amber-700' : 'bg-secondary text-muted-foreground'
                                   }`}>{notice.priority}</span>
                                   <span className="text-[9px] font-bold text-muted-foreground flex items-center gap-1">
                                      <Clock size={10} /> {new Date(notice.created_at).toLocaleDateString()}
                                   </span>
                                </div>
                                {notice.target_class_id && (
                                   <span className="px-2 py-0.5 bg-primary/5 text-primary text-[8px] font-black uppercase rounded border border-primary/10">Class {classes.find(c => c.id === notice.target_class_id)?.name}</span>
                                )}
                             </div>
                             <h3 className="text-lg font-black uppercase tracking-tight group-hover:text-primary transition-colors">{notice.title}</h3>
                             <p className="text-sm text-muted-foreground font-medium leading-relaxed mt-2 whitespace-pre-wrap">{notice.content}</p>
                          </CardContent>
                       </Card>
                    ))}
                 </div>
              )}
           </div>

           {/* Right: School News */}
           <div className="lg:col-span-4 space-y-6">
              <div className="space-y-4">
                 <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                    <Megaphone size={16} className="text-primary" /> School News
                 </h3>
                 {announcements.filter(a => a.is_active).map(ann => (
                    <Card key={ann.id} className="overflow-hidden border-none bg-muted/30 shadow-sm rounded-2xl">
                       {ann.image_url && (
                           <img src={ann.image_url} alt={ann.title || "School news"} loading="lazy" decoding="async" className="w-full h-32 object-contain bg-secondary/40" />
                       )}
                       <CardContent className="p-4">
                          <h4 className="font-black text-xs uppercase tracking-tight">{ann.title}</h4>
                          <p className="text-[10px] font-medium text-muted-foreground mt-1 line-clamp-2">{ann.content}</p>
                          <button className="text-[9px] font-black text-primary uppercase mt-3 flex items-center gap-1 hover:underline">
                             Read More <ChevronRight size={10} />
                          </button>
                       </CardContent>
                    </Card>
                 ))}
              </div>

              <Card className="bg-primary text-white border-none overflow-hidden rounded-2xl">
                 <CardContent className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                       <div className="p-2 bg-white/20 rounded-lg"><Info size={20} /></div>
                       <h4 className="font-black text-sm uppercase">Staff Info</h4>
                    </div>
                    <p className="text-xs font-medium opacity-90 leading-relaxed">
                       Check this board daily for important updates regarding school events, holidays, and academic schedules.
                    </p>
                 </CardContent>
              </Card>
           </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
