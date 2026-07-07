"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Calendar, Award, BookOpen, Clock, Loader2, Info, TrendingUp, CheckCircle2 } from "lucide-react"
import { useAssessmentStore, useAuthStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function PortalExamsPage() {
  const { user } = useAuthStore()
  const { assessments, results, isLoading, fetchAssessments, fetchResults, subscribe } = useAssessmentStore()
  const [studentId, setStudentId] = useState<string | null>(null)
  const [classId, setClassId] = useState<string | null>(null)

  useEffect(() => {
    async function getStudentInfo() {
      if (!user?.id) return
      const selectedStudentId = user.selectedStudentId || user.children?.[0]?.id
      let query = supabase.from('students').select('id, class_id')
      query = selectedStudentId ? query.eq('id', selectedStudentId) : query.eq('profile_id', user.id)
      const { data } = await query.limit(1).maybeSingle()
      if (data) {
        setStudentId(data.id)
        setClassId(data.class_id)
      }
    }
    getStudentInfo()
  }, [user?.id, user?.selectedStudentId])

  useEffect(() => {
    if (user?.schoolId && classId) {
      fetchAssessments(user.schoolId, classId)
      return subscribe(user.schoolId)
    }
  }, [user?.schoolId, classId, fetchAssessments, subscribe])

  const publishedAssessments = assessments.filter(a => a.results_published)
  const upcomingAssessments = assessments.filter(a => a.is_published && !a.results_published)

  return (
    <DashboardLayout role="parent">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight">Examination & Performance</h1>
          <p className="text-sm text-muted-foreground font-medium">Track upcoming exam schedules and published results</p>
        </div>

        <Tabs defaultValue="schedule" className="space-y-6">
          <TabsList className="bg-card/50 p-1 border border-border/50">
            <TabsTrigger value="schedule" className="font-black text-[10px] uppercase">Exam Schedule</TabsTrigger>
            <TabsTrigger value="results" className="font-black text-[10px] uppercase">Test Results</TabsTrigger>
          </TabsList>

          <TabsContent value="results" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {isLoading ? (
                <div className="col-span-full py-20 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>
              ) : publishedAssessments.length === 0 ? (
                <div className="col-span-full py-20 text-center opacity-30 italic font-black uppercase">No results published yet</div>
              ) : publishedAssessments.map(item => (
                <ResultCard key={item.id} assessment={item} studentId={studentId!} />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="schedule">
             <Card className="border-border/50 shadow-xl overflow-hidden">
                <CardContent className="p-0">
                   <table className="w-full">
                      <thead className="bg-muted/50 border-b">
                         <tr className="text-[10px] font-black text-muted-foreground uppercase">
                            <th className="py-4 px-6 text-left">Date</th>
                            <th className="py-4 px-6 text-left">Subject / Title</th>
                            <th className="py-4 px-6 text-center">Type</th>
                            <th className="py-4 px-6 text-right">Max Marks</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                         {upcomingAssessments.map(a => (
                            <tr key={a.id} className="hover:bg-secondary/5 transition-colors">
                               <td className="py-4 px-6 text-xs font-black">{new Date(a.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</td>
                               <td className="py-4 px-6">
                                  <p className="text-sm font-bold uppercase">{a.subject}</p>
                                  <p className="text-[10px] text-muted-foreground">{a.title}</p>
                               </td>
                               <td className="py-4 px-6 text-center">
                                  <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${a.assessment_type === 'Exam' ? 'bg-indigo-50 text-indigo-700' : 'bg-orange-50 text-orange-700'}`}>
                                     {a.assessment_type}
                                  </span>
                               </td>
                               <td className="py-4 px-6 text-right font-black text-primary">{a.max_marks}</td>
                            </tr>
                         ))}
                      </tbody>
                   </table>
                </CardContent>
             </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}

function ResultCard({ assessment, studentId }: { assessment: any, studentId: string }) {
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function getMyResult() {
      const { data } = await supabase
        .from('assessment_results')
        .select('*')
        .eq('assessment_id', assessment.id)
        .eq('student_id', studentId)
        .maybeSingle()
      setResult(data)
      setLoading(false)
    }
    if (studentId) getMyResult()
  }, [assessment.id, studentId])

  if (loading) return <Card className="h-32 flex items-center justify-center"><Loader2 className="animate-spin text-primary/30" /></Card>

  return (
    <Card className="border-emerald-100 shadow-lg group hover:scale-[1.02] transition-all overflow-hidden">
      <div className="h-1 bg-emerald-500" />
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="text-lg font-black uppercase tracking-tight">{assessment.subject}</CardTitle>
            <CardDescription className="text-[10px] font-bold uppercase">{assessment.title}</CardDescription>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 border border-emerald-100">
             <Award size={20} />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between mt-2">
           <div className="space-y-1">
              <p className="text-[9px] font-black text-muted-foreground uppercase">Marks Obtained</p>
              <div className="flex items-baseline gap-1">
                 <span className="text-3xl font-black text-emerald-600">{result?.marks_obtained || 0}</span>
                 <span className="text-sm font-bold text-muted-foreground">/ {assessment.max_marks}</span>
              </div>
           </div>
           <div className="text-right">
              <p className="text-[9px] font-black text-muted-foreground uppercase">Grade</p>
              <span className="text-2xl font-black text-indigo-600">{result?.grade || 'N/A'}</span>
           </div>
        </div>
        {result?.remarks && (
          <div className="mt-4 p-2 rounded-lg bg-secondary/50 border border-border/50 text-[10px] font-medium italic text-muted-foreground">
             "{result.remarks}"
          </div>
        )}
      </CardContent>
    </Card>
  )
}
