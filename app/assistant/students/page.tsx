"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, Search, GraduationCap, Phone, MapPin, Calendar, Loader2 } from "lucide-react"
import { useAuthStore, useClassStore, useStudentStore } from "@/lib/store"
import { useRouter } from "next/navigation"

export default function AssistantStudentsPage() {
  const router = useRouter()
  const { user } = useAuthStore()
  const { classes, fetchClasses, fetchClassByTeacher } = useClassStore()
  const { students, isLoading, fetchStudents, subscribe } = useStudentStore()
  const [search, setSearch] = useState("")

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchClassByTeacher(user.schoolId, user.id)
    }
  }, [user?.schoolId, user?.id, fetchClassByTeacher])

  useEffect(() => {
    if (user?.schoolId && classes.length > 0) {
      const classIds = classes.map((c: any) => c.id)
      fetchStudents(user.schoolId, classIds)
      const unsub = subscribe(user.schoolId, classIds)
      return () => unsub()
    }
  }, [user, classes, fetchStudents, subscribe])

  const filtered = students.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.roll?.toString().includes(search)
  )

  const classNames = classes.map(c => `${c.name}-${c.section}`).join(', ')

  return (
    <DashboardLayout role="assistant">
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight">Class Students</h1>
            <p className="text-sm text-muted-foreground font-medium italic">
              {classes.length > 0 ? `Assigned to: ${classNames}` : 'Loading assignment...'}
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
            <input
              type="text"
              placeholder="Search by name or roll..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl border bg-background font-bold text-sm outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card className="border-none bg-emerald-500/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Total Students</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black text-emerald-600">{students.length}</div>
            </CardContent>
          </Card>
        </div>

        {isLoading ? (
          <div className="py-20 text-center">
            <Loader2 className="animate-spin mx-auto text-primary" size={32} />
            <p className="mt-4 text-sm font-bold text-muted-foreground">Fetching student records...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center border-2 border-dashed rounded-3xl">
            <GraduationCap size={48} className="mx-auto text-muted-foreground opacity-20 mb-4" />
            <p className="text-muted-foreground font-bold italic">No students found for this class.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((s) => (
              <Card key={s.id} className="overflow-hidden border-2 border-border/40 hover:border-primary/50 transition-all group">
                <CardContent className="p-0">
                  <div className="p-6 space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-black text-xl shadow-inner">
                        {s.id_card_photo_url ? (
                          <img src={s.id_card_photo_url} alt={s.name} className="w-full h-full object-cover rounded-2xl" />
                        ) : (
                          s.name[0]
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-black text-lg truncate leading-tight group-hover:text-primary transition-colors">{s.name}</h3>
                        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mt-0.5">Roll No: {s.roll}</p>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <Phone size={14} className="text-primary/60" />
                        <span className="text-xs font-bold">{s.parent_phone || 'N/A'}</span>
                      </div>
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <MapPin size={14} className="text-primary/60" />
                        <span className="text-xs font-bold truncate">{s.address || 'Address not provided'}</span>
                      </div>
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <Calendar size={14} className="text-primary/60" />
                        <span className="text-xs font-bold uppercase tracking-tighter">Joined: {new Date(s.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-dashed flex items-center justify-between">
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                        s.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {s.status}
                      </span>
                      <button 
                        onClick={() => router.push(`/assistant/students/${s.id}`)}
                        className="text-[10px] font-black text-primary uppercase hover:underline"
                      >
                        View Profile
                      </button>
                    </div>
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
