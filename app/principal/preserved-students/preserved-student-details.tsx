"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { Card } from "@/components/ui/card"
import { Award, BookOpen, CalendarCheck, FileBadge, HeartPulse, History, Loader2, ShieldAlert, Trophy, UserRound, WalletCards } from "lucide-react"

type ArchiveDetails = {
  fees: any[]
  installments: any[]
  certificates: any[]
  homework: any[]
  assessments: any[]
  examResults: any[]
  attendance: any[]
  history: any[]
  documents: any[]
  medical: any[]
  discipline: any[]
  portfolio: any[]
}

const EMPTY_DETAILS: ArchiveDetails = {
  fees: [], installments: [], certificates: [], homework: [], assessments: [],
  examResults: [], attendance: [], history: [], documents: [], medical: [], discipline: [], portfolio: []
}

export default function PreservedStudentDetails({ student, session }: { student: any; session: any }) {
  const [details, setDetails] = useState<ArchiveDetails>(EMPTY_DETAILS)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function loadDetails() {
      setLoading(true)
      const start = session?.start_date || "1900-01-01"
      const end = session?.end_date || "2999-12-31"
      const endTimestamp = `${end}T23:59:59.999Z`

      const [fees, installments, certificates, homework, assessments, examResults, attendance, history, documents, medical, discipline, portfolio] = await Promise.all([
        supabase.from("fees").select("*").eq("student_id", student.id).gte("created_at", start).lte("created_at", endTimestamp).order("created_at", { ascending: false }),
        supabase.from("fee_installments").select("*").eq("student_id", student.id).gte("due_date", start).lte("due_date", end).order("due_date", { ascending: false }),
        supabase.from("certificates").select("*").eq("student_id", student.id).gte("issue_date", start).lte("issue_date", end).order("issue_date", { ascending: false }),
        supabase.from("homework_submissions").select("*, homework:homework_id(id,title,subject,due_date,class_id,homework_type)").eq("student_id", student.id),
        supabase.from("assessment_results").select("*, assessment:assessment_id(id,title,subject,assessment_type,exam_category,date,max_marks,session_id)").eq("student_id", student.id),
        supabase.from("results").select("*, exam:exam_id(id,title,subject,exam_date,max_marks)").eq("student_id", student.id),
        supabase.from("attendance").select("*").eq("student_id", student.id).gte("date", start).lte("date", end).order("date", { ascending: false }),
        supabase.from("student_history").select("*").eq("student_id", student.id).gte("event_date", start).lte("event_date", end).order("event_date", { ascending: false }),
        supabase.from("student_documents").select("*").eq("student_id", student.id).order("uploaded_at", { ascending: false }),
        supabase.from("student_medical_records").select("*").eq("student_id", student.id).order("record_date", { ascending: false }),
        supabase.from("student_discipline").select("*").eq("student_id", student.id).order("incident_date", { ascending: false }),
        supabase.from("student_portfolio").select("*").eq("student_id", student.id).order("achievement_date", { ascending: false }),
      ])

      const inSession = (date: string | null | undefined) => !date || (date >= start && date <= end)
      const assessmentRows = (assessments.data || []).filter((row: any) =>
        row.assessment?.session_id === session?.id || inSession(row.assessment?.date)
      )

      if (!cancelled) {
        setDetails({
          fees: fees.data || [],
          installments: installments.data || [],
          certificates: certificates.data || [],
          homework: (homework.data || []).filter((row: any) => inSession(row.homework?.due_date)),
          assessments: assessmentRows,
          examResults: (examResults.data || []).filter((row: any) => inSession(row.exam?.exam_date)),
          attendance: attendance.data || [],
          history: history.data || [],
          documents: (documents.data || []).filter((row: any) => inSession(row.uploaded_at?.slice?.(0, 10))),
          medical: (medical.data || []).filter((row: any) => inSession(row.record_date)),
          discipline: (discipline.data || []).filter((row: any) => inSession(row.incident_date)),
          portfolio: (portfolio.data || []).filter((row: any) => inSession(row.achievement_date)),
        })
        setLoading(false)
      }
    }

    loadDetails()
    return () => { cancelled = true }
  }, [student.id, session?.id, session?.start_date, session?.end_date])

  if (loading) return <div className="py-16 flex items-center justify-center"><Loader2 className="animate-spin text-primary" /></div>

  const attendanceSummary = details.attendance.reduce((acc: Record<string, number>, row: any) => {
    acc[row.status] = (acc[row.status] || 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Summary label="Fees Paid" value={`₹${details.fees.reduce((sum, row) => sum + Number(row.amount || 0), 0).toLocaleString("en-IN")}`} />
        <Summary label="Certificates" value={details.certificates.length} />
        <Summary label="Copy Checked" value={details.homework.filter(row => row.status === "Checked").length} />
        <Summary label="Present Days" value={attendanceSummary.Present || 0} />
      </div>

      <RecordSection icon={WalletCards} title="Fees & Installments" count={details.fees.length + details.installments.length}>
        {details.fees.map(row => <RecordRow key={`fee-${row.id}`} title={`Receipt ${row.receipt_no || "N/A"}`} meta={`${formatDate(row.created_at)} • ${row.payment_mode || "Payment"}`} value={`₹${Number(row.amount || 0).toLocaleString("en-IN")}`} />)}
        {details.installments.map(row => <RecordRow key={`installment-${row.id}`} title={`Installment • ${row.status}`} meta={`Due ${formatDate(row.due_date)}`} value={`₹${Number(row.amount || 0).toLocaleString("en-IN")}`} />)}
      </RecordSection>

      <RecordSection icon={FileBadge} title="Certificates & Marksheets" count={details.certificates.length}>
        {details.certificates.map(row => <RecordRow key={row.id} title={String(row.certificate_type || "Certificate").replaceAll("_", " ")} meta={`${row.certificate_no || "No reference"} • ${formatDate(row.issue_date)}`} value={row.approval_status || "Issued"} />)}
      </RecordSection>

      <RecordSection icon={BookOpen} title="Homework & Copy Check" count={details.homework.length}>
        {details.homework.map(row => <RecordRow key={row.id} title={row.homework?.title || "Homework"} meta={`${row.homework?.subject || "Subject"} • Due ${formatDate(row.homework?.due_date)}${row.teacher_feedback ? ` • ${row.teacher_feedback}` : ""}`} value={row.grade || row.status || "Pending"} />)}
      </RecordSection>

      <RecordSection icon={Award} title="Tests & Academic Assessments" count={details.assessments.length}>
        {details.assessments.map(row => <RecordRow key={row.id} title={row.assessment?.title || row.assessment?.exam_category || "Assessment"} meta={`${row.assessment?.subject || "Subject"} • ${formatDate(row.assessment?.date)}`} value={`${row.marks_obtained ?? 0}/${row.assessment?.max_marks ?? "-"} • ${row.grade || "No grade"}`} />)}
      </RecordSection>

      <RecordSection icon={Trophy} title="Exam Results" count={details.examResults.length}>
        {details.examResults.map(row => <RecordRow key={row.id} title={row.exam?.title || "Exam"} meta={`${row.exam?.subject || "Subject"} • ${formatDate(row.exam?.exam_date)}`} value={`${row.marks_obtained ?? 0}/${row.exam?.max_marks ?? "-"} • ${row.result_status || "Recorded"}`} />)}
      </RecordSection>

      <RecordSection icon={CalendarCheck} title="Attendance" count={details.attendance.length}>
        <RecordRow title="Session Attendance Summary" meta={`Present ${attendanceSummary.Present || 0} • Absent ${attendanceSummary.Absent || 0} • Leave ${attendanceSummary.Leave || 0} • Late ${attendanceSummary.Late || 0}`} value={`${details.attendance.length} Days`} />
      </RecordSection>

      <RecordSection icon={History} title="Student Timeline" count={details.history.length}>
        {details.history.map(row => <RecordRow key={row.id} title={row.event_type || "Record"} meta={row.remarks || "No remarks"} value={formatDate(row.event_date)} />)}
      </RecordSection>

      <RecordSection icon={FileBadge} title="Documents" count={details.documents.length}>
        {details.documents.map(row => <RecordRow key={row.id} title={row.document_type || row.title || "Document"} meta={row.remarks || row.file_name || "Student document"} value={formatDate(row.uploaded_at)} />)}
      </RecordSection>

      <RecordSection icon={HeartPulse} title="Medical Records" count={details.medical.length}>
        {details.medical.map(row => <RecordRow key={row.id} title={row.record_type || row.condition || "Medical Record"} meta={row.notes || row.description || "No notes"} value={formatDate(row.record_date)} />)}
      </RecordSection>

      <RecordSection icon={ShieldAlert} title="Discipline Records" count={details.discipline.length}>
        {details.discipline.map(row => <RecordRow key={row.id} title={row.incident_type || row.title || "Discipline Record"} meta={row.description || row.action_taken || "No details"} value={formatDate(row.incident_date)} />)}
      </RecordSection>

      <RecordSection icon={UserRound} title="Portfolio & Achievements" count={details.portfolio.length}>
        {details.portfolio.map(row => <RecordRow key={row.id} title={row.title || row.achievement || "Achievement"} meta={row.description || row.category || "Portfolio record"} value={formatDate(row.achievement_date)} />)}
      </RecordSection>
    </div>
  )
}

function Summary({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-2xl border bg-secondary/20 p-3"><p className="text-[9px] font-black uppercase text-muted-foreground">{label}</p><p className="mt-1 text-lg font-black break-words">{value}</p></div>
}

function RecordSection({ icon: Icon, title, count, children }: { icon: any; title: string; count: number; children: React.ReactNode }) {
  return (
    <Card className="overflow-hidden border-border/60 shadow-none">
      <div className="flex items-center justify-between gap-3 border-b bg-muted/20 px-4 py-3">
        <p className="flex items-center gap-2 text-xs font-black uppercase"><Icon size={15} className="text-primary" />{title}</p>
        <span className="rounded-full bg-primary/10 px-2 py-1 text-[9px] font-black text-primary">{count}</span>
      </div>
      <div className="divide-y">{count === 0 ? <p className="px-4 py-5 text-xs font-bold italic text-muted-foreground">No records in this session.</p> : children}</div>
    </Card>
  )
}

function RecordRow({ title, meta, value }: { title: string; meta: string; value: string }) {
  return <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-sm font-black capitalize break-words">{title}</p><p className="text-[10px] font-bold text-muted-foreground break-words">{meta}</p></div><span className="shrink-0 text-xs font-black text-primary">{value}</span></div>
}

function formatDate(value: string | null | undefined) {
  if (!value) return "N/A"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN")
}
