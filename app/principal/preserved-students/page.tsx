"use client"

import { useEffect, useState } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuthStore, useClassStore, useStudentStore } from "@/lib/store"
import { Archive, CalendarRange, Eye, GraduationCap, Loader2, RotateCcw, Search, X } from "lucide-react"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"
import PreservedStudentDetails from "./preserved-student-details"

export default function PreservedStudentsPage() {
  const { user } = useAuthStore()
  const { students, isLoading, fetchStudents, subscribe, restoreTransferredStudent } = useStudentStore()
  const { classes, fetchClasses, subscribe: subscribeClasses } = useClassStore()
  const [search, setSearch] = useState("")
  const [sessions, setSessions] = useState<any[]>([])
  const [sessionFilter, setSessionFilter] = useState("all")
  const [classFilter, setClassFilter] = useState("all")
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null)
  const [restoringId, setRestoringId] = useState<string | null>(null)

  useEffect(() => {
    if (!user?.schoolId) return

    fetchStudents(user.schoolId)
    fetchClasses(user.schoolId)
    supabase.from("academic_sessions").select("*").eq("school_id", user.schoolId).order("start_date", { ascending: false }).then(({ data }) => setSessions(data || []))

    const unsubStudents = subscribe(user.schoolId)
    const unsubClasses = subscribeClasses(user.schoolId)

    return () => {
      unsubStudents()
      unsubClasses()
    }
  }, [user?.schoolId, fetchStudents, fetchClasses, subscribe, subscribeClasses])

  const preservedStudents = students.filter((student: any) => student.status === "transferred")
  const filteredPreserved = preservedStudents.filter((student: any) => {
    const query = search.toLowerCase()
    const matchSearch =
      student.name?.toLowerCase().includes(query) ||
      student.admission_number?.toLowerCase().includes(query) ||
      student.roll?.toString().toLowerCase().includes(query) ||
      student.email?.toLowerCase().includes(query)
    const matchClass = classFilter === "all" || student.class_id === classFilter
    const matchSession = sessionFilter === "all" || student.session_id === sessionFilter
    return matchSearch && matchClass && matchSession
  })

  const sessionGroups = sessions
    .map((session: any) => ({
      ...session,
      classGroups: classes.map((cls: any) => ({
        ...cls,
        students: filteredPreserved.filter((student: any) => student.session_id === session.id && student.class_id === cls.id)
      })).filter((group: any) => group.students.length > 0),
      studentsWithoutClass: filteredPreserved.filter((student: any) => student.session_id === session.id && (!student.class_id || !classes.some((cls: any) => cls.id === student.class_id)))
    }))
    .filter((session: any) => session.classGroups.length > 0 || session.studentsWithoutClass.length > 0)

  const studentsWithoutSession = filteredPreserved.filter((student: any) => !student.session_id || !sessions.some((session: any) => session.id === student.session_id))
  const selectedSession = sessions.find((session: any) => session.id === selectedStudent?.session_id)

  const handleRestore = async (student: any) => {
    if (!user?.schoolId || restoringId) return
    const ok = window.confirm(`Restore ${student.name} back to active students in ${student.class || "the same class"}? No data will be deleted or reset.`)
    if (!ok) return

    setRestoringId(student.id)
    const success = await restoreTransferredStudent(user.schoolId, student.id)
    if (success) {
      toast.success("Student restored to active list")
      setSelectedStudent(null)
      fetchStudents(user.schoolId)
    } else {
      toast.error("Failed to restore student")
    }
    setRestoringId(null)
  }

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Preserved Students</h1>
            <p className="text-sm text-muted-foreground">Session → Class → Student complete historical records.</p>
          </div>
          <div className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-sm font-black uppercase">
            {preservedStudents.length} Preserved
          </div>
        </div>

        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search preserved students..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <select
                value={sessionFilter}
                onChange={(e) => setSessionFilter(e.target.value)}
                className="px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm outline-none"
              >
                <option value="all">All Sessions</option>
                {sessions.map((session: any) => <option key={session.id} value={session.id}>{session.name}</option>)}
              </select>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm outline-none"
              >
                <option value="all">All Classes</option>
                {classes.map((cls: any) => <option key={cls.id} value={cls.id}>{cls.name} {cls.section || ""}</option>)}
              </select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-black flex items-center gap-2">
              <Archive size={18} className="text-amber-600" /> Session & Class Wise Preserved Records
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-primary" />
              </div>
            ) : filteredPreserved.length === 0 ? (
              <div className="py-14 text-center">
                <Archive size={36} className="mx-auto text-muted-foreground mb-3" />
                <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest">No preserved students found</p>
              </div>
            ) : (
              <>
                {sessionGroups.map((session: any) => (
                  <div key={session.id} className="rounded-2xl border-2 border-amber-200/70 bg-background overflow-hidden">
                    <div className="px-4 py-3 bg-amber-100/70 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <p className="text-sm font-black uppercase text-amber-900 flex items-center gap-2"><CalendarRange size={16} /> Session {session.name}</p>
                      <span className="text-[10px] font-black uppercase text-amber-700">{session.start_date} — {session.end_date}</span>
                    </div>
                    <div className="p-3 space-y-3">
                      {session.classGroups.map((group: any) => <ClassGroup key={group.id} group={group} onView={setSelectedStudent} onRestore={handleRestore} restoringId={restoringId} />)}
                      {session.studentsWithoutClass.length > 0 && <ClassGroup group={{ id: `unlinked-${session.id}`, name: "Not Linked", section: "", students: session.studentsWithoutClass }} onView={setSelectedStudent} onRestore={handleRestore} restoringId={restoringId} />}
                    </div>
                  </div>
                ))}
                {studentsWithoutSession.length > 0 && <ClassGroup group={{ id: "no-session", name: "Session Not Linked", section: "", students: studentsWithoutSession }} onView={setSelectedStudent} onRestore={handleRestore} restoringId={restoringId} />}
              </>
            )}
          </CardContent>
        </Card>

        {selectedStudent && (
          <div className="fixed inset-0 z-[70] bg-background/80 backdrop-blur-sm overflow-y-auto overscroll-contain">
            <div className="min-h-full flex items-start justify-center p-4 py-6 sm:py-8">
              <Card className="w-full max-w-5xl max-h-[calc(100vh-3rem)] sm:max-h-[calc(100vh-4rem)] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col min-h-0">
                <CardHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur flex flex-row items-center justify-between space-y-0 pb-4 border-b">
                  <div className="min-w-0 pr-3">
                    <CardTitle className="text-xl font-black truncate">{selectedStudent.name}</CardTitle>
                    <p className="text-xs font-bold uppercase text-amber-700 mt-1">{selectedSession?.name || "Session not linked"} • Class {selectedStudent.class || "N/A"}</p>
                  </div>
                  <button onClick={() => setSelectedStudent(null)} className="p-2 rounded-lg hover:bg-secondary transition-colors flex-shrink-0">
                    <X size={20} />
                  </button>
                </CardHeader>
              <CardContent className="space-y-6 overflow-y-auto p-4 sm:p-6 min-h-0">
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-3xl bg-amber-100 text-amber-700 flex items-center justify-center font-black text-2xl uppercase overflow-hidden border border-amber-200">
                    {selectedStudent.id_card_photo_url ? (
                      <img src={selectedStudent.id_card_photo_url} alt={selectedStudent.name} className="w-full h-full object-cover" />
                    ) : (
                      selectedStudent.name?.[0] || "S"
                    )}
                  </div>
                  <div>
                    <h2 className="text-2xl font-black">{selectedStudent.name}</h2>
                    <p className="text-sm font-bold text-muted-foreground">Roll {selectedStudent.roll || "N/A"} - Adm No {selectedStudent.admission_number || "N/A"}</p>
                    <span className="inline-flex mt-2 px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-[10px] font-black uppercase">Transfer Out Preserved</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <DetailGroup title="Identity Details" items={[
                    ["Gender", selectedStudent.gender],
                    ["Date of Birth", selectedStudent.dob],
                    ["Blood Group", selectedStudent.blood_group],
                    ["Admission Date", selectedStudent.admission_date],
                    ["Aadhar Card No.", selectedStudent.aadhar_card_number],
                    ["PEN Number", selectedStudent.pen_number],
                    ["Caste Category", selectedStudent.caste_category],
                    ["Religion", selectedStudent.religion],
                  ]} />
                  <DetailGroup title="Family & Contact" items={[
                    ["Father's Name", selectedStudent.father_name],
                    ["Mother's Name", selectedStudent.mother_name],
                    ["Parent Phone", selectedStudent.parent_phone],
                    ["Email", selectedStudent.email],
                  ]} />
                </div>

                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Address</p>
                  <div className="p-4 rounded-2xl bg-secondary/30 border border-border/50">
                    <p className="text-sm font-medium leading-relaxed">{selectedStudent.address || "No address records found."}</p>
                  </div>
                </div>

                <div className="border-t pt-6">
                  <h3 className="mb-4 text-sm font-black uppercase tracking-widest">Complete Session Record</h3>
                  <PreservedStudentDetails student={selectedStudent} session={selectedSession} />
                </div>

                <button
                  onClick={() => handleRestore(selectedStudent)}
                  disabled={restoringId === selectedStudent.id}
                  className="w-full py-3 rounded-xl bg-emerald-600 text-white font-black hover:bg-emerald-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {restoringId === selectedStudent.id ? <Loader2 className="animate-spin" size={18} /> : <RotateCcw size={18} />}
                  Restore To Active Students
                </button>
              </CardContent>
            </Card>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

function PreservedStudentRow({
  student,
  onView,
  onRestore,
  isRestoring
}: {
  student: any
  onView: () => void
  onRestore: () => void
  isRestoring: boolean
}) {
  return (
    <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-secondary/30 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-black text-xs uppercase overflow-hidden border border-amber-200 flex-shrink-0">
          {student.id_card_photo_url ? <img src={student.id_card_photo_url} alt={student.name} className="w-full h-full object-cover" /> : student.name?.[0] || "S"}
        </div>
        <div className="min-w-0">
          <p className="font-bold text-sm truncate">{student.name}</p>
          <p className="text-[10px] font-bold text-muted-foreground uppercase">Roll {student.roll || "N/A"} - Adm No {student.admission_number || "N/A"}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
        <button onClick={onView} className="px-3 py-1.5 rounded-lg bg-secondary text-xs font-black uppercase hover:bg-secondary/80 transition-colors flex items-center gap-1">
          <Eye size={13} /> View
        </button>
        <button
          onClick={onRestore}
          disabled={isRestoring}
          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-black uppercase hover:bg-emerald-700 transition-colors flex items-center gap-1 disabled:opacity-50"
        >
          {isRestoring ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />} Restore
        </button>
      </div>
    </div>
  )
}

function ClassGroup({ group, onView, onRestore, restoringId }: { group: any; onView: (student: any) => void; onRestore: (student: any) => void; restoringId: string | null }) {
  return (
    <div className="rounded-xl border bg-background overflow-hidden">
      <div className="px-4 py-3 bg-amber-50 border-b flex items-center justify-between gap-3">
        <p className="text-xs font-black uppercase text-amber-800 flex items-center gap-2"><GraduationCap size={14} /> Class {group.name} {group.section || ""}</p>
        <span className="text-[10px] font-black uppercase text-amber-700">{group.students.length} students</span>
      </div>
      <div className="divide-y">
        {group.students.map((student: any) => <PreservedStudentRow key={student.id} student={student} onView={() => onView(student)} onRestore={() => onRestore(student)} isRestoring={restoringId === student.id} />)}
      </div>
    </div>
  )
}

function DetailGroup({ title, items }: { title: string; items: Array<[string, any]> }) {
  return (
    <div className="space-y-4">
      <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">{title}</h4>
      <div className="grid grid-cols-2 gap-4">
        {items.map(([label, value]) => (
          <div key={label}>
            <p className="text-[10px] text-muted-foreground uppercase font-bold">{label}</p>
            <p className="font-bold break-words">{value || "N/A"}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
