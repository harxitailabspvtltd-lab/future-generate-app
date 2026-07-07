"use client"

import { useEffect, useState } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Trophy, Award, TrendingUp, FileText, Download, Printer, Loader2, Star, CheckCircle2, ChevronRight, Globe, BarChart3, BookOpen, Clock } from "lucide-react"
import { useResultStore, useAuthStore, useSessionStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function PortalResultsPage() {
  const { user } = useAuthStore()
  const { results, testMarks, gradingSystems, isLoading, fetchResults, fetchTestMarks, fetchGradingSystems, subscribe } = useResultStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  const [activeTab, setActiveTab] = useState("consolidated")

  const targetStudentId = user?.selectedStudentId || user?.id

  useEffect(() => {
    let unsub: any;
    async function loadData() {
      if (!user?.schoolId || !targetStudentId) return
      fetchActiveSession(user.schoolId)
      fetchGradingSystems(user.schoolId)
      fetchTestMarks(user.schoolId, targetStudentId)
      
      const { data: stud } = await supabase.from('students').select('class_id').eq('id', targetStudentId).maybeSingle()
      if (stud?.class_id && activeSession) {
        fetchResults(user.schoolId, stud.class_id, activeSession.id)
        unsub = subscribe(user.schoolId, stud.class_id, activeSession.id)
      }
    }
    loadData()
    return () => { if (unsub) unsub() }
  }, [user?.schoolId, targetStudentId, activeSession?.id, fetchResults, fetchTestMarks, fetchGradingSystems, subscribe])

  const myResult = results.find((r:any) => r.student_id === targetStudentId && r.published_at)

  const getGrade = (pct: number) => {
    const sys = gradingSystems.find((g:any) => pct >= g.min_percentage && pct <= g.max_percentage)
    return sys ? sys.grade_name : 'N/A'
  }

  return (
    <DashboardLayout role="parent">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Academic Performance</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Track exam results, class tests and digital report cards</p>
          </div>
          {myResult && (
             <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 bg-primary text-white text-xs font-black uppercase rounded-xl hover:opacity-90 transition-all shadow-lg shadow-primary/20">
                <Printer size={14} /> Generate Report Card
             </button>
          )}
        </div>

        <Tabs defaultValue="consolidated" value={activeTab} onValueChange={setActiveTab} className="space-y-6">
           <TabsList className="bg-card/50 backdrop-blur-sm p-1 border border-border/50 h-auto flex-wrap gap-1">
              <TabsTrigger value="consolidated" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-bold text-xs py-2 px-4">Consolidated Results</TabsTrigger>
              <TabsTrigger value="tests" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-bold text-xs py-2 px-4">Class Test History</TabsTrigger>
           </TabsList>

           <TabsContent value="consolidated" className="animate-in fade-in duration-500">
                {!myResult ? (
                <div className="py-32 flex flex-col items-center justify-center text-center gap-4 bg-card rounded-3xl border-2 border-dashed">
                    {isLoading ? <Loader2 className="animate-spin text-primary" size={40} /> : (
                        <>
                        <Trophy size={48} className="text-muted-foreground opacity-20" />
                        <div className="max-w-xs">
                            <p className="font-bold text-muted-foreground uppercase tracking-widest text-sm">Results Not Published</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {results.find((r:any) => r.student_id === targetStudentId) 
                                ? "Your results are ready but haven't been released by the Principal yet." 
                                : `Consolidated results for ${activeSession?.name || 'current session'} are currently being processed.`}
                            </p>
                        </div>
                        </>
                    )}
                </div>
                ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left: Summary Card */}
                    <div className="lg:col-span-4 space-y-6">
                        <Card className="bg-primary text-white border-none overflow-hidden relative shadow-2xl">
                        <div className="absolute -right-4 -bottom-4 opacity-10"><Trophy size={160} /></div>
                        <CardContent className="p-8">
                            <p className="text-[10px] font-black uppercase tracking-widest opacity-70">Overall Performance</p>
                            <h2 className="text-5xl font-black mt-2">{myResult.percentage.toFixed(1)}%</h2>
                            <div className="mt-8 grid grid-cols-2 gap-4">
                                <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-md">
                                    <p className="text-[8px] font-black uppercase opacity-70">Class Rank</p>
                                    <p className="text-xl font-black">#{myResult.class_rank}</p>
                                </div>
                                <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-md">
                                    <p className="text-[8px] font-black uppercase opacity-70">Grade</p>
                                    <p className="text-xl font-black">{getGrade(myResult.percentage)}</p>
                                </div>
                            </div>
                        </CardContent>
                        </Card>

                        <Card className="border-none shadow-sm bg-emerald-50">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 bg-emerald-100 text-emerald-600 rounded-2xl"><CheckCircle2 size={24} /></div>
                            <div>
                                <p className="text-lg font-black text-emerald-700">Qualified</p>
                                <p className="text-[10px] font-black text-emerald-800 uppercase tracking-widest">Promotion Status</p>
                            </div>
                        </CardContent>
                        </Card>
                    </div>

                    {/* Right: Detailed Breakdown */}
                    <div className="lg:col-span-8 space-y-6">
                        <Card className="border-none shadow-sm">
                        <CardHeader className="border-b bg-muted/20">
                            <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                                <FileText size={16} className="text-primary" /> Digital Marksheet
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="divide-y divide-border/40">
                                <div className="p-6 flex justify-between items-center bg-muted/5">
                                    <span className="text-xs font-bold text-muted-foreground uppercase">Total Marks Secured</span>
                                    <span className="text-xl font-black text-primary">{myResult.total_marks_obtained} <span className="opacity-30 text-sm">/ {myResult.total_max_marks}</span></span>
                                </div>
                                <div className="p-6 space-y-4">
                                    <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-2"><Star size={12} /> Teacher's Observation</h4>
                                    <div className="p-4 rounded-2xl bg-secondary/30 border-2 border-dashed border-border italic text-sm font-medium leading-relaxed">
                                    "{myResult.remarks || "Excellent progress throughout the session. Shows great interest in co-curricular activities and maintains a disciplined approach toward academics."}"
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                        </Card>
                    </div>
                </div>
                )}
           </TabsContent>

           <TabsContent value="tests" className="animate-in slide-in-from-right-4 duration-500">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {isLoading ? (
                        <div className="col-span-full py-20 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>
                    ) : (!testMarks || testMarks.length === 0) ? (
                        <Card className="col-span-full py-20 border-dashed flex flex-col items-center justify-center text-muted-foreground">
                            <BookOpen size={48} className="opacity-20 mb-4" />
                            <p className="font-black uppercase tracking-widest text-xs">No Test Records Found</p>
                        </Card>
                    ) : testMarks.map((mark: any) => (
                        <Card key={mark.id} className="overflow-hidden group hover:border-primary transition-all">
                            <CardHeader className="bg-muted/30 pb-3 border-b">
                                <div className="flex justify-between items-start">
                                    <CardTitle className="text-sm font-black uppercase truncate max-w-[150px]">{mark.exam_name}</CardTitle>
                                    <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${mark.marks_obtained / mark.total_exam_marks >= 0.4 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                        {((mark.marks_obtained / mark.total_exam_marks) * 100).toFixed(0)}%
                                    </span>
                                </div>
                                <p className="text-[10px] font-bold text-primary uppercase mt-1">{mark.subject}</p>
                            </CardHeader>
                            <CardContent className="p-4">
                                <div className="flex justify-between items-center">
                                    <div className="flex items-center gap-2">
                                        <div className="p-2 bg-primary/5 rounded-lg text-primary"><Trophy size={14} /></div>
                                        <p className="text-sm font-black">{mark.marks_obtained} <span className="text-[10px] opacity-40">/ {mark.total_exam_marks}</span></p>
                                    </div>
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <Clock size={12} />
                                        <p className="text-[10px] font-bold uppercase">{new Date(mark.created_at).toLocaleDateString()}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
           </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}
