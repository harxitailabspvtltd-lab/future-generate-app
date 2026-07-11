"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, Search, Plus, Loader2, X, ArrowUpRight, Eye, Edit, LogOut } from "lucide-react"
import { useAuthStore, useClassStore, useStudentStore, useSessionStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StudentAdmissionForm } from "@/components/dashboard/student-admission-form"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

export default function MyClassPage() {
  const router = useRouter()
  const { user } = useAuthStore()
  const { classes, fetchClassByTeacher, isLoading: isClassLoading } = useClassStore()
  const { students, fetchStudents, promoteStudent, isLoading: isStudentLoading, subscribe: subscribeStudents } = useStudentStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  
  const [showAddModal, setShowAddModal] = useState(false)
  const [showPromoteModal, setShowPromoteModal] = useState(false)
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [promoteData, setPromoteData] = useState({ class_id: "", class_name: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  const myClass = classes.find((c: any) => c.class_teacher_id === user?.id) || classes[0]
  const selectedStudent = students.find((s: any) => s.id === selectedStudentId)

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchClassByTeacher(user.schoolId, user.id)
      fetchActiveSession(user.schoolId)
    }
  }, [user, fetchClassByTeacher, fetchActiveSession])

  useEffect(() => {
    if (user?.schoolId && classes.length > 0) {
      const classIds = classes.map((c: any) => c.id)
      fetchStudents(user.schoolId, classIds)
      const unsub = subscribeStudents(user.schoolId, classIds)
      return () => unsub()
    }
  }, [user, classes, fetchStudents, subscribeStudents])

  return (
    <DashboardLayout role="teacher">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">My Students</h1>
            <p className="text-sm text-muted-foreground">Manage students from your assigned classes and first periods</p>
          </div>
          {classes.length > 0 && (
            <Button onClick={() => setShowAddModal(true)} className="flex items-center gap-2">
              <Plus size={16} /> Add Student
            </Button>
          )}
        </div>

        {classes.length === 0 && !isClassLoading && (
          <div className="bg-amber-50 text-amber-700 p-6 rounded-xl border border-amber-200 text-center">
            <Users className="mx-auto mb-2 opacity-50" size={40} />
            <h2 className="font-bold text-lg">No Class Assigned</h2>
            <p className="text-sm">You haven't been assigned as a class teacher or to any first period yet. Please contact the administrator.</p>
          </div>
        )}

        {classes.length > 0 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="border-none bg-primary/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Assigned Classes</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-black text-primary">
                    {classes.length === 1 
                      ? `${classes[0].name}${classes[0].section ? `-${classes[0].section}` : ""}`
                      : `${classes.length} Classes`
                    }
                  </div>
                </CardContent>
              </Card>
              <Card className="border-none bg-emerald-500/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Total Students</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-black text-emerald-600">{students.length}</div>
                </CardContent>
              </Card>
              <Card className="border-none bg-amber-500/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Session</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-black text-amber-600">{activeSession?.name || 'Loading...'}</div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg font-bold">Students List</CardTitle>
                <div className="flex gap-2">
                   <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
                      <Input placeholder="Search students..." className="pl-8 h-9 text-xs w-48 md:w-64" />
                   </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground font-medium uppercase text-[10px] tracking-wider">
                        <th className="py-3 px-2">Roll No</th>
                        <th className="py-3 px-2">Name</th>
                        <th className="py-3 px-2">Gender</th>
                        <th className="py-3 px-2">Contact</th>
                        <th className="py-3 px-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {isStudentLoading ? (
                        <tr>
                          <td colSpan={5} className="py-12 text-center">
                            <Loader2 className="animate-spin mx-auto text-primary" />
                          </td>
                        </tr>
                      ) : students.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-muted-foreground">
                            No students added yet.
                          </td>
                        </tr>
                      ) : students.map((s) => (
                        <tr key={s.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                          <td className="py-4 px-2 font-bold">{s.roll}</td>
                          <td className="py-4 px-2">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-black text-[10px] overflow-hidden border border-primary/20 shrink-0">
                                {s.id_card_photo_url ? (
                                  <img src={s.id_card_photo_url} alt={s.name} className="w-full h-full object-cover" />
                                ) : (
                                  s.name[0]
                                )}
                              </div>
                              <span className="font-bold text-foreground">{s.name}</span>
                            </div>
                          </td>
                          <td className="py-4 px-2 text-xs uppercase font-medium">{s.gender}</td>
                          <td className="py-4 px-2 text-muted-foreground">{s.phone || 'N/A'}</td>
                          <td className="py-4 px-2 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase">
                                Active
                              </span>
                              <button onClick={() => router.push(`/teacher/my-class/${s.id}`)} className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground transition-colors" title="View Student"><Eye size={14} /></button>
                              <button onClick={() => router.push(`/teacher/my-class/${s.id}/edit`)} className="p-1.5 rounded-md hover:bg-blue-100 text-blue-600 transition-colors" title="Edit Student"><Edit size={14} /></button>
                              <button 
                                onClick={() => router.push(`/teacher/my-class/${s.id}/promote`)}
                                className="p-1.5 rounded-md hover:bg-emerald-100 text-emerald-600 transition-colors"
                                title="Promote Student"
                              >
                                <ArrowUpRight size={14} />
                              </button>
                              <button onClick={() => router.push(`/teacher/my-class/${s.id}/transfer`)} className="p-1.5 rounded-md hover:bg-amber-100 text-amber-600 transition-colors" title="Transfer Student"><LogOut size={14} /></button>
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <Card className="w-full max-w-lg shadow-2xl">
              <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
                <CardTitle className="text-xl font-bold">Student Admission Form</CardTitle>
                <button onClick={() => setShowAddModal(false)} className="text-muted-foreground hover:text-foreground">
                  <X size={20} />
                </button>
              </CardHeader>
              <div className="pt-6">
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <Card className="w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
              <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
                <CardTitle className="text-xl font-black">Promote Student</CardTitle>
                <button onClick={() => setShowPromoteModal(false)} className="text-muted-foreground hover:text-foreground transition-colors">
                  <X size={20} />
                </button>
              </CardHeader>
              <CardContent className="pt-6 space-y-6">
                <div className="flex items-center gap-4 p-4 rounded-2xl bg-primary/5 border border-primary/10">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-black text-xl overflow-hidden border border-primary/20">
                    {selectedStudent.id_card_photo_url ? (
                      <img src={selectedStudent.id_card_photo_url} alt={selectedStudent.name} className="w-full h-full object-cover" />
                    ) : (
                      selectedStudent.name[0]
                    )}
                  </div>
                  <div>
                    <p className="font-bold text-foreground">{selectedStudent.name}</p>
                    <p className="text-[10px] font-black uppercase text-muted-foreground">Current: {selectedStudent.class}</p>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground">Select the next class to promote <strong>{selectedStudent.name}</strong>.</p>
                
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">Select New Class</label>
                  <select 
                    className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20"
                    onChange={(e) => {
                      const cid = e.target.value;
                      const cname = classes.find((c: any) => c.id === cid)?.name || "";
                      setPromoteData({ class_id: cid, class_name: cname });
                    }}
                  >
                    <option value="">Select Next Class...</option>
                    {classes.map((c: any) => (
                      <option key={c.id} value={c.id}>{c.name}{c.section ? ` ${c.section}` : ""}</option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-3 pt-2">
                  <button onClick={() => setShowPromoteModal(false)} className="flex-1 py-3 rounded-xl bg-secondary font-bold text-sm">Cancel</button>
                  <button 
                    onClick={async () => {
                      if (!promoteData.class_id || !user?.schoolId) return;
                      setIsSubmitting(true);
                      const success = await promoteStudent(user.schoolId, selectedStudent.id, promoteData.class_id, promoteData.class_name, activeSession?.id);                      if (success) {
                        toast.success("Student promoted successfully!");
                        setShowPromoteModal(false);
                        fetchStudents(user.schoolId, myClass?.id);
                      } else {
                        toast.error("Promotion failed.");
                      }
                      setIsSubmitting(false);
                    }}
                    disabled={isSubmitting || !promoteData.class_id}
                    className="flex-1 py-3 rounded-xl bg-primary text-white font-black text-sm disabled:opacity-50"
                  >
                    {isSubmitting ? "Promoting..." : "Confirm Promotion"}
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
