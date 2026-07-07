"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, GraduationCap, Search, Filter, Plus, Loader2, X, Trash2, ArrowUpRight, BookOpen } from "lucide-react"
import { useAuthStore, useClassStore, useStudentStore, useSessionStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StudentAdmissionForm } from "@/components/dashboard/student-admission-form"
import { toast } from "sonner"

export default function AssistantMyClassPage() {
  const { user } = useAuthStore()
  const { classes, fetchClasses, fetchClassByTeacher, isLoading: isClassLoading } = useClassStore()
  const { students, fetchStudents, deleteStudent, promoteStudent, isLoading: isStudentLoading, subscribe: subscribeStudents } = useStudentStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  
  const [showAddModal, setShowAddModal] = useState(false)
  const [showPromoteModal, setShowPromoteModal] = useState(false)
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [promoteData, setPromoteData] = useState({ class_id: "", class_name: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [search, setSearch] = useState("")
  
  const myClass = classes.find((c: any) => c.class_teacher_id === user?.id) || classes[0]
  const selectedStudent = students.find((s: any) => s.id === selectedStudentId)

  const handleDeleteStudent = async (id: string, name: string) => {
    if (!user?.schoolId) return
    if (window.confirm(`Are you sure you want to delete ${name}? This will deactivate their login and mark them as left.`)) {
      setIsSubmitting(true)
      const success = await deleteStudent(user.schoolId, id)
      if (success) {
        toast.success("Student removed successfully")
      } else {
        toast.error("Failed to remove student")
      }
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchClassByTeacher(user.schoolId, user.id)
      fetchClasses(user.schoolId)
      fetchActiveSession(user.schoolId)
    }
  }, [user, fetchClassByTeacher, fetchClasses, fetchActiveSession])

  useEffect(() => {
    if (user?.schoolId && classes.length > 0) {
      const classIds = classes.map((c: any) => c.id)
      fetchStudents(user.schoolId, classIds)
      const unsub = subscribeStudents(user.schoolId, classIds)
      return () => unsub()
    }
  }, [user, classes, fetchStudents, subscribeStudents])

  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    s.roll?.toString().includes(search)
  )

  return (
    <DashboardLayout role="assistant">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground flex items-center gap-3">
              <BookOpen className="text-primary" /> My Students
            </h1>
            <p className="text-sm text-muted-foreground font-medium italic">Manage students from your assigned classes and first periods</p>
          </div>
          {classes.length > 0 && (
            <Button onClick={() => setShowAddModal(true)} className="flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-white font-black uppercase text-xs shadow-lg shadow-primary/20">
              <Plus size={16} /> Add Student
            </Button>
          )}
        </div>

        {classes.length === 0 && !isClassLoading && (
          <div className="bg-amber-50 text-amber-700 p-12 rounded-3xl border-2 border-dashed border-amber-200 text-center">
            <Users className="mx-auto mb-4 opacity-50" size={48} />
            <h2 className="font-black text-xl uppercase">No Class Assigned</h2>
            <p className="text-sm font-medium mt-2">You haven't been assigned to a class or any first period yet. Please contact the administrator.</p>
          </div>
        )}

        {classes.length > 0 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="border-none bg-primary/5 shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Assigned Classes</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-black text-primary uppercase">
                    {classes.length === 1 
                      ? `${classes[0].name}${classes[0].section ? `-${classes[0].section}` : ""}`
                      : `${classes.length} Classes`
                    }
                  </div>
                </CardContent>
              </Card>
              <Card className="border-none bg-emerald-50 shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Total Students</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-black text-emerald-600">{students.length}</div>
                </CardContent>
              </Card>
              <Card className="border-none bg-orange-50 shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Active Session</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-black text-orange-600 uppercase">{activeSession?.name || 'Loading...'}</div>
                </CardContent>
              </Card>
            </div>

            <Card className="border-none shadow-sm overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between border-b bg-muted/20">
                <CardTitle className="text-sm font-black uppercase tracking-widest">Class Registry</CardTitle>
                <div className="flex gap-2">
                   <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
                      <Input 
                        placeholder="Search students..." 
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-9 h-10 text-xs w-48 md:w-64 rounded-xl border-border/50 bg-background font-bold" 
                      />
                   </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-muted/30 border-b text-left text-muted-foreground font-black uppercase text-[10px] tracking-widest">
                        <th className="py-4 px-6">Roll No</th>
                        <th className="py-4 px-6">Student Name</th>
                        <th className="py-4 px-6">Gender</th>
                        <th className="py-4 px-6">Parent Contact</th>
                        <th className="py-4 px-6 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {isStudentLoading ? (
                        <tr>
                          <td colSpan={5} className="py-20 text-center">
                            <Loader2 className="animate-spin mx-auto text-primary" size={32} />
                            <p className="text-[10px] font-black uppercase text-muted-foreground mt-4 tracking-widest">Loading registry...</p>
                          </td>
                        </tr>
                      ) : filteredStudents.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-20 text-center text-muted-foreground italic font-medium">
                            No students found matching your search.
                          </td>
                        </tr>
                      ) : filteredStudents.map((s) => (
                        <tr key={s.id} className="hover:bg-secondary/20 transition-colors group">
                          <td className="py-4 px-6 font-black text-muted-foreground">{s.roll || '--'}</td>
                          <td className="py-4 px-6 font-black text-foreground uppercase tracking-tight group-hover:text-primary transition-colors">{s.name}</td>
                          <td className="py-4 px-6 text-[10px] uppercase font-black text-muted-foreground">{s.gender}</td>
                          <td className="py-4 px-6 font-bold text-muted-foreground">{s.parent_phone || s.phone || 'N/A'}</td>
                          <td className="py-4 px-6 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase tracking-wider">
                                {s.status || 'Active'}
                              </span>
                              <button 
                                onClick={() => {
                                  setSelectedStudentId(s.id);
                                  setShowPromoteModal(true);
                                }}
                                className="p-2 rounded-xl hover:bg-emerald-50 text-emerald-600 transition-all active:scale-90"
                                title="Promote Student"
                              >
                                <ArrowUpRight size={18} />
                              </button>
                              <button 
                                onClick={() => handleDeleteStudent(s.id, s.name)}
                                disabled={isSubmitting}
                                className="p-2 rounded-xl hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-all active:scale-90 disabled:opacity-50"
                                title="Remove Student"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {/* Unified Add Student Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
            <Card className="w-full max-w-lg shadow-2xl border-2 border-border max-h-[90vh] overflow-y-auto">
              <CardHeader className="flex flex-row items-center justify-between border-b pb-4 sticky top-0 bg-card z-10">
                <CardTitle className="text-xl font-black uppercase tracking-tight">Student Admission</CardTitle>
                <button onClick={() => setShowAddModal(false)} className="p-2 hover:bg-secondary rounded-xl transition-colors">
                  <X size={20} />
                </button>
              </CardHeader>
              <div className="p-6">
                <StudentAdmissionForm
                  schoolId={user?.schoolId || ""}
                  sessionId={activeSession?.id || ""}
                  classes={classes}
                  initialClassId={myClass?.id}
                  isTeacher={true}
                  onSuccess={() => {
                    setShowAddModal(false)
                    const classIds = classes.map((c: any) => c.id)
                    fetchStudents(user?.schoolId || "", classIds)
                  }}
                />
              </div>
            </Card>
          </div>
        )}

        {/* Promote Student Modal */}
        {showPromoteModal && selectedStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in zoom-in-95 duration-200">
            <Card className="w-full max-w-md shadow-2xl border-2 border-border rounded-3xl overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between border-b pb-4 bg-muted/20">
                <CardTitle className="text-xl font-black uppercase tracking-tight">Promote Student</CardTitle>
                <button onClick={() => setShowPromoteModal(false)} className="p-2 hover:bg-secondary rounded-xl transition-colors">
                  <X size={20} />
                </button>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                <div className="flex items-center gap-4 p-5 rounded-2xl bg-primary/5 border border-primary/10">
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-black text-2xl shadow-inner">
                    {selectedStudent.name[0]}
                  </div>
                  <div>
                    <p className="font-black text-foreground uppercase tracking-tight">{selectedStudent.name}</p>
                    <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mt-0.5">Current: {selectedStudent.class}</p>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground font-medium leading-relaxed">
                  Select the target class to promote <strong>{selectedStudent.name}</strong> for the next academic term.
                </p>
                
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest ml-1">New Class Assignment</label>
                  <select 
                    className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all"
                    onChange={(e) => {
                      const cid = e.target.value;
                      const cname = classes.find((c: any) => c.id === cid)?.name || "";
                      setPromoteData({ class_id: cid, class_name: cname });
                    }}
                  >
                    <option value="">Choose Next Class...</option>
                    {classes.map((c: any) => (
                      <option key={c.id} value={c.id}>{c.name}{c.section ? ` ${c.section}` : ""}</option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-3 pt-2">
                  <button onClick={() => setShowPromoteModal(false)} className="flex-1 py-4 rounded-xl bg-secondary font-black uppercase text-xs hover:bg-muted transition-all">Cancel</button>
                  <button 
                    onClick={async () => {
                      if (!promoteData.class_id || !user?.schoolId) return;
                      setIsSubmitting(true);
                      const success = await promoteStudent(user.schoolId, selectedStudent.id, promoteData.class_id, promoteData.class_name, activeSession?.id);                      if (success) {
                        toast.success("Student promoted successfully!");
                        setShowPromoteModal(false);
                        const classIds = classes.map((c: any) => c.id)
                        fetchStudents(user.schoolId, classIds);
                      } else {
                        toast.error("Promotion failed.");
                      }
                      setIsSubmitting(false);
                    }}
                    disabled={isSubmitting || !promoteData.class_id}
                    className="flex-1 py-4 rounded-xl bg-primary text-white font-black uppercase text-xs shadow-lg shadow-primary/20 disabled:opacity-50 transition-all hover:scale-[1.02] active:scale-95"
                  >
                    {isSubmitting ? "Processing..." : "Confirm Promotion"}
                  </button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
