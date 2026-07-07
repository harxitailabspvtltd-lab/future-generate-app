"use client"

import { useEffect, useState } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { FileText, Clock, Loader2, X, BookOpen, Download, Award, ListChecks } from "lucide-react"
import { useHomeworkStore, useAuthStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function StudentHomeworkPage() {
  const { user } = useAuthStore()
  const { homeworks, isLoading, fetchSchoolHomework } = useHomeworkStore()
  const [selectedHomework, setSelectedHomework] = useState<any>(null)
  const [showDetails, setShowDetails] = useState(false)
  const [submissionMap, setSubmissionMap] = useState<Record<string, any>>({})
  const [activeTab, setActiveTab] = useState("pending")

  const targetStudentId = user?.selectedStudentId || user?.id

  useEffect(() => {
    async function loadData() {
      if (!user?.schoolId || !targetStudentId) return

      const { data: stud } = await supabase.from('students').select('class_id').eq('id', targetStudentId).maybeSingle()
      if (stud?.class_id) {
        await fetchSchoolHomework(user.schoolId, stud.class_id)
        
        const { data: subs } = await supabase.from('homework_submissions').select('*').eq('student_id', targetStudentId)
        if (subs) {
          const map: Record<string, any> = {}
          subs.forEach(s => { map[s.homework_id] = s })
          setSubmissionMap(map)
        }
      }
    }
    loadData()
  }, [user?.schoolId, targetStudentId])

  const pendingHomework = homeworks.filter((hw: any) => submissionMap[hw.id]?.status !== 'Checked')
  const checkedHomework = homeworks.filter((hw: any) => submissionMap[hw.id]?.status === 'Checked')

  const renderHWCard = (hw: any) => {
    const sub = submissionMap[hw.id]
    return (
        <Card key={hw.id} className="group hover:border-primary/50 transition-all border-2 border-border/40 shadow-none hover:shadow-xl hover:shadow-primary/5 overflow-hidden flex flex-col">
            <div className={`h-1.5 w-full ${sub?.status === 'Checked' ? 'bg-emerald-500' : 'bg-primary'}`} />
            <CardContent className="p-5 flex-1 flex flex-col">
                <div className="flex justify-between items-start mb-4">
                    <div className={`p-2.5 rounded-xl ${sub?.status === 'Checked' ? 'bg-emerald-50 text-emerald-600' : 'bg-primary/10 text-primary'}`}>
                        <FileText size={20} />
                    </div>
                    <div className="flex flex-col items-end gap-1">
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded uppercase ${
                            sub?.status === 'Checked' ? 'bg-emerald-100 text-emerald-700' : 
                            'bg-amber-100 text-amber-700'
                        }`}>
                            {sub?.status === 'Checked' ? 'Checked' : 'Awaiting Teacher'}
                        </span>
                    </div>
                </div>
                <h3 className="font-black text-foreground group-hover:text-primary transition-colors line-clamp-1 uppercase tracking-tight">{hw.title}</h3>
                <p className="text-[10px] font-bold text-muted-foreground uppercase mt-1">{hw.subject} • Due {new Date(hw.due_date).toLocaleDateString()}</p>
                
                {sub?.status === 'Checked' && (
                    <div className="mt-4 p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                        <p className="text-[10px] font-black text-emerald-700 uppercase">Teacher Grade</p>
                        <p className="text-lg font-black text-emerald-600">{sub.grade || 'Checked'}</p>
                    </div>
                )}

                <div className="mt-auto pt-6 flex gap-2">
                    <button onClick={() => {setSelectedHomework(hw); setShowDetails(true);}} className="flex-1 py-2 bg-secondary text-foreground text-[10px] font-black uppercase rounded-lg hover:bg-muted transition-all">Details</button>
                </div>
            </CardContent>
        </Card>
    )
  }

  return (
    <DashboardLayout role="parent">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight">Academic Assignments</h1>
          <p className="text-sm text-muted-foreground font-medium italic">Track your daily homework and teacher feedback</p>
        </div>

        <Tabs defaultValue="pending" value={activeTab} onValueChange={setActiveTab} className="space-y-6">
           <TabsList className="bg-card/50 backdrop-blur-sm p-1 border border-border/50 h-auto flex-wrap gap-1">
              <TabsTrigger value="pending" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-bold text-xs py-2 px-4 flex items-center gap-2">
                 <Clock size={14} /> New Assignments
              </TabsTrigger>
              <TabsTrigger value="checked" className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white font-bold text-xs py-2 px-4 flex items-center gap-2">
                 <ListChecks size={14} /> Copy Checked
              </TabsTrigger>
           </TabsList>

           <TabsContent value="pending" className="animate-in fade-in duration-500">
                {isLoading ? (
                    <div className="py-24 flex justify-center"><Loader2 className="animate-spin text-primary" size={40} /></div>
                ) : pendingHomework.length === 0 ? (
                    <Card className="border-dashed py-20 bg-secondary/10 flex flex-col items-center gap-4">
                        <BookOpen size={48} className="text-muted-foreground opacity-20" />
                        <p className="font-bold text-muted-foreground uppercase tracking-widest text-sm">No new assignments</p>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {pendingHomework.map(hw => renderHWCard(hw))}
                    </div>
                )}
           </TabsContent>

           <TabsContent value="checked" className="animate-in slide-in-from-right-4 duration-500">
                {isLoading ? (
                    <div className="py-24 flex justify-center"><Loader2 className="animate-spin text-primary" size={40} /></div>
                ) : checkedHomework.length === 0 ? (
                    <Card className="border-dashed py-20 bg-emerald-50/10 flex flex-col items-center gap-4">
                        <ListChecks size={48} className="text-emerald-600 opacity-20 mb-4" />
                        <p className="font-bold text-muted-foreground uppercase tracking-widest text-sm text-center">No assignments have been checked yet</p>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {checkedHomework.map(hw => renderHWCard(hw))}
                    </div>
                )}
           </TabsContent>
        </Tabs>

        {/* Details Modal */}
        {showDetails && selectedHomework && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
            <Card className="w-full max-w-lg border-2 border-border shadow-2xl overflow-hidden rounded-3xl">
              <CardHeader className="flex flex-row items-center justify-between border-b bg-muted/20">
                <div>
                  <CardTitle className="text-xl font-black uppercase tracking-tight">{selectedHomework.title}</CardTitle>
                  <p className="text-[10px] font-black text-primary uppercase tracking-widest mt-1">{selectedHomework.subject}</p>
                </div>
                <button onClick={() => setShowDetails(false)} className="p-2 hover:bg-secondary rounded-full transition-colors"><X size={20} /></button>
              </CardHeader>
              <CardContent className="p-8 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                   <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10">
                      <p className="text-[9px] font-black text-primary uppercase">Checking Method</p>
                      <p className="text-sm font-black">Teacher Direct Check</p>
                   </div>
                   <div className="p-4 rounded-2xl bg-secondary/30">
                      <p className="text-[9px] font-black text-muted-foreground uppercase">Grading Format</p>
                      <p className="text-xl font-black uppercase">{selectedHomework.grading_scale}</p>
                   </div>
                </div>

                <div className="space-y-2">
                   <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Instruction Manual</p>
                   <div className="p-5 rounded-2xl bg-muted/20 border-2 border-dashed border-border text-sm font-medium leading-relaxed">
                      {selectedHomework.description || "No specific instructions provided by the teacher."}
                   </div>
                </div>

                {submissionMap[selectedHomework.id]?.status === 'Checked' && (
                   <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-100 space-y-2">
                      <p className="text-[10px] font-black text-emerald-700 uppercase flex items-center gap-2"><Award size={12} /> Teacher Feedback</p>
                      <p className="text-sm font-bold text-emerald-900 italic">{submissionMap[selectedHomework.id].teacher_feedback || 'Checked by teacher'}</p>
                      <div className="pt-2 border-t border-emerald-200 mt-2 flex justify-between items-center">
                         <span className="text-[10px] font-black uppercase text-emerald-700">Grade:</span>
                         <span className="text-lg font-black text-emerald-600">{submissionMap[selectedHomework.id].grade || 'Checked'}</span>
                      </div>
                   </div>
                )}

                {selectedHomework.attachment_url && (
                   <button className="w-full py-3 bg-secondary text-primary rounded-xl font-black uppercase text-xs flex items-center justify-center gap-2 border-2 border-primary/10 hover:bg-primary/5 transition-all">
                      <Download size={14} /> Download Study Material
                   </button>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
