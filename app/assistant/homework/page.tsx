"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FileText, CheckCircle2, Clock, Eye, Loader2, X, ChevronRight, BookOpen, ClipboardList, Calendar as CalendarIcon } from "lucide-react"
import { useAuthStore, useHomeworkStore, useAssignmentStore } from "@/lib/store"

export default function AssistantHomeworkPage() {
  const { user } = useAuthStore()
  const { classes, fetchClasses } = useAssignmentStore()
  const { homeworks, isLoading: loadingHomework, fetchSchoolHomework, subscribe: subscribeHomework } = useHomeworkStore()

  const [activeTab, setActiveTab] = useState<"list" | "check">("list")
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [selectedHomework, setSelectedHomework] = useState<any>(null)
  const [filterDate, setFilterDate] = useState<string>("")

  const assignedClassId = user?.assignments?.find(a => a.role_type === 'assistant')?.target_id
  const assignedClass = classes.find((c: any) => c.id === assignedClassId)

  useEffect(() => {
    if (user?.schoolId && assignedClassId) {
      fetchClasses(user.schoolId)
      fetchSchoolHomework(user.schoolId, assignedClassId)
      
      const unsubHomework = subscribeHomework(user.schoolId, null, assignedClassId)
      return () => unsubHomework()
    }
  }, [user?.schoolId, assignedClassId, fetchClasses, fetchSchoolHomework, subscribeHomework])

  const openDetails = (hw: any) => {
    setSelectedHomework(hw)
    setShowDetailsModal(true)
  }

  return (
    <DashboardLayout role="assistant">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Homework & Copy Check</h1>
            <p className="text-sm text-muted-foreground font-medium">
              {assignedClass ? `Assigned to: ${assignedClass.name}-${assignedClass.section}` : 'Loading assignment...'} (Read Only)
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-2 bg-card border-2 border-border rounded-xl">
              <CalendarIcon size={16} className="text-muted-foreground" />
              <input 
                type="date" 
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="bg-transparent text-xs font-bold outline-none"
              />
              {filterDate && (
                <button onClick={() => setFilterDate("")} className="p-1 hover:bg-secondary rounded-md">
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex gap-4 border-b border-border/40">
          <button
            onClick={() => setActiveTab("list")}
            className={`pb-4 text-xs font-black uppercase tracking-widest transition-all relative ${
              activeTab === "list" ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Assigned Homework
            {activeTab === "list" && <div className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-t-full" />}
          </button>
          <button
            onClick={() => setActiveTab("check")}
            className={`pb-4 text-xs font-black uppercase tracking-widest transition-all relative ${
              activeTab === "check" ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Copy Check Status
            {activeTab === "check" && <div className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-t-full" />}
          </button>
        </div>

        {activeTab === "list" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {loadingHomework ? (
              <div className="col-span-full py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" size={32} /></div>
            ) : homeworks.length === 0 ? (
              <div className="col-span-full py-20 text-center border-2 border-dashed rounded-2xl">
                <BookOpen size={48} className="mx-auto text-muted-foreground opacity-20 mb-4" />
                <p className="text-muted-foreground font-bold italic">No homework found for this selection.</p>
              </div>
            ) : homeworks.map((hw) => (
              <Card key={hw.id} className="group hover:border-primary/50 transition-all border-2 border-border/40 shadow-none hover:shadow-xl hover:shadow-primary/5">
                <CardContent className="p-5">
                  <div className="flex justify-between items-start mb-4">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                      <FileText size={20} />
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider ${
                        hw.status === "Active" ? "bg-emerald-100 text-emerald-700" : "bg-secondary text-muted-foreground"
                      }`}>
                        {hw.status}
                      </span>
                      {hw.copy_check_finalized && (
                        <span className="text-[8px] font-black text-emerald-600 uppercase flex items-center gap-1">
                          <CheckCircle2 size={10} /> Finalized
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="font-black text-foreground group-hover:text-primary transition-colors line-clamp-1">{hw.title}</h3>
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wider mt-1">
                      {hw.subject} • {classes.find(c => c.id === hw.class_id)?.name}-{classes.find(c => c.id === hw.class_id)?.section}
                    </p>
                    
                    <div className="mt-4 flex items-center gap-3 p-3 bg-secondary/30 rounded-xl">
                      <Clock size={14} className="text-primary" />
                      <div>
                        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest leading-none">Due Date</p>
                        <p className="text-xs font-black text-foreground mt-1">{new Date(hw.due_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-dashed flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-primary px-2 py-1 bg-primary/5 rounded-md uppercase tracking-wider">
                          {hw.homework_type}
                        </span>
                      </div>
                      <button 
                        onClick={() => openDetails(hw)}
                        className="text-[10px] font-black text-foreground uppercase hover:underline flex items-center gap-1"
                      >
                        View Details <ChevronRight size={12} />
                      </button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {homeworks.filter(h => new Date(h.due_date) <= new Date()).length === 0 ? (
              <div className="col-span-full py-20 text-center border-2 border-dashed rounded-2xl">
                <ClipboardList size={48} className="mx-auto text-muted-foreground opacity-20 mb-4" />
                <p className="text-muted-foreground font-bold italic">No copy checks found for due homework.</p>
              </div>
            ) : homeworks.filter(h => new Date(h.due_date) <= new Date()).map((hw) => (
              <Card key={hw.id} className="border-2 border-border/40 shadow-none hover:border-primary transition-all">
                <CardContent className="p-5">
                  <div className="flex justify-between mb-4">
                    <div className="p-2 rounded-lg bg-orange-100 text-orange-600"><Clock size={18} /></div>
                    {hw.copy_check_finalized ? (
                      <Badge className="bg-emerald-500 hover:bg-emerald-600 text-[10px] font-black uppercase">Finalized</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] font-black uppercase border-orange-200 text-orange-600">Pending Finalization</Badge>
                    )}
                  </div>
                  <h3 className="font-black text-foreground">{hw.title}</h3>
                  <p className="text-[10px] font-black text-muted-foreground uppercase mt-1">
                    {hw.subject} • {classes.find(c => c.id === hw.class_id)?.name}-{classes.find(c => c.id === hw.class_id)?.section}
                  </p>
                  <button 
                    onClick={() => openDetails(hw)}
                    className="w-full mt-4 py-2 rounded-lg bg-secondary text-foreground text-[10px] font-black uppercase shadow-lg shadow-primary/5 hover:opacity-90"
                  >
                    View Summary
                  </button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Details Modal */}
        {showDetailsModal && selectedHomework && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
            <Card className="w-full max-w-lg border-2 border-border shadow-2xl">
              <CardHeader className="flex flex-row items-center justify-between border-b bg-card">
                <div>
                  <CardTitle className="text-xl font-black uppercase tracking-tight">{selectedHomework.title}</CardTitle>
                  <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mt-1">Homework Details (Read Only)</p>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setShowDetailsModal(false)}
                    className="p-2 hover:bg-secondary rounded-lg transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-secondary/30 rounded-xl">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Class</p>
                    <p className="text-sm font-black text-foreground mt-1">
                      {classes.find(c => c.id === selectedHomework.class_id)?.name}-{classes.find(c => c.id === selectedHomework.class_id)?.section}
                    </p>
                  </div>
                  <div className="p-4 bg-secondary/30 rounded-xl">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Subject</p>
                    <p className="text-sm font-black text-foreground mt-1">{selectedHomework.subject}</p>
                  </div>
                  <div className="p-4 bg-secondary/30 rounded-xl">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Type</p>
                    <p className="text-sm font-black text-primary mt-1 uppercase">{selectedHomework.homework_type}</p>
                  </div>
                  <div className="p-4 bg-secondary/30 rounded-xl">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Due Date</p>
                    <p className="text-sm font-black text-foreground mt-1">{new Date(selectedHomework.due_date).toLocaleDateString('en-GB')}</p>
                  </div>
                </div>

                {Object.keys(selectedHomework.work_details || {}).length > 0 && (
                  <div className="space-y-3">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Work Items</p>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(selectedHomework.work_details).map(([type, qty]: any) => (
                        <div key={type} className="flex items-center justify-between p-2 bg-primary/5 rounded-lg border border-primary/10">
                          <span className="text-[10px] font-black text-foreground uppercase tracking-wider">{type}</span>
                          <span className="text-xs font-black text-primary">x{qty}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedHomework.description && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Instructions</p>
                    <p className="text-sm text-foreground font-medium p-4 bg-secondary/20 rounded-xl border border-border/50">
                      {selectedHomework.description}
                    </p>
                  </div>
                )}

                {selectedHomework.copy_check_finalized && (
                  <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100 flex items-center gap-3">
                    <CheckCircle2 className="text-emerald-600" />
                    <div>
                      <p className="text-xs font-black text-emerald-700 uppercase">Copy Check Finalized</p>
                      <p className="text-[10px] text-emerald-600 font-medium">All student submissions for this homework have been reviewed.</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
