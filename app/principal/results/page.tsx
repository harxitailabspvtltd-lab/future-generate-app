"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ClipboardCheck, Plus, Save, Trash2, Calendar as CalIcon, BookOpen, Loader2, Target, CheckCircle2, TrendingUp, Trophy, Award, FileText, Download, Printer, Settings, RefreshCw, Eye, Globe } from "lucide-react"
import { useResultStore, useClassStore, useAuthStore, useSessionStore } from "@/lib/store"
import { toast } from "sonner"

export default function PrincipalResultsPage() {
  const { user } = useAuthStore()
  const { results, gradingSystems, isLoading, fetchResults, fetchGradingSystems, addGradeSystem, calculateResults, publishResults, subscribe } = useResultStore()
  const { classes, fetchClasses } = useClassStore()
  const { activeSession, fetchActiveSession } = useSessionStore()

  const [selectedClass, setSelectedClass] = useState<string>("")
  const [showGradingModal, setShowGradingModal] = useState(false)
  const [gradeData, setGradeData] = useState({ name: "", min: 0, max: 100, point: 4.0 })
  const [isProcessing, setIsProcessing] = useState(false)
  const [selectedResult, setSelectedResult] = useState<any>(null)

  useEffect(() => {
    if (user?.schoolId) {
      fetchClasses(user.schoolId)
      fetchActiveSession(user.schoolId)
      fetchGradingSystems(user.schoolId)
      const unsub = subscribe(user.schoolId)
      return () => unsub()
    }
  }, [user?.schoolId])

  useEffect(() => {
    if (user?.schoolId && selectedClass && activeSession) {
      fetchResults(user.schoolId, selectedClass, activeSession.id)
    }
  }, [selectedClass, activeSession, user?.schoolId])

  const handleCalculate = async () => {
    if (!user?.schoolId || !selectedClass || !activeSession) {
      toast.error("Please select a class first")
      return
    }
    setIsProcessing(true)
    const success = await calculateResults(user.schoolId, selectedClass, activeSession.id)
    if (success) toast.success("Results calculated and ranked!")
    else toast.error("Failed to calculate results")
    setIsProcessing(false)
  }

  const handleAddGrade = async () => {
    if (!user?.schoolId) return
    const success = await addGradeSystem(user.schoolId, {
      grade_name: gradeData.name,
      min_percentage: gradeData.min,
      max_percentage: gradeData.max,
      grade_point: gradeData.point
    })
    if (success) {
      toast.success("Grading rule added")
      setShowGradingModal(false)
    }
  }

  const getGrade = (pct: number) => {
    const sys = gradingSystems.find(g => pct >= g.min_percentage && pct <= g.max_percentage)
    return sys ? sys.grade_name : 'N/A'
  }

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Result Generator</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Consolidate marks, calculate CGPA, and generate official report cards</p>
          </div>
          <div className="flex items-center gap-2">
             <button onClick={() => setShowGradingModal(true)} className="flex items-center gap-2 px-4 py-2.5 bg-secondary text-foreground text-xs font-black uppercase rounded-xl hover:bg-secondary/80 transition-all">
                <Settings size={14} /> Grading System
             </button>
             <button onClick={handleCalculate} disabled={isProcessing || !selectedClass} className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-xs font-black uppercase rounded-xl hover:opacity-90 transition-all shadow-lg shadow-primary/20 disabled:opacity-50">
                {isProcessing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Auto-Calculate
             </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
           {/* Sidebar: Class Selection & Grading Info */}
           <div className="lg:col-span-1 space-y-6">
              <Card className="border-none shadow-sm">
                 <CardHeader><CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Select Scope</CardTitle></CardHeader>
                 <CardContent className="space-y-4">
                    <div className="space-y-1.5">
                       <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Class / Section</label>
                       <select 
                          value={selectedClass} 
                          onChange={e => setSelectedClass(e.target.value)}
                          className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none focus:ring-2 focus:ring-primary/20"
                       >
                          <option value="">Select Class...</option>
                          {classes.map(c => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                       </select>
                    </div>
                    {activeSession && (
                       <div className="p-3 rounded-xl bg-primary/5 border border-primary/10">
                          <p className="text-[10px] font-black text-primary uppercase">Active Session</p>
                          <p className="text-sm font-bold">{activeSession.name}</p>
                       </div>
                    )}
                 </CardContent>
              </Card>

              <Card className="border-none shadow-sm">
                 <CardHeader><CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Active Grading Rules</CardTitle></CardHeader>
                 <CardContent className="p-0">
                    <div className="divide-y">
                       {gradingSystems.map(g => (
                          <div key={g.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                             <div>
                                <p className="text-sm font-black text-primary">{g.grade_name}</p>
                                <p className="text-[9px] font-bold text-muted-foreground uppercase">{g.min_percentage}% - {g.max_percentage}%</p>
                             </div>
                             <span className="px-2 py-0.5 bg-secondary rounded text-[10px] font-black">{g.grade_point} GP</span>
                          </div>
                       ))}
                       {gradingSystems.length === 0 && <p className="p-6 text-center text-xs font-bold text-muted-foreground italic">No grading rules defined.</p>}
                    </div>
                 </CardContent>
              </Card>
           </div>

           {/* Main Result Table */}
           <Card className="lg:col-span-3 border-none shadow-sm overflow-hidden">
              <CardHeader className="border-b bg-muted/20">
                 <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                       <TrendingUp size={16} className="text-primary" /> Consolidated Performance Sheet
                    </CardTitle>
                    <div className="flex items-center gap-2">
                       <button className="p-2 hover:bg-primary/10 text-primary rounded-lg transition-colors"><Download size={16} /></button>
                       <button className="p-2 hover:bg-primary/10 text-primary rounded-lg transition-colors"><Printer size={16} /></button>
                    </div>
                 </div>
              </CardHeader>
              <CardContent className="p-0">
                 <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                       <thead className="bg-muted/50 border-b text-[10px] font-black text-muted-foreground uppercase tracking-wider">
                          <tr>
                             <th className="px-6 py-4">Rank</th>
                             <th className="px-6 py-4">Student</th>
                             <th className="px-6 py-4">Total Marks</th>
                             <th className="px-6 py-4">Percentage</th>
                             <th className="px-6 py-4">Grade</th>
                             <th className="px-6 py-4">Status</th>
                             <th className="px-6 py-4 text-center">Action</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y">
                          {isLoading ? (
                             <tr><td colSpan={7} className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" /></td></tr>
                          ) : results.length === 0 ? (
                             <tr><td colSpan={7} className="py-32 text-center">
                                <Trophy size={48} className="mx-auto text-muted-foreground opacity-20 mb-4" />
                                <p className="font-bold text-muted-foreground uppercase tracking-widest text-sm">No results calculated for this class.</p>
                                <p className="text-xs text-muted-foreground mt-1">Click 'Auto-Calculate' to generate sheet.</p>
                             </td></tr>
                          ) : results.map((res) => (
                             <tr key={res.id} className="hover:bg-muted/30 transition-colors group">
                                <td className="px-6 py-4">
                                   <div className={`w-7 h-7 rounded-full flex items-center justify-center font-black text-xs ${res.class_rank === 1 ? 'bg-amber-100 text-amber-700' : res.class_rank === 2 ? 'bg-slate-100 text-slate-700' : res.class_rank === 3 ? 'bg-orange-100 text-orange-700' : 'bg-muted text-muted-foreground'}`}>
                                      {res.class_rank}
                                   </div>
                                </td>
                                <td className="px-6 py-4">
                                   <p className="font-black text-foreground uppercase tracking-tight">{res.student_name}</p>
                                   <p className="text-[9px] font-bold text-muted-foreground">ID: {res.student_id.slice(0, 8)}</p>
                                </td>
                                <td className="px-6 py-4">
                                   <p className="font-black text-sm">{res.total_marks_obtained} <span className="text-muted-foreground opacity-50">/ {res.total_max_marks}</span></p>
                                </td>
                                <td className="px-6 py-4">
                                   <div className="flex items-center gap-2">
                                      <div className="flex-1 h-1.5 w-16 bg-muted rounded-full overflow-hidden">
                                         <div className="h-full bg-primary" style={{ width: `${res.percentage}%` }} />
                                      </div>
                                      <span className="font-black text-primary text-xs">{res.percentage.toFixed(1)}%</span>
                                   </div>
                                </td>
                                <td className="px-6 py-4">
                                   <span className="px-2 py-1 bg-primary/10 text-primary text-[10px] font-black rounded uppercase">{getGrade(res.percentage)}</span>
                                </td>
                                <td className="px-6 py-4">
                                   <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${res.status === 'Passed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                      {res.status}
                                   </span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                   <button onClick={() => setSelectedResult(res)} className="p-2 hover:bg-primary text-primary hover:text-white rounded-lg transition-all">
                                      <Eye size={16} />
                                   </button>
                                </td>
                             </tr>
                          ))}
                       </tbody>
                    </table>
                 </div>
              </CardContent>
           </Card>
        </div>

        {/* Report Card Modal */}
        {selectedResult && (
           <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
              <div className="w-full max-w-2xl bg-white shadow-2xl rounded-3xl overflow-hidden animate-in zoom-in-95 duration-200 border-4 border-primary/10">
                 <div className="bg-primary p-8 text-white flex justify-between items-center">
                    <div>
                       <h2 className="text-2xl font-black uppercase tracking-tighter">{user?.schoolName || "SCHOOL ERP"}</h2>
                       <p className="text-[10px] font-bold opacity-80 uppercase tracking-widest mt-1">Consolidated Report Card • {activeSession?.name}</p>
                    </div>
                    <button onClick={() => setSelectedResult(null)} className="p-2 hover:bg-white/20 rounded-full transition-colors"><X size={24} /></button>
                 </div>
                 <div className="p-10 space-y-8">
                    <div className="flex justify-between items-end border-b pb-6">
                       <div>
                          <p className="text-[10px] font-black text-muted-foreground uppercase">Student Name</p>
                          <h3 className="text-xl font-black uppercase text-primary">{selectedResult.student_name}</h3>
                          <p className="text-xs font-bold text-muted-foreground uppercase mt-1">Class {classes.find(c => c.id === selectedResult.class_id)?.name}</p>
                       </div>
                       <div className="text-right">
                          <p className="text-[10px] font-black text-muted-foreground uppercase">Overall Rank</p>
                          <p className="text-3xl font-black text-primary">#{selectedResult.class_rank}</p>
                       </div>
                    </div>

                    <div className="grid grid-cols-3 gap-6">
                       <div className="p-4 rounded-2xl bg-secondary/30 text-center">
                          <p className="text-[10px] font-black text-muted-foreground uppercase mb-1">Percentage</p>
                          <p className="text-xl font-black text-primary">{selectedResult.percentage.toFixed(2)}%</p>
                       </div>
                       <div className="p-4 rounded-2xl bg-secondary/30 text-center">
                          <p className="text-[10px] font-black text-muted-foreground uppercase mb-1">Grade</p>
                          <p className="text-xl font-black text-primary">{getGrade(selectedResult.percentage)}</p>
                       </div>
                       <div className="p-4 rounded-2xl bg-secondary/30 text-center">
                          <p className="text-[10px] font-black text-muted-foreground uppercase mb-1">Status</p>
                          <p className={`text-xl font-black ${selectedResult.status === 'Passed' ? 'text-emerald-600' : 'text-red-600'}`}>{selectedResult.status}</p>
                       </div>
                    </div>

                    <div className="space-y-4">
                       <h4 className="text-xs font-black uppercase border-b pb-2">Academic Summary</h4>
                       <div className="space-y-3">
                          <div className="flex justify-between text-sm"><span className="text-muted-foreground font-bold">Total Marks Obtained</span><span className="font-black">{selectedResult.total_marks_obtained}</span></div>
                          <div className="flex justify-between text-sm"><span className="text-muted-foreground font-bold">Maximum Marks</span><span className="font-black">{selectedResult.total_max_marks}</span></div>
                          <div className="flex justify-between text-sm border-t pt-3"><span className="text-primary font-black uppercase">Result Decision</span><span className={`font-black uppercase ${selectedResult.status === 'Passed' ? 'text-emerald-600' : 'text-red-600'}`}>{selectedResult.status === 'Passed' ? 'Qualified for Promotion' : 'Needs Improvement'}</span></div>
                       </div>
                    </div>

                    <div className="pt-8 flex justify-between items-center opacity-50">
                       <div className="text-center"><div className="w-24 border-b border-black mb-1" /><p className="text-[8px] font-black uppercase">Class Teacher</p></div>
                       <div className="text-center"><div className="w-24 border-b border-black mb-1" /><p className="text-[8px] font-black uppercase">Examination In-charge</p></div>
                       <div className="text-center"><div className="w-24 border-b border-black mb-1" /><p className="text-[8px] font-black uppercase">Principal</p></div>
                    </div>
                 </div>
                 <div className="p-6 bg-muted/20 flex gap-3">
                    <button onClick={() => window.print()} className="flex-1 py-3 bg-secondary text-foreground rounded-xl font-black uppercase text-xs flex items-center justify-center gap-2"><Printer size={14} /> Print Result</button>
                    <button 
                      onClick={async () => {
                        if (!user?.schoolId || !activeSession) return
                        const success = await publishResults(user.schoolId, selectedResult.class_id, activeSession.id)
                        if (success) toast.success("Results published to parent portal!")
                        else toast.error("Failed to publish")
                      }}
                      className="flex-1 py-3 bg-primary text-white rounded-xl font-black uppercase text-xs flex items-center justify-center gap-2"
                    >
                      <Globe size={14} /> Publish to Portal
                    </button>
                 </div>
              </div>
           </div>
        )}

        {/* Grading System Modal */}
        {showGradingModal && (
           <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
              <Card className="w-full max-w-md shadow-2xl">
                 <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-xl font-black">Configure Grading Rule</CardTitle>
                    <button onClick={() => setShowGradingModal(false)}><X size={20} /></button>
                 </CardHeader>
                 <CardContent className="space-y-4">
                    <div className="space-y-1.5">
                       <label className="text-[10px] font-black uppercase text-muted-foreground">Grade Name</label>
                       <input value={gradeData.name} onChange={e => setGradeData({ ...gradeData, name: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border" placeholder="e.g. A+" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                       <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase text-muted-foreground">Min %</label>
                          <input type="number" value={gradeData.min} onChange={e => setGradeData({ ...gradeData, min: parseInt(e.target.value) })} className="w-full px-4 py-2.5 rounded-xl border" />
                       </div>
                       <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase text-muted-foreground">Max %</label>
                          <input type="number" value={gradeData.max} onChange={e => setGradeData({ ...gradeData, max: parseInt(e.target.value) })} className="w-full px-4 py-2.5 rounded-xl border" />
                       </div>
                    </div>
                    <div className="space-y-1.5">
                       <label className="text-[10px] font-black uppercase text-muted-foreground">Grade Point (GP)</label>
                       <input type="number" step="0.1" value={gradeData.point} onChange={e => setGradeData({ ...gradeData, point: parseFloat(e.target.value) })} className="w-full px-4 py-2.5 rounded-xl border" />
                    </div>
                    <button onClick={handleAddGrade} className="w-full py-3 bg-primary text-white font-black rounded-xl">Add Rule</button>
                 </CardContent>
              </Card>
           </div>
        )}
      </div>
    </DashboardLayout>
  )
}

function X({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
}
