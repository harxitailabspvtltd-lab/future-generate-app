"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Video, Loader2, Play, Calendar, Clock, FileText } from "lucide-react"
import { useAuthStore, useClassStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"

export default function AssistantLiveClassesPage() {
  const { user } = useAuthStore()
  const { classes, fetchClasses, isLoading: isClassLoading } = useClassStore()
  const [sessions, setSessions] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const assignedClassId = user?.assignments?.find(a => a.role_type === 'assistant')?.target_id
  const myClass = classes.find((c: any) => c.id === assignedClassId)

  useEffect(() => {
    if (user?.schoolId) {
      fetchClasses(user.schoolId)
    }
  }, [user])

  useEffect(() => {
    if (assignedClassId) {
      fetchSessions()
      
      // Real-time subscription for live class updates
      const channel = supabase
        .channel('live_classes_assistant')
        .on('postgres_changes', { 
          event: '*', 
          schema: 'public', 
          table: 'live_sessions',
          filter: `class_id=eq.${assignedClassId}`
        }, () => {
          fetchSessions()
        })
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }
    }
  }, [assignedClassId])

  const fetchSessions = async () => {
    if (!assignedClassId) return
    setIsLoading(true)
    const { data, error } = await supabase
      .from("live_sessions")
      .select(`
        *,
        classes (name, section),
        profiles:teacher_id (full_name)
      `)
      .eq("class_id", assignedClassId)
      .order("start_time", { ascending: false })

    if (error) {
      toast.error("Failed to fetch sessions")
    } else {
      setSessions(data || [])
    }
    setIsLoading(false)
  }

  return (
    <DashboardLayout role="assistant">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground flex items-center gap-3">
              <Video className="text-primary" /> Live Class Access
            </h1>
            <p className="text-sm text-muted-foreground font-medium italic">Join active video sessions for your assigned class (Read Only)</p>
          </div>
        </div>

        {!myClass && !isClassLoading && (
          <div className="bg-amber-50 text-amber-700 p-12 rounded-3xl border-2 border-dashed border-amber-200 text-center">
            <Video className="mx-auto mb-4 opacity-50" size={48} />
            <h2 className="font-black text-xl uppercase">No Class Assigned</h2>
            <p className="text-sm font-medium mt-2">You need to be assigned to a class to view live sessions.</p>
          </div>
        )}

        {myClass && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {isLoading ? (
              <div className="col-span-full py-20 text-center">
                <Loader2 className="animate-spin mx-auto text-primary" size={32} />
                <p className="text-[10px] font-black uppercase text-muted-foreground mt-4 tracking-widest">Fetching sessions...</p>
              </div>
            ) : sessions.length === 0 ? (
              <div className="col-span-full py-24 flex flex-col items-center justify-center border-2 border-dashed rounded-3xl opacity-30 text-center bg-card">
                <Video size={64} className="mb-4 text-primary" />
                <p className="font-black uppercase tracking-widest text-lg">No Live Classes</p>
                <p className="text-xs font-medium mt-1">Active and upcoming sessions from the primary teacher will appear here.</p>
              </div>
            ) : sessions.map((session) => (
              <Card key={session.id} className={`overflow-hidden border-2 shadow-sm transition-all hover:shadow-md ${
                session.status === 'live' ? 'border-rose-200 ring-2 ring-rose-100' : 'border-border/40'
              }`}>
                <CardHeader className={`${
                  session.status === 'live' ? 'bg-rose-500' : 
                  session.status === 'completed' ? 'bg-slate-600' : 'bg-primary'
                } text-white p-5`}>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase tracking-widest opacity-80">
                      {session.classes?.name}{session.classes?.section ? `-${session.classes?.section}` : ""}
                    </span>
                    {session.status === 'live' && (
                      <span className="flex items-center gap-1 bg-white text-rose-500 px-2.5 py-1 rounded-full text-[9px] font-black animate-pulse">
                        <span className="w-1.5 h-1.5 bg-rose-500 rounded-full"></span>
                        LIVE NOW
                      </span>
                    )}
                  </div>
                  <CardTitle className="text-lg font-black uppercase tracking-tight mt-2 line-clamp-1">{session.subject}</CardTitle>
                </CardHeader>
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase mb-2">
                    <span className="bg-secondary px-2 py-0.5 rounded-md text-foreground">Teacher: {session.profiles?.full_name || 'N/A'}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center gap-2 p-2 bg-secondary/30 rounded-lg">
                      <Calendar size={14} className="text-primary" />
                      <span className="text-[10px] font-bold text-foreground">{new Date(session.start_time).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-2 p-2 bg-secondary/30 rounded-lg">
                      <Clock size={14} className="text-primary" />
                      <span className="text-[10px] font-bold text-foreground">{new Date(session.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  
                  {session.topic && (
                    <div className="flex items-start gap-3 p-3 bg-primary/5 rounded-xl border border-primary/10">
                      <FileText size={16} className="text-primary shrink-0 mt-0.5" />
                      <p className="text-xs font-medium text-foreground line-clamp-2 leading-relaxed">{session.topic}</p>
                    </div>
                  )}
                  
                  <div className="pt-2">
                    {session.status === 'live' ? (
                      <Button 
                        onClick={() => window.open(session.meeting_link, "_blank")}
                        className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black uppercase text-xs h-11 rounded-xl shadow-lg shadow-rose-100"
                      >
                        <Play size={16} className="mr-2" /> Join Class Now
                      </Button>
                    ) : session.status === 'scheduled' ? (
                      <Button disabled className="w-full bg-slate-100 text-slate-500 font-black uppercase text-xs h-11 rounded-xl border-none">
                        Upcoming Session
                      </Button>
                    ) : (
                      <Button disabled className="w-full bg-slate-100 text-slate-400 font-black uppercase text-xs h-11 rounded-xl border-none">
                        Session Completed
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
