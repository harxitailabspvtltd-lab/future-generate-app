"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Video, Plus, Loader2, X, Play, Calendar, Clock, User, FileText } from "lucide-react"
import { useAuthStore, useClassStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"

export default function TeacherLiveClassesPage() {
  const { user } = useAuthStore()
  const { classes, fetchClassByTeacher, isLoading: isClassLoading } = useClassStore()
  const [sessions, setSessions] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Form State
  const [formData, setFormData] = useState({
    subject: "",
    topic: "",
    startTime: "",
  })

  const myClass = classes.find((c: any) => c.teacher_id === user?.id) || classes[0]

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchClassByTeacher(user.schoolId, user.id)
      fetchSessions()
    }
  }, [user])

  const fetchSessions = async () => {
    if (!user?.id) return
    setIsLoading(true)
    const { data, error } = await supabase
      .from("live_sessions")
      .select(`
        *,
        classes (name, section)
      `)
      .eq("teacher_id", user.id)
      .order("start_time", { ascending: false })

    if (error) {
      toast.error("Failed to fetch sessions")
    } else {
      setSessions(data || [])
    }
    setIsLoading(false)
  }

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId || !myClass?.id || !user?.id) {
      toast.error("Missing required information")
      return
    }

    setIsSubmitting(true)
    
    // Generate Jitsi link
    const roomName = `FGS-${user.schoolId.substring(0, 8)}-${myClass.name}-${formData.subject.replace(/\s+/g, '-')}`.toLowerCase()
    const meetingLink = `https://meet.jit.si/${roomName}`

    const { error } = await supabase.from("live_sessions").insert({
      school_id: user.schoolId,
      class_id: myClass.id,
      teacher_id: user.id,
      subject: formData.subject,
      topic: formData.topic,
      meeting_link: meetingLink,
      start_time: formData.startTime ? new Date(formData.startTime).toISOString() : new Date().toISOString(),
      status: "scheduled"
    })

    if (error) {
      toast.error("Failed to create session")
    } else {
      toast.success("Live session scheduled!")
      setShowCreateModal(false)
      fetchSessions()
      setFormData({ subject: "", topic: "", startTime: "" })
    }
    setIsSubmitting(false)
  }

  const startSession = async (id: string, link: string, startTime: string) => {
    const now = new Date();
    const scheduledTime = new Date(startTime);

    // Allow starting 5 minutes early for preparation, but not before that
    const earlyAccessBuffer = 5 * 60 * 1000; // 5 minutes in ms
    
    if (now.getTime() < scheduledTime.getTime() - earlyAccessBuffer) {
      toast.error("You cannot start this class yet.", {
        description: `Please wait until ${scheduledTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      });
      return;
    }

    const { error } = await supabase
      .from("live_sessions")
      .update({ status: "live" })
      .eq("id", id)

    if (error) {
      toast.error("Failed to start session")
    } else {
      window.open(link, "_blank")
      fetchSessions()
    }
  }

  const endSession = async (id: string) => {
    const { error } = await supabase
      .from("live_sessions")
      .update({ status: "completed" })
      .eq("id", id)

    if (error) {
      toast.error("Failed to end session")
    } else {
      toast.success("Session ended")
      fetchSessions()
    }
  }

  return (
    <DashboardLayout role="teacher">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Live Classes</h1>
            <p className="text-sm text-muted-foreground">Schedule and manage your live video sessions</p>
          </div>
          {myClass && (
            <Button onClick={() => setShowCreateModal(true)} className="flex items-center gap-2">
              <Plus size={16} /> Schedule Class
            </Button>
          )}
        </div>

        {!myClass && !isClassLoading && (
          <div className="bg-amber-50 text-amber-700 p-6 rounded-xl border border-amber-200 text-center">
            <Video className="mx-auto mb-2 opacity-50" size={40} />
            <h2 className="font-bold text-lg">No Class Assigned</h2>
            <p className="text-sm">You need to be assigned to a class to start live sessions.</p>
          </div>
        )}

        {myClass && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {isLoading ? (
              <div className="col-span-full py-12 text-center">
                <Loader2 className="animate-spin mx-auto text-primary" />
              </div>
            ) : sessions.length === 0 ? (
              <div className="col-span-full py-12 text-center text-muted-foreground">
                <Video size={40} className="mx-auto mb-2 opacity-20" />
                <p>No live classes scheduled yet.</p>
              </div>
            ) : sessions.map((session) => (
              <Card key={session.id} className={`overflow-hidden border-none shadow-md ${
                session.status === 'live' ? 'ring-2 ring-rose-500 ring-offset-2' : ''
              }`}>
                <CardHeader className={`${
                  session.status === 'live' ? 'bg-rose-500' : 
                  session.status === 'completed' ? 'bg-slate-500' : 'bg-primary'
                } text-white p-4`}>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase tracking-widest opacity-80">
                      {session.classes?.name}{session.classes?.section ? `-${session.classes?.section}` : ""}
                    </span>
                    {session.status === 'live' && (
                      <span className="flex items-center gap-1 bg-white text-rose-500 px-2 py-0.5 rounded-full text-[10px] font-black animate-pulse">
                        <span className="w-1.5 h-1.5 bg-rose-500 rounded-full"></span>
                        LIVE
                      </span>
                    )}
                  </div>
                  <CardTitle className="text-lg font-bold mt-1">{session.subject}</CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar size={14} />
                    <span>{new Date(session.start_time).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock size={14} />
                    <span>{new Date(session.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  {session.topic && (
                    <div className="flex items-start gap-2 text-sm text-muted-foreground">
                      <FileText size={14} className="mt-0.5 shrink-0" />
                      <span>{session.topic}</span>
                    </div>
                  )}
                  
                  <div className="pt-2 flex gap-2">
                    {session.status === 'scheduled' && (
                      <Button 
                        onClick={() => startSession(session.id, session.meeting_link, session.start_time)}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        <Play size={16} className="mr-2" /> Start Now
                      </Button>
                    )}
                    {session.status === 'live' && (
                      <>
                        <Button 
                          onClick={() => window.open(session.meeting_link, "_blank")}
                          className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold"
                        >
                          Join Session
                        </Button>
                        <Button 
                          onClick={() => endSession(session.id)}
                          variant="outline"
                          className="flex-1 border-rose-200 text-rose-600 hover:bg-rose-50 font-bold"
                        >
                          End
                        </Button>
                      </>
                    )}
                    {session.status === 'completed' && (
                      <Button disabled className="w-full bg-slate-100 text-slate-400 font-bold border-none">
                        Completed
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Create Session Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <Card className="w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
              <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
                <CardTitle className="text-xl font-black">Schedule Live Class</CardTitle>
                <button onClick={() => setShowCreateModal(false)} className="text-muted-foreground hover:text-foreground">
                  <X size={20} />
                </button>
              </CardHeader>
              <CardContent className="pt-6">
                <form onSubmit={handleCreateSession} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-muted-foreground">Subject</label>
                    <Input 
                      required
                      placeholder="e.g. Physics"
                      value={formData.subject}
                      onChange={(e) => setFormData({...formData, subject: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-muted-foreground">Topic (Optional)</label>
                    <Input 
                      placeholder="e.g. Newton's Laws of Motion"
                      value={formData.topic}
                      onChange={(e) => setFormData({...formData, topic: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-muted-foreground">Start Time</label>
                    <Input 
                      type="datetime-local"
                      value={formData.startTime}
                      onChange={(e) => setFormData({...formData, startTime: e.target.value})}
                    />
                  </div>
                  <div className="flex gap-3 pt-4">
                    <Button type="button" variant="ghost" onClick={() => setShowCreateModal(false)} className="flex-1">Cancel</Button>
                    <Button 
                      type="submit" 
                      disabled={isSubmitting}
                      className="flex-1 bg-primary text-white font-black"
                    >
                      {isSubmitting ? <Loader2 className="animate-spin" /> : "Schedule Now"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
