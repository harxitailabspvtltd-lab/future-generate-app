"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Video, Loader2, Search, Filter, Calendar, Clock, User, School, Plus, X } from "lucide-react"
import { useAuthStore, useClassStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"

export default function PrincipalLiveClassesPage() {
  const { user } = useAuthStore()
  const [sessions, setSessions] = useState<any[]>([])
  const [classTeachers, setClassTeachers] = useState<any[]>([])
  const [classesList, setClassesList] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isTeacherLoading, setIsTeacherLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Form State
  const [formData, setFormData] = useState({
    class_id: "",
    teacher_id: "",
    subject: "",
    topic: "",
    startTime: "",
  })

  useEffect(() => {
    if (user?.schoolId) {
      fetchSessions()
      fetchInitialData()
    }
  }, [user])

  const fetchInitialData = async () => {
    if (!user?.schoolId) return

    // Fetch classes
    const { data: cData } = await supabase
      .from("classes")
      .select("id, name, section")
      .eq("school_id", user.schoolId)

    setClassesList(cData || [])
  }

  const fetchTeachersForClass = async (classId: string) => {
    if (!user?.schoolId || !classId) {
      setClassTeachers([])
      return
    }

    setIsTeacherLoading(true)
    const { data, error } = await supabase
      .from("timetables")
      .select("teacher_id, profiles:teacher_id (id, full_name)")
      .eq("school_id", user.schoolId)
      .eq("class_id", classId)

    if (error) {
      toast.error("Failed to fetch timetable teachers")
      setClassTeachers([])
    } else {
      const uniqueTeachers = Array.from(
        new Map(
          (data || [])
            .filter((entry: any) => entry.teacher_id && entry.profiles)
            .map((entry: any) => [entry.teacher_id, entry.profiles])
        ).values()
      )
      setClassTeachers(uniqueTeachers)
    }
    setIsTeacherLoading(false)
  }

  useEffect(() => {
    if (formData.class_id) {
      fetchTeachersForClass(formData.class_id)
    } else {
      setClassTeachers([])
    }
  }, [formData.class_id, user?.schoolId])

  const fetchSessions = async () => {
    if (!user?.schoolId) return
    setIsLoading(true)
    const { data, error } = await supabase
      .from("live_sessions")
      .select(`
        *,
        classes (name, section),
        teacher:teacher_id (full_name)
      `)
      .eq("school_id", user.schoolId)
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
    if (!user?.schoolId || !formData.class_id || !formData.teacher_id) {
      toast.error("Please fill all required fields")
      return
    }

    if (!classTeachers.some((teacher: any) => teacher.id === formData.teacher_id)) {
      toast.error("Selected teacher is not assigned in this class timetable")
      return
    }

    setIsSubmitting(true)
    
    const selectedClass = classesList.find(c => c.id === formData.class_id)
    const roomName = `FGS-${user.schoolId.substring(0, 8)}-${selectedClass?.name}-${formData.subject.replace(/\s+/g, '-')}`.toLowerCase()
    const meetingLink = `https://meet.jit.si/${roomName}`

    const { error } = await supabase.from("live_sessions").insert({
      school_id: user.schoolId,
      class_id: formData.class_id,
      teacher_id: formData.teacher_id,
      subject: formData.subject,
      topic: formData.topic,
      meeting_link: meetingLink,
      start_time: formData.startTime ? new Date(formData.startTime).toISOString() : new Date().toISOString(),
      status: "scheduled"
    })

    if (error) {
      toast.error("Failed to schedule session")
    } else {
      toast.success("Live session scheduled successfully!")
      setShowCreateModal(false)
      fetchSessions()
      setFormData({ class_id: "", teacher_id: "", subject: "", topic: "", startTime: "" })
    }
    setIsSubmitting(false)
  }

  const filteredSessions = sessions.filter(s => 
    s.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.teacher?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.classes?.name?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Live Class Monitoring</h1>
            <p className="text-sm text-muted-foreground">Schedule and oversee all live sessions</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
              <Input 
                placeholder="Search sessions..." 
                className="pl-9 w-48 md:w-64 h-10 rounded-xl"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button onClick={() => setShowCreateModal(true)} className="flex items-center gap-2 h-10 rounded-xl font-bold">
              <Plus size={18} /> Schedule Class
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="border-none bg-rose-500/10 text-rose-600">
                <CardContent className="p-4 flex items-center gap-4">
                    <div className="p-2 rounded-lg bg-rose-500 text-white animate-pulse">
                        <Video size={20} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase opacity-70">Live Now</p>
                        <p className="text-xl font-black">{sessions.filter(s => s.status === 'live').length}</p>
                    </div>
                </CardContent>
            </Card>
            <Card className="border-none bg-primary/10 text-primary">
                <CardContent className="p-4 flex items-center gap-4">
                    <div className="p-2 rounded-lg bg-primary text-white">
                        <Calendar size={20} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase opacity-70">Scheduled</p>
                        <p className="text-xl font-black">{sessions.filter(s => s.status === 'scheduled').length}</p>
                    </div>
                </CardContent>
            </Card>
            <Card className="border-none bg-emerald-500/10 text-emerald-600">
                <CardContent className="p-4 flex items-center gap-4">
                    <div className="p-2 rounded-lg bg-emerald-500 text-white">
                        <School size={20} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase opacity-70">Completed</p>
                        <p className="text-xl font-black">{sessions.filter(s => s.status === 'completed').length}</p>
                    </div>
                </CardContent>
            </Card>
        </div>

        <Card className="border-none shadow-sm overflow-hidden">
          <CardHeader className="bg-secondary/30">
            <CardTitle className="text-lg font-bold">Session History</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground font-medium uppercase text-[10px] tracking-wider">
                    <th className="py-4 px-6">Class</th>
                    <th className="py-4 px-6">Subject</th>
                    <th className="py-4 px-6">Teacher</th>
                    <th className="py-4 px-6">Date & Time</th>
                    <th className="py-4 px-6">Status</th>
                    <th className="py-4 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center">
                        <Loader2 className="animate-spin mx-auto text-primary" />
                      </td>
                    </tr>
                  ) : filteredSessions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-muted-foreground">
                        No live sessions found.
                      </td>
                    </tr>
                  ) : filteredSessions.map((s) => (
                    <tr key={s.id} className="border-b border-border/50 hover:bg-secondary/10 transition-colors">
                      <td className="py-4 px-6 font-bold">{s.classes?.name}-{s.classes?.section}</td>
                      <td className="py-4 px-6">
                        <p className="font-bold">{s.subject}</p>
                        <p className="text-[10px] text-muted-foreground">{s.topic}</p>
                      </td>
                      <td className="py-4 px-6 font-medium">{s.teacher?.full_name}</td>
                      <td className="py-4 px-6 text-xs">
                        <div className="flex items-center gap-1 mb-1">
                          <Calendar size={12} className="text-muted-foreground" />
                          {new Date(s.start_time).toLocaleDateString()}
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock size={12} className="text-muted-foreground" />
                          {new Date(s.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase ${
                          s.status === 'live' ? 'bg-rose-100 text-rose-600 animate-pulse' :
                          s.status === 'completed' ? 'bg-emerald-100 text-emerald-600' :
                          'bg-primary/10 text-primary'
                        }`}>
                          {s.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          className="text-xs h-8 rounded-lg"
                          onClick={() => window.open(s.meeting_link, "_blank")}
                        >
                          Join to Monitor
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Schedule Class Modal */}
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
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Select Class</label>
                        <select 
                            required
                            className="w-full px-3 py-2 rounded-xl border bg-background text-sm"
                            value={formData.class_id}
                            onChange={(e) => setFormData({...formData, class_id: e.target.value, teacher_id: ""})}
                        >
                            <option value="">Choose...</option>
                            {classesList.map(c => (
                                <option key={c.id} value={c.id}>{c.name} {c.section}</option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Select Teacher</label>
                        <select 
                            required
                            className="w-full px-3 py-2 rounded-xl border bg-background text-sm"
                            value={formData.teacher_id}
                            onChange={(e) => setFormData({...formData, teacher_id: e.target.value})}
                            disabled={!formData.class_id || isTeacherLoading || classTeachers.length === 0}
                        >
                            <option value="">
                              {!formData.class_id ? "Select class first" : isTeacherLoading ? "Loading teachers..." : classTeachers.length === 0 ? "No timetable teacher" : "Choose..."}
                            </option>
                            {classTeachers.map((t: any) => (
                                <option key={t.id} value={t.id}>{t.full_name}</option>
                            ))}
                        </select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-muted-foreground">Subject</label>
                    <Input 
                      required
                      placeholder="e.g. Mathematics"
                      value={formData.subject}
                      onChange={(e) => setFormData({...formData, subject: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-muted-foreground">Topic (Optional)</label>
                    <Input 
                      placeholder="e.g. Calculus Introduction"
                      value={formData.topic}
                      onChange={(e) => setFormData({...formData, topic: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-muted-foreground">Start Time</label>
                    <Input 
                      type="datetime-local"
                      required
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
                      {isSubmitting ? <Loader2 className="animate-spin" /> : "Schedule Class"}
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
