"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Video, Loader2, Play, Calendar, Clock, User, Bell } from "lucide-react"
import { useAuthStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"

export default function StudentLiveClassesPage() {
  const { user } = useAuthStore()
  const [sessions, setSessions] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const selectedStudent = user?.children?.find((s: any) => s.id === user.selectedStudentId) || user?.children?.[0]

  useEffect(() => {
    if (selectedStudent?.class_id) {
      fetchSessions()
      subscribeToChanges()
    }
  }, [selectedStudent])

  const fetchSessions = async () => {
    if (!selectedStudent?.class_id) return
    setIsLoading(true)
    const { data, error } = await supabase
      .from("live_sessions")
      .select(`
        *,
        teacher:teacher_id (full_name, avatar_url)
      `)
      .eq("class_id", selectedStudent.class_id)
      .in("status", ["scheduled", "live"])
      .order("start_time", { ascending: true })

    if (error) {
      toast.error("Failed to fetch sessions")
    } else {
      setSessions(data || [])
    }
    setIsLoading(false)
  }

  const subscribeToChanges = () => {
    if (!selectedStudent?.class_id) return

    const channel = supabase
      .channel("live_classes_updates")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "live_sessions",
          filter: `class_id=eq.${selectedStudent.class_id}`
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setSessions((prev) => [...prev, payload.new])
            toast("New live class scheduled!", {
              description: `${payload.new.subject} by Teacher`,
              icon: <Bell className="text-primary" size={16} />
            })
          } else if (payload.eventType === "UPDATE") {
            setSessions((prev) => 
              prev.map((s) => s.id === payload.new.id ? { ...s, ...payload.new } : s)
              .filter((s) => ["scheduled", "live"].includes(s.status))
            )
            if (payload.new.status === "live") {
              toast.success(`Live Class Started: ${payload.new.subject}`, {
                duration: 5000,
              })
            }
          } else if (payload.eventType === "DELETE") {
            setSessions((prev) => prev.filter((s) => s.id !== payload.old.id))
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }

  return (
    <DashboardLayout role="parent">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Live Classes</h1>
            <p className="text-sm text-muted-foreground">Join your online video sessions</p>
          </div>
          {selectedStudent && (
            <div className="bg-primary/10 text-primary px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 border border-primary/20">
              <div className="w-7 h-7 rounded-lg overflow-hidden border border-primary/30 shadow-sm shrink-0">
                {selectedStudent.id_card_photo_url ? (
                  <img src={selectedStudent.id_card_photo_url} alt={selectedStudent.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-primary/20 flex items-center justify-center">
                    <User size={14} />
                  </div>
                )}
              </div>
              <div className="flex flex-col -space-y-0.5">
                <span className="text-[10px] opacity-70">STUDENT</span>
                <span>{selectedStudent.name} ({selectedStudent.class_name})</span>
              </div>
            </div>
          )}
        </div>

        {!selectedStudent && !isLoading && (
          <div className="bg-amber-50 text-amber-700 p-6 rounded-xl border border-amber-200 text-center">
            <User className="mx-auto mb-2 opacity-50" size={40} />
            <h2 className="font-bold text-lg">Student Not Selected</h2>
            <p className="text-sm">Please select a student to see their live classes.</p>
          </div>
        )}

        {selectedStudent && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {isLoading ? (
              <div className="col-span-full py-12 text-center">
                <Loader2 className="animate-spin mx-auto text-primary" />
              </div>
            ) : sessions.length === 0 ? (
              <div className="col-span-full py-12 text-center text-muted-foreground border-2 border-dashed rounded-3xl">
                <Video size={40} className="mx-auto mb-2 opacity-20" />
                <p>No live classes scheduled for today.</p>
              </div>
            ) : sessions.map((session) => (
              <Card key={session.id} className={`overflow-hidden border-none shadow-md ${
                session.status === 'live' ? 'ring-2 ring-rose-500 ring-offset-2' : ''
              }`}>
                <CardHeader className={`${
                  session.status === 'live' ? 'bg-rose-500' : 'bg-primary'
                } text-white p-4`}>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase tracking-widest opacity-80">
                      {session.subject}
                    </span>
                    {session.status === 'live' && (
                      <span className="flex items-center gap-1 bg-white text-rose-500 px-2 py-0.5 rounded-full text-[10px] font-black animate-pulse">
                        <span className="w-1.5 h-1.5 bg-rose-500 rounded-full"></span>
                        LIVE NOW
                      </span>
                    )}
                  </div>
                  <CardTitle className="text-lg font-bold mt-1">
                    {session.topic || session.subject}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <div className="w-6 h-6 rounded-lg overflow-hidden border border-primary/20 bg-primary/10 flex items-center justify-center shrink-0">
                        {session.teacher?.avatar_url ? (
                          <img src={session.teacher.avatar_url} alt={session.teacher.full_name} className="w-full h-full object-cover" />
                        ) : (
                          <User size={12} className="text-primary" />
                        )}
                      </div>
                      <span className="font-medium text-foreground">{session.teacher?.full_name || 'Class Teacher'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar size={14} />
                      <span>{new Date(session.start_time).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock size={14} />
                      <span>{new Date(session.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  
                  <div className="pt-2">
                    {session.status === 'live' ? (
                      <Button 
                        onClick={() => window.open(session.meeting_link, "_blank")}
                        className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black py-6 rounded-2xl shadow-lg shadow-rose-200"
                      >
                        <Play size={18} className="mr-2" /> JOIN LIVE CLASS
                      </Button>
                    ) : (
                      <div className="text-center p-3 rounded-2xl bg-slate-50 border border-slate-100">
                        <p className="text-[10px] font-black uppercase text-slate-400">Class starts in</p>
                        <p className="text-sm font-bold text-slate-600">
                          {new Date(session.start_time).getTime() > Date.now() 
                            ? "Waiting for teacher..."
                            : "Starting soon..."}
                        </p>
                      </div>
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
