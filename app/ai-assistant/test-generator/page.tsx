"use client"

import { useEffect, useState } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { useAuthStore, useSyllabusStore, useTimetableStore } from "@/lib/store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ClipboardList, Copy, FileText, Languages, Loader2, Printer, Send, Sparkles } from "lucide-react"
import { toast } from "sonner"

export default function ExamPaperGeneratorPage() {
  const user = useAuthStore((state) => state.user)
  const { entries: timetableEntries, fetchTimetable, fetchTeacherTimetable, subscribe: subscribeTimetable } = useTimetableStore()
  const { chapters, fetchChapters } = useSyllabusStore()

  const [selectedClass, setSelectedClass] = useState("")
  const [selectedSubject, setSelectedSubject] = useState("")
  const [chapterName, setChapterName] = useState("")
  const [mode, setMode] = useState<'unit_test' | 'exam'>('unit_test')
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedContent, setGeneratedContent] = useState("")
  const [examTitle, setExamTitle] = useState("ANNUAL EXAMINATION")
  const [examDate, setExamDate] = useState("")
  const [duration, setDuration] = useState("3 Hours")
  const [maximumMarks, setMaximumMarks] = useState("100")
  const [instructions, setInstructions] = useState("1. Attempt all questions.\n2. Write answers neatly and clearly.\n3. Marks are indicated against each question.")

  useEffect(() => {
    if (!user?.schoolId) return
    if (user.role === 'teacher') fetchTeacherTimetable(user.schoolId, user.id)
    else fetchTimetable(user.schoolId)
    const unsubscribe = subscribeTimetable(user.schoolId, null, user.role === 'teacher' ? user.id : null)
    return () => unsubscribe()
  }, [user?.schoolId, user?.id, user?.role, fetchTeacherTimetable, fetchTimetable, subscribeTimetable])

  const availableClasses = Array.from(new Map(
    timetableEntries
      .filter((entry: any) => entry.class_id)
      .map((entry: any) => [entry.class_id, {
        id: entry.class_id,
        name: entry.classes?.name || 'Class',
        section: entry.classes?.section || ''
      }])
  ).values()) as Array<{ id: string; name: string; section: string }>

  const subjectsForClass: string[] = Array.from(new Set<string>(
    timetableEntries
      .filter((entry: any) => entry.class_id === selectedClass && entry.subject)
      .map((entry: any) => String(entry.subject))
  ))

  const selectedClassRecord = availableClasses.find((item) => item.id === selectedClass)
  const selectedClassLabel = selectedClassRecord ? `${selectedClassRecord.name}${selectedClassRecord.section ? ` ${selectedClassRecord.section}` : ''}` : ''
  const syllabusOptions: string[] = Array.from(new Set<string>(chapters.map((chapter: any) => String(chapter.chapter_name)).filter(Boolean)))

  useEffect(() => {
    if (!user?.schoolId || !selectedClass || !selectedSubject) return
    fetchChapters(user.schoolId, user.role === 'teacher' ? user.id : null, selectedClass, selectedSubject)
  }, [user?.schoolId, user?.id, user?.role, selectedClass, selectedSubject, fetchChapters])

  const handleGenerateUnitTest = async () => {
    if (!selectedClass || !selectedSubject || !chapterName) {
      toast.error("Please fill in Class, Subject, and Chapter Name")
      return
    }

    setIsGenerating(true)
    setGeneratedContent("")
    try {
      const language = selectedSubject.toLowerCase() === 'hindi' ? 'Hindi' : 'English'
      const prompt = `Generate a Unit Test for Class ${selectedClassLabel}, Subject: ${selectedSubject}, Chapter: ${chapterName}.
      The test should have 15 mixed questions covering various types.
      IMPORTANT: The difficulty level must be strictly age-appropriate for Class ${selectedClassLabel} students.
      Format it as a formal school unit test.`

      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: 'exam_paper', prompt, userRole: user?.role, userId: user?.id,
          userName: user?.name, schoolId: user?.schoolId, language
        })
      })
      const data = await response.json()
      if (data.error) throw new Error(data.error)
      setGeneratedContent(data.content)
      toast.success("Unit test generated successfully")
    } catch (error: any) {
      toast.error(error.message)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleGenerateExam = async () => {
    if (!selectedClass || !selectedSubject) {
      toast.error("Please select Class and Subject for AI exam paper")
      return
    }

    setIsGenerating(true)
    setGeneratedContent("")
    try {
      const language = selectedSubject.toLowerCase() === 'hindi' ? 'Hindi' : 'English'
      const syllabusText = chapterName
        ? `Focus syllabus/chapter: ${chapterName}.`
        : `Use broad real-world ${selectedSubject} syllabus coverage suitable for Class ${selectedClassLabel}.`
      const prompt = `Generate a complete AI examination paper.

Exam title: ${examTitle || 'Examination'}
Class: ${selectedClassLabel}
Subject: ${selectedSubject}
${syllabusText}
Duration: ${duration || '3 Hours'}
Maximum marks: ${maximumMarks || '100'}
General instructions:
${instructions}

Requirements:
1. Create a full, print-ready question paper only. Do not include an answer key.
2. Use real-world, subject-specific, age-appropriate questions for Class ${selectedClassLabel}.
3. Include balanced sections such as MCQ, very short answer, short answer, long answer, case/application-based questions, or practical reasoning where suitable for ${selectedSubject}.
4. Show marks for every question and make total marks exactly ${maximumMarks || '100'}.
5. Use clear section headings and formal Indian school examination style.
6. Avoid generic filler. Questions must look realistic and usable in an actual school exam.`

      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: 'exam_paper', prompt, userRole: user?.role, userId: user?.id,
          userName: user?.name, schoolId: user?.schoolId, language
        })
      })
      const data = await response.json()
      if (data.error) throw new Error(data.error)
      setGeneratedContent(data.content)
      toast.success("Full exam paper generated successfully")
    } catch (error: any) {
      toast.error(error.message)
    } finally {
      setIsGenerating(false)
    }
  }

  const activePaperText = generatedContent
  const previewPages = [generatedContent]

  const copyToClipboard = async () => {
    if (!activePaperText) return
    await navigator.clipboard.writeText(activePaperText)
    toast.success("Paper copied to clipboard")
  }

  const exportA4Pdf = () => {
    if (!activePaperText.trim()) {
      toast.error("Complete the paper before exporting")
      return
    }
    if (mode === 'unit_test' && (!selectedClass || !selectedSubject || !chapterName)) {
      toast.error("Select timetable class, subject and syllabus")
      return
    }
    if (mode === 'exam' && (!selectedClass || !selectedSubject)) {
      toast.error("Select timetable class and subject")
      return
    }
    window.print()
  }

  if (user?.role !== 'principal' && user?.role !== 'teacher') {
    return (
      <DashboardLayout role={user?.role || 'parent'}>
        <div className="flex items-center justify-center h-[60vh]">
          <p className="font-bold text-muted-foreground uppercase tracking-widest">Unauthorized Access</p>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout role={user.role}>
      <style jsx global>{`
        @media print {
          @page { size: A4 portrait; margin: 0; }
          html, body { margin: 0 !important; padding: 0 !important; background: white !important; }
          body *:not(:has(#test-paper-print-root)):not(#test-paper-print-root):not(#test-paper-print-root *) { display: none !important; }
          body *:has(#test-paper-print-root) {
            position: static !important; inset: auto !important; width: auto !important;
            height: auto !important; max-height: none !important; overflow: visible !important;
            margin: 0 !important; padding: 0 !important; transform: none !important; display: block !important;
          }
          #test-paper-print-root { display: block !important; }
          .test-paper-a4 {
            display: block !important; width: 210mm !important; min-height: 297mm !important;
            height: auto !important; padding: 15mm !important; margin: 0 !important;
            box-sizing: border-box !important; box-shadow: none !important; color: black !important;
            background: white !important; overflow: visible !important;
            -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
            break-after: page !important; page-break-after: always !important;
          }
          .test-paper-a4:last-child { break-after: auto !important; page-break-after: auto !important; }
          .test-paper-a4 .paper-question-content { white-space: pre-wrap !important; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="flex flex-col gap-8 pb-12">
        <div className="no-print">
          <h1 className="text-3xl font-black uppercase tracking-tight text-foreground flex items-center gap-3">
            <FileText className="text-primary" /> Unit Test & Examination Paper
          </h1>
          <p className="text-sm text-muted-foreground font-medium italic">AI-generated unit tests and full examination papers</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-6 no-print">
            <Card className="border-none shadow-xl rounded-3xl overflow-hidden">
              <CardHeader className="bg-primary/5 border-b border-primary/10">
                <CardTitle className="text-sm font-black uppercase tracking-widest text-primary flex items-center gap-2">
                  <ClipboardList size={18} /> Paper Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Class</label>
                    <select value={selectedClass} onChange={(event) => { setSelectedClass(event.target.value); setSelectedSubject(""); setChapterName("") }} className="w-full px-4 py-3 rounded-xl border-2 border-primary/10 bg-background font-bold text-sm outline-none focus:border-primary/40">
                      <option value="">Select Class</option>
                      {availableClasses.map((item) => <option key={item.id} value={item.id}>{item.name} {item.section}</option>)}
                    </select>
                    {availableClasses.length === 0 && <p className="text-[9px] font-bold text-amber-700">No timetable class assigned.</p>}
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Subject</label>
                    <select value={selectedSubject} disabled={!selectedClass} onChange={(event) => { setSelectedSubject(event.target.value); setChapterName("") }} className="w-full px-4 py-3 rounded-xl border-2 border-primary/10 bg-background font-bold text-sm outline-none focus:border-primary/40 disabled:opacity-50">
                      <option value="">Select Subject</option>
                      {subjectsForClass.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Chapter / Syllabus {mode === 'exam' && '(Optional)'}</label>
                  <select value={chapterName} disabled={!selectedSubject} onChange={(event) => setChapterName(event.target.value)} className="w-full px-4 py-3 rounded-xl border-2 border-primary/10 bg-background font-bold text-sm outline-none focus:border-primary/40 disabled:opacity-50">
                    <option value="">Select syllabus chapter</option>
                    {syllabusOptions.map((chapter) => <option key={chapter} value={chapter}>{chapter}</option>)}
                  </select>
                  {selectedSubject && syllabusOptions.length === 0 && <p className="text-[9px] font-bold text-amber-700">No syllabus chapter is assigned for this timetable subject.</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => { setMode('unit_test'); setGeneratedContent("") }} className={`py-3 rounded-xl font-black uppercase text-[10px] tracking-widest border-2 ${mode === 'unit_test' ? 'bg-primary text-white border-primary' : 'border-primary/10 text-muted-foreground'}`}>AI Unit Test</button>
                  <button onClick={() => { setMode('exam'); setGeneratedContent("") }} className={`py-3 rounded-xl font-black uppercase text-[10px] tracking-widest border-2 ${mode === 'exam' ? 'bg-primary text-white border-primary' : 'border-primary/10 text-muted-foreground'}`}>AI Examination</button>
                </div>

                {mode === 'unit_test' ? (
                  <button onClick={handleGenerateUnitTest} disabled={isGenerating} className="w-full py-4 bg-primary text-white rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-3 disabled:opacity-50">
                    {isGenerating ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
                    {isGenerating ? 'Generating Unit Test...' : 'Generate Unit Test'}
                  </button>
                ) : (
                  <div className="space-y-4 animate-in fade-in duration-200">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1"><label className="text-[10px] font-black uppercase text-muted-foreground">Exam Title</label><input value={examTitle} onChange={(event) => setExamTitle(event.target.value)} className="w-full px-3 py-2.5 rounded-xl border font-bold text-sm" /></div>
                      <div className="space-y-1"><label className="text-[10px] font-black uppercase text-muted-foreground">Exam Date</label><input type="date" value={examDate} onChange={(event) => setExamDate(event.target.value)} className="w-full px-3 py-2.5 rounded-xl border font-bold text-sm" /></div>
                      <div className="space-y-1"><label className="text-[10px] font-black uppercase text-muted-foreground">Duration</label><input value={duration} onChange={(event) => setDuration(event.target.value)} className="w-full px-3 py-2.5 rounded-xl border font-bold text-sm" /></div>
                      <div className="space-y-1"><label className="text-[10px] font-black uppercase text-muted-foreground">Maximum Marks</label><input type="number" min="0" value={maximumMarks} onChange={(event) => setMaximumMarks(event.target.value)} className="w-full px-3 py-2.5 rounded-xl border font-bold text-sm" /></div>
                    </div>
                    <div className="space-y-1"><label className="text-[10px] font-black uppercase text-muted-foreground">General Instructions</label><textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} className="w-full min-h-28 px-4 py-3 rounded-xl border font-medium text-sm resize-y" /></div>
                    <button onClick={handleGenerateExam} disabled={isGenerating} className="w-full py-4 bg-primary text-white rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-3 disabled:opacity-50">
                      {isGenerating ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20} />}
                      {isGenerating ? 'Generating Full Exam...' : 'Generate AI Full Exam'}
                    </button>
                  </div>
                )}
              </CardContent>
            </Card>

            {mode === 'unit_test' && <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]"><p className="font-black flex items-center gap-2"><Languages size={14} /> Hindi subject automatically generates Hindi script.</p></div>}
          </div>

          <div className="lg:col-span-7">
            <Card className="border-none shadow-2xl rounded-3xl bg-slate-100 min-h-[700px] overflow-hidden">
              <CardHeader className="bg-slate-900 text-white p-4 flex flex-row items-center justify-between no-print">
                <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2"><FileText size={18} /> A4 Preview</CardTitle>
                <div className="flex items-center gap-2">
                  <button onClick={copyToClipboard} disabled={!activePaperText} className="p-2 hover:bg-white/10 rounded-lg disabled:opacity-30" title="Copy"><Copy size={16} /></button>
                  <button onClick={exportA4Pdf} disabled={!activePaperText} className="flex items-center gap-2 px-3 py-2 bg-white text-slate-900 rounded-lg text-[10px] font-black uppercase disabled:opacity-30"><Printer size={15} /> Export PDF</button>
                </div>
              </CardHeader>
              <CardContent className="p-4 md:p-8 overflow-auto max-h-[calc(100vh-8rem)]">
                <div id="test-paper-print-root" className="space-y-8 print:space-y-0">
                  {previewPages.map((pageContent, pageIndex) => (
                    <article key={pageIndex} className="test-paper-a4 mx-auto bg-white text-black shadow-xl box-border p-[15mm] font-serif" style={{ width: '210mm', minHeight: '297mm' }}>
                      {pageIndex === 0 && (
                        <>
                          <header className="text-center border-b-2 border-black pb-3 mb-4">
                            <h2 className="text-xl font-black uppercase">{user?.schoolName || 'Future Generate School'}</h2>
                            <h3 className="text-lg font-bold uppercase mt-1">{mode === 'exam' ? examTitle : 'UNIT TEST'}</h3>
                            {chapterName && <p className="text-xs mt-1">Syllabus: {chapterName}</p>}
                          </header>

                          <div className="grid grid-cols-2 gap-y-2 text-sm font-bold border-b border-black pb-3 mb-4">
                            <p>Class: {selectedClassLabel || '__________'}</p>
                            <p className="text-right">Subject: {selectedSubject || '__________'}</p>
                            <p>{mode === 'exam' ? `Date: ${examDate || '__________'}` : 'Name: ____________________'}</p>
                            <p className="text-right">{mode === 'exam' ? `Time: ${duration}` : 'Roll No: __________'}</p>
                            {mode === 'exam' && <><p>Roll No: __________</p><p className="text-right">Maximum Marks: {maximumMarks || '0'}</p></>}
                          </div>

                          {mode === 'exam' && instructions.trim() && (
                            <section className="mb-5 text-xs">
                              <h4 className="font-black uppercase underline mb-1">General Instructions</h4>
                              <div className="whitespace-pre-wrap leading-relaxed">{instructions}</div>
                            </section>
                          )}
                        </>
                      )}

                      {isGenerating ? (
                        <div className="flex items-center justify-center min-h-72"><Sparkles className="animate-pulse text-primary" size={36} /></div>
                      ) : pageContent ? (
                        <div className="paper-question-content whitespace-pre-wrap leading-relaxed text-[13px]">{pageContent}</div>
                      ) : (
                        <div className="flex flex-col items-center justify-center min-h-72 text-center opacity-25"><FileText size={64} /><p className="font-black uppercase tracking-widest mt-3">{mode === 'exam' ? 'Generate a full exam' : 'Generate a unit test'}</p></div>
                      )}
                    </article>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
