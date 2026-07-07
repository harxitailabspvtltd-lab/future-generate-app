"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ShieldCheck, UserPlus, Loader2, X, Check, Search, User, ShieldOff, UserCheck, GraduationCap } from "lucide-react"
import { useAssignmentStore, useStaffStore, useAuthStore, useTeacherStore, useAssistantStore } from "@/lib/store"
import { toast } from "sonner"

export default function RoleAssignmentsPage() {
  const { user } = useAuthStore()
  const { fetchStaff } = useStaffStore()
  const { assistants: availableStaff, fetchAssistants } = useAssistantStore()
  const { assistants, classes, isLoading, fetchAssignments, fetchClasses, assignRole, revokeRole, subscribe } = useAssignmentStore()
  
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [search, setSearch] = useState("")
  const [selectedStaff, setSelectedStaff] = useState<string>("")
  const [selectedClass, setSelectedClass] = useState<string>("")
  const [isProcessing, setIsProcessing] = useState(false)

  useEffect(() => {
    if (user?.schoolId) {
      fetchAssignments(user.schoolId)
      fetchAssistants(user.schoolId)
      fetchClasses(user.schoolId)
      
      const unsub = subscribe(user.schoolId)
      return () => unsub()
    }
  }, [user?.schoolId, fetchAssignments, fetchAssistants, fetchClasses, subscribe])

  const handleAssign = async () => {
    if (!user?.schoolId || !selectedStaff || !selectedClass) {
      toast.error("Please select both staff and class")
      return
    }
    setIsProcessing(true)
    const success = await assignRole(user.schoolId, selectedStaff, 'assistant', selectedClass)
    if (success) {
      toast.success("Assistant Teacher assigned successfully")
      setShowAssignModal(false)
      setSelectedStaff("")
      setSelectedClass("")
    }
    setIsProcessing(false)
  }

  const handleRevoke = async (assignmentId: string) => {
    if (!user?.schoolId) return
    if (!confirm("Are you sure you want to revoke this assignment?")) return
    
    setIsProcessing(true)
    const success = await revokeRole(user.schoolId, assignmentId)
    if (success) toast.success("Assignment revoked")
    setIsProcessing(false)
  }

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Assistant Teacher Assignments</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Assign Assistant Teachers to monitor specific classes</p>
          </div>
          <button 
            onClick={() => setShowAssignModal(true)}
            className="flex items-center gap-2 px-6 py-3 bg-primary text-white text-xs font-black uppercase rounded-xl hover:opacity-90 transition-all shadow-lg"
          >
            <UserCheck size={16} /> New Assignment
          </button>
        </div>

        <Card className="border-none shadow-sm overflow-hidden min-h-[400px]">
          <CardHeader className="bg-muted/30 border-b">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <ShieldCheck size={18} />
              </div>
              <div>
                <CardTitle className="text-lg font-black uppercase tracking-tighter">Active Assignments</CardTitle>
                <CardDescription className="text-[10px] font-bold uppercase">Staff members with read-only access to specific classes</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0 text-left">
             <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/50 text-muted-foreground font-black uppercase text-[10px] tracking-widest border-b">
                    <tr>
                      <th className="px-6 py-4">Assistant Teacher Name</th>
                      <th className="px-6 py-4">Assigned Class</th>
                      <th className="px-6 py-4">Contact Info</th>
                      <th className="px-6 py-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {isLoading ? (
                      <tr><td colSpan={4} className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" /></td></tr>
                    ) : assistants.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-24 text-center">
                          <div className="flex flex-col items-center gap-3 opacity-30">
                            <ShieldCheck size={48} />
                            <p className="font-black uppercase text-xs tracking-[0.2em]">No Active Assignments</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      assistants.map((ast: any) => {
                        const cls = classes.find((c: any) => c.id === ast.target_id)
                        return (
                          <tr key={ast.assignment_id} className="hover:bg-muted/20 transition-colors">
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-black uppercase">
                                  {ast.full_name?.[0]}
                                </div>
                                <p className="font-bold">{ast.full_name}</p>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className="px-3 py-1 rounded-full text-[9px] font-black uppercase bg-primary/5 text-primary">
                                {cls ? `${cls.name}-${cls.section}` : 'N/A'}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <p className="text-xs font-bold">{ast.email}</p>
                              <p className="text-[10px] text-muted-foreground font-medium">{ast.phone || 'No Mobile'}</p>
                            </td>
                            <td className="px-6 py-4 text-center">
                               <button 
                                 onClick={() => handleRevoke(ast.assignment_id)}
                                 className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors group"
                               >
                                 <ShieldOff size={18} className="group-hover:scale-110 transition-transform" />
                               </button>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
             </div>
          </CardContent>
        </Card>

        {showAssignModal && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
             <Card className="w-full max-w-lg shadow-2xl border-2 border-primary/20">
                <CardHeader className="border-b bg-primary text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-xl font-black uppercase tracking-tighter">New Assignment</CardTitle>
                      <CardDescription className="text-white/60 text-[10px] font-bold uppercase">Assign an assistant teacher to a class</CardDescription>
                    </div>
                    <button onClick={() => setShowAssignModal(false)} className="p-1 hover:bg-white/20 rounded-lg transition-colors"><X size={20} /></button>
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-6 text-left">
                   <div className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Select Assistant Teacher</label>
                        <select 
                          value={selectedStaff} 
                          onChange={(e) => setSelectedStaff(e.target.value)}
                          className="w-full px-4 py-3 rounded-xl border-2 bg-muted/20 outline-none focus:border-primary font-bold"
                        >
                          <option value="">Select Staff member...</option>
                          {availableStaff.map((s: any) => (
                            <option key={s.id} value={s.id}>{s.name} ({s.email})</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Select Class</label>
                        <select 
                          value={selectedClass} 
                          onChange={(e) => setSelectedClass(e.target.value)}
                          className="w-full px-4 py-3 rounded-xl border-2 bg-muted/20 outline-none focus:border-primary font-bold"
                        >
                          <option value="">Select Class to monitor...</option>
                          {classes.map((c: any) => (
                            <option key={c.id} value={c.id}>{c.name} - {c.section}</option>
                          ))}
                        </select>
                      </div>

                      <button 
                        onClick={handleAssign}
                        disabled={isProcessing || !selectedStaff || !selectedClass}
                        className="w-full py-4 bg-primary text-white font-black uppercase rounded-xl shadow-lg mt-4 flex items-center justify-center gap-2 hover:opacity-90 transition-all disabled:opacity-50"
                      >
                         {isProcessing ? <Loader2 size={18} className="animate-spin" /> : "Confirm Assignment"}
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
