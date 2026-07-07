"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Bell, Plus, XCircle, Loader2, Trash2 } from "lucide-react"
import { useCommunicationStore, useAuthStore, useClassStore } from "@/lib/store"
import { toast } from "sonner"

export default function CommunicationHubPage() {
  const { user } = useAuthStore()
  const { notices, isLoading, fetchNotices, addNotice, deleteNotice, subscribe } = useCommunicationStore()
  const { classes, fetchClasses } = useClassStore()

  const [showAddNotice, setShowAddNotice] = useState(false)
  const [noticeData, setNoticeData] = useState({ title: "", content: "", target: "All", classId: "", priority: "Normal" })

  useEffect(() => {
    if (user?.schoolId) {
      fetchNotices(user.schoolId)
      fetchClasses(user.schoolId)
      const unsub = subscribe(user.schoolId)
      return () => unsub()
    }
  }, [user?.schoolId, fetchNotices, fetchClasses, subscribe])

  const handlePostNotice = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return
    const success = await addNotice(user.schoolId, {
      title: noticeData.title,
      content: noticeData.content,
      target_audience: noticeData.target,
      target_class_id: noticeData.classId || null,
      priority: noticeData.priority,
      created_by: user.id
    })
    if (success) {
      toast.success("Notice published to board")
      setShowAddNotice(false)
      setNoticeData({ title: "", content: "", target: "All", classId: "", priority: "Normal" })
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this notice?")) return
    const success = await deleteNotice(id, user?.schoolId)
    if (success) toast.success("Notice removed")
  }

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Notice Board</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Manage School Notices & Announcements</p>
          </div>
          <div className="flex items-center gap-2">
             <button onClick={() => setShowAddNotice(true)} className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-xs font-black uppercase rounded-xl hover:opacity-90 shadow-lg">
                <Plus size={14} /> New Notice
             </button>
          </div>
        </div>

        {/* Overview Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
           <Card className="border-none shadow-sm">
             <CardContent className="p-6 flex items-center gap-4">
               <div className="p-3 rounded-2xl bg-blue-50 text-blue-600">
                 <Bell size={24} />
               </div>
               <div>
                 <p className="text-2xl font-black">{notices.length}</p>
                 <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Active Notices</p>
               </div>
             </CardContent>
           </Card>
        </div>

        {/* Notices View */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in duration-300">
          {isLoading ? (
            <div className="col-span-full py-20 flex justify-center"><Loader2 className="animate-spin text-primary" size={32} /></div>
          ) : (
            notices.map(notice => (
              <Card key={notice.id} className="group hover:border-primary transition-all overflow-hidden flex flex-col border-none shadow-sm bg-card/50 backdrop-blur-sm">
                <CardHeader className={`border-b p-5 ${notice.priority === 'Urgent' ? 'bg-red-50/50' : 'bg-muted/30'}`}>
                    <div className="flex items-center justify-between">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                          notice.priority === 'Urgent' ? 'bg-red-600 text-white' : 
                          notice.priority === 'High' ? 'bg-amber-500 text-white' : 'bg-secondary text-muted-foreground'
                      }`}>{notice.priority}</span>
                      <p className="text-[9px] font-bold text-muted-foreground">{new Date(notice.created_at).toLocaleDateString()}</p>
                    </div>
                    <CardTitle className="text-lg font-black tracking-tight mt-2">{notice.title}</CardTitle>
                    <p className="text-[10px] font-bold text-primary uppercase">Target: {notice.target_audience}</p>
                </CardHeader>
                <CardContent className="p-5 flex-1 flex flex-col">
                    <p className="text-xs font-medium text-muted-foreground leading-relaxed line-clamp-3 mb-4">{notice.content}</p>
                    <div className="mt-auto flex gap-2 pt-4 border-t border-border/40">
                      <button 
                        onClick={() => handleDelete(notice.id)}
                        className="w-full flex items-center justify-center gap-2 py-2 text-destructive hover:bg-destructive/10 rounded-lg transition-all text-[10px] font-black uppercase"
                      >
                        <Trash2 size={14} /> Remove Notice
                      </button>
                    </div>
                </CardContent>
              </Card>
            ))
          )}
          {!isLoading && notices.length === 0 && (
            <div className="col-span-full py-32 flex flex-col items-center justify-center text-muted-foreground gap-4 opacity-50">
              <Bell size={48} strokeWidth={1} />
              <p className="font-bold uppercase tracking-widest text-xs italic">No active notices published</p>
            </div>
          )}
        </div>

        {/* Add Notice Modal */}
        {showAddNotice && (
           <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
              <Card className="w-full max-w-md shadow-2xl">
                 <CardHeader className="border-b bg-muted/20">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-xl font-black uppercase">Publish Notice</CardTitle>
                      <button onClick={() => setShowAddNotice(false)} className="p-1 hover:bg-muted rounded-lg transition-colors"><XCircle size={20} /></button>
                    </div>
                 </CardHeader>
                 <CardContent className="p-6 space-y-4">
                    <form onSubmit={handlePostNotice} className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Notice Title</label>
                        <input required value={noticeData.title} onChange={e => setNoticeData({...noticeData, title: e.target.value})} placeholder="e.g. Annual Sports Meet 2026" className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none focus:ring-2 focus:ring-primary/20" />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase text-muted-foreground">Target Audience</label>
                          <select value={noticeData.target} onChange={e => setNoticeData({...noticeData, target: e.target.value as any})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none focus:ring-2 focus:ring-primary/20">
                              <option value="All">Everyone</option>
                              <option value="Staff">Staff Members</option>
                              <option value="Students">All Students</option>
                              <option value="Parents">All Parents</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase text-muted-foreground">Priority Level</label>
                          <select value={noticeData.priority} onChange={e => setNoticeData({...noticeData, priority: e.target.value as any})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none focus:ring-2 focus:ring-primary/20">
                              <option value="Normal">Normal</option>
                              <option value="High">High Priority</option>
                              <option value="Urgent">Urgent</option>
                          </select>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Notice Content</label>
                        <textarea required value={noticeData.content} onChange={e => setNoticeData({...noticeData, content: e.target.value})} rows={4} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-medium outline-none resize-none focus:ring-2 focus:ring-primary/20" placeholder="Draft your detailed notice here..." />
                      </div>
                      <button type="submit" className="w-full py-4 bg-primary text-white font-black uppercase rounded-xl shadow-lg mt-2 flex items-center justify-center gap-2 hover:opacity-90 transition-all">
                        <Plus size={18} /> Post to Board
                      </button>
                    </form>
                 </CardContent>
              </Card>
           </div>
        )}
      </div>
    </DashboardLayout>
  )
}
